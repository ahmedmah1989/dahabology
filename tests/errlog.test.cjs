/* Error reports: the browser side must send nothing personal and drop browser noise;
   the Apps Script side must re-clean, dedupe, cap, and alert only on a new error. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { build, scrub, browser } = require('../public/js/errlog.js');

const O = 'https://ahmedmah1989.github.io';
const env = { origin: O, path: '/dahabology/wallet/', version: 'abc123', ua: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36', app: 'web' };

test('report keeps file, line and page but no query, email, token or long number', () => {
  const err = new TypeError('bad value for ahmed@example.com 01012345678 at ' + O + '/dahabology/js/x.js?uid=abc#tok');
  err.stack = 'TypeError: x\n    at f (' + O + '/dahabology/js/wallet-account.js?v=1:10:5)';
  const r = build('error', { message: 'Uncaught ' + err.message, filename: O + '/dahabology/js/wallet-account.js?v=1', lineno: 10, colno: 5, error: err },
    { ...env, path: '/dahabology/wallet/?id=ZZZ#piece' });
  assert.equal(r.s, '/dahabology/js/wallet-account.js');
  assert.equal(r.l, 10);
  assert.equal(r.p, '/dahabology/wallet/');
  assert.doesNotMatch(JSON.stringify(r), /example\.com|01012345678|uid=|#tok|\?v=1|ZZZ/);
  assert.match(r.st, /\/dahabology\/js\/wallet-account\.js/);
  assert.equal(r.b, 'Chrome 131 / Android');
});

test('noise is dropped: cross-site "Script error.", extensions, offline fetch failures', () => {
  assert.equal(build('error', { message: 'Script error.', filename: '' }, env), null);
  assert.equal(build('error', { message: 'x', filename: 'chrome-extension://abc/content.js', lineno: 1 }, env), null);
  assert.equal(build('promise', { error: new TypeError('Failed to fetch') }, env), null);
  assert.equal(build('promise', { message: 'Unhandled: auth/network-request-failed' }, env), null);
  assert.equal(build('error', { message: 'ResizeObserver loop completed with undelivered notifications.', filename: O + '/a.js' }, env), null);
});

test('promise rejections and failed own files are reported', () => {
  const p = build('promise', { error: new RangeError('Invalid array length') }, env);
  assert.equal(p.m, 'RangeError: Invalid array length');
  const l = build('load', { message: 'تعذر تحميل ملف', filename: O + '/dahabology/js/calc.js?v=9' }, env);
  assert.equal(l.s, '/dahabology/js/calc.js');
});

test('scrub and browser names', () => {
  assert.equal(scrub('see https://evil.example/path?q=1 now'), 'see evil.example/path now');
  assert.equal(browser('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Version/17.0 Mobile/15E148 Safari/604.1'), 'Safari 17 / iOS');
  assert.equal(browser('Mozilla/5.0 (Linux; Android 13; SM-A515F) SamsungBrowser/23.0 Chrome/115.0 Mobile Safari/537.36'), 'Samsung 23 / Android');
});

/* ---------- Apps Script side, with mocked Google services ---------- */
const SRC = fs.readFileSync(path.join(__dirname, '..', 'deploy', 'errors', 'Code.gs'), 'utf8');
function world({ sheet = true, telegram = false, telegramFails = false } = {}) {
  const store = sheet ? { errors_sheet_id: 'S1' } : {};
  if (telegram) Object.assign(store, { telegram_bot_token: 'T', telegram_chat_id: 'C' });
  const rows = [['head']], calls = { mail: [], fetch: [] };
  const sh = {
    appendRow: (r) => rows.push(r), getLastRow: () => rows.length,
    getRange: (row, col, n, m) => ({ getValues: () => [rows[row - 1].slice(col - 1, col - 1 + m)], setValues: (v) => { v[0].forEach((x, i) => { rows[row - 1][col - 1 + i] = x; }); } })
  };
  const g = {
    Utilities: { formatDate: (d, tz, f) => (f === 'HH:mm' ? '10:00' : '2026-12-01'), base64EncodeWebSafe: (b) => Buffer.from(b).toString('base64'),
      computeDigest: (a, s) => Array.from(require('node:crypto').createHash('md5').update(s).digest()), DigestAlgorithm: { MD5: 'MD5' }, Charset: { UTF_8: 'u' } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k in store ? store[k] : null), setProperty: (k, v) => { store[k] = v; } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    SpreadsheetApp: { openById: () => ({ getSheets: () => [sh] }) },
    MailApp: { sendEmail: (to, s, b) => calls.mail.push({ to, s, b }) },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'owner@example.com' }) },
    UrlFetchApp: { fetch: (u, o) => { calls.fetch.push({ u, o }); return { getResponseCode: () => (telegramFails ? 500 : 200) }; } },
    ContentService: { createTextOutput: (t) => ({ t, setMimeType() { return this; } }), MimeType: { JSON: 'J' } },
    Logger: { log() {} }
  };
  const gs = new Function(...Object.keys(g), SRC + '\nreturn { doPost, doGet, CONFIG };')(...Object.values(g));
  const post = (obj) => gs.doPost({ postData: { contents: typeof obj === 'string' ? obj : JSON.stringify(obj) } });
  return { gs, post, rows, calls, store };
}
const R = { k: 'error', m: 'TypeError: x is undefined', s: '/dahabology/js/calc.js', l: 12, p: '/dahabology/calculator/', b: 'Chrome 131 / Android', a: 'web', v: 'abc', st: '', o: O };

test('first report is stored and alerts once; repeats are only counted', () => {
  const w = world();
  w.post(R); w.post(R); w.post(R);
  assert.equal(w.rows.length, 2);
  assert.equal(w.rows[1][3], 3);
  assert.equal(w.calls.mail.length, 1);
  assert.equal(w.calls.mail[0].to, 'owner@example.com');
  assert.match(w.calls.mail[0].b, /calculator/);
});

test('telegram is used when configured, email when it fails', () => {
  const t = world({ telegram: true }); t.post(R);
  assert.equal(t.calls.fetch.length, 1); assert.equal(t.calls.mail.length, 0);
  assert.equal(JSON.parse(t.calls.fetch[0].o.payload).parse_mode, undefined);
  const f = world({ telegram: true, telegramFails: true }); f.post(R);
  assert.equal(f.calls.mail.length, 1);
});

test('junk, other origins, oversize bodies and unknown kinds are ignored', () => {
  const w = world();
  w.post('not json'); w.post({ ...R, o: 'https://evil.example' }); w.post({ ...R, k: 'spam' }); w.post({ ...R, m: 'x'.repeat(5000) }); w.post({ ...R, m: '' });
  assert.equal(w.rows.length, 1); assert.equal(w.calls.mail.length, 0);
});

test('server re-cleans: no formula cells, emails or long numbers', () => {
  const w = world();
  w.post({ ...R, m: '=HYPERLINK("http://x") a@b.com 0123456789', p: '/x/?id=7' });
  const row = w.rows[1];
  assert.ok(row.every((c) => !/^[=+\-@]/.test(String(c))));
  assert.doesNotMatch(row.join(' '), /a@b\.com|0123456789|\?id/);
});

test('alerts and stored rows are capped per day', () => {
  const w = world();
  for (let i = 0; i < 230; i++) w.post({ ...R, l: i + 1 });
  assert.equal(w.calls.mail.length, w.gs.CONFIG.ALERT_CAP);
  assert.equal(w.rows.length - 1, w.gs.CONFIG.DAILY_CAP);
  assert.ok(w.store.errors_day.length < 9000, 'today index fits one property');
  const h = JSON.parse(w.gs.doGet().t);
  assert.equal(h.total, 230); assert.equal(h.dropped, 30);
});

test('without a sheet the endpoint still answers and stores nothing', () => {
  const w = world({ sheet: false });
  assert.equal(w.post(R).t, 'ok'); assert.equal(w.calls.mail.length, 0);
});

test('numbers a visitor may have typed never leave the device', () => {
  const r = build('error', { message: 'Bad weight 12.5 for price 4,250 and ٣٥٠', filename: O + '/dahabology/js/calc.js', lineno: 3 }, env);
  assert.doesNotMatch(r.m, /12|4,250|٣٥٠/);
  assert.equal(r.l, 3);
});
