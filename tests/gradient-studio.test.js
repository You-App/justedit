'use strict';
/* The Gradient studio (gradient-maker/studio/, assets/js/le-gradient-studio.js, assets/css/gradient-studio.css): the
   full-screen gradient app on the shared lab shell (docs/STUDIO-LAB.md), with the gradient engine (le-gradients.js) and
   the shared gradient controls (le-grad-editor.js).
   Desktop: library | stage | settings and a footer; phone: the picture on top, a pull-up sheet with five tabs and one
   bar at the bottom. Every change can be undone; a look, a shape, the colours, the sliders, what is dragged on the
   picture, the downloads, Copy CSS, saved gradients, deep links, the hand-off to the Design Studio, and offline.
   The landing page (/gradient-maker/) leads into it and its quick maker carries the gradient over. */
const fs = require('fs');
const http = require('http');
const path = require('path');
const cases = {};
const STUDIO = '/gradient-maker/studio/';
const ROOT = path.resolve(__dirname, '..');

async function ready(page) {
  page.setDefaultTimeout(15000);
  await page.waitForFunction(() => window.LEGradientStudio && document.getElementById('gst').getAttribute('data-state') === 'ready');
  return page;
}
async function openStudio(browser, base, h, vp, opts, query) { return ready(await h.open(browser, base, STUDIO + (query || ''), vp || 'desktop', opts)); }
const phoneAt = (w, hh) => ({ viewport: { width: w, height: hh } });
const spec = (page) => page.evaluate(() => LEGradientStudio.get());
const state = (page) => page.evaluate(() => LEGradientStudio.state());
const mid = (b) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
async function box(page, sel, nth) { const l = page.locator(sel).nth(nth || 0); await l.scrollIntoViewIfNeeded(); const b = await l.boundingBox(); if (!b) throw new Error('no box for ' + sel); return b; }
async function mdrag(page, a, b, steps) { await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: steps || 8 }); await page.mouse.up(); }
/* A slider moved the way a person moves it: input events while it travels, change when it is let go. */
const slide = (page, id, v) => page.evaluate(([i, val]) => {
  const r = document.getElementById(i), mid = Math.round((+r.value + val) / 2);
  r.value = mid; r.dispatchEvent(new Event('input', { bubbles: true }));
  r.value = val; r.dispatchEvent(new Event('input', { bubbles: true }));
  r.dispatchEvent(new Event('change', { bubbles: true }));
}, [id, v]);
/* a tile has its picture: a ready-made one (an <img>, scripts/preview-pics.js) or one drawn live (shapes, saved) */
const pictures = (page, n) => page.waitForFunction((k) => [...document.querySelectorAll('#gst-lib .gst-pick')].slice(0, k).every((b) => { const p = b.querySelector('.sx-lab-tile-pic'), im = p.querySelector('img'); return im ? im.complete && im.naturalWidth > 0 : /url\(/.test(p.style.backgroundImage); }), n, { timeout: 20000 });

cases['desktop: library, stage and settings in that order, 35 ready-made gradients and 24 shapes in five groups, every control labelled'] = async ({ browser, base, h }) => {
  const page = await openStudio(browser, base, h, 'desktop', { viewport: { width: 1280, height: 800 } });
  const s = await state(page);
  h.assert(s.looks === 35 && s.shapes === 24, 'looks and shapes: ' + JSON.stringify(s));
  const lay = await page.evaluate(() => {
    const r = (q) => { const b = document.querySelector(q).getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height, r: b.right, b: b.bottom }; };
    return { top: r('.gst-top'), lib: r('.sx-lab-lib'), stage: r('.sx-lab-stage'), insp: r('.sx-lab-insp'), foot: r('.gst-foot'), art: r('#gst-art'), bar: r('.sx-lab-stagebar'),
      secs: [...document.querySelectorAll('.sx-lab-insp > .sx-lab-sec')].map((d) => [d.querySelector('summary span, .sx-lab-sec-h span').textContent, !!d.querySelector('.sx-lab-reset'), d.tagName === 'SECTION' || d.open]),
      vh: innerHeight, vw: innerWidth, scroll: document.documentElement.scrollHeight };
  });
  h.assert(lay.lib.r <= lay.stage.x + 1 && lay.stage.r <= lay.insp.x + 1, 'library, stage, settings from left to right');
  h.assert(lay.top.b <= lay.stage.y + 1 && lay.stage.b <= lay.foot.y + 1 && lay.foot.b <= lay.vh + 1, 'header, panes and footer fill the window with no page scroll');
  h.assert(lay.scroll <= lay.vh + 1, 'the page itself does not scroll: ' + lay.scroll);
  h.assert(lay.stage.w > lay.lib.w && lay.stage.w > lay.insp.w, 'the stage is the widest pane');
  h.assert(lay.art.w > 480 && lay.art.h > 270 && lay.art.y < lay.vh / 2, 'the picture is large and starts in the top half: ' + JSON.stringify(lay.art));
  h.assert(lay.art.b <= lay.bar.y + 1, 'the stage bar does not cover the picture');
  h.assert.equal(JSON.stringify(lay.secs), JSON.stringify([['Colours', true, true], ['Adjust', true, true], ['Finish', true, true], ['More', false, false]]), 'settings in the order of the decisions, each with Reset');
  await pictures(page, 6);
  h.assert.equal(await page.$$eval('#gst-lib .gst-pick', (b) => b.length), 35, 'every ready-made gradient is a tile');
  h.assert.equal((await page.$$eval('#gst-lib .sx-lab-group h3 span', (b) => b.map((x) => x.textContent))).join(), 'Smooth,Mesh and blobs,Textured,Light,Scenes');
  /* nothing to press without words */
  const bare = await page.evaluate(() => [...document.querySelectorAll('#gst button, #gst a')].filter((b) => b.offsetParent && !b.matches('.lge-stop, .lge-mark, .lge-swatch, .gst-pt, .gst-brand') && !b.textContent.trim()).map((b) => b.className));
  h.assert.equal(bare.length, 0, 'buttons without a visible label: ' + bare.join(', '));
  const unnamed = await page.evaluate(() => [...document.querySelectorAll('#gst button, #gst a, #gst input, #gst select')].filter((b) => b.offsetParent && !b.matches('[aria-hidden="true"]') && !(b.textContent.trim() || b.getAttribute('aria-label') || (b.labels && b.labels.length) || b.title)).map((b) => b.id || b.className));
  h.assert.equal(unnamed.length, 0, 'controls without a name: ' + unnamed.join(', '));
  h.assert(!/—/.test(await page.evaluate(() => document.getElementById('gst').innerText)), 'no em dash in the copy');
  h.assert(/Works offline\. Your bills, IDs, and photos never leave your device\./.test(await page.textContent('.gst-private')), 'the privacy line');
  /* Shapes: all 24, drawn in the current colours; search and the group chips narrow the list */
  await page.click('#gst-t-shapes');
  h.assert.equal(await page.$$eval('#gst-lib .gst-pick', (b) => b.length), 24, 'every shape is a tile');
  h.assert.equal(await page.getAttribute('#gst-lib .gst-pick[data-key="spot"]', 'aria-pressed'), 'true', 'the shape in use is marked (Spectrum edge, a glow, opens first)');
  await page.fill('#gst-q', 'aurora');
  await page.waitForFunction(() => document.querySelectorAll('#gst-lib .gst-pick').length === 1);
  await page.fill('#gst-q', '');
  await page.click('#gst-groups [data-g="Light"]');
  h.assert.equal((await page.$$eval('#gst-lib .sx-lab-tile-name', (b) => b.map((x) => x.textContent))).length, 4, 'four shapes of light');
  await page.fill('#gst-q', 'zzzz');
  await page.waitForFunction(() => !document.getElementById('gst-empty').hidden);
  h.assert(await h.noOverflow(page), 'no sideways scroll');
  h.assert.noErrors(page);
};

cases['a look, a shape, colours, sliders, grain: each shows at once; Undo, Redo and Ctrl+Z walk every step; Reset per section; Surprise me'] = async ({ browser, base, h }) => {
  const page = await openStudio(browser, base, h, 'desktop', null, '?preset=st-lin-fire');
  let s = await state(page);
  h.assert(s.pick === 'st-lin-fire' && s.type === 'linear' && s.undo === 0, 'opens on the look in the link: ' + JSON.stringify(s));
  h.assert(await page.isDisabled('#gst-undo') && await page.isDisabled('#gst-redo'), 'nothing to undo yet');
  const first = await spec(page);
  /* a look from the library */
  await page.click('#gst-lib .gst-pick[data-key="st-rad-plum"]');
  s = await state(page);
  h.assert(s.pick === 'st-rad-plum' && s.type === 'radial' && s.undo === 1, 'a look is one step: ' + JSON.stringify(s));
  h.assert(/Plum glow/.test(await page.textContent('#gst-name')) && /1920 × 1080 px/.test(await page.textContent('#gst-meta')), 'the stage names the look and its size');
  await page.click('#gst-undo');
  h.assert.equal(JSON.stringify(await spec(page)), JSON.stringify(first), 'Undo brings the first look back');
  await page.click('#gst-redo');
  h.assert.equal((await spec(page)).type, 'radial', 'Redo');
  await page.click('#gst-undo');
  /* a shape keeps the colours */
  await page.click('#gst-t-shapes');
  await page.click('#gst-lib .gst-pick[data-key="stripes"]');
  let now = await spec(page);
  h.assert(now.type === 'stripes' && now.colors.join() === first.colors.join(), 'a shape keeps the colours');
  h.assert(now.grain >= 0.3, 'a grainy shape brings its grain: ' + now.grain);
  h.assert.equal(await page.getAttribute('#gst-lib .gst-pick[data-key="stripes"]', 'aria-pressed'), 'true');
  h.assert(await page.isVisible('.gst-foot #gst-svg') === false, 'no SVG button for a shape SVG cannot draw');
  await h.key(page, 'z', { ctrl: true });
  h.assert.equal((await spec(page)).type, 'linear', 'Ctrl+Z');
  h.assert(await page.isVisible('.gst-foot #gst-svg'), 'SVG is offered for a linear gradient');
  /* colours: the bar adds a stop, the hex box and a swatch change the selected one */
  const n0 = (await spec(page)).colors.length, undo0 = (await state(page)).undo;
  const tr = await box(page, '.lge-track');
  await page.mouse.click(tr.x + tr.width * 0.375, tr.y + tr.height / 2);   /* between two colours */
  now = await spec(page);
  h.assert.equal(now.colors.length, n0 + 1, 'a click on the bar adds a colour');
  h.assert.equal((await state(page)).undo, undo0 + 1, 'and it is one step');
  await page.fill('.lge-hex input', '#00AA88');
  await page.press('.lge-hex input', 'Enter');
  h.assert((await spec(page)).colors.includes('#00AA88'), 'the hex box sets the selected colour');
  await page.click('.lge-swatch >> nth=2');
  h.assert(!(await spec(page)).colors.includes('#00AA88'), 'a swatch replaces it');
  await page.click('#gst-reverse');
  const rev = await spec(page);
  await page.click('#gst-newcols');
  h.assert((await spec(page)).colors.join() !== rev.colors.join() && (await spec(page)).type === 'linear', 'New colours changes the colours and keeps the shape');
  await page.click('.gst-colacts [data-lge-rm]');
  h.assert.equal((await spec(page)).colors.length, n0, 'Remove takes the selected colour away');
  h.assert(/reads|works|hard/.test(await page.textContent('.lge-read-t b')), 'the readability line says how text reads');
  await page.click('#gst-sec-colours .sx-lab-reset');
  h.assert.equal((await spec(page)).colors.join(), first.colors.join(), 'Reset brings the look\'s colours back');
  /* adjust: the dial's quick buttons, a slider (a drag is one step), then Reset */
  await page.click('.lge-angle-quick button >> nth=0');
  h.assert.equal((await spec(page)).angle, 0, 'Right is 0 degrees');
  const u1 = (await state(page)).undo;
  await slide(page, 'gst-s-soft', 90);
  h.assert.equal((await spec(page)).soft, 0.9, 'the slider sets softness');
  h.assert.equal(await page.textContent('#gst-s-soft >> xpath=../div/output'), '90%', 'and shows its value');
  h.assert.equal((await state(page)).undo, u1 + 1, 'a slider drag is one undo step');
  await page.click('#gst-sec-adjust .sx-lab-reset');
  now = await spec(page);
  h.assert(now.angle === first.angle && (now.soft == null ? first.soft == null : now.soft === first.soft), 'Reset brings direction and softness back: ' + now.angle + ' ' + now.soft);
  /* finish */
  await page.click('#gst-noise button[data-v="color"]');
  h.assert.equal((await spec(page)).noise, 'color', 'colour grain');
  await slide(page, 'gst-s-vignette', 40);
  h.assert.equal((await spec(page)).vignette, 0.4, 'vignette');
  await page.click('#gst-sec-finish .sx-lab-reset');
  now = await spec(page);
  h.assert(now.noise !== 'color' && (now.vignette || 0) === (first.vignette || 0), 'Reset brings the finish back');
  /* Surprise me (the button and R), then every step back */
  await page.click('#gst-rand');
  const a = await spec(page);
  h.assert(JSON.stringify(a) !== JSON.stringify(now), 'Surprise me draws another gradient');
  await page.locator('#gst-stage').focus();
  await page.keyboard.press('r');
  h.assert(JSON.stringify(await spec(page)) !== JSON.stringify(a), 'R does too');
  await h.key(page, 'z', { ctrl: true });
  h.assert.equal(JSON.stringify(await spec(page)), JSON.stringify(a), 'Ctrl+Z after R');
  await h.key(page, 'z', { ctrl: true, shift: true });
  for (let i = 0; i < 60 && (await state(page)).undo > 0; i++) await page.click('#gst-undo');
  h.assert.equal(JSON.stringify(await spec(page)), JSON.stringify(first), 'undone all the way, it is the first look again');
  h.assert.noErrors(page);
};

cases['on the picture: a colour dragged along the line of a linear gradient, the line turns it, and the dots of a mesh move its colours'] = async ({ browser, base, h }) => {
  const page = await openStudio(browser, base, h, 'desktop', null, '?preset=st-lin-fire');
  const before = await spec(page);
  h.assert.equal(await page.$$eval('.gst-over .gst-pt', (b) => b.length), before.colors.length, 'a dot for each colour on the line');
  const art = await box(page, '#gst-art');
  const dots = await page.$$eval('.gst-over .gst-pt', (b) => b.map((x) => { const r = x.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }));
  /* the middle colour, along the line towards the end */
  const i = 1, to = { x: dots[i].x + (dots[dots.length - 1].x - dots[i].x) * 0.5, y: dots[i].y + (dots[dots.length - 1].y - dots[i].y) * 0.5 };
  const u0 = (await state(page)).undo;
  await mdrag(page, dots[i], to, 10);
  let now = await spec(page);
  const st0 = before.stops || before.colors.map((c, k) => k / (before.colors.length - 1));
  h.assert(now.stops && Math.abs(now.stops[i] - st0[i]) > 0.08, 'the colour moved along the line: ' + JSON.stringify(now.stops));
  h.assert.equal((await state(page)).undo, u0 + 1, 'the drag is one undo step');
  h.assert.equal(await page.$$eval('.lge-stop', (b) => b.map((x) => x.getAttribute('aria-valuenow')).join()), now.stops.map((v) => Math.round(v * 100)).join(), 'the bar in the settings follows');
  /* the line itself turns the gradient: grab it between two dots, pull round the centre */
  const c = mid(art), a0 = before.angle * Math.PI / 180, g = { x: c.x - Math.cos(a0) * 60, y: c.y - Math.sin(a0) * 60 };
  const clear = await page.$$eval('.gst-over .gst-pt', (b, p) => b.every((x) => { const r = x.getBoundingClientRect(); return Math.hypot(r.left + r.width / 2 - p.x, r.top + r.height / 2 - p.y) > 24; }), g);
  h.assert(clear, 'the grab point is on the line, between two dots');
  /* its start half, pulled to the left of the centre: the gradient then runs to the right */
  await mdrag(page, g, { x: c.x - 120, y: c.y }, 10);
  now = await spec(page);
  h.assert.equal(now.angle, 0, 'pulled to the right of the centre the gradient runs to the right: ' + now.angle);
  h.assert.equal(await page.inputValue('.lge-deg input'), '0', 'the dial follows');
  /* a mesh: its dots are on the picture */
  await page.click('#gst-t-shapes');
  await page.click('#gst-lib .gst-pick[data-key="mesh"]');
  await page.waitForFunction(() => document.querySelectorAll('.gst-over[data-kind="mesh"] .gst-pt').length >= 4);
  h.assert(/colour points/.test(await page.textContent('.gst-mesh')), 'the settings say how many points there are');
  const p0 = await page.evaluate(() => LE.grad.meshPoints(LEGradientStudio.get())[0]);
  const d0 = await box(page, '.gst-over .gst-pt');
  await mdrag(page, mid(d0), { x: art.x + art.width * 0.5, y: art.y + art.height * 0.5 }, 8);
  const p1 = (await spec(page)).points[0];
  h.assert(Math.abs(p1.x - 0.5) < 0.03 && Math.abs(p1.y - 0.5) < 0.03 && (Math.abs(p1.x - p0.x) > 0.02 || Math.abs(p1.y - p0.y) > 0.02), 'the dot went where it was dropped: ' + JSON.stringify(p1));
  const np = (await spec(page)).points.length;
  await page.click('.gst-mesh button >> nth=0');
  h.assert.equal((await spec(page)).points.length, np + 1, 'Add a point');
  h.assert.noErrors(page);
};

cases['downloads: a PNG at the chosen size and at your own size, an SVG for linear, Copy CSS; a saved gradient survives a reload'] = async ({ browser, base, h }) => {
  const page = await openStudio(browser, base, h, 'desktop', { permissions: ['clipboard-read', 'clipboard-write'] }, '?preset=st-lin-fire');
  await page.selectOption('#gst-size', '1');
  h.assert.equal((await page.evaluate(() => LEGradientStudio.size())).join('x'), '1080x1080');
  h.assert(/1080 × 1080 px/.test(await page.textContent('#gst-meta')), 'the stage shows the size');
  const ratio = await page.evaluate(() => { const r = document.getElementById('gst-art').getBoundingClientRect(); return r.width / r.height; });
  h.assert(Math.abs(ratio - 1) < 0.02, 'the picture is square now: ' + ratio);
  let png = await h.capture(page, () => page.click('#gst-png'));
  let i = h.imageInfo(png.buf);
  h.assert(i.type === 'png' && i.w === 1080 && i.h === 1080, 'PNG 1080 square: ' + JSON.stringify(i));
  h.assert(/^gradient-linear-1080x1080\.png$/.test(png.name), 'named ' + png.name);
  await page.fill('#gst-w', '640'); await page.fill('#gst-h', '360'); await page.press('#gst-h', 'Enter');
  h.assert.equal(await page.inputValue('#gst-size'), 'custom', 'your own size');
  png = await h.capture(page, () => page.click('#gst-png'));
  i = h.imageInfo(png.buf);
  h.assert(i.w === 640 && i.h === 360, 'PNG at your own size: ' + JSON.stringify(i));
  const svg = await h.capture(page, () => page.click('#gst-svg'));
  const text = svg.buf.toString('utf8');
  h.assert(/^<svg[^>]*width="640" height="360"/.test(text) && /<linearGradient/.test(text) && !/script|onload|href/i.test(text), 'a clean SVG at the size');
  await page.click('#gst-copy');
  await page.waitForFunction(() => /Copied/.test(document.getElementById('gst-copy').textContent));
  const css = await page.evaluate(() => navigator.clipboard.readText());
  h.assert(/linear-gradient\(/.test(css) && css === await page.evaluate(() => LEGradientStudio.css()), 'the CSS is on the clipboard: ' + css.slice(0, 60));
  await page.click('#gst-sec-more > summary');
  h.assert.equal((await page.textContent('#gst-code')).replace(/;\s*$/, ''), css.replace(/;\s*$/, ''), 'and shown under More');
  /* saved */
  await page.click('#gst-fav');
  h.assert.equal(await page.getAttribute('#gst-fav', 'aria-pressed'), 'true');
  h.assert(/Saved/.test(await page.textContent('#gst-fav')), 'the button says it is saved');
  await page.click('#gst-t-shapes'); await page.click('#gst-lib .gst-pick[data-key="blobs"]');
  h.assert.equal(await page.getAttribute('#gst-fav', 'aria-pressed'), 'false', 'another gradient is not saved yet');
  await page.click('#gst-fav');
  h.assert.equal(await page.evaluate(() => LEGradientStudio.favs().length), 2);
  await page.waitForTimeout(400);
  await page.goto(base + STUDIO, { waitUntil: 'networkidle' });
  await ready(page);
  h.assert((await spec(page)).type === 'blobs' && (await page.evaluate(() => LEGradientStudio.size())).join('x') === '640x360', 'the last gradient and its size come back');
  h.assert.equal(await page.getAttribute('#gst-fav', 'aria-pressed'), 'true', 'still saved');
  await page.click('#gst-t-saved');
  h.assert.equal(await page.$$eval('#gst-lib .gst-pick', (b) => b.length), 2, 'both are under Saved');
  h.assert.equal((await page.textContent('#gst-favn')).trim(), '2');
  await page.click('#gst-lib .gst-card >> nth=1 >> .gst-pick');
  h.assert.equal((await spec(page)).type, 'linear', 'a saved gradient opens');
  await page.click('#gst-lib .gst-unsave >> nth=0');
  h.assert.equal(await page.evaluate(() => LEGradientStudio.favs().length), 1, 'Remove takes one away');
  h.assert.noErrors(page);
};

cases['deep links: ?preset= and ?shape=; the landing page leads into the studio and its quick maker hands the gradient over'] = async ({ browser, base, h }) => {
  let page = await openStudio(browser, base, h, 'desktop', null, '?preset=st-mesh-lagoon');
  let s = await state(page);
  h.assert(s.pick === 'st-mesh-lagoon' && s.type === 'mesh' && s.name === 'Lagoon', JSON.stringify(s));
  h.assert.equal(await page.getAttribute('#gst-lib .gst-pick[data-key="st-mesh-lagoon"]', 'aria-pressed'), 'true', 'the look is marked in the library');
  await page.goto(base + STUDIO + '?shape=aurora', { waitUntil: 'networkidle' }); await ready(page);
  h.assert.equal((await state(page)).type, 'aurora', '?shape=');
  await page.goto(base + STUDIO + '?preset=nope&shape=nope', { waitUntil: 'networkidle' }); await ready(page);
  h.assert((await state(page)).type, 'an unknown id opens the studio as usual');
  h.assert.noErrors(page);
  await page.context().close();
  /* the landing page */
  page = await h.open(browser, base, '/gradient-maker/', 'desktop', { viewport: { width: 1280, height: 800 } });
  await page.waitForFunction(() => window.LEGradientPage && document.querySelector('.lge-bar'));
  const cta = page.locator('.pg-hero .btn-gold');
  h.assert(/Open the gradient studio/.test(await cta.textContent()) && /\/gradient-maker\/studio\/$/.test(await cta.evaluate((a) => a.href)) && await cta.isVisible(), 'the hero\'s main button opens the studio');
  h.assert(await page.isVisible('.pg-hero a[href*="studio/?tool=gradient-maker"]'), 'the Design Studio button is still there');
  /* The quick maker sits right under the hero (December 2026): its card starts inside the first screen and a half, and its picture fits one screen. */
  const pic = await page.evaluate(() => { const r = document.querySelector('.tw-canvas').getBoundingClientRect(), t = document.querySelector('.tw').getBoundingClientRect(); return { top: r.top, bottom: r.bottom, card: t.top, hero: document.querySelector('.pg-hero').getBoundingClientRect().bottom, vh: innerHeight }; });
  h.assert(pic.card >= pic.hero && pic.card < pic.vh * 1.5 && pic.bottom - pic.top <= pic.vh, 'the quick maker follows the hero and its picture fits one screen: ' + JSON.stringify(pic));
  h.assert(/Quick maker/.test(await page.textContent('.gs-bar-l')) && /Open the full studio/.test(await page.textContent('[data-gs-full]')), 'the tool says it is the quick one and links to the full studio');
  await page.click('.lge-types [data-type="radial"]');
  await page.evaluate(() => LEGradientPage.setSize(1080, 1350));
  const want = await page.evaluate(() => LEGradientPage.spec());
  await Promise.all([page.waitForURL(/\/gradient-maker\/studio\/\?from=maker/), page.click('[data-gs-full]')]);
  await ready(page);
  const got = await spec(page);
  h.assert(got.type === 'radial' && got.colors.join() === want.colors.join(), 'the gradient came along: ' + JSON.stringify(got).slice(0, 120));
  h.assert.equal((await page.evaluate(() => LEGradientStudio.size())).join('x'), '1080x1350', 'and its size');
  h.assert.noErrors(page);
  await page.context().close();
  /* phone: the gold button shows there too */
  page = await h.open(browser, base, '/gradient-maker/', 'phone');
  await page.waitForFunction(() => window.LEGradientPage && document.querySelector('.lge-bar'));
  h.assert(await page.isVisible('.pg-hero .btn-gold') && await page.isVisible('[data-gs-full]'), 'both ways in show on a phone');
  h.assert(await h.noOverflow(page), 'the landing page has no sideways scroll on a phone');
  h.assert.noErrors(page);
};

cases['Add to design opens the Design Studio with the gradient as the page background of a new design at its size'] = async ({ browser, base, h }) => {
  const page = await openStudio(browser, base, h, 'desktop', null, '?preset=st-rad-plum');
  await page.evaluate(() => LEGradientStudio.setSize(1080, 1350));
  const want = await spec(page);
  h.assert(/Add to design/.test(await page.textContent('#gst-add')) && await page.isVisible('#gst-add-head'), 'the primary action is in the header and the footer');
  await Promise.all([page.waitForURL(/\/studio\/\?tool=gradient-maker/, { timeout: 20000 }), page.click('#gst-add')]);
  await page.waitForFunction(() => window.LEStudio && LEStudio.S && LEStudio.S.project && LEStudio.S.panel === 'background', null, { timeout: 30000 });
  await page.waitForSelector('#sx-panel-body .sxg-back', { timeout: 20000 });
  const got = await page.evaluate(() => LEStudio.scene.toJSON());
  h.assert.equal(got.width + 'x' + got.height, '1080x1350', 'the design has the picture\'s size');
  h.assert(got.background.type === 'gradient' && got.background.spec && got.background.spec.kind === 'rich', JSON.stringify(got.background).slice(0, 200));
  h.assert(got.background.spec.type === 'radial' && got.background.spec.colors.join() === want.colors.join(), 'the same gradient is the page background');
  h.assert.equal(await page.evaluate(() => LE.store.get('handoff').then((v) => v || null)), null, 'the record is used once');
};

cases['phone, light and dark, 390x844, 375x667 and 320x568: the picture on top, five tabs on a sheet, one bar at the bottom, 44 px targets, 16 px fields'] = async ({ browser, base, h }) => {
  for (const [w, hh, theme] of [[390, 844, 'light'], [390, 844, 'dark'], [375, 667, 'light'], [320, 568, 'light'], [430, 932, 'dark']]) {
    const tag = w + 'x' + hh + ' ' + theme + ': ';
    const page = await ready(await h.openTheme(browser, base, STUDIO + '?preset=st-lin-fire', 'phone', theme, phoneAt(w, hh)));
    await page.waitForTimeout(500);
    h.assert(await h.noOverflow(page), tag + 'sideways scroll');
    const lay = await page.evaluate(() => {
      const r = (q) => { const e = document.querySelector(q); if (!e || !e.offsetParent) return null; const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height, r: b.right, b: b.bottom }; };
      return { art: r('#gst-art'), bar: r('.sx-lab-stagebar'), sheet: r('.sx-lab-sheet'), tabs: [...document.querySelectorAll('.sx-lab-tabs button')].map((b) => b.textContent), foot: r('.gst-foot'), png: r('#gst-png'), copy: r('#gst-copy'), size: r('#gst-size'), add: r('#gst-add-head'),
        rand: r('#gst-rand'), undo: r('#gst-undo'), vh: innerHeight, vw: innerWidth, scroll: document.documentElement.scrollHeight, at: document.querySelector('.gst-root').getAttribute('data-sheet') };
    });
    h.assert.equal(lay.tabs.join(), 'Looks,Shapes,Colours,Adjust,More', tag + 'tabs');
    h.assert(lay.sheet && lay.art.b <= lay.sheet.y + 1 && lay.art.y >= 52, tag + 'the picture sits above the sheet: ' + JSON.stringify([lay.art, lay.sheet]));
    h.assert(lay.art.w >= Math.min(180, lay.vw * 0.5) && lay.art.h >= 90, tag + 'the picture is large: ' + Math.round(lay.art.w) + ' x ' + Math.round(lay.art.h));
    h.assert(lay.rand && lay.undo && lay.rand.b <= lay.sheet.y + 1 && lay.rand.y >= lay.art.b - 1, tag + 'Surprise me and Undo sit between the picture and the sheet');
    h.assert(lay.foot.b <= lay.vh + 1 && lay.scroll <= lay.vh + 1, tag + 'the bottom bar is on the screen and the page does not scroll');
    h.assert(lay.png && lay.copy && lay.size && lay.png.r <= lay.vw && lay.copy.x >= 0 && lay.png.y > lay.vh - 80, tag + 'Copy CSS, size and Download PNG in the bottom bar: ' + JSON.stringify([lay.copy, lay.size, lay.png]));
    h.assert(lay.add && lay.add.r <= lay.vw, tag + 'Add to design in the title row');
    /* each tab shows its own pane and nothing else */
    const panes = {};
    for (const t of ['looks', 'shapes', 'colours', 'adjust', 'more']) {
      await page.tap('#gst-tab-' + t);
      await page.waitForTimeout(120);
      panes[t] = await page.evaluate(() => ({ lib: !!document.querySelector('.sx-lab-lib').offsetParent, tiles: document.querySelectorAll('#gst-lib .gst-pick').length,
        secs: [...document.querySelectorAll('.sx-lab-insp > .sx-lab-sec')].filter((d) => d.offsetParent).map((d) => d.id.replace('gst-sec-', '')).join() }));
      h.assert(await h.noOverflow(page), tag + t + ' tab scrolls sideways');
      /* nothing too small for a finger, no field that makes an iPhone zoom */
      const small = await page.evaluate(() => [...document.querySelectorAll('#gst button, #gst select, #gst input:not([type="range"]), #gst summary .sx-lab-reset, #gst a.gst-brand')].filter((b) => { const q = b.getBoundingClientRect(); return b.offsetParent && q.width && !b.matches('.lge-stop, .lge-mark, .lge-native') && (q.height < 43.5 || q.width < 40); }).map((b) => (b.id || b.className || b.textContent).toString().slice(0, 30) + ' ' + Math.round(b.getBoundingClientRect().width) + 'x' + Math.round(b.getBoundingClientRect().height)));
      h.assert.equal(small.length, 0, tag + t + ': targets under 44 px: ' + small.join(' | '));
      const tiny = await page.evaluate(() => [...document.querySelectorAll('#gst input:not([type="range"]), #gst select')].filter((b) => b.offsetParent && parseFloat(getComputedStyle(b).fontSize) < 16).map((b) => b.id || b.className));
      h.assert.equal(tiny.length, 0, tag + t + ': fields under 16 px: ' + tiny.join(', '));
    }
    h.assert(panes.looks.lib && panes.looks.tiles === 35 && panes.shapes.lib && panes.shapes.tiles === 24, tag + 'Looks and Shapes are the library: ' + JSON.stringify([panes.looks, panes.shapes]));
    h.assert(!panes.colours.lib && panes.colours.secs === 'colours' && panes.adjust.secs === 'adjust,finish' && panes.more.secs === 'more', tag + 'one group of settings a tab: ' + JSON.stringify(panes));
    /* a look and a shape by a tap; Undo in reach */
    await page.tap('#gst-tab-looks');
    await page.tap('#gst-lib .gst-pick[data-key="st-rad-plum"]');
    h.assert.equal((await state(page)).pick, 'st-rad-plum', tag + 'a tap on a look shows it');
    await page.tap('#gst-undo');
    h.assert.equal((await state(page)).pick, 'st-lin-fire', tag + 'Undo');
    await page.tap('#gst-rand');
    h.assert.equal((await state(page)).name, 'Surprise', tag + 'Surprise me');
    /* Saved is a chip beside the groups */
    await page.tap('#gst-fav');
    await page.tap('#gst-groups [data-g="saved"]');
    h.assert.equal(await page.$$eval('#gst-lib .gst-pick', (b) => b.length), 1, tag + 'the Saved chip lists what was saved');
    /* the sheet: full keeps the picture as a strip, a tap on the strip brings it back */
    if (lay.at) {
      await page.evaluate(() => LEGradientStudio.sheet.go('full'));
      await page.waitForFunction(() => document.querySelector('.gst-root').getAttribute('data-sheet') === 'full');
      await page.waitForTimeout(450);
      const strip = await page.evaluate(() => { const a = document.getElementById('gst-art').getBoundingClientRect(), s = document.querySelector('.sx-lab-sheet').getBoundingClientRect(); return { h: a.height, above: a.bottom <= s.top + 22 }; });
      h.assert(strip.h >= 30 && strip.above, tag + 'the picture stays as a strip over the full sheet: ' + JSON.stringify(strip));
      await page.evaluate(() => LEGradientStudio.sheet.go('half'));
    }
    if (theme === 'dark') (await h.inkContrast(page, '#gst-png, #gst-add-head, .sx-lab-tabs button[aria-selected="true"]')).forEach((c) => h.assert(c.ratio >= 4.5, tag + 'ink ' + c.color + ' on ' + c.bg + ' is ' + c.ratio));
    h.assert.noErrors(page);
    await page.context().close();
  }
};

cases['a phone PNG download, and your own size under More'] = async ({ browser, base, h }) => {
  const page = await openStudio(browser, base, h, 'phone', null, '?preset=st-lin-fire');
  await page.selectOption('#gst-size', '3');
  const r = await page.evaluate(() => { const a = document.getElementById('gst-art').getBoundingClientRect(); return a.height / a.width; });
  h.assert(r > 1.6, 'the picture is a tall story now: ' + r);
  await page.tap('#gst-tab-more');
  h.assert(await page.isVisible('#gst-w2') && await page.isVisible('#gst-svg2') && await page.isVisible('#gst-code') && await page.isVisible('.gst-theme-more'), 'More holds your own size, Download SVG, the CSS and the theme');
  await page.fill('#gst-w2', '400'); await page.fill('#gst-h2', '300'); await page.press('#gst-h2', 'Enter');
  h.assert.equal((await page.evaluate(() => LEGradientStudio.size())).join('x'), '400x300');
  const png = await h.capture(page, () => page.tap('#gst-png'));
  const i = h.imageInfo(png.buf);
  h.assert(i.type === 'png' && i.w === 400 && i.h === 300, JSON.stringify(i));
  const svg = await h.capture(page, () => page.tap('#gst-svg2'));
  h.assert(/<linearGradient/.test(svg.buf.toString('utf8')), 'SVG from More');
  h.assert.noErrors(page);
};

cases['a phone on its side (844x390) and a tablet (768x1024): the picture, the settings and the footer fit; the library slides over'] = async ({ browser, base, h }) => {
  for (const [w, hh, touch] of [[844, 390, true], [768, 1024, true], [1024, 768, false]]) {
    const tag = w + 'x' + hh + ': ';
    const page = await openStudio(browser, base, h, 'desktop', { viewport: { width: w, height: hh }, hasTouch: touch }, '?preset=st-lin-fire');
    await page.waitForTimeout(300);
    h.assert(await h.noOverflow(page), tag + 'sideways scroll');
    const lay = await page.evaluate(() => {
      const r = (q) => { const e = document.querySelector(q); if (!e || !e.offsetParent) return null; const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height, r: b.right, b: b.bottom }; };
      return { art: r('#gst-art'), bar: r('.sx-lab-stagebar'), insp: r('.sx-lab-insp'), foot: r('.gst-foot'), png: r('#gst-png'), add: r('#gst-add'), save: r('#gst-fav'), libbtn: r('.gst-libbtn'), lib: r('.sx-lab-lib'), vh: innerHeight, vw: innerWidth, scroll: document.documentElement.scrollHeight,
        cut: [...document.querySelectorAll('.gst-foot .sx-lab-btn, .sx-lab-stagebar .sx-lab-btn, .gst-colacts .sx-lab-btn')].filter((b) => b.offsetParent && (b.getBoundingClientRect().right > innerWidth + 1 || b.getBoundingClientRect().right > b.parentNode.parentNode.getBoundingClientRect().right + 1)).map((b) => b.textContent) };
    });
    h.assert(lay.art && lay.art.h >= 150 && lay.art.w >= 260, tag + 'the picture keeps its room: ' + JSON.stringify(lay.art));
    h.assert(lay.insp && lay.insp.r <= lay.vw + 1 && lay.foot.b <= lay.vh + 1 && lay.scroll <= lay.vh + 1, tag + 'settings and footer on the screen');
    h.assert(lay.png && lay.add && lay.add.r <= lay.vw && lay.save && lay.save.r <= lay.bar.r + 1, tag + 'Download, Add to design and Save are whole');
    h.assert.equal(lay.cut.length, 0, tag + 'cut-off buttons: ' + lay.cut.join(', '));
    if (w <= 900) {
      h.assert(lay.libbtn, tag + 'a Library button opens the library');
      await page.click('.gst-libbtn');
      await page.waitForTimeout(350);
      h.assert(await page.evaluate(() => document.querySelector('.sx-lab-lib').getBoundingClientRect().left >= 0), tag + 'the library slid in');
      await page.click('#gst-lib .gst-pick[data-key="st-rad-plum"]');
      await page.waitForTimeout(350);
      h.assert((await state(page)).pick === 'st-rad-plum' && await page.evaluate(() => document.querySelector('.sx-lab-lib').getBoundingClientRect().right <= 1), tag + 'a pick shows and the library slides away');
    } else h.assert(lay.lib && lay.lib.x >= 0, tag + 'the library is a column');
    h.assert.noErrors(page);
    await page.context().close();
  }
};

cases['reduced motion: a new look does not animate, and the studio still works'] = async ({ browser, base, h }) => {
  const page = await openStudio(browser, base, h, 'phone', { reducedMotion: 'reduce' });
  await page.tap('#gst-lib .gst-pick[data-key="st-rad-plum"]');
  h.assert.equal((await state(page)).pick, 'st-rad-plum');
  h.assert(!(await page.evaluate(() => document.getElementById('gst-art').classList.contains('is-swap'))), 'no swap animation');
  h.assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.gst-page .sx-lab-btn')).transitionDuration.split(',').every((d) => parseFloat(d) === 0)), true, 'no transitions');
  h.assert.noErrors(page);
};

cases['offline: the studio and everything it loads are precached, and it opens and draws with no network'] = async ({ browser, h }) => {
  const build = require('../scripts/build.js');
  const pre = build.precacheList();
  const html = fs.readFileSync(path.join(ROOT, 'gradient-maker/studio/index.html'), 'utf8');
  const needs = ['./gradient-maker/studio/'].concat([...html.matchAll(/(?:src|href)="\.\.\/\.\.\/(assets\/(?:js|css)\/[^"]+)"/g)].map((m) => './' + m[1]));
  h.assert(needs.length >= 11, 'the page\'s files were found: ' + needs.length);
  const lost = needs.filter((u) => !pre.includes(u));
  h.assert.equal(lost.length, 0, 'not in the precache: ' + lost.join(', '));
  /* a worker that holds just these (and what every page needs), then no network */
  const files = pre.filter((u) => needs.includes(u) || ['./', './offline.html', './manifest.webmanifest', './assets/js/le-pwa.js', './assets/css/le-pwa.css', './assets/icons/icon.svg'].includes(u));
  const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p === '/sw.js') { res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(build.swSource({ version: 'gst-1', files })); return; }
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(ROOT, p);
    if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
    fs.readFile(file, (err, buf) => { if (err) { res.writeHead(404); res.end('Not found'); return; } res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(buf); });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  try {
    const page = await h.open(browser, base, STUDIO, 'phone', { serviceWorkers: 'allow' });
    await ready(page);
    await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 30000 });
    await h.waitForAsync(page, () => caches.keys().then((k) => k.some((n) => n.indexOf('le-app-') === 0)), null, 30000);
    await page.waitForTimeout(500);
    await page.context().setOffline(true);
    await page.goto(base + STUDIO + '?preset=st-mesh-lagoon', { waitUntil: 'load' });
    await ready(page);
    h.assert.equal((await state(page)).pick, 'st-mesh-lagoon', 'the studio opened offline on the look in the link');
    await page.waitForFunction(() => { const c = document.querySelector('.gst-canvas'), d = c.getContext('2d').getImageData(c.width >> 1, c.height >> 1, 1, 1).data; return d[3] === 255; }, null, { timeout: 15000 });
    await page.tap('#gst-rand');
    h.assert.equal((await state(page)).name, 'Surprise', 'and it works there');
    const blob = await page.evaluate(() => LEGradientStudio.setSize(320, 200) || LEGradientStudio.png().then((b) => b.size));
    h.assert(blob > 1000, 'a PNG is made with no network: ' + blob);
    await page.context().setOffline(false);
    const errs = page.errors.filter((e) => !/Failed to load resource|ERR_INTERNET_DISCONNECTED|net::/.test(e));
    h.assert(!errs.length, 'console errors: ' + errs.slice(0, 2).join(' | '));
  } finally { server.close(); }
};

cases['phone: dragging Warp through 20 values draws the final value once (one job in bands), not one full picture per value'] = async ({ browser, base, h }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, serviceWorkers: 'block', colorScheme: 'light' });
  await ctx.addInitScript(() => {
    try { localStorage.setItem('le-photo-setup', '"seen"'); } catch (e) { /* storage blocked */ }
    window.__jobs = 0;
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (m) { if (m && typeof m === 'object' && m.spec) window.__jobs++; return post.apply(this, arguments); };
  });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push('pageerror: ' + e.message));
  await page.goto(base + STUDIO, { waitUntil: 'networkidle' });
  await ready(page);
  await page.locator('.gst-pick[aria-label*="Sapphire orbs"]').first().click();
  await page.waitForFunction(() => LEGradientStudio.get().type === 'orbs');
  /* watch the full picture of the studio's slot being drawn */
  await page.evaluate(() => {
    const G = window.LE.grad, paint = G.paint;
    window.__full = [];
    G.paint = function (ctx, sp, w, hh, o) { const r = paint.apply(this, arguments); if (r && o && o.slot === 'gs') window.__full.push(G.key(sp)); return r; };
  });
  await page.waitForTimeout(1500);   /* the look's own picture settles first */
  await page.evaluate(() => { window.__jobs = 0; window.__full.length = 0; });
  await page.evaluate(async () => {
    const r = document.getElementById('gst-s-warp'), lo = +r.min, hi = +r.max;
    r.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', isPrimary: true }));
    for (let i = 1; i <= 20; i++) {
      r.value = String(lo + (hi - lo) * (i / 20) * 0.9); r.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise((ok) => requestAnimationFrame(ok));
    }
    r.dispatchEvent(new Event('change', { bubbles: true }));
    window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch', isPrimary: true }));
    window.__jobsAtRelease = window.__jobs;
  });
  await page.waitForFunction(() => window.__full.indexOf(window.LE.grad.key(window.LEGradientStudio.get())) >= 0, null, { timeout: 5000 });
  await page.waitForTimeout(500);
  const r = await page.evaluate(() => ({ jobs: window.__jobs, atRelease: window.__jobsAtRelease, workers: window.LE.grad.stats().workers, warp: window.LEGradientStudio.get().warp }));
  h.assert(r.warp > 0, 'the slider moved Warp: ' + r.warp);
  h.assert(r.workers >= 1, 'workers are running: ' + r.workers);
  h.assert(r.jobs - r.atRelease <= 2 * r.workers, 'after the release the workers got one picture in bands, not one per value: ' + (r.jobs - r.atRelease) + ' messages for ' + r.workers + ' workers');
  h.assert(r.jobs <= 2 * r.workers + 2, 'the whole drag queued about one picture: ' + r.jobs + ' messages');
  h.assert(!page.errors.length, 'no errors: ' + page.errors.join(' | '));
  await ctx.close();
};

cases['engine: a picture drawn in row bands is the same bytes as the whole picture, for the studio presets, at 800x600 and on the exact grid at 200x150'] = async ({ h }) => {
  global.LE = {};
  const G = require(path.join(ROOT, 'assets/js/le-gradients.js'));
  const list = G.studioPresets.slice(0, 40);
  h.assert(list.length >= 8, 'presets to compare: ' + list.length);
  let n = 0;
  for (const [fw, fh] of [[800, 600], [200, 150]]) {
    for (const p of list) {
      const spec = Object.assign({}, p.spec || p, { warp: 0.5 });
      const whole = G.pixels(spec, fw, fh);
      const a = Math.floor(fh / 3), b = Math.floor(fh * 2 / 3);
      const parts = [[0, a], [a, b], [b, fh]].map(([y0, y1]) => { const o = G.pixels(spec, fw, fh, null, y0, y1); return Buffer.from(o.buffer, o.byteOffset, o.length); });
      const joined = Buffer.concat(parts), ref = Buffer.from(whole.buffer, whole.byteOffset, whole.length);
      h.assert(joined.length === ref.length && Buffer.compare(joined, ref) === 0, 'bands equal the whole for ' + (p.id || p.name) + ' at ' + fw + 'x' + fh + ' (' + joined.length + ' / ' + ref.length + ' bytes)');
      n++;
    }
  }
  h.assert(n >= 16, 'compared ' + n);
};

cases['listed: the Apps menu, search for "gradient", the sitemap list, llms.txt, the landing page and the studio page itself'] = async ({ h }) => {
  const apps = fs.readFileSync(path.join(ROOT, 'assets/data/apps.json'), 'utf8');
  h.assert(apps.includes('"gradient-maker/studio/"') && /\["Gradient Studio","gradient-maker\/studio\/"/.test(apps), 'the Apps menu lists the Gradient studio');
  const src = fs.readFileSync(path.join(ROOT, 'scripts/build.js'), 'utf8');
  h.assert(/for \(const sub of \[[^\]]*'gradient-maker\/studio\/'/.test(src), 'the sitemap list has the studio');
  h.assert(/\$\{SITE\}gradient-maker\/studio\//.test(src), 'llms.txt names the studio');
  h.assert(/'gradient-maker\/studio\/': 'design'/.test(fs.readFileSync(path.join(ROOT, 'scripts/build-apps.js'), 'utf8')), 'it is placed under Design');
  const land = fs.readFileSync(path.join(ROOT, 'gradient-maker/index.html'), 'utf8');
  h.assert(/<a class="btn btn-gold btn-lg" href="\.\.\/gradient-maker\/studio\/">Open the gradient studio/.test(land), 'the landing hero opens the studio');
  h.assert(/"@type":"FAQPage"/.test(land) && /rel="canonical" href="https:\/\/justedit\.io\/gradient-maker\/"/.test(land) && /What is the gradient studio\?/.test(land), 'the landing page keeps its FAQ data and canonical');
  const page = fs.readFileSync(path.join(ROOT, 'gradient-maker/studio/index.html'), 'utf8');
  h.assert(/rel="canonical" href="https:\/\/justedit\.io\/gradient-maker\/studio\/"/.test(page) && /"@type":"WebApplication"/.test(page) && /viewport-fit=cover/.test(page), 'the studio page has its canonical, app data and safe-area viewport');
  h.assert(!/—/.test(page) && !/—/.test(fs.readFileSync(path.join(ROOT, 'assets/js/le-gradient-studio.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')), 'no em dash in the copy');
  /* small: what loads before the first use */
  const size = ['le-gradients.js', 'le-grad-editor.js', 'le-motion.js', 'le-studio-lab.js', 'le-gradient-studio.js'].reduce((n, f) => n + fs.statSync(path.join(ROOT, 'assets/js', f)).size, 0);
  h.assert(size < 400 * 1024, 'the studio\'s own scripts stay small: ' + Math.round(size / 1024) + ' KB raw');
};

module.exports = cases;
