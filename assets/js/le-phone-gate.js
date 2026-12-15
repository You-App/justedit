/* JustEdit: phones get the basic edits' files before editing starts, with our pets racing while they download.
   docs/LOADING.md "Phones: the basic edits first". Owner, 15 December 2026: "Mobile version should at least download all
   the required files for the basic edits before allowing the users to do the edits".

   Each studio page has a few bytes inline in its head that decide "phone" (a coarse pointer and a screen whose short
   side is under 600 CSS px; window.LE_PHONE_GATE = true or false decides instead) and only then add this file (async,
   data-studio="design" | "pdf" | "recipes" | "lab"). Desktops and tablets never download it.

   It counts the page's own scripts and styles as they arrive, then asks for the studio's basic set (STUDIOS below) and
   counts those too. The race is drawn only when it is needed: at once on a first visit, and on a page the offline worker
   already serves only if the files are still not in after 700 ms (they come from the device, so it normally never shows).
   While it shows, the page under it is inert. A file that is not part of the basic set never holds editing back; one that
   is shows Try again and Start editing anyway. Nothing waits on purpose: the race ends the moment the last file is in.
   What does not fit under the 4 MB rule is asked for right after, in the background (`after` below).
   API (tests): LE.phoneGate.state() -> { phase, done, total, shown, failed, essentials }, LE.phoneGate.done (a promise). */
(function () {
  'use strict';
  var w = window, d = document, LE = w.LE = w.LE || {};
  if (LE.phoneGate) return;
  var me = d.currentScript || d.querySelector('script[src*="le-phone-gate.js"]');
  var KIND = (me && me.getAttribute('data-studio')) || 'lab';
  var JS = me && me.src ? me.src.replace(/le-phone-gate\.js.*$/, '') : '';
  var still = !!(w.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var controlled = !!(navigator.serviceWorker && navigator.serviceWorker.controller);
  function abs(u) { try { return new URL(u, location.href).href; } catch (e) { return u; } }

  /* ---------- What each studio needs for its basic edits ----------
     now: the blocking set, asked for once the page's own scripts have run. after: asked for the moment editing starts.
     Sizes (raw, with each page's own files) are held under 4 MB by tests/phone-preload.test.js. */
  function mods(ids, essential) { return ids.map(function (id) { return { mod: id, essential: essential }; }); }
  var STUDIOS = {
    /* Open or drop a photo, adjust, filters, crop, text, shapes, undo, download. Crop and undo are in the page itself. */
    design: {
      title: 'Getting the Design Studio ready',
      expect: 40,
      now: function () {
        return mods(['color', 'tools', 'ctxmenu', 'pages', 'photo', 'lookslib', 'looks', 'fontlib', 'fontorig', 'textlayouts', 'assets', 'elements', 'export', 'share'])
          .concat([{ label: 'effects', files: 12, tags: true, url: JS + 'fx/le-fx-gl.js', run: function () { return LE.fxBoot && LE.fxBoot.load(); }, essential: false },
            { label: 'text font', files: 2, run: function () { return LE.fonts && LE.fonts.load && LE.fonts.load('Plus Jakarta Sans', { weight: 700 }); }, essential: false }]);
      },
      /* The rest of what the first selection asks for (collages, backgrounds, template fields, privacy, cut-out). */
      after: function () { return mods(['collage', 'background', 'shapefill', 'variables', 'privacy', 'cutout'], false); }
    },
    /* Open, view, edit text, sign, pages, download. Sign and Pages are in the page itself. */
    pdf: {
      title: 'Getting the PDF Studio ready',
      expect: 8,
      now: function () {
        var P = LE.pdf;
        return [{ label: 'PDF reader', files: 1, tags: true, url: JS.replace(/js\/$/, 'vendor/pdf.min.js'), run: function () { return P && P.readyView && P.readyView(); } },
          { label: 'PDF reader worker', files: 1, run: function () { return warmFetch(JS.replace(/js\/$/, 'vendor/pdf.worker.min.js')); }, essential: false }]
          .concat(mods(['inspector', 'edittext', 'editable']));
      },
      /* Writing (pages, signing, edited text and the download) needs pdf-lib and fontkit: 1.3 MB that do not fit beside the
         reader under the 4 MB rule. They start the moment editing does, long before a file is chosen and saved. */
      after: function () { return [{ label: 'PDF writer', files: 2, run: function () { return LE.pdf && LE.pdf.ready && LE.pdf.ready(); }, essential: false }]; }
    },
    /* Load a photo, apply a look (Expert looks draw with the effect renderer), Adjust, download. */
    recipes: {
      title: 'Getting the recipe studio ready',
      expect: 15,
      now: function () {
        return [script('le-recipes-export.js', 'download'), script('le-looks.js', 'looks', false), script('le-ai-shimmer.js', 'working overlay', false),
          { label: 'effects', files: 12, tags: true, url: JS + 'fx/le-fx-gl.js', run: function () { return LE.fxBoot && LE.fxBoot.load(); } }];
      },
      after: function () { return []; }
    },
    /* Shape, mockup and gradient studios: their default preset and its controls. */
    lab: {
      title: 'Getting the studio ready',
      expect: 1,
      now: function () {
        /* The studios mount on DOMContentLoaded too; a moment later their own "ready" (the mockup's first scene) exists. */
        return [{ label: 'page', files: 0, run: function () { return loaded; }, essential: false, cap: 8000 },
          { label: 'fonts', files: 0, run: function () { return d.fonts && d.fonts.ready; }, essential: false, cap: 4000 },
          { label: 'first scene', files: 1, run: function () { return new Promise(function (ok) { setTimeout(ok, 0); }).then(function () { return w.LEMockupLab && w.LEMockupLab.ready; }); } }];
      },
      after: function () { return []; }
    }
  };
  var S = STUDIOS[KIND] || STUDIOS.lab;

  /* ---------- Counting files ---------- */
  var files = {}, order = [], counting = true;
  function track(url, el) {
    if (!counting || !url || !/\.(js|css)(\?|#|$)/.test(url)) return;
    url = abs(url);
    if (!files[url]) { files[url] = { done: false }; order.push(url); }
    var f = files[url];
    if (f.done) return;
    if (seen(url)) { f.done = true; paint(); return; }
    if (el && !el._leGate) {
      el._leGate = 1;
      el.addEventListener('load', function () { done(url); });
      el.addEventListener('error', function () { done(url); });
    }
    paint();
  }
  function seen(url) { try { return performance.getEntriesByName(url).some(function (e) { return e.responseEnd > 0; }); } catch (e) { return false; } }
  function done(url) { url = abs(url); if (files[url] && !files[url].done) { files[url].done = true; paint(); } }
  function scan(root) {
    var list = root.querySelectorAll ? root.querySelectorAll('script[src],link[href]') : [];
    if (root.matches && root.matches('script[src],link[href]')) list = [root].concat([].slice.call(list));
    [].forEach.call(list, function (el) {
      if (el.tagName === 'LINK' && !/stylesheet|preload/.test(el.rel)) return;
      track(el.getAttribute('src') || el.getAttribute('href'), el);
    });
  }
  var mo = w.MutationObserver ? new MutationObserver(function (recs) { recs.forEach(function (r) { [].forEach.call(r.addedNodes, function (n) { if (n.nodeType === 1) scan(n); }); }); }) : null;
  if (mo) mo.observe(d.documentElement, { childList: true, subtree: true });
  scan(d);
  /* Extra units for work that is not a tag of its own (a fetched worker, a font face, a scene's photos). Work that arrives as
     tags (a module's files, the effect renderer's parts) holds its expected count until it is in, so the total does not
     jump when the tags appear; before the studio's list is known, the studio's usual count stands in for it. */
  var extra = { done: 0, total: 0 }, started = false;
  function counts() {
    var n = 0, hold = 0;
    order.forEach(function (u) { if (files[u].done) n++; });
    if (!started) hold = S.expect || 0;
    else jobs.forEach(function (j) { if (j.tags && !j.ok && !j.err) hold += j.files || 0; });
    return { done: n + extra.done, total: order.length + extra.total + hold };
  }

  /* ---------- Jobs ---------- */
  function warmFetch(url) {
    return fetch(url, { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); });
  }
  function script(name, label, essential) {
    return { label: label, files: 1, tags: true, url: JS + name, essential: essential !== false, run: function () { var u = JS + name; return LE.lazy ? LE.lazy(u) : addScript(u); } };
  }
  function addScript(u) {
    return new Promise(function (ok, no) { var s = d.createElement('script'); s.src = u; s.async = true; s.onload = ok; s.onerror = function () { s.remove(); no(new Error(u)); }; d.head.appendChild(s); });
  }
  function timeout(p, ms) { return Promise.race([p, new Promise(function (ok, no) { setTimeout(function () { no(new Error('slow')); }, ms); })]); }
  function runJob(j) {
    var M = LE.modules;
    if (j.mod) {
      if (!M || !M.has || !M.has(j.mod)) return Promise.resolve();
      var info = M.list().filter(function (x) { return x.id === j.mod; })[0];
      if (info && info.label && !j.label) j.label = info.label;
      if (info && !info.loaded) { track(info.src); if (info.css) track(info.css); }
      return timeout((M.warm || M.need)(j.mod), j.cap || 45000).then(function () { if (info) { done(info.src); if (info.css) done(info.css); } });
    }
    if (j.mine == null) j.mine = j.tags ? 0 : (j.files || 0);
    if (!j.counted) { j.counted = true; extra.total += j.mine; }
    var p;
    try { p = Promise.resolve(j.run()); } catch (e) { p = Promise.reject(e); }
    return timeout(p, j.cap || 45000).then(function () { if (!j.paid) { j.paid = true; extra.done += j.mine; paint(); } });
  }
  var jobs = [];
  function runAll(list) {
    return Promise.all(list.map(function (j) {
      if (j.ok) return null;
      return runJob(j).then(function () { j.ok = true; j.err = null; }, function (e) {
        j.err = e || new Error('failed');
        /* Not part of the basic set: count it as settled, editing goes on without it. */
        if (!j.essential && !j.paid) { j.paid = true; extra.done += j.mine || 0; }
        paint();
      });
    }));
  }

  /* ---------- The race ---------- */
  var ui = null, shown = false, phase = 'loading', best = 0, finished = false, doneAt = 0;
  var CSS = '.le-gate{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:calc(env(safe-area-inset-top) + 16px) calc(env(safe-area-inset-right) + 16px) calc(env(safe-area-inset-bottom) + 16px) calc(env(safe-area-inset-left) + 16px);background:#F6F6F4;color:#111113;font:500 15px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-user-select:none;user-select:none;touch-action:none;transition:opacity .16s ease}' +
    '.le-gate.is-out{opacity:0;pointer-events:none}.le-gate-in{width:min(420px,100%);display:grid;gap:12px}' +
    '.le-gate h2{margin:0;color:inherit;font-size:20px;line-height:1.2;font-weight:650;letter-spacing:-.01em}.le-gate p{margin:0;color:#5B5D66}' +
    '.le-gate-track{position:relative;padding:8px 0;border-radius:16px;background:#FFFFFF;border:1px solid rgba(0,0,0,.08);box-shadow:0 1px 2px rgba(0,0,0,.04),0 8px 24px -16px rgba(0,0,0,.2);overflow:hidden}' +
    '.le-gate-lane{position:relative;height:52px;margin:0 12px;border-bottom:1px dashed rgba(0,0,0,.12)}.le-gate-lane:last-of-type{border-bottom:0}' +
    '.le-gate-finish{position:absolute;top:0;bottom:0;right:16px;width:8px;background:repeating-conic-gradient(#111113 0 25%,#FFFFFF 0 50%) 0 0/8px 8px;opacity:.7}' +
    '.le-gate-pet{position:absolute;left:0;top:4px;width:44px;height:44px;transition:transform .45s cubic-bezier(.2,.8,.2,1);will-change:transform}.le-gate-trail{position:absolute;left:0;bottom:8px;height:4px;width:100%;border-radius:2px;background:var(--c);opacity:.35;transform-origin:0 50%;transform:scaleX(0);transition:transform .45s cubic-bezier(.2,.8,.2,1)}' +
    '.le-gate-pet>i{display:block;width:100%;height:100%;animation:le-gate-sway var(--sway,2.4s) ease-in-out infinite alternate}' +
    '.le-gate-pet svg{display:block;width:100%;height:100%;animation:le-gate-hop .34s ease-in-out infinite alternate;animation-delay:var(--hop,0s)}' +
    '.le-gate-pet .pt-shadow{fill:#0A1432;opacity:.16}' +
    '.le-gate.is-done .le-gate-pet>i,.le-gate.is-done .le-gate-pet svg,.le-gate.is-error .le-gate-pet>i,.le-gate.is-error .le-gate-pet svg{animation:none}' +
    '@keyframes le-gate-hop{from{transform:translateY(0)}to{transform:translateY(-5px)}}@keyframes le-gate-sway{from{transform:translateX(-6px)}to{transform:translateX(6px)}}' +
    '.le-gate-bar{height:6px;border-radius:3px;background:rgba(0,0,0,.08);overflow:hidden}.le-gate-bar i{display:block;height:100%;width:100%;border-radius:3px;background:#2563EB;transform-origin:0 50%;transform:scaleX(0);transition:transform .3s ease}' +
    '.le-gate-count{font-variant-numeric:tabular-nums;font-size:13px}' +
    '.le-gate-acts{display:flex;flex-wrap:wrap;gap:8px}.le-gate-acts[hidden]{display:none}.le-gate button{min-height:44px;padding:0 16px;border-radius:12px;border:1px solid rgba(0,0,0,.12);background:#FFFFFF;color:#111113;font:600 15px/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;cursor:pointer}' +
    '.le-gate button.is-primary{background:#1D4ED8;border-color:#1D4ED8;color:#FFFFFF}.le-gate button:active{transform:scale(.98)}.le-gate button:focus-visible{outline:none;box-shadow:0 0 0 3px rgba(37,99,235,.45)}' +
    '[data-theme=dark] .le-gate{background:#0F0F10;color:#F2F2F3}[data-theme=dark] .le-gate p{color:#A1A1AA}[data-theme=dark] .le-gate-track{background:#1C1C1E;border-color:rgba(255,255,255,.08)}' +
    '[data-theme=dark] .le-gate-lane{border-color:rgba(255,255,255,.12)}[data-theme=dark] .le-gate-finish{background:repeating-conic-gradient(#F2F2F3 0 25%,#1C1C1E 0 50%) 0 0/8px 8px}[data-theme=dark] .le-gate-bar{background:rgba(255,255,255,.12)}[data-theme=dark] .le-gate-bar i{background:#60A5FA}' +
    '[data-theme=dark] .le-gate-pet .pt-shadow{fill:#000;opacity:.4}[data-theme=dark] .le-gate button{background:#1C1C1E;color:#F2F2F3;border-color:rgba(255,255,255,.16)}[data-theme=dark] .le-gate button.is-primary{background:#3B82F6;border-color:#3B82F6;color:#0B1020}' +
    '@media (prefers-reduced-motion:reduce){.le-gate,.le-gate-pet,.le-gate-trail,.le-gate-bar i{transition:none}.le-gate-pet>i,.le-gate-pet svg{animation:none}}';
  /* Our pets, the studio dock's body plan (le-studio-pets.js), drawn small. */
  var PETS = [
    { n: 'Miso the cat', fur: '#F6B66E', dark: '#D9893F', inner: '#FFD9DE', ears: 'cat', tail: 'long' },
    { n: 'Biscuit the corgi', fur: '#E9C9A0', dark: '#9C6B43', inner: '#C99067', ears: 'flop', tail: 'short' },
    { n: 'Mochi the bunny', fur: '#F7F1F4', dark: '#E3D3DC', inner: '#FFC4D3', ears: 'bunny', tail: 'puff', trail: '#F4A6BD' },
    { n: 'Kit the fox', fur: '#F28C45', dark: '#C9592A', inner: '#FFF4E8', ears: 'fox', tail: 'fox', muzzle: 1 }
  ];
  function art(p) {
    var f = p.fur, k = p.dark, i = p.inner, e = '';
    if (p.ears === 'cat') e = '<path d="M26 40 L30 14 L46 30Z" fill="' + f + '"/><path d="M74 40 L70 14 L54 30Z" fill="' + f + '"/><path d="M31 33 L32 21 L41 30Z" fill="' + i + '"/><path d="M69 33 L68 21 L59 30Z" fill="' + i + '"/>';
    else if (p.ears === 'fox') e = '<path d="M24 42 L26 10 L48 30Z" fill="' + f + '"/><path d="M76 42 L74 10 L52 30Z" fill="' + f + '"/><path d="M30 34 L29 18 L41 30Z" fill="#3A2A24"/><path d="M70 34 L71 18 L59 30Z" fill="#3A2A24"/>';
    else if (p.ears === 'bunny') e = '<ellipse cx="38" cy="18" rx="7" ry="18" fill="' + f + '"/><ellipse cx="38" cy="19" rx="3.5" ry="13" fill="' + i + '"/><ellipse cx="62" cy="18" rx="7" ry="18" fill="' + f + '"/><ellipse cx="62" cy="19" rx="3.5" ry="13" fill="' + i + '"/>';
    else e = '<ellipse cx="24" cy="46" rx="9" ry="16" fill="' + k + '" transform="rotate(18 24 46)"/><ellipse cx="76" cy="46" rx="9" ry="16" fill="' + k + '" transform="rotate(-18 76 46)"/>';
    var t = p.tail === 'puff' ? '<circle cx="22" cy="80" r="7" fill="' + f + '"/>' : p.tail === 'short' ? '<path d="M28 78 q-12 -4 -12 -16" stroke="' + k + '" stroke-width="6" fill="none" stroke-linecap="round"/>'
      : p.tail === 'fox' ? '<path d="M30 82 q-22 4 -20 -22 q8 8 22 10Z" fill="' + f + '"/><path d="M10 60 q2 8 8 10 q-6 -1 -9 -8Z" fill="#FFF4E8"/>' : '<path d="M28 80 q-18 0 -14 -22" stroke="' + f + '" stroke-width="6" fill="none" stroke-linecap="round"/>';
    return '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><ellipse class="pt-shadow" cx="50" cy="95" rx="26" ry="3.5"/>' + t +
      '<ellipse cx="50" cy="80" rx="23" ry="15" fill="' + f + '"/><ellipse cx="50" cy="84" rx="13" ry="9" fill="#fff" opacity=".55"/><ellipse cx="38" cy="92" rx="6" ry="4" fill="' + f + '"/><ellipse cx="62" cy="92" rx="6" ry="4" fill="' + f + '"/>' +
      e + '<ellipse cx="50" cy="52" rx="28" ry="24" fill="' + f + '"/>' + (p.muzzle ? '<path d="M30 58 Q50 80 70 58 Q60 70 50 70 Q40 70 30 58Z" fill="#FFF4E8"/>' : '') +
      '<ellipse cx="45" cy="53" rx="3.6" ry="4.4" fill="#2B2230"/><ellipse cx="65" cy="53" rx="3.6" ry="4.4" fill="#2B2230"/><circle cx="46.2" cy="51.4" r="1.3" fill="#fff"/><circle cx="66.2" cy="51.4" r="1.3" fill="#fff"/>' +
      '<ellipse cx="37" cy="61" rx="4.5" ry="2.6" fill="#FF8FA8" opacity=".55"/><ellipse cx="73" cy="61" rx="4.5" ry="2.6" fill="#FF8FA8" opacity=".55"/><path d="M53 59 h4 l-2 2.4Z" fill="#5A3A3A"/></svg>';
  }
  function build() {
    if (ui || !d.body) return ui;
    var st = d.createElement('style');
    st.textContent = CSS;
    var root = d.createElement('div');
    root.className = 'le-gate';
    root.id = 'le-gate';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-labelledby', 'le-gate-t');
    root.innerHTML = '<div class="le-gate-in"><h2 id="le-gate-t"></h2><p class="le-gate-sub">Downloading what your first edits need. Next time it opens at once, even offline.</p>' +
      '<div class="le-gate-track" aria-hidden="true">' + PETS.map(function (p, n) {
        return '<div class="le-gate-lane"><span class="le-gate-trail" style="--c:' + (p.trail || p.dark) + '"></span><div class="le-gate-pet" style="--sway:' + (2 + n * 0.45).toFixed(2) + 's;--hop:-' + (n * 0.09).toFixed(2) + 's" title="' + p.n + '"><i>' + art(p) + '</i></div></div>';
      }).join('') + '<span class="le-gate-finish"></span></div>' +
      '<div class="le-gate-bar" role="progressbar" aria-label="Files downloaded" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>' +
      '<p class="le-gate-count" aria-live="polite"></p><div class="le-gate-acts" hidden><button type="button" class="is-primary" data-gate="retry">Try again</button><button type="button" data-gate="skip">Start editing anyway</button></div></div>';
    root.querySelector('h2').textContent = S.title;
    root.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-gate]');
      if (!b) return;
      if (b.getAttribute('data-gate') === 'retry') retry(); else finish(true);
    });
    d.head.appendChild(st);
    d.documentElement.appendChild(root);
    ui = { root: root, style: st, pets: [].slice.call(root.querySelectorAll('.le-gate-pet')), trails: [].slice.call(root.querySelectorAll('.le-gate-trail')), bar: root.querySelector('.le-gate-bar'), fill: root.querySelector('.le-gate-bar i'), count: root.querySelector('.le-gate-count'), acts: root.querySelector('.le-gate-acts') };
    w.addEventListener('resize', paint);
    return ui;
  }
  function show() {
    if (shown || finished || !build()) return;
    shown = true;
    if (d.body) d.body.inert = true;
    paint();
  }
  /* Each pet keeps its own small lead or lag (lane n), all meet at the line at 100 %. */
  var LEAD = [0.06, -0.03, 0.02, -0.06];
  function paint() {
    if (!ui) return;
    var c = counts(), f = c.total ? c.done / c.total : 0;
    if (phase === 'done') f = 1; else f = Math.min(0.99, f);
    best = Math.max(best, f);
    var pct = Math.round(best * 100);
    ui.fill.style.transform = 'scaleX(' + best.toFixed(3) + ')';
    ui.bar.setAttribute('aria-valuenow', String(pct));
    var lane = ui.pets[0] && ui.pets[0].parentNode, width = lane ? lane.clientWidth : 0, span = Math.max(0, width - 44 - 12);
    ui.pets.forEach(function (el, n) {
      var x = still ? 0 : Math.max(0, Math.min(1, best + LEAD[n] * best * (1 - best) * 4));
      el.style.transform = 'translateX(' + Math.round(x * span) + 'px)';
      if (width) ui.trails[n].style.transform = 'scaleX(' + (still ? 0 : (x * span + 16) / width).toFixed(3) + ')';
    });
    if (phase === 'error') return;
    ui.count.textContent = phase === 'done' ? 'Ready' : (c.done + ' of ' + c.total + ' files, ' + pct + '%');
  }
  function failedJobs() { return jobs.filter(function (j) { return j.essential && j.err; }); }
  function showError() {
    phase = 'error';
    show();
    if (!ui) return;
    ui.root.classList.add('is-error');
    var f = failedJobs().map(function (j) { return j.label || j.mod; });
    ui.count.textContent = 'Some files did not download (' + f.join(', ') + '). Check the connection and try again.';
    ui.acts.hidden = false;
    var b = ui.acts.querySelector('[data-gate=retry]');
    if (b && b.focus) b.focus();
  }
  function retry() {
    if (!ui) return;
    phase = 'loading';
    ui.root.classList.remove('is-error');
    ui.acts.hidden = true;
    paint();
    go();
  }
  var resolveDone;
  var donePromise = new Promise(function (ok) { resolveDone = ok; });
  function finish(skipped) {
    if (finished) return;
    finished = true;
    phase = 'done';
    doneAt = w.performance ? performance.now() : 0;
    counting = false;
    if (mo) mo.disconnect();
    if (d.body) d.body.inert = false;
    if (ui) {
      paint();
      ui.root.classList.add('is-done');
      ui.root.setAttribute('aria-hidden', 'true');
      /* Editing is open at once; the pets cross the line while the loader fades (no waiting on it). */
      ui.root.classList.add('is-out');
      setTimeout(function () { ui.root.remove(); ui.style.remove(); w.removeEventListener('resize', paint); }, still ? 0 : 480);
    }
    w.setTimeout(function () { runAll(after); }, 0);
    resolveDone({ shown: shown, skipped: !!skipped, failed: jobs.filter(function (j) { return j.err; }).map(function (j) { return j.label || j.mod; }) });
  }

  /* ---------- Order of events ---------- */
  var loaded = new Promise(function (ok) { if (d.readyState === 'complete') ok(); else w.addEventListener('load', function () { ok(); }); });
  var after = [];
  function go() {
    runAll(jobs).then(function () {
      if (finished) return;
      if (failedJobs().length) showError(); else finish(false);
    });
  }
  function start() {
    try { jobs = (S.now() || []).filter(Boolean); } catch (e) { jobs = []; }
    try { after = (S.after() || []).filter(Boolean); } catch (e) { after = []; }
    jobs.forEach(function (j) { j.essential = j.essential !== false; });
    started = true;
    if (controlled) {
      var M = LE.modules, urls = [];
      jobs.forEach(function (j) {
        var info = j.mod && M && M.has && M.has(j.mod) ? M.list().filter(function (x) { return x.id === j.mod; })[0] : null;
        if (info) { urls.push(abs(info.src)); if (info.css) urls.push(abs(info.css)); }
        if (j.url) urls.push(abs(j.url));
      });
      keptLocally(urls);
    }
    go();
  }
  /* First visit: show from the first frame the body exists (a short grace so a fast connection does not flash it).
     Served by the offline worker: the held files are looked up in the worker's caches first. All there: the race never
     shows (the files are on the device; what is left is running them, which the person does not wait on), editing is
     not held, and the set is still run in the background. Something missing: shown after 700 ms if not in by then. */
  var local = controlled ? null : false;
  function keptLocally(urls) {
    if (!w.caches || !caches.match || !urls.length) { local = false; return; }
    Promise.all(urls.map(function (u) { return caches.match(u, { ignoreSearch: true }).then(function (r) { return !!r; }, function () { return false; }); }))
      .then(function (a) { local = a.every(Boolean); if (local && !shown) quiet = true; }, function () { local = false; });
  }
  var quiet = false;
  function later() {
    if (finished || quiet) return;
    if (local === null) { setTimeout(later, 150); return; }
    if (local) { quiet = true; return; }
    if (d.body) show();
    else d.addEventListener('DOMContentLoaded', show);
  }
  setTimeout(later, controlled ? 700 : 120);
  /* The studio's list needs the page's own scripts, deferred ones included. readyState is already "interactive" before
     deferred scripts run, so it does not say they have: the navigation entry's DOMContentLoaded end does. */
  function dclDone() {
    if (d.readyState === 'complete') return true;
    try { var n = performance.getEntriesByType('navigation')[0]; return !!(n && n.domContentLoadedEventEnd > 0); } catch (e) { return false; }
  }
  if (dclDone()) start();
  else {
    var once = function () { if (!started) start(); };
    d.addEventListener('DOMContentLoaded', function () { setTimeout(once, 0); });
    w.addEventListener('load', once);
  }

  LE.phoneGate = {
    done: donePromise,
    state: function () { var c = counts(); return { phase: phase, done: c.done, total: c.total, shown: shown, at: doneAt, controlled: controlled, local: local, kind: KIND, failed: jobs.concat(after).filter(function (j) { return j.err; }).map(function (j) { return j.label || j.mod; }), essentials: jobs.map(function (j) { return j.mod || j.label; }), after: after.map(function (j) { return j.mod || j.label; }) }; }
  };
})();
