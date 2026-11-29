// Al-Azhar method (owner decision 2026-11-29): every rule from Al-Azhar or Dar al-Ifta, quoted, linked; anything else blocks.
const assert = require('node:assert/strict');
const { zakatAzhar, RULINGS } = require('../public/js/zakat.js');
const bar = (id, karat, grams, purchaseDate) => ({ id, type: 'bar', karat, grams, purchaseDate });
const O = { asOf: '2026-11-20', goldPricePerGram24: 6000, otherZakatableNet: 0, stayedAboveNisab: true, earlierYears: 'settled' };
const ids = r => r.rulings.map(x => x.id);

// every ruling has a body that is Al-Azhar or Dar al-Ifta, a quote and an official link
for (const [id, f] of Object.entries(RULINGS)) {
  assert.match(f.body, /الأزهر|دار الإفتاء/, id); assert.ok(f.quote.length > 20, id);
  assert.match(f.url, /^https:\/\/(azhar\.eg|www\.dar-alifta\.org)\//, id);
}
// nisab 85 g of 21k = 74.375 g pure
let r = zakatAzhar([bar('a', '21', 85, '2024-01-10')], O);
assert.equal(r.due, true); assert.equal(r.nisabGrams, 74.375); assert.ok(ids(r).includes('AZ-41527') && ids(r).includes('IFTA-8426'));
r = zakatAzhar([bar('a', '21', 84.9, '2024-01-10')], O); assert.equal(r.due, false);
// 2.5% of the value on the hawl day
r = zakatAzhar([bar('a', '24', 100, '2024-01-10')], O); assert.equal(r.amount, 100 * 6000 * 0.025);
// additions during the year join and are zakated once at the end of the hawl (AZ-91309)
r = zakatAzhar([bar('a', '24', 80, '2024-01-10'), bar('b', '24', 20, '2024-06-01')], O);
assert.equal(r.nisabReachedOn, '2024-01-10'); assert.equal(r.amount, 100 * 6000 * 0.025); assert.ok(ids(r).includes('AZ-91309'));
// pieces bought after the latest hawl day wait for the next one
const late = zakatAzhar([bar('a', '24', 80, '2024-01-10'), bar('late', '24', 500, '2026-11-01')], O);
assert.equal(late.amount, 80 * 6000 * 0.025); assert.equal(late.rows.find(x => x.id === 'late').status, 'after-zakat-date');
// adornment jewelry within the customary amount: exempt, cites the fatwas
const jew = (extra) => Object.assign({ id: 'j', type: 'jewelry', karat: '21', grams: 300, purchaseDate: '2023-01-01' }, extra);
r = zakatAzhar([jew({ purpose: 'adornment', withinCustomary: true })], O);
assert.equal(r.due, false); assert.ok(ids(r).includes('AZ-49664')); assert.equal(r.rows[0].status, 'exempt');
// jewelry bought for saving: zakatable (IFTA-8343)
r = zakatAzhar([jew({ purpose: 'saving' })], O); assert.equal(r.due, true); assert.ok(ids(r).includes('IFTA-8343'));
// change of intent to saving: hawl from that day (IFTA-8343 quoting al-Mughni)
r = zakatAzhar([jew({ purpose: 'adornment', withinCustomary: true, purposeChangeDate: '2026-03-01' })], O);
assert.equal(r.due, false); assert.ok(r.firstEligibleAfter); assert.ok(ids(r).includes('IFTA-8343-intent'));
// cases with no Al-Azhar / Dar al-Ifta text: blocked, no amount, referred to Dar al-Ifta 107
for (const c of [
  [jew({ purpose: 'adornment', withinCustomary: false })],
  [{ id: 'k', type: 'broken', karat: '21', grams: 200, purchaseDate: '2023-01-01' }],
]) { r = zakatAzhar(c, O); assert.equal(r.status, 'blocked'); assert.equal(r.amount, undefined); assert.match(r.blockers.join(), /107/); }
r = zakatAzhar([bar('a', '24', 100, '2024-01-10')], { ...O, stayedAboveNisab: false });
assert.equal(r.status, 'blocked'); assert.match(r.blockers.join(), /107/);
// facts about the user are asked, never assumed
r = zakatAzhar([bar('a', '24', 100, '2024-01-10')], { ...O, stayedAboveNisab: undefined }); assert.equal(r.status, 'blocked');
r = zakatAzhar([bar('a', '24', 100, '2024-01-10')], { ...O, earlierYears: undefined }); assert.equal(r.status, 'blocked');
console.log('zakat-azhar ok');
