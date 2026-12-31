// Modul 3B: kartu checklist 2 baris, Ghost Mode, swipe, PACK READY
const EYE_OFF = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 22 12a14 14 0 0 1-2.4 3M6.5 6.6A14 14 0 0 0 2 12s3.6 7 10 7a9.6 9.6 0 0 0 4-.9M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';

function renderChecklist(trip) {
  const lines = tripLines(trip, true).filter(l => !catFilter || l.g.category === catFilter);
  document.getElementById('pack-items-list').innerHTML = zoneSummary(trip) + lines.map(({ g, qty, packed }) => {
    const item = trip.items.find(i => i.id === g.id), off = !!item.ghosted;
    const status = !packed && item.collected ? ' • terkumpul' : '';
    return `
      <div class="ck ${off ? 'ck-ghost' : ''}" data-gear="${g.id}">
        <span class="ck-in" aria-hidden="true">Masuk</span><span class="ck-out" aria-hidden="true">${off ? 'Aktifkan lagi' : 'Coba tanpa'}</span>
        <div class="ck-card bg-white">
          <div class="ck-one">
            <label><input type="checkbox" ${packed ? 'checked' : ''} ${off ? 'disabled' : ''} onchange="togglePacked('${g.id}')" aria-label="Sudah masuk tas: ${esc(g.name)}"></label>
            <i style="background:${catColor(g.category)}"></i>
            <div><p class="ck-name">${esc(g.name)}</p><p class="font-mono ck-sub">${esc(g.category.toUpperCase())} • ${formatWeight(g.weight)}/pcs${status}</p></div>
            <div class="ck-sum font-mono"><span>${formatWeight(g.weight * qty)}</span>${off ? `<b>−${formatWeight(g.weight * qty)}</b>` : ''}</div>
          </div>
          <div class="ck-two">
            <div class="ck-type" role="group" aria-label="Tipe beban">${TYPES.map((t, n) => `<button type="button" class="ck-${t}" aria-pressed="${t === g.type}" onclick="setType('${g.id}', '${t}')">${['Base', 'Worn', 'Cons'][n]}</button>`).join('')}</div>
            <div class="ck-step font-mono"><button type="button" onclick="changeQty('${g.id}', -1)" aria-label="Kurangi">−</button><span>${qty}</span><button type="button" onclick="changeQty('${g.id}', 1)" aria-label="Tambah">+</button></div>
            <button type="button" class="ck-eye" aria-pressed="${off}" aria-label="${off ? 'Aktifkan lagi' : 'Coba tanpa'}" onclick="ghost('${g.id}')">${EYE_OFF}</button>
            <details class="tk-menu"><summary aria-label="Menu ${esc(g.name)}">⋯</summary>
              <div class="bg-white">${packControls(trip, g.id)}<button type="button" class="kp-danger" onclick="removeFromTrip('${g.id}')">Keluarkan dari trip</button></div>
            </details>
          </div>
        </div>
      </div>`;
  }).join('');
}

function ghost(id) {
  const trip = activeTrip(), item = trip?.items.find(i => i.id === id);
  if (!item || !KippuStatus.allow()) return;
  const gear = state.gear.find(g => g.id === id);
  navigator.vibrate?.(10);
  toggleExcluded(id);
  if (item.ghosted) showToast(`Coba tanpa: ${gear.name}`, () => { delete item.ghosted; });
}

let wasReady = null;
function packReady() {
  const trip = activeTrip(), goal = baseGoal(trip), box = document.getElementById('pk-ready');
  const ready = goal.lines.length > 0 && goal.base > 0 && goal.ok && !simulating(trip) && goal.lines.every(l => l.packed);
  const fresh = ready && wasReady === `${trip.id}:0`;
  wasReady = trip ? `${trip.id}:${ready ? 1 : 0}` : null;
  box.hidden = !ready;
  box.classList.toggle('pk-stamp', fresh);
  if (fresh) navigator.vibrate?.([30, 50, 60]);
}

(() => {
  const list = document.getElementById('pack-items-list');
  let drag = null;
  const reset = () => {
    if (!drag) return;
    drag.card.style.transform = '';
    drag.row.classList.remove('ck-right', 'ck-left');
    drag = null;
  };
  list.addEventListener('pointerdown', e => {
    const card = e.target.closest('.ck-card');
    if (!card || e.pointerType === 'mouse' || e.target.closest('button, input, select, label, details')) return;
    drag = { card, row: card.parentElement, x: e.clientX, y: e.clientY, dx: 0 };
  });
  list.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(e.clientY - drag.y)) return;
    drag.dx = Math.max(-120, Math.min(120, dx));
    drag.card.style.transform = `translateX(${drag.dx}px)`;
    drag.row.classList.toggle('ck-right', drag.dx > 0);
    drag.row.classList.toggle('ck-left', drag.dx < 0);
  });
  list.addEventListener('pointerup', () => {
    if (!drag) return;
    const { dx, row } = drag, id = row.dataset.gear;
    reset();
    if (dx <= -80) return ghost(id);
    const item = activeTrip()?.items.find(i => i.id === id);
    if (dx >= 80 && item && !item.ghosted && !item.packed) togglePacked(id), render();
  });
  list.addEventListener('pointercancel', reset);
})();
