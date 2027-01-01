// Pemulihan backup: koleksi yang sama vs salinan independen (fungsi murni + dialog)
(function (g) {
  // Hanya rujukan yang terbukti lokal (awalan cid file DAN trip ada di file) yang dipetakan ulang
  const independent = (data, rows, newCid) => {
    const old = data.collectionId;
    return {
      data: { ...data, collectionId: newCid },
      rows: rows.map(r => old && data.trips.some(t => String(r.src || '').startsWith(`${old}/${t.id}:`)) ? { ...r, src: newCid + r.src.slice(old.length) } : r)
    };
  };
  const body = x => JSON.stringify(x, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v);
  const conflicts = (cur, next) => ['gear', 'trips'].flatMap(k => cur[k].flatMap(a => {
    const b = next[k].find(x => x.id === a.id);
    return !b ? [`Hilang: ${a.name}`] : body(a) !== body(b) ? [`Berbeda: ${a.name} → ${b.name}`] : [];
  }));
  function dialog(id,title,tag,build){
    return new Promise(resolve=>{
      const d=document.createElement('dialog');
      d.className='bk-dialog';d.id=id;
      d.setAttribute('aria-labelledby',id+'-title');
      const add=(tag,text,parent=d,cls='')=>{
        const n=document.createElement(tag);
        if(cls)n.className=cls;
        n.textContent=text;parent.append(n);return n;
      };
      add('span',tag,d,'bk-tag');
      add('h2',title).id=id+'-title';
      const action=(label,value,cls='')=>{
        const b=add('button',label,d,cls);
        b.type='button';b.onclick=()=>d.close(value);
        return b;
      };
      const result=build({add,action,d});
      const cancel=action(state.lang==='en'?'Cancel':'Batal','','bk-cancel');
      cancel.autofocus=true;
      d.onclose=()=>{d.remove();resolve(d.returnValue?result(d.returnValue):null)};
      document.body.append(d);d.showModal();d.scrollTop=0;
    });
  }
  function ask({partial,canTarget,next,local,designs,oldCount,matching,list,removed}){
    const T=(a,b)=>state.lang==='en'?b:a;
    return dialog('bk-review',partial?T('Paket perjalanan','Trip package'):local?T('Pulihkan cadangan?','Restore backup?'):T('Impor koleksi?','Import collection?'),
      local?T('CADANGAN LOKAL','ON THIS DEVICE'):'KIPPU / JSON',({add,action,d})=>{
        const stats=add('div','',d,'bk-stats');
        for(const [n,label] of [[next.trips.length,'Trip'],[next.gear.length,'Gear'],[designs?.length||0,T('Desain','Designs')]]){
          const tile=add('div','',stats);add('b',n,tile);add('span',label,tile);
        }
        if(next.trips.length){
          const option=(caption,help,mode,id)=>{
            const b=action(caption,mode,'tr-option');b.id=id;
            add('small',help,b);
          };
          option(T('Tambahkan perjalanan pilihan','Add selected trips'),T('Pertahankan perjalanan dan grup saat ini.','Keep your current trips and group.'),'select','bk-select');
          if(designs?.length&&canTarget)option(T('Pulihkan desain saja','Restore design only'),T('Pilih satu desain untuk perjalanan yang sudah ada.','Apply a saved design to an existing trip.'),'design','bk-design');
        }
        if(partial){
          add('p',T('Paket ini hanya bisa ditambahkan ke koleksi.','This package can only be added to your collection.'));
          return mode=>({mode});
        }
        add('strong',T('Ganti seluruh koleksi','Replace entire collection'),d,'tr-heading');
        add('p',T('Perjalanan, barang, grup dan preferensi akan diganti. Cadangan lokal dibuat lebih dahulu.',
          'Trips, gear, groups and preferences will be replaced after a local backup.'));
        if(removed)add('p',removed+T(' contoh lama tidak ikut.',' legacy samples omitted.'));
        if(designs?.length){
          const count=designs.reduce((s,r)=>s+r.design.pins.length,0);
          add('strong',count+T(' pin dalam cadangan',' pins in this backup'));
          const trips=new Map(next.trips.map(t=>[t.id,t.name]));
          const details=add('details','');
          add('summary',T('Lihat desain','View designs'),details);
          add('div',designs.map(r=>trips.get(r.tripId)+' · '+r.design.pins.length+' pin').join('\n'),details,'bk-rows');
        }else add('strong',T('Cadangan ini tidak memuat desain.','This backup has no designs.'));
        let keep;
        if(matching.length){
          const label=add('label','');
          keep=add('input','',label);keep.type='checkbox';keep.checked=true;keep.id='bk-keep';
          add('span',T('Pertahankan '+matching.length+' desain lokal yang cocok','Keep '+matching.length+' matching local designs'),label);
        }
        if(oldCount)add('p',T(oldCount+' desain saat ini dicadangkan sebelum diganti.',oldCount+' current designs will be backed up before replacement.'));
        if(list.length){
          const details=add('details','');
          add('summary',list.length+T(' perubahan atau penghapusan',' changes or removals'),details);
          add('div',list.join('\n'),details,'bk-rows');
        }
        const primary=action(local?T('Pulihkan','Restore'):T('Impor dan ganti data','Import and replace'),'same','bk-primary');
        primary.id='bk-apply';
        if(!local&&next.collectionId){
          action(T('Buat salinan independen','Create independent copy'),'copy').id='bk-independent';
          add('p',T('Salinan independen mengganti data aktif dan memakai identitas koleksi baru. Desain lokal lama hanya ada di cadangan.',
            'An independent copy replaces the current data with a new collection ID. Old local designs stay in the backup.'));
        }
        return mode=>({mode,keep:mode==='same'&&!!keep?.checked});
      });
  }
  function choose(keys,prefix){
    const en=state.lang==='en';
    return dialog('bk-history',en?'Choose a backup':'Pilih cadangan',en?'ON THIS DEVICE':'DI PERANGKAT INI',({add,action})=>{
      add('p',en?'Select a backup to preview its contents.':'Pilih untuk melihat isi sebelum memulihkan.');
      for(const [i,key] of keys.entries()){
        const time=Number(key.split('_').pop());
        const date=time>1e11&&time<8.64e15?new Date(time).toLocaleString(en?'en-GB':'id-ID',{dateStyle:'medium',timeStyle:'medium'}):'';
        const raw=key.slice(prefix.length+1).replace(/_\d{12,}$/,'');
        const name=(en?{sebelum_tambah:'Before adding trips',sebelum_desain:'Before restoring design',sebelum_ganti:'Before replacement',sebelum_reset:'Before reset',sebelum_bersih:'Before cleanup',sebelum_impor:'Before import',sebelum_pulih:'Before restore'}:{sebelum_tambah:'Sebelum tambah trip',sebelum_desain:'Sebelum pulihkan desain',sebelum_ganti:'Sebelum ganti data',sebelum_reset:'Sebelum reset',sebelum_bersih:'Sebelum pembersihan',sebelum_impor:'Sebelum impor',sebelum_pulih:'Sebelum pemulihan'})[raw]||raw.replaceAll('_',' ');
        const row=action(date||name,String(i),'bk-archive');
        if(date)add('small',name,row);
      }
      return index=>keys[Number(index)];
    });
  }
  g.KippuRestore={independent,conflicts,ask,choose,dialog};
})(typeof window==='undefined'?globalThis:window);
