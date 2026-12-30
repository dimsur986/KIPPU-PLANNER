const LINK_TYPES = ['base', 'worn', 'consumable'],
  ensure = (e0, l0) => {
    if (!e0) throw new Error(l0);
  },
  allUnique = (e0) => new Set(e0).size === e0.length;
function checkPayload(e0) {
  var j;
  const l0 = JSON.parse(e0);
  (ensure(l0 && Array.isArray(l0.gear) && Array.isArray(l0.trips), 'gear/trips bukan array'),
    ensure(!(l0.schemaVersion > 3), 'versi data lebih baru'));
  const Z = l0.gear.map((P) => {
    const T = Math.round(Number(P == null ? void 0 : P.weight));
    return (
      ensure((P == null ? void 0 : P.id) && P.name && Number.isFinite(T) && T >= 0, 'gear tidak valid'),
      {
        id: String(P.id),
        name: String(P.name),
        weight: T,
        type: LINK_TYPES.includes(P.type) ? P.type : 'base',
        category: String(P.category || 'Essentials'),
      }
    );
  });
  ensure(allUnique(Z.map((P) => P.id)), 'ID gear ganda');
  const b = new Set(Z.map((P) => P.id)),
    R = [],
    w = [];
  for (const P of l0.trips) {
    ensure((P == null ? void 0 : P.id) && Array.isArray(P.items), 'trip tidak valid');
    const T = String(P.id);
    R.push({
      id: T,
      name: String(P.name || 'Trip'),
      meta: String(P.meta || 'Rencana'),
      targetBase: Math.max(0, Math.round(Number(P.targetBase) || 0)),
    });
    const J = new Map();
    for (const q of P.items) {
      const F = typeof q != 'object',
        H = String(F ? q : q == null ? void 0 : q.id),
        Y = F ? 1 : Number(q.qty ?? 1);
      (ensure(b.has(H), `referensi gear hilang: ${H}`),
        ensure(Number.isInteger(Y) && Y >= 1, 'jumlah tidak valid'),
        J.set(H, {
          tripId: T,
          id: H,
          qty: Math.min(99, (((j = J.get(H)) == null ? void 0 : j.qty) ?? 0) + Y),
          packed: !!(q != null && q.packed),
          typeOverride: LINK_TYPES.includes(q == null ? void 0 : q.typeOverride) ? q.typeOverride : null,
        }));
    }
    w.push(...J.values());
  }
  return (ensure(allUnique(R.map((P) => P.id)), 'ID trip ganda'), { gear: Z, trips: R, items: w });
}
const pipeBytes = async (e0, l0) =>
  new Uint8Array(await new Response(new Blob([e0]).stream().pipeThrough(l0)).arrayBuffer());
async function encodeLink(e0) {
  const l0 = await pipeBytes(
    new TextEncoder().encode(JSON.stringify(e0)),
    new CompressionStream('deflate-raw'),
  );
  return btoa(Array.from(l0, (Z) => String.fromCharCode(Z)).join(''))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}
async function decodeLink(e0) {
  if (e0.length > 2e5) throw new Error('terlalu besar');
  const l0 = atob(e0.replace(/-/g, '+').replace(/_/g, '/')),
    Z = await pipeBytes(
      Uint8Array.from(l0, (b) => b.charCodeAt(0)),
      new DecompressionStream('deflate-raw'),
    );
  return JSON.parse(new TextDecoder().decode(Z));
}
function mergeById(e0, l0, Z) {
  const b = new Map(e0.map((R) => [R.id, R]));
  for (const R of l0) (Z || !b.has(R.id)) && b.set(R.id, R);
  return [...b.values()];
}
