function previewIncoming({ kind: e0, data: l0 }) { if (!KippuStatus.allow()) return;
  if (e0 === 'group') {
    try {
      KippuCore.validateGroup(l0);
    } catch (err) {
      return showToast(`Grup ditolak. ${err.message}`);
    }
    const R = l0.map((w) => ({
      name: String(w.name),
      weight: Math.max(0, Number(w.weight) || 0),
      who: String(w.who || ''),
      src: w.src,
      worn: !!w.worn,
    }));
    const sum = (x) => KippuCore.groupTotals(x).all;
    openDialog('Pratinjau grup kiriman');
    addEl(
      'p',
      `Sekarang: ${group.length} baris, ${formatWeight(sum(group))}. Kiriman: ${R.length} baris, ${formatWeight(sum(R))}.`,
    );
    R.forEach((x) =>
      addEl(
        'p',
        `${x.name} • ${formatWeight(x.weight)} • ${x.who || 'Belum dibagi'}${x.worn ? ' (dikenakan)' : ''}`,
      ),
    );
    addEl('button', 'Ganti daftar saya', shareDialog, async () => {
      const s = R.filter(KippuIntegrity.isSampleRow),
        G =
          s.length && confirm(`${s.length} baris cocok contoh Hop 25 lama. Buang? Batal = pertahankan.`)
            ? R.filter((x) => !s.includes(x))
            : R;
      (await commit(() => ({ state, group: G }))) && openGroupDialog();
    });
    addEl('button', 'Batal', shareDialog, () => shareDialog.close());
    return;
  }
  checkPayload(JSON.stringify(l0));
  KippuCore.validate(l0);
  const cl = KippuCore.cleanIncoming(l0),
    sim = !!l0.simulation;
  l0 = cl.data;
  const Z = normalizeState(l0);
  sim && Z.trips.forEach((t) => (t.name += ' (SIMULASI)'));
  (openDialog(e0 === 'list' ? 'Pack list dibagikan' : 'Data dari perangkat lain'),
    addEl('p', `${Z.trips.length} trip, ${Z.gear.length} gear`));
  sim && addEl('p', 'SIMULASI: sebagian barang sengaja dikeluarkan.');
  cl.removed && addEl('p', `${cl.removed} contoh Hop 25 lama dibuang dari salinan ini.`);
  Z.trips.forEach((t) => addEl('p', t.name));
  for (const R of Z.gear.slice(0, 100)) addEl('p', `${R.name} • ${formatWeight(R.weight)}`);
  const b = async (R) => {
    const ok = await commit(() => {
      const s = JSON.parse(JSON.stringify(state)),
        n = JSON.parse(JSON.stringify(Z));
      if (e0 === 'list') {
        const j = Date.now(),
          P = new Map(n.gear.map((T, J) => [T.id, `c${j}_${J}`]));
        (n.gear.forEach((T) => (T.id = P.get(T.id))),
          n.trips.forEach((T, J) => {
            ((T.id = `ct${j}_${J}`), T.items.forEach((q) => (q.id = P.get(q.id))));
          }));
      }
      ((s.gear = mergeById(s.gear, n.gear, R)),
        (s.trips = mergeById(s.trips, n.trips, R)),
        s.activeTripId || (s.activeTripId = s.trips[0]?.id || ''));
      return { state: s, group };
    });
    ok && (shareDialog.close(), showToast('Data ditambahkan.'));
  };
  e0 === 'list'
    ? addEl('button', 'Salin ke koleksi saya', shareDialog, () => b(!1))
    : (addEl('button', 'Gabung, utamakan kiriman', shareDialog, () => b(!0)),
      addEl('button', 'Gabung, utamakan milik saya', shareDialog, () => b(!1)));
}
async function openLink(e0) { if (!KippuStatus.allow()) return;
  const l0 = e0.split('#d=')[1];
  if (e0.length > 2e5) return showToast('Tautan terlalu besar.');
  if (!l0) return showToast('Kode tidak dikenal.');
  try {
    previewIncoming(await decodeLink(l0));
  } catch {
    showToast('Data tidak valid.');
  }
}
