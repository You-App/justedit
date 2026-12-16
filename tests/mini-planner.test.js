'use strict';
/* Planner maker (assets/js/mini/planner.js): headings and section names marked for typing on the page at the right place in
   the spec, the design styles on every kind of page in both directions, a different colour for each section, and the
   wizard and typing on the page in the studio at desktop and phone sizes. */
const cases = {};
const PREVIEW = '/scripts/mini/preview.html';
const KINDS = ['daily', 'weekly', 'monthly', 'habit', 'todo', 'meal', 'study', 'homework', 'budget', 'lesson', 'meeting', 'cornell', 'reading', 'goal'];

async function lab(browser, base, h) {
  const page = await h.open(browser, base, PREVIEW, 'desktop');
  await page.waitForFunction(() => window.MiniPreview && window.LE && window.LE.mini);
  await page.evaluate(() => window.LE.mini.load('planner'));
  return page;
}

cases['edit: the heading and the names of the sections are marked at their place in the spec'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const r = await page.evaluate(async (kinds) => {
    const M = window.LE.mini, def = M.get('planner'), out = {};
    for (const kind of kinds) {
      const s = M.clean(def, { kind, todoItems: ['Passport', '', 'Tickets'] });
      const res = await M.render('planner', s, { thumb: true });
      const pg = res.pages[0];
      out[kind] = [...pg.querySelectorAll('[data-ed]')].map((n) => {
        const path = n.getAttribute('data-ed'), parts = path.split('.');
        let v = res.spec; parts.forEach((p) => { v = v == null ? v : v[p]; });
        /* the node shows the spec value (a "[] " in front of a box name is the only difference allowed) */
        return [path, typeof v === 'string' && (n.textContent === v.trim() || v.replace(/^\[\s*\]\s*/, '') === n.textContent)];
      });
    }
    return out;
  }, KINDS);
  KINDS.forEach((k) => h.assert(r[k].some(([p]) => p === 'title'), k + ': the heading is marked'));
  KINDS.forEach((k) => r[k].filter(([p]) => p !== 'title').forEach(([p, ok]) => h.assert(ok, k + ': ' + p + ' shows its own value')));
  h.assert(r.daily.some(([p]) => p === 'dailyNames.2'), 'daily: the to-do section name');
  h.assert(r.weekly.some(([p]) => /^weekSide\.\d$/.test(p)), 'weekly: the side boxes');
  h.assert(r.habit.some(([p]) => p === 'habits.0'), 'habit: the habits in the table');
  h.assert(r.todo.some(([p]) => p === 'todoItems.2') && !r.todo.some(([p]) => p === 'todoItems.1'), 'todo: an empty line is skipped and the next keeps its own place');
  h.assert(r.meal.some(([p]) => p === 'meals.0'), 'meal: the meal names over the columns');
  h.assert(r.budget.some(([p]) => /^budgetCols\.\d$/.test(p)) && r.budget.some(([p]) => /^budgetBoxes\.\d$/.test(p)), 'budget: columns and summary boxes');
  h.assert(r.cornell.some(([p]) => p === 'cornellNames.1'), 'cornell: the section names');
  h.assert(r.goal.some(([p]) => p === 'goalNames.4'), 'goal: every section name');
};

cases['styles: every style the planner offers fits every kind of page, upright and sideways'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const res = await page.evaluate(async (kinds) => {
    const M = window.LE.mini, def = M.get('planner'), out = [];
    const looks = M.styles(def).map((s) => s.id);
    for (const look of looks) {
      for (const kind of kinds) {
        for (const orientation of ['portrait', 'landscape']) {
          const s = M.clean(def, { kind, orientation });
          Object.assign(s, M.lookPatch(def, s, look));
          const r = await M.render('planner', s, { thumb: true });
          const pg = r.pages[0], tag = look + ' ' + kind + ' ' + orientation + ': ';
          M.sandbox().appendChild(pg);
          if (!pg.classList.contains('mp-look-' + look)) out.push(tag + 'no style');
          if (pg.scrollHeight > pg.clientHeight + 1 || pg.scrollWidth > pg.clientWidth + 1) out.push(tag + 'the page overflows');
          if (M.over(pg.querySelector('.mp-body'))) out.push(tag + 'the body overflows');
          const pr = pg.getBoundingClientRect(), mm = pr.width / Number(pg.style.getPropertyValue('--mp-w'));
          const b = pg.querySelector('.mp-body').getBoundingClientRect(), hd = pg.querySelector('.pl-head').getBoundingClientRect();
          if (hd.top - pr.top < 8 * mm - 1 || b.left - pr.left < 8 * mm - 1 || pr.right - b.right < 8 * mm - 1 || pr.bottom - b.bottom < 8 * mm - 1) out.push(tag + 'closer than 8 mm to the edge');
          /* writing lines are drawn: a page in a style is still a page to write on */
          if (!pg.querySelector('.pl-ln, .pl-tr, .pl-hr, .pl-mc, .pl-w-dots, .pl-sr')) out.push(tag + 'no lines to write on');
          pg.remove();
        }
      }
    }
    return { out, looks };
  }, KINDS);
  h.assert(res.looks.length >= 8 && res.looks.includes('notebook') && !res.looks.includes('comic'), 'the styles that suit a planner: ' + res.looks.join());
  h.assert.equal(res.out.slice(0, 12).join('\n'), '', res.out.length + ' problems');
};

cases['rainbow: each section takes the next colour, the same way every time'] = async ({ browser, base, h }) => {
  const page = await lab(browser, base, h);
  const r = await page.evaluate(async () => {
    const M = window.LE.mini, def = M.get('planner');
    const draw = async (spec) => { const res = await M.render('planner', spec, {}); return [...res.pages[0].querySelectorAll('.pl-box, .pl-dayrow, .pl-t')].map((n) => n.style.getPropertyValue('--pl-acc')).filter(Boolean); };
    const a = await draw(M.templateSpec(def, 'daily-colour')), b = await draw(M.templateSpec(def, 'daily-colour'));
    const w = await draw(M.templateSpec(def, 'rainbow-week'));
    const off = await draw(M.templateSpec(def, 'daily-hourly'));
    return { a, same: JSON.stringify(a) === JSON.stringify(b), week: new Set(w).size, off: off.length };
  });
  h.assert(new Set(r.a).size >= 5, 'five or more colours on the colourful day: ' + r.a.join());
  h.assert(r.same, 'the same spec gives the same colours');
  h.assert(r.week >= 7, 'seven days, seven colours or more: ' + r.week);
  h.assert.equal(r.off, 0, 'no section colours when it is off');
};

cases['studio: the wizard walks through the planner and a section name is typed on the page, at desktop and phone sizes'] = async ({ browser, base, h }) => {
  for (const vp of ['desktop', 'phone']) {
    const page = await h.open(browser, base, '/scripts/mini/studio-dev.html?app=planner', vp);
    await page.waitForFunction(() => window.LEMiniLab);
    await page.evaluate(() => window.LEMiniLab.ready.then(() => window.LEMiniLab.flush()));
    await page.waitForSelector('.ms[data-state="ready"] .ms-sheet .mp-page');
    await page.evaluate(() => window.LEMiniLab.wizard('start'));
    await page.waitForSelector('.mw-title');
    const steps = [];
    for (let i = 0; i < 8; i++) {
      const st = await page.evaluate(() => window.LEMiniLab.state().wizard);
      if (!st) break;
      steps.push(st.step);
      if (vp === 'phone') {
        const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        h.assert(wide <= 1, 'no sideways scroll on the ' + st.step + ' step (' + wide + ')');
      }
      if (st.step === 'sections') {
        const n = await page.locator('.mw-step .ms-field, .mw-step [data-id], .mw-step label').count();
        h.assert(n > 0, 'the sections step shows the controls of the page');
      }
      if (st.index >= st.count - 1) break;
      await page.locator('.mw-next').click();
      await page.waitForTimeout(120);
    }
    h.assert.equal(steps.join(), 'start,style,period,sections,lines,done', vp + ': the steps');
    await page.evaluate(() => window.LEMiniLab.closeWizard());
    await page.waitForTimeout(150);
    const t = page.locator('.ms-sheet .mp-page [data-ed="dailyNames.3"]').first();
    await t.scrollIntoViewIfNeeded();
    await t.click();
    await page.keyboard.press('Control+A');
    await page.keyboard.type('Ideas');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.LEMiniLab.state().spec.dailyNames[3] === 'Ideas', null, { timeout: 5000 });
    h.assert.noErrors(page);
    await page.close();
  }
};

module.exports = cases;
