/* Zakat page: collects the user's facts and shows the Al-Azhar / Dar al-Ifta result (zakat.js + zakat-view.js). */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var Z = window.DHB_ZAKAT, V = window.DHB_ZAKAT_VIEW;
  var DIG = { '٠': 0, '١': 1, '٢': 2, '٣': 3, '٤': 4, '٥': 5, '٦': 6, '٧': 7, '٨': 8, '٩': 9, '۰': 0, '۱': 1, '۲': 2, '۳': 3, '۴': 4, '۵': 5, '۶': 6, '۷': 7, '۸': 8, '۹': 9 };
  var num = function (v) { var s = String(v || '').replace(/[٠-٩۰-۹]/g, function (c) { return DIG[c]; }).replace(/[٫,]/g, '.').replace(/\s/g, ''); return /^\d*\.?\d+$/.test(s) ? Number(s) : NaN; };
  var TYPES = [['jewelry', 'مشغولات (حليّ)'], ['bar', 'سبيكة'], ['coin', 'جنيه ذهب'], ['scrap', 'كسر ذهب للبيع'], ['broken', 'حليّ مكسور']];
  var n = 0;
  function opts(list, sel) { return list.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === sel ? ' selected' : '') + '>' + o[1] + '</option>'; }).join(''); }
  // Two-choice questions as the same segmented buttons used in «دهبي»; the value sits in a hidden input read like before.
  function seg(f, list) { return '<input type="hidden" data-f="' + f + '"><div class="sg" role="group">' + list.map(function (o) { return '<button type="button" data-seg="' + f + '" data-v="' + o[0] + '" aria-pressed="false">' + o[1] + '</button>'; }).join('') + '</div>'; }
  function setSeg(scope, f, v) { var i = scope.querySelector('[data-f=' + f + ']') || $(f); if (!i) return; i.value = v; [].forEach.call(scope.querySelectorAll('[data-seg=' + f + ']'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === v)); }); }
  document.addEventListener('click', function (e) { var b = e.target.closest('[data-seg]'); if (!b) return; var scope = b.closest('.row') || document; setSeg(scope, b.dataset.seg, b.getAttribute('aria-pressed') === 'true' ? '' : b.dataset.v); var r = b.closest('.row'); if (r) sync(r); });
  // Dates as day / month / year boxes plus the calendar button, same as «دهبي». The ISO value sits in a hidden input read like before.
  var CAL = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>';
  function dateBox(attr, label) {
    return '<input type="hidden" ' + attr + '><div class="date" role="group" aria-label="' + label + '">' +
      [['d', 'يوم', 2], ['m', 'شهر', 2], ['y', 'سنة', 4]].map(function (p) { return '<div><span class="lab" style="min-height:0">' + p[1] + '</span><input class="in" data-part="' + p[0] + '" aria-label="' + p[1] + ' — ' + label + '" inputmode="numeric" maxlength="' + p[2] + '" placeholder="' + p[1] + '" autocomplete="off"></div>'; }).join('') +
      '<label class="cal" aria-label="اختار ' + label + ' من التقويم">' + CAL + '<input type="date" data-cal tabindex="-1" aria-hidden="true"></label></div><p class="x-ferr" data-derr hidden></p>';
  }
  function dateHidden(box) { return box.previousElementSibling; }
  function readDate(box) {
    var g = function (k) { return String(box.querySelector('[data-part=' + k + ']').value).replace(/[٠-٩]/g, function (c) { return DIG[c]; }).trim(); };
    var d = g('d'), m = g('m'), y = g('y'), err = box.nextElementSibling, iso = '', bad = '';
    if (d || m || y) {
      var dt = new Date(Date.UTC(+y, +m - 1, +d));
      if (!/^\d{4}$/.test(y) || !/^\d+$/.test(d) || !/^\d+$/.test(m)) bad = (d && m && y.length === 4) ? 'اكتب التاريخ بأرقام بس.' : '';
      else if (dt.getUTCFullYear() !== +y || dt.getUTCMonth() !== +m - 1 || dt.getUTCDate() !== +d) bad = 'التاريخ ده مش موجود. راجع اليوم والشهر.';
      else { iso = y + '-' + ('0' + m).slice(-2) + '-' + ('0' + d).slice(-2); if (iso > today()) { bad = 'التاريخ ده لسه مجاش. راجع السنة.'; iso = ''; } }
    }
    dateHidden(box).value = iso; err.hidden = !bad; err.textContent = bad;
  }
  function setDate(box, iso) { var p = String(iso || '').split('-'); box.querySelector('[data-part=d]').value = p[2] ? +p[2] : ''; box.querySelector('[data-part=m]').value = p[1] ? +p[1] : ''; box.querySelector('[data-part=y]').value = p[0] || ''; readDate(box); }
  document.addEventListener('input', function (e) { var b = e.target.closest('#zk .date'); if (b && e.target.dataset.part) readDate(b); });
  document.addEventListener('change', function (e) { if (e.target.matches('#zk [data-cal]') && e.target.value) setDate(e.target.closest('.date'), e.target.value); });
  document.addEventListener('click', function (e) { if (e.target.matches('#zk [data-cal]')) { try { e.target.showPicker && e.target.showPicker(); } catch (_) {} } });
  function addRow(pre) {
    n++; var d = document.createElement('div'); d.className = 'row'; d.dataset.id = 'p' + n;
    d.innerHTML = '<div class="rh"><span data-t></span><button type="button" class="del" data-del>احذف</button></div>' +
      '<div class="g4"><div><span class="lab">النوع</span><select class="in" data-f="type" aria-label="نوع القطعة">' + opts(TYPES, 'jewelry') + '</select></div>' +
      '<div><span class="lab">العيار</span><select class="in" data-f="karat" aria-label="العيار">' + opts([['24', '24'], ['22', '22'], ['21', '21'], ['18', '18']], '21') + '</select></div>' +
      '<div><span class="lab">الوزن (جرام)</span><input class="in" data-f="grams" aria-label="الوزن بالجرام" inputmode="decimal" placeholder="مثال: 12.5"></div>' +
      '</div><div class="dt"><span class="lab">تاريخ الشراء</span>' + dateBox('data-f="date"', 'تاريخ الشراء') + '</div>' +
      '<div data-j><span class="lab gl">نية الشراء</span>' + seg('purpose', [['adornment', 'زينة ولبس'], ['saving', 'ادخار']]) +
      '<div data-a hidden><span class="lab gl">في حد الزينة المعتاد من غير إسراف؟</span>' + seg('custom', [['yes', 'أيوه'], ['no', 'لا، أكتر من المعتاد']]) +
      '<span class="lab gl">لو غيّرت النية للادخار بعد كده، إمتى؟ (سيبها فاضية لو محصلش)</span>' + dateBox('data-f="change"', 'تاريخ تغيير النية') + '</div></div>';
    d.querySelector('[data-t]').textContent = 'القطعة ' + n + (pre && pre.label ? ' • ' + pre.label : '');
    if (pre) { d.dataset.wallet = '1'; ['type', 'karat', 'grams', 'date', 'purpose'].forEach(function (k) { if (pre[k] != null && pre[k] !== '') { if (k === 'purpose') setSeg(d, k, String(pre[k])); else if (k === 'date') setDate(d.querySelector('[data-f=date]').nextElementSibling, String(pre[k])); else d.querySelector('[data-f=' + k + ']').value = String(pre[k]); } }); }
    $('zkRows').append(d); sync(d);
  }
  // Pieces from «دهبي»: read once from the signed-in account, filled into the rows for review. Nothing is saved back.
  var src = document.currentScript && document.currentScript.src;
  var SESSION = 'dahabology.session.v1';
  function fromWallet() {
    var btn = $('zkFromWallet'), msg = $('zkWalletMsg'); btn.disabled = true; msg.textContent = 'بنجيب قطعك من دهبي…';
    import(new URL('account.js' + new URL(src).search, src).href).then(function (A) {
      return A.validateSession().then(function () {
        var u = A.currentUser();
        if (!u || !u.emailVerified) throw { ar: 'سجّل الدخول الأول من صفحة حسابي، وبعدين ارجع هنا.' };
        return A.loadDoc('gold/items');
      });
    }).then(function (d) {
      var list = (d && Array.isArray(d.items) ? d.items : []).filter(function (i) { return i && Number(i.grams) > 0 && [18, 21, 22, 24].indexOf(Number(i.karat)) >= 0; });
      if (!list.length) { msg.textContent = 'مفيش قطع ذهب في دهبي لسه.'; return; }
      [].forEach.call(document.querySelectorAll('#zkRows .row'), function (r) { if (r.dataset.wallet || !r.querySelector('[data-f=grams]').value) r.remove(); });
      n = document.querySelectorAll('#zkRows .row').length;
      list.forEach(function (i) { addRow({ label: i.label, type: ['bar', 'coin', 'jewelry', 'scrap'].indexOf(i.type) >= 0 ? i.type : 'jewelry', karat: Number(i.karat), grams: i.grams, date: i.purchaseDate || '', purpose: i.purpose || '' }); });
      var miss = list.filter(function (i) { return i.type === 'jewelry' && !i.purpose; }).length;
      msg.textContent = 'اتجاب ' + list.length + ' قطعة من دهبي. راجعها' + (miss ? '، وحدد نية الشراء لـ ' + miss + ' مصوغات' : '') + '، وبعدين اضغط «احسب». مفيش حاجة بتتغيّر في دهبي.';
    }).catch(function (e) { msg.textContent = (e && e.ar) || 'تعذّر جلب قطعك من دهبي. حاول تاني.'; })
      .then(function () { btn.disabled = false; });
  }
  function sync(d) {
    var t = d.querySelector('[data-f=type]').value, p = d.querySelector('[data-f=purpose]').value;
    d.querySelector('[data-j]').hidden = t !== 'jewelry'; d.querySelector('[data-a]').hidden = !(t === 'jewelry' && p === 'adornment');
  }
  function items() {
    return [].map.call(document.querySelectorAll('#zkRows .row'), function (d) {
      var f = function (k) { return d.querySelector('[data-f=' + k + ']').value; };
      var it = { id: d.dataset.id, type: f('type'), karat: f('karat'), grams: num(f('grams')), purchaseDate: f('date') };
      if (it.type === 'jewelry') {
        it.purpose = f('purpose') || undefined;
        if (it.purpose === 'adornment') { var c = f('custom'); if (c) it.withinCustomary = c === 'yes'; if (f('change')) it.purposeChangeDate = f('change'); }
      }
      return it;
    });
  }
  function today() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date()); }
  function calc() {
    var cash = num($('zkCash').value), st = $('zkStayed').value, labels = {};
    [].forEach.call(document.querySelectorAll('#zkRows .row'), function (d, i) { labels[d.dataset.id] = 'القطعة ' + (i + 1); });
    var r = Z.zakatAzhar(items(), {
      asOf: today(), goldPricePerGram24: num($('zkPrice24').value), otherZakatableNet: isNaN(cash) ? ($('zkCash').value.trim() ? NaN : 0) : cash,
      nisabReachedOn: $('zkNisab').value || undefined, stayedAboveNisab: st === 'yes' ? true : st === 'no' ? false : undefined,
      earlierYears: $('zkEarlier').value || undefined
    });
    var out = $('zkOut'); out.innerHTML = V.azharHtml(r, labels); out.hidden = false; out.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  // The «reached nisab on» date uses the same day / month / year boxes; its hidden input keeps the old id.
  (function () { var h = document.querySelector('#zk [data-nisab]'); if (!h) return; h.outerHTML = dateBox('id="zkNisab"', 'تاريخ الوصول للنصاب'); })();
  $('zkAdd').addEventListener('click', function () { addRow(); });
  if ($('zkFromWallet')) { var has = false; try { has = !!localStorage.getItem(SESSION); } catch (_) {} $('zkFromWallet').hidden = false; $('zkFromWallet').addEventListener('click', function () { if (!has) { $('zkWalletMsg').innerHTML = ''; var a = document.createElement('a'); a.href = (window.DHB_BASE || '/') + 'account-preview/?next=wallet'; a.textContent = 'سجّل الدخول'; $('zkWalletMsg').append(a, ' علشان نجيب قطعك من دهبي.'); return; } fromWallet(); }); }
  $('zkRows').addEventListener('change', function (e) { var d = e.target.closest('.row'); if (d) sync(d); });
  $('zkRows').addEventListener('click', function (e) { if (e.target.closest('[data-del]')) e.target.closest('.row').remove(); });
  $('zkCash').addEventListener('input', function () { $('zkNisabL').hidden = !(num($('zkCash').value) > 0); });
  $('zkCalc').addEventListener('click', calc);
  addRow();
  // Price: latest local 24k sell from the published snapshot, only if it passes the 24-hour quote gate.
  fetch((window.DHB_DATA || 'data/') + 'quotes.json?t=' + Date.now()).then(function (r) { return r.json(); }).then(function (j) {
    var Q = window.DHB_QUOTE, g = Q ? Q.withLocal(j).sources.isagha : j.sources && j.sources.isagha, v = g && g['24'] && g['24'].sell;
    if (Q && Q.assess(g).usable && v > 0) { $('zkPrice24').value = v; $('zkPrice').textContent = 'سعر عيار 24 (بيع): ' + v.toLocaleString('en-US') + ' جنيه، ' + Q.when(g.sourceTime) + ' بتوقيت القاهرة. الزكاة تُحسب بسعر يوم إخراجها، ويمكنك تعديله.'; }
    else $('zkPrice').textContent = 'لا يوجد سعر حديث الآن؛ اكتب سعر جرام عيار 24 بنفسك.';
  }).catch(function () { $('zkPrice').textContent = 'تعذر تحميل السعر؛ اكتب سعر جرام عيار 24 بنفسك.'; });
})();
