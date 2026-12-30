// Pengingat cadangan dan ringkasan WA. Tidak mengubah skema data utama.
(() => {
  const KEY = 'kippu_backup_meta', DAY = 864e5;
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const store = patch => { try { localStorage.setItem(KEY, JSON.stringify({ ...read(), ...patch })); } catch {} };
  const print = d => JSON.stringify([d.state.gear, d.state.trips, d.group]);
  let last;

  function draw() {
    document.getElementById('backup-nudge')?.remove();
    const m = read();
    const due = Date.now() - (m.lastBackupAt || m.since) > 14 * DAY || (m.changesSinceBackup || 0) > 10;
    if (!due || Date.now() < (m.snoozeUntil || 0)) return;
    const bar = document.createElement('div');
    bar.id = 'backup-nudge';
    bar.setAttribute('role', 'status');
    bar.style.cssText = 'margin:8px 16px;padding:12px;border:1px solid #D65A31;border-radius:12px;font-size:13px';
    const p = document.createElement('p');
    p.textContent = 'Data hanya tersimpan di perangkat ini. Ekspor cadangan JSON sekarang?';
    bar.append(p);
    for (const [label, action] of [['Ekspor', () => exportData()], ['Nanti', () => { store({ snoozeUntil: Date.now() + DAY }); draw(); }]]) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = label; b.onclick = action;
      b.style.cssText = 'margin-right:8px;padding:0 16px;border:1px solid #7E8C85;border-radius:8px';
      bar.append(b);
    }
    document.querySelector('#app > main').prepend(bar);
  }

  // Hitung hanya penyimpanan yang mengubah gear, trip, atau grup
  const write = KippuStore.write;
  KippuStore.write = async (next, ...rest) => {
    const result = await write(next, ...rest), now = print(next);
    if (last !== undefined && now !== last) { store({ changesSinceBackup: (read().changesSinceBackup || 0) + 1 }); draw(); }
    last = now;
    return result;
  };

  window.KippuNudge = {
    exported() { store({ lastBackupAt: Date.now(), changesSinceBackup: 0, snoozeUntil: 0 }); draw(); },
  };

  window.KippuGroupText = rows => {
    const per = KippuCore.groupTotals(rows), out = ['🎒 *Pembagian beban grup*'];
    for (const [who, total] of per.per) {
      out.push('', `👤 *${who}* (di tas ${formatWeight(total.bag)})`);
      for (const r of rows.filter(r => (r.who || 'Belum dibagi') === who))
        out.push(`• ${r.name}: ${formatWeight(r.weight)}${r.worn ? ' (dikenakan)' : ''}`);
    }
    out.push('', `*Total tim di tas: ${formatWeight(per.bag)}*`);
    return out.join('\n');
  };

  (async () => {
    try {
      const record = await KippuStore.peek();
      if (record && last === undefined) last = print({ state: record.state, group: record.group || [] });
    } catch {}
    if (!read().since) store({ since: Date.now() });
    draw();
  })();
})();

// Packing Assistant: zona dan status dua fase per barang di trip
(() => {
  const ZONES = { bottom: 'Bawah', core: 'Inti (dekat punggung)', quick: 'Akses cepat' };
  const STATUS = ['Belum disiapkan', 'Terkumpul', 'Di tas'];
  const level = i => i.packed ? 2 : i.collected ? 1 : 0;
  const css = 'min-h-[44px] rounded-lg border border-[#D5DDD8] dark:border-white/15 bg-white dark:bg-darkCard px-3 text-xs';
  const find = id => activeTrip()?.items.find(i => i.id === id);
  const save = () => { appStore.persist(); render(); };

  window.packControls = (trip, id) => {
    const item = trip.items.find(i => i.id === id);
    return `<div class="flex flex-wrap gap-2">
      <button type="button" data-status="${id}" onclick="cycleStatus('${id}')" class="${css} font-semibold">${STATUS[level(item)]}</button>
      <select onchange="setZone('${id}', this.value)" aria-label="Zona packing" class="${css}"><option value="">Zona: belum diatur</option>${Object.entries(ZONES)
        .map(([v, t]) => `<option value="${v}" ${item.zone === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>`;
  };
  window.zoneSummary = trip => {
    const parts = Object.entries(ZONES).map(([v, t]) => [t, trip.items.filter(i => i.zone === v).length]).filter(([, n]) => n);
    const ready = trip.items.filter(i => level(i) === 1).length;
    if (ready) parts.push(['Terkumpul, belum masuk tas', ready]);
    return parts.length ? `<p class="text-xs text-slateMist">${parts.map(([t, n]) => `${t}: ${n}`).join(' · ')}</p>` : '';
  };
  window.paintStatus = item => {
    const b = document.querySelector(`[data-status="${item.id}"]`);
    if (b) b.textContent = STATUS[level(item)];
  };
  window.cycleStatus = id => {
    const item = KippuStatus.allow() && find(id);
    if (!item) return;
    const next = (level(item) + 1) % 3;
    item.collected = next > 0; item.packed = next === 2;
    save();
  };
  window.setZone = (id, zone) => {
    const item = KippuStatus.allow() && find(id);
    if (!item) return;
    item.zone = zone; save();
  };
})();
