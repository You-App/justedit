/* The command line and MCP page (agent-cli/, scripts/build-agent-cli-page.js, assets/css/agent-cli-page.css).
   - Copy buttons: the command goes to the clipboard and the button says so for a moment.
   - The hero session is typed out once, and the poster appears as its commands finish. The page already holds the whole
     session as text, finished: this only hides and shows it, so nothing moves, and with reduced motion, Save-Data or no
     script it simply stays finished. A button pauses it and plays it again.
   - The jobs and the design file become tabs (arrow keys, Home and End); without script every panel shows.
   - The night band's photo backdrop loads when it is near (as le-home.js does on the home page). */
(function () {
  'use strict';
  var doc = document;
  function all(sel, root) { return [].slice.call((root || doc).querySelectorAll(sel)); }
  var calm = !window.matchMedia || matchMedia('(prefers-reduced-motion: reduce)').matches || !!(navigator.connection && navigator.connection.saveData);

  /* ---------- Copy ---------- */
  var live = doc.createElement('p');
  live.className = 'sr-only'; live.setAttribute('role', 'status'); live.setAttribute('aria-live', 'polite');
  live.style.cssText = 'position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap';
  doc.body.appendChild(live);
  function legacy(text) {
    var ta = doc.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    doc.body.appendChild(ta); ta.select();
    var ok = false; try { ok = doc.execCommand('copy'); } catch (e) {}
    doc.body.removeChild(ta);
    return ok;
  }
  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacy(text); });
    return Promise.resolve(legacy(text));
  }
  doc.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('[data-ac-copy]');
    if (!btn) return;
    var word = btn.querySelector('[data-ac-word]'), text = btn.getAttribute('data-ac-copy');
    copy(text).then(function (ok) {
      clearTimeout(btn.__t);
      word.textContent = ok ? 'Copied' : 'Press Ctrl+C';
      btn.classList.toggle('is-done', ok);
      live.textContent = ok ? 'Copied: ' + text : 'Could not copy. Select the command and press Ctrl+C.';
      btn.__t = setTimeout(function () { word.textContent = 'Copy'; btn.classList.remove('is-done'); live.textContent = ''; }, 1600);
    });
  });

  /* ---------- Tabs ---------- */
  all('[data-ac-tabs]').forEach(function (box) {
    var tabs = all('[role="tab"]', box), panels = tabs.map(function (t) { return doc.getElementById(t.getAttribute('aria-controls')); });
    if (!tabs.length) return;
    function pick(i, focus) {
      tabs.forEach(function (t, k) {
        var on = k === i;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        panels[k].hidden = !on;
        panels[k].classList.toggle('is-in', on);
      });
      if (focus) { tabs[i].focus(); if (tabs[i].scrollIntoView) tabs[i].scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    }
    box.classList.add('is-live');
    pick(0);
    panels[0].classList.remove('is-in');
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { pick(i); });
      t.addEventListener('keydown', function (e) {
        var n = tabs.length, to = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? (i + 1) % n : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? (i + n - 1) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
        if (to < 0) return;
        e.preventDefault(); pick(to, true);
      });
    });
  });

  /* ---------- The night band's backdrop ---------- */
  var near = all('.lh-fluted, .lh-scene');
  if (near.length) {
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (xs) { xs.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add('is-near'); io.unobserve(x.target); } }); }, { rootMargin: '600px 0px' });
      near.forEach(function (el) { io.observe(el); });
    } else near.forEach(function (el) { el.classList.add('is-near'); });
  }

  /* The night band's glass tiles show a blurred copy of that backdrop, lined up with it (as le-home.js does). */
  (function () {
    var sec = doc.querySelector('.lh-priv'), sc = sec && sec.querySelector('.lh-fluted'), raf = 0;
    if (!sc || doc.documentElement.getAttribute('data-skin') !== 'aqua') return;
    function run() {
      raf = 0;
      if (getComputedStyle(sc).display === 'none') return;
      var r = sc.getBoundingClientRect(), k = Math.max(r.width / 1200, r.height / 760), bw = 1200 * k, bh = 760 * k;
      var ox = r.left + (r.width - bw) / 2, oy = r.top + (r.height - bh) / 2;
      all('.hp-tile', sec).forEach(function (el) {
        var e = el.getBoundingClientRect();
        el.style.setProperty('--fw', bw.toFixed(1) + 'px'); el.style.setProperty('--fh', bh.toFixed(1) + 'px');
        el.style.setProperty('--fx', (ox - e.left - 1).toFixed(1) + 'px'); el.style.setProperty('--fy', (oy - e.top - 1).toFixed(1) + 'px');
      });
    }
    function soon() { if (!raf) raf = requestAnimationFrame(run); }
    soon();
    window.addEventListener('resize', soon);
    if ('ResizeObserver' in window) new ResizeObserver(soon).observe(sec);
  })();

  /* Sections that are off screen pause their drifting lights and leaves (.lh-off, as on the home page). */
  if ('IntersectionObserver' in window) {
    var off = new IntersectionObserver(function (es) { es.forEach(function (x) { x.target.classList.toggle('lh-off', !x.isIntersecting); }); }, { rootMargin: '120px 0px' });
    all('.lh-home .home > section, .lh-home .home > footer').forEach(function (el) { off.observe(el); });
  }

  /* ---------- The hero session ---------- */
  var demo = doc.querySelector('[data-ac-demo]'), btn = doc.querySelector('[data-ac-replay]');
  if (!demo || !btn || calm) return;
  var stage = demo.closest('.ac-stage'), word = btn.querySelector('span');
  var steps = all('.ac-step', demo).map(function (el) {
    var cmd = el.querySelector('.ac-cmd');
    return { el: el, cmd: cmd, html: cmd.innerHTML, text: cmd.textContent };
  });
  var CHAR = 16, THINK = [520, 620, 420, 560], REST = 480;
  var timer = 0, at = 0, ch = 0, phase = 'idle', paused = false, caret = doc.createElement('i');
  caret.className = 'ac-caret';

  /* The command keeps its own markup while it is typed: the letters not typed yet stay in place, unseen, so the line
     wraps where it will end up and nothing moves. */
  function show(s, n) {
    s.cmd.innerHTML = s.html;
    var walk = doc.createTreeWalker(s.cmd, NodeFilter.SHOW_TEXT, null), nodes = [], node, seen = 0, placed = false;
    while ((node = walk.nextNode())) nodes.push(node);
    nodes.forEach(function (t) {
      var len = t.nodeValue.length, rest;
      if (seen + len <= n) { seen += len; return; }
      if (seen < n) { t = t.splitText(n - seen); seen = n; }
      rest = doc.createElement('span'); rest.className = 'ac-rest';
      t.parentNode.insertBefore(rest, t);
      if (!placed) { rest.parentNode.insertBefore(caret, rest); placed = true; }
      rest.appendChild(t);
      seen += len;
    });
    if (!placed) s.cmd.appendChild(caret);
  }
  function reset() {
    steps.forEach(function (s) { s.cmd.innerHTML = s.html; s.el.classList.remove('is-typed', 'is-typing', 'is-on'); });
    demo.classList.remove('is-done', 'ac-typing');
  }
  function finish() {
    clearTimeout(timer);
    reset();
    demo.removeAttribute('data-ac-at');
    phase = 'done'; paused = false;
    stage.classList.add('is-over'); word.textContent = 'Play again';
  }
  function tick() {
    if (paused) return;
    var s = steps[at];
    if (phase === 'type') {
      if (ch === 0) { s.el.classList.add('is-typing'); demo.classList.add('ac-typing'); }
      if (ch < s.text.length) { ch += 1; show(s, ch); timer = setTimeout(tick, CHAR + (s.text.charAt(ch - 1) === ' ' ? 26 : 0)); return; }
      phase = 'run'; timer = setTimeout(tick, THINK[at] || 500); return;
    }
    if (phase === 'run') {
      s.cmd.innerHTML = s.html;
      s.el.classList.remove('is-typing'); s.el.classList.add('is-typed', 'is-on');
      demo.setAttribute('data-ac-at', String(at + 1));
      at += 1; ch = 0;
      if (at < steps.length) { phase = 'type'; timer = setTimeout(tick, REST); return; }
      phase = 'done'; demo.classList.remove('ac-typing'); demo.classList.add('is-done');
      stage.classList.add('is-over'); word.textContent = 'Play again';
    }
  }
  function play() {
    clearTimeout(timer);
    reset();
    at = 0; ch = 0; phase = 'type'; paused = false;
    demo.setAttribute('data-ac-at', '0');
    stage.classList.remove('is-over'); word.textContent = 'Pause';
    timer = setTimeout(tick, 500);
  }
  btn.hidden = false;
  btn.addEventListener('click', function () {
    if (phase === 'done') { play(); return; }
    paused = !paused;
    stage.classList.toggle('is-over', paused);
    word.textContent = paused ? 'Play' : 'Pause';
    if (!paused) tick(); else clearTimeout(timer);
  });
  /* A reader who starts to select or tab into the session gets all of it at once. */
  demo.addEventListener('focusin', function () { if (phase !== 'done') finish(); });
  demo.addEventListener('pointerdown', function () { if (phase !== 'done') finish(); });
  doc.addEventListener('visibilitychange', function () { if (doc.hidden && phase !== 'done' && !paused) { paused = true; clearTimeout(timer); stage.classList.add('is-over'); word.textContent = 'Play'; } });
  play();
})();
