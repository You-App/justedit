/* JustEdit mini app: Report card maker (docs/MINIAPPS.md).
   One report page per student from a class list: marks or grades, totals, percentage, grade, rank, skills, attendance,
   remarks, a grading key and signature lines. A class summary sheet for the teacher. Everything is worked out on the
   device from the spec. ES2018, no dependencies. */
(function () {
  'use strict';
  var M = window.LE && window.LE.mini;
  if (!M) return;

  var FONTS = ['Source Serif 4', 'Inter', 'Nunito', 'Lora', 'Poppins', 'Fraunces', 'Merriweather', 'Libre Baskerville', 'EB Garamond', 'Baloo 2', 'Atkinson Hyperlegible', 'Noto Sans Devanagari', 'Noto Serif Devanagari', 'Mukta'];
  var MM = 25.4 / 96;

  /* ---------- words printed on the page ---------- */
  var WORDS = {
    en: { name: 'Name', roll: 'Roll no.', cls: 'Class', dob: 'Date of birth', parent: 'Parent or guardian', attendance: 'Attendance', subject: 'Subject', total: 'Total', grade: 'Grade', points: 'Points', grand: 'Grand total', percentage: 'Percentage', rank: 'Rank', of: 'of', result: 'Result', gpa: 'Grade point average', marks: 'Marks', remark: 'Class teacher\'s remark', key: 'Grading key', date: 'Date of issue', continued: 'continued', summary: 'Class summary', avg: 'Class average', highest: 'Highest', passed: 'passed', page: 'Page', ab: 'AB', overall: 'Overall grade', student: 'Student', area: 'Area', short: 'Short names' },
    hi: { name: 'नाम', roll: 'अनुक्रमांक', cls: 'कक्षा', dob: 'जन्म तिथि', parent: 'अभिभावक', attendance: 'उपस्थिति', subject: 'विषय', total: 'योग', grade: 'ग्रेड', points: 'अंक बिंदु', grand: 'कुल योग', percentage: 'प्रतिशत', rank: 'स्थान', of: 'में से', result: 'परिणाम', gpa: 'ग्रेड औसत', marks: 'अंक', remark: 'कक्षा अध्यापक की टिप्पणी', key: 'ग्रेड तालिका', date: 'जारी करने की तिथि', continued: 'जारी', summary: 'कक्षा सारांश', avg: 'कक्षा औसत', highest: 'सर्वाधिक', passed: 'उत्तीर्ण', page: 'पृष्ठ', ab: 'अनु.', overall: 'समग्र ग्रेड', student: 'विद्यार्थी', area: 'क्षेत्र', short: 'संक्षिप्त नाम' }
  };
  var REMARKS = {
    en: [
      ['{n} has had an outstanding term and sets a fine example in class. Keep it up.', 'Excellent work all round. {n} is curious, careful and always ready to help others.', '{n} has done very well in every subject this term. A pleasure to teach.'],
      ['{n} has worked hard and done very well this term. A little more practice will take the results even higher.', 'A very good term. {n} listens well and takes pride in neat, complete work.', '{n} is a steady, sincere learner and has earned these good results.'],
      ['{n} has made good progress this term. Regular revision at home will help even more.', 'A good effort from {n}. Asking questions in class more often will build confidence.', '{n} is doing well and can do even better with a little daily reading and practice.'],
      ['{n} is trying well and is improving. Some extra practice in the weaker subjects will help.', '{n} has the ability to do better. A fixed study time each day will make a real difference.', 'A fair term for {n}. We will work together on the subjects that need more attention.'],
      ['{n} has passed and is making an effort. Steady daily practice and support at home are needed.', '{n} needs to revise more regularly. With support and practice the results will improve.', '{n} is capable of more. Please check homework daily and encourage reading at home.'],
      ['{n} needs extra support this term. Let us meet to plan how school and home can help together.', '{n} is finding some subjects hard. With patient help and daily practice, progress will come.', '{n} tries in class and needs more time and support. Please meet the class teacher soon.']
    ],
    hi: [
      ['{n} ने इस सत्र में उत्कृष्ट प्रदर्शन किया है। इसी तरह आगे बढ़ते रहें।', '{n} हर विषय में बहुत अच्छा कर रहे हैं और कक्षा में सबकी सहायता करते हैं।', 'बहुत सुंदर कार्य। {n} मेहनती और जिज्ञासु विद्यार्थी हैं।'],
      ['{n} ने मेहनत से बहुत अच्छा परिणाम पाया है। थोड़ा और अभ्यास परिणाम को और बेहतर करेगा।', '{n} का कार्य साफ़ और समय पर होता है। बहुत अच्छा सत्र रहा।', '{n} लगन से पढ़ते हैं और अच्छे परिणाम के अधिकारी हैं।'],
      ['{n} ने अच्छी प्रगति की है। घर पर नियमित दोहराने से और लाभ होगा।', '{n} का प्रयास अच्छा है। कक्षा में प्रश्न पूछने से आत्मविश्वास बढ़ेगा।', '{n} अच्छा कर रहे हैं। प्रतिदिन थोड़ा पढ़ने और अभ्यास से और सुधार होगा।'],
      ['{n} प्रयास कर रहे हैं और सुधार दिख रहा है। कमज़ोर विषयों में अधिक अभ्यास करें।', '{n} और बेहतर कर सकते हैं। प्रतिदिन पढ़ने का एक निश्चित समय रखें।', '{n} के लिए सत्र ठीक रहा। जिन विषयों में कठिनाई है उन पर हम साथ काम करेंगे।'],
      ['{n} उत्तीर्ण हैं और प्रयास कर रहे हैं। प्रतिदिन अभ्यास और घर पर सहयोग आवश्यक है।', '{n} को नियमित दोहराने की आवश्यकता है। सहयोग और अभ्यास से परिणाम सुधरेगा।', '{n} में क्षमता है। कृपया गृहकार्य प्रतिदिन देखें और पढ़ने के लिए प्रोत्साहित करें।'],
      ['{n} को इस सत्र में अतिरिक्त सहयोग की आवश्यकता है। कृपया कक्षा अध्यापक से मिलें।', '{n} को कुछ विषय कठिन लग रहे हैं। धैर्य और प्रतिदिन अभ्यास से प्रगति होगी।', '{n} कक्षा में प्रयास करते हैं और उन्हें अधिक समय और सहयोग चाहिए।']
    ]
  };

  /* ---------- grading scales ---------- */
  function sc(min, grade, label, points) { return { min: min, grade: grade, label: label, points: points }; }
  var SCALE_CBSE = [sc(91, 'A1', 'Outstanding', 10), sc(81, 'A2', 'Excellent', 9), sc(71, 'B1', 'Very good', 8), sc(61, 'B2', 'Good', 7), sc(51, 'C1', 'Above average', 6), sc(41, 'C2', 'Average', 5), sc(33, 'D', 'Fair', 4), sc(0, 'E', 'Needs support', 0)];
  var SCALE_AF = [sc(90, 'A', 'Excellent', 4), sc(80, 'B', 'Good', 3), sc(70, 'C', 'Satisfactory', 2), sc(60, 'D', 'Needs practice', 1), sc(0, 'F', 'Needs support', 0)];
  var SCALE_GPA = [sc(93, 'A', '4.0', 4), sc(90, 'A-', '3.7', 3.7), sc(87, 'B+', '3.3', 3.3), sc(83, 'B', '3.0', 3), sc(80, 'B-', '2.7', 2.7), sc(77, 'C+', '2.3', 2.3), sc(73, 'C', '2.0', 2), sc(65, 'D', '1.0', 1), sc(0, 'F', '0.0', 0)];
  var SCALE_PRIMARY = [sc(85, 'A', 'Excellent', 4), sc(70, 'B', 'Good', 3), sc(50, 'C', 'Developing', 2), sc(0, 'D', 'Needs help', 1)];
  var SCALE_HI = [sc(91, 'क1', 'उत्कृष्ट', 10), sc(81, 'क2', 'अति उत्तम', 9), sc(71, 'ख1', 'बहुत अच्छा', 8), sc(61, 'ख2', 'अच्छा', 7), sc(51, 'ग1', 'संतोषजनक', 6), sc(41, 'ग2', 'सामान्य', 5), sc(33, 'घ', 'उत्तीर्ण', 4), sc(0, 'ङ', 'सुधार आवश्यक', 0)];
  var SCALE_TEN = [sc(91, 'O', 'Outstanding', 10), sc(81, 'A+', 'Excellent', 9), sc(71, 'A', 'Very good', 8), sc(61, 'B+', 'Good', 7), sc(51, 'B', 'Above average', 6), sc(46, 'C', 'Average', 5), sc(40, 'P', 'Pass', 4), sc(0, 'RA', 'Re-appear', 0)];
  var SCALE_STARS = [sc(85, '★★★', 'Shining', 3), sc(65, '★★', 'Growing well', 2), sc(0, '★', 'Getting there', 1)];

  /* ---------- small ready-made pictures for the menus (our own drawings, inline, no files to fetch) ---------- */
  function pic(body) {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 170"><rect width="240" height="170" fill="#F3F4F8"/>' + body + '</svg>');
  }
  var INK = '#2A2F45', SOFT = '#C9CEDD', ACC = '#3D4DB7', TINT = '#E3E7F6';
  function bars(x, y, w, n, step, c) { var s = ''; for (var i = 0; i < n; i++) s += '<rect x="' + x + '" y="' + (y + i * step) + '" width="' + (i % 3 === 2 ? w * 0.7 : w) + '" height="4" rx="2" fill="' + (c || SOFT) + '"/>'; return s; }
  function sheet(x, y, w, h, extra) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="3" fill="#FFFFFF" stroke="' + SOFT + '" stroke-width="1.5"/>' + (extra || ''); }
  var PIC_LAYOUT = {
    classic: pic(sheet(64, 10, 112, 150, '<rect x="70" y="16" width="100" height="138" fill="none" stroke="' + ACC + '" stroke-width="2.5"/><rect x="90" y="24" width="60" height="7" rx="2" fill="' + INK + '"/><rect x="100" y="36" width="40" height="7" fill="' + ACC + '"/>' + bars(80, 54, 80, 9, 10))),
    modern: pic(sheet(64, 10, 112, 150, '<rect x="70" y="16" width="100" height="26" rx="4" fill="' + ACC + '"/><rect x="78" y="24" width="50" height="6" rx="2" fill="#FFFFFF"/>' + bars(76, 52, 88, 10, 10))),
    friendly: pic(sheet(64, 10, 112, 150, '<rect x="70" y="16" width="100" height="26" rx="10" fill="' + TINT + '" stroke="' + ACC + '" stroke-width="2"/><rect x="78" y="25" width="34" height="8" rx="4" fill="' + ACC + '"/><rect x="72" y="50" width="96" height="58" rx="9" fill="none" stroke="' + ACC + '" stroke-width="2"/>' + bars(80, 60, 80, 4, 11) + '<rect x="72" y="116" width="96" height="36" rx="9" fill="' + TINT + '"/>')),
    slips: pic(sheet(64, 10, 112, 150, '<rect x="70" y="16" width="100" height="62" fill="none" stroke="' + ACC + '" stroke-width="2"/><rect x="70" y="16" width="100" height="5" fill="' + ACC + '"/>' + bars(76, 30, 70, 4, 11) + '<path d="M66 85h108" stroke="' + INK + '" stroke-width="1.5" stroke-dasharray="4 3"/><rect x="70" y="92" width="100" height="62" fill="none" stroke="' + ACC + '" stroke-width="2"/><rect x="70" y="92" width="100" height="5" fill="' + ACC + '"/>' + bars(76, 106, 70, 4, 11)))
  };
  function tickRow(y, at) { var s = '<rect x="40" y="' + y + '" width="80" height="5" rx="2.5" fill="' + SOFT + '"/>'; for (var i = 0; i < 3; i++) { s += '<rect x="' + (136 + i * 26) + '" y="' + (y - 5) + '" width="16" height="16" rx="3" fill="#FFFFFF" stroke="' + SOFT + '" stroke-width="1.5"/>'; if (i === at) s += '<path d="M' + (139 + i * 26) + ' ' + (y + 3) + ' l4 4 l7 -9" fill="none" stroke="' + ACC + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>'; } return s; }
  function gradeRow(y, g) { return '<rect x="40" y="' + y + '" width="90" height="5" rx="2.5" fill="' + SOFT + '"/><text x="178" y="' + (y + 7) + '" font-family="Arial, sans-serif" font-size="17" font-weight="700" fill="' + ACC + '" text-anchor="middle">' + g + '</text>'; }
  var PIC_SKILLS = {
    grades: pic(sheet(26, 22, 188, 126, gradeRow(46, 'A') + gradeRow(76, 'B') + gradeRow(106, 'A'))),
    ticks: pic(sheet(26, 22, 188, 126, tickRow(46, 0) + tickRow(76, 1) + tickRow(106, 0)))
  };
  function rows(gap) { var s = '', y = 30; for (var i = 0; y < 140; i++, y += gap) s += '<rect x="44" y="' + y + '" width="' + (i % 4 === 3 ? 100 : 152) + '" height="5" rx="2.5" fill="' + (i ? SOFT : ACC) + '"/>'; return s; }
  var PIC_DENSITY = { compact: pic(sheet(30, 16, 180, 138, rows(11))), normal: pic(sheet(30, 16, 180, 138, rows(16))), roomy: pic(sheet(30, 16, 180, 138, rows(23))) };
  var PIC_SUMMARY = {
    off: pic(sheet(84, 14, 72, 142, '<rect x="94" y="24" width="52" height="8" rx="2" fill="' + ACC + '"/>' + bars(94, 42, 52, 9, 11))),
    first: pic(sheet(26, 34, 116, 102, '<rect x="34" y="42" width="60" height="7" rx="2" fill="' + ACC + '"/>' + bars(34, 56, 100, 6, 11, SOFT)) + sheet(156, 20, 60, 130, '<rect x="164" y="30" width="44" height="7" rx="2" fill="' + ACC + '"/>' + bars(164, 46, 44, 8, 11))),
    only: pic(sheet(40, 30, 160, 110, '<rect x="50" y="40" width="70" height="8" rx="2" fill="' + ACC + '"/>' + bars(50, 56, 140, 7, 11)))
  };

  /* ---------- the sums ---------- */
  function fmt(n) { return String(Math.round(n * 100) / 100); }
  function pct1(n) { return (Math.round(n * 10) / 10).toFixed(1); }
  function parseCell(tok) {
    tok = String(tok == null ? '' : tok).trim();
    if (!tok) return { k: 'blank' };
    if (/^(ab|abs|absent|a)(?![a-z])/i.test(tok) || tok === '-' || tok.indexOf('अनु') === 0) return { k: 'ab', v: 0 };
    var m = /^\d+(?:\.\d+)?/.exec(tok);
    if (m) return { k: 'num', v: parseFloat(m[0]) };
    return { k: 'text', t: tok.slice(0, 8) };
  }
  function sortedScale(spec) { return spec.scale.filter(function (g) { return g.grade; }).slice().sort(function (a, b) { return b.min - a.min; }); }
  function gradeFor(scale, pct) {
    if (pct == null || !scale.length) return null;
    var p = Math.round(pct * 10) / 10;
    for (var i = 0; i < scale.length; i++) if (p >= scale[i].min) return scale[i];
    return scale[scale.length - 1];
  }
  function compute(spec) {
    var marksMode = spec.mode === 'marks', scale = sortedScale(spec), ass = marksMode ? spec.assessments : [];
    var fullSum = ass.reduce(function (a, x) { return a + Math.max(0, x.max); }, 0), si0 = 0;
    var list = spec.students.map(function (st) {
      var r = { st: st, i: si0++, subs: [], tot: 0, max: 0, has: false, pct: null, grade: null, gpa: null, pass: null, rank: null, level: null };
      var pts = 0, ptsN = 0, allPass = true, lv = 0, lvN = 0;
      spec.subjects.forEach(function (sub, si) {
        var line = String(st.marks[si] == null ? '' : st.marks[si]);
        if (!marksMode) {
          var g = line.trim().slice(0, 16), o = { grade: g, cells: [] };
          if (g) {
            r.has = true;
            for (var q = 0; q < scale.length; q++) if (scale[q].grade.toLowerCase() === g.toLowerCase()) { lv += scale.length > 1 ? 1 - q / (scale.length - 1) : 1; lvN++; break; }
          }
          r.subs.push(o);
          return;
        }
        var toks = line.split(/[,;\/|\t]/), cells = [], tot = 0, mx = 0, counted = 0;
        ass.forEach(function (a, ai) {
          var c = parseCell(toks[ai]);
          cells.push(c);
          if (c.k === 'num' || c.k === 'ab') { tot += c.v; mx += Math.max(0, a.max); counted++; }
        });
        var s = { cells: cells, tot: null, max: null, pct: null, grade: null, own: false };
        if (counted) {
          if (sub.max > 0) { s.own = true; mx = counted === ass.length || fullSum <= 0 ? sub.max : sub.max * mx / fullSum; }
          s.tot = tot; s.max = mx; s.pct = mx > 0 ? tot / mx * 100 : null;
          s.grade = gradeFor(scale, s.pct);
          r.tot += tot; r.max += mx; r.has = true;
          if (s.grade) { pts += M.num(s.grade.points, 0); ptsN++; }
          if (s.pct != null && Math.round(s.pct * 10) / 10 < spec.passMark) allPass = false;
        }
        r.subs.push(s);
      });
      if (marksMode && r.has) {
        r.pct = r.max > 0 ? r.tot / r.max * 100 : null;
        r.grade = gradeFor(scale, r.pct);
        r.gpa = ptsN ? pts / ptsN : null;
        if (r.pct != null) { r.pass = Math.round(r.pct * 10) / 10 >= spec.passMark && (!spec.passEach || allPass); r.level = r.pct; }
      } else if (!marksMode && lvN) r.level = 35 + 60 * lv / lvN;
      return r;
    });
    var ranked = list.filter(function (r) { return r.pct != null; }).sort(function (a, b) { return b.pct - a.pct; });
    ranked.forEach(function (r, i) { r.rank = i && Math.abs(ranked[i - 1].pct - r.pct) < 1e-9 ? ranked[i - 1].rank : i + 1; });
    return { list: list, ranked: ranked.length, scale: scale, marks: marksMode, ass: ass, fullSum: fullSum };
  }
  var PRINCIPAL = /principal|head ?(of school|master|mistress|teacher)|प्रधानाचार्य|प्राचार्य/i;
  function firstName(n) { n = String(n || '').trim().split(/\s+/)[0]; return n; }
  function suggest(spec) {
    var c = compute(spec), bank = REMARKS[spec.lang] || REMARKS.en, changed = false;
    var students = spec.students.map(function (st, i) {
      var r = c.list[i];
      if (String(st.remark || '').trim() || r.level == null || !firstName(st.name)) return st;
      var p = r.level, band = p >= 90 ? 0 : p >= 75 ? 1 : p >= 60 ? 2 : p >= 45 ? 3 : (r.pass === false ? 5 : 4);
      if (r.pass === false) band = 5;
      var out = M.clone(st);
      out.remark = bank[band][M.hash(st.name + '|' + i) % 3].replace('{n}', firstName(st.name));
      changed = true;
      return out;
    });
    return changed ? { students: students } : {};
  }

  /* ---------- paste from a spreadsheet ---------- */
  function parsePaste(text, spec) {
    var lines = String(text || '').split(/\r?\n/).filter(function (l) { return l.trim(); });
    if (lines.length < 2) return { error: 'Paste a header row and at least one student row.' };
    var tab = lines.some(function (l) { return l.indexOf('\t') >= 0; });
    var rows = lines.map(function (l) { return l.split(tab ? '\t' : ',').map(function (x) { return x.trim().replace(/^"(.*)"$/, '$1'); }); });
    var head = rows[0], idx = { name: -1, roll: -1, dob: -1, parent: -1, attendance: -1, remark: -1 }, subs = [], subCols = [];
    head.forEach(function (h, i) {
      var k = h.toLowerCase();
      if (idx.name < 0 && (/^(name|student)/.test(k) || k === 'नाम')) idx.name = i;
      else if (idx.roll < 0 && (/^roll/.test(k) || k.indexOf('अनुक्रमांक') === 0)) idx.roll = i;
      else if (idx.dob < 0 && /dob|birth/.test(k)) idx.dob = i;
      else if (idx.parent < 0 && /parent|father|mother|guardian/.test(k)) idx.parent = i;
      else if (idx.attendance < 0 && /attend/.test(k)) idx.attendance = i;
      else if (idx.remark < 0 && /remark|comment/.test(k)) idx.remark = i;
      else if (h) {
        var at = -1;
        subs.forEach(function (s, n) { if (s.toLowerCase() === k) at = n; });
        if (at < 0) { subs.push(h); subCols.push([i]); } else subCols[at].push(i);
      }
    });
    if (idx.name < 0) return { error: 'The first row needs a column called Name.' };
    if (!subs.length) return { error: 'Add a column for each subject after Name and Roll.' };
    subs = subs.slice(0, 14); subCols = subCols.slice(0, 14);
    var old = {};
    spec.students.forEach(function (s) { if (s.name) old[s.name.toLowerCase()] = s; });
    var oldSub = {};
    spec.subjects.forEach(function (s) { oldSub[s.name.toLowerCase()] = s; });
    var students = rows.slice(1, 81).map(function (r) {
      var nm = r[idx.name] || '', was = old[nm.toLowerCase()] || {};
      function cell(k) { return idx[k] >= 0 && r[idx[k]] ? r[idx[k]] : (was[k] || ''); }
      return { name: nm, roll: cell('roll'), dob: cell('dob'), parent: cell('parent'), attendance: cell('attendance'), remark: cell('remark'),
        marks: subCols.map(function (cols) { return cols.map(function (c) { return r[c] || ''; }).join(', ').replace(/(, )+$/, ''); }),
        skills: (was.skills || []).slice() };
    }).filter(function (s) { return s.name; });
    if (!students.length) return { error: 'No student names were found under Name.' };
    return { patch: { students: students, subjects: subs.map(function (n) { var o = oldSub[n.toLowerCase()]; return { name: n, max: o ? o.max : 0 }; }) },
      note: 'Filled ' + students.length + (students.length === 1 ? ' student' : ' students') + ' and ' + subs.length + (subs.length === 1 ? ' subject.' : ' subjects.') };
  }
  function mountPaste(host, api) {
    var d = document, wrap = d.createElement('div');
    wrap.style.cssText = 'display:flex;flex-direction:column;gap:8px';
    var id = 'rc-paste-' + M.hash(String(host.childNodes.length) + 'p');
    var lab = d.createElement('label'); lab.textContent = 'Rows copied from Excel or Google Sheets'; lab.setAttribute('for', id); lab.style.cssText = 'font-weight:600';
    var ta = d.createElement('textarea'); ta.id = id; ta.rows = 5; ta.spellcheck = false;
    ta.placeholder = 'Name\tRoll\tEnglish\tMaths\tScience\nAsha Rao\t1\t78\t91\t84';
    ta.style.cssText = 'width:100%;box-sizing:border-box;font:inherit;padding:8px;border-radius:8px;border:1px solid rgba(0,0,0,.2);white-space:pre;overflow:auto;resize:vertical';
    var help = d.createElement('p'); help.style.cssText = 'margin:0;opacity:.8';
    help.textContent = 'First row: Name, Roll, then one column for each subject. Each row after that is one student.';
    var bar = d.createElement('div'); bar.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px';
    function button(text) { var b = d.createElement('button'); b.type = 'button'; b.textContent = text; b.style.cssText = 'font:inherit;padding:8px 12px;border-radius:8px;border:1px solid rgba(0,0,0,.2);cursor:pointer'; return b; }
    var go = button('Fill the class from this'), clear = button('Clear the box');
    var note = d.createElement('p'); note.setAttribute('role', 'status'); note.setAttribute('aria-live', 'polite'); note.style.cssText = 'margin:0;min-height:1.3em';
    go.addEventListener('click', function () {
      var r = parsePaste(ta.value, api.spec());
      if (r.error) { note.textContent = r.error; return; }
      api.set(r.patch, true);
      note.textContent = r.note;
    });
    clear.addEventListener('click', function () { ta.value = ''; note.textContent = ''; ta.focus(); });
    bar.appendChild(go); bar.appendChild(clear);
    wrap.appendChild(lab); wrap.appendChild(ta); wrap.appendChild(help); wrap.appendChild(bar); wrap.appendChild(note);
    host.appendChild(wrap);
    return { update: function () {}, destroy: function () { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); } };
  }

  /* ---------- remarks from an AI assistant (docs/MINIAPPS.md, "AI prompt and import") ----------
     The prompt lists the class by first name only (with an initial when two children share one) and asks for one line
     per child, "Name: remark". The reader forgives what assistants really send: numbering, bullets, bold names, a name on
     its own line with the remark under it, headings, a table, a JSON block, Hindi text, Windows line endings. */
  function normName(s) {
    return String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[*_`#"'“”‘’()\[\]]/g, ' ').replace(/[.,:;!?-]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  /* aliases(students) → the short name each child goes by in the prompt: the first name, else first name and initial,
     else the full name. */
  function aliases(students) {
    function initial(name) { var p = String(name || '').trim().split(/\s+/); return p.length > 1 ? Array.from(p[p.length - 1])[0].toUpperCase() : ''; }
    function shortOf(name) { var f = firstName(name), i = initial(name); return i ? f + ' ' + i + '.' : String(name || '').trim(); }
    var first = students.map(function (s) { return normName(firstName(s.name)); });
    var short = students.map(function (s) { return normName(shortOf(s.name)); });
    return students.map(function (s, i) {
      if (!first[i]) return '';
      if (first.filter(function (x) { return x === first[i]; }).length < 2) return firstName(s.name);
      if (short.filter(function (x) { return x === short[i]; }).length < 2) return shortOf(s.name);
      return String(s.name).trim();
    });
  }
  function remarkPrompt(spec, a) {
    a = a || {};
    var C = compute(spec), al = aliases(spec.students), lang = a.language === 'auto' || !a.language ? (spec.lang === 'hi' ? 'hi' : 'en') : a.language;
    var len = a.length === 'short' ? 'one or two sentences (about 25 words)' : a.length === 'long' ? 'a short paragraph of four or five sentences (about 80 words)' : 'two or three sentences (about 45 words)';
    var tone = a.tone === 'formal' ? 'warm but formal, as a senior school or college report would be' : a.tone === 'young' ? 'very warm and simple, for the parents of a young child' : 'warm, kind and encouraging';
    var notes = {};
    (a.notes || []).forEach(function (l) { var m = /^\s*([^:：\-–]+?)\s*[:：\-–]\s*(.+)$/.exec(String(l)); if (m) notes[normName(m[1])] = m[2].trim(); });
    var cls = [spec.className, spec.section].filter(Boolean).join(' ');
    var lines = [];
    spec.students.forEach(function (st, i) {
      if (!al[i]) return;
      if (a.who === 'empty' && String(st.remark || '').trim()) return;
      var r = C.list[i], bits = [];
      if (a.marks !== false) {
        if (C.marks) {
          spec.subjects.forEach(function (sub, si) { var s = r.subs[si]; if (sub.name && s && s.pct != null) bits.push(sub.name + ' ' + Math.round(s.pct) + '%' + (s.grade ? ' (' + s.grade.grade + ')' : '')); });
          if (r.pct != null) bits.push('overall ' + pct1(r.pct) + '%');
        } else spec.subjects.forEach(function (sub, si) { var s = r.subs[si]; if (sub.name && s && s.grade) bits.push(sub.name + ' ' + s.grade); });
        var at = /^(\d+(?:\.\d+)?)\s*(?:\/|of)\s*(\d+(?:\.\d+)?)/.exec(String(st.attendance || '')), wd = M.num(spec.workingDays, 0);
        if (at && +at[2] > 0) bits.push('attendance ' + Math.round(+at[1] / +at[2] * 100) + '%');
        else if (/^\d+(?:\.\d+)?$/.test(String(st.attendance || '').trim()) && wd > 0) bits.push('attendance ' + Math.round(+st.attendance / wd * 100) + '%');
      }
      var note = notes[normName(al[i])] || notes[normName(st.name)] || '';
      if (note) bits.push('teacher\'s note: ' + note);
      lines.push('- ' + al[i] + (bits.length ? ': ' + bits.join(', ') : ''));
    });
    var extra = (a.notes || []).filter(function (l) { var m = /^\s*([^:：\-–]+?)\s*[:：\-–]/.exec(String(l)); return m && !spec.students.some(function (st, i) { return normName(m[1]) === normName(al[i]) || normName(m[1]) === normName(st.name); }); });
    extra.forEach(function (l) { lines.push('- ' + String(l).trim()); });
    return 'I am a class teacher writing report card remarks' + (cls ? ' for ' + cls : '') + (spec.term ? ', ' + spec.term : '') + (spec.title ? ' at ' + spec.title : '') + '.\n' +
      'Write one remark for each student in the list below. Each remark should be ' + len + ', ' + tone + '.\n' +
      'Make every remark personal and specific: name one real strength from the results or the note, and one clear, gentle next step. ' +
      'Never compare children with each other, never label a child, and do not repeat the same sentence for different children. ' +
      'Write about the child in the third person, using the first name. ' + (lang === 'hi' ? 'Write the remarks in simple Hindi (Devanagari script).' : 'Use British spelling and plain words.') + '\n\n' +
      'Reply with only the remarks, one student per line, in exactly this format:\n' +
      'Name: remark\n\n' +
      'Students:\n' + (lines.length ? lines.join('\n') : '- (add your students here, one per line, with a word about each)') + '\n';
  }
  function stripMd(s) { return String(s).replace(/\*\*|__/g, '').replace(/^\s*[*_]+|[*_]+\s*$/g, '').replace(/`/g, '').trim(); }
  /* readRemarks(text, isName?) → [{ name, remark }] in the order found. isName(name) says whether a word is one of the
     class's names, so "Strengths: ..." under a child's heading stays part of that child's remark. */
  function readRemarks(text, isName) {
    var src = String(text || '').replace(/\r\n?/g, '\n'), out = [];
    var fence = /```(?:json|JSON)?\s*([\s\S]*?)```/.exec(src), raw = fence ? fence[1] : src, data = null;
    var jl = raw.indexOf('['), jo = raw.indexOf('{');
    if (jl >= 0 || jo >= 0) {
      var from = jl >= 0 && (jo < 0 || jl < jo) ? jl : jo, to = Math.max(raw.lastIndexOf(']'), raw.lastIndexOf('}'));
      if (to > from) { try { data = JSON.parse(raw.slice(from, to + 1)); } catch (e) { data = null; } }
    }
    if (data && typeof data === 'object') {
      var arr = Array.isArray(data) ? data : Array.isArray(data.remarks) ? data.remarks : Array.isArray(data.students) ? data.students : null;
      if (arr) arr.forEach(function (o) { if (o && typeof o === 'object') { var n = o.name || o.student || o.Name || o.Student, r = o.remark || o.comment || o.Remark || o.text; if (n && r) out.push({ name: String(n), remark: String(r) }); } });
      else Object.keys(data).forEach(function (k) { if (typeof data[k] === 'string') out.push({ name: k, remark: data[k] }); });
      if (out.length) return out;
    }
    var lines = src.split('\n'), pending = null;
    function flush() { if (pending && pending.remark.trim()) out.push({ name: pending.name, remark: pending.remark.trim() }); pending = null; }
    lines.forEach(function (line) {
      var l = line.trim();
      if (!l || /^[-=*_]{3,}$/.test(l)) { if (pending && pending.remark) flush(); return; }
      if (/^\|/.test(l)) {
        var cells = l.replace(/^\||\|$/g, '').split('|').map(function (c) { return stripMd(c); });
        if (cells.length >= 2 && !/^:?-{2,}:?$/.test(cells[0]) && !/^(name|student|नाम|विद्यार्थी)$/i.test(cells[0])) { flush(); out.push({ name: cells[cells.length - 2] && cells.length > 2 && /^\d+$/.test(cells[0]) ? cells[1] : cells[0], remark: cells[cells.length - 1] }); }
        return;
      }
      var b = l.replace(/^#{1,6}\s*/, '').replace(/^>\s*/, '').replace(/^(?:[-*•●▪◦]|\d{1,3}[.)]|[a-z][.)])\s+/i, '').trim();
      var m = /^(?:\*\*|__)?([^:：*_\n]{1,60}?)(?:\*\*|__)?\s*[:：]\s*(?:\*\*|__)?\s*(.+)$/.exec(b) || /^(?:\*\*|__)?(.{1,60}?)(?:\*\*|__)?\s+[–—-]\s+(?:\*\*|__)?\s*(.+)$/.exec(b);
      var nm = m ? stripMd(m[1]) : '';
      var looksName = function (x) { return x && x.split(/\s+/).length <= 5 && !/[!?]$/.test(x) && !/[^\s.]{2,}\.$/.test(x) && (!isName || isName(x)); };
      if (m && stripMd(m[2]) && looksName(nm)) { flush(); out.push({ name: nm, remark: stripMd(m[2]) }); return; }
      var head = /^(\*\*|__)?([^*_:：]{1,60}?)\s*([:：])?\s*(\*\*|__)?\s*([:：])?$/.exec(b), hn = head ? stripMd(head[2]) : '';
      if (head && looksName(hn) && (head[1] || /^#/.test(l) || head[3] || head[5] || (isName && isName(hn)))) { flush(); pending = { name: hn, remark: '' }; return; }
      if (pending) pending.remark += (pending.remark ? ' ' : '') + stripMd(b);
    });
    flush();
    return out;
  }
  /* matchStudent(name, spec, al) → the index of the student a name in the reply means, or -1. */
  function matchStudent(name, spec, al) {
    var n = normName(name).replace(/^(remark for|for)\s+/, '');
    if (!n) return -1;
    var i, list = spec.students;
    for (i = 0; i < list.length; i++) if (n === normName(al[i]) || n === normName(list[i].name)) return i;
    var hits = [];
    for (i = 0; i < list.length; i++) { var a = normName(al[i]), f = normName(firstName(list[i].name)); if (a && (n.indexOf(a + ' ') === 0 || a.indexOf(n + ' ') === 0) || (f && n === f)) hits.push(i); }
    return hits.length === 1 ? hits[0] : -1;
  }
  function parseRemarks(text, spec) {
    var al = aliases(spec.students), students = M.clone(spec.students), used = {}, miss = [], n = 0;
    var strict = readRemarks(text, function (x) { return matchStudent(x, spec, al) >= 0; });
    var loose = readRemarks(text), found = strict.length ? strict : loose;
    var LABEL = /^(strengths?|areas?|next steps?|notes?|remarks?|comments?|overall|summary|focus|targets?|goals?|improvements?|tips?|subjects?|marks|grades?|attendance)\b/i;
    loose.forEach(function (f) {
      var nm = stripMd(f.name);
      if (matchStudent(nm, spec, al) < 0 && nm.split(/\s+/).length <= 3 && !/\d/.test(nm) && !LABEL.test(nm) && miss.indexOf(nm) < 0) miss.push(nm.slice(0, 40));
    });
    found.forEach(function (f) {
      var i = matchStudent(f.name, spec, al), r = f.remark.replace(/\s+/g, ' ').trim().slice(0, 900);
      if (i < 0 || !r) return;
      if (used[i]) return;
      used[i] = 1; n++;
      students[i].remark = r;
    });
    if (!n) throw new Error(found.length ? 'The names in the answer do not match the students on this page. Each line should start with a first name from the class, then a colon.' : 'No remarks were found. Paste the whole answer: one line for each student, starting with the name and a colon.');
    var total = spec.students.filter(function (s) { return s.name; }).length, notes = [];
    if (miss.length) notes.push((miss.length === 1 ? 'One name did not match a student: ' : miss.length + ' names did not match a student: ') + miss.slice(0, 6).join(', ') + '.');
    if (n < total) notes.push((total - n) + (total - n === 1 ? ' student has' : ' students have') + ' no new remark and keep' + (total - n === 1 ? 's' : '') + ' the old one.');
    return { patch: { students: students }, count: n, summary: 'Found remarks for ' + n + ' of ' + total + (total === 1 ? ' student.' : ' students.'), notes: notes };
  }
  /* "Fill empty remarks only": a remark from the reply goes in only where the teacher has not written one. */
  function addRemarks(spec, patch) {
    var by = {};
    (patch.students || []).forEach(function (s) { by[s.name] = s.remark; });
    return { students: spec.students.map(function (s) { if (String(s.remark || '').trim() || !by[s.name]) return s; var o = M.clone(s); o.remark = by[s.name]; return o; }) };
  }

  /* ---------- the class at a glance: attendance and remarks typed one child after another ---------- */
  function inputCss(el, tall) { el.style.cssText = 'box-sizing:border-box;width:100%;min-width:0;font:inherit;font-size:16px;padding:' + (tall ? '8px 10px' : '0 10px') + ';min-height:44px;border-radius:8px;border:1px solid rgba(128,128,128,.45);background:transparent;color:inherit'; }
  function mountClassList(field, host, api) {
    var d = document, wrap = d.createElement('div'), sig = '', inputs = [];
    wrap.style.cssText = 'display:flex;flex-direction:column;gap:10px;min-width:0';
    host.appendChild(wrap);
    function build(s) {
      sig = s.students.map(function (x) { return x.name; }).join('\u0001') + '|' + s.workingDays;
      wrap.textContent = ''; inputs = [];
      if (!s.students.length) { var p = d.createElement('p'); p.style.margin = '0'; p.textContent = 'Add your students first. Then each one gets a box here.'; wrap.appendChild(p); return; }
      s.students.forEach(function (st, i) {
        var row = d.createElement('div'), id = 'rc-' + field + '-' + i + '-' + M.hash(String(host.childNodes.length) + field);
        row.style.cssText = field === 'attendance' ? 'display:grid;grid-template-columns:minmax(0,1fr) 128px;gap:10px;align-items:center' : 'display:flex;flex-direction:column;gap:4px';
        var lab = d.createElement('label'); lab.setAttribute('for', id); lab.textContent = (st.roll ? st.roll + '. ' : '') + (st.name || 'Student ' + (i + 1));
        lab.style.cssText = 'font-weight:600;overflow-wrap:anywhere';
        var inp = d.createElement(field === 'remark' ? 'textarea' : 'input');
        inp.id = id; inputCss(inp, field === 'remark');
        if (field === 'remark') { inp.rows = 3; inp.maxLength = 900; inp.style.resize = 'vertical'; inp.placeholder = 'A kind, specific sentence or two'; }
        else { inp.type = 'text'; inp.maxLength = 30; inp.inputMode = 'decimal'; inp.placeholder = s.workingDays > 0 ? 'Days present' : '182 / 190'; inp.autocomplete = 'off'; }
        inp.value = st[field] || '';
        inp.setAttribute('data-i', String(i));
        function send(final) {
          var cur = api.spec(), list = M.clone(cur.students), k = +inp.getAttribute('data-i');
          if (!list[k]) return;
          list[k][field] = inp.value;
          api.set({ students: list }, final);
        }
        inp.addEventListener('input', function () { send(false); });
        inp.addEventListener('change', function () { send(true); });
        row.appendChild(lab); row.appendChild(inp); wrap.appendChild(row); inputs.push(inp);
      });
    }
    build(api.spec());
    return {
      update: function (s) {
        s = s || api.spec();
        var now = s.students.map(function (x) { return x.name; }).join('\u0001') + '|' + s.workingDays;
        if (now !== sig) { build(s); return; }
        inputs.forEach(function (inp) { if (d.activeElement === inp) return; var v = (s.students[+inp.getAttribute('data-i')] || {})[field] || ''; if (inp.value !== v) inp.value = v; });
      },
      destroy: function () { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); inputs = []; }
    };
  }

  /* ---------- sample classes ---------- */
  function st(name, roll, dob, parent, attendance, marks, remark, skills) { return { name: name, roll: String(roll), dob: dob, parent: parent, attendance: attendance, remark: remark || '', marks: marks, skills: skills || [] }; }
  function subs(names) { return names.map(function (n) { return typeof n === 'string' ? { name: n, max: 0 } : n; }); }
  function areas(names) { return names.map(function (n) { return { area: n }; }); }
  var SIGNS = [{ role: 'Class teacher', name: '' }, { role: 'Principal', name: '' }, { role: 'Parent or guardian', name: '' }];

  var MIDDLE = [
    st('Aarav Sharma', 1, '14 March 2014', 'Mr Rajesh Sharma', '182 / 190', ['18, 72', '17, 68', '19, 76', '18, 70', '16, 65', '19, 74'], 'Aarav is a sincere and attentive learner. His maths work is a model for the class. A little more reading aloud will help his Hindi.', ['A', 'A', 'B', 'A']),
    st('Diya Nair', 2, '2 August 2014', 'Mrs Lakshmi Nair', '188 / 190', ['19, 75', '18, 70', '20, 78', '19, 74', '18, 72', '20, 77'], 'Diya has had an outstanding term. She asks thoughtful questions and helps her classmates with patience.', ['A', 'A', 'A', 'A']),
    st('Kabir Khan', 3, '27 November 2013', 'Mr Imran Khan', '171 / 190', ['14, 52', '15, 58', '12, 45', '13, 50', '15, 56', '16, 60'], 'Kabir is cheerful and takes part well in discussions. Daily practice of sums at home will lift his maths.', ['B', 'A', 'A', 'B']),
    st('Meera Iyer', 4, '9 January 2014', 'Dr Kavita Iyer', '185 / 190', ['16, 64', '18, 71', '15, 58', '16, 62', '17, 69', '17, 66'], 'Meera works neatly and steadily. She has grown in confidence this term and reads beautifully.', ['A', 'B', 'B', 'A']),
    st('Rohan Das', 5, '30 June 2014', 'Mrs Anita Das', '158 / 190', ['11, 38', '12, 44', 'AB, 35', '10, 40', '12, 42', '13, 48'], 'Rohan tries in class and is kind to others. Regular attendance and a fixed study time will help him catch up.', ['B', 'B', 'A', 'B'])
  ];

  var DEFAULTS = {
    paper: 'a4', orientation: 'portrait', accent: '#1F3F7A', font: 'Source Serif 4', style: 'classic', ink: false, density: 'normal', lang: 'en',
    title: 'Greenfield Public School', tagline: '14 Lake Road, Pune 411004. Learning with care since 1987.', logo: '',
    reportTitle: 'Progress Report', session: '2026-27', term: 'Term 1', className: 'Class 7', section: 'B',
    mode: 'marks',
    assessments: [{ name: 'Periodic Test', max: 20 }, { name: 'Half-Yearly Exam', max: 80 }],
    subjects: subs(['English', 'Hindi', 'Mathematics', 'Science', 'Social Science', 'Computer']),
    students: MIDDLE,
    scale: SCALE_CBSE, passMark: 33, passEach: false, passText: 'Pass', supportText: 'Needs support', showRank: true, showGpa: false,
    skillsOn: true, skillsTitle: 'Co-scholastic areas', skillsStyle: 'grades', skillCols: ['Always', 'Often', 'Sometimes'],
    skills: areas(['Art and craft', 'Music', 'Sports and games', 'Discipline']),
    showAttendance: true, showRemark: true, showKey: true, showSign: true, signs: SIGNS,
    promotion: '', issued: '10 October 2026', summary: 'off',
    board: '', principal: '', workingDays: 0, decor: 'full'
  };

  var TEMPLATES = [
    { id: 'gold-frame', name: 'Gold frame report', group: 'In a design style', note: 'Marble paper, a gold frame and carved capitals', spec: { look: 'marble', accent: '#9A7326', style: 'classic', board: 'Affiliated to CBSE, No. 1130245', principal: 'Mrs Sudha Kulkarni' } },
    { id: 'middle-school', name: 'Middle school report', group: 'Report cards', note: 'Two assessments, rank and co-scholastic grades', spec: {} },
    { id: 'primary-grades', name: 'Primary grades report', group: 'Report cards', note: 'Grades only with a skills checklist', spec: {
      style: 'friendly', accent: '#E0662B', font: 'Nunito', title: 'Little Oaks Primary School', tagline: 'Maple Lane, Bengaluru. Every child shines.', reportTitle: 'My Report Card', session: '2026-27', term: 'Term 2', className: 'Class 2', section: 'A',
      mode: 'grades', scale: SCALE_PRIMARY, showRank: false, subjects: subs(['English', 'Hindi', 'Mathematics', 'Environmental Studies', 'Art']),
      skillsOn: true, skillsTitle: 'How I work and play', skillsStyle: 'ticks', skillCols: ['Always', 'Often', 'Sometimes'],
      skills: areas(['Listens carefully', 'Finishes work on time', 'Shares and takes turns', 'Keeps things tidy', 'Speaks with confidence', 'Enjoys reading']),
      issued: '18 December 2026', promotion: '',
      signs: [{ role: 'Class teacher', name: 'Ms Priya Menon' }, { role: 'Parent or guardian', name: '' }],
      students: [
        st('Anaya Verma', 1, '', 'Mrs Sunita Verma', '92 / 96', ['A', 'A', 'B', 'A', 'A'], 'Anaya loves stories and reads with expression. She is a caring friend to everyone in class.', ['1', '1', '1', '2', '1', '1']),
        st('Ishaan Rao', 2, '', 'Mr Vivek Rao', '88 / 96', ['B', 'B', 'A', 'A', 'B'], 'Ishaan is quick with numbers and enjoys puzzles. We are working on neat handwriting together.', ['2', '2', '1', '3', '1', '2']),
        st('Sara Thomas', 3, '', 'Mrs Elsa Thomas', '95 / 96', ['A', 'B', 'A', 'A', 'A'], 'Sara is curious and asks wonderful questions. Her drawings brighten our classroom wall.', ['1', '1', '1', '1', '2', '1']),
        st('Vihaan Gupta', 4, '', 'Mr Alok Gupta', '84 / 96', ['C', 'B', 'B', 'B', 'A'], 'Vihaan is gentle and helpful. Reading a little every evening will help him grow in English.', ['2', '3', '1', '2', '3', '2']),
        st('Zoya Ali', 5, '', 'Mrs Farah Ali', '90 / 96', ['B', 'A', 'B', 'A', 'B'], 'Zoya sings beautifully and joins every activity with a smile. Well done on a happy term.', ['1', '2', '1', '2', '1', '2'])
      ] } },
    { id: 'secondary-rank', name: 'Secondary with rank', group: 'Report cards', note: 'Four assessments, totals and class rank', spec: {
      style: 'modern', accent: '#0F766E', font: 'Inter', title: 'Riverside Senior Secondary School', tagline: 'Sector 12, Chandigarh 160012', reportTitle: 'Annual Report Card', session: '2026-27', term: 'Annual', className: 'Class 9', section: 'A',
      assessments: [{ name: 'Periodic Test', max: 10 }, { name: 'Notebook', max: 5 }, { name: 'Enrichment', max: 5 }, { name: 'Annual Exam', max: 80 }],
      subjects: subs(['English', 'Hindi', 'Mathematics', 'Science', 'Social Science', 'Information Technology']),
      skillsOn: false, passEach: true, promotion: 'Promoted to Class 10', issued: '28 March 2027',
      signs: [{ role: 'Class teacher', name: 'Mr Sandeep Gill' }, { role: 'Principal', name: 'Dr Meenakshi Bedi' }, { role: 'Parent or guardian', name: '' }],
      students: [
        st('Aditi Bansal', 1, '5 May 2012', 'Mr Naveen Bansal', '208 / 214', ['9, 5, 5, 71', '8, 5, 4, 66', '10, 5, 5, 76', '9, 4, 5, 72', '9, 5, 5, 69', '10, 5, 5, 74'], 'Aditi is thorough and well organised. Her science project on water testing was the best in the section.'),
        st('Farhan Qureshi', 2, '19 September 2011', 'Mrs Saba Qureshi', '201 / 214', ['8, 4, 4, 62', '7, 4, 4, 58', '9, 5, 4, 70', '8, 4, 4, 64', '8, 5, 4, 61', '9, 5, 5, 72'], 'Farhan has worked steadily all year. He should attempt more long answers to improve further in languages.'),
        st('Gurleen Kaur', 3, '11 February 2012', 'Mr Harjit Singh', '212 / 214', ['10, 5, 5, 75', '9, 5, 5, 72', '10, 5, 5, 78', '10, 5, 5, 76', '9, 5, 5, 73', '10, 5, 5, 77'], 'Gurleen leads by example. She has topped the section and still finds time to help others before tests.'),
        st('Nikhil Joshi', 4, '23 July 2012', 'Mrs Rekha Joshi', '187 / 214', ['6, 3, 4, 41', '6, 4, 3, 44', '5, 3, 3, 30', '6, 3, 4, 38', '7, 4, 4, 46', '8, 4, 4, 52'], 'Nikhil is polite and tries hard. He needs regular practice in mathematics and should attend the remedial class.'),
        st('Tanvi Mehta', 5, '2 December 2011', 'Mr Paresh Mehta', '205 / 214', ['9, 5, 4, 68', '9, 5, 5, 70', '8, 4, 4, 61', '8, 5, 4, 63', '9, 5, 5, 71', '9, 4, 5, 66'], 'Tanvi writes with clarity and care. A very good year. She can aim even higher in mathematics.'),
        st('Yash Patil', 6, '16 April 2012', 'Mrs Smita Patil', '198 / 214', ['9, 5, 4, 68', '9, 5, 5, 70', '8, 4, 4, 61', '8, 5, 4, 63', '9, 5, 5, 71', '9, 4, 5, 66'], 'Yash is dependable and good-natured. He has earned strong results through steady effort.')
      ] } },
    { id: 'kindergarten', name: 'Kindergarten skills report', group: 'Report cards', note: 'A tick list of skills, no marks', spec: {
      style: 'friendly', accent: '#7C4DBC', font: 'Baloo 2', title: 'Sunbeam Kindergarten', tagline: 'Rose Garden Road, Jaipur. Play, learn and grow.', reportTitle: 'My Skills Report', session: '2026-27', term: 'Term 1', className: 'Upper KG', section: 'Daisy',
      mode: 'grades', subjects: [], scale: SCALE_PRIMARY, showKey: false, showRank: false,
      skillsOn: true, skillsTitle: 'What I can do', skillsStyle: 'ticks', skillCols: ['I can do it', 'Getting there', 'Still learning'],
      skills: areas(['Language:', 'Says letter sounds a to z', 'Listens to a story and retells it', 'Holds a pencil well and traces lines', 'Numbers:', 'Counts objects up to 20', 'Knows shapes and colours', 'Sorts by size', 'Me and my friends:', 'Shares toys and takes turns', 'Follows simple instructions', 'Packs own bag and tidies up', 'Body and movement:', 'Runs, hops and balances', 'Cuts and pastes with care']),
      issued: '25 September 2026',
      signs: [{ role: 'Class teacher', name: 'Ms Rhea Kapoor' }, { role: 'Parent or guardian', name: '' }],
      students: [
        st('Advik Jain', 1, '12 May 2021', 'Mrs Pooja Jain', '74 / 80', [], 'Advik comes to school with a big smile. He loves blocks and counting games and is learning to wait for his turn.', ['1', '1', '2', '1', '1', '1', '2', '1', '2', '1', '2']),
        st('Kiara Dsouza', 2, '3 February 2021', 'Mr Joel Dsouza', '78 / 80', [], 'Kiara tells lovely stories at circle time. She is kind to younger children and enjoys every art activity.', ['1', '1', '1', '2', '1', '2', '1', '1', '1', '2', '1']),
        st('Myra Sethi', 3, '21 August 2021', 'Mrs Nidhi Sethi', '69 / 80', [], 'Myra is settling in well and has made two good friends. She enjoys rhymes and is getting braver each week.', ['2', '2', '2', '2', '1', '2', '2', '1', '3', '2', '2']),
        st('Reyansh Pillai', 4, '30 November 2020', 'Mr Arun Pillai', '76 / 80', [], 'Reyansh is full of energy and ideas. He counts well and is learning to listen until a story ends.', ['2', '2', '1', '1', '1', '1', '2', '2', '2', '1', '2'])
      ] } },
    { id: 'test-slips', name: 'Unit test result slips', group: 'Slips and sheets', note: 'Two small slips on each page to cut', spec: {
      style: 'slips', accent: '#B4233C', font: 'Inter', title: 'St. Mary\'s High School', tagline: 'Hill Road, Shillong', reportTitle: 'Unit Test 2 Result', session: '2026-27', term: 'August 2026', className: 'Class 6', section: 'C',
      assessments: [{ name: 'Marks', max: 25 }], subjects: subs(['English', 'Mathematics', 'Science', 'Social Studies', 'Hindi']),
      skillsOn: false, showKey: false, showAttendance: false, showRank: true, issued: '22 August 2026',
      signs: [{ role: 'Class teacher', name: '' }, { role: 'Parent or guardian', name: '' }],
      students: [
        st('Banri Lyngdoh', 1, '', '', '', ['21', '23', '20', '19', '17'], 'Good work. Revise Hindi spellings.'),
        st('Daniel Marak', 2, '', '', '', ['18', '15', '17', '20', '14'], 'Steady effort. Practise fractions daily.'),
        st('Ibashisha Kharkongor', 3, '', '', '', ['24', '25', '23', '22', '21'], 'Excellent. Keep it up.'),
        st('Joseph Sangma', 4, '', '', '', ['12', '9', 'AB', '13', '11'], 'Missed the science test. Please meet me.'),
        st('Larisa Nongrum', 5, '', '', '', ['20', '19', '22', '21', '18'], 'Very good. Neat and complete answers.'),
        st('Pynshai Syiem', 6, '', '', '', ['16', '20', '18', '15', '19'], 'Good. Read the questions with more care.')
      ] } },
    { id: 'half-yearly', name: 'Half-yearly report', group: 'Report cards', note: 'One exam with co-scholastic grades', spec: {
      style: 'classic', accent: '#1E6B45', font: 'Merriweather', title: 'Vidya Niketan School', tagline: 'Station Road, Nashik 422001', reportTitle: 'Half-Yearly Report', session: '2026-27', term: 'Half-Yearly Examination', className: 'Class 5', section: 'A',
      assessments: [{ name: 'Half-Yearly Exam', max: 100 }], subjects: subs(['English', 'Marathi', 'Hindi', 'Mathematics', 'Environmental Studies', { name: 'Drawing', max: 50 }]),
      skillsOn: true, skillsTitle: 'Co-scholastic areas', skillsStyle: 'grades', skills: areas(['Work education', 'Art education', 'Health and physical education', 'Discipline', 'Punctuality']),
      scale: SCALE_AF, passMark: 35, showRank: false, issued: '15 October 2026',
      students: [
        st('Arnav Kulkarni', 1, '8 April 2016', 'Mr Sameer Kulkarni', '96 / 102', ['78', '84', '72', '91', '80', '41'], 'Arnav is bright and quick with numbers. He should slow down and check his written answers.', ['A', 'B', 'A', 'A', 'B']),
        st('Gauri Deshmukh', 2, '17 October 2015', 'Mrs Vaishali Deshmukh', '101 / 102', ['92', '95', '88', '94', '90', '46'], 'Gauri has done excellent work in every subject. Her handwriting and presentation are a delight.', ['A', 'A', 'A', 'A', 'A']),
        st('Omkar Pawar', 3, '1 January 2016', 'Mr Dilip Pawar', '88 / 102', ['54', '66', '58', '49', '61', '38'], 'Omkar is sincere and well behaved. Extra practice in tables and word problems will help him.', ['B', 'A', 'A', 'A', 'B']),
        st('Sakshi More', 4, '25 June 2016', 'Mrs Jyoti More', '99 / 102', ['81', '88', '79', '76', '85', '44'], 'Sakshi takes part in everything with enthusiasm. A very good half year.', ['A', 'A', 'B', 'A', 'A']),
        st('Tejas Shinde', 5, '13 September 2015', 'Mr Mahesh Shinde', '79 / 102', ['36', '48', '41', '28', '45', '33'], 'Tejas is a friendly child who loves sports. He needs daily help with maths and regular attendance.', ['B', 'B', 'A', 'B', 'C'])
      ] } },
    { id: 'high-school-gpa', name: 'High school GPA', group: 'Report cards', note: 'Letter grades, points and a grade point average', spec: {
      paper: 'letter', style: 'modern', accent: '#3D4DB7', font: 'Inter', title: 'Cedar Valley High School', tagline: '2200 Orchard Avenue, Cedar Valley', reportTitle: 'Semester Report Card', session: '2026-27', term: 'Fall semester', className: 'Grade 10', section: '',
      assessments: [{ name: 'Final score', max: 100 }], subjects: subs(['English 10', 'Algebra II', 'Biology', 'World History', 'Spanish II', 'Physical Education']),
      scale: SCALE_GPA, passMark: 65, passEach: true, supportText: 'Needs support', showRank: false, showGpa: true, skillsOn: false, issued: 'January 15, 2027',
      signs: [{ role: 'Homeroom teacher', name: 'Ms Dana Whitfield' }, { role: 'Principal', name: 'Mr Robert Ellis' }],
      students: [
        st('Amelia Brooks', '1042', '', 'Karen Brooks', '86 / 88', ['94', '88', '91', '96', '85', '98'], 'Amelia is a thoughtful writer and a reliable lab partner. A strong semester.'),
        st('Carlos Rivera', '1057', '', 'Luis Rivera', '82 / 88', ['81', '92', '84', '78', '97', '95'], 'Carlos excels in maths and Spanish. More time on history reading would pay off.'),
        st('Hannah Kim', '1063', '', 'Grace Kim', '88 / 88', ['97', '95', '93', '94', '90', '92'], 'Hannah has earned excellent grades with perfect attendance. Outstanding work.'),
        st('Marcus Reed', '1071', '', 'Tanya Reed', '75 / 88', ['72', '61', '70', '74', '68', '88'], 'Marcus contributes well in discussion. He should come to tutoring for Algebra II.'),
        st('Priya Shah', '1080', '', 'Neil Shah', '85 / 88', ['89', '84', '87', '90', '79', '93'], 'Priya is consistent and well prepared. A good semester across the board.')
      ] } },
    { id: 'long-remarks', name: 'Term report, long remarks', group: 'Report cards', note: 'Room for a full paragraph about each child', spec: {
      style: 'modern', accent: '#8A4B14', font: 'Source Serif 4', title: 'The Banyan Tree School', tagline: 'Old Mill Road, Dehradun', reportTitle: 'Term Report', session: '2026-27', term: 'Autumn term', className: 'Class 4', section: '',
      assessments: [{ name: 'Class work', max: 40 }, { name: 'Term test', max: 60 }], subjects: subs(['English', 'Mathematics', 'Science', 'Social Studies', 'Hindi']),
      scale: SCALE_AF, passMark: 40, showRank: false, skillsOn: false, showKey: true, density: 'roomy', issued: '5 December 2026',
      signs: [{ role: 'Class teacher', name: 'Mrs Ruth Negi' }, { role: 'Head of school', name: 'Mr Arvind Rawat' }],
      students: [
        st('Devika Bisht', 4, '', 'Mr Mohan Bisht', '71 / 74', ['35, 52', '33, 49', '36, 54', '34, 50', '37, 55'], 'Devika has had a wonderful term. She reads widely, and it shows in her writing, which is full of fresh words and careful detail. In mathematics she works through problems step by step and is not afraid to try a second method when the first one fails. She was a patient group leader during our river project and made sure every child had a part to play. Next term I would like her to speak up more in class discussions, because her ideas deserve to be heard.'),
        st('Kunal Rawat', 9, '', 'Mrs Geeta Rawat', '66 / 74', ['28, 39', '31, 47', '27, 41', '26, 36', '30, 44'], 'Kunal is a lively, warm-hearted boy who is well liked by his classmates. He enjoys mathematics and is often the first to spot a pattern. His written work in English and social studies is improving, though he still rushes and leaves answers half finished. We have agreed that he will read his work once before handing it in. He played a fine part in the term play and learned his lines well. With a little more patience, Kunal can do very well indeed.'),
        st('Naina Chauhan', 12, '', 'Mr Vikram Chauhan', '74 / 74', ['38, 57', '37, 56', '39, 58', '36, 55', '38, 54'], 'Naina has been a joy to teach. She is curious about everything, from why leaves change colour to how bridges stay up, and she follows her questions through with reading at home. Her test results are excellent in every subject and her notebooks are a model of care. She has also grown as a friend this term, noticing when someone is left out and quietly including them. I look forward to seeing what she takes on next.'),
        st('Sahil Thapa', 17, '', 'Mrs Maya Thapa', '58 / 74', ['19, 24', '16, 20', '21, 27', '20, 26', '22, 29'], 'Sahil is gentle and thoughtful, and he draws with real talent. He missed several weeks this term and has found it hard to catch up, especially in mathematics, where he needs to practise his tables every day. He does much better when he works in a small group, and we will continue that next term. Please make sure he comes to school regularly and reads aloud at home for ten minutes each evening. I am confident he will improve with steady support.')
      ] } },
    { id: 'hindi-medium', name: 'Hindi medium report', group: 'Report cards', note: 'Every word on the page in Devanagari', spec: {
      style: 'classic', accent: '#8C2F1B', font: 'Noto Serif Devanagari', lang: 'hi', title: 'सरस्वती विद्या मंदिर', tagline: 'गांधी नगर, इंदौर (म.प्र.)', reportTitle: 'प्रगति पत्र', session: 'सत्र 2026-27', term: 'अर्धवार्षिक परीक्षा', className: 'कक्षा 6', section: 'अ',
      assessments: [{ name: 'आवधिक परीक्षा', max: 20 }, { name: 'अर्धवार्षिक', max: 80 }], subjects: subs(['हिन्दी', 'अंग्रेज़ी', 'गणित', 'विज्ञान', 'सामाजिक विज्ञान', 'संस्कृत']),
      scale: SCALE_HI, passText: 'उत्तीर्ण', supportText: 'सहयोग की आवश्यकता', skillsOn: true, skillsTitle: 'सह-शैक्षिक क्षेत्र', skillsStyle: 'grades', skills: areas(['कला शिक्षा', 'खेलकूद', 'अनुशासन']), issued: '12 अक्टूबर 2026',
      signs: [{ role: 'कक्षा अध्यापक', name: '' }, { role: 'प्रधानाचार्य', name: '' }, { role: 'अभिभावक', name: '' }],
      students: [
        st('अंकित वर्मा', 1, '4 मार्च 2015', 'श्री सुरेश वर्मा', '98 / 104', ['17, 68', '15, 61', '18, 72', '16, 66', '17, 70', '18, 74'], 'अंकित मेहनती और अनुशासित विद्यार्थी है। अंग्रेज़ी में प्रतिदिन पढ़ने का अभ्यास करे।', ['क', 'क', 'क']),
        st('कविता यादव', 2, '19 जुलाई 2015', 'श्रीमती सुनीता यादव', '103 / 104', ['19, 76', '18, 71', '19, 75', '19, 73', '18, 74', '20, 78'], 'कविता ने उत्कृष्ट प्रदर्शन किया है। वह कक्षा में सबकी सहायता करती है।', ['क', 'ख', 'क']),
        st('नीरज चौहान', 3, '11 नवंबर 2014', 'श्री रमेश चौहान', '86 / 104', ['12, 46', '10, 38', '9, 31', '11, 42', '13, 50', '12, 47'], 'नीरज विनम्र है और खेलों में आगे रहता है। गणित में प्रतिदिन अभ्यास आवश्यक है।', ['ख', 'क', 'ख']),
        st('पूजा मिश्रा', 4, '28 जनवरी 2015', 'श्री अनिल मिश्रा', '100 / 104', ['16, 65', '16, 62', '15, 58', '17, 67', '16, 64', '18, 71'], 'पूजा का कार्य साफ़ और समय पर होता है। बहुत अच्छा सत्र रहा।', ['क', 'ख', 'क']),
        st('राहुल सोलंकी', 5, '6 सितंबर 2015', 'श्रीमती गीता सोलंकी', '91 / 104', ['14, 55', '12, 49', '15, 60', '13, 52', '14, 57', '15, 59'], 'राहुल ने अच्छी प्रगति की है। घर पर नियमित दोहराने से और लाभ होगा।', ['ख', 'क', 'क'])
      ] } },
    { id: 'class-summary', name: 'Class summary sheet', group: 'Slips and sheets', note: 'The whole class on one sheet for the teacher', spec: {
      orientation: 'landscape', style: 'modern', accent: '#33415C', font: 'Inter', summary: 'only', title: 'Greenfield Public School', reportTitle: 'Half-Yearly Result', className: 'Class 7', section: 'B',
      students: MIDDLE.concat([
        st('Sneha Pillai', 6, '', '', '', ['17, 70', '16, 66', '18, 73', '17, 71', '18, 69', '18, 72']),
        st('Tanmay Ghosh', 7, '', '', '', ['15, 59', '14, 61', '17, 68', '16, 63', '13, 54', '17, 66']),
        st('Uma Reddy', 8, '', '', '', ['19, 75', '18, 70', '20, 78', '19, 74', '18, 72', '20, 77']),
        st('Varun Malhotra', 9, '', '', '', ['9, 28', '10, 31', '7, 19', '8, 24', '10, 30', '12, 41']),
        st('Wasim Akhtar', 10, '', '', '', ['16, 62', '17, 69', '14, 55', '15, 60', '16, 64', '15, 58']),
        st('Yamini Hegde', 11, '', '', '', ['18, 73', '17, 67', '16, 64', '18, 72', '17, 70', '19, 75']),
        st('Zubin Irani', 12, '', '', '', ['13, 50', '14, 53', '15, 61', '12, 47', '14, 52', '16, 63'])
      ]) } },
    { id: 'ink-saver', name: 'Plain ink-saving report', group: 'Report cards', note: 'Black lines only, kind to the printer', spec: {
      style: 'classic', ink: true, accent: '#16131C', font: 'Inter', density: 'compact', title: 'Hilltop Community School', tagline: 'Post Office Road, Kalimpong', reportTitle: 'Report Card', session: '2026', term: 'Final term', className: 'Class 3', section: '',
      assessments: [{ name: 'Class tests', max: 30 }, { name: 'Final exam', max: 70 }], subjects: subs(['English', 'Nepali', 'Mathematics', 'Science', 'Social Studies', 'General Knowledge', 'Moral Science']),
      scale: SCALE_AF, passMark: 40, skillsOn: false, promotion: 'Promoted to Class 4', issued: '12 December 2026',
      students: [
        st('Aashish Tamang', 1, '', 'Mr Bikash Tamang', '201 / 210', ['24, 58', '27, 63', '22, 51', '25, 56', '26, 60', '23, 55', '28, 64'], 'Aashish works carefully and has done well in every subject.'),
        st('Deepa Rai', 2, '', 'Mrs Sarita Rai', '206 / 210', ['28, 66', '29, 67', '27, 64', '28, 63', '29, 65', '27, 62', '29, 68'], 'Deepa is first in class this year. A helpful and cheerful child.'),
        st('Nima Sherpa', 3, '', 'Mr Pasang Sherpa', '188 / 210', ['17, 39', '21, 48', '14, 30', '18, 41', '19, 44', '20, 43', '22, 50'], 'Nima is improving. More practice with sums at home will help.'),
        st('Prerna Chettri', 4, '', 'Mrs Anju Chettri', '197 / 210', ['25, 55', '26, 60', '23, 57', '24, 52', '25, 58', '22, 54', '27, 61'], 'Prerna reads well and writes neat, complete answers.'),
        st('Sujal Lepcha', 5, '', 'Mr Norden Lepcha', '165 / 210', ['11, 24', '15, 33', '9, 19', '12, 27', '13, 30', '14, 29', '16, 36'], 'Sujal needs regular attendance and extra help in maths next year.')
      ] } },
    { id: 'sideways-card', name: 'Sideways report card', group: 'Report cards', note: 'A wide page with marks on the left', spec: {
      orientation: 'landscape', style: 'modern', accent: '#A8326B', font: 'Poppins', title: 'Lotus Valley International School', tagline: 'Outer Ring Road, Hyderabad 500032', reportTitle: 'Report Card', session: '2026-27', term: 'Term 2', className: 'Class 8', section: 'D',
      assessments: [{ name: 'Unit test', max: 25 }, { name: 'Project', max: 15 }, { name: 'Term exam', max: 60 }],
      subjects: subs(['English', 'Telugu', 'Mathematics', 'Physics', 'Chemistry', 'Biology', 'History and Civics', 'Geography']),
      skillsOn: true, skillsTitle: 'Life skills', skillsStyle: 'ticks', skillCols: ['Excellent', 'Good', 'Developing'], skills: areas(['Works well in a team', 'Manages time', 'Shows respect', 'Takes initiative']),
      promotion: 'Promoted to Class 9', issued: '20 March 2027',
      students: [
        st('Akhil Reddy', 3, '14 June 2013', 'Mr Srinivas Reddy', '196 / 205', ['21, 13, 49', '19, 12, 46', '23, 14, 55', '22, 13, 51', '20, 12, 47', '21, 14, 50', '19, 13, 45', '20, 12, 48'], 'Akhil is focused and dependable. His physics project on simple machines was excellent.', ['1', '2', '1', '2']),
        st('Bhavana Rao', 7, '2 October 2013', 'Mrs Padma Rao', '203 / 205', ['24, 15, 56', '23, 14, 54', '22, 14, 52', '23, 15, 53', '24, 14, 55', '25, 15, 57', '23, 14, 54', '24, 15, 55'], 'Bhavana is a gifted all-rounder and a generous classmate. Outstanding work this term.', ['1', '1', '1', '1']),
        st('Imran Baig', 12, '27 January 2013', 'Mr Asif Baig', '181 / 205', ['15, 10, 34', '17, 11, 39', '13, 9, 28', '14, 10, 31', '15, 10, 33', '16, 11, 37', '17, 12, 40', '16, 11, 36'], 'Imran is courteous and works well in a team. He must practise mathematics every day.', ['1', '3', '1', '2']),
        st('Keerthi Varma', 15, '9 August 2013', 'Mrs Latha Varma', '199 / 205', ['20, 13, 47', '22, 14, 51', '18, 12, 43', '19, 12, 44', '20, 13, 46', '22, 14, 52', '21, 13, 49', '20, 13, 47'], 'Keerthi has had a very good term. She writes thoughtful answers and meets every deadline.', ['2', '1', '1', '2']),
        st('Sai Charan', 21, '18 March 2013', 'Mr Venkat Rao', '190 / 205', ['18, 12, 41', '18, 11, 40', '20, 13, 48', '19, 12, 45', '17, 11, 39', '18, 12, 42', '16, 10, 37', '17, 11, 40'], 'Sai Charan is curious and asks good questions. Careful revision will raise his scores.', ['2', '2', '1', '1'])
      ] } },
    { id: 'rainbow-primary', name: 'Rainbow primary card', group: 'In a design style', note: 'Bright colours and star grades for the youngest', spec: {
      look: 'colour-pop', accent: '#E5386D', style: 'friendly', font: 'Nunito', title: 'Sunshine Primary School', tagline: 'Park Street, Kochi. Where every child shines.', reportTitle: 'My Report Card', session: '2026-27', term: 'Term 1', className: 'Class 1', section: 'Rose',
      assessments: [{ name: 'Term work', max: 50 }], subjects: subs(['English', 'Malayalam', 'Mathematics', 'Our world', 'Art and craft']),
      scale: SCALE_STARS, passMark: 40, passText: 'Well done!', supportText: 'Keep going', showRank: false,
      skillsOn: true, skillsTitle: 'How I learn', skillsStyle: 'ticks', skillCols: ['Super star', 'Doing well', 'Getting there'],
      skills: areas(['I listen to my teacher', 'I share and take turns', 'I keep my things tidy', 'I try new things']),
      issued: '2 October 2026', signs: [{ role: 'Class teacher', name: 'Ms Anjali Thomas' }, { role: 'Parent or guardian', name: '' }],
      students: [
        st('Aditi Menon', 1, '', 'Mrs Lakshmi Menon', '86 / 90', ['46', '44', '45', '47', '49'], 'Aditi is a bright, happy learner who loves story time. She reads new words with confidence and helps her friends tidy up.', ['1', '1', '1', '2']),
        st('Ben Joseph', 2, '', 'Mr Joseph Mathew', '82 / 90', ['38', '35', '43', '40', '44'], 'Ben counts quickly and loves our number games. Reading a picture book together each evening will help his English grow.', ['2', '1', '2', '1']),
        st('Fathima Rasheed', 3, '', 'Mrs Sameera Rasheed', '89 / 90', ['44', '47', '41', '45', '48'], 'Fathima writes neat letters and sings with a big smile. She is always the first to welcome a new friend.', ['1', '1', '1', '1']),
        st('Kiran Nair', 4, '', 'Mr Suresh Nair', '78 / 90', ['31', '33', '36', '35', '42'], 'Kiran is curious about everything, especially insects and rain. Taking turns to speak in class is his next small step.', ['2', '2', '3', '1']),
        st('Sneha Pillai', 5, '', 'Mrs Divya Pillai', '87 / 90', ['42', '45', '44', '43', '46'], 'Sneha is kind and careful. Her paintings are full of colour, and she is growing more confident with sums every week.', ['1', '2', '1', '2'])
      ] } },
    { id: 'notebook-term', name: 'Notebook term report', group: 'In a design style', note: 'Squared paper, sticky-note results, a handwritten remark', spec: {
      look: 'notebook', accent: '#D8473F', style: 'friendly', title: 'Bluebell Public School', tagline: 'Civil Lines, Nagpur 440001', reportTitle: 'Term Report', session: '2026-27', term: 'Term 1', className: 'Class 4', section: 'C',
      assessments: [{ name: 'Class work', max: 20 }, { name: 'Term test', max: 30 }], subjects: subs(['English', 'Hindi', 'Mathematics', 'Science', 'Social Studies', 'Computer']),
      scale: SCALE_AF, passMark: 40, showRank: false, skillsOn: true, skillsTitle: 'At school', skillsStyle: 'grades', skills: areas(['Reading', 'Handwriting', 'Teamwork', 'Sports']),
      issued: '14 October 2026', principal: 'Mr Prakash Deshpande',
      signs: [{ role: 'Class teacher', name: 'Mrs Neha Joshi' }, { role: 'Principal', name: '' }, { role: 'Parent or guardian', name: '' }],
      students: [
        st('Aryan Kale', 1, '3 May 2017', 'Mr Vinod Kale', '88 / 92', ['17, 26', '15, 22', '19, 28', '16, 25', '15, 23', '18, 27'], 'Aryan is a keen reader and his maths is quick and accurate. Next term, let us work on writing longer answers in Hindi.', ['A', 'B', 'A', 'A']),
        st('Ishita Rao', 2, '18 September 2016', 'Mrs Kavya Rao', '92 / 92', ['19, 28', '18, 27', '18, 26', '19, 29', '18, 28', '19, 27'], 'Ishita takes great care with every task and her science notebook is beautiful. She could share her ideas more in class.', ['A', 'A', 'A', 'B']),
        st('Om Thakre', 3, '27 January 2017', 'Mr Ganesh Thakre', '79 / 92', ['12, 17', '14, 20', '11, 15', '13, 19', '14, 21', '16, 24'], 'Om is cheerful and full of questions. Ten minutes of tables every evening will make maths feel much easier.', ['B', 'C', 'A', 'A']),
        st('Riya Chopra', 4, '9 December 2016', 'Mrs Pooja Chopra', '90 / 92', ['16, 24', '17, 26', '15, 22', '16, 24', '17, 25', '17, 26'], 'Riya writes thoughtful stories and is a caring friend. Checking her sums once more will lift her marks even further.', ['A', 'A', 'B', 'B'])
      ] } },
    { id: 'senior-editorial', name: 'Senior secondary report', group: 'In a design style', note: 'Theory and practical marks in a clean editorial look', spec: {
      look: 'editorial', accent: '#B3261E', style: 'modern', title: 'Westbrook Senior Secondary School', tagline: 'Sector 21, Gurugram 122016', board: 'Affiliated to CBSE, No. 530417', reportTitle: 'Report Card', session: '2026-27', term: 'Pre-board examination', className: 'Class 12', section: 'Science A',
      assessments: [{ name: 'Theory', max: 70 }, { name: 'Practical', max: 30 }], subjects: subs(['English Core', 'Physics', 'Chemistry', 'Mathematics', 'Computer Science']),
      passMark: 33, passEach: true, showRank: true, skillsOn: true, skillsTitle: 'Co-scholastic areas', skillsStyle: 'grades', skills: areas(['Work education', 'Health and physical education', 'Discipline']),
      issued: '24 January 2027', principal: 'Dr Anjali Menon',
      signs: [{ role: 'Class teacher', name: 'Mr Rohit Bhalla' }, { role: 'Principal', name: '' }, { role: 'Parent or guardian', name: '' }],
      students: [
        st('Aanya Kapoor', 1, '11 April 2009', 'Mr Vikram Kapoor', '168 / 176', ['61, 27', '58, 28', '55, 27', '63, 29', '60, 29'], 'Aanya prepares thoroughly and writes precise, well argued answers. With steady revision of organic chemistry she is set for an excellent board result.', ['A', 'A', 'A']),
        st('Dev Malhotra', 2, '2 August 2008', 'Mrs Ritu Malhotra', '159 / 176', ['52, 25', '47, 26', '44, 24', '51, 27', '58, 29'], 'Dev has a real gift for programming and logical thinking. Timed practice papers in physics will help him finish every question.', ['A', 'B', 'A']),
        st('Kavya Sinha', 3, '19 November 2008', 'Dr Amit Sinha', '172 / 176', ['64, 28', '62, 29', '60, 28', '66, 30', '61, 28'], 'Kavya leads by quiet example and has topped the section. She should keep a little time each week for rest as the boards draw near.', ['A', 'A', 'A']),
        st('Nikhil Arora', 4, '6 March 2009', 'Mr Sanjay Arora', '151 / 176', ['48, 24', '39, 23', '36, 22', '41, 25', '47, 26'], 'Nikhil is courteous and works well in the laboratory. Regular doubt sessions in mathematics and chemistry will build his confidence for March.', ['B', 'A', 'A'])
      ] } },
    { id: 'college-grade-card', name: 'College grade card', group: 'In a design style', note: 'Ten-point grades and a grade point average', spec: {
      look: 'minimal', accent: '#2F5BEA', style: 'modern', title: 'Hillview College of Science', tagline: 'Autonomous. Affiliated to Western Ghats University', reportTitle: 'Grade Card', session: '2026-27', term: 'Odd semester', className: 'B.Sc. Computer Science', section: 'Semester 3',
      assessments: [{ name: 'Internal', max: 40 }, { name: 'End semester', max: 60 }], subjects: subs(['CS301 Data Structures', 'CS302 Discrete Mathematics', 'CS303 Operating Systems', 'CS304 Database Systems', 'ST301 Statistics', 'EN301 Technical Writing']),
      scale: SCALE_TEN, passMark: 40, passEach: true, passText: 'Passed', supportText: 'Re-appear', showRank: false, showGpa: true, skillsOn: false, issued: '30 December 2026', principal: 'Dr Meera Kulkarni',
      signs: [{ role: 'Class adviser', name: 'Dr Farooq Shaikh' }, { role: 'Principal', name: '' }, { role: 'Controller of examinations', name: '' }],
      students: [
        st('Abhishek Patil', 'HC24CS001', '', '', '58 / 62', ['34, 49', '31, 44', '35, 51', '33, 47', '30, 41', '36, 52'], 'A consistent semester with particularly strong work in operating systems. Keep up the regular practice in discrete mathematics.'),
        st('Fiona D\'Souza', 'HC24CS014', '', '', '61 / 62', ['38, 56', '37, 54', '36, 52', '39, 57', '35, 50', '38, 55'], 'An outstanding semester. Fiona\'s database project was a model of careful design and clear documentation.'),
        st('Mohammed Irfan', 'HC24CS027', '', '', '54 / 62', ['28, 38', '22, 27', '27, 35', '29, 40', '25, 33', '33, 47'], 'Irfan writes well and contributes in tutorials. Attending the extra sessions in discrete mathematics is strongly advised.'),
        st('Sanjana Iyer', 'HC24CS032', '', '', '60 / 62', ['36, 53', '35, 50', '37, 54', '36, 51', '34, 49', '37, 54'], 'Sanjana is thorough and thoughtful. Her statistics work shows real depth; she could try a research elective next year.')
      ] } },
    { id: 'calm-international', name: 'Calm international report', group: 'In a design style', note: 'Grades and a learner profile with lots of white space', spec: {
      look: 'japanese', accent: '#C23B2A', style: 'classic', title: 'Maple Leaf International School', tagline: 'Whitefield, Bengaluru 560066', reportTitle: 'Semester Report', session: '2026-27', term: 'Semester 1', className: 'Grade 3', section: 'Cedar',
      mode: 'grades', subjects: subs(['Language and literature', 'Mathematics', 'Science', 'Individuals and societies', 'Visual arts', 'Music']), scale: SCALE_AF, showRank: false, showKey: true,
      skillsOn: true, skillsTitle: 'Learner profile', skillsStyle: 'ticks', skillCols: ['Consistently', 'Usually', 'Sometimes'],
      skills: areas(['Inquirer', 'Thinker', 'Communicator', 'Caring', 'Risk-taker']), issued: '18 December 2026',
      signs: [{ role: 'Homeroom teacher', name: 'Ms Naomi Fernandes' }, { role: 'Head of school', name: 'Mr David Lobo' }],
      students: [
        st('Ira Bhatt', 1, '', 'Mrs Rupal Bhatt', '84 / 88', ['A', 'B', 'A', 'A', 'B', 'A'], 'Ira asks deep questions and follows them up with reading at home. In mathematics she is learning to explain her thinking step by step, and it is paying off.', ['1', '1', '2', '1', '2']),
        st('Leo Mathews', 2, '', 'Mr Arun Mathews', '80 / 88', ['B', 'A', 'B', 'B', 'A', 'B'], 'Leo is a confident mathematician and a generous partner in group work. Reading for twenty minutes each evening will help his writing grow richer.', ['2', '1', '1', '1', '1']),
        st('Mira Shah', 3, '', 'Mrs Hetal Shah', '87 / 88', ['A', 'A', 'A', 'B', 'A', 'A'], 'Mira is thoughtful and kind, and her science journal is full of careful drawings. Next semester she might try leading a group presentation.', ['1', '1', '1', '1', '2']),
        st('Rehan Qureshi', 4, '', 'Dr Sana Qureshi', '82 / 88', ['B', 'B', 'A', 'A', 'B', 'A'], 'Rehan brings energy and humour to every lesson. Slowing down to check his work will help his clear ideas show on paper.', ['2', '2', '1', '1', '1'])
      ] } },
    { id: 'paper-nature', name: 'Nature school report', group: 'In a design style', note: 'Warm paper, marks and an outdoor learning list', spec: {
      look: 'paper', accent: '#A4532A', style: 'friendly', title: 'Banyan Roots School', tagline: 'Auroville Road, Puducherry. Learning by doing.', reportTitle: 'Term Report', session: '2026-27', term: 'Monsoon term', className: 'Class 5', section: '',
      assessments: [{ name: 'Term test', max: 50 }], subjects: subs(['English', 'Tamil', 'Mathematics', 'Science', 'Social Studies']),
      scale: SCALE_AF, passMark: 40, showRank: false, skillsOn: true, skillsTitle: 'Outdoor learning', skillsStyle: 'ticks', skillCols: ['Often', 'Sometimes', 'Not yet'],
      skills: areas(['Cares for the garden', 'Works well in a team', 'Notices and records nature', 'Solves problems calmly']), issued: '29 September 2026',
      signs: [{ role: 'Class teacher', name: 'Mrs Kalpana Raj' }, { role: 'Parent or guardian', name: '' }],
      students: [
        st('Anbu Selvan', 1, '', 'Mr Selvan Murugan', '68 / 72', ['41', '46', '38', '44', '40'], 'Anbu knows every tree on the campus by name. His Tamil writing is rich and lively; regular practice with fractions will help his maths.', ['1', '1', '1', '2']),
        st('Clara Joseph', 2, '', 'Mrs Rina Joseph', '71 / 72', ['47', '42', '45', '48', '46'], 'Clara is a careful observer and kept the best weather diary in class. She is a calm, kind leader in group work.', ['1', '1', '1', '1']),
        st('Harini Venkat', 3, '', 'Mr Venkat Raman', '65 / 72', ['39', '44', '42', '37', '41'], 'Harini works steadily and loves the vegetable patch. Reading a chapter of her library book each night will build her English.', ['1', '2', '2', '1']),
        st('Joel Prakash', 4, '', 'Mrs Anita Prakash', '62 / 72', ['35', '33', '43', '39', '36'], 'Joel is full of ideas and builds wonderful models. Finishing written work on time is his goal for next term.', ['2', '1', '3', '1'])
      ] } }
  ];

  /* ---------- controls ---------- */
  function controls(s) {
    var marks = s.mode === 'marks';
    function isMarks(x) { return x.mode === 'marks'; }
    return [
      { id: 'title', type: 'text', label: 'School name', group: 'Content', max: 120, placeholder: 'Greenfield Public School' },
      { id: 'tagline', type: 'text', label: 'Address or motto', group: 'Content', max: 200 },
      { id: 'board', type: 'text', label: 'Board or affiliation', group: 'Content', max: 120, placeholder: 'Affiliated to CBSE, No. 1130245', help: 'A small line under the address. Leave it empty to hide it.' },
      { id: 'logo', type: 'image', label: 'School logo', group: 'Content', samples: ['garden-01', 'books-01', 'nature-02'], tabs: ['upload', 'samples', 'illus', 'icons', 'stock', 'stickers'] },
      { id: 'reportTitle', type: 'text', label: 'Report title', group: 'Content', max: 80, placeholder: 'Progress Report' },
      { id: 'session', type: 'text', label: 'Session', group: 'Content', max: 40, placeholder: '2026-27' },
      { id: 'term', type: 'text', label: 'Term or exam', group: 'Content', max: 60, placeholder: 'Term 1' },
      { id: 'className', type: 'text', label: 'Class', group: 'Content', max: 40, placeholder: 'Class 5' },
      { id: 'section', type: 'text', label: 'Section', group: 'Content', max: 20, placeholder: 'B' },
      { id: 'mode', type: 'select', label: 'What you enter', group: 'Content', options: [['marks', 'Marks', { sample: '78', note: 'Added up for you' }], ['grades', 'Grades only', { sample: 'A', note: 'Printed as you type them' }]], help: 'Marks are added up for you. Grades only prints the letters you type.' },
      { id: 'assessments', type: 'rows', label: 'Tests and exams', group: 'Content', max: 4, addLabel: 'Add a test or exam', blank: { name: '', max: 100 }, when: isMarks,
        help: 'One to four columns of marks, in the order you will type them.',
        itemLabel: function (it, i) { return (it.name || 'Test ' + (i + 1)) + ' (' + it.max + ')'; },
        fields: [{ id: 'name', type: 'text', label: 'Name', max: 40, placeholder: 'Half-Yearly Exam' }, { id: 'max', type: 'number', label: 'Full marks', min: 1, max: 1000, step: 5 }] },
      { id: 'subjects', type: 'rows', label: 'Subjects', group: 'Content', max: 14, addLabel: 'Add a subject', blank: { name: '', max: 0 },
        itemLabel: function (it, i) { return it.name || 'Subject ' + (i + 1); },
        fields: [{ id: 'name', type: 'text', label: 'Subject', max: 60 }, { id: 'max', type: 'number', label: 'Own full marks', min: 0, max: 1000, step: 5, help: 'Only if this subject is out of a different total. 0 means the same as the others.', when: function (it, x) { return !x || x.mode === 'marks'; } }] },
      { id: 'paste', type: 'custom', label: 'Paste from a spreadsheet', group: 'Content', mount: mountPaste },
      { id: 'students', type: 'rows', label: 'Students', group: 'Content', max: 80, addLabel: 'Add a student', blank: { name: '', roll: '', dob: '', parent: '', attendance: '', remark: '', marks: [], skills: [] },
        itemLabel: function (it, i) { return (it.roll ? it.roll + '. ' : '') + (it.name || 'Student ' + (i + 1)); },
        fields: [
          { id: 'name', type: 'text', label: 'Name', max: 80 },
          { id: 'roll', type: 'text', label: 'Roll number', max: 12 },
          { id: 'marks', type: 'lines', label: marks ? 'Marks' : 'Grades', rows: 6, max: 14, help: marks ? 'One line for each subject, in order. Put a comma between tests, like 18, 72. Type AB if absent.' : 'One line for each subject, in order: one grade on each line.', placeholder: marks ? '18, 72' : 'A' },
          { id: 'skills', type: 'lines', label: 'Skills', rows: 4, max: 24, help: s.skillsStyle === 'ticks' ? 'One line for each skill, in order: 1 for the first column, 2 for the second, and so on.' : 'One line for each skill, in order: one grade on each line.', when: function (it, x) { return !x || x.skillsOn; } },
          { id: 'attendance', type: 'text', label: 'Attendance', max: 30, placeholder: '182 / 190' },
          { id: 'remark', type: 'text', label: 'Remark', rows: 3, max: 900 },
          { id: 'dob', type: 'text', label: 'Date of birth', max: 30 },
          { id: 'parent', type: 'text', label: 'Parent or guardian', max: 80 }
        ] },
      { id: 'workingDays', type: 'number', label: 'Working days in the term', group: 'Content', min: 0, max: 400, step: 1, when: function (x) { return x.showAttendance; }, help: 'Type it once and each child needs only the days present. 0 means you type both, like 182 / 190.' },
      { id: 'attendEd', type: 'custom', label: 'Attendance for each student', group: 'Content', when: function (x) { return x.showAttendance; }, mount: function (h, a) { return mountClassList('attendance', h, a); } },
      { id: 'remarkEd', type: 'custom', label: 'Remark for each student', group: 'Content', when: function (x) { return x.showRemark; }, mount: function (h, a) { return mountClassList('remark', h, a); } },
      { id: 'suggest', type: 'action', label: 'Suggest remarks for empty ones', group: 'Content', help: 'Writes a kind sentence from each result. Your own remarks stay as they are.', run: suggest },
      { id: 'sortRoll', type: 'action', label: 'Sort students by roll number', group: 'Content', run: function (spec) {
        return { students: spec.students.slice().sort(function (a, b) { var x = parseFloat(a.roll), y = parseFloat(b.roll); if (isFinite(x) && isFinite(y) && x !== y) return x - y; return String(a.roll).localeCompare(String(b.roll)) || String(a.name).localeCompare(String(b.name)); }) };
      } },

      { id: 'summary', type: 'select', label: 'Class summary sheet', group: 'Layout', options: [['off', 'Off', { preview: PIC_SUMMARY.off }], ['first', 'First page', { preview: PIC_SUMMARY.first }], ['only', 'On its own', { preview: PIC_SUMMARY.only }]], help: 'A list of the whole class for the teacher.' },
      { id: 'scale', type: 'rows', label: 'Grading scale', group: 'Layout', max: 12, addLabel: 'Add a grade', blank: { min: 0, grade: '', label: '', points: 0 },
        itemLabel: function (it) { return (it.grade || 'Grade') + (marks ? ': ' + it.min + '% and above' : '') + (it.label ? ' (' + it.label + ')' : ''); },
        fields: [{ id: 'grade', type: 'text', label: 'Grade', max: 6 }, { id: 'min', type: 'number', label: 'From this percentage', min: 0, max: 100, step: 1 }, { id: 'label', type: 'text', label: 'Meaning', max: 40 }, { id: 'points', type: 'number', label: 'Grade points', min: 0, max: 10, step: 0.1 }] },
      { id: 'passMark', type: 'number', label: 'Pass mark (per cent)', group: 'Layout', min: 0, max: 100, step: 1, when: isMarks },
      { id: 'passEach', type: 'toggle', label: 'Must pass every subject', group: 'Layout', when: isMarks },
      { id: 'passText', type: 'text', label: 'Words for a pass', group: 'Layout', max: 40, when: isMarks },
      { id: 'supportText', type: 'text', label: 'Words when below the pass mark', group: 'Layout', max: 40, when: isMarks },
      { id: 'showRank', type: 'toggle', label: 'Show rank in class', group: 'Layout', when: isMarks },
      { id: 'showGpa', type: 'toggle', label: 'Show grade points', group: 'Layout', when: isMarks, help: 'Adds a points column and the average of the points.' },
      { id: 'skillsOn', type: 'toggle', label: 'Skills or co-scholastic area', group: 'Layout' },
      { id: 'skillsTitle', type: 'text', label: 'Heading for skills', group: 'Layout', max: 60, when: function (x) { return x.skillsOn; } },
      { id: 'skillsStyle', type: 'select', label: 'Skills are marked with', group: 'Layout', options: [['grades', 'A grade', { preview: PIC_SKILLS.grades }], ['ticks', 'A tick', { preview: PIC_SKILLS.ticks }]], when: function (x) { return x.skillsOn; } },
      { id: 'skillCols', type: 'lines', label: 'Tick columns', group: 'Layout', max: 5, rows: 3, help: 'One per line, best first.', when: function (x) { return x.skillsOn && x.skillsStyle === 'ticks'; } },
      { id: 'skills', type: 'rows', label: 'Skills', group: 'Layout', max: 24, addLabel: 'Add a skill', blank: { area: '' }, when: function (x) { return x.skillsOn; },
        help: 'End a name with a colon to make it a heading. Headings do not take a line in a student\'s skills.',
        itemLabel: function (it, i) { return it.area || 'Skill ' + (i + 1); }, fields: [{ id: 'area', type: 'text', label: 'Skill or area', max: 80 }] },
      { id: 'showAttendance', type: 'toggle', label: 'Attendance', group: 'Layout' },
      { id: 'showRemark', type: 'toggle', label: 'Class teacher\'s remark', group: 'Layout' },
      { id: 'showKey', type: 'toggle', label: 'Grading key', group: 'Layout' },
      { id: 'promotion', type: 'text', label: 'Promotion line', group: 'Layout', max: 80, placeholder: 'Promoted to Class 6', help: 'Printed for students who pass. Leave empty to hide.' },
      { id: 'issued', type: 'text', label: 'Date of issue', group: 'Layout', max: 40, placeholder: '28 March 2027' },
      { id: 'showSign', type: 'toggle', label: 'Signature lines', group: 'Layout' },
      { id: 'signs', type: 'rows', label: 'Who signs', group: 'Layout', max: 4, addLabel: 'Add a signature line', blank: { role: '', name: '' }, when: function (x) { return x.showSign; },
        itemLabel: function (it, i) { return it.role || 'Signature ' + (i + 1); }, fields: [{ id: 'role', type: 'text', label: 'Role', max: 40 }, { id: 'name', type: 'text', label: 'Typed name', max: 60 }] },
      { id: 'principal', type: 'text', label: 'Principal\'s name', group: 'Layout', max: 60, placeholder: 'Dr Meenakshi Bedi', when: function (x) { return x.showSign; }, help: 'Printed under the Principal line when that line has no typed name.' },

      { id: 'style', type: 'select', label: 'Page layout', group: 'Look', options: [
        ['classic', 'Classic border', { preview: PIC_LAYOUT.classic, note: 'A framed certificate with a centred heading' }], ['modern', 'Modern band', { preview: PIC_LAYOUT.modern, note: 'A colour band across the top' }],
        ['friendly', 'Friendly panels', { preview: PIC_LAYOUT.friendly, note: 'Rounded boxes for the younger classes' }], ['slips', 'Two slips a page', { preview: PIC_LAYOUT.slips, note: 'Short results to cut apart' }]] },
      { id: 'decor', type: 'select', label: 'Decoration', group: 'Look', when: function (x) { return !!x.look; }, options: [['full', 'Full'], ['quiet', 'Light'], ['none', 'None']], help: 'Light saves ink: white paper and fewer motifs.' },
      { id: 'accent', type: 'color', label: 'Colour', group: 'Look', options: ['#1F3F7A', '#0F766E', '#1E6B45', '#8C2F1B', '#B4233C', '#7C4DBC', '#E0662B', '#33415C', '#16131C'] },
      { id: 'font', type: 'font', label: 'Font', group: 'Look', options: FONTS, when: function (x) { return !x.look || x.lang !== 'en'; }, help: s.look ? 'For the Hindi letters. The design style chooses the rest.' : '' },
      { id: 'density', type: 'select', label: 'Table spacing', group: 'Look', options: [['compact', 'Compact', { preview: PIC_DENSITY.compact }], ['normal', 'Normal', { preview: PIC_DENSITY.normal }], ['roomy', 'Roomy', { preview: PIC_DENSITY.roomy }]], help: 'Tables tighten by themselves when a page is full.' },
      { id: 'ink', type: 'toggle', label: 'Save ink', group: 'Look', help: 'No filled colour, only lines.' },
      { id: 'lang', type: 'select', label: 'Words on the page', group: 'Look', options: [['en', 'English', { sample: 'Aa' }], ['hi', 'हिन्दी', { sample: 'अ', font: 'Noto Sans Devanagari' }]], help: 'Headings such as Subject, Total and Grade.' },
      { id: 'paper', type: 'select', label: 'Paper', group: 'Paper', options: [['a4', 'A4'], ['letter', 'US Letter'], ['a5', 'A5'], ['legal', 'US Legal']] },
      { id: 'orientation', type: 'select', label: 'Direction', group: 'Paper', options: [['portrait', 'Upright', { icon: 'portrait' }], ['landscape', 'Sideways', { icon: 'landscape' }]] }
    ];
  }

  function clean(s) {
    if (FONTS.indexOf(s.font) < 0) s.font = DEFAULTS.font;
    s.assessments = s.assessments.slice(0, 4);
    s.assessments.forEach(function (a) { a.max = M.clamp(M.num(a.max, 100), 0, 1000); });
    if (!s.assessments.length) s.assessments = [{ name: '', max: 100 }];
    s.subjects = s.subjects.slice(0, 14);
    s.subjects.forEach(function (a) { a.max = M.clamp(M.num(a.max, 0), 0, 1000); });
    s.students = s.students.slice(0, 80);
    s.students.forEach(function (x) { x.marks = x.marks.slice(0, 14); x.skills = x.skills.slice(0, 24); });
    s.skills = s.skills.slice(0, 24);
    s.skillCols = s.skillCols.slice(0, 5);
    s.scale = s.scale.slice(0, 12);
    s.scale.forEach(function (g) { g.min = M.clamp(M.num(g.min, 0), 0, 100); g.points = M.clamp(M.num(g.points, 0), 0, 10); });
    s.signs = s.signs.slice(0, 4);
    return s;
  }

  /* ---------- drawing ---------- */
  function render(spec, env) {
    var e = env.el, L = WORDS[spec.lang] || WORDS.en, C = compute(spec), P = env.paper;
    var slips = spec.style === 'slips', land = P.landscape, marks = C.marks;
    var small = Math.min(P.w, P.h) < 180;
    var pad = spec.style === 'classic' ? (small ? 12 : 15) : (small || slips ? 9 : 12);
    /* A design style (env.look) brings its faces, paper and decoration; the layout (spec.style) then only decides the
       heading (centred for Classic), rounded boxes (Friendly) or two slips a page. */
    var look = env.look || null, edit = env.edit || function (n) { return n; };
    var decor = look ? (spec.ink && spec.decor === 'full' ? 'quiet' : spec.decor) : null;
    var paperC = look && decor === 'full' ? (M.hex(look.palette.paper) || '#FFFFFF') : '#FFFFFF';
    var A = M.hex(spec.accent) || '#1F3F7A', aInk = A;
    for (var d = 0; d < 8 && M.contrast(aInk, paperC) < 4.8; d++) aInk = M.darken(aInk, 0.15);
    var colours = { '--rc-a': spec.ink ? aInk : A, '--rc-ai': aInk, '--rc-on': spec.ink ? aInk : M.readable(A), '--rc-soft': spec.ink ? paperC : M.mix(A, paperC, 0.91), '--rc-soft2': spec.ink ? paperC : M.mix(A, paperC, 0.8), '--rc-rule': look ? (M.hex(look.palette.line) || M.mix(aInk, paperC, 0.55)) : M.mix(aInk, '#FFFFFF', 0.55) };
    var cap = spec.density === 'roomy' ? 1 : spec.density === 'compact' ? 0.4 : 0.72;
    var xCap = spec.density === 'roomy' ? 2.4 : spec.density === 'compact' ? 0.7 : 1.5;
    var classLine = [spec.className, spec.section].filter(Boolean).join(' ');
    var sessLine = [spec.session, spec.term].filter(Boolean).join(', ');
    var logo = spec.logo ? env.image(spec.logo) : null;
    var plain = spec.lang !== 'en' || /[^ -ɏ‐-›]/.test(spec.title + spec.reportTitle + spec.skillsTitle + spec.signs.map(function (x) { return x.role; }).join(''));
    var skillRows = spec.skillsOn ? spec.skills.filter(function (x) { return x.area; }) : [];
    var tickCols = spec.skillCols.filter(Boolean);
    var anyDob = spec.students.some(function (x) { return x.dob; }), anyParent = spec.students.some(function (x) { return x.parent; });

    var skin = look ? 'rc-lk rc-lk-' + (spec.style === 'classic' ? 'c' : 'l') + (spec.style === 'friendly' ? ' rc-lk-r' : '') + (slips ? ' rc-s-slips' : '') : 'rc-s-' + spec.style;
    function newPage(cls) {
      var o = { pad: pad, cls: skin + (spec.ink ? ' rc-ink' : '') + (small ? ' rc-small' : '') + (land ? ' rc-land' : '') + (plain ? ' rc-plain' : '') + (cls ? ' ' + cls : '') };
      if (look) o.decor = decor;
      var pg = env.page(o);
      Object.keys(colours).forEach(function (k) { pg.style.setProperty(k, colours[k]); });
      pg.style.setProperty('--rc-font', '"' + spec.font + '"');
      /* Other scripts in a style: the style's Latin face first, then the chosen font for the letters it lacks. */
      if (look && plain) pg.style.fontFamily = '"' + look.fonts.body[0] + '", "' + spec.font + '", var(--mp-font)';
      pg.style.setProperty('--rc-p', String(slips ? 0.74 : small ? 0.76 : 1));
      pg.style.setProperty('--rc-b', (slips || small ? 9.6 : 10.6) + 'pt');
      level(pg, cap, 0, 0);
      if (spec.style === 'classic' && !look) pg.appendChild(e('div', 'rc-frame'));
      return pg;
    }
    function level(pg, t, x, g) {
      pg.style.setProperty('--rc-k', (0.84 + 0.16 * Math.min(1, t / 0.7)).toFixed(3));
      pg.style.setProperty('--rc-v', (0.42 + 1.1 * t).toFixed(3));
      pg.style.setProperty('--rc-g', (1.5 + 2.6 * t + g).toFixed(2) + 'mm');
      pg.style.setProperty('--rc-x', x.toFixed(2) + 'mm');
    }
    function col(parent) { var c = e('div', 'mp-body rc-col'); parent.appendChild(c); return c; }
    function tick() { return env.svg('svg', { viewBox: '0 0 12 12', width: '3.4mm', height: '3.4mm', 'aria-hidden': 'true' }, [env.svg('path', { d: 'M2 6.4 L4.9 9.2 L10 2.8', fill: 'none', stroke: aInk, 'stroke-width': 1.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })]); }
    function table(cls, widths) {
      var w = e('div', 'rc-tw ' + cls), t = e('table', 'rc-t'), cg = e('colgroup');
      widths.forEach(function (x) { var c = e('col'); c.style.width = x + '%'; cg.appendChild(c); });
      t.appendChild(cg); w.appendChild(t);
      return { wrap: w, t: t, row: function (cells, rc) { var tr = e('tr', rc || ''); cells.forEach(function (c) { if (c) tr.appendChild(c); }); t.appendChild(tr); return tr; } };
    }
    function th(text, sub, cls) { var c = e('th', cls || '', text); if (sub) c.appendChild(e('span', 'rc-sub', sub)); return c; }
    function td(text, cls) { return e('td', cls || '', text); }

    function head() {
      var h = e('div', 'rc-head');
      if (logo) { var im = e('img', 'rc-logo'); im.alt = ''; im.src = logo; h.appendChild(im); }
      var sch = e('div', 'rc-school'), long = Array.from(spec.title).length > 34;
      sch.appendChild(edit(e('div', look ? 'rc-lname mp-h1' + (spec.style === 'classic' && !land ? ' mp-center' : '') + (long ? ' rc-long' : '') : 'rc-name' + (long ? ' rc-long' : ''), spec.title), 'title', { max: 120 }));
      if (spec.tagline) sch.appendChild(edit(e('div', 'rc-tag', spec.tagline), 'tagline', { max: 200 }));
      if (spec.board) sch.appendChild(edit(e('div', 'rc-tag rc-board', spec.board), 'board', { max: 120 }));
      h.appendChild(sch);
      var meta = e('div', 'rc-meta');
      if (spec.reportTitle) meta.appendChild(edit(e('div', look ? 'rc-ltitle mp-tag' : 'rc-rtitle', spec.reportTitle), 'reportTitle', { max: 80 }));
      if (sessLine) meta.appendChild(e('div', 'rc-sess', sessLine));
      if (meta.firstChild) h.appendChild(meta);
      return h;
    }
    function attendanceText(v) {
      v = String(v || '').trim();
      var wd = M.num(spec.workingDays, 0);
      if (wd > 0 && /^\d+(?:\.\d+)?$/.test(v)) v = v + ' / ' + fmt(wd);
      var m = /^(\d+(?:\.\d+)?)\s*(?:\/|of|out of)\s*(\d+(?:\.\d+)?)\s*$/i.exec(v);
      if (m && parseFloat(m[2]) > 0) return m[1] + ' / ' + m[2] + '  (' + pct1(Math.min(100, parseFloat(m[1]) / parseFloat(m[2]) * 100)) + '%)';
      return v;
    }
    function info(st, si) {
      var b = e('div', 'rc-info'), base = 'students.' + si + '.';
      function item(label, value, cls, path, max) { var i = e('div', 'rc-f' + (cls ? ' ' + cls : '')); i.appendChild(e('span', 'rc-fl', label)); var v = e('span', 'rc-fv', value || ' '); if (path) edit(v, path, { max: max || 80 }); i.appendChild(v); b.appendChild(i); }
      item(L.name, st.name, 'rc-f-name', base + 'name', 80);
      item(L.roll, st.roll, '', base + 'roll', 12);
      item(L.cls, classLine);
      if (anyDob && !slips) item(L.dob, st.dob, '', base + 'dob', 30);
      if (anyParent && !slips) item(L.parent, st.parent, '', base + 'parent', 80);
      if (spec.showAttendance) item(L.attendance, attendanceText(st.attendance), '', base + 'attendance', 30);
      return b;
    }
    function gradeCell(g) { var c = td('', 'rc-g'); c.appendChild(e('span', 'rc-chip', g || '–')); return c; }
    function cellText(c) { return c.k === 'num' ? fmt(c.v) : c.k === 'ab' ? L.ab : c.k === 'text' ? c.t : '–'; }
    function marksBlock(r) {
      if (!spec.subjects.length) return null;
      var nA = C.ass.length, showTot = marks && nA > 1, gp = marks && spec.showGpa;
      var units = [], i;
      if (marks) for (i = 0; i < nA; i++) units.push(nA === 1 ? 1.25 : 1);
      if (showTot) units.push(1.4);
      units.push(1); if (gp) units.push(1);
      var usum = units.reduce(function (a, b) { return a + b; }, 0), w = M.clamp(66 / usum, 8.5, marks ? 16 : 26);
      var widths = [100 - usum * w]; units.forEach(function (u) { widths.push(u * w); });
      var T = table('rc-marks rc-grow', widths), hd = [th(L.subject, null, 'rc-l')];
      if (marks) C.ass.forEach(function (a, ai) {
        var c = e('th', ''); c.appendChild(a.name ? edit(e('span', 'rc-an', a.name), 'assessments.' + ai + '.name', { max: 40 }) : e('span', 'rc-an', L.marks));
        if (a.max > 0) c.appendChild(e('span', 'rc-sub', '(' + fmt(a.max) + ')'));
        hd.push(c);
      });
      if (showTot) hd.push(th(L.total, C.fullSum > 0 ? '(' + fmt(C.fullSum) + ')' : null));
      hd.push(th(L.grade));
      if (gp) hd.push(th(L.points));
      T.row(hd, 'rc-hr');
      var colTot = C.ass.map(function () { return { v: 0, n: 0 }; });
      var mpath = 'students.' + r.i + '.marks.';
      spec.subjects.forEach(function (sub, si) {
        var s = r.subs[si], cells = [edit(td(sub.name || ' ', 'rc-l rc-subj'), 'subjects.' + si + '.name', { max: 60 })];
        var has = r.st.marks[si] != null;
        if (!marks) { var gc = gradeCell(s.grade); if (has) edit(gc.firstChild, mpath + si, { max: 16 }); cells.push(gc); T.row(cells); return; }
        s.cells.forEach(function (c, ci) {
          var txt = cellText(c);
          if (!showTot && s.own && s.tot != null) txt += ' / ' + fmt(s.max);
          var cell = td(txt, c.k === 'ab' ? 'rc-ab' : '');
          if (has) edit(cell, mpath + si, { max: 60 });
          cells.push(cell);
          if (c.k === 'num' || c.k === 'ab') { colTot[ci].v += c.v; colTot[ci].n++; }
        });
        if (showTot) cells.push(td(s.tot == null ? '–' : fmt(s.tot) + (s.own ? ' / ' + fmt(s.max) : ''), 'rc-tot'));
        cells.push(gradeCell(s.grade ? s.grade.grade : ''));
        if (gp) cells.push(td(s.grade ? M.num(s.grade.points, 0).toFixed(1) : '–'));
        T.row(cells);
      });
      if (marks && r.has) {
        var f = [td(L.grand, 'rc-l')];
        if (showTot) { colTot.forEach(function (c) { f.push(td(c.n ? fmt(c.v) : '–')); }); f.push(td(fmt(r.tot) + ' / ' + fmt(r.max), 'rc-tot')); }
        else f.push(td(fmt(r.tot) + ' / ' + fmt(r.max), 'rc-tot'));
        f.push(gradeCell(r.grade ? r.grade.grade : ''));
        if (gp) f.push(td(r.gpa == null ? '–' : r.gpa.toFixed(2)));
        T.row(f, 'rc-fr');
      }
      return T.wrap;
    }
    function sumBlock(r) {
      if (!marks || !r.has) return null;
      var b = e('div', 'rc-sum');
      function tile(label, value, extra, cls) { var t = e('div', (look && !slips ? 'rc-ltile mp-card' : 'rc-tile') + (cls ? ' ' + cls : '')); t.appendChild(e('div', 'rc-tl', label)); var v = e('div', 'rc-tv', value); t.appendChild(v); if (extra) t.appendChild(e('div', 'rc-tx', extra)); b.appendChild(t); }
      tile(L.percentage, r.pct == null ? '–' : pct1(r.pct) + '%');
      tile(spec.showGpa && !slips ? L.grade : L.overall, r.grade ? r.grade.grade : '–', r.grade && !slips ? r.grade.label : '');
      if (spec.showGpa) tile(L.gpa, r.gpa == null ? '–' : r.gpa.toFixed(2));
      if (spec.showRank && r.rank != null) tile(L.rank, String(r.rank), slips ? '' : L.of + ' ' + C.ranked);
      if (r.pass != null) tile(L.result, r.pass ? (spec.passText || '–') : (spec.supportText || '–'), '', 'rc-res' + (r.pass ? '' : ' rc-low'));
      return b;
    }
    function skillsBlock(r) {
      if (!skillRows.length) return null;
      var ticks = spec.skillsStyle === 'ticks' && tickCols.length > 0, n = ticks ? tickCols.length : 1, w = ticks ? M.clamp(50 / n, 10, 17) : 20;
      var widths = [100 - n * w]; for (var i = 0; i < n; i++) widths.push(w);
      var sec = e('div', 'rc-sec');
      var T = table('rc-skills rc-grow', widths), hd = [spec.skillsTitle ? edit(th(spec.skillsTitle, null, 'rc-l'), 'skillsTitle', { max: 60 }) : th(L.area, null, 'rc-l')];
      if (ticks) tickCols.forEach(function (c) { hd.push(th(c)); }); else hd.push(th(L.grade));
      T.row(hd, 'rc-hr');
      var li = 0;
      skillRows.forEach(function (sk) {
        var name = sk.area.trim(), ski = spec.skills.indexOf(sk);
        if (/[:：]$/.test(name) && name.length > 1) { var c = td(name.replace(/[:：]$/, ''), 'rc-l rc-grp'); c.colSpan = n + 1; T.row([c], 'rc-gr'); return; }
        var v = String(r.st.skills[li++] == null ? '' : r.st.skills[li - 1]).trim(), cells = [name === sk.area ? edit(td(name, 'rc-l'), 'skills.' + ski + '.area', { max: 80 }) : td(name, 'rc-l')];
        if (!ticks) { cells.push(gradeCell(v.slice(0, 16))); T.row(cells); return; }
        var at = -1, num = parseInt(v, 10);
        if (isFinite(num) && num >= 1 && num <= n) at = num - 1;
        else if (v) tickCols.forEach(function (c, ci) { if (at < 0 && c.toLowerCase().indexOf(v.toLowerCase()) === 0) at = ci; });
        for (var k = 0; k < n; k++) { var x = td('', 'rc-tk'); if (k === at) x.appendChild(tick()); cells.push(x); }
        T.row(cells);
      });
      sec.appendChild(T.wrap);
      return sec;
    }
    function remarkBlock(r) {
      if (!spec.showRemark) return null;
      var card = look && !slips, b = e('div', card ? 'rc-lremark mp-card' : 'rc-remark');
      b.appendChild(e('div', look ? 'rc-lh mp-h2' : 'rc-h', L.remark));
      var text = String(r.st.remark || '').trim();
      b.appendChild(edit(e('div', 'rc-rtext' + (text ? '' : ' rc-blank') + (text.length > 420 ? ' rc-longtext' : ''), text || ' '), 'students.' + r.i + '.remark', { lines: true, max: 900 }));
      return b;
    }
    function keyBlock() {
      if (!spec.showKey || !C.scale.length || slips) return null;
      var b = e('div', 'rc-key');
      b.appendChild(e('div', look ? 'rc-lh mp-h2' : 'rc-h', L.key));
      var list = e('div', 'rc-keys');
      C.scale.forEach(function (g, i) {
        var it = e('span', 'rc-k');
        it.appendChild(e('b', '', g.grade));
        var hi = i === 0 ? 100 : C.scale[i - 1].min - 1, range = marks ? (g.min >= hi ? fmt(g.min) : fmt(g.min) + '–' + fmt(hi)) + '%' : '';
        it.appendChild(e('span', '', [range, g.label].filter(Boolean).join('  ')));
        list.appendChild(it);
      });
      b.appendChild(list);
      return b;
    }
    function noteBlock(r) {
      var promo = spec.promotion && r.pass !== false && r.has ? spec.promotion : '';
      if (!promo && !spec.issued) return null;
      var b = e('div', 'rc-note');
      b.appendChild(promo ? edit(e('div', 'rc-promo', promo), 'promotion', { max: 80 }) : e('div', 'rc-promo', ''));
      if (spec.issued) { var dt = e('div', 'rc-date'); dt.appendChild(e('span', 'rc-fl', L.date)); dt.appendChild(edit(e('span', '', spec.issued), 'issued', { max: 40 })); b.appendChild(dt); }
      return b;
    }
    function signBlock() {
      var list = [];
      if (spec.showSign) spec.signs.forEach(function (x, k) { if (x.role || x.name) list.push({ sg: x, k: k }); });
      if (!list.length) return null;
      var b = e('div', 'rc-signs');
      list.forEach(function (o) {
        var sg = o.sg, i = e('div', 'rc-sign'), head = !sg.name && spec.principal && PRINCIPAL.test(sg.role);
        i.appendChild(head ? edit(e('div', 'rc-sname', spec.principal), 'principal', { max: 60 }) : edit(e('div', 'rc-sname', sg.name || ' '), 'signs.' + o.k + '.name', { max: 60 }));
        i.appendChild(edit(e('div', 'rc-srole', sg.role), 'signs.' + o.k + '.role', { max: 40 }));
        b.appendChild(i);
      });
      return b;
    }

    /* A unit is one student's card: a page (or half of one) and the columns its blocks sit in. */
    var pages = [], units = [];
    function contPage(r) {
      var pg = newPage('rc-contpage');
      pg.appendChild(e('div', 'rc-cont', [r.st.name, classLine].filter(Boolean).join('  ·  ') + '  (' + L.continued + ')'));
      var wrap = e('div', 'rc-cols'); pg.appendChild(wrap);
      return { page: pg, body: col(wrap) };
    }
    function addUnit(r, host, pg) {
      var left = [info(r.st, r.i), marksBlock(r), sumBlock(r)], right = [skillsBlock(r), remarkBlock(r), keyBlock(), noteBlock(r)], sign = signBlock();
      var two = land && !slips, u = { r: r, page: pg, cols: [], flowed: false };
      if (two) {
        pg.insertBefore(head(), host);
        if (!left[1]) { left.push(right[0]); right[0] = null; }
        var c1 = col(host), c2 = col(host);
        left.forEach(function (b) { if (b) c1.appendChild(b); });
        right.forEach(function (b) { if (b) c2.appendChild(b); });
        if (sign) c2.appendChild(sign);
        u.cols = [c1, c2];
      } else {
        var c = col(host);
        [head()].concat(left, right, [sign]).forEach(function (b) { if (b) c.appendChild(b); });
        u.cols = [c];
      }
      u.sign = sign;
      units.push(u);
    }

    var wantCards = spec.summary !== 'only', list = C.list;
    if (env.thumb) list = list.slice(0, spec.summary === 'off' ? (slips ? 2 : 1) : 0);
    if (wantCards) {
      var open = null;
      list.forEach(function (r, i) {
        var pg, host;
        if (slips) {
          if (!open || open.n >= 2) {
            pg = newPage(); env.mount(pg);
            var slots = e('div', 'rc-cols rc-slots'); pg.appendChild(slots);
            open = { page: pg, slots: slots, n: 0 }; pg._conts = []; pages.push(pg);
          }
          if (open.n === 1) open.slots.appendChild(e('div', 'rc-cut'));
          host = e('div', 'rc-slot'); open.slots.appendChild(host); open.n++;
          addUnit(r, host, open.page);
        } else {
          pg = newPage(); env.mount(pg);
          host = e('div', 'rc-cols'); pg.appendChild(host); pg._conts = []; pages.push(pg);
          addUnit(r, host, pg);
        }
        if (slips && i === list.length - 1 && open.n === 1) { open.slots.appendChild(e('div', 'rc-cut rc-hide')); open.slots.appendChild(e('div', 'rc-slot rc-hide')); }
      });

      /* One spacing for the whole class: the roomiest that fits everyone who can fit on a page at all. */
      var overU = function (u) { return u.cols.some(function (c) { return M.over(c); }); };
      var setAll = function (t, x, g) { pages.forEach(function (pg) { level(pg, t, x, g); }); };
      var t = cap, x = 0, g = 0;
      if (units.some(overU)) {
        setAll(0, 0, 0);
        units.forEach(function (u) { u.flowed = overU(u); });
        for (t = cap; t > 0.001; t = Math.max(0, t - 0.12)) { setAll(t, 0, 0); if (!units.some(function (u) { return !u.flowed && overU(u); })) break; }
        if (t <= 0.001) { t = 0; setAll(0, 0, 0); }
      }
      var fit = units.filter(function (u) { return !u.flowed; });
      if (fit.length) {
        var free = function (c) { var last = c.lastElementChild; return last ? (c.clientHeight - (last.getBoundingClientRect().bottom - c.getBoundingClientRect().top)) * MM : 0; };
        x = xCap;
        fit.forEach(function (u) { u.cols.forEach(function (c) { var rows = c.querySelectorAll('.rc-grow tr').length; if (rows) x = Math.min(x, 0.55 * free(c) / (2 * rows)); }); });
        x = Math.max(0, Math.floor(x * 20) / 20);
        setAll(t, x, 0);
        g = slips ? 2.5 : 7;
        fit.forEach(function (u) { u.cols.forEach(function (c) { var n = c.children.length - 1; if (n > 0) g = Math.min(g, 0.8 * free(c) / n); }); });
        g = Math.max(0, Math.floor(g * 20) / 20);
        setAll(t, x, g);
        for (var tries = 0; tries < 4 && fit.some(overU); tries++) { x = tries > 1 ? 0 : x / 2; g = tries > 1 ? 0 : g / 2; setAll(t, x, g); }
      }
      units.forEach(function (u) {
        if (u.sign) u.sign.classList.add('rc-pin');
        if (!u.flowed || env.thumb) return;
        var blocks = [];
        u.cols.forEach(function (c) { while (c.firstChild) blocks.push(c.removeChild(c.firstChild)); });
        var handed = 0;
        env.flow({ blocks: blocks, max: 6, make: function () {
          if (handed < u.cols.length) return { page: u.page, body: u.cols[handed++] };
          var cp = contPage(u.r); level(cp.page, t, x, g); u.page._conts.push(cp.page); handed++;
          return cp;
        } });
      });
    }

    var out = [];
    if (spec.summary !== 'off' && !(env.thumb && out.length)) out = summaryPages();
    pages.forEach(function (pg) { out.push(pg); (pg._conts || []).forEach(function (c) { out.push(c); }); delete pg._conts; });
    if (!out.length) { var blank = newPage(); var bc = e('div', 'rc-cols'); blank.appendChild(bc); col(bc).appendChild(head()); out.push(blank); }
    return out;

    /* ---------- the class summary sheet ---------- */
    function abbreviate(name, max) {
      var chars = Array.from(String(name));
      if (chars.length <= max) return name;
      var words = String(name).trim().split(/[\s\-]+/).filter(function (w) { return /^[^\d(]/.test(w) && !/^(and|of|the|और|एवं)$/i.test(w); });
      if (words.length > 1 && words.length <= Math.max(2, max)) return words.map(function (w) { return Array.from(w)[0].toUpperCase(); }).join('');
      var cut = chars.slice(0, Math.max(2, Math.min(4, max))).join('');
      return cut.replace(/[्‍]+$/, '');
    }
    function summaryPages() {
      var sp = 11, avail = P.w - 2 * sp, n = spec.subjects.length;
      var fixed = 12 + (marks ? 17 + 15 + 13 + (spec.showRank ? 11 : 0) + 24 : 0), nameMin = small ? 30 : 40;
      var sw = n ? M.clamp((avail - fixed - nameMin) / n, 6.2, 24) : 0, maxCh = Math.floor(sw / 1.75), shortened = [];
      var cols = '12mm minmax(0,1fr)' + (n ? ' repeat(' + n + ', ' + sw.toFixed(2) + 'mm)' : '') + (marks ? ' 17mm 15mm 13mm' + (spec.showRank ? ' 11mm' : '') + ' 24mm' : '');
      function row(cls, cells) { var r = e('div', 'rc-srow ' + cls); r.style.gridTemplateColumns = cols; cells.forEach(function (c) { r.appendChild(e('span', c[1] || '', c[0])); }); return r; }
      function headRow() {
        var cells = [[L.roll.replace(/\s*no\.?$/i, ''), ''], [L.name, 'rc-l']];
        spec.subjects.forEach(function (s) { var a = abbreviate(s.name, maxCh); if (a !== s.name && shortened.length < n && !shortened.some(function (q) { return q[1] === s.name; })) shortened.push([a, s.name]); cells.push([a, '']); });
        if (marks) { cells.push([L.total, '']); cells.push(['%', '']); cells.push([L.grade, '']); if (spec.showRank) cells.push([L.rank, '']); cells.push([L.result, '']); }
        return row('rc-shead', cells);
      }
      var blocks = [], rows = env.thumb ? C.list.slice(0, 30) : C.list;
      rows.forEach(function (r, i) {
        var cells = [[r.st.roll, ''], [r.st.name, 'rc-l rc-sname2']];
        r.subs.forEach(function (s) { cells.push([marks ? (s.tot == null ? '–' : fmt(s.tot)) : (s.grade || '–'), '']); });
        if (marks) {
          cells.push([r.has ? fmt(r.tot) : '–', 'rc-b']); cells.push([r.pct == null ? '–' : pct1(r.pct), '']); cells.push([r.grade ? r.grade.grade : '–', 'rc-b']);
          if (spec.showRank) cells.push([r.rank == null ? '–' : String(r.rank), '']);
          cells.push([r.pass == null ? '–' : r.pass ? spec.passText : spec.supportText, r.pass === false ? 'rc-low' : '']);
        }
        blocks.push(row('rc-sline' + (i % 2 ? ' rc-alt' : ''), cells));
      });
      var probe = headRow();   /* fills `shortened` */
      if (marks && C.ranked) {
        var ps = C.list.filter(function (r) { return r.pct != null; }), avg = ps.reduce(function (a, r) { return a + r.pct; }, 0) / ps.length, top = ps.reduce(function (a, r) { return Math.max(a, r.pct); }, 0), ok = ps.filter(function (r) { return r.pass; }).length;
        var stats = e('div', 'rc-stats');
        [[L.avg, pct1(avg) + '%'], [L.highest, pct1(top) + '%'], [spec.passText || L.passed, ok + ' ' + L.of + ' ' + ps.length]].forEach(function (x) { var t = e('span', 'rc-stat'); t.appendChild(e('span', 'rc-fl', x[0])); t.appendChild(e('b', '', x[1])); stats.appendChild(t); });
        blocks.push(stats);
      }
      if (shortened.length) blocks.push(e('div', 'rc-legend', L.short + ': ' + shortened.map(function (x) { return x[0] + ' = ' + x[1]; }).join(',  ')));
      void probe;
      var made = env.flow({ blocks: blocks, make: function (pn) {
        var pg = newPage('rc-sumpage');
        pg.style.setProperty('--mp-pad', sp + 'mm');
        var h = e('div', 'rc-sh');
        var a = e('div', 'rc-sh-a'); a.appendChild(e('div', 'rc-sh-t', spec.title || L.summary)); a.appendChild(e('div', 'rc-sh-s', [L.summary, spec.reportTitle, sessLine].filter(Boolean).join('  ·  ')));
        h.appendChild(a); h.appendChild(e('div', 'rc-sh-c', classLine));
        pg.appendChild(h);
        if (pn === 0 && marks && C.ass.length) pg.appendChild(e('div', 'rc-sh-n', C.ass.map(function (x) { return (x.name || L.marks) + ' ' + fmt(x.max); }).join(' + ') + (C.ass.length > 1 ? ' = ' + fmt(C.fullSum) : '')));
        pg.appendChild(headRow());
        var b = env.body(pg, 'rc-sbody');
        pg.appendChild(e('div', 'mp-foot'));
        return { page: pg, body: b };
      } });
      made.forEach(function (pg, i) { var f = pg.querySelector('.mp-foot'); f.appendChild(e('span', '', [classLine, spec.issued].filter(Boolean).join('  ·  '))); f.appendChild(e('span', '', L.page + ' ' + (i + 1) + ' / ' + made.length)); });
      return made;
    }
  }

  M.define({
    id: 'reportcard',
    css: 'assets/css/mini/reportcard.css',
    defaults: DEFAULTS,
    shapes: {
      assessments: { name: '', max: 100 }, subjects: { name: '', max: 0 }, scale: { min: 0, grade: '', label: '', points: 0 }, skills: { area: '' }, signs: { role: '', name: '' }, skillCols: '',
      students: { name: '', roll: '', dob: '', parent: '', attendance: '', remark: '', marks: [], skills: [] }, 'students[].marks': '', 'students[].skills': ''
    },
    maxItems: { students: 80, subjects: 14, assessments: 4 },
    maxPages: 170,
    fonts: function (s) { return [[s.font, 400], [s.font, 700]].concat(M.lookFonts(s)); },
    /* The styles that suit a report a parent keeps: calm classic ones for the senior years and college, bright ones for
       the primary years. Comic, gradient and origami would fight with a table of marks. */
    styles: ['editorial', 'minimal', 'marble', 'japanese', 'paper', 'colour-pop', 'notebook'],
    onLook: function (spec, style) {
      if (!style || spec.style === 'slips') return null;
      var lay = { marble: 'classic', japanese: 'classic', editorial: 'modern', minimal: 'modern', 'colour-pop': 'friendly', notebook: 'friendly' }[style.id];
      var out = { ink: false };
      if (lay) out.style = lay;
      return out;
    },
    profile: {
      title: 'name',
      tagline: function (p) { return [String(p.address || '').trim().replace(/[.\s]+$/, ''), String(p.motto || '').trim()].filter(Boolean).join('. '); },
      board: 'board',
      logo: 'logo',
      accent: 'accent',
      principal: 'principal'
    },
    wizard: [
      { id: 'school', kind: 'profile', title: 'Your school', note: 'Type your school\'s details once. Every report card, and every other maker, fills them in from now on.' },
      { id: 'start', kind: 'template', title: 'Pick a report card', note: 'Choose the one closest to your class. The names, subjects and marks can all be changed in the next steps.' },
      { id: 'style', kind: 'style', title: 'Choose a design style', ids: ['style', 'decor'], note: 'Calm styles suit the senior classes; the bright ones make a primary report card a joy to take home.' },
      { id: 'report', kind: 'controls', title: 'About this report', ids: ['reportTitle', 'session', 'term', 'className', 'section', 'issued'], note: 'These words go at the top of every card.' },
      { id: 'students', kind: 'controls', title: 'Your students', ids: ['paste', 'students', 'sortRoll'], note: 'Paste the class from a spreadsheet, or add each child by hand. Each child gets a page of their own.' },
      { id: 'marks', kind: 'controls', title: 'Subjects and marks', ids: ['mode', 'assessments', 'subjects', 'scale', 'passMark', 'showRank'], note: 'Totals, percentages and grades are worked out for you from the grading scale. You can also click any mark on the page to change it.' },
      { id: 'attendance', kind: 'controls', title: 'Attendance', ids: ['showAttendance', 'workingDays', 'attendEd'], note: 'Type the working days once, then the days each child was present.' },
      { id: 'ai', kind: 'import', title: 'Write remarks with an AI assistant', note: 'Copy the prompt into ChatGPT, Gemini or Grok. It writes a kind, personal remark for every child; paste the answer back here. Only first names and results go in the prompt. Read every remark before you print.' },
      { id: 'remarks', kind: 'controls', title: 'Check the remarks', ids: ['showRemark', 'remarkEd', 'suggest'], note: 'Change any word here or on the page itself. A remark in your own words means the most to a parent.' },
      { id: 'sign', kind: 'controls', title: 'Signatures', ids: ['showSign', 'signs', 'principal', 'promotion'], note: 'Name the people who sign. The principal\'s name comes from your school profile.' },
      { id: 'extras', kind: 'elements', title: 'Add a seal, a photo or a sticker', note: 'A school seal sits well beside the signatures. Stars and stickers brighten a primary report card. Drag anything into place on the page.' },
      { id: 'done', kind: 'review', title: 'Print or download', note: 'Every child\'s card is ready. Print them all at once, or save a PDF to share.' }
    ],
    ai: {
      name: 'remarks',
      label: 'Write remarks with ChatGPT or Gemini',
      addLabel: 'Fill empty remarks only',
      replaceLabel: 'Use these remarks',
      ask: [
        { id: 'length', type: 'select', label: 'How long', options: [['short', 'One or two sentences'], ['medium', 'Two or three sentences'], ['long', 'A short paragraph']], value: 'medium' },
        { id: 'tone', type: 'select', label: 'Tone', options: [['warm', 'Warm and encouraging'], ['young', 'Simple, for young children'], ['formal', 'Warm but formal']], value: 'warm' },
        { id: 'who', type: 'select', label: 'For whom', options: [['all', 'Every student'], ['empty', 'Only those with no remark yet']], value: 'all' },
        { id: 'marks', type: 'toggle', label: 'Include each child\'s results', value: true },
        { id: 'language', type: 'select', label: 'Language', options: [['auto', 'Same as the page'], ['en', 'English'], ['hi', 'Hindi']], value: 'auto' },
        { id: 'notes', type: 'lines', label: 'A word about a child (optional)', rows: 4, placeholder: 'Aarav: loves science, shy when reading aloud', value: [] }
      ],
      prompt: remarkPrompt,
      parse: parseRemarks,
      add: addRemarks,
      example: 'Aarav: Aarav has had a strong term, and his work in mathematics is careful and confident. Reading aloud a little each evening will help his Hindi grow just as well.\n' +
        'Diya: Diya has done outstanding work in every subject and asks thoughtful questions in class. Her next step is to try the harder challenge problems on her own.\n' +
        'Kabir: Kabir brings cheerful energy to class discussions and does well in Hindi. A few minutes of sums practice each day will build his confidence in mathematics.\n' +
        'Meera: Meera works neatly and has grown in confidence this term. Taking part in class discussions more often will help her share her good ideas.\n' +
        'Rohan: Rohan is kind to everyone and keeps trying when work is hard. Coming to school every day and a fixed study time at home will help him catch up.'
    },
    templates: TEMPLATES,
    controls: controls,
    clean: clean,
    title: function (s) { return [s.reportTitle, s.className, s.section, s.term].filter(Boolean).join(' ').slice(0, 80) || 'Report cards'; },
    render: render,
    /* for the tests: the AI prompt's reader and the short names */
    _test: { readRemarks: readRemarks, parseRemarks: parseRemarks, aliases: aliases, remarkPrompt: remarkPrompt, addRemarks: addRemarks }
  });
})();
