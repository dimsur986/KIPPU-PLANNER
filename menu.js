const shareCard = document.getElementById('cloud-card');
shareCard.replaceChildren();
addEl('p', 'Berbagi', shareCard).className = 'font-medium';
addEl('button', 'Kirim data ke perangkat lain', shareCard, () =>
  sendLink(
    'Kirim ke perangkat lain',
    'sync',
    { schemaVersion: 2, gear: state.gear.map(KippuV3.clean), trips: state.trips },
    'Berisi semua barang dan perjalanan. Jangan bagikan ke orang lain.',
  ),
);
addEl('button', 'Bagikan daftar barang', shareCard, () =>
  activeTrip()
    ? sendLink(
        'Daftar barang publik',
        'list',
        publicList(),
        'Siapa pun yang punya tautan bisa melihat. Tautan tidak bisa dicabut.',
      )
    : showToast('Belum ada perjalanan.'),
);
addEl('button', 'Barang grup', shareCard, openGroupDialog);
addEl('button', 'Pindai QR', shareCard, scanQr);
Object.assign(window, { simulateQrScan: scanQr });
var Yr;
(Yr = document.querySelector('[onclick="simulateQrScan()"]')) == null ||
  Yr.setAttribute('title', 'Pindai QR KIPPU');
const openFromHash = () => {
  // Sebelum data siap, tautan dibiarkan di alamat dan diproses saat 'kippu-ready'
  !KippuStatus.is('INITIALIZING') && !KippuStatus.is('BLOCKED') && location.hash.startsWith('#d=') && openLink(location.hash);
};
shareDialog.addEventListener('close', () => {
  location.hash.startsWith('#d=') && history.replaceState(null, '', location.pathname);
});
addEventListener('hashchange', openFromHash);
addEventListener('kippu-ready', openFromHash, { once: !0 });
