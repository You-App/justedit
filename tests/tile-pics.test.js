'use strict';
/* Ready-made tile pictures (docs/LOADING.md "Ready-made tiles"): gradient and pattern sheets (scripts/tile-pics.js) and the
   Looks page's sample cards (scripts/look-samples.js). Every preset and built-in look has its picture, within its byte
   budget, in step with its source; tiles show a colour or their picture at first paint, nothing is drawn live, no shift. */
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const { srcHash: tileSrc } = require('../scripts/tile-pics.js');
const { srcHash: lookSrc } = require('../scripts/look-samples.js');
const size = (rel) => fs.statSync(path.join(ROOT, rel)).size;

async function studio(h, browser, base, vp) {
  const page = await h.studioWithSample(browser, base, vp || 'desktop');
  await h.need(page, ['background', 'gradients', 'patterns']);
  return page;
}
function sheetsOk(h, lib, T, budget) {
  h.assert(T && Array.isArray(T.ids) && T.ids.length, lib + ': no map (run node scripts/tile-pics.js ' + lib + ')');
  h.assert(T.k.length === T.ids.length * 6, lib + ': one colour per tile');
  for (let k = 0; k * T.n < T.ids.length; k++) {
    const f = 'assets/img/tiles/' + lib + '-' + k + '.webp';
    h.assert(fs.existsSync(path.join(ROOT, f)), 'missing ' + f);
    h.assert(size(f) <= budget, f + ' is ' + size(f) + ' bytes (budget ' + budget + ')');
  }
}

const cases = {};
cases['gradients and patterns: a sheet picture for every preset, within budget, in step with the presets'] = async ({ browser, base, h }) => {
  const page = await studio(h, browser, base);
  const g = await page.evaluate(() => Promise.all([window.LEStudioGradients.tileList(), window.LEStudioGradients.tilePics()]));
  sheetsOk(h, 'gradients', g[1], 24 * 1024);
  h.assert.equal(g[1].ids.join(','), g[0].map((p) => p.id).join(','), 'gradient presets changed: run node scripts/tile-pics.js gradients');
  h.assert.equal(g[1].s, tileSrc(g[0]), 'gradient presets changed: run node scripts/tile-pics.js gradients');
  const p = await page.evaluate(() => Promise.all([window.LEStudioPatterns.presets().then((l) => l.map((x) => ({ id: x.id, spec: x.spec }))), window.LEStudioPatterns.tilePics()]));
  sheetsOk(h, 'patterns', p[1], 80 * 1024);
  h.assert.equal(p[1].s, tileSrc(p[0]), 'pattern presets changed: run node scripts/tile-pics.js patterns');
  h.assert.noErrors(page);
};

cases['Background tiles: colour at first paint, the sheet picture next, no live drawing, no shift'] = async ({ browser, base, h }) => {
  for (const vp of ['desktop', 'phone']) {
    const page = await studio(h, browser, base, vp);
    /* Count live drawings: the gradient engine's worker pictures and the pattern engine's previews. */
    await page.evaluate(async () => {
      window.__live = 0;
      const G = await window.LE.gradBoot.load(null);
      if (!G || !G.pixelsAsync) throw new Error('no gradient engine');
      { const f = G.pixelsAsync; G.pixelsAsync = function () { window.__live++; return f.apply(this, arguments); }; }
      new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.__shift = (window.__shift || 0) + e.value; })).observe({ type: 'layout-shift' });
    });
    await h.openPanel(page, 'background', { tab: 'gradients' });
    await page.waitForSelector('#sx-panel-body .sxg-tile .sxg-art', { timeout: 15000 });
    const first = await page.evaluate(() => [...document.querySelectorAll('#sx-panel-body .sxs-grid .sxg-art')].filter((n) => { const r = n.getBoundingClientRect(); return r.width > 0 && r.top < innerHeight && r.bottom > 0; }).map((n) => getComputedStyle(n).backgroundColor !== 'rgba(0, 0, 0, 0)' || /url\(/.test(n.style.backgroundImage)));
    h.assert(first.length && first.every(Boolean), vp + ': gradient tiles empty at first paint: ' + first);
    await page.waitForFunction(() => document.querySelectorAll('#sx-panel-body .sxs-grid .sxg-art.is-pic').length >= 2, null, { timeout: 15000 });
    const s0 = await page.evaluate(() => window.__shift || 0);
    await page.waitForTimeout(600);
    h.assert.equal(await page.evaluate(() => window.__live), 0, vp + ': gradient tiles drawn live');
    h.assert(await page.evaluate((s) => (window.__shift || 0) - s, s0) < 0.001, vp + ': tiles moved after they appeared');
    await h.openPanel(page, 'background', { tab: 'patterns' });
    await page.waitForFunction(() => document.querySelectorAll('#sx-panel-body .sxp-grid .sxp-tile i.is-pic').length >= 2, null, { timeout: 15000 });
    h.assert.noErrors(page);
    await page.context().close();
  }
};

cases['Elements gradients use the same sheets'] = async ({ browser, base, h }) => {
  const page = await studio(h, browser, base);
  await h.openPanel(page, 'elements', { tab: 'gradients' });
  await page.waitForFunction(() => document.querySelectorAll('#sx-panel-body .gs-art.is-pic').length >= 4, null, { timeout: 20000 });
  h.assert.noErrors(page);
};

cases['Looks page: every built-in look has its sample card, within budget, in step with the look'] = async ({ browser, base, h }) => {
  const page = await h.open(browser, base, '/recipes/studio/', 'desktop');
  await page.evaluate(() => window.LERecipesPage.moreLooks());
  await page.waitForFunction(() => !!window.LE.looks, null, { timeout: 20000 });
  await page.waitForTimeout(300);
  const r = await page.evaluate(() => { const P = window.LERecipesPage; return { ids: P.builtins(), pics: window.LE.recipes2.lookPics, src: P.builtins().map((id) => P.lookSource(id)) }; });
  const missing = r.ids.filter((id) => !r.pics[id]);
  h.assert(!missing.length, 'looks without a sample card: ' + missing.join(', ') + ' (run node scripts/look-samples.js)');
  const stale = r.ids.filter((id, i) => r.pics[id][3] !== lookSrc(r.src[i]));
  h.assert(!stale.length, 'sample cards older than their looks: ' + stale.join(', ') + ' (run node scripts/look-samples.js)');
  r.ids.forEach((id) => {
    h.assert(size('assets/photos/looks/' + id + '.webp') <= 16 * 1024, id + ' 1x over 16 KB');
    h.assert(size('assets/photos/looks/' + id + '@2x.webp') <= 48 * 1024, id + ' 2x over 48 KB');
  });
  h.assert.noErrors(page);
};

cases['Looks page: sample cards at once with the original-to-look fade, paused off screen, still with reduced motion; live after a photo'] = async ({ browser, base, h }) => {
  const page = await h.open(browser, base, '/recipes/studio/', 'desktop');
  await page.waitForFunction(() => document.querySelectorAll('#rx-looks .rx-tile.is-demo.is-ready').length >= 6 && document.querySelector('#rx-looks .rx-tile.is-demo.is-ready.is-live'), null, { timeout: 15000 });
  const st = await page.evaluate(() => {
    const t = [...document.querySelectorAll('#rx-looks .rx-tile.is-demo')];
    const on = t.filter((x) => x.classList.contains('is-live') && x.classList.contains('is-ready'));
    const off = t.filter((x) => !x.classList.contains('is-live'));
    const anim = (x) => getComputedStyle(x.querySelector('img.is-after')).animationName;
    return { n: t.length, colour: t.every((x) => x.querySelector('.rx-tile-art').style.backgroundColor), on: on.map(anim), off: off.map(anim), blobs: [...document.querySelectorAll('#rx-looks img')].filter((i) => /^blob:/.test(i.src)).length };
  });
  h.assert(st.n >= 8, 'sample cards: ' + st.n);
  h.assert(st.colour, 'every card has its colour');
  h.assert(st.on.length && st.on.every((a) => a === 'rx-wipe-clip'), 'cards on screen slide before and after: ' + st.on);
  h.assert(st.off.every((a) => a !== 'rx-wipe-clip'), 'cards off screen are still: ' + st.off);
  h.assert.equal(st.blobs, 0, 'no card drawn live before a photo');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  h.assert(await page.evaluate(() => [...document.querySelectorAll('#rx-looks .rx-tile.is-demo.is-live img.is-after')].every((i) => getComputedStyle(i).animationName === 'none' && getComputedStyle(i).opacity === '1')), 'reduced motion: the look, still');
  /* A photo: the cards are drawn live from it, as before. */
  await page.evaluate(() => window.LERecipesPage.openSample('travel-05'));
  await page.waitForFunction(() => window.LERecipesPage.state.photo && document.querySelectorAll('#rx-looks .rx-tile.is-demo').length === 0, null, { timeout: 20000 });
  await page.waitForFunction(() => [...document.querySelectorAll('#rx-looks .rx-tile:not(.is-none) img.is-after')].some((i) => /^blob:/.test(i.src)), null, { timeout: 20000 });
  h.assert.noErrors(page);
};

cases['studio Recipes list without a photo (a page without Edit photo): the same ready-made cards, no live drawing'] = async ({ browser, base, h }) => {
  const page = await h.newDesign(browser, base, 'desktop', 'Instagram post');
  await h.need(page, ['recipes']);
  /* Edit photo owns the "recipes" id in the studio and needs a photo; the list itself is drawn here into a host. */
  await page.evaluate(() => { const d = document.createElement('div'); d.id = 'rx-host'; d.style.cssText = 'position:fixed;left:0;top:0;width:360px;height:900px;overflow:auto;z-index:9999;background:#fff'; document.body.appendChild(d); window.LEStudioPanels._recipes.render(window.LEStudio, d, {}); });
  await page.waitForFunction(() => document.querySelectorAll('#rx-host .sxr-card.is-demo.has-art').length >= 4, null, { timeout: 20000 });
  const st = await page.evaluate(() => {
    const d = [...document.querySelectorAll('#rx-host .sxr-card.is-demo')];
    return { n: d.length, orig: d.every((x) => x.querySelector('img.is-demo-orig')), live: [...document.querySelectorAll('#rx-host .sxr-card img')].filter((i) => /^data:/.test(i.src)).length,
      fade: d.filter((x) => x.classList.contains('is-live') && x.classList.contains('has-art')).map((x) => getComputedStyle(x.querySelector('img.is-after')).animationName) };
  });
  h.assert(st.n >= 10 && st.orig, 'ready-made cards with their originals: ' + st.n);
  h.assert.equal(st.live, 0, 'no card drawn live before a photo');
  h.assert(st.fade.length && st.fade.every((a) => a === 'sxr-wipe-clip'), 'cards on screen slide before and after: ' + st.fade);
  h.assert.noErrors(page);
};

module.exports = cases;
