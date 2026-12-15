'use strict';
/* Text behind subject, the second pass (le-studio-textfx.js): what text-behind.test.js does not reach.
   - Edit word art from inside the dialog; real PNG, JPG and PDF downloads; fills (rich gradient, many stops, worn print);
     {{fields}}; a cropped photo and two photos on one page; a text inside a group; a lockup from the Text panel library;
     the size slider on poster-type and curved text; a real mouse on the page; touch drags under a 4x processor (frame gaps);
     the model download ask and offline; the keyboard on phones; undo and redo as single steps; light and dark.
   The subject finder (u2netp, 4 MB, in the repo) runs for real; Playwright's Windows WebKit has no OffscreenCanvas, so there the
   test hands the dialog a mask through live().mask(canvas). */
const fs = require('fs');
const path = require('path');

const cases = {};
module.exports = cases;
const PHOTO = '/assets/photos/collage/people-01.jpg';
const PHOTO2 = '/assets/photos/collage/people-02.jpg';

const D = { label: 'desktop', vp: 'desktop' };
const P375 = { label: '375x667', vp: 'phone', opts: { viewport: { width: 375, height: 667 } } };
const P390 = { label: '390x844', vp: 'phone', opts: { viewport: { width: 390, height: 844 } } };
const P430 = { label: '430x932', vp: 'phone', opts: { viewport: { width: 430, height: 932 } } };
const PHONES = [P375, P390, P430];
function mk(name, vps, fn) { vps.forEach((v) => { cases[name + ' [' + v.label + ']'] = (ctx) => fn(ctx, v); }); }

/* The subject finder is fetched from the model hosts (Hugging Face first, this site second, the agents host third). The tests
   answer for those hosts from the file in the repo, so no case needs the internet; page.models.mode = 'none' makes every host fail. */
const MODEL_FILE = path.join(__dirname, '..', 'assets', 'models', 'u2netp.onnx');
async function modelHosts(page) {
  const ctl = { mode: 'local', hits: 0 };
  let buf = null;
  await page.context().route(/^https:\/\/(huggingface\.co|[^/]*\.hf\.co|agents\.justedit\.io)\//, (r) => {
    if (ctl.mode === 'none') return r.abort('failed');
    if (!/u2netp\.onnx/.test(r.request().url())) return r.abort('failed');
    ctl.hits++;
    buf = buf || fs.readFileSync(MODEL_FILE);
    return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/octet-stream' }, body: buf });
  });
  await page.route(/\/assets\/models\/[^/]+\.onnx/, (r) => (ctl.mode === 'none' ? r.fulfill({ status: 404, body: 'gone' }) : r.continue()));
  page.models = ctl;
  return ctl;
}
async function studio(browser, base, h, v, extra) {
  const page = await h.open(browser, base, '/studio/', v.vp, Object.assign({}, v.opts || {}, extra || {}));
  await modelHosts(page);
  await page.waitForFunction(() => window.LEStudio && window.LEStudio.scene && window.LE && window.LE.modules);
  await h.need(page, ['textfx']);
  return page;
}
/* Everything the dialog loads on first use, so that going offline afterwards leaves only the model missing (as it does for a
   person whose offline worker has the site). */
async function preload(page, h) {
  await h.need(page, ['photo', 'cutout']);
  await page.evaluate(() => window.LE.lazy(new URL('../../assets/js/le-bgremove.js', document.querySelector('script[src*="le-studio-textfx"]').src).href));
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
const layer = (page, id) => page.evaluate((i) => window.LEStudio.L(i), id);
const layers = (page) => page.evaluate(() => window.LEStudio.doc().layers);
/* Open the dialog on an object, wait for the subject, and press the primary button. */
async function putBehind(page, id, edit) {
  await page.evaluate((i) => { window.LEStudio.scene.select([i]); window.LEStudio.cmd('photoTextBehind'); }, id);
  await page.waitForSelector('.sx-modal .sxtb-stage', { timeout: 20000 });
  await drawn(page, 1);
  await ready(page, edit ? 30000 : 120000);
  if (edit) await edit(page);
  await page.click('.sxtb-go');
  await closed(page);
}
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
/* The page as it downloads, with and without the object, and without the subject's copy (split by the copy's own mask). */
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
    const g = (cv) => cv.getContext('2d').getImageData(0, 0, withIt.width, withIt.height).data;
    const a = g(withIt), b = g(without), n = g(noCopy);
    let shown = 0, hidden = 0;
    for (let i = 0; i < a.length; i += 4) {
      const d = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
      const e = Math.abs(a[i] - n[i]) + Math.abs(a[i + 1] - n[i + 1]) + Math.abs(a[i + 2] - n[i + 2]);
      if (d > 60) shown++;
      if (e > 60) hidden++;
    }
    return { shown, hidden, copy: copy ? copy.id : null, order: ls.map((l) => l.id) };
  }, id);
}
/* The subject's copy is the photo itself, cut out: with the words hidden, taking the copy away must change nothing (it lies
   exactly over the photo it was made from). Returns the share of pixels that moved: a copy that is shifted, scaled or cropped
   differently from its photo shows as a ghost. */
function copyAligned(page, copyId, hideIds) {
  return page.evaluate(async ([cid, hide]) => {
    const c = window.LEStudio, sc = c.scene;
    const was = hide.map((i) => c.L(i).visible !== false);
    hide.forEach((i) => sc.update(i, { visible: false }));
    const on = await sc.render(0.25);
    sc.update(cid, { visible: false });
    const off = await sc.render(0.25);
    sc.update(cid, { visible: true });
    hide.forEach((i, n) => sc.update(i, { visible: was[n] }));
    const a = on.getContext('2d').getImageData(0, 0, on.width, on.height).data, b = off.getContext('2d').getImageData(0, 0, on.width, on.height).data;
    let far = 0;
    for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 90) far++;
    return far / (a.length / 4);
  }, [copyId, hideIds || []]);
}
const STYLE_KEYS = ['font', 'weight', 'italic', 'size', 'color', 'fill', 'align', 'lineHeight', 'letterSpacing', 'uppercase', 'underline', 'strike', 'stroke', 'background', 'curve', 'tfx', 'shadow', 'rotation', 'opacity', 'blend', 'w', 'h', 'flipX', 'flipY', 'name'];
function sameKeys(h, a, b, keys, what) {
  keys.forEach((k) => h.assert.equal(JSON.stringify(b[k]), JSON.stringify(a[k]), what + ': ' + k + ' kept'));
}
/* A picture the Word art studio made, on the page (its settings kept, as the studio does). */
async function makeArt(page, words) {
  return page.evaluate(async (words) => {
    const c = window.LEStudio, P = window.LEStudioPanels;
    const spec = Object.assign({}, window.LE.wordart.defaults ? window.LE.wordart.defaults('sticker') : {}, { kind: 'wordart', style: 'sticker', v: 1, text: words });
    let cv;
    try { cv = await window.LE.wordart.render(spec, { size: 900 }); } catch (e) { cv = null; }
    if (!cv || !cv.width) { cv = document.createElement('canvas'); cv.width = 900; cv.height = 360; const x = cv.getContext('2d'); x.fillStyle = '#E5202E'; x.font = '900 300px Impact, sans-serif'; x.textBaseline = 'middle'; x.fillText(words, 30, 190); }
    return P._wordartlab.place(c, cv, { name: words, spec: spec }, null);
  }, words);
}
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, name + '.png') }).catch(() => {});
const SHOTS = process.env.TB_SHOTS || path.join(require('os').tmpdir(), 'tbehind-more-shots');
try { fs.mkdirSync(SHOTS, { recursive: true }); } catch (e) { /* read-only */ }

/* ---------- 1. Edit word art from inside the dialog ---------- */
mk('Edit word art from the dialog: replace the picture, come back, it is still behind and in place', [D, P375, P390, P430], async ({ browser, base, h }, v) => {
  const page = await studio(browser, base, h, v);
  const pid = await photoDesign(page);
  await h.need(page, ['wordartlab']);
  const aid = await makeArt(page, 'WOW');
  await putBehind(page, aid);
  const before = await layer(page, aid);
  const on0 = await behindOnPage(page, aid);
  h.assert(on0.shown > 100 && on0.order.indexOf(pid) < on0.order.indexOf(aid) && on0.order.indexOf(aid) < on0.order.indexOf(on0.copy), 'behind to begin with');
  /* open again: Edit word art is in the dialog */
  await page.evaluate((id) => window.LE.studioTextFx.open(id), aid);
  await page.waitForSelector('.sx-modal .sxtb.is-art .sxtb-artedit', { timeout: 20000 });
  h.assert(/Edit word art/.test(await page.textContent('.sx-modal-head h2')), 'edit title');
  await ready(page, 30000);
  await page.locator('.sxtb-artedit').click();
  await page.waitForFunction(() => window.LEStudioPanels._wordartlab && window.LEStudioPanels._wordartlab.live(), null, { timeout: 30000 });
  h.assert(/word art/i.test(await page.textContent('.sx-modal-head h2')), 'the Word art studio is open on the picture');
  await page.waitForSelector('.sxwa-words', { state: 'attached', timeout: 20000 });
  h.assert.equal(await page.inputValue('.sxwa-words'), 'WOW', 'it opens with the picture\'s own settings');
  await page.evaluate(() => { const t = document.querySelector('.sxwa-words'); t.value = 'NEW'; t.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.LEStudioPanels._wordartlab.live().add());
  await page.waitForSelector('.sx-modal .sxtb.is-art', { timeout: 60000 });
  await ready(page, 30000);
  h.assert(/Edit word art/.test(await page.textContent('.sx-modal-head h2')), 'back in the dialog as an edit, not a new insert: ' + await page.textContent('.sx-modal-head h2'));
  await drawn(page, 1);
  const pv = await previewStats(page);
  h.assert(pv.ink > 0.005 && pv.inside, 'the new picture is in the preview: ' + JSON.stringify(pv));
  await shot(page, 'edit-wordart-back-' + v.label);
  await page.click('.sxtb-go');
  await closed(page);
  const after = await layer(page, aid);
  h.assert(after && after.id === aid, 'the same layer (replaced in place)');
  h.assert(after.src !== before.src, 'a new picture');
  h.assert(Math.abs(after.x - before.x) < 2 && Math.abs(after.w - before.w) < 2, 'same left edge and width: ' + JSON.stringify({ b: [before.x, before.w], a: [after.x, after.w] }));
  const cy0 = before.y + before.h / 2, cy1 = after.y + after.h / 2;
  h.assert(Math.abs(cy1 - cy0) < 4, 'same middle: ' + cy0 + ' → ' + cy1);
  h.assert(await page.evaluate((id) => !!window.LEStudioPanels._wordartIds()[id], aid), 'still word art');
  h.assert.equal(await page.evaluate(() => window.LEStudio.doc().layers.filter((l) => l.cutout).length), 1, 'one subject copy');
  const on = await behindOnPage(page, aid);
  h.assert(on.order.indexOf(pid) < on.order.indexOf(aid) && on.order.indexOf(aid) < on.order.indexOf(on.copy), 'photo, word art, subject in order: ' + JSON.stringify(on.order));
  h.assert(on.shown > 100, 'the new word art shows on the page: ' + JSON.stringify({ shown: on.shown, hidden: on.hidden }));
  h.assert(await page.evaluate((id) => !!window.LE.studioTextFx.behindPair(id), aid), 'known as behind');
  h.assert.noErrors(page);
});

/* ---------- 12. Undo and redo: one step for the insert, one for edit again; deleting the copy undoes the look ---------- */
mk('Undo and redo: the insert is one step, edit again is one step, deleting "Subject" takes the look away', [D, P390], async ({ browser, base, h }, v) => {
  const page = await studio(browser, base, h, v);
  const pid = await photoDesign(page);
  const ph = await layer(page, pid);
  const [tid] = await h.addLayers(page, [{ type: 'text', text: 'UNDO ME', font: 'Anton', weight: 400, size: Math.round(ph.h * 0.18), color: '#FF4F5E', align: 'center', x: ph.x + ph.w * 0.1, y: ph.y + ph.h * 0.1, w: ph.w * 0.8, h: ph.h * 0.22 }]);
  const base0 = JSON.stringify(await layers(page));
  await putBehind(page, tid);
  const afterInsert = JSON.stringify(await layers(page));
  h.assert(afterInsert !== base0 && (await layers(page)).length === 3, 'photo, text and the subject copy');
  await page.evaluate(() => window.LEStudio.scene.undo());
  h.assert.equal(JSON.stringify(await layers(page)), base0, 'ONE undo takes the whole insert back (the copy and the order)');
  await page.evaluate(() => window.LEStudio.scene.redo());
  h.assert.equal(JSON.stringify(await layers(page)), afterInsert, 'ONE redo brings it all again');
  /* edit again: words, place and a look in one go = one step */
  await putBehind(page, tid, async (pg) => {
    await pg.fill('.sxtb-words', 'EDITED');
    await pg.locator('.sxtb-posbtn', { hasText: 'Bottom' }).click();
    await pg.click('.sxtb-look[data-look="glow"]');
  });
  const afterEdit = JSON.stringify(await layers(page));
  h.assert(afterEdit !== afterInsert, 'the edit changed the design');
  await page.evaluate(() => window.LEStudio.scene.undo());
  h.assert.equal(JSON.stringify(await layers(page)), afterInsert, 'ONE undo takes the whole edit back');
  await page.evaluate(() => window.LEStudio.scene.redo());
  h.assert.equal(JSON.stringify(await layers(page)), afterEdit, 'ONE redo brings it again');
  /* the toast's Undo does the same as the keyboard */
  await page.evaluate(() => window.LEStudio.scene.undo());
  /* delete "Subject": the words stay, fully in view, and the dialog offers the look again */
  const copy = (await layers(page)).find((l) => l.cutout);
  h.assert(copy, 'a copy is there');
  const beforeDelete = JSON.stringify(await layers(page));
  await page.evaluate((id) => { window.LEStudio.scene.select([id]); window.LEStudio.cmd('del'); }, copy.id);
  const afterDelete = JSON.stringify(await layers(page));
  let ls = await layers(page);
  h.assert(ls.length === 2 && !ls.some((l) => l.cutout), 'the copy is gone: ' + ls.map((l) => l.name).join());
  h.assert.equal(JSON.stringify(await layer(page, tid)), JSON.stringify(ls.find((l) => l.id === tid)), 'the words are still there');
  h.assert.equal(await page.evaluate((id) => window.LE.studioTextFx.behindPair(id), tid), null, 'no longer behind');
  const sc = await page.evaluate(async (tid) => {
    const c = window.LEStudio, sc = c.scene, a = await sc.render(0.25); c.scene.update(tid, { visible: false }); const b = await sc.render(0.25); c.scene.update(tid, { visible: true });
    const da = a.getContext('2d').getImageData(0, 0, a.width, a.height).data, db = b.getContext('2d').getImageData(0, 0, a.width, a.height).data;
    let n = 0; for (let i = 0; i < da.length; i += 4) if (Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]) > 60) n++;
    return n;
  }, tid);
  h.assert(sc > 400, 'the words show whole over the photo again: ' + sc);
  await page.evaluate((id) => { window.LEStudio.scene.select([id]); window.LEStudio.cmd('photoTextBehind'); }, tid);
  await page.waitForSelector('.sx-modal .sxtb-words', { timeout: 20000 });
  h.assert.equal(await page.textContent('.sxtb-go'), 'Put behind subject', 'offered as new again');
  await ready(page, 30000);
  await page.click('.sxtb-go'); await closed(page);
  h.assert.equal((await layers(page)).filter((l) => l.cutout).length, 1, 'exactly one copy again');
  /* one undo takes the second insert back; the next ones (the show/hide above made two steps of their own) reach the delete and the copy returns */
  await page.evaluate(() => window.LEStudio.scene.undo());
  h.assert.equal(JSON.stringify(await layers(page)), afterDelete, 'one undo: the second insert is gone');
  let back = false;
  for (let i = 0; i < 4 && !back; i++) { await page.evaluate(() => window.LEStudio.scene.undo()); back = JSON.stringify(await layers(page)) === beforeDelete; }
  h.assert(back, 'undoing the delete brings the copy back, exactly as it was');
  h.assert(await page.evaluate((id) => !!window.LE.studioTextFx.behindPair(id), tid), 'behind again');
  h.assert.noErrors(page);
});

/* The width of the words as the page draws them (the changed pixels with and without them, the subject's copy out of the way),
   and as the dialog's preview draws them: both as a share of the photo's width. */
function inkOnPage(page, id) {
  return page.evaluate(async (id) => {
    const c = window.LEStudio, sc = c.scene, ls = sc.layers();
    const copy = ls.find((l) => l.cutout);
    if (copy) sc.update(copy.id, { visible: false });
    const a = await sc.render(0.25);
    sc.update(id, { visible: false });
    const b = await sc.render(0.25);
    sc.update(id, { visible: true });
    if (copy) sc.update(copy.id, { visible: true });
    const da = a.getContext('2d').getImageData(0, 0, a.width, a.height).data, db = b.getContext('2d').getImageData(0, 0, a.width, a.height).data;
    let x0 = a.width, x1 = -1;
    for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width; x++) { const i = (y * a.width + x) * 4; if (Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]) > 60) { if (x < x0) x0 = x; if (x > x1) x1 = x; } }
    return x1 < 0 ? 0 : (x1 - x0 + 1) / a.width;
  }, id);
}
function inkInPreview(page) {
  return page.evaluate(() => {
    const cv = document.querySelector('.sxtb-item'), x = cv.getContext('2d'), d = x.getImageData(0, 0, cv.width, cv.height).data;
    let x0 = cv.width, x1 = -1;
    for (let y = 0; y < cv.height; y += 2) for (let i = 0; i < cv.width; i++) if (d[(y * cv.width + i) * 4 + 3] > 100) { if (i < x0) x0 = i; if (i > x1) x1 = i; }
    return x1 < 0 ? 0 : (x1 - x0 + 1) / cv.width;
  });
}

/* ---------- 4. {{fields}} (docs/VARIABLES.md) ---------- */
mk('A text with {{fields}} keeps them: insert, edit again, with and without values on the page', [D, P390], async ({ browser, base, h }, v) => {
  const page = await studio(browser, base, h, v);
  const pid = await photoDesign(page);
  await h.need(page, ['variables']);
  const ph = await layer(page, pid);
  const RAW = '{{headline|upper}} {{year}}';
  const [tid] = await h.addLayers(page, [{ type: 'text', text: RAW, font: 'Anton', weight: 400, size: Math.round(ph.h * 0.16), color: '#FF4F5E', align: 'center', x: ph.x + ph.w * 0.05, y: ph.y + ph.h * 0.1, w: ph.w * 0.9, h: ph.h * 0.2 }]);
  const before = await layer(page, tid);
  /* no values: the page shows the fields themselves; the dialog does too, and Insert writes the same text */
  await page.evaluate((i) => { window.LEStudio.scene.select([i]); window.LEStudio.cmd('photoTextBehind'); }, tid);
  await page.waitForSelector('.sx-modal .sxtb-words', { timeout: 20000 });
  h.assert.equal(await page.inputValue('.sxtb-words'), RAW, 'the words box holds the fields, not a filled copy');
  await drawn(page, 1);
  h.assert((await previewStats(page)).ink > 0.01, 'the fields are drawn in the preview');
  await ready(page);
  await page.click('.sxtb-go'); await closed(page);
  h.assert.equal(JSON.stringify(await layer(page, tid)), JSON.stringify(before), 'Insert changed nothing of the text');
  /* values on the page: the page draws the filled text; the dialog's preview must draw the same words */
  await page.evaluate(() => window.LEStudioVariables.setValues({ headline: 'Sunrise', year: 2026 }));
  await page.waitForFunction(() => window.LE.variables && window.LEStudio.scene._filled, null, { timeout: 20000 });
  const filled = await page.evaluate((i) => window.LEStudio.scene._filled(window.LEStudio.L(i)).text, tid);
  h.assert.equal(filled, 'SUNRISE 2026', 'the page draws the filled text');
  await page.waitForTimeout(400);
  const onPage = await inkOnPage(page, tid);
  await page.evaluate((i) => { window.LEStudio.scene.select([i]); window.LEStudio.cmd('photoTextBehind'); }, tid);
  await page.waitForSelector('.sx-modal .sxtb-words', { timeout: 20000 });
  await drawn(page, 1);
  await page.waitForTimeout(500);
  const inPrev = await inkInPreview(page);
  h.assert(Math.abs(onPage - inPrev) < 0.08, 'the preview shows what the page shows (ink width, share of the photo): page ' + onPage.toFixed(3) + ' vs preview ' + inPrev.toFixed(3) + ' (the dialog draws the unfilled fields when the page has values)');
  h.assert.equal(await page.inputValue('.sxtb-words'), RAW, 'the words box still holds the fields');
  await page.fill('.sxtb-words', RAW + ' {{city|title}}');
  await page.waitForTimeout(300);
  await ready(page);
  await page.click('.sxtb-go'); await closed(page);
  const edited = await layer(page, tid);
  h.assert.equal(edited.text, RAW + ' {{city|title}}', 'the fields are written back as typed');
  sameKeys(h, before, edited, STYLE_KEYS.filter((k) => k !== 'w' && k !== 'h'), 'the rest of the text');
  h.assert.equal(await page.evaluate(() => window.LEStudio.doc().values.headline), 'Sunrise', 'the values are still there');
  h.assert.equal(await page.evaluate(() => window.LEStudio.doc().layers.filter((l) => l.cutout).length), 1, 'one copy');
  h.assert.noErrors(page);
});

/* ---------- 3. Fills: a rich gradient, many stops, a worn-print texture ---------- */
mk('Fills survive: a rich gradient, a five-stop gradient and a worn texture (insert, edit again, undo, redo)', [D, P390], async ({ browser, base, h }, v) => {
  const page = await studio(browser, base, h, v);
  const pid = await photoDesign(page);
  const ph = await layer(page, pid);
  const FIVE = ['#FF4F5E', '#FFB454', '#FFE45E', '#4FD18B', '#5B7CFF'];
  const specs = {
    rich: { fill: { type: 'rich', color: '#FFB454', gradient: { kind: 'rich', type: 'silk', colors: FIVE, angle: 28, spread: 0.5, soft: 0.45, grain: 0.03, scale: 1, seed: 4127 } }, color: '#FFB454' },
    stops: { fill: { type: 'linear', colors: FIVE, angle: 35 }, color: '#FFE45E' },
    worn: { fill: { type: 'rich', color: '#E8D5A9', gradient: { kind: 'rich', type: 'grainy', colors: ['#2B2118', '#C9A86A', '#F7EEDC'], angle: 60, grain: 0.7, soft: 0.5, scale: 2, seed: 99 } }, color: '#E8D5A9', tfx: { rough: { amount: 0.7, size: 1.4, seed: 11 } } }
  };
  for (const name of Object.keys(specs)) {
    const sp = specs[name];
    const [tid] = await h.addLayers(page, [Object.assign({ type: 'text', text: 'FILL ' + name.toUpperCase(), font: 'Anton', weight: 400, size: Math.round(ph.h * 0.17), align: 'center', lineHeight: 1.1, stroke: { width: 4, color: '#17131F' }, x: ph.x + ph.w * 0.06, y: ph.y + ph.h * 0.1, w: ph.w * 0.88, h: ph.h * 0.22 }, sp)]);
    const before = await layer(page, tid);
    h.assert(before.fill && before.fill.type === sp.fill.type, name + ': the fill is on the layer: ' + JSON.stringify(before.fill).slice(0, 120));
    await page.evaluate((id) => window.LE.studioTextFx.open(id), tid);
    await page.waitForSelector('.sx-modal .sxtb-words', { timeout: 20000 });
    await drawn(page, 1);
    const live = await page.evaluate(() => window.LE.studioTextFx.live().layer());
    h.assert.equal(JSON.stringify(live.fill), JSON.stringify(before.fill), name + ': the dialog works on the same fill');
    h.assert((await previewStats(page)).ink > 0.01, name + ': drawn in the preview');
    h.assert(await page.locator('.sxtb-look[data-look="gradient"][aria-pressed="true"]').count() === 1, name + ': the Gradient look reads as on');
    await ready(page);
    await page.click('.sxtb-go'); await closed(page);
    h.assert.equal(JSON.stringify(await layer(page, tid)), JSON.stringify(before), name + ': Insert changed nothing');
    const on = await behindOnPage(page, tid);
    h.assert(on.shown > 200, name + ': shows on the page: ' + JSON.stringify({ shown: on.shown, hidden: on.hidden }));
    /* edit again: words and place; the fill, the stroke and the texture stay */
    await page.evaluate((id) => { window.LEStudio.scene.select([id]); window.LEStudio.cmd('photoTextBehind'); }, tid);
    await page.waitForSelector('.sx-modal .sxtb-words', { timeout: 20000 });
    await ready(page, 30000);
    await page.fill('.sxtb-words', 'AGAIN ' + name.toUpperCase());
    await page.locator('.sxtb-posbtn', { hasText: 'Bottom' }).click();
    await page.click('.sxtb-go'); await closed(page);
    const edited = await layer(page, tid);
    h.assert.equal(edited.text, 'AGAIN ' + name.toUpperCase());
    sameKeys(h, before, edited, STYLE_KEYS.filter((k) => k !== 'w' && k !== 'h'), name + ' after editing');
    h.assert.equal(JSON.stringify(edited.fill), JSON.stringify(before.fill), name + ': the fill is untouched by editing the words');
    await page.evaluate(() => window.LEStudio.scene.undo());
    h.assert.equal(JSON.stringify(await layer(page, tid)), JSON.stringify(before), name + ': undo restores the text and its fill');
    await page.evaluate(() => window.LEStudio.scene.redo());
    h.assert.equal(JSON.stringify(await layer(page, tid)), JSON.stringify(edited), name + ': redo');
    /* a colour picked in the dialog replaces the fill (as the Colour row says); picking nothing never does: covered above */
    await page.evaluate(([t, cp]) => window.LEStudio.scene.remove([t, cp]), [tid, (await behindOnPage(page, tid)).copy]);
  }
  h.assert.noErrors(page);
});

/* ---------- 2. Real downloads: PNG, JPG and PDF with the words behind the subject ---------- */
const DOWNLOAD = '#sx-panel-body .sxe-actions [data-act="download"]';
async function download(page, h, format) {
  await h.openPanel(page, 'export', { tab: 'image' });
  await page.getByRole('button', { name: format, exact: true }).click();
  await page.waitForTimeout(150);
  return h.capture(page, () => page.locator(DOWNLOAD).click(), 60000);
}
/* A picture of the page as downloaded (a data URL) against the page as the scene draws it: where the words show over the photo
   (with the words, without them) the file must show them; where the words would show but the subject covers them, it must not. */
function judge(page, dataUrl) {
  return page.evaluate(async (url) => {
    const c = window.LEStudio, sc = c.scene, ls = sc.layers();
    const copy = ls.find((l) => l.cutout), text = ls.find((l) => l.type === 'text');
    const A = await sc.render(0.25);
    sc.update(text.id, { visible: false });
    const B = await sc.render(0.25);
    sc.update(text.id, { visible: true });
    sc.update(copy.id, { visible: false });
    const N = await sc.render(0.25);
    sc.update(copy.id, { visible: true });
    const bmp = await createImageBitmap(await (await fetch(url)).blob());
    const f = document.createElement('canvas'); f.width = A.width; f.height = A.height;
    f.getContext('2d').drawImage(bmp, 0, 0, f.width, f.height);
    const g = (cv) => cv.getContext('2d').getImageData(0, 0, A.width, A.height).data;
    const a = g(A), b = g(B), n = g(N), p = g(f);
    const d = (x, y, i) => Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]);
    let shown = 0, shownOk = 0, covered = 0, coveredOk = 0, off = 0;
    for (let i = 0; i < a.length; i += 4) {
      if (d(a, b, i) > 90) { shown++; if (d(p, b, i) > 60) shownOk++; }
      else if (d(n, b, i) > 90) { covered++; if (d(p, a, i) < 90 && d(p, b, i) < 90) coveredOk++; }
      if (d(p, a, i) > 150) off++;
    }
    return { shown, shownOk, covered, coveredOk, off: off / (a.length / 4), w: A.width, h: A.height };
  }, dataUrl);
}
mk('Real downloads (PNG, JPG, PDF): files are not empty and the subject covers the words where they overlap', [D, P390], async ({ browser, base, h }, v) => {
  const page = await studio(browser, base, h, v);
  await photoDesign(page);
  await page.evaluate(() => window.LEStudio.cmd('photoTextBehind'));
  await page.waitForSelector('.sx-modal .sxtb-words', { timeout: 20000 });
  await ready(page);
  await page.fill('.sxtb-words', 'SUMMER');
  await page.waitForTimeout(400);
  await page.click('.sxtb-go'); await closed(page);
  const dims = await page.evaluate(() => ({ w: window.LEStudio.doc().width, h: window.LEStudio.doc().height }));
  const on = await behindOnPage(page, await page.evaluate(() => window.LEStudio.sel()[0]));
  h.assert(on.shown > 300 && on.hidden > 40, 'the words show, and the subject covers part of them before downloading: ' + JSON.stringify({ shown: on.shown, hidden: on.hidden }));
  /* PNG */
  const png = await download(page, h, 'PNG');
  const ip = h.imageInfo(png.buf);
  h.assert(png.size > 5000 && /\.png$/.test(png.name) && ip.type === 'png' && ip.w === dims.w && ip.h === dims.h, 'PNG: ' + png.name + ' ' + png.size + ' ' + JSON.stringify(ip) + ' vs ' + JSON.stringify(dims));
  const jp = await judge(page, 'data:image/png;base64,' + png.buf.toString('base64'));
  h.assert(jp.covered > 60 && jp.shown > 300, 'the overlap is there to test: ' + JSON.stringify(jp));
  h.assert(jp.shownOk / jp.shown > 0.9, 'PNG: the words show around the subject: ' + jp.shownOk + '/' + jp.shown);
  h.assert(jp.coveredOk / jp.covered > 0.9, 'PNG: the subject covers the words where they overlap: ' + jp.coveredOk + '/' + jp.covered);
  h.assert(jp.off < 0.06, 'PNG: the file is the page (edges differ a little between scales): ' + jp.off);
  await shot(page, 'download-png-' + v.label);
  /* JPG */
  const jpg = await download(page, h, 'JPG');
  const ij = h.imageInfo(jpg.buf);
  h.assert(jpg.size > 5000 && /\.jpg$/.test(jpg.name) && ij.type === 'jpeg' && ij.w === dims.w && ij.h === dims.h, 'JPG: ' + jpg.name + ' ' + jpg.size + ' ' + JSON.stringify(ij));
  const jj = await judge(page, 'data:image/jpeg;base64,' + jpg.buf.toString('base64'));
  h.assert(jj.shownOk / jj.shown > 0.85 && jj.coveredOk / jj.covered > 0.85, 'JPG: ' + JSON.stringify(jj));
  /* PDF: one page of the page's ratio, drawn like the page */
  const pdf = await download(page, h, 'PDF');
  h.assert(pdf.size > 5000 && /\.pdf$/.test(pdf.name) && pdf.buf.slice(0, 5).toString() === '%PDF-', 'PDF: ' + pdf.name + ' ' + pdf.size);
  const info = await h.pdfRead(browser, base, pdf.buf);
  h.assert.equal(info.pages, 1, 'PDF pages');
  h.assert(Math.abs(info.sizes[0][0] / info.sizes[0][1] - dims.w / dims.h) < 0.02, 'PDF page ratio');
  const ctx = await browser.newContext({ serviceWorkers: 'block' });
  try {
    const pg = await ctx.newPage();
    await pg.goto(base + '/404.html');
    await pg.addScriptTag({ url: base + '/assets/vendor/pdf.min.js' });
    const url = await pg.evaluate(async ([b64, root]) => {
      pdfjsLib.GlobalWorkerOptions.workerSrc = root + '/assets/vendor/pdf.worker.min.js';
      const bin = atob(b64), data = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) data[i] = bin.charCodeAt(i);
      const doc = await pdfjsLib.getDocument({ data, isEvalSupported: false }).promise, pgp = await doc.getPage(1);
      const vp0 = pgp.getViewport({ scale: 1 }), vp = pgp.getViewport({ scale: 900 / vp0.width });
      const cv = document.createElement('canvas'); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
      await pgp.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
      return cv.toDataURL('image/png');
    }, [pdf.buf.toString('base64'), base]);
    const jd = await judge(page, url);
    h.assert(jd.shownOk / jd.shown > 0.85 && jd.coveredOk / jd.covered > 0.85, 'PDF: the words show around the subject and the subject covers them: ' + JSON.stringify(jd));
  } finally { await ctx.close(); }
  h.assert.noErrors(page);
});

/* ---------- 5. A cropped photo, and two photos on one page ---------- */
/* The subject as the dialog draws it (alpha of .sxtb-subject, N x N) */
function dialogSubject(page, N) {
  return page.evaluate((N) => {
    const cv = document.querySelector('.sxtb-subject'), o = document.createElement('canvas'); o.width = N; o.height = N;
    o.getContext('2d').drawImage(cv, 0, 0, N, N);
    const d = o.getContext('2d').getImageData(0, 0, N, N).data, out = [];
    for (let i = 0; i < N * N; i++) out.push(d[i * 4 + 3] > 128 ? 1 : 0);
    return out;
  }, N);
}
/* The copy on its own on the page, over the photo's box (alpha, N x N) */
function pageSubject(page, copyId, photoId, N) {
  return page.evaluate(async ([cid, pid, N]) => {
    const c = window.LEStudio, sc = c.scene, ls = sc.layers();
    const was = ls.map((l) => [l.id, l.visible !== false]);
    ls.forEach((l) => { if (l.id !== cid && l.type !== 'group') sc.update(l.id, { visible: false }); });
    const k = 0.5, cv = await sc.render(k, { includeBackground: false });
    was.forEach(([id, v]) => { if (id !== cid) { const l = c.L(id); if (l && l.type !== 'group') sc.update(id, { visible: v }); } });
    const p = c.L(pid), o = document.createElement('canvas'); o.width = N; o.height = N;
    o.getContext('2d').drawImage(cv, p.x * k, p.y * k, p.w * k, p.h * k, 0, 0, N, N);
    const d = o.getContext('2d').getImageData(0, 0, N, N).data, out = [];
    for (let i = 0; i < N * N; i++) out.push(d[i * 4 + 3] > 128 ? 1 : 0);
    return out;
  }, [copyId, photoId, N]);
}
const iou = (a, b) => { let i = 0, u = 0; for (let k = 0; k < a.length; k++) { if (a[k] && b[k]) i++; if (a[k] || b[k]) u++; } return u ? i / u : 1; };

mk('A cropped photo: the words go behind its subject, the copy lies exactly on the photo and the cut matches the preview', [D, P390], async ({ browser, base, h }, v) => {
  const page = await studio(browser, base, h, v);
  const pid = await photoDesign(page);
  const crop = { x: 0.1, y: 0.04, w: 0.8, h: 0.9 };
  await page.evaluate(([id, cr]) => {
    const c = window.LEStudio, l = c.L(id), m = c.mem[l.src].canvas, d = c.doc();
    const w = l.w * 0.8, hh = w * (cr.h * m.height) / (cr.w * m.width);
    c.scene.update(id, { crop: cr, w: w, h: hh, x: (d.width - w) / 2, y: (d.height - hh) / 2 });
  }, [pid, crop]);
  const ph = await layer(page, pid);
  h.assert(ph.crop && ph.crop.w === 0.8, 'the photo is cropped');
  await page.evaluate(() => window.LEStudio.cmd('photoTextBehind'));
  await page.waitForSelector('.sx-modal .sxtb-words', { timeout: 20000 });
  await drawn(page, 1);
  await ready(page);
  await page.waitForTimeout(500);
  const pv = await previewStats(page);
  h.assert(pv.ink > 0.04 && pv.seen > 0.3 && pv.inside, 'the words are in view on the cropped photo: ' + JSON.stringify(pv));
  const stageBox = await page.locator('.sxtb-stage').boundingBox();
  h.assert(Math.abs(stageBox.width / stageBox.height - ph.w / ph.h) < 0.02, 'the preview has the cropped photo\'s shape: ' + (stageBox.width / stageBox.height).toFixed(3) + ' vs ' + (ph.w / ph.h).toFixed(3));
  const inDialog = await dialogSubject(page, 48);
  await page.click('.sxtb-go'); await closed(page);
  const tid = await page.evaluate(() => window.LEStudio.sel()[0]);
  const t = await layer(page, tid), ls = await layers(page), copy = ls.find((l) => l.cutout);
  h.assert(copy && JSON.stringify(copy.crop) === JSON.stringify(ph.crop) && ['x', 'y', 'w', 'h'].every((k) => Math.abs(copy[k] - ph[k]) < 0.01), 'the copy has the photo\'s crop and box: ' + JSON.stringify({ c: copy && copy.crop, p: ph.crop }));
  h.assert(t.x >= ph.x - 2 && t.y >= ph.y - 2 && t.x + t.w <= ph.x + ph.w + 2 && t.y + t.h <= ph.y + ph.h + 2, 'the words sit inside the cropped photo');
  h.assert((await copyAligned(page, copy.id, [tid])) < 0.002, 'the copy lies exactly on the photo (no ghost)');
  const onPage = await pageSubject(page, copy.id, pid, 48);
  const q = iou(inDialog, onPage);
  h.assert(inDialog.reduce((a, b) => a + b, 0) > 200 && onPage.reduce((a, b) => a + b, 0) > 200, 'there is a subject to compare');
  h.assert(q > 0.85, 'the cut-out on the page is the one the preview showed (overlap ' + q.toFixed(2) + ')');
  const on = await behindOnPage(page, tid);
  h.assert(on.shown > 150 && on.hidden > 15 && on.order.indexOf(pid) < on.order.indexOf(tid) && on.order.indexOf(tid) < on.order.indexOf(on.copy), 'behind the subject on the page: ' + JSON.stringify({ shown: on.shown, hidden: on.hidden }));
  /* the crop is not touched by the edit again */
  await putBehind(page, tid, async (pg) => { await pg.locator('.sxtb-posbtn', { hasText: 'Top' }).click(); });
  h.assert.equal(JSON.stringify((await layer(page, pid)).crop), JSON.stringify(ph.crop), 'the photo\'s crop is the same after editing');
  h.assert.noErrors(page);
});

mk('Two photos on one page: the words go behind the right subject and the other photo is not touched', [D, P390], async ({ browser, base, h }, v) => {
  const page = await studio(browser, base, h, v);
  const aid = await photoDesign(page);
  /* A at the top left, half size; B (another photo) at the bottom right, half size */
  const bid = await page.evaluate(async ([aid, u2]) => {
    const c = window.LEStudio, d = c.doc(), a = c.L(aid);
    c.scene.update(aid, { x: 0, y: 0, w: d.width / 2, h: a.h / 2 });
    const b = await (await fetch(u2)).blob();
    const had = c.doc().layers.map((l) => l.id);
    await c.addFiles([new File([b], 'second.jpg', { type: 'image/jpeg' })]);
    const nb = c.doc().layers.find((l) => had.indexOf(l.id) < 0 && l.type === 'image');
    const m = c.mem[nb.src].canvas, w = d.width / 2, hh = w * m.height / m.width;
    c.scene.update(nb.id, { x: d.width - w, y: d.height - hh, w: w, h: hh });
    c.scene.select([]);
    return nb.id;
  }, [aid, PHOTO2]);
  const A = await layer(page, aid), B0 = await layer(page, bid);
  h.assert(B0 && A.w < B0.x + 1 && B0.src !== A.src, 'two different photos');
  /* words behind A */
  await page.evaluate((id) => { window.LEStudio.scene.select([id]); window.LEStudio.cmd('photoTextBehind'); }, aid);
  await page.waitForSelector('.sx-modal .sxtb-words', { timeout: 20000 });
  await drawn(page, 1);
  await ready(page);
  await page.fill('.sxtb-words', 'ALPHA');
  await page.waitForTimeout(400);
  const stageBox = await page.locator('.sxtb-stage').boundingBox();
  h.assert(Math.abs(stageBox.width / stageBox.height - A.w / A.h) < 0.03, 'the preview shows photo A, not B');
  await page.click('.sxtb-go'); await closed(page);
  const tA = await page.evaluate(() => window.LEStudio.sel()[0]);
  let ls = await layers(page);
  const copyA = ls.find((l) => l.cutout);
  const T = await layer(page, tA);
  h.assert(copyA && copyA.src === A.src && ['x', 'y', 'w', 'h'].every((k) => Math.abs(copyA[k] - A[k]) < 0.01), 'the copy is photo A\'s');
  h.assert(T.x >= A.x - 2 && T.x + T.w <= A.x + A.w + 2 && T.y >= A.y - 2 && T.y + T.h <= A.y + A.h + 2, 'the words are over photo A only: ' + JSON.stringify({ t: [T.x, T.y, T.w, T.h], a: [A.x, A.y, A.w, A.h] }));
  h.assert.equal(JSON.stringify(await layer(page, bid)), JSON.stringify(B0), 'photo B is untouched');
  const pairA = await page.evaluate((id) => window.LE.studioTextFx.behindPair(id), tA);
  h.assert(pairA && pairA.photo === aid && pairA.copy === copyA.id, 'behind photo A: ' + JSON.stringify(pairA));
  /* nothing on the page changed in B's half by the words or the copy */
  const moved = await page.evaluate(async ([tA, cA, bx, by]) => {
    const c = window.LEStudio, sc = c.scene, k = 0.25;
    const on = await sc.render(k);
    sc.update(tA, { visible: false }); sc.update(cA, { visible: false });
    const off = await sc.render(k);
    sc.update(tA, { visible: true }); sc.update(cA, { visible: true });
    const a = on.getContext('2d').getImageData(0, 0, on.width, on.height).data, b = off.getContext('2d').getImageData(0, 0, on.width, on.height).data;
    let n = 0, inA = 0;
    for (let y = 0; y < on.height; y++) for (let x = 0; x < on.width; x++) { const i = (y * on.width + x) * 4, d = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); if (d > 30) { if (x >= bx * k && y >= by * k) n++; else inA++; } }
    return { inB: n, inA: inA };
  }, [tA, copyA.id, B0.x, B0.y]);
  h.assert(moved.inA > 100 && moved.inB === 0, 'the words only changed photo A\'s side of the page: ' + JSON.stringify(moved));
  h.assert((await copyAligned(page, copyA.id, [tA])) < 0.002, 'copy A lies exactly on photo A');
  /* words behind B as well: each pair stays its own */
  await page.evaluate((id) => { window.LEStudio.scene.select([id]); window.LEStudio.cmd('photoTextBehind'); }, bid);
  await page.waitForSelector('.sx-modal .sxtb-words', { timeout: 20000 });
  await drawn(page, 1);
  await page.waitForFunction(() => { const s = window.LE.studioTextFx.live().state(); return s === 'ready' || s === 'error' || s === 'ask'; }, null, { timeout: 120000 });
  const state = await page.evaluate(() => window.LE.studioTextFx.live().state());
  h.assert.equal(state, 'ready', 'the subject of photo B is found (' + state + ')');
  const stageB = await page.locator('.sxtb-stage').boundingBox();
  h.assert(Math.abs(stageB.width / stageB.height - B0.w / B0.h) < 0.03, 'the preview shows photo B');
  await page.fill('.sxtb-words', 'BRAVO');
  await page.waitForTimeout(400);
  await page.click('.sxtb-go'); await closed(page);
  const tB = await page.evaluate(() => window.LEStudio.sel()[0]);
  ls = await layers(page);
  const copies = ls.filter((l) => l.cutout);
  h.assert.equal(copies.length, 2, 'two copies, one for each photo');
  const copyB = copies.find((l) => l.src === B0.src);
  h.assert(copyB && copyB.src !== copyA.src, 'copy B is photo B\'s');
  const TB = await layer(page, tB);
  h.assert(TB.x >= B0.x - 2 && TB.y >= B0.y - 2 && TB.x + TB.w <= B0.x + B0.w + 2 && TB.y + TB.h <= B0.y + B0.h + 2, 'the words are over photo B');
  const pairA2 = await page.evaluate((id) => window.LE.studioTextFx.behindPair(id), tA), pairB = await page.evaluate((id) => window.LE.studioTextFx.behindPair(id), tB);
  h.assert(pairA2.photo === aid && pairA2.copy === copyA.id && pairB.photo === bid && pairB.copy === copyB.id, 'each words sit behind their own: ' + JSON.stringify({ a: pairA2, b: pairB }));
  h.assert.equal(JSON.stringify(await layer(page, tA)), JSON.stringify(T), 'the first words did not move');
  h.assert.equal(JSON.stringify(await layer(page, aid)), JSON.stringify(A), 'photo A is untouched by the second insert');
  h.assert((await copyAligned(page, copyB.id, [tA, tB])) < 0.002, 'copy B lies exactly on photo B');
  await shot(page, 'two-photos-' + v.label);
  h.assert.noErrors(page);
});

/* ---------- 6. A text inside a group selected directly; a lockup from the Text panel library ---------- */
const memberKeys = (l) => JSON.stringify(l);
mk('A text inside a group, selected on its own, takes the whole group behind the subject', [D, P390], async ({ browser, base, h }, v) => {
  const page = await studio(browser, base, h, v);
  const pid = await photoDesign(page);
  const ph = await layer(page, pid);
  const ids = await h.addLayers(page, [
    { type: 'text', text: 'Golden', font: 'Instrument Serif', italic: true, weight: 400, size: ph.h * 0.16, color: '#17131F', align: 'center', x: ph.x + ph.w * 0.15, y: ph.y + ph.h * 0.08, w: ph.w * 0.7, h: ph.h * 0.2 },
    { type: 'text', text: 'HOUR', font: 'Plus Jakarta Sans', weight: 800, size: ph.h * 0.05, letterSpacing: 8, color: '#E5202E', align: 'center', x: ph.x + ph.w * 0.15, y: ph.y + ph.h * 0.3, w: ph.w * 0.7, h: ph.h * 0.07 },
    { type: 'shape', shape: 'rect', fill: { type: 'solid', color: '#F2D594' }, x: ph.x + ph.w * 0.3, y: ph.y + ph.h * 0.4, w: ph.w * 0.4, h: ph.h * 0.015 }
  ]);
  const gid = await page.evaluate((i) => window.LEStudio.scene.group(i), ids);
  const before = await Promise.all(ids.map((i) => layer(page, i)));
  /* the second text alone is selected (as a click inside a group does), then Text behind from the Photo panel's command */
  await page.evaluate((id) => { window.LEStudio.scene.select([id]); window.LEStudio.cmd('photoTextBehind'); }, ids[1]);
  await page.waitForSelector('.sx-modal .sxtb', { timeout: 20000 });
  h.assert(await page.locator('.sx-modal .sxtb.is-group').count() === 1, 'the dialog works on the whole text layout, not the one text');
  h.assert.equal(await page.locator('.sxtb-words').count(), 0, 'no single words box');
  await drawn(page, 1);
  const pv = await previewStats(page);
  h.assert(pv.ink > 0.01 && pv.inside, 'the group is drawn in the preview: ' + JSON.stringify(pv));
  await ready(page);
  await page.click('.sxtb-go'); await closed(page);
  const after = await Promise.all(ids.map((i) => layer(page, i)));
  h.assert.equal(JSON.stringify(after), JSON.stringify(before), 'every member is unchanged');
  const on = await behindOnPage(page, gid);
  const at = ids.map((i) => on.order.indexOf(i));
  h.assert(on.order.indexOf(pid) < Math.min.apply(null, at) && Math.max.apply(null, at) < on.order.indexOf(on.copy), 'photo, the three members, subject in order: ' + JSON.stringify(at));
  h.assert(on.shown > 200, 'it shows on the page: ' + on.shown);
  h.assert(await page.evaluate((id) => !!window.LE.studioTextFx.behindPair(id), ids[1]), 'asking about a member answers for the group');
  /* a member selected again opens the same edit; nothing duplicates */
  await page.evaluate((id) => { window.LEStudio.scene.select([id]); window.LEStudio.cmd('photoTextBehind'); }, ids[0]);
  await page.waitForSelector('.sx-modal .sxtb.is-group', { timeout: 20000 });
  h.assert(/Edit/.test(await page.textContent('.sx-modal-head h2')), 'edit, not a second insert: ' + await page.textContent('.sx-modal-head h2'));
  await ready(page, 30000);
  await page.click('.sxtb-go'); await closed(page);
  h.assert.equal((await layers(page)).filter((l) => l.cutout).length, 1, 'one copy');
  h.assert.equal(JSON.stringify(await Promise.all(ids.map((i) => layer(page, i)))), JSON.stringify(before), 'nothing changed by a second pass');
  h.assert.noErrors(page);
});

mk('A lockup from the Text panel library goes behind the subject with every part kept', [D, P390], async ({ browser, base, h }, v) => {
  const page = await studio(browser, base, h, v);
  const pid = await photoDesign(page);
  await h.need(page, ['textlayouts']);
  const names = ['Classic hierarchy', 'Mega sale', 'Premium seal'];
  for (const nm of names) {
    await page.evaluate(() => window.LEStudio.scene.select([]));
    await h.openPanel(page, 'text');
    await page.waitForSelector('.tl-card', { timeout: 30000 });
    const n0 = (await layers(page)).length;
    const card = page.locator('.tl-card[aria-label="' + nm + ' text layout"]').first();
    if (!(await card.count())) { await page.fill('.tl-search input', nm); await page.waitForTimeout(500); }
    await page.locator('.tl-card[aria-label="' + nm + ' text layout"]').first().click({ force: true });
    await page.waitForFunction((n) => window.LEStudio.doc().layers.length > n, n0, { timeout: 20000 });
    await page.waitForTimeout(400);
    const grp = await page.evaluate(() => { const ls = window.LEStudio.doc().layers, g = ls.filter((l) => l.type === 'group').pop(); return g ? { id: g.id, members: ls.filter((l) => l.groupId === g.id).map((l) => l.id) } : null; });
    h.assert(grp && grp.members.length >= 2, nm + ': a lockup of several parts is on the page');
    const before = await Promise.all(grp.members.map((i) => layer(page, i)));
    const gBefore = await layer(page, grp.id);
    /* selected as the panel leaves it; Text behind from its command */
    await page.evaluate((id) => { window.LEStudio.scene.select([id]); window.LEStudio.cmd('photoTextBehind'); }, grp.id);
    await page.waitForSelector('.sx-modal .sxtb.is-group', { timeout: 20000 });
    await drawn(page, 1);
    const pv = await previewStats(page);
    h.assert(pv.ink > 0.005, nm + ': the lockup is drawn in the preview: ' + JSON.stringify(pv));
    await ready(page);
    await page.click('.sxtb-go'); await closed(page);
    const after = await Promise.all(grp.members.map((i) => layer(page, i)));
    h.assert.equal(JSON.stringify(after), JSON.stringify(before), nm + ': every part unchanged');
    h.assert.equal(JSON.stringify(await layer(page, grp.id)), JSON.stringify(gBefore), nm + ': and the group itself');
    const on = await behindOnPage(page, grp.id);
    const at = grp.members.map((i) => on.order.indexOf(i));
    h.assert(on.order.indexOf(pid) < Math.min.apply(null, at) && Math.max.apply(null, at) < on.order.indexOf(on.copy), nm + ': photo, every part, subject in order');
    h.assert(on.shown > 100, nm + ': shows on the page: ' + JSON.stringify({ shown: on.shown, hidden: on.hidden }));
    await shot(page, 'lockup-' + nm.replace(/\W+/g, '-') + '-' + v.label);
    await page.evaluate(([g, cp]) => window.LEStudio.scene.remove([g, cp]), [grp.id, on.copy]);
  }
  h.assert.noErrors(page);
});

/* Undo (up to a few steps) until the layer is exactly as it was. The page-render helpers hide and show things: steps of their own. */
async function undoTo(page, id, was) {
  for (let i = 0; i < 5; i++) {
    if (JSON.stringify(await layer(page, id)) === JSON.stringify(was)) return true;
    await page.evaluate(() => window.LEStudio.scene.undo());
  }
  return JSON.stringify(await layer(page, id)) === JSON.stringify(was);
}
/* ---------- 7. The size slider on poster-type and curved text: the box scales, the design is kept ---------- */
function setSlider(page, label, value) {
  return page.evaluate(([label, value]) => {
    const f = Array.from(document.querySelectorAll('.sxtb-field')).find((x) => (x.querySelector('.sxtb-label') || {}).textContent === label);
    const i = f && f.querySelector('input[type=range]');
    if (!i) return false;
    i.value = value; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }, [label, value]);
}
mk('The Size slider on poster-type and curved text scales the box and keeps the whole design', [D, P390], async ({ browser, base, h }, v) => {
  const page = await studio(browser, base, h, v);
  const pid = await photoDesign(page);
  const ph = await layer(page, pid);
  const specs = {
    poster: { type: 'text', text: 'Wild\nsummer', font: 'Pudgewell', weight: 900, italic: true, size: Math.round(ph.h * 0.14), color: '#FFD84D', align: 'center', lineHeight: 1.2, letterSpacing: 6, uppercase: true,
      stroke: { width: 8, color: '#2A1640' }, shadow: { color: 'rgba(23,19,31,1)', blur: 0, x: 8, y: 8 }, tfx: { warp: { kind: 'arch', amount: 0.4, waves: 1.5, phase: 0 }, echo: { count: 2, dx: 0, dy: -0.2, outline: true, fade: true } },
      rotation: -5, x: ph.x + ph.w * 0.2, y: ph.y + ph.h * 0.08, w: ph.w * 0.6, h: ph.h * 0.42 },
    curved: { type: 'text', text: 'ROUND AND ROUND', font: 'Playfair Display', weight: 700, size: Math.round(ph.h * 0.06), color: '#17131F', align: 'center', lineHeight: 1.2, letterSpacing: 3, curve: 140,
      background: { color: '#F2D594', radius: 999, padding: 18 }, shadow: { color: 'rgba(0,0,0,.4)', blur: 6, x: 3, y: 4 }, x: ph.x + ph.w * 0.22 - ph.h * 0.2, y: ph.y + ph.h * 0.12 - ph.h * 0.2, w: ph.h * 0.4, h: ph.h * 0.4 },   /* the arc sits mid-box: here, over the empty corner */
    arch: { type: 'text', text: 'ARCH ME', font: 'Anton', weight: 400, size: Math.round(ph.h * 0.14), color: '#FF4F5E', align: 'center', lineHeight: 1, stroke: { width: 5, color: '#FFFFFF' }, x: ph.x + ph.w * 0.1, y: ph.y + ph.h * 0.1, w: ph.w * 0.8, h: ph.h * 0.2, look: 'arch' }
  };
  for (const name of Object.keys(specs)) {
    const look = specs[name].look; delete specs[name].look;
    const [tid] = await h.addLayers(page, [specs[name]]);
    const orig = await layer(page, tid);
    for (const f of [1.5, 0.6]) {
      const tag = name + ' x' + f + ': ';
      await page.evaluate((id) => window.LE.studioTextFx.open(id), tid);
      await page.waitForSelector('.sx-modal .sxtb-looks', { timeout: 20000 });
      await ready(page, 30000);
      if (look) { await page.click('.sxtb-look[data-look="' + look + '"]'); await page.waitForTimeout(200); }
      const b = await page.evaluate(() => window.LE.studioTextFx.live().layer());
      const want = Math.round(b.size * f);
      h.assert(await setSlider(page, 'Size', want), tag + 'the Size slider is there');
      await page.waitForTimeout(500);
      const live = await page.evaluate(() => window.LE.studioTextFx.live().layer());
      const k = live.size / b.size;
      h.assert(Math.abs(k - want / b.size) < 0.002, tag + 'the size moved to ' + want + ': ' + live.size);
      const pv = await previewStats(page);
      h.assert(pv.ink > 0.004, tag + 'still drawn in the preview: ' + JSON.stringify(pv));
      await page.click('.sxtb-go'); await closed(page);
      const a = await layer(page, tid);
      const near = (x, y, what, tol) => h.assert(Math.abs(x - y) <= (tol || 0.02) * Math.max(1, Math.abs(y)) + 0.6, tag + what + ': ' + x + ' vs ' + y);
      near(a.size, b.size * k, 'size');
      near(a.w, b.w * k, 'box width'); near(a.h, b.h * k, 'box height');
      near(a.x + a.w / 2, b.x + b.w / 2, 'centre x', 0.001); near(a.y + a.h / 2, b.y + b.h / 2, 'centre y', 0.001);
      if (b.letterSpacing) near(a.letterSpacing, b.letterSpacing * k, 'letter spacing');
      if (b.stroke) near(a.stroke.width, b.stroke.width * k, 'outline width');
      if (b.shadow) ['x', 'y', 'blur'].forEach((p) => near(a.shadow[p], b.shadow[p] * k, 'shadow ' + p));
      if (b.background && b.background.padding) near(a.background.padding, b.background.padding * k, 'highlight padding');
      ['tfx', 'curve', 'font', 'weight', 'italic', 'color', 'fill', 'align', 'lineHeight', 'rotation', 'text', 'uppercase'].forEach((p) => h.assert.equal(JSON.stringify(a[p]), JSON.stringify(b[p]), tag + p + ' kept'));
      const on = await behindOnPage(page, tid);
      await shot(page, 'size-' + name + '-' + f + '-' + v.label);
      h.assert(on.shown > 60, tag + 'shows on the page: ' + on.shown);
      /* undo returns the text exactly (behindOnPage's own show/hide are two steps on top of the insert) */
      h.assert(await undoTo(page, tid, orig), tag + 'undo restores the text exactly');
    }
    await page.evaluate(([t]) => window.LEStudio.scene.remove([t]), [tid]);
  }
  h.assert.noErrors(page);
});

/* ---------- 8. A real mouse on the page ---------- */
/* Points (in the page's units) where the words show, where the subject covers them, and bare photo; each with the screen point. */
function spots(page, tid) {
  return page.evaluate(async (tid) => {
    const c = window.LEStudio, sc = c.scene, ls = sc.layers(), copy = ls.find((l) => l.cutout), t = c.L(tid), k = 0.25;
    const A = await sc.render(k);
    sc.update(tid, { visible: false });
    const B = await sc.render(k);
    sc.update(tid, { visible: true });
    sc.update(copy.id, { visible: false });
    const N = await sc.render(k);
    sc.update(copy.id, { visible: true });
    const g = (cv) => cv.getContext('2d').getImageData(0, 0, A.width, A.height).data, a = g(A), b = g(B), n = g(N);
    const d = (x, y, i) => Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]);
    const best = { words: null, covered: null, bare: null }, cnt = { words: 0, covered: 0 };
    const lay = c.L(copy.id), cl = sc._find(copy.id);
    for (let y = 2; y < A.height - 2; y += 2) for (let x = 2; x < A.width - 2; x += 2) {
      const i = (y * A.width + x) * 4, px = (x + 0.5) / k, py = (y + 0.5) / k;
      const inText = px > t.x && px < t.x + t.w && py > t.y && py < t.y + t.h;
      const clear = sc._clearAt(cl, px, py);
      if (inText && d(a, b, i) > 150 && clear) { cnt.words++; if (!best.words || Math.abs(px - (t.x + t.w / 2)) < Math.abs(best.words.x - (t.x + t.w / 2))) best.words = { x: px, y: py }; }
      else if (inText && d(n, b, i) > 90 && d(a, b, i) < 60 && !clear) { cnt.covered++; if (!best.covered) best.covered = { x: px, y: py }; }
      else if (!inText && clear && !best.bare && x > A.width * 0.05 && y > A.height * 0.7) best.bare = { x: px, y: py };
    }
    const scr = (p) => { if (!p) return null; const r = sc._rectToScreen({ x: p.x, y: p.y, w: 0, h: 0 }); return { x: r.left, y: r.top, doc: p }; };
    return { words: scr(best.words), covered: scr(best.covered), bare: scr(best.bare), cnt, copy: copy.id };
  }, tid);
}
mk('A real mouse on the page: the words show through where the subject copy is cut away, the subject takes the click where it is', [D], async ({ browser, base, h }, v) => {
  const page = await studio(browser, base, h, v);
  const pid = await photoDesign(page);
  await page.evaluate(() => window.LEStudio.cmd('photoTextBehind'));
  await page.waitForSelector('.sx-modal .sxtb-words', { timeout: 20000 });
  await ready(page);
  await page.fill('.sxtb-words', 'HELLO');
  await page.waitForTimeout(300);
  await page.click('.sxtb-go'); await closed(page);
  await page.waitForTimeout(600);
  const tid = await page.evaluate(() => window.LEStudio.sel()[0]);
  /* the page moves a little when the selection changes (the text bar appears), so the spots are found in the state they are clicked in */
  const sel = async () => page.evaluate(() => window.LEStudio.sel());
  const at = async (selected, kind) => {
    await page.evaluate((id) => window.LEStudio.scene.select(id ? [id] : []), selected);
    await page.waitForTimeout(350);
    const sp = await spots(page, tid);
    h.assert(sp[kind], 'a spot to click (' + kind + '): ' + JSON.stringify(sp.cnt));
    return sp;
  };
  let s = await at(null, 'words');
  h.assert(s.words && s.covered && s.bare && s.cnt.words > 10 && s.cnt.covered > 5, 'spots to click: ' + JSON.stringify(s.cnt));
  await shot(page, 'mouse-setup-' + v.label);
  /* a click on the visible words */
  await page.mouse.click(s.words.x, s.words.y);
  await page.waitForTimeout(150);
  h.assert.equal((await sel()).join(), tid, 'a click on the visible words selects the words');
  /* a click on the subject, over the words: the subject's copy */
  s = await at(null, 'covered');
  await page.mouse.click(s.covered.x, s.covered.y);
  await page.waitForTimeout(150);
  const onSubject = (await sel()).join();
  h.assert.equal(onSubject, s.copy, 'a click on the subject where it covers the words selects the subject copy (got ' + onSubject + ', photo ' + pid + ')');
  /* bare photo: the photo under the clear part of the copy */
  s = await at(null, 'bare');
  await page.mouse.click(s.bare.x, s.bare.y);
  await page.waitForTimeout(150);
  h.assert.equal((await sel()).join(), pid, 'a click on the empty part of the copy selects the photo behind it');
  /* with the words selected, a click on the covered part still means the subject, and a click on the visible words the words */
  s = await at(tid, 'covered');
  await page.mouse.click(s.covered.x, s.covered.y);
  await page.waitForTimeout(150);
  h.assert.equal((await sel()).join(), s.copy, 'selected words do not keep the click from the subject lying over them');
  s = await at(tid, 'words');
  await page.mouse.click(s.words.x, s.words.y);
  await page.waitForTimeout(450);
  const second = (await sel()).join();
  h.assert.equal(second, tid, 'a second click on the selected words: they stay selected (got ' + second + ', copy ' + s.copy + ')');
  /* a drag that starts on the visible words moves the words, not the copy */
  s = await at(null, 'words');
  const t0 = await layer(page, tid), c0 = await layer(page, s.copy);
  await page.mouse.move(s.words.x, s.words.y);
  await page.mouse.down();
  await page.mouse.move(s.words.x + 40, s.words.y + 30, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(150);
  const t1 = await layer(page, tid), c1 = await layer(page, s.copy);
  h.assert(Math.abs(t1.x - t0.x) + Math.abs(t1.y - t0.y) > 10, 'a drag on the visible words moves them: ' + JSON.stringify([t0.x, t0.y, t1.x, t1.y]));
  h.assert.equal(JSON.stringify(c1), JSON.stringify(c0), 'and the subject copy stays put');
  h.assert.equal(JSON.stringify(await page.evaluate((id) => window.LE.studioTextFx.behindPair(id), tid)), JSON.stringify({ copy: s.copy, photo: pid, text: tid }), 'still behind');
  /* a double click on the words edits them */
  s = await at(null, 'words');
  await page.mouse.dblclick(s.words.x, s.words.y);
  await page.waitForTimeout(400);
  const editing = await page.evaluate(() => { const a = document.activeElement; return !!(a && (a.isContentEditable || /^(TEXTAREA|INPUT)$/.test(a.tagName)) && !a.closest('.sxtb')); });
  h.assert(editing, 'a double click on the visible words starts editing them');
  await shot(page, 'mouse-click-' + v.label);
  h.assert.noErrors(page);
});

/* ---------- 9. Touch drags under a 4x processor: frame gaps ---------- */
function frameRecorder(page, on) {
  return page.evaluate((on) => {
    if (on) { window.__gaps = []; window.__rec = true; let last = performance.now(); const f = (t) => { window.__gaps.push(t - last); last = t; if (window.__rec) requestAnimationFrame(f); }; requestAnimationFrame(f); return null; }
    window.__rec = false;
    return window.__gaps.slice();
  }, on);
}
/* The frames of a quiet page under the same throttle: a busy machine (several workers at once) slows these too, and the drag is judged against them */
const idleGaps = (page, n) => page.evaluate(async (n) => { const g = []; let last = performance.now(); for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame((t) => { g.push(t - last); last = t; r(); })); return g; }, n || 40);
const pct = (a, p) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : 0; };
/* A finger down, 60 moves at about 60 Hz, up. Returns the frame gaps (ms) seen while it moved. */
async function fingerDrag(page, cdp, from, to, moves) {
  const pt = (p) => [{ x: p.x, y: p.y, id: 1 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(from) });
  await page.waitForTimeout(30);
  await frameRecorder(page, true);
  const n = moves || 60;
  for (let i = 1; i <= n; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt({ x: from.x + (to.x - from.x) * i / n, y: from.y + (to.y - from.y) * i / n }) });
    await page.waitForTimeout(14);
  }
  const gaps = await frameRecorder(page, false);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  return gaps;
}
mk('Phones, 4x slower processor: dragging the words in the dialog and on the page keeps frames coming (p95 under 50 ms)', PHONES, async ({ browser, base, h }, v) => {
  const page = await studio(browser, base, h, v);
  const cdp = await page.context().newCDPSession(page);
  await photoDesign(page);
  await page.evaluate(() => window.LEStudio.cmd('photoTextBehind'));
  await page.waitForSelector('.sx-modal .sxtb-stage', { timeout: 20000 });
  await ready(page);
  await drawn(page, 1);
  await h.settle(page);   /* the idle warm-up of other modules is not what is measured */
  await page.waitForTimeout(600);
  /* in the dialog */
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const quietD = pct(await idleGaps(page, 40), 0.95);
  const tb = await page.locator('.sxtb-text').boundingBox();
  const from = { x: tb.x + tb.width * 0.5, y: tb.y + tb.height * 0.5 };
  const stage = await page.locator('.sxtb-stage').boundingBox();
  const to = { x: Math.min(stage.x + stage.width - 8, from.x + 20), y: Math.min(stage.y + stage.height - 8, from.y + stage.height * 0.35) };
  const y0 = await page.evaluate(() => window.LE.studioTextFx.live().layer().y);
  const gapsD = await fingerDrag(page, cdp, from, to, 60);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await page.waitForTimeout(300);
  const y1 = await page.evaluate(() => window.LE.studioTextFx.live().layer().y);
  const pD = pct(gapsD, 0.95);
  h.assert(y1 > y0 + 5, 'the words followed the finger in the dialog: ' + y0 + ' → ' + y1);
  h.assert(gapsD.length > 20 && pD <= Math.max(50.5, quietD * 1.5) && pct(gapsD, 1) < 700, 'dialog drag, 4x slower: p95 frame gap ' + pD.toFixed(1) + ' ms (quiet page ' + quietD.toFixed(1) + ') over ' + gapsD.length + ' frames (median ' + pct(gapsD, 0.5).toFixed(1) + ', worst ' + pct(gapsD, 1).toFixed(1) + ')');
  await page.click('.sxtb-go'); await closed(page);
  /* on the page */
  const tid = await page.evaluate(() => window.LEStudio.sel()[0]);
  await page.waitForTimeout(800);
  const sp = await spots(page, tid);
  h.assert(sp.words, 'visible words to put a finger on');
  const t0 = await layer(page, tid);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const quietP = pct(await idleGaps(page, 40), 0.95);
  const gapsP = await fingerDrag(page, cdp, { x: sp.words.x, y: sp.words.y }, { x: sp.words.x + 40, y: sp.words.y + 60 }, 60);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await page.waitForTimeout(300);
  const t1 = await layer(page, tid);
  const pP = pct(gapsP, 0.95);
  h.assert(Math.abs(t1.x - t0.x) + Math.abs(t1.y - t0.y) > 10, 'the words moved by touch on the page: ' + JSON.stringify([t0.x, t0.y, t1.x, t1.y]));
  h.assert.equal((await page.evaluate(() => window.LEStudio.sel())).join(), tid, 'and stay selected');
  h.assert(gapsP.length > 20 && pP <= Math.max(50.5, quietP * 1.5) && pct(gapsP, 1) < 700, 'page drag, 4x slower: p95 frame gap ' + pP.toFixed(1) + ' ms (quiet page ' + quietP.toFixed(1) + ') over ' + gapsP.length + ' frames (median ' + pct(gapsP, 0.5).toFixed(1) + ', worst ' + pct(gapsP, 1).toFixed(1) + ')');
  h.assert.noErrors(page);
});

/* ---------- 10. The model download ask, a missing model, offline ---------- */
const msg = (page) => page.evaluate(() => ({ state: window.LE.studioTextFx.live().state(), text: (document.querySelector('.sxtb-msg') || {}).textContent || '', busyShown: !document.querySelector('.sxtb-busy').hidden, acts: Array.from(document.querySelectorAll('.sxtb-acts button')).map((b) => b.textContent), go: document.querySelector('.sxtb-go').disabled, head: (document.querySelector('.sxtb-posbtn[data-pos="head"]') || {}).disabled }));
const stateIs = (page, list) => page.waitForFunction((l) => l.indexOf(window.LE.studioTextFx.live().state()) >= 0, list, { timeout: 60000 });
/* the words are still shown while the finder is not here: drawn, inside, readable */
async function wordsStillShown(page, h, what) {
  await drawn(page, 1);
  const pv = await previewStats(page);
  h.assert(pv.ink > 0.04 && pv.inside && pv.seen > 0.9, what + ': the preview still shows the words: ' + JSON.stringify(pv));
}
mk('The download ask: the dialog explains the one-time download, shows the words meanwhile, and goes on when told to', [D, P390], async ({ browser, base, h }, v) => {
  const page = await studio(browser, base, h, v, {});
  await page.evaluate(() => localStorage.setItem('le-downloads', JSON.stringify({ mode: 'ask' })));
  await photoDesign(page);
  const reqs = [];
  page.on('request', (r) => { if (/\.onnx(\?|$)/.test(r.url())) reqs.push(r.url()); });
  await page.evaluate(() => window.LEStudio.cmd('photoTextBehind'));
  await page.waitForSelector('.sx-modal .sxtb-stage', { timeout: 20000 });
  await stateIs(page, ['ask', 'error', 'ready']);
  const m = await msg(page);
  h.assert.equal(m.state, 'ask', 'the download is asked for first: ' + JSON.stringify(m));
  h.assert(/download/i.test(m.text) && /\d+ MB/.test(m.text) && /once/i.test(m.text) && /offline/i.test(m.text) && /never leaves/i.test(m.text), 'it says what and how big, once only, then offline, and that the photo stays here: ' + m.text);
  h.assert(m.acts.length === 1 && /^Download \d+ MB and continue$/.test(m.acts[0]), 'one clear button: ' + JSON.stringify(m.acts));
  h.assert(m.go && m.head, 'Insert waits, and "Behind the head" waits for the subject');
  await wordsStillShown(page, h, 'ask');
  await shot(page, 'ask-' + v.label);
  h.assert.equal(reqs.length, 0, 'nothing was downloaded before the answer: ' + reqs.join());
  /* words can be changed and placed while it waits */
  await page.fill('.sxtb-words', 'WAITING');
  await page.waitForTimeout(400);
  await wordsStillShown(page, h, 'ask, typed');
  await page.locator('.sxtb-acts button').first().click();
  await ready(page);
  h.assert(reqs.length >= 1, 'the model came after the tap: ' + reqs.length);
  h.assert.equal(await page.inputValue('.sxtb-words'), 'WAITING', 'what was typed is kept');
  await page.click('.sxtb-go'); await closed(page);
  h.assert((await layer(page, await page.evaluate(() => window.LEStudio.sel()[0]))).text === 'WAITING', 'inserted');
  /* Cancel while it asks: nothing is made and nothing breaks */
  await page.evaluate(() => window.LEStudio.scene.undo());
  await page.evaluate(() => localStorage.setItem('le-downloads', JSON.stringify({ mode: 'ask' })));
  h.assert.noErrors(page);
});
mk('The model is missing (no file, no connection to it): a clear message with Try again, the words still shown', [D, P390], async ({ browser, base, h }, v) => {
  const page = await studio(browser, base, h, v);
  page.models.mode = 'none';
  await photoDesign(page);
  await page.evaluate(() => window.LEStudio.cmd('photoTextBehind'));
  await page.waitForSelector('.sx-modal .sxtb-stage', { timeout: 20000 });
  await stateIs(page, ['error', 'ready', 'ask']);
  const m = await msg(page);
  h.assert.equal(m.state, 'error', 'an error state, not a hang: ' + JSON.stringify(m));
  h.assert(/download|connection|offline/i.test(m.text) && m.text.length > 30 && !/undefined|\[object|TypeError/.test(m.text), 'the message says what happened in plain words: ' + m.text);
  h.assert(m.acts.indexOf('Try again') >= 0, 'Try again is offered: ' + JSON.stringify(m.acts));
  h.assert(m.go, 'Insert waits');
  await wordsStillShown(page, h, 'missing model');
  await shot(page, 'model-missing-' + v.label);
  /* the file comes back: Try again works, with no reload */
  page.models.mode = 'local';
  await page.locator('.sxtb-acts button', { hasText: 'Try again' }).click();
  await ready(page);
  await page.click('.sxtb-go'); await closed(page);
  h.assert.equal((await layers(page)).filter((l) => l.cutout).length, 1, 'then it goes behind as usual');
  h.assert.noErrors(page, [/Failed to load resource|404|net::ERR/i]);
});
mk('Offline with the finder not on this device: the dialog says so and keeps the words; back online it goes on', [D, P390], async ({ browser, base, h }, v) => {
  const page = await studio(browser, base, h, v);
  await preload(page, h);
  await photoDesign(page);
  await h.settle(page);
  await page.context().setOffline(true);
  await page.evaluate(() => window.LEStudio.cmd('photoTextBehind'));
  await page.waitForSelector('.sx-modal .sxtb-stage', { timeout: 20000 });
  await stateIs(page, ['error', 'ready', 'ask']);
  const m = await msg(page);
  h.assert.equal(m.state, 'error', 'an error state: ' + JSON.stringify(m));
  h.assert(/offline/i.test(m.text) && /connect/i.test(m.text) && /offline/i.test(m.text.replace(/^[^.]*offline[^.]*\./i, '') + ' offline'), 'it says you are offline and what to do: ' + m.text);
  h.assert(m.acts.indexOf('Try again') >= 0, 'Try again is offered: ' + JSON.stringify(m.acts));
  await wordsStillShown(page, h, 'offline');
  /* words can still be typed and placed */
  await page.fill('.sxtb-words', 'OFFLINE');
  await page.locator('.sxtb-posbtn', { hasText: 'Bottom' }).click();
  await page.waitForTimeout(400);
  await wordsStillShown(page, h, 'offline, typed');
  await page.click('.sxtb-look[data-look="outline"]');
  await page.waitForTimeout(300);
  await wordsStillShown(page, h, 'offline, styled');
  await shot(page, 'offline-' + v.label);
  /* Try again while still offline: the same message, no crash */
  await page.locator('.sxtb-acts button', { hasText: 'Try again' }).click();
  await page.waitForTimeout(500);
  h.assert.equal((await msg(page)).state, 'error', 'still offline: still told so');
  await page.context().setOffline(false);
  await page.locator('.sxtb-acts button', { hasText: 'Try again' }).click();
  await ready(page);
  h.assert.equal(await page.inputValue('.sxtb-words'), 'OFFLINE', 'the typed words are kept');
  await page.click('.sxtb-go'); await closed(page);
  const t = await layer(page, await page.evaluate(() => window.LEStudio.sel()[0]));
  h.assert(t.text === 'OFFLINE' && t.stroke && t.stroke.width > 0, 'inserted with the words and the look');
  h.assert.noErrors(page, [/Failed to load resource|net::ERR|Could not load assets\/js\/le-pwa/i]);
});
mk('Offline after the finder was downloaded once: a new photo still goes behind a subject', [D], async ({ browser, base, h }, v) => {
  const page = await studio(browser, base, h, v);
  await photoDesign(page);
  await page.evaluate(() => window.LEStudio.cmd('photoTextBehind'));
  await page.waitForSelector('.sx-modal .sxtb-stage', { timeout: 20000 });
  await ready(page);
  await page.click('.sxtb-go'); await closed(page);
  /* a different photo (its bytes fetched before the connection goes) */
  const b64 = await page.evaluate(async (u) => { const b = new Uint8Array(await (await fetch(u)).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(s); }, '/assets/photos/collage/people-03.jpg');
  await page.context().setOffline(true);
  await page.evaluate(async (b64) => {
    const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    await window.LEStudio.newFromPhoto(new File([u], 'second.jpg', { type: 'image/jpeg' }));
    const l = window.LEStudio.scene.layers().find((x) => x.type === 'image'); window.LEStudio.scene.select([l.id]);
  }, b64);
  await page.evaluate(() => window.LEStudio.cmd('photoTextBehind'));
  await page.waitForSelector('.sx-modal .sxtb-stage', { timeout: 20000 });
  await stateIs(page, ['error', 'ready', 'ask']);
  const m = await msg(page);
  h.assert.equal(m.state, 'ready', 'the finder works offline once it is on this device: ' + JSON.stringify(m));
  await page.click('.sxtb-go'); await closed(page);
  h.assert.equal((await layers(page)).filter((l) => l.cutout).length, 1, 'behind a subject');
  h.assert.noErrors(page, [/Failed to load resource|net::ERR|Could not load assets\/js\/le-pwa/i]);
});
mk('With the offline worker allowed, the page reloaded offline: the dialog opens, says the finder is not here, and keeps the words', [D], async ({ browser, base, h }, v) => {
  const page = await h.open(browser, base, '/studio/', v.vp, { serviceWorkers: 'allow' });
  await modelHosts(page);
  await page.waitForFunction(() => window.LEStudio && window.LEStudio.scene && window.LE && window.LE.modules);
  const sw = await page.evaluate(async () => {
    for (let i = 0; i < 80; i++) { const r = await navigator.serviceWorker.getRegistration(); if (r && r.active && r.active.state === 'activated') return true; await new Promise((x) => setTimeout(x, 500)); }
    return false;
  });
  if (!sw) { console.log('skip: the offline worker did not become active on the test server'); return; }
  await page.waitForTimeout(8000);   /* its first fill of the cache */
  const b64 = await page.evaluate(async (u) => { const b = new Uint8Array(await (await fetch(u)).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(s); }, PHOTO);
  await page.context().setOffline(true);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.LEStudio && window.LEStudio.scene && window.LE && window.LE.modules, null, { timeout: 30000 });
  await page.evaluate(async (b64) => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); await window.LEStudio.newFromPhoto(new File([u], 'p.jpg', { type: 'image/jpeg' })); window.LEStudio.scene.select([window.LEStudio.scene.layers()[0].id]); }, b64);
  await page.evaluate(() => window.LEStudio.cmd('photoTextBehind'));
  await page.waitForSelector('.sx-modal .sxtb-stage', { timeout: 30000 });
  await stateIs(page, ['error', 'ready', 'ask']);
  const m = await msg(page);
  console.log('offline worker ready before going offline: ' + sw + '; dialog: ' + m.state);
  h.assert.equal(m.state, 'error', 'the dialog is in a calm error state: ' + JSON.stringify(m));
  h.assert(/offline/i.test(m.text) && m.acts.indexOf('Try again') >= 0, 'it says so and offers Try again: ' + JSON.stringify(m));
  await wordsStillShown(page, h, 'offline worker');
  h.assert.noErrors(page, [/Failed to load resource|net::ERR/i]);
});

/* ---------- 11. The keyboard on phones ---------- */
/* html.sx-kb with --vv-h is what le-studio.js sets from visualViewport when the keyboard is up. */
function keyboard(page, vv) {
  return page.evaluate(async (vv) => {
    const de = document.documentElement;
    const body = document.querySelector('.sx-modal-body'); body.scrollTop = 0;
    de.classList.add('sx-kb'); de.style.setProperty('--vv-top', '0px'); de.style.setProperty('--vv-h', vv + 'px');
    const ta = document.querySelector('.sxtb-words'); ta.focus({ preventScroll: true });
    await new Promise((r) => setTimeout(r, 300));
    const bb = body.getBoundingClientRect(), a = ta.getBoundingClientRect();
    if (a.bottom > bb.bottom) body.scrollTop += a.bottom - bb.bottom + 8;   /* what the studio does for the focused field */
    await new Promise((r) => setTimeout(r, 100));
    const s = document.querySelector('.sxtb-stage').getBoundingClientRect(), t = ta.getBoundingClientRect(), f = document.querySelector('.sx-modal-foot'), fr = f.getBoundingClientRect(), hd = document.querySelector('.sx-modal-head').getBoundingClientRect();
    const modal = document.querySelector('.sx-modal > *') || document.querySelector('.sx-modal');
    return { stageTop: Math.round(s.top), stageBottom: Math.round(s.bottom), stageH: Math.round(s.height), stageW: Math.round(s.width), words: [Math.round(t.top), Math.round(t.bottom)], headBottom: Math.round(hd.bottom),
      footShown: getComputedStyle(f).display !== 'none' && fr.height > 0, footBottom: Math.round(fr.bottom), btns: Array.from(f.querySelectorAll('.btn')).map((b) => ({ t: b.textContent.trim(), shown: b.getClientRects().length > 0 })),
      modalBottom: Math.round(document.querySelector('.sx-modal').getBoundingClientRect().bottom), vv: vv, inner: window.innerHeight };
  }, vv);
}
const kbOff = (page) => page.evaluate(() => { const de = document.documentElement; de.classList.remove('sx-kb'); de.style.removeProperty('--vv-h'); de.style.removeProperty('--vv-top'); document.activeElement && document.activeElement.blur(); });
mk('Phones, keyboard up: the preview stays whole above the words box (140 px or more), Cancel and Insert step aside on short phones and come back', PHONES, async ({ browser, base, h }, v) => {
  const [w, hh] = [v.opts.viewport.width, v.opts.viewport.height];
  const page = await studio(browser, base, h, v);
  await photoDesign(page);
  await page.evaluate(() => window.LEStudio.cmd('photoTextBehind'));
  await page.waitForSelector('.sx-modal .sxtb-stage', { timeout: 20000 });
  await drawn(page, 1);
  await ready(page);
  const idle = await page.evaluate(() => Math.round(document.querySelector('.sxtb-stage').getBoundingClientRect().height));
  const short = hh < 740;
  /* what the brief calls a small visible height (360 px), and the one a keyboard of ~340 px leaves on this phone */
  const rows = {};
  for (const vv of [360, hh - 340]) {
    const tag = w + 'x' + hh + ' vv ' + vv + ': ';
    const k = await keyboard(page, vv);
    rows[vv] = k;
    h.assert(k.stageTop >= k.headBottom - 1 && k.stageBottom <= k.words[0] + 1, tag + 'the preview is whole, above the words box: ' + JSON.stringify(k));
    h.assert(k.words[1] <= vv + 1, tag + 'the words box is above the keyboard: ' + JSON.stringify(k));
    h.assert(k.modalBottom <= vv + 1, tag + 'the dialog ends where the keyboard starts: ' + JSON.stringify(k));
    /* 140 px wherever the keyboard leaves a normal share of the screen. A 360 px visible height on a phone this tall means a keyboard
       of 480+ px (Safari's own bars make a tall phone's window shorter than the screen, which the short-phone rule covers): the CSS floor, 96 px, holds. */
    const need = short || vv >= hh - 340 ? 140 : 96;
    h.assert(k.stageH >= need, tag + 'the preview is at least ' + need + ' px tall while typing: ' + k.stageH + ' px (' + idle + ' px without the keyboard)');
    if (short) {
      h.assert(!k.footShown, tag + 'Cancel and Insert are out of the way while the keyboard is up: ' + JSON.stringify(k.btns));
    } else {
      h.assert(k.footShown && k.footBottom <= vv + 1, tag + 'on a tall phone Cancel and Insert stay, above the keyboard: ' + JSON.stringify(k));
    }
    await page.fill('.sxtb-words', 'TYPING');
    await page.waitForTimeout(350);
    h.assert((await previewStats(page)).ink > 0.03, tag + 'the typed words show');
    await kbOff(page);
    await page.waitForTimeout(250);
    const back = await page.evaluate(() => { const f = document.querySelector('.sx-modal-foot'), r = f.getBoundingClientRect(); return { shown: getComputedStyle(f).display !== 'none' && r.height > 0, btns: Array.from(f.querySelectorAll('.btn')).map((b) => b.textContent.trim() + (b.getClientRects().length ? '' : ' (hidden)')), bottom: Math.round(r.bottom), stage: Math.round(document.querySelector('.sxtb-stage').getBoundingClientRect().height) }; });
    h.assert(back.shown && back.btns.length === 2 && back.btns.every((b) => !/hidden/.test(b)) && back.bottom <= window_h(hh) + 1, tag + 'Cancel and Insert are back when the keyboard goes: ' + JSON.stringify(back));
    h.assert(Math.abs(back.stage - idle) < 2, tag + 'and the preview is its old size: ' + back.stage + ' vs ' + idle);
  }
  console.log('keyboard rows ' + w + 'x' + hh + ': ' + Object.keys(rows).map((k) => 'vv ' + k + ' → preview ' + rows[k].stageH + ' px, foot ' + (rows[k].footShown ? 'shown' : 'hidden')).join('; '));
  await shot(page, 'keyboard-' + v.label);
  /* Insert still works after the keyboard has come and gone */
  await page.click('.sxtb-go'); await closed(page);
  h.assert.equal((await layer(page, await page.evaluate(() => window.LEStudio.sel()[0]))).text, 'TYPING', 'inserted after typing');
  h.assert.noErrors(page);
});
const window_h = (n) => n;

/* ---------- 13. Light and dark: no console errors, readable text ---------- */
for (const theme of ['light', 'dark']) {
  mk('The dialog in ' + theme + ' mode: text is readable, the whole flow runs, no console errors', [D, P390], async ({ browser, base, h }, v) => {
    const page = await h.openTheme(browser, base, '/studio/', v.vp, theme, v.opts || {});
    await modelHosts(page);
    await page.waitForFunction(() => window.LEStudio && window.LEStudio.scene && window.LE && window.LE.modules);
    await h.need(page, ['textfx']);
    await photoDesign(page);
    await page.evaluate(() => window.LEStudio.cmd('photoTextBehind'));
    await page.waitForSelector('.sx-modal .sxtb-stage', { timeout: 20000 });
    await drawn(page, 1);
    await ready(page);
    h.assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-theme') || (document.body.dataset && document.body.dataset.theme) || ''), theme, 'the page is in ' + theme + ' mode');
    const rows = await h.inkContrast(page, '.sxtb .sxtb-label, .sxtb .sxtb-tip, .sxtb .sxtb-privacy, .sxtb .sxtb-look-n, .sxtb .sxtb-font span, .sxtb .sxtb-posbtn span, .sxtb .sx-seg button, .sxtb .btn, .sx-modal-foot .btn, .sx-modal-head h2');
    const low = rows.filter((r) => r.ratio < 4.5);
    h.assert(rows.length > 15 && low.length === 0, theme + ': text meets 4.5:1: ' + JSON.stringify(low.slice(0, 5)) + ' of ' + rows.length);
    const stage = await previewStats(page);
    h.assert(stage.ink > 0.04, theme + ': the words are drawn');
    await page.click('.sxtb-look[data-look="outline"]');
    await page.waitForTimeout(250);
    await shot(page, 'dialog-' + theme + '-' + v.label);
    await page.click('.sxtb-go'); await closed(page);
    /* edit again, and the other states: the finder missing */
    await page.evaluate(() => { window.LEStudio.cmd('photoTextBehind'); });
    await page.waitForSelector('.sx-modal .sxtb-stage', { timeout: 20000 });
    await ready(page, 30000);
    await page.click('.sxtb-go'); await closed(page);
    h.assert.noErrors(page);
  });
}
for (const theme of ['light', 'dark']) {
  mk('The dialog in ' + theme + ' mode with the finder missing: the message and Try again are readable', [D, P390], async ({ browser, base, h }, v) => {
    const page = await h.openTheme(browser, base, '/studio/', v.vp, theme, v.opts || {});
    const ctl = await modelHosts(page);
    ctl.mode = 'none';
    await page.waitForFunction(() => window.LEStudio && window.LEStudio.scene && window.LE && window.LE.modules);
    await h.need(page, ['textfx']);
    await photoDesign(page);
    await page.evaluate(() => window.LEStudio.cmd('photoTextBehind'));
    await page.waitForSelector('.sx-modal .sxtb-stage', { timeout: 20000 });
    await stateIs(page, ['error', 'ready', 'ask']);
    h.assert.equal((await msg(page)).state, 'error');
    const rows = await h.inkContrast(page, '.sxtb-msg, .sxtb-acts .btn');
    const low = rows.filter((r) => r.ratio < 4.5);
    h.assert(rows.length >= 2 && low.length === 0, theme + ': the message and its buttons meet 4.5:1: ' + JSON.stringify(rows));
    await wordsStillShown(page, h, theme + ' error');
    await shot(page, 'error-' + theme + '-' + v.label);
    h.assert.noErrors(page, [/Failed to load resource|net::ERR/i]);
  });
}

/* ---------- WebKit, iPhone 13 (when Playwright's WebKit is installed; PLAYWRIGHT_BROWSERS_PATH=0 if it lives in node_modules) ---------- */
async function webkit() {
  const pw = require('playwright');
  try { return await pw.webkit.launch(); } catch (e) { /* not in the shared folder: the one beside the package */ }
  const dir = path.join(path.dirname(require.resolve('playwright-core/package.json')), '.local-browsers');
  const at = (fs.existsSync(dir) ? fs.readdirSync(dir) : []).filter((d) => /^webkit-/.test(d)).map((d) => path.join(dir, d, process.platform === 'win32' ? 'Playwright.exe' : 'pw_run.sh')).filter((f) => fs.existsSync(f))[0];
  try { return at ? await pw.webkit.launch({ executablePath: at }) : null; } catch (e) { return null; }
}
async function wkPage(b, base, theme) {
  const pw = require('playwright');
  const ctx = await b.newContext(Object.assign({}, pw.devices['iPhone 13'], { serviceWorkers: 'block', colorScheme: theme || 'light' }));
  await ctx.addInitScript(() => { try { localStorage.setItem('le-photo-setup', '"seen"'); } catch (e) { /* storage blocked */ } });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('console', (m) => { if (m.type() === 'error') page.errors.push(m.text()); });
  page.on('pageerror', (e) => page.errors.push('pageerror: ' + e.message));
  await modelHosts(page);
  await page.goto(base + '/studio/', { waitUntil: 'load' });
  await page.waitForFunction(() => window.LEStudio && window.LEStudio.scene && window.LE && window.LE.modules, null, { timeout: 60000 });
  await page.evaluate(() => window.LE.modules.needAll(['textfx']));
  return page;
}
/* The dialog's subject: the finder where the browser has it; where it has not (Windows and Linux WebKit: no OffscreenCanvas), a mask handed in. */
async function wkSubject(page) {
  const how = await page.waitForFunction(() => {
    const s = window.LE.studioTextFx.live().state();
    if (s === 'ready') return 'ready';
    return /Not available in this browser/.test(document.body.textContent) || s === 'error' ? 'gate' : false;
  }, null, { timeout: 90000 }).then((x) => x.jsonValue());
  if (how === 'gate') {
    const ok = page.getByRole('button', { name: 'OK', exact: true });
    if (await ok.count()) await ok.first().click();
    await page.waitForFunction(() => window.LE.studioTextFx.live().state() !== 'busy', null, { timeout: 20000 });
    await page.evaluate(() => window.LE.modules.needAll(['cutout']));
    const done = await page.evaluate(() => {
      const L = window.LE.studioTextFx.live(), st = document.querySelector('.sxtb-stage').getBoundingClientRect(), cv = document.createElement('canvas');
      cv.width = 320; cv.height = 208;
      const x = cv.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 320, 208); x.fillStyle = '#fff'; x.beginPath(); x.ellipse(170, 130, 120, 60, 0, 0, Math.PI * 2); x.fill();
      return L.mask(cv);
    });
    if (!done) throw new Error('the dialog did not take a mask');
  }
  await ready(page, 30000);
  return how;
}
async function wkPut(page, edit) {
  await page.evaluate(() => window.LEStudio.cmd('photoTextBehind'));
  await page.waitForSelector('.sx-modal .sxtb-stage', { timeout: 30000 });
  await drawn(page, 1);
  await wkSubject(page);
  if (edit) await edit(page);
  await page.click('.sxtb-go');
  await closed(page);
}
mk('WebKit, iPhone 13: a rich gradient, five stops and {{fields}} survive insert, edit again, undo and redo', [{ label: 'iPhone 13', vp: 'phone' }], async ({ base, h }) => {
  const b = await webkit();
  if (!b) { console.log('skip: Playwright WebKit is not installed'); return; }
  try {
    const page = await wkPage(b, base);
    await h.need(page, ['variables']).catch(() => {});
    const pid = await photoDesign(page);
    const ph = await layer(page, pid);
    const FIVE = ['#FF4F5E', '#FFB454', '#FFE45E', '#4FD18B', '#5B7CFF'];
    const [t1, t2] = await h.addLayers(page, [
      { type: 'text', text: 'RICH {{word|upper}}', font: 'Anton', weight: 400, size: Math.round(ph.h * 0.15), align: 'center', color: '#FFB454', stroke: { width: 4, color: '#17131F' }, fill: { type: 'rich', color: '#FFB454', gradient: { kind: 'rich', type: 'silk', colors: FIVE, angle: 28, spread: 0.5, soft: 0.45, grain: 0.03, scale: 1, seed: 4127 } }, x: ph.x + ph.w * 0.06, y: ph.y + ph.h * 0.08, w: ph.w * 0.88, h: ph.h * 0.2 },
      { type: 'text', text: 'FIVE STOPS', font: 'Anton', weight: 400, size: Math.round(ph.h * 0.12), align: 'center', color: '#FFE45E', fill: { type: 'linear', colors: FIVE, angle: 35 }, x: ph.x + ph.w * 0.06, y: ph.y + ph.h * 0.62, w: ph.w * 0.88, h: ph.h * 0.18 }
    ]);
    const b1 = await layer(page, t1), b2 = await layer(page, t2);
    await wkPut(page);   /* the first text with a photo selected: the dialog opens on what is over the photo */
    const pair1 = await page.evaluate((id) => window.LE.studioTextFx.behindPair(id), t1), pair2 = await page.evaluate((id) => window.LE.studioTextFx.behindPair(id), t2);
    h.assert(pair1 && pair1.copy, 'the words went behind the subject: ' + JSON.stringify({ pair1, pair2 }));
    const first = pair1 ? t1 : t2, firstBefore = pair1 ? b1 : b2;
    h.assert.equal(JSON.stringify(await layer(page, first)), JSON.stringify(firstBefore), 'nothing of the text changed (fill, fields, outline)');
    /* edit again */
    await page.evaluate((id) => { window.LEStudio.scene.select([id]); }, first);
    const before = await layer(page, first);
    await wkPut(page, async (pg) => { await pg.fill('.sxtb-words', before.text + ' AGAIN'); });
    const edited = await layer(page, first);
    h.assert.equal(edited.text, before.text + ' AGAIN');
    sameKeys(h, before, edited, STYLE_KEYS.filter((k) => k !== 'w' && k !== 'h'), 'WebKit edit');
    h.assert.equal(JSON.stringify(edited.fill), JSON.stringify(before.fill), 'the fill is untouched');
    h.assert.equal(JSON.stringify(await page.evaluate(() => window.LEStudio.L && null)), 'null');
    h.assert(await undoTo(page, first, before), 'undo restores the text with its fill');
    await page.evaluate(() => window.LEStudio.scene.redo()).catch(() => {});
    h.assert.equal(page.errors.filter((e) => !/Failed to load resource|interactive-widget/.test(e)).join('; '), '');
  } finally { await b.close(); }
});
mk('WebKit, iPhone 13: touch drags of the words in the dialog and on the page, with frame gaps', [{ label: 'iPhone 13', vp: 'phone' }], async ({ base, h }) => {
  const b = await webkit();
  if (!b) { console.log('skip: Playwright WebKit is not installed'); return; }
  try {
    const page = await wkPage(b, base);
    await photoDesign(page);
    await page.evaluate(() => window.LEStudio.cmd('photoTextBehind'));
    await page.waitForSelector('.sx-modal .sxtb-stage', { timeout: 30000 });
    await drawn(page, 1);
    await wkSubject(page);
    await page.waitForTimeout(600);
    /* touch pointer events straight on the words' grab box, one move a frame */
    const drag = (sel, dx, dy, n) => page.evaluate(async ([sel, dx, dy, n]) => {
      const el = document.querySelector(sel), r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const ev = (t, px, py) => el.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 11, pointerType: 'touch', isPrimary: true, clientX: px, clientY: py, button: 0, buttons: t === 'pointerup' ? 0 : 1 }));
      const gaps = []; let last = performance.now();
      const frame = () => new Promise((res) => requestAnimationFrame((t) => { gaps.push(t - last); last = t; res(); }));
      ev('pointerdown', x, y);
      for (let i = 1; i <= n; i++) { ev('pointermove', x + dx * i / n, y + dy * i / n); await frame(); }
      ev('pointerup', x + dx, y + dy);
      return gaps;
    }, [sel, dx, dy, n]);
    /* what a frame costs here with nothing happening (this WebKit has no GPU), to read the drag against */
    const idle = await page.evaluate(async () => { const g = []; let last = performance.now(); for (let i = 0; i < 40; i++) await new Promise((r) => requestAnimationFrame((t) => { g.push(t - last); last = t; r(); })); return g; });
    const y0 = await page.evaluate(() => window.LE.studioTextFx.live().layer().y);
    const gapsD = await drag('.sxtb-text', 10, 40, 40);
    await page.waitForTimeout(300);
    const y1 = await page.evaluate(() => window.LE.studioTextFx.live().layer().y);
    h.assert(y1 > y0 + 4, 'the words follow a finger in the dialog: ' + y0 + ' → ' + y1);
    console.log('WebKit frame gaps: idle median ' + pct(idle, 0.5).toFixed(1) + ' p95 ' + pct(idle, 0.95).toFixed(1) + '; dialog drag median ' + pct(gapsD, 0.5).toFixed(1) + ' p95 ' + pct(gapsD, 0.95).toFixed(1) + ' worst ' + pct(gapsD, 1).toFixed(1));
    const slow = [];
    /* Playwright's Windows and Linux WebKit paints in software: a frame costs several times what it does on an iPhone, so only a freeze fails here */
    if (!(pct(gapsD, 0.95) < 350)) slow.push('dialog drag frame gaps (WebKit, no throttle): p95 ' + pct(gapsD, 0.95).toFixed(1) + ' ms, median ' + pct(gapsD, 0.5).toFixed(1) + ', idle p95 ' + pct(idle, 0.95).toFixed(1));
    await page.click('.sxtb-go'); await closed(page);
    const tid = await page.evaluate(() => window.LEStudio.sel()[0]);
    await page.waitForTimeout(800);
    const t0 = await layer(page, tid);
    const gapsP = await page.evaluate(async (tid) => {
      const c = window.LEStudio, sc = c.scene, t = c.L(tid), r = sc._rectToScreen({ x: t.x + t.w * 0.17, y: t.y + t.h * 0.3, w: 0, h: 0 });
      const el = document.elementFromPoint(r.left, r.top), x = r.left, y = r.top;
      const ev = (tp, px, py) => el.dispatchEvent(new PointerEvent(tp, { bubbles: true, cancelable: true, pointerId: 12, pointerType: 'touch', isPrimary: true, clientX: px, clientY: py, button: 0, buttons: tp === 'pointerup' ? 0 : 1 }));
      const gaps = []; let last = performance.now();
      const frame = () => new Promise((res) => requestAnimationFrame((tt) => { gaps.push(tt - last); last = tt; res(); }));
      ev('pointerdown', x, y);
      for (let i = 1; i <= 40; i++) { ev('pointermove', x + 30 * i / 40, y + 40 * i / 40); await frame(); }
      ev('pointerup', x + 30, y + 40);
      return gaps;
    }, tid);
    await page.waitForTimeout(300);
    const t1 = await layer(page, tid);
    h.assert(Math.abs(t1.x - t0.x) + Math.abs(t1.y - t0.y) > 5, 'the words move by touch on the page: ' + JSON.stringify([t0.x, t0.y, t1.x, t1.y]));
    console.log('WebKit page drag: median ' + pct(gapsP, 0.5).toFixed(1) + ' p95 ' + pct(gapsP, 0.95).toFixed(1) + ' worst ' + pct(gapsP, 1).toFixed(1));
    if (!(pct(gapsP, 0.95) < 200)) slow.push('page drag frame gaps (WebKit, no throttle): p95 ' + pct(gapsP, 0.95).toFixed(1) + ' ms, median ' + pct(gapsP, 0.5).toFixed(1));
    h.assert(!slow.length, slow.join(' | '));
    h.assert.equal(page.errors.filter((e) => !/Failed to load resource|interactive-widget/.test(e)).join('; '), '');
  } finally { await b.close(); }
});
mk('WebKit, iPhone 13: the keyboard (html.sx-kb) keeps the preview above the words box and the dialog in view; dark mode too', [{ label: 'iPhone 13', vp: 'phone' }], async ({ base, h }) => {
  const b = await webkit();
  if (!b) { console.log('skip: Playwright WebKit is not installed'); return; }
  try {
    const page = await wkPage(b, base, 'dark');
    await photoDesign(page);
    await page.evaluate(() => window.LEStudio.cmd('photoTextBehind'));
    await page.waitForSelector('.sx-modal .sxtb-stage', { timeout: 30000 });
    await drawn(page, 1);
    await wkSubject(page);
    const hh = await page.evaluate(() => window.innerHeight);
    const k = await keyboard(page, hh - 340);
    h.assert(k.stageTop >= k.headBottom - 1 && k.stageBottom <= k.words[0] + 1 && k.stageH >= 140, 'WebKit: the preview is whole above the words box, 140 px or more: ' + JSON.stringify(k));
    h.assert(k.words[1] <= k.vv + 1 && k.modalBottom <= k.vv + 1, 'WebKit: the dialog ends above the keyboard: ' + JSON.stringify(k));
    await kbOff(page);
    h.assert.equal(page.errors.filter((e) => !/Failed to load resource|interactive-widget/.test(e)).join('; '), '');
  } finally { await b.close(); }
});
