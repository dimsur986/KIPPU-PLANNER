// Reset, perbaikan data, pembersihan contoh lama, dan pemulihan cadangan.
(function (g) {
  g.KippuMaintenance = { create(app) {
    const { DEFAULT_STATE, STORAGE_KEY, activeTrip, appStore, cleanIncoming, commit, excluded, isLegacyRow, isLegacySample, normalizeState, render, repair, saveBlob, showToast, validate, validateGroup } = app;
    async function repairData() {
      const link = JSON.stringify(app.rawData());
      saveBlob(new Blob([link], { type: 'application/json' }), 'kippu-data-mentah.json');
      try {
        const r = repair(app.rawData().state, app.rawData().group);
        validate(r.state); validateGroup(r.group);
        if (!confirm(`Data mentah diunduh. Koreksi:\n${r.notes.join('\n') || '(tidak ada perubahan)'}\nTerapkan?`)) return;
        if (await commit(() => r, { force: true })) document.getElementById('repair')?.remove();
      } catch (e) { showToast(`Tidak bisa dikoreksi otomatis: ${e.message}. Simpan file mentahnya.`, null, true); }
    }
    function resetSimulation() {
      const trip = activeTrip();
      if (!trip) return;
      [...excluded].forEach(k => k.startsWith(`${trip.id}:`) && excluded.delete(k));
      app.appStore.persist();
      render();
    }
    async function resetDemoData() {
      await appStore.idle();
      const copy = v => JSON.parse(JSON.stringify(v));
      const key = () => JSON.stringify([app.state().gear, app.state().trips, app.group()]);
      const capture={};
      const before = copy({ state: app.state(), group: app.group() });
      if (!await commit(() => ({ state: normalizeState({ ...DEFAULT_STATE, collectionId: app.state().collectionId }), group: app.group() }), { label:'sebelum_reset',studioOps:{replace:[],capture} })) return;
      const after = key(),revision=KippuStore.revision();
      const undo = async () => {
        await appStore.idle();
        if (key() !== after) return showToast('Tidak bisa diurungkan: data sudah berubah. Pakai Pulihkan cadangan.');
        if (!await commit(() => ({ state: { ...before.state, dark: app.state().dark, unit: app.state().unit }, group: before.group }), { studioOps:{replace:capture.designs,expected:{rev:revision,stamp:'[]'}} })) showToast('Urungkan gagal. Data reset tetap tersimpan.', undo);
      };
      showToast('Data contoh dipulihkan.', undo);
    }
    async function offerCleanup() {
      if (app.readOnly()) return;
      const rows = app.group().filter(r => !(isLegacyRow(r) || KippuIntegrity.isSampleRow(r)) || !confirm(`Baris grup mirip contoh lama: ${r.name}, pembawa: ${r.who || '-'}. Hapus baris ini?`));
      const doubtful = x => /^c\d+_\d+$/.test(x.id) && isLegacySample({ ...x, id: 'g1' });
      const sure = app.state().gear.filter(isLegacySample);
      const ids = new Set(sure.length && confirm(`Ditemukan contoh bawaan lama:\n${sure.map(g => g.name).join('\n')}\nHapus dari Locker dan trip? Cadangan dibuat dulu.`) ? sure.map(g => g.id) : []);
      app.state().gear.filter(doubtful).forEach(x => confirm(`"${x.name}" (salinan tautan) mungkin contoh lama. Hapus? Batal jika ini tas Anda.`) && ids.add(x.id));
      if (!ids.size && rows.length === app.group().length) return;
      await commit(() => ({ state: { ...app.state(), gear: app.state().gear.filter(g => !ids.has(g.id)), trips: app.state().trips.map(t => ({ ...t, items: t.items.filter(i => !ids.has(i.id)) })) }, group: rows }), { label: 'sebelum_bersih' });
    }
    async function restoreBackup() {
      let stored; try { stored = await KippuStore.snaps('getAllKeys'); } catch (e) { return showToast('Cadangan tidak terbaca. Muat ulang.'); }
      const keys = [...new Set([...stored, ...Object.keys(localStorage)])].filter(k => k.startsWith(`${STORAGE_KEY}_`) && !k.startsWith(`${STORAGE_KEY}_grup_`)).sort((x, y) => (+y.split('_').pop() || 0) - (+x.split('_').pop() || 0));
      if (!keys.length) return showToast('Belum ada cadangan.');
      const chosen=await KippuRestore.choose(keys,STORAGE_KEY);
      if(!chosen)return;
      try {
        const raw=stored.includes(chosen)?await KippuStore.snaps('get',chosen):localStorage.getItem(chosen);
        await app.reviewBackup(JSON.parse(raw),true);
      } catch(e){showToast('Cadangan tidak valid. '+e.message,null,true)}
    }
    return { repairData, resetSimulation, resetDemoData, offerCleanup, restoreBackup };
  } };
})(window);
