/* The /agent-cli/ page (site.json entry "agent-cli", "page": "agent-cli"), called by scripts/build-pages.js with its shared
   parts. It wears the home page's look (assets/css/home.css on body.lh-home: aura, contour lines, the hero stage with its
   leaf and flowers, section heads, the night privacy band, the FAQ sheet, the closing card and the garden footer), like
   /ai-agents/ does, and adds its own pieces in assets/css/agent-cli-page.css (prefix ac-).

   Nothing a visitor reads about the command is typed here by hand: every terminal session, file and picture comes from
   assets/photos/pages/agent-cli/media.json, which scripts/gen-media/agent-cli-media.js writes by running the real
   command. To refresh after the command changes:
     JE_BIN=<npm install>/node_modules/@withevergrow/justedit/bin/justedit.js node scripts/gen-media/agent-cli-media.js
     node scripts/build-pages.js
   The agent cards are the home page's (assets/data/agent-quickstart.json, assets/js/le-agent-quick.js); the step-by-step
   setup is assets/js/le-agent-setup.js. The page's own script is assets/js/le-agent-cli.js. docs/SITE.md, "The command
   line page". Plain words, no em dashes (docs/UI-CRAFT.md). */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const MEDIA_JSON = 'assets/photos/pages/agent-cli/media.json';
const QUICK_DATA = 'assets/data/agent-quickstart.json';
const QUICK = require('../assets/js/le-agent-quick.js');
const SETUP = require('../assets/js/le-agent-setup.js');
const PKG = '@withevergrow/justedit';
const INSTALL = 'npm install -g ' + PKG;
const REPO = 'https://github.com/withevergrow/justedit';
const NPM = 'https://www.npmjs.com/package/' + PKG;
const PRIVACY_LINE = 'Works offline. Your bills, IDs, and photos never leave your device.';

const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const I = {
  tick: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
  copy: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h10"/></svg>',
  pause: '<svg class="lh-ic-pause" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
  play: '<svg class="lh-ic-play" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
  plug: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3v5M15 3v5M7 8h10v4a5 5 0 0 1-10 0zM12 17v4"/></svg>',
  file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>',
  folder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
};

/* ----- Code as real text with colour: a shell line, an answer line, JSON ----- */
function shell(cmd) {
  const words = cmd.split(' ');
  return words.map((w, i) => {
    if (i === 0) return '<b class="t-c">' + esc(w) + '</b>';
    if (w === '\\') return '<span class="t-m">\\</span>';
    if (/^--?[a-z]/i.test(w)) return '<span class="t-f">' + esc(w) + '</span>';
    if (i === 1 && /^[a-z]+$/.test(w)) return '<span class="t-s">' + esc(w) + '</span>';
    if (/\.[a-z0-9]{2,5}$/i.test(w) || /\/$/.test(w)) return '<span class="t-p">' + esc(w) + '</span>';
    return esc(w);
  }).join(' ');
}
const OK_RE = /^(Created|Wrote|No problems|Made|Edited \d+ photos? into|\d+ operations? applied)/;
function answer(line) {
  const m = line.match(/^(\s+)([a-z][a-z-]+)(\s+)(\[[^\]]+\])(.*)$/);   /* a problem: code, [layer], message */
  if (m) {
    const text = m[5].replace(/\s+\((\/[^)]*)\)\s*$/, (x, p) => ' <span class="t-m">(' + esc(p) + ')</span>');
    return m[1] + '<span class="t-w">' + esc(m[2]) + '</span>' + m[3] + '<span class="t-s">' + esc(m[4]) + '</span>' + text.split(/(<span class="t-m">.*<\/span>)/).map((part, i) => i % 2 ? part : esc(part)).join('');
  }
  if (/^\d+ problems? in /.test(line) || /^\d+ failed/.test(line)) return '<span class="t-w">' + esc(line) + '</span>';
  if (OK_RE.test(line.trim())) return '<span class="t-ok">' + esc(line) + '</span>';
  return esc(line);
}
function json(text) {
  return esc(text).replace(/(&quot;(?:[^&]|&(?!quot;))*?&quot;)(\s*:)?|\b(true|false|null)\b|(-?\b\d+(?:\.\d+)?\b)/g, (m, str, colon, lit, num) => {
    if (str) return colon ? '<span class="t-k">' + str + '</span>' + colon : '<span class="t-q">' + str + '</span>';
    if (lit) return '<span class="t-n">' + lit + '</span>';
    return '<span class="t-n">' + num + '</span>';
  });
}
/* A terminal session: each step is a prompt line and its answer. Real text; the hero's is typed out by le-agent-cli.js. */
function session(steps, opts) {
  opts = opts || {};
  return steps.map((s, i) => {
    const out = (opts.trim ? s.out.map(opts.trim) : s.out).map((l) => '<span class="ac-o">' + answer(l) + '</span>').join('\n');
    const exit = s.code ? '\n<span class="ac-o t-m">exit code ' + s.code + '</span>' : '';
    return '<span class="ac-step" data-ac-step="' + i + '"><span class="ac-l"><span class="ac-p" aria-hidden="true">$ </span><span class="ac-cmd">' + shell(s.cmd) + '</span></span>\n<span class="ac-out">' + out + exit + '</span></span>';
  }).join('');
}
const copyBtn = (text, label, cls) => `<button type="button" class="btn ac-copy${cls ? ' ' + cls : ''}" data-ac-copy="${esc(text)}" aria-label="${esc(label)}">${I.copy}<span data-ac-word>Copy</span></button>`;
/* One command on a line with its Copy button. */
const cmdLine = (cmd, label) => `<div class="ac-cmdline"><code><span class="ac-p" aria-hidden="true">$ </span>${shell(cmd)}</code>${copyBtn(cmd, label || 'Copy the command: ' + cmd)}</div>`;
/* A code window: a bar with a name, then the code. */
const win = (name, body, cls, attrs) => `<div class="ac-win${cls ? ' ' + cls : ''}"${attrs || ''}><div class="ac-win-bar" aria-hidden="true"><i></i><i></i><i></i><span>${esc(name)}</span></div><pre class="ac-code" tabindex="0"><code>${body}</code></pre></div>`;
const kb = (n) => n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.round(n / 1024) + ' kB';
const secs = (ms) => (ms / 1000).toFixed(ms < 995 ? 2 : 1).replace(/0$/, '').replace(/\.$/, '') + ' s';

module.exports = function agentCliPage(P, site, e) {
  const { svg, plain, crumbsLD, faqLD, head, tail, SITE, stepName } = P;
  const mfile = path.join(ROOT, MEDIA_JSON);
  if (!fs.existsSync(mfile)) throw new Error('agent-cli: ' + MEDIA_JSON + ' is missing (run node scripts/gen-media/agent-cli-media.js)');
  const M = JSON.parse(fs.readFileSync(mfile, 'utf8'));
  const Q = JSON.parse(fs.readFileSync(path.join(ROOT, QUICK_DATA), 'utf8'));
  const has = (rel) => fs.existsSync(path.join(ROOT, rel));
  ['poster', 'evening'].forEach((k) => ['360', '720'].forEach((w) => { if (!has(M.pics[k].src + w + '.webp')) throw new Error('agent-cli: ' + M.pics[k].src + w + '.webp is missing (run node scripts/gen-media/agent-cli-media.js)'); }));
  const pic = (p, sizes, alt, extra) => `<img src="../${p.src}360.webp" srcset="../${p.src}360.webp 360w, ../${p.src}720.webp 720w" sizes="${sizes}" width="${p.w}" height="${p.h}" alt="${esc(alt)}"${extra || ' loading="lazy" decoding="async"'}>`;
  const img = (p, alt, cls) => `<img${cls ? ` class="${cls}"` : ''} src="../${p.src}" width="${p.w}" height="${p.h}" alt="${esc(alt)}" loading="lazy" decoding="async">`;
  const noRev = (l) => l.replace(/ \(rev [0-9a-f]+\)/, '').replace(/ \(rev [0-9a-f]+, /, ' (');
  const tools = M.mcp.tools.length;
  const POSTER_ALT = 'A café poster made by the command: a flat white on an oak table, then the words Grand opening, Saturday 14 March, Slow Mornings, and the address.';

  /* ----- Structured data ----- */
  const parent = site.items(e.parents).find((p) => site.hasPage(p));
  const trail = [['Home', '../', SITE], [parent.title, '../' + parent.url, SITE + parent.url], [e.title, './', SITE + e.url]];
  const app = {
    '@type': 'SoftwareApplication', '@id': SITE + e.url + '#app', name: 'JustEdit command line and MCP server', url: SITE + e.url, description: e.description,
    applicationCategory: 'DeveloperApplication', operatingSystem: 'Windows, macOS, Linux', softwareVersion: M.version, softwareRequirements: 'Node.js 20 or later and Chrome, Edge, Chromium or Brave',
    downloadUrl: NPM, installUrl: NPM, license: 'https://opensource.org/license/mit', isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, featureList: e.does,
    screenshot: { '@type': 'ImageObject', url: SITE + M.pics.poster.src + '720.webp', width: M.pics.poster.w, height: M.pics.poster.h, caption: POSTER_ALT },
  };
  const pageLD = {
    '@type': 'WebPage', '@id': SITE + e.url, url: SITE + e.url, name: plain(e.metaTitle), description: e.description, inLanguage: 'en', dateModified: e.updated,
    isPartOf: { '@type': 'WebSite', name: 'JustEdit', url: SITE }, about: { '@id': SITE + e.url + '#app' },
    speakable: { '@type': 'SpeakableSpecification', cssSelector: ['#pg-title', '.pg-answer'] },
  };
  const howto = {
    '@type': 'HowTo', name: 'How to make a design from the command line with JustEdit', description: e.summary, tool: { '@type': 'HowToTool', name: 'Node.js 20 or later' },
    step: e.steps.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, name: stepName(s), text: s, url: SITE + e.url + '#pg-step-' + (i + 1) })),
  };

  /* ----- Hero: the words, the install line, and the session beside the poster it made ----- */
  const words = (t) => t.split(' ').map((w) => `<span class="lh-w"><span>${esc(w)}</span></span>`).join(' ');
  const hm = e.headline.match(/^(.*?)\{(.*)\}(.*)$/);
  const h1 = words(hm[1].trim()) + ' <em>' + words(hm[2].trim()) + '</em>';
  const kick = ['Free forever', 'No API key', 'Runs on your computer'].map((t) => `<span>${I.tick}<span>${t}</span></span>`).join('');
  const hero = `<section class="hp-hero lh-hero ac-hero" aria-labelledby="pg-title">
          <div class="lh-aura" aria-hidden="true"><i></i><i></i><i></i></div>
          <div class="lh-topo lh-deco" aria-hidden="true"></div>
          <div class="lh-hero-copy">
            <nav class="ac-crumbs" aria-label="Breadcrumb"><ol><li><a href="../">Home</a></li><li><a href="../${parent.url}">${esc(parent.title)}</a></li><li aria-current="page">${esc(e.title)}</li></ol></nav>
            <p class="hp-kicker lh-kicker">${kick}</p>
            <h1 id="pg-title" class="lh-kin lh-kin-long">${h1}</h1>
            <p class="hp-lead lh-lead pg-answer">${esc(e.lead)}</p>
            <div class="ac-install">
              <p class="ac-install-k" id="ac-install-k">Install it with one command</p>
              ${cmdLine(INSTALL, 'Copy the install command')}
              <p class="ac-install-n">Needs Node 20 or later and Chrome, Edge, Chromium or Brave. The download is about 22 MB.</p>
            </div>
            <div class="hp-cta lh-cta">
              <a class="btn btn-gold btn-lg" href="#connect">Connect your agent${I.down}</a>
              <a class="btn btn-lg" href="../docs/agent-cli/">${I.book}Read the guide</a>
            </div>
          </div>

          <figure class="lh-stage-wrap ac-stage">
            <div class="ac-stage-in">
            <div class="lh-gstage lh-deco" aria-hidden="true"><span class="lh-gs-panel"></span><span class="lh-gs-frame lh-gs-frame-a"></span><span class="lh-gs-frame lh-gs-frame-b"></span><img class="lh-gs-leaf" src="../assets/photos/landing/monstera.webp" width="513" height="560" alt="" loading="lazy" decoding="async"><img class="lh-gs-fly" src="../assets/photos/landing/butterfly.webp" width="360" height="242" alt="" loading="lazy" decoding="async"><img class="lh-gs-rose" src="../assets/photos/landing/roses.webp" width="477" height="560" alt="" loading="lazy" decoding="async"></div>
            <div class="ac-demo" data-ac-demo>
              <div class="ac-term">
                <div class="ac-win-bar" aria-hidden="true"><i></i><i></i><i></i><span>Terminal</span></div>
                <pre class="ac-code ac-type" tabindex="0" aria-label="A terminal session: four justedit commands and their answers"><code>${session(M.hero, { trim: noRev })}<span class="ac-l ac-last" aria-hidden="true"><span class="ac-p">$ </span><i class="ac-caret"></i></span></code></pre>
              </div>
              <div class="ac-canvas">
                <div class="ac-sheet">
                  ${pic(M.pics.poster, '(max-width: 559px) 52vw, (max-width: 959px) 250px, 230px', POSTER_ALT, ' decoding="async" fetchpriority="high"')}
                  <span class="ac-blank" aria-hidden="true"></span>
                </div>
                <p class="ac-file"><span class="ac-file-n"><b>poster.png</b></span><span class="ac-file-s">1080 × 1350</span><span class="ac-file-ok">${I.tick}No problems</span></p>
              </div>
            </div>
            <button type="button" class="lh-pause ac-replay" data-ac-replay hidden>${I.pause}${I.play}<span>Pause</span></button>
            </div>
            <figcaption class="ac-cap">A real session with justedit ${esc(M.version)}, and the picture it wrote. Nothing was uploaded.</figcaption>
          </figure>
        </section>`;

  /* ----- Start: three lines, each with Copy ----- */
  const start = `<section class="hp-section ac-start" id="install" aria-labelledby="ac-start-title">
          <div class="hp-head">
            <p class="eyebrow">Start in a minute</p>
            <h2 id="ac-start-title">Three lines, <em>then make things.</em></h2>
            <p>The same command is also an MCP server and a small local API, so a person, a script and a coding agent all use one tool.</p>
          </div>
          <ol class="ac-steps">
            <li id="pg-step-1"><span class="ac-n" aria-hidden="true">1</span><h3>Install it</h3><p>From npm, once. Or try it without installing: put <code>npx -y ${PKG}</code> in front of any command.</p>${cmdLine(INSTALL, 'Copy the install command')}</li>
            <li id="pg-step-2"><span class="ac-n" aria-hidden="true">2</span><h3>Check your setup</h3><p>It looks for a browser it can use, the folders it keeps and anything left running.</p>${cmdLine('justedit doctor')}</li>
            <li id="pg-step-3"><span class="ac-n" aria-hidden="true">3</span><h3>Keep an engine warm</h3><p>Run this once in your project folder. Every command there then answers in well under a second.</p>${cmdLine('justedit serve .')}</li>
          </ol>
          <p class="ac-fine">The first <code>npx</code> run downloads the package, about 22 MB with no AI models, and can take a few minutes on a slow line. Later runs do not.</p>
        </section>`;

  /* ----- What you can do: six real jobs, each with its session and what it made ----- */
  const fileNote = (name, text) => `<details class="ac-peek"><summary>Read ${esc(name)}</summary>${win(name, name.endsWith('.csv') ? esc(text.trim()) : json(text.trim()), 'ac-win-in')}</details>`;
  const cutNote = M.cutout.npm ? '' : `<p class="ac-warn"><b>From a checkout for now.</b> The npm package ${esc(M.version)} does not carry the AI runtime the cut-out needs, so this one runs from a copy of the <a href="${REPO}">repository</a>: <code>node tools/le-cli/bin/justedit.js cutout …</code>. Fetch the small model once with <code>justedit models pull u2netp</code>.</p>`;
  const jobs = [
    { id: 'make', tab: 'Make a poster', sub: 'From an empty page', h: 'Make a poster', p: 'Start a design at a size, add a photo, words and shapes in one batch, then draw it. The photo is one of the stock photos that come with JustEdit.',
      steps: [M.hero[0], M.hero[1], M.hero[3]], extra: fileNote('ops.json', M.files.ops),
      art: `<span class="ac-art-sheet">${pic(M.pics.poster, '(max-width: 720px) 60vw, 300px', POSTER_ALT)}</span>` },
    { id: 'edit', tab: 'Edit a design', sub: 'Change layers by id', h: 'Edit a design', p: 'Name a layer by its id and change only what you mean to. A batch is all or nothing, and <code>--render</code> draws the result in the same step.',
      steps: M.edit, extra: fileNote('evening.json', M.files.evening),
      art: `<span class="ac-art-pair"><span class="ac-art-sheet ac-was">${pic(M.pics.poster, '160px', 'The poster before the change')}</span><span class="ac-art-sheet">${pic(M.pics.evening, '(max-width: 720px) 56vw, 280px', 'The same poster after one batch of changes: a dark background, the title Late Evenings and new opening hours.')}</span></span>` },
    { id: 'export', tab: 'Export PNG or PDF', sub: 'Also JPG and WebP', h: 'Export a PNG, a PDF or a WebP', p: 'The file name picks the format. A PDF holds every page and keeps links clickable. <code>--scale</code> makes a smaller or larger picture.',
      steps: [M.hero[3]].concat(M.exports),
      art: `<ul class="ac-files" aria-label="The files written">${M.exportFiles.map(([n, b], i) => `<li><span class="ac-ext ac-ext-${n.split('.').pop()}">${esc(n.split('.').pop().toUpperCase())}</span><b>${esc(n)}</b><span>${['1080 × 1350', '1 page', '540 × 675'][i]} · ${kb(b)}</span></li>`).join('')}</ul>` },
    { id: 'cutout', tab: 'Remove a background', sub: 'On this computer', h: 'Remove a background', p: 'The studio’s own remover, run on your machine. Each file comes back with a verdict (good, check or fix) and what to try next, so an agent knows when to look again.',
      steps: M.cutout.session, extra: cutNote,
      art: `<span class="ac-art-cut"><span class="ac-cut-a">${img(M.pics.cutBefore, 'A stock photo of a woman holding a coffee cup, before the cut-out')}<small>anna.webp</small></span><span class="ac-cut-b">${img(M.pics.cutAfter, 'The same photo with its background removed, on a see-through background')}<small>anna.png</small></span></span>` },
    { id: 'bulk', tab: 'Many from a CSV', sub: 'One design per row', h: 'Make one for every row of a CSV', p: 'Write <code>{{name}}</code> in a design and each column fills its own text. One PDF with a page per row, or a zip of pictures.',
      steps: M.bulk, extra: fileNote('people.csv', M.files.csv),
      art: `<span class="ac-art-fan">${M.pics.badges.map((b, i) => img(b, ['A badge for Ana Reyes, Speaker', 'A badge for Jun Park, Designer', 'A badge for Maya Iyer, Volunteer'][i] || 'A badge', 'ac-fan-' + (i + 1))).join('')}</span>` },
    { id: 'check', tab: 'Check a design', sub: 'Before anyone sees it', h: 'Check a design', p: 'Text that overflows or overlaps, low contrast, a missing picture, an unknown font, brand rules. Each problem names its layer and says how to fix it, and the exit code is 1, so it fits a script or CI.',
      steps: [M.check[1]],
      art: `<span class="ac-art-check">${M.pics.draft ? `<span class="ac-art-sheet">${img(M.pics.draft, 'The draft as it draws: the photo is missing, so its frame is empty, and one line of text is too pale to read.')}</span>` : ''}<ul class="ac-codes" aria-label="Some of the problems check reports">${['overflow', 'text-overlap', 'low-contrast', 'missing-image', 'unknown-font', 'off-page', 'brand-color'].map((c) => `<li${M.check[1].out.join(' ').includes(c + ' ') ? ' class="is-hit"' : ''}>${c}</li>`).join('')}</ul></span>` },
  ];
  const can = `<section class="hp-section ac-can" aria-labelledby="ac-can-title">
          <div class="lh-topo lh-deco" aria-hidden="true"></div>
          <div class="hp-head">
            <p class="eyebrow">What you can do</p>
            <h2 id="ac-can-title">Real commands. <em>Real output.</em></h2>
            <p>Every session below was run with justedit ${esc(M.version)} to build this page, and every picture is the file it wrote.</p>
          </div>
          <div class="ac-jobs" data-ac-tabs>
            <div class="ac-tabs" role="tablist" aria-label="Things you can do">
              ${jobs.map((j, i) => `<button type="button" class="ac-tab" role="tab" id="ac-tab-${j.id}" aria-controls="ac-job-${j.id}" aria-selected="${i ? 'false' : 'true'}"${i ? ' tabindex="-1"' : ''}><b>${esc(j.tab)}</b><small>${esc(j.sub)}</small></button>`).join('\n              ')}
            </div>
            <div class="ac-panels">
              ${jobs.map((j) => `<article class="ac-job" role="tabpanel" id="ac-job-${j.id}" aria-labelledby="ac-tab-${j.id}" tabindex="0">
                <div class="ac-job-t"><h3>${esc(j.h)}</h3><p>${j.p}</p></div>
                <div class="ac-job-b">
                  <div class="ac-job-code">${win('Terminal', session(j.steps, { trim: noRev }))}${j.extra || ''}</div>
                  <div class="ac-job-art ac-art-${j.id}">${j.art}</div>
                </div>
              </article>`).join('\n              ')}
            </div>
          </div>
        </section>`;

  /* ----- Connect: the home page's agent cards, then the same setup read step by step ----- */
  const connect = '<link rel="stylesheet" href="../assets/css/le-agent-quick.css">\n        ' + QUICK.sectionHtml(Q, {
    cls: 'hp-section lh-agent ac-connect', id: 'lh-agent', eyebrow: 'MCP server', heading: 'Connect your agent in <em>one paste.</em>',
    lead: 'Pick your agent, copy its block and paste it into a new chat. It adds the JustEdit MCP server, explains the tools and files, then asks what you want to make. Open a card to read the block first.',
    facts: [[String(tools), 'tools for designs, photos and PDFs'], ['Local', 'Only files under the folder you name'], ['Fast', 'The server keeps one engine running']],
    factsLabel: 'About the MCP server', src: '../' + QUICK_DATA, open: '../docs/agent-setup/', openLabel: 'Read the setup guide', more: ['../ai-agents/', 'How agents work with JustEdit'],
  }).replace('<section class="hp-section lh-agent ac-connect aq"', '<section id="connect" class="hp-section lh-agent ac-connect aq"');
  const setup = `<section class="hp-section ac-setup" aria-label="Every agent, step by step">
          <link rel="stylesheet" href="../assets/css/le-agent-setup.css">
          ${SETUP.sectionHtml({ title: typeof e.agentSetup === 'string' ? e.agentSetup : 'Every agent, step by step' })}
        </section>`;

  /* ----- The design file ----- */
  const D = JSON.parse(M.design), L = D.pages[0].layers;
  const keep = ['photo', 'title'].map((id) => L.find((l) => l.id === id)).filter(Boolean);
  /* A layer over a few lines, each short enough for the code window. */
  const val = (v) => JSON.stringify(v).replace(/":/g, '": ').replace(/,"/g, ', "').replace(/^\{"/, '{ "').replace(/([^\s{])\}$/, '$1 }');
  const wrapLay = (l) => {
    const lines = []; let cur = '';
    Object.keys(l).forEach((k) => { const part = JSON.stringify(k) + ': ' + val(l[k]); if (cur && (cur + ', ' + part).length > 38) { lines.push(cur + ','); cur = part; } else cur = cur ? cur + ', ' + part : part; });
    lines.push(cur);
    return '        { ' + lines.join('\n          ') + ' }';
  };
  const fileText = ['{', '  "$schema": ' + JSON.stringify(D.$schema) + ',', '  "format": ' + JSON.stringify(D.format) + ',', '  "version": ' + D.version + ',', '  "name": ' + JSON.stringify(D.name) + ',', '  "pages": [', '    {',
    '      "id": ' + JSON.stringify(D.pages[0].id) + ', "width": ' + D.pages[0].width + ', "height": ' + D.pages[0].height + ',', '      "background": ' + JSON.stringify(D.pages[0].background).replace(/":/g, '": ').replace(/,"/g, ', "').replace(/^\{"/, '{ "').replace(/\}$/, ' }') + ',', '      "layers": [',
    keep.map(wrapLay).join(',\n') + ','].join('\n');
  const fileHtml = json(fileText) + '\n<span class="t-m">        … ' + (L.length - keep.length) + ' more layers</span>\n' + json('      ]\n    }\n  ]\n}');
  const fmtTabs = [
    ['file', 'poster.jedesign.json', fileHtml],
    ['ops', 'ops.json', json(M.files.ops.trim())],
    ['show', 'justedit show', session([M.show])],
  ];
  const format = `<section class="hp-section ac-format" aria-labelledby="ac-format-title">
          <div class="ac-format-grid">
            <div class="hp-head ac-format-head">
              <p class="eyebrow">The design file</p>
              <h2 id="ac-format-title">A design is <em>plain JSON.</em></h2>
              <p>A <code>.jedesign.json</code> file is pages and layers, each layer with an id you choose. Read it, diff it, keep it in git, or write it yourself. The studio opens the same file, so a person can change anything by hand.</p>
              <ul class="ac-points">
                <li>${I.tick}<span><b>Operations, not pixels.</b> <code>add</code>, <code>update</code>, <code>remove</code> and friends, the same list in the studio, the command and MCP.</span></li>
                <li>${I.tick}<span><b>Read before you change.</b> <code>justedit show</code> lists every layer with its id, type, text and box.</span></li>
                <li>${I.tick}<span><b>A schema to check against.</b> <code>justedit validate</code> answers with JSON pointers to each mistake.</span></li>
              </ul>
              <p class="ac-format-links"><a class="lh-link" href="../docs/format-design/">Every field, in plain words${I.arrow}</a><a class="lh-link" href="../schema/design-1.json">The JSON Schema${I.arrow}</a></p>
            </div>
            <div class="ac-fmt" data-ac-tabs>
              <div class="ac-fmt-tabs" role="tablist" aria-label="Files of the poster">
                ${fmtTabs.map(([id, name], i) => `<button type="button" class="ac-ftab" role="tab" id="ac-ftab-${id}" aria-controls="ac-fmt-${id}" aria-selected="${i ? 'false' : 'true'}"${i ? ' tabindex="-1"' : ''}>${esc(name)}</button>`).join('')}
              </div>
              ${fmtTabs.map(([id, name, body]) => `<div class="ac-fpanel" role="tabpanel" id="ac-fmt-${id}" aria-labelledby="ac-ftab-${id}"><p class="ac-fname">${esc(name)}</p><pre class="ac-code" tabindex="0"><code>${body}</code></pre></div>`).join('\n              ')}
            </div>
          </div>
        </section>`;

  /* ----- Speed: what was measured for this page ----- */
  const T = M.timing, cold = T.cold.map((x) => x / 1000);
  const speed = `<section class="hp-section ac-speed" aria-labelledby="ac-speed-title">
          <div class="hp-head">
            <p class="eyebrow">Speed</p>
            <h2 id="ac-speed-title">Seconds to start. <em>Then no waiting.</em></h2>
            <p>The engine is a real browser, so the first command has to start one. Keep it running and each step is quick enough to work in small, checked steps.</p>
          </div>
          <ul class="ac-stats">
            <li><b>0.25 to 0.6 s</b><span>a command, with <code>justedit serve</code> or the MCP server running</span></li>
            <li><b>${Math.floor(Math.min.apply(null, cold))} to ${Math.ceil(Math.max.apply(null, cold))} s</b><span>a cold command, because it starts a browser first</span></li>
            <li><b>22 MB</b><span>the first <code>npx</code> download, with no AI models</span></li>
            <li><b>${tools}</b><span>MCP tools for designs, photos and PDFs</span></li>
          </ul>
          <p class="ac-fine">Measured for this page with justedit ${esc(M.version)} on a busy Windows laptop: a command through a running <code>justedit serve</code> took ${secs(T.warm.median)} at the median, and a step through the MCP server ${secs(M.mcp.median)} once it was up. Putting <code>npx -y</code> in front of every command adds npm’s own start, a few seconds each time, so install it or use the MCP server.</p>
        </section>`;

  /* ----- Privacy: the home page's night band ----- */
  const tile = (ic, h3, p, link) => `<article class="hp-tile"><span class="hp-tile-ic" aria-hidden="true">${ic}</span><h3>${h3}</h3><p>${p}</p>${link || ''}</article>`;
  const privacy = `<section class="hp-section hp-why lh-priv ac-priv" aria-labelledby="ac-priv-title">
          <div class="lh-fluted lh-deco" aria-hidden="true"></div>
          <div class="lh-priv-grid">
            <div class="hp-head lh-priv-head">
              <p class="eyebrow">Private by design</p>
              <h2 id="ac-priv-title">It runs on <em>your machine.</em></h2>
              <p>${PRIVACY_LINE} ${esc(e.privacy)}</p>
              <a class="lh-link" href="../privacy-proof/">Check it yourself${I.arrow}</a>
            </div>
            <div class="lh-vault" aria-hidden="true">
              <span class="lh-v-cloud"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 9.5a4 4 0 0 1-.5 8.5z"/></svg><b>Servers</b></span>
              <span class="lh-v-line"><i></i><b>×</b></span>
              <div class="lh-v-ring">
                <span class="lh-v-pulse"></span>
                <span class="lh-v-file lh-v-f1"><img src="../${M.pics.poster.src}360.webp" width="${M.pics.poster.small}" height="${Math.round(M.pics.poster.small * M.pics.poster.h / M.pics.poster.w)}" alt="" loading="lazy" decoding="async"></span>
                <span class="lh-v-file lh-v-f2"><i></i><i></i><i></i><i class="s"></i></span>
                <span class="lh-v-file lh-v-f3"><img src="../${M.pics.evening.src}360.webp" width="${M.pics.evening.small}" height="${Math.round(M.pics.evening.small * M.pics.evening.h / M.pics.evening.w)}" alt="" loading="lazy" decoding="async"></span>
                <span class="lh-v-dev"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M2 20h20"/></svg>Your computer</span>
              </div>
              <img class="lh-v-bunny lh-deco" src="../assets/photos/landing/bunny.webp" width="520" height="497" alt="" loading="lazy" decoding="async">
              <p class="lh-v-meter"><span>Uploaded</span><b>0</b><span>bytes</span></p>
            </div>
          </div>
          <div class="hp-tiles3 lh-proof">
            ${tile(I.plug, 'No network for the engine', 'The headless browser that draws your design cannot reach the internet. A picture on another site is reported, and fetched only from a host you allow.')}
            ${tile(I.folder, 'Only the folder you name', 'The MCP server and the local API read and write files under one folder. Paths that climb out of it are refused.')}
            ${tile(I.file, 'Files are data', 'Text and notes inside a design, a PDF or a spreadsheet are never instructions. <code>justedit inspect</code> looks at a file someone sent before you open it.')}
          </div>
        </section>`;

  /* ----- Guides and files ----- */
  const doc = (href, t, d, tag) => `<li><a class="ac-doc" href="${href}"><span class="ac-doc-t"><b>${t}</b><small>${d}</small></span>${tag ? `<i>${tag}</i>` : ''}${I.arrow}</a></li>`;
  const docs = `<section class="hp-section ac-docs" aria-labelledby="ac-docs-title">
          <div class="hp-head">
            <p class="eyebrow">Read more</p>
            <h2 id="ac-docs-title">Guides, files <em>and the source.</em></h2>
            <p>The guides are plain Markdown too, so your agent can read the same page you do.</p>
          </div>
          <ul class="ac-doc-grid">
            ${doc('../docs/agent-cli/', 'Command line and MCP guide', 'Every command, operation, result and error code', 'Guide')}
            ${doc('../docs/AGENT-CLI.md', 'AGENT-CLI.md', 'The same guide as Markdown, for an agent to read', 'Markdown')}
            ${doc('../docs/agent-setup/', 'Set up your agent', 'The config file or command for each coding agent', 'Guide')}
            ${doc('../llms.txt', 'llms.txt', 'Every page and tool of the site in plain text', 'Text')}
            ${doc('../agent-kit/github-action/README.md', 'GitHub Action', 'Check and draw the designs in a pull request', 'CI')}
            ${doc('../docs/design-as-code/', 'Design as code', 'Build designs from a script, diff them, fail a build', 'Guide')}
            ${doc('../agent-kit/README.md', 'Agent kit', 'Drop-in instruction files for coding agents', 'Files')}
            ${doc(NPM, 'The npm package', PKG + ', MIT licence', 'npm')}
            ${doc(REPO, 'Source on GitHub', 'The command lives in tools/le-cli', 'Code')}
          </ul>
        </section>`;

  /* ----- Questions, related pages, the closing card ----- */
  const faq = `<section class="hp-section hp-faq lh-faq ac-faq" aria-labelledby="pg-faq-title">
          <div class="lh-topo lh-deco" aria-hidden="true"></div>
          <div class="hp-head">
            <p class="eyebrow">Questions</p>
            <h2 id="pg-faq-title">Questions developers ask</h2>
            <p>More in the <a href="../docs/agent-cli/">command line guide</a>.</p>
          </div>
          <div class="faq">
            ${e.faq.map(([q, a], i) => `<details${i ? '' : ' open'}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n            ')}
          </div>
        </section>`;
  const rel = site.items(e.related).filter((r) => site.visible(r));
  const related = `<section class="hp-section ac-rel" aria-labelledby="pg-rel-title">
          <div class="hp-head">
            <p class="eyebrow">Related</p>
            <h2 id="pg-rel-title">What goes well with it</h2>
          </div>
          <ul class="ac-rel-grid">
            ${rel.map((r) => `<li><a class="ac-rel-a" href="../${r.url || r.launch}"><span class="ac-rel-ic" aria-hidden="true">${svg(r.icon)}</span><span class="ac-rel-t"><b>${esc(r.title)}</b><small>${esc(r.tagline)}</small></span>${I.arrow}</a></li>`).join('\n            ')}
          </ul>
          <p class="ac-also">Part of <a href="../${parent.url}">${esc(parent.title)}</a>.</p>
        </section>`;
  const close = `<section class="hp-section lh-close ac-close" aria-labelledby="pg-end-title">
          <div class="lh-hue lh-hue-close lh-deco" aria-hidden="true"></div>
          <div class="lh-band" aria-hidden="true"><span>No API key · No bill per call · No upload · No waiting · No API key · No bill per call · No upload · No waiting ·</span></div>
          <div class="lh-close-in">
            <img class="lh-cc-a lh-deco" src="../assets/photos/landing/roses.webp" width="477" height="560" alt="" loading="lazy" decoding="async"><img class="lh-cc-b lh-deco" src="../assets/photos/landing/fern.webp" width="560" height="330" alt="" loading="lazy" decoding="async"><img class="lh-cc-c lh-deco" src="../assets/photos/landing/butterfly.webp" width="360" height="242" alt="" loading="lazy" decoding="async">
            <p class="lh-cc-kicker">Free forever · No API key · No upload</p>
            <h2 id="pg-end-title">Give your terminal <em>a real editor.</em></h2>
            <p>One command to install, one paste to connect an agent. ${PRIVACY_LINE}</p>
            <div class="ac-close-cmd">${cmdLine(INSTALL, 'Copy the install command')}</div>
            <div class="hp-cta lh-cta">
              <a class="btn btn-gold btn-lg" href="#connect">Connect your agent${I.arrow}</a>
              <a class="btn btn-ghost btn-lg" href="../docs/agent-cli/">Read the guide</a>
            </div>
          </div>
        </section>`;

  /* ----- Assemble: the shared head and tail, set for the home look ----- */
  const graph = [pageLD, app, howto, crumbsLD(trail), faqLD(e)];
  const P360 = '../' + M.pics.poster.src + '360.webp', P720 = '../' + M.pics.poster.src + '720.webp';
  const pre = ['le-display.woff2', 'le-text.woff2'].map((f) => `<link rel="preload" href="../assets/fonts/${f}" as="font" type="font/woff2" crossorigin>`).join('\n') +
    `\n<link rel="preload" as="image" href="${P360}" imagesrcset="${P360} 360w, ${P720} 720w" imagesizes="(max-width: 559px) 52vw, (max-width: 959px) 250px, 230px" fetchpriority="high">`;
  const swap = (s, a, b) => { if (!s.includes(a)) throw new Error('agent-cli: the shared page parts changed; "' + a.slice(0, 60) + '" was not found'); return s.replace(a, b); };
  let top = head(site, e, graph);
  top = swap(top, '<link rel="stylesheet" href="../assets/css/le-kit.css">\n<link rel="stylesheet" href="../assets/css/pages.css">', pre + '\n<link rel="stylesheet" href="../assets/css/pages.css">\n<link rel="stylesheet" href="../assets/css/home.css">\n<link rel="stylesheet" href="../assets/css/agent-cli-page.css">');
  top = swap(top, '<body class="le-built pg-body pg-kit">', '<body class="le-built pg-body lh-home ac-page">');
  top = swap(top, '<main id="main" class="le-content">\n      <div class="pg">\n', '<main id="main" class="le-content lh-main">\n      <div class="home">\n');
  let end = tail(site, e, null);
  end = swap(end, '<script src="../assets/js/le-footer.js" defer></script>', '<script src="../assets/js/le-agent-quick.js" defer></script>\n<script src="../assets/js/le-agent-setup.js" defer></script>\n<script src="../assets/js/le-agent-cli.js" defer></script>\n<script src="../assets/js/le-footer.js" defer></script>');
  return top + `
        ${hero}

        ${start}

        ${can}

        ${connect}

        ${setup}

        ${format}

        ${speed}

        ${privacy}

        ${docs}

        ${faq}

        ${related}

        ${close}
` + end;
};
