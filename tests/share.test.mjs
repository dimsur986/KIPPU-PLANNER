import test from 'node:test'; import assert from 'node:assert/strict'; import '../src/share.js';
test('teks tiket: qty, total, simulasi', () => {
  const t = globalThis.KippuShare.ticketText({ trip: { name: 'T', meta: 'm' }, s: { base: 270, worn: 0, consumable: 0, total: 270, skinOut: 270 }, lines: [{ g: { name: 'A', weight: 135 }, qty: 2 }], date: 'd', simulated: true, fmt: n => n + ' g' });
  assert.match(t, /SIMULASI/); assert.match(t, /- 2× A: 270 g/); assert.match(t, /270 g \(≤5 kg ✓\)/);
});
