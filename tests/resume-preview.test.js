/* The CV maker's preview always ends (docs/RESUME.md, "The preview always ends").
   Owner, 14 December 2026: "Resume builder is staying stuck with loading the preview." On the live site the font decoder
   (a vendor file with a stable name, cached for a month) was still the copy from before its fix: under the site's
   Content-Security-Policy its start threw, its promise never settled, and the page waited on the shimmer for ever. The
   local server sends no policy and has the fixed file, so every other test passed.
   These cases give the page what the live site gave it (a decoder that never answers, a font list or a picture that never
   arrives, a layout that fails or never settles, storage that says no) and ask for pages, or plain words and Try again. */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const cases = {};

/* hang: [regexp of URLs that never answer]; dead: the font decoder loads but never answers; csp: the production policy */
async function open(h, browser, base, o) {
  o = o || {};
  const page = await h.open(browser, base, '/pdf-studio/?panel=resume', o.vp || 'desktop');
  return prepare(page, base, o);
}
async function prepare(page, base, o) {
  o = o || {};
  page.setDefaultTimeout(60000);
  page.on('dialog', (dlg) => dlg.accept());
  if (o.dead) await page.route(/\/assets\/vendor\/woff2-[a-z]+\.js/, (route) => route.fulfill({ contentType: 'text/javascript', body: 'window.LEWoff2Decompress = function () { return new Promise(function () {}); };' }));
  (o.hang || []).forEach((re) => page.route(re, () => { /* never answered */ }));
  if (o.dead || o.hang) await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-act="resume-new"]');
  return page;
}
const state = (page) => page.evaluate(() => {
  const b = document.querySelector('.rsm-pages');
  return { pages: b.querySelectorAll('.rsm-page svg').length, wait: !!b.querySelector('.rsm-pv-wait'), fail: !!b.querySelector('.rsm-pv-fail'), info: document.querySelector('.rsm-pv-info').textContent,
    fonts: [...new Set([...b.querySelectorAll('.rsm-page text')].map((t) => t.getAttribute('font-family')))].join(' | '), images: b.querySelectorAll('.rsm-page image').length };
});
const drawn = (page, ms) => page.waitForFunction(() => { const b = document.querySelector('.rsm-pages'); return b && b.querySelector('.rsm-page svg') && !b.querySelector('.rsm-pv-wait'); }, null, { timeout: ms });

cases['the page is drawn, with the sample and after Clear the sample, on a computer and a phone'] = async ({ browser, base, h }) => {
  for (const vp of ['desktop', 'phone']) {
    const page = await open(h, browser, base, { vp });
    await page.click('[data-act="resume-new"]');
    if (vp === 'phone') await page.click('.rsm-tabs [data-view="preview"]');
    await drawn(page, 20000);
    let s = await state(page);
    h.assert(s.pages >= 1 && !s.wait && !s.fail, vp + ': ' + JSON.stringify(s));
    h.assert(/Meridian/.test(s.info) && !/standard font/.test(s.info), vp + ': the design’s own fonts: ' + s.info);
    if (vp === 'phone') await page.click('.rsm-tabs [data-view="edit"]');
    await page.click('.rsm-sample button');
    if (vp === 'phone') await page.click('.rsm-tabs [data-view="preview"]');
    await page.waitForFunction(() => ![...document.querySelectorAll('.rsm-page text')].some((t) => /Maya Raman|SAMPLE/.test(t.textContent)));
    s = await state(page);
    h.assert(s.pages >= 1 && !s.wait && !s.fail, vp + ', empty: ' + JSON.stringify(s));
    h.assert.noErrors(page);
    await page.context().close();
  }
};

cases['a font decoder that never answers: the page is drawn in a standard font and the bar says so'] = async ({ browser, base, h }) => {
  const page = await open(h, browser, base, { dead: true });
  await page.click('[data-act="resume-new"]');
  await page.waitForSelector('.rsm-work:not([hidden])');
  const t0 = Date.now();
  await drawn(page, 9000);
  let s = await state(page);
  h.assert(s.pages >= 1 && !s.fail, 'pages, not the shimmer, after ' + (Date.now() - t0) + ' ms: ' + JSON.stringify(s));
  h.assert(/standard font is shown for now/.test(s.info), 'the bar says a standard font is shown: ' + s.info);
  /* after 10 s the decoder is given up: the bar stops saying "still loading" and says what happened */
  await page.waitForFunction(() => /did not load, so a standard font is used/.test(document.querySelector('.rsm-pv-info').textContent), null, { timeout: 30000 });
  s = await state(page);
  h.assert(s.pages >= 1 && !s.wait && !s.fail, JSON.stringify(s));
  /* the download comes too, in the standard font */
  const [pdf] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.click('[data-act="resume-pdf"]')]);
  h.assert(/\.pdf$/.test(pdf.suggestedFilename()), 'the PDF downloads: ' + pdf.suggestedFilename());
};

cases['a decoder that never answers on a design with a picture, and when the design is changed quickly'] = async ({ browser, base, h }) => {
  const page = await open(h, browser, base, { dead: true });
  await page.click('.rsm-mini-card[data-design="spectrum"]');
  await page.waitForSelector('.rsm-work:not([hidden])');
  await drawn(page, 9000);
  await page.evaluate(() => PS.resume.goStep(0));
  for (const id of ['marble', 'gallery-cv', 'atelier-cv', 'noir-cv', 'velvet', 'ivy']) await page.click('.rsm-card[data-design="' + id + '"]', { delay: 0 });
  await page.waitForFunction(() => /^Ivy/.test(document.querySelector('.rsm-pv-info').textContent), null, { timeout: 15000 });
  const s = await state(page);
  h.assert(s.pages >= 1 && !s.wait && !s.fail, JSON.stringify(s));
};

cases['fonts that never arrive: a standard font, and the bar says so'] = async ({ browser, base, h }) => {
  const page = await open(h, browser, base, { hang: [/\/assets\/fonts\/library\//] });
  await page.click('[data-act="resume-new"]');
  await page.waitForSelector('.rsm-work:not([hidden])');
  await drawn(page, 9000);
  const s = await state(page);
  h.assert(s.pages >= 1 && !s.fail && /standard font/.test(s.info), JSON.stringify(s));
  h.assert(/Helvetica/.test(s.fonts), 'set in a standard font: ' + s.fonts);
};

cases['a picture that never arrives: the zone is its plain colour and the page is drawn'] = async ({ browser, base, h }) => {
  const page = await open(h, browser, base, { hang: [/\/assets\/photos\/stock\//] });
  await page.click('.rsm-mini-card[data-design="dusk"]');
  await page.waitForSelector('.rsm-work:not([hidden])');
  await drawn(page, 6000);
  const s = await state(page);
  h.assert(s.pages >= 1 && !s.fail && !/standard font/.test(s.info), JSON.stringify(s));
  const band = await page.evaluate(() => { const r = [...document.querySelectorAll('.rsm-page svg rect')].filter((x) => Number(x.getAttribute('height')) > 60 && Number(x.getAttribute('height')) < 400 && x.getAttribute('fill') !== '#FFFFFF' && !x.classList.contains('rsm-hit'))[0]; return r && r.getAttribute('fill'); });
  h.assert(band && band !== 'none', 'the header band is a plain colour: ' + band);
};

cases['a picture that comes late is drawn in when it arrives'] = async ({ browser, base, h }) => {
  const page = await h.open(browser, base, '/pdf-studio/?panel=resume', 'desktop');
  await page.route(/\/assets\/photos\/stock\//, async (route) => { await new Promise((r) => setTimeout(r, 6000)); route.continue().catch(() => {}); });
  await prepare(page, base);
  await page.click('.rsm-mini-card[data-design="dusk"]');
  await page.waitForSelector('.rsm-work:not([hidden])');
  await drawn(page, 7000);
  const before = (await state(page)).images;
  h.assert.equal(before, 0, 'drawn before the picture is here');
  await page.waitForFunction(() => document.querySelectorAll('.rsm-page image').length === 1, null, { timeout: 25000 });
};

cases['a layout that fails says so with Try again, and Try again draws the page'] = async ({ browser, base, h }) => {
  const page = await open(h, browser, base);
  await page.waitForFunction(() => window.LE && LE.resumeRender);
  await page.evaluate(() => { const R = LE.resumeRender, real = R.layout; let n = 0; R.layout = function () { n++; return n <= 1 ? Promise.reject(new Error('The fonts could not be read.')) : real.apply(R, arguments); }; });
  await page.click('[data-act="resume-new"]');
  await page.waitForSelector('.rsm-pv-fail');
  const txt = await page.textContent('.rsm-pv-fail');
  h.assert(/could not be drawn/.test(txt) && /fonts could not be read/.test(txt) && /Try again/.test(txt), txt);
  h.assert(!(await state(page)).wait, 'no shimmer beside the message');
  h.assert(!/—/.test(txt), 'no em dash');
  await page.click('[data-act="resume-pv-retry"]');
  await drawn(page, 20000);
  const s = await state(page);
  h.assert(s.pages >= 1 && !s.fail, JSON.stringify(s));
};

cases['a layout that never settles ends in words and Try again, never the shimmer'] = async ({ browser, base, h }) => {
  const page = await open(h, browser, base);
  await page.waitForFunction(() => window.LE && LE.resumeRender && window.PS && PS.resume);
  await page.evaluate(() => { const R = LE.resumeRender; window.__real = R.layout; R.layout = function () { return new Promise(function () {}); }; PS.resume.wait.dog = 1500; });
  await page.click('[data-act="resume-new"]');
  await page.waitForSelector('.rsm-pv-wait');
  await page.waitForSelector('.rsm-pv-fail', { timeout: 6000 });
  h.assert(!(await state(page)).wait, 'the shimmer is gone');
  /* a throw from the layout itself (not a rejected promise) is caught as well */
  await page.evaluate(() => { LE.resumeRender.layout = function () { throw new Error('boom'); }; });
  await page.click('[data-act="resume-pv-retry"]');
  await page.waitForFunction(() => /boom/.test((document.querySelector('.rsm-pv-fail') || {}).textContent || ''));
  await page.evaluate(() => { LE.resumeRender.layout = window.__real; });
  await page.click('[data-act="resume-pv-retry"]');
  await drawn(page, 20000);
};

cases['storage that says no: the page is still drawn'] = async ({ browser, base, h }) => {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1366, height: 800 } });
  await ctx.addInitScript(() => {
    const no = () => { throw new DOMException('The operation is insecure.', 'SecurityError'); };
    try { Object.defineProperty(window, 'localStorage', { configurable: true, get: no }); } catch (e) { /* not redefinable here */ }
    try { Object.defineProperty(window, 'sessionStorage', { configurable: true, get: no }); } catch (e) { /* same */ }
  });
  const page = await ctx.newPage();
  await page.goto(base + '/pdf-studio/?panel=resume', { waitUntil: 'load' });
  await page.click('[data-act="resume-new"]');
  await drawn(page, 20000);
  const s = await state(page);
  h.assert(s.pages >= 1 && !s.wait && !s.fail, JSON.stringify(s));
  await ctx.close();
};

cases['every design draws its page from the gallery, each step keeps it, and a change of design is quick'] = async ({ browser, base, h }) => {
  const page = await open(h, browser, base);
  await page.click('[data-act="resume-new"]');
  await drawn(page, 20000);
  const ids = await page.evaluate(() => LE.resumeRender.DESIGNS.map((x) => [x.id, x.name]));
  h.assert.equal(ids.length, 39, '39 designs');
  const slow = [];
  for (const [id, name] of ids) {
    const t0 = Date.now();
    await page.click('.rsm-card[data-design="' + id + '"]');
    await page.waitForFunction((n) => document.querySelector('.rsm-pv-info').textContent.indexOf(n + ' · ') === 0 && !document.querySelector('.rsm-pv-wait, .rsm-pv-fail'), name, { timeout: 20000 });
    const s = await state(page);
    h.assert(s.pages >= 1 && !/standard font/.test(s.info), id + ': ' + JSON.stringify(s));
    if (Date.now() - t0 > 4000) slow.push(id + ' ' + (Date.now() - t0));
  }
  h.assert(slow.length <= 2, 'designs that took over 4 s on this machine: ' + slow.join(', '));
  /* a design seen before comes back at once (fonts and picture are kept) */
  const t1 = Date.now();
  await page.click('.rsm-card[data-design="spectrum"]');
  await page.waitForFunction(() => /^Spectrum/.test(document.querySelector('.rsm-pv-info').textContent));
  h.assert(Date.now() - t1 < 2500, 'a design seen before is drawn again within about a second: ' + (Date.now() - t1) + ' ms');
  for (let i = 1; i < 8; i++) {
    await page.evaluate((n) => PS.resume.goStep(n), i);
    await page.waitForTimeout(250);
    const s = await state(page);
    h.assert(s.pages >= 1 && !s.wait && !s.fail, 'step ' + (i + 1) + ': ' + JSON.stringify(s));
  }
  h.assert.noErrors(page);
};

cases['the font decoder has a name the edge and browsers have never cached, and vendor files are invalidated'] = async ({ h }) => {
  const fonts = fs.readFileSync(path.join(ROOT, 'assets/js/le-fonts.js'), 'utf8');
  const m = /loadScript\('(assets\/vendor\/woff2-[^']+)'/.exec(fonts);
  h.assert(m, 'le-fonts.js loads the decoder');
  h.assert(m[1] !== 'assets/vendor/woff2-decompress.js', 'woff2-decompress.js is the name whose stale copy (it builds functions from text) the edge and browsers keep for a month');
  const body = fs.readFileSync(path.join(ROOT, m[1]), 'utf8');
  h.assert(!/[^A-Za-z.]Function\(|new Function|[^A-Za-z]eval\(/.test(body.replace(/destructorFunction\(/g, '')) && !/\}\)\(Function,/.test(body), 'the decoder builds no function from text (the site’s policy has no unsafe-eval)');
  h.assert(!fs.existsSync(path.join(ROOT, 'assets/vendor/woff2-decompress.js')), 'the old file is gone');
  const sh = fs.readFileSync(path.join(ROOT, 'scripts/deploy.sh'), 'utf8');
  const inv = sh.split('\n').filter((l) => /"\/assets\/js\/\*"/.test(l) || /"\/assets\/fonts\/\*"/.test(l)).join(' ');
  h.assert(/INV=\(/.test(sh) && /"\/assets\/vendor\/\*"/.test(sh.slice(sh.indexOf('INV=("/" "/index.html"'))), 'a site deploy invalidates /assets/vendor/*: ' + inv.slice(0, 80));
};

cases['webkit: the page is drawn on an iPhone, also when the decoder never answers'] = async ({ base, h }) => {
  let pw;
  try { pw = require('playwright'); } catch (e) { console.log('skip: Playwright is not here'); return; }
  let browser;
  try { browser = await pw.webkit.launch(); } catch (e) { console.log('skip: Playwright WebKit is not installed (PLAYWRIGHT_BROWSERS_PATH=0 if it lives in node_modules)'); return; }
  try {
    for (const dead of [false, true]) {
      const ctx = await browser.newContext(Object.assign({}, pw.devices['iPhone 13'], { serviceWorkers: 'block' }));
      const page = await ctx.newPage();
      page.setDefaultTimeout(60000);
      if (dead) await page.route(/\/assets\/vendor\/woff2-[a-z]+\.js/, (route) => route.fulfill({ contentType: 'text/javascript', body: 'window.LEWoff2Decompress = function () { return new Promise(function () {}); };' }));
      await page.goto(base + '/pdf-studio/?panel=resume', { waitUntil: 'load' });
      await page.click('[data-act="resume-new"]');
      await page.click('.rsm-tabs [data-view="preview"]');
      await drawn(page, dead ? 12000 : 30000);
      const s = await state(page);
      h.assert(s.pages >= 1 && !s.fail, 'webkit' + (dead ? ', dead decoder' : '') + ': ' + JSON.stringify(s));
      h.assert.equal(/standard font/.test(s.info), dead, 'webkit: ' + s.info);
      await ctx.close();
    }
  } finally { await browser.close(); }
};

module.exports = cases;
