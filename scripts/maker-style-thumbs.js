/* Draws the ready-made pictures of a maker's styles with the real maker (headless Chromium):
   assets/img/makers/styles/<maker>/<style>-<size>.webp, one for every style at every size, each style with its own
   sample (words and photo), 216 px wide, a few KB. It writes the STYLE_THUMBS map (maker -> [version, [size ids],
   source hash, first style]) between the style-thumbs:start / style-thumbs:end marks in assets/js/le-studio-makers.js. The style
   picker shows these at once instead of drawing every style, and the big preview shows the chosen one until its real
   drawing is ready (docs/MAKERS.md, "Style pictures").

   Run after changing a listed maker's file, its styles or its sample; tests/makers.test.js fails until you do:
     node scripts/maker-style-thumbs.js [--only=id,id] [--add=id,id]
   Without --add it redraws the makers already in the map; --add puts more makers in it. */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const h = require('../tests/lib/harness');
const { makerSrcHash } = require('./maker-src');

const ROOT = path.resolve(__dirname, '..');
const DEST = path.join(ROOT, 'assets/img/makers/styles');
const SRC = path.join(ROOT, 'assets/js/le-studio-makers.js');
const arg = (k, d) => { const a = process.argv.find((x) => x.indexOf('--' + k + '=') === 0); return a ? a.slice(k.length + 3) : d; };
const ONLY = (arg('only', '') || '').split(',').filter(Boolean);
const ADD = (arg('add', '') || '').split(',').filter(Boolean);
const QUALITY = Number(arg('quality', 0.66));
const WIDTH = 216;

(async () => {
  const { server, base } = await h.serve();
  const browser = await h.chromium.launch();
  let bytes = 0, files = 0, biggest = 0;
  try {
    const page = await h.open(browser, base, '/studio/', 'desktop');
    await page.waitForFunction(() => window.LEStudio && window.LE && window.LE.modules);
    await page.evaluate(() => window.LE.modules.need('makers'));
    await page.waitForFunction(() => window.LEStudioMakers && window.LEStudioMakers.styleCanvas);
    const map = await page.evaluate(() => window.LEStudioMakers.styleThumbs());
    const ids = Object.keys(map).concat(ADD.filter((id) => !map[id])).filter((id) => !ONLY.length || ONLY.indexOf(id) >= 0);
    for (const id of ids) {
      const m = await page.evaluate((id) => window.LE.makers.ready([id]).then(() => { const m = window.LE.makers.get(id); return m && { styles: m.styles.map((s) => s.id), sizes: m.sizes.map((s) => ({ id: s.id, w: s.w, h: s.h })), deps: window.LE.makers.deps(id) }; }), id);
      if (!m) { console.error('  no maker ' + id); delete map[id]; continue; }
      const dir = path.join(DEST, id), all = crypto.createHash('sha1');
      fs.mkdirSync(dir, { recursive: true });
      const keep = {};
      let failed = false;
      for (const st of m.styles) {
        for (const sz of m.sizes) {
          const out = await page.evaluate(async ([id, st, sz, edge, q]) => {
            try {
              const cv = await window.LEStudioMakers.styleCanvas(id, st, sz, edge);
              const blob = await new Promise((res) => cv.toBlob(res, 'image/webp', q));
              const buf = new Uint8Array(await blob.arrayBuffer());
              let s = '';
              for (let i = 0; i < buf.length; i += 8192) s += String.fromCharCode.apply(null, buf.subarray(i, i + 8192));
              return { ok: true, b64: btoa(s) };
            } catch (e) { return { ok: false, err: String(e && e.message || e) }; }
          }, [id, st, sz.id, Math.round(WIDTH * Math.max(sz.w, sz.h) / sz.w), QUALITY]);
          if (!out.ok) { console.error('  FAIL ' + id + ' ' + st + ' ' + sz.id + ': ' + out.err); failed = true; continue; }
          const buf = Buffer.from(out.b64, 'base64'), name = st + '-' + sz.id + '.webp';
          fs.writeFileSync(path.join(dir, name), buf);
          keep[name] = 1; all.update(name); all.update(buf);
          bytes += buf.length; files++; biggest = Math.max(biggest, buf.length);
        }
      }
      /* A style or size that went away leaves no picture behind. */
      fs.readdirSync(dir).forEach((f) => { if (!keep[f]) fs.unlinkSync(path.join(dir, f)); });
      if (failed) { delete map[id]; continue; }   /* one missing picture: the maker draws its cards live */
      map[id] = [all.digest('hex').slice(0, 8), m.sizes.map((s) => s.id), makerSrcHash(ROOT, id, m.deps), m.styles[0]];
    }
    const errs = page.errors.filter((e) => !/favicon/.test(e));
    if (errs.length) console.warn('Console: ' + errs.slice(0, 5).join(' | '));
    const keys = Object.keys(map).sort();
    const src = fs.readFileSync(SRC, 'utf8');
    const nl = /\r\n/.test(src) ? '\r\n' : '\n';
    const body = '  var STYLE_THUMBS = {' + nl + keys.map((id) => '    ' + JSON.stringify(id) + ': ' + JSON.stringify(map[id])).join(',' + nl) + nl + '  };' + nl;
    const re = /(\/\* style-thumbs:start \*\/\r?\n)[\s\S]*?([ \t]*\/\* style-thumbs:end \*\/)/;
    if (!re.test(src)) throw new Error('No style-thumbs:start / style-thumbs:end marks in ' + SRC);
    fs.writeFileSync(SRC, src.replace(re, (all, a, b) => a + body + b));
    console.log('Drew ' + files + ' style pictures for ' + ids.length + ' maker(s): ' + Math.round(bytes / 1024) + ' KB, average ' + (files ? (bytes / files / 1024).toFixed(1) : 0) + ' KB, largest ' + (biggest / 1024).toFixed(1) + ' KB.');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
