'use strict';
/* The command line and MCP page (agent-cli/, scripts/build-agent-cli-page.js). What it shows about the command is made by
   running it (scripts/gen-media/agent-cli-media.js writes assets/photos/pages/agent-cli/media.json), so these check that
   the page and that record agree, and that the page's own parts work: Copy, the typed session, the tabs. */
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const M = JSON.parse(read('assets/photos/pages/agent-cli/media.json'));
const INSTALL = 'npm install -g @withevergrow/justedit';
const CLIP = { permissions: ['clipboard-read', 'clipboard-write'] };
const text = (html) => html.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');

const cases = {};

cases['the sessions on the page are the recorded ones, made with the version of the command in the repo'] = async ({ h }) => {
  const html = read('agent-cli/index.html'), plain = text(html);
  h.assert.equal(M.version, JSON.parse(read('tools/le-cli/package.json')).version, 'media.json is from another version: run node scripts/gen-media/agent-cli-media.js');
  const steps = [].concat(M.hero, M.exports, M.check[1], M.bulk, M.edit, M.cutout.session, M.show);
  steps.forEach((s) => {
    h.assert(plain.includes('$ ' + s.cmd), 'the page shows the command: ' + s.cmd);
    h.assert(plain.includes(s.out[0].replace(/ \(rev [0-9a-f]+\)/, '').replace(/ \(rev [0-9a-f]+, /, ' (')), 'and its answer: ' + s.out[0].slice(0, 60));
  });
  h.assert.equal(M.check[1].code, 1, 'check exits 1 on the draft with mistakes');
  steps.filter((s) => s !== M.check[1]).forEach((s) => h.assert.equal(s.code, 0, s.cmd));
  /* The pictures exist, and the page says so when the npm package cannot remove a background. */
  [M.pics.poster.src + '360.webp', M.pics.poster.src + '720.webp', M.pics.evening.src + '360.webp', M.pics.evening.src + '720.webp', M.pics.cutBefore.src, M.pics.cutAfter.src].concat(M.pics.badges.map((b) => b.src))
    .forEach((f) => h.assert(fs.existsSync(path.join(ROOT, f)), f + ' exists'));
  h.assert.equal(/From a checkout for now/.test(html), M.cutout.npm === false, 'the cut-out note follows media.json (cutout.npm)');
  h.assert(html.includes(M.mcp.tools.length + '</b>') && M.mcp.tools.includes('design_apply'), 'the MCP tool count is the recorded one');
  /* Nothing of the computer that made it. */
  const raw = read('assets/photos/pages/agent-cli/media.json').toLowerCase();
  [os.homedir(), os.userInfo().username].filter((s) => s && s.length > 2).forEach((s) => h.assert(!raw.includes(s.toLowerCase()) && !raw.includes(s.replace(/\\/g, '\\\\').toLowerCase()), 'media.json carries nothing of this computer'));
  h.assert(!/[A-Za-z]:\\\\Users|\/Users\/|\/home\//.test(raw), 'no home folder in media.json');
};

cases['the page keeps the house rules: the privacy line, no em dashes, the install command, the home look'] = async ({ h }) => {
  const html = read('agent-cli/index.html');
  const main = html.slice(html.indexOf('<main'), html.indexOf('BEGIN site footer'));
  h.assert(!/\u2014/.test(main), 'no em dashes');
  h.assert(main.includes('Works offline. Your bills, IDs, and photos never leave your device.'), 'the privacy line');
  h.assert(text(main).includes('$ ' + INSTALL), 'the install command as text');
  h.assert(/<body class="[^"]*\blh-home\b[^"]*\bac-page\b/.test(html) && html.includes('assets/css/home.css'), 'the home page look');
  h.assert(/<link rel="preload" as="image" href="\.\.\/assets\/photos\/pages\/agent-cli\/poster-360\.webp"/.test(html), 'the hero picture is preloaded');
  h.assert(/og:image" content="https:\/\/justedit\.io\/assets\/photos\/pages\/og\/agent-cli\.jpg"/.test(html), 'its own social card');
  (main.match(/<img [^>]+>/g) || []).forEach((t) => h.assert(/ width="\d+" height="\d+"/.test(t) && / alt="/.test(t), 'every picture has a size and an alt: ' + t.slice(0, 80)));
};

cases['Copy puts the command on the clipboard and says so'] = async ({ browser, base, h }) => {
  const page = await h.open(browser, base, '/agent-cli/', 'desktop', CLIP);
  const btn = page.locator('.ac-install [data-ac-copy]');
  h.assert.equal(await btn.getAttribute('aria-label'), 'Copy the install command');
  await btn.click();
  await page.waitForSelector('.ac-install .ac-copy.is-done');
  h.assert.equal(await page.evaluate(() => navigator.clipboard.readText()), INSTALL);
  h.assert.equal((await btn.textContent()).trim(), 'Copied');
  await page.waitForSelector('.ac-install .ac-copy:not(.is-done)', { timeout: 4000 });
  h.assert.equal((await btn.textContent()).trim(), 'Copy');
  /* An agent card copies its whole block (the home page's cards). */
  await page.click('#connect [data-aq-agent="codex"] [data-aq-copy]');
  await page.waitForSelector('#connect [data-aq-agent="codex"] .aq-copy.is-done');
  h.assert(/codex mcp add justedit/.test(await page.evaluate(() => navigator.clipboard.readText())), 'the Codex block');
  h.assert.noErrors(page);
};

cases['the hero session types itself once, moves nothing, and can be paused and played again'] = async ({ browser, base, h }) => {
  const page = await h.open(browser, base, '/agent-cli/', 'desktop');
  await page.waitForSelector('[data-ac-demo][data-ac-at]');
  const box = () => page.evaluate(() => { const r = document.querySelector('[data-ac-demo]').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
  const first = await box();
  const full = await page.evaluate(() => document.querySelector('.ac-type').textContent);
  h.assert(full.includes('justedit render poster.jedesign.json -o poster.png') && full.includes('Wrote poster.png'), 'the whole session is in the page while it types');
  await page.click('[data-ac-replay]');
  h.assert.equal((await page.textContent('[data-ac-replay]')).trim(), 'Play');
  const at = await page.getAttribute('[data-ac-demo]', 'data-ac-at');
  await page.waitForTimeout(700);
  h.assert.equal(await page.getAttribute('[data-ac-demo]', 'data-ac-at'), at, 'paused');
  await page.click('[data-ac-replay]');
  await page.waitForSelector('[data-ac-demo].is-done', { timeout: 20000 });
  h.assert.equal((await box()).join('x'), first.join('x'), 'the stage kept its size');
  h.assert.equal((await page.textContent('[data-ac-replay]')).trim(), 'Play again');
  h.assert.equal(await page.evaluate(() => document.querySelector('.ac-type').textContent), full, 'the same text when it is done');
  h.assert.noErrors(page);
  await page.context().close();
  /* Reduced motion: finished from the start, no button. */
  const calm = await h.open(browser, base, '/agent-cli/', 'desktop', { reducedMotion: 'reduce' });
  await calm.waitForFunction(() => document.querySelector('[data-ac-tabs].is-live'));
  h.assert.equal(await calm.getAttribute('[data-ac-demo]', 'data-ac-at'), null, 'no typing with reduced motion');
  h.assert(await calm.isHidden('[data-ac-replay]'), 'no button either');
  h.assert(await calm.isVisible('.ac-sheet img'), 'the poster shows');
};

cases['the jobs are tabs with arrow keys; without script every job shows'] = async ({ browser, base, h }) => {
  const page = await h.open(browser, base, '/agent-cli/', 'desktop', { reducedMotion: 'reduce' });
  await page.waitForSelector('.ac-jobs.is-live');
  h.assert.equal(await page.$$eval('.ac-job:not([hidden])', (x) => x.length), 1);
  await page.focus('#ac-tab-make');
  await page.keyboard.press('ArrowDown');
  h.assert.equal(await page.evaluate(() => document.activeElement.id), 'ac-tab-edit');
  h.assert(await page.isVisible('#ac-job-edit') && await page.isHidden('#ac-job-make'), 'the next job shows');
  await page.keyboard.press('End');
  h.assert(await page.isVisible('#ac-job-check'), 'End goes to the last');
  h.assert(/2 problems in draft\.jedesign\.json/.test(await page.textContent('#ac-job-check')), 'with the real answer');
  await page.click('#ac-ftab-ops');
  h.assert(/"op": "page\.background"/.test(await page.textContent('#ac-fmt-ops')), 'the design file tabs work too');
  h.assert.noErrors(page);
  await page.context().close();
  const plain = await h.open(browser, base, '/agent-cli/', 'desktop', { javaScriptEnabled: false });
  h.assert.equal(await plain.$$eval('.ac-job', (x) => x.filter((e) => e.offsetParent).length), 6, 'six jobs without script');
  h.assert(await plain.isHidden('.ac-tabs'), 'and no dead tabs');
};

cases['phone: no sideways scroll, the whole install command shows, 44px controls'] = async ({ browser, base, h }) => {
  const page = await h.open(browser, base, '/agent-cli/', 'phone', { reducedMotion: 'reduce' });
  await page.waitForSelector('.ac-jobs.is-live');
  h.assert(await h.noOverflow(page), 'no sideways scroll');
  const fit = await page.$eval('.ac-install .ac-cmdline code', (c) => c.scrollWidth <= c.clientWidth + 1);
  h.assert(fit, 'the install command is not cut off');
  const small = await page.$$eval('.ac-copy, .ac-tab, .ac-ftab, .ac-peek summary', (b) => b.filter((x) => x.offsetParent && x.getBoundingClientRect().height < 44).length);
  h.assert.equal(small, 0, 'controls are at least 44px tall');
  await page.tap('#ac-tab-bulk');
  h.assert(await page.isVisible('#ac-job-bulk') && await h.noOverflow(page), 'a job opens without a sideways scroll');
  h.assert.noErrors(page);
};

module.exports = cases;
