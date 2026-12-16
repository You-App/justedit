'use strict';
/* Worksheet maker (assets/js/mini/worksheet.js): the reader for exercises written by an AI assistant (replies in the
   ways ChatGPT, Gemini and Grok answer), old saved work with the sheet's own "look" opening as before, every allowed
   design style on a topic sheet and a drill, and the studio: wizard, typing on the page, the AI step, phones. */
const cases = {};
const LAB = '/scripts/mini/preview.html';

async function lab(browser, base, h) {
  const page = await h.open(browser, base, LAB, 'desktop');
  await page.waitForFunction(() => window.MiniPreview && window.LE && window.LE.mini);
  await page.evaluate(() => window.LE.mini.load('worksheet'));
  return page;
}
const parse = (page, text) => page.evaluate((t) => { try { return window.LE.mini.get('worksheet').ai.parse(t); } catch (e) { return { error: e.message }; } }, text);
const kinds = (r) => r.patch.sections.map((s) => s.type + ':' + s.items.length).join(' ');

/* ChatGPT keeps to the format it is given, with a friendly line before and after. */
const CHATGPT = `Sure! Here's a worksheet on plants for Class 3:

TITLE: Plants Around Us
INSTRUCTIONS: Read each question carefully and answer in the space given.

[BLANKS] Fill in the blanks
1. Plants make their food in the _leaves_.
2. The _roots_ hold a plant in the soil.
3. A seed grows into a new _plant_.

[MATCH] Match the columns
1. Root | grows under the ground
2. Flower | turns into a fruit
3. Leaf | makes food for the plant

[TRUE-FALSE] True or false
1. All plants have flowers. | False
2. A cactus needs very little water. | True

[CHOICE] Choose the right answer
1. Which part of a plant makes seeds? | root | stem | flower* | leaf
2. What do plants give out? | smoke | oxygen* | sand | salt

[SHORT] Answer these questions
1. Why do plants need sunlight? | They use sunlight to make their food.

Let me know if you'd like an answer key!`;

/* Gemini: markdown headings with marks, blanks as lines with the answer in brackets, options on their own lines and an
   "Answer:" line, then an answer key it was told not to write. */
const GEMINI = `## Worksheet: The Water Cycle (Class 4)

**Instructions:** Answer all the questions.

### Section A: Fill in the Blanks (4 × 1 = 4 marks)

1. The sun heats water and turns it into ________. (vapour)
2. Water vapour cools and forms ________. (clouds)
3. Water falling from clouds is called **rain**.

### Section B: True or False

1. Clouds are made of tiny drops of water. **True**
2. The water cycle stops at night. – False

### Section C: Multiple Choice Questions

1. What is it called when water turns into vapour?
   a) Condensation
   b) Evaporation
   c) Precipitation
   d) Collection
   **Answer: b**
2. Where does most rain water finally go?
   (a) the sea (b) the sky (c) the sun (d) the moon
   Answer: (a) the sea

### Section D: Answer in One Word

1. What do we call water that falls as ice balls? (Answer: hail)

---

### Answer Key
A. 1. vapour 2. clouds
B. 1. True 2. False`;

/* Grok: bold numbered headings, a markdown table for matching, bold answers, Windows line ends. */
const GROK = ['Alright, here is your worksheet!', '', '**1. Match the Following:**', '',
  '| Column A | Column B |', '|---|---|', '| Sun | gives us light and heat |', '| Moon | travels around the Earth |', '| Comet | an icy ball with a tail |', '',
  '**2. Unscramble the Words**', '- tlpane (planet)', '- rats (star)', '- moon', '',
  '**3. Short Answer Questions:**', 'Q1: Why do we have day and night?', 'A: Because the Earth spins.', 'Q2. Why is Mars called the red planet?', '',
  'Hope this helps your students!'].join('\r\n');

/* Hindi, with tags kept in English as the prompt asks. */
const HINDI = `शीर्षक: पौधे
निर्देश: सभी प्रश्नों के उत्तर दीजिए।

[BLANKS] रिक्त स्थान भरिए
1. पौधे अपना भोजन _पत्तियों_ में बनाते हैं।
2. जड़ें पौधे को _मिट्टी_ में पकड़े रखती हैं।

[TRUE-FALSE] सही या गलत
1. सभी पौधों पर फूल होते हैं। | गलत
2. कैक्टस को बहुत कम पानी चाहिए। | सही

[CHOICE] सही उत्तर चुनिए
1. बीज कौन बनाता है? | जड़ | तना | फूल* | पत्ती`;

cases['ai: a ChatGPT reply in the asked-for format is read whole, chatter ignored'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const r = await parse(page, CHATGPT);
  h.assert(!r.error, 'no error (' + r.error + ')');
  h.assert.equal(kinds(r), 'blanks:3 match:3 tf:2 choice:2 short:1', 'every exercise and question');
  h.assert.equal(r.count, 11, 'eleven questions');
  h.assert.equal(r.patch.kind, 'topic', 'the sheet becomes a topic sheet');
  h.assert.equal(r.patch.title, 'Plants Around Us', 'the title');
  h.assert(/Read each question/.test(r.patch.instruction), 'the instruction');
  const s = r.patch.sections;
  h.assert.equal(s[0].items[0].q, 'Plants make their food in the _leaves_.', 'blanks keep the hidden word');
  h.assert.equal(s[1].items[2].q + ' / ' + s[1].items[2].a, 'Leaf / makes food for the plant', 'a pair');
  h.assert.equal(s[2].items[0].a, 'False', 'true or false');
  h.assert.equal(s[3].items[0].opts.join(','), 'root,stem,flower,leaf', 'choices without the star');
  h.assert.equal(s[3].items[0].a, 'flower', 'the starred choice is the answer');
  h.assert.equal(s[4].items[0].a, 'They use sunlight to make their food.', 'a model answer');
  h.assert.equal(r.summary, 'Found 11 questions in 5 exercises.', 'the summary');
  h.assert.noErrors(page);
};

cases['ai: a Gemini reply with markdown, bracketed answers, options on their own lines and an answer key'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const r = await parse(page, GEMINI);
  h.assert(!r.error, 'no error (' + r.error + ')');
  h.assert.equal(kinds(r), 'blanks:3 tf:2 choice:2 oneword:1', 'sections from the headings, the answer key left out (' + kinds(r) + ')');
  const s = r.patch.sections;
  h.assert.equal(s[0].items[0].q, 'The sun heats water and turns it into _vapour_.', 'a line of underscores takes the answer in brackets');
  h.assert.equal(s[0].items[2].q, 'Water falling from clouds is called _rain_.', 'a bold word becomes the hidden word');
  h.assert.equal(s[0].heading, 'Fill in the Blanks', 'the heading without "Section A" and the marks');
  h.assert.equal(s[1].items.map((i) => i.a).join(','), 'True,False', 'bold and dashed true or false answers');
  h.assert.equal(s[1].items[0].q, 'Clouds are made of tiny drops of water.', 'the statement keeps its full stop');
  h.assert.equal(s[2].items[0].opts.join(','), 'Condensation,Evaporation,Precipitation,Collection', 'options on their own lines');
  h.assert.equal(s[2].items[0].a, 'Evaporation', 'Answer: b picks the second option');
  h.assert.equal(s[2].items[1].opts.length + ':' + s[2].items[1].a, '4:the sea', 'inline (a) (b) options and a lettered answer');
  h.assert.equal(s[3].items[0].q + ' / ' + s[3].items[0].a, 'What do we call water that falls as ice balls? / hail', 'an answer in brackets');
  h.assert.equal(r.patch.title, 'The Water Cycle (Class 4)', 'the markdown heading names the sheet');
  h.assert.equal(r.patch.instruction, 'Answer all the questions.', 'a bold label is still read');
  h.assert.noErrors(page);
};

cases['ai: a Grok reply with a table, jumbled words, Q and A lines and Windows line ends'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const r = await parse(page, GROK);
  h.assert(!r.error, 'no error (' + r.error + ')');
  h.assert.equal(kinds(r), 'match:3 unscramble:3 short:2', 'three exercises (' + kinds(r) + ')');
  const s = r.patch.sections;
  h.assert.equal(s[0].items.map((i) => i.q).join(','), 'Sun,Moon,Comet', 'table rows, the header row left out');
  h.assert.equal(s[1].items.map((i) => i.q).join(','), 'planet,star,moon', 'the right spelling of a jumbled word');
  h.assert.equal(s[2].items[0].a, 'Because the Earth spins.', 'an A: line answers the question above it');
  h.assert.equal(s[2].items[1].q, 'Why is Mars called the red planet?', 'Q2. is a question too');
  h.assert.noErrors(page);
};

cases['ai: a JSON block, Hindi, numbered lines with no headings, and nothing at all'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  let r = await parse(page, 'Here you go:\n```json\n{"title":"Shapes","sections":[{"type":"choice","heading":"Pick one","items":[{"question":"How many sides has a triangle?","options":["2","3","4"],"answer":"3"}]},{"type":"true_false","items":[{"statement":"A square has four corners.","answer":true}]}]}\n```');
  h.assert(!r.error && kinds(r) === 'choice:1 tf:1', 'a JSON block (' + (r.error || kinds(r)) + ')');
  h.assert.equal(r.patch.sections[0].items[0].a + '|' + r.patch.sections[1].items[0].a, '3|True', 'answers from JSON');
  r = await parse(page, HINDI);
  h.assert(!r.error && kinds(r) === 'blanks:2 tf:2 choice:1', 'Hindi with English tags (' + (r.error || kinds(r)) + ')');
  h.assert.equal(r.patch.title, 'पौधे', 'a Hindi title line');
  h.assert.equal(r.patch.sections[0].items[0].q, 'पौधे अपना भोजन _पत्तियों_ में बनाते हैं।', 'Hindi blanks');
  h.assert.equal(r.patch.sections[1].items.map((i) => i.a).join(','), 'False,True', 'सही and गलत become True and False');
  h.assert.equal(r.patch.sections[1].heading, 'सही या गलत', 'the heading stays in Hindi');
  h.assert.equal(r.patch.sections[2].items[0].a, 'फूल', 'the starred Hindi choice');
  r = await parse(page, '1. The Sun is a star. | True\n2. Plants make food in the _leaves_.\n3. What is H2O? | water');
  h.assert(!r.error && r.count === 3, 'numbered lines with no headings are still read (' + (r.error || kinds(r)) + ')');
  r = await parse(page, 'I am sorry, I cannot help with that.');
  h.assert(r.error && /No exercises were found/.test(r.error), 'plain words when nothing could be read (' + r.error + ')');
  h.assert.noErrors(page);
};

cases['ai: the prompt asks for the topic, class, language and each kind of exercise'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const p = await page.evaluate(() => { const d = window.LE.mini.get('worksheet'); return d.ai.prompt(window.LE.mini.clean(d, { subject: 'Science' }), { topic: 'Plants', klass: 'Class 3', lang: 'Hindi', blanks: 5, match: 0, tf: 3, choice: 2, oneword: 0, short: 1, unscramble: 0, passage: true }); });
  ['Topic: Plants', 'Subject: Science', 'Class: Class 3', 'Language: Hindi', '- 5 fill in the blanks', '- 3 true or false', '- 2 questions with choices', '[PASSAGE]', '[BLANKS]', '[TRUE-FALSE]', '[CHOICE]', '[SHORT]', 'Reply with only the worksheet in this format.']
    .forEach((x) => h.assert(p.includes(x), 'the prompt has "' + x + '"'));
  h.assert(!p.includes('[MATCH]') && !p.includes('[UNSCRAMBLE]'), 'kinds asked for 0 times are left out');
  h.assert(!/\u2014/.test(p), 'no em dash in the prompt');
  /* the example answer reads cleanly */
  const ex = await page.evaluate(() => { const d = window.LE.mini.get('worksheet'); return d.ai.parse(d.ai.example); });
  h.assert(ex.count >= 10, 'the example answer is read (' + ex.count + ')');
  h.assert.noErrors(page);
};

cases['old work: a saved sheet with look "band" opens with the colour band, as before'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const r = await page.evaluate(async () => {
    const M = window.LE.mini, d = M.get('worksheet');
    const old = { title: 'Five-minute challenge', look: 'band', accent: '#BE123C', count: 12 };
    const cleaned = M.clean(d, old);
    const a = await M.render('worksheet', old), b = await M.render('worksheet', { title: 'Five-minute challenge', headLook: 'band', accent: '#BE123C', count: 12 });
    const frame = await M.render('worksheet', { look: 'frame' });
    const pg = a.pages[0], t = pg.querySelector('.ws-title');
    return { look: cleaned.look, head: cleaned.headLook, cls: pg.className, styled: pg.classList.contains('mp-look'), color: t.style.color, same: a.pages.map((p) => p.outerHTML).join('') === b.pages.map((p) => p.outerHTML).join(''),
      frame: !!frame.pages[0].querySelector('.ws-frame'), again: JSON.stringify(M.clean(d, cleaned)) === JSON.stringify(cleaned) };
  });
  h.assert.equal(r.look + '|' + r.head, '|band', 'clean moves the old value to headLook and clears look');
  h.assert(/ws-look-band/.test(r.cls) && !r.styled, 'the page has the colour band and no design style (' + r.cls + ')');
  h.assert(r.color === 'rgb(255, 255, 255)', 'the title reads on the band (' + r.color + ')');
  h.assert(r.same, 'exactly the pages a headLook of band draws');
  h.assert(r.frame, 'an old "frame" opens with its border');
  h.assert(r.again, 'clean is stable');
  h.assert.noErrors(page);
};

cases['styles: every allowed style draws a topic sheet and a drill that stay on the page, on A4, A5 and Letter'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const r = await page.evaluate(async () => {
    const M = window.LE.mini, d = M.get('worksheet'), bad = [], ids = M.styles(d).map((s) => s.id);
    for (const id of ids) {
      for (const [kind, paper] of [['topic', 'a4'], ['maths', 'a4'], ['topic', 'a5'], ['maths', 'letter']]) {
        const spec = M.clean(d, { kind, paper, look: id, school: 'Greenfield Public School', klass: 'Class 3', subject: 'Science', title: 'Plants around us', size: kind === 'topic' ? 13 : 17 });
        const out = await M.render('worksheet', spec);
        out.pages.forEach((pg, i) => {
          M.sandbox().appendChild(pg);
          const tag = id + ' ' + kind + ' ' + paper + ' p' + (i + 1) + ': ';
          if (!pg.classList.contains('mp-look-' + id)) bad.push(tag + 'no style');
          if (pg.scrollHeight > pg.clientHeight + 1 || pg.scrollWidth > pg.clientWidth + 1) bad.push(tag + 'bigger than the page');
          pg.querySelectorAll('.mp-body').forEach((b) => { if (M.over(b)) bad.push(tag + 'the body overflows'); });
          pg.querySelectorAll('.ws-row, .ws-ti').forEach((row) => { if (row.scrollWidth > row.clientWidth + 2) bad.push(tag + 'a row is too wide'); });
          const t = pg.querySelector('.ws-title');
          if (t && i === 0 && parseFloat(t.style.fontSize) < (paper === 'a5' ? 14 : 18)) bad.push(tag + 'the title shrank to ' + t.style.fontSize);
          pg.remove();
        });
      }
    }
    return { ids, bad };
  });
  h.assert.equal(r.ids.join(','), 'colour-pop,comic,notebook,editorial,minimal,japanese,origami,watercolour,paper', 'the styles that suit a worksheet');
  h.assert.equal(r.bad.join('; '), '', 'every page is whole');
  h.assert.noErrors(page);
};

cases['topic sheet: marks for typing on the page, an answer key by exercise, the same pages for the same spec'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const r = await page.evaluate(async () => {
    const M = window.LE.mini, d = M.get('worksheet'), spec = M.templateSpec(d, 'plants-pop');
    const a = await M.render('worksheet', spec), b = await M.render('worksheet', spec);
    const marks = [...a.pages[0].querySelectorAll('[data-ed]')].map((n) => n.getAttribute('data-ed'));
    const key = a.pages[a.pages.length - 1];
    return { marks, n: a.pages.length, key: [...key.querySelectorAll('.ws-key-h')].map((x) => x.textContent), keyText: key.textContent, same: a.pages.map((p) => p.outerHTML).join('') === b.pages.map((p) => p.outerHTML).join('') };
  });
  ['title', 'klass', 'subject', 'instruction', 'sections.0.heading', 'sections.0.items.0.q', 'sections.1.items.0.q', 'sections.3.items.0.opts.2'].forEach((p) => h.assert(r.marks.includes(p), 'the page marks ' + p));
  h.assert(r.marks.some((m) => /^sections\.1\.items\.\d\.a$/.test(m)), 'the right side of a pair is marked at its own place');
  h.assert.equal(r.n, 2, 'the first template is one page and its answer key');
  h.assert.equal(r.key.join(' | '), 'A. Fill in the blanks | B. Match the columns | C. True or false? Ring the tick or the cross | D. Choose the right answer', 'the key is headed by exercise');
  h.assert(/leaves/.test(r.keyText) && /c\) flower/.test(r.keyText) && /False/.test(r.keyText), 'and holds the answers');
  h.assert(r.same, 'the same spec gives the same pages');
  h.assert.noErrors(page);
};

/* ---------- the studio ---------- */
async function studio(browser, base, h, vp) {
  const page = await h.open(browser, base, '/worksheet-maker/', vp || 'desktop');
  await page.waitForFunction(() => window.LEMiniLab);
  await page.evaluate(() => window.LEMiniLab.ready.then(() => window.LEMiniLab.flush()));
  await page.waitForSelector('.ms[data-state="ready"] .ms-sheet .mp-page');
  return page;
}
const state = (page) => page.evaluate(() => window.LEMiniLab.state());
const settled = (page) => page.evaluate(() => new Promise((r) => setTimeout(r, 220)).then(() => window.LEMiniLab.flush())).then(() => page.waitForTimeout(80));

cases['studio: the first sheet is the colourful topic sheet, the wizard has its eight steps and the AI step fills the sheet'] = async ({ browser, base, h }) => {
  const page = await studio(browser, base, h);
  let s = await state(page);
  h.assert.equal(s.template, 'plants-pop', 'a first visit opens the striking first template');
  h.assert.equal(s.spec.look, 'colour-pop', 'in its design style');
  await page.click('.ms-wiz');
  await page.waitForSelector('.ms.is-wizard .mw-title');
  const w = (await state(page)).wizard;
  h.assert(w && w.count === 8 && w.kind === 'profile', 'eight steps from the school profile (' + JSON.stringify(w) + ')');
  await page.evaluate(() => window.LEMiniLab.wizard('style'));
  h.assert.equal(await page.locator('.mw-form .ms-look').count(), 10, 'Original and the nine styles as pictures');
  await page.evaluate(() => window.LEMiniLab.wizard('import'));
  await page.waitForSelector('.mw-prompt');
  await page.fill('.mw-form [data-f="topic"] input', 'Our solar system');
  const prompt = await page.inputValue('.mw-prompt');
  h.assert(/Topic: Our solar system/.test(prompt) && /\[CHOICE\]/.test(prompt), 'the prompt follows the answers');
  await page.fill('.mw-paste', GEMINI);
  await page.waitForFunction(() => /Found 8 questions in 4 exercises/.test(document.querySelector('.mw-found').textContent));
  await page.click('.mw-replace');
  s = await state(page);
  h.assert(s.spec.kind === 'topic' && s.spec.sections.length === 4 && s.spec.sections[2].items[0].a === 'Evaporation', 'Replace puts the exercises on the sheet');
  await settled(page);
  h.assert(/Evaporation/.test(await page.textContent('.ms-sheet')), 'the page shows them');
  await page.keyboard.press('Escape');
  h.assert.noErrors(page);
};

cases['studio: a question, a choice and the title are typed on the page, each one Undo step'] = async ({ browser, base, h }) => {
  const page = await studio(browser, base, h);
  const q = page.locator('.ms-sheet [data-ed="sections.2.items.1.q"]');
  await q.click();
  await page.keyboard.press('Control+a');
  await page.keyboard.type('Some plants eat insects.');
  await page.keyboard.press('Enter');
  let s = await state(page);
  h.assert.equal(s.spec.sections[2].items[1].q, 'Some plants eat insects.', 'a question changes at its own path');
  await settled(page);
  const opt = page.locator('.ms-sheet [data-ed="sections.3.items.0.opts.1"]');
  await opt.click();
  await page.keyboard.press('Control+a');
  await page.keyboard.type('branch');
  await page.keyboard.press('Enter');
  s = await state(page);
  h.assert.equal(s.spec.sections[3].items[0].opts[1], 'branch', 'a choice changes');
  await settled(page);
  await page.locator('.ms-sheet [data-ed="title"]').click();
  await page.keyboard.press('End');
  await page.keyboard.type(' and trees');
  await page.keyboard.press('Enter');
  h.assert.equal((await state(page)).spec.title, 'Plants around us and trees', 'the title changes');
  await page.click('.ms-undo');
  h.assert.equal((await state(page)).spec.title, 'Plants around us', 'one Undo takes the title back');
  h.assert.equal((await state(page)).spec.sections[3].items[0].opts[1], 'branch', 'and only the title');
  h.assert.noErrors(page);
};

for (const [vp, w, hgt] of [['phone', 390, 844], ['small', 360, 740]]) {
  cases['phone ' + w + ': the wizard, the page in view, typing on the page, no sideways scroll'] = async ({ browser, base, h }) => {
    const page = await studio(browser, base, h, vp);
    await page.setViewportSize({ width: w, height: hgt });
    await settled(page);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    h.assert(wide <= 1, 'no sideways scroll (' + wide + ')');
    await page.evaluate(() => window.LEMiniLab.wizard('about'));
    await page.waitForSelector('.ms.is-wizard .mw-form [data-f="title"] input');
    const r = await page.evaluate(() => {
      const pg = document.querySelector('.ms-sheet .mp-page').getBoundingClientRect(), inp = document.querySelector('.mw-form [data-f="title"] input');
      const small = [...document.querySelectorAll('.mw-foot button, .mw-close')].filter((b) => b.getBoundingClientRect().height < 43.5).length;
      return { pageTop: pg.top, pageH: pg.height, font: parseFloat(getComputedStyle(inp).fontSize), small, wide: document.documentElement.scrollWidth - window.innerWidth };
    });
    h.assert(r.pageH > 60 && r.pageTop < hgt * 0.6, 'the live page stays in view above the step (' + JSON.stringify(r) + ')');
    h.assert(r.font >= 16, 'text boxes are 16 px, so the phone does not zoom');
    h.assert.equal(r.small, 0, 'Back, Next and Close are at least 44 px tall');
    h.assert(r.wide <= 1, 'no sideways scroll in the wizard');
    await page.click('.mw-close');
    await page.waitForFunction(() => !document.querySelector('.ms.is-wizard'));
    const t = page.locator('.ms-sheet [data-ed="title"]').first();
    await t.scrollIntoViewIfNeeded();
    await t.tap();
    h.assert.equal(await t.getAttribute('contenteditable'), 'plaintext-only', 'a tap on the title types on the page');
    await page.keyboard.press('End');
    await page.keyboard.type('!');
    await page.keyboard.press('Enter');
    h.assert.equal((await state(page)).spec.title, 'Plants around us!', 'and Enter keeps it');
    h.assert.noErrors(page);
  };
}

module.exports = cases;
