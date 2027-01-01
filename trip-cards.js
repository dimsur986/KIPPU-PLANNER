// Modul 2: kartu trip bergaya tiket Kippu + template 1-ketuk
const TRIP_TEMPLATES = [
  { label: 'Day Hike', days: 1, meta: '1 Hari', cats: ['Essentials', 'Apparel'] },
  { label: '2D1N', days: 2, meta: '2D1N', cats: ['Essentials', 'Apparel', 'Packs', 'Shelter', 'Sleep'] },
  { label: 'Fastpacking', days: 2, meta: 'Fastpacking', cats: ['Essentials', 'Apparel', 'Packs', 'Sleep'] },
];

function renderTrips() {
  const list = document.getElementById('trips-list');
  const en=state.lang==='en', T=(a,b)=>en?b:a;
  const byId=new Map(state.gear.map(g=>[g.id,g]));
  const cards = [...state.trips].sort((a,b)=>Number(b.id===state.activeTripId)-Number(a.id===state.activeTripId)).map(t => {
    const s=stats(tripLines(t,false,byId)), active=t===activeTrip();
    const meta=t.days? t.days+T(' hari',' day'+(t.days>1?'s':'')):t.meta;
    const duration=meta?esc(meta)+' · ':'';
    const isSim=simulating(t);
    const item = (action, label, cls = '') => `<button type="button" data-act="${action}" class="${cls}">${label}</button>`;
    const menu=`<details class="tk-menu">
              <summary aria-haspopup="dialog" aria-label="Menu ${esc(t.name)}">⋯</summary>
              <div class="bg-white">
                ${item('edit', T('Ubah perjalanan','Edit trip'))}${item('done', t.doneAt ? T('Batal selesai','Reopen trip') : T('Tandai selesai','Mark completed'))}${item('label', T('Cetak perjalanan','Print trip'))}${item('transfer', state.lang==='en'?'Export trip':'Ekspor perjalanan')}${item('copy', 'Duplikat')}${item('delete', 'Hapus', 'kp-danger')}
              </div>
            </details>`;
    const name=esc(t.name), sub=`${duration}${T('Dasar','Base')} ${formatWeight(s.base)}`;
    const sim=isSim?`<span class="sim-mark">${T('SIMULASI','SIMULATION')}</span>`:'';
    if(!active)return `<article class="tk bg-white tk-next" data-id="${t.id}" aria-label="${name}">
      <button class="trip-next" data-act="activate">
        <svg width="28" height="26" viewBox="0 0 28 26" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.6" aria-hidden="true"><path d="M1 21L9 8l4 6 6-10 8 17ZM13 14l2 3"/></svg>
        <span>${name}<small>${sub}${t.doneAt?T(' · ✓ Selesai',' · ✓ Done'):''}</small>${sim}</span>›
      </button>${menu}</article>`;
    const {done,total,full,ready,over}=packingState(t), stamp=stampText(t,ready);
    const progress=full&&!isSim?T('Semua barang sudah masuk.','Everything is packed.'):total?`${done} ${T('dari','of')} ${total} ${ready?T('siap','ready'):T('di tas','packed')}`:T('Belum ada barang aktif','No active items');
    const action=!t.items.length?T('Pilih barang dari Loker','Choose from Locker'):full?T('Periksa isi tas','Review pack'):done?T('Lanjutkan berkemas','Continue packing'):T('Mulai berkemas','Start packing');
    return `<article class="tk bg-white tk-on" data-id="${t.id}" aria-label="${name}">
      <div class="rail-band">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="2" width="16" height="16" rx="4"/><path d="M5 6h14M5 12h14M12 6v6M8 18l-3 4m11-4 3 4M7 21h10M8 15h.5M16 15h-.5"/></svg>
        <b>${T('Perjalanan aktif','Active trip')}</b>
        <span>${esc(t.code)}</span>
      </div>
      <div class="summit" aria-hidden="true"><span lang="ja">切符</span></div>
      <div class="trip-body">
        <div class="rail-destination"><h3>${name}</h3>${menu}</div>
        <p class="trip-data"><span>${sub}</span>${KippuShare.weightMark(s.base)?`<span class="trip-weight">${KippuShare.weightMark(s.base)}</span>`:''}</p>
        <div class="tear" aria-hidden="true"></div>
        <div class="rail-stub">
          <div class="rail-state"><span>${progress}</span>${sim}
            ${stamp?`<strong class="seal">${stamp}</strong>`:full&&over&&!isSim?`<small>${T('Di atas target','Over target')}</small>`:''}
          </div>
          <div class="rail-line" aria-hidden="true"><i style="width:${pct(done,total)}%"></i></div>
          ${item('open',action,'trip-open')}
        </div>
      </div>
    </article>`;
  }).join('');
  list.innerHTML = (cards || `<p>${T('Belum ada perjalanan. Ketuk + untuk memulai.','No trips yet. Tap + to start.')}</p>`) + `
    <details class="tk-templates" ${cards?'':'open'}>
      <summary>${T('Mulai dari contoh','Start from template')}</summary>
      <div>${TRIP_TEMPLATES.map((x, i) => `<button type="button" data-template="${i}">${x.label}</button>`).join('')}</div>
    </details>`;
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
  const saved=persist();
  render();
  const node=document.querySelector('#trips-list .tk-on');
  Promise.resolve(saved).then(ok=>{if(ok&&node?.isConnected)issueTicket(node)});
  showToast(`${trip.items.length} barang dari Loker ditambahkan.`, () => {
    state.trips = state.trips.filter(t => t !== trip);
    state.activeTripId = previous;
  });
}

document.getElementById('trips-list').addEventListener('click', e => {
  const button = e.target.closest('button');
  if (!button || button.classList.contains('sheet-close')) return;
  if (button.dataset.template) return createFromTemplate(+button.dataset.template);
  const id = button.closest('.tk').dataset.id, trip = state.trips.find(t => t.id === id);
  button.closest('details')?.removeAttribute('open');
  ({
    edit: () => openTripModal(id),
    transfer: () => exportTrips(id),
    copy: () => duplicateTrip(id),
    delete: () => deleteTrip(id),
    label: () => KippuPrint.open(trip),
    open: () => switchTab(trip.items.length?'pack':'locker'),
    activate: () => { if (!KippuStatus.allow()) return; navigator.vibrate?.(10); setActiveTrip(id); switchTab('pack'); },
    done: () => {
      if (!KippuStatus.allow()) return;
      if (trip.doneAt) delete trip.doneAt; else trip.doneAt = today();
      persist();
      render();
    },
  })[button.dataset.act]?.();
});

