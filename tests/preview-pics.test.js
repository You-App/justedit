'use strict';
/* Ready-made tile pictures of the tools (docs/LOADING.md "Tool previews", scripts/preview-pics.js) and the looks each tool
   opens with (owner, Dec 2026: "All previews should be small images that will load once the page loads everywhere
   possible" and "The first opened example should be a better one like the 'spectrum edge' for gradient maker page").
   - every library has its pictures, each small, none older than the looks it shows (the map's source hash);
   - the tiles are <img> elements with their real width and height, loaded from the pre-made files, the first row eager;
   - a picture that cannot load falls back to the live drawing;
   - each tool opens on its new first look, and a deep link or the person's own last work still wins over it. */
const fs = require('fs');
const path = require('path');
const { srcHash, LIBS } = require('../scripts/preview-pics');
const cases = {};
const ROOT = path.resolve(__dirname, '..');

function mapOf(lib) {
  const src = fs.readFileSync(path.join(ROOT, LIBS[lib].src), 'utf8');
  const m = /\/\* previewpics:start \*\/\s*var PREVIEW_PICS = (\{[\s\S]*?\});\s*\/\* previewpics:end \*\//.exec(src);
  return m ? JSON.parse(m[1]) : null;
}
/* the tiles a selector finds, as { src, w, h, loading, ok } */
const tiles = (page, sel) => page.$$eval(sel, (els) => els.map((im) => ({ src: im.getAttribute('src') || '', w: +im.getAttribute('width'), h: +im.getAttribute('height'), loading: im.loading, ok: im.complete && im.naturalWidth > 0 })));
async function loaded(page, sel, n) {
  await page.waitForFunction(([s, k]) => { const l = [...document.querySelectorAll(s)].slice(0, k); return l.length >= k && l.every((im) => im.complete && im.naturalWidth > 0); }, [sel, n], { timeout: 20000 });
}

cases['every library has small pictures on disk, made from the looks it shows now'] = async ({ browser, base, h }) => {
  const BUDGET = { gradients: 16, shapes: 32, wordart: 32, charts: 16, patterns: 16 };   /* KB a picture at most */
  for (const lib of Object.keys(LIBS)) {
    const map = mapOf(lib);
    h.assert(map && map.p && Object.keys(map.p).length, lib + ': no map between the previewpics marks; run node scripts/preview-pics.js ' + lib);
    let total = 0;
    Object.keys(map.p).forEach((id) => {
      const f = path.join(ROOT, LIBS[lib].dir, id + '.webp');
      h.assert(fs.existsSync(f), lib + ': missing ' + f);
      const buf = fs.readFileSync(f), [hash, , w, hh] = map.p[id];
      total += buf.length;
      h.assert(buf.length <= BUDGET[lib] * 1024, lib + ' ' + id + ' is ' + Math.round(buf.length / 1024) + ' KB');
      h.assert(buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP', lib + ' ' + id + ' is not a WebP');
      h.assert(w > 0 && hh > 0 && Math.max(w, hh) <= 400, lib + ' ' + id + ' size ' + w + ' x ' + hh);
      h.assert(require('crypto').createHash('sha1').update(buf).digest('hex').slice(0, 8) === hash, lib + ' ' + id + ': the file changed after the map was written');
    });
    const extra = fs.readdirSync(path.join(ROOT, LIBS[lib].dir)).filter((f) => !map.p[f.replace(/\.webp$/, '')]);
    h.assert(!extra.length, lib + ': pictures no look uses: ' + extra.join(', '));
    h.assert(total / Object.keys(map.p).length <= 12 * 1024, lib + ': ' + Math.round(total / Object.keys(map.p).length / 1024) + ' KB a picture on average');
  }
  /* the looks now, from the tools themselves: a change to a look or a new one needs new pictures */
  const page = await h.open(browser, base, '/gradient-maker/studio/', 'desktop');
  const grads = await page.evaluate(() => window.LEGradEditor.looks(window.LE.grad).map((p) => ({ id: p.id, spec: p.spec })));
  h.assert.equal(srcHash(grads), mapOf('gradients').s, 'the ready-made gradients changed: run node scripts/preview-pics.js gradients');
  const p2 = await h.open(browser, base, '/svg-shape-generator/studio/', 'desktop');
  await p2.waitForFunction(() => window.LEShapePics && window.LE.shapes);
  const shapes = await p2.evaluate(() => window.LEShapePics.list());
  h.assert.equal(srcHash(shapes), mapOf('shapes').s, 'the shape presets or mixes changed: run node scripts/preview-pics.js shapes');
  const p3 = await h.studioWithSample(browser, base, 'desktop');
  await h.need(p3, ['wordartstudio', 'charts', 'patternmaker']);
  const more = await p3.evaluate(() => {
    const W = window.LE.wordart, C = window.LE.charts;
    return Promise.all(W.catalog.filter((c) => c.id !== 'rebus').map((c) => W.load(c.id))).then((defs) => {
      const wa = [];
      defs.forEach((def) => def.presets.forEach((p) => wa.push({ id: def.id + '-' + p.id, spec: W.presetSpec(def, p.id) })));
      return window.LE.patternMaker.sets().then((d) => ({ wa, ch: C.types().map((t) => ({ id: t.id, spec: C.sample(t.id, 'clean') })), pa: d.gallery.map((g) => ({ id: g.id, spec: g })) }));
    });
  });
  h.assert.equal(srcHash(more.pa), mapOf('patterns').s, 'the ready-made patterns changed: run node scripts/preview-pics.js patterns');
  h.assert.equal(srcHash(more.wa), mapOf('wordart').s, 'the word art looks changed: run node scripts/preview-pics.js wordart');
  h.assert.equal(srcHash(more.ch), mapOf('charts').s, 'the chart samples changed: run node scripts/preview-pics.js charts');
};

cases['Gradient studio: ready-made tiles are pictures with their size, the first row eager; it opens on Spectrum edge'] = async ({ browser, base, h }) => {
  for (const vp of ['desktop', 'phone']) {
    const page = await h.open(browser, base, '/gradient-maker/studio/', vp);
    await page.waitForFunction(() => window.LEGradientStudio && document.getElementById('gst').getAttribute('data-state') === 'ready');
    await loaded(page, '#gst-lib .gst-pick img', 4);
    const t = await tiles(page, '#gst-lib .gst-pick img');
    h.assert.equal(t.length, 35, vp + ': every ready-made gradient is a picture');
    h.assert(t.every((x) => /assets\/img\/previews\/gradients\/[\w-]+\.webp\?v=[0-9a-f]{8}$/.test(x.src) && x.w === 256 && x.h === 192), vp + ': pre-made files with width and height: ' + JSON.stringify(t[0]));
    h.assert(t.slice(0, 4).every((x) => x.loading === 'eager') && t.slice(4).every((x) => x.loading === 'lazy'), vp + ': first row eager, the rest lazy');
    const st = await page.evaluate(() => ({ s: LEGradientStudio.state(), spec: LEGradientStudio.get(), name: document.getElementById('gst-name').textContent }));
    h.assert(/^Spectrum edge/.test(st.name) && st.spec.type === 'spot' && st.spec.colors.join() === '#08080E,#1D3CFF,#E8D43A,#E23C2A', vp + ': opens on Spectrum edge: ' + JSON.stringify(st));
    h.assert.equal(await page.$eval('#gst-lib .gst-pick[aria-pressed="true"]', (b) => b.getAttribute('data-key')), 'st-spot-spectrum', vp + ': its tile is the pressed one');
    /* nothing is drawn for a ready-made tile on the device */
    h.assert.equal(await page.$$eval('#gst-lib .gst-pick .sx-lab-tile-pic', (l) => l.filter((p) => /blob:/.test(p.style.backgroundImage)).length), 0, vp + ': no tile drawn live');
    h.assert.noErrors(page);
  }
};

cases['Gradient studio: a deep link, the quick maker\'s gradient and the last gradient still win over Spectrum edge'] = async ({ browser, base, h }) => {
  const page = await h.open(browser, base, '/gradient-maker/studio/?preset=st-lin-fire', 'desktop');
  await page.waitForFunction(() => window.LEGradientStudio);
  h.assert.equal(await page.evaluate(() => LEGradientStudio.state().pick), 'st-lin-fire', '?preset= wins');
  await page.goto(base + '/gradient-maker/studio/?shape=rings');
  await page.waitForFunction(() => window.LEGradientStudio);
  h.assert.equal(await page.evaluate(() => LEGradientStudio.get().type), 'rings', '?shape= wins');
  /* the last gradient kept on this device (written by the visit above, a moment after it opens) */
  await page.waitForTimeout(800);
  await page.goto(base + '/gradient-maker/studio/');
  await page.waitForFunction(() => window.LEGradientStudio);
  h.assert.equal(await page.evaluate(() => LEGradientStudio.get().type), 'rings', 'the last gradient wins');
};

cases['Gradient studio: a picture that cannot load is drawn live instead'] = async ({ browser, base, h }) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
  await ctx.route(/\/assets\/img\/previews\//, (r) => r.abort());
  const page = await ctx.newPage();
  await page.goto(base + '/gradient-maker/studio/');
  await page.waitForFunction(() => window.LEGradientStudio);
  await page.waitForFunction(() => [...document.querySelectorAll('#gst-lib .gst-pick')].slice(0, 4).every((b) => /url\(/.test(b.querySelector('.sx-lab-tile-pic').style.backgroundImage)), null, { timeout: 30000 });
  h.assert.equal(await page.$$eval('#gst-lib .gst-pick', (l) => l.slice(0, 4).filter((b) => b.querySelector('img')).length), 0, 'the first row gave its failed pictures up for live drawings');
  await ctx.close();
};

cases['Quick gradient maker: ready-made tiles are pictures; it opens on Spectrum edge, CSS included'] = async ({ browser, base, h }) => {
  const page = await h.open(browser, base, '/gradient-maker/', 'phone');
  await page.waitForSelector('.tw-preset img', { state: 'attached' });
  const t = await tiles(page, '.tw-preset img');
  h.assert.equal(t.length, 35, 'every ready-made gradient is a picture');
  h.assert(t.every((x) => /assets\/img\/previews\/gradients\//.test(x.src) && x.w === 256 && x.h === 192), 'pre-made files with width and height');
  h.assert(t.slice(0, 4).every((x) => x.loading === 'eager') && t.slice(4).every((x) => x.loading === 'lazy'), 'first row eager');
  await page.locator('.tw-presets').scrollIntoViewIfNeeded();
  await loaded(page, '.tw-preset img', 4);
  const css = await page.$eval('[data-tw-code]', (c) => c.textContent);
  h.assert(/#1D3CFF/i.test(css) && /#E8D43A/i.test(css), 'the CSS is Spectrum edge: ' + css.slice(0, 120));
  h.assert.noErrors(page);
};

cases['Shape studio: style mixes are pictures, presets stay quick SVG drawings; it opens on Sunflower; ?preset= and ?mix= win'] = async ({ browser, base, h }) => {
  for (const vp of ['desktop', 'phone']) {
    const page = await h.open(browser, base, '/svg-shape-generator/studio/', vp);
    await page.waitForFunction(() => window.LEShapeLab);
    await loaded(page, '#ss-lib .ss-pick img', 3);
    const t = await tiles(page, '#ss-lib .ss-pick img');
    h.assert.equal(t.length, 68, vp + ': every preset is a tile');
    h.assert(t.slice(0, 6).every((x) => /^data:image\/svg\+xml/.test(x.src)), vp + ': presets are drawn as SVG (cheaper than a picture)');
    await page.evaluate(() => document.getElementById('ss-t-mixes').click());
    await loaded(page, '#ss-lib .ss-pick img', 2);
    const m = await tiles(page, '#ss-lib .ss-pick img');
    h.assert(m.length === 12 && m.every((x) => /assets\/img\/previews\/shapes\/mix-[\w-]+\.webp\?v=/.test(x.src) && x.w > 0 && x.h > 0), vp + ': style mixes are pre-made files with width and height');
    h.assert(m.slice(0, 3).every((x) => x.loading === 'eager') && m.slice(3).every((x) => x.loading === 'lazy'), vp + ': first row eager');
    await page.evaluate(() => document.getElementById('ss-t-presets').click());
    const st = await page.evaluate(() => ({ s: LEShapeLab.state(), family: LEShapeLab.get().family, key: (document.querySelector('#ss-lib .ss-pick[aria-pressed="true"]') || { getAttribute: () => '' }).getAttribute('data-key') }));
    h.assert(st.s.name === 'Sunflower' && st.family === 'phyllotaxis' && st.key === 'phyllo', vp + ': opens on Sunflower: ' + JSON.stringify(st).slice(0, 200));
    h.assert.noErrors(page);
  }
  const page = await h.open(browser, base, '/svg-shape-generator/studio/?preset=tiles-cobalt', 'desktop');
  await page.waitForFunction(() => window.LEShapeLab);
  h.assert.equal(await page.evaluate(() => LEShapeLab.state().name), 'Cobalt grid', '?preset= wins');
  await page.goto(base + '/svg-shape-generator/studio/?mix=mix-bauhaus-burst');
  await page.waitForFunction(() => window.LEShapeLab);
  h.assert.equal(await page.evaluate(() => LEShapeLab.state().mode), 'mix', '?mix= wins');
  /* the last state on this device (the mix above, kept a moment after it opens) */
  await page.waitForTimeout(800);
  await page.goto(base + '/svg-shape-generator/studio/');
  await page.waitForFunction(() => window.LEShapeLab);
  h.assert.equal(await page.evaluate(() => LEShapeLab.state().mode), 'mix', 'the last state wins');
};

cases['Design Studio: Shapes from maths, word art looks and chart examples show pre-made pictures'] = async ({ browser, base, h }) => {
  const page = await h.studioWithSample(browser, base, 'desktop');
  await h.need(page, ['shapelab']);
  await page.evaluate(() => { const host = document.createElement('div'); host.id = 'pv-host'; document.body.appendChild(host); const cat = window.LE.elementsCategories.filter((x) => x.id === 'mathshapes' && x.open)[0]; cat.open(window.LEStudio, host, {}); });
  await loaded(page, '#pv-host .sxsl-tile img', 3);
  const sh = await tiles(page, '#pv-host .sxsl-tile img');
  h.assert(sh.length === 80 && sh.every((x) => /previews\/shapes\//.test(x.src)), 'Shapes from maths: ' + sh.length + ' tiles from pre-made pictures');
  await page.evaluate(() => document.getElementById('pv-host').remove());
  await h.openPanel(page, 'chart');
  await loaded(page, '.cx-card .cx-thumb img', 4);
  const ch = await tiles(page, '.cx-card .cx-thumb img');
  h.assert(ch.length >= 20 && ch.every((x) => /previews\/charts\//.test(x.src) && x.w === 360 && x.h === 240), 'chart examples are pictures: ' + ch.length);
  h.assert.equal(await page.$$eval('.cx-card .cx-thumb canvas', (l) => l.length), 0, 'no example chart drawn on the device');
  await page.evaluate(() => window.LEStudio.cmd('wordArt:neon'));
  await page.waitForSelector('.sxwa-looks .sx-lab-tile img', { state: 'attached', timeout: 20000 });
  await loaded(page, '.sxwa-looks .sx-lab-tile img', 3);
  const wa = await tiles(page, '.sxwa-looks .sx-lab-tile img');
  h.assert(wa.length >= 6 && wa.every((x) => /previews\/wordart\/neon-/.test(x.src) && x.w > 0 && x.h > 0), 'neon looks are pictures: ' + JSON.stringify(wa[0]));
  h.assert(wa.slice(0, 3).every((x) => x.loading === 'eager'), 'first row eager');
};

cases['Patterns: the ready-made looks are pictures in Background > Patterns and the maker, which opens on Moonlight'] = async ({ browser, base, h }) => {
  const page = await h.studioWithSample(browser, base, 'desktop');
  await h.openPanel(page, 'background', { tab: 'patterns' });
  await page.waitForFunction(() => document.querySelectorAll('#sx-panel-body .sxp-gallery .sxp-gtile img').length >= 20, null, { timeout: 20000 });
  await loaded(page, '#sx-panel-body .sxp-gallery .sxp-gtile img', 4);
  const g = await tiles(page, '#sx-panel-body .sxp-gallery .sxp-gtile img');
  h.assert(g.length === 24 && g.every((x) => /previews\/patterns\/g-[\w-]+\.webp\?v=/.test(x.src) && x.w === 240 && x.h === 180), 'gallery tiles are pre-made pictures: ' + JSON.stringify(g[0]));
  h.assert(g.slice(0, 4).every((x) => x.loading === 'eager') && g.slice(4).every((x) => x.loading === 'lazy'), 'first row eager');
  const page2 = await h.studioWithSample(browser, base, 'desktop');
  await page2.evaluate(() => window.LEStudio.cmd('patternMaker'));
  await page2.waitForFunction(() => window.LE.patternMaker && window.LE.patternMaker.current() && document.querySelectorAll('.sxpm-looks .sxpm-pic img').length >= 20, null, { timeout: 25000 });
  const m = await tiles(page2, '.sxpm-looks .sxpm-pic img');
  h.assert(m.every((x) => /previews\/patterns\//.test(x.src)), 'the maker\'s looks are pre-made pictures');
  const want = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/data/pattern-sets.json'), 'utf8')).gallery.filter((x) => x.id === 'g-moonlight')[0];
  await page2.waitForFunction((bg) => window.LE.patternMaker.current().spec.bg === bg, want.bg, { timeout: 20000 });
  h.assert.equal(await page2.evaluate(() => window.LE.patternMaker.current().spec.maker.set), want.set, 'opens on Moonlight');
  h.assert.noErrors(page2);
};

cases['Chart examples in another theme are still drawn for real'] = async ({ browser, base, h }) => {
  const page = await h.studioWithSample(browser, base, 'desktop');
  await page.evaluate(() => localStorage.setItem('le-chart-theme', JSON.stringify('paper')));
  await h.openPanel(page, 'chart');
  const theme = await page.evaluate(() => window.LEStudio.lsGet('le-chart-theme', 'clean'));
  if (theme === 'clean') return;   /* the studio keeps the theme elsewhere: nothing to check */
  await page.waitForFunction(() => document.querySelectorAll('.cx-card .cx-thumb canvas').length >= 2, null, { timeout: 20000 });
  h.assert.equal(await page.$$eval('.cx-card .cx-thumb img', (l) => l.length), 0, 'no Clean picture for another theme');
};

cases['QR code generator: opens in the Midnight look with a coloured sample, Ink on paper one tap away'] = async ({ browser, base, h }) => {
  const page = await h.open(browser, base, '/qr-code-generator/', 'phone');
  await page.waitForFunction(() => window.LEQrPage && document.querySelector('.qr-preset'));
  const s = await page.evaluate(() => ({ spec: LEQrPage.editor.spec(), pressed: document.querySelector('.qr-preset[aria-pressed="true"]') && document.querySelector('.qr-preset[aria-pressed="true"]').getAttribute('data-preset'), sample: LEQrPage.editor.el.hasAttribute('data-sample') }));
  h.assert(s.spec.fg && typeof s.spec.fg === 'object' && s.spec.shape === 'connected', 'the Midnight look: ' + JSON.stringify(s.spec).slice(0, 160));
  h.assert.equal(s.pressed, 'midnight', 'its look tile is pressed');
  h.assert(s.sample, 'the empty field shows the faded sample');
  const f = await page.$eval('.qr-prev canvas', (c) => getComputedStyle(c).filter);
  h.assert(f === 'none', 'the sample is in colour: ' + f);
  await page.fill('#f-url', 'https://example.org/menu');
  await page.waitForFunction(() => !LEQrPage.editor.el.hasAttribute('data-sample'));
  await page.click('.qr-preset[data-preset="ink"]');
  h.assert.equal(await page.evaluate(() => LEQrPage.editor.spec().fg), '#17131f', 'Ink on paper is one tap away');
  h.assert.noErrors(page);
};

module.exports = cases;
