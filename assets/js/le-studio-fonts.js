/* JustEdit: the studio font picker and font upkeep (roadmap F1). See docs/FONTS.md.
   - Replaces P.fonts from le-studio-panels.js: search, Style / Feel / Language filters, Recent, Favourites,
     In this design, Saved on this device, JustEdit originals; a virtual list whose rows show each family's
     name in its own typeface from tiny preview subsets; live preview on the selected text; weight slider for
     variable fonts; "Goes well with"; Save for offline per font, per collection or everything.
   - Hooks: loads only the script slices each text layer needs, and sets letters a font lacks in a library font
     for that script (told once) instead of drawing boxes. */
(function () {
  'use strict';
  var P = window.LEStudioPanels = window.LEStudioPanels || {};
  var H = P._hooks = P._hooks || {};
  var ROW = 56;
  var OVERSCAN = 6;
  var state = { style: '', feel: '', script: '', view: 'all', q: '', scroll: 0, intent: '', cardOpen: false };
  var pv = null;
  var told = {};
  var offlineSet = null;
  var unsub = null;

  function fonts() { return window.LE && window.LE.fonts; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]; }); }
  function textIds(c) { return c.sel().filter(function (id) { var x = c.L(id); return x && x.type === 'text'; }); }
  function redraw(c) {
    var s = c && c.scene;
    if (!s) return;
    s._textCache = {};
    s._fontEpoch = (s._fontEpoch || 0) + 1;
    if (typeof s._mark === 'function') s._mark();
  }
  function label(kind, id) { var L = fonts().labels[kind] || {}; return L[id] || id; }
  function nearest(list, w) { return (list || [400]).reduce(function (a, b) { return Math.abs(b - w) < Math.abs(a - w) ? b : a; }, (list || [400])[0]); }
  function weightFor(f, w) {
    w = Number(w) || 400;
    if (!f) return w;
    if (f.wght) return Math.max(f.wght[0], Math.min(f.wght[1], w));
    return nearest(f.weights, w);
  }

  /* Text layers of every page: [{ font, weight, italic, text }] */
  function designText(c) {
    var out = [];
    var p = c.S && c.S.project;
    var pages = p && p.pages ? p.pages.map(function (pg, i) { return i === p.activePage ? c.doc() : pg; }) : [c.doc()];
    function walk(layers) {
      (layers || []).forEach(function (l) {
        if (l.type === 'text') out.push({ font: l.font, weight: l.weight || 400, italic: !!l.italic, text: l.uppercase ? String(l.text || '').toUpperCase() : String(l.text || '') });
        if (l.layers) walk(l.layers);
      });
    }
    pages.forEach(function (d) { if (d) walk(d.layers); });
    return out;
  }
  function designFamilies(c) {
    var seen = [];
    designText(c).forEach(function (t) { if (t.font && seen.indexOf(t.font) < 0 && fonts().find(t.font)) seen.push(t.font); });
    return seen;
  }

  /* ---------- Upkeep: script slices and missing letters ---------- */
  var prepTimer = 0;
  function prepareAll(c) {
    var FX = fonts();
    if (!FX || !FX.prepare || !c || !c.doc) return;
    clearTimeout(prepTimer);
    prepTimer = setTimeout(function () {
      var items = designText(c).filter(function (t) { return t.text && t.font; });
      Promise.all(items.map(function (t) {
        return FX.prepare(t.font, t.text, { weight: t.weight, italic: t.italic }).catch(function () { return null; });
      })).then(function (res) {
        res.forEach(function (r) {
          if (!r) return;
          r.fallbacks.forEach(function (fb) {
            var k = r.family + '|' + fb.script;
            if (told[k]) return;
            told[k] = 1;
            var sc = label('script', fb.script);
            c.toast(fb.available ? r.family + ' has no ' + sc + ' letters, so they are set in ' + fb.family + '.'
              : sc + ' letters need ' + fb.family + ', which is not included in this copy of JustEdit.');
          });
        });
      });
    }, 160);
  }
  /* Download policy (docs/DOWNLOADS.md): fonts used in a saved design are kept offline automatically in the default
     mode; in "Always ask first" mode LE.downloads asks once (remembered) before the first one is kept. */
  var keepTimer = 0;
  function request(id, name, bytes, reason) {
    var D = window.LE && window.LE.downloads;
    if (D && typeof D.request === 'function') return Promise.resolve(D.request({ id: id, name: name, bytes: bytes, kind: 'font', reason: reason })).then(function (r) { return !!(r && r.ok); }, function () { return false; });
    /* No download manager on this page: no question at 60 MB or less, ask once above (remembered). */
    if (bytes <= 60 * 1048576) return Promise.resolve(true);
    var key = 'le-fonts-asked-' + id;
    try { if (localStorage.getItem(key)) return Promise.resolve(localStorage.getItem(key) === 'yes'); } catch (e) { /* private mode */ }
    var yes = window.confirm('Download ' + name + ' (' + Math.round(bytes / 1048576) + ' MB) for offline use?');
    try { localStorage.setItem(key, yes ? 'yes' : 'no'); } catch (e) { /* private mode */ }
    return Promise.resolve(yes);
  }
  function keepDesignFonts(c) {
    var FX = fonts();
    if (!FX || !FX.keep || !window.caches || !c || !c.S || !c.S.project) return;
    clearTimeout(keepTimer);
    keepTimer = setTimeout(function () {
      var fams = designFamilies(c);
      if (!fams.length) return;
      request('fonts-design', 'Fonts of your designs', 0, 'So saved designs open with their fonts when you are offline').then(function (ok) { if (ok) FX.keep(fams); });
    }, 2500);
  }
  var redrawTimer = 0;
  function onFontsEvent(c, type) {
    if (type === 'loaded') { clearTimeout(redrawTimer); redrawTimer = setTimeout(function () { redraw(c); }, 30); }
    if (type === 'saved' || type === 'removed') offlineSet = null;
  }

  (H.init = H.init || []).push(function (c) {
    if (!fonts()) return;
    if (unsub) unsub();
    unsub = fonts().on(function (type) { onFontsEvent(c, type); });
    prepareAll(c);
  });
  ['change', 'page', 'history'].forEach(function (name) {
    (H[name] = H[name] || []).push(function (c) { prepareAll(c); keepDesignFonts(c); });
  });
  (H.select = H.select || []).push(function (c) { cancelPreview(c); });
  (H['panel-close'] = H['panel-close'] || []).push(function (c) { cancelPreview(c); });
  (H.escape = H.escape || []).push(function (c) { if (pv) { cancelPreview(c); return true; } });

  /* ---------- Live preview (no history until committed) ---------- */
  function previewFont(c, fam) {
    var FX = fonts();
    var ids = textIds(c);
    if (!ids.length || !c.scene._find) return false;
    if (!pv) {
      pv = { orig: ids.map(function (id) { var l = c.scene._find(id); return l ? { l: l, font: l.font, weight: l.weight, italic: l.italic } : null; }).filter(Boolean) };
    }
    if (!pv.orig.length) { pv = null; return false; }
    pv.fam = fam;
    var f = FX.find(fam);
    pv.orig.forEach(function (o) { o.l.font = fam; o.l.weight = weightFor(f, o.weight); o.l.italic = !!(o.italic && f && f.italic); });
    FX.load(fam, { weights: [weightFor(f, pv.orig[0].weight)], italic: pv.orig[0].l.italic, text: pv.orig.map(function (o) { return o.l.text; }).join(' ') }).then(function () { if (pv && pv.fam === fam) redraw(c); }, function () {});
    redraw(c);
    return true;
  }
  function cancelPreview(c) {
    if (!pv) return;
    pv.orig.forEach(function (o) { o.l.font = o.font; o.l.weight = o.weight; o.l.italic = o.italic; });
    pv = null;
    redraw(c);
    var bar = document.querySelector('.sf-pvbar');
    if (bar) bar.hidden = true;
  }

  function apply(c, fam) {
    var FX = fonts();
    cancelPreview(c);
    var f = FX.find(fam);
    if (!f) return;
    if (f.cjk) {
      FX.cjkAvailable().then(function (ok) { if (ok.indexOf(f.slug) < 0) c.toast(fam + ' is not included in this copy of JustEdit.'); });
    }
    var ids = textIds(c);
    if (!ids.length) {
      var id = c.addText({ text: fam, font: fam, weight: weightFor(f, 700), size: 90 });
      if (id) c.scene.select([id]);
    } else {
      ids.forEach(function (id) {
        var x = c.L(id);
        c.patch(id, { font: fam, weight: weightFor(f, x.weight || 400), italic: !!(x.italic && f.italic) });
      });
    }
    FX.touch(fam);
    FX.load(fam, { weights: [400], text: fam }).catch(function (err) {
      if (!navigator.onLine) c.toast(fam + ' is not saved on this device yet. It will appear when you are online.');
      else if (!err || err.code !== 'not-available') c.toast(fam + ' could not be loaded.');
    });
    state.scroll = c.E.panelBody.scrollTop;
    c.renderPanel(true);
  }

  /* ---------- Offline state ---------- */
  function offline() {
    if (offlineSet) return offlineSet;
    offlineSet = fonts().usage().then(function (list) {
      var s = {};
      list.forEach(function (u) { if (u.offline) s[u.family] = u; });
      return s;
    }).catch(function () { return {}; });
    return offlineSet;
  }
  function saveTarget(c, target, btn, done) {
    var FX = fonts();
    if (!window.caches) { c.toast('This browser cannot keep fonts for offline use.'); return; }
    if (typeof target === 'string' && FX.find(target)) { run(); return; }
    /* A collection or everything: one question at most, through the shared download policy. */
    Promise.resolve(FX.sizeOf(target)).then(function (bytes) {
      var name = target === 'all' ? 'All fonts' : Array.isArray(target) ? 'These fonts' : ((FX.collections().filter(function (x) { return x.id === target; })[0] || {}).name || 'Fonts') + ' fonts';
      return request('fonts-' + (Array.isArray(target) ? 'set' : target), name, bytes, 'Fonts that work with no connection');
    }).then(function (ok) { if (ok) run(); });
    function run() { save(c, target, btn, done); }
  }
  function save(c, target, btn, done) {
    var FX = fonts();
    btn.disabled = true;
    var was = btn.textContent;
    FX.saveOffline(target, function (p) {
      btn.textContent = 'Saving… ' + Math.round(100 * p.loaded / Math.max(1, p.total)) + '%';
    }, { track: true }).then(function (r) {
      offlineSet = null;
      c.toast(r.families.length === 1 ? r.families[0] + ' is saved on this device.' : r.families.length + ' fonts are saved on this device.');
      if (done) done(); else c.renderPanel(true);
    }, function () {
      btn.disabled = false;
      btn.textContent = was;
      c.toast(navigator.onLine ? 'Saving fonts failed. There may not be enough space.' : 'Connect to the internet to save fonts for offline use.');
    });
  }
  function removeTarget(c, target) {
    fonts().removeOffline(target).then(function () {
      offlineSet = null;
      c.toast('Removed from this device.');
      c.renderPanel(true);
    });
  }

  /* ---------- Rows ---------- */
  function metaLine(f) {
    if (f.source === 'justedit' && f.description) return f.description;
    var bits = [label('style', f.style)];
    if (f.wght) bits.push('Variable');
    else bits.push(f.weights.length === 1 ? '1 weight' : f.weights.length + ' weights');
    var sc = (f.scripts || []).filter(function (s) { return s !== 'latin'; });
    if (f.scripts && f.scripts[0] !== 'latin') bits.push(label('script', f.scripts[0]));
    else if (sc.length) bits.push('+' + sc.length + ' scripts');
    return bits.join(' · ');
  }
  /* Name pictures (docs/FONTS.md "Name pictures"): every family's name drawn in its own typeface at build time by
     scripts/font-name-pics.js, 24 to a sheet (assets/img/font-names/), white on transparent. A row shows its name through
     the sheet as a mask over the theme's text colour, so it reads in every theme, and nothing downloads per font: the
     real font only loads when it is tried (hover, a tap with text selected) or picked. The name stays real text for
     search, screen readers and copy; until its sheet arrives (or if it cannot) the row draws the name as before.
     Entry: family -> [sheet, row, width in CSS px]; sheets: [hash, width, names]. */
  /* names:start */
  var NAMES = {
    line: 24,
    sheets: [["efed19bb",173,24],["72ec72be",178,24],["0f551d0d",195,24],["81c8962f",282,24],["07d6e42b",190,24],["d823c8b3",208,24],["0c1e1ea0",188,24],["a0ad24a6",213,24],["6a0ff192",204,24],["e8a4c432",168,24],["0234a2a4",211,17],["8cf882b9",155,24],["1bfd970a",190,18]],
    f: {
      "Inter": [0,0,45],
      "Geist": [0,1,50],
      "Roboto": [0,2,67],
      "IBM Plex Sans": [0,3,131],
      "DM Sans": [0,4,82],
      "Manrope": [0,5,85],
      "Montserrat": [0,6,113],
      "Fraunces": [0,7,89],
      "Space Grotesk": [0,8,142],
      "Poppins": [0,9,82],
      "Plus Jakarta Sans": [0,10,161],
      "Source Serif 4": [0,11,125],
      "Figtree": [0,12,66],
      "Open Sans": [0,13,103],
      "Playfair Display": [0,14,142],
      "JetBrains Mono": [0,15,170],
      "Archivo": [0,16,70],
      "Bricolage Grotesque": [0,17,173],
      "Outfit": [0,18,55],
      "Noto Sans JP": [0,19,125],
      "Nunito": [0,20,63],
      "Newsreader": [0,21,98],
      "Source Sans 3": [0,22,118],
      "Instrument Sans": [0,23,153],
      "Noto Sans": [1,0,98],
      "Instrument Serif": [1,1,115],
      "Cormorant Garamond": [1,2,178],
      "Lato": [1,3,41],
      "Geist Mono": [1,4,122],
      "Oswald": [1,5,54],
      "IBM Plex Mono": [1,6,158],
      "Hanken Grotesk": [1,7,146],
      "Lora": [1,8,45],
      "Public Sans": [1,9,111],
      "EB Garamond": [1,10,113],
      "Noto Sans SC": [1,11,126],
      "Caveat": [1,12,48],
      "Barlow Condensed": [1,13,127],
      "Sora": [1,14,49],
      "Inter Tight": [1,15,90],
      "Barlow": [1,16,62],
      "Nunito Sans": [1,17,112],
      "Anton": [1,18,48],
      "Archivo Black": [1,19,154],
      "Noto Sans Arabic": [1,20,163],
      "Work Sans": [1,21,106],
      "Arimo": [1,22,55],
      "Jost": [1,23,31],
      "Noto Sans TC": [2,0,126],
      "Merriweather": [2,1,135],
      "Onest": [2,2,58],
      "Bebas Neue": [2,3,76],
      "Rubik": [2,4,55],
      "Schibsted Grotesk": [2,5,172],
      "IBM Plex Sans Arabic": [2,6,193],
      "Fredoka": [2,7,76],
      "League Gothic": [2,8,76],
      "Literata": [2,9,78],
      "Raleway": [2,10,81],
      "DM Serif Display": [2,11,146],
      "Noto Sans KR": [2,12,127],
      "Cinzel": [2,13,74],
      "Tinos": [2,14,47],
      "Atkinson Hyperlegible": [2,15,195],
      "Lexend": [2,16,73],
      "Libre Baskerville": [2,17,175],
      "Dancing Script": [2,18,109],
      "Unbounded": [2,19,141],
      "Sacramento": [2,20,82],
      "Great Vibes": [2,21,82],
      "Bodoni Moda": [2,22,124],
      "IBM Plex Serif": [2,23,134],
      "Noto Sans Devanagari": [3,0,211],
      "Noto Serif": [3,1,98],
      "Mulish": [3,2,62],
      "Roboto Condensed": [3,3,152],
      "Be Vietnam Pro": [3,4,152],
      "Quicksand": [3,5,100],
      "Vazirmatn": [3,6,93],
      "Cairo": [3,7,45],
      "Press Start 2P": [3,8,282],
      "Noto Sans Thai": [3,9,144],
      "Syne": [3,10,45],
      "Chakra Petch": [3,11,124],
      "Spectral": [3,12,75],
      "Pacifico": [3,13,68],
      "Roboto Mono": [3,14,135],
      "Baloo 2": [3,15,66],
      "Fira Sans": [3,16,83],
      "Libre Franklin": [3,17,128],
      "Space Mono": [3,18,125],
      "Roboto Slab": [3,19,113],
      "Noto Sans Hebrew": [3,20,176],
      "Orbitron": [3,21,93],
      "Heebo": [3,22,61],
      "Urbanist": [3,23,76],
      "Noto Sans Bengali": [4,0,174],
      "Amiri": [4,1,48],
      "Noto Naskh Arabic": [4,2,180],
      "Kanit": [4,3,50],
      "Patrick Hand": [4,4,94],
      "Karla": [4,5,49],
      "Kalam": [4,6,54],
      "Crimson Pro": [4,7,102],
      "Josefin Sans": [4,8,111],
      "Pixelify Sans": [4,9,123],
      "Permanent Marker": [4,10,190],
      "Tajawal": [4,11,64],
      "Bitter": [4,12,55],
      "Noto Sans Tamil": [4,13,153],
      "DM Mono": [4,14,86],
      "Prompt": [4,15,72],
      "Pinyon Script": [4,16,102],
      "Young Serif": [4,17,120],
      "Rajdhani": [4,18,72],
      "Comic Neue": [4,19,106],
      "PT Serif": [4,20,73],
      "Silkscreen": [4,21,140],
      "Allura": [4,22,53],
      "Sarabun": [4,23,73],
      "Exo 2": [5,0,51],
      "Comfortaa": [5,1,114],
      "Homemade Apple": [5,2,194],
      "Lilita One": [5,3,84],
      "Marcellus": [5,4,90],
      "PT Sans": [5,5,70],
      "Fira Code": [5,6,110],
      "Source Code Pro": [5,7,182],
      "Noto Sans Telugu": [5,8,168],
      "Red Hat Display": [5,9,141],
      "Bangers": [5,10,63],
      "Assistant": [5,11,77],
      "IBM Plex Sans Thai": [5,12,174],
      "Noto Sans Malayalam": [5,13,208],
      "Frank Ruhl Libre": [5,14,149],
      "Noto Sans Gujarati": [5,15,178],
      "Libre Caslon Text": [5,16,171],
      "Alegreya": [5,17,72],
      "Noto Kufi Arabic": [5,18,158],
      "Overpass": [5,19,87],
      "Noto Sans Gurmukhi": [5,20,198],
      "Abril Fatface": [5,21,122],
      "Mitr": [5,22,41],
      "Itim": [5,23,39],
      "Special Elite": [6,0,143],
      "Mrs Saint Delafield": [6,1,128],
      "Zilla Slab": [6,2,81],
      "Bungee": [6,3,87],
      "Noto Nastaliq Urdu": [6,4,181],
      "Titillium Web": [6,5,112],
      "Gloock": [6,6,70],
      "Cormorant": [6,7,90],
      "Yellowtail": [6,8,73],
      "Noto Sans Kannada": [6,9,188],
      "Hind": [6,10,42],
      "Alfa Slab One": [6,11,145],
      "Gochi Hand": [6,12,96],
      "League Spartan": [6,13,134],
      "Kaushan Script": [6,14,128],
      "Lobster": [6,15,55],
      "Alex Brush": [6,16,93],
      "Audiowide": [6,17,116],
      "Cabin": [6,18,51],
      "Luckiest Guy": [6,19,125],
      "Crimson Text": [6,20,111],
      "Russo One": [6,21,111],
      "Righteous": [6,22,96],
      "Mali": [6,23,42],
      "Dosis": [7,0,42],
      "Courier Prime": [7,1,158],
      "Noto Serif Devanagari": [7,2,213],
      "Varela Round": [7,3,130],
      "Architects Daughter": [7,4,193],
      "Italiana": [7,5,65],
      "Aref Ruqaa": [7,6,104],
      "Titan One": [7,7,105],
      "Domine": [7,8,79],
      "Modak": [7,9,61],
      "Parisienne": [7,10,81],
      "Caveat Brush": [7,11,96],
      "Trirong": [7,12,72],
      "Teko": [7,13,30],
      "Satisfy": [7,14,54],
      "Hind Siliguri": [7,15,104],
      "Reem Kufi": [7,16,93],
      "Noto Serif Kannada": [7,17,188],
      "Amatic SC": [7,18,60],
      "Chivo": [7,19,56],
      "Shrikhand": [7,20,118],
      "Inconsolata": [7,21,112],
      "Lalezar": [7,22,64],
      "Mr Dafoe": [7,23,72],
      "Almarai": [8,0,69],
      "Palanquin": [8,1,88],
      "Creepster": [8,2,80],
      "Mukta": [8,3,56],
      "Prata": [8,4,55],
      "Martel": [8,5,68],
      "VT323": [8,6,42],
      "UnifrakturMaguntia": [8,7,165],
      "Suez One": [8,8,90],
      "Vollkorn": [8,9,78],
      "Noto Sans Mono": [8,10,170],
      "Noto Serif Thai": [8,11,146],
      "Secular One": [8,12,116],
      "Rye": [8,13,41],
      "Noto Serif Hebrew": [8,14,179],
      "Poiret One": [8,15,90],
      "El Messiri": [8,16,86],
      "Monoton": [8,17,114],
      "Chewy": [8,18,56],
      "Yeseva One": [8,19,115],
      "Shadows Into Light": [8,20,139],
      "Tiro Devanagari Hindi": [8,21,204],
      "Marck Script": [8,22,110],
      "Noto Serif Bengali": [8,23,174],
      "Staatliches": [9,0,91],
      "Black Ops One": [9,1,154],
      "Rozha One": [9,2,100],
      "Arvo": [9,3,50],
      "Asap": [9,4,45],
      "Bree Serif": [9,5,90],
      "Fjalla One": [9,6,77],
      "Indie Flower": [9,7,100],
      "Gloria Hallelujah": [9,8,154],
      "Hind Vadodara": [9,9,130],
      "Tangerine": [9,10,51],
      "Yatra One": [9,11,101],
      "Rock Salt": [9,12,123],
      "Baloo Da 2": [9,13,93],
      "Sriracha": [9,14,78],
      "Catamaran": [9,15,92],
      "Noto Serif Tamil": [9,16,157],
      "Baloo Thambi 2": [9,17,133],
      "Baloo Tamma 2": [9,18,136],
      "Cookie": [9,19,42],
      "Stardos Stencil": [9,20,135],
      "Baloo Bhai 2": [9,21,107],
      "Noto Serif Telugu": [9,22,168],
      "Rubik Glitch": [9,23,133],
      "Noto Serif Gurmukhi": [10,0,202],
      "Baloo Chettan 2": [10,1,139],
      "Noto Serif Gujarati": [10,2,183],
      "Baloo Tammudu 2": [10,3,155],
      "Noto Serif Malayalam": [10,4,211],
      "Baloo Paaji 2": [10,5,110],
      "Galada": [10,6,61],
      "Charm": [10,7,53],
      "Hind Madurai": [10,8,117],
      "Rubik Bubbles": [10,9,152],
      "Abel": [10,10,34],
      "Patua One": [10,11,93],
      "Manjari": [10,12,68],
      "Amita": [10,13,56],
      "Mandali": [10,14,74],
      "Mukta Mahee": [10,15,117],
      "Chilanka": [10,16,78],
      "Loudline": [11,0,66],
      "Wideshout": [11,1,155],
      "Spotlit": [11,2,65],
      "Headbrick": [11,3,109],
      "Flarepoint": [11,4,101],
      "Anchorline": [11,5,103],
      "Northwall": [11,6,96],
      "Plainfield": [11,7,112],
      "Clearwell": [11,8,92],
      "Hearthbook": [11,9,110],
      "Sunbun": [11,10,79],
      "Doodlebee": [11,11,103],
      "Butterleaf": [11,12,99],
      "Puffpop": [11,13,97],
      "Breezeway": [11,14,91],
      "Shardcut": [11,15,74],
      "Frostgrid": [11,16,102],
      "Quakeline": [11,17,85],
      "Spikemark": [11,18,76],
      "Wrongway": [11,19,79],
      "Polestack": [11,20,51],
      "Gildmore": [11,21,97],
      "Razorquill": [11,22,97],
      "Blimpwell": [11,23,134],
      "Cratemark": [12,0,114],
      "Deepset": [12,1,102],
      "Glintwire": [12,2,111],
      "Slabhouse": [12,3,190],
      "Nibgrave": [12,4,66],
      "Syrupdrop": [12,5,125],
      "Gatecode": [12,6,98],
      "Jollyhop": [12,7,94],
      "Orbitline": [12,8,84],
      "Kantgrid": [12,9,83],
      "Pudgewell": [12,10,117],
      "Stiltline": [12,11,39],
      "Buttonhead": [12,12,166],
      "Kerfline": [12,13,111],
      "Billbox": [12,14,67],
      "Hewnblock": [12,15,150],
      "Tessbit Mono": [12,16,146],
      "Tessbit Dot": [12,17,134]
    }
  };
  /* names:end */
  var sheetP = {};
  function sheetUrl(n) {
    var r = document.documentElement.getAttribute('data-root') || '';
    if (r && r.charAt(r.length - 1) !== '/') r += '/';
    var s = NAMES.sheets[n];
    return r + 'assets/img/font-names/names-' + n + '.' + s[0] + ((window.devicePixelRatio || 1) > 1.25 ? '@2x' : '') + '.png';
  }
  /* One download per sheet, decoded off the main thread (createImageBitmap); resolves with a local address the masks
     share, so no row asks the network again. */
  function sheet(n) {
    if (!sheetP[n]) {
      var url = sheetUrl(n);
      sheetP[n] = fetch(url).then(function (r) {
        if (!r.ok) throw new Error('sheet ' + r.status);
        return r.blob();
      }).then(function (b) {
        var ok = window.createImageBitmap ? createImageBitmap(b).then(function (bm) { if (bm.close) bm.close(); }) : Promise.resolve();
        return ok.then(function () { return URL.createObjectURL(b); });
      });
      sheetP[n].catch(function () { delete sheetP[n]; });
    }
    return sheetP[n];
  }
  function namePic(el, fam) {
    var e = Object.prototype.hasOwnProperty.call(NAMES.f, fam) ? NAMES.f[fam] : null, s = e && NAMES.sheets[e[0]];
    if (!s) return false;
    var paint = function (url) {
      var st = el.style, img = 'url("' + url + '")', size = s[1] + 'px ' + (s[2] * NAMES.line) + 'px', pos = '0 ' + (-e[1] * NAMES.line) + 'px';
      st.width = e[2] + 'px';
      st.webkitMaskImage = img; st.maskImage = img;
      st.webkitMaskSize = size; st.maskSize = size;
      st.webkitMaskPosition = pos; st.maskPosition = pos;
      el.classList.add('is-pic', 'is-ready');
    };
    var p = sheet(e[0]);
    /* A sheet already here paints in this frame; otherwise the plain name shows until it does. */
    if (p.done) paint(p.done); else p.then(function (url) { p.done = url; if (el.isConnected || el.parentNode) paint(url); }, function () { paintName(el, fam, true); });
    return true;
  }
  function paintName(el, fam, plain) {
    if (!plain && namePic(el, fam)) return;
    fonts().preview(fam).then(function (cssName) {
      el.style.fontFamily = cssName + ', var(--font-ui, system-ui), sans-serif';
      el.classList.add('is-ready');
    }, function () { el.classList.add('is-ready'); });
  }

  /* ---------- The panel ---------- */
  function render(c, body) {
    var FX = fonts();
    if (!FX || !FX.ready) { body.appendChild(c.ui.empty('Fonts are not available', 'Reload the page to try again.')); return; }
    var root = c.h('<div class="sf"></div>');
    body.appendChild(root);
    /* The first sheet of names starts downloading with the list's data, not after it. */
    if (NAMES.sheets.length && state.view === 'all' && !state.q) sheet(0).catch(function () {});
    /* The same stand-in as a deferred panel (docs/LOADING.md): the list's shape while it loads, plain words and Try again if it cannot. */
    var loading = c.h('<div class="le-load-wait" role="status" aria-busy="true"><span class="skel skel-row"></span><span class="skel skel-cards"></span><p class="sx-note le-load-msg">Loading fonts…</p></div>');
    root.appendChild(loading);
    FX.ready().then(function () {
      loading.remove();
      build(c, root, body);
    }, function () {
      loading.remove();
      var box = c.h('<div class="le-load-error" role="alert"></div>');
      box.appendChild(c.ui.empty('The font list could not open', navigator.onLine === false ? 'You are offline and the font list is not on this device yet. Connect and try again. Fonts already in your design still work.' : 'It did not download. Check your connection and try again.'));
      var b = c.h('<button type="button" class="btn btn-ghost btn-sm le-load-retry">Try again</button>');
      b.onclick = function () { root.remove(); render(c, body); };
      box.appendChild(b);
      root.appendChild(box);
    });
  }

  function build(c, root, body) {
    var FX = fonts();
    var l = c.one();
    var cur = l && l.type === 'text' ? FX.find(l.font) : null;
    if (l && l.type === 'text') root.appendChild(currentCard(c, l, cur));

    /* Search and filters */
    var bar = c.h('<div class="sf-bar sx-sticky"></div>');
    var all = FX.list();
    bar.innerHTML = '<label class="sf-search"><span class="sr-only">Search fonts</span><input type="search" enterkeyhint="search" autocomplete="off" spellcheck="false" placeholder="Search ' + all.length + ' fonts" value="' + esc(state.q) + '"></label>' +
      '<div class="sf-tools"><div class="sf-filters" data-le-help="fonts.filters">' + select('style', 'Style', 'Style', FX.labels.style) + select('feel', 'Feel', 'Feel', FX.labels.feel) + select('script', 'Language', 'Language', scriptsInLibrary(FX)) + '</div>' +
      '<div class="sf-views sx-chips is-scroll" role="group" aria-label="Show"></div></div>';
    root.appendChild(bar);
    var views = [['all', 'All'], ['recent', 'Recent'], ['favourites', 'Favourites'], ['design', 'In this design'], ['saved', 'Saved on this device']];
    if (FX.list({ source: 'justedit' }).length) views.push(['originals', 'JustEdit originals']);
    var vbox = bar.querySelector('.sf-views');
    views.forEach(function (v) {
      var b = c.h('<button type="button" class="sx-chip" aria-pressed="' + (state.view === v[0]) + '" data-view="' + v[0] + '">' + esc(v[1]) + '</button>');
      b.onclick = function () { state.view = v[0]; vbox.querySelectorAll('.sx-chip').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); state.scroll = 0; draw(); };
      vbox.appendChild(b);
    });
    var input = bar.querySelector('input');
    var t = 0;
    input.addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { state.q = input.value; state.scroll = 0; draw(); }, 90); });
    bar.querySelectorAll('select').forEach(function (s) {
      s.value = state[s.name] || '';
      s.onchange = function () { state[s.name] = s.value; state.scroll = 0; draw(); };
    });

    var count = c.h('<p class="sf-count" aria-live="polite"></p>');
    root.appendChild(count);
    var extra = c.h('<div class="sf-extra"></div>');
    root.appendChild(extra);
    var listEl = c.h('<div class="sf-list" role="list"></div>');
    root.appendChild(listEl);
    var pvbar = c.h('<div class="sf-pvbar" hidden><span></span><button type="button" class="btn btn-sm" data-x>Cancel</button><button type="button" class="btn btn-ink btn-sm" data-use>Use font</button></div>');
    root.appendChild(pvbar);
    pvbar.querySelector('[data-x]').onclick = function () { cancelPreview(c); pvbar.hidden = true; };
    pvbar.querySelector('[data-use]').onclick = function () { if (pv) apply(c, pv.fam); };

    var rows = [];
    var shown = {};
    var favs = FX.favourites();
    var lastPointer = window.matchMedia && matchMedia('(hover: none)').matches ? 'touch' : 'mouse';
    var hoverT = 0;
    var scroller = c.E.panelBody;

    function filtered() {
      var f = { style: state.style || undefined, feel: state.feel || undefined, script: state.script || undefined, q: state.q || undefined };
      if (state.view === 'recent') return FX.recent().map(function (n) { return FX.list({ families: [n] })[0]; }).filter(Boolean).filter(matcher(f));
      if (state.view === 'favourites') f.favourites = true;
      if (state.view === 'originals') { f.source = 'justedit'; if (state.intent) f.intent = state.intent; }
      if (state.view === 'design') f.families = designFamilies(c);
      var res = state.q ? FX.search(state.q).filter(matcher(f)) : FX.list(f);
      return res;
    }
    function matcher(f) {
      var keep = FX.list(Object.assign({}, f, { families: f.families })).map(function (x) { return x.family; });
      return function (x) { return keep.indexOf(x.family) >= 0; };
    }
    function draw() {
      extra.innerHTML = '';
      if (state.view === 'originals') {
        /* The four intents the first twenty originals were drawn for, plus the display and poster set. */
        var chips = c.h('<div class="sx-chips is-scroll sf-intents" role="group" aria-label="Made for"></div>');
        [['', 'All'], ['attention', 'Attention'], ['trust', 'Trust'], ['positive', 'Positive feeling'], ['tension', 'Tension'], ['display', 'Display & poster'], ['poster', 'Brand & retro']].forEach(function (it) {
          var b = c.h('<button type="button" class="sx-chip" data-intent="' + it[0] + '" aria-pressed="' + ((state.intent || '') === it[0]) + '"' + (it[0] === 'display' ? ' data-le-help="fonts.display"' : it[0] === 'poster' ? ' data-le-help="fonts-set2.chip"' : '') + '>' + esc(it[1]) + '</button>');
          b.onclick = function () { state.intent = it[0]; state.scroll = 0; draw(); };
          chips.appendChild(b);
        });
        extra.appendChild(chips);
      }
      if (state.view === 'saved') {
        offline().then(function (set) {
          rows = filtered().filter(function (x) { return set[x.family]; });
          savedPanel(c, extra, set);
          paint();
        });
        return;
      }
      rows = filtered();
      paint();
    }
    function paint() {
      favs = FX.favourites();
      count.textContent = rows.length === 1 ? '1 font' : rows.length + ' fonts';
      listEl.innerHTML = '';
      shown = {};
      listEl.style.height = (rows.length * ROW) + 'px';
      if (!rows.length) {
        listEl.style.height = 'auto';
        var msg = state.view === 'favourites' ? 'Tap the star next to a font to keep it here.' : state.view === 'recent' ? 'Fonts you use appear here.' :
          state.view === 'design' ? 'This design has no text yet.' : state.view === 'saved' ? 'No fonts are saved on this device yet.' : 'No fonts match. Try fewer words or another filter.';
        listEl.appendChild(c.h('<p class="sf-note">' + esc(msg) + '</p>'));
      }
      requestAnimationFrame(function () {
        if (state.scroll) { scroller.scrollTop = state.scroll; state.scroll = 0; }
        update();
      });
    }
    function rowNode(f, i) {
      var on = cur && cur.family === f.family;
      var fav = favs.indexOf(f.family) >= 0;
      var n = c.h('<div class="sf-row' + (on ? ' is-on' : '') + '" role="listitem" style="top:' + (i * ROW) + 'px">' +
        '<button type="button" class="sf-pick" data-fam="' + esc(f.family) + '"' + (on ? ' aria-current="true"' : '') + '><span class="sf-name">' + esc(f.family) + '</span><small>' + esc(metaLine(f)) + '</small></button>' +
        '<span class="sf-saved" hidden title="Saved on this device">' + c.ic('check') + '</span>' +
        '<button type="button" class="sf-fav" aria-pressed="' + fav + '" aria-label="' + (fav ? 'Remove ' : 'Add ') + esc(f.family) + (fav ? ' from' : ' to') + ' favourites">' + star(fav) + '</button></div>');
      var pick = n.querySelector('.sf-pick');
      pick.addEventListener('pointerenter', function (e) {
        if (e.pointerType !== 'mouse' || lastPointer !== 'mouse') return;
        clearTimeout(hoverT);
        hoverT = setTimeout(function () { if (previewFont(c, f.family)) pvbar.hidden = true; }, 140);
      });
      pick.onclick = function () {
        if (lastPointer !== 'mouse' && textIds(c).length && !(pv && pv.fam === f.family)) {
          if (previewFont(c, f.family)) {
            pvbar.hidden = false;
            pvbar.querySelector('span').textContent = 'Previewing ' + f.family;
            return;
          }
        }
        apply(c, f.family);
      };
      n.querySelector('.sf-fav').onclick = function (e) {
        var b = e.currentTarget;
        var now = b.getAttribute('aria-pressed') !== 'true';
        FX.setFavourite(f.family, now);
        b.setAttribute('aria-pressed', String(now));
        b.innerHTML = star(now);
        b.setAttribute('aria-label', (now ? 'Remove ' : 'Add ') + f.family + (now ? ' from' : ' to') + ' favourites');
      };
      paintName(n.querySelector('.sf-name'), f.family);
      offline().then(function (set) { if (set[f.family]) n.querySelector('.sf-saved').hidden = false; });
      return n;
    }
    function update() {
      if (!listEl.isConnected || !rows.length) return;
      var sb = scroller.getBoundingClientRect();
      var lb = listEl.getBoundingClientRect();
      var top = sb.top - lb.top;
      var first = Math.max(0, Math.floor(top / ROW) - OVERSCAN);
      /* The list may start below the visible part of a phone sheet: keep the first rows ready for the first scroll. */
      var last = Math.min(rows.length - 1, Math.max(Math.ceil((top + sb.height) / ROW) + OVERSCAN, first + 11));
      Object.keys(shown).forEach(function (k) {
        var i = Number(k);
        if (i < first || i > last) { shown[k].remove(); delete shown[k]; }
      });
      for (var i = first; i <= last; i++) {
        if (shown[i]) continue;
        shown[i] = rowNode(rows[i], i);
        listEl.appendChild(shown[i]);
      }
    }
    var raf = 0;
    function onScroll() { if (!raf) raf = requestAnimationFrame(function () { raf = 0; update(); }); }
    scroller.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    listEl.addEventListener('pointerdown', function (e) { lastPointer = e.pointerType || lastPointer; }, true);
    listEl.addEventListener('touchstart', function () { lastPointer = 'touch'; }, { capture: true, passive: true });
    listEl.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { clearTimeout(hoverT); if (pv && pvbar.hidden) cancelPreview(c); } });
    var mo = new MutationObserver(function () {
      if (!root.isConnected) { scroller.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); mo.disconnect(); }
    });
    mo.observe(body, { childList: true });
    draw();
  }

  function star(on) {
    return '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" fill="' + (on ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  }
  function select(name, aria, any, labels) {
    return '<label class="sf-select"><span class="sr-only">' + esc(aria) + '</span><select name="' + name + '" aria-label="' + esc(aria) + '"><option value="">' + esc(any) + '</option>' +
      Object.keys(labels).map(function (k) { return '<option value="' + esc(k) + '">' + esc(labels[k]) + '</option>'; }).join('') + '</select></label>';
  }
  function scriptsInLibrary(FX) {
    var out = {};
    var have = {};
    FX.list().forEach(function (f) { (f.scripts || []).forEach(function (s) { have[s] = 1; }); });
    Object.keys(FX.labels.script).forEach(function (s) { if (have[s]) out[s] = FX.labels.script[s]; });
    return out;
  }

  function currentCard(c, l, f) {
    var FX = fonts();
    var card = c.h('<section class="sf-current" aria-label="Font of the selected text"></section>');
    if (!f) {
      card.innerHTML = '<p class="sf-note">This text uses <b>' + esc(l.font) + '</b>, which is not in the library. Pick a font below to replace it.</p>';
      return card;
    }
    /* The card folds to its first line (the list gets the room): Font options opens the rest. */
    card.innerHTML = '<div class="sf-cur-head"><div><span class="sf-cur-name">' + esc(f.family) + '</span><small>' + esc(metaLine(f)) + '</small></div>' +
      '<button type="button" class="btn btn-ghost btn-sm sf-cur-more" aria-expanded="' + !!state.cardOpen + '">' + (state.cardOpen ? 'Hide options' : 'Font options') + '</button></div>' +
      '<div class="sf-cur-weight" data-le-help="fonts.weight"></div><div class="sf-pairs" hidden><span class="sf-label" data-le-help="fonts.pairs">Goes well with</span><div class="sf-pair-list"></div></div>' +
      '<div class="sf-cur-save"></div>';
    card.classList.toggle('is-open', !!state.cardOpen);
    var more = card.querySelector('.sf-cur-more');
    more.onclick = function () {
      state.cardOpen = !state.cardOpen;
      card.classList.toggle('is-open', state.cardOpen);
      more.setAttribute('aria-expanded', String(state.cardOpen));
      more.textContent = state.cardOpen ? 'Hide options' : 'Font options';
    };
    var name = card.querySelector('.sf-cur-name');
    name.style.fontFamily = FX.css(f.family);
    FX.load(f.family, { weights: [l.weight || 400], text: f.family }).then(function () { name.classList.add('is-ready'); }, function () {});
    var wbox = card.querySelector('.sf-cur-weight');
    if (f.wght) {
      wbox.appendChild(c.ui.slider({
        label: 'Weight', min: f.wght[0], max: f.wght[1], step: 10, value: weightFor(f, l.weight || 400), reset: weightFor(f, 400),
        onInput: function (v, key) { c.patch(textIds(c), { weight: Math.round(v) }, key); }
      }));
    } else if (f.weights.length > 1) {
      var WN = { 100: 'Thin', 200: 'Extra light', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'Semibold', 700: 'Bold', 800: 'Extra bold', 900: 'Black' };
      wbox.appendChild(c.ui.seg(f.weights.map(function (w) { return [w, WN[w] || String(w)]; }), weightFor(f, l.weight || 400), function (w) { c.patch(textIds(c), { weight: w }); }, 'sx-seg-sm'));
    } else wbox.remove();
    var pairs = FX.pairs(f.family);
    if (pairs.length) {
      var pl = card.querySelector('.sf-pairs');
      pl.hidden = false;
      pairs.forEach(function (p) {
        var b = c.h('<button type="button" class="sf-pair">' + esc(p) + '</button>');
        paintName(b, p);
        b.onclick = function () { apply(c, p); };
        pl.querySelector('.sf-pair-list').appendChild(b);
      });
    }
    var sv = card.querySelector('.sf-cur-save');
    FX.isOffline(f.family).then(function (yes) {
      if (yes) {
        sv.innerHTML = '<span class="sf-ok">' + c.ic('check') + ' Saved on this device</span><button type="button" class="btn btn-ghost btn-sm">Remove</button>';
        sv.querySelector('button').onclick = function () { removeTarget(c, f.family); };
      } else {
        sv.innerHTML = '<button type="button" class="btn btn-ghost btn-sm" data-le-help="fonts.offline" data-le-help-at="inline">Keep this font on this device · ' + esc(FX.fmt(f.bytes)) + '</button><small class="sf-cur-offline">So it also works with no internet.</small><small>' + esc(f.license === 'Apache-2.0' ? 'Apache 2.0' : 'Open Font License') + ', free for commercial use</small>';
        sv.querySelector('button').onclick = function (e) { saveTarget(c, f.family, e.currentTarget); };
      }
    });
    return card;
  }

  function savedPanel(c, box, set) {
    var FX = fonts();
    var cols = FX.collections();
    var byId = {};
    cols.forEach(function (x) { byId[x.id] = x; });
    var wrap = c.h('<section class="sf-save" aria-label="Save fonts for offline"><p class="sf-note" data-le-help="fonts.saved">Fonts download when you use them, and fonts in your saved designs are kept on this device automatically. Save more here to have them with no connection.</p><div class="sf-save-list"></div></section>');
    var listEl = wrap.querySelector('.sf-save-list');
    function line(title, sub, target, fams, bytes) {
      var savedAll = fams.length && fams.every(function (f) { return set[f]; });
      var n = c.h('<div class="sf-save-row"><div><b>' + esc(title) + '</b><small>' + esc(sub) + '</small></div></div>');
      var b = c.h(savedAll ? '<button type="button" class="btn btn-ghost btn-sm">Remove</button>' : '<button type="button" class="btn btn-sm">Save · ' + esc(FX.fmt(bytes)) + '</button>');
      b.onclick = function (e) { if (savedAll) removeTarget(c, target); else saveTarget(c, target, e.currentTarget); };
      n.appendChild(b);
      listEl.appendChild(n);
      return n;
    }
    var df = designFamilies(c);
    if (df.length) {
      var db = df.reduce(function (a, f) { var m = FX.find(f); return a + ((m && m.bytes) || 0); }, 0);
      line('This design', df.length === 1 ? df[0] : df.length + ' fonts', df, df, db);
    }
    if (byId.originals) line(byId.originals.name, byId.originals.families.length + ' fonts', 'originals', byId.originals.families, byId.originals.bytes);
    if (byId.essentials) line('Essentials', byId.essentials.families.length + ' popular fonts', 'essentials', byId.essentials.families, byId.essentials.bytes);
    /* A language or a feel, chosen from one menu. */
    var pickRow = c.h('<div class="sf-save-row"><label class="sf-select"><span class="sr-only">Collection</span><select aria-label="Collection to save"></select></label></div>');
    var sel = pickRow.querySelector('select');
    var groups = [['A language', 'script-'], ['A feel', 'feel-'], ['A style', 'style-']];
    groups.forEach(function (g) {
      var og = document.createElement('optgroup');
      og.label = g[0];
      cols.filter(function (x) { return x.id.indexOf(g[1]) === 0 && x.id !== 'script-latin'; }).forEach(function (x) {
        var o = document.createElement('option');
        o.value = x.id;
        o.textContent = x.name + ' (' + x.families.length + ', ' + FX.fmt(x.bytes) + ')';
        og.appendChild(o);
      });
      sel.appendChild(og);
    });
    var go = c.h('<button type="button" class="btn btn-sm">Save</button>');
    go.onclick = function (e) { saveTarget(c, sel.value, e.currentTarget); };
    pickRow.appendChild(go);
    listEl.appendChild(pickRow);
    var everything = FX.list().filter(function (f) { return !f.cjk; });
    line('Everything', everything.length + ' fonts', 'all', everything.map(function (f) { return f.family; }), everything.reduce(function (a, f) { return a + (f.bytes || 0); }, 0));
    var n = Object.keys(set).length;
    if (n) {
      var rm = c.h('<div class="sf-save-row"><div><b>' + n + (n === 1 ? ' font' : ' fonts') + ' saved</b><small>Listed below. Each one is also in Storage with its size.</small></div><button type="button" class="btn btn-ghost btn-sm">Remove all</button></div>');
      rm.querySelector('button').onclick = function () { removeTarget(c, Object.keys(set)); };
      listEl.appendChild(rm);
    }
    box.appendChild(wrap);
  }

  P.fonts = {
    title: 'Fonts', eyebrow: 'Font library', select: true,
    /* Phone: with text selected the sheet opens at half, so a font tried from the list shows on the words above it; a drag up
       on the list gives it the whole sheet. With nothing selected (a font picked adds new text) it opens at full. */
    sheet: function (c) { return textIds(c).length ? 'half' : 'full'; },
    render: function (c, body) { render(c, body); },
    close: function (c) { cancelPreview(c); }
  };
  window.LEStudioFonts = { apply: apply, preview: previewFont, cancel: cancelPreview, prepare: prepareAll, previewing: function () { return pv ? pv.fam : null; }, names: function () { return JSON.parse(JSON.stringify(NAMES)); } };
})();
