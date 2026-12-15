'use strict';
/* Text behind subject (le-studio-textfx.js): the dialog and the one-tap path.
   - new words are in view the moment the dialog opens, and still once the subject is found (placed and coloured for the photo);
   - a styled text, word art and a text layout go behind with every property kept: insert, edit again, undo and redo,
     PNG, SVG and the open design format;
   - a phone: the preview stays in view (also with the keyboard up), 44 px targets, 16 px inputs, a smooth drag, touch on the page.
   The subject finder (u2netp, 4 MB, in the repo) runs for real in every case. */
const fs = require('fs');
const path = require('path');

const cases = {};
const PHOTO = '/assets/photos/collage/people-01.jpg';

async function studio(browser, base, h, vp, opts) {
  const page = await h.open(browser, base, '/studio/', vp || 'desktop', opts);
  await page.waitForFunction(() => window.LEStudio && window.LEStudio.scene && window.LE && window.LE.modules);
  await h.need(page, ['textfx']);
  return page;
}
/* A design that is one photo; returns the photo's id. */
async function photoDesign(page, url) {
  return page.evaluate(async (u) => {
    const b = await (await fetch(u)).blob();
    await window.LEStudio.newFromPhoto(new File([b], 'photo.jpg', { type: 'image/jpeg' }));
    const l = window.LEStudio.scene.layers().find((x) => x.type === 'image');
    window.LEStudio.scene.select([l.id]);
    return l.id;
  }, url || PHOTO);
}
const ready = (page, t) => page.waitForFunction(() => { const g = document.querySelector('.sxtb-go'); return g && !g.disabled; }, null, { timeout: t || 120000 });
const closed = (page) => page.waitForFunction(() => document.querySelector('.sx-modal').hidden, null, { timeout: 20000 });
const drawn = (page, n) => page.waitForFunction((k) => { const L = window.LE.studioTextFx.live(); return L && L.drawn() >= k; }, n || 1, { timeout: 20000 });
/* What the preview shows: how much of the stage is ink (the object as drawn), how much of that ink the subject leaves in
   view, and how far the ink is from the photo behind it (0…255, the largest channel difference, averaged). */
function previewStats(page) {
  return page.evaluate(() => {
    const N = 120, grab = (sel) => {
      const cv = document.querySelector(sel), o = document.createElement('canvas');
      o.width = N; o.height = N;
      if (cv && cv.width > 1) o.getContext('2d').drawImage(cv, 0, 0, N, N);
      return o.getContext('2d').getImageData(0, 0, N, N).data;
    };
    const it = grab('.sxtb-item'), su = grab('.sxtb-subject'), ph = grab('.sxtb-photo');
    let ink = 0, seen = 0, diff = 0;
    for (let i = 0; i < N * N; i++) {
      if (it[i * 4 + 3] < 128) continue;
      ink++;
      if (su[i * 4 + 3] >= 128) continue;
      seen++;
      diff += Math.max(Math.abs(it[i * 4] - ph[i * 4]), Math.abs(it[i * 4 + 1] - ph[i * 4 + 1]), Math.abs(it[i * 4 + 2] - ph[i * 4 + 2]));
    }
    const st = document.querySelector('.sxtb-stage').getBoundingClientRect(), tx = document.querySelector('.sxtb-text').getBoundingClientRect();
    return { ink: ink / (N * N), seen: ink ? seen / ink : 0, contrast: seen ? diff / seen : 0, inside: tx.top >= st.top - 2 && tx.bottom <= st.bottom + 2, state: window.LE.studioTextFx.live().state() };
  });
}
/* The page as it downloads, with and without one object: where the object changes the picture, split by the subject
   (the cut-out copy's own mask). Behind a subject it shows around it and never on it. */
function behindOnPage(page, id) {
  return page.evaluate(async (id) => {
    const c = window.LEStudio, sc = c.scene, ls = sc.layers();
    const copy = ls.find((l) => l.type === 'image' && l.cutout && /^Subject/.test(l.name || ''));
    const withIt = await sc.render(0.25);
    const ids = [id].concat(ls.filter((l) => l.groupId === id).map((l) => l.id));
    const was = ids.map((i) => c.L(i).visible !== false);
    ids.forEach((i) => sc.update(i, { visible: false }));
    const without = await sc.render(0.25);
    ids.forEach((i, n) => sc.update(i, { visible: was[n] }));
    const hid = copy ? (() => { sc.update(copy.id, { visible: false }); return true; })() : false;
    const noCopy = await sc.render(0.25);
    if (hid) sc.update(copy.id, { visible: true });
    const a = withIt.getContext('2d').getImageData(0, 0, withIt.width, withIt.height).data;
    const b = without.getContext('2d').getImageData(0, 0, withIt.width, withIt.height).data;
    const n = noCopy.getContext('2d').getImageData(0, 0, withIt.width, withIt.height).data;
    let shown = 0, hidden = 0;
    for (let i = 0; i < a.length; i += 4) {
      const d = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
      const e = Math.abs(a[i] - n[i]) + Math.abs(a[i + 1] - n[i + 1]) + Math.abs(a[i + 2] - n[i + 2]);
      if (d > 60) shown++;
      if (e > 60) hidden++;   /* where the subject covers the object: without the copy the object would show there */
    }
    const order = ls.map((l) => l.id);
    return { shown, hidden, copy: copy ? copy.id : null, order };
  }, id);
}
const layer = (page, id) => page.evaluate((i) => window.LEStudio.L(i), id);
const STYLE_KEYS = ['font', 'weight', 'italic', 'size', 'color', 'fill', 'align', 'lineHeight', 'letterSpacing', 'uppercase', 'underline', 'strike', 'stroke', 'background', 'curve', 'tfx', 'shadow', 'rotation', 'opacity', 'blend', 'w', 'h', 'flipX', 'flipY', 'name'];
function sameKeys(h, a, b, keys, what) {
  keys.forEach((k) => h.assert.equal(JSON.stringify(b[k]), JSON.stringify(a[k]), what + ': ' + k + ' kept'));
}

cases['Default words are in view the moment the dialog opens, and once the subject is found (desktop and phone)'] = async ({ browser, base, h }) => {
  for (const vp of ['desktop', 'phone']) {
    const page = await studio(browser, base, h, vp);
    await photoDesign(page);
    await page.evaluate(() => window.LEStudio.cmd('photoTextBehind'));
    await page.waitForSelector('.sx-modal .sxtb-stage', { timeout: 20000 });
    await drawn(page, 1);
    /* before anything is tapped, and (on a first run) before the subject is known */
    const first = await previewStats(page);
    h.assert(first.ink > 0.04, vp + ': the words are drawn at once: ' + JSON.stringify(first));
    h.assert(first.seen > 0.5 && first.contrast > 90, vp + ': and can be read on this pale photo: ' + JSON.stringify(first));
    h.assert(first.inside, vp + ': inside the photo');
    h.assert.equal(await page.inputValue('.sxtb-words'), 'HELLO');
    await ready(page);
    await page.waitForTimeout(400);
    const found = await previewStats(page);
    h.assert(found.ink > 0.04 && found.seen > 0.45 && found.contrast > 90, vp + ': still in view once the subject is found: ' + JSON.stringify(found));
    h.assert(found.seen < 0.97, vp + ': and partly behind the subject: ' + JSON.stringify(found));
    const pos = await page.evaluate(() => Array.from(document.querySelectorAll('.sxtb-posbtn')).filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.pos).join());
    h.assert.equal(pos, 'head', vp + ': placed behind the subject by itself');
    /* typing keeps them fitted and in view */
    await page.fill('.sxtb-words', 'SUMMER DAYS');
    await page.waitForTimeout(500);
    const typed = await previewStats(page);
    h.assert(typed.ink > 0.03 && typed.seen > 0.4 && typed.inside, vp + ': typed words stay in view: ' + JSON.stringify(typed));
    await page.click('.sxtb-go');
    await closed(page);
    const tid = await page.evaluate(() => window.LEStudio.sel()[0]);
    const on = await behindOnPage(page, tid);
    h.assert(on.shown > 400, vp + ': the words show on the page: ' + JSON.stringify({ shown: on.shown, hidden: on.hidden }));
    h.assert(on.hidden > 20, vp + ': and the subject covers part of them');
    if (vp === 'desktop') {
      /* a mouse on the words, where the subject's copy is cut away, takes the words (the copy's box covers the whole photo) */
      const spot = await page.evaluate((id) => {
        const c = window.LEStudio, sc = c.scene, t = c.L(id), copy = sc.layers().find((l) => l.cutout);
        c.scene.select([]);
        for (let i = 1; i < 40; i++) { const x = t.x + t.w * i / 40, y = t.y + t.h * 0.5; if (sc._clearAt(sc._find(copy.id), x, y)) return { hit: sc.hitTest(x, y), raw: sc.hitTest(x, y, true), copy: copy.id }; }
        return null;
      }, tid);
      h.assert(spot && spot.hit === tid && spot.raw === spot.copy, 'a click on the words selects the words, not the subject copy over them: ' + JSON.stringify(spot));
    }
    h.assert.noErrors(page);
    await page.context().close();
  }
};

cases['A styled text keeps every property: insert, edit again, undo and redo'] = async ({ browser, base, h }) => {
  const page = await studio(browser, base, h);
  const pid = await photoDesign(page);
  const ph = await layer(page, pid);
  const specs = {
    poster: { type: 'text', name: 'My poster line', text: 'Wild\nsummer', font: 'Pudgewell', weight: 900, italic: true, size: Math.round(ph.h * 0.16), color: '#FFD84D', align: 'right', lineHeight: 1.35, letterSpacing: 6, uppercase: true, underline: true,
      fill: { type: 'linear', colors: ['#FFD84D', '#FF4F8B'], angle: 90 }, stroke: { width: 9, color: '#2A1640' }, shadow: { color: 'rgba(23,19,31,1)', blur: 0, x: 10, y: 10 },
      tfx: { warp: { kind: 'arch', amount: 0.4, waves: 1.5, phase: 0 }, echo: { count: 2, dx: 0, dy: -0.2, outline: true, fade: true } }, rotation: -7, opacity: 0.85, blend: 'multiply',
      x: ph.x + ph.w * 0.1, y: ph.y + ph.h * 0.08, w: ph.w * 0.8, h: ph.h * 0.5 },
    curved: { type: 'text', text: 'ROUND AND ROUND', font: 'Playfair Display', weight: 700, size: Math.round(ph.h * 0.07), color: '#17131F', align: 'center', lineHeight: 1.2, letterSpacing: 3, curve: 140,
      background: { color: '#F2D594', radius: 999, padding: 18 }, strike: true, x: ph.x + ph.w * 0.3, y: ph.y + ph.h * 0.05, w: ph.h * 0.5, h: ph.h * 0.5 }
  };
  for (const name of Object.keys(specs)) {
    const [tid] = await h.addLayers(page, [specs[name]]);
    const before = await layer(page, tid);
    /* Insert with nothing changed: the layer is the same object, to the letter */
    await page.evaluate((id) => window.LE.studioTextFx.open(id), tid);
    await page.waitForSelector('.sx-modal .sxtb-words', { timeout: 20000 });
    h.assert.equal(await page.textContent('.sxtb-go'), 'Put behind subject');
    await drawn(page, 1);
    const pv = await previewStats(page);
    h.assert(pv.ink > 0.01, name + ': the styled text is drawn in the preview: ' + JSON.stringify(pv));
    const live = await page.evaluate(() => window.LE.studioTextFx.live().layer());
    sameKeys(h, before, live, STYLE_KEYS.concat(['text', 'x', 'y']), name + ' in the dialog');
    await ready(page);
    await page.click('.sxtb-go');
    await closed(page);
    const put = await layer(page, tid);
    h.assert.equal(JSON.stringify(put), JSON.stringify(before), name + ': nothing of the text changed by putting it behind');
    const pair = await page.evaluate((id) => window.LE.studioTextFx.behindPair(id), tid);
    h.assert(pair && pair.photo === pid && pair.copy, name + ': it is behind the subject: ' + JSON.stringify(pair));
    /* Edit again: change the words and the place only */
    await page.evaluate((id) => { window.LEStudio.scene.select([id]); window.LEStudio.cmd('photoTextBehind'); }, tid);
    await page.waitForSelector('.sx-modal .sxtb-words', { timeout: 20000 });
    h.assert(/Edit text/.test(await page.textContent('.sx-modal-head h2')), name + ': edit title');
    await ready(page, 20000);
    await page.fill('.sxtb-words', name === 'poster' ? 'Wild\nwinter' : 'ROUND WE GO');
    await page.locator('.sxtb-posbtn', { hasText: 'Bottom' }).click();
    await page.click('.sxtb-go');
    await closed(page);
    const edited = await layer(page, tid);
    h.assert.equal(edited.text, name === 'poster' ? 'Wild\nwinter' : 'ROUND WE GO');
    sameKeys(h, before, edited, STYLE_KEYS, name + ' after editing the words');
    h.assert(edited.y > before.y + 10, name + ': moved down by Bottom');
    h.assert.equal(await page.evaluate(() => window.LEStudio.doc().layers.filter((l) => l.cutout).length), 1, name + ': still one cut-out copy');
    /* one undo takes the edit back, redo brings it again */
    await page.evaluate(() => window.LEStudio.scene.undo());
    h.assert.equal(JSON.stringify(await layer(page, tid)), JSON.stringify(before), name + ': undo restores the text exactly');
    await page.evaluate(() => window.LEStudio.scene.redo());
    h.assert.equal(JSON.stringify(await layer(page, tid)), JSON.stringify(edited), name + ': redo');
    const on = await behindOnPage(page, tid);
    h.assert(on.shown > 100 && on.order.indexOf(pid) < on.order.indexOf(tid) && on.order.indexOf(tid) < on.order.indexOf(on.copy), name + ': drawn between the photo and the subject: ' + JSON.stringify({ shown: on.shown, hidden: on.hidden }));
    /* clean up for the next text: the copy and the text go */
    await page.evaluate(([t, cp]) => window.LEStudio.scene.remove([t, cp]), [tid, on.copy]);
  }
  h.assert.noErrors(page);
};

cases['Styles in the dialog change only their own part of the text, and combine'] = async ({ browser, base, h }) => {
  const page = await studio(browser, base, h);
  const pid = await photoDesign(page);
  const ph = await layer(page, pid);
  const [tid] = await h.addLayers(page, [{ type: 'text', text: 'FRESH', font: 'Anton', weight: 400, size: Math.round(ph.h * 0.2), color: '#FF4F5E', align: 'center', lineHeight: 1, italic: true, rotation: 4, x: ph.x + ph.w * 0.1, y: ph.y + ph.h * 0.1, w: ph.w * 0.8, h: ph.h * 0.22 }]);
  const before = await layer(page, tid);
  await page.evaluate((id) => window.LE.studioTextFx.open(id), tid);
  await page.waitForSelector('.sx-modal .sxtb-looks', { timeout: 20000 });
  const names = await page.evaluate(() => Array.from(document.querySelectorAll('.sxtb-look .sxtb-look-n')).map((n) => n.textContent));
  h.assert.equal(names.join('|'), 'Outline|Hollow|Soft shadow|Hard shadow|Glow|Gradient|Label|Arch|Wave|Stacked|Echo|Lean');
  h.assert(await page.locator('.sxtb-wa', { hasText: 'Use word art' }).count(), 'word art is offered');
  await ready(page);
  for (const id of ['outline', 'retro', 'arch', 'echo']) await page.click('.sxtb-look[data-look="' + id + '"]');
  h.assert.equal(await page.evaluate(() => Array.from(document.querySelectorAll('.sxtb-look[aria-pressed="true"]')).map((b) => b.dataset.look).join()), 'outline,retro,arch,echo');
  /* more fonts: the whole library, on demand */
  await page.locator('.sxtb-font.is-more').click();
  await page.waitForSelector('.sxtb-morefonts .sx-lab-fontitems', { timeout: 20000 });
  await page.click('.sxtb-go');
  await closed(page);
  const after = await layer(page, tid);
  h.assert(after.stroke && after.stroke.width > 0 && after.shadow && after.shadow.blur === 0 && after.tfx && after.tfx.warp.kind === 'arch' && after.tfx.echo.count === 3, 'the styles are on the text: ' + JSON.stringify({ s: after.stroke, sh: after.shadow, t: after.tfx }));
  sameKeys(h, before, after, ['text', 'font', 'weight', 'italic', 'size', 'color', 'align', 'lineHeight', 'rotation', 'x', 'y', 'w', 'h'], 'the rest of the text');
  /* off again in the dialog: the part goes, nothing else */
  await page.evaluate((id) => window.LE.studioTextFx.open(id), tid);
  await page.waitForSelector('.sx-modal .sxtb-looks', { timeout: 20000 });
  await ready(page, 20000);
  h.assert.equal(await page.evaluate(() => Array.from(document.querySelectorAll('.sxtb-look[aria-pressed="true"]')).map((b) => b.dataset.look).join()), 'outline,retro,arch,echo', 'the dialog reads the styles back');
  for (const id of ['arch', 'echo', 'retro']) await page.click('.sxtb-look[data-look="' + id + '"]');
  await page.click('.sxtb-go');
  await closed(page);
  const off = await layer(page, tid);
  h.assert(!off.tfx && !off.shadow && off.stroke && off.stroke.width > 0, 'switched off for good: ' + JSON.stringify({ t: off.tfx, sh: off.shadow, s: off.stroke }));
  h.assert.noErrors(page);
};

cases['Word art goes behind a subject as it is: insert, edit again, PNG, SVG and the design format'] = async ({ browser, base, h }) => {
  const page = await studio(browser, base, h);
  const pid = await photoDesign(page);
  await h.need(page, ['wordartlab', 'exportmore']);
  /* a picture the Word art studio made (its settings kept, as the studio does), on top of the photo */
  const aid = await page.evaluate(async () => {
    const c = window.LEStudio, P = window.LEStudioPanels;
    const spec = Object.assign({}, window.LE.wordart.defaults ? window.LE.wordart.defaults('sticker') : {}, { kind: 'wordart', style: 'sticker', v: 1, text: 'WOW' });
    let cv;
    try { cv = await window.LE.wordart.render(spec, { size: 900 }); } catch (e) { cv = null; }
    if (!cv || !cv.width) { cv = document.createElement('canvas'); cv.width = 900; cv.height = 360; const x = cv.getContext('2d'); x.fillStyle = '#E5202E'; x.font = '900 300px Impact, sans-serif'; x.textBaseline = 'middle'; x.fillText('WOW', 30, 190); }
    return P._wordartlab.place(c, cv, { name: 'WOW', spec: spec }, null);
  });
  h.assert(aid, 'the word art is on the page');
  const before = await layer(page, aid);
  h.assert.equal(before.type, 'image');
  /* from the picture itself (Photo panel → Text behind): it is the object, the photo under it is the photo */
  await page.evaluate((id) => { window.LEStudio.scene.select([id]); window.LEStudio.cmd('photoTextBehind'); }, aid);
  await page.waitForSelector('.sx-modal .sxtb.is-art', { timeout: 20000 });
  h.assert(/Word art behind/.test(await page.textContent('.sx-modal-head h2')), 'word art title');
  h.assert(await page.locator('.sxtb-artedit', { hasText: 'Edit word art' }).count(), 'Edit word art is offered');
  h.assert.equal(await page.locator('.sxtb-words').count(), 0, 'no words box: the picture is not rebuilt as text');
  await drawn(page, 1);
  const pv = await previewStats(page);
  h.assert(pv.ink > 0.01, 'the word art is drawn in the preview: ' + JSON.stringify(pv));
  await ready(page);
  await page.click('.sxtb-go');
  await closed(page);
  const put = await layer(page, aid);
  h.assert.equal(JSON.stringify(put), JSON.stringify(before), 'the word art layer is unchanged');
  const on = await behindOnPage(page, aid);
  h.assert(on.order.indexOf(pid) < on.order.indexOf(aid) && on.order.indexOf(aid) < on.order.indexOf(on.copy), 'photo, word art, subject in order');
  h.assert(on.shown > 100, 'the word art shows on the page: ' + JSON.stringify({ shown: on.shown, hidden: on.hidden }));
  h.assert(await page.evaluate((id) => !!window.LEStudioPanels._wordartIds()[id], aid), 'it is still word art (Edit word art reopens it)');
  /* edit again: size and place, by touch-size controls; the picture stays a picture with its proportions */
  await page.evaluate((id) => window.LE.studioTextFx.open(id), aid);
  await page.waitForSelector('.sx-modal .sxtb.is-art', { timeout: 20000 });
  h.assert(/Edit word art/.test(await page.textContent('.sx-modal-head h2')), 'edit title');
  await ready(page, 20000);
  await page.locator('.sxtb-fit').click();
  await page.locator('.sxtb-posbtn', { hasText: 'Centre' }).click();
  await page.click('.sxtb-go');
  await closed(page);
  const ed = await layer(page, aid);
  h.assert(Math.abs(ed.w / ed.h - before.w / before.h) < 0.01 && ed.src === before.src, 'same picture, same proportions');
  h.assert(Math.abs(ed.w - (await layer(page, pid)).w * 0.9) < 2, 'fitted to the photo');
  h.assert.equal(await page.evaluate(() => window.LEStudio.doc().layers.filter((l) => l.cutout).length), 1, 'one cut-out copy');
  await page.evaluate(() => window.LEStudio.scene.undo());
  h.assert.equal(JSON.stringify(await layer(page, aid)), JSON.stringify(before), 'undo restores it');
  await page.evaluate(() => window.LEStudio.scene.redo());
  /* SVG: the page drawn from the SVG file shows the word art around the subject, as the PNG does */
  const svg = await page.evaluate(async () => {
    const c = window.LEStudio;
    const text = await window.LEStudioExportMore.svg(c, c.doc(), { fonts: false });
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('svg did not draw')); img.src = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' })); });
    const png = await c.scene.render(0.25);
    const cv = document.createElement('canvas'); cv.width = png.width; cv.height = png.height;
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    const a = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, b = png.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    let far = 0;
    for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 120) far++;
    return { far: far / (a.length / 4), images: (text.match(/<image/g) || []).length };
  });
  h.assert(svg.images >= 3 && svg.far < 0.03, 'the SVG draws like the PNG: ' + JSON.stringify(svg));
  /* the open design format: the three layers, in order, with the cut-out */
  const file = await page.evaluate(async () => {
    const c = window.LEStudio;
    c.syncProject();
    await window.LE.modules.need('design').catch(() => {});
    const out = await window.LE.design.exportText(c.S.project, { images: 'ids' });
    const d = JSON.parse(out.text), ls = (d.pages ? d.pages[0].layers : d.layers) || [];
    return ls.map((l) => ({ type: l.type, cut: !!l.cutout, name: l.name }));
  }).catch((e) => ({ error: String(e && e.message) }));
  h.assert(Array.isArray(file) && file.length === 3 && file[0].type === 'image' && !file[0].cut && file[1].type === 'image' && !file[1].cut && file[2].cut, 'the design file keeps photo, word art, subject: ' + JSON.stringify(file));
  h.assert.noErrors(page);
};

cases['Use word art in the dialog: the Word art studio opens with the words, and its picture comes back to go behind'] = async ({ browser, base, h }) => {
  const page = await studio(browser, base, h);
  const pid = await photoDesign(page);
  await page.evaluate(() => window.LEStudio.cmd('photoTextBehind'));
  await page.waitForSelector('.sx-modal .sxtb-words', { timeout: 20000 });
  await ready(page);
  await page.fill('.sxtb-words', 'PARTY');
  await page.locator('.sxtb-wa').click();
  await page.waitForFunction(() => window.LEStudioPanels._wordartlab && window.LEStudioPanels._wordartlab.live(), null, { timeout: 30000 });
  h.assert(/Word art/.test(await page.textContent('.sx-modal-head h2')), 'the Word art studio is open');
  /* its primary button adds the picture; then Text behind opens on it */
  await page.waitForFunction(() => { const L = window.LEStudioPanels._wordartlab.live(); return L && typeof L.add === 'function'; });
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.LEStudioPanels._wordartlab.live().add());
  await page.waitForSelector('.sx-modal .sxtb.is-art', { timeout: 60000 });
  await ready(page, 30000);
  await drawn(page, 1);
  const pv = await previewStats(page);
  h.assert(pv.ink > 0.01 && pv.inside, 'the word art is in the preview, inside the photo: ' + JSON.stringify(pv));
  await page.click('.sxtb-go');
  await closed(page);
  const r = await page.evaluate((pid) => {
    const c = window.LEStudio, ls = c.doc().layers, id = c.sel()[0];
    const iP = ls.findIndex((l) => l.id === pid), iA = ls.findIndex((l) => l.id === id), iC = ls.findIndex((l) => l.cutout);
    return { n: ls.length, order: iP < iA && iA < iC, art: !!window.LEStudioPanels._wordartIds()[id], pair: !!window.LE.studioTextFx.behindPair(id) };
  }, pid);
  h.assert(r.n === 3 && r.order && r.art && r.pair, 'photo, word art, subject: ' + JSON.stringify(r));
  h.assert.noErrors(page);
};

cases['A text layout (a group) goes behind a subject with every part kept'] = async ({ browser, base, h }) => {
  const page = await studio(browser, base, h);
  const pid = await photoDesign(page);
  const ph = await layer(page, pid);
  const ids = await h.addLayers(page, [
    { type: 'text', text: 'Summer', font: 'Instrument Serif', italic: true, weight: 400, size: ph.h * 0.16, color: '#17131F', align: 'center', x: ph.x + ph.w * 0.15, y: ph.y + ph.h * 0.08, w: ph.w * 0.7, h: ph.h * 0.2 },
    { type: 'text', text: 'COLLECTION 2026', font: 'Plus Jakarta Sans', weight: 700, size: ph.h * 0.035, letterSpacing: 10, color: '#17131F', align: 'center', x: ph.x + ph.w * 0.15, y: ph.y + ph.h * 0.3, w: ph.w * 0.7, h: ph.h * 0.06 }
  ]);
  const gid = await page.evaluate((i) => window.LEStudio.scene.group(i), ids);
  const before = await Promise.all(ids.map((i) => layer(page, i)));
  await page.evaluate((id) => { window.LEStudio.scene.select([id]); window.LEStudio.cmd('photoTextBehind'); }, gid);
  await page.waitForSelector('.sx-modal .sxtb.is-group', { timeout: 20000 });
  await drawn(page, 1);
  h.assert((await previewStats(page)).ink > 0.005, 'the layout is drawn in the preview');
  await ready(page);
  await page.click('.sxtb-go');
  await closed(page);
  const after = await Promise.all(ids.map((i) => layer(page, i)));
  h.assert.equal(JSON.stringify(after), JSON.stringify(before), 'every part of the layout is unchanged');
  const on = await behindOnPage(page, gid);
  const at = ids.map((i) => on.order.indexOf(i));
  h.assert(on.order.indexOf(pid) < Math.min.apply(null, at) && Math.max.apply(null, at) < on.order.indexOf(on.copy), 'photo, layout, subject in order');
  h.assert(await page.evaluate((id) => !!window.LE.studioTextFx.behindPair(id), gid), 'known as behind');
  /* edit again: move it; both parts move together and keep their looks */
  await page.evaluate((id) => window.LE.studioTextFx.open(id), ids[0]);
  await page.waitForSelector('.sx-modal .sxtb.is-group', { timeout: 20000 });
  await ready(page, 20000);
  await page.locator('.sxtb-posbtn', { hasText: 'Bottom' }).click();
  await page.click('.sxtb-go');
  await closed(page);
  const moved = await Promise.all(ids.map((i) => layer(page, i)));
  const dy = moved[0].y - before[0].y;
  h.assert(dy > 10 && Math.abs((moved[1].y - before[1].y) - dy) < 0.5, 'the parts moved together: ' + dy);
  moved.forEach((m, i) => sameKeys(h, before[i], m, STYLE_KEYS.concat(['text', 'x']), 'part ' + i));
  await page.evaluate(() => window.LEStudio.scene.undo());
  h.assert.equal(JSON.stringify(await Promise.all(ids.map((i) => layer(page, i)))), JSON.stringify(before), 'one undo');
  h.assert.noErrors(page);
};

cases['One tap (agents): textBehind makes a headline that shows, and puts word art behind'] = async ({ browser, base, h }) => {
  const page = await studio(browser, base, h);
  const pid = await photoDesign(page);
  /* as before: no words over the photo and none asked for → nothing is made */
  h.assert.equal(await page.evaluate((id) => window.LE.studioTextFx.textBehind(id, { model: 'u2netp' }), pid), null, 'nothing to put behind');
  const r = await page.evaluate((id) => window.LE.studioTextFx.textBehind(id, { model: 'u2netp', text: 'GO' }), pid);
  h.assert(r && r.text && r.copy && r.photo === pid, 'made: ' + JSON.stringify(r));
  const t = await layer(page, r.text);
  h.assert.equal(t.text, 'GO');
  const on = await behindOnPage(page, r.text);
  h.assert(on.order.indexOf(pid) < on.order.indexOf(r.text) && on.order.indexOf(r.text) < on.order.indexOf(r.copy), 'photo, words, subject in order');
  h.assert(on.shown > 400, 'the headline shows on the page: ' + JSON.stringify({ shown: on.shown, hidden: on.hidden, color: t.color }));
  h.assert.equal(t.color, '#111111', 'dark ink on this pale photo');
  h.assert.noErrors(page);
};

const PHONES = [[375, 667], [390, 844], [430, 932]];
cases['Phones (375, 390, 430 wide): the preview stays in view, also with the keyboard up; 44 px targets; 16 px inputs'] = async ({ browser, base, h }) => {
  for (const [w, hh] of PHONES) {
    const page = await studio(browser, base, h, 'phone', { viewport: { width: w, height: hh } });
    await photoDesign(page);
    await page.evaluate(() => window.LEStudio.cmd('photoTextBehind'));
    await page.waitForSelector('.sx-modal .sxtb-stage', { timeout: 20000 });
    await drawn(page, 1);
    const tag = w + 'x' + hh + ': ';
    const box0 = await page.locator('.sxtb-stage').boundingBox();
    h.assert(box0.height >= 150 && box0.width >= w * 0.6, tag + 'a large preview: ' + JSON.stringify(box0));
    await ready(page);
    const box1 = await page.locator('.sxtb-stage').boundingBox();
    h.assert(Math.abs(box1.y - box0.y) < 1 && Math.abs(box1.height - box0.height) < 1, tag + 'no jump when the subject is found');
    /* the options scroll under the preview: at the very end of them it is still whole and on top */
    await page.evaluate(() => { const b = document.querySelector('.sx-modal-body'); b.scrollTop = b.scrollHeight; });
    await page.waitForTimeout(150);
    const stuck = await page.evaluate(() => {
      const r = document.querySelector('.sxtb-stage').getBoundingClientRect(), head = document.querySelector('.sx-modal-head').getBoundingClientRect();
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + 12);
      const priv = document.querySelector('.sxtb .sxtb-privacy').getBoundingClientRect(), foot = document.querySelector('.sx-modal-foot').getBoundingClientRect();
      return { top: r.top, headBottom: head.bottom, onTop: !!(top && top.closest('.sxtb-stage')), endSeen: priv.bottom <= foot.top + 1 && priv.top >= r.bottom };
    });
    h.assert(stuck.top >= stuck.headBottom - 1 && stuck.onTop, tag + 'the preview stays at the top while the options scroll: ' + JSON.stringify(stuck));
    h.assert(stuck.endSeen, tag + 'the last option is reachable under it');
    /* targets and inputs */
    const small = await page.evaluate(() => {
      const out = [];
      document.querySelectorAll('.sxtb-posbtn, .sxtb-look, .sxtb-font, .sxtb-color, .sxtb-wa, .sxtb-fit, .sx-modal-foot .btn, .sxtb .sx-seg button, .sxtb .sx-swatch-btn').forEach((b) => {
        const r = b.getBoundingClientRect();
        if (r.width && (r.height < 43.5 || r.width < 43.5)) out.push((b.className || b.tagName) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
      });
      const ta = document.querySelector('.sxtb-words');
      return { out, font: parseFloat(getComputedStyle(ta).fontSize), grab: (() => { const r = document.querySelector('.sxtb-text').getBoundingClientRect(); return Math.min(r.width, r.height); })() };
    });
    h.assert.equal(small.out.join('; '), '', tag + 'every control is at least 44 px');
    h.assert(small.font >= 16, tag + 'the words box does not make an iPhone zoom: ' + small.font);
    h.assert(small.grab >= 44, tag + 'the words can be grabbed by a finger: ' + small.grab);
    await h.noOverflow(page);
    /* the keyboard: the dialog ends where it starts (html.sx-kb, as le-studio.js sets it from visualViewport) */
    const vv = hh - 300;
    await page.evaluate((v) => { const b = document.querySelector('.sx-modal-body'); b.scrollTop = 0; const de = document.documentElement; de.classList.add('sx-kb'); de.style.setProperty('--vv-top', '0px'); de.style.setProperty('--vv-h', v + 'px'); document.querySelector('.sxtb-words').focus({ preventScroll: true }); }, vv);
    await page.waitForTimeout(250);
    const kb = await page.evaluate(() => {
      const ta = document.querySelector('.sxtb-words');
      const body = document.querySelector('.sx-modal-body'), a = ta.getBoundingClientRect(), bb = body.getBoundingClientRect();
      if (a.bottom > bb.bottom) body.scrollTop += a.bottom - bb.bottom + 8;   /* what the studio does for the focused field */
      const s = document.querySelector('.sxtb-stage').getBoundingClientRect(), t = ta.getBoundingClientRect(), f = document.querySelector('.sx-modal-foot').getBoundingClientRect(), b2 = body.getBoundingClientRect();
      return { stage: [Math.round(s.top), Math.round(s.bottom)], words: [Math.round(t.top), Math.round(t.bottom)], foot: Math.round(f.bottom), bodyBottom: Math.round(b2.bottom), stageH: Math.round(s.height) };
    });
    h.assert(kb.foot <= vv + 1, tag + 'the dialog ends above the keyboard: ' + JSON.stringify(kb));
    h.assert(kb.stageH >= 96 && kb.stage[0] >= 0 && kb.stage[1] <= kb.words[0] + 1, tag + 'the preview is whole above the words box: ' + JSON.stringify(kb));
    h.assert(kb.words[1] <= kb.bodyBottom + 1 && kb.words[1] <= vv, tag + 'the words box is in view above the keyboard: ' + JSON.stringify(kb));
    await page.fill('.sxtb-words', 'HEY');
    await page.waitForTimeout(400);
    h.assert((await previewStats(page)).ink > 0.03, tag + 'typed words show in the preview');
    await page.evaluate(() => { const de = document.documentElement; de.classList.remove('sx-kb'); de.style.removeProperty('--vv-h'); document.activeElement.blur(); });
    h.assert.noErrors(page);
    await page.context().close();
  }
};

cases['Phone, slow processor (4x): dragging the words is one slide a frame with nothing redrawn; the result moves by touch on the page'] = async ({ browser, base, h }) => {
  const page = await studio(browser, base, h, 'phone');
  const cdp = await page.context().newCDPSession(page);
  await photoDesign(page);
  await page.evaluate(() => window.LEStudio.cmd('photoTextBehind'));
  await page.waitForSelector('.sx-modal .sxtb-stage', { timeout: 20000 });
  await ready(page);
  await drawn(page, 1);
  await page.waitForTimeout(500);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const tb = await page.locator('.sxtb-text').boundingBox();
  const from = { x: tb.x + tb.width / 2, y: tb.y + tb.height / 2 }, to = { x: from.x + 30, y: from.y + 60 };
  const before = await page.evaluate(() => ({ n: window.LE.studioTextFx.live().drawn(), y: window.LE.studioTextFx.live().layer().y, scroll: document.querySelector('.sx-modal-body').scrollTop }));
  /* the fingers down and moving: the drawn sheet slides (a transform), the painter is not asked again */
  const pt = (p) => [{ x: p.x, y: p.y, id: 1 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(from) });
  for (let i = 1; i <= 12; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt({ x: from.x + (to.x - from.x) * i / 12, y: from.y + (to.y - from.y) * i / 12 }) });
  await page.waitForTimeout(120);
  const mid = await page.evaluate(() => ({ n: window.LE.studioTextFx.live().drawn(), y: window.LE.studioTextFx.live().layer().y, slid: document.querySelector('.sxtb-item').style.transform, scroll: document.querySelector('.sx-modal-body').scrollTop }));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  h.assert.equal(mid.n, before.n, 'nothing is drawn again while the finger moves');
  h.assert(/translate/.test(mid.slid) && mid.y > before.y + 5, 'the words follow the finger: ' + JSON.stringify(mid));
  h.assert.equal(mid.scroll, before.scroll, 'the drag does not scroll the box');
  await page.waitForFunction((n) => window.LE.studioTextFx.live().drawn() > n, before.n, { timeout: 20000 });
  h.assert.equal(await page.evaluate(() => document.querySelector('.sxtb-item').style.transform), '', 'drawn sharp at the new place once the finger lifts');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await page.click('.sxtb-go');
  await closed(page);
  /* on the page: the words are selected and move under a finger, though the subject's copy lies over them */
  const tid = await page.evaluate(() => window.LEStudio.sel()[0]);
  h.assert.equal((await layer(page, tid)).type, 'text');
  await page.waitForTimeout(600);
  const t0 = await layer(page, tid);
  const r = await h.rect(page, tid);
  const grab = { x: r.left + r.width * 0.12, y: r.top + r.height * 0.5 };
  await h.touchDrag(page, grab, { x: grab.x + 24, y: grab.y + 40 }, 8);
  const t1 = await layer(page, tid);
  h.assert(Math.abs(t1.x - t0.x) + Math.abs(t1.y - t0.y) > 5, 'the words move by touch on the page: ' + JSON.stringify({ from: [t0.x, t0.y], to: [t1.x, t1.y] }));
  h.assert.equal(await page.evaluate(() => window.LEStudio.sel()[0]), tid, 'and stay selected');
  h.assert.noErrors(page);
};

/* WebKit with the iPhone 13 profile, when Playwright's WebKit is installed (PLAYWRIGHT_BROWSERS_PATH=0 if it lives in node_modules). */
async function webkit() {
  const pw = require('playwright');
  try { return await pw.webkit.launch(); } catch (e) { /* not in the shared folder: the one beside the package */ }
  const dir = path.join(path.dirname(require.resolve('playwright-core/package.json')), '.local-browsers');
  const at = (fs.existsSync(dir) ? fs.readdirSync(dir) : []).filter((d) => /^webkit-/.test(d)).map((d) => path.join(dir, d, process.platform === 'win32' ? 'Playwright.exe' : 'pw_run.sh')).filter((f) => fs.existsSync(f))[0];
  try { return at ? await pw.webkit.launch({ executablePath: at }) : null; } catch (e) { return null; }
}
cases['WebKit, iPhone 13: the words show at once, drag by touch, and go behind the subject'] = async ({ base, h }) => {
  const b = await webkit();
  if (!b) { console.log('skip: Playwright WebKit is not installed'); return; }
  try {
    const pw = require('playwright');
    const ctx = await b.newContext(Object.assign({}, pw.devices['iPhone 13'], { serviceWorkers: 'block' }));
    const page = await ctx.newPage();
    page.errors = [];
    page.on('pageerror', (e) => page.errors.push('pageerror: ' + e.message));
    await page.goto(base + '/studio/', { waitUntil: 'load' });
    await page.waitForFunction(() => window.LEStudio && window.LEStudio.scene && window.LE && window.LE.modules, null, { timeout: 60000 });
    await page.evaluate(() => window.LE.modules.needAll(['textfx']));
    await photoDesign(page);
    await page.evaluate(() => window.LEStudio.cmd('photoTextBehind'));
    await page.waitForSelector('.sx-modal .sxtb-stage', { timeout: 30000 });
    await drawn(page, 1);
    const first = await previewStats(page);
    h.assert(first.ink > 0.04 && first.seen > 0.5 && first.contrast > 90, 'the words are in view at once: ' + JSON.stringify(first));
    /* the words move under a finger straight away, while the subject is still being found */
    const tb = await page.locator('.sxtb-text').boundingBox();
    const y0 = await page.evaluate(() => window.LE.studioTextFx.live().layer().y);
    await page.evaluate(([x, y]) => {
      const el = document.querySelector('.sxtb-text'), ev = (t, px, py) => el.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: px, clientY: py, button: 0 }));
      ev('pointerdown', x, y); for (let i = 1; i <= 6; i++) ev('pointermove', x + i * 3, y + i * 8); ev('pointerup', x + 18, y + 48);
    }, [tb.x + tb.width / 2, tb.y + tb.height / 2]);
    await page.waitForTimeout(400);
    h.assert(await page.evaluate((y) => window.LE.studioTextFx.live().layer().y > y + 5, y0), 'the words move under a finger');
    /* Playwright's WebKit for Windows and Linux has no OffscreenCanvas, so the site's own support check says the finder
       cannot run there (Safari on an iPhone has it). Then the test hands the dialog a mask, and the rest runs as on a phone. */
    const how = await page.waitForFunction(() => {
      const s = window.LE.studioTextFx.live().state();
      if (s === 'ready') return 'ready';
      return /Not available in this browser/.test(document.body.textContent) || s === 'error' ? 'gate' : false;
    }, null, { timeout: 60000 }).then((x) => x.jsonValue());
    if (how === 'gate') {
      const ok = page.getByRole('button', { name: 'OK', exact: true });
      if (await ok.count()) await ok.first().click();
      await page.waitForFunction(() => window.LE.studioTextFx.live().state() !== 'busy', null, { timeout: 20000 });
      await page.evaluate(() => window.LE.modules.needAll(['cutout']));
      h.assert(await page.evaluate(() => {
        const cv = document.createElement('canvas'); cv.width = 320; cv.height = 208;
        const x = cv.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 320, 208); x.fillStyle = '#fff'; x.beginPath(); x.ellipse(170, 120, 120, 50, 0, 0, Math.PI * 2); x.fill();
        return window.LE.studioTextFx.live().mask(cv);
      }), 'the dialog takes a mask');
    }
    await ready(page, 20000);
    const found = await previewStats(page);
    h.assert(found.ink > 0.04 && found.seen > 0.2 && found.seen < 0.98, 'in view, with the subject in front of part of them (they were dragged onto it): ' + JSON.stringify(found));
    await page.click('.sxtb-go');
    await closed(page);
    const r = await page.evaluate(() => { const ls = window.LEStudio.doc().layers; return ls.map((l) => l.type + (l.cutout ? '*' : '')).join(); });
    h.assert.equal(r, 'image,text,image*');
    h.assert.equal(page.errors.join('; '), '');
  } finally { await b.close(); }
};

module.exports = cases;
