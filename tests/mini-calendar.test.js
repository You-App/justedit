'use strict';
/* Calendar maker (assets/js/mini/calendar.js): the reader for dates pasted back from an AI assistant (answers written the
   way ChatGPT, Gemini and Grok really answer), switching templates keeps the person's own dates and photos, text marked
   for typing on the page, the design styles on every kind of page in both directions, a new colour every month, the
   wizard and the page on phones. */
const cases = {};
const PREVIEW = '/scripts/mini/preview.html';

async function lab(browser, base, h) {
  const page = await h.open(browser, base, PREVIEW, 'desktop');
  await page.waitForFunction(() => window.MiniPreview && window.LE && window.LE.mini);
  await page.evaluate(() => window.LE.mini.load('calendar'));
  return page;
}
/* parse(text) with the default calendar (January to December 2027) or a template's spec */
function parse(page, text, tpl) {
  return page.evaluate(([t, id]) => {
    const M = window.LE.mini, def = M.get('calendar'), spec = id ? M.templateSpec(def, id) : M.clean(def, null);
    try { return def.ai.parse(t, spec); } catch (e) { return { error: e.message }; }
  }, [text, tpl || '']);
}
const find = (r, date) => r.patch.dates.filter((d) => d.date === date);

cases['ai: a ChatGPT answer with headings, bold, bullets and a range is read'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const r = await parse(page, [
    'Sure! Here are the dates for your 2027 calendar:',
    '',
    '### Public holidays',
    '- **2027-01-26** | Republic Day | holiday | every year',
    '- **2027-08-15** | Independence Day | holiday | every year',
    '',
    '### Family',
    '- 2027-01-09 | Anika\'s birthday | birthday | every year',
    '- 2027-06-21 | Maya and Dev\'s anniversary | birthday | every year',
    '',
    '### School holidays',
    '- 2027-05-15 to 2027-06-30 | Summer holidays | holiday',
    '- 2027-10-29 to 2027-11-02 | Diwali holidays | holiday',
    '',
    'Let me know if you\'d like me to add regional festivals!'
  ].join('\n'));
  h.assert(!r.error, r.error);
  const rd = find(r, '2027-01-26')[0];
  h.assert(rd && rd.label === 'Republic Day' && rd.kind === 'holiday' && rd.yearly === true, 'Republic Day: ' + JSON.stringify(rd));
  const an = find(r, '2027-01-09')[0];
  h.assert(an && an.kind === 'birthday' && an.yearly, 'a birthday repeats every year');
  h.assert.equal(find(r, '2027-05-15')[0].label, 'Summer holidays begin', 'a long holiday is marked where it begins');
  h.assert.equal(find(r, '2027-06-30')[0].label, 'Summer holidays end', 'and where it ends');
  h.assert.equal(find(r, '2027-10-29')[0].label, 'Diwali holidays', 'a short holiday has its words on the first day');
  ['2027-10-30', '2027-10-31', '2027-11-01', '2027-11-02'].forEach((d) => { const x = find(r, d)[0]; h.assert(x && x.kind === 'holiday' && x.label === '', d + ' is a holiday without words'); });
  h.assert(/^Found 7 dates: 5 holidays and 2 birthdays and anniversaries\./.test(r.summary), r.summary);
  const sorted = r.patch.dates.map((d) => d.date);
  h.assert.equal(sorted.join(), sorted.slice().sort().join(), 'the dates come sorted');
};

cases['ai: a Gemini table with day-first dates, a range across months and a note after it'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const r = await parse(page, [
    'Here\'s a table of important dates for India in 2027:',
    '',
    '| Date | Occasion | Type | Repeats |',
    '|---|---|---|---|',
    '| 26 January 2027 | Republic Day | Holiday | Every year |',
    '| 22 March 2027 | Holi | Festival | |',
    '| 9th January 2027 | Anika\'s Birthday | Birthday | Every year |',
    '| 15 May \u2013 30 June 2027 | Summer Vacation | Holiday | |',
    '',
    '**Note:** Festival dates follow the lunar calendar and may vary by a day.'
  ].join('\r\n'));
  h.assert(!r.error, r.error);
  h.assert.equal(find(r, '2027-01-26')[0].label, 'Republic Day');
  const holi = find(r, '2027-03-22')[0];
  h.assert(holi && holi.kind === 'holiday' && !holi.yearly, 'a festival is a holiday that moves: ' + JSON.stringify(holi));
  h.assert.equal(find(r, '2027-01-09')[0].kind, 'birthday');
  h.assert.equal(find(r, '2027-05-15')[0].label, 'Summer Vacation begins');
  h.assert.equal(find(r, '2027-06-30')[0].label, 'Summer Vacation ends');
  h.assert.equal(r.patch.dates.length, 5, 'the header, the rule and the note are not dates');
};

cases['ai: a Grok list with numbers, month-first dates, a short range, US dates and emoji'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const r = await parse(page, [
    'Here you go: dates for the Sharma family calendar (2027).',
    '',
    '1. **Jan 1, 2027** \u2013 New Year\'s Day (holiday, every year)',
    '2. **Feb 14** \u2013 Rohit & Priya\'s wedding anniversary (anniversary)',
    '3. **March 12th** - Rohan\'s birthday 🎂',
    '4. **Nov 8\u201312, 2027** \u2013 Diwali break (holiday)',
    '5. **12/25/2027** \u2013 Christmas Day (holiday, yearly)',
    '6. Monday, January 18, 2027: Office closed (holiday)'
  ].join('\n'));
  h.assert(!r.error, r.error);
  const ny = find(r, '2027-01-01')[0];
  h.assert(ny && ny.label === 'New Year\'s Day' && ny.kind === 'holiday' && ny.yearly, 'New Year: ' + JSON.stringify(ny));
  const ann = find(r, '2027-02-14')[0];
  h.assert(ann && ann.kind === 'birthday' && ann.yearly && ann.label === 'Rohit & Priya\'s wedding anniversary', 'an anniversary without a year: ' + JSON.stringify(ann));
  h.assert(find(r, '2027-03-12')[0].label.indexOf('Rohan\'s birthday') === 0, 'March 12th');
  h.assert.equal(find(r, '2027-11-08')[0].label, 'Diwali break', 'Nov 8-12 starts on the 8th');
  h.assert(find(r, '2027-11-12')[0] && find(r, '2027-11-12')[0].kind === 'holiday', 'and runs to the 12th');
  h.assert(r.patch.dates.every((d) => d.label !== '2027'), 'the year after a range is not taken for the words');
  const xmas = find(r, '2027-12-25')[0];
  h.assert(xmas && xmas.yearly && xmas.label === 'Christmas Day', '12/25/2027 is read month first');
  h.assert.equal(find(r, '2027-01-18')[0].label, 'Office closed', 'a weekday in front of the date');
};

cases['ai: a JSON block, Hindi with Devanagari digits, and months given as headings'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const j = await parse(page, 'Here is the JSON:\n```json\n[\n  {"date": "2027-01-26", "label": "Republic Day", "kind": "holiday", "yearly": true},\n  {"date": "2027-04-14", "name": "Ambedkar Jayanti", "type": "holiday"},\n' +
    '  {"start": "2027-10-29", "end": "2027-11-02", "title": "Diwali holidays", "kind": "holiday"},\n  {"date": "2027-09-14", "label": "Priya\'s birthday", "kind": "birthday", "repeat": "yearly"},\n]\n```\nHope this helps.');
  h.assert(!j.error, j.error);
  h.assert(find(j, '2027-01-26')[0].yearly, 'JSON yearly');
  h.assert.equal(find(j, '2027-04-14')[0].label, 'Ambedkar Jayanti', 'name is read as the words');
  h.assert.equal(find(j, '2027-10-29')[0].label, 'Diwali holidays', 'start and end');
  h.assert(find(j, '2027-11-02')[0], 'the last day of the range');
  h.assert(find(j, '2027-09-14')[0].yearly, 'repeat: yearly');

  const hi = await parse(page, '1. 26 जनवरी 2027 | गणतंत्र दिवस | छुट्टी | हर साल\n2. १५ अगस्त २०२७ | स्वतंत्रता दिवस | छुट्टी | हर साल\n3. 9 जनवरी 2027 | अनिका का जन्मदिन | जन्मदिन | हर साल', 'hindi-months');
  h.assert(!hi.error, hi.error);
  const rd = find(hi, '2027-01-26')[0];
  h.assert(rd && rd.label === 'गणतंत्र दिवस' && rd.kind === 'holiday' && rd.yearly, 'Hindi month name: ' + JSON.stringify(rd));
  h.assert(find(hi, '2027-08-15')[0] && find(hi, '2027-08-15')[0].label === 'स्वतंत्रता दिवस', 'Devanagari digits');
  h.assert.equal(find(hi, '2027-01-09')[0].kind, 'birthday');

  const g = await parse(page, '**January 2027**\r\n* 1 \u2013 New Year\'s Day (Holiday)\r\n* 14 \u2013 Makar Sankranti (Festival)\r\n\r\n**February**\r\n* 6 \u2013 Grandpa\'s birthday\r\n');
  h.assert(!g.error, g.error);
  h.assert.equal(find(g, '2027-01-14')[0].label, 'Makar Sankranti', 'a day under a month heading');
  h.assert(find(g, '2027-02-06')[0] && find(g, '2027-02-06')[0].kind === 'birthday', 'the next heading changes the month');

  /* a school year: December then January rolls over into the next year */
  const sy = await parse(page, '## December 2027\n- 18: Annual day\n## January\n- 26: Republic Day (holiday)', 'school-year');
  h.assert(find(sy, '2028-01-26')[0], 'January under a school year is the next year: ' + JSON.stringify(sy.patch && sy.patch.dates));
};

cases['ai: nothing readable gives a plain message; the prompt asks for the format; add skips repeats'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const bad = await parse(page, 'Sorry, I cannot help with that.');
  h.assert(bad.error && /No dates were found/.test(bad.error), 'a plain message: ' + bad.error);
  const out = await page.evaluate(() => {
    const M = window.LE.mini, def = M.get('calendar'), spec = M.templateSpec(def, 'school-year');
    const prompt = def.ai.prompt(spec, { what: 'my family\'s birthdays and anniversaries, school holidays', where: 'India', people: 'Anika 9 January' });
    const ex = def.ai.parse(def.ai.example, spec);
    const added = def.ai.add(spec, { dates: [spec.dates[0], { date: '2027-12-31', label: 'New Year\'s Eve', kind: 'event', yearly: false }] });
    return { prompt, ex: ex.count, len: spec.dates.length, added: added.dates.length };
  });
  h.assert(/April 2027 to March 2028/.test(out.prompt), 'the prompt names the months');
  h.assert(/YYYY-MM-DD \| what it is \| holiday, birthday or event \| every year/.test(out.prompt), 'the prompt gives the format');
  h.assert(/India/.test(out.prompt) && /Anika 9 January/.test(out.prompt), 'and what the person asked for');
  h.assert(/Reply with only the list/.test(out.prompt), 'and asks for nothing else');
  h.assert(!/[\u2014]/.test(out.prompt), 'no em dash in the prompt');
  h.assert(out.ex >= 10, 'the example answer reads: ' + out.ex);
  h.assert.equal(out.added, out.len + 1, 'adding the same date again keeps one');
};

cases['carry: a new template keeps the dates, photos, notes, title and style the person made'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const r = await page.evaluate(() => {
    const M = window.LE.mini, def = M.get('calendar');
    const mine = M.templateSpec(def, 'clean-wall');
    mine.dates = [{ date: '2027-02-02', label: 'Our own date', kind: 'event', yearly: false }];
    mine.title = 'The Rao family';
    mine.photo = 'pic:abc'; mine.photoMode = 'one';
    mine.monthNotes[0].text = 'Water the plants';
    Object.assign(mine, M.lookPatch(def, mine, 'japanese'));
    const next = def.carry(mine, M.templateSpec(def, 'photo-family'), { from: 'clean-wall', to: 'photo-family' });
    const plain = def.carry(M.templateSpec(def, 'clean-wall'), M.templateSpec(def, 'birthday-calendar'), { from: 'clean-wall', to: 'birthday-calendar' });
    const bday = M.templateSpec(def, 'birthday-calendar');
    return { next, same: JSON.stringify(plain.dates) === JSON.stringify(bday.dates), title: plain.title, bdayTitle: bday.title };
  });
  h.assert.equal(r.next.dates.length, 1, 'the person\'s own dates are kept');
  h.assert.equal(r.next.title, 'The Rao family', 'their title is kept');
  h.assert.equal(r.next.photo, 'pic:abc', 'their own photo is kept');
  h.assert.equal(r.next.layout, 'photo', 'the new template\'s layout is used');
  h.assert.equal(r.next.monthNotes[0].text, 'Water the plants', 'their notes are kept');
  h.assert.equal(r.next.look, 'japanese', 'the style they chose is kept');
  h.assert(r.same, 'a template nobody changed gives way to the next template\'s sample dates');
  h.assert.equal(r.title, r.bdayTitle, 'and its title');
};

cases['edit: titles, notes, list headings and the words of marked dates can be typed on the page'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const r = await page.evaluate(async () => {
    const M = window.LE.mini, def = M.get('calendar');
    const out = {};
    for (const id of ['clean-wall', 'editorial-notes', 'school-year', 'roster-list', 'desk-quarter', 'photo-family']) {
      const res = await M.render('calendar', M.templateSpec(def, id), {});
      const pg = res.pages[0];
      out[id] = [...pg.querySelectorAll('[data-ed]')].map((n) => n.getAttribute('data-ed'));
      const lbl = pg.querySelector('[data-ed^="dates."]');
      if (lbl) { const i = +lbl.getAttribute('data-ed').split('.')[1]; out[id + ':label'] = lbl.textContent === res.spec.dates[i].label.replace(/\s+/g, ' ').trim(); }
    }
    return out;
  });
  h.assert(r['clean-wall'].includes('title'), 'the title');
  h.assert(r['clean-wall'].some((p) => /^dates\.\d+\.label$/.test(p)) && r['clean-wall:label'], 'a marked date\'s words, at the right place in the list');
  h.assert(r['editorial-notes'].includes('monthNotes.0.text') && r['editorial-notes'].includes('notesTitle'), 'the month\'s note and the notes heading');
  h.assert(r['school-year'].includes('schoolName') && r['school-year'].includes('listTitle') && r['school-year'].includes('schoolLine'), 'the school\'s name, the list heading and the address line');
  h.assert(r['roster-list'].some((p) => /^dates\./.test(p)), 'dates in the list layout');
  h.assert(r['desk-quarter'].includes('title'), 'the title on a quarter page');
};

cases['styles: every style the calendar offers fits every kind of page, upright and sideways'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const bad = await page.evaluate(async () => {
    const M = window.LE.mini, def = M.get('calendar'), out = [];
    const looks = M.styles(def).map((s) => s.id);
    const tpls = ['clean-wall', 'photo-family', 'birthday-calendar', 'school-year', 'academic-poster', 'desk-quarter', 'planner-strip', 'roster-list', 'colour-block'];
    for (const look of looks) {
      for (const id of tpls) {
        for (const orientation of ['portrait', 'landscape']) {
          const s = M.templateSpec(def, id);
          Object.assign(s, M.lookPatch(def, s, look));
          s.orientation = orientation;
          const res = await M.render('calendar', s, { thumb: true });
          const pg = res.pages[0];
          M.sandbox().appendChild(pg);
          const tag = look + ' ' + id + ' ' + orientation + ': ';
          if (!pg.classList.contains('mp-look-' + look)) out.push(tag + 'no style');
          if (pg.scrollHeight > pg.clientHeight + 1 || pg.scrollWidth > pg.clientWidth + 1) out.push(tag + 'the page overflows');
          pg.querySelectorAll('.cal-g, .cal-yg, .cal-lc, .cal-head, .cal-strip, .cal-pl-strip, .cal-dl').forEach((n) => { if (n.scrollHeight > n.clientHeight + 1.5) out.push(tag + n.className.split(' ')[0] + ' is cut off'); });
          /* the text never sits outside the printable area the style asks for */
          const r = pg.getBoundingClientRect(), mm = r.width / Number(pg.style.getPropertyValue('--mp-w'));
          [...pg.children].filter((n) => !n.classList.contains('mp-decor')).forEach((n) => { const q = n.getBoundingClientRect(); if (q.left - r.left < 8 * mm - 1 || r.right - q.right < 8 * mm - 1 || q.top - r.top < 8 * mm - 1 || r.bottom - q.bottom < 8 * mm - 1) out.push(tag + n.className.split(' ')[0] + ' is closer than 8 mm to the edge'); });
          pg.remove();
        }
      }
    }
    return { out, looks };
  });
  h.assert(bad.looks.length >= 9 && !bad.looks.includes('notebook'), 'the styles that suit a calendar: ' + bad.looks.join());
  h.assert.equal(bad.out.slice(0, 12).join('\n'), '', bad.out.length + ' problems');
};

cases['rainbow: a new colour every month, on every page'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const r = await page.evaluate(async () => {
    const M = window.LE.mini, def = M.get('calendar');
    const res = await M.render('calendar', M.templateSpec(def, 'rainbow-kids'), {});
    const cols = res.pages.slice(0, 12).map((p) => p.style.getPropertyValue('--cal-a'));
    const yr = M.templateSpec(def, 'year-poster'); yr.rainbow = true;
    const y = await M.render('calendar', yr, {});
    const minis = [...y.pages[0].querySelectorAll('.cal-ym')].map((n) => n.style.getPropertyValue('--cal-a'));
    return { n: new Set(cols).size, pages: res.pages.length, minis: new Set(minis).size };
  });
  h.assert.equal(r.pages, 12, 'twelve months');
  h.assert.equal(r.n, 12, 'twelve colours');
  h.assert.equal(r.minis, 12, 'and twelve on the year poster');
};

cases['studio: the wizard walks through the calendar and the page is typed on, at desktop and phone sizes'] = async ({ browser, base, h }) => {
  for (const vp of ['desktop', 'phone']) {
    const page = await h.open(browser, base, '/scripts/mini/studio-dev.html?app=calendar', vp);
    await page.waitForFunction(() => window.LEMiniLab);
    await page.evaluate(() => window.LEMiniLab.ready.then(() => window.LEMiniLab.flush()));
    await page.waitForSelector('.ms[data-state="ready"] .ms-sheet .mp-page');
    await page.evaluate(() => window.LEMiniLab.wizard('start'));
    await page.waitForSelector('.mw-title');
    const steps = [];
    for (let i = 0; i < 8; i++) {
      const st = await page.evaluate(() => window.LEMiniLab.state().wizard);
      if (!st) break;
      steps.push(st.kind + ':' + st.step);
      if (vp === 'phone') {
        const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        h.assert(wide <= 1, 'no sideways scroll on the ' + st.step + ' step (' + wide + ')');
      }
      if (st.index >= st.count - 1) break;
      await page.locator('.mw-next').click();
      await page.waitForTimeout(120);
    }
    h.assert.equal(steps.map((s) => s.split(':')[1]).join(), 'start,style,about,import,dates,photos,done', vp + ': the steps ' + steps.join());
    await page.evaluate(() => window.LEMiniLab.closeWizard());
    await page.waitForTimeout(150);
    /* type the title on the page */
    const t = page.locator('.ms-sheet .mp-page [data-ed="title"]').first();
    await t.scrollIntoViewIfNeeded();
    await t.click();
    await page.keyboard.press('Control+A');
    await page.keyboard.type('The Kumar family');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.LEMiniLab.state().spec.title === 'The Kumar family', null, { timeout: 5000 });
    h.assert.noErrors(page);
    await page.close();
  }
};

cases['studio: opening another template keeps the person\'s own date; the school profile card shows only on a school calendar'] = async ({ browser, base, h }) => {
  const page = await h.open(browser, base, '/scripts/mini/studio-dev.html?app=calendar', 'desktop');
  await page.waitForFunction(() => window.LEMiniLab);
  await page.evaluate(() => window.LEMiniLab.ready.then(() => window.LEMiniLab.flush()));
  await page.waitForSelector('.ms[data-state="ready"] .ms-sheet .mp-page');
  const card = () => page.evaluate(() => !!document.querySelector('.ms-qcard-ico') && /school profile|Your school/i.test(document.querySelector('.ms-quick, .ms-right').textContent));
  const first = await page.evaluate(() => window.LEMiniLab.state().spec.school);
  h.assert(!first, 'the first calendar is a family one');
  h.assert(!(await card()), 'a family calendar does not offer the school profile');
  /* the person adds a date of their own, then opens another template */
  await page.evaluate(() => { const L = window.LEMiniLab, s = L.state().spec; const d = (s.dates || []).concat([{ date: '2027-03-12', label: 'Rohan turns nine', kind: 'birthday', yearly: true }]); return L.set ? L.set({ dates: d }) : null; });
  await page.evaluate(() => window.LEMiniLab.flush());
  const before = await page.evaluate(() => (window.LEMiniLab.state().spec.dates || []).some((d) => d.label === 'Rohan turns nine'));
  h.assert(before, 'the date was added (LEMiniLab.set exists)');
  const other = await page.evaluate(() => { const L = window.LEMiniLab, cards = [...document.querySelectorAll('.ms-left .ms-card')]; const c = cards.find((x) => x.getAttribute('data-card') === 't:clean-wall'); c.querySelector('.ms-pick').click(); return c.getAttribute('data-card'); });
  await page.evaluate(() => new Promise((r) => setTimeout(r, 300)).then(() => window.LEMiniLab.flush()));
  const after = await page.evaluate(() => (window.LEMiniLab.state().spec.dates || []).some((d) => d.label === 'Rohan turns nine'));
  h.assert(after, 'the person\'s date moved to ' + other);
  /* a school calendar offers the profile */
  await page.evaluate(() => document.querySelector('.ms-left .ms-card[data-card="t:school-year"] .ms-pick').click());
  await page.evaluate(() => new Promise((r) => setTimeout(r, 300)).then(() => window.LEMiniLab.flush()));
  h.assert(await page.evaluate(() => window.LEMiniLab.state().spec.school), 'a school template is a school calendar');
  h.assert(await page.waitForFunction(() => /school profile/i.test((document.querySelector('.ms-right') || document.body).textContent), null, { timeout: 5000 }).then(() => true, () => false), 'a school calendar offers the school profile');
  h.assert.noErrors(page);
  await page.context().close();
};

cases['styles: Watercolour washes and the Japanese ink circle never sit behind the days, the day names or the headings'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const r = await page.evaluate(async () => {
    const M = window.LE.mini, def = M.get('calendar'), out = [], full = [];
    const tpls = ['clean-wall', 'photo-family', 'colour-block', 'birthday-calendar', 'school-year', 'academic-poster', 'desk-quarter', 'planner-strip', 'roster-list'];
    const SEL = '.cal-hd-line, .cal-hd-over, .cal-hd-sub, .cal-dn, .cal-g, .cal-yg, .cal-lc, .cal-strip-l, .cal-strip-r, .cal-mini, .cal-dl, .cal-q-hd, .cal-q-name, .cal-notes';
    for (const look of ['watercolour', 'japanese']) {
      for (const id of tpls) {
        for (const orientation of ['portrait', 'landscape']) {
          const s = M.templateSpec(def, id);
          Object.assign(s, M.lookPatch(def, s, look), { orientation, decor: 'full' });
          const res = await M.render('calendar', s, { thumb: true });
          const pg = res.pages[0], tag = look + ' ' + id + ' ' + orientation + ': ';
          M.sandbox().appendChild(pg);
          if (pg.classList.contains('mp-decor-full')) full.push(look + ' ' + id + ' ' + orientation);
          const motifs = [...pg.querySelectorAll('.mp-decor img, .mp-decor .mp-decor-box')].map((n) => n.getBoundingClientRect()).filter((q) => q.width > 20 && q.height > 20);
          const mm = pg.getBoundingClientRect().width / Number(pg.style.getPropertyValue('--mp-w'));
          pg.querySelectorAll(SEL).forEach((n) => {
            const q = n.getBoundingClientRect();
            motifs.forEach((m) => {
              const w = Math.min(q.right, m.right) - Math.max(q.left, m.left), hh = Math.min(q.bottom, m.bottom) - Math.max(q.top, m.top);
              if (w > mm && hh > mm) out.push(tag + n.className.split(' ')[0] + ' is under a motif');
            });
          });
          pg.remove();
        }
      }
    }
    return { out: [...new Set(out)], full };
  });
  h.assert.equal(r.out.slice(0, 12).join('\n'), '', r.out.length + ' overlaps');
  h.assert(r.full.includes('japanese photo-family portrait'), 'Japanese keeps its full look where the photo covers the circle: ' + r.full.join());
  h.assert(!r.full.some((x) => /^watercolour/.test(x)), 'Watercolour draws its light version on a calendar');
};

module.exports = cases;
