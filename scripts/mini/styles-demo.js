/* A small mini app that shows the design styles (docs/MINIAPPS.md, "Design styles"). Not shipped, not in the catalogue:
   it registers with dev: true. One representative page: a heading block, numbered questions with options, a small
   table and a card, built only from the helper classes and the page variables, so it is also the reference for how
   an app uses a style. scripts/build-mini-styles.js draws the picker's preview pictures from its `compact` page. */
(function () {
  'use strict';
  var M = window.LE && window.LE.mini;
  if (!M) return;
  var CSS = '.mp-styledemo{font-size:10.5pt;line-height:1.4}' +
    '.mp-styledemo .sd-top{display:flex;justify-content:space-between;align-items:flex-start;gap:6mm;margin-bottom:2.5mm}' +
    '.mp-styledemo .sd-school{color:var(--mp-muted);font-size:9.5pt}' +
    '.mp-styledemo .sd-h1{margin:1.5mm 0 1mm}' +
    '.mp-styledemo .sd-clip{max-height:44mm;overflow:hidden;padding:0 1.5mm 1mm 0}' +
    '.mp-styledemo .sd-top .mp-tag{max-width:100%;max-height:12mm;overflow:hidden}' +
    '.mp-styledemo .sd-card{max-height:60mm;overflow:hidden}' +
    '.mp-styledemo .sd-sub{color:var(--mp-muted);font-size:11pt;margin-top:1.5mm}' +
    '.mp-styledemo .sd-meta{display:flex;gap:8mm;margin-top:4mm;font-size:9.5pt}' +
    '.mp-styledemo .sd-meta span{flex:1;min-width:0;border-bottom:0.25mm solid var(--mp-ink);padding-bottom:0.8mm;white-space:nowrap;overflow:hidden}' +
    '.mp-styledemo .sd-meta span:last-child{flex:none;width:30mm}' +
    '.mp-styledemo .sd-h2{margin:5mm 0 3mm}' +
    '.mp-styledemo .sd-q{display:flex;gap:3mm;padding:1.6mm 0}' +
    '.mp-styledemo .sd-n{flex:none;width:7mm;font-weight:700;color:var(--mp-accent-deep,var(--mp-accent))}' +
    '.mp-styledemo .sd-qb{flex:1;min-width:0}' +
    '.mp-styledemo .sd-opts{display:grid;grid-template-columns:1fr 1fr;gap:0.8mm 6mm;margin-top:1.2mm;color:var(--mp-ink)}' +
    '.mp-styledemo .sd-opt b{display:inline-block;width:6mm;font-weight:700;color:var(--mp-muted)}' +
    '.mp-styledemo .sd-m{flex:none;color:var(--mp-muted);font-size:9pt;white-space:nowrap}' +
    '.mp-styledemo .sd-table{width:100%;margin:1mm 0 2mm;font-size:10pt}' +
    '.mp-styledemo .sd-table th,.mp-styledemo .sd-table td{border:0.25mm solid var(--mp-line);padding:1.6mm 2.4mm;text-align:left;vertical-align:top}' +
    '.mp-styledemo .sd-table th{background:var(--mp-soft);font-weight:700;font-size:9pt}' +
    '.mp-styledemo .sd-card{margin-top:5mm}' +
    '.mp-styledemo .sd-card-t{font-weight:700;margin-bottom:1mm}' +
    '.mp-styledemo .sd-note{font-family:var(--mp-hand-font,inherit);font-size:13pt;line-height:1.25;color:var(--mp-accent-deep,var(--mp-accent));margin-top:1.5mm}' +
    '.mp-styledemo.sd-compact{font-size:15pt}' +
    '.mp-styledemo.sd-compact .sd-h1{font-size:38pt;margin:2mm 0 0}' +
    '.mp-styledemo.sd-compact .sd-sub{font-size:14pt;margin-top:2.5mm}' +
    '.mp-styledemo.sd-compact .mp-tag{font-size:11pt}' +
    '.mp-styledemo.sd-compact .sd-h2{font-size:17pt;margin:5mm 0 3mm}' +
    '.mp-styledemo.sd-compact.mp-look-editorial .sd-h2,.mp-styledemo.sd-compact.mp-look-marble .sd-h2,.mp-styledemo.sd-compact.mp-look-origami .sd-h2{font-size:12.5pt}' +
    '.mp-styledemo.sd-compact .sd-card{margin-top:5mm;font-size:13pt}' +
    '.mp-styledemo.sd-compact .sd-m{font-size:12pt}';
  var style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);

  var QS = [
    ['Which part of a plant makes its food?', ['Root', 'Leaf', 'Stem', 'Flower'], 1],
    ['Water changes to vapour when it is', ['frozen', 'heated', 'filtered', 'stirred'], 1],
    ['The nearest star to the Earth is', ['the Moon', 'Sirius', 'the Sun', 'Venus'], 1],
    ['Which of these is a good conductor of heat?', ['Wood', 'Plastic', 'Copper', 'Wool'], 1],
    ['A group of similar cells working together is called', ['a tissue', 'an organ', 'a system', 'an atom'], 2],
    ['Which gas do green plants take in to make food?', ['Oxygen', 'Nitrogen', 'Carbon dioxide', 'Hydrogen'], 2],
    ['The force that pulls every object towards the ground is', ['friction', 'gravity', 'magnetism', 'pressure'], 2],
    ['Which instrument measures temperature?', ['Barometer', 'Thermometer', 'Ammeter', 'Compass'], 2]
  ];
  function list(n) { var out = []; for (var i = 0; i < n; i++) out.push({ text: QS[i % QS.length][0], options: QS[i % QS.length][1].slice(), marks: QS[i % QS.length][2] }); return out; }
  var LOOKS = [['', 'Plain']].concat(M.STYLES.map(function (s) { return [s.id, s.name]; }));

  M.define({
    id: 'styledemo', dev: true, name: 'Style demo',
    styles: true,
    defaults: { paper: 'a4', orientation: 'portrait', accent: '#3D4DB7', decor: 'full', compact: false, label: 'Class 7, Term 2', title: 'Science unit test', school: 'Riverside Public School', second: 'विज्ञान इकाई परीक्षा, कक्षा सात', note: 'Read every question twice before you answer.', questions: list(5) },
    shapes: { questions: { text: '', options: [''], marks: 1 } },
    fonts: function (s) { return [['Inter', 400], ['Inter', 700]].concat(M.lookFonts(s)); },
    templates: LOOKS.map(function (l) { var st = M.style(l[0]); return { id: l[0] || 'plain', name: l[1] + ' page', group: st ? st.group : 'Plain', spec: st ? { look: l[0], accent: st.palette.accent } : {} }; }),
    controls: function () {
      return [
        { id: 'title', type: 'text', label: 'Title', group: 'Content', max: 200 },
        { id: 'school', type: 'text', label: 'School', group: 'Content', max: 200 },
        { id: 'second', type: 'text', label: 'Second line', group: 'Content', max: 200 },
        { id: 'label', type: 'text', label: 'Label', group: 'Content', max: 80 },
        { id: 'note', type: 'text', label: 'Note in the card', group: 'Content', rows: 2, max: 300 },
        { id: 'questions', type: 'rows', label: 'Questions', group: 'Content', max: 60, addLabel: 'Add a question', blank: { text: '', options: ['', '', '', ''], marks: 1 },
          itemLabel: function (it, i) { return (i + 1) + '. ' + (it.text || 'New question'); },
          fields: [{ id: 'text', type: 'text', label: 'Question', rows: 2, max: 400 }, { id: 'options', type: 'lines', label: 'Options', max: 6, rows: 4 }, { id: 'marks', type: 'number', label: 'Marks', min: 0, max: 20, step: 1 }] },
        { id: 'look', type: 'select', label: 'Design style', group: 'Look', options: LOOKS },
        { id: 'decor', type: 'select', label: 'Decoration', group: 'Look', options: [['full', 'Full'], ['quiet', 'Light'], ['none', 'None']] },
        { id: 'accent', type: 'color', label: 'Colour', group: 'Look' },
        { id: 'compact', type: 'toggle', label: 'Preview card', group: 'Look' },
        { id: 'paper', type: 'select', label: 'Paper', group: 'Paper', options: [['a4', 'A4'], ['letter', 'US Letter'], ['a5', 'A5']] },
        { id: 'orientation', type: 'select', label: 'Direction', group: 'Paper', options: [['portrait', 'Upright'], ['landscape', 'Sideways']] }
      ];
    },
    /* A style may bring more than its colour: here the demo has nothing else to change. */
    onLook: function () { return null; },
    title: function (s) { return s.title || 'Style demo'; },
    render: function (s, env) {
      var el = env.el;
      function head() {
        var box = el('div', 'sd-head'), top = el('div', 'sd-top');
        top.appendChild(el('span', 'mp-tag', s.label));
        if (!s.compact) top.appendChild(el('span', 'sd-school', s.school));
        box.appendChild(top);
        var clip = el('div', 'sd-clip'); clip.appendChild(el('h1', 'mp-h1 sd-h1', s.title)); box.appendChild(clip);   /* a very long title is cut after a few lines */
        box.appendChild(el('div', 'sd-sub', s.compact ? s.school : s.second));
        if (!s.compact) {
          var meta = el('div', 'sd-meta');
          ['Name', 'Date', 'Marks        / 40'].forEach(function (t) { meta.appendChild(el('span', '', t)); });
          box.appendChild(meta);
        }
        return box;
      }
      function question(q, i) {
        var row = el('div', 'sd-q'), b = el('div', 'sd-qb'), opts = el('div', 'sd-opts');
        row.appendChild(el('span', 'sd-n', (i + 1) + '.'));
        b.appendChild(el('div', 'sd-qt', q.text));
        q.options.forEach(function (o, k) { var x = el('div', 'sd-opt'); x.appendChild(el('b', '', String.fromCharCode(65 + k) + '.')); x.appendChild(document.createTextNode(o)); opts.appendChild(x); });
        b.appendChild(opts); row.appendChild(b);
        row.appendChild(el('span', 'sd-m', q.marks + (q.marks === 1 ? ' mark' : ' marks')));
        return row;
      }
      function h2(t) { var n = el('h2', 'mp-h2 sd-h2', t); n.setAttribute('data-keep-next', ''); return n; }
      if (s.compact) {
        var pg = env.page({ cls: 'sd-compact', pad: 14 }), body = env.body(pg);
        body.appendChild(head());
        body.appendChild(h2('Section A'));
        if (s.questions[0]) body.appendChild(question(s.questions[0], 0));
        var c0 = el('div', 'mp-card sd-card'); c0.appendChild(el('div', '', s.note)); body.appendChild(c0);
        return [pg];
      }
      var blocks = [head(), el('div', 'mp-rule'), h2('Section A: Choose the right answer')];
      s.questions.forEach(function (q, i) { blocks.push(question(q, i)); });
      blocks.push(h2('Section B: Complete the table'));
      var t = el('table', 'sd-table'), rows = [['State', 'Example', 'Shape', 'Can it flow?'], ['Solid', 'Ice', 'Fixed', 'No'], ['Liquid', 'Water', 'Takes the shape of its jar', 'Yes'], ['Gas', 'Steam', '', '']];
      rows.forEach(function (r, i) { var tr = el('tr'); r.forEach(function (c) { tr.appendChild(el(i ? 'td' : 'th', '', c)); }); t.appendChild(tr); });
      blocks.push(t);
      var card = el('div', 'mp-card sd-card');
      card.appendChild(el('div', 'sd-card-t', 'Before you hand it in'));
      card.appendChild(el('div', '', 'Check that your name is at the top and every answer is numbered.'));
      card.appendChild(el('div', 'sd-note mp-hand', s.note));
      blocks.push(card);
      var pages = env.flow({ blocks: blocks, make: function () {
        var p = env.page({ pad: 14 }), b = env.body(p), f = el('div', 'mp-foot');
        f.appendChild(el('span', '', s.school)); f.appendChild(el('span', 'sd-pn', ''));
        p.appendChild(f);
        return { page: p, body: b };
      } });
      pages.forEach(function (p, i) { p.querySelector('.sd-pn').textContent = 'Page ' + (i + 1) + ' of ' + pages.length; });
      return pages;
    }
  });
})();
