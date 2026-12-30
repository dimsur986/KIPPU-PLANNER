// Ekspor, impor, dan cadangan lokal. Penggantian data lewat app.commit.
(function (g) {
  g.KippuBackup = { create(app) {
    const MAX_BACKUP = 32e6;
    function backup(suffix, raw) {
      try {
        const key = `${app.key()}_${suffix}`;
        if (raw && !localStorage.getItem(key)) localStorage.setItem(key, raw);
        return true;
      } catch (e) { return false; }
    }
    function saveBlob(blob, filename) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    // Ekspor dibaca dari record yang sudah tersimpan, bukan dari state di memori.
    async function exportData() {
      if (!KippuStatus.allow()) return;
      try {
        await app.idle();
        if (app.failed()) throw new Error('perubahan terakhir belum tersimpan');
        const record = await KippuStore.peek();
        if (!record) throw new Error('data tersimpan tidak ditemukan');
        if (KippuStore.stale(record)) throw new Error('data diubah di tab lain, muat ulang dulu');
        const state = app.normalize(app.validate(record.state)), group = app.validateGroup(record.group || []);
        if (!KippuStatus.allow()) return;
        const blob = new Blob([JSON.stringify({ ...state, gear: document.getElementById('v3-photos')?.checked ? state.gear : state.gear.map(KippuV3.clean), group })], { type: 'application/json' });
        if (blob.size > MAX_BACKUP) return app.toast('Cadangan melebihi 32 MB dan tidak dibuat.');
        saveBlob(blob, 'kippu-planner-backup.json');
        g.KippuNudge?.exported();
      } catch (e) {
        app.toast(`Cadangan tidak dibuat: ${e.message}.`, null, true);
      }
    }
    async function importData(e) {
      await app.idle();
      const input = e.target, file = input.files[0];
      if (!file) return;
      if (!KippuStatus.allow()) { input.value = ''; return; }
      try {
        if (file.size > MAX_BACKUP) throw new Error('file lebih dari 32 MB');
        const data = JSON.parse(await file.text());
        app.validate(data);
        if (data.group) app.validateGroup(data.group);
        let { data: clean, removed } = app.cleanIncoming(data);
        // cadangan tanpa foto tidak menghapus foto yang sudah ada
        const photos = new Map(app.get().state.gear.map(x => [x.id, x.photo]));
        clean = { ...clean, gear: clean.gear.map(x => x.photo || !photos.get(x.id) ? x : { ...x, photo: photos.get(x.id) }) };
        let mode = '';
        if (clean.collectionId) {
          mode = await KippuRestore.ask(KippuRestore.conflicts(app.get().state, app.normalize(clean)));
          if (!mode) return;
        } else if (!confirm(`Ganti data dengan ${clean.gear.length} gear dan ${clean.trips.length} trip dari file?${removed ? ` ${removed} contoh Hop 25 lama tidak ikut.` : ''}`)) return;
        let refs = KippuIntegrity.dropRefs(data.group || app.get().group, new Set(data.gear.filter(x => !clean.gear.some(c => c.id === x.id)).map(x => x.id)));
        if (mode === 'copy') ({ data: clean, rows: refs } = KippuRestore.independent(clean, refs, KippuIntegrity.newId()));
        if (await app.commit(() => ({ state: app.normalize(clean), group: refs }))) { app.toast('Import berhasil.'); await app.afterImport(); }
      } catch (err) {
        console.error(err);
        app.toast(`Import ditolak. ${err.message}`);
      } finally {
        input.value = '';
      }
    }
    return { backup, saveBlob, exportData, importData };
  } };
})(window);
