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
