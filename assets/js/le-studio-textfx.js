/* JustEdit studio: Poster type (Effects → a selected text) and "Put text behind subject". Loaded on demand (module
   "textfx" in le-studio-lazy.js) when the Effects panel draws a text layer, or for the textBehind command.

   Poster type edits layer.tfx (drawn by le-text-fx.js): a bend (flag, wave, arch, valley, bulge, rise), fit each line to
   the width (a stacked headline), a lean, a worn print texture, a repeated band with a separator, and echo copies. Every
   control is one undo step per gesture; the words stay live text.

   Put text behind subject: one tap. It copies the photo under the text, cuts the subject out of the copy with the studio's
   background remover (le-studio-cutout.js, on this device) and places the copy above the text, so the headline reads
   behind the person or product. The original photo is untouched; delete the copy to undo the look.
   The Text behind subject dialog (openDialog, below) is the way in from the studio: a preview drawn by the page's own
   painter from the real object (a text with all of its design, word art, a text layout), words, style, font, size, weight,
   spacing, colour, position, then Insert. New words are in view at once: sized to the photo, in ink that reads on it.
   textBehind stays for agents and the one-tap path; with { text } or { auto } it makes the headline too. */
(function () {
  'use strict';
  var LE = window.LE;
  var P = window.LEStudioPanels = window.LEStudioPanels || {};
  var H = P._hooks = P._hooks || {};
  var CMDS = P._cmds = P._cmds || {};
  if (!LE) return;

  var WARPS = [['none', 'None'], ['flag', 'Flag'], ['wave', 'Wave'], ['arch', 'Arch'], ['valley', 'Valley'], ['bulge', 'Bulge'], ['rise', 'Rise']];
  var SEPS = [['  ◆  ', '◆'], ['  ●  ', '●'], ['  ★  ', '★'], ['  ✦  ', '✦'], ['  /  ', '/'], ['  —  ', '—'], ['   ', 'Space']];
  var BEND_HELP = { none: 'Straight words', flag: 'Ripples like a flag in the wind', wave: 'Goes up and down in waves', arch: 'Bows upward like a bridge', valley: 'Dips down in the middle', bulge: 'Swells tall in the middle', rise: 'Climbs from left to right' };

  /* Sample thumbnails: a bold condensed headline on a rich soft-drink-ad colour field, drawn once with the real renderer
     (LE.paintTextFx), so each tile shows exactly what the look does. Cached as data URLs for the session. */
  var TW = 216, TH = 144;   /* 3x a ~72x48 tile */
  var FONT = 'Impact, "Anton", "Bebas Neue", "Oswald", "Arial Narrow", "Arial Black", sans-serif';
  var PAL = {
    sun: ['#FFE259', '#FFA217', '#C2185B', '#FFFFFF'],      /* bg top, bg bottom, ink, glow */
    tang: ['#FF9A1F', '#E8430C', '#FFFFFF', '#FFE08A'],
    lime: ['#19C3A6', '#0A6E6A', '#F6FF6B', '#B8FFF0'],
    cola: ['#E5202E', '#8E0B16', '#FFFFFF', '#FF7A7A'],
    grape: ['#8E5BFF', '#3B1C8C', '#FFD84D', '#E2D4FF'],
    berry: ['#FF4F8B', '#9B1B5A', '#FFF3B0', '#FFC2D8']
  };
  var SAMPLES = {
    none: { pal: 'sun', text: 'FRESH' },
    flag: { pal: 'cola', text: 'FIZZ', tfx: { warp: { kind: 'flag', amount: 0.45, waves: 1.5, phase: 0 } } },
    wave: { pal: 'lime', text: 'WAVE', tfx: { warp: { kind: 'wave', amount: 0.5, waves: 1.5, phase: 0 } } },
    arch: { pal: 'tang', text: 'ZESTY', tfx: { warp: { kind: 'arch', amount: 0.6, waves: 1.5, phase: 0 } } },
    valley: { pal: 'grape', text: 'CHILL', tfx: { warp: { kind: 'valley', amount: 0.6, waves: 1.5, phase: 0 } } },
    bulge: { pal: 'berry', text: 'POP!', tfx: { warp: { kind: 'bulge', amount: 0.7, waves: 1.5, phase: 0 } } },
    rise: { pal: 'sun', text: 'RISE', tfx: { warp: { kind: 'rise', amount: 0.6, waves: 1.5, phase: 0 } } },
    stack: { pal: 'tang', text: 'BIG\nTASTE\nSUMMER SALE', tfx: { stack: true } },
    ring: { pal: 'lime', text: 'ICE COLD ★ FRESH ★ ', tfx: { ring: true }, ring: true },
    rough: { pal: 'cola', text: 'CLASSIC', tfx: { rough: { amount: 0.6, size: 0.8, seed: 7 } } },
    repeat: { pal: 'grape', text: 'GO', tfx: { repeat: { sep: '  ◆  ', rows: 3, gap: 0.05, offset: 0.5 } }, band: true },
    echo: { pal: 'berry', text: 'LOUD', tfx: { echo: { count: 3, dx: 0, dy: -0.22, outline: true, fade: true, color: '#FFFFFF' } } },
    skew: { pal: 'sun', text: 'FAST', tfx: { skew: -14 } }
  };
  var THUMBS = {};
  function drawBg(x, p) {
    var g = x.createLinearGradient(0, 0, TW * 0.4, TH);
    g.addColorStop(0, p[0]); g.addColorStop(1, p[1]);
    x.fillStyle = g; x.fillRect(0, 0, TW, TH);
    var r = x.createRadialGradient(TW * 0.3, TH * 0.25, 4, TW * 0.3, TH * 0.25, TW * 0.7);
    r.addColorStop(0, p[3] + '88'); r.addColorStop(1, p[3] + '00');
    x.fillStyle = r; x.fillRect(0, 0, TW, TH);
    x.save(); x.globalAlpha = 0.09; x.fillStyle = '#FFFFFF';   /* sunburst rays, a classic ad backdrop */
    for (var i = 0; i < 12; i++) { x.beginPath(); x.moveTo(TW / 2, TH * 1.1); var a0 = Math.PI + i * Math.PI / 12, a1 = a0 + Math.PI / 24; x.lineTo(TW / 2 + Math.cos(a0) * TW, TH * 1.1 + Math.sin(a0) * TW); x.lineTo(TW / 2 + Math.cos(a1) * TW, TH * 1.1 + Math.sin(a1) * TW); x.fill(); }
    x.restore();
  }
  function thumb(id) {
    if (THUMBS[id]) return THUMBS[id];
    var sp = SAMPLES[id], url = '';
    try {
      var cv = document.createElement('canvas'); cv.width = TW; cv.height = TH;
      var x = cv.getContext('2d'), p = PAL[sp.pal];
      drawBg(x, p);
      var size = sp.ring ? 19 : sp.band ? 30 : sp.tfx && sp.tfx.echo ? 48 : 56, lh = 1.05;
      var w = sp.ring ? 136 : sp.band ? TW : 176, h = sp.ring ? 136 : sp.band ? TH : size * lh;
      var layer = { id: 'thumb-' + id, text: sp.text, font: 'Impact', weight: 900, size: size, lineHeight: lh, align: 'center', w: w, h: h, tfx: sp.tfx || null,
        color: p[2], stroke: sp.ring || sp.band ? null : { width: 2.5, color: 'rgba(0,0,0,.18)' } };
      if (sp.tfx && sp.tfx.stack && LE.textFx && LE.textFx.stackHeight) layer.h = h = Math.min(TH - 16, LE.textFx.stackHeight(layer, FONT));
      x.save();
      x.translate((TW - w) / 2, (TH - h) / 2 + (sp.tfx && sp.tfx.echo ? size * 0.32 : 0));
      x.shadowColor = 'rgba(0,0,0,.28)'; x.shadowOffsetY = 3; x.shadowBlur = 6;
      if (LE.paintTextFx) LE.paintTextFx(null, x, layer, sp.text, p[2], sp.band ? 1 : 0.5, FONT);
      x.restore();
      if (sp.ring) {   /* a badge: a solid disc inside the ring with a star */
        x.save(); x.fillStyle = p[2]; x.globalAlpha = 0.95; x.beginPath(); x.arc(TW / 2, TH / 2, 30, 0, Math.PI * 2); x.fill();
        x.fillStyle = p[1]; x.font = '900 30px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('★', TW / 2, TH / 2 + 1); x.restore();
      }
      url = cv.toDataURL('image/png');
    } catch (e) { url = ''; }
    return (THUMBS[id] = url);
  }
  function artOf(id) { var u = thumb(id); return u ? '<img src="' + u + '" alt="" aria-hidden="true" draggable="false">' : ''; }
  function tile(c, art, name, hint, active, role) {
    var b = c.h('<button type="button" class="sxtf-tile"><span class="sxtf-art"></span><span class="sxtf-name"></span><span class="sxtf-check" aria-hidden="true"><svg viewBox="0 0 12 12"><path d="M2.5 6.2l2.3 2.3 4.7-4.9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span></button>');
    b.querySelector('.sxtf-art').innerHTML = art;
    b.querySelector('.sxtf-name').textContent = name;
    b.title = hint || name;
    if (role === 'radio') { b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(!!active)); }
    else b.setAttribute('aria-pressed', String(!!active));
    b.setAttribute('aria-label', name + (hint ? ': ' + hint : ''));
    if (active) b.classList.add('is-on');
    return b;
  }
  /* Settings for one look in use: a quiet inset card with the look's picture, its name and a remove button. */
  function tune(c, host, name, art, onRemove) {
    var card = c.h('<div class="sxtf-tune"><div class="sxtf-tune-h"><span class="sxtf-tune-art"></span><span class="sxtf-tune-n"></span><button type="button" class="sxtf-tune-x"></button></div><div class="sxtf-tune-b"></div></div>');
    card.querySelector('.sxtf-tune-art').innerHTML = SAMPLES[art] ? artOf(art) : '';
    if (!SAMPLES[art]) card.querySelector('.sxtf-tune-art').hidden = true;
    card.querySelector('.sxtf-tune-n').textContent = name;
    var x = card.querySelector('.sxtf-tune-x');
    x.innerHTML = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M3.5 3.5l7 7M10.5 3.5l-7 7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
    x.setAttribute('aria-label', 'Remove ' + name);
    x.title = 'Remove ' + name;
    x.onclick = onRemove;
    host.appendChild(card);
    return card.querySelector('.sxtf-tune-b');
  }
  function clone(v) { return v == null ? v : JSON.parse(JSON.stringify(v)); }
  /* Always open: every look is visible at once, no expand step. */
  function openSection(c, title, help) {
    var s = c.ui.section(title);
    if (help) s.setAttribute('data-le-help', help);
    return s;
  }
  function k(c) { var d = c.doc(); return Math.max(d.width, d.height) / 1080; }

  /* ---------- Poster type ---------- */
  function write(c, ids, next, key, extra) {
    var t = LE.Scene && LE.Scene.tfxOf ? LE.Scene.tfxOf(next) : next;
    ids.forEach(function (id) { c.patch(id, Object.assign({ tfx: t || null }, extra || {}), key); });
  }
  function posterType(c, body, ids, l) {
    var fx = clone(l.tfx) || {};
    var s = openSection(c, 'Poster type', 'effects.postertype');
    s.classList.add('sxtf');
    var sb = s.querySelector('.sx-sec-body') || s;
    var desc = c.h('<p class="sxtf-desc">Bend, stack, wear or echo a headline. It stays editable.</p>');
    sb.appendChild(desc);
    var redraw = function () { c.renderPanel(true); };
    var change = function (mut, key, extra) { mut(fx); write(c, ids, fx, key, extra); };

    /* Bend: picture tiles (each drawn with the same bend maths the canvas uses), then its sliders */
    var wk = fx.warp ? fx.warp.kind : 'none';
    var row = c.h('<div class="sxtf-row"><span class="sxtf-lab">Bend <i>Pick one</i></span></div>');
    sb.appendChild(row);
    var bendGrid = c.h('<div class="sxtf-tiles" role="radiogroup" aria-label="Bend"></div>');
    row.appendChild(bendGrid);
    WARPS.forEach(function (w) {
      var t = tile(c, artOf(w[0]), w[1], BEND_HELP[w[0]], wk === w[0], 'radio');
      t.onclick = function () {
        var id = w[0];
        change(function (f) { if (id === 'none') delete f.warp; else f.warp = Object.assign({ amount: 0.5, waves: id === 'wave' ? 2 : 1.5, phase: 0 }, f.warp || {}, { kind: id }); });
        redraw();
      };
      bendGrid.appendChild(t);
    });
    if (fx.warp) {
      var bt = tune(c, sb, (WARPS.filter(function (w) { return w[0] === fx.warp.kind; })[0] || ['', 'Bend'])[1], 'bend', function () { change(function (f) { delete f.warp; }); redraw(); });
      bt.appendChild(c.ui.slider({ label: 'Bend amount', min: -100, max: 100, value: Math.round(fx.warp.amount * 100), reset: 50, fmt: function (v) { return v; }, onInput: function (v, key) { change(function (f) { f.warp.amount = v / 100 || 0.01; }, key); } }));
      if (fx.warp.kind === 'flag' || fx.warp.kind === 'wave') {
        bt.appendChild(c.ui.slider({ label: 'Waves', min: 1, max: 12, value: Math.round((fx.warp.waves || 1.5) * 2), reset: 3, fmt: function (v) { return (v / 2).toFixed(1); }, onInput: function (v, key) { change(function (f) { f.warp.waves = v / 2; }, key); } }));
        bt.appendChild(c.ui.slider({ label: 'Wave start', min: 0, max: 360, value: fx.warp.phase || 0, reset: 0, fmt: function (v) { return v + '°'; }, onInput: function (v, key) { change(function (f) { f.warp.phase = v; }, key); } }));
      }
      bt.appendChild(c.ui.toggle('Keep inside the text box', !!fx.contain, function (on) { change(function (f) { if (on) f.contain = true; else delete f.contain; }); }));
    }

    /* Looks: picture tiles that switch on and off; each one's settings follow below */
    var lrow = c.h('<div class="sxtf-row"><span class="sxtf-lab">Looks <i>Tap to add · combine freely</i></span></div>');
    sb.appendChild(lrow);
    var lookGrid = c.h('<div class="sxtf-tiles"></div>');
    lrow.appendChild(lookGrid);
    var looks = [
      { id: 'stack', name: 'Fit to width', hint: 'Stacked headline: short lines grow, long lines shrink', on: function (on) {
        var cur = c.L(ids[0]), extra = null;
        if (on && cur && LE.textFx && LE.textFx.stackHeight) {
          var hh = LE.textFx.stackHeight(cur, c.fontCss ? c.fontCss(cur.font) : '"' + cur.font + '", sans-serif');
          extra = { h: hh, y: cur.y + (cur.h - hh) / 2 };
        }
        change(function (f) { if (on) f.stack = true; else delete f.stack; }, null, extra);
      } },
      { id: 'ring', name: 'Circle', hint: 'Words all the way round a circle, for badges and stamps', on: function (on) {
        var cur = c.L(ids[0]), extra = null;
        if (on && cur && Math.abs(cur.w - cur.h) > 2) { var side = Math.max(cur.w, cur.h); extra = { w: side, h: side, x: cur.x + (cur.w - side) / 2, y: cur.y + (cur.h - side) / 2 }; }
        change(function (f) { if (on) f.ring = true; else delete f.ring; }, null, extra);
      } },
      { id: 'rough', name: 'Worn print', hint: 'A grungy, printed texture', on: function (on) {
        change(function (f) { if (on) f.rough = { amount: 0.5, size: 1, seed: 1 + Math.floor(Math.random() * 9999) }; else delete f.rough; });
      } },
      { id: 'repeat', name: 'Repeat band', hint: 'The words repeat across the box, like a marquee', on: function (on) {
        change(function (f) { if (on) f.repeat = { sep: SEPS[0][0], rows: 1, gap: 0, offset: 0.5 }; else delete f.repeat; });
      } },
      { id: 'echo', name: 'Echo copies', hint: 'Stepped copies behind the words', on: function (on) {
        change(function (f) { if (on) f.echo = { count: 3, dx: 0, dy: -0.18, outline: true, fade: true }; else delete f.echo; });
      } },
      { id: 'skew', name: 'Lean', hint: 'The letters lean forward, like italics', on: function (on) {
        change(function (f) { if (on) f.skew = -12; else delete f.skew; });
      } }
    ];
    looks.forEach(function (lk) {
      var active = !!fx[lk.id];
      var t = tile(c, artOf(lk.id), lk.name, lk.hint, active, 'toggle');
      t.onclick = function () { lk.on(!active); redraw(); };
      lookGrid.appendChild(t);
    });

    var off = function (id) { return function () { change(function (f) { delete f[id]; }); redraw(); }; };
    if (fx.skew) tune(c, sb, 'Lean', 'skew', off('skew')).appendChild(c.ui.slider({ label: 'Lean', min: -30, max: 30, value: -Math.round(fx.skew || 0), reset: 0, fmt: function (v) { return v + '°'; }, onInput: function (v, key) { change(function (f) { if (v) f.skew = -v; else delete f.skew; }, key); } }));
    if (fx.rough) {
      var rt = tune(c, sb, 'Worn print', 'rough', off('rough'));
      rt.appendChild(c.ui.slider({ label: 'Wear', min: 5, max: 100, value: Math.round(fx.rough.amount * 100), reset: 50, fmt: function (v) { return v + '%'; }, onInput: function (v, key) { change(function (f) { f.rough.amount = v / 100; }, key); } }));
      rt.appendChild(c.ui.slider({ label: 'Grain size', min: 20, max: 300, value: Math.round(fx.rough.size * 100), reset: 100, fmt: function (v) { return v + '%'; }, onInput: function (v, key) { change(function (f) { f.rough.size = v / 100; }, key); } }));
    }
    if (fx.repeat) {
      var pt = tune(c, sb, 'Repeat band', 'repeat', off('repeat'));
      pt.appendChild(c.ui.slider({ label: 'Rows', min: 1, max: 12, value: fx.repeat.rows, reset: 1, onInput: function (v, key) {
        var cur = c.L(ids[0]);
        var need = cur ? (cur.size || 48) * (cur.lineHeight || 1.2) * (1 + (fx.repeat.gap || 0)) * v : null;
        change(function (f) { f.repeat.rows = v; }, key, need && cur.h < need ? { h: need } : null);
      } }));
      var srow = c.h('<div class="sxtf-row"><span class="sxtf-lab">Separator</span></div>');
      pt.appendChild(srow);
      var sc = LE.pk.chips(srow, SEPS.map(function (x) { return { id: x[0], label: x[1] }; }), { value: fx.repeat.sep, label: 'Separator', onChange: function (id) { change(function (f) { f.repeat.sep = id; }); } });
      sc.el.classList.add('sxtf-chips');
      pt.appendChild(c.ui.slider({ label: 'Slide', min: 0, max: 100, value: Math.round((fx.repeat.shift || 0) * 100), reset: 0, fmt: function (v) { return v + '%'; }, onInput: function (v, key) { change(function (f) { f.repeat.shift = v / 100; }, key); } }));
    }
    if (fx.echo) {
      var et = tune(c, sb, 'Echo copies', 'echo', off('echo'));
      et.appendChild(c.ui.slider({ label: 'Copies', min: 1, max: 10, value: fx.echo.count, reset: 3, onInput: function (v, key) { change(function (f) { f.echo.count = v; }, key); } }));
      et.appendChild(c.ui.slider({ label: 'Step across', min: -60, max: 60, value: Math.round(fx.echo.dx * 100), reset: 0, onInput: function (v, key) { change(function (f) { f.echo.dx = v / 100; }, key); } }));
      et.appendChild(c.ui.slider({ label: 'Step up or down', min: -60, max: 60, value: Math.round(fx.echo.dy * 100), reset: -18, onInput: function (v, key) { change(function (f) { f.echo.dy = v / 100; }, key); } }));
      et.appendChild(c.ui.toggle('Outlined copies', !!fx.echo.outline, function (on) { change(function (f) { f.echo.outline = !!on; }); }));
      et.appendChild(c.ui.swatchBtn(fx.echo.color || l.color || '#17131F', 'Copy colour', function (btn) {
        c.colorPop(btn, { value: fx.echo.color || l.color || '#17131F', title: 'Copy colour', onChange: function (v, key) { btn.querySelector('i').style.background = v; change(function (f) { f.echo.color = v; }, key); } });
      }));
    }
    if (l.tfx) {
      var clr = c.h('<button type="button" class="sxtf-clear">Reset all poster type</button>');
      clr.onclick = function () { write(c, ids, null); redraw(); };
      sb.appendChild(clr);
    }
    var paired = behindPair(c, l), behind = paired || photoUnder(c, l);
    if (behind) {
      var b = c.h('<button type="button" class="sxtf-behind" data-le-help="effects.textbehind"><span class="sxtf-behind-art" aria-hidden="true"><svg viewBox="0 0 40 40"><text x="20" y="22" text-anchor="middle" dominant-baseline="central" font="900 15px system-ui">TEXT</text><circle cx="20" cy="15" r="6"/><path d="M8 40c1-9 6-14 12-14s11 5 12 14z"/></svg></span><span class="sxtf-behind-t"><b>' + (paired ? 'Edit text behind' : 'Put text behind subject') + '</b><small>' + (paired ? 'Change the words, font, colour and place' : 'The person or product steps in front of your words') + '</small></span></button>');
      b.onclick = function () { openDialog(c, l.id); };
      sb.appendChild(b);
    }
    body.appendChild(s);
  }

  /* ---------- Put text behind subject ---------- */
  function overlap(a, b) {
    return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  }
  var SUBJECT = 'Subject (in front of the text)';
  function isSubjectCopy(l) { return !!(l && l.type === 'image' && l.cutout && (l.name || '').indexOf('Subject (in front') === 0); }
  /* A picture the Word art studio made (its settings are kept on this device, le-studio-wordartlab.js). */
  function isWordArt(l) {
    try { return !!(l && l.type === 'image' && P._wordartIds && P._wordartIds()[l.id]); } catch (e) { return false; }
  }
  /* What can go behind a subject: live text, a text layout (a group) and word art. Anything else only when asked for by id. */
  function isTextLike(l) { return !!l && (l.type === 'text' || l.type === 'group' || isWordArt(l)); }
  function byId(ls, id) { for (var i = 0; i < ls.length; i++) if (ls[i].id === id) return ls[i]; return null; }
  /* The outermost group a layer belongs to (the layer itself when it is in none). */
  function rootOf(ls, l) {
    var g = l, n = 0;
    while (g && g.groupId && n++ < 20) { var p = byId(ls, g.groupId); if (!p) break; g = p; }
    return g;
  }
  /* An object and everything in it: its layers (a group's members too), and where they sit in the stack. */
  function span(ls, root) {
    var ids = {}, grew = root.type === 'group', lo = -1, hi = -1, list = [];
    ids[root.id] = 1;
    while (grew) { grew = false; ls.forEach(function (x) { if (x.groupId && ids[x.groupId] && !ids[x.id]) { ids[x.id] = 1; grew = true; } }); }
    ls.forEach(function (x, i) { if (ids[x.id]) { if (lo < 0) lo = i; hi = i; list.push(x); } });
    return { root: root, list: list, lo: lo, hi: hi };
  }
  /* The photo under an object: the top-most image layer below it that it overlaps (a cut-out copy already there counts too). */
  function photoUnder(c, t) {
    if (!t) return null;
    var ls = c.scene.layers(), me = byId(ls, t.id);
    if (!me) return null;
    var sp = span(ls, rootOf(ls, me));
    for (var j = sp.lo - 1; j >= 0; j--) {
      var l = ls[j];
      if (l.type === 'image' && l.src && !l.model3d && !isWordArt(l) && overlap(l, sp.root)) return l;
    }
    return null;
  }
  /* The words and word art over a photo, lowest first. */
  function textsOver(c, img) {
    var ls = c.scene.layers(), i = ls.findIndex(function (x) { return x.id === img.id; }), seen = {}, out = [];
    ls.slice(i + 1).forEach(function (x) {
      if (isSubjectCopy(x) || !(x.type === 'text' || isWordArt(x))) return;
      var r = rootOf(ls, x);
      if (seen[r.id] || !overlap(r, img)) return;
      seen[r.id] = 1; out.push(r);
    });
    return out;
  }
  /* An object already behind a subject: the cut-out copy above it, and the photo under it. */
  function behindPair(c, t) {
    if (!t) return null;
    var ls = c.scene.layers(), me = byId(ls, t.id);
    if (!me || isSubjectCopy(me)) return null;
    var sp = span(ls, rootOf(ls, me));
    for (var j = sp.hi + 1; j < ls.length; j++) {
      if (!isSubjectCopy(ls[j]) || !overlap(ls[j], sp.root)) continue;
      for (var k = sp.lo - 1; k >= 0; k--) if (ls[k].type === 'image' && ls[k].src === ls[j].src && !isSubjectCopy(ls[k])) return { copy: ls[j], photo: ls[k], text: sp.root, item: sp.root };
      return sp.root.type === 'text' ? { copy: ls[j], photo: null, text: sp.root, item: sp.root } : null;
    }
    return null;
  }
  /* The objects between a photo and its cut-out copy, lowest first. */
  function behindItems(c, photo) {
    var ls = c.scene.layers(), i = ls.findIndex(function (x) { return x.id === photo.id; }), out = [], seen = {}, copy = null;
    for (var j = i + 1; j < ls.length; j++) if (isSubjectCopy(ls[j]) && ls[j].src === photo.src) copy = j;
    if (copy == null) return { copy: null, items: [] };
    for (j = i + 1; j < copy; j++) {
      var r = rootOf(ls, ls[j]);
      if (seen[r.id] || isSubjectCopy(r) || !overlap(r, photo)) continue;
      seen[r.id] = 1; out.push(r);
    }
    return { copy: ls[copy], items: out };
  }
  /* What the dialog works on, from an id or the selection: { photo, item, copy } (any may be null). item is the object
     that goes behind: a text, a text layout (group) or a picture such as word art. o.item and o.photo name them outright. */
  function tbTarget(c, id, o) {
    o = o || {};
    var ls = c.scene.layers(), l = id ? c.L(id) : c.one(), pr, bi;
    if (o.item && c.L(o.item)) {
      var it = rootOf(ls, c.L(o.item));
      pr = behindPair(c, it);
      var ph = (pr && pr.photo) || (o.photo && c.L(o.photo)) || photoUnder(c, it);
      if (ph && !pr) { bi = behindItems(c, ph); return { photo: ph, item: it, copy: bi.copy }; }
      return { photo: ph, item: it, copy: pr ? pr.copy : null };
    }
    if (l && l.groupId) l = rootOf(ls, l);
    if (isSubjectCopy(l)) {
      var i = ls.findIndex(function (x) { return x.id === l.id; });
      for (var j = i - 1; j >= 0; j--) {
        if (isSubjectCopy(ls[j]) || !overlap(ls[j], l)) continue;
        pr = behindPair(c, ls[j]);
        if (pr && pr.copy.id === l.id) return { photo: pr.photo || l, item: pr.item, copy: l };
      }
    }
    if (l && isTextLike(l)) {
      pr = behindPair(c, l);
      if (pr) return { photo: pr.photo || pr.copy, item: pr.item, copy: pr.copy };
      var under = photoUnder(c, l);
      if (under || l.type !== 'image') return { photo: under, item: l, copy: under ? behindItems(c, under).copy : null };
    }
    if (l && l.type !== 'image' && l.type) {   /* a shape or a drawing over a photo: it can go behind too */
      pr = behindPair(c, l);
      if (pr) return { photo: pr.photo, item: pr.item, copy: pr.copy };
    }
    var photo = l && l.type === 'image' && l.src && !l.model3d ? l : null;
    if (photo) {
      pr = !isSubjectCopy(photo) ? behindPair(c, photo) : null;   /* a picture that already sits behind a subject */
      if (pr && pr.photo) return { photo: pr.photo, item: pr.item, copy: pr.copy };
    } else {
      var t = c.targetImage && c.targetImage();
      photo = t && t.type === 'image' && t.src ? t : null;
    }
    if (photo && !isSubjectCopy(photo)) {
      /* The photo of a look that is already made: open on the words that are behind it, not on a second headline. */
      bi = behindItems(c, photo);
      var mine = bi.items.filter(function (x) { return x.type === 'text'; }).pop() || bi.items[bi.items.length - 1];
      if (mine) return { photo: photo, item: mine, copy: bi.copy };
    }
    return { photo: photo, item: null, copy: null };
  }
  /* A canvas whose alpha is the mask (opaque greyscale masks are turned into alpha). */
  function alphaMask(src) {
    var w = src.width, h = src.height, out = document.createElement('canvas');
    out.width = w; out.height = h;
    var o = out.getContext('2d');
    o.drawImage(src, 0, 0);
    var img = o.getImageData(0, 0, w, h), d = img.data, opaque = true, i;
    for (i = 3; i < d.length; i += 4 * 97) if (d[i] < 255) { opaque = false; break; }
    if (opaque) {
      for (i = 0; i < d.length; i += 4) { d[i + 3] = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]); d[i] = d[i + 1] = d[i + 2] = 255; }
      o.putImageData(img, 0, 0);
    }
    return out;
  }
  /* The top of the subject, 0…1 down the visible (cropped) photo, or null. */
  function subjectTop(mask, crop) {
    var w = mask.width, h = mask.height, d = mask.getContext('2d').getImageData(0, 0, w, h).data;
    var x0 = Math.floor(crop.x * w), x1 = Math.ceil((crop.x + crop.w) * w), y0 = Math.floor(crop.y * h), y1 = Math.ceil((crop.y + crop.h) * h);
    for (var y = y0; y < y1; y++) {
      var n = 0;
      for (var x = x0; x < x1; x++) if (d[(y * w + x) * 4 + 3] > 128 && ++n > Math.max(2, (x1 - x0) * 0.01)) return (y - y0) / ((y1 - y0) || 1);
    }
    return null;
  }

  /* ---- Where the words go by themselves, and in which colour ----
     The photo and the subject are read once on a small grid (GN x GN over the visible part of the photo): how light the
     picture is in each cell, and how much of the cell the subject covers. From that: a place where the words are partly
     behind the subject and mostly in view, near the head, and black or white ink, whichever reads on what is behind them. */
  var GN = 48;
  function small(src, crop, smooth) {
    var cv = document.createElement('canvas');
    cv.width = GN; cv.height = GN;
    var x = cv.getContext('2d');
    x.imageSmoothingEnabled = smooth !== false;
    x.drawImage(src, crop.x * src.width, crop.y * src.height, Math.max(1, crop.w * src.width), Math.max(1, crop.h * src.height), 0, 0, GN, GN);
    return x.getImageData(0, 0, GN, GN).data;
  }
  function gridOf(photoCanvas, mask, crop) {
    var g = { lum: null, cov: null, sat: null, box: null, headX: 0.5 }, i, x, y;
    try {
      if (photoCanvas) {
        var p = small(photoCanvas, crop);
        g.lum = new Float32Array(GN * GN);
        for (i = 0; i < GN * GN; i++) {
          var r = p[i * 4] / 255, gg = p[i * 4 + 1] / 255, b = p[i * 4 + 2] / 255;
          g.lum[i] = 0.2126 * Math.pow(r, 2.2) + 0.7152 * Math.pow(gg, 2.2) + 0.0722 * Math.pow(b, 2.2);
        }
      }
      if (mask) {
        var m = small(mask, crop);
        g.cov = new Float32Array(GN * GN);
        var x0 = GN, x1 = -1, y0 = GN, y1 = -1;
        for (y = 0; y < GN; y++) for (x = 0; x < GN; x++) {
          var a = m[(y * GN + x) * 4 + 3] / 255;
          g.cov[y * GN + x] = a;
          if (a > 0.5) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        }
        if (x1 >= 0) {
          g.box = { x0: x0 / GN, x1: (x1 + 1) / GN, y0: y0 / GN, y1: (y1 + 1) / GN };
          /* the head: the middle of the subject across its top fifth */
          var sx = 0, sn = 0, yb = Math.min(GN - 1, y0 + Math.max(1, Math.round((y1 - y0 + 1) * 0.2)));
          for (y = y0; y <= yb; y++) for (x = 0; x < GN; x++) if (g.cov[y * GN + x] > 0.5) { sx += x + 0.5; sn++; }
          if (sn) g.headX = sx / sn / GN;
        }
      }
    } catch (e) { /* a picture that cannot be read: the plain defaults stand */ }
    return g;
  }
  /* How much of a box (all 0…1 of the visible photo) the subject covers, and how light the picture is in the rest of it. */
  function gridRead(g, cx, cy, w, h) {
    var x0 = Math.max(0, Math.floor((cx - w / 2) * GN)), x1 = Math.min(GN, Math.ceil((cx + w / 2) * GN));
    var y0 = Math.max(0, Math.floor((cy - h / 2) * GN)), y1 = Math.min(GN, Math.ceil((cy + h / 2) * GN));
    var cov = 0, n = 0, lum = 0, ln = 0, all = 0;
    for (var y = y0; y < y1; y++) for (var x = x0; x < x1; x++) {
      var a = g.cov ? g.cov[y * GN + x] : 0;
      cov += a; n++;
      if (g.lum) { all += g.lum[y * GN + x]; if (a < 0.5) { lum += g.lum[y * GN + x]; ln++; } }
    }
    return { cover: n ? cov / n : 0, lum: !g.lum || !n ? null : ln ? lum / ln : all / n };
  }
  /* The middle of the words, 0…1 down the photo. inkH and boxH are the height of the letters and of their box. */
  function smartSpot(g, inkW, inkH, boxH) {
    var lo = Math.min(0.5, Math.max(boxH / 2, inkH / 2) + 0.04), hi = Math.max(0.5, 1 - lo);   /* never against the edge: tall letters reach past their box */
    if (!g || !g.cov || !g.box) return { ty: Math.min(hi, Math.max(lo, 0.05 + boxH / 2)), found: false };
    var want = g.box.y0 + inkH * 0.3, best = null;
    for (var i = 0; i <= 48; i++) {
      var ty = lo + (hi - lo) * i / 48, cv = gridRead(g, 0.5, ty, inkW, inkH).cover;
      /* about a third behind the subject and near its head; mostly hidden, or not behind it at all, loses */
      var score = -Math.abs(cv - 0.3) - 0.55 * Math.abs(ty - want) - (cv > 0.6 ? 1 : 0) - (cv < 0.06 ? 0.45 : 0);
      if (!best || score > best.score) best = { ty: ty, score: score, cover: cv };
    }
    return { ty: best.ty, found: true, cover: best.cover };
  }
  /* Black or white, whichever can be read on the picture behind the words. */
  function inkOn(g, cx, cy, w, h) {
    var r = g ? gridRead(g, cx, cy, w, h) : null;
    if (!r || r.lum == null) return '#FFFFFF';
    return r.lum > 0.36 ? '#111111' : '#FFFFFF';
  }
  var MEAS = null;
  function meas() { return MEAS || (MEAS = document.createElement('canvas').getContext('2d')); }
  function shownText(l) { return l.uppercase ? String(l.text || '').toUpperCase() : String(l.text || ''); }
  function fontOf(c, l, size) { return (l.italic ? 'italic ' : '') + (l.weight || 400) + ' ' + size + 'px ' + c.fontCss(l.font); }
  /* The widest line of a text at its size, without wrapping, in page pixels. */
  function widest(c, l) {
    var x = meas(), w = 0;
    x.font = fontOf(c, l, 100);
    shownText(l).split('\n').forEach(function (ln) { var m = x.measureText(ln).width * (l.size || 48) / 100 + (l.letterSpacing || 0) * Math.max(0, ln.length - 1); if (m > w) w = m; });
    return w;
  }
  /* How many lines a text takes in its box (word wrap, as the page draws it), and its widest single word. */
  function wrapCount(c, l) {
    var x = meas(), n = 0, word = 0, ls = l.letterSpacing || 0;
    x.font = fontOf(c, l, l.size || 48);
    var wd = function (s) { return x.measureText(s).width + ls * Math.max(0, s.length - 1); };
    shownText(l).split('\n').forEach(function (para) {
      var cur = '', lines = 1;
      para.split(' ').forEach(function (w) {
        var ww = wd(w);
        if (ww > word) word = ww;
        var next = cur ? cur + ' ' + w : w;
        if (cur && wd(next) > l.w) { lines++; cur = w; } else cur = next;
      });
      n += lines;
    });
    return { lines: Math.max(1, n), word: word };
  }
  /* A headline sized to the photo: the widest line across nine tenths of it, never taller than 42% of it. */
  function fitHeadline(c, l, photo) {
    var lines = shownText(l).split('\n'), x = meas(), wide = 1, gaps = 0;
    x.font = fontOf(c, l, 100);
    lines.forEach(function (ln) { var mw = x.measureText(ln).width; if (mw > wide) { wide = mw; gaps = Math.max(0, ln.length - 1); } });
    var lsK = l.size ? (l.letterSpacing || 0) / l.size : 0;   /* letter spacing follows the size */
    var s = photo.w * 0.9 / (wide / 100 + lsK * gaps);
    s = Math.max(12, Math.round(Math.min(s, photo.h * 0.42 / Math.max(1, lines.length))));
    var cx = l.x + l.w / 2, cy = l.y + l.h / 2;
    l.letterSpacing = Math.round(lsK * s * 10) / 10;
    l.size = s;
    l.w = Math.round(photo.w * 0.96);
    l.h = Math.round(s * (l.lineHeight || 1) * 1.05 * Math.max(1, lines.length));
    l.x = cx - l.w / 2; l.y = cy - l.h / 2;
    return l;
  }
  /* Everything about an object that has a length grows with it: the letters, their spacing, outline, shadow and highlight. */
  function scaleLook(l, f) {
    if (l.type === 'text') {
      l.size = Math.max(1, Math.round((l.size || 48) * f * 10) / 10);
      if (l.letterSpacing) l.letterSpacing = Math.round(l.letterSpacing * f * 10) / 10;
      if (l.stroke && l.stroke.width) l.stroke.width = l.stroke.width * f;
      if (l.background && typeof l.background === 'object') ['padding', 'padY', 'soft'].forEach(function (k) { if (l.background[k]) l.background[k] *= f; });
      if (l.background && typeof l.background === 'object' && l.background.radius && l.background.radius < 999) l.background.radius *= f;
    } else if (l.type === 'shape' || l.type === 'path' || l.type === 'svg') {
      if (l.strokeWidth) l.strokeWidth *= f;
      if (l.stroke && l.stroke.width) l.stroke.width *= f;
      if (l.width && l.type === 'path') l.width *= f;
    }
    if (l.radius && l.radius < 999) l.radius *= f;
    if (l.border && l.border.width) l.border.width *= f;
    if (l.shadow) ['blur', 'x', 'y'].forEach(function (k) { if (l.shadow[k]) l.shadow[k] *= f; });
  }
  function scaleBox(l, f, cx, cy) {
    var mx = l.x + l.w / 2, my = l.y + l.h / 2;
    l.w = Math.max(1, l.w * f); l.h = Math.max(1, l.h * f);
    l.x = cx + (mx - cx) * f - l.w / 2; l.y = cy + (my - cy) * f - l.h / 2;
  }
  /* A plain text (no poster type, no curve) is drawn line by line from its box: the box follows the words. */
  function boxDriven(l) { return !!(l.tfx || l.curve); }
  function reflow(c, l) {
    if (l.type !== 'text' || boxDriven(l)) return;
    var cx = l.x + l.w / 2, cy = l.y + l.h / 2, wc = wrapCount(c, l);
    if (wc.word > l.w) { l.w = Math.ceil(wc.word * 1.04); wc = wrapCount(c, l); }
    var lh = l.lineHeight || 1.2;
    l.h = Math.ceil(wc.lines * (l.size || 48) * lh * (lh < 1.1 ? 1.05 : 1.02));
    l.x = cx - l.w / 2; l.y = cy - l.h / 2;
  }
  function newHeadline(text) {
    return { type: 'text', name: 'Text behind', text: text || 'HELLO', font: 'Anton', weight: 400, color: '#FFFFFF', size: 100, letterSpacing: 0, uppercase: false, align: 'center', lineHeight: 1, x: 0, y: 0, w: 100, h: 100 };
  }
  /* A new headline for a photo, placed and coloured by itself. g is gridOf(...) (the subject may still be unknown). */
  function autoHeadline(c, photo, g, text) {
    var l = fitHeadline(c, newHeadline(text), photo);
    var inkW = Math.min(1, widest(c, l) / photo.w), inkH = Math.min(1, l.size * 0.74 * shownText(l).split('\n').length / photo.h);
    var sp = smartSpot(g, inkW, inkH, l.h / photo.h);
    l.x = Math.round(photo.x + photo.w / 2 - l.w / 2);
    l.y = Math.round(photo.y + sp.ty * photo.h - l.h / 2);
    l.color = inkOn(g, 0.5, sp.ty, inkW, inkH);
    return l;
  }

  function textBehind(c, id, opts) {
    opts = opts || {};
    c = c || window.LEStudio;
    var ls = c.scene.layers(), sel = id ? c.L(id) : c.one();
    if (sel && sel.groupId) sel = rootOf(ls, sel);
    var img = null, text = null;
    if (sel && isTextLike(sel) && (sel.type !== 'image' || photoUnder(c, sel))) { text = sel; img = photoUnder(c, sel); }
    else if (sel && sel.type === 'image') { img = sel; text = textsOver(c, sel).pop() || null; }
    if (!img) { c.toast('Put a photo under the text first, then try again.'); return Promise.resolve(null); }
    /* No words over the photo yet: a headline is made once the subject is known, placed and coloured so it shows. */
    var make = !text && (opts.text != null || opts.auto);
    if (!text && !make) { c.toast('Add a headline over the photo, then try again.'); return Promise.resolve(null); }
    var over = textsOver(c, img);
    var top = over[over.length - 1] || text || img;
    var spec = clone(img);
    delete spec.id; delete spec.slot; delete spec.cutout; delete spec.groupId;
    spec.name = SUBJECT;
    var copyId;
    c.batch(function () {
      copyId = c.scene.add(spec);
      var idx = span(c.scene.layers(), byId(c.scene.layers(), top.id)).hi;
      c.scene.order(copyId, idx + 1);
    });
    var M = LE.modules;
    var need = window.LEStudioCutout ? Promise.resolve() : (M && M.need ? M.need('cutout') : Promise.reject(new Error('no cut-out')));
    return need.then(function () {
      return window.LEStudioCutout.run(copyId, opts.model ? { quiet: true, model: opts.model } : { quiet: true });
    }).then(function (res) {
      if (!res) { c.scene.remove([copyId]); return null; }
      var textId = text ? text.id : null;
      if (make) {
        var cp = c.L(copyId), mk = cp && cp.cutout && c.mem[cp.cutout.asset] && c.mem[cp.cutout.asset].canvas;
        var crop = img.crop || { x: 0, y: 0, w: 1, h: 1 }, mem = c.mem[img.src];
        var g = gridOf(mem && mem.canvas, mk ? alphaMask(mk) : null, crop);
        var head = autoHeadline(c, img, g, typeof opts.text === 'string' && opts.text ? opts.text : 'HELLO');
        c.batch(function () {
          textId = c.scene.add(head);
          var ci = c.scene.layers().findIndex(function (x) { return x.id === copyId; });
          c.scene.order(textId, ci);
        });
      }
      c.scene.select([textId]);
      c.toast('The headline now sits behind the subject. Move the text freely; delete “Subject” to undo the look.');
      return { copy: copyId, text: textId, photo: img.id };
    }, function (err) {
      try { c.scene.remove([copyId]); } catch (e) { /* gone */ }
      c.toast('The subject could not be cut out' + (err && err.message ? ': ' + err.message : '.'));
      return null;
    });
  }
  CMDS.textBehind = function (c, id) { return textBehind(c, id); };

  /* ---------- The Text behind subject dialog ----------
     One place to make or change the look: a live preview of the photo with the words and the subject cut out in front,
     then Insert. The preview is drawn by the page's own painter (a small hidden scene), from the real object: a text
     keeps its font, layout, outline, shadow, fill, highlight, curve, poster type, turn, opacity and blend; word art and
     text layouts are drawn as they are. Each control changes only its own property of that object, and Insert writes
     back only what was changed, so nothing of a design is rebuilt from a few fields.
     New words are in view from the first frame: sized to the photo, in black or white ink that reads on it, at the top
     until the subject is found and then partly behind it. The subject is found on this device while the person types;
     the model download (when it is not here yet) shows its size and progress. Insert makes one undo step: the object
     above the photo and a cut-out copy of the photo above the object. Selecting it later offers "Edit text behind". */
  var TB_FONTS = ['Anton', 'Bebas Neue', 'Archivo Black', 'Oswald', 'Playfair Display', 'Pacifico'];
  var TB_COLORS = [['#FFFFFF', 'White'], ['#111111', 'Black'], ['#F2CF86', 'Gold'], ['#FF4F5E', 'Coral'], ['#2F6BFF', 'Blue'], ['#19C3A6', 'Mint']];
  var TB_MIN = 120;   /* smallest photo side, in pixels, the subject finder works on */
  var MASKS = {};     /* photo src → { mask, model, asset } found this session, so reopening is instant */
  function clear(col) { return /^rgba\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*0(\.0+)?\s*\)$|^transparent$/i.test(String(col || '')); }
  function tfxEdit(l, fn) { var f = clone(l.tfx) || {}; fn(f); l.tfx = Object.keys(f).length ? f : null; }
  /* Looks for the words: each one sets or clears its own part of the text, so they combine and the rest stays. */
  var TB_LOOKS = [
    { id: 'outline', name: 'Outline', css: '-webkit-text-stroke:2px #17131F;paint-order:stroke fill;color:#F2CF86',
      on: function (l) { return !!(l.stroke && l.stroke.width) && !clear(l.color); },
      set: function (l, on) { if (on) { if (clear(l.color)) l.color = (l.stroke && l.stroke.color) || '#FFFFFF'; l.stroke = { width: Math.max(2, l.size * 0.06), color: String(l.color).toUpperCase() === '#111111' ? '#FFFFFF' : '#111111' }; } else l.stroke = null; } },
    { id: 'hollow', name: 'Hollow', css: '-webkit-text-stroke:1.4px #6E56CF;color:transparent',
      on: function (l) { return !!(l.stroke && l.stroke.width) && clear(l.color) && !l.fill; },
      set: function (l, on) {
        if (on) { var ink = clear(l.color) ? ((l.stroke && l.stroke.color) || '#FFFFFF') : l.color; l.stroke = { width: Math.max(2, l.size * 0.03), color: ink }; l.color = 'rgba(0,0,0,0)'; l.fill = null; }
        else { l.color = (l.stroke && l.stroke.color) || '#FFFFFF'; l.stroke = null; }
      } },
    { id: 'shadow', name: 'Soft shadow', css: 'text-shadow:0 3px 6px rgba(0,0,0,.55)',
      on: function (l) { return !!(l.shadow && l.shadow.blur > 0 && (l.shadow.x || l.shadow.y)); },
      set: function (l, on) { l.shadow = on ? { color: 'rgba(0,0,0,.45)', blur: l.size * 0.12, x: 0, y: l.size * 0.05 } : null; } },
    { id: 'retro', name: 'Hard shadow', css: 'text-shadow:3px 3px 0 #17131F;color:#F2CF86',
      on: function (l) { return !!(l.shadow && !l.shadow.blur && (l.shadow.x || l.shadow.y)); },
      set: function (l, on) { l.shadow = on ? { color: 'rgba(23,19,31,1)', blur: 0, x: l.size * 0.05, y: l.size * 0.05 } : null; } },
    { id: 'glow', name: 'Glow', css: 'color:#fff;text-shadow:0 0 6px #E0668E,0 0 12px #E0668E', dark: true,
      on: function (l) { return !!(l.shadow && l.shadow.blur > 0 && !l.shadow.x && !l.shadow.y); },
      set: function (l, on) { l.shadow = on ? { color: 'rgba(224,102,142,1)', blur: l.size * 0.22, x: 0, y: 0 } : null; } },
    { id: 'gradient', name: 'Gradient', css: 'background:linear-gradient(180deg,#FFD84D,#FF4F8B);-webkit-background-clip:text;background-clip:text;color:transparent',
      on: function (l) { return !!l.fill; },
      set: function (l, on) { if (on) { if (clear(l.color)) l.color = '#FFD84D'; l.fill = { type: 'linear', colors: ['#FFD84D', '#FF4F8B'], angle: 90 }; } else l.fill = null; } },
    { id: 'label', name: 'Label', css: 'background:#F2D594;color:#2C220F;padding:2px 8px;border-radius:999px;font-size:15px',
      on: function (l) { return !!l.background && !l.tfx; },
      set: function (l, on) { l.background = on ? { color: '#F2D594', radius: 999, padding: l.size * 0.3 } : null; if (on) { l.tfx = null; if (!clear(l.color) && !l.fill) l.color = '#2C220F'; } } },
    { id: 'arch', name: 'Arch', tfx: true, thumb: 'arch',
      on: function (l) { return !!(l.tfx && l.tfx.warp && l.tfx.warp.kind === 'arch'); },
      set: function (l, on) { tfxEdit(l, function (f) { if (on) f.warp = { kind: 'arch', amount: 0.5, waves: 1.5, phase: 0 }; else delete f.warp; }); } },
    { id: 'wave', name: 'Wave', tfx: true, thumb: 'wave',
      on: function (l) { return !!(l.tfx && l.tfx.warp && l.tfx.warp.kind === 'wave'); },
      set: function (l, on) { tfxEdit(l, function (f) { if (on) f.warp = { kind: 'wave', amount: 0.5, waves: 2, phase: 0 }; else delete f.warp; }); } },
    { id: 'stack', name: 'Stacked', tfx: true, thumb: 'stack',
      on: function (l) { return !!(l.tfx && l.tfx.stack); },
      set: function (l, on, c) {
        tfxEdit(l, function (f) { if (on) f.stack = true; else delete f.stack; });
        if (on && LE.textFx && LE.textFx.stackHeight) { var hh = LE.textFx.stackHeight(l, c.fontCss(l.font)); if (hh > 0) { l.y += (l.h - hh) / 2; l.h = hh; } }
      } },
    { id: 'echo', name: 'Echo', tfx: true, thumb: 'echo',
      on: function (l) { return !!(l.tfx && l.tfx.echo); },
      set: function (l, on) { tfxEdit(l, function (f) { if (on) f.echo = { count: 3, dx: 0, dy: -0.18, outline: true, fade: true }; else delete f.echo; }); } },
    { id: 'skew', name: 'Lean', tfx: true, thumb: 'skew',
      on: function (l) { return !!(l.tfx && l.tfx.skew); },
      set: function (l, on) { tfxEdit(l, function (f) { if (on) f.skew = -12; else delete f.skew; }); } }
  ];
  function mb(bytes) { return Math.max(1, Math.round(bytes / 1048576)); }
  function remover() {
    if (LE.bgRemove) return Promise.resolve(LE.bgRemove);
    var root = new URL('../../', document.querySelector('script[src*="le-studio-textfx"]') ? document.querySelector('script[src*="le-studio-textfx"]').src : location.href).href;
    return (LE.lazy ? LE.lazy(root + 'assets/js/le-bgremove.js') : Promise.reject(new Error('no loader'))).then(function () {
      if (!LE.bgRemove) throw new Error('The subject finder could not load.');
      return LE.bgRemove;
    });
  }
  /* What changed between two copies of a layer, written back as patches: a part that is an object is replaced whole
     (the scene merges patches), so a look that was switched off does not come back. Untouched parts are never written. */
  function writeDiff(c, id, a, b) {
    var off = {}, on = {}, n = 0, m = 0, seen = {};
    Object.keys(a).concat(Object.keys(b)).forEach(function (k) {
      if (seen[k] || k === 'id' || k === 'type' || k === 'groupId') return;
      seen[k] = 1;
      if (JSON.stringify(a[k]) === JSON.stringify(b[k])) return;
      var v = b[k];
      if (v === undefined || v === null) { if (a[k] != null) { off[k] = null; n++; } return; }
      if (typeof v === 'object') { if (a[k] != null) { off[k] = null; n++; } on[k] = clone(v); m++; return; }
      on[k] = v; m++;
    });
    if (n) c.patch(id, off);
    if (m) c.patch(id, on);
    return n + m;
  }

  function openDialog(c, id, opts) {
    c = c || window.LEStudio;
    opts = opts || {};
    var tg = tbTarget(c, id, opts);
    if (!tg.photo) return pickPhoto(c);
    var photo = tg.photo, mem = c.mem[photo.src];
    var crop = photo.crop || { x: 0, y: 0, w: 1, h: 1 };
    var ls0 = c.scene.layers();
    var sp0 = tg.item ? span(ls0, tg.item) : null;
    var orig = sp0 ? clone(sp0.root) : null;
    var kind = !orig ? 'text' : orig.type === 'text' ? 'text' : orig.type === 'group' ? 'group' : 'art';
    var art = kind === 'art' && isWordArt(orig);
    var editing = !!(orig && tg.copy && behindPair(c, orig));
    /* wk is the object being worked on: a faithful copy of the layer, or a new headline. kids are a group's members. */
    var wk = orig ? clone(orig) : newHeadline('HELLO');
    var kids0 = kind === 'group' ? sp0.list.filter(function (x) { return x.id !== orig.id && x.type !== 'group'; }).map(clone) : [];
    var kids = kids0.map(clone);
    var st = { auto: !orig, pos: !orig || opts.fresh ? 'auto' : null, ink: !orig };
    var job = { state: 'idle', mask: null, model: null, asset: null, top: null, ac: null, grid: gridOf(mem && mem.canvas, null, crop) };
    var noun = kind === 'text' ? 'words' : art ? 'word art' : kind === 'group' ? 'text layout' : 'picture';
    var root = c.h('<div class="sxtb is-' + kind + '">' +
      '<div class="sxtb-view"><div class="sxtb-stage"><canvas class="sxtb-photo" aria-hidden="true"></canvas>' +
      '<canvas class="sxtb-item" aria-hidden="true"></canvas>' +
      '<canvas class="sxtb-subject" aria-hidden="true"></canvas><i class="sxtb-guide" aria-hidden="true"></i>' +
      '<div class="sxtb-text" tabindex="0" role="button" aria-label="Your ' + noun + '. Drag, or use the arrow keys, to move."></div>' +
      '<div class="sxtb-busy" role="status" aria-live="polite"><span class="sxtb-spin" aria-hidden="true"></span><p class="sxtb-msg"></p><div class="sxtb-bar"><i></i></div><div class="sxtb-acts"></div></div>' +
      '</div><p class="sxtb-hint">Drag the ' + noun + ' to place ' + (kind === 'text' ? 'them' : 'it') + '. The subject stays in front.</p></div>' +
      '<div class="sxtb-form"></div></div>');
    var stage = root.querySelector('.sxtb-stage'), pc = root.querySelector('.sxtb-photo'), sc = root.querySelector('.sxtb-subject'), tc = root.querySelector('.sxtb-item');
    var tx = root.querySelector('.sxtb-text'), busy = root.querySelector('.sxtb-busy'), guide = root.querySelector('.sxtb-guide');
    var form = root.querySelector('.sxtb-form'), spin = root.querySelector('.sxtb-spin');
    if (LE.fb && LE.fb.think) { spin.style.cssText = 'border:0;animation:none'; LE.fb.think(spin.appendChild(document.createElement('span')), '', 18); }   /* the thinking orb */
    stage.style.aspectRatio = photo.w + ' / ' + photo.h;
    stage.style.setProperty('--ar', String(photo.w / photo.h));
    c.openModal(editing ? 'Edit ' + (kind === 'text' ? 'text' : noun) + ' <em>behind</em>' : (kind === 'text' ? 'Text' : art ? 'Word art' : kind === 'group' ? 'Text layout' : 'Picture') + ' behind <em>subject</em>', root, { big: true });
    var foot = c.modalFoot();
    var note = c.h('<p class="sx-note sxtb-note" aria-live="polite"></p>');
    var cancel = c.h('<button type="button" class="btn">Cancel</button>');
    var go = c.h('<button type="button" class="btn btn-primary sxtb-go">' + (editing ? 'Save changes' : orig ? 'Put behind subject' : 'Insert') + '</button>');
    if (foot) { foot.innerHTML = ''; foot.classList.add('sxtb-foot'); foot.appendChild(note); foot.appendChild(cancel); foot.appendChild(go); }
    cancel.onclick = function () { c.closeModal(); };
    var mini = null, miniHost = null;
    c.S.onModalClose = function () {
      if (job.ac) job.ac.abort();
      job.closed = true;
      if (job.shim) { job.shim.stop(); job.shim = null; }
      if (mini) { try { mini.destroy(); } catch (e) { /* gone */ } mini = null; }
      if (miniHost) { miniHost.remove(); miniHost = null; }
    };

    /* ---- geometry: the object's middle as 0…1 of the photo ---- */
    function midX() { return (wk.x + wk.w / 2 - photo.x) / photo.w; }
    function midY() { return (wk.y + wk.h / 2 - photo.y) / photo.h; }
    function moveTo(fx, fy) {
      var dx = photo.x + fx * photo.w - wk.w / 2 - wk.x, dy = photo.y + fy * photo.h - wk.h / 2 - wk.y;
      wk.x += dx; wk.y += dy;
      kids.forEach(function (k) { k.x += dx; k.y += dy; });
    }
    function scaleAll(f) {
      if (!(f > 0) || Math.abs(f - 1) < 0.0005) return;
      var cx = wk.x + wk.w / 2, cy = wk.y + wk.h / 2;
      scaleBox(wk, f, cx, cy); scaleLook(wk, f);
      kids.forEach(function (k) { scaleBox(k, f, cx, cy); scaleLook(k, f); });
    }
    /* the letters themselves (narrower than their box when a short word sits in a wide one), 0…1 of the photo */
    function ink() {
      if (kind === 'text' && !boxDriven(wk)) {
        var wc = wrapCount(c, wk);
        return { w: Math.min(1, Math.min(wk.w, widest(c, wk)) / photo.w), h: Math.min(1, wk.size * 0.74 * wc.lines / photo.h) };
      }
      return { w: Math.min(1, wk.w / photo.w), h: Math.min(1, wk.h * 0.8 / photo.h) };
    }
    function place(p) {
      var hh = wk.h / photo.h, k = ink(), ty, fx = 0.5;
      if (p === 'top') ty = 0.05 + hh / 2;
      else if (p === 'centre') ty = 0.5;
      else if (p === 'bottom') ty = 0.95 - hh / 2;
      else { ty = smartSpot(job.grid, k.w, k.h, hh).ty; if (job.grid.box && k.w < 0.6) fx = Math.max(k.w / 2, Math.min(1 - k.w / 2, job.grid.headX)); }
      ty = Math.max(Math.min(0.5, hh / 2), Math.min(Math.max(0.5, 1 - hh / 2), ty));
      moveTo(fx, ty);
    }
    /* What follows by itself until the person sets it: the size (new words), the place, and black or white ink. */
    function settle() {
      if (st.auto && kind === 'text') fitHeadline(c, wk, photo);
      if (st.pos) place(st.pos === 'auto' ? (job.mask ? 'head' : 'top') : st.pos);
      if (st.ink && kind === 'text') { var k = ink(); wk.color = inkOn(job.grid, midX(), midY(), k.w, k.h); }
    }

    /* ---- preview ---- */
    function paintPhoto() {
      var src = mem && mem.canvas;
      var W = Math.max(1, Math.round(stage.clientWidth * (window.devicePixelRatio || 1))), H = Math.max(1, Math.round(W * photo.h / photo.w));
      [pc, sc].forEach(function (cv) { cv.width = W; cv.height = H; });
      if (!src) return;
      var iw = src.width, ih = src.height;
      pc.getContext('2d').drawImage(src, crop.x * iw, crop.y * ih, crop.w * iw, crop.h * ih, 0, 0, W, H);
      var x = sc.getContext('2d');
      x.clearRect(0, 0, W, H);
      if (job.mask) {
        x.drawImage(src, crop.x * iw, crop.y * ih, crop.w * iw, crop.h * ih, 0, 0, W, H);
        x.globalCompositeOperation = 'destination-in';
        var mw = job.mask.width, mh = job.mask.height;
        x.drawImage(job.mask, crop.x * mw, crop.y * mh, crop.w * mw, crop.h * mh, 0, 0, W, H);
        x.globalCompositeOperation = 'source-over';
      }
      stage.classList.toggle('has-subject', !!job.mask);
    }
    /* The object as the page draws it, on a clear sheet the size of the photo. */
    function miniLayers() {
      var list = kind === 'group' ? kids : [wk];
      return list.map(function (l, i) {
        var o = clone(l);
        o.id = 'tb-' + i; delete o.groupId; delete o.anim; delete o.link; delete o.locked;
        o.visible = true;
        o.x = l.x - photo.x; o.y = l.y - photo.y;
        return o;
      });
    }
    function miniScene() {
      if (mini) return mini;
      miniHost = document.createElement('div');
      miniHost.style.cssText = 'position:fixed;left:-10000px;top:0;width:96px;height:96px;pointer-events:none;';
      miniHost.setAttribute('aria-hidden', 'true');
      document.body.appendChild(miniHost);
      mini = new LE.Scene({ el: miniHost, width: photo.w, height: photo.h });
      Object.keys(c.mem).forEach(function (key) { var m = c.mem[key]; if (m && m.canvas) mini.addAsset(key, m.canvas); });
      return mini;
    }
    var rend = { busy: false, dirty: false, x: null, y: null, n: 0 };
    /* cheap, every frame: the grab box over the object, and the drawn sheet slid to where the object now is */
    function layout() {
      tx.style.left = ((wk.x - photo.x) / photo.w * 100) + '%';
      tx.style.top = ((wk.y - photo.y) / photo.h * 100) + '%';
      tx.style.width = (wk.w / photo.w * 100) + '%';
      tx.style.height = (wk.h / photo.h * 100) + '%';
      tx.style.transform = wk.rotation ? 'rotate(' + wk.rotation + 'deg)' : '';
      var dx = rend.x == null ? 0 : (wk.x - rend.x) / photo.w * 100, dy = rend.y == null ? 0 : (wk.y - rend.y) / photo.h * 100;
      tc.style.transform = dx || dy ? 'translate(' + dx + '%,' + dy + '%)' : '';
      var bl = wk.blend && wk.blend !== 'source-over' && wk.blend !== 'normal' ? wk.blend : '';
      if (tc.style.mixBlendMode !== bl) tc.style.mixBlendMode = bl;
    }
    function draw() {
      if (job.closed) return;
      layout();
      if (rend.busy) { rend.dirty = true; return; }
      var W = stage.clientWidth;
      if (!W) return;
      rend.busy = true; rend.dirty = false;
      var at = { x: wk.x, y: wk.y }, k = Math.min(1600, W * Math.min(2, window.devicePixelRatio || 1)) / photo.w;
      var done = function () { rend.busy = false; if (rend.dirty && !job.closed) draw(); };
      var p;
      try {
        var s = miniScene();
        s.load({ width: photo.w, height: photo.h, background: { type: 'color', color: '#ffffff' }, layers: miniLayers(), values: clone(c.scene._doc && c.scene._doc.values) || undefined });   /* the page's filled-in {{fields}}: the preview draws what the page draws */
        p = s.render(k, { includeBackground: false });
      } catch (e) { p = Promise.reject(e); }
      p.then(function (cv) {
        if (job.closed) return;
        if (tc.width !== cv.width || tc.height !== cv.height) { tc.width = cv.width; tc.height = cv.height; }
        var x = tc.getContext('2d');
        x.clearRect(0, 0, tc.width, tc.height);
        x.drawImage(cv, 0, 0);
        rend.x = at.x; rend.y = at.y; rend.n++;
        stage.classList.add('has-item');
        layout();
      }).catch(function (err) { if (window.console) console.error(err); }).then(done);
    }
    var sizeSl = null, posSync = function () {};
    function sizeNow() { return kind === 'text' ? Math.round(wk.size) : Math.round(wk.w / photo.w * 100); }
    function sync() { if (sizeSl) sizeSl.set(sizeNow()); posSync(); }
    function redraw() { settle(); draw(); sync(); }
    function loadFont() {
      var F = LE.fonts;
      if (kind !== 'text' || !F || !F.load) return;
      F.load(wk.font, { weights: [wk.weight || 400], text: shownText(wk) }).catch(function () {}).then(function () { if (!job.closed) redraw(); });
    }

    /* ---- drag and keys ---- */
    var drag = null, raf = 0;
    function dragFrame() {
      raf = 0;
      if (!drag || !drag.to) return;
      var r = stage.getBoundingClientRect();
      var fx = Math.max(0, Math.min(1, drag.fx + (drag.to.x - drag.x) / r.width)), fy = Math.max(0, Math.min(1, drag.fy + (drag.to.y - drag.y) / r.height));
      var snap = Math.abs(fx - 0.5) < 0.02;
      if (snap) fx = 0.5;
      guide.classList.toggle('is-on', snap);
      moveTo(fx, fy);
      layout();
    }
    tx.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      e.preventDefault();
      if (tx.setPointerCapture) try { tx.setPointerCapture(e.pointerId); } catch (er) { /* a pointer that already left */ }
      drag = { x: e.clientX, y: e.clientY, fx: midX(), fy: midY(), to: null, moved: false };
      tx.classList.add('is-drag');
    });
    tx.addEventListener('pointermove', function (e) {
      if (!drag) return;
      if (!drag.moved && Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < 3) return;
      drag.moved = true;
      st.pos = null;
      drag.to = { x: e.clientX, y: e.clientY };
      if (!raf) raf = requestAnimationFrame(dragFrame);   /* one move a frame: the sheet slides, nothing is drawn again until the finger lifts */
    });
    function endDrag() {
      if (!drag) return;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      dragFrame();
      var moved = drag.moved;
      drag = null; tx.classList.remove('is-drag'); guide.classList.remove('is-on');
      if (moved) redraw();
    }
    tx.addEventListener('pointerup', endDrag);
    tx.addEventListener('pointercancel', endDrag);
    tx.addEventListener('keydown', function (e) {
      var d = e.shiftKey ? 0.05 : 0.01, m = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }[e.key];
      if (!m) return;
      e.preventDefault();
      st.pos = null;
      moveTo(Math.max(0, Math.min(1, midX() + m[0])), Math.max(0, Math.min(1, midY() + m[1])));
      redraw();
    });

    /* ---- form ---- */
    function field(label, node, cls) {
      var f = c.h('<div class="sxtb-field' + (cls ? ' ' + cls : '') + '"><span class="sxtb-label">' + c.esc(label) + '</span></div>');
      if (node) f.appendChild(node);
      form.appendChild(f);
      return f;
    }
    /* a change to the letters: new words keep fitting the photo; other text keeps its box unless the words outgrow it */
    function relaid() { if (!st.auto) reflow(c, wk); redraw(); }
    /* The Word art studio, then back here with the picture it made (or changed) as the object that goes behind. */
    function wordArtLab(o) {
      var M = LE.modules, pid = photo.id;
      job.closed = true; if (job.ac) job.ac.abort();
      c.closeModal();
      Promise.resolve(P._wordartlab || (M && M.need ? M.need('wordartlab') : null)).then(function () {
        if (!P._wordartlab) throw new Error('no word art');
        P._wordartlab.open(c, Object.assign({ after: function (aid) { LIVE = openDialog(c, null, { item: aid, photo: pid, fresh: !o.replace }); } }, o));
      }).catch(function () { c.toast('The Word art studio did not load. Check your connection and try again.'); });
    }
    var drawColors = null, drawLooks = null;

    if (kind === 'text') {
      var ta = c.h('<textarea class="sxtb-words" rows="2" maxlength="' + (orig ? 8000 : 80) + '" aria-label="Your words" spellcheck="false" enterkeyhint="done"></textarea>');
      ta.value = wk.text;
      ta.addEventListener('input', function () { wk.text = ta.value || ' '; relaid(); loadFont(); });
      field('Your words', ta);
      ta.insertAdjacentHTML('afterend', '<small class="sxtb-tip">' + (orig ? 'Your text keeps its design. Change only what you want.' : 'Short and bold works best: one or two words.') + '</small>');
    } else {
      var about = c.h('<div class="sxtb-about"><p>' + (art ? 'Your word art goes behind the subject as it is.' : kind === 'group' ? 'Your text layout goes behind the subject as it is, every part of it. To change its words, close this and edit them on the page.' : 'This picture goes behind the subject as it is.') + '</p></div>');
      if (art) {
        var ed = c.h('<button type="button" class="btn btn-sm sxtb-artedit">' + c.ic('pen') + '<span>Edit word art</span></button>');
        ed.onclick = function () { var m = P._wordartIds()[orig.id]; wordArtLab({ replace: orig.id, initial: m && m.d }); };
        about.appendChild(ed);
      }
      field(art ? 'Your word art' : kind === 'group' ? 'Your text layout' : 'Your picture', about);
    }

    var posBox = c.h('<div class="sxtb-pos" role="group" aria-label="Position"></div>');
    var POS = [['top', 'Top'], ['centre', 'Centre'], ['bottom', 'Bottom'], ['head', 'Behind the head']];
    POS.forEach(function (p) {
      var b = c.h('<button type="button" class="sxtb-posbtn" data-pos="' + p[0] + '" aria-pressed="false"><i class="sxtb-posart is-' + p[0] + '" aria-hidden="true"></i><span>' + p[1] + '</span></button>');
      b.onclick = function () { st.pos = p[0]; redraw(); };
      posBox.appendChild(b);
    });
    posSync = function () {
      var cur = st.pos === 'auto' ? (job.mask ? 'head' : 'top') : st.pos;
      posBox.querySelectorAll('button').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset.pos === cur));
        if (b.dataset.pos === 'head') { b.disabled = !job.mask; b.title = !job.mask ? 'Ready once the subject is found' : ''; }
      });
    };
    field('Position', posBox);

    if (kind === 'text') {
      /* Style: looks that switch on and off, each drawn in the preview by the page's own painter */
      var looks = c.h('<div class="sxtb-looks" role="group" aria-label="Style"></div>');
      drawLooks = function () {
        looks.innerHTML = '';
        TB_LOOKS.forEach(function (lk) {
          var b = c.h('<button type="button" class="sxtb-look' + (lk.dark ? ' is-dark' : '') + '" data-look="' + lk.id + '" aria-pressed="' + lk.on(wk) + '"><span class="sxtb-look-art" aria-hidden="true"></span><span class="sxtb-look-n">' + lk.name + '</span></button>');
          var a = b.firstChild, u = lk.thumb ? thumb(lk.thumb) : '';
          if (u) { var im = new Image(); im.alt = ''; im.draggable = false; im.src = u; a.appendChild(im); }
          else { var s = document.createElement('b'); s.textContent = 'Aa'; s.style.cssText = lk.css || ''; a.appendChild(s); }
          b.onclick = function () {
            lk.set(wk, !lk.on(wk), c);
            if (wk.tfx && LE.Scene && LE.Scene.tfxOf) wk.tfx = LE.Scene.tfxOf(wk.tfx) || null;
            if (lk.id === 'outline' || lk.id === 'hollow' || lk.id === 'gradient' || lk.id === 'label') st.ink = false;
            if (lk.id === 'stack') st.auto = false;
            drawLooks(); drawColors(); redraw();
          };
          looks.appendChild(b);
        });
      };
      var styleF = field('Style', looks);
      var wa = c.h('<button type="button" class="btn btn-sm sxtb-wa">' + c.ic('sparkle') + '<span>Use word art</span></button>');
      wa.title = 'Brush, neon, 3D, foil and more, behind the subject';
      wa.onclick = function () { wordArtLab({ words: String(wk.text || '').trim() }); };
      styleF.appendChild(wa);
      styleF.insertAdjacentHTML('beforeend', '<small class="sxtb-tip">Styles combine. Word art opens its own studio with your words, then comes back here.</small>');

      var fonts = c.h('<div class="sxtb-fonts" role="group" aria-label="Font"></div>');
      var list = TB_FONTS.indexOf(wk.font) < 0 ? [wk.font].concat(TB_FONTS.slice(0, 5)) : TB_FONTS.slice();
      var drawFonts = null;
      var setFont = function (fam) { wk.font = fam; if (list.indexOf(fam) < 0) list = [fam].concat(list.slice(0, 5)); drawFonts(); relaid(); loadFont(); };
      drawFonts = function () {
        fonts.innerHTML = '';
        list.forEach(function (fam) {
          var b = c.h('<button type="button" class="sxtb-font" aria-pressed="' + (fam === wk.font) + '"><span>' + c.esc(fam) + '</span></button>');
          b.firstChild.style.fontFamily = c.fontCss(fam);
          b.onclick = function () { setFont(fam); };
          fonts.appendChild(b);
          if (LE.fonts && LE.fonts.load) LE.fonts.load(fam, { weights: [400], text: fam }).catch(function () {});
        });
        var more = c.h('<button type="button" class="sxtb-font is-more" aria-expanded="false">' + c.ic('search') + '<span>More fonts</span></button>');
        more.onclick = function () {
          var M = LE.modules;
          var host = form.querySelector('.sxtb-morefonts');
          if (host) { host.remove(); more.setAttribute('aria-expanded', 'false'); return; }
          host = c.h('<div class="sxtb-morefonts"><span class="skel skel-row"></span></div>');
          fonts.parentNode.appendChild(host);
          more.setAttribute('aria-expanded', 'true');
          Promise.resolve(LE.lab || (M && M.need ? M.need('studiolab') : null)).then(function () {
            host.innerHTML = '';
            if (!LE.lab) { host.textContent = 'More fonts could not open. Try again.'; return; }
            var pk = LE.lab.fontPicker(host, { value: wk.font, sample: (shownText(wk) || 'Aa').split('\n')[0].slice(0, 12), onChange: setFont });
            var btn = pk.el.querySelector('.sx-lab-font'); if (btn) btn.click();
          }, function () { host.textContent = 'More fonts could not open. Try again.'; });
        };
        fonts.appendChild(more);
      };
      drawFonts();
      field('Font', fonts);
    }

    /* Size: the whole object grows, with everything that belongs to it (spacing, outline, shadow), about its middle */
    var sizeMax = kind === 'text' ? Math.max(60, Math.round(photo.h * 0.8), Math.round(wk.size * 1.5)) : 250;
    sizeSl = c.ui.slider({ label: 'Size', min: kind === 'text' ? 12 : 5, max: sizeMax, value: sizeNow(), reset: null, fmt: kind === 'text' ? null : function (v) { return v + '%'; },
      onInput: function (v) {
        st.auto = false;
        var cur = kind === 'text' ? wk.size : wk.w / photo.w * 100;
        if (kind === 'text' && !boxDriven(wk)) { scaleLook(wk, v / cur); wk.size = v; reflow(c, wk); }
        else scaleAll(v / cur);
        settle(); draw(); posSync();
      } });
    var sizeF = field('Size', sizeSl, 'is-slider');
    var fit = c.h('<button type="button" class="btn btn-sm sxtb-fit">' + c.ic('fit') + '<span>Fit to width</span></button>');
    fit.onclick = function () {
      if (kind === 'text' && !boxDriven(wk)) { var s0 = wk.size; fitHeadline(c, wk, photo); var s1 = wk.size; wk.size = s0; var ls1 = wk.letterSpacing; scaleLook(wk, s1 / s0); wk.size = s1; wk.letterSpacing = ls1; st.auto = !orig; }
      else scaleAll(photo.w * 0.9 / wk.w);
      moveTo(0.5, midY());
      redraw();
    };
    sizeF.appendChild(fit);

    if (kind === 'text') {
      field('Weight', c.ui.seg([[400, 'Regular'], [700, 'Bold'], [900, 'Black']], wk.weight === 'bold' ? 700 : wk.weight === 'normal' ? 400 : (wk.weight || 400), function (v) { wk.weight = v; relaid(); loadFont(); }));
      field('Letter spacing', c.ui.slider({ label: 'Letter spacing', min: -20, max: 60, value: Math.round((wk.letterSpacing || 0) / Math.max(1, wk.size || 100) * 100), reset: 0, fmt: function (v) { return v + '%'; },
        onInput: function (v) { wk.letterSpacing = Math.round(v / 100 * (wk.size || 100) * 10) / 10; relaid(); } }), 'is-slider');
      field('Line spacing', c.ui.slider({ label: 'Line spacing', min: 70, max: 250, value: Math.round((wk.lineHeight || 1.2) * 100), reset: 100, fmt: function (v) { return (v / 100).toFixed(2); },
        onInput: function (v) { wk.lineHeight = v / 100; relaid(); } }), 'is-slider');
      field('Align', c.ui.seg([['left', 'Left'], ['center', 'Centre'], ['right', 'Right']], wk.align || 'left', function (v) { wk.align = v; redraw(); }));

      var cols = c.h('<div class="sxtb-colors" role="group" aria-label="Colour"></div>');
      drawColors = function () {
        cols.innerHTML = '';
        var cur = String(wk.color || '').toLowerCase(), special = !!wk.fill || clear(wk.color);
        var known = !special && TB_COLORS.some(function (x) { return x[0].toLowerCase() === cur; });
        var pick = function (v) {
          st.ink = false;
          if (clear(wk.color) && wk.stroke) wk.stroke = Object.assign({}, wk.stroke, { color: v });   /* hollow letters: the outline is their colour */
          else { wk.color = v; if (wk.fill) wk.fill = null; }
        };
        TB_COLORS.forEach(function (cl) {
          var b = c.h('<button type="button" class="sxtb-color" aria-label="' + cl[1] + '" title="' + cl[1] + '" aria-pressed="' + (!special && cl[0].toLowerCase() === cur) + '"><i></i></button>');
          b.firstChild.style.background = cl[0];
          b.onclick = function () { pick(cl[0]); drawColors(); drawLooks(); redraw(); };
          cols.appendChild(b);
        });
        var shown = special ? ((wk.fill && wk.fill.colors && wk.fill.colors[0]) || (wk.stroke && wk.stroke.color) || '#FFFFFF') : (wk.color || '#FFFFFF');
        var own = c.ui.swatchBtn(shown, special ? (wk.fill ? 'Gradient or texture' : 'Hollow letters') : known ? 'Other colour' : 'Your colour', function (btn) {
          c.colorPop(btn, { value: shown, title: 'Text colour', onChange: function (v) { pick(v); btn.querySelector('i').style.background = v; redraw(); } });
        });
        own.classList.add('sxtb-own');
        if (!known) own.setAttribute('aria-pressed', 'true');
        cols.appendChild(own);
      };
      drawColors();
      field('Colour', cols);
      field('Capitals', c.ui.toggle('All capitals', !!wk.uppercase, function (on) { wk.uppercase = !!on; relaid(); loadFont(); }), 'is-toggle');
      drawLooks();
    } else {
      field('See-through', c.ui.slider({ label: 'See-through', min: 10, max: 100, value: Math.round((wk.opacity == null ? 1 : wk.opacity) * 100), reset: 100, fmt: function (v) { return v + '%'; },
        onInput: function (v) {
          var f = v / 100 / ((wk.opacity == null ? 1 : wk.opacity) || 1);
          wk.opacity = v / 100;
          kids.forEach(function (k) { k.opacity = Math.max(0, Math.min(1, (k.opacity == null ? 1 : k.opacity) * f)); });
          draw();
        } }), 'is-slider');
    }
    form.insertAdjacentHTML('beforeend', '<p class="sxtb-privacy">Your photo never leaves this device.</p>');

    /* ---- subject: found on this device ---- */
    function show(state, msg, frac, acts) {
      job.state = state;
      /* The working overlay over the preview while the subject is found (le-ai-shimmer.js), under the message box. */
      var working = (state === 'busy' || state === 'download') && !job.closed;
      if (working && !job.shim && LE.aiWorking) job.shim = LE.aiWorking(stage, { before: busy });
      if (job.shim) { if (working) job.shim.setProgress(frac); else { job.shim.stop(); job.shim = null; } }
      stage.classList.toggle('is-busy', state === 'busy' || state === 'download');
      stage.classList.toggle('is-ask', state === 'ask' || state === 'error');
      busy.hidden = state === 'ready';
      busy.querySelector('.sxtb-msg').textContent = msg || '';
      var bar = busy.querySelector('.sxtb-bar');
      bar.hidden = !(state === 'busy' || state === 'download');
      bar.classList.toggle('is-busy', frac == null);
      bar.firstChild.style.width = frac == null ? '' : Math.round(frac * 100) + '%';
      busy.querySelector('.sxtb-spin').hidden = !(state === 'busy' || state === 'download');
      var ac = busy.querySelector('.sxtb-acts');
      ac.innerHTML = '';
      (acts || []).forEach(function (a) {
        var b = c.h('<button type="button" class="btn btn-sm' + (a.primary ? ' btn-primary' : '') + '">' + c.esc(a.label) + '</button>');
        b.onclick = a.fn;
        ac.appendChild(b);
      });
      go.disabled = state !== 'ready';
      note.textContent = state === 'ready' ? 'Found on this device.' : state === 'error' ? '' : state === 'ask' ? '' : (editing ? 'Save changes' : orig ? 'Put behind subject' : 'Insert') + ' is ready once the subject is found.';
    }
    function ready(mask, model, asset) {
      job.mask = alphaMask(mask); job.model = model; job.asset = asset || null;
      job.top = subjectTop(job.mask, crop);
      job.grid = gridOf(mem && mem.canvas, job.mask, crop);
      MASKS[photo.src] = { mask: job.mask, model: model, asset: job.asset };
      show('ready');
      paintPhoto(); redraw();
    }
    function fail(code, extra) {
      var acts = [{ label: 'Pick another photo', fn: function () { job.closed = true; if (job.ac) job.ac.abort(); pickPhoto(c); } }];
      var msg = {
        small: 'This photo is too small to find a subject (it needs at least ' + TB_MIN + ' pixels on each side). Pick a larger photo.',
        'no-subject': 'No clear subject found. This works best with one person, pet or object that stands out from the background. Try another photo, or cut it out by hand in Remove background.',
        offline: 'You are offline, and the subject finder is not on this device yet. Connect once to download it; after that it works offline.',
        download: 'The download did not finish. Check your connection and try again.',
        quota: 'There is not enough free space on this device for the download. Free up some space and try again.',
        unsupported: 'This browser cannot run the subject finder. Try a recent Chrome, Edge, Firefox or Safari.',
        memory: 'This device ran out of memory for this photo. Close other tabs or apps and try again.'
      }[code] || 'Finding the subject stopped' + (extra ? ': ' + extra : '.') + ' Try again.';
      if (code !== 'small' && code !== 'unsupported') acts.unshift({ label: 'Try again', primary: true, fn: function () { detect(); } });
      if (code === 'no-subject' && window.LEStudioCutout) acts.push({ label: 'Cut out by hand', fn: function () { c.closeModal(); c.scene.select([photo.id]); window.LEStudioCutout.open(photo.id); } });
      show('error', msg, null, acts);
    }
    function detect(confirmed) {
      if (job.closed) return;
      var have = MASKS[photo.src];
      if (have) return ready(have.mask, have.model, have.asset);
      if (tg.copy && tg.copy.cutout && c.mem[tg.copy.cutout.asset] && c.mem[tg.copy.cutout.asset].canvas) return ready(c.mem[tg.copy.cutout.asset].canvas, tg.copy.cutout.model, tg.copy.cutout.asset);
      if (!mem || !mem.canvas) {
        show('busy', 'Loading the photo...');
        setTimeout(function () { mem = c.mem[photo.src]; if (mem && mem.canvas && !job.closed) { job.grid = gridOf(mem.canvas, null, crop); paintPhoto(); redraw(); } detect(confirmed); }, 400);
        return;
      }
      if (Math.min(mem.canvas.width, mem.canvas.height) < TB_MIN) return fail('small');
      show('busy', 'Finding the subject on this device...');
      var M = LE.modules, bg, model;
      Promise.resolve(window.LEStudioCutout || (M && M.need ? M.need('cutout') : null)).then(remover).then(function (b) {
        bg = b;
        var pref = window.LEStudioCutout && LEStudioCutout.model ? LEStudioCutout.model() : 'u2netp';
        var cands = [pref, 'u2net-int8', 'u2netp'].filter(function (m, i, a) { var d = bg.model(m); return d && d.subject !== 'people' && a.indexOf(m) === i; });
        return cands.reduce(function (p, m) { return p.then(function (got) { return got || bg.isCached(m).then(function (y) { return y ? m : null; }); }); }, Promise.resolve(null))
          .then(function (cached) {
            model = cached || 'u2netp';
            if (cached) return true;
            if (navigator.onLine === false) { var e = new Error('offline'); e.code = 'offline'; throw e; }
            return bg.downloadSize(model).then(function (ds) {
              job.bytes = ds.bytes;
              var d = LE.downloads && typeof LE.downloads.request === 'function' ? LE.downloads : null;
              if (confirmed) return d ? Promise.resolve(d.request({ id: model, name: 'Subject finder', bytes: ds.bytes, kind: 'model', quiet: true, confirmed: true })).then(function () { return true; }, function () { return true; }) : true;
              if (!d) return ds.bytes <= 60e6;
              return Promise.resolve(d.request({ id: model, name: 'Subject finder', bytes: ds.bytes, kind: 'model', reason: 'Put text behind a subject', quiet: true })).then(function (r) {
                if (r && r.why === 'space') { var q = new Error('quota'); q.code = 'quota'; throw q; }
                return !!(r && r.ok);
              });
            });
          });
      }).then(function (ok) {
        if (job.closed) return null;
        if (!ok) {
          show('ask', 'To find the subject, this device needs the subject finder once: a ' + mb(job.bytes || 5e6) + ' MB download. After that it works offline, and your photo never leaves this device.', null,
            [{ label: 'Download ' + mb(job.bytes || 5e6) + ' MB and continue', primary: true, fn: function () { detect(true); } }]);
          return null;
        }
        job.ac = new AbortController();
        return bg.gate(model, { title: 'Text behind subject', run: function () {
          return bg.cutout(mem.canvas, { model: model, signal: job.ac.signal, onProgress: function (p) {
            if (job.closed) return;
            if (p.stage === 'running') show('busy', 'Finding the subject on this device...');
            else if (p.total && !p.cached) show('download', 'Downloading the subject finder: ' + mb(p.loaded || 0) + ' of ' + mb(p.total) + ' MB (once only)', Math.min(1, (p.loaded || 0) / p.total));
            else show('busy', 'Getting the subject finder ready...');
          } }).catch(function (e) {
            /* Not a fault of this device (no subject, offline, cancelled): handed back without the support gate recording a failure. */
            if (e && (e.name === 'AbortError' || /^(cancelled|offline|download|quota|no-subject)$/.test(e.code || ''))) return { failed: e };
            throw e;
          });
        } }).then(function (res) {
          if (res && res.failed) throw res.failed;
          if (job.closed) return;
          if (!res || !res.mask) { fail('unsupported'); return; }
          ready(res.mask, model, null);
        });
      }).catch(function (err) {
        if (job.closed || (err && (err.name === 'AbortError' || err.code === 'cancelled'))) return;
        fail((err && err.code) || 'engine', err && err.message);
      });
    }

    /* ---- insert: one undo step, and only what was changed is written ---- */
    /* was is the layer as it was: a number that did not move is written back to the digit, never rounded */
    function tidy(l, was) {
      ['x', 'y', 'w', 'h'].forEach(function (k) { if (was && Math.abs(l[k] - was[k]) < 0.005) l[k] = was[k]; else l[k] = Math.round(l[k] * 100) / 100; });
      if (l.type === 'text') { l.text = l.text || ' '; if (l.letterSpacing && !(was && was.letterSpacing === l.letterSpacing)) l.letterSpacing = Math.round(l.letterSpacing * 10) / 10; }
      return l;
    }
    go.onclick = function () {
      if (job.state !== 'ready' || go.disabled) return;
      go.disabled = true;
      go.classList.add('is-busy');
      var asset = job.asset ? Promise.resolve(job.asset) : window.LEStudioCutout.storeMask(job.mask);
      asset.then(function (aid) {
        job.asset = aid;
        if (MASKS[photo.src]) MASKS[photo.src].asset = aid;
        var itemId = orig ? orig.id : null, copy = tg.copy && c.L(tg.copy.id) ? tg.copy : null;
        tidy(wk, orig); kids.forEach(function (k, i) { tidy(k, kids0[i]); });
        c.batch(function () {
          var ls, pi, sp;
          if (!itemId) {
            itemId = c.scene.add(clone(wk));
            pi = c.scene.layers().findIndex(function (x) { return x.id === photo.id; });
            c.scene.order(itemId, pi + 1);
          } else if (kind === 'group') {
            kids.forEach(function (k, i) { writeDiff(c, k.id, kids0[i], k); });   /* the group's own box follows its members */
          } else writeDiff(c, itemId, orig, wk);
          ls = c.scene.layers(); sp = span(ls, byId(ls, itemId));
          pi = ls.findIndex(function (x) { return x.id === photo.id; });
          if (pi >= 0 && sp.lo < pi) {   /* the object was under the photo: it comes to the front, in its own order */
            sp.list.forEach(function (x) { c.scene.order(x.id, 'front'); });
            ls = c.scene.layers(); sp = span(ls, byId(ls, itemId));
          }
          if (!copy) {
            var spec = clone(photo);
            delete spec.id; delete spec.slot; delete spec.groupId; delete spec.anim; delete spec.link;
            spec.name = SUBJECT;
            spec.cutout = { asset: aid, enabled: true, model: job.model || '', feather: 0, refine: 'guided', version: 1, outline: null };
            var cid = c.scene.add(spec);
            ls = c.scene.layers(); sp = span(ls, byId(ls, itemId));
            c.scene.order(cid, sp.hi + 1);
          } else {
            var ci = ls.findIndex(function (x) { return x.id === copy.id; });
            if (ci < sp.hi) c.scene.order(copy.id, sp.hi);   /* the subject's copy goes above an object that was put on top of it */
          }
        });
        c.closeModal();
        c.scene.select([itemId]);
        if (c.markDirty) c.markDirty();
        c.toast(editing ? 'Text behind updated.' : 'Your ' + noun + ' now sit' + (kind === 'text' ? '' : 's') + ' behind the subject. Select ' + (kind === 'text' ? 'them' : 'it') + ' any time to edit.', { action: { label: 'Undo', fn: function () { c.scene.undo(); } } });
      }).catch(function (err) {
        if (window.console) console.error(err);
        go.disabled = false; go.classList.remove('is-busy');
        note.textContent = 'This could not be saved on this device. Try again.';
      });
    };

    if (opts.fresh && kind !== 'text') scaleAll(Math.min(photo.w * 0.86 / wk.w, photo.h * 0.6 / wk.h));
    settle(); layout(); sync();   /* the place, size and ink are known before the first frame */
    requestAnimationFrame(function () { paintPhoto(); draw(); loadFont(); });
    if (window.ResizeObserver) { var ro = new ResizeObserver(function () { if (job.closed || !stage.isConnected) { ro.disconnect(); return; } paintPhoto(); draw(); }); ro.observe(stage); }
    detect();
    /* mask(canvas): a subject mask the caller already has (white or opaque where the subject is), in place of the finder */
    return { state: function () { return job.state; }, layer: function () { return clone(wk); }, drawn: function () { return rend.n; }, kind: kind,
      mask: function (cv, model) { if (job.closed || !cv || !cv.getContext) return false; if (job.ac) job.ac.abort(); ready(cv, model || 'own', null); return true; } };
  }
  /* No photo yet: the photos on this page to choose from, or add one. */
  function pickPhoto(c) {
    var ls = c.scene.layers().filter(function (l) { return l.type === 'image' && l.src && !l.model3d && !isSubjectCopy(l) && !isWordArt(l); });
    var box = c.h('<div class="sxtb-pick"><p class="sxtb-pick-lead">Pick a photo first. The words go behind the person, pet or object in it.</p><div class="sxtb-pick-grid" role="group" aria-label="Photos on this page"></div><p class="sxtb-privacy">Your photo never leaves this device.</p></div>');
    var grid = box.querySelector('.sxtb-pick-grid');
    ls.slice().reverse().slice(0, 12).forEach(function (l, i) {
      var b = c.h('<button type="button" class="sxtb-pick-item"><canvas aria-hidden="true"></canvas><span>' + c.esc(l.name || ('Photo ' + (i + 1))) + '</span></button>');
      var m = c.mem[l.src], cv = b.firstChild;
      if (m && m.canvas) { var s = 160 / Math.max(m.canvas.width, m.canvas.height); cv.width = Math.max(1, Math.round(m.canvas.width * s)); cv.height = Math.max(1, Math.round(m.canvas.height * s)); cv.getContext('2d').drawImage(m.canvas, 0, 0, cv.width, cv.height); }
      b.onclick = function () { c.scene.select([l.id]); LIVE = openDialog(c, l.id); };
      grid.appendChild(b);
    });
    if (!ls.length) grid.outerHTML = '<p class="sxtb-pick-none">There is no photo on this page yet.</p>';
    c.openModal('Text behind <em>subject</em>', box);
    var foot = c.modalFoot();
    if (foot) {
      foot.innerHTML = '';
      var cancel = c.h('<button type="button" class="btn">Cancel</button>');
      var add = c.h('<button type="button" class="btn btn-primary">' + c.ic('image') + '<span>Add a photo</span></button>');
      cancel.onclick = function () { c.closeModal(); };
      add.onclick = function () { c.closeModal(); c.cmd('addPhoto'); };
      foot.appendChild(cancel); foot.appendChild(add);
    }
    return null;
  }
  var LIVE = null;   /* the open dialog, for tests and agents: state(), layer() (the object as it would be written), drawn() */
  CMDS.textBehindOpen = function (c, id) { return (LIVE = openDialog(c, typeof id === 'string' && id ? id : null)); };

  (H.textEffects = H.textEffects || []).push(function (c, body, ids, l) { posterType(c, body, ids, l); });
  P._textFx = { posterType: posterType, textBehind: textBehind, photoUnder: photoUnder, openDialog: function (c, id, o) { return (LIVE = openDialog(c, id, o)); }, behindPair: behindPair };
  LE.studioTextFx = { textBehind: function (id, opts) { return textBehind(window.LEStudio, id, opts); }, photoUnder: function (id) { var c = window.LEStudio; return photoUnder(c, c.L(id)); },
    open: function (id, opts) { return (LIVE = openDialog(window.LEStudio, id || null, opts)); }, live: function () { return LIVE; },
    behindPair: function (id) { var c = window.LEStudio; var p = behindPair(c, c.L(id)); return p ? { copy: p.copy.id, photo: p.photo && p.photo.id, text: p.text.id } : null; } };
})();
