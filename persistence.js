// Satu-satunya penulis data utama: antrean simpan, rollback, dan penggantian penuh.
(function (g) {
  g.KippuPersistence = { create(app) {
    const gate = KippuStore.createGate();
    let queue = Promise.resolve(), pending = 0, failed = false;
    function persist() {
      // Data belum terverifikasi: tidak ada yang ditulis, tanpa menandai kegagalan simpan
      if (!app.writable()) return queue.then(() => false);
      failed = false;
      const data = JSON.parse(JSON.stringify(app.get())), mine = gate.ticket();
      pending++;
      return queue = queue.then(async () => {
        try {
          return await gate.save(data, mine, async d => {
            if (!app.writable()) throw new Error('mode baca saja');
            app.check(d);
            await KippuStore.write(d);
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
    function commit(build, { force = false, label = 'sebelum_ganti' } = {}) {
      document.body.inert = true;
      return queue = queue.then(async () => {
        try {
          if (!app.writable(force)) throw new Error('mode baca saja');
          const next = build();
          app.check(next);
          await KippuStore.write(next, app.snapshot(label, force));
          gate.replace(app.normalize(next));
          failed = false;
          app.publish(app.normalize(next));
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
