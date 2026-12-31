// Satu penyimpanan: data utama + grup dalam satu record berrevisi
(function (g) {
  let db = null, opening = null, rev = 0;
  // Hanya satu permintaan buka yang boleh berjalan. Saat tab lama menghalangi, permintaan
  // tetap antre dan selesai sendiri setelah tab itu ditutup; percobaan ulang memakai janji yang sama.
  // onWait juga dipanggil bila tidak ada jawaban (antre di belakang upgrade tab lain).
  const open = (onWait = () => {}, onLost = () => {}) => {
    if (db) return Promise.resolve(db);
    return opening ||= new Promise((ok, no) => {
      let slow;
      const settle = () => { clearTimeout(slow); opening = null; };
      let r;
      // open() bisa melempar langsung (penyimpanan diblokir browser): jangan simpan janji gagal
      try { r = indexedDB.open('kippu', 2); } catch (e) { queueMicrotask(settle); return no(e); }
      slow = setTimeout(onWait, 4000);
      r.onupgradeneeded = () => { for (const n of ['kv', 'snapshots']) if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n); };
      r.onblocked = () => { clearTimeout(slow); onWait(); };
      r.onsuccess = () => {
        settle();
        db = r.result;
        const lose = () => { db?.close(); db = null; onLost(); };
        db.onversionchange = lose;
        db.onclose = lose;
        ok(db);
      };
      r.onerror = () => { settle(); no(r.error); };
    });
  };
  const get = () => new Promise((ok, no) => { const r = db.transaction('kv').objectStore('kv').get('main'); r.onsuccess = () => ok(r.result || null); r.onerror = () => no(r.error); });
  // read() mengadopsi revisi; peek() tidak, supaya ekspor bisa mendeteksi revisi usang.
  const read = async () => { const record = await get(); rev = record?.rev || 0; return record; };
  const stale = record => (record?.rev || 0) !== rev;
  // Desain lokal disimpan terpisah dari record main. Cek revisi keduanya dalam transaksi yang sama.
  const designKey = id => 'studio:1:' + id;
  const loadDesign = id => new Promise((resolve,reject) => {
    const q = db.transaction('kv').objectStore('kv').get(designKey(id));
    q.onsuccess = () => resolve(q.result || {seq:0});
    q.onerror = () => reject(q.error);
  });
  const saveDesign = (id, revision, seq, design) => new Promise((resolve,reject) => {
    const tx = db.transaction('kv','readwrite'), kv = tx.objectStore('kv');
    const main = kv.get('main'), prior = kv.get(designKey(id));
    let error;
    prior.onsuccess = () => {
      try {
        if (main.result?.rev !== revision || main.result.state.activeTripId !== id ||
            (prior.result?.seq || 0) !== seq) throw Error('conflict');
        kv.put({seq:seq+1, design}, designKey(id));
      } catch (e) { error=e; tx.abort(); }
    };
    tx.oncomplete = () => resolve(seq+1);
    tx.onabort = () => reject(error || tx.error || Error('save'));
  });
  const scope=()=>IDBKeyRange.bound(designKey(''),designKey('\uffff'));
  const pendingStudio=new Set();
  function trackStudio(job){
    pendingStudio.add(job);
    const clear=()=>pendingStudio.delete(job);
    job.then(clear,clear);
  }
  async function studioIdle(){while(pendingStudio.size)await Promise.all([...pendingStudio])}
  // Semua permintaan dikirim sebelum transaksi bisa selesai.
  function collect(kv,include,done){
    const main=kv.get('main');
    if(!include){main.onsuccess=()=>done(main.result,new Map());return}
    const keys=kv.getAllKeys(scope()),values=kv.getAll(scope());
    values.onsuccess=()=>done(main.result,new Map(keys.result.map((k,i)=>[k.slice(designKey('').length),values.result[i]])));
  }
  const stamp=records=>JSON.stringify([...records].map(([id,r])=>[id,r.seq]));
  async function bundle(include=true){
    await studioIdle();
    return new Promise((ok,no)=>{
      const tx=db.transaction('kv');
      let result,why;
      collect(tx.objectStore('kv'),include,(record,rows)=>{
        try {
          if(!record||stale(record))throw Error('data diubah di tab lain, muat ulang');
          result={record,stamp:stamp(rows),studio:KippuArchive.encode(record.state,rows)};
        }catch(e){why=e;tx.abort()}
      });
      tx.oncomplete=()=>ok(result);
      tx.onabort=()=>no(why||tx.error||Error('gagal membaca cadangan'));
    });
  }
  const write = (data,snap,ops={}) => new Promise((ok,no)=>{
    const tx=db.transaction(['kv','snapshots'],'readwrite'),kv=tx.objectStore('kv');
    let why,captured;
    collect(kv,!!(snap||ops.capture||ops.copy||ops.expected), (current,rows)=>{
      try {
        if((current?.rev||0)!==rev)throw Error('data diubah di tab lain, muat ulang');
        if(ops.expected&&(ops.expected.rev!==rev||ops.expected.stamp!==stamp(rows)))
          throw Error('data atau desain berubah. Periksa ulang cadangan');
        const old=current?.state,byId=new Map(data.state.trips.map(t=>[t.id,t]));
        if(snap){
          let raw=snap.raw;
          if(Array.isArray(old?.trips)&&!ops.force&&(rows.size||ops.replace||ops.restore)){
            const studio=KippuArchive.encode(old,rows);
            if(studio.designs.length||ops.replace||ops.restore)raw=JSON.stringify({...JSON.parse(raw),studio});
            if(ops.capture)captured=studio.designs;
          }
          tx.objectStore('snapshots').put(raw,snap.key);
        }
        const put=(id,d)=>{
          if(!byId.has(id)||!d)throw Error('desain tidak memiliki trip');
          kv.put({seq:1,design:KippuArchive.clean(d,byId.get(id))},designKey(id));
        };
        if(ops.replace){
          kv.delete(scope());
          for(const {tripId,design} of ops.replace)put(tripId,design);
        }else{
          if(Array.isArray(old?.trips))for(const t of old.trips){
            if(!t?.id||byId.has(t.id))continue;
            if(ops.capture&&rows.has(t.id))captured=[{tripId:t.id,design:rows.get(t.id).design}];
            kv.delete(designKey(t.id));
          }
          if(ops.copy&&rows.has(ops.copy.from))put(ops.copy.to,rows.get(ops.copy.from).design);
          if(ops.restore)for(const row of ops.restore)put(row.tripId,row.design);
        }
        kv.put({...data,rev:rev+1},'main');
      }catch(e){why=e;tx.abort()}
    });
    tx.oncomplete=()=>{rev++;if(ops.capture)ops.capture.designs=captured||[];ok()};
    tx.onabort=()=>no(why||Error('penyimpanan penuh atau tidak tersedia'));
  });
  const snaps = (method, ...args) => new Promise((ok, no) => { const r = db.transaction('snapshots').objectStore('snapshots')[method](...args); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  // Snapshot sah terakhir + generasi antrean, untuk rollback saat tulis gagal
  const createGate = () => {
    let saved = null, gen = 0;
    const mark = d => { saved = JSON.stringify(d); };
    return {
      mark,
      replace: d => { gen++; mark(d); },
      ticket: () => gen,
      async save(d, mine, put) {
        if (mine !== gen) return false;
        if (JSON.stringify(d) !== saved) { await put(d); mark(d); }
        return true;
      },
      rollback() { if (!saved) return null; gen++; return JSON.parse(saved); }
    };
  };
  g.KippuStore = { bundle, trackStudio, studioIdle, loadDesign, saveDesign, open, read, revision: () => rev, peek: get, stale, write, snaps, createGate };
})(window);
