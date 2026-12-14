/* Ready-made tile pictures for galleries whose tiles do not depend on the person's work (docs/LOADING.md "Ready-made
   tiles"): every preset drawn by the real engine in headless Chromium, one file per preset (gradients) or 24 to a sheet (patterns; 4 columns, 2x pixels), and
   the map written between the tilepics:start / tilepics:end marks of the module that shows them.

     gradients  assets/img/tiles/gradients-<n>.webp   one per preset: Background > Gradient and Elements > Gradients show them
                                                      scattered (featured, folds, types), so sheets fetched far more than shown
     patterns   assets/img/tiles/patterns-<n>.webp    Background > Patterns, ready-made grid (le-studio-patterns.js)

   Run after changing the presets or their engines (tests/tile-pics.test.js fails until you do):
     node scripts/tile-pics.js [gradients] [patterns] [--quality=0.8] */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const h = require('../tests/lib/harness');

const ROOT = path.resolve(__dirname, '..');
const DEST = path.join(ROOT, 'assets/img/tiles');
const arg = (k, d) => { const a = process.argv.find((x) => x.indexOf('--' + k + '=') === 0); return a ? a.slice(k.length + 3) : d; };
const QUALITY = Number(arg('quality', 0.8));

const LIBS = {
  /* Gradients scale to any tile shape (the sheet cell is stretched to the tile), so one square cell serves 4:3 and square tiles. */
  gradients: { src: 'assets/js/le-studio-gradients.js', cell: [240, 240], per: 1, q: 0.76 },
  /* Pattern tiles are always 96 x 72 in the ready-made grid. */
  patterns: { src: 'assets/js/le-studio-patterns.js', cell: [192, 144], per: 24 }
};
function srcHash(list) { return crypto.createHash('sha1').update(JSON.stringify(list.map((p) => [p.id, p.spec]))).digest('hex').slice(0, 8); }
const want = process.argv.slice(2).filter((a) => !/^--/.test(a));
const todo = want.length ? want : Object.keys(LIBS);

/* In the page: a data URL of one tile, cw x ch pixels. */
async function drawOne(lib, item, cw, ch) {
  if (lib === 'gradients') {
    const G = window.LE.grad;
    const px = await G.pixelsAsync(item.spec, cw, ch, {});
    return G.pictureUrl(px, cw, ch);
  }
  /* The panel's own thumbnail (thumbSpec), at 96 x 72 CSS px and device pixel ratio 2. */
  return window.LEStudioPatterns.thumbUrl(item.spec, cw / 2, ch / 2);
}

if (require.main === module) {
(async () => {
  fs.mkdirSync(DEST, { recursive: true });
  const { server, base } = await h.serve();
  const browser = await h.chromium.launch();
  try {
    const page = await h.open(browser, base, '/studio/', 'desktop', { deviceScaleFactor: 2 });
    await page.waitForFunction(() => window.LEStudio && window.LE && window.LE.modules);
    await page.evaluate(() => window.LEStudio.useSample());
    await h.need(page, ['background', 'gradients', 'patterns']);
    await page.evaluate(() => window.LE.gradBoot.load(null));
    for (const lib of todo) {
      const L = LIBS[lib];
      if (!L) throw new Error('Unknown library ' + lib);
      const list = await page.evaluate((lb) => lb === 'gradients'
        ? window.LEStudioGradients.tileList()
        : window.LEStudioPatterns.presets().then((l) => l.map((p) => ({ id: p.id, spec: p.spec }))), lib);
      const [cw, ch] = L.cell, PER = L.per, Q = arg('quality', '') ? QUALITY : (L.q || QUALITY);
      const sum = crypto.createHash('sha1');
      let cols = '', bytes = 0;
      const old = fs.readdirSync(DEST).filter((f) => f.indexOf(lib + '-') === 0);
      old.forEach((f) => fs.unlinkSync(path.join(DEST, f)));
      for (let k = 0; k * PER < list.length; k++) {
        const chunk = list.slice(k * PER, (k + 1) * PER);
        const out = await page.evaluate(async ([lb, items, cw, ch, cols, q, src]) => {
          const draw = new Function('return (' + src + ')')();
          const rows = Math.ceil(items.length / cols);
          const sheet = document.createElement('canvas'); sheet.width = cols * cw; sheet.height = rows * ch;
          const x = sheet.getContext('2d');
          const one = document.createElement('canvas'); one.width = one.height = 1;
          const ox = one.getContext('2d', { willReadFrequently: true });
          let colours = '';
          for (let i = 0; i < items.length; i++) {
            const url = await draw(lb, items[i], cw, ch);
            const im = new Image(); im.src = url; await im.decode();
            x.drawImage(im, (i % cols) * cw, Math.floor(i / cols) * ch, cw, ch);
            ox.clearRect(0, 0, 1, 1); ox.imageSmoothingQuality = 'high'; ox.drawImage(im, 0, 0, 1, 1);
            const d = ox.getImageData(0, 0, 1, 1).data;
            colours += [d[0], d[1], d[2]].map((v) => ('0' + v.toString(16)).slice(-2)).join('');
          }
          const b = await new Promise((res) => sheet.toBlob(res, 'image/webp', q));
          const u = new Uint8Array(await b.arrayBuffer()); let s = '';
          for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192));
          return { b64: btoa(s), colours };
        }, [lib, chunk, cw, ch, PER === 1 ? 1 : 4, Q, drawOne.toString()]);
        const buf = Buffer.from(out.b64, 'base64');
        fs.writeFileSync(path.join(DEST, lib + '-' + k + '.webp'), buf);
        sum.update(buf); bytes += buf.length; cols += out.colours;
      }
      /* s: the presets' source (ids and specs), so tests/tile-pics.test.js knows when the pictures are older than the presets. */
      const map = { v: sum.digest('hex').slice(0, 8), s: srcHash(list), n: PER, c: PER === 1 ? 1 : 4, ids: list.map((p) => p.id), k: cols };
      const file = path.join(ROOT, L.src);
      const src = fs.readFileSync(file, 'utf8');
      const nl = /\r\n/.test(src) ? '\r\n' : '\n';
      const re = /(\/\* tilepics:start \*\/\r?\n)[\s\S]*?([ \t]*\/\* tilepics:end \*\/)/;
      if (!re.test(src)) throw new Error('No tilepics marks in ' + L.src);
      fs.writeFileSync(file, src.replace(re, (all, a, b) => a + '  var TILE_PICS = ' + JSON.stringify(map) + ';' + nl + b));
      console.log(lib + ': ' + list.length + ' tiles in ' + Math.ceil(list.length / PER) + ' sheets, ' + Math.round(bytes / 1024) + ' KB');
    }
    const errs = page.errors.filter((e) => !/favicon/.test(e));
    if (errs.length) console.warn('Console: ' + errs.slice(0, 5).join(' | '));
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
}
module.exports = { srcHash };
