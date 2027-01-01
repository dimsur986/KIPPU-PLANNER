// Ekspor, impor, dan cadangan lokal. Penggantian data lewat app.commit.
(function (g) {
  g.KippuBackup = { create(app) {
    const MAX_BACKUP = 32e6;
    function backup(suffix, raw) {
      try {
        const key = `${app.key()}_${suffix}`;
        if (raw && !localStorage.getItem(key)) localStorage.setItem(key, raw);
        return true;
      } catch (e) { return false; }
    }
    function saveBlob(blob, filename) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    let exporting=false,reviewing=false;
    async function exportData(){
      if(!KippuStatus.allow()||exporting)return;
      exporting=true;
      const button=document.getElementById('bk-export');
      button.disabled=true;
      try{
        const designs=document.getElementById('bk-studio').checked;
        const photos=document.getElementById('v3-photos').checked;
        await app.idle();
        if(app.failed())throw Error('perubahan terakhir belum tersimpan');
        const {record,studio}=await KippuStore.bundle(designs);
        const state=app.normalize(app.validate(record.state)),group=app.validateGroup(record.group||[]);
        if(!KippuStatus.allow()||KippuStore.stale(record))return;
        const data={...state,gear:photos?state.gear:state.gear.map(KippuV3.clean),group};
        if(designs&&studio.designs.length)data.studio=studio;
        const blob=new Blob([JSON.stringify(data)],{type:'application/json'});
        if(blob.size>MAX_BACKUP)throw Error('ukuran melebihi 32 MB. Coba tanpa foto gear');
        saveBlob(blob,'kippu-planner-backup.json');
        g.KippuNudge?.exported();
      }catch(err){app.toast('Cadangan tidak dibuat. '+err.message,null,true)}
      finally{exporting=false;button.disabled=false}
    }
    async function exportTrips(tripId){
      if(exporting||reviewing||!KippuStatus.allow())return;
      exporting=true;
      const button=document.getElementById('bk-pick');
      button.disabled=true;
      try{
        const include=document.getElementById('bk-studio').checked;
        const photos=!tripId&&document.getElementById('v3-photos').checked;
        await app.idle();
        if(app.failed())throw Error('perubahan terakhir belum tersimpan');
        const {record,studio,stamp}=await KippuStore.bundle(include);
        const source=app.normalize(app.validate(record.state));
        if(!source.trips.length)throw Error('Buat perjalanan dahulu.');
        if(tripId)source.activeTripId=tripId;
        const answer=await KippuPicker.pick({source,designs:studio.designs,exporting:true,photos});
        if(!answer||!KippuStatus.allow())return;
        await app.idle();
        const current=await KippuStore.bundle(include);
        if(current.record.rev!==record.rev||current.stamp!==stamp)
          throw Error('data atau desain berubah. Pilih ulang perjalanan.');
        const file=KippuTransfer.pack(source,studio.designs,answer.ids,photos);
        const blob=new Blob([JSON.stringify(file)],{type:'application/json'});
        if(blob.size>MAX_BACKUP)throw Error('ukuran melebihi 32 MB. Kurangi pilihan atau foto.');
        saveBlob(blob,'kippu-trip-'+(answer.ids.size===1?file.payload.trips[0].code:answer.ids.size)+'-rc7.json');
      }catch(err){app.toast('Paket tidak dibuat. '+err.message,null,true)}
      finally{exporting=false;button.disabled=false}
    }
    // Jalur validasi, tinjauan dan transaksi yang sama untuk JSON dan cadangan perangkat.
    async function review(data,local=false){
      if(reviewing||!KippuStatus.allow())return;
      reviewing=true;
      try{
        const partial=!!data&&Object.hasOwn(data,'kind');
        if(partial)data=KippuTransfer.unpack(data);
        app.validate(data);
        if(data.group!=null)app.validateGroup(data.group);
        const decoded=KippuArchive.decode(data.studio,app.normalize(data));
        await app.idle();
        if(app.failed())throw Error('perubahan terakhir belum tersimpan');
        const {record,stamp,studio}=await KippuStore.bundle();
        if(!KippuStatus.allow())return;
        const before=app.normalize(record.state);
        let {data:clean,removed}=app.cleanIncoming(data);
        const selectionSource=app.normalize(clean);
        if(!partial&&!local&&before.collectionId===clean.collectionId){
          const photos=new Map(before.gear.filter(g=>g.photo).map(g=>[g.id,g]));
          clean={...clean,gear:clean.gear.map(x=>{
            const old=photos.get(x.id);
            return !x.photo&&old?.photo&&old.name===x.name?{...x,photo:old.photo}:x;
          })};
        }
        const next=app.normalize(clean);
        const byId=new Map(next.trips.map(t=>[t.id,t]));
        const designs=decoded?.map(r=>({tripId:r.tripId,design:KippuArchive.clean(r.design,byId.get(r.tripId))}));
        const matching=decoded===null?KippuArchive.matching(before,next,studio.designs):[];
        const answer=await KippuRestore.ask({next,local,designs,matching,oldCount:studio.designs.length,removed,
          partial,canTarget:before.trips.length>0,list:partial?[]:KippuRestore.conflicts(before,next)});
        if(!answer||!KippuStatus.allow())return;
        if(answer.mode==='select'||answer.mode==='design'){
          const config={source:selectionSource,current:before,local:studio.designs,designs:designs||[],preselect:partial};
          const only=answer.mode==='design';
          const result=await (only?KippuPicker.design(config):KippuPicker.pick(config));
          if(!result||!KippuStatus.allow())return;
          const studioOps={restore:result.restore,expected:{rev:record.rev,stamp}};
          const ok=await app.commit(()=>({state:result.state,group:record.group||[]}),
            {studioOps,label:only?'sebelum_desain':'sebelum_tambah'});
          if(ok)app.toast(only?'Desain stiker dipulihkan.':result.count+' perjalanan ditambahkan · '+result.restore.length+' desain');
          return;
        }
        if(partial||!['same','copy'].includes(answer.mode))throw Error('Pilihan impor tidak valid.');
        const known=new Set(clean.gear.map(x=>x.id));
        let refs=KippuIntegrity.dropRefs(data.group||record.group||[],new Set(data.gear.filter(x=>!known.has(x.id)).map(x=>x.id)));
        if(answer.mode==='copy')({data:clean,rows:refs}=KippuRestore.independent(clean,refs,KippuIntegrity.newId()));
        const replace=designs??(answer.keep?matching:[]);
        const studioOps={replace,expected:{rev:record.rev,stamp}};
        if(await app.commit(()=>({state:app.normalize(clean),group:refs}),{studioOps,label:local?'sebelum_pulih':'sebelum_impor'})){
          app.toast((local?'Cadangan dipulihkan':'Impor berhasil')+' · '+replace.length+' desain');
          if(!local)await app.afterImport();
        }
      }finally{reviewing=false}
    }
    async function importData(e){
      const input=e.target,file=input.files[0];
      input.value='';
      if(!file||!KippuStatus.allow())return;
      try{
        if(file.size>MAX_BACKUP)throw Error('file lebih dari 32 MB');
        await review(JSON.parse(await file.text()));
      }catch(err){app.toast('Import ditolak. '+err.message,null,true)}
    }
    return {backup,saveBlob,exportData,exportTrips,importData,review};
  }};
})(window);
