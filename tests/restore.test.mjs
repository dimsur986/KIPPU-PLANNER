import test from 'node:test'; import assert from 'node:assert';
await import('../src/restore.js');
const R = globalThis.KippuRestore;
test('salinan independen hanya memetakan rujukan lokal', () => {
  const rows = [{ src: 'a/t1:g2:0' }, { src: 'z/t1:g2:0' }, { name: 'manual' }];
  const r = R.independent({ collectionId: 'a', trips: [{ id: 't1' }] }, rows, 'b');
  assert.deepEqual(r.rows.map(x => x.src), ['b/t1:g2:0', 'z/t1:g2:0', undefined]);
  assert.equal(rows[0].src, 'a/t1:g2:0');
});
test('konflik terdeteksi', () => {
  const d = w => ({ gear: [{ id: 'g2', name: 'J', weight: w }], trips: [] });
  assert.equal(R.conflicts(d(1), d(1)).length, 0);
  assert.equal(R.conflicts(d(1), d(2)).length, 1);
});
