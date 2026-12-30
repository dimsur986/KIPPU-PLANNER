const TICKET_W = 1080;
let ticketPhoto = null,
  ticketBlob,
  ticketName = 'kippu-tiket.png';
const ticketBox = () => document.getElementById('ticket-capture'),
  fieldValue = (e0) => document.getElementById(e0).value;
function wrapText(e0, l0, Z, b) {
  const R = [''];
  for (const w of l0) {
    const j = R.length - 1;
    if (e0.measureText(R[j] + w).width <= Z) R[j] += w;
    else if (R.length < b) {
      const P = w === ' ' ? -1 : R[j].lastIndexOf(' ');
      P > 0 ? (R.push(R[j].slice(P + 1) + w), (R[j] = R[j].slice(0, P))) : R.push(w.trim());
    } else {
      R[j] = R[j].slice(0, -1) + '…';
      break;
    }
  }
  return R;
}
function drawTicket() { if (!KippuStatus.allow()) return;
  const e0 = activeTrip(),
    l0 = getTripStats(e0),
    Z = fieldValue('tk-format') === 'story',
    b = Z ? 1920 : 1350,
    R = document.getElementById('tk-canvas');
  ((R.width = TICKET_W), (R.height = b));
  const w = R.getContext('2d'),
    j = '#1E2321',
    P = '#6F7D76',
    T = '#D65A31',
    J = '#2F483E',
    q = (V, X = 'IBM Plex Mono') => {
      w.font = `600 ${V}px "${X}", "Noto Sans JP", sans-serif`;
    },
    F = (V, X, s0, d0 = 30, F0 = j, C0, b0 = 'left') => {
      (q(d0, C0), (w.fillStyle = F0), (w.textAlign = b0), w.fillText(V, X, s0));
    },
    H = (V, X, s0, d0 = J) => {
      ((w.fillStyle = d0), w.beginPath(), w.arc(V, X, s0, 0, 7), w.fill());
    },
    Y = (V) => {
      ((w.strokeStyle = '#9AA59F'),
        (w.lineWidth = 4),
        w.setLineDash([14, 12]),
        w.beginPath(),
        w.moveTo(90, V),
        w.lineTo(TICKET_W - 90, V),
        w.stroke(),
        w.setLineDash([]),
        H(48, V, 30),
        H(TICKET_W - 48, V, 30));
    };
  ((w.fillStyle = J),
    w.fillRect(0, 0, TICKET_W, b),
    (w.fillStyle = '#FBF8EE'),
    w.beginPath(),
    w.roundRect(48, 48, TICKET_W - 96, b - 96, 36),
    w.fill(),
    w.save(),
    w.clip());
  for (let V = 90; V < b; V += 44)
    for (let X = (V % 88) - 40; X < TICKET_W; X += 170) F('KIPPU 切符', X, V, 18, 'rgba(47,72,62,.07)');
  (w.restore(),
    (w.fillStyle = T),
    w.fillRect(48, 190, TICKET_W - 96, 14),
    F('KIPPU', 96, 148, 68, j, 'Plus Jakarta Sans'),
    F('乗車券', TICKET_W - 96, 116, 48, j, 'Noto Sans JP', 'right'),
    F(today().replace(/-/g, '.'), TICKET_W - 96, 164, 30, P, void 0, 'right'));
  // Penanda simulasi punya tempat sendiri di kepala tiket (di atas foto dan judul),
  // sehingga tidak pernah ikut terpotong bersama nama trip
  if (simulating(e0)) {
    ((w.fillStyle = T), w.beginPath(), w.roundRect(TICKET_W / 2 - 140, 94, 280, 68, 14), w.fill());
    F('SIMULASI', TICKET_W / 2, 141, 38, '#FBF8EE', void 0, 'center');
  }
  let O = 204;
  if (ticketPhoto) {
    const V = Z ? 360 : 190,
      X = Math.max((TICKET_W - 96) / ticketPhoto.width, V / ticketPhoto.height),
      s0 = (TICKET_W - 96) / X,
      d0 = V / X;
    (w.drawImage(
      ticketPhoto,
      (ticketPhoto.width - s0) / 2,
      (ticketPhoto.height - d0) / 2,
      s0,
      d0,
      48,
      O,
      TICKET_W - 96,
      V,
    ),
      (O += V));
  }
  O += Z ? 110 : 80;
  const o0 = Z ? 92 : 68;
  (F('登山口', 96, O, o0, j, 'Noto Sans JP'),
    F('山頂', TICKET_W - 96, O, o0, j, 'Noto Sans JP', 'right'),
    F('▶', TICKET_W / 2, O - 12, 60, T, void 0, 'center'),
    F('TRAILHEAD', 96, O + 40, 24, P),
    F('SUMMIT', TICKET_W - 96, O + 40, 24, P, void 0, 'right'),
    (O += Z ? 140 : 104),
    q(52, 'Plus Jakarta Sans'));
  for (const V of wrapText(w, e0.name, 888, 2))
    (F(V, TICKET_W / 2, O, 52, j, 'Plus Jakarta Sans', 'center'), (O += 62));
  q(28);
  const x0 = fieldValue('tk-user').trim().replace(/^@/, '');
  (F(
    wrapText(w, e0.meta + (x0 ? ` • @${x0}` : ''), 888, 1)[0],
    TICKET_W / 2,
    O - 10,
    28,
    P,
    void 0,
    'center',
  ),
    (O += Z ? 80 : 46),
    F('BASE WEIGHT 基本重量', 96, O, 26, P),
    F('TOTAL PACK', TICKET_W - 96, O, 26, P, void 0, 'right'),
    (O += Z ? 100 : 78),
    F(formatWeight(l0.base), 96, O, Z ? 100 : 76),
    F(formatWeight(l0.total), TICKET_W - 96, O, 50, j, void 0, 'right'),
    (O += 34));
  let a0 = 96;
  ([
    ['Base', l0.base, J],
    ['Worn', l0.worn, '#7E8C85'],
    ['Consumable', l0.consumable, '#E09F3E'],
  ].forEach(([V, X, s0], d0) => {
    const F0 = l0.skinOut ? (888 * X) / l0.skinOut : 0;
    ((w.fillStyle = s0),
      w.fillRect(a0, O, F0, 24),
      (a0 += F0),
      H(106 + d0 * 300, O + 55, 9, s0),
      F(`${V} ${formatWeight(X)}`, 124 + d0 * 300, O + 64, 22));
  }),
    (O += 110),
    Y(O));
  const Q = b - (Z ? 360 : 260);
  (F('手荷物  ISI TAS', 96, O + 60, 28, T), (O += 112));
  const g = tripLines(e0),
    u = Z ? 1 : 2,
    l = Z ? 64 : 46,
    i = Math.max(1, Math.floor((Q - 40 - O) / l) + 1) * u,
    v = g.length > i ? g.slice(0, i - 1) : g,
    A = v.map(({ g: V, qty: X }) => [(X > 1 ? `${X}× ` : '') + V.name, formatWeight(V.weight * X)]);
  v.length < g.length && A.push([`+${g.length - v.length} barang lainnya`, '']);
  const _ = Math.ceil(A.length / u),
    B = Z ? 888 : 420,
    s = Z ? 32 : 24;
  (A.forEach(([V, X], s0) => {
    const d0 = 96 + Math.floor(s0 / _) * 468,
      F0 = O + (s0 % _) * (Z ? Math.min(84, (Q - 40 - O) / Math.max(1, _ - 1)) : l);
    (q(s, 'Inter'),
      F(wrapText(w, V, B - (Z ? 190 : 130), 1)[0], d0, F0, s, j, 'Inter'),
      F(X, d0 + B, F0, s, j, void 0, 'right'));
  }),
    Y(Q));
  const N = Q + (Z ? 80 : 48),
    I = [...(e0.name + e0.id)].reduce((V, X) => (V * 31 + X.charCodeAt(0)) % 99991, 7);
  w.fillStyle = j;
  for (let V = 0, X = 96; X < 530; V++) {
    const s0 = 3 + ((I >> V % 16) & 1) * 6 + (V % 3);
    (w.fillRect(X, N, s0, Z ? 90 : 72), (X += s0 + 6));
  }
  (F(`No. ${String(I).padStart(5, '0')}`, 96, N + (Z ? 130 : 108), 26, P),
    F('LIGHT BY DESIGN.', 96, N + (Z ? 180 : 146), 26, T),
    w.save(),
    w.translate(TICKET_W - 220, N + (Z ? 85 : 66)),
    w.rotate(-0.2),
    (w.strokeStyle = T),
    (w.lineWidth = 7));
  const S = Z ? 108 : 82;
  (w.beginPath(),
    w.arc(0, 0, S, 0, 7),
    w.stroke(),
    F(l0.base > 0 && l0.base <= 5e3 ? '軽量' : '登山', 0, 12, Z ? 68 : 52, T, 'Noto Sans JP', 'center'),
    F(l0.base > 0 && l0.base <= 5e3 ? 'UL ≤5 kg' : 'KIPPU', 0, S - 30, 22, T, void 0, 'center'),
    w.restore(),
    H(TICKET_W / 2, b - 48, 26),
    (ticketName = `kippu-tiket-${Z ? 'story' : 'feed'}.png`),
    (ticketBlob = new Promise((V) => R.toBlob(V, 'image/png'))));
}
async function ticketFile() {
  const e0 = await ticketBlob;
  if (!await KippuStatus.fresh()) return null;
  return (e0 || showToast('Gagal membuat PNG.'), e0 && new File([e0], ticketName, { type: 'image/png' }));
}
Object.assign(window, {
  async shareActiveTrip() { if (!await KippuStatus.fresh()) return;
    if (!activeTrip()) return showToast('Belum ada trip untuk dibagikan.');
    ticketPhoto = null;
    const e0 = 'w-full min-h-[44px] rounded-lg border px-3 bg-transparent';
    ((ticketBox().innerHTML = `<div class="space-y-2 text-xs">
      <label class="block">Ukuran<select id="tk-format" class="${e0} dark:bg-darkCard"><option value="story">Story 1080 × 1920</option><option value="feed">Feed 1080 × 1350</option></select></label>
      <label class="block">Username (opsional)<input id="tk-user" maxlength="30" class="${e0}"></label>
      <label class="block">Foto (opsional)<input id="tk-photo" type="file" accept="image/*" class="${e0} py-2"></label>
      <canvas id="tk-canvas" class="mx-auto max-h-[55vh] max-w-full" role="img" aria-label="Pratinjau tiket trip"></canvas>
      <button id="tk-share" class="${e0}">Bagikan</button>
      <p>Gambar yang sudah dibagikan tidak bisa ditarik kembali.</p></div>`),
      document.getElementById('modal-share').classList.remove('hidden'),
      await Promise.all([
        document.fonts
          .load('600 40px "Noto Sans JP"', '乗車券登山口山頂軽量基本重手荷物切符')
          .catch(() => {}),
        document.fonts.ready,
      ]),
      drawTicket(),
      ticketBox().querySelector('#tk-format').addEventListener('change', drawTicket),
      ticketBox().querySelector('#tk-user').addEventListener('input', drawTicket),
      ticketBox()
        .querySelector('#tk-photo')
        .addEventListener('change', async (l0) => {
          var b;
          const Z = (b = l0.target.files) == null ? void 0 : b[0];
          try {
            ticketPhoto = Z ? await createImageBitmap(Z) : null;
          } catch {
            ((ticketPhoto = null), showToast('Foto gagal dibaca.'));
          }
          drawTicket();
        }),
      ticketBox()
        .querySelector('#tk-share')
        .addEventListener('click', async () => {
          var Z;
          const l0 = await ticketFile();
          if (l0) {
            if (!((Z = navigator.canShare) != null && Z.call(navigator, { files: [l0] })))
              return showToast('Berbagi tidak didukung. Pakai Unduh PNG.');
            await navigator.share({ files: [l0] }).catch(() => {});
          }
        }));
  },
  async downloadTicket() { if (!KippuStatus.allow()) return;
    const e0 = await ticketFile();
    if (!e0) return;
    const l0 = document.createElement('a');
    ((l0.href = URL.createObjectURL(e0)),
      (l0.download = e0.name),
      l0.click(),
      setTimeout(() => URL.revokeObjectURL(l0.href), 1e3));
  },
});
