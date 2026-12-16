# Mini apps

Small, single-purpose makers for printable pages: a calendar, a worksheet, a question paper, a timetable. Each has its
own page (`/calendar-maker/`, `/worksheet-maker/`, ...) with ready-made starting points on the left, the pages in the
middle and the settings on the right. Everything is made on the device.

The pages are real HTML sized in millimetres, not a drawing on a canvas. That is deliberate: the browser sets every
script and language correctly (Hindi, Tamil, Arabic, Chinese), text stays sharp in print, and a long question paper is
split into pages by measuring the real layout.

| Path | What |
|---|---|
| `assets/js/le-mini.js` | `LE.mini`: the catalogue (`APPS`), the registry, `clean`, `render`, paper sizes, `flow` (pagination), helpers. Shared: an app file never edits it. |
| `assets/css/mini-pages.css` | The `.mp-page` sheet and its variables. Shared. |
| `assets/js/mini/<id>.js`, `assets/css/mini/<id>.css` | One app each. The file calls `LE.mini.define({...})`. |
| `assets/js/le-mini-studio.js`, `assets/css/mini-studio.css` | The studio: library, live pages, settings drawn from the app's `controls`, print and downloads. |
| `scripts/build-mini.js` | Writes `/<slug>/index.html` for every entry in `LE.mini.APPS`. |
| `scripts/mini-preview.js`, `scripts/mini/preview.html` | Development tool: pages to PNG files, and the contract checks. |
| `tests/mini.test.js` | The contract checks for every app, and the studio. |

The apps: `calendar`, `worksheet`, `questionpaper`, `timetable`, `flashcards`, `puzzle`, `bingo`, `planner`, `reportcard`
(`LE.mini.APPS` has each one's page, name and one-line description).

## The spec

What a person has made is one plain-JSON object, the **spec**. `LE.mini.clean(def, spec)` keeps only the keys in the app's
`defaults`, each to the type of its default: numbers stay numbers (held to their control's `min` and `max`), `#RRGGBB`
defaults stay colours, strings are capped at 6000 characters, lists at 400 entries. Objects and lists nest; a list's
entries take the shape of the first entry in `defaults` (or `def.shapes['<key>']`, which also lets a list start empty;
for a list inside list entries the path is `'<key>[].<inner>'`). After that the app's own `clean(spec)` runs, for
anything that depends on two keys.

Shared key names (use them where they apply, so every app behaves the same):

- `paper`: `'a4' | 'letter' | 'a5' | 'a3' | 'legal'` (offer the ones that make sense through a `select` control; `a4` and
  `letter` always). Required.
- `orientation`: `'portrait' | 'landscape'`, when the app offers both.
- `accent`: `#RRGGBB`. The core sets `--mp-accent` on every page from it.
- `font`: a family name from the font library, when the app offers a choice.
- `seed`: a number 1 to 999999 for anything random. The same spec must always give the same pages: never call
  `Math.random()` or read the clock in `render` (a date the page needs is a spec key, filled in by a template or the person).
- `title`: the heading a person types (school name, calendar title).

## An app file

Vanilla ES2018 in one IIFE. No dependencies, no network, no `eval`, no `innerHTML` with anything from the spec (build
with `env.el(tag, cls, text)`, which sets `textContent`). Our own code and art only.

```js
(function () {
  'use strict';
  var M = window.LE && window.LE.mini;
  if (!M) return;
  M.define({
    id: 'timetable',                         // one of LE.mini.APPS
    css: 'assets/css/mini/timetable.css',    // loaded before the first render
    defaults: { paper: 'a4', orientation: 'landscape', accent: '#3D4DB7', title: 'Class 7B timetable', days: [...], ... },
    shapes: { periods: { name: '', start: '', end: '' } },          // optional: the shape of list entries
    maxPages: 40,                            // optional (default 60)
    fonts: function (spec) { return [['Inter', 400], ['Inter', 700]]; },   // faces to load before measuring
    templates: [{ id: 'primary-week', name: 'Primary school week', group: 'School', note: 'Six periods and a lunch break', spec: { ...keys over defaults } }, ...],
    controls: function (spec) { return [ ... ]; },                  // or a plain array
    clean: function (spec) { return spec; },                        // optional
    title: function (spec) { return spec.title || 'Timetable'; },   // the download's file name, without extension
    render: function (spec, env) { return [page, page, ...]; }      // or a Promise of them
  });
})();
```

### render(spec, env)

Returns the pages in order. Each is made with `env.page()`.

| | |
|---|---|
| `env.paper` | `{ id, name, w, h, landscape }`, millimetres, already turned for `orientation`. |
| `env.page({ cls, pad, bg, label })` | A new `.mp-page.mp-<id>` element of the paper's size. It is a flex column. `pad` is the margin in mm (a number, or `[top, right, bottom, left]`; default 12). `bg` is a `#RRGGBB` paper colour. |
| `env.body(page, cls)` | Adds and returns a `.mp-body`: the flex child that takes the room left on the page and clips. Add the page's header before it and its footer after it. |
| `env.flow({ blocks, make, max })` | Pagination. `blocks` are elements that must not be split (one question, one row group, one heading). `make(n)` builds page `n` (from 0) and returns `{ page, body }`. Each block goes into the current body; when the body overflows, the block moves to a new page. `data-keep-next` on a block keeps it with the one after (headings); `data-break="before"` starts a new page. Returns the pages. Fill in "Page 2 of 5" afterwards, when the count is known. Two columns: let `make` hand out the left column of a new page, then the right column of that same page. |
| `env.mount(node)` | Puts a page (or any element) into the hidden measuring area, so `getBoundingClientRect`, `scrollHeight` and `env.fit` work on it. Pages are taken out again by the core. |
| `env.fit(node, maxPt, minPt)` | Shrinks a mounted node's font until its text fits its own box. For titles and names of unknown length. |
| `env.el(tag, cls, text)`, `env.svg(tag, attrs, kids)` | Element builders. |
| `env.image(key)` | The URL for an `image` control's value, or `null` (draw nothing, or a soft placeholder block). |
| `env.rng(salt)` | A seeded random function (0 to 1) from `spec.seed` and the salt. |
| `env.fast` | True while a slider is dragged: skip the slowest work, keep the same layout. |
| `env.thumb` | True for a library thumbnail: only the first page is used, so stop after it. |
| `env.M` | `LE.mini`. |

Rules for pages:

- **Nothing changes size after `flow`.** A header or footer filled in after pagination (page numbers) must already have
  its final height when `flow` measures: use `.mp-foot` (a fixed 7mm line) or give your own a fixed height.
- **Units.** Lengths in `mm` and `pt` only. Lines at least `0.2mm`. Body text 9pt or more (7pt for small print such as
  footers). Leave a margin of at least 8mm: home printers cannot print to the edge.
- **Everything stays on its page**, for any text a person can type: empty, one word, a 200-character title, several
  lines, accents, other scripts. Wrap, shrink (`env.fit`), clamp or start a new page. Never let text run off.
- **Colours** are the page's own, not the app theme's: use `--mp-ink`, `--mp-muted`, `--mp-line`, `--mp-soft`,
  `--mp-accent`, `--mp-paper`, or colours worked out in `render` with `M.mix / lighten / darken / readable`. Most paper is
  white and most text is dark: people print these. Give an ink-saving look where a design has heavy colour.
- **CSS** is scoped under `.mp-<id>` with a short class prefix. Lay out with flex, grid and tables. So that a page also
  draws correctly into a downloaded picture, do not use: CSS filters, blend modes, masks, `backdrop-filter`, CSS columns,
  `position: fixed` or `sticky`, viewport units, animations. Inside an inline `<svg>` set colours as attributes
  (`fill="#1D4ED8"`), not CSS variables or classes. A `<canvas>` is fine for drawings.
- **Fonts.** Name families from the font library and list their faces in `fonts(spec)`. Keep a generic fallback last in
  every `font-family`, so other scripts fall back to the device's own fonts.
- **Speed.** Defaults in under 2.5 s, a thumbnail in under 1.2 s.

### controls

Each control: `{ id, type, label, group?, help?, when?(spec) → boolean, ...type fields }`. `id` is the spec key. `label`
is short, sentence case, plain words ("Week starts on", "Lines per answer"), British spelling ("Colour"), no em dashes.
`group` is a section heading; use these where they fit, in this order: `Content`, `Layout`, `Look`, `Paper`. `help` is
one plain line. Show what a person would really use; hide rarely needed controls with `when`.

| type | Value | Fields |
|---|---|---|
| `text` | string | `rows` (1, or 2 to 8 for a multi-line box), `max` (characters), `placeholder` |
| `number` | number | `min`, `max`, `step` (a number box with minus and plus buttons) |
| `range` | number | `min`, `max`, `step`, `unit` (a slider) |
| `select` | string | `options: [[value, label], ...]` (2 to 4 show as a segmented row, more as a menu) |
| `toggle` | boolean | |
| `color` | `#RRGGBB` | `options: ['#RRGGBB', ...]` optional suggested swatches |
| `font` | family name | `options: ['Inter', 'Fraunces', ...]` |
| `image` | key string, `''` for none | `samples: ['nature-01', ...]` names from `assets/photos/collage/` (arch, books, garden, nature, paper, people, screen, sky, soft, still, street, travel; each `-01` to `-04`). The value is `'sample:<name>'` or a key for a photo the person chose. |
| `date` | `'YYYY-MM-DD'` or `''` | |
| `seed` | number | Draws a button with the control's label ("New numbers", "Shuffle the words"). |
| `lines` | list of strings | One entry per line of a text box. `max` (entries), `rows`, `placeholder` |
| `rows` | list of objects | `fields: [controls]` (any type but `custom`; one more `rows` level may nest), `addLabel` ("Add a question"), `itemLabel(item, index) → string` (the folded row's title), `blank` (the object a new row starts as), `max`. A field's `when(item, spec)` hides it. |
| `action` | none | A button. `run(spec) → patch` returns the keys to change ("Fill with sample words", "Sort by date"). |
| `custom` | anything JSON | `mount(host, api)`: build your own control in `host`. `api.spec()`, `api.set(patch, final)` (`final` false while dragging). May return `{ update(spec), destroy() }`. Every button has a text label. |

### templates

At least 8, better 10 to 16: finished starting points a teacher, parent or shopkeeper would pick as they are, each a
genuinely different page (not one layout in ten colours), with realistic sample content (invented people and schools).
`group` sorts them into shelves. The first is the app at its best. Names are two to four plain words.

## Helpers (`LE.mini`, `env.M`)

`el`, `svg`, `clamp`, `num`, `clone`, `hash`, `rng(seed)`, `shuffle(list, rnd)`, `pick(list, rnd)`, `str`, `hex`, `rgb`,
`toHex`, `mix(a, b, t)`, `lighten`, `darken`, `lum`, `contrast(a, b)`, `readable(bg)`, `date('YYYY-MM-DD') → Date | null`,
`iso(Date)`, `monthNames(locale, 'long' | 'short')`, `dayNames(locale, 'long' | 'short' | 'narrow', weekStart)`,
`paper(spec)`, `PAPERS`, `font(family, weight, italic) → Promise`, `images`, `root`, `over(node)`.

## Looking at your work

```bash
node scripts/mini-preview.js <id> <outDir>                      # the defaults: <outDir>/<id>-default-p<n>.png
node scripts/mini-preview.js <id> <outDir> --all --max 2        # every template, first two pages each
node scripts/mini-preview.js <id> <outDir> --template <tid> --paper letter --orientation landscape
node scripts/mini-preview.js <id> --check                       # the contract checks; must end "all N checks passed"
```

The tool starts its own server on a free port, so several can run at the same time. By hand:
`/scripts/mini/preview.html?app=<id>&template=<tid>` on the local server. Look at the pictures: the checks catch pages
that overflow or break, not pages that are ugly.

## The studio

`LEMiniStudio.mount(host, { app })` builds the whole interface from the definition. A page is
`<div class="ms" id="ms" data-app="<id>"></div>` plus the scripts; `scripts/build-mini.js` writes it.

- Library: the templates as page thumbnails, and the person's saved copies.
- Pages: every page, live, with zoom. A change redraws after a short pause.
- Settings: the controls by group.
- Print (the browser's print dialog at the exact paper size, sharp text, "Save as PDF" there), Download PDF and
  Download pictures (pages drawn to pictures on the device), and a settings file to share or keep.
- Storage: `localStorage` `le-mini-<id>` (the last spec) and `le-mini-<id>-saved`; chosen photos in IndexedDB.

## Design styles

A design style is a whole look for a page: two or three faces, a palette, and a decoration layer drawn behind the
content. A person picks one in the studio; the choice is the shared spec key `look` (`''` is the app's own design).
Styles are never forced on an app: an app opts in, and lists only the ones that suit it.

| Path | What |
|---|---|
| `assets/js/le-mini.js` | `LE.mini.STYLES` (the catalogue: all a picker needs), `look` in `clean`, `env.look`, `env.page({ decor })`, `lookFonts`, `lookPatch`, `lookReady`. |
| `assets/js/le-mini-styles.js`, `assets/css/mini-styles.css` | What a style does to a page: variables, margin, the `.mp-decor` layer, the helper classes. Fetched the first time a page uses a style, so an app that uses none pays nothing. |
| `assets/img/mini-styles/` | `<id>.webp` (the picker's preview, 240 x 170, under 20 KB), `tex-*.webp` and `art-*.webp` (paper, marble, the ink circle and stroke, the washes; each under 60 KB). |
| `scripts/build-mini-styles.js` | Makes every picture in that folder from code (our own art, fixed seeds), and takes review screenshots. |
| `scripts/mini/styles-demo.js`, `styles.html`, `styles-studio.html` | The demo app (the reference for using a style), a page that shows it in any style, and the same in the studio. Not shipped. |
| `tests/mini-styles.test.js` | The checks. |

### The catalogue

`LE.mini.STYLES` is a list of `{ id, name, group, note, preview, fonts: { head: [family, weight], body: [family, weight],
hand?: [family, weight] }, palette: { paper, ink, muted, accent, soft, line }, ink: 'light' | 'colour' }`. `preview` is a
path from the site root (`LE.mini.root + style.preview`). `ink: 'colour'` means the full decoration prints a lot of
colour: say "Uses more ink" beside it. `LE.mini.style(id)` finds one; `LE.mini.styles(def)` lists the ones an app offers.

| id | Name | Group | Faces (head, body, hand) | Ink |
|---|---|---|---|---|
| `colour-pop` | Colour pop | Playful | Fredoka 600, Nunito, Gochi Hand | colour |
| `comic` | Comic | Playful | Bangers, Comic Neue, Permanent Marker | colour |
| `notebook` | Notebook | Playful | Kalam 700, Nunito, Caveat | light |
| `editorial` | Editorial | Classic | Playfair Display 800, Newsreader | light |
| `minimal` | Minimal | Classic | Inter Tight 600, Inter | light |
| `marble` | Marble | Classic | Cinzel 600, EB Garamond | light |
| `gradient` | Gradient | Artistic | Syne 700, DM Sans | colour |
| `japanese` | Japanese | Artistic | Cormorant Garamond 600, Mulish, Caveat | light |
| `origami` | Origami | Artistic | Josefin Sans 700, Karla | light |
| `watercolour` | Watercolour | Artistic | DM Serif Display, Lato, Caveat | colour |
| `paper` | Paper | Textured | Fraunces 600, Literata, Caveat | colour |

The font library has no Japanese display face that is always on disk (the Chinese, Japanese and Korean families are
fetched at deploy time), so the Japanese style sets Latin text in a calligraphic serif; other scripts fall back to the
device's fonts in every style, because each stack ends in `var(--mp-font)` or `var(--mp-serif)`.

### An app opts in

```js
M.define({
  id: 'timetable',
  styles: ['minimal', 'editorial', 'paper', 'colour-pop'],        // or true for all of them
  defaults: { paper: 'a4', accent: '#3D4DB7', decor: 'full', ... }, // the core adds look: '' when it is missing
  fonts: function (s) { return [[s.font, 400], [s.font, 700]].concat(M.lookFonts(s)); },
  onLook: function (spec, style) { return style ? { font: style.fonts.body[0] } : { font: 'Inter' }; },   // optional
  render: function (s, env) {
    var pg = env.page({ pad: 12 });                                // decor: 'full' unless you say otherwise
    pg.appendChild(env.el('span', 'mp-tag', 'Class 7B'));
    pg.appendChild(env.el('h1', 'mp-h1', s.title));
    ...
  }
});
```

- `styles` adds the key `look` to the app's defaults. `clean` keeps a look only when the app allows it; anything else
  becomes `''`. An app that already has its own key called `look` must rename it before it opts in (the worksheet has
  one today).
- `M.lookFonts(spec)` gives the style's faces as `[[family, weight], ...]` (head, body, body bold, hand), or `[]`. Add
  them in `fonts(spec)`. The core loads them as well, so a page never measures with the wrong face.
- `M.lookPatch(def, spec, id)` is the one change that puts a style on: `{ look, accent }` (the style's accent, when the
  app has an `accent`) plus whatever `def.onLook(spec, style)` returns (`style` is `null` when the look is taken off).
  The studio's picker applies this patch, as one undo step.
- A spec with `look: ''`, and every app that does not opt in, draws exactly as before: same markup, and neither style
  file is fetched.

### What a page gets

When the spec has a look, `env.look` is the style (else `null`) and `env.page(o)` returns a page with:

- the classes `mp-look mp-look-<id> mp-decor-<full|quiet|none>` and `data-look="<id>"`;
- the variables `--mp-head-font`, `--mp-body-font`, `--mp-hand-font` (font stacks that end in a generic family),
  `--mp-paper`, `--mp-ink`, `--mp-muted`, `--mp-soft`, `--mp-line`; `--mp-accent` stays the person's colour, and from it
  `--mp-accent-2`, `--mp-accent-3` (two neighbours), `--mp-accent-ink` (text on it), `--mp-accent-soft` (a pale tint),
  `--mp-accent-deep` (it, dark enough to read as text). The page's own font is the body face;
- the decoration layer `.mp-decor`: the page's first child, behind everything (`z-index: -1`), no pointer events.

`env.page({ decor })` chooses how much decoration, per page: `'full'` (the default), `'quiet'` (the ink-saving version:
white paper, no texture, a few light motifs) or `'none'` (faces, colours and helper classes only). When the app does
not say, the spec key `decor` is used if the app has one, so an app can offer it as a control
(`{ id: 'decor', type: 'select', label: 'Decoration', options: [['full', 'Full'], ['quiet', 'Light'], ['none', 'None']] }`).
`bg` is ignored on a page in a style: the paper is the style's (`palette.paper` with full decoration, white otherwise).

**The margin.** Motifs live inside the printable area, 8 mm in from every edge, and the strong ones in the band between
that and the text, so nothing sits under body text in a way that hurts reading and nothing is cut off by a home
printer. Only the paper itself (a tone, fibres, marble) covers the whole sheet. To leave room, a style raises the
page's `pad` to its own minimum on each side (never lowers it; `decor: 'none'` leaves it alone): for example Origami
needs `[18, 15, 21, 15]` mm. Lay out with `env.body` and `env.flow`, which measure the real page, and do not work out
positions from the pad you passed. `LE.mini.loadLooks().then(function (L) { L.margin(id, decor); })` gives the numbers.

**Helper classes** for an app's own elements, styled per look in `mini-styles.css`: `.mp-h1` and `.mp-h2` (headings:
a caption box in Comic, a tracked small-caps label in Editorial, a pill in Colour pop), `.mp-card` (a box), `.mp-rule`
(a divider, on an empty `div`), `.mp-tag` (a small label), `.mp-hand` (the handwriting face), `.mp-center` with
`.mp-h1`. They do nothing on a page without a look, so give those elements your own class too. A rule of yours with
one more class (`.mp-timetable.mp-look .tt-title`) wins over them; sizes set inline always win.

**Small drawings** to place yourself: `M.lookArt(name, { w, h, fill, ink, stroke })` returns an inline `<svg>` sized in
mm: `'burst'` (a comic star burst to put a word on), `'bubble'` (a speech bubble), `'seal'`, `'crane'`, `'spark'`. It
exists once a page with a look has been drawn (inside `render` when `env.look` is set).

### Print, PDF and pictures

The decoration is ordinary page content under the page rules: elements in mm, inline SVG with colours as attributes,
CSS gradients, and small pictures from this site (`<img>` and one repeating background). No filters, blend modes,
masks, clip paths or ids. So print, Download PDF and Download pictures draw it as they draw the rest of the page, with
no hook: `render` waits for a style's files, faces and pictures before the app draws, and the studio's picture of a
page inlines `<img>` and `url(...)` as it already does (`tests/mini-styles.test.js` reads pixels from it).
`LE.mini.lookReady(page)` is there for anything that copies a page into a new document just before a snapshot: it
resolves when the pictures of that page's decoration are loaded, and never rejects.

Watercolour recolours a wash without a mask: the paint is a coloured box, and the picture on top is white with a
see-through patch in the shape of the wash. That is why Watercolour and Japanese are always on white paper.

### Adding or changing a style

1. Add the entry to `STYLES` in `le-mini.js` (faces from the font library only, dark ink on light paper, contrast of
   ink on paper at least 7).
2. Add its `pad` and `draw(L, colours, quiet)` to `LOOKS` in `le-mini-styles.js` (millimetres; `L.art` draws in the
   printable area, `L.full` on the whole sheet for paper tone only, `L.img`, `L.box`, `L.tile`, `L.sheet`; fixed seeds
   with `M.rng(n)`), any pictures to `ASSETS`, and its helper classes to `mini-styles.css`.
3. `node scripts/build-mini-styles.js` (pictures and previews), then
   `node scripts/build-mini-styles.js shots <dir> [--look <id>] [--paper letter] [--orientation landscape] [--decor quiet]`
   and look at the pages, or open `/scripts/mini/styles.html?look=<id>` on the local server.
4. `node tests/run.js mini-styles`.

## The studio's shared features

Every maker gets these from the studio, with no interface code in the app file. An app only *declares* what it wants
(`wizard`, `profile`, `ai`, `styles`), marks the texts that can be typed on the page (`env.edit`) and may give its `select`
options a picture. A working example of all of it in one small file: `scripts/mini/demo.js`
(`/scripts/mini/studio-dev.html?app=demo` on the local server).

| Path | What | Loads |
|---|---|---|
| `assets/js/le-mini-studio.js`, `assets/css/mini-studio.css` | The studio, the glue for everything below, menus and sheets, typing on the page | with the page |
| `assets/js/le-mini-wizard.js` | The wizard and the AI prompt and import step | first time the wizard opens |
| `assets/js/le-mini-picker.js` | The picture picker | first time a picture is chosen |
| `assets/js/le-mini-elements.js` | Elements on the page: drawing, selecting, moving | first time a page has an element, or Add is used |
| `assets/js/le-mini-profile.js` | The profile editor | first time it opens |
| `assets/css/mini-shell.css` | Styles for those four | with the first of them |

The on-demand parts register as `LE.miniShell.parts.<name> = function (ctx) { ... }` and are fetched by
`LE.miniShell.load(root, name)`. `scripts/build-mini.js` needs no tags for them. Libraries they use load later still:
`le-stock.js` (Stock photos tab), `le-illustrations.js` (Illustrations tab), `le-qr.js` (a page with a QR code),
`assets/data/withicons/line.json` and `index.json` (Icons tab), `assets/data/stickers.json`, `assets/data/stock-local.json`.

### The wizard

A step-by-step way through the same settings. It is a mode of the studio, not a window over it: its panel takes the
place of the library and the settings and the real pages stay live beside it (above it on a phone), so text can still be
typed on the page and elements dragged. It is offered on a first visit ("Start with the wizard" / "Start from a
template", beside the pages, never over them) and opens at any time from the "Wizard" button. Escape and the labelled
"Close wizard" close it. Everything done in it is one Undo step once it closes.

```js
M.define({
  ...
  wizard: [
    { id: 'school', kind: 'profile',  title: 'Your school' },
    { id: 'start',  kind: 'template', title: 'Pick a starting point' },
    { id: 'style',  kind: 'style',    title: 'Choose a design style' },
    { id: 'test',   kind: 'controls', title: 'About the test', ids: ['title', 'subject', 'klass'], note: 'These words go at the top.' },
    { id: 'import', kind: 'import',   title: 'Write the questions with an AI assistant' },
    { id: 'check',  kind: 'controls', title: 'Check the questions', ids: ['questions'] },
    { id: 'extras', kind: 'elements', title: 'Add a QR code or a seal' },
    { id: 'done',   kind: 'review',   title: 'Print or download' }
  ]
});
```

Each step: `{ id, kind, title, note?, ids?, group? }`. `title` is two to six plain words. `note` is one or two plain
sentences under the title (each kind has a default).

| kind | Shows |
|---|---|
| `profile` | The school profile form. It saves as the person types and fills the mapped settings, so the page follows. |
| `template` | The templates as page pictures. |
| `style` | The design styles as pictures (only when `LE.mini.STYLES` has styles this app allows; dropped otherwise). `ids` may add controls under them. |
| `controls` | The controls whose ids are in `ids`, in that order, drawn exactly as the settings draw them (rows and custom controls included). Without `ids`, every control of `group` (default `Content`). |
| `import` | The AI prompt and import step (below). Dropped when the app has no `ai`; added before `review` when the app has `ai` and lists no import step. |
| `elements` | The Add tiles and a list of what is on the pages. |
| `review` | Page count and paper, Print, Download PDF, Download pictures, Save a copy. |

A step may have `when(spec) → boolean`: when it says `false` (a sudoku has no words to import), Back and Next step over
it and its dot is dimmed. It is read each time the person moves, so a choice made in an earlier step counts.

Without `wizard` the studio makes one: `profile` (when the app maps one), `template`, `style` (when allowed), the
`Content` group, `import` (when the app has `ai`), `review`.

### The profile

One record for every maker, kept on the device in `localStorage` `le-mini-profile`:
`{ kind: 'school' | 'college' | 'coaching' | 'other', name, short, address, motto, board, phone, email, website,
principal, logo, accent, second }`. All strings; `logo` is an image key (the picture is in IndexedDB with the chosen
photos, stored for every maker); `accent` and `second` are `#RRGGBB` or `''`.

An app says which of its settings the profile fills:

```js
profile: {
  school: 'name',                                          // spec key: profile field
  tagline: function (p) { return [p.address, p.phone].filter(Boolean).join(' · '); },   // or a function of the profile
  logo: 'logo',
  accent: 'accent'
}
```

Only top-level spec keys whose default is a string (a text, a colour, an image key) are filled, and only from profile
fields that are not empty. With that map the studio shows a card above the settings ("Set up my school profile", then
"Use my school profile" and "Edit profile"), puts "School profile" in the More makers menu, fills a template from the
profile when a person opens one (and the first template on a first visit), and offers the profile as the wizard's first
step. "Use my ... profile" is one Undo step. The button is named for the kind ("Use my college profile").

Where the profile does not belong on every page an app makes (a family calendar is not a school's), the app gives
`profileWhen(spec) → boolean`: the profile card, "Use my school profile", the wizard's profile step and filling new
work from the profile then happen only when it says `true` (the calendar: `function (s) { return !!s.school; }`).

### Switching templates: `carry`

Opening another template replaces the spec. An app may give `carry(prev, next, { from, to }) → spec` to move what the
person made themselves (their own dates, photos, questions, notes) into the new template. Compare `prev` with
`M.templateSpec(def, from)` so that sample content nobody touched gives way to the new template's own; return `next`
unchanged to open the template as it is. The result is cleaned, it is one Undo step, and the studio says "opened with
your own changes kept".

### The picture picker

Every `image` control ("Choose a picture") and every picture element opens the same dialog. Tabs: Your photos (a file
from the device, and the pictures chosen before), Samples (the sample photos and the JustEdit collection), Stock photos
(`LE.stock`: Openverse without a key; Pixabay, Pexels and Unsplash when the person has added a key in the Design Studio),
Illustrations (`LE.illus`, the School set first), Icons (`withicons` Line), Stickers.

- Nothing is asked of an online library until the person says yes to the same one question the Design Studio asks
  (`LE.stock.consent()`, `localStorage` `le-online-libs`). After that a search sends only the search words.
- A chosen online picture is fetched once, scaled to at most 1600 px and kept in IndexedDB `le-mini` / `pics` under a
  `pic:` key, with its credit: `{ text, url, licence, provider }`. Credits of the pictures in use are listed above the
  privacy line ("Picture credits"), with "Add the credits to the page".
- An illustration is kept the same way (its SVG as a picture). An icon or a sticker is a small SVG kept inside the
  element; for an `image` control it is kept as a picture too, so the control's value is always a key.
- An `image` control may limit the tabs: `tabs: ['upload', 'samples', 'stock', 'illus', 'icons', 'stickers']`. `samples`
  works as before and is shown first in the Samples tab. The value is still `'sample:<name>'`, a `pic:` key or `''`.

Licences: illustrations as recorded in `docs/licenses/illustrations.md` (none needs a credit); icons and stickers are our
own; the sample photos as in `docs/licenses/collage-photos.md`; stock photos carry the credit their library gives.

### Elements on the page

Things a person adds on top of an app's pages: QR code, Picture, Illustration, Icon, Sticker, Text box, Shape, Line,
Signature line, School seal (from the profile). "Add" in the top bar (a sheet from the bottom on a phone).

They are kept beside the spec, never in it, so an app's `defaults` and `clean` never see them. One list, `extras`:

```js
{ id, page, x, y, w, h, rot, kind, props, every? }
```

Millimetres from the top left of page `page` (1 is the first); `rot` in degrees; `every: true` shows it on every page.
`kind` and its `props`:

| kind | props |
|---|---|
| `qr` | `text` (link or text), `caption`, `color`, `look` (`square`, `rounded`, `dots`) |
| `image` | `key` (image key), `fit` (`cover`, `contain`), `frame` (`none`, `round`, `circle`) |
| `illus` | `key` |
| `icon` | `svg` (markup with `currentColor`), `name`, `color` |
| `sticker` | `svg`, `name` |
| `text` | `text`, `size` (pt), `color`, `bold`, `align` (`left`, `center`, `right`), `font` (`''` is the page's own) |
| `shape` | `shape` (`rect`, `round`, `circle`, `triangle`, `star`, `heart`), `color`, `look` (`fill`, `line`), `weight` (mm) |
| `line` | `color`, `weight` (mm), `dash` (`solid`, `dashed`, `dotted`), `sign` (a signature line), `label` |
| `seal` | `name`, `sub`, `mark` (letters in the middle), `logo` (image key), `color` |

Every list goes through `clean` (known kinds, numbers held to their ranges, strings capped) wherever it comes from:
storage, a saved copy, a settings file. Markup in an icon or a sticker is only ever shown as a picture (`<img>` with a
`data:` address), never put into the page.

Each page gets one `.mp-extras` layer on top of the app's content (`position: absolute`, drawn with inline styles and
SVG attributes only). Because it is inside the page, Print, Download PDF and Download pictures include it with no other
code, and thumbnails of saved copies show it. The selection frame and its handles sit on the sheet outside the page, so
they are never printed. They are saved with the work (`le-mini-<id>`: `{ v, spec, tpl, extras }`), in saved copies
(`extras` on the copy), in the settings file (`extras` beside `spec`) and in every Undo step.

In the live pages: click or tap to select, drag to move, drag a corner to resize (pictures, codes, icons and the seal
keep their proportions; Shift frees or holds them), the round handle turns (it snaps to quarter turns), arrow keys nudge
1 mm (Shift 5, Alt 0.2), Delete removes, Ctrl+D duplicates, `[` and `]` change the order, Enter edits a text box,
double-click a text box to type in it. The selected element's own settings show at the top of the settings (at the top
of the wizard while it is open), with Duplicate, Bring to front, Send to back and Delete.

An app does not need to do anything for elements. If its page has a spot that suits a QR code or a seal, say so in the
`note` of an `elements` wizard step.

### Edit on the page: `env.edit`

```js
var title = env.el('div', 'qp-title', spec.title);
env.edit(title, 'title', { max: 120 });                              // returns the node
env.edit(env.el('span', 'q', q.text), 'sections.0.questions.2.text', { lines: true, max: 400 });
```

`env.edit(node, path, { lines, max })` marks a node whose whole text is one value of the spec. `path` is where that value
lives: keys and list positions joined by dots. `lines: true` lets Enter make a new line (the commit is then on leaving
the text, or Ctrl+Enter); `max` caps the length. It only sets attributes (`data-ed`, `data-ed-lines`, `data-ed-max`), so
it costs nothing in thumbnails, print or downloads, and the same pages are drawn for the same spec.

In the live pages a marked node shows a soft outline under the pointer and becomes a plain text box in place on a click or
a tap. Enter commits (unless `lines`), Escape cancels, clicking away commits. The commit is one `set` at that path, one
Undo step, and the settings panel shows the same value. A redraw that lands while a person types carries the edit to the
new page. A node whose text is not exactly the spec value (a number in front, upper case made in code) shows the spec
value while it is edited, so mark the node that holds only the value, and do upper case in CSS.

The studio gives `env.edit` to every app it draws. The preview tool and the contract checks draw without the studio, so
until the core's `env` has it too, guard the call: `var edit = env.edit || function (n) { return n; };`.
`LE.miniEdit.mark(node, path, opts)` is the same function for code with no `env` at hand.

### Menus that show what they offer

A `select` option may carry a third entry:

```js
options: [
  ['one', 'One column', { icon: 'cols1' }],                 // an icon by name (list below)
  ['classic', 'Classic', { preview: 'assets/img/mini/x.webp' }],   // a small ready-made picture, from the site root
  ['navy', 'Navy', { swatch: '#1D3A8A' }],                  // a colour
  ['a', 'a, b, c', { sample: 'a)', font: 'Fraunces' }],     // sample text, optionally in a font
  ['x', 'Plain', { note: 'One line under the name' }]       // `note` works with any of them, in a menu
]
```

Icon names: `portrait`, `landscape`, `cols1`, `cols2`, `cols3`, `list`, `lines`, `boxes`, `grid`, `left`, `centre`,
`right`, `text`, `shape`, `line`, `star`, `qr`, `pics`, `school`, `sign`, `seal`, `check`.

How a `select` is drawn: up to four options without visuals are a segmented row (as before); up to nine options with
visuals are a grid of tiles in the panel; anything longer is a button that shows the choice made and opens a menu (a
grid when the options have pictures, swatches or icons). On a phone that menu is a sheet from the bottom with 48 px rows
and a labelled Close. A `font` control with more than eight families is the same kind of menu, each family in its own
face (the faces load when the menu opens); eight or fewer stay as buttons. A `color` control without `options` offers a
palette of print-friendly colours, with the profile's colours first.

### AI prompt and import

For content that is typed in bulk (questions, words, remarks). The studio sends nothing: the person copies a prompt
into an assistant and pastes the answer back.

```js
ai: {
  name: 'questions',                                  // plural noun, lower case: "Found 24 questions", "Add these questions"
  ask: [                                              // optional: a few controls for the prompt, each with a starting `value`
    { id: 'topic', type: 'text', label: 'Topic', value: '' },
    { id: 'count', type: 'number', label: 'How many questions', min: 1, max: 40, value: 10 },
    { id: 'level', type: 'select', label: 'How hard', options: [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']], value: 'medium' }
  ],
  prompt: function (spec, answers) { return '...'; },  // the text to copy; ask for a plain numbered format
  parse: function (text, spec) {                       // lenient; throw Error('plain words') when nothing could be read
    return { patch: { questions: [...] }, count: 24, summary: 'Found 24 questions in 4 sections.', notes: ['Two had no marks: 1 mark each.'] };
  },
  example: '1. What is evaporation? [1]\n2. ...',      // optional: "Show an example answer" fills the paste box
  add: function (spec, patch) { return { questions: spec.questions.concat(patch.questions) }; },   // optional
  label: 'Get questions from ChatGPT or Gemini',       // optional: the short cut above the settings
  addLabel: 'Add to the paper', replaceLabel: 'Replace the questions'   // optional
}
```

`ask` controls may be `text`, `number`, `range`, `select`, `toggle`, `lines` or `color`. `parse` returns `patch` (spec
keys to set), `count`, and optionally `summary` (the line shown; default "Found N name.") and `notes` (a string or a few
strings, shown small). "Replace" applies `patch`. "Add" applies `add(spec, patch)`, or by default joins every list in
`patch` onto the list already in the spec. Both are one Undo step. The step draws: the `ask` form, the prompt (it
follows the answers) with "Copy prompt", the links "Open ChatGPT", "Open Gemini", "Open Grok" (a new tab, nothing in the
address), a paste box, the live count, and the two buttons. The same step opens from a short cut above the settings.

### Design styles in the studio

When the core has `LE.mini.STYLES` and an app opts in (`styles: true` or a list of ids) and its spec has `look`, the
studio shows the styles as small pictures (`preview`) in a "Design style" section of the settings and in a `style`
wizard step, with "Original" first. Choosing one is one patch: `{ look: id, accent: style.palette.accent }` plus
whatever `def.onLook(spec, style)` returns (`style` is `null` for Original). A style with `ink: 'colour'` is labelled
"Uses more ink". Without `LE.mini.STYLES` nothing is shown.

### Phones

Up to 979 px the studio is one column that fills the screen: a one-row top bar (Undo, Redo, Download), the pages (they
stay in view while the panel under them scrolls, and shrink rather than leave when the keyboard is up), a row of five
(Templates, Settings, Add, Wizard, More), then the panel. Page number, zoom and "Full page" float over the foot of the
pages. Menus and long lists are sheets from the bottom. Controls are at least 44 px tall and text boxes are 16 px.
Tested at 320, 360, 390 and 430 px.

### What is kept, and what goes out

- `localStorage`: `le-mini-profile` (the profile), `le-mini-tip-ed` (the "tap a text to change it" tip was shown),
  `le-mini-<id>` and `le-mini-<id>-saved` (now with `extras`), and the Design Studio's `le-online-libs` and
  `le-stock-keys`, which the Stock photos tab reads.
- IndexedDB `le-mini` / `pics`: pictures chosen in a maker, `{ app, blob, at, credit? }`; `app: '*'` is shared by every
  maker (the logo).
- Network: only a stock search the person runs after saying yes, and the picture they choose from it. The assistant
  links only open a new tab.

The privacy policy (`about/index.html`) and `docs/LEGAL-NOTES.md` list storage keys and who receives a search: they
need the two new keys and a note that the makers can search the same libraries as the Design Studio.

### For tests and tools

`window.LEMiniLab` also has: `extras()`, `setExtras(list)`, `addElement(kind, props)` (kind may be `'sign'`),
`select(id)`, `wizard(stepIdOrKind)`, `closeWizard()`, `profile.get() / set(p) / use() / open()`, and `state()` adds
`extras`, `selected` and `wizard` (`{ step, kind, index, count }` or `null`). `tests/mini.test.js` ("shell+" cases) runs
all of it on the demo app at desktop and phone sizes.
