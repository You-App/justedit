/* JustEdit mini apps: the studio (docs/MINIAPPS.md, "The studio"). One interface for every mini app: the library on the
   left (ready-made starting points as live page thumbnails, then the person's saved copies), the pages in the middle (real
   HTML at real proportions, scaled with a transform), the settings on the right (drawn from the app's `controls`), and the
   outputs in the Download menu (print, PDF, pictures, a settings file, the PDF Studio).

   LEMiniStudio.mount(host, { app, embed, onAdd(canvas, meta), addLabel, spec }) → { state(), set(patch), setTemplate(id),
   ready, destroy(), undo(), redo(), zoom(v), pdf(), picture(n), extras(), setExtras(list), addElement(kind, props),
   wizard(step), closeWizard(), profile }. A page with <div class="ms" id="ms" data-app="<id>"> mounts itself;
   window.LEMiniLab is that instance (tests).

   On top of the app's own settings the studio gives every maker (docs/MINIAPPS.md, "The studio's shared features"): a
   wizard, the school profile, a picture picker, elements on the page (a QR code, a logo, a text box), typing straight on
   the page, and menus that show what they offer. The heavy parts are their own files and load when first used:
   le-mini-wizard.js, le-mini-picker.js, le-mini-elements.js, le-mini-profile.js (LE.miniShell.parts).

   Storage, all on this device: localStorage "le-mini-<id>" (the last spec) and "le-mini-<id>-saved" (up to 30 named
   copies), each with the elements a person added; "le-mini-profile" (the school profile, shared by every maker);
   IndexedDB "le-mini" / "pics" (pictures a person chose, at most 1600 px, with the credit an online picture needs).
   Deep link: ?template=<id>.
   Nothing leaves the device. ES2018. */
(function (global) {
  'use strict';
  var doc = document, LE = global.LE = global.LE || {};
  var PX = 96 / 25.4, DPI = 200, UID = 0, SVGNS = 'http://www.w3.org/2000/svg';
  var PRIVACY = 'Works offline. Your bills, IDs, and photos never leave your device.';
  var ZOOMS = [0.25, 0.33, 0.5, 0.67, 0.75, 0.9, 1, 1.25, 1.5, 2];
  function noop() {}
  function delay(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function clone(v) { return v == null ? v : JSON.parse(JSON.stringify(v)); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ---------- fonts a page uses, kept as bytes ----------
     A page is drawn to a picture through an SVG image, which cannot see the document's fonts. The font library adds its
     faces from bytes (new FontFace(family, buffer)), so the bytes are noted here as they pass, to be put inside that SVG. */
  var faces = [];
  (function () {
    var Native = global.FontFace;
    if (!Native || Native.__ms) return;
    function Face(family, source, desc) {
      var f = new Native(family, source, desc);
      try { if (source && typeof source !== 'string' && faces.length < 600) faces.push({ family: String(family), buf: source, desc: desc || {} }); } catch (e) { /* the face still loads */ }
      return f;
    }
    Face.prototype = Native.prototype;
    Face.__ms = true;
    try { global.FontFace = Face; } catch (e) { /* read-only: pictures fall back to the device's fonts */ }
  })();

  /* ---------- small DOM helpers ---------- */
  function h(tag, a, kids) {
    var n = doc.createElement(tag), k;
    if (a) for (k in a) {
      if (!Object.prototype.hasOwnProperty.call(a, k) || a[k] == null || a[k] === false) continue;
      if (k === 'class') n.className = a[k];
      else if (k === 'text') n.textContent = a[k];
      else n.setAttribute(k, a[k] === true ? '' : String(a[k]));
    }
    if (kids != null) [].concat(kids).forEach(function (c) { if (c != null && c !== false) n.appendChild(typeof c === 'string' ? doc.createTextNode(c) : c); });
    if (tag === 'button' && !n.getAttribute('type')) n.setAttribute('type', 'button');
    return n;
  }
  var ICON = {
    chev: '<path d="m6 9 6 6 6-6"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
    down: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    print: '<path d="M7 8V4h10v4"/><rect x="4" y="8" width="16" height="9" rx="2"/><path d="M7 14h10v6H7z"/>',
    pdf: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/><path d="M10 13h5M10 17h5"/>',
    pics: '<rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m5 17 5-4 3 2 3-3 3 3"/>',
    file: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/>',
    open: '<path d="M4 7h6l2 2h8v10H4z"/>',
    studio: '<path d="M5 4h9l5 5v11H5z"/><path d="M9 14h6M12 11v6"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    wand: '<path d="m4 20 11-11"/><path d="m13.5 7.5 3 3"/><path d="M18 3v3M16.5 4.5h3M20 11v2M19 12h2M8 3v2M7 4h2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/>',
    upload: '<path d="M12 16V5M7 10l5-5 5 5M5 20h14"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
    school: '<path d="M3 10 12 5l9 5-9 5z"/><path d="M7 12.5V17c1.5 1.3 3.2 2 5 2s3.500-.7 5-2v-4.500"/><path d="M21 10v5"/>',
    qr: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 14h2M14 18v2h2M19 17v3"/>',
    illus: '<path d="M4 19c3-1 4-4 4-7 0-3 2-6 6-7 3-.7 5 1 6 3-2-.5-4 0-5 2s-1 4-3 6-5 3-8 3z"/><circle cx="15.500" cy="7.500" r=".8"/>',
    star: '<path d="m12 4 2.400 5 5.500.700-4 3.900 1 5.400-4.900-2.600L7.100 19l1-5.400-4-3.900 5.500-.700z"/>',
    sticker: '<path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v7l-7 7H6a2 2 0 0 1-2-2z"/><path d="M20 13h-5a2 2 0 0 0-2 2v5"/>',
    text: '<path d="M5 6V5h14v1M12 5v14M9 19h6"/>',
    shape: '<rect x="4" y="10" width="10" height="10" rx="1.500"/><circle cx="15" cy="9" r="5"/>',
    line: '<path d="M4 18 20 6"/>',
    sign: '<path d="M4 19h16"/><path d="M5 15c2-6 4-9 5-9s0 6 1 6 2-3 3-3 1 3 2 3 2-1 3-2"/>',
    seal: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.500"/><path d="M12 9.500v5M9.500 12h5"/>',
    trash: '<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>',
    dup: '<rect x="8" y="8" width="11" height="11" rx="2"/><path d="M5 15V6a1 1 0 0 1 1-1h9"/>',
    front: '<rect x="9" y="9" width="10" height="10" rx="1.500"/><path d="M5 14V6a1 1 0 0 1 1-1h8"/><path d="M14 12v4M12 14h4"/>',
    back: '<rect x="5" y="5" width="10" height="10" rx="1.500"/><path d="M19 10v8a1 1 0 0 1-1 1h-8"/>',
    left: '<path d="M5 6h14M5 10h9M5 14h14M5 18h9"/>',
    centre: '<path d="M5 6h14M8 10h8M5 14h14M8 18h8"/>',
    right: '<path d="M5 6h14M10 10h9M5 14h14M10 18h9"/>',
    portrait: '<rect x="7" y="4" width="10" height="16" rx="1.500"/>',
    landscape: '<rect x="4" y="7" width="16" height="10" rx="1.500"/>',
    cols1: '<rect x="5" y="4" width="14" height="16" rx="1.500"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    cols2: '<rect x="4" y="4" width="16" height="16" rx="1.500"/><path d="M12 4v16M7 8h2M7 12h2M15 8h2M15 12h2"/>',
    cols3: '<rect x="4" y="4" width="16" height="16" rx="1.500"/><path d="M9.300 4v16M14.700 4v16"/>',
    list: '<path d="M9 7h10M9 12h10M9 17h10"/><circle cx="5.500" cy="7" r=".9"/><circle cx="5.500" cy="12" r=".9"/><circle cx="5.500" cy="17" r=".9"/>',
    lines: '<path d="M5 8h14M5 12h14M5 16h14"/>',
    boxes: '<rect x="5" y="5" width="5" height="5" rx="1"/><rect x="5" y="14" width="5" height="5" rx="1"/><path d="M13 7.500h6M13 16.500h6"/>',
    ai: '<path d="M12 4 13.800 9.200 19 11l-5.200 1.800L12 18l-1.800-5.200L5 11l5.200-1.800z"/><path d="M18.500 4v3M17 5.500h3"/>'
  };
  function icon(name) {
    var s = doc.createElementNS(SVGNS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false'); s.setAttribute('class', 'ms-ico ms-ico-' + name);
    s.innerHTML = ICON[name] || '';
    return s;
  }
  function store(k, v) {
    try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return v === undefined ? null : false; }
  }
  function fileSafe(s, fallback) {
    s = String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80).replace(/[. ]+$/, '');
    return s || fallback || 'pages';
  }
  function download(blob, name) {
    var I = global.IT;
    if (I && I.download) { I.download(blob, name, { quiet: true }); return; }
    var a = doc.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; doc.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  var scripts = {};
  function need(src, have) {
    if (have()) return Promise.resolve();
    if (!scripts[src]) scripts[src] = new Promise(function (res, rej) {
      var s = doc.createElement('script'); s.src = src; s.async = true;
      s.onload = function () { res(); };
      s.onerror = function () { delete scripts[src]; rej(new Error('A part of this maker did not load. Check your connection and try again.')); };
      doc.head.appendChild(s);
    });
    return scripts[src];
  }
  /* One page is laid out at a time: LE.mini measures in a shared off-screen area. */
  var chain = Promise.resolve();
  function lock(fn) { var p = chain.then(fn); chain = p.then(noop, noop); return p; }
  var idle = global.requestIdleCallback ? function (fn) { global.requestIdleCallback(fn, { timeout: 700 }); } : function (fn) { setTimeout(fn, 40); };

  /* ---------- the shell's parts that load on demand ----------
     The wizard, the picture picker, the elements on a page and the profile editor are their own files
     (assets/js/le-mini-<part>.js, with assets/css/mini-shell.css). Each registers LE.miniShell.parts.<part> = function (ctx)
     and is fetched the first time it is needed, so a maker's first load stays small. */
  var Shell = LE.miniShell = LE.miniShell || { parts: {} };
  Shell.load = function (root, name) {
    var css = LE.mini && LE.mini.ensureCss ? LE.mini.ensureCss('assets/css/mini-shell.css') : Promise.resolve();
    return Promise.all([css, need(root + 'assets/js/le-mini-' + name + '.js', function () { return !!Shell.parts[name]; })]).then(function () {
      if (!Shell.parts[name]) throw new Error('A part of this maker did not load. Check your connection and try again.');
      return Shell.parts[name];
    });
  };

  /* ---------- edit on the page ----------
     An app marks a text node with env.edit(node, path, { lines, max }): `path` is where the text lives in the spec
     ('title', 'sections.0.questions.2.text'). In the live pages a marked node can be clicked and typed into; the commit is
     one undoable change at that path. LE.miniEdit.mark is the same function for code that has no env at hand. */
  function mark(node, path, o) {
    if (node && node.setAttribute && path != null && path !== '') {
      node.setAttribute('data-ed', String(path));
      if (o && o.lines) node.setAttribute('data-ed-lines', '');
      if (o && o.max) node.setAttribute('data-ed-max', String(o.max));
    }
    return node;
  }
  LE.miniEdit = { mark: mark };

  /* ---------- the school or college profile: set once, used by every maker ----------
     localStorage "le-mini-profile". `logo` is the key of a picture kept in IndexedDB with the chosen photos. */
  var PKEY = 'le-mini-profile';
  var PFIELDS = ['kind', 'name', 'short', 'address', 'motto', 'board', 'phone', 'email', 'website', 'principal', 'logo', 'accent', 'second'];
  var PKINDS = { school: 'school', college: 'college', coaching: 'institute', other: 'organisation' };
  function profileGet() {
    var p = store(PKEY), out = {};
    if (!p || typeof p !== 'object') p = {};
    PFIELDS.forEach(function (k) { out[k] = typeof p[k] === 'string' ? p[k].replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').slice(0, 400) : ''; });
    if (!PKINDS[out.kind]) out.kind = 'school';
    ['accent', 'second'].forEach(function (k) { if (!/^#[0-9a-f]{6}$/i.test(out[k])) out[k] = ''; else out[k] = out[k].toUpperCase(); });
    if (out.logo && !/^(pic|sample):[\w:-]{1,60}$/.test(out.logo)) out.logo = '';
    return out;
  }
  function profileHas(p) { p = p || profileGet(); return !!(p.name || p.logo); }
  function profileSet(p) {
    var out = {};
    PFIELDS.forEach(function (k) { out[k] = typeof p[k] === 'string' ? p[k] : ''; });
    store(PKEY, out);
    return profileGet();
  }
  function profileNoun(p) { return PKINDS[(p || profileGet()).kind] || 'school'; }
  /* The keys of a spec that the profile fills: def.profile = { specKey: 'profileField' | function (profile) → value }. */
  function profilePatch(def, spec, p) {
    var map = def && def.profile, out = {};
    if (!map || typeof map !== 'object' || !spec) return out;
    p = p || profileGet();
    Object.keys(map).forEach(function (k) {
      if (!Object.prototype.hasOwnProperty.call(spec, k) || typeof spec[k] !== 'string') return;
      var v = '';
      try { v = typeof map[k] === 'function' ? map[k](p) : p[map[k]]; } catch (e) { v = ''; }
      if (typeof v === 'string' && v && v !== spec[k]) out[k] = v;
    });
    return out;
  }

  /* ---------- layers above the studio: dialogs and pick menus ----------
     One stack, so Escape and Tab belong to whatever is on top. */
  var layers = [];
  function onTop(x) { return layers[layers.length - 1] === x; }
  function focusables(box) {
    return [].filter.call(box.querySelectorAll('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])'), function (n) { return !n.disabled && !n.hidden && n.offsetParent !== null; });
  }
  function trapTab(e, box) {
    var f = focusables(box), a = doc.activeElement, i = f.indexOf(a);
    if (!f.length) { e.preventDefault(); return; }
    if (e.shiftKey && (i <= 0 || !box.contains(a))) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && (i === f.length - 1 || !box.contains(a))) { e.preventDefault(); f[0].focus(); }
  }
  /* dialog({ title, sub, cls, closeLabel, onClose }) → { box, head, body, foot, title, close(value) }. A centred sheet on a
     desktop, the whole screen on a phone (mini-shell.css). Escape and the labelled Close button close it. */
  function dialog(o) {
    o = o || {};
    var prev = doc.activeElement, tid = 'msd-t' + (++UID), open = true;
    var closeB = h('button', { class: 'btn msd-close' }, [icon('close'), h('span', { text: o.closeLabel || 'Close' })]);
    var title = h('h2', { class: 'msd-title', id: tid, text: o.title || '' });
    var head = h('header', { class: 'msd-head' }, [h('div', { class: 'msd-head-t' }, [title, o.sub ? h('p', { class: 'msd-sub', text: o.sub }) : null]), closeB]);
    var body = h('div', { class: 'msd-body' }), foot = h('footer', { class: 'msd-foot', hidden: true });
    var box = h('div', { class: 'msd-box' + (o.cls ? ' ' + o.cls : ''), role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': tid, tabindex: '-1' }, [head, body, foot]);
    var wrap = h('div', { class: 'msd' }, [box]), home = o.host && o.host.isConnected ? o.host : doc.body;
    function close(v) {
      if (!open) return;
      open = false;
      layers.splice(layers.indexOf(wrap), 1);
      doc.removeEventListener('keydown', key, true);
      wrap.remove();
      if (prev && prev.focus && prev.isConnected) { try { prev.focus({ preventScroll: true }); } catch (e) { /* gone */ } }
      if (o.onClose) o.onClose(v);
    }
    function key(e) {
      if (!onTop(wrap)) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
      else if (e.key === 'Tab') trapTab(e, box);
    }
    wrap.addEventListener('pointerdown', function (e) { if (e.target === wrap) close(); });
    closeB.addEventListener('click', function () { close(); });
    doc.addEventListener('keydown', key, true);
    layers.push(wrap);
    home.appendChild(wrap);
    box.focus({ preventScroll: true });
    return { wrap: wrap, box: box, head: head, body: body, foot: foot, title: title, close: close, isOpen: function () { return open; } };
  }
  function visualNode(v, root) {
    if (!v || typeof v !== 'object') return null;
    if (typeof v.swatch === 'string' && /^#[0-9a-f]{6}$/i.test(v.swatch)) { var s = h('span', { class: 'ms-v ms-v-sw' }); s.style.backgroundColor = v.swatch; return s; }
    if (typeof v.preview === 'string' && v.preview) return h('span', { class: 'ms-v ms-v-pic' }, [h('img', { src: /^(https?:|data:|blob:|\/|\.)/.test(v.preview) ? v.preview : (root || '') + v.preview, alt: '', loading: 'lazy', decoding: 'async' })]);
    if (typeof v.icon === 'string' && ICON[v.icon]) return h('span', { class: 'ms-v ms-v-ico' }, [icon(v.icon)]);
    if (v.sample != null) {
      var t = h('span', { class: 'ms-v ms-v-txt', text: String(v.sample).slice(0, 24) });
      if (v.font) t.style.fontFamily = '"' + String(v.font).replace(/["\\]/g, '') + '", var(--font)';
      return t;
    }
    return null;
  }
  /* pickMenu(anchor, { title, options: [{ value, label, note, node, font }], value, grid, onPick, onOpen }): a menu of
     choices. Under its button on a desktop; a sheet from the bottom of the screen on a phone, with 44 px rows. */
  function pickMenu(anchor, o) {
    var phone = !!(global.matchMedia && global.matchMedia('(max-width: 979px)').matches), open = true;
    var list = h('div', { class: 'ms-pm-list' + (o.grid ? ' is-grid' : ''), role: 'listbox', 'aria-label': o.title || 'Choices' });
    (o.options || []).forEach(function (op, i) {
      var on = op.value === o.value;
      var b = h('button', { class: 'ms-pm-opt', role: 'option', 'aria-selected': String(on), 'data-i': String(i), tabindex: on ? '0' : '-1' }, [op.node || null, h('span', { class: 'ms-pm-l' }, [h('b', { text: op.label }), op.note ? h('small', { text: op.note }) : null]), o.grid ? null : h('span', { class: 'ms-pm-tick', 'aria-hidden': 'true' }, [icon('check')])]);
      if (op.font) b.querySelector('b').style.fontFamily = '"' + String(op.font).replace(/["\\]/g, '') + '", var(--font)';
      list.appendChild(b);
    });
    if (!list.querySelector('[tabindex="0"]') && list.firstChild) list.firstChild.tabIndex = 0;
    var closeB = h('button', { class: 'btn ms-pm-close', text: 'Close' });
    var box = h('div', { class: 'ms-pm-box', role: 'dialog', 'aria-label': o.title || 'Choices' }, [h('div', { class: 'ms-pm-head' }, [h('b', { text: o.title || '' }), closeB]), list]);
    var wrap = h('div', { class: 'ms-pm' + (phone ? ' is-sheet' : '') }, [box]);
    function close(pick) {
      if (!open) return;
      open = false;
      layers.splice(layers.indexOf(wrap), 1);
      doc.removeEventListener('keydown', key, true);
      global.removeEventListener('resize', onSize);
      wrap.remove();
      if (anchor && anchor.isConnected && !pick) { try { anchor.focus({ preventScroll: true }); } catch (e) { /* gone */ } }
      if (o.onClose) o.onClose();
    }
    function onSize() { close(); }
    function opts() { return [].slice.call(list.children); }
    function key(e) {
      if (!onTop(wrap)) return;
      var all = opts(), i = all.indexOf(doc.activeElement), cols = 1;
      if (o.grid && all.length > 1) { var t0 = all[0].offsetTop; cols = 0; while (cols < all.length && all[cols].offsetTop === t0) cols++; cols = cols || 1; }
      var d = { ArrowDown: cols, ArrowUp: -cols, ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
      else if (e.key === 'Tab') trapTab(e, box);
      else if (d && all.length) { e.preventDefault(); var n = all[clamp((i < 0 ? 0 : i) + d, 0, all.length - 1)]; if (n) n.focus(); }
      else if (e.key === 'Home' && all[0]) { e.preventDefault(); all[0].focus(); }
      else if (e.key === 'End' && all.length) { e.preventDefault(); all[all.length - 1].focus(); }
    }
    list.addEventListener('click', function (e) {
      var b = e.target.closest('.ms-pm-opt'); if (!b) return;
      var op = o.options[+b.getAttribute('data-i')];
      close(true);
      if (op && o.onPick) o.onPick(op.value, op);
    });
    closeB.addEventListener('click', function () { close(); });
    wrap.addEventListener('pointerdown', function (e) { if (e.target === wrap) close(); });
    doc.addEventListener('keydown', key, true);
    global.addEventListener('resize', onSize);
    layers.push(wrap);
    (o.host && o.host.isConnected ? o.host : doc.body).appendChild(wrap);
    if (!phone && anchor) {
      var r = anchor.getBoundingClientRect(), vw = global.innerWidth, vh = global.innerHeight;
      var w = Math.min(Math.max(r.width, o.grid ? 336 : 260), vw - 16);
      box.style.width = w + 'px';
      box.style.left = clamp(r.left, 8, vw - w - 8) + 'px';
      var below = vh - r.bottom - 16, above = r.top - 16, hgt = box.offsetHeight;
      if (hgt <= below || below >= above) { box.style.top = (r.bottom + 6) + 'px'; box.style.maxHeight = Math.max(160, below) + 'px'; }
      else { box.style.bottom = (vh - r.top + 6) + 'px'; box.style.maxHeight = Math.max(160, above) + 'px'; box.classList.add('is-up'); }
    }
    if (o.onOpen) o.onOpen(list);
    var cur = list.querySelector('[aria-selected="true"]') || list.firstChild;
    if (cur) { cur.focus({ preventScroll: true }); if (cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest' }); }
    return { close: close };
  }

  /* ---------- photos a person chose: IndexedDB "le-mini" / "pics" ---------- */
  var pics = {
    db: null,
    open: function () {
      if (pics.db) return pics.db;
      pics.db = global.LE && global.LE.safe ? global.LE.safe.open('le-mini', 1, function (d) { if (!d.objectStoreNames.contains('pics')) d.createObjectStore('pics'); }) : new Promise(function (res, rej) {
        if (!global.indexedDB) { rej(new Error('no storage')); return; }
        var req = indexedDB.open('le-mini', 1);
        req.onupgradeneeded = function () { if (!req.result.objectStoreNames.contains('pics')) req.result.createObjectStore('pics'); };
        req.onsuccess = function () { res(req.result); };
        req.onerror = function () { rej(req.error || new Error('no storage')); };
      });
      pics.db.catch(function () { pics.db = null; });
      return pics.db;
    },
    tx: function (mode, fn) {
      return pics.open().then(function (db) {
        return new Promise(function (res, rej) {
          var t, out;
          try { t = db.transaction('pics', mode); out = fn(t.objectStore('pics')); } catch (e) { pics.db = null; rej(e); return; }
          t.oncomplete = function () { res(out && out.result !== undefined ? out.result : out); };
          t.onerror = t.onabort = function () { rej(t.error || new Error('That photo could not be kept on this device.')); };
        });
      });
    },
    /* A browser that refuses Blobs (Safari private windows) keeps the photo as bytes; all() gives Blobs back either way. */
    put: function (key, rec) {
      var S = global.LE && global.LE.safe, write = function (v) { return pics.tx('readwrite', function (s) { s.put(v, key); }); };
      if (!S) return write(rec);
      if (S.refusesBlobs()) return S.pack(rec).then(write);
      return write(rec).catch(function () { return S.pack(rec).then(write).then(function (r) { S._refuse(); return r; }); });
    },
    del: function (key) { return pics.tx('readwrite', function (s) { s.delete(key); }); },
    all: function () {
      return pics.open().then(function (db) {
        return new Promise(function (res, rej) {
          var out = [], req = db.transaction('pics', 'readonly').objectStore('pics').openCursor();
          req.onsuccess = function () { var c = req.result; if (!c) { res(out); return; } out.push({ key: c.key, rec: global.LE && global.LE.safe ? global.LE.safe.unpack(c.value, 2) : c.value }); c.continue(); };
          req.onerror = function () { rej(req.error || new Error('no storage')); };
        });
      });
    }
  };
  /* A chosen photo, scaled so its longer side is at most 1600 px. PNG, WebP and GIF stay PNG (they may be see-through). */
  function shrinkPhoto(file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var w = img.naturalWidth, hgt = img.naturalHeight, k = Math.min(1, 1600 / Math.max(w, hgt, 1));
        var c = doc.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(hgt * k));
        var g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        var keep = /png|webp|gif|svg/i.test(file.type || '');
        c.toBlob(function (b) { if (b) res(b); else rej(new Error('That photo could not be read.')); }, keep ? 'image/png' : 'image/jpeg', 0.9);
      };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('That photo could not be opened. Try a JPG or PNG.')); };
      img.src = url;
    });
  }

  /* ---------- a page as a picture ----------
     The page's own HTML goes inside an SVG <foreignObject>, with the style rules that apply to it, its fonts and its
     pictures all inline, and that SVG is drawn to a canvas. So the browser itself sets the text: every script, every
     layout rule, exactly as on screen. If a browser refuses (the canvas comes back locked), html2canvas draws it instead. */
  function b64(buf) {
    var u = buf instanceof ArrayBuffer ? new Uint8Array(buf) : new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength), s = '';
    for (var i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function fontMime(u8) {
    var t = String.fromCharCode(u8[0], u8[1], u8[2], u8[3]);
    return t === 'wOF2' ? ['font/woff2', 'woff2'] : t === 'wOFF' ? ['font/woff', 'woff'] : t === 'OTTO' ? ['font/otf', 'opentype'] : ['font/ttf', 'truetype'];
  }
  function blobUrl(blob) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result)); }; r.onerror = function () { rej(r.error); }; r.readAsDataURL(blob); }); }
  function grab(url, job) {
    if (!url || /^data:/i.test(url)) return Promise.resolve(url || null);
    if (!job.urls[url]) job.urls[url] = fetch(url).then(function (r) { if (!r.ok) throw new Error('missing'); return r.blob(); }).then(blobUrl).catch(function () { return null; });
    return job.urls[url];
  }
  var URL_RE = /url\(\s*(['"]?)([^'")]+)\1\s*\)/g;
  function inlineUrls(text, base, job) {
    if (text.indexOf('url(') < 0) return Promise.resolve(text);
    var found = {}, m;
    URL_RE.lastIndex = 0;
    while ((m = URL_RE.exec(text))) if (!/^(data:|#)/i.test(m[2])) found[m[2]] = null;
    return Promise.all(Object.keys(found).map(function (u) {
      var abs; try { abs = new URL(u, base).href; } catch (e) { return null; }
      return grab(abs, job).then(function (d) { found[u] = d; });
    })).then(function () {
      return text.replace(URL_RE, function (all, q, u) { return typeof found[u] === 'string' ? 'url("' + found[u] + '")' : all; });
    });
  }
  var PSEUDO = /::?(before|after|first-line|first-letter|marker|placeholder|selection|backdrop|file-selector-button|-webkit-[a-z-]+|-moz-[a-z-]+)/g;
  var STATE = /:(hover|focus-visible|focus-within|focus|active|visited|link|checked|disabled|enabled|target)\b/g;
  /* A rule as text. Chrome writes a shorthand that holds a var() (font: 400 11pt/1.35 var(--mp-font)) as a row of empty
     longhands ("font-style: ; font-weight: ; ..."), and no longer knows what the shorthand said. Left like that, a picture
     of a page loses the page's own font, size and line height. Such a rule is mended from the stylesheet's own text: each
     run of empty longhands becomes the shorthand as it was written. */
  var SHORT = { 'line-height': 'font', 'row-gap': 'gap', 'column-gap': 'gap', 'flex-grow': 'flex', 'flex-shrink': 'flex', 'flex-basis': 'flex', top: 'inset', right: 'inset', bottom: 'inset', left: 'inset' };
  var sources = {};
  function sheetBlocks(sheet) {
    var key = sheet.href || '';
    if (key && sources[key]) return sources[key];
    var job = (key ? fetch(key).then(function (r) { return r.ok ? r.text() : ''; }) : Promise.resolve(sheet.ownerNode ? sheet.ownerNode.textContent || '' : '')).then(function (text) {
      var map = {}, re = /([^{}]+)\{([^{}]*)\}/g, m;
      text = text.replace(/\/\*[\s\S]*?\*\//g, '');
      while ((m = re.exec(text))) {
        var decl = {};
        m[2].split(';').forEach(function (d) { var i = d.indexOf(':'); if (i > 0) decl[d.slice(0, i).trim().toLowerCase()] = d.slice(i + 1).trim(); });
        m[1].split(',').forEach(function (sel) { sel = sel.replace(/\s+/g, ' ').trim(); if (sel) (map[sel] = map[sel] || []).push(decl); });
      }
      return map;
    }).catch(function () { return {}; });
    if (key) sources[key] = job;
    return job;
  }
  function mend(r, sheet) {
    return sheetBlocks(sheet).then(function (map) {
      var st = r.style, out = [], done = {}, sels = r.selectorText.split(',').map(function (x) { return x.replace(/\s+/g, ' ').trim(); });
      function written(name) {
        for (var i = 0; i < sels.length; i++) { var list = map[sels[i]] || []; for (var k = list.length - 1; k >= 0; k--) if (list[k][name] && list[k][name].indexOf('var(') >= 0) return list[k][name]; }
        return '';
      }
      for (var i = 0; i < st.length; i++) {
        var name = st[i], v = st.getPropertyValue(name);
        if (v !== '') { out.push(name + ': ' + v + (st.getPropertyPriority(name) ? ' !important' : '')); continue; }
        var tries = SHORT[name] ? [SHORT[name]] : [], parts = name.split('-');
        for (var k = parts.length - 1; k > 0; k--) tries.push(parts.slice(0, k).join('-'));
        for (var t = 0; t < tries.length; t++) {
          if (done[tries[t]]) break;
          var sv = st.getPropertyValue(tries[t]) || written(tries[t]);
          if (sv !== '') { done[tries[t]] = 1; out.push(tries[t] + ': ' + sv); break; }
        }
      }
      return r.selectorText + ' { ' + out.join('; ') + '; }';
    });
  }
  /* The style rules that reach anything inside `scope` (a detached copy of the pages), in document order. */
  function rulesFor(scope) {
    var out = [];
    function hit(sel) { try { return !!scope.querySelector(sel.replace(PSEUDO, '').replace(STATE, '')); } catch (e) { return true; } }
    function walk(rules, base, sheet) {
      for (var i = 0; rules && i < rules.length; i++) {
        var r = rules[i], kind = r.constructor && r.constructor.name;
        if (r.selectorText != null && r.style) { if (hit(r.selectorText)) out.push({ text: r.cssText, base: base, rule: /:\s*;/.test(r.cssText) ? r : null, sheet: sheet }); }
        else if (kind === 'CSSMediaRule') { var on = false; try { on = global.matchMedia(r.conditionText || r.media.mediaText).matches; } catch (e) { on = false; } if (on) walk(r.cssRules, base, sheet); }
        else if (kind === 'CSSSupportsRule') { var ok = true; try { ok = global.CSS.supports(r.conditionText); } catch (e) { ok = true; } if (ok) walk(r.cssRules, base, sheet); }
        else if (kind === 'CSSLayerBlockRule' || kind === 'CSSContainerRule' || kind === 'CSSScopeRule') walk(r.cssRules, base, sheet);
      }
    }
    [].forEach.call(doc.styleSheets, function (s) {
      var rules;
      if (s.disabled) return;
      try { if (s.media && s.media.mediaText && !global.matchMedia(s.media.mediaText).matches) return; rules = s.cssRules; } catch (e) { return; }
      walk(rules, s.href || doc.baseURI, s);
    });
    return out;
  }
  function rangeKey(s) {
    return String(s || 'U+0-10FFFF').split(',').map(function (p) {
      return p.trim().replace(/^u\+/i, '').split('-').map(function (x) { return (parseInt(x.replace(/\?/g, '0'), 16) || 0).toString(16); }).join('-');
    }).join(',');
  }
  function bare(f) { return String(f || '').replace(/^\s*["']|["']\s*$/g, '').trim().toLowerCase(); }
  /* @font-face rules for the families the pages really use: the font library's faces from their bytes, and the faces the
     site's own stylesheets declare (only those the document has loaded). */
  function fontCss(pages, job) {
    var used = {};
    pages.forEach(function (pg) {
      var all = [pg].concat([].slice.call(pg.querySelectorAll('*'))), seen = {};
      all.forEach(function (n) {
        if (n.namespaceURI === SVGNS && n.tagName !== 'text' && n.tagName !== 'tspan' && n.tagName !== 'svg') return;
        var f = getComputedStyle(n).fontFamily;
        if (seen[f]) return; seen[f] = 1;
        f.split(',').forEach(function (x) { used[bare(x)] = 1; });
      });
    });
    var out = [], jobs = [];
    faces.forEach(function (f) {
      if (!used[bare(f.family)]) return;
      if (!f.css) {
        var u8 = f.buf instanceof ArrayBuffer ? new Uint8Array(f.buf) : new Uint8Array(f.buf.buffer, f.buf.byteOffset, f.buf.byteLength), mime = fontMime(u8), d = f.desc || {};
        f.css = '@font-face{font-family:"' + f.family.replace(/"/g, '') + '";src:url(data:' + mime[0] + ';base64,' + b64(u8) + ') format("' + mime[1] + '");font-weight:' + (d.weight || '400') + ';font-style:' + (d.style || 'normal') + ';' + (d.unicodeRange ? 'unicode-range:' + d.unicodeRange + ';' : '') + (d.stretch ? 'font-stretch:' + d.stretch + ';' : '') + '}';
      }
      out.push(f.css);
    });
    var loaded = {};
    try { doc.fonts.forEach(function (f) { if (f.status === 'loaded') loaded[bare(f.family) + '|' + String(f.weight).replace(/\s+/g, ' ') + '|' + f.style + '|' + rangeKey(f.unicodeRange)] = 1; }); } catch (e) { /* no FontFaceSet */ }
    [].forEach.call(doc.styleSheets, function (s) {
      var rules; try { rules = s.cssRules; } catch (e) { return; }
      for (var i = 0; rules && i < rules.length; i++) {
        var r = rules[i];
        if (!r.style || (r.constructor && r.constructor.name) !== 'CSSFontFaceRule') continue;
        var fam = bare(r.style.getPropertyValue('font-family'));
        if (!used[fam]) continue;
        var weight = (r.style.getPropertyValue('font-weight') || '400').replace(/\s+/g, ' ').trim(), style = r.style.getPropertyValue('font-style') || 'normal', range = r.style.getPropertyValue('unicode-range');
        if (!loaded[fam + '|' + weight + '|' + style + '|' + rangeKey(range)]) continue;
        var src = /url\(\s*(['"]?)([^'")]+)\1\s*\)/.exec(r.style.getPropertyValue('src') || '');
        if (!src) continue;
        (function (famName, w, st, rg, href) {
          jobs.push(grab(href, job).then(function (d) {
            if (d) out.push('@font-face{font-family:"' + famName + '";src:url("' + d + '");font-weight:' + w + ';font-style:' + st + ';' + (rg ? 'unicode-range:' + rg + ';' : '') + '}');
          }));
        })(bare(r.style.getPropertyValue('font-family')), weight, style, range, new URL(src[2], s.href || doc.baseURI).href);
      }
    });
    return Promise.all(jobs).then(function () { return out.join('\n'); });
  }
  /* A copy of a page that keeps what cloneNode loses: the drawing on each <canvas>. */
  function copyPage(pg, asImages) {
    var copy = pg.cloneNode(true), a = pg.querySelectorAll('canvas'), b = copy.querySelectorAll('canvas');
    for (var i = 0; i < a.length && i < b.length; i++) {
      if (!asImages) { try { b[i].getContext('2d').drawImage(a[i], 0, 0); } catch (e) { /* stays blank */ } continue; }
      var im = doc.createElement('img'), cs = getComputedStyle(a[i]);
      if (a[i].className) im.className = a[i].className;
      if (a[i].id) im.id = a[i].id;
      im.setAttribute('style', (a[i].getAttribute('style') || '') + ';width:' + cs.width + ';height:' + cs.height + ';display:' + cs.display + ';');
      im.alt = '';
      try { im.src = a[i].toDataURL('image/png'); } catch (e) { /* stays blank */ }
      b[i].parentNode.replaceChild(im, b[i]);
    }
    return copy;
  }
  /* Everything one export shares: the style rules and the fonts are worked out once for all its pages. */
  function rasterJob(pages) {
    var job = { urls: {}, css: null };
    var scope = doc.createElement('div');
    pages.forEach(function (pg) { scope.appendChild(pg.cloneNode(true)); });
    var rules = rulesFor(scope);
    job.css = Promise.all(rules.map(function (r) { return (r.rule ? mend(r.rule, r.sheet) : Promise.resolve(r.text)).then(function (text) { return inlineUrls(text, r.base, job); }); })).then(function (list) {
      return fontCss(pages, job).then(function (fonts) { return fonts + '\n' + list.join('\n'); });
    });
    return job;
  }
  var INHERIT = ['font-kerning', 'font-feature-settings', 'font-variant-ligatures', 'font-optical-sizing', 'text-rendering', '-webkit-font-smoothing', 'word-spacing', 'direction', 'font-synthesis', 'hyphens', 'tab-size', 'word-break', 'line-break', 'white-space', 'text-indent'];
  function pageSvg(pg, paper, scale, job) {
    var w = paper.w * PX, hgt = paper.h * PX, copy = copyPage(pg, true), jobs = [];
    [].forEach.call(copy.querySelectorAll('img'), function (im) {
      var src = im.getAttribute('src');
      im.removeAttribute('srcset'); im.removeAttribute('loading');
      if (src && !/^data:/i.test(src)) jobs.push(grab(new URL(src, doc.baseURI).href, job).then(function (d) { if (d) im.setAttribute('src', d); else im.removeAttribute('src'); }));
    });
    [].forEach.call(copy.querySelectorAll('image, use'), function (im) {
      var at = im.hasAttribute('href') ? 'href' : 'xlink:href', src = im.getAttribute(at);
      if (src && !/^(data:|#)/i.test(src)) jobs.push(grab(new URL(src, doc.baseURI).href, job).then(function (d) { if (d) im.setAttribute(at, d); }));
    });
    [copy].concat([].slice.call(copy.querySelectorAll('[style*="url("]'))).forEach(function (n) {
      var st = n.getAttribute('style');
      if (st && st.indexOf('url(') >= 0) jobs.push(inlineUrls(st, doc.baseURI, job).then(function (t) { n.setAttribute('style', t); }));
    });
    return Promise.all(jobs.concat(job.css)).then(function (r) {
      var wrap = doc.createElement('div'), st = doc.createElement('style'), cs = getComputedStyle(pg.parentNode || pg), inh = '';
      INHERIT.forEach(function (p) { var v = cs.getPropertyValue(p); if (v) inh += p + ':' + v + ';'; });
      wrap.setAttribute('style', 'width:' + w + 'px;height:' + hgt + 'px;margin:0;padding:0;overflow:hidden;' + inh);
      st.textContent = r[r.length - 1];
      wrap.appendChild(st); wrap.appendChild(copy);
      var xml = new XMLSerializer().serializeToString(wrap);
      var cw = Math.round(w * scale), ch = Math.round(hgt * scale);
      return { w: cw, h: ch, svg: '<svg xmlns="http://www.w3.org/2000/svg" width="' + cw + '" height="' + ch + '" viewBox="0 0 ' + w + ' ' + hgt + '"><foreignObject x="0" y="0" width="' + w + '" height="' + hgt + '">' + xml + '</foreignObject></svg>' };
    });
  }
  var WEBKIT = /^((?!chrome|chromium|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent || '');
  function drawSvg(o) {
    return new Promise(function (res, rej) {
      var img = new Image();
      img.onload = function () {
        var go = function () {
          try {
            var c = doc.createElement('canvas'); c.width = o.w; c.height = o.h;
            var g = c.getContext('2d');
            g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, o.w, o.h);
            g.drawImage(img, 0, 0, o.w, o.h);
            g.getImageData(0, 0, 1, 1);          /* throws when the browser has locked the canvas */
            res(c);
          } catch (e) { rej(e); }
        };
        /* Safari paints an SVG's inline fonts and pictures a moment after it reports the image as loaded. */
        var ready = img.decode ? img.decode().catch(noop) : Promise.resolve();
        ready.then(function () { return WEBKIT ? delay(160) : null; }).then(go);
      };
      img.onerror = function () { rej(new Error('The page could not be drawn.')); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(o.svg);
    });
  }
  function drawOther(pg, scale, root) {
    return need(root + 'assets/vendor/html2canvas.min.js', function () { return !!global.html2canvas; }).then(function () {
      var hold = h('div', { 'aria-hidden': 'true', style: 'position:fixed;left:-100000px;top:0;pointer-events:none;' }), copy = copyPage(pg, false);
      hold.appendChild(copy); doc.body.appendChild(hold);
      var done = function () { hold.remove(); };
      return global.html2canvas(copy, { scale: scale, backgroundColor: '#FFFFFF', logging: false, useCORS: true }).then(function (c) { done(); return c; }, function (e) { done(); throw e; });
    });
  }
  /* raster(page, paper, scale, job) → Promise<canvas> */
  function raster(pg, paper, scale, job, root) {
    return pageSvg(pg, paper, scale, job).then(drawSvg).catch(function () { return drawOther(pg, scale, root); });
  }
  function canvasBlob(c, type, q) { return new Promise(function (res, rej) { c.toBlob(function (b) { if (b) res(b); else rej(new Error('This browser could not make the picture.')); }, type, q); }); }

  /* ====================================================================================================================
     mount
     ==================================================================================================================== */
  function mount(root, opts) {
    opts = opts || {};
    var M = LE.mini;
    if (!M || !root) return null;
    var id = opts.app || root.getAttribute('data-app') || '';
    var uid = ++UID, fseq = 0, info = M.app(id) || { id: id, name: id, slug: '' };
    var KEY = 'le-mini-' + id, SAVED = KEY + '-saved';
    var def = null, spec = null, tpl = '', last = null, dead = false;
    var undo = [], redo = [], lastTag = '', lastAt = 0;
    var zoom = 'fit', z = 1, drawing = false, again = null, drawTimer = 0, saveTimer = 0, drawP = Promise.resolve();
    var saved = [], folds = {}, rowsOpen = {}, binds = [], fresh = {}, customs = {}, lastSig = null, focusNext = '';
    var thumbs = {}, thumbQ = [], thumbBusy = false, thumbWait = 0, working = false;
    var extras = [], Els = null, elsJob = null, views = [], credits = {}, wizard = null, wizMark = -1, editing = null;

    root.classList.add('ms');
    root.classList.toggle('is-embed', !!opts.embed);
    root.setAttribute('data-state', 'loading');
    root.setAttribute('data-tab', 'library');
    root.textContent = '';

    /* ---------- the frame ---------- */
    var statusEl = h('p', { class: 'ms-status', role: 'status', 'aria-live': 'polite' });
    var undoB = h('button', { class: 'btn ms-btn ms-undo', disabled: true, title: 'Undo (Ctrl+Z)' }, [icon('undo'), h('span', { text: 'Undo' })]);
    var redoB = h('button', { class: 'btn ms-btn ms-redo', disabled: true, title: 'Redo (Ctrl+Shift+Z)' }, [icon('redo'), h('span', { text: 'Redo' })]);
    var themeLabel = h('span', { 'data-theme-label': true, text: doc.documentElement.getAttribute('data-theme') === 'dark' ? 'Light theme' : 'Dark theme' });
    var themeB = h('button', { class: 'btn ms-btn ms-theme', 'data-theme-toggle': true }, [icon('moon'), themeLabel]);
    var addB = opts.onAdd ? h('button', { class: 'btn btn-primary ms-btn ms-addto' }, [h('span', { class: 'ms-morph', text: opts.addLabel || 'Add to design' })]) : null;
    var wizB = h('button', { class: 'btn ms-btn ms-wiz', 'aria-pressed': 'false', title: 'Step by step, beside your pages' }, [icon('wand'), h('span', { text: 'Wizard' })]);
    var addElB = h('button', { class: 'btn ms-btn ms-addel', 'aria-haspopup': 'menu', 'aria-expanded': 'false', title: 'Add a QR code, a picture, text and more to the page' }, [icon('plus'), h('span', { text: 'Add' }), icon('chev')]);
    var ADDS = [['qr', 'qr', 'QR code', 'A link people can scan'], ['image', 'pics', 'Picture', 'A photo, a logo or a sample'], ['illus', 'illus', 'Illustration', 'Drawings for school and more'],
      ['icon', 'star', 'Icon', 'Simple icons in any colour'], ['sticker', 'sticker', 'Sticker', 'Badges, stars and labels'], ['text', 'text', 'Text box', 'Words anywhere on the page'],
      ['shape', 'shape', 'Shape', 'A box, a circle or a star'], ['line', 'line', 'Line', 'A rule across the page'], ['sign', 'sign', 'Signature line', 'A line to sign, with a label'], ['seal', 'seal', 'School seal', 'A round seal from your profile']];
    function addTiles() {
      return h('div', { class: 'ms-addgrid' }, ADDS.map(function (a) {
        return h('button', { class: 'ms-item ms-addtile', role: 'menuitem', 'data-add': a[0] }, [h('span', { class: 'ms-item-ico' }, [icon(a[1])]), h('span', { class: 'ms-item-t' }, [h('b', { text: a[2] }), h('small', { text: a[3] })])]);
      }));
    }
    var addMenu = h('div', { class: 'ms-menu ms-menu-add', role: 'menu', 'aria-label': 'Add to the page', hidden: true }, [h('p', { class: 'ms-menu-h', text: 'Add to the page' }), addTiles()]);
    var addWrap = h('div', { class: 'ms-pop ms-pop-add' }, [addElB, addMenu]);

    function item(act, ico, name, sub, primary) {
      return h('button', { class: 'ms-item' + (primary ? ' is-primary' : ''), role: 'menuitem', 'data-act': act }, [h('span', { class: 'ms-item-ico' }, [icon(ico)]), h('span', { class: 'ms-item-t' }, [h('b', { text: name }), h('small', { text: sub })])]);
    }
    var picsItem = item('pictures', 'pics', 'Download pictures', 'A PNG picture of each page');
    var fileIn = h('input', { type: 'file', accept: '.json,application/json', hidden: true, tabindex: '-1', 'aria-hidden': 'true', class: 'ms-file' });
    var dlMenu = h('div', { class: 'ms-menu ms-menu-dl', role: 'menu', 'aria-label': 'Download and print', hidden: true }, [
      item('print', 'print', 'Print', 'Print, or save as a PDF with sharp text', true),
      item('pdf', 'pdf', 'Download PDF', 'Every page as a picture, in one PDF file'),
      picsItem,
      opts.embed ? null : item('pdfstudio', 'studio', 'Open in the PDF Studio', 'Add page numbers, merge with other files or sign'),
      h('div', { class: 'ms-menu-sep', role: 'separator' }),
      item('savefile', 'file', 'Save settings file', 'Keep or share this design. Photos are not included.'),
      item('openfile', 'open', 'Open settings file', 'Carry on from a file you saved')
    ]);
    var dlB = h('button', { class: 'btn ms-btn ms-dl' + (addB ? '' : ' btn-primary'), 'aria-haspopup': 'menu', 'aria-expanded': 'false' }, [icon('down'), h('span', { text: 'Download' }), icon('chev')]);
    var dlWrap = h('div', { class: 'ms-pop ms-pop-dl' }, [dlB, dlMenu, fileIn]);

    var moreMenu = h('div', { class: 'ms-menu ms-menu-more', role: 'menu', 'aria-label': 'More makers', hidden: true }, M.APPS.map(function (a) {
      var link = h('a', { class: 'ms-item', role: 'menuitem', href: M.root + a.slug + '/' }, [h('span', { class: 'ms-item-t' }, [h('b', { text: a.name }), h('small', { text: a.line })])]);
      if (a.id === id) link.setAttribute('aria-current', 'page');
      return link;
    }));
    var moreB = h('button', { class: 'btn ms-btn ms-more', 'aria-haspopup': 'menu', 'aria-expanded': 'false' }, [icon('grid'), h('span', { text: 'More makers' }), icon('chev')]);
    var moreWrap = h('div', { class: 'ms-pop ms-pop-more' }, [moreB, moreMenu]);
    var profItem = h('button', { class: 'ms-item ms-item-profile', role: 'menuitem' }, [h('span', { class: 'ms-item-ico' }, [icon('school')]), h('span', { class: 'ms-item-t' }, [h('b', { text: 'School profile' }), h('small', { text: 'Your name, logo and colours, set once for every maker' })])]);
    profItem.addEventListener('click', function () { openMenu(moreB, moreMenu, false); openProfile(); });
    moreMenu.insertBefore(h('div', { class: 'ms-menu-sep', role: 'separator' }), moreMenu.firstChild);
    moreMenu.insertBefore(profItem, moreMenu.firstChild);
    var nameEl = h('p', { class: 'ms-name', text: info.name });

    var top = h('header', { class: 'ms-top' }, [
      h('a', { class: 'ms-brand', href: M.root, 'aria-label': 'JustEdit home' }, [h('img', { src: M.root + 'assets/icons/icon.svg', alt: '', width: '28', height: '28' })]),
      nameEl, moreWrap, h('span', { class: 'ms-grow' }), statusEl,
      h('div', { class: 'ms-tools', role: 'group', 'aria-label': 'Make' }, [wizB, addWrap]),
      h('div', { class: 'ms-acts', role: 'group', 'aria-label': 'History' }, [undoB, redoB, themeB]),
      addB, dlWrap
    ]);

    var tabs = h('nav', { class: 'ms-tabs', 'aria-label': 'Panels' }, [
      h('button', { 'data-tab': 'library', 'aria-pressed': 'true', text: 'Templates' }),
      h('button', { 'data-tab': 'settings', 'aria-pressed': 'false', text: 'Settings' }),
      h('button', { 'data-go': 'add', text: 'Add' }),
      h('button', { 'data-go': 'wizard', text: 'Wizard' }),
      h('button', { 'data-go': 'more', text: 'More' })
    ]);

    var libBox = h('div', { class: 'ms-lib-box' });
    var left = h('aside', { class: 'ms-left ms-panel', 'aria-label': 'Templates and saved copies' }, [libBox]);

    var pagesBox = h('div', { class: 'ms-pages' });
    var offerWiz = h('button', { class: 'btn btn-primary ms-btn ms-offer-wiz' }, [icon('wand'), h('span', { text: 'Start with the wizard' })]);
    var offerTpl = h('button', { class: 'btn ms-btn ms-offer-tpl', text: 'Start from a template' });
    var offer = h('div', { class: 'ms-offer', role: 'group', 'aria-label': 'How to start', hidden: true }, [
      h('div', { class: 'ms-offer-t' }, [h('b', { text: 'New here?' }), h('span', { text: 'Go step by step with the wizard, or pick a template and change it.' })]),
      h('div', { class: 'ms-offer-acts' }, [offerWiz, offerTpl])
    ]);
    var stage = h('div', { class: 'ms-stage', id: opts.embed ? null : 'ms-stage', tabindex: '-1', 'aria-label': 'Your pages' }, [offer, pagesBox]);
    var pageNo = h('span', { class: 'ms-pageno' });
    var paperEl = h('span', { class: 'ms-paper' });
    var noteEl = h('p', { class: 'ms-trunc', hidden: true });
    var zoomOut = h('output', { class: 'ms-zoom-v', 'aria-label': 'Zoom' });
    var zFit = h('button', { class: 'ms-zb', 'data-zoom': 'fit', 'aria-pressed': 'true', 'aria-label': 'Fit width' }, [h('span', { text: 'Fit' }), h('span', { class: 'ms-zb-w', text: ' width' })]);
    var zMinus = h('button', { class: 'ms-zb ms-zb-i', 'data-zoom': 'out', 'aria-label': 'Zoom out', title: 'Zoom out', text: '−' });
    var zPlus = h('button', { class: 'ms-zb ms-zb-i', 'data-zoom': 'in', 'aria-label': 'Zoom in', title: 'Zoom in', text: '+' });
    var zFull = h('button', { class: 'ms-zb', 'data-zoom': '1', 'aria-pressed': 'false', text: '100%' });
    var fullB = h('button', { class: 'ms-zb ms-fullb', 'aria-pressed': 'false', text: 'Full page' });
    var bar = h('div', { class: 'ms-bar' }, [
      h('div', { class: 'ms-bar-info' }, [pageNo, paperEl]), noteEl,
      h('div', { class: 'ms-zoom', role: 'group', 'aria-label': 'Zoom' }, [zFit, zMinus, zoomOut, zPlus, zFull]), fullB
    ]);
    var centre = h('main', { class: 'ms-centre' }, [stage, bar]);

    var setBox = h('div', { class: 'ms-controls' });
    var resetB = h('button', { class: 'btn ms-wide ms-reset', text: 'Start again from this template' });
    var aboutLink = !opts.embed && doc.getElementById('about') ? h('a', { class: 'ms-about-link', href: '#about', text: 'About this maker' }) : null;
    var selBox = h('section', { class: 'ms-sel', 'aria-label': 'The selected element', hidden: true });
    var quickBox = h('div', { class: 'ms-quick', hidden: true });
    var creditsBox = h('section', { class: 'ms-credits', 'aria-label': 'Picture credits', hidden: true });
    var right = h('aside', { class: 'ms-right ms-panel', 'aria-label': 'Settings' }, [
      selBox, quickBox, setBox,
      h('footer', { class: 'ms-foot' }, [creditsBox, resetB, h('p', { class: 'ms-private', text: PRIVACY }), aboutLink])
    ]);
    var wizBox = h('aside', { class: 'ms-wizard ms-panel', 'aria-label': 'Wizard', hidden: true });
    [top, centre, tabs, left, right, wizBox].forEach(function (n) { root.appendChild(n); });

    var printStyle = doc.getElementById('ms-print-style');
    if (!printStyle) { printStyle = h('style', { id: 'ms-print-style' }); doc.head.appendChild(printStyle); }

    function waitSheet(msg, bad) {
      var pp = paper0();
      pagesBox.textContent = '';
      var sh = h('div', { class: 'ms-sheet is-wait' + (bad ? ' is-bad' : '') }, [h('p', { text: msg })]);
      sh.style.width = Math.round(pp.w * PX * fitZoom(pp)) + 'px';
      sh.style.height = Math.round(pp.h * PX * fitZoom(pp)) + 'px';
      pagesBox.appendChild(sh);
    }
    function paper0() { return last ? last.paper : (spec ? M.paper(spec) : M.paper({ paper: 'a4' })); }

    /* ---------- status: plain words next to the actions ---------- */
    var statusTimer = 0;
    function say(msg, o) {
      o = o || {};
      clearTimeout(statusTimer);
      statusEl.textContent = msg || '';
      statusEl.classList.toggle('is-bad', !!o.bad);
      statusEl.classList.toggle('is-done', !!o.done);
      if (msg && !o.keep) statusTimer = setTimeout(function () { statusEl.textContent = ''; statusEl.classList.remove('is-bad', 'is-done'); }, o.bad ? 7000 : 3600);
    }
    function morph(b, text) {
      var span = b.querySelector('.ms-morph') || b, was = span.getAttribute('data-was') || span.textContent;
      span.setAttribute('data-was', was); span.textContent = text;
      clearTimeout(b._t); b._t = setTimeout(function () { span.textContent = was; }, 1500);
    }

    /* ---------- menus ---------- */
    var menus = [[dlB, dlMenu], [moreB, moreMenu], [addElB, addMenu]];
    /* on a phone a menu is a sheet from the bottom: it gets a title and a labelled Close */
    [[dlMenu, 'Download and print'], [moreMenu, 'More'], [addMenu, 'Add to the page']].forEach(function (p) {
      var c = h('button', { class: 'btn ms-menu-close', text: 'Close' });
      c.addEventListener('click', function () { menus.forEach(function (q) { if (q[1] === p[0]) openMenu(q[0], q[1], false); }); });
      p[0].insertBefore(h('div', { class: 'ms-menu-top' }, [h('b', { text: p[1] }), c]), p[0].firstChild);
    });
    function openMenu(b, m, on) {
      menus.forEach(function (p) { if (p[1] !== m || !on) { p[1].hidden = true; p[0].setAttribute('aria-expanded', 'false'); } });
      if (on) { m.hidden = false; b.setAttribute('aria-expanded', 'true'); }
    }
    function items(m) { return [].slice.call(m.querySelectorAll('.ms-item:not([disabled])')); }
    menus.forEach(function (p) {
      var b = p[0], m = p[1];
      b.addEventListener('click', function () { var on = m.hidden; openMenu(b, m, on); if (on && b.matches(':focus-visible')) { var f = items(m)[0]; if (f) f.focus(); } });
      b.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown') { e.preventDefault(); openMenu(b, m, true); var f = items(m)[0]; if (f) f.focus(); } });
      m.addEventListener('keydown', function (e) {
        var list = items(m), i = list.indexOf(doc.activeElement);
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); var n = list[(i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length]; if (n) n.focus(); }
        else if (e.key === 'Home' && list[0]) { e.preventDefault(); list[0].focus(); }
        else if (e.key === 'End' && list.length) { e.preventDefault(); list[list.length - 1].focus(); }
        else if (e.key === 'Tab') openMenu(b, m, false);
      });
    });
    function onDocDown(e) { if (e.target.closest && e.target.closest('[data-go]')) return; menus.forEach(function (p) { if (!p[1].hidden && !p[0].parentNode.contains(e.target)) openMenu(p[0], p[1], false); }); }
    doc.addEventListener('pointerdown', onDocDown, true);

    /* ---------- spec, history, storage ----------
       What a person has made is the spec (the app's own settings) and `extras`: the elements they put on the pages (a QR
       code, a logo, a text box). The extras live beside the spec, so the app's `clean` never sees them; both are saved,
       undone and written to files together. An extras list is never changed in place: a change makes a new list. */
    function getAt(o, p) { for (var i = 0; i < p.length; i++) o = o == null ? undefined : o[p[i]]; return o; }
    function setAt(o, p, v) { for (var i = 0; i < p.length - 1; i++) o = o[p[i]]; o[p[p.length - 1]] = v; }
    function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
    function record() { var o = { v: 1, spec: spec, tpl: tpl }; if (extras.length) o.extras = extras; return o; }
    function persist() { clearTimeout(saveTimer); saveTimer = setTimeout(function () { saveTimer = 0; store(KEY, record()); }, 250); }
    function persistNow() { clearTimeout(saveTimer); saveTimer = 0; if (spec) store(KEY, record()); }
    function snap() { return { spec: spec, tpl: tpl, extras: extras }; }
    function pushUndo(prev, tag) {
      var now = Date.now();
      if (tag && tag === lastTag && now - lastAt < 1200 && undo.length) { lastAt = now; return; }
      undo.push(prev);
      offer.hidden = true;
      if (undo.length > 60) { undo.shift(); if (wizMark > 0) wizMark--; }
      redo = []; lastTag = tag || ''; lastAt = now;
    }
    /* commit(next, { tag, fast, rebuild, force }): the one way the spec changes. `tag` joins a run of small changes to one
       control (typing, dragging) into a single undo step; `fast` asks for a quick draw while a slider moves. */
    function commit(next, o) {
      o = o || {};
      var prev = spec;
      next = M.clean(def, next);
      if (same(prev, next) && !o.rebuild) { focusNext = ''; if (!o.fast) schedule(false); return false; }
      if (!same(prev, next)) pushUndo(snap(), o.tag);
      spec = next;
      after(o);
      return true;
    }
    function after(o) {
      o = o || {};
      var s = signature();
      if (s !== lastSig || o.rebuild) buildSettings(s); else { focusNext = ''; sync(!!o.force); }
      history();
      persist();
      schedule(!!o.fast);
      drawQuick();
      emit();
    }
    function change(path, value, o) { var next = clone(spec); setAt(next, path, value); return commit(next, o); }
    function patch(p, o) { var next = clone(spec); Object.keys(p || {}).forEach(function (k) { if (Object.prototype.hasOwnProperty.call(next, k)) next[k] = clone(p[k]); }); return commit(next, o); }
    /* setExtras(next, { tag, quiet }): the one way the elements change. The pages are not laid out again: only the layer of
       elements on each page is drawn afresh. */
    function setExtras(next, o) {
      o = o || {};
      next = Array.isArray(next) ? next : [];
      if (same(extras, next)) return false;
      pushUndo(snap(), o.tag);
      extras = next;
      history();
      persist();
      relayer();
      drawQuick();
      emit();
      return true;
    }
    function history() { undoB.disabled = !undo.length; redoB.disabled = !redo.length; }
    function step(from, to) {
      if (!from.length || !def) return false;
      var s = from.pop();
      to.push(snap());
      spec = s.spec; tpl = s.tpl; extras = s.extras || []; lastTag = '';
      if (from === undo && wizMark > undo.length) wizMark = undo.length;
      after({ force: true });
      relayer();
      markLibrary();
      return true;
    }
    function doUndo() { endEdit(true); if (step(undo, redo)) say('Undone'); }
    function doRedo() { endEdit(true); if (step(redo, undo)) say('Redone'); }
    undoB.addEventListener('click', doUndo);
    redoB.addEventListener('click', doRedo);
    function onKey(e) {
      if (dead || !root.isConnected || layers.length) return;
      if (e.key === 'Escape') {
        var hit = false;
        menus.forEach(function (p) { if (!p[1].hidden) { openMenu(p[0], p[1], false); p[0].focus(); hit = true; } });
        if (!hit && editing) { endEdit(false); hit = true; }
        else if (!hit && Els && Els.selected()) { Els.select(''); hit = true; }
        else if (!hit && wizard) { closeWizard(); hit = true; }
        if (hit) e.stopPropagation();
        return;
      }
      if (editing) return;
      if (opts.embed && !root.contains(doc.activeElement)) return;
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      var k = (e.key || '').toLowerCase();
      if (k === 'z' && !e.shiftKey) { if (undo.length) { e.preventDefault(); doUndo(); } }
      else if ((k === 'z' && e.shiftKey) || k === 'y') { if (redo.length) { e.preventDefault(); doRedo(); } }
    }
    doc.addEventListener('keydown', onKey);
    /* swap(next, template, elements): a whole new spec (a template, a saved copy, a file). One undo step back to what was
       there. Without `elements` the ones on the pages stay. */
    function swap(next, ntpl, nextExtras) {
      var ex = Array.isArray(nextExtras) ? nextExtras : extras;
      if (spec && (!same(spec, next) || ntpl !== tpl || !same(extras, ex))) pushUndo(snap());
      spec = next; tpl = ntpl; extras = ex;
      after({ force: true, rebuild: true });
      relayer();
      markLibrary();
    }
    /* A template opens with the school's own name, logo and colours when a profile is saved: new work starts filled in. */
    /* def.profileWhen(spec): the profile belongs on these pages (a school calendar, not a family one). Without it, always. */
    function profileOn(s) { try { return !!(def && def.profile) && (typeof def.profileWhen !== 'function' || !!def.profileWhen(s || spec)); } catch (e) { return !!(def && def.profile); } }
    function withProfile(s) {
      if (!profileOn(s) || !profileHas()) return s;
      var p = profilePatch(def, s), keys = Object.keys(p);
      if (!keys.length) return s;
      s = clone(s);
      keys.forEach(function (k) { s[k] = p[k]; });
      return M.clean(def, s);
    }
    function useTemplate(tid, quiet) {
      var t = def.templates.filter(function (x) { return x.id === tid; })[0];
      if (!t) return false;
      var plain = M.templateSpec(def, tid), next = quiet ? plain : withProfile(plain), carried = false;
      /* def.carry(prev, next, { from, to }): what the person made themselves (their dates, their photos) moves to the new template */
      if (!quiet && spec && typeof def.carry === 'function') {
        try { var kept = def.carry(clone(spec), clone(next), { from: tpl, to: tid }); if (kept && typeof kept === 'object' && !same(kept, next)) { next = M.clean(def, kept); carried = true; } } catch (e) { /* the template as it is */ }
      }
      swap(next, tid);
      if (!quiet) say(t.name + ' opened' + (carried ? ' with your own changes kept' : next !== plain ? ' with your ' + profileNoun() + ' profile' : '') + '. Undo brings your pages back.');
      return true;
    }
    resetB.addEventListener('click', function () {
      var tid = tpl || ((def && def.templates[0]) || {}).id;
      if (!def || !tid) return;
      var next = M.templateSpec(def, tid);
      if (same(spec, next) && !extras.length) { say('These pages are already the template as it started.'); return; }
      swap(next, tid, []);
      say('Back to the template as it started. Undo brings your changes back.');
    });

    /* ---------- drawing the pages ---------- */
    function fitZoom(pp) {
      var room = stage.clientWidth - (narrow() ? 24 : 56);
      return clamp(room / (pp.w * PX), 0.1, 1.6);
    }
    function narrow() { return !!(global.matchMedia && global.matchMedia('(max-width: 979px)').matches); }
    function layout(keep) {
      var pp = paper0(), w = pp.w * PX, hgt = pp.h * PX, ratio = stage.scrollHeight > stage.clientHeight ? stage.scrollTop / stage.scrollHeight : 0;
      z = zoom === 'fit' ? fitZoom(pp) : zoom;
      z = Math.round(z * 1000) / 1000;
      [].forEach.call(pagesBox.children, function (sh) {
        if (sh.classList.contains('is-wait')) { sh.style.width = Math.round(w * z) + 'px'; sh.style.height = Math.round(hgt * z) + 'px'; return; }
        sh.style.width = (w * z) + 'px'; sh.style.height = (hgt * z) + 'px';
        var inn = sh.firstElementChild;
        if (inn) { inn.style.width = w + 'px'; inn.style.height = hgt + 'px'; inn.style.transform = 'scale(' + z + ')'; }
      });
      zoomOut.textContent = Math.round(z * 100) + '%';
      zFit.setAttribute('aria-pressed', String(zoom === 'fit'));
      zFull.setAttribute('aria-pressed', String(zoom === 1));
      zMinus.disabled = z <= ZOOMS[0] + 0.001; zPlus.disabled = z >= ZOOMS[ZOOMS.length - 1] - 0.001;
      if (keep) stage.scrollTop = ratio * stage.scrollHeight;
      pageNow();
      if (Els) Els.refresh();
    }
    function setZoom(v) {
      if (v === 'in' || v === 'out') {
        var i, next = null;
        if (v === 'in') { for (i = 0; i < ZOOMS.length; i++) if (ZOOMS[i] > z + 0.005) { next = ZOOMS[i]; break; } }
        else { for (i = ZOOMS.length - 1; i >= 0; i--) if (ZOOMS[i] < z - 0.005) { next = ZOOMS[i]; break; } }
        if (next == null) return;
        zoom = next;
      } else zoom = v === 'fit' ? 'fit' : clamp(Number(v) || 1, ZOOMS[0], ZOOMS[ZOOMS.length - 1]);
      layout(true);
    }
    bar.addEventListener('click', function (e) { var b = e.target.closest('[data-zoom]'); if (b) setZoom(b.getAttribute('data-zoom')); });
    var pageRaf = 0;
    function pageNow() {
      var sheets = pagesBox.querySelectorAll('.ms-sheet:not(.is-wait)'), n = sheets.length, cur = 1;
      if (n) {
        var r = stage.getBoundingClientRect(), mid = r.top + Math.min(r.height, global.innerHeight) * 0.4;
        for (var i = 0; i < n; i++) { if (sheets[i].getBoundingClientRect().bottom > mid) { cur = i + 1; break; } cur = i + 1; }
      }
      pageNo.textContent = n ? 'Page ' + cur + ' of ' + n : '';
      return cur;
    }
    stage.addEventListener('scroll', function () { if (!pageRaf) pageRaf = requestAnimationFrame(function () { pageRaf = 0; pageNow(); }); }, { passive: true });
    var ro = global.ResizeObserver ? new ResizeObserver(function () { if (dead) return; if (zoom === 'fit') layout(true); fitThumbs(); }) : null;
    if (ro) { ro.observe(stage); ro.observe(left); ro.observe(wizBox); }
    function onResize() { if (zoom === 'fit') layout(true); fitThumbs(); }
    if (!ro) global.addEventListener('resize', onResize);

    function schedule(fast) {
      clearTimeout(drawTimer);
      drawTimer = setTimeout(function () { drawTimer = 0; draw(fast); }, fast ? 30 : 150);
    }
    function draw(fast) {
      if (dead) return Promise.resolve();
      if (drawing) { again = { fast: !!fast }; return drawP; }
      drawing = true;
      stage.setAttribute('aria-busy', 'true');
      var s = spec;
      drawP = lock(function () { return M.render(id, s, { fast: !!fast }); }).then(function (r) {
        /* the elements a person added are drawn on top of each page before it is shown */
        if (!extras.length) return r;
        return needEls().then(function (E) { return tidy(E).prepare(extras); }).then(function () { return r; }, function () { return r; });
      }).then(show, function (e) {
        if (global.console) console.error(e);
        if (!last) waitSheet('These pages could not be drawn. Pick another template, or reload the page.', true);
        say('That could not be drawn. Undo takes you back.', { bad: true });
      }).then(function () {
        drawing = false;
        stage.removeAttribute('aria-busy');
        if (again && !dead) { var a = again; again = null; return draw(a.fast); }
        pumpThumbs();
        return null;
      });
      return drawP;
    }
    /* Waits for the pages on screen to be the pages of the current spec (every output starts here). */
    function flush() {
      if (drawTimer) { clearTimeout(drawTimer); drawTimer = 0; return draw(false).then(flush); }
      if (drawing) return drawP.then(flush);
      return layerP.then(function () { return last; });
    }
    function show(r) {
      if (dead) return;
      var top0 = stage.scrollTop, left0 = stage.scrollLeft, frag = doc.createDocumentFragment();
      /* a redraw that lands while a person types on the page must not lose their words: the edit moves to the new page */
      var carry = null;
      if (editing && !editing.node.closest('.mx')) { carry = { key: editing.node.getAttribute('data-ed'), text: edText(editing), raw: editing.raw }; endEdit(false); }
      last = r;
      if (Els) Els.layer(r.pages, tidy(Els) && extras);
      r.pages.forEach(function (pg, i) {
        var inn = h('div', { class: 'ms-sheet-in' }, [pg]);
        frag.appendChild(h('div', { class: 'ms-sheet', 'data-n': String(i + 1), role: 'group', 'aria-label': 'Page ' + (i + 1) + ' of ' + r.pages.length }, [inn]));
      });
      pagesBox.textContent = '';
      pagesBox.appendChild(frag);
      layout(false);
      stage.scrollTop = top0; stage.scrollLeft = left0;
      paperEl.textContent = r.paper.name + (r.paper.landscape ? ', sideways' : '') + ' · ' + trim(r.paper.w) + ' × ' + trim(r.paper.h) + ' mm';
      noteEl.hidden = !r.truncated;
      noteEl.textContent = r.truncated ? 'Showing the first ' + r.pages.length + ' pages. There is more than fits: shorten the content to see the rest.' : '';
      printStyle.textContent = '@page { size: ' + trim(r.paper.w) + 'mm ' + trim(r.paper.h) + 'mm; margin: 0; }';
      picsItem.querySelector('small').textContent = r.pages.length > 1 ? 'A zip of PNG pictures, one for each page' : 'A PNG picture of the page';
      pageNow();
      if (Els) Els.refresh();
      root.setAttribute('data-state', 'ready');
      if (carry && carry.key) {
        var again = [].filter.call(pagesBox.querySelectorAll('[data-ed]'), function (n) { return n.getAttribute('data-ed') === carry.key; })[0];
        if (again && editOn(again) && editing && editing.raw === carry.raw && carry.text !== carry.raw) {
          again.textContent = carry.text;
          try { var sel = global.getSelection(), rng = doc.createRange(); rng.selectNodeContents(again); rng.collapse(false); sel.removeAllRanges(); sel.addRange(rng); } catch (e) { /* the caret stays where it is */ }
        }
      }
      emit();
      if (!tipped && !opts.embed && pagesBox.querySelector('[data-ed]')) {
        tipped = true;
        if (!store('le-mini-tip-ed')) { store('le-mini-tip-ed', 1); say(narrow() ? 'Tip: tap any text on the page to change it.' : 'Tip: click any text on the page to change it.', { keep: true }); statusTimer = setTimeout(function () { say(''); }, 7000); }
      }
    }
    function trim(n) { return String(Math.round(n * 10) / 10); }

    /* ---------- library: templates and saved copies ---------- */
    var io = global.IntersectionObserver ? new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); thumbQ.push(e.target); } });
      pumpThumbs();
    }, { root: null, rootMargin: '160px' }) : null;
    function fitThumb(box) { var inn = box.firstElementChild, w = box.clientWidth; if (inn && box._w && w) inn.style.transform = 'scale(' + (w / box._w) + ')'; }
    function fitThumbs() { [].forEach.call(root.querySelectorAll('.ms-thumb.is-in'), fitThumb); }
    function placeThumb(box, t) {
      var inn = h('span', { class: 'ms-thumb-in' }, [box._copy ? copyPage(t.node, false) : t.node]);
      inn.style.width = t.w + 'px'; inn.style.height = t.h + 'px';
      box.textContent = ''; box.appendChild(inn); box._w = t.w;
      box.classList.add('is-in');
      fitThumb(box);
    }
    function wantThumb(box, key, s, ex, copy) {
      box._key = key; box._spec = s; box._extras = ex || null; box._copy = !!copy;
      if (thumbs[key]) { placeThumb(box, thumbs[key]); return; }
      if (io) io.observe(box); else { thumbQ.push(box); pumpThumbs(); }
    }
    function pumpThumbs() {
      if (thumbBusy || dead || !thumbQ.length) return;
      if (drawing || drawTimer) { clearTimeout(thumbWait); thumbWait = setTimeout(pumpThumbs, 260); return; }
      thumbBusy = true;
      idle(function () {
        var box = thumbQ.shift();
        if (dead || !box || !box.isConnected || drawing || drawTimer) { if (box && box.isConnected && !dead) thumbQ.unshift(box); thumbBusy = false; if (!dead) { clearTimeout(thumbWait); thumbWait = setTimeout(pumpThumbs, 200); } return; }
        if (thumbs[box._key]) { placeThumb(box, thumbs[box._key]); thumbBusy = false; pumpThumbs(); return; }
        lock(function () { return M.render(id, box._spec, { thumb: true }); }).then(function (r) {
          var pg = r.pages[0];
          if (!pg || dead) return;
          if (Els && box._extras && box._extras.length) { try { Els.layer([pg], Els.clean(box._extras)); } catch (e) { /* the thumbnail shows the page without them */ } }
          pg.setAttribute('aria-hidden', 'true');
          thumbs[box._key] = { node: pg, w: r.paper.w * PX, h: r.paper.h * PX };
          if (box.isConnected) placeThumb(box, thumbs[box._key]);
        }, noop).then(function () { thumbBusy = false; pumpThumbs(); });
      });
    }
    function card(o) {
      var pp = M.paper(o.spec), thumb = h('span', { class: 'ms-thumb', 'aria-hidden': 'true' });
      thumb.style.aspectRatio = pp.w + ' / ' + pp.h;
      var pick = h('button', { class: 'ms-pick', 'data-pick': o.key }, [h('b', { text: o.name }), o.note ? h('small', { text: o.note }) : null]);
      var li = h('li', { class: 'ms-card', 'data-card': o.key }, [thumb, pick]);
      wantThumb(thumb, o.key, o.spec, o.extras, o.copy);
      return li;
    }
    function buildLibrary() {
      var groups = [], by = {};
      def.templates.forEach(function (t) { var g = t.group || 'Templates'; if (!by[g]) { by[g] = []; groups.push(g); } by[g].push(t); });
      libBox.textContent = '';
      groups.forEach(function (g) {
        var ul = h('ul', { class: 'ms-lib', role: 'list' });
        by[g].forEach(function (t) { ul.appendChild(card({ key: 't:' + t.id, name: t.name, note: t.note, spec: M.templateSpec(def, t.id) })); });
        libBox.appendChild(h('section', { class: 'ms-lib-sec' }, [h('h2', { class: 'ms-h', text: g }), ul]));
      });
      libBox.appendChild(savedBox);
      drawSaved();
      markLibrary();
      fitThumbs();
    }
    function markLibrary() {
      [].forEach.call(libBox.querySelectorAll('.ms-card'), function (c) { var on = c.getAttribute('data-card') === 't:' + tpl; c.classList.toggle('is-on', on); var b = c.querySelector('.ms-pick'); if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    }
    var saveB = h('button', { class: 'btn ms-wide ms-save' }, [h('span', { class: 'ms-morph', text: 'Save a copy' })]);
    var savedList = h('ul', { class: 'ms-lib ms-saved', role: 'list' });
    var savedNote = h('p', { class: 'ms-empty' });
    var savedBox = h('section', { class: 'ms-lib-sec ms-lib-saved' }, [h('h2', { class: 'ms-h', text: 'Saved on this device' }), saveB, savedNote, savedList]);
    function keepSaved() { if (!store(SAVED, saved)) say('This browser could not save the copy. Its storage may be full.', { bad: true }); }
    function drawSaved(focusKey) {
      savedList.textContent = '';
      savedNote.hidden = saved.length > 0;
      savedNote.textContent = saved.length ? '' : 'Nothing saved yet. Save a copy to keep these pages and come back to them later.';
      saved.forEach(function (sv) {
        var key = 's:' + sv.id + ':' + sv.at, li = card({ key: key, name: sv.name, note: when(sv.at), spec: sv.spec, extras: sv.extras });
        li.classList.add('is-saved');
        var ren = h('button', { class: 'ms-mini', 'data-ren': sv.id, text: 'Rename' }), del = h('button', { class: 'ms-mini ms-mini-del', 'data-del': sv.id, text: 'Delete' });
        li.appendChild(h('div', { class: 'ms-card-acts' }, [ren, del]));
        savedList.appendChild(li);
      });
      fitThumbs();
      fitThumbs();
      if (focusKey) { var f = savedList.querySelector(focusKey) || saveB; f.focus(); }
    }
    function when(at) { try { return new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return ''; } }
    saveB.addEventListener('click', function () {
      if (!def) return;
      if (saved.length >= 30) { say('You can keep 30 copies. Delete one to save another.', { bad: true }); return; }
      var base = fileSafe(def.title ? def.title(spec) : info.name, info.name).slice(0, 60), name = base, n = 2;
      while (saved.some(function (x) { return x.name === name; })) name = base + ' ' + (n++);
      var sv = { id: Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), name: name, tpl: tpl, at: Date.now(), spec: clone(spec) };
      if (extras.length) sv.extras = clone(extras);
      saved.unshift(sv);
      keepSaved(); drawSaved();
      morph(saveB, 'Saved');
      say('Copy saved on this device as “' + name + '”.', { done: true });
    });
    savedList.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var rid = b.getAttribute('data-ren'), did = b.getAttribute('data-del'), i;
      if (rid) {
        var sv = saved.filter(function (x) { return x.id === rid; })[0], li = b.closest('.ms-card'), acts = li.querySelector('.ms-card-acts');
        if (!sv) return;
        var inp = h('input', { class: 'input ms-rename', type: 'text', maxlength: '60', 'aria-label': 'Name of this copy' });
        inp.value = sv.name;
        var ok = h('button', { class: 'ms-mini', text: 'Save name' }), no = h('button', { class: 'ms-mini', text: 'Cancel' });
        var done = function (keep) { if (keep) { var v = inp.value.replace(/\s+/g, ' ').trim().slice(0, 60); if (v) { sv.name = v; keepSaved(); } } drawSaved('[data-ren="' + sv.id + '"]'); };
        ok.addEventListener('click', function (ev) { ev.stopPropagation(); done(true); });
        no.addEventListener('click', function (ev) { ev.stopPropagation(); done(false); });
        inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); done(true); } else if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); done(false); } });
        acts.textContent = ''; acts.classList.add('is-edit');
        acts.appendChild(inp); acts.appendChild(ok); acts.appendChild(no);
        inp.focus(); inp.select();
        return;
      }
      if (did) {
        if (b.getAttribute('data-sure') !== '1') {
          b.setAttribute('data-sure', '1'); b.textContent = 'Yes, delete';
          clearTimeout(b._t); b._t = setTimeout(function () { if (b.isConnected) { b.removeAttribute('data-sure'); b.textContent = 'Delete'; } }, 3500);
          return;
        }
        for (i = 0; i < saved.length; i++) if (saved[i].id === did) { delete thumbs['s:' + saved[i].id + ':' + saved[i].at]; saved.splice(i, 1); break; }
        keepSaved(); drawSaved('.ms-pick');
        say('Copy deleted.');
      }
    });
    libBox.addEventListener('click', function (e) {
      /* a press that ends elsewhere on the card still picks it */
      var card = e.target.closest('.ms-card'), b = e.target.closest('.ms-pick') || (card && !e.target.closest('button, a, input, select, textarea') ? card.querySelector('.ms-pick') : null);
      if (!b || !def) return;
      var key = b.getAttribute('data-pick') || '';
      if (key.indexOf('t:') === 0) useTemplate(key.slice(2));
      else {
        var sid = key.split(':')[1], sv = saved.filter(function (x) { return x.id === sid; })[0];
        if (!sv) return;
        swap(M.clean(def, sv.spec), sv.tpl || tpl, Array.isArray(sv.extras) ? clone(sv.extras) : []);
        say('“' + sv.name + '” opened. Undo brings your pages back.');
      }
      offer.hidden = true;
      if (narrow()) { setTab('settings'); stage.scrollTop = 0; root.scrollIntoView({ block: 'start' }); }
    });

    /* ---------- settings, drawn from the app's controls ----------
       field(control, path, item, F, view) builds one control. F says where its value lives: F0 is the spec (the settings
       panel and the wizard's steps); form() makes one for any plain object (an element's own settings, the profile, the
       answers the AI step asks for). */
    function vis(c, item, F) { if (!c || typeof c.when !== 'function') return !!c; try { return item ? !!c.when(item, spec) : !!c.when(F && F !== F0 ? F.get() : spec); } catch (e) { return true; } }
    /* The shape of the control list. The panel is rebuilt only when this changes (a `when` flips, a row is added, a row is
       opened); otherwise the controls already on screen are just given their new values, so typing keeps its caret. */
    function signature() {
      fresh = {};
      function walk(list, path, item) {
        var out = '';
        (list || []).forEach(function (c) {
          if (!c || !c.id || !vis(c, item)) return;
          var p = path.concat(c.id);
          fresh[p.join('.')] = c;
          out += '|' + c.id + ':' + c.type + ':' + (c.label || '') + ':' + (item ? '' : c.group || '') + ':' + (c.help || '');
          if (c.options) out += JSON.stringify(c.options);
          if (c.samples) out += c.samples.join(',');
          if (c.type === 'number' || c.type === 'range') out += [c.min, c.max, c.step, c.unit].join(',');
          if (c.type === 'text' || c.type === 'lines') out += [c.rows, c.max, c.placeholder].join(',');
          if (c.type === 'rows') {
            var arr = getAt(spec, p), open = rowsOpen[p.join('.')] || [];
            arr = Array.isArray(arr) ? arr : [];
            out += '[' + arr.length + '/' + (c.max || '') + '/' + (c.addLabel || '');
            arr.forEach(function (it, i) { if (open[i]) out += '{' + i + walk(c.fields, p.concat(i), it) + '}'; });
            out += ']';
          }
        });
        return out;
      }
      return walk(M.controls(def, spec), [], null) + '|look:' + looksSig() + ':' + (spec && spec.look || '') + '|views:' + views.map(function (v) { return v.key; }).join(',');
    }
    var F0 = { main: true, get: function () { return spec; }, change: change, patch: patch, bind: function (b) { binds.push(b); }, ctl: function (key, c) { return fresh[key] || c; } };
    function typing(node) {
      var a = doc.activeElement;
      if (!a || !node.contains(a)) return false;
      if (a.tagName === 'TEXTAREA') return true;
      return a.tagName === 'INPUT' && /^(text|number|date|search|url|email|tel|)$/.test(a.type || '');
    }
    function syncList(list, obj, force) {
      list.forEach(function (b) {
        if (!force && !b.title && typing(b.node)) return;
        try { b.set(getAt(obj, b.path)); } catch (e) { /* a control that cannot show a value keeps its last one */ }
      });
    }
    function sync(force) {
      syncList(binds, spec, force);
      Object.keys(customs).forEach(function (k) { var c = customs[k]; if (c.handle && typeof c.handle.update === 'function') { try { c.handle.update(clone(spec)); } catch (e) { /* the app's own control */ } } });
    }
    function finalDraw() { schedule(false); }
    function label(c, fid, group) {
      return group ? h('span', { class: 'ms-label', id: fid + '-l', text: c.label }) : h('label', { class: 'ms-label', for: fid, text: c.label });
    }
    function helpOf(c) { return c.help ? h('p', { class: 'ms-help', text: c.help }) : null; }
    function radios(box, pickAt) {
      box.addEventListener('keydown', function (e) {
        var d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return;
        var all = [].slice.call(box.querySelectorAll('[role="radio"]')), i = all.indexOf(doc.activeElement); if (i < 0) return;
        e.preventDefault();
        var n = (i + d + all.length) % all.length;
        focusNext = all[n].getAttribute('data-k') || '';
        all[n].focus(); pickAt(n);
      });
    }
    function markRadios(box, v) {
      [].forEach.call(box.children, function (b) { var on = b._v === v; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; });
      if (!box.querySelector('[tabindex="0"]') && box.firstChild) box.firstChild.tabIndex = 0;
    }
    /* A menu button for a long list of choices: it shows the choice made, and opens pickMenu. */
    function menuButton(key, fid, title, list, onPick, font) {
      var cur = h('span', { class: 'ms-menub-cur' });
      var b = h('button', { class: 'ms-menub', id: fid, 'data-k': key, 'aria-haspopup': 'listbox' }, [cur, icon('chev')]);
      var grid = list.some(function (o) { return o[2] && (o[2].preview || o[2].swatch || o[2].icon); });
      b.addEventListener('click', function () {
        pickMenu(b, {
          host: root, title: title, grid: grid, value: b._v,
          options: list.map(function (o) { return { value: o[0], label: String(o[1]), note: o[2] && o[2].note, node: visualNode(o[2], M.root), font: font ? o[0] : null }; }),
          onOpen: function () { if (font) list.forEach(function (o) { M.font(String(o[0]), 400); }); else list.forEach(function (o) { if (o[2] && o[2].font) M.font(String(o[2].font), 400); }); },
          onPick: function (v) { focusNext = key; onPick(v); if (b.isConnected) b.focus({ preventScroll: true }); }
        });
      });
      b._set = function (v) {
        var o = list.filter(function (x) { return x[0] === v; })[0];
        b._v = v;
        cur.textContent = '';
        var node = o ? visualNode(o[2], M.root) : null;
        if (node) cur.appendChild(node);
        var t = h('span', { class: 'ms-menub-t', text: o ? String(o[1]) : String(v == null ? '' : v) });
        if (font && v) { t.style.fontFamily = '"' + String(v).replace(/["\\]/g, '') + '", var(--font)'; M.font(String(v), 400); }
        cur.appendChild(t);
      };
      return b;
    }
    var PALETTE = ['#16131C', '#3D4DB7', '#1D4ED8', '#0E7490', '#0F766E', '#15803D', '#B45309', '#C2410C', '#BE123C', '#9D174D', '#6D28D9'];
    function field(c, path, item, F, view) {
      F = F || F0;
      var key = path.join('.'), fid = 'ms' + uid + '-' + (++fseq), kids = [], inp, set = noop;
      var wrap = h('div', { class: 'ms-field ms-f-' + c.type, 'data-f': key });
      function val() { return getAt(F.get(), path); }
      function put(v, o) { return F.change(path, v, o); }
      function ctl() { return F.ctl ? F.ctl(key, c) : c; }
      var options = (c.options || []).map(function (o) { return Array.isArray(o) ? o : [o, o]; });

      if (c.type === 'text' || c.type === 'lines') {
        var multi = c.type === 'lines' || c.rows > 1;
        inp = multi ? h('textarea', { class: 'textarea ms-input', id: fid, 'data-k': key, rows: String(clamp(Number(c.rows) || (c.type === 'lines' ? 4 : 2), 2, 12)), placeholder: c.placeholder || null })
          : h('input', { class: 'input ms-input', type: c.input || 'text', id: fid, 'data-k': key, placeholder: c.placeholder || null, autocomplete: 'off', inputmode: c.inputmode || null });
        if (c.type === 'text' && c.max) inp.maxLength = c.max;
        if (c.type === 'lines') {
          inp.addEventListener('input', function () { put(inp.value.split('\n').slice(0, ctl().max || 400), { tag: key }); });
          set = function (v) { v = (Array.isArray(v) ? v : []).join('\n'); if (inp.value !== v) inp.value = v; };
        } else {
          inp.addEventListener('input', function () { put(inp.value, { tag: key }); });
          set = function (v) { v = v == null ? '' : String(v); if (inp.value !== v) inp.value = v; };
        }
        kids = [label(c, fid), helpOf(c), inp];
      } else if (c.type === 'number') {
        inp = h('input', { class: 'input ms-input ms-num', type: 'number', inputmode: 'decimal', id: fid, 'data-k': key, min: c.min, max: c.max, step: c.step || 1 });
        var bump = function (dir) {
          var cc = ctl(), st = Number(cc.step) || 1, v = (Number(val()) || 0) + dir * st;
          v = Math.round(v / st) * st; v = Number(v.toFixed(6));
          if (cc.min != null) v = Math.max(cc.min, v); if (cc.max != null) v = Math.min(cc.max, v);
          put(v, { tag: key }); inp.value = String(val());
        };
        var less = h('button', { class: 'ms-stepb', 'data-k': key + ':less', 'aria-label': c.label + ': less', title: 'Less', text: '−' });
        var more = h('button', { class: 'ms-stepb', 'data-k': key + ':more', 'aria-label': c.label + ': more', title: 'More', text: '+' });
        less.addEventListener('click', function () { bump(-1); });
        more.addEventListener('click', function () { bump(1); });
        inp.addEventListener('input', function () { var v = parseFloat(inp.value); if (isFinite(v)) put(v, { tag: key }); });
        inp.addEventListener('change', function () { inp.value = String(val()); });
        set = function (v) { v = String(v == null ? '' : v); if (inp.value !== v) inp.value = v; };
        kids = [label(c, fid), helpOf(c), h('div', { class: 'ms-stepper' }, [less, inp, more])];
      } else if (c.type === 'range') {
        var out = h('output', { class: 'ms-out', for: fid });
        inp = h('input', { type: 'range', id: fid, 'data-k': key, min: c.min, max: c.max, step: c.step || 1 });
        var fmt = function (v) { var u = ctl().unit; return String(v) + (u ? (u === '%' || u === '°' ? u : ' ' + u) : ''); };
        inp.addEventListener('input', function () { out.textContent = fmt(+inp.value); put(+inp.value, { tag: key, fast: true }); });
        inp.addEventListener('change', function () { if (F.done) F.done(); else finalDraw(); });
        set = function (v) { if (doc.activeElement !== inp || +inp.value !== v) inp.value = String(v); out.textContent = fmt(v); inp.setAttribute('aria-valuetext', fmt(v)); };
        kids = [h('div', { class: 'ms-label-row' }, [label(c, fid), out]), helpOf(c), inp];
      } else if (c.type === 'select') {
        var visual = options.some(function (o) { return o[2] && typeof o[2] === 'object' && visualNode(o[2], M.root); });
        if (!visual && options.length <= 4) {
          var len = 0; options.forEach(function (o) { len += String(o[1]).length; });
          var seg = h('div', { class: 'ms-seg' + (len > 30 || (options.length > 2 && len > 22) ? ' is-wrap' : ''), role: 'radiogroup', 'aria-labelledby': fid + '-l' });
          options.forEach(function (o, i) {
            var b = h('button', { role: 'radio', 'aria-checked': 'false', 'data-k': key + ':' + i, text: String(o[1]) });
            b._v = o[0];
            b.addEventListener('click', function () { focusNext = key + ':' + i; put(o[0]); });
            seg.appendChild(b);
          });
          radios(seg, function (n) { put(options[n][0]); });
          set = function (v) { markRadios(seg, v); };
          kids = [label(c, fid, true), helpOf(c), seg];
        } else if (visual && options.length <= 9) {
          /* choices with pictures, swatches or sample text: a grid of tiles */
          var tiles = h('div', { class: 'ms-tiles' + (options.some(function (o) { return o[2] && o[2].preview; }) ? ' is-pics' : '') + (options.length === 2 || options.length === 4 ? ' is-two' : ''), role: 'radiogroup', 'aria-labelledby': fid + '-l' });
          options.forEach(function (o, i) {
            var b = h('button', { class: 'ms-tile', role: 'radio', 'aria-checked': 'false', 'data-k': key + ':' + i }, [visualNode(o[2], M.root), h('span', { class: 'ms-tile-l', text: String(o[1]) })]);
            b._v = o[0];
            if (o[2] && o[2].font) M.font(String(o[2].font), 400);
            b.addEventListener('click', function () { focusNext = key + ':' + i; put(o[0]); });
            tiles.appendChild(b);
          });
          radios(tiles, function (n) { put(options[n][0]); });
          set = function (v) { markRadios(tiles, v); };
          kids = [label(c, fid, true), helpOf(c), tiles];
        } else {
          inp = menuButton(key, fid, c.label, options, function (v) { put(v); });
          set = function (v) { inp._set(v); };
          kids = [label(c, fid), helpOf(c), inp];
        }
      } else if (c.type === 'toggle') {
        inp = h('button', { class: 'ms-toggle', role: 'switch', 'aria-checked': 'false', 'data-k': key }, [h('span', { class: 'ms-knob', 'aria-hidden': 'true' }), h('span', { text: c.label })]);
        inp.addEventListener('click', function () { focusNext = key; put(!val()); });
        set = function (v) { inp.setAttribute('aria-checked', String(!!v)); };
        kids = [inp, helpOf(c)];
      } else if (c.type === 'color') {
        var hex = h('span', { class: 'ms-hex' }), sw = h('div', { class: 'ms-swatches', role: 'group', 'aria-label': 'Suggested colours' });
        inp = h('input', { type: 'color', id: fid, 'data-k': key, class: 'ms-color-in' });
        inp.addEventListener('input', function () { hex.textContent = inp.value.toUpperCase(); put(inp.value.toUpperCase(), { tag: key, fast: true }); });
        inp.addEventListener('change', function () { if (F.done) F.done(); else finalDraw(); });
        var cols = [], prof = profileGet();
        (c.options && c.options.length ? c.options : PALETTE).forEach(function (o) { var col = M.hex(o); if (col && cols.indexOf(col) < 0) cols.push(col); });
        [prof.accent, prof.second].forEach(function (o) { var col = M.hex(o); if (col && cols.indexOf(col) < 0) cols.unshift(col); });
        cols.slice(0, 14).forEach(function (col, i) {
          var b = h('button', { class: 'ms-sw', 'data-k': key + ':' + i, 'data-v': col, 'aria-label': 'Colour ' + col, title: col, 'aria-pressed': 'false' });
          b.style.backgroundColor = col;
          b.addEventListener('click', function () { focusNext = key + ':' + i; put(col); if (F.done) F.done(); });
          sw.appendChild(b);
        });
        set = function (v) { v = M.hex(v) || '#000000'; inp.value = v.toLowerCase(); hex.textContent = v; [].forEach.call(sw.children, function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-v') === v)); }); };
        kids = [label(c, fid), helpOf(c), h('div', { class: 'ms-color' }, [inp, hex]), sw.children.length ? sw : null];
      } else if (c.type === 'font') {
        if (options.length > 8) {
          inp = menuButton(key, fid, c.label, options, function (v) { put(v); }, true);
          set = function (v) { inp._set(v); };
          kids = [label(c, fid), helpOf(c), inp];
        } else {
          var fonts = h('div', { class: 'ms-fonts', role: 'radiogroup', 'aria-labelledby': fid + '-l' });
          options.forEach(function (o, i) {
            var fam = String(o[0]), b = h('button', { role: 'radio', 'aria-checked': 'false', 'data-k': key + ':' + i, 'data-v': fam, text: String(o[1]) });
            b._v = fam;
            b.style.fontFamily = '"' + fam.replace(/"/g, '') + '", var(--font)';
            M.font(fam, 400);
            b.addEventListener('click', function () { focusNext = key + ':' + i; put(fam); });
            fonts.appendChild(b);
          });
          radios(fonts, function (n) { put(fonts.children[n].getAttribute('data-v')); });
          set = function (v) { markRadios(fonts, v); };
          kids = [label(c, fid, true), helpOf(c), fonts];
        }
      } else if (c.type === 'image') {
        var pic = h('img', { class: 'ms-img-pic', alt: '', 'data-noskel': true }), state = h('span', { class: 'ms-img-state' });
        var pickB = h('button', { class: 'btn ms-btn', 'data-k': key + ':choose', text: 'Choose a picture' });
        var upB = h('button', { class: 'btn ms-btn', 'data-k': key + ':upload', text: 'Upload' });
        var dropB = h('button', { class: 'btn ms-btn', 'data-k': key + ':remove', text: 'Remove' });
        var file = h('input', { type: 'file', accept: 'image/*', hidden: true, tabindex: '-1', 'aria-hidden': 'true' });
        var stiles = h('div', { class: 'ms-img-tiles', role: 'group', 'aria-label': 'Sample photos' });
        pickB.addEventListener('click', function () {
          pickImage({ title: c.label, samples: ctl().samples, tabs: ctl().tabs, needKey: true, shared: !!F.shared }).then(function (r) {
            if (!r || !r.key) return;
            focusNext = key + ':choose';
            put(r.key);
            if (F.done) F.done();
          });
        });
        upB.addEventListener('click', function () { file.click(); });
        file.addEventListener('change', function () {
          var f = file.files && file.files[0]; file.value = '';
          if (!f) return;
          state.textContent = 'Reading the photo';
          shrinkPhoto(f).then(function (blob) {
            focusNext = key + ':choose';
            put(keepBlob(blob, null, F.shared));
            if (F.done) F.done();
          }, function (e) { set(val()); say((e && e.message) || 'That did not work. Try again.', { bad: true }); });
        });
        dropB.addEventListener('click', function () { focusNext = key + ':choose'; put(''); if (F.done) F.done(); });
        (c.samples || []).forEach(function (name, i) {
          if (!/^[a-z0-9-]{1,40}$/.test(name)) return;
          var b = h('button', { class: 'ms-img-tile', 'data-k': key + ':s' + i, 'data-v': 'sample:' + name, 'aria-label': 'Sample photo ' + (i + 1), title: 'Sample photo ' + (i + 1), 'aria-pressed': 'false' }, [h('img', { src: M.root + 'assets/photos/collage/' + name + '.jpg', alt: '', loading: 'lazy', decoding: 'async' })]);
          b.addEventListener('click', function () { put('sample:' + name); if (F.done) F.done(); });
          stiles.appendChild(b);
        });
        set = function (v) {
          var url = v ? M.images.url(v) : null;
          if (url) pic.src = url; else pic.removeAttribute('src');
          pic.hidden = !url; dropB.hidden = !v;
          state.textContent = !v ? 'No picture yet' : /^sample:/.test(v) ? 'A sample photo' : url ? 'Your picture, kept on this device' : 'This picture is not on this device. Choose it again.';
          [].forEach.call(stiles.children, function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-v') === v)); });
        };
        kids = [label(c, fid, true), helpOf(c), h('div', { class: 'ms-img-cur' }, [pic, state]), h('div', { class: 'ms-img-acts', role: 'group', 'aria-labelledby': fid + '-l' }, [pickB, upB, dropB, file]), stiles.children.length ? stiles : null];
      } else if (c.type === 'date') {
        inp = h('input', { class: 'input ms-input', type: 'date', id: fid, 'data-k': key });
        inp.addEventListener('input', function () { if (inp.value === '' || M.date(inp.value)) put(inp.value, { tag: key }); });
        set = function (v) { v = v || ''; if (inp.value !== v) inp.value = v; };
        kids = [label(c, fid), helpOf(c), inp];
      } else if (c.type === 'seed') {
        inp = h('button', { class: 'btn ms-wide', 'data-k': key, text: c.label });
        inp.addEventListener('click', function () { focusNext = key; put(1 + Math.floor(Math.random() * 999999)); });
        kids = [inp, helpOf(c)];
      } else if (c.type === 'action') {
        inp = h('button', { class: 'btn ms-wide', 'data-k': key, text: c.label });
        inp.addEventListener('click', function () {
          var cc = ctl(), p = null;
          try { p = typeof cc.run === 'function' ? cc.run(clone(F.get())) : null; } catch (e) { if (global.console) console.error(e); }
          focusNext = key;
          if (p && typeof p === 'object' && F.patch) F.patch(p);
        });
        kids = [inp, helpOf(c)];
      } else if (c.type === 'rows' && F === F0) {
        kids = [label(c, fid, true), helpOf(c), rowsOf(c, path, fid)];
      } else if (c.type === 'custom' && !item && F === F0) {
        var ck = (view || '') + c.id, had = customs[ck], host = had ? had.host : h('div', { class: 'ms-custom' });
        if (!had) {
          had = customs[ck] = { host: host, handle: null };
          try {
            had.handle = c.mount(host, {
              spec: function () { return clone(spec); },
              set: function (p, final) { patch(p, { tag: 'custom:' + c.id, fast: final === false }); if (final !== false) finalDraw(); }
            }) || null;
          } catch (e) { if (global.console) console.error(e); }
        }
        had.live = true;
        kids = [c.label ? h('span', { class: 'ms-label', text: c.label }) : null, helpOf(c), host];
      } else return null;
      kids.forEach(function (k) { if (k) wrap.appendChild(k); });
      if (set !== noop) F.bind({ key: key, path: path, node: wrap, set: set });
      return wrap;
    }
    /* form(host, controls, obj, onChange) → { sync(), build() }: the same controls for any plain object. `controls` may be
       a function of the object. onChange(obj, key, final) runs after every change; `final` is false while a slider or a
       colour is still moving. */
    function form(host, controls, obj, onChange, o) {
      o = o || {};
      var list = [], sig = '';
      function ctrls() { var c = typeof controls === 'function' ? controls(obj) : controls; return (c || []).filter(function (x) { return x && x.id && vis(x, null, F); }); }
      function sigOf(cs) { return cs.map(function (c) { return c.id + ':' + c.type + ':' + (c.label || '') + (c.options ? JSON.stringify(c.options) : ''); }).join('|'); }
      var F = {
        shared: !!o.shared,
        get: function () { return obj; },
        bind: function (b) { list.push(b); },
        change: function (path, v, co) {
          if (same(getAt(obj, path), v)) return false;
          setAt(obj, path, v);
          var cs = ctrls();
          if (sigOf(cs) !== sig) build(); else syncList(list, obj, false);
          if (onChange) onChange(obj, path[0], !(co && co.fast));
          return true;
        },
        patch: function (p) { Object.keys(p || {}).forEach(function (k) { obj[k] = p[k]; }); build(); if (onChange) onChange(obj, '', true); },
        done: function () { if (onChange) onChange(obj, '', true); }
      };
      function build() {
        var act = doc.activeElement, k = focusNext || (act && host.contains(act) ? act.getAttribute('data-k') : '');
        focusNext = '';
        var cs = ctrls(), frag = doc.createDocumentFragment();
        sig = sigOf(cs); list = [];
        cs.forEach(function (c) { var n = field(c, [c.id], null, F); if (n) frag.appendChild(n); });
        host.textContent = '';
        host.appendChild(frag);
        syncList(list, obj, true);
        if (k) { var t = null; [].some.call(host.querySelectorAll('[data-k]'), function (n) { if (n.getAttribute('data-k') === k) { t = n; return true; } return false; }); if (t && !t.disabled) t.focus({ preventScroll: true }); }
      }
      build();
      return { build: build, sync: function () { syncList(list, obj, true); }, set: function (next) { obj = next; build(); } };
    }
    function rowTitle(c, it, i) {
      var t = '';
      try { t = typeof c.itemLabel === 'function' ? c.itemLabel(it, i) : ''; } catch (e) { t = ''; }
      return String(t || (c.label || 'Row') + ' ' + (i + 1)).slice(0, 120);
    }
    function rowsOf(c, path, fid) {
      var pk = path.join('.'), list = getAt(spec, path), open = rowsOpen[pk] || (rowsOpen[pk] = []);
      list = Array.isArray(list) ? list : [];
      open.length = list.length;
      var full = c.max != null && list.length >= c.max;
      var box = h('div', { class: 'ms-rows', role: 'group', 'aria-labelledby': fid + '-l' });
      function op(fn, focus) {
        var next = clone(spec), arr = getAt(next, path);
        if (!Array.isArray(arr)) return;
        fn(arr, open);
        focusNext = focus;
        commit(next, { rebuild: true });
      }
      list.forEach(function (it, i) {
        var rk = pk + '.' + i, on = !!open[i], title = h('span', { class: 'ms-row-t' });
        var head = h('button', { class: 'ms-row-h', 'aria-expanded': String(on), 'data-k': rk + ':head' }, [icon('chev'), title]);
        var row = h('div', { class: 'ms-row' + (on ? ' is-open' : ''), 'data-row': rk }, [head]);
        head.addEventListener('click', function () { open[i] = !open[i]; focusNext = rk + ':head'; buildSettings(); });
        binds.push({ key: rk, path: path.concat(i), node: head, set: function (v) { title.textContent = rowTitle(F0.ctl(pk, c), v || {}, i); }, title: true });
        if (on) {
          var body = h('div', { class: 'ms-row-b' });
          (c.fields || []).forEach(function (f) { if (!f || f.type === 'custom' || !vis(f, it)) return; var n = field(f, path.concat(i, f.id), it); if (n) body.appendChild(n); });
          var act = function (text, k, off, fn) { var b = h('button', { class: 'ms-mini', 'data-k': rk + ':' + k, disabled: !!off, text: text }); b.addEventListener('click', fn); return b; };
          body.appendChild(h('div', { class: 'ms-row-acts', role: 'group', 'aria-label': 'This row' }, [
            act('Move up', 'up', i === 0, function () { op(function (arr, o) { arr.splice(i - 1, 0, arr.splice(i, 1)[0]); o.splice(i - 1, 0, o.splice(i, 1)[0]); }, pk + '.' + (i - 1) + ':up'); }),
            act('Move down', 'down', i === list.length - 1, function () { op(function (arr, o) { arr.splice(i + 1, 0, arr.splice(i, 1)[0]); o.splice(i + 1, 0, o.splice(i, 1)[0]); }, pk + '.' + (i + 1) + ':down'); }),
            act('Duplicate', 'dup', full, function () { op(function (arr, o) { arr.splice(i + 1, 0, clone(arr[i])); o.splice(i + 1, 0, true); }, pk + '.' + (i + 1) + ':head'); }),
            act('Remove', 'del', false, function () { op(function (arr, o) { arr.splice(i, 1); o.splice(i, 1); }, list.length > 1 ? pk + '.' + Math.min(i, list.length - 2) + ':head' : pk + ':add'); })
          ]));
          row.appendChild(body);
        }
        box.appendChild(row);
      });
      var add = h('button', { class: 'btn ms-wide ms-add', 'data-k': pk + ':add', disabled: full, text: c.addLabel || 'Add a row' });
      add.addEventListener('click', function () { op(function (arr, o) { arr.push(clone(F0.ctl(pk, c).blank || {})); o[arr.length - 1] = true; }, pk + '.' + list.length + ':first'); });
      box.appendChild(add);
      if (full) box.appendChild(h('p', { class: 'ms-help', text: 'That is the most this list can hold (' + c.max + ').' }));
      return box;
    }
    /* ---------- design styles (LE.mini.STYLES): shown when the core has them and the app opted in ---------- */
    function looks() {
      var all = M.STYLES, allow = def && def.styles;
      if (!Array.isArray(all) || !all.length || !allow || !spec || typeof spec.look !== 'string') return [];
      return all.filter(function (s) { return s && s.id && (allow === true || (Array.isArray(allow) && allow.indexOf(s.id) >= 0)); });
    }
    function looksSig() { return looks().map(function (s) { return s.id; }).join(','); }
    function setLook(idv) {
      var st = looks().filter(function (s) { return s.id === idv; })[0], p = { look: st ? st.id : '' };
      if (st && st.palette && M.hex(st.palette.accent) && Object.prototype.hasOwnProperty.call(spec, 'accent')) p.accent = M.hex(st.palette.accent);
      if (typeof def.onLook === 'function') { try { var more = def.onLook(clone(spec), st || null); if (more && typeof more === 'object') Object.keys(more).forEach(function (k) { p[k] = more[k]; }); } catch (e) { if (global.console) console.error(e); } }
      focusNext = 'look:' + (st ? st.id : '');
      patch(p);
      say(st ? st.name + ' style' + (st.ink === 'colour' ? '. It uses more ink.' : '.') : 'Back to this template’s own design.');
    }
    function lookPicker() {
      var list = looks();
      if (!list.length) return null;
      var box = h('div', { class: 'ms-looks', role: 'radiogroup', 'aria-label': 'Design style' });
      [{ id: '', name: 'Original', note: 'The template as it is' }].concat(list).forEach(function (s) {
        var pic = s.preview ? h('img', { src: /^(https?:|data:|\/|\.)/.test(s.preview) ? s.preview : M.root + s.preview, alt: '', loading: 'lazy', decoding: 'async' }) : h('span', { class: 'ms-look-own', text: 'Aa' });
        var b = h('button', { class: 'ms-look', role: 'radio', 'aria-checked': String((spec.look || '') === s.id), 'data-k': 'look:' + s.id, tabindex: (spec.look || '') === s.id ? '0' : '-1' }, [h('span', { class: 'ms-look-pic' }, [pic]), h('b', { text: s.name }), s.ink === 'colour' ? h('small', { text: 'Uses more ink' }) : (s.note ? h('small', { text: s.note }) : null)]);
        b._v = s.id;
        b.addEventListener('click', function () { setLook(s.id); });
        box.appendChild(b);
      });
      radios(box, function (n) { setLook(box.children[n]._v); });
      return box;
    }
    function viewHas(v, c) { return v.ids ? v.ids.indexOf(c.id) >= 0 : (c.group || 'Settings') === v.group; }
    function buildSettings(sig) {
      var act = doc.activeElement, home = null;
      [setBox].concat(views.map(function (v) { return v.host; })).forEach(function (hst) { if (act && hst.contains(act)) home = hst; });
      var keepK = focusNext || (home ? act.getAttribute('data-k') : ''), a = null, b = null, top0 = right.scrollTop;
      if (!focusNext && home && act.selectionStart != null) { try { a = act.selectionStart; b = act.selectionEnd; } catch (e) { a = null; } }
      focusNext = '';
      lastSig = sig || signature();
      binds = []; fseq = 0;
      Object.keys(customs).forEach(function (k) { customs[k].live = false; });
      var groups = [], by = {}, all = M.controls(def, spec).filter(function (c) { return c && c.id && vis(c, null); });
      all.forEach(function (c) {
        var node = field(c, [c.id], null, F0, '');
        if (!node) return;
        var g = c.group || 'Settings';
        if (!by[g]) { by[g] = []; groups.push(g); }
        by[g].push(node);
      });
      var lp = lookPicker();
      if (lp) { by['Design style'] = [lp]; groups.splice(Math.min(1, groups.length), 0, 'Design style'); }
      var frag = doc.createDocumentFragment();
      groups.forEach(function (g, i) {
        if (folds[g] == null) folds[g] = i === 0;
        var bid = 'ms' + uid + '-g' + i, body = h('div', { class: 'ms-fold-b', id: bid }, by[g]);
        var head = h('button', { class: 'ms-fold-h', 'aria-expanded': String(!!folds[g]), 'aria-controls': bid, 'data-k': 'fold:' + g }, [h('span', { text: g }), icon('chev')]);
        body.hidden = !folds[g];
        head.addEventListener('click', function () { folds[g] = !folds[g]; head.setAttribute('aria-expanded', String(folds[g])); body.hidden = !folds[g]; sec.classList.toggle('is-open', folds[g]); });
        var sec = h('section', { class: 'ms-fold' + (folds[g] ? ' is-open' : '') }, [h('h2', { class: 'ms-fold-t' }, [head]), body]);
        frag.appendChild(sec);
      });
      setBox.textContent = '';
      setBox.appendChild(frag);
      /* the wizard's steps show some of the same controls in their own place */
      views.forEach(function (v) {
        var vf = doc.createDocumentFragment(), list = v.ids ? v.ids.map(function (i) { return all.filter(function (c) { return c.id === i; })[0]; }) : all.filter(function (c) { return viewHas(v, c); });
        if (v.look) { var vl = lookPicker(); if (vl) vf.appendChild(vl); }
        list.forEach(function (c) { if (!c) return; var n = field(c, [c.id], null, F0, v.key + ':'); if (n) vf.appendChild(n); });
        v.host.textContent = '';
        v.host.appendChild(vf);
      });
      Object.keys(customs).forEach(function (k) { var c = customs[k]; if (c.live) return; if (c.handle && typeof c.handle.destroy === 'function') { try { c.handle.destroy(); } catch (e) { /* the app's own control */ } } delete customs[k]; });
      sync(true);
      right.scrollTop = top0;
      if (keepK) {
        var t = null, scope = home && home.isConnected ? home : setBox;
        if (/:first$/.test(keepK)) { var row = scope.querySelector('[data-row="' + keepK.replace(/:first$/, '') + '"]'); t = row && (row.querySelector('.ms-row-b input, .ms-row-b textarea, .ms-row-b select') || row.querySelector('.ms-row-h')); if (row && row.scrollIntoView) row.scrollIntoView({ block: 'nearest' }); }
        else { [].some.call(scope.querySelectorAll('[data-k]'), function (n) { if (n.getAttribute('data-k') === keepK) { t = n; return true; } return false; }); }
        if (t && t.disabled) { var r2 = t.closest('.ms-row'); t = r2 ? r2.querySelector('.ms-row-h') : null; }
        if (t) { t.focus({ preventScroll: !/:first$/.test(keepK) }); if (a != null && t.setSelectionRange) { try { t.setSelectionRange(a, b); } catch (e) { /* not a text box */ } } }
      }
    }

    /* ---------- phone tabs ---------- */
    function setTab(t) {
      root.setAttribute('data-tab', t);
      [].forEach.call(tabs.querySelectorAll('[data-tab]'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-tab') === t)); });
      if (t === 'library') { fitThumbs(); pumpThumbs(); }
    }
    tabs.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-tab]'), g = e.target.closest('button[data-go]');
      if (b) { root.classList.remove('is-full'); fullB.setAttribute('aria-pressed', 'false'); fullB.textContent = 'Full page'; setTab(b.getAttribute('data-tab')); layout(true); }
      else if (g) {
        var go = g.getAttribute('data-go');
        if (go === 'wizard') openWizard();
        else if (go === 'add') openMenu(addElB, addMenu, addMenu.hidden);
        else openMenu(moreB, moreMenu, moreMenu.hidden);
      }
    });

    /* ---------- outputs ---------- */
    function title() { var t = ''; try { t = def.title ? def.title(spec) : ''; } catch (e) { t = ''; } return fileSafe(t, info.name); }
    function busy(on) {
      if (on) { endEdit(true); if (Els) Els.select(''); }
      working = on;
      root.classList.toggle('is-working', on);
      [].forEach.call(dlMenu.querySelectorAll('.ms-item'), function (b) { b.disabled = on; });
      if (addB) addB.disabled = on;
    }
    function run(job, done) {
      if (working || !def) return Promise.resolve(false);
      busy(true);
      return flush().then(job).then(function (v) { busy(false); if (done) say(done, { done: true }); return v; }, function (e) {
        busy(false);
        if (global.console) console.error(e);
        say(e && e.message && e.message.length < 140 ? e.message : 'That did not work. Try again.', { bad: true });
        return false;
      });
    }
    function eachPage(fn) {
      var pages = last.pages, job = rasterJob(pages), p = Promise.resolve();
      pages.forEach(function (pg, i) {
        p = p.then(function () { say('Preparing page ' + (i + 1) + ' of ' + pages.length, { keep: true }); return delay(0); })
          .then(function () { return raster(pg, last.paper, DPI / 96, job, M.root); })
          .then(function (cv) { return fn(cv, i, pg); });
      });
      return p;
    }
    function makePdf() {
      return need(M.root + 'assets/vendor/pdf-lib.min.js', function () { return !!global.PDFLib; }).then(function () { return global.PDFLib.PDFDocument.create(); }).then(function (pdf) {
        var pp = last.paper, w = pp.w * 72 / 25.4, hgt = pp.h * 72 / 25.4;
        pdf.setTitle(title()); pdf.setCreator('JustEdit'); pdf.setProducer('JustEdit');
        return eachPage(function (cv) {
          return canvasBlob(cv, 'image/jpeg', 0.94).then(function (b) { return b.arrayBuffer(); }).then(function (buf) { return pdf.embedJpg(buf); })
            .then(function (im) { pdf.addPage([w, hgt]).drawImage(im, { x: 0, y: 0, width: w, height: hgt }); });
        }).then(function () { say('Putting the PDF together', { keep: true }); return pdf.save(); });
      }).then(function (bytes) { return new Blob([bytes], { type: 'application/pdf' }); });
    }
    function makePictures() {
      var out = [], n = last.pages.length, base = title();
      return eachPage(function (cv, i) {
        return canvasBlob(cv, 'image/png').then(function (b) { out.push({ name: n > 1 ? base + ' page ' + (i < 9 && n > 9 ? '0' : '') + (i + 1) + '.png' : base + '.png', blob: b }); });
      }).then(function () { return out; });
    }
    function printBox(on) {
      var old = doc.getElementById('ms-printbox');
      if (old) old.remove();
      if (!on || !last) return null;
      var box = h('div', { id: 'ms-printbox', class: 'ms-printbox', 'aria-hidden': 'true' });
      last.pages.forEach(function (pg) { box.appendChild(copyPage(pg, false)); });
      doc.body.appendChild(box);
      return box;
    }
    function onBeforePrint() { if (!dead && root.isConnected && last) { endEdit(true); printBox(true); } }
    function onAfterPrint() { printBox(false); }
    global.addEventListener('beforeprint', onBeforePrint);
    global.addEventListener('afterprint', onAfterPrint);
    function doPrint() {
      return run(function () {
        var box = printBox(true), imgs = [].slice.call(box.querySelectorAll('img'));
        return Promise.race([Promise.all(imgs.map(function (im) { return im.complete ? null : (im.decode ? im.decode().catch(noop) : null); })), delay(2500)]).then(function () {
          say('The print window is open. Choose your printer, or “Save as PDF”.', { keep: true });
          return delay(30);
        }).then(function () { global.print(); return true; });
      }).then(function (ok) { if (ok) say(''); return ok; });
    }
    function doPdf() { return run(function () { return makePdf().then(function (blob) { download(blob, title() + '.pdf'); return blob; }); }, 'Saved to Downloads'); }
    function doPictures() {
      return run(function () {
        return makePictures().then(function (list) {
          if (list.length === 1) { download(list[0].blob, list[0].name); return list; }
          return need(M.root + 'assets/vendor/jszip.min.js', function () { return !!global.JSZip; }).then(function () {
            say('Packing the pictures', { keep: true });
            var zip = new global.JSZip();
            list.forEach(function (f) { zip.file(f.name, f.blob, { compression: 'STORE' }); });
            return zip.generateAsync({ type: 'blob' });
          }).then(function (blob) { download(blob, title() + '.zip'); return list; });
        });
      }, 'Saved to Downloads');
    }
    function fileData() { var d = { kind: 'lemini', app: id, v: 1, spec: clone(spec) }; if (extras.length) d.extras = clone(extras); return d; }
    function doSaveFile() {
      if (!def) return;
      download(new Blob([JSON.stringify(fileData(), null, 1)], { type: 'application/json' }), title() + '.json');
      say('Saved to Downloads. Photos are not in the file.', { done: true });
    }
    function openData(data) {
      if (!data || typeof data !== 'object' || data.kind !== 'lemini' || !data.spec || typeof data.spec !== 'object') throw new Error('That is not a JustEdit settings file.');
      if (data.app !== id) { var other = M.app(String(data.app || '')); throw new Error(other ? 'That file is for the ' + other.name + '. Open it there.' : 'That file is for another maker.'); }
      var next = M.clean(def, data.spec);
      if (Array.isArray(data.extras) && data.extras.length) {
        /* elements come in through the same cleaning as everything else, once their part has loaded */
        needEls().then(function (E) { swap(next, tpl, E.clean(data.extras)); say('Settings opened. Undo brings your pages back.', { done: true }); }, function () { swap(next, tpl, []); });
        return true;
      }
      swap(next, tpl, []);
      say('Settings opened. Undo brings your pages back.', { done: true });
      return true;
    }
    fileIn.addEventListener('change', function () {
      var f = fileIn.files && fileIn.files[0]; fileIn.value = '';
      if (!f || !def) return;
      if (f.size > 4e6) { say('That file is too big to be a settings file.', { bad: true }); return; }
      f.text().then(function (t) { openData(JSON.parse(t)); }).catch(function (e) { say(e && /maker|settings file/.test((e && e.message) || '') ? e.message : 'That file could not be read. Pick a settings file saved from here.', { bad: true }); });
    });
    /* The PDF Studio reads one record on arrival (the same hand-off the convert tools use): IndexedDB "localeditor" / "kv" /
       "handoff", then pdf-studio/?from=convert. No engine file is loaded here for it. */
    function toPdfStudio() {
      return run(function () {
        return makePdf().then(function (blob) {
          var kv = global.LE && global.LE.safe && global.LE.safe.kv;
          if (kv) return kv.set('handoff', { blob: blob, meta: { name: title() + '.pdf' }, at: Date.now() }).catch(function () { throw new Error('The pages could not be passed on. Download the PDF and open it in the PDF Studio.'); });
          return new Promise(function (res, rej) {
            if (!global.indexedDB) { rej(new Error('This browser cannot pass the pages on. Download the PDF and open it in the PDF Studio.')); return; }
            var req = indexedDB.open('localeditor', 1);
            req.onupgradeneeded = function () { if (!req.result.objectStoreNames.contains('kv')) req.result.createObjectStore('kv'); };
            req.onerror = function () { rej(new Error('The pages could not be passed on. Download the PDF and open it in the PDF Studio.')); };
            req.onsuccess = function () {
              try {
                var db = req.result, t = db.transaction('kv', 'readwrite');
                t.objectStore('kv').put({ blob: blob, meta: { name: title() + '.pdf' }, at: Date.now() }, 'handoff');
                t.oncomplete = function () { db.close(); res(true); };
                t.onerror = function () { rej(new Error('The pages could not be passed on. Download the PDF and open it in the PDF Studio.')); };
              } catch (e) { rej(new Error('The pages could not be passed on. Download the PDF and open it in the PDF Studio.')); }
            };
          });
        }).then(function () {
          try { localStorage.setItem('le-handoff-at', String(Date.now())); } catch (e) { /* the studio still reads the record */ }
          persistNow();
          say('Opening the PDF Studio', { keep: true });
          global.location.assign(M.root + 'pdf-studio/?from=convert');
          return true;
        });
      });
    }
    dlMenu.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
      var act = b.getAttribute('data-act');
      openMenu(dlB, dlMenu, false); dlB.focus();
      if (act === 'print') doPrint();
      else if (act === 'pdf') doPdf();
      else if (act === 'pictures') doPictures();
      else if (act === 'pdfstudio') toPdfStudio();
      else if (act === 'savefile') doSaveFile();
      else if (act === 'openfile') fileIn.click();
    });
    function picture(n, scale) {
      return flush().then(function () {
        var pg = last.pages[clamp((n || 1) - 1, 0, last.pages.length - 1)];
        return raster(pg, last.paper, scale || DPI / 96, rasterJob([pg]), M.root);
      });
    }
    if (addB) addB.addEventListener('click', function () {
      var n = pageNow();
      run(function () {
        say('Preparing the page', { keep: true });
        return picture(n).then(function (cv) {
          say('');
          opts.onAdd(cv, { app: id, name: title(), page: n, pages: last.pages.length, paper: clone(last.paper), spec: clone(spec), template: tpl });
          return true;
        });
      });
    });

    /* ====================================================================================================================
       The shell's own features: pictures, elements on the page, edit on the page, the profile, the wizard.
       The heavy parts are separate files that load when first used (Shell.load); this is the glue.
       ==================================================================================================================== */
    var parts = {}, layerP = Promise.resolve(), quickSig = '', tipped = false, subs = [];
    function emit() { subs.slice().forEach(function (fn) { try { fn(); } catch (e) { if (global.console) console.error(e); } }); }
    function part(name) {
      if (!parts[name]) {
        parts[name] = Shell.load(M.root, name).then(function (make) { return make(ctx); });
        parts[name].catch(function () { delete parts[name]; });
      }
      return parts[name];
    }
    function failed(e) { if (global.console) console.error(e); say(e && e.message && e.message.length < 140 ? e.message : 'That did not work. Try again.', { bad: true }); return null; }

    /* ---------- pictures kept on this device ---------- */
    function keepBlob(blob, credit, shared) {
      var k = 'pic:' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
      M.images.set(k, URL.createObjectURL(blob));
      var rec = { app: shared ? '*' : id, blob: blob, at: Date.now() };
      if (credit && credit.text) { credits[k] = credit; rec.credit = credit; }
      pics.put(k, rec).catch(function () { say('This browser could not keep the picture, so it will be gone after a reload.', { bad: true }); });
      return k;
    }
    /* pickImage({ title, tab, tabs, samples, needKey, shared }) → Promise<{ kind, key, svg, w, h, credit } | null> */
    function pickImage(o) { return part('picker').then(function (P) { return P.open(o || {}); }).catch(failed); }

    /* ---------- elements on the page ---------- */
    var cleanRef = null;
    function tidy(E) { if (cleanRef !== extras) { extras = E.clean(extras); cleanRef = extras; } return E; }
    function needEls() {
      if (Els) return Promise.resolve(Els);
      if (!elsJob) { elsJob = part('elements').then(function (E) { Els = E; return E; }); elsJob.catch(function () { elsJob = null; }); }
      return elsJob;
    }
    /* Draws the layer of elements on the pages that are on screen. Every output waits for it (flush). */
    function relayer() {
      if (!last || dead) return layerP;
      if (!Els && !extras.length) return layerP;
      layerP = needEls().then(function (E) { tidy(E); return E.prepare(extras).then(function () { if (!dead && last) { E.layer(last.pages, extras); E.refresh(); } }); }).catch(noop);
      return layerP;
    }
    function addElement(kind, props) { endEdit(true); return needEls().then(function (E) { return E.add(kind, props); }).catch(failed); }
    addMenu.addEventListener('click', function (e) {
      var b = e.target.closest('[data-add]'); if (!b) return;
      openMenu(addElB, addMenu, false);
      addElement(b.getAttribute('data-add'));
    });
    function reveal() { if (narrow()) { root.classList.remove('is-full'); fullB.setAttribute('aria-pressed', 'false'); fullB.textContent = 'Full page'; if (!wizard) setTab('settings'); } right.scrollTop = 0; if (wizard) wizard.top(); }

    /* ---------- edit on the page ---------- */
    function edParse(s) { return String(s).split('.').map(function (x) { return /^\d+$/.test(x) ? +x : x; }); }
    function edText(e) {
      var n = e.node, t = e.o.lines && n.innerText != null ? n.innerText : n.textContent;
      t = String(t).replace(/\r/g, '').replace(/ /g, ' ');
      t = e.o.lines ? t.replace(/\n+$/, '') : t.replace(/\s*\n\s*/g, ' ');
      return e.o.max ? t.slice(0, e.o.max) : t;
    }
    function edKey(e) {
      e.stopPropagation();
      if (!editing) return;
      if (e.key === 'Escape') { e.preventDefault(); endEdit(false); }
      else if (e.key === 'Enter' && !(editing.o.lines && !(e.ctrlKey || e.metaKey))) { e.preventDefault(); endEdit(true); }
    }
    function edBlur() { endEdit(true); }
    function edPaste(e) {
      if (!editing || editing.node.contentEditable === 'plaintext-only') return;
      e.preventDefault();
      var t = (e.clipboardData && e.clipboardData.getData('text/plain')) || '';
      try { doc.execCommand('insertText', false, t); } catch (err) { /* nothing is pasted */ }
    }
    /* startEdit(node, { value, lines, max, x, y, commit(text) → boolean }): the node becomes a plain text box in place. */
    function startEdit(node, o) {
      endEdit(true);
      var was = node.textContent, raw = o.value == null ? was : String(o.value);
      if (raw !== was) node.textContent = raw;
      node.setAttribute('contenteditable', 'plaintext-only');
      if (node.contentEditable !== 'plaintext-only') node.setAttribute('contenteditable', 'true');
      node.setAttribute('spellcheck', 'false');
      node.setAttribute('data-ed-on', '');
      editing = { node: node, was: was, raw: raw, o: o };
      node.addEventListener('keydown', edKey); node.addEventListener('blur', edBlur); node.addEventListener('paste', edPaste);
      root.classList.add('is-editing');
      node.focus({ preventScroll: true });
      var sel = global.getSelection && global.getSelection(), rng = null;
      if (sel) {
        try {
          if (raw === was && o.x != null) {
            if (doc.caretRangeFromPoint) rng = doc.caretRangeFromPoint(o.x, o.y);
            else if (doc.caretPositionFromPoint) { var cp = doc.caretPositionFromPoint(o.x, o.y); if (cp) { rng = doc.createRange(); rng.setStart(cp.offsetNode, cp.offset); rng.collapse(true); } }
            if (rng && !node.contains(rng.startContainer)) rng = null;
          }
          if (!rng) { rng = doc.createRange(); rng.selectNodeContents(node); }
          sel.removeAllRanges(); sel.addRange(rng);
        } catch (e) { /* the caret stays where the browser put it */ }
      }
    }
    function endEdit(keep) {
      if (!editing) return false;
      var e = editing, text = edText(e), done = false;
      editing = null;
      e.node.removeEventListener('keydown', edKey); e.node.removeEventListener('blur', edBlur); e.node.removeEventListener('paste', edPaste);
      e.node.removeAttribute('contenteditable'); e.node.removeAttribute('spellcheck'); e.node.removeAttribute('data-ed-on');
      root.classList.remove('is-editing');
      if (keep && text !== e.raw) { try { done = e.o.commit(text) !== false; } catch (err) { if (global.console) console.error(err); } }
      if (!done && e.node.isConnected) e.node.textContent = e.was;
      if (doc.activeElement === e.node) e.node.blur();
      return done;
    }
    pagesBox.addEventListener('click', function (e) {
      if (!def || working || !e.target.closest) return;
      if (editing && editing.node.contains(e.target)) return;
      var n = e.target.closest('[data-ed]');
      if (!n || !pagesBox.contains(n) || e.target.closest('.mx') || (Els && Els.busy())) return;
      if (Els) Els.select('');
      editOn(n, e.clientX, e.clientY);
    });
    /* Starts typing in a text the app marked. False when its path does not lead to a text or a number in the spec. */
    function editOn(n, x, y) {
      var path = edParse(n.getAttribute('data-ed')), v = getAt(spec, path), isNum = typeof v === 'number';
      if (typeof v !== 'string' && !isNum) return false;
      startEdit(n, {
        value: String(v), lines: n.hasAttribute('data-ed-lines') && !isNum, max: Number(n.getAttribute('data-ed-max')) || 0, x: x, y: y,
        commit: function (t) {
          if (isNum) { t = parseFloat(t); if (!isFinite(t)) return false; }
          var ok = change(path, t, { force: true });
          if (ok) say('Changed on the page. Undo takes it back.');
          return ok;
        }
      });
      return true;
    }

    /* ---------- the profile, and the short cuts at the top of the settings ---------- */
    function useProfile(quiet) {
      if (!def || !profileOn()) return false;
      var p = profilePatch(def, spec);
      if (!Object.keys(p).length) { if (!quiet) say('Your ' + profileNoun() + ' profile is already on these pages.'); return false; }
      patch(p, { force: true });
      if (!quiet) say('Filled in from your ' + profileNoun() + ' profile. Undo brings the old words back.', { done: true });
      return true;
    }
    function openProfile() {
      return part('profile').then(function (P) { return P.open(); }).then(function (saved) {
        quickSig = '';
        if (saved && def && profileOn()) useProfile(true);
        drawQuick();
        return saved;
      }).catch(failed);
    }
    function usedCredits() {
      var raw = JSON.stringify(spec) + JSON.stringify(extras), out = [], seen = {};
      Object.keys(credits).forEach(function (k) { var c = credits[k]; if (raw.indexOf('"' + k + '"') >= 0 && c && c.text && !seen[c.text]) { seen[c.text] = 1; out.push(c); } });
      return out;
    }
    function drawQuick() {
      if (!def || !spec) return;
      var p = profileGet(), has = profileHas(p), noun = profileNoun(p), cr = usedCredits();
      var sigq = JSON.stringify([p, profileOn(), !!def.ai, has && profileOn() ? Object.keys(profilePatch(def, spec, p)).length : 0, cr, !!M.images.url(p.logo)]);
      if (sigq === quickSig) return;
      quickSig = sigq;
      quickBox.textContent = '';
      if (profileOn()) {
        var logo = p.logo && M.images.url(p.logo), pending = has && Object.keys(profilePatch(def, spec, p)).length > 0;
        var ico = h('span', { class: 'ms-qcard-ico' }, [logo ? h('img', { src: logo, alt: '', 'data-noskel': true }) : icon('school')]);
        var useB = has ? h('button', { class: 'btn ms-btn ms-useprofile' + (pending ? ' btn-primary' : ''), text: 'Use my ' + noun + ' profile' }) : null;
        var editB = h('button', { class: 'btn ms-btn ms-editprofile' + (has ? '' : ' btn-primary'), text: has ? 'Edit profile' : 'Set up my school profile' });
        if (useB) useB.addEventListener('click', function () { useProfile(false); });
        editB.addEventListener('click', openProfile);
        quickBox.appendChild(h('section', { class: 'ms-qcard', 'aria-label': 'School profile' }, [
          h('div', { class: 'ms-qcard-top' }, [ico, h('div', { class: 'ms-qcard-t' }, [
            h('b', { text: has ? (p.name || 'Your ' + noun) : 'Your school, set once' }),
            h('small', { text: !has ? 'Type the name, the address and add the logo one time. Every maker fills them in for you.' : pending ? 'These pages can take your name, logo and colours.' : 'These pages use your profile.' })
          ])]),
          h('div', { class: 'ms-qcard-acts' }, [useB, editB])
        ]));
      }
      if (def.ai) {
        var what = String(def.ai.name || 'content');
        var aiB = h('button', { class: 'ms-qai' }, [h('span', { class: 'ms-item-ico' }, [icon('ai')]), h('span', { class: 'ms-item-t' }, [h('b', { text: def.ai.label || ('Get ' + what + ' from ChatGPT or Gemini') }), h('small', { text: 'Copy a ready prompt, then paste the answer here' })])]);
        aiB.addEventListener('click', function () { openWizard('import'); });
        quickBox.appendChild(aiB);
      }
      quickBox.hidden = !quickBox.firstChild;
      creditsBox.textContent = '';
      creditsBox.hidden = !cr.length;
      if (cr.length) {
        creditsBox.appendChild(h('h3', { class: 'ms-h', text: 'Picture credits' }));
        var ul = h('ul', { class: 'ms-credit-list' });
        cr.forEach(function (c) {
          var link = /^https:\/\//.test(c.url || '') ? h('a', { href: c.url, target: '_blank', rel: 'noopener noreferrer', text: c.text }) : h('span', { text: c.text });
          ul.appendChild(h('li', null, [link]));
        });
        creditsBox.appendChild(ul);
        var addC = h('button', { class: 'btn ms-wide ms-addcredits', text: 'Add the credits to the page' });
        addC.addEventListener('click', function () {
          var pp = paper0();
          addElement('text', { text: 'Pictures: ' + cr.map(function (c) { return c.text; }).join('; '), size: 7, color: '#5B5866', align: 'left', _box: { x: 10, y: pp.h - 16, w: pp.w - 20, h: 8 } });
        });
        creditsBox.appendChild(addC);
      }
    }

    /* ---------- the wizard: a step-by-step way through the same settings, beside the live pages ---------- */
    function steps() {
      var list = Array.isArray(def.wizard) && def.wizard.length ? def.wizard.slice() : null;
      if (!list) {
        list = [];
        if (def.profile) list.push({ id: 'profile', kind: 'profile', title: 'Your school', when: function (sp) { return profileOn(sp); } });
        if (def.templates.length > 1) list.push({ id: 'template', kind: 'template', title: 'Pick a starting point' });
        if (looks().length) list.push({ id: 'style', kind: 'style', title: 'Choose a design style' });
        var groups = [];
        M.controls(def, spec).forEach(function (c) { var g = c && c.id ? (c.group || 'Settings') : ''; if (g && groups.indexOf(g) < 0) groups.push(g); });
        var g0 = groups.indexOf('Content') >= 0 ? 'Content' : groups[0];
        if (g0) list.push({ id: 'content', kind: 'controls', group: g0, title: g0 === 'Content' ? 'Add your words' : g0 });
        if (def.ai) list.push({ id: 'import', kind: 'import', title: 'Bring in ' + (def.ai.name || 'content') + ' from an AI assistant' });
        list.push({ id: 'review', kind: 'review', title: 'Print or download' });
      }
      if (def.ai && !list.some(function (s) { return s && s.kind === 'import'; })) {
        var imp = { id: 'import', kind: 'import', title: 'Bring in ' + (def.ai.name || 'content') + ' from an AI assistant' }, ri = -1;
        list.forEach(function (s, i) { if (s && s.kind === 'review') ri = i; });
        if (ri >= 0) list.splice(ri, 0, imp); else list.push(imp);
      }
      return list.filter(function (s) {
        if (!s || !s.kind) return false;
        if (s.kind === 'style') return looks().length > 0;
        if (s.kind === 'import') return !!def.ai;
        return true;
      }).map(function (s, i) { var o = {}; Object.keys(s).forEach(function (k) { o[k] = s[k]; }); o.id = o.id || o.kind + i; return o; });
    }
    function openWizard(stepId) {
      if (!def) return Promise.resolve(null);
      if (wizard) { if (stepId) wizard.go(stepId); return Promise.resolve(wizard); }
      endEdit(true);
      return part('wizard').then(function (W) {
        if (wizard || dead) return wizard;
        wizMark = undo.length;
        offer.hidden = true;
        root.classList.add('is-wizard');
        root.classList.remove('is-full');
        wizBox.hidden = false;
        wizB.setAttribute('aria-pressed', 'true');
        wizard = W.open({ host: wizBox, steps: steps(), step: stepId || '' });
        layout(true);
        return wizard;
      }).catch(failed);
    }
    function closeWizard() {
      if (!wizard) return;
      var w = wizard;
      wizard = null;
      try { w.destroy(); } catch (e) { /* already gone */ }
      views = [];
      root.classList.remove('is-wizard');
      right.insertBefore(selBox, right.firstChild);
      wizBox.hidden = true;
      wizBox.textContent = '';
      wizB.setAttribute('aria-pressed', 'false');
      /* everything done in the wizard is one step back */
      if (wizMark >= 0 && undo.length > wizMark + 1) { var first = undo[wizMark]; undo.length = wizMark; undo.push(first); }
      wizMark = -1;
      history();
      buildSettings();
      layout(true);
      if (wizB.offsetParent) wizB.focus({ preventScroll: true });
    }
    wizB.addEventListener('click', function () { if (wizard) closeWizard(); else openWizard(); });
    offerWiz.addEventListener('click', function () { openWizard(); });
    offerTpl.addEventListener('click', function () {
      offer.hidden = true;
      setTab('library');
      var first = libBox.querySelector('.ms-pick');
      if (first) first.focus({ preventScroll: narrow() });
      say('Pick a template, then change anything in Settings.');
    });
    /* A grid of the templates as pictures, for the wizard: the same thumbnails as the library, as copies. */
    function templateGrid(host, onPick) {
      var ul = h('ul', { class: 'ms-lib ms-lib-wiz', role: 'list' });
      def.templates.forEach(function (t) {
        var li = card({ key: 't:' + t.id, name: t.name, note: t.note, spec: M.templateSpec(def, t.id), copy: true });
        li.classList.toggle('is-on', t.id === tpl);
        ul.appendChild(li);
      });
      ul.addEventListener('click', function (e) {
        var c = e.target.closest('.ms-card'); if (!c) return;
        var tid = (c.getAttribute('data-card') || '').slice(2);
        if (!useTemplate(tid)) return;
        [].forEach.call(ul.children, function (x) { x.classList.toggle('is-on', x === c); });
        if (onPick) onPick(tid);
      });
      host.appendChild(ul);
      fitThumbs();
      pumpThumbs();
      return ul;
    }

    /* ---------- phones: the page stays in view while the keyboard is up ---------- */
    var vv = global.visualViewport;
    function onViewport() {
      if (dead || !vv) return;
      var kb = narrow() && vv.height < global.innerHeight * 0.8;
      root.classList.toggle('is-kb', kb);
      if (kb) root.style.setProperty('--ms-vh', Math.round(vv.height) + 'px'); else root.style.removeProperty('--ms-vh');
    }
    if (vv) vv.addEventListener('resize', onViewport);
    fullB.addEventListener('click', function () {
      var on = !root.classList.contains('is-full');
      root.classList.toggle('is-full', on);
      fullB.setAttribute('aria-pressed', String(on));
      fullB.textContent = on ? 'Show settings' : 'Full page';
      layout(true);
    });

    /* What the on-demand parts are given. */
    var ctx = {
      M: M, root: root, id: id, info: info, h: h, icon: icon, PX: PX, clone: clone, clamp: clamp, store: store, noop: noop,
      say: say, morph: morph, narrow: narrow, dialog: function (o) { o = o || {}; o.host = root; return dialog(o); }, pickMenu: function (a, o) { o = o || {}; o.host = root; return pickMenu(a, o); }, form: form, visualNode: visualNode, need: need,
      pics: pics, shrinkPhoto: shrinkPhoto, keepBlob: keepBlob, pickImage: pickImage, credits: credits,
      def: function () { return def; }, spec: function () { return spec; }, tpl: function () { return tpl; }, last: function () { return last; }, zoom: function () { return z; },
      patch: patch, change: change, commit: commit, extras: function () { return extras; }, setExtras: setExtras, relayer: relayer,
      stage: stage, pagesBox: pagesBox, selBox: selBox, pageNow: function () { return pageNow(); }, paper: function () { return paper0(); }, reveal: reveal,
      startEdit: startEdit, endEdit: endEdit, editing: function () { return !!editing; },
      profile: { get: profileGet, set: profileSet, has: profileHas, noun: profileNoun, patch: function (p) { return profilePatch(def, spec, p); }, use: useProfile, open: openProfile, fields: PFIELDS },
      addElement: addElement, deselect: function () { if (Els) Els.select(''); }, openWizard: openWizard, closeWizard: closeWizard, templateGrid: templateGrid, looks: looks,
      addView: function (v) { views.push(v); buildSettings(); return v; },
      dropView: function (v) { var i = views.indexOf(v); if (i >= 0) { views.splice(i, 1); } },
      useTemplate: useTemplate, title: function () { return title(); },
      out: { print: function () { return doPrint(); }, pdf: function () { return doPdf(); }, pictures: function () { return doPictures(); }, save: function () { saveB.click(); } },
      part: part, working: function () { return working; },
      on: function (fn) { subs.push(fn); return function () { var i = subs.indexOf(fn); if (i >= 0) subs.splice(i, 1); }; }
    };

    /* ---------- start ---------- */
    function restorePics() {
      var raw = '';
      try { raw = (localStorage.getItem(KEY) || '') + (localStorage.getItem(SAVED) || ''); } catch (e) { raw = ''; }
      return pics.all().then(function (list) {
        list.forEach(function (x) {
          if (!x.rec || !x.rec.blob || (x.rec.app !== id && x.rec.app !== '*')) return;
          /* '*' is a picture every maker shares (the school logo): it is never cleared from here */
          if (x.rec.app === id && raw.indexOf('"' + x.key + '"') < 0) { pics.del(x.key).catch(noop); return; }
          if (!M.images.url(x.key)) M.images.set(x.key, URL.createObjectURL(x.rec.blob));
          if (x.rec.credit && x.rec.credit.text) credits[x.key] = x.rec.credit;
        });
      }).catch(noop);
    }
    waitSheet('Getting your pages ready');
    var ready = Promise.all([M.load(id), restorePics()]).then(function (r) {
      if (dead) return null;
      def = r[0];
      /* env.edit for every app, whether or not the core has it yet: the app marks the texts that can be typed on the page */
      if (!def.__msEdit) {
        var render0 = def.render;
        def.render = function (s, env) { if (env && !env.edit) env.edit = mark; return render0.call(def, s, env); };
        def.__msEdit = true;
      }
      if (def.name && !M.app(id)) nameEl.textContent = def.name;
      saved = (store(SAVED) || []).filter(function (x) { return x && x.id && x.name && x.spec; }).slice(0, 30);
      var kept = store(KEY), q = opts.embed ? null : new URLSearchParams(global.location.search), want = q && q.get('template');
      var first = (def.templates[0] || {}).id || '';
      if (opts.spec) { spec = M.clean(def, opts.spec); tpl = opts.template || first; }
      else if (want && def.templates.some(function (t) { return t.id === want; })) {
        spec = M.templateSpec(def, want); tpl = want;
        if (kept && kept.spec) undo.push({ spec: M.clean(def, kept.spec), tpl: kept.tpl || first });
        try { q.delete('template'); var qs = q.toString(); global.history.replaceState(null, '', global.location.pathname + (qs ? '?' + qs : '') + global.location.hash); } catch (e) { /* the link stays as it is */ }
      } else if (kept && kept.spec && typeof kept.spec === 'object') { spec = M.clean(def, kept.spec); tpl = def.templates.some(function (t) { return t.id === kept.tpl; }) ? kept.tpl : first; setTab('settings'); }
      else {
        /* a first visit: the first template, filled from the school profile when there is one, and the offer of the wizard */
        spec = first ? M.templateSpec(def, first) : M.clean(def, null); tpl = first;
        spec = withProfile(spec);
        offer.hidden = !!opts.embed;
      }
      var keptExtras = !opts.spec && !want && kept && Array.isArray(kept.extras) && kept.extras.length ? kept.extras : null;
      buildLibrary();
      buildSettings();
      history();
      drawQuick();
      onViewport();
      if (!keptExtras) { persist(); return draw(false); }
      return needEls().then(function (E) { extras = E.clean(keptExtras); }, noop).then(function () { persist(); return draw(false); });
    }).then(function () { return api; });
    ready.catch(function (e) {
      if (global.console) console.error(e);
      root.setAttribute('data-state', 'error');
      waitSheet('This maker did not load. Check your connection, then reload the page.', true);
    });

    var api = {
      ready: ready,
      state: function () {
        return { app: id, spec: clone(spec), template: tpl, pages: last ? last.pages.length : 0, paper: last ? clone(last.paper) : null, truncated: !!(last && last.truncated), zoom: z, zoomMode: zoom === 'fit' ? 'fit' : 'fixed',
          page: pageNow(), canUndo: undo.length > 0, canRedo: redo.length > 0, extras: clone(extras), wizard: wizard ? wizard.state() : null, selected: Els ? Els.selected() : '', saved: saved.map(function (x) { return { id: x.id, name: x.name }; }), tab: root.getAttribute('data-tab'), busy: working };
      },
      set: function (p) { if (!def) return ready.then(function () { return api.set(p); }); patch(p, { force: true }); return flush().then(function () { return clone(spec); }); },
      extras: function () { return clone(extras); },
      setExtras: function (list) { return needEls().then(function (E) { setExtras(E.clean(list)); return flush(); }).then(function () { return clone(extras); }); },
      addElement: function (kind, props) { return addElement(kind, props).then(function (el) { return flush().then(function () { return el ? clone(el) : null; }); }); },
      select: function (eid) { return needEls().then(function (E) { E.select(eid || ''); return E.selected(); }); },
      wizard: function (stepId) { return openWizard(stepId).then(function (w) { return !!w; }); },
      closeWizard: closeWizard,
      profile: { get: profileGet, set: function (p) { var out = profileSet(p); quickSig = ''; drawQuick(); return out; }, use: function () { return useProfile(true); }, open: openProfile },
      part: part,
      setTemplate: function (tid) { if (!def) return ready.then(function () { return api.setTemplate(tid); }); useTemplate(tid, true); return flush().then(function () { return clone(spec); }); },
      undo: doUndo, redo: doRedo, zoom: setZoom, flush: flush,
      pdf: function () { return flush().then(makePdf).then(function (b) { say(''); return b; }); },
      picture: picture,
      file: fileData, openFile: openData,
      destroy: function () {
        endEdit(true);
        if (wizard) closeWizard();
        dead = true;
        persistNow();
        if (vv) vv.removeEventListener('resize', onViewport);
        if (Els) Els.destroy();
        clearTimeout(drawTimer); clearTimeout(statusTimer); clearTimeout(thumbWait);
        doc.removeEventListener('keydown', onKey); doc.removeEventListener('pointerdown', onDocDown, true);
        global.removeEventListener('beforeprint', onBeforePrint); global.removeEventListener('afterprint', onAfterPrint); global.removeEventListener('resize', onResize);
        if (io) io.disconnect(); if (ro) ro.disconnect();
        Object.keys(customs).forEach(function (k) { var c = customs[k]; if (c.handle && typeof c.handle.destroy === 'function') { try { c.handle.destroy(); } catch (e) { /* the app's own control */ } } });
        printBox(false);
        root.textContent = '';
      }
    };
    global.addEventListener('pagehide', persistNow);
    return api;
  }

  global.LEMiniStudio = { mount: mount };
  var page = doc.getElementById('ms');
  if (page && page.getAttribute('data-app')) global.LEMiniLab = mount(page, {});
})(window);
