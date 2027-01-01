// Renderer menggunakan ukuran ekspor. Kontrol dan foto pratinjau berada di lapisan terpisah.
window.paintSticker = function(canvas,d,info,coords){
  const {clamp,arrange}=KippuStudioModel;
  const {trip,s,lines,sim}=info;
  const w=canvas.width,h=canvas.height,c=canvas.getContext('2d');
  const ink={white:'#FFFFFF',dark:'#1E2321',terracotta:'#D65A31'}[d.color];
  const accent='#D65A31',mono='"IBM Plex Mono",monospace',head='"Plus Jakarta Sans",sans-serif';
  const on=k=>d.on[d.preset].includes(k),font=d.font/100;
  c.clearRect(0,0,w,h);
  c.save();
  c.globalAlpha=d.opacity/100*(d.style==='pudar' ? .7 : 1);
  if(d.style==='shadow'){
    c.shadowColor=d.color==='dark'?'rgba(255,255,255,.6)':'rgba(0,0,0,.55)';
    c.shadowBlur=10;c.shadowOffsetY=3;
  }
  function type(t,x,y,px,max=w-80,align='left',color=ink,f=mono,weight=600){
    c.font=weight+' '+px+'px '+f;c.fillStyle=color;c.textAlign=align;
    c.fillText(t,x,y,max);
  }
  function box(x,y,width,height,r,col){
    c.beginPath();c.roundRect(x,y,width,height,r);c.fillStyle=col;c.fill();
  }
  function glass(x,y,width,height){
    if(d.style==='glass')box(x,y,width,height,16,d.color==='dark'?'rgba(255,255,255,.78)':'rgba(15,26,22,.62)');
  }
  function line(a,b,x,y,width=3){
    c.strokeStyle=ink;c.lineWidth=width;c.beginPath();c.moveTo(a,b);c.lineTo(x,y);c.stroke();
  }
  const simY=d.preset==='mag'?h*.445:126;
  const reserved=sim?[{x:w/2-114,y:simY-7,w:228,h:64}]:[];
  let layout={boxes:new Map(),crowded:false}, empty=false;
  if(KippuStudioModel.paper(d.preset)){
    c.shadowColor='transparent';c.shadowBlur=c.shadowOffsetY=0;
    c.globalAlpha=d.opacity/100;
    KippuPaper.paint(c,d,info,{ink:d.color==='dark'?'#1E2321':'#FFFFFF',mono,head});
    c.restore();
    return {...layout,empty:false,pins:[]};
  }
  if(KippuStudioModel.modern(d.preset)){
    KippuStatsArt.paint(c,d,info,{ink,mono,head,glass,box});
    c.restore();
    return {...layout,empty:false,pins:[]};
  }
  if(d.preset==='pin'){
    const fs=Math.round(41*font);
    if(on('totalbase')){
      const base='BASE '+formatWeight(s.base);
      c.font='600 '+fs+'px '+mono;
      const width=Math.ceil(c.measureText(base).width)+86;
      const x=w-width-36,y=h-114;
      reserved.push({x,y,w:width,h:78});
      glass(x,y,width,78);
      box(x+18,y+29,20,20,10,accent);
      type(base,x+54,y+39+fs*.33,fs,width-62);
    }
    const byId=new Map(lines.map(l=>[l.g.id,l]));
    const pins=[];
    for(const pin of d.pins){
      const item=byId.get(pin.gearId);
      if(!item)continue;
      const {g,qty}=item;
      const suffix=on('berat')?formatWeight(g.weight*qty):'';
      let label=[on('nama')&&g.name,on('merek')&&g.brand].filter(Boolean).join(' • ');
      c.font='600 '+fs+'px Inter,sans-serif';
      const limit=Math.min(660,w*.65)-c.measureText(suffix).width-52;
      if(c.measureText(label).width>limit){
        let partial='';
        for(const ch of label){if(c.measureText(partial+ch+'…').width>limit)break;partial+=ch}
        label=partial+'…';
      }
      const t=[label,suffix].filter(Boolean).join(' • ');
      const i={id:g.id,x:pin.x*w,y:pin.y*h,fixed:Number.isFinite(pin.lx),lx:pin.lx*w,ly:pin.ly*h,
        t,w:Math.ceil(c.measureText(t).width)+40,h:fs+34};
      pins.push(i);
    }
    empty=!pins.length&&!on('totalbase');
    layout=arrange(pins.filter(i=>i.t),reserved,w,h);
    layout.pins=pins;
    for(const i of pins){
      const r=layout.boxes.get(i.id);
      if(r)line(i.x,i.y,clamp(i.x,r.x,r.x+r.w),clamp(i.y,r.y,r.y+r.h));
      box(i.x-14,i.y-14,28,28,14,accent);
      box(i.x-5,i.y-5,10,10,5,'#fff');
    }
    for(const i of pins){
      const r=layout.boxes.get(i.id);
      if(r){
        glass(r.x,r.y,r.w,r.h);
        type(i.t,r.x+20,r.y+r.h/2+fs*.34,fs,r.w-38,'left',ink,'Inter,sans-serif');
      }
    }
  }else if(d.preset==='exif'){
    if(on('bingkai'))for(const [x,y,a,b] of [[48,48,1,1],[w-48,48,-1,1],[48,h-48,1,-1],[w-48,h-48,-1,-1]]){
      line(x,y,x+72*a,y,5);line(x,y,x,y+72*b,5);
    }
    if(on('crosshair')){line(w/2-30,h/2,w/2+30,h/2);line(w/2,h/2-30,w/2,h/2+30)}
    box(82,81,18,18,9,accent);
    type('KIPPU • '+trip.code,116,101,30*font);
    if(on('exifbar')||(on('koordinat')&&coords)){
      const goal=baseGoal(trip);
      const bars=on('exifbar')?[['BASE',formatWeight(s.base)],['WORN',formatWeight(s.worn)],['CONS',formatWeight(s.consumable)],
        [goal.personal?'TARGET':'ACUAN',formatWeight(goal.grams)+(goal.personal&&goal.base&&goal.ok?' ✓':'')]]:[];
      if(on('koordinat')&&coords)bars.push(['LOC',coords]);
      const span=(w-148)/bars.length, y=h-192;
      glass(72,y,w-144,124);
      bars.forEach(([key,val],i)=>{
        const x=74+i*span;
        if(i)line(x,y+20,x,y+104,2);
        type(key,x+18,y+43,23*font,span-32);
        type(val,x+18,y+96,32*font,span-32);
      });
    }
  }else{
    // Batasi kotak rotasi terhadap bidang cetak dan sisakan margin untuk bayangan.
    const a=d.angle*Math.PI/180,cos=Math.abs(Math.cos(a)),sin=Math.abs(Math.sin(a));
    const rw=w*.92*cos+h*.96*sin,rh=w*.92*sin+h*.96*cos;
    const zoom=Math.min(d.scale/100,(w-24)/rw,(h-20)/rh);
    const dx=(w-rw*zoom)/2-10,dy=(h-rh*zoom)/2-8;
    c.save();c.translate(w/2+clamp(d.x*w,-dx,dx),h/2+clamp(d.y*h,-dy,dy));
    c.rotate(a);c.scale(zoom,zoom);c.translate(-w/2,-h/2);
    if(on('noedisi'))type('KIPPU  /  GEAR LOG  •  '+trip.code,w*.075,h*.1,24*font,w*.56);
    if(on('tanggal'))type((trip.doneAt||today()).replaceAll('-','.'),w*.925,h*.1,24*font,w*.27,'right');
    if(on('masthead'))type('KIPPU',w/2,h*.357,Math.min(235*font,h*.232),w*.86,'center',ink,head,700);
    const y=Math.min(h*.82,h-206);
    glass(60,y-12,558,196);line(80,y,590,y,3);
    type(info.name,80,y+42,Math.min(34,29*font),510,'left',ink,head,700);
    type(formatWeight(s.base),80,y+121,Math.min(81,74*font),510);
    type(['BASE WEIGHT',KippuV3.tier(s.base).toUpperCase()].filter(Boolean).join(' • '),80,y+164,19*font,514,'left',ink,head);
    const mark=KippuShare.weightMark(s.base);
    if(mark){
      box(w-386,y,310,60,30,'#2F483E');
      type(mark,w-231,y+40,26*font,278,'center','#fff');
    }
    if(on('skinout'))type('SKIN-OUT '+formatWeight(s.skinOut),w-76,y+108,26*font,360,'right');
    c.restore();
  }
  c.restore();
  if(sim){
    box(w/2-107,simY,214,50,14,'#9C351C');
    type('SIMULASI',w/2,simY+35,28,190,'center','#fff');
  }
  return {...layout,empty};
};
