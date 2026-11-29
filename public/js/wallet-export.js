/* Wallet export: one CSV file of exactly what the wallet lists (account + device pieces),
   downloaded through a Blob URL and a synthetic anchor. Rules kept from the ledger:
   blank means not recorded (never zero), the paid total is copied as saved, no auth token
   or image data ever leaves the page. Sharing is optional: a second button appears only when the
   browser can share a file, and it runs only on the user's own tap (cancel is silent). */
(function () {
  'use strict';
  const TYPES = { bar: 'سبيكة', coin: 'جنيه', jewelry: 'مصوغات', scrap: 'كسر' };
  const STONES = { with: 'بفصوص', without: 'بدون فصوص' };
  const PURPOSES = { adornment: 'زينة', saving: 'ادخار' };
  const HEADERS = ['القطعة', 'النوع', 'العيار', 'الوزن (جرام)', 'تاريخ الشراء', 'المدفوع (جنيه)', 'المصنعية', 'الضريبة', 'الدمغة', 'الفصوص', 'المصدر', 'رقم الفاتورة', 'الغرض'];
  function cell(v) {
    if (v === undefined || v === null || v === '') return '';
    let s = String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // spreadsheet formula guard: never emit an executable cell
    if (/[",\n\r]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  }
  function rowOf(it) {
    const r = it.rec || {};
    const grams = Number.isFinite(it.g) ? it.g : (Number.isFinite(r.grams) ? r.grams : '');
    const paid = Number.isFinite(it.paid) ? it.paid : (Number.isFinite(r.paid) ? r.paid : '');
    return [it.note || r.label || '', TYPES[r.type] || '', it.k || (r.karat || ''), grams,
      r.purchaseDate || '', paid, r.making, r.tax, r.stamp, STONES[r.stones] || '',
      it.where === 'device' ? 'على الجهاز' : 'في الحساب', r.invoiceId || '', PURPOSES[r.purpose] || ''].map(cell).join(',');
  }
  function buildCsv(items, day) {
    const lines = [HEADERS.map(cell).join(',')];
    (Array.isArray(items) ? items : []).forEach(it => lines.push(rowOf(it)));
    lines.push('');
    lines.push([cell('دهبولوجي — نسخة من دهبي بتاريخ ' + day), cell('الخانة الفارغة تعني غير مسجلة، وليست صفرًا. الأرقام كما حُفظت بدون إعادة حساب.')].join(','));
    return '﻿' + lines.join('\r\n');
  }

  /* Restore: read a file made by the export above back into account records. Nothing is saved here;
     the page shows what will be added and the user confirms. Blank stays unknown (never zero). */
  function parseCsv(text) {
    const rows = []; let row = [], f = '', q = false, i = 0; text = String(text || '').replace(/^﻿/, '');
    for (; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
      else f += c;
    }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    return rows;
  }
  const back = obj => Object.keys(obj).reduce((m, k) => (m[obj[k]] = k, m), {});
  const TYPE_OF = back(TYPES), STONE_OF = back(STONES), PURPOSE_OF = back(PURPOSES);
  const plain = v => { v = String(v == null ? '' : v).trim(); return /^'[=+\-@\t\r]/.test(v) ? v.slice(1) : v; };
  const amount = v => { v = plain(v).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٬,\s]/g, '').replace('٫', '.'); return /^\d+(\.\d+)?$/.test(v) ? Number(v) : NaN; };
  // Same content -> same id, so restoring the same file twice adds nothing the second time.
  function idOf(r) { const s = [r.label, r.type, r.karat, r.grams, r.purchaseDate, r.paid, r.invoiceId || ''].join('|'); let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return 'restore-' + h.toString(36) + '-' + s.length.toString(36); }
  function parseBackup(text) {
    const rows = parseCsv(text), head = (rows[0] || []).map(plain), col = name => head.indexOf(name);
    if (col('العيار') < 0 || col('الوزن (جرام)') < 0) return { error: 'الملف ده مش نسخة من دهبي. اختار الملف اللي نزّلته من زر «نزّل نسخة من دهبي».' };
    const items = [], skipped = [];
    rows.slice(1).forEach((r, n) => {
      const get = name => (col(name) < 0 ? '' : plain(r[col(name)]));
      if (r.every(x => !plain(x)) || /^دهبولوجي/.test(plain(r[0]))) return;
      const line = n + 2, label = get('القطعة').slice(0, 40), karat = Number(get('العيار')), grams = amount(get('الوزن (جرام)'));
      const type = TYPE_OF[get('النوع')], date = get('تاريخ الشراء'), paidRaw = get('المدفوع (جنيه)'), paid = amount(paidRaw);
      const why = ![18, 21, 24].includes(karat) ? 'العيار مش 18 أو 21 أو 24' : !(grams > 0) ? 'الوزن مش مكتوب صح'
        : !type ? 'النوع مش مكتوب' : !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)) ? 'تاريخ الشراء مش مكتوب'
        : paidRaw && !(paid >= 0) ? 'المبلغ المدفوع مش مكتوب صح' : '';
      if (why) { skipped.push({ line, label, why }); return; }
      const rec = { label, type, karat, grams, purchaseDate: date };
      if (paid >= 0) rec.paid = paid;
      [['making', 'المصنعية'], ['tax', 'الضريبة'], ['stamp', 'الدمغة']].forEach(([k, h]) => { const v = amount(get(h)); if (v >= 0) rec[k] = v; });
      const st = STONE_OF[get('الفصوص')]; if (st) rec.stones = st; else if (type === 'bar' || type === 'coin') rec.stones = 'without';
      const pu = PURPOSE_OF[get('الغرض')]; if (pu) rec.purpose = pu;
      const inv = get('رقم الفاتورة'); if (/^[\w-]{1,80}$/.test(inv)) rec.invoiceId = inv;
      rec.id = idOf(rec); items.push(rec);
    });
    return { items, skipped };
  }
  // Pieces already in the account (same id, or the same karat, weight, date, type and price) are left out.
  function planRestore(existing, items) {
    const list = Array.isArray(existing) ? existing : [], key = i => [i.type, Number(i.karat), Number(i.grams), i.purchaseDate, Number.isFinite(i.paid) ? i.paid : ''].join('|');
    const ids = new Set(list.map(i => i && i.id)), keys = new Set(list.filter(Boolean).map(key)), add = [], same = [];
    items.forEach(i => { if (ids.has(i.id) || keys.has(key(i))) same.push(i); else { add.push(i); ids.add(i.id); keys.add(key(i)); } });
    return { add, same };
  }
  const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
  const filename = day => 'dahabology-wallet-' + day + '.csv';
  if (typeof module !== 'undefined') module.exports = { buildCsv, filename, cell, snapshot, parseCsv, parseBackup, planRestore };
  if (typeof window !== 'undefined') window.DHB_RESTORE = { parseBackup, planRestore };
  if (typeof document === 'undefined' || !document.getElementById('walExport')) return;
  const btn = document.getElementById('walExport');
  // Messages sit right under the two buttons (walExportMsg); walMsg under the form is only a fallback.
  const say = (t, info) => { const m = document.getElementById('walExportMsg') || document.getElementById('walMsg'); if (m) { m.textContent = t || ''; m.className = 'x-msg' + (t && !info ? ' err' : ''); } };
  const deviceItems = () => {
    try {
      const v = JSON.parse(localStorage.getItem('dhb-wallet-v1'));
      return Array.isArray(v) ? v.filter(i => i && Number.isFinite(i.g) && i.g > 0 && Number.isFinite(i.paid) && i.paid >= 0) : [];
    } catch (_) { return []; }
  };
  // Items at click time: account pieces first, then device pieces not already in the account.
  function snapshot() {
    const cloudRef = window.DHB_CLOUD_ITEMS, cloudSnap = Array.isArray(cloudRef) ? cloudRef : [];
    const ids = new Set(cloudSnap.map(i => i.id));
    return { cloudRef, items: cloudSnap.map(i => Object.assign({}, i, { where: 'account' }))
      .concat(deviceItems().filter(i => !ids.has(i.id)).map(i => Object.assign({}, i, { where: 'device' }))) };
  }
  btn.addEventListener('click', () => {
    // If the account identity changes before the download fires, abort with no file.
    const { cloudRef, items } = snapshot();
    if (!items.length) { say('مفيش قطع تتصدّر لسه.'); return; }
    const day = today();
    const blob = new Blob([buildCsv(items, day)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    if (window.DHB_CLOUD_ITEMS !== cloudRef) { URL.revokeObjectURL(url); say('الحساب اتغيّر أثناء التصدير. ما نزلش أي ملف؛ جرّب تاني.'); return; }
    const a = document.createElement('a');
    a.href = url; a.download = filename(day); a.rel = 'noopener';
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    // The click only requests the download; the browser gives no completion signal here, so do not say it finished.
    say('اتطلب تنزيل الملف. لو ما ظهرش، شوف ملفات التنزيل في جهازك.', true);
  });
  // Optional share: shown only if this browser can share a CSV file. Never runs without a tap.
  const sbtn = document.getElementById('walShare');
  const canShareCsv = () => {
    try { return !!(sbtn && typeof File === 'function' && navigator.share && navigator.canShare && navigator.canShare({ files: [new File(['x'], 'x.csv', { type: 'text/csv' })] })); } catch (_) { return false; }
  };
  if (canShareCsv()) {
    sbtn.hidden = false;
    sbtn.addEventListener('click', async () => {
      const { cloudRef, items } = snapshot();
      if (!items.length) { say('مفيش قطع تتصدّر لسه.'); return; }
      const day = today();
      const file = new File([buildCsv(items, day)], filename(day), { type: 'text/csv' });
      if (window.DHB_CLOUD_ITEMS !== cloudRef) { say('الحساب اتغيّر أثناء التصدير. ما اتشاركش أي ملف؛ جرّب تاني.'); return; }
      try { await navigator.share({ files: [file], title: 'نسخة من دهبي' }); say(''); } // cancel and success stay silent
      catch (e) { if (!e || e.name !== 'AbortError') say('ما اتشاركش الملف. استخدم زر التنزيل.'); else say(''); }
    });
  }
})();
