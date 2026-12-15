/* JustEdit: the Gradient studio, the page /gradient-maker/studio/. One of the studio family: it stands on the shared lab
   shell (LE.lab, le-studio-lab.js and studio-lab.css, docs/STUDIO-LAB.md) like the Shape studio, draws with the gradient
   engine (LE.grad, le-gradients.js) and edits with the shared gradient controls (LEGradEditor, le-grad-editor.js), the
   same ones the /gradient-maker/ page and the Design Studio's Gradient maker use. Nothing is rewritten here.

   Layout, in the order of the decisions:
     Library (left)   Ready-made | Shapes | Saved, a search and group chips, picture tiles. Pick what it is.
     Stage (centre)   the name and size, the live picture (drag the colours on the line of a linear gradient, or the dots
                      of a mesh), and a bar: Surprise me, Undo, Redo, Save.
     Settings (right) Colours (the key section), Adjust, Finish, More. Make it yours. Each has Reset.
     Footer           Copy CSS, picture size, Download SVG, Download PNG on the left; Add to design on the right.
   Phone: the picture on top, a pull-up sheet with four tabs (Looks, Colours, Adjust, More) and one bar at the bottom:
   Copy CSS, picture size, Download PNG. Add to design stays in the title row.

   Keys: Ctrl/Cmd+Z undo, Shift+Ctrl/Cmd+Z or Ctrl+Y redo, R surprise me, Escape closes the library slide-over.
   Deep links: ?preset=<id> (a ready-made gradient), ?shape=<id> (a shape), ?from=maker (the gradient the quick tool on
   /gradient-maker/ left in sessionStorage "le-gradient-carry").
   localStorage: "le-gradient-studio" (the last gradient and size), "le-gradient-favs" (saved, up to 200). No network.

   window.LEGradientStudio = { get(), set(spec, meta), size(), setSize(w, h), state(), undo(), redo(), surprise(), favs(),
     css(), svg(), png(), toStudio(), tab(name), sheet } (for tests and agents). */
(function (global) {
  'use strict';
  var doc = document, IT = global.IT || {};
  var host = doc.getElementById('gst');
  var LE = global.LE = global.LE || {};
  var G = LE.grad, GE = global.LEGradEditor, LAB = LE.lab;
  if (!host || !G || !GE || !LAB) return;

  function el(tag, cls, text) { var e = doc.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function clone(v) { return v == null ? v : JSON.parse(JSON.stringify(v)); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rnd() { return 1 + Math.floor(Math.random() * 999998); }
  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } return v; }
  var ROOT = doc.documentElement.getAttribute('data-root') || '../../';

  var ICON = {
    dice: '<rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="9" cy="9" r="1.2" fill="currentColor" stroke="none"/><circle cx="15" cy="15" r="1.2" fill="currentColor" stroke="none"/><circle cx="15" cy="9" r="1.2" fill="currentColor" stroke="none"/><circle cx="9" cy="15" r="1.2" fill="currentColor" stroke="none"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
    redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>',
    star: '<path d="m12 3.2 2.7 5.5 6 .9-4.35 4.25 1 6L12 17l-5.35 2.85 1-6L3.3 9.6l6-.9z"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    library: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    flip: '<path d="M7 7h11l-3-3M17 17H6l3 3"/>',
    refresh: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4.5h4.5"/>'
  };
  function icon(n) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICON[n] || '') + '</svg>'; }
  function button(label, o) {
    o = o || {};
    var b = el('button', 'sx-lab-btn' + (o.kind ? ' is-' + o.kind : '') + (o.size ? ' is-' + o.size : '') + (o.cls ? ' ' + o.cls : ''));
    b.type = 'button';
    if (o.id) b.id = o.id;
    b.innerHTML = (o.icon ? icon(o.icon) : '') + '<span class="gst-bl">' + esc(label) + '</span>' + (o.short ? '<span class="gst-bs">' + esc(o.short) + '</span>' : '');
    if (o.title) b.title = o.title;
    if (o.run) b.addEventListener('click', function (e) { o.run(e, b); });
    return b;
  }
  function setLabel(b, t) { var s = b.querySelector('.gst-bl'); if (s) s.textContent = t; }

  /* ---------- What there is to pick ---------- */
  var SIZES = [[1920, 1080, 'Wide, 1920 × 1080'], [1080, 1080, 'Square, 1080 × 1080'], [1080, 1350, 'Portrait post, 1080 × 1350'], [1080, 1920, 'Story, 1080 × 1920'],
    [1200, 630, 'Link preview, 1200 × 630'], [2560, 1440, 'Desktop wallpaper, 2560 × 1440'], [1170, 2532, 'Phone wallpaper, 1170 × 2532']];
  var SL = { spread: [0, 100], soft: [0, 100], scale: [25, 400], warp: [0, 100], grain: [0, 100], grainSize: [50, 400], vignette: [0, 100] };
  /* Shapes whose colours take turns on blobs, bands or points (the bar reorders them instead of placing them). */
  var SLOTS = ['mesh', 'aurora', 'liquid', 'orbs', 'ribbons', 'blobs', 'stripes', 'spot'];
  /* Every shape in one of five plain groups, in the order the library shows them. */
  var GROUPS = ['Smooth', 'Mesh and blobs', 'Textured', 'Light', 'Scenes'];
  var GROUP_OF = { linear: 0, radial: 0, conic: 0, silk: 0, metal: 0, holo: 0, mesh: 1, blobs: 1, liquid: 1, orbs: 1, swirl: 1, spot: 1,
    grainy: 2, stripes: 2, clouds: 2, ribbons: 2, aurora: 3, glow: 3, vignette: 3, leak: 3, dunes: 4, arch: 4, sunburst: 4, rings: 4 };
  function groupOf(type) { return GROUPS[GROUP_OF[type] == null ? 0 : GROUP_OF[type]]; }
  function typeOf(id) { return G.type(id) || { id: id, name: id, labels: {}, defaults: {} }; }
  var TYPES = (G.allTypes || G.types || []).slice().sort(function (a, b) { return (GROUP_OF[a.id] || 0) - (GROUP_OF[b.id] || 0); });
  /* Ready-made gradients: the studio's looks, a few of each shape, then one for each of the other shapes (the same 35 the
     /gradient-maker/ page offers, LEGradEditor.looks), each with a ready-made picture (LEGradEditor.lookImg). */
  var LOOKS = GE.looks(G);
  function lookById(id) {
    var hit = function (list) { return (list || []).filter(function (p) { return p && p.id === id && p.spec; })[0]; };
    return hit(LOOKS) || hit(G.studioPresets) || hit(G.presets) || null;
  }
  function specOf(p) { var n = clone(p.spec); delete n.id; if (!n.kind) n.kind = 'rich'; return G.clean(n) || n; }
  function keyOf(spec) { try { var s = clone(spec); delete s.name; return G.key ? G.key(s) : JSON.stringify(s); } catch (e) { return ''; } }

  /* ---------- State ---------- */
  var KEY = 'le-gradient-studio', FAV = 'le-gradient-favs', CARRY = 'le-gradient-carry';
  /* The first look: Spectrum edge (LEGradEditor.DEFAULT_LOOK). A deep link, the quick maker's gradient or the last one kept on
     this device wins over it (restore, below). */
  var FIRST = lookById(GE.DEFAULT_LOOK) || LOOKS[0];
  var st = { spec: specOf(FIRST), size: SIZES[0].slice(0, 2), name: FIRST.name, pick: FIRST.id };
  var favs = (store(FAV) || []).filter(function (f) { return f && f.id && f.spec && G.clean(f.spec); }).slice(0, 200);
  var touched = false;
  function load(spec, meta) {
    meta = meta || {};
    var c = G.clean(spec); if (!c) return false;
    st.spec = c; st.name = meta.name || typeOf(c.type).name; st.pick = meta.pick || '';
    if (meta.size && meta.size.length === 2) st.size = [clamp(Math.round(+meta.size[0]) || 1920, 16, 8000), clamp(Math.round(+meta.size[1]) || 1080, 16, 8000)];
    return true;
  }
  (function restore() {
    var q = new URLSearchParams(location.search), pr = q.get('preset'), sh = q.get('shape');
    if (q.get('from') === 'maker') {
      try {
        var c = JSON.parse(sessionStorage.getItem(CARRY) || 'null'); sessionStorage.removeItem(CARRY);
        if (c && c.spec && load(c.spec, { name: 'My gradient', size: c.size })) return;
      } catch (e) { /* the last one, below */ }
    }
    var P = pr && lookById(pr);
    if (P) { load(specOf(P), { name: P.name, pick: P.id }); return; }
    if (sh && G.type(sh)) { load(G.withType(st.spec, sh), { name: typeOf(sh).name }); return; }
    var last = store(KEY);
    if (last && last.spec) { try { load(last.spec, last); } catch (e) { /* keeps the first look */ } }
  })();
  /* base: the look the gradient started from (a ready-made one, a shape, a surprise). Reset goes back to it. */
  var base = clone(st.spec);
  var saveT = 0;
  function save() { clearTimeout(saveT); saveT = setTimeout(function () { store(KEY, { spec: st.spec, size: st.size, name: st.name, pick: st.pick }); }, 250); }

  /* Undo and redo. mark(tag, live) before a change: a drag (live changes with one tag, then its release) is one step. */
  var past = [], future = [], lastTag = '', lastLive = false;
  function snap() { return clone({ spec: st.spec, size: st.size, name: st.name, pick: st.pick, base: base }); }
  function mark(tag, live) {
    if (tag && tag === lastTag && lastLive) { lastLive = !!live; return; }
    past.push(snap()); if (past.length > 100) past.shift();
    future = []; lastTag = tag || ''; lastLive = !!live;
    histUI();
  }
  function applySnap(s) { st.spec = s.spec; st.size = s.size; st.name = s.name; st.pick = s.pick; base = s.base || clone(s.spec); lastTag = ''; lastLive = false; refresh(); }
  function undo() { if (!past.length) return; future.push(snap()); applySnap(past.pop()); say('Undone.'); }
  function redo() { if (!future.length) return; past.push(snap()); applySnap(future.pop()); say('Redone.'); }

  /* ---------- The page shell: header, the three panes, footer ---------- */
  host.innerHTML = '';
  host.classList.add('gst-page');
  var top = el('header', 'gst-top');
  top.innerHTML = '<a class="gst-brand" href="' + ROOT + '" aria-label="JustEdit home"><img src="' + ROOT + 'assets/icons/icon.svg" alt="" width="28" height="28"></a>' +
    '<nav class="gst-crumb" aria-label="Breadcrumb"><a href="../">Gradient maker</a><span aria-hidden="true">/</span><b class="gst-title">Gradient studio</b></nav>' +
    '<p class="gst-top-sub">Pick a look, make it yours, then download it or add it to a design.</p><span class="gst-grow"></span>';
  var acts = el('div', 'gst-top-acts');
  var themeBtn = button('Dark theme', { icon: 'moon', kind: 'ghost', cls: 'gst-theme' });
  themeBtn.setAttribute('data-theme-toggle', ''); themeBtn.querySelector('.gst-bl').setAttribute('data-theme-label', '');
  acts.appendChild(themeBtn); top.appendChild(acts);
  var root = el('div', 'sx-lab gst-root');
  var tabs = el('div', 'sx-lab-tabs'); tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', 'Gradient controls');
  var libPane = el('aside', 'sx-lab-lib'); libPane.setAttribute('aria-label', 'Library');
  var stage = el('section', 'sx-lab-stage'); stage.setAttribute('aria-label', 'Preview');
  var canvasBox = el('div', 'sx-lab-stage-canvas'); canvasBox.id = 'gst-stage'; canvasBox.tabIndex = -1;
  var bar = el('div', 'sx-lab-stagebar'); bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'Gradient');
  var insp = el('aside', 'sx-lab-insp'); insp.setAttribute('aria-label', 'Settings');
  stage.appendChild(canvasBox); stage.appendChild(bar);
  root.appendChild(libPane); root.appendChild(stage); root.appendChild(tabs); root.appendChild(insp);
  var foot = el('footer', 'gst-foot');
  var footLeft = el('div', 'sx-lab-foot-left'), footRight = el('div', 'sx-lab-foot-right');
  foot.appendChild(footLeft); foot.appendChild(footRight);
  host.appendChild(top); host.appendChild(root); host.appendChild(foot);
  function openLib(on) { root.classList.toggle('lib-open', on !== false); }

  /* Phone tabs: Looks and Shapes are the library's two lists; Colours, Adjust and More are the settings, one group at a time. */
  var TABS = [['looks', 'Looks'], ['shapes', 'Shapes'], ['colours', 'Colours'], ['adjust', 'Adjust'], ['more', 'More']], moreSec = null, sheet = null;
  function isLib(name) { return name === 'looks' || name === 'shapes'; }
  function tabUI(name) {
    root.setAttribute('data-gtab', name);
    root.setAttribute('data-tab', isLib(name) ? 'library' : 'settings');
    [].forEach.call(tabs.children, function (b) { var on = b.getAttribute('data-gtab') === name; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
  }
  function tab(name, focus) {
    if (!TABS.some(function (t) { return t[0] === name; })) return;
    var was = root.getAttribute('data-gtab');
    tabUI(name);
    if (focus) { var fb = tabs.querySelector('[aria-selected="true"]'); if (fb) fb.focus(); }
    if (name === 'more' && moreSec) moreSec.open = true;
    if (was !== name) { insp.scrollTop = 0; root.classList.remove('is-top-away'); }
    /* Looks and Shapes are the two lists of the library */
    if (name === 'shapes' && libTab !== 'shapes') setLib('shapes');
    else if (name === 'looks' && libTab === 'shapes') setLib('looks');
  }
  TABS.forEach(function (t, i) {
    var b = el('button', null, t[1]); b.type = 'button'; b.id = 'gst-tab-' + t[0]; b.setAttribute('data-gtab', t[0]); b.setAttribute('role', 'tab');
    b.addEventListener('click', function () { tab(t[0]); if (sheet && sheet.at() === 'peek') sheet.go('half'); });
    b.addEventListener('keydown', function (e) {
      var j = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : null;
      if (j == null) return;
      e.preventDefault(); tab(TABS[(j + TABS.length) % TABS.length][0], true);
    });
    tabs.appendChild(b);
  });

  /* ---------- Status line (inline feedback, read out by screen readers) ---------- */
  var status = el('span', 'sx-lab-status gst-status'); status.id = 'gst-status'; status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
  var sayT = 0;
  function say(msg) { status.textContent = msg; clearTimeout(sayT); sayT = setTimeout(function () { status.textContent = ''; }, 4000); }
  function morph(b, text) {
    var span = b.querySelector('.gst-bl') || b, was = span.getAttribute('data-was') || span.textContent;
    span.setAttribute('data-was', was); span.textContent = text; b.classList.add('is-done');
    clearTimeout(b._t); b._t = setTimeout(function () { span.textContent = span.getAttribute('data-was'); span.removeAttribute('data-was'); b.classList.remove('is-done'); }, 1500);
  }

  /* ---------- Library ---------- */
  var libTab = 'looks', group = 'all';
  var libTop = el('div', 'sx-lab-pane-top');
  var libSeg = LAB.seg(libTop, [['looks', 'Gradients'], ['shapes', 'Shapes'], ['saved', 'Saved']], 'looks', function (v) { setLib(v); if (isLib(root.getAttribute('data-gtab'))) tabUI(v === 'shapes' ? 'shapes' : 'looks'); });
  /* setLib(v): which list shows. Wide screens pick it on the switch; a phone picks Looks or Shapes on its tabs and Saved
     on a chip beside the groups. */
  function setLib(v) { libTab = v; libSeg.set(v); root.setAttribute('data-lib', v); chipsUI(); drawLib(); libPane.scrollTop = 0; }
  function chipsUI() { [].forEach.call(gBox.children, function (x) { var g = x.getAttribute('data-g'); x.setAttribute('aria-pressed', String(libTab === 'saved' ? g === 'saved' : g === group)); }); }
  var segBtns = libSeg.el.children;
  segBtns[0].id = 'gst-t-looks'; segBtns[1].id = 'gst-t-shapes'; segBtns[2].id = 'gst-t-saved';
  segBtns[2].innerHTML = 'Saved <small id="gst-favn"></small>';
  libSeg.el.setAttribute('aria-label', 'Library');
  var search = el('div', 'sx-lab-search'); search.innerHTML = icon('search');
  var q = el('input'); q.type = 'search'; q.id = 'gst-q'; q.placeholder = 'Search gradients'; q.autocomplete = 'off'; q.setAttribute('enterkeyhint', 'search'); q.setAttribute('aria-label', 'Search the library');
  search.appendChild(q); libTop.appendChild(search);
  var gBox = el('div', 'sx-lab-chips'); gBox.id = 'gst-groups'; gBox.setAttribute('role', 'group'); gBox.setAttribute('aria-label', 'Show');
  ['all', 'saved'].concat(GROUPS).forEach(function (g) {
    var b = el('button', 'sx-lab-chip' + (g === 'saved' ? ' gst-chip-saved' : ''), g === 'all' ? 'All' : g === 'saved' ? 'Saved' : g); b.type = 'button'; b.setAttribute('data-g', g); b.setAttribute('aria-pressed', String(g === 'all'));
    gBox.appendChild(b);
  });
  gBox.addEventListener('click', function (e) {
    var b = e.target.closest('[data-g]'); if (!b) return;
    var g = b.getAttribute('data-g');
    if (g === 'saved') { setLib('saved'); return; }
    group = g;
    setLib(libTab === 'saved' ? (root.getAttribute('data-gtab') === 'shapes' ? 'shapes' : 'looks') : libTab);
  });
  libTop.appendChild(gBox);
  var lib = el('div', 'gst-lib'); lib.id = 'gst-lib';
  var empty = el('div', 'sx-lab-empty gst-empty'); empty.id = 'gst-empty'; empty.hidden = true;
  libPane.appendChild(libTop); libPane.appendChild(lib); libPane.appendChild(empty);
  var qT = 0;
  q.addEventListener('input', function () { clearTimeout(qT); qT = setTimeout(drawLib, 80); });

  /* The small pictures: drawn when near the screen, in the worker, shown as images (no canvas is kept for any of them), after
     the big picture, which always goes first. The picture a tile has stays until its new one is ready. */
  function near(n) { var r = n.getBoundingClientRect(), H = global.innerHeight; return r.width > 0 && r.bottom > -H && r.top < 2 * H; }
  var tileIO = 'IntersectionObserver' in global ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { tileIO.unobserve(e.target); drawTile(e.target); } });
  }, { rootMargin: '240px 0px' }) : null;
  function queueTile(b, spec) { b._want = { spec: spec, w: 120, h: 90 }; if (tileIO) { tileIO.unobserve(b); tileIO.observe(b); } else drawTile(b); }
  function drawTile(b) {
    var job = b._want;
    if (!job || b._busy === job) return;
    b._busy = job;
    var again = function () { if (b._busy === job) b._busy = null; if (b._want && tileIO && b.isConnected) { tileIO.unobserve(b); tileIO.observe(b); } };
    G.pixelsAsync(job.spec, job.w, job.h, { wanted: function () { return b._want === job && b.isConnected && near(b); } }).then(function (px) {
      if (!px) { again(); return null; }
      return G.pictureUrl(px, job.w, job.h).then(function (u) {
        if (b._want !== job || !u) { if (u) URL.revokeObjectURL(u); again(); return; }
        var old = b._url, pic = b.querySelector('.sx-lab-tile-pic');
        b._url = u; b._want = null; b._busy = null;
        pic.style.backgroundImage = 'url("' + u + '")'; pic.classList.remove('is-loading');
        if (old) setTimeout(function () { URL.revokeObjectURL(old); }, 1000);
      });
    }).catch(function () { b._busy = null; });
  }
  function libItems() {
    var list;
    if (libTab === 'shapes') list = TYPES.map(function (t) { return { key: t.id, name: t.name, sub: '', group: groupOf(t.id), shape: t.id, tags: t.family + ' ' + t.id }; });
    else if (libTab === 'saved') list = favs.map(function (f) { return { key: f.id, name: f.name, sub: typeOf(f.spec.type).name, spec: f.spec, fav: f, size: f.size }; });
    else list = LOOKS.map(function (p) { return { key: p.id, name: p.name, sub: typeOf(p.type).name, group: groupOf(p.type), spec: p.spec, tags: p.type + ' ' + p.id, look: true }; });
    var words = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return list.filter(function (it) {
      if (libTab !== 'saved' && group !== 'all' && it.group !== group) return false;
      var hay = (it.name + ' ' + it.sub + ' ' + (it.tags || '') + ' ' + (it.group || '')).toLowerCase();
      return words.every(function (w) { return hay.indexOf(w) >= 0; });
    });
  }
  function tile(it, i) {
    var b = el('button', 'sx-lab-tile gst-pick'); b.type = 'button'; b.setAttribute('data-i', i); b.setAttribute('data-key', it.key);
    b.setAttribute('aria-pressed', String(it.shape ? it.shape === st.spec.type : it.key === st.pick));
    b.setAttribute('aria-label', it.shape ? it.name + ', a shape, in your colours' : 'Use ' + it.name + ', a ' + it.sub.toLowerCase() + ' gradient');
    var pic = el('span', 'sx-lab-tile-pic');
    b.appendChild(pic);
    b.appendChild(el('span', 'sx-lab-tile-name', it.name));
    if (it.sub) b.appendChild(el('span', 'sx-lab-tile-sub', it.sub));
    /* A ready-made look shows its ready-made picture (the first row at once, the rest as they scroll near), its average colour
       under it until it arrives. Shapes (in your colours), saved gradients and a picture that cannot load are drawn live. */
    var im = it.look ? GE.lookImg(it.key, { eager: shown++ < EAGER, onFail: function () { pic.classList.add('is-loading'); queueTile(b, it.spec); } }) : null;
    if (im) { var bg = GE.lookPic(it.key).bg; if (bg) pic.style.backgroundColor = bg; pic.appendChild(im); return b; }
    pic.classList.add('is-loading');
    queueTile(b, it.shape ? G.withType(st.spec, it.shape) : it.spec);
    return b;
  }
  /* tiles of the first row or so load at once; the rest lazily */
  var shown = 0, EAGER = 4;
  var shapesKey = '';
  function coloursKey() { return st.spec.colors.join() + '|' + (st.spec.stops || []).join(); }
  function drawLib() {
    var list = libItems();
    q.placeholder = global.matchMedia && matchMedia('(max-width: 760px)').matches ? 'Search' : libTab === 'shapes' ? 'Search shapes' : libTab === 'saved' ? 'Search saved' : 'Search gradients';  /* a phone shares the line with the chips */
    segBtns[2].querySelector('small').textContent = favs.length ? String(favs.length) : '';
    [].forEach.call(lib.querySelectorAll('.gst-pick'), function (b) { if (tileIO) tileIO.unobserve(b); if (b._url) URL.revokeObjectURL(b._url); });
    lib.innerHTML = '';
    lib._list = list;
    shown = 0;
    if (libTab === 'shapes') shapesKey = coloursKey();
    var sections = [];
    if (libTab === 'saved') sections.push(['Saved on this device', list.length + ' of 200', list.map(function (it, i) { return [it, i]; })]);
    else {
      var by = {};
      list.forEach(function (it, i) { (by[it.group] = by[it.group] || []).push([it, i]); });
      GROUPS.forEach(function (g) { if (by[g]) sections.push([g, by[g].length + (libTab === 'shapes' ? (by[g].length === 1 ? ' shape' : ' shapes') : ' ready-made'), by[g]]); });
    }
    sections.forEach(function (s) {
      if (!s[2].length) return;
      var sec = el('section', 'sx-lab-group'), h = el('h3');
      h.appendChild(el('span', null, s[0])); h.appendChild(el('small', null, s[1]));
      sec.appendChild(h);
      var grid = el('div', 'sx-lab-tiles');
      s[2].forEach(function (p) {
        if (libTab !== 'saved') { grid.appendChild(tile(p[0], p[1])); return; }
        var card = el('div', 'gst-card'); card.appendChild(tile(p[0], p[1]));
        var rm = button('Remove', { size: 'sm', kind: 'ghost', cls: 'gst-unsave' }); rm.setAttribute('data-i', p[1]); rm.setAttribute('aria-label', 'Remove ' + p[0].name + ' from saved');
        card.appendChild(rm); grid.appendChild(card);
      });
      sec.appendChild(grid); lib.appendChild(sec);
    });
    if (libTab === 'shapes' && list.length) lib.insertBefore(el('p', 'sx-lab-hint gst-libhint', 'Every shape, drawn in your colours. Pick one and the colours stay.'), lib.firstChild);
    empty.hidden = list.length > 0;
    empty.innerHTML = '';
    if (!list.length) {
      if (libTab === 'saved' && !favs.length && !q.value.trim()) {
        empty.appendChild(el('p', null, 'Nothing saved yet. Save, under the picture, keeps the gradient on this device.'));
        empty.appendChild(button('Save this gradient', { icon: 'star', run: function () { toggleFav(); } }));
      } else empty.appendChild(el('p', null, 'Nothing matches. Try “mesh”, “grain” or “sky”.'));
    }
  }
  /* The shapes are drawn in the current colours: painted again when the colours change, only while that list shows. */
  function paintShapeTiles() {
    if (libTab !== 'shapes') return;
    var k = coloursKey(); if (k === shapesKey) return;
    shapesKey = k;
    [].forEach.call(lib.querySelectorAll('.gst-pick'), function (b) { var it = lib._list[+b.getAttribute('data-i')]; if (it && it.shape) queueTile(b, G.withType(st.spec, it.shape)); });
  }
  function markLib() {
    [].forEach.call(lib.querySelectorAll('.gst-pick'), function (b) {
      var it = lib._list && lib._list[+b.getAttribute('data-i')];
      b.setAttribute('aria-pressed', String(it && it.shape ? it.shape === st.spec.type : b.getAttribute('data-key') === st.pick));
    });
  }
  lib.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || !lib._list) return;
    var it = lib._list[+b.getAttribute('data-i')]; if (!it) return;
    if (b.classList.contains('gst-unsave')) { removeFav(it.fav); return; }
    if (it.shape) { if (it.shape !== st.spec.type) setType(it.shape); openLib(false); return; }
    mark('lib' + Date.now());
    load(clone(it.spec), { name: it.name, pick: it.key, size: it.size });
    base = clone(st.spec);
    touched = true;
    refresh(true);
    openLib(false);
    say(it.name + ' is on the stage.');
  });

  /* ---------- Stage ---------- */
  var cap = el('div', 'gst-cap');
  cap.innerHTML = '<p class="gst-cap-k"><b id="gst-name"></b><span class="gst-meta" id="gst-meta"></span></p>';
  stage.insertBefore(cap, canvasBox);
  var $name = cap.querySelector('#gst-name'), $meta = cap.querySelector('#gst-meta');
  var art = el('div', 'gst-art'); art.id = 'gst-art';
  var canvas = el('canvas', 'gst-canvas'); canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', 'Your gradient');
  var over = el('div', 'gst-over');
  art.appendChild(canvas); art.appendChild(over); canvasBox.appendChild(art);
  var bLib = button('Library', { icon: 'library', cls: 'gst-libbtn', kind: 'ghost', run: function () { openLib(!root.classList.contains('lib-open')); } });
  var bRand = button('Surprise me', { id: 'gst-rand', icon: 'dice', kind: 'ghost', title: 'A new designed gradient (R)', run: function () { surprise(); } });
  var bUndo = button('Undo', { id: 'gst-undo', icon: 'undo', kind: 'ghost', title: 'Undo (Ctrl+Z)', run: function () { undo(); } });
  var bRedo = button('Redo', { id: 'gst-redo', icon: 'redo', kind: 'ghost', title: 'Redo (Shift+Ctrl+Z)', run: function () { redo(); } });
  var bFav = button('Save', { id: 'gst-fav', icon: 'star', kind: 'ghost', title: 'Save this gradient on this device', run: function () { var on = toggleFav(); say(on ? 'Saved on this device. Find it under Saved.' : 'Removed from saved.'); } });
  bFav.setAttribute('aria-pressed', 'false');
  function sep() { var s = el('span', 'sx-lab-sep'); s.setAttribute('aria-hidden', 'true'); return s; }
  [bLib, bRand, bUndo, bRedo, sep(), bFav].forEach(function (x) { bar.appendChild(x); });
  function histUI() { bUndo.disabled = !past.length; bRedo.disabled = !future.length; }

  /* The picture keeps the chosen proportions and is as large as the stage allows. */
  function fit() {
    var cs = getComputedStyle(canvasBox);
    var aw = canvasBox.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0), ah = canvasBox.clientHeight - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0);
    if (aw < 2 || ah < 2) return;
    var k = Math.min(aw / st.size[0], ah / st.size[1]);
    art.style.width = Math.max(2, Math.floor(st.size[0] * k)) + 'px';
    art.style.height = Math.max(2, Math.floor(st.size[1] * k)) + 'px';
  }
  var seq = 0;
  function render() {
    var r = art.getBoundingClientRect(), dpr = Math.min(2, global.devicePixelRatio || 1);
    var w = Math.max(2, Math.round(r.width * dpr)), hh = Math.max(2, Math.round(r.height * dpr));
    if (canvas.width !== w || canvas.height !== hh) { canvas.width = w; canvas.height = hh; }
    var x = canvas.getContext('2d'), my = ++seq;
    x.clearRect(0, 0, w, hh);
    /* paint() draws a draft now and calls _mark when the full picture is ready. */
    G.paint(x, st.spec, w, hh, { preview: true, slot: 'gs', scene: { _mark: function () { if (my === seq) render(); } } });
  }
  if ('ResizeObserver' in global) {
    new ResizeObserver(function () { render(); overlay(); }).observe(art);
    new ResizeObserver(fit).observe(canvasBox);
  } else global.addEventListener('resize', function () { fit(); render(); overlay(); });

  /* ---------- On the picture: the dots of a mesh, the line of a linear gradient ---------- */
  var overDrag = false;
  function overlay() {
    if (overDrag) return;
    var t = st.spec.type, kind = t === 'mesh' ? 'mesh' : t === 'linear' ? 'line' : '';
    if (over.getAttribute('data-kind') !== kind) { over.innerHTML = ''; over.setAttribute('data-kind', kind); }
    if (kind === 'mesh') meshDots(); else if (kind === 'line') lineStops();
  }
  function meshDots() {
    over.innerHTML = '';
    var pts = G.meshPoints(st.spec);
    pts.forEach(function (p, i) {
      var b = el('button', 'gst-pt'); b.type = 'button'; b.innerHTML = '<i aria-hidden="true"></i>';
      b.style.left = (p.x * 100) + '%'; b.style.top = (p.y * 100) + '%';
      b.style.setProperty('--c', p.color);
      b.setAttribute('aria-label', 'Colour point ' + (i + 1) + ', ' + GE.hex(p.color) + '. Drag, or use the arrow keys, to move it.');
      var d = null;
      b.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault(); d = e.pointerId; try { b.setPointerCapture(e.pointerId); } catch (x) { /* fine */ }
        b.classList.add('is-drag'); overDrag = true; G.drag(true);
      });
      b.addEventListener('pointermove', function (e) {
        if (d !== e.pointerId) return;
        var r = art.getBoundingClientRect(), nx = clamp((e.clientX - r.left) / r.width, 0, 1), ny = clamp((e.clientY - r.top) / r.height, 0, 1);
        b.style.left = (nx * 100) + '%'; b.style.top = (ny * 100) + '%';
        movePoint(i, nx, ny, true);
      });
      var up = function (e) { if (d !== e.pointerId) return; d = null; b.classList.remove('is-drag'); overDrag = false; G.drag(false); set(st.spec, { tag: 'pt' + i }); };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
      b.addEventListener('keydown', function (e) {
        var s = e.shiftKey ? 0.05 : 0.01, dx = e.key === 'ArrowLeft' ? -s : e.key === 'ArrowRight' ? s : 0, dy = e.key === 'ArrowUp' ? -s : e.key === 'ArrowDown' ? s : 0;
        if (!dx && !dy) return;
        e.preventDefault();
        var cur = G.meshPoints(st.spec)[i];
        movePoint(i, clamp(cur.x + dx, 0, 1), clamp(cur.y + dy, 0, 1), false);
        var nb = over.children[i]; if (nb) nb.focus();
      });
      over.appendChild(b);
    });
  }
  function movePoint(i, x, y, live) {
    var s = clone(st.spec), p = G.meshPoints(s);
    if (!p[i]) return;
    p[i].x = Math.round(x * 1000) / 1000; p[i].y = Math.round(y * 1000) / 1000; s.points = p;
    set(s, { live: live, tag: 'pt' + i });
  }
  /* A linear gradient: its line across the picture with a dot for each colour. Drag a dot along the line to move the colour,
     drag the line itself to turn the gradient. The same numbers the engine draws with (FIELDS.linear, le-gradients.js). */
  function lineGeo() {
    var r = art.getBoundingClientRect(), w = Math.max(1, r.width), h = Math.max(1, r.height), U = Math.sqrt(w * h);
    var a = (st.spec.angle || 0) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
    var ext = 0.5 * (Math.sqrt(w / h) * Math.abs(ca) + Math.sqrt(h / w) * Math.abs(sa));
    var soft = st.spec.soft != null ? st.spec.soft : 0.5, k = 1 + (0.5 - soft) * 0.9;
    return { r: r, w: w, h: h, ca: ca, sa: sa, len: 2 * ext * U / k,
      at: function (p) { var d = (p - 0.5) * 2 * ext * U / k; return [clamp(50 + ca * d / w * 100, 2, 98), clamp(50 + sa * d / h * 100, 2, 98)]; },
      pos: function (x, y) { var d = ((x - r.left - w / 2) * ca + (y - r.top - h / 2) * sa); return clamp(0.5 + d * k / (2 * ext * U), 0, 1); } };
  }
  function lineStops() {
    var g = lineGeo(), s = GE.stopsOf(st.spec), n = s.length;
    var line = over.querySelector('.gst-line');
    if (!line) {
      line = el('div', 'gst-line'); line.innerHTML = '<i aria-hidden="true"></i>'; line.title = 'Drag to turn the gradient';
      over.appendChild(line);
      lineDrag(line);
    }
    line.style.width = Math.min(g.len, Math.hypot(g.w, g.h)) + 'px';
    line.style.transform = 'translate(-50%, -50%) rotate(' + (st.spec.angle || 0) + 'deg)';
    var dots = over.querySelectorAll('.gst-pt');
    while (dots.length > n) { over.removeChild(dots[dots.length - 1]); dots = over.querySelectorAll('.gst-pt'); }
    while (dots.length < n) { over.appendChild(lineDot()); dots = over.querySelectorAll('.gst-pt'); }
    var sel = stopBar ? stopBar.selected() : 0;
    [].forEach.call(dots, function (b, i) {
      var p = g.at(s[i]);
      b._i = i;
      b.style.left = p[0] + '%'; b.style.top = p[1] + '%';
      b.style.setProperty('--c', st.spec.colors[i]);
      b.classList.toggle('is-sel', i === sel);
      b.setAttribute('aria-label', 'Colour ' + (i + 1) + ' of ' + n + ', ' + GE.hex(st.spec.colors[i]) + ', at ' + Math.round(s[i] * 100) + '%. Drag along the line, or use the arrow keys.');
    });
  }
  function moveStop(i, p) {
    var s = GE.stopsOf(st.spec).slice(), cols = st.spec.colors.slice();
    s[i] = Math.round(p * 1e4) / 1e4;
    var pairs = cols.map(function (c, k) { return { c: c, t: s[k], me: k === i }; });
    pairs.sort(function (a, b) { return a.t - b.t || (a.me ? 1 : 0) - (b.me ? 1 : 0); });
    var at = i; for (var k = 0; k < pairs.length; k++) if (pairs[k].me) at = k;
    return { spec: GE.withColors(G, st.spec, pairs.map(function (x) { return x.c; }), pairs.map(function (x) { return x.t; })), at: at };
  }
  function lineDot() {
    var b = el('button', 'gst-pt'); b.type = 'button'; b.innerHTML = '<i aria-hidden="true"></i>';
    var d = null, at = 0;
    function to(p, live) {
      var m = moveStop(at, p); at = m.at;
      set(m.spec, { live: live, tag: 'stops', from: 'line' });
      stopBar.set(m.spec); stopBar.select(at);
      lineStops();
    }
    b.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault(); e.stopPropagation(); d = e.pointerId; at = b._i;
      try { b.setPointerCapture(e.pointerId); } catch (x) { /* fine */ }
      stopBar.select(at); lineStops(); G.drag(true); over.classList.add('is-dragging');
    });
    b.addEventListener('pointermove', function (e) { if (d !== e.pointerId) return; to(lineGeo().pos(e.clientX, e.clientY), true); });
    var up = function (e) { if (d !== e.pointerId) return; d = null; G.drag(false); over.classList.remove('is-dragging'); set(st.spec, { tag: 'stops' }); };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    b.addEventListener('keydown', function (e) {
      var s = e.shiftKey ? 0.1 : 0.01, dx = (e.key === 'ArrowLeft' || e.key === 'ArrowDown') ? -s : (e.key === 'ArrowRight' || e.key === 'ArrowUp') ? s : 0;
      if (!dx) return;
      e.preventDefault(); at = b._i;
      var m = moveStop(at, clamp(GE.stopsOf(st.spec)[at] + dx, 0, 1));
      set(m.spec, { tag: 'stops' + Date.now() }); stopBar.select(m.at);
      var nb = over.querySelectorAll('.gst-pt')[m.at]; if (nb) nb.focus();
    });
    return b;
  }
  function lineDrag(line) {
    var d = null, flip = false;
    function ang(e) {
      var r = art.getBoundingClientRect(), a = Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI + (flip ? 180 : 0);
      a = ((Math.round(a) % 360) + 360) % 360;
      var nr = Math.round(a / 45) * 45; if (Math.abs(nr - a) <= 3) a = nr % 360;
      return a;
    }
    line.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault(); d = e.pointerId;
      var g = lineGeo();
      flip = ((e.clientX - g.r.left - g.w / 2) * g.ca + (e.clientY - g.r.top - g.h / 2) * g.sa) < 0;
      try { line.setPointerCapture(e.pointerId); } catch (x) { /* fine */ }
      G.drag(true); over.classList.add('is-dragging');
    });
    line.addEventListener('pointermove', function (e) { if (d !== e.pointerId) return; var n = clone(st.spec); n.angle = ang(e); set(n, { live: true, tag: 'angle' }); });
    var up = function (e) { if (d !== e.pointerId) return; d = null; G.drag(false); over.classList.remove('is-dragging'); set(st.spec, { tag: 'angle' }); };
    line.addEventListener('pointerup', up); line.addEventListener('pointercancel', up);
  }

  /* ---------- Settings ---------- */
  function secEl(body) { return body.parentNode; }
  function slotsOn() { return SLOTS.indexOf(st.spec.type) >= 0; }
  function sameShape() { return base && base.type === st.spec.type; }
  /* Colours: the key section */
  var colBody = LAB.section(insp, 'Colours', { key: true, reset: function () {
    var n = sameShape() ? GE.withColors(G, st.spec, base.colors, base.stops) : GE.withColors(G, st.spec, base.colors, null);
    if (sameShape() && base.points) n.points = clone(base.points);
    set(n, { tag: 'reset' + Date.now() }); stopBar.select(0); say('Colours are back.');
  } });
  secEl(colBody).id = 'gst-sec-colours'; secEl(colBody).setAttribute('data-gsec', 'colours');
  var stopBox = el('div', 'gst-stops'); colBody.appendChild(stopBox);
  var stopBar = null, colActs = el('div', 'sx-lab-row gst-colacts');
  function mkBar() {
    var b = GE.stopBar({ G: G, spec: st.spec, slots: slotsOn(),
      onInput: function (s) { G.drag(true); set(s, { live: true, tag: 'stops', from: 'bar' }); },
      onCommit: function (s) { G.drag(false); set(s, { tag: 'stops', from: 'bar' }); },
      onSelect: function () { if (st.spec.type === 'linear') lineStops(); } });
    if (stopBar) stopBar.el.replaceWith(b.el); else stopBox.appendChild(b.el);
    stopBar = b;
    /* Remove sits with the other colour actions (one row of three), not alone under the colour boxes */
    var rm = b.el.querySelector('[data-lge-rm]'), old = colActs.querySelector('[data-lge-rm]');
    if (old) old.remove();
    if (rm) { rm.classList.add('sx-lab-btn', 'is-sm'); colActs.appendChild(rm); }
  }
  var bNewCols = button('New colours', { id: 'gst-newcols', icon: 'refresh', size: 'sm', title: 'New colours that go together. The shape stays.', run: function () { set(G.randomColors(st.spec, rnd()), { tag: 'cols' + Date.now() }); stopBar.select(0); say('New colours. Undo goes back.'); } });
  var bReverse = button('Reverse', { id: 'gst-reverse', icon: 'flip', size: 'sm', title: 'Reverse the order of the colours', run: function () { set(G.reverse(st.spec), { tag: 'rev' + Date.now() }); } });
  colActs.appendChild(bNewCols); colActs.appendChild(bReverse); colBody.appendChild(colActs);
  var sw = GE.swatches({ label: 'Tap a colour for the selected stop, or drag it onto the bar', colors: swatchColors(), onPick: function (c) { stopBar.apply(c); }, dropTarget: function () { return stopBar; } });
  colBody.appendChild(sw.el);
  function swatchColors() {
    var out = [], seen = {};
    ['#FFFFFF', '#111113', '#FF5E7E', '#FFB36B', '#FFE27A', '#6EE7B7', '#38BDF8', '#3F67D9', '#7A3CFF', '#F472B6'].concat((G.palettes || []).slice(0, 6).reduce(function (a, p) { return a.concat(p.colors.slice(0, 2)); }, []))
      .forEach(function (c) { var k = GE.hex(c); if (!seen[k] && out.length < 16) { seen[k] = 1; out.push(k); } });
    return out;
  }
  var meshBox = el('div', 'gst-mesh'); meshBox.hidden = true; colBody.appendChild(meshBox);
  function meshUI() {
    var on = st.spec.type === 'mesh';
    meshBox.hidden = !on; meshBox.innerHTML = '';
    if (!on) return;
    var n = G.meshPoints(st.spec).length, max = G.maxPoints || 9;
    meshBox.appendChild(el('p', 'sx-lab-hint', n + ' of ' + max + ' colour points. Drag the dots on the picture to move the colours.'));
    var row = el('div', 'sx-lab-row');
    var addB = button('Add a point', { icon: 'plus', size: 'sm', run: function () { var s = clone(st.spec), p = G.meshPoints(s); if (p.length >= max) return; p.push({ x: 0.5, y: 0.5, color: s.colors[p.length % s.colors.length] }); s.points = p; set(s, { tag: 'pts' + Date.now() }); } });
    var rmB = button('Remove a point', { size: 'sm', run: function () { var s = clone(st.spec), p = G.meshPoints(s); if (p.length <= 4) return; p.pop(); s.points = p; set(s, { tag: 'pts' + Date.now() }); } });
    addB.disabled = n >= max; rmB.disabled = n <= 4;
    row.appendChild(addB); row.appendChild(rmB); meshBox.appendChild(row);
  }
  var read = GE.readable({ G: G });
  colBody.appendChild(read.el);

  /* Adjust: the direction and the shape's own sliders */
  var adjBody = LAB.section(insp, 'Adjust', { reset: function () { resetKeys(['angle', 'spread', 'soft', 'scale', 'warp'], 'Direction and shape are back.'); } });
  secEl(adjBody).id = 'gst-sec-adjust'; secEl(adjBody).setAttribute('data-gsec', 'adjust');
  var dialBox = el('div', 'gst-dial'); adjBody.appendChild(dialBox);
  var dial = null;
  function mkDial() {
    var lab = typeOf(st.spec.type).labels.angle;
    dialBox.hidden = !lab;
    var d = GE.angleDial({ value: st.spec.angle || 0, label: lab || 'Angle',
      onInput: function (v) { var n = clone(st.spec); n.angle = v; G.drag(true); set(n, { live: true, tag: 'angle' }); },
      onCommit: function (v) { G.drag(false); var n = clone(st.spec); n.angle = v; set(n, { tag: 'angle' }); } });
    if (dial) dial.el.replaceWith(d.el); else dialBox.appendChild(d.el);
    dial = d;
  }
  var shapeSliders = el('div', 'gst-sliders'); shapeSliders.id = 'gst-shape-sliders'; adjBody.appendChild(shapeSliders);
  /* Finish: grain and vignette */
  var finBody = LAB.section(insp, 'Finish', { reset: function () { resetKeys(['noise', 'grain', 'grainSize', 'vignette'], 'The finish is back.'); } });
  secEl(finBody).id = 'gst-sec-finish'; secEl(finBody).setAttribute('data-gsec', 'adjust');
  var noiseSeg = LAB.seg(null, [['mono', 'Mono grain'], ['color', 'Colour grain']], 'mono', function (v) {
    var n = clone(st.spec); n.noise = v; if (n.grainSize == null) n.grainSize = 1; if (!n.grain) n.grain = 0.3; set(n, { tag: 'noise' + Date.now() });
  });
  noiseSeg.el.id = 'gst-noise';
  LAB.field(finBody, 'Kind of grain', noiseSeg.el);
  var finSliders = el('div', 'gst-sliders'); finSliders.id = 'gst-finish-sliders'; finBody.appendChild(finSliders);
  var sliders = {};
  var NAMES = { warp: 'Warp', grain: 'Grain', grainSize: 'Grain size', vignette: 'Vignette' };
  function dflt(k, t, spec) { spec = spec || st.spec; return spec[k] != null ? spec[k] : t.defaults[k] != null ? t.defaults[k] : (k === 'scale' || k === 'grainSize') ? 1 : 0; }
  function drawSliders() {
    var t = typeOf(st.spec.type);
    shapeSliders.innerHTML = ''; finSliders.innerHTML = ''; sliders = {};
    ['spread', 'soft', 'scale', 'warp', 'grain', 'grainSize', 'vignette'].forEach(function (k) {
      var lab = NAMES[k] || t.labels[k];
      if (!lab) return;
      var id = 'gst-s-' + k, v = Math.round(dflt(k, t) * 100);
      var f = el('div', 'sx-lab-field gst-slider'), row = el('div', 'gst-slider-h');
      var l = el('label', null, lab); l.htmlFor = id;
      var out = el('output', null, v + '%'); out.setAttribute('for', id);
      var inp = el('input'); inp.type = 'range'; inp.id = id; inp.min = SL[k][0]; inp.max = SL[k][1]; inp.step = k === 'scale' ? 5 : 1; inp.value = v;
      row.appendChild(l); row.appendChild(out); f.appendChild(row); f.appendChild(inp);
      inp.addEventListener('input', function () { out.textContent = inp.value + '%'; var n = clone(st.spec); n[k] = +inp.value / 100; G.drag(true); set(n, { live: true, tag: 's-' + k }); });
      inp.addEventListener('change', function () { G.drag(false); var n = clone(st.spec); n[k] = +inp.value / 100; set(n, { tag: 's-' + k }); });
      sliders[k] = { inp: inp, out: out };
      (k === 'grain' || k === 'grainSize' || k === 'vignette' ? finSliders : shapeSliders).appendChild(f);
    });
  }
  function syncSliders() {
    var t = typeOf(st.spec.type);
    Object.keys(sliders).forEach(function (k) {
      var s = sliders[k], v = Math.round(dflt(k, t) * 100);
      if (doc.activeElement !== s.inp || +s.inp.value !== v) { s.inp.value = v; s.out.textContent = v + '%'; if (LE.rangeFill) LE.rangeFill(s.inp); }
    });
    noiseSeg.set(st.spec.noise === 'color' ? 'color' : 'mono');
  }
  /* Reset a group of settings: back to the look it started from while the shape is the same, else to the shape's own. */
  function resetKeys(keys, msg) {
    var t = typeOf(st.spec.type), n = clone(st.spec), src = sameShape() ? base : {};
    keys.forEach(function (k) {
      if (k === 'noise') { if (src.noise) n.noise = src.noise; else delete n.noise; return; }
      if (src[k] != null) n[k] = src[k]; else if (t.defaults[k] != null) n[k] = t.defaults[k]; else delete n[k];
    });
    set(n, { tag: 'reset' + Date.now() }); say(msg);
  }

  /* More: the CSS, your own size, and the rest */
  var moreBody = LAB.section(insp, 'More', { open: false });
  moreSec = secEl(moreBody); moreSec.id = 'gst-sec-more'; moreSec.setAttribute('data-gsec', 'more');
  var sizeBox = el('div', 'sx-lab-field gst-ownsize');
  sizeBox.innerHTML = '<span class="sx-lab-label">Your own size</span><div class="sx-lab-row"><label class="gst-num"><span>Width</span><input class="sx-lab-input" type="number" min="16" max="8000" step="1" inputmode="numeric" id="gst-w2"></label><label class="gst-num"><span>Height</span><input class="sx-lab-input" type="number" min="16" max="8000" step="1" inputmode="numeric" id="gst-h2"></label></div><p class="sx-lab-hint">In pixels, from 16 to 8000. The picture on the stage takes the same proportions.</p>';
  moreBody.appendChild(sizeBox);
  var bSvg2 = button('Download SVG', { id: 'gst-svg2', icon: 'download', cls: 'gst-wide gst-svg', run: function (e, b) { dlSvg(b); } });
  moreBody.appendChild(bSvg2);
  var codeField = el('div', 'sx-lab-field');
  codeField.innerHTML = '<span class="sx-lab-label">CSS code</span>';
  var code = el('pre', 'gst-code'); code.id = 'gst-code'; code.tabIndex = 0; code.setAttribute('aria-label', 'CSS for this gradient');
  codeField.appendChild(code); moreBody.appendChild(codeField);
  var t2 = button('Dark theme', { icon: 'moon', cls: 'gst-wide gst-theme-more' }); t2.setAttribute('data-theme-toggle', ''); t2.querySelector('.gst-bl').setAttribute('data-theme-label', '');
  moreBody.appendChild(t2);
  var keys = el('p', 'sx-lab-hint gst-keys');
  keys.innerHTML = 'Keys: <kbd>R</kbd> surprise me, <kbd>Ctrl</kbd>+<kbd>Z</kbd> undo, <kbd>Shift</kbd>+<kbd>Ctrl</kbd>+<kbd>Z</kbd> redo.';
  moreBody.appendChild(keys);
  moreBody.appendChild(el('p', 'sx-lab-hint gst-private', 'Works offline. Your bills, IDs, and photos never leave your device. Saved gradients stay on this device too.'));
  function showCode() {
    var css = GE.cssOf(G, st.spec);
    code.textContent = css ? css.replace(/;\s*$/, ';') : 'CSS cannot draw this shape. Download a PNG instead.';
    code.classList.toggle('is-none', !css);
    bCopy.setAttribute('aria-disabled', String(!css));
    var svgOk = !!GE.svgOf(G, st.spec, 10, 10);
    [bSvg, bSvg2].forEach(function (b) { b.setAttribute('aria-disabled', String(!svgOk)); b.classList.toggle('is-off', !svgOk); });
    foot.classList.toggle('no-svg', !svgOk);
  }

  /* ---------- Footer: Copy CSS, picture size, Download SVG, Download PNG, Add to design ---------- */
  function fileName(ext) { return 'gradient-' + st.spec.type + '-' + st.size[0] + 'x' + st.size[1] + '.' + ext; }
  function download(blob, name) {
    if (IT.download) return IT.download(blob, name, { quiet: true });
    var a = doc.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; doc.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  function copyCss() {
    var css = GE.cssOf(G, st.spec);
    if (!css) return Promise.reject(new Error('CSS cannot draw this shape. Download a PNG instead.'));
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(css).then(function () { return css; }, function () { return legacyCopy(css); });
    return legacyCopy(css);
  }
  function legacyCopy(text) {
    var t = doc.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0'; doc.body.appendChild(t); t.select();
    var ok = false; try { ok = doc.execCommand('copy'); } catch (e) { /* refused below */ } t.remove();
    return ok ? Promise.resolve(text) : Promise.reject(new Error('This browser does not allow copying here. The CSS is under More.'));
  }
  function png() {
    return G.renderCanvas(st.spec, st.size[0], st.size[1]).then(function (cv) { return new Promise(function (res) { cv.toBlob(res, 'image/png'); }); })
      .then(function (b) { if (!b) throw new Error('That picture could not be made. Try a smaller size.'); return b; });
  }
  function dlSvg(b) {
    var svg = GE.svgOf(G, st.spec, st.size[0], st.size[1]);
    if (!svg) { say('SVG works for linear and radial gradients. Download a PNG for this one.'); return; }
    download(new Blob([svg], { type: 'image/svg+xml' }), fileName('svg')); morph(b, 'Saved'); say('Saved to Downloads: ' + fileName('svg'));
  }
  var bCopy = button('Copy CSS', { id: 'gst-copy', icon: 'copy', title: 'Copy the CSS for a website', run: function (e, b) {
    copyCss().then(function () { morph(b, 'Copied!'); say('CSS copied' + (st.spec.grain > 0.05 ? '. CSS has no grain; the PNG keeps it.' : '. Paste it into a style sheet.')); }, function (err) { say(err.message); });
  } });
  var sizeWrap = el('label', 'gst-sizewrap');
  sizeWrap.appendChild(el('span', 'gst-sr', 'Picture size'));
  var sizeSel = el('select', 'sx-lab-select gst-size'); sizeSel.id = 'gst-size';
  SIZES.forEach(function (s, i) { var o = el('option', null, s[2]); o.value = String(i); sizeSel.appendChild(o); });
  var ownOpt = el('option', null, 'Your own size'); ownOpt.value = 'custom'; sizeSel.appendChild(ownOpt);
  sizeWrap.appendChild(sizeSel);
  var wh = el('div', 'gst-wh');
  wh.innerHTML = '<label class="gst-num"><span>W</span><input class="sx-lab-input" type="number" min="16" max="8000" step="1" inputmode="numeric" id="gst-w" aria-label="Width in pixels"></label><label class="gst-num"><span>H</span><input class="sx-lab-input" type="number" min="16" max="8000" step="1" inputmode="numeric" id="gst-h" aria-label="Height in pixels"></label>';
  var wIn = wh.querySelector('#gst-w'), hIn = wh.querySelector('#gst-h'), w2 = sizeBox.querySelector('#gst-w2'), h2 = sizeBox.querySelector('#gst-h2');
  var bSvg = button('Download SVG', { id: 'gst-svg', icon: 'download', cls: 'gst-svg', run: function (e, b) { dlSvg(b); } });
  var busy = false;
  var bPng = button('Download PNG', { id: 'gst-png', icon: 'download', cls: 'gst-dl', short: 'Download', run: function (e, b) {
    if (busy) return;
    busy = true; b.setAttribute('aria-busy', 'true'); say('Making your PNG…');
    png().then(function (blob) { download(blob, fileName('png')); morph(b, 'Saved'); say('Saved to Downloads: ' + fileName('png')); }, function (err) { say(err && err.message ? err.message : 'That picture could not be made. Try a smaller size.'); })
      .then(function () { busy = false; b.removeAttribute('aria-busy'); });
  } });
  [bCopy, sizeWrap, wh, bSvg, bPng].forEach(function (x) { footLeft.appendChild(x); });
  var bAdd = button('Add to design', { id: 'gst-add', icon: 'plus', kind: 'primary', title: 'Open the Design Studio with this gradient as the page background', run: function () { add(); } });
  footRight.appendChild(status); footRight.appendChild(bAdd);
  var headAdd = button('Add to design', { id: 'gst-add-head', icon: 'plus', kind: 'primary', cls: 'gst-add-head', title: 'Open the Design Studio with this gradient as the page background', run: function () { add(); } });
  acts.appendChild(headAdd);

  sizeSel.addEventListener('change', function () {
    if (sizeSel.value === 'custom') {
      /* the boxes for it: in the footer on a wide screen, under More otherwise */
      if (wh.offsetParent) wIn.focus(); else { tab('more'); moreSec.open = true; if (sheet && sheet.at() === 'peek') sheet.go('half'); try { w2.focus({ preventScroll: true }); } catch (e) { w2.focus(); } moreSec.scrollIntoView({ block: 'nearest' }); }
      sizeUI(); return;
    }
    var s = SIZES[+sizeSel.value]; setSize(s[0], s[1]);
  });
  [[wIn, hIn], [w2, h2]].forEach(function (p) {
    var go = function () { setSize(clamp(Math.round(+p[0].value || 0), 16, 8000), clamp(Math.round(+p[1].value || 0), 16, 8000)); };
    p[0].addEventListener('change', go); p[1].addEventListener('change', go);
    p.forEach(function (i) { i.addEventListener('keydown', function (e) { if (e.key === 'Enter') i.blur(); }); });
  });
  function sizeUI() {
    var w = st.size[0], hh = st.size[1];
    [wIn, w2].forEach(function (i) { if (doc.activeElement !== i) i.value = w; });
    [hIn, h2].forEach(function (i) { if (doc.activeElement !== i) i.value = hh; });
    var idx = -1; SIZES.forEach(function (s, i) { if (s[0] === w && s[1] === hh) idx = i; });
    if (doc.activeElement !== sizeSel || idx >= 0) sizeSel.value = idx >= 0 ? String(idx) : 'custom';
    ownOpt.textContent = idx >= 0 ? 'Your own size' : 'Your own size, ' + w + ' × ' + hh;
    art.style.aspectRatio = w + ' / ' + hh;
    capUI();
    fit();
  }
  function setSize(w, hh) {
    w = clamp(Math.round(+w) || 1920, 16, 8000); hh = clamp(Math.round(+hh) || 1080, 16, 8000);
    if (w === st.size[0] && hh === st.size[1]) { sizeUI(); return; }
    mark('size' + Date.now());
    st.size = [w, hh]; touched = true;
    sizeUI(); render(); overlay(); save();
  }
  function capUI() {
    var t = typeOf(st.spec.type);
    $name.textContent = st.name && st.name !== t.name ? st.name + ' · ' + t.name : t.name;
    $meta.textContent = st.size[0] + ' × ' + st.size[1] + ' px';
    canvas.setAttribute('aria-label', (st.name || t.name) + ', a ' + t.name.toLowerCase() + ' gradient');
  }

  /* ---------- Changing the gradient ---------- */
  var lastType = null;
  /* set(spec, { live, tag, from }): every change goes through here. live = while something is dragged (a draft, no lists). */
  function set(spec, o) {
    o = o || {};
    var c = G.clean(spec);
    if (!c) return;
    mark(o.tag || ('x' + Date.now()), o.live);
    st.spec = c; touched = true;
    sync(o.live, o.from);
  }
  function sync(live, from) {
    render();
    if (st.spec.type !== lastType) { lastType = st.spec.type; typeUI(); }
    else {
      if (!live && from !== 'bar') stopBar.set(st.spec);
      if (!live) syncSliders();
      dial.set(st.spec.angle || 0);
    }
    overlay();
    if (live) return;
    if (st.spec.type === 'mesh') meshUI();
    read.update(st.spec); showCode(); paintShapeTiles(); capUI(); favButton(); markLib(); histUI(); save();
  }
  /* A new shape: the bar (placing or taking turns), the dial's name, the shape's sliders. */
  function typeUI() {
    mkBar(); mkDial(); drawSliders(); syncSliders(); meshUI();
    over.innerHTML = ''; over.removeAttribute('data-kind');
  }
  /* Everything again from the state (a look picked, undo, redo). */
  function refresh(swap) {
    lastType = st.spec.type; typeUI();
    sizeUI(); render(); overlay();
    read.update(st.spec); showCode(); paintShapeTiles(); capUI(); favButton(); markLib(); histUI(); save();
    if (swap && !(global.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) { art.classList.remove('is-swap'); void art.offsetWidth; art.classList.add('is-swap'); }
  }
  function setType(id) {
    var n = G.withType(st.spec, id), t = typeOf(id);
    if (id === 'linear' || id === 'radial' || id === 'conic') n.grain = st.spec.grain != null ? Math.min(st.spec.grain, 0.05) : 0;
    /* The grainy and textured shapes start with their own grain, warp and vignette when the last shape had little or none. */
    else ['grain', 'warp', 'vignette'].forEach(function (k) { var d = t.defaults[k] || 0; if ((st.spec[k] || 0) < d) n[k] = d; });
    mark('shape' + Date.now());
    var c = G.clean(n); if (!c) return;
    st.spec = c; st.pick = ''; st.name = t.name; touched = true;
    base = clone(st.spec);
    refresh(true);
    say(t.name + '. Your colours stay.');
  }
  function surprise() {
    var n = G.shuffle ? G.shuffle(st.spec, rnd()) : G.randomColors(st.spec, rnd());
    mark('rand' + Date.now());
    var c = G.clean(n); if (!c) return;
    st.spec = c; st.pick = ''; st.name = 'Surprise'; touched = true;
    base = clone(st.spec);
    refresh(true);
    say('A new ' + typeOf(c.type).name.toLowerCase() + ' gradient. Undo goes back.');
  }

  /* ---------- Saved ---------- */
  function favOf() { var k = keyOf(st.spec); for (var i = 0; i < favs.length; i++) if (keyOf(favs[i].spec) === k) return favs[i]; return null; }
  function toggleFav() {
    var f = favOf();
    if (f) favs = favs.filter(function (y) { return y !== f; });
    else favs.unshift({ id: 'fav-' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), name: st.name || typeOf(st.spec.type).name, spec: clone(st.spec), size: st.size.slice(), at: Date.now() });
    favs = favs.slice(0, 200);
    store(FAV, favs);
    favButton(); if (libTab === 'saved' || f) drawLib(); else segBtns[2].querySelector('small').textContent = String(favs.length);
    return !f;
  }
  function removeFav(f) { favs = favs.filter(function (y) { return y !== f; }); store(FAV, favs); favButton(); drawLib(); say('Removed from saved.'); }
  function favButton() { var on = !!favOf(); bFav.setAttribute('aria-pressed', String(on)); setLabel(bFav, on ? 'Saved' : 'Save'); }

  /* ---------- Add to design: the same gradient as the page background of a new design, at the same size ---------- */
  var STUDIO_URL = ROOT + 'studio/?tool=gradient-maker';
  function toStudio() {
    var spec = clone(st.spec);
    var rec = { blob: null, meta: { kind: 'gradient', name: st.name || 'Gradient', spec: spec, w: st.size[0], h: st.size[1], from: 'gradient-studio' }, at: Date.now() };
    var done = function () { try { localStorage.setItem('le-handoff-at', String(Date.now())); } catch (e) { /* the record is enough */ } return rec; };
    var kv = LE.safe && LE.safe.kv;
    if (kv) return kv.set('handoff', rec).then(done);
    return new Promise(function (ok, bad) {
      if (!global.indexedDB) return bad(new Error('no IndexedDB'));
      var req = indexedDB.open('localeditor', 1);
      req.onupgradeneeded = function () { if (!req.result.objectStoreNames.contains('kv')) req.result.createObjectStore('kv'); };
      req.onerror = function () { bad(req.error || new Error('no IndexedDB')); };
      req.onsuccess = function () {
        var db = req.result;
        try {
          var tx = db.transaction('kv', 'readwrite');
          tx.objectStore('kv').put(rec, 'handoff');
          tx.oncomplete = function () { db.close(); ok(done()); };
          tx.onerror = tx.onabort = function () { db.close(); bad(tx.error || new Error('not stored')); };
        } catch (e) { db.close(); bad(e); }
      };
    });
  }
  function add() {
    if (bAdd.disabled) return;
    bAdd.disabled = headAdd.disabled = true;
    touched = false;
    toStudio().then(function () { location.assign(STUDIO_URL); }, function () {
      bAdd.disabled = headAdd.disabled = false;
      say('This browser could not pass the gradient to the Design Studio. Download the PNG and add it there.');
    });
  }

  /* ---------- Keys ---------- */
  function typing(t) { return t && (/TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable || (t.tagName === 'INPUT' && !/^(range|checkbox|radio|color|button)$/.test(t.type))); }
  doc.addEventListener('keydown', function (e) {
    var t = e.target, mod = e.ctrlKey || e.metaKey, k = e.key;
    if (k === 'Escape' && root.classList.contains('lib-open')) { e.preventDefault(); openLib(false); return; }
    if (typing(t)) return;
    if (mod && !e.altKey && (k === 'z' || k === 'Z')) { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
    if (mod && !e.altKey && (k === 'y' || k === 'Y')) { e.preventDefault(); redo(); return; }
    if (!mod && !e.altKey && (k === 'r' || k === 'R')) { e.preventDefault(); surprise(); }
  });

  /* ---------- Start ---------- */
  root.setAttribute('data-lib', libTab);
  tabUI('looks');
  /* on a phone the tabs and the open pane are one pull-up sheet, the same one as the Shape studio's (le-studio-lab.js) */
  if (LAB.sheet) sheet = LAB.sheet(root, libPane, stage, tabs, insp, true);
  /* a very short phone opens with the sheet low, so the picture is the first thing seen; a tab raises it */
  if (sheet && sheet.at() && global.innerHeight < 620) sheet.go('peek');
  refresh(false);
  drawLib();
  touched = false;
  host.setAttribute('data-state', 'ready');
  /* A changed gradient is work: a site update (le-pwa.js) waits rather than reloading it away. */
  (function () {
    var reg = function (P) { if (P && P.registerEditor) P.registerEditor({ name: 'Gradient studio', isBusy: function () { return touched; } }); };
    if (global.LEPwa) reg(global.LEPwa); else global.addEventListener('le-pwa-ready', function () { reg(global.LEPwa); }, { once: true });
  })();

  global.LEGradientStudio = {
    get: function () { return clone(st.spec); },
    set: function (spec, meta) { var c = G.clean(spec); if (!c) return null; mark('set' + Date.now()); load(c, meta || { name: st.name }); base = clone(st.spec); refresh(false); return clone(st.spec); },
    size: function () { return st.size.slice(); }, setSize: setSize,
    state: function () { return { name: st.name, pick: st.pick, type: st.spec.type, undo: past.length, redo: future.length, tab: root.getAttribute('data-gtab'), lib: libTab, group: group, looks: LOOKS.length, shapes: TYPES.length }; },
    undo: undo, redo: redo, surprise: surprise, favs: function () { return favs.slice(); },
    css: function () { return GE.cssOf(G, st.spec); }, svg: function () { return GE.svgOf(G, st.spec, st.size[0], st.size[1]); }, png: png,
    toStudio: toStudio, tab: tab, sheet: sheet, say: say
  };
})(window);
