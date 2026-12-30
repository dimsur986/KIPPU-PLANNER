async function sendLink(e0, l0, Z, b) { if (!await KippuStatus.fresh()) return;
  const native = window.Capacitor?.isNativePlatform?.(), base = window.KIPPU_PUBLIC_URL;
  if (native && !/^https:\/\//.test(base || '')) return showToast('Alamat web publik belum diatur. Pakai ekspor file atau teks.');
  const R = `${native ? base : location.origin + location.pathname}#d=${await encodeLink({ kind: l0, data: Z })}`;
  if ((openDialog(e0), addEl('p', b), R.length <= 2300)) {
    const w = qrcode(0, 'L');
    (w.addData(R), w.make());
    const j = addEl('img');
    ((j.src = w.createDataURL(5, 16)), (j.alt = 'Kode QR tautan'), (j.className = 'mx-auto max-w-full'));
  } else addEl('p', 'Data terlalu besar untuk QR. Pakai tautan.');
  addEl('button', 'Salin tautan', shareDialog, async () =>
    (await KippuStatus.fresh()) && navigator.clipboard.writeText(R).then(
      () => showToast('Tautan disalin.'),
      () => showToast('Gagal menyalin.'),
    ),
  );
}
function publicList() {
  const e0 = activeTrip(),
    l0 = tripLines(e0);
  return {
    schemaVersion: 2,
    simulation: simulating(e0),
    gear: l0.map((Z) => KippuV3.clean(Z.g)),
    trips: [{ id: e0.id, name: e0.name, meta: e0.meta, items: l0.map((Z) => ({ id: Z.g.id, qty: Z.qty })) }],
  };
}
