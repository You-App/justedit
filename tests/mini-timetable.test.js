'use strict';
/* Timetable maker (assets/js/mini/timetable.js): the AI week reader against answers written the way ChatGPT, Gemini
   and Grok write them, making periods from a start time, every allowed design style on every template, the wizard,
   the school profile, typing on the page (an empty box too), and phones. */
const PREVIEW = '/scripts/mini/preview.html';
const STUDIO = '/scripts/mini/studio-dev.html?app=timetable';
const cases = {};

async function lab(browser, base, h) {
  const page = await h.open(browser, base, PREVIEW, 'desktop');
  await page.waitForFunction(() => window.MiniPreview && window.LE && window.LE.mini);
  await page.evaluate(() => window.LE.mini.load('timetable'));
  return page;
}
async function studio(browser, base, h, viewport, opts) {
  const page = await h.open(browser, base, STUDIO, viewport || 'desktop', opts);
  await page.waitForFunction(() => window.LEMiniLab);
  await page.evaluate(() => window.LEMiniLab.ready.then(() => window.LEMiniLab.flush()));
  await page.waitForSelector('.ms[data-state="ready"] .ms-sheet .mp-page');
  return page;
}
const state = (page) => page.evaluate(() => window.LEMiniLab.state());
const settled = (page) => page.evaluate(() => new Promise((r) => setTimeout(r, 220)).then(() => window.LEMiniLab.flush())).then(() => page.waitForTimeout(60));

/* Runs in the page: parse(reply) against the Class 7B week (five days, eight teaching periods). */
function parseIn(reply) {
  const M = window.LE.mini, def = M.get('timetable'), spec = M.clean(def, M.templateSpec(def, 'secondary-week'));
  try {
    const r = def.ai.parse(reply, spec);
    return { count: r.count, summary: r.summary, notes: r.notes, days: r.patch.days.map((d) => d.name + ': ' + d.cells.join(' | ')), kind: r.patch.kind };
  } catch (e) { return { error: e.message }; }
}
const ROW = ['English / Mrs Rao', 'Maths / Mr Mehta', 'Science / Ms Nair', 'Hindi / Mrs Sharma', 'French / Ms Fernandes', 'Social studies / Mr Thomas', 'Computer / Mr Iyer', 'Computer / Mr Iyer'];
const REPLIES = {
  chatgpt: 'Here is a balanced timetable:\n\n' + ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].map((d) => d + ': ' + ROW.join(' | ')).join('\n') + '\n\nEach subject gets the periods it needs.',
  gemini: 'Okay, here is the weekly plan.\n\n* **Monday:** English (Mrs Rao), Maths (Mr Mehta), Science (Ms Nair), Hindi (Mrs Sharma), French (Ms Fernandes), Social studies (Mr Thomas), Free, PE (Mr Khan)\n' +
    '* **Tuesday:** Maths (Mr Mehta), English (Mrs Rao), Science (Ms Nair), Science (Ms Nair), Hindi (Mrs Sharma), Art (Ms Das), Art (Ms Das), Library (Ms George)\n',
  tableDown: '| Day | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |\n|---|---|---|---|---|---|---|---|---|\n| **Monday** | ' + ROW.join(' | ') + ' |\n| Tuesday | ' + ROW.slice().reverse().join(' | ') + ' |',
  tableAcross: '| Period | Monday | Tuesday | Wednesday |\n|:--|:--|:--|:--|\n| 1 (8:00) | English / Mrs Rao | Maths / Mr Mehta | Science / Ms Nair |\n| Break | Break | Break | Break |\n| 2 (8:40) | Maths / Mr Mehta | English / Mrs Rao | - |\n| 3 | Science / Ms Nair | Hindi / Mrs Sharma | English / Mrs Rao |',
  json: '```json\n{"Monday": ["English / Mrs Rao", "Maths / Mr Mehta"], "Wednesday": [{"subject": "Science", "teacher": "Ms Nair"}, "Free"]}\n```',
  grok: '**Weekly timetable**\r\n\r\n- Monday - 1. English / Mrs Rao | 2. Maths / Mr Mehta | 3. Science / Ms Nair | 4. Hindi / Mrs Sharma | 5. French / Ms Fernandes | 6. Social studies / Mr Thomas | 7. Free | 8. Free\r\n- Thu: English / Mrs Rao | Maths / Mr Mehta (double) | Maths / Mr Mehta (double) | Science / Ms Nair | Hindi / Mrs Sharma | PE / Mr Khan | Art / Ms Das | Art / Ms Das\r\n'
};

cases['ai: a week is read from day lines, bullets, tables either way round, JSON and Grok\'s numbering'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const r = {};
  for (const k of Object.keys(REPLIES)) r[k] = await page.evaluate(parseIn, REPLIES[k]);
  h.assert.equal(r.chatgpt.count, 5, 'ChatGPT: five day lines (' + JSON.stringify(r.chatgpt).slice(0, 300) + ')');
  h.assert.equal(r.chatgpt.days[2], 'Wednesday: ' + ROW.join(' | '), 'each box is kept as Subject / Teacher');
  h.assert.equal(r.chatgpt.summary, 'Found 5 days with 40 lessons.', 'the summary line');
  h.assert.equal(r.gemini.count, 2, 'Gemini: bold days in bullets, commas between lessons');
  h.assert(/^Monday: English \/ Mrs Rao \| Maths \/ Mr Mehta .* \|  \| PE \/ Mr Khan$/.test(r.gemini.days[0]), '"Subject (Teacher)" becomes Subject / Teacher and Free an empty box (' + r.gemini.days[0] + ')');
  h.assert(/^Wednesday: Science \/ Ms Nair/.test(r.gemini.days[2]), 'days not in the answer keep their boxes');
  h.assert.equal(r.tableDown.count, 2, 'a table with the days down the side');
  h.assert.equal(r.tableDown.days[1], 'Tuesday: ' + ROW.slice().reverse().join(' | '), 'its rows go to the right days');
  h.assert.equal(r.tableAcross.count, 3, 'a table with the days across the top (' + JSON.stringify(r.tableAcross).slice(0, 300) + ')');
  h.assert(/^Monday: English \/ Mrs Rao \| Maths \/ Mr Mehta \| Science \/ Ms Nair$/.test(r.tableAcross.days[0]), 'the break row is left out and the columns become days (' + r.tableAcross.days[0] + ')');
  h.assert(/^Wednesday: Science \/ Ms Nair \|  \| English/.test(r.tableAcross.days[2]), 'a dash is an empty box');
  h.assert(r.tableAcross.notes.some((n) => /3 entries a day for 8 periods/.test(n)), 'a short answer is explained (' + r.tableAcross.notes + ')');
  h.assert.equal(r.json.count, 2, 'a JSON block');
  h.assert(/^Wednesday: Science \/ Ms Nair \| $/.test(r.json.days[2]), 'objects and Free in JSON (' + r.json.days[2] + ')');
  h.assert.equal(r.grok.count, 2, 'Grok: a dash after the day, numbered lessons, a short day name, Windows line endings');
  h.assert(/^Monday: English \/ Mrs Rao \| Maths/.test(r.grok.days[0]) && /\|  \| $/.test(r.grok.days[0]), 'numbers before lessons are taken off (' + r.grok.days[0] + ')');
  h.assert(/^Thursday: English \/ Mrs Rao \| Maths \/ Mr Mehta \| Maths \/ Mr Mehta \|/.test(r.grok.days[3]), '"(double)" is taken off and Thu is Thursday (' + r.grok.days[3] + ')');
  const none = await page.evaluate(parseIn, 'I cannot make a timetable without more details.');
  h.assert(none.error && /No days were found/.test(none.error), 'nothing found gives plain words (' + none.error + ')');
  const more = await page.evaluate(() => {
    const M = window.LE.mini, def = M.get('timetable');
    const spec = M.clean(def, M.templateSpec(def, 'blank-grid'));
    const prompt = def.ai.prompt(spec, { subjects: ['Maths / Mr Mehta: 7', 'English / Mrs Rao: 6'], doubles: true, morning: false, rules: ['No PE on Friday'] });
    const r = def.ai.parse('Monday: Maths / Mr Mehta | English / Mrs Rao', spec);
    spec.days[0].cells[1] = 'Assembly';
    const add = def.ai.add(spec, r.patch);
    const exam = M.clean(def, M.templateSpec(def, 'half-yearly-sheet'));
    const r2 = def.ai.parse('Monday: Maths | English', exam);
    return { prompt, add: add.days[0].cells.slice(0, 3), kind: r2.patch.kind };
  });
  h.assert(/Days: Monday, Tuesday, Wednesday, Thursday, Friday, Saturday\./.test(more.prompt) && /Each day has 8 teaching periods/.test(more.prompt), 'the prompt carries the page\'s days and periods');
  h.assert(/- Maths \/ Mr Mehta: 7/.test(more.prompt) && /- No PE on Friday/.test(more.prompt) && /double periods/.test(more.prompt) && !/concentration/.test(more.prompt), 'the subjects and the chosen rules');
  h.assert(/Monday: Subject \/ Teacher \| Subject \/ Teacher \| \.\.\./.test(more.prompt) && /separated by \|/.test(more.prompt), 'and the reply format');
  h.assert.equal(more.add.join(','), 'Maths / Mr Mehta,Assembly,', 'Fill empty boxes only keeps what is typed');
  h.assert.equal(more.kind, 'class', 'a week brought into a date sheet turns it into a class timetable');
  h.assert.noErrors(page);
};

cases['periods: made from a start time, a length and where the breaks fall'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const r = await page.evaluate(() => {
    const T = window.LE.mini.get('timetable')._test, show = (l) => l.map((p) => (p.isBreak ? '[' + p.name + ']' : p.name) + ' ' + p.start + '-' + p.end).join(', ');
    return {
      school: show(T.makePeriods({ start: '8:00', len: 40, count: 8, brAfter: 3, brLen: 20, luAfter: 6, luLen: 40 })),
      h24: show(T.makePeriods({ start: '09:30', len: 55, count: 4, brAfter: 2, brLen: 15, luAfter: 0, luLen: 0 })),
      ampm: show(T.makePeriods({ start: '4:00 pm', len: 75, count: 3, brAfter: 0, brLen: 0, luAfter: 0, luLen: 0 })),
      bad: T.clock('25:00'), ok: T.clock('7.45 a.m.')
    };
  });
  h.assert.equal(r.school, '1 8:00-8:40, 2 8:40-9:20, 3 9:20-10:00, [Break] 10:00-10:20, 4 10:20-11:00, 5 11:00-11:40, 6 11:40-12:20, [Lunch] 12:20-1:00, 7 1:00-1:40, 8 1:40-2:20', 'a school day, written the way it was typed');
  h.assert.equal(r.h24, '1 09:30-10:25, 2 10:25-11:20, [Break] 11:20-11:35, 3 11:35-12:30, 4 12:30-13:25', 'a 24-hour clock stays 24-hour');
  h.assert.equal(r.ampm, '1 4:00 pm-5:15 pm, 2 5:15 pm-6:30 pm, 3 6:30 pm-7:45 pm', 'am and pm stay');
  h.assert(r.bad === null && r.ok && r.ok.m === 465, 'times that cannot be read are refused, 7.45 a.m. is read');
  h.assert.noErrors(page);
};

cases['styles: every allowed style draws every template inside the page'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const res = await page.evaluate(async () => {
    const M = window.LE.mini, def = M.get('timetable'), bad = [], looks = def.styles;
    for (const t of def.templates) {
      for (const lk of looks) {
        const spec = M.templateSpec(def, t.id);
        Object.assign(spec, M.lookPatch(def, spec, lk));
        const r = await M.render('timetable', M.clean(def, spec), {});
        r.pages.slice(0, 2).forEach((pg, i) => {
          document.body.appendChild(pg);
          const tag = t.id + '/' + lk + ' p' + (i + 1) + ': ';
          if (!pg.classList.contains('mp-look-' + lk)) bad.push(tag + 'not in the style');
          if (pg.scrollHeight > pg.clientHeight + 1 || pg.scrollWidth > pg.clientWidth + 1) bad.push(tag + 'larger than the page');
          pg.querySelectorAll('.mp-body').forEach((b) => { if (M.over(b)) bad.push(tag + 'the body overflows'); });
          pg.querySelectorAll('.tt-cell .tt-sub, .tt-dname, .tt-pname').forEach((n) => { const p = n.closest('.tt-cell, .tt-dayh, .tt-ph'); if (p && M.over(p)) bad.push(tag + 'a box overflows: ' + n.textContent.slice(0, 20)); });
          pg.remove();
        });
      }
    }
    return { bad: [...new Set(bad)], n: def.templates.length * looks.length, looks };
  });
  h.assert.equal(res.looks.join(','), 'minimal,editorial,colour-pop,notebook,paper,gradient', 'the styles that suit a timetable');
  h.assert.equal(res.bad.slice(0, 12).join('; '), '', res.n + ' sheets in a style, everything inside its box');
  h.assert.noErrors(page);
};

cases['studio: the wizard, the profile, the days box, a time and an empty box typed on the page'] = async ({ browser, base, h }) => {
  const page = await studio(browser, base, h);
  h.assert.equal((await state(page)).template, 'bright-week', 'a first visit opens the first template');
  await page.evaluate(() => window.LEMiniLab.wizard('school'));
  await page.waitForSelector('.ms.is-wizard .mw-title');
  const w = (await state(page)).wizard;
  h.assert(w && w.count === 9 && w.kind === 'profile', 'nine steps from the profile (' + JSON.stringify(w) + ')');
  /* the days box */
  await page.evaluate(() => window.LEMiniLab.wizard('when'));
  await page.waitForSelector('.mw-form [data-f="dayNames"] button');
  await page.click('.mw-form [data-f="dayNames"] button:has-text("Monday to Saturday")');
  let s = (await state(page)).spec;
  h.assert(s.days.length === 6 && s.days[5].name === 'Saturday' && s.days[0].cells[0] === 'Maths / Mr Rathore', 'Monday to Saturday adds Saturday and keeps the week (' + s.days.map((d) => d.name) + ')');
  /* make the periods */
  await page.fill('.mw-form [data-f="quick"] input[id^="tt-q-start"]', '9:00');
  await page.fill('.mw-form [data-f="quick"] input[id^="tt-q-count"]', '6');
  await page.click('.mw-form [data-f="quick"] button:has-text("Make the periods")');
  s = (await state(page)).spec;
  h.assert(s.periods[0].start === '9:00' && s.periods.filter((p) => !p.isBreak).length === 6, 'Make the periods sets them from the start time (' + JSON.stringify(s.periods.slice(0, 2)) + ')');
  h.assert(/Made 6 periods, from 9:00/.test(await page.textContent('.mw-form [data-f="quick"] [role="status"]')), 'and says what it made');
  await page.click('.mw-close');
  await page.click('.ms-undo');
  /* the profile */
  await page.evaluate(() => window.LEMiniLab.profile.set({ kind: 'school', name: 'Hilltop Convent School', accent: '#0F766E' }));
  await page.evaluate(() => window.LEMiniLab.profile.use());
  s = (await state(page)).spec;
  h.assert(s.school === 'Hilltop Convent School' && s.accent === '#0F766E', 'the profile fills the school and the colour');
  await settled(page);
  /* a start time typed on the page */
  const t = page.locator('.ms-sheet .mp-page [data-ed="periods.0.start"]');
  await t.click();
  await page.keyboard.press('Control+a');
  await page.keyboard.type('7:45');
  await page.keyboard.press('Enter');
  h.assert.equal((await state(page)).spec.periods[0].start, '7:45', 'a start time is typed on the page');
  /* an empty box on the blank grid */
  await page.evaluate(() => window.LEMiniLab.setTemplate('blank-grid'));
  await settled(page);
  const cell = page.locator('.ms-sheet .mp-page [data-ed="days.1.cells.2"]');
  await cell.click();
  await page.keyboard.type('Maths / Mr Sen');
  await page.keyboard.press('Enter');
  await settled(page);
  s = (await state(page)).spec;
  h.assert.equal(s.days[1].cells[2], 'Maths / Mr Sen', 'an empty box is typed in on the page');
  h.assert((await page.textContent('.ms-sheet .mp-page')).includes('Mr Sen'), 'and drawn as a lesson');
  h.assert.noErrors(page);
};

cases['phones: 390 and 360 wide, the wizard steps, the grid editor, a tap on a box types in it'] = async ({ browser, base, h }) => {
  for (const vp of [{ width: 390, height: 844 }, { width: 360, height: 740 }]) {
    const page = await studio(browser, base, h, 'phone', { viewport: vp });
    const tag = vp.width + ' px: ';
    h.assert(await h.noOverflow(page), tag + 'no sideways scroll');
    await page.click('.ms-tabs [data-go="wizard"]');
    await page.waitForSelector('.ms.is-wizard .mw-title');
    for (const step of ['about', 'when', 'what', 'ai']) {
      await page.evaluate((st) => window.LEMiniLab.wizard(st), step);
      await page.waitForTimeout(250);
      h.assert(await h.noOverflow(page), tag + step + ': no sideways scroll');
      /* the prompt and paste boxes of the AI step belong to the shell (mini-shell.css); see the phase B report */
      const bad = await page.evaluate(() => [...document.querySelectorAll('.mw-form input, .mw-form textarea')].filter((n) => n.offsetParent && !/range|color|file|checkbox|radio/.test(n.type)).map((n) => ({ c: n.className || n.id, f: parseFloat(getComputedStyle(n).fontSize), hgt: Math.round(n.getBoundingClientRect().height) })).filter((x) => x.f < 16 || x.hgt < 43.5));
      h.assert.equal(bad.length, 0, tag + step + ': every box is 16 px and 44 px tall (' + JSON.stringify(bad.slice(0, 3)) + ')');
    }
    await page.click('.mw-close');
    await page.evaluate(() => { document.querySelector('.ms-stage').scrollTop = 0; });
    const box = page.locator('.ms-sheet .mp-page [data-ed="days.0.cells.0"]').first();
    await box.tap();
    h.assert.equal(await box.getAttribute('contenteditable'), 'plaintext-only', tag + 'a tap on a lesson types in it');
    h.assert.equal((await box.textContent()), 'Maths / Mr Rathore', tag + 'showing the whole box, subject and teacher');
    await page.keyboard.press('Escape');
    h.assert.noErrors(page);
    await page.context().close();
  }
};

module.exports = cases;
