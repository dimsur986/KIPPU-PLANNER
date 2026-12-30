const activeTrip = () => state.trips.find(t => t.id === state.activeTripId) || state.trips[0];
    const simulating = trip => !!trip && trip.items.some(i => excluded.has(exKey(trip, i.id)));
    const tripLines = (trip, all = false, byId = new Map(state.gear.map(g => [g.id, g]))) => trip.items.filter(i => all || !excluded.has(exKey(trip, i.id))).map(i => ({ g: byId.get(i.id), qty: i.qty, packed: i.packed, typeOverride: i.typeOverride })).filter(l => l.g)
      .map(l => ({ ...l, g: { ...l.g, type: l.typeOverride || l.g.type } }));
    const pct = (part, total) => total ? (part / total) * 100 : 0;

    function formatWeight(grams) {
      if (state.unit === 'imperial') {
        const oz = grams * 0.035274;
        return oz >= 16 ? `${(oz / 16).toFixed(2)} lb` : `${oz.toFixed(1)} oz`;
      }
      return grams >= 1000 ? `${(grams / 1000).toFixed(2)} kg` : `${grams} g`;
    }

    function showToast(msg, undo, now) {
      if (!now) { const g = appStore.ticket(); return void appStore.idle().then(() => { if (!appStore.failed() && g === appStore.ticket()) showToast(msg, undo, true); }); }
      const t = document.getElementById('toast');
      t.textContent = msg;
      if (undo) {
        const b = document.createElement('button');
        b.textContent = 'Urungkan';
        b.className = 'ml-3 font-bold text-ember underline';
        b.onclick = () => { b.onclick = null; t.classList.add('hidden'); const r = undo(); if (!r?.then) { persist(); render(); } };
        t.appendChild(b);
      }
      t.classList.remove('hidden');
      clearTimeout(showToast.timer);
      showToast.timer = setTimeout(() => t.classList.add('hidden'), undo ? 5000 : 2200);
    }

    function applyTheme() {
      document.documentElement.classList.toggle('dark', state.dark);
      document.getElementById('theme-icon').textContent = state.dark ? '☀' : '☾';
      document.getElementById('unit-toggle').textContent = state.unit === 'metric' ? 'g / kg' : 'oz / lb';
    }

    document.getElementById('theme-toggle').addEventListener('click', () => {
      if (!KippuStatus.allow()) return;
      state.dark = !state.dark;
      applyTheme();
      persist();
    });

    function switchTab(tab) {
      ['trips', 'pack', 'locker', 'profile'].forEach(id => {
        document.getElementById(`view-${id}`).classList.toggle('hidden', id !== tab);
      });
      document.querySelectorAll('.nav-btn').forEach(btn => {
        const active = btn.dataset.tab === tab;
        btn.classList.toggle('text-ember', active);
        btn.classList.toggle('text-slateMist', !active);
      });
      render();
    }

    