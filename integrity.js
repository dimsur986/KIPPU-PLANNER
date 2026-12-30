// Integritas V2.1.2: asal baris grup, batas 2.000, rujukan contoh lama
(function (g) {
  const MAX = 2000, NAMES = ['KIPPU Hop 25 (Demo Spec)', 'KIPPU Hop 25 (Batch 01)'];
  const newId = () => 'k' + Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
  const overLimit = n => n > MAX ? `diminta ${n} baris, batas ${MAX}, kelebihan ${n - MAX}. Kurangi qty atau hapus baris grup` : '';
  const isSampleRow = r => !!r.src && NAMES.includes(r.name) && Number(r.weight) === 385 && /:(g1|qr_\d+):\d+$/.test(r.src);
  // Buang baris grup yang terbukti merujuk contoh yang dibersihkan dari data yang sama
  const dropRefs = (rows, ids) => rows.filter(r => !(isSampleRow(r) && ids.has(String(r.src).split(':').at(-2))));
  const isOrphan = (r, cid, trips) => !!cid && String(r.src || '').startsWith(`${cid}/`) && !trips.some(t => r.src.startsWith(`${cid}/${t.id}:`));
  g.KippuIntegrity = { MAX, newId, overLimit, isSampleRow, dropRefs, isOrphan };
})(typeof window === 'undefined' ? globalThis : window);
