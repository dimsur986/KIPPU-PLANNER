// Sticker Studio. Riwayat mengandung desain saja. Foto dan lokasi hanya ada di sesi aktif.
window.KippuStudio=async function(root,session,info,quick=false,backToCards=null){
  const M=KippuStudioModel, {clamp}=M, id=session.trip.id;
  const T=(a,b)=>state.lang==='en'?b:a;
  const $=q=>root.querySelector(q),all=q=>[...root.querySelectorAll(q)];
  const live=()=>KippuExport.current(session);
  const shown=()=>live()&&!root.hidden;
  let record,readFailed=false;
  try{await KippuStore.studioIdle();record=await KippuStore.loadDesign(id)}catch{readFailed=true}
  if(!live())return;
  const lines=new Map(info.lines.map(x=>[x.g.id,x]));
  const validIds=new Set(session.trip.items.map(i=>i.id));
  let d=M.read(record?.design,validIds),seq=record?.seq||0;
  if(!record?.design)d.preset='ticket';
  const hist=M.history(d);
  let photo=null,format='compact',preview=M.modern(d.preset),tab=M.paper(d.preset)?'main':'design',selected='',layout,gesture=null,conflict=false,queued=null,saving=false;
  const icon=(shape)=>`<svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${shape}"/></svg>`;
  const button=(key,title,path)=>`<button id="st-${key}" title="${title}" aria-label="${title}">${icon(path)}</button>`;
  const slider=(key,name,min,max,suffix='%')=>`<label class="studio-range"><span>${name}</span><input type="range" min="${min}" max="${max}" id="st-${key}" data-range="${key}" data-unit="${suffix}"><output for="st-${key}"></output></label>`;
  const chips=(key,list)=>`<div class="studio-chips" data-group="${key}">${list.map(([v,t])=>`<button data-value="${v}">${t}</button>`).join('')}</div>`;
  const names={code:T('Kode','Code'),duration:T('Durasi','Duration'),altitude:T('Elevasi','Elevation'),ridge:T('Gunung','Ridge'),trip:'Trip',identity:'KIPPU',percent:'%',barcode:T('Garis','Bars'),nama:T('Nama','Name'),berat:T('Berat','Weight'),totalbase:'Total Base',merek:T('Merek','Brand'),bingkai:T('Bingkai','Frame'),exifbar:'EXIF Bar',crosshair:'Crosshair',koordinat:T('Lokasi','Location'),masthead:'KIPPU',noedisi:T('Edisi','Issue'),skinout:'Skin-Out',tanggal:T('Tanggal','Date')};
  const presets=[
    ['pin','Pin Label','<circle cx="15" cy="37" r="4" fill="#ff9167"/><path d="M18 35L39 17H85M39 24H67" stroke="white" stroke-width="2.5"/>'],
    ['exif','Viewfinder EXIF','<path d="M19 18V9H30M70 9H81V18M19 32V41H30M70 41H81V32M43 25H57M50 18V32" stroke="white" stroke-width="2"/><circle cx="30" cy="18" r="2.7" fill="#ff9167"/>'],
    ['mag',T('Majalah','Magazine'),'<text x="50" y="27" font-size="21" text-anchor="middle" fill="white" font-family="Inter" font-weight="700">KIPPU</text><path d="M19 35H47" stroke="white" stroke-width="2"/><path d="M67 35H80" stroke="#ff9167" stroke-width="4"/>'],
    ['minimal','Minimal Stats','<text x="10" y="15" font-size="8" fill="white" font-family="monospace">BASE WEIGHT</text><text x="9" y="39" font-size="24" font-family="Inter" font-weight="700" fill="white">270 g</text><path stroke="#ff9467" stroke-width="2" d="M70 17L80 8L91 17"/>'],
    ['split','Weight Split','<circle cx="30" cy="25" r="15" stroke="#2F483E" stroke-width="7"/><circle cx="30" cy="25" r="15" stroke="#7E8C85" stroke-width="7" stroke-dasharray="72 94"/><circle cx="30" cy="25" r="15" stroke="#E09F3E" stroke-width="7" stroke-dasharray="45 94"/><path d="M57 14H86M57 25H78M57 36H83" stroke="white" stroke-width="3"/>'],
    ['receipt','Trail Receipt','<path d="M27 8H73M27 15H73M27 22H52M62 22H73M27 29H48M62 29H73" stroke="white" stroke-width="2.5"/><path d="M27 39H73" stroke="white" stroke-dasharray="2 3 4 2" stroke-width="7"/>']
    ,['stamp','Mountain Stamp','<g stroke="white" stroke-width="2"><circle cx="50" cy="25" r="21"/><circle cx="50" cy="25" r="17" stroke-dasharray="2 4"/><path d="M36 30L47 17L52 23L56 20L64 30ZM43 34H57"/></g><circle cx="55" cy="15" r="3" fill="#ff9057"/>'],
    ['compare','Before &amp; After','<path stroke="#fc9b71" stroke-width="7" d="M17 14H81"/><path stroke="#9be0bf" stroke-width="7" d="M17 34H58"/><path stroke="white" stroke-width="2" d="M74 25V39M68 33L74 39L80 33"/>']
  ];
  presets.push(...presets.splice(0,3));
  const short={stamp:'Stamp',minimal:'Minimal',split:'Split',receipt:'Receipt',compare:T('Banding','Compare'),pin:'Pin Label',exif:'EXIF',mag:T('Majalah','Magazine')};
  const collection={ticket:'Ticket',weight:'Weight',notes:'Field Notes'};
  const quickEntry=quick;
  root.innerHTML=`
    <div class="st-tools">
      <strong class="quick-title">${T('Stiker','Sticker')}</strong>
      <label class="st-switch">${T('Stiker','Stickers')} ${icon('M6 9L12 15L18 9')}
        <select id="st-mode" aria-label="${T('Pilih mode berbagi','Share mode')}">
          <option value="sticker">${T('Stiker','Stickers')}</option><option value="ticket">${T('Kartu','Card')} 9:16</option><option value="klasik">${T('Klasik','Classic')}</option>
        </select>
      </label>
      ${button('undo',T('Urungkan','Undo'),'M9 5L3 11L9 17M3 11H14Q21 11 21 19')}
      ${button('redo',T('Ulangi','Redo'),'M15 5L21 11L15 17M21 11H10Q3 11 3 19')}
      <div class="st-trip"><b></b><small id="st-saved" role="status"></small></div>
      ${button('expand',T('Perbesar pratinjau','Expand preview'),'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15')}
      ${button('close',T('Tutup','Close'),'M6 6L18 18M18 6L6 18')}
    </div>
    <div id="st-stage">
      <div id="st-frame">
        <canvas id="st-back" aria-hidden="true"></canvas>
        <canvas id="st-canvas" aria-label="${T('Kanvas stiker','Sticker canvas')}"></canvas>
        <div id="st-hint">${icon('M12 5V19M5 12H19')}<span>${T('Ketuk untuk menambah pin','Tap to add a pin')}</span></div>
      </div>
      <canvas id="st-result" hidden aria-label="${T('Hasil potong PNG','Cropped PNG preview')}"></canvas>
    </div>
    <div class="st-meta">
      <select id="st-ratio" aria-label="${T('Rasio kanvas','Aspect ratio')}"><option value="auto">${T('Asli','Original')}</option><option>9:16</option><option>4:5</option><option>1:1</option><option>16:9</option></select>
      <button id="st-add">${icon('M12 5V19M5 12H19')} Pin</button>
      <label class="pick-photo">${icon('M3 5H21V19H3ZM3 17L9 11L14 16L17 13L21 17M16 9H16.1')}<span id="st-pick-label"></span><input type="file" accept="image/*" id="st-photo"></label>
    </div>
    <div id="st-tabs">${[['main',T('Desain','Design')],['look',T('Gaya','Style')],['parts',T('Elemen','Parts')],['photo',T('Foto','Photo')],['design',T('Arsip','Archive')]].map(([key,t])=>`<button data-panel="${key}">${t}</button>`).join('')}
      <button id="st-grid" aria-pressed="false" aria-controls="st-scroll" aria-label="${T('Tampilkan semua desain','Show all designs')}">${icon('M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z')}</button>
    </div>
    <div id="st-scroll">
      <div data-page="main">
        <div class="paper-set" role="group" aria-label="${T('Desain stiker','Sticker design')}">
          ${Object.entries(collection).map(([key,name])=>`<button data-paper="${key}">${name}</button>`).join('')}
        </div>
        <div class="st-line"><button id="st-borrow">${T('Pakai desain lain','Use another design')}</button><button id="st-fresh">${T('Atur ulang','Reset')}</button></div>
      </div>
      <div data-page="design">
        <div class="st-presets" aria-label="${T('Arsip desain','Design archive')}">${presets.map(([key,t,svg])=>`<button data-preset="${key}"><svg aria-hidden="true" viewBox="0 0 100 50" fill="none">${svg}</svg><b>${t}</b><span class="short-name">${short[key]}</span></button>`).join('')}</div>
        <div class="st-line"><button id="st-reuse">${T('Pakai desain lain','Use another design')}</button><button id="st-reset">${T('Atur ulang','Reset')}</button></div>
        <small id="st-tip"></small>
      </div>
      <div data-page="look">
        ${chips('color',[['white',T('Putih','White')],['dark',T('Gelap','Dark')],['terracotta','Terra']])}
        ${chips('style',[['shadow',T('Bayangan','Shadow')],['pudar',T('Pudar','Faded')],['glass',T('Kaca','Glass')]])}
        ${slider('font',T('Ukuran teks','Text size'),75,135)}${slider('opacity',T('Opasitas','Opacity'),25,100)}
      </div>
      <div data-page="parts">
        <div id="st-elements" class="studio-chips"></div>
        <input id="st-coords" maxlength="60" placeholder="${T('Lokasi untuk sesi ini','Location for this session')}" aria-label="${names.koordinat}">
        <div id="st-pin-tools">
          <select id="st-pins" aria-label="${T('Pilih pin','Select pin')}"></select>
          <div class="st-edit"><button id="st-replace">${T('Ganti barang','Change gear')}</button><button id="st-delete">${T('Hapus pin','Delete pin')}</button><button id="st-clear">${T('Hapus semua','Clear pins')}</button></div>
          <div class="st-edit"><button id="st-auto">${T('Rapikan label','Arrange labels')}</button><button id="st-align">${T('Reset posisi','Reset position')}</button></div>
          <small>${T('Seret titik dan label secara terpisah.','Drag dots and labels independently.')}</small>
        </div>
        <div id="st-mag">${slider('scale',T('Skala','Scale'),50,106)}${slider('angle',T('Rotasi','Rotation'),-20,20,'°')}
          <button id="st-zoom-reset">${T('Reset posisi & rotasi','Reset position and rotation')}</button>
        </div>
      </div>
      <div data-page="photo">
        <div class="st-line"><label>${T('Latar pratinjau','Preview background')} <select id="st-bg"><option value="dark">${T('Gelap','Dark')}</option><option value="light">${T('Terang','Light')}</option><option value="grid">Grid</option><option value="photo">${T('Foto','Photo')}</option></select></label>
          <button id="st-remove">${T('Hapus foto','Remove photo')}</button>
        </div>
        <div id="st-dual">
          ${chips('fit',[['contain',T('Muat utuh','Fit')],['cover',T('Isi bingkai','Fill')]])}
          <div id="st-crop">${slider('cropX',T('Horizontal','Horizontal'),0,100)}${slider('cropY',T('Vertikal','Vertical'),0,100)}</div>
        </div>
        <small>${T('Foto dan lokasi tidak disimpan. Saat membuka ulang desain, pilih foto lalu periksa posisi pin.','Photos and location are temporary. Select your photo again and review pin placement.')}</small>
      </div>
    </div>
    <div class="paper-controls">
      <div class="paper-ink" role="group" aria-label="${T('Warna','Ink')}">
        <button data-ink="white">${T('Putih','White')}</button>
        <button data-ink="dark">${T('Gelap','Dark')}</button>
      </div>
    <button id="st-custom">${icon('M3 7H8M14 7H21M3 17H12M18 17H21M8 7a3 3 0 1 0 6 0a3 3 0 1 0-6 0M12 17a3 3 0 1 0 6 0a3 3 0 1 0-6 0')}${T('Sesuaikan','Customize')}</button>
    </div>
    <div class="st-choice">
      <select id="st-format" aria-label="${T('Format ekspor','Export format')}">
        <option value="compact">Compact Sticker</option>
        <option value="overlay">Story Overlay</option>
        <option value="combo">${T('Foto + Stiker','Photo + Sticker')}</option>
      </select>
      <button id="st-preview"></button>
      <div id="st-status" role="status"></div>
    </div>
    <div class="st-output">
      <button id="st-copy">${icon('M8 8H20V21H8ZM4 15H3V3H15V4')}${T('Salin','Copy')}</button>
      <button id="st-download2">${icon('M12 3V15M7 10L12 15L17 10M4 16V21H20V16')}${T('Simpan PNG','Save PNG')}</button>
      <button id="st-share">${icon('M12 15V3M7 8L12 3L17 8M5 11H3V21H21V11H19')}${T('Bagikan','Share')}</button>
    </div>`;
  const cv=$('#st-canvas'),back=$('#st-back'),frame=$('#st-frame'),stage=$('#st-stage');
  const resultCanvas=$('#st-result'),formatInput=$('#st-format');
  const movable=()=>d.preset==='mag'||M.modern(d.preset);
  const saveStatus=t=>$('#st-saved').textContent=t;
  $('.st-trip b').textContent=info.trip.name;
  const readyText=()=>saveStatus(readFailed?T('Penyimpanan gagal','Storage unavailable'):record?.design||seq?T('Tersimpan di perangkat','Saved on device'):info.trip.code);
  readyText();
  async function flush(){
    if(saving||conflict||readFailed)return;
    saving=true;
    saveStatus(T('Menyimpan…','Saving…'));
    try{
      while(queued){
        const next=queued;queued=null;
        seq=await KippuStore.saveDesign(id,session.rev,seq,next);
      }
      readyText();
    }catch(e){
      conflict=e.message==='conflict';
      $('#st-borrow').disabled=$('#st-reuse').disabled=conflict;
      saveStatus(conflict?T('Konflik · buka ulang','Conflict · reopen'):T('Gagal menyimpan','Save failed'));
      if(live())showToast(conflict?T('Desain berubah di tab lain. Buka ulang untuk memuatnya.','Design changed in another tab. Reopen it.'):T('Desain belum tersimpan. PNG tetap bisa diunduh.','Design not saved. PNG download is available.'),null,true);
    }finally{saving=false}
  }
  function save(){
    if(!live()||readFailed||conflict)return;
    queued=hist.snapshot;
    KippuStore.trackStudio(flush());
  }
  const activePins=()=>d.pins.filter(p=>lines.has(p.gearId));
  const picked=()=>d.pins.find(p=>p.gearId===selected);
  const rail=$('.st-presets');
  function displayMode(simple){
    quick=simple;

    root.classList.toggle('quick',quick);
    root.parentElement.classList.toggle('quick-open',quick&&!root.hidden);
    if(quickEntry){
      const close=$('#st-close');
      close.innerHTML=icon(quick?'M20 12H4M10 6L4 12L10 18':'M4 12L10 18L20 6');
      close.title=quick?(backToCards?T('Kembali ke kartu','Back to cards'):T('Kembali ke Isi Tas','Back to Pack')):T('Selesai menyesuaikan','Done editing');
      close.setAttribute('aria-label',close.title);
    }
    if(quick){
      setPanel('main');
      preview=M.modern(d.preset)&&!photo;
    }
    if(!quick)setPanel(M.paper(d.preset)?'main':'design');
    showSelection();
  }
  function showSelection(){
    if(!shown()||tab!=='design'||root.classList.contains('zoomed'))return;
    const item=rail.querySelector('[aria-pressed=true]');
    if(!item||!item.offsetWidth)return;
    const host=rail.getBoundingClientRect(),card=item.getBoundingClientRect();
    if(rail.scrollWidth>rail.clientWidth+1&&(card.left<host.left||card.right>host.right))
      rail.scrollLeft+=card.left-host.left-(host.width-card.width)/2;
  }
  const galleryObserver=new ResizeObserver(showSelection);
  galleryObserver.observe(rail);
  function setPanel(name){
    tab=name;root.dataset.activePanel=name;
    all('[data-panel]').forEach(n=>n.setAttribute('aria-pressed',n.dataset.panel===tab));
    all('[data-page]').forEach(n=>n.hidden=n.dataset.page!==tab);
    $('#st-scroll').scrollTop=0;showSelection();
  }
  function sync(){
    root.classList.toggle('paper',M.paper(d.preset));
    all('[data-paper]').forEach(n=>n.setAttribute('aria-pressed',n.dataset.paper===d.preset));
    all('[data-ink]').forEach(n=>n.setAttribute('aria-pressed',n.dataset.ink===d.color));
    $('.quick-title').textContent=M.paper(d.preset)?T('Stiker','Sticker'):short[d.preset];
    $('#st-result').setAttribute('aria-label',[collection[d.preset]||short[d.preset],info.trip.name,'Base '+formatWeight(info.s.base),...(d.preset==='notes'?['Worn '+formatWeight(info.s.worn),'Consumable '+formatWeight(info.s.consumable)]:[]),info.sim?'Simulasi':''].filter(Boolean).join(', '));
    $('#st-add').hidden=M.paper(d.preset);
    $('#st-undo').disabled=!hist.back;$('#st-redo').disabled=!hist.forward;
    $('#st-ratio').value=d.ratio;
    all('[data-preset]').forEach(n=>n.setAttribute('aria-pressed',n.dataset.preset===d.preset));
    showSelection();
    all('[data-group]').forEach(g=>{
      const key=g.dataset.group;
      const value=d[key];
      g.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.value===value));
    });
    const on=M.enabled(d), el=$('#st-elements');
    if(el.dataset.for!==d.preset){
      el.dataset.for=d.preset;
      el.innerHTML=M.elements[d.preset].map(k=>`<button data-el="${k}">${names[k]}</button>`).join('');
    }
    all('[data-el]').forEach(b=>b.setAttribute('aria-pressed',on.includes(b.dataset.el)));
    $('#st-coords').hidden=d.preset!=='exif'||!on.includes('koordinat');
    $('#st-mag').hidden=!movable();
    const pins=activePins(),list=$('#st-pins');
    if(!pins.some(p=>p.gearId===selected))selected=pins[0]?.gearId||'';
    list.replaceChildren(...pins.map((p,i)=>new Option((i+1)+' · '+lines.get(p.gearId).g.name,p.gearId)));
    list.value=selected;
    $('#st-pin-tools').hidden=d.preset!=='pin'||!pins.length;
    $('#st-tip').textContent=d.preset==='pin'? (pins.length?T('Pilih pin untuk mengedit.','Choose a pin to edit.'):T('Ketuk kanvas atau + Pin.','Tap the canvas or + Pin.')) :
      movable()?T('Geser atau cubit pada kanvas.','Drag or pinch on the canvas.'):T('Atur bingkai di Elemen.','Edit the frame in Elements.');
    $('#st-pick-label').textContent=photo?T('Ganti foto','Replace'):T('Pilih foto','Add photo');
    $('#st-dual').hidden=$('#st-remove').hidden=!photo;
    $('#st-bg option[value=photo]').disabled=!photo;
    formatInput.value=format;
    formatInput.querySelector('[value=combo]').disabled=!photo;
    $('#st-bg').disabled=format==='combo';
    $('#st-crop').hidden=d.fit!=='cover';
    all('[data-range]').forEach(r=>{
      r.value=d[r.dataset.range];r.nextElementSibling.textContent=r.value+r.dataset.unit;
    });
  }
  function fit(){
    if(!shown())return;
    const target=resultCanvas.hidden?cv:resultCanvas;
    const inset=quick&&!root.classList.contains('zoomed')?(M.paper(d.preset)?Math.min(58,stage.clientWidth*.15):32):12;
    const k=Math.min((stage.clientWidth-inset)/target.width,(stage.clientHeight-inset)/target.height);
    const box=resultCanvas.hidden?frame:resultCanvas;
    box.style.width=Math.max(1,target.width*k)+'px';box.style.height=Math.max(1,target.height*k)+'px';
  }
  const observer=new ResizeObserver(fit);observer.observe(stage);
  let bgKey='';
  function draw(){
    if(!shown())return;
    stage.classList.toggle('quiet',quick&&!photo&&d.color!=='dark');
    stage.classList.toggle('pale',quick&&!photo&&d.color==='dark');
    const [w,h]=M.size(d,photo);
    if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
    const bg=format==='combo'?'photo':$('#st-bg').value;
    const key=[w,h,bg,d.fit,d.cropX,d.cropY].join('-');
    if(bgKey!==key){
      bgKey=key;back.width=w;back.height=h;
      if(photo&&bg==='photo')back.getContext('2d').drawImage(photo,...M.photoRect(d,photo,w,h));
      frame.dataset.bg=bg;
    }
    layout=paintSticker(cv,d,info,$('#st-coords').value.trim());
    $('#st-hint').hidden=!!(photo||d.preset!=='pin'||layout.pins.length||info.sim);
    const compact=format==='compact';
    const moving=!!gesture;
    if(compact&&!layout.empty&&!moving){
      if(!KippuOutput.crop(cv,resultCanvas))layout.empty=true;
    }
    const display=compact&&preview&&!layout.empty&&!moving;
    frame.hidden=display;resultCanvas.hidden=!display;
    resultCanvas.dataset.bg=bg==='photo'?'dark':bg;
    const toggle=$('#st-preview');
    toggle.hidden=!compact;
    toggle.disabled=layout.empty;
    toggle.setAttribute('aria-pressed',display);
    toggle.textContent=display?T('Edit kanvas','Edit canvas'):T('Lihat hasil','View result');
    const out=compact?resultCanvas:cv;
    const status=$('#st-status');
    status.textContent=layout.empty?T('Tambahkan pin atau aktifkan Total Base.','Add a pin or enable Total Base.'):
      layout.crowded?T('Label berdekatan. Geser atau rapikan label.','Labels overlap. Move or arrange them.'):
      moving?T('Mengatur posisi…','Positioning…'):
      (format==='combo'?T('PNG dengan foto','PNG with photo'):T('PNG transparan','Transparent PNG'))+' · '+out.width+' × '+out.height;
    if(!moving&&d.preset==='compare'&&!info.sim)status.textContent+=T(' · Coba Pangkas beban di Isi Tas',' · Try cutting weight in Pack');
    status.classList.toggle('st-alert',layout.empty||layout.crowded);
    KippuExport.changed(layout.empty||moving);
    fit();
  }
  function commit(){
    if(hist.push(d))save();
    sync();draw();
  }
  function undo(redo){
    if(gesture)return;
    d=redo?hist.redo():hist.undo();matchBackground();preview=(quick||M.paper(d.preset))&&M.modern(d.preset)&&!photo;save();sync();draw();
  }
  function picker(x,y,replace=false){
    if(!shown())return;
    const available=info.lines.filter(l=>!d.pins.some(p=>p.gearId===l.g.id));
    if(!available.length)return showToast(T('Tidak ada barang lain yang tersedia.','No other gear is available.'),null,true);
    openDialog(T('Pilih barang untuk pin','Choose gear'));
    shareDialog.dataset.picker='studio';
    for(const {g,qty} of available)addEl('button',g.name+' • '+formatWeight(g.weight*qty),shareDialog,()=>{
      if(!shown())return;
      if(replace&&picked())picked().gearId=g.id;
      else d.pins.push({gearId:g.id,x:clamp(x,.035,.965),y:clamp(y,.035,.965)});
      d.preset='pin';preview=false;selected=g.id;
      shareDialog.close();if(quick)displayMode(false);setPanel('parts');commit();
    });
    shareDialog.addEventListener('close',()=>delete shareDialog.dataset.picker,{once:true});
  }
  async function reuse(){
    const button=tab==='main'?$('#st-borrow'):$('#st-reuse');
    if(button.disabled||conflict)return;
    button.disabled=true;
    try{
      const {record,studio}=await KippuStore.bundle();
      if(!shown())return;
      const trips=new Map(record.state.trips.map(t=>[t.id,t]));
      const sources=studio.designs.filter(r=>r.tripId!==id);
      openDialog(T('Gunakan desain perjalanan lain','Use another trip’s design'));
      shareDialog.dataset.picker='studio';
      shareDialog.addEventListener('close',()=>delete shareDialog.dataset.picker,{once:true});
      if(!sources.length){
        addEl('p',T('Belum ada desain lain. Edit stiker di perjalanan lain dahulu.','No other design saved yet. Edit another trip’s sticker first.'));return;
      }
      addEl('p',T('Hanya pin untuk barang yang tersedia di kedua perjalanan yang disalin. Foto dan lokasi tidak ikut.','Only pins for gear available on both trips will be copied. Photos and locations stay private.'));
      for(const {tripId,design} of sources){
        const next=M.read(design,new Set(lines.keys()));
        const name=trips.get(tripId).name;
        const title=collection[next.preset]||presets.find(p=>p[0]===next.preset)[1];
        const row=addEl('button',name,shareDialog,()=>{
          if(!shown())return;
          d=next;selected='';format='compact';preview=M.modern(d.preset)&&!photo;
          $('#st-coords').value='';
          shareDialog.close();matchBackground();setPanel(M.paper(d.preset)?'main':'design');commit();
        });
        row.dataset.source=tripId;
        addEl('small',title+' · '+next.pins.length+'/'+design.pins.length+' pin',row);
      }
    }catch(e){if(shown())showToast(T('Desain tidak terbaca. Muat ulang.','Could not load designs. Reload the app.'),null,true)}
    finally{button.disabled=false}
  }
  function matchBackground(){
    if(!photo&&$('#st-bg').value!=='grid')$('#st-bg').value=d.color==='dark'?'light':'dark';
  }
  function assignPhoto(image){
    photo?.close();photo=image;if(format==='combo')format='compact';preview=false;bgKey='';
    $('#st-bg').value=photo?'photo':'dark';
    if(photo)setPanel('photo');else matchBackground();
    sync();draw();
    if(photo&&d.preset==='pin'&&activePins().length)showToast(T('Periksa kembali posisi pin pada foto.','Review pin placement on this photo.'),null,true);
  }
  root.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b||!live())return;
    if(gesture&&b.id!=='st-close')return;
    const {panel,preset,value,el}=b.dataset;
    if(panel){setPanel(panel);if(panel==='photo'&&preview){preview=false;draw()}return}
    if(b.dataset.paper||b.dataset.ink){
      if(b.dataset.paper){
        d.preset=b.dataset.paper;
        if(d.color==='terracotta')d.color='white';
        preview=format==='compact'&&!photo;
      }else d.color=b.dataset.ink;
      matchBackground();
      return commit();
    }
    if(preset){d.preset=preset;matchBackground();preview=M.modern(preset)&&!photo;return commit()}
    if(value){
      const key=b.closest('[data-group]').dataset.group;
      d[key]=value;if(key==='color')matchBackground();
      return commit();
    }
    if(el){
      const a=M.enabled(d);d.on[d.preset]=a.includes(el)?a.filter(k=>k!==el):[...a,el];
      return commit();
    }
    const p=picked();
    switch(b.id){
      case 'st-custom':
        displayMode(false);draw();$('#st-close').focus();return;
      case 'st-close':
        if(root.classList.contains('zoomed')&&quickEntry)return $('#st-expand').click();
        if(quickEntry&&!quick){displayMode(true);draw();$('#st-custom').focus();return}
        if(backToCards&&quick)return backToCards();
        return closeModals();
      case 'st-undo':return undo(false);
      case 'st-redo':return undo(true);
      case 'st-grid':{
        const grid=root.classList.toggle('all-designs');
        b.setAttribute('aria-pressed',grid);
        b.setAttribute('aria-label',grid?T('Geser desain','Swipe designs'):T('Tampilkan semua desain','Show all designs'));
        b.innerHTML=icon(grid?'M2 5H9V19H2ZM14 5H21V19H14Z':'M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z');
        $('#st-scroll').scrollTop=0;showSelection();return;
      }
      case 'st-expand':{
        const zoom=root.classList.toggle('zoomed');
        root.parentElement.classList.toggle('st-focus',zoom);
        b.setAttribute('aria-pressed',zoom);
        b.title=zoom?T('Kembali ke editor','Back to editor'):T('Perbesar pratinjau','Expand preview');
        b.setAttribute('aria-label',b.title);
        b.innerHTML=icon(zoom?'M9 3V9H3M15 3V9H21M9 21V15H3M15 21V15H21':'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15');
        fit();showSelection();return;
      }
      case 'st-add':{
        const n=activePins().length;
        return picker([.32,.68,.48,.24,.76][n%5],.25+((n*17)%50)/100);
      }
      case 'st-replace':return picker(0,0,true);
      case 'st-delete':d.pins=d.pins.filter(q=>q!==p);break;
      case 'st-clear':d.pins=[];break;
      case 'st-auto':d.pins.forEach(q=>{delete q.lx;delete q.ly});break;
      case 'st-align':d.pins.forEach((q,i)=>{q.x=[.32,.68,.48,.24,.76][i%5];q.y=.25+((i*17)%50)/100;delete q.lx;delete q.ly});break;
      case 'st-zoom-reset':Object.assign(d,{x:0,y:0,angle:0,scale:100});break;
      case 'st-borrow':case 'st-reuse':return reuse();
      case 'st-fresh':case 'st-reset':
        d=M.defaults();d.preset='ticket';selected='';format='compact';preview=!photo;
        matchBackground();setPanel('main');break;
      case 'st-preview':preview=!preview;return draw();
      case 'st-copy':return KippuExport.send('copy');
      case 'st-download2':return window.downloadTicket();
      case 'st-share':return KippuExport.send('share');
      case 'st-remove':return KippuExport.photo(null,assignPhoto);
      default:return;
    }
    commit();
  });
  formatInput.onchange=()=>{
    format=formatInput.value;
    if(format==='combo'){
      if(!photo)format='compact';
      else $('#st-bg').value='photo';
    }
    preview=format==='compact'&&!photo&&M.modern(d.preset);
    sync();draw();
  };
  $('#st-ratio').onchange=e=>{d.ratio=e.target.value;commit()};
  $('#st-pins').onchange=e=>{selected=e.target.value};
  $('#st-bg').onchange=draw;
  $('#st-coords').oninput=draw;
  $('#st-photo').onchange=e=>KippuExport.photo(e.target,assignPhoto);
  all('[data-range]').forEach(r=>{
    r.oninput=()=>{d[r.dataset.range]=Number(r.value);r.nextElementSibling.textContent=r.value+r.dataset.unit;draw()};
    r.onchange=commit;
  });
  function keyboard(e){
    if(!shown()||shareDialog.open||e.target.matches('input,textarea,select'))return;
    if((e.ctrlKey||e.metaKey)&&['z','y'].includes(e.key.toLowerCase())){
      e.preventDefault();undo(e.shiftKey||e.key.toLowerCase()==='y');
    }
  }
  document.addEventListener('keydown',keyboard);
  const points=new Map();
  const point=e=>{const r=cv.getBoundingClientRect();return {x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height}};
  function hit(t){
    const x=t.x*cv.width,y=t.y*cv.height,pins=[...layout.pins].reverse();
    const radius=Math.min(70,15*cv.width/cv.clientWidth);
    const dot=pins.find(p=>Math.hypot(p.x-x,p.y-y)<radius);
    if(dot)return {part:'point',id:dot.id};
    for(const pin of pins){
      const r=layout.boxes.get(pin.id);
      if(r&&x>=r.x-8&&y>=r.y-8&&x<=r.x+r.w+8&&y<=r.y+r.h+8)return {part:'label',id:pin.id,r};
    }
    return {part:'new'};
  }
  const distance=()=>{const [a,b]=[...points.values()];return Math.hypot((a.x-b.x)*cv.width,(a.y-b.y)*cv.height)};
  cv.onpointerdown=e=>{
    if(!shown()||d.preset==='exif'||(e.button!==0)||points.size>=2)return;
    const t=point(e);
    cv.setPointerCapture(e.pointerId);points.set(e.pointerId,t);
    if(points.size===2){
      gesture=movable()?{part:'zoom',span:Math.max(1,distance()),scale:d.scale}:{part:'cancel'};return;
    }
    const a=movable()?{part:'pan'}:hit(t);
    if(a.id)selected=a.id;
    gesture={...a,t,x:d.x,y:d.y,moved:false};
  };
  cv.onpointermove=e=>{
    if(!gesture||!points.has(e.pointerId))return;
    const t=point(e),g=gesture;
    points.set(e.pointerId,t);
    if(g.part==='cancel')return;
    if(g.part==='zoom'){d.scale=clamp(Math.round(g.scale*distance()/g.span),50,106);draw();return}
    const dx=t.x-g.t.x,dy=t.y-g.t.y;
    if(!g.moved&&Math.hypot(dx*cv.clientWidth,dy*cv.clientHeight)<4)return;
    g.moved=true;
    if(g.part==='point')Object.assign(picked(),{x:clamp(t.x,.035,.965),y:clamp(t.y,.035,.965)});
    if(g.part==='label')Object.assign(picked(),{lx:clamp((g.r.x+g.r.w/2)/cv.width+dx,0,1),ly:clamp((g.r.y+g.r.h/2)/cv.height+dy,0,1)});
    if(g.part==='pan'){d.x=clamp(g.x+dx,-.5,.5);d.y=clamp(g.y+dy,-.5,.5)}
    draw();
  };
  cv.onpointerup=cv.onpointercancel=e=>{
    if(!gesture||!points.has(e.pointerId))return;
    const g=gesture;
    points.clear();gesture=null;
    if(e.type==='pointercancel'||g.part==='cancel'){d=hist.snapshot;sync();draw();return}
    if(g.part==='new'&&!g.moved)return picker(g.t.x,g.t.y);
    if(g.id&&!g.moved)setPanel('parts');
    commit();
  };
  function dispose(){
    galleryObserver.disconnect();observer.disconnect();document.removeEventListener('keydown',keyboard);
    if(shareDialog.open&&shareDialog.dataset.picker==='studio')shareDialog.close();
    photo?.close();photo=null;
    back.width=cv.width=resultCanvas.width=1;
  }
  async function output(){
    if(!shown()||layout.empty||gesture)throw Error('Design unavailable');
    let result=format==='compact'?resultCanvas:cv;
    if(format==='combo'){
      if(!photo)throw Error('Photo unavailable');
      result=KippuOutput.compose(cv,back,document.createElement('canvas'));
    }
    const name='kippu-'+session.trip.code.toLowerCase()+'-'+d.preset+'-'+format+'.png';
    return {name,blob:await new Promise(r=>result.toBlob(r,'image/png'))};
  }
  matchBackground();displayMode(quick);setPanel(tab);sync();
  return {draw,dispose,output};
};
