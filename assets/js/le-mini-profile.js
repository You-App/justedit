/* JustEdit mini apps: the school or college profile editor (docs/MINIAPPS.md, "The profile"). Loaded by the studio the
   first time a person opens it (LE.miniShell.parts.profile).

   The profile is one small record shared by every maker, kept on this device in localStorage "le-mini-profile":
   { kind, name, short, address, motto, board, phone, email, website, principal, logo, accent, second }. `logo` is the key
   of a picture in IndexedDB "le-mini" / "pics" (stored for every maker). An app says which of its settings the profile
   fills with `profile: { specKey: 'profileField' }` in its definition; the studio does the rest.

   open() → Promise<boolean> (true when saved). mount(host, onSave) puts the same form in a page (the wizard's first step)
   and saves as the person types. Nothing leaves the device. ES2018. */
(function (global) {
  'use strict';
  var LE = global.LE = global.LE || {}, Shell = LE.miniShell;
  if (!Shell || Shell.parts.profile) return;

  Shell.parts.profile = function (ctx) {
    var h = ctx.h, P = ctx.profile;
    function controls(p) {
      var what = { school: 'school', college: 'college', coaching: 'centre', other: 'organisation' }[p.kind] || 'school';
      return [
        { id: 'kind', type: 'select', label: 'This is a', options: [['school', 'School'], ['college', 'College'], ['coaching', 'Coaching centre'], ['other', 'Something else']] },
        { id: 'name', type: 'text', label: 'Name of the ' + what, max: 120, placeholder: p.kind === 'college' ? 'Riverside College of Arts' : 'Greenfield Public School' },
        { id: 'logo', type: 'image', label: 'Logo or crest', help: 'A PNG with a clear background looks best.', tabs: ['upload', 'illus', 'icons', 'samples'] },
        { id: 'address', type: 'text', label: 'Address', rows: 2, max: 240, placeholder: '14 Lake Road, Pune 411001' },
        { id: 'short', type: 'text', label: 'Short name or initials', max: 12, placeholder: 'GPS' },
        { id: 'motto', type: 'text', label: 'Motto', max: 120, placeholder: 'Learn. Grow. Serve.' },
        { id: 'board', type: 'text', label: p.kind === 'college' ? 'University' : 'Board', max: 80, placeholder: p.kind === 'college' ? 'Affiliated to the University of Pune' : 'CBSE' },
        { id: 'principal', type: 'text', label: p.kind === 'college' ? 'Principal or head' : 'Principal or head teacher', max: 80 },
        { id: 'phone', type: 'text', label: 'Phone', max: 40, input: 'tel', inputmode: 'tel' },
        { id: 'email', type: 'text', label: 'Email', max: 120, input: 'email', inputmode: 'email' },
        { id: 'website', type: 'text', label: 'Website', max: 160, input: 'url', inputmode: 'url', placeholder: 'https://' },
        { id: 'accent', type: 'color', label: 'Main colour', options: ['#1D3A8A', '#1D4ED8', '#0F766E', '#15803D', '#7C2D12', '#B45309', '#BE123C', '#6D28D9', '#16131C'] },
        { id: 'second', type: 'color', label: 'Second colour', options: ['#B45309', '#C2410C', '#BE123C', '#0E7490', '#15803D', '#6D28D9', '#5B5866'] }
      ];
    }
    function draft() { var p = P.get(); if (!p.accent) p.accent = '#1D3A8A'; if (!p.second) p.second = '#B45309'; return p; }

    function open() {
      return new Promise(function (resolve) {
        var had = P.has(), p = draft(), saved = false, done = false;
        var dlg = ctx.dialog({ title: had ? 'Your ' + P.noun() + ' profile' : 'Set up your school profile', sub: 'Type it once. Every maker fills in your name, logo and colours. It is kept on this device only.', cls: 'msd-profile', onClose: function () { if (!done) { done = true; resolve(saved); } } });
        var host = h('div', { class: 'mpf-form' });
        dlg.body.appendChild(host);
        ctx.form(host, controls, p, null, { shared: true });
        var save = h('button', { class: 'btn btn-primary mpf-save', text: 'Save profile' });
        var cancel = h('button', { class: 'btn mpf-cancel', text: 'Cancel' });
        var clear = had ? h('button', { class: 'btn mpf-clear', text: 'Clear the profile' }) : null;
        save.addEventListener('click', function () {
          P.set(p);
          saved = true;
          ctx.say('Profile saved on this device.', { done: true });
          dlg.close();
        });
        cancel.addEventListener('click', function () { dlg.close(); });
        if (clear) clear.addEventListener('click', function () {
          if (clear.getAttribute('data-sure') !== '1') { clear.setAttribute('data-sure', '1'); clear.textContent = 'Yes, clear it'; return; }
          P.set({});
          ctx.say('Profile cleared. Pages you already made keep their words.');
          saved = false; done = true; dlg.close(); resolve(true);
        });
        dlg.foot.hidden = false;
        [clear, h('span', { class: 'msd-grow' }), cancel, save].forEach(function (n) { if (n) dlg.foot.appendChild(n); });
        var first = host.querySelector('input[type="text"], input:not([type])');
        if (first && !ctx.narrow()) first.focus({ preventScroll: true });
      });
    }
    /* The same form in a page. It saves as the person types and tells the caller, so the live pages follow. */
    function mount(host, onSave) {
      var p = draft(), t = 0;
      function keep() { P.set(p); if (onSave) onSave(P.get()); }
      return ctx.form(host, controls, p, function (obj, key, final) { clearTimeout(t); if (final === false) return; t = setTimeout(keep, key === 'logo' || key === 'kind' || key === '' ? 0 : 350); }, { shared: true });
    }
    return { open: open, mount: mount, controls: controls };
  };
})(window);
