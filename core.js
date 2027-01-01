(function (g) {
  const WEIGHT_SOURCES = ['measured','maker','estimate'];
  const TYPES = ['base', 'worn', 'consumable'];
  const safeId = v => String(v ?? '').replace(/[^A-Za-z0-9_-]/g, '_');
  const obj = v => v && typeof v === 'object';
  function fail(at, why) { throw new Error(`${at}: ${why}`); }
  function ids(list, at) {
    const seen = new Set();
    list.forEach((x, i) => {
      if (!obj(x) || !x.id) fail(`${at}[${i}]`, 'ID kosong');
      const id = safeId(x.id);
      if (seen.has(id)) fail(`${at}[${i}]`, `ID bentrok "${x.id}"`);
      seen.add(id);
    });
    return seen;
  }
  const grams = (v, at) => { const n = Number(v); if (v === '' || v == null || !Number.isInteger(n) || n < 0 || n > 1e6) fail(at, 'berat harus gram bulat 0–1.000.000'); return n; };
  function validate(d) {
    if (!obj(d) || !Array.isArray(d.gear) || !Array.isArray(d.trips)) fail('data', 'gear/trips bukan array');
    if (d.schemaVersion > 3) fail('schemaVersion', 'versi data lebih baru');
    if (d.gear.length > 2000 || d.trips.length > 500) fail('data', 'terlalu banyak baris');
    const known = ids(d.gear, 'gear');
    d.gear.forEach((x, i) => {
      if (!String(x.name ?? '').trim()) fail(`gear[${i}]`, 'nama kosong');
      if (x.type != null && !TYPES.includes(x.type)) fail(`gear[${i}]`, 'tipe tidak dikenal');
      grams(x.weight, `gear[${i}]`);
    });
    ids(d.trips, 'trips');
    d.trips.forEach((t, i) => {
      if (!Array.isArray(t.items)) fail(`trips[${i}]`, 'items bukan array');
      if (t.targetBase != null) grams(t.targetBase, `trips[${i}].targetBase`);
      const seen = new Set();
      t.items.forEach((it, j) => {
        const at = `trips[${i}].items[${j}]`, id = safeId(obj(it) ? it.id : it), q = obj(it) ? Number(it.qty ?? 1) : 1;
        if (!known.has(id)) fail(at, 'gear tidak ditemukan');
        if (seen.has(id)) fail(at, 'gear ganda');
        seen.add(id);
        if (!Number.isInteger(q) || q < 1 || q > 99) fail(at, 'jumlah harus 1–99');
        if (obj(it) && it.typeOverride && !TYPES.includes(it.typeOverride)) fail(at, 'tipe tidak dikenal');
      });
    });
    return d;
  }
  function stats(lines) {
    const s = { base: 0, worn: 0, consumable: 0, total: 0, skinOut: 0, count: 0 };
    lines.forEach(({ g: x, qty }) => {
      const w = x.weight * qty;
      s[x.type] += w; s.skinOut += w; s.count += qty;
      if (x.type !== 'worn') s.total += w;
    });
    return s;
  }
  function validateGroup(rows) {
    if (!Array.isArray(rows)) fail('grup', 'bukan daftar');
    if (rows.length > 2000) fail('grup', `diminta ${rows.length} baris, batas 2000, kelebihan ${rows.length - 2000}`);
    const seen = new Set();
    rows.forEach((r, i) => {
      const at = `grup[${i}]`;
      if (!obj(r) || !String(r.name ?? '').trim()) fail(at, 'nama kosong');
      grams(r.weight, at);
      if (String(r.who ?? '').length > 80) fail(at, 'nama pembawa terlalu panjang');
      if (r.src) { if (seen.has(r.src)) fail(at, 'baris sumber ganda'); seen.add(r.src); }
    });
    return rows;
  }
  function groupTotals(rows) {
    const per = new Map(); let bag = 0, all = 0;
    rows.forEach(r => {
      const who = r.who || 'Belum dibagi', p = per.get(who) || { bag: 0, all: 0 }, w = Number(r.weight);
      p.all += w; all += w; if (!r.worn) { p.bag += w; bag += w; }
      per.set(who, p);
    });
    return { per: [...per], bag, all };
  }
  const isLegacyRow = r => !r.src && r.weight === 385 && ['KIPPU Hop 25 (Demo Spec)', 'KIPPU Hop 25 (Batch 01)'].includes(r.name);
  // Samakan baris grup dengan isi tersimpan satu trip; pembawa dipertahankan
  function syncGroup(rows, tripId, lines, keep = new Set()) {
    const want = new Map();
    lines.forEach(({ g: x, qty }) => { for (let n = 0; n < qty; n++) want.set(`${tripId}:${x.id}:${n}`, { name: x.name, weight: x.weight, worn: x.type === 'worn' }); });
    const out = rows.flatMap(r => {
      if (!String(r.src || '').startsWith(`${tripId}:`)) return [r];
      const w = want.get(r.src); want.delete(r.src);
      return keep.has(r.src) ? [r] : w ? [{ ...r, ...w }] : [];
    });
    want.forEach((w, src) => out.push({ ...w, who: '', src }));
    return out;
  }
  const isSample = x => !!x && /^(g1|qr_\d+)$/.test(x.id) && ['KIPPU Hop 25 (Demo Spec)', 'KIPPU Hop 25 (Batch 01)'].includes(x.name) && Number(x.weight) === 385 && x.type === 'base' && x.category === 'Packs';
  // Dijalankan sebelum ID dipetakan ulang, pada salinan data masuk
  function cleanIncoming(data) {
    const bad = new Set(data.gear.filter(isSample).map(x => x.id));
    if (!bad.size) return { data, removed: 0 };
    return { removed: bad.size, data: { ...data, gear: data.gear.filter(x => !bad.has(x.id)), trips: data.trips.map(t => ({ ...t, items: t.items.filter(i => !bad.has(typeof i === 'object' ? i.id : i)) })) } };
  }
  // Koreksi yang bisa diusulkan untuk data lama; pengguna harus menyetujui
  function repair(state, group) {
    const notes = [], s = JSON.parse(JSON.stringify(state)), g = JSON.parse(JSON.stringify(group || []));
    s.trips.forEach(t => { if (Number(t.targetBase) > 1e6 || Number(t.targetBase) < 0) { notes.push(`Target "${t.name}" (${t.targetBase} g) dikosongkan`); t.targetBase = 0; } });
    g.forEach(r => { if (String(r.who ?? '').length > 80) { notes.push(`Pembawa "${r.who}" dipendekkan jadi 80 karakter`); r.who = String(r.who).slice(0, 80); } });
    return { state: s, group: g, notes };
  }
  // Contoh bawaan lama: ID, nama, berat, tipe, dan kategori harus cocok semuanya
  const isLegacySample = x => /^(g1|qr_\d+)$/.test(x.id) && ['KIPPU Hop 25 (Demo Spec)', 'KIPPU Hop 25 (Batch 01)'].includes(x.name) && x.weight === 385 && x.type === 'base' && x.category === 'Packs';
  g.KippuCore = { WEIGHT_SOURCES, TYPES, safeId, validate, validateGroup, syncGroup, cleanIncoming, repair, groupTotals, stats, isLegacySample, isLegacyRow };
})(typeof window === 'undefined' ? globalThis : window);
