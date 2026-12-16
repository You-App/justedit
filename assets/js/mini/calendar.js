/* JustEdit mini app: Calendar maker (docs/MINIAPPS.md). Page: /calendar-maker/.
   Seven kinds of printable calendar from one set of settings: a month to a page, a photo calendar, a year at a glance,
   a month with notes, three months to a page, a planner page and a one-line-a-day list for rosters.
   Every size is worked out from the paper in millimetres, so nothing is measured except the fit of the big heading.
   No clock is read: the year is a setting. No holiday lists are shipped: people type their own dates. ES2018. */
(function () {
  'use strict';
  var M = window.LE && window.LE.mini;
  if (!M) return;

  var PT = 72 / 25.4;                                  /* points in a millimetre */
  var WHITE = '#FFFFFF';
  var LANGS = [['en', 'English'], ['hi', 'हिन्दी (Hindi)'], ['mr', 'मराठी (Marathi)'], ['bn', 'বাংলা (Bengali)'], ['ta', 'தமிழ் (Tamil)'],
    ['te', 'తెలుగు (Telugu)'], ['gu', 'ગુજરાતી (Gujarati)'], ['ar', 'العربية (Arabic)'], ['es', 'Español (Spanish)'], ['fr', 'Français (French)'],
    ['de', 'Deutsch (German)'], ['pt', 'Português (Portuguese)'], ['id', 'Bahasa Indonesia']];
  var LATIN = { en: 1, es: 1, fr: 1, de: 1, pt: 1, id: 1 };
  var LANG_FONT = { hi: 'Noto Sans Devanagari', mr: 'Noto Sans Devanagari', bn: 'Noto Sans Bengali', ta: 'Noto Sans Tamil', te: 'Noto Sans Telugu', gu: 'Noto Sans Gujarati', ar: 'Noto Sans Arabic' };
  var SCRIPTS = [[/[\u0900-\u097F]/, 'Noto Sans Devanagari'], [/[\u0980-\u09FF]/, 'Noto Sans Bengali'], [/[\u0A80-\u0AFF]/, 'Noto Sans Gujarati'],
    [/[\u0B80-\u0BFF]/, 'Noto Sans Tamil'], [/[\u0C00-\u0C7F]/, 'Noto Sans Telugu'], [/[\u0600-\u06FF]/, 'Noto Sans Arabic']];
  var FONTS = ['Inter', 'Poppins', 'Outfit', 'Montserrat', 'Nunito', 'Jost', 'Oswald', 'Fraunces', 'Playfair Display', 'Lora', 'Roboto Slab', 'Fredoka', 'Baloo 2', 'Caveat'];
  var WEEK_START = { sun: 0, mon: 1, sat: 6 };
  var WEEKEND = { satsun: [6, 0], sun: [0], frisat: [5, 6] };
  var KINDS = ['holiday', 'birthday', 'event'];
  var NUM_SIZE = { small: 0.15, medium: 0.21, large: 0.3, huge: 0.46 };
  var PER_PAGE = { month: 1, photo: 1, notes: 1, planner: 1, list: 1, quarter: 3, year: 12 };
  var EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var SAMPLE_PHOTOS = ['garden-01', 'nature-01', 'travel-01', 'sky-01', 'people-01', 'still-01', 'garden-03', 'travel-04', 'nature-02', 'sky-03', 'street-01', 'arch-01'];
  var PHOTO_TABS = ['upload', 'samples', 'stock', 'illus'];
  /* "A new colour every month": twelve strong colours that print well and stay apart from each other */
  var RAINBOW = ['#1C64D1', '#D6336C', '#2B8A3E', '#E8590C', '#7048E8', '#0C8599', '#C92A2A', '#D97706', '#5C940D', '#AE3EC9', '#1971C2', '#087F5B'];
  /* Design styles that suit a calendar. Notebook is left out: squared paper fights with the grid of days. */
  var STYLE_IDS = ['editorial', 'minimal', 'japanese', 'origami', 'watercolour', 'paper', 'marble', 'gradient', 'colour-pop', 'comic'];
  var DECOR = ['full', 'quiet', 'none'];
  /* What a style changes when it is chosen (one Undo step, and everything can be changed back): the day boxes and the
     heading that show the style at its best. */
  var LOOK_FIT = {
    editorial: { cell: 'lines', header: 'plain' }, minimal: { cell: 'lines', header: 'plain' }, japanese: { cell: 'lines', header: 'centre', shade: false, miniMonths: false },
    origami: { cell: 'open', header: 'plain' }, watercolour: { cell: 'open', header: 'centre', miniMonths: false, neighbours: false }, paper: { cell: 'dots', header: 'plain' },
    marble: { cell: 'boxed', header: 'centre' }, gradient: { cell: 'open', header: 'band' }, 'colour-pop': { cell: 'open', header: 'band' }, comic: { cell: 'boxed', header: 'band' }
  };
  function onLook(spec, style) {
    var fit = style && LOOK_FIT[style.id], out = {};
    if (!fit) return out;
    Object.keys(fit).forEach(function (k) { if (!(k === 'header' && spec.header === 'number')) out[k] = fit[k]; });
    return out;
  }

  /* ---------- small helpers ---------- */
  function r2(v) { return Math.round(v * 100) / 100; }
  function mm(v) { return r2(v) + 'mm'; }
  function pt(v) { return Math.round(v * 10) / 10 + 'pt'; }
  function p2(v) { return v < 10 ? '0' + v : '' + v; }
  function utc(y, m, d) { return new Date(Date.UTC(y, m, d)); }
  function dowOf(y, m, d) { return utc(y, m, d).getUTCDay(); }
  function dimOf(y, m) { return utc(y, m + 1, 0).getUTCDate(); }
  function cap(t) { t = String(t || ''); return t ? t.charAt(0).toLocaleUpperCase() + t.slice(1) : t; }
  function undot(t) { return String(t || '').replace(/\.$/, ''); }
  function add(parent) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) parent.appendChild(arguments[i]); return parent; }

  /* The months a calendar covers, in order: { y, m (0 to 11), i }. */
  function monthsOf(s) {
    var out = [], m0 = (parseInt(s.firstMonth, 10) || 1) - 1, n = M.clamp(Math.round(s.months) || 1, 1, 18);
    for (var i = 0; i < n; i++) { var t = m0 + i; out.push({ y: s.year + Math.floor(t / 12), m: t % 12, i: i }); }
    return out;
  }
  function shift(mo, by) { var t = mo.y * 12 + mo.m + by; return { y: Math.floor(t / 12), m: ((t % 12) + 12) % 12 }; }
  function yearLabel(list) {
    var a = list[0].y, b = list[list.length - 1].y;
    return a === b ? String(a) : a + '-' + (Math.floor(a / 100) === Math.floor(b / 100) ? p2(b % 100) : b);
  }
  /* The weeks of a month as a flat list of day cells, from the chosen first day of the week. */
  function weeksOf(mo, ws) {
    var lead = (dowOf(mo.y, mo.m, 1) - ws + 7) % 7, dim = dimOf(mo.y, mo.m), rows = Math.ceil((lead + dim) / 7), cells = [];
    for (var i = 0; i < rows * 7; i++) {
      var t = utc(mo.y, mo.m, i - lead + 1);
      cells.push({ y: t.getUTCFullYear(), m: t.getUTCMonth(), d: t.getUTCDate(), dow: t.getUTCDay(), out: t.getUTCMonth() !== mo.m });
    }
    return { rows: rows, cells: cells };
  }
  function isoWeek(c) {
    var t = utc(c.y, c.m, c.d), day = (t.getUTCDay() + 6) % 7;
    t.setUTCDate(t.getUTCDate() - day + 3);
    var first = utc(t.getUTCFullYear(), 0, 4);
    return 1 + Math.round(((t - first) / 86400000 - 3 + ((first.getUTCDay() + 6) % 7)) / 7);
  }
  /* Monday weeks are numbered the ISO way; Sunday and Saturday weeks count from the week that holds 1 January. */
  function weekNo(first, last, ws) {
    if (ws === 1) return isoWeek(first);
    var off = (dowOf(last.y, 0, 1) - ws + 7) % 7, doy = (Date.UTC(last.y, last.m, last.d) - Date.UTC(last.y, 0, 1)) / 86400000;
    return Math.floor((doy + off) / 7) + 1;
  }

  /* Dates to mark: one lookup for a day, holidays first. */
  function markIndex(s) {
    var exact = {}, yearly = {};
    s.dates.forEach(function (e, n) {
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(e.date);
      if (!m || !M.date(e.date)) return;
      var it = { label: String(e.label || '').replace(/\s+/g, ' ').trim(), kind: KINDS.indexOf(e.kind) >= 0 ? e.kind : 'event', n: n };
      var map = e.yearly ? yearly : exact, key = e.yearly ? m[2] + '-' + m[3] : e.date;
      (map[key] = map[key] || []).push(it);
    });
    return function (y, m, d) {
      var md = p2(m + 1) + '-' + p2(d), a = exact[y + '-' + md], b = yearly[md];
      if (!a && !b) return [];
      return (a || []).concat(b || []).sort(function (p, q) { return KINDS.indexOf(p.kind) - KINDS.indexOf(q.kind) || p.n - q.n; });
    };
  }
  function monthMarks(ctx, mo) {
    var out = [], dim = dimOf(mo.y, mo.m);
    for (var d = 1; d <= dim; d++) ctx.marks(mo.y, mo.m, d).forEach(function (it) { if (it.label) out.push({ y: mo.y, m: mo.m, d: d, kind: it.kind, label: it.label, n: it.n }); });
    return out;
  }

  /* Moon phases, worked out (Meeus, "Astronomical Algorithms", chapter 49): the day, in universal time, of each new moon,
     first quarter, full moon and last quarter. Returns { 'y-m-d': 0 | 1 | 2 | 3 }. */
  function moonPhases(list) {
    var out = {}, first = list[0], k0 = Math.floor((first.y + first.m / 12 - 2000) * 12.3685) - 2, n = Math.ceil(list.length * 1.04) + 5, rad = Math.PI / 180, sin = Math.sin, cos = Math.cos;
    for (var i = 0; i < n; i++) {
      for (var ph = 0; ph < 4; ph++) {
        var k = k0 + i + ph / 4, T = k / 1236.85, T2 = T * T;
        var jd = 2451550.09766 + 29.530588861 * k + 0.00015437 * T2 - 0.00000015 * T2 * T;
        var E = 1 - 0.002516 * T - 0.0000074 * T2;
        var S = (2.5534 + 29.1053567 * k - 0.0000014 * T2) * rad, L = (201.5643 + 385.81693528 * k + 0.0107582 * T2) * rad;
        var F = (160.7108 + 390.67050284 * k - 0.0016118 * T2) * rad, O = (124.7746 - 1.56375588 * k + 0.0020672 * T2) * rad, c;
        if (ph === 0 || ph === 2) {
          var a = ph === 0 ? [-0.4072, 0.17241, 0.01608, 0.01039, 0.00739, -0.00514, 0.00208] : [-0.40614, 0.17302, 0.01614, 0.01043, 0.00734, -0.00515, 0.00209];
          c = a[0] * sin(L) + a[1] * E * sin(S) + a[2] * sin(2 * L) + a[3] * sin(2 * F) + a[4] * E * sin(L - S) + a[5] * E * sin(L + S) + a[6] * E * E * sin(2 * S) -
            0.00111 * sin(L - 2 * F) - 0.00057 * sin(L + 2 * F) + 0.00056 * E * sin(2 * L + S) - 0.00042 * sin(3 * L) + 0.00042 * E * sin(S + 2 * F) +
            0.00038 * E * sin(S - 2 * F) - 0.00024 * E * sin(2 * L - S) - 0.00017 * sin(O);
        } else {
          c = -0.62801 * sin(L) + 0.17172 * E * sin(S) - 0.01183 * E * sin(L + S) + 0.00862 * sin(2 * L) + 0.00804 * sin(2 * F) + 0.00454 * E * sin(L - S) +
            0.00204 * E * E * sin(2 * S) - 0.0018 * sin(L - 2 * F) - 0.0007 * sin(L + 2 * F) - 0.0004 * sin(3 * L) - 0.00034 * E * sin(2 * L - S) +
            0.00032 * E * sin(S + 2 * F) + 0.00032 * E * sin(S - 2 * F) - 0.00028 * E * E * sin(L + 2 * S) + 0.00027 * E * sin(2 * L + S) - 0.00017 * sin(O);
          var w = 0.00306 - 0.00038 * E * cos(S) + 0.00026 * cos(L) - 0.00002 * cos(L - S) + 0.00002 * cos(L + S) + 0.00002 * cos(2 * F);
          c += ph === 1 ? w : -w;
        }
        var t = new Date(Math.round((jd + c - 2440587.5) * 86400000));
        out[t.getUTCFullYear() + '-' + t.getUTCMonth() + '-' + t.getUTCDate()] = ph;
      }
    }
    return out;
  }
  function moonIcon(ctx, ph, size) {
    var svg = ctx.env.svg, ink = '#3F3B4A', kids = [svg('circle', { cx: 10, cy: 10, r: 8.4, fill: ph === 0 ? ink : WHITE, stroke: ink, 'stroke-width': 1.5 })];
    if (ph === 1) kids.push(svg('path', { d: 'M10 1.6 A8.4 8.4 0 0 0 10 18.4 Z', fill: ink }));
    if (ph === 3) kids.push(svg('path', { d: 'M10 1.6 A8.4 8.4 0 0 1 10 18.4 Z', fill: ink }));
    return svg('svg', { 'class': 'cal-moon', viewBox: '0 0 20 20', width: mm(size), height: mm(size), 'aria-hidden': 'true' }, kids);
  }

  /* ---------- parts ---------- */
  /* A small month: a name, seven letters and the dates. Its type size is set on the root, so it scales as one piece. */
  function mini(ctx, mo, o) {
    var el = ctx.env.el, s = ctx.s, W = weeksOf(mo, ctx.ws);
    var root = el('div', 'cal-mini' + (ctx.rtl ? ' cal-rtl' : '') + (o.cls ? ' ' + o.cls : ''));
    root.style.fontSize = pt(o.fs);
    if (o.w) root.style.width = mm(o.w);
    if (o.h) root.style.height = mm(o.h);
    if (o.title !== false) {
      var t = el('div', 'cal-mini-t', ctx.mLong[mo.m] + (o.year ? ' ' + mo.y : ''));
      t.style.fontSize = pt(o.titlePt || o.fs * 1.08);
      root.appendChild(t);
    }
    var dn = el('div', 'cal-mini-dn');
    for (var i = 0; i < 7; i++) dn.appendChild(el('span', ctx.we[(ctx.ws + i) % 7] ? 'cal-mwe' : '', ctx.dNarrow[i]));
    root.appendChild(dn);
    var g = el('div', 'cal-mini-g');
    g.style.gridTemplateRows = 'repeat(' + (o.rows || 6) + ', minmax(0, 1fr))';
    W.cells.forEach(function (c) {
      if (c.out) { g.appendChild(el('span', 'cal-mini-c')); return; }
      var cell = el('span', 'cal-mini-c' + (ctx.we[c.dow] ? ' cal-mwe' : ''));
      var marks = o.marks ? ctx.marks(c.y, c.m, c.d) : [];
      if (marks.length) {
        var b = el('b', 'cal-mini-mk cal-k-' + marks[0].kind, c.d);
        b.style.width = b.style.height = pt(o.fs * 1.55);
        cell.appendChild(b);
      } else cell.textContent = String(c.d);
      g.appendChild(cell);
    });
    root.appendChild(g);
    if (ctx.s.rainbow) paint(root, ctx.colOf(mo));
    return root;
  }

  /* The heading of a page. Four looks; a short one (compact) for pages where a photo takes the room. */
  function head(ctx, o) {
    var el = ctx.env.el, st = o.style || ctx.s.header, hh = o.hh, k = ctx.k;
    if (st === 'number' && !o.num) st = 'plain';
    var h = el('div', 'cal-head cal-hd-' + st + (o.compact ? ' cal-hd-compact' : ''));
    h.style.height = mm(hh);
    var overPt = M.clamp(8.5 * k, 7, 12), line, bigPt;
    if (o.compact) {
      bigPt = hh * PT * (st === 'band' ? 0.5 : 0.6);
      line = el('div', 'cal-hd-line');
      if (st === 'number') add(line, el('span', 'cal-hd-no', o.num));
      add(line, el('span', 'cal-hd-big', o.big));
      var title = overLine(ctx, 'cal-hd-over'), yr = el('div', 'cal-hd-yr', o.small || '');
      title.style.fontSize = pt(overPt);
      yr.style.fontSize = pt(bigPt * (st === 'centre' ? 0.62 : 1));
      var inner = el('div', 'cal-hd-in');
      if (st === 'centre') add(inner, title, line, yr); else add(inner, line, title, yr);
      h.appendChild(inner);
    } else {
      var minis = o.minis && (hh - (st === 'band' ? 5 * k : 0)) / 8 >= 2.55 && ctx.W >= 125 ? o.minis : null;
      var mw = M.clamp(30 * k, 25, 46), mfs = M.clamp((hh - (st === 'band' ? 5 * k : 0)) / 8 * 0.74 * PT, 7, 10);
      var main = el('div', 'cal-hd-main'), over = overLine(ctx, 'cal-hd-over');
      over.style.fontSize = pt(overPt);
      line = el('div', 'cal-hd-line');
      if (st === 'number') {
        var no = el('div', 'cal-hd-no', o.num);
        no.style.fontSize = pt(hh * PT * 0.8);
        h.appendChild(no);
        bigPt = hh * PT * 0.34;
        add(line, el('span', 'cal-hd-big', o.big));
        var sub = overLine(ctx, 'cal-hd-sub', o.small);
        sub.style.fontSize = pt(M.clamp(11 * k, 8, 16));
        add(main, line, sub);
      } else if (st === 'centre') {
        bigPt = hh * PT * 0.37;
        add(line, el('span', 'cal-hd-big', o.big));
        var yr2 = el('div', 'cal-hd-yr', o.small || '');
        yr2.style.fontSize = pt(M.clamp(11.5 * k, 8, 17));
        add(main, o.over ? over : null, line, o.small ? yr2 : null);
      } else {
        bigPt = hh * PT * (st === 'band' ? 0.37 : 0.42);
        add(line, el('span', 'cal-hd-big', o.big), o.small ? el('span', 'cal-hd-small', o.small) : null);
        add(main, o.over ? over : null, line);
      }
      if (minis && st === 'centre') h.appendChild(mini(ctx, minis[0], { fs: mfs, w: mw, h: hh }));
      h.appendChild(main);
      if (minis && st === 'centre') h.appendChild(mini(ctx, minis[1], { fs: mfs, w: mw, h: hh }));
      else if (minis) {
        var side = el('div', 'cal-hd-side'), mh = hh - (st === 'band' ? 5 * k : 0);
        add(side, mini(ctx, minis[0], { fs: mfs, w: mw, h: mh }), mini(ctx, minis[1], { fs: mfs, w: mw, h: mh }));
        h.appendChild(side);
      }
    }
    line.style.fontSize = pt(bigPt);
    ctx.fits.push([line, bigPt, Math.max(9, bigPt * 0.4)]);
    if (ctx.indent && !o.compact) h.style.marginLeft = mm(ctx.indent);
    if (ctx.crest) {
      var cr = el('img', 'cal-crest');
      cr.alt = '';
      cr.src = ctx.crest;
      cr.style.height = cr.style.width = mm(o.compact ? hh * 0.86 : Math.min(hh * 0.74, 24 * k));
      h.insertBefore(cr, h.firstChild);
    }
    return h;
  }
  /* The small line over the month: the title, or on a school calendar the school's name and the title. Each part is its
     own node, so a click on the page edits the right setting. */
  function overText(ctx) {
    var s = ctx.s, t = s.title.replace(/\s+/g, ' ').trim(), n = s.school ? s.schoolName.replace(/\s+/g, ' ').trim() : '';
    return [n, t].filter(Boolean).join('  ·  ');
  }
  function overLine(ctx, cls, before) {
    var el = ctx.env.el, s = ctx.s, box = el('div', cls), parts = [];
    if (before) parts.push(el('span', 'cal-ov-b', before));
    if (s.school && s.schoolName.trim()) parts.push(edit(ctx, el('span', 'cal-ov', s.schoolName), 'schoolName', { max: 120 }));
    if (s.title.trim() || !parts.length) parts.push(edit(ctx, el('span', 'cal-ov', s.title), 'title', { max: 120 }));
    parts.forEach(function (n, i) { if (i) box.appendChild(el('span', 'cal-ov-sep', '  ·  ')); box.appendChild(n); });
    return box;
  }
  function edit(ctx, node, path, o) { return ctx.env.edit ? ctx.env.edit(node, path, o) : node; }
  function monthHead(ctx, mo, o) {
    o = o || {};
    return head(ctx, { big: ctx.mLong[mo.m], small: String(mo.y), over: overText(ctx), num: p2(mo.m + 1), hh: o.hh, compact: o.compact,
      minis: o.minis && ctx.s.miniMonths ? [shift(mo, -1), shift(mo, 1)] : null });
  }

  /* The big month: day names and a grid of day boxes that fills the box it is given (o.w by o.h millimetres). */
  function grid(ctx, mo, o) {
    var s = ctx.s, el = ctx.env.el, k = ctx.k, sc = o.scale || 1;
    var wkW = s.weekNumbers ? Math.max(4.6, 6 * k * sc) : 0, gapX = ctx.gapX * sc;
    var cW = (o.w - wkW - 6 * gapX) / 7;
    var dnPt = M.clamp(8.5 * k * sc, 7, 11.5), dnH = dnPt / PT * 2.1;
    var W = weeksOf(mo, ctx.ws), rows = W.rows;
    var cH6 = (o.h - dnH) / 6, cH = (o.h - dnH) / rows, base = Math.max(4, Math.min(cW, cH6));
    var numPt = M.clamp(base * NUM_SIZE[s.numSize] * PT, 8, 150), evPt = M.clamp(7.6 * k, 7, 10);
    var pad = M.clamp(base * 0.075, 0.6, 2.6), lineH = evPt / PT * 1.22;
    var fit = Math.floor((cH - 2 * pad - numPt / PT * 1.04 - 0.5) / lineH);
    var labels = o.labels !== false && fit >= 1 && cW >= 13;
    var names = cW >= 31 ? ctx.dLong : cW >= 8.5 ? ctx.dShort : ctx.dNarrow;

    var root = el('div', 'cal-m' + (ctx.rtl ? ' cal-rtl' : ''));
    if (o.fixed) { root.style.height = mm(o.h); root.style.flex = 'none'; }
    root.style.setProperty('--cal-num', pt(numPt));
    root.style.setProperty('--cal-ev', pt(evPt));
    root.style.setProperty('--cal-cp', mm(pad));
    root.style.setProperty('--cal-gx', mm(gapX));
    var dn = el('div', 'cal-dn'), dng = el('div', 'cal-dng'), i;
    dn.style.height = mm(dnH);
    dn.style.fontSize = pt(dnPt);
    if (wkW) { var sp = el('span', 'cal-wkh'); sp.style.width = mm(wkW); dn.appendChild(sp); }
    for (i = 0; i < 7; i++) dng.appendChild(el('span', 'cal-dname' + (ctx.we[(ctx.ws + i) % 7] ? ' cal-we' : ''), names[i]));
    dn.appendChild(dng);
    var gw = el('div', 'cal-gw'), g = el('div', 'cal-g');
    g.style.gridTemplateRows = 'repeat(' + rows + ', minmax(0, 1fr))';
    if (wkW) {
      var wks = el('div', 'cal-wks');
      wks.style.width = mm(wkW);
      wks.style.fontSize = pt(M.clamp(7 * k * sc, 7, 9));
      for (i = 0; i < rows; i++) wks.appendChild(el('span', 'cal-wkn', weekNo(W.cells[i * 7], W.cells[i * 7 + 6], ctx.ws)));
      gw.appendChild(wks);
    }
    var moonSize = M.clamp(numPt / PT * 0.62, 2.2, 4.2);
    W.cells.forEach(function (c) {
      var we = ctx.we[c.dow];
      if (c.out && !s.neighbours) { g.appendChild(el('div', 'cal-c cal-blank' + (we ? ' cal-we' : ''))); return; }
      var marks = c.out ? [] : ctx.marks(c.y, c.m, c.d), hol = marks.some(function (x) { return x.kind === 'holiday'; });
      var cell = el('div', 'cal-c' + (c.out ? ' cal-out' : '') + (we ? ' cal-we' : '') + (hol ? ' cal-hol' : ''));
      var top = el('div', 'cal-top');
      top.appendChild(el('span', 'cal-n', c.d));
      var named = labels ? marks.filter(function (x) { return x.label; }) : [], bare = marks.length - named.length;
      if (bare) {
        var dots = el('span', 'cal-dots');
        marks.forEach(function (x) { if (!labels || !x.label) dots.appendChild(el('i', 'cal-dot cal-k-' + x.kind)); });
        top.appendChild(dots);
      }
      if (ctx.moon && !c.out) { var ph = ctx.moon[c.y + '-' + c.m + '-' + c.d]; if (ph != null) top.appendChild(moonIcon(ctx, ph, moonSize)); }
      cell.appendChild(top);
      if (named.length) {
        var ev = el('div', 'cal-ev'), show = named.length > fit ? named.slice(0, Math.max(1, fit - 1)) : named;
        show.forEach(function (x) {
          var e = el('div', 'cal-e cal-k-' + x.kind + (named.length === 1 && fit >= 2 ? ' cal-e-wrap' : ''));
          if (named.length === 1 && fit >= 2) e.style.maxHeight = mm(Math.min(fit, 3) * lineH);
          add(e, el('i', 'cal-dot'), edit(ctx, el('span', 'cal-e-t', x.label), 'dates.' + x.n + '.label', { max: 80 }));
          ev.appendChild(e);
        });
        if (show.length < named.length && fit >= 2) ev.appendChild(el('div', 'cal-e cal-e-more', '+' + (named.length - show.length)));
        cell.appendChild(ev);
      }
      g.appendChild(cell);
    });
    gw.appendChild(g);
    return add(root, dn, gw);
  }

  /* A list of the month's marked dates. Fixed row heights, so its height is known before it is drawn. */
  function datesBox(ctx, items, o) {
    var el = ctx.env.el, cols = o.cols || 1, max = cols * o.lines;
    var shown = items.length > max ? items.slice(0, max - 1) : items, n = shown.length + (shown.length < items.length ? 1 : 0);
    var rows = Math.max(1, Math.ceil(n / cols));
    var box = el('div', 'cal-dl' + (o.cls ? ' ' + o.cls : ''));
    box.style.fontSize = pt(ctx.smallPt);
    if (o.title) { var h = edit(ctx, el('div', 'cal-cap', o.title), 'listTitle', { max: 60 }); h.style.fontSize = pt(ctx.capPt); h.style.height = mm(ctx.capH); box.appendChild(h); }
    var g = el('div', 'cal-dl-g');
    g.style.gridTemplateColumns = 'repeat(' + cols + ', minmax(0, 1fr))';
    g.style.gridTemplateRows = 'repeat(' + rows + ', ' + mm(ctx.rowH) + ')';
    shown.forEach(function (it) {
      var row = el('div', 'cal-dl-i cal-k-' + it.kind);
      add(row, el('b', 'cal-dl-d', o.withMonth ? it.d + ' ' + ctx.mShort[it.m] : it.d), edit(ctx, el('span', 'cal-dl-t', it.label), 'dates.' + it.n + '.label', { max: 80 }));
      g.appendChild(row);
    });
    if (shown.length < items.length) g.appendChild(el('div', 'cal-dl-i cal-dl-more', '+' + (items.length - shown.length)));
    box.appendChild(g);
    box.mmH = (o.title ? ctx.capH : 0) + rows * ctx.rowH;
    return box;
  }
  function datesH(ctx, count, cols, lines, titled) {
    var n = Math.min(count, cols * lines);
    return (titled ? ctx.capH : 0) + Math.max(1, Math.ceil(n / cols)) * ctx.rowH;
  }

  /* Ruled lines to write on: a heading and as many lines as the box has room for (the rest are clipped). */
  function notes(ctx, o) {
    var el = ctx.env.el, box = el('div', 'cal-notes' + (o.cls ? ' ' + o.cls : ''));
    if (o.title) { var h = edit(ctx, el('div', 'cal-cap', o.title), 'notesTitle', { max: 60 }); h.style.fontSize = pt(ctx.capPt); h.style.height = mm(ctx.capH); box.appendChild(h); }
    if (o.before) box.appendChild(o.before);
    var wrap = el('div', 'cal-lines-row');
    var pitch = M.clamp(8 * ctx.k, 6.5, 9), n = Math.ceil(ctx.H / pitch);
    for (var c = 0; c < (o.cols || 1); c++) {
      var col = el('div', 'cal-lines');
      for (var i = 0; i < n; i++) { var ln = el('div', 'cal-ln'); ln.style.height = mm(pitch); col.appendChild(ln); }
      if (!c && o.mo) col.appendChild(monthNote(ctx, o.mo, pitch));
      wrap.appendChild(col);
    }
    box.appendChild(wrap);
    return box;
  }
  /* The month's own note, written on the ruled lines (the lines stay to write on by hand below it). The node covers the
     whole ruled area, so a click on an empty area starts a note for that month. */
  function monthNote(ctx, mo, pitch) {
    var nt = ctx.s.monthNotes[mo.i], text = nt && nt.text ? String(nt.text) : '';
    var fs = M.clamp(pitch * 0.42 * PT, 8, 10.5) * (ctx.look && ctx.look.fonts.hand ? 1.22 : 1);
    var box = ctx.env.el('div', 'cal-nt', text);
    box.style.fontSize = pt(fs);
    box.style.lineHeight = mm(pitch);
    box.style.top = mm(Math.max(0, pitch / 2 - 1.25 - 0.3 * fs / PT));
    return edit(ctx, box, 'monthNotes.' + mo.i + '.text', { lines: true, max: 600 });
  }

  function photoBlock(ctx, mo, side) {
    var el = ctx.env.el, url = ctx.photo(mo.i);
    if (url) {
      var ph = el('div', 'cal-ph'), im = el('img', 'cal-ph-img');
      im.alt = '';
      im.src = url;
      ph.appendChild(im);
      return ph;
    }
    /* no photo chosen: a block of colour that carries the month's name, so the page is finished as it stands */
    var k = ctx.k, b = el('div', 'cal-blk ' + (side ? 'cal-blk-side' : 'cal-blk-top'));
    var t = overLine(ctx, 'cal-blk-title'), no = el('div', 'cal-blk-no', p2(mo.m + 1));
    var name = el('div', 'cal-blk-name', ctx.mLong[mo.m]), yr = el('div', 'cal-blk-yr', mo.y);
    t.style.fontSize = pt(M.clamp(9 * k, 7, 13));
    no.style.fontSize = pt((side ? 96 : 84) * k);
    yr.style.fontSize = pt(M.clamp(15 * k, 9, 24));
    name.style.fontSize = pt((side ? 34 : 40) * k);
    ctx.fits.push([name, (side ? 34 : 40) * k, 11]);
    var txt = el('div', 'cal-blk-text');
    add(txt, name, yr);
    return add(b, t, side ? no : null, txt, side ? null : no);
  }

  function foot(ctx, pg) {
    if (!ctx.foot) return;
    var f = ctx.env.el('div', 'cal-foot', ctx.foot);
    if (ctx.s.footer.trim()) edit(ctx, f, 'footer', { max: 200 });
    else if (ctx.s.school) edit(ctx, f, 'schoolLine', { max: 200 });
    f.style.height = mm(ctx.footH);
    f.style.fontSize = pt(ctx.smallPt);
    pg.appendChild(f);
  }
  /* the colours of one month on a node: the page, or one small month on a page of several when each month has its own */
  function paint(node, c) {
    node.style.setProperty('--cal-a', c.a);
    node.style.setProperty('--cal-tint', c.tint);
    node.style.setProperty('--cal-soft', c.soft);
    node.style.setProperty('--cal-band', c.band);
    node.style.setProperty('--cal-on', c.on);
    node.style.setProperty('--cal-on2', c.on2);
    node.style.setProperty('--cal-on3', c.on3);
    return node;
  }
  function newPage(ctx, label, mo) {
    var s = ctx.s, lk = ctx.look;
    var pg = ctx.env.page({ pad: ctx.pad, decor: ctx.decor, label: label, cls: 'cal-l-' + s.layout + ' cal-cell-' + s.cell + ' cal-np-' + s.numPos + (ctx.latin ? ' cal-latin' : '') +
      (s.shade ? ' cal-shade' : '') + (s.inkSaver ? ' cal-ink' : '') + (s.rainbow ? ' cal-rainbow' : '') });
    pg.style.fontFamily = ctx.stack;
    paint(pg, ctx.colOf(mo));
    pg.style.setProperty('--cal-gap', mm(ctx.gap));
    if (lk) {
      /* a design style: its heading face and weight, and rules from its own palette */
      pg.style.setProperty('--cal-hw', String(lk.fonts.head[1] || 700));
      pg.style.setProperty('--cal-rule', M.mix(ctx.lc.line, ctx.lc.ink, 0.22));
      pg.style.setProperty('--cal-faint', M.mix(ctx.lc.muted, ctx.paper, 0.35));
      pg.style.setProperty('--cal-paper', ctx.paper);
    }
    return pg;
  }
  /* The heading is the one thing that is measured: a long month name next to two small months shrinks to fit. */
  function finish(ctx, pg) {
    if (ctx.fits.length) {
      ctx.env.mount(pg);
      ctx.fits.forEach(function (f) {
        var size = f[1], n = f[0];
        for (var i = 0; i < 40 && size > f[2] && n.scrollWidth > n.clientWidth + 1; i++) { size = Math.max(f[2], Math.round(size * 9.4) / 10); n.style.fontSize = pt(size); }
      });
      ctx.fits = [];
    }
    return pg;
  }
  function label(ctx, mo) { return ctx.mLong[mo.m] + ' ' + mo.y; }

  /* ---------- the seven kinds of page ---------- */
  function pageMonth(ctx, mo) {
    var s = ctx.s, pg = newPage(ctx, label(ctx, mo), mo), land = ctx.land;
    var items = s.eventList ? monthMarks(ctx, mo) : [], cols = land ? 4 : 3, lines = 3;
    var listH = items.length ? datesH(ctx, items.length, cols, lines, true) + ctx.gap : 0;
    pg.appendChild(monthHead(ctx, mo, { hh: ctx.hh, minis: true }));
    pg.appendChild(grid(ctx, mo, { w: ctx.W, h: ctx.H - ctx.hh - ctx.gap - listH - ctx.footAll }));
    if (items.length) pg.appendChild(datesBox(ctx, items, { cols: cols, lines: lines, title: s.listTitle, cls: 'cal-dl-strip' }));
    foot(ctx, pg);
    return finish(ctx, pg);
  }

  function pageNotes(ctx, mo) {
    var s = ctx.s, el = ctx.env.el, pg = newPage(ctx, label(ctx, mo), mo), land = ctx.land;
    var items = s.eventList ? monthMarks(ctx, mo) : [];
    var bodyH = ctx.H - ctx.hh - ctx.gap - ctx.footAll;
    pg.appendChild(monthHead(ctx, mo, { hh: ctx.hh, minis: true }));
    var row = el('div', land ? 'cal-row' : 'cal-col');
    if (land) {
      var nw = M.clamp(ctx.W * 0.235, 40, 90), list = items.length ? datesBox(ctx, items, { cols: 1, lines: 8, title: s.listTitle }) : null;
      var side = notes(ctx, { title: list ? '' : s.notesTitle, before: list, cls: 'cal-notes-side', mo: mo });
      if (list) { var cap2 = edit(ctx, el('div', 'cal-cap cal-cap-2', s.notesTitle), 'notesTitle', { max: 60 }); cap2.style.fontSize = pt(ctx.capPt); cap2.style.height = mm(ctx.capH * 1.5); side.insertBefore(cap2, side.lastChild); }
      side.style.width = mm(nw);
      add(row, grid(ctx, mo, { w: ctx.W - nw - 2 * ctx.gap, h: bodyH }), side);
    } else {
      var nh = M.clamp(bodyH * 0.24, 36, 90), cols = 2;
      var list2 = items.length ? datesBox(ctx, items, { cols: cols, lines: 3, title: s.listTitle, cls: 'cal-dl-strip' }) : null;
      var listH = list2 ? list2.mmH + ctx.gap : 0;
      var below = notes(ctx, { title: s.notesTitle, cls: 'cal-notes-below', mo: mo });
      below.style.height = mm(nh);
      add(row, grid(ctx, mo, { w: ctx.W, h: bodyH - nh - ctx.gap - listH }), list2, below);
    }
    pg.appendChild(row);
    foot(ctx, pg);
    return finish(ctx, pg);
  }

  function pagePhoto(ctx, mo) {
    var s = ctx.s, el = ctx.env.el, pg = newPage(ctx, label(ctx, mo), mo), land = ctx.land, k = ctx.k;
    var has = !!ctx.photo(mo.i), side = s.photoPlace === 'side';
    var items = s.eventList ? monthMarks(ctx, mo) : [];
    var hh = has ? Math.max(11, 15 * k) : 0, hGap = has ? ctx.gap * 0.75 : 0, bodyH = ctx.H - ctx.footAll;
    var block = photoBlock(ctx, mo, side), hd = has ? monthHead(ctx, mo, { hh: hh, compact: true }) : null;
    if (hd) hd.style.marginBottom = mm(hGap);
    if (side) {
      var pw = Math.max(ctx.W * (has ? (land ? 0.43 : 0.4) : (land ? 0.34 : 0.33)), ctx.indent ? ctx.indent + 1 : 0), cw = ctx.W - pw - 2 * ctx.gap;
      var cols = cw > 120 ? 2 : 1, list = items.length ? datesBox(ctx, items, { cols: cols, lines: cols === 2 ? 3 : 5, title: s.listTitle, cls: 'cal-dl-strip' }) : null;
      var listH = list ? list.mmH + ctx.gap : 0, avail = bodyH - hh - hGap - listH;
      var cW = (cw - (s.weekNumbers ? 6 * k : 0)) / 7, maxH = 8 * k + 6 * cW * 1.3, spare = avail - maxH;
      var row = el('div', 'cal-row'), col = el('div', 'cal-col');
      block.style.width = mm(pw);
      add(col, hd, grid(ctx, mo, { w: cw, h: spare > 26 ? maxH : avail, fixed: spare > 26 }), list);
      if (spare > 26) col.appendChild(notes(ctx, { title: s.notesTitle, cls: 'cal-notes-fill', mo: mo }));
      pg.appendChild(add(row, block, col));
    } else {
      var cols2 = land ? 4 : 3, list2 = items.length ? datesBox(ctx, items, { cols: cols2, lines: 2, title: s.listTitle, cls: 'cal-dl-strip' }) : null;
      var listH2 = list2 ? list2.mmH + ctx.gap : 0;
      var ph = Math.max(bodyH * (has ? (land ? 0.44 : 0.47) : (land ? 0.3 : 0.27)), ctx.reserveH);
      block.style.height = mm(ph);
      block.style.marginBottom = mm(has ? ctx.gap * 0.9 : ctx.gap * 1.2);
      add(pg, block, hd, grid(ctx, mo, { w: ctx.W, h: bodyH - ph - ctx.gap * 1.2 - hh - hGap - listH2 }), list2);
    }
    foot(ctx, pg);
    return finish(ctx, pg);
  }

  function pageYear(ctx, part, shape) {
    var s = ctx.s, el = ctx.env.el, k = ctx.k, pg = newPage(ctx, yearLabel(part));
    var hh = Math.max(M.clamp(26 * k, 18, 40), ctx.reserveH), items = [];
    if (s.eventList) part.forEach(function (mo) { items = items.concat(monthMarks(ctx, mo)); });
    var cols = ctx.land ? 4 : 3, lines = ctx.land ? 4 : 5;
    var listH = items.length ? datesH(ctx, items.length, cols, lines, true) + ctx.gap * 1.5 : 0;
    pg.appendChild(head(ctx, { big: yearLabel(part), small: '', over: overText(ctx), hh: hh, style: s.header === 'number' ? 'plain' : s.header }));
    var gx = 8 * k, gy = 6 * k, availH = ctx.H - hh - ctx.gap - listH - ctx.footAll;
    var slotW = (ctx.W - (shape.cols - 1) * gx) / shape.cols, slotH = (availH - (shape.rows - 1) * gy) / shape.rows;
    var cW = slotW / 7, fs = M.clamp(Math.min(cW * 0.46, (slotH / 8.6) * 0.66) * PT, 7, 16), titlePt = M.clamp(fs * 1.5, 9, 22);
    var mh = Math.min(slotH, titlePt / PT * 2 + fs / PT * 1.8 + 6 * cW * 1.02);
    var g = el('div', 'cal-yg');
    g.style.gridTemplateColumns = 'repeat(' + shape.cols + ', minmax(0, 1fr))';
    g.style.gridTemplateRows = 'repeat(' + shape.rows + ', minmax(0, 1fr))';
    g.style.columnGap = mm(gx);
    g.style.rowGap = mm(gy);
    var two = part[0].y !== part[part.length - 1].y;
    part.forEach(function (mo) { g.appendChild(mini(ctx, mo, { fs: fs, titlePt: titlePt, h: mh, marks: true, year: two, cls: 'cal-ym' })); });
    pg.appendChild(g);
    if (items.length) pg.appendChild(datesBox(ctx, items, { cols: cols, lines: lines, title: s.listTitle, withMonth: true, cls: 'cal-dl-strip cal-dl-year' }));
    foot(ctx, pg);
    return finish(ctx, pg);
  }

  function strip(ctx, left, right) {
    var el = ctx.env.el, st = el('div', 'cal-strip' + (ctx.s.header === 'band' ? ' cal-strip-band' : ''));
    st.style.height = mm(ctx.stripH);
    if (ctx.indent) { st.style.marginLeft = mm(ctx.indent); if (ctx.reserveH) st.classList.add('cal-strip-low'); }
    st.style.fontSize = pt(M.clamp(13 * ctx.k, 9, 19));
    return add(st, typeof left === 'string' ? el('div', 'cal-strip-l', left) : left, el('div', 'cal-strip-r', right));
  }
  function pageQuarter(ctx, part) {
    var s = ctx.s, el = ctx.env.el, k = ctx.k, land = ctx.land;
    var pg = newPage(ctx, label(ctx, part[0]), part[0]);
    var yl = yearLabel(part), title = overText(ctx);
    pg.appendChild(strip(ctx, title ? overLine(ctx, 'cal-strip-l') : yl, title ? yl : ''));
    var wrap = el('div', land ? 'cal-row cal-qs' : 'cal-col cal-qs'), g3 = 7 * k;
    var bodyH = ctx.H - ctx.stripH - ctx.gap - ctx.footAll, namePt = M.clamp(19 * k, 11, 28);
    for (var i = 0; i < 3; i++) {
      var mo = part[i], q = el('div', 'cal-q ' + (land ? 'cal-q-col' : 'cal-q-row'));
      if (mo && s.rainbow) paint(q, ctx.colOf(mo));
      if (!mo) { wrap.appendChild(add(q, notes(ctx, { title: s.notesTitle }))); continue; }
      var items = monthMarks(ctx, mo), name = el('div', 'cal-q-name', ctx.mLong[mo.m]), yr = el('div', 'cal-q-yr', mo.y);
      name.style.fontSize = pt(namePt);
      yr.style.fontSize = pt(M.clamp(10 * k, 8, 15));
      if (land) {
        var w = (ctx.W - 2 * g3) / 3, cW = (w - (s.weekNumbers ? 6 * k * 0.9 : 0)) / 7, hd = el('div', 'cal-q-hd');
        var gh = Math.min(bodyH * 0.62, 7.5 * k + 6 * cW * 0.98);
        hd.style.height = mm(namePt / PT * 1.5);
        add(q, add(hd, name, yr), grid(ctx, mo, { w: w, h: gh, fixed: true, scale: 0.9, labels: false }));
        var lst = items.length ? datesBox(ctx, items, { cols: 1, lines: 4, cls: 'cal-dl-q' }) : null;
        q.appendChild(notes(ctx, { title: lst ? '' : s.notesTitle, before: lst, cls: 'cal-notes-q', mo: mo }));
      } else {
        var sw = M.clamp(46 * k, 30, 70), side = el('div', 'cal-q-side'), bh = (bodyH - 2 * g3) / 3;
        side.style.width = mm(sw);
        add(side, name, yr, items.length ? datesBox(ctx, items, { cols: 1, lines: Math.max(2, Math.floor((bh - namePt / PT * 2.6) / ctx.rowH) - 1), cls: 'cal-dl-q' }) : null);
        add(q, side, grid(ctx, mo, { w: ctx.W - sw - ctx.gap * 1.5, h: bh - 2.5 * k, scale: 0.9, labels: false }));
      }
      wrap.appendChild(q);
    }
    wrap.style.setProperty('--cal-qg', mm(g3));
    pg.appendChild(wrap);
    foot(ctx, pg);
    return finish(ctx, pg);
  }

  function pagePlanner(ctx, mo) {
    var s = ctx.s, el = ctx.env.el, k = ctx.k, land = ctx.land, pg = newPage(ctx, label(ctx, mo), mo);
    var hh = Math.max(ctx.hh * 0.86, ctx.reserveH), items = s.eventList ? monthMarks(ctx, mo) : [];
    pg.appendChild(monthHead(ctx, mo, { hh: hh }));
    var three = [shift(mo, -1), mo, shift(mo, 1)], st = el('div', 'cal-pl-strip'), main = el('div', 'cal-col'), list;
    if (land) {
      var sw = M.clamp(58 * k, 40, 84), bodyH = ctx.H - hh - ctx.gap - ctx.footAll, each = (bodyH - 2 * 5 * k) / 3;
      var fs = M.clamp(Math.min((sw - 6 * k) / 7 * 0.46, each / 8.8 * 0.66) * PT, 7, 12);
      st.className += ' cal-pl-v';
      st.style.width = mm(sw);
      three.forEach(function (x, i) { st.appendChild(mini(ctx, x, { fs: fs, titlePt: fs * 1.25, year: true, marks: true, cls: 'cal-pl-m' + (i === 1 ? ' cal-pl-on' : '') })); });
      list = items.length ? datesBox(ctx, items, { cols: 3, lines: 3, title: s.listTitle, cls: 'cal-dl-strip' }) : null;
      add(main, list, notes(ctx, { title: s.notesTitle, cols: 2, mo: mo }));
      pg.appendChild(add(el('div', 'cal-row'), st, main));
    } else {
      var sh = M.clamp(46 * k, 34, 70), mw = (ctx.W - 2 * 6 * k) / 3;
      var fs2 = M.clamp(Math.min((mw - 6 * k) / 7 * 0.46, (sh - 4 * k) / 8.8 * 0.66) * PT, 7, 12);
      st.style.height = mm(sh);
      three.forEach(function (x, i) { st.appendChild(mini(ctx, x, { fs: fs2, titlePt: fs2 * 1.25, year: true, marks: true, cls: 'cal-pl-m' + (i === 1 ? ' cal-pl-on' : '') })); });
      list = items.length ? datesBox(ctx, items, { cols: 2, lines: 4, title: s.listTitle, cls: 'cal-dl-strip' }) : null;
      add(main, st, list, notes(ctx, { title: s.notesTitle, mo: mo }));
      pg.appendChild(main);
    }
    foot(ctx, pg);
    return finish(ctx, pg);
  }

  function pageList(ctx, mo) {
    var s = ctx.s, el = ctx.env.el, k = ctx.k, pg = newPage(ctx, label(ctx, mo), mo);
    var hh = Math.max(ctx.hh * 0.86, ctx.reserveH), dim = dimOf(mo.y, mo.m), ncol = ctx.land ? 2 : 1, per = ncol === 2 ? 16 : 31;
    var extra = s.columns.map(function (c) { return String(c || '').trim(); }).filter(Boolean).slice(0, 6);
    var headH = extra.length ? M.clamp(6.5 * k, 5.5, 9) : 0, colW = (ctx.W - (ncol - 1) * 8 * k) / ncol;
    var rowH = (ctx.H - hh - ctx.gap - ctx.footAll - headH) / per, fs = M.clamp(rowH * 0.5 * PT, 8, 13);
    var numW = fs / PT * 2.3, dayW = fs / PT * (ctx.latin ? 3.4 : 5.2), rest = colW - numW - dayW;
    var xw = extra.length ? Math.max(9, rest * (extra.length > 1 ? 0.72 : 0.5) / extra.length) : 0;
    pg.appendChild(monthHead(ctx, mo, { hh: hh, minis: true }));
    var wrap = el('div', 'cal-row cal-ls'), d = 1;
    wrap.style.setProperty('--cal-gap', mm(8 * k));
    for (var c = 0; c < ncol; c++) {
      var col = el('div', 'cal-lc');
      col.style.fontSize = pt(fs);
      if (extra.length) {
        var lh = el('div', 'cal-lh');
        lh.style.height = mm(headH);
        lh.style.fontSize = pt(M.clamp(fs * 0.82, 7, 10));
        lh.appendChild(el('span', 'cal-lr-t'));
        extra.forEach(function (name) { var x = el('span', 'cal-lr-x', name); x.style.width = mm(xw); lh.appendChild(x); });
        col.appendChild(lh);
      }
      for (var r = 0; r < per; r++, d++) {
        if (d > dim) { col.appendChild(el('div', 'cal-lr cal-lr-none')); continue; }
        var dow = dowOf(mo.y, mo.m, d), marks = ctx.marks(mo.y, mo.m, d), hol = marks.some(function (x) { return x.kind === 'holiday'; });
        var row = el('div', 'cal-lr' + (ctx.we[dow] ? ' cal-we' : '') + (hol ? ' cal-hol' : '') + (dow === ctx.ws && r > 0 ? ' cal-lr-ws' : ''));
        var n = el('span', 'cal-lr-n', d), dn = el('span', 'cal-lr-d', ctx.dShortBy[dow]), t = el('span', 'cal-lr-t');
        n.style.width = mm(numW);
        dn.style.width = mm(dayW);
        marks.forEach(function (x) {
          var e = el('span', 'cal-lr-e cal-k-' + x.kind);
          add(e, el('i', 'cal-dot'), x.label ? edit(ctx, el('span', 'cal-e-t', x.label), 'dates.' + x.n + '.label', { max: 80 }) : null);
          t.appendChild(e);
        });
        add(row, n, dn, t);
        if (ctx.moon) { var ph = ctx.moon[mo.y + '-' + mo.m + '-' + d]; if (ph != null) row.appendChild(add(el('span', 'cal-lr-moon'), moonIcon(ctx, ph, M.clamp(rowH * 0.5, 2.2, 3.6)))); }
        extra.forEach(function () { var x = el('span', 'cal-lr-x'); x.style.width = mm(xw); row.appendChild(x); });
        col.appendChild(row);
      }
      wrap.appendChild(col);
    }
    pg.appendChild(wrap);
    foot(ctx, pg);
    return finish(ctx, pg);
  }

  /* ---------- everything a page needs to know, worked out once ---------- */
  /* The colours of a page, from one accent: the accent dark enough to read, a weekend tint, a soft tint, and the solid
     band with the text that sits on it. `paper` is the sheet's own colour (white, or a style's warm paper). */
  function colours(a, s, paper) {
    var ink = a, i;
    for (i = 0; i < 14 && M.contrast(ink, paper) < 3.8; i++) ink = M.darken(ink, 0.12);
    var on = M.readable(a), col = { a: ink, tint: M.mix(a, paper, 0.9), soft: M.mix(a, paper, 0.95), band: a, on: on, on2: M.mix(on, a, 0.28) };
    if (s.inkSaver) { col.band = paper; col.on = ink; col.on2 = M.mix(ink, paper, 0.3); col.tint = M.mix(a, paper, 0.94); }
    col.on3 = M.mix(col.band, col.on, s.inkSaver ? 0.16 : 0.2);
    return col;
  }
  /* ctx: everything a page needs, worked out once. `margin` is the least margin the design style asks for on each side
     ([top, right, bottom, left] in mm, or null), so the sizes below are worked out from the real printable box. */
  function context(s, env, margin) {
    var pp = env.paper, k = Math.min(pp.w, pp.h) / 210, P = M.clamp(Math.round(12 * k), 9, 16), lk = env.look, i;
    var pad = [P, P, P, P];
    if (margin) for (i = 0; i < 4; i++) pad[i] = Math.max(P, margin[i]);
    var lc = lk && M.lookColours ? M.lookColours(lk.id, s.accent, decorOf(s, env)) : null, paper = lc ? lc.paper : WHITE;
    var col = colours(s.accent, s, paper);
    var ws = WEEK_START[s.weekStart] != null ? WEEK_START[s.weekStart] : 1, we = {};
    (WEEKEND[s.weekend] || WEEKEND.satsun).forEach(function (d) { we[d] = true; });
    var fam = String(s.font || 'Inter').replace(/["\\;{}<>]/g, '').trim() || 'Inter';
    var scripts = scriptFonts(s).map(function (f) { return '"' + f + '"'; });
    var stack = lk ? ['var(--mp-body-font)'].concat(scripts).join(', ') : ['"' + fam + '"'].concat(scripts).concat(['var(--mp-font)']).join(', ');
    var list = monthsOf(s), smallPt = M.clamp(8.2 * k, 7, 10.5), footH = M.clamp(6 * k, 5, 8);
    var dShortBy = M.dayNames(s.lang, 'short', 0).map(undot);
    var own = s.photoMode === 'each' ? s.photos.map(function (p) { return p && p.photo; }) : [];
    var pics = s.photoMode === 'each' ? own.filter(Boolean) : (s.photo ? [s.photo] : []);
    var gapped = s.cell === 'lines' || s.cell === 'open';
    var foot = footText(s), rainbow = {}, decor = decorOf(s, env), clear = keepClear(s, env, pad, decor);
    return {
      s: s, env: env, k: k, pad: pad, W: pp.w - pad[1] - pad[3], H: pp.h - pad[0] - pad[2], land: pp.w > pp.h, list: list, ws: ws, we: we, col: col, stack: stack,
      look: lk, lc: lc, paper: paper, latin: !!LATIN[s.lang], rtl: s.lang === 'ar', fits: [],
      /* a new colour every month, when the person asks for it */
      colOf: function (mo) {
        if (!s.rainbow || !mo) return col;
        return rainbow[mo.m] || (rainbow[mo.m] = colours(RAINBOW[mo.m], s, paper));
      },
      mLong: M.monthNames(s.lang, 'long').map(cap), mShort: M.monthNames(s.lang, 'short').map(undot).map(cap),
      dLong: M.dayNames(s.lang, 'long', ws).map(cap), dShort: M.dayNames(s.lang, 'short', ws).map(undot).map(cap), dNarrow: M.dayNames(s.lang, 'narrow', ws).map(undot), dShortBy: dShortBy.map(cap),
      marks: markIndex(s), moon: s.moon ? moonPhases([shift(list[0], -1)].concat(list)) : null,
      /* a month's own photo first; months without one take the chosen photos in turn */
      photo: function (n) { var key = own[n] || (pics.length ? pics[n % pics.length] : ''); return key ? env.image(key) : null; },
      hh: Math.max(M.clamp(30 * k, 20, 46), clear.h), gap: 4 * k, gapX: gapped ? 1.6 * k : 0, stripH: Math.max(M.clamp(11 * k, 8, 16), clear.h),
      decor: decor, reserveH: clear.h, indent: clear.w,
      smallPt: smallPt, rowH: smallPt / PT * 1.55, capPt: M.clamp(7.6 * k, 7, 10), capH: M.clamp(5.6 * k, 4.6, 8),
      foot: foot, footH: footH, footAll: foot ? footH + 2 * k : 0
    };
  }
  /* The line at the foot: the person's own words, or the school's address on a school calendar. */
  function footText(s) { return String(s.footer || (s.school ? s.schoolLine : '') || '').replace(/\s+/g, ' ').trim(); }
  function scriptFonts(s) {
    var need = [], lf = LANG_FONT[s.lang];
    if (lf) need.push(lf);
    var text = [s.title, s.footer, s.listTitle, s.notesTitle].concat(s.columns).concat(s.dates.map(function (d) { return d.label; })).join(' ');
    SCRIPTS.forEach(function (x) { if (x[0].test(text) && need.indexOf(x[1]) < 0) need.push(x[1]); });
    return need;
  }
  function yearShape(n, land) {
    n = Math.min(n, 12);
    var cols = land ? (n <= 3 ? n : n <= 6 ? 3 : 4) : (n <= 2 ? 1 : n <= 6 ? 2 : 3);
    return { cols: cols, rows: Math.ceil(n / cols) };
  }

  function draw(s, env, margin) {
    var ctx = context(s, env, margin), per = PER_PAGE[s.layout] || 1, pages = [], list = ctx.list;
    var shape = yearShape(list.length, ctx.land);
    ctx.crest = s.school && s.crest ? env.image(s.crest) : null;
    for (var i = 0; i < list.length; i += per) {
      var part = list.slice(i, i + per), mo = part[0];
      pages.push(s.layout === 'year' ? pageYear(ctx, part, shape) : s.layout === 'quarter' ? pageQuarter(ctx, part) : s.layout === 'photo' ? pagePhoto(ctx, mo) :
        s.layout === 'notes' ? pageNotes(ctx, mo) : s.layout === 'planner' ? pagePlanner(ctx, mo) : s.layout === 'list' ? pageList(ctx, mo) : pageMonth(ctx, mo));
      if (env.thumb) break;
    }
    return pages;
  }
  /* A page in a design style has the style's own margin: ask for it first, so every size is worked out from the real box. */
  function render(s, env) {
    if (!env.look || !M.loadLooks) return draw(s, env, null);
    return M.loadLooks().then(function (L) { return draw(s, env, L.margin(env.look.id, decorOf(s, env))); });
  }
  /* The decoration the calendar draws. Two styles put large motifs where the days are: Watercolour's corner washes and
     the ink circle of Japanese. The calendar keeps them away from its days: Watercolour always draws its light version
     (one wash, top left, which the layout then steps around), and Japanese keeps its full look only on a photo calendar
     with the photo on top, where the photo covers the circle; elsewhere it draws the light version, which has no circle. */
  var ENSO = { top: 14, size: 84 };                       /* le-mini-styles.js: the circle at 8 + 6 mm, 84 mm across */
  function decorOf(s, env) {
    var lk = env.look, d = DECOR.indexOf(s.decor) >= 0 ? s.decor : 'full';
    if (!lk || d === 'none') return d;
    if (lk.id === 'watercolour') return 'quiet';
    if (lk.id === 'japanese' && d === 'full') {
      var pp = env.paper, k = Math.min(pp.w, pp.h) / 210, P = M.clamp(Math.round(12 * k), 9, 16), top = Math.max(P, 18), bottom = Math.max(P, 21);
      var foot = footText(s) ? M.clamp(6 * k, 5, 8) + 2 * k : 0, has = s.photoMode === 'each' ? s.photos.some(function (x) { return x && x.photo; }) : !!s.photo;
      var bodyH = pp.h - top - bottom - foot, ph = bodyH * (has ? (pp.w > pp.h ? 0.44 : 0.47) : (pp.w > pp.h ? 0.3 : 0.27));
      return s.layout === 'photo' && s.photoPlace !== 'side' && top + ph >= ENSO.top + ENSO.size + 1 ? 'full' : 'quiet';
    }
    return d;
  }
  /* The corner that Watercolour's light wash takes (le-mini-styles.js: from 8 mm in, 0.66 by 0.42 of min(112, 0.56 of the
     width)): how far the first thing on the page must reach down (h) and how far a heading steps right (w), in mm. */
  function keepClear(s, env, pad, decor) {
    if (!env.look || env.look.id !== 'watercolour' || decor === 'none') return { h: 0, w: 0 };
    var ww = Math.min(112, env.paper.w * 0.56), right = 8 + ww * 0.66, bottom = 8 + ww * 0.42;
    return { h: Math.max(0, r2(bottom + 1.5 - pad[0])), w: Math.max(0, r2(right + 2.5 - pad[3])) };
  }

  /* ---------- sample content ---------- */
  function D(date, label, kind, yearly) { return { date: date, label: label, kind: kind || 'event', yearly: !!yearly }; }
  function pics(names) { return names.map(function (n) { return { photo: 'sample:' + n }; }); }
  var FAMILY = [D('2027-01-01', 'New Year\'s Day', 'holiday', true), D('2027-01-09', 'Anika\'s birthday', 'birthday', true), D('2027-01-16', 'Dentist, 4 pm'), D('2027-01-23', 'School sports day'),
    D('2027-01-26', 'Republic Day', 'holiday', true), D('2027-02-06', 'Grandpa\'s birthday', 'birthday', true), D('2027-02-14', 'Dinner at Nani\'s'), D('2027-02-20', 'Parents\' evening'),
    D('2027-03-12', 'Rohan\'s birthday', 'birthday', true), D('2027-03-27', 'Term ends'), D('2027-04-17', 'Family trip to the hills'), D('2027-05-09', 'Mother\'s Day'),
    D('2027-06-21', 'Maya and Dev\'s anniversary', 'birthday', true), D('2027-08-15', 'Independence Day', 'holiday', true), D('2027-10-02', 'Gandhi Jayanti', 'holiday', true), D('2027-12-25', 'Christmas Day', 'holiday', true)];
  var SCHOOL = [D('2027-04-05', 'New session begins'), D('2027-04-14', 'Holiday', 'holiday'), D('2027-04-24', 'Parent teacher meeting'), D('2027-05-15', 'Summer break begins', 'holiday'),
    D('2027-06-28', 'School reopens'), D('2027-07-19', 'Unit test 1 begins'), D('2027-08-15', 'Independence Day', 'holiday', true), D('2027-09-05', 'Teachers\' Day'),
    D('2027-09-20', 'Half-yearly exams begin'), D('2027-10-02', 'Gandhi Jayanti', 'holiday', true), D('2027-11-14', 'Children\'s Day'), D('2027-12-18', 'Annual day'),
    D('2027-12-24', 'Winter break begins', 'holiday'), D('2028-01-26', 'Republic Day', 'holiday', true), D('2028-02-12', 'Sports day'), D('2028-03-06', 'Final exams begin'), D('2028-03-31', 'Results day')];
  var SHOP = [D('2027-01-01', 'Closed', 'holiday', true), D('2027-01-10', 'Stock taking'), D('2027-01-14', 'Festival offer starts'), D('2027-01-26', 'Open till 2 pm', 'holiday', true), D('2027-01-31', 'Monthly accounts'),
    D('2027-02-15', 'New stock arrives'), D('2027-03-31', 'Year-end accounts')];
  var BIRTHDAYS = [D('2027-01-04', 'Aunt Leela', 'birthday', true), D('2027-01-09', 'Anika', 'birthday', true), D('2027-01-17', 'Kabir', 'birthday', true), D('2027-01-22', 'Uncle Farid', 'birthday', true),
    D('2027-01-29', 'Meera and Sam, anniversary', 'birthday', true), D('2027-02-06', 'Grandpa', 'birthday', true), D('2027-02-19', 'Zoya', 'birthday', true), D('2027-03-12', 'Rohan', 'birthday', true),
    D('2027-04-02', 'Grandma', 'birthday', true), D('2027-05-21', 'Ishaan', 'birthday', true), D('2027-06-21', 'Maya and Dev, anniversary', 'birthday', true), D('2027-07-08', 'Tara', 'birthday', true),
    D('2027-08-30', 'Cousin Neil', 'birthday', true), D('2027-09-14', 'Priya', 'birthday', true), D('2027-10-27', 'Arjun', 'birthday', true), D('2027-11-11', 'Dadi', 'birthday', true), D('2027-12-03', 'Vikram', 'birthday', true)];
  var HINDI = [D('2027-01-01', 'नया साल', 'holiday', true), D('2027-01-09', 'अनिका का जन्मदिन', 'birthday', true), D('2027-01-14', 'मकर संक्रांति', 'holiday'), D('2027-01-23', 'स्कूल का खेल दिवस'),
    D('2027-01-26', 'गणतंत्र दिवस', 'holiday', true), D('2027-02-06', 'दादाजी का जन्मदिन', 'birthday', true), D('2027-08-15', 'स्वतंत्रता दिवस', 'holiday', true), D('2027-10-02', 'गांधी जयंती', 'holiday', true)];
  var KIDS = [D('2027-01-01', 'New Year!', 'holiday', true), D('2027-01-09', 'My birthday!', 'birthday', true), D('2027-01-15', 'Swimming'), D('2027-01-23', 'Sports day'), D('2027-01-30', 'Zoo trip')];
  var OFFICE = [D('2027-01-01', 'Office closed', 'holiday', true), D('2027-01-11', 'Quarter planning'), D('2027-01-18', 'Office closed', 'holiday'), D('2027-01-29', 'Payroll'), D('2027-02-26', 'Payroll'), D('2027-03-31', 'Quarter ends')];

  var KIDS_YEAR = [D('2027-01-01', 'New Year!', 'holiday', true), D('2027-01-15', 'Swimming gala'), D('2027-02-11', 'Kiara\'s birthday', 'birthday', true), D('2027-03-05', 'Science fair'),
    D('2027-03-22', 'Holi', 'holiday'), D('2027-04-16', 'Zoo trip'), D('2027-05-15', 'Summer holidays begin', 'holiday'), D('2027-06-08', 'Grandma visits'), D('2027-07-02', 'Back to school'),
    D('2027-08-21', 'Kite day'), D('2027-09-12', 'Dance show'), D('2027-10-30', 'Diwali', 'holiday'), D('2027-11-14', 'Children\'s Day'), D('2027-12-25', 'Christmas Day', 'holiday', true)];
  var COMIC = [D('2027-01-01', 'New Year!', 'holiday', true), D('2027-01-08', 'Football club'), D('2027-01-14', 'Kite festival', 'holiday'), D('2027-01-19', 'Sam\'s birthday!', 'birthday', true),
    D('2027-01-22', 'Library day'), D('2027-01-26', 'Republic Day', 'holiday', true), D('2027-01-30', 'Comic swap')];
  var HOUSE = [D('2027-01-01', 'New Year\'s Day', 'holiday', true), D('2027-01-12', 'Car service'), D('2027-01-17', 'Neha\'s birthday', 'birthday', true), D('2027-01-24', 'Lunch with the Iyers'),
    D('2027-01-26', 'Republic Day', 'holiday', true), D('2027-02-09', 'Parents\' evening'), D('2027-02-14', 'Our anniversary', 'birthday', true), D('2027-03-22', 'Holi', 'holiday')];
  var QUIET = [D('2027-01-01', 'First walk of the year', 'holiday', true), D('2027-01-10', 'Tea with Hana'), D('2027-01-18', 'Pottery class'), D('2027-01-25', 'Ken\'s birthday', 'birthday', true),
    D('2027-02-20', 'Plum blossom walk'), D('2027-03-27', 'Spring cleaning'), D('2027-04-03', 'Cherry blossom picnic')];
  var STUDIO = [D('2027-01-01', 'Studio closed', 'holiday', true), D('2027-01-11', 'Year plan'), D('2027-02-15', 'Spring show'), D('2027-03-31', 'Accounts'), D('2027-05-03', 'Team day out'),
    D('2027-06-14', 'Summer launch'), D('2027-08-02', 'Studio closed', 'holiday'), D('2027-09-20', 'Autumn show'), D('2027-11-08', 'Diwali party'), D('2027-12-24', 'Studio closed', 'holiday')];
  var NURSERY = [D('2027-04-06', 'First day back'), D('2027-04-14', 'Holiday', 'holiday'), D('2027-04-23', 'Teddy bears\' picnic'), D('2027-05-07', 'Parents\' morning'), D('2027-05-15', 'Summer break begins', 'holiday'),
    D('2027-06-28', 'Nursery reopens'), D('2027-07-16', 'Rainy day dance'), D('2027-08-15', 'Independence Day', 'holiday', true), D('2027-09-03', 'Grandparents\' day'), D('2027-10-29', 'Diwali break begins', 'holiday'),
    D('2027-11-14', 'Children\'s Day'), D('2027-12-17', 'Winter show'), D('2028-01-26', 'Republic Day', 'holiday', true), D('2028-02-18', 'Sports morning'), D('2028-03-24', 'Last day of the year')];
  function notesFor(list) { return list.map(function (t) { return { text: t }; }); }

  var DEFAULTS = {
    paper: 'a4', orientation: 'landscape', accent: '#C2410C', font: 'Inter',
    layout: 'month', title: 'The Mehra family', year: 2027, firstMonth: '1', months: 12, lang: 'en',
    weekStart: 'mon', weekend: 'satsun', shade: true, weekNumbers: false, neighbours: true, miniMonths: true, moon: false,
    header: 'plain', cell: 'boxed', numPos: 'left', numSize: 'medium', inkSaver: false,
    dates: FAMILY, eventList: false, listTitle: 'Dates this month', notesTitle: 'Notes', footer: '', columns: [],
    photoMode: 'one', photo: '', photos: [], photoPlace: 'top',
    monthNotes: [], rainbow: false, decor: 'full',
    school: false, schoolName: '', schoolLine: '', crest: ''
  };

  var TEMPLATES = [
    { id: 'family-photo', name: 'Family photo calendar', group: 'Home', note: 'A photo and a new colour every month',
      spec: { layout: 'photo', orientation: 'portrait', rainbow: true, photoMode: 'each',
        photos: pics(['garden-01', 'sky-01', 'nature-01', 'travel-01', 'garden-03', 'travel-04', 'nature-02', 'sky-03', 'still-01', 'travel-06', 'garden-05', 'street-01']),
        header: 'band', cell: 'open', numSize: 'medium', font: 'Poppins', title: 'The Mehra family', dates: FAMILY } },
    { id: 'family-photo-pop', name: 'Colour pop photo calendar', group: 'Colourful', note: 'A photo and bright days for every month',
      spec: { layout: 'photo', orientation: 'portrait', look: 'colour-pop', accent: '#E5386D', photoMode: 'each',
        photos: pics(['garden-01', 'sky-01', 'nature-01', 'travel-01', 'garden-03', 'travel-04', 'nature-02', 'sky-03', 'still-01', 'travel-06', 'garden-05', 'street-01']),
        header: 'band', cell: 'open', numSize: 'medium', title: 'The Mehra family', dates: FAMILY } },
    { id: 'clean-wall', name: 'Clean wall calendar', group: 'Home', note: 'A month to a page with room to write', spec: {} },
    { id: 'photo-family', name: 'Classic photo calendar', group: 'Home', note: 'A new photo every month',
      spec: { layout: 'photo', orientation: 'portrait', photoMode: 'each', photos: pics(['garden-01', 'nature-01', 'travel-01', 'sky-01', 'garden-03', 'travel-04', 'nature-02', 'sky-03', 'still-01', 'travel-06', 'garden-05', 'street-01']),
        header: 'centre', cell: 'lines', font: 'Fraunces', accent: '#0F766E', shade: false, numSize: 'medium', title: 'The Mehra family' } },
    { id: 'birthday-calendar', name: 'Birthday calendar', group: 'Home', note: 'Yearly dates listed beside each month',
      spec: { layout: 'notes', orientation: 'landscape', title: 'Birthdays and anniversaries', dates: BIRTHDAYS, eventList: true, listTitle: 'This month', notesTitle: 'Gift ideas', header: 'centre', font: 'Lora',
        accent: '#BE185D', cell: 'dots', weekStart: 'sun', numSize: 'small', miniMonths: false } },
    { id: 'kids-numbers', name: 'Kids\' big numbers', group: 'Home', note: 'Huge dates for small readers',
      spec: { title: 'Aarav\'s calendar', font: 'Fredoka', accent: '#7C3AED', header: 'number', cell: 'open', numPos: 'centre', numSize: 'huge', weekStart: 'sun', miniMonths: false, neighbours: false, dates: KIDS } },
    { id: 'school-year', name: 'School year calendar', group: 'School', note: 'April to March with term dates',
      spec: { orientation: 'portrait', school: true, schoolName: 'Greenfield Public School', title: 'Academic calendar', firstMonth: '4', dates: SCHOOL, eventList: true, listTitle: 'Dates to remember', header: 'band', accent: '#1D4ED8', font: 'Poppins',
        weekend: 'sun', schoolLine: '14 Lake Road, Pune  ·  020 2555 0101  ·  Dates may change, please check the notice board' } },
    { id: 'watercolour-school', name: 'Nursery year in watercolour', group: 'School', note: 'Soft colours, April to March',
      spec: { orientation: 'portrait', look: 'watercolour', accent: '#2E86A6', school: true, schoolName: 'Little Acorns Nursery', title: 'Our year 2027-28', firstMonth: '4', dates: NURSERY,
        header: 'centre', cell: 'open', miniMonths: false, neighbours: false, weekend: 'sun', numSize: 'large', eventList: true, listTitle: 'Coming up', schoolLine: '3 Orchard Lane, Nashik  ·  0253 255 0144' } },
    { id: 'academic-poster', name: 'Academic year poster', group: 'School', note: 'July to June on one page',
      spec: { layout: 'year', orientation: 'landscape', school: true, schoolName: 'Hillside College', title: 'Academic year', firstMonth: '7', accent: '#0F766E', font: 'Montserrat', header: 'band', weekend: 'sun',
        dates: [D('2027-07-12', 'Term 1 begins'), D('2027-09-20', 'Mid-term exams'), D('2027-10-25', 'Autumn break', 'holiday'), D('2027-12-17', 'Term 1 ends'), D('2028-01-10', 'Term 2 begins'), D('2028-03-13', 'Spring break', 'holiday'),
          D('2028-05-08', 'Final exams'), D('2028-06-16', 'Graduation day')], eventList: true, listTitle: 'Key dates' } },
    { id: 'year-poster', name: 'Year at a glance', group: 'Office', note: 'Twelve months on one page',
      spec: { layout: 'year', orientation: 'portrait', title: 'Year planner', accent: '#B91C1C', font: 'Outfit', dates: [D('2027-01-01', 'New Year\'s Day', 'holiday', true), D('2027-12-25', 'Christmas Day', 'holiday', true)] } },
    { id: 'office-weeks', name: 'Office week numbers', group: 'Office', note: 'US Letter, Sunday start, week numbers',
      spec: { paper: 'letter', title: 'Northgate Dental', weekStart: 'sun', weekNumbers: true, accent: '#0369A1', font: 'Inter', header: 'centre', numPos: 'right', numSize: 'small', dates: OFFICE, moon: true } },
    { id: 'desk-quarter', name: 'Desk quarter view', group: 'Office', note: 'Three months side by side',
      spec: { layout: 'quarter', orientation: 'landscape', title: 'Quarter planner', accent: '#334155', font: 'Jost', dates: OFFICE, weekNumbers: true, neighbours: false, numSize: 'large' } },
    { id: 'planner-strip', name: 'Monthly planner page', group: 'Office', note: 'Small months and lines to write on',
      spec: { layout: 'planner', orientation: 'portrait', title: 'Monthly planner', accent: '#0F766E', font: 'Outfit', header: 'plain', notesTitle: 'Plans and notes', eventList: true, listTitle: 'Do not forget' } },
    { id: 'roster-list', name: 'Duty roster list', group: 'Office', note: 'One line a day with columns to fill in',
      spec: { layout: 'list', orientation: 'portrait', title: 'Sunrise Clinic duty roster', months: 3, columns: ['Morning', 'Evening', 'Night'], accent: '#0E7490', font: 'Inter', header: 'band', miniMonths: false,
        dates: [D('2027-01-01', 'Closed', 'holiday', true), D('2027-01-26', 'Half day', 'holiday', true), D('2027-01-15', 'Staff meeting')] } },
    { id: 'shop-band', name: 'Shop calendar', group: 'Shop', note: 'Your shop name on every month',
      spec: { title: 'Mehta General Store', header: 'band', accent: '#B91C1C', font: 'Poppins', numSize: 'large', weekStart: 'sun', weekend: 'sun', dates: SHOP, miniMonths: true,
        footer: 'Mehta General Store  ·  14 Station Road  ·  Open 9 am to 9 pm  ·  Phone 98765 00000' } },
    { id: 'colour-block', name: 'Bold colour block', group: 'Looks', note: 'A strong panel of colour, no photo needed',
      spec: { layout: 'photo', photoPlace: 'side', orientation: 'landscape', title: 'Studio Nila', accent: '#1E3A8A', font: 'Oswald', cell: 'lines', shade: false, numSize: 'large', dates: OFFICE } },
    { id: 'minimal-lines', name: 'Minimal lines', group: 'Looks', note: 'Thin rules and plenty of white',
      spec: { orientation: 'portrait', title: '', accent: '#16131C', font: 'Jost', cell: 'lines', shade: false, neighbours: false, miniMonths: false, numSize: 'small', dates: [] } },
    { id: 'photo-desk', name: 'Photo beside the month', group: 'Looks', note: 'One favourite photo for the whole year',
      spec: { layout: 'photo', photoPlace: 'side', orientation: 'landscape', photoMode: 'one', photo: 'sample:travel-01', title: 'Lakeside Homestay', accent: '#9A3412', font: 'Playfair Display', header: 'plain', cell: 'dots',
        numPos: 'right', dates: [] } },
    { id: 'hindi-months', name: 'Hindi month names', group: 'Languages', note: 'महीनों और दिनों के नाम हिंदी में',
      spec: { lang: 'hi', title: 'मेहरा परिवार', font: 'Poppins', accent: '#C2410C', header: 'band', weekStart: 'sun', weekend: 'sun', numSize: 'large', dates: HINDI, eventList: true, listTitle: 'इस महीने', notesTitle: 'नोट्स' } },
    { id: 'rainbow-kids', name: 'Rainbow months', group: 'Colourful', note: 'A new bright colour every month',
      spec: { orientation: 'portrait', rainbow: true, title: 'Kiara\'s year', font: 'Baloo 2', header: 'number', cell: 'open', numPos: 'centre', numSize: 'large', weekStart: 'sun',
        miniMonths: false, neighbours: false, shade: false, dates: KIDS_YEAR } },
    { id: 'comic-kids', name: 'Comic book months', group: 'Colourful', note: 'Bold outlines and caption boxes for kids',
      spec: { look: 'comic', accent: '#E5352B', title: 'Super Sam\'s calendar', header: 'band', cell: 'boxed', numSize: 'large', weekStart: 'sun', miniMonths: false, dates: COMIC } },
    { id: 'origami-quarter', name: 'Origami desk quarter', group: 'Colourful', note: 'Three months on folded paper tiles',
      spec: { layout: 'quarter', orientation: 'landscape', look: 'origami', accent: '#E0533D', title: 'Paper Crane Cafe', cell: 'open', numSize: 'large', neighbours: false, dates: OFFICE } },
    { id: 'editorial-notes', name: 'Editorial month and notes', group: 'Design styles', note: 'Magazine type with a note for each month',
      spec: { layout: 'notes', orientation: 'landscape', look: 'editorial', accent: '#B3261E', title: 'The Kapoor household', header: 'plain', cell: 'lines', miniMonths: false, dates: HOUSE,
        notesTitle: 'This month', monthNotes: notesFor(['School fees due by the 10th\nBook the car service\nPlan Neha\'s birthday lunch', 'Renew the gas booking\nAnniversary dinner on the 14th', 'Holi colours and sweets\nSpring clean the balcony']) } },
    { id: 'japanese-ink', name: 'Japanese ink calendar', group: 'Design styles', note: 'White space, fine lines and a red seal',
      spec: { orientation: 'portrait', look: 'japanese', accent: '#C23B2A', title: 'Quiet days', header: 'centre', cell: 'lines', shade: false, miniMonths: false, neighbours: false, weekStart: 'sun', numSize: 'large', dates: QUIET } },
    { id: 'marble-year', name: 'Marble year planner', group: 'Design styles', note: 'The whole year in a gold frame',
      spec: { layout: 'year', orientation: 'landscape', look: 'marble', accent: '#9A7326', title: 'Aurora Studio', header: 'centre', dates: STUDIO, eventList: true, listTitle: 'Key dates' } },
    { id: 'gradient-desk', name: 'Gradient photo desk', group: 'Design styles', note: 'A photo beside the month on soft colour',
      spec: { layout: 'photo', photoPlace: 'side', orientation: 'landscape', look: 'gradient', accent: '#6D3BE0', photoMode: 'one', photo: 'sample:sky-01', title: 'Northlight Design',
        header: 'band', cell: 'open', numPos: 'left', dates: OFFICE } },
    { id: 'paper-birthdays', name: 'Birthdays on warm paper', group: 'Design styles', note: 'Every birthday of the year on one page',
      spec: { layout: 'year', orientation: 'portrait', look: 'paper', accent: '#A4532A', title: 'Family birthdays', dates: BIRTHDAYS, eventList: true, listTitle: 'Birthdays and anniversaries' } }
  ];

  /* ---------- the wizard ---------- */
  var WIZARD = [
    { id: 'start', kind: 'template', title: 'What is the calendar for?', note: 'Pick the one closest to yours: a family wall calendar, birthdays, a school year, an office or a shop. Everything on it can be changed in the next steps.' },
    { id: 'style', kind: 'style', title: 'Choose a design style', ids: ['rainbow', 'decor'], note: 'A style changes the fonts, the colours and the little drawings around the edge. Original keeps the calendar as it is.' },
    { id: 'about', kind: 'controls', title: 'Name, year and months', ids: ['title', 'school', 'schoolName', 'crest', 'schoolLine', 'year', 'firstMonth', 'months', 'layout', 'lang'],
      note: 'The name goes at the top of every month. A school year usually starts in April or July.' },
    { id: 'import', kind: 'import', title: 'Get your dates from an AI assistant', note: 'Tell an assistant whose birthdays and which holidays you want, then paste its answer here. Check the dates before you print: assistants make mistakes.' },
    { id: 'dates', kind: 'controls', title: 'Dates to mark', ids: ['dates', 'sortDates', 'addSamples', 'eventList', 'listTitle'],
      note: 'Holidays print in red, birthdays in purple and everything else in blue. You can also click a date\'s words on the page to change them.' },
    { id: 'photos', kind: 'controls', title: 'Photos for the months', ids: ['makePhoto', 'photoPlace', 'photoMode', 'photo', 'photos'],
      note: 'Choose a picture for each month from your own photos, the samples or the free stock photo sites. Months without one take the next photo in turn.' },
    { id: 'done', kind: 'review', title: 'Print or download', note: 'Look through the months, then print them or save them as a PDF. Click any words on the page to change them.' }
  ];

  /* ---------- dates from an AI assistant ----------
     The prompt asks for one date a line: "2027-01-26 | Republic Day | holiday | every year", a range as
     "2027-05-15 to 2027-06-30 | Summer holidays | holiday". The reader forgives what assistants really send: bullets,
     numbers, bold, tables, headings with the month, "26 January 2027", "Jan 26", "26/01/2027", Hindi month names and
     digits, a JSON list, and text before and after. */
  var MONTH_WORDS = [['january', 'jan'], ['february', 'feb'], ['march', 'mar'], ['april', 'apr'], ['may'], ['june', 'jun'], ['july', 'jul'], ['august', 'aug'],
    ['september', 'sept', 'sep'], ['october', 'oct'], ['november', 'nov'], ['december', 'dec']];
  var MONTH_HI = [['जनवरी'], ['फ़रवरी', 'फरवरी'], ['मार्च'], ['अप्रैल', 'अप्रेल'], ['मई'], ['जून'], ['जुलाई'], ['अगस्त'], ['सितंबर', 'सितम्बर'], ['अक्टूबर', 'अक्तूबर'], ['नवंबर', 'नवम्बर'], ['दिसंबर', 'दिसम्बर']];
  var MON = (function () {
    var all = [];
    MONTH_WORDS.forEach(function (w, i) { w.forEach(function (x) { all.push([x, i]); }); });
    MONTH_HI.forEach(function (w, i) { w.forEach(function (x) { all.push([x, i]); }); });
    all.sort(function (a, b) { return b[0].length - a[0].length; });
    return all;
  })();
  var MON_RE = MON.map(function (x) { return x[0]; }).join('|');
  function monthIndex(word) { word = String(word || '').toLowerCase().replace(/\.$/, ''); for (var i = 0; i < MON.length; i++) if (MON[i][0] === word) return MON[i][1]; return -1; }
  var RE_ISO = /(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/;
  var RE_DMY = new RegExp('(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:of\\s+)?(' + MON_RE + ')\\.?(?![a-z])(?:,?\\s*(\\d{4}))?', 'i');
  var RE_MDY = new RegExp('(' + MON_RE + ')\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?![\\d])(?:,?\\s*(\\d{4}))?', 'i');
  var RE_NUM = /(\d{1,2})[\/.-](\d{1,2})(?:[\/.-](\d{4}|\d{2}))?(?![\d])/;
  var RE_SEP = /^\s*(?:-|\u2013|\u2014|to|till|until|through|thru|से|तक)\s*/i;
  var KIND_WORDS = [
    ['holiday', /^(?:public |bank |school |national |gazetted |restricted |state |federal )?(?:holidays?|festival|vacation|break|day off|closed|leave|छुट्टी|अवकाश|त्योहार|त्यौहार)$/i],
    ['birthday', /^(?:birthdays?|bday|b'day|anniversary|anniversaries|wedding anniversary|जन्मदिन|सालगिरह|वर्षगांठ)$/i],
    ['event', /^(?:events?|exam|exams|meeting|appointment|function|programme|program|reminder|कार्यक्रम|परीक्षा)$/i]
  ];
  var YEARLY = /^(?:every year|yearly|annual|annually|repeats?|repeating|recurring|each year|हर साल|प्रतिवर्ष|हर वर्ष)$/i;
  var ONCE = /^(?:once|this year only|one time|one-off|not yearly|no)$/i;
  function kindOf(word) { for (var i = 0; i < KIND_WORDS.length; i++) if (KIND_WORDS[i][1].test(word)) return KIND_WORDS[i][0]; return ''; }
  /* a kind worked out from the words themselves, when the answer gives none */
  function guessKind(label) {
    var l = label.toLowerCase();
    if (/birthday|anniversary|bday|b'day|जन्मदिन|सालगिरह|वर्षगांठ/.test(l)) return 'birthday';
    if (/holiday|vacation|break\b|closed|festival|diwali|holi\b|eid|christmas|new year|छुट्टी|अवकाश/.test(l)) return 'holiday';
    return 'event';
  }
  function digits(t) { return t.replace(/[०-९]/g, function (c) { return String(c.charCodeAt(0) - 0x0966); }); }
  /* the year of a month given without one: the year that month has on this calendar */
  function yearFor(spec, m, hint) {
    if (hint) return hint;
    var list = monthsOf(spec);
    for (var i = 0; i < list.length; i++) if (list[i].m === m) return list[i].y;
    return spec.year;
  }
  function fullYear(y) { y = +y; return y < 100 ? 2000 + y : y; }
  function iso3(y, m, d) { var t = utc(y, m, d); return t.getUTCFullYear() === y && t.getUTCMonth() === m && t.getUTCDate() === d ? y + '-' + p2(m + 1) + '-' + p2(d) : ''; }
  /* findDate(text, spec, ctx) → { at, len, y, m, d } for the first date in the text, or null */
  function findDate(t, spec, cx) {
    var best = null;
    function take(at, len, y, m, d, hasYear) { if (best && best.at <= at) return; if (m < 0 || m > 11 || d < 1 || d > 31) return; best = { at: at, len: len, y: y, m: m, d: d, hasYear: hasYear }; }
    var r = RE_ISO.exec(t);
    if (r) take(r.index, r[0].length, +r[1], +r[2] - 1, +r[3], true);
    r = RE_DMY.exec(t);
    if (r) take(r.index, r[0].length, r[3] ? +r[3] : 0, monthIndex(r[2]), +r[1], !!r[3]);
    r = RE_MDY.exec(t);
    if (r) take(r.index, r[0].length, r[3] ? +r[3] : 0, monthIndex(r[1]), +r[2], !!r[3]);
    r = RE_NUM.exec(t);
    if (r && !(best && best.at <= r.index)) {
      var a = +r[1], b = +r[2], dd = a, mm2 = b;
      if (b > 12 && a <= 12) { dd = b; mm2 = a; }            /* 01/26/2027: the month came first */
      if (mm2 >= 1 && mm2 <= 12) take(r.index, r[0].length, r[3] ? fullYear(r[3]) : 0, mm2 - 1, dd, !!r[3]);
    }
    /* "26 - Republic Day" under a heading that named the month */
    if (!best && cx && cx.m >= 0) {
      var bare = /^\s*(\d{1,2})(?:st|nd|rd|th)?(?![\d\/.:-]\d)/.exec(t);
      if (bare) take(bare.index, bare[0].length, cx.y || 0, cx.m, +bare[1], !!cx.y);
    }
    if (best && !best.y) best.y = yearFor(spec, best.m, cx && cx.y);
    return best;
  }
  function cleanLabel(t) {
    return String(t || '').replace(/\*\*|__|`/g, '').replace(/^[\s|:,;.\-\u2013\u2014=>*•·]+|[\s|:,;\-\u2013\u2014=*•·]+$/g, '').replace(/\s+/g, ' ').trim();
  }
  /* one line of the answer → { from, to, label, kind, yearly } or null */
  function readLine(line, spec, cx) {
    var t = digits(String(line)).replace(/\*\*|__|`/g, '').replace(/^\s*(?:>\s*)*(?:[-*+•·]\s+|\(?\d{1,3}[.)]\s+|#+\s*)?/, '');
    t = t.replace(/^\s*(?:mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)(?:day|nesday|sday|urday)?\.?,?\s+/i, '');
    var a = findDate(t, spec, cx);
    if (!a) return null;
    var rest = t.slice(a.at + a.len), b = null, sep = RE_SEP.exec(rest);
    if (sep) {
      var after = rest.slice(sep[0].length);
      b = findDate(after, spec, null);
      if (b && b.at > 0) b = null;
      if (!b) {                                              /* "15-20 May": the second day borrows the month */
        var day = /^(\d{1,2})(?:st|nd|rd|th)?(?![\d\/.-])/.exec(after);
        if (day && +day[1] > a.d) {
          b = { at: 0, len: day[0].length, y: a.y, m: a.m, d: +day[1] };
          var yr = /^,?\s*(\d{4})(?!\d)/.exec(after.slice(b.len));          /* "Nov 8-12, 2027" */
          if (yr) { b.len += yr[0].length; b.y = a.y = +yr[1]; b.hasYear = true; }
        }
      }
      if (b) rest = after.slice(b.len);
    } else {
      /* "15 to 20 May 2027" written day first: the month and year come with the second day */
      var lead = /^\s*(\d{1,2})(?:st|nd|rd|th)?\s*(?:-|\u2013|\u2014|to|till|until)\s*/i.exec(t.slice(a.at));
      if (lead && a.len > lead[0].length && +lead[1] < a.d) { b = a; a = { y: b.y, m: b.m, d: +lead[1] }; }
    }
    if (b && !b.hasYear && b.y === a.y && (b.m < a.m)) b.y = a.y + 1;
    if (a.hasYear === false && b && b.hasYear) a.y = b.m < a.m ? b.y - 1 : b.y;
    var from = iso3(a.y, a.m, a.d), to = b ? iso3(b.y, b.m, b.d) : '';
    if (!from) return null;
    var before = t.slice(0, a.at);
    var fields = (before + ' | ' + rest).split(/\s*\|\s*|\t|\s+[-\u2013\u2014]\s+|\s*;\s*|^\s*[:\u2013\u2014-]\s*/);
    var label = '', kind = '', yearly = null, extra = [];
    fields.forEach(function (f) {
      var bits = [], x = f.replace(/\(([^)]*)\)|\[([^\]]*)\]/g, function (all, p, q) { bits.push(p != null ? p : q); return ' '; });
      x = cleanLabel(x);
      bits.forEach(function (p) {
        var used = false;
        p.split(/\s*[,/]\s*/).forEach(function (w) { w = cleanLabel(w); var k = kindOf(w); if (k) { kind = kind || k; used = true; } else if (YEARLY.test(w)) { yearly = true; used = true; } else if (ONCE.test(w)) { yearly = false; used = true; } });
        if (!used && p.trim()) x = cleanLabel(x + ' (' + p.trim() + ')');
      });
      if (!x) return;
      var parts = x.split(/\s*,\s*/), tail = parts[parts.length - 1];
      while (parts.length > 1 && (kindOf(tail) || YEARLY.test(tail) || ONCE.test(tail))) {
        if (kindOf(tail)) kind = kind || kindOf(tail); else yearly = YEARLY.test(tail);
        parts.pop(); tail = parts[parts.length - 1];
      }
      x = parts.join(', ');
      if (kindOf(x)) { kind = kind || kindOf(x); return; }
      if (YEARLY.test(x)) { yearly = true; return; }
      if (ONCE.test(x) || /^(?:yes|no|-|n\/a)$/i.test(x)) { if (/^yes$/i.test(x)) yearly = true; return; }
      if (!label) label = x; else extra.push(x);
    });
    label = label.replace(/^(?:what|label|event|occasion)\s*:\s*/i, '').slice(0, 80).trim();
    kind = kind || guessKind(label);
    if (yearly == null) yearly = kind === 'birthday';
    return { from: from, to: to && to > from ? to : '', label: label, kind: kind, yearly: !!yearly && !to };
  }
  /* a JSON list from the answer, when there is one */
  function readJson(text, spec) {
    var m = /```(?:json)?\s*([\s\S]*?)```/i.exec(text), src = m ? m[1] : text, i = src.search(/[\[{]/);
    if (i < 0) return null;
    var data = null;
    try { data = JSON.parse(src.slice(i).replace(/,\s*([\]}])/g, '$1')); } catch (e) { return null; }
    if (data && !Array.isArray(data)) { var key = Object.keys(data).filter(function (k) { return Array.isArray(data[k]); })[0]; data = key ? data[key] : null; }
    if (!Array.isArray(data)) return null;
    var out = [];
    data.forEach(function (o) {
      if (!o || typeof o !== 'object') return;
      var pick = function () { for (var j = 0; j < arguments.length; j++) if (o[arguments[j]] != null && o[arguments[j]] !== '') return String(o[arguments[j]]); return ''; };
      var lbl = pick('label', 'name', 'title', 'event', 'occasion', 'what', 'description');
      var kindW = pick('kind', 'type', 'category'), rep = o.yearly != null ? o.yearly : o.repeat != null ? o.repeat : o.recurring != null ? o.recurring : o.every_year != null ? o.every_year : o.annual;
      var line = pick('date', 'day', 'on', 'start', 'from') + (pick('end', 'to', 'until') ? ' to ' + pick('end', 'to', 'until') : '') + ' | ' + lbl.replace(/\|/g, ' ') + (kindW ? ' | ' + kindW : '');
      var it = readLine(line, spec, null);
      if (!it) return;
      if (rep != null) it.yearly = !it.to && (rep === true || /^(?:true|yes|every year|yearly|annual)$/i.test(String(rep)));
      out.push(it);
    });
    return out;
  }
  function readDates(text, spec) {
    text = String(text || '').replace(/\r\n?/g, '\n');
    var items = readJson(text, spec), cx = { m: -1, y: 0 };
    if (!items || !items.length) {
      items = [];
      text.split('\n').forEach(function (raw) {
        var line = raw.trim();
        if (!line || /^\|?\s*:?-{3,}/.test(line)) return;
        var it = readLine(line, spec, cx);
        if (it) { items.push(it); return; }
        /* a heading such as "## March 2027" or "**April**" sets the month for the lines under it */
        var h = digits(line).replace(/[*#_:|>`]/g, ' ').trim(), hm = new RegExp('^(?:[^\\d\\s]+\\s+){0,3}(' + MON_RE + ')\\.?(?:\\s+(\\d{4}))?\\s*$', 'i').exec(h);
        if (hm && h.length < 40) { var nm = monthIndex(hm[1]); cx.y = hm[2] ? +hm[2] : cx.y && nm < cx.m ? cx.y + 1 : cx.y; cx.m = nm; }
      });
    }
    var out = [], seen = {}, longCut = 0;
    items.forEach(function (it) {
      var push = function (date, label, yearly) {
        var key = date + '|' + label.toLowerCase();
        if (seen[key]) return;
        seen[key] = 1;
        out.push({ date: date, label: label, kind: it.kind, yearly: yearly });
      };
      if (!it.to) { push(it.from, it.label, it.yearly); return; }
      var a = M.date(it.from), b = M.date(it.to), days = Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000);
      if (days > 31) {
        longCut++;
        push(it.from, it.label ? it.label + ' begin' + (/s$/i.test(it.label) ? '' : 's') : '', false);
        push(it.to, it.label ? it.label + ' end' + (/s$/i.test(it.label) ? '' : 's') : '', false);
        return;
      }
      for (var i = 0; i <= days; i++) push(M.iso(new Date(a.getFullYear(), a.getMonth(), a.getDate() + i)), i ? '' : it.label, false);
    });
    if (!out.length) throw new Error('No dates were found. Paste the whole answer: each line should start with a date, like 2027-01-26 | Republic Day | holiday.');
    out.sort(function (p, q) { return p.date < q.date ? -1 : p.date > q.date ? 1 : 0; });
    var notes = [], list = monthsOf(spec), first = list[0], last = list[list.length - 1];
    var lo = first.y + '-' + p2(first.m + 1), hi = last.y + '-' + p2(last.m + 1);
    var outside = out.filter(function (d) { var ym = d.date.slice(0, 7); return !d.yearly && (ym < lo || ym > hi); }).length;
    if (outside) notes.push(outside + (outside === 1 ? ' date falls' : ' dates fall') + ' outside the months this calendar shows. ' + (outside === 1 ? 'It is' : 'They are') + ' kept in case you add months.');
    if (longCut) notes.push('Long holidays are marked on their first and last day.');
    if (out.length > 200) { notes.push('A calendar keeps 200 dates, so only the first 200 are kept.'); out = out.slice(0, 200); }
    return { dates: out, notes: notes };
  }
  function countLine(dates) {
    var n = { holiday: 0, birthday: 0, event: 0 }, parts = [];
    dates.forEach(function (d) { if (d.label) n[d.kind] = (n[d.kind] || 0) + 1; });
    if (n.holiday) parts.push(n.holiday + (n.holiday === 1 ? ' holiday' : ' holidays'));
    if (n.birthday) parts.push(n.birthday + (n.birthday === 1 ? ' birthday or anniversary' : ' birthdays and anniversaries'));
    if (n.event) parts.push(n.event + (n.event === 1 ? ' other date' : ' other dates'));
    return parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts[0] || '';
  }
  function rangeText(spec) {
    var list = monthsOf(spec), a = list[0], b = list[list.length - 1];
    return EN_MONTHS[a.m] + ' ' + a.y + (list.length > 1 ? ' to ' + EN_MONTHS[b.m] + ' ' + b.y : '');
  }
  var AI = {
    name: 'dates',
    label: 'Get dates from ChatGPT or Gemini',
    addLabel: 'Add to my dates',
    replaceLabel: 'Replace my dates',
    ask: [
      { id: 'what', type: 'text', rows: 2, label: 'What should go on the calendar', max: 300, placeholder: 'My family\'s birthdays and anniversaries, school holidays', value: 'Public holidays, festivals and school holidays' },
      { id: 'where', type: 'text', label: 'Country, state or city', max: 80, placeholder: 'India', value: '' },
      { id: 'people', type: 'text', rows: 3, label: 'Birthdays and anniversaries you know', max: 1200, placeholder: 'Anika 9 January, Rohan 12 March, Maya and Dev married 21 June', value: '' }
    ],
    prompt: function (spec, a) {
      a = a || {};
      var list = monthsOf(spec), first = list[0], last = list[list.length - 1], lang = (LANGS.filter(function (l) { return l[0] === spec.lang; })[0] || [])[1];
      var what = String(a.what || '').trim() || 'public holidays, festivals and school holidays';
      var lines = [
        'I am making a printed calendar for ' + rangeText(spec) + '.',
        'Please list the dates to mark on it: ' + what + (String(a.where || '').trim() ? ', for ' + String(a.where).trim() : '') + '.'
      ];
      if (String(a.people || '').trim()) lines.push('Birthdays and anniversaries to include (put each one in every year it falls in): ' + String(a.people).trim());
      lines.push('',
        'Write one date on each line, in exactly this form:',
        'YYYY-MM-DD | what it is | holiday, birthday or event | every year',
        'Leave out "every year" when the date changes from year to year. Use "birthday" for anniversaries too.',
        'For a holiday that lasts several days, give the first and the last day:',
        first.y + '-05-15 to ' + first.y + '-06-30 | Summer holidays | holiday',
        '',
        'For example:',
        '2027-01-26 | Republic Day | holiday | every year',
        '2027-03-12 | Rohan\'s birthday | birthday | every year',
        '2027-11-08 to 2027-11-12 | Diwali holidays | holiday',
        '',
        'Keep "what it is" short, under 40 characters. Only dates from ' + EN_MONTHS[first.m] + ' ' + first.y + ' to ' + EN_MONTHS[last.m] + ' ' + last.y + '. Use the real dates for those years; if you are not sure of a date, leave it out rather than guess.');
      if (spec.lang !== 'en' && lang) lines.push('Write "what it is" in ' + lang.replace(/\s*\(.*\)$/, '') + '.');
      lines.push('Reply with only the list in this format, nothing before or after it.');
      return lines.join('\n');
    },
    parse: function (text, spec) {
      var r = readDates(text, spec), words = countLine(r.dates), named = r.dates.filter(function (d) { return d.label; }).length;
      return { patch: { dates: r.dates }, count: named || r.dates.length,
        summary: 'Found ' + (named || r.dates.length) + ((named || r.dates.length) === 1 ? ' date' : ' dates') + (words ? ': ' + words + '.' : '.'), notes: r.notes };
    },
    add: function (spec, patch) {
      var seen = {}, out = [];
      spec.dates.concat(patch.dates || []).forEach(function (d) { var k = d.date + '|' + String(d.label || '').toLowerCase(); if (!seen[k]) { seen[k] = 1; out.push(d); } });
      out.sort(function (p, q) { return p.date < q.date ? -1 : p.date > q.date ? 1 : 0; });
      return { dates: out.slice(0, 200) };
    },
    example: '2027-01-01 | New Year\'s Day | holiday | every year\n2027-01-09 | Anika\'s birthday | birthday | every year\n2027-01-14 | Makar Sankranti | holiday\n' +
      '2027-01-26 | Republic Day | holiday | every year\n2027-03-12 | Rohan\'s birthday | birthday | every year\n2027-03-22 | Holi | holiday\n' +
      '2027-05-15 to 2027-06-30 | Summer holidays | holiday\n2027-06-21 | Maya and Dev\'s anniversary | birthday | every year\n' +
      '2027-08-15 | Independence Day | holiday | every year\n2027-10-02 | Gandhi Jayanti | holiday | every year\n2027-10-29 to 2027-11-02 | Diwali holidays | holiday\n' +
      '2027-12-25 | Christmas Day | holiday | every year'
  };

  /* ---------- switching templates keeps what the person made ----------
     carry(prev, next, { from, to }) → the next spec with the person's own dates, photos, notes, title, year and style
     kept, when they changed them from what the old template had. Used by the studio when one is asked for. */
  function carry(prev, next, info) {
    var def = M.get('calendar');
    if (!def || !prev || !next) return next;
    var was = info && info.from ? M.templateSpec(def, info.from) : null, out = M.clone(next);
    function mine(k) { return !was || JSON.stringify(prev[k]) !== JSON.stringify(was[k]); }
    function ownPics(s) { return /"pic:/.test(JSON.stringify([s.photo, s.photos])); }
    if (Array.isArray(prev.dates) && prev.dates.length && mine('dates')) out.dates = M.clone(prev.dates);
    if (ownPics(prev)) { out.photo = prev.photo; out.photos = M.clone(prev.photos); out.photoMode = prev.photoMode; }
    if ((prev.monthNotes || []).some(function (n) { return n && String(n.text || '').trim(); })) out.monthNotes = M.clone(prev.monthNotes);
    ['title', 'year', 'lang', 'school', 'schoolName', 'schoolLine', 'crest'].forEach(function (k) { if (prev[k] !== undefined && mine(k)) out[k] = prev[k]; });
    if (mine('firstMonth') && mine('year')) out.firstMonth = prev.firstMonth;
    if (prev.look && mine('look')) { out.look = prev.look; out.accent = prev.accent; out.decor = prev.decor; }
    return M.clean(def, out);
  }

  function controls(s) {
    var months = monthsOf(s), styled = !!(M.style && M.style(s.look));
    function is() { var a = arguments; return function (x) { for (var i = 0; i < a.length; i++) if (x.layout === a[i]) return true; return false; }; }
    function noted(x) { return x.layout === 'notes' || x.layout === 'planner' || (x.layout === 'quarter' && x.orientation === 'landscape') || (x.layout === 'photo' && x.photoPlace === 'side'); }
    return [
      { id: 'title', type: 'text', label: 'Title', group: 'Content', max: 120, placeholder: 'Family, school or shop name' },
      { id: 'school', type: 'toggle', label: 'School or college calendar', group: 'Content', help: 'Adds the school\'s name, crest and address. Your school profile fills them in.' },
      { id: 'schoolName', type: 'text', label: 'School or college name', group: 'Content', max: 120, placeholder: 'Greenfield Public School', when: function (x) { return x.school; } },
      { id: 'crest', type: 'image', label: 'Crest or logo', group: 'Content', tabs: ['upload', 'illus', 'icons'], when: function (x) { return x.school; } },
      { id: 'schoolLine', type: 'text', label: 'Address and phone', group: 'Content', max: 200, placeholder: '14 Lake Road, Pune  ·  020 2555 0101', help: 'Printed at the foot of each month when the line below is empty.', when: function (x) { return x.school; } },
      { id: 'year', type: 'number', label: 'Year', group: 'Content', min: 1900, max: 2200, step: 1 },
      { id: 'firstMonth', type: 'select', label: 'First month', group: 'Content', help: 'Pick April or July for a school year.', options: EN_MONTHS.map(function (n, i) { return [String(i + 1), n]; }) },
      { id: 'months', type: 'number', label: 'How many months', group: 'Content', min: 1, max: 18, step: 1 },
      { id: 'lang', type: 'select', label: 'Language of months and days', group: 'Content', options: LANGS },
      { id: 'dates', type: 'rows', label: 'Dates to mark', group: 'Content', max: 200, addLabel: 'Add a date', help: 'Holidays, birthdays and events are printed inside the day.',
        blank: { date: months[0].y + '-' + p2(months[0].m + 1) + '-01', label: '', kind: 'event', yearly: false },
        itemLabel: function (it) { return (it.label || (it.kind === 'holiday' ? 'Holiday' : 'Marked day')) + (it.date ? ', ' + it.date.slice(8, 10) + '/' + it.date.slice(5, 7) : ''); },
        fields: [{ id: 'date', type: 'date', label: 'Date' }, { id: 'label', type: 'text', label: 'What is it', max: 80, placeholder: 'Sports day' },
          { id: 'kind', type: 'select', label: 'Kind', options: [['holiday', 'Holiday', { swatch: '#C62828' }], ['birthday', 'Birthday', { swatch: '#A21CAF' }], ['event', 'Event', { swatch: '#1D4E89' }]] },
          { id: 'yearly', type: 'toggle', label: 'Every year' }] },
      { id: 'addSamples', type: 'action', label: 'Add sample dates', group: 'Content', run: function (x) {
        var y = monthsOf(x)[0], a = y.y + '-' + p2(y.m + 1) + '-';
        return { dates: x.dates.concat([D(a + '01', 'First day', 'event'), D(a + '08', 'Asha\'s birthday', 'birthday', true), D(a + '15', 'Holiday', 'holiday'), D(a + '22', 'Parents\' evening', 'event')]).slice(0, 200) };
      } },
      { id: 'sortDates', type: 'action', label: 'Sort the dates', group: 'Content', run: function (x) {
        return { dates: x.dates.slice().sort(function (p, q) { return (p.yearly ? p.date.slice(5) : p.date) < (q.yearly ? q.date.slice(5) : q.date) ? -1 : 1; }) };
      } },
      { id: 'eventList', type: 'toggle', label: 'List the dates on the page', group: 'Content', when: is('month', 'photo', 'notes', 'planner', 'year') },
      { id: 'listTitle', type: 'text', label: 'Heading for the list of dates', group: 'Content', max: 60, when: function (x) { return x.eventList && is('month', 'photo', 'notes', 'planner', 'year')(x); } },
      { id: 'notesTitle', type: 'text', label: 'Heading for the notes', group: 'Content', max: 60, when: is('notes', 'planner', 'quarter', 'photo') },
      { id: 'monthNotes', type: 'rows', label: 'Notes for each month', group: 'Content', max: 18, help: 'Printed on the lines for notes. You can also click the lines on the page and type.', when: noted,
        itemLabel: function (it, i) { var mo = months[i]; var t = String(it.text || '').replace(/\s+/g, ' ').trim(); return (mo ? EN_MONTHS[mo.m] : 'Not used') + (t ? ': ' + t.slice(0, 40) : ''); },
        fields: [{ id: 'text', type: 'text', label: 'Note', rows: 3, max: 600, placeholder: 'Pay the school fees by the 10th' }] },
      { id: 'columns', type: 'lines', label: 'Columns to fill in', group: 'Content', max: 6, rows: 3, placeholder: 'Morning', help: 'One per line, such as Morning, Evening, Night.', when: is('list') },
      { id: 'footer', type: 'text', label: 'Line at the foot of the page', group: 'Content', max: 200, placeholder: 'Address, phone number or a saying' },

      { id: 'layout', type: 'select', label: 'Kind of calendar', group: 'Layout', options: [['month', 'One month a page', { icon: 'grid', note: 'Big boxes to write in' }], ['photo', 'Photo calendar', { icon: 'pics', note: 'A picture for every month' }],
        ['year', 'Year on one page', { icon: 'boxes', note: 'Every month at a glance' }], ['notes', 'Month with notes', { icon: 'cols2', note: 'Lines for notes beside the month' }],
        ['quarter', 'Three months a page', { icon: 'cols3', note: 'For a desk' }], ['planner', 'Planner page', { icon: 'lines', note: 'Small months and lines' }], ['list', 'List, one line a day', { icon: 'list', note: 'For rosters and duties' }]] },
      { id: 'makePhoto', type: 'action', label: 'Make it a photo calendar', group: 'Layout', help: 'A picture above or beside every month.', when: function (x) { return x.layout !== 'photo'; }, run: function () { return { layout: 'photo' }; } },
      { id: 'photoPlace', type: 'select', label: 'Photo goes', group: 'Layout', options: [['top', 'On top', { icon: 'portrait' }], ['side', 'Beside', { icon: 'landscape' }]], when: is('photo') },
      { id: 'photoMode', type: 'select', label: 'Photos', group: 'Layout', options: [['one', 'One for every month'], ['each', 'A different one each month']], when: is('photo') },
      { id: 'photo', type: 'image', label: 'Photo', group: 'Layout', samples: SAMPLE_PHOTOS, tabs: PHOTO_TABS, when: function (x) { return x.layout === 'photo' && x.photoMode === 'one'; } },
      { id: 'photos', type: 'rows', label: 'Photos, in month order', group: 'Layout', max: 18, addLabel: 'Add a photo', blank: { photo: '' }, help: 'A month with no photo takes the next one in turn.',
        when: function (x) { return x.layout === 'photo' && x.photoMode === 'each'; },
        itemLabel: function (it, i) { var mo = months[i]; return (mo ? EN_MONTHS[mo.m] : 'Spare photo') + (it.photo ? '' : ', no photo yet'); },
        fields: [{ id: 'photo', type: 'image', label: 'Photo', samples: SAMPLE_PHOTOS, tabs: PHOTO_TABS }] },
      { id: 'weekStart', type: 'select', label: 'Week starts on', group: 'Layout', options: [['sun', 'Sunday'], ['mon', 'Monday'], ['sat', 'Saturday']] },
      { id: 'weekend', type: 'select', label: 'Weekend days', group: 'Layout', options: [['satsun', 'Sat and Sun'], ['sun', 'Sunday only'], ['frisat', 'Fri and Sat']] },
      { id: 'shade', type: 'toggle', label: 'Shade the weekend', group: 'Layout' },
      { id: 'weekNumbers', type: 'toggle', label: 'Week numbers', group: 'Layout', when: is('month', 'photo', 'notes', 'quarter') },
      { id: 'neighbours', type: 'toggle', label: 'Show days of the months before and after', group: 'Layout', when: is('month', 'photo', 'notes', 'quarter') },
      { id: 'miniMonths', type: 'toggle', label: 'Small months in the heading', group: 'Layout', help: 'The month before and the month after.', when: is('month', 'notes', 'list') },
      { id: 'moon', type: 'toggle', label: 'Moon phases', group: 'Layout', help: 'New moon, full moon and the quarters, worked out for each year.', when: is('month', 'photo', 'notes', 'quarter', 'list') },

      { id: 'header', type: 'select', label: 'Heading style', group: 'Look', options: [['plain', 'Simple', { icon: 'left' }], ['band', 'Colour band', { icon: 'shape' }], ['centre', 'Centred', { icon: 'centre' }], ['number', 'Big number', { sample: '01' }]] },
      { id: 'cell', type: 'select', label: 'Day boxes', group: 'Look', options: [['boxed', 'Boxes', { icon: 'grid' }], ['lines', 'Lines', { icon: 'lines' }], ['dots', 'Dots', { sample: '· · ·' }], ['open', 'Tiles', { icon: 'boxes' }]], when: is('month', 'photo', 'notes', 'quarter') },
      { id: 'numPos', type: 'select', label: 'Date number sits', group: 'Look', options: [['left', 'Left', { icon: 'left' }], ['centre', 'Centre', { icon: 'centre' }], ['right', 'Right', { icon: 'right' }]], when: is('month', 'photo', 'notes', 'quarter') },
      { id: 'numSize', type: 'select', label: 'Date number size', group: 'Look', options: [['small', 'Small'], ['medium', 'Medium'], ['large', 'Large'], ['huge', 'Huge']], when: is('month', 'photo', 'notes', 'quarter') },
      { id: 'accent', type: 'color', label: 'Colour', group: 'Look', options: ['#C2410C', '#B91C1C', '#BE185D', '#7C3AED', '#1D4ED8', '#0369A1', '#0F766E', '#4D7C0F', '#334155', '#16131C'] },
      { id: 'rainbow', type: 'toggle', label: 'A new colour every month', group: 'Look', help: 'Twelve bright colours in turn, one for each month.' },
      { id: 'decor', type: 'select', label: 'Decoration', group: 'Look', options: [['full', 'Full'], ['quiet', 'Light'], ['none', 'None']], help: s.look === 'watercolour' || s.look === 'japanese' ? 'Around the days this style always stays light, so nothing sits behind them.' : 'Light keeps white paper and saves ink.', when: function (x) { return !!(M.style && M.style(x.look)); } },
      { id: 'font', type: 'font', label: 'Font', group: 'Look', options: FONTS, when: function (x) { return !(M.style && M.style(x.look)); } },
      { id: 'inkSaver', type: 'toggle', label: 'Save ink', group: 'Look', help: styled ? 'Swaps solid colour for outlines. For the style\'s decoration choose Light above.' : 'Swaps solid colour for outlines and lighter shading.' },

      { id: 'paper', type: 'select', label: 'Paper', group: 'Paper', options: [['a4', 'A4'], ['letter', 'US Letter'], ['a5', 'A5'], ['a3', 'A3']] },
      { id: 'orientation', type: 'select', label: 'Direction', group: 'Paper', options: [['portrait', 'Upright', { icon: 'portrait' }], ['landscape', 'Sideways', { icon: 'landscape' }]] }
    ];
  }

  M.define({
    id: 'calendar',
    css: 'assets/css/mini/calendar.css',
    defaults: DEFAULTS,
    shapes: { dates: { date: '', label: '', kind: 'event', yearly: false }, photos: { photo: '' }, columns: '', monthNotes: { text: '' } },
    maxItems: { dates: 200, photos: 18, columns: 6, monthNotes: 18 },
    maxPages: 18,
    styles: STYLE_IDS,
    onLook: onLook,
    fonts: function (s) {
      var f = String(s.font || 'Inter'), out = M.style && M.style(s.look) ? [] : [[f, 400], [f, 700]];
      scriptFonts(s).forEach(function (x) { out.push([x, 400], [x, 700]); });
      return out.concat(M.lookFonts ? M.lookFonts(s) : []);
    },
    templates: TEMPLATES,
    controls: controls,
    clean: function (s) {
      s.year = M.clamp(Math.round(s.year) || 2027, 1900, 2200);
      s.months = M.clamp(Math.round(s.months) || 12, 1, 18);
      s.font = String(s.font || '').replace(/["\\;{}<>]/g, '').trim().slice(0, 60) || 'Inter';
      s.dates.forEach(function (d) { if (KINDS.indexOf(d.kind) < 0) d.kind = 'event'; if (d.date && !M.date(d.date)) d.date = ''; });
      /* one note, and on a photo calendar with a photo each month one photo, for every month the calendar shows */
      while (s.monthNotes.length < s.months) s.monthNotes.push({ text: '' });
      if (s.photoMode === 'each') while (s.photos.length < s.months) s.photos.push({ photo: '' });
      if (DECOR.indexOf(s.decor) < 0) s.decor = 'full';
      return s;
    },
    /* the school profile fills only the school's own lines, which only a school calendar prints */
    profile: {
      schoolName: 'name',
      schoolLine: function (p) { return [p.address, p.phone, p.website].filter(Boolean).join('  ·  '); },
      crest: 'logo'
    },
    wizard: WIZARD,
    ai: AI,
    carry: carry,
    /* the school profile card and wizard step only for a school or college calendar */
    profileWhen: function (s) { return !!s.school; },
    title: function (s) { return 'Calendar ' + yearLabel(monthsOf(s)); },
    render: render
  });
})();
