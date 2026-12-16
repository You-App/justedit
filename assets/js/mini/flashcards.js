/* JustEdit mini apps: the flashcard maker (docs/MINIAPPS.md). Print-and-cut cards with a front and a back.
   Three ways to print: two-sided (a sheet of fronts, then a sheet of backs mirrored so each back lands behind its front),
   fold in half (front and back next to each other with a fold line, for a one-sided printer) and fronts only.
   Cards are equal, placed in millimetres, and every word is fitted to its card. Dots and shapes are drawn here in SVG,
   so number and shape cards need no picture files. Nothing leaves the device. ES2018. */
(function () {
  'use strict';
  var M = window.LE && window.LE.mini;
  if (!M) return;

  /* family → the weight its big words are set in */
  var FONTS = { 'Nunito': 800, 'Lexend': 600, 'Atkinson Hyperlegible': 700, 'Baloo 2': 700, 'Fredoka': 600, 'Comic Neue': 700, 'Patrick Hand': 400, 'Inter': 700, 'Fraunces': 700 };
  var FONT_LIST = Object.keys(FONTS);
  var PER = ['1', '2', '4', '6', '8', '9', '12'];
  var PT = 2.8346;                       /* points in a millimetre */
  var PAD_X = 12, PAD_Y = 15;            /* page margins in mm: the same left and right, top and bottom, so a turned sheet lines up */
  var MAX_CARDS = 200;
  var GUIDE = '#8E8B99';
  var BLANK = { front: '', back: '', note: '', backNote: '', photo: '', picture: '' };

  function r2(v) { return Math.round(v * 100) / 100; }
  function trim(v) { return String(v == null ? '' : v).replace(/^\s+|\s+$/g, ''); }
  function card(front, back, note, backNote, picture, photo) { return { front: front || '', back: back || '', note: note || '', backNote: backNote || '', photo: photo || '', picture: picture || '' }; }
  /* "front | back | small line under the front | small line under the back", one card per line (a tab works too) */
  function parseLines(lines) {
    var out = [];
    (lines || []).forEach(function (ln) {
      var s = trim(ln);
      if (!s) return;
      var p = s.split(s.indexOf('|') >= 0 ? '|' : '\t').map(trim);
      if (!p[0] && !p[1]) return;
      out.push(card(p[0], p[1], p[2], p[3]));
    });
    return out;
  }
  function isBlank(c) { return !trim(c.front) && !trim(c.back) && !trim(c.note) && !trim(c.backNote) && !c.photo && !trim(c.picture); }

  /* ---------- cards from an AI assistant: the prompt, and a forgiving reader for its answer ----------
     The prompt asks for one card a line, "front | back". The reader also takes what assistants really send: numbers and
     bullets, bold terms, "Term: meaning" and "Term - meaning", markdown tables, "Front: / Back:" and "Q: / A:" pairs on
     two lines, a JSON block, Windows line ends, a title line, and chatter before and after. */
  var AI_KINDS = {
    term: ['a term or a key word', 'its meaning in one short, simple sentence', 'Evaporation | When a liquid turns into a gas, like a puddle drying in the sun.'],
    qa: ['a short question', 'its answer, in a few words', 'What is the largest planet? | Jupiter'],
    word: ['a word or a letter', 'a simple thing a child can picture that goes with it', 'B | ball'],
    translate: ['a word or a short phrase', 'the same in the other language', 'Bonjour | Hello']
  };
  function aiPrompt(spec, a) {
    a = a || {};
    var kind = AI_KINDS[a.kind] ? a.kind : 'term', k = AI_KINDS[kind], n = M.clamp(Math.round(Number(a.count) || 20), 1, MAX_CARDS);
    var topic = trim(a.topic) || trim(spec.title) || 'a topic of your choice', klass = trim(a.klass), lang = trim(a.lang) || 'English', lines = [];
    lines.push('Make ' + n + ' flashcards about "' + topic + '"' + (klass ? ' for ' + klass + ' students' : '') + '.');
    if (kind === 'translate') lines.push('The front is in ' + lang + '; the back is the same word in ' + (trim(a.lang2) || 'English') + '.');
    else lines.push('Write them in ' + lang + (klass ? ', with words that suit this class' : '') + '.');
    lines.push('Each card has a front and a back. Front: ' + k[0] + '. Back: ' + k[1] + '.');
    lines.push('');
    lines.push('Write one card on each line in exactly this format:');
    lines.push('front | back');
    lines.push('');
    lines.push('For example:');
    lines.push(k[2]);
    lines.push('');
    lines.push('You may add a third part with a short hint for the front, like: abundant | more than enough | adjective');
    lines.push('No numbers, no headings, no table, no notes. Keep each back under 15 words.');
    lines.push('Reply with only the cards in this format.');
    return lines.join('\n');
  }
  function unmark(t) { return String(t).replace(/\*\*([^*]*)\*\*/g, '$1').replace(/__([^_]+)__/g, '$1').replace(/`+/g, '').replace(/^\s*>+\s?/, '').replace(/^\s*#{1,6}\s+/, '').replace(/\s+/g, ' ').trim(); }
  var HEAD_CELL = /^(term|terms|front|word|words|question|questions|q|english|key word|card|definition|meaning|back|answer|answers|a|translation|no\.?|#|sr\.?|s\.? ?no\.?)$/i;
  function cardFrom(parts) { return card(trim(parts[0]), trim(parts[1]), trim(parts[2]), trim(parts[3])); }
  function parseCards(text) {
    text = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
    var out = [], title = '', json = null, fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(text), m;
    try { json = JSON.parse(fence ? fence[1] : text); } catch (e) { json = null; }
    if (!json && !fence) { var a0 = text.indexOf('['), b0 = text.lastIndexOf(']'); if (a0 >= 0 && b0 > a0) { try { json = JSON.parse(text.slice(a0, b0 + 1)); } catch (e2) { json = null; } } }
    if (json && typeof json === 'object') {
      if (!Array.isArray(json)) { title = trim(json.title || json.name || ''); json = json.cards || json.flashcards || json.items || []; }
      (Array.isArray(json) ? json : []).forEach(function (x) {
        if (Array.isArray(x)) { if (trim(x[0]) || trim(x[1])) out.push(cardFrom(x.map(String))); return; }
        if (typeof x === 'string') { var p0 = x.split('|'); if (p0.length > 1) out.push(cardFrom(p0)); return; }
        if (!x || typeof x !== 'object') return;
        var f = x.front || x.term || x.question || x.q || x.word || x.prompt || '', b = x.back || x.definition || x.meaning || x.answer || x.a || x.translation || '';
        if (trim(f) || trim(b)) out.push(card(trim(String(f)), trim(String(b)), trim(String(x.hint || x.note || x.type || '')), trim(String(x.backNote || x.example || ''))));
      });
    }
    if (!out.length) {
      var lines = text.split('\n'), pend = null, singles = [];
      for (var i = 0; i < lines.length; i++) {
        var raw = lines[i];
        if (/^\s*```/.test(raw) || !raw.trim()) continue;
        var l = unmark(raw);
        if (/^\|?\s*:?-{2,}/.test(l) || /^[-=*_]{3,}$/.test(l)) continue;
        if ((m = /^(?:title|set name|set)\s*[:\-–]\s*(.+)$/i.exec(l))) { title = m[1].trim(); continue; }
        /* a heading line (markdown or all in bold): before the first card it names the set, later it is skipped */
        if (/^\s*(?:#{1,6}\s|\*\*[^*|]+\*\*\s*:?\s*$|__[^_|]+__\s*$)/.test(raw)) { if (!out.length && !title) title = l.replace(/^(?:flash\s?cards?|cards?)\s*(?:on|about|[:\-–])\s*/i, '').replace(/[:：]\s*$/, ''); continue; }
        /* "Front: x" then "Back: y", or "Q: x" then "A: y" */
        if ((m = /^(?:\d{1,3}\s*[.)]\s*)?(?:front|term|word|question|q)\s*\d*\s*[:\-–]\s*(.+)$/i.exec(l)) && !/\|/.test(l)) {
          var inline = /^(.*?)\s+(?:back|definition|meaning|answer|a)\s*[:\-–]\s*(.+)$/i.exec(m[1]);
          if (inline) { out.push(card(inline[1].trim(), inline[2].trim())); pend = null; } else pend = m[1].trim();
          continue;
        }
        if (pend != null && (m = /^(?:back|definition|meaning|answer|a)\s*[:\-–]\s*(.+)$/i.exec(l))) { out.push(card(pend, m[1].trim())); pend = null; continue; }
        var bullet = /^(?:[-*•·▪◦●]\s+|\(?\d{1,3}\s*[.):\]]\s*)/.exec(l), body = bullet ? l.slice(bullet[0].length) : l, parts = null;
        if (/\|/.test(body)) {
          body = body.trim().replace(/^\|/, '').replace(/\|$/, '');
          parts = body.split('|').map(trim);
          if (parts.length && /^\d{1,3}$/.test(parts[0])) parts.shift();       /* a table's number column */
          if (parts.every(function (c) { return !c || HEAD_CELL.test(c); })) continue;
        } else if (/\t/.test(body)) parts = body.split('\t').map(trim);
        else {
          var seps = [/\s*→\s*|\s*->\s*|\s*=>\s*/, /\s+[–—]\s+/, /\s+-\s+/, /\s+=\s+/, /:\s+/];
          for (var k = 0; k < seps.length && !parts; k++) { var sm = seps[k].exec(body); if (sm && sm.index > 0) parts = [body.slice(0, sm.index), body.slice(sm.index + sm[0].length)]; }
        }
        if (parts && (trim(parts[0]) || trim(parts[1])) && parts.length > 1) { out.push(cardFrom(parts)); continue; }
        if (bullet && body.trim()) singles.push(body.trim());
      }
      /* a plain list of words (sight words, spellings): one card each, the word on the front */
      if (!out.length && singles.length) singles.forEach(function (w) { out.push(card(w)); });
    }
    out = out.filter(function (c) { return !isBlank(c); }).map(function (c) {
      return { front: c.front.slice(0, 300), back: c.back.slice(0, 600), note: c.note.slice(0, 80), backNote: c.backNote.slice(0, 80), photo: '', picture: '' };
    });
    if (!out.length) throw new Error('No cards were found. Paste the whole answer: one card on each line, with | between the front and the back.');
    var notes = [], longBacks = out.filter(function (c) { return c.back.length > 140; }).length;
    if (out.length > MAX_CARDS) notes.push('Only the first ' + MAX_CARDS + ' cards are kept.');
    if (longBacks) notes.push(longBacks === 1 ? 'One back is long, so its words print smaller.' : longBacks + ' backs are long, so their words print smaller.');
    var patch = { cards: out.slice(0, MAX_CARDS) };
    if (title) patch.title = title.slice(0, 80);
    return { patch: patch, count: patch.cards.length, summary: 'Found ' + patch.cards.length + (patch.cards.length === 1 ? ' card.' : ' cards.'), notes: notes };
  }
  var AI_EXAMPLE = 'Evaporation | When a liquid turns into a gas, like a puddle drying in the sun.\nCondensation | When a gas cools and turns back into drops of liquid.\nPrecipitation | Water that falls from clouds as rain, snow or hail.\nCollection | Water gathering in rivers, lakes and seas.';

  /* ---------- design styles: what each one does to a card ----------
     Cards are cut out, so a style dresses each card, not the sheet: the page asks for no decoration of its own (which also
     keeps the margins, so a two-sided sheet still lines up). The faces and colours come from the style. */
  var LOOKS = ['colour-pop', 'comic', 'gradient', 'japanese', 'origami', 'minimal', 'notebook', 'watercolour'];
  var SECOND = { 'colour-pop': '#2563EB', comic: '#1D4ED8', gradient: '#DB2777', japanese: '#3F3A36', origami: '#2F6F8F', minimal: '#0F0F12', notebook: '#2F5BEA', watercolour: '#7A5BB5' };
  var POP = ['#FFC83D', '#2CC6A0', '#3DA9FC', '#8B5CF6'];
  function motif(env, lk, col, g, back, index) {
    var id = lk.id, w = r2(g.fw), h = r2(g.fh), kids = [], s = Math.min(w, h), i, j;
    function C(x, y, r, fill, more) { var a = { cx: r2(x), cy: r2(y), r: r2(r), fill: fill }, k; if (more) for (k in more) a[k] = more[k]; kids.push(env.svg('circle', a)); }
    function Pg(pts, fill, more) { var a = { points: pts.map(function (p) { return r2(p[0]) + ',' + r2(p[1]); }).join(' '), fill: fill }, k; if (more) for (k in more) a[k] = more[k]; kids.push(env.svg('polygon', a)); }
    if (id === 'colour-pop') {
      var u = s * 0.045;
      C(w - u * 2.2, u * 2.2, u, POP[index % 4]); C(w - u * 4.6, u * 1.7, u * 0.62, POP[(index + 1) % 4]); C(w - u * 1.9, u * 4.7, u * 0.55, POP[(index + 2) % 4]);
      if (!back) { C(u * 1.7, h - u * 1.7, u * 0.7, 'none', { stroke: POP[(index + 3) % 4], 'stroke-width': r2(u * 0.35) }); }
    } else if (id === 'comic') {
      var R = s * 0.34, p = Math.max(1.6, s * 0.04);
      for (j = 0; j * p < R; j++) for (i = 0; i * p < R; i++) {
        var dx = i * p + (j % 2 ? p / 2 : 0), dy = j * p, d = Math.sqrt(dx * dx + dy * dy);
        if (d < R) C(w - dx - p * 0.6, dy + p * 0.6, p * 0.36 * (1 - d / R) + 0.05, back ? '#141414' : col.main, { 'fill-opacity': back ? 0.22 : 0.55 });
      }
    } else if (id === 'origami') {
      var f = s * 0.3;
      Pg([[0, h], [0, h - f], [f * 0.9, h]], M.lighten(col.main, 0.55));
      Pg([[0, h - f], [f * 0.55, h - f * 0.35], [f * 0.9, h]], M.lighten(col.main, 0.25));
      Pg([[0, h - f], [0, h - f * 1.5], [f * 0.55, h - f * 0.35]], M.lighten(col.main, 0.72));
    } else if (id === 'watercolour') {
      var cx = w * 0.88, cy = h * 0.14, r = s * 0.3;
      C(cx, cy, r, col.main, { 'fill-opacity': 0.16 }); C(cx - r * 0.45, cy + r * 0.3, r * 0.7, col.main, { 'fill-opacity': 0.14 }); C(cx + r * 0.2, cy - r * 0.35, r * 0.5, col.main, { 'fill-opacity': 0.12 });
      C(w * 0.1, h * 0.9, r * 0.55, col.main, { 'fill-opacity': 0.12 }); C(w * 0.17, h * 0.95, r * 0.35, col.main, { 'fill-opacity': 0.1 });
    } else if (id === 'minimal') {
      kids.push(env.svg('rect', { x: 0, y: 0, width: r2(Math.min(10, w * 0.22)), height: 0.9, fill: col.main }));
    } else return null;
    var n = env.svg('svg', { 'class': 'fc-motif', viewBox: '0 0 ' + w + ' ' + h, preserveAspectRatio: 'none', 'aria-hidden': 'true' }, kids);
    return n;
  }

  /* ---------- drawn pictures: dots for numbers, shapes and colours ---------- */
  var WORDS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
  var SHAPES = { circle: 'circle', oval: 'oval', ellipse: 'oval', square: 'square', rectangle: 'rectangle', oblong: 'rectangle', triangle: 'triangle', diamond: 'diamond', rhombus: 'diamond',
    pentagon: 'pentagon', hexagon: 'hexagon', octagon: 'octagon', star: 'star', heart: 'heart', crescent: 'crescent', moon: 'crescent', cross: 'cross', plus: 'cross', arrow: 'arrow',
    semicircle: 'semicircle', trapezium: 'trapezium', trapezoid: 'trapezium', parallelogram: 'parallelogram', kite: 'kite' };
  var COLOURS = { red: '#E53935', orange: '#FB8C00', yellow: '#FDD835', green: '#43A047', blue: '#1E88E5', purple: '#8E24AA', violet: '#8E24AA', pink: '#EC5F9F', brown: '#795548', black: '#212121', white: '#FFFFFF', grey: '#9E9E9E', gray: '#9E9E9E' };
  function tokens(s) { return String(s || '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean); }
  function countOf(s) {
    var t = tokens(s), i, n;
    for (i = 0; i < t.length; i++) {
      n = /^\d+$/.test(t[i]) ? parseInt(t[i], 10) : WORDS.indexOf(t[i]) + 1;
      if (n >= 1 && n <= 20) return n;
    }
    return 0;
  }
  /* drawing(spec, card) → { kind: 'dots', n } | { kind: 'shape', shape, colour } | null. What a card says in "Picture to
     draw" wins; left empty, the picture is worked out from the card's own words. */
  function drawing(spec, c) {
    if (spec.picture === 'none') return null;
    var own = trim(c.picture), src = own || (c.front + ' ' + c.back);
    if (spec.picture === 'dots') { var n = own ? countOf(own) : (countOf(c.front) || countOf(c.back)); return n ? { kind: 'dots', n: n } : null; }
    var t = tokens(src), shape = '', colour = '', i;
    for (i = 0; i < t.length; i++) { if (!shape && SHAPES[t[i]]) shape = SHAPES[t[i]]; if (!colour && COLOURS[t[i]]) colour = COLOURS[t[i]]; }
    return shape || colour ? { kind: 'shape', shape: shape || 'blob', colour: colour } : null;
  }
  function polygon(n, r, start) {
    var pts = [];
    for (var i = 0; i < n; i++) { var a = (start + i * 360 / n) * Math.PI / 180; pts.push(r2(50 + r * Math.cos(a)) + ',' + r2(50 + r * Math.sin(a))); }
    return pts.join(' ');
  }
  function starPoints(outer, inner) {
    var pts = [];
    for (var i = 0; i < 10; i++) { var a = (-90 + i * 36) * Math.PI / 180, r = i % 2 ? inner : outer; pts.push(r2(50 + r * Math.cos(a)) + ',' + r2(53 + r * Math.sin(a))); }
    return pts.join(' ');
  }
  function shapeSvg(env, d, fallback) {
    var fill = d.colour || fallback, stroke = fill === '#FFFFFF' ? '#9A97A3' : M.darken(fill, 0.3);
    var a = { fill: fill, stroke: stroke, 'stroke-width': 2.5, 'stroke-linejoin': 'round' }, node;
    function mk(tag, more) { var o = {}, k; for (k in more) o[k] = more[k]; for (k in a) o[k] = a[k]; return env.svg(tag, o); }
    switch (d.shape) {
      case 'circle': node = mk('circle', { cx: 50, cy: 50, r: 41 }); break;
      case 'oval': node = mk('ellipse', { cx: 50, cy: 50, rx: 45, ry: 30 }); break;
      case 'square': node = mk('rect', { x: 11, y: 11, width: 78, height: 78, rx: 1.5 }); break;
      case 'rectangle': node = mk('rect', { x: 5, y: 23, width: 90, height: 54, rx: 1.5 }); break;
      case 'triangle': node = mk('polygon', { points: '50,10 93,86 7,86' }); break;
      case 'diamond': node = mk('polygon', { points: '50,5 86,50 50,95 14,50' }); break;
      case 'pentagon': node = mk('polygon', { points: polygon(5, 45, -90) }); break;
      case 'hexagon': node = mk('polygon', { points: polygon(6, 45, 0) }); break;
      case 'octagon': node = mk('polygon', { points: polygon(8, 45, 22.5) }); break;
      case 'star': node = mk('polygon', { points: starPoints(47, 19) }); break;
      case 'heart': node = mk('path', { d: 'M50 88 C20 64 7 46 7 31 C7 17 18 8 30 8 C39 8 46 13 50 21 C54 13 61 8 70 8 C82 8 93 17 93 31 C93 46 80 64 50 88 Z' }); break;
      case 'crescent': node = mk('path', { d: 'M69 13.6 A42 42 0 1 0 69 86.4 A40 40 0 0 1 69 13.6 Z' }); break;
      case 'cross': node = mk('polygon', { points: '36,8 64,8 64,36 92,36 92,64 64,64 64,92 36,92 36,64 8,64 8,36 36,36' }); break;
      case 'arrow': node = mk('polygon', { points: '7,38 55,38 55,18 94,50 55,82 55,62 7,62' }); break;
      case 'semicircle': node = mk('path', { d: 'M7 70 A43 43 0 0 1 93 70 Z' }); break;
      case 'trapezium': node = mk('polygon', { points: '28,22 72,22 94,78 6,78' }); break;
      case 'parallelogram': node = mk('polygon', { points: '28,24 94,24 72,76 6,76' }); break;
      case 'kite': node = mk('polygon', { points: '50,5 80,38 50,95 20,38' }); break;
      default: node = mk('path', { d: 'M50 8 C68 4 88 16 91 36 C94 54 90 74 74 86 C58 97 34 95 20 84 C6 72 4 50 10 34 C16 18 32 11 50 8 Z' });
    }
    return env.svg('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true' }, [node]);
  }
  /* Dots sit in rows of five, like a ten frame, with a small gap after the first ten. `rows` is the most rows any card
     of the set needs, so a dot is the same size on every card. */
  function dotsSvg(env, n, rows, colour) {
    var step = 10, gap = rows > 2 ? 3 : 0, W = 5 * step, H = rows * step + gap, used = Math.ceil(n / 5);
    var oy = (H - (used * step + (used > 2 ? gap : 0))) / 2, ox = (W - Math.min(n, 5) * step) / 2, kids = [];
    for (var i = 0; i < n; i++) {
      var row = Math.floor(i / 5), col = i % 5;
      kids.push(env.svg('circle', { cx: r2(ox + col * step + step / 2), cy: r2(oy + row * step + step / 2 + (row >= 2 ? gap : 0)), r: 3.9, fill: colour }));
    }
    return env.svg('svg', { viewBox: '0 0 ' + W + ' ' + H, preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true' }, kids);
  }

  /* ---------- the sheet: how many cards across and down ---------- */
  /* Every way of splitting the cards into columns and rows is tried; the one whose cards are nearest a gently wide card
     wins. In fold mode a card takes two cells, its front and its back, side by side or one above the other. */
  function layout(spec, P) {
    var W = P.w - 2 * PAD_X, H = P.h - 2 * PAD_Y, n = parseInt(spec.perPage, 10) || 8;
    var fold = spec.mode === 'fold', side = spec.fold !== 'top', mx = fold && side ? 2 : 1, my = fold && !side ? 2 : 1, best = null;
    for (var c = 1; c <= n; c++) {
      if (n % c) continue;
      var r = n / c, cw = W / (c * mx), ch = H / (r * my), score = Math.abs(Math.log((cw / ch) / 1.3));
      if (!best || score < best.score - 1e-9) best = { score: score, uc: c, ur: r, cw: cw, ch: ch };
    }
    var g = { W: W, H: H, per: n, fold: fold, side: side, uc: best.uc, ur: best.ur, cols: best.uc * mx, rows: best.ur * my, cw: best.cw, ch: best.ch };
    g.inset = Math.min(g.cw, g.ch) < 45 ? 2 : 3;                 /* the safe edge between the cut line and the card's face */
    g.fw = g.cw - 2 * g.inset; g.fh = g.ch - 2 * g.inset;
    return g;
  }
  /* The sheet turns about an upright line (backs swap left and right) or a level line (backs swap top and bottom). */
  function turnsLevel(spec, P) { return (spec.flip === 'long') === !!P.landscape; }

  /* cut lines, corner marks and fold lines: one SVG over the whole page, drawn in millimetres */
  function guides(env, spec, g, P) {
    var kids = [], x0 = PAD_X, y0 = PAD_Y, x1 = x0 + g.W, y1 = y0 + g.H, xs = [], ys = [], i, j;
    var sx = g.fold && g.side ? g.cw * 2 : g.cw, sy = g.fold && !g.side ? g.ch * 2 : g.ch;
    for (i = 0; i <= g.uc; i++) xs.push(x0 + i * sx);
    for (j = 0; j <= g.ur; j++) ys.push(y0 + j * sy);
    function line(xa, ya, xb, yb, more) {
      var a = { x1: r2(xa), y1: r2(ya), x2: r2(xb), y2: r2(yb), stroke: GUIDE, 'stroke-width': 0.25, fill: 'none' }, k;
      if (more) for (k in more) a[k] = more[k];
      kids.push(env.svg('line', a));
    }
    if (spec.cut === 'dashed') {
      xs.forEach(function (x) { line(x, y0, x, y1, { 'stroke-dasharray': '2.2 1.6' }); });
      ys.forEach(function (y) { line(x0, y, x1, y, { 'stroke-dasharray': '2.2 1.6' }); });
    } else if (spec.cut === 'marks') {
      xs.forEach(function (x) {
        ys.forEach(function (y) { line(x - 3, y, x - 0.8, y); line(x + 0.8, y, x + 3, y); line(x, y - 3, x, y - 0.8); line(x, y + 0.8, x, y + 3); });
      });
    }
    if (g.fold) {
      var dots = { 'stroke-width': 0.45, 'stroke-dasharray': '0.01 1.5', 'stroke-linecap': 'round' };
      var label = function (x, y, turn) {
        var t = env.svg('text', { x: r2(x), y: r2(y), 'font-size': 2.5, 'font-family': 'Arial, Helvetica, sans-serif', fill: '#6B6876', 'text-anchor': 'middle', transform: turn ? 'rotate(-90 ' + r2(x) + ' ' + r2(y) + ')' : null });
        t.textContent = 'Fold';
        kids.push(t);
      };
      if (g.side) for (i = 0; i < g.uc; i++) { line(x0 + i * sx + g.cw, y0, x0 + i * sx + g.cw, y1, dots); label(x0 + i * sx + g.cw, y0 - 1.3, false); }
      else for (j = 0; j < g.ur; j++) { line(x0, y0 + j * sy + g.ch, x1, y0 + j * sy + g.ch, dots); label(x0 - 1.3, y0 + j * sy + g.ch, true); }
    }
    if (!kids.length) return null;
    return env.svg('svg', { 'class': 'fc-guides', viewBox: '0 0 ' + r2(P.w) + ' ' + r2(P.h), preserveAspectRatio: 'none', 'aria-hidden': 'true' }, kids);
  }

  /* ---------- one face of one card ---------- */
  function tone(c) { return { main: c, text: M.contrast(c, '#FFFFFF') < 3 ? M.darken(c, 0.42) : c, on: M.readable(c), soft: M.lighten(c, 0.88), edge: M.mix(c, '#C9C6D0', 0.55) }; }
  var TALL = /[֐-᳿ꠀ-꯿]/;            /* scripts with marks above and below the line need taller lines */
  function isLong(text, back) { return text.length > (back ? 48 : 110) || (text.indexOf('\n') >= 0 && text.length > 40); }

  function face(env, spec, ctx, c, index, back) {
    var g = ctx.g, style = spec.style, col = back ? ctx.c2 : ctx.c1, lk = ctx.look;
    /* the spec paths of what this face shows, so a word on the card can be typed over (only for cards a person made) */
    var edit = ctx.real && env.edit ? env.edit : function (n) { return n; }, at = 'cards.' + index + '.';
    var tKey = back ? 'back' : 'front', nKey = back ? 'backNote' : 'note';
    var text = trim(back ? c.back : c.front), note = trim(back ? c.backNote : c.note);
    var url = !back && c.photo ? env.image(c.photo) : null, draw = back ? null : drawing(spec, c);
    var behind = !!url && spec.place === 'behind';
    var outlined = spec.rounded || style === 'band' || style === 'border';
    var f = env.el('div', 'fc-face fc-s-' + style + (back ? ' fc-back' : ' fc-front') + (spec.rounded ? ' fc-round' : '') + (behind ? ' fc-behind' : '') + (lk ? ' fc-dressed' : ''));
    var bw = style === 'border' ? M.clamp(Math.min(g.fw, g.fh) * 0.022, 0.8, 1.6) : (outlined ? 0.3 : 0);
    var p = M.clamp(Math.min(g.fw, g.fh) * 0.06, 2, 5), band = M.clamp(g.fh * 0.13, 5, 11);
    f.style.setProperty('--fc-c', col.main); f.style.setProperty('--fc-ct', col.text); f.style.setProperty('--fc-on', col.on);
    f.style.setProperty('--fc-soft', col.soft); f.style.setProperty('--fc-edge', col.edge);
    if (lk) f.style.setProperty('--fc-soft2', M.lighten(M.mix(col.main, back ? '#F472B6' : '#3DA9FC', 0.5), 0.84));
    f.style.setProperty('--fc-p', r2(p) + 'mm'); f.style.setProperty('--fc-b', r2(bw) + 'mm'); f.style.setProperty('--fc-band', r2(band) + 'mm');
    f.style.setProperty('--fc-r', (spec.rounded ? r2(M.clamp(Math.min(g.fw, g.fh) * 0.1, 2.5, 6)) : 0) + 'mm');
    var room = g.fh - 2 * p - 2 * bw, wide = g.fw - 2 * p - 2 * bw;
    if (behind) { var bg = env.el('img', 'fc-bg'); bg.alt = ''; bg.src = url; f.appendChild(bg); }
    if (lk && !behind) {
      var mo = motif(env, lk, col, g, back, index);
      if (mo) f.appendChild(mo);
      if (lk.id === 'japanese' && !back) {
        var enso = env.el('img', 'fc-enso'); enso.alt = ''; enso.src = M.root + 'assets/img/mini-styles/art-enso.webp'; f.appendChild(enso);
      }
      if (lk.id === 'japanese' && M.lookArt) { var seal = M.lookArt('seal', { w: M.clamp(Math.min(g.fw, g.fh) * 0.075, 3.2, 6), fill: ctx.c1.main }); seal.setAttribute('class', 'fc-seal'); f.appendChild(seal); }
    }

    /* top: the colour band, or a small row with the side's label and the card number */
    var label = style === 'qa' ? trim(back ? spec.backLabel : spec.frontLabel) : '', footName = spec.footer ? trim(spec.title) : '';
    if (style === 'band') {
      var b = env.el('div', 'fc-band');
      b.appendChild(edit(env.el('span', 'fc-bandname', footName), 'title', { max: 80 }));
      if (spec.number) b.appendChild(env.el('span', 'fc-num', index + 1));
      f.appendChild(b);
      room -= band; footName = '';
    } else if (label || spec.number) {
      var top = env.el('div', 'fc-top');
      if (label) top.appendChild(edit(env.el('span', 'fc-tag', label), back ? 'backLabel' : 'frontLabel', { max: 24 }));
      if (spec.number) top.appendChild(env.el('span', 'fc-num', index + 1));
      f.appendChild(top);
      room -= 6;
    }
    if (footName) room -= 5;
    room = Math.max(room, 4);

    /* a small line on its own becomes the words */
    var strip = '';
    if (style === 'letter' && text && note && !isLong(text, back)) { strip = note; note = ''; }
    if (!text && note) { text = note; note = ''; tKey = nKey; }
    var pic = null;
    if (url && !behind) { pic = env.el('div', 'fc-pic'); var im = env.el('img'); im.alt = ''; im.src = url; pic.appendChild(im); }
    else if (draw && !behind) {
      pic = env.el('div', 'fc-pic' + (draw.kind === 'dots' ? ' fc-under' : ''));
      pic.appendChild(draw.kind === 'dots' ? dotsSvg(env, draw.n, Math.min(ctx.dotRows, Math.max(2, Math.ceil(draw.n / 5))), col.text) : shapeSvg(env, draw, col.main));
    }
    var box = null;
    if (text) {
      var long = isLong(text, back), tall = TALL.test(text + note);
      box = env.el('div', 'fc-txt' + (long ? ' fc-long' : '') + (spec.upper && !long ? ' fc-upper' : '') + (tall ? ' fc-tall' : ''));
      box.appendChild(edit(env.el('div', 'fc-w', text), at + tKey, { lines: back || text.indexOf('\n') >= 0, max: back ? 600 : 300 }));
      if (note) box.appendChild(edit(env.el('div', 'fc-note', note), at + nKey, { max: 80 }));
      ctx.fits.push({ box: box, kind: long ? 'long' : 'main', group: (back ? 'b' : 'f') + (long ? 'l' : 'm') });
    }
    var dotsUnder = pic && draw && draw.kind === 'dots' && !url;
    if (pic && !box) pic.className += ' fc-only';
    else if (pic) pic.style.flexBasis = r2(room * (dotsUnder ? 0.5 : 0.56)) + 'mm';
    if (behind && box) box.style.flexBasis = r2(room * 0.38) + 'mm';
    if (pic && !dotsUnder) f.appendChild(pic);
    if (box) f.appendChild(box);
    if (pic && dotsUnder) f.appendChild(pic);
    if (strip) {
      var st = edit(env.el('div', 'fc-strip' + (TALL.test(strip) ? ' fc-tall' : ''), strip), at + nKey, { max: 80 }), size = M.clamp(g.fh * PT * 0.075, 9, 22);
      st.style.maxHeight = r2(size * 3.2) + 'pt';
      f.appendChild(st);
      ctx.fits.push({ box: st, kind: 'strip', max: size, group: (back ? 'b' : 'f') + 's' });
    }
    if (!box && !pic && !strip) {
      if (spec.ruled && !behind) {
        /* writing lines, about 9mm apart */
        var gapY = room < 40 ? 7.5 : 9, lines = [], y;
        for (y = gapY; y <= room - 1.5; y += gapY) lines.push(env.svg('line', { x1: 1, y1: r2(y), x2: r2(wide - 1), y2: r2(y), stroke: '#B9B6C2', 'stroke-width': 0.25 }));
        var rules = env.el('div', 'fc-rules');
        rules.appendChild(env.svg('svg', { viewBox: '0 0 ' + r2(wide) + ' ' + r2(room), preserveAspectRatio: 'none', 'aria-hidden': 'true' }, lines));
        f.appendChild(rules);
      } else f.appendChild(env.el('div', 'fc-fill'));
    }
    if (footName) f.appendChild(edit(env.el('div', 'fc-foot', footName), 'title', { max: 80 }));
    return f;
  }

  /* ---------- fitting the words ---------- */
  /* Each .fc-txt has a fixed box. The largest size that fits is found by halving, then env.fit confirms it. Words are
     never split while a smaller size would keep them whole; only a word too long for the card at any size is broken. */
  function fitAll(env, ctx, page) {
    var list = ctx.fits; ctx.fits = [];
    page.classList.add('fc-measure');
    list.forEach(function (it) {
      var box = it.box, h = box.clientHeight * 0.75, letter = ctx.style === 'letter', max, min;
      if (it.kind === 'strip') { max = it.max; min = 6.5; }
      else if (it.kind === 'long') { max = M.clamp(ctx.g.fh * PT * 0.085, 10, 30); min = 7.5; }
      else { max = M.clamp(h * (letter ? 0.8 : 0.6), 10, 300); min = 9; }
      function fits(s) { box.style.fontSize = s + 'pt'; return !M.over(box); }
      function largest(lo, hi) {
        if (fits(hi)) return hi;
        for (var i = 0; i < 7; i++) { var mid = (lo + hi) / 2; if (fits(mid)) lo = mid; else hi = mid; }
        return Math.max(Math.floor(lo * 10) / 10, 1);
      }
      var s = env.fit(box, largest(min, max), min);
      if (M.over(box)) { box.classList.add('fc-break'); s = env.fit(box, largest(5, max), 5); }
      it.size = s;
      ctx.done.push(it);
    });
    page.classList.remove('fc-measure');
  }
  /* One size for the whole set where that is possible: every front takes the smallest size any front needed, unless a
     card needed far less than most (a very long entry), which then keeps its own size. The same for backs. */
  function evenOut(ctx) {
    var groups = {};
    ctx.done.forEach(function (it) { (groups[it.group] = groups[it.group] || []).push(it); });
    Object.keys(groups).forEach(function (k) {
      var a = groups[k].map(function (it) { return it.size; }).sort(function (x, y) { return x - y; });
      var floor = a[a.length >> 1] * 0.62, target = a[a.length - 1], i;
      for (i = 0; i < a.length; i++) if (a[i] >= floor) { target = a[i]; break; }
      groups[k].forEach(function (it) { if (it.size > target) it.box.style.fontSize = target + 'pt'; });
    });
  }

  /* ---------- pages ---------- */
  function render(spec, env) {
    var P = env.paper, g = layout(spec, P), font = FONTS[spec.font] ? spec.font : 'Nunito';
    var cards = spec.cards.length ? spec.cards : (function () { var a = []; for (var i = 0; i < g.per; i++) a.push(BLANK); return a; })();
    var maxDots = 1;
    if (spec.picture === 'dots') cards.forEach(function (c) { var d = drawing(spec, c); if (d && d.n > maxDots) maxDots = d.n; });
    var lk = env.look || null;
    var ctx = { g: g, style: spec.style, c1: tone(spec.accent), c2: tone(spec.accent2), dotRows: Math.ceil(maxDots / 5), fits: [], done: [], look: lk, real: spec.cards.length > 0 };
    var sheets = Math.ceil(cards.length / g.per), level = turnsLevel(spec, P), pages = [], limit = env.thumb ? 1 : env.maxPages;
    var family = '"' + font + '", "Noto Sans Devanagari", var(--mp-font)';
    var cutWords = spec.cut === 'dashed' ? 'Cut on the dashed lines' : spec.cut === 'marks' ? 'Cut between the corner marks' : '';

    function sheet(label, right, withGuides) {
      /* in a design style the cards are dressed one by one: the sheet itself keeps its margins and no decoration */
      var page = env.page({ pad: [PAD_Y, PAD_X, PAD_Y, PAD_X], label: label, decor: 'none' });
      page.style.fontFamily = lk ? 'var(--mp-body-font)' : family;
      page.style.setProperty('--fc-bold', String(lk ? lk.fonts.head[1] : FONTS[font]));
      var lines = withGuides ? guides(env, spec, g, P) : null;
      if (lines) page.appendChild(lines);
      var body = env.body(page, 'fc-sheet');
      if (spec.notes) {
        var n = env.el('div', 'fc-sheetnote');
        n.appendChild(ctx.real ? env.edit(env.el('span', '', trim(spec.title)), 'title', { max: 80 }) : env.el('span', '', trim(spec.title)));
        n.appendChild(env.el('span', '', right));
        page.appendChild(n);
      }
      return { page: page, body: body };
    }
    function put(body, col, row, node, turned) {
      var cell = env.el('div', 'fc-cell' + (turned ? ' fc-turn' : ''));
      cell.style.left = r2(col * g.cw) + 'mm'; cell.style.top = r2(row * g.ch) + 'mm';
      cell.style.width = r2(g.cw) + 'mm'; cell.style.height = r2(g.ch) + 'mm'; cell.style.padding = g.inset + 'mm';
      cell.appendChild(node);
      body.appendChild(cell);
    }
    function finish(s) { env.mount(s.page); fitAll(env, ctx, s.page); pages.push(s.page); }

    for (var k = 0; k < sheets && pages.length < limit; k++) {
      var of = 'sheet ' + (k + 1) + ' of ' + sheets, first = k * g.per, n = Math.min(g.per, cards.length - first), i, s;
      if (g.fold) {
        s = sheet('Sheet ' + (k + 1), 'Sheet ' + (k + 1) + ' of ' + sheets + '. ' + (cutWords ? cutWords + ', then fold on the dotted lines.' : 'Fold on the dotted lines.'), true);
        for (i = 0; i < n; i++) {
          var uc = i % g.uc, ur = Math.floor(i / g.uc);
          put(s.body, g.side ? uc * 2 : uc, g.side ? ur : ur * 2, face(env, spec, ctx, cards[first + i], first + i, false), false);
          put(s.body, g.side ? uc * 2 + 1 : uc, g.side ? ur : ur * 2 + 1, face(env, spec, ctx, cards[first + i], first + i, true), !g.side && spec.turn);
        }
        finish(s);
        continue;
      }
      var duplex = spec.mode === 'duplex';
      s = sheet((duplex ? 'Fronts, ' : 'Cards, ') + of, duplex ? 'Fronts, ' + of + '. Print two-sided and flip on the ' + (spec.flip === 'short' ? 'short' : 'long') + ' edge.' : 'Sheet ' + (k + 1) + ' of ' + sheets + (cutWords ? '. ' + cutWords + '.' : ''), true);
      for (i = 0; i < n; i++) put(s.body, i % g.cols, Math.floor(i / g.cols), face(env, spec, ctx, cards[first + i], first + i, false), false);
      finish(s);
      if (!duplex || pages.length >= limit) continue;
      /* the backs: each one lands behind its own front once the sheet is turned over */
      s = sheet('Backs, ' + of, 'Backs, ' + of + '.', false);
      for (i = 0; i < n; i++) {
        var col = i % g.cols, row = Math.floor(i / g.cols);
        put(s.body, level ? col : g.cols - 1 - col, level ? g.rows - 1 - row : row, face(env, spec, ctx, cards[first + i], first + i, true), level && spec.turn);
      }
      finish(s);
    }
    evenOut(ctx);
    return pages;
  }

  /* ---------- ready-made sets ---------- */
  function set(list) { return parseLines(list); }
  var ALPHABET = set(['A|a|apple|apple', 'B|b|ball|ball', 'C|c|cat|cat', 'D|d|dog|dog', 'E|e|egg|egg', 'F|f|fish|fish', 'G|g|goat|goat', 'H|h|hat|hat', 'I|i|igloo|igloo', 'J|j|jug|jug', 'K|k|kite|kite', 'L|l|lion|lion', 'M|m|moon|moon',
    'N|n|nest|nest', 'O|o|orange|orange', 'P|p|pen|pen', 'Q|q|queen|queen', 'R|r|rain|rain', 'S|s|sun|sun', 'T|t|tree|tree', 'U|u|umbrella|umbrella', 'V|v|van|van', 'W|w|watch|watch', 'X|x|x-ray|x-ray', 'Y|y|yo-yo|yo-yo', 'Z|z|zebra|zebra']);
  var NUMBERS = WORDS.map(function (w, i) { return card(String(i + 1), w); });
  var SHAPE_CARDS = [['blue circle', 'Circle', 'round, with no corners'], ['red square', 'Square', '4 equal sides'], ['green triangle', 'Triangle', '3 sides'], ['orange rectangle', 'Rectangle', '4 sides and 4 square corners'],
    ['purple oval', 'Oval', 'like a stretched circle'], ['yellow star', 'Star', '5 points'], ['red heart', 'Heart', 'the shape we draw for love'], ['blue diamond', 'Diamond', '4 equal sides, standing on a point'],
    ['green pentagon', 'Pentagon', '5 sides'], ['orange hexagon', 'Hexagon', '6 sides'],
    ['red', 'Red', 'like a ripe tomato'], ['orange', 'Orange', 'like a carrot'], ['yellow', 'Yellow', 'like a lemon'], ['green', 'Green', 'like grass'],
    ['blue', 'Blue', 'like a clear sky'], ['purple', 'Purple', 'like an aubergine'], ['pink', 'Pink', 'like a flamingo'], ['brown', 'Brown', 'like chocolate']
  ].map(function (x) { return card('', x[1], '', x[2], x[0]); });
  var SIGHT = 'the and a to said in he I of it was you they on she is for at his but that with all we'.split(' ').map(function (w) { return card(w); });
  var OPPOSITES = set(['hot|cold', 'big|small', 'up|down', 'fast|slow', 'happy|sad', 'day|night', 'open|closed', 'wet|dry', 'full|empty', 'heavy|light', 'early|late', 'near|far', 'hard|soft', 'tall|short', 'clean|dirty', 'loud|quiet']);
  var TIMES = (function () { var a = []; for (var t = 6; t <= 9; t++) for (var n = 2; n <= 9; n++) a.push(card(t + ' × ' + n, String(t * n))); return a; })();
  var FORMULAS = set(['Area of a rectangle|length × width', 'Perimeter of a rectangle|2 × (length + width)', 'Area of a square|side × side', 'Perimeter of a square|4 × side',
    'Area of a triangle|½ × base × height', 'Area of a parallelogram|base × height', 'Area of a trapezium|½ × (a + b) × height||a and b are the parallel sides', 'Circumference of a circle|2 × π × radius',
    'Area of a circle|π × radius × radius', 'Volume of a cuboid|length × width × height', 'Volume of a cube|side × side × side', 'Pythagoras’ theorem|a² + b² = c²||c is the longest side of a right-angled triangle',
    'Speed|distance ÷ time', 'Mean (average)|total of the values ÷ number of values', 'Percentage|(part ÷ whole) × 100', 'Angles in a triangle|add up to 180°']);
  var VOCAB = set(['abundant|More than enough. Found in large amounts.|adjective', 'ancient|Very old. From a time long ago.|adjective', 'brief|Lasting only a short time.|adjective', 'cautious|Careful to avoid danger or mistakes.|adjective',
    'curious|Eager to learn or to know about something.|adjective', 'fragile|Easily broken or damaged.|adjective', 'generous|Happy to give and to share with others.|adjective', 'reluctant|Not willing to do something. Slow to agree.|adjective',
    'observe|To watch something carefully.|verb', 'predict|To say what you think will happen next.|verb', 'conclude|To decide something after thinking about the facts.|verb', 'journey|A trip from one place to another.|noun']);
  var SCIENCE = set(['Evaporation|When a liquid turns into a gas, as when a puddle dries in the sun.', 'Condensation|When a gas cools and turns into a liquid, like the drops on a cold glass.',
    'Photosynthesis|How green plants make their food from sunlight, water and carbon dioxide.', 'Gravity|The force that pulls objects towards each other. It keeps us on the ground.',
    'Friction|A force that slows things down when two surfaces rub together.', 'Habitat|The natural home of a plant or an animal.', 'Herbivore|An animal that eats only plants.', 'Carnivore|An animal that eats other animals.',
    'Orbit|The curved path of an object around a star, a planet or a moon.', 'Conductor|A material that lets heat or electricity pass through it easily.', 'Insulator|A material that does not let heat or electricity pass through it easily.', 'Molecule|Two or more atoms joined together.']);
  var ELEMENTS = ['H Hydrogen', 'He Helium', 'Li Lithium', 'Be Beryllium', 'B Boron', 'C Carbon', 'N Nitrogen', 'O Oxygen', 'F Fluorine', 'Ne Neon', 'Na Sodium', 'Mg Magnesium', 'Al Aluminium', 'Si Silicon', 'P Phosphorus', 'S Sulfur', 'Cl Chlorine', 'Ar Argon', 'K Potassium', 'Ca Calcium']
    .map(function (x, i) { var p = x.split(' '); return card(p[0], p[1], 'Atomic number ' + (i + 1)); });
  var CAPITALS = set(['India|New Delhi|Asia', 'Japan|Tokyo|Asia', 'China|Beijing|Asia', 'Nepal|Kathmandu|Asia', 'Bhutan|Thimphu|Asia', 'Bangladesh|Dhaka|Asia', 'Thailand|Bangkok|Asia', 'Turkey|Ankara|Asia and Europe',
    'France|Paris|Europe', 'Germany|Berlin|Europe', 'Italy|Rome|Europe', 'Spain|Madrid|Europe', 'United Kingdom|London|Europe', 'Egypt|Cairo|Africa', 'Kenya|Nairobi|Africa', 'Nigeria|Abuja|Africa',
    'Canada|Ottawa|North America', 'United States|Washington, D.C.|North America', 'Mexico|Mexico City|North America', 'Brazil|Brasília|South America', 'Argentina|Buenos Aires|South America', 'Peru|Lima|South America',
    'Australia|Canberra|Oceania', 'New Zealand|Wellington|Oceania']);
  var FRENCH = set(['Bonjour|Hello', 'Au revoir|Goodbye', 'Merci|Thank you', 'S’il vous plaît|Please', 'Oui|Yes', 'Non|No', 'Pardon|Sorry', 'Bonne nuit|Good night', 'Comment ça va ?|How are you?', 'Je m’appelle…|My name is…',
    'un, deux, trois|one, two, three', 'le chat|the cat', 'le chien|the dog', 'la maison|the house', 'l’école|the school', 'le livre|the book', 'l’eau|the water', 'le pain|the bread', 'la pomme|the apple', 'le soleil|the sun',
    'rouge|red', 'bleu|blue', 'grand|big', 'petit|small']);
  /* Hindi letters: the letter and a word that starts with it on the front; its sound and the word's meaning on the back. */
  var HINDI = set(['अ|a|अनार|anaar: pomegranate', 'आ|aa|आम|aam: mango', 'इ|i|इमली|imli: tamarind', 'ई|ee|ईख|eekh: sugarcane',
    'उ|u|उल्लू|ullu: owl', 'ऊ|oo|ऊन|oon: wool', 'ऋ|ri|ऋषि|rishi: sage', 'ए|e|एड़ी|edi: heel',
    'ऐ|ai|ऐनक|ainak: spectacles', 'ओ|o|ओखली|okhli: mortar', 'औ|au|औरत|aurat: woman',
    'क|ka|कबूतर|kabootar: pigeon', 'ख|kha|खरगोश|khargosh: rabbit', 'ग|ga|गमला|gamla: flowerpot', 'घ|gha|घर|ghar: house',
    'ङ|nga||the nasal sound in गंगा (Ganga)',
    'च|cha|चम्मच|chammach: spoon', 'छ|chha|छाता|chhaata: umbrella', 'ज|ja|जहाज़|jahaaz: ship', 'झ|jha|झंडा|jhanda: flag',
    'ञ|nya||the nasal sound in पंच (panch: five)',
    'ट|ṭa|टमाटर|tamaatar: tomato', 'ठ|ṭha|ठेला|thela: handcart', 'ड|ḍa|डमरू|damroo: small drum', 'ढ|ḍha|ढोल|dhol: drum',
    'ण|ṇa||the last sound in बाण (baan: arrow)',
    'त|ta|तरबूज|tarbooz: watermelon', 'थ|tha|थैला|thaila: bag', 'द|da|दवात|davaat: inkpot', 'ध|dha|धनुष|dhanush: bow', 'न|na|नल|nal: tap',
    'प|pa|पतंग|patang: kite', 'फ|pha|फल|phal: fruit', 'ब|ba|बकरी|bakri: goat', 'भ|bha|भालू|bhaalu: bear', 'म|ma|मछली|machhli: fish',
    'य|ya|याक|yaak: yak', 'र|ra|रथ|rath: chariot', 'ल|la|लट्टू|lattoo: spinning top', 'व|va|वन|van: forest',
    'श|sha|शलजम|shaljam: turnip', 'ष|sha|षट्कोण|shatkon: hexagon', 'स|sa|सेब|seb: apple', 'ह|ha|हाथी|haathi: elephant']);
  var PHOTOS = [['Meadow', 'A field of grass and wild flowers.', 'garden-01'], ['Forest', 'A large area covered with trees.', 'nature-02'], ['Desert', 'A very dry place where little rain falls.', 'sky-01'],
    ['Sand dunes', 'Hills of sand shaped by the wind.', 'sky-02'], ['Flower', 'The part of a plant that makes its seeds.', 'garden-03'], ['Bridge', 'A structure that carries a road or a path over water.', 'travel-04']
  ].map(function (x) { return card(x[0], x[1], '', '', '', 'sample:' + x[2]); });
  var EMPTY = (function () { var a = []; for (var i = 0; i < 8; i++) a.push(card()); return a; })();
  /* sets for the design styles */
  var HOMES = set(['Lion|den||Lions rest in a den.', 'Bird|nest||Birds lay eggs in a nest.', 'Bee|hive||Bees make honey in a hive.', 'Spider|web||A spider spins a web.', 'Rabbit|burrow||A burrow is a hole in the ground.', 'Horse|stable', 'Dog|kennel', 'Cow|shed', 'Fish|pond', 'Ant|anthill', 'Owl|tree hollow', 'Pig|sty']);
  var VERBS = set(['jump|to push yourself up off the ground', 'zoom|to move very fast with a loud sound', 'crash|to hit something hard and noisily', 'climb|to go up using your hands and feet', 'whisper|to speak very quietly', 'giggle|to laugh in a silly, happy way', 'dash|to run somewhere very quickly', 'splash|to hit water so that it flies about', 'wobble|to shake from side to side', 'roar|to make a long, loud, deep sound', 'tiptoe|to walk quietly on your toes', 'gulp|to swallow something quickly']);
  var SPACE = set(['Planet|A large round world that travels around a star.', 'Star|A huge ball of burning gas that gives out light.', 'Moon|A natural object that travels around a planet.', 'Orbit|The curved path of one object around another in space.', 'Comet|A ball of ice and dust with a long glowing tail.', 'Galaxy|A huge group of stars, gas and dust.', 'Asteroid|A rocky object, smaller than a planet, that orbits the Sun.', 'Telescope|An instrument that makes faraway things look closer.', 'Astronaut|A person trained to travel into space.', 'Gravity|The force that pulls objects towards each other.', 'Meteor|A streak of light made by a space rock burning up.', 'Satellite|An object that travels around a planet.']);
  var GREET = set(['Konnichiwa|Hello|said in the daytime', 'Ohayou|Good morning', 'Konbanwa|Good evening', 'Arigatou|Thank you', 'Sumimasen|Excuse me', 'Gomen nasai|I am sorry', 'Hai|Yes', 'Iie|No', 'Oyasumi|Good night', 'Sayounara|Goodbye', 'Itadakimasu|said before a meal|thank you for the food', 'Onegaishimasu|Please']);
  var SOLIDS = set(['Cube|6 square faces, 12 edges, 8 corners', 'Cuboid|6 rectangular faces, 12 edges, 8 corners', 'Sphere|1 curved surface, no edges, no corners', 'Cylinder|2 flat circles and 1 curved surface', 'Cone|1 flat circle, 1 curved surface, 1 point', 'Square pyramid|a square base and 4 triangle faces', 'Triangular prism|2 triangle faces and 3 rectangles', 'Hemisphere|half a sphere: 1 flat face, 1 curved surface']);
  var DATES = set(['1498|Vasco da Gama reaches Kerala by sea', '1757|The Battle of Plassey', '1789|The French Revolution begins', '1857|The Revolt of 1857 in India', '1914|The First World War begins', '1930|Gandhi leads the Salt March to Dandi', '1945|The Second World War ends', '1947|India becomes independent', '1950|The Constitution of India comes into force', '1969|People first walk on the Moon', '1989|The Berlin Wall falls', '2008|Chandrayaan-1 is launched to the Moon']);
  var TRICKY = set(['because|Big Elephants Can Always Understand Small Elephants', 'necessary|one collar and two sleeves: one c, two s', 'separate|there is a rat in separate', 'friend|a friend is there to the end', 'island|an island is land', 'believe|never believe a lie', 'piece|a piece of pie', 'beautiful|Big Elephants Are Usually Beautiful', 'Wednesday|Wed nes day: say every letter', 'rhythm|Rhythm Helps Your Two Hips Move', 'thought|ough as in bought and brought', 'environment|there is iron in the environment']);
  var PLANT = set(['Root|holds the plant in the soil and drinks up water', 'Stem|carries water and food through the plant', 'Leaf|makes food for the plant from sunlight', 'Flower|makes the seeds; bees visit it for nectar', 'Seed|grows into a new plant', 'Fruit|keeps the seeds safe as they grow', 'Petal|the bright part of a flower that brings insects', 'Bud|a flower or a leaf before it opens']);

  var BASE = { orientation: 'portrait', mode: 'duplex', flip: 'long', fold: 'side', turn: true, perPage: '8', cut: 'dashed', rounded: false, notes: true, style: 'plain', frontLabel: 'Question', backLabel: 'Answer',
    picture: 'none', place: 'above', number: false, footer: false, ruled: false, upper: false, font: 'Nunito', quick: [] };
  function tpl(id, name, group, note, over) {
    var s = {}, k;
    for (k in BASE) s[k] = BASE[k];
    for (k in over) s[k] = over[k];
    return { id: id, name: name, group: group, note: note, spec: s };
  }

  M.define({
    id: 'flashcards',
    css: 'assets/css/mini/flashcards.css',
    defaults: { paper: 'a4', orientation: 'portrait', accent: '#E11D48', accent2: '#2563EB', font: 'Nunito', title: 'Alphabet A to Z',
      cards: ALPHABET, quick: [],
      mode: 'duplex', flip: 'long', fold: 'side', turn: true, perPage: '9', cut: 'dashed', rounded: true, notes: true,
      style: 'letter', frontLabel: 'Question', backLabel: 'Answer', picture: 'none', place: 'above', number: false, footer: false, ruled: false, upper: false },
    shapes: { cards: BLANK },
    maxItems: { cards: MAX_CARDS, quick: MAX_CARDS },
    maxPages: 160,
    styles: LOOKS,
    fonts: function (s) {
      var f = FONTS[s.font] ? s.font : 'Nunito', faces = [[f, 400], [f, FONTS[f]]];
      var words = s.title + s.frontLabel + s.backLabel + s.cards.map(function (c) { return c.front + c.back + c.note + c.backNote; }).join('');
      if (f !== 'Baloo 2' && /[ऀ-ॿ]/.test(words)) faces.push(['Noto Sans Devanagari', 400], ['Noto Sans Devanagari', 700]);
      return faces.concat(M.lookFonts(s));
    },
    /* a style brings a colour for the fronts; the backs get a partner that suits it */
    onLook: function (spec, style) { return style ? { accent2: SECOND[style.id] || spec.accent2 } : {}; },
    wizard: [
      { id: 'start', kind: 'template', title: 'Pick a set to start from', note: 'Choose the cards closest to what you need. You can change every word in the next steps.' },
      { id: 'style', kind: 'style', title: 'Choose a look for the cards', note: 'A look changes the fonts, the colours and the little drawings on each card. Original keeps the set as it is.' },
      { id: 'import', kind: 'import', title: 'Write the cards with an AI assistant', note: 'Say what the cards are about, copy the prompt into ChatGPT, Gemini or Grok, then paste its answer here. Check the cards before you print: assistants make mistakes.' },
      { id: 'cards', kind: 'controls', title: 'Check the cards', ids: ['title', 'cards', 'swap'], note: 'Change a card here, or click its words on the page and type.' },
      { id: 'backs', kind: 'controls', title: 'The backs and printing', ids: ['mode', 'flip', 'fold', 'turn', 'style', 'frontLabel', 'backLabel', 'accent2', 'perPage', 'cut'], note: 'Two-sided puts each back behind its front. Fold in half works on any printer.' },
      { id: 'done', kind: 'review', title: 'Print or download' }
    ],
    ai: {
      name: 'cards',
      label: 'Write the cards with ChatGPT or Gemini',
      addLabel: 'Add to the set',
      replaceLabel: 'Replace the cards',
      ask: [
        { id: 'topic', type: 'text', label: 'Topic', placeholder: 'The water cycle', max: 120, value: '' },
        { id: 'klass', type: 'text', label: 'Class', placeholder: 'Class 4', max: 40, value: '' },
        { id: 'count', type: 'number', label: 'How many cards', min: 1, max: 60, step: 1, value: 20 },
        { id: 'kind', type: 'select', label: 'Front and back', options: [['term', 'Term and meaning'], ['qa', 'Question and answer'], ['word', 'Word and picture word'], ['translate', 'Word and translation']], value: 'term' },
        { id: 'lang', type: 'text', label: 'Language', placeholder: 'English', max: 40, value: 'English' },
        { id: 'lang2', type: 'text', label: 'Language on the back', placeholder: 'English', max: 40, value: 'English', when: function (a) { return a && a.kind === 'translate'; } }
      ],
      prompt: aiPrompt,
      parse: function (text) { return parseCards(text); },
      add: function (spec, patch) { return { cards: (spec.cards || []).filter(function (c) { return !isBlank(c); }).concat(patch.cards || []).slice(0, MAX_CARDS) }; },
      example: AI_EXAMPLE
    },
    templates: [
      tpl('animal-homes', 'Animal homes', 'Bright looks', 'Who lives where? Twelve cards in Colour pop', { title: 'Animal homes', cards: HOMES, style: 'qa', frontLabel: 'Animal', backLabel: 'Home', perPage: '6', rounded: true, look: 'colour-pop', accent: '#E5386D', accent2: '#2563EB' }),
      tpl('action-words', 'Action words', 'Bright looks', 'Zoom, crash and splash in a Comic look', { title: 'Action words', cards: VERBS, style: 'plain', perPage: '6', look: 'comic', accent: '#E5352B', accent2: '#1D4ED8' }),
      tpl('space-words', 'Space words', 'Bright looks', 'Planets, stars and comets with soft Gradient colour', { title: 'Space words', cards: SPACE, style: 'plain', perPage: '6', number: true, look: 'gradient', accent: '#6D3BE0', accent2: '#DB2777' }),
      tpl('plant-parts', 'Parts of a plant', 'Bright looks', 'Root to petal, with Watercolour washes', { title: 'Parts of a plant', cards: PLANT, mode: 'fold', perPage: '4', style: 'plain', footer: true, look: 'watercolour', accent: '#2E86A6', accent2: '#7A5BB5' }),
      tpl('tricky-spellings', 'Tricky spellings', 'Bright looks', 'A word and a way to remember it, on Notebook paper', { title: 'Tricky spellings', cards: TRICKY, style: 'qa', frontLabel: 'Spell it', backLabel: 'Remember', perPage: '8', look: 'notebook', accent: '#D8473F', accent2: '#2F5BEA' }),
      tpl('japanese-greetings', 'Japanese greetings', 'Calm looks', 'Everyday words with their English, in a Japanese look', { title: 'Japanese greetings', cards: GREET, style: 'plain', perPage: '8', look: 'japanese', accent: '#C23B2A', accent2: '#3F3A36' }),
      tpl('solid-shapes', 'Solid shapes', 'Calm looks', 'Faces, edges and corners of 3D shapes, folded like Origami', { title: 'Solid shapes', cards: SOLIDS, style: 'plain', perPage: '8', look: 'origami', accent: '#E0533D', accent2: '#2F6F8F' }),
      tpl('history-dates', 'Dates in history', 'Calm looks', 'Twelve dates to learn, set Minimal for revision', { title: 'Dates in history', cards: DATES, style: 'letter', perPage: '12', cut: 'marks', look: 'minimal', accent: '#2F5BEA', accent2: '#0F0F12' }),
      tpl('alphabet', 'Alphabet A to Z', 'Early years', 'A big letter and a word on each card, small letters on the back', { title: 'Alphabet A to Z', cards: ALPHABET, style: 'letter', perPage: '9', rounded: true, accent: '#E11D48', accent2: '#2563EB' }),
      tpl('numbers-dots', 'Numbers 1 to 20', 'Early years', 'Each number with dots to count, the word on the back', { title: 'Numbers 1 to 20', cards: NUMBERS, picture: 'dots', perPage: '6', rounded: true, font: 'Fredoka', accent: '#0F766E', accent2: '#B45309' }),
      tpl('shapes-colours', 'Shapes and colours', 'Early years', 'Ten shapes and eight colours, drawn for you', { title: 'Shapes and colours', cards: SHAPE_CARDS, picture: 'shapes', perPage: '6', rounded: true, accent: '#7C3AED', accent2: '#0F766E' }),
      tpl('sight-words', 'First sight words', 'Early years', 'Twenty-four common words in a clear school font, one side only', { title: 'First sight words', cards: SIGHT, mode: 'fronts', style: 'border', rounded: true, font: 'Lexend', accent: '#16A34A', accent2: '#16A34A' }),
      tpl('opposites', 'Opposites', 'Early years', 'Hot and cold, big and small: a word on each side', { title: 'Opposites', cards: OPPOSITES, style: 'band', cut: 'marks', footer: true, accent: '#DC2626', accent2: '#2563EB' }),
      tpl('times-tables', 'Times tables', 'School subjects', 'The 6, 7, 8 and 9 times tables, answers on the back', { title: 'Times tables 6 to 9', cards: TIMES, style: 'qa', perPage: '12', number: true, font: 'Lexend', accent: '#2563EB', accent2: '#16A34A' }),
      tpl('maths-formulas', 'Maths formulas', 'School subjects', 'Area, perimeter, volume and more', { title: 'Maths formulas', cards: FORMULAS, style: 'border', number: true, footer: true, font: 'Atkinson Hyperlegible', accent: '#4338CA', accent2: '#B45309' }),
      tpl('vocabulary', 'Word meanings', 'School subjects', 'A word and its meaning side by side, to fold in half', { title: 'Word meanings', cards: VOCAB, mode: 'fold', perPage: '4', style: 'band', footer: true, font: 'Lexend', accent: '#0E7490', accent2: '#7C3AED' }),
      tpl('science-words', 'Science words', 'School subjects', 'Twelve science words, each above its meaning, to fold', { title: 'Science words', cards: SCIENCE, mode: 'fold', fold: 'top', perPage: '4', style: 'qa', frontLabel: 'Word', backLabel: 'Meaning', accent: '#15803D', accent2: '#1D4ED8' }),
      tpl('first-elements', 'First 20 elements', 'School subjects', 'The symbol and atomic number, the name on the back', { title: 'First 20 elements', cards: ELEMENTS, style: 'letter', perPage: '12', cut: 'marks', rounded: true, font: 'Inter', accent: '#B45309', accent2: '#334155' }),
      tpl('capitals', 'Countries and capitals', 'School subjects', 'Twenty-four countries on a sideways sheet', { title: 'Countries and capitals', cards: CAPITALS, orientation: 'landscape', flip: 'short', perPage: '9', style: 'qa', frontLabel: 'Country', backLabel: 'Capital city', number: true, font: 'Atkinson Hyperlegible', accent: '#1D4ED8', accent2: '#BE123C' }),
      tpl('french-words', 'French first words', 'Languages', 'Greetings and everyday words with their English', { title: 'French first words', cards: FRENCH, style: 'border', rounded: true, footer: true, font: 'Fraunces', accent: '#1D4ED8', accent2: '#DC2626' }),
      tpl('hindi-letters', 'Hindi letters', 'Languages', 'The vowels and consonants in Devanagari, with a word for each', { title: 'हिंदी वर्णमाला', cards: HINDI, style: 'letter', perPage: '12', rounded: true, font: 'Baloo 2', accent: '#EA580C', accent2: '#15803D' }),
      tpl('photo-cards', 'Photo word cards', 'Your own', 'A photo above each word. Swap in your own photos', { title: 'Nature words', cards: PHOTOS, mode: 'fold', perPage: '2', rounded: true, footer: true, accent: '#15803D', accent2: '#334155' }),
      tpl('blank-cards', 'Blank cards', 'Your own', 'Eight empty cards with lines to write on', { title: 'My cards', cards: EMPTY, mode: 'fronts', rounded: true, ruled: true, accent: '#475569', accent2: '#475569' })
    ],
    controls: function (s) {
      var fold = s.mode === 'fold', duplex = s.mode === 'duplex', land = s.orientation === 'landscape';
      var level = fold ? s.fold === 'top' : duplex && ((s.flip === 'long') === land);
      var photos = (s.cards || []).some(function (c) { return !!c.photo; });
      return [
        { id: 'title', type: 'text', label: 'Set name', group: 'Content', max: 80, placeholder: 'Animal words' },
        { id: 'cards', type: 'rows', label: 'Cards', group: 'Content', max: MAX_CARDS, addLabel: 'Add a card', blank: M.clone(BLANK),
          itemLabel: function (c, i) { return (i + 1) + '. ' + (trim(c.front) || trim(c.back) || trim(c.picture) || 'New card').slice(0, 40); },
          fields: [
            { id: 'front', type: 'text', label: 'Front', rows: 2, max: 300, placeholder: 'A word or a question' },
            { id: 'back', type: 'text', label: 'Back', rows: 3, max: 600, placeholder: 'The answer or the meaning' },
            { id: 'note', type: 'text', label: 'Small line under the front', max: 80 },
            { id: 'backNote', type: 'text', label: 'Small line under the back', max: 80 },
            { id: 'photo', type: 'image', label: 'Photo on the front', samples: ['garden-01', 'nature-02', 'sky-01', 'sky-02', 'garden-03', 'travel-04'] },
            { id: 'picture', type: 'text', label: 'Picture to draw', max: 40, placeholder: s.picture === 'dots' ? '7' : 'red star',
              help: s.picture === 'dots' ? 'A number from 1 to 20. Leave empty to use the number on the card.' : 'A shape, a colour or both, such as blue circle. Leave empty to use the words on the card.',
              when: function (item, spec) { return !!spec && spec.picture !== 'none'; } }
          ] },
        { id: 'quick', type: 'lines', label: 'Type many cards at once', group: 'Content', max: MAX_CARDS, rows: 5, placeholder: 'sun | the star at the centre of our solar system', help: 'One card per line. Put | between the front and the back.' },
        { id: 'addQuick', type: 'action', label: 'Turn these lines into cards', group: 'Content', run: function (spec) {
          var more = parseLines(spec.quick);
          if (!more.length) return {};
          return { cards: (spec.cards || []).filter(function (c) { return !isBlank(c); }).concat(more).slice(0, MAX_CARDS), quick: [] };
        } },
        { id: 'swap', type: 'action', label: 'Swap fronts and backs', group: 'Content', run: function (spec) {
          return { cards: (spec.cards || []).map(function (c) { return { front: c.back, back: c.front, note: c.backNote, backNote: c.note, photo: c.photo, picture: c.picture }; }) };
        } },

        { id: 'mode', type: 'select', label: 'How they print', group: 'Layout', options: [['duplex', 'Two-sided', { icon: 'pics', note: 'Backs on the other side' }], ['fold', 'Fold in half', { icon: 'cols2', note: 'Any printer' }], ['fronts', 'Fronts only', { icon: 'portrait', note: 'No backs' }]],
          help: duplex ? 'A sheet of fronts, then a sheet of backs placed so each back lands behind its front.' : fold ? 'Front and back print next to each other. Cut, fold and glue. Works on any printer.' : 'One side only. The backs are left out.' },
        { id: 'flip', type: 'select', label: 'Paper flips on', group: 'Layout', options: [['long', 'Long edge'], ['short', 'Short edge']], help: 'Choose the same edge in your printer’s two-sided setting.', when: function (x) { return x.mode === 'duplex'; } },
        { id: 'fold', type: 'select', label: 'Front and back sit', group: 'Layout', options: [['side', 'Side by side'], ['top', 'Top and bottom']], when: function (x) { return x.mode === 'fold'; } },
        { id: 'turn', type: 'toggle', label: 'Print the backs upside down', group: 'Layout', help: 'Leave this on if you turn a card over sideways, like a page. The backs then read the right way up on the finished card.', when: function () { return level; } },
        { id: 'perPage', type: 'select', label: 'Cards per page', group: 'Layout', options: PER.filter(function (n) { return !(fold && n === '9'); }).map(function (n) { return [n, n]; }) },
        { id: 'cut', type: 'select', label: 'Cutting guides', group: 'Layout', options: [['dashed', 'Dashed lines'], ['marks', 'Corner marks'], ['none', 'None']] },
        { id: 'rounded', type: 'toggle', label: 'Rounded outline on each card', group: 'Layout', when: function (x) { return !x.look; } },
        { id: 'notes', type: 'toggle', label: 'Printing notes at the foot of the sheet', group: 'Layout' },

        { id: 'style', type: 'select', label: 'Card style', group: 'Look', options: [['plain', 'Plain', { sample: 'Word' }], ['border', 'Coloured border', { icon: 'boxes' }], ['band', 'Colour band', { icon: 'list' }], ['letter', 'Big letter', { sample: 'Aa' }], ['qa', 'Question and answer', { sample: 'Q / A' }]] },
        { id: 'frontLabel', type: 'text', label: 'Label on the fronts', group: 'Look', max: 24, placeholder: 'Question', when: function (x) { return x.style === 'qa'; } },
        { id: 'backLabel', type: 'text', label: 'Label on the backs', group: 'Look', max: 24, placeholder: 'Answer', when: function (x) { return x.style === 'qa'; } },
        { id: 'picture', type: 'select', label: 'Drawn pictures', group: 'Look', options: [['none', 'None', { icon: 'text' }], ['dots', 'Dots to count', { sample: '\u2022\u2022\u2022' }], ['shapes', 'Shapes and colours', { icon: 'shape' }]],
          help: s.picture === 'dots' ? 'Cards with a number from 1 to 20 get that many dots.' : s.picture === 'shapes' ? 'Cards that name a shape or a colour get a drawing of it.' : 'Draws dots for numbers, or shapes and colours, with no picture files needed.' },
        { id: 'place', type: 'select', label: 'Photos sit', group: 'Look', options: [['above', 'Above the word'], ['behind', 'Behind the word']], when: function () { return photos; } },
        { id: 'number', type: 'toggle', label: 'Card number in the corner', group: 'Look' },
        { id: 'footer', type: 'toggle', label: 'Set name on each card', group: 'Look' },
        { id: 'ruled', type: 'toggle', label: 'Writing lines on empty cards', group: 'Look' },
        { id: 'upper', type: 'toggle', label: 'Capital letters', group: 'Look' },
        { id: 'accent', type: 'color', label: 'Colour of the fronts', group: 'Look', options: ['#E11D48', '#EA580C', '#16A34A', '#0F766E', '#2563EB', '#7C3AED', '#334155'] },
        { id: 'accent2', type: 'color', label: 'Colour of the backs', group: 'Look', options: ['#2563EB', '#0F766E', '#16A34A', '#B45309', '#DC2626', '#7C3AED', '#334155'] },
        { id: 'font', type: 'font', label: 'Font', group: 'Look', options: FONT_LIST, when: function (x) { return !x.look; } },

        { id: 'paper', type: 'select', label: 'Paper', group: 'Paper', options: [['a4', 'A4'], ['letter', 'US Letter'], ['a5', 'A5']] },
        { id: 'orientation', type: 'select', label: 'Direction', group: 'Paper', options: [['portrait', 'Upright', { icon: 'portrait' }], ['landscape', 'Sideways', { icon: 'landscape' }]] }
      ];
    },
    clean: function (s) {
      if (!FONTS[s.font]) s.font = 'Nunito';
      if (PER.indexOf(s.perPage) < 0 || (s.mode === 'fold' && s.perPage === '9')) s.perPage = '8';
      return s;
    },
    title: function (s) { return trim(s.title).slice(0, 80) || 'Flashcards'; },
    render: render
  });
})();
