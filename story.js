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
      const label = KippuV3.tier(d.s.base).toUpperCase();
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

  // ===== Stiker Transparan: Pin Label / Viewfinder EXIF / Majalah =====
  const ST_COLORS = { white: PAPER, dark: DARK, terracotta: EMBER };
  const ST_ELEMENTS = {
    pin: [['berat', 'Berat'], ['nama', 'Nama Item'], ['totalbase', 'Total Base'], ['merek', 'Merek']],
    exif: [['bingkai', 'Bingkai'], ['exifbar', 'EXIF Bar'], ['crosshair', 'Crosshair'], ['koordinat', 'Koordinat']],
    mag: [['masthead', 'Masthead'], ['noedisi', 'No. Edisi'], ['skinout', 'Skin-Out'], ['tanggal', 'Tanggal']],
  };
  const ST_DEFAULT_EL = {
    pin: new Set(['berat', 'nama', 'totalbase']),
    exif: new Set(['bingkai', 'exifbar']),
    mag: new Set(['masthead', 'noedisi', 'skinout', 'tanggal']),
  };
  let stPreset = 'pin', stColor = 'white', stStyle = 'shadow', stDual = 'overlay';
  let stEl = { pin: new Set(ST_DEFAULT_EL.pin), exif: new Set(ST_DEFAULT_EL.exif), mag: new Set(ST_DEFAULT_EL.mag) };
  let stPhoto = null, stPhotoUrl = null, stPins = [], stXform = { x: 0, y: 0, scale: 1 };
  let stDragPin = null, stDragMode = null, stPanStart = null;

  function roundRectPath(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  // Mengaktifkan bayangan ("Shadow") atau tinta pudar sebelum menggambar elemen berwarna
  function inkOn(c) {
    if (stStyle === 'shadow') { c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 10; c.shadowOffsetY = 3; }
    c.globalAlpha = stStyle === 'pudar' ? .72 : 1;
  }
  function inkOff(c) { c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0; c.globalAlpha = 1; }
  // Backing kaca tipis di belakang blok teks (hanya saat gaya "Kaca tipis" aktif)
  function glassBacking(c, x, y, w, h) {
    if (stStyle !== 'glass') return;
    const onDark = stColor !== 'dark';
    c.fillStyle = onDark ? 'rgba(30,35,33,.4)' : 'rgba(255,255,255,.55)';
    c.strokeStyle = onDark ? 'rgba(255,255,255,.22)' : 'rgba(30,35,33,.18)';
    c.lineWidth = 1.5;
    roundRectPath(c, x, y, w, h, 14); c.fill(); c.stroke();
  }
  function stickerSize(d) {
    if (stPhoto) { const w = 1080, h = Math.round(w * stPhoto.height / stPhoto.width); return [w, Math.max(720, Math.min(1920, h))]; }
    return [1080, 1920];
  }

  function drawPinBadge(c, w, h, d, ink) {
    if (!stEl.pin.has('totalbase')) return;
    const label = `BASE ${formatWeight(d.s.base)}`, pad = 22;
    c.font = `700 30px ${MONO}`; const tw = c.measureText(label).width;
    const bw = tw + pad * 2 + 34, bh = 58, bx = w - bw - 40, by = h - bh - 40;
    glassBacking(c, bx, by, bw, bh);
    inkOn(c); dot(c, bx + 28, by + bh / 2, 8, EMBER); inkOff(c);
    inkOn(c); text(c, label, bx + 46, by + bh / 2 + 10, 28, ink, { font: MONO, max: bw - 60 }); inkOff(c);
  }

  // Pin Label: hanya menggambar overlay transparan (pin + leader line + label); fotonya sendiri
  // cuma dipakai sebagai latar pratinjau / saat "Simpan Foto + Stiker" dipilih.
  function drawPin(c, w, h, d) {
    const ink = ST_COLORS[stColor], lead = stColor === 'dark' ? DARK : PAPER;
    const trip = d.trip, lookup = new Map(tripLines(trip).map(l => [l.g.id, l]));
    stPins.forEach(p => {
      const line = lookup.get(p.gearId);
      if (!line) return;
      const x = p.x * w, y = p.y * h, lx = p.lx * w, ly = p.ly * h;
      c.strokeStyle = lead; c.lineWidth = 3; c.globalAlpha = stStyle === 'pudar' ? .72 : .9;
      c.beginPath(); c.moveTo(x, y); c.lineTo(lx, ly); c.stroke(); c.globalAlpha = 1;
      inkOn(c); dot(c, x, y, 12, EMBER); dot(c, x, y, 4, PAPER); inkOff(c);
      const parts = [];
      if (stEl.pin.has('nama')) parts.push(line.g.name);
      if (stEl.pin.has('berat')) parts.push(formatWeight(line.g.weight * line.qty));
      if (stEl.pin.has('merek') && line.g.brand) parts.push(line.g.brand);
      const label = parts.join(' • ') || line.g.name;
      c.font = `600 26px ${BODY}`; const tw = Math.min(460, c.measureText(label).width);
      const bw = tw + 36, bh = 56, bx = lx > w / 2 ? lx - bw : lx, by = ly - bh / 2;
      glassBacking(c, bx, by, bw, bh);
      inkOn(c); text(c, label, bx + 18, by + bh / 2 + 9, 26, ink, { max: bw - 36 }); inkOff(c);
    });
    drawPinBadge(c, w, h, d, ink);
  }

  // Viewfinder EXIF: bingkai kamera + EXIF bar, selalu full-bleed (tidak bisa digeser/zoom)
  function drawExif(c, w, h, d) {
    const ink = ST_COLORS[stColor];
    inkOn(c); c.strokeStyle = ink; c.lineWidth = 6;
    if (stEl.exif.has('bingkai')) {
      const m = 56, n = 64;
      [[m, m, 1, 1], [w - m, m, -1, 1], [m, h - m, 1, -1], [w - m, h - m, -1, -1]].forEach(([x, y, sx, sy]) => {
        c.beginPath(); c.moveTo(x, y + n * sy); c.lineTo(x, y); c.lineTo(x + n * sx, y); c.stroke();
      });
    }
    if (stEl.exif.has('crosshair')) {
      c.lineWidth = 3; const cx = w / 2, cy = h / 2, s = 26;
      c.beginPath(); c.moveTo(cx - s, cy); c.lineTo(cx + s, cy); c.moveTo(cx, cy - s); c.lineTo(cx, cy + s); c.stroke();
    }
    inkOff(c);
    inkOn(c); dot(c, 96, 88, 9, EMBER);
    text(c, `KIPPU • ${d.trip.code || d.trip.id.slice(0, 6).toUpperCase()}`, 118, 97, 26, ink, { font: MONO, max: w - 200 });
    inkOff(c);
    if (stEl.exif.has('exifbar')) {
      const bars = [
        ['BASE', formatWeight(d.s.base)], ['WORN', formatWeight(d.s.worn)], ['CONS', formatWeight(d.s.consumable)],
        ['LIMIT', d.trip.targetBase ? `≤${formatWeight(d.trip.targetBase)}${d.s.base <= d.trip.targetBase ? ' ✓' : ''}` : '—'],
      ];
      if (stEl.exif.has('koordinat')) { const coord = document.getElementById('st-coords')?.value.trim(); if (coord) bars.push(['LOC', coord]); }
      const barY = h - 150, barH = 100, n = bars.length, colW = (w - 112) / n;
      glassBacking(c, 56, barY, w - 112, barH);
      bars.forEach(([k, v], i) => {
        const x = 56 + i * colW + 28;
        inkOn(c);
        text(c, k, x, barY + 36, 20, ink, { font: MONO, max: colW - 40 });
        text(c, v, x, barY + 72, 30, ink, { font: MONO, max: colW - 40 });
        inkOff(c);
        if (i) { c.strokeStyle = ink; c.globalAlpha = .4; c.lineWidth = 2; c.beginPath(); c.moveTo(56 + i * colW, barY + 18); c.lineTo(56 + i * colW, barY + barH - 18); c.stroke(); c.globalAlpha = 1; }
      });
    }
  }

  // Majalah: tipografi editorial penuh, grupnya bisa digeser & diperbesar (stXform)
  function drawMag(c, w, h, d) {
    const ink = ST_COLORS[stColor];
    c.save(); c.translate(w / 2 + stXform.x, h / 2 + stXform.y); c.scale(stXform.scale, stXform.scale); c.translate(-w / 2, -h / 2);
    if (stEl.mag.has('noedisi')) {
      let n = 0; for (const ch of d.trip.id) n = (n * 31 + ch.charCodeAt(0)) % 90 + 1;
      inkOn(c); text(c, `ISSUE ${String(n).padStart(2, '0')} • GEAR LOG • ${d.trip.code || ''}`, w * .08, h * .1, 22, ink, { font: MONO, max: w * .84 }); inkOff(c);
    }
    if (stEl.mag.has('masthead')) {
      inkOn(c); c.font = `700 ${Math.min(220, w * .19)}px ${HEAD}`;
      text(c, 'KIPPU', w / 2, h * .32, Math.min(220, w * .19), ink, { font: HEAD, weight: 700, align: 'center', max: w * .9 });
      inkOff(c);
    }
    if (stEl.mag.has('tanggal')) { inkOn(c); text(c, today().replace(/-/g, '.'), w * .92, h * .1, 22, ink, { font: MONO, align: 'right' }); inkOff(c); }
    const by = h * .82, bw = w * .5;
    glassBacking(c, w * .06, by - 14, bw, h * .16);
    inkOn(c);
    c.strokeStyle = ink; c.lineWidth = 2; c.beginPath(); c.moveTo(w * .08, by); c.lineTo(w * .08 + bw - 40, by); c.stroke();
    text(c, d.name, w * .08, by + 40, 30, ink, { font: HEAD, weight: 600, max: bw - 40 });
    text(c, formatWeight(d.s.base), w * .08, by + 120, 92, ink, { font: MONO, max: bw - 40 });
    text(c, 'ULTRALIGHT BASE WEIGHT', w * .08, by + 150, 18, ink, { max: bw - 40 });
    inkOff(c);
    const ok = d.trip.targetBase ? d.s.base <= d.trip.targetBase : d.s.base > 0 && d.s.base <= 5000;
    const limit = d.trip.targetBase ? formatWeight(d.trip.targetBase) : '5 kg';
    const pillW = 220, pillX = w * .94 - pillW, pillY = by - 10;
    c.fillStyle = EMBER; roundRectPath(c, pillX, pillY, pillW, 54, 27); c.fill();
    text(c, `${ok ? '≤' + limit + ' ✓' : '>' + limit}`, pillX + pillW / 2, pillY + 36, 24, PAPER, { align: 'center', max: pillW - 24 });
    if (stEl.mag.has('skinout')) { inkOn(c); text(c, `SKIN-OUT ${formatWeight(d.s.skinOut)}`, w * .94, pillY + 88, 22, ink, { font: MONO, align: 'right' }); inkOff(c); }
    c.restore();
  }

  function draw() {
    if (mode === 'klasik' || !KippuStatus.allow()) return;
    const d = data();
    if (mode === 'ticket') {
      canvas.width = 1080; canvas.height = 1920;
      ticket(canvas.getContext('2d'), d);
      canvas.dataset.file = `kippu-${slugOf(d.trip.name)}-ticket.png`;
      canvas.style.background = '';
      blob = new Promise(done => canvas.toBlob(done, 'image/png'));
      return;
    }
    const [w, h] = stickerSize(d);
    canvas.width = w; canvas.height = h;
    const c = canvas.getContext('2d');
    c.clearRect(0, 0, w, h);
    if (stPreset === 'pin') drawPin(c, w, h, d);
    else if (stPreset === 'exif') drawExif(c, w, h, d);
    else drawMag(c, w, h, d);
    canvas.dataset.file = `kippu-${slugOf(d.trip.name)}-stiker-${stPreset}.png`;
    blob = new Promise(done => canvas.toBlob(done, 'image/png'));
    const bg = val('st-bg');
    canvas.style.background = bg === 'photo' && stPhotoUrl ? `center / cover url(${stPhotoUrl})`
      : bg === 'dark' ? '#26382F' : bg === 'light' ? '#DCE5E8'
      : 'repeating-conic-gradient(#999 0 25%, #ccc 0 50%) 0 0 / 20px 20px';
    document.getElementById('st-hint').hidden = mode !== 'sticker' || stPreset !== 'pin' || stPins.length > 0 || !stPhoto;
  }
  const slugOf = name => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'trip';

  // ===== Interaksi preview: pin tap, drag titik/label, geser+zoom grup Majalah =====
  function canvasPoint(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  }
  function openPinPicker(x, y) {
    const trip = activeTrip(), lines = tripLines(trip);
    if (!lines.length) return showToast('Trip belum berisi gear untuk di-pin.');
    openDialog('Pilih gear untuk pin');
    lines.forEach(l => addEl('button', `${l.g.name} • ${formatWeight(l.g.weight * l.qty)}`, shareDialog, () => {
      stPins.push({ gearId: l.g.id, x, y, lx: Math.min(.92, Math.max(.08, x + (x > .5 ? -.16 : .16))), ly: Math.max(.08, y - .1) });
      shareDialog.close(); draw();
    }));
  }
  function hitPin(px, py) {
    const r = 16 / canvas.getBoundingClientRect().width;
    for (let i = stPins.length - 1; i >= 0; i--) {
      const p = stPins[i];
      if (Math.hypot(px - p.lx, py - p.ly) < r * 1.6) return { pin: p, part: 'label' };
      if (Math.hypot(px - p.x, py - p.y) < r) return { pin: p, part: 'dot' };
    }
    return null;
  }
  function stagePointerDown(e) {
    if (mode !== 'sticker') return;
    const { x, y } = canvasPoint(e);
    if (stPreset === 'pin') {
      const hit = hitPin(x, y);
      if (hit) { stDragPin = hit.pin; stDragMode = hit.part; canvas.setPointerCapture(e.pointerId); return; }
      if (!stPhoto) return showToast('Unggah foto flat-lay dulu untuk memasang pin.');
      return openPinPicker(x, y);
    }
    if (stPreset === 'mag') { stPanStart = { x: e.clientX, y: e.clientY, ox: stXform.x, oy: stXform.y }; canvas.setPointerCapture(e.pointerId); }
  }
  function stagePointerMove(e) {
    if (stDragPin) {
      const { x, y } = canvasPoint(e);
      if (stDragMode === 'dot') { stDragPin.x = Math.min(.96, Math.max(.04, x)); stDragPin.y = Math.min(.96, Math.max(.04, y)); }
      else { stDragPin.lx = Math.min(.96, Math.max(.04, x)); stDragPin.ly = Math.min(.96, Math.max(.04, y)); }
      draw();
    } else if (stPanStart) {
      stXform.x = stPanStart.ox + (e.clientX - stPanStart.x); stXform.y = stPanStart.oy + (e.clientY - stPanStart.y);
      draw();
    }
  }
  function stagePointerUp() { stDragPin = null; stDragMode = null; stPanStart = null; }
  function zoomMag(mult) { stXform.scale = Math.min(2.5, Math.max(.5, mult ? stXform.scale * mult : 1)); if (!mult) stXform.x = stXform.y = 0; draw(); }

  function setPreset(next) {
    stPreset = next;
    box.querySelectorAll('[data-preset]').forEach(b => b.setAttribute('aria-pressed', b.dataset.preset === next));
    box.querySelector('#st-elements').innerHTML = ST_ELEMENTS[next].map(([v, t]) =>
      `<button type="button" class="lk-chip" data-el="${v}" aria-pressed="${stEl[next].has(v)}">${t}</button>`).join('');
    box.querySelector('#st-elements').querySelectorAll('[data-el]').forEach(b => b.onclick = () => {
      stEl[next].has(b.dataset.el) ? stEl[next].delete(b.dataset.el) : stEl[next].add(b.dataset.el);
      b.setAttribute('aria-pressed', stEl[next].has(b.dataset.el));
      box.querySelector('#st-coords').classList.toggle('hidden', !(next === 'exif' && stEl.exif.has('koordinat')));
      draw();
    });
    box.querySelector('#st-coords').classList.toggle('hidden', !(next === 'exif' && stEl.exif.has('koordinat')));
    box.querySelector('#st-zoom').hidden = next !== 'mag';
    box.querySelector('#st-dual').hidden = !stPhoto;
    draw();
  }

  function chipGroup(box2, group, getVal, setVal) {
    box2.querySelectorAll(`[data-group="${group}"] button`).forEach(b => {
      b.setAttribute('aria-pressed', b.dataset.value === getVal());
      b.onclick = () => { setVal(b.dataset.value); box2.querySelectorAll(`[data-group="${group}"] button`).forEach(x => x.setAttribute('aria-pressed', x.dataset.value === b.dataset.value)); draw(); };
    });
  }

  async function pickStPhoto(file) {
    try {
      stPhoto = file ? await createImageBitmap(file) : null;
      if (stPhotoUrl) URL.revokeObjectURL(stPhotoUrl);
      stPhotoUrl = file ? URL.createObjectURL(file) : null;
    } catch { stPhoto = null; stPhotoUrl = null; showToast('Foto gagal dibaca.'); }
    box.querySelector('#st-dual').hidden = !stPhoto;
    const bgSel = box.querySelector('#st-bg');
    if (stPhoto && [...bgSel.options].some(o => o.value === 'photo')) bgSel.value = 'photo';
    draw();
  }

  async function exportBlob() {
    const b = await blob;
    if (!b) return null;
    if (mode !== 'sticker' || stDual !== 'combo' || !stPhoto) return b;
    const pc = document.createElement('canvas'); pc.width = canvas.width; pc.height = canvas.height;
    const pctx = pc.getContext('2d');
    const scale = Math.max(pc.width / stPhoto.width, pc.height / stPhoto.height), sw = pc.width / scale, sh = pc.height / scale;
    pctx.drawImage(stPhoto, (stPhoto.width - sw) / 2, (stPhoto.height - sh) / 2, sw, sh, 0, 0, pc.width, pc.height);
    pctx.drawImage(canvas, 0, 0);
    return new Promise(res => pc.toBlob(res, 'image/png'));
  }

  function setMode(next) {
    mode = next;
    const classic = next === 'klasik';
    ticketBox().firstElementChild.hidden = !classic;
    box.querySelector('#st-panel').hidden = classic;
    box.querySelector('#st-hint').hidden = next !== 'sticker';
    box.querySelectorAll('[data-only]').forEach(el => { el.hidden = el.dataset.only !== next; });
    box.querySelectorAll('[data-mode]').forEach(b => {
      const on = b.dataset.mode === next;
      b.setAttribute('aria-pressed', on);
      b.style.cssText = on ? `background:${MOSS};color:${PAPER}` : '';
    });
    if (next === 'sticker') setPreset(stPreset); else draw();
  }

  function copy() {
    if (!KippuStatus.allow()) return;
    const fail = () => showToast('Salin gambar gagal. Pakai Unduh PNG.');
    if (!navigator.clipboard?.write || !window.ClipboardItem) return fail();
    // Promise diberikan langsung agar Safari masih menganggapnya bagian dari ketukan
    const png = (async () => { const b = await exportBlob(); if (!b || !await KippuStatus.fresh()) throw new Error(); return b; })();
    navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]).then(() => showToast('Stiker disalin.'), fail);
  }

  async function shareSticker() {
    if (!await KippuStatus.fresh()) return;
    const b = await exportBlob();
    if (!b) return showToast('Gagal membuat PNG.');
    const file = new File([b], canvas.dataset.file || 'kippu-stiker.png', { type: 'image/png' });
    if (!navigator.canShare?.({ files: [file] })) return showToast('Berbagi tidak didukung. Pakai Unduh PNG.');
    await navigator.share({ files: [file] }).catch(() => {});
  }

  const field = 'w-full min-h-[44px] rounded-lg border px-3 bg-transparent dark:bg-darkCard';
  const select = (id, label, options, only) => `<label class="block"${only ? ` data-only="${only}"` : ''}>${label}<select id="${id}" class="${field}">${options.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>`;
  const chips = (group, options) => `<div class="lk-chips" data-group="${group}">${options.map(([v, t]) => `<button type="button" data-value="${v}" class="lk-chip">${t}</button>`).join('')}</div>`;
  const PRESETS = [['pin', 'Pin Label'], ['exif', 'Viewfinder EXIF'], ['mag', 'Majalah']];

  window.shareActiveTrip = async () => {
    await openClassic();
    if (!ticketBox().querySelector('#tk-canvas') || !activeTrip()) return;
    box?.remove();
    box = document.createElement('div');
    box.className = 'space-y-3 text-xs mb-2';
    box.innerHTML = `<div class="grid grid-cols-3 gap-2">${[['klasik', 'Klasik'], ['ticket', 'Kartu 9:16'], ['sticker', 'Stiker Transparan']]
      .map(([m, t]) => `<button type="button" data-mode="${m}" class="${field}">${t}</button>`).join('')}</div>
      <div id="st-panel" class="space-y-3">
      ${select('st-theme', 'Tema', [['paper', 'Paper Light'], ['night', 'Night Camp']], 'ticket')}
      <div id="st-sticker-only" data-only="sticker" class="space-y-3">
        <div class="st-presets grid grid-cols-3 gap-2">${PRESETS.map(([v, t]) => `<button type="button" data-preset="${v}" class="lk-chip st-preset-card">${t}</button>`).join('')}</div>
        <div class="grid grid-cols-2 gap-2">
          <label class="block">Foto flat-lay (opsional)<input id="st-photo" type="file" accept="image/*" class="${field} py-2"></label>
          ${select('st-bg', 'Latar pratinjau', [['grid', 'Grid'], ['dark', 'Gelap'], ['light', 'Terang'], ['photo', 'Foto']])}
        </div>
        <div><p class="font-mono text-[10px] uppercase text-slateMist">Warna</p>${chips('color', [['white', 'Putih'], ['dark', 'Gelap'], ['terracotta', 'Terracotta']])}</div>
        <div><p class="font-mono text-[10px] uppercase text-slateMist">Gaya</p>${chips('style', [['shadow', 'Shadow'], ['pudar', 'Tinta pudar'], ['glass', 'Kaca tipis']])}</div>
        <div><p class="font-mono text-[10px] uppercase text-slateMist">Elemen</p><div id="st-elements" class="lk-chips"></div></div>
        <input id="st-coords" type="text" maxlength="60" placeholder="Koordinat / lokasi (opsional)" class="${field} hidden" />
        <div id="st-zoom" class="flex gap-2" hidden>
          <button type="button" id="st-zoom-out" class="${field}">− Perkecil</button>
          <button type="button" id="st-zoom-reset" class="${field}">Reset</button>
          <button type="button" id="st-zoom-in" class="${field}">+ Perbesar</button>
        </div>
        <div id="st-dual" class="lk-chips" hidden>${chips('dual', [['overlay', 'PNG Transparan saja'], ['combo', 'Simpan Foto + Stiker']])}</div>
      </div>
      <div class="relative">
        <p id="st-hint" class="lk-pill" style="position:absolute;top:8px;left:8px;z-index:2" hidden>Ketuk gear untuk pin</p>
        <canvas id="st-canvas" class="mx-auto max-h-[55vh] max-w-full touch-none" role="img" aria-label="Pratinjau stiker"></canvas>
      </div>
      <div class="grid grid-cols-3 gap-2">
        <button type="button" id="st-copy" data-only="sticker" class="${field} bg-ember text-white border-ember">Salin Stiker</button>
        <button type="button" id="st-download2" data-only="sticker" class="${field}">Unduh PNG</button>
        <button type="button" id="st-share" data-only="sticker" class="${field}">↗ Bagikan</button>
      </div></div>`;
    // Ditaruh di akhir agar tiket lama tetap anak pertama; urutan tampil diatur CSS
    ticketBox().append(box);
    ticketBox().style.cssText = 'display:flex;flex-direction:column';
    box.style.order = '-1';
    canvas = box.querySelector('#st-canvas');
    box.querySelectorAll('[data-mode]').forEach(b => { b.onclick = () => setMode(b.dataset.mode); });
    box.querySelectorAll('#st-theme, #st-bg').forEach(s => { s.onchange = draw; });
    box.querySelectorAll('[data-preset]').forEach(b => { b.onclick = () => setPreset(b.dataset.preset); });
    chipGroup(box, 'color', () => stColor, v => stColor = v);
    chipGroup(box, 'style', () => stStyle, v => stStyle = v);
    chipGroup(box, 'dual', () => stDual, v => stDual = v);
    box.querySelector('#st-photo').addEventListener('change', e => pickStPhoto(e.target.files?.[0]));
    box.querySelector('#st-coords').addEventListener('input', draw);
    box.querySelector('#st-zoom-in').onclick = () => zoomMag(1.15);
    box.querySelector('#st-zoom-out').onclick = () => zoomMag(1 / 1.15);
    box.querySelector('#st-zoom-reset').onclick = () => zoomMag(0);
    box.querySelector('#st-copy').onclick = copy;
    box.querySelector('#st-download2').onclick = () => window.downloadTicket();
    box.querySelector('#st-share').onclick = shareSticker;
    canvas.addEventListener('pointerdown', stagePointerDown);
    canvas.addEventListener('pointermove', stagePointerMove);
    canvas.addEventListener('pointerup', stagePointerUp);
    canvas.addEventListener('pointercancel', stagePointerUp);
    stPins = []; stXform = { x: 0, y: 0, scale: 1 };
    await Promise.all(['400 20px Inter', '600 20px Inter', `700 20px ${HEAD}`, `600 20px ${MONO}`].map(f => document.fonts.load(f).catch(() => {})));
    await document.fonts.ready;
    setMode('klasik');
  };

  window.downloadTicket = async () => {
    if (mode === 'klasik') return downloadClassic();
    if (!KippuStatus.allow()) return;
    const b = await exportBlob();
    if (!b || !await KippuStatus.fresh()) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = canvas.dataset.file; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
})();
