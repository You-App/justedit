/* Mini apps, design styles (docs/MINIAPPS.md, "Design styles"): makes every picture under assets/img/mini-styles/ from
   code, and takes screenshots of the styles for review. Our own art: nothing is downloaded.

   node scripts/build-mini-styles.js art                 the textures and brush pictures (paper, marble, ink circle, washes)
   node scripts/build-mini-styles.js previews            the picker pictures, <id>.webp, from the real demo page in each style
   node scripts/build-mini-styles.js                     both
   node scripts/build-mini-styles.js shots <outDir> [--look <id>] [--paper letter] [--orientation landscape] [--decor quiet] [--accent RRGGBB]
                                                         <outDir>/<look>-<paper>-<orientation>-<decor>-p<n>.png, to look at

   The pictures are drawn on a canvas in Chromium (Playwright, already a dependency) from fixed seeds, so a run gives the
   same pictures again. It starts its own server on a free port. */
'use strict';
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const h = require('../tests/lib/harness.js');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'assets', 'img', 'mini-styles');
const LAB = '/scripts/mini/styles.html?idle';

/* ---------- the art (runs in the page) ---------- */
function paint(name) {
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  /* value noise on a lattice that repeats every `per` cells (0: never), and a few octaves of it */
  function noise(seed) {
    const r = rng(seed), tab = new Float32Array(4096);
    for (let i = 0; i < 4096; i++) tab[i] = r();
    const at = (x, y) => tab[((x * 73856093) ^ (y * 19349663)) & 4095];
    const one = (x, y, per) => {
      const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const w = (v) => per ? ((v % per) + per) % per : v;
      const a = at(w(xi), w(yi)), b = at(w(xi + 1), w(yi)), c = at(w(xi), w(yi + 1)), d = at(w(xi + 1), w(yi + 1));
      return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
    };
    return (x, y, oct, per) => { let v = 0, amp = 0.5, sum = 0; for (let o = 0; o < (oct || 4); o++) { v += one(x, y, per) * amp; sum += amp; x *= 2; y *= 2; if (per) per *= 2; amp *= 0.5; } return v / sum; };
  }
  const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  function canvas(w, hgt) { const c = document.createElement('canvas'); c.width = w; c.height = hgt; return c; }
  function out(c, q) { return new Promise((res) => c.toBlob((b) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.readAsDataURL(b); }, 'image/webp', q)); }

  if (name === 'tex-paper') {
    /* warm paper: soft clouds, a little grain, pale and dark fibres. It repeats without a seam. */
    const n = 384, c = canvas(n, n), g = c.getContext('2d'), im = g.createImageData(n, n), d = im.data, cloud = noise(11), grain = rng(5);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = (cloud(x / n * 4, y / n * 4, 4, 4) - 0.5) * 15 + (cloud(x / n * 24, y / n * 24, 2, 24) - 0.5) * 5 + (grain() - 0.5) * 3.2, i = (y * n + x) * 4;
      d[i] = 250.5 + v * 0.9; d[i + 1] = 244.5 + v; d[i + 2] = 231 + v * 1.25; d[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    const r = rng(23);
    g.lineCap = 'round';
    for (let k = 0; k < 420; k++) {
      const x = r() * n, y = r() * n, len = 6 + r() * 30, an = r() * Math.PI * 2, bend = (r() - 0.5) * len * 0.7, dark = r() < 0.55;
      g.strokeStyle = dark ? 'rgba(128,98,52,' + (0.1 + r() * 0.16).toFixed(3) + ')' : 'rgba(255,253,246,' + (0.35 + r() * 0.4).toFixed(3) + ')';
      g.lineWidth = 0.5 + r() * 0.8;
      for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
        const x0 = x + ox * n, y0 = y + oy * n, x1 = x0 + Math.cos(an) * len, y1 = y0 + Math.sin(an) * len;
        g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2 - Math.sin(an) * bend, (y0 + y1) / 2 + Math.cos(an) * bend, x1, y1); g.stroke();
      }
    }
    for (let k = 0; k < 70; k++) { const x = r() * n, y = r() * n, s = 0.4 + r() * 0.8; g.fillStyle = 'rgba(120,88,44,' + (0.08 + r() * 0.14).toFixed(3) + ')'; for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) { g.beginPath(); g.arc(x + ox * n, y + oy * n, s, 0, 7); g.fill(); } }
    return out(c, 0.74);
  }

  if (name === 'tex-marble') {
    /* white marble: a cool cloud, two families of thin grey veins that wander and break up */
    const w = 760, hgt = 1075, c = canvas(w, hgt), g = c.getContext('2d'), im = g.createImageData(w, hgt), d = im.data, f = noise(31), f2 = noise(57), f3 = noise(83);
    for (let y = 0; y < hgt; y++) for (let x = 0; x < w; x++) {
      const u = x / w, v = y / w;
      const wx = f(u * 2.1 + 3, v * 2.1 + 9, 4) - 0.5, wy = f2(u * 2.1 + 17, v * 2.1 + 4, 4) - 0.5;
      const t1 = Math.sin((u * 1.15 + v * 1.9) * Math.PI * 1.35 + 7.5 * f3(u * 1.5 + wx * 0.9, v * 1.5 + wy * 0.9, 5));
      const t2 = Math.sin((u * 2.6 - v * 1.7) * Math.PI * 1.9 + 9 * f(u * 2.6 + wy, v * 2.6 + wx, 5) + 2);
      const m1 = smooth(0.38, 0.62, f2(u * 1.3 + 40, v * 1.3 + 40, 3)), m2 = smooth(0.42, 0.66, f3(u * 1.8 + 70, v * 1.8 + 20, 3));
      const v1 = Math.pow(1 - Math.abs(t1), 16) * (0.35 + 0.65 * m1), v2 = Math.pow(1 - Math.abs(t2), 26) * m2;
      const soft = Math.pow(1 - Math.abs(t1), 3) * 0.5 * m1;
      const cl = f(u * 1.4 + 90, v * 1.4 + 90, 4) - 0.5;
      const dark = v1 * 44 + v2 * 22 + soft * 4.5, i = (y * w + x) * 4;
      d[i] = 251.5 + cl * 9 - dark; d[i + 1] = 251.5 + cl * 9 - dark * 0.99; d[i + 2] = 252.5 + cl * 10 - dark * 0.93; d[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    return out(c, 0.6);
  }

  if (name === 'art-enso' || name === 'art-stroke') {
    /* a loaded brush: many bristles, each with its own ink, running dry towards the end */
    const ring = name === 'art-enso', w = 720, hgt = ring ? 720 : 76, c = canvas(w, hgt), g = c.getContext('2d'), r = rng(ring ? 41 : 67), n1 = noise(ring ? 3 : 8);
    g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, w, hgt);
    g.lineCap = 'round';
    const N = ring ? 110 : 46, steps = ring ? 320 : 170;
    for (let b = 0; b < N; b++) {
      const off = (b + r() * 0.8) / N * 2 - 1, load = 0.25 + 0.75 * r(), centre = 1 - Math.abs(off);
      const end = ring ? 0.7 + 0.3 * Math.min(1, centre * 0.8 + r() * 0.55) : 0.5 + 0.5 * Math.min(1, Math.pow(centre, 0.7) * 0.9 + r() * 0.22);
      const start = (ring ? 0.02 : 0.05) * off * off + r() * 0.008;
      let px = 0, py = 0, have = false;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        let x, y;
        if (ring) {
          const th = (208 + 344 * t) * Math.PI / 180, wd = 74 * (0.78 + 0.5 * Math.exp(-t * 9)) * (1 - 0.66 * Math.pow(t, 1.5));
          const R = 262 * (1 + 0.032 * Math.sin(th + 1.1)) + off * wd / 2 + (n1(b * 0.37, t * 7, 2) - 0.5) * 6;
          x = 360 + Math.cos(th) * R; y = 362 + Math.sin(th) * R * 0.98;
        } else {
          const wd = 60 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.92) ** 0.55), 0.8) * (1 - 0.5 * t);
          x = 12 + 696 * t; y = 37 + 4 * Math.sin(t * 2.6 + 0.4) - 5 * t + off * wd / 2 + (n1(b * 0.41, t * 9, 2) - 0.5) * 3;
        }
        const dry = Math.max(0, t - (ring ? 0.22 : 0.3)) * (ring ? 1.25 : 1.5) * (1.25 - load * 0.75), gate = n1(b * 1.7 + 5, t * (ring ? 6 : 5), 3);
        const on = t >= start && t <= end && gate > dry * 0.9 + 0.08 * (1 - load);
        if (on && have) {
          g.strokeStyle = 'rgba(26,24,23,' + Math.min(0.92, (0.3 + load * 0.6) * (1 - Math.max(0, t - 0.5) * 0.5)).toFixed(3) + ')';
          g.lineWidth = (ring ? 1.7 : 1.5) + load * 1.6;
          g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke();
        }
        px = x; py = y; have = on;
      }
    }
    return out(c, 0.8);
  }

  if (name === 'art-wash-a' || name === 'art-wash-b') {
    /* A watercolour wash as a hole: the picture is white and see-through where the paint is, so a coloured box under it
       shows through in the person's own colour. More see-through at the rim, where paint gathers as it dries. */
    const a = name === 'art-wash-a', w = 560, hgt = a ? 358 : 325, c = canvas(w, hgt), g = c.getContext('2d'), im = g.createImageData(w, hgt), d = im.data;
    const f = noise(a ? 101 : 149), f2 = noise(a ? 113 : 163), f3 = noise(a ? 127 : 173);
    const blobs = a ? [[0.36, 0.4, 0.33, 0.34, 1], [0.66, 0.3, 0.2, 0.2, 0.9], [0.24, 0.7, 0.16, 0.17, 0.85]] : [[0.6, 0.58, 0.34, 0.33, 1], [0.3, 0.68, 0.2, 0.2, 0.9], [0.78, 0.3, 0.15, 0.17, 0.85]];
    const field = (uu, vv, grow) => { let v = -1; for (const b of blobs) { const dx = (uu - b[0]) / (b[2] * grow), dy = (vv - b[1]) / (b[3] * grow); v = Math.max(v, (1 - Math.sqrt(dx * dx + dy * dy)) * b[4]); } return v; };
    const sp = rng(a ? 7 : 19), drops = [];
    for (let k = 0; k < 16; k++) drops.push([0.08 + sp() * 0.84, 0.1 + sp() * 0.8, 0.004 + sp() * sp() * 0.016]);
    for (let y = 0; y < hgt; y++) for (let x = 0; x < w; x++) {
      const u = x / w, v = y / hgt, uu = u + (f(u * 3 + 5, v * 3 + 1, 4) - 0.5) * 0.2, vv = v + (f2(u * 3 + 9, v * 3 + 7, 4) - 0.5) * 0.24;
      const grit = (f3(u * 9, v * 9 * hgt / w, 3) - 0.5) * 0.1;
      /* two layers of paint: a pale first wash, and a smaller, stronger one laid over it */
      const f1 = field(uu, vv, 1.16) + grit, f0 = field(uu + (f3(u * 2 + 50, v * 2, 3) - 0.5) * 0.12, vv + (f(u * 2, v * 2 + 60, 3) - 0.5) * 0.12, 0.86) + grit;
      const border = Math.min(u, v, 1 - u, 1 - v), keep = smooth(0.012, 0.06, border);
      const edge = (fl, wd) => Math.exp(-Math.pow(fl / wd, 2));
      const pool = (f2(u * 4.2 + 30, v * 4.2 + 30, 4) - 0.5), grain = (f(u * 60, v * 60 * hgt / w, 2) - 0.5) * 0.07;
      let pa = smooth(0, 0.014, f1) * (0.3 + edge(f1, 0.03) * 0.22 + pool * 0.16);
      pa += smooth(0, 0.016, f0) * (0.3 + edge(f0, 0.035) * 0.3 + pool * 0.3 + 0.16 * smooth(0, 0.7, f0));
      for (const dr of drops) { const dd = Math.hypot(u - dr[0], (v - dr[1]) * hgt / w) / dr[2]; if (dd < 1.3) pa = Math.max(pa, smooth(1.15, 0.8, dd) * 0.5); }
      const paintA = Math.min(1, Math.max(0, (pa + (pa > 0.02 ? grain : 0)) * keep)), i = (y * w + x) * 4;
      d[i] = 255; d[i + 1] = 255; d[i + 2] = 255; d[i + 3] = Math.round(255 * (1 - paintA));
    }
    g.putImageData(im, 0, 0);
    return out(c, 0.9);
  }
  throw new Error('no such picture: ' + name);
}

/* the page as a small picture: scaled down in steps so the type stays clean */
function shrink(src, w, hgt, max) {
  return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; }).then(async (im) => {
    const ratio = w / hgt, sw = Math.min(im.width, im.height * ratio), sh = sw / ratio;
    let c = document.createElement('canvas'); c.width = Math.round(sw); c.height = Math.round(sh);
    c.getContext('2d').drawImage(im, 0, 0, sw, sh, 0, 0, c.width, c.height);
    while (c.width / 2 >= w) { const n = document.createElement('canvas'); n.width = Math.round(c.width / 2); n.height = Math.round(c.height / 2); const g = n.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, n.width, n.height); c = n; }
    const o = document.createElement('canvas'); o.width = w; o.height = hgt; const g = o.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, w, hgt);
    for (let q = 0.86; q > 0.3; q -= 0.06) {
      const url = await new Promise((r) => o.toBlob((b) => { const f = new FileReader(); f.onload = () => r(String(f.result)); f.readAsDataURL(b); }, 'image/webp', q));
      if (url.length * 0.75 < max || q - 0.06 <= 0.3) return url;
    }
  });
}

const ART = ['tex-paper', 'tex-marble', 'art-enso', 'art-stroke', 'art-wash-a', 'art-wash-b'];
function save(file, dataUrl) { const buf = Buffer.from(dataUrl.split(',')[1], 'base64'); fs.writeFileSync(file, buf); console.log(path.relative(ROOT, file).replace(/\\/g, '/') + '  ' + (buf.length / 1024).toFixed(1) + ' KB'); return buf.length; }

(async () => {
  const args = process.argv.slice(2), mode = args[0] && !args[0].startsWith('--') ? args[0] : 'all';
  const val = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 && args[i + 1] != null ? args[i + 1] : d; };
  if (['all', 'art', 'previews', 'shots'].indexOf(mode) < 0) { console.error('Usage: node scripts/build-mini-styles.js [art | previews | shots <outDir> ...]'); process.exit(2); }
  const { server, base } = await h.serve();
  const browser = await chromium.launch();
  let code = 0;
  try {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 }, deviceScaleFactor: mode === 'shots' ? 1.5 : 2, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    await page.goto(base + LAB, { waitUntil: 'load' });
    await page.waitForFunction(() => window.StylesLab && window.LE && window.LE.mini);
    await page.addScriptTag({ content: 'window.__shrink = ' + shrink.toString() + ';' });
    fs.mkdirSync(OUT, { recursive: true });
    if (mode === 'all' || mode === 'art') {
      for (const name of ART) save(path.join(OUT, name + '.webp'), await page.evaluate(paint, name));
    }
    const ids = await page.evaluate(() => window.LE.mini.STYLES.map((s) => s.id));
    if (mode === 'all' || mode === 'previews') {
      for (const id of ids) {
        await page.evaluate((look) => window.StylesLab.show({ look, compact: true, paper: 'a5', orientation: 'landscape' }), id);
        await page.waitForTimeout(120);
        const png = await page.locator('#pg-1').screenshot();
        const url = await page.evaluate((x) => window.__shrink(x[0], x[1], x[2], x[3]), ['data:image/png;base64,' + png.toString('base64'), 240, 170, 19500]);
        const size = save(path.join(OUT, id + '.webp'), url);
        if (size >= 20000) { console.error('  too big: ' + id); code = 1; }
      }
    }
    if (mode === 'shots') {
      const dir = args[1] && !args[1].startsWith('--') ? path.resolve(args[1]) : null;
      if (!dir) { console.error('Give a folder for the pictures.'); process.exit(2); }
      fs.mkdirSync(dir, { recursive: true });
      const o = { paper: val('paper', 'a4'), orientation: val('orientation', 'portrait'), decor: val('decor', 'full'), accent: val('accent', '') ? '#' + val('accent', '').replace('#', '') : '' };
      for (const id of (val('look', '') ? [val('look', '')] : ids)) {
        const info = await page.evaluate((x) => window.StylesLab.show(x), Object.assign({ look: id }, o));
        await page.waitForTimeout(120);
        for (let n = 1; n <= info.pages; n++) {
          const f = path.join(dir, [id, o.paper, o.orientation, o.decor].join('-') + '-p' + n + '.png');
          await page.locator('#pg-' + n).screenshot({ path: f });
          console.log(f + '  ' + info.ms + ' ms');
        }
      }
    }
    if (errors.length) { console.log('\nconsole errors:\n  ' + errors.join('\n  ')); code = 1; }
  } catch (e) {
    console.error(String(e && e.stack || e));
    code = 1;
  } finally {
    await browser.close();
    server.close();
  }
  process.exit(code);
})();
