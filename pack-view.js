// Modul 3A: ringkasan, target, 3 terberat, donut, mini-HUD
const DEFAULT_TARGET = KippuShare.limit;
const CAT_VARS = { Essentials: 'essentials', Apparel: 'apparel', Packs: 'packs', Shelter: 'shelter', Sleep: 'sleep', 'Kitchen & Water': 'kitchen', Kitchen: 'kitchen' };
const catColor = name => `var(--cat-${CAT_VARS[name] || ''}, var(--muted))`;

// Satu sumber untuk input, badge, progress bar, teks status, dan HUD
function baseGoal(trip) {
  const lines = trip ? tripLines(trip) : [], base = stats(lines).base, grams = trip?.targetBase || DEFAULT_TARGET;
  const personal=!!trip?.targetBase, badge=KippuShare.weightMark(base);
  return { lines, base, grams, personal, ok: base <= grams, used: Math.round(pct(base, grams)), badge };
}

// Aturan kesiapan yang sama untuk tiket, checklist, dan ekspor.
function packingState(trip) {
  const goal=baseGoal(trip), simulated=simulating(trip);
  let total=0, done=0;
  for (const line of goal.lines) {
    total+=line.qty;
    if (line.packed) done+=line.qty;
  }
  const full=total>0 && done===total;
  return {total,done,full,simulated,excess:Math.max(0,goal.base-goal.grams),over:!goal.ok,
    ready:full && goal.base>0 && goal.ok && !simulated};
}
function showWeightTarget(){
  document.getElementById('pk-more').open=true;
  const target=document.getElementById('target-input');
  target.scrollIntoView({block:'center'});
  target.focus({preventScroll:true});
}
function stampText(trip,ready) {
  return trip?.doneAt ? (state.lang==='en'?'COMPLETED':'SELESAI') : ready?(state.lang==='en'?'PACK READY':'SIAP BERANGKAT'):'';
}
function issueTicket(node) {
  if(!node || matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  node.animate?.([{transform:'translateY(-6px)',opacity:.45},{transform:'none',opacity:1}],{duration:210,easing:'ease-out'});
}

const rolled = {};
function roll(id, to) {
  const el = document.getElementById(id), from = rolled[id] ?? to, start = performance.now();
  rolled[id] = to;
  if (from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) return void (el.textContent = formatWeight(to));
  const tick = now => {
    if (rolled[id] !== to) return;
    const p = Math.min(1, Math.max(0, (now - start) / 250));
    el.textContent = formatWeight(Math.round(from + (to - from) * (1 - (1 - p) ** 2)));
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function renderSummary() {
  const trip = activeTrip(), goal = baseGoal(trip), s = getTripStats(trip || { items: [] }), real = trip ? getTripStats(trip, true) : s;
  const $ = id => document.getElementById(id), empty = !goal.lines.length;
  roll('stat-total-weight', s.total);
  roll('stat-skin', s.skinOut);
  $('pk-code').textContent = trip?.code || '';
  $('pk-level').textContent = KippuV3.tier(goal.base).toUpperCase();
  const badge = $('stat-ul-badge');
  badge.textContent = goal.badge;
  badge.classList.toggle('hidden', !goal.badge);
  badge.setAttribute('aria-label',loadName('base',true)+' '+goal.badge);
  $('pk-personal').textContent=goal.personal?(state.lang==='en'?'Your target ':'Targetmu ')+formatWeight(goal.grams):'';
  for(const k of ['base','worn','consumable']){
    $('key-'+k).textContent=s[k].toLocaleString(state.lang==='en'?'en-US':'id-ID')+' g';
  }
  $('pk-delta').textContent = `−${formatWeight(real.base - s.base)}`;
  $('pk-delta').hidden = real.base === s.base;
  $('target-input').placeholder = +(DEFAULT_TARGET / gramsPerUnit()).toFixed(2);
  $('target-bar').value = Math.min(100, goal.used);
  $('target-bar').classList.toggle('pk-over', !goal.ok);
  $('target-status').textContent = empty ? (simulating(trip) ? 'Semua barang dikeluarkan dalam simulasi.' : 'Tas masih kosong.') : !goal.base ? 'Belum ada barang dengan berat dasar.' : !goal.ok ? formatWeight(goal.base-goal.grams)+words(' di atas target.',' above target.') : !goal.personal ? words('Acuan umum ','Reference ')+formatWeight(goal.grams)+' · '+goal.used+words('% terpakai','% used') : words('Sisa ','Remaining ')+formatWeight(goal.grams-goal.base)+' · '+goal.used+words('% terpakai','% used');
  $('target-status').className = `font-mono text-xs ${goal.ok ? 'text-slateMist' : 'text-ember'}`;
  $('pk-cut').hidden = !goal.lines.some(l => l.g.type === 'base');
  KippuPack.hud();
}

function renderDonut(trip) {
  const el = document.getElementById('donut'), sums = new Map();
  (trip ? tripLines(trip) : []).filter(l => l.g.type === 'base').forEach(({ g, qty }) => sums.set(g.category, (sums.get(g.category) || 0) + g.weight * qty));
  const rows = [...sums].filter(r => r[1] > 0).sort((a, b) => b[1] - a[1]), total = rows.reduce((n, r) => n + r[1], 0);
  renderDonut.names = rows.map(r => r[0]);
  if (!sums.has(catFilter)) catFilter = null;
  if (!total) {
    el.innerHTML = '<p class="text-xs text-slateMist">Belum ada barang dengan berat dasar.</p><button onclick="switchTab(\'locker\')" class="underline text-xs">Buka Loker</button>';
    return;
  }
  let offset = 0;
  const arcs = rows.map(([name, w], i) => {
    const p = w / total * 100, dim = catFilter && catFilter !== name;
    const arc = `<circle cx="21" cy="21" r="15.915" fill="none" style="stroke:${catColor(name)}" stroke-width="7" opacity="${dim ? .3 : 1}" stroke-dasharray="${p} ${100 - p}" stroke-dashoffset="${25 - offset}" onclick="filterCategory(${i})"/>`;
    offset += p;
    return arc;
  }).join('');
  el.innerHTML = `<div class="pk-donut"><svg viewBox="0 0 42 42" aria-hidden="true">${arcs}<text x="21" y="22.500" text-anchor="middle" font-size="4.500" fill="currentColor" class="font-mono">${formatWeight(total)}</text></svg>
    <div>${rows.map(([name, w], i) => `<button type="button" onclick="filterCategory(${i})" aria-pressed="${catFilter === name}"><i style="background:${catColor(name)}"></i><span>${esc(categoryName(name))}</span><b class="font-mono">${Math.round(w / total * 100)}%</b></button>`).join('')}</div></div>`;
}

window.KippuPack = (() => {
  const $ = id => document.getElementById(id), view = $('view-pack');
  const smooth = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  function hud() {
    const bar = $('pk-hud'), trip = activeTrip();
    const past = !view.classList.contains('hidden') && $('pk-summary').getBoundingClientRect().bottom < document.querySelector('header').offsetHeight;
    bar.hidden = !trip || !past;
    if (bar.hidden) return;
    const goal = baseGoal(trip), real = getTripStats(trip, true).base;
    const done = goal.lines.reduce((n, l) => n + (l.packed ? l.qty : 0), 0), all = goal.lines.reduce((n, l) => n + l.qty, 0);
    bar.style.top = `${document.querySelector('header').offsetHeight + 8}px`;
    bar.textContent = `${words('DASAR','BASE')} ${real === goal.base ? '' : formatWeight(real) + ' → '}${formatWeight(goal.base)} • ${goal.badge ? goal.badge + ' • ' : ''}${done}/${all}`;
  }
  function goTo(id) {
    catFilter = null;
    render();
    const card = view.querySelector(`[data-gear="${id}"]`);
    if (!card) return;
    card.scrollIntoView({ behavior: smooth(), block: 'center' });
    card.classList.add('pk-flash');
    setTimeout(() => card.classList.remove('pk-flash'), 1600);
  }
  function cut() {
    const trip = activeTrip();
    if (!trip || !KippuStatus.allow()) return;
    const top = tripLines(trip).filter(l => l.g.type === 'base').sort((a, b) => b.g.weight * b.qty - a.g.weight * a.qty)[0];
    if (!top) return;
    ghost(top.g.id);
    goTo(top.g.id);
  }
  function mode(name) {
    view.classList.toggle('pk-check', name === 'check');
    view.querySelectorAll('[data-mode-pack]').forEach(b => b.setAttribute('aria-pressed', b.dataset.modePack === name));
    navigator.vibrate?.(10);
    scrollTo({ top: 0 });
  }
  view.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (button?.dataset.modePack) mode(button.dataset.modePack);
    if (button?.dataset.goto) goTo(button.dataset.goto);
    if (button?.id === 'pk-cut') cut();
  });
  addEventListener('scroll', hud, { passive: true });
  return { hud };
})();
