/* Draws every font's name, in its own typeface, as a small picture for the studio's font list (headless Chromium):
   assets/img/font-names/names-<n>.<hash>.png and names-<n>.<hash>@2x.png, 24 names per sheet in the list's order
   (library by rank, then the JustEdit originals), white in 16 opacities (4-bit indexed PNG: a few hundred bytes a name, far smaller than WebP for sharp
   text with alpha) so the list tints them with the theme's text
   colour (CSS mask). It writes the NAMES map between the names:start / names:end marks in assets/js/le-studio-fonts.js.
   The list then shows every name in its look at once, and no font downloads until one is tried or picked
   (docs/FONTS.md "Name pictures").

   Run after adding, removing or renaming a font, or rebuilding the previews (tests/fonts.test.js fails until you do):
     node scripts/font-name-pics.js
   Licences: pictures of a name set in a font are the font's output, which OFL-1.1 and Apache-2.0 allow to share freely;
   the originals are JustEdit's own. */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const h = require('../tests/lib/harness');

const ROOT = path.resolve(__dirname, '..');
const DEST = path.join(ROOT, 'assets/img/font-names');
const SRC = path.join(ROOT, 'assets/js/le-studio-fonts.js');
const arg = (k, d) => { const a = process.argv.find((x) => x.indexOf('--' + k + '=') === 0); return a ? a.slice(k.length + 3) : d; };
const PER = 24;          /* names per sheet: about two screens of the list */
const SIZE = 20;         /* .sf-name font-size (studio-fonts.css) */
const LINE = 24;         /* its line box: 20 px x 1.2 */
const MAXW = 300;        /* css px; longer names are clipped as the text was */

/* A 4-bit indexed PNG from 8-bit alpha: palette white, tRNS 0, 17, ... 255. */
function png(alpha, w, hgt) {
  const zlib = require('zlib');
  const row = Math.ceil(w / 2), raw = Buffer.alloc((row + 1) * hgt);
  for (let y = 0; y < hgt; y++) {
    raw[y * (row + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const v = Math.round(alpha[y * w + x] / 17);
      raw[y * (row + 1) + 1 + (x >> 1)] |= (x & 1) ? v : v << 4;
    }
  }
  const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(hgt, 4); ihdr[8] = 4; ihdr[9] = 3; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const plte = Buffer.alloc(48, 255), trns = Buffer.alloc(16); for (let i = 0; i < 16; i++) trns[i] = i * 17;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('PLTE', plte), chunk('tRNS', trns), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

(async () => {
  const { server, base } = await h.serve();
  const browser = await h.chromium.launch();
  try {
    const page = await h.open(browser, base, '/studio/', 'desktop');
    await page.waitForFunction(() => window.LE && window.LE.fonts && window.LE.fonts.ready && window.LE.modules);
    /* The originals register with the font module's helpers: wait until they are in the list. */
    await page.evaluate(() => window.LE.modules.need('fonts'));
    await page.waitForFunction(() => window.LE.fonts.list({ source: 'justedit' }).length > 0, null, { timeout: 30000 });
    const fams = await page.evaluate(() => window.LE.fonts.ready().then(() => window.LE.fonts.list().map((f) => ({ family: f.family, orig: f.source === 'justedit', lic: f.license || '' }))));
    /* Library first, then originals, each in list order, so a sheet holds neighbours. */
    const groups = [fams.filter((f) => !f.orig), fams.filter((f) => f.orig)];
    const chunks = [];
    groups.forEach((g) => { for (let i = 0; i < g.length; i += PER) chunks.push(g.slice(i, i + PER)); });
    const bad = fams.filter((f) => !f.orig && !/^(OFL|Apache|MIT|BSD|ISC)/i.test(f.lic));
    if (bad.length) console.warn('Skipped for their licence: ' + bad.map((f) => f.family + ' (' + f.lic + ')').join(', '));
    fs.mkdirSync(DEST, { recursive: true });
    fs.readdirSync(DEST).forEach((f) => { if (/^names-/.test(f)) fs.unlinkSync(path.join(DEST, f)); });
    const sheets = [], map = {};
    let bytes = 0;
    for (let n = 0; n < chunks.length; n++) {
      const list = chunks[n].filter((f) => bad.indexOf(f) < 0).map((f) => f.family);
      const out = await page.evaluate(async ([list, o]) => {
        const faces = [];
        for (const fam of list) {
          let css = null;
          try { css = await window.LE.fonts.preview(fam); } catch (e) { css = null; }
          if (css) { try { await document.fonts.load(o.SIZE + 'px ' + css, fam); } catch (e) { /* drawn in the fallback */ } }
          faces.push(css ? css + ', system-ui, sans-serif' : 'system-ui, sans-serif');
        }
        const m = document.createElement('canvas').getContext('2d');
        const ws = list.map((fam, i) => { m.font = o.SIZE + 'px ' + faces[i]; return Math.min(o.MAXW, Math.ceil(m.measureText(fam).width) + 2); });
        const W = Math.max.apply(null, ws), H = o.LINE * list.length;
        const draw = (k) => {
          const c = document.createElement('canvas'); c.width = W * k; c.height = H * k;
          const x = c.getContext('2d'); x.fillStyle = '#fff'; x.scale(k, k);
          list.forEach((fam, i) => {
            x.save(); x.beginPath(); x.rect(0, i * o.LINE, W, o.LINE); x.clip();
            x.font = o.SIZE + 'px ' + faces[i];
            const t = x.measureText(fam);
            const asc = t.fontBoundingBoxAscent || o.SIZE * 0.8, desc = t.fontBoundingBoxDescent || o.SIZE * 0.2;
            /* As CSS places a line: the font's ascent + descent centred in the 24 px line box. */
            x.fillText(fam, 0, i * o.LINE + (o.LINE - (asc + desc)) / 2 + asc);
            x.restore();
          });
          return c;
        };
        /* The alpha channel only: Node packs it as a 16-level indexed PNG (white, 16 opacities). */
        const enc = async (c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; const u = new Uint8Array(c.width * c.height); for (let i = 0; i < u.length; i++) u[i] = d[i * 4 + 3]; let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); };
        return { W, H, ws, a: await enc(draw(1)), b: await enc(draw(2)) };
      }, [list, { SIZE, LINE, MAXW }]);
      const a = png(Buffer.from(out.a, 'base64'), out.W, out.H), b = png(Buffer.from(out.b, 'base64'), out.W * 2, out.H * 2);
      const hash = crypto.createHash('sha1').update(a).update(b).digest('hex').slice(0, 8);
      fs.writeFileSync(path.join(DEST, 'names-' + n + '.' + hash + '.png'), a);
      fs.writeFileSync(path.join(DEST, 'names-' + n + '.' + hash + '@2x.png'), b);
      bytes += a.length + b.length;
      sheets.push([hash, out.W, list.length]);
      list.forEach((fam, i) => { map[fam] = [n, i, out.ws[i]]; });
      console.log('  sheet ' + n + ': ' + list.length + ' names, ' + a.length + ' + ' + b.length + ' bytes');
    }
    const src = fs.readFileSync(SRC, 'utf8');
    const nl = /\r\n/.test(src) ? '\r\n' : '\n';
    const body = '  var NAMES = {' + nl + '    line: ' + LINE + ',' + nl + '    sheets: ' + JSON.stringify(sheets) + ',' + nl +
      '    f: {' + nl + Object.keys(map).map((k) => '      ' + JSON.stringify(k) + ': ' + JSON.stringify(map[k])).join(',' + nl) + nl + '    }' + nl + '  };' + nl;
    const re = /(\/\* names:start \*\/\r?\n)[\s\S]*?([ \t]*\/\* names:end \*\/)/;
    if (!re.test(src)) throw new Error('No names:start / names:end marks in ' + SRC);
    fs.writeFileSync(SRC, src.replace(re, (all, x, y) => x + body + y));
    console.log('Drew ' + Object.keys(map).length + ' names on ' + sheets.length + ' sheets (' + Math.round(bytes / 1024) + ' KB, 1x and 2x).');
    const errs = page.errors.filter((e) => !/favicon/.test(e));
    if (errs.length) console.warn('Console: ' + errs.slice(0, 5).join(' | '));
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
