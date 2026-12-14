#!/usr/bin/env node
/* The /agent-cli/ page's pictures and terminal sessions (scripts/build-agent-cli-page.js reads media.json).
   Everything the page shows is made here by running the real command, so a command, its answer and its picture cannot
   drift apart. Run from the repo root:

     node scripts/gen-media/agent-cli-media.js                      the command from this checkout (tools/le-cli)
     JE_BIN=<path>/node_modules/@withevergrow/justedit/bin/justedit.js node scripts/gen-media/agent-cli-media.js
                                                                    the published npm package (what the page promises)
   then: node scripts/build-pages.js

   Writes into assets/photos/pages/agent-cli/:
     poster-360.webp, poster-720.webp     the poster of the hero session
     evening-360.webp, evening-720.webp   the same design after one more batch of operations
     draft-360.webp                       the copy with two mistakes that `check` reports
     badge-1.webp … badge-3.webp          Create many: one design per CSV row
     cutout-before.webp, cutout-after.webp  a stock photo and its cut-out (see "The cut-out" below)
     media.json                           every session (command, answer, exit code, time), the files shown, the MCP timings
   and assets/photos/pages/og/agent-cli.jpg, the social card.

   The cut-out: the npm package 0.1.2 left out the AI runtime (assets/vendor/ort), so `justedit cutout` only worked from a
   checkout; 0.1.3 ships the engine's compressed copy. The session runs with this checkout's command, and media.json records
   whether JE_BIN could do it too (cutout.npm); the page says which is true.

   It starts one `justedit serve` in a temporary folder and stops it; the cut-out model must be in the local store
   (justedit models pull u2netp). Nothing here is uploaded; stock photos are fetched once by the command itself when JE_BIN
   is the npm package. No name or folder of this computer may reach media.json (checked before writing). */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const h = require('../../tests/lib/harness');

const ROOT = path.resolve(__dirname, '../..');
const DEST = path.join(ROOT, 'assets/photos/pages/agent-cli');
const CHECKOUT_BIN = path.join(ROOT, 'tools/le-cli/bin/justedit.js');
const BIN = process.env.JE_BIN ? path.resolve(process.env.JE_BIN) : CHECKOUT_BIN;
const WORK = process.env.OG_ONLY ? '' : fs.mkdtempSync(path.join(os.tmpdir(), 'je-agent-cli-'));

/* ----- The files the sessions use (shown on the page as they are) ----- */
const OPS = [
  { op: 'page.background', color: '#F4EBDD' },
  { op: 'add', layer: { id: 'photo', type: 'image', src: 'stock:drinks-coffee-001', x: 0, y: 0, w: 1080, h: 790, fit: 'cover' } },
  { op: 'add', layer: { id: 'kicker', type: 'text', text: 'GRAND OPENING  ·  SATURDAY 14 MARCH', x: 'center', y: 850, w: '84%', font: 'Inter', size: 30, weight: 700, letterSpacing: 4, color: '#B4532A', align: 'center' } },
  { op: 'add', layer: { id: 'title', type: 'text', text: 'Slow Mornings', x: 'center', y: 905, w: '88%', font: 'Fraunces', size: 138, weight: 700, color: '#2B1A12', align: 'center' } },
  { op: 'add', layer: { id: 'line', type: 'text', text: 'Coffee, fresh bakes and a seat by the window.', x: 'center', y: 1085, w: '80%', font: 'Inter', size: 36, color: '#5A463B', align: 'center' } },
  { op: 'add', layer: { id: 'pill', type: 'shape', shape: 'rounded-rectangle', x: 'center', y: 1190, w: 640, h: 84, params: { radius: 42 }, fill: '#2B1A12' } },
  { op: 'add', layer: { id: 'where', type: 'text', text: '12 Mill Lane  ·  7 am to 4 pm', x: 'center', y: 1211, w: 600, font: 'Inter', size: 32, weight: 600, color: '#F4EBDD', align: 'center' } },
];
const EVENING = [
  { op: 'page.background', color: '#1F1410' },
  { op: 'update', id: 'kicker', set: { text: 'NEW  ·  OPEN LATE ON FRIDAYS', color: '#E0A458' } },
  { op: 'update', id: 'title', set: { text: 'Late Evenings', color: '#F4EBDD' } },
  { op: 'update', id: 'line', set: { text: 'Decaf, dessert and live jazz from 7 pm.', color: '#D9C7B0' } },
  { op: 'update', id: 'pill', set: { fill: '#E0A458' } },
  { op: 'update', id: 'where', set: { text: '12 Mill Lane  ·  until 10 pm', color: '#1F1410' } },
];
const BROKEN = [
  { op: 'update', id: 'line', set: { color: '#E9DCC8' } },
  { op: 'update', id: 'photo', set: { src: 'assets/shop-front.jpg' } },
];
const BADGE = [
  { op: 'page.background', color: '#14213D' },
  { op: 'add', layer: { id: 'band', type: 'shape', shape: 'rectangle', x: 0, y: 0, w: 1080, h: 250, fill: '#FCA311' } },
  { op: 'add', layer: { id: 'event', type: 'text', text: 'DESIGN DAY 2027', x: 'center', y: 96, w: '84%', font: 'Inter', size: 46, weight: 800, letterSpacing: 6, color: '#14213D', align: 'center' } },
  { op: 'add', layer: { id: 'name', type: 'text', text: '{{name}}', x: 'center', y: 420, w: '86%', h: 260, font: 'Fraunces', size: 150, weight: 700, color: '#FFFFFF', align: 'center', fit: 'shrink' } },
  { op: 'add', layer: { id: 'role', type: 'text', text: '{{role}}', x: 'center', y: 720, w: '80%', font: 'Inter', size: 54, weight: 500, color: '#E5E5E5', align: 'center' } },
  { op: 'add', layer: { id: 'tag', type: 'shape', shape: 'rounded-rectangle', x: 'center', y: 880, w: 360, h: 84, params: { radius: 42 }, fill: '#FCA311' } },
  { op: 'add', layer: { id: 'pass', type: 'text', text: '{{pass}}', x: 'center', y: 900, w: 330, font: 'Inter', size: 34, weight: 700, color: '#14213D', align: 'center' } },
];
const CSV = 'name,role,pass\nAna Reyes,Speaker,All access\nJun Park,Designer,Day pass\nMaya Iyer,Volunteer,Crew\n';
const CUT_PHOTO = 'portrait-business-018';

/* One operation per line, the way a person would write the file. */
const opsText = (list) => '[\n' + list.map((o) => '  ' + JSON.stringify(o).replace(/":/g, '": ').replace(/,"/g, ', "').replace(/\{"/g, '{ "').replace(/([^\s{[])\}/g, '$1 }')).join(',\n') + '\n]\n';
const write = (name, text) => fs.writeFileSync(path.join(WORK, name), text);

/* Run the command in the work folder. `show` is the line as the page prints it. */
function je(bin, args, show) {
  const t = Date.now();
  const r = spawnSync(process.execPath, [bin].concat(args), { cwd: WORK, encoding: 'utf8', env: Object.assign({}, process.env, { NO_COLOR: '1' }) });
  const ms = Date.now() - t;
  const out = ((r.stdout || '') + (r.stderr || '')).replace(/\r\n/g, '\n').split('\n').filter((l) => l.trim() && !/^Tip: /.test(l) && !/earlier version of JustEdit/.test(l));
  console.log('$ ' + show + '   [' + ms + ' ms, exit ' + r.status + ']\n' + out.map((l) => '    ' + l).join('\n'));
  return { cmd: show, out, code: r.status, ms };
}
const run = (args, show) => je(BIN, args, show || 'justedit ' + args.join(' '));
function ok(step) { if (step.code !== 0) throw new Error('"' + step.cmd + '" failed: ' + step.out.join(' | ')); return step; }
const size = (name) => fs.statSync(path.join(WORK, name)).size;

/* A warm engine for the folder, as the page recommends. */
function serve() {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [BIN, 'serve', '.'], { cwd: WORK, stdio: ['ignore', 'pipe', 'pipe'] });
    let log = '';
    const seen = (d) => { log += d; if (/reuse this engine/.test(log)) resolve(child); };
    child.stdout.on('data', seen); child.stderr.on('data', seen);
    child.on('exit', (c) => reject(new Error('serve stopped (' + c + '): ' + log)));
    setTimeout(() => reject(new Error('serve did not start: ' + log)), 60000);
  });
}

/* The MCP server on stdio: the same steps as the hero session, each timed once the server is up. */
async function mcp() {
  const child = spawn(process.execPath, [BIN, 'mcp', '--root', WORK], { cwd: WORK, stdio: ['pipe', 'pipe', 'pipe'] });
  let buf = ''; const waiting = new Map(); let id = 0;
  child.stdout.on('data', (d) => {
    buf += d; let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line) continue;
      let m; try { m = JSON.parse(line); } catch (e) { continue; }
      if (m.id != null && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); }
    }
  });
  const call = (method, params) => new Promise((resolve, reject) => {
    const n = ++id; const t = Date.now();
    waiting.set(n, (m) => resolve({ m, ms: Date.now() - t }));
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: n, method, params }) + '\n');
    setTimeout(() => reject(new Error('MCP ' + method + ' timed out')), 120000);
  });
  const tool = async (name, args) => {
    const r = await call('tools/call', { name, arguments: args });
    if (r.m.error || (r.m.result && r.m.result.isError)) throw new Error('MCP ' + name + ': ' + JSON.stringify(r.m.error || r.m.result).slice(0, 400));
    return { tool: name, ms: r.ms };
  };
  try {
    const init = await call('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'agent-cli-media', version: '1' } });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
    const list = await call('tools/list', {});
    const tools = list.m.result.tools.map((t) => t.name);
    const steps = [];
    steps.push(await tool('design_new', { path: 'mcp.jedesign.json', preset: 'instagram-portrait' }));   /* the first call starts the browser */
    const first = steps[0].ms;
    const timed = [];
    for (let round = 0; round < 3; round++) {
      timed.push(await tool('design_apply', { path: 'mcp.jedesign.json', ops: round ? EVENING.slice(0, 3) : OPS }));
      timed.push(await tool('design_check', { path: 'mcp.jedesign.json' }));
      timed.push(await tool('design_render', { path: 'mcp.jedesign.json', save_to: 'mcp.png' }));
    }
    const ms = timed.map((s) => s.ms).sort((a, b) => a - b);
    return { server: init.m.result.serverInfo, tools, first, steps: timed, median: ms[Math.floor(ms.length / 2)], min: ms[0], max: ms[ms.length - 1] };
  } finally { child.kill(); }
}


/* The social card, 1200 x 630: the session and the poster it made. OG_ONLY=1 redraws it from the saved media.json. */
async function ogCard(browser, base, out) {
  const og = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const lines = out.hero.map((s) => '<p><i>$</i> ' + esc(s.cmd) + '</p><p class="o">' + esc(s.out[0].replace(/ \(rev [^)]*\)/, '')) + '</p>').join('');
  await og.goto(base + '/404.html');
  await og.setContent(`<!doctype html><html><head><base href="${base}/"><style>
    @font-face{font-family:"OG Display";src:url(assets/fonts/le-display.woff2) format("woff2");font-weight:100 900}
    @font-face{font-family:"OG Text";src:url(assets/fonts/le-text.woff2) format("woff2");font-weight:100 900}
    html,body{margin:0}body{width:1200px;height:630px;overflow:hidden;position:relative;background:#F7F5F0;font-family:"OG Text",system-ui,sans-serif}
    .og-bg{position:absolute;inset:0;background:radial-gradient(700px 520px at 8% 0,rgba(125,211,252,.55),transparent 70%),radial-gradient(640px 520px at 100% 100%,rgba(249,168,212,.55),transparent 70%),radial-gradient(500px 400px at 60% 10%,rgba(196,181,253,.4),transparent 70%)}
    .og-topo{position:absolute;inset:0;background:url(assets/photos/landing/contours-teal.svg) center/cover;opacity:.35}
    .og-t{position:absolute;left:64px;top:54px;width:640px}
    .og-k{font:700 20px/1 "OG Text",system-ui;letter-spacing:.02em;color:#0B62D6}
    h1{margin:18px 0 0;font:760 66px/1.02 "OG Display",Georgia,serif;letter-spacing:-.04em;color:#141414}h1 em{font-style:normal;color:#0B62D6}
    .og-term{position:absolute;left:64px;bottom:54px;width:640px;padding:20px 26px 16px;border-radius:22px;background:linear-gradient(160deg,#1B2040,#0F1226);box-shadow:0 30px 60px -30px rgba(15,18,38,.7);font:500 16.5px/1.5 ui-monospace,"Cascadia Mono",Consolas,monospace;font-variant-ligatures:none;color:#E8ECF7}
    .og-term p{margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.og-term i{font-style:normal;color:#7C89B8}.og-term .o{color:#6EE7B7;margin-bottom:5px}
    .og-pic{position:absolute;right:70px;top:52px;width:404px;height:auto;border-radius:18px;transform:rotate(3deg);box-shadow:0 40px 70px -30px rgba(20,20,40,.6)}
    .og-m{position:absolute;right:84px;bottom:30px;font:650 20px/1 "OG Text",system-ui;color:#141414}
  </style></head><body><div class="og-bg"></div><div class="og-topo"></div><div class="og-t"><span class="og-k">JustEdit · Command line and MCP</span><h1>Designs from the terminal, <em>with the real editor.</em></h1></div>
  <div class="og-term">${lines}</div><img class="og-pic" src="${out.pics.poster.src}720.webp" alt=""><span class="og-m">justedit.io/agent-cli</span></body></html>`, { waitUntil: 'load' });
  await og.evaluate(() => document.fonts.ready);
  await og.waitForTimeout(500);
  const jpg = await og.screenshot({ type: 'jpeg', quality: 86 });
  fs.writeFileSync(path.join(ROOT, 'assets/photos/pages/og/agent-cli.jpg'), jpg);
  await og.close();
}

if (process.env.OG_ONLY) {
  (async () => {
    const out = JSON.parse(fs.readFileSync(path.join(DEST, 'media.json'), 'utf8'));
    const { server: web, base } = await h.serve();
    const browser = await h.chromium.launch();
    try { await ogCard(browser, base, out); } finally { await browser.close(); web.close(); }
    console.log('Redrew assets/photos/pages/og/agent-cli.jpg');
  })().catch((e) => { console.error(e); process.exit(1); });
} else (async () => {
  fs.mkdirSync(DEST, { recursive: true });
  const out = { note: 'Written by scripts/gen-media/agent-cli-media.js. Do not edit by hand.', made: new Date().toISOString().slice(0, 10) };
  let server = null;
  try {
    out.version = ok(run(['--version'])).out[0];
    out.source = BIN === CHECKOUT_BIN ? 'checkout' : 'npm';
    write('ops.json', opsText(OPS));
    write('evening.json', opsText(EVENING));
    write('badge.json', opsText(BADGE));
    write('people.csv', CSV);
    out.files = { ops: opsText(OPS), evening: opsText(EVENING), csv: CSV };

    /* A cold command first (it starts a browser), then the warm engine. */
    const cold = ok(run(['new', 'cold.jedesign.json', '--preset', 'instagram-portrait']));
    const coldApply = ok(run(['apply', 'cold.jedesign.json', 'ops.json']));
    server = await serve();

    /* The hero: make, check, draw. */
    out.hero = [
      ok(run(['new', 'poster.jedesign.json', '--preset', 'instagram-portrait'])),
      ok(run(['apply', 'poster.jedesign.json', 'ops.json'])),
      ok(run(['check', 'poster.jedesign.json'])),
      ok(run(['render', 'poster.jedesign.json', '-o', 'poster.png'])),
    ];
    out.design = fs.readFileSync(path.join(WORK, 'poster.jedesign.json'), 'utf8').replace(/\r\n/g, '\n');
    out.show = ok(run(['show', 'poster.jedesign.json']));

    /* Export. */
    out.exports = [
      ok(run(['render', 'poster.jedesign.json', '-o', 'poster.pdf'])),
      ok(run(['render', 'poster.jedesign.json', '-o', 'poster.webp', '--scale', '0.5'])),
    ];
    out.exportFiles = [['poster.png', size('poster.png')], ['poster.pdf', size('poster.pdf')], ['poster.webp', size('poster.webp')]];

    /* Check: a copy with two mistakes. */
    ok(run(['new', 'draft.jedesign.json', '--from', 'poster.jedesign.json']));
    write('oops.json', opsText(BROKEN));
    out.check = [ok(run(['apply', 'draft.jedesign.json', 'oops.json'])), run(['check', 'draft.jedesign.json'])];
    if (out.check[1].code !== 1) throw new Error('check should exit 1 on the broken draft');
    ok(run(['render', 'draft.jedesign.json', '-o', 'draft.png']));

    /* Create many. */
    ok(run(['new', 'badge.jedesign.json', '--size', '1080x1080']));
    ok(run(['apply', 'badge.jedesign.json', 'badge.json']));
    out.bulk = [ok(run(['bulk', 'badge.jedesign.json', '--csv', 'people.csv', '--output', 'png', '-o', 'badges.zip']))];

    /* Edit: one more batch on the poster, drawn in the same step. */
    out.edit = [ok(run(['apply', 'poster.jedesign.json', 'evening.json', '--render', 'evening.png']))];

    /* Timings with the warm engine: the same three steps, five times. */
    const warm = [];
    for (let i = 0; i < 5; i++) {
      warm.push(ok(run(['apply', 'cold.jedesign.json', 'evening.json'])).ms, ok(run(['check', 'cold.jedesign.json'])).ms, ok(run(['render', 'cold.jedesign.json', '-o', 'cold.png'])).ms);
    }
    warm.sort((a, b) => a - b);
    out.timing = { cold: [cold.ms, coldApply.ms], warm: { median: warm[Math.floor(warm.length / 2)], min: warm[0], max: warm[warm.length - 1] } };

    out.mcp = await mcp();

    /* The cut-out, with this checkout's command; and whether JE_BIN can do it. */
    ok(je(CHECKOUT_BIN, ['catalog', 'photos', CUT_PHOTO, '--use', 'poster.jedesign.json'], 'justedit catalog photos ' + CUT_PHOTO + ' --use poster.jedesign.json'));
    fs.mkdirSync(path.join(WORK, 'photos'));
    fs.copyFileSync(path.join(WORK, 'assets/stock', CUT_PHOTO + '.webp'), path.join(WORK, 'photos/anna.webp'));
    const cut = ok(je(CHECKOUT_BIN, ['cutout', 'photos/anna.webp', '-o', 'cutouts', '--no-server'], 'justedit cutout photos/anna.webp -o cutouts'));
    let npmCut = BIN === CHECKOUT_BIN ? null : run(['cutout', 'photos/anna.webp', '-o', 'cutouts-npm']);
    out.cutout = { session: [cut], source: 'checkout', npm: npmCut ? npmCut.code === 0 : null, model: 'u2netp' };
  } finally {
    if (server) { spawnSync(process.execPath, [BIN, 'stop', '.'], { cwd: WORK }); try { server.kill(); } catch (e) {} }
  }

  /* ----- Pictures: WebP at the sizes the page uses, and the social card ----- */
  const JSZip = require(path.join(ROOT, 'assets/vendor/jszip.min.js'));
  const zip = await JSZip.loadAsync(fs.readFileSync(path.join(WORK, 'badges.zip')));
  const badges = [];
  for (const n of Object.keys(zip.files).sort()) badges.push(await zip.files[n].async('nodebuffer'));
  const { server: web, base } = await h.serve();
  const browser = await h.chromium.launch();
  let bytes = 0, files = 0;
  try {
    const page = await browser.newPage();
    await page.goto(base + '/404.html');
    const toWebp = async (buf, mime, width, q) => {
      const r = await page.evaluate(async ([b64, mime, width, q]) => {
        const img = new Image(); img.src = 'data:' + mime + ';base64,' + b64; await img.decode();
        const w = Math.min(width, img.naturalWidth), hh = Math.round(img.naturalHeight * w / img.naturalWidth);
        const c = document.createElement('canvas'); c.width = w; c.height = hh;
        const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, hh);
        const blob = await new Promise((res) => c.toBlob(res, 'image/webp', q));
        const u = new Uint8Array(await blob.arrayBuffer()); let s = '';
        for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192));
        return [btoa(s), w, hh];
      }, [buf.toString('base64'), mime, width, q]);
      return { file: Buffer.from(r[0], 'base64'), w: r[1], h: r[2] };
    };
    const save = async (name, buf, mime, width, q) => {
      const r = await toWebp(buf, mime, width, q || 0.82);
      fs.writeFileSync(path.join(DEST, name), r.file); bytes += r.file.length; files++;
      return { src: 'assets/photos/pages/agent-cli/' + name, w: r.w, h: r.h };
    };
    const png = (n) => fs.readFileSync(path.join(WORK, n));
    out.pics = {};
    for (const [key, file] of [['poster', 'poster.png'], ['evening', 'evening.png']]) {
      const a = await save(key + '-360.webp', png(file), 'image/png', 360), b = await save(key + '-720.webp', png(file), 'image/png', 720);
      out.pics[key] = { src: 'assets/photos/pages/agent-cli/' + key + '-', w: b.w, h: b.h, small: a.w };
    }
    out.pics.draft = await save('draft-360.webp', png('draft.png'), 'image/png', 360);
    out.pics.badges = [];
    for (let i = 0; i < badges.length; i++) out.pics.badges.push(await save('badge-' + (i + 1) + '.webp', badges[i], 'image/png', 360));
    out.pics.cutBefore = await save('cutout-before.webp', png('photos/anna.webp'), 'image/webp', 480);
    out.pics.cutAfter = await save('cutout-after.webp', png('cutouts/anna.png'), 'image/png', 480, 0.86);

    await ogCard(browser, base, out);
    files++;
  } finally { await browser.close(); web.close(); }

  /* Nothing of this computer in the page data. */
  const json = JSON.stringify(out, null, 1) + '\n';
  const mine = [os.homedir(), os.userInfo().username, WORK, path.basename(WORK)].filter((s) => s && s.length > 2);
  mine.forEach((s) => { if (json.toLowerCase().includes(s.toLowerCase()) || json.toLowerCase().includes(s.replace(/\\/g, '\\\\').toLowerCase())) throw new Error('media.json would carry "' + s + '" from this computer'); });
  fs.writeFileSync(path.join(DEST, 'media.json'), json);
  try { fs.rmSync(WORK, { recursive: true, force: true }); } catch (e) {}
  console.log('\nWrote ' + files + ' pictures (' + Math.round(bytes / 1024) + ' kB) and media.json from justedit ' + out.version + ' (' + out.source + ').');
  console.log('Warm engine: median ' + out.timing.warm.median + ' ms a command; MCP: median ' + out.mcp.median + ' ms a step, ' + out.mcp.tools.length + ' tools.');
})().catch((e) => { console.error(e); process.exit(1); });
