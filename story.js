// Mode ekspor Ticket 9:16 dan Sticker PNG; tiket lama tetap ada di tab "Klasik".
(() => {
  const PAPER = '#F3F4F1', DARK = '#1E2321', MOSS = '#2F483E', SLATE = '#7E8C85', AMBER = '#E09F3E';
  let mode, canvas, box, studio;
  const val = id => box.querySelector('#' + id).value;
  const HEAD = '"Plus Jakarta Sans"', BODY = 'Inter', MONO = '"IBM Plex Mono"';

  // Teks dikecilkan sampai muat di lebar maksimum
  function text(c, s, x, y, size, color, { font = BODY, weight = 600, align = 'left', max = 9999 } = {}) {
    do c.font = `${weight} ${size}px ${font}, sans-serif`;
    while (c.measureText(s).width > max && --size > 12);
    c.fillStyle = color; c.textAlign = align; c.fillText(s, x, y, max);
  }
  // Kotak dengan sudut kanan atas dipotong 45°
  function notched(c, x, y, w, h, n) {
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + w - n, y); c.lineTo(x + w, y + n);
    c.lineTo(x + w, y + h); c.lineTo(x, y + h); c.closePath();
  }
  const dot = (c, x, y, r, color) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  const rect = (c, x, y, w, h, color) => { c.fillStyle = color; c.fillRect(x, y, w, h); };

  function data() {
    const trip = activeTrip(), s = getTripStats(trip);
    let h = 0;
    for (const ch of trip.id + trip.name) h = (h * 31 + ch.charCodeAt(0)) % 65536;
    return {
      trip, s, sim: simulating(trip), name: trip.name.toUpperCase(), meta: trip.meta || '-',
      serial: `ID-${today().slice(0, 4)}-${h.toString(16).padStart(4, '0').toUpperCase()}`,
      top: [...tripLines(trip)].sort((a, b) => b.g.weight * b.qty - a.g.weight * a.qty).slice(0, 3),
    };
  }

  function ticket(c, d) {
    const night = val('st-theme') === 'night', MUTED=night?'#CEDBD3':MOSS;
    const outer=night?'#121514':MOSS, card=night?'#1A1E1C':PAPER, accent=night?'#ffb595':'#85351b';
    const ink = night ? PAPER : DARK, X = 100, Y = 250, L = 160, R = 920, o = { font: MONO };
    rect(c, 0, 0, 1080, 1920, outer);
    notched(c, X, Y, 880, 1370, 64); c.fillStyle = card; c.fill();
    if (night) { c.strokeStyle = SLATE; c.lineWidth = 3; c.stroke(); }
    drawBrand(c,L,Y+27,192);
    text(c, 'TRAIL TICKET  /  '+d.trip.code, L, Y + 128, 22, MUTED, o);
    text(c, 'NO. ' + d.serial, R - 20, Y + 110, 26, MUTED, { ...o, align: 'right' });
    if (d.sim) text(c, 'SIMULASI', 540, Y + 92, 30, accent, { align: 'center' });
    c.font = `700 64px ${HEAD}`;
    wrapText(c, d.name, R - L, 2).forEach((line, i) => text(c, line, L, Y + 222 + i * 72, 64, ink, { font: HEAD, weight: 700, max: R - L }));
    text(c, `${today().split('-').reverse().join('.')}  |  ${d.meta}`, L, Y + 365, 28, MUTED, { max: R - L });
    text(c, 'BASE WEIGHT', L, Y + 445, 28, MUTED);
    text(c, formatWeight(d.s.base), L, Y + 605, 170, ink, { font: MONO, max: R - L });
    if (d.s.base > 0) {
      const mark=KippuShare.weightMark(d.s.base);
      const label=KippuV3.tier(d.s.base).toUpperCase();
      if(mark){
        rect(c,L,Y+645,162,62,night?PAPER:MOSS);
        text(c,mark,L+81,Y+687,30,night?DARK:PAPER,{font:MONO,align:'center',max:146});
      }
      text(c,label,L+(mark?181:0),Y+686,26,ink,{max:mark?300:462});
    }
    const seal=stampText(d.trip,packingState(d.trip).ready);
    if(seal){
      c.save();c.translate(R-126,Y+676);c.rotate(-.055);
      c.strokeStyle=accent;c.lineWidth=3;
      c.strokeRect(-124,-31,248,62);c.strokeRect(-118,-25,236,50);
      text(c,seal,0,10,30,c.strokeStyle,{...o,align:'center',max:220});
      c.restore();
    }
    c.strokeStyle = MUTED; c.lineWidth = 3; c.setLineDash([14, 12]);
    c.beginPath(); c.moveTo(X + 40, Y + 760); c.lineTo(X + 840, Y + 760); c.stroke(); c.setLineDash([]);
    dot(c, X, Y + 760, 32, outer); dot(c, X + 880, Y + 760, 32, outer);
    const parts = [['WORN', d.s.worn, MOSS], ['CONSUMABLE', d.s.consumable, MUTED], ['TOTAL PACK', d.s.total, ink]];
    parts.forEach(([k, v], i) => {
      text(c, k, L + i * 260, Y + 825, 22, MUTED);
      text(c, formatWeight(v), L + i * 260, Y + 875, 40, ink, { font: MONO, max: 240 });
    });
    // Batang menumpuk: Base, Worn, Consumable terhadap Skin-Out
    let at = L;
    [[d.s.base, MOSS], [d.s.worn, SLATE], [d.s.consumable, AMBER]].forEach(([v, color]) => {
      const w = d.s.skinOut ? (R - L) * v / d.s.skinOut : 0;
      rect(c, at, Y + 910, w, 16, color); at += w;
    });
    [['BASE',MOSS,d.s.base],['WORN',SLATE,d.s.worn],['CONS',AMBER,d.s.consumable]].forEach(([k,color,grams],i)=>{
      dot(c,L+8+i*254,Y+954,7,color);
      text(c,k+' '+grams.toLocaleString('id-ID')+' g',L+24+i*254,Y+961,21,MUTED,{font:MONO,max:223});
    });
    text(c, 'TOP 3 TERBERAT', L, Y + 1020, 24, MUTED);
    d.top.forEach(({ g, qty }, i) => {
      const y = Y + 1070 + i * 52;
      text(c, (qty > 1 ? `${qty}× ` : '') + g.name, L, y, 30, ink, { max: 500 });
      text(c, formatWeight(g.weight * qty), R, y, 30, ink, { font: MONO, align: 'right' });
      rect(c, L, y + 14, R - L, 1, MUTED);
    });
    text(c, 'Pack Light. Stay Curious.', L, Y + 1290, 34, ink, { font: HEAD, weight: 700, max:535 });
    const url=window.KIPPU_PUBLIC_URL || (/^https?:$/.test(location.protocol) && !window.Capacitor?.isNativePlatform?.() ? location.origin+location.pathname : '');
    if(!url)return;
    const qr = qrcode(0, 'M');
    qr.addData(url); qr.make();
    const n = qr.getModuleCount(), px = Math.max(1, Math.floor(140 / n)), side = n * px, qx = R - side - 12, qy = Y + 1345 - side - 12;
    rect(c, qx - 4 * px, qy - 4 * px, side + 8 * px, side + 8 * px, '#FFFFFF');
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (qr.isDark(r, k)) rect(c, qx + k * px, qy + r * px, px, px, '#000000');
  }

  const modal=document.getElementById('modal-share');
  // Pantau ukuran layar hanya selama panel berbagi terbuka.
  const viewport=window.visualViewport;
  function resizeShare(){
    if(!box||!viewport||Math.abs(viewport.scale-1)>.01)return;
    modal.style.setProperty('--share-h',Math.floor(viewport.height)+'px');
    modal.style.setProperty('--share-top',Math.round(viewport.offsetTop)+'px');
    modal.classList.toggle('st-keyboard',viewport.height<innerHeight-115);
  }
  function setMode(next){
    if(!KippuExport.current())return;
    mode=next;resizeShare();
    box.classList.toggle('quick-open',mode==='sticker'&&box.querySelector('#studio').classList.contains('quick'));
    modal.classList.toggle('studio-open',mode==='sticker');
    ticketBox().firstElementChild.hidden=mode!=='klasik';
    box.querySelector('#st-card').hidden=mode!=='ticket';
    box.querySelector('#studio').hidden=mode!=='sticker';
    box.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode));
    ticketBox().parentElement.scrollTop=0;
    KippuExport.changed();
    if(mode==='sticker'){studio.draw();box.querySelector('#st-close').focus()}
    if(mode==='ticket')ticket(canvas.getContext('2d'), data());
  }
  async function open(session,initial){
    const en=state.lang==='en';
    box=document.createElement('div');
    box.id='st-modes';
    viewport?.addEventListener('resize',resizeShare);
    viewport?.addEventListener('scroll',resizeShare);
    box.innerHTML=`<div class="mode-row"><button data-mode="klasik">${en?'Classic':'Klasik'}</button><button data-mode="ticket">${en?'Card':'Kartu'} 9:16</button><button data-mode="sticker">${en?'Stickers':'Stiker'}</button></div>
      <div id="st-card" hidden><label>${en?'Theme':'Tema'} <select id="st-theme"><option value="paper">Paper Light</option><option value="night">Night Camp</option></select></label>
      <canvas width="1080" height="1920" aria-label="Kartu 9:16" class="mx-auto max-h-[55vh] max-w-full"></canvas></div>
      <section id="studio" hidden></section>`;
    ticketBox().append(box);
    ticketBox().style.cssText='display:flex;flex-direction:column';
    box.style.order='-1';
    canvas=box.querySelector('#st-card canvas');
    box.querySelector('#st-theme').onchange=()=>setMode('ticket');
    const [instance]=await Promise.all([KippuStudio(box.querySelector('#studio'),session,{...data(),lines:tripLines(session.trip)},initial!=='sticker',!initial?()=>{setMode('klasik');box.querySelector('[data-mode=sticker]').focus()}:null),
      ...['400 20px Inter','600 20px Inter',`700 20px ${HEAD}`,`600 20px ${MONO}`].map(f=>document.fonts.load(f).catch(()=>{}))]);
    if(!KippuExport.current(session)){instance?.dispose();return}
    studio=instance;
    const picker=box.querySelector('#st-mode');
    picker.onchange=()=>{const next=picker.value;picker.value='sticker';setMode(next)};
    box.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>setMode(b.dataset.mode));
    setMode(initial==='quick'||initial==='sticker'?'sticker':'klasik');
  }
  async function output(){
    if(mode==='klasik')return {name:ticketName,blob:await ticketBlob};
    if(mode==='sticker')return studio.output();
    return {name:'kippu-'+activeTrip().code+'-ticket.png',blob:await new Promise(r=>canvas.toBlob(r,'image/png'))};
  }
  function dispose(){
    viewport?.removeEventListener('resize',resizeShare);
    viewport?.removeEventListener('scroll',resizeShare);
    modal.classList.remove('studio-open','st-keyboard');
    modal.style.removeProperty('--share-h');
    modal.style.removeProperty('--share-top');
    studio?.dispose();studio=box=canvas=null;
  }
  KippuExport.register({open,output,dispose});
})();
