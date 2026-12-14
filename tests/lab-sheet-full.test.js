'use strict';
/* The maker dialogs' drawer on a phone (le-studio-lab.js phoneSheet, docs/STUDIO-LAB.md "The drawer on a phone"), by a real
   finger (Chromium touch through CDP). December 2026, the owner's phone: at half the fixed rows (stage bar, tabs, search,
   chips, a two-row footer) left no room for one style picture, and full hid the picture. Now, for the Shape studio and Mockups
   (dialogs and their own pages), Word art and the Pattern maker:
   - at half two whole rows of the library's tiles show under its search line;
   - a drag up from the grip, or from a tile, pulls it to full; at full the picture is a strip on top and most of the screen is
     the list;
   - at full the list scrolls to its end from any of nine points; the rows on top slide away on the way down and come back on
     the way up;
   - a style tapped at the bottom of the list is applied at once, shows in the strip, and the sheet does not move;
   - a tap on the strip, or a pull down, brings the picture back large. */
const cases = {};

const SIZES = [[390, 664], [390, 844], [375, 667], [360, 740]];

async function openLab(browser, base, h, kind, w, hh) {
  const vp = { viewport: { width: w, height: hh } };
  let page;
  if (kind === 'shape') {
    page = await h.open(browser, base, '/studio/?tool=shape-studio', 'phone', vp);
    await page.waitForFunction(() => document.querySelector('.sxsl-host') && document.querySelector('.sxsl-host').getAttribute('data-state') === 'ready', null, { timeout: 25000 });
  } else if (kind === 'shapepage') {
    page = await h.open(browser, base, '/svg-shape-generator/studio/', 'phone', vp);
    await page.waitForFunction(() => document.querySelector('#ss[data-state="ready"], [data-state="ready"] .sx-lab, .ss-page[data-state="ready"]'), null, { timeout: 25000 });
  } else if (kind === 'wordart') {
    page = await h.open(browser, base, '/studio/?tool=word-art', 'phone', vp);
    await page.waitForSelector('.sx-lab-sheet', { timeout: 25000 });
  } else if (kind === 'mockup') {
    page = await h.open(browser, base, '/studio/?tool=mockup', 'phone', vp);
    await page.waitForSelector('.sx-lab-sheet', { timeout: 25000 });
  } else if (kind === 'mockuppage') {
    page = await h.open(browser, base, '/mockup-generator/studio/', 'phone', vp);
    await page.waitForSelector('.sx-lab-sheet', { timeout: 25000 });
  } else if (kind === 'pattern') {
    page = await h.open(browser, base, '/studio/', 'phone', vp);
    await page.waitForFunction(() => window.LEStudio && window.LEStudio.scene);
    await page.evaluate(() => window.LEStudio.useSample());
    await page.waitForTimeout(400);
    await h.openPanel(page, 'background', { tab: 'patterns' });
    await page.waitForFunction(() => !!document.querySelector('.sxp-make'), null, { timeout: 15000 });
    await page.evaluate(() => document.querySelector('.sxp-make').click());
    await page.waitForSelector('#sx-modal .sx-lab-sheet', { timeout: 20000 });
  }
  page.setDefaultTimeout(20000);
  /* the library in front (Word art opens on its words) */
  await page.evaluate(() => { const b = document.querySelector('.sx-lab-tabs [data-tab="library"]'); if (b) b.click(); });
  await page.waitForFunction(() => document.querySelectorAll('.sx-lab-lib .sx-lab-tile').length >= 6, null, { timeout: 20000 });
  await page.waitForTimeout(1200);
  return page;
}

const state = (page) => page.evaluate(() => {
  const r = document.querySelector('.sx-lab'), w = r.querySelector('.sx-lab-sheet'), lib = r.querySelector('.sx-lab-lib');
  const st = r.querySelector('.sx-lab-stage').getBoundingClientRect(), wb = w.getBoundingClientRect(), lb = lib.getBoundingClientRect();
  const foot = document.querySelector('.sx-modal-foot, .ss-foot'), fb = foot && foot.offsetParent ? foot.getBoundingClientRect().top : innerHeight;
  const bottom = Math.min(lb.bottom, fb, innerHeight);
  let rows = 0, last = null, inView = 0;
  [...lib.querySelectorAll('.sx-lab-tile')].forEach((t) => {
    const b = t.getBoundingClientRect();
    if (!b.height) return;
    const whole = b.top >= lb.top - 1 && b.bottom <= bottom + 1;
    if (whole) inView++;
    if (whole && (last === null || b.top > last + 4)) { rows++; last = b.top; }
  });
  /* the drawing on the stage: the biggest picture-like child of the canvas, and how much of it is above the sheet */
  const cv = r.querySelector('.sx-lab-stage-canvas');
  let art = 0;
  cv.querySelectorAll('svg, canvas, img').forEach((e) => { const b = e.getBoundingClientRect(); const h = Math.min(b.bottom, wb.top) - Math.max(b.top, st.top); if (b.width > 20 && h > art) art = h; });
  return { at: r.getAttribute('data-sheet'), top: Math.round(wb.top), L: r.clientHeight, rootTop: Math.round(r.getBoundingClientRect().top), stageBottom: Math.round(st.bottom), art: Math.round(art), rows, inView, listH: Math.round(bottom - Math.max(lb.top, wb.top)), vh: innerHeight, st: Math.round(lib.scrollTop), max: lib.scrollHeight - lib.clientHeight, away: r.classList.contains('is-top-away'), moving: !!w.style.transform && w.style.transform !== 'none' };
});

/* a finger: down, moves 16 ms apart, up. hold: it rests before it lifts, so the list is not flung (a tap on a list that is
   still flying only stops it, on a phone as here) */
async function drag(page, from, to, steps, hold) {
  const cdp = await page.context().newCDPSession(page);
  const n = steps || 12;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from.x, y: from.y, id: 1 }] });
  for (let i = 1; i <= n; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x + (to.x - from.x) * i / n, y: from.y + (to.y - from.y) * i / n, id: 1 }] });
    await page.waitForTimeout(16);
  }
  if (hold) { for (let i = 0; i < 4; i++) { await page.waitForTimeout(40); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: to.x, y: to.y, id: 1 }] }); } }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach().catch(() => {});
}
async function tap(page, x, y) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
  await page.waitForTimeout(40);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach().catch(() => {});
}
const rest = (page) => page.waitForTimeout(800);

async function walk(page, h, tag, shots) {
  /* half: two whole rows of styles */
  let a = await state(page);
  h.assert.equal(a.at, 'half', tag + ' opens at half');
  h.assert(a.rows >= 2, tag + ' at half two whole rows of styles: ' + JSON.stringify(a));
  if (shots) await page.screenshot({ path: shots + '-half.png' });
  /* the grip, up: full; the picture is a strip on top, the list most of the screen */
  const g = await page.locator('.sx-lab-grip').boundingBox();
  await drag(page, { x: g.x + g.width / 2, y: g.y + 8 }, { x: g.x + g.width / 2, y: g.y - 260 });
  await rest(page);
  let b = await state(page);
  h.assert.equal(b.at, 'full', tag + ' grip up: full ' + JSON.stringify(b));
  h.assert(b.top > b.rootTop + 40 && b.art >= 30, tag + ' at full the picture is a strip on top: ' + JSON.stringify(b));
  h.assert(b.listH >= b.vh * 0.5, tag + ' at full most of the screen is the list: ' + JSON.stringify(b));
  h.assert(b.inView >= 6, tag + ' at full at least two rows of styles under the search line: ' + JSON.stringify(b));
  if (shots) await page.screenshot({ path: shots + '-full.png' });
  /* a tap on the strip: half */
  await tap(page, 30, b.rootTop + 16);
  await rest(page);
  a = await state(page);
  h.assert.equal(a.at, 'half', tag + ' a tap on the strip brings the picture back');
  /* a drag up that starts on a style: full, and nothing was picked */
  const picked0 = await page.evaluate(() => { const t = document.querySelector('.sx-lab-lib .sx-lab-tile[aria-pressed="true"], .sx-lab-lib .sx-lab-tile[aria-current="true"]'); return t ? t.textContent : ''; });
  const tile = await page.evaluate(() => { const lb = document.querySelector('.sx-lab-lib').getBoundingClientRect(); const t = [...document.querySelectorAll('.sx-lab-lib .sx-lab-tile')].map((e) => e.getBoundingClientRect()).filter((r) => r.height && r.top > lb.top && r.bottom < innerHeight - 60)[1]; return t && { x: t.x + t.width / 2, y: t.y + t.height / 2 }; });
  h.assert(tile, tag + ' a style in view at half');
  await drag(page, tile, { x: tile.x, y: tile.y - 200 });
  await rest(page);
  b = await state(page);
  h.assert.equal(b.at, 'full', tag + ' a drag up from a style: full');
  const picked1 = await page.evaluate(() => { const t = document.querySelector('.sx-lab-lib .sx-lab-tile[aria-pressed="true"], .sx-lab-lib .sx-lab-tile[aria-current="true"]'); return t ? t.textContent : ''; });
  h.assert.equal(picked1, picked0, tag + ' the drag picked nothing');
  /* at full the list scrolls to its end from nine points; the rows on top slide away on the way down */
  const box = await page.evaluate(() => { const lb = document.querySelector('.sx-lab-lib').getBoundingClientRect(); const f = document.querySelector('.sx-modal-foot, .ss-foot'); const bot = Math.min(lb.bottom, f && f.offsetParent ? f.getBoundingClientRect().top : innerHeight); return { x: lb.x, w: lb.width, y: lb.top, h: bot - lb.top }; });
  let first = true;
  for (const fy of [0.15, 0.5, 0.85]) for (const fx of [0.2, 0.5, 0.8]) {
    /* the first from the top of the list, the others from 900 px before its end (time) */
    await page.evaluate((f) => { const l = document.querySelector('.sx-lab-lib'); l.scrollTop = f ? 0 : Math.max(0, l.scrollHeight - l.clientHeight - 900); }, first);
    first = false;
    await page.waitForTimeout(250);
    const p = { x: Math.round(box.x + box.w * fx), y: Math.round(box.y + box.h * fy) };
    let s = await state(page), sawAway = false, most = 0;
    for (let i = 0; i < 40 && s.st < s.max - 2; i++) {
      await drag(page, p, { x: p.x, y: Math.max(8, p.y - Math.round(box.h * 0.6)) }, 8, true);
      await page.waitForTimeout(100);
      s = await state(page);
      if (s.away) { sawAway = true; most = Math.max(most, s.rows); }
    }
    h.assert(s.st >= s.max - 2 && s.at === 'full', tag + ' scrolled to the end from ' + fx + ',' + fy + ': ' + JSON.stringify(s));
    h.assert(sawAway || s.max < 200, tag + ' the rows on top slid away on the way down from ' + fx + ',' + fy);
    h.assert(!sawAway || most >= 3, tag + ' with the rows on top away, at least three rows of styles: ' + most + ' from ' + fx + ',' + fy);
  }
  /* the way up: the rows come back */
  await drag(page, { x: box.x + box.w / 2, y: box.y + box.h * 0.3 }, { x: box.x + box.w / 2, y: box.y + box.h * 0.3 + 140 }, 8, true);
  await page.waitForTimeout(500);
  h.assert(!(await state(page)).away, tag + ' a little scroll up brings the rows on top back');
  await page.evaluate(() => { const l = document.querySelector('.sx-lab-lib'); l.scrollTop = l.scrollHeight; });
  await page.waitForTimeout(900);
  /* a style at the bottom: applied at once, in the strip, and the sheet stays */
  const before = await state(page);
  const target = await page.evaluate(() => {
    const lb = document.querySelector('.sx-lab-lib').getBoundingClientRect(), f = document.querySelector('.sx-modal-foot, .ss-foot');
    const bot = Math.min(lb.bottom, f && f.offsetParent ? f.getBoundingClientRect().top : innerHeight);
    const all = [...document.querySelectorAll('.sx-lab-lib .sx-lab-tile')].filter((e) => { const r = e.getBoundingClientRect(); return r.height && r.top >= lb.top && r.bottom <= bot && e.getAttribute('aria-pressed') !== 'true' && e.getAttribute('aria-current') !== 'true'; });
    const t = all[all.length - 1]; if (!t) return null;
    t.setAttribute('data-test-last', '1');
    const r = t.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height * 0.35, hit: (document.elementFromPoint(r.x + r.width / 2, r.y + r.height * 0.35) || {}).className };
  });
  h.assert(target, tag + ' a style at the bottom of the list');
  const art0 = await page.evaluate(() => document.querySelector('.sx-lab-stage-canvas').innerHTML.length + ':' + document.querySelector('.sx-lab-stage-canvas').innerHTML.slice(0, 4000));
  await tap(page, target.x, target.y);
  await page.waitForTimeout(1500);
  const after = await state(page);
  const chosen = await page.evaluate(() => { const t = document.querySelector('[data-test-last]'); return t && (t.getAttribute('aria-pressed') === 'true' || t.getAttribute('aria-current') === 'true'); });
  const art1 = await page.evaluate(() => document.querySelector('.sx-lab-stage-canvas').innerHTML.length + ':' + document.querySelector('.sx-lab-stage-canvas').innerHTML.slice(0, 4000));
  h.assert(chosen, tag + ' the style tapped is the one chosen: ' + JSON.stringify([target, before.st, after.st, after.at, await page.evaluate(() => { const t = document.querySelector('[data-test-last]'); return t ? t.outerHTML.slice(0, 160) : 'gone'; })]));
  h.assert(art1 !== art0 || (await page.evaluate(() => !!document.querySelector('.sx-lab-stage-canvas canvas'))), tag + ' the picture changed');
  h.assert(after.at === 'full' && Math.abs(after.top - before.top) <= 2 && Math.abs(after.st - before.st) <= 40, tag + ' the sheet did not move: ' + JSON.stringify([before, after]));
  h.assert(after.art >= 30, tag + ' the strip shows the picture: ' + JSON.stringify(after));
  if (shots) await page.screenshot({ path: shots + '-picked.png' });
  /* pull down from the grip: half, then peek, the picture large again */
  await page.evaluate(() => { document.querySelector('.sx-lab-lib').scrollTop = 0; });
  await page.waitForTimeout(300);
  let gg = await page.locator('.sx-lab-grip').boundingBox();
  await drag(page, { x: gg.x + gg.width / 2, y: gg.y + 8 }, { x: gg.x + gg.width / 2, y: gg.y + 8 + 120 });
  await rest(page);
  a = await state(page);
  h.assert(a.at === 'half', tag + ' pulled down a little: half ' + JSON.stringify(a));
  h.assert(a.rows >= 2, tag + ' back at half, two rows: ' + JSON.stringify(a));
  gg = await page.locator('.sx-lab-grip').boundingBox();
  await drag(page, { x: gg.x + gg.width / 2, y: gg.y + 8 }, { x: gg.x + gg.width / 2, y: gg.y + 400 });
  await rest(page);
  const c = await state(page);
  h.assert(c.at === 'peek' && c.art > a.art, tag + ' pulled further: peek, the picture larger ' + JSON.stringify([a.art, c.art]));
  if (shots) await page.screenshot({ path: shots + '-peek.png' });
  h.assert.noErrors(page);
}

const SHOTS = process.env.LAB_SHOTS || '';
for (const kind of ['shape', 'shapepage', 'wordart', 'mockup', 'mockuppage', 'pattern']) {
  for (const [w, hh] of (kind === 'shape' || kind === 'shapepage' ? SIZES : [[390, 664], [390, 844]])) {
    cases[kind + ' ' + w + 'x' + hh + ': two rows at half; pulled to full by the grip and from a style; the list scrolls from nine points; a style at the bottom applies in the strip; pulled down again'] = async ({ browser, base, h }) => {
      const page = await openLab(browser, base, h, kind, w, hh);
      await walk(page, h, kind + ' ' + w + 'x' + hh, SHOTS && (SHOTS + '/' + kind + '-' + w + 'x' + hh));
      await page.context().close();
    };
  }
}

cases['phone on its side (844x390): the dialogs fill the screen and the footer is one row'] = async ({ browser, base, h }) => {
  for (const kind of ['shape', 'mockup']) {
    const vp = { viewport: { width: 844, height: 390 } };
    const page = await h.open(browser, base, kind === 'shape' ? '/studio/?tool=shape-studio' : '/studio/?tool=mockup', 'phone', vp);
    await page.waitForSelector('.sx-modal-card.is-lab .sx-lab', { timeout: 25000 });
    await page.waitForTimeout(1200);
    const r = await page.evaluate(() => { const c = document.querySelector('.sx-modal-card.is-lab'), f = document.querySelector('.sx-modal-card.is-lab .sx-modal-foot'), s = document.querySelector('.sx-lab-stage'); return { cw: c.offsetWidth, ch: c.offsetHeight, foot: f.offsetHeight, stage: s.offsetHeight }; });
    h.assert(r.cw >= 840 && r.ch >= 386, kind + ': the dialog fills the screen ' + JSON.stringify(r));
    h.assert(r.foot <= 64, kind + ': the footer is one row ' + JSON.stringify(r));
    if (SHOTS) await page.screenshot({ path: SHOTS + '/' + kind + '-844x390.png' });
    h.assert.noErrors(page);
    await page.context().close();
  }
};

module.exports = cases;
