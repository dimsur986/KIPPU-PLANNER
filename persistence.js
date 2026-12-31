// Satu-satunya penulis data utama: antrean simpan, rollback, dan penggantian penuh.
(function (g) {
  g.KippuPersistence = { create(app) {
    const gate = KippuStore.createGate();
    let queue = Promise.resolve(), pending = 0, failed = false;
    function persist(studioOps={}) {
      // Data belum terverifikasi: tidak ada yang ditulis, tanpa menandai kegagalan simpan
      if (!app.writable()) return queue.then(() => false);
      failed = false;
      const data = JSON.parse(JSON.stringify(app.prepare(app.get()))), mine = gate.ticket();
      pending++;
      return queue = queue.then(async () => {
        try {
          return await gate.save(data, mine, async d => {
            if (!app.writable()) throw new Error('mode baca saja');
            app.check(d);
            await KippuStore.studioIdle();
            await KippuStore.write(d,null,studioOps);
          });
        } catch (e) {
          failed = true;
          app.toast(`Belum tersimpan: ${e.message}. Unduh lewat Profile > Export.`, null, true);
          const old = gate.rollback();
          if (old) { failed = false; app.restore(old); }
          return false;
        } finally { pending--; }
      });
    }
    // Ganti seluruh data: validasi, cadangkan, tulis, baru terbitkan
    function commit(build, { force = false, label = 'sebelum_ganti', studioOps = {} } = {}) {
      document.body.inert = true;
      return queue = queue.then(async () => {
        try {
          if (!app.writable(force)) throw new Error('mode baca saja');
          const candidate = build();
          app.check(candidate);
          const next = app.normalize(candidate);
          app.check(next);
          await KippuStore.studioIdle();
          await KippuStore.write(next, app.snapshot(label, force), {...studioOps,force});
          gate.replace(next);
          failed = false;
          app.publish(next);
          return true;
        } catch (e) {
          app.toast(`Dibatalkan, data lama tetap dipakai: ${e.message}.`, null, true);
          return false;
        } finally { document.body.inert = false; }
      });
    }
    return {
      persist, commit, mark: gate.mark, ticket: gate.ticket,
      idle: () => queue, failed: () => failed, unsaved: () => pending > 0 || failed
    };
  } };
})(window);
