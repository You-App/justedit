'use strict';
/* The AI working overlays stay smooth while the AI works (owner, 15 December 2026: on an iPhone the loading animation
   slowed and glitched while a model loaded). Both overlays, the shared wave (assets/js/le-orb.js, le-orb.css) and the
   dotted overlay for pages without le-feedback.js (assets/js/le-ai-shimmer.js, le-ai-shimmer.css):
   - move by transform and opacity alone, in CSS: no canvas, no frame loop, no blend mode, no backdrop filter, and no moving
     layer larger than the overlay (iOS splits a big layer into tiles that its busy page thread must paint);
   - keep moving while the page's thread is blocked: Chromium's screencast takes its frames from the compositor, so it
     sees whether the overlay changes on screen during a busy loop;
   - appear on time when the page is busy right after the call (the fade waits in CSS, not in a timer);
   - never change size as the share counts up, and change their words at most five times a second;
   - hold still under reduced motion.
   And the background remover's page-side step that moved (the working picture handed to the worker without a copy,
   le-bgremove.js run()) gives the same mask, pixel for pixel. */
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const cases = {};

async function page0(browser, base, h, opts) {
  const page = await h.open(browser, base, '/about/', 'phone', opts);
  await page.waitForFunction(() => window.LE && LE.fb && LE.fb.kit, null, { timeout: 20000 });
  await page.evaluate(() => {
    const t = document.createElement('div');
    t.id = 'shimx'; t.style.cssText = 'position:fixed;left:15px;top:20px;width:360px;height:480px;z-index:2147483000;background:#5a7 linear-gradient(135deg,#c96,#369)';
    document.body.appendChild(t);
  });
  return page;
}
const loadShim = (page) => page.evaluate(() => new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/assets/js/le-ai-shimmer.js'; s.onload = () => { const l = document.querySelector('link[href*="le-ai-shimmer.css"]'); if (l.sheet) ok(); else l.onload = ok; }; s.onerror = no; document.head.appendChild(s); }));
const loadWave = (page) => page.evaluate(() => new Promise((ok) => LE.fb.kit(ok)));
const attach = (page, kind, o) => page.evaluate(([k, o]) => { const t = document.getElementById('shimx'); window.__h = k === 'shim' ? LE.aiShimmer.attach(t, o) : LE.wave(t, o); }, [kind, o || { text: 'Removing background' }]);

/* Screencast frames (from the compositor, not the page's thread) and when the overlay's top band changed in them. */
async function screencast(page) {
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  cdp.on('Page.screencastFrame', (f) => { frames.push({ t: Date.now(), d: f.data }); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 70, everyNthFrame: 1, maxWidth: 390, maxHeight: 844 });
  return { frames, stop: () => cdp.send('Page.stopScreencast').catch(() => {}) };
}
async function changes(browser, frames, region) {
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  const sig = await p.evaluate(async ([fs, r]) => {
    const out = [];
    for (const f of fs) {
      const im = await createImageBitmap(await (await fetch('data:image/jpeg;base64,' + f)).blob());
      const k = im.width / 390, c = new OffscreenCanvas(Math.round(r.width * k), Math.round(r.height * k)), x = c.getContext('2d');
      x.drawImage(im, r.x * k, r.y * k, r.width * k, r.height * k, 0, 0, c.width, c.height);
      const d = x.getImageData(0, 0, c.width, c.height).data;
      let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + 2 * d[i + 1] + 3 * d[i + 2];
      out.push(s / (d.length / 4));
    }
    return out;
  }, [frames.map((f) => f.d), region]);
  await ctx.close();
  const t = [];
  for (let i = 1; i < sig.length; i++) if (Math.abs(sig[i] - sig[i - 1]) > 0.02) t.push(frames[i].t);
  return t;
}
const TOP = { x: 22, y: 28, width: 346, height: 120 };   /* the overlay's upper part, clear of the pill */

cases['both overlays move by transform and opacity only: no canvas, no frame loop, no blend mode or backdrop filter, no moving layer larger than the overlay'] = async ({ browser, base, h }) => {
  const page = await page0(browser, base, h);
  await loadShim(page); await loadWave(page);
  const kf = await page.evaluate(() => {
    const out = {};
    [...document.styleSheets].forEach((s) => {
      const k = /le-ai-shimmer/.test(s.href || '') ? 'shim' : /le-orb/.test(s.href || '') ? 'wave' : null;
      if (!k) return;
      [...s.cssRules].forEach((r) => { if (r.type === 7) [...r.cssRules].forEach((f) => { for (let i = 0; i < f.style.length; i++) (out[k] = out[k] || new Set()).add(f.style[i]); }); });
    });
    return { shim: [...(out.shim || [])], wave: [...(out.wave || [])] };
  });
  h.assert(kf.shim.length && kf.shim.every((p) => p === 'transform' || p === 'opacity'), 'le-ai-shimmer.css animates only transform and opacity: ' + kf.shim.join(', '));
  h.assert(kf.wave.length && kf.wave.every((p) => p === 'transform' || p === 'opacity'), 'le-orb.css animates only transform and opacity: ' + kf.wave.join(', '));
  const src = fs.readFileSync(path.join(ROOT, 'assets/js/le-ai-shimmer.js'), 'utf8') + fs.readFileSync(path.join(ROOT, 'assets/css/le-ai-shimmer.css'), 'utf8');
  h.assert(!/getContext\(|createElement\('canvas'\)|mix-blend-mode|backdrop-filter|filter: blur/.test(src), 'the dotted overlay has no canvas, blend mode or backdrop filter');
  for (const kind of ['shim', 'wave']) {
    await page.evaluate(() => { window.__raf = 0; const r = window.requestAnimationFrame; window.requestAnimationFrame = function (f) { window.__raf++; return r.call(window, f); }; });
    await attach(page, kind, { text: 'Removing background' });
    await page.waitForTimeout(900);
    const st = await page.evaluate(() => {
      const t = document.getElementById('shimx'), host = t.querySelector('.le-shim, .le-wave.is-own'), hr = host.getBoundingClientRect();
      const moving = [...host.querySelectorAll('*')].concat([host]).filter((e) => e.getAnimations().some((a) => a.playState === 'running' && a.effect && a.effect.getKeyframes().some((k) => k.transform)));
      /* a moving layer's own box (untransformed), against the overlay's */
      const big = moving.filter((e) => e.offsetWidth > hr.width + 200 || e.offsetHeight > hr.height + 1).map((e) => e.className + ' ' + e.offsetWidth + 'x' + e.offsetHeight);
      const blend = [...host.querySelectorAll('*')].concat([host, t.querySelector('.le-wave-pill, .le-shim-pill')]).filter(Boolean).filter((e) => { const c = getComputedStyle(e); return c.mixBlendMode !== 'normal' || (c.backdropFilter && c.backdropFilter !== 'none') || (c.webkitBackdropFilter && c.webkitBackdropFilter !== 'none'); }).length;
      return { canvas: !!t.querySelector('canvas'), moving: moving.length, big, blend, raf: window.__raf };
    });
    h.assert(!st.canvas && st.moving >= 2 && !st.big.length && !st.blend, kind + ': layers that move, none larger than the overlay, no canvas or blending: ' + JSON.stringify(st));
    /* the dotted overlay asks for no frames at all; the wave only measures where it lies (after a touch, a scroll or a
       transition, for half a second), and its motion does not wait for that (the next case blocks the page) */
    if (kind === 'shim') h.assert(st.raf <= 2, kind + ': no frame loop on the page (' + st.raf + ' frame callbacks in 900 ms)');
    await page.evaluate(() => window.__h.stop());
    await page.waitForTimeout(500);
    h.assert.equal(await page.evaluate(() => document.querySelectorAll('#shimx > *').length), 0, kind + ': stop() leaves nothing behind');
  }
  h.assert.noErrors(page);
};

cases['both overlays keep moving while the page\'s thread is blocked, and one asked for just before a long task still appears on time'] = async ({ browser, base, h }) => {
  for (const kind of ['shim', 'wave']) {
    const page = await page0(browser, base, h);
    if (kind === 'shim') await loadShim(page); else await loadWave(page);
    const cast = await screencast(page);
    await page.waitForTimeout(300);
    const t0 = Date.now();
    /* asked for with the usual 120 ms delay; 50 ms later the page's thread is held for 1.8 s, as a model starting holds it */
    await page.evaluate((k) => {
      const t = document.getElementById('shimx'), o = { text: 'Removing background', delay: 120 };
      window.__h = k === 'shim' ? LE.aiShimmer.attach(t, o) : LE.wave(t, o);
      setTimeout(() => { const s = performance.now(); while (performance.now() - s < 1800) { /* held */ } }, 50);
    }, kind);
    await page.waitForTimeout(2300);
    await cast.stop();
    const busy = cast.frames.filter((f) => f.t > t0 + 400 && f.t < t0 + 1750);
    const during = await changes(browser, busy, TOP);
    const first = (await changes(browser, cast.frames.filter((f) => f.t >= t0 - 50), TOP))[0];
    const gaps = during.slice(1).map((t, i) => t - during[i]).sort((a, b) => a - b);
    const st = { framesWhileBlocked: busy.length, overlayChanges: during.length, p50: gaps[Math.floor(gaps.length / 2)], max: gaps[gaps.length - 1], shownAfter: first ? first - t0 : null };
    h.assert(st.overlayChanges >= 20, kind + ': it moves on screen while the page is blocked (1.35 s window): ' + JSON.stringify(st));
    h.assert(st.shownAfter != null && st.shownAfter < 1000, kind + ': it appears before the long task ends: ' + JSON.stringify(st));
    await page.evaluate(() => window.__h.stop());
    await page.context().close();
  }
};

cases['the pill keeps its size as the share counts up, changes its words at most five times a second, and the overlay holds still under reduced motion'] = async ({ browser, base, h }) => {
  const page = await page0(browser, base, h);
  await loadShim(page); await loadWave(page);
  for (const kind of ['shim', 'wave']) {
    await attach(page, kind, { text: 'Removing background' });
    const r = await page.evaluate(async () => {
      const pill = document.querySelector('#shimx .le-shim-pill, #shimx .le-wave-pill');
      const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
      const width = async (f) => { window.__h.setProgress(f); await wait(260); return Math.round(pill.getBoundingClientRect().width * 10) / 10; };
      const w = [await width(0.04), await width(0.42), await width(0.87)];
      /* a download reports hundreds of times a second: the words follow, but not every time */
      let changed = 0;
      const mo = new MutationObserver((l) => { changed += l.length ? 1 : 0; });
      mo.observe(pill, { subtree: true, childList: true, characterData: true });
      for (let i = 0; i <= 100; i++) { window.__h.setProgress(i / 200); await wait(4); }
      await wait(300);
      mo.disconnect();
      return { w, changed, text: pill.textContent, nums: getComputedStyle(pill).fontVariantNumeric };
    });
    /* one digit or two: the wave pads a single digit with a figure space (a digit's width in most fonts, within a fraction of a pixel) */
    h.assert(Math.abs(r.w[0] - r.w[1]) < 1 && r.w[1] === r.w[2], kind + ': the pill keeps its width from 4% to 87%: ' + JSON.stringify(r));
    h.assert(r.changed <= 6, kind + ': the words changed ' + r.changed + ' times for 101 reports in about half a second');
    h.assert(/Removing background… 50%$/.test(r.text) && /tabular-nums/.test(r.nums), kind + ': the last report is shown, in tabular figures: ' + JSON.stringify(r));
    await page.evaluate(() => window.__h.stop());
    await page.waitForTimeout(400);
  }
  await page.context().close();
  const rm = await page0(browser, base, h, { reducedMotion: 'reduce' });
  await loadShim(rm); await loadWave(rm);
  for (const kind of ['shim', 'wave']) {
    await attach(rm, kind, { text: 'Removing background' });
    await rm.waitForTimeout(400);
    const st = await rm.evaluate(() => {
      const host = document.querySelector('#shimx .le-shim, #shimx .le-wave.is-own');
      const moving = [...host.querySelectorAll('*')].filter((e) => getComputedStyle(e).display !== 'none' && e.getAnimations().some((a) => a.playState === 'running' && a.effect.getKeyframes().some((k) => k.transform)));
      return { moving: moving.length, shown: +getComputedStyle(host).opacity > 0.3 };
    });
    h.assert(st.moving === 0 && st.shown, kind + ': reduced motion: nothing travels, the overlay is there: ' + JSON.stringify(st));
    await rm.evaluate(() => window.__h.stop());
    await rm.waitForTimeout(400);
  }
  h.assert.noErrors(rm);
};

cases['the background remover hands the working picture to its worker without a copy, and the mask is the same pixel for pixel'] = async ({ browser, base, h }) => {
  if (!fs.existsSync(path.join(ROOT, 'assets/models/u2netp.onnx'))) { console.log('    skip: model files not on disk (assets/models/u2netp.onnx)'); return; }
  const page = await h.open(browser, base, '/studio/', 'desktop');
  await page.route(/huggingface\.co|hf\.co|agents\.justedit\.io/, (r) => r.abort());
  await page.waitForFunction(() => window.LE && LE.lazy, null, { timeout: 20000 });
  const r = await page.evaluate(async () => {
    await LE.lazy('/assets/js/le-bgremove.js');
    const bg = LE.bgRemove;
    const im = await createImageBitmap(await (await fetch('/assets/photos/collage/people-07.jpg')).blob());
    /* larger than the working size, so the page scales it before the worker sees it (the step that changed) */
    const c = document.createElement('canvas'); c.width = 3200; c.height = 2400; c.getContext('2d').drawImage(im, 0, 0, 3200, 2400);
    const alpha = async () => {
      const res = await bg.cutout(c, { model: 'u2netp', keepLoaded: true });
      const d = res.mask.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, res.width, res.height).data;
      const a = new Uint8Array(d.length / 4); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3];
      return { a, w: res.width, h: res.height };
    };
    window.LE_BGREMOVE_COPY = true; const before = await alpha();
    window.LE_BGREMOVE_COPY = false; const after = await alpha();
    let diff = 0; for (let i = 0; i < before.a.length; i++) if (before.a[i] !== after.a[i]) diff++;
    bg.unload();
    return { size: [before.w, before.h, after.w, after.h], diff, offscreen: typeof OffscreenCanvas === 'function', scaled: before.w < 3200 };
  });
  h.assert(r.scaled && r.size[0] === r.size[2] && r.size[1] === r.size[3], 'same working size, and the photo was scaled on the page: ' + JSON.stringify(r));
  h.assert.equal(r.diff, 0, 'mask pixels that differ between the copied and the handed-over picture');
  h.assert.noErrors(page, [/ERR_FAILED/, /status of 404/]);
};

module.exports = cases;
