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
      note.innerHTML = `Simulasi · Dasar −${formatWeight(real - base)}, Berat tas −${formatWeight(savedTotal)}. <button onclick="applySimulation()" class="underline">Terapkan</button> <button onclick="shareActiveTrip()" class="underline">Bagikan simulasi</button> <button onclick="resetSimulation()" class="underline">Batalkan</button>`;

      const lines = trip ? tripLines(trip) : [];
      progress(trip);

      document.getElementById('top-heavy').innerHTML = lines.filter(l => l.g.type === 'base')
        .sort((a, b) => b.g.weight * b.qty - a.g.weight * a.qty).slice(0, 3)
        .map(({ g, qty }, i) => `<li><button type="button" data-goto="${g.id}"><span class="truncate">${i + 1}. ${esc(g.name)}</span><span class="font-mono shrink-0">${formatWeight(g.weight * qty)}</span></button></li>`).join('') || '<li class="text-slateMist">Belum ada barang dengan berat dasar.</li>';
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
      const info=packingState(trip), {total,done,ready}=info, en=state.lang==='en';
      const count=`${done}/${total}`;
      document.getElementById('pack-progress-text').textContent=ready
        ? count
        : `${count} ${en?'packed':'di tas'}`;
      document.getElementById('pack-progress').style.width = `${pct(done, total)}%`;
      window.KippuPack?.hud();
      packReady(info);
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
      document.getElementById('pk-studio').disabled=!trip;
      document.getElementById('pk-print').disabled=!trip;
      document.getElementById('pk-print').title=words('Cetak perjalanan','Print trip');
      document.getElementById('pk-print').setAttribute('aria-label',document.getElementById('pk-print').title);
      const reset=document.getElementById('clear-filter');
      reset.hidden=true;
      if (!trip) {
        ['stat-base-weight', 'stat-total-weight', 'stat-skin', 'legend-base', 'legend-worn', 'legend-consumable'].forEach(id => document.getElementById(id).textContent = formatWeight(0));
        ['bar-base', 'bar-worn', 'bar-consumable'].forEach(id => document.getElementById(id).style.width = '0%');
        document.getElementById('stat-ul-badge').classList.add('hidden');
        renderExtras(null, 0, 0);
        renderDonut(null);
        document.getElementById('pack-items-list').innerHTML = '<p class="text-xs text-slateMist text-center p-4">Buat perjalanan untuk mulai berkemas.</p>';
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
        list.innerHTML = `<div class="border border-dashed border-[#D5DDD8] dark:border-white/15 rounded-xl p-6 text-center text-xs text-slateMist">${words('Tas masih kosong.','Your pack is empty.')}<button type="button" class="start-packing" onclick="switchTab('locker')">${words('Pilih barang dari Loker','Choose from Locker')}</button></div>`;
        return;
      }

      reset.hidden=!catFilter;
      reset.textContent=categoryName(catFilter)+' ×';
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
      const restoreFocus=window.KippuAccess?.bookmark();
      const trip = state.trips.find(t => t.id === state.activeTripId);
      const list = document.getElementById('locker-list');
      const q = document.getElementById('locker-search').value.trim().toLowerCase();
      const sel = document.getElementById('locker-filter'), f = sel.value;
      sel.innerHTML = '<option value="">Semua barang</option>' + [...TYPES.map(t => ['t:' + t, t]), ...[...new Set(state.gear.map(g => g.category))].map(c => ['c:' + c, c])].map(([v, n]) => `<option value="${esc(v)}">${esc(n)}</option>`).join('');
      sel.value = f; if (sel.selectedIndex < 0) sel.value = '';
      const k = sel.value;

      const pill = document.getElementById('locker-active-trip');
      pill.hidden = !trip;
      if (trip) pill.textContent = `${words('Isi tas','Pack')} · ${trip.name}`;

      const chips = document.getElementById('locker-chips');
      chips.innerHTML = LOCKER_CHIPS.map(([v, n]) => `<button type="button" class="lk-chip" data-filter="${esc(v)}" aria-pressed="${k === v}" onclick="setLockerFilter('${v}')">${v?loadName(v.slice(2)):words('Semua','All')}</button>`).join('');

      const sortBtn = document.getElementById('locker-sort');
      sortBtn.textContent = lockerSortDesc ? '↓ Terberat' : '↑ Teringan';
      sortBtn.setAttribute('aria-label', lockerSortDesc ? 'Diurutkan dari terberat, ketuk untuk membalik' : 'Diurutkan dari teringan, ketuk untuk membalik');

      const chosen=new Set(trip?.items.map(i=>i.id));


      list.innerHTML = state.gear
        .filter(g => `${g.name} ${g.category} ${categoryName(g.category)} ${g.brand || ''}`.toLowerCase().includes(q) && (!k || k === 't:' + g.type || k === 'c:' + g.category))
        .sort((a, b) => lockerSortDesc ? b.weight - a.weight : a.weight - b.weight)
        .map(g => {
        const inTrip = chosen.has(g.id);
        const source=state.lang==='en'?{measured:'Self-weighed',maker:'Manufacturer',estimate:'Estimate'}:{measured:'Timbang sendiri',maker:'Spesifikasi produsen',estimate:'Perkiraan'};

        return `
          <div data-locker="${g.id}" class="lk-row bg-white dark:bg-darkCard border border-[#D5DDD8] dark:border-white/10 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2">

            <div class="lk-data min-w-0">
              <p>${esc(g.name)}</p>
              <p class="font-mono text-[10px] text-slateMist uppercase tabular-nums">${formatWeight(g.weight)} · ${loadName(g.type,true)} · ${esc(categoryName(g.category))}${g.brand ? ` · ${esc(g.brand)}` : ''}</p>
              ${KippuCore.WEIGHT_SOURCES.includes(g.weightSource)?`<small class="source-note">${source[g.weightSource]}</small>`:''}
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <button aria-pressed="${!!inTrip}" aria-label="${inTrip?words('Keluarkan dari tas','Remove from pack'):words('Masukkan ke tas','Add to pack')} · ${esc(g.name)}" onclick="toggleGearInTrip('${g.id}')" class="font-mono text-[11px] px-2.5 py-1 rounded-lg border ${inTrip ? 'border-mint text-mint bg-mint/10' : 'border-ember text-ember'}">
                ${inTrip ? words('✓ Dipilih','✓ Added') : words('+ Tas','+ Pack')}
              </button>
              <button onclick="openGearModal('${g.id}')" class="w-8 h-8 text-slateMist hover:text-ember" title="Ubah" aria-label="Ubah ${esc(g.name)}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 16L16 4l4 4-12 12-5 1zM13 7l4 4"/></svg></button>
            </div>
          </div>
        `;
      }).join('') || '<p class="text-sm p-4 text-center text-slateMist">'+(state.gear.length?'Barang tidak ditemukan. Coba kata lain atau pilih Semua.':'Mulai dari barang yang kamu punya.')+'</p>';
      window.KippuV3?.lockerPhotos();
      restoreFocus?.();
    }

    function render() {
      const restoreFocus=window.KippuAccess?.bookmark();
      window.KippuExport?.invalidate();
      applyTheme();
      renderTrips();
      renderPack();
      renderLocker();
      renderSummary();
      window.KippuV3?.render();
      restoreFocus?.();
    }






    