'use strict';
/* Mini apps, design styles (docs/MINIAPPS.md, "Design styles"): the catalogue, the pictures, a page in every style
   (scripts/mini/styles.html draws the demo app, scripts/mini/styles-demo.js), what `clean` keeps, and that an app with
   no style is untouched. The studio's own picture of a page includes the decoration (scripts/mini/styles-studio.html). */
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const DIR = path.join(ROOT, 'assets', 'img', 'mini-styles');
const LAB = '/scripts/mini/styles.html?idle';
const NEED = ['colour-pop', 'editorial', 'comic', 'gradient', 'japanese', 'origami', 'minimal', 'paper', 'marble'];
const cases = {};

async function lab(browser, base, h) {
  const page = await h.open(browser, base, LAB, 'desktop');
  await page.waitForFunction(() => window.StylesLab && window.LE && window.LE.mini);
  return page;
}
/* Runs in the page: draws the demo in a style and measures it. */
function measure(o) {
  const M = window.LE.mini;
  return window.StylesLab.show(o).then(() => {
    const pages = [...document.querySelectorAll('#out .mp-page')], st = M.style(o.look), out = { n: pages.length, bad: [] };
    pages.forEach((pg, i) => {
      const r = pg.getBoundingClientRect(), tag = 'page ' + (i + 1) + ': ';
      if (pg.scrollHeight > pg.clientHeight + 1 || pg.scrollWidth > pg.clientWidth + 1) out.bad.push(tag + 'content is larger than the page');
      pg.querySelectorAll('.mp-body').forEach((b) => { if (M.over(b)) out.bad.push(tag + 'a body overflows'); });
      const mm = r.width / Number(pg.style.getPropertyValue('--mp-w'));
      const decor = pg.querySelector(':scope > .mp-decor');
      if ((o.decor || 'full') === 'none') { if (decor) out.bad.push(tag + 'decor none still has a layer'); }
      else if (!decor) out.bad.push(tag + 'no decoration layer');
      else {
        if (decor !== pg.lastElementChild && getComputedStyle(decor).zIndex !== '-1') out.bad.push(tag + 'the layer is not behind the content');
        if (getComputedStyle(decor).pointerEvents !== 'none') out.bad.push(tag + 'the layer takes clicks');
        const safe = decor.querySelector('.mp-decor-safe');
        if (safe) { const q = safe.getBoundingClientRect(); if (Math.abs(q.left - r.left - 8 * mm) > 1 || Math.abs(r.bottom - q.bottom - 8 * mm) > 1 || getComputedStyle(safe).overflow !== 'hidden') out.bad.push(tag + 'the motifs are not held 8 mm inside'); }
        decor.querySelectorAll('img').forEach((im) => { if (!im.complete || !im.naturalWidth) out.bad.push(tag + 'a picture did not load: ' + im.getAttribute('src')); if (new URL(im.src).origin !== location.origin) out.bad.push(tag + 'a picture from another site'); });
        if (decor.querySelector('[id], script, style, foreignObject, filter, mask, clipPath')) out.bad.push(tag + 'the layer holds an id, a filter, a mask or a clip path');
        decor.querySelectorAll('*').forEach((n) => { const cs = getComputedStyle(n); if (cs.filter !== 'none' || cs.mixBlendMode !== 'normal' || (cs.backdropFilter && cs.backdropFilter !== 'none') || cs.position === 'fixed' || cs.position === 'sticky' || cs.animationName !== 'none') out.bad.push(tag + 'a banned style on ' + n.tagName); });
      }
      /* the text never sits outside the printable area */
      const body = pg.querySelector('.mp-body').getBoundingClientRect();
      if (body.left - r.left < 8 * mm - 1 || r.right - body.right < 8 * mm - 1 || body.top - r.top < 8 * mm - 1) out.bad.push(tag + 'the body is closer than 8 mm to the edge');
      const cs = getComputedStyle(pg);
      if (!pg.classList.contains('mp-look') || !pg.classList.contains('mp-look-' + o.look)) out.bad.push(tag + 'the style classes are missing');
      ['--mp-head-font', '--mp-body-font', '--mp-hand-font', '--mp-paper', '--mp-ink', '--mp-muted', '--mp-soft', '--mp-line', '--mp-accent'].forEach((v) => { if (!cs.getPropertyValue(v).trim()) out.bad.push(tag + v + ' is not set'); });
      if (M.contrast(cs.getPropertyValue('--mp-ink').trim(), cs.getPropertyValue('--mp-paper').trim()) < 7) out.bad.push(tag + 'the ink is too pale for the paper');
      if (cs.getPropertyValue('--mp-accent').trim().toUpperCase() !== (o.accent || st.palette.accent).toUpperCase()) out.bad.push(tag + 'the accent is not the one asked for');
    });
    const first = pages[0];
    out.h1 = getComputedStyle(first.querySelector('.mp-h1')).fontFamily;
    out.body = getComputedStyle(first).fontFamily;
    out.fonts = [st.fonts.head, st.fonts.body].concat(st.fonts.hand ? [st.fonts.hand] : []).map((f) => f[0] + ':' + document.fonts.check(f[1] + ' 16px "' + f[0] + '"'));
    return out;
  });
}

cases['catalogue: the styles the contract names, each complete, with a small ready-made preview'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const list = await page.evaluate(() => window.LE.mini.STYLES);
  NEED.forEach((id) => h.assert(list.some((s) => s.id === id), 'the style ' + id + ' is in LE.mini.STYLES'));
  const fam = await page.evaluate(() => window.LE.fonts.list().map((f) => f.family));
  list.forEach((s) => {
    h.assert(/^[a-z][a-z-]{2,20}$/.test(s.id) && s.name && s.group && s.note && s.note.indexOf('—') < 0, s.id + ': id, name, group and a plain note');
    h.assert(s.ink === 'light' || s.ink === 'colour', s.id + ': ink is light or colour');
    ['paper', 'ink', 'muted', 'accent', 'soft', 'line'].forEach((k) => h.assert(/^#[0-9A-F]{6}$/.test(s.palette[k]), s.id + ': palette.' + k));
    ['head', 'body'].concat(s.fonts.hand ? ['hand'] : []).forEach((k) => h.assert(Array.isArray(s.fonts[k]) && fam.indexOf(s.fonts[k][0]) >= 0 && s.fonts[k][1] >= 100, s.id + ': fonts.' + k + ' is a face of the font library (' + s.fonts[k] + ')'));
    const f = path.join(ROOT, s.preview);
    h.assert(fs.existsSync(f), s.id + ': the preview picture exists');
    const buf = fs.readFileSync(f);
    h.assert(buf.length < 20000, s.id + ': the preview is under 20 KB (' + buf.length + ')');
    h.assert(buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP', s.id + ': the preview is a WebP');
  });
  fs.readdirSync(DIR).filter((n) => /^(tex|art)-/.test(n)).forEach((n) => h.assert(fs.statSync(path.join(DIR, n)).size < 60000, n + ' is under 60 KB'));
  const dims = await page.evaluate((src) => new Promise((res) => { const im = new Image(); im.onload = () => res([im.naturalWidth, im.naturalHeight]); im.src = src; }), '/' + list[0].preview);
  h.assert.equal(dims.join('x'), '240x170', 'a preview is 240 by 170');
  h.assert.noErrors(page);
};

cases['every style: a page that stays inside its paper, with its faces, variables and decoration'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const ids = await page.evaluate(() => window.LE.mini.STYLES.map((s) => s.id));
  for (const id of ids) {
    const r = await page.evaluate(measure, { look: id });
    h.assert.equal(r.bad.join('; '), '', id);
    h.assert(r.n >= 1, id + ': makes a page');
    h.assert(r.fonts.every((f) => /:true$/.test(f)), id + ': its faces are loaded (' + r.fonts.join(', ') + ')');
    const st = await page.evaluate((i) => window.LE.mini.style(i), id);
    h.assert(r.h1.indexOf(st.fonts.head[0]) >= 0, id + ': .mp-h1 is set in the head face');
    h.assert(r.body.indexOf(st.fonts.body[0]) >= 0, id + ': the page is set in the body face');
  }
  h.assert.noErrors(page);
};

cases['every style: US Letter sideways, the light decoration, no decoration, and another accent'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const ids = await page.evaluate(() => window.LE.mini.STYLES.map((s) => s.id));
  for (const id of ids) {
    for (const o of [{ paper: 'letter', orientation: 'landscape', decor: 'quiet' }, { paper: 'a5', decor: 'none' }, { paper: 'letter', accent: '#0F766E' }, { paper: 'a4', orientation: 'landscape' }]) {
      const r = await page.evaluate(measure, Object.assign({ look: id }, o));
      h.assert.equal(r.bad.join('; '), '', id + ' ' + JSON.stringify(o));
    }
    const paper = await page.evaluate((i) => window.StylesLab.show({ look: i, decor: 'quiet' }).then(() => document.querySelector('#out .mp-page').style.getPropertyValue('--mp-paper')), id);
    h.assert.equal(paper, '#FFFFFF', id + ': the light decoration is on white paper');
  }
  h.assert.noErrors(page);
};

cases['every style: Hindi, a very long title and empty text stay on the page'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const ids = await page.evaluate(() => window.LE.mini.STYLES.map((s) => s.id));
  const long = 'The quick brown fox jumps over the lazy dog and keeps running through the long grass until the sun goes down behind the hills';
  for (const id of ids) {
    let r = await page.evaluate(measure, { look: id, title: 'विज्ञान इकाई परीक्षा', second: 'कक्षा सात, दूसरा सत्र', label: 'कक्षा 7', note: 'हर प्रश्न को दो बार पढ़ें।' });
    h.assert.equal(r.bad.join('; '), '', id + ' in Hindi');
    const wide = await page.evaluate(() => { const n = document.querySelector('#out .mp-h1'), r = document.createRange(); r.selectNodeContents(n); return r.getBoundingClientRect().width; });
    h.assert(wide > 60, id + ': the Hindi title is drawn (' + Math.round(wide) + ' px wide)');
    r = await page.evaluate(measure, { look: id, title: long + ' ' + long, label: long, note: long + ' ' + long, paper: 'a5' });
    h.assert.equal(r.bad.join('; '), '', id + ' with long text');
  }
  h.assert.noErrors(page);
};

cases['the same spec gives the same page, twice, in every style'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const res = await page.evaluate(() => {
    const M = window.LE.mini, html = (r) => r.pages.map((p) => p.outerHTML).join('\n');
    return M.STYLES.reduce((job, s) => job.then((out) => {
      const spec = window.StylesLab.spec({ look: s.id });
      return M.render('styledemo', spec).then((a) => M.render('styledemo', spec).then((b) => { out.push([s.id, html(a) === html(b), html(a).length]); return out; }));
    }), Promise.resolve([]));
  });
  res.forEach((r) => { h.assert(r[1], r[0] + ': two renders are the same markup'); h.assert(r[2] < 400000, r[0] + ': the markup of a page is not huge (' + r[2] + ')'); });
  h.assert.noErrors(page);
};

cases['clean keeps only the looks an app allows; lookFonts and lookPatch'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const r = await page.evaluate(() => {
    const M = window.LE.mini, base = { defaults: { paper: 'a4', accent: '#3D4DB7', title: 'x' }, templates: [], controls: [], render: () => [] };
    const some = M.define(Object.assign({}, base, { id: 'looksome', dev: true, styles: ['paper', 'minimal', 'nonsense'], defaults: Object.assign({}, base.defaults), onLook: (spec, st) => ({ title: st ? st.name : 'own', look: 'comic' }) }));
    const none = M.define(Object.assign({}, base, { id: 'looknone', dev: true, defaults: Object.assign({ look: 'band' }, base.defaults) }));
    const all = M.get('styledemo');
    return {
      added: some.defaults.look, list: M.styles(some).map((s) => s.id), noneList: M.styles(none).length,
      keep: M.clean(some, { look: 'paper' }).look, drop: M.clean(some, { look: 'comic' }).look, junk: M.clean(some, { look: 7 }).look, bad: M.clean(some, { look: 'nonsense' }).look,
      own: M.clean(none, { look: 'anything' }).look,
      every: M.STYLES.every((s) => M.clean(all, { look: s.id }).look === s.id), twice: JSON.stringify(M.clean(all, M.clean(all, { look: 'comic' }))) === JSON.stringify(M.clean(all, { look: 'comic' })),
      fonts: M.lookFonts({ look: 'japanese' }), noFonts: M.lookFonts({ look: '' }).length + M.lookFonts({}).length,
      patch: M.lookPatch(some, M.clean(some, {}), 'paper'), off: M.lookPatch(some, M.clean(some, {}), ''), refused: M.lookPatch(some, M.clean(some, {}), 'comic')
    };
  });
  h.assert.equal(r.added, '', 'styles adds the key look, empty by default');
  h.assert.equal(r.list.join(','), 'minimal,paper', 'only known ids from the list, in the catalogue order');
  h.assert.equal(r.noneList, 0, 'an app without styles offers none');
  h.assert.equal(r.keep, 'paper', 'an allowed look is kept');
  h.assert.equal(r.drop + '|' + r.junk + '|' + r.bad, '||', 'a look that is not allowed, not a string or unknown is dropped');
  h.assert.equal(r.own, 'anything', 'an app without styles keeps its own key called look');
  h.assert(r.every && r.twice, 'styles: true keeps every style, and clean twice changes nothing');
  h.assert.equal(JSON.stringify(r.fonts), JSON.stringify([['Cormorant Garamond', 600], ['Mulish', 400], ['Mulish', 700], ['Caveat', 500]]), 'lookFonts: head, body, body bold, hand');
  h.assert.equal(r.noFonts, 0, 'lookFonts with no look is empty');
  h.assert.equal(JSON.stringify(r.patch), JSON.stringify({ look: 'paper', accent: '#A4532A', title: 'Paper' }), 'lookPatch: the look, its accent and what onLook adds (never another look)');
  h.assert.equal(JSON.stringify(r.off), JSON.stringify({ look: '', title: 'own' }), 'lookPatch with no style takes the look off');
  h.assert.equal(r.refused.look, '', 'lookPatch refuses a style the app does not allow');
  h.assert.noErrors(page);
};

cases['a page with no look is as before: same markup, and the style files are not fetched'] = async ({ browser, base, h }) => {
  const page = await h.open(browser, base, LAB, 'desktop');
  await page.waitForFunction(() => window.StylesLab);
  const urls = [];
  page.on('request', (q) => urls.push(q.url()));
  const r = await page.evaluate(() => {
    const M = window.LE.mini;
    return M.render('styledemo', { look: '' }).then((a) => {
      const pg = a.pages[0], plain = M.page(a.paper, { cls: 'mp-styledemo', pad: 14, accent: a.spec.accent });
      const open = (n) => n.outerHTML.slice(0, n.outerHTML.indexOf('>') + 1).replace(/ data-page="\d+"/, '');
      return { same: open(pg) === open(plain), tag: open(pg), env: null, decor: !!pg.querySelector('.mp-decor'), look: pg.className, files: !!document.querySelector('script[src*="le-mini-styles"], link[href*="mini-styles.css"]'), kids: [...pg.children].map((c) => c.className).join(',') };
    });
  });
  h.assert(r.same, 'the page element is exactly what LE.mini.page makes: ' + r.tag);
  h.assert.equal(r.tag, '<section class="mp-page mp-styledemo" data-paper="a4" style="--mp-w: 210; --mp-h: 297; --mp-pad: 14mm; --mp-accent: #3D4DB7;">', 'class, paper and the four variables, nothing more');
  h.assert.equal(r.kids, 'mp-body,mp-foot', 'no extra child on the page');
  h.assert(!r.decor && r.look.indexOf('mp-look') < 0 && !r.files, 'no decoration, no style class, no style files in the document');
  h.assert(!urls.some((u) => /mini-styles/.test(u)), 'nothing under mini-styles was requested');
  await page.evaluate(() => window.StylesLab.show({ look: 'minimal' }));
  h.assert(urls.some((u) => /le-mini-styles\.js/.test(u)) && urls.some((u) => /mini-styles\.css/.test(u)), 'the first page in a style fetches the two files');
  h.assert(!urls.some((u) => /mini-styles\/(tex|art)-/.test(u)), 'a style with no pictures fetches none');
  h.assert.noErrors(page);
};

cases['env.look, the decor levels, the margin a style needs, and the drawings an app can place'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const r = await page.evaluate(() => {
    const M = window.LE.mini; let seen = null;
    M.define({ id: 'lookenv', dev: true, styles: true, defaults: { paper: 'a4', accent: '#3D4DB7', decor: 'full' }, templates: [], controls: [],
      render: (s, env) => { seen = env.look && env.look.id; const a = env.page({ pad: [10, 20] }), b = env.page({ decor: 'none', pad: 5 }), c = env.page({ decor: 'quiet', pad: 30 }); [a, b, c].forEach((p) => env.body(p)); a.appendChild(M.lookArt('burst', { w: 30 })); return [a, b, c]; } });
    return M.render('lookenv', { look: 'origami' }).then((x) => ({
      seen, pads: x.pages.map((p) => p.style.getPropertyValue('--mp-pad')), cls: x.pages.map((p) => p.className), decor: x.pages.map((p) => !!p.querySelector('.mp-decor')),
      art: x.pages[0].querySelector('svg.mp-art-burst') ? x.pages[0].querySelector('svg.mp-art-burst').style.width : '', ready: typeof M.lookReady(x.pages[0]).then
    })).then((o) => M.render('lookenv', {}).then((y) => { o.plain = seen; o.spec = y.spec.look; return o; }));
  });
  h.assert.equal(r.seen === null ? 'null' : 'x', 'x', 'render ran');
  h.assert.equal(r.pads.join(' | '), '18mm 20mm 21mm 20mm | 5mm | 30mm 30mm 30mm 30mm', 'the margin is raised to what the frame needs, never lowered, and left alone with no decoration');
  h.assert(/mp-decor-full/.test(r.cls[0]) && /mp-decor-none/.test(r.cls[1]) && /mp-decor-quiet/.test(r.cls[2]), 'the level is a class on the page');
  h.assert.equal(r.decor.join(','), 'true,false,true', 'decor none has no layer');
  h.assert.equal(r.art, '30mm', 'lookArt gives a drawing in mm');
  h.assert.equal(r.ready, 'function', 'lookReady gives a promise');
  h.assert.equal(String(r.plain) + '|' + r.spec, 'null|', 'env.look is null when the spec has no look');
  h.assert.noErrors(page);
};

cases['studio: the picture of a page (Download) holds the decoration and its textures'] = async ({ browser, base, h }) => {
  const page = await h.open(browser, base, '/scripts/mini/styles-studio.html', 'desktop');
  await page.waitForFunction(() => window.LEMiniLab);
  await page.evaluate(() => window.LEMiniLab.ready);
  const px = async (look, pts) => page.evaluate(async ([l, list]) => {
    const lab = window.LEMiniLab, st = window.LE.mini.style(l);
    lab.set({ look: l, accent: st.palette.accent, decor: 'full' });
    const cv = await lab.picture(1, 1), g = cv.getContext('2d'), mm = cv.width / 210;
    return list.map((p) => [...g.getImageData(Math.round(p[0] * mm), Math.round(p[1] * mm), 1, 1).data].slice(0, 3));
  }, [look, pts]);
  const dark = (c) => c[0] + c[1] + c[2];
  let c = await px('paper', [[3, 150], [105, 150]]);
  h.assert(dark(c[0]) < dark(c[1]) - 20 && dark(c[1]) < 760 && c[1][2] < c[1][0], 'paper: the sheet is cream and the band round it is darker (' + JSON.stringify(c) + ')');
  c = await px('editorial', [[100, 8.6], [100, 14]]);
  h.assert(dark(c[0]) < 120 && dark(c[1]) > 700, 'editorial: the rule at the head is drawn (' + JSON.stringify(c) + ')');
  c = await px('japanese', [[14, 11], [205.5, 291]]);
  h.assert(dark(c[0]) < 400, 'japanese: the brush stroke picture is drawn (' + JSON.stringify(c) + ')');
  c = await px('watercolour', [[50, 40], [150, 150]]);
  h.assert(c[0][2] > c[0][0] + 12 && dark(c[1]) > 750, 'watercolour: the wash shows the colour under it (' + JSON.stringify(c) + ')');
  c = await px('gradient', [[30, 30], [3, 3]]);
  h.assert(dark(c[0]) < 750 && c[0][2] > c[0][1] && dark(c[1]) > 755, 'gradient: the colour cloud is drawn inside the panel only (' + JSON.stringify(c) + ')');
  h.assert.noErrors(page);
};

module.exports = cases;
