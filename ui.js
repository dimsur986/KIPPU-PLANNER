const activeTrip = () => state.trips.find(t => t.id === state.activeTripId) || state.trips[0];
    const simulating = trip => !!trip && trip.items.some(i => excluded.has(exKey(trip, i.id)));
    const tripLines = (trip, all = false, byId = new Map(state.gear.map(g => [g.id, g]))) => trip.items.filter(i => all || !excluded.has(exKey(trip, i.id))).map(i => ({ g: byId.get(i.id), qty: i.qty, packed: i.packed, typeOverride: i.typeOverride })).filter(l => l.g)
      .map(l => ({ ...l, g: { ...l.g, type: l.typeOverride || l.g.type } }));
    const pct = (part, total) => total ? (part / total) * 100 : 0;

    function formatWeight(grams) {
      if (state.unit === 'imperial') {
        const oz = grams * 0.035274;
        return oz >= 16 ? `${(oz / 16).toFixed(2).replace('.', ',')} lb` : `${oz.toFixed(1).replace('.', ',')} oz`;
      }
      return grams >= 1000 ? `${(grams / 1000).toFixed(2).replace('.', ',')} kg` : `${grams} g`;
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
      showToast.timer = setTimeout(() => t.classList.add('hidden'), undo ? 4000 : 2200);
    }

    const themeMode = () => state.night ? 'red' : state.dark ? 'dark' : 'light';

    function applyTheme() {
      const mode = themeMode(), root = document.documentElement;
      root.classList.toggle('dark', mode !== 'light');
      root.classList.toggle('night', mode === 'red');
      document.querySelector('meta[name="theme-color"]').content = { light: '#F5F5F2', dark: '#1E2321', red: '#110707' }[mode];
      document.getElementById('theme-icon').textContent = mode === 'light' ? '☾' : '☀';
      document.getElementById('unit-toggle').textContent = state.unit === 'metric' ? 'g / kg' : 'oz / lb';
      const select = document.getElementById('theme-select');
      if (select) select.value = mode;
    }

    function setTheme(mode) {
      if (!KippuStatus.allow()) return applyTheme();
      state.night = mode === 'red';
      if (mode !== 'red') state.dark = mode === 'dark';
      navigator.vibrate?.(10);
      applyTheme();
      persist();
    }

    // Ketuk: Terang/Gelap. Tahan 600 ms: Red-Light (mode tenda).
    (() => {
      const button = document.getElementById('theme-toggle');
      let timer, held = false;
      const cancel = () => clearTimeout(timer);
      button.setAttribute('aria-label', 'Ganti tema. Tahan untuk Red-Light.');
      button.addEventListener('pointerdown', () => {
        held = false;
        cancel();
        timer = setTimeout(() => { held = true; setTheme('red'); }, 600);
      });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(name => button.addEventListener(name, cancel));
      button.addEventListener('contextmenu', e => e.preventDefault());
      button.addEventListener('click', e => {
        if (held && e.detail) { held = false; return; }
        setTheme(themeMode() === 'light' ? 'dark' : 'light');
      });
    })();

    // Baris pilihan tema di Profile
    (() => {
      const row = document.createElement('label');
      row.className = 'p-4 flex items-center justify-between gap-3 text-sm font-medium';
      row.innerHTML = 'Tema & Cahaya Malam<select id="theme-select" class="rounded-lg border border-[#D5DDD8] bg-white px-2 text-xs"><option value="light">Terang</option><option value="dark">Gelap</option><option value="red">Red-Light tenda</option></select>';
      row.lastElementChild.onchange = e => setTheme(e.target.value);
      document.getElementById('unit-toggle').closest('[class*="divide-y"]').append(row);
    })();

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

    