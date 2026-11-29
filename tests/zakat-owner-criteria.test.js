// Conformance of the zakat engine to the four criteria in Ahmed's own text (WhatsApp, 2026-11-28 18:04):
// nisab 85 g of 24k; hawl complete; grams x karat / 24 = pure 24k; 2.5% of pure; mixed karats converted and summed first.
const assert = require('node:assert/strict');
const { toHijri, zakatElewa } = require('../public/js/zakat.js');
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, a + ' != ' + b);
const asOf = '2026-11-20', h = toHijri(asOf), P = 3000;
const E = { asOf, zakatDate: { m: h.m, d: h.d }, goldPricePerGram24: P, otherZakatableNet: 0, earlierYears: 'settled', keptAboveNisabThroughFirstHawl: true };
const lot = (id, karat, grams) => ({ id, type: 'bar', karat, grams, purchaseDate: '2024-01-10' });
// his example: 170 g of 21k -> 148.75 g pure, 2.5% = 3.71875 g
let r = zakatElewa([lot('a', '21', 170)], E);
assert.equal(r.status, 'computed'); assert.equal(r.due, true);
near(r.rows[0].pure, 148.75); near(r.base, 148.75 * P); near(r.amount, 148.75 * P * 0.025); near(r.gramsEquivalent, 3.71875);
// 24k is pure: 2.5% of its value
r = zakatElewa([lot('a', '24', 100)], E); near(r.amount, 100 * P * 0.025);
// mixed karats: each converted to 24k and summed before the nisab test
r = zakatElewa([lot('a', '21', 60), lot('b', '18', 30), lot('c', '24', 10)], E);
near(r.base, (60 * 21 / 24 + 30 * 18 / 24 + 10) * P); assert.equal(r.due, true);
// nisab boundary: 84.9 g pure is below, 85 g pure is at nisab
r = zakatElewa([lot('a', '24', 84.9)], E); assert.equal(r.due, false); assert.equal(r.amount, undefined);
r = zakatElewa([lot('a', '24', 85)], E); assert.equal(r.due, true);
// below nisab only after conversion: 100 g of 18k = 75 g pure
r = zakatElewa([lot('a', '18', 100)], E); assert.equal(r.due, false);
console.log('zakat-owner-criteria ok');

// Broken jewelry kept for repair: sources support "jewelry ruling" (Malik, al-Mawardi) but the symposium makes re-melting zakatable; scope of the two overlaps, so the engine gives NO amount and cites both.
{
  const { zakatElewa } = require('../public/js/zakat.js');
  const E = { asOf: '2026-11-20', goldPricePerGram24: 6000, otherZakatableNet: 0, zakatDate: { m: 9, d: 1 }, nisabGrams: 85 };
  const brk = { id: 'x', type: 'broken', karat: '24', grams: 100, purchaseDate: '2025-01-10', brokenOn: '2026-06-01', plan: 'repair' };
  const r = zakatElewa([brk], E);
  assert.notEqual(r.status, 'computed');
  assert.ok(!('due' in r) || r.due !== true);
  assert.ok(/Mawardi/.test(JSON.stringify(r)) && /Muwatta/.test(JSON.stringify(r)));
}
