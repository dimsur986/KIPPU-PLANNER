// Hanya alfa dari lapisan stiker yang menentukan batas. Kanvas sumber tidak berubah.
((root)=>{
  const padding=16;
  function bounds(bytes,w,h){
    let left=w,right=-1,top=h,bottom=-1;
    for(let y=0;y<h;y++){
      const start=y*w*4+3;
      let a=0,b=w-1;
      while(a<w&&bytes[start+a*4]===0)a++;
      if(a===w)continue;
      while(b>a&&bytes[start+b*4]===0)b--;
      left=Math.min(left,a);right=Math.max(right,b);top=Math.min(top,y);bottom=y;
    }
    return right<0?null:{x:left,y:top,w:right-left+1,h:bottom-top+1};
  }
  function crop(source,out){
    const ctx=source.getContext('2d');
    const box=bounds(ctx.getImageData(0,0,source.width,source.height).data,source.width,source.height);
    if(!box){out.width=out.height=1;return null}
    out.width=box.w+2*padding;out.height=box.h+2*padding;
    out.getContext('2d').drawImage(source,box.x,box.y,box.w,box.h,padding,padding,box.w,box.h);
    return box;
  }
  function compose(ink,back,out){
    out.width=ink.width;out.height=ink.height;
    const ctx=out.getContext('2d');
    ctx.drawImage(back,0,0);ctx.drawImage(ink,0,0);
    return out;
  }
  root.KippuOutput={bounds,crop,compose,padding};
})(globalThis);
