function openGroupDialog() { if (!KippuStatus.allow()) return;
  const e0 = JSON.parse(groupRaw() || '[]'),
    l0 = () => {
      (setGroupRaw(JSON.stringify(e0)), openGroupDialog());
    };
  (openDialog('Barang grup'),
    addEl('button', 'Tambah dari perjalanan aktif', shareDialog, () => {
      if (!activeTrip()) return showToast('Belum ada trip.');
      {
        KippuSyncGroup();
        e0.splice(0, e0.length, ...group);
      }
      l0();
    }),
    e0.forEach((b, R) => {
      const w = addEl('div');
      addEl('span', `${b.name} • ${formatWeight(b.weight)}${b.worn ? ' (dikenakan)' : ''}`, w);
      const j = addEl('input', '', w),
        er = addEl('p', '', w);
      er.setAttribute('role', 'alert');
      ((j.value = b.who),
        (j.placeholder = 'Dibawa oleh'),
        j.setAttribute('aria-label', `Pembawa ${b.name}`),
        (j.onchange = () => {
          const v = j.value.trim();
          if (v.length > 80) {
            er.textContent = 'Nama pembawa maksimal 80 karakter.';
            return;
          }
          ((er.textContent = ''), (b.who = v), l0());
        }),
        addEl('button', 'Hapus', w, () => {
          (e0.splice(R, 1), l0());
        }));
    }));
  const Z = KippuCore.groupTotals(e0);
  for (const [b, R] of Z.per)
    addEl('p', `${b}: di tas ${formatWeight(R.bag)}, termasuk dikenakan ${formatWeight(R.all)}`);
  ((addEl('p', `Total tim di tas: ${formatWeight(Z.bag)}`).className = 'font-bold'),
    addEl(
      'p',
      `Termasuk yang dikenakan: ${formatWeight(Z.all)}. Total di tas tidak menghitung barang dikenakan.`,
    ),
    e0.some((x) => KippuIntegrity.isOrphan(x, state.collectionId, state.trips)) &&
      addEl('button', 'Hapus baris dari perjalanan terhapus', shareDialog, () => {
        for (let i = e0.length - 1; i >= 0; i--)
          KippuIntegrity.isOrphan(e0[i], state.collectionId, state.trips) && e0.splice(i, 1);
        l0();
      }),
    e0.length &&
      addEl('button', 'Salin ringkasan WA', shareDialog, () =>
        navigator.clipboard.writeText(KippuGroupText(e0)).then(
          () => showToast('Ringkasan disalin.'),
          () => showToast('Gagal menyalin.'),
        ),
      ),
    e0.length &&
      addEl('button', 'Kirim ke anggota', shareDialog, () =>
        sendLink(
          'Bagikan grup',
          'group',
          e0,
          'Perubahan anggota harus dikirim balik. Jangan edit bersamaan.',
        ),
      ));
}
