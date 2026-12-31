const getTripStats = (trip, all = false) => stats(tripLines(trip, all));

    // "Coba tanpa" tersimpan sebagai item.ghosted; antarmukanya tetap seperti Set
    const ghostItem = key => {
      const [tripId, gearId] = key.split(':');
      return state.trips.find(t => t.id === tripId)?.items.find(i => i.id === gearId);
    };
    const excluded = {
      has: key => !!ghostItem(key)?.ghosted,
      add: key => { const item = ghostItem(key); if (item) item.ghosted = true; },
      delete: key => { const item = ghostItem(key); if (!item?.ghosted) return false; delete item.ghosted; return true; },
      *[Symbol.iterator]() { for (const t of state.trips) for (const i of t.items) if (i.ghosted) yield `${t.id}:${i.id}`; },
    };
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
        const p = Math.min(1, Math.max(0, (now - start) / 250));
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
      const note = document.getElementById('preview-note');
      note.classList.toggle('hidden', !simulating(trip));
      note.innerHTML = `Simulasi: Base −${formatWeight(real - base)}, Total Pack −${formatWeight(savedTotal)}. <button onclick="applySimulation()" class="underline">Terapkan</button> <button onclick="shareActiveTrip()" class="underline">Bagikan simulasi</button> <button onclick="resetSimulation()" class="underline">Batalkan</button>`;

      const lines = trip ? tripLines(trip) : [];
      progress(trip);

      document.getElementById('top-heavy').innerHTML = lines.filter(l => l.g.type === 'base')
        .sort((a, b) => b.g.weight * b.qty - a.g.weight * a.qty).slice(0, 3)
        .map(({ g, qty }, i) => `<li><button type="button" data-goto="${g.id}"><span class="truncate">${i + 1}. ${esc(g.name)}</span><span class="font-mono shrink-0">${formatWeight(g.weight * qty)}</span></button></li>`).join('') || '<li class="text-slateMist">Belum ada barang base.</li>';
    }




    function applySimulation() { if (!KippuStatus.allow()) return;
      const trip = activeTrip();
      if (!trip) return;
      const before = trip.items;
      trip.items = before.filter(i => !excluded.has(exKey(trip, i.id)));
      persist();
      render();
      showToast('Simulasi diterapkan.', () => { trip.items = before; });
    }


    function progress(trip) {
      const lines = trip ? tripLines(trip) : [], total = lines.reduce((n, l) => n + l.qty, 0), done = lines.reduce((n, l) => n + (l.packed ? l.qty : 0), 0);
      document.getElementById('pack-progress-text').textContent = total && done === total ? `Siap berangkat! ${done}/${total} ✓` : `${done}/${total} sudah masuk tas`;
      document.getElementById('pack-progress').style.width = `${pct(done, total)}%`;
      window.KippuPack?.hud();
      packReady();
    }

    function toggleExcluded(gearId) { if (!KippuStatus.allow()) return;
      const key = exKey(activeTrip(), gearId);
      if (!excluded.delete(key)) excluded.add(key);
      persist();
      render();
    }

    let catFilter = null;
    const CAT_COLORS = ['#2F483E', '#D65A31', '#E09F3E', '#5C9B82', '#7E8C85', '#8A5A44', '#4A6D8C'];

    function filterCategory(i) {
      const name = renderDonut.names[i];
      catFilter = catFilter === name ? null : name;
      render();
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

      document.getElementById('bar-base').style.width = `${pct(s.base, s.skinOut)}%`;
      document.getElementById('bar-worn').style.width = `${pct(s.worn, s.skinOut)}%`;
      document.getElementById('bar-consumable').style.width = `${pct(s.consumable, s.skinOut)}%`;

      const list = document.getElementById('pack-items-list');
      if (trip.items.length === 0) {
        list.innerHTML = `<div class="border border-dashed border-[#D5DDD8] dark:border-white/15 rounded-xl p-6 text-center text-xs text-slateMist">Tasmu masih kosong (dan sangat ringan!). Tambah barang dari Locker atau scan QR KIPPU.</div>`;
        return;
      }

      renderChecklist(trip);
    }

    // Chip tipe beban di Locker: Semua / Base / Worn / Cons. Nilai disinkronkan
    // ke #locker-filter (hidden) agar fitur lama (Cetak Label Tag, v3.js) tetap jalan.
    let lockerSortDesc = true;
    const LOCKER_CHIPS = [['', 'Semua'], ...TYPES.map(t => ['t:' + t, t === 'consumable' ? 'Cons' : t[0].toUpperCase() + t.slice(1)])];

    function setLockerFilter(v) {
      document.getElementById('locker-filter').value = v;
      renderLocker();
    }

    function toggleLockerSort() {
      lockerSortDesc = !lockerSortDesc;
      renderLocker();
    }

    function renderLocker() {
      const trip = state.trips.find(t => t.id === state.activeTripId);
      const list = document.getElementById('locker-list');
      const q = document.getElementById('locker-search').value.trim().toLowerCase();
      const sel = document.getElementById('locker-filter'), f = sel.value;
      sel.innerHTML = '<option value="">Semua gear</option>' + [...TYPES.map(t => ['t:' + t, t]), ...[...new Set(state.gear.map(g => g.category))].map(c => ['c:' + c, c])].map(([v, n]) => `<option value="${esc(v)}">${esc(n)}</option>`).join('');
      sel.value = f; if (sel.selectedIndex < 0) sel.value = '';
      const k = sel.value;

      const pill = document.getElementById('locker-active-trip');
      pill.hidden = !trip;
      if (trip) pill.textContent = `Trip aktif: ${trip.name}${trip.code ? ` (${trip.code})` : ''}`;

      const chips = document.getElementById('locker-chips');
      chips.innerHTML = LOCKER_CHIPS.map(([v, n]) => `<button type="button" class="lk-chip" aria-pressed="${k === v}" onclick="setLockerFilter('${v}')">${esc(n)}</button>`).join('');

      const sortBtn = document.getElementById('locker-sort');
      sortBtn.textContent = lockerSortDesc ? '↓ Terberat' : '↑ Teringan';
      sortBtn.setAttribute('aria-label', lockerSortDesc ? 'Diurutkan dari terberat, ketuk untuk membalik' : 'Diurutkan dari teringan, ketuk untuk membalik');

      const maxWeight = Math.max(1, ...state.gear.map(g => g.weight || 0));
      const typeVar = t => t === 'consumable' ? '--cons' : t === 'worn' ? '--worn' : '--base';

      list.innerHTML = state.gear
        .filter(g => `${g.name} ${g.category} ${g.brand || ''}`.toLowerCase().includes(q) && (!k || k === 't:' + g.type || k === 'c:' + g.category))
        .sort((a, b) => lockerSortDesc ? b.weight - a.weight : a.weight - b.weight)
        .map(g => {
        const inTrip = trip && trip.items.some(i => i.id === g.id);
        const barPct = Math.max(2, Math.round((g.weight / maxWeight) * 100));
        return `
          <div class="lk-row bg-white dark:bg-darkCard border border-[#D5DDD8] dark:border-white/10 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div class="lk-bar" style="width:${barPct}%;background:var(${typeVar(g.type)})"></div>
            <div class="min-w-0">
              <p class="text-sm font-medium truncate">${esc(g.name)}</p>
              <p class="font-mono text-[10px] text-slateMist uppercase tabular-nums">${esc(g.category)}${g.brand ? ` • ${esc(g.brand)}` : ''} • ${formatWeight(g.weight)} • ${g.type}</p>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <button onclick="toggleGearInTrip('${g.id}')" class="font-mono text-[11px] px-2.5 py-1 rounded-lg border ${inTrip ? 'border-mint text-mint bg-mint/10' : 'border-ember text-ember'}">
                ${inTrip ? '✓ Di Trip' : '+ Trip'}
              </button>
              <button onclick="openGearModal('${g.id}')" class="w-8 h-8 text-slateMist hover:text-ember" title="Edit" aria-label="Edit gear">✎</button>
            </div>
          </div>
        `;
      }).join('');
    }

    function render() {
      window.KippuExport?.invalidate();
      applyTheme();
      renderTrips();
      renderPack();
      renderLocker();
      renderSummary();
      window.KippuV3?.render();
    }






    