/* Silver: global spot (USD per troy ounce, same provider and freshness rule as the gold ounce) and, only when the price file carries it, the local Egypt table. Nothing here converts global silver into an Egyptian price. */
(function (root, factory) { const api = factory(); if (typeof module !== 'undefined') module.exports = api; if (typeof window !== 'undefined') { window.DHB_SILVER = api; api.mount(); } })(this, function () {
  'use strict';
  const OUNCE = 31.1034768, MAX = 86400000;
  const iso = v => typeof v === 'string' && /T.*(?:Z|[+-]\d{2}:\d{2})$/.test(v) && Number.isFinite(Date.parse(v));
  // Global silver: accept only a USD quote for XAG with a valid, recent provider time.
  function globalSilver(body, now = Date.now()) {
    if (!body || body.symbol !== 'XAG' || (body.currency && body.currency !== 'USD')) return null;
    const p = Number(body.price), t = iso(body.updatedAt) ? Date.parse(body.updatedAt) : NaN;
    if (!(p > 0) || !Number.isFinite(t) || t > now + 120000 || now - t > MAX) return null;
    return { ozUSD: p, gramUSD: p / OUNCE, sourceTime: body.updatedAt };
  }
  const GRADES = ['999', '925', '900', '800', '600'];
  // Local silver rows from the price file. Needs status available, a valid source time within 24 hours and positive numbers.
  function localSilver(q, now = Date.now()) {
    const t = iso(q && q.sourceTime) ? Date.parse(q.sourceTime) : NaN;
    if (!q || q.status !== 'available' || !Number.isFinite(t) || t > now + 120000 || now - t > MAX || !q.grades || q.currency !== 'EGP' || q.unit !== 'gram' || typeof q.unitBasis !== 'string') return null;
    const rows = GRADES.filter(g => q.grades[g] && q.grades[g].sell > 0 && q.grades[g].buy > 0).map(g => ({ grade: g, buy: q.grades[g].buy, sell: q.grades[g].sell }));
    return rows.length ? { rows, sourceTime: q.sourceTime } : null;
  }
  const when = v => new Date(v).toLocaleString('ar-EG-u-nu-latn', { timeZone: 'Africa/Cairo', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const nf = (v, d = 2) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  function mount() {
    const $ = id => document.getElementById(id); if (!$('silverGlobal')) return;
    let local = null, glob = null, tried = false;
    function render() {
      const g = $('silverGlobal'); g.replaceChildren();
      if (glob) { const b = document.createElement('b'); b.textContent = nf(glob.ozUSD) + ' دولار للأونصة'; const s = document.createElement('small'); s.textContent = '≈ ' + nf(glob.gramUSD, 3) + ' دولار للجرام • ' + when(glob.sourceTime) + ' (القاهرة)'; g.append(b, document.createElement('br'), s); }
      else g.textContent = tried ? 'السعر العالمي للفضة غير متاح الآن أو أقدم من 24 ساعة.' : 'تحميل…';
      const l = $('silverLocal'); l.replaceChildren(); const lc = local && localSilver(local);
      const brief=$('silverLocalBrief'), row=lc?.rows.find(r=>r.grade==='999');
      if(brief){brief.replaceChildren();if(row){const p=document.createElement('div');p.className='silver-brief';[['سعر البيع لك',row.sell],['التاجر يشتري منك',row.buy]].forEach(([l,v])=>{const c=document.createElement('div');const s=document.createElement('span');s.textContent=l;const b=document.createElement('b');b.textContent=nf(v);c.append(s,b);p.append(c);});const n=document.createElement('p');n.className='x-note';n.textContent='فضة 999 • جنيه للجرام • آي صاغة • '+when(lc.sourceTime);brief.append(p,n);}else brief.textContent='المحلي غير متاح أو أقدم من 24 ساعة؛ لا تحويل من العالمي';}
      if (lc) {
        const t = document.createElement('table'); t.className = 'silver-t';
        const h = t.insertRow(); ['العيار', 'شراء (جنيه/جرام)', 'بيع (جنيه/جرام)'].forEach(x => { const c = document.createElement('th'); c.textContent = x; h.append(c); });
        lc.rows.forEach(r => { const tr = t.insertRow(); [r.grade, nf(r.buy), nf(r.sell)].forEach(x => tr.insertCell().textContent = x); });
        const n = document.createElement('p'); n.className = 'x-note'; n.textContent = 'تاجر محلي واحد (آي صاغة) • ' + when(lc.sourceTime) + ' (القاهرة) • بدون مصنعية • وحدة الجرام مستنتجة';
        const d = document.createElement('details'); d.className = 'x-more'; const sm = document.createElement('summary'); sm.textContent = 'تفاصيل المصدر'; const dp = document.createElement('p'); dp.className = 'x-note'; dp.textContent = 'الوحدة (جرام) غير مكتوبة في صفحة المصدر، واتقارنت بصف الجنيه الفضة في نفس الصفحة. ده سعر مصدر واحد فقط.'; d.append(sm, dp); n.append(d);
        l.append(t, n);
      } else l.textContent = local && local.status === 'available' ? 'آخر سعر محلي للفضة أقدم من 24 ساعة أو غير صالح، فمش معروض كسعر حالي.' : local ? 'سعر الفضة المحلي غير متاح الآن. مش هنحوّل السعر العالمي ونسميه سعر محلي.' : 'سعر الفضة في السوق المصري لسه مش في ملف الأسعار، فمش هنحوّل السعر العالمي ونسميه سعر محلي.';
    }
    window.addEventListener('gold-board-updated', e => { local = e.detail && e.detail.sources && e.detail.sources.isagha_silver; render(); });
    const load = () => fetch('https://api.gold-api.com/price/XAG', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(b => { glob = globalSilver(b); }).catch(() => { glob = null; }).then(() => { tried = true; render(); });
    load(); setInterval(load, 60000); render();
  }
  return { globalSilver, localSilver, mount };
});
