const shareDialog = document.createElement('dialog');
shareDialog.className =
  'w-[92vw] max-w-md rounded-xl p-4 text-sm bg-paper dark:bg-darkBg text-basalt dark:text-paper';
document.body.append(shareDialog);
let cameraStream = null;
const stopCamera = () => {
  (cameraStream == null || cameraStream.getTracks().forEach((e0) => e0.stop()), (cameraStream = null));
};
shareDialog.addEventListener('close', stopCamera);
function addEl(e0, l0 = '', Z = shareDialog, b) {
  const R = document.createElement(e0);
  return (
    (R.textContent = l0),
    (e0 === 'button' || e0 === 'input' || e0 === 'select') &&
      (R.className = 'min-h-[44px] border rounded-lg px-3 m-1 bg-transparent'),
    b && (R.onclick = b),
    Z.append(R),
    R
  );
}
function openDialog(e0) {
  (stopCamera(),
    shareDialog.setAttribute('aria-label',e0),
    shareDialog.replaceChildren(),
    addEl('button', 'Tutup', shareDialog, () => shareDialog.close()),
    (addEl('h3', e0).className = 'font-bold text-lg'),
    shareDialog.open || shareDialog.showModal());
}
