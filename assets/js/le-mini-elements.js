/* JustEdit mini apps: elements on the page (docs/MINIAPPS.md, "Elements on the page"). Loaded by the studio the first
   time a page has an element or a person opens "Add" (LE.miniShell.parts.elements).

   An element is plain data kept beside the app's spec: { id, page, x, y, w, h, rot, kind, props, every }, in millimetres
   from the top left of page `page` (1 is the first). `every: true` shows it on every page. Kinds: image, illus (pictures
   kept on this device), icon, sticker (a small SVG kept in the element), qr, text, shape, line (also the signature line),
   seal (the school seal). Each page gets one `.mp-extras` layer on top of the app's own content, drawn with inline styles
   and SVG attributes only, so print, Download PDF and Download pictures show exactly what the screen shows.

   In the live pages: click or tap to select, drag to move, drag a corner to resize, the round handle turns it, the arrow
   keys nudge, Delete removes. The selection frame is outside the page, so it is never printed.
   No network. Nothing leaves the device. ES2018. */
(function (global) {
  'use strict';
  var LE = global.LE = global.LE || {}, Shell = LE.miniShell, doc = document;
  if (!Shell || Shell.parts.elements) return;
  var SVGNS = 'http://www.w3.org/2000/svg';
  var NAMES = { image: 'Picture', illus: 'Illustration', icon: 'Icon', sticker: 'Sticker', qr: 'QR code', text: 'Text box', shape: 'Shape', line: 'Line', seal: 'School seal' };
  var ICONS = { image: 'pics', illus: 'illus', icon: 'star', sticker: 'sticker', qr: 'qr', text: 'text', shape: 'shape', line: 'line', seal: 'seal' };
  var KEEP = { image: 1, illus: 1, icon: 1, sticker: 1, qr: 1, seal: 1 };      /* these keep their proportions when resized */
  var FONTS = ['Inter', 'Nunito', 'Fraunces', 'Poppins', 'Caveat'];
  var SHAPES = { rect: '■', round: '▢', circle: '●', triangle: '▲', star: '★', heart: '♥' };
  var PATHS = {
    triangle: 'M50 4 97 94H3Z',
    star: 'M50 3 61.800 35.500 96.500 36.800 69.200 58.200 78.800 91.500 50 72 21.200 91.500 30.800 58.200 3.500 36.800 38.200 35.500Z',
    heart: 'M50 91C18 68 4 50 4 31 4 16 15 6 28 6c9 0 17 5 22 13C55 11 63 6 72 6c13 0 24 10 24 25 0 19-14 37-46 60Z'
  };

  function num(v, d, a, b) { v = Number(v); return isFinite(v) ? Math.min(b, Math.max(a, v)) : d; }
  function r2(v) { return Math.round(v * 100) / 100; }
  function str(v, cap) { return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').slice(0, cap); }
  function hex(v, d) { return /^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v).toUpperCase() : d; }
  function oneOf(v, list, d) { return list.indexOf(v) >= 0 ? v : d; }
  function picKey(v) { return /^(pic|sample):[\w:-]{1,60}$/.test(String(v || '')) ? String(v) : ''; }
  function newId() { return 'x' + Date.now().toString(36).slice(-5) + Math.floor(Math.random() * 46656).toString(36); }
  function svgUrl(markup) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup); }
  function el(tag, style, text) { var n = doc.createElement(tag); if (style) n.setAttribute('style', style); if (text != null) n.textContent = text; return n; }
  function sv(tag, attrs, kids) {
    var n = doc.createElementNS(SVGNS, tag), k;
    for (k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k) && attrs[k] != null) n.setAttribute(k, String(attrs[k]));
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }

  /* ---------- the data: only known kinds and safe values ---------- */
  function cleanProps(kind, p) {
    p = p && typeof p === 'object' ? p : {};
    if (kind === 'qr') return { text: str(p.text, 600), caption: str(p.caption, 80), color: hex(p.color, '#16131C'), look: oneOf(p.look, ['square', 'rounded', 'dots'], 'square') };
    if (kind === 'image') return { key: picKey(p.key), fit: oneOf(p.fit, ['cover', 'contain'], 'cover'), frame: oneOf(p.frame, ['none', 'round', 'circle'], 'none') };
    if (kind === 'illus') return { key: picKey(p.key) };
    if (kind === 'icon') return { svg: str(p.svg, 9000), name: str(p.name, 60), color: hex(p.color, '#16131C') };
    if (kind === 'sticker') return { svg: str(p.svg, 30000), name: str(p.name, 60) };
    if (kind === 'text') return { text: str(p.text, 2000), size: num(p.size, 12, 5, 96), color: hex(p.color, '#16131C'), bold: !!p.bold, align: oneOf(p.align, ['left', 'center', 'right'], 'left'), font: oneOf(p.font, FONTS, '') };
    if (kind === 'shape') return { shape: oneOf(p.shape, Object.keys(SHAPES), 'rect'), color: hex(p.color, '#3D4DB7'), look: oneOf(p.look, ['fill', 'line'], 'fill'), weight: num(p.weight, 0.6, 0.2, 4) };
    if (kind === 'line') return { color: hex(p.color, '#16131C'), weight: num(p.weight, 0.4, 0.2, 3), dash: oneOf(p.dash, ['solid', 'dashed', 'dotted'], 'solid'), sign: !!p.sign, label: str(p.label, 80) };
    if (kind === 'seal') return { name: str(p.name, 80), sub: str(p.sub, 80), mark: str(p.mark, 5), logo: picKey(p.logo), color: hex(p.color, '#1D3A8A') };
    return {};
  }
  function clean(list) {
    var seen = {};
    return (Array.isArray(list) ? list : []).slice(0, 80).map(function (e) {
      if (!e || typeof e !== 'object' || !NAMES[e.kind]) return null;
      var id = /^[\w-]{1,24}$/.test(String(e.id || '')) && !seen[e.id] ? String(e.id) : newId();
      seen[id] = 1;
      var o = { id: id, page: Math.round(num(e.page, 1, 1, 400)), x: r2(num(e.x, 10, -500, 1500)), y: r2(num(e.y, 10, -500, 1500)), w: r2(num(e.w, 30, 2, 1500)), h: r2(num(e.h, 30, 1, 1500)), rot: Math.round(num(e.rot, 0, -360, 360)), kind: e.kind, props: cleanProps(e.kind, e.props) };
      if (e.every === true) o.every = true;
      return o;
    }).filter(Boolean);
  }

  /* ---------- drawing ---------- */
  function sealSvg(p, M, uid) {
    var c = p.color, name = (p.name || 'Your school').toUpperCase(), sub = (p.sub || '').toUpperCase();
    function size(t, most) { return Math.max(7.5, Math.min(most, (205 / Math.max(1, t.length) - 1.4) / 0.64)); }
    var logo = p.logo ? M.images.url(p.logo) : null, mark = p.mark || name.replace(/[^A-Z0-9 ]/g, '').split(/\s+/).filter(Boolean).slice(0, 3).map(function (w) { return w.charAt(0); }).join('');
    var top = 'st' + uid, bot = 'sb' + uid, serif = 'Georgia, "Times New Roman", serif';
    return sv('svg', { viewBox: '0 0 200 200', width: '100%', height: '100%', style: 'display:block;max-width:none;overflow:visible' }, [
      sv('defs', {}, [sv('path', { id: top, d: 'M 27 100 A 73 73 0 0 1 173 100', fill: 'none' }), sv('path', { id: bot, d: 'M 20 100 A 80 80 0 0 0 180 100', fill: 'none' })]),
      sv('circle', { cx: 100, cy: 100, r: 96, fill: '#FFFFFF', stroke: c, 'stroke-width': 3.2 }),
      sv('circle', { cx: 100, cy: 100, r: 90, fill: 'none', stroke: c, 'stroke-width': 0.9 }),
      sv('circle', { cx: 100, cy: 100, r: 58, fill: 'none', stroke: c, 'stroke-width': 1.4 }),
      sv('circle', { cx: 100, cy: 100, r: 54.500, fill: 'none', stroke: c, 'stroke-width': 0.6, 'stroke-dasharray': '1.2 2.4' }),
      (function () { var t = sv('text', { 'font-family': serif, 'font-size': r2(size(name, 16.500)), 'font-weight': 700, 'letter-spacing': 1.4, fill: c, 'text-anchor': 'middle' }), tp = sv('textPath', { href: '#' + top, startOffset: '50%' }); tp.textContent = name; t.appendChild(tp); return t; })(),
      sub ? (function () { var t = sv('text', { 'font-family': serif, 'font-size': r2(size(sub, 11.500)), 'font-weight': 700, 'letter-spacing': 1.2, fill: c, 'text-anchor': 'middle' }), tp = sv('textPath', { href: '#' + bot, startOffset: '50%' }); tp.textContent = sub; t.appendChild(tp); return t; })() : null,
      (function () { var t = sv('text', { x: 18.500, y: 104, 'font-size': 9, fill: c, 'text-anchor': 'middle', 'font-family': serif }); t.textContent = '★'; return t; })(),
      (function () { var t = sv('text', { x: 181.500, y: 104, 'font-size': 9, fill: c, 'text-anchor': 'middle', 'font-family': serif }); t.textContent = '★'; return t; })(),
      logo ? sv('image', { href: logo, x: 62, y: 62, width: 76, height: 76, preserveAspectRatio: 'xMidYMid meet' })
        : (function () { var t = sv('text', { x: 100, y: 100, 'font-family': serif, 'font-size': mark.length > 3 ? 26 : mark.length > 2 ? 34 : 44, 'font-weight': 700, fill: c, 'text-anchor': 'middle', 'dominant-baseline': 'central' }); t.textContent = mark; return t; })()
    ]);
  }
  function fill(n, e, M, LEqr, uid) {
    var p = e.props, k = e.kind, url, im;
    if (k === 'image' || k === 'illus') {
      url = p.key ? M.images.url(p.key) : null;
      if (!url) { var miss = el('div', 'width:100%;height:100%;align-items:center;justify-content:center;text-align:center;border:0.4mm dashed #8A8794;border-radius:1.5mm;color:#5B5866;font:600 8pt/1.2 sans-serif;padding:1mm;box-sizing:border-box;', 'This picture is not on this device'); miss.className = 'mx-missing'; n.appendChild(miss); return; }
      im = el('img', 'display:block;width:100%;height:100%;max-width:none;object-fit:' + (k === 'image' ? p.fit : 'contain') + ';border-radius:' + (p.frame === 'circle' ? '50%' : p.frame === 'round' ? '3mm' : '0') + ';');
      im.alt = ''; im.draggable = false; im.setAttribute('data-noskel', ''); im.src = url;
      n.appendChild(im);
    } else if (k === 'icon' || k === 'sticker') {
      if (!/^<svg[\s>]/.test(p.svg)) return;
      im = el('img', 'display:block;width:100%;height:100%;max-width:none;object-fit:contain;');
      im.alt = ''; im.draggable = false; im.setAttribute('data-noskel', ''); im.src = svgUrl(k === 'icon' ? p.svg.replace(/currentColor/g, p.color) : p.svg);
      n.appendChild(im);
    } else if (k === 'qr') {
      var markup = '';
      try { if (LEqr && p.text) markup = LEqr.svg({ text: p.text, fg: p.color, bg: '#FFFFFF', ec: 'M', shape: p.look, quiet: 2 }); } catch (err) { markup = ''; }
      n.style.display = 'flex'; n.style.flexDirection = 'column'; n.style.alignItems = 'center';
      if (markup) { im = el('img', 'display:block;flex:1 1 0;min-height:0;width:100%;max-width:none;object-fit:contain;'); im.alt = 'QR code'; im.draggable = false; im.setAttribute('data-noskel', ''); im.src = svgUrl(markup); n.appendChild(im); }
      else { var ph = el('div', 'flex:1 1 0;width:100%;align-items:center;justify-content:center;text-align:center;border:0.4mm dashed #8A8794;border-radius:1.5mm;color:#5B5866;font:600 8pt/1.2 sans-serif;box-sizing:border-box;', 'Type a link for the code'); ph.className = 'mx-missing'; n.appendChild(ph); }
      if (p.caption) n.appendChild(el('div', 'flex:none;width:100%;margin-top:0.8mm;text-align:center;font-size:7.5pt;line-height:1.2;font-weight:600;color:#16131C;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;', p.caption));
    } else if (k === 'text') {
      var t = el('div', 'width:100%;min-height:100%;white-space:pre-wrap;overflow-wrap:anywhere;font-size:' + p.size + 'pt;line-height:1.25;color:' + p.color + ';font-weight:' + (p.bold ? 700 : 400) + ';text-align:' + p.align + ';' + (p.font ? 'font-family:"' + p.font + '", sans-serif;' : ''), p.text);
      t.className = 'mx-t';
      n.appendChild(t);
    } else if (k === 'shape') {
      var line = p.look === 'line';
      if (PATHS[p.shape]) {
        n.appendChild(sv('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none', width: '100%', height: '100%', style: 'display:block;max-width:none;overflow:visible' }, [
          sv('path', { d: PATHS[p.shape], fill: line ? 'none' : p.color, stroke: line ? p.color : 'none', 'stroke-width': line ? r2(p.weight * 100 / Math.max(4, Math.min(e.w, e.h))) : 0, 'stroke-linejoin': 'round' })
        ]));
      } else {
        n.appendChild(el('div', 'width:100%;height:100%;box-sizing:border-box;border-radius:' + (p.shape === 'circle' ? '50%' : p.shape === 'round' ? '3mm' : '0') + ';' + (line ? 'border:' + p.weight + 'mm solid ' + p.color + ';' : 'background:' + p.color + ';')));
      }
    } else if (k === 'line') {
      if (p.sign) {
        n.appendChild(el('div', 'position:absolute;left:0;right:0;top:0;border-top:' + p.weight + 'mm ' + p.dash + ' ' + p.color + ';'));
        n.appendChild(el('div', 'position:absolute;left:0;right:0;top:1.6mm;text-align:center;font-size:9pt;line-height:1.2;color:' + p.color + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis;', p.label));
      } else n.appendChild(el('div', 'position:absolute;left:0;right:0;top:50%;margin-top:-' + r2(p.weight / 2) + 'mm;border-top:' + p.weight + 'mm ' + p.dash + ' ' + p.color + ';'));
    } else if (k === 'seal') {
      n.appendChild(sealSvg(p, M, uid));
    }
  }
  function draw(e, M, LEqr, uid) {
    var n = el('div', 'position:absolute;box-sizing:border-box;left:' + e.x + 'mm;top:' + e.y + 'mm;width:' + e.w + 'mm;height:' + e.h + 'mm;' + (e.rot ? 'transform:rotate(' + e.rot + 'deg);' : ''));
    n.className = 'mx mx-' + e.kind;
    n.setAttribute('data-x', e.id);
    fill(n, e, M, LEqr, uid);
    return n;
  }

  Shell.parts.elements = function (ctx) {
    var M = ctx.M, h = ctx.h, icon = ctx.icon, PX = ctx.PX, pagesBox = ctx.pagesBox, stage = ctx.stage, selBox = ctx.selBox;
    var selId = '', selPage = 0, frame = null, drag = null, movedAt = 0, card = null, seq = 0, dead = false;

    function list() { return ctx.extras(); }
    function find(id) { var l = list(); for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }
    function pageCount() { var l = ctx.last(); return l ? l.pages.length : 1; }
    function withOne(id, fn) { return list().map(function (e) { if (e.id !== id) return e; var c = ctx.clone(e); fn(c); return c; }); }

    /* prepare(list) → Promise: whatever the elements need before they can be drawn (the QR engine, a font). */
    function prepare(l) {
      var jobs = [];
      if (l.some(function (e) { return e.kind === 'qr'; }) && !(LE.qr && global.qrcode)) {
        jobs.push(ctx.need(M.root + 'assets/js/le-qr.js', function () { return !!LE.qr; }).then(function () { return LE.qr.ready(); }).catch(ctx.noop));
      }
      l.forEach(function (e) { if (e.kind === 'text' && e.props.font) jobs.push(M.font(e.props.font, e.props.bold ? 700 : 400)); });
      return Promise.all(jobs);
    }
    /* layer(pages, list): puts each page's elements on it, in one .mp-extras on top of the app's own content. */
    function layer(pages, l) {
      var qr = LE.qr && global.qrcode ? LE.qr : null;
      pages.forEach(function (pg, i) {
        [].slice.call(pg.children).forEach(function (c) { if (c.classList && c.classList.contains('mp-extras')) pg.removeChild(c); });
        var mine = (l || []).filter(function (e) { return e.every || e.page === i + 1; });
        if (!mine.length) return;
        var box = el('div', 'position:absolute;left:0;top:0;width:100%;height:100%;overflow:hidden;pointer-events:none;z-index:5;padding:0;margin:0;');
        box.className = 'mp-extras';
        mine.forEach(function (e) { box.appendChild(draw(e, M, qr, (++seq) + '-' + i)); });
        pg.appendChild(box);
      });
    }

    /* ---------- the selection frame (outside the page, in screen pixels) ---------- */
    function sheetOf(n) { return pagesBox.querySelector('.ms-sheet[data-n="' + n + '"]'); }
    function nodeOf(id, page) { var sh = sheetOf(page); return sh ? sh.querySelector('.mx[data-x="' + id + '"]') : null; }
    function placeFrame(e) {
      if (!frame) return;
      var k = PX * ctx.zoom();
      frame.style.left = (e.x * k) + 'px'; frame.style.top = (e.y * k) + 'px';
      frame.style.width = (e.w * k) + 'px'; frame.style.height = (e.h * k) + 'px';
      frame.style.transform = e.rot ? 'rotate(' + e.rot + 'deg)' : '';
    }
    function dropFrame() {
      if (frame) { var sh = frame.parentNode; frame.remove(); if (sh) sh.classList.remove('has-sel'); }
      frame = null;
    }
    function refresh() {
      if (dead) return;
      var e = selId ? find(selId) : null;
      if (selId && !e) { selId = ''; }
      if (drag) return;
      var hadFocus = !!frame && doc.activeElement === frame;
      dropFrame();
      [].forEach.call(pagesBox.querySelectorAll('.mx.is-sel'), function (n) { n.classList.remove('is-sel'); });
      if (!e) { showCard(null); return; }
      if (!e.every) selPage = e.page;
      selPage = Math.min(Math.max(1, selPage || 1), pageCount());
      var sh = sheetOf(selPage);
      if (!sh) { showCard(e); return; }
      var node = nodeOf(e.id, selPage);
      if (node) node.classList.add('is-sel');
      frame = h('div', { class: 'ms-xsel', tabindex: '0', role: 'group', 'aria-label': NAMES[e.kind] + ' on page ' + selPage + '. Arrow keys move it, Delete removes it.' },
        ['nw', 'ne', 'se', 'sw'].map(function (c) { return h('span', { class: 'ms-xh ms-xh-' + c, 'data-h': c, 'aria-hidden': 'true' }); }).concat([h('span', { class: 'ms-xh ms-xh-rot', 'data-h': 'rot', 'aria-hidden': 'true' })]));
      frame.addEventListener('keydown', onFrameKey);
      sh.classList.add('has-sel');
      sh.appendChild(frame);
      placeFrame(e);
      if (hadFocus) frame.focus({ preventScroll: true });
      showCard(e);
    }
    function select(id, page, focus) {
      if (ctx.editing() && id !== selId) ctx.endEdit(true);
      selId = id && find(id) ? id : '';
      if (page) selPage = page;
      refresh();
      if (selId && focus && frame) frame.focus({ preventScroll: true });
      return selId;
    }

    /* ---------- changes ---------- */
    function put(next, o) { ctx.setExtras(next, o); }
    function update(id, fn, o) { put(withOne(id, fn), o); }
    function remove(id) {
      var e = find(id); if (!e) return;
      selId = '';
      put(list().filter(function (x) { return x.id !== id; }));
      ctx.say(NAMES[e.kind] + ' removed. Undo brings it back.');
      stage.focus({ preventScroll: true });
    }
    function duplicate(id) {
      var e = find(id); if (!e) return;
      if (list().length >= 80) { ctx.say('A set of pages can hold 80 added elements.', { bad: true }); return; }
      var c = ctx.clone(e); c.id = newId(); c.x = r2(c.x + 5); c.y = r2(c.y + 5);
      put(list().concat([c]));
      select(c.id, selPage, true);
    }
    function order(id, dir) {
      var l = list().slice(), i = l.map(function (x) { return x.id; }).indexOf(id); if (i < 0) return;
      var j = dir > 0 ? l.length - 1 : 0;
      if (i === j) { ctx.say(dir > 0 ? 'It is already in front.' : 'It is already at the back.'); return; }
      var e = l.splice(i, 1)[0];
      if (dir > 0) l.push(e); else l.unshift(e);
      put(l);
    }
    function nudge(id, dx, dy) { update(id, function (e) { e.x = r2(e.x + dx); e.y = r2(e.y + dy); }, { tag: 'nudge:' + id }); }
    function onFrameKey(ev) {
      if (!selId || ctx.editing()) return;
      var stepMm = ev.shiftKey ? 5 : ev.altKey ? 0.2 : 1, d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key], k = (ev.key || '').toLowerCase();
      if (d) { ev.preventDefault(); ev.stopPropagation(); nudge(selId, d[0] * stepMm, d[1] * stepMm); keepFocus(); }
      else if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); remove(selId); }
      else if ((ev.ctrlKey || ev.metaKey) && k === 'd') { ev.preventDefault(); duplicate(selId); }
      else if (ev.key === ']') { order(selId, 1); keepFocus(); }
      else if (ev.key === '[') { order(selId, -1); keepFocus(); }
      else if (ev.key === 'Enter') { ev.preventDefault(); var e = find(selId); if (e && e.kind === 'text') editText(e); else { var f = selBox.querySelector('input, textarea, button'); if (f) f.focus(); } }
    }
    function keepFocus() { Promise.resolve(ctx.relayer()).then(function () { if (frame && !ctx.editing()) frame.focus({ preventScroll: true }); }); }

    /* ---------- pointer: move, resize, turn (mouse, pen and touch) ---------- */
    function mmAt(ev, sh) { var r = sh.getBoundingClientRect(), k = PX * ctx.zoom(); return { x: (ev.clientX - r.left) / k, y: (ev.clientY - r.top) / k }; }
    function rot(v, deg) { var a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return { x: v.x * c - v.y * s, y: v.x * s + v.y * c }; }
    function onDown(ev) {
      if (dead || ev.button > 0 || ctx.working() || drag) return;
      var t = ev.target, hnd = t.closest && t.closest('.ms-xh'), node = t.closest && t.closest('.mx');
      if (hnd && frame && frame.contains(hnd)) {
        var e0 = find(selId); if (!e0) return;
        ev.preventDefault();
        start(ev, e0, hnd.getAttribute('data-h'), frame.parentNode);
        return;
      }
      if (node && pagesBox.contains(node)) {
        if (ctx.editing() && node.contains(doc.activeElement)) return;
        var sh = node.closest('.ms-sheet'), id = node.getAttribute('data-x'), e = find(id);
        if (!e || !sh) return;
        ev.preventDefault();
        select(id, Number(sh.getAttribute('data-n')) || 1, true);
        start(ev, e, 'move', sh);
        return;
      }
      if (selId && !(t.closest && t.closest('.ms-xsel'))) select('');
    }
    function start(ev, e, mode, sh) {
      var p = mmAt(ev, sh);
      drag = { id: e.id, mode: mode, sh: sh, e0: ctx.clone(e), cur: ctx.clone(e), p0: p, moved: false, pid: ev.pointerId, node: nodeOf(e.id, Number(sh.getAttribute('data-n')) || 1) };
      global.addEventListener('pointermove', onMove, true);
      global.addEventListener('pointerup', onUp, true);
      global.addEventListener('pointercancel', onUp, true);
      root().classList.add('is-dragging');
    }
    function root() { return ctx.root; }
    function onMove(ev) {
      if (!drag || ev.pointerId !== drag.pid) return;
      var p = mmAt(ev, drag.sh), e0 = drag.e0, c = drag.cur, pp = ctx.paper();
      if (!drag.moved && Math.abs(p.x - drag.p0.x) + Math.abs(p.y - drag.p0.y) < 3 / (PX * ctx.zoom())) return;
      drag.moved = true;
      ev.preventDefault();
      if (drag.mode === 'move') {
        c.x = r2(Math.min(pp.w - 4, Math.max(4 - e0.w, e0.x + p.x - drag.p0.x)));
        c.y = r2(Math.min(pp.h - 4, Math.max(4 - e0.h, e0.y + p.y - drag.p0.y)));
        /* a soft snap to the middle of the page */
        if (Math.abs(c.x + c.w / 2 - pp.w / 2) < 1.2) c.x = r2(pp.w / 2 - c.w / 2);
      } else if (drag.mode === 'rot') {
        var cx = e0.x + e0.w / 2, cy = e0.y + e0.h / 2, a = Math.atan2(p.y - cy, p.x - cx) * 180 / Math.PI + 90;
        a = ((Math.round(a) + 540) % 360) - 180;
        [0, 90, -90, 180, -180].forEach(function (s) { if (Math.abs(a - s) < 4) a = s; });
        if (ev.shiftKey) a = Math.round(a / 15) * 15;
        c.rot = a === -180 ? 180 : a;
      } else {
        var sx = /e/.test(drag.mode) ? 1 : -1, sy = /s/.test(drag.mode) ? 1 : -1;
        var cen = { x: e0.x + e0.w / 2, y: e0.y + e0.h / 2 }, off = rot({ x: -sx * e0.w / 2, y: -sy * e0.h / 2 }, e0.rot), fix = { x: cen.x + off.x, y: cen.y + off.y };
        var v = rot({ x: p.x - fix.x, y: p.y - fix.y }, -e0.rot), w = Math.max(3, v.x * sx), hh = Math.max(e0.kind === 'line' ? 1 : 3, v.y * sy);
        if (KEEP[e0.kind] !== undefined ? !ev.shiftKey : ev.shiftKey) { var s = Math.max(w / e0.w, hh / e0.h); w = e0.w * s; hh = e0.h * s; }
        var half = rot({ x: sx * w / 2, y: sy * hh / 2 }, e0.rot);
        c.w = r2(w); c.h = r2(hh); c.x = r2(fix.x + half.x - w / 2); c.y = r2(fix.y + half.y - hh / 2);
      }
      if (drag.node) {
        var st = drag.node.style;
        st.left = c.x + 'mm'; st.top = c.y + 'mm'; st.width = c.w + 'mm'; st.height = c.h + 'mm'; st.transform = c.rot ? 'rotate(' + c.rot + 'deg)' : '';
      }
      placeFrame(c);
    }
    function onUp(ev) {
      if (!drag || (ev.pointerId != null && ev.pointerId !== drag.pid)) return;
      var d = drag;
      drag = null;
      global.removeEventListener('pointermove', onMove, true);
      global.removeEventListener('pointerup', onUp, true);
      global.removeEventListener('pointercancel', onUp, true);
      root().classList.remove('is-dragging');
      if (d.moved && ev.type !== 'pointercancel') {
        movedAt = Date.now();
        update(d.id, function (e) { e.x = d.cur.x; e.y = d.cur.y; e.w = d.cur.w; e.h = d.cur.h; e.rot = d.cur.rot; });
      } else refresh();
    }
    function onDbl(ev) {
      var node = ev.target.closest && ev.target.closest('.mx-text');
      if (!node || !pagesBox.contains(node)) return;
      var e = find(node.getAttribute('data-x'));
      if (e) { ev.preventDefault(); editText(e, node); }
    }
    function editText(e, node) {
      node = node || nodeOf(e.id, selPage);
      var t = node && node.querySelector('.mx-t');
      if (!t) return;
      ctx.startEdit(t, { value: e.props.text, lines: true, max: 2000, commit: function (text) { update(e.id, function (x) { x.props.text = text; }); return true; } });
    }
    pagesBox.addEventListener('pointerdown', onDown);
    pagesBox.addEventListener('dblclick', onDbl);
    function onStageDown(ev) { if (selId && ev.target === stage) select(''); }
    stage.addEventListener('pointerdown', onStageDown);

    /* ---------- the selected element's own settings, at the top of the settings panel ---------- */
    function controls(e) {
      var k = e.kind;
      if (k === 'qr') return [
        { id: 'text', type: 'text', label: 'Link or text', rows: 2, max: 600, placeholder: 'https://', help: 'A phone opens this when it scans the code.' },
        { id: 'caption', type: 'text', label: 'Words under the code', max: 80, placeholder: 'Scan for the answers' },
        { id: 'look', type: 'select', label: 'Dots', options: [['square', 'Square'], ['rounded', 'Rounded'], ['dots', 'Round']] },
        { id: 'color', type: 'color', label: 'Colour', options: ['#16131C', '#1D3A8A', '#0F766E', '#7C2D12', '#6D28D9', '#BE123C'], help: 'Keep it dark so every phone can read it.' }
      ];
      if (k === 'image') return [
        { id: 'key', type: 'image', label: 'Picture' },
        { id: 'fit', type: 'select', label: 'How it fills the box', options: [['cover', 'Fill the box'], ['contain', 'Show all of it']] },
        { id: 'frame', type: 'select', label: 'Corners', options: [['none', 'Square'], ['round', 'Rounded'], ['circle', 'Circle']] }
      ];
      if (k === 'illus') return [{ id: 'key', type: 'image', label: 'Illustration', tabs: ['illus', 'stickers', 'icons', 'upload'] }];
      if (k === 'icon') return [{ id: 'color', type: 'color', label: 'Colour' }];
      if (k === 'text') return [
        { id: 'text', type: 'text', label: 'Words', rows: 3, max: 2000 },
        { id: 'size', type: 'range', label: 'Size', min: 6, max: 72, step: 1, unit: 'pt' },
        { id: 'align', type: 'select', label: 'Line up', options: [['left', 'Left', { icon: 'left' }], ['center', 'Centre', { icon: 'centre' }], ['right', 'Right', { icon: 'right' }]] },
        { id: 'bold', type: 'toggle', label: 'Bold' },
        { id: 'font', type: 'select', label: 'Font', options: [['', 'Same as the page', { sample: 'Aa' }]].concat(FONTS.map(function (f) { return [f, f, { sample: 'Aa', font: f }]; })) },
        { id: 'color', type: 'color', label: 'Colour' }
      ];
      if (k === 'shape') return [
        { id: 'shape', type: 'select', label: 'Shape', options: Object.keys(SHAPES).map(function (s) { return [s, { rect: 'Box', round: 'Rounded box', circle: 'Circle', triangle: 'Triangle', star: 'Star', heart: 'Heart' }[s], { sample: SHAPES[s] }]; }) },
        { id: 'look', type: 'select', label: 'Look', options: [['fill', 'Filled in'], ['line', 'Outline only']] },
        { id: 'weight', type: 'range', label: 'Outline thickness', min: 0.2, max: 4, step: 0.1, unit: 'mm', when: function (p) { return p.look === 'line'; } },
        { id: 'color', type: 'color', label: 'Colour' }
      ];
      if (k === 'line') return [
        e.props.sign ? { id: 'label', type: 'text', label: 'Words under the line', max: 80, placeholder: 'Class teacher' } : null,
        { id: 'dash', type: 'select', label: 'Line', options: [['solid', 'Solid'], ['dashed', 'Dashed'], ['dotted', 'Dotted']] },
        { id: 'weight', type: 'range', label: 'Thickness', min: 0.2, max: 3, step: 0.1, unit: 'mm' },
        { id: 'color', type: 'color', label: 'Colour' }
      ];
      if (k === 'seal') return [
        { id: 'name', type: 'text', label: 'Name around the top', max: 80 },
        { id: 'sub', type: 'text', label: 'Words around the bottom', max: 80, placeholder: 'Town, or the year it began' },
        { id: 'logo', type: 'image', label: 'Logo in the middle' },
        { id: 'mark', type: 'text', label: 'Letters in the middle', max: 5, help: 'Shown when there is no logo.', when: function (p) { return !p.logo; } },
        { id: 'color', type: 'color', label: 'Colour', options: ['#1D3A8A', '#16131C', '#7C2D12', '#0F766E', '#6D28D9', '#BE123C'] }
      ];
      return [];
    }
    function showCard(e) {
      if (!e) { if (card) { card = null; selBox.textContent = ''; selBox.hidden = true; } return; }
      if (card && card.id === e.id) {
        /* the same element: only bring its controls up to date (after Undo, a drag), never rebuild under a person's typing */
        if (JSON.stringify(card.obj) !== JSON.stringify(e.props) && !selBox.contains(doc.activeElement)) { card.obj = ctx.clone(e.props); card.form.set(card.obj); }
        card.every.setAttribute('aria-checked', String(!!e.every));
        card.everyRow.hidden = pageCount() < 2;
        return;
      }
      selBox.textContent = '';
      selBox.hidden = false;
      var id = e.id, kind = e.kind, obj = ctx.clone(e.props), host = h('div', { class: 'ms-sel-form' });
      var doneB = h('button', { class: 'btn ms-btn ms-sel-done', text: 'Done' });
      doneB.addEventListener('click', function () { select(''); });
      var every = h('button', { class: 'ms-toggle', role: 'switch', 'aria-checked': String(!!e.every) }, [h('span', { class: 'ms-knob', 'aria-hidden': 'true' }), h('span', { text: 'Show on every page' })]);
      every.addEventListener('click', function () { var on = every.getAttribute('aria-checked') !== 'true'; update(id, function (x) { if (on) x.every = true; else { delete x.every; x.page = selPage; } }); });
      var everyRow = h('div', { class: 'ms-field' }, [every]);
      everyRow.hidden = pageCount() < 2;
      function act(text, ico, cls, fn) { var b = h('button', { class: 'ms-sel-act' + (cls ? ' ' + cls : '') }, [icon(ico), h('span', { text: text })]); b.addEventListener('click', fn); return b; }
      var swap = kind === 'icon' || kind === 'sticker' ? h('button', { class: 'btn ms-wide', text: kind === 'icon' ? 'Choose another icon' : 'Choose another sticker' }) : null;
      if (swap) swap.addEventListener('click', function () {
        ctx.pickImage({ tab: kind === 'icon' ? 'icons' : 'stickers', tabs: [kind === 'icon' ? 'icons' : 'stickers'], title: kind === 'icon' ? 'Choose an icon' : 'Choose a sticker' }).then(function (r) {
          if (r && r.svg) update(id, function (x) { x.props.svg = r.svg; x.props.name = r.name || ''; });
        });
      });
      selBox.appendChild(h('header', { class: 'ms-sel-head' }, [h('span', { class: 'ms-item-ico' }, [icon(ICONS[kind])]), h('div', { class: 'ms-sel-t' }, [h('b', { text: e.kind === 'line' && e.props.sign ? 'Signature line' : NAMES[kind] }), h('small', { text: 'Drag it on the page to move it. Drag a corner to change its size.' })]), doneB]));
      selBox.appendChild(host);
      if (swap) selBox.appendChild(swap);
      selBox.appendChild(everyRow);
      selBox.appendChild(h('div', { class: 'ms-sel-acts', role: 'group', 'aria-label': 'This element' }, [
        act('Duplicate', 'dup', '', function () { duplicate(id); }),
        act('Bring to front', 'front', '', function () { order(id, 1); }),
        act('Send to back', 'back', '', function () { order(id, -1); }),
        act('Delete', 'trash', 'is-del', function () { remove(id); })
      ]));
      card = { id: id, obj: obj, every: every, everyRow: everyRow };
      card.form = ctx.form(host, function () { var cur = find(id); return cur ? controls(cur) : []; }, obj, function (o, key) {
        var cur = find(id); if (!cur) return;
        var next = cleanProps(kind, o);
        card.obj = o;
        update(id, function (x) { x.props = next; }, { tag: 'props:' + id + ':' + key });
      });
    }

    /* ---------- adding ---------- */
    function place(kind, props, w, hgt, where, box) {
      var pp = ctx.paper(), page = Math.min(Math.max(1, ctx.pageNow()), pageCount()), x, y, l = list();
      if (l.length >= 80) { ctx.say('A set of pages can hold 80 added elements.', { bad: true }); return null; }
      w = Math.min(w, pp.w - 16); hgt = Math.min(hgt, pp.h - 16);
      if (box) { x = box.x; y = box.y; w = box.w; hgt = box.h; }
      else if (where === 'tr') { x = pp.w - w - 12; y = 12; }
      else if (where === 'br') { x = pp.w - w - 16; y = pp.h - hgt - 22; }
      else if (where === 'bc') { x = (pp.w - w) / 2; y = pp.h - hgt - 22; }
      else { x = (pp.w - w) / 2; y = (pp.h - hgt) / 2; }
      for (var i = 0; i < 12 && l.some(function (e) { return e.page === page && Math.abs(e.x - x) < 1 && Math.abs(e.y - y) < 1; }); i++) { x -= where === 'tr' || where === 'br' ? 6 : -6; y += 6; }
      var e = clean([{ id: newId(), page: page, x: x, y: y, w: w, h: hgt, rot: 0, kind: kind, props: props }])[0];
      put(l.concat([e]));
      selPage = page;
      select(e.id, page, false);
      ctx.reveal();
      /* bring the new element into view: it may have landed lower on the page than the part on screen */
      Promise.resolve(ctx.relayer()).then(function () { if (frame && frame.scrollIntoView && selId === e.id) frame.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
      ctx.say(NAMES[kind] + ' added. Drag it to move it, drag a corner to change its size.', { done: true });
      return e;
    }
    function fromPick(r, want) {
      if (!r) return null;
      var ratio = r.w && r.h ? r.w / r.h : 1, w, k = r.kind;
      if ((k === 'icon' || k === 'sticker') && r.svg) { w = k === 'icon' ? 16 : 30; return place(k, { svg: r.svg, name: r.name || '' }, w, w / ratio, 'c'); }
      if (!r.key) return null;
      if (k === 'illus' || want === 'illus') { w = 46; return place('illus', { key: r.key }, w, w / ratio, 'c'); }
      w = 60;
      return place('image', { key: r.key, fit: 'cover' }, w, w / ratio, 'c');
    }
    /* add(kind, props) → Promise<element | null>. `kind` is an element kind, or 'sign' for the signature line. */
    function add(kind, props) {
      var p = props || {}, prof = ctx.profile.get(), box = p._box || null;
      if (box) { p = ctx.clone(p); delete p._box; }
      if (kind === 'qr') return Promise.resolve(place('qr', { text: p.text || prof.website || 'https://justedit.io', caption: p.caption || '', color: p.color, look: p.look }, 30, p.caption ? 34.500 : 30, 'tr', box));
      if (kind === 'text') return Promise.resolve(place('text', { text: p.text || 'Your words here', size: p.size || 14, color: p.color, bold: !!p.bold, align: p.align || 'left', font: p.font }, 80, 12, 'c', box));
      if (kind === 'shape') return Promise.resolve(place('shape', { shape: p.shape || 'round', color: p.color || prof.accent || '#3D4DB7', look: p.look || 'fill' }, 40, 28, 'c', box));
      if (kind === 'line') return Promise.resolve(place('line', { color: p.color, weight: p.weight, dash: p.dash }, 80, 4, 'c', box));
      if (kind === 'sign') return Promise.resolve(place('line', { sign: true, label: p.label || (prof.principal ? prof.principal : 'Signature'), color: p.color }, 50, 8, 'br', box));
      if (kind === 'seal') {
        if (!ctx.profile.has() && !p.name) return ctx.profile.open().then(function (saved) { return saved ? add('seal', p) : null; });
        return Promise.resolve(place('seal', { name: p.name || prof.name, sub: p.sub || prof.motto || prof.short || '', mark: p.mark || prof.short.slice(0, 4), logo: p.logo || prof.logo, color: p.color || prof.accent || '#1D3A8A' }, 34, 34, 'br', box));
      }
      if (kind === 'image' || kind === 'illus' || kind === 'icon' || kind === 'sticker') {
        if (p.key || p.svg) return Promise.resolve(fromPick({ kind: kind, key: p.key, svg: p.svg, name: p.name, w: p.w, h: p.h }, kind));
        var tab = { image: 'upload', illus: 'illus', icon: 'icons', sticker: 'stickers' }[kind];
        return ctx.pickImage({ tab: tab, title: 'Add ' + { image: 'a picture', illus: 'an illustration', icon: 'an icon', sticker: 'a sticker' }[kind] }).then(function (r) { return fromPick(r, kind); });
      }
      return Promise.resolve(null);
    }

    return {
      NAMES: NAMES, clean: clean, prepare: prepare, layer: layer, refresh: refresh, add: add, controls: controls,
      select: function (id) { return select(id || '', 0, false); }, selected: function () { return selId; },
      busy: function () { return !!drag || Date.now() - movedAt < 250; },
      remove: remove, duplicate: duplicate, order: order, nudge: nudge,
      destroy: function () {
        dead = true;
        pagesBox.removeEventListener('pointerdown', onDown); pagesBox.removeEventListener('dblclick', onDbl); stage.removeEventListener('pointerdown', onStageDown);
        if (drag) onUp({ type: 'pointercancel' });
        dropFrame();
      }
    };
  };
})(window);
