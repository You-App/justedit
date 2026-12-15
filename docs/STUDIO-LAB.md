# Studio dialogs (labs)

Every big maker dialog in the Design Studio (Word art, Mockup, Shape studio, Pattern maker, and any new one) shares one
shell: `assets/js/le-studio-lab.js` (`LE.lab`) and `assets/css/studio-lab.css`, loaded by the `studiolab` module
(`le-studio-lazy.js`; a lab module lists it in `deps`). The aim: a person who has used one dialog already knows them all,
and each one feels as considered as a professional design tool.

## Layout

```
┌ Title · one-line sub ─────────────── [secondary] [secondary] [Add to design] [Close] ┐
├ Library (288) ─┬──────────── Stage ─────────────┬ Settings (344) ─────────────────────┤
│ search          │                                │ ▣ The one thing to set first (key)   │
│ chips           │       live preview, centred     │ ▸ Section (open)                     │
│ groups of tiles │                                │ ▸ Section (open)                     │
│                 │  [Shuffle] [Undo] [Redo] | …    │ ▸ More settings (closed)             │
├─────────────────┴────────────────────────────────┴──────────────────────────────────────┤
│ status / small print                                     [Download] [Add to design]     │
└──────────────────────────────────────────────────────────────────────────────────────────┘
```

- 761 to 900 px wide: the library becomes a slide-over (`api.openLib()`), settings stay.
- Phone (760 px and under): full-screen; the stage on top, and a bottom sheet with a grip, two tabs, **Library | Settings**
  and the pane (`.sx-lab-sheet`). The sheet rests at peek (the picture large), half (as the dialog opens: at least two whole
  rows of the library's tiles under its search line, measured, the picture above) or full (the list, with the picture kept as
  a strip on top: a style tapped there shows at once, and a tap on the strip is half). The title row (Close, Add) stays above
  it at every size. It follows the finger and moves by the shared sheet rules (`LE.motion.grab` in le-motion.js): below
  full a drag up on the pane, a tile too, raises the sheet before the pane scrolls; at full the list scrolls from anywhere and
  the rows on top of the pane slide away on the way down (`is-top-away`). On top of a pane, a search followed by chips is
  one line (a short field, the chips scrolling beside it). The footer is one row. The shape studio's own page uses the same
  sheet (`LE.lab.sheet`). Proven by a finger in `tests/lab-sheet-full.test.js` (December 2026: at half the fixed rows had
  left no room for one style picture, and full hid the picture). A font list opened in the pane takes the sheet to full
  and scrolls with the pane (its search and filters stay on top); picking a font brings the sheet back. `api.sheet.go(name)`
  moves it from code. A phone on its side (under 480 px tall) puts the stage on the left and the pane on the right, with
  nothing to drag. The wrapper only exists on a phone: wider screens keep the columns and their reading order.

## Rules

1. **Something good on open.** The stage shows a finished result at once: the person's selection, their design, or the
   first ready-made look. Never an empty stage with "Nothing placed yet".
2. **One key section.** The first thing in Settings is the one input that matters most (the words for Word art, "Your
   design" for Mockup), as `LE.lab.section(insp, title, { key: true })`. Everything else follows in plain order; rarely
   used settings go in a closed "More settings" section.
3. **Every control is labelled** with words (UI-CRAFT.md). No icon-only buttons. Sliders show their value
   (`field(..., { value })`). Each section with settings has a **Reset**.
4. **Live.** Changes redraw within about 100 ms (debounce heavy renders to the next frame or 120 ms). Show `is-busy` on
   `.sx-lab-art` only for renders over 300 ms.
5. **Undo inside the dialog.** Ctrl/Cmd+Z and Shift+Ctrl/Cmd+Z, plus labelled Undo and Redo in the stage bar.
6. **Shuffle is designed,** never random noise: it keeps choices that pass the dialog's quality checks.
7. **Primary action in two places:** the head (`primary`) and the footer's right side. Secondary actions (Download,
   Copy) sit in the footer's left side and, on wide screens, in the head too.
8. **Copy:** sentence case, no em dashes, plain verbs ("Add to design", "Download picture", "Shuffle the look").
9. **Accessible:** tiles are buttons with `aria-pressed`; groups have headings; focus rings show; Escape closes;
   everything works by keyboard; nothing smaller than 40 px to tap on a phone.
10. **Fast on old phones:** draw tile pictures lazily (IntersectionObserver), cap lists (a search narrows them), never
    block the first paint of the dialog on network.

## API (LE.lab)

| Call | Gives |
|---|---|
| `open(c, { title, sub, primary, actions, lib, checker, libLabel, inspLabel, cls })` | `{ card, root, lib, stage, canvas, stagebar, insp, footLeft, footRight, setSub, tab, openLib, close }` |
| `section(parent, title, { key, open, reset })` | the section body |
| `field(parent, label, control, { hint, value })` | `{ el, setValue }` |
| `seg(parent, [[value, label]], current, onChange)` | `{ el, set }` |
| `btn(label, { icon, kind, size, run })` | a labelled button (`kind`: primary, ghost; `size`: sm, lg) |
| `tiles(parent, items, { list, current, onPick })` | `{ el, set }` (items `{ id, name, sub, pic }`) |
| `fontPicker(parent, { value, onChange, sample })` | `{ el, set, open }`: every family in `LE.fonts` |
| `shapePicker(parent, shapes, { value, onChange })` | `{ el, set }` (shapes `{ id, name, group, words, svg }`, viewBox 0 0 100 100) |

Class names for anything built by hand: `.sx-lab-pane-top`, `.sx-lab-search`, `.sx-lab-chips` / `.sx-lab-chip`,
`.sx-lab-group`, `.sx-lab-tiles` / `.sx-lab-tile`, `.sx-lab-art`, `.sx-lab-stagebar`, `.sx-lab-btn`, `.sx-lab-sec`,
`.sx-lab-field`, `.sx-lab-input`, `.sx-lab-textarea` (`.is-hero` for the key text), `.sx-lab-seg`, `.sx-lab-swatches`,
`.sx-lab-palettes`, `.sx-lab-font`, `.sx-lab-shapes`. A dialog keeps its own stylesheet only for what is truly its own
(the stage drawing, special controls), prefixed with its own short name.

## Pages on the shell

Two studios stand on the shell as pages of their own, with their own header and footer around the same panes:

- **Shape studio** `/svg-shape-generator/studio/` (`le-shape-studio.js`, `shape-studio.css`, docs/SHAPES.md). It is also the Design
  Studio's Shape studio dialog.
- **Gradient studio** `/gradient-maker/studio/` (`le-gradient-studio.js`, `gradient-studio.css`). It draws with `LE.grad`
  (`le-gradients.js`) and edits with the shared gradient controls (`LEGradEditor`, `le-grad-editor.js`), the same ones the quick
  maker on `/gradient-maker/` and the Design Studio's Gradient maker use. Library: Gradients (35 ready-made, shown as ready-made pictures:
  `LEGradEditor.looks` and `lookImg`, docs/LOADING.md "Tool previews"), Shapes (24, drawn live in the current colours), Saved. It opens
  on Spectrum edge (`LEGradEditor.DEFAULT_LOOK`, as the quick maker does) unless a deep link or the last gradient says otherwise. Stage: the picture, with the dots of a mesh and the line of a linear gradient to drag, and Surprise
  me, Undo, Redo, Save. Settings in the order of the decisions: Colours (key), Adjust, Finish, More. Footer: Copy CSS, picture
  size, Download SVG (when the shape allows it), Download PNG, Add to design (the hand-off record `meta.kind: 'gradient'`, opened
  by `studio/?tool=gradient-maker`).
  On a phone the sheet has five tabs, not two: **Looks | Shapes | Colours | Adjust | More**. Looks and Shapes are the library's two
  lists (the switch on top of the library goes, Saved is a chip beside the groups); Colours, Adjust and More each show one group
  of the settings (`data-gtab` on the root, `data-gsec` on a section). The bottom bar is Copy CSS, picture size, Download PNG;
  Add to design stays in the title row. Phones under 700 px tall show four small tiles a row with no group titles, so the picture
  keeps its room, and a phone under 620 px tall opens with the sheet at peek.
  Deep links: `?preset=<id>`, `?shape=<id>`, `?from=maker` (the quick maker's gradient, from sessionStorage `le-gradient-carry`).
  localStorage: `le-gradient-studio` (the last gradient and size), `le-gradient-favs` (saved, up to 200).
  Tests: `tests/gradient-studio.test.js`. It is a page only: the Design Studio keeps its own Gradient maker panel
  (`le-studio-gradients.js`) and does not open this studio in a dialog.
