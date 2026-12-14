/* The CV designs as pages (docs/RESUME.md, "Designs"): the sample fits one A4 page in every design, nothing leaves the
   page when the name, the headline and a link are very long, long names are made smaller rather than cut, and the
   designs with a picture draw it from the site's own library. Owner, 14 December 2026: "Improve each of the designs". */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const cases = {};

async function sheet(h, browser, base) {
  const page = await h.open(browser, base, '/scripts/test-resume.html?mode=show', 'desktop');
  page.setDefaultTimeout(120000);
  await page.waitForFunction(() => window.LE && window.LE.resumeRender && window.__done);
  await page.evaluate(() => {
    window.__long = () => {
      const doc = LE.resume.sample();
      doc.basics.name = 'Dr. Maximiliana Alexandrovna Konstantinopolskaya-Featherstonehaugh';
      doc.basics.title = 'Principal Distinguished Research Scientist and Engineering Programme Director, Autonomous Systems';
      doc.basics.links = [{ label: 'Portfolio', url: 'https://www.a-very-long-domain-name-for-a-portfolio.example.com/people/maximiliana' }];
      const c = document.createElement('canvas'); c.width = 200; c.height = 240; c.getContext('2d').fillRect(0, 0, 200, 240);
      doc.photo.src = c.toDataURL('image/jpeg', 0.8); doc.photo.show = true;
      return doc;
    };
  });
  return page;
}

cases['the sample fits one A4 page in every design'] = async ({ browser, base, h }) => {
  const page = await sheet(h, browser, base);
  const r = await page.evaluate(async () => {
    const R = LE.resumeRender, out = [];
    for (const d of R.DESIGNS) { const res = await R.layout(LE.resume.sample(), { design: d.id, noMark: true }); if (res.pages.length !== 1) out.push(d.id + ': ' + res.pages.length + ' pages'); }
    return { n: R.DESIGNS.length, out };
  });
  h.assert.equal(r.n, 39, '39 designs');
  h.assert.equal(r.out.join(', '), '', 'the sample on one page');
};

cases['a very long name, headline and link stay on the page in every design, A4 and Letter'] = async ({ browser, base, h }) => {
  const page = await sheet(h, browser, base);
  const r = await page.evaluate(async () => {
    const R = LE.resumeRender, out = [], host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:0;top:0;width:600px;visibility:hidden';
    document.body.appendChild(host);
    for (const d of R.DESIGNS) for (const paper of ['A4', 'Letter']) {
      const doc = window.__long(); doc.paper = paper;
      const res = await R.layout(doc, { design: d.id, noMark: true });
      await R.webFonts(res);
      const pg = res.pages[0];
      host.innerHTML = R.toSVG(pg, {});
      const svg = host.querySelector('svg');
      let worst = 0, what = '';
      svg.querySelectorAll('text').forEach((t) => { const b = t.getBBox(); const over = Math.max(-b.x, b.x + b.width - pg.w); if (over > worst) { worst = over; what = t.textContent.slice(0, 40); } });
      if (worst > 1.5) out.push(d.id + ' ' + paper + ': "' + what + '" is ' + Math.round(worst) + ' pt off the page');
      /* the name: two lines at most unless it is already at half size, and no word cut in two */
      const nameOps = pg.ops.filter((o) => o.t === 'text' && /maximiliana|alexandrovna|konstantinopolskaya|featherstone/i.test(o.s) && !/Page \d/.test(o.s) && o.size > 8.6 && o.y < pg.h / 2);
      const joined = nameOps.map((o) => o.s).join(' ').toLowerCase();
      if (d.header !== 'bigname' && !(/konstantinopolskaya-/.test(joined) && /featherstonehaugh/.test(joined))) out.push(d.id + ' ' + paper + ': the long word of the name is cut: ' + joined);
    }
    host.remove();
    return out;
  });
  h.assert.equal(r.join(' | '), '', 'nothing off the page');
};

cases['pictures come from the site’s own library and are listed there; the ATS copy has none'] = async ({ browser, base, h }) => {
  const list = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/data/stock-local.json'), 'utf8')).images;
  const page = await sheet(h, browser, base);
  const media = await page.evaluate(() => LE.resumeRender.DESIGNS.filter((d) => d.media).map((d) => [d.id, d.media.src, d.media.zone, d.group]));
  h.assert(media.length >= 13, 'thirteen designs or more draw a picture: ' + media.length);
  h.assert.equal(media.filter((m) => m[3] === 'With images').length, 8, 'the With images group keeps its eight');
  media.forEach(([id, src]) => {
    h.assert(/^assets\/photos\/stock\//.test(src), id + ' uses the site library: ' + src);
    h.assert(fs.existsSync(path.join(ROOT, src)), id + ': the file is there: ' + src);
    const item = list.filter((x) => x.file === src)[0];
    h.assert(item, id + ': listed in stock-local.json');
    h.assert(!/pixabay|pexels|unsplash/i.test(JSON.stringify(item)), id + ': not a picture under an outside licence');
  });
  const r = await page.evaluate(async (ids) => {
    const R = LE.resumeRender, out = [];
    for (const id of ids) {
      const a = await R.layout(LE.resume.sample(), { design: id, noMark: true });
      const b = await R.layout(LE.resume.sample(), { design: id, noMark: true, ats: true });
      out.push([id, a.pages[0].ops.filter((o) => o.media).length, b.pages[0].ops.filter((o) => o.t === 'img').length]);
    }
    return out;
  }, media.map((m) => m[0]));
  r.forEach(([id, drawn, ats]) => { h.assert(drawn >= 1, id + ': the picture is drawn'); h.assert.equal(ats, 0, id + ': no picture in the ATS copy'); });
};

cases['text on a picture keeps 4.5:1 against the worst colour under it, in light and dark zones'] = async ({ browser, base, h }) => {
  const page = await sheet(h, browser, base);
  const r = await page.evaluate(async () => {
    const R = LE.resumeRender, out = [];
    for (const d of R.DESIGNS.filter((x) => x.media)) {
      const doc = window.__long();
      const res = await R.layout(doc, { design: d.id, noMark: true });
      res.pages.forEach((pg) => {
        const zones = [];
        pg.ops.forEach((o, i) => { if (o.media) zones.push(Object.assign({ tone: pg.ops[i - 1].fill }, o)); });
        pg.ops.filter((o) => o.t === 'text').forEach((o) => {
          zones.forEach((z) => {
            if (!(o.x >= z.x && o.x <= z.x + z.w && o.y >= z.y && o.y <= z.y + z.h)) return;
            /* words on their own shape (a heading pill, a skill tag, a card) are measured against that shape elsewhere */
            const zi = pg.ops.indexOf(pg.ops.filter((q) => q.media && q.x === z.x && q.y === z.y)[0]), ti = pg.ops.indexOf(o);
            if (pg.ops.some((q, qi) => qi > zi && qi < ti && q.t === 'rect' && q.fill && q.x <= o.x && q.x + q.w >= o.x && q.y <= o.y && q.y + q.h >= o.y - 2)) return;
            const c = R.contrast(o.color, z.tone);
            if (c < 4.5) out.push(d.id + ': "' + o.s.slice(0, 24) + '" ' + o.color + ' on ' + z.tone + ' = ' + c.toFixed(2));
          });
        });
      });
    }
    return out;
  });
  h.assert.equal(r.slice(0, 6).join(' | '), '', 'contrast on pictures');
};

module.exports = cases;
