// Model khusus desain. Tidak menyimpan foto, alamat, nama gear, berat, atau opsi berbagi.
((root)=>{
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const paper=k=>['ticket','weight','notes'].includes(k);
  const elements={ticket:['trip','tanggal','code','identity'],weight:['trip','identity'],notes:['trip','identity'],pin:['nama','berat','totalbase','merek'],exif:['bingkai','exifbar','crosshair','koordinat'],mag:['masthead','noedisi','skinout','tanggal'],
    minimal:['ridge','trip','identity'],split:['trip','percent','identity'],receipt:['trip','tanggal','barcode','identity'],
    stamp:['tanggal','altitude','duration','identity'],compare:['trip','percent','identity']};
  const modern=k=>paper(k)||['minimal','split','receipt','stamp','compare'].includes(k);
  const enabled=d=>d.on[d.preset]||elements[d.preset];
  const defaults=()=>({
    preset:'pin',color:'white',style:'shadow',font:100,opacity:100,
    ratio:'auto',fit:'contain',cropX:50,cropY:50,scale:100,angle:0,x:0,y:0,
    pins:[],on:{pin:elements.pin.slice(0,3),exif:elements.exif.slice(0,2),mag:[...elements.mag]}
  });
  const choices={preset:Object.keys(elements),color:['white','dark','terracotta'],style:['shadow','pudar','glass'],
    ratio:['auto','9:16','4:5','1:1','16:9'],fit:['contain','cover']};
  const ranges={font:[75,135],opacity:[25,100],cropX:[0,100],cropY:[0,100],scale:[50,106],angle:[-20,20],x:[-.5,.5],y:[-.5,.5]};
  function read(raw,allowed){
    const d=defaults();
    if (!raw || typeof raw!=='object') return d;
    for(const [k,opts] of Object.entries(choices)) if(opts.includes(raw[k]))d[k]=raw[k];
    for(const [k,[a,b]] of Object.entries(ranges))if(Number.isFinite(raw[k]))d[k]=clamp(raw[k],a,b);
    for(const [k,opts] of Object.entries(elements))if(Array.isArray(raw.on?.[k]))d.on[k]=opts.filter(x=>raw.on[k].includes(x));
    const used=new Set();
    if(Array.isArray(raw.pins))for(const p of raw.pins){
      if(!p||!allowed.has(p.gearId)||used.has(p.gearId)||!Number.isFinite(p.x)||!Number.isFinite(p.y)) continue;
      used.add(p.gearId);
      const pin={gearId:p.gearId,x:clamp(p.x,.035,.965),y:clamp(p.y,.035,.965)};
      if(Number.isFinite(p.lx)&&Number.isFinite(p.ly)) Object.assign(pin,{lx:clamp(p.lx,0,1),ly:clamp(p.ly,0,1)});
      d.pins.push(pin);
    }
    return d;
  }
  function history(initial){
    let current=JSON.stringify(initial);
    const past=[],future=[];
    return {
      push(value){
        const next=JSON.stringify(value);
        if(current===next)return false;
        past.push(current); if(past.length>50)past.shift();
        future.length=0;current=next;return true;
      },
      undo(){if(past.length){future.push(current);current=past.pop()}return JSON.parse(current)},
      redo(){if(future.length){past.push(current);current=future.pop()}return JSON.parse(current)},
      get back(){return !!past.length},get forward(){return !!future.length},
      get snapshot(){return JSON.parse(current)}
    };
  }
  function size(d,img){
    let ratio=img?clamp(img.height/img.width,.5,3):16/9;
    if(d.ratio!=='auto'){const [w,h]=d.ratio.split(':').map(Number);ratio=h/w}
    return [1080,Math.round(1080*ratio)];
  }
  function photoRect(d,img,w,h){
    const fill=d.fit==='cover';
    const scale=(fill?Math.max:Math.min)(w/img.width,h/img.height);
    const width=Math.round(img.width*scale),height=Math.round(img.height*scale);
    return [Math.round((w-width)*(fill?d.cropX/100:.5))||0,Math.round((h-height)*(fill?d.cropY/100:.5))||0,width,height];
  }
  const overlap=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
  // Kandidat terdekat dicoba lebih dulu, dengan area terlarang di sekitar titik, badge dan label lain.
  function arrange(items,occupied,w,h){
    const taken=occupied.slice();
    const boxes=new Map();
    let crowded=false;
    for(const i of items) taken.push({x:i.x-21,y:i.y-21,w:42,h:42});
    for(const i of [...items].sort((a,b)=>Number(b.fixed)-Number(a.fixed))){
      let best,score=Infinity;
      function consider(cx,cy){
        const r={x:clamp(cx-i.w/2,22,w-22-i.w),y:clamp(cy-i.h/2,22,h-22-i.h),w:i.w,h:i.h};
        const cost=taken.reduce((n,b)=>n+overlap(r,b),0);
        if(cost<score){best=r;score=cost}
      }
      if(i.fixed)consider(i.lx,i.ly);
      else for(let j=0;j<9&&score;j++){
        for(const v of [-1,1])for(const a of [i.x<w/2?1:-1,i.x<w/2?-1:1,0]){
          if(!score)break;
          consider(i.x+a*(i.w/2+42),i.y+v*(i.h+32+j*(i.h+12)));
        }
      }
      boxes.set(i.id,best);
      if(score)crowded=true;
      taken.push({x:best.x-6,y:best.y-6,w:best.w+12,h:best.h+12});
    }
    return {boxes,crowded};
  }
  root.KippuStudioModel={clamp,read,defaults,elements,history,size,photoRect,arrange,overlap,modern,enabled,paper};
})(globalThis);
