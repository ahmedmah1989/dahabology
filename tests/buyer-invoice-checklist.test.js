const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const html = fs.readFileSync('src/panels/products.html', 'utf8');
const fold = html.match(/<details class="x-more x-fold"><summary>راجع قبل الشراء<\/summary>([\s\S]*?)<\/details>/);

test('the pre-purchase fold keeps its original advice', () => {
  assert.ok(fold, 'fold exists');
  assert.match(fold[1], /طابق الوزن والعيار والماركة مع الفاتورة/);
  assert.match(fold[1], /شروط إعادة الشراء تُراجع قبل الدفع/);
});

test('bullion and coin invoice checklist lists the four points in order', () => {
  const list = fold[1].match(/<ul id="buyerInvoiceChecklist">([\s\S]*?)<\/ul>/);
  assert.ok(list, 'checklist exists');
  const items = [...list[1].matchAll(/<li>([\s\S]*?)<\/li>/g)].map(m => m[1]);
  assert.equal(items.length, 4);
  assert.match(items[0], /اسم الشركة/);
  assert.match(items[1], /الكاش باك/);
  assert.match(items[2], /الرقم التسلسلي/);
  assert.match(items[3], /ختم المحل/);
});

test('checklist is advice only: no legal claim and no masking wording', () => {
  const t = fold[1];
  assert.doesNotMatch(t, /قانون|إلزام|يلزم|ضمان قانوني/);
  assert.doesNotMatch(t, /مشطوب|مخفي|للخصوصية|تحت السبيكة/);
});
