/* JustEdit: the "working on this device" overlay for on-device AI and slow renders. Loaded on demand, the first time
   something is busy (the Design Studio's loader map, module "aishimmer"; the recipe studio through LE.lazy). Pages with
   le-feedback.js use the shared wave (le-orb.js) instead; this one is for a page without it.

     var h = LE.aiShimmer.attach(target, opts);   ->  { setProgress(0..1 | null), setText(text), stop(), done() }

   A field of small round dots on a hexagonal grid over the picture; two soft waves travel across it at different angles
   and speeds and light up larger dots as they pass, and a band of light with iridescent dots sweeps over it, back and
   forth. The photo stays visible under a light veil.

   opts:
     text      pill text, e.g. "Applying the look on this device" (no pill when absent); " 40%" is added by setProgress
     delay     ms before it shows (default 0); a stop() before then shows nothing, so quick jobs never flicker
     rect      function () -> a client rect ({ left, top, width, height }) to cover instead of the whole target: a layer on
               the Design Studio canvas. Read again when the page scrolls, resizes or is touched, and every 300 ms
     before    an element of the target to insert the overlay before (stacking under the target's own busy box)
     spacing   dot spacing in CSS pixels (default: from the size, 6 to 11)

   Why it is built this way (owner, 15 December 2026: on an iPhone the loading animation slowed and glitched while the AI
   worked): every moving part is a layer that moves by transform or opacity in CSS keyframes, so the browser's compositor
   runs it on its own. The page's thread can be busy for seconds (the model starting, a 12 MP photo being read) and the
   dots keep moving at the screen's rate. No canvas, no frame loop, no blend modes and no backdrop filter (on iOS those
   repaint over a moving layer); every moving layer is at most about the size of the overlay, so WebKit does not draw it
   as tiles that the busy page would have to paint as they come into view (docs/FEEDBACK.md, "Smooth while the AI
   works"). The fade in waits in CSS too (animation-delay), so an overlay asked for just before a long task still appears
   on time. The pill does not change size as the share counts up (tabular figures, a single digit padded with a figure
   space) and its words change at most five times a second.
   Reduced motion or Pause motion: the dots hold still and the veil breathes slowly; nothing travels. */
(function () {
  'use strict';
  var LE = window.LE = window.LE || {};
  if (LE.aiShimmer) return;

  var mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  function still() {
    if (mq && mq.matches) return true;
    if (document.documentElement.classList.contains('lh-still')) return true;
    try { return localStorage.getItem('le-home-still') === '1'; } catch (e) { return false; }
  }
  var live = [];
  var stats = { frames: 0, ms: 0, max: 0, mode: 'css' };
  var TEXT_MS = 200;   /* the pill's words change at most this often */

  /* The stylesheet sits next to this script; the studio's loader may have added it already. */
  (function css() {
    if (document.querySelector('link[href*="le-ai-shimmer.css"]')) return;
    var me = document.currentScript || document.querySelector('script[src*="le-ai-shimmer.js"]');
    if (!me || !me.src) return;
    var l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = me.src.replace(/js\/le-ai-shimmer\.js.*$/, 'css/le-ai-shimmer.css');
    document.head.appendChild(l);
  })();

  /* ---------- One overlay ---------- */
  function attach(target, opts) {
    opts = opts || {};
    var none = function () {};
    if (!target) return { setProgress: none, setText: none, stop: none, done: none };
    var calm = still();
    var host = document.createElement('div');
    host.className = 'le-shim' + (opts.rect ? ' is-rect' : '') + (calm ? ' is-still' : '');
    host.setAttribute('aria-hidden', 'true');
    host.setAttribute('data-le-shimmer', '1');
    /* veil, resting dots, two travelling waves of lit dots, the band of light (each wave and the band: a moving window
       and, inside it, a picture of the dots that moves the other way by the same amount, so the dots stay put) */
    host.innerHTML = '<i class="le-shim-veil"></i><i class="le-shim-dots"></i>' +
      (calm ? '' : '<b class="le-shim-w"><i></i></b><b class="le-shim-w is-2"><i></i></b><b class="le-shim-b"><i></i></b>');
    var pill = null, label = opts.text || '', frac = null, shown = '', textT = 0, lastText = 0;
    if (label) {
      pill = document.createElement('div');
      pill.className = 'le-shim-pill';
      pill.setAttribute('role', 'status');
      pill.innerHTML = '<span class="le-shim-dot" aria-hidden="true"></span><span class="le-shim-t"></span><span class="le-shim-n"></span>';
      host.appendChild(pill);
      host.removeAttribute('aria-hidden');
    }
    function paintPill(words) {
      textT = 0;
      if (!pill) return;
      var p = frac != null ? Math.round(frac * 100) : -1, t = label + '…', n = p < 0 ? '' : (p < 10 ? ' \u2007' : ' ') + p + '%';
      if (t + n === shown) return;
      shown = t + n;
      if (!words) lastText = Date.now();   /* only a change of the share counts towards the limit */
      if (pill.children[1].textContent !== t) pill.children[1].textContent = t;
      pill.children[2].textContent = n;
    }
    /* at most one change of words per TEXT_MS: progress can arrive hundreds of times a second while a model downloads */
    function sayLater() {
      if (textT || !pill) return;
      var wait = TEXT_MS - (Date.now() - lastText);
      if (wait <= 0) paintPill(); else textT = setTimeout(paintPill, wait);
    }
    paintPill(true);
    if (opts.rect && getComputedStyle(target).position === 'static') target.style.position = 'relative';

    var dead = false, shown0 = false, iv = 0, cssW = 0, cssH = 0, sp = 0;
    var me = { host: host };

    /* Size and place. Only geometry is written here, and only when it changed; nothing is drawn. */
    function size() {
      var w, h;
      if (opts.rect) {
        var r = opts.rect(), tr = target.getBoundingClientRect();
        if (!r || !(r.width > 1) || !(r.height > 1)) { host.style.visibility = 'hidden'; return; }
        host.style.visibility = '';
        var L = Math.round(r.left - tr.left + target.scrollLeft) + 'px', T = Math.round(r.top - tr.top + target.scrollTop) + 'px';
        if (host.style.left !== L) host.style.left = L;
        if (host.style.top !== T) host.style.top = T;
        w = Math.round(r.width); h = Math.round(r.height);
        if (w !== cssW || h !== cssH) { host.style.width = w + 'px'; host.style.height = h + 'px'; }
      } else {
        w = host.clientWidth; h = host.clientHeight;
      }
      if (!(w > 1 && h > 1) || (w === cssW && h === cssH)) return;
      cssW = w; cssH = h;
      var s = Math.round(opts.spacing || Math.max(6, Math.min(11, Math.max(w, h) / 80)));
      if (s !== sp) { sp = s; host.style.setProperty('--s', s + 'px'); }
    }
    var raf = 0;
    function soon() { if (!raf && !dead) raf = requestAnimationFrame(function () { raf = 0; if (!dead) size(); }); }
    var EV = ['resize', 'scroll', 'wheel', 'pointermove', 'touchmove', 'keydown'], cap = { capture: true, passive: true };

    function show() {
      if (dead || shown0) return;
      shown0 = true;
      if (opts.before && opts.before.parentNode === target) target.insertBefore(host, opts.before); else target.appendChild(host);
      size();
      if (!sp) { sp = Math.round(opts.spacing || 8); host.style.setProperty('--s', sp + 'px'); }
      host.classList.add('is-on');
      if (opts.rect) { EV.forEach(function (k) { window.addEventListener(k, soon, cap); }); iv = setInterval(soon, 300); }
    }
    /* The overlay goes on the page at once and waits for its delay in CSS (the fade's animation-delay): a page that is
       busy when the delay ends cannot hold it back. A stop() before then takes it away unseen. */
    if (opts.delay > 0) host.style.setProperty('--d', Math.round(opts.delay) + 'ms');
    show();

    me.setProgress = function (f) { frac = f == null || !isFinite(f) ? null : Math.max(0, Math.min(1, f)); if (frac === 1 || frac === null) paintPill(); else sayLater(); };
    me.setText = function (t) { var n = t || label; if (n !== label) { label = n; paintPill(true); } };
    function end(cls) {
      if (dead) return;
      dead = true;
      clearTimeout(textT); clearInterval(iv);
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      EV.forEach(function (k) { window.removeEventListener(k, soon, cap); });
      var i = live.indexOf(me);
      if (i >= 0) live.splice(i, 1);
      function gone() { if (host.parentNode) host.parentNode.removeChild(host); }
      if (!shown0) return;
      /* still waiting for its delay: never seen, so it simply goes */
      var waited = opts.delay > 0 ? Date.now() - born : 1e9;
      if (waited < opts.delay || calm) { gone(); return; }
      host.classList.remove('is-on');
      host.classList.add(cls);
      setTimeout(gone, cls === 'is-done' ? 520 : 220);   /* the fade out is 200 ms (done: one last pass, 500 ms) */
    }
    var born = Date.now();
    me.stop = function () { end('is-off'); };
    me.done = function () { end('is-done'); };
    me.place = soon;
    live.push(me);
    return me;
  }

  LE.aiShimmer = {
    attach: attach,
    /* The overlay draws nothing on the page's thread any more: every frame is the compositor's. Kept for callers. */
    stats: function () { return { frames: stats.frames, avg: 0, max: 0, mode: stats.mode }; },
    resetStats: function () { stats.frames = 0; stats.ms = 0; stats.max = 0; },
    count: function () { return live.length; },
    measure: false
  };
})();
