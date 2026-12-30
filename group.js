// Tindakan Grup: simpan dan sinkron dari trip.
(function (g) {
  g.KippuGroup = { create(app) {
    const { activeTrip, persist, showToast, syncGroup, tripLines, validateGroup } = app;
    const groupRaw = () => app.group().length ? JSON.stringify(app.group()) : null;
    const setGroupRaw = raw => {
      const next = JSON.parse(raw);
      try { validateGroup(next); } catch (e) { return showToast(`Grup tidak diubah: ${e.message}.`, null, true); }
      app.setGroup(next); return persist();
    };
    function KippuSyncGroup() {
      const t = activeTrip(), lines = tripLines(t, true);
      const cid = app.state().collectionId || KippuIntegrity.newId(), own = `${cid}/${t.id}`;
      const rows = app.group().map(r => ({ ...r }));
      // Baris berformat lama tidak punya bukti asal: hubungkan hanya bila disetujui
      const old = [];
      lines.forEach(({ g: x, qty }) => { for (let n = 0; n < qty; n++) { const r = rows.find(r => r.src === `${t.id}:${x.id}:${n}` && r.name === x.name && r.weight === x.weight); if (r) old.push([r, `${own}:${x.id}:${n}`]); } });
      if (old.length && confirm(`${old.length} baris lama mungkin dari trip ini:\n${old.slice(0, 10).map(([r]) => `${r.name} (${r.who || 'belum dibagi'})`).join('\n')}\nHubungkan? Batal = baris lama tetap terpisah.`)) old.forEach(([r, src]) => r.src = src);
      lines.forEach(({ g: x, qty }) => {
        let n = 0;
        rows.filter(r => !r.src && r.name === x.name && r.weight === x.weight).slice(0, qty).forEach(r => {
          while (rows.some(y => y.src === `${own}:${x.id}:${n}`)) n++;
          if (n < qty && confirm(`Baris manual "${r.name}" (${r.who || 'belum dibagi'}). Anggap dari trip ini? Batal = tetap baris manual.`)) r.src = `${own}:${x.id}:${n}`;
        });
      });
      // baris yang berbeda nama/berat tidak boleh tertimpa atau terhapus diam-diam
      const now = new Map(lines.flatMap(({ g: x, qty }) => Array.from({ length: qty }, (_, n) => [`${own}:${x.id}:${n}`, x])));
      const diff = rows.filter(r => { const x = now.get(r.src); return x && (x.name !== r.name || x.weight !== Number(r.weight)); });
      const keep = new Set(diff.length && !confirm(`${diff.length} baris grup berbeda dari trip ini:\n${diff.slice(0, 8).map(r => `${r.name} ${r.weight} g → ${now.get(r.src).name} ${now.get(r.src).weight} g`).join('\n')}\nOK = ganti dengan data trip. Batal = pertahankan baris grup.`) ? diff.map(r => r.src) : []);
      const next = syncGroup(rows, own, lines, keep), over = KippuIntegrity.overLimit(next.length);
      if (over) { showToast(`Grup tidak diubah: ${over}.`, null, true); return false; }
      const lost = app.group().filter(r => r.who && String(r.src || '').startsWith(`${own}:`) && !next.some(n => n.src === r.src));
      if (lost.length && !confirm(`${lost.length} penugasan akan dihapus:\n${lost.slice(0, 10).map(r => `${r.name} (${r.who})`).join('\n')}\nLanjutkan sinkron?`)) return false;
      app.state().collectionId = cid;
      app.group().splice(0, app.group().length, ...next);
      return true;
    }
    return { groupRaw, setGroupRaw, KippuSyncGroup };
  } };
})(window);
