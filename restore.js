// Pemulihan backup: koleksi yang sama vs salinan independen (fungsi murni + dialog)
(function (g) {
  // Hanya rujukan yang terbukti lokal (awalan cid file DAN trip ada di file) yang dipetakan ulang
  const independent = (data, rows, newCid) => {
    const old = data.collectionId;
    return {
      data: { ...data, collectionId: newCid },
      rows: rows.map(r => old && data.trips.some(t => String(r.src || '').startsWith(`${old}/${t.id}:`)) ? { ...r, src: newCid + r.src.slice(old.length) } : r)
    };
  };
  const body = x => JSON.stringify(x, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v);
  const conflicts = (cur, next) => ['gear', 'trips'].flatMap(k => cur[k].flatMap(a => {
    const b = next[k].find(x => x.id === a.id);
    return !b ? [`Hilang: ${a.name}`] : body(a) !== body(b) ? [`Berbeda: ${a.name} → ${b.name}`] : [];
  }));
  const ask = list => new Promise(done => {
    const d = document.createElement('dialog');
    d.className = 'rounded-xl p-4 max-w-sm w-[90vw] bg-white text-black dark:bg-darkCard dark:text-white';
    const p = document.createElement('p');
    p.className = 'whitespace-pre-line text-sm mb-3';
    p.textContent = 'Cara memulihkan backup ini?\nData aktif dan grup akan diganti (cadangan dibuat dulu).\nPilih salinan independen jika perangkat asal masih dipakai.' +
      (list.length ? `\n\n${list.length} konflik jika memulihkan:\n${list.slice(0, 8).join('\n')}${list.length > 8 ? '\n…' : ''}` : '');
    d.append(p);
    for (const [v, label] of [['same', 'Pulihkan koleksi yang sama'], ['copy', 'Buat salinan independen'], ['', 'Batal']]) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = label; b.className = 'block w-full border rounded-lg py-2 mt-2 text-sm';
      b.onclick = () => d.close(v);
      d.append(b);
    }
    d.onclose = () => { d.remove(); done(d.returnValue); };
    document.body.append(d); d.showModal();
  });
  g.KippuRestore = { independent, conflicts, ask };
})(typeof window === 'undefined' ? globalThis : window);
