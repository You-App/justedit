/* JustEdit mini apps: the picture picker (docs/MINIAPPS.md, "The picture picker"). Loaded by the studio the first time a
   person chooses a picture (LE.miniShell.parts.picker). One dialog for every `image` control and every picture element:

     Your photos    a picture from this device, and the ones chosen before (kept in IndexedDB "le-mini" / "pics")
     Samples        the sample photos and the JustEdit collection (assets/data/stock-local.json), all part of the site
     Stock photos   LE.stock (le-stock.js): Openverse needs no key; Pixabay, Pexels and Unsplash when the person has added
                    a key in the Design Studio. Nothing is searched until the person says yes to online libraries
                    (the same one question the Design Studio asks, remembered in localStorage "le-online-libs").
     Illustrations  LE.illus (le-illustrations.js); licences in docs/licenses/illustrations.md, none needs a credit
     Icons          assets/data/withicons/line.json (our own set)
     Stickers       assets/data/stickers.json (our own set)

   open({ title, tab, tabs, samples, needKey, shared }) → Promise<{ kind, key, svg, name, w, h, credit } | null>.
   A chosen online picture is fetched once and kept on this device with the credit its licence asks for, so it prints,
   downloads and works offline. Each library loads only when its tab is opened. ES2018. */
(function (global) {
  'use strict';
  var LE = global.LE = global.LE || {}, Shell = LE.miniShell, doc = document;
  if (!Shell || Shell.parts.picker) return;
  var TABS = [['upload', 'Your photos'], ['samples', 'Samples'], ['stock', 'Stock photos'], ['illus', 'Illustrations'], ['icons', 'Icons'], ['stickers', 'Stickers']];
  var COLLAGE = ['books-01', 'books-02', 'books-03', 'books-04', 'paper-01', 'paper-02', 'people-01', 'people-02', 'people-03', 'people-04', 'people-05', 'people-06', 'people-07', 'people-08',
    'nature-01', 'nature-02', 'garden-01', 'garden-02', 'garden-03', 'garden-04', 'garden-05', 'garden-06', 'sky-01', 'sky-02', 'sky-03', 'sky-04', 'still-01', 'still-02', 'still-03', 'still-04',
    'arch-01', 'arch-02', 'arch-03', 'arch-04', 'street-01', 'street-02', 'street-03', 'street-04', 'travel-01', 'travel-02', 'travel-03', 'travel-04', 'travel-05', 'travel-06', 'travel-07', 'travel-08', 'soft-01', 'soft-02', 'screen-01'];
  var ILLUS_PACKS = [['gfx-school', 'School'], ['', 'Everything'], ['illlustrations', 'Scenes'], ['peeps', 'People'], ['doodles', 'Doodles'], ['gfx-badges', 'Badges'], ['gfx-banners', 'Banners'], ['gfx-frames', 'Frames'], ['gfx-party', 'Party'], ['gfx-festive', 'Festivals'], ['gfx-food', 'Food'], ['coolshapes', 'Shapes'], ['flowers-original', 'Flowers']];
  var STOCK_IDEAS = ['school', 'classroom', 'books', 'science', 'sports', 'nature', 'children playing', 'library'];
  var jsonJobs = {};
  function json(url) {
    if (!jsonJobs[url]) { jsonJobs[url] = fetch(url).then(function (r) { if (!r.ok) throw new Error('This list did not load. Check your connection and try again.'); return r.json(); }); jsonJobs[url].catch(function () { delete jsonJobs[url]; }); }
    return jsonJobs[url];
  }
  function svgUrl(markup) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup); }
  function words(s) { return String(s || '').toLowerCase().split(/[^a-z0-9À-￿]+/).filter(Boolean); }

  Shell.parts.picker = function (ctx) {
    var M = ctx.M, h = ctx.h, icon = ctx.icon, openNow = null;

    function open(o) {
      o = o || {};
      if (openNow) openNow.close();
      return new Promise(function (resolve) {
        var done = false, tabs = TABS.filter(function (t) { return !o.tabs || o.tabs.indexOf(t[0]) >= 0; }), cur = '', token = 0;
        if (!tabs.length) tabs = TABS.slice();
        var dlg = ctx.dialog({ title: o.title ? String(o.title) : 'Choose a picture', sub: 'Pictures you choose are kept on this device.', cls: 'msd-picker', onClose: function () { openNow = null; if (!done) { done = true; resolve(null); } } });
        openNow = dlg;
        var tabBar = h('div', { class: 'mpk-tabs', role: 'tablist', 'aria-label': 'Where to look' });
        var panel = h('div', { class: 'mpk-panel', role: 'tabpanel', tabindex: '-1' });
        var status = h('p', { class: 'mpk-status', role: 'status', 'aria-live': 'polite' });
        dlg.body.appendChild(tabBar); dlg.body.appendChild(panel);
        dlg.foot.hidden = false; dlg.foot.appendChild(status);
        function say(t, bad) { status.textContent = t || ''; status.classList.toggle('is-bad', !!bad); }
        function finish(r) { if (done) return; done = true; dlg.close(); resolve(r); }
        function fail(e) { say((e && e.message && e.message.length < 160 ? e.message : 'That did not work. Try again.'), true); }
        /* A picture that is only markup (an icon, a sticker) becomes a kept picture when the caller needs a key. */
        function finishSvg(kind, markup, name, w, hgt) {
          if (!o.needKey) { finish({ kind: kind, svg: markup, name: name, w: w, h: hgt }); return; }
          var blob = new Blob([markup.replace(/currentColor/g, '#16131C')], { type: 'image/svg+xml' });
          finish({ kind: kind, key: ctx.keepBlob(blob, null, o.shared), name: name, w: w, h: hgt });
        }
        function tile(o2) {
          var img = h('img', { alt: '', loading: 'lazy', decoding: 'async', draggable: 'false' });
          if (o2.src) img.src = o2.src;
          var b = h('button', { class: 'mpk-tile' + (o2.cls ? ' ' + o2.cls : ''), 'aria-label': o2.label || null, title: o2.title || o2.label || null }, [h('span', { class: 'mpk-pic' }, [img]), o2.cap ? h('span', { class: 'mpk-cap', text: o2.cap }) : null]);
          b.addEventListener('click', function () { if (!b.disabled) o2.pick(b); });
          return b;
        }
        function grid(cls) { return h('div', { class: 'mpk-grid' + (cls ? ' ' + cls : '') }); }
        function chips(list, value, onPick, label) {
          var box = h('div', { class: 'mpk-chips', role: 'group', 'aria-label': label });
          list.forEach(function (c) {
            var b = h('button', { class: 'mpk-chip', 'aria-pressed': String(c[0] === value), text: c[1] });
            b.addEventListener('click', function () { [].forEach.call(box.children, function (x) { x.setAttribute('aria-pressed', String(x === b)); }); onPick(c[0]); });
            box.appendChild(b);
          });
          return box;
        }
        function searchBox(placeholder, onSearch, live) {
          var inp = h('input', { class: 'input mpk-q', type: 'search', placeholder: placeholder, 'aria-label': placeholder, autocomplete: 'off', enterkeyhint: 'search' });
          var go = h('button', { class: 'btn btn-primary mpk-go' }, [icon('search'), h('span', { text: 'Search' })]);
          var t = 0;
          function run() { clearTimeout(t); onSearch(inp.value.trim()); }
          inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); run(); } });
          if (live) inp.addEventListener('input', function () { clearTimeout(t); t = setTimeout(run, 180); });
          go.addEventListener('click', run);
          return { box: h('div', { class: 'mpk-search' }, [inp, go]), input: inp };
        }
        function more(host, fn) { var b = h('button', { class: 'btn mpk-more', text: 'Show more' }); b.addEventListener('click', function () { b.remove(); fn(); }); host.appendChild(b); return b; }
        function note(text) { return h('p', { class: 'mpk-note', text: text }); }

        /* ---- Your photos ---- */
        function tabUpload() {
          var file = h('input', { type: 'file', accept: 'image/*', hidden: true, tabindex: '-1', 'aria-hidden': 'true', class: 'mpk-file' });
          var up = h('button', { class: 'mpk-drop' }, [h('span', { class: 'mpk-drop-ico' }, [icon('upload')]), h('b', { text: 'Choose a picture from this device' }), h('small', { text: 'A photo, a logo or a scan. It stays on this device.' })]);
          function take(f) {
            if (!f) return;
            say('Reading the picture');
            ctx.shrinkPhoto(f).then(function (blob) { finish({ kind: 'image', key: ctx.keepBlob(blob, null, o.shared), w: 0, h: 0 }); }, fail);
          }
          up.addEventListener('click', function () { file.click(); });
          file.addEventListener('change', function () { var f = file.files && file.files[0]; file.value = ''; take(f); });
          ['dragenter', 'dragover'].forEach(function (ev) { up.addEventListener(ev, function (e) { e.preventDefault(); up.classList.add('is-over'); }); });
          ['dragleave', 'drop'].forEach(function (ev) { up.addEventListener(ev, function (e) { e.preventDefault(); up.classList.remove('is-over'); if (ev === 'drop' && e.dataTransfer && e.dataTransfer.files) take(e.dataTransfer.files[0]); }); });
          panel.appendChild(up); panel.appendChild(file);
          var mine = grid('is-photos'), head = h('h3', { class: 'mpk-h', text: 'Chosen before', hidden: true });
          panel.appendChild(head); panel.appendChild(mine);
          var my = token;
          ctx.pics.all().then(function (list) {
            if (my !== token) return;
            list.filter(function (x) { return x.rec && x.rec.blob && (x.rec.app === ctx.id || x.rec.app === '*') && !/svg/.test(x.rec.blob.type || ''); })
              .sort(function (a, b) { return (b.rec.at || 0) - (a.rec.at || 0); }).slice(0, 40).forEach(function (x, i) {
                var url = M.images.url(x.key);
                if (!url) { url = URL.createObjectURL(x.rec.blob); M.images.set(x.key, url); if (x.rec.credit && x.rec.credit.text) ctx.credits[x.key] = x.rec.credit; }
                mine.appendChild(tile({ src: url, label: 'Your picture ' + (i + 1), pick: function () { finish({ kind: 'image', key: x.key, credit: x.rec.credit || null }); } }));
              });
            head.hidden = !mine.firstChild;
          }).catch(ctx.noop);
        }

        /* ---- Samples ---- */
        function tabSamples() {
          var g = grid('is-photos'), all = [], shown = 0, q = '';
          var sb = searchBox('Search the samples', function (v) { q = v.toLowerCase(); draw(true); }, true);
          panel.appendChild(sb.box); panel.appendChild(g);
          var first = (o.samples || []).filter(function (n) { return /^[a-z0-9-]{1,40}$/.test(n); });
          first.concat(COLLAGE.filter(function (n) { return first.indexOf(n) < 0; })).forEach(function (n) {
            all.push({ src: M.root + 'assets/photos/collage/' + n + '.jpg', text: n.replace(/-\d+$/, ''), label: 'Sample photo: ' + n.replace(/-0?(\d+)$/, ' $1'), key: 'sample:' + n });
          });
          function match(it) { if (!q) return true; var ws = words(q); return ws.every(function (w) { return it.text.indexOf(w) >= 0; }); }
          function draw(reset) {
            if (reset) { g.textContent = ''; shown = 0; var old = panel.querySelector('.mpk-more'); if (old) old.remove(); }
            var list = all.filter(match), next = list.slice(shown, shown + 48);
            next.forEach(function (it) {
              g.appendChild(tile({ src: it.src, label: it.label, pick: function (b) {
                if (it.key) { finish({ kind: 'image', key: it.key, w: 0, h: 0 }); return; }
                b.disabled = true; say('Getting the picture');
                fetch(it.file).then(function (r) { if (!r.ok) throw new Error('That picture did not load. Check your connection and try again.'); return r.blob(); })
                  .then(function (blob) { finish({ kind: 'image', key: ctx.keepBlob(blob, null, o.shared), w: it.w, h: it.h }); }, function (e) { b.disabled = false; fail(e); });
              } }));
            });
            shown += next.length;
            if (!list.length) g.appendChild(note('Nothing matches. Try another word, or look in Stock photos.'));
            if (shown < list.length) more(panel, function () { draw(false); });
          }
          draw(true);
          var my = token;
          json(M.root + 'assets/data/stock-local.json').then(function (d) {
            if (my !== token) return;
            (d.images || []).slice().sort(function (a, b) { return (b.featured || 0) - (a.featured || 0); }).forEach(function (im) {
              if (!im || !im.thumb || !im.file) return;
              all.push({ src: M.root + im.thumb, file: M.root + im.file, w: im.w, h: im.h, text: (String(im.alt || '') + ' ' + (im.tags || []).join(' ') + ' ' + im.cat).toLowerCase(), label: String(im.alt || 'Sample picture').slice(0, 90) });
            });
            draw(true);
          }).catch(ctx.noop);
        }

        /* ---- Stock photos ---- */
        function tabStock() {
          var my = token;
          panel.appendChild(note('Getting the photo search ready'));
          ctx.need(M.root + 'assets/js/le-stock.js', function () { return !!LE.stock; }).then(function () {
            if (my !== token) return;
            panel.textContent = '';
            if (LE.stock.consent() !== 'allow') askConsent(); else build();
          }).catch(function (e) { if (my === token) { panel.textContent = ''; panel.appendChild(note('The photo search did not load. Check your connection and try again.')); } });
          function providers() { return LE.stock.providers().filter(function (p) { return !p.needsKey || p.hasKey; }); }
          function askConsent() {
            var names = providers().map(function (p) { return p.name; }), listed = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0];
            var yes = h('button', { class: 'btn btn-primary', text: 'Allow' }), no = h('button', { class: 'btn', text: 'Not now' });
            var card = h('section', { class: 'mpk-consent', role: 'group', 'aria-label': 'Search online libraries' }, [
              h('h3', { text: 'Search online photo libraries?' }),
              h('p', { text: 'When you type a search, your search words are sent to ' + listed + ' to find free photos. A picture you choose is downloaded from them and kept on this device. Nothing else leaves this device.' }),
              h('div', { class: 'mpk-consent-acts' }, [yes, no]),
              h('p', { class: 'mpk-fine', text: 'We ask once. The same choice applies in the Design Studio, where you can change it in Settings.' })
            ]);
            yes.addEventListener('click', function () { LE.stock.setConsent('allow'); panel.textContent = ''; build(); });
            no.addEventListener('click', function () { panel.textContent = ''; panel.appendChild(note('Online libraries stay off. Samples, Illustrations, Icons and Stickers are all part of JustEdit and work offline.')); panel.appendChild(card); });
            panel.appendChild(card);
          }
          function build() {
            var list = providers(), prov = list[0] ? list[0].id : 'openverse', q = '', page = 1, run = 0;
            var g = grid('is-photos is-stock'), foot = h('p', { class: 'mpk-fine' });
            var sb = searchBox('Search free photos, for example classroom', function (v) { q = v; page = 1; search(true); });
            panel.appendChild(sb.box);
            if (list.length > 1) panel.appendChild(chips(list.map(function (p) { return [p.id, p.name]; }), prov, function (v) { prov = v; page = 1; credit(); if (q) search(true); }, 'Photo library'));
            var ideas = chips(STOCK_IDEAS.map(function (s) { return [s, s]; }), '', function (v) { sb.input.value = v; q = v; page = 1; search(true); }, 'Ideas');
            ideas.classList.add('is-ideas');
            panel.appendChild(ideas); panel.appendChild(g); panel.appendChild(foot);
            function credit() {
              var p = list.filter(function (x) { return x.id === prov; })[0];
              foot.textContent = '';
              if (p && /^https:\/\//.test(p.creditUrl || '')) foot.appendChild(h('a', { href: p.creditUrl, target: '_blank', rel: 'noopener noreferrer', text: p.creditText || p.name }));
              foot.appendChild(doc.createTextNode(' Free to use. A picture that asks for a credit keeps it with it, and the credit is listed under your settings.'));
            }
            credit();
            g.appendChild(note('Type a word and press Search, or pick an idea above.'));
            function search(reset) {
              var mine = ++run;
              if (reset) { g.textContent = ''; var old = panel.querySelector('.mpk-more'); if (old) old.remove(); }
              if (!q) { g.appendChild(note('Type a word and press Search.')); return; }
              say('Searching. A new word can take a little while.');
              LE.stock.search(q, { provider: prov, page: page, perPage: 20 }).then(function (res) {
                if (mine !== run || my !== token) return;
                say('');
                var hits = (res && res.hits) || [];
                if (!hits.length && page === 1) { g.appendChild(note('Nothing found for “' + q + '”. Try another word.')); return; }
                hits.forEach(function (hit) {
                  if (!hit || !hit.thumb) return;
                  var who = hit.photographer ? 'By ' + hit.photographer : '', lic = hit.license ? String(hit.license) : '';
                  g.appendChild(tile({ src: hit.thumb, label: (hit.alt || 'Photo') + (who ? ', ' + who : ''), cap: [who, lic].filter(Boolean).join(' · ') || null, pick: function (b) {
                    [].forEach.call(g.children, function (x) { x.disabled = true; });
                    b.classList.add('is-busy'); say('Getting the photo');
                    LE.stock.importHit(hit).then(function (got) {
                      var src = got.source || {}, pname = (list.filter(function (x) { return x.id === prov; })[0] || {}).name || prov;
                      var text = (src.attribution || (src.photographer ? 'Photo by ' + src.photographer : 'Photo')) + ', from ' + pname;
                      finish({ kind: 'image', key: ctx.keepBlob(got.blob, { text: text.slice(0, 240), url: src.pageUrl || '', licence: src.license || '', provider: prov }, o.shared), w: got.width, h: got.height });
                    }).catch(function (e) { [].forEach.call(g.children, function (x) { x.disabled = false; }); b.classList.remove('is-busy'); fail(e && e.message ? e : new Error('That photo could not be fetched. Try another one.')); });
                  } }));
                });
                if (hits.length >= 12 && !res.end) more(panel, function () { page++; search(false); });
              }).catch(function (e) {
                if (mine !== run || my !== token) return;
                say('');
                g.appendChild(note(e && e.message && e.message.length < 160 ? e.message : 'The search did not answer. Check your connection and try again.'));
              });
            }
          }
        }

        /* ---- Illustrations ---- */
        function tabIllus() {
          var my = token, pack = 'gfx-school', q = '', g = grid('is-art'), shown = 0, list = [];
          panel.appendChild(note('Getting the illustrations ready'));
          ctx.need(M.root + 'assets/js/le-illustrations.js', function () { return !!(LE.illus && LE.illus.list); }).then(function () {
            if (my !== token) return;
            panel.textContent = '';
            var sb = searchBox('Search illustrations, for example pencil', function (v) { q = v; load(); }, true);
            panel.appendChild(sb.box);
            panel.appendChild(chips(ILLUS_PACKS, pack, function (v) { pack = v; load(); }, 'Sets'));
            panel.appendChild(g);
            load();
          }).catch(function () { if (my === token) { panel.textContent = ''; panel.appendChild(note('The illustrations did not load. Check your connection and try again.')); } });
          function load() {
            var o2 = { limit: 400 };
            if (q) o2.q = q;
            if (pack && !q) o2.pack = pack;
            LE.illus.list(o2).then(function (items) { if (my !== token) return; list = items || []; g.textContent = ''; shown = 0; var old = panel.querySelector('.mpk-more'); if (old) old.remove(); draw(); }).catch(function () { g.textContent = ''; g.appendChild(note('That set did not load. Check your connection and try again.')); });
          }
          function draw() {
            var next = list.slice(shown, shown + 48);
            next.forEach(function (it) {
              g.appendChild(tile({ src: LE.illus.url(it), label: it.title, cap: it.title, pick: function (b) {
                b.disabled = true; say('Getting the illustration');
                var job = it.raster ? fetch(LE.illus.fullUrl(it)).then(function (r) { if (!r.ok) throw new Error('That illustration did not load.'); return r.blob(); })
                  : LE.illus.load(it.id).then(function (text) { return new Blob([text], { type: 'image/svg+xml' }); });
                job.then(function (blob) { finish({ kind: 'illus', key: ctx.keepBlob(blob, null, o.shared), name: it.title, w: it.w || 1, h: it.h || 1 }); }, function (e) { b.disabled = false; fail(e); });
              } }));
            });
            shown += next.length;
            if (!list.length) g.appendChild(note('Nothing matches. Try another word or another set.'));
            if (shown < list.length) more(panel, draw);
          }
        }

        /* ---- Icons ---- */
        function tabIcons() {
          var my = token, g = grid('is-icons'), cat = 'education', q = '', shown = 0, list = [], data = null, idx = null;
          panel.appendChild(note('Getting the icons ready'));
          Promise.all([json(M.root + 'assets/data/withicons/line.json'), json(M.root + 'assets/data/withicons/index.json')]).then(function (r) {
            if (my !== token) return;
            data = r[0]; idx = r[1];
            panel.textContent = '';
            var sb = searchBox('Search icons, for example book', function (v) { q = v.toLowerCase(); filter(); }, true);
            panel.appendChild(sb.box);
            var cats = [['education', 'School'], ['', 'Everything']].concat((idx.categories || []).filter(function (c) { return c !== 'education'; }).map(function (c) { return [c, c.charAt(0).toUpperCase() + c.slice(1).replace(/-/g, ' ')]; }));
            panel.appendChild(chips(cats, cat, function (v) { cat = v; filter(); }, 'Kinds of icon'));
            panel.appendChild(g);
            filter();
          }).catch(function () { if (my === token) { panel.textContent = ''; panel.appendChild(note('The icons did not load. Check your connection and try again.')); } });
          function wrap(body) {
            var a = data.root || {}, s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + (data.width || 24) + ' ' + (data.height || 24) + '"';
            Object.keys(a).forEach(function (k) { if (/^[a-z-]+$/.test(k)) s += ' ' + k + '="' + String(a[k]).replace(/[<>"&]/g, '') + '"'; });
            return s + '>' + body + '</svg>';
          }
          function filter() {
            var names = idx.names || Object.keys(data.icons), ws = words(q), ci = (idx.categories || []).indexOf(cat);
            list = [];
            names.forEach(function (n, i) {
              if (!data.icons[n]) return;
              if (ws.length) {
                var tags = ((idx.tags && idx.tags[i]) || []).map(function (t) { return idx.vocab[t] || ''; }).join(' ') + ' ' + n.replace(/-/g, ' ');
                if (!ws.every(function (w) { return tags.indexOf(w) >= 0; })) return;
              } else if (cat && idx.cat && idx.cat[i] !== ci) return;
              list.push(n);
            });
            g.textContent = ''; shown = 0;
            var old = panel.querySelector('.mpk-more'); if (old) old.remove();
            draw();
          }
          function draw() {
            var next = list.slice(shown, shown + 96);
            next.forEach(function (n) {
              var markup = wrap(data.icons[n]), name = n.charAt(0).toUpperCase() + n.slice(1).replace(/-/g, ' ');
              g.appendChild(tile({ src: svgUrl(markup.replace(/currentColor/g, '#16131C')), label: name, cap: name, pick: function () { finishSvg('icon', markup, name, 24, 24); } }));
            });
            shown += next.length;
            if (!list.length) g.appendChild(note('Nothing matches. Try another word.'));
            if (shown < list.length) more(panel, draw);
          }
        }

        /* ---- Stickers ---- */
        function tabStickers() {
          var my = token, g = grid('is-art'), cat = '';
          panel.appendChild(note('Getting the stickers ready'));
          json(M.root + 'assets/data/stickers.json').then(function (d) {
            if (my !== token) return;
            panel.textContent = '';
            var cats = {}, names = Object.keys(d.icons || {});
            names.forEach(function (n) { cats[d.icons[n].category || 'more'] = 1; });
            panel.appendChild(chips([['', 'Everything']].concat(Object.keys(cats).map(function (c) { return [c, c.charAt(0).toUpperCase() + c.slice(1)]; })), cat, function (v) { cat = v; draw(); }, 'Kinds of sticker'));
            panel.appendChild(g);
            function draw() {
              g.textContent = '';
              names.forEach(function (n) {
                var it = d.icons[n];
                if (cat && (it.category || 'more') !== cat) return;
                var w = it.width || d.width || 200, hgt = it.height || d.height || 200, name = n.charAt(0).toUpperCase() + n.slice(1).replace(/-/g, ' ');
                var markup = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + hgt + '" width="' + w + '" height="' + hgt + '">' + it.body + '</svg>';
                g.appendChild(tile({ src: svgUrl(markup), label: name, cap: name, pick: function () { finishSvg('sticker', markup, name, w, hgt); } }));
              });
            }
            draw();
          }).catch(function () { if (my === token) { panel.textContent = ''; panel.appendChild(note('The stickers did not load. Check your connection and try again.')); } });
        }

        var BUILD = { upload: tabUpload, samples: tabSamples, stock: tabStock, illus: tabIllus, icons: tabIcons, stickers: tabStickers };
        function show(tid) {
          if (cur === tid) return;
          cur = tid; token++;
          [].forEach.call(tabBar.children, function (b) { var on = b.getAttribute('data-tab') === tid; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
          panel.textContent = ''; panel.scrollTop = 0;
          say('');
          BUILD[tid]();
        }
        tabs.forEach(function (t) {
          var b = h('button', { class: 'mpk-tab', role: 'tab', 'data-tab': t[0], 'aria-selected': 'false', tabindex: '-1', text: t[1] });
          b.addEventListener('click', function () { show(t[0]); });
          tabBar.appendChild(b);
        });
        tabBar.addEventListener('keydown', function (e) {
          var d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return;
          var all = [].slice.call(tabBar.children), i = all.indexOf(doc.activeElement); if (i < 0) return;
          e.preventDefault();
          var n = all[(i + d + all.length) % all.length]; n.focus(); n.click();
        });
        tabBar.hidden = tabs.length < 2;
        show(tabs.some(function (t) { return t[0] === o.tab; }) ? o.tab : tabs[0][0]);
      });
    }
    return { open: open, TABS: TABS };
  };
})(window);
