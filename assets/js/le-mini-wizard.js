/* JustEdit mini apps: the wizard, and the AI prompt and import step (docs/MINIAPPS.md, "The wizard" and "AI prompt and
   import"). Loaded by the studio the first time a person opens the wizard (LE.miniShell.parts.wizard).

   The wizard is a mode of the studio, not a window over it: its panel takes the place of the library and the settings,
   and the real pages stay live beside it (above it on a phone), so text can still be typed on the page and elements
   dragged. Steps come from the app (`wizard: [{ id, title, kind, ids, group, note }]`) or from the studio's default.
   Kinds: profile, template, style, controls, import, elements, review. Everything done in it is one Undo step once it
   closes (the studio folds the history).

   The import step draws what an app's `ai` block describes: a few questions, a prompt to copy, links that only open
   ChatGPT, Gemini or Grok in a new tab, a box to paste the answer into, a live count of what was read, and Add or
   Replace. Nothing is sent anywhere by this file. ES2018. */
(function (global) {
  'use strict';
  var LE = global.LE = global.LE || {}, Shell = LE.miniShell, doc = document;
  if (!Shell || Shell.parts.wizard) return;
  var ASSISTANTS = [['Open ChatGPT', 'https://chatgpt.com/'], ['Open Gemini', 'https://gemini.google.com/app'], ['Open Grok', 'https://grok.com/']];
  var ADDS = [['qr', 'qr', 'QR code', 'A link people can scan'], ['seal', 'seal', 'School seal', 'A round seal from your profile'], ['image', 'pics', 'Picture or logo', 'From this device or the samples'],
    ['sign', 'sign', 'Signature line', 'A line to sign, with a label'], ['illus', 'illus', 'Illustration', 'Drawings for school and more'], ['sticker', 'sticker', 'Sticker', 'Badges, stars and labels'],
    ['text', 'text', 'Text box', 'Words anywhere on the page'], ['icon', 'star', 'Icon', 'Simple icons in any colour']];

  Shell.parts.wizard = function (ctx) {
    var h = ctx.h, icon = ctx.icon;

    function copyText(text, area) {
      if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).catch(function () { return legacy(); });
      return legacy();
      function legacy() { return new Promise(function (res, rej) { try { area.focus(); area.select(); if (doc.execCommand('copy')) res(); else rej(new Error('no copy')); } catch (e) { rej(e); } }); }
    }

    /* ---------- the AI prompt and import step ---------- */
    function importStep(host) {
      var def = ctx.def(), ai = def.ai || {}, name = String(ai.name || 'content'), answers = {}, last = null, timer = 0;
      (ai.ask || []).forEach(function (c) { if (c && c.id) answers[c.id] = c.value != null ? ctx.clone(c.value) : c.type === 'toggle' ? false : c.type === 'number' || c.type === 'range' ? (c.min || 0) : c.type === 'select' ? ((c.options && c.options[0] && (Array.isArray(c.options[0]) ? c.options[0][0] : c.options[0])) || '') : c.type === 'lines' ? [] : ''; });
      function prompt() { try { return String(ai.prompt ? ai.prompt(ctx.spec(), ctx.clone(answers)) : ''); } catch (e) { if (global.console) console.error(e); return ''; } }
      function sec(n, title, kids) { return h('section', { class: 'mw-sec' }, [h('h3', { class: 'mw-sec-h' }, [h('span', { class: 'mw-num', text: String(n) }), h('span', { text: title })])].concat(kids)); }

      var askHost = h('div', { class: 'mw-form' }), n = 1, out = [];
      if ((ai.ask || []).length) { out.push(sec(n++, 'Say what you need', [askHost])); ctx.form(askHost, ai.ask, answers, function () { area.value = prompt(); }); }

      var area = h('textarea', { class: 'textarea mw-prompt', rows: '6', readonly: true, 'aria-label': 'The prompt to copy', spellcheck: 'false' });
      area.value = prompt();
      var copyB = h('button', { class: 'btn btn-primary mw-copy' }, [icon('copy'), h('span', { class: 'ms-morph', text: 'Copy prompt' })]);
      copyB.addEventListener('click', function () {
        copyText(area.value, area).then(function () { ctx.morph(copyB, 'Copied'); ctx.say('Prompt copied. Paste it into the assistant.', { done: true }); }, function () { area.focus(); area.select(); ctx.say('Select the prompt and copy it yourself: this browser would not copy it.', { bad: true }); });
      });
      var links = h('div', { class: 'mw-links', role: 'group', 'aria-label': 'Open an assistant in a new tab' }, ASSISTANTS.map(function (a) { return h('a', { class: 'btn mw-link', href: a[1], target: '_blank', rel: 'noopener noreferrer' }, [h('span', { text: a[0] }), icon('link')]); }));
      out.push(sec(n++, 'Copy this into an AI assistant', [area, h('div', { class: 'mw-row' }, [copyB]), links, h('p', { class: 'mw-fine', text: 'JustEdit sends nothing. You copy the prompt and paste the answer yourself, so you choose what the assistant sees.' })]));

      var paste = h('textarea', { class: 'textarea mw-paste', rows: '7', 'aria-label': 'Paste the answer here', placeholder: 'Paste what the assistant wrote', spellcheck: 'false' });
      var found = h('p', { class: 'mw-found', role: 'status', 'aria-live': 'polite', text: 'Nothing pasted yet.' });
      var notes = h('ul', { class: 'mw-notes', hidden: true });
      var addB = h('button', { class: 'btn btn-primary mw-add', disabled: true }, [h('span', { class: 'ms-morph', text: ai.addLabel || 'Add these ' + name })]);
      var repB = h('button', { class: 'btn mw-replace', disabled: true }, [h('span', { class: 'ms-morph', text: ai.replaceLabel || 'Replace the ' + name })]);
      var exB = ai.example ? h('button', { class: 'btn mw-example', text: 'Show an example answer' }) : null;
      function read() {
        var text = paste.value;
        last = null; notes.textContent = ''; notes.hidden = true;
        found.classList.remove('is-ok', 'is-bad');
        if (!text.trim()) { found.textContent = 'Nothing pasted yet.'; addB.disabled = repB.disabled = true; return; }
        try {
          var res = ai.parse(text, ctx.spec());
          if (!res || !res.patch || typeof res.patch !== 'object' || !Object.keys(res.patch).length) throw new Error('Nothing could be read from that. Paste the whole answer.');
          last = res;
          var count = Number(res.count) || 0;
          found.textContent = res.summary ? String(res.summary) : 'Found ' + count + ' ' + name + '.';
          found.classList.add('is-ok');
          var ns = Array.isArray(res.notes) ? res.notes : res.notes ? [res.notes] : [];
          ns.slice(0, 6).forEach(function (t) { notes.appendChild(h('li', { text: String(t).slice(0, 200) })); });
          notes.hidden = !ns.length;
        } catch (e) {
          found.textContent = e && e.message && e.message.length < 200 ? e.message : 'Nothing could be read from that. Paste the whole answer.';
          found.classList.add('is-bad');
        }
        addB.disabled = repB.disabled = !last;
      }
      paste.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(read, 160); });
      function apply(mode, b) {
        clearTimeout(timer); read();
        if (!last) return;
        var spec = ctx.spec(), p = last.patch, out2 = {};
        if (mode === 'add') {
          if (typeof ai.add === 'function') { try { out2 = ai.add(ctx.clone(spec), ctx.clone(p)) || {}; } catch (e) { if (global.console) console.error(e); out2 = {}; } }
          else Object.keys(p).forEach(function (k) { out2[k] = Array.isArray(spec[k]) && Array.isArray(p[k]) ? spec[k].concat(p[k]) : p[k]; });
        } else out2 = p;
        if (!ctx.patch(out2, { force: true })) { ctx.say('That is already on your pages.'); return; }
        ctx.morph(b, mode === 'add' ? 'Added' : 'Replaced');
        ctx.say((Number(last.count) || '') + ' ' + name + (mode === 'add' ? ' added' : ' put in') + '. Undo takes ' + (mode === 'add' ? 'them out' : 'you back') + '.', { done: true });
        addB.disabled = repB.disabled = true;
      }
      addB.addEventListener('click', function () { apply('add', addB); });
      repB.addEventListener('click', function () { apply('replace', repB); });
      if (exB) exB.addEventListener('click', function () { paste.value = String(ai.example); read(); paste.focus(); });
      out.push(sec(n++, 'Paste the answer here', [paste, exB ? h('div', { class: 'mw-row' }, [exB]) : null, found, notes, h('div', { class: 'mw-row mw-apply' }, [addB, repB])]));
      out.forEach(function (s) { host.appendChild(s); });
      return { destroy: function () { clearTimeout(timer); } };
    }

    /* ---------- the other steps ---------- */
    function elementsStep(host) {
      var grid = h('div', { class: 'mw-adds' }, ADDS.map(function (a) {
        var b = h('button', { class: 'ms-item ms-addtile', 'data-add': a[0] }, [h('span', { class: 'ms-item-ico' }, [icon(a[1])]), h('span', { class: 'ms-item-t' }, [h('b', { text: a[2] }), h('small', { text: a[3] })])]);
        b.addEventListener('click', function () { ctx.addElement(a[0]); });
        return b;
      }));
      var listBox = h('div', { class: 'mw-onpage' });
      function draw() {
        var list = ctx.extras();
        listBox.textContent = '';
        if (!list.length) { listBox.appendChild(h('p', { class: 'mw-fine', text: 'Nothing added yet. Whatever you add lands on the page you are looking at: drag it where you want it.' })); return; }
        listBox.appendChild(h('h3', { class: 'ms-h', text: 'On your pages' }));
        var ul = h('ul', { class: 'mw-onlist' });
        list.forEach(function (e) {
          var nm = e.kind === 'line' && e.props.sign ? 'Signature line' : ({ image: 'Picture', illus: 'Illustration', icon: 'Icon', sticker: 'Sticker', qr: 'QR code', text: 'Text box', shape: 'Shape', line: 'Line', seal: 'School seal' })[e.kind];
          var edit = h('button', { class: 'ms-mini', text: 'Change' }), del = h('button', { class: 'ms-mini ms-mini-del', text: 'Remove' });
          edit.addEventListener('click', function () { ctx.part('elements').then(function (E) { E.select(e.id); ctx.reveal(); }); });
          del.addEventListener('click', function () { ctx.part('elements').then(function (E) { E.remove(e.id); }); });
          ul.appendChild(h('li', null, [h('span', { text: nm + (e.every ? ', every page' : ', page ' + e.page) }), h('span', { class: 'mw-onacts' }, [edit, del])]));
        });
        listBox.appendChild(ul);
      }
      host.appendChild(grid); host.appendChild(listBox);
      draw();
      var off = ctx.on(draw);
      return { destroy: off };
    }
    function reviewStep(host) {
      var info = h('p', { class: 'mw-review-info' });
      function draw() { var l = ctx.last(); info.textContent = l ? (l.pages.length === 1 ? 'One page' : l.pages.length + ' pages') + ' on ' + l.paper.name + (l.paper.landscape ? ', sideways' : '') + '. Look them over beside this panel, then print or download.' : ''; }
      function big(ico, title, sub, fn, primary) {
        var b = h('button', { class: 'ms-item mw-out' + (primary ? ' is-primary' : '') }, [h('span', { class: 'ms-item-ico' }, [icon(ico)]), h('span', { class: 'ms-item-t' }, [h('b', { text: title }), h('small', { text: sub })])]);
        b.addEventListener('click', fn);
        return b;
      }
      host.appendChild(info);
      host.appendChild(h('div', { class: 'mw-outs' }, [
        big('print', 'Print', 'Print, or save as a PDF with sharp text', function () { ctx.out.print(); }, true),
        big('pdf', 'Download PDF', 'Every page in one PDF file', function () { ctx.out.pdf(); }),
        big('pics', 'Download pictures', 'A PNG picture of each page', function () { ctx.out.pictures(); }),
        big('file', 'Save a copy on this device', 'Come back to these pages later', function () { ctx.out.save(); })
      ]));
      host.appendChild(h('p', { class: 'mw-fine', text: 'Works offline. Your bills, IDs, and photos never leave your device.' }));
      draw();
      var off = ctx.on(draw);
      return { destroy: off };
    }

    function open(o) {
      var host = o.host, steps = o.steps || [], at = 0, cur = null, dead = false;
      var count = h('small', { class: 'mw-count' }), title = h('h2', { class: 'mw-title', tabindex: '-1' });
      var closeB = h('button', { class: 'btn ms-btn mw-close' }, [icon('close'), h('span', { text: 'Close wizard' })]);
      var dots = h('ol', { class: 'mw-steps' });
      var note = h('p', { class: 'mw-note' }), body = h('div', { class: 'mw-step' });
      /* the selected element's own settings sit at the top of the wizard while it is open */
      var scroller = h('div', { class: 'mw-body' }, [ctx.selBox, note, body]);
      var backB = h('button', { class: 'btn ms-btn mw-back' }, [h('span', { text: 'Back' })]);
      var nextB = h('button', { class: 'btn btn-primary ms-btn mw-next' }, [h('span', { class: 'mw-next-t', text: 'Next' })]);
      host.textContent = '';
      [h('header', { class: 'mw-head' }, [h('div', { class: 'mw-head-t' }, [count, title]), closeB]), dots, scroller, h('footer', { class: 'mw-foot' }, [backB, nextB])].forEach(function (n) { host.appendChild(n); });
      steps.forEach(function (s, i) {
        var b = h('button', { class: 'mw-dot', 'aria-label': 'Step ' + (i + 1) + ': ' + (s.title || s.kind), title: s.title || s.kind }, [h('span', { text: String(i + 1) })]);
        b.addEventListener('click', function () { show(i, true); });
        dots.appendChild(h('li', null, [b]));
      });
      /* a step with when(spec) false (a sudoku has no words to import) is stepped over by Back and Next, and dimmed */
      function live(i) { var s = steps[i]; try { return !s || typeof s.when !== 'function' || s.when(ctx.spec()) !== false; } catch (e) { return true; } }
      function near(i, dir) { var j = i; while (j >= 0 && j < steps.length && !live(j)) j += dir; return j >= 0 && j < steps.length ? j : -1; }
      function leave() { if (cur) { if (cur.view) ctx.dropView(cur.view); if (cur.handle && cur.handle.destroy) { try { cur.handle.destroy(); } catch (e) { /* gone */ } } cur = null; } }
      function show(i, focus) {
        if (dead || !steps.length) return;
        i = Math.max(0, Math.min(steps.length - 1, i));
        leave();
        ctx.deselect();
        at = i;
        var s = steps[i];
        cur = { id: s.id };
        count.textContent = 'Step ' + (i + 1) + ' of ' + steps.length;
        title.textContent = s.title || s.kind;
        note.textContent = s.note || DEFAULT_NOTE[s.kind] || '';
        note.hidden = !note.textContent;
        [].forEach.call(dots.children, function (li, k) { var b = li.firstChild; li.className = (k < i ? 'is-done' : k === i ? 'is-on' : '') + (k !== i && !live(k) ? ' is-skip' : ''); if (k === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
        body.textContent = '';
        body.className = 'mw-step mw-step-' + s.kind;
        if (s.kind === 'profile') {
          var ph = h('div', { class: 'mw-form' });
          body.appendChild(ph);
          var myCur = cur;
          ctx.part('profile').then(function (P) { if (cur === myCur) P.mount(ph, function () { ctx.profile.use(true); }); }).catch(ctx.noop);
        } else if (s.kind === 'template') {
          ctx.templateGrid(body);
        } else if (s.kind === 'style') {
          var sh = h('div', { class: 'mw-form' });
          body.appendChild(sh);
          cur.view = ctx.addView({ key: 'wz-' + s.id, host: sh, ids: Array.isArray(s.ids) ? s.ids : [], look: true });
        } else if (s.kind === 'controls') {
          var ch = h('div', { class: 'mw-form' });
          body.appendChild(ch);
          cur.view = ctx.addView({ key: 'wz-' + s.id, host: ch, ids: Array.isArray(s.ids) ? s.ids : null, group: s.group || 'Content' });
        } else if (s.kind === 'import') cur.handle = importStep(body);
        else if (s.kind === 'elements') cur.handle = elementsStep(body);
        else if (s.kind === 'review') cur.handle = reviewStep(body);
        backB.disabled = near(i - 1, -1) < 0;
        var lastStep = near(i + 1, 1) < 0;
        nextB.querySelector('.mw-next-t').textContent = lastStep ? 'Finish' : 'Next';
        nextB.setAttribute('data-last', lastStep ? '1' : '0');
        scroller.scrollTop = 0;
        if (focus) title.focus({ preventScroll: true });
      }
      var DEFAULT_NOTE = {
        profile: 'Type your details once. Every maker fills them in from now on, and you can change them at any time.',
        template: 'Pick the page closest to what you want. Everything on it can be changed in the next steps.',
        style: 'A design style changes the fonts, the colours and the decoration. Original keeps the template as it is.',
        controls: 'The page beside this panel changes as you type. You can also click the text on the page itself.',
        import: 'Let an AI assistant write the content, then bring it in here. Check it before you print: assistants make mistakes.',
        elements: 'Add anything else the page needs, then drag it into place on the page.',
        review: ''
      };
      backB.addEventListener('click', function () { var j = near(at - 1, -1); if (j >= 0) show(j, true); });
      nextB.addEventListener('click', function () { var j = near(at + 1, 1); if (j < 0) ctx.closeWizard(); else show(j, true); });
      closeB.addEventListener('click', function () { ctx.closeWizard(); });
      var start = 0;
      steps.forEach(function (s, i) { if (o.step && (s.id === o.step || s.kind === o.step) && !start) start = i; });
      show(start, true);
      return {
        go: function (idOrKind) { steps.some(function (s, i) { if (s.id === idOrKind || s.kind === idOrKind) { show(i, true); return true; } return false; }); },
        next: function () { nextB.click(); }, back: function () { backB.click(); }, top: function () { scroller.scrollTop = 0; },
        state: function () { return { step: steps[at] ? steps[at].id : '', kind: steps[at] ? steps[at].kind : '', index: at, count: steps.length }; },
        destroy: function () { dead = true; leave(); host.textContent = ''; }
      };
    }
    return { open: open };
  };
})(window);
