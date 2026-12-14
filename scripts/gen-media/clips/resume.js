/* CV and résumé builder (PDF Studio): two designs are tried on the sample, the name is typed in About you and appears on the
   page, then the last step shows the ATS check. For the /resume-builder/ page. */
'use strict';
const { tap, to } = require('./_util');

module.exports = {
  vw: 1280, vh: 800, w: 960, h: 600, phone: { x: 720, y: 0 },
  about: 'Screen recording: in the CV and résumé builder two designs are tried on the sample résumé, a name is typed and appears on the page, and the last step shows the ATS check.',
  async run(p, base, mark) {
    await p.goto(base + '/pdf-studio/?panel=resume&new=1', { waitUntil: 'networkidle' });
    await p.waitForSelector('.rsm-work:not([hidden]) .rsm-page svg', { timeout: 90000 });
    await p.waitForSelector('.rsm-card[data-design="atelier-cv"]', { timeout: 30000 });
    await p.addStyleTag({ content: '.pt-dock,.pt-bubble,.pt-show,.le-hint,[data-hint]{display:none!important}' });
    await p.waitForTimeout(2500);
    await p.mouse.move(380, 700);
    await p.waitForTimeout(600);
    mark('start');
    await p.waitForTimeout(500);
    await tap(p, p.locator('.rsm-filter .rsm-chip:visible', { hasText: 'Creative' }).first(), 20);
    await p.waitForTimeout(900);
    const card = (id) => p.locator('.rsm-card[data-design="' + id + '"]:visible').first();
    await card('atelier-cv').evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'smooth' }));
    await p.waitForTimeout(700);
    await tap(p, card('atelier-cv'), 18);
    await p.waitForTimeout(1600);
    await tap(p, card('horizon-cv'), 16);
    await p.waitForTimeout(1600);
    await tap(p, p.locator('[data-act="resume-next"]').first(), 20);
    await p.waitForTimeout(700);
    const name = p.locator('[data-f="name"]').first();
    const at = await to(p, name, 16);
    await p.waitForTimeout(160);
    await p.mouse.click(at.x, at.y, { clickCount: 3 });
    await p.waitForTimeout(250);
    await p.keyboard.type('Asha Rao', { delay: 120 });
    await p.waitForTimeout(1300);
    await p.evaluate(() => window.PS.resume.goStep(7));
    await p.waitForSelector('.rsm-ring', { timeout: 20000 });
    await p.mouse.move(420, 360, { steps: 14 });
    await p.waitForTimeout(2200);
    mark('end');
  }
};
