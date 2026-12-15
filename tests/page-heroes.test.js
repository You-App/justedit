'use strict';
/* The page heroes (December 2026): the home page, the two studio hubs, the feature pages with art of their own and the
   hand-made landing pages. On each: no breadcrumb on screen, the BreadcrumbList still in the JSON-LD, one h1, no sideways
   scroll at 375 px, and on a phone the hero picture and the main button inside the first screen. Feature pages also keep
   the privacy line in the hero, a sized picture that loads with the page, and the answer paragraph under the hero. */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const cases = {};

/* [page, the hero picture, the main button] */
const FEATURE = ['background-remover', 'compress-pdf', 'compress-pdf-to-100kb', 'pdf-editor', 'edit-pdf-text', 'pdf-to-word', 'word-to-pdf', 'photo-editor',
  'collage-maker', 'upscale-image', 'photo-enhancer', 'object-remover', 'resume-maker', 'invoice-maker', 'qr-code-maker', 'design-templates', 'invitation-maker', 'gradient-maker'];
const PAGES = [
  ['', '.lh-stage-wrap', '.lh-hero .btn-gold'],
  ['photo/', '.hs-pet, .hs-drop', '.hs-drop-zone button, .hs-drop-zone .btn'],
  ['pdf/', '.hs-pet, .hs-drop', '.hs-drop-zone button, .hs-drop-zone .btn'],
  ['svg-shape-generator/', '.sg-stage', '.sg-hero .sg-cta'],
  ['mockup-generator/', '.mg-hero figure, .mg-stage', '.mg-hero .btn-primary'],
  ['qr-code-generator/', null, null],
].concat(FEATURE.map((s) => [s + '/', '.pg-ph-img', '.pg-hero .btn-gold']));

async function phone(browser, base, url, width, height) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  await page.goto(base + '/' + url, { waitUntil: 'load' });
  await page.waitForTimeout(900);
  return page;
}

for (const [url, pic, cta] of PAGES) {
  cases['hero: ' + (url || 'home') + ' has no breadcrumb on screen, keeps its data, fits a phone'] = async ({ browser, base, h }) => {
    const html = fs.readFileSync(path.join(ROOT, url, 'index.html'), 'utf8');
    h.assert(/"@type":\s*"BreadcrumbList"/.test(html) || url === '', url + ': BreadcrumbList in the JSON-LD');
    h.assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, url + ' h1 count');
    for (const [w, ht] of [[375, 812], [390, 844]]) {
      const page = await phone(browser, base.replace(/\/$/, ''), url, w, ht);
      const r = await page.evaluate(([pic, cta]) => {
        const seen = (el) => { if (!el) return null; const b = el.getBoundingClientRect(), cs = getComputedStyle(el); return b.width > 0 && b.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' ? b : null; };
        const first = (sel) => { if (!sel) return null; for (const el of document.querySelectorAll(sel)) { const b = seen(el); if (b) return { top: b.top, bottom: b.bottom, h: b.height, w: b.width }; } return null; };
        return {
          crumbs: [].filter.call(document.querySelectorAll('nav[aria-label="Breadcrumb"], .pg-crumbs, .breadcrumbs'), (n) => seen(n)).length,
          over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          pic: first(pic), cta: first(cta), vh: innerHeight,
          h1: parseFloat(getComputedStyle(document.querySelector('h1')).fontSize),
        };
      }, [pic, cta]);
      const tag = (url || 'home') + ' at ' + w;
      h.assert.equal(r.crumbs, 0, tag + ': breadcrumbs on screen');
      h.assert(r.over <= 0, tag + ': sideways scroll of ' + r.over + ' px');
      h.assert(r.h1 >= 32, tag + ': headline is ' + r.h1 + ' px');
      if (pic) h.assert(r.pic && r.pic.top < r.vh - 120, tag + ': the hero picture starts inside the first screen (' + (r.pic && Math.round(r.pic.top)) + ' of ' + r.vh + ')');
      if (cta) h.assert(r.cta && r.cta.bottom <= r.vh && r.cta.h >= 44, tag + ': the main button is inside the first screen and tappable (' + JSON.stringify(r.cta) + ')');
      h.assert.equal(page.errors.length, 0, tag + ': ' + page.errors.join(' | '));
      await page.context().close();
    }
  };
}

cases['feature heroes: a sized picture that loads with the page, one privacy line, the answer under the hero'] = async ({ h }) => {
  for (const s of FEATURE) {
    const html = fs.readFileSync(path.join(ROOT, s, 'index.html'), 'utf8');
    const hero = html.slice(html.indexOf('<section class="pg-hero'), html.indexOf('</section>', html.indexOf('<section class="pg-hero')));
    const img = (hero.match(/<img class="pg-ph-img"[^>]*>/) || [''])[0];
    h.assert(/fetchpriority="high"/.test(img) && /width="\d+"/.test(img) && /height="\d+"/.test(img) && !/loading="lazy"/.test(img), s + ': the hero picture is sized and loads with the page');
    h.assert(/alt="[^"]{12,}"/.test(img), s + ': the hero picture says what it shows');
    const srcs = [...img.matchAll(/\.\.\/(assets\/photos\/pages\/hero\/[a-z0-9-]+\.webp)/g)].map((m) => m[1]);
    h.assert(srcs.length >= 2, s + ': phone and desktop sizes');
    for (const f of new Set(srcs)) h.assert(fs.statSync(path.join(ROOT, f)).size <= 110 * 1024, f + ' is over 110 KB');
    h.assert(fs.statSync(path.join(ROOT, 'assets/photos/pages/hero', s + '-640.webp')).size <= 72 * 1024, s + ': the phone picture is over 72 KB');
    h.assert(hero.includes('Works offline. Your bills, IDs, and photos never leave your device.'), s + ': the privacy line is in the hero');
    h.assert(!hero.includes('\u2014') && !/pg-crumbs/.test(html), s + ': no em dash in the hero, no breadcrumb markup');
    h.assert((hero.match(/class="btn btn-gold/g) || []).length === 1, s + ': one filled button in the hero');
    h.assert(html.indexOf('class="pg-answer"') > html.indexOf('</section>', html.indexOf('<section class="pg-hero')), s + ': the answer paragraph follows the hero');
    h.assert(/<body[^>]*data-le-section="(photo|pdf|convert|tools|recipes|)"/.test(html), s + ': the header section is set on the body');
  }
};

cases['feature heroes: nothing moves under reduced motion or Pause motion; the drift pauses off screen'] = async ({ browser, base, h }) => {
  const b = base.replace(/\/$/, '');
  const names = (page) => page.evaluate(() => [].map.call(document.querySelectorAll('.pg-ph .pg-hero-copy > *, .pg-ph-art, .pg-ph-img, .pg-ph .pg-chip'), (el) => getComputedStyle(el).animationName).filter((n) => n !== 'none'));
  let ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
  let page = await ctx.newPage(); await page.goto(b + '/collage-maker/', { waitUntil: 'load' });
  h.assert.equal((await names(page)).length, 0, 'reduced motion: no animation in the hero');
  await ctx.close();
  ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  page = await ctx.newPage(); await page.goto(b + '/collage-maker/', { waitUntil: 'load' });
  h.assert((await names(page)).includes('pg-drift'), 'the picture drifts when motion is allowed');
  await page.evaluate(() => document.documentElement.classList.add('lh-still'));
  h.assert.equal((await names(page)).length, 0, 'Pause motion (html.lh-still): no animation in the hero');
  await page.evaluate(() => { document.documentElement.classList.remove('lh-still'); scrollTo(0, 4000); });
  await page.waitForFunction(() => document.querySelector('[data-ph-art]').classList.contains('is-off'), null, { timeout: 5000 });
  h.assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.pg-ph-img')).animationPlayState), 'paused', 'the drift is paused off screen');
  await ctx.close();
};

module.exports = cases;
