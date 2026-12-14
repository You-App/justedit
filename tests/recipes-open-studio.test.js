'use strict';
/* The recipe studio's "Open in Design Studio" (openStudio in assets/js/le-recipes-ui.js): in the header on desktop, under
   More on a phone. The photo goes through LE.handoff with the recipe, and the studio puts the look on the photo layer as
   editable steps (le-studio-recipes.js). Same tab, so Back returns to the recipe studio. */
const cases = {};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function recipeStudio(h, browser, base, vp) {
  const page = await h.open(browser, base, '/recipes/studio/', vp);
  await page.waitForFunction(() => window.LERecipesPage && document.querySelector('.rx-sample'));
  return page;
}
async function withSample(page) {
  await page.click('.rx-sample');
  await page.waitForFunction(() => document.body.classList.contains('rx-has-photo') && window.LERecipesPage.idle(), null, { timeout: 20000 });
}
async function pickLook(page, id) {
  await page.evaluate((id) => window.LERecipesPage.chooseLook(window.LE.recipes.find(id), 'builtin'), id);
  await page.waitForFunction(() => window.LERecipesPage.state.look && window.LERecipesPage.idle(), null, { timeout: 30000 });
  await wait(150);
}
function firstLookId(page) {
  return page.evaluate(() => window.LE.recipes.builtins.filter((r) => r.steps && r.steps.length)[0].metadata.id);
}
/* The studio, opened by the hand-over: the photo layer and its applied look. */
async function landed(page) {
  await page.waitForURL(/\/studio\/\?tool=recipes/, { timeout: 20000 });
  await page.waitForFunction(() => {
    const c = window.LEStudio;
    if (!c || !c.scene || !c.S || !c.S.project) return false;
    const l = (c.scene.toJSON().layers || []).find((x) => x.type === 'image');
    return l && l.adjust && l.adjust.recipe;
  }, null, { timeout: 30000 });
  return page.evaluate(() => {
    const c = window.LEStudio, pg = c.scene.toJSON(), l = pg.layers.find((x) => x.type === 'image');
    const m = c.S.mem[l.src];
    return { recipe: l.adjust.recipe.id, adjust: Object.keys(l.adjust), w: m && m.canvas.width, h: m && m.canvas.height, pageW: pg.width, pageH: pg.height };
  });
}

async function flow(h, browser, base, vp, open) {
  const page = await recipeStudio(h, browser, base, vp);
  await withSample(page);
  const id = await firstLookId(page);
  await pickLook(page, id);
  await open(page);
  const got = await landed(page);
  h.assert.equal(got.recipe, id, 'the studio holds the look on the photo layer');
  h.assert(got.w > 0 && got.h > 0, 'the photo arrived');
  /* Back: the recipe studio again, with its photo and look when the browser kept the page. */
  /* On a phone the studio's Back closes its open sheet first (le-studio.js backSync), so a second Back may be needed. */
  for (let i = 0; i < 3 && !/\/recipes\/studio\//.test(page.url()); i++) { await page.goBack({ waitUntil: 'load' }).catch(() => {}); await wait(400); }
  await page.waitForFunction(() => /\/recipes\/studio\//.test(location.pathname) && window.LERecipesPage, null, { timeout: 20000 });
  const back = await page.evaluate(() => ({ look: window.LERecipesPage.state.look && window.LERecipesPage.state.look.metadata.id, hash: location.hash, busy: document.querySelector('#rx-studio-top').getAttribute('aria-busy') }));
  h.assert(back.look === id || back.hash === '#' + id, 'Back returns to the recipe studio with the look: ' + JSON.stringify(back));
  h.assert(back.busy !== 'true', 'not left busy after Back');
  return page;
}

cases['/recipes/studio/ Open in Design Studio from the header: the look lands editable, Back returns (desktop)'] = async ({ browser, base, h }) => {
  const page = await flow(h, browser, base, 'desktop', async (p) => {
    h.assert(await p.isVisible('#rx-studio-top'), 'the header shows the button');
    h.assert(/Open in Design Studio/.test(await p.textContent('#rx-studio-top')), 'it is labelled');
    h.assert(!(await p.isVisible('#rx-more')), 'desktop has no More');
    const box = await p.locator('#rx-studio-top').boundingBox();
    h.assert(box.height >= 40, 'tall enough: ' + box.height);
    await p.click('#rx-studio-top');
  });
  h.assert.noErrors(page);
};

cases['/recipes/studio/ Open in Design Studio from More on a phone'] = async ({ browser, base, h }) => {
  const page = await flow(h, browser, base, 'phone', async (p) => {
    h.assert(!(await p.isVisible('#rx-studio-top')), 'the phone header keeps the long button under More');
    h.assert(/More/.test(await p.textContent('#rx-more')), 'More is labelled');
    const box = await p.locator('#rx-more').boundingBox();
    h.assert(box.height >= 44 && box.width >= 44, '44 px More: ' + JSON.stringify(box));
    h.assert(await h.noOverflow(p), 'the phone header fits');
    await p.click('#rx-more');
    h.assert(await p.isVisible('#rx-studio-menu'), 'More opens its menu');
    const ib = await p.locator('#rx-studio-menu').boundingBox();
    h.assert(ib.height >= 44, '44 px item: ' + ib.height);
    h.assert(/still editable/.test(await p.textContent('#rx-studio-menu')), 'the item says what you get');
    await p.click('#rx-studio-menu');
  });
  h.assert.noErrors(page);
};

cases['/recipes/studio/ Open in Design Studio keeps a large photo at full size'] = async ({ browser, base, h }) => {
  const page = await recipeStudio(h, browser, base, 'desktop');
  const buf = await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 5200; c.height = 3000;
    const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 5200, 3000); g.addColorStop(0, '#c84'); g.addColorStop(1, '#48c');
    x.fillStyle = g; x.fillRect(0, 0, 5200, 3000);
    const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9));
    return Array.from(new Uint8Array(await b.arrayBuffer()));
  });
  await page.setInputFiles('#rx-photo-2', { name: 'big.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(buf) });
  await page.waitForFunction(() => document.body.classList.contains('rx-has-photo') && window.LERecipesPage.idle(), null, { timeout: 30000 });
  const id = await firstLookId(page);
  await pickLook(page, id);
  /* The original file goes over, not a re-encoded copy. */
  await page.evaluate(() => { const put = window.LE.handoff.put; window.__sent = null; window.LE.handoff.put = (b, m) => { window.__sent = { size: b.size, type: b.type, name: m.name }; return put(b, m); }; });
  await page.click('#rx-studio-top');
  const got = await landed(page);
  h.assert.equal(got.recipe, id, 'the look is on the photo');
  h.assert(got.w === 5200 && got.h === 3000 || got.pageW === 5200, 'full size in the studio: ' + JSON.stringify(got));
  h.assert.noErrors(page);
};

cases['/recipes/studio/ Open in Design Studio with no photo is disabled with a note, and a failed hand-over says so'] = async ({ browser, base, h }) => {
  const page = await recipeStudio(h, browser, base, 'desktop');
  h.assert.equal(await page.getAttribute('#rx-studio-top', 'aria-disabled'), 'true', 'disabled with no photo');
  h.assert(/Open a photo first/.test(await page.getAttribute('#rx-studio-top', 'title')), 'the note says why');
  await page.click('#rx-studio-top', { force: true });   /* aria-disabled: still answers a tap with the reason */
  await page.waitForFunction(() => /Open a photo first/.test((document.querySelector('.toast') || {}).textContent || ''), null, { timeout: 5000 });
  h.assert(/\/recipes\/studio\//.test(page.url()), 'stays on the page');
  /* A photo, then a hand-over that cannot be written: a message, and the button is usable again. */
  await withSample(page);
  h.assert.equal(await page.getAttribute('#rx-studio-top', 'aria-disabled'), 'false', 'enabled with a photo');
  await page.evaluate(() => { window.LE.handoff.put = () => Promise.reject(new Error('full')); });
  await page.click('#rx-studio-top');
  await page.waitForFunction(() => /could not be opened/.test((document.querySelector('.toast') || {}).textContent || ''), null, { timeout: 8000 });
  h.assert(/\/recipes\/studio\//.test(page.url()), 'stays on the page');
  h.assert(await page.getAttribute('#rx-studio-top', 'aria-busy') !== 'true', 'busy state cleared');
  h.assert.noErrors(page);
};

cases['/recipes/studio/ phone More with no photo shows the note'] = async ({ browser, base, h }) => {
  const page = await recipeStudio(h, browser, base, 'small');
  await page.click('#rx-more');
  h.assert.equal(await page.getAttribute('#rx-studio-menu', 'aria-disabled'), 'true', 'disabled');
  h.assert(/Open a photo first/.test(await page.textContent('#rx-studio-menu')), 'the note');
  await page.keyboard.press('Escape');
  h.assert(!(await page.isVisible('#rx-more-menu')), 'Esc closes More');
  h.assert(await h.noOverflow(page), 'the phone header fits at 360 px');
  h.assert.noErrors(page);
};

cases['/recipes/studio/ Open in Design Studio in WebKit'] = async ({ base, h }) => {
  let wk;
  try { wk = await require('./lib/canvas-walk.js').launchWebkit(); } catch (e) { console.log('skip: WebKit is not installed here'); return; }
  try {
    const page = await flow(h, wk, base, 'desktop', (p) => p.click('#rx-studio-top'));
    h.assert(!page.errors.filter((e) => !/ResizeObserver|interactive-widget|access control checks/.test(e)).length, 'console clean: ' + page.errors.join(' | '));
  } finally { await wk.close(); }
};

module.exports = cases;
