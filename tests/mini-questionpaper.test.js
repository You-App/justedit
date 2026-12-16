'use strict';
/* Question paper maker (assets/js/mini/questionpaper.js): the reader for pasted text and for answers from ChatGPT, Gemini
   and Grok, the AI prompt, ready-made layouts that keep the questions, the design styles on every part of the paper, typing
   on the page, the wizard, phones, and old saved work. */
const cases = {};
const APP = '/question-paper-maker/';
const PREVIEW = '/scripts/mini/preview.html';

/* Replies written the way each assistant really answers. */
const REPLIES = {
  chatgpt: [
    'Sure! Here\'s a Class 8 Science question paper in the format you asked for:',
    '',
    'SECTION A: Multiple choice questions',
    'Note: Choose the correct option.',
    '1. Which of these is a kharif crop? [1]',
    '(a) Wheat', '(b) Paddy', '(c) Mustard', '(d) Gram',
    'Answer: b',
    '',
    'SECTION B: Fill in the blanks, true or false, match the following',
    '2. Fill in the blank: Coal and petroleum are called ______ fuels. [1]',
    'Answer: fossil',
    '3. True or false: All metals are solid at room temperature. [1]',
    'Answer: False. Mercury is a liquid.',
    '4. Match the following. [4]',
    'Rhizobium | Fixes nitrogen', 'Penicillin | An antibiotic', 'Plasmodium | Causes malaria', 'Yeast | Used in baking',
    '',
    'SECTION D: Long answer questions',
    '5. Explain the main steps of crop production. [5]',
    'Answer: Preparation of soil, sowing, manuring, irrigation, weeding, harvesting, storage.',
    'OR',
    '6. What is irrigation? Describe two modern methods of irrigation. [5]',
    'Answer: Sprinkler and drip systems.',
    '7. (a) Define pressure. [1]',
    '(b) A force of 200 N acts on 0.5 m². Find the pressure. [2]',
    'Answer: (a) Force per unit area.',
    '(b) 400 Pa',
    '',
    'Let me know if you\'d like a version with more questions!'
  ].join('\n'),
  gemini: [
    '## Class 7 Mathematics: Unit Test', '', '**Subject:** Mathematics', '**Time:** 1 hour', '', '---', '',
    '### **Section A: Multiple Choice Questions (1 mark each)**', '',
    '**1.** The product of (−4) and (−6) is', '* (a) −24', '* (b) −10', '* (c) 10', '* (d) 24', '', '**Answer:** (d) 24', '',
    '**2.** 25% of 80 is:', '(a) 20 (b) 25 (c) 32 (d) 40', '', '**Answer:** a', '',
    '### **Section B: True or False**', '', '**3.** A triangle can have two right angles.', '**Answer:** False', '',
    '### **Section C: Match the Following (4 marks)**', '', '**4.** Match the shape with the number of its sides. **[4]**', '',
    '| Column A | Column B |', '|---|---|', '| Triangle | 3 |', '| Square | 4 |', '| Pentagon | 5 |', '| Hexagon | 6 |', '',
    '### **Section D: Short Answer Questions (2 marks each)**', '', '**5.** Solve: 3x − 5 = 16', '**Answer:** 3x = 21, so x = 7', '',
    '***', '', '*I hope this helps your students prepare!*'
  ].join('\n'),
  grok: [
    'Here’s your quiz! 🚀', '', '**SECTION A — Multiple choice**', '',
    'Q1. Which planet is called the Red Planet? [1]', 'A) Venus', 'B) Mars ✅', 'C) Mercury', 'D) Neptune', '',
    'Q2. Which gas do plants take in to make food? [1]', 'A) Oxygen', 'B) Nitrogen', 'C) Carbon dioxide', 'D) Hydrogen', 'Answer: C',
    'Explanation: Plants use carbon dioxide and water in photosynthesis.', '',
    '**SECTION B — Fill in the blanks**', '', 'Q3. The capital of India is ……. [1]', 'Answer: New Delhi', '',
    '**SECTION C — Long answers**', '', 'Q4. Describe the water cycle. (5 marks)', 'Answer: Evaporation, condensation, precipitation, collection.', '',
    'OR', '', 'Q5. Explain how a seed grows into a plant. (5 marks)', '', 'Good luck with the test! 😊'
  ].join('\n'),
  grokNumberedSections: [
    'Alright, here\'s a fun Class 4 EVS test! 🌱', '', '**1. Multiple Choice Questions** (1 mark each)', '',
    '1. Which part of the plant makes food? (a) Root (b) Stem (c) Leaf (d) Flower', '   **Answer:** (c) Leaf', '',
    '**2. Match the Following** (4 marks)', '', '2. Match the animal with its home.', '   - Bird → Nest', '   - Bee → Hive', '   - Lion → Den', '   - Horse → Stable', '',
    '---', '**Total: 5 marks**', 'Let me know if you want a harder version! 🚀'
  ].join('\n'),
  json: 'Here is the paper as JSON:\n\n```json\n' + JSON.stringify({ sections: [
    { title: 'Section A: Multiple choice', note: 'Choose the correct option.', questions: [
      { type: 'mcq', question: 'How many continents are there?', options: ['Five', 'Six', 'Seven', 'Eight'], answer: 'C', marks: 1 },
      { type: 'multiple_choice', question: 'Which is the largest ocean?', options: { a: 'Atlantic', b: 'Indian', c: 'Arctic', d: 'Pacific' }, answer: 'Pacific', marks: 1 }] },
    { title: 'Section B', questions: [
      { type: 'match', question: 'Match the animal with what it gives us.', pairs: [['Cow', 'Milk'], ['Hen', 'Eggs'], { left: 'Bee', right: 'Honey' }], marks: 3 },
      { type: 'true_false', question: 'Fish can fly.', answer: false, marks: 1 },
      { type: 'long_answer', question: 'Describe your school.', marks: 5, or: { question: 'Describe your best friend.' } }] }
  ] }, null, 2) + '\n```',
  hindi: [
    'खंड क: बहुविकल्पीय प्रश्न', 'प्रश्न 1. "सूर्य" का पर्यायवाची शब्द है [1]', '(क) चंद्र', '(ख) दिनकर', '(ग) तारा', '(घ) गगन', 'उत्तर: ख', '',
    'खंड ख: लघु उत्तरीय प्रश्न', 'प्रश्न 2. पेड़ हमें क्या-क्या देते हैं? [2]', 'उत्तर: छाया, फल, फूल और लकड़ी।', 'अथवा',
    'प्रश्न 3. पेड़ों को काटने से क्या हानि हो रही है? [2]', 'प्रश्न 4. सही या गलत: मछली उड़ सकती है। [1]', 'उत्तर: गलत'
  ].join('\r\n'),
  keyAtEnd: [
    'Class 5 General Knowledge Quiz', '', 'Section A: Multiple Choice (1 mark each)', '',
    '1. How many legs does a spider have?', 'a) 6   b) 8   c) 10   d) 12', '2. Who wrote Romeo and Juliet?', 'a) Charles Dickens', 'b) William Shakespeare', 'c) Jane Austen', 'd) Mark Twain', '',
    'Section B: Short Answers (2 marks each)', '', '3. Name the three states of water.', '',
    'Answer Key', '1. b', '2. b) William Shakespeare', '3. Solid, liquid and gas.'
  ].join('\n'),
  passage: [
    'SECTION A: Reading', 'Read the passage and answer the questions that follow.', '',
    'When the old bus stopped running, the people of Malwadi thought its story was over.', '',
    'She painted the bus bright yellow and filled it with shelves.', '',
    '1. Who turned the bus into a library? [1]', '(a) A farmer', '(b) Mrs Fernandes', 'Answer: b'
  ].join('\n')
};

async function preview(browser, base, h) {
  const page = await h.open(browser, base, PREVIEW, 'desktop');
  await page.waitForFunction(() => window.MiniPreview && window.LE && window.LE.mini);
  await page.evaluate(() => window.LE.mini.load('questionpaper'));
  return page;
}
/* Runs in the page: the maker's own reader, through its ai block. */
function read(text) {
  const def = window.LE.mini.get('questionpaper');
  try {
    const r = def.ai.parse(text, window.LE.mini.clean(def, null));
    const secs = r.patch.sections.map((s) => ({ title: s.title, note: s.note, qs: s.questions.map((q) => ({ type: q.type, text: q.text, options: q.options, marks: q.marks, answer: q.answer, lines: q.lines })) }));
    return { count: r.count, summary: r.summary, notes: r.notes, secs, instructions: r.patch.instructions || [] };
  } catch (e) { return { error: e.message }; }
}
const flat = (r) => [].concat.apply([], r.secs.map((s) => s.qs));

cases['ai: reads a ChatGPT reply: sections, options, blanks, true or false, pairs, OR, parts and answers'] = async ({ browser, base, h }) => {
  const page = await preview(browser, base, h);
  const r = await page.evaluate(read, REPLIES.chatgpt);
  h.assert(!r.error, r.error);
  h.assert.equal(r.count, 6, 'six questions (the OR choice is not counted)');
  h.assert.equal(r.secs.map((s) => s.title).join(','), 'SECTION A,SECTION B,SECTION D', 'the section headings');
  h.assert.equal(r.secs[0].note, 'Multiple choice questions. Choose the correct option.', 'the heading words and the Note line make the note');
  const q = flat(r);
  h.assert.equal(q.map((x) => x.type).join(','), 'mcq,blank,tf,match,long,or,long', 'each kind is read');
  h.assert.equal(q[0].answer, 'B', 'a multiple choice answer becomes its letter');
  h.assert.equal(q[0].options.join('|'), 'Wheat|Paddy|Mustard|Gram', 'the options');
  h.assert.equal(q[1].text, 'Coal and petroleum are called ______ fuels.', 'the blank keeps its line and loses the prefix');
  h.assert.equal(q[2].answer, 'False. Mercury is a liquid.', 'a true or false answer keeps its reason');
  h.assert.equal(q[3].options.length, 4, 'four pairs');
  h.assert.equal(q[3].marks, 4, 'the pairs keep their marks');
  h.assert.equal(q[6].marks, 0, 'a question in parts takes its marks from the parts');
  h.assert(/\(b\) A force of 200 N.*\[2\]/.test(q[6].text), 'the parts keep their own marks');
  h.assert(/\(b\) 400 Pa/.test(q[6].answer), 'an answer on several lines is kept whole');
  h.assert(!q.some((x) => /Let me know/.test(x.text + x.answer)), 'the chatter at the end is left out');
  h.assert.noErrors(page);
};

cases['ai: reads Gemini markdown and Grok replies: bold, bullets, tables, ticks, explanations, emoji'] = async ({ browser, base, h }) => {
  const page = await preview(browser, base, h);
  const g = await page.evaluate(read, REPLIES.gemini);
  h.assert(!g.error, g.error);
  h.assert.equal(g.count, 5, 'Gemini: five questions');
  h.assert.equal(g.secs.length, 4, 'Gemini: four sections');
  const gq = flat(g);
  h.assert.equal(gq[0].answer, 'D', '"**Answer:** (d) 24" becomes D');
  h.assert.equal(gq[1].options.join('|'), '20|25|32|40', 'options on one line are split');
  h.assert.equal(gq[3].type, 'match', 'a markdown table makes a match question');
  h.assert.equal(gq[3].options.join(';'), 'Triangle | 3;Square | 4;Pentagon | 5;Hexagon | 6', 'the header row of the table is skipped');
  h.assert.equal(gq[4].marks, 2, '"(2 marks each)" in a heading gives each question its marks');
  h.assert(/no marks/.test(g.notes.join(' ')), 'a note says which questions had no marks');
  const k = await page.evaluate(read, REPLIES.grok);
  h.assert(!k.error, k.error);
  const kq = flat(k);
  h.assert.equal(k.count, 4, 'Grok: four questions');
  h.assert.equal(k.secs[0].note, 'Multiple choice', 'Grok: the words after the dash make the note');
  h.assert.equal(kq[0].answer, 'B', 'a tick after an option marks the answer');
  h.assert.equal(kq[0].options[1], 'Mars', 'the tick is taken off the option');
  h.assert.equal(kq[1].answer, 'C', 'the explanation is left out of the answer');
  h.assert.equal(kq[2].text, 'The capital of India is ______.', 'dots become a blank');
  h.assert.equal(kq[3].marks, 5, '"(5 marks)" is read');
  h.assert.equal(kq[4].type, 'or', 'OR between blank lines makes a choice');
  const n = await page.evaluate(read, REPLIES.grokNumberedSections);
  h.assert(!n.error, n.error);
  h.assert.equal(n.secs.map((s) => s.title).join('|'), 'Multiple Choice Questions|Match the Following', 'numbered bold headings become sections');
  h.assert.equal(flat(n)[0].options.length, 4, 'inline options after the question are split');
  h.assert.equal(flat(n)[1].options.join(';'), 'Bird | Nest;Bee | Hive;Lion | Den;Horse | Stable', 'arrow pairs in bullets');
  h.assert.noErrors(page);
};

cases['ai: reads a JSON block, Hindi with Windows line endings, an answer key at the end and a passage'] = async ({ browser, base, h }) => {
  const page = await preview(browser, base, h);
  const j = await page.evaluate(read, REPLIES.json);
  h.assert(!j.error, j.error);
  const jq = flat(j);
  h.assert.equal(jq.map((x) => x.type).join(','), 'mcq,mcq,match,tf,long,or', 'JSON kinds');
  h.assert.equal(jq[1].answer, 'D', 'an answer given as the option text becomes its letter');
  h.assert.equal(jq[2].options.length, 3, 'pairs as lists and as objects');
  h.assert.equal(jq[3].answer, 'False', 'false becomes False');
  h.assert.equal(j.secs[0].title, 'Section A', 'a JSON title "Section A: ..." is split into heading and note');
  const hi = await page.evaluate(read, REPLIES.hindi);
  h.assert(!hi.error, hi.error);
  const hq = flat(hi);
  h.assert.equal(hi.secs.map((s) => s.title).join(','), 'खंड क,खंड ख', 'Hindi section headings');
  h.assert.equal(hq.map((x) => x.type).join(','), 'mcq,short,or,tf', 'Hindi kinds: options with क ख ग घ, अथवा, सही या गलत');
  h.assert.equal(hq[0].answer, 'B', 'उत्तर: ख is the second option');
  h.assert.equal(hq[3].answer, 'गलत', 'a Hindi true or false answer stays in Hindi');
  const key = await page.evaluate(read, REPLIES.keyAtEnd);
  const kq = flat(key);
  h.assert.equal(key.count, 3, 'the title line is not a question');
  h.assert.equal(kq.map((x) => x.answer).join('|'), 'B|B|Solid, liquid and gas.', 'answers gathered at the end are matched by number');
  const ps = await page.evaluate(read, REPLIES.passage);
  const pq = flat(ps);
  h.assert.equal(pq.map((x) => x.type).join(','), 'note,passage,mcq', 'a reading instruction, the passage, then its question');
  h.assert(/over\.\n\nShe painted/.test(pq[1].text), 'the passage keeps its paragraphs');
  const none = await page.evaluate(read, 'I\'m sorry, I can\'t help with that request.');
  h.assert(none.error && /No questions were found/.test(none.error), 'a reply with no questions says so in plain words');
  h.assert.noErrors(page);
};

cases['ai: the prompt asks for the plain format, the counts, the language and the answers'] = async ({ browser, base, h }) => {
  const page = await preview(browser, base, h);
  const out = await page.evaluate(() => {
    const M = window.LE.mini, def = M.get('questionpaper'), s = M.clean(def, null), a = {};
    def.ai.ask.forEach((c) => { a[c.id] = c.value; });
    const en = def.ai.prompt(s, Object.assign({}, a, { topics: 'Light and sound', board: 'CBSE' }));
    const hi = def.ai.prompt(s, Object.assign({}, a, { lang: 'hi', key: false, mcq: 0, passage: 2 }));
    const back = def.ai.parse(en.slice(en.indexOf('SECTION A'), en.indexOf('Rules:')), s);
    return { en, hi, asks: def.ai.ask.map((c) => c.id), back: back.count };
  });
  ['subject', 'klass', 'board', 'topics', 'lang', 'level', 'total', 'mcq', 'short', 'long', 'blank', 'tf', 'match', 'passage', 'or', 'key'].forEach((k) => h.assert(out.asks.includes(k), 'the form asks for ' + k));
  h.assert(/Science/.test(out.en) && /Class VIII/.test(out.en) && /CBSE/.test(out.en) && /Light and sound/.test(out.en), 'the paper\'s subject and class, the board and the topics are in the prompt');
  h.assert(/8 multiple choice questions/.test(out.en) && /add up to exactly 40/.test(out.en), 'the counts and the total');
  h.assert(/Reply with only the paper/.test(out.en) && /left \| right/.test(out.en) && /\[2\]/.test(out.en) && /Answer:/.test(out.en), 'the format rules');
  h.assert(/Hindi \(Devanagari script\)/.test(out.hi) && /Do not write the answers/.test(out.hi) && /2 reading passages/.test(out.hi) && !/multiple choice questions, each/.test(out.hi), 'Hindi, no answers, passages, no multiple choice');
  h.assert(!/—/.test(out.en + out.hi), 'no em dash in the prompt');
  h.assert.equal(out.back, 7, 'the example in the prompt reads back as seven questions');
  h.assert.noErrors(page);
};

cases['paste box and Add share the reader: loose questions join the last section'] = async ({ browser, base, h }) => {
  const page = await preview(browser, base, h);
  const r = await page.evaluate(() => {
    const M = window.LE.mini, def = M.get('questionpaper'), s = M.clean(def, null);
    const got = def.ai.parse('1. What is 2 + 2? [1]\n(a) 3\n(b) 4\nAnswer: b\n\nSECTION E: Extra\n2. Name a colour. [1]', s);
    const added = def.ai.add(s, got.patch);
    return { before: s.sections.length, after: added.sections.length, lastBefore: s.sections[s.sections.length - 1].questions.length, lastAfter: added.sections[s.sections.length - 1].questions.length, title: added.sections[added.sections.length - 1].title };
  });
  h.assert.equal(r.after, r.before + 1, 'one new section');
  h.assert.equal(r.lastAfter, r.lastBefore + 1, 'the question with no section joins the last section');
  h.assert.equal(r.title, 'SECTION E', 'the new section keeps its heading');
  h.assert.noErrors(page);
};

cases['old saved work opens: new settings take their defaults and the questions stay'] = async ({ browser, base, h }) => {
  const page = await preview(browser, base, h);
  const r = await page.evaluate(() => {
    const M = window.LE.mini, def = M.get('questionpaper');
    const old = { paper: 'a4', school: 'Old School', header: 'boxed', numStyle: 'q', border: true, sections: [{ title: 'A', note: '', questions: [{ type: 'mcq', text: 'Q?', options: ['x', 'y'], marks: 1, lines: 0, answer: 'A' }] }] };
    const s = M.clean(def, old);
    return { school: s.school, header: s.header, num: s.numStyle, sec: s.secStyle, lines: s.lineStyle, frame: s.frame, look: s.look, q: s.sections[0].questions[0].text, bad: M.clean(def, { header: 'nonsense', look: 'nope', secStyle: 7 }).header };
  });
  h.assert.equal([r.school, r.header, r.num, r.q].join('|'), 'Old School|boxed|q|Q?', 'what was saved is kept');
  h.assert.equal([r.sec, r.lines, r.frame, r.look].join('|'), 'centre|lines|line|', 'new choices start as the classic paper');
  h.assert.equal(r.bad, 'classic', 'an unknown heading style falls back to the classic one');
  h.assert.noErrors(page);
};

cases['carry: another template keeps what the person changed and takes the new layout; an untouched sample gives way'] = async ({ browser, base, h }) => {
  const page = await preview(browser, base, h);
  const r = await page.evaluate(() => {
    const M = window.LE.mini, def = M.get('questionpaper');
    const prev = M.templateSpec(def, 'unit-test'), next = M.templateSpec(def, 'pop-maths');
    const untouched = def.carry(prev, next, { from: 'unit-test', to: 'pop-maths' });
    const mine = M.clone(prev);
    mine.school = 'Hilltop School'; mine.sections[0].questions[0].text = 'My own question?'; mine.answerKey = true;
    const kept = M.clean(def, def.carry(mine, next, { from: 'unit-test', to: 'pop-maths' }));
    const hi = M.clone(M.templateSpec(def, 'hindi-paper')); hi.sections[0].note = 'अपठित गद्यांश पढ़िए';
    const toEn = M.clean(def, def.carry(hi, M.templateSpec(def, 'minimal-physics'), { from: 'hindi-paper', to: 'minimal-physics' }));
    return { same: untouched === next, school: kept.school, q: kept.sections[0].questions[0].text, key: kept.answerKey, exam: kept.exam, look: kept.look, header: kept.header, hiFont: toEn.font, hiLang: toEn.lang, hiQ: toEn.sections[0].title };
  });
  h.assert(r.same, 'an untouched sample gives way to the new template as it is');
  h.assert.equal(r.school + '|' + r.q + '|' + r.key, 'Hilltop School|My own question?|true', 'the changed school, questions and answer key are kept');
  h.assert.equal(r.exam, 'My Maths Test', 'what was not changed comes from the new template');
  h.assert.equal(r.look + '|' + r.header, 'colour-pop|card', 'the new layout and style come in');
  h.assert.equal(r.hiLang + '|' + r.hiQ, 'hi|खंड क', 'a Hindi paper keeps its language and questions');
  h.assert(/Devanagari/.test(r.hiFont), 'and a Devanagari font (' + r.hiFont + ')');
  h.assert.noErrors(page);
};

cases['styles: every style dresses every part, with long text, and nothing leaves the page'] = async ({ browser, base, h }) => {
  const page = await preview(browser, base, h);
  const bad = await page.evaluate(async () => {
    const M = window.LE.mini, def = M.get('questionpaper'), out = [];
    const looks = ['', 'colour-pop', 'comic', 'notebook', 'gradient', 'watercolour', 'editorial', 'minimal', 'japanese', 'marble', 'paper', 'origami'];
    const combos = [
      { header: 'banner', secStyle: 'band', numStyle: 'circle', optStyle: 'bubble', marksStyle: 'pill', answerLines: true, lineStyle: 'box' },
      { header: 'card', secStyle: 'pill', numStyle: 'box', optStyle: 'ka', marksStyle: 'words', answerLines: true, lineStyle: 'grid', border: true, frame: 'round', columns: 'two' },
      { header: 'compact', secStyle: 'line', numStyle: 'paren', optStyle: 'Adot', marksStyle: 'bracket', answerLines: true, lineStyle: 'dots', paper: 'a5', answerKey: true }
    ];
    const long = 'A much longer name than anyone would type for a school, with a second clause that keeps going on and on';
    for (const look of looks) {
      for (let ci = 0; ci < combos.length; ci++) {
        let s = M.templateSpec(def, ci === 1 ? 'english-passage' : 'unit-test');
        Object.assign(s, combos[ci], { school: long, exam: long, tagline: long, subject: 'Science and a long subject name', klass: 'Class VIII, Section B and C' });
        if (look) Object.assign(s, M.lookPatch(def, s, look));
        const r = await M.render('questionpaper', s);
        r.pages.forEach((pg, i) => {
          M.sandbox().appendChild(pg);
          const tag = (look || 'original') + ' ' + ci + ' page ' + (i + 1);
          if (pg.scrollHeight > pg.clientHeight + 1 || pg.scrollWidth > pg.clientWidth + 1) out.push(tag + ': larger than the page');
          pg.querySelectorAll('.mp-body').forEach((b) => { if (M.over(b)) out.push(tag + ': a body overflows'); });
          const pr = pg.getBoundingClientRect();
          pg.querySelectorAll('.qp-school, .qp-exam, .qp-chip, .qp-badge, .qp-sec-title, .qp-opt, .qp-match').forEach((n) => { const q = n.getBoundingClientRect(); if (q.width && (q.right > pr.right + 1 || q.left < pr.left - 1)) out.push(tag + ': ' + n.className + ' leaves the page'); });
          if (look && !pg.classList.contains('mp-look-' + look)) out.push(tag + ': the style class is missing');
          pg.remove();
        });
      }
    }
    return out;
  });
  h.assert.equal(bad.slice(0, 8).join('; '), '', bad.length + ' problems');
  h.assert.noErrors(page);
};

cases['templates: classic first, colourful and refined papers in their styles, all keep to the page'] = async ({ browser, base, h }) => {
  const page = await preview(browser, base, h);
  const r = await page.evaluate(() => {
    const def = window.LE.mini.get('questionpaper');
    return { first: def.templates[0].id, groups: def.templates.map((t) => t.group), looks: def.templates.map((t) => (t.spec && t.spec.look) || ''), n: def.templates.length, names: def.templates.map((t) => t.name).join('|') };
  });
  h.assert.equal(r.first, 'unit-test', 'the classic unit test is still first');
  h.assert(r.n >= 24, 'at least 24 templates (' + r.n + ')');
  h.assert.equal(r.looks.slice(0, 13).filter(Boolean).length, 0, 'the classic papers have no style');
  ['colour-pop', 'comic', 'notebook', 'gradient', 'watercolour', 'editorial', 'minimal', 'japanese', 'marble', 'paper', 'origami'].forEach((l) => h.assert(r.looks.includes(l), 'a template in ' + l));
  h.assert(r.groups.includes('Colourful papers') && r.groups.includes('Refined papers'), 'the two new shelves');
  h.assert(!/—/.test(r.names), 'no em dash in a template name');
  h.assert.noErrors(page);
};

async function studio(browser, base, h, size) {
  const page = await h.open(browser, base, APP, size || 'desktop');
  await page.waitForFunction(() => window.LEMiniLab && window.LEMiniLab.state && window.LEMiniLab.state().pages > 0, null, { timeout: 30000 });
  await page.evaluate(() => window.LEMiniLab.flush());
  return page;
}
const spec = (page) => page.evaluate(() => window.LEMiniLab.state().spec);

cases['layouts: picking one in the wizard or the settings keeps the questions, and Undo brings the old look back'] = async ({ browser, base, h }) => {
  const page = await studio(browser, base, h);
  const before = await spec(page);
  await page.evaluate(() => window.LEMiniLab.wizard('layout'));
  await page.waitForSelector('.mw-step .ms-tile');
  h.assert((await page.locator('.mw-step .ms-tile').count()) >= 20, 'the layouts are shown as pictures');
  h.assert.equal(await page.locator('.mw-step .ms-tile[aria-checked="true"]').count(), 1, 'the paper\'s own layout is marked');
  await page.locator('.mw-step .ms-tile', { hasText: 'Comic science quiz' }).click();
  await page.waitForTimeout(400);
  await page.evaluate(() => window.LEMiniLab.flush());
  let s = await spec(page);
  h.assert.equal(s.look, 'comic', 'the layout\'s style is on');
  h.assert.equal(s.header, 'banner', 'and its heading');
  h.assert.equal(JSON.stringify(s.sections), JSON.stringify(before.sections), 'the questions are the same');
  h.assert.equal(s.school + '|' + s.exam, before.school + '|' + before.exam, 'the heading words are the same');
  await page.evaluate(() => window.LEMiniLab.closeWizard());
  await page.evaluate(() => window.LEMiniLab.undo());
  await page.evaluate(() => window.LEMiniLab.flush());
  s = await spec(page);
  h.assert.equal(s.look + '|' + s.header, before.look + '|' + before.header, 'one Undo brings the old look back');
  h.assert.noErrors(page);
};

cases['edit on the page: the heading, questions, options and section titles can be typed in place'] = async ({ browser, base, h }) => {
  const page = await studio(browser, base, h);
  const marks = await page.evaluate(() => [...document.querySelectorAll('.ms-sheet .mp-page [data-ed]')].map((n) => n.getAttribute('data-ed')));
  ['school', 'exam', 'subject', 'time', 'klass', 'date', 'instructions.0', 'sections.0.title', 'sections.0.note', 'sections.0.questions.0.text', 'sections.0.questions.0.options.0', 'sections.0.questions.0.marks'].forEach((k) => h.assert(marks.includes(k), 'marked: ' + k));
  const q = page.locator('.ms-sheet .mp-page [data-ed="sections.0.questions.1.text"]').first();
  await q.scrollIntoViewIfNeeded();
  await q.click();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('Which process loosens the soil?');
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(300);
  await page.evaluate(() => window.LEMiniLab.flush());
  h.assert.equal((await spec(page)).sections[0].questions[1].text, 'Which process loosens the soil?', 'a question typed on the page');
  const o = page.locator('.ms-sheet .mp-page [data-ed="sections.0.questions.1.options.2"]').first();
  await o.click();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('weeding out');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  await page.evaluate(() => window.LEMiniLab.flush());
  h.assert.equal((await spec(page)).sections[0].questions[1].options[2], 'weeding out', 'an option typed on the page');
  h.assert.noErrors(page);
};

cases['wizard: nine calm steps, the AI step reads an answer and fills the paper'] = async ({ browser, base, h }) => {
  const page = await studio(browser, base, h);
  await page.evaluate(() => window.LEMiniLab.wizard());
  await page.waitForSelector('.mw-title');
  const st = await page.evaluate(() => window.LEMiniLab.state().wizard);
  h.assert.equal(st.count, 9, 'nine steps');
  await page.evaluate(() => window.LEMiniLab.wizard('import'));
  await page.waitForSelector('.mw-prompt');
  const prompt = await page.inputValue('.mw-prompt');
  h.assert(/Reply with only the paper/.test(prompt), 'the prompt is shown');
  await page.fill('.mw-paste', REPLIES.chatgpt);
  await page.waitForFunction(() => /Found 6 questions/.test(document.querySelector('.mw-found').textContent));
  await page.click('.mw-replace');
  await page.waitForTimeout(400);
  await page.evaluate(() => window.LEMiniLab.flush());
  const s = await spec(page);
  h.assert.equal(s.sections.length, 3, 'the paper has the three sections from the answer');
  h.assert.equal(s.sections[0].questions[0].text, 'Which of these is a kharif crop?', 'the first question');
  await page.evaluate(() => window.LEMiniLab.wizard('arrange'));
  await page.waitForSelector('.mw-step .ms-tile img');
  h.assert((await page.locator('.mw-step .ms-tiles.is-pics').count()) >= 5, 'the layout choices are menus with pictures');
  h.assert.noErrors(page);
};

['phone', 'small'].forEach((size) => {
  cases['phones (' + size + '): the wizard and the page fit, and a question can be tapped and typed'] = async ({ browser, base, h }) => {
    const page = await studio(browser, base, h, size);
    const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    h.assert(await fits(), 'no sideways scroll');
    await page.evaluate(() => window.LEMiniLab.wizard('layout'));
    await page.waitForSelector('.mw-step .ms-tile');
    h.assert(await fits(), 'no sideways scroll in the wizard');
    const small = await page.evaluate(() => [...document.querySelectorAll('.mw-step .ms-tile, .mw-foot button')].filter((b) => b.getBoundingClientRect().height < 44 && b.offsetParent).length);
    h.assert.equal(small, 0, 'tiles and buttons are at least 44 px tall');
    await page.evaluate(() => window.LEMiniLab.closeWizard());
    const n = page.locator('.ms-sheet .mp-page [data-ed="school"]').first();
    await n.scrollIntoViewIfNeeded();
    await n.tap();
    await page.keyboard.press('Control+A');
    await page.keyboard.type('Hilltop School');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    await page.evaluate(() => window.LEMiniLab.flush());
    h.assert.equal((await spec(page)).school, 'Hilltop School', 'the school name typed on the page');
    h.assert.noErrors(page);
  };
});

module.exports = cases;
