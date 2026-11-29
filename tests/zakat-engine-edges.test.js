// Edge cases of zakatElewa found in review (2026-11-29). Each asserts the documented rule, not a new ruling.
const assert = require('node:assert/strict');
const { toHijri, hawlEnd, zakatElewa } = require('../public/js/zakat.js');
const DAY = 86400000, iso = t => new Date(t).toISOString().slice(0, 10);
const bar = (id, grams, purchaseDate) => ({ id, type: 'bar', karat: '24', grams, purchaseDate });
const base = { nisabBasis: '24k-elewa', goldPricePerGram24: 3000, otherZakatableNet: 0, earlierYears: 'settled', keptAboveNisabThroughFirstHawl: true };

// 1. Only what is held on the zakat date counts ("العبرة بالموجود في تاريخ الحول").
{
  const asOf = '2026-11-20', h = toHijri('2026-08-20'), E = { ...base, asOf, zakatDate: { m: h.m, d: h.d } };
  const one = zakatElewa([bar('a', 100, '2024-01-10')], E);
  const withLate = zakatElewa([bar('a', 100, '2024-01-10'), bar('late', 500, '2026-10-01')], E);
  assert.equal(one.zakatDateOccurrence, '2026-08-20');
  assert.equal(withLate.amount, one.amount);
  assert.equal(withLate.rows.find(r => r.id === 'late').status, 'after-zakat-date');
}

// 2. Day 30 in a year whose month has 29 days: no fallback to the year before, no amount.
{
  let checked = 0;
  for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2029, 0, 1); t += DAY) {
    const h = toHijri(iso(t)), next = toHijri(iso(t + DAY));
    if (h.d !== 29 || next.m === h.m) continue;          // t is the last day of a 29-day month
    const asOf = iso(t + 3 * DAY);
    const r = zakatElewa([bar('a', 100, '2015-01-10')], { ...base, asOf, zakatDate: { m: h.m, d: 30 } });
    assert.equal(r.status, 'blocked', asOf + ' month ' + h.m); assert.equal(r.amount, undefined);
    checked++;
  }
  assert.ok(checked > 10);
}

// 3. First zakat date: the hawl completed after the previous zakat date, even when that is less than 340 days back.
{
  const asOf = '2026-11-20', h = toHijri(asOf);
  let found = 0;
  for (let d = 500; d < 760; d++) {
    const pd = iso(Date.parse(asOf) - d * DAY), f = hawlEnd(pd); if (!f) continue;
    const gap = (Date.parse(asOf) - Date.parse(f)) / DAY;
    if (gap < 341 || gap > 350) continue;
    const r = zakatElewa([bar('a', 100, pd)], { ...base, asOf, zakatDate: { m: h.m, d: h.d }, earlierYears: 'none' });
    assert.equal(r.status, 'computed', pd + ' ' + JSON.stringify(r.blockers)); assert.equal(r.firstHawl, true); assert.equal(r.due, true);
    found++;
  }
  assert.ok(found > 0);
}

// 4. Nisab date after asOf is refused.
{
  const asOf = '2026-11-20', h = toHijri(asOf);
  const r = zakatElewa([], { ...base, asOf, zakatDate: { m: h.m, d: h.d }, otherZakatableNet: 1e6, nisabReachedOn: '2027-05-01' });
  assert.equal(r.status, 'blocked');
}
console.log('zakat-engine-edges ok');

// 5. Nisab basis is required; 21k (Al-Azhar, Dar al-Ifta) is 74.375 g pure, 24k (Elewa) is 85 g pure.
{
  const asOf = '2026-11-20', h = toHijri(asOf), E = { ...base, asOf, zakatDate: { m: h.m, d: h.d } };
  const { nisabBasis, ...noBasis } = E;
  assert.equal(zakatElewa([bar('a', 100, '2024-01-10')], noBasis).status, 'blocked');
  const g80 = [bar('a', 80, '2024-01-10')];                       // 80 g pure: between the two nisabs
  assert.equal(zakatElewa(g80, { ...E, nisabBasis: '24k-elewa' }).due, false);
  const az = zakatElewa(g80, { ...E, nisabBasis: '21k-azhar' });
  assert.equal(az.due, true); assert.equal(az.nisabGrams, 74.375); assert.equal(az.amount, 80 * 3000 * 0.025);
  const edge = [{ id: 'k', type: 'bar', karat: '21', grams: 85, purchaseDate: '2024-01-10' }]; // exactly 85 g of 21k
  assert.equal(zakatElewa(edge, { ...E, nisabBasis: '21k-azhar' }).due, true);
  assert.equal(zakatElewa(edge, { ...E, nisabBasis: '24k-elewa' }).due, false);
}
console.log('zakat-engine-edges nisab basis ok');
