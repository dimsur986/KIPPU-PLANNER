const activeTrip = () => state.trips.find(t => t.id === state.activeTripId) || state.trips[0];
    const simulating = trip => !!trip && trip.items.some(i => i.ghosted);
    const tripLines = (trip, all = false, byId = new Map(state.gear.map(g => [g.id, g]))) => trip.items.filter(i => all || !i.ghosted).map(i => ({ g: byId.get(i.id), qty: i.qty, packed: i.packed, typeOverride: i.typeOverride })).filter(l => l.g)
      .map(l => ({ ...l, g: { ...l.g, type: l.typeOverride || l.g.type } }));
    const words=(id,en)=>state.lang==='en'?en:id;
    const loadName=(type,long=false)=>words(
      {base:long?'Berat dasar':'Dasar',worn:'Dipakai',consumable:long?'Habis pakai':'Bekal'}[type],
      {base:'Base',worn:'Worn',consumable:long?'Consumable':'Cons'}[type]
    )||type;
    const categoryName=name=>state.lang==='en'?name:({
      Packs:'Ransel',Shelters:'Tenda',Shelter:'Tenda',Sleep:'Perlengkapan tidur',Apparel:'Pakaian',
      'Kitchen & Water':'Dapur & air',Kitchen:'Dapur',Essentials:'Perlengkapan utama'
    })[name]||name;
    const pct = (part, total) => total ? (part / total) * 100 : 0;

    function formatWeight(grams) {
      // Jangan bulatkan 4.999 g atau 5.001 g menjadi 5 kg.
      if (state.unit !== 'imperial' && grams !== KippuShare.limit && Math.abs(grams-KippuShare.limit)<10)
        return (grams/1000).toFixed(3).replace('.',',')+' kg';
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
      document.querySelector('meta[name="theme-color"]').content = { light: '#F3F4F1', dark: '#121514', red: '#110707' }[mode];
      const sun='<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>';
      const moon='<path d="M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z"/>';
      document.getElementById('theme-icon').innerHTML='<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+(mode==='light'?moon:sun)+'</svg>';
      const themeName={light:'Terang',dark:'Gelap',red:'Merah'}[mode];
      document.getElementById('theme-toggle').setAttribute('aria-label','Tema '+themeName+'. Ketuk untuk tema '+(mode==='light'?'gelap':'terang')+'. Tahan untuk mode merah.');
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
      button.setAttribute('aria-label', 'Ganti tema. Tahan untuk cahaya merah.');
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
      row.innerHTML = 'Tema<select id="theme-select" class="rounded-lg border border-[#D5DDD8] bg-white px-2 text-xs"><option value="light">Terang</option><option value="dark">Gelap</option><option value="red">Merah tenda</option></select>';
      row.lastElementChild.onchange = e => setTheme(e.target.value);
      document.getElementById('unit-toggle').closest('[class*="divide-y"]').append(row);
    })();

    function switchTab(tab) {
      ['trips', 'pack', 'locker', 'profile'].forEach(id => {
        document.getElementById(`view-${id}`).classList.toggle('hidden', id !== tab);
      });
      document.querySelectorAll('.nav-btn').forEach(btn => {
        const active = btn.dataset.tab === tab;
        if(active) btn.setAttribute('aria-current','page'); else btn.removeAttribute('aria-current');
        btn.classList.toggle('text-ember', active);
        btn.classList.toggle('text-slateMist', !active);
      });
      window.scrollTo(0,0);
      render();
      const section=document.getElementById('view-'+tab);
      section.tabIndex=-1;
      section.focus({preventScroll:true});
    }

    