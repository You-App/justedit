/* The /resume-builder/ page (site.json entry "resume-builder", "page": "resume"), called by scripts/build-pages.js with its
   shared parts. Built like the /pdf/ showcase: a full-width hero on the PDF scene with three real CV designs fanned
   out, the features in plain words, a gallery of designs that each open the builder in that design, the builder at work
   (a screen recording), the ATS check and job-advert match as the tool really reports them, the steps with the builder's
   own pictures, privacy, questions and related tools.
   Media, all made from the product:
     assets/photos/pages/resume/   CV pictures, the ATS copy, step pictures and media.json: node scripts/gen-media/resume-page-media.js
     assets/media/pages/clip-resume(-m).webm/.mp4, assets/photos/pages/clips/clip-resume(-m).webp:
                                   LE_BASE=http://127.0.0.1:<port> node scripts/gen-media/record-page-clips.js resume
   Re-run the first after the designs change (le-resume-render.js), then node scripts/build-pages.js.
   Styles: assets/css/resume-page.css (prefix rb-) over le-page-nav.css and hub-hero.css. docs/SITE.md, "The resume page". */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const MEDIA_JSON = 'assets/photos/pages/resume/media.json';
const BUILD = 'pdf-studio/?panel=resume';
const CLIP = 'clip-resume';

const ARROW = '<svg class="k-card__arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const TICK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>';
const CROSS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg>';

/* The gallery filter: a few lines, run after the markup. Without script every design shows. */
const GALLERY_JS = `<script>(function(){var g=document.querySelector('[data-rb-gallery]');if(!g)return;var bs=[].slice.call(g.querySelectorAll('[data-rb-f]')),its=[].slice.call(g.querySelectorAll('[data-rb-g]')),out=g.querySelector('[data-rb-n]');
bs.forEach(function(b){b.addEventListener('click',function(){var f=b.getAttribute('data-rb-f'),n=0;bs.forEach(function(x){x.setAttribute('aria-pressed',x===b?'true':'false')});its.forEach(function(it){var on=f==='all'||it.getAttribute('data-rb-g')===f;it.hidden=!on;if(on)n++});if(out)out.textContent=n+(n===1?' design':' designs')+' shown'})})})();</script>`;

module.exports = function resumePage(P, site, e) {
  const { esc, svg, headline, plain, crumbsLD, faqLD, faqHTML, privacyHTML, sectionHead, pcard, head, tail, hsScene, imgSize, SITE, stepName } = P;
  const mfile = path.join(ROOT, MEDIA_JSON);
  if (!fs.existsSync(mfile)) throw new Error('resume-builder: ' + MEDIA_JSON + ' is missing (run node scripts/gen-media/resume-page-media.js)');
  const M = JSON.parse(fs.readFileSync(mfile, 'utf8'));
  const hasFile = (rel) => fs.existsSync(path.join(ROOT, rel));
  [].concat(M.hero, M.designs).forEach((d) => { if (!hasFile(d.src + '720.webp') || !hasFile(d.src + '360.webp')) throw new Error('resume-builder: picture for ' + d.id + ' is missing (run node scripts/gen-media/resume-page-media.js)'); });
  const total = M.total;
  const build = (id) => '../' + BUILD + (id ? '&design=' + encodeURIComponent(id) : '');
  const pic = (d, sizes, cls, extra) => `<img${cls ? ` class="${cls}"` : ''} src="../${d.src}360.webp" srcset="../${d.src}360.webp 360w, ../${d.src}720.webp 720w" sizes="${sizes}" width="${d.w}" height="${d.h}" alt="${esc(d.alt || '')}"${extra || ' loading="lazy" decoding="async"'}>`;
  const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  const altOf = (d) => `A sample résumé in the ${d.name} design: ${lower(d.blurb)}.`;

  /* ----- Structured data ----- */
  const trail = [['Home', '../', SITE], ['PDF and documents', '../pdf/', SITE + 'pdf/'], [e.title, './', SITE + e.url]];
  const app = {
    '@type': 'SoftwareApplication', '@id': SITE + e.url + '#app', name: plain(e.title) + ' | JustEdit', url: SITE + e.url, description: e.description,
    applicationCategory: 'BusinessApplication', operatingSystem: 'Any', browserRequirements: 'A current version of Chrome, Edge, Safari or Firefox',
    isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, featureList: e.does,
    screenshot: [].concat(M.hero, M.designs).slice(0, 6).map((d) => ({ '@type': 'ImageObject', url: SITE + d.src + '720.webp', width: d.w, height: d.h, caption: altOf(d) })),
  };
  const pageLD = {
    '@type': 'WebPage', '@id': SITE + e.url, url: SITE + e.url, name: plain(e.metaTitle), description: e.description, inLanguage: 'en', dateModified: e.updated,
    isPartOf: { '@type': 'WebSite', name: 'JustEdit', url: SITE }, about: { '@id': SITE + e.url + '#app' },
    speakable: { '@type': 'SpeakableSpecification', cssSelector: ['#pg-title', '.pg-answer'] },
  };
  const howto = {
    '@type': 'HowTo', name: 'How to build a résumé in JustEdit', description: e.summary, tool: { '@type': 'HowToTool', name: 'A current web browser' },
    step: e.steps.map((s, i) => Object.assign({ '@type': 'HowToStep', position: i + 1, name: stepName(s), text: s, url: SITE + e.url + '#pg-step-' + (i + 1) },
      M.steps && M.steps[i] ? { image: SITE + M.steps[i].src } : {})),
  };
  const video = hasFile('assets/media/pages/' + CLIP + '.mp4') ? {
    '@type': 'VideoObject', name: 'Building a résumé in the JustEdit PDF Studio', description: 'Two designs are tried on the sample résumé, a name is typed and appears on the page, and the last step shows the ATS check.',
    thumbnailUrl: SITE + 'assets/photos/pages/clips/' + CLIP + '.webp', contentUrl: SITE + 'assets/media/pages/' + CLIP + '.mp4', uploadDate: e.updated, duration: 'PT14S',
  } : null;

  /* ----- Hero: the headline, the three designs fanned, the buttons ----- */
  const [hl, hm, hr] = M.hero.map((d) => Object.assign({}, d, { alt: altOf(d) }));
  const chip = (cls, k, v) => `<span class="rb-chip ${cls}" aria-hidden="true"><b>${esc(v)}</b>${esc(k)}</span>`;
  const hero = `<section class="le-fullhero hs hs-pdf rb-hero" aria-labelledby="pg-title">
        <div class="le-fullhero-media hs-bg" aria-hidden="true"><span class="hs-grid"></span><span class="hs-glow"></span>${hsScene('riso-day', 'riso-night', 'hs-scene-hero hs-scene-riso', true)}<span class="hs-cut hs-cut-hill"></span></div>
        <div class="le-fullhero-inner hs-inner rb-hero-inner">
          <p class="k-label le-fullhero-eyebrow hs-eyebrow"><i aria-hidden="true"></i>${esc(e.title)}<span>${total} designs</span></p>
          <h1 class="k-display" id="pg-title">${headline(e.headline)}</h1>
          <p class="pg-answer rb-answer">${esc(e.lead)}</p>
          <div class="k-actions rb-cta"><a class="btn btn-primary btn-lg" href="${build()}">${esc(e.launchLabel)}${svg('arrow')}</a><a class="btn btn-lg" href="#rb-designs">See the designs</a></div>
          <div class="rb-fan">
            <a class="rb-sheet rb-sheet-l" href="${build(hl.id)}" aria-label="Start with the ${esc(hl.name)} design">${pic(hl, '(max-width: 600px) 40vw, 300px', '', ' loading="lazy" decoding="async"')}</a>
            <a class="rb-sheet rb-sheet-m" href="${build(hm.id)}" aria-label="Start with the ${esc(hm.name)} design">${pic(hm, '(max-width: 600px) 62vw, 380px', '', ' decoding="async" fetchpriority="high"')}</a>
            <a class="rb-sheet rb-sheet-r" href="${build(hr.id)}" aria-label="Start with the ${esc(hr.name)} design">${pic(hr, '(max-width: 600px) 40vw, 300px', '', ' loading="lazy" decoding="async"')}</a>
            ${chip('rb-chip-a', 'ATS check', String(M.check.score))}
            ${chip('rb-chip-b', 'of the job advert’s words', M.match.score + '%')}
            ${chip('rb-chip-c', 'real text, no watermark', 'PDF')}
          </div>
          <ul class="le-fullhero-meta hs-meta">${['Free', 'No account', 'Works offline. Your bills, IDs, and photos never leave your device.'].map((t) => `<li>${svg('check')}${t}</li>`).join('')}</ul>
        </div>
      </section>`;

  /* ----- Features in plain words ----- */
  const found = M.match.found.slice(0, 6), missing = M.match.missing.slice(0, 3);
  const feats = `<section class="pg-sec rb-feats" aria-labelledby="rb-feats-title">
          ${sectionHead('rb-feats-title', 'What you get', 'What does it do for me?', 'Everything you need to send a résumé, and nothing to pay for.')}
          <ul class="rb-feat-grid" role="list">
            <li class="rb-feat rb-feat-match">
              <span class="rb-feat-art" aria-hidden="true"><span class="rb-kw">${found.map((k) => `<i class="ok">${TICK}${esc(k)}</i>`).join('')}${missing.map((k) => `<i class="no">${CROSS}${esc(k)}</i>`).join('')}</span></span>
              <h3>Match a job advert</h3><p>Paste the advert. You see which of its words your résumé already uses and which are missing.</p>
            </li>
            <li class="rb-feat rb-feat-photo">
              <span class="rb-feat-art" aria-hidden="true">${M.portrait ? `<span class="rb-ph"><img src="../${M.portrait.src}" width="${M.portrait.w}" height="${M.portrait.h}" alt="" loading="lazy" decoding="async"></span>` : ''}<span class="rb-switch"><i></i>Show photo</span></span>
              <h3>Photo optional</h3><p>Add one where it is the custom, leave it out where it is not. The ATS copy always leaves it out.</p>
            </li>
            <li class="rb-feat rb-feat-pdf">
              <span class="rb-feat-art" aria-hidden="true"><span class="rb-file"><b>PDF</b><i></i><i class="m"></i><i></i><i class="s"></i></span><span class="rb-file rb-file-2"><b>TEX</b><i></i><i class="s"></i><i class="m"></i></span></span>
              <h3>Download a PDF</h3><p>Real, selectable text in the design’s fonts. Also a one-column ATS copy, LaTeX, plain text or JSON Resume.</p>
            </li>
            <li class="rb-feat rb-feat-s"><span class="k-icon" aria-hidden="true">${svg('phone')}</span><h3>Works offline</h3><p>Once the page has loaded, keep writing on a train or a plane. It saves as you type.</p></li>
            <li class="rb-feat rb-feat-s"><span class="k-icon k-icon--2" aria-hidden="true">${svg('lock')}</span><h3>Nothing uploaded</h3><p>Your details, photo and the advert you paste stay in this browser on this device.</p></li>
            <li class="rb-feat rb-feat-s"><span class="k-icon k-icon--3" aria-hidden="true">${svg('star')}</span><h3>Free, no watermark</h3><p>No account, no trial and no paid download. Every design, every format, free.</p></li>
          </ul>
        </section>`;

  /* ----- The design gallery ----- */
  const groups = ['Standard', 'Creative', 'With images'];
  const counts = {}; M.designs.forEach((d) => { counts[d.group] = (counts[d.group] || 0) + 1; });
  const tagOf = (d) => [d.group, d.photo ? 'Photo' : '', d.layout !== 'single' ? 'Two columns' : 'One column'].filter(Boolean);
  const gallery = `<section class="pg-sec rb-gallery" id="rb-designs" aria-labelledby="rb-gallery-title" data-rb-gallery>
          <div class="rb-gallery-head">
            ${sectionHead('rb-gallery-title', total + ' designs', 'Which design should I start with?', 'Tap one to open the builder in that design, filled with a sample. You can switch at any time and your words stay.')}
            <div class="rb-filters" role="group" aria-label="Show designs by kind">
              <button type="button" class="rb-f" data-rb-f="all" aria-pressed="true">All</button>${groups.filter((g) => counts[g]).map((g) => `<button type="button" class="rb-f" data-rb-f="${esc(g)}" aria-pressed="false">${esc(g)}</button>`).join('')}
            </div>
          </div>
          <ul class="rb-grid" role="list">
            ${M.designs.map((d) => `<li class="rb-card" data-rb-g="${esc(d.group)}"><a href="${build(d.id)}"><span class="rb-card-pic">${pic(Object.assign({}, d, { alt: '' }), '(max-width: 600px) 44vw, (max-width: 1100px) 30vw, 280px')}</span><span class="rb-card-t"><b>${esc(d.name)}</b><small>${esc(d.blurb)}</small><span class="rb-tags">${tagOf(d).map((t) => `<i>${esc(t)}</i>`).join('')}</span></span><span class="rb-card-go">Use this design${svg('arrow')}</span></a></li>`).join('\n            ')}
          </ul>
          <p class="rb-gallery-more"><span class="sr-only" data-rb-n aria-live="polite"></span><a class="btn btn-lg" href="${build()}">See all ${total} designs in the builder${svg('arrow')}</a></p>
        </section>`;

  /* ----- The builder at work: the clip on the clouds, with three features (the /pdf/ studio section) ----- */
  const clipOk = hasFile('assets/media/pages/' + CLIP + '.mp4');
  const studio = clipOk ? `<section class="hs-studio hs-studio-pdf rb-studio" aria-labelledby="rb-studio-title">
          <div class="hs-studio-head">
            <div>
              <p class="k-label hs-studio-k">In the PDF Studio</p>
              <h2 class="hs-studio-h" id="rb-studio-title">Step by step, <em>or right on the page.</em></h2>
              <p class="hs-studio-p">${esc(e.summary)}</p>
            </div>
            <div class="hs-studio-cta"><a class="btn btn-primary btn-lg" href="${build()}">${esc(e.launchLabel)}${svg('arrow')}</a><a class="btn btn-lg" href="../help/resume-builder/">Read the guide</a></div>
          </div>
          <div class="hs-studio-body">
            ${hsScene('clouds-day', 'clouds-dusk', 'hs-scene-studio')}
            <figure class="hs-media">
              <span class="hs-media-win"><span class="hs-media-bar" aria-hidden="true"><i></i><i></i><i></i></span><video muted loop playsinline preload="none" width="960" height="600" poster="../assets/photos/pages/clips/${CLIP}.webp" data-le-video="../assets/media/pages/${CLIP}" data-le-video-m="../assets/media/pages/${CLIP}-m" aria-label="Screen recording: in the CV and résumé builder two designs are tried on the sample résumé, a name is typed and appears on the page, and the last step shows the ATS check."></video></span>
              <figcaption>The résumé builder at work, recorded in this browser. Sample details, no sound.</figcaption>
            </figure>
            <ul class="hs-feats" role="list">
              <li class="hs-feat"><span class="hs-feat-ic" aria-hidden="true">${svg('grid')}</span><span class="hs-feat-t"><b>Eight short steps</b><span>Design, about you, summary, experience, education, skills, more, then check.</span></span></li>
              <li class="hs-feat"><span class="hs-feat-ic" aria-hidden="true">${svg('text')}</span><span class="hs-feat-t"><b>Edit on the page</b><span>Click your name, a job or a skill and type there. Bold, italic and bullets.</span></span></li>
              <li class="hs-feat"><span class="hs-feat-ic" aria-hidden="true">${svg('resize')}</span><span class="hs-feat-t"><b>Fits one page</b><span>A4 or US Letter, your own accent colour, and fit to one page when it runs over.</span></span></li>
            </ul>
          </div>
          <span class="hs-quilt" aria-hidden="true"></span>
        </section>` : '';

  /* ----- The ATS check and the job match, as the builder reports them for the sample ----- */
  const A = M.ats, two = M.hero.concat(M.designs).find((d) => d.id === A.id);
  const ring = Math.max(0, Math.min(100, M.check.score));
  const ats = `<section class="pg-sec rb-ats" aria-labelledby="rb-ats-title">
          ${sectionHead('rb-ats-title', 'Built for tracking systems', 'Will a tracking system read it?', 'Many employers run CVs through software before a person reads them. Here is what the builder does about that, and what no tool can promise.')}
          <div class="rb-ats-grid">
            <figure class="rb-twin">
              <span class="rb-twin-pic">${pic(Object.assign({}, two, { alt: `The ${two.name} design: two columns with a dark side column and a photo.` }), '(max-width: 600px) 42vw, 240px')}<small>${esc(two.name)}, two columns</small></span>
              <span class="rb-twin-arrow" aria-hidden="true">${svg('arrow')}</span>
              <span class="rb-twin-pic">${pic(Object.assign({}, A, { alt: `The ATS copy of the ${A.name} design: the same words in one column, no photo, standard headings.` }), '(max-width: 600px) 42vw, 240px')}<small>Its ATS copy, one column</small></span>
              <figcaption>Every two-column design can also save a one-column copy for online application forms.</figcaption>
            </figure>
            <div class="rb-ats-cards">
              <div class="rb-check">
                <div class="rb-check-top"><span class="rb-ring" style="--v:${ring}" aria-hidden="true"><b>${ring}</b></span><p><b>The check, on the sample</b>It looks for missing contact details, dates and bullets, headings tracking systems do not know, and length.</p></div>
                <ul role="list">${M.check.items.map((x) => `<li class="is-${esc(x.level)}">${x.level === 'ok' ? TICK : CROSS}<span>${esc(x.text)}</span></li>`).join('')}</ul>
              </div>
              <div class="rb-match">
                <p class="rb-match-h"><b>${M.match.score}%</b> of the advert’s ${M.match.total} strongest words are in the sample résumé</p>
                <p class="rb-kw">${M.match.found.slice(0, 10).map((k) => `<i class="ok">${TICK}${esc(k)}</i>`).join('')}${M.match.missing.map((k) => `<i class="no">${CROSS}${esc(k)}</i>`).join('')}</p>
                <details><summary>Read the sample advert</summary><p>${esc(M.match.advert)}</p></details>
              </div>
              <p class="rb-honest"><b>Honestly:</b> tracking systems differ and their rules are not public, so no tool can promise a score. We read every design’s PDF back in our tests to check the name, email, headings and jobs come out in order. For online forms, use a one-column design or the ATS copy.</p>
            </div>
          </div>
        </section>`;

  /* ----- Steps with the builder's own pictures ----- */
  const steps = `<section class="pg-sec pg-flow rb-steps" aria-labelledby="pg-flow-title">
          ${sectionHead('pg-flow-title', 'How it works', 'How do I make my résumé?', 'About ten minutes, start to finish.')}
          <ol class="rb-step-list">
            ${e.steps.map((s, i) => { const p = M.steps && M.steps[i]; return `<li class="rb-step" id="pg-step-${i + 1}">${p ? `<span class="rb-step-pic"><img src="../${p.src}" width="${p.w}" height="${p.h}" alt="${esc(STEP_ALT[i] || '')}" loading="lazy" decoding="async"></span>` : ''}<span class="rb-step-n" aria-hidden="true">${i + 1}</span><p>${esc(s)}</p></li>`; }).join('\n            ')}
          </ol>
        </section>`;

  /* ----- Related: a cover letter, PDF tools, the photo maker and the one-page maker ----- */
  const rel = site.items(e.relatedCards || e.related).filter((r) => site.visible(r));
  const letter = e.coverLetter ? `<li class="pg-pc"><a class="k-card pg-pcard" href="../${e.coverLetter.href}"><span class="pg-pc-pic rb-letter-pic" aria-hidden="true"><span class="rb-letter"><b>Dear Ms Reyes,</b><i></i><i class="m"></i><i></i><i class="s"></i><i></i><i class="m"></i><em>Yours sincerely</em></span></span><span class="k-icon pg-pc-ic" aria-hidden="true">${svg('send')}</span><span class="pg-pc-t"><b>${esc(e.coverLetter.title)}</b><small>${esc(e.coverLetter.line)}</small></span>${ARROW}</a></li>` : '';
  const related = `<section class="pg-sec pg-rel rb-rel" aria-labelledby="pg-rel-title">
          ${sectionHead('pg-rel-title', 'Related', 'What goes well with it?', 'A letter to send with it, and the PDF tools to finish the job.')}
          <ul class="pg-pgrid pg-pgrid--sm rb-rel-grid">
            ${letter}
            ${rel.map((r, i) => pcard(site, r, '../', i + 1)).join('\n            ')}
          </ul>
          <p class="pg-also">Part of <a href="../pdf/">PDF and documents</a>, <a href="../office/">Office work</a> and <a href="../teachers/">Teachers</a>.</p>
        </section>`;

  const close = `<section class="pg-sec pg-endwrap" aria-labelledby="pg-end-title">
          <div class="k-cta pg-end">
            <div class="pg-end-copy">
              <h2 class="k-title" id="pg-end-title">Your next résumé, <em>on this device.</em></h2>
              <p>${total} designs, a check for tracking systems and a PDF to send. Free, no account. Works offline. Your bills, IDs, and photos never leave your device.</p>
            </div>
            <div class="k-actions"><a class="btn btn-gold btn-lg k-btn-on-deep" href="${build()}">${esc(e.launchLabel)}${svg('arrow')}</a></div>
          </div>
        </section>`;

  /* ----- Assemble ----- */
  const graph = [pageLD, app, howto, crumbsLD(trail), faqLD(e)].concat(video ? [video] : []);
  const lcp = `<link rel="preload" as="image" href="../${hm.src}360.webp" imagesrcset="../${hm.src}360.webp 360w, ../${hm.src}720.webp 720w" imagesizes="(max-width: 600px) 62vw, 380px" fetchpriority="high">`;
  let top = head(site, e, graph)
    .replace('<link rel="stylesheet" href="../assets/css/pages.css">', '<link rel="stylesheet" href="../assets/css/pages.css">\n<link rel="stylesheet" href="../assets/css/le-page-nav.css">\n<link rel="stylesheet" href="../assets/css/hub-hero.css">\n<link rel="stylesheet" href="../assets/css/resume-page.css">\n' + lcp)
    .replace('<body class="le-built pg-body pg-kit">', '<body class="le-built pg-body pg-kit hs-page rb-page" data-le-section="pdf">')
    .replace(/      <div class="pg">\n$/, `      ${hero}\n      <div class="pg">\n`);
  let end = tail(site, e, null)
    .replace('<script src="../assets/js/le-footer.js" defer></script>', '<script src="../assets/js/le-footer.js" defer></script>\n<script src="../assets/js/le-page-nav.js" defer></script>\n' + GALLERY_JS);
  return top + `        ${feats}
        ${gallery}
        ${studio}
        ${ats}
        ${steps}
        ${privacyHTML(site, e, '')}
        ${faqHTML(e)}
        ${related}
        ${close}` + end;
};

const STEP_ALT = [
  'Step 1 of 8 in the builder, Design: the design filters and previews on the left, the sample résumé on the right.',
  'Step 2 of 8, About you: the name typed in the Full name box appears at the top of the résumé on the right.',
  'Step 8 of 8, Check and download: a score ring reading 100 and Ready to send, with the checks listed below.',
];
