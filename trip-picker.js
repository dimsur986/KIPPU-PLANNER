((root)=>{
  const T=(id,en)=>state.lang==='en'?en:id;
  const name=d=>({ticket:'Ticket',weight:'Weight',notes:'Field Notes',pin:'Pin Label',exif:'Viewfinder EXIF',mag:T('Majalah','Magazine'),minimal:'Minimal Stats',split:'Weight Split',receipt:'Trail Receipt',stamp:'Mountain Stamp',compare:'Before & After'})[d.preset];
  function init(d,kind){
    d.classList.add('tr-dialog');
    d.dataset.flow=kind;
  }
  function button(add,parent,text,id,click){
    const b=add('button',text,parent);
    b.id=id;b.type='button';b.onclick=click;return b;
  }
  function pick({source,designs,current,local,exporting=false,photos=false,preselect=false}){
    const M=KippuTransfer;
    const title=exporting?T('Ekspor perjalanan pilihan','Export selected trips'):T('Tambahkan perjalanan','Add trips');
    return KippuRestore.dialog('tr-picker',title,'KIPPU / JSON',({add,action,d})=>{
      init(d,'pick');
      const notes=exporting
        ?T('Hanya perjalanan terpilih dan barang terkait. Data grup dan preferensi tidak ikut.','Only selected trips and their gear. Group data and preferences are excluded.')
        :T('Perjalanan dan grup yang sudah ada tetap tersimpan. Perjalanan yang berbeda akan ditambahkan sebagai salinan.','Existing trips and groups are kept. Changed trips are added as copies.');
      const intro=add('p',notes);
      const search=add('input','');search.id='tr-search';search.type='search';
      search.placeholder=T('Cari nama atau kode perjalanan','Search trips by name or code');
      search.setAttribute('aria-label',search.placeholder);
      const bar=add('div','',d,'tr-bar');
      const counter=add('strong','',bar);
      const ids=new Set(preselect?source.trips.map(t=>t.id):exporting?[source.activeTripId]:source.trips.length===1?[source.trips[0].id]:[]);
      const toggle=button(add,bar,'','tr-toggle',()=>{
        const visible=rows.filter(r=>!r.label.hidden),on=visible.some(r=>!r.box.checked);
        for(const r of visible){r.box.checked=on;on?ids.add(r.id):ids.delete(r.id)}
        refresh();
      });
      const list=add('div','',d,'tr-list');
      const map=new Map(designs.map(r=>[r.tripId,r.design]));
      const rows=source.trips.map(t=>{
        const label=add('label','',list,'tr-row');
        const box=add('input','',label);box.type='checkbox';box.value=t.id;box.checked=ids.has(t.id);
        const text=add('span','',label),design=map.get(t.id);
        add('b',t.name,text);
        add('small',[t.code,t.items.length+' gear',design&&name(design)].filter(Boolean).join(' · '),text);
        box.onchange=()=>{box.checked?ids.add(t.id):ids.delete(t.id);refresh()};
        return {box,label,id:t.id,key:(t.name+' '+t.code).toLowerCase()};
      });
      const none=add('p',T('Perjalanan tidak ditemukan.','No matching trips.'),list);
      const footer=add('section','',d,'tr-foot');
      const total=add('div','',footer,'tr-total');total.setAttribute('role','status');
      const summary=add('details','',footer,'tr-summary');
      add('summary',T('Rincian pilihan','Selection details'),summary);
      const details=add('div','',summary,'bk-rows');
      const submit=action('','ok','bk-primary');submit.id='tr-submit';footer.append(submit);
      let value;
      function refresh(){
        const visible=rows.filter(r=>!r.label.hidden);
        none.hidden=!!visible.length;toggle.disabled=!visible.length;
        toggle.textContent=visible.some(r=>!r.box.checked)?T('Pilih semua','Select all'):T('Lepas pilihan','Clear shown');
        counter.textContent=ids.size+T(' dipilih',' selected')+(search.value?' · '+visible.length+T(' terlihat',' shown'):'');
        submit.textContent=exporting?T('Unduh paket JSON','Download JSON'):T('Tambahkan perjalanan','Add trips');
        summary.hidden=true;submit.disabled=true;value=null;total.classList.remove('tr-warning');
        if(exporting)intro.textContent=notes;
        if(!ids.size){total.textContent=T('Pilih setidaknya satu perjalanan.','Select at least one trip.');return}
        try{
          const selected=M.selection(source,designs,ids);
          if(exporting){
            const min=['','RC7','RC8','RC8.1'][KippuArchive.versionOf(selected.designs)];
            intro.textContent=notes+' '+T('Paket ini memerlukan '+min+' atau lebih baru.','This package requires '+min+' or later.');
            value={ids:new Set(ids)};
            total.textContent=[selected.gear.length+' gear',selected.designs.length+T(' desain',' designs'),
              (photos?selected.gear.filter(g=>g.photo).length:0)+T(' foto barang',' gear photos')].join(' · ');
            details.textContent=selected.trips.map(t=>t.code+'  '+t.name).join('\n');
          }else{
            const plan=M.plan(current,local,source,designs,ids);
            const n=plan.add.length;
            const normalized=normalizeState(plan.state);
            const added=normalized.trips.slice(current.trips.length);
            value={state:normalized,restore:plan.restore,count:n};
            submit.textContent=n?T('Tambahkan '+n+' trip','Add '+n+' trips'):T('Semua sudah ada','Already imported');
            total.textContent=[plan.extra.length+T(' barang baru',' new gear'),plan.reused+T(' dipakai ulang',' reused'),
              plan.restore.length+T(' desain',' designs'),plan.duplicates.length+T(' perjalanan dilewati',' trips skipped')].join(' · ');
            details.textContent=[...added.map(t=>'+ '+t.code+'  '+t.name),...plan.duplicates.map(t=>'= '+t.name+T(' (sudah ada)',' (existing)'))].join('\n');
            if(!n)value=null;
          }
          summary.hidden=false;submit.disabled=!value;
        }catch(err){total.textContent=err.message;total.classList.add('tr-warning')}
      }
      search.oninput=()=>{
        const key=search.value.trim().toLowerCase();
        for(const r of rows)r.label.hidden=!r.key.includes(key);
        refresh();
      };
      refresh();
      return ()=>value;
    });
  }
  function design({source,designs,current,local}){
    return KippuRestore.dialog('tr-design',T('Pulihkan desain stiker','Restore a sticker design'),'STICKER STUDIO',({add,action,d})=>{
      init(d,'design');
      const from=new Map(source.trips.map(t=>[t.id,t]));
      add('p',T('Pilih desain cadangan dan perjalanan tujuan. Barang, berat dan data grup tetap mengikuti koleksi aktif.','Choose a saved design and destination. Gear, weights and groups stay unchanged.'));
      function select(label,id,options){
        const wrap=add('label',label,d,'tr-select');
        const s=add('select','',wrap);s.id=id;
        for(const [v,t] of options)s.add(new Option(t,v));
        return s;
      }
      const src=select(T('Desain dari','Design from'),'tr-from',designs.map(r=>[r.tripId,from.get(r.tripId).code+' · '+from.get(r.tripId).name+' / '+name(r.design)]));
      const dest=select(T('Terapkan ke','Apply to'),'tr-to',current.trips.map(t=>[t.id,t.code+' · '+t.name]));
      const preview=add('div','',d,'tr-preview');
      const expand=button(add,preview,'','tr-expand',()=>{
        expand.setAttribute('aria-pressed',preview.classList.toggle('large'));
      });
      expand.setAttribute('aria-label',T('Perbesar atau perkecil pratinjau','Toggle preview size'));
      expand.setAttribute('aria-pressed','false');
      const cv=add('canvas','',expand);cv.id='tr-canvas';
      const caption=add('div','',preview);
      const statsForTrip=KippuCore.stats;
      const stats=add('div','',caption,'tr-total');
      const weight=add('small','',caption);
      add('small',T('Ketuk gambar untuk memperbesar.','Tap thumbnail to enlarge.'),caption);stats.setAttribute('role','status');
      const lost=add('div','',d,'bk-rows');
      const warn=add('p','');
      const submit=action(T('Terapkan desain','Apply design'),'ok','bk-primary');submit.id='tr-apply';
      let value;
      function update(){
        const row=designs.find(r=>r.tripId===src.value);
        const {row:transfer,missed,empty}=KippuTransfer.designOnly(source,row.tripId,row.design,current,dest.value);
        const existing=local.find(r=>r.tripId===dest.value);
        const unchanged=existing&&JSON.stringify(existing.design)===JSON.stringify(transfer.design);
        const trip=current.trips.find(t=>t.id===dest.value),design=transfer.design;
        const lines=tripLines(trip),s=statsForTrip(lines),sim=simulating(trip);
        [cv.width,cv.height]=KippuStudioModel.size(design);
        expand.dataset.color=design.color;
        paintSticker(cv,design,{trip,s,lines,sim,name:trip.name.toUpperCase()},'');
        weight.textContent=(sim?'SIMULASI · ':'')+'Base '+formatWeight(s.base)+' · '+cv.width+' × '+cv.height;
        stats.textContent=name(row.design)+' · '+transfer.design.pins.length+'/'+row.design.pins.length+T(' pin cocok',' pins matched');
        lost.textContent=missed.length?T('Pin dilewati karena barang tidak ditemukan atau ganda. ','Skipped missing or ambiguous gear. ')+missed.join(', '):'';
        lost.hidden=!missed.length;
        warn.textContent=empty?T('Tidak ada elemen pin yang dapat ditampilkan. Pilih perjalanan lain.','No visible pin elements. Choose another trip.'):
          unchanged?T('Desain ini sudah terpasang.','This design is already applied.'):
          existing?T('Desain tujuan akan diganti. Salinan lama disimpan di Pulihkan cadangan.','The previous design will be kept in local backups.'):
          T('Desain ditambahkan ke perjalanan tujuan.','The design will be added to this trip.');
        submit.disabled=!!(empty||unchanged);
        value={state:current,restore:[transfer]};
      }
      function suggest(){
        const t=from.get(src.value);
        dest.value=current.trips.find(v=>v.id===t.id&&v.name===t.name)?.id||current.activeTripId;
        update();
      }
      src.onchange=suggest;dest.onchange=update;suggest();
      document.fonts.ready.then(()=>{if(d.open)update()});
      return ()=>value;
    });
  }
  root.KippuPicker={pick,design};
})(globalThis);
