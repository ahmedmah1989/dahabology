/* Dahabology zakat engine: PREPARATION ONLY. Not wired into any page, not published, not a religious ruling.
 * It FAILS CLOSED: there are no default methods. Any unresolved applicability, hawl origin, additions method
 * or asset aggregation returns status 'blocked' with the reasons and NO due date or amount.
 * Dates are 'YYYY-MM-DD' (Gregorian). The hawl is counted in Hijri (Umm al-Qura, a civil calendar). */
(function (root) {
  'use strict';
  const FMT = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'UTC' });
  const DAY = 86400000, RATE = 0.025, SIGHTING_MARGIN_DAYS = 2;
  const KARAT = { '24': 1, '22': 22 / 24, '21': 21 / 24, '18': 18 / 24 };
  const NISAB = [85, 91.6, 92];
  const NISAB_BASIS = { '24k-elewa': 85, '21k-azhar': 85 * 21 / 24 };  // grams of pure gold     // grams pure gold: ZATCA / Saudi Permanent Committee / Ibn Baz. Caller must choose.

  const parse = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '')); if (!m) return null; const t = Date.UTC(+m[1], +m[2] - 1, +m[3]); const d = new Date(t); return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? t : null; };
  const iso = t => new Date(t).toISOString().slice(0, 10);

  function toHijri(s) {
    const t = parse(s); if (t === null) return null;
    const o = {}; FMT.formatToParts(new Date(t)).forEach(p => { if (p.type === 'year' || p.type === 'month' || p.type === 'day') o[p.type[0]] = +p.value; });
    return o.y ? o : null;
  }
  /** Same Hijri month and day in the following Hijri year. If that day does not exist (e.g. day 30 in a 29-day month)
   *  returns null: no source we found says which day applies, so callers must treat it as unresolved. */
  function hawlEnd(s) {
    const t = parse(s), h = toHijri(s); if (t === null || !h) return null;
    for (let i = 345; i <= 360; i++) { const c = toHijri(iso(t + i * DAY)); if (c.y === h.y + 1 && c.m === h.m && c.d === h.d) return iso(t + i * DAY); }
    return null;
  }

  /** Most recent day on or before t (ms) that is Hijri month zd.m, day zd.d. Returns null when the latest instance of
   *  that month ended without that day (day 30 in a 29-day month): it must not fall back to the year before. */
  function lastOccurrence(t, zd) {
    for (let i = 0; i <= 360; i++) {
      const dt = t - i * DAY, h = toHijri(iso(dt));
      if (h.m === zd.m && h.d === zd.d) return dt;
      if (h.m === zd.m && h.d < zd.d && toHijri(iso(dt + DAY)).m !== zd.m) return null; // month ended before that day
    }
    return null;
  }

  /**
   * items: [{ id, type:'jewelry'|'bar'|'coin'|'scrap', karat, grams, purchaseDate,
   *   use:'worn'|'unused'            (required for jewelry),
   *   alsoSavings:boolean            (required for worn jewelry),
   *   purposeChangeDate?             (worn jewelry later intended for saving/trade),
   *   fundsSource:'new'|'prior-zakatable'  (required for every lot that counts),
   *   fundsHawlStart?                (required when 'prior-zakatable': date the cash used had completed nisab),
   *   sold?: true }                  (sales are not modeled: blocks)
   * opts: ALL required, no defaults:
   *   asOf, wornView:'exempt'|'zakatable', nisabGrams:85|91.6|92,
   *   additionsMethod:'per-lot'      (only method supported),
   *   otherZakatableAssets:'none-confirmed'  (cash, silver, trade goods: not modeled, so anything else blocks),
   *   goldPricePerGram24?            (optional; money value only)
   */
  function zakat(items, opts) {
    const o = opts || {}, blockers = [];
    const block = m => blockers.push(m);
    const asOf = parse(o.asOf);
    if (asOf === null) block('asOf date is missing');
    if (o.wornView !== 'exempt' && o.wornView !== 'zakatable') block('Method not chosen: ruling on worn jewelry (exempt vs zakatable).');
    if (NISAB.indexOf(o.nisabGrams) < 0) block('Method not chosen: nisab in grams of pure gold (85, 91.6 or 92).');
    if (o.additionsMethod !== 'per-lot') block('Additions method not chosen or unsupported. Only per-lot is supported.');
    if (o.otherZakatableAssets !== 'none-confirmed') block('Aggregation unresolved: cash, silver and trade goods combine with gold for nisab but are not modeled. Confirm none are held, or this cannot be computed.');
    if (!Array.isArray(items) || !items.length) block('No items.');
    if (blockers.length) return { status: 'blocked', blockers };

    const rows = [];
    for (const it of items.filter((i) => !(i && i.metal === 'silver'))) { // silver pieces are not part of the gold calculation
      const r = { id: it.id, pure: 0, start: null, status: '', note: '' }; rows.push(r);
      const pur = KARAT[it.karat], g = Number(it.grams), pd = parse(it.purchaseDate);
      if (!pur || !(g > 0) || pd === null) { r.status = 'blocked'; block(it.id + ': karat, weight or purchase date missing or invalid'); continue; }
      r.pure = g * pur;
      if (it.sold) { r.status = 'blocked'; block(it.id + ': sold items are not modeled (a sale can interrupt or carry the hawl, and the schools differ)'); continue; }
      if (pd > asOf) { r.status = 'blocked'; block(it.id + ': purchase date is after asOf'); continue; }
      if (['jewelry', 'bar', 'coin', 'scrap', 'broken'].indexOf(it.type) < 0) { r.status = 'blocked'; block(it.id + ': unknown item type'); continue; }
      if (it.type === 'jewelry' && it.use !== 'worn' && it.use !== 'unused') { r.status = 'blocked'; block(it.id + ': jewelry needs an explicit worn/unused answer'); continue; }
      if (it.type !== 'jewelry' && it.use) { r.status = 'blocked'; block(it.id + ': only jewelry can be marked worn/unused'); continue; }
      const worn = it.type === 'jewelry' && it.use === 'worn';
      let counts = true, origin = null;
      if (worn && o.wornView === 'exempt') {
        if (typeof it.alsoSavings !== 'boolean') { r.status = 'blocked'; block(it.id + ': worn jewelry needs an explicit answer whether it was also bought for saving'); continue; }
        if (!it.alsoSavings) {
          counts = false;
          if (it.purposeChangeDate) {
            const cd = parse(it.purposeChangeDate);
            if (cd === null || cd < pd) { r.status = 'blocked'; block(it.id + ': change-of-purpose date invalid or before purchase'); continue; }
            if (cd <= asOf) { counts = true; origin = cd; r.note = 'counts from the declared change of purpose (Ibn Qudama, via islamweb 6237)'; }
          }
          if (!counts) { r.status = 'exempt'; r.note = 'worn jewelry, exempt under the chosen view'; continue; }
        }
      }
      if (counts && origin === null) {
        if (it.fundsSource === 'new') origin = pd;
        else if (it.fundsSource === 'prior-zakatable') {
          const fh = parse(it.fundsHawlStart);
          if (fh === null || fh > pd) { r.status = 'blocked'; block(it.id + ': prior-zakatable funds need the date that cash completed nisab (on or before purchase)'); continue; }
          origin = fh;    // hawl of the money it was bought with (Ibn Qudama via islamqa 324461; the Shafi\'i school restarts instead)
          r.note = 'hawl taken from the cash it was bought with (Hanafi/Maliki/Hanbali; Shafi\'i restarts)';
        } else { r.status = 'blocked'; block(it.id + ': say whether it was bought with new money or with cash that was already zakatable'); continue; }
      }
      r.status = 'counts'; r.origin = iso(origin); r.purchase = iso(pd); r.carried = it.fundsSource === 'prior-zakatable' && r.origin < r.purchase;
    }
    if (blockers.length) return { status: 'blocked', blockers, rows };

    const nisab = o.nisabGrams, counting = rows.filter(r => r.status === 'counts');
    // Nisab is counted on gold held together; a lot's own hawl cannot start before nisab was first reached.
    // Gold actually held is counted from the purchase date (or the declared change of purpose), not from a carried-over cash hawl.
    const held = r => r.carried ? r.purchase : r.origin;
    const byDate = counting.slice().sort((a, b) => held(a) < held(b) ? -1 : 1);
    let cum = 0, nisabDate = null;
    for (const r of byDate) { cum += r.pure; if (cum >= nisab) { nisabDate = held(r); break; } }
    const out = { status: 'computed', rows, nisabGrams: nisab, nisabReachedOn: nisabDate, lots: [], dueLots: [], notYetDue: [], notice: 'Not a religious ruling. Umm al-Qura is a civil calendar; month starts by sighting can differ by a day or two.', method: { wornView: o.wornView, nisabGrams: nisab, additionsMethod: o.additionsMethod, rate: RATE, source: 'islamqa 324461 (Ibn Uthaymeen: purchases during the year keep their own hawl; may be paid together early), islamqa 433680 (hawl from nisab completion)' } };
    if (nisabDate === null) { out.reason = 'zakatable gold has not reached nisab'; return out; }
    out.hijriNisabDate = toHijri(nisabDate);
    let lastYearGate = false;
    for (const r of counting) {
      if (r.carried && r.origin < nisabDate && r.pure < nisab) { block(r.id + ': cash-to-gold carryover combined with nisab being reached later by the gold is not modeled (cash held nisab earlier than the gold did).'); continue; }
      const start = (r.origin < nisabDate && !(r.carried && r.pure >= nisab)) ? nisabDate : r.origin;
      const end = hawlEnd(start);
      if (end === null) { block(r.id + ': the same Hijri day does not exist in the following Hijri year (e.g. day 30). No source settles which day applies.'); continue; }
      const e = parse(end);
      if (Math.abs(asOf - e) <= SIGHTING_MARGIN_DAYS * DAY) { block(r.id + ': asOf is within ' + SIGHTING_MARGIN_DAYS + ' days of the Umm al-Qura hawl end (' + end + '). Month start by sighting could change the answer.'); continue; }
      if (asOf > e + 355 * DAY) { block(r.id + ': a second hawl has passed. Payment history for earlier years is not modeled.'); lastYearGate = true; continue; }
      if (r.carried && e < parse(r.purchase)) { block(r.id + ': the carried cash hawl ended before the gold was bought (zakat on that cash was due first; not modeled).'); continue; }
      const lot = { id: r.id, pure: r.pure, hawlStart: start, hawlEnd: end };
      out.lots.push(lot);
      (e < asOf ? out.dueLots : out.notYetDue).push(lot);
    }
    if (blockers.length) return { status: 'blocked', blockers, rows };
    // Nisab must still be met by the gold held on each due date (sales not modeled, so held = purchased by then).
    for (const lot of out.dueLots) {
      lot.heldOnDue = counting.filter(r => held(r) <= lot.hawlEnd).reduce((s, r) => s + r.pure, 0);
      lot.nisabHeld = lot.heldOnDue >= nisab;
      lot.gramsDue = lot.nisabHeld ? lot.pure * RATE : 0;
    }
    out.gramsDue = out.dueLots.reduce((s, l) => s + l.gramsDue, 0);
    const p = Number(o.goldPricePerGram24);
    if (p > 0) out.amount = out.gramsDue * p;
    return out;
  }


  /**
   * Method "elewa-annual-date": follows the individual-zakat approach taught by Dr. Basem Elewa (sources in the brief):
   * one pooled base (gold + cash and other zakatable assets), 85 g of 24k nisab, 2.5% of the WHOLE base, a fixed personal
   * Hijri zakat date, jewelry judged by purpose at purchase, bars/coins/scrap always zakatable.
   * items: { id, type, karat, grams, purchaseDate, purpose?:'adornment'|'saving' (jewelry, required),
   *          withinCustomary?:boolean (jewelry bought for adornment, required), purposeChangeDate? }
   * opts: { asOf, zakatDate:{m,d<=29}, goldPricePerGram24 (required), otherZakatableNet (required, 0 if none),
   *         nisabReachedOn (required when otherZakatableNet>0) }
   * Still fails closed; it does not decide cash history, debts beyond the one net number, sales, or scholar review.
   */
  const RULE_SOURCES = [
    { rule: 'Pooled base, 2.5% of whole base, fixed Hijri zakat date, no tracking during the year, earlier month if nisab date unsure', source: 'Basem Elewa, Petroli podcast (Baheth 474403)' },
    { rule: 'Nisab 85 g of 24k, Hijri hawl, full ownership', source: 'Basem Elewa, LinkedIn post 2024-09-22' },
    { rule: 'Nisab 85 g of 21k (74.375 g pure); money gained during the year joins the nisab money and is zakated once at the hawl end; adornment jewelry within the customary amount exempt', source: 'Al-Azhar Fatwa Center (41527, 91309, 49664); Dar al-Ifta Egypt 8426' },
    { rule: 'Jewelry: purpose at purchase decides; bars, coins and scrap are always zakatable', source: 'Basem Elewa, LinkedIn post 2026-08-23' },
    { rule: 'Adornment exemption conditions (lawful, present use, customary amount, wearable); broken jewelry zakatable with a new hawl from the break', source: 'Contemporary zakat issues symposium recommendations (al-Zuhayli, Fiqh al-Islami), NOT Elewa' },
    { rule: 'Change of purpose to saving or trade starts the hawl from the intention date', source: 'Dar al-Ifta Egypt fatwa 20631 quoting Ibn Qudama, NOT Elewa' },
    { rule: 'Snapshot on the fixed date: what exists on that date counts, whether it rose or fell during the year; no separate hawl per addition; cash, goods and gold pooled', source: 'Basem Elewa, LinkedIn posts 2025-01-02 and 2024-09-01' },
    { rule: 'Broken jewelry: needs melting and recasting = zakatable from the break; solder-fixable with intent to repair = no zakat. Separate scopes, not a conflict. The engine does not model fixability yet, so repair is blocked. Not Elewa.', source: 'Kuwaiti Fiqh Encyclopedia vol. 18 "hukm inkisar al-huli"; symposium item d; Muwatta of Malik; al-Mawardi, al-Hawi' },
    { rule: 'Product gate, not fiqh: 2-day sighting margin on the hawl end', source: 'Dahabology' }
  ];
  function zakatElewa(items, opts) {
    const o = opts || {}, blockers = [], block = m => blockers.push(m);
    const asOf = parse(o.asOf), zd = o.zakatDate || {};
    if (asOf === null) block('asOf date is missing');
    if (!(zd.m >= 1 && zd.m <= 12 && zd.d >= 1 && zd.d <= 30)) block('Personal Hijri zakat date missing (month 1-12, day 1-30).');
    // Nisab basis must be stated: the owner's text and Elewa use 85 g of 24k; Al-Azhar (fatwa center 41527, 91309)
    // and Dar al-Ifta (8426) use 85 g of 21k. Both are sourced; the engine does not pick one.
    const NG = NISAB_BASIS[o.nisabBasis];
    if (!NG) block('Nisab basis not chosen: 85 g of 24k (Elewa) or 85 g of 21k (Al-Azhar, Dar al-Ifta).');
    const price = Number(o.goldPricePerGram24); if (!(price > 0) || !isFinite(price)) block('Gold price per gram (24k) on the zakat date is required.');
    if (typeof o.otherZakatableNet !== 'number' || !isFinite(o.otherZakatableNet) || o.otherZakatableNet < 0) block('Other zakatable assets (cash etc., net of short-term debts) must be stated, 0 if none.');
    if (o.otherZakatableNet > 0 && parse(o.nisabReachedOn) === null) block('When cash or other assets are included, the date the total reached nisab is required.');
    if (o.otherZakatableNet > 0 && parse(o.nisabReachedOn) !== null && asOf !== null && parse(o.nisabReachedOn) > asOf) block('The date the total reached nisab is after asOf.');
    if (!Array.isArray(items) || (!items.length && !(o.otherZakatableNet > 0))) block('No items.');
    if (blockers.length) return { status: 'blocked', blockers, method: 'elewa-annual-date' };
    // Most recent occurrence of the personal zakat date on or before asOf. Located first, because only what is held
    // on that date counts (Elewa: "العبرة بالموجود في تاريخ الحول").
    const occT = lastOccurrence(asOf, zd);
    if (occT === null) return { status: 'blocked', blockers: [zd.d === 30 ? 'Hijri day 30 of the zakat month does not exist in the latest year (the month has 29 days). No source found says whether the 29th or the 1st applies, so no result is given.' : 'could not locate the zakat date'], method: 'elewa-annual-date' };
    const occ = iso(occT);
    const rows = []; let pure = 0; const starts = [];
    for (const it of items.filter((i) => !(i && i.metal === 'silver'))) { // silver pieces are not part of the gold calculation
      const r = { id: it.id, pure: 0, status: '' }; rows.push(r);
      const k = KARAT[it.karat], g = Number(it.grams), pd = parse(it.purchaseDate);
      if (!k || !(g > 0) || pd === null || pd > asOf) { r.status = 'blocked'; block(it.id + ': karat, weight or purchase date missing or invalid'); continue; }
      if (it.sold) { r.status = 'blocked'; block(it.id + ': sold items are not modeled'); continue; }
      if (['jewelry', 'bar', 'coin', 'scrap', 'broken'].indexOf(it.type) < 0) { r.status = 'blocked'; block(it.id + ': unknown item type'); continue; }
      r.pure = g * k; let start = pd, counts = true;
      if (it.type === 'jewelry') {
        if (it.purpose !== 'adornment' && it.purpose !== 'saving') { r.status = 'blocked'; block(it.id + ': jewelry needs the purpose it was bought for (adornment or saving)'); continue; }
        if (it.purpose === 'adornment') {
          // Exempt only if every condition of the contemporary zakat issues symposium (1st, Cairo) recommendation holds; user attests each.
          const c = it.adornmentChecks || {};
          if (typeof c.lawful !== 'boolean' || typeof c.immediateUse !== 'boolean' || typeof c.customaryAmount !== 'boolean' || typeof c.wearable !== 'boolean') { r.status = 'blocked'; block(it.id + ': adornment jewelry needs answers: lawful use, for present (not far-future) use, customary amount, still wearable'); continue; }
          // Symposium item 2(e): an amount beyond the customary measure is zakatable only for the excess. The excess cannot be computed here, so no result is given.
          if (c.lawful && c.immediateUse && c.wearable && !c.customaryAmount) { r.status = 'blocked'; block(it.id + ': amount beyond the customary measure: the symposium makes only the excess zakatable and the excess is not computed here, no result given'); continue; }
          if (c.lawful && c.immediateUse && c.customaryAmount && c.wearable) {
            counts = false;
            if (it.purposeChangeDate) { const cd = parse(it.purposeChangeDate); if (cd === null || cd < pd) { r.status = 'blocked'; block(it.id + ': change-of-purpose date invalid'); continue; } if (cd <= asOf) { counts = true; start = cd; } }
          } else if (!c.wearable) { r.status = 'blocked'; block(it.id + ': jewelry no longer wearable must be entered as broken jewelry, not adornment'); continue; }
        }
      } else if (it.type === 'broken') {
        // Symposium (not Elewa): broken jewelry usable only after re-melting is zakatable, new hawl from the break. Elewa does not address it.
        const bk = parse(it.brokenOn); if (bk === null || bk < pd || bk > asOf) { r.status = 'blocked'; block(it.id + ': broken jewelry needs the date it broke'); continue; }
        if (it.plan !== 'melt-or-sell') { r.status = 'blocked'; block(it.id + ': broken jewelry kept for repair: Malik (Muwatta 675) says no zakat when the owner intends to repair it, and al-Mawardi (Shafii, al-Hawi al-Kabir) gives that case the jewelry ruling with two Shafii sayings, the symposium makes jewelry that needs re-melting zakatable; Elewa gives no ruling for repair, no result given'); continue; }
        start = bk;
      } else if (it.purpose) { r.status = 'blocked'; block(it.id + ': purpose applies to jewelry only'); continue; }
      if (!counts) { r.status = 'exempt'; continue; }
      if (start > occT) { r.status = 'after-zakat-date'; r.note = 'acquired (or became zakatable) after the zakat date ' + occ + '; counts from the next zakat date'; continue; }
      r.status = 'counts'; r.start = start; pure += r.pure; starts.push({ at: start, pure: r.pure });
    }
    if (blockers.length) return { status: 'blocked', blockers, rows, method: 'elewa-annual-date' };
    const nisabValue = NG * price, base = pure * price + o.otherZakatableNet;
    // when did the pooled base reach nisab
    let nisabDate = null;
    if (o.otherZakatableNet > 0) nisabDate = iso(parse(o.nisabReachedOn));
    else { let c = 0; for (const x of starts.sort((a, b) => a.at - b.at)) { c += x.pure; if (c >= NG) { nisabDate = iso(x.at); break; } } }
    const out = { status: 'computed', method: 'elewa-annual-date', rows, base, nisabValue, nisabGrams: NG, nisabBasis: o.nisabBasis, rate: RATE, nisabReachedOn: nisabDate, due: false, notice: 'Not a fatwa and not reviewed by a qualified scholar. Each rule below is tied to its own source; they are not one scholar\'s single ruling.', ruleSources: RULE_SOURCES };
    if (pure === 0 && o.otherZakatableNet === 0) { out.reason = 'no item counts as zakatable under the answers given (adornment exemption)'; return out; }
    if (base < nisabValue || nisabDate === null) { out.reason = 'zakatable wealth is below nisab on the zakat date'; return out; }
    const first = hawlEnd(nisabDate); if (first === null) return { status: 'blocked', blockers: ['no same Hijri day one year after nisab was reached'], method: out.method };
    out.zakatDateOccurrence = occ; out.hawlCompleteOn = first;
    if (Math.abs(parse(occ) - parse(first)) <= SIGHTING_MARGIN_DAYS * DAY || Math.abs(asOf - parse(first)) <= SIGHTING_MARGIN_DAYS * DAY) return { status: 'blocked', blockers: ['the hawl end (' + first + ') is within ' + SIGHTING_MARGIN_DAYS + ' days of the zakat date or asOf; confirm the month start by sighting (product gate)'], method: out.method, rows };
    if (parse(first) > parse(occ)) { out.reason = 'a full Hijri year since nisab had not passed on the latest zakat date (' + occ + ')'; out.firstEligibleAfter = first; return out; }
    // First zakat date after the hawl completed, or a later year? (a Hijri year is about 354 days)
    // First if the hawl completed after the previous occurrence of the zakat date. When the previous year had no
    // day 30, there was no zakat date then; a Hijri year is at most 355 days.
    const prevT = lastOccurrence(occT - DAY, zd);
    const isFirst = parse(first) > (prevT !== null && prevT > occT - 400 * DAY ? prevT : occT - 355 * DAY);
    const ey = o.earlierYears;
    if (ey !== 'none' && ey !== 'settled') return { status: 'blocked', blockers: ['Earlier years: say whether you had zakat due in an earlier year (then confirm it was paid), or that this is the first time. This is a fact about you, not a ruling, and no amount is given without it.'], method: out.method, rows };
    if (isFirst) {
      if (o.keptAboveNisabThroughFirstHawl !== true) return { status: 'blocked', blockers: ['First hawl: Elewa teaches that the count starts when wealth reaches nisab and the zakat is then taken on what exists on the zakat date. He does not say what applies if the total fell below nisab during this first year. Without confirmation that it stayed at or above nisab since ' + nisabDate + ', no liability is declared.'], method: out.method, rows };
    } else if (ey !== 'settled') {
      return { status: 'blocked', blockers: ['This is not the first zakat date after nisab. Whether earlier years were paid, and any unpaid years, are not covered here: confirm they are settled.'], method: out.method, rows };
    }
    out.firstHawl = isFirst;
    out.due = true; out.amount = base * RATE; out.gramsEquivalent = out.amount / price;
    return out;
  }

  /* ------------------------------------------------------------------------------------------------------------
   * Method "azhar": owner decision 2026-11-29. Every rule is taken from an Al-Azhar Fatwa Center or Dar al-Ifta Egypt
   * text, and every result carries the ids of the rulings it used, so the page can show the fatwa text and link.
   * A case none of these texts addresses is BLOCKED and the user is referred to Dar al-Ifta (hotline 107).
   * ------------------------------------------------------------------------------------------------------------ */
  const RULINGS = {
    'AZ-41527': { body: 'مركز الأزهر العالمي للفتوى الإلكترونية', title: 'ما هو نِصَابُ زكاة المال؟ وما مقْدارها؟', url: 'https://azhar.eg/fatwacenter/fatwadetails/ArtMID/7551/ArticleID/41527/',
      quote: 'فنصاب الزّكاة في الذّهب "85" جراماً من الذّهب عيار"21" أو ما يعادله من الأموال السائبة' },
    'AZ-91309': { body: 'مركز الأزهر العالمي للفتوى الإلكترونية', title: 'في 15 نقطة .. تعرف على أهم أحكام زكاة المال في الشريعة الإسلامية', url: 'https://azhar.eg/fatwacenter/fatwa/moamalaat/ArtMID/7986/ArticleID/91309/',
      quote: 'المال المستفاد أثناء العام يضاف إلى المال البالغ للنصاب، ويُزكى مرةً واحدةً في نهاية الحول على الراجح.' },
    'AZ-91309-debt': { body: 'مركز الأزهر العالمي للفتوى الإلكترونية', title: 'في 15 نقطة .. تعرف على أهم أحكام زكاة المال في الشريعة الإسلامية', url: 'https://azhar.eg/fatwacenter/fatwa/moamalaat/ArtMID/7986/ArticleID/91309/',
      quote: 'تخصم الديون التي على المزكي عند حساب زكاته من أصل المال إذا حل وقت الوفاء بها' },
    'AZ-91309-excess': { body: 'مركز الأزهر العالمي للفتوى الإلكترونية', title: 'في 15 نقطة .. تعرف على أهم أحكام زكاة المال في الشريعة الإسلامية', url: 'https://azhar.eg/fatwacenter/fatwa/moamalaat/ArtMID/7986/ArticleID/91309/',
      quote: 'أو ذهب وفضة إذا ملكهما للادخار أو كانا للحلي وجاوزا بكثرتهما حد الزينة المعتاد، إلى المال المدخر' },
    'AZ-49664': { body: 'مركز الأزهر العالمي للفتوى الإلكترونية', title: 'فتوى: حكم زكاة الحلي', date: '2020-02-23', url: 'https://azhar.eg/fatwacenter/%D8%A7%D9%84%D8%B1%D8%A6%D9%8A%D8%B3%D9%8A%D8%A9/ArtMID/12814/ArticleID/49664/',
      quote: 'فالحُلي الُمتخذ للاستعمال الشخصي أي للزينة لا تجب فيه الزكاة على ما ذهب إليه جمهور الفقهاء، وهو المختار للفتوى' },
    'IFTA-8343': { body: 'دار الإفتاء المصرية', title: 'حكم الزكاة في الحلي من الذهب الذي تمتلكه المرأة', number: '8343', date: '2024-04-08', url: 'https://www.dar-alifta.org/ar/fatwa/details/20631/',
      quote: 'أما إذا قصدت به الادخار أو الاتجار والتربح فلا خلاف بين العلماء في وجوب زكاته إذا بلغ النصاب' },
    'IFTA-8343-intent': { body: 'دار الإفتاء المصرية', title: 'حكم الزكاة في الحلي من الذهب الذي تمتلكه المرأة (نقلاً عن ابن قدامة في المغني)', number: '8343', date: '2024-04-08', url: 'https://www.dar-alifta.org/ar/fatwa/details/20631/',
      quote: 'وإذا كان الحلي للبس، فنوت به المرأة التجارة، انعقد عليه حول الزكاة من حين نوت' },
    'IFTA-8426': { body: 'دار الإفتاء المصرية', title: 'السبب في تقدير النصاب في زكاة المال على اعتبار عيار 21 وليس 18 أو 24', number: '8426', date: '2024-08-11', url: 'https://www.dar-alifta.org/ar/fatwa/details/21692/',
      quote: 'الفتوى باختيار عيار 21 من الذهب لحساب نصاب الزكاة وليس عيار 18 أو 24' }
  };
  const REFER = 'لم نجد في فتاوى الأزهر الشريف ودار الإفتاء التي راجعناها نصاً في هذه الحالة، فلا نعطي رقماً. اسأل دار الإفتاء المصرية مباشرة: الخط المختصر 107 أو الفتوى الإلكترونية على موقعها.';
  const NISAB_AZHAR = 85 * 21 / 24;   // grams of pure gold (AZ-41527, IFTA-8426)

  /**
   * items: [{ id, type:'jewelry'|'bar'|'coin'|'scrap'|'broken', karat, grams, purchaseDate,
   *           purpose?:'adornment'|'saving' (jewelry, required), withinCustomary?:boolean (adornment jewelry, required),
   *           purposeChangeDate? (adornment jewelry later intended for saving) }]
   * opts: { asOf, goldPricePerGram24, otherZakatableNet (cash and other savings net of debts now due, 0 if none),
   *         nisabReachedOn (required when otherZakatableNet > 0), stayedAboveNisab:boolean, earlierYears:'none'|'settled' }
   * The zakat date is the Hijri anniversary of the day the total reached nisab (AZ-91309: a full Hijri year,
   * additions joined and zakated once at the end of the hawl).
   */
  function zakatAzhar(items, opts) {
    const o = opts || {}, blockers = [], used = new Set(), use = (...ids) => ids.forEach(i => used.add(i));
    const block = (m, refer) => blockers.push(refer ? m + ' ' + REFER : m);
    const done = (x) => Object.assign(x, { method: 'azhar', rulings: [...used].map(id => Object.assign({ id }, RULINGS[id])) });
    const asOf = parse(o.asOf);
    if (asOf === null) block('تاريخ الحساب غير موجود.');
    const price = Number(o.goldPricePerGram24); if (!(price > 0) || !isFinite(price)) block('سعر جرام الذهب عيار 24 مطلوب.');
    if (typeof o.otherZakatableNet !== 'number' || !isFinite(o.otherZakatableNet) || o.otherZakatableNet < 0) block('اكتب باقي المال المدخر (نقد وودائع) بعد خصم الديون الحالّة، أو صفر.');
    if (o.otherZakatableNet > 0 && parse(o.nisabReachedOn) === null) block('مع وجود نقد أو ودائع، اكتب التاريخ الذي بلغ فيه المجموع النصاب.');
    if (o.otherZakatableNet > 0 && parse(o.nisabReachedOn) !== null && asOf !== null && parse(o.nisabReachedOn) > asOf) block('تاريخ بلوغ النصاب بعد تاريخ الحساب.');
    if (!Array.isArray(items) || (!items.length && !(o.otherZakatableNet > 0))) block('لا توجد قطع.');
    if (blockers.length) return done({ status: 'blocked', blockers });
    use('AZ-41527', 'IFTA-8426');
    const rows = [], cands = [];
    for (const it of items.filter(i => !(i && i.metal === 'silver'))) {
      const r = { id: it.id, pure: 0, status: '', rulings: [] }; rows.push(r);
      const k = KARAT[it.karat], g = Number(it.grams), pd = parse(it.purchaseDate);
      if (!k || !(g > 0) || pd === null || pd > asOf) { r.status = 'blocked'; block(it.id + ': العيار أو الوزن أو تاريخ الشراء ناقص أو غير صحيح.'); continue; }
      if (it.sold) { r.status = 'blocked'; block(it.id + ': القطع المبيعة غير محسوبة هنا.', true); continue; }
      r.pure = g * k; let start = pd;
      if (it.type === 'jewelry') {
        if (it.purpose !== 'adornment' && it.purpose !== 'saving') { r.status = 'blocked'; block(it.id + ': اختر نية شراء القطعة: للزينة واللبس أم للادخار.'); continue; }
        if (it.purpose === 'saving') { r.rulings = ['IFTA-8343']; use('IFTA-8343'); }
        else {
          if (typeof it.withinCustomary !== 'boolean') { r.status = 'blocked'; block(it.id + ': هل حليّ الزينة في حد المعتاد بلا إسراف؟ أجب بنعم أو لا.'); continue; }
          if (!it.withinCustomary) { r.status = 'blocked'; r.rulings = ['AZ-91309-excess']; use('AZ-91309-excess'); block(it.id + ': حليّ زاد عن حد الزينة المعتاد: نص الأزهر يضمه إلى المال المدخر، ولا يبيّن هل يُضم كله أم الزائد فقط.', true); continue; }
          const cd = it.purposeChangeDate ? parse(it.purposeChangeDate) : null;
          if (it.purposeChangeDate && (cd === null || cd < pd)) { r.status = 'blocked'; block(it.id + ': تاريخ تغيير النية غير صحيح.'); continue; }
          if (cd !== null && cd <= asOf) { start = cd; r.rulings = ['IFTA-8343-intent']; use('IFTA-8343-intent'); }
          else { r.status = 'exempt'; r.rulings = ['AZ-49664', 'IFTA-8343']; use('AZ-49664', 'IFTA-8343'); continue; }
        }
      } else if (it.type === 'bar' || it.type === 'coin' || it.type === 'scrap') {
        if (it.purpose) { r.status = 'blocked'; block(it.id + ': النية تُسأل عن الحليّ فقط.'); continue; }
        r.rulings = ['IFTA-8343']; use('IFTA-8343');   // not held for wearing and adornment: savings
      } else if (it.type === 'broken') { r.status = 'blocked'; block(it.id + ': الحليّ المكسور.', true); continue; }
      else { r.status = 'blocked'; block(it.id + ': نوع غير معروف.'); continue; }
      r.status = 'counts'; r.start = start; cands.push({ r, at: start });
    }
    if (blockers.length) return done({ status: 'blocked', blockers, rows });
    // Day the total first reached nisab.
    let nisabT = null;
    if (o.otherZakatableNet > 0) nisabT = parse(o.nisabReachedOn);
    else { let c = 0; for (const x of cands.slice().sort((a, b) => a.at - b.at)) { c += x.r.pure; if (c >= NISAB_AZHAR) { nisabT = x.at; break; } } }
    const out = { status: 'computed', rows, nisabGrams: NISAB_AZHAR, nisabValue: NISAB_AZHAR * price, rate: RATE, due: false,
      notice: 'كل قاعدة هنا منقولة من فتوى للأزهر الشريف أو دار الإفتاء المصرية، ونصها ورابطها معروضان. هذا حساب وليس فتوى لحالتك.' };
    if (!cands.length && !(o.otherZakatableNet > 0)) { out.reason = 'لا شيء تجب فيه الزكاة: حليّ الزينة في حد المعتاد لا زكاة فيه.'; return done(out); }
    if (nisabT === null) { out.reason = 'المجموع لم يبلغ النصاب.'; return done(out); }
    out.nisabReachedOn = iso(nisabT);
    // Hijri anniversaries of the nisab day up to asOf (AZ-91309: a full Hijri year).
    use('AZ-91309');
    let occT = null, n = 0, t = nisabT;
    for (;;) { const e = hawlEnd(iso(t)); if (e === null) { block('اليوم الهجري الذي بلغ فيه المال النصاب لا يتكرر في السنة التالية (يوم 30 في شهر من 29 يوماً).', true); return done({ status: 'blocked', blockers, rows }); }
      const et = parse(e); if (et > asOf) { if (occT === null) out.firstEligibleAfter = e; break; } occT = et; t = et; n++; }
    if (occT === null) { out.reason = 'لم يمر عام هجري كامل على بلوغ النصاب.'; return done(out); }
    if (Math.abs(asOf - occT) <= SIGHTING_MARGIN_DAYS * DAY && asOf !== occT) { /* within the sighting margin after the day: fine */ }
    out.zakatDateOccurrence = iso(occT); out.hawlNumber = n; out.nextHawlEnd = hawlEnd(iso(occT));
    // What is held on that day counts; additions during the year join (AZ-91309). Later pieces wait for the next year.
    let pure = 0;
    for (const x of cands) { if (x.at > occT) { x.r.status = 'after-zakat-date'; continue; } pure += x.r.pure; }
    if (o.otherZakatableNet > 0) use('AZ-91309-debt');
    const base = pure * price + o.otherZakatableNet; out.base = base;
    if (base < out.nisabValue) { out.reason = 'المجموع يوم الحول أقل من النصاب.'; return done(out); }
    if (o.earlierYears !== 'none' && o.earlierYears !== 'settled') { block('هل كانت عليك زكاة في سنة سابقة ودفعتها، أم هذه أول مرة؟ هذه معلومة عنك وليست حكماً.'); return done({ status: 'blocked', blockers, rows }); }
    if (n > 1 && o.earlierYears !== 'settled') { block('هذه ليست أول سنة بعد بلوغ النصاب. أكّد أن زكاة السنوات السابقة دُفعت.'); return done({ status: 'blocked', blockers, rows }); }
    if (o.stayedAboveNisab !== true) { block('هل ظل المال فوق النصاب طوال العام الهجري الأخير؟ لو نزل عنه في أثناء العام:', o.stayedAboveNisab === false); if (o.stayedAboveNisab !== false) blockers[blockers.length - 1] = 'هل ظل المال فوق النصاب طوال العام الهجري الأخير؟ أجب بنعم أو لا.'; return done({ status: 'blocked', blockers, rows }); }
    out.due = true; out.amount = base * RATE; out.gramsEquivalent = out.amount / price;
    return done(out);
  }

  const api = { toHijri, hawlEnd, zakat, zakatElewa, zakatAzhar, RULINGS, NISAB, NISAB_BASIS, RATE };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DHB_ZAKAT = api;
})(typeof window !== 'undefined' ? window : globalThis);
