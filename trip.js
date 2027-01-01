// Tindakan Trip dari UI. Penyimpanan hanya lewat app.persist.
(function (g) {
  g.KippuTrip = { create(app) {
    const { TYPES, activeTrip, buzz, closeModals, exKey, excluded, gramsPerUnit, persist, progress, render, showToast, switchTab } = app;
    let tripBusy = false;
    async function saveTrip(e) {
      e.preventDefault();
      if (tripBusy) return;
      const form = e.target, done = async () => { tripBusy = true; return persist().finally(() => { tripBusy = false; }); };
      const existing = app.state().trips.find(t => t.id === document.getElementById('trip-edit-id').value);
      if (existing) {
        existing.name = document.getElementById('trip-name').value.trim() || existing.name;
        existing.meta = document.getElementById('trip-meta').value.trim() || 'Rencana';
        existing.mountain = document.getElementById('trip-mountain').value;
        if (!await done()) return;
        closeModals();
        render();
        return showToast('Tersimpan.');
      }
      if (app.state().trips.length >= 500 || !document.getElementById('trip-name').value.trim()) return showToast('Isi nama perjalanan. Batas penyimpanan 500 perjalanan.');
      const id = 't_' + Date.now();
      app.state().trips.unshift({
        id,
        name: document.getElementById('trip-name').value.trim(),
        meta: document.getElementById('trip-meta').value.trim() || 'Rencana',
        mountain: document.getElementById('trip-mountain').value,
        items: []
      });
      app.state().activeTripId = id;
      if (!await done()) return;
      form.reset();
      closeModals();
      switchTab('pack');
      issueTicket(document.getElementById('pk-summary'));
      showToast('Perjalanan dibuat.');
    }
    function duplicateTrip(id) {
      const at = app.state().trips.findIndex(t => t.id === id);
      if (at < 0 || app.state().trips.length >= 500) return;
      const src = app.state().trips[at], previous = app.state().activeTripId;
      const copy = { ...src, id: 't_' + Date.now(), name: src.name + ' (salinan)', doneAt: undefined, code: undefined, items: src.items.map(i => ({ ...i, packed: false, collected: false })) };
      app.state().trips.splice(at + 1, 0, copy);
      persist({copy:{from:id,to:copy.id}});
      render();
      showToast('Perjalanan disalin.', () => {
        app.state().trips = app.state().trips.filter(t => t !== copy);
        app.state().activeTripId = previous;
      });
    }
    function deleteTrip(id) {
      const at = app.state().trips.findIndex(t => t.id === id);
      if (at < 0) return;
      const previous = app.state().activeTripId;
      const [trip] = app.state().trips.splice(at, 1);
      if (previous === id) app.state().activeTripId = app.state().trips[0]?.id || '';
      const capture={};
      persist({capture});
      render();
      showToast('Perjalanan dihapus.', async () => {
        if(app.state().trips.some(t=>t.id===trip.id))return;
        app.state().trips.splice(at, 0, trip);
        app.state().activeTripId = previous;
        if(await persist({restore:capture.designs}))render();
      });
    }
    function setActiveTrip(id) {
      app.state().activeTripId = id;
      persist();
      render();
    }
    function toggleGearInTrip(gearId) {
      const trip = activeTrip();
      if (!trip) return showToast('Buat perjalanan dahulu.');
      if (trip.items.some(i => i.id === gearId)) return removeFromTrip(gearId);
      trip.items.push({ id: gearId, qty: 1 });
      persist();
      render();
    }
    function removeFromTrip(gearId) {
      const trip = activeTrip();
      if (!trip) return;
      const at = trip.items.findIndex(i => i.id === gearId);
      if (at < 0) return;
      const [item] = trip.items.splice(at, 1);
      excluded.delete(exKey(trip, gearId));
      persist();
      render();
      showToast('Barang dikeluarkan dari tas.', () => {
        if (!trip.items.some(i => i.id === gearId)) trip.items.splice(at, 0, item);
      });
    }
    function changeQty(gearId, delta) {
      const item = activeTrip()?.items.find(i => i.id === gearId);
      if (!item) return;
      if (item.qty + delta < 1) return removeFromTrip(gearId);
      item.qty = Math.min(99, item.qty + delta);
      if (delta > 0) item.packed = false;
      buzz(10);
      persist();
      render();
    }
    function togglePacked(gearId) {
      const trip = activeTrip(), item = trip?.items.find(i => i.id === gearId);
      if (!item) return;
      item.packed = !item.packed;
      item.collected = item.packed;
      paintStatus(item);
      if (item.packed && document.querySelector("#pack-items-list>.text-xs")) renderChecklist(trip);
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)buzz(10);
      persist();
      progress(trip);
    }
    function setType(gearId, type) {
      const item = activeTrip()?.items.find(i => i.id === gearId);
      if (!item || !TYPES.includes(type)) return;
      item.typeOverride = type === app.state().gear.find(g => g.id === gearId).type ? null : type;
      persist();
      render();
    }
    function setTarget(value) {
      const trip = activeTrip();
      if (!trip) return;
      const text = String(value).trim().replace(',', '.'), g = text === '' ? 0 : Math.round(Number(text) * gramsPerUnit());
      const input = document.getElementById('target-input'), bad = input.validity.badInput || !Number.isFinite(g) || Number(text) < 0 || g > 1e6;
      document.getElementById('target-error').textContent = bad ? 'Isi 0 sampai 1.000 kg (2.204 lb).' : '';
      if (bad) return;
      trip.targetBase = g;
      persist();
      render();
    }
    return { saveTrip, duplicateTrip, deleteTrip, setActiveTrip, toggleGearInTrip, removeFromTrip, changeQty, togglePacked, setType, setTarget };
  } };
})(window);
