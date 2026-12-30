import test from 'node:test'; import assert from 'node:assert/strict'; import '../src/core.js';
const { validate, stats, isLegacySample, TYPES } = globalThis.KippuCore;
const gear = (id, weight) => ({ id, name: 'x', weight, type: 'base', category: 'Packs' });
test('297 kombinasi qty x tipe', () => {
  for (const type of TYPES) for (let qty = 1; qty <= 99; qty++) {
    const s = stats([{ g: { weight: 137, type }, qty }]), w = 137 * qty;
    assert.deepEqual([s.base, s.worn, s.consumable, s.total, s.skinOut], [type === 'base' ? w : 0, type === 'worn' ? w : 0, type === 'consumable' ? w : 0, type === 'worn' ? 0 : w, w]);
  }
});
test('input tidak valid ditolak', () => {
  const t = items => [{ id: 't', items }];
  for (const d of [
    { gear: [gear('a.1', 385), gear('a_1', 1500)], trips: [] },
    { gear: [gear('a', 1)], trips: t(['z']) },
    { gear: [gear('a', 1)], trips: t(['a', 'a']) },
    { gear: [gear('a', 1)], trips: t([{ id: 'a', qty: 1.5 }]) },
    { gear: [gear('a', '12abc')], trips: [] },
    { schemaVersion: 3, gear: [], trips: [] },
  ]) assert.throws(() => validate(d));
  validate({ gear: [gear('a', '1e3')], trips: t(['a']) });
});
test('deteksi contoh lama ketat', () => {
  const x = { id: 'g1', name: 'KIPPU Hop 25 (Demo Spec)', weight: 385, type: 'base', category: 'Packs' };
  assert.ok(isLegacySample(x));
  for (const o of [{ id: 'g_9' }, { name: 'Tas saya' }, { weight: 386 }]) assert.ok(!isLegacySample({ ...x, ...o }));
});
test('grup: validasi dan total di tas', () => {
  const { validateGroup, groupTotals } = globalThis.KippuCore, r = { name: 'x', weight: 100, src: 'a' };
  assert.throws(() => validateGroup([r, r]));
  assert.throws(() => validateGroup([{ name: ' ', weight: 1 }]));
  const t = groupTotals([r, { name: 'y', weight: 560, worn: true }]);
  assert.deepEqual([t.bag, t.all], [100, 660]);
});
test('sinkron grup dan pembersihan data masuk', () => {
  const { syncGroup, cleanIncoming } = globalThis.KippuCore, line = q => [{ g: { id: 'a', name: 'n', weight: 5, type: 'base' }, qty: q }];
  let r = syncGroup([{ name: 'manual', weight: 1 }], 't', line(3)); r[1].who = 'Ani';
  r = syncGroup(r, 't', line(1));
  assert.equal(r.length, 2); assert.equal(r[1].who, 'Ani');
  assert.equal(syncGroup(r, 't', []).length, 1);
  const g = { id: 'g1', name: 'KIPPU Hop 25 (Demo Spec)', weight: 385, type: 'base', category: 'Packs' };
  assert.equal(cleanIncoming({ gear: [g, { ...g, id: 'me' }], trips: [{ items: ['g1', 'me'] }] }).data.trips[0].items.join(), 'me');
});
