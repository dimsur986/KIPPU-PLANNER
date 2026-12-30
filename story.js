// Mode ekspor Ticket 9:16 dan Sticker PNG; tiket lama tetap ada di tab "Klasik".
(() => {
  const PAPER = '#F3F4F1', DARK = '#1E2321', MOSS = '#2F483E', MUTED = '#7E8C85', EMBER = '#D65A31';
  const openClassic = window.shareActiveTrip, downloadClassic = window.downloadTicket;
  let mode = 'klasik', blob, canvas, box;
  const val = id => box.querySelector('#' + id).value;
  const HEAD = '"Plus Jakarta Sans"', BODY = 'Inter', MONO = '"IBM Plex Mono"';

  // Teks dikecilkan sampai muat di lebar maksimum
  function text(c, s, x, y, size, color, { font = BODY, weight = 600, align = 'left', max = 9999 } = {}) {
    do c.font = `${weight} ${size}px ${font}, sans-serif`;
    while (c.measureText(s).width > max && --size > 12);
    c.fillStyle = color; c.textAlign = align; c.fillText(s, x, y);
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
    const night = val('st-theme') === 'night', outer = night ? '#111513' : DARK, card = night ? DARK : PAPER;
    const ink = night ? PAPER : DARK, X = 100, Y = 250, L = 160, R = 920, o = { font: MONO };
    rect(c, 0, 0, 1080, 1920, outer);
    notched(c, X, Y, 880, 1370, 64); c.fillStyle = card; c.fill();
    if (night) { c.strokeStyle = MOSS; c.lineWidth = 3; c.stroke(); }
    text(c, 'KIPPU', L, Y + 92, 58, ink, { font: HEAD, weight: 700 });
    text(c, 'PLANNER TICKET', L, Y + 128, 22, MUTED);
    text(c, 'NO. ' + d.serial, R - 20, Y + 110, 26, MUTED, { ...o, align: 'right' });
    if (d.sim) text(c, 'SIMULASI', 540, Y + 92, 30, EMBER, { align: 'center' });
    c.font = `700 64px ${HEAD}`;
    wrapText(c, d.name, R - L, 2).forEach((line, i) => text(c, line, L, Y + 222 + i * 72, 64, ink, { font: HEAD, weight: 700, max: R - L }));
    text(c, `${today().split('-').reverse().join('.')}  |  ${d.meta}`, L, Y + 365, 28, MUTED, { max: R - L });
    text(c, 'BASE WEIGHT', L, Y + 445, 28, MUTED);
    text(c, formatWeight(d.s.base), L, Y + 605, 170, ink, { font: MONO, max: R - L });
    if (d.s.base > 0) {
      const ul = d.s.base <= 5000;
      const label = ul ? `ULTRALIGHT · ≤ ${formatWeight(5000)}` : `BASE > ${formatWeight(5000)}`;
      rect(c, L, Y + 645, 480, 62, EMBER);
      text(c, label, L + 240, Y + 686, 28, PAPER, { align: 'center', max: 450 });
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
    [[d.s.base, MOSS], [d.s.worn, MUTED], [d.s.consumable, EMBER]].forEach(([v, color]) => {
      const w = d.s.skinOut ? (R - L) * v / d.s.skinOut : 0;
      rect(c, at, Y + 910, w, 16, color); at += w;
    });
    [['BASE', MOSS], ['WORN', MUTED], ['CONSUMABLE', EMBER]].forEach(([k, color], i) => {
      dot(c, L + 8 + i * 180, Y + 954, 7, color); text(c, k, L + 24 + i * 180, Y + 961, 18, MUTED);
    });
    text(c, 'TOP 3 TERBERAT', L, Y + 1020, 24, MUTED);
    d.top.forEach(({ g, qty }, i) => {
      const y = Y + 1070 + i * 52;
      text(c, (qty > 1 ? `${qty}× ` : '') + g.name, L, y, 30, ink, { max: 500 });
      text(c, formatWeight(g.weight * qty), R, y, 30, ink, { font: MONO, align: 'right' });
      rect(c, L, y + 14, R - L, 1, MUTED);
    });
    text(c, 'Light by Design.', L, Y + 1275, 34, ink, { font: HEAD, weight: 700 });
    text(c, 'Pack Light. Stay Curious.', L, Y + 1320, 26, MUTED);
    const qr = qrcode(0, 'M');
    qr.addData(window.KIPPU_PUBLIC_URL || location.origin + location.pathname); qr.make();
    const n = qr.getModuleCount(), px = Math.max(1, Math.floor(140 / n)), side = n * px, qx = R - side - 12, qy = Y + 1345 - side - 12;
    rect(c, qx - 4 * px, qy - 4 * px, side + 8 * px, side + 8 * px, '#FFFFFF');
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (qr.isDark(r, k)) rect(c, qx + k * px, qy + r * px, px, px, '#000000');
  }

  const SIZES = { pill: [900, 280], stamp: [620, 320], micro: [540, 140] };
  function sticker(c, d, layout, w, h) {
    const style = val('st-ink'), ink = style === 'dark' ? DARK : PAPER;
    if (style === 'glass') {
      notched(c, 4, 4, w - 8, h - 8, 36); c.fillStyle = 'rgba(30,35,33,0.35)'; c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = 2; c.stroke();
    }
    if (style === 'white') { c.shadowColor = 'rgba(30,35,33,0.55)'; c.shadowBlur = 12; c.shadowOffsetY = 3; }
    const base = formatWeight(d.s.base), mono = { font: MONO }, head = { font: HEAD, weight: 700 };
    const sim = d.sim ? ' · SIMULASI' : '';
    if (layout === 'pill') {
      text(c, 'KIPPU · BASE WEIGHT' + sim, 40, 70, 24, ink, { max: 440 });
      text(c, base, 40, 190, 104, ink, { ...mono, max: 440 });
      text(c, d.name, 40, 240, 26, ink, { ...head, max: 440 });
      rect(c, 520, 50, 2, 180, ink);
      [['Worn', d.s.worn], ['Cons', d.s.consumable], ['Total', d.s.total]].forEach(([k, v], i) => {
        text(c, k, 560, 95 + i * 62, 28, ink);
        text(c, formatWeight(v), 860, 95 + i * 62, 34, ink, { ...mono, align: 'right', max: 200 });
      });
      dot(c, 860, 36, 10, EMBER);
    } else if (layout === 'stamp') {
      c.strokeStyle = ink; c.lineWidth = 3; notched(c, 20, 20, w - 40, h - 40, 44); c.stroke();
      text(c, 'KIPPU' + sim, 52, 82, 34, ink, { ...head, max: 440 });
      text(c, d.name, 52, 128, 28, ink, { max: 510 });
      text(c, base, 52, 238, 92, ink, { ...mono, max: 510 });
      text(c, 'BASE WEIGHT', 52, 274, 20, ink);
      dot(c, 540, 92, 14, EMBER);
    } else {
      dot(c, 30, 70, 9, EMBER);
      text(c, `KIPPU | BASE: ${base} | ${d.meta}${sim}`, 52, 80, 30, ink, { ...mono, max: 464 });
    }
  }

  function draw() {
    if (mode === 'klasik' || !KippuStatus.allow()) return;
    const d = data(), isTicket = mode === 'ticket', layout = val('st-layout');
    const [w, h] = isTicket ? [1080, 1920] : SIZES[layout];
    canvas.width = w; canvas.height = h;
    const c = canvas.getContext('2d');
    isTicket ? ticket(c, d) : sticker(c, d, layout, w, h);
    const slug = d.trip.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'trip';
    canvas.dataset.file = `kippu-${slug}-${isTicket ? 'ticket' : 'sticker-' + layout}.png`;
    blob = new Promise(done => canvas.toBlob(done, 'image/png'));
    const bg = val('st-bg');
    canvas.style.background = isTicket ? '' : bg === 'dark' ? '#26382F' : bg === 'light' ? '#DCE5E8'
      : 'repeating-conic-gradient(#999 0 25%, #ccc 0 50%) 0 0 / 20px 20px';
  }

  function setMode(next) {
    mode = next;
    const classic = next === 'klasik';
    ticketBox().firstElementChild.hidden = !classic;
    box.querySelector('#st-panel').hidden = classic;
    box.querySelectorAll('[data-only]').forEach(el => { el.hidden = el.dataset.only !== next; });
    box.querySelectorAll('[data-mode]').forEach(b => {
      const on = b.dataset.mode === next;
      b.setAttribute('aria-pressed', on);
      b.style.cssText = on ? `background:${MOSS};color:${PAPER}` : '';
    });
    draw();
  }

  function copy() {
    if (!KippuStatus.allow()) return;
    const fail = () => showToast('Salin gambar gagal. Pakai Unduh PNG.');
    if (!navigator.clipboard?.write || !window.ClipboardItem) return fail();
    // Promise diberikan langsung agar Safari masih menganggapnya bagian dari ketukan
    const png = (async () => { const b = await blob; if (!b || !await KippuStatus.fresh()) throw new Error(); return b; })();
    navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]).then(() => showToast('Stiker disalin.'), fail);
  }

  const field = 'w-full min-h-[44px] rounded-lg border px-3 bg-transparent dark:bg-darkCard';
  const select = (id, label, options, only) => `<label class="block"${only ? ` data-only="${only}"` : ''}>${label}<select id="${id}" class="${field}">${options.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>`;

  window.shareActiveTrip = async () => {
    await openClassic();
    if (!ticketBox().querySelector('#tk-canvas') || !activeTrip()) return;
    box?.remove();
    box = document.createElement('div');
    box.className = 'space-y-2 text-xs mb-2';
    box.innerHTML = `<div class="grid grid-cols-3 gap-2">${[['klasik', 'Klasik'], ['ticket', 'Ticket 9:16'], ['sticker', 'Sticker PNG']]
      .map(([m, t]) => `<button type="button" data-mode="${m}" class="${field}">${t}</button>`).join('')}</div>
      <div id="st-panel" class="space-y-2">
      ${select('st-theme', 'Tema', [['paper', 'Paper Light'], ['night', 'Night Camp']], 'ticket')}
      ${select('st-layout', 'Layout', [['pill', 'Hero Stat Pill'], ['stamp', 'Spec-Tag Stamp'], ['micro', 'Micro-Tag']], 'sticker')}
      ${select('st-ink', 'Warna teks', [['white', 'Ink White'], ['dark', 'Ink Dark'], ['glass', 'Glass Pill']], 'sticker')}
      ${select('st-bg', 'Latar pratinjau (tidak ikut diekspor)', [['none', 'Transparan'], ['dark', 'Simulasi Gelap'], ['light', 'Simulasi Terang']], 'sticker')}
      <canvas id="st-canvas" class="mx-auto max-h-[55vh] max-w-full" role="img" aria-label="Pratinjau gambar ekspor"></canvas>
      <button type="button" id="st-copy" data-only="sticker" class="${field}">Salin Stiker</button></div>`;
    // Ditaruh di akhir agar tiket lama tetap anak pertama; urutan tampil diatur CSS
    ticketBox().append(box);
    ticketBox().style.cssText = 'display:flex;flex-direction:column';
    box.style.order = '-1';
    canvas = box.querySelector('#st-canvas');
    box.querySelectorAll('[data-mode]').forEach(b => { b.onclick = () => setMode(b.dataset.mode); });
    box.querySelectorAll('select').forEach(s => { s.onchange = draw; });
    box.querySelector('#st-copy').onclick = copy;
    await Promise.all(['400 20px Inter', '600 20px Inter', `700 20px ${HEAD}`, `600 20px ${MONO}`].map(f => document.fonts.load(f).catch(() => {})));
    await document.fonts.ready;
    setMode('klasik');
  };

  window.downloadTicket = async () => {
    if (mode === 'klasik') return downloadClassic();
    if (!KippuStatus.allow()) return;
    const b = await blob;
    if (!b || !await KippuStatus.fresh()) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = canvas.dataset.file; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
})();
