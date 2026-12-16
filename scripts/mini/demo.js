/* A demo mini app for the studio's shared features (docs/MINIAPPS.md, "The studio's shared features"). Not shipped, not
   in the catalogue: it registers with dev: true and is opened with scripts/mini/studio-dev.html?app=demo.

   It shows the whole app-facing contract in one small file, so a maker can copy from it:
     wizard    the steps of the wizard (profile, template, style, controls, import, elements, review)
     profile   which settings the school profile fills
     ai        the prompt for an AI assistant and the reader for its answer
     env.edit  the texts a person can type straight on the page
     select options with a picture, a swatch, an icon or sample text
     styles    opting in to the design styles (LE.mini.STYLES); a stand-in list is made here when the core has none yet */
(function () {
  'use strict';
  var M = window.LE && window.LE.mini;
  if (!M) return;
  var CSS = '.mp-demo .dm-head{display:flex;align-items:center;gap:5mm;padding-bottom:4mm;border-bottom:0.6mm solid var(--mp-accent);margin-bottom:4mm}' +
    '.mp-demo .dm-logo{width:18mm;height:18mm;object-fit:contain;flex:none}' +
    '.mp-demo .dm-school{font-size:18pt;font-weight:700;line-height:1.15;color:var(--mp-accent)}' +
    '.mp-demo .dm-tag{font-size:9pt;color:var(--mp-muted);margin-top:1mm}' +
    '.mp-demo .dm-title{font-size:14pt;font-weight:700;text-align:center;margin:2mm 0 1mm}' +
    '.mp-demo .dm-meta{display:flex;justify-content:space-between;gap:4mm;font-size:10pt;color:var(--mp-muted);margin-bottom:3mm}' +
    '.mp-demo .dm-note{font-size:9.5pt;font-style:italic;color:var(--mp-muted);margin-bottom:3mm}' +
    '.mp-demo .dm-q{display:flex;gap:3mm;padding:2.2mm 0;border-bottom:0.2mm solid var(--mp-line)}' +
    '.mp-demo .dm-n{flex:none;width:9mm;font-weight:700;color:var(--mp-accent)}' +
    '.mp-demo .dm-text{flex:1;min-width:0}' +
    '.mp-demo .dm-marks{flex:none;color:var(--mp-muted);font-size:9pt}' +
    '.mp-demo .dm-cols{display:flex;gap:8mm;height:100%}.mp-demo .dm-col{flex:1;min-width:0;overflow:hidden}' +
    '.mp-demo.dm-look-bold .dm-school{font-size:22pt;letter-spacing:-0.02em}.mp-demo.dm-look-bold .dm-head{border-bottom-width:1.4mm}' +
    '.mp-demo.dm-look-soft .dm-head{border-bottom:0;background:var(--mp-soft);padding:4mm;border-radius:3mm}';
  var style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);

  /* Until the core has the design styles (LE.mini.STYLES), a stand-in so the style picker can be seen and tested. */
  if (!Array.isArray(M.STYLES)) {
    var pic = function (bg, ink, accent) {
      return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 170"><rect width="240" height="170" fill="' + bg + '"/><rect x="20" y="18" width="200" height="26" rx="5" fill="' + accent + '"/><rect x="20" y="58" width="150" height="8" rx="4" fill="' + ink + '"/><rect x="20" y="76" width="190" height="6" rx="3" fill="' + ink + '" opacity=".35"/><rect x="20" y="92" width="170" height="6" rx="3" fill="' + ink + '" opacity=".35"/><rect x="20" y="108" width="120" height="6" rx="3" fill="' + ink + '" opacity=".35"/><circle cx="200" cy="130" r="18" fill="' + accent + '" opacity=".5"/></svg>');
    };
    M.STYLES = [
      { id: 'bold', name: 'Bold', group: 'Demo', note: 'Big heading, thick rule', preview: pic('#FFFFFF', '#16131C', '#BE123C'), fonts: { head: ['Inter', 700], body: ['Inter', 400] }, palette: { paper: '#FFFFFF', ink: '#16131C', muted: '#5B5866', accent: '#BE123C', soft: '#FDF1F3', line: '#E4C9CF' }, ink: 'light' },
      { id: 'soft', name: 'Soft', group: 'Demo', note: 'A tinted heading block', preview: pic('#F6FBF9', '#12312B', '#0F766E'), fonts: { head: ['Nunito', 700], body: ['Nunito', 400] }, palette: { paper: '#FFFFFF', ink: '#12312B', muted: '#4F6B65', accent: '#0F766E', soft: '#E3F3EF', line: '#BFDAD3' }, ink: 'colour' }
    ];
  }

  var SAMPLE = [
    { text: 'What is the capital of France?', marks: 1 },
    { text: 'Name two things a plant needs to grow.', marks: 2 },
    { text: 'Write the next number: 2, 4, 8, 16, …', marks: 1 },
    { text: 'Why do we see the Moon change shape during a month?', marks: 3 }
  ];
  /* A forgiving reader: numbered lines, bullets, markdown, "(2 marks)" or "[2]" at the end, or a JSON list. */
  function parse(text) {
    var out = [], m = /```(?:json)?\s*([\s\S]*?)```/.exec(text), data = null;
    try { data = JSON.parse(m ? m[1] : text); } catch (e) { data = null; }
    if (data && !Array.isArray(data) && Array.isArray(data.questions)) data = data.questions;
    if (Array.isArray(data)) {
      data.forEach(function (q) { var t = typeof q === 'string' ? q : q && (q.text || q.question); if (t) out.push({ text: String(t).trim().slice(0, 400), marks: Math.max(1, Math.min(20, Number(q && q.marks) || 1)) }); });
    } else {
      String(text).split(/\r?\n/).forEach(function (line) {
        var l = line.replace(/^[\s>*#-]+/, '').replace(/\*\*/g, '').trim();
        var q = /^(?:q(?:uestion)?\s*)?\d{1,3}\s*[.):-]\s*(.+)$/i.exec(l);
        if (!q) return;
        var t = q[1], mk = /[\[(]\s*(\d{1,2})\s*(?:marks?|m)?\s*[\])]\s*$/i.exec(t);
        if (mk) t = t.slice(0, mk.index).trim();
        if (t.length > 2) out.push({ text: t.slice(0, 400), marks: mk ? Math.max(1, Math.min(20, +mk[1])) : 1 });
      });
    }
    if (!out.length) throw new Error('No questions were found. Paste the whole answer: each question should start with its number.');
    var total = 0; out.forEach(function (q) { total += q.marks; });
    return { patch: { questions: out }, count: out.length, summary: 'Found ' + out.length + (out.length === 1 ? ' question' : ' questions') + ', ' + total + ' marks in all.', notes: out.length > 40 ? ['Only the first 40 are kept.'] : [] };
  }

  M.define({
    id: 'demo', dev: true, name: 'Demo maker',
    styles: M.STYLES && M.style && M.style('editorial') ? ['editorial', 'colour-pop'] : true,
    defaults: { paper: 'a4', accent: '#3D4DB7', look: '', school: 'Greenfield Public School', tagline: '14 Lake Road, Pune', logo: '', title: 'Class test', subject: 'General knowledge', klass: 'Class 5', note: 'Answer every question. Write neatly.', layout: 'one', numbering: '1', questions: SAMPLE },
    shapes: { questions: { text: '', marks: 1 } },
    maxItems: { questions: 40 },
    fonts: function () { return [['Inter', 400], ['Inter', 700]]; },
    templates: [
      { id: 'class-test', name: 'Class test', group: 'Tests', note: 'Four questions on one page', spec: {} },
      { id: 'quiz', name: 'Quick quiz', group: 'Tests', note: 'Two columns', spec: { title: 'Friday quiz', layout: 'two', accent: '#0F766E' } },
      { id: 'science', name: 'Science check', group: 'Tests', spec: { title: 'Science check', subject: 'Science', accent: '#B45309', numbering: 'Q' } }
    ],
    /* which settings the school profile fills */
    profile: { school: 'name', tagline: function (p) { return [p.address, p.phone].filter(Boolean).join(' · '); }, logo: 'logo', accent: 'accent' },
    wizard: [
      { id: 'school', kind: 'profile', title: 'Your school' },
      { id: 'start', kind: 'template', title: 'Pick a starting point' },
      { id: 'style', kind: 'style', title: 'Choose a design style' },
      { id: 'test', kind: 'controls', title: 'About the test', ids: ['title', 'subject', 'klass', 'note'], note: 'These words go at the top of the paper.' },
      { id: 'import', kind: 'import', title: 'Write the questions with an AI assistant' },
      { id: 'questions', kind: 'controls', title: 'Check the questions', ids: ['questions', 'numbering', 'layout'] },
      { id: 'extras', kind: 'elements', title: 'Add a QR code or a seal' },
      { id: 'done', kind: 'review', title: 'Print or download' }
    ],
    ai: {
      name: 'questions',
      ask: [
        { id: 'topic', type: 'text', label: 'Topic', placeholder: 'The water cycle', value: '' },
        { id: 'count', type: 'number', label: 'How many questions', min: 1, max: 40, step: 1, value: 10 },
        { id: 'level', type: 'select', label: 'How hard', options: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']], value: 'medium' }
      ],
      prompt: function (spec, a) {
        return 'Write ' + (a.count || 10) + ' ' + (a.level || 'medium') + ' questions for a ' + spec.subject + ' test for ' + spec.klass + (a.topic ? ' on the topic "' + a.topic + '"' : '') + '.\n' +
          'Give one question on each line, numbered 1., 2., 3. and so on, with its marks in square brackets at the end, like this:\n1. What is the capital of France? [1]\nNo headings, no answers, nothing before or after the list.';
      },
      parse: parse,
      example: '1. What is evaporation? [1]\n2. Name the three states of water. [3]\n3. Why does a puddle dry up on a sunny day? [2]'
    },
    controls: function () {
      return [
        { id: 'school', type: 'text', label: 'School', group: 'Content', max: 120 },
        { id: 'tagline', type: 'text', label: 'Line under the name', group: 'Content', max: 160 },
        { id: 'logo', type: 'image', label: 'Logo', group: 'Content' },
        { id: 'title', type: 'text', label: 'Title', group: 'Content', max: 120 },
        { id: 'subject', type: 'text', label: 'Subject', group: 'Content', max: 60 },
        { id: 'klass', type: 'select', label: 'Class', group: 'Content', options: ['Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12'].map(function (c) { return [c, c]; }) },
        { id: 'note', type: 'text', label: 'Instructions', group: 'Content', rows: 2, max: 240 },
        { id: 'questions', type: 'rows', label: 'Questions', group: 'Content', max: 40, addLabel: 'Add a question', blank: { text: '', marks: 1 },
          itemLabel: function (it, i) { return (i + 1) + '. ' + (it.text || 'New question'); },
          fields: [{ id: 'text', type: 'text', label: 'Question', rows: 2, max: 400 }, { id: 'marks', type: 'number', label: 'Marks', min: 1, max: 20, step: 1 }] },
        /* choices that show what they do */
        { id: 'layout', type: 'select', label: 'Columns', group: 'Layout', options: [['one', 'One column', { icon: 'cols1' }], ['two', 'Two columns', { icon: 'cols2' }]] },
        { id: 'numbering', type: 'select', label: 'Numbers', group: 'Layout', options: [['1', '1, 2, 3', { sample: '1.' }], ['a', 'a, b, c', { sample: 'a)' }], ['Q', 'Q1, Q2', { sample: 'Q1' }]] },
        { id: 'accent', type: 'color', label: 'Colour', group: 'Look' },
        { id: 'paper', type: 'select', label: 'Paper', group: 'Paper', options: [['a4', 'A4'], ['letter', 'US Letter'], ['a5', 'A5']] }
      ];
    },
    title: function (s) { return s.title || 'Demo'; },
    render: function (s, env) {
      var edit = env.edit || function (n) { return n; };          /* the studio always gives env.edit; the preview tool may not */
      function num(i) { return s.numbering === 'a' ? String.fromCharCode(97 + i % 26) + ')' : s.numbering === 'Q' ? 'Q' + (i + 1) : (i + 1) + '.'; }
      var blocks = s.questions.map(function (q, i) {
        var row = env.el('div', 'dm-q');
        row.appendChild(env.el('span', 'dm-n', num(i)));
        row.appendChild(edit(env.el('span', 'dm-text', q.text), 'questions.' + i + '.text', { lines: true, max: 400 }));
        row.appendChild(env.el('span', 'dm-marks', '[' + q.marks + ']'));
        return row;
      });
      var two = s.layout === 'two';
      var pages = env.flow({ blocks: blocks, columns: two ? 2 : 1, make: (function () {
        var cur = null, side = 0;
        return function (n) {
          if (two && cur && side === 1) { side = 0; return { page: cur.page, body: cur.right }; }
          var pg = env.page({ pad: 14, cls: s.look ? 'dm-look-' + s.look : '' });
          if (n === 0) {
            var head = env.el('div', 'dm-head'), url = s.logo && env.image(s.logo);
            if (url) { var im = env.el('img', 'dm-logo'); im.alt = ''; im.src = url; head.appendChild(im); }
            var t = env.el('div', '');
            t.appendChild(edit(env.el('div', 'dm-school', s.school), 'school', { max: 120 }));
            t.appendChild(edit(env.el('div', 'dm-tag', s.tagline), 'tagline', { max: 160 }));
            head.appendChild(t);
            pg.appendChild(head);
            pg.appendChild(edit(env.el('div', 'dm-title', s.title), 'title', { max: 120 }));
            var meta = env.el('div', 'dm-meta');
            meta.appendChild(edit(env.el('span', '', s.subject), 'subject', { max: 60 }));
            meta.appendChild(env.el('span', '', s.klass));
            pg.appendChild(meta);
            if (s.note) pg.appendChild(edit(env.el('div', 'dm-note', s.note), 'note', { lines: true, max: 240 }));
          }
          var body = env.body(pg);
          pg.appendChild(env.el('div', 'mp-foot'));
          if (!two) return { page: pg, body: body };
          var cols = env.el('div', 'dm-cols'), left = env.el('div', 'dm-col'), right = env.el('div', 'dm-col');
          cols.appendChild(left); cols.appendChild(right); body.appendChild(cols);
          cur = { page: pg, right: right }; side = 1;
          return { page: pg, body: left };
        };
      })() });
      pages.forEach(function (pg, i) { var f = pg.querySelector('.mp-foot'); f.appendChild(env.el('span', '', s.title.slice(0, 60))); f.appendChild(env.el('span', '', 'Page ' + (i + 1) + ' of ' + pages.length)); });
      return pages;
    }
  });
})();
