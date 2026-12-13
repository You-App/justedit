'use strict';
/* The /resume-builder/ page (scripts/build-resume-page.js): clean at 390 and 1440 px in light and dark with no sideways
   scroll, the hero picture preloaded and sized, every design card opening the builder in a design that exists, the
   gallery filter, the check and match taken from media.json, the lazy clip, and a design link that really opens that
   design in the PDF Studio. */
const fs = require('fs');
const path = require('path');
const cases = {};
const ROOT = path.resolve(__dirname, '..');
const M = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/photos/pages/resume/media.json'), 'utf8'));
const DESIGN_IDS = (fs.readFileSync(path.join(ROOT, 'assets/js/le-resume-render.js'), 'utf8').match(/\{ id: '([\w-]+)', name: /g) || []).map((s) => s.slice(7, -9));

async function openAt(browser, base, url, width, theme) {
  const ctx = await browser.newContext({ viewport: { width, height: width > 600 ? 900 : 844 }, serviceWorkers: 'block', colorScheme: theme, isMobile: width < 600, hasTouch: width < 600 });
  await ctx.addInitScript((t) => { try { localStorage.setItem('le-theme', t); } catch (e) { /* storage blocked */ } }, theme);
  const page = await ctx.newPage();
  page.errors = [];
  page.on('console', (m) => { if (m.type() === 'error') page.errors.push(m.text()); });
  page.on('pageerror', (e) => page.errors.push(String(e)));
  await page.goto(base + url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  return page;
}

cases['loads clean and fits 390 px and 1440 px, light and dark; the hero picture is preloaded and sized'] = async ({ browser, base, h }) => {
  for (const theme of ['light', 'dark']) {
    for (const w of [390, 1440]) {
      const page = await openAt(browser, base, '/resume-builder/', w, theme);
      h.assert(page.errors.length === 0, theme + ' ' + w + ': console errors ' + JSON.stringify(page.errors));
      const r = await page.evaluate(() => {
        const m = document.querySelector('.rb-sheet-m img'), pre = document.querySelector('link[rel=preload][as=image]');
        const btn = document.querySelector('.rb-cta .btn-primary').getBoundingClientRect();
        return {
          over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          h1: document.querySelectorAll('h1').length,
          sized: [].every.call(document.querySelectorAll('main img'), (i) => i.hasAttribute('width') && i.hasAttribute('height')),
          lcp: !!m && m.getAttribute('fetchpriority') === 'high' && !m.hasAttribute('loading') && !!pre && pre.getAttribute('imagesrcset') === m.getAttribute('srcset'),
          ctaInView: btn.bottom <= innerHeight && btn.width > 0,
          theme: document.documentElement.getAttribute('data-theme'),
        };
      });
      h.assert(r.over <= 0, theme + ' ' + w + ' scrolls sideways by ' + r.over + ' px');
      h.assert.equal(r.h1, 1, 'one h1');
      h.assert(r.sized, 'every picture has a width and a height (no layout shift)');
      h.assert(r.lcp, 'the middle CV is the preloaded, high-priority, eager picture');
      h.assert(r.ctaInView, theme + ' ' + w + ': Build my résumé is above the fold');
      h.assert.equal(r.theme, theme, 'theme applied');
      await page.context().close();
    }
  }
};

cases['every design link opens the builder in a design that exists; the filter narrows the gallery'] = async ({ browser, base, h }) => {
  const page = await openAt(browser, base, '/resume-builder/', 1440, 'light');
  const links = await page.$$eval('a[href*="panel=resume&design="]', (as) => as.map((a) => a.getAttribute('href')));
  h.assert(links.length >= 12, 'design links: ' + links.length);
  links.forEach((l) => { const id = decodeURIComponent(l.split('design=')[1]); h.assert(DESIGN_IDS.includes(id), 'unknown design in ' + l); });
  const total = await page.locator('.rb-card').count();
  h.assert.equal(total, M.designs.length, 'gallery shows what media.json lists');
  await page.click('.rb-f[data-rb-f="Standard"]');
  const shown = await page.$$eval('.rb-card', (cs) => cs.filter((c) => !c.hidden).map((c) => c.getAttribute('data-rb-g')));
  h.assert(shown.length > 0 && shown.length < total && shown.every((g) => g === 'Standard'), 'Standard filter: ' + shown.join(','));
  h.assert.equal(await page.getAttribute('.rb-f[data-rb-f="Standard"]', 'aria-pressed'), 'true', 'pressed state');
  await page.click('.rb-f[data-rb-f="all"]');
  h.assert.equal(await page.$$eval('.rb-card', (cs) => cs.filter((c) => !c.hidden).length), total, 'All shows every card again');
  /* the check and match on the page are the tool's own output for the sample */
  h.assert.equal(Number(await page.textContent('.rb-ring b')), M.check.score, 'check score');
  h.assert((await page.textContent('.rb-match-h b')).trim() === M.match.score + '%', 'match score');
  /* the clip loads nothing until it is on screen */
  const v = await page.$eval('.rb-studio video', (x) => ({ pre: x.getAttribute('preload'), src: x.currentSrc, n: x.querySelectorAll('source').length }));
  h.assert(v.pre === 'none' && !v.src && v.n === 0, 'clip not fetched with the page: ' + JSON.stringify(v));
  await page.context().close();
};

cases['a design link opens that design in the PDF Studio'] = async ({ browser, base, h }) => {
  const id = M.designs[M.designs.length - 1].id;
  const page = await openAt(browser, base, '/pdf-studio/?panel=resume&design=' + id, 1280, 'light');
  await page.waitForSelector('.rsm-work:not([hidden]) .rsm-page svg', { timeout: 90000 });
  h.assert.equal(await page.evaluate(() => window.PS.resume.doc.design), id, 'design opened');
  await page.context().close();
};

module.exports = cases;
