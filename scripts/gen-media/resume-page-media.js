#!/usr/bin/env node
/* Pictures for the /resume-builder/ page, drawn from the real résumé designs (le-resume-render.js in headless Chromium)
   with the builder's own sample résumé (Maya Raman, invented) and a stock portrait from the repo as her photo.
     node scripts/gen-media/resume-page-media.js            then  node scripts/build-pages.js
   Re-run it whenever the designs change (the designs live in assets/js/le-resume-render.js): the page lists only what
   this script wrote, so a renamed or removed design simply drops out of the gallery.
   Writes assets/photos/pages/resume/:
     design-<id>-360.webp, design-<id>-720.webp   first page of each design below (PICKS), 360 and 720 px wide
     ats-<id>-360.webp, ats-<id>-720.webp         the one-column ATS copy of the two-column design (ATS_OF)
     portrait.webp                                the sample's photo (a crop of a stock portrait in the repo)
     step-<name>.webp                             the builder's help pictures at 800 px, for the steps
     ../og/resume-builder.jpg                     the social card (1200 x 630)
     media.json                                   what was drawn: design names and groups, and the real ATS check and
                                                  job-advert match of the sample, so the page shows the tool's own output
   Not precached (assets/photos/pages/ is on demand). No image library: the page converts to WebP. */
'use strict';
const fs = require('fs');
const path = require('path');
const h = require('../../tests/lib/harness');

const ROOT = path.resolve(__dirname, '..', '..');
const DEST = path.join(ROOT, 'assets/photos/pages/resume');
/* The designs the page shows: three for the hero (left, middle, right), then the gallery by group. Ids that no longer
   exist are skipped with a warning. */
const HERO = ['atelier-cv', 'horizon-cv', 'dusk'];
const PICKS = HERO.concat([
  'meridian-cv', 'executive', 'ivy', 'swiss-cv',
  'canvas-cv', 'editorial-cv', 'slate-cv', 'sunrise',
  'marble', 'monstera', 'skyline', 'velvet',
]);
const ATS_OF = 'atelier-cv';
const STEPS = ['resume-gallery', 'resume-about', 'resume-check'];
const WIDTHS = [360, 720];
const PORTRAIT = 'assets/photos/stock/portrait-business/portrait-business-008.webp';
/* An invented job advert for the match card (the builder's own keywords() reads it against the sample). */
const ADVERT = 'Senior Product Designer, Health app. You will lead product design for our patient booking app, own the design system, run usability testing and user research, and work with engineering and product managers. We want 6+ years of product design, strong prototyping in Figma, accessibility (WCAG) experience, design systems experience and stakeholder management. Experience with health or fintech apps is a plus. Prototyping and usability testing every sprint.';

(async () => {
  fs.mkdirSync(DEST, { recursive: true });
  const { server, base } = await h.serve();
  const browser = await h.chromium.launch();
  let bytes = 0, n = 0;
  const out = { note: 'Written by scripts/gen-media/resume-page-media.js. Do not edit by hand.', hero: [], designs: [], ats: null, check: null, match: null, total: 0 };
  try {
    const page = await h.open(browser, base, '/scripts/test-resume.html?mode=show', 'desktop');
    await page.waitForFunction(() => window.LE && window.LE.resumeRender && window.__done);
    await page.setViewportSize({ width: 800, height: 1100 });
    /* The portrait: a head-and-shoulders crop of the stock photo, as a JPEG data URL the résumé document can carry. */
    await page.evaluate(async (src) => {
      const img = new Image(); img.src = src; await img.decode();
      const W = img.naturalWidth, H = img.naturalHeight, cw = W * 0.5, ch = cw * 1.2, cx = W * 0.56 - cw / 2, cy = H * 0.12;
      const c = document.createElement('canvas'); c.width = 400; c.height = 480;
      c.getContext('2d').drawImage(img, cx, cy, cw, ch, 0, 0, 400, 480);
      window.__photo = c.toDataURL('image/jpeg', 0.88);
      const t = document.createElement('canvas'); t.width = 200; t.height = 240; t.getContext('2d').drawImage(c, 0, 0, 200, 240);
      window.__thumb = t.toDataURL('image/webp', 0.8);
    }, '/' + PORTRAIT);
    /* The same crop, small, for the page's "Photo optional" card. */
    const thumb = Buffer.from((await page.evaluate(() => window.__thumb)).split(',')[1], 'base64');
    fs.writeFileSync(path.join(DEST, 'portrait.webp'), thumb); bytes += thumb.length; n++;
    out.portrait = { src: 'assets/photos/pages/resume/portrait.webp', w: 200, h: 240 };
    const all = await page.evaluate(() => window.LE.resumeRender.DESIGNS.map((d) => ({ id: d.id, name: d.name, group: d.group, blurb: d.blurb, ats: d.ats || '', layout: d.layout || 'single', photo: !!d.photo })));
    out.total = all.length;
    const byId = new Map(all.map((d) => [d.id, d]));
    async function draw(id, W, ats) {
      await page.evaluate(async ([id, W, ats]) => {
        const R = window.LE.resumeRender, RS = window.LE.resume;
        const doc = RS.sample(); doc.photo.src = window.__photo;
        const res = await R.layout(doc, { design: id, noMark: true, ats: !!ats });
        await R.webFonts(res);
        await document.fonts.ready;
        const host = document.createElement('div'); host.id = '__shot'; host.style.cssText = 'position:fixed;left:0;top:0;width:' + W + 'px;background:#fff;z-index:99';
        host.innerHTML = R.toSVG(res.pages[0], { width: W });
        document.body.appendChild(host);
        await new Promise((r) => setTimeout(r, 120));
        const rect = host.getBoundingClientRect();
        window.__clip = { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
      }, [id, W, ats]);
      const clip = await page.evaluate(() => window.__clip);
      const png = await page.screenshot({ clip, type: 'png' });
      await page.evaluate(() => { const n = document.getElementById('__shot'); if (n) n.remove(); });
      const webp = await page.evaluate(async (b64png) => {
        const img = new Image(); img.src = 'data:image/png;base64,' + b64png; await img.decode();
        const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
        c.getContext('2d').drawImage(img, 0, 0);
        const blob = await new Promise((r) => c.toBlob(r, 'image/webp', 0.8));
        const buf = new Uint8Array(await blob.arrayBuffer()); let s = '';
        for (let i = 0; i < buf.length; i += 8192) s += String.fromCharCode.apply(null, buf.subarray(i, i + 8192));
        return btoa(s);
      }, png.toString('base64'));
      const file = Buffer.from(webp, 'base64');
      return { file, w: Math.round(clip.width), h: Math.round(clip.height) };
    }
    for (const id of PICKS) {
      const d = byId.get(id);
      if (!d) { console.warn('Skipped ' + id + ': no such design now'); continue; }
      let size = null;
      for (const W of WIDTHS) {
        const r = await draw(id, W, false);
        fs.writeFileSync(path.join(DEST, 'design-' + id + '-' + W + '.webp'), r.file);
        bytes += r.file.length; n++;
        if (W === WIDTHS[WIDTHS.length - 1]) size = [r.w, r.h];
      }
      const entry = Object.assign({}, d, { src: 'assets/photos/pages/resume/design-' + id + '-', w: size[0], h: size[1] });
      if (HERO.includes(id)) out.hero.push(entry); else out.designs.push(entry);
    }
    if (byId.get(ATS_OF)) {
      let size = null;
      for (const W of WIDTHS) {
        const r = await draw(ATS_OF, W, true);
        fs.writeFileSync(path.join(DEST, 'ats-' + ATS_OF + '-' + W + '.webp'), r.file);
        bytes += r.file.length; n++; size = [r.w, r.h];
      }
      out.ats = { id: ATS_OF, name: byId.get(ATS_OF).name, src: 'assets/photos/pages/resume/ats-' + ATS_OF + '-', w: size[0], h: size[1] };
    }
    /* The real check and match, as the builder shows them for the sample with its photo, in the two-column design. */
    Object.assign(out, await page.evaluate(([id, advert]) => {
      const R = window.LE.resumeRender, RS = window.LE.resume;
      const doc = RS.sample(); doc.photo.src = window.__photo; doc.design = id;
      const list = RS.check(doc, R.design(id));
      const m = RS.keywords(advert, doc);
      return { check: { score: RS.score(list), items: list }, match: { score: m.score, found: m.found, missing: m.missing, total: m.total } };
    }, [ATS_OF, ADVERT]));
    out.match.advert = ADVERT;
    /* The builder's help pictures (scripts/help/capture.js pdf-studio), at the size the steps show them. */
    out.steps = [];
    for (const name of STEPS) {
      const src = 'assets/photos/help/pdf-studio/' + name + '.webp';
      if (!fs.existsSync(path.join(ROOT, src))) { console.warn('Skipped step picture ' + src + ': missing'); continue; }
      const b64 = await page.evaluate(async (s) => {
        const img = new Image(); img.src = s; await img.decode();
        const W = 800, H = Math.round(img.naturalHeight * W / img.naturalWidth);
        const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
        x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, W, H);
        const blob = await new Promise((r) => c.toBlob(r, 'image/webp', 0.8));
        const buf = new Uint8Array(await blob.arrayBuffer()); let t = '';
        for (let i = 0; i < buf.length; i += 8192) t += String.fromCharCode.apply(null, buf.subarray(i, i + 8192));
        return [btoa(t), W, H];
      }, '/' + src);
      const file = Buffer.from(b64[0], 'base64');
      fs.writeFileSync(path.join(DEST, 'step-' + name + '.webp'), file);
      bytes += file.length; n++;
      out.steps.push({ name, src: 'assets/photos/pages/resume/step-' + name + '.webp', w: b64[1], h: b64[2] });
    }
    /* The social card (1200 x 630): the three hero designs fanned beside the headline. */
    if (out.hero.length === 3) {
      const og = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
      await og.goto(base + '/scripts/test-resume.html?mode=show', { waitUntil: 'load' });
      const pics = out.hero.map((d) => '/' + d.src + '720.webp');
      await og.setContent(`<!doctype html><html><head><base href="${base}/"><style>
        @font-face{font-family:"D";src:url("${base}/assets/fonts/le-display.woff2") format("woff2")}
        @font-face{font-family:"D";font-style:italic;src:url("${base}/assets/fonts/le-display-italic.woff2") format("woff2")}
        @font-face{font-family:"T";font-weight:100 900;src:url("${base}/assets/fonts/le-text.woff2") format("woff2")}
        :root{--font:"T",system-ui,sans-serif;--font-display:"D",Georgia,serif}
        html,body{margin:0;width:1200px;height:630px;overflow:hidden}
        body{background:radial-gradient(70% 90% at 85% 40%,#dfe8ff 0,transparent 70%),linear-gradient(160deg,#faf8f3,#f1ede4);font-family:var(--font);color:#141414;position:relative}
        .t{position:absolute;left:72px;top:96px;width:520px}
        .k{display:inline-block;font:600 22px/1 var(--font);color:#2b4fd8;letter-spacing:.01em;margin:0 0 22px}
        h1{margin:0;font:400 64px/1.04 var(--font-display);letter-spacing:-.025em}
        h1 em{font-style:italic;color:#2b4fd8}
        p{margin:26px 0 0;font:500 24px/1.4 var(--font);color:#444}
        .f img{position:absolute;width:270px;height:auto;border-radius:10px;box-shadow:0 2px 6px rgba(0,0,0,.08),0 30px 60px -20px rgba(20,30,70,.45)}
        .a{left:640px;top:120px;transform:rotate(-7deg)}.c{left:900px;top:120px;transform:rotate(7deg)}.b{left:770px;top:70px;width:300px!important;z-index:2}
        .m{position:absolute;left:72px;bottom:64px;font:600 20px/1 var(--font);color:#141414}
      </style></head><body><div class="t"><span class="k">JustEdit · Resume builder</span><h1>A résumé tracking systems can read, <em>in a design people remember.</em></h1><p>${out.total} designs, PDF download, free with no watermark.</p></div>
      <div class="f"><img class="a" src="${base}${pics[0]}"><img class="b" src="${base}${pics[1]}"><img class="c" src="${base}${pics[2]}"></div>
      <span class="m">justedit.io</span></body></html>`, { waitUntil: 'load' });
      await og.evaluate(() => document.fonts.ready);
      await og.waitForTimeout(300);
      const jpg = await og.screenshot({ type: 'jpeg', quality: 84 });
      fs.writeFileSync(path.join(ROOT, 'assets/photos/pages/og/resume-builder.jpg'), jpg);
      bytes += jpg.length; n++;
      await og.close();
    }
    fs.writeFileSync(path.join(DEST, 'media.json'), JSON.stringify(out, null, 1) + '\n');
    const errs = page.errors.filter((e) => !/favicon/.test(e));
    if (errs.length) console.warn('Console: ' + errs.slice(0, 5).join(' | '));
  } finally {
    await browser.close();
    server.close();
  }
  console.log('Wrote ' + n + ' pictures, ' + Math.round(bytes / 1024) + ' KB, and media.json to ' + path.relative(ROOT, DEST));
})().catch((e) => { console.error(e); process.exit(1); });
