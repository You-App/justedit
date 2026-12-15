/* Ready-made pictures for the tools' preview tiles (docs/LOADING.md "Tool previews"): each ready-made look drawn once by the
   tool's own engine in headless Chromium, saved as a small WebP, and the map (id -> [picture hash, average colour]) written
   between the previewpics:start / previewpics:end marks of the module that shows them. A tool then shows <img> tiles at once
   instead of drawing every look on the device; a picture that is missing or fails to load falls back to the live drawing.

     gradients  assets/img/previews/gradients/<id>.webp   256 x 192, the 35 ready-made gradients of the Gradient studio
                                                          (/gradient-maker/studio/) and the quick maker (/gradient-maker/);
                                                          map in le-grad-editor.js (LEGradEditor.looks, LEGradEditor.lookPic)
     shapes     assets/img/previews/shapes/<id>.webp      240 on the long edge, transparent, every preset and style mix of the
                                                          Shape studio (page and Design Studio dialog) and Elements > Shapes >
                                                          Shapes from maths; map in le-shape-studio.js (LEShapePics)
     wordart    assets/img/previews/wordart/<style>-<id>.webp   280 on the long edge, every ready-made look of the Word art
                                                          studio's styles (Rebus keeps its own poster pictures); map in
                                                          le-wordart-studio.js
     charts     assets/img/previews/charts/<type>.webp    360 x 240, Chart > Try one with example data (theme Clean, no brand
                                                          kit); map in le-studio-charts.js
     patterns   assets/img/previews/patterns/<id>.webp    240 x 180, the pattern maker's ready-made looks ("Made from our
                                                          icons", in its library and in Background > Patterns); map in
                                                          le-pattern-maker.js

   The pictures sit outside the on-demand folders, so the offline worker keeps them with the rest of the editor.
   Run after changing a library's looks or the engine that draws them (tests/preview-pics.test.js fails until you do):
     node scripts/preview-pics.js [gradients] [shapes] [wordart] [charts] [patterns] [--quality=0.76] */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const h = require('../tests/lib/harness');

const ROOT = path.resolve(__dirname, '..');
const arg = (k, d) => { const a = process.argv.find((x) => x.indexOf('--' + k + '=') === 0); return a ? a.slice(k.length + 3) : d; };

const LIBS = {
  gradients: { page: '/gradient-maker/studio/', src: 'assets/js/le-grad-editor.js', dir: 'assets/img/previews/gradients', q: 0.76 },
  shapes: { page: '/svg-shape-generator/studio/', src: 'assets/js/le-shape-studio.js', dir: 'assets/img/previews/shapes', q: 0.8 },
  wordart: { page: '/studio/', src: 'assets/js/le-wordart-studio.js', dir: 'assets/img/previews/wordart', q: 0.78 },
  charts: { page: '/studio/', src: 'assets/js/le-studio-charts.js', dir: 'assets/img/previews/charts', q: 0.82 },
  patterns: { page: '/studio/', src: 'assets/js/le-pattern-maker.js', dir: 'assets/img/previews/patterns', q: 0.8 }
};
/* s: what the pictures were made from (ids and specs), so tests/preview-pics.test.js knows when they are older than the looks. */
function srcHash(list) { return crypto.createHash('sha1').update(JSON.stringify(list.map((p) => [p.id, p.spec]))).digest('hex').slice(0, 8); }

/* In the page: the list of looks of a library, [{ id, spec }]. */
async function listOf(page, lib) {
  if (lib === 'gradients') {
    await page.waitForFunction(() => window.LEGradEditor && window.LE && window.LE.grad);
    return page.evaluate(() => window.LEGradEditor.looks(window.LE.grad).map((p) => ({ id: p.id, spec: p.spec })));
  }
  if (lib === 'shapes') {
    await page.waitForFunction(() => window.LE && window.LE.shapes && window.LEShapePics);
    return page.evaluate(() => window.LEShapePics.list());
  }
  await page.waitForFunction(() => window.LEStudio && window.LE && window.LE.modules);
  if (lib === 'wordart') {
    await h.need(page, ['wordartstudio']);
    return page.evaluate(() => {
      const W = window.LE.wordart;
      return Promise.all(W.catalog.filter((c) => c.id !== 'rebus').map((c) => W.load(c.id))).then((defs) => {
        const out = [];
        defs.forEach((def) => def.presets.forEach((p) => out.push({ id: def.id + '-' + p.id, spec: W.presetSpec(def, p.id) })));
        return out;
      });
    });
  }
  if (lib === 'patterns') {
    await h.need(page, ['patternmaker']);
    return page.evaluate(() => window.LE.patternMaker.sets().then((d) => d.gallery.map((g) => ({ id: g.id, spec: g }))));
  }
  await h.need(page, ['charts']);
  return page.evaluate(() => window.LE.charts.types().map((t) => ({ id: t.id, spec: window.LE.charts.sample(t.id, 'clean') })));
}

/* In the page: one picture as a canvas, for a library and one item. */
async function drawOne(lib, item) {
  const toCanvas = (src, w, hh) => new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => { const c = document.createElement('canvas'); c.width = w; c.height = hh; c.getContext('2d').drawImage(im, 0, 0, w, hh); res(c); };
    im.onerror = () => rej(new Error('The picture did not draw.'));
    im.src = src;
  });
  if (lib === 'gradients') {
    const G = window.LE.grad, w = 256, hh = 192;
    const px = await G.pixelsAsync(item.spec, w, hh, {});
    const url = await G.pictureUrl(px, w, hh);
    try { return await toCanvas(url, w, hh); } finally { URL.revokeObjectURL(url); }
  }
  if (lib === 'shapes') {
    const svg = window.LEShapePics.svg(item.spec), m = /viewBox="[-\d.]+ [-\d.]+ ([\d.]+) ([\d.]+)"/.exec(svg);
    const vw = m ? +m[1] : 1, vh = m ? +m[2] : 1, k = 240 / Math.max(vw, vh);
    const cv = await toCanvas('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg), Math.max(1, Math.round(vw * k)), Math.max(1, Math.round(vh * k)));
    if (!item.bg) return cv;
    /* flat on the colour the tile shows under it: far smaller than a transparent picture of thin lines */
    const flat = document.createElement('canvas'); flat.width = cv.width; flat.height = cv.height;
    const x = flat.getContext('2d'); x.fillStyle = item.bg; x.fillRect(0, 0, flat.width, flat.height); x.drawImage(cv, 0, 0);
    return flat;
  }
  if (lib === 'wordart') {
    const cv = await window.LE.wordart.render(item.spec, { size: 280, fast: true });
    return cv;
  }
  if (lib === 'patterns') {
    const PM = window.LE.patternMaker, d = await PM.sets(), node = document.createElement('i');
    document.body.appendChild(node);
    try {
      await PM.paintLook(window.LEStudio, node, PM.specOfLook(item.spec, d.sets), 240, 180);
      const m = /url\("?(.*?)"?\)$/.exec(node.style.backgroundImage);
      if (!m) throw new Error('The look did not draw.');
      return await toCanvas(m[1], 240, 180);
    } finally { node.remove(); }
  }
  return window.LEStudioCharts.thumb(item.spec, 360, 240);
}

if (require.main === module) {
(async () => {
  const want = process.argv.slice(2).filter((a) => !/^--/.test(a));
  const todo = want.length ? want : Object.keys(LIBS);
  const { server, base } = await h.serve();
  const browser = await h.chromium.launch();
  try {
    for (const lib of todo) {
      const L = LIBS[lib];
      if (!L) throw new Error('Unknown library ' + lib);
      const Q = Number(arg('quality', L.q));
      const page = await h.open(browser, base, L.page, 'desktop', { deviceScaleFactor: 1 });
      if (lib === 'charts' || lib === 'patterns') { await page.waitForFunction(() => window.LEStudio && window.LEStudio.scene); await page.evaluate(() => window.LEStudio.useSample()); }
      const list = await listOf(page, lib);
      const dir = path.join(ROOT, L.dir);
      fs.mkdirSync(dir, { recursive: true });
      const map = {};
      let bytes = 0, biggest = 0;
      for (const item of list) {
        const out = await page.evaluate(async ([lb, it, q, src]) => {
          try {
            const draw = new Function('return (' + src + ')')();
            const cv = await draw(lb, it);
            const one = document.createElement('canvas'); one.width = one.height = 1;
            const ox = one.getContext('2d', { willReadFrequently: true });
            ox.imageSmoothingQuality = 'high'; ox.fillStyle = '#ffffff';
            if (lb === 'gradients' || lb === 'charts' || lb === 'patterns') ox.fillRect(0, 0, 1, 1);
            ox.drawImage(cv, 0, 0, 1, 1);
            const d = ox.getImageData(0, 0, 1, 1).data;
            /* a transparent picture (shapes, word art) keeps no colour under it: the tile's own background shows */
            const colour = d[3] < 200 ? '' : '#' + [d[0], d[1], d[2]].map((v) => ('0' + v.toString(16)).slice(-2)).join('');
            const b = await new Promise((res) => cv.toBlob(res, 'image/webp', q));
            const u = new Uint8Array(await b.arrayBuffer()); let s = '';
            for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192));
            return { ok: true, b64: btoa(s), colour, w: cv.width, h: cv.height };
          } catch (e) { return { ok: false, err: String(e && e.message || e) }; }
        }, [lib, item, Q, drawOne.toString()]);
        if (!out.ok) { console.error('  FAIL ' + lib + ' ' + item.id + ': ' + out.err); continue; }
        const buf = Buffer.from(out.b64, 'base64');
        fs.writeFileSync(path.join(dir, item.id + '.webp'), buf);
        bytes += buf.length; biggest = Math.max(biggest, buf.length);
        /* [picture hash, colour under it (shapes: the flat backdrop colour; others: the average), width, height] */
        map[item.id] = [crypto.createHash('sha1').update(buf).digest('hex').slice(0, 8), lib === 'shapes' ? (item.bg || '') : out.colour, out.w, out.h];
      }
      /* pictures of looks that went away (after drawing: the page may still be showing the old ones) */
      fs.readdirSync(dir).filter((f) => /\.webp$/.test(f) && !map[f.slice(0, -5)]).forEach((f) => fs.unlinkSync(path.join(dir, f)));
      const errs = page.errors.filter((e) => !/favicon/.test(e));
      if (errs.length) console.warn('Console: ' + errs.slice(0, 5).join(' | '));
      await page.context().close();
      const file = path.join(ROOT, L.src);
      const src = fs.readFileSync(file, 'utf8');
      const nl = /\r\n/.test(src) ? '\r\n' : '\n';
      const re = /(\/\* previewpics:start \*\/\r?\n)[\s\S]*?([ \t]*\/\* previewpics:end \*\/)/;
      if (!re.test(src)) throw new Error('No previewpics marks in ' + L.src);
      const body = JSON.stringify({ s: srcHash(list), p: map });
      fs.writeFileSync(file, src.replace(re, (all, a, b) => a + '  var PREVIEW_PICS = ' + body + ';' + nl + b));
      console.log(lib + ': ' + Object.keys(map).length + ' of ' + list.length + ' pictures, ' + Math.round(bytes / 1024) + ' KB (largest ' + (biggest / 1024).toFixed(1) + ' KB)');
    }
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
}
module.exports = { srcHash, LIBS };
