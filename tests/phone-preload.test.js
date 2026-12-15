'use strict';
/* Phones get the basic edits' files before editing starts, with the pet race while they download (assets/js/le-phone-gate.js,
   docs/LOADING.md "Phones: the basic edits first"), and the recipe studio's sliders draw while they move
   (assets/js/le-recipes-ui.js) on the engine's lookup tables (le-engine.js adjust).
   The gate is off under automation unless a test sets window.LE_PHONE_GATE = true, so the rest of the suite is unchanged. */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const cases = {};

const STUDIOS = [
  { url: '/studio/', kind: 'design', title: 'Getting the Design Studio ready', mods: ['color', 'tools', 'ctxmenu', 'pages', 'photo', 'lookslib', 'looks', 'fontlib', 'fontorig', 'textlayouts', 'assets', 'elements', 'export', 'share'] },
  { url: '/pdf-studio/', kind: 'pdf', title: 'Getting the PDF Studio ready', mods: ['inspector', 'edittext', 'editable'], check: () => !!window.pdfjsLib },
  { url: '/recipes/studio/', kind: 'recipes', title: 'Getting the recipe studio ready', check: () => !!(window.LE.recipesExport && window.LE.fx) },
  { url: '/mockup-generator/studio/', kind: 'lab', title: 'Getting the studio ready' },
  { url: '/gradient-maker/studio/', kind: 'lab', title: 'Getting the studio ready' },
  { url: '/svg-shape-generator/studio/', kind: 'lab', title: 'Getting the studio ready' }
];
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 };

/* A phone page with the gate on. delay: ms added to every script and style, so the race is on screen long enough to look at. */
async function phone(browser, base, url, o) {
  o = o || {};
  const ctx = await browser.newContext(Object.assign({ serviceWorkers: 'block', colorScheme: o.theme || 'light', reducedMotion: o.still ? 'reduce' : 'no-preference' }, o.device || PHONE));
  await ctx.addInitScript((x) => {
    if (x.gate !== 'auto') window.LE_PHONE_GATE = true;
    else Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false, configurable: true });
    window.LE_LOAD_NO_WARM = true;
    try { localStorage.setItem('le-theme', x.theme || 'light'); localStorage.setItem('le-photo-setup', '"seen"'); } catch (e) { /* storage blocked */ }
    /* Every time the race is put on the page, and whether a click ever reached the page under it while it was up. */
    window.__gate = { added: 0, leaked: 0 };
    /* The loader as it first shows (taken at once: on a fast machine it can be gone a moment later). */
    const snap = () => {
      const g = document.getElementById('le-gate');
      if (!g || window.__gate.snap) return;
      const r = g.getBoundingClientRect(), hit = document.elementFromPoint(r.width / 2, r.height - 40);
      window.__gate.snap = { title: g.querySelector('h2').textContent, inert: !!document.body.inert, covers: r.width >= innerWidth && r.height >= innerHeight, ownsTaps: g.contains(hit), pets: g.querySelectorAll('.le-gate-pet svg').length, bar: !!g.querySelector('[role=progressbar]'), count: g.querySelector('.le-gate-count').textContent };
    };
    new MutationObserver((r) => r.forEach((m) => m.addedNodes.forEach((n) => { if (n.id === 'le-gate') { window.__gate.added++; snap(); } }))).observe(document, { childList: true, subtree: true });
    document.addEventListener('click', (e) => { const g = document.getElementById('le-gate'); if (g && !g.classList.contains('is-out') && !g.contains(e.target)) window.__gate.leaked++; }, true);
    /* A page the offline worker serves: a stand-in container whose controller is set (the real worker is blocked here). */
    if (x.controlled) {
      const never = () => new Promise(() => {});
      const sw = { controller: { state: 'activated', postMessage() {} }, ready: never(), register: never, getRegistration: () => Promise.resolve(undefined), getRegistrations: () => Promise.resolve([]), addEventListener() {}, removeEventListener() {} };
      Object.defineProperty(Navigator.prototype, 'serviceWorker', { get: () => sw, configurable: true });
    }
  }, { gate: o.gate, theme: o.theme, controlled: !!o.controlled });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('console', (m) => { if (m.type() === 'error') page.errors.push(m.text()); });
  page.on('pageerror', (e) => page.errors.push('pageerror: ' + e.message));
  /* The loader itself is small and asked for first, in the head; everything else is slowed. */
  if (o.delay) await page.route(/\.(js|css)(\?.*)?$/, async (r) => { if (!/le-phone-gate\.js/.test(r.request().url())) await new Promise((ok) => setTimeout(ok, o.delay)); r.continue().catch(() => {}); });
  if (o.route) await o.route(page);
  await page.goto(base + url, { waitUntil: 'commit' });
  return page;
}
const gateState = (page) => page.evaluate(() => window.LE && window.LE.phoneGate ? window.LE.phoneGate.state() : null);
const waitGate = (page, ms) => page.waitForFunction(() => window.LE && window.LE.phoneGate && window.LE.phoneGate.state().phase !== 'loading', null, { timeout: ms || 60000 });

cases['phones only: the loader is added on a phone, never on a desktop or a tablet, and is off under automation unless asked for'] = async ({ browser, base, h }) => {
  const asked = async (device, gate) => {
    const page = await phone(browser, base, '/studio/', { device, gate });
    const seen = [];
    page.on('request', (r) => { if (/le-phone-gate\.js/.test(r.url())) seen.push(r.url()); });
    await page.waitForLoadState('load');
    await page.waitForTimeout(400);
    const has = await page.evaluate(() => !!(window.LE && window.LE.phoneGate) || !!document.querySelector('script[src*="le-phone-gate.js"]'));
    await page.context().close();
    return has || seen.length > 0;
  };
  h.assert(await asked(PHONE, 'auto'), 'a phone (coarse pointer, short side under 600 px) gets the gate');
  h.assert(!(await asked({ viewport: { width: 1440, height: 900 } }, 'auto')), 'a desktop does not');
  h.assert(!(await asked({ viewport: { width: 820, height: 1180 }, isMobile: false, hasTouch: true }, 'auto')), 'a tablet does not');
  /* Under automation (navigator.webdriver) nothing changes for the rest of the suite. */
  const p = await h.open(browser, base, '/studio/', 'phone');
  h.assert(!(await p.evaluate(() => !!document.querySelector('script[src*="le-phone-gate.js"]'))), 'off under automation without LE_PHONE_GATE');
  await p.context().close();
};

STUDIOS.forEach((s) => {
  cases['phone ' + s.url + ': the race shows, the page cannot be used, then every file of the basic set is in and editing starts'] = async ({ browser, base, h }) => {
    const page = await phone(browser, base, s.url, { delay: s.kind === 'lab' ? 300 : 80 });
    await page.waitForFunction(() => window.__gate.snap, null, { timeout: 30000 });
    const during = await page.evaluate(() => window.__gate.snap);
    h.assert.equal(during.title, s.title, 'the line names the studio');
    h.assert(during.inert && during.covers && during.ownsTaps, 'while it loads the page is inert and every tap lands on the loader: ' + JSON.stringify(during));
    h.assert.equal(during.pets, 4, 'four pets race');
    h.assert(during.bar, 'a progress bar');
    h.assert(!/—/.test(during.title + during.count), 'no em dashes');
    await waitGate(page);
    const st = await gateState(page);
    h.assert.equal(st.phase, 'done', 'done: ' + JSON.stringify(st));
    h.assert.equal(st.failed.join(','), '', 'nothing failed');
    h.assert(st.shown, 'it was shown');
    if (s.mods) {
      const missing = await page.evaluate((ids) => ids.filter((id) => !window.LE.modules.loaded(id)), s.mods);
      h.assert.equal(missing.join(','), '', 'every module of the basic set ran before editing started');
    }
    if (s.check) h.assert(await page.evaluate(s.check), 'the studio\'s own libraries are in');
    await page.waitForFunction(() => !document.getElementById('le-gate'), null, { timeout: 5000 });
    h.assert(!(await page.evaluate(() => document.body.inert)), 'the page is usable again');
    h.assert.equal(await page.evaluate(() => window.__gate.leaked), 0, 'no click reached the page under the loader');
    if (s.kind === 'design') await page.waitForFunction(() => ['collage', 'cutout'].every((id) => window.LE.modules.state(id) !== 'waiting'), null, { timeout: 30000 });
    h.assert.noErrors(page);
    await page.context().close();
  };
});

cases['phone: a file of the basic set that fails offers Try again and Start editing anyway'] = async ({ browser, base, h }) => {
  let fail = true;
  const page = await phone(browser, base, '/studio/', { route: (p) => p.route(/le-studio-photo\.js/, (r) => (fail ? r.abort() : r.continue())) });
  await page.waitForFunction(() => window.LE && window.LE.phoneGate && window.LE.phoneGate.state().phase === 'error', null, { timeout: 60000 });
  const err = await page.evaluate(() => { const g = document.getElementById('le-gate'); return { text: g.querySelector('.le-gate-count').textContent, acts: [...g.querySelectorAll('.le-gate-acts button')].map((b) => b.textContent), hidden: g.querySelector('.le-gate-acts').hidden, focus: document.activeElement && document.activeElement.textContent, inert: document.body.inert }; });
  h.assert(/did not download/.test(err.text) && /photo editing/.test(err.text), 'says what did not download: ' + err.text);
  h.assert.equal(err.acts.join('|'), 'Try again|Start editing anyway', 'two labelled buttons');
  h.assert(!err.hidden && err.focus === 'Try again' && err.inert, 'Try again has the focus, the page is still held');
  fail = false;
  await page.click('#le-gate [data-gate=retry]');
  await waitGate(page);
  h.assert.equal((await gateState(page)).phase, 'done', 'Try again finishes once the file comes');
  h.assert(await page.evaluate(() => window.LE.modules.loaded('photo')), 'and the module is in');
  await page.context().close();

  const p2 = await phone(browser, base, '/studio/', { route: (p) => p.route(/le-studio-photo\.js/, (r) => r.abort()) });
  await p2.waitForFunction(() => window.LE && window.LE.phoneGate && window.LE.phoneGate.state().phase === 'error', null, { timeout: 60000 });
  await p2.click('#le-gate [data-gate=skip]');
  await p2.waitForFunction(() => !document.getElementById('le-gate') && !document.body.inert, null, { timeout: 5000 });
  h.assert(await p2.evaluate(() => window.LE.phoneGate.done.then((r) => r.skipped)), 'Start editing anyway lets the person in');
  await p2.context().close();
};

cases['phone: a file outside the basic set that fails never holds editing back'] = async ({ browser, base, h }) => {
  const page = await phone(browser, base, '/recipes/studio/', { route: (p) => p.route(/le-looks\.js/, (r) => r.abort()) });
  await waitGate(page);
  const st = await gateState(page);
  h.assert.equal(st.phase, 'done', 'editing starts');
  h.assert(st.failed.indexOf('looks') >= 0, 'the missing extra looks are noted: ' + st.failed.join(','));
  await page.context().close();
};

cases['phone, served by the offline worker: no loader when the files come at once (no waiting on purpose)'] = async ({ browser, base, h }) => {
  for (const url of ['/studio/', '/recipes/studio/', '/pdf-studio/']) {
    const page = await phone(browser, base, url, { controlled: true });
    await waitGate(page);
    const st = await gateState(page);
    h.assert(st.controlled, 'the page counts as served by the worker');
    h.assert(!st.shown && (await page.evaluate(() => window.__gate.added)) === 0, url + ': the race never went on the page: ' + JSON.stringify(st));
    await page.context().close();
  }
  /* Kept by the worker but slow to arrive (a slow phone running them): the race still never shows and editing is not held. */
  const page = await phone(browser, base, '/studio/', { controlled: true });
  await waitGate(page);
  await page.evaluate(async () => {
    const urls = [];
    window.LE.modules.list().filter((m) => window.LE.phoneGate.state().essentials.indexOf(m.id) >= 0).forEach((m) => { urls.push(new URL(m.src, location.href).href); if (m.css) urls.push(new URL(m.css, location.href).href); });
    urls.push(new URL('../assets/js/fx/le-fx-gl.js', location.href).href);
    const c = await caches.open('phone-preload-test');
    await Promise.all(urls.map((u) => c.put(u, new Response('/* kept */'))));
  });
  const p2 = await page.context().newPage();
  await p2.route(/\.(js|css)(\?.*)?$/, async (r) => { if (!/le-phone-gate\.js/.test(r.request().url())) await new Promise((ok) => setTimeout(ok, 500)); r.continue().catch(() => {}); });
  await p2.goto(base + '/studio/', { waitUntil: 'commit' });
  await waitGate(p2);
  const s2 = await gateState(p2);
  h.assert(s2.local === true && !s2.shown && (await p2.evaluate(() => window.__gate.added)) === 0, 'every held file kept: no race even when running them is slow: ' + JSON.stringify(s2));
  await p2.evaluate(() => caches.delete('phone-preload-test'));
  await page.context().close();
};

cases['phone: reduced motion is a still frame and a progress bar; dark mode; safe areas'] = async ({ browser, base, h }) => {
  const page = await phone(browser, base, '/recipes/studio/', { delay: 400, still: true, theme: 'dark' });
  await page.waitForSelector('#le-gate', { timeout: 30000 });
  const r = await page.evaluate(() => {
    const g = document.getElementById('le-gate'), pets = [...g.querySelectorAll('.le-gate-pet')];
    return {
      anim: pets.map((p) => getComputedStyle(p.querySelector('svg')).animationName + '/' + getComputedStyle(p.firstElementChild).animationName),
      moved: pets.map((p) => p.style.transform), bg: getComputedStyle(g).backgroundColor, ink: getComputedStyle(g.querySelector('h2')).color,
      bar: g.querySelector('[role=progressbar]').getAttribute('aria-valuenow'), pad: getComputedStyle(g).paddingTop
    };
  });
  h.assert(r.anim.every((a) => a === 'none/none'), 'nothing hops or sways: ' + r.anim.join(' '));
  h.assert(r.moved.every((t) => /translateX\(0px\)/.test(t)), 'the pets stand still at the start: ' + r.moved.join(' '));
  h.assert(r.bar != null, 'the progress bar carries the progress');
  h.assert.equal(r.bg, 'rgb(15, 15, 16)', 'dark background in dark mode');
  h.assert.equal(r.ink, 'rgb(242, 242, 243)', 'light ink in dark mode');
  const css = fs.readFileSync(path.join(ROOT, 'assets/js/le-phone-gate.js'), 'utf8');
  h.assert(/env\(safe-area-inset-top\)/.test(css) && /env\(safe-area-inset-bottom\)/.test(css), 'the loader keeps clear of the notch and the home bar');
  await waitGate(page);
  await page.context().close();
};

cases['size rule: on a phone, each studio\'s own files and its basic set stay under 4 MB raw (docs/LOADING.md)'] = async ({ browser, base, h }) => {
  const MAX = 4 * 1024 * 1024, out = [];
  for (const s of STUDIOS) {
    const page = await phone(browser, base, s.url);
    await waitGate(page);
    const r = await page.evaluate(() => {
      const at = window.LE.phoneGate.state().at;
      /* What the page loads on its own once it is idle is not counted, as in tests/loading.test.js (install, support, downloads,
         feedback, icon motion, the studio home's template and maker rows, panel extras). */
      const IDLE = /\/le-(icon-motion|feedback|pwa|pwa-more|support|downloads|skin-icons|panelux|panel-resize|trust|trust-brief|template-catalog|studio-templates|makers|studio-makers|orb)\.(css|js)$|\/studio-(templates|makers)\.css$/;
      const list = performance.getEntriesByType('resource').filter((e) => e.startTime <= at && /\.(js|css)(\?|$)/.test(e.name) && !IDLE.test(e.name.replace(/\?.*$/, '')));
      const seen = {};
      list.forEach((e) => { seen[e.name.replace(/\?.*$/, '')] = Math.max(seen[e.name.replace(/\?.*$/, '')] || 0, e.decodedBodySize || e.encodedBodySize || 0); });
      return Object.keys(seen).reduce((t, k) => t + seen[k], 0);
    });
    out.push(s.url + ' ' + (r / 1024 / 1024).toFixed(2) + ' MB');
    h.assert(r > 0 && r <= MAX, s.url + ' holds ' + (r / 1024 / 1024).toFixed(2) + ' MB of scripts and styles before editing, over 4 MB');
    await page.context().close();
  }
  console.log('  ' + out.join(', '));
};

cases['recipes on a phone: a slider draws while it moves (small, once a frame), the look is kept, full size on release'] = async ({ browser, base, h }) => {
  const file = await h.makeJpeg(browser, base, 3000, 2000, 'phone-preload-3000.jpg');
  const page = await phone(browser, base, '/recipes/studio/#amber-glow');
  await waitGate(page);
  await page.setInputFiles('#rx-photo', file);
  await page.waitForSelector('#rx-compare.is-ready', { timeout: 30000 });
  await page.waitForFunction(() => !document.getElementById('rx-stage').classList.contains('is-busy'), null, { timeout: 30000 });
  await page.click('.rx-tab[data-tab=adjust]');
  await page.waitForSelector('#rx-a-contrast');
  const r = await page.evaluate(async () => {
    const cv = document.querySelector('canvas.is-after'), x = cv.getContext('2d'), orig = x.drawImage, draws = [];
    x.drawImage = function (src) { draws.push({ t: performance.now(), w: src.width }); return orig.apply(this, arguments); };
    let lookRuns = 0;
    const apply = window.LE.applySteps;
    /* the look's own steps on the picture on screen (draft or full size; the look cards are smaller) */
    window.LE.applySteps = function (s, steps) { if (s.width >= 470 && (steps || []).some((st) => st && /^(temperature|split-tone)$/.test(st.operation))) lookRuns++; return apply.apply(this, arguments); };
    const el = document.getElementById('rx-a-contrast');
    const t0 = performance.now();
    for (let i = 1; i <= 24; i++) { el.value = String(i * 3); el.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((ok) => requestAnimationFrame(() => setTimeout(ok, 0))); }
    const during = draws.filter((d) => d.t > t0).length, small = draws.filter((d) => d.t > t0 && d.w < cv.width).length;
    el.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((ok) => setTimeout(ok, 1200));
    x.drawImage = orig; window.LE.applySteps = apply;
    return { during, small, last: draws[draws.length - 1].w, full: cv.width, lookRuns };
  });
  h.assert(r.during >= 6, 'the picture changes while the slider moves (' + r.during + ' draws for 24 moves)');
  h.assert(r.small >= Math.min(6, r.during), 'drafts are drawn from a screen-size copy (' + r.small + ' small of ' + r.during + ')');
  h.assert.equal(r.last, r.full, 'letting go draws it at full preview size');
  h.assert(r.lookRuns <= 2, 'the look itself is drawn once per size, not on every move (' + r.lookRuns + ' runs)');
  h.assert.noErrors(page);
  await page.context().close();
};

/* The Design Studio's Adjust on a phone (le-objects.js "Live drafts", le-engine.js LE.applyStepsAsync). */
async function studioPhoto(browser, base, h, file) {
  const page = await phone(browser, base, '/studio/');
  await waitGate(page);
  await page.waitForFunction(() => window.LEStudio && window.LEStudio.scene);
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-s=open]')]);
  await fc.setFiles(file);
  await page.waitForFunction(() => window.LEStudio.scene.layers().length === 1, null, { timeout: 30000 });
  await page.waitForFunction(() => { const s = window.LEStudio.scene, l = s.layers()[0], c = s._imageCache[l.id]; return c && c.canvas && c.canvas.width > 1000; }, null, { timeout: 30000 });
  return page;
}
cases['Design Studio on a phone: Adjust draws screen-size drafts while it moves, then the same full picture as a fresh one, and the same download'] = async ({ browser, base, h }) => {
  const file = await h.makeJpeg(browser, base, 4000, 3000, 'phone-preload-4000.jpg');
  const page = await studioPhoto(browser, base, h, file);
  await page.evaluate(() => { const S = window.LEStudio; S.scene.select([S.scene.layers()[0].id]); S.openPanel('adjust'); });
  await page.waitForFunction(() => [...document.querySelectorAll('#sx-panel-body input[type=range]')].some((i) => /contrast/i.test(i.getAttribute('aria-label') || '')), null, { timeout: 20000 });
  const seen = [];
  for (let i = 1; i <= 16; i++) {
    seen.push(await page.evaluate((v) => {
      const s = window.LEStudio.scene, id = s.layers()[0].id, l = [...document.querySelectorAll('#sx-panel-body input[type=range]')].find((x) => /contrast/i.test(x.getAttribute('aria-label') || ''));
      l.value = String(v); l.dispatchEvent(new Event('input', { bubbles: true }));
      return new Promise((ok) => requestAnimationFrame(() => setTimeout(() => { const c = s._imageCache[id]; ok({ draft: !!(c && c.draft), w: c && c.canvas ? c.canvas.width : 0, live: s._isLive(id) }); }, 0)));
    }, i * 3));
  }
  await page.evaluate(() => [...document.querySelectorAll('#sx-panel-body input[type=range]')].find((x) => /contrast/i.test(x.getAttribute('aria-label') || '')).dispatchEvent(new Event('change', { bubbles: true })));
  const drafts = seen.filter((x) => x.draft);
  h.assert(drafts.length >= 6, 'drafts while the slider moves: ' + JSON.stringify(seen.slice(0, 6)));
  h.assert(drafts.every((x) => x.w > 0 && x.w < 1000), 'a draft is the size the photo is shown, not the preview size: ' + drafts.map((x) => x.w).join(','));
  await page.waitForFunction(() => { const s = window.LEStudio.scene, c = s._imageCache[s.layers()[0].id]; return c && !c.draft && c.canvas.width > 1000; }, null, { timeout: 15000 });
  const r = await page.evaluate(async () => {
    const s = window.LEStudio.scene, id = s.layers()[0].id;
    const read = () => { const c = s._imageCache[id].canvas; return { w: c.width, h: c.height, d: Array.from(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.filter((v, i) => i % 97 === 0)) }; };
    const after = read();
    const contrast = s.layers()[0].adjust.contrast;
    /* the same picture made from nothing, once on this thread and once by the worker */
    const fresh = async (worker) => { window.LE._stepsWorker = worker; s._clearBitmaps(); s._mark(); await new Promise((ok) => { const t = setInterval(() => { const c = s._imageCache[id]; if (c && c.canvas && !c.draft) { clearInterval(t); ok(); } }, 30); }); return read(); };
    const main = await fresh(false), work = await fresh(true);
    delete window.LE._stepsWorker;
    const same = (a, b) => a.w === b.w && a.h === b.h && a.d.length === b.d.length && a.d.every((v, i) => v === b.d[i]);
    return { contrast, size: after.w, releaseSame: same(after, main), workerSame: same(work, main) };
  });
  h.assert(r.contrast === 48, 'the last value is kept: ' + r.contrast);
  h.assert(r.releaseSame, 'the picture left after the drag is the full picture, pixel for pixel (' + r.size + ' px)');
  h.assert(r.workerSame, 'the worker makes the same picture as the page');
  const dragged = await h.capture(page, () => page.evaluate(() => window.LEStudio.exportImage({ format: 'png' })));
  await page.context().close();
  /* the same edit made in one step, never dragged */
  const p2 = await studioPhoto(browser, base, h, file);
  await p2.evaluate(() => { const s = window.LEStudio.scene, l = s.layers()[0]; s.update(l.id, { adjust: Object.assign({}, l.adjust || {}, { contrast: 48 }) }); });
  await p2.waitForTimeout(500);
  const direct = await h.capture(p2, () => p2.evaluate(() => window.LEStudio.exportImage({ format: 'png' })));
  h.assert(dragged.size > 1000 && Buffer.compare(dragged.buf, direct.buf) === 0, 'the download is the same file whether the slider was dragged or set (' + dragged.size + ' / ' + direct.size + ' bytes)');
  h.assert.noErrors(p2);
  await p2.context().close();
};

cases['Design Studio on a phone: while a slider is held Undo and the save note wait, and show the change the moment it is let go'] = async ({ browser, base, h }) => {
  const file = await h.makeJpeg(browser, base, 4000, 3000, 'phone-preload-4000.jpg');
  const page = await studioPhoto(browser, base, h, file);
  await page.evaluate(() => { const S = window.LEStudio; S.scene.select([S.scene.layers()[0].id]); S.openPanel('adjust'); });
  await page.waitForFunction(() => [...document.querySelectorAll('#sx-panel-body input[type=range]')].some((i) => /contrast/i.test(i.getAttribute('aria-label') || '')), null, { timeout: 20000 });
  /* let the photo's own first save settle, then start from a clean slate */
  await page.waitForTimeout(1500);
  const undo = page.locator('#sx-head [data-cmd="undo"]');
  const before = await page.evaluate(() => ({ undoOff: document.querySelector('#sx-head [data-cmd="undo"]').disabled, save: document.getElementById('sx-save').getAttribute('data-state'), can: window.LEStudio.scene.canUndo() }));
  const held = await page.evaluate(async () => {
    const el = [...document.querySelectorAll('#sx-panel-body input[type=range]')].find((x) => /contrast/i.test(x.getAttribute('aria-label') || ''));
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', isPrimary: true }));
    const u = () => document.querySelector('#sx-head [data-cmd="undo"]').disabled, sv = () => document.getElementById('sx-save').getAttribute('data-state');
    const u0 = u(), s0 = sv();
    for (let i = 1; i <= 5; i++) { el.value = String(i * 7); el.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((ok) => requestAnimationFrame(() => setTimeout(ok, 0))); }
    return { u0, s0, u1: u(), s1: sv(), can: window.LEStudio.scene.canUndo() };
  });
  h.assert(held.can, 'the studio knows there is something to undo while the slider is held');
  h.assert.equal(held.u1, held.u0, 'Undo is not repainted while the slider is held (disabled ' + held.u0 + ' to ' + held.u1 + ')');
  h.assert.equal(held.s1, held.s0, 'the save note is not repainted while the slider is held (' + held.s0 + ' to ' + held.s1 + ')');
  h.assert(before.undoOff && held.u1 === true, 'Undo starts greyed and stays greyed while held (before: ' + JSON.stringify(before) + ')');
  await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch', isPrimary: true })));
  await page.waitForFunction(() => !document.querySelector('#sx-head [data-cmd="undo"]').disabled, null, { timeout: 1000 });
  h.assert(await undo.isEnabled(), 'Undo is on after the release');
  const note = await page.evaluate(() => document.getElementById('sx-save').getAttribute('data-state'));
  h.assert(/^(dirty|saved)$/.test(note), 'the save note shows its state after the release: ' + note);
  /* a lost lift is not stuck: a change event lets go too */
  await page.evaluate(() => { const el = [...document.querySelectorAll('#sx-panel-body input[type=range]')].find((x) => /contrast/i.test(x.getAttribute('aria-label') || '')); el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', isPrimary: true })); window.LEStudio.cmd('undo'); el.dispatchEvent(new Event('change', { bubbles: true })); });
  h.assert.noErrors(page);
  await page.context().close();
};

cases['Design Studio on a phone: the header Download greys (class sx-cta on #sx) exactly when the open panel shows an enabled filled button'] = async ({ browser, base, h }) => {
  const file = await h.makeJpeg(browser, base, 1200, 900, 'phone-preload-1200.jpg');
  const page = await studioPhoto(browser, base, h, file);
  await page.evaluate(() => { const S = window.LEStudio; S.scene.select([S.scene.layers()[0].id]); });
  const seen = [];
  for (const id of ['adjust', 'filters', 'effects', 'export', 'resize', 'text', 'background']) {
    await page.evaluate((i) => { try { window.LEStudio.openPanel(i); } catch (e) { /* panel not on this build */ } }, id);
    await page.waitForFunction(() => !document.querySelector('#sx-panel-body .le-load-wait'), null, { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(250);
    const r = await page.evaluate(() => ({ cls: document.getElementById('sx').classList.contains('sx-cta'), cond: !!document.querySelector('#sx-panel-body :is(.btn-gold, .btn-primary):not([hidden]):not(:disabled)') }));
    h.assert.equal(r.cls, r.cond, 'panel ' + id + ': sx-cta ' + r.cls + ' while a filled button is ' + (r.cond ? 'shown' : 'not shown'));
    seen.push(id + ':' + r.cond);
  }
  /* switch the condition by hand in the open panel: the class follows */
  const flip = await page.evaluate(async () => {
    const body = document.getElementById('sx-panel-body'), root = document.getElementById('sx');
    const b = document.createElement('button'); b.className = 'btn btn-gold'; b.textContent = 'Test'; body.appendChild(b);
    await new Promise((ok) => setTimeout(ok, 50)); const on = root.classList.contains('sx-cta');
    b.disabled = true; await new Promise((ok) => setTimeout(ok, 50)); const dis = root.classList.contains('sx-cta');
    b.disabled = false; b.hidden = true; await new Promise((ok) => setTimeout(ok, 50)); const hid = root.classList.contains('sx-cta');
    b.remove();
    return { on, dis, hid };
  });
  const others = await page.evaluate(() => !!document.querySelector('#sx-panel-body :is(.btn-gold, .btn-primary):not([hidden]):not(:disabled)'));
  h.assert(flip.on, 'an enabled filled button turns sx-cta on (panels seen: ' + seen.join(' ') + ')');
  if (!others) h.assert(!flip.dis && !flip.hid, 'a disabled or hidden one turns it off: ' + JSON.stringify(flip));
  h.assert.noErrors(page);
  await page.context().close();
};

cases['engine: LE.applyStepsAsync (the pixel worker) gives exactly the pixels of LE.applySteps'] = async ({ browser, base, h }) => {
  const page = await h.open(browser, base, '/studio/', 'desktop');
  const r = await page.evaluate(async () => {
    const W = 1300, H = 900; let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const src = document.createElement('canvas'); src.width = W; src.height = H; const x = src.getContext('2d');
    const im = x.createImageData(W, H); for (let i = 0; i < im.data.length; i++) im.data[i] = i % 4 === 3 ? 255 : (rnd() * 256) | 0; x.putImageData(im, 0, 0);
    const sets = [[{ operation: 'adjust', parameters: { contrast: 30 } }], [{ operation: 'adjust', parameters: { contrast: -20, saturation: 30, vignette: 0.4, grain: 20, shadows: 15 } }, { operation: 'sharpen', parameters: { amount: 30 } }],
      [{ operation: 'filter', parameters: { name: 'cinematic', intensity: 80 } }], [{ operation: 'crop', parameters: { x: 0.1, y: 0.1, w: 0.7, h: 0.6 } }, { operation: 'adjust', parameters: { exposure: 0.3, clarity: 40 } }]];
    const out = [];
    for (const st of sets) {
      const a = await LE.applySteps(src, st), b = await LE.applyStepsAsync(src, st);
      const da = a.canvas.getContext('2d').getImageData(0, 0, a.canvas.width, a.canvas.height).data, db = b.canvas.getContext('2d').getImageData(0, 0, b.canvas.width, b.canvas.height).data;
      out.push({ worker: !!b.canvas._leWorker, same: da.length === db.length && da.every((v, i) => v === db[i]) });
    }
    return { out, oc: typeof OffscreenCanvas !== 'undefined' };
  });
  h.assert(r.out.every((x) => x.same), 'same pixels: ' + JSON.stringify(r.out));
  if (r.oc) h.assert(r.out.every((x) => x.worker), 'the work ran in the worker where the browser has worker canvases');
  h.assert.noErrors(page);
  await page.context().close();
};

cases['engine: the adjust lookup tables give exactly the pixels of the full chain'] = async ({ browser, base, h }) => {
  const page = await h.open(browser, base, '/recipes/studio/', 'desktop');
  const r = await page.evaluate(async () => {
    const W = 53, H = 37; let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const src = document.createElement('canvas'); src.width = W; src.height = H;
    const x = src.getContext('2d'), im = x.createImageData(W, H);
    for (let i = 0; i < im.data.length; i++) im.data[i] = (i % 4 === 3) ? 255 : (rnd() * 256) | 0;
    x.putImageData(im, 0, 0);
    const R = { exposure: [-2, 2], brightness: [-100, 100], contrast: [-100, 100], highlights: [-100, 100], shadows: [-100, 100], temperature: [-100, 100], tint: [-100, 100], hue: [-180, 180], saturation: [-100, 100], vibrance: [-100, 100], red: [-50, 50], green: [-50, 50], blue: [-50, 50], fade: [0, 100], vignette: [0, 1], grain: [0, 100], black: [0, 60], white: [180, 255], gamma: [0.5, 2], splitShadowAmount: [0, 100], splitHighlightAmount: [0, 100] };
    const names = Object.keys(R); let bad = [];
    for (let t = 0; t < 240; t++) {
      const p = {}, k = 1 + ((rnd() * 4) | 0);
      for (let j = 0; j < k; j++) { const n = names[(rnd() * names.length) | 0]; p[n] = Math.round((R[n][0] + rnd() * (R[n][1] - R[n][0])) * 100) / 100; }
      if (rnd() < 0.2) p.points = [[0, 0.05], [0.5, 0.55], [1, 0.95]];
      const run = async (lut) => { window.LE._adjustLut = lut; const o = await window.LE.applySteps(src, [{ operation: 'adjust', parameters: p }]); return o.canvas.getContext('2d').getImageData(0, 0, W, H).data; };
      const a = await run(true), b = await run(false);
      if (a.some((v, i) => v !== b[i])) bad.push(JSON.stringify(p));
    }
    delete window.LE._adjustLut;
    return bad;
  });
  h.assert.equal(r.slice(0, 3).join(' '), '', 'every setting gives the same pixels with the tables as without');
  await page.context().close();
};

cases['WebKit (iPhone 13): the race shows and lifts in the recipe studio'] = async ({ base, h }) => {
  const pw = require('playwright');
  let b = null;
  try { b = await pw.webkit.launch(); } catch (e) {
    const dir = path.join(path.dirname(require.resolve('playwright-core/package.json')), '.local-browsers');
    const at = (fs.existsSync(dir) ? fs.readdirSync(dir) : []).filter((d) => /^webkit-/.test(d)).map((d) => path.join(dir, d, process.platform === 'win32' ? 'Playwright.exe' : 'pw_run.sh')).filter((f) => fs.existsSync(f))[0];
    try { b = at ? await pw.webkit.launch({ executablePath: at }) : null; } catch (x) { b = null; }
  }
  if (!b) { console.log('skip: WebKit is not installed'); return; }
  try {
    const page = await phone(b, base, '/recipes/studio/', { delay: 300, device: pw.devices['iPhone 13'] });
    await page.waitForSelector('#le-gate', { timeout: 30000 });
    /* WebKit applies no style at all until the page's own stylesheets are in (nothing is painted before that either). */
    await page.waitForFunction(() => getComputedStyle(document.getElementById('le-gate')).position === 'fixed', null, { timeout: 30000 });
    const held = await page.evaluate(() => { const g = document.getElementById('le-gate'), r = g.getBoundingClientRect(); return { inert: !('inert' in HTMLElement.prototype) || document.body.inert, covers: g.contains(document.elementFromPoint(r.width / 2, r.height / 2)) }; });
    h.assert(held.inert && held.covers, 'the page is held in WebKit: ' + JSON.stringify(held));
    await waitGate(page);
    const st = await gateState(page);
    h.assert(st.phase === 'done' && !st.failed.length, 'done in WebKit: ' + JSON.stringify(st));
    await page.waitForFunction(() => !document.getElementById('le-gate') && !document.body.inert, null, { timeout: 5000 });
  } finally { await b.close(); }
};

module.exports = cases;
