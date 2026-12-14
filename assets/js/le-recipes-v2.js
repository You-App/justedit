/* JustEdit recipes, format 2.0: Expert looks (docs/FORMAT-WORKFLOW.md, "Version 2.0").
   A 2.0 recipe carries an `fx` list: plain effect entries as in layer.fx (type, on, amount, blend, mask, p). Nothing in it
   runs: this file checks the shape (types, sizes, forbidden keys, no markup) and the effect registry checks every entry
   against its effect's schema before anything is drawn (LE.recipes2.resolve). An effect this build does not know is kept
   in the file, reported, and never drawn.
   Loaded by the recipes page and, in the studio, with the Recipes module. It teaches LE.recipes.validate, encodeLink,
   decodeLink, find and LE.userRecipes about 2.0; 1.x files take exactly the path they took before. */
(function () {
  'use strict';
  var LE = window.LE;
  if (!LE || !LE.recipes || LE.recipes2) return;
  var R = LE.recipes, U = LE.userRecipes;
  var v1 = R.validate, encode1 = R.encodeLink, decode1 = R.decodeLink, find1 = R.find;
  var LIMITS = { fx: 32, parts: 8, keys: 48, list: 512, data: 4096, string: 120, depth: 5, fxChars: 200000, lutChars: 1000000, luts: 2 };
  var BLENDS = ['normal', 'multiply', 'screen', 'overlay', 'soft-light', 'hard-light', 'darken', 'lighten', 'difference', 'color', 'luminosity'];
  /* Mask parts that resolve on each photo. A painted mask (`asset`) belongs to one photo and is left out. */
  var MASK = {
    linear: ['x0', 'y0', 'x1', 'y1'], radial: ['cx', 'cy', 'rx', 'ry', 'rotation'], luma: ['min', 'max', 'soft'], color: ['h', 's', 'l', 'range', 'soft'],
    subject: [], depth: ['near', 'far', 'soft'], face: [], segment: []
  };
  var FACE = ['skin', 'eyes', 'lips', 'teeth', 'brows', 'under-eyes'], SEGMENT = ['person', 'hair', 'skin', 'clothes', 'background'];
  var MAP_OF = { depth: 'depth', face: 'face', segment: 'segments' };
  var LUT = /^data:(text\/plain|application\/octet-stream);base64,[A-Za-z0-9+/=]+$/;
  var NEUTRAL = { operation: 'contrast', parameters: { value: 0 } };
  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function clone(v) { return v == null ? v : JSON.parse(JSON.stringify(v)); }
  function fail(msg) { return { ok: false, errors: [msg], warnings: [] }; }
  function versionOf(data) {
    var ver = typeof data.version === 'number' ? (data.version % 1 ? String(data.version) : data.version + '.0') : String(data.version || '');
    var m = /^(\d+)\.\d+$/.exec(ver);
    return m ? Number(m[1]) : 0;
  }
  function isV2(wf) { return isObj(wf) && versionOf(wf) === 2; }

  /* ---------- Shape checks (no registry needed) ---------- */
  function cleanData(v, depth, st, path) {
    if (v === null || typeof v === 'boolean') return v;
    if (typeof v === 'number') { if (!isFinite(v)) throw new Error(path + ' is not a number.'); return v; }
    if (typeof v === 'string') {
      if (v.slice(0, 5) === 'data:') {
        if (!LUT.test(v) || v.length > LIMITS.lutChars || ++st.luts > LIMITS.luts) throw new Error(path + ': a recipe can carry up to ' + LIMITS.luts + ' small LUT files as text, and nothing else.');
        return v;
      }
      if (v.length > LIMITS.string) throw new Error(path + ' is too long.');
      return v;
    }
    if (depth > LIMITS.depth) throw new Error(path + ' is nested too deeply.');
    if (Array.isArray(v)) {
      var flat = v.every(isNum);
      if (v.length > (flat ? LIMITS.data : LIMITS.list)) throw new Error(path + ' has too many values.');
      return flat ? v.slice() : v.map(function (x, i) { return cleanData(x, depth + 1, st, path + '/' + i); });
    }
    if (isObj(v)) {
      var keys = Object.keys(v), out = {};
      if (keys.length > LIMITS.keys) throw new Error(path + ' has too many settings.');
      keys.forEach(function (k) {
        if (!/^[a-zA-Z][\w]{0,31}$/.test(k)) throw new Error(path + ': "' + k.slice(0, 20) + '" is not a setting name.');
        out[k] = cleanData(v[k], depth + 1, st, path + '/' + k);
      });
      return out;
    }
    throw new Error(path + ' is not plain data.');
  }
  function cleanMask(mask, path, warnings) {
    if (mask == null) return null;
    if (!isObj(mask) || !Array.isArray(mask.parts)) throw new Error(path + ' is not a mask.');
    if (mask.parts.length > LIMITS.parts) throw new Error(path + ' has more than ' + LIMITS.parts + ' parts.');
    var parts = [];
    mask.parts.forEach(function (src, i) {
      var pp = path + '/parts/' + i;
      if (!isObj(src) || typeof src.kind !== 'string') throw new Error(pp + ' is not a mask part.');
      if (src.kind === 'asset') { warnings.push('A painted mask was left out: it belongs to one photo.'); return; }
      if (!own(MASK, src.kind)) throw new Error(pp + ': unknown mask kind.');
      var o = { kind: src.kind, mode: src.mode === 'subtract' || src.mode === 'intersect' ? src.mode : 'add', invert: src.invert === true };
      ['feather', 'density', 'blur'].concat(MASK[src.kind]).forEach(function (k) {
        if (src[k] == null) return;
        if (!isNum(src[k])) throw new Error(pp + '/' + k + ' is not a number.');
        o[k] = src[k];
      });
      if (src.kind === 'face') { if (FACE.indexOf(src.part) < 0) throw new Error(pp + '/part is one of ' + FACE.join(', ') + '.'); o.part = src.part; }
      if (src.kind === 'segment') { if (SEGMENT.indexOf(src.class) < 0) throw new Error(pp + '/class is one of ' + SEGMENT.join(', ') + '.'); o.class = src.class; }
      parts.push(o);
    });
    var out = { on: mask.on !== false, invert: mask.invert === true, parts: parts };
    return parts.length || out.invert ? out : null;
  }
  function cleanEntry(e, i, st, warnings) {
    var path = 'Effect ' + (i + 1);
    if (!isObj(e)) throw new Error(path + ' is not an effect entry.');
    if (typeof e.type !== 'string' || !/^[a-z][a-z0-9.-]{1,39}$/.test(e.type)) throw new Error(path + ' has no readable type.');
    if (e.on != null && typeof e.on !== 'boolean') throw new Error(path + ': "on" is true or false.');
    if (e.amount != null && (!isNum(e.amount) || e.amount < 0 || e.amount > 1)) throw new Error(path + ': "amount" is a number from 0 to 1.');
    if (e.blend != null && BLENDS.indexOf(e.blend) < 0) throw new Error(path + ': unknown blend.');
    if (e.p != null && !isObj(e.p)) throw new Error(path + ': "p" is an object of settings.');
    var out = { type: e.type, on: e.on !== false, amount: e.amount == null ? 1 : e.amount, blend: e.blend || 'normal', mask: cleanMask(e.mask, path + '/mask', warnings), p: cleanData(e.p || {}, 0, st, path + '/p') };
    Object.keys(e).forEach(function (k) { if (['id', 'type', 'on', 'amount', 'blend', 'mask', 'p'].indexOf(k) < 0) warnings.push(path + ': "' + k.slice(0, 20) + '" is not an entry field; left out.'); });
    return out;
  }
  function validate2(data) {
    /* Everything 1.x checks (size, depth, forbidden keys, markup in any string, metadata, steps, strength, export) through the 1.x validator. */
    var shell = {};
    Object.keys(data).forEach(function (k) { shell[k] = data[k]; });
    shell.version = '1.1';
    var hasSteps = Array.isArray(data.steps) && data.steps.length > 0;
    if (data.steps != null && !Array.isArray(data.steps)) return fail('steps must be a list.');
    if (!hasSteps) shell.steps = [NEUTRAL];
    var v = v1(shell);
    if (!v.ok) return v;
    if (!Array.isArray(data.fx) || !data.fx.length) return fail('This recipe has no effects.');
    if (data.fx.length > LIMITS.fx) return fail('This recipe has more than ' + LIMITS.fx + ' effects.');
    var warnings = (v.warnings || []).slice(), st = { luts: 0 }, fx;
    try { fx = data.fx.map(function (e, i) { return cleanEntry(e, i, st, warnings); }); } catch (err) { return fail(err.message); }
    var chars = JSON.stringify(fx, function (k, x) { return typeof x === 'string' && x.slice(0, 5) === 'data:' ? '' : x; }).length;
    if (chars > LIMITS.fxChars) return fail('This recipe is too large.');
    var w = v.workflow;
    return { ok: true, errors: [], warnings: warnings, workflow: {
      format: w.format, version: '2.0', metadata: w.metadata,
      compatibility: { minimumEditorVersion: '2.0', mobileSupported: !(w.compatibility && w.compatibility.mobileSupported === false) },
      parameters: w.parameters, steps: hasSteps ? w.steps : [], fx: fx, export: w.export
    } };
  }
  function validate(input) {
    var r = LE.files ? LE.files.readJson(input, 'recipe', { bytes: R.limits.bytes }) : null;
    return r && r.ok && versionOf(r.data) === 2 ? validate2(r.data) : v1(input);
  }

  /* ---------- Registry check: nothing is drawn before this (needs LE.fx) ----------
     → { entries, inert: [{ index, type }], luts: [{ entry, key, uri }], maps: ['depth', …], notes: [plain sentences] } */
  function resolve(wf, FX) {
    var out = { entries: [], inert: [], luts: [], maps: [], notes: [] };
    (wf && wf.fx || []).forEach(function (src, i) {
      var def = FX.get(src.type);
      if (!def) { out.inert.push({ index: i, type: src.type }); return; }
      var e = clone(src), at = out.entries.length;
      Object.keys(e.p || {}).forEach(function (k) {
        if (typeof e.p[k] !== 'string' || e.p[k].slice(0, 5) !== 'data:') return;
        if (def.params[k] && def.params[k].type === 'lut') out.luts.push({ entry: at, key: k, uri: e.p[k] });
        else out.notes.push(def.name + ': embedded data is only read for a LUT; it was left out.');
        e.p[k] = null;
      });
      var r = FX.validate(e, '/fx/' + i);
      if (!r.ok) { out.inert.push({ index: i, type: src.type }); return; }
      delete r.entry.id;
      out.entries.push(r.entry);
      ((r.entry.mask && r.entry.mask.parts) || []).forEach(function (p) { var m = MAP_OF[p.kind]; if (m && out.maps.indexOf(m) < 0) out.maps.push(m); });
    });
    if (out.inert.length) out.notes.push(out.inert.length === 1 ? 'One effect (' + out.inert[0].type + ') is not known to this JustEdit and was left out.' : out.inert.length + ' effects are not known to this JustEdit and were left out.');
    return out;
  }
  /* The entries of a mask that needs `map` ('depth', 'face', 'segments'). */
  function needsMap(entry, map) { return ((entry.mask && entry.mask.parts) || []).some(function (p) { return MAP_OF[p.kind] === map; }); }
  /* Strength (0–100) is one amount that scales every entry's own amount. */
  function scale(entries, strength) {
    var s = Math.max(0, Math.min(100, isNum(strength) ? strength : 100)) / 100;
    return entries.map(function (e) { var c = clone(e); c.amount = Math.round(Math.max(0, Math.min(1, (isNum(e.amount) ? e.amount : 1) * s)) * 10000) / 10000; return c; });
  }
  /* A layer's effect stack as recipe entries: ids dropped, painted masks left out (noted). */
  function fromStack(stack, notes) {
    var st = { luts: 0 }, out = [];
    (stack || []).slice(0, LIMITS.fx).forEach(function (e, i) {
      var w = [];
      try { out.push(cleanEntry(e, i, st, w)); } catch (err) { if (notes) notes.push(err.message); }
      if (notes && w.some(function (m) { return /painted mask/.test(m); }) && notes.indexOf('Painted masks were left out: they belong to one photo.') < 0) notes.push('Painted masks were left out: they belong to one photo.');
    });
    return out;
  }

  /* ---------- Share links: the same payload as 1.x (z = deflate-raw, j = plain; base64url) ---------- */
  function b64url(bytes) {
    var bin = '';
    for (var i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unb64url(str) {
    var s = str.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var bin = atob(s), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function pipe(bytes, transform, cap) {
    var reader = new Blob([bytes]).stream().pipeThrough(transform).getReader(), chunks = [], total = 0;
    function next() {
      return reader.read().then(function (r) {
        if (r.done) { var out = new Uint8Array(total), at = 0; chunks.forEach(function (c) { out.set(c, at); at += c.length; }); return out; }
        total += r.value.length;
        if (cap && total > cap) { reader.cancel().catch(function () {}); throw new Error('This recipe link is too large.'); }
        chunks.push(r.value);
        return next();
      });
    }
    return next();
  }
  function encodeLink(workflow, opts) {
    if (!isV2(workflow)) return encode1(workflow, opts);
    opts = opts || {};
    var v = validate(workflow);
    if (!v.ok) return Promise.reject(new Error(v.errors[0]));
    var bytes = new TextEncoder().encode(JSON.stringify(v.workflow));
    var make = (R.canCompressLinks() && opts.compress !== false) ? pipe(bytes, new CompressionStream('deflate-raw')).then(function (z) { return 'z' + b64url(z); }) : Promise.resolve('j' + b64url(bytes));
    return make.then(function (payload) {
      if (payload.length > R.limits.linkChars) throw new Error('This recipe is too large for a link. Share the recipe file instead.');
      var base = opts.base;
      if (!base) { var root = document.documentElement.getAttribute('data-root') || './'; try { base = new URL(root, location.href).href + 'recipes/'; } catch (e) { base = location.origin + '/recipes/'; } }
      return { payload: payload, fragment: 'r=' + payload, url: base + '#r=' + payload, compressed: payload.charAt(0) === 'z' };
    });
  }
  function decodeLink(text) {
    return decode1(text).then(function (r) {
      if (r.ok || !/newer JustEdit/.test((r.errors || [])[0] || '')) return r;
      var payload = R.linkPayload(text), bytes;
      try { bytes = unb64url(payload.slice(1)); } catch (e) { return r; }
      var raw = payload.charAt(0) === 'j' ? Promise.resolve(bytes) : pipe(bytes, new DecompressionStream('deflate-raw'), R.limits.linkBytes);
      return raw.then(function (out) { return validate(new TextDecoder('utf-8', { fatal: true }).decode(out)); }).catch(function () { return r; });
    });
  }

  /* ---------- Recipes saved on this device: 2.0 files have their own list, so an older page never rewrites them ---------- */
  var KEY2 = 'le-user-recipes-2', MAX2 = 40;
  function raw2() { try { var l = JSON.parse(localStorage.getItem(KEY2) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
  function all2() {
    var seen = {};
    return raw2().map(function (r) { var v = isV2(r) ? validate2(r) : null; return v && v.ok ? v.workflow : null; }).filter(function (r) { if (!r || seen[r.metadata.id]) return false; seen[r.metadata.id] = 1; return true; });
  }
  function write2(list) {
    try { localStorage.setItem(KEY2, JSON.stringify(list.slice(0, MAX2))); } catch (e) { throw new Error(LE.safe && !LE.safe.isQuota(e) ? 'This browser is not saving recipes right now. Private windows and blocked site data do that.' : 'This device has no room left for more recipes. Delete one and try again.'); }
  }
  if (U) {
    var all1 = U.all, save1 = U.save, remove1 = U.remove, free1 = U.freeId;
    var only1 = function () { var o = Object.create(U); o.all = all1; return o; };
    U.all = function () { return all2().concat(all1.call(U)); };
    U.save = function (workflow) {
      if (!isV2(workflow)) return save1.call(only1(), workflow);
      var v = validate(workflow);
      if (!v.ok) throw new Error(v.errors[0] || 'That is not a valid recipe.');
      write2([v.workflow].concat(all2().filter(function (r) { return r.metadata.id !== v.workflow.metadata.id; })));
      return v.workflow;
    };
    U.remove = function (id) {
      var a = all2(), next = a.filter(function (r) { return r.metadata.id !== id; });
      if (next.length !== a.length) { write2(next); return true; }
      return remove1.call(only1(), id);
    };
    U.freeId = function (name) {
      var id = free1.call(U, name), base = id.replace(/-\d+$/, ''), n = 2;
      while (BUILTINS.some(function (b) { return b.metadata.id === id; })) id = base + '-' + (n++);
      return id;
    };
  }

  /* ---------- Built-in Expert looks: data that points at the effect packs' own presets ----------
     The values are LE.fx.grade.presets and LE.fx.creative.presets; `fill` copies them in once the renderer is there. */
  function look(id, pack, preset, name, category, cover, strength, description, tags) {
    return { format: 'justedit-recipe', version: '2.0', expert: { pack: pack, preset: preset },
      metadata: { id: id, name: name, description: description, author: 'JustEdit', category: category, difficulty: 'intermediate', tags: tags, license: 'Free to use and share', cover: cover },
      compatibility: { minimumEditorVersion: '2.0', mobileSupported: true },
      parameters: [{ id: 'intensity', label: 'Strength', type: 'slider', min: 0, max: 100, default: strength }], steps: [], fx: [], export: { format: 'jpeg', quality: 90 } };
  }
  var BUILTINS = [
    look('x-teal-orange', 'grade', 'teal-orange', 'Teal and orange', 'film', 'travel-05', 85, 'Blockbuster complementary grade: teal shadows, warm skin and highlights.', ['cinema', 'teal', 'orange']),
    look('x-filmic-fade', 'grade', 'filmic-fade', 'Filmic fade', 'film', 'street-03', 90, 'Lifted matte blacks, soft roll-off, muted colour, warm highlights.', ['matte', 'film', 'soft']),
    look('x-cool-cinematic', 'grade', 'cool-cinematic', 'Cool cinematic', 'film', 'arch-03', 85, 'Desaturated steel blues, deep shadows, restrained highlights.', ['cinema', 'cool', 'blue']),
    look('x-noir', 'grade', 'noir', 'Noir', 'bw', 'people-06', 100, 'Contrasty black and white with deep blacks.', ['black and white', 'contrast']),
    look('x-35mm-print', 'creative', '35mm-print', '35 mm print', 'film', 'people-08', 90, 'Colour negative printed on paper: gentle contrast, lifted warm blacks, halation on highlights, fine grain.', ['film', 'grain', 'halation']),
    look('x-night-neon', 'creative', 'night-neon', 'Night neon', 'social', 'street-03', 85, 'City lights that bloom, streak and fringe, with cool shadows and grain.', ['night', 'neon', 'bloom']),
    look('x-faded-summer', 'creative', 'faded-summer', 'Faded summer', 'film', 'garden-05', 85, 'Warm, washed-out holiday print with a light leak from the edge.', ['warm', 'faded', 'light leak']),
    look('x-crisp-landscape', 'creative', 'crisp-landscape', 'Crisp landscape', 'landscape', 'nature-02', 80, 'Haze removed, structure and texture brought out, sharpened for screens.', ['landscape', 'sharp', 'dehaze'])
  ];
  /* The thirty premium looks (le-looks.js): each is a built-in Expert look "pro-<id>", filled from LE.looks. Order-independent:
     whichever of the two files arrives second adds them. */
  var LOOK_CAT = { portrait: 'portrait', scene: 'landscape', product: 'product' };
  function addLooks(LK) {
    if (!LK || !LK.list || addLooks.done) return;
    addLooks.done = true;
    LK.list().forEach(function (l) {
      var wf = look(LK.recipeId(l.id), 'looks', l.id, l.name, l.id === 'silver-gelatin' ? 'bw' : LOOK_CAT[l.group] || 'film', l.cover, l.strength, l.summary, l.tags.slice(0, 6));
      if (!BUILTINS.some(function (b) { return b.metadata.id === wf.metadata.id; })) BUILTINS.push(wf);
    });
  }
  var filled = {};
  function presetFx(FX, src) {
    if (src.pack === 'looks') return LE.looks && LE.looks.has(src.preset) ? LE.looks.entries(src.preset, { strength: 100 }) : null;
    if (src.pack === 'grade') { var g = ((FX.grade && FX.grade.presets) || []).filter(function (x) { return x.id === src.preset; })[0]; return g ? g.fx : null; }
    var c = FX.creative && FX.creative.presets && own(FX.creative.presets, src.preset) ? FX.creative.presets[src.preset] : null;
    return c ? c.fx : null;
  }
  /* A recipe ready to apply, share or download: a built-in look gets its entries from the packs (the renderer is loaded for it). */
  function fill(wf) {
    if (!wf || !wf.expert || (wf.fx && wf.fx.length)) return Promise.resolve(wf);
    var id = wf.metadata.id;
    if (filled[id]) return Promise.resolve(filled[id]);
    if (!LE.fxBoot) return Promise.reject(new Error('Open this look in the studio to use it.'));
    return LE.fxBoot.load().then(function (FX) {
      var fx = presetFx(FX, wf.expert);
      if (!fx) throw new Error('This look is not available in this JustEdit.');
      var copy = clone(wf);
      delete copy.expert;
      copy.fx = fx.map(function (e) { var r = FX.validate(e).entry; delete r.id; return r; });
      var v = validate2(copy);
      if (!v.ok) throw new Error(v.errors[0]);
      filled[id] = v.workflow;
      return v.workflow;
    });
  }
  R.find = function (id) {
    for (var i = 0; i < BUILTINS.length; i++) if (BUILTINS[i].metadata.id === id) return filled[id] || BUILTINS[i];
    return find1.call(R, id);
  };
  var builtin1 = R.isBuiltin;
  R.isBuiltin = function (id) { return BUILTINS.some(function (b) { return b.metadata.id === id; }) || builtin1.call(R, id); };
  R.validate = validate;
  R.encodeLink = encodeLink;
  R.decodeLink = decodeLink;

  /* Ready-made look cards (scripts/look-samples.js, docs/LOADING.md "Ready-made tiles"): each built-in look on a sample
     photo, assets/photos/looks/<id>.webp (180 x 135) and @2x. Entry: [pictures hash, sample id
     (assets/photos/collage/small/<id>.webp), average colour, source hash of the look]. The Looks page and the studio's
     Recipes panel show them before a photo is open. */
  /* lookpics:start */
  var LOOK_PICS = {
    "cinematic-portrait": ["b54422e0","travel-05","986f4b","3fcd68a0"],
    "soft-wedding": ["ca504654","street-03","6f6765","bc53de4f"],
    "golden-hour": ["ae1dbdbc","nature-02","785f47","984a3c9e"],
    "soft-skin": ["a2f3ea2c","garden-05","886a57","a3a4d253"],
    "crisp-headshot": ["537f56b2","arch-03","998f29","f14ff75d"],
    "clean-product": ["faf31879","people-07","a79e91","5fdea229"],
    "white-sweep": ["6321ee35","travel-05","ab856d","5e7b457f"],
    "ecommerce-export": ["96f83a15","street-03","5b575a","7cf38205"],
    "fresh-food": ["59f3ab99","nature-02","656567","803d58f3"],
    "moody-table": ["aadc2380","garden-05","735849","9e29536b"],
    "vivid-landscape": ["d8132eb4","arch-03","a8a02e","2921bdd6"],
    "blue-hour": ["b8fa52cb","people-07","898c8c","690b8384"],
    "misty-morning": ["e4c3f87d","travel-05","917d72","6d0657a2"],
    "vintage-film": ["deaef755","street-03","615e50","6ff92b22"],
    "warm-negative": ["e5773d17","nature-02","64645f","a30a0481"],
    "teal-orange": ["def9239d","garden-05","695a4a","d50e68c1"],
    "instant-fade": ["d55953ea","arch-03","8e8128","ab0c6a2c"],
    "classic-bw": ["8bf0d12e","people-07","969696","c0bbcb30"],
    "noir": ["a68dc7fa","travel-05","5b5b5b","1c424078"],
    "silver-matte": ["88fbba77","street-03","5c6168","9caa404e"],
    "sepia-print": ["bb6d0785","nature-02","69553f","f37c8f72"],
    "feed-pop": ["86ed19ca","garden-05","806153","2784e1ba"],
    "pastel-dream": ["8f76bd08","arch-03","9a8b3a","d9374274"],
    "clean-scan": ["6cc51141","people-07","b2aea6","3d23ae97"],
    "whiteboard": ["d0565d85","travel-05","af7a5b","edd1b5f0"],
    "crisp-receipt": ["a58b62c1","street-03","5b5b5b","8c9fb79b"],
    "teal-dream": ["bc9f3ca5","nature-02","2c5886","163024a3"],
    "subway-gold": ["ae05cb85","garden-05","81512e","8ced1d02"],
    "press-print": ["39df3d1d","arch-03","737b29","512c424e"],
    "velvet-night": ["8f272fe6","people-07","72797b","3dab4869"],
    "amber-glow": ["6c75437e","travel-05","bd814c","0285584c"],
    "autumn-ember": ["4e82ba32","street-03","4b433d","86d159a2"],
    "frost-light": ["bcfb3ee1","nature-02","3f6998","8cda93ea"],
    "bleach-steel": ["ebd69dfd","garden-05","5c5656","23f2978a"],
    "colour-fix": ["e3d91863","arch-03","a69920","5e31e483"],
    "moss-matte": ["29ef7e26","people-07","a09d7f","75fb8356"],
    "ivory-vows": ["e052819e","travel-05","b89178","75ce83f7"],
    "garden-film": ["855bb759","street-03","626256","44a2dcb5"],
    "candlelit-vows": ["a71d93ad","nature-02","575454","614112ce"],
    "hearth-glow": ["5791ecf9","garden-05","967358","818006bd"],
    "supper-candles": ["28787867","arch-03","a79c2c","cb69ec10"],
    "winter-card": ["52a31b72","people-07","a19885","52ec77fa"],
    "alpine-clear": ["2aefd93d","travel-05","9c7863","9bfb646d"],
    "still-water": ["2f06b00b","street-03","515b68","ebc6ffdd"],
    "dusk-reflection": ["c28468bf","nature-02","4c4c5b","029f698f"],
    "clean-boardroom": ["680b4598","garden-05","7a645b","1afc74b8"],
    "executive-headshot": ["2061eb88","arch-03","998d25","8425cb09"],
    "quiet-authority": ["b0c95481","people-07","8f8e89","e926a256"],
    "afterglow": ["c23c9d5d","travel-05","a17860","e8538280"],
    "champagne-gold": ["70e594d1","street-03","6b5544","a84e6a6f"],
    "string-lights": ["be45ecbe","nature-02","797d84","258b1e23"],
    "golden-afternoon": ["185971ec","garden-05","a9866a","1b2b7b65"],
    "soft-keepsake": ["fa33ba2e","arch-03","978b2d","5f830dae"],
    "true-colour-day": ["84612f01","people-07","a79d8e","74550df7"],
    "x-teal-orange": ["9eab5cb3","travel-05","97735a","1011b441"],
    "x-filmic-fade": ["ffc90011","street-03","635e60","2d5de277"],
    "x-cool-cinematic": ["e443b129","nature-02","4d5765","1011b441"],
    "x-noir": ["05cb35a1","garden-05","6f6f6f","3699f726"],
    "x-35mm-print": ["1875d535","arch-03","978730","2d5de277"],
    "x-night-neon": ["3812f4de","people-07","baaab1","1011b441"],
    "x-faded-summer": ["ac60ce2f","travel-05","a88067","1011b441"],
    "x-crisp-landscape": ["63764ff1","street-03","585558","5b7d6b49"],
    "pro-luminous-skin": ["1f07efcc","nature-02","606268","1011b441"],
    "pro-editorial-matte": ["d514422c","garden-05","796860","2d5de277"],
    "pro-window-light": ["69077e93","arch-03","8e852a","1011b441"],
    "pro-chiaroscuro": ["7c99b7bb","people-07","82745c","2d5de277"],
    "pro-high-key-studio": ["69561429","travel-05","b28e7c","1011b441"],
    "pro-silver-gelatin": ["04c304ee","street-03","535250","3699f726"],
    "pro-golden-skin": ["5c38b431","nature-02","5f5b5b","5b7d6b49"],
    "pro-cover-crisp": ["4e6b9978","garden-05","7b6255","1011b441"],
    "pro-cinematic-portrait": ["60fabc66","arch-03","8e7f34","1011b441"],
    "pro-clamshell-drama": ["210969fa","people-07","9d9384","1011b441"],
    "pro-late-sun": ["72cdb6d1","travel-05","b07c53","1011b441"],
    "pro-teal-amber": ["793966b4","street-03","575554","1011b441"],
    "pro-nordic-muted": ["8f6b4247","nature-02","5c616b","2d5de277"],
    "pro-moody-forest": ["109f885f","garden-05","6d5a52","1011b441"],
    "pro-blue-hour": ["dddbb7df","arch-03","878028","1011b441"],
    "pro-desert-warmth": ["b95e0819","people-07","ad9980","1011b441"],
    "pro-morning-mist": ["26ff3756","travel-05","b2998c","1011b441"],
    "pro-vivid-voyage": ["786472e7","street-03","555356","5b7d6b49"],
    "pro-neon-nocturne": ["b578c842","nature-02","494d66","1011b441"],
    "pro-classic-print": ["e4519d49","garden-05","806459","2d5de277"],
    "pro-pure-white": ["d2efde6c","arch-03","9f9624","2d5de277"],
    "pro-noir-luxe": ["f74be57e","people-07","8c8273","2d5de277"],
    "pro-clean-commerce": ["9cc34034","travel-05","9d7760","1011b441"],
    "pro-harvest-table": ["505396d5","street-03","60544e","1011b441"],
    "pro-brilliant-facet": ["b63e22e6","nature-02","454e57","1011b441"],
    "pro-powder-pastel": ["72e0c65e","garden-05","8f776b","1011b441"],
    "pro-cool-steel": ["42f97737","arch-03","85844c","1011b441"],
    "pro-ice-fresh": ["f14a2221","people-07","a39b91","1011b441"],
    "pro-true-colour": ["2f77473e","travel-05","9a755e","3699f726"],
    "pro-airy-lifestyle": ["7753c490","street-03","766c68","1011b441"]
  };
  /* lookpics:end */
  LE.recipes2 = {
    lookPics: LOOK_PICS,
    version: '2.0', limits: LIMITS, builtins: BUILTINS, isV2: isV2, validate: validate, resolve: resolve, needsMap: needsMap, scale: scale,
    fromStack: fromStack, fill: fill, encodeLink: encodeLink, decodeLink: decodeLink, addLooks: addLooks,
    /* Text for the file of a look that carries LUT ids: nothing here; the studio embeds them (LEStudioRecipes.saveLook). */
    effectLabel: function (type) { var d = LE.fx && LE.fx.get ? LE.fx.get(type) : null; return d ? d.name : String(type).replace(/[.-]+/g, ' ').replace(/^\w/, function (c) { return c.toUpperCase(); }); }
  };
  if (LE.looks) addLooks(LE.looks);
})();
