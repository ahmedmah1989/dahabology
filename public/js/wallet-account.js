/* Wallet and account. The page and prices are open to everyone; saving a piece needs a signed-in, verified account.
 * Pieces live in the account's existing gold/items document ({v:1, items}); `paid` is an extra field per item.
 * Pieces saved on this device before accounts existed are never moved automatically, deleted or overwritten:
 * the user moves them one at a time. Firebase code (account.js) loads only when a session exists or a button needs it. */
(function () {
  const TYPES = ['bar', 'coin', 'jewelry', 'scrap'];
  // Strict reader shared with the ledger model (loaded first). Returns NaN when blank or unclear; gramsErr tells why for the weight field.
  const PN = (v, kind) => { const f = (typeof window !== 'undefined' && window.DHB_LEDGER) ? window.DHB_LEDGER.parseNumber : (typeof require === 'function' ? require('./ledger-model.js').parseNumber : null); return f ? f(v, kind) : { error: 'format' }; };
  const num = (v, kind) => { const r = PN(v, kind); return r.value === undefined ? NaN : r.value; };
  // Build the cloud record. base: {id, k, g, paid, note}. Returns {error} or {rec}.
  function buildRecord(base, o) {
    if (!base || ![18, 21, 24].includes(Number(base.k)) || !Number.isFinite(base.g) || !(base.g > 0)) return { error: 'اكتب الوزن بأرقام صحيحة واختر العيار.' };
    if (!Number.isFinite(base.paid) || !(base.paid >= 0)) return { error: 'اكتب المبلغ المدفوع بأرقام صحيحة.' };
    if (!TYPES.includes(o.type)) return { error: 'اختر نوع القطعة.' };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(o.date || '') || Number.isNaN(Date.parse(o.date))) return { error: 'اختر تاريخ الشراء.' };
    if ((o.type === 'jewelry' || o.purpose) && !['adornment', 'saving'].includes(o.purpose)) return { error: 'اختر غرض الاقتناء: زينة أو ادخار / استثمار.' };
    const det = o.details ? (o.details.stones || o.details.making !== undefined || o.details.tax !== undefined || o.details.stamp !== undefined ? o.details : {}) : {};
    const rec = { id: String(base.id), label: String(base.note || '').slice(0, 40), type: o.type, karat: Number(base.k), grams: base.g, purchaseDate: o.date, paid: base.paid };
    if (['adornment', 'saving'].includes(o.purpose)) rec.purpose = o.purpose;
    Object.keys(det).forEach(k => { if (det[k] !== undefined) rec[k] = det[k]; });
    return { rec };
  }
  // Append without touching other items. Same id already there: keep the existing one.
  function mergeItem(existing, rec) {
    const list = Array.isArray(existing) ? existing : [];
    if (list.some(i => i && i.id === rec.id)) return { items: list, added: false };
    return { items: list.concat(rec), added: true };
  }
  const removeItem = (existing, id) => (Array.isArray(existing) ? existing : []).filter(i => i && i.id !== id);
  // Wallet valuation needs a price paid. Items saved elsewhere without one are listed as unpriced, never valued as zero.
  function toWalletItems(cloud) {
    const priced = [], unpriced = [], all = [];
    (Array.isArray(cloud) ? cloud : []).forEach(i => {
      if (!i || !(Number(i.grams) > 0) || ![18, 21, 24].includes(Number(i.karat))) return;
      const isPriced = Number.isFinite(i.paid) && i.paid >= 0, w = { id: i.id, k: String(i.karat), g: Number(i.grams), paid: isPriced ? i.paid : undefined, note: i.label || '', rec: i };
      (isPriced ? priced : unpriced).push(w); all.push(w);
    });
    return { priced, unpriced, all };
  }
  if (typeof module !== 'undefined') module.exports = { buildRecord, mergeItem, removeItem, toWalletItems, num };
  if (typeof document === 'undefined' || !document.getElementById('walForm')) return;

  const $ = id => document.getElementById(id);
  const src = document.currentScript && document.currentScript.src;
  const SESSION = 'dahabology.session.v1', KEY = 'dhb-wallet-v1';
  const say = (id, t, cls) => { const m = $(id); m.textContent = t || ''; m.className = 'x-msg' + (cls ? ' ' + cls : ''); };
  const locals = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) ? v : []; } catch (_) { return []; } };
  let A = null, gen = 0, chain = Promise.resolve(), owner = null;
  const lib = () => A ? Promise.resolve(A) : import(new URL('account.js' + new URL(src).search, src).href).then(m => (A = m));
  const paint = () => { if (window.DHB_WALLET_RENDER) window.DHB_WALLET_RENDER(); };
  const serial = fn => (chain = chain.then(fn, fn)); // one account write at a time on this page

  function setCloud(items) {
    const w = toWalletItems(items);
    window.DHB_CLOUD_ITEMS = w.all; window.DHB_CLOUD_UNPRICED = w.unpriced;
    // Every account piece is listed in the main list. Unpriced ones are in it too, with the price paid shown as unknown; this note only explains what that means.
    const n = $('walUnpriced'); n.hidden = w.unpriced.length === 0; n.replaceChildren();
    if (w.unpriced.length) n.textContent = w.unpriced.length + ' قطعة في القائمة من غير سعر شراء. وزنها محفوظ وبتدخل في قيمة السوق لو الفصوص معروفة، لكن مش في «ما دفعته» ولا في الربح أو الخسارة. افتح القطعة واضغط «أضف سعر الشراء».';
    paint();
  }
  function clearCloud() { gen++; owner = null; window.DHB_CLOUD_ITEMS = []; window.DHB_CLOUD_UNPRICED = []; window.DHB_CLOUD_INVOICES = []; $('walUnpriced').hidden = true; $('walUnpriced').replaceChildren(); paint(); }
  // Saving needs a verified account, so a signed-out visitor sees the sign-in card instead of a form they cannot save.
  function gate(ok) {
    $('walForm').hidden = !ok; $('walSignIn').hidden = ok; if ($('walRestore')) $('walRestore').hidden = !ok;
    // Signed out, the first thing on the page is how to start, not an empty "0 جنيه" total.
    const w = $('wallet'), hero = w && w.querySelector('.x-hero');
    if (w) { w.classList.toggle('wal-out', !ok); if (!ok && hero && $('walSignIn').nextElementSibling !== hero) w.insertBefore($('walSignIn'), hero); }
  }
  async function refresh() {
    const g = ++gen;
    if (!localStorage.getItem(SESSION)) { gate(false); if (owner) clearCloud(); return; }
    const L = await lib(); await L.validateSession();
    const u = L.currentUser();
    if (g !== gen) return;
    if (!u || !u.emailVerified) { gate(false); clearCloud(); return; }
    gate(true);
    // Numbers handed over from the calculator or the invoice check fill a new entry for review.
    try { const raw = sessionStorage.getItem('dhb-prefill'); if (raw) { sessionStorage.removeItem('dhb-prefill'); const p = JSON.parse(raw); resetForm(); FM().prefill(p); say('walMsg', 'جبنا الأرقام من ' + (p.from === 'invoice' ? 'فحص الفاتورة' : 'الحاسبة') + '. اختار النوع وكمّل التاريخ، وبعدين احفظ.'); $('walForm').scrollIntoView({ block: 'start' }); } } catch (_) {}
    if (owner && owner !== u.uid) { window.DHB_CLOUD_ITEMS = []; paint(); }
    try {
      const d = await L.loadDoc('gold/items');
      if (g !== gen || L.currentUser()?.uid !== u.uid) return;
      owner = u.uid; window.DHB_CLOUD_INVOICES = (d && Array.isArray(d.invoices)) ? d.invoices : []; setCloud(d && d.items);
    } catch (e) { if (g === gen) say('walMsg', (e && e.ar) || 'تعذّر تحميل قطع حسابك.', 'err'); }
  }

  // Run a read-modify-write on the account's list. mutate(existingItems) -> {items, ...info}
  async function writeAccount(mutate, noticeId, loginId) {
    const L = await lib(), u = L.currentUser();
    if (!u) { $(loginId).hidden = false; say(noticeId, 'لازم تسجّل الدخول الأول علشان القطعة تتحفظ في حسابك. ما اتحفظش أي حاجة.', 'err'); return null; }
    if (!u.emailVerified) { $(loginId).hidden = false; say(noticeId, 'حسابك محتاج تأكيد البريد. أكمل التأكيد من صفحة حسابي ثم ارجع.', 'err'); return null; }
    return serial(async () => {
      const r = await L.updateGoldItems(mutate, u.uid);
      if (r.items) { owner = u.uid; if (r.invoices) window.DHB_CLOUD_INVOICES = r.invoices; setCloud(r.items); }
      return r;
    });
  }

  // ---- add an invoice (one or more lines) or edit one line: needs an account ----
  const LG = () => window.DHB_LEDGER, FM = () => window.DHB_INVFORM;
  const radio = n => (document.querySelector('input[name=' + n + ']:checked') || {}).value;
  let editingId = null, editBase = null, editingInv = null;
  window.DHB_WAL_EDITING = () => !!editingId || !!editingInv;
  let attempt = null, unsure = false; // attempt: one invoice id and one id per line for the whole attempt, so a retry can never create a second record
  const uid = () => (typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
  async function rowState(id) { try { const d = await (await lib()).loadDoc('gold/items'); return d && Array.isArray(d.items) && d.items.some(i => i && i.id === id) ? 'found' : 'absent'; } catch (_) { return 'unknown'; } }
  function resetForm() {
    editingId = null; editBase = null; editingInv = null; attempt = null; unsure = false;
    FM().reset(); $('walAdd').textContent = 'احفظ الفاتورة'; $('walCancel').hidden = true;
    document.querySelectorAll('input[name=walAtt]').forEach(x => { x.checked = false; });
  }
  $('walCancel').addEventListener('click', () => { resetForm(); say('walMsg', ''); });
  // Fill the form from a saved row (edit). Shown values are exactly what is saved; blank means not recorded.
  window.DHB_CLOUD_EDIT = id => {
    const r = (window.DHB_CLOUD_ITEMS || []).find(x => x.id === id), rec = r && r.rec; if (!rec) return;
    resetForm(); editingId = id; editBase = JSON.parse(JSON.stringify(rec)); FM().loadRow(rec);
    $('walAdd').textContent = 'احفظ التعديل'; $('walCancel').hidden = false;
    say('walMsg', Number.isFinite(rec.additions) && rec.additions > 0 ? 'القطعة دي فيها مبلغ "إضافات" قديم محفوظ زي ما هو. التعديل ما بيغيّرهوش.' : '');
    $('walForm').scrollIntoView({ block: 'start' });
  };
  // Edit the invoice-level record (date and tax figures) of a saved invoice. Rows keep every other field.
  window.DHB_CLOUD_EDIT_INVOICE = id => {
    const rows = (window.DHB_CLOUD_ITEMS || []).filter(x => x.rec && x.rec.invoiceId === id); if (!rows.length) return;
    const meta = (window.DHB_CLOUD_INVOICES || []).find(x => x && x.id === id) || null;
    resetForm(); editingInv = { id, base: meta ? JSON.parse(JSON.stringify(meta)) : null };
    FM().loadInvoice(meta || { id, vatMode: 'unknown' }, rows[0].rec.purchaseDate, rows.map(x => x.rec.paid));
    $('walAdd').textContent = 'احفظ تعديل الفاتورة'; $('walCancel').hidden = false; say('walMsg', '');
    $('walForm').scrollIntoView({ block: 'start' });
  };
  async function saveInvoiceEdit(c) {
    const btn = $('walAdd'), m = LG().buildInvoiceMeta({ id: c.invoiceEdit, mode: c.mode, sub: c.sub, vat: c.vat, total: c.total });
    if (m.error) return say('walMsg', 'راجع أرقام الضريبة. ما اتحفظش أي حاجة.', 'err');
    btn.disabled = true; FM().setBusy(true);
    try {
      const base = editingInv.base;
      const r = await writeAccount((items, invs) => {
        const cur = (Array.isArray(invs) ? invs : []).find(x => x && x.id === m.invoice.id) || null;
        if (!(Array.isArray(items) ? items : []).some(x => x && x.invoiceId === m.invoice.id)) throw Object.assign(new Error('gone'), { ar: LG().GONE_AR });
        if ((base || cur) && !(base && cur && LG().sameRow(cur, base))) throw Object.assign(new Error('changed'), { ar: LG().CHANGED_AR });
        return LG().applyInvoiceEdit(items, invs, m.invoice, c.date);
      }, 'walMsg', 'walLogin');
      if (r) { say('walMsg', 'اتعدّلت الفاتورة في حسابك.', 'ok'); resetForm(); }
    } catch (e) { say('walMsg', (e && e.ar) || 'تعذّر الحفظ. ما اتغيّر أي حاجة.', 'err'); if (e && (e.message === 'changed' || e.message === 'gone')) { resetForm(); refresh(); say('walMsg', e.ar, 'err'); } }
    finally { FM().setBusy(false); }
  }
  const OWNED = ['stones', 'basis', 'stoneG', 'promise', 'making', 'stamp', 'qty', 'unitGrams', 'purpose'];
  $('walForm').addEventListener('submit', async () => {
    const btn = $('walAdd'); if (btn.disabled) return;
    const INV = window.DHB_INVOICE, photo = !editingId && INV && INV.active();
    if (unsure && attempt) {
      btn.disabled = true; say('walMsg', 'بتأكد من حالة آخر حفظ…'); const st = await rowState(attempt.rowIds[0]); FM().update();
      if (st === 'found') { say('walMsg', 'الفاتورة كانت اتحفظت فعلاً. ما اتضافتش مرة تانية. راجع القائمة.', 'ok'); resetForm(); refresh(); if (photo) INV.afterSave(); return; }
      if (st === 'unknown') { say('walMsg', 'مش قادرين نتأكد لو آخر حفظ تم. افتح قائمة قطعك وتأكد قبل ما تضيف تاني. ما هنكرر الإضافة من غير تأكيد.', 'err'); return; }
      unsure = false;
    }
    if (!$('walRev').checked) return say('walMsg', 'لازم تراجع الأرقام وتعلّم على «راجعت الأرقام مع الفاتورة» قبل الحفظ.', 'err');
    if (photo && !radio('walAtt')) return say('walMsg', 'اختر: هل تريد إرفاق صورة الفاتورة ولا لا؟', 'err');
    const c = FM().collect();
    if (!c.date) return say('walMsg', 'اكتب تاريخ الشراء صح: يوم / شهر / سنة.', 'err');
    if (c.invoiceEdit) return saveInvoiceEdit(c);
    if (!attempt) attempt = { invId: editingId ? (editBase.invoiceId || uid()) : uid(), rowIds: c.lines.map(() => uid()) };
    if (editingId) attempt.rowIds = [editingId];
    if (attempt.rowIds.length !== c.lines.length) attempt.rowIds = c.lines.map(() => uid());
    const keep = editingId && c.lines[0].keepWeight;
    const lines = c.lines.map((l, i) => Object.assign({ id: attempt.rowIds[i] }, keep ? { whole: '1', frac: '' } : {}, l, keep ? { whole: '1', frac: '' } : {}));
    if (keep && LG().readQty(lines[0].qty).value !== (editBase.qty || 1)) return say('walMsg', 'الوزن المحفوظ بدقة أكبر من ٣ أرقام. لو غيّرت العدد، اكتب وزن القطعة من جديد.', 'err');
    const built = LG().buildInvoice({ id: attempt.invId, date: c.date, mode: editingId ? 'unknown' : c.mode, sub: c.sub, vat: c.vat, total: c.total }, lines);
    if (built.error) return say('walMsg', 'راجع الخانات (النوع والوزن والمبلغ والمصنعية والدمغة والفصوص). ما اتحفظش أي حاجة.', 'err');
    if (keep) { const r0 = built.rows[0]; r0.grams = editBase.grams; if (editBase.qty > 1) { r0.qty = editBase.qty; r0.unitGrams = editBase.unitGrams; } else { delete r0.qty; delete r0.unitGrams; } }
    if (c.lines.some(l => l.type === 'bar' && !(editBase && editBase.type === 'bar' && editBase.karat !== 24) && Number(l.karat) !== 24)) return say('walMsg', 'السبيكة عيارها 24.', 'err');
    btn.disabled = true; say('walMsg', ''); FM().setBusy(true);
    let wroteImage = null, reusedId = null;
    try {
      const was = editingId, base = editBase;
      if (photo && radio('walAtt') === 'yes') {
        // Archive first: if the image cannot be stored, nothing is added and every field stays as typed.
        const ses = INV.session();
        if (ses.saved) { try { const ex = await (await lib()).loadDoc('gold/inv_' + ses.saved.id); if (!ex) ses.saved = null; } catch (_) { ses.saved = null; } }
        if (!ses.saved) {
          let pr; try { pr = await INV.prepareArchive(); } catch (e) { throw Object.assign(new Error('img'), { ar: e && e.code === 'TOO_BIG' ? 'الصورة كبيرة قوي حتى بعد التصغير. ما اتحفظش أي حاجة. ممكن تختار «لا».' : 'تعذّر تجهيز الصورة. ما اتحفظش أي حاجة. جرّب تاني أو اختر «لا».' }); }
          const L0 = await lib(), u0 = L0.currentUser();
          if (!u0 || !u0.emailVerified) throw Object.assign(new Error('auth'), { ar: 'لازم تكون مسجّل الدخول بحساب مؤكد علشان الصورة تتحفظ. ما اتحفظش أي حاجة.' });
          const iid = uid();
          try { await L0.saveDoc('gold/inv_' + iid, { v: 1, type: pr.type, bytes: pr.bytes, data: pr.data, created: new Date().toISOString() }); }
          catch (e) { throw Object.assign(new Error('img'), { ar: 'تعذّر حفظ الصورة في حسابك. ما اتحفظش أي حاجة، والقيم زي ما هي. جرّب تاني أو اختر «لا».' }); }
          ses.saved = { id: iid, type: pr.type, bytes: pr.bytes }; wroteImage = iid;
        }
        built.rows.forEach(rw => { rw.invoiceImage = Object.assign({}, ses.saved); }); if (!wroteImage) reusedId = ses.saved.id;
      }
      let r;
      try {
        r = await writeAccount((items, invs) => {
          if (!was) { const m = LG().mergeInvoice(items, invs, built); if (reusedId) m.imageOps = [{ op: 'require', id: reusedId }]; return m; }
          const cur = Array.isArray(items) ? items : [], now = cur.find(i => i && i.id === was), b0 = built.rows[0];
          if (!now) throw Object.assign(new Error('gone'), { ar: LG().GONE_AR });
          if (!LG().sameRow(now, base)) throw Object.assign(new Error('changed'), { ar: LG().CHANGED_AR });
          // Only fields this form owns change on the newest copy; anything else on the row (legacy additions or tax, invoice link and image, unknown fields) is kept.
          return { items: cur.map(i => { if (!i || i.id !== was) return i; const n = Object.assign({}, i, { label: b0.label, type: b0.type, karat: b0.karat, grams: b0.grams, purchaseDate: b0.purchaseDate, paid: b0.paid });
            OWNED.forEach(k => { delete n[k]; }); OWNED.forEach(k => { if (b0[k] !== undefined) n[k] = b0[k]; }); return n; }) };
        }, 'walMsg', 'walLogin');
      } catch (e) {
        // An unclear failure (network, server) may still have saved the rows: look at the saved list before touching the image or telling the owner anything.
        const known = e && ['changed', 'gone', 'img', 'auth', 'imggone'].includes(e.message);
        if (!known && !was) {
          const st = await rowState(attempt.rowIds[0]);
          if (st === 'found') { r = true; wroteImage = null; }
          else if (st === 'unknown') { unsure = true; wroteImage = null; throw Object.assign(new Error('unsure'), { ar: 'مش متأكدين لو الفاتورة اتحفظت (النت أو الخدمة مش مستقرة). ما تضيفهاش تاني دلوقتي: افتح قائمة قطعك وتأكد، أو اضغط حفظ مرة تانية وهنتأكد الأول.' }); }
        }
        if (!r) {
          // Nothing was saved. An image written only for this attempt must not be left behind.
          if (wroteImage) { try { await dropImageIfUnused(wroteImage); INV.session().saved = null; } catch (_) {} }
          if (reusedId) { let ex = true; try { ex = await (await lib()).loadDoc('gold/inv_' + reusedId); } catch (_) {} if (!ex) { INV.session().saved = null; throw Object.assign(new Error('imggone'), { ar: 'صورة الفاتورة اتحذفت من مكان تاني. ما اتحفظش أي حاجة. اختر «لا» أو اختار الصورة من جديد.' }); } }
          if (!known && !was) { attempt = null; unsure = false; throw Object.assign(new Error('absent'), { ar: 'اتأكدنا: الفاتورة ما اتحفظتش. تقدر تحاول تاني.' }); }
          attempt = null; unsure = false; throw e;
        }
      }
      if (r) {
        say('walMsg', was ? 'اتعدّلت في حسابك.' : (photo ? 'تمت الإضافة بنجاح.' : 'اتحفظت في حسابك.'), 'ok'); resetForm();
        if (photo) INV.afterSave();
      }
    } catch (e) { say('walMsg', (e && e.ar) || 'تعذّر الحفظ.', 'err'); if (e && (e.message === 'changed' || e.message === 'gone')) { resetForm(); refresh(); say('walMsg', e.ar, 'err'); } }
    finally { FM().setBusy(false); }
  });
  // One tap on an old row: set only the stones choice, and only if nobody has set it meanwhile. Nothing else changes.
  window.DHB_CLOUD_CLASSIFY = async (id, stones) => {
    if (!['with', 'without'].includes(stones)) return;
    try {
      let skipped = false;
      const r = await writeAccount(items => { const cur = Array.isArray(items) ? items : []; const t = cur.find(i => i && i.id === id);
        if (!t) throw Object.assign(new Error('gone'), { ar: 'القطعة دي اتحذفت من مكان تاني. ما اتحفظش أي تعديل.' });
        if (t.stones) { skipped = true; return {}; }
        return { items: cur.map(i => (i && i.id === id ? Object.assign({}, i, { stones }) : i)) }; }, 'walMsg', 'walLogin');
      if (skipped) await refresh();
      if (r) say('walMsg', skipped ? 'القطعة دي اتحدد لها اختيار من مكان تاني، سيبناه زي ما هو.' : 'اتحفظ اختيارك.', 'ok');
    } catch (e) { say('walMsg', (e && e.ar) || 'تعذّر الحفظ. ما اتغيّرش أي حاجة، حاول مرة أخرى.', 'err'); }
  };

  // ---- invoice image at row level: view, download, delete image (the row stays) ----
  // Remove a stored image only if, on the NEWEST list, no row points at it. Returns true if removed or already gone.
  async function dropImageIfUnused(iid) {
    const L = await lib(), d = await L.loadDoc('gold/items');
    if (refs(d && d.items, iid, null)) return 'kept';
    await L.deleteDoc('gold/inv_' + iid); return 'removed';
  }
  const refs = (items, iid, exceptRow) => (Array.isArray(items) ? items : []).some(i => i && i.id !== exceptRow && i.invoiceImage && i.invoiceImage.id === iid);
  async function loadImage(iid) {
    const L = await lib(), d = await L.loadDoc('gold/inv_' + iid);
    if (!d || typeof d.data !== 'string' || !/^image\/(jpeg|png|webp)$/.test(d.type || '')) throw Object.assign(new Error('noimg'), { ar: 'الصورة مش موجودة في حسابك.' });
    const bin = atob(d.data), u8 = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) u8[k] = bin.charCodeAt(k);
    return { blob: new Blob([u8], { type: d.type }), type: d.type };
  }
  window.DHB_INV_VIEW = async (iid, download, name) => {
    try {
      say('walMsg', 'بحمّل الصورة…'); const { blob, type } = await loadImage(iid), url = URL.createObjectURL(blob);
      if (download) { const a = document.createElement('a'); a.href = url; a.download = (name || 'invoice') + (type === 'image/png' ? '.png' : type === 'image/webp' ? '.webp' : '.jpg'); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000); say('walMsg', 'اتنزّلت الفاتورة.', 'ok'); return; }
      const ov = document.createElement('div'); ov.id = 'invView'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'عرض الفاتورة'); ov.style.cssText = 'position:fixed;inset:0;z-index:99;background:#000d;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:16px;gap:12px';
      const im = document.createElement('img'); im.src = url; im.alt = 'صورة الفاتورة'; im.style.cssText = 'max-width:100%;max-height:78vh;object-fit:contain;border-radius:12px;background:#fff1';
      const cl = document.createElement('button'); cl.type = 'button'; cl.className = 'x-btn'; cl.textContent = 'إغلاق'; cl.onclick = () => { ov.remove(); URL.revokeObjectURL(url); };
      ov.append(im, cl); document.body.append(ov); say('walMsg', '');
    } catch (e) { say('walMsg', (e && e.ar) || 'تعذّر تحميل الصورة. جرّب تاني.', 'err'); }
  };
  // Delete only the image from a row. The row, its numbers and other rows from the same invoice stay. The stored image goes only when no row uses it.
  window.DHB_INV_DELETE = async (rowId, base) => {
    try {
      let iid = null, last = false;
      const r = await writeAccount(items => {
        const cur = Array.isArray(items) ? items : [], now = cur.find(i => i && i.id === rowId);
        if (!now) throw Object.assign(new Error('gone'), { ar: LG().GONE_AR });
        if (!now.invoiceImage) return { gone: true };
        if (base && !LG().sameRow(now, base)) throw Object.assign(new Error('changed'), { ar: LG().CHANGED_AR });
        iid = now.invoiceImage.id; last = !refs(cur, iid, rowId);
        return { imageOps: last ? [{ op: 'delete', id: iid }] : [], items: cur.map(i => { if (!i || i.id !== rowId) return i; const n = Object.assign({}, i); delete n.invoiceImage; return n; }) };
      }, 'walMsg', 'walLogin');
      if (!r) return;
      if (r.gone) { await refresh(); say('walMsg', 'مفيش صورة على السطر ده.', 'ok'); return; }
      if (last) say('walMsg', 'اتحذفت صورة الفاتورة من حسابك. السطر زي ما هو.', 'ok');
      else say('walMsg', 'اتشالت الصورة من السطر. نفس الصورة لسه مرتبطة بقطعة تانية من نفس الفاتورة.', 'ok');
    } catch (e) { say('walMsg', (e && e.ar) || 'تعذّر حذف الصورة. حاول مرة أخرى.', 'err'); if (e && (e.message === 'changed' || e.message === 'gone')) refresh(); }
  };

  // ---- delete a piece from the account ----
  window.DHB_CLOUD_DELETE = async (id, base) => {
    let gone = null, lastRef = false;
    try { const r = await writeAccount((items, invs) => {
        const cur = Array.isArray(items) ? items : [], now = cur.find(i => i && i.id === id);
        if (!now) return { already: true }; // already deleted elsewhere: nothing to remove, nothing resurrected
        if (base && !LG().sameRow(now, base)) throw Object.assign(new Error('changed'), { ar: LG().CHANGED_AR });
        if (now.invoiceImage) { gone = now.invoiceImage.id; lastRef = !refs(cur, gone, id); }
        const next = removeItem(cur, id); return { items: next, invoices: LG().pruneInvoices(next, invs), imageOps: gone && lastRef ? [{ op: 'delete', id: gone }] : [] }; }, 'walMsg', 'walLogin');
      if (r && r.already) { await refresh(); say('walMsg', 'القطعة دي كانت اتحذفت من مكان تاني، ما اتغيّر حاجة.', 'ok'); } else if (r) say('walMsg', 'اتحذفت من حسابك.', 'ok'); }
    catch (e) { say('walMsg', (e && e.ar) || 'تعذّر الحذف. حاول مرة أخرى.', 'err'); if (e && (e.message === 'changed' || e.message === 'gone')) refresh(); }
  };

  // ---- move one device piece into the account (user's choice, one at a time) ----
  function fillPieces() {
    const sel = $('waPiece'), keep = sel.value, items = locals();
    sel.replaceChildren();
    items.forEach(i => { const o = document.createElement('option'); o.value = i.id; o.textContent = (i.note || 'ذهب') + ' • عيار ' + i.k + ' • ' + i.g + ' جم • دفعت ' + i.paid; sel.append(o); });
    if (keep && items.some(i => i.id === keep)) sel.value = keep;
    $('waBox').hidden = items.length === 0;
  }
  $('waType').addEventListener('change', () => { $('waPur').hidden = $('waType').value !== 'jewelry'; });
  $('waPiece').addEventListener('focus', fillPieces);
  new MutationObserver(fillPieces).observe($('walRows'), { childList: true });
  fillPieces();
  $('waSave').addEventListener('click', async () => {
    const btn = $('waSave'); if (btn.disabled) return;
    const l = locals().find(i => i.id === $('waPiece').value);
    if ($('waType').value === 'jewelry' && !(document.querySelector('input[name=waP]:checked') || {}).value) return say('waMsg', 'اختر غرض الاقتناء: زينة أو ادخار / استثمار.', 'err');
    const b = buildRecord(l && { id: l.id, k: l.k, g: l.g, paid: l.paid, note: l.note }, { type: $('waType').value, date: $('waDate').value || '', purpose: $('waType').value === 'jewelry' ? (document.querySelector('input[name=waP]:checked') || {}).value : undefined });
    if (b.error) return say('waMsg', b.error, 'err');
    btn.disabled = true; say('waMsg', '');
    try {
      const r = await writeAccount(items => mergeItem(items, b.rec), 'waMsg', 'waLogin');
      if (r) say('waMsg', r.added ? 'اتنقلت إلى حسابك مع السعر الذي دفعته. القطعة لسه محفوظة على جهازك كمان.' : 'القطعة دي موجودة في حسابك بالفعل. لم يتغيّر شيء.', 'ok');
    } catch (e) { say('waMsg', (e && e.ar) || 'تعذّر النقل. القطعة لسه على جهازك، حاول مرة أخرى.', 'err'); }
    finally { btn.disabled = false; }
  });

  // ---- restore a backup file into the account: preview first, then one write on the user's tap ----
  let restoreItems = null;
  const TN = { bar: 'سبيكة', coin: 'جنيه', jewelry: 'مصوغات', scrap: 'كسر' };
  const line = (tag, text) => { const e = document.createElement(tag); e.textContent = text; return e; };
  function showPlan(parsed) {
    const box = $('walRestorePlan'), R = window.DHB_RESTORE; box.replaceChildren(); restoreItems = null; $('walRestoreGo').hidden = true;
    if (parsed.error) return say('walRestoreMsg', parsed.error, 'err');
    const plan = R.planRestore((window.DHB_CLOUD_ITEMS || []).map(i => i.rec || {}), parsed.items);
    const head = t => { const h = document.createElement('p'); h.className = 'lab gl'; h.textContent = t; return h; };
    box.append(head(plan.add.length ? 'هيتضاف ' + plan.add.length + ' قطعة' : 'مفيش قطع جديدة تتضاف'));
    plan.add.forEach(r => { const row = document.createElement('div'); row.className = 'row';
      const rh = document.createElement('div'); rh.className = 'rh'; rh.append(line('span', r.label || TN[r.type]), line('span', Number.isFinite(r.paid) ? r.paid.toLocaleString('en-US') + ' جنيه' : 'المدفوع مش مكتوب'));
      row.append(rh, line('p', TN[r.type] + ' • عيار ' + r.karat + ' • ' + r.grams + ' جرام • ⁦' + r.purchaseDate.split('-').reverse().join('/') + '⁩'));
      row.lastChild.className = 'hint'; box.append(row); });
    if (plan.same.length) box.append(Object.assign(line('p', plan.same.length + ' قطعة موجودة في حسابك بالفعل، ومش هتتكرر.'), { className: 'hint' }));
    const noPurpose = plan.add.filter(r => r.type === 'jewelry' && !r.purpose).length;
    if (noPurpose) box.append(Object.assign(line('p', noPurpose + ' مصوغات من غير غرض (زينة ولا ادخار). بعد الإضافة افتحها وحدد الغرض.'), { className: 'hint' }));
    if (parsed.skipped.length) { const d = document.createElement('details'); d.className = 'd'; const sm = document.createElement('summary'); sm.append(line('span', parsed.skipped.length + ' سطر مش هيرجع'), line('small', 'اعرف ليه')); d.append(sm); const inner = document.createElement('div'); parsed.skipped.forEach(k => inner.append(Object.assign(line('p', 'سطر ' + k.line + (k.label ? ' (' + k.label + ')' : '') + ': ' + k.why), { className: 'hint' }))); d.append(inner); box.append(d); }
    say('walRestoreMsg', '');
    if (plan.add.length) { restoreItems = plan.add; $('walRestoreGo').hidden = false; }
  }
  if ($('walRestoreFile')) {
    $('walRestoreFile').addEventListener('change', e => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      if (f.size > 2e6) return say('walRestoreMsg', 'الملف كبير أوي على إنه نسخة من دهبي.', 'err');
      const rd = new FileReader(); rd.onload = () => showPlan(window.DHB_RESTORE.parseBackup(rd.result)); rd.onerror = () => say('walRestoreMsg', 'تعذّر قراءة الملف.', 'err'); rd.readAsText(f);
    });
    $('walRestoreGo').addEventListener('click', async () => {
      const btn = $('walRestoreGo'), items = restoreItems; if (btn.disabled || !items) return; btn.disabled = true;
      try {
        let added = 0;
        const r = await writeAccount(cur => { const p = window.DHB_RESTORE.planRestore(cur, items); added = p.add.length; return { items: (Array.isArray(cur) ? cur : []).concat(p.add) }; }, 'walRestoreMsg', 'walLogin');
        if (r) { $('walRestorePlan').replaceChildren(); btn.hidden = true; restoreItems = null; $('walRestoreFile').value = ''; say('walRestoreMsg', added ? 'اتضاف ' + added + ' قطعة لحسابك.' : 'كل القطع كانت موجودة بالفعل. ما اتغيّرش حاجة.', 'ok'); }
      } catch (e) { say('walRestoreMsg', (e && e.ar) || 'تعذّر الحفظ. ما اتضافش حاجة، حاول مرة أخرى.', 'err'); }
      finally { btn.disabled = false; }
    });
  }

  document.addEventListener('visibilitychange', () => { if (!document.hidden) { fillPieces(); refresh(); } });
  window.addEventListener('storage', e => { if (e.key === SESSION) refresh(); });
  refresh();
})();
