/* Kanva: one language + platform layer for every build.
   Language (runs everywhere, no LE_YANDEX needed):
     - Yandex SDK present -> the platform language (ysdk.environment.i18n.lang, requirement 2.14).
     - No SDK             -> the saved manual choice, else the browser language, applied directly.
     - Unsupported codes fall back the way the platform does: be, kk, uk, uz -> ru, else en.
   Loads assets/js/le-i18n.js when absent and assets/js/le-ru.js (the Russian interface layer) when
   Russian is active, and re-renders the studio chrome on every language change.
   Yandex-only (gated by LE_YANDEX): LoadingAPI.ready() at the exact moment the loading screen is hidden,
   GameplayAPI start/stop, a fullscreen ad on Save/Download and Menu presses, links kept inside the game, and the sw. */
(function (global) {
  'use strict';
  var d = global.document;
  if (!d) return;

  var YANDEX = !!global.LE_YANDEX;
  var Y = global.LE_YANDEX_STATE = { sdk: null, lang: 'en', ready: false, gameplay: false, adAt: 0 };
  var OFF = global.LE_YANDEX_OFF || {};
  var KEY = 'le-lang';
  var RU_FALLBACK = { be: 1, kk: 1, uk: 1, uz: 1 };
  var ruLoading = false;

  /* The browser language is applied directly, so the one-time offer banner is not needed. */
  d.documentElement.setAttribute('data-i18n-suggest', 'off');

  /* ---------- Language ---------- */
  function i18n() { return global.LE && global.LE.i18n; }
  function supported(c) { var x = i18n(); return !!(x && x.supported && x.supported(c)); }
  function norm(c) { c = String(c || '').toLowerCase().split('-')[0]; return c === 'in' ? 'id' : c; }
  function mapLang(c) { c = norm(c); return supported(c) ? c : (RU_FALLBACK[c] ? 'ru' : 'en'); }
  function saved() { try { var v = global.localStorage.getItem(KEY); return supported(v) ? v : ''; } catch (e) { return ''; } }
  function browserLang() {
    var n = global.navigator || {}, l = (n.languages && n.languages.length) ? n.languages : [n.language || ''];
    for (var i = 0; i < l.length; i++) { var c = norm(l[i]); if (supported(c)) return c; if (RU_FALLBACK[c]) return 'ru'; }
    return 'en';
  }
  function active() { var x = i18n(); if (x && x.lang) return x.lang(); return norm(d.documentElement.getAttribute('lang') || 'en'); }
  function root() { var r = d.documentElement.getAttribute('data-root') || ''; if (r && r.charAt(r.length - 1) !== '/') r += '/'; return r; }
  function envLang(sdk) { try { return sdk.environment && sdk.environment.i18n && sdk.environment.i18n.lang; } catch (e) { return ''; } }

  function apply(code) {
    code = mapLang(code);
    Y.lang = code;
    try {
      var x = i18n();
      if (x && x.set) { if (Y.want !== code || x.lang() !== code) { Y.want = code; x.set(code); } }
      else d.documentElement.setAttribute('lang', code);
    } catch (e) {}
    maybeRu();
  }

  function ensureRuntime(cb) {
    if (i18n() && i18n().set) { cb(); return; }
    if (d.querySelector('script[src*="le-i18n.js"]')) {
      var t = setInterval(function () { if (i18n() && i18n().set) { clearInterval(t); cb(); } }, 40);
      setTimeout(function () { clearInterval(t); cb(); }, 4000);
      return;
    }
    var s = d.createElement('script');
    s.src = root() + 'assets/js/le-i18n.js';
    s.onload = cb; s.onerror = cb;
    (d.head || d.documentElement).appendChild(s);
  }

  /* The Russian interface layer (same file the Yandex build links). Only when Russian is active. */
  function maybeRu() {
    if (active().indexOf('ru') !== 0) return;
    if (ruLoading || d.querySelector('script[data-le-ru],script[src*="le-ru.js"]')) return;
    ruLoading = true;
    var s = d.createElement('script');
    s.src = root() + 'assets/js/le-ru.js';
    s.setAttribute('data-le-ru', '');
    s.onload = function () { ruLoading = false; rerender(); };
    s.onerror = function () { ruLoading = false; };
    (d.head || d.documentElement).appendChild(s);
  }

  /* The studio rebuilds its chrome from the current language on render; nudge the visible parts. */
  function rerender() {
    try {
      var C = global.LEStudio;
      if (!C) return;
      if (C.renderHead) C.renderHead();
      if (C.renderRail) C.renderRail();
      if (C.renderToolbar) C.renderToolbar();
      if (C.renderFoot) C.renderFoot();
      if (C.S && C.S.panel && C.renderPanel) C.renderPanel(true);
      if (C.S && !C.S.project && C.showStart) C.showStart();
    } catch (e) {}
  }

  d.addEventListener('le-i18n', function () { Y.lang = active(); maybeRu(); rerender(); });

  /* ---------- Game Ready: exactly at the moment the loading screen is hidden (Yandex) ---------- */
  function whenLoadingHidden(cb) {
    var fired = false;
    var gateTag = d.querySelector('script[src*="le-phone-gate"]');
    var bootHidden = false, gateHidden = !gateTag;
    var head = d.getElementById('sx-head'), mo = null;
    function fire() {
      if (fired || !bootHidden || !gateHidden) return;
      fired = true;
      if (mo) mo.disconnect();
      cb();
    }
    function bootCheck() {
      if (bootHidden) return;
      var b = d.getElementById('sx-boot');
      if (!b || !b.isConnected || (head && head.childNodes.length > 0)) { bootHidden = true; fire(); }
    }
    if (head && global.MutationObserver) {
      mo = new MutationObserver(bootCheck);
      mo.observe(head, { childList: true, subtree: true, characterData: true });
    }
    bootCheck();
    if (gateTag) {
      var arm = function () {
        var G = global.LE && global.LE.phoneGate;
        if (G && G.done && typeof G.done.then === 'function') {
          G.done.then(function () { gateHidden = true; fire(); }, function () { gateHidden = true; fire(); });
          return true;
        }
        return false;
      };
      if (!arm()) {
        gateTag.addEventListener('load', arm);
        gateTag.addEventListener('error', function () { gateHidden = true; fire(); });
      }
    }
  }

  var syncGameplay = function () {};
  function markReady(sdk) {
    if (Y.ready) return;
    Y.ready = true;
    try { if (sdk.features && sdk.features.LoadingAPI) sdk.features.LoadingAPI.ready(); } catch (e) {}
    try { syncGameplay(); } catch (e) {}
  }

  /* ---------- Gameplay (Yandex) ---------- */
  function setGameplay(sdk, on) {
    if (Y.gameplay === on) return;
    Y.gameplay = on;
    try { if (on) sdk.features.GameplayAPI.start(); else sdk.features.GameplayAPI.stop(); } catch (e) {}
  }
  function bindGameplay(sdk) {
    var sx = d.getElementById('sx');
    if (!sx) return;
    syncGameplay = function () {
      if (!Y.ready) return;
      var editing = !sx.classList.contains('is-start') && d.visibilityState !== 'hidden';
      setGameplay(sdk, editing);
    };
    if (global.MutationObserver) new MutationObserver(syncGameplay).observe(sx, { attributes: true, attributeFilter: ['class'] });
    d.addEventListener('visibilitychange', syncGameplay);
    syncGameplay();
  }

  /* ---------- Ads (Yandex) ---------- */
  function adBreak(sdk, done) {
    var now = Date.now();
    if (now - Y.adAt < 1000) { if (done) done(); return; }
    Y.adAt = now;
    var was = Y.gameplay;
    if (was) setGameplay(sdk, false);
    var back = function () { if (done) done(); if (was) setGameplay(sdk, true); };
    try {
      sdk.adv.showFullscreenAdv({ callbacks: {
        onClose: function () { back(); },
        onError: function () { back(); }
      } });
    } catch (e) { back(); }
  }

  /* ---------- Boot: SDK -> platform language; no SDK -> saved || browser ---------- */
  function boot() {
    ensureRuntime(function () {
      var hasSdk = global.YaGames && typeof global.YaGames.init === 'function';
      if (hasSdk) {
        global.YaGames.init().then(function (sdk) {
          Y.sdk = sdk;
          global.ysdk = sdk;
          apply(envLang(sdk) || saved() || browserLang());
          try { console.log('Yandex Games SDK initialized, language:', Y.lang); } catch (e) {}
          if (YANDEX) {
            try { bindGameplay(sdk); } catch (e) {}
            whenLoadingHidden(function () {
              /* The app is ready when everything visible is ready, including the inspiration feed (лента).
                 The feed gets a short grace period; if it is not ready by then, it is closed (not shown)
                 so a slow feed cannot keep the app from starting. */
              var feedP = (typeof window.LE_START_FEED_READY === 'object' && window.LE_START_FEED_READY && typeof window.LE_START_FEED_READY.then === 'function') ? window.LE_START_FEED_READY : null;
              if (!feedP) { markReady(sdk); return; }
              var done = false;
              var timer = setTimeout(function () {
                if (done) return; done = true;
                try { if (window.LE && window.LE.templates && typeof window.LE.templates.closeGallery === 'function') window.LE.templates.closeGallery(); } catch (e) {}
                markReady(sdk);
              }, 2000);
              feedP.then(function () { if (done) return; done = true; clearTimeout(timer); markReady(sdk); }, function () { if (done) return; done = true; clearTimeout(timer); markReady(sdk); });
            });
          }
        }, function () { apply(saved() || browserLang()); });
      } else {
        apply(saved() || browserLang());
      }
    });
  }

  /* ---------- Yandex-only listeners and service worker ---------- */
  if (YANDEX) {
    /* No browser context menu on a long press or right click (the studio's own menus still open). Text fields keep it. */
    d.addEventListener('contextmenu', function (e) {
      var t = e.target;
      if (t && t.closest && t.closest('input, textarea, [contenteditable="true"]')) return;
      e.preventDefault();
    }, true);

    /* Fullscreen ad right when the person presses Save/Download in the header or the Menu button (not after the file is done). */
    d.addEventListener('click', function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      if (t.closest('#sx-head .sx-download, #sx-head .sx-logo-btn[data-cmd="fileMenu"], #sx-head .sx-logo-home, #sx-head [data-home]')) {
        if (Y.sdk) { try { adBreak(Y.sdk); } catch (err) {} }
      }
    }, true);

    d.addEventListener('click', function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (!a || a.hasAttribute('download')) return;
      var href = a.getAttribute('href') || '';
      if (!href || href.charAt(0) === '#' || /^(blob:|data:|javascript:|mailto:|tel:)/i.test(href)) return;
      var u;
      try { u = new URL(a.href, location.href); } catch (err) { return; }
      if (u.origin === location.origin && u.pathname === location.pathname) return;
      e.preventDefault();
      e.stopPropagation();
    }, true);

    try {
      if ('serviceWorker' in global.navigator && /^https?:$/.test(location.protocol)) {
        var regSw = function () {
          setTimeout(function () {
            try { global.navigator.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' }).catch(function () {}); } catch (e) {}
          }, 2500);
        };
        if (d.readyState === 'complete') regSw(); else global.addEventListener('load', regSw);
      }
    } catch (e) {}
  }

  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', boot); else boot();

  /* For the console and tests. */
  global.LE_YANDEX_API = { adBreak: function () { if (Y.sdk) adBreak(Y.sdk); }, lang: function () { return active(); }, apply: apply, browser: browserLang };
})(typeof window !== 'undefined' ? window : this);
