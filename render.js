const getTripStats = (trip, all = false) => stats(tripLines(trip, all));

    function renderTrips() {
      const el = document.getElementById('trips-list');
      if (!state.trips.length) {
        el.innerHTML = '<p class="text-xs text-slateMist text-center p-6">Belum ada trip. Ketuk "+ Trip Baru".</p>';
        return;
      }
      el.innerHTML = state.trips.map(t => {
        const s = getTripStats(t, true);
        const isActive = t.id === state.activeTripId;
        return `
          <div onclick="setActiveTrip('${t.id}'); switchTab('pack')" class="cursor-pointer bg-white dark:bg-darkCard border ${isActive ? 'border-ember' : 'border-[#D5DDD8] dark:border-white/10'} rounded-xl p-4 space-y-2 transition hover:border-ember/60">
            <div class="flex items-start justify-between gap-2">
              <div>
                <h3 class="font-display font-bold text-base">${esc(t.name)}${isActive ? ' <span class="text-xs text-ember">● Aktif</span>' : ''}</h3>
                <p class="font-mono text-[10px] text-slateMist">${esc(t.meta)} • ${s.count} item</p>
              </div>
              <div class="text-right">
                <div class="font-mono font-semibold text-sm tabular-nums">${formatWeight(s.base)}</div>
                <div class="font-mono text-[10px] text-slateMist">BASE</div>
              </div>
            </div>
            <div class="w-full h-1.5 bg-paper dark:bg-darkBg rounded-full overflow-hidden flex">
              <div class="h-full bg-moss" style="width:${pct(s.base, s.skinOut)}%"></div>
              <div class="h-full bg-slateMist" style="width:${pct(s.worn, s.skinOut)}%"></div>
              <div class="h-full bg-amberSun" style="width:${pct(s.consumable, s.skinOut)}%"></div>
            </div>
            <div class="grid grid-cols-3 gap-2 text-xs" onclick="event.stopPropagation()">
              ${[['openTripModal', 'Edit'], ['duplicateTrip', 'Duplikat'], ['deleteTrip', 'Hapus']].map(([fn, label]) => `<button onclick="${fn}('${t.id}')" aria-label="${label} ${esc(t.name)}" class="min-h-[44px] rounded-lg border border-[#D5DDD8] dark:border-white/15">${label}</button>`).join('')}
            </div>
          </div>
        `;
      }).join('');
    }

    const excluded = new Set(); // simulasi "coba tanpa", tidak disimpan
    const exKey = (trip, id) => `${trip.id}:${id}`;
    const gramsPerUnit = () => state.unit === 'imperial' ? 453.592 : 1000;
    const buzz = pattern => navigator.vibrate?.(pattern);
    let lastBase = 0, lastLight = {}, frame;

    function animateBase(to) {
      const el = document.getElementById('stat-base-weight'), from = lastBase, start = performance.now();
      lastBase = to;
      cancelAnimationFrame(frame);
      el.textContent = formatWeight(to);
      if (from === to || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
      const tick = now => {
        const p = Math.min(1, Math.max(0, (now - start) / 350));
        el.textContent = formatWeight(Math.round(from + (to - from) * p));
        if (p < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }

    function renderExtras(trip, base, real, savedTotal = 0) {
      const target = trip?.targetBase || 0, input = document.getElementById('target-input');
      input.disabled = !trip;
      input.value = target ? +(target / gramsPerUnit()).toFixed(2) : '';
      document.getElementById('target-unit').textContent = state.unit === 'imperial' ? 'lb' : 'kg';
      const status = document.getElementById('target-status');
      const empty = !trip?.items.length;
      const bar = document.getElementById('target-bar');
      bar.classList.toggle('hidden', empty || !target);
      bar.value = target ? Math.min(100, base / target * 100) : 0;
      status.textContent = empty ? 'Trip masih kosong.' : !target ? 'Belum ada target.' : base <= target ? `✓ Target tercapai, sisa ${formatWeight(target - base)}` : `Lewat ${formatWeight(base - target)}`;
      status.className = `font-mono ${empty || !target ? 'text-slateMist' : base <= target ? 'text-mint' : 'text-ember'}`;

      const note = document.getElementById('preview-note');
      note.classList.toggle('hidden', !simulating(trip));
      note.innerHTML = `Simulasi: Base −${formatWeight(real - base)}, Total Pack −${formatWeight(savedTotal)}. <button onclick="applySimulation()" class="underline">Terapkan</button> <button onclick="shareActiveTrip()" class="underline">Bagikan simulasi</button> <button onclick="resetSimulation()" class="underline">Batalkan</button>`;

      const lines = trip ? tripLines(trip) : [];
      progress(trip);

      document.getElementById('top-heavy').innerHTML = lines.filter(l => l.g.type === 'base')
        .sort((a, b) => b.g.weight * b.qty - a.g.weight * a.qty).slice(0, 3)
        .map(({ g, qty }, i) => `<li class="flex justify-between gap-3"><span class="truncate">${i + 1}. ${esc(g.name)}</span><span class="font-mono shrink-0">${formatWeight(g.weight * qty)}</span></li>`).join('') || '<li class="text-slateMist">Belum ada barang base.</li>';
    }




    function applySimulation() { if (!KippuStatus.allow()) return;
      const trip = activeTrip(), before = trip.items;
      trip.items = before.filter(i => !excluded.has(exKey(trip, i.id)));
      resetSimulation();
      persist();
      showToast('Simulasi diterapkan.', () => { trip.items = before; });
    }


    function progress(trip) {
      const lines = trip ? tripLines(trip) : [], total = lines.reduce((n, l) => n + l.qty, 0), done = lines.reduce((n, l) => n + (l.packed ? l.qty : 0), 0);
      document.getElementById('pack-progress-text').textContent = total && done === total ? `Siap berangkat! ${done}/${total} ✓` : `${done}/${total} sudah masuk tas`;
      document.getElementById('pack-progress').style.width = `${pct(done, total)}%`;
    }

    function toggleExcluded(gearId) { if (!KippuStatus.allow()) return;
      const key = exKey(activeTrip(), gearId);
      if (!excluded.delete(key)) excluded.add(key);
      buzz(20);
      render();
    }

    let catFilter = null;
    const CAT_COLORS = ['#2F483E', '#D65A31', '#E09F3E', '#5C9B82', '#7E8C85', '#8A5A44', '#4A6D8C'];

    function filterCategory(i) {
      const name = renderDonut.names[i];
      catFilter = catFilter === name ? null : name;
      render();
    }

    function renderDonut(trip) {
      const el = document.getElementById('donut'), sums = new Map();
      (trip ? tripLines(trip) : []).filter(l => l.g.type === 'base' && !excluded.has(exKey(trip, l.g.id)))
        .forEach(({ g, qty }) => sums.set(g.category, (sums.get(g.category) || 0) + g.weight * qty));
      const rows = [...sums].filter(r => r[1] > 0).sort((a, b) => b[1] - a[1]);
      const total = rows.reduce((n, r) => n + r[1], 0);
      renderDonut.names = rows.map(r => r[0]);
      if (!sums.has(catFilter)) catFilter = null;
      if (!total) {
        el.innerHTML = '<p class="text-xs text-slateMist">Belum ada barang base.</p><button onclick="switchTab(\'locker\')" class="min-h-[44px] underline text-xs">Buka Locker</button>';
        return;
      }
      let offset = 0;
      const arcs = rows.map(([name, w], i) => {
        const p = w / total * 100, dim = catFilter && catFilter !== name;
        const arc = `<circle cx="21" cy="21" r="15.915" fill="none" stroke="${CAT_COLORS[i % CAT_COLORS.length]}" stroke-width="${catFilter === name ? 8 : 6}" opacity="${dim ? 0.3 : 1}" stroke-dasharray="${p} ${100 - p}" stroke-dashoffset="${25 - offset}" onclick="filterCategory(${i})" class="cursor-pointer"/>`;
        offset += p;
        return arc;
      }).join('');
      el.innerHTML = `<svg viewBox="0 0 42 42" class="w-44 mx-auto" aria-hidden="true">${arcs}<text x="21" y="22.5" text-anchor="middle" font-size="4.5" fill="currentColor" class="font-mono">${formatWeight(total)}</text></svg>
        <div class="mt-2 space-y-1">${rows.map(([name, w], i) => `<button onclick="filterCategory(${i})" aria-pressed="${catFilter === name}" class="w-full min-h-[44px] flex items-center gap-2 px-2 rounded-lg border text-xs ${catFilter === name ? 'border-ember font-bold' : 'border-transparent'}">
          <span class="w-3 h-3 rounded-full shrink-0" style="background:${CAT_COLORS[i % CAT_COLORS.length]}"></span>
          <span class="flex-1 text-left">${catFilter === name ? '✓ ' : ''}${esc(name)}</span><span class="font-mono">${formatWeight(w)} (${Math.round(w / total * 100)}%)</span></button>`).join('')}</div>`;
    }

    function renderPack() {
      const sel = document.getElementById('active-trip-select');
      sel.innerHTML = state.trips.map(t => `<option value="${t.id}" ${t.id === state.activeTripId ? 'selected' : ''}>${esc(t.name)}</option>`).join('');

      const trip = activeTrip();
      if (!trip) {
        ['stat-base-weight', 'stat-total-weight', 'stat-skin', 'legend-base', 'legend-worn', 'legend-consumable'].forEach(id => document.getElementById(id).textContent = formatWeight(0));
        ['bar-base', 'bar-worn', 'bar-consumable'].forEach(id => document.getElementById(id).style.width = '0%');
        document.getElementById('stat-ul-badge').classList.add('hidden');
        renderExtras(null, 0, 0);
        renderDonut(null);
        document.getElementById('pack-items-list').innerHTML = '<p class="text-xs text-slateMist text-center p-4">Belum ada trip. Buat trip di tab Trips.</p>';
        return;
      }
      const real = getTripStats(trip, true);
      const s = getTripStats(trip);

      animateBase(s.base);
      renderDonut(trip);
      renderExtras(trip, s.base, real.base, real.total - s.total);
      document.getElementById('stat-total-weight').textContent = formatWeight(s.total);
      document.getElementById('legend-base').textContent = formatWeight(s.base);
      document.getElementById('stat-skin').textContent = formatWeight(s.skinOut);
      document.getElementById('legend-worn').textContent = formatWeight(s.worn);
      document.getElementById('legend-consumable').textContent = formatWeight(s.consumable);

      const badge = document.getElementById('stat-ul-badge'), light = s.base > 0 && s.base <= 5000;
      badge.classList.toggle('hidden', !light);
      if (light && lastLight[trip.id] === false) {
        badge.classList.remove('stamp');
        void badge.offsetWidth;
        badge.classList.add('stamp');
        buzz(60);
      }
      lastLight[trip.id] = light;
      document.getElementById('bar-base').style.width = `${pct(s.base, s.skinOut)}%`;
      document.getElementById('bar-worn').style.width = `${pct(s.worn, s.skinOut)}%`;
      document.getElementById('bar-consumable').style.width = `${pct(s.consumable, s.skinOut)}%`;

      const list = document.getElementById('pack-items-list');
      if (trip.items.length === 0) {
        list.innerHTML = `<div class="border border-dashed border-[#D5DDD8] dark:border-white/15 rounded-xl p-6 text-center text-xs text-slateMist">Tasmu masih kosong (dan sangat ringan!). Tambah barang dari Locker atau scan QR KIPPU.</div>`;
        return;
      }

      const typeDot = { base: 'bg-moss', worn: 'bg-slateMist', consumable: 'bg-amberSun' };
      const step = 'w-9 h-9 flex items-center justify-center text-base active:bg-black/10 dark:active:bg-white/10';
      list.innerHTML = zoneSummary(trip) + tripLines(trip, true).filter(l => !catFilter || l.g.category === catFilter).map(({ g, qty, packed }) => {
          const off = excluded.has(exKey(trip, g.id));
          return `
          <div class="bg-white dark:bg-darkCard border border-[#D5DDD8] dark:border-white/10 rounded-xl px-3.5 py-2.5 space-y-2 ${off ? 'opacity-50' : ''}">
            <div class="flex items-start gap-2.5">
              <input type="checkbox" ${packed ? 'checked' : ''} onchange="togglePacked('${g.id}')" class="w-5 h-5 shrink-0 accent-mint" aria-label="Sudah dikemas" />
              <span class="w-2 h-2 mt-1.5 rounded-full ${typeDot[g.type]} shrink-0"></span>
              <div class="min-w-0 flex-1">
                <p class="text-sm font-medium truncate">${esc(g.name)}</p>
                <p class="font-mono text-[10px] text-slateMist uppercase tabular-nums">${esc(g.category)} • ${g.type} • ${formatWeight(g.weight)}/pcs</p>
              </div>
              <button onclick="removeFromTrip('${g.id}')" class="text-slateMist hover:text-ember text-lg leading-none px-1" title="Keluarkan dari trip">&times;</button>
            </div>
            ${packControls(trip, g.id)}
            <label class="flex items-center gap-2 text-xs">Dibawa sebagai
              <select onchange="setType('${g.id}', this.value)" class="min-h-[44px] rounded-lg border border-[#D5DDD8] dark:border-white/15 bg-white dark:bg-darkCard px-2">
                ${TYPES.map(t => `<option value="${t}" ${t === g.type ? 'selected' : ''}>${t}</option>`).join('')}
              </select>
            </label>
            <div class="flex items-center justify-between">
              <div class="flex items-center border border-[#D5DDD8] dark:border-white/15 rounded-lg overflow-hidden font-mono">
                <button onclick="changeQty('${g.id}', -1)" class="${step}" aria-label="Kurangi">−</button>
                <span class="w-8 text-center text-sm tabular-nums">${qty}</span>
                <button onclick="changeQty('${g.id}', 1)" class="${step}" aria-label="Tambah">+</button>
              </div>
              <button onclick="toggleExcluded('${g.id}')" class="font-mono text-[11px] underline text-slateMist">${off ? 'Pakai lagi' : 'Coba tanpa'}</button>
              <span class="font-mono text-sm tabular-nums font-medium">${formatWeight(g.weight * qty)}</span>
            </div>
          </div>`;
        }).join('');
    }

    function renderLocker() {
      const trip = state.trips.find(t => t.id === state.activeTripId);
      const list = document.getElementById('locker-list');
      const q = document.getElementById('locker-search').value.trim().toLowerCase();
      const sel = document.getElementById('locker-filter'), f = sel.value;
      sel.innerHTML = '<option value="">Semua gear</option>' + [...TYPES.map(t => ['t:' + t, t]), ...[...new Set(state.gear.map(g => g.category))].map(c => ['c:' + c, c])].map(([v, n]) => `<option value="${esc(v)}">${esc(n)}</option>`).join('');
      sel.value = f; if (sel.selectedIndex < 0) sel.value = '';
      const k = sel.value;
      list.innerHTML = state.gear.filter(g => `${g.name} ${g.category}`.toLowerCase().includes(q) && (!k || k === 't:' + g.type || k === 'c:' + g.category)).map(g => {
        const inTrip = trip && trip.items.some(i => i.id === g.id);
        return `
          <div class="bg-white dark:bg-darkCard border border-[#D5DDD8] dark:border-white/10 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div class="min-w-0">
              <p class="text-sm font-medium truncate">${esc(g.name)}</p>
              <p class="font-mono text-[10px] text-slateMist uppercase tabular-nums">${esc(g.category)} • ${formatWeight(g.weight)} • ${g.type}</p>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <button onclick="toggleGearInTrip('${g.id}')" class="font-mono text-[11px] px-2.5 py-1 rounded-lg border ${inTrip ? 'border-mint text-mint bg-mint/10' : 'border-ember text-ember'}">
                ${inTrip ? '✓ Di Trip' : '+ Trip'}
              </button>
              <button onclick="openGearModal('${g.id}')" class="w-8 h-8 text-slateMist hover:text-ember" title="Edit" aria-label="Edit gear">✎</button>
              <button onclick="deleteGear('${g.id}')" class="text-slateMist hover:text-ember text-sm px-1" title="Hapus">&times;</button>
            </div>
          </div>
        `;
      }).join('');
    }

    function render() {
      applyTheme();
      renderTrips();
      renderPack();
      renderLocker();
      window.KippuV3?.render();
    }






    