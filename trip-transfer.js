// Model transfer. Masukan sudah lolos validasi dan normalisasi data aplikasi.
((root)=>{
  const kind='kippu-trip-pack';
  const byId=rows=>new Map(rows.map(x=>[x.id,x]));
  const designsByTrip=rows=>new Map(rows.map(x=>[x.tripId,x.design]));
  function selection(source,designs,ids){
    const trips=source.trips.filter(t=>ids.has(t.id));
    if(!trips.length||trips.length!==ids.size)throw Error('Pilih trip yang tersedia.');
    const needed=new Set();
    for(const t of trips)for(const i of t.items)needed.add(i.id);
    const gear=source.gear.filter(g=>needed.has(g.id));
    if(gear.length!==needed.size)throw Error('Gear trip tidak lengkap.');
    return {trips,gear,designs:designs.filter(r=>ids.has(r.tripId))};
  }
  function pack(source,designs,ids,photos){
    const chosen=selection(source,designs,ids);
    const payload={schemaVersion:3,trips:chosen.trips,gear:chosen.gear.map(({photo,...g})=>photos&&photo?{...g,photo}:g)};
    if(chosen.designs.length)payload.studio={version:KippuArchive.versionOf(chosen.designs),designs:chosen.designs};
    // Pembungkus mencegah versi lama menganggap paket sebagian sebagai pengganti koleksi.
    return {kind,version:1,payload};
  }
  function unpack(file){
    if(!file||file.kind!==kind||file.version!==1||file.payload?.schemaVersion!==3||
      !Array.isArray(file.payload.trips)||!file.payload.trips.length)throw Error('Paket trip tidak valid atau versinya lebih baru.');
    return file.payload;
  }
  function sameGear(a,b){
    return a&&b&&['name','weight','type','category','brand','weightSource'].every(k=>a[k]===b[k])&&(!b.photo||a.photo===b.photo);
  }
  function allocate(id,used,reserved){
    if(!used.has(id)){used.add(id);return id}
    let n=2,candidate;
    do candidate=id+'_rc'+n++;while(used.has(candidate)||reserved.has(candidate));
    used.add(candidate);return candidate;
  }
  function remapDesign(d,ids){
    if(!d)return undefined;
    return {...d,pins:d.pins.filter(p=>ids.has(p.gearId)).map(p=>({...p,gearId:ids.get(p.gearId)}))};
  }
  // Bidang telah diurutkan oleh normalizeState dan KippuArchive.
  function tripKey({id,code,...trip}){return JSON.stringify(trip)}
  function plan(current,local,source,designs,ids){
    const chosen=selection(source,designs,ids);
    const used=new Set(current.gear.map(g=>g.id)), reserved=new Set(chosen.gear.map(g=>g.id));
    const look=byId(current.gear), gearIds=new Map(),extra=[],claimed=new Set();
    const unresolved=[];
    for(const g of chosen.gear){
      if(sameGear(look.get(g.id),g)){gearIds.set(g.id,g.id);claimed.add(g.id)}
      else unresolved.push(g);
    }
    // Pertahankan dua barang berbeda sekalipun namanya identik.
    for(const g of unresolved){
      const copy=current.gear.find(x=>!claimed.has(x.id)&&!reserved.has(x.id)&&
        x.id.startsWith(g.id+'_rc')&&/^\d+$/.test(x.id.slice(g.id.length+3))&&sameGear(x,g));
      const id=copy?.id||allocate(g.id,used,reserved);
      claimed.add(id);gearIds.set(g.id,id);
      if(!copy)extra.push({...g,id});
    }
    const tripIds=new Set(current.trips.map(t=>t.id)),sourceIds=new Set(chosen.trips.map(t=>t.id));
    const original=designsByTrip(local),incoming=designsByTrip(chosen.designs);
    const add=[],restore=[],duplicates=[],seen=new Map();
    for(const t of current.trips){
      const key=tripKey(t);
      if(!seen.has(key))seen.set(key,[]);
      seen.get(key).push(t.id);
    }
    const consumed=new Set();
    for(const src of chosen.trips){
      const trip={...src,items:src.items.map(i=>({...i,id:gearIds.get(i.id)}))};
      const design=remapDesign(incoming.get(src.id),gearIds);
      const matches=seen.get(tripKey(trip))||[];
      const match=matches.find(id=>!consumed.has(id)&&(!design||JSON.stringify(design)===JSON.stringify(original.get(id)))&&(id===src.id||
        (id.startsWith(src.id+'_rc')&&/^\d+$/.test(id.slice(src.id.length+3)))));
      if(match){consumed.add(match);duplicates.push(src);continue}
      trip.id=allocate(src.id,tripIds,sourceIds);add.push(trip);
      if(design)restore.push({tripId:trip.id,design});
    }
    const trips=[...current.trips,...add],gear=[...current.gear,...extra];
    if(trips.length>500||gear.length>2000)throw Error('Batas koleksi 500 trip dan 2.000 gear. Kurangi pilihan.');
    return {state:{...current,trips,gear,activeTripId:current.activeTripId||add[0]?.id||''},
      restore,duplicates,add,extra,reused:chosen.gear.length-extra.length};
  }
  // Hanya pasangkan ID dengan nama sama, atau nama + merek yang unik di kedua trip.
  function designOnly(source,srcId,design,target,targetId){
    const from=source.trips.find(t=>t.id===srcId),to=target.trips.find(t=>t.id===targetId);
    if(!from||!to||!design)throw Error('Trip atau desain tidak tersedia.');
    const index=(s,t)=>{
      const all=byId(s.gear),gear=new Map(),unique=new Map();
      for(const i of t.items){
        const g=all.get(i.id),k=JSON.stringify([g.name,g.brand]);
        gear.set(g.id,g);unique.set(k,unique.has(k)?null:g.id);
      }
      return {gear,unique};
    };
    const a=index(source,from),b=index(target,to),ids=new Map(),missed=[],used=new Set();
    for(const pin of design.pins){
      const g=a.gear.get(pin.gearId),same=b.gear.get(pin.gearId);
      const k=JSON.stringify([g.name,g.brand]);
      const id=(same?.name===g.name&&same.brand===g.brand)?g.id:(a.unique.get(k)?b.unique.get(k):null);
      if(id&&!used.has(id)){ids.set(g.id,id);used.add(id)}
      else missed.push(g.name);
    }
    const next=remapDesign(design,ids);
    const empty=next.preset==='pin'&&!next.on.pin.includes('totalbase')&&!next.pins.some(p=>to.items.some(i=>i.id===p.gearId&&!i.ghosted));
    return {row:{tripId:targetId,design:next},missed,empty};
  }
  root.KippuTransfer={kind,selection,pack,unpack,plan,designOnly};
})(globalThis);
