'use strict';
/* Bingo card maker (assets/js/mini/bingo.js, docs/MINIAPPS.md): the AI prompt and the forgiving reader for the answers
   ChatGPT, Gemini and Grok give, the design styles on every kind of card and on the call sheet, the real margins of a
   page in a style, the texts that can be typed on a card, and the wizard and typing on a card in the studio at desktop
   and phone sizes. */
const cases = {};
const PREVIEW = '/scripts/mini/preview.html';
const STUDIO = '/bingo-card-maker/';
const LOOKS = ['colour-pop', 'comic', 'gradient', 'watercolour', 'origami', 'minimal', 'japanese', 'paper'];

async function lab(browser, base, h) {
  const page = await h.open(browser, base, PREVIEW, 'desktop');
  await page.waitForFunction(() => window.MiniPreview && window.LE && window.LE.mini);
  await page.evaluate(() => window.LE.mini.load('bingo'));
  return page;
}
function parse(page, text, spec) {
  return page.evaluate(({ text, spec }) => {
    const M = window.LE.mini, def = M.get('bingo'), s = Object.assign(M.clean(def, null), spec || {});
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

const CHATGPT = `Absolutely! Here's a list of baby shower bingo words:

**Title: Baby Shower Bingo**

1. **Rattle**
2. **Onesie** – a one-piece outfit
3. Teddy bear
4. Pacifier (dummy)
5. Bottle
6. Booties

These words are perfect for a fun afternoon. Enjoy!`;
const GEMINI = '### Diwali Bingo\r\n\r\n*   **Diya**\r\n*   **Rangoli**\r\n*   **Lantern**\r\n*   **Sparkler**\r\n*   **Laddoo**\r\n\r\n---\r\n*Tip: print the cards on card stock.*';
const GROK = 'Title: Science lab bingo\nBeaker\nMicroscope\nMagnet\nThermometer\nGoggles\nFunnel';
const TABLE = '| Word | Notes |\n|---|---|\n| Snowman | Outside |\n| Sleigh | Santa rides it |\n| Tinsel | On the tree |';

cases['ai: reads bingo words the way ChatGPT, Gemini and Grok write them'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  let r = await parse(page, CHATGPT, { kind: 'words', grid: '3', free: 'off' });
  h.assert.equal(r.patch.words.join(','), 'Rattle,Onesie,Teddy bear,Pacifier,Bottle,Booties', 'ChatGPT: numbered, bold, a note after a dash, a word in brackets, talk before and after');
  h.assert.equal(r.patch.title, 'Baby Shower Bingo', 'a bold Title: line is the title');
  h.assert(r.count === 6 && /Found 6 words/.test(r.summary), 'the count and the summary');
  r = await parse(page, GEMINI, { kind: 'n75' });
  h.assert.equal(r.patch.words.join(','), 'Diya,Rangoli,Lantern,Sparkler,Laddoo', 'Gemini: bullets, bold, a heading, a rule and a tip after it, Windows line endings');
  h.assert(r.patch.title === 'Diwali Bingo' && r.patch.kind === 'words' && r.notes.some((n) => /instead of numbers/.test(n)), 'number cards become word cards, and it says so');
  h.assert(r.notes.some((n) => /add 19 more/.test(n)), 'too few words for a card: it says how many more');
  r = await parse(page, GROK);
  h.assert(r.patch.words.length === 6 && r.patch.title === 'Science lab bingo' && !r.patch.kind, 'Grok: plain lines with a title');
  r = await parse(page, TABLE);
  h.assert.equal(r.patch.words.join(','), 'Snowman,Sleigh,Tinsel', 'a markdown table: the first column');
  r = await parse(page, 'Here are some ideas: Lion, Tiger, Zebra, Giraffe, Elephant, Panda and Monkey');
  h.assert.equal(r.patch.words.join(','), 'Lion,Tiger,Zebra,Giraffe,Elephant,Panda,Monkey', 'everything on one line with commas and "and"');
  r = await parse(page, '```json\n{"title":"Space","words":["Moon","Star",{"word":"Comet"},"Rocket"]}\n```');
  h.assert(r.patch.words.join(',') === 'Moon,Star,Comet,Rocket' && r.patch.title === 'Space', 'a JSON block');
  r = await parse(page, 'शीर्षक: फल बिंगो\r\n१. आम\r\n२. केला\r\n३. सेब\r\n४. आम');
  h.assert(r.patch.words.join(',') === 'आम,केला,सेब' && r.patch.title === 'फल बिंगो', 'Hindi, Devanagari numbers, a repeat dropped');
  r = await parse(page, 'Sorry, I cannot make that list.');
  h.assert(r.error && /No words were found/.test(r.error), 'nothing read: a plain message (' + r.error + ')');
  h.assert.noErrors(page);
};

cases['ai: the prompt follows the answers and asks for the format; Add joins without repeats'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const out = await page.evaluate(() => {
    const M = window.LE.mini, def = M.get('bingo'), s = M.clean(def, null);
    return {
      p: def.ai.prompt(s, { topic: 'a baby shower', who: 'adults', language: 'English', count: 40 }), empty: def.ai.prompt(s, {}),
      added: def.ai.add(s, { words: ['desert', 'Comet', 'COMET'], title: 'X' }), n: s.words.length, ex: def.ai.parse(def.ai.example, s).count, ask: def.ai.ask.map((c) => c.id)
    };
  });
  h.assert(/40 bingo words for a baby shower, for adults/.test(out.p) && /in English/.test(out.p), 'the prompt names the count, the occasion, the players and the language');
  h.assert(/Title: /.test(out.p) && /Reply with only the list in this format/.test(out.p) && out.p.indexOf('—') < 0, 'it asks for the maker\'s format and nothing else, with no em dash');
  h.assert(/Class 4 word bingo/.test(out.empty) && !/undefined/.test(out.empty), 'with no answers the title stands in');
  h.assert(out.added.words.length === out.n + 1 && out.added.words[out.n] === 'Comet' && !('title' in out.added), 'Add puts new words after the old ones, once each, and leaves the title');
  h.assert.equal(out.ex, 12, 'the example answer is read');
  h.assert.equal(out.ask.join(','), 'topic,who,language,count', 'the questions the import step asks');
  h.assert.noErrors(page);
};

cases['styles: every allowed style draws words, numbers, tambola and sums inside the margins, and the call sheet too'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const res = await page.evaluate(async (looks) => {
    const M = window.LE.mini, def = M.get('bingo'), bad = [], heads = {};
    const kinds = [['word-bingo', {}], ['classic-75', {}], ['tambola', {}], ['times-tables', {}], ['animals', {}], ['human-body', {}], ['word-bingo', { paper: 'a5', orientation: 'portrait', perPage: '4' }], ['classic-75', { paper: 'letter', orientation: 'landscape', perPage: '6' }]];
    for (const look of looks) {
      for (const [tid, extra] of kinds) {
        const base0 = M.templateSpec(def, tid), spec = Object.assign(base0, M.lookPatch(def, base0, look), extra, { count: 4 });
        const r = await M.render('bingo', spec), tag = look + '/' + tid + (extra.paper ? '/' + extra.paper : '') + ': ';
        r.pages.forEach((p, i) => {
          M.sandbox().appendChild(p);
          const pr = p.getBoundingClientRect(), mm = pr.width / Number(p.style.getPropertyValue('--mp-w')), cs = getComputedStyle(p);
          if (!p.classList.contains('mp-look-' + look)) bad.push(tag + 'page ' + (i + 1) + ' is not in the style');
          if (p.scrollHeight > p.clientHeight + 1 || p.scrollWidth > p.clientWidth + 1) bad.push(tag + 'page ' + (i + 1) + ' is larger than its paper');
          const inner = { l: pr.left + parseFloat(cs.paddingLeft) - 1, r: pr.right - parseFloat(cs.paddingRight) + 1, t: pr.top + parseFloat(cs.paddingTop) - 1, b: pr.bottom - parseFloat(cs.paddingBottom) + 1 };
          p.querySelectorAll('.bg-card, .bg-board, .bg-slips, .bg-li').forEach((n) => { const q = n.getBoundingClientRect(); if (q.left < inner.l || q.right > inner.r || q.top < inner.t || q.bottom > inner.b) bad.push(tag + 'page ' + (i + 1) + ': a ' + n.className.split(' ')[0] + ' is outside the margins'); });
          p.querySelectorAll('.bg-t').forEach((n) => { if (n.scrollWidth > n.clientWidth + 2 && !n.classList.contains('bg-brk')) bad.push(tag + 'a word runs out of its square: ' + n.textContent); });
          if (pr.left + 8 * mm > inner.l + 1) bad.push(tag + 'the margin is under 8 mm');
          if (i === 0) { const t = p.querySelector('.bg-title'); if (t) heads[look] = getComputedStyle(t).fontFamily; }
          p.remove();
        });
      }
    }
    return { bad: [...new Set(bad)].slice(0, 12), heads, want: looks.map((l) => M.style(l).fonts.head[0]) };
  }, LOOKS);
  h.assert.equal(res.bad.join('; '), '', 'every card, board and slip sits inside the page\'s real margins');
  LOOKS.forEach((l, i) => h.assert(res.heads[l] && res.heads[l].indexOf(res.want[i]) >= 0, l + ': the title is in the style\'s heading face (' + res.heads[l] + ')'));
  h.assert.noErrors(page);
};

cases['styles: only the styles that suit bingo, a second colour that suits each, and Original as before'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const out = await page.evaluate(async () => {
    const M = window.LE.mini, def = M.get('bingo'), s = M.templateSpec(def, 'classic-75');
    const r = await M.render('bingo', s);
    return { offered: M.styles(def).map((x) => x.id), comic: M.lookPatch(def, s, 'comic'), off: M.lookPatch(def, s, ''), plain: r.pages[0].classList.contains('mp-look') || !!r.pages[0].querySelector('.mp-decor'), cls: r.pages[0].className,
      when: M.controls(def, Object.assign({}, s, { look: 'comic' })).filter((c) => c.when && !c.when(Object.assign({}, s, { look: 'comic' }))).map((c) => c.id) };
  });
  h.assert.equal(out.offered.slice().sort().join(','), LOOKS.slice().sort().join(','), 'the styles that suit bingo');
  h.assert(out.comic.look === 'comic' && out.comic.accent2 === '#FFD21F', 'choosing comic also gives it a second colour that suits it');
  h.assert(out.off.look === '' && !('accent2' in out.off), 'Original leaves the colours alone');
  h.assert(!out.plain && /bg-s-classic/.test(out.cls), 'a spec with no style draws the card design it had');
  h.assert(out.when.indexOf('style') >= 0 && out.when.indexOf('font') >= 0, 'in a style the card design and the font give way to it');
  h.assert.noErrors(page);
};

cases['edit marks: the title, the line under it and the free square are marked on every card'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const out = await page.evaluate(async () => {
    const M = window.LE.mini, def = M.get('bingo');
    const spec = Object.assign(M.templateSpec(def, 'baby-shower'), { count: 4, perPage: '2' });
    const r = await M.render('bingo', spec), cards = [...r.pages[0].querySelectorAll('.bg-card')];
    return cards.map((c) => [...c.querySelectorAll('[data-ed]')].map((n) => n.getAttribute('data-ed') + '=' + n.textContent).join('|'));
  });
  h.assert.equal(out.length, 2, 'two cards on the page');
  out.forEach((m, i) => h.assert.equal(m, 'title=Baby shower bingo|subtitle=For Meera and Arjun|freeText=Baby', 'card ' + (i + 1) + ' marks its texts'));
  h.assert.noErrors(page);
};

cases['studio: the wizard has the bingo steps, a look sets its second colour, the free square is typed on a card'] = async ({ browser, base, h }) => {
  const page = await studio(browser, base, h);
  await page.evaluate(() => window.LEMiniLab.wizard('start'));
  await page.waitForSelector('.ms.is-wizard .mw-title');
  h.assert.equal((await state(page)).wizard.count, 6, 'six steps');
  await page.click('.mw-next');
  await page.click('.mw-form .ms-look[data-k="look:comic"]');
  let s = (await state(page)).spec;
  h.assert(s.look === 'comic' && s.accent2 === '#FFD21F', 'a look from the wizard, with its second colour');
  await page.click('.mw-next');
  await page.fill('.mw-paste', GROK);
  await page.waitForFunction(() => /Found 6 words/.test(document.querySelector('.mw-found').textContent));
  await page.click('.mw-add');
  s = (await state(page)).spec;
  h.assert(s.words.includes('Microscope') && s.words.includes('desert'), 'Add to my words keeps the old ones');
  await page.click('.mw-close');
  await page.evaluate(() => window.LEMiniLab.set({ free: 'text', freeText: 'FREE' }));
  await settled(page);
  const free = page.locator('.ms-sheet .bg-ft').first();
  await free.click();
  h.assert.equal(await free.getAttribute('contenteditable'), 'plaintext-only', 'a click on the free square makes it a text box');
  await page.keyboard.press('Control+a');
  await page.keyboard.type('Lucky');
  await page.keyboard.press('Enter');
  await settled(page);
  h.assert.equal((await state(page)).spec.freeText, 'Lucky', 'the free square text is set');
  const all = await page.evaluate(() => [...document.querySelectorAll('.ms-sheet .bg-ft')].map((n) => n.textContent));
  h.assert(all.length >= 2 && all.every((t) => t === 'Lucky'), 'and every card shows it');
  await page.click('.ms-undo');
  h.assert.equal((await state(page)).spec.freeText, 'FREE', 'one Undo takes it back');
  h.assert.noErrors(page);
};

cases['studio phone: the wizard and typing a title on a card at 390 and 360 px, with no sideways scroll'] = async ({ browser, base, h }) => {
  for (const vp of ['phone', 'small']) {
    const page = await studio(browser, base, h, vp);
    await page.evaluate(() => window.LEMiniLab.wizard('cards'));
    await page.waitForSelector('.ms.is-wizard .mw-title');
    h.assert(await page.isVisible('.ms-stage .mp-page'), vp + ': the cards stay in view above the wizard');
    const m = await page.evaluate(() => ({ sx: document.documentElement.scrollWidth > window.innerWidth + 1, small: [...document.querySelectorAll('.mw-foot button, .mw-head button, .mw-form button')].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 43.5).length }));
    h.assert(!m.sx, vp + ': no sideways scroll in the wizard');
    h.assert.equal(m.small, 0, vp + ': every wizard button is at least 44 px tall');
    await page.click('.mw-close');
    const t = page.locator('.ms-sheet .bg-title').first();
    await t.click();
    await page.keyboard.press('End');
    await page.keyboard.type(' 2');
    await page.keyboard.press('Enter');
    h.assert.equal((await state(page)).spec.title, 'Class 4 word bingo 2', vp + ': the title is typed on a card');
    h.assert.noErrors(page);
    await page.context().close();
  }
};

module.exports = cases;
