/* The template gallery's small pictures and placeholder colours, from the engine's own previews (docs/LOADING.md,
   "Design previews"):
     previews/s/<id>.webp   the 1x card picture, 220 px on the long edge (a few KB); previews/<id>.webp stays the 2x one
     previews/meta.json     id -> [revision, "top colour.bottom colour"]: the card paints these two colours at once
   and writes each template's `bg` into index.json (scripts/build-design-templates.js keeps it from meta.json), then
   rebuilds the catalog. Idempotent: a template is redone only when its revision changed or with --force.
   scripts/render-template-previews.js runs it after drawing. Run alone: node scripts/template-thumbs.js [--force] */
'use strict';
const fs = require('fs');
const path = require('path');
const h = require('../tests/lib/harness');

const ROOT = path.resolve(__dirname, '..');
const GALLERY = path.join(ROOT, 'assets/data/templates/gallery');
const PREV = path.join(GALLERY, 'previews');
const SMALL = path.join(PREV, 's');
const META = path.join(PREV, 'meta.json');
const EDGE = 220, QUALITY = 0.8;
const FORCE = process.argv.indexOf('--force') > 0;

async function run() {
  const index = JSON.parse(fs.readFileSync(path.join(GALLERY, 'index.json'), 'utf8'));
  const revs = JSON.parse(fs.readFileSync(path.join(PREV, 'revs.json'), 'utf8'));
  const meta = fs.existsSync(META) ? JSON.parse(fs.readFileSync(META, 'utf8')) : {};
  fs.mkdirSync(SMALL, { recursive: true });
  const todo = index.templates.filter((t) => fs.existsSync(path.join(PREV, t.id + '.webp')) &&
    (FORCE || !meta[t.id] || meta[t.id][0] !== revs[t.id] || !fs.existsSync(path.join(SMALL, t.id + '.webp'))));
  let bytes = 0;
  if (todo.length) {
    const { server, base } = await h.serve();
    const browser = await h.chromium.launch();
    try {
      const page = await (await browser.newContext()).newPage();
      await page.goto(base + '/404.html');
      for (const t of todo) {
        const out = await page.evaluate(async ([url, edge, q]) => {
          const bmp = await createImageBitmap(await (await fetch(url, { cache: 'no-store' })).blob());
          const r = bmp.width / bmp.height, W = r >= 1 ? edge : Math.round(edge * r), H = r >= 1 ? Math.round(edge / r) : edge;
          const c = document.createElement('canvas'); c.width = W; c.height = H;
          const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, W, H);
          /* The top and bottom fifths, each averaged to one colour. */
          const hexOf = (y0, y1) => { const p = document.createElement('canvas'); p.width = p.height = 1; const px = p.getContext('2d'); px.imageSmoothingQuality = 'high'; px.drawImage(bmp, 0, y0, bmp.width, y1 - y0, 0, 0, 1, 1); const d = px.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]].map((v) => ('0' + v.toString(16)).slice(-2)).join(''); };
          const bg = hexOf(0, Math.ceil(bmp.height / 5)) + '.' + hexOf(Math.floor(bmp.height * 4 / 5), bmp.height);
          const b = await new Promise((res) => c.toBlob(res, 'image/webp', q));
          const u = new Uint8Array(await b.arrayBuffer());
          let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192));
          return { bg, b64: btoa(s) };
        }, ['/assets/data/templates/gallery/previews/' + t.id + '.webp', EDGE, QUALITY]);
        const buf = Buffer.from(out.b64, 'base64');
        fs.writeFileSync(path.join(SMALL, t.id + '.webp'), buf);
        bytes += buf.length;
        meta[t.id] = [revs[t.id] || t.rev, out.bg];
      }
    } finally { await browser.close(); server.close(); }
  }
  const keep = new Set(index.templates.map((t) => t.id));
  Object.keys(meta).forEach((id) => { if (!keep.has(id)) delete meta[id]; });
  fs.readdirSync(SMALL).forEach((f) => { if (!keep.has(f.replace(/\.webp$/, ''))) fs.unlinkSync(path.join(SMALL, f)); });
  const sorted = {}; Object.keys(meta).sort().forEach((k) => { sorted[k] = meta[k]; });
  fs.writeFileSync(META, JSON.stringify(sorted, null, 0) + '\n');
  /* index.json carries the colours (and so does the catalog built from it). */
  let changed = 0;
  index.templates.forEach((t) => { const bg = meta[t.id] && meta[t.id][1]; if (bg && t.bg !== bg) { t.bg = bg; changed++; } });
  if (changed) {
    fs.writeFileSync(path.join(GALLERY, 'index.json'), JSON.stringify(index) + '\n');
    require('./build-template-catalog.js').build();
  }
  console.log('Small pictures: ' + todo.length + ' drawn (' + Math.round(bytes / 1024) + ' KB); colours written for ' + changed + ' templates.');
}
module.exports = { run };
if (require.main === module) run().catch((e) => { console.error(e); process.exit(1); });
