// Tindakan Gear dari UI. Penyimpanan hanya lewat app.persist.
(function (g) {
  g.KippuGear = { create(app) {
    const { activeTrip, closeModals, persist, render, showToast } = app;
    let gearBusy = false;
    async function saveGear(e) {
      if (gearBusy) return e.preventDefault();
      e.preventDefault();
      const editId = document.getElementById('gear-edit-id').value;
      const brand = document.getElementById('gear-brand').value.trim().slice(0, 80);
      const weightSource = document.getElementById('gear-source').value;
      const data = {
        ...(weightSource && { weightSource }),
        name: document.getElementById('gear-name').value.trim(),
        weight: Number(document.getElementById('gear-weight').value),
        type: document.getElementById('gear-type').value,
        category: document.getElementById('gear-cat').value,
        ...(brand && { brand })
      };
      if (!data.name || !data.category || !Number.isInteger(data.weight) || data.weight < 1 || data.weight > 1e6) return showToast('Pilih kategori, isi nama, dan berat gram bulat (1–1.000.000).');
      const existing = app.state().gear.find(g => g.id === editId);
      if (!existing && app.state().gear.length >= 2000) return showToast('Locker penuh (2.000 gear).');
      let created = null;
      if (existing) {
        Object.assign(existing, data);
        if (!brand) delete existing.brand;
        if (!weightSource) delete existing.weightSource;
      } else {
        created = { id: 'g_' + Date.now(), ...data };
        app.state().gear.unshift(created);
      }
      // Checkbox "Sekaligus tambahkan ke trip aktif" hanya berlaku saat membuat gear baru
      const addTrip = document.getElementById('gear-add-trip-row');
      if (created && !addTrip.hidden && document.getElementById('gear-add-trip').checked) {
        const trip = activeTrip();
        if (trip && !trip.items.some(i => i.id === created.id)) trip.items.push({ id: created.id, qty: 1 });
      }
      gearBusy = true;
      const ok = await persist().finally(() => { gearBusy = false; });
      if (!ok) return; // formulir tetap terisi untuk dicoba lagi
      closeModals();
      render();
      showToast(existing ? 'Perubahan gear disimpan.' : 'Gear ditambahkan ke Locker.');
    }
    function deleteGear(gearId) {
      const at = app.state().gear.findIndex(g => g.id === gearId);
      if (at < 0) return;
      const [gear] = app.state().gear.splice(at, 1);
      const removed = app.state().trips.flatMap(t => {
        const i = t.items.findIndex(x => x.id === gearId);
        return i < 0 ? [] : [{ t, i, item: t.items.splice(i, 1)[0] }];
      });
      persist();
      render();
      showToast('Gear dihapus.', () => {
        app.state().gear.splice(at, 0, gear);
        removed.forEach(({ t, i, item }) => t.items.splice(i, 0, item));
      });
    }
    return { saveGear, deleteGear };
  } };
})(window);
