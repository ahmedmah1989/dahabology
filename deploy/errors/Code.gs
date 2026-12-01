/**
 * Dahabology error reports - Apps Script web app (deploy into the owner's own Google account).
 * Receives the small privacy-clean reports sent by public/js/errlog.js, keeps them in a Google Sheet
 * the owner can open, and tells the owner the FIRST time each new error appears that day.
 *
 * Boundaries:
 * - No secret lives in this file. An optional Telegram bot is read from Script Properties
 *   'telegram_bot_token' / 'telegram_chat_id'; without them the alert goes by email to the account
 *   that deployed the script (the owner), so no address is written here either.
 * - Anyone on the internet can POST, so everything is re-cleaned and clamped here, a daily cap
 *   bounds the sheet, and alerts are capped too. Alerts are plain text (no HTML/Markdown parsing),
 *   and sheet cells never start with a formula character.
 * - Nothing about the visitor is stored beyond what the report carries: no IP (Apps Script does not
 *   expose it), no account, no cookie.
 */
const CONFIG = {
  APP_ORIGIN: 'https://ahmedmah1989.github.io',
  DAILY_CAP: 200,        // distinct errors stored per day (keeps today's index under the 9 KB property limit)
  ALERT_CAP: 15,         // new-error alerts per day
  MAX_BODY: 4096,
  SHEET_PROP: 'errors_sheet_id',
  DAY_PROP: 'errors_day',
  TZ: 'Africa/Cairo',
  VERSION: 1
};
const KINDS = { error: 'خطأ في الكود', promise: 'خطأ في عملية مؤجلة', load: 'ملف ما اتحملش', caught: 'خطأ متسجل من الكود' };
const HEAD = ['اليوم', 'أول مرة', 'آخر مرة', 'المرات', 'النوع', 'الرسالة', 'الملف', 'السطر', 'الصفحة', 'المتصفح', 'التطبيق', 'نسخة الموقع', 'التفاصيل'];

function props_() { return PropertiesService.getScriptProperties(); }
function day_() { return Utilities.formatDate(new Date(), CONFIG.TZ, 'yyyy-MM-dd'); }
function time_() { return Utilities.formatDate(new Date(), CONFIG.TZ, 'HH:mm'); }

function str_(v, n) {
  let s = String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, ' ');
  s = s.replace(/[^\s@'"<>()]+@[^\s@'"<>()]+\.[a-z]{2,}/gi, '[email]').replace(/[A-Za-z0-9_\-]{28,}/g, '[id]').replace(/\d{5,}/g, '#');
  if (s.length > n) s = s.slice(0, n - 1) + '…';
  return s;
}
function cell_(v) { const s = String(v); return /^[=+\-@\t\r]/.test(s) ? "'" + s : s; }

/** Validates and re-cleans an incoming report. Returns null for anything that is not one. */
function clean_(body) {
  if (!body || body.length > CONFIG.MAX_BODY) return null;
  let r;
  try { r = JSON.parse(body); } catch (e) { return null; }
  if (!r || typeof r !== 'object' || r.o !== CONFIG.APP_ORIGIN || !KINDS[r.k]) return null;
  const m = str_(r.m, 300).replace(/\d+(?:[.,٫]\d+)*/g, '#').replace(/[٠-٩]+/g, '#').trim();
  if (!m) return null;
  return {
    k: r.k, m: m, s: str_(r.s, 120), l: Math.max(0, Math.min(1e6, Math.floor(+r.l || 0))),
    p: str_(r.p, 120).replace(/[?#].*$/, ''), b: str_(r.b, 60), a: ['web', 'android', 'installed'].indexOf(r.a) >= 0 ? r.a : 'web',
    v: str_(r.v, 12), st: str_(r.st, 900)
  };
}
function signature_(r) {
  const raw = [r.k, r.m, r.s, r.l].join('|');
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, raw, Utilities.Charset.UTF_8)).slice(0, 16);
}

function sheet_() {
  const id = props_().getProperty(CONFIG.SHEET_PROP);
  if (!id) return null;
  const sh = SpreadsheetApp.openById(id).getSheets()[0];
  return sh;
}

/** Today's bookkeeping: signature -> sheet row, plus counters. Reset every Cairo day. */
function state_() {
  let st = null;
  try { st = JSON.parse(props_().getProperty(CONFIG.DAY_PROP) || 'null'); } catch (e) { st = null; }
  if (!st || st.day !== day_()) st = { day: day_(), rows: {}, stored: 0, dropped: 0, alerts: 0, total: 0 };
  return st;
}
function save_(st) { props_().setProperty(CONFIG.DAY_PROP, JSON.stringify(st)); }

function alertText_(r) {
  return 'دهبولوجي: خطأ جديد عند مستخدم\n' +
    'النوع: ' + KINDS[r.k] + '\n' +
    'الصفحة: ' + (r.p || '-') + '\n' +
    'الرسالة: ' + r.m + '\n' +
    (r.s ? 'الملف: ' + r.s + (r.l ? ' سطر ' + r.l : '') + '\n' : '') +
    'المتصفح: ' + r.b + (r.a !== 'web' ? ' (' + (r.a === 'android' ? 'تطبيق أندرويد' : 'متثبت على الشاشة') + ')' : '') + '\n' +
    'نسخة الموقع: ' + (r.v || '-');
}
function notify_(text) {
  const p = props_(), token = p.getProperty('telegram_bot_token'), chat = p.getProperty('telegram_chat_id');
  if (token && chat) {
    try {
      const res = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
        method: 'post', contentType: 'application/json', muteHttpExceptions: true,
        payload: JSON.stringify({ chat_id: chat, text: text, disable_web_page_preview: true })
      });
      if (res.getResponseCode() === 200) return 'telegram';
    } catch (e) { /* fall back to email */ }
  }
  try {
    const me = Session.getEffectiveUser().getEmail();
    if (me) { MailApp.sendEmail(me, 'دهبولوجي - خطأ جديد عند مستخدم', text); return 'email'; }
  } catch (e) {}
  return '';
}

function record_(r) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const st = state_(), sig = signature_(r), sh = sheet_();
    st.total += 1;
    if (!sh) { save_(st); return 'unconfigured'; }
    const row = st.rows[sig];
    if (row) {                                     // seen today: just count it
      const c = sh.getRange(row, 3, 1, 2);
      const v = c.getValues()[0];
      c.setValues([[time_(), (+v[1] || 0) + 1]]);
      save_(st); return 'counted';
    }
    if (st.stored >= CONFIG.DAILY_CAP) { st.dropped += 1; save_(st); return 'cap'; }
    sh.appendRow([day_(), time_(), time_(), 1, KINDS[r.k], r.m, r.s, r.l || '', r.p, r.b, r.a, r.v, r.st].map(cell_));
    st.rows[sig] = sh.getLastRow(); st.stored += 1;
    let alerted = false;
    if (st.alerts < CONFIG.ALERT_CAP) { st.alerts += 1; alerted = true; }
    save_(st);
    if (alerted) notify_(alertText_(r) + (st.alerts === CONFIG.ALERT_CAP ? '\n\n(ده آخر تنبيه النهارده، الباقي في الشيت)' : ''));
    return 'new';
  } finally {
    lock.releaseLock();
  }
}

function doPost(e) {
  try {
    const r = clean_(e && e.postData && e.postData.contents);
    if (r) record_(r);
  } catch (err) { /* never echo details back */ }
  return ContentService.createTextOutput('ok');
}

/** Health probe: shows the endpoint is live and today's totals, never any report content. */
function doGet() {
  const st = state_();
  return ContentService.createTextOutput(JSON.stringify({
    ok: Boolean(props_().getProperty(CONFIG.SHEET_PROP)), version: CONFIG.VERSION, day: st.day,
    total: st.total, distinct: st.stored, dropped: st.dropped
  })).setMimeType(ContentService.MimeType.JSON);
}

/** Run ONCE from the editor: creates the sheet in the owner's Drive and sends a test alert. */
function setup() {
  const p = props_();
  if (!p.getProperty(CONFIG.SHEET_PROP)) {
    const ss = SpreadsheetApp.create('دهبولوجي - أعطال المستخدمين');
    const sh = ss.getSheets()[0];
    sh.setRightToLeft(true);
    sh.appendRow(HEAD); sh.setFrozenRows(1);
    p.setProperty(CONFIG.SHEET_PROP, ss.getId());
  }
  const via = notify_('دهبولوجي: متابعة الأعطال اشتغلت. أي خطأ جديد عند مستخدم هيوصلك هنا.');
  Logger.log('Sheet: ' + SpreadsheetApp.openById(p.getProperty(CONFIG.SHEET_PROP)).getUrl() + ' | test alert via: ' + (via || 'FAILED'));
}
