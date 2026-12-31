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
  const write = (data, snap) => new Promise((ok, no) => {
    const tx = db.transaction(['kv', 'snapshots'], 'readwrite'), s = tx.objectStore('kv'); let why;
    const get = s.get('main');
    get.onsuccess = () => {
      if ((get.result?.rev || 0) !== rev) { why = new Error('data diubah di tab lain, muat ulang'); return tx.abort(); }
      try { if (snap) tx.objectStore('snapshots').put(snap.raw, snap.key); s.put({ ...data, rev: rev + 1 }, 'main'); } catch (e) { why = e; tx.abort(); }
    };
    tx.oncomplete = () => { rev++; ok(); };
    tx.onabort = () => no(why || new Error('penyimpanan penuh atau tidak tersedia'));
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
  g.KippuStore = { open, read, revision: () => rev, peek: get, stale, write, snaps, createGate };
})(window);
