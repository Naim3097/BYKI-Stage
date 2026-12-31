// The 404 page's only script (07 §4.6; ruling C17): classic and deferred, so the strict CSP allows it.
// 1. Cleans the path the way src/router/path.js normalizePath does (slashes, case, trailing slash). If the
//    clean path is a page, it replaces the address with it, keeping the query and fragment: /Adapter and
//    //adapter land on /adapter. It only ever replaces the path, so it never leaves the site.
// 2. On /ms paths it puts the Malay heading line and block first, and sets lang="ms" and the Malay title.
// The page list is the JSON in <script type="application/json" id="known-paths">, written by
// tools/prerender.mjs; the browser does not run it as code.
(function () {
  var doc = document;
  var loc = window.location;
  var clean = String(loc.pathname || '/').replace(/\\/g, '/').replace(/\/{2,}/g, '/');
  if (clean.charAt(0) !== '/') clean = '/' + clean;
  if (clean.length > 1) clean = clean.replace(/\/+$/, '') || '/';
  clean = clean.toLowerCase();

  var known = [];
  try {
    var data = doc.getElementById('known-paths');
    known = JSON.parse((data && data.textContent) || '[]');
  } catch (e) {
    known = [];
  }
  if (clean !== loc.pathname && known.indexOf(clean) !== -1) {
    loc.replace(clean + loc.search + loc.hash);
    return;
  }

  if (clean === '/ms' || clean.indexOf('/ms/') === 0) {
    doc.documentElement.setAttribute('lang', 'ms');
    var lines = doc.querySelectorAll('[data-lang="ms"]');
    for (var i = 0; i < lines.length; i += 1) {
      var ms = lines[i];
      var parent = ms.parentNode;
      var en = parent && parent.querySelector('[data-lang="en"]');
      if (en && en.parentNode === parent) parent.insertBefore(ms, en);
      if (ms.getAttribute('data-title')) doc.title = ms.getAttribute('data-title');
    }
  }
})();
