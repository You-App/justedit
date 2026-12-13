'use strict';
/* The quote card maker's looks and the style picker's ready-made pictures: a small picture for every style and size
   inside the size budget, cards that show it at once and never redraw, the big preview that shows it until the real
   drawing is there, a form that never scrolls by itself, and the crafted looks (torn paper, cut-out letters, groovy and
   the rest) that fit short and long words and stay text layers. */
const fs = require('fs');
const path = require('path');
const cases = {};

const FEATURED = ['strips', 'ransom', 'groovy', 'riso', 'linocut', 'collage', 'aurora', 'glass', 'neon', 'postcard', 'herbarium'];
const WORDS = {
  short: { quote: 'Start before you feel ready.' },
  accents: { quote: 'Ce n’est pas parce que les choses sont difficiles que nous n’osons pas, c’est parce que nous n’osons pas qu’elles sont difficiles. Wer kämpft, kann verlieren; wer nicht kämpft, hat schon verloren, señor Ñandú. Điều quan trọng là không ngừng đặt câu hỏi và tiếp tục bước đi mỗi ngày.', author: 'Lucius Annaeus Seneca the Younger', source: 'Epistulae Morales ad Lucilium, Letter CIV' },
  hindi: { quote: 'जहाँ चाह, वहाँ राह। कर्म करो, फल की चिंता मत करो।', author: 'कहावत' }
};

async function studio(h, browser, base, vp, url) {
  const page = await h.open(browser, base, url || '/studio/', vp || 'desktop');
  await h.need(page, ['makers', 'design']);
  await page.waitForFunction(() => window.LEStudio && window.LEStudioMakers && window.LE.makers);
  await page.evaluate(() => LE.makers.ready(['quote']));
  return page;
}

cases['style pictures: every quote style has a small ready-made picture at every size, inside the budget and up to date'] = async ({ browser, base, h }) => {
  const page = await studio(h, browser, base);
  const r = await page.evaluate(() => { const m = LE.makers.get('quote'); return { styles: m.styles.map((s) => s.id), sizes: m.sizes.map((s) => s.id), map: LEStudioMakers.styleThumbs().quote, deps: LE.makers.deps('quote'), url: LEStudioMakers.styleThumbUrl('quote', 'strips', 'story') }; });
  h.assert(r.map, 'the quote maker is in STYLE_THUMBS (run node scripts/maker-style-thumbs.js --add=quote)');
  h.assert.equal(r.map[1].join(), r.sizes.join(), 'pictures for every size');
  h.assert.equal(r.map[3], r.styles[0], 'the map names the style a new form opens with (its picture loads with the maker)');
  const { makerSrcHash } = require('../scripts/maker-src');
  h.assert.equal(r.map[2], makerSrcHash(h.ROOT, 'quote', r.deps), 'style pictures older than the maker (run node scripts/maker-style-thumbs.js --only=quote)');
  const dir = path.join(h.ROOT, 'assets/img/makers/styles/quote');
  let total = 0, biggest = 0, n = 0;
  const missing = [];
  r.styles.forEach((st) => r.sizes.forEach((sz) => {
    const f = path.join(dir, st + '-' + sz + '.webp');
    if (!fs.existsSync(f)) { missing.push(st + '-' + sz); return; }
    const buf = fs.readFileSync(f);
    h.assert(buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP', st + '-' + sz + ' is a WebP picture');
    total += buf.length; biggest = Math.max(biggest, buf.length); n++;
  }));
  h.assert(!missing.length, 'pictures missing: ' + missing.join(', '));
  h.assert.equal(fs.readdirSync(dir).length, n, 'no picture of a style that went away');
  /* The budget: a few KB each (they load lazily, a screen of cards at a time), none heavy. */
  h.assert(total / n <= 7 * 1024, 'average ' + (total / n / 1024).toFixed(1) + ' KB a picture (at most 7)');
  h.assert(biggest <= 20 * 1024, 'largest ' + (biggest / 1024).toFixed(1) + ' KB (at most 20)');
  h.assert(/assets\/img\/makers\/styles\/quote\/strips-story\.webp\?v=\w+$/.test(r.url), 'the picture address carries its version: ' + r.url);
  h.assert.noErrors(page);
};

cases['style cards show their ready-made picture and never redraw; the big preview shows the style first, then the person’s words'] = async ({ browser, base, h }) => {
  for (const vp of ['desktop', 'phone']) {
    const page = await studio(h, browser, base, vp);
    await page.evaluate(() => {
      /* What the preview holds, in order, from the moment the form opens. */
      window.__seen = [];
      new MutationObserver(() => { const n = document.querySelector('.mk-canvas > *'); const k = n ? n.tagName + (n.classList.contains('mk-render-first') ? ':first' : '') : ''; if (k && window.__seen[window.__seen.length - 1] !== k) window.__seen.push(k); }).observe(document.body, { childList: true, subtree: true });
      window.__builds = 0;
      const b = LE.makers.build; LE.makers.build = function () { window.__builds++; return b.apply(this, arguments); };
      LEStudioMakers.open('quote', { mode: 'full', values: { quote: 'My own words go here.', author: 'Me' } });
    });
    await page.waitForFunction(() => document.querySelector('.mk-canvas canvas.mk-render'), null, { timeout: 60000 });
    await page.waitForFunction(() => document.querySelectorAll('.mk-style-thumb.is-ready').length >= 3, null, { timeout: 30000 });
    await page.waitForTimeout(2000);   /* the old picker began drawing cards 1.2 s after opening */
    let r = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('.mk-style')];
      return { n: cards.length, styles: LE.makers.get('quote').styles.length, stat: cards.filter((c) => c.getAttribute('data-static') === '1').length, live: cards.filter((c) => { const i = c.querySelector('img'); return i && /^data:/.test(i.getAttribute('src') || ''); }).length,
        lazy: cards.every((c) => { const i = c.querySelector('img'); return i && i.loading === 'lazy' && /\/styles\/quote\/[\w-]+-square\.webp\?v=/.test(i.getAttribute('src')); }), seen: window.__seen.slice(), builds: window.__builds, heads: [...document.querySelectorAll('.mk-stylebox .mk-style-head')].map((x) => x.textContent.trim()) };
    });
    h.assert.equal(r.n, r.styles, vp + ': a card for every style');
    h.assert.equal(r.stat, r.n, vp + ': every card is a ready-made picture');
    h.assert(r.lazy, vp + ': the pictures load lazily from assets/img/makers/styles');
    h.assert.equal(r.live, 0, vp + ': no card was drawn live');
    h.assert.equal(r.builds, 1, vp + ': only the big preview was built (' + r.builds + ' builds)');
    h.assert.equal(r.seen.join(' > '), 'IMG:first > CANVAS', vp + ': the preview showed the style’s picture, then the real drawing: ' + r.seen.join(' > '));
    h.assert(/^Featured/.test(r.heads[1] || r.heads[0]), vp + ': the featured looks lead: ' + r.heads.join(' | '));
    /* Typing never brings the ready-made picture back and never redraws a card. */
    await page.fill('.mk-field[data-key="quote"] textarea', 'Other words now.');
    await page.waitForTimeout(1600);
    r = await page.evaluate(() => ({ seen: window.__seen.slice(), builds: window.__builds, live: [...document.querySelectorAll('.mk-style img')].filter((i) => /^data:/.test(i.getAttribute('src') || '')).length, text: JSON.stringify(LEStudioMakers.form().values) }));
    h.assert.equal(r.seen.join(' > '), 'IMG:first > CANVAS', vp + ': typing keeps the live drawing: ' + r.seen.join(' > '));
    h.assert.equal(r.live, 0, vp + ': the cards were not redrawn with the typed words');
    h.assert(r.builds <= 3, vp + ': typing built the preview only (' + r.builds + ')');
    /* Another style: its picture at once, then the drawing with the person's words. */
    await page.evaluate(() => { window.__seen = []; const b = document.querySelector('.mk-style[data-style="groovy"]'); b.scrollIntoView({ block: 'center' }); b.click(); });
    await page.waitForFunction(() => window.__seen.length >= 2 && document.querySelector('.mk-canvas canvas.mk-render'), null, { timeout: 60000 });
    r = await page.evaluate(() => ({ seen: window.__seen.slice(), first: (document.querySelector('.mk-canvas canvas.mk-render') || {}).width }));
    h.assert.equal(r.seen.join(' > '), 'IMG:first > CANVAS', vp + ': a new style shows its picture, then the drawing: ' + r.seen.join(' > '));
    h.assert(await h.noOverflow(page), vp + ': no sideways scroll');
    h.assert.noErrors(page);
    await page.context().close();
  }
};

/* Scrolls the maker form down with real input and returns every time it moved back by itself. */
async function scrollDown(page, h, touch, times) {
  const sel = await page.evaluate(() => {
    const f = document.querySelector('.mk-form'), sc = getComputedStyle(f).overflowY === 'auto' && f.scrollHeight > f.clientHeight + 4 ? f : document.querySelector('.mk-body');
    window.__sc = [];
    sc.addEventListener('scroll', () => window.__sc.push(Math.round(sc.scrollTop)));
    return sc === f ? '.mk-form' : '.mk-body';
  });
  const box = await page.locator(sel).boundingBox(), x = box.x + box.width / 2, y = box.y + box.height * 0.78;
  await page.mouse.move(x, y);
  for (let i = 0; i < times; i++) {
    if (touch) await h.touchDrag(page, { x, y }, { x, y: y - 230 }, 8); else await page.mouse.wheel(0, 240);
    await page.waitForTimeout(touch ? 60 : 160);
  }
  await page.waitForTimeout(900);
  return page.evaluate((sel) => {
    const sc = document.querySelector(sel), back = [];
    window.__sc.forEach((v, i, a) => { if (i && v < a[i - 1] - 2) back.push(a[i - 1] + '>' + v); });
    return { back, top: Math.round(sc.scrollTop), end: sc.scrollHeight - sc.clientHeight, anchor: getComputedStyle(sc).overflowAnchor, sel };
  }, sel);
}

cases['a maker’s form never scrolls by itself: wheel and touch past More styles while cards are drawn, picking a style, opening a fold'] = async ({ browser, base, h }) => {
  /* The quote card (ready-made cards) and the review card (cards may be drawn live, which is what pulled the list back
     in Chromium through scroll anchoring), in the guided form's last step and in the full form. */
  for (const [vp, id, mode] of [['desktop', 'review', 'wizard'], ['phone', 'review', 'wizard'], ['desktop', 'quote', 'wizard'], ['phone', 'quote', 'full']]) {
    const page = await studio(h, browser, base, vp);
    await page.evaluate(([id, mode]) => LE.makers.ready([id]).then(() => LEStudioMakers.open(id, { mode })), [id, mode]);
    await page.waitForFunction(() => LEStudioMakers.form() && document.querySelector('.mk-sheet .mk-form'), null, { timeout: 30000 });
    if (mode === 'wizard') await page.evaluate(() => LEStudioMakers.step(99));
    await page.waitForFunction(() => document.querySelector('.mk-stylebox .mk-style'), null, { timeout: 30000 });
    await page.waitForTimeout(400);
    /* A closed fold of styles opens where it is: the list does not jump to it or away from it. */
    const fold = await page.evaluate(() => {
      const d = [...document.querySelectorAll('.mk-stylebox details.mk-style-fold')].filter((x) => !x.open)[0];
      if (!d) return null;
      const f = document.querySelector('.mk-form'), sc = getComputedStyle(f).overflowY === 'auto' && f.scrollHeight > f.clientHeight + 4 ? f : document.querySelector('.mk-body');
      d.querySelector('summary').scrollIntoView({ block: 'center' });
      const before = sc.scrollTop;
      d.querySelector('summary').click();
      return new Promise((res) => setTimeout(() => res({ before, after: sc.scrollTop, open: d.open }), 700));
    });
    if (fold) h.assert(fold.open && Math.abs(fold.after - fold.before) <= 1, vp + ' ' + id + ': opening a fold moved the list from ' + fold.before + ' to ' + fold.after);
    await page.evaluate(() => { const f = document.querySelector('.mk-form'); f.scrollTop = 0; document.querySelector('.mk-body').scrollTop = 0; });
    const r = await scrollDown(page, h, vp === 'phone', 34);
    h.assert.equal(r.back.length, 0, vp + ' ' + id + ' ' + mode + ': the list moved back by itself ' + r.back.length + ' times (' + r.back.slice(0, 4).join(', ') + ')');
    h.assert(r.top >= r.end - 3, vp + ' ' + id + ' ' + mode + ': scrolling reaches the end (' + r.top + ' of ' + r.end + ')');
    h.assert.equal(r.anchor, 'none', vp + ' ' + id + ': the browser does not move the list to "keep its place"');
    /* Picking a style leaves the list where it is, also once the preview has drawn. */
    const pick = await page.evaluate((sel) => {
      const sc = document.querySelector(sel), box = sc.getBoundingClientRect();
      let b = [...document.querySelectorAll('.mk-style')].filter((x) => { const q = x.getBoundingClientRect(); return q.height > 0 && q.top > box.top + 150 && q.bottom < Math.min(box.bottom, innerHeight) - 20 && x.getAttribute('aria-pressed') !== 'true'; })[0];
      if (!b) { b = [...document.querySelectorAll('.mk-style')].filter((x) => x.getBoundingClientRect().height > 0 && x.getAttribute('aria-pressed') !== 'true').pop(); if (b) b.scrollIntoView({ block: 'center' }); }
      if (!b) return null;
      const before = sc.scrollTop; b.click();
      return { before, style: b.getAttribute('data-style') };
    }, r.sel);
    h.assert(pick, vp + ' ' + id + ': a style card is on screen after scrolling');
    await page.waitForFunction((st) => LEStudioMakers.form().style === st, pick.style);
    await page.waitForTimeout(1500);
    const after = await page.evaluate((sel) => document.querySelector(sel).scrollTop, r.sel);
    h.assert(Math.abs(after - pick.before) <= 1, vp + ' ' + id + ': picking a style moved the list from ' + pick.before + ' to ' + after);
    h.assert.noErrors(page);
    await page.context().close();
  }
};

cases['the crafted quote looks fit short and long words in every size, keep every word as editable text, and carry their own sample photo'] = async ({ browser, base, h }) => {
  const page = await studio(h, browser, base);
  const r = await page.evaluate(async ([ids, WORDS]) => {
    const m = LE.makers.get('quote'), out = { problems: [], groups: {}, photos: {}, layers: 0, first: m.styles.slice(0, 16).map((s) => s.id + ':' + (s.group || '')) };
    const squash = (s) => String(s).replace(/[\s"“”]+/g, '').toLowerCase();
    for (const id of ids) {
      for (const sz of m.sizes) {
        for (const k of Object.keys(WORDS)) {
          let b;
          try { b = await LE.makers.build('quote', WORDS[k], { style: id, size: sz.id }); } catch (e) { out.problems.push(id + '/' + sz.id + '/' + k + ' threw ' + e.message); continue; }
          const pg = b.pages[0], where = id + '/' + sz.id + '/' + k;
          LE.makers.check(pg).forEach((p) => out.problems.push(where + ' ' + p.kind + ': ' + p.message));
          (b.warnings || []).forEach((w) => out.problems.push(where + ' warning ' + w.kind + ': ' + w.message));
          /* The quote is there in full as text layers, in reading order: nothing is flattened into a picture. */
          const words = pg.layers.filter((l) => l.type === 'text' && /^quote/.test(l.id)).map((l) => l.text).join('');
          if (squash(words) !== squash(WORDS[k].quote)) out.problems.push(where + ' the words are not all text layers: ' + words.slice(0, 60));
          if (WORDS[k].author && !pg.layers.some((l) => l.type === 'text' && l.id === 'author' && l.text.indexOf(WORDS[k].author) >= 0)) out.problems.push(where + ' no author text layer');
          pg.layers.forEach((l) => {
            if (l.type === 'text' && (l.x < -2 || l.y < -2 || l.x + l.w > pg.width + 2 || l.y + l.h > pg.height + 2)) out.problems.push(where + ' ' + l.id + ' leaves the page');
            if (l.type === 'text' && l.size < 20) out.problems.push(where + ' ' + l.id + ' is too small to read on a phone (' + l.size + ')');
            /* Stories keep clear of the app's own bars. */
            if (l.type === 'text' && sz.id === 'story' && (l.y < 200 || l.y + l.h > pg.height - 260)) out.problems.push(where + ' ' + l.id + ' sits under the story bars');
          });
          out.layers = Math.max(out.layers, pg.layers.length);
        }
      }
    }
    m.styles.forEach((s) => { const p = (m.sample.styles[s.id] || {}).photo; if (p) out.photos[s.id] = p; out.groups[s.group || 'more'] = (out.groups[s.group || 'more'] || 0) + 1; });
    return out;
  }, [FEATURED, WORDS]);
  h.assert(!r.problems.length, r.problems.length + ' problems: ' + r.problems.slice(0, 8).join(' | '));
  h.assert.equal(r.first.slice(0, 5).join(), 'editorial:featured,bold:featured,handwritten:featured,minimal:featured,photo:featured', 'the first five looks keep their ids and lead the featured set');
  h.assert.equal(r.first.slice(5).join(), FEATURED.map((x) => x + ':featured').join(), 'the crafted looks follow, in order');
  h.assert.equal(r.groups.luxury, 10, 'ten luxury looks');
  h.assert(r.layers <= 140, 'a made design stays light: at most ' + r.layers + ' layers');
  /* Sample photos: from our own stock library (CC0 or made for JustEdit), varied. */
  const stock = JSON.parse(fs.readFileSync(path.join(h.ROOT, 'assets/data/stock-local.json'), 'utf8')).images;
  const by = {};
  stock.forEach((im) => { (by[im.cat] = by[im.cat] || []).push(im); });
  const used = {};
  Object.keys(r.photos).forEach((st) => {
    /* The look every new form opens with keeps a bundled photo, so its first drawing needs no stock list. */
    const own = /^sample:([\w-]+)$/.exec(r.photos[st]);
    if (own) { h.assert(st === 'editorial' && fs.existsSync(path.join(h.ROOT, 'assets/photos/collage', own[1] + '.jpg')), st + ': the bundled sample photo exists'); used[own[1]] = 1; return; }
    const m = /^stock:([a-z0-9-]+)\.(\d+)$/.exec(r.photos[st]);
    h.assert(m && by[m[1]] && by[m[1]][+m[2]], st + ': the sample photo ' + r.photos[st] + ' is in our stock library');
    const im = by[m[1]][+m[2]];
    h.assert(fs.existsSync(path.join(h.ROOT, im.file)), st + ': ' + im.file + ' exists');
    used[im.id] = 1;
  });
  h.assert(Object.keys(used).length >= 30, 'the sample photos vary: ' + Object.keys(used).length + ' different pictures');
  h.assert.noErrors(page);
};

cases['Make it with a crafted look puts ordinary layers in the editor: a line of the torn-paper look is edited as text'] = async ({ browser, base, h }) => {
  const page = await studio(h, browser, base);
  await page.evaluate(() => LEStudioMakers.open('quote', { mode: 'full', style: 'strips', values: { quote: 'Small steps every day.', author: 'Ana' } }));
  await page.waitForFunction(() => document.querySelector('.mk-canvas canvas.mk-render'), null, { timeout: 60000 });
  await page.click('.mk-foot .mk-make');
  await page.waitForFunction(() => !document.querySelector('.mk-sheet') && LEStudio.scene.layers().some((l) => l.type === 'text'), null, { timeout: 60000 });
  const r = await page.evaluate(() => {
    const sc = LEStudio.scene, ls = sc.layers(), line = ls.filter((l) => l.type === 'text' && /^quote/.test(l.id))[0];
    sc.update(line.id, { text: 'Tiny' });
    return { types: [...new Set(ls.map((l) => l.type))].sort().join(), words: ls.filter((l) => l.type === 'text' && /^quote/.test(l.id)).length, strips: ls.filter((l) => l.type === 'svg' && l.name === 'Paper strip').length, text: sc.layers().filter((l) => l.id === line.id)[0].text, maker: sc.toJSON().maker && sc.toJSON().maker.style };
  });
  h.assert.equal(r.types, 'svg,text', 'only text and drawn layers (no flattened picture): ' + r.types);
  h.assert(r.words >= 1 && r.strips === r.words, 'a paper strip under every line of words: ' + r.strips + ' strips, ' + r.words + ' lines');
  h.assert.equal(r.text, 'Tiny', 'a line is edited like any text');
  h.assert.equal(r.maker, 'strips', 'the page remembers its look for Edit details');
  h.assert.noErrors(page);
};

module.exports = cases;
