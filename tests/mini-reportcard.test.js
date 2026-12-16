'use strict';
/* Report card maker (assets/js/mini/reportcard.js): the AI remarks reader against answers written the way ChatGPT,
   Gemini and Grok write them, the prompt, every allowed design style on every template, the wizard, the school
   profile, typing on the page, and phones. */
const PREVIEW = '/scripts/mini/preview.html';
const STUDIO = '/scripts/mini/studio-dev.html?app=reportcard';
const cases = {};

async function lab(browser, base, h) {
  const page = await h.open(browser, base, PREVIEW, 'desktop');
  await page.waitForFunction(() => window.MiniPreview && window.LE && window.LE.mini);
  await page.evaluate(() => window.LE.mini.load('reportcard'));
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

/* Runs in the page: parse(reply) against the middle school class (Aarav, Diya, Kabir, Meera, Rohan). */
function parseIn(arg) {
  const reply = Array.isArray(arg) ? arg[0] : arg, tpl = Array.isArray(arg) ? arg[1] : '';
  const M = window.LE.mini, def = M.get('reportcard'), spec = M.templateSpec(def, tpl || 'middle-school');
  spec.students.forEach((s) => { s.remark = ''; });
  try {
    const r = def.ai.parse(reply, spec);
    return { count: r.count, summary: r.summary, notes: r.notes, remarks: r.patch.students.map((s) => s.remark) };
  } catch (e) { return { error: e.message }; }
}

const REPLIES = {
  chatgpt: 'Here are the remarks for your class:\n\n' +
    'Aarav: Aarav has had a strong term, and his mathematics is careful and confident. Reading aloud each evening will help his Hindi.\n' +
    'Diya: Diya has done outstanding work in every subject. Her next step is to try the challenge problems on her own.\n' +
    'Kabir: Kabir brings cheerful energy to discussions. A few minutes of sums practice each day will build his confidence.\n' +
    'Meera: Meera works neatly and has grown in confidence. Sharing her ideas in class more often will help her.\n' +
    'Rohan: Rohan is kind and keeps trying when work is hard. Coming to school every day will help him catch up.\n\n' +
    'Let me know if you would like them shorter!',
  gemini: 'Of course! Here are personalised remarks for each student.\n\n' +
    '### Aarav\n**Strengths:** careful, confident maths.\nAarav has had a strong term. Reading aloud will help his Hindi.\n\n' +
    '### Diya\nDiya has done outstanding work in every subject and asks thoughtful questions.\n\n' +
    '**Kabir**\nKabir brings cheerful energy to class. Daily sums practice will build his confidence.\n\n' +
    '**Meera:**\nMeera works neatly and has grown in confidence this term.\n\n' +
    '**Rohan**\n* Rohan is kind to everyone.\n* Regular attendance will help him catch up.\n\n' +
    '---\nI hope these help with your report cards.',
  grok: '1. **Aarav Sharma** — Aarav has had a strong term in mathematics; reading aloud will help his Hindi.\r\n' +
    '2. **Diya Nair** — Diya has done outstanding work across the board.\r\n' +
    '3. **Kabir Khan** – Kabir is cheerful and takes part well; daily sums practice will help.\r\n' +
    '4. **Meera Iyer** - Meera works neatly and has grown in confidence.\r\n' +
    '5. **Rohan Das** - Rohan is kind and keeps trying; coming to school every day will help.\r\n',
  table: '| Student | Remark |\n|---|---|\n| Aarav | Aarav has had a strong term. |\n| Diya | Diya has done outstanding work. |\n| **Kabir** | Kabir is cheerful in class. |\n| Meera | Meera works neatly. |\n| Rohan | Rohan keeps trying. |',
  json: 'Sure, here it is as JSON:\n```json\n[{"name": "Aarav", "remark": "Aarav has had a strong term."}, {"name": "Diya", "remark": "Diya has done outstanding work."}, {"name": "Meera", "remark": "Meera works neatly."}]\n```'
};

cases['ai: remarks are read from ChatGPT, Gemini and Grok style answers, a table and a JSON block'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const r = {};
  for (const k of Object.keys(REPLIES)) r[k] = await page.evaluate(parseIn, REPLIES[k]);
  h.assert.equal(r.chatgpt.count, 5, 'ChatGPT lines: five remarks (' + JSON.stringify(r.chatgpt) + ')');
  h.assert(/^Aarav has had a strong term/.test(r.chatgpt.remarks[0]) && /^Rohan is kind/.test(r.chatgpt.remarks[4]), 'each remark goes to its child');
  h.assert(!r.chatgpt.remarks.some((x) => /Let me know|Here are/.test(x)), 'the words before and after the list are left out');
  h.assert.equal(r.chatgpt.summary, 'Found remarks for 5 of 5 students.', 'the summary line');
  h.assert.equal(r.gemini.count, 5, 'Gemini headings and bold names: five remarks (' + JSON.stringify(r.gemini) + ')');
  h.assert(/Strengths/.test(r.gemini.remarks[0]) && /Reading aloud/.test(r.gemini.remarks[0]), 'a "Strengths:" line under a heading stays in that child\'s remark');
  h.assert(/kind to everyone\. Regular attendance/.test(r.gemini.remarks[4]), 'bullets under a name are joined into one remark (' + r.gemini.remarks[4] + ')');
  h.assert(!/hope these help/.test(r.gemini.remarks[4]), 'the closing words after a rule are not part of the last remark');
  h.assert.equal(r.grok.count, 5, 'Grok numbered full names with dashes and Windows line endings (' + JSON.stringify(r.grok) + ')');
  h.assert(/^Diya has done outstanding/.test(r.grok.remarks[1]) && !/\*\*/.test(r.grok.remarks[1]), 'bold is taken off');
  h.assert.equal(r.table.count, 5, 'a markdown table');
  h.assert.equal(r.json.count, 3, 'a JSON block');
  h.assert(r.json.remarks[1] === 'Diya has done outstanding work.' && r.json.remarks[2] === '', 'only the children in the JSON get a remark');
  h.assert(r.json.notes.some((n) => /2 students have no new remark/.test(n)), 'the others are named in a note (' + r.json.notes + ')');
  h.assert.noErrors(page);
};

cases['ai: Hindi names, two children with one first name, a stranger, and an answer with no remarks'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const hindi = await page.evaluate(parseIn, ['यहाँ टिप्पणियाँ हैं:\nअंकित: अंकित मेहनती है और गणित में बहुत अच्छा कर रहा है।\nकविता: कविता ने उत्कृष्ट प्रदर्शन किया है।\n**नीरज** - नीरज विनम्र है।', 'hindi-medium']);
  h.assert.equal(hindi.count, 3, 'Devanagari names and remarks (' + JSON.stringify(hindi) + ')');
  h.assert(/^अंकित मेहनती/.test(hindi.remarks[0]), 'the Hindi remark is kept as written');
  const two = await page.evaluate(() => {
    const M = window.LE.mini, def = M.get('reportcard'), spec = M.templateSpec(def, 'middle-school');
    spec.students[2].name = 'Aarav Kapoor';
    const al = def._test.aliases(spec.students);
    const prompt = def._test.remarkPrompt(spec, { length: 'short', tone: 'warm', who: 'all', marks: true, language: 'auto', notes: ['Diya: loves science'] });
    const r = def.ai.parse('Aarav S.: Lovely work in maths.\nAarav K.: A cheerful term.\nZubin: Not in this class.\nDiya: Outstanding.', spec);
    return { al, prompt, remarks: r.patch.students.map((s) => s.remark), notes: r.notes };
  });
  h.assert.equal(two.al.slice(0, 3).join('|'), 'Aarav S.|Diya|Aarav K.', 'two children called Aarav go by their initials (' + two.al + ')');
  h.assert(two.remarks[0] === 'Lovely work in maths.' && two.remarks[2] === 'A cheerful term.', 'each Aarav gets his own remark');
  h.assert(two.notes.some((n) => /did not match a student: Zubin/.test(n)), 'a name not in the class is reported (' + two.notes + ')');
  h.assert(!/Sharma|Nair|Kapoor/.test(two.prompt), 'the prompt carries first names only, no surnames');
  h.assert(/Name: remark/.test(two.prompt) && /- Diya: .*teacher's note: loves science/.test(two.prompt), 'the prompt asks for one line per child and carries the teacher\'s note');
  h.assert(/Mathematics 95% \(A1\)/.test(two.prompt), 'and each child\'s results when asked');
  h.assert(/one or two sentences/.test(two.prompt) && /British spelling/.test(two.prompt), 'the length and spelling follow the answers');
  const none = await page.evaluate(parseIn, 'I am sorry, I cannot help with that.');
  h.assert(none.error && /No remarks were found/.test(none.error), 'nothing found gives plain words (' + none.error + ')');
  const strangers = await page.evaluate(parseIn, 'Zara: Great work.\nYusuf: Keep going.');
  h.assert(strangers.error && /do not match the students/.test(strangers.error), 'names from another class give plain words (' + strangers.error + ')');
  const filled = await page.evaluate(() => {
    const M = window.LE.mini, def = M.get('reportcard'), spec = M.templateSpec(def, 'middle-school');
    spec.students[1].remark = '';
    const r = def.ai.parse('Aarav: New words for Aarav.\nDiya: New words for Diya.', spec);
    const add = def.ai.add(spec, r.patch);
    const empty = def._test.remarkPrompt(spec, { who: 'empty', marks: false });
    return { aarav: add.students[0].remark, diya: add.students[1].remark, empty };
  });
  h.assert(/sincere and attentive/.test(filled.aarav) && filled.diya === 'New words for Diya.', 'Fill empty remarks only keeps the teacher\'s own remark');
  h.assert(/- Diya/.test(filled.empty) && !/- Aarav/.test(filled.empty) && !/%/.test(filled.empty), '"Only those with no remark yet" and no results in the prompt');
  h.assert.noErrors(page);
};

cases['styles: every allowed style draws the first page of every template inside the page'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const res = await page.evaluate(async () => {
    const M = window.LE.mini, def = M.get('reportcard'), bad = [], looks = def.styles;
    for (const t of def.templates) {
      for (const lk of looks) {
        const spec = M.templateSpec(def, t.id);
        Object.assign(spec, M.lookPatch(def, spec, lk));
        const r = await M.render('reportcard', M.clean(def, spec), { thumb: false });
        const pg = r.pages[0];
        document.body.appendChild(pg);
        if (!pg.classList.contains('mp-look-' + lk)) bad.push(t.id + '/' + lk + ': not in the style');
        if (pg.scrollHeight > pg.clientHeight + 1 || pg.scrollWidth > pg.clientWidth + 1) bad.push(t.id + '/' + lk + ': larger than the page');
        pg.querySelectorAll('.mp-body').forEach((b) => { if (M.over(b)) bad.push(t.id + '/' + lk + ': a column overflows'); });
        if (pg.querySelector('.rc-frame')) bad.push(t.id + '/' + lk + ': the classic frame is drawn over the style');
        pg.remove();
      }
    }
    return { bad, n: def.templates.length * looks.length, looks };
  });
  h.assert.equal(res.looks.join(','), 'editorial,minimal,marble,japanese,paper,colour-pop,notebook', 'the styles that suit a report card');
  h.assert.equal(res.bad.join('; '), '', res.n + ' pages in a style, all inside their page');
  h.assert.noErrors(page);
};

cases['studio: the wizard, the profile, typing a mark and a remark on the page'] = async ({ browser, base, h }) => {
  const page = await studio(browser, base, h);
  h.assert.equal((await state(page)).template, 'gold-frame', 'a first visit opens the first template, in the marble style');
  await page.evaluate(() => window.LEMiniLab.wizard('school'));
  await page.waitForSelector('.ms.is-wizard .mw-title');
  const w = (await state(page)).wizard;
  h.assert(w && w.count === 12 && w.kind === 'profile', 'twelve steps from the profile (' + JSON.stringify(w) + ')');
  const kinds = await page.evaluate(() => { const out = []; for (let i = 0; i < 12; i++) { window.LEMiniLab.wizard(['school', 'start', 'style', 'report', 'students', 'marks', 'attendance', 'ai', 'remarks', 'sign', 'extras', 'done'][i]); out.push(window.LEMiniLab.state().wizard.kind); } return out; });
  h.assert.equal(kinds.join(','), 'profile,template,style,controls,controls,controls,controls,import,controls,controls,elements,review', 'the steps in order');
  /* the attendance step: working days once, then days present */
  await page.evaluate(() => window.LEMiniLab.wizard('attendance'));
  await page.waitForSelector('.mw-form [data-f="attendEd"] input');
  await page.fill('.mw-form [data-f="workingDays"] input', '190');
  await page.locator('.mw-form [data-f="attendEd"] input').first().fill('180');
  await page.locator('.mw-form [data-f="attendEd"] input').first().blur();
  await settled(page);
  h.assert.equal((await state(page)).spec.students[0].attendance, '180', 'the attendance list sets the child\'s days present');
  h.assert(/180 \/ 190\s+\(94\.7%\)/.test(await page.textContent('.ms-sheet .mp-page')), 'and the page works out the rest');
  await page.click('.mw-close');
  /* the profile fills the school name, the board and the principal */
  await page.evaluate(() => window.LEMiniLab.profile.set({ kind: 'school', name: 'Lakeside Public School', address: '5 Ring Road, Jaipur.', motto: 'Learn and grow', board: 'Affiliated to CBSE', principal: 'Dr Asha Menon', accent: '#0F766E' }));
  await page.evaluate(() => window.LEMiniLab.profile.use());
  let s = (await state(page)).spec;
  h.assert(s.title === 'Lakeside Public School' && s.tagline === '5 Ring Road, Jaipur. Learn and grow' && s.board === 'Affiliated to CBSE' && s.principal === 'Dr Asha Menon', 'the profile map (' + [s.title, s.tagline, s.board, s.principal].join(' | ') + ')');
  await settled(page);
  h.assert((await page.textContent('.ms-sheet .mp-page')).includes('Dr Asha Menon'), 'the principal\'s name is under the Principal line');
  /* typing on the page: a subject, a mark, a remark */
  const marked = await page.evaluate(() => [...document.querySelectorAll('.ms-sheet .mp-page')][0].querySelectorAll('[data-ed]').length);
  h.assert(marked > 20, 'many texts on the page can be typed in (' + marked + ')');
  const mark = page.locator('.ms-sheet .mp-page').first().locator('[data-ed="students.0.marks.2"]').first();
  await mark.click();
  h.assert.equal((await mark.textContent()), '19, 76', 'a mark shows the whole line for that subject while it is typed');
  await page.keyboard.press('Control+a');
  await page.keyboard.type('20, 80');
  await page.keyboard.press('Enter');
  await settled(page);
  s = (await state(page)).spec;
  h.assert.equal(s.students[0].marks[2], '20, 80', 'Enter commits the marks');
  h.assert((await page.textContent('.ms-sheet .mp-page')).includes('537 / 600'), 'and the totals are worked out again');
  const remark = page.locator('.ms-sheet .mp-page').first().locator('[data-ed="students.0.remark"]');
  await remark.click();
  await page.keyboard.press('Control+a');
  await page.keyboard.type('A wonderful term, Aarav.');
  await page.locator('.ms-sheet .mp-page').first().locator('.rc-fl').first().click({ force: true });
  h.assert.equal((await state(page)).spec.students[0].remark, 'A wonderful term, Aarav.', 'a remark is typed on the page');
  await page.click('.ms-undo');
  h.assert(/sincere and attentive/.test((await state(page)).spec.students[0].remark), 'one Undo takes it back');
  h.assert.noErrors(page);
};

cases['phones: 390 and 360 wide, the wizard, 16 px boxes, a tap on a name types in it'] = async ({ browser, base, h }) => {
  for (const vp of [{ width: 390, height: 844 }, { width: 360, height: 740 }]) {
    const page = await studio(browser, base, h, 'phone', { viewport: vp });
    const tag = vp.width + ' px: ';
    h.assert(await h.noOverflow(page), tag + 'no sideways scroll');
    await page.click('.ms-tabs [data-go="wizard"]');
    await page.waitForSelector('.ms.is-wizard .mw-title');
    for (const step of ['attendance', 'remarks', 'students', 'marks']) {
      await page.evaluate((st) => window.LEMiniLab.wizard(st), step);
      await page.waitForTimeout(250);
      h.assert(await h.noOverflow(page), tag + step + ': no sideways scroll');
      const bad = await page.evaluate(() => [...document.querySelectorAll('.mw-form input, .mw-form textarea')].filter((n) => n.offsetParent && !/range|color|file|checkbox|radio/.test(n.type)).map((n) => ({ f: parseFloat(getComputedStyle(n).fontSize), hgt: n.getBoundingClientRect().height })).filter((x) => x.f < 16 || x.hgt < 43.5));
      h.assert.equal(bad.length, 0, tag + step + ': every box is 16 px and 44 px tall (' + JSON.stringify(bad.slice(0, 3)) + ')');
    }
    const wz = await page.evaluate(() => { const f = document.querySelector('.mw-foot').getBoundingClientRect(), st = document.querySelector('.ms-stage').getBoundingClientRect(); return { foot: Math.abs(f.bottom - innerHeight) < 2, page: st.height > 120 }; });
    h.assert(wz.foot && wz.page, tag + 'the page on top, Back and Next at the bottom (' + JSON.stringify(wz) + ')');
    await page.click('.mw-close');
    await page.evaluate(() => { document.querySelector('.ms-stage').scrollTop = 0; });
    const name = page.locator('.ms-sheet .mp-page').first().locator('[data-ed="title"]');
    await name.tap();
    h.assert.equal(await name.getAttribute('contenteditable'), 'plaintext-only', tag + 'a tap on the school name types in it');
    await page.keyboard.press('Escape');
    h.assert.noErrors(page);
    await page.context().close();
  }
};

module.exports = cases;
