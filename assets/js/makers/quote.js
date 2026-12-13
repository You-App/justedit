/* Quick maker: quote card (V9). The featured set first (group 'featured'): the five first looks (editorial, bold,
   handwritten, minimal, photo; ids unchanged, redrawn) and the crafted looks (torn paper, cut-out letters, groovy,
   risograph, linocut, stickers, glass, neon and more), then a styled set: ten luxury-house looks (group 'luxury') and
   the well-known social styles, each a theme over a few layouts. Every look has its own sample photo from our stock. */
(function () {
  'use strict';
  var LE = window.LE;
  if (!LE || !LE.makers) return;

  function stripQuotes(s) { return String(s || '').replace(/^[\s"“”„«»'‘’]+|[\s"“”„«»'‘’]+$/g, ''); }
  function byline(v) { return v.author ? '— ' + v.author : ''; }
  function r1(n) { return Math.round(n * 10) / 10; }

  /* ---------- Ornaments, frames (plain SVG, no script) ---------- */
  function svgDoc(w, h, body) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + r1(w) + ' ' + r1(h) + '">' + body + '</svg>'; }
  function hl(x1, x2, y, c, s) { return '<path d="M' + r1(x1) + ' ' + r1(y) + 'H' + r1(x2) + '" stroke="' + c + '" stroke-width="' + r1(s) + '" fill="none"/>'; }
  function ornament(kind, w, h, c) {
    var m = h / 2, s = Math.max(1.5, h * 0.07), cx = w / 2, b = '';
    if (kind === 'diamond') {
      var d = h * 0.3;
      b = hl(0, cx - d * 2.4, m, c, s) + hl(cx + d * 2.4, w, m, c, s) + '<path d="M' + r1(cx) + ' ' + r1(m - d) + 'L' + r1(cx + d) + ' ' + r1(m) + 'L' + r1(cx) + ' ' + r1(m + d) + 'L' + r1(cx - d) + ' ' + r1(m) + 'Z" fill="' + c + '"/>';
    } else if (kind === 'star') {
      var R = h * 0.42, q = R * 0.22;
      b = hl(0, cx - R * 2, m, c, s) + hl(cx + R * 2, w, m, c, s) + '<path d="M' + r1(cx) + ' ' + r1(m - R) + 'Q' + r1(cx + q) + ' ' + r1(m - q) + ' ' + r1(cx + R) + ' ' + r1(m) + 'Q' + r1(cx + q) + ' ' + r1(m + q) + ' ' + r1(cx) + ' ' + r1(m + R) + 'Q' + r1(cx - q) + ' ' + r1(m + q) + ' ' + r1(cx - R) + ' ' + r1(m) + 'Q' + r1(cx - q) + ' ' + r1(m - q) + ' ' + r1(cx) + ' ' + r1(m - R) + 'Z" fill="' + c + '"/>';
    } else if (kind === 'dots') {
      var rr = h * 0.12;
      for (var i = -1; i <= 1; i++) b += '<circle cx="' + r1(cx + i * rr * 5) + '" cy="' + r1(m) + '" r="' + r1(rr) + '" fill="' + c + '"/>';
    } else if (kind === 'double') {
      b = hl(0, w, m - h * 0.14, c, s) + hl(w * 0.18, w * 0.82, m + h * 0.14, c, s);
    } else if (kind === 'circle') {
      var cr = h * 0.2;
      b = hl(0, cx - cr * 2.6, m, c, s) + hl(cx + cr * 2.6, w, m, c, s) + '<circle cx="' + r1(cx) + '" cy="' + r1(m) + '" r="' + r1(cr) + '" fill="none" stroke="' + c + '" stroke-width="' + r1(s) + '"/>';
    } else if (kind === 'bar') {
      b = '<rect x="' + r1(cx - w * 0.5) + '" y="' + r1(m - h * 0.18) + '" width="' + r1(w) + '" height="' + r1(h * 0.36) + '" fill="' + c + '"/>';
    } else {
      b = hl(0, w, m, c, s);
    }
    return svgDoc(w, h, b);
  }
  function cornersSvg(w, h, len, c, s) {
    var o = s / 2, d = 'M' + o + ' ' + len + 'V' + o + 'H' + len + 'M' + (w - len) + ' ' + o + 'H' + (w - o) + 'V' + len +
      'M' + (w - o) + ' ' + (h - len) + 'V' + (h - o) + 'H' + (w - len) + 'M' + len + ' ' + (h - o) + 'H' + o + 'V' + (h - len);
    return svgDoc(w, h, '<path d="' + d + '" stroke="' + c + '" stroke-width="' + r1(s) + '" fill="none"/>');
  }
  function archFrameSvg(w, h, c, s) {
    var o = s / 2, r = w / 2 - o;
    return svgDoc(w, h, '<path d="M' + o + ' ' + (h - o) + 'V' + r1(r + o) + 'A' + r1(r) + ' ' + r1(r) + ' 0 0 1 ' + r1(w - o) + ' ' + r1(r + o) + 'V' + (h - o) + 'Z" stroke="' + c + '" stroke-width="' + r1(s) + '" fill="none"/>');
  }
  function archPath(w, h) { var r = w / 2; return 'M0 ' + h + 'L0 ' + r1(r) + 'A' + r1(r) + ' ' + r1(r) + ' 0 0 1 ' + w + ' ' + r1(r) + 'L' + w + ' ' + h + 'Z'; }
  function sunSvg(w, h, cols) {
    var b = '', n = cols.length;
    for (var i = 0; i < n; i++) { var rr = w / 2 * (1 - i / n); b += '<path d="M' + r1(w / 2 - rr) + ' ' + h + 'A' + r1(rr) + ' ' + r1(rr) + ' 0 0 1 ' + r1(w / 2 + rr) + ' ' + h + 'Z" fill="' + cols[i] + '"/>'; }
    return svgDoc(w, h, b);
  }

  /* ---------- Styled set ----------
     lay: centre | left | split | overlay | card | swiss | type
     bg page colour (or grad: [c1, c2]), ink text, muted, acc ornament colour, qf/qw/qi/qu quote font, af/aw/au/at
     author font, sf/si source font, frame (double | single | corners | arch | inset), orn (ornament under the
     quote), mark (a big quotation glyph: top | hang | none), ph (how a photo sits: oval | arch | circle | rect | band | side). */
  var LUX = 'luxury';
  var SET = [
    { id: 'maison', name: 'Maison ivory', group: LUX, hint: 'Ivory, a double hairline frame, italic Garamond', lay: 'centre', bg: '#F5F0E6', ink: '#1E1A15', muted: '#6B5F4F', acc: '#A8875A', qf: 'Cormorant Garamond', qw: 500, qi: true, qs: 1.08, af: 'Jost', aw: 500, au: true, at: 0.32, sf: 'Cormorant Garamond', si: true, frame: 'double', orn: 'diamond', ph: 'oval', M: 150 },
    { id: 'noir', name: 'Noir and gold', group: LUX, hint: 'Black lacquer, gold hairlines, Bodoni', lay: 'centre', bg: '#0D0C0B', ink: '#F4EEE3', muted: '#BDB3A3', acc: '#C9A66B', qf: 'Bodoni Moda', qw: 400, qs: 0.92, lh: 1.24, af: 'Montserrat', aw: 500, au: true, at: 0.34, sf: 'Cormorant Garamond', si: true, frame: 'single', orn: 'star', ph: 'arch', M: 150 },
    { id: 'emerald', name: 'Emerald salon', group: LUX, hint: 'Deep green, gold corners, engraved capitals', lay: 'centre', bg: '#0E3A2D', ink: '#F3EEDF', muted: '#C9C1A8', acc: '#CDB27A', qf: 'Cormorant Garamond', qw: 500, qi: true, qs: 1.06, af: 'Cinzel', aw: 600, au: true, at: 0.2, sf: 'Cormorant Garamond', si: true, frame: 'corners', orn: 'circle', ph: 'circle', M: 150 },
    { id: 'bordeaux', name: 'Bordeaux atelier', group: LUX, hint: 'A photo beside a wine-red panel', lay: 'split', bg: '#4A1420', ink: '#F6EEE6', muted: '#D9C3BC', acc: '#D2AE78', qf: 'Playfair Display', qw: 400, qi: true, af: 'Jost', aw: 500, au: true, at: 0.3, sf: 'Playfair Display', si: true, orn: 'rule', align: 'left' },
    { id: 'private', name: 'Private bank', group: LUX, hint: 'Navy, a fine rule, Garamond set flush left', lay: 'left', bg: '#0F1C2E', ink: '#F1ECE2', muted: '#AEB6C4', acc: '#B89A62', qf: 'EB Garamond', qw: 400, qs: 0.98, af: 'Montserrat', aw: 500, au: true, at: 0.3, sf: 'EB Garamond', si: true, mark: 'hang', ph: 'band' },
    { id: 'champagne', name: 'Champagne', group: LUX, hint: 'Warm champagne gradient, a display serif', lay: 'centre', grad: ['#F6EBDA', '#E7D3B3'], bg: '#EEDFC6', ink: '#2E241A', muted: '#5E4E3C', acc: '#8F6E3E', qf: 'Prata', qw: 400, qs: 0.9, lh: 1.22, af: 'Jost', aw: 500, au: true, at: 0.36, sf: 'Cormorant Garamond', si: true, frame: 'inset', orn: 'dots', ph: 'oval', M: 140 },
    { id: 'atelier', name: 'Atelier photograph', group: LUX, hint: 'Full photograph, a white hairline frame', lay: 'overlay', bg: '#1A1714', ink: '#FFFFFF', muted: '#EDE6DA', acc: '#FFFFFF', qf: 'Cormorant Garamond', qw: 500, qi: true, qs: 1.04, af: 'Jost', aw: 500, au: true, at: 0.34, sf: 'Cormorant Garamond', si: true, frame: 'single', orn: 'rule', pos: 'centre' },
    { id: 'monogram', name: 'Monogram', group: LUX, hint: 'A large initial behind the words, Didone type', lay: 'centre', bg: '#F2EEE7', ink: '#1A1A1A', muted: '#5D584F', acc: '#9C8155', qf: 'Bodoni Moda', qw: 400, qs: 0.9, lh: 1.24, af: 'Cinzel', aw: 500, au: true, at: 0.22, sf: 'Bodoni Moda', si: false, orn: 'rule', monogram: true, ph: 'circle', M: 140 },
    { id: 'gallery', name: 'Gallery label', group: LUX, hint: 'A matted photograph and a museum caption', lay: 'gallery', bg: '#F4F2EE', ink: '#1B1B1B', muted: '#5C5A56', acc: '#1B1B1B', qf: 'Libre Caslon Text', qw: 400, qi: true, af: 'Inter', aw: 600, au: true, at: 0.2, sf: 'Libre Caslon Text', si: true, M: 110 },
    { id: 'riviera', name: 'Riviera arch', group: LUX, hint: 'Sea blue on sand inside a fine arch', lay: 'centre', bg: '#EFE6D6', ink: '#16324F', muted: '#3E5770', acc: '#16324F', qf: 'Libre Caslon Text', qw: 400, qi: true, qs: 0.92, af: 'Jost', aw: 500, au: true, at: 0.3, sf: 'Libre Caslon Text', si: true, frame: 'arch', orn: 'star', ph: 'arch', M: 150 },

    { id: 'swiss', name: 'Swiss grid', hint: 'Rules, a red square, grotesque type', lay: 'swiss', bg: '#FFFFFF', ink: '#111111', muted: '#4A4A4A', acc: '#E2231A', qf: 'Inter Tight', qw: 600, qs: 1, lh: 1.08, track: -0.02, af: 'Inter Tight', aw: 700, au: false, at: 0, sf: 'Inter Tight', si: false },
    { id: 'magazine', name: 'Magazine pull quote', hint: 'Big red quotation marks, Instrument Serif', lay: 'left', bg: '#FBFAF7', ink: '#141414', muted: '#545454', acc: '#D7261E', qf: 'Instrument Serif', qw: 400, qs: 1.14, lh: 1.08, af: 'Inter', aw: 700, au: true, at: 0.14, sf: 'Instrument Serif', si: true, mark: 'top', ph: 'band' },
    { id: 'poster', name: 'Type poster', hint: 'Huge condensed capitals', lay: 'type', bg: '#F1ECE2', ink: '#151515', muted: '#3A3A3A', acc: '#FF4F1F', qf: 'Anton', qw: 400, qu: true, lh: 1.02, af: 'Inter', aw: 700, au: true, at: 0.16, sf: 'Inter', si: false },
    { id: 'card', name: 'White card', hint: 'A rounded white card on colour', lay: 'card', bg: '#DCE6F7', ink: '#141826', muted: '#525A6E', acc: '#2F5BEA', card: '#FFFFFF', qf: 'Plus Jakarta Sans', qw: 600, qs: 0.9, lh: 1.25, af: 'Plus Jakarta Sans', aw: 700, au: false, at: 0, sf: 'Plus Jakarta Sans', si: false, mark: 'top', markFont: 'Plus Jakarta Sans', align: 'left', tintBg: true },
    { id: 'gradient', name: 'Vivid gradient', hint: 'A bright gradient, bold white words', lay: 'centre', grad: ['#7B2FF7', '#F1306C'], bg: '#9B2FC2', ink: '#FFFFFF', muted: '#FFFFFF', acc: '#FFFFFF', qf: 'Poppins', qw: 700, qs: 0.86, lh: 1.18, af: 'Poppins', aw: 400, au: false, at: 0.02, sf: 'Poppins', si: false, mark: 'top', markFont: 'Poppins', ph: 'circle', gradAccent: true },
    { id: 'split', name: 'Photo split', hint: 'Photo on one side, words on white', lay: 'split', bg: '#FFFFFF', ink: '#15151A', muted: '#55555F', acc: '#15151A', qf: 'Fraunces', qw: 600, af: 'Inter', aw: 700, au: true, at: 0.14, sf: 'Inter', si: false, orn: 'bar', align: 'left' },
    { id: 'serene', name: 'Serene', hint: 'Small words, a lot of white space', lay: 'centre', bg: '#FFFFFF', ink: '#2A2A2A', muted: '#6A6A6A', acc: '#2A2A2A', qf: 'Newsreader', qw: 400, qi: true, qs: 0.6, lh: 1.34, af: 'Inter', aw: 500, au: true, at: 0.24, sf: 'Newsreader', si: true, orn: 'rule', ph: 'circle', M: 190 },
    { id: 'retro', name: 'Seventies', hint: 'A striped sun and a soft fat serif', lay: 'retro', bg: '#F6E7CB', ink: '#3B1F12', muted: '#6B3A22', acc: '#E0612B', qf: 'Shrikhand', qw: 400, qs: 0.78, lh: 1.16, af: 'DM Sans', aw: 700, au: true, at: 0.16, sf: 'DM Sans', si: false },
    { id: 'midnight', name: 'Midnight glow', hint: 'Dark with a soft colour glow', lay: 'centre', bg: '#0B0D17', ink: '#F2F4FA', muted: '#AAB0C4', acc: '#7C8CFF', qf: 'Sora', qw: 600, qs: 0.86, lh: 1.2, track: -0.01, af: 'Sora', aw: 400, au: false, at: 0.02, sf: 'Sora', si: false, glow: true, orn: 'dots', ph: 'circle' },
    { id: 'botanical', name: 'Botanical', hint: 'Sage and cream, an arched photo', lay: 'centre', bg: '#E4E8DB', ink: '#203126', muted: '#4A5E4F', acc: '#5C7A5F', qf: 'Fraunces', qw: 400, qi: true, qs: 0.92, af: 'DM Sans', aw: 700, au: true, at: 0.18, sf: 'Fraunces', si: true, orn: 'circle', ph: 'arch', M: 120 },
    { id: 'newsprint', name: 'Newsprint', hint: 'Thick and thin rules, an old-style serif', lay: 'left', bg: '#F0ECE2', ink: '#161512', muted: '#4D4A42', acc: '#161512', qf: 'Libre Caslon Text', qw: 700, qs: 0.86, lh: 1.16, af: 'Libre Franklin', aw: 700, au: true, at: 0.14, sf: 'Libre Caslon Text', si: true, mark: 'none', news: true, ph: 'band' },
    { id: 'chalk', name: 'Chalkboard', hint: 'Handwriting on a green board', lay: 'centre', bg: '#22362D', ink: '#F4F1E8', muted: '#D8D4C8', acc: '#F2D16B', qf: 'Caveat', qw: 700, qs: 1.12, lh: 1.08, af: 'Caveat', aw: 400, au: false, at: 0, sf: 'Caveat', si: false, orn: 'dots', frame: 'chalk', ph: 'circle' },
    { id: 'brutal', name: 'Brutalist', hint: 'Thick black borders, a loud box', lay: 'card', bg: '#FFE14D', ink: '#0A0A0A', muted: '#0A0A0A', acc: '#0A0A0A', card: '#FFFFFF', border: true, qf: 'Archivo Black', qw: 400, qs: 0.78, lh: 1.08, af: 'Space Mono', aw: 700, au: true, at: 0.04, sf: 'Space Mono', si: false, mark: 'none', align: 'left', radius: 0 },
    { id: 'typewriter', name: 'Typewriter', hint: 'A typed note on paper', lay: 'left', bg: '#F7F3EA', ink: '#23211E', muted: '#5A554C', acc: '#B23A2B', qf: 'Courier Prime', qw: 400, qs: 0.74, lh: 1.4, af: 'Courier Prime', aw: 700, au: false, at: 0, sf: 'Courier Prime', si: true, mark: 'none', ph: 'band', typed: true },
    { id: 'playful', name: 'Playful', hint: 'Bright blobs and a rounded face', lay: 'card', bg: '#FFD8E4', ink: '#2B1838', muted: '#5B4868', acc: '#FF5C8A', card: '#FFFFFF', qf: 'Fredoka', qw: 600, qs: 0.92, lh: 1.18, af: 'Fredoka', aw: 500, au: false, at: 0, sf: 'Fredoka', si: false, mark: 'top', markFont: 'Fredoka', blobs: true, align: 'center', tintBg: true }
  ];
  var BY = {};
  SET.forEach(function (s) { BY[s.id] = s; });

  var CLASSIC = [
    { id: 'editorial', name: 'Editorial', hint: 'Cream paper, a photo on a colour block, italic Playfair' },
    { id: 'bold', name: 'Bold', hint: 'Heavy words on one bright colour, a framed photo' },
    { id: 'handwritten', name: 'Handwritten', hint: 'Notebook paper, a taped snapshot, pen and doodles' },
    { id: 'minimal', name: 'Minimal', hint: 'Off-white, a soft glow, tight plain type' },
    { id: 'photo', name: 'Over a photo', hint: 'Full photo, a fine frame, words on a shade' }
  ];
  CLASSIC.forEach(function (s) { s.group = 'featured'; });
  var FEATURED = [
    { id: 'strips', name: 'Torn paper', hint: 'Each line on its own torn strip over a block-printed night' },
    { id: 'ransom', name: 'Cut-out letters', hint: 'Letters cut from coloured paper, each in its own type' },
    { id: 'groovy', name: 'Groovy', hint: 'Wavy rainbow bands, a cream badge, daisies' },
    { id: 'riso', name: 'Risograph', hint: 'Two inks printed over each other, a little off register' },
    { id: 'linocut', name: 'Linocut night', hint: 'A carved moon, stars and hills in three inks' },
    { id: 'collage', name: 'Sticker collage', hint: 'A sticker sheet: photo, stars, hearts and a label' },
    { id: 'aurora', name: 'Aurora', hint: 'A deep glowing gradient and a large italic serif' },
    { id: 'glass', name: 'Frosted glass', hint: 'A frosted pane over a photo or soft colour' },
    { id: 'neon', name: 'Neon sign', hint: 'Glowing tube lettering on a dark wall' },
    { id: 'postcard', name: 'Postcard', hint: 'Airmail edge, a stamp of your photo, typewriter words' },
    { id: 'herbarium', name: 'Herbarium', hint: 'Pressed sprigs round an arch, a specimen label' }
  ];
  var CRAFT = {};
  FEATURED.forEach(function (s) { s.group = 'featured'; CRAFT[s.id] = 1; });
  var LATIN = /^[\u0000-ɏḀ-ỿ -⁯]*$/;

  /* A sample photo for each look, from our own stock library (assets/data/stock-local.json, all CC0 or made for
     JustEdit): chosen for the look's mood (stock:<category>.<n> is the n-th photo of that category in the manifest). null: the look is
     drawn without a photo. The first look, which every new form opens with, keeps a bundled sample photo: it needs no
     stock list, so its first real drawing is not held up on a slow line. */
  var SAMPLES = {
    editorial: { photo: 'sample:still-01' }, bold: { photo: 'stock:architecture.0' }, handwritten: { photo: 'stock:nature-botanical.10' }, minimal: { photo: 'stock:architecture.3' },
    photo: { photo: 'stock:travel-landscape.6' }, strips: { photo: null }, ransom: { photo: 'stock:campaign-sky.7' }, groovy: { photo: null },
    riso: { photo: 'stock:travel-landscape.1' }, linocut: { photo: null }, collage: { photo: 'stock:pets.1' }, aurora: { photo: null },
    glass: { photo: 'stock:abstract-gradient.14' }, neon: { photo: null }, postcard: { photo: 'stock:travel-landscape.10' }, herbarium: { photo: 'stock:nature-botanical.4' },
    maison: { photo: 'stock:nature-botanical.0' }, noir: { photo: 'stock:nature-botanical.9' }, emerald: { photo: 'stock:nature-botanical.7' }, bordeaux: { photo: 'stock:drinks-coffee.6' },
    private: { photo: 'stock:travel-landscape.8' }, champagne: { photo: 'stock:nature-botanical.11' }, atelier: { photo: 'stock:interiors.1' }, monogram: { photo: 'stock:luxury-backdrop.2' },
    gallery: { photo: 'stock:architecture.5' }, riviera: { photo: 'stock:travel-landscape.5' }, swiss: { photo: 'stock:architecture.7' }, magazine: { photo: 'stock:fashion.1' },
    poster: { photo: 'stock:architecture.1' }, card: { photo: 'stock:portrait-lifestyle.5' }, gradient: { photo: 'stock:abstract-gradient.1' }, split: { photo: 'stock:interiors.0' },
    serene: { photo: 'stock:nature-botanical.12' }, retro: { photo: 'stock:travel-landscape.3' }, midnight: { photo: 'stock:campaign-sky.4' }, botanical: { photo: 'stock:nature-botanical.1' },
    newsprint: { photo: 'stock:architecture.8' }, chalk: { photo: 'stock:business-office.4' }, brutal: { photo: 'stock:architecture.4' }, typewriter: { photo: 'stock:drinks-coffee.8' },
    playful: { photo: 'stock:pets.4' }
  };

  LE.makers.register({
    id: 'quote',
    name: 'Quote card',
    category: 'Social',
    summary: 'A quote, who said it, and an optional photo.',
    keywords: ['quote', 'saying', 'words', 'motivation', 'poem', 'lyrics', 'text post', 'luxury', 'elegant'],
    inputs: [
      { key: 'quote', label: 'Quote', type: 'longtext', required: true, max: 420, maxLines: 8, placeholder: 'The best way out is always through.' },
      { key: 'author', label: 'Who said it', type: 'text', max: 60, placeholder: 'Robert Frost' },
      { key: 'source', label: 'Source', type: 'text', max: 80, placeholder: 'A Servant to Servants' },
      { key: 'photo', label: 'Photo', type: 'photo' },
      { key: 'accent', label: 'Accent colour', type: 'color' }
    ],
    styles: CLASSIC.concat(FEATURED.map(function (s) { return { id: s.id, name: s.name, hint: s.hint, group: s.group }; }), SET.map(function (s) { var o = { id: s.id, name: s.name, hint: s.hint }; if (s.group) o.group = s.group; return o; })),
    sample: { values: { quote: 'Not all those who wander are lost.', author: 'J. R. R. Tolkien', source: 'The Fellowship of the Ring', photo: 'sample:travel-08' }, styles: SAMPLES },
    build: function (v, env) {
      if (CRAFT[env.style]) return crafted(v, env);
      if (BY[env.style]) return styled(v, env, BY[env.style]);
      return classic(v, env);
    }
  });

  /* ---------- The styled set ---------- */
  function styled(v, env, T0) {
    var W = env.W, H = env.H, C = env.color, k = env.k;
    var T = Object.assign({}, T0);
    var q = stripQuotes(v.quote);
    var long = q.length > 160, mid = q.length > 90;
    var top = env.tall ? 230 : 0, bottom = env.tall ? 300 : 0;
    var M = Math.round((T.M || 100) * k);
    var L = [];
    /* The person's colour: ornaments and marks; on colour-led looks, the page itself. */
    if (v.accent) {
      if (T.gradAccent) { T.grad = [C.shade(v.accent, 0.25), C.tint(v.accent, 0.1)]; T.bg = v.accent; }
      else if (T.tintBg) { T.bg = C.tint(v.accent, 0.78); T.acc = v.accent; }
      else T.acc = v.accent;
    }
    var bgBase = T.bg;
    if (T.gradAccent || T.grad) bgBase = T.grad ? C.mix(T.grad[0], T.grad[1], 0.5) : T.bg;
    var page = env.page(T.grad ? { type: 'gradient', kind: 'linear', angle: 135, colors: T.grad.slice() } : T.bg);
    var ink = C.readable(bgBase, [T.ink, '#16131C', '#FFFFFF']);
    var muted = C.ensure(T.muted, bgBase, 4.5);
    var orn = T.acc;
    var accText = C.ensure(T.acc, bgBase, 4.5);
    var baseQ = (long ? 58 : mid ? 76 : 100) * (T.qs || 1) * k;
    if (env.tall && !long) baseQ *= 1.08;

    function credits(x, w, align, inkC, mutedC) {
      var out = [];
      if (v.author) out.push(env.text({ id: 'author', name: 'Author', text: T.au ? v.author : byline(v), x: x, y: 0, w: w, font: T.af, weight: T.aw, size: (T.au ? 24 : 32) * k, min: 16 * k, maxLines: 2, tracking: T.at || 0, uppercase: !!T.au, align: align, color: inkC, balance: true }));
      if (v.source) out.push(env.text({ id: 'source', name: 'Source', text: v.source, x: x, y: 0, w: w, font: T.sf, italic: !!T.si, weight: 400, size: (T.si ? 30 : 24) * k, min: 16 * k, maxLines: 2, align: align, color: mutedC, balance: true }));
      var y = 0;
      out.forEach(function (l) { l.y = y; y += l.h + 12 * k; });
      return out;
    }
    function hOf(ls) { if (!ls.length) return 0; var t = Infinity, b = -Infinity; ls.forEach(function (l) { t = Math.min(t, l.y); b = Math.max(b, l.y + l.h); }); return b - t; }
    function moveTo(ls, y) { if (!ls.length) return y; var t = Math.min.apply(null, ls.map(function (l) { return l.y; })); ls.forEach(function (l) { l.y += y - t; }); return y + hOf(ls); }
    function stackAll(groups, gap) { var y = 0, out = []; groups.forEach(function (g) { if (!g || !g.length) return; y = moveTo(g, y) + gap; out = out.concat(g); }); return out; }
    function quoteText(spec) {
      return env.text(Object.assign({ id: 'quote', name: 'Quote', text: q, font: T.qf, weight: T.qw, italic: !!T.qi, uppercase: !!T.qu, size: baseQ, min: 24 * k, lineHeight: T.lh || 1.2, tracking: T.track || 0, color: ink }, spec));
    }
    function ornLayer(x, w, color, kind) {
      var oh = 22 * k;
      return env.svg({ id: 'ornament', name: 'Ornament', markup: ornament(kind || T.orn, w, oh, color), x: x, y: 0, w: w, h: oh });
    }
    function frameLayers(color, opts) {
      opts = opts || {};
      var out = [], f = T.frame, ins = opts.inset || Math.round(44 * k), sw = Math.max(2, 2 * k);
      var fx = ins, fy = ins + (opts.top || 0), fw = W - 2 * ins, fh = H - 2 * ins - (opts.top || 0) - (opts.bottom || 0);
      if (f === 'double' || f === 'single' || f === 'inset') {
        out.push(env.rect({ id: 'frame', name: 'Frame', x: fx, y: fy, w: fw, h: fh, fill: { type: 'none' }, stroke: { width: f === 'inset' ? sw * 1.5 : sw, color: color } }));
        if (f === 'double') out.push(env.rect({ id: 'frame-inner', name: 'Inner frame', x: fx + 14 * k, y: fy + 14 * k, w: fw - 28 * k, h: fh - 28 * k, fill: { type: 'none' }, stroke: { width: Math.max(1.5, 1.2 * k), color: color } }));
      } else if (f === 'corners') {
        out.push(env.svg({ id: 'frame', name: 'Corner frame', markup: cornersSvg(fw, fh, 90 * k, color, sw * 1.4), x: fx, y: fy, w: fw, h: fh }));
        out.push(env.rect({ id: 'frame-inner', name: 'Inner frame', x: fx + 18 * k, y: fy + 18 * k, w: fw - 36 * k, h: fh - 36 * k, fill: { type: 'none' }, stroke: { width: Math.max(1.5, 1.2 * k), color: C.rgba(color, 0.55) } }));
      } else if (f === 'chalk') {
        out.push(env.rect({ id: 'frame', name: 'Board edge', x: 0, y: 0, w: W, h: H, fill: { type: 'none' }, stroke: { width: 36 * k, color: '#7A5534' } }));
      }
      return out;
    }
    function photoBlock(kind, w) {
      if (!v.photo || !kind) return [];
      var pw = Math.round(w), ph = kind === 'circle' ? pw : Math.round(pw * 1.22);
      var spec = { id: 'photo', name: 'Photo', src: v.photo, x: 0, y: 0, w: pw, h: ph, label: 'Add a photo' };
      if (kind === 'oval' || kind === 'circle') spec.mask = 'ellipse';
      else if (kind === 'arch') spec.maskPath = archPath(pw, ph);
      return [env.photo(spec)];
    }

    var lay = T.lay;
    if (lay === 'centre') {
      if (T.glow) {
        var g1 = W * 1.1;
        L.push(env.ellipse({ id: 'glow', name: 'Glow', x: -W * 0.35, y: -H * 0.25, w: g1, h: g1, fill: { type: 'radial', colors: [C.rgba(T.acc, 0.5), C.rgba(T.acc, 0.12), C.rgba(T.acc, 0)] } }));
        L.push(env.ellipse({ id: 'glow-2', name: 'Glow', x: W * 0.35, y: H * 0.45, w: g1, h: g1, fill: { type: 'radial', colors: [C.rgba('#E25CFF', 0.32), C.rgba('#E25CFF', 0.08), C.rgba('#E25CFF', 0)] } }));
      }
      L = L.concat(frameLayers(T.frame === 'inset' ? C.rgba(orn, 0.7) : orn, { top: env.tall ? 150 : 0, bottom: env.tall ? 200 : 0 }));
      var area = { x: M, y: Math.max(top, M), w: W - 2 * M, h: H - Math.max(top, M) - Math.max(bottom, M) };
      if (T.frame === 'arch') {
        var aw = Math.min(W - 2 * 90 * k, (H - top - bottom) * 0.72), ah = Math.min(H - top - bottom - 40 * k, aw * 1.5);
        var ax = (W - aw) / 2, ay = top + (H - top - bottom - ah) / 2 + (env.tall ? 0 : 0);
        if (!env.tall) { ay = 56 * k; ah = H - 112 * k; aw = Math.min(W - 180 * k, ah * 0.74); ax = (W - aw) / 2; }
        L.push(env.svg({ id: 'frame', name: 'Arch frame', markup: archFrameSvg(aw, ah, orn, Math.max(2, 2.2 * k)), x: ax, y: ay, w: aw, h: ah }));
        area = { x: ax + aw * 0.13, y: ay + aw * 0.36, w: aw * 0.74, h: ah - aw * 0.36 - 60 * k };
      }
      if (T.monogram && v.author) {
        var ini = v.author.replace(/[^A-Za-zÀ-ɏ ]/g, ' ').trim().split(/\s+/).pop().charAt(0).toUpperCase() || 'Q';
        var mg = env.text({ id: 'monogram', name: 'Monogram', text: ini, x: 0, y: 0, w: W, font: 'Bodoni Moda', weight: 400, size: Math.min(W, H) * 0.8, min: 100, maxLines: 1, lineHeight: 1, align: 'center', color: C.mix(bgBase, orn, 0.12), fill: { type: 'linear', angle: 90, colors: [C.mix(bgBase, orn, 0.16), C.mix(bgBase, orn, 0.04)] } });
        mg.y = (H - mg.h) / 2;
        L.push(mg);
      }
      var ph = photoBlock(v.photo ? T.ph : null, Math.min(area.w, (env.square ? 0.24 : env.tall ? 0.42 : 0.3) * W * (long ? 0.8 : 1)));
      var mark = T.mark === 'top' ? [env.text({ id: 'mark', name: 'Quote mark', text: '“', x: area.x, y: 0, w: area.w, font: T.markFont || T.qf, weight: 700, size: 170 * k, lineHeight: 0.62, align: 'center', color: orn })] : [];
      var cr = credits(area.x, area.w, 'center', T.au ? ink : ink, muted);
      var on = T.orn ? [ornLayer(area.x + (area.w - 200 * k) / 2, 200 * k, orn)] : [];
      var gap = 40 * k;
      var used = hOf(ph) + hOf(mark) + hOf(on) + hOf(cr) + gap * ([ph, mark, on, cr].filter(function (a) { return a.length; }).length);
      var qt = quoteText({ x: area.x, y: 0, w: area.w, h: Math.max(80 * k, area.h - used), align: 'center', balance: true });
      var blk = stackAll([ph, mark, [qt], on, cr], gap);
      if (ph.length) ph[0].x = W / 2 - ph[0].w / 2;
      env.place(blk, area, 'middle');
      L = L.concat(blk);
    } else if (lay === 'left') {
      var la = { x: M, y: Math.max(top, M), w: W - 2 * M, h: H - Math.max(top, M) - Math.max(bottom, M) };
      var head = [];
      if (T.news) {
        head.push(env.rect({ id: 'rule-thick', name: 'Thick rule', x: la.x, y: 0, w: la.w, h: 10 * k, fill: ink }));
        var thin = env.rect({ id: 'rule-thin', name: 'Thin rule', x: la.x, y: 18 * k, w: la.w, h: Math.max(2, 2 * k), fill: ink });
        head.push(thin);
      } else if (T.typed) {
        head.push(env.text({ id: 'date', name: 'Note line', text: v.source || ' ', x: la.x, y: 0, w: la.w, font: T.af, weight: 400, size: 26 * k, min: 16 * k, maxLines: 2, color: muted }));
      } else if (T.mark !== 'top') {
        head.push(env.line({ id: 'rule', name: 'Rule', x: la.x, y: 0, w: 88 * k, width: Math.max(2, 2 * k), color: orn }));
      }
      if (v.photo && T.ph === 'band') {
        var bh = Math.round(la.h * (env.tall ? 0.36 : env.square ? 0.32 : 0.36) * (long ? 0.75 : 1));
        var band = env.photo({ id: 'photo', name: 'Photo', src: v.photo, x: la.x, y: 0, w: la.w, h: bh, label: 'Add a photo' });
        head.push(band);
        band.y = hOf(head.slice(0, -1)) + (head.length > 1 ? 30 * k : 0);
      }
      var mk = [];
      if (T.mark === 'top' || T.mark === 'hang') mk.push(env.text({ id: 'mark', name: 'Quote mark', text: '“', x: la.x - (T.mark === 'hang' ? 6 * k : 0), y: 0, w: 220 * k, font: T.mark === 'hang' ? T.qf : T.qf, weight: 400, size: (T.mark === 'top' ? 260 : 190) * k, lineHeight: 0.62, color: orn }));
      var cr2 = credits(la.x, la.w, 'left', ink, muted);
      var rule2 = T.typed ? [] : [env.line({ id: 'rule-end', name: 'Rule', x: la.x, y: 0, w: T.news ? la.w : 64 * k, width: Math.max(2, (T.news ? 2 : 2) * k), color: T.news ? ink : orn })];
      var gap2 = 36 * k;
      var used2 = hOf(head) + hOf(mk) + hOf(cr2) + hOf(rule2) + gap2 * 4;
      var qt2 = quoteText({ x: la.x, y: 0, w: la.w, h: Math.max(80 * k, la.h - used2), align: 'left' });
      var blk2 = stackAll([head, mk, [qt2], rule2, cr2], gap2);
      env.place(blk2, la, env.tall || !v.photo ? 'middle' : 'top');
      L = L.concat(blk2);
    } else if (lay === 'split' || lay === 'overlay' || lay === 'gallery') {
      if (lay === 'split') {
        var side = env.square;
        var pr = side ? { x: 0, y: 0, w: Math.round(W * 0.46), h: H } : { x: 0, y: 0, w: W, h: Math.round(H * (env.tall ? 0.46 : 0.5)) };
        L.push(env.photo({ id: 'photo', name: 'Photo', src: v.photo, x: pr.x, y: pr.y, w: pr.w, h: pr.h, label: 'Add a photo' }));
        var pm = Math.round(72 * k);
        var sa = side ? { x: pr.w + pm, y: pm, w: W - pr.w - 2 * pm, h: H - 2 * pm } : { x: pm + 8 * k, y: pr.h + pm, w: W - 2 * pm - 16 * k, h: H - pr.h - pm - Math.max(bottom, pm) };
        var al = T.align || 'left';
        var cr3 = credits(sa.x, sa.w, al, ink, muted);
        var on3 = T.orn ? [T.orn === 'bar' ? env.rect({ id: 'bar', name: 'Bar', x: sa.x, y: 0, w: 56 * k, h: 8 * k, fill: orn }) : env.line({ id: 'rule', name: 'Rule', x: sa.x, y: 0, w: 72 * k, width: Math.max(2, 2 * k), color: orn })] : [];
        var qs3 = baseQ * (side ? 0.62 : 0.8);
        var qt3 = quoteText({ x: sa.x, y: 0, w: sa.w, h: Math.max(80 * k, sa.h - hOf(cr3) - hOf(on3) - 100 * k), size: qs3, align: al });
        var blk3 = stackAll([on3, [qt3], cr3], 34 * k);
        env.place(blk3, sa, 'middle');
        L = L.concat(blk3);
      } else if (lay === 'overlay') {
        L.push(env.photo({ id: 'photo', name: 'Photo', src: v.photo, x: 0, y: 0, w: W, h: H, label: 'Add a photo', adjust: { contrast: -4, saturation: -12 } }));
        L.push(env.rect({ id: 'scrim', name: 'Shade', x: 0, y: 0, w: W, h: H, fill: { type: 'linear', angle: 90, colors: ['rgba(14,11,8,0.42)', 'rgba(14,11,8,0.58)', 'rgba(14,11,8,0.72)'] } }));
        L = L.concat(frameLayers(C.rgba('#FFFFFF', 0.8), { inset: Math.round(48 * k), top: env.tall ? 150 : 0, bottom: env.tall ? 200 : 0 }));
        var oa = { x: M + 40 * k, y: Math.max(top, M), w: W - 2 * M - 80 * k, h: H - Math.max(top, M) - Math.max(bottom, M) };
        var cr4 = credits(oa.x, oa.w, 'center', '#FFFFFF', '#F1EBE0');
        var on4 = [ornLayer(oa.x + (oa.w - 160 * k) / 2, 160 * k, C.rgba('#FFFFFF', 0.85))];
        var qt4 = quoteText({ x: oa.x, y: 0, w: oa.w, h: Math.max(80 * k, oa.h - hOf(cr4) - 120 * k), align: 'center', balance: true, color: '#FFFFFF' });
        var blk4 = stackAll([[qt4], on4, cr4], 38 * k);
        env.place(blk4, oa, 'middle');
        L = L.concat(blk4);
      } else {
        /* Gallery: a matted print and a caption set like a museum label. */
        var ga = { x: M, y: Math.max(top, M), w: W - 2 * M, h: H - Math.max(top, M) - Math.max(bottom, M) };
        var blk5 = [];
        if (v.photo) {
          var pw5 = ga.w, ph5 = Math.round(ga.h * (env.tall ? 0.5 : 0.52) * (long ? 0.8 : 1));
          if (env.square) { pw5 = Math.round(ga.w * 0.62); ph5 = Math.round(ga.h * 0.5 * (long ? 0.8 : 1)); }
          blk5.push(env.rect({ id: 'mat', name: 'Mat', x: ga.x + (ga.w - pw5) / 2 - 26 * k, y: 0, w: pw5 + 52 * k, h: ph5 + 52 * k, fill: '#FFFFFF', shadow: { color: 'rgba(30,25,15,.16)', blur: 30 * k, x: 0, y: 10 * k } }));
          var pic = env.photo({ id: 'photo', name: 'Photo', src: v.photo, x: ga.x + (ga.w - pw5) / 2, y: 26 * k, w: pw5, h: ph5, label: 'Add a photo' });
          blk5.push(pic);
        }
        var capX = env.square && v.photo ? ga.x + ga.w * 0.19 : ga.x, capW = env.square && v.photo ? ga.w * 0.62 : ga.w;
        var cap = [];
        if (v.author) cap.push(env.text({ id: 'author', name: 'Author', text: v.author, x: capX, y: 0, w: capW, font: T.af, weight: 700, size: 24 * k, min: 15 * k, maxLines: 2, uppercase: true, tracking: 0.16, color: ink }));
        if (v.source) cap.push(env.text({ id: 'source', name: 'Source', text: v.source, x: capX, y: 0, w: capW, font: T.sf, italic: true, weight: 400, size: 26 * k, min: 15 * k, maxLines: 2, color: muted }));
        var used5 = hOf(blk5) + hOf(cap) + 140 * k;
        var qt5 = quoteText({ x: capX, y: 0, w: capW, h: Math.max(80 * k, ga.h - used5), size: baseQ * (v.photo ? 0.56 : 0.9), align: 'left' });
        var rl = env.line({ id: 'rule', name: 'Rule', x: capX, y: 0, w: capW, width: Math.max(1.5, 1.4 * k), color: C.mix(bgBase, ink, 0.35) });
        var capBlk = stackAll([[qt5], [rl]].concat(cap.map(function (c) { return [c]; })), 18 * k);
        var all5 = stackAll([blk5, capBlk], 64 * k);
        if (blk5.length) { blk5[1].y = blk5[0].y + 26 * k; }
        env.place(all5, ga, 'middle');
        L = L.concat(all5);
      }
    } else if (lay === 'card') {
      if (T.blobs) {
        L.push(env.ellipse({ id: 'blob', name: 'Blob', x: -W * 0.18, y: -H * 0.08, w: W * 0.62, h: W * 0.62, fill: C.mix(T.bg, T.acc, 0.55) }));
        L.push(env.ellipse({ id: 'blob-2', name: 'Blob', x: W * 0.62, y: H * 0.7, w: W * 0.6, h: W * 0.6, fill: C.mix(T.bg, '#FFC23D', 0.7) }));
        L.push(env.star({ id: 'sparkle', name: 'Sparkle', x: W * 0.8, y: H * 0.08 + top * 0.5, w: 90 * k, h: 90 * k, params: { points: 4, innerRatio: 0.32 }, fill: T.acc }));
      }
      var cm = Math.round(76 * k);
      var cbox = { x: cm, y: Math.max(top, cm), w: W - 2 * cm, h: H - Math.max(top, cm) - Math.max(bottom, cm) };
      var pad = Math.round(72 * k);
      var cin = { x: cbox.x + pad, y: cbox.y + pad, w: cbox.w - 2 * pad, h: cbox.h - 2 * pad };
      var al6 = T.align || 'left';
      var cardC = T.card;
      var inkC = C.readable(cardC, [T.ink]), mutC = C.ensure(T.muted, cardC, 4.5);
      var av = [];
      if (v.photo) av.push(env.photo({ id: 'photo', name: 'Photo', src: v.photo, x: al6 === 'center' ? cin.x + cin.w / 2 - 70 * k : cin.x, y: 0, w: 140 * k, h: 140 * k, mask: 'ellipse', label: 'Add a photo' }));
      var mk6 = T.mark === 'top' ? [env.text({ id: 'mark', name: 'Quote mark', text: '“', x: cin.x, y: 0, w: cin.w, font: T.markFont || T.qf, weight: 700, size: 150 * k, lineHeight: 0.6, align: al6, color: C.ensure(T.acc, cardC, 3) })] : [];
      if (T.border) mk6 = [env.rect({ id: 'tag', name: 'Tag', x: cin.x, y: 0, w: 64 * k, h: 64 * k, fill: T.bg, stroke: { width: 6 * k, color: '#0A0A0A' } })];
      var cr6 = credits(cin.x, cin.w, al6, inkC, mutC);
      var gap6 = 36 * k;
      var qt6 = quoteText({ x: cin.x, y: 0, w: cin.w, h: Math.max(80 * k, cin.h - hOf(av) - hOf(mk6) - hOf(cr6) - gap6 * 3), size: baseQ * 0.86, align: al6, color: inkC, balance: al6 === 'center' });
      var inner = stackAll([av, mk6, [qt6], cr6], gap6);
      var ih = hOf(inner);
      var chh = Math.min(cbox.h, Math.max(ih + 2 * pad, cbox.h * 0.52));
      var cy = cbox.y + (cbox.h - chh) / 2;
      var card = env.rect({ id: 'card', name: 'Card', x: cbox.x, y: cy, w: cbox.w, h: chh, radius: T.radius === 0 ? 0 : 44 * k, fill: cardC, stroke: T.border ? { width: 8 * k, color: '#0A0A0A' } : null, shadow: T.border ? { color: 'rgba(10,10,10,1)', blur: 0, x: 18 * k, y: 18 * k } : { color: 'rgba(20,24,40,.14)', blur: 60 * k, x: 0, y: 22 * k } });
      L.push(card);
      env.place(inner, { x: cin.x, y: cy + pad, w: cin.w, h: chh - 2 * pad }, 'middle');
      L = L.concat(inner);
    } else if (lay === 'swiss') {
      var sm = Math.round(72 * k);
      var sa7 = { x: sm, y: Math.max(top, sm), w: W - 2 * sm, h: H - Math.max(top, sm) - Math.max(bottom, sm) };
      var colW = Math.round(sa7.w * 0.28);
      L.push(env.rect({ id: 'rule-top', name: 'Rule', x: sa7.x, y: sa7.y, w: sa7.w, h: 6 * k, fill: ink }));
      L.push(env.rect({ id: 'square', name: 'Red square', x: sa7.x, y: sa7.y + 40 * k, w: 64 * k, h: 64 * k, fill: orn }));
      var lab = [];
      if (v.author) lab.push(env.text({ id: 'author', name: 'Author', text: v.author, x: sa7.x + colW, y: sa7.y + 40 * k, w: sa7.w - colW, font: T.af, weight: 700, size: 30 * k, min: 18 * k, maxLines: 2, color: ink }));
      if (v.source) { var s7 = env.text({ id: 'source', name: 'Source', text: v.source, x: sa7.x + colW, y: 0, w: sa7.w - colW, font: T.sf, weight: 400, size: 26 * k, min: 16 * k, maxLines: 2, color: muted }); s7.y = lab.length ? lab[0].y + lab[0].h + 6 * k : sa7.y + 40 * k; lab.push(s7); }
      L = L.concat(lab);
      var labB = Math.max(sa7.y + 104 * k, lab.length ? Math.max.apply(null, lab.map(function (l) { return l.y + l.h; })) : 0);
      var qy = labB + 60 * k, qbot = sa7.y + sa7.h - 30 * k;
      if (v.photo) {
        var ps = Math.round(env.square ? sa7.w * 0.26 : sa7.w * 0.4);
        L.push(env.photo({ id: 'photo', name: 'Photo', src: v.photo, x: sa7.x + sa7.w - ps, y: sa7.y + sa7.h - ps, w: ps, h: ps, label: 'Add a photo', filter: 'mono' }));
        qbot -= env.square ? 0 : ps + 30 * k;
      }
      L.push(env.rect({ id: 'rule-bottom', name: 'Rule', x: sa7.x, y: sa7.y + sa7.h - 2 * k, w: v.photo && env.square ? sa7.w - Math.round(sa7.w * 0.26) - 30 * k : sa7.w, h: 2 * k, fill: ink }));
      var qw7 = v.photo && env.square ? sa7.w - Math.round(sa7.w * 0.26) - 40 * k : sa7.w;
      var qt7 = quoteText({ x: sa7.x, y: qy, w: qw7, h: qbot - qy, align: 'left', valign: 'bottom' });
      L.push(qt7);
    } else if (lay === 'type') {
      var tm = Math.round(70 * k);
      var ta = { x: tm, y: Math.max(top, tm), w: W - 2 * tm, h: H - Math.max(top, tm) - Math.max(bottom, tm) };
      var ph8 = 0;
      if (v.photo) {
        ph8 = Math.round(H * (env.tall ? 0.28 : 0.3));
        L.push(env.photo({ id: 'photo', name: 'Photo', src: v.photo, x: 0, y: H - ph8, w: W, h: ph8, label: 'Add a photo', filter: 'mono' }));
        ta.h = H - ph8 - ta.y - 50 * k;
      }
      var cr8 = credits(ta.x, ta.w, 'left', ink, muted);
      var bar8 = env.rect({ id: 'bar', name: 'Accent bar', x: ta.x, y: 0, w: ta.w, h: 18 * k, fill: orn });
      var qt8 = quoteText({ x: ta.x, y: 0, w: ta.w, h: Math.max(80 * k, ta.h - hOf(cr8) - 18 * k - 80 * k), size: (long ? 96 : mid ? 130 : 170) * k, lineHeight: 0.98 });
      var blk8 = stackAll([[qt8], [bar8], cr8], 34 * k);
      env.place(blk8, ta, 'top');
      L = L.concat(blk8);
    } else if (lay === 'retro') {
      var sw9 = Math.round(W * 0.9), sh9 = Math.round(sw9 / 2);
      var sunCols = [C.mix(T.bg, T.acc, 0.25), C.mix(T.bg, T.acc, 0.5), C.mix(T.bg, T.acc, 0.75), T.acc, C.shade(T.acc, 0.25)];
      L.push(env.svg({ id: 'sun', name: 'Striped sun', markup: sunSvg(sw9, sh9, sunCols), x: (W - sw9) / 2, y: H - sh9 - (env.tall ? 220 : 0), w: sw9, h: sh9 }));
      if (env.tall) L.push(env.rect({ id: 'ground', name: 'Ground', x: 0, y: H - 220, w: W, h: 220, fill: C.shade(T.acc, 0.25) }));
      var ra = { x: M, y: Math.max(top, 90 * k), w: W - 2 * M, h: H - sh9 - (env.tall ? 220 : 0) - Math.max(top, 90 * k) - 30 * k };
      var cr9 = credits(ra.x, ra.w, 'center', ink, muted);
      var hasPh = !!v.photo;
      var ph9 = hasPh ? [env.photo({ id: 'photo', name: 'Photo', src: v.photo, x: W / 2 - 80 * k, y: 0, w: 160 * k, h: 160 * k, mask: 'ellipse', border: { width: 8 * k, color: T.acc }, label: 'Add a photo' })] : [];
      var qt9 = quoteText({ x: ra.x, y: 0, w: ra.w, h: Math.max(80 * k, ra.h - hOf(cr9) - hOf(ph9) - 70 * k), align: 'center', balance: true, color: C.readable(T.bg, [T.ink]) });
      var blk9 = stackAll([ph9, [qt9], cr9], 32 * k);
      env.place(blk9, ra, 'middle');
      L = L.concat(blk9);
    }
    page.layers = L;
    return { name: 'Quote — ' + (v.author || q.slice(0, 40)), pages: [page] };
  }

  /* ---------- Crafted set: drawing kit ----------
     Everything decorative is plain SVG written here (no pictures, nothing fetched): torn paper, wavy bands, daisies,
     sparkles, stamped rings, halftone dots, doodles, paper grain. Words are always text layers, one a line or one a
     letter where the look needs it, so the made design stays editable. */
  function pt(x, y) { return r1(x) + ' ' + r1(y); }
  /* A sheet of paper torn by hand: a rectangle whose edges wander. */
  function tornPath(w, h, rnd, amp, step) {
    amp = amp || 6; step = step || 18;
    var p = [], x, y, f1 = rnd() * 6, f2 = rnd() * 6;
    function j(s) { return (rnd() - 0.5) * 2 * amp * (s || 1); }
    for (x = amp; x < w - amp; x += step * (0.5 + rnd())) p.push(pt(x, amp + j(0.7) + Math.sin(x / w * 5 + f1) * amp * 0.5));
    for (y = amp; y < h - amp; y += step * (0.5 + rnd())) p.push(pt(w - amp + j(), y));
    for (x = w - amp; x > amp; x -= step * (0.5 + rnd())) p.push(pt(x, h - amp + j(0.7) + Math.sin(x / w * 5 + f2) * amp * 0.5));
    for (y = h - amp; y > amp; y -= step * (0.5 + rnd())) p.push(pt(amp + j(), y));
    return 'M' + p.join('L') + 'Z';
  }
  function paperSvg(w, h, color, rnd, amp, step) { return svgDoc(w, h, '<path d="' + tornPath(w, h, rnd, amp, step) + '" fill="' + color + '"/>'); }
  /* The classic "66" quotation mark, drawn (a font's glyph sits differently in every family). */
  function markSvg(color) {
    var one = 'M46 6C20 15 4 36 4 62a23 23 0 1 0 23-23c-2.6 0-5 .4-7.300 1.200C22.500 29 31.500 21 50 15.500z';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 112 90"><path d="' + one + '" fill="' + color + '"/><path transform="translate(58 0)" d="' + one + '" fill="' + color + '"/></svg>';
  }
  function star5(cx, cy, R, rot, inner) {
    var d = '', i, a, r;
    for (i = 0; i < 10; i++) { a = (rot || 0) + i * Math.PI / 5 - Math.PI / 2; r = i % 2 ? R * (inner || 0.46) : R; d += (i ? 'L' : 'M') + pt(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
    return d + 'Z';
  }
  function sparkle(cx, cy, R, q) {
    q = R * (q || 0.16);
    return 'M' + pt(cx, cy - R) + 'Q' + pt(cx + q, cy - q) + ' ' + pt(cx + R, cy) + 'Q' + pt(cx + q, cy + q) + ' ' + pt(cx, cy + R) + 'Q' + pt(cx - q, cy + q) + ' ' + pt(cx - R, cy) + 'Q' + pt(cx - q, cy - q) + ' ' + pt(cx, cy - R) + 'Z';
  }
  function heartPath(cx, cy, s) {
    return 'M' + pt(cx, cy + s * 0.9) + 'C' + pt(cx - s * 1.5, cy - s * 0.1) + ' ' + pt(cx - s * 0.75, cy - s * 1.15) + ' ' + pt(cx, cy - s * 0.35) + 'C' + pt(cx + s * 0.75, cy - s * 1.15) + ' ' + pt(cx + s * 1.5, cy - s * 0.1) + ' ' + pt(cx, cy + s * 0.9) + 'Z';
  }
  function daisy(cx, cy, R, n, petal, centre, rot) {
    var b = '', i, a;
    for (i = 0; i < n; i++) {
      a = (rot || 0) + i * 360 / n;
      b += '<ellipse cx="' + r1(cx) + '" cy="' + r1(cy - R * 0.6) + '" rx="' + r1(R * 0.27) + '" ry="' + r1(R * 0.42) + '" fill="' + petal + '" transform="rotate(' + r1(a) + ' ' + r1(cx) + ' ' + r1(cy) + ')"/>';
    }
    return b + '<circle cx="' + r1(cx) + '" cy="' + r1(cy) + '" r="' + r1(R * 0.3) + '" fill="' + centre + '"/>';
  }
  /* A band between two parallel waves, for the wavy rainbows. */
  function waveBand(x0, x1, y, t, A, L, ph) {
    var d = '', x, st = L / 10, top = [], bot = [];
    for (x = x0; x <= x1 + st; x += st) { top.push(pt(x, y + Math.sin(x / L * 6.283 + ph) * A)); bot.push(pt(x, y + t + Math.sin(x / L * 6.283 + ph) * A)); }
    d = 'M' + top.join('L') + 'L' + bot.reverse().join('L') + 'Z';
    return d;
  }
  /* A scalloped badge (a flower or a cloud): circles round a rounded box, one fill. */
  function scallop(w, h, r, color) {
    var d = '', nx = Math.max(2, Math.round((w - 2 * r) / (r * 1.5))), ny = Math.max(1, Math.round((h - 2 * r) / (r * 1.5))), i;
    function c(x, y) { d += '<circle cx="' + r1(x) + '" cy="' + r1(y) + '" r="' + r1(r) + '" fill="' + color + '"/>'; }
    for (i = 0; i <= nx; i++) { c(r + (w - 2 * r) * i / nx, r); c(r + (w - 2 * r) * i / nx, h - r); }
    for (i = 1; i < ny; i++) { c(r, r + (h - 2 * r) * i / ny); c(w - r, r + (h - 2 * r) * i / ny); }
    return d + '<rect x="' + r1(r) + '" y="' + r1(r) + '" width="' + r1(w - 2 * r) + '" height="' + r1(h - 2 * r) + '" fill="' + color + '"/>';
  }
  /* Dots that shrink away from one corner. */
  function halftone(w, h, color, step, corner) {
    var b = '', x, y, t, rr;
    for (y = step / 2; y < h; y += step) for (x = step / 2 + (Math.round(y / step) % 2 ? step / 2 : 0); x < w; x += step) {
      t = corner === 'tr' ? (x / w + (1 - y / h)) / 2 : corner === 'bl' ? ((1 - x / w) + y / h) / 2 : corner === 'tl' ? ((1 - x / w) + (1 - y / h)) / 2 : (x / w + y / h) / 2;
      rr = step * 0.5 * Math.pow(Math.max(0, t * 1.5 - 0.5), 1.1);
      if (rr > 0.8) b += '<circle cx="' + r1(x) + '" cy="' + r1(y) + '" r="' + r1(rr) + '"/>';
    }
    return svgDoc(w, h, '<g fill="' + color + '">' + b + '</g>');
  }
  /* A hand-drawn line: a path that wobbles. */
  function squiggle(w, h, n, rnd) {
    var d = 'M2 ' + r1(h / 2), i, x;
    for (i = 1; i <= n; i++) { x = w * i / n; d += 'Q' + pt(x - w / n / 2, (i % 2 ? 2 : h - 2) + (rnd() - 0.5) * h * 0.2) + ' ' + pt(x - 2, h / 2 + (rnd() - 0.5) * h * 0.25); }
    return d;
  }
  /* Filters: rough = edges that wander like cut lino or a rubber stamp; grain = paper tooth. Ids carry the seed so two
     drawings on one page never share one. */
  function roughFilter(id, seed, scale, freq) {
    return '<filter id="' + id + '" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="' + (freq || 0.04) + '" numOctaves="2" seed="' + (seed % 997) + '" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="' + (scale || 8) + '" xChannelSelector="R" yChannelSelector="G"/></filter>';
  }
  function grainLayer(env, strength, dark) {
    var W = env.W, H = env.H, a = r1(strength == null ? 0.2 : strength), v = dark ? 1 : 0;
    /* One 270 px tile of noise, repeated: a filter over the whole page cost about ten times as much to draw. */
    var m = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '"><filter id="qg" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="' + (env.seed % 89) + '" stitchTiles="stitch"/>' +
      '<feColorMatrix type="matrix" values="0 0 0 0 ' + v + ' 0 0 0 0 ' + v + ' 0 0 0 0 ' + v + ' 0 0 0 ' + a + ' -' + r1(a * 0.42) + '"/></filter><pattern id="qgp" width="270" height="270" patternUnits="userSpaceOnUse"><rect width="270" height="270" filter="url(#qg)"/></pattern><rect width="' + W + '" height="' + H + '" fill="url(#qgp)"/></svg>';
    return env.svg({ id: 'grain', name: 'Paper grain', markup: m, x: 0, y: 0, w: W, h: H, opacity: 1 });
  }
  function hOf2(ls) { if (!ls.length) return 0; var t = Infinity, b = -Infinity; ls.forEach(function (l) { t = Math.min(t, l.y); b = Math.max(b, l.y + l.h); }); return b - t; }
  /* Stacks blocks (a layer or a list of layers that move together) top to bottom from y = 0. gaps[i] follows block i. */
  function stackUp(blocks, gap) {
    var y = 0, out = [];
    blocks.forEach(function (b) {
      if (!b) return;
      var ls = Array.isArray(b) ? b : [b], g = gap;
      if (!ls.length) return;
      if (ls.gap != null) g = ls.gap;
      var t = Math.min.apply(null, ls.map(function (l) { return l.y; }));
      ls.forEach(function (l) { l.y += y - t; });
      y += hOf2(ls) + g;
      out = out.concat(ls);
    });
    return out;
  }
  function centreX(l, x, w) { l.x = r1(x + (w - l.w) / 2); return l; }
  /* Author and source, the same pieces every crafted look uses. */
  function creditsOf(v, env, o) {
    var out = [], k = env.k;
    if (v.author) out.push(env.text({ id: 'author', name: 'Author', text: o.dash ? byline(v) : v.author, x: o.x, y: 0, w: o.w, font: o.font || 'Inter', weight: o.weight || 700, size: (o.size || 28) * k, min: 16 * k, maxLines: 2, tracking: o.track == null ? 0.14 : o.track, uppercase: o.upper !== false, align: o.align || 'left', color: o.ink, balance: true, background: o.pill || null, shadow: o.shadow || null }));
    if (v.source) out.push(env.text({ id: 'source', name: 'Source', text: v.source, x: o.x, y: 0, w: o.w, font: o.sfont || o.font || 'Inter', italic: !!o.sitalic, weight: o.sweight || 400, size: (o.ssize || 28) * k, min: 16 * k, maxLines: 2, align: o.align || 'left', color: o.muted || o.ink, balance: true, shadow: o.shadow || null }));
    var y = 0;
    out.forEach(function (l) { l.y = y; y += l.h + (o.gap == null ? 10 : o.gap) * k; });
    return out;
  }
  /* The starting size for a quote of n letters (short, medium, long, very long); a story has more height, so short
     quotes start larger there. */
  var TALL = false;
  function sizeFor(n, s) { return (n > 240 ? s[3] : n > 150 ? s[2] : n > 80 ? s[1] : s[0]) * (TALL && n <= 120 ? 1.12 : 1); }

  /* ---------- The five first looks, redrawn (ids unchanged) ---------- */
  function classic(v, env) {
    var W = env.W, H = env.H, C = env.color, k = env.k, rnd = env.random;
    var q = stripQuotes(v.quote), n = q.length;
    var top = env.tall ? 230 : 84, bottom = env.tall ? 300 : 84, M = 88;
    var page, L = [], style = env.style;
    TALL = env.tall;

    if (style === 'editorial') {
      var paper = '#F4EEE2', ink = '#1D1917', acc = v.accent || '#B4472A', accT = C.ensure(acc, paper, 3.2);
      page = env.page(paper);
      L.push(grainLayer(env, 0.16));
      L.push(env.rect({ id: 'frame', name: 'Frame', x: 40, y: env.tall ? 150 : 40, w: W - 80, h: H - (env.tall ? 350 : 80), fill: { type: 'none' }, stroke: { width: 2, color: C.rgba(ink, 0.22) } }));
      var ta = { x: M + 12, y: top + 12, w: W - 2 * M - 24, h: H - top - bottom - 24 };
      var head = [];
      if (v.photo) {
        var ph = Math.round(ta.h * (env.tall ? 0.42 : env.square ? 0.36 : 0.42) * (n > 200 ? 0.72 : 1)), pw = ta.w - 26;
        head.push(env.rect({ id: 'block', name: 'Colour block', x: ta.x + 26, y: 26, w: pw, h: ph, fill: acc }));
        head.push(env.photo({ id: 'photo', name: 'Photo', src: v.photo, x: ta.x, y: 0, w: pw, h: ph, label: 'Add a photo' }));
        head.push(env.ellipse({ id: 'badge', name: 'Badge', x: ta.x + 34, y: ph - 62, w: 124, h: 124, fill: paper }));
        head.push(env.svg({ id: 'mark', name: 'Quote mark', markup: markSvg(accT), x: ta.x + 34 + 31, y: ph - 62 + 38, w: 62, h: 50 }));
      } else {
        head.push(env.svg({ id: 'mark', name: 'Quote mark', markup: markSvg(accT), x: ta.x, y: 0, w: 150, h: 120 }));
      }
      var cr = creditsOf(v, env, { x: ta.x, w: ta.w, ink: ink, muted: '#5E5248', font: 'Jost', weight: 600, size: 27, track: 0.22, sfont: 'Playfair Display', sitalic: true, ssize: 31, gap: 8 });
      var rule = env.svg({ id: 'ornament', name: 'Ornament', markup: ornament('diamond', 260, 22, accT), x: ta.x, y: 0, w: 260, h: 22 });
      var used = hOf2(head) + hOf2(cr) + 22 + 44 * 3 + (v.photo ? 40 : 0);
      var body = env.text({ id: 'quote', name: 'Quote', text: q, x: ta.x, y: 0, w: ta.w, h: Math.max(120, ta.h - used), font: 'Playfair Display', italic: true, weight: 500, size: v.photo ? sizeFor(n, [98, 78, 62, 50]) : sizeFor(n, [124, 96, 74, 58]), min: 26, lineHeight: 1.18, balance: n < 120, color: ink });
      head.gap = v.photo ? 84 : 44;
      var blk = stackUp([head, body, rule, cr], 44);
      env.place(blk, ta, 'middle');
      L = L.concat(blk);
      L.push(env.svg({ id: 'sparkle', name: 'Sparkle', markup: svgDoc(60, 60, '<path d="' + sparkle(30, 30, 28) + '" fill="' + accT + '"/>'), x: W - M - 60, y: H - bottom - 62 + (env.tall ? 0 : 10), w: 48, h: 48 }));
    } else if (style === 'bold') {
      var bg = v.accent || '#FFD43B', ink2 = C.readable(bg, ['#141414', '#FFFFFF']), dark = ink2 !== '#FFFFFF';
      page = env.page(bg);
      L.push(env.svg({ id: 'halftone', name: 'Halftone dots', markup: halftone(560, 560, C.rgba(ink2, dark ? 0.2 : 0.26), 34, v.photo ? 'tr' : 'br'), x: W - 560, y: v.photo ? (env.tall ? 120 : 0) : H - 560 - (env.tall ? 180 : 0), w: 560, h: 560 }));
      var tA = { x: M, y: top + 10, w: W - 2 * M, h: H - top - bottom - 20 }, foot = [];
      if (v.photo) {
        var bw = W - 2 * M - 30, bh = Math.round(H * (env.tall ? 0.3 : env.square ? 0.27 : 0.34) * (n > 200 ? 0.78 : 1));
        foot.push(env.rect({ id: 'print', name: 'Photo frame', x: M + 10, y: 0, w: bw + 20, h: bh + 20, radius: 34, fill: ink2, rotation: -2, shadow: { color: C.rgba(ink2, 1), blur: 0, x: 16, y: 16 } }));
        foot.push(env.photo({ id: 'photo', name: 'Photo', src: v.photo, x: M + 20, y: 10, w: bw, h: bh, radius: 26, rotation: -2, label: 'Add a photo' }));
        foot.push(env.shape('burst', { id: 'burst', name: 'Sticker', x: M + bw - 130, y: -66, w: 180, h: 180, fill: ink2, rotation: 12, params: { points: 14, innerRatio: 0.8 } }));
        foot.push(env.svg({ id: 'mark', name: 'Quote mark', markup: markSvg(bg), x: M + bw - 130 + 52, y: -66 + 58, w: 78, h: 63, rotation: 12 }));
      }
      var bar = env.rect({ id: 'bar', name: 'Bar', x: M, y: 0, w: 132, h: 20, fill: ink2 });
      var cr2 = creditsOf(v, env, { x: M, w: tA.w, ink: bg, muted: ink2, font: 'Space Grotesk', weight: 700, size: 30, track: 0.06, sfont: 'Space Grotesk', sweight: 500, ssize: 29, gap: 20, pill: { color: ink2, radius: 999, padding: 24, padY: 8, shape: 'line' } });
      if (cr2.length && v.author) { cr2[0].x += 24; cr2.forEach(function (l, i) { if (i) l.y += 10; }); }
      var used2 = hOf2(foot) + hOf2(cr2) + 20 + 46 + 44 + (foot.length ? 110 : 0);
      var big = env.text({ id: 'quote', name: 'Quote', text: q, x: M, y: 0, w: tA.w, h: Math.max(120, tA.h - used2), font: 'Archivo Black', weight: 400, size: v.photo ? sizeFor(n, [124, 96, 70, 54]) : sizeFor(n, [150, 116, 84, 62]), min: 26, lineHeight: 1.04, tracking: -0.012, color: ink2 });
      cr2.gap = 96;
      var blk2 = stackUp([bar, big, cr2, foot], 46);
      env.place(blk2, tA, foot.length ? 'bottom' : 'middle');
      if (foot.length) { var dy = Math.max(0, (blk2[0].y - tA.y) * 0.42); blk2.forEach(function (l) { if (foot.indexOf(l) < 0) l.y -= dy; }); }
      L = L.concat(blk2);
    } else if (style === 'handwritten') {
      var cream = '#FBF6EA', pen = v.accent ? C.ensure(v.accent, cream, 5) : '#22307A';
      page = env.page(cream);
      var rules = '', yy;
      for (yy = (env.tall ? 200 : 110); yy < H - 40; yy += 66) rules += '<path d="M0 ' + yy + 'H' + W + '" stroke="#DDD3C0" stroke-width="2.200"/>';
      rules += '<path d="M118 0V' + H + '" stroke="#E8A29A" stroke-width="3"/>';
      [0.16, 0.5, 0.84].forEach(function (f) { rules += '<circle cx="56" cy="' + r1(H * f) + '" r="19" fill="#E4DAC6"/><circle cx="56" cy="' + r1(H * f + 3) + '" r="19" fill="#D5C9B2" opacity=".5"/>'; });
      L.push(env.svg({ id: 'paper', name: 'Ruled lines', markup: svgDoc(W, H, rules), x: 0, y: 0, w: W, h: H }));
      L.push(grainLayer(env, 0.14));
      var hA = { x: 170, y: top, w: W - 170 - 80, h: H - top - bottom }, snap = [];
      if (v.photo) {
        var pw2 = Math.round(W * (env.tall ? 0.56 : env.square ? 0.33 : 0.47) * (n > 200 ? (env.square ? 0.52 : 0.72) : 1)), ph2 = Math.round(pw2 * 1.04), fx = hA.x + (hA.w - pw2) / 2;
        snap.push(env.rect({ id: 'print', name: 'Print', x: fx - 22, y: 0, w: pw2 + 44, h: ph2 + 104, fill: '#FFFFFF', rotation: -3, shadow: { color: 'rgba(40,30,20,.22)', blur: 34, x: 0, y: 14 } }));
        snap.push(env.photo({ id: 'photo', name: 'Photo', src: v.photo, x: fx, y: 22, w: pw2, h: ph2, rotation: -3, label: 'Add a photo' }));
        snap.push(env.svg({ id: 'tape', name: 'Tape', markup: svgDoc(210, 56, '<path d="M4 6l8 6-8 6 8 6-8 6 8 6-8 6 6 8H206l-8-6 8-6-8-6 8-6-8-6 8-6-6-8z" fill="#F0B9A4" opacity=".86"/><path d="M30 0V56M70 0V56M110 0V56M150 0V56M190 0V56" stroke="#fff" stroke-width="5" opacity=".35"/>'), x: fx + pw2 / 2 - 105, y: -30, w: 210, h: 56, rotation: 5 }));
      } else {
        snap.push(env.svg({ id: 'doodle-star', name: 'Doodle star', markup: svgDoc(120, 120, '<path d="' + star5(60, 62, 50, 0.2, 0.5) + '" fill="none" stroke="' + pen + '" stroke-width="5" stroke-linejoin="round"/>'), x: hA.x + hA.w / 2 - 60, y: 0, w: 120, h: 120, rotation: -8 }));
      }
      var cr3 = creditsOf(v, env, { x: hA.x, w: hA.w, align: 'center', ink: pen, muted: C.mix(pen, cream, 0.3), font: 'Caveat', weight: 700, size: 50, upper: false, track: 0, dash: true, sfont: 'Caveat', ssize: 40, gap: 0 });
      var used3 = hOf2(snap) + hOf2(cr3) + 30 + 40 * 3 + 30;
      var hand = env.text({ id: 'quote', name: 'Quote', text: q, x: hA.x, y: 0, w: hA.w, h: Math.max(120, hA.h - used3), font: 'Caveat', weight: 700, size: v.photo ? sizeFor(n, [112, 92, 74, 58]) : sizeFor(n, [150, 118, 90, 66]), min: 30, lineHeight: 1.06, align: 'center', balance: true, color: pen });
      var sq = env.svg({ id: 'underline', name: 'Doodle underline', markup: svgDoc(300, 30, '<path d="' + squiggle(300, 30, 7, rnd) + '" fill="none" stroke="#E0785F" stroke-width="5" stroke-linecap="round"/>'), x: hA.x + hA.w / 2 - 150, y: 0, w: 300, h: 30 });
      snap.gap = 56;
      var blk3 = stackUp([snap, hand, sq, cr3], 30);
      env.place(blk3, hA, 'middle');
      L = L.concat(blk3);
      L.push(env.svg({ id: 'doodle-heart', name: 'Doodle heart', markup: svgDoc(90, 90, '<path d="' + heartPath(45, 46, 30) + '" fill="none" stroke="#E0785F" stroke-width="5" stroke-linejoin="round"/>'), x: W - 170, y: H - bottom - 60, w: 80, h: 80, rotation: 14 }));
    } else if (style === 'minimal') {
      var white = '#FAFAF7', black = '#121212', acc4 = v.accent || '#2F6BFF', accT4 = C.ensure(acc4, white, 3);
      page = env.page(white);
      L.push(env.ellipse({ id: 'orb', name: 'Soft glow', x: W * 0.34, y: -W * 0.42 + (env.tall ? 120 : 0), w: W * 1.1, h: W * 1.1, fill: { type: 'radial', colors: [C.rgba(acc4, 0.34), C.rgba(acc4, 0.1), C.rgba(acc4, 0)] } }));
      L.push(env.ellipse({ id: 'dot', name: 'Dot', x: M, y: top + 6, w: 30, h: 30, fill: accT4 }));
      L.push(env.line({ id: 'rule-top', name: 'Rule', x: M + 48, y: top + 20, w: 150, width: 2, color: C.rgba(black, 0.28) }));
      var mA = { x: M, y: top + 90, w: W - 2 * M, h: H - top - bottom - 90 };
      if (v.photo) {
        var sq4 = Math.round(W * (env.square ? 0.32 : 0.42) * (n > 200 ? 0.8 : 1)), sh4 = Math.round(sq4 * (env.square ? 1.1 : 1.24));
        L.push(env.rect({ id: 'outline', name: 'Outline', x: W - M - sq4 - 20, y: top + 20, w: sq4, h: sh4, radius: 30, fill: { type: 'none' }, stroke: { width: 2.5, color: accT4 } }));
        L.push(env.photo({ id: 'photo', name: 'Photo', src: v.photo, x: W - M - sq4, y: top, w: sq4, h: sh4, radius: 30, label: 'Add a photo' }));
        mA = { x: M, y: top + sh4 + 60, w: W - 2 * M, h: H - bottom - (top + sh4 + 60) };
      }
      var cr4 = creditsOf(v, env, { x: M, w: mA.w, ink: black, muted: '#5C5C5C', font: 'Inter Tight', weight: 700, size: 30, upper: false, track: 0, sfont: 'Inter Tight', ssize: 28, gap: 6 });
      var rule4 = env.line({ id: 'rule', name: 'Rule', x: M, y: 0, w: mA.w, width: 2, color: C.rgba(black, 0.16) });
      var mq = env.text({ id: 'quote', name: 'Quote', text: q, x: M, y: 0, w: mA.w, h: Math.max(120, mA.h - hOf2(cr4) - 2 - 44 * 2), font: 'Inter Tight', weight: 500, size: sizeFor(n, [108, 84, 62, 48]), min: 26, lineHeight: 1.12, tracking: -0.028, color: black });
      var blk4 = stackUp([mq, cr4.length ? rule4 : null, cr4], 40);
      env.place(blk4, mA, 'bottom');
      L = L.concat(blk4);
    } else {
      /* Over a photo: the whole photo, a shade that is darkest where the words sit, a fine frame. */
      page = env.page('#2A2433');
      L.push(env.photo({ id: 'photo', name: 'Photo', src: v.photo, x: 0, y: 0, w: W, h: H, label: 'Add a photo' }));
      L.push(env.rect({ id: 'scrim', name: 'Shade', x: 0, y: 0, w: W, h: H, fill: { type: 'linear', angle: 90, colors: ['rgba(12,10,18,0.34)', 'rgba(12,10,18,0.5)', 'rgba(12,10,18,0.88)'] } }));
      L.push(env.rect({ id: 'frame', name: 'Frame', x: 44, y: env.tall ? 150 : 44, w: W - 88, h: H - (env.tall ? 350 : 88), fill: { type: 'none' }, stroke: { width: 2, color: 'rgba(255,255,255,0.6)' } }));
      var pA = { x: M + 20, y: top + 40, w: W - 2 * M - 40, h: H - top - bottom - 80 };
      var badge = [env.ellipse({ id: 'ring', name: 'Ring', x: W / 2 - 54, y: 0, w: 108, h: 108, fill: { type: 'none' }, stroke: { width: 2.5, color: 'rgba(255,255,255,0.85)' } }),
        env.svg({ id: 'mark', name: 'Quote mark', markup: markSvg(v.accent ? C.ensure(v.accent, '#2A2433', 4) : '#FFFFFF'), x: W / 2 - 27, y: 32, w: 54, h: 44 })];
      var sh = { color: 'rgba(0,0,0,0.4)', blur: 26, x: 0, y: 4 };
      var cr5 = creditsOf(v, env, { x: pA.x, w: pA.w, align: 'center', ink: '#FFFFFF', muted: '#EDE8F2', font: 'Jost', weight: 600, size: 28, track: 0.24, sfont: 'Playfair Display', sitalic: true, ssize: 31, gap: 8, shadow: sh });
      var orn5 = env.svg({ id: 'ornament', name: 'Ornament', markup: ornament('diamond', 240, 22, 'rgba(255,255,255,0.9)'), x: W / 2 - 120, y: 0, w: 240, h: 22 });
      var pq = env.text({ id: 'quote', name: 'Quote', text: q, x: pA.x, y: 0, w: pA.w, h: Math.max(120, pA.h - hOf2(cr5) - 108 - 22 - 40 * 3), font: 'DM Serif Display', weight: 400, size: sizeFor(n, [104, 84, 66, 52]), min: 28, lineHeight: 1.14, align: 'center', balance: true, color: '#FFFFFF', shadow: sh });
      var blk5 = stackUp([badge, pq, orn5, cr5], 40);
      env.place(blk5, pA, 'bottom');
      L = L.concat(blk5);
    }
    page.layers = L;
    return { name: 'Quote — ' + (v.author || q.slice(0, 40)), pages: [page] };
  }

  /* ---------- The crafted set (group 'featured'): looks built from torn paper, cut letters, wavy bands, stickers,
     lino cuts, overprints, glass and glow. Each is a function that fills the page; words stay text layers. */

  function crafted(v, env) {
    var W = env.W, H = env.H, C = env.color, k = env.k, rnd = env.random, id = env.style;
    var q = stripQuotes(v.quote), n = q.length;
    var top = env.tall ? 230 : 70, bottom = env.tall ? 300 : 70;
    var page, L = [];
    TALL = env.tall;
    function rr(a, b) { return a + (b - a) * rnd(); }
    function pick(list) { return list[Math.floor(rnd() * list.length) % list.length]; }
    function lineW(text, font, weight, size, italic, track) { return env.fit({ text: text, font: font, weight: weight, italic: italic, size: size, min: size, w: 20000, lineHeight: 1, tracking: track || 0 }).textWidth; }
    /* The largest size at which the words, set one line a strip, fit the box. Returns { size, lines }. */
    function linesFor(font, weight, sizes, boxW, boxH, pitch, padK, upper) {
      var best = null;
      for (var i = 0; i < sizes.length; i++) {
        var S = sizes[i], f = env.fit({ text: q, font: font, weight: weight, size: S, min: S, w: boxW - S * padK, lineHeight: 1, uppercase: upper });
        var ls = f.lines.filter(function (x) { return x && x.trim(); });
        var wide = ls.some(function (x) { return lineW(x, font, weight, S) > boxW - S * padK + 2; });
        best = { size: S, lines: ls };
        if (!wide && ls.length * S * pitch <= boxH) break;
      }
      return best;
    }
    var SIZES = [176, 156, 138, 122, 108, 96, 86, 76, 68, 60, 53, 47, 42, 37, 33, 29, 26];

    if (id === 'strips') {
      var bg = v.accent ? C.shade(v.accent, 0.12) : '#2443B8', dark = C.isDark(bg);
      var paper = '#F4E8C8', ink = '#121212', sunC = '#F0BD2C', lite = C.mix(bg, '#FFFFFF', dark ? 0.5 : 0.7);
      page = env.page(bg);
      var art = '<g filter="url(#qr' + (env.seed % 97) + ')">', i, cx, cy, j;
      var spots = [[0.1, 0.12], [0.92, 0.2], [0.5, 0.02], [0.04, 0.62], [0.96, 0.66], [0.22, 0.97], [0.8, 0.96], [0.55, 0.5]];
      spots.forEach(function (s) {
        cx = W * (s[0] + rr(-0.05, 0.05)); cy = H * (s[1] + rr(-0.04, 0.04));
        var rings = 4 + Math.floor(rnd() * 3), gap = rr(30, 42);
        for (j = 1; j <= rings; j++) art += '<circle cx="' + r1(cx) + '" cy="' + r1(cy) + '" r="' + r1(j * gap) + '" fill="none" stroke="' + lite + '" stroke-width="' + r1(rr(9, 14)) + '" opacity="' + r1(rr(0.32, 0.5)) + '"/>';
      });
      art += '</g>';
      L.push(env.svg({ id: 'pattern', name: 'Block-print rings', markup: svgDoc(W, H, roughFilter('qr' + (env.seed % 97), env.seed, 9, 0.05) + art), x: 0, y: 0, w: W, h: H }));
      var stars = '';
      [[0.12, 0.05, 62, sunC], [0.9, 0.13, 40, paper], [0.07, 0.42, 46, paper], [0.93, 0.6, 54, sunC], [0.3, 0.965, 40, paper], [0.06, 0.88, 34, sunC]].forEach(function (s) {
        stars += '<path d="' + star5(W * s[0], (env.tall ? 0.08 * H : 0) + (H - (env.tall ? 0.2 * H : 0)) * s[1], s[2], rr(-0.5, 0.5), rr(0.42, 0.52)) + '" style="fill:' + s[3] + '"/>';
      });
      L.push(env.svg({ id: 'stars', name: 'Stars', markup: svgDoc(W, H, roughFilter('qs' + (env.seed % 89), env.seed + 7, 5, 0.09) + '<g filter="url(#qs' + (env.seed % 89) + ')">' + stars + '</g>'), x: 0, y: 0, w: W, h: H }));
      var AX = 70, AW = W - 140, AY = top + 20, AH = H - top - bottom - 40, blocks = [];
      var hasCr = v.author || v.source, crH = (v.author ? 96 : 0) + (v.source ? 50 : 0) + (hasCr ? 30 : 0), phH = 0, snap = [];
      if (v.photo) {
        var pw = Math.round(AW * (env.square ? 0.42 : 0.56)), ph = Math.round(pw * (env.tall ? 0.9 : 0.68)); phH = ph + 60;
        snap.push(env.svg({ id: 'photo-paper', name: 'Paper under the photo', markup: paperSvg(pw + 44, ph + 44, paper, rnd, 6, 18), color: paper, x: AX + (AW - pw) / 2 - 22, y: 0, w: pw + 44, h: ph + 44, rotation: 2.5, shadow: { color: 'rgba(0,0,0,.3)', blur: 14, x: 0, y: 8 } }));
        snap.push(env.photo({ id: 'photo', name: 'Photo', src: v.photo, x: AX + (AW - pw) / 2, y: 22, w: pw, h: ph, rotation: 2.5, maskPath: tornPath(pw, ph, rnd, 5, 16), label: 'Add a photo' }));
      }
      var fit = linesFor('Lilita One', 400, SIZES, AW, AH - crH - phH, 1.2, 0.95), S = fit.size, strips = [], y = 0;
      L.push(env.svg({ id: 'sun', name: 'Yellow paper', markup: svgDoc(300, 340, '<path d="' + tornPath(300, 340, rnd, 12, 26) + '" fill="' + sunC + '"/>'), color: sunC, x: AX - 30, y: AY + AH * 0.42, w: 300, h: 340, rotation: -8 }));
      fit.lines.forEach(function (ln, li) {
        var tw = lineW(ln, 'Lilita One', 400, S), sw = tw + S * 0.95, sh = S * 1.34, room = AW - sw;
        var x = AX + room / 2 + (rnd() - 0.5) * Math.min(room, S * 1.3), rot = (rnd() - 0.5) * (fit.lines.length > 7 ? 2.4 : 4.6);
        strips.push(env.svg({ id: 'strip', name: 'Paper strip', markup: paperSvg(sw, sh, paper, rnd, Math.max(4, S * 0.05), Math.max(12, S * 0.16)), color: paper, x: x, y: y, w: sw, h: sh, rotation: rot, shadow: { color: 'rgba(0,0,0,.3)', blur: 12, x: 0, y: 7 } }));
        strips.push(env.text({ id: 'quote', name: li ? 'Quote line ' + (li + 1) : 'Quote', text: ln, x: x + (sw - tw * 1.02 - 4) / 2, y: y + (sh - S) / 2 - S * 0.02, w: tw * 1.04 + 6, font: 'Lilita One', weight: 400, size: S, min: S, lineHeight: 1, maxLines: 1, color: ink, rotation: rot }));
        y += S * 1.2;
      });
      var tag = [];
      if (v.author) {
        var at = byline(v), as = 44, aw = Math.min(AW * 0.86, lineW(at, 'Lilita One', 400, as) + 60);
        var al = env.text({ id: 'author', name: 'Author', text: at, x: 0, y: 14, w: aw - 50, font: 'Lilita One', weight: 400, size: as, min: 22, maxLines: 2, lineHeight: 1.05, color: ink, align: 'center', rotation: -2 });
        var ah = al.h + 30, ax = AX + AW - aw - 6;
        al.x = ax + (aw - al.w) / 2;
        tag.push(env.svg({ id: 'tag', name: 'Paper tag', markup: paperSvg(aw, ah, paper, rnd, 4, 14), color: paper, x: ax, y: 0, w: aw, h: ah, rotation: -2, shadow: { color: 'rgba(0,0,0,.3)', blur: 10, x: 0, y: 6 } }));
        tag.push(al);
      }
      if (v.source) tag.push(env.text({ id: 'source', name: 'Source', text: v.source, x: AX, y: tag.length ? hOf2(tag) + 14 : 0, w: AW - 10, font: 'Nunito', weight: 800, size: 30, min: 18, maxLines: 2, align: 'right', color: C.readable(bg, ['#FFF6DC', '#121212']) }));
      snap.gap = 34; strips.gap = 34;
      var all = stackUp([snap, strips, tag], 30);
      env.place(all, { x: AX, y: AY, w: AW, h: AH }, 'middle');
      L = L.concat(all);
      L.push(grainLayer(env, 0.22));
    } else if (id === 'ransom') {
      var paperC = '#EEE8DC';
      page = env.page(paperC);
      if (v.photo) L.push(env.photo({ id: 'photo', name: 'Paper or photo', src: v.photo, x: 0, y: 0, w: W, h: H, label: 'Add a photo' }));
      else L.push(grainLayer(env, 0.3));
      var TILES = ['#F28BB3', '#F7C948', '#F3E2BE', '#3B82C4', '#A9C356', '#F6B4CC', '#7E57C2', '#E24A3B', '#9CC9E8', '#F08A3C', '#FFFFFF', '#1E3A8A'];
      if (v.accent) TILES[0] = v.accent;
      var INKS = ['#FFFFFF', '#161616', '#1E3A8A', '#B5241B', '#47277A', '#F7C948'];
      var FACES = [['Abril Fatface', 400], ['Alfa Slab One', 400], ['Anton', 400], ['Lilita One', 400], ['Playfair Display', 900, true], ['Courier Prime', 700], ['DM Serif Display', 400]];
      var words = q.split(/\s+/).filter(Boolean), letters = q.replace(/\s+/g, '').length;
      var mode = LATIN.test(q) && letters <= 36 ? 'letter' : words.length <= 38 ? 'word' : 'line';
      var RX = 64, RW = W - 128, RY = top + 30, crR = (v.author ? 90 : 0) + (v.source ? 50 : 0) + (v.author || v.source ? 40 : 0), RH = H - top - bottom - 60 - crR;
      var lastT = -1, lastF = -1, tiles = [], blockH = 0;
      function tileFor(text, x, y, w, h, S, rot) {
        var ti, fi;
        do { ti = Math.floor(rnd() * TILES.length); } while (ti === lastT);
        do { fi = Math.floor(rnd() * FACES.length); } while (fi === lastF);
        lastT = ti; lastF = fi;
        var fill = TILES[ti], face = FACES[fi], inks = INKS.filter(function (c) { return C.contrast(c, fill) >= 4.5; });
        var col = inks.length ? pick(inks) : C.readable(fill, ['#161616', '#FFFFFF']);
        tiles.push(env.rect({ id: 'tile', name: 'Paper tile', x: x, y: y, w: w, h: h, fill: fill, rotation: rot, shadow: { color: 'rgba(40,30,20,.24)', blur: 8, x: 0, y: 4 } }));
        var fs = S, tw = lineW(text, face[0], face[1], fs, face[2]);
        if (tw > w - S * 0.16) { fs = fs * (w - S * 0.16) / tw; tw = w - S * 0.16; }
        tiles.push(env.text({ id: 'quote', name: tiles.length > 1 ? 'Quote piece' : 'Quote', text: text, x: x + (w - tw * 1.04 - 4) / 2, y: y + (h - fs * 1.02) / 2, w: tw * 1.06 + 6, font: face[0], weight: face[1], italic: !!face[2], size: fs, min: fs, lineHeight: 1, maxLines: 1, color: col, rotation: rot }));
      }
      if (mode === 'line') {
        var fl = linesFor('Alfa Slab One', 400, SIZES.slice(6), RW, RH, 1.3, 0.8), S3 = fl.size, y3 = 0;
        fl.lines.forEach(function (ln) {
          var tw = lineW(ln, 'Alfa Slab One', 400, S3), w3 = Math.min(RW, tw + S3 * 0.8);
          tileFor(ln, RX + (RW - w3) / 2 + (rnd() - 0.5) * Math.min(RW - w3, S3), y3, w3, S3 * 1.22, S3 * 0.92, (rnd() - 0.5) * 3);
          y3 += S3 * 1.3;
        });
        blockH = y3;
      } else {
        var S2, rows, tries = [210, 186, 166, 148, 132, 118, 104, 92, 82, 73, 65, 58, 52, 46, 41, 36, 32, 28], t2;
        for (t2 = 0; t2 < tries.length; t2++) {
          S2 = tries[t2]; rows = [[]];
          var gapW = mode === 'letter' ? S2 * 0.5 : S2 * 0.24, rowW = 0, okW = true;
          words.forEach(function (wd) {
            var ww = mode === 'letter' ? Array.from(wd).length * S2 * 0.84 + (Array.from(wd).length - 1) * S2 * 0.06 : lineW(wd, 'Alfa Slab One', 400, S2 * 0.8) + S2 * 0.44;
            if (ww > RW) okW = false;
            if (rows[rows.length - 1].length && rowW + gapW + ww > RW) { rows.push([]); rowW = 0; }
            rows[rows.length - 1].push({ t: wd, w: ww });
            rowW += (rows[rows.length - 1].length > 1 ? gapW : 0) + ww;
          });
          if (okW && rows.length * S2 * (mode === 'letter' ? 1.3 : 1.22) <= RH) break;
        }
        var pitch = S2 * (mode === 'letter' ? 1.3 : 1.22), gp = mode === 'letter' ? S2 * 0.5 : S2 * 0.24;
        rows.forEach(function (row, ri) {
          var tot = row.reduce(function (a, u) { return a + u.w; }, 0) + gp * (row.length - 1), x = RX + (RW - tot) / 2;
          row.forEach(function (u) {
            if (mode === 'letter') {
              Array.from(u.t).forEach(function (ch) {
                tileFor(ch, x, ri * pitch + rr(-0.05, 0.05) * S2, S2 * 0.84, S2 * rr(1.02, 1.12), S2 * 0.86, (rnd() - 0.5) * 11);
                x += S2 * 0.9;
              });
              x += gp - S2 * 0.06;
            } else {
              tileFor(u.t, x, ri * pitch + rr(-0.04, 0.04) * S2, u.w, S2 * 1.06, S2 * 0.8, (rnd() - 0.5) * 6);
              x += u.w + gp;
            }
          });
        });
        blockH = rows.length * pitch;
      }
      var crn = creditsOf(v, env, { x: RX + 40, w: RW - 80, align: 'center', ink: '#161616', muted: '#3A342C', font: 'Courier Prime', weight: 700, size: 34, upper: false, track: 0, dash: true, sfont: 'Courier Prime', sitalic: true, ssize: 30, gap: 22, pill: { color: '#FFFFFF', radius: 4, padding: 18, padY: 8, shape: 'line', tilt: -1.5 } });
      if (v.source && v.photo) crn[crn.length - 1].background = { color: 'rgba(255,255,255,.86)', radius: 4, padding: 14, padY: 6, shape: 'line' };
      tiles.gap = 50;
      var allR = stackUp([tiles, crn], 40), boxR = { x: RX, y: RY, w: RW, h: H - top - bottom - 60 };
      env.place(allR, boxR, 'middle');
      var t0 = Math.min.apply(null, allR.map(function (l) { return l.y; })), b0 = t0 + blockH;
      /* Crayon doodles in the margins, behind the letters. */
      var dd = '', ds = [['#7E57C2', 'star', 0.1, -0.5], ['#2F6FD0', 'heart', 0.9, -0.2], ['#F08A3C', 'flower', 0.07, 0.42], ['#F2609B', 'star', 0.93, 0.58], ['#2F6FD0', 'loops', 0.14, 0.9], ['#A99BE0', 'heart', 0.86, 1.12], ['#F08A3C', 'scribble', 0.5, 1.3]];
      ds.forEach(function (d0) {
        var x = W * d0[2], yy = Math.max(top + 40, Math.min(H - bottom - 40, t0 + (b0 - t0) * d0[3] + (d0[3] < 0 ? -30 : d0[3] > 1 ? 30 : 0))), sw = 'fill="none" stroke="' + d0[0] + '" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"';
        if (d0[1] === 'star') dd += '<path d="' + star5(x, yy, 34, rr(-0.4, 0.4), 0.5) + '" ' + sw + '/>';
        else if (d0[1] === 'heart') dd += '<path d="' + heartPath(x, yy, 26) + '" style="fill:' + d0[0] + '" opacity=".9"/>';
        else if (d0[1] === 'flower') dd += daisy(x, yy, 40, 6, d0[0], '#F7C948', 12);
        else if (d0[1] === 'loops') dd += '<path d="M' + pt(x - 40, yy) + 'c10-30 30-30 26 0s20 30 28 0 22-28 24 2" ' + sw + '/>';
        else dd += '<path d="M' + pt(x - 110, yy) + 'q110-26 220-6M' + pt(x - 80, yy + 22) + 'q90-20 170-8" ' + sw + '/>';
      });
      L.push(env.svg({ id: 'doodles', name: 'Crayon doodles', markup: svgDoc(W, H, roughFilter('qd' + (env.seed % 83), env.seed, 3, 0.4) + '<g filter="url(#qd' + (env.seed % 83) + ')">' + dd + '</g>'), x: 0, y: 0, w: W, h: H }));
      L = L.concat(allR);
    } else if (id === 'groovy') {
      var cream = '#FBEBCB', o1 = v.accent || '#E8622C', bands = [o1, '#F2A922', '#F29CB0', '#3A9E8F', '#F6C453', C.shade(o1, 0.18), '#F7B6A0'];
      var rust = C.ensure(C.shade(o1, 0.22), cream, 4.6), brown = '#4E2A17';
      page = env.page(bands[1]);
      var bd = '', by, bi = 0, T = 96;
      for (by = -H * 0.5; by < H * 1.5; by += T) { bd += '<path d="' + waveBand(-W, 2 * W, by, T + 1.5, 70, 640, 0.8) + '" style="fill:' + bands[bi % bands.length] + '"/>'; bi++; }
      L.push(env.svg({ id: 'waves', name: 'Wavy bands', markup: svgDoc(W, H, '<g transform="rotate(-24 ' + W / 2 + ' ' + H / 2 + ')">' + bd + '</g>'), x: 0, y: 0, w: W, h: H }));
      var BX = 64, BW = W - 128, R = env.square ? 96 : 110, inX = BX + R * 0.8, inW = BW - R * 1.6, maxH = H - top - bottom - 40;
      var topper = [];
      if (v.photo) {
        var ps = env.square ? 170 : 220;
        topper.push(env.ellipse({ id: 'photo-ring', name: 'Photo ring', x: W / 2 - ps / 2 - 12, y: 0, w: ps + 24, h: ps + 24, fill: bands[1] }));
        topper.push(env.photo({ id: 'photo', name: 'Photo', src: v.photo, x: W / 2 - ps / 2, y: 12, w: ps, h: ps, mask: 'ellipse', label: 'Add a photo' }));
      } else if (n < 200) {
        var sun = '<path d="M60 150a90 90 0 0 1 180 0z" style="fill:' + bands[1] + '"/>', a;
        for (a = -75; a <= 75; a += 25) sun += '<path d="M150 46V8" stroke="' + bands[1] + '" stroke-width="13" stroke-linecap="round" transform="rotate(' + a + ' 150 150)"/>';
        topper.push(env.svg({ id: 'sun', name: 'Sun', markup: svgDoc(300, 156, sun), x: W / 2 - 130, y: 0, w: 260, h: 135 }));
      }
      var crg = creditsOf(v, env, { x: inX, w: inW, align: 'center', ink: brown, muted: C.ensure('#7A4A2C', cream, 4.6), font: 'DM Sans', weight: 800, size: 28, track: 0.16, sfont: 'DM Sans', sweight: 500, ssize: 27, gap: 8 });
      var heart = env.svg({ id: 'heart', name: 'Heart', markup: svgDoc(80, 76, '<path d="' + heartPath(40, 38, 26) + '" fill="none" stroke="' + rust + '" stroke-width="6" stroke-linejoin="round"/>'), x: W / 2 - 34, y: 0, w: 68, h: 64 });
      var padY = R * 0.95, usedG = hOf2(topper) + hOf2(crg) + 64 + 30 * 3 + padY * 2;
      var gq = env.text({ id: 'quote', name: 'Quote', text: q, x: inX, y: 0, w: inW, h: Math.max(120, maxH - usedG), font: 'Shrikhand', weight: 400, size: sizeFor(n, [128, 98, 72, 54]), min: 26, lineHeight: 1.1, align: 'center', balance: true, color: rust });
      var inner = stackUp([topper, gq, crg, heart], 30), ih = hOf2(inner), bh = Math.min(maxH, ih + padY * 2), byy = top + 20 + (maxH - bh) / 2;
      L.push(env.svg({ id: 'badge', name: 'Paper badge', markup: svgDoc(BW, bh, scallop(BW, bh, R, cream)), color: cream, x: BX, y: byy, w: BW, h: bh, shadow: { color: 'rgba(90,40,10,.25)', blur: 0, x: 10, y: 12 } }));
      env.place(inner, { x: inX, y: byy + padY, w: inW, h: bh - padY * 2 }, 'middle');
      L = L.concat(inner);
      var fl = daisy(120, 120, 104, 8, cream, bands[1], 0), sp = '';
      L.push(env.svg({ id: 'daisy', name: 'Daisy', markup: svgDoc(240, 240, fl), x: 10, y: byy - 100, w: 210, h: 210, rotation: 10 }));
      L.push(env.svg({ id: 'daisy', name: 'Daisy', markup: svgDoc(240, 240, fl), x: W - 232, y: byy + bh - 120, w: 220, h: 220, rotation: -14 }));
      [[0.86, byy - 60, 44], [0.72, byy - 96, 22], [0.1, byy + bh + 40, 40], [0.26, byy + bh + 86, 22], [0.94, byy + bh * 0.42, 30], [0.045, byy + bh * 0.6, 26]].forEach(function (s) { sp += '<path d="' + sparkle(W * s[0], Math.max(40, Math.min(H - 40, s[1])), s[2], 0.14) + '" style="fill:' + cream + '"/>'; });
      L.push(env.svg({ id: 'sparkles', name: 'Sparkles', markup: svgDoc(W, H, sp), x: 0, y: 0, w: W, h: H }));
      L.push(grainLayer(env, 0.2));
    }

    else if (id === 'riso') {
      var rp = '#F3ECDD', pink = v.accent || '#FF4F7B', blue = '#1E46C8', inkR = C.ensure(blue, rp, 6);
      page = env.page(rp);
      var gy = top + (env.tall ? 10 : 0), D = Math.round(Math.min(W * 0.66, (H - top - bottom) * 0.46) * (n > 220 ? 0.6 : n > 130 ? 0.8 : 1));
      L.push(env.svg({ id: 'dots', name: 'Halftone dots', markup: halftone(520, 520, C.rgba(blue, 0.85), 30, 'tl'), x: 30, y: gy - 20, w: 520, h: 520 }));
      L.push(env.ellipse({ id: 'disc', name: 'Pink disc', x: W - D - 70, y: gy + 10, w: D, h: D, fill: pink, blend: 'multiply' }));
      if (v.photo) {
        L.push(env.photo({ id: 'photo', name: 'Photo', src: v.photo, x: W - D - 70 - D * 0.3, y: gy + D * 0.2, w: D, h: D, mask: 'ellipse', filter: 'mono', adjust: { contrast: 18 }, blend: 'multiply', label: 'Add a photo' }));
        L.push(env.ellipse({ id: 'disc-2', name: 'Blue ink', x: W - D - 70 - D * 0.3, y: gy + D * 0.2, w: D, h: D, fill: blue, blend: 'screen' }));
      } else {
        L.push(env.ellipse({ id: 'disc-2', name: 'Blue disc', x: W - D - 70 - D * 0.34, y: gy + D * 0.22, w: D, h: D, fill: blue, blend: 'multiply' }));
      }
      L.push(env.shape('burst', { id: 'burst', name: 'Star stamp', x: W - 250, y: gy + D * 0.92, w: 170, h: 170, fill: '#FFC629', blend: 'multiply', rotation: 14, params: { points: 12, innerRatio: 0.62 } }));
      var reg = '<g fill="none" stroke="' + inkR + '" stroke-width="3"><circle cx="24" cy="24" r="13"/><path d="M24 2V46M2 24H46"/></g>';
      L.push(env.svg({ id: 'register', name: 'Register mark', markup: svgDoc(48, 48, reg), x: W - 100, y: top - (env.tall ? 0 : 18), w: 44, h: 44 }));
      L.push(env.svg({ id: 'register', name: 'Register mark', markup: svgDoc(48, 48, reg), x: 56, y: H - bottom - 30 + (env.tall ? 0 : 6), w: 44, h: 44 }));
      var bars = '', bi2;
      for (bi2 = 0; bi2 < 7; bi2++) bars += '<rect x="' + bi2 * 26 + '" y="0" width="14" height="60" style="fill:' + (bi2 % 2 ? pink : blue) + '"/>';
      var txTop = gy + D * 1.2 + 40, RA = { x: 76, y: txTop, w: W - 152, h: H - bottom - txTop - 36 };
      var crr = creditsOf(v, env, { x: RA.x, w: RA.w, ink: inkR, muted: C.ensure(pink, rp, 4.5), font: 'Space Grotesk', weight: 700, size: 30, track: 0.12, sfont: 'Space Grotesk', sweight: 600, ssize: 28, gap: 8 });
      var stripe = env.svg({ id: 'stripes', name: 'Stripes', markup: svgDoc(170, 60, bars), x: RA.x, y: 0, w: 120, h: 42 });
      var rq = env.text({ id: 'quote', name: 'Quote', text: q, x: RA.x, y: 0, w: RA.w, h: Math.max(120, RA.h - hOf2(crr) - 42 - 34 * 2), font: 'Archivo Black', weight: 400, size: sizeFor(n, [120, 94, 68, 52]), min: 24, lineHeight: 1.04, tracking: -0.015, color: inkR, shadow: { color: C.rgba(pink, 0.9), blur: 0, x: 6, y: 6 } });
      var blR = stackUp([stripe, rq, crr], 34);
      env.place(blR, RA, 'bottom');
      L = L.concat(blR);
      L.push(grainLayer(env, 0.26));
    } else if (id === 'linocut') {
      var night = v.accent ? C.shade(v.accent, 0.62) : '#15233F', bone = '#F3E9D2', must = '#E8B04A', teal = '#2E9C8E';
      page = env.page(night);
      var fid = 'ql' + (env.seed % 79), hillH = Math.round(H * (env.tall ? 0.26 : 0.24)), hy = H - hillH, sky = '', hl2 = '', xx;
      var mR = Math.round((env.square ? 96 : 120) * (n > 220 ? 0.62 : 1)), mcx = W / 2, mcy = top + 40 + mR + (env.tall ? 20 : 0);
      for (xx = 0; xx < 16; xx++) sky += '<path d="M' + pt(mcx, mcy - mR - 26) + 'v-' + (xx % 2 ? 34 : 58) + '" stroke="' + must + '" stroke-width="9" stroke-linecap="round" transform="rotate(' + r1(xx * 22.5) + ' ' + mcx + ' ' + mcy + ')"/>';
      if (!v.photo) sky += '<circle cx="' + mcx + '" cy="' + mcy + '" r="' + mR + '" fill="' + bone + '"/><circle cx="' + r1(mcx + mR * 0.36) + '" cy="' + r1(mcy - mR * 0.16) + '" r="' + r1(mR * 0.8) + '" fill="' + night + '"/>';
      else sky += '<circle cx="' + mcx + '" cy="' + mcy + '" r="' + (mR + 12) + '" fill="' + bone + '"/>';
      [[0.1, 0.07, 30], [0.86, 0.05, 38], [0.2, 0.3, 20], [0.9, 0.3, 24], [0.06, 0.52, 26], [0.94, 0.56, 18], [0.3, 0.1, 14], [0.72, 0.16, 16]].forEach(function (s, i) {
        var sx = W * s[0], sy = top - 30 + (hy - top) * s[1];
        sky += i % 2 ? '<path d="' + sparkle(sx, sy, s[2] * 1.3, 0.12) + '" fill="' + bone + '"/>' : '<path d="' + star5(sx, sy, s[2], rr(-0.4, 0.4), 0.45) + '" fill="' + (i % 4 ? bone : must) + '"/>';
      });
      function hill(y0, amp, ph, col) { var d = 'M0 ' + H, x; for (x = 0; x <= W; x += 40) d += 'L' + pt(x, y0 + Math.sin(x / W * 5.2 + ph) * amp + Math.sin(x / W * 11 + ph * 2) * amp * 0.3); return '<path d="' + d + 'L' + W + ' ' + H + 'Z" fill="' + col + '"/>'; }
      hl2 += hill(hy + 10, 44, 0.6, teal) + hill(hy + hillH * 0.36, 38, 2.4, must) + hill(hy + hillH * 0.66, 30, 4.4, bone);
      for (xx = -H; xx < W; xx += 30) hl2 += '<path d="M' + pt(xx, H) + 'l' + pt(hillH * 0.5, -hillH * 0.5) + '" stroke="' + night + '" stroke-width="5" opacity=".5"/>';
      L.push(env.svg({ id: 'sky', name: 'Moon and stars', markup: svgDoc(W, H, roughFilter(fid, env.seed, 7, 0.06) + '<g filter="url(#' + fid + ')">' + sky + '</g>'), x: 0, y: 0, w: W, h: H }));
      L.push(env.svg({ id: 'hills', name: 'Carved hills', markup: svgDoc(W, H, roughFilter(fid + 'h', env.seed + 3, 9, 0.05) + '<clipPath id="' + fid + 'c"><rect x="0" y="' + r1(hy - 60) + '" width="' + W + '" height="' + r1(hillH + 60) + '"/></clipPath><g filter="url(#' + fid + 'h)"><g clip-path="url(#' + fid + 'c)">' + hl2 + '</g></g>'), x: 0, y: 0, w: W, h: H }));
      if (v.photo) L.push(env.photo({ id: 'photo', name: 'Photo', src: v.photo, x: mcx - mR, y: mcy - mR, w: mR * 2, h: mR * 2, mask: 'ellipse', label: 'Add a photo' }));
      L.push(env.rect({ id: 'frame', name: 'Frame', x: 34, y: env.tall ? 150 : 34, w: W - 68, h: H - (env.tall ? 320 : 68), fill: { type: 'none' }, stroke: { width: 7, color: bone } }));
      var LA = { x: 100, y: mcy + mR + 70, w: W - 200, h: hy - 40 - (mcy + mR + 70) };
      var crl = creditsOf(v, env, { x: LA.x, w: LA.w, align: 'center', ink: C.ensure(must, night, 4.6), muted: C.ensure('#CFC6B0', night, 4.6), font: 'Jost', weight: 700, size: 28, track: 0.24, sfont: 'Young Serif', ssize: 28, gap: 8 });
      var lq = env.text({ id: 'quote', name: 'Quote', text: q, x: LA.x, y: 0, w: LA.w, h: Math.max(120, LA.h - hOf2(crl) - 50), font: 'Young Serif', weight: 400, size: sizeFor(n, [108, 84, 62, 48]), min: 24, lineHeight: 1.12, align: 'center', balance: true, color: bone });
      var blL = stackUp([lq, crl], 40);
      env.place(blL, LA, 'middle');
      L = L.concat(blL);
      L.push(grainLayer(env, 0.24, true));
    } else if (id === 'collage') {
      var acc = v.accent || '#7C5CFF', bgC = C.tint(acc, 0.82), inkC = '#1C1730';
      page = env.page(bgC);
      var dots = '', dx, dy;
      for (dy = 30; dy < H; dy += 60) for (dx = 30; dx < W; dx += 60) dots += '<circle cx="' + dx + '" cy="' + dy + '" r="4"/>';
      L.push(env.svg({ id: 'dots', name: 'Dot grid', markup: svgDoc(W, H, '<g fill="' + C.rgba(acc, 0.28) + '">' + dots + '</g>'), x: 0, y: 0, w: W, h: H }));
      var stS = { color: 'rgba(28,23,48,.2)', blur: 0, x: 8, y: 10 }, wS = { width: 12, color: '#FFFFFF', join: 'round' };
      var CA = { x: 76, y: top + 30, w: W - 152, h: H - top - bottom - 60 }, pic = [];
      if (v.photo) {
        var cw = Math.round(CA.w * (env.square ? 0.5 : 0.62)), ch = Math.round(cw * (env.tall ? 1.05 : env.square ? 0.72 : 0.84) * (n > 200 ? 0.8 : 1)), cx2 = CA.x + (CA.w - cw) / 2 - 30;
        pic.push(env.rect({ id: 'print', name: 'Sticker edge', x: cx2 - 16, y: 0, w: cw + 32, h: ch + 32, radius: 46, fill: '#FFFFFF', rotation: -4, shadow: stS }));
        pic.push(env.photo({ id: 'photo', name: 'Photo', src: v.photo, x: cx2, y: 16, w: cw, h: ch, radius: 32, rotation: -4, label: 'Add a photo' }));
      }
      var pad = 56, crc = creditsOf(v, env, { x: CA.x + pad, w: CA.w - 2 * pad, ink: '#FFFFFF', muted: '#4A4466', font: 'Fredoka', weight: 600, size: 30, upper: false, track: 0.01, sfont: 'Fredoka', sweight: 500, ssize: 28, gap: 22, pill: { color: C.ensure(acc, '#FFFFFF', 4.6), radius: 999, padding: 22, padY: 9, shape: 'line' } });
      if (crc.length && v.author) crc[0].x += 22;
      var cq = env.text({ id: 'quote', name: 'Quote', text: q, x: CA.x + pad, y: 0, w: CA.w - 2 * pad, h: Math.max(120, CA.h - hOf2(pic) - hOf2(crc) - pad * 2 - 34 - (pic.length ? 10 : 90)), font: 'Fredoka', weight: 700, size: sizeFor(n, [112, 88, 64, 50]), min: 24, lineHeight: 1.08, color: inkC });
      var inC = stackUp([cq, crc], 34), cardH = hOf2(inC) + pad * 2 + (v.author ? 10 : 0);
      var card = env.rect({ id: 'card', name: 'Label', x: CA.x, y: 0, w: CA.w, h: cardH, radius: 48, fill: '#FFFFFF', shadow: stS });
      inC.forEach(function (l) { l.y += pad; });
      var cardB = [card].concat(inC);
      pic.gap = -46;
      var allC = stackUp([pic, cardB], 0);
      env.place(allC, CA, 'middle');
      if (pic.length) L = L.concat([card], pic, inC); else L = L.concat(allC);
      var cTop = card.y, cBot = card.y + card.h, pTop = pic.length ? pic[0].y : cTop;
      L.push(env.star({ id: 'star', name: 'Star sticker', x: W - 250, y: Math.max(top - 10, pTop - (pic.length ? 30 : 120)), w: 190, h: 190, fill: '#FFC629', stroke: wS, rotation: 14, shadow: stS, params: { points: 5, innerRatio: 0.52 } }));
      L.push(env.shape('heart', { id: 'heart', name: 'Heart sticker', x: 44, y: Math.min(H - bottom - 130, cBot - 70), w: 150, h: 138, fill: '#FF5C8A', stroke: wS, rotation: -14, shadow: stS }));
      L.push(env.shape('flower', { id: 'flower', name: 'Flower sticker', x: W - 210, y: Math.min(H - bottom - 150, cBot - 60), w: 160, h: 160, fill: '#34C38F', stroke: wS, rotation: 10, shadow: stS }));
      L.push(env.svg({ id: 'sparkle', name: 'Sparkle sticker', markup: svgDoc(120, 120, '<path d="' + sparkle(60, 60, 50, 0.2) + '" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="14" stroke-linejoin="round"/><path d="' + sparkle(60, 60, 48, 0.2) + '" style="fill:' + acc + '"/>'), x: 70, y: Math.max(top, pTop - (pic.length ? 20 : 110)), w: 110, h: 110, rotation: -8 }));
    } else if (id === 'aurora') {
      var a1 = v.accent || '#FF5E7E', deep = '#1B0B3A';
      page = env.page({ type: 'gradient', kind: 'linear', angle: 160, colors: [deep, C.mix(deep, a1, 0.35), '#3A1466'] });
      function orb(cx, cy, d, c1, c2, c3) { L.push(env.ellipse({ id: 'glow', name: 'Glow', x: cx - d / 2, y: cy - d / 2, w: d, h: d, fill: { type: 'radial', colors: [c1, c2, c3] } })); }
      orb(W * 0.84, top + 150, W * 1.25, 'rgba(96,110,255,0.95)', 'rgba(96,110,255,0.4)', 'rgba(96,110,255,0)');
      orb(W * 0.1, H * 0.72, W * 1.5, C.rgba(a1, 1), C.rgba(a1, 0.45), C.rgba(a1, 0));
      orb(W * 0.82, H * 0.96, W * 1.2, 'rgba(255,176,59,1)', 'rgba(255,150,60,0.45)', 'rgba(255,140,60,0)');
      L.push(env.rect({ id: 'scrim', name: 'Shade', x: 0, y: 0, w: W, h: H, fill: { type: 'linear', angle: 90, colors: ['rgba(20,8,44,0.1)', 'rgba(20,8,44,0.3)', 'rgba(20,8,44,0.36)'] } }));
      var rg = '', ri;
      for (ri = 0; ri < 5; ri++) rg += '<circle cx="' + W * 0.86 + '" cy="' + r1(top + 150) + '" r="' + (110 + ri * 62) + '" fill="none" stroke="#FFFFFF" stroke-width="2" opacity="' + r1(0.5 - ri * 0.085) + '"/>';
      L.push(env.svg({ id: 'rings', name: 'Rings', markup: svgDoc(W, H, rg + '<path d="' + sparkle(W * 0.86, top + 150, 44, 0.1) + '" fill="#FFFFFF"/><path d="' + sparkle(W * 0.6, top + 60, 18, 0.1) + '" fill="#FFFFFF" opacity=".8"/>'), x: 0, y: 0, w: W, h: H }));
      var AA = { x: 84, y: top + 60, w: W - 168, h: H - top - bottom - 110 }, aHead = [];
      if (v.photo) { var apw = env.square ? 230 : 290; aHead.push(env.photo({ id: 'photo', name: 'Photo', src: v.photo, x: AA.x, y: 0, w: apw, h: Math.round(apw * 1.24), radius: apw / 2, border: { width: 4, color: 'rgba(255,255,255,0.85)' }, label: 'Add a photo' })); }
      var shA = { color: 'rgba(20,8,44,0.45)', blur: 30, x: 0, y: 6 };
      var cra = creditsOf(v, env, { x: AA.x, w: AA.w, ink: '#FFFFFF', muted: '#F3E8FF', font: 'Jost', weight: 600, size: 28, track: 0.26, sfont: 'Instrument Serif', sitalic: true, ssize: 36, gap: 8, shadow: shA });
      var ruleA = env.line({ id: 'rule', name: 'Rule', x: AA.x, y: 0, w: 120, width: 3, color: '#FFFFFF' });
      var aq = env.text({ id: 'quote', name: 'Quote', text: q, x: AA.x, y: 0, w: AA.w, h: Math.max(120, AA.h - hOf2(aHead) - hOf2(cra) - 3 - 40 * 3), font: 'Instrument Serif', italic: true, weight: 400, size: sizeFor(n, [150, 116, 84, 62]), min: 28, lineHeight: 1.04, tracking: -0.01, color: '#FFFFFF', shadow: shA });
      var blA = stackUp([aHead, aq, ruleA, cra], 40);
      env.place(blA, AA, 'bottom');
      L = L.concat(blA);
      L.push(grainLayer(env, 0.3));
    }

    else if (id === 'glass') {
      var g1 = v.accent || '#5B6CFF';
      page = env.page({ type: 'gradient', kind: 'linear', angle: 140, colors: [C.shade(g1, 0.45), C.mix(g1, '#FF7AB6', 0.5), '#FFB36B'] });
      if (v.photo) L.push(env.photo({ id: 'photo', name: 'Photo', src: v.photo, x: 0, y: 0, w: W, h: H, label: 'Add a photo' }));
      else {
        L.push(env.ellipse({ id: 'orb', name: 'Orb', x: -W * 0.3, y: -W * 0.2, w: W * 1.1, h: W * 1.1, fill: { type: 'radial', colors: [C.rgba(g1, 1), C.rgba(g1, 0.5), C.rgba(g1, 0)] } }));
        L.push(env.ellipse({ id: 'orb', name: 'Orb', x: W * 0.35, y: H - W * 0.85, w: W * 1.1, h: W * 1.1, fill: { type: 'radial', colors: ['rgba(255,94,160,1)', 'rgba(255,120,150,0.5)', 'rgba(255,140,120,0)'] } }));
        L.push(env.ellipse({ id: 'orb', name: 'Orb', x: W * 0.5, y: H * 0.12, w: W * 0.6, h: W * 0.6, fill: { type: 'radial', colors: ['rgba(255,214,102,0.95)', 'rgba(255,200,90,0.4)', 'rgba(255,200,90,0)'] } }));
      }
      L.push(env.rect({ id: 'scrim', name: 'Shade', x: 0, y: 0, w: W, h: H, fill: 'rgba(16,14,40,0.16)' }));
      var GA = { x: 70, y: top + 30, w: W - 140, h: H - top - bottom - 60 }, gp = 66;
      var shG = { color: 'rgba(10,10,40,0.35)', blur: 18, x: 0, y: 3 };
      var crG = creditsOf(v, env, { x: GA.x + gp, w: GA.w - 2 * gp, ink: '#FFFFFF', muted: '#F2F1FF', font: 'Plus Jakarta Sans', weight: 700, size: 30, upper: false, track: 0, sfont: 'Plus Jakarta Sans', sweight: 500, ssize: 27, gap: 6, shadow: shG });
      var chip = [env.ellipse({ id: 'chip', name: 'Glass dot', x: GA.x + gp, y: 0, w: 92, h: 92, fill: 'rgba(255,255,255,0.28)', stroke: { width: 2, color: 'rgba(255,255,255,0.7)' } }), env.svg({ id: 'mark', name: 'Quote mark', markup: markSvg('#FFFFFF'), x: GA.x + gp + 23, y: 27, w: 46, h: 37 })];
      var ruleG = env.line({ id: 'rule', name: 'Rule', x: GA.x + gp, y: 0, w: GA.w - 2 * gp, width: 2, color: 'rgba(255,255,255,0.45)' });
      var gq2 = env.text({ id: 'quote', name: 'Quote', text: q, x: GA.x + gp, y: 0, w: GA.w - 2 * gp, h: Math.max(120, GA.h - 2 * gp - 92 - hOf2(crG) - 36 * 3 - 2), font: 'Plus Jakarta Sans', weight: 700, size: sizeFor(n, [100, 80, 60, 46]), min: 24, lineHeight: 1.14, tracking: -0.02, color: '#FFFFFF', shadow: shG });
      var inG = stackUp([chip, gq2, crG.length ? ruleG : null, crG], 36), gh = hOf2(inG) + 2 * gp, gy0 = GA.y + (GA.h - gh) / 2;
      L.push(env.rect({ id: 'pane-shade', name: 'Pane shade', x: GA.x, y: gy0, w: GA.w, h: gh, radius: 60, fill: 'rgba(20,18,50,0.3)', shadow: { color: 'rgba(10,8,40,0.35)', blur: 70, x: 0, y: 30 } }));
      L.push(env.rect({ id: 'pane', name: 'Glass pane', x: GA.x, y: gy0, w: GA.w, h: gh, radius: 60, fill: { type: 'linear', angle: 115, colors: ['rgba(255,255,255,0.42)', 'rgba(255,255,255,0.14)', 'rgba(255,255,255,0.22)'] }, stroke: { width: 2.5, color: 'rgba(255,255,255,0.7)' } }));
      L.push(env.rect({ id: 'shine', name: 'Shine', x: GA.x + 60, y: gy0 + 14, w: GA.w - 120, h: 5, radius: 3, fill: 'rgba(255,255,255,0.55)' }));
      env.place(inG, { x: GA.x, y: gy0 + gp, w: GA.w, h: gh - 2 * gp }, 'top');
      L = L.concat(inG);
    } else if (id === 'neon') {
      var np = v.accent ? C.ensure(v.accent, '#0D0A1C', 5) : '#FF4FB0', nc = '#4DE8FF', wall = '#0D0A1C';
      page = env.page(wall);
      if (v.photo) { L.push(env.photo({ id: 'photo', name: 'Photo', src: v.photo, x: 0, y: 0, w: W, h: H, filter: 'mono', opacity: 0.4, label: 'Add a photo' })); L.push(env.rect({ id: 'scrim', name: 'Shade', x: 0, y: 0, w: W, h: H, fill: 'rgba(13,10,28,0.55)' })); }
      else {
        var br = '', by2, bx2, row = 0;
        for (by2 = 0; by2 < H; by2 += 64) { br += '<path d="M0 ' + by2 + 'H' + W + '"/>'; for (bx2 = (row % 2 ? 80 : 0); bx2 < W; bx2 += 160) br += '<path d="M' + bx2 + ' ' + by2 + 'v64"/>'; row++; }
        L.push(env.svg({ id: 'wall', name: 'Brick wall', markup: svgDoc(W, H, '<g fill="none" stroke="#2A2145" stroke-width="3">' + br + '</g>'), x: 0, y: 0, w: W, h: H }));
      }
      L.push(env.ellipse({ id: 'glow', name: 'Glow', x: -W * 0.2, y: H * 0.5 - W * 0.7, w: W * 1.4, h: W * 1.4, fill: { type: 'radial', colors: [C.rgba(np, 0.34), C.rgba(np, 0.1), C.rgba(np, 0)] } }));
      var NX = 70, NY = top + 30, NW = W - 140, NH = H - top - bottom - 60, fidN = 'qn' + (env.seed % 71);
      function tube(d, col, wdt) { return '<g fill="none" stroke-linecap="round" stroke-linejoin="round"><g filter="url(#' + fidN + ')"><path d="' + d + '" stroke="' + col + '" stroke-width="' + (wdt * 2.2) + '" opacity=".75"/></g><path d="' + d + '" stroke="' + col + '" stroke-width="' + wdt + '"/><path d="' + d + '" stroke="#FFFFFF" stroke-width="' + r1(wdt * 0.34) + '" opacity=".9"/></g>'; }
      var fr = 'M' + pt(NX + 60, NY) + 'H' + r1(NX + NW - 60) + 'a60 60 0 0 1 60 60V' + r1(NY + NH - 60) + 'a60 60 0 0 1-60 60H' + r1(NX + 60) + 'a60 60 0 0 1-60-60V' + r1(NY + 60) + 'a60 60 0 0 1 60-60';
      var deco = tube(fr, nc, 9) + tube(star5(NX + 130, NY + 130, 46, -0.2, 0.5), np, 7) + tube(heartPath(NX + NW - 130, NY + NH - 130, 34), np, 7) + tube('M' + pt(NX + NW - 170, NY + 100) + 'l-34 56h44l-30 56', '#FFE14D', 7);
      L.push(env.svg({ id: 'tubes', name: 'Neon tubes', markup: svgDoc(W, H, '<filter id="' + fidN + '" filterUnits="userSpaceOnUse" x="0" y="0" width="' + W + '" height="' + H + '"><feGaussianBlur stdDeviation="14"/></filter>' + deco), x: 0, y: 0, w: W, h: H }));
      var script = n <= 64 && LATIN.test(q), NA = { x: NX + 90, y: NY + 190, w: NW - 180, h: NH - 380 };
      var crN = creditsOf(v, env, { x: NA.x, w: NA.w, align: 'center', ink: '#E6FBFF', muted: '#C9C3E6', font: 'Quicksand', weight: 700, size: 30, track: 0.2, sfont: 'Quicksand', sweight: 500, ssize: 27, gap: 8, shadow: { color: nc, blur: 22, x: 0, y: 0 } });
      if (crN.length > 1 || (crN.length && !v.author)) crN[crN.length - 1].shadow = null;
      var nq = env.text({ id: 'quote', name: 'Quote', text: q, x: NA.x, y: 0, w: NA.w, h: Math.max(120, NA.h - hOf2(crN) - 50), font: script ? 'Pacifico' : 'Quicksand', weight: script ? 400 : 700, size: script ? (n > 36 ? 104 : 132) : sizeFor(n, [92, 78, 58, 46]), min: 24, lineHeight: script ? 1.28 : 1.16, align: 'center', balance: true, color: '#FFF1FA', shadow: { color: np, blur: 30, x: 0, y: 0 } });
      var blN = stackUp([nq, crN], 50);
      env.place(blN, NA, 'middle');
      L = L.concat(blN);
    } else if (id === 'postcard') {
      var card = '#F7F1E3', inkP = '#1F2D3D', red = v.accent || '#D6402B', blueP = '#2B5BA8';
      page = env.page(card);
      var st = '', e, bw2 = 26, t3 = 0, seg = 54;
      function dash(x, y, horiz, col) { st += horiz ? '<path d="M' + pt(x, y) + 'h' + seg + 'l-' + bw2 + ' ' + bw2 + 'h-' + seg + 'z" style="fill:' + col + '"/>' : '<path d="M' + pt(x, y) + 'v' + seg + 'l' + bw2 + ' -' + bw2 + 'v-' + seg + 'z" style="fill:' + col + '"/>'; }
      for (e = -20; e < W; e += seg * 1.5) { dash(e + bw2, 0, true, t3 % 2 ? red : blueP); dash(e + bw2, H - bw2, true, t3 % 2 ? blueP : red); t3++; }
      for (e = -20; e < H; e += seg * 1.5) { dash(0, e + bw2, false, t3 % 2 ? red : blueP); dash(W - bw2, e + bw2, false, t3 % 2 ? blueP : red); t3++; }
      L.push(env.svg({ id: 'border', name: 'Airmail edge', markup: svgDoc(W, H, st), x: 0, y: 0, w: W, h: H }));
      var PX = 92, PY = top + 36, PW = W - 184, PH = H - top - bottom - 72;
      var sw2 = env.square ? 250 : 300, sh2 = Math.round(sw2 * 1.22), sx = PX + PW - sw2, perf = '', pp;
      for (pp = 10; pp < sw2; pp += 24) perf += '<circle cx="' + pp + '" cy="0" r="8"/><circle cx="' + pp + '" cy="' + sh2 + '" r="8"/>';
      for (pp = 10; pp < sh2; pp += 24) perf += '<circle cx="0" cy="' + pp + '" r="8"/><circle cx="' + sw2 + '" cy="' + pp + '" r="8"/>';
      L.push(env.svg({ id: 'stamp', name: 'Stamp', markup: svgDoc(sw2, sh2, '<rect width="' + sw2 + '" height="' + sh2 + '" fill="#FFFFFF"/><g style="fill:' + card + '">' + perf + '</g>'), x: sx, y: PY, w: sw2, h: sh2, rotation: 3, shadow: { color: 'rgba(31,45,61,.2)', blur: 14, x: 0, y: 6 } }));
      if (v.photo) L.push(env.photo({ id: 'photo', name: 'Photo', src: v.photo, x: sx + 24, y: PY + 24, w: sw2 - 48, h: sh2 - 48, rotation: 3, label: 'Add a photo' }));
      else L.push(env.svg({ id: 'stamp-art', name: 'Stamp picture', markup: svgDoc(200, 250, '<rect width="200" height="250" style="fill:' + C.tint(blueP, 0.8) + '"/><circle cx="100" cy="110" r="52" style="fill:' + red + '"/><path d="M0 250V190q50-50 100-10t100-20V250z" style="fill:' + blueP + '"/>'), x: sx + 24, y: PY + 24, w: sw2 - 48, h: sh2 - 48, rotation: 3 }));
      var pm = '', w0;
      for (w0 = 0; w0 < 5; w0++) pm += '<path d="M150 ' + (56 + w0 * 22) + 'q28-18 56 0t56 0 56 0 56 0" fill="none" stroke="' + inkP + '" stroke-width="5"/>';
      pm += '<circle cx="90" cy="100" r="82" fill="none" stroke="' + inkP + '" stroke-width="5"/><circle cx="90" cy="100" r="58" fill="none" stroke="' + inkP + '" stroke-width="3"/><path d="' + star5(90, 100, 30, 0, 0.45) + '" fill="' + inkP + '"/>';
      L.push(env.svg({ id: 'postmark', name: 'Postmark', markup: svgDoc(380, 200, roughFilter('qp' + (env.seed % 67), env.seed, 4, 0.3) + '<g filter="url(#qp' + (env.seed % 67) + ')" opacity=".6">' + pm + '</g>'), x: sx - 230, y: PY + sh2 - 150, w: 330, h: 174, rotation: -9 }));
      var TA = { x: PX, y: PY + sh2 + 40, w: PW, h: PH - sh2 - 40 };
      var sig = [];
      if (v.author) sig.push(env.text({ id: 'author', name: 'Author', text: v.author, x: TA.x, y: 0, w: TA.w, font: LATIN.test(v.author) ? 'Homemade Apple' : 'Caveat', weight: 400, size: 44, min: 22, maxLines: 2, lineHeight: 1.5, color: C.ensure(blueP, card, 5) }));
      if (v.source) sig.push(env.text({ id: 'source', name: 'Source', text: v.source, x: TA.x, y: sig.length ? sig[0].h + 4 : 0, w: TA.w, font: 'Special Elite', weight: 400, size: 27, min: 16, maxLines: 2, color: '#51606F' }));
      var rl = '', li2;
      for (li2 = 0; li2 < 3; li2++) rl += '<path d="M0 ' + (6 + li2 * 30) + 'H' + r1(PW) + '" stroke="' + inkP + '" stroke-width="2.200" stroke-dasharray="3 9" opacity=".45"/>';
      var lines2 = env.svg({ id: 'lines', name: 'Dotted lines', markup: svgDoc(PW, 70, rl), x: TA.x, y: 0, w: PW, h: 70 });
      var pq2 = env.text({ id: 'quote', name: 'Quote', text: q, x: TA.x, y: 0, w: TA.w, h: Math.max(120, TA.h - hOf2(sig) - 70 - 34 * 2), font: 'Special Elite', weight: 400, size: sizeFor(n, [88, 70, 54, 42]), min: 22, lineHeight: 1.24, color: inkP });
      var blP = stackUp([pq2, sig, lines2], 34);
      env.place(blP, TA, 'middle');
      L = L.concat(blP);
      L.push(grainLayer(env, 0.2));
    } else if (id === 'herbarium') {
      var hp = '#F4EFE3', green = v.accent ? C.ensure(v.accent, '#F4EFE3', 5) : '#2F4A38', sage = C.mix(hp, green, 0.16), leafC = [C.mix(hp, green, 0.75), C.mix(hp, green, 0.5), '#B8894A'];
      page = env.page(hp);
      var HA = { x: 150, y: top + 40, w: W - 300, h: H - top - bottom - 80 }, aw2 = HA.w, ah2 = HA.h;
      function sprig(x0, y0, len, ang, flip, col, berries) {
        var g = '<g transform="translate(' + r1(x0) + ' ' + r1(y0) + ') rotate(' + r1(ang) + ')' + (flip ? ' scale(-1 1)' : '') + '">', t, nl = Math.round(len / 46), bend = len * 0.16;
        g += '<path d="M0 0Q' + pt(bend, -len / 2) + ' 0 ' + r1(-len) + '" fill="none" stroke="' + col + '" stroke-width="5" stroke-linecap="round"/>';
        for (t = 1; t <= nl; t++) {
          var f = t / (nl + 1), px2 = 2 * (1 - f) * f * bend, py2 = -len * f, s = (1 - f * 0.5) * 50, side = t % 2 ? 1 : -1;
          if (berries) g += '<circle cx="' + r1(px2 + side * 22) + '" cy="' + r1(py2 - 8) + '" r="9" fill="' + col + '"/><path d="M' + pt(px2, py2) + 'L' + pt(px2 + side * 22, py2 - 8) + '" stroke="' + col + '" stroke-width="3"/>';
          else g += '<path d="M' + pt(px2, py2) + 'q' + pt(side * s * 0.7, -s * 0.9) + ' ' + pt(side * s * 1.1, -s * 0.2) + 'q' + pt(-side * s * 0.5, s * 0.5) + ' ' + pt(-side * s * 1.1, s * 0.2) + 'z" fill="' + col + '"/>';
        }
        return g + '<ellipse cx="0" cy="' + r1(-len - 14) + '" rx="13" ry="24" fill="' + col + '"/></g>';
      }
      var sprigs = sprig(190, H - bottom - 64, 470, -16, true, leafC[0]) + sprig(230, H - bottom - 60, 330, -34, false, leafC[2], true) + sprig(126, H - bottom - 70, 300, -4, true, leafC[1]) +
        sprig(W - 190, H - bottom - 64, 420, 16, false, leafC[0]) + sprig(W - 240, H - bottom - 60, 300, 36, true, leafC[2], true) + sprig(W - 126, H - bottom - 70, 280, 4, false, leafC[1]) +
        sprig(W - 200, top + 30, 300, 218, false, leafC[1]) + sprig(200, top + 30, 300, 142, true, leafC[1]);
      L.push(env.svg({ id: 'sprigs', name: 'Pressed sprigs', markup: svgDoc(W, H, sprigs), x: 0, y: 0, w: W, h: H }));
      L.push(env.svg({ id: 'arch', name: 'Paper arch', markup: svgDoc(aw2, ah2, '<path d="' + archPath(aw2, ah2) + '" fill="' + sage + '"/>'), color: sage, x: HA.x, y: HA.y, w: aw2, h: ah2 }));
      L.push(env.svg({ id: 'arch-line', name: 'Arch line', markup: archFrameSvg(aw2 - 36, ah2 - 36, C.rgba(green, 0.55), 2.2), x: HA.x + 18, y: HA.y + 18, w: aw2 - 36, h: ah2 - 36 }));
      var IA = { x: HA.x + 86, y: HA.y + aw2 * 0.3, w: aw2 - 172, h: ah2 - aw2 * 0.3 - 60 }, hh2 = [];
      if (v.photo) { var hw = Math.round(IA.w * (env.square ? 0.34 : 0.46) * (n > 220 ? 0.6 : 1)), hph = Math.round(hw * 1.25); hh2.push(env.photo({ id: 'photo', name: 'Photo', src: v.photo, x: W / 2 - hw / 2, y: 0, w: hw, h: hph, maskPath: archPath(hw, hph), label: 'Add a photo' })); IA.y = HA.y + 70; IA.h = ah2 - 130; }
      else hh2.push(env.svg({ id: 'ornament', name: 'Ornament', markup: ornament('circle', 220, 22, green), x: W / 2 - 110, y: 0, w: 220, h: 22 }));
      var label = [];
      if (v.author || v.source) {
        var crH2 = creditsOf(v, env, { x: IA.x + 30, w: IA.w - 60, align: 'center', ink: green, muted: C.ensure(C.mix(green, hp, 0.2), '#FFFDF6', 4.6), font: 'Jost', weight: 600, size: 26, track: 0.22, sfont: 'Cormorant Garamond', sitalic: true, sweight: 500, ssize: 31, gap: 6 });
        var lh0 = hOf2(crH2) + 44, lw0 = Math.min(IA.w, Math.max.apply(null, crH2.map(function (l) { return l.w; })) + 90);
        crH2.forEach(function (l) { l.y += 22; });
        label = [env.rect({ id: 'label', name: 'Specimen label', x: W / 2 - lw0 / 2, y: 0, w: lw0, h: lh0, fill: '#FFFDF6', stroke: { width: 2, color: C.rgba(green, 0.6) } })].concat(crH2);
      }
      var hq = env.text({ id: 'quote', name: 'Quote', text: q, x: IA.x, y: 0, w: IA.w, h: Math.max(120, IA.h - hOf2(hh2) - hOf2(label) - 44 * 2), font: 'Cormorant Garamond', italic: true, weight: 600, size: sizeFor(n, [104, 84, 64, 50]), min: 24, lineHeight: 1.12, align: 'center', balance: true, color: green });
      var blH = stackUp([hh2, hq, label], 44);
      env.place(blH, IA, 'middle');
      L = L.concat(blH);
      L.push(grainLayer(env, 0.18));
    }

    page.layers = L;
    return { name: 'Quote — ' + (v.author || q.slice(0, 40)), pages: [page] };
  }
})();
