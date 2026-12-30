async function scanQr() { if (!KippuStatus.allow()) return;
  openDialog('Pindai QR');
  const e0 = addEl('video');
  ((e0.playsInline = !0), (e0.className = 'w-full'));
  const l0 = addEl('input');
  ((l0.placeholder = 'Atau tempel tautan'),
    l0.setAttribute('aria-label', 'Tautan'),
    addEl('button', 'Buka', shareDialog, () => openLink(l0.value)));
  try {
    const Z = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    if (!shareDialog.open || !e0.isConnected) return Z.getTracks().forEach((j) => j.stop());
    ((cameraStream = Z), (e0.srcObject = Z), await e0.play());
    const b = document.createElement('canvas'),
      R = b.getContext('2d', { willReadFrequently: !0 }),
      w = () => {
        if (cameraStream === Z) {
          if (e0.videoWidth) {
            ((b.width = e0.videoWidth), (b.height = e0.videoHeight), R.drawImage(e0, 0, 0));
            const j = jsQR(R.getImageData(0, 0, b.width, b.height).data, b.width, b.height);
            if (j) return (stopCamera(), void openLink(j.data));
          }
          requestAnimationFrame(w);
        }
      };
    w();
  } catch {
    addEl('p', 'Kamera tidak tersedia. Tempel tautannya.');
  }
}
