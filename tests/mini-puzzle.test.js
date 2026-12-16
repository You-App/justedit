'use strict';
/* Puzzle maker (assets/js/mini/puzzle.js, docs/MINIAPPS.md): the AI prompt and the forgiving reader for the answers
   ChatGPT, Gemini and Grok give, the design styles on every kind of puzzle, the instruction and clue rules in clean(),
   the texts that can be typed on the page, and the wizard, the school profile and typing on the page in the studio at
   desktop and phone sizes. */
const cases = {};
const PREVIEW = '/scripts/mini/preview.html';
const STUDIO = '/word-search-maker/';
const LOOKS = ['colour-pop', 'comic', 'notebook', 'minimal', 'editorial', 'japanese', 'origami', 'paper'];

async function lab(browser, base, h) {
  const page = await h.open(browser, base, PREVIEW, 'desktop');
  await page.waitForFunction(() => window.MiniPreview && window.LE && window.LE.mini);
  await page.evaluate(() => window.LE.mini.load('puzzle'));
  return page;
}
/* parse(text, spec) in the page; { error } when it throws */
function parse(page, text, spec) {
  return page.evaluate(({ text, spec }) => {
    const M = window.LE.mini, def = M.get('puzzle'), s = Object.assign(M.clean(def, null), spec || {});
    try { return def.ai.parse(text, s); } catch (e) { return { error: e.message }; }
  }, { text, spec });
}
async function studio(browser, base, h, viewport) {
  const page = await h.open(browser, base, STUDIO, viewport || 'desktop');
  await page.waitForFunction(() => window.LEMiniLab);
  await page.evaluate(() => window.LEMiniLab.ready.then(() => window.LEMiniLab.flush()));
  await page.waitForSelector('.ms[data-state="ready"] .ms-sheet .mp-page');
  return page;
}
const state = (page) => page.evaluate(() => window.LEMiniLab.state());
const settled = (page) => page.evaluate(() => new Promise((r) => setTimeout(r, 220)).then(() => window.LEMiniLab.flush())).then(() => page.waitForTimeout(80));

/* ---------- the AI reader ---------- */
const CHATGPT = `Sure! Here's a themed word list for your Class 4 rainforest word search:

**Title:** Rainforest Explorers

1. **Jaguar** – A big spotted cat that hunts at night
2. **Toucan** – A bird with a huge, colourful beak
3. **Sloth** – A very slow animal that hangs from branches
4. **Canopy** – The leafy roof at the top of the forest
5. **Anaconda (8)** – A giant snake that lives near water

Hope this helps! Let me know if you'd like more words or a harder version.`;
const GEMINI = `## Ocean Animals\r\n\r\nHere is a list of words with clues for your crossword:\r\n\r\n*   **Octopus:** Has eight arms.\r\n*   **Whale:** The largest animal in the sea.\r\n*   **Coral:** Tiny animals that build reefs.\r\n*   **Seahorse:** A fish that swims upright.\r\n\r\nThese clues are suitable for Grade 3 students.`;
const TABLE = `| # | Word | Clue |\n|---|------|------|\n| 1 | Mercury | The planet closest to the Sun |\n| 2 | Venus | The hottest planet |\n| 3 | Mars | The red planet |`;
const GROK = `Title: Kitchen words\nSpoon | You stir your tea with it\nKettle | It boils water\nWhisk | You beat eggs with it\nOven - It bakes bread\nThe thing that keeps food cold = Fridge`;
const JSONREPLY = 'Here you go:\n```json\n{"title":"Space","words":[{"word":"Comet","clue":"A ball of ice with a tail"},{"word":"Orbit","clue":"The path around a star"},"Moon | It goes round the Earth"]}\n```\nHave fun!';
const HINDI = 'शीर्षक: जानवर\n1. शेर | जंगल का राजा\n2. हाथी - सबसे बड़ा जानवर\n३. तोता | हरा पक्षी जो बोलता है';

cases['ai: reads word lists the way ChatGPT, Gemini and Grok write them'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  let r = await parse(page, CHATGPT);
  h.assert.equal(r.patch.words.join(','), 'Jaguar,Toucan,Sloth,Canopy,Anaconda', 'ChatGPT: numbered, bold, en dashes, a length in brackets, talk before and after');
  h.assert.equal(r.patch.clues[4], 'Anaconda | A giant snake that lives near water', 'the clue goes after the bar');
  h.assert.equal(r.patch.title, 'Rainforest Explorers', 'a bold Title: line is the title');
  h.assert(r.count === 5 && /all with clues/.test(r.summary), 'the count and the summary (' + r.summary + ')');
  r = await parse(page, GEMINI, { kind: 'crossword' });
  h.assert.equal(r.patch.words.join(','), 'Octopus,Whale,Coral,Seahorse', 'Gemini: bullets with bold words and colons, Windows line endings');
  h.assert.equal(r.patch.clues[0], 'Octopus | Has eight arms', 'the full stop at the end of a clue goes');
  h.assert.equal(r.patch.title, 'Ocean Animals', 'a markdown heading is the title when there is no Title: line');
  r = await parse(page, TABLE);
  h.assert.equal(r.patch.clues.join(' / '), 'Mercury | The planet closest to the Sun / Venus | The hottest planet / Mars | The red planet', 'a markdown table, its header and its rule skipped');
  r = await parse(page, GROK);
  h.assert.equal(r.patch.words.join(','), 'Spoon,Kettle,Whisk,Oven,Fridge', 'Grok: bars, a dash, and a clue written before its word');
  h.assert.equal(r.patch.clues[4], 'Fridge | The thing that keeps food cold', 'a clue put before its word is turned round');
  r = await parse(page, JSONREPLY);
  h.assert(r.patch.words.join(',') === 'Comet,Orbit,Moon' && r.patch.title === 'Space', 'a JSON block, with objects and a "word | clue" string');
  r = await parse(page, HINDI);
  h.assert(r.patch.words.join(',') === 'शेर,हाथी,तोता' && r.patch.title === 'जानवर' && r.patch.clues[2] === 'तोता | हरा पक्षी जो बोलता है', 'Hindi, with Devanagari numbering');
  r = await parse(page, 'Lion, Tiger, Zebra, Giraffe, Elephant and Panda', { kind: 'sudoku' });
  h.assert.equal(r.patch.words.join(','), 'Lion,Tiger,Zebra,Giraffe,Elephant,Panda', 'everything on one line with commas and "and"');
  h.assert(r.patch.kind === 'wordsearch' && r.notes.length, 'words for a sudoku turn it into a word search, and say so');
  r = await parse(page, '1. Lion | Big cat\n2. lion | Again\n3. LION | Once more\n4. Tiger | Striped cat');
  h.assert.equal(r.patch.words.join(','), 'Lion,Tiger', 'a word is kept once, whatever its case');
  r = await parse(page, 'I cannot help with that request.');
  h.assert(r.error && /No words were found/.test(r.error), 'nothing read: a plain message (' + r.error + ')');
  r = await parse(page, 'Title: Wise words\nQuote: "Slow and steady wins the race."', { kind: 'cryptogram' });
  h.assert(r.patch.quote === 'Slow and steady wins the race.' && !r.patch.words && r.patch.title === 'Wise words', 'a cryptogram reads the saying');
  h.assert.noErrors(page);
};

cases['ai: the prompt follows the answers, the kind of puzzle and the format, and Add joins without repeats'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const out = await page.evaluate(() => {
    const M = window.LE.mini, def = M.get('puzzle'), s = M.clean(def, null);
    const a = { topic: 'The rainforest', klass: 'Class 3', language: 'Hindi', count: 12 };
    const cross = Object.assign({}, s, { kind: 'crossword' }), crypto = Object.assign({}, s, { kind: 'cryptogram' });
    const added = def.ai.add(s, { words: ['Elephant', 'Jaguar'], clues: ['Elephant | Big', 'Jaguar | Spotted cat'], title: 'New title' });
    return { ws: def.ai.prompt(s, a), cw: def.ai.prompt(cross, a), cr: def.ai.prompt(crypto, a), empty: def.ai.prompt(s, {}), added, words: s.words.length, clues: s.clues.length, ask: def.ai.ask.map((c) => c.id), example: def.ai.parse(def.ai.example, s) };
  });
  h.assert(/12 words for a word search on the topic "The rainforest" for Class 3/.test(out.ws) && /in Hindi/.test(out.ws), 'the prompt names the count, the kind, the topic, the class and the language');
  h.assert(/upright bar/.test(out.ws) && /Title: /.test(out.ws) && /Reply with only the list in this format/.test(out.ws), 'it asks for the maker\'s format and nothing else');
  h.assert(/for a crossword/.test(out.cw), 'a crossword asks for crossword words');
  h.assert(/Quote: /.test(out.cr) && !/upright bar/.test(out.cr), 'a cryptogram asks for one saying');
  h.assert(/on the topic "Animal/.test(out.empty) && !/undefined/.test(out.empty), 'with no answers the title stands in for the topic');
  h.assert(out.ws.indexOf('—') < 0 && out.cr.indexOf('—') < 0, 'no em dashes');
  h.assert.equal(out.ask.join(','), 'topic,klass,language,count', 'the questions the import step asks');
  h.assert(out.added.words.length === out.words + 1 && out.added.words[out.added.words.length - 1] === 'Jaguar', 'Add puts new words after the ones there, once each');
  h.assert(!('title' in out.added), 'Add leaves the title alone');
  h.assert(out.example.count === 6 && out.example.patch.title, 'the example answer is read by the reader');
  h.assert.noErrors(page);
};

/* ---------- styles ---------- */
cases['styles: every allowed style draws every kind of puzzle inside its paper, with its faces'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const res = await page.evaluate(async (looks) => {
    const M = window.LE.mini, def = M.get('puzzle'), bad = [], seen = {};
    const kinds = [['animals', {}], ['solar-crossword', {}], ['kitchen-scramble', {}], ['weather-vowels', {}], ['proverb-code', {}], ['sudoku-easy', {}], ['little-mazes', {}], ['fruit-veg', {}], ['animals', { paper: 'a5' }], ['animals', { paper: 'letter', orientation: 'landscape' }]];
    for (const look of looks) {
      for (const [tid, extra] of kinds) {
        const spec = Object.assign(M.templateSpec(def, tid), M.lookPatch(def, M.templateSpec(def, tid), look), extra);
        const r = await M.render('puzzle', spec);
        const tag = look + '/' + tid + (extra.paper ? '/' + extra.paper : '') + ': ';
        r.pages.forEach((p, i) => {
          M.sandbox().appendChild(p);
          if (!p.classList.contains('mp-look-' + look)) bad.push(tag + 'page ' + (i + 1) + ' is not in the style');
          if (p.scrollHeight > p.clientHeight + 1 || p.scrollWidth > p.clientWidth + 1) bad.push(tag + 'page ' + (i + 1) + ' is larger than its paper');
          p.querySelectorAll('.mp-body, .pz-fill').forEach((b) => { if (M.over(b)) bad.push(tag + 'page ' + (i + 1) + ' overflows'); });
          const pr = p.getBoundingClientRect();
          p.querySelectorAll('.pz-c, .pz-cw-c, .pz-sc, .pz-w, .pz-clue, .pz-t, .pz-cr-c').forEach((n) => { const q = n.getBoundingClientRect(); if (q.right > pr.right + 0.5 || q.bottom > pr.bottom + 0.5 || q.left < pr.left - 0.5) bad.push(tag + 'a ' + n.className + ' is off the page'); });
          if (i === 0) { const t = p.querySelector('.pz-title'); if (t) seen[look] = getComputedStyle(t).fontFamily; }
          p.remove();
        });
      }
    }
    return { bad: [...new Set(bad)].slice(0, 12), seen, heads: looks.map((l) => M.style(l).fonts.head[0]) };
  }, LOOKS);
  h.assert.equal(res.bad.join('; '), '', 'every page in every style stays on its paper');
  LOOKS.forEach((l, i) => h.assert(res.seen[l] && res.seen[l].indexOf(res.heads[i]) >= 0, l + ': the title is in the style\'s heading face (' + res.seen[l] + ')'));
  h.assert.noErrors(page);
};

cases['styles: only the styles that suit puzzles are offered, and Original draws as before'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const out = await page.evaluate(async () => {
    const M = window.LE.mini, def = M.get('puzzle');
    const spec = Object.assign(M.templateSpec(def, 'space'), { look: 'marble' });
    const r = await M.render('puzzle', M.templateSpec(def, 'space'));
    return { offered: M.styles(def).map((s) => s.id), marble: M.clean(def, spec).look, plain: r.pages.some((p) => p.classList.contains('mp-look') || p.querySelector('.mp-decor')), font: r.pages[0].style.fontFamily, controls: M.controls(def, M.templateSpec(def, 'animals')).map((c) => c.id) };
  });
  h.assert.equal(out.offered.slice().sort().join(','), LOOKS.slice().sort().join(','), 'the styles that suit a puzzle sheet');
  h.assert.equal(out.marble, '', 'a style the maker does not offer is dropped');
  h.assert(!out.plain && /Atkinson Hyperlegible/.test(out.font), 'a spec with no style draws the original page, in its own font');
  h.assert(out.controls.indexOf('decor') >= 0 && out.controls.indexOf('art') >= 0 && out.controls.indexOf('school') >= 0, 'decoration, the picture and the school have controls');
  h.assert.noErrors(page);
};

/* ---------- clean ---------- */
cases['clean: our instruction follows the puzzle until a person types their own; a clue typed on the page lands in its line'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const out = await page.evaluate(() => {
    const M = window.LE.mini, def = M.get('puzzle');
    const a = M.clean(def, null);
    const b = M.clean(def, Object.assign({}, a, { kind: 'crossword' }));
    const c = M.clean(def, Object.assign({}, b, { instruction: 'Fill in the grid in pencil.' }));
    const d = M.clean(def, Object.assign({}, c, { autoInst: true }));
    const old = M.clean(def, { autoInst: true, instruction: 'An old note', kind: 'maze' });
    const e = Object.assign({}, b); e.clueEdit = b.clueEdit.slice(); e.clueEdit[2] = 'The hottest planet of all';
    const f = M.clean(def, e);
    const g = Object.assign({}, f, { clues: ['Mars | Red'].concat(f.clues) });
    const g2 = M.clean(def, g);
    return { a: a.instruction, b: b.instruction, c: [c.autoInst, c.instruction], d: [d.autoInst, d.instruction], old: old.instruction, f: f.clues[2], fEdit: f.clueEdit[2], g: g2.clues.slice(0, 4), twice: JSON.stringify(M.clean(def, f)) === JSON.stringify(f) };
  });
  h.assert(/^Find every word/.test(out.a), 'a word search gets our word search instruction');
  h.assert(/^Read each clue/.test(out.b), 'and a crossword our crossword one, while the switch is on');
  h.assert(out.c[0] === false && out.c[1] === 'Fill in the grid in pencil.', 'words a person types are kept and the switch goes off');
  h.assert(out.d[0] === true && /^Read each clue/.test(out.d[1]), 'the switch on again brings our instruction back');
  h.assert(/^Find the way/.test(out.old), 'old saved work with the switch on gets our instruction, as it did');
  h.assert(out.f === 'Venus | The hottest planet of all' && out.fEdit === 'The hottest planet of all', 'a clue typed on the page goes into its "word | clue" line (' + out.f + ')');
  h.assert(out.g[0] === 'Mars | Red' && out.g[3] === 'Venus | The hottest planet of all', 'lines added in the settings are not taken for a typed clue');
  h.assert(out.twice, 'clean twice changes nothing');
  h.assert.noErrors(page);
};

cases['edit marks: the title, instruction, list heading, words, clues and school are marked with their own text'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const out = await page.evaluate(async () => {
    const M = window.LE.mini, def = M.get('puzzle');
    function at(spec, path) { return path.split('.').reduce((o, k) => (o == null ? o : o[/^\d+$/.test(k) ? +k : k]), spec); }
    const res = {};
    for (const tid of ['animals', 'solar-crossword']) {
      const spec = Object.assign(M.templateSpec(def, tid), { school: 'Sunrise Valley School' });
      const r = await M.render('puzzle', spec), s = r.spec, marks = [], wrong = [];
      r.pages[0].querySelectorAll('[data-ed]').forEach((n) => {
        const p = n.getAttribute('data-ed'), v = at(s, p);
        marks.push(p.replace(/\.\d+$/, '.N'));
        if (typeof v !== 'string') wrong.push(p + ' is not a text');
        else if (!/^words\./.test(p) && n.textContent !== v.replace(/\s+/g, ' ').trim()) wrong.push(p + ': "' + n.textContent + '" is not "' + v + '"');
      });
      res[tid] = { marks: [...new Set(marks)].sort(), wrong };
    }
    return res;
  });
  h.assert.equal(out.animals.marks.join(','), 'instruction,listTitle,school,title,words.N', 'a word search marks its texts');
  h.assert.equal(out['solar-crossword'].marks.join(','), 'clueEdit.N,instruction,school,title', 'a crossword marks its clues');
  h.assert.equal(out.animals.wrong.concat(out['solar-crossword'].wrong).join('; '), '', 'each marked text is exactly its spec value');
  h.assert.noErrors(page);
};

/* ---------- the studio ---------- */
cases['studio: the wizard has the puzzle\'s steps, the profile fills the school line, a clue is typed on the page'] = async ({ browser, base, h }) => {
  const page = await studio(browser, base, h);
  await page.evaluate(() => window.LEMiniLab.wizard('start'));
  await page.waitForSelector('.ms.is-wizard .mw-title');
  const w = (await state(page)).wizard;
  h.assert(w && w.count === 8 && w.kind === 'template', 'eight steps, opened on the templates (' + JSON.stringify(w) + ')');
  await page.click('.mw-next');
  h.assert.equal((await state(page)).wizard.kind, 'style', 'then the look');
  h.assert(await page.locator('.mw-form .ms-look').count() === 9, 'Original and the eight styles as pictures');
  await page.click('.mw-form .ms-look[data-k="look:editorial"]');
  let s = (await state(page)).spec;
  h.assert(s.look === 'editorial', 'a style is chosen from the wizard');
  await page.click('.mw-next');
  h.assert(await page.isVisible('.mw-prompt') && /word search on the topic/.test(await page.inputValue('.mw-prompt')), 'the import step shows the prompt');
  await page.fill('.mw-paste', CHATGPT);
  await page.waitForFunction(() => /Found 5 words/.test(document.querySelector('.mw-found').textContent));
  await page.click('.mw-replace');
  s = (await state(page)).spec;
  h.assert(s.words.length === 5 && s.title === 'Rainforest Explorers', 'Use these words puts the words and the title in');
  await page.click('.mw-close');
  await settled(page);
  h.assert((await page.textContent('.ms-sheet .mp-page')).includes('JAGUAR'), 'the page shows the new words');
  /* the school profile fills the school line */
  await page.evaluate(() => { window.LEMiniLab.profile.set({ kind: 'school', name: 'Sunrise Valley School' }); return window.LEMiniLab.profile.use(); });
  await settled(page);
  h.assert.equal((await state(page)).spec.school, 'Sunrise Valley School', 'the profile fills the school');
  h.assert.equal((await page.textContent('.ms-sheet .pz-school-n')).trim(), 'Sunrise Valley School', 'and the school line is on the page');
  /* a clue typed on the page */
  await page.evaluate(() => window.LEMiniLab.set({ kind: 'crossword' }));
  await settled(page);
  const clue = page.locator('.ms-sheet .pz-clue-c').first();
  const before = (await clue.textContent()).trim();
  await clue.click();
  h.assert.equal(await clue.getAttribute('contenteditable'), 'plaintext-only', 'a click on a clue makes it a text box');
  await page.keyboard.press('Control+a');
  await page.keyboard.type('A cat with spots');
  await page.keyboard.press('Enter');
  await settled(page);
  s = (await state(page)).spec;
  h.assert(s.clues.some((l) => /\| A cat with spots$/.test(l)) && !s.clues.some((l) => l.endsWith('| ' + before)), 'the typed clue is in its line (' + s.clues.join(' / ').slice(0, 160) + ')');
  h.assert((await page.textContent('.ms-sheet .mp-page')).includes('A cat with spots'), 'and on the page');
  await page.click('.ms-undo');
  h.assert(!(await state(page)).spec.clues.some((l) => /A cat with spots/.test(l)), 'one Undo takes it back');
  h.assert.noErrors(page);
};

cases['studio phone: the wizard and typing on the page at 390 and 360 px, with no sideways scroll'] = async ({ browser, base, h }) => {
  for (const vp of ['phone', 'small']) {
    const page = await studio(browser, base, h, vp);
    await page.evaluate(() => window.LEMiniLab.wizard('level'));
    await page.waitForSelector('.ms.is-wizard .mw-title');
    h.assert(await page.isVisible('.ms-stage .mp-page'), vp + ': the page stays in view above the wizard');
    const m = await page.evaluate(() => ({ sx: document.documentElement.scrollWidth > window.innerWidth + 1, small: [...document.querySelectorAll('.mw-foot button, .mw-head button, .mw-form button')].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 43.5).length }));
    h.assert(!m.sx, vp + ': no sideways scroll in the wizard');
    h.assert.equal(m.small, 0, vp + ': every wizard button is at least 44 px tall');
    await page.click('.mw-close');
    const t = page.locator('.ms-sheet .pz-title').first();
    await t.click();
    await page.keyboard.press('End');
    await page.keyboard.type(' 2');
    await page.keyboard.press('Enter');
    h.assert.equal((await state(page)).spec.title, 'Animal word search 2', vp + ': the title is typed on the page');
    h.assert.noErrors(page);
    await page.context().close();
  }
};

module.exports = cases;
