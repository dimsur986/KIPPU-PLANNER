let state;
document.getElementById('build-version').textContent = 'KIPPU Planner ' + document.querySelector('meta[name="app-version"]').content;

    let group = [];
    const appStore = KippuPersistence.create({
      get: () => ({ state, group }),
      prepare: d => { assignTripCodes(d.state.trips); return d; },
      writable: force => KippuStatus.is('READY') || (!!force && KippuStatus.is('READ_ONLY')),
      check: d => { validate(d.state); validateGroup(d.group); },
      normalize: d => ({ state: normalizeState(d.state), group: d.group }),
      snapshot: (label, force) => ({ key: `${STORAGE_KEY}_${label}_${Date.now()}`, raw: JSON.stringify(force ? { ...rawData.state, group: rawData.group } : { ...state, group }) }),
      restore: old => { window.KippuExport?.close(); state = normalizeState(old.state); group = old.group; document.querySelectorAll('dialog[open]').forEach(x => x.close()); render(); },
      publish: next => { window.KippuExport?.close(); state = next.state; group = next.group; KippuStatus.set('READY'); render(); },
      toast: (...a) => showToast(...a)
    });
    const { persist, commit } = appStore;
    const { backup, saveBlob, exportData, exportTrips, importData, review: reviewBackup } = KippuBackup.create({
      key: () => STORAGE_KEY, get: () => ({ state, group }),
      idle: appStore.idle, failed: appStore.failed, commit, normalize: s => normalizeState(s), validate, validateGroup, cleanIncoming,
      toast: (...a) => showToast(...a), afterImport: () => offerCleanup()
    });
    // Wadah kosong sampai data terbaca; bukan koleksi pengguna dan tidak pernah disimpan
    state = normalizeState({});
    addEventListener('beforeunload', e => { if (appStore.unsaved()) e.preventDefault(); });

    let rawData = null;
    // Penggantian data: susun calon, validasi, cadangkan, tulis, baru tampilkan



    // Data sudah ada di IndexedDB
    async function adoptRecord(record) {
      rawData = { state: record.state, group: record.group || [] };
      let problem = '';
      try { validate(rawData.state); validateGroup(rawData.group); } catch (e) { problem = e.message; }
      state = normalizeState(rawData.state);
      group = rawData.group;
      // Jangan membuka akses tulis sebelum migrasi dan snapshot berhasil bersama.
      if (!problem && Number(record.state.schemaVersion || 1) < 3) {
        const previous = JSON.stringify({ ...record.state, group });
        try {
          validate(state);
          await KippuStore.write({ state, group }, {key: STORAGE_KEY+'_pra_v3_'+Date.now(),raw:previous});
        } catch (error) {
          const latest = await KippuStore.read();
          if (latest?.state?.schemaVersion === 3 && latest.rev !== record.rev) return adoptRecord(latest);
          throw error;
        }
      }
      appStore.mark({ state, group });
      KippuStatus.set(problem ? 'READ_ONLY' : 'READY', problem);
    }

    // IndexedDB terbaca dan kosong: migrasi localStorage lama atau instalasi baru.
    // Sumber localStorage tidak pernah dihapus.
    async function migrateOrInstall() {
      const text = localStorage.getItem(STORAGE_KEY), groupText = localStorage.getItem('kippu_group_v1');
      let saved = null, rows = [], problem = '';
      try {
        if (text) saved = JSON.parse(text);
        if (text && (!saved || typeof saved !== 'object')) throw new Error('bukan objek');
      } catch (e) {
        backup(`rusak_${Date.now()}`, text);
        rawData = { state: text, group: groupText };
        throw new Error('data lama di perangkat tidak terbaca');
      }
      try { rows = validateGroup(JSON.parse(groupText || '[]')); } catch (e) { problem = e.message; }
      if (text || groupText) rawData = { state: saved, group: problem ? groupText : rows };
      if (saved) {
        if (saved.schemaVersion > 3) problem = 'versi data lebih baru';
        else if (!(saved.schemaVersion >= 2) && !backup('backup_v1', text)) problem = 'cadangan data lama gagal dibuat';
        try { validate(saved); } catch (e) { backup(`rusak_${Date.now()}`, text); problem = e.message; }
      }
      state = normalizeState(saved || DEFAULT_STATE);
      group = rows;
      if (problem) return KippuStatus.set('READ_ONLY', problem);
      try {
        await KippuStore.write({ state, group });
      } catch (e) {
        const record = await KippuStore.read(); // tab lain mungkin sudah lebih dulu menulis
        if (record) return adoptRecord(record);
        throw e;
      }
      const back = await KippuStore.read();
      if (JSON.stringify(back.state) !== JSON.stringify(state)) throw new Error('hasil migrasi tidak sama');
      appStore.mark({ state, group });
      KippuStatus.set('READY');
    }

    let booting = null, announced = false;
    const boot = () => booting ||= loadCollection().finally(() => { booting = null; });

    function retryBoot() {
      // Saat terblokir, permintaan buka masih antre: jangan mulai boot kedua
      if (booting) return KippuStatus.note('Masih tertahan oleh tab lain. Pembaruan lanjut otomatis setelah tab itu ditutup.');
      return boot();
    }

    async function loadCollection() {
      KippuStatus.set('INITIALIZING');
      try {
        await KippuStore.open(
          () => { KippuStatus.set('BLOCKED'); document.documentElement.dataset.ready = '1'; },
          () => (rawData = null, KippuStatus.set('ERROR', 'Penyimpanan diperbarui atau ditutup oleh tab lain. Muat ulang aplikasi.'))
        );
        KippuStatus.set('INITIALIZING');
        const record = await KippuStore.read();
        if (record) await adoptRecord(record);
        else await migrateOrInstall();
      } catch (e) {
        KippuStatus.set('ERROR', `Penyebab: ${e?.message || 'tidak diketahui'}.`);
      }
      render();
      if (KippuStatus.is('READY')) await offerCleanup();
      document.documentElement.dataset.ready = '1';
      if (KippuStatus.is('READY') && !announced) {
        announced = true;
        dispatchEvent(new Event('kippu-ready'));
      }
    }

    // Init
    const { saveGear, deleteGear } = KippuStatus.guardAll(KippuGear.create({ state: () => state, activeTrip, closeModals, persist, render, showToast }));
    const { saveTrip, duplicateTrip, deleteTrip, setActiveTrip, toggleGearInTrip, removeFromTrip, changeQty, togglePacked, setType, setTarget } = KippuStatus.guardAll(KippuTrip.create({ state: () => state, TYPES, activeTrip, buzz, closeModals, exKey, excluded, gramsPerUnit, persist, progress, render, showToast, switchTab }));
    const { groupRaw, setGroupRaw, KippuSyncGroup } = KippuStatus.guardAll(KippuGroup.create({ state: () => state, group: () => group, setGroup: v => { group = v; }, activeTrip, persist, showToast, syncGroup, tripLines, validateGroup }));
    const { repairData, offerCleanup, ...maintenance } = KippuMaintenance.create({ reviewBackup, state: () => state, group: () => group, rawData: () => rawData, readOnly: () => readOnly, DEFAULT_STATE, STORAGE_KEY, activeTrip, appStore, cleanIncoming, commit, excluded, isLegacyRow, isLegacySample, normalizeState, render, repair, saveBlob, showToast, validate, validateGroup });
    const { resetSimulation, resetDemoData, restoreBackup } = KippuStatus.guardAll(maintenance);
    KippuStatus.configure({
      toast: (...a) => showToast(...a),
      rawData: () => rawData,
      repair: () => repairData(),
      retry: retryBoot,
      downloadRaw: () => saveBlob(new Blob([JSON.stringify(rawData)], { type: 'application/json' }), 'kippu-data-mentah.json'),
      changed: status => { ready = status === "READY"; readOnly = !ready; if (ready) rawData = null; },
      closeAll: () => { closeModals(); document.querySelectorAll('dialog[open]').forEach(d => d.close()); }
    });
    // Ditunda sampai seluruh skrip (dialog, tautan, menu) termuat
    addEventListener('DOMContentLoaded', boot, { once: true });
