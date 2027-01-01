// Format portabel, terpisah dari rekaman IndexedDB dan skema utama.
((root)=>{
  const model=root.KippuStudioModel;
  const clean=(design,trip)=>model.read(design,new Set(trip.items.map(i=>i.id)));
  const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
  function same(a,b){
    if(a===b)return true;
    if(Array.isArray(a))return Array.isArray(b)&&a.length===b.length&&a.every((x,i)=>same(x,b[i]));
    return object(a)&&object(b)&&Object.keys(a).length===Object.keys(b).length&&
      Object.keys(b).every(k=>Object.hasOwn(a,k)&&same(a[k],b[k]));
  }
  // Pertahankan format RC7 bila seluruh desain memakai fitur lama.
  function versionOf(rows){
    const presets=rows.flatMap(({design})=>[design.preset,...Object.keys(design.on)]);
    if(presets.some(model.paper))return 4;
    if(presets.some(k=>k==='stamp'||k==='compare'))return 3;
    return presets.some(model.modern)?2:1;
  }
  function encode(state,records){
    const designs=[];
    for(const trip of state.trips){
      const d=records.get(trip.id)?.design;
      if(d)designs.push({tripId:trip.id,design:clean(d,trip)});
    }
    return {version:versionOf(designs),designs};
  }
  function decode(value,state){
    if(value===undefined)return null;
    const fail=()=>{throw Error('Format desain stiker tidak valid. Data tetap utuh.')};
    if(!object(value)||![1,2,3,4].includes(value.version)||Object.keys(value).length!==2||
       !Array.isArray(value.designs)||value.designs.length>state.trips.length)fail();
    const trips=new Map(state.trips.map(t=>[t.id,t])), seen=new Set();
    const rows=value.designs.map(item=>{
      if(!object(item)||Object.keys(item).length!==2)fail();
      const {tripId,design}=item,trip=trips.get(tripId);
      if(!trip||seen.has(tripId)||!object(design)||!Array.isArray(design.pins)||design.pins.length>trip.items.length)fail();
      seen.add(tripId);
      const safe=clean(design,trip);
      if(!same(design,safe))fail();
      return {tripId,design:safe};
    });
    if(versionOf(rows)!==value.version)fail();
    return rows;
  }
  // Berkas lama tanpa desain hanya dapat menggunakan kembali trip dan gear yang cocok.
  function matching(before,after,designs){
    if(before.collectionId!==after.collectionId)return [];
    const oldTrips=new Map(before.trips.map(t=>[t.id,t])),trips=new Map(after.trips.map(t=>[t.id,t]));
    const names=s=>new Map(s.gear.map(g=>[g.id,g.name]));
    const prev=names(before),next=names(after);
    const result=[];
    for(const {tripId,design} of designs){
      const t=trips.get(tripId),old=oldTrips.get(tripId);
      if(!t||!old||t.name!==old.name||t.code!==old.code)continue;
      const d=clean(design,t);
      d.pins=d.pins.filter(p=>prev.get(p.gearId)===next.get(p.gearId));
      result.push({tripId,design:d});
    }
    return result;
  }
  root.KippuArchive={clean,encode,decode,matching,versionOf};
})(globalThis);
