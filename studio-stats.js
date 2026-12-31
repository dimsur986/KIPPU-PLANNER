// Tiga komposisi vektor dalam koordinat lokal. Informasi gear berasal dari tripLines aktif.
((root)=>{
  function splitStats(s){
    const rows=[['BASE',s.base,'#62B59A'],['WORN',s.worn,'#80AEEA'],['CONS',s.consumable,'#F6804E']];
    const total=rows.reduce((n,r)=>n+r[1],0);
    const data=rows.map(([label,value,color])=>{
      const share=total?value/total:0;
      return {label,value,color,share,percent:Math.floor(share*100)};
    });
    if(total){
      let remaining=100-data.reduce((n,r)=>n+r.percent,0);
      const ordered=[...data].sort((a,b)=>(b.share*100-b.percent)-(a.share*100-a.percent));
      for(let i=0;i<remaining;i++)ordered[i].percent++;
    }
    return data;
  }
  function receiptRows(lines){
    const base=lines.filter(l=>l.g.type==='base');
    const rows=base.slice(0,11).map(l=>({name:l.g.name,qty:l.qty,grams:l.g.weight*l.qty}));
    if(base.length>11){
      const extra=base.slice(11);
      rows.push({rest:extra.length,qty:extra.reduce((n,l)=>n+l.qty,0),grams:extra.reduce((n,l)=>n+l.g.weight*l.qty,0)});
    }
    return rows;
  }
  function paint(c,d,info,kit){
    const {trip,s,sim,lines}=info;
    const {ink,mono,head,glass,box}=kit;
    const on=k=>KippuStudioModel.enabled(d).includes(k);
    const f=d.font/100;
    const en=state.lang==='en';
    const accent='#F27546';
    const isReceipt=d.preset==='receipt',isSplit=d.preset==='split';
    const rows=isReceipt?receiptRows(lines):[];
    const W=isReceipt?854:960;
    const H=isReceipt?365+Math.max(1,rows.length)*60+(on('trip')?70:0)+(on('barcode')?117:0)+(on('identity')?52:0):
      isSplit?486+(on('trip')?73:0)+(on('identity')?64:0):387+(on('trip')?67:0)+(on('identity')?70:0);
    const width=c.canvas.width,height=c.canvas.height,margin=sim?81:0;
    const a=d.angle*Math.PI/180,cos=Math.abs(Math.cos(a)),sin=Math.abs(Math.sin(a));
    const rw=W*cos+(H+margin)*sin,rh=W*sin+(H+margin)*cos;
    const k=Math.min(d.scale/100,(width-52)/rw,(height-52)/rh);
    const dx=(width-rw*k)/2-23,dy=(height-rh*k)/2-23;
    const clamp=KippuStudioModel.clamp;
    c.save();
    c.translate(width/2+clamp(d.x*width,-dx,dx),height/2+clamp(d.y*height,-dy,dy));
    c.rotate(a);c.scale(k,k);c.translate(-W/2,-(H+margin)/2+margin);
    c.lineJoin='round';
    function text(str,x,y,size,max,align='left',color=ink,family=mono,weight=600,tracking=0,scalable=true){
      c.save();
      const px=size*(scalable?(f>1?1+(f-1)*.5:f):1);
      c.font=weight+' '+px+'px '+family;
      if('letterSpacing' in c)c.letterSpacing=tracking+'px';
      c.textAlign=align;c.fillStyle=color;
      const width=c.measureText(str).width;
      if(width>max*1.32&&family===head&&size<60){
        const letters=Array.from(String(str).slice(0,120));
        while(letters.length&&c.measureText(letters.join('')+'…').width>max)letters.pop();
        str=letters.join('')+'…';
      }
      c.fillText(str,x,y,max);c.restore();
    }
    function stroke(path,color=ink,weight=3,dashes=[]){
      c.save();c.beginPath();c.strokeStyle=color;c.lineWidth=weight;c.setLineDash(dashes);
      path.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();c.restore();
    }
    function marker(x,y,size,color){box(x,y,size,size,size/2,color)}
    function sign(y){
      if(!on('identity'))return;
      text('KIPPU',44,y,30,185,'left',ink,head,700,3);
      stroke([[214,y-10],[W-315,y-10]],ink,2);
      text(trip.code,W-44,y,27,242,'right',ink,mono,600,2);
    }
    if(sim){
      c.save();c.shadowColor='transparent';c.globalAlpha=1;
      box(W/2-121,-72,242,58,29,'#9C351C');
      text('SIMULASI',W/2,-32,30,210,'center','#FFFFFF',mono,600,2,false);
      c.restore();
    }
    glass(0,0,W,H);
    if(d.preset==='minimal'){
      box(44,44,13,39,6,accent);
      text('BASE WEIGHT',82,77,36,on('ridge')?515:815,'left',ink,mono,600,5);
      if(on('ridge')){
        marker(798,35,36,accent);
        stroke([[641,106],[714,44],[753,78],[784,60],[840,106],[916,106]],ink,6);
        stroke([[685,106],[718,78],[736,92],[818,106]],ink,3);
      }
      text(formatWeight(s.base),39,301,215,880,'left',ink,head,700,-6);
      stroke([[44,369],[W-44,369]],ink,3);
      if(on('trip'))text(trip.name,44,425,42,872,'left',ink,head,700);
      sign(H-32);
    }else if(isSplit){
      const data=splitStats(s),cy=243;
      const arc=(start,end,color)=>{
        c.save();c.shadowColor='transparent';c.beginPath();c.arc(243,cy,170,start,end);
        c.strokeStyle=color;c.lineWidth=46;c.stroke();c.restore();
      };
      if(!s.skinOut){c.save();c.globalAlpha*=.32;arc(0,Math.PI*2,ink);c.restore()}
      let start=-Math.PI/2;
      for(const part of data){
        const span=part.share*Math.PI*2;
        const gap=part.share===1?0:Math.min(.018,span*.08);
        if(span>0)arc(start+gap,start+span-gap,part.color);
        start+=span;
      }
      text('SKIN-OUT',243,cy-24,23,232,'center',ink,mono,600,2);
      text(formatWeight(s.skinOut),243,cy+47,53,247,'center',ink,head,700);
      text('WEIGHT SPLIT',482,86,31,432,'left',ink,mono,600,3);
      stroke([[482,113],[916,113]],ink,3);
      data.forEach((r,i)=>{
        const y=165+104*i;
        marker(483,y-21,21,r.color);text(r.label,520,y,27,186);
        if(on('percent'))text(r.percent+'%',916,y,27,144,'right');
        text(formatWeight(r.value),516,y+56,44,399,'left',ink,head,700);
      });
      if(on('trip')){
        stroke([[44,478],[916,478]],ink,2);
        text(trip.name,44,534,38,872,'left',ink,head,700);
      }
      sign(H-31);
    }else{
      const amount=v=>state.unit==='imperial'?formatWeight(v):v.toLocaleString(en?'en-US':'id-ID')+' g';
      const left=46,right=W-left;
      text('TRAIL RECEIPT',left,76,54,738,'left',ink,mono,600,4);
      text('BASE GEAR',left,128,26,310,'left',ink,mono,600,3);
      if(on('tanggal'))text((trip.doneAt||today()).replaceAll('-','.'),right,128,27,324,'right');
      let y=160;
      if(on('trip')){text(trip.name,left,y+32,37,right-left,'left',ink,head,700);y+=70}
      stroke([[left,y],[right,y]],ink,3,[13,10]);
      text('QTY',left,y+45,23,79);
      text(en?'ITEM':'GEAR',150,y+45,23,315);
      text(en?'WEIGHT':'BERAT',right,y+45,23,215,'right');
      y+=100;
      if(!rows.length)text(en?'No base gear':'Belum ada gear base',left,y,33,758);
      for(const r of rows){
        text(String(r.qty),left,y,30,85);
        const label=r.rest?'+'+r.rest+(en?' other items':' gear lainnya'):r.name;
        text(label,150,y,31,423,'left',ink,head,600);
        text(amount(r.grams),right,y,31,212,'right');
        y+=60;
      }
      if(!rows.length)y+=60;
      y-=14;
      stroke([[left,y],[right,y]],ink,3,[13,10]);
      text('TOTAL BASE',left,y+68,43,360,'left',ink,mono,600,1);
      text(amount(s.base),right,y+68,56,378,'right');
      y+=108;
      if(on('barcode')){
        c.save();c.shadowColor='transparent';
        // Motif garis dekoratif. Tidak menyandikan data trip.
        const widths=[3,8,3,5,10,4,6,2,6,4,2,8,3,3,11,3];let x=left,i=0;
        while(x<right){
          const b=Math.min(widths[i++%widths.length],right-x);
          box(x,y,b,79,0,ink);x+=b+(i%3?5:9);
        }
        c.restore();
      }
      sign(H-30);
    }
    c.restore();
  }
  root.KippuStatsArt={paint,splitStats,receiptRows};
})(globalThis);
