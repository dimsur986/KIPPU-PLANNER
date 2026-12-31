// Modul 2: kartu trip bergaya tiket Kippu + template 1-ketuk
const TRIP_TEMPLATES = [
  { label: 'Day Hike', days: 1, meta: '1 Hari', cats: ['Essentials', 'Apparel'] },
  { label: '2D1N', days: 2, meta: '2D1N', cats: ['Essentials', 'Apparel', 'Packs', 'Shelter', 'Sleep'] },
  { label: 'Fastpacking', days: 2, meta: 'Fastpacking', cats: ['Essentials', 'Apparel', 'Packs', 'Sleep'] },
];

function renderTrips() {
  const list = document.getElementById('trips-list');
  const cards = state.trips.map(t => {
    const s = getTripStats(t, true), active = t.id === state.activeTripId, lines = tripLines(t, true);
    const ready = lines.reduce((n, l) => n + (l.packed ? l.qty : 0), 0);
    const parts = [['Base', 'BASE', s.base, 'bg-moss'], ['Worn', 'WORN', s.worn, 'bg-slateMist'], ['Cons', 'CONS', s.consumable, 'bg-amberSun']];
    const share = v => Math.round(pct(v, s.skinOut));
    const item = (action, label, cls = '') => `<button type="button" data-act="${action}" class="${cls}">${label}</button>`;
    return `
      <article class="tk bg-white ${active ? 'tk-on' : ''}" data-id="${t.id}" aria-label="${esc(t.name)}">
        <div class="tk-top">
          <div class="tk-head">
            <span class="font-mono tk-code">${esc(t.code)}</span>
            <span class="tk-pill">${active ? '● AKTIF' : 'RENCANA'}${simulating(t) ? ' · SIMULASI' : ''}</span>
            <details class="tk-menu">
              <summary aria-label="Menu ${esc(t.name)}">⋯</summary>
              <div class="bg-white">
                ${item('edit', 'Edit')}${item('done', t.doneAt ? 'Batal selesai' : 'Tandai selesai')}${item('label', 'Cetak Label Tag')}${item('transfer', state.lang==='en'?'Export trip':'Ekspor trip')}${item('copy', 'Duplikat')}${item('delete', 'Hapus', 'kp-danger')}
              </div>
            </details>
          </div>
          <h3 class="font-display font-bold text-lg">${esc(t.name)}</h3>
          <p class="text-xs text-slateMist">${esc(t.days ? `${t.days} hari` : t.meta)} • ${s.count} item${s.base ? ` • ${KippuV3.tier(s.base)}` : ''}${t.doneAt ? ' • ✓ Selesai' : ''}</p>
        </div>
        <div class="tk-cut" aria-hidden="true"><i></i><i></i></div>
        <div class="tk-bottom">
          <dl class="tk-weights">
            ${parts.map(([, k, v]) => `<div><dt>${k}</dt><dd class="font-mono">${formatWeight(v)}</dd></div>`).join('')}
            <div class="tk-skin"><dt>SKIN-OUT</dt><dd class="font-mono">${formatWeight(s.skinOut)}</dd></div>
          </dl>
          <div class="tk-bar">${parts.map(([, , v, color]) => `<i class="${color}" style="width:${pct(v, s.skinOut)}%"></i>`).join('')}</div>
          <p class="font-mono tk-legend">${parts.map(([name, , v, color]) => `<span><i class="${color}"></i>${name} ${share(v)}%</span>`).join('')}</p>
          <div class="tk-foot">
            <span class="font-mono text-xs">${ready}/${s.count} siap</span>
            <span>${active ? item('open', 'Buka Pack ›', 'tk-primary') : item('activate', 'Aktifkan', 'tk-primary-line') + item('edit', 'Edit')}</span>
          </div>
        </div>
      </article>`;
  }).join('');
  list.innerHTML = (cards || '<p class="text-xs text-slateMist text-center p-6">Belum ada trip. Ketuk "+ Trip Baru" atau pakai template.</p>') + `
    <section class="tk-templates">
      <p>+ Buat dari template</p>
      <div>${TRIP_TEMPLATES.map((x, i) => `<button type="button" data-template="${i}">${x.label}</button>`).join('')}</div>
    </section>`;
}

function createFromTemplate(index) {
  if (!KippuStatus.allow() || state.trips.length >= 500) return;
  const template = TRIP_TEMPLATES[index], previous = state.activeTripId;
  const trip = {
    id: 't_' + Date.now(), name: `${template.label} baru`, meta: template.meta, days: template.days,
    items: state.gear.filter(g => template.cats.includes(g.category)).map(g => ({ id: g.id, qty: 1 })),
  };
  state.trips.unshift(trip);
  state.activeTripId = trip.id;
  navigator.vibrate?.(10);
  persist();
  render();
  showToast(`Trip dibuat dengan ${trip.items.length} gear dari Locker.`, () => {
    state.trips = state.trips.filter(t => t !== trip);
    state.activeTripId = previous;
  });
}

document.getElementById('trips-list').addEventListener('click', e => {
  const button = e.target.closest('button');
  if (!button) return;
  if (button.dataset.template) return createFromTemplate(+button.dataset.template);
  const id = button.closest('.tk').dataset.id, trip = state.trips.find(t => t.id === id);
  button.closest('details')?.removeAttribute('open');
  ({
    edit: () => openTripModal(id),
    transfer: () => exportTrips(id),
    copy: () => duplicateTrip(id),
    delete: () => deleteTrip(id),
    label: () => KippuV3.label(trip.name, tripLines(trip, true)),
    open: () => switchTab('pack'),
    activate: () => { if (!KippuStatus.allow()) return; navigator.vibrate?.(10); setActiveTrip(id); },
    done: () => {
      if (!KippuStatus.allow()) return;
      if (trip.doneAt) delete trip.doneAt; else trip.doneAt = today();
      persist();
      render();
    },
  })[button.dataset.act]?.();
});

// Menu ⋯ tertutup saat mengetuk di luar
document.addEventListener('click', e => document.querySelectorAll('.tk-menu[open]').forEach(d => { if (!d.contains(e.target)) d.open = false; }));
