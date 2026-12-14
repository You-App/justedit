/* Ready-made look cards for the Looks page (/recipes/studio/) before a photo is open (docs/LOADING.md "Ready-made
   tiles"): every built-in look drawn on its own sample photo by the page's real pipeline in headless Chromium,
   assets/photos/looks/<id>.webp (180 x 135) and <id>@2x.webp (360 x 270), and the LOOK_PICS map written between the
   lookpics:start / lookpics:end marks in assets/js/le-recipes-v2.js (LE.recipes2.lookPics).

   Run after adding or changing a built-in look (tests/tile-pics.test.js fails until you do):
     node scripts/look-samples.js [--quality=0.72] */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const h = require('../tests/lib/harness');

const ROOT = path.resolve(__dirname, '..');
const DEST = path.join(ROOT, 'assets/photos/looks');
const SRC = path.join(ROOT, 'assets/js/le-recipes-v2.js');
const arg = (k, d) => { const a = process.argv.find((x) => x.indexOf('--' + k + '=') === 0); return a ? a.slice(k.length + 3) : d; };
function srcHash(src) { return crypto.createHash('sha1').update(src).digest('hex').slice(0, 8); }
const QUALITY = Number(arg('quality', 0.72));

if (require.main === module) {
(async () => {
  fs.mkdirSync(DEST, { recursive: true });
  const { server, base } = await h.serve();
  const browser = await h.chromium.launch();
  let bytes = 0;
  try {
    const page = await h.open(browser, base, '/recipes/studio/', 'desktop');
    await page.waitForFunction(() => window.LERecipesPage && window.LERecipesPage.lookCard);
    await page.evaluate(() => window.LERecipesPage.moreLooks());
    await page.waitForFunction(() => !!window.LE.looks, null, { timeout: 30000 });
    await page.waitForTimeout(500);
    const ids = await page.evaluate(() => window.LERecipesPage.builtins());
    const map = {};
    for (let n = 0; n < ids.length; n++) {
      const id = ids[n];
      /* Samples in turn along the library, so neighbouring cards show different photos. */
      const out = await page.evaluate(async ([id, q, si]) => {
        try {
          const P = window.LERecipesPage;
          const cv = await P.lookCard(id, si);
          const one = document.createElement('canvas'); one.width = Math.round(cv.width / 2); one.height = Math.round(cv.height / 2);
          const x = one.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cv, 0, 0, one.width, one.height);
          const px = document.createElement('canvas'); px.width = px.height = 1;
          const pc = px.getContext('2d'); pc.imageSmoothingQuality = 'high'; pc.drawImage(one, 0, 0, 1, 1);
          const d = pc.getImageData(0, 0, 1, 1).data;
          const enc = async (c) => { const b = await new Promise((res) => c.toBlob(res, 'image/webp', q)); const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); };
          return { ok: true, src: P.lookSource(id), sid: P.sampleIds()[si], col: [d[0], d[1], d[2]].map((v) => ('0' + v.toString(16)).slice(-2)).join(''), a: await enc(one), b: await enc(cv), w: cv.width, h: cv.height };
        } catch (e) { return { ok: false, err: String(e && e.message || e) }; }
      }, [id, QUALITY, (n + 1) % 6]);
      if (!out.ok) { console.error('  FAIL ' + id + ': ' + out.err); continue; }
      const a = Buffer.from(out.a, 'base64'), b = Buffer.from(out.b, 'base64');
      if (out.w !== 360 || out.h !== 270) console.warn('  ' + id + ': ' + out.w + ' x ' + out.h + ' (expected 360 x 270)');
      fs.writeFileSync(path.join(DEST, id + '.webp'), a);
      fs.writeFileSync(path.join(DEST, id + '@2x.webp'), b);
      bytes += a.length + b.length;
      map[id] = [crypto.createHash('sha1').update(a).update(b).digest('hex').slice(0, 8), out.sid, out.col, srcHash(out.src)];
    }
    fs.readdirSync(DEST).forEach((f) => { if (!map[f.replace(/(@2x)?\.webp$/, '')]) fs.unlinkSync(path.join(DEST, f)); });
    const errs = page.errors.filter((e) => !/favicon/.test(e));
    if (errs.length) console.warn('Console: ' + errs.slice(0, 5).join(' | '));
    const src = fs.readFileSync(SRC, 'utf8');
    const nl = /\r\n/.test(src) ? '\r\n' : '\n';
    const keys = Object.keys(map);
    const body = '  var LOOK_PICS = {' + nl + keys.map((id) => '    ' + JSON.stringify(id) + ': ' + JSON.stringify(map[id])).join(',' + nl) + nl + '  };' + nl;
    const re = /(\/\* lookpics:start \*\/\r?\n)[\s\S]*?([ \t]*\/\* lookpics:end \*\/)/;
    if (!re.test(src)) throw new Error('No lookpics marks in ' + SRC);
    fs.writeFileSync(SRC, src.replace(re, (all, x, y) => x + body + y));
    console.log('Drew ' + keys.length + ' of ' + ids.length + ' look cards (' + Math.round(bytes / 1024) + ' KB).');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
}
module.exports = { srcHash };
