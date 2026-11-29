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
  function addRow() {
    n++; var d = document.createElement('div'); d.className = 'row'; d.dataset.id = 'p' + n;
    d.innerHTML = '<b>القطعة ' + n + '</b>' +
      '<div class="grid"><label>النوع<select data-f="type">' + opts(TYPES, 'jewelry') + '</select></label>' +
      '<label>العيار<select data-f="karat">' + opts([['24', '24'], ['22', '22'], ['21', '21'], ['18', '18']], '21') + '</select></label>' +
      '<label>الوزن بالجرام<input data-f="grams" inputmode="decimal"></label>' +
      '<label>تاريخ الشراء<input data-f="date" type="date"></label></div>' +
      '<div data-j><label>نية الشراء<select data-f="purpose"><option value="">اختر</option><option value="adornment">للزينة واللبس</option><option value="saving">للادخار</option></select></label>' +
      '<div data-a hidden><label>هل هو في حد الزينة المعتاد بلا إسراف؟<select data-f="custom"><option value="">اختر</option><option value="yes">نعم</option><option value="no">لا، أكثر من المعتاد</option></select></label>' +
      '<label>لو غيّرت نيتك بعد ذلك إلى الادخار، متى؟ (اتركه فارغاً إن لم يحدث)<input data-f="change" type="date"></label></div></div>' +
      '<div class="acts"><button type="button" class="x-btn ghost" data-del>حذف</button></div>';
    $('zkRows').append(d); sync(d);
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
      asOf: today(), goldPricePerGram24: num($('zkPrice24').value), otherZakatableNet: isNaN(cash) ? NaN : cash,
      nisabReachedOn: $('zkNisab').value || undefined, stayedAboveNisab: st === 'yes' ? true : st === 'no' ? false : undefined,
      earlierYears: $('zkEarlier').value || undefined
    });
    var out = $('zkOut'); out.innerHTML = V.azharHtml(r, labels); out.hidden = false; out.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  $('zkAdd').addEventListener('click', addRow);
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
