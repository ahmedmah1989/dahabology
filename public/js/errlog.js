/* Dahabology error reports: tells the owner when a visitor's screen hits a JavaScript error,
   without the visitor having to complain.
   Privacy: no account id, no email, no IP, no cookies, no typed values. A report carries only the
   error text (with emails, ids and every number removed), the file and line it came from, the page
   address WITHOUT its query or #part, the site version, and a coarse browser name
   (e.g. "Chrome 131 / Android"). Nothing is sent until an endpoint is configured.
   Inlined into every page's <head> by Head.astro so it is running before any other script. */
(function (root) {
  var MAX_PER_PAGE = 5, MAX_PER_SESSION = 20, MSG = 300, STACK = 900;
  // Browser noise that is not a bug in our code.
  var IGNORE = [/^Script error\.?$/i, /ResizeObserver loop/i, /^AbortError/i, /The operation was aborted/i,
    /Load failed$/i, /Failed to fetch$/i, /NetworkError when attempting to fetch/i, /network-request-failed/i];
  var EXTENSION = /(chrome|moz|safari(-web)?|ms-browser)-extension:\/\//i;

  function scrub(text, origin) {
    var s = String(text == null ? '' : text);
    if (origin) s = s.split(origin).join('');
    return s
      .replace(/https?:\/\/[^\s)'"]+/g, function (u) { try { var x = new URL(u); return x.host + x.pathname; } catch (e) { return '[link]'; } })
      .replace(/[?#][^\s:)'"]*/g, '')                         // drop query strings / #parts (may hold ids)
      .replace(/[^\s@'"<>()]+@[^\s@'"<>()]+\.[a-z]{2,}/gi, '[email]')
      .replace(/[A-Za-z0-9_\-]{28,}/g, '[id]')                // tokens, uids, keys
      .replace(/\d{5,}/g, '#')                                // phone numbers, amounts, long ids
      .replace(/\s+/g, ' ').trim();
  }
  function cut(s, n) { return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  function sourceOf(file, origin) {
    if (!file) return '';
    if (origin && file.indexOf(origin) === 0) return file.slice(origin.length).replace(/[?#].*$/, '');
    try { return new URL(file).host; } catch (e) { return 'other'; }
  }
  function browser(ua) {
    ua = String(ua || '');
    var os = /Android/.test(ua) ? 'Android' : /iPhone|iPad|iPod/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows'
      : /Mac OS X/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'other';
    var m = /(Edg|SamsungBrowser|OPR|Firefox|CriOS|Chrome|Version)\/(\d+)/.exec(ua);
    var name = !m ? 'other' : m[1] === 'Version' ? 'Safari' : m[1] === 'Edg' ? 'Edge' : m[1] === 'OPR' ? 'Opera' : m[1] === 'CriOS' ? 'Chrome' : m[1] === 'SamsungBrowser' ? 'Samsung' : m[1];
    return name + (m ? ' ' + m[2] : '') + ' / ' + os;
  }
  /** Turns a raw error event into a privacy-clean report, or null when it is noise. */
  function build(kind, info, env) {
    var origin = env.origin || '';
    var err = info.error;
    var msg = info.message || (err && typeof err === 'object' && err.message ? (err.name || 'Error') + ': ' + err.message : String(err || ''));
    var stack = err && typeof err.stack === 'string' ? err.stack : '';
    if (EXTENSION.test(info.filename || '') || EXTENSION.test(stack)) return null;
    // Any number in the message could be something the visitor typed (a price, a weight): hide them all.
    msg = cut(scrub(msg, origin).replace(/\d+(?:[.,٫]\d+)*/g, '#').replace(/[٠-٩]+/g, '#'), MSG);
    // Keep only stack frames (file:line), never the message line repeated at the top of it.
    stack = stack.split('\n').filter(function (l) { return /^\s*at\s|@.*:\d+:\d+\)?$/.test(l); }).join('\n');
    if (!msg && kind !== 'load') return null;
    for (var i = 0; i < IGNORE.length; i++) if (IGNORE[i].test(msg)) return null;
    var src = sourceOf(info.filename, origin);
    if (kind === 'error' && !src && !stack) return null;      // "Script error." from another site, no detail
    return {
      k: kind, m: msg, s: src, l: +info.lineno || 0, c: +info.colno || 0,
      st: cut(scrub(stack.split('\n').slice(0, 6).join('\n'), origin), STACK),
      p: String(env.path || '').replace(/[?#].*$/, '').slice(0, 120),
      v: String(env.version || '').slice(0, 40), b: browser(env.ua), a: env.app || 'web', on: env.online !== false, o: origin
    };
  }
  function signature(r) { return [r.k, r.m, r.s, r.l].join('|'); }

  if (typeof module === 'object' && module.exports) module.exports = { build: build, scrub: scrub, browser: browser, signature: signature, sourceOf: sourceOf };
  if (typeof window === 'undefined' || root !== window) return;

  var endpoint = root.DHB_ERR_ENDPOINT, version = root.DHB_ERR_VERSION || '';
  if (!endpoint || !/^https:\/\//.test(endpoint)) return;
  var sent = 0, seen = {};
  function app() {
    try {
      if (/^android-app:\/\//.test(document.referrer)) sessionStorage.setItem('dhb-app', 'android');
      if (sessionStorage.getItem('dhb-app') === 'android') return 'android';
    } catch (e) {}
    try { if (matchMedia('(display-mode: standalone)').matches) return 'installed'; } catch (e) {}
    return 'web';
  }
  function sessionSeen(sig) {
    try {
      var list = JSON.parse(sessionStorage.getItem('dhb-err') || '[]');
      if (list.indexOf(sig) >= 0 || list.length >= MAX_PER_SESSION) return true;
      list.push(sig); sessionStorage.setItem('dhb-err', JSON.stringify(list));
    } catch (e) {}
    return false;
  }
  function send(kind, info) {
    try {
      if (sent >= MAX_PER_PAGE || navigator.onLine === false) return;
      var r = build(kind, info, { origin: location.origin, path: location.pathname, version: version, ua: navigator.userAgent, app: app(), online: navigator.onLine });
      if (!r) return;
      var sig = signature(r);
      if (seen[sig] || sessionSeen(sig)) return;
      seen[sig] = 1; sent++;
      var body = JSON.stringify(r);
      // text/plain is a "simple" request: no preflight, no cookies, nothing readable comes back.
      if (!(navigator.sendBeacon && navigator.sendBeacon(endpoint, body)))
        fetch(endpoint, { method: 'POST', mode: 'no-cors', credentials: 'omit', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body: body }).catch(function () {});
    } catch (e) { /* reporting must never break the page */ }
  }
  addEventListener('error', function (e) {
    var t = e.target;
    if (t && t !== root && (t.tagName === 'SCRIPT' || t.tagName === 'LINK')) {
      var url = t.src || t.href || '';
      try { if (t.tagName === 'LINK' && t.sheet) return; } catch (x) { return; }   // the file came; only something it imports (e.g. fonts) failed
      if (url.indexOf(location.origin) === 0) send('load', { message: 'تعذر تحميل ملف', filename: url });   // our own script/style failed to load
      return;
    }
    send('error', { message: e.message, filename: e.filename, lineno: e.lineno, colno: e.colno, error: e.error });
  }, true);
  addEventListener('unhandledrejection', function (e) {
    var r = e.reason;
    send('promise', { error: r instanceof Error ? r : null, message: r instanceof Error ? '' : 'Unhandled: ' + (typeof r === 'string' ? r : (r && (r.code || r.message)) || typeof r) });
  });
  /** For code that catches an error on purpose but still wants the owner to know. */
  root.DHB_reportError = function (err, where) { send('caught', { error: err, message: err instanceof Error ? '' : String(err), filename: where ? location.origin + '/' + where : '' }); };
})(typeof window !== 'undefined' ? window : this);
