'use strict';
/* Mini apps (docs/MINIAPPS.md): every app passes the contract checks (scripts/mini/preview.html runs them in the page),
   the studio shell works on the fixture app (scripts/mini/studio-dev.html: library, settings, undo, storage, outputs,
   phone layout), a generated page loads and mounts, and the studio's shared features work on the demo app
   (scripts/mini/demo.js: wizard, profile, picker, elements, typing on the page, visual menus, AI import, phones). */
const cases = {};
const IDS = ['calendar', 'worksheet', 'questionpaper', 'timetable', 'flashcards', 'puzzle', 'bingo', 'planner', 'reportcard'];
const DEV = '/scripts/mini/studio-dev.html';

IDS.forEach((id) => {
  cases['app ' + id + ': the contract checks pass'] = async ({ browser, base, h }) => {
    const page = await h.open(browser, base, '/scripts/mini/preview.html', 'desktop');
    await page.waitForFunction(() => window.MiniPreview && window.LE && window.LE.mini);
    const res = await page.evaluate((i) => window.MiniPreview.check(i), id);
    const bad = res.filter((r) => !r.ok).map((r) => r.name + (r.detail ? ' (' + r.detail + ')' : ''));
    h.assert.equal(bad.join('; '), '', id + ': ' + bad.length + ' of ' + res.length + ' checks failed');
    h.assert.noErrors(page);
  };
});

async function shell(browser, base, h, viewport, url) {
  const page = await h.open(browser, base, url || DEV, viewport || 'desktop');
  await page.waitForFunction(() => window.LEMiniLab);
  await page.evaluate(() => window.LEMiniLab.ready.then(() => window.LEMiniLab.flush()));
  await page.waitForSelector('.ms[data-state="ready"] .ms-sheet .mp-page');
  return page;
}
const state = (page) => page.evaluate(() => window.LEMiniLab.state());
const settled = (page) => page.evaluate(() => new Promise((r) => setTimeout(r, 220)).then(() => window.LEMiniLab.flush())).then(() => page.waitForTimeout(60));
const pageText = (page) => page.evaluate(() => document.querySelector('.ms-sheet .mp-page').textContent);

cases['shell: templates are listed in groups and their thumbnails are drawn'] = async ({ browser, base, h }) => {
  const page = await shell(browser, base, h);
  h.assert.equal(await page.locator('.ms-left .ms-card:not(.is-saved)').count(), 8, 'eight template cards');
  h.assert.equal(await page.locator('.ms-left .ms-lib-sec .ms-h').count(), 3, 'two groups and Saved');
  await page.waitForFunction(() => document.querySelectorAll('.ms-left .ms-thumb.is-in .mp-page').length >= 4, null, { timeout: 20000 });
  const fit = await page.evaluate(() => { const t = document.querySelector('.ms-thumb.is-in'), p = t.querySelector('.mp-page').getBoundingClientRect(), b = t.getBoundingClientRect(); return Math.abs(p.width - b.width) < 2; });
  h.assert(fit, 'a thumbnail page is scaled to its card');
  const unlabeled = await page.evaluate(() => [...document.querySelectorAll('.ms button')].filter((b) => !(b.textContent || '').trim() && !b.getAttribute('aria-label')).length);
  h.assert.equal(unlabeled, 0, 'no button without a label');
  h.assert.equal(await page.locator('.ms-private').count(), 1, 'the privacy line appears once');
  h.assert.equal((await page.textContent('.ms-private')).trim(), 'Works offline. Your bills, IDs, and photos never leave your device.', 'the privacy line, word for word');
  h.assert.equal(await page.locator('.ms-menu-more a.ms-item').count(), 9, 'More makers lists the nine apps');
  await page.click('.ms-left [data-pick="t:long-list"]');
  await settled(page);
  h.assert((await state(page)).pages >= 3, 'a template with a long list runs over several pages');
  h.assert(/Page 1 of \d/.test(await page.textContent('.ms-pageno')), 'the page indicator shows the count');
  h.assert.noErrors(page);
};

cases['shell: typing changes the page and keeps focus and the caret'] = async ({ browser, base, h }) => {
  const page = await shell(browser, base, h);
  const input = page.locator('.ms-f-text[data-f="title"] input');
  await input.click();
  await input.press('End');
  await page.keyboard.type(' for Friday', { delay: 15 });
  await settled(page);
  h.assert((await pageText(page)).includes('Homework list for Friday'), 'the page shows the new title');
  const f = await page.evaluate(() => { const a = document.activeElement; return { k: a.getAttribute('data-k'), at: a.selectionStart, len: a.value.length, same: a === document.querySelector('.ms-f-text[data-f="title"] input') }; });
  h.assert(f.same && f.k === 'title', 'focus stays in the title box');
  h.assert.equal(f.at, f.len, 'the caret stays at the end');
  await page.keyboard.type('!');
  h.assert.equal(await input.inputValue(), 'Homework list for Friday!', 'typing carries on in the same box');
  h.assert.noErrors(page);
};

cases['shell: rows add, move, duplicate and remove'] = async ({ browser, base, h }) => {
  const page = await shell(browser, base, h);
  const count = async () => (await state(page)).spec.items.length;
  h.assert.equal(await count(), 8, 'eight tasks to begin with');
  await page.click('.ms-add[data-k="items:add"]');
  h.assert.equal(await count(), 9, 'Add a task adds one');
  h.assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-k')), 'items.8.text', 'the new row is open with its first box focused');
  await page.keyboard.type('Feed the fish');
  await settled(page);
  h.assert((await pageText(page)).includes('Feed the fish'), 'the new task is on the page');
  await page.click('[data-k="items.8:up"]');
  h.assert.equal((await state(page)).spec.items[7].text, 'Feed the fish', 'Move up moves it');
  await page.click('[data-k="items.7:dup"]');
  h.assert.equal(await count(), 10, 'Duplicate adds a copy');
  h.assert.equal((await state(page)).spec.items[8].text, 'Feed the fish', 'the copy sits after it');
  await page.click('[data-k="items.7:del"]');
  h.assert.equal(await count(), 9, 'Remove takes one away');
  const labels = await page.evaluate(() => [...document.querySelectorAll('.ms-row.is-open .ms-row-acts button')].slice(0, 4).map((b) => b.textContent));
  h.assert.equal(labels.join('|'), 'Move up|Move down|Duplicate|Remove', 'the row actions are labelled');
  h.assert.noErrors(page);
};

cases['shell: undo and redo, by button and by keyboard'] = async ({ browser, base, h }) => {
  const page = await shell(browser, base, h);
  h.assert(await page.isDisabled('.ms-undo'), 'Undo starts disabled');
  await page.fill('.ms-f-text[data-f="title"] input', 'First');
  await page.waitForTimeout(1300);
  await page.click('.ms-fold-h[data-k="fold:Look"]');
  await page.click('.ms-f-toggle[data-f="numbered"] .ms-toggle');
  h.assert.equal((await state(page)).spec.numbered, false, 'the switch is off');
  await page.click('.ms-undo');
  h.assert.equal((await state(page)).spec.numbered, true, 'Undo turns it back on');
  await h.key(page, 'z', { ctrl: true });
  h.assert.equal((await state(page)).spec.title, 'Homework list', 'Ctrl+Z undoes the title');
  h.assert.equal(await page.inputValue('.ms-f-text[data-f="title"] input'), 'Homework list', 'the box shows the old title');
  await h.key(page, 'z', { ctrl: true, shift: true });
  h.assert.equal((await state(page)).spec.title, 'First', 'Ctrl+Shift+Z redoes it');
  await page.click('.ms-redo');
  h.assert.equal((await state(page)).spec.numbered, false, 'Redo redoes the switch');
  await page.click('.ms-reset');
  h.assert.equal((await state(page)).spec.title, 'Homework list', 'Start again from this template');
  h.assert.noErrors(page);
};

cases['shell: a select hides a control through when, and keeps focus'] = async ({ browser, base, h }) => {
  const page = await shell(browser, base, h);
  await page.click('.ms-fold-h[data-k="fold:Look"]');
  h.assert(await page.isVisible('.ms-f-toggle[data-f="numbered"]'), 'Number the tasks shows with Lines');
  await page.click('.ms-f-select[data-f="style"] [data-k="style:1"]');
  h.assert.equal(await page.locator('.ms-f-toggle[data-f="numbered"]').count(), 0, 'it is gone with Tick boxes');
  h.assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-k')), 'style:1', 'focus stays on the choice');
  h.assert.equal(await page.getAttribute('[data-k="style:1"]', 'aria-checked'), 'true', 'the choice is marked');
  await settled(page);
  h.assert((await pageText(page)).includes('☐'), 'the page shows tick boxes');
  /* a slider draws while it moves and the value shows beside it */
  await page.focus('.ms-f-range[data-f="size"] input');
  await page.keyboard.press('ArrowRight');
  h.assert.equal((await state(page)).spec.size, 11.5, 'the slider changes the size');
  h.assert.equal((await page.textContent('.ms-f-range[data-f="size"] .ms-out')).trim(), '11.5 pt', 'with its unit');
  h.assert.noErrors(page);
};

cases['shell: zoom fits the width, steps and goes to 100%'] = async ({ browser, base, h }) => {
  const page = await shell(browser, base, h);
  const s0 = await state(page);
  h.assert.equal(s0.zoomMode, 'fit', 'starts at Fit width');
  const fits = await page.evaluate(() => { const st = document.querySelector('.ms-stage'), sh = document.querySelector('.ms-sheet').getBoundingClientRect(); return sh.width <= st.clientWidth && st.scrollWidth <= st.clientWidth + 1; });
  h.assert(fits, 'the page fits the stage');
  await page.click('[data-zoom="1"]');
  const w = await page.evaluate(() => document.querySelector('.ms-sheet .mp-page').getBoundingClientRect().width);
  h.assert(Math.abs(w - 210 * 96 / 25.4) < 1.5, '100% shows the page at its real size (' + w + ')');
  await page.click('[data-zoom="in"]');
  h.assert.equal((await state(page)).zoom, 1.25, 'plus steps up');
  await page.click('[data-zoom="out"]'); await page.click('[data-zoom="out"]');
  h.assert.equal((await state(page)).zoom, 0.9, 'minus steps down');
  h.assert.equal((await page.textContent('.ms-zoom-v')).trim(), '90%', 'the readout follows');
  await page.click('[data-zoom="fit"]');
  h.assert.equal((await state(page)).zoomMode, 'fit', 'Fit width again');
  h.assert.noErrors(page);
};

cases['shell: the last pages come back after a reload, and saved copies are kept'] = async ({ browser, base, h }) => {
  const page = await shell(browser, base, h);
  await page.fill('.ms-f-text[data-f="title"] input', 'Kept title');
  await settled(page);
  await page.click('.ms-save');
  h.assert.equal((await state(page)).saved.length, 1, 'Save a copy keeps one');
  await page.waitForTimeout(400);
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => window.LEMiniLab.ready.then(() => window.LEMiniLab.flush()));
  h.assert.equal((await state(page)).spec.title, 'Kept title', 'the title is restored');
  h.assert((await pageText(page)).includes('Kept title'), 'and drawn');
  h.assert.equal(await page.locator('.ms-saved .ms-card').count(), 1, 'the saved copy is listed');
  await page.click('.ms-saved [data-ren]');
  await page.fill('.ms-rename', 'Week 3');
  await page.keyboard.press('Enter');
  h.assert.equal((await state(page)).saved[0].name, 'Week 3', 'Rename');
  await page.click('.ms-saved [data-del]');
  h.assert.equal((await state(page)).saved.length, 1, 'Delete asks first');
  await page.click('.ms-saved [data-del]');
  h.assert.equal((await state(page)).saved.length, 0, 'then deletes');
  const deep = await shell(browser, base, h, 'desktop', DEV + '?template=boxes');
  h.assert.equal((await state(deep)).template, 'boxes', '?template= opens that template');
  h.assert(!/template=/.test(deep.url()), 'and leaves the link clean');
  h.assert.noErrors(page);
};

cases['shell: a settings file saves and opens again'] = async ({ browser, base, h }) => {
  const page = await shell(browser, base, h);
  await page.fill('.ms-f-text[data-f="title"] input', 'Round trip');
  await page.click('.ms-dl');
  const dl = await h.capture(page, () => page.click('.ms-menu-dl [data-act="savefile"]'));
  h.assert(/\.json$/.test(dl.name), 'a .json file (' + dl.name + ')');
  const data = JSON.parse(dl.buf.toString('utf8'));
  h.assert(data.kind === 'lemini' && data.app === 'fixture' && data.v === 1 && data.spec.title === 'Round trip', 'kind, app, v and spec');
  await page.click('.ms-left [data-pick="t:boxes"]');
  h.assert.equal((await state(page)).spec.title, 'Homework list', 'another template is open');
  data.spec.title = 'From a file'; data.spec.size = 9999; data.spec.evil = '<script>'; data.spec.accent = 'red';
  await page.setInputFiles('.ms-file', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  await page.waitForFunction(() => window.LEMiniLab.state().spec.title === 'From a file');
  const s = (await state(page)).spec;
  h.assert(s.size === 18 && s.evil === undefined && /^#[0-9A-F]{6}$/.test(s.accent), 'the file is cleaned on the way in');
  await page.setInputFiles('.ms-file', { name: 'y.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ kind: 'lemini', app: 'calendar', v: 1, spec: {} })) });
  await page.waitForFunction(() => /Calendar maker/.test(document.querySelector('.ms-status').textContent));
  h.assert.equal((await state(page)).spec.title, 'From a file', 'a file for another maker is refused');
  h.assert.noErrors(page);
};

cases['shell: Download PDF gives every page at the paper size'] = async ({ browser, base, h }) => {
  const page = await shell(browser, base, h);
  await page.click('.ms-left [data-pick="t:long-list"]');
  await settled(page);
  const n = (await state(page)).pages;
  await page.click('.ms-dl');
  const dl = await h.capture(page, () => page.click('.ms-menu-dl [data-act="pdf"]'), 60000);
  h.assert(/\.pdf$/.test(dl.name), 'a .pdf file (' + dl.name + ')');
  const info = await h.pdfRead(browser, base, dl.buf);
  h.assert.equal(info.pages, n, 'one PDF page for each page');
  h.assert.equal(info.sizes[0].join('x'), '595x842', 'A4 in points');
  await page.waitForFunction(() => /Saved to Downloads/.test(document.querySelector('.ms-status').textContent));
  h.assert(!(await page.evaluate(() => !!window.html2canvas)), 'the pages were drawn without the fallback');
  /* the picture really holds the page: dark ink where the title is, the accent line under it */
  const ink = await page.evaluate(async () => {
    const cv = await window.LEMiniLab.picture(1), g = cv.getContext('2d'), d = g.getImageData(0, 0, cv.width, Math.round(cv.height * 0.2)).data;
    let dark = 0, blue = 0;
    for (let i = 0; i < d.length; i += 4) { if (d[i] < 60 && d[i + 1] < 60 && d[i + 2] < 70) dark++; if (d[i + 2] > 150 && d[i] < 90) blue++; }
    return { w: cv.width, h: cv.height, dark, blue };
  });
  h.assert(Math.abs(ink.w - Math.round(210 / 25.4 * 200)) <= 2, 'about 200 dots per inch (' + ink.w + ' px wide)');
  h.assert(ink.dark > 2000 && ink.blue > 500, 'text and the coloured rule are in the picture (' + ink.dark + ', ' + ink.blue + ')');
  h.assert.noErrors(page);
};

cases['shell: Download pictures gives a PNG for one page and a zip for several'] = async ({ browser, base, h }) => {
  const page = await shell(browser, base, h);
  await page.click('.ms-dl');
  const one = await h.capture(page, () => page.click('.ms-menu-dl [data-act="pictures"]'), 60000);
  const img = h.imageInfo(one.buf);
  h.assert(/\.png$/.test(one.name) && img.type === 'png', 'a PNG (' + one.name + ')');
  h.assert(Math.abs(img.w / img.h - 210 / 297) < 0.005, 'at the proportions of the paper');
  await page.click('.ms-left [data-pick="t:long-list"]');
  await settled(page);
  await page.waitForFunction(() => !window.LEMiniLab.state().busy);
  await page.click('.ms-dl');
  const zip = await h.capture(page, () => page.click('.ms-menu-dl [data-act="pictures"]'), 60000);
  h.assert(/\.zip$/.test(zip.name) && zip.buf.slice(0, 2).toString() === 'PK', 'a zip (' + zip.name + ')');
  const names = (zip.buf.toString('latin1').match(/page \d+\.png/g) || []);
  h.assert.equal(new Set(names).size, (await state(page)).pages, 'one picture for each page');
  h.assert.noErrors(page);
};

cases['shell: Print uses the exact paper size and only the pages'] = async ({ browser, base, h }) => {
  const page = await shell(browser, base, h);
  h.assert(/size:\s*210mm 297mm;\s*margin:\s*0/.test(await page.textContent('#ms-print-style')), 'the @page rule for A4');
  await page.click('.ms-fold-h[data-k="fold:Paper"]');
  await page.click('.ms-f-select[data-f="orientation"] [data-k="orientation:1"]');
  await settled(page);
  h.assert(/size:\s*297mm 210mm/.test(await page.textContent('#ms-print-style')), 'it follows the paper');
  await page.click('.ms-left [data-pick="t:long-list"]');
  await settled(page);
  const n = (await state(page)).pages;
  await page.evaluate(() => { window.__printed = 0; window.print = () => { window.__printed = document.querySelectorAll('#ms-printbox > .mp-page').length; }; });
  await page.click('.ms-dl');
  await page.click('.ms-menu-dl [data-act="print"]');
  await page.waitForFunction(() => window.__printed > 0);
  h.assert.equal(await page.evaluate(() => window.__printed), n, 'every page is in the print copy');
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  const info = await h.pdfRead(browser, base, pdf);
  h.assert.equal(info.pages, n, 'the printout has one sheet for each page');
  h.assert.equal(info.sizes[0].join('x'), '595x842', 'at A4');
  h.assert(/revision/i.test(info.text.replace(/\s+/g, '')) || info.text.replace(/\s+/g, '').length > 300, 'with real text (' + info.text.slice(0, 60) + ')');
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  h.assert.equal(await page.locator('#ms-printbox').count(), 0, 'the print copy is cleared afterwards');
  h.assert.noErrors(page);
};

cases['shell: menus open, close with Escape, and a photo can be chosen and removed'] = async ({ browser, base, h }) => {
  const page = await shell(browser, base, h);
  await page.click('.ms-more');
  h.assert(await page.isVisible('.ms-menu-more'), 'More makers opens');
  await page.keyboard.press('Escape');
  h.assert(!(await page.isVisible('.ms-menu-more')), 'Escape closes it');
  h.assert.equal(await page.evaluate(() => document.activeElement.className.includes('ms-more')), true, 'focus returns to the button');
  await page.click('.ms-fold-h[data-k="fold:Look"]');
  await page.click('.ms-f-image[data-f="photo"] [data-k="photo:s0"]');
  h.assert.equal((await state(page)).spec.photo, 'sample:nature-01', 'a sample photo');
  await page.setInputFiles('.ms-f-image[data-f="photo"] input[type=file]', h.PHOTO(0));
  await page.waitForFunction(() => /^pic:/.test(window.LEMiniLab.state().spec.photo), null, { timeout: 15000 });
  await settled(page);
  h.assert(await page.evaluate(() => { const i = document.querySelector('.ms-sheet .fx-pic'); return !!i && /^blob:/.test(i.src); }), 'the chosen photo is on the page');
  await page.waitForTimeout(500);
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => window.LEMiniLab.ready.then(() => window.LEMiniLab.flush()));
  await page.waitForFunction(() => { const i = document.querySelector('.ms-sheet .fx-pic'); return !!i && i.complete; });
  h.assert(await page.evaluate(() => { const i = document.querySelector('.ms-sheet .fx-pic'); return /^blob:/.test(i.src) && i.naturalWidth > 0 && i.naturalWidth <= 1600; }), 'it is still there after a reload, at most 1600 px');
  await page.click('.ms-fold-h[data-k="fold:Look"]');
  await page.click('.ms-f-image[data-f="photo"] [data-k="photo:remove"]');
  h.assert.equal((await state(page)).spec.photo, '', 'Remove takes it off');
  h.assert.noErrors(page);
};

cases['shell: a 360 px phone has the pages first, tabs, and no sideways scroll'] = async ({ browser, base, h }) => {
  const page = await shell(browser, base, h, 'small');
  h.assert(await h.noOverflow(page), 'no sideways scroll');
  const order = await page.evaluate(() => { const y = (s) => document.querySelector(s).getBoundingClientRect().top; return y('.ms-stage') < y('.ms-tabs') && y('.ms-tabs') < y('.ms-left'); });
  h.assert(order, 'pages, then the tabs, then the panel');
  h.assert(await page.isVisible('.ms-left') && !(await page.isVisible('.ms-right')), 'Templates shows first');
  await page.click('.ms-tabs [data-tab="settings"]');
  h.assert(await page.isVisible('.ms-right') && !(await page.isVisible('.ms-left')), 'Settings tab');
  await page.evaluate(() => window.scrollTo(0, 600));
  await page.waitForTimeout(100);
  const box = await page.locator('.ms-dl').boundingBox();
  h.assert(box && box.y >= 0 && box.y < 120, 'Download stays on screen while scrolling');
  await page.click('.ms-dl');
  const m = await page.locator('.ms-menu-dl').boundingBox();
  h.assert(m.x >= 0 && m.x + m.width <= 360, 'the Download menu fits the screen');
  await page.keyboard.press('Escape');
  const sheet = await page.evaluate(() => { const st = document.querySelector('.ms-stage'); return st.scrollWidth <= st.clientWidth + 1; });
  h.assert(sheet, 'the page fits the stage width');
  h.assert(await h.noOverflow(page), 'still no sideways scroll');
  h.assert.noErrors(page);
};

cases['a generated page loads and mounts its app'] = async ({ browser, base, h }) => {
  const page = await shell(browser, base, h, 'desktop', '/calendar-maker/');
  const s = await state(page);
  h.assert(s.app === 'calendar' && s.pages >= 1, 'the calendar is drawn');
  h.assert.equal((await page.textContent('.ms-name')).trim(), 'Calendar maker', 'its name is in the top bar');
  h.assert(await page.locator('.ms-left .ms-card').count() >= 8, 'its templates are listed');
  h.assert(await page.locator('.ms-fold').count() >= 2, 'its settings are grouped');
  const head = await page.evaluate(() => ({ t: document.title.length, d: document.querySelector('meta[name=description]').content.length, c: document.querySelector('link[rel=canonical]').href, ld: JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)['@graph'].map((x) => x['@type']).join(','), about: !!document.querySelector('#about h2'), above: document.querySelector('.ms').getBoundingClientRect().height <= window.innerHeight + 1 }));
  h.assert(head.t < 60 && head.d < 160, 'title and description lengths');
  h.assert.equal(head.c, 'https://justedit.io/calendar-maker/', 'canonical');
  h.assert.equal(head.ld, 'WebApplication,BreadcrumbList,FAQPage', 'structured data');
  h.assert(head.about && head.above, 'the app fills the first screen and About sits under it');
  h.assert.noErrors(page);
};

/* Owner, Dec 2026: "people are not able to click and change the layouts" (question paper maker; the calendar's occasions
   too). The button's press scale made it the box its card-wide ::after sits in, so a real press on a card's picture ended
   on the card and the click picked nothing. A real mouse press on the picture, on desktop and on a phone, in both makers. */
cases['shell: a real press on a template card picture opens it, on desktop and on a phone (question paper, calendar)'] = async ({ browser, base, h }) => {
  for (const [url, vp] of [['/question-paper-maker/', 'desktop'], ['/calendar-maker/', 'desktop'], ['/question-paper-maker/', 'phone'], ['/calendar-maker/', 'phone']]) {
    const page = await shell(browser, base, h, vp, url);
    if (vp === 'phone') { const tab = page.locator('.ms-tabs [data-tab="library"], .ms-tab[data-tab="library"], button:has-text("Templates")').first(); if (await tab.count()) await tab.click(); }
    const cards = page.locator('.ms-left .ms-card');
    const first = await state(page);
    const card = cards.nth(1);
    await card.scrollIntoViewIfNeeded();
    const thumb = await card.locator('.ms-thumb').boundingBox();
    h.assert(thumb, url + ' ' + vp + ': the second card has a picture');
    await page.mouse.move(thumb.x + thumb.width / 2, thumb.y + thumb.height / 3);
    await page.mouse.down(); await page.waitForTimeout(90); await page.mouse.up();
    await settled(page);
    const s = await state(page);
    const on = await page.evaluate(() => { const c = document.querySelectorAll('.ms-left .ms-card')[1]; return c.classList.contains('is-on'); });
    h.assert(on && JSON.stringify(s) !== JSON.stringify(first), url + ' ' + vp + ': the card pressed on its picture is opened (' + JSON.stringify(s).slice(0, 120) + ')');
    h.assert.noErrors(page);
    await page.context().close();
  }
};

/* ====================================================================================================================
   The studio's shared features (docs/MINIAPPS.md, "The studio's shared features"): the wizard, the school profile, the
   picture picker, elements on the page, typing on the page, visual menus, the AI prompt and import step and the phone
   layout. They run on the demo app (scripts/mini/demo.js, studio-dev.html?app=demo), which declares the whole app-facing
   contract, and on the fixture, which declares none of it.
   ==================================================================================================================== */
const DEMO = DEV + '?app=demo';
const lab = (page, fn, arg) => page.evaluate(fn, arg);

cases['shell+: a first load fetches none of the on-demand parts'] = async ({ browser, base, h }) => {
  const page = await h.open(browser, base, '/404.html', 'desktop');
  const seen = [];
  page.on('request', (r) => seen.push(r.url()));
  await page.goto(base + DEMO, { waitUntil: 'networkidle' });
  await page.evaluate(() => window.LEMiniLab.ready.then(() => window.LEMiniLab.flush()));
  const lazy = seen.filter((u) => /le-mini-(wizard|picker|elements|profile)\.js|mini-shell\.css|le-stock\.js|le-illustrations\.js|le-qr\.js|withicons|stickers\.json|stock-local\.json/.test(u));
  h.assert.equal(lazy.join(', '), '', 'nothing heavy is fetched before it is used');
  h.assert(await page.isVisible('.ms-wiz') && await page.isVisible('.ms-addel'), 'Wizard and Add are in the top bar');
  h.assert(await page.isVisible('.ms-offer'), 'a first visit is offered the wizard');
  h.assert.equal((await page.textContent('.ms-offer-wiz')).trim() + '|' + (await page.textContent('.ms-offer-tpl')).trim(), 'Start with the wizard|Start from a template', 'both ways to start are labelled');
  const unlabeled = await page.evaluate(() => [...document.querySelectorAll('.ms button')].filter((b) => !(b.textContent || '').trim() && !b.getAttribute('aria-label')).length);
  h.assert.equal(unlabeled, 0, 'no button without a label');
  h.assert.noErrors(page);
};

cases['shell+: the wizard opens beside the live pages, steps through, and is one Undo step'] = async ({ browser, base, h }) => {
  const page = await shell(browser, base, h, 'desktop', DEMO);
  await page.click('.ms-offer-wiz');
  await page.waitForSelector('.ms.is-wizard .mw-title');
  const w = (await state(page)).wizard;
  h.assert(w && w.count === 8 && w.kind === 'profile', 'the app\'s own eight steps, starting with the profile (' + JSON.stringify(w) + ')');
  h.assert.equal((await page.textContent('.mw-count')).trim(), 'Step 1 of 8', 'the step indicator');
  h.assert(await page.isVisible('.ms-stage .mp-page') && !(await page.isVisible('.ms-left')) && !(await page.isVisible('.ms-right')), 'the live page stays, the library and settings give way');
  h.assert(await page.isVisible('.mw-close') && /Close wizard/.test(await page.textContent('.mw-close')), 'a labelled Close');
  /* step 1: the profile fills the page as it is typed */
  await page.waitForSelector('.mw-form [data-f="name"] input');
  await page.fill('.mw-form [data-f="name"] input', 'Sunrise Valley School');
  await page.waitForFunction(() => window.LEMiniLab.state().spec.school === 'Sunrise Valley School', null, { timeout: 5000 });
  await settled(page);
  h.assert((await pageText(page)).includes('Sunrise Valley School'), 'the live page shows the school name');
  /* step 2: templates as pictures */
  await page.click('.mw-next');
  h.assert.equal((await state(page)).wizard.kind, 'template', 'Next goes to the templates');
  h.assert.equal(await page.locator('.ms-lib-wiz .ms-card').count(), 3, 'the three templates as cards');
  await page.waitForFunction(() => document.querySelectorAll('.ms-lib-wiz .ms-thumb.is-in .mp-page').length >= 2, null, { timeout: 20000 });
  const fit = await page.evaluate(() => { const t = document.querySelector('.ms-lib-wiz .ms-thumb.is-in'), p = t.querySelector('.mp-page').getBoundingClientRect(), b = t.getBoundingClientRect(); return Math.abs(p.width - b.width) < 2; });
  h.assert(fit, 'a wizard thumbnail is scaled to its card');
  await page.click('.ms-lib-wiz .ms-card:nth-child(2)');
  h.assert.equal((await state(page)).template, 'quiz', 'a card picks its template');
  h.assert.equal((await state(page)).spec.school, 'Sunrise Valley School', 'and new work is filled from the profile');
  /* step 3: design styles as pictures */
  await page.click('.mw-next');
  h.assert.equal(await page.locator('.mw-form .ms-look').count(), 3, 'Original and the two styles');
  h.assert(await page.locator('.mw-form .ms-look img').count() >= 2, 'styles show ready-made pictures');
  await page.click('.mw-form .ms-look[data-k="look:editorial"]');
  let s = (await state(page)).spec;
  const edAccent = await page.evaluate(() => LE.mini.style('editorial').palette.accent);
  h.assert(s.look === 'editorial' && s.accent === edAccent, 'a style is one patch: look and the style\'s accent (' + s.look + ', ' + s.accent + ')');
  h.assert.equal(await page.getAttribute('.mw-form .ms-look[data-k="look:editorial"]', 'aria-checked'), 'true', 'the chosen style is marked');
  /* step 4: the listed controls, drawn as the settings draw them */
  await page.click('.mw-next');
  const ids = await page.evaluate(() => [...document.querySelectorAll('.mw-form > .ms-field')].map((n) => n.getAttribute('data-f')));
  h.assert.equal(ids.join(','), 'title,subject,klass,note', 'the step shows the controls it lists, in its order');
  const input = page.locator('.mw-form [data-f="title"] input');
  await input.click(); await input.press('End'); await page.keyboard.type(' A', { delay: 15 });
  h.assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-k')), 'title', 'typing in a wizard step keeps focus');
  h.assert.equal((await state(page)).spec.title, 'Friday quiz A', 'and changes the spec');
  /* Back, dots, Escape */
  await page.click('.mw-back');
  h.assert.equal((await state(page)).wizard.index, 2, 'Back');
  await page.click('.mw-steps li:nth-child(8) .mw-dot');
  h.assert.equal((await state(page)).wizard.kind, 'review', 'a dot jumps to its step');
  h.assert.equal((await page.textContent('.mw-next')).trim(), 'Finish', 'the last step ends with Finish');
  h.assert.equal(await page.locator('.mw-outs .mw-out').count(), 4, 'Print, PDF, pictures and Save a copy');
  await page.keyboard.press('Escape');
  h.assert.equal((await state(page)).wizard, null, 'Escape closes the wizard');
  h.assert(await page.isVisible('.ms-left') && await page.isVisible('.ms-right'), 'the library and the settings are back');
  /* everything done in it is one step */
  await page.click('.ms-undo');
  s = await state(page);
  h.assert(s.spec.school === 'Greenfield Public School' && s.template === 'class-test' && s.spec.look === '' && !s.canUndo, 'one Undo takes back the whole wizard (' + s.spec.school + ', ' + s.template + ')');
  /* the header button opens it at any time */
  await page.click('.ms-wiz');
  await page.waitForSelector('.ms.is-wizard');
  h.assert.equal(await page.getAttribute('.ms-wiz', 'aria-pressed'), 'true', 'the Wizard button shows it is open');
  await page.click('.mw-close');
  h.assert.noErrors(page);
};

cases['shell+: an app that declares no wizard gets a sensible one'] = async ({ browser, base, h }) => {
  const page = await shell(browser, base, h);
  await page.click('.ms-wiz');
  await page.waitForSelector('.ms.is-wizard .mw-title');
  const kinds = [];
  for (let i = 0; i < 3; i++) { kinds.push((await state(page)).wizard.kind); if (i < 2) await page.click('.mw-next'); }
  h.assert.equal(kinds.join(','), 'template,controls,review', 'templates, the Content group, review (no profile, style or import: the fixture maps none)');
  await page.click('.mw-back');
  const ids = await page.evaluate(() => [...document.querySelectorAll('.mw-form > .ms-field')].map((n) => n.getAttribute('data-f')));
  h.assert.equal(ids.join(','), 'title,date,tags,items,fill', 'the Content controls');
  await page.click('.mw-form .ms-add[data-k="items:add"]');
  h.assert.equal((await state(page)).spec.items.length, 9, 'rows work inside the wizard');
  await page.click('.mw-close');
  h.assert.equal(await page.locator('.ms-useprofile, .ms-editprofile, .ms-qai').count(), 0, 'no profile or AI short cut for an app that maps none');
  h.assert.noErrors(page);
};

cases['shell+: the school profile is set once, fills the mapped settings and can be undone'] = async ({ browser, base, h }) => {
  const page = await shell(browser, base, h, 'desktop', DEMO);
  h.assert(/Set up my school profile/.test(await page.textContent('.ms-editprofile')), 'the settings offer to set the profile up');
  await page.click('.ms-more');
  h.assert(await page.isVisible('.ms-menu-more .ms-item-profile'), 'the header menu has School profile too');
  await page.keyboard.press('Escape');
  await page.click('.ms-editprofile');
  await page.waitForSelector('.msd-profile [data-f="name"] input');
  await page.fill('.msd-profile [data-f="name"] input', 'Sunrise Valley School');
  await page.fill('.msd-profile [data-f="address"] textarea', '22 Hill View Road, Nashik');
  await page.fill('.msd-profile [data-f="phone"] input', '0253 555 0142');
  await page.setInputFiles('.msd-profile [data-f="logo"] input[type=file]', h.PHOTO(0));
  await page.waitForFunction(() => { const i = document.querySelector('.msd-profile .ms-img-pic'); return i && !i.hidden && i.naturalWidth > 0; }, null, { timeout: 15000 });
  await page.click('.msd-profile [data-f="accent"] .ms-sw[data-v="#0F766E"]');
  await page.click('.mpf-save');
  await page.waitForFunction(() => !document.querySelector('.msd'));
  const p = await lab(page, () => JSON.parse(localStorage.getItem('le-mini-profile')));
  h.assert(p.name === 'Sunrise Valley School' && p.kind === 'school' && /^pic:/.test(p.logo) && p.accent === '#0F766E', 'kept in localStorage le-mini-profile (' + JSON.stringify(p).slice(0, 120) + ')');
  let s = (await state(page)).spec;
  h.assert.equal(s.school, 'Sunrise Valley School', 'name fills school');
  h.assert.equal(s.tagline, '22 Hill View Road, Nashik · 0253 555 0142', 'a mapping can be a function of the profile');
  h.assert(s.logo === p.logo && s.accent === '#0F766E', 'logo and colour too');
  await settled(page);
  h.assert(await page.evaluate(() => { const i = document.querySelector('.ms-sheet .dm-logo'); return !!i && /^blob:/.test(i.src); }), 'the logo is on the page');
  await page.click('.ms-undo');
  h.assert.equal((await state(page)).spec.school, 'Greenfield Public School', 'filling from the profile is one Undo step');
  h.assert(/Use my school profile/.test(await page.textContent('.ms-useprofile')), 'the button is named for the profile');
  await page.click('.ms-useprofile');
  h.assert.equal((await state(page)).spec.school, 'Sunrise Valley School', 'Use my school profile fills them again');
  /* the logo and the profile are still there after a reload; a template opens already filled in */
  await page.waitForTimeout(500);
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => window.LEMiniLab.ready.then(() => window.LEMiniLab.flush()));
  await page.waitForFunction(() => { const i = document.querySelector('.ms-sheet .dm-logo'); return !!i && i.complete && i.naturalWidth > 0; }, null, { timeout: 15000 });
  await page.click('.ms-left [data-pick="t:science"]');
  s = (await state(page)).spec;
  h.assert(s.title === 'Science check' && s.school === 'Sunrise Valley School' && s.logo === p.logo, 'a template opens with the profile filled in');
  h.assert.noErrors(page);
};

cases['shell+: an element from the Add menu is on the page, in print, in the picture, and survives a reload'] = async ({ browser, base, h }) => {
  const page = await shell(browser, base, h, 'desktop', DEMO);
  await page.click('.ms-addel');
  const labels = await page.evaluate(() => [...document.querySelectorAll('.ms-menu-add [data-add] b')].map((b) => b.textContent));
  h.assert.equal(labels.join('|'), 'QR code|Picture|Illustration|Icon|Sticker|Text box|Shape|Line|Signature line|School seal', 'ten labelled tiles');
  await page.click('.ms-menu-add [data-add="qr"]');
  await page.waitForSelector('.ms-sheet .mp-extras .mx-qr img');
  let s = await state(page);
  h.assert(s.extras.length === 1 && s.extras[0].kind === 'qr' && s.extras[0].page === 1 && s.selected === s.extras[0].id, 'a QR code element, selected (' + JSON.stringify(s.extras).slice(0, 140) + ')');
  h.assert(await page.isVisible('.ms-sel') && /QR code/.test(await page.textContent('.ms-sel-head')), 'its own settings show at the top of the settings');
  await page.fill('.ms-sel [data-f="text"] textarea', 'https://example.org/answers');
  await page.fill('.ms-sel [data-f="caption"] input', 'Scan for the answers');
  await page.waitForFunction(() => /Scan for the answers/.test(document.querySelector('.ms-sheet .mx-qr').textContent));
  h.assert.equal((await state(page)).extras[0].props.text, 'https://example.org/answers', 'the link is kept in the element');
  await lab(page, () => window.LEMiniLab.addElement('text', { text: 'Best of luck!', size: 20, bold: true }));
  await lab(page, () => window.LEMiniLab.addElement('seal', { name: 'Sunrise Valley School', sub: 'Nashik' }));
  await lab(page, () => window.LEMiniLab.addElement('shape', { shape: 'star', color: '#E11D48' }));
  await lab(page, () => window.LEMiniLab.addElement('sign', { label: 'Class teacher' }));
  await lab(page, () => window.LEMiniLab.select(''));
  s = await state(page);
  h.assert.equal(s.extras.map((e) => e.kind).join(','), 'qr,text,seal,shape,line', 'five elements beside the spec');
  h.assert.equal(Object.keys(s.spec).indexOf('extras'), -1, 'never inside the app\'s spec');
  /* the page carries no editing marks */
  const clean = await page.evaluate(() => { const pg = document.querySelector('.ms-sheet .mp-page'); return { frame: !!pg.querySelector('.ms-xsel, .ms-xh'), layer: pg.querySelectorAll(':scope > .mp-extras').length, n: pg.querySelectorAll('.mp-extras > .mx').length }; });
  h.assert(!clean.frame && clean.layer === 1 && clean.n === 5, 'one layer on the page with the five elements and nothing else');
  /* print */
  await page.evaluate(() => { window.__printed = -1; window.print = () => { window.__printed = document.querySelectorAll('#ms-printbox .mp-extras > .mx').length + (document.querySelector('#ms-printbox .ms-xsel') ? 100 : 0); }; });
  await page.click('.ms-dl'); await page.click('.ms-menu-dl [data-act="print"]');
  await page.waitForFunction(() => window.__printed >= 0);
  h.assert.equal(await page.evaluate(() => window.__printed), 5, 'the print copy has the elements and no selection frame');
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  const pdf = await h.pdfRead(browser, base, await page.pdf({ preferCSSPageSize: true, printBackground: true }));
  h.assert(/Best\s*of\s*luck/i.test(pdf.text) && /Class\s*teacher/i.test(pdf.text), 'the printout has the text box and the signature label as real text (' + pdf.text.slice(-80) + ')');
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  /* the picture (what Download PDF and Download pictures draw) */
  const ink = await page.evaluate(async () => {
    const ex = window.LEMiniLab.extras(), cv = await window.LEMiniLab.picture(1), g = cv.getContext('2d'), k = cv.width / 210;
    const count = (e, test) => { const d = g.getImageData(Math.round(e.x * k), Math.round(e.y * k), Math.round(e.w * k), Math.round(e.h * k)).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (test(d[i], d[i + 1], d[i + 2])) n++; return n / (d.length / 4); };
    const dark = (r, gg, b) => r < 80 && gg < 80 && b < 90, red = (r, gg, b) => r > 180 && gg < 90 && b < 120, blue = (r, gg, b) => b > 100 && r < 80;
    return { qr: count(ex[0], dark), text: count(ex[1], dark), seal: count(ex[2], blue), star: count(ex[3], red), sign: count(ex[4], dark), fallback: !!window.html2canvas };
  });
  h.assert(ink.qr > 0.2 && ink.text > 0.01 && ink.seal > 0.03 && ink.star > 0.15 && ink.sign > 0.005, 'every element is in the picture (' + JSON.stringify(ink) + ')');
  h.assert(!ink.fallback, 'drawn without the fallback');
  /* Download PDF still works with elements on the page */
  await page.click('.ms-dl');
  const dl = await h.capture(page, () => page.click('.ms-menu-dl [data-act="pdf"]'), 60000);
  h.assert.equal((await h.pdfRead(browser, base, dl.buf)).pages, 1, 'a one-page PDF');
  await page.waitForFunction(() => !window.LEMiniLab.state().busy);
  /* reload */
  await page.waitForTimeout(500);
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => window.LEMiniLab.ready.then(() => window.LEMiniLab.flush()));
  await page.waitForSelector('.ms-sheet .mp-extras .mx-qr img');
  s = await state(page);
  h.assert(s.extras.length === 5 && s.extras[0].props.caption === 'Scan for the answers', 'the elements come back after a reload');
  h.assert.equal(await page.locator('.ms-sheet .mp-extras > .mx').count(), 5, 'and are drawn');
  h.assert.noErrors(page);
};

cases['shell+: a page picture keeps the page\'s own font and line height'] = async ({ browser, base, h }) => {
  /* The page rule sets "font: 400 11pt/1.35 var(--mp-font)". Chrome writes that shorthand back as empty longhands, so a
     picture used to fall to the browser's serif and its own line height. The demo sets no font of its own. */
  const page = await shell(browser, base, h, 'desktop', DEMO);
  const r = await page.evaluate(async () => {
    const cv = await window.LEMiniLab.picture(1, 1), g = cv.getContext('2d');
    const rows = (n) => { const b = n.getBoundingClientRect(), pg = document.querySelector('.ms-sheet .mp-page').getBoundingClientRect(), k = cv.width / pg.width; return { y: Math.round((b.top - pg.top) * k), h: Math.round(b.height * k), x: Math.round((b.left - pg.left) * k), w: Math.round(b.width * k) }; };
    const q = [...document.querySelectorAll('.ms-sheet .dm-q')].map(rows);
    /* where the last question's rule is drawn in the picture: the rows of the page only line up when line height matches */
    const last = q[q.length - 1], yy = last.y + last.h - 1, d = g.getImageData(last.x + 10, yy - 3, 1, 7).data;
    let line = false; for (let i = 0; i < d.length; i += 4) if (d[i] < 235) line = true;
    return { line, y: yy };
  });
  h.assert(r.line, 'the rule under the last question is where the screen has it (' + JSON.stringify(r) + ')');
  h.assert.noErrors(page);
};

cases['shell+: an element is selected, dragged, resized and turned with the mouse, nudged with the keys, and undone'] = async ({ browser, base, h }) => {
  const page = await shell(browser, base, h, 'desktop', DEMO);
  await lab(page, () => window.LEMiniLab.addElement('shape', { shape: 'round', color: '#0F766E' }));
  await lab(page, () => window.LEMiniLab.select(''));
  const el = async () => (await state(page)).extras[0];
  const e0 = await el();
  const box = await page.locator('.ms-sheet .mx').first().boundingBox();
  const mid = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await h.drag(page, mid, { x: mid.x + 70, y: mid.y + 40 });
  const e = await el();
  h.assert(e.x > e0.x + 10 && e.y > e0.y + 5, 'a drag moves it (' + e0.x + ',' + e0.y + ' to ' + e.x + ',' + e.y + ')');
  h.assert.equal((await state(page)).selected, e.id, 'and selects it');
  h.assert.equal(await page.locator('.ms-sheet .ms-xsel .ms-xh').count(), 5, 'the frame has four corners and a turn handle');
  const px = (await state(page)).zoom * 96 / 25.4;
  const fr = await page.locator('.ms-xsel').boundingBox();
  h.assert(Math.abs(fr.width - e.w * px) < 3 && Math.abs(fr.x - (await page.locator('.ms-sheet .mx').first().boundingBox()).x) < 3, 'the frame sits on the element');
  const se = await page.locator('.ms-xh-se').boundingBox();
  await h.drag(page, { x: se.x + se.width / 2, y: se.y + se.height / 2 }, { x: se.x + 50, y: se.y + 44 });
  const e2 = await el();
  h.assert(e2.w > e.w + 5 && e2.h > e.h + 5 && Math.abs(e2.x - e.x) < 0.6 && Math.abs(e2.y - e.y) < 0.6, 'a corner resizes it and the opposite corner stays (' + e.w + 'x' + e.h + ' to ' + e2.w + 'x' + e2.h + ')');
  const rot = await page.locator('.ms-xh-rot').boundingBox(), f2 = await page.locator('.ms-xsel').boundingBox();
  await h.drag(page, { x: rot.x + rot.width / 2, y: rot.y + rot.height / 2 }, { x: f2.x + f2.width + 80, y: f2.y + f2.height / 2 });
  const e3 = await el();
  h.assert.equal(e3.rot, 90, 'the round handle turns it, and snaps to a quarter turn');
  /* keys */
  await page.locator('.ms-xsel').focus();
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Shift+ArrowDown');
  const e4 = await el();
  h.assert(Math.abs(e4.x - e3.x - 2) < 0.01 && Math.abs(e4.y - e3.y - 5) < 0.01, 'arrows nudge by 1 mm, with Shift by 5');
  await page.keyboard.press('Control+d');
  h.assert.equal((await state(page)).extras.length, 2, 'Ctrl+D duplicates');
  await page.waitForFunction(() => document.activeElement && document.activeElement.classList.contains('ms-xsel'));
  await page.keyboard.press('Delete');
  h.assert.equal((await state(page)).extras.length, 1, 'Delete removes the selected one');
  /* the card: order, duplicate, delete are labelled buttons */
  await lab(page, () => window.LEMiniLab.select(window.LEMiniLab.extras()[0].id));
  const acts = await page.evaluate(() => [...document.querySelectorAll('.ms-sel-acts button')].map((b) => b.textContent.trim()));
  h.assert.equal(acts.join('|'), 'Duplicate|Bring to front|Send to back|Delete', 'labelled actions');
  await page.click('.ms-sel [data-f="look"] [role="radio"]:nth-child(2)');
  h.assert.equal((await el()).props.look, 'line', 'its own settings change it');
  await page.click('.ms-sel-acts .is-del');
  h.assert.equal((await state(page)).extras.length, 0, 'Delete');
  h.assert(!(await page.isVisible('.ms-sel')), 'and its settings go');
  await page.click('.ms-undo');
  h.assert.equal((await state(page)).extras.length, 1, 'Undo brings the element back');
  h.assert.noErrors(page);
};

cases['shell+: text marked with env.edit is typed on the page: Enter commits one Undo step, Escape cancels'] = async ({ browser, base, h }) => {
  const page = await shell(browser, base, h, 'desktop', DEMO);
  const marked = await page.evaluate(() => [...document.querySelectorAll('.ms-sheet [data-ed]')].map((n) => n.getAttribute('data-ed')));
  h.assert(marked.includes('title') && marked.includes('school') && marked.includes('questions.1.text'), 'the app marked its texts (' + marked.join(',') + ')');
  const title = page.locator('.ms-sheet .dm-title');
  await title.click();
  h.assert.equal(await title.getAttribute('contenteditable'), 'plaintext-only', 'a click makes it a plain text box in place');
  await page.keyboard.press('End');
  await page.keyboard.type(' for Friday');
  h.assert.equal((await state(page)).spec.title, 'Class test', 'nothing is committed while typing');
  await page.keyboard.press('Enter');
  h.assert.equal((await state(page)).spec.title, 'Class test for Friday', 'Enter commits');
  h.assert.equal(await page.inputValue('.ms-f-text[data-f="title"] input'), 'Class test for Friday', 'the settings panel shows the same value');
  await settled(page);
  h.assert((await pageText(page)).includes('Class test for Friday'), 'the page is drawn with it');
  h.assert.equal(await page.locator('.ms [contenteditable]').count(), 0, 'and nothing is left editable');
  await page.click('.ms-undo');
  h.assert.equal((await state(page)).spec.title, 'Class test', 'one Undo takes it back');
  h.assert(!(await state(page)).canUndo, 'it was a single step');
  /* Escape */
  await page.locator('.ms-sheet .dm-school').click();
  await page.keyboard.type('zzz');
  await page.keyboard.press('Escape');
  h.assert.equal((await state(page)).spec.school, 'Greenfield Public School', 'Escape cancels');
  h.assert.equal((await page.locator('.ms-sheet .dm-school').textContent()).trim(), 'Greenfield Public School', 'and the page shows the old words');
  /* a path into a list; clicking away commits */
  const q = page.locator('.ms-sheet .dm-q .dm-text').nth(1);
  await q.click();
  await page.keyboard.press('Control+a');
  await page.keyboard.type('Name three planets.');
  await page.locator('.ms-sheet .dm-n').first().click({ force: true });
  h.assert.equal((await state(page)).spec.questions[1].text, 'Name three planets.', 'a path such as questions.1.text is set, on blur');
  /* a redraw that lands while a person types (a setting changed a moment before) keeps their words and the caret */
  await settled(page);
  await title.click();
  await page.keyboard.press('End');
  await page.keyboard.type(' two');
  await page.evaluate(() => window.LEMiniLab.set({ klass: 'Class 7' }));
  h.assert.equal(await page.locator('.ms-sheet .dm-title').getAttribute('contenteditable'), 'plaintext-only', 'the edit moves to the redrawn page');
  await page.keyboard.type('!');
  await page.keyboard.press('Enter');
  h.assert.equal((await state(page)).spec.title, 'Class test two!', 'and nothing typed is lost');
  /* an output ends the edit first, so a picture never has a caret or an outline in it */
  await settled(page);
  await title.click();
  await page.click('.ms-dl');
  h.assert.equal(await page.locator('.ms [contenteditable]').count(), 0, 'opening a menu ends the edit');
  await page.keyboard.press('Escape');
  h.assert.noErrors(page);
};

cases['shell+: the picker puts a sample in an image control and an illustration on the page; stock asks first and keeps the credit'] = async ({ browser, base, h }) => {
  const page = await shell(browser, base, h, 'desktop', DEMO);
  const jpg = require('fs').readFileSync(h.PHOTO(1));
  let searches = 0;
  await page.route(/^https:\/\/api\.openverse\.org\//, (route) => {
    if (/thumb/.test(route.request().url())) return route.fulfill({ status: 200, contentType: 'image/jpeg', body: jpg });
    searches++;
    return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ result_count: 2, page_count: 1, page: 1, results: [1, 2].map((i) => ({ id: 'ov' + i, title: 'Children reading ' + i, url: 'https://live.staticflickr.com/x/photo' + i + '.jpg', thumbnail: 'https://api.openverse.org/v1/images/ov' + i + '/thumb/', width: 900, height: 600, creator: 'Asha Rao', license: 'by', license_version: '2.0', foreign_landing_url: 'https://www.flickr.com/photos/x/' + i, attribution: '"Children reading" by Asha Rao is licensed under CC BY 2.0.' })) }) });
  });
  await page.route(/^https:\/\/live\.staticflickr\.com\//, (route) => route.fulfill({ status: 200, contentType: 'image/jpeg', headers: { 'access-control-allow-origin': '*' }, body: jpg }));
  /* an image control opens the picker */
  await page.click('.ms-f-image[data-f="logo"] [data-k="logo:choose"]');
  await page.waitForSelector('.msd-picker .mpk-tab');
  const tabs = await page.evaluate(() => [...document.querySelectorAll('.mpk-tab')].map((b) => b.textContent));
  h.assert.equal(tabs.join('|'), 'Your photos|Samples|Stock photos|Illustrations|Icons|Stickers', 'six tabs');
  h.assert(await page.isVisible('.mpk-drop'), 'Your photos offers a picture from this device');
  await page.click('.mpk-tab[data-tab="samples"]');
  await page.waitForSelector('.mpk-grid .mpk-tile');
  await page.click('.mpk-grid .mpk-tile:nth-child(1)');
  await page.waitForFunction(() => !document.querySelector('.msd'));
  h.assert.equal((await state(page)).spec.logo, 'sample:books-01', 'a sample picture is the control\'s value');
  await settled(page);
  h.assert(await page.evaluate(() => { const i = document.querySelector('.ms-sheet .dm-logo'); return !!i && /books-01\.jpg$/.test(i.src); }), 'and it is on the page');
  h.assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-k')), 'logo:choose', 'focus comes back to the button');
  /* stock: nothing is asked of a library before the person says yes */
  await page.click('.ms-f-image[data-f="logo"] [data-k="logo:choose"]');
  await page.click('.mpk-tab[data-tab="stock"]');
  await page.waitForSelector('.mpk-consent');
  h.assert.equal(searches, 0, 'no search before consent');
  h.assert(/Openverse/.test(await page.textContent('.mpk-consent')), 'the question names who receives the search words');
  await page.click('.mpk-consent .btn-primary');
  await page.fill('.mpk-q', 'children reading');
  await page.click('.mpk-go');
  await page.waitForSelector('.mpk-grid.is-stock .mpk-tile');
  h.assert(/Asha Rao/.test(await page.textContent('.mpk-grid.is-stock .mpk-tile .mpk-cap')), 'a result shows who made it and its licence');
  await page.click('.mpk-grid.is-stock .mpk-tile:nth-child(1)');
  await page.waitForFunction(() => !document.querySelector('.msd'), null, { timeout: 20000 });
  const logo = (await state(page)).spec.logo;
  h.assert(/^pic:/.test(logo), 'the photo is fetched once and kept on the device under a key (' + logo + ')');
  h.assert(/Asha Rao/.test(await page.textContent('.ms-credits')) && /Openverse/.test(await page.textContent('.ms-credits')), 'its credit is listed with the settings');
  h.assert.equal(await page.getAttribute('.ms-credit-list a', 'rel'), 'noopener noreferrer', 'the credit links out safely');
  /* an illustration as an element */
  await page.click('.ms-addel'); await page.click('.ms-menu-add [data-add="illus"]');
  await page.waitForSelector('.msd-picker .mpk-grid .mpk-tile');
  h.assert.equal(await page.getAttribute('.mpk-tab[aria-selected="true"]', 'data-tab'), 'illus', 'the picker opens on Illustrations');
  await page.click('.mpk-grid .mpk-tile:nth-child(1)');
  await page.waitForFunction(() => !document.querySelector('.msd'), null, { timeout: 20000 });
  await page.waitForSelector('.ms-sheet .mx-illus img');
  let s = await state(page);
  h.assert(s.extras.length === 1 && s.extras[0].kind === 'illus' && /^pic:/.test(s.extras[0].props.key), 'an illustration element with a kept picture');
  /* an icon keeps its drawing in the element, and takes a colour */
  await lab(page, () => window.LEMiniLab.select(''));
  await page.click('.ms-addel'); await page.click('.ms-menu-add [data-add="icon"]');
  await page.waitForSelector('.msd-picker .mpk-grid.is-icons .mpk-tile');
  await page.click('.mpk-grid.is-icons .mpk-tile:nth-child(2)');
  await page.waitForFunction(() => !document.querySelector('.msd'));
  s = await state(page);
  h.assert(s.extras[1].kind === 'icon' && /^<svg/.test(s.extras[1].props.svg), 'an icon element');
  await page.click('.ms-sel [data-f="color"] .ms-sw[data-v="#BE123C"]');
  h.assert.equal((await state(page)).extras[1].props.color, '#BE123C', 'in the colour picked');
  /* after a reload the kept pictures and the credit are still there */
  await page.waitForTimeout(500);
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => window.LEMiniLab.ready.then(() => window.LEMiniLab.flush()));
  await page.waitForFunction(() => { const a = document.querySelector('.ms-sheet .dm-logo'), b = document.querySelector('.ms-sheet .mx-illus img'); return a && b && a.complete && a.naturalWidth > 0 && b.complete && b.naturalWidth > 0; }, null, { timeout: 15000 });
  h.assert(/Asha Rao/.test(await page.textContent('.ms-credits')), 'the credit is kept with the picture');
  h.assert.noErrors(page);
};

cases['shell+: menus show what they offer: tiles, a menu for a long list, fonts in their own face, palettes'] = async ({ browser, base, h }) => {
  const page = await shell(browser, base, h, 'desktop', DEMO);
  await page.click('.ms-fold-h[data-k="fold:Layout"]');
  h.assert.equal(await page.locator('.ms-f-select[data-f="layout"] .ms-tile .ms-v-ico svg').count(), 2, 'options with { icon } draw as tiles with the icon');
  h.assert.equal(await page.locator('.ms-f-select[data-f="numbering"] .ms-tile .ms-v-txt').count(), 3, 'options with { sample } show the sample');
  await page.click('.ms-f-select[data-f="numbering"] [data-k="numbering:1"]');
  h.assert.equal((await state(page)).spec.numbering, 'a', 'a tile picks');
  h.assert.equal(await page.getAttribute('.ms-f-select[data-f="numbering"] [data-k="numbering:1"]', 'aria-checked'), 'true', 'and is marked');
  await page.keyboard.press('ArrowRight');
  h.assert.equal((await state(page)).spec.numbering, 'Q', 'arrow keys move through the tiles');
  /* a long list: a button that opens a menu */
  const mb = page.locator('.ms-f-select[data-f="klass"] .ms-menub');
  h.assert.equal((await mb.textContent()).trim(), 'Class 5', 'the button shows the choice made');
  await mb.click();
  h.assert.equal(await page.locator('.ms-pm .ms-pm-opt').count(), 12, 'the menu lists every choice');
  h.assert.equal((await page.textContent('.ms-pm-opt[aria-selected="true"]')).trim(), 'Class 5', 'the current one is marked');
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
  h.assert.equal((await state(page)).spec.klass, 'Class 6', 'arrow and Enter pick');
  h.assert.equal(await page.locator('.ms-pm').count(), 0, 'the menu closes');
  h.assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-k')), 'klass', 'focus returns to its button');
  await mb.click(); await page.keyboard.press('Escape');
  h.assert.equal(await page.locator('.ms-pm').count(), 0, 'Escape closes it');
  /* a colour without options offers a palette */
  await page.click('.ms-fold-h[data-k="fold:Look"]');
  h.assert(await page.locator('.ms-f-color[data-f="accent"] .ms-sw').count() >= 8, 'a palette of colours');
  /* design styles as pictures in the settings */
  await page.click('.ms-fold-h[data-k="fold:Design style"]');
  await page.click('.ms-right .ms-look[data-k="look:colour-pop"]');
  h.assert.equal((await state(page)).spec.look, 'colour-pop', 'a style from the settings');
  h.assert(/Uses more ink/.test(await page.textContent('.ms-right .ms-look[data-k="look:colour-pop"]')), 'a heavy style says it uses more ink');
  /* a long font list (calendar: 14 families) is a menu, each family in its own face */
  const cal = await shell(browser, base, h, 'desktop', '/calendar-maker/');
  await cal.click('.ms-fold-h[data-k="fold:Look"]');
  const fb = cal.locator('.ms-f-font .ms-menub');
  await fb.scrollIntoViewIfNeeded();
  await fb.click();
  const faces = await cal.evaluate(() => [...document.querySelectorAll('.ms-pm-opt b')].map((b) => [b.textContent, b.style.fontFamily]));
  h.assert(faces.length >= 12 && faces.every((f) => f[1].indexOf(f[0]) >= 0), 'every font is shown in its own face (' + faces.length + ')');
  await cal.click('.ms-pm-opt:nth-child(8)');
  h.assert.equal((await state(cal)).spec.font, faces[7][0], 'and picks');
  h.assert.noErrors(page);
  h.assert.noErrors(cal);
};

cases['shell+: the AI step: a prompt to copy, links that only open, a live count, Add and Replace'] = async ({ browser, base, h }) => {
  const page = await shell(browser, base, h, 'desktop', DEMO);
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  h.assert(/questions/.test(await page.textContent('.ms-qai')), 'the settings have a short cut named for what is imported');
  await page.click('.ms-qai');
  await page.waitForSelector('.ms.is-wizard .mw-prompt');
  h.assert.equal((await state(page)).wizard.kind, 'import', 'it opens the wizard on the import step');
  h.assert(/Write 10 medium questions for a General knowledge test for Class 5/.test(await page.inputValue('.mw-prompt')), 'the prompt is built from the spec and the answers');
  await page.fill('.mw-form [data-f="topic"] input', 'The water cycle');
  await page.click('.mw-form [data-f="level"] [role="radio"]:nth-child(3)');
  await page.click('.mw-form [data-k="count:more"]');
  const prompt = await page.inputValue('.mw-prompt');
  h.assert(/Write 11 hard questions/.test(prompt) && /"The water cycle"/.test(prompt), 'the prompt follows the answers (' + prompt.slice(0, 80) + ')');
  await page.click('.mw-copy');
  await page.waitForFunction(() => /Copied/.test(document.querySelector('.mw-copy').textContent));
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => null));
  if (clip != null) h.assert.equal(clip.replace(/\r/g, ''), prompt, 'Copy prompt puts it on the clipboard');
  const links = await page.evaluate(() => [...document.querySelectorAll('.mw-links a')].map((a) => [a.textContent.trim(), a.getAttribute('href'), a.target, a.rel]));
  h.assert.equal(links.map((l) => l[0]).join('|'), 'Open ChatGPT|Open Gemini|Open Grok', 'three labelled links');
  h.assert(links.every((l) => /^https:\/\/[a-z.]+\/[a-z]*$/.test(l[1]) && l[2] === '_blank' && /noopener/.test(l[3])), 'they open a new tab and carry nothing (' + links.map((l) => l[1]).join(' ') + ')');
  /* paste: a live count, forgiving of stray text */
  h.assert(await page.isDisabled('.mw-add') && await page.isDisabled('.mw-replace'), 'nothing to add before an answer is pasted');
  await page.fill('.mw-paste', 'Sure! Here are your questions:\n\n1. What is evaporation? [1]\n2) **Name the three states of water.** (3 marks)\n- not a question\nQ3: Why does a puddle dry up? [2]\n\nHope this helps!');
  await page.waitForFunction(() => /Found 3 questions, 6 marks/.test(document.querySelector('.mw-found').textContent));
  await page.click('.mw-add');
  let qs = (await state(page)).spec.questions;
  h.assert(qs.length === 7 && qs[6].text === 'Why does a puddle dry up?' && qs[5].marks === 3, 'Add puts them after the ones there (' + qs.length + ')');
  h.assert(await page.isDisabled('.mw-add'), 'the same answer is not added twice by mistake');
  await page.fill('.mw-paste', '```json\n[{"text":"What is condensation?","marks":2}]\n```');
  await page.waitForFunction(() => /Found 1 question,/.test(document.querySelector('.mw-found').textContent));
  await page.click('.mw-replace');
  qs = (await state(page)).spec.questions;
  h.assert(qs.length === 1 && qs[0].text === 'What is condensation?', 'Replace swaps them; a JSON block is read too');
  await page.fill('.mw-paste', 'I cannot help with that.');
  await page.waitForFunction(() => document.querySelector('.mw-found').classList.contains('is-bad'));
  h.assert(/No questions were found/.test(await page.textContent('.mw-found')), 'what the app says when nothing could be read, in plain words');
  h.assert(await page.isDisabled('.mw-replace'), 'and nothing can be added');
  await settled(page);
  h.assert((await pageText(page)).includes('What is condensation?'), 'the live page shows the imported question');
  h.assert.noErrors(page);
};

cases['shell+: a saved copy and a settings file carry the elements, and a file is cleaned on the way in'] = async ({ browser, base, h }) => {
  const page = await shell(browser, base, h, 'desktop', DEMO);
  await lab(page, () => window.LEMiniLab.addElement('text', { text: 'Kept words' }));
  await lab(page, () => window.LEMiniLab.select(''));
  await page.click('.ms-save');
  await page.click('.ms-dl');
  const dl = await h.capture(page, () => page.click('.ms-menu-dl [data-act="savefile"]'));
  const data = JSON.parse(dl.buf.toString('utf8'));
  h.assert(Array.isArray(data.extras) && data.extras.length === 1 && data.extras[0].props.text === 'Kept words' && data.spec.extras === undefined, 'the file has the elements beside the spec');
  await page.click('.ms-reset');
  h.assert.equal((await state(page)).extras.length, 0, 'Start again clears the elements');
  await page.click('.ms-saved .ms-pick');
  h.assert.equal((await state(page)).extras.length, 1, 'a saved copy brings its elements back');
  data.extras = [{ kind: 'text', page: 1, x: 20, y: 20, w: 60, h: 10, props: { text: 'From a file', size: 99999, color: 'red', evil: '<script>' } }, { kind: 'nonsense', props: {} }, { kind: 'icon', x: 'NaN', props: { svg: '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>' } }];
  await page.setInputFiles('.ms-file', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  await page.waitForFunction(() => window.LEMiniLab.state().extras.some((e) => e.props.text === 'From a file'));
  const ex = (await state(page)).extras;
  h.assert(ex.length === 2 && ex[0].props.size === 96 && /^#[0-9A-F]{6}$/.test(ex[0].props.color) && ex[0].props.evil === undefined && typeof ex[1].x === 'number', 'unknown kinds go, values are held to their ranges (' + JSON.stringify(ex).slice(0, 160) + ')');
  h.assert.equal(await page.locator('.ms-sheet .mp-extras script').count(), 0, 'markup in an element is only ever a picture, never live');
  /* what is kept on the device is cleaned as well: a broken list still opens */
  await page.goto(base + '/404.html', { waitUntil: 'load' });
  await page.evaluate(() => { const k = 'le-mini-demo', d = JSON.parse(localStorage.getItem(k)); d.extras = [{ kind: 'image' }, { kind: 'qr', props: null, x: 'a', w: -5 }, 7, null, { kind: 'seal', props: { name: 12 } }]; localStorage.setItem(k, JSON.stringify(d)); });
  await page.goto(base + DEMO, { waitUntil: 'networkidle' });
  await page.evaluate(() => window.LEMiniLab.ready.then(() => window.LEMiniLab.flush()));
  const kept = (await state(page)).extras;
  h.assert(kept.length === 3 && kept.every((e) => e.w >= 2 && e.props && typeof e.id === 'string'), 'a list from storage is cleaned before it is drawn (' + JSON.stringify(kept).slice(0, 160) + ')');
  h.assert.equal(await page.locator('.ms-sheet .mp-extras > .mx').count(), 3, 'and drawn');
  h.assert.noErrors(page);
};

cases['shell+: phones 320 to 430: page in view, sheets, 44 px targets, 16 px inputs, touch moves an element'] = async ({ browser, base, h }) => {
  for (const vp of [{ width: 320, height: 640 }, { width: 360, height: 740 }, { width: 390, height: 844 }, { width: 430, height: 932 }]) {
    const page = await h.open(browser, base, DEMO, 'phone', { viewport: vp });
    await page.waitForFunction(() => window.LEMiniLab);
    await page.evaluate(() => window.LEMiniLab.ready.then(() => window.LEMiniLab.flush()));
    const tag = vp.width + ' px: ';
    h.assert(await h.noOverflow(page), tag + 'no sideways scroll');
    const lay = await page.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(); const top = r('.ms-top'), st = r('.ms-stage'), tabs = r('.ms-tabs'), dl = r('.ms-dl'); return { top: Math.round(top.height), dl: dl.right <= innerWidth && dl.top < 60, stage: Math.round(st.height / innerHeight * 100) / 100, tabsIn: tabs.bottom <= innerHeight, panel: Math.round(innerHeight - tabs.bottom) }; });
    h.assert(lay.dl, tag + 'Download is in the first row of the top bar (' + JSON.stringify(lay) + ')');
    h.assert(lay.stage > 0.3 && lay.tabsIn && lay.panel > 120, tag + 'the page, the row of five and the panel all fit one screen (' + JSON.stringify(lay) + ')');
    const row = await page.evaluate(() => [...document.querySelectorAll('.ms-tabs button')].filter((b) => b.offsetParent).map((b) => b.textContent));
    h.assert.equal(row.join('|'), 'Templates|Settings|Add|Wizard|More', tag + 'the row under the pages');
    /* the page stays in view while the panel scrolls */
    await page.click('.ms-tabs [data-tab="settings"]');
    await page.evaluate(() => document.querySelector('.ms-right').scrollTo(0, 900));
    const seen = await page.evaluate(() => { const r = document.querySelector('.ms-sheet').getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight / 2 && window.scrollY === 0; });
    h.assert(seen, tag + 'the page is still on screen after scrolling the settings');
    /* targets and inputs */
    for (const f of ['Layout', 'Look', 'Paper']) await page.click('.ms-fold-h[data-k="fold:' + f + '"]');
    await page.waitForTimeout(300);   /* a pressed button is drawn a little smaller for a moment */
    const small = await page.evaluate(() => { const bad = []; document.querySelectorAll('.ms button, .ms a, .ms input, .ms textarea').forEach((n) => { if (n.offsetParent === null || n.type === 'file' || /ms-pick|ms-zb|ms-brand|ms-about-link/.test(n.className)) return; const r = n.getBoundingClientRect(); if (r.width && r.height < 43.5) bad.push((n.className || n.tagName) + ' ' + Math.round(r.height)); }); return [...new Set(bad)]; });
    h.assert.equal(small.join(', '), '', tag + 'every control is at least 44 px tall');
    const tiny = await page.evaluate(() => [...document.querySelectorAll('.ms input, .ms textarea')].filter((n) => n.offsetParent !== null && !/range|color|file/.test(n.type) && parseFloat(getComputedStyle(n).fontSize) < 16).length);
    h.assert.equal(tiny, 0, tag + 'text boxes are 16 px, so a phone does not zoom in on them');
    /* a long list is a sheet from the bottom */
    const mb = page.locator('.ms-f-select[data-f="klass"] .ms-menub');
    await mb.scrollIntoViewIfNeeded(); await mb.click();
    await page.waitForTimeout(260);
    const sheet = await page.evaluate(() => { const b = document.querySelector('.ms-pm.is-sheet .ms-pm-box').getBoundingClientRect(), o = document.querySelector('.ms-pm-opt').getBoundingClientRect(); return { bottom: Math.abs(b.bottom - innerHeight) < 2, wide: b.left === 0 && Math.abs(b.right - innerWidth) < 1, row: o.height, close: document.querySelector('.ms-pm-close').textContent }; });
    h.assert(sheet.bottom && sheet.wide && sheet.row >= 43.5 && sheet.close === 'Close', tag + 'a sheet from the bottom with 44 px rows and a labelled Close (' + JSON.stringify(sheet) + ')');
    await page.click('.ms-pm-close');
    /* Add is a sheet too; an element is dragged by touch */
    await page.click('.ms-tabs [data-go="add"]');
    await page.waitForTimeout(260);
    const add = await page.locator('.ms-menu-add').boundingBox();
    h.assert(add && Math.abs(add.y + add.height - vp.height) < 2 && add.x === 0, tag + 'Add opens from the bottom');
    await page.click('.ms-menu-add [data-add="shape"]');
    await page.waitForSelector('.ms-sheet .mx-shape');
    h.assert(await page.isVisible('.ms-sel'), tag + 'the new element\'s settings show under the page');
    const e0 = (await state(page)).extras[0];
    await page.evaluate(() => { const st = document.querySelector('.ms-stage'), n = document.querySelector('.ms-sheet .mx'); st.scrollTop += n.getBoundingClientRect().top - st.getBoundingClientRect().top - 60; });
    const b = await page.locator('.ms-sheet .mx').first().boundingBox();
    await h.touchDrag(page, { x: b.x + b.width / 2, y: b.y + b.height / 2 }, { x: b.x + b.width / 2 - 40, y: b.y + b.height / 2 + 30 });
    const e1 = (await state(page)).extras[0];
    h.assert(e1.x < e0.x - 5 && e1.y > e0.y + 3, tag + 'a touch drag moves it (' + e0.x + ',' + e0.y + ' to ' + e1.x + ',' + e1.y + ')');
    const hs = await page.locator('.ms-xh-se').boundingBox();
    await h.touchDrag(page, { x: hs.x + hs.width / 2, y: hs.y + hs.height / 2 }, { x: hs.x + hs.width / 2 + 24, y: hs.y + hs.height / 2 + 20 });
    const e2 = (await state(page)).extras[0];
    h.assert(e2.w > e1.w + 2, tag + 'a touch drag on a corner resizes it (' + e1.w + ' to ' + e2.w + ')');
    /* the wizard fills the screen under the page, with Back and Next at the bottom */
    await page.evaluate(() => window.LEMiniLab.select(''));
    await page.click('.ms-tabs [data-go="wizard"]');
    await page.waitForSelector('.ms.is-wizard .mw-title');
    await page.click('.mw-next');
    await page.waitForTimeout(300);   /* the press scale of the button has ended */
    const wz = await page.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(); const f = r('.mw-foot'), st = r('.ms-stage'), nx = r('.mw-next'); return { foot: Math.abs(f.bottom - innerHeight) < 2, page: st.height > 120, next: nx.height >= 43.5, tabs: !!document.querySelector('.ms-tabs').offsetParent }; });
    h.assert(wz.foot && wz.page && wz.next && !wz.tabs, tag + 'the wizard: page on top, Back and Next at the bottom (' + JSON.stringify(wz) + ')');
    h.assert(await h.noOverflow(page), tag + 'still no sideways scroll');
    await page.click('.mw-close');
    /* typing on the page with a tap */
    await page.evaluate(() => { document.querySelector('.ms-stage').scrollTop = 0; });
    await page.locator('.ms-sheet .dm-n').first().tap();   /* the first tap after a touch drag only ends the drag gesture in Chromium */
    await page.locator('.ms-sheet .dm-title').tap();
    h.assert.equal(await page.locator('.ms-sheet .dm-title').getAttribute('contenteditable'), 'plaintext-only', tag + 'a tap on a text edits it in place');
    await page.keyboard.press('Escape');
    h.assert.noErrors(page);
    await page.context().close();
  }
};

module.exports = cases;
