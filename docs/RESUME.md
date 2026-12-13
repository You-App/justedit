# CV and résumé (PDF Studio → Tools → CV and résumé)

Owner request (22 Nov 2026): 30 résumé and CV designs, standard and highly creative, optimised for applicant tracking
systems (ATS), with PDF and LaTeX export, a step-by-step form, a WYSIWYG editor and photos; its own page, opening in the
PDF Studio's CV section.

Everything runs on the device. Nothing is uploaded; drafts live in `localStorage` key `le-resume-v1` (Erase everything
clears it with the rest of local storage).

## Files

| File | What |
|---|---|
| `assets/js/le-resume-core.js` | `LE.resume`: the document (plain data), section types and their standard headings, the sample, `sanitize`, rich-text markup (`parse`, `plain`), dates, the ATS `check` and `score`, job-advert `keywords`, plain `text`, JSON Resume import/export, the store. No DOM. |
| `assets/js/le-resume-render.js` | `LE.resumeRender`: 39 designs (data), the layout engine (fontkit measuring, the same bytes pdf-lib embeds), `toSVG` (preview, with click targets), `toPDF`, `pdf`, `layout`, `atsTwin`. |
| `assets/js/le-resume-latex.js` | `LE.resumeLatex`: `build(doc, design)` → `.tex`; `file()` → a `.tex`, or a zip with the photo. Loaded when that download is asked for. |
| `assets/js/le-resume-studio.js` | The panel and the workbench: Step by step, On the page, rich-text editor, photo, ATS check, job match, read-back, downloads. `PS.resume` for tests. |
| `assets/css/pdf-resume.css` | Workbench styles (tokens only, prefix `rsm-`). |
| `assets/data/resume/previews/<id>.webp` | Gallery pictures, 480 px wide, drawn by `node scripts/build-resume-previews.js` (re-run after a design changes). Not precached. |
| `scripts/build-resume-page.js`, `assets/css/resume-page.css` | The `/resume-builder/` page (see below). |
| `scripts/test-resume.html` | Harness: every design side by side (`?mode=show`, then `show(['id','id'], ats)` in the console). |
| `tests/resume.test.js` | Data, every design read back from its own PDF, contrast, LaTeX, both editing modes, phone. |
| `tests/resume-designs.test.js` | The sample on one page in every design, a very long name and headline on A4 and Letter, the pictures and their contrast. |
| `tests/resume-preview.test.js` | The preview always ends: see "The preview always ends". |

Loading: `resume-core` → `resume-render` → `resume` in `assets/js/le-pdf-studio-lazy.js`. Nothing is added to the first
load. Entry points: the start screen row "CV and résumé", Tools → CV and résumé, and the deep link
`/pdf-studio/?panel=resume` (`&design=<id>` opens a new résumé in that design, `&mode=steps|page`, `&step=<0-7>`,
`&new=1` opens a new one at once).

## The document

```jsonc
{ "kind": "resume", "design": "meridian-cv", "accent": "", "paper": "A4|Letter", "scale": 1, "spacing": "compact|normal|airy",
  "fit": "auto|one|off", "dateStyle": "short|long|num|year",
  "photo": { "src": "data:image/jpeg;base64,…", "shape": "circle|rounded|square", "show": true },
  "basics": { "name", "title", "email", "phone", "location", "links": [{ "label", "url" }] },
  "summaryTitle": "Summary", "summary": "rich text",
  "sections": [{ "id", "type": "experience|education|skills|projects|certifications|awards|languages|publications|volunteer|interests|references|custom",
                 "title", "hidden", "side": "|main|side", "items": [{ "id", "role", "org", "location", "start", "end", "current", "text", … }] }],
  "job": "the pasted job advert (for the match only)" }
```

**Rich text** is a tiny markup, never HTML: one block per line, `- ` starts a bullet, `**bold**`, `*italic*`, `\*` for a
literal asterisk. The editor is a `contenteditable` area whose DOM is converted to this markup on every input
(`PS.resume.toMarkup`); pasted content arrives as plain text, so no styles, links or scripts come in. Strings are capped
and control and bidi characters removed in `sanitize`; photos must be PNG or JPEG data URLs under 400 KB (the studio
makes a 640 px JPEG copy).

## Designs

39: 8 **With images**, 12 **Standard** (Meridian, Ivy, Executive, Clarity, Compact, Scholar, Engineer, Plain, Heritage, Swiss, Corporate,
Civic), 19 **Creative** (Atelier, Horizon, Canvas, Monogram, Bold, Timeline, Editorial, Slate, Mint, Noir, Aurora,
Studio, Paper, Terra, Grid, Cards, Blueprint, Sunrise, Lumen) and the With images group (Marble, Dusk, Gallery, Monstera,
Spectrum, Linen, Skyline, Velvet). Each is data: fonts per role (name, head, body, bold,
italic, label), colours, `layout` (single, side-left, side-right), `header` (left, center, split, band, bigname,
monogram, block, strip), `heading` (rule, line, bar, underline, plain, center, pill, side, block, dot, number), `entry`
(classic, org, stacked, dates, timeline, card) and `skills` (inline, tags, bars, dots, columns). The person's accent
colour replaces the design's; band and side-column colours are adjusted so all text stays at 4.5:1 or more (tested for
every design with the design's own colour and a pale yellow).

### With images

The eight designs in **With images** put a picture from the site's own library (`assets/photos/stock/`, listed in
`assets/data/stock-local.json`; made for JustEdit, no outside licence) behind a zone: the whole page (Marble, Linen:
textures), the side column (Gallery, Monstera, Velvet) or the header band (Dusk, Spectrum, Skyline). Since 14 December
2026 seven Creative designs draw one too and stay in their group: Paper (laid paper, page), Slate (slate stone), Mint
(sage gradient) and Canvas (washi paper) in the side column, Horizon (teal waves), Terra (terracotta grain) and Cards
(pastel orbs) in the header band. `tests/resume-designs.test.js` checks that every picture is a file of the library.

`prepareMedia` cover-crops the picture to the zone at about 2 px a point and adds a layer of the zone's own colour (the
paper for a page; the band colour for a band or side column, **light or dark**: Gallery, Monstera, Mint, Canvas, Terra
and Cards are light zones with dark text) until the worst 0.5% of the pixels where text can be give every text colour on
it 4.5:1. A part with no text stays almost clear: the top of the side column behind the portrait, and the right third of
the header band (text there keeps to the left 62%). The layout runs twice when a design has a picture: the first pass
finds each zone's size, the second draws with the prepared JPEG. Under the picture a rectangle of the worst-case colour is
drawn, so the contrast test measures against it. Pictures load on demand and are not precached; offline, late or
missing, the zone is the plain colour (and the page is drawn again when a late one arrives). The ATS copy and the LaTeX
source leave the pictures out.

### What every design shares (the December 2026 pass)

- **The sample fits one A4 page in every design** (tested). Sizes were tuned for that, so a change to a size, a line
  height or a gap must be checked with `tests/resume-designs.test.js`.
- **Names**: larger (26 to 44 pt). `nameFit` makes a long name smaller until it takes two lines or fewer (to half the
  size at most) and no word is cut (to 0.3 at most); a double-barrelled name may break after its hyphen.
- **Headlines** wrap to their width (`titleDraw`); a band or name block grows with them and with the contact lines.
  `titleCaps` sets the headline in small spaced capitals (Marble, Atelier); tracking stays at 0.05 em.
- **Contact row**: a fine upright hairline between items in place of spaces (decoration; the items are separate words
  with a clear gap). An item wider than its box is set smaller, never off the page.
- **Photo**: a fine ring a little outside the picture, in the design's accent.
- **Ornaments** (`orn`, decoration only, left out of the ATS copy): `topbar` (a 7 pt bar of the accent along the top:
  Meridian, Engineer, Swiss, Corporate), `frame` (a fine double frame 19 pt in: Heritage, Paper, Marble, Linen),
  `flourish` (a small diamond between two hairlines under the headline of centred headers: Ivy, Heritage, Paper,
  Marble, Linen). A `rule` heading starts with a short stroke of the accent.
- Contact sheets of every design (sample, Letter, a very long name and headline, no photo, ATS copy) were looked at
  before and after; nothing overlaps and nothing leaves the page (tested for the long name on A4 and Letter).

## The preview always ends

Owner, 14 December 2026: "Resume builder is staying stuck with loading the preview" (the live site, a grey shimmer for
ever). The cause was outside the CV maker: `assets/vendor/woff2-decompress.js`, the font decoder every design's fonts go
through, had been fixed on 9 December (it built functions from text, which the site's Content-Security-Policy refuses),
but vendor files keep their names, are cached for a month and were not in the deploy's invalidation list, so CloudFront
went on serving its old Brotli copy (the gzip copy was new, which is why a plain `curl` looked fine). Under the policy the
old decoder's start throws, its promise never settles, `LE.fonts.bytes` never settles, the layout never settles. The local
server sends no policy, so every test passed.

What is in place now:

- The decoder has a new name, `assets/vendor/woff2-decode.js`: no edge, browser or offline cache holds a stale copy of
  it. **A vendor file that changes gets a new name**; `scripts/deploy.sh` also invalidates `/assets/vendor/*` now.
- `LEFontSfnt.decode` gives the decoder 10 s to start; after that every call fails at once, so callers fall back.
- `layout(doc, { wait })`: the design's fonts get `wait` ms (30 s for a download, 5 s for the preview), a picture behind
  the text a third of that. What is later is left out (a standard font, the zone's plain colour) and `res.fontsLate` /
  `res.mediaLate` resolve when it is in; the preview then draws once more. The bar under the page says which it is
  ("still loading" or "did not load").
- The preview has a watchdog (`PS.resume.wait.dog`, 20 s) and catches every failure: the wait is replaced by "The preview
  could not be drawn", the reason, and **Try again**. A portrait that neither loads nor fails gives up after 8 s, a picture behind the text after 20 s (and is asked for again half a minute later).
- `tests/resume-preview.test.js`: a decoder that never answers (Chromium and WebKit), fonts and pictures that never
  arrive or come late, a layout that rejects, throws or never settles, storage that says no, every design from the
  gallery, quick changes of design, each step; and the decoder's name and the invalidation list.
  `tests/csp.test.js` runs the decoder under the production policy.

## The preview always ends

Owner, 14 December 2026: "Resume builder is staying stuck with loading the preview" (the live site, a grey shimmer for
ever). The cause was outside the CV maker: `assets/vendor/woff2-decompress.js`, the font decoder every design's fonts go
through, had been fixed on 9 December (it built functions from text, which the site's Content-Security-Policy refuses),
but vendor files keep their names, are cached for a month and were not in the deploy's invalidation list, so CloudFront
went on serving its old Brotli copy (the gzip copy was new, which is why a plain `curl` looked fine). Under the policy the
old decoder's start throws, its promise never settles, `LE.fonts.bytes` never settles, the layout never settles. The local
server sends no policy, so every test passed.

What is in place now:

- The decoder has a new name, `assets/vendor/woff2-decode.js`: no edge, browser or offline cache holds a stale copy of
  it. **A vendor file that changes gets a new name**; `scripts/deploy.sh` also invalidates `/assets/vendor/*` now.
- `LEFontSfnt.decode` gives the decoder 10 s to start; after that every call fails at once, so callers fall back.
- `layout(doc, { wait })`: the design's fonts get `wait` ms (30 s for a download, 5 s for the preview), a picture behind
  the text a third of that. What is later is left out (a standard font, the zone's plain colour) and `res.fontsLate` /
  `res.mediaLate` resolve when it is in; the preview then draws once more. The bar under the page says which it is
  ("still loading" or "did not load").
- The preview has a watchdog (`PS.resume.wait.dog`, 20 s) and catches every failure: the wait is replaced by "The preview
  could not be drawn", the reason, and **Try again**. A portrait that neither loads nor fails gives up after 8 s, a picture behind the text after 20 s (and is asked for again half a minute later).
- `tests/resume-preview.test.js`: a decoder that never answers (Chromium and WebKit), fonts and pictures that never
  arrive or come late, a layout that rejects, throws or never settles, storage that says no, every design from the
  gallery, quick changes of design, each step; and the decoder's name and the invalidation list.
  `tests/csp.test.js` runs the decoder under the production policy.

## Opening in the PDF Studio

"Edit in the PDF Studio" (résumé: Check and download, and On the page; Documents: the footer and the guided finish
screen) builds the PDF and opens it in the studio as an ordinary document (`PS.addFiles`) to sign, stamp, merge or
annotate. The size and format tool pages (`le-size-tools.js`) have "Make a PDF": the finished pictures go through
`LE.handoff`'s record (IndexedDB `justedit`/`kv`/`handoff`, `meta.files`) to `pdf-studio/?from=convert`, one page
each. Tested in `tests/resume.test.js` and `tests/size-tools.test.js`.

## What "built for tracking systems" means here, and how it is checked

- Every word is real text in embedded fonts with a ToUnicode map (pdf-lib subsets), so it can be selected, copied and
  parsed. Nothing is a picture; skill bars, dots, icons and the timeline are decoration next to words that say the same.
- Text is written in reading order: header, summary, the side column (two-column designs), then the main column. A
  parser that follows the content stream reads it as a person does.
- Headings are standard words (Experience, Education, Skills…); renaming one to something a tracking system may not know
  shows a warning with the standard names. Letter-spacing on headings is kept at 0.05 em or less: wider tracking makes
  PDF readers return "S U M M A R Y" (found in testing and fixed).
- Email, phone and links are clickable link annotations.
- Two-column designs have an **ATS copy**: the same fonts and colour in one column, no photo (`opts.ats`, `atsTwin`).
- **Tested:** `tests/resume.test.js` builds the PDF of every design, designed and ATS copy (62 files), reads the text back
  with pdf.js, and checks the name, the email (and its link), every heading and the job order.
- **Not tested:** real commercial tracking systems. Their parsers are not public; the check says it cannot promise how any
  one system scores a résumé.

The ATS check (`LE.resume.check`) looks for: name, email (and its form), phone, location, headline, summary, experience,
education and skills sections, non-standard headings, job title/company/dates per job, bullets (none, too long, or
"Responsible for…"), length (150 to 1100 words), emoji, and explains photos by region. The score is 100 minus 15 per
"fix" and 5 per "consider".

**Job-advert match** (`LE.resume.keywords`): the 24 strongest words and two-word phrases of the pasted advert (stop
words and generic advert words removed), each looked for in the résumé text; missing ones can be added to Skills with
one tap. On the device only.

**Read-back:** Check and download → "See what a tracking system reads" builds the PDF (the ATS copy for two-column
designs) and shows the text pdf.js extracts from it.

## LaTeX

`LE.resumeLatex.build(doc, design)`: `article` class, `geometry` margins from the design, the nearest TeX Live font
(lato, sourcesanspro, sourceserifpro, opensans, roboto, plex-sans, montserrat, raleway, ebgaramond; serif designs
libertine; others TeX Gyre Heros), `xcolor` accent, `titlesec` headings in the design's style, `enumitem` bullets,
`hyperref` links, `paracol` for two columns with an `eso-pic` side band, `tikz` for a round photo, and
`\pdfgentounicode=1` (inside `\ifdefined`, so XeLaTeX does not stop on it). Text outside Latin (emoji, Indic scripts) is
dropped, because pdfLaTeX cannot set it without extra set-up; the file's comment says so.

**Not verified:** no TeX installation was available, so the generated files have not been compiled here. The tests check
escaping, balanced braces and the structure for every design. Compile one per layout (single, side-left, side-right,
with a photo) on Overleaf before relying on it.

## Editing

- **Step by step** (8 steps): Design (gallery with filters, accent colour, paper, length), About you (name, headline,
  contact, links, photo with shape and show/hide), Summary, Experience, Education, Skills, More sections (add any type,
  rename, hide, reorder, per-section column in two-column designs), Check and download. Big fields, one topic per screen,
  progress dots, Back / Next and Skip to download. A click on the live page jumps to the step and field.
- **On the page:** click any part of the page (name, headline, contact, summary, a heading, a job, a skill group) and a
  small editor opens right there; the page redraws as you type and the editor stays open. Escape closes it.
- Undo and redo (buttons, Ctrl+Z, Ctrl+Shift+Z), 60 steps. Autosave 1.5 s after the last change.
- A new résumé starts as a marked sample (SAMPLE watermark, banner, "Clear the sample") so each design is seen filled in;
  typing your own name or details removes the mark.
- Downloads: PDF, ATS copy (PDF), LaTeX (.tex or .zip with the photo), plain text, JSON Resume. Import: JSON Resume or a
  JustEdit résumé (.json).

## Later

- Several pages per section on two-column designs flow the side column independently; a side column longer than the
  main column is allowed but not balanced.
- Right-to-left scripts and CJK in the résumé (the fonts fall back to Noto Sans; LaTeX drops them).
- A cover letter in the same designs.

## The /resume-builder/ page

Generated by `node scripts/build-pages.js` like every page: the site.json entry has `"page": "resume"`, so
`scripts/build-resume-page.js` lays it out (styles `assets/css/resume-page.css`, prefix `rb-`, over `le-page-nav.css` and
`hub-hero.css` for the /pdf/ scene, studio section and closing blossoms). Sections: hero with three designs fanned (each
opens the builder in that design), features, a gallery of 12 designs with filters (`/pdf-studio/?panel=resume&design=<id>`),
the builder at work (clip), the ATS copy beside its two-column design with the check and job-advert match as the tool reports
them for the sample, steps with the builder's help pictures, privacy, questions, related tools (a cover letter is the
Documents maker's letter, `?panel=documents&kind=letter`).

Every picture comes from the product. After the designs change, regenerate and rebuild:

```
node scripts/gen-media/resume-page-media.js     # CV pictures (360 and 720 px), the ATS copy, step pictures, the portrait,
                                                #   og/resume-builder.jpg and media.json (check and match of the sample)
node scripts/build-pages.js
```

Which designs appear is the `HERO` and `PICKS` list at the top of that script; an id that no longer exists is skipped, and
the page shows only what `media.json` lists. The sample photo is a crop of `assets/photos/stock/portrait-business/portrait-business-008.webp`.
The clip (`assets/media/pages/clip-resume*`, poster `assets/photos/pages/clips/clip-resume*.webp`) is
`scripts/gen-media/clips/resume.js`: `LE_BASE=http://127.0.0.1:<port> node scripts/gen-media/record-page-clips.js resume`
with `node scripts/serve.js <port>` running (ffmpeg on the PATH). The step pictures follow the help guide's
(`node scripts/help/capture.js pdf-studio`), so recapture those first if the builder's screens change.
