/* JustEdit mini apps: the design styles (docs/MINIAPPS.md, "Design styles").
   le-mini.js holds the catalogue (LE.mini.STYLES) and fetches this file, with assets/css/mini-styles.css, the first time a
   page uses a style. Here: what a style does to a page. It sets the page's variables (faces and colours), raises the
   margin to what its frame needs, and draws the decoration layer `.mp-decor` behind the content.

   The decoration follows the page rules: real elements in millimetres, inline SVG with colours as attributes, small
   pictures of our own (scripts/build-mini-styles.js draws every one from code), no filters, blend modes, masks or
   clip paths, and no ids (so two pages on one screen can never share a gradient by accident). Every motif sits inside
   the printable area, 8 mm in from each edge, and the strong ones stay in the margin band, off the text; only the paper
   itself (a tone, fibres, marble) covers the whole sheet. The same spec always gives the same decoration. ES2018. */
(function (global) {
  'use strict';
  var M = global.LE && global.LE.mini;
  if (!M || !M.registerLooks) return;
  var S = 8;                                   /* the printable margin, mm */
  var IMG = 'assets/img/mini-styles/';
  var SERIF = { 'Playfair Display': 1, 'Newsreader': 1, 'Cinzel': 1, 'EB Garamond': 1, 'Cormorant Garamond': 1, 'DM Serif Display': 1, 'Fraunces': 1, 'Literata': 1 };

  function r2(v) { return Math.round(v * 100) / 100; }
  function pts(list) { return list.map(function (p) { return r2(p[0]) + ',' + r2(p[1]); }).join(' '); }
  /* colour: turn the hue of a #RRGGBB by `deg`, and set how strong and how light it is (0..1; null keeps it). */
  function hsl(c) {
    var v = M.rgb(c), r = v[0] / 255, g = v[1] / 255, b = v[2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), h = 0, s = 0, l = (mx + mn) / 2, d = mx - mn;
    if (d) { s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
    return [h, s, l];
  }
  function fromHsl(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360;
    function f(p, q, t) { if (t < 0) t += 1; if (t > 1) t -= 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; }
    if (!s) return M.toHex(l * 255, l * 255, l * 255);
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    return M.toHex(f(p, q, h + 1 / 3) * 255, f(p, q, h) * 255, f(p, q, h - 1 / 3) * 255);
  }
  function turn(c, deg, s, l) { var x = hsl(c); return fromHsl(x[0] + deg, s == null ? x[1] : s, l == null ? x[2] : l); }
  function rgba(c, a) { var v = M.rgb(c); return 'rgba(' + v[0] + ',' + v[1] + ',' + v[2] + ',' + r2(a) + ')'; }
  /* deep(c, paper): the colour itself when text in it reads on the paper, else a darker one that does. */
  function deep(c, paper) { var x = c; for (var i = 0; i < 12 && M.contrast(x, paper) < 4.5; i++) x = M.darken(x, 0.12); return x; }

  /* ---------- the layer ---------- */
  function Layer(W, H) {
    var root = M.el('div', 'mp-decor'), tex = M.el('div', 'mp-decor-tex'), safe = M.el('div', 'mp-decor-safe');
    root.setAttribute('aria-hidden', 'true');
    var full = M.svg('svg', { 'class': 'mp-decor-art', viewBox: '0 0 ' + r2(W) + ' ' + r2(H), preserveAspectRatio: 'none', focusable: 'false' });
    var art = M.svg('svg', { 'class': 'mp-decor-art', viewBox: S + ' ' + S + ' ' + r2(W - 2 * S) + ' ' + r2(H - 2 * S), preserveAspectRatio: 'none', focusable: 'false' });
    var under = M.el('div', 'mp-decor-under');
    function shapes(host) {
      var a = {
        add: function (n) { host.appendChild(n); return n; },
        rect: function (x, y, w, h, fill, more) { return a.add(M.svg('rect', Object.assign({ x: r2(x), y: r2(y), width: r2(w), height: r2(h), fill: fill }, more || {}))); },
        circle: function (x, y, r, fill, more) { return a.add(M.svg('circle', Object.assign({ cx: r2(x), cy: r2(y), r: r2(r), fill: fill }, more || {}))); },
        poly: function (list, fill, more) { return a.add(M.svg('polygon', Object.assign({ points: pts(list), fill: fill }, more || {}))); },
        path: function (d, fill, more) { return a.add(M.svg('path', Object.assign({ d: d, fill: fill || 'none' }, more || {}))); },
        line: function (x1, y1, x2, y2, stroke, w, more) { return a.add(M.svg('line', Object.assign({ x1: r2(x1), y1: r2(y1), x2: r2(x2), y2: r2(y2), stroke: stroke, 'stroke-width': r2(w) }, more || {}))); },
        group: function (more) { var g = M.svg('g', more || {}); host.appendChild(g); return shapes(g); }
      };
      return a;
    }
    function place(n, x, y, w, h, off) { n.style.left = r2(x - off) + 'mm'; n.style.top = r2(y - off) + 'mm'; n.style.width = r2(w) + 'mm'; n.style.height = r2(h) + 'mm'; return n; }
    return {
      W: W, H: H, root: root,
      full: shapes(full), art: shapes(art),
      /* a picture in the printable area (x, y, w, h in page millimetres) */
      img: function (name, x, y, w, h, o) {
        var im = M.el('img', 'mp-decor-img'); im.alt = ''; im.decoding = 'sync'; im.draggable = false; im.src = M.root + IMG + name;
        place(im, x, y, w, h, S);
        if (o && o.opacity != null) im.style.opacity = String(o.opacity);
        if (o && o.turn) im.style.transform = 'rotate(' + o.turn + 'deg)';
        under.appendChild(im);
        return im;
      },
      /* a coloured box in the printable area, under the drawing */
      box: function (x, y, w, h, css) { var b = M.el('div', 'mp-decor-box'); place(b, x, y, w, h, S); if (css) Object.keys(css).forEach(function (k) { b.style.setProperty(k, css[k]); }); under.appendChild(b); return b; },
      /* the whole sheet: a tile that repeats, or one picture stretched */
      tile: function (name, mm) { tex.style.backgroundImage = 'url("' + M.root + IMG + name + '")'; tex.style.backgroundSize = mm + 'mm ' + mm + 'mm'; tex.setAttribute('data-tex', M.root + IMG + name); },
      sheet: function (name) { var im = M.el('img', 'mp-decor-sheet'); im.alt = ''; im.decoding = 'sync'; im.draggable = false; im.src = M.root + IMG + name; tex.appendChild(im); },
      round: function (mm) { safe.style.borderRadius = mm + 'mm'; },
      done: function () {
        if (tex.childNodes.length || tex.style.backgroundImage) root.appendChild(tex);
        if (full.childNodes.length) root.appendChild(full);
        if (under.childNodes.length) safe.appendChild(under);
        if (art.childNodes.length) safe.appendChild(art);
        if (safe.childNodes.length) root.appendChild(safe);
        return root;
      }
    };
  }

  /* ---------- the styles ---------- */
  var POP = ['#FFC83D', '#2CC6A0', '#3DA9FC', '#8B5CF6'];
  var LOOKS = {
    'colour-pop': {
      pad: { full: [17, 14, 17, 14], quiet: [15, 12, 15, 12] },
      draw: function (L, c, quiet) {
        var W = L.W, H = L.H, a = L.art, cols = [c.accent].concat(POP), rnd = M.rng(4107), i;
        if (!quiet) {
          var k = Math.min(1, H / 297);                 /* a shorter sheet gets smaller shapes */
          a.circle(S, S, 40 * k, M.mix(POP[0], '#FFFFFF', 0.76));
          a.circle(W - S - 6, H - S - 4, 50 * k, M.mix(POP[1], '#FFFFFF', 0.8));
          a.circle(W - S + 3, H * 0.4, 21 * k, M.mix(POP[2], '#FFFFFF', 0.84));
          a.poly([[S, H - S], [S, H - S - 44 * k], [S + 42 * k, H - S]], M.mix(POP[3], '#FFFFFF', 0.84));
        }
        /* the rainbow bar */
        var n = cols.length, gap = 1.6, w = (W - 2 * S - gap * (n - 1)) / n;
        for (i = 0; i < n; i++) a.rect(S + i * (w + gap), S, w, 3.2, cols[i], { rx: 1.6 });
        /* confetti along the foot */
        var y0 = H - S - 3.6, from = quiet ? W * 0.62 : S + 2, step = 8.4;
        for (var x = from, k = 0; x < W - S - 2; x += step, k++) {
          var col = cols[(k * 3 + 1) % n], y = y0 + (rnd() - 0.5) * 2.4, kind = k % 5, s = 1.25 + rnd() * 0.5, rot = Math.round(rnd() * 80 - 40), xx = x + (rnd() - 0.5) * 2;
          if (kind === 0) a.circle(xx, y, s, col);
          else if (kind === 1) a.poly([[xx, y - s * 1.2], [xx + s * 1.15, y + s * 0.9], [xx - s * 1.15, y + s * 0.9]], col, { transform: 'rotate(' + rot + ' ' + r2(xx) + ' ' + r2(y) + ')' });
          else if (kind === 2) a.path('M' + r2(xx - s * 1.2) + ' ' + r2(y) + 'h' + r2(s * 2.4) + 'M' + r2(xx) + ' ' + r2(y - s * 1.2) + 'v' + r2(s * 2.4), 'none', { stroke: col, 'stroke-width': 0.9, 'stroke-linecap': 'round', transform: 'rotate(' + rot + ' ' + r2(xx) + ' ' + r2(y) + ')' });
          else if (kind === 3) a.rect(xx - s, y - s, s * 2, s * 2, col, { rx: 0.45, transform: 'rotate(' + rot + ' ' + r2(xx) + ' ' + r2(y) + ')' });
          else a.circle(xx, y, s * 0.95, 'none', { stroke: col, 'stroke-width': 0.85 });
        }
      }
    },
    'editorial': {
      pad: { full: [19, 15, 17, 15], quiet: [15, 12, 14, 12] },
      draw: function (L, c, quiet) {
        var W = L.W, H = L.H, a = L.art;
        a.rect(S, S, W - 2 * S, 1.3, c.ink);
        a.rect(S, S, 18, 1.3, c.accent);
        if (quiet) { a.rect(S, H - S - 0.25, W - 2 * S, 0.25, c.ink); return; }
        a.rect(S, S + 2.5, W - 2 * S, 0.25, c.ink);
        a.rect(S, H - S - 3.1, W - 2 * S, 0.25, c.ink);
        a.rect(S, H - S - 0.7, W - 2 * S, 0.7, c.ink);
        a.rect(W - S - 18, H - S - 0.7, 18, 0.7, c.accent);
      }
    },
    'comic': {
      pad: { full: [17, 15, 18, 15], quiet: [15, 13, 15, 13] },
      draw: function (L, c, quiet) {
        var W = L.W, H = L.H, a = L.art, x0 = S + 0.6, y0 = S + 0.6, x1 = W - S - 1.9, y1 = H - S - 1.9;
        var frame = [[x0 + 0.5, y0], [x1, y0 + 0.7], [x1 - 0.6, y1], [x0, y1 - 0.8]];
        function dots(cx, cy, R, col, sx, sy) {
          var p = 2.5, g = a.group({ fill: col });
          for (var j = 0; j * p * 0.5 < R; j++) for (var i = 0; i * p < R; i++) {
            var dx = i * p + (j % 2 ? p / 2 : 0) + 1.6, dy = j * p * 0.5 + 1.4, d = Math.sqrt(dx * dx + dy * dy);
            if (d > R) continue;
            var r = 1.02 * Math.pow(1 - d / R, 0.85);
            if (r > 0.13) g.circle(cx + sx * dx, cy + sy * dy, r, null);
          }
        }
        var k = Math.min(1, H / 297);
        dots(x1, y0, (quiet ? 30 : 46) * k, M.mix(c.accent, '#FFFFFF', 0.5), -1, 1);
        if (!quiet) dots(x0, y1, 46 * k, M.mix('#FFD21F', '#FFFFFF', 0.12), 1, -1);
        /* the panel: a hard shadow, then the ink line */
        if (!quiet) a.poly(frame.map(function (p) { return [p[0] + 1.3, p[1] + 1.3]; }), 'none', { stroke: c.accent, 'stroke-width': 1.1, 'stroke-linejoin': 'miter' });
        a.poly(frame, 'none', { stroke: c.ink, 'stroke-width': quiet ? 0.8 : 1.1, 'stroke-linejoin': 'miter' });
        if (quiet) return;
        function spark(x, y, s, col) { a.path('M' + r2(x) + ' ' + r2(y - s) + 'Q' + r2(x + s * 0.16) + ' ' + r2(y - s * 0.16) + ' ' + r2(x + s) + ' ' + r2(y) + 'Q' + r2(x + s * 0.16) + ' ' + r2(y + s * 0.16) + ' ' + r2(x) + ' ' + r2(y + s) + 'Q' + r2(x - s * 0.16) + ' ' + r2(y + s * 0.16) + ' ' + r2(x - s) + ' ' + r2(y) + 'Q' + r2(x - s * 0.16) + ' ' + r2(y - s * 0.16) + ' ' + r2(x) + ' ' + r2(y - s) + 'Z', col, { stroke: c.ink, 'stroke-width': 0.4, 'stroke-linejoin': 'round' }); }
        spark(x0 + 5.2, y0 + 4.4, 2.5, '#FFD21F'); spark(x0 + 10.2, y0 + 2.9, 1.3, '#FFFFFF');
        spark(x1 - 5.4, y1 - 4.6, 2.5, '#FFD21F'); spark(x1 - 10.4, y1 - 2.9, 1.3, '#FFFFFF');
      }
    },
    'notebook': {
      pad: { full: [17, 14, 16, 25], quiet: [15, 12, 14, 23] },
      draw: function (L, c, quiet) {
        var W = L.W, H = L.H, a = L.art, d = '', v;
        if (!quiet) {
          var grid = M.mix(c.line, '#FFFFFF', 0.52);
          for (v = S + 5; v < W - S - 0.5; v += 5) d += 'M' + r2(v) + ' ' + S + 'V' + r2(H - S);
          for (v = S + 5; v < H - S - 0.5; v += 5) d += 'M' + S + ' ' + r2(v) + 'H' + r2(W - S);
          a.path(d, 'none', { stroke: grid, 'stroke-width': 0.2 });
          a.rect(S + 0.15, S + 0.15, W - 2 * S - 0.3, H - 2 * S - 0.3, 'none', { rx: 3, stroke: c.line, 'stroke-width': 0.3 });
        }
        a.line(21.5, S, 21.5, H - S, M.mix(c.accent, '#FFFFFF', 0.3), 0.35);
        [0.16, 0.5, 0.84].forEach(function (t) {
          var y = S + (H - 2 * S) * t;
          a.circle(14.6, y, 2.7, '#FFFFFF', { stroke: M.mix(c.ink, '#FFFFFF', 0.72), 'stroke-width': 0.3 });
          a.path('M' + r2(14.6 - 2.2) + ' ' + r2(y - 0.6) + 'A2.3 2.3 0 0 1 ' + r2(14.6 + 1.2) + ' ' + r2(y - 2), 'none', { stroke: M.mix(c.ink, '#FFFFFF', 0.5), 'stroke-width': 0.45, 'stroke-linecap': 'round' });
        });
        if (quiet) return;
        /* a strip of paper tape at the top */
        var tape = '#FFD86B', x = W / 2 - 17, g = a.group({ transform: 'rotate(-2.5 ' + r2(W / 2) + ' 11.6)' }), i;
        g.rect(x, 8.8, 34, 5.6, M.mix(tape, '#FFFFFF', 0.2));
        for (i = 0; i < 6; i++) g.poly([[x + 4.2 + i * 5.4, 8.8], [x + 6.6 + i * 5.4, 8.8], [x + 4.2 + i * 5.4, 14.4], [x + 1.8 + i * 5.4, 14.4]], M.mix(tape, '#FFFFFF', 0.6));
      }
    },
    'minimal': {
      pad: { full: [17, 15, 16, 15], quiet: [15, 12, 14, 12] },
      draw: function (L, c, quiet) {
        var W = L.W, H = L.H, a = L.art, i, j;
        a.rect(S, S + 1.9, W - 2 * S, 0.22, c.line);
        a.rect(S, S + 1.4, 14, 1.2, c.accent);
        if (quiet) return;
        a.rect(S, H - S - 2.1, W - 2 * S, 0.22, c.line);
        a.rect(W - S - 14, H - S - 2.6, 14, 1.2, c.ink);
        for (j = 0; j < 2; j++) for (i = 0; i < 6; i++) a.circle(S + 0.5 + i * 2.2, H - S - 6.9 + j * 2.2, 0.36, i === 0 && j === 0 ? c.accent : M.mix(c.ink, '#FFFFFF', 0.55));
      }
    },
    'marble': {
      pad: { full: [19, 17, 19, 17], quiet: [17, 15, 17, 15] },
      draw: function (L, c, quiet) {
        var W = L.W, H = L.H, a = L.art, gold = c.accent;
        if (!quiet) L.sheet('tex-marble.webp');
        function frame(i, n, w) {
          var x0 = S + i, y0 = S + i, x1 = W - S - i, y1 = H - S - i;
          a.path('M' + r2(x0 + n) + ' ' + r2(y0) + 'H' + r2(x1 - n) + 'A' + n + ' ' + n + ' 0 0 0 ' + r2(x1) + ' ' + r2(y0 + n) + 'V' + r2(y1 - n) + 'A' + n + ' ' + n + ' 0 0 0 ' + r2(x1 - n) + ' ' + r2(y1) + 'H' + r2(x0 + n) + 'A' + n + ' ' + n + ' 0 0 0 ' + r2(x0) + ' ' + r2(y1 - n) + 'V' + r2(y0 + n) + 'A' + n + ' ' + n + ' 0 0 0 ' + r2(x0 + n) + ' ' + r2(y0) + 'Z', 'none', { stroke: gold, 'stroke-width': w });
        }
        frame(0.4, 4.2, quiet ? 0.4 : 0.6);
        frame(2.1, 3.1, 0.22);
        [[S + 2.6, S + 2.6], [W - S - 2.6, S + 2.6], [S + 2.6, H - S - 2.6], [W - S - 2.6, H - S - 2.6]].forEach(function (p) {
          a.poly([[p[0], p[1] - 1.15], [p[0] + 1.15, p[1]], [p[0], p[1] + 1.15], [p[0] - 1.15, p[1]]], gold);
        });
      }
    },
    'gradient': {
      pad: { full: [18, 16, 18, 16], quiet: [15, 12, 14, 12] },
      draw: function (L, c, quiet) {
        var W = L.W, H = L.H, a = L.art, A = c.accent, B = c.accent2, C = c.accent3;
        function blob(cx, cy, r, col, o) { L.box(cx - r, cy - r, r * 2, r * 2, { 'background-image': 'radial-gradient(closest-side, ' + rgba(col, o) + ' 0%, ' + rgba(col, o * 0.55) + ' 45%, ' + rgba(col, 0) + ' 100%)' }); }
        function bar(x, y, w, h) { L.box(x, y, w, h, { 'border-radius': r2(h / 2) + 'mm', 'background-image': 'linear-gradient(90deg, ' + A + ' 0%, ' + B + ' 55%, ' + C + ' 100%)' }); }
        if (quiet) {
          blob(W - S - 14, S + 10, 52, B, 0.2);
          bar(S, S, 40, 2.6); bar(W - S - 22, H - S - 2.6, 22, 2.6);
          return;
        }
        L.round(7);
        L.box(S, S, W - 2 * S, H - 2 * S, { 'background-color': M.mix(A, '#FFFFFF', 0.955) });
        blob(S + W * 0.08, S + H * 0.04, W * 0.62, A, 0.3);
        blob(W - S - W * 0.02, H * 0.3, W * 0.5, B, 0.26);
        blob(W * 0.2, H - S - H * 0.02, W * 0.58, C, 0.24);
        blob(W * 0.92, H * 0.96, W * 0.4, A, 0.2);
        /* soft shapes in the margin band */
        a.circle(W - S - 1, H * 0.46, 12, 'none', { stroke: '#FFFFFF', 'stroke-width': 1.3, 'stroke-opacity': 0.75 });
        a.circle(W - S - 4.5, H * 0.46 + 17, 2.6, '#FFFFFF', { 'fill-opacity': 0.6 });
        a.rect(S + 5, H - S - 9, 26, 5, 'none', { rx: 2.5, stroke: '#FFFFFF', 'stroke-width': 1.1, 'stroke-opacity': 0.75 });
        a.circle(S + 38, H - S - 6.5, 2.5, '#FFFFFF', { 'fill-opacity': 0.6 });
      }
    },
    'japanese': {
      pad: { full: [18, 16, 21, 16], quiet: [16, 13, 21, 13] },
      draw: function (L, c, quiet) {
        var W = L.W, H = L.H, a = L.art, i, j;
        /* the ensō: smaller and fainter, tucked into the top corner, so it stays a quiet mark behind a heading block rather than
           a ring through the details beside it (owner review, Dec 2026: it crossed a question paper's maximum marks) */
        if (!quiet) L.img('art-enso.webp', W - S - 50, S + 1, 48, 48, { opacity: 0.075 });
        L.img('art-stroke.webp', S, S + 0.2, quiet ? 38 : 62, quiet ? 4 : 6.6, { opacity: 0.94 });
        /* the seal */
        var sx = W - S - 11.5, sy = H - S - 11, g = a.group({ transform: 'rotate(-4 ' + r2(sx + 4.75) + ' ' + r2(sy + 4.75) + ')' });
        g.rect(sx, sy, 9.5, 9.5, c.accent, { rx: 1.2 });
        g.path('M' + r2(sx + 2) + ' ' + r2(sy + 3) + 'h5.5M' + r2(sx + 4.75) + ' ' + r2(sy + 1.6) + 'v6.3M' + r2(sx + 4.75) + ' ' + r2(sy + 3.2) + 'L' + r2(sx + 1.9) + ' ' + r2(sy + 6.6) + 'M' + r2(sx + 4.75) + ' ' + r2(sy + 3.2) + 'L' + r2(sx + 7.6) + ' ' + r2(sy + 6.6) + 'M' + r2(sx + 3.5) + ' ' + r2(sy + 6.5) + 'h2.5', 'none', { stroke: '#FFFFFF', 'stroke-width': 0.72, 'stroke-linecap': 'round' });
        g.circle(sx + 0.9, sy + 8.2, 0.42, '#FFFFFF'); g.circle(sx + 8.4, sy + 1.2, 0.3, '#FFFFFF'); g.circle(sx + 7.9, sy + 8.6, 0.24, '#FFFFFF');
        if (quiet) return;
        /* waves (seigaiha), fading out to the right */
        var r = 3.4, line = M.mix(c.ink, '#FFFFFF', 0.62), bw = 58, bh = 8.5, by = H - S - bh;
        var wave = M.svg('svg', { x: S, y: r2(by), width: bw, height: bh, viewBox: '0 0 ' + bw + ' ' + bh });
        for (j = 0; j < 5; j++) for (i = -1; i * 2 * r < bw + r; i++) {
          var cx = i * 2 * r + (j % 2 ? r : 0), cy = j * r * 0.5 + 0.6 + r;
          wave.appendChild(M.svg('circle', { cx: r2(cx), cy: r2(cy), r: r, fill: '#FFFFFF', stroke: line, 'stroke-width': 0.2 }));
          wave.appendChild(M.svg('circle', { cx: r2(cx), cy: r2(cy), r: r2(r * 0.66), fill: 'none', stroke: line, 'stroke-width': 0.2 }));
          wave.appendChild(M.svg('circle', { cx: r2(cx), cy: r2(cy), r: r2(r * 0.33), fill: 'none', stroke: line, 'stroke-width': 0.2 }));
        }
        a.add(wave);
        for (i = 0; i < 12; i++) a.rect(S + bw * 0.3 + i * (bw * 0.7 / 12), by - 0.2, bw * 0.7 / 12 + 0.1, bh + 0.4, '#FFFFFF', { 'fill-opacity': r2((i + 1) / 12) });
      }
    },
    'origami': {
      pad: { full: [18, 15, 21, 15], quiet: [16, 12, 21, 12] },
      draw: function (L, c, quiet) {
        var W = L.W, H = L.H, a = L.art, A = c.accent, i;
        var lite = M.mix(A, '#FFFFFF', 0.3), mid = A, dark = M.mix(A, '#000000', 0.22), pale = M.mix(A, '#FFFFFF', 0.55);
        if (!quiet) {
          /* pale facets in two corners */
          var f = function (p, t) { a.poly(p, M.mix(M.mix(A, c.ink, 0.25), '#FFFFFF', t)); };
          var x1 = W - S, y1 = S + 5.2;
          f([[x1, y1], [x1 - 44, y1], [x1 - 30, y1 + 16]], 0.9); f([[x1, y1], [x1 - 30, y1 + 16], [x1 - 8, y1 + 30]], 0.86); f([[x1, y1], [x1 - 8, y1 + 30], [x1, y1 + 52]], 0.92);
          f([[x1 - 44, y1], [x1 - 62, y1], [x1 - 30, y1 + 16]], 0.94); f([[x1 - 30, y1 + 16], [x1 - 22, y1 + 38], [x1 - 8, y1 + 30]], 0.93);
          var x0 = S, y0 = H - S;
          f([[x0, y0], [x0 + 46, y0], [x0 + 28, y0 - 18]], 0.88); f([[x0, y0], [x0 + 28, y0 - 18], [x0 + 6, y0 - 34]], 0.92); f([[x0, y0], [x0 + 6, y0 - 34], [x0, y0 - 56]], 0.86);
          f([[x0 + 46, y0], [x0 + 66, y0], [x0 + 28, y0 - 18]], 0.94); f([[x0 + 28, y0 - 18], [x0 + 18, y0 - 40], [x0 + 6, y0 - 34]], 0.94);
        }
        /* the folded ribbon along the top */
        var h = 5.2, n = Math.round((quiet ? 56 : W - 2 * S) / 13), w = (quiet ? 56 : W - 2 * S) / n, sk = 2.6, tones = [mid, lite, dark, pale];
        for (i = 0; i < n; i++) {
          var tx0 = S + i * w + (i % 2 ? sk : 0), tx1 = S + (i + 1) * w + ((i + 1) % 2 ? sk : 0), bx0 = S + i * w + (i % 2 ? 0 : sk), bx1 = S + (i + 1) * w + ((i + 1) % 2 ? 0 : sk);
          if (i === 0) { tx0 = S; bx0 = S; }
          if (i === n - 1 && !quiet) { tx1 = W - S; bx1 = W - S; }
          a.poly([[tx0, S], [tx1, S], [bx1, S + h], [bx0, S + h]], tones[i % 2 ? (i % 4 === 1 ? 1 : 3) : (i % 4 === 0 ? 0 : 2)]);
        }
        /* a paper crane at the foot */
        var k = 1.08, ox = W - S - 23.5, oy = H - S - 12.6, P = function (list) { return list.map(function (p) { return [ox + p[0] * k, oy + p[1] * k]; }); };
        a.poly(P([[8.9, 6.9], [12.6, 6.9], [16.6, 0.9]]), dark);                    /* the far wing */
        a.poly(P([[11.4, 6.4], [13.3, 7.5], [20.2, 3.1]]), mid);                    /* the tail */
        a.poly(P([[6.9, 7.1], [12.9, 7.1], [9.9, 0]]), lite);                       /* the near wing */
        a.poly(P([[9.9, 0], [12.9, 7.1], [10.9, 7.1]]), mid);
        a.poly(P([[8.5, 6.3], [6.7, 7.5], [2.3, 1.9]]), mid);                       /* the neck */
        a.poly(P([[2.3, 1.9], [0.2, 3.6], [3.3, 3.2]]), dark);                      /* the head */
        a.poly(P([[6.5, 7.1], [10, 7.1], [10, 10.8]]), mid);                        /* the body */
        a.poly(P([[10, 7.1], [13.5, 7.1], [10, 10.8]]), dark);
      }
    },
    'watercolour': {
      pad: { full: [18, 15, 18, 15], quiet: [15, 12, 14, 12] },
      draw: function (L, c, quiet) {
        var W = L.W, H = L.H, a = L.art, A = c.accent, B = c.accent2, C = c.accent3;
        /* Paint is a coloured box; the picture on top is white with a see-through patch in the shape of the wash. */
        function wash(name, x, y, w, h, from, to, deg, rot) {
          L.box(x + 0.4, y + 0.4, w - 0.8, h - 0.8, { 'background-image': 'linear-gradient(' + deg + 'deg, ' + from + ' 0%, ' + to + ' 100%)' });
          L.img(name, x, y, w, h, { turn: rot });
        }
        var ww = Math.min(112, W * 0.56);
        if (quiet) { wash('art-wash-a.webp', S, S, ww * 0.66, ww * 0.42, M.mix(A, '#FFFFFF', 0.62), M.mix(B, '#FFFFFF', 0.7), 115, 0); return; }
        wash('art-wash-a.webp', S, S, ww, ww * 0.64, M.mix(A, '#FFFFFF', 0.56), M.mix(B, '#FFFFFF', 0.64), 115, 0);
        wash('art-wash-b.webp', W - S - ww * 0.9, H - S - ww * 0.58, ww * 0.9, ww * 0.58, M.mix(C, '#FFFFFF', 0.46), M.mix(A, '#FFFFFF', 0.42), 300, 0);
        [[S + ww * 0.92, S + 9, 0.9, A], [S + ww * 0.99, S + 15, 0.5, B], [S + ww * 0.86, S + 19, 0.35, A], [W - S - ww * 0.95, H - S - 8, 0.8, C], [W - S - ww * 1.02, H - S - 14, 0.45, A]].forEach(function (p) {
          a.circle(p[0], p[1], p[2], M.mix(p[3], '#FFFFFF', 0.45));
        });
      }
    },
    'paper': {
      pad: { full: [18, 17, 18, 17], quiet: [15, 13, 15, 13] },
      draw: function (L, c, quiet) {
        var W = L.W, H = L.H, rnd = M.rng(9029), list = [], inset = quiet ? S + 0.6 : S + 1.4, step = 2.6, slow = 0;
        /* a torn edge: a walk round the sheet that wanders a little */
        function side(x0, y0, x1, y1, nx, ny) {
          var len = Math.abs(x1 - x0) + Math.abs(y1 - y0), n = Math.max(4, Math.round(len / step));
          for (var i = 0; i < n; i++) {
            var t = i / n; slow = slow * 0.72 + (rnd() - 0.5) * 0.55;
            var off = Math.max(-0.2, Math.min(1.5, 0.55 + slow + (rnd() - 0.5) * 0.5)) * (i === 0 ? 0.4 : 1);
            list.push([x0 + (x1 - x0) * t + nx * off, y0 + (y1 - y0) * t + ny * off]);
          }
        }
        side(inset, inset, W - inset, inset, 0, 1); side(W - inset, inset, W - inset, H - inset, -1, 0);
        side(W - inset, H - inset, inset, H - inset, 0, -1); side(inset, H - inset, inset, inset, 1, 0);
        var d = 'M' + list.map(function (p) { return r2(p[0]) + ' ' + r2(p[1]); }).join('L') + 'Z';
        if (quiet) { L.art.path(d, 'none', { stroke: c.line, 'stroke-width': 0.3, 'stroke-linejoin': 'round' }); return; }
        L.tile('tex-paper.webp', 64);
        var f = L.full;
        f.path('M0 0H' + r2(W) + 'V' + r2(H) + 'H0Z' + d, '#B79A68', { 'fill-rule': 'evenodd', 'fill-opacity': 0.34 });
        f.path(d, 'none', { stroke: '#7A5E33', 'stroke-opacity': 0.22, 'stroke-width': 0.9, 'stroke-linejoin': 'round', transform: 'translate(0.35 0.45)' });
        f.path(d, 'none', { stroke: '#FFFDF6', 'stroke-opacity': 0.9, 'stroke-width': 0.35, 'stroke-linejoin': 'round' });
      }
    }
  };

  /* ---------- a page in a style ---------- */
  function sides(pad) {
    var a = pad == null ? [12] : (Array.isArray(pad) ? pad : [pad]).map(function (v) { return M.num(v, 12); });
    return a.length === 1 ? [a[0], a[0], a[0], a[0]] : a.length === 2 ? [a[0], a[1], a[0], a[1]] : a.length === 3 ? [a[0], a[1], a[2], a[1]] : a.slice(0, 4);
  }
  function stack(face) { return '"' + face[0] + '", ' + (SERIF[face[0]] ? 'var(--mp-serif)' : 'var(--mp-font)'); }
  /* colours(style, accent, level) → every colour a page in the style uses. */
  function colours(lk, accent, level) {
    var p = lk.palette, paper = level === 'full' ? p.paper : '#FFFFFF', A = M.hex(accent) || p.accent;
    var h = hsl(A), sat = Math.max(h[1], 0.5);
    return { paper: paper, ink: p.ink, muted: p.muted, soft: p.soft, line: p.line, accent: A,
      accent2: turn(A, 48, sat, M.clamp(h[2], 0.42, 0.62)), accent3: turn(A, -58, sat, M.clamp(h[2], 0.42, 0.62)),
      accentInk: M.readable(A, p.ink, '#FFFFFF'), accentSoft: M.mix(A, paper, 0.88), accentDeep: deep(A, paper) };
  }
  function level(v) { return v === 'none' || v === 'quiet' ? v : 'full'; }
  /* page(make, paper, style, { cls, pad, accent, label, decor }) → the .mp-page, dressed. `make` is LE.mini.page. */
  function lookPage(make, pp, lk, o) {
    var lv = level(o.decor), def = LOOKS[lk.id], c = colours(lk, o.accent, lv), pad = o.pad;
    if (def && lv !== 'none') { var min = def.pad[lv], have = sides(o.pad); pad = have.map(function (v, i) { return Math.max(v, min[i]); }); }
    var n = make(pp, { cls: o.cls + ' mp-look mp-look-' + lk.id + ' mp-decor-' + lv, pad: pad, accent: c.accent, label: o.label }), st = n.style;
    st.setProperty('--mp-head-font', stack(lk.fonts.head));
    st.setProperty('--mp-body-font', stack(lk.fonts.body));
    st.setProperty('--mp-hand-font', stack(lk.fonts.hand || lk.fonts.body));
    st.setProperty('--mp-paper', c.paper);
    st.setProperty('--mp-ink', c.ink);
    st.setProperty('--mp-muted', c.muted);
    st.setProperty('--mp-soft', c.soft);
    st.setProperty('--mp-line', c.line);
    st.setProperty('--mp-accent-2', c.accent2);
    st.setProperty('--mp-accent-3', c.accent3);
    st.setProperty('--mp-accent-ink', c.accentInk);
    st.setProperty('--mp-accent-soft', c.accentSoft);
    st.setProperty('--mp-accent-deep', c.accentDeep);
    n.setAttribute('data-look', lk.id);
    if (def && lv !== 'none') { var L = Layer(pp.w, pp.h); def.draw(L, c, lv === 'quiet'); n.appendChild(L.done()); }
    return n;
  }
  var ASSETS = { marble: ['tex-marble.webp'], japanese: ['art-enso.webp', 'art-stroke.webp'], watercolour: ['art-wash-a.webp', 'art-wash-b.webp'], paper: ['tex-paper.webp'] };

  /* ---------- small drawings an app can place itself ----------
     art(name, { w, h, fill, stroke, ink }) → an inline <svg> of that size in mm. Names: 'burst' (a comic star burst to
     put a word on), 'bubble' (a speech bubble), 'seal' (the red seal), 'crane' (the paper crane), 'spark'. */
  function art(name, o) {
    o = o || {};
    var w = M.num(o.w, 30), h = M.num(o.h, name === 'bubble' ? w * 0.7 : w), fill = M.hex(o.fill) || '#FFD21F', ink = M.hex(o.ink) || '#141414', sw = M.num(o.stroke, 0.9), kids = [], i;
    function P(d, f, more) { kids.push(M.svg('path', Object.assign({ d: d, fill: f }, more || {}))); }
    var line = { stroke: ink, 'stroke-width': sw, 'stroke-linejoin': 'round' };
    if (name === 'burst') {
      var n = 14, rnd = M.rng(77), d = '';
      for (i = 0; i < n * 2; i++) { var an = Math.PI * i / n - Math.PI / 2, rr = i % 2 ? 0.33 + rnd() * 0.04 : 0.44 + rnd() * 0.055; d += (i ? 'L' : 'M') + r2(w / 2 + Math.cos(an) * w * rr) + ' ' + r2(h / 2 + Math.sin(an) * h * rr); }
      P(d + 'Z', ink, { transform: 'translate(' + r2(sw * 1.2) + ' ' + r2(sw * 1.2) + ')' });
      P(d + 'Z', fill, line);
    } else if (name === 'bubble') {
      var bh = h * 0.78, q = Math.min(bh / 2, w * 0.2);
      P('M' + r2(q + sw) + ' ' + sw + 'H' + r2(w - q - sw) + 'Q' + r2(w - sw) + ' ' + sw + ' ' + r2(w - sw) + ' ' + r2(q + sw) + 'V' + r2(bh - q) + 'Q' + r2(w - sw) + ' ' + r2(bh) + ' ' + r2(w - q - sw) + ' ' + r2(bh) + 'H' + r2(w * 0.36) + 'L' + r2(w * 0.16) + ' ' + r2(h - sw) + 'L' + r2(w * 0.22) + ' ' + r2(bh) + 'H' + r2(q + sw) + 'Q' + sw + ' ' + r2(bh) + ' ' + sw + ' ' + r2(bh - q) + 'V' + r2(q + sw) + 'Q' + sw + ' ' + sw + ' ' + r2(q + sw) + ' ' + sw + 'Z', M.hex(o.fill) || '#FFFFFF', line);
    } else if (name === 'seal') {
      var u = w / 9.5;
      kids.push(M.svg('rect', { x: 0, y: 0, width: r2(w), height: r2(w), rx: r2(1.2 * u), fill: M.hex(o.fill) || '#C23B2A' }));
      P('M' + r2(2 * u) + ' ' + r2(3 * u) + 'h' + r2(5.5 * u) + 'M' + r2(4.75 * u) + ' ' + r2(1.6 * u) + 'v' + r2(6.3 * u) + 'M' + r2(4.75 * u) + ' ' + r2(3.2 * u) + 'L' + r2(1.9 * u) + ' ' + r2(6.6 * u) + 'M' + r2(4.75 * u) + ' ' + r2(3.2 * u) + 'L' + r2(7.6 * u) + ' ' + r2(6.6 * u) + 'M' + r2(3.5 * u) + ' ' + r2(6.5 * u) + 'h' + r2(2.5 * u), 'none', { stroke: '#FFFFFF', 'stroke-width': r2(0.72 * u), 'stroke-linecap': 'round' });
      h = w;
    } else if (name === 'crane') {
      var A = M.hex(o.fill) || '#E0533D', k = w / 20.4, T = function (list, f) { kids.push(M.svg('polygon', { points: pts(list.map(function (p) { return [p[0] * k, p[1] * k]; })), fill: f })); };
      var lite = M.mix(A, '#FFFFFF', 0.3), dark = M.mix(A, '#000000', 0.22);
      T([[8.9, 6.9], [12.6, 6.9], [16.6, 0.9]], dark); T([[11.4, 6.4], [13.3, 7.5], [20.2, 3.1]], A); T([[6.9, 7.1], [12.9, 7.1], [9.9, 0]], lite); T([[9.9, 0], [12.9, 7.1], [10.9, 7.1]], A);
      T([[8.5, 6.3], [6.7, 7.5], [2.3, 1.9]], A); T([[2.3, 1.9], [0.2, 3.6], [3.3, 3.2]], dark); T([[6.5, 7.1], [10, 7.1], [10, 10.8]], A); T([[10, 7.1], [13.5, 7.1], [10, 10.8]], dark);
      h = 10.8 * k;
    } else {
      var s = w / 2 - sw;
      P('M' + r2(w / 2) + ' ' + r2(sw) + 'Q' + r2(w / 2 + s * 0.16) + ' ' + r2(w / 2 - s * 0.16) + ' ' + r2(w - sw) + ' ' + r2(w / 2) + 'Q' + r2(w / 2 + s * 0.16) + ' ' + r2(w / 2 + s * 0.16) + ' ' + r2(w / 2) + ' ' + r2(w - sw) + 'Q' + r2(w / 2 - s * 0.16) + ' ' + r2(w / 2 + s * 0.16) + ' ' + r2(sw) + ' ' + r2(w / 2) + 'Q' + r2(w / 2 - s * 0.16) + ' ' + r2(w / 2 - s * 0.16) + ' ' + r2(w / 2) + ' ' + r2(sw) + 'Z', fill, line);
      h = w;
    }
    var out = M.svg('svg', { 'class': 'mp-art mp-art-' + name, viewBox: '0 0 ' + r2(w + (name === 'burst' ? sw * 1.2 : 0)) + ' ' + r2(h + (name === 'burst' ? sw * 1.2 : 0)), focusable: 'false', 'aria-hidden': 'true' }, kids);
    out.style.width = r2(w) + 'mm'; out.style.height = r2(h) + 'mm';
    return out;
  }

  M.lookArt = art;
  M.lookColours = function (id, accent, decor) { var lk = M.style(id); return lk ? colours(lk, accent, level(decor)) : null; };
  M.registerLooks({
    page: lookPage,
    /* the pictures a style needs, as paths from the site root: loaded before the app draws */
    assets: function (lk) { return (ASSETS[lk.id] || []).map(function (n) { return IMG + n; }); },
    art: art, colours: colours, margin: function (id, decor) { var d = LOOKS[id], lv = level(decor); return d && lv !== 'none' ? d.pad[lv].slice() : null; }
  });
})(typeof window !== 'undefined' ? window : globalThis);
