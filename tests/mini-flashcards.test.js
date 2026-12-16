'use strict';
/* Flashcard maker (assets/js/mini/flashcards.js): the reader for cards written by an AI assistant (replies in the ways
   ChatGPT, Gemini and Grok answer), every allowed design style on a two-sided set (cards dressed, sheets still lined
   up), typing a front and a back on the page, and the studio: wizard, AI step, phones. */
const cases = {};
const LAB = '/scripts/mini/preview.html';

async function lab(browser, base, h) {
  const page = await h.open(browser, base, LAB, 'desktop');
  await page.waitForFunction(() => window.MiniPreview && window.LE && window.LE.mini);
  await page.evaluate(() => window.LE.mini.load('flashcards'));
  return page;
}
const parse = (page, text) => page.evaluate((t) => { try { return window.LE.mini.get('flashcards').ai.parse(t); } catch (e) { return { error: e.message }; } }, text);
const pairs = (r) => r.patch.cards.map((c) => c.front + '=' + c.back).join('; ');

/* ChatGPT: the asked-for format with a line before and after */
const CHATGPT = `Here are 4 flashcards on the water cycle for Class 4:

Evaporation | When a liquid turns into a gas, like a puddle drying in the sun.
Condensation | When water vapour cools and turns back into drops.
Precipitation | Water that falls from clouds as rain, snow or hail. | weather word
Collection | Water gathering in rivers, lakes and seas.

Let me know if you want more!`;

/* Gemini: numbered, bold terms with a colon, then a markdown table in a second part */
const GEMINI = `**Flashcards: Space**

1. **Planet:** A large round world that travels around a star.
2. **Comet** - A ball of ice and dust with a long glowing tail.
3. **Orbit** – The curved path of one object around another.

| Term | Definition |
|------|------------|
| Galaxy | A huge group of stars, gas and dust. |
| Gravity | The force that pulls things together. |`;

/* Grok: Front and Back on two lines, Q and A pairs, Windows line ends */
const GROK = ['Sure thing! Your cards:', '', 'Front: Konnichiwa', 'Back: Hello', '', 'Front: Arigatou', 'Back: Thank you', '',
  'Q: What is 7 × 8?', 'A: 56', 'Question 2: What is 9 × 6? Answer: 54', '', 'Good luck with your practice!'].join('\r\n');

cases['ai: a ChatGPT reply in the asked-for format, with a hint on one card'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const r = await parse(page, CHATGPT);
  h.assert(!r.error, 'no error (' + r.error + ')');
  h.assert.equal(r.count, 4, 'four cards');
  h.assert.equal(r.patch.cards[0].front, 'Evaporation', 'the front');
  h.assert.equal(r.patch.cards[0].back, 'When a liquid turns into a gas, like a puddle drying in the sun.', 'the back');
  h.assert.equal(r.patch.cards[2].note, 'weather word', 'a third part is the small line under the front');
  h.assert.equal(r.summary, 'Found 4 cards.', 'the summary');
  h.assert.noErrors(page);
};

cases['ai: a Gemini reply with bold terms, colons, dashes and a table'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const r = await parse(page, GEMINI);
  h.assert(!r.error, 'no error (' + r.error + ')');
  h.assert.equal(pairs(r), 'Planet=A large round world that travels around a star.; Comet=A ball of ice and dust with a long glowing tail.; Orbit=The curved path of one object around another.; Galaxy=A huge group of stars, gas and dust.; Gravity=The force that pulls things together.', 'five cards, the table header left out');
  h.assert.noErrors(page);
};

cases['ai: a Grok reply with Front and Back lines, Q and A pairs and Windows line ends'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const r = await parse(page, GROK);
  h.assert(!r.error, 'no error (' + r.error + ')');
  h.assert.equal(pairs(r), 'Konnichiwa=Hello; Arigatou=Thank you; What is 7 × 8?=56; What is 9 × 6?=54', 'pairs on two lines and on one');
  h.assert.noErrors(page);
};

cases['ai: JSON, Hindi, a plain word list, and nothing at all'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  let r = await parse(page, 'Sure:\n```json\n{"title":"Opposites","cards":[{"front":"hot","back":"cold"},{"term":"big","definition":"small"},["up","down"]]}\n```');
  h.assert(!r.error && pairs(r) === 'hot=cold; big=small; up=down', 'a JSON block (' + (r.error || pairs(r)) + ')');
  h.assert.equal(r.patch.title, 'Opposites', 'and its title');
  r = await parse(page, '1. आम | mango\n2. सेब | apple\n3. केला | banana');
  h.assert(!r.error && pairs(r) === 'आम=mango; सेब=apple; केला=banana', 'Hindi words (' + (r.error || pairs(r)) + ')');
  r = await parse(page, 'Sight words:\n- the\n- and\n- said');
  h.assert(!r.error && r.count === 3 && r.patch.cards[2].front === 'said' && !r.patch.cards[2].back, 'a word list makes front-only cards');
  r = await parse(page, 'Sorry, I can\'t do that.');
  h.assert(r.error && /No cards were found/.test(r.error), 'plain words when nothing could be read (' + r.error + ')');
  h.assert.noErrors(page);
};

cases['ai: the prompt asks for the number, topic, class, language and the kind of card'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const p = await page.evaluate(() => {
    const d = window.LE.mini.get('flashcards'), s = window.LE.mini.clean(d, null);
    return [d.ai.prompt(s, { topic: 'Space', klass: 'Class 5', count: 12, kind: 'qa', lang: 'English' }), d.ai.prompt(s, { topic: 'Greetings', count: 10, kind: 'translate', lang: 'French', lang2: 'English' })];
  });
  ['Make 12 flashcards about "Space" for Class 5 students.', 'Front: a short question.', 'front | back', 'Reply with only the cards in this format.'].forEach((x) => h.assert(p[0].includes(x), 'the prompt has "' + x + '"'));
  h.assert(p[1].includes('The front is in French; the back is the same word in English.'), 'a translation set names both languages');
  h.assert(!/\u2014/.test(p.join('')), 'no em dash');
  h.assert.noErrors(page);
};

cases['styles: every allowed style dresses each card, keeps the margins and the backs behind their fronts'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const r = await page.evaluate(async () => {
    const M = window.LE.mini, d = M.get('flashcards'), ids = M.styles(d).map((s) => s.id), bad = [];
    const plain = await M.render('flashcards', M.templateSpec(d, 'opposites'));
    const box = (pg) => { M.sandbox().appendChild(pg); const c = [...pg.querySelectorAll('.fc-cell')].map((n) => n.style.left + ',' + n.style.top); const pad = getComputedStyle(pg).paddingTop; pg.remove(); return { c, pad }; };
    const ref = plain.pages.map(box);
    for (const id of ids) {
      const s = M.templateSpec(d, 'opposites'); s.look = id;
      const out = await M.render('flashcards', s);
      out.pages.forEach((pg, i) => {
        const tag = id + ' p' + (i + 1) + ': ';
        if (!pg.classList.contains('mp-look-' + id)) bad.push(tag + 'no style');
        if (pg.querySelector(':scope > .mp-decor')) bad.push(tag + 'the sheet has decoration of its own');
        if (!pg.querySelector('.fc-face.fc-dressed')) bad.push(tag + 'the cards are not dressed');
        M.sandbox().appendChild(pg);
        pg.querySelectorAll('.fc-txt').forEach((t) => { if (M.over(t)) bad.push(tag + 'words leave a card'); });
        if (pg.scrollHeight > pg.clientHeight + 1) bad.push(tag + 'bigger than the page');
        pg.remove();
        const b = box(pg);
        if (b.c.join('|') !== ref[i].c.join('|') || b.pad !== ref[i].pad) bad.push(tag + 'cards moved from where the plain set has them');
      });
    }
    return { ids, bad };
  });
  h.assert.equal(r.ids.join(','), 'colour-pop,comic,notebook,minimal,gradient,japanese,origami,watercolour', 'the styles that suit cards');
  h.assert.equal(r.bad.join('; '), '', 'every sheet is right');
  h.assert.noErrors(page);
};

cases['cards: fronts, backs, small lines and the set name are marked for typing on the page'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const r = await page.evaluate(async () => {
    const M = window.LE.mini, d = M.get('flashcards');
    const a = await M.render('flashcards', M.templateSpec(d, 'animal-homes'));
    const al = await M.render('flashcards', M.templateSpec(d, 'alphabet'));
    const blank = await M.render('flashcards', M.clean(d, { cards: [] }));
    const marks = (pages) => [...new Set(pages.flatMap((p) => [...p.querySelectorAll('[data-ed]')].map((n) => n.getAttribute('data-ed'))))];
    return { homes: marks(a.pages), alpha: marks(al.pages), blank: marks(blank.pages) };
  });
  ['cards.0.front', 'cards.0.back', 'cards.0.backNote', 'frontLabel', 'backLabel', 'title'].forEach((p) => h.assert(r.homes.includes(p), 'Animal homes marks ' + p));
  h.assert(r.alpha.includes('cards.0.note') && r.alpha.includes('cards.25.back'), 'the big letter strip is the small line under the front');
  h.assert.equal(r.blank.length, 0, 'stand-in cards of an empty set are not marked');
  h.assert.noErrors(page);
};

/* ---------- the studio ---------- */
async function studio(browser, base, h, vp) {
  const page = await h.open(browser, base, '/flashcard-maker/', vp || 'desktop');
  await page.waitForFunction(() => window.LEMiniLab);
  await page.evaluate(() => window.LEMiniLab.ready.then(() => window.LEMiniLab.flush()));
  await page.waitForSelector('.ms[data-state="ready"] .ms-sheet .mp-page');
  return page;
}
const state = (page) => page.evaluate(() => window.LEMiniLab.state());
const settled = (page) => page.evaluate(() => new Promise((r) => setTimeout(r, 220)).then(() => window.LEMiniLab.flush())).then(() => page.waitForTimeout(80));

cases['studio: the first set is in Colour pop, the wizard runs from set to print, and the AI step fills the set'] = async ({ browser, base, h }) => {
  const page = await studio(browser, base, h);
  let s = await state(page);
  h.assert.equal(s.template + ' ' + s.spec.look, 'animal-homes colour-pop', 'a first visit opens the striking first set');
  await page.click('.ms-wiz');
  await page.waitForSelector('.ms.is-wizard .mw-title');
  const w = (await state(page)).wizard;
  h.assert(w && w.count === 6 && w.kind === 'template', 'six steps, no school profile on cards (' + JSON.stringify(w) + ')');
  await page.evaluate(() => window.LEMiniLab.wizard('style'));
  h.assert.equal(await page.locator('.mw-form .ms-look').count(), 9, 'Original and the eight styles');
  await page.click('.mw-form .ms-look[data-k="look:japanese"]');
  s = await state(page);
  h.assert(s.spec.look === 'japanese' && s.spec.accent2 === '#3F3A36', 'a style brings a partner colour for the backs (' + s.spec.accent2 + ')');
  await page.evaluate(() => window.LEMiniLab.wizard('import'));
  await page.waitForSelector('.mw-prompt');
  await page.fill('.mw-form [data-f="topic"] input', 'Space');
  h.assert(/about "Space"/.test(await page.inputValue('.mw-prompt')), 'the prompt follows the answers');
  await page.fill('.mw-paste', GEMINI);
  await page.waitForFunction(() => /Found 5 cards/.test(document.querySelector('.mw-found').textContent));
  await page.click('.mw-replace');
  s = await state(page);
  h.assert(s.spec.cards.length === 5 && s.spec.cards[4].front === 'Gravity', 'Replace swaps the cards');
  await page.evaluate(() => window.LEMiniLab.wizard('backs'));
  const ids = await page.evaluate(() => [...document.querySelectorAll('.mw-form > .ms-field')].map((n) => n.getAttribute('data-f')));
  h.assert(ids.includes('mode') && ids.includes('flip') && ids.includes('accent2'), 'the backs step shows the printing choices (' + ids.join(',') + ')');
  await page.keyboard.press('Escape');
  h.assert.noErrors(page);
};

cases['studio: a front and a back are typed on the page, each one Undo step'] = async ({ browser, base, h }) => {
  const page = await studio(browser, base, h);
  const front = page.locator('.ms-sheet [data-ed="cards.1.front"]').first();
  await front.click();
  await page.keyboard.press('Control+a');
  await page.keyboard.type('Robin');
  await page.keyboard.press('Control+Enter');
  h.assert.equal((await state(page)).spec.cards[1].front, 'Robin', 'a front changes');
  await settled(page);
  const back = page.locator('.ms-sheet [data-ed="cards.1.back"]').first();
  await back.scrollIntoViewIfNeeded();
  await back.click();
  await page.keyboard.press('Control+a');
  await page.keyboard.type('nest in a hedge');
  await page.keyboard.press('Control+Enter');
  h.assert.equal((await state(page)).spec.cards[1].back, 'nest in a hedge', 'a back changes');
  await page.click('.ms-undo');
  const s = await state(page);
  h.assert(s.spec.cards[1].back === 'nest' && s.spec.cards[1].front === 'Robin', 'one Undo takes back only the back');
  h.assert.noErrors(page);
};

for (const [vp, w, hgt] of [['phone', 390, 844], ['small', 360, 740]]) {
  cases['phone ' + w + ': the wizard, the cards in view, typing on a card, no sideways scroll'] = async ({ browser, base, h }) => {
    const page = await studio(browser, base, h, vp);
    await page.setViewportSize({ width: w, height: hgt });
    await settled(page);
    h.assert((await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1, 'no sideways scroll');
    await page.evaluate(() => window.LEMiniLab.wizard('import'));
    await page.waitForSelector('.ms.is-wizard .mw-paste');
    const r = await page.evaluate(() => {
      /* the ask form's boxes; the paste box is the shell's (mini-shell.css sets it to 13 px) */
      const pg = document.querySelector('.ms-sheet .mp-page').getBoundingClientRect(), boxes = [...document.querySelectorAll('.mw-form input')];
      const small = [...document.querySelectorAll('.mw-foot button, .mw-close, .mw-copy')].filter((b) => b.getBoundingClientRect().height < 43.5).length;
      return { pageTop: pg.top, pageH: pg.height, font: Math.min.apply(null, boxes.map((n) => parseFloat(getComputedStyle(n).fontSize))), small, wide: document.documentElement.scrollWidth - window.innerWidth };
    });
    h.assert(r.pageH > 60 && r.pageTop < hgt * 0.6, 'the live cards stay in view (' + JSON.stringify(r) + ')');
    h.assert(r.font >= 16, '16 px text boxes in the ask form');
    h.assert.equal(r.small, 0, '44 px buttons');
    h.assert(r.wide <= 1, 'no sideways scroll in the wizard');
    await page.click('.mw-close');
    await page.waitForFunction(() => !document.querySelector('.ms.is-wizard'));
    const t = page.locator('.ms-sheet [data-ed="cards.0.front"]').first();
    await t.scrollIntoViewIfNeeded();
    await t.tap();
    h.assert.equal(await t.getAttribute('contenteditable'), 'plaintext-only', 'a tap on a card types on it');
    await page.keyboard.press('End');
    await page.keyboard.type('ess');
    await page.keyboard.press('Control+Enter');
    h.assert.equal((await state(page)).spec.cards[0].front, 'Lioness', 'and it is kept');
    h.assert.noErrors(page);
  };
}

module.exports = cases;
