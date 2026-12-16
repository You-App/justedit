/* JustEdit mini app: Timetable maker (docs/MINIAPPS.md).
   One spec, six kinds of page:
     class, teacher, room   a week grid: days across and periods down (or turned). A break is one band across the week.
     study                  the same grid with a checklist column at the side.
     exam                   a date sheet: date, day (worked out from the date), subject, time and a note. Runs over pages.
     routine                a child's day: times and activities in big type.
   A box in the grid is one line of text, "Subject / Teacher / Room". The part before the first slash names the subject and
   picks its colour (same subject, same colour); the rest is set smaller underneath.
   Everything is real HTML in millimetres. Text of any length is shrunk, wrapped and then clamped inside its box. ES2018. */
(function () {
  'use strict';
  var M = window.LE && window.LE.mini;
  if (!M) return;

  var FONTS = ['Inter', 'Poppins', 'Nunito', 'Lexend', 'Atkinson Hyperlegible', 'Figtree', 'Source Serif 4', 'Fraunces', 'Roboto Slab', 'Fredoka', 'Baloo 2', 'Patrick Hand'];
  var SERIF = { 'Source Serif 4': 1, 'Fraunces': 1, 'Roboto Slab': 1 };
  var ONE_WEIGHT = { 'Patrick Hand': 1 };
  var KINDS = {
    'class': { name: 'Class timetable', land: true, grid: true, note: 'Days and periods with subjects' },
    teacher: { name: 'Teacher\'s timetable', land: true, grid: true, note: 'Classes and rooms for one teacher' },
    room: { name: 'Room timetable', land: true, grid: true, note: 'Who has a room, period by period' },
    exam: { name: 'Exam date sheet', land: false, grid: false, note: 'Dates, days, subjects and times' },
    study: { name: 'Study planner', land: true, grid: true, note: 'Time slots and a to-do list' },
    routine: { name: 'Daily routine', land: false, grid: false, note: 'Big friendly steps to tick' }
  };
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  /* ---------- small helpers ---------- */
  function trim(v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); }
  function mm(v) { return (Math.floor(v * 100) / 100) + 'mm'; }
  function pt(v) { return (Math.round(v * 10) / 10) + 'pt'; }
  function isGrid(s) { return !!(KINDS[s.kind] && KINDS[s.kind].grid); }
  function timeText(p) { return [trim(p.start), trim(p.end)].filter(Boolean).join(' – '); }
  /* "Subject / Teacher / Room" → the subject, the smaller parts, and a key for its colour. */
  function parse(text) {
    var parts = String(text == null ? '' : text).split('/').map(trim).filter(Boolean);
    var head = parts.shift() || '';
    return { head: head, rest: parts, key: head.toLowerCase() };
  }

  /* ---------- colour: a pale tint for every subject, worked out from the accent ---------- */
  function toHsl(c) {
    var v = M.rgb(c), r = v[0] / 255, g = v[1] / 255, b = v[2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, h = 0, l = (mx + mn) / 2;
    if (d) { h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
    return { h: (h + 360) % 360, s: d ? d / (1 - Math.abs(2 * l - 1)) : 0, l: l };
  }
  function hsl(h, s, l) {
    h = ((h % 360) + 360) % 360;
    var c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2, r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; } else if (h < 180) { g = c; b = x; } else if (h < 240) { g = x; b = c; } else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
    return M.toHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
  }
  /* palette(accent)(i) → { fill, edge, deep }. The first subject takes the accent's own hue, the rest step round the
     wheel by the golden angle, so neighbours differ. Fills stay pale (black text reads on all of them). A grey or black
     accent gives a sheet with no colour at all. */
  function palette(accent) {
    var a = toHsl(accent), grey = a.s < 0.12;
    return function (i) {
      var h = a.h + i * 137.508, lap = Math.floor(i / 12);
      if (grey) { var l = 0.95 - (i % 5) * 0.022; return { fill: hsl(0, 0, l), edge: hsl(0, 0, 0.5), deep: hsl(0, 0, 0.25) }; }
      return { fill: hsl(h, 0.8, 0.925 - (lap % 2) * 0.035), edge: hsl(h, 0.48, 0.56), deep: hsl(h, 0.6, 0.32) };
    };
  }
  /* An accent dark enough to be text on white paper. */
  function deepOf(accent) { var c = accent; for (var i = 0; i < 8 && M.contrast(c, '#FFFFFF') < 4.5; i++) c = M.darken(c, 0.12); return c; }

  /* ---------- small ready-made pictures for the menus (our own drawings, inline, no files to fetch) ---------- */
  function pic(body) {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 170"><rect width="240" height="170" fill="#F3F4F8"/>' + body + '</svg>');
  }
  var P_INK = '#2A2F45', P_SOFT = '#C9CEDD', P_ACC = '#3D4DB7', P_FILLS = ['#DCE3FB', '#FBE0DA', '#D9F3E6', '#F1E0FA', '#FBF3CF', '#DAEFF8'];
  function pr(x, y, w, h, f, r) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (r == null ? 3 : r) + '" fill="' + f + '"/>'; }
  /* a small week grid: cols x rows boxes, head band on top (or down the side when turned) */
  function weekPic(o) {
    o = o || {};
    var s = pr(14, 14, 212, 142, '#FFFFFF', 4), cols = o.cols || 5, rows = o.rows || 5, x0 = 22, y0 = 22, W = 196, H = 126, side = o.turned ? 30 : 22, top = o.turned ? 16 : 18, r = o.square ? 0 : 3, g = o.square ? 0 : 3;
    var cw = (W - side - g * cols) / cols, rh = (H - top - g * rows) / rows;
    for (var c = 0; c < cols; c++) {
      var hx = x0 + side + g + c * (cw + g);
      if (o.head === 'underline') s += pr(hx, y0 + top - 4, cw, 2, P_ACC, 0); else if (o.head === 'plain') s += pr(hx, y0, cw, top - 2, '#E9EBF2', r); else s += pr(hx, y0, cw, top - 2, P_ACC, r);
    }
    for (var q = 0; q < rows; q++) {
      s += pr(x0, y0 + top + g + q * (rh + g), side - 2, rh, '#EEF0F5', r);
      for (var c2 = 0; c2 < cols; c2++) s += pr(x0 + side + g + c2 * (cw + g), y0 + top + g + q * (rh + g), cw, rh, P_FILLS[(q * 2 + c2 * 3) % P_FILLS.length], r);
    }
    if (o.square) s += '<rect x="' + (x0 + side) + '" y="' + (y0 + top) + '" width="' + (W - side) + '" height="' + (H - top) + '" fill="none" stroke="' + P_SOFT + '" stroke-width="1"/>';
    return pic(s);
  }
  function listPic(n, big, tick) {
    var s = pr(60, 10, 120, 150, '#FFFFFF', 4) + pr(80, 20, 80, 8, P_ACC, 2), h = big ? 20 : 12, y = 38;
    for (var i = 0; i < n; i++, y += h + 4) { s += pr(70, y, 100, h, big ? P_FILLS[i % P_FILLS.length] : '#FFFFFF', big ? 6 : 0) + pr(76, y + h / 2 - 2, big ? 18 : 24, 4, P_INK, 2) + pr(big ? 100 : 106, y + h / 2 - 2, big ? 44 : 52, 4, P_SOFT, 2); if (!big) s += '<path d="M70 ' + (y + h + 1.5) + 'h100" stroke="' + P_SOFT + '" stroke-width="1"/>'; if (tick) s += '<rect x="152" y="' + (y + h / 2 - 5) + '" width="10" height="10" rx="2" fill="#FFFFFF" stroke="' + P_INK + '" stroke-width="1.2"/>'; }
    return pic(s);
  }
  var PIC_KIND = {
    'class': weekPic({}), teacher: weekPic({ head: 'underline' }), room: weekPic({ square: true, head: 'plain' }),
    exam: listPic(7, false, false), study: (function () { var p = weekPic({ cols: 4 }); return p; })(), routine: listPic(5, true, true)
  };
  var PIC_LAYOUT = { across: weekPic({}), down: weekPic({ turned: true, cols: 6, rows: 4 }) };
  var PIC_CORNERS = { round: weekPic({ cols: 3, rows: 3 }), square: weekPic({ cols: 3, rows: 3, square: true }) };
  var PIC_HEAD = { band: weekPic({ cols: 3, rows: 3 }), underline: weekPic({ cols: 3, rows: 3, head: 'underline' }), plain: weekPic({ cols: 3, rows: 3, head: 'plain' }) };

  /* ---------- sample content (invented people and places) ---------- */
  function per(name, start, end, isBreak) { return { name: name, start: start || '', end: end || '', isBreak: !!isBreak }; }
  function day(name, codes, map) { return { name: name, cells: codes.split(' ').map(function (c) { return c === '-' ? '' : (map[c] || c); }) }; }
  function week(names, rows, map) { return rows.map(function (r, i) { return day(names[i], r, map); }); }
  var MON_FRI = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  var MON_SAT = MON_FRI.concat(['Saturday']);
  var MON_SUN = MON_SAT.concat(['Sunday']);

  var P8 = [per('1', '8:00', '8:40'), per('2', '8:40', '9:20'), per('3', '9:20', '10:00'), per('Break', '10:00', '10:20', true),
    per('4', '10:20', '11:00'), per('5', '11:00', '11:40'), per('6', '11:40', '12:20'), per('Lunch', '12:20', '1:00', true),
    per('7', '1:00', '1:40'), per('8', '1:40', '2:20')];
  var SEVEN_B = { En: 'English / Mrs Rao', Ma: 'Mathematics / Mr Mehta', Sc: 'Science / Ms Nair', SL: 'Science / Ms Nair / Lab 2', SS: 'Social studies / Mr Thomas',
    Hi: 'Hindi / Mrs Sharma', Fr: 'French / Ms Fernandes', Co: 'Computer / Mr Iyer / Computer lab', Ar: 'Art / Ms Das / Art room', Mu: 'Music / Mrs Bose / Music room',
    PE: 'PE / Mr Khan / Ground', Li: 'Library / Ms George', LS: 'Life skills / Mrs Rao', Cl: 'Clubs' };
  var DAYS_7B = week(MON_FRI, ['En Ma Sc SS Hi Fr Co Co', 'Ma En Hi SL SL SS PE Li', 'Sc Ma En Fr SS Hi Ar Ar', 'En Sc Ma Hi Fr SS Mu LS', 'Ma SS En Sc Hi Fr PE Cl'], SEVEN_B);

  var EXAMS = [
    { date: '2027-09-13', subject: 'English', time: '9:00 am to 12:00 noon', note: '' },
    { date: '2027-09-15', subject: 'Mathematics', time: '9:00 am to 12:00 noon', note: 'Bring a geometry box' },
    { date: '2027-09-17', subject: 'Science', time: '9:00 am to 12:00 noon', note: '' },
    { date: '2027-09-20', subject: 'Hindi', time: '9:00 am to 12:00 noon', note: '' },
    { date: '2027-09-22', subject: 'Social studies', time: '9:00 am to 12:00 noon', note: 'Map work is included' },
    { date: '2027-09-24', subject: 'French or Sanskrit', time: '9:00 am to 11:30 am', note: 'Third language' },
    { date: '2027-09-27', subject: 'Computer', time: '9:00 am to 11:00 am', note: 'Theory paper' },
    { date: '2027-09-28', subject: 'Art', time: '9:00 am to 11:00 am', note: 'Bring your own colours' }
  ];
  var EXAM_NOTES = ['Reach school by 8:30 am. The gate closes at 8:50 am.', 'Bring your admit card, two pens, pencils and an eraser.',
    'Phones and smart watches are not allowed in the exam hall.', 'School ends at 12:30 pm on exam days. Buses leave at 12:45 pm.'];
  var ROUTINE = [
    { time: '6:45 am', activity: 'Wake up and make the bed' }, { time: '7:00 am', activity: 'Brush teeth and get dressed' },
    { time: '7:30 am', activity: 'Breakfast' }, { time: '8:00 am', activity: 'Leave for school' },
    { time: '3:00 pm', activity: 'Snack and rest' }, { time: '4:00 pm', activity: 'Homework' },
    { time: '5:00 pm', activity: 'Play outside' }, { time: '6:30 pm', activity: 'Bath time' },
    { time: '7:30 pm', activity: 'Dinner with the family' }, { time: '8:15 pm', activity: 'Story and lights out' }
  ];

  var DEFAULTS = {
    kind: 'class', madeFor: 'class',
    paper: 'a4', orientation: 'landscape', accent: '#3D4DB7', font: 'Inter',
    title: 'Class 7B timetable', school: 'Greenfield Public School',
    subline: 'Term 1, 2027 to 2028\nClass teacher: Mrs Anita Rao\nWith effect from 6 April 2027',
    logo: '', footer: 'Assembly is on Monday at 7:45. Bring your PE kit on Tuesday and Friday.',
    periods: P8, days: DAYS_7B,
    layout: 'across', merge: true, showTimes: true, details: true, showKey: true,
    exams: EXAMS, examNotes: EXAM_NOTES,
    showCheck: true, checkTitle: 'To do this week', checklist: ['Finish the algebra worksheet', 'Learn 20 new words', 'Start the science project', 'Read for 20 minutes a day'],
    routine: ROUTINE, boxes: true,
    size: 11, corners: 'round', headStyle: 'band', inkSave: false, decor: 'full'
  };

  /* templates: tpl(kind, spec) keeps madeFor in step with kind, so a template's own direction is kept (see clean). */
  function tpl(id, name, group, note, kind, spec) { spec.kind = kind; spec.madeFor = kind; return { id: id, name: name, group: group, note: note, spec: spec }; }

  var PRIMARY = { En: 'English', Ma: 'Maths', Ev: 'EVS', Hi: 'Hindi', Ar: 'Art and craft', Mu: 'Music', PE: 'PE', Li: 'Library', Ga: 'Games', Co: 'Computer', St: 'Story time', Sh: 'Show and tell' };
  var NINE_A = { En: 'English / Ms Dutta', Ma: 'Maths / Mr Pillai', Ph: 'Physics / Mr Banerjee', Ch: 'Chemistry / Mrs Kapoor', Bi: 'Biology / Dr Sen', Hi: 'History / Mr Qureshi',
    Ge: 'Geography / Ms Lobo', L2: 'Hindi / Mrs Tiwari', Co: 'Computer / Mr Joshi / Lab 1', PE: 'PE / Mr Singh', Ar: 'Art / Ms Roy', Cl: 'Clubs and house meetings' };
  var COLLEGE = { DS: 'Data structures / Dr Kulkarni / LH 2', DM: 'Discrete maths / Prof. Anand / LH 2', OS: 'Operating systems / Dr Farooq / LH 4', DB: 'Database systems / Ms Cherian / LH 2',
    ST: 'Statistics / Dr Bhatt / LH 1', TW: 'Technical writing / Mr Lobo / LH 3', DL: 'Data structures lab / Batch A / Lab 3', BL: 'Database lab / Batch A / Lab 1', OL: 'OS lab / Batch A / Lab 3',
    TU: 'Tutorial / Dr Kulkarni', LI: 'Library hour', SP: 'Sports' };
  var MEHTA = { a: '6A / Room 4', b: '7B / Room 12', c: '8A / Room 15', d: '8C / Room 17', e: '9B / Room 21', m: 'Maths club / Lab 1' };
  var LAB = { '5A': '5A / Ms Paul', '5B': '5B / Ms Paul', '6A': '6A / Ms Paul', '6B': '6B / Ms Paul', '7A': '7A / Mr Iyer', '7B': '7B / Mr Iyer', '8A': '8A / Mr Iyer', '8B': '8B / Mr Iyer', '8C': '8C / Mr Iyer',
    '9A': '9A / Mr Iyer', '9B': '9B / Mr Iyer', '10A': '10A / Mr Iyer', '10B': '10B / Mr Iyer', CC: 'Coding club / Mr Iyer' };
  var TUITION = { M10: 'Class 10 Maths / Mr Sen', S10: 'Class 10 Science / Ms Paul', M9: 'Class 9 Maths / Ms Kaur', S9: 'Class 9 Science / Ms Paul', P12: 'Class 12 Physics / Dr Rao',
    C12: 'Class 12 Chemistry / Mrs Jain', M12: 'Class 12 Maths / Mr Sen', M8: 'Class 8 Maths / Ms Kaur', SE: 'Spoken English / Mr Dias', DC: 'Doubt clearing', WT: 'Weekly test' };
  var STUDIO = { Yo: 'Sunrise yoga / Meera', Pi: 'Pilates / Tara', St: 'Strength / Arjun', Zu: 'Zumba / Carla', Sp: 'Spin / Dev', PY: 'Power yoga / Meera', SR: 'Stretch and relax / Tara', KY: 'Kids yoga / Meera', Bo: 'Boxing fit / Arjun' };
  var STUDY = { Ma: 'Maths / Algebra practice', Sc: 'Science / Read chapter 6', En: 'English / Essay draft', Hi: 'Hindi / Grammar', SS: 'Social studies / Map work', Rv: 'Revision / Flash cards',
    Rd: 'Reading / Library book', Pr: 'Project / Science model', Re: 'Rest', Mt: 'Maths / Mock test', Fa: 'Family time' };
  var REVISION = [
    ['Mon 30 Aug', 'Maths / Real numbers', 'Science / Chemical reactions', 'English / Letter writing'],
    ['Tue 31 Aug', 'Maths / Polynomials', 'Social science / Nationalism in India', 'Hindi / Grammar'],
    ['Wed 1 Sep', 'Science / Acids and bases', 'Maths / Linear equations', 'English / First Flight poems'],
    ['Thu 2 Sep', 'Social science / Resources', 'Science / Life processes', 'Maths / Practice paper 1'],
    ['Fri 3 Sep', 'Maths / Quadratic equations', 'Hindi / Kshitij chapters 1 to 4', 'Science / Diagrams'],
    ['Sat 4 Sep', 'Science / Light', 'Maths / Triangles', 'Social science / Map work'],
    ['Sun 5 Sep', 'Maths / Mock test', 'Rest', 'Go over the mistakes'],
    ['Mon 6 Sep', 'English / Grammar', 'Science / Electricity', 'Maths / Trigonometry'],
    ['Tue 7 Sep', 'Social science / Federalism', 'Maths / Statistics', 'Hindi / Writing'],
    ['Wed 8 Sep', 'Science / Carbon compounds', 'English / Footprints', 'Maths / Practice paper 2'],
    ['Thu 9 Sep', 'Maths / Circles', 'Social science / Money and credit', 'Science / Numericals'],
    ['Fri 10 Sep', 'Hindi / Sample paper', 'Maths / Formula sheet', 'English / Sample paper'],
    ['Sat 11 Sep', 'Science / Mock test', 'Social science / Dates and maps', 'Light revision'],
    ['Sun 12 Sep', 'English / Quick revision', 'Pack the bag', 'Rest and sleep early']
  ];

  var SIX_A = { En: 'English / Ms Kapoor', Ma: 'Maths / Mr Rathore', Sc: 'Science / Mrs Dsouza', SL: 'Science / Mrs Dsouza / Lab 1', SS: 'Social science / Mr Bhat', Hi: 'Hindi / Mrs Pandey',
    Sk: 'Sanskrit / Mr Shastri', Co: 'Coding / Ms Rao / Lab 2', Ar: 'Art / Mr Sen', Da: 'Dance / Ms Iyer', PE: 'Games / Mr Gill', Li: 'Library / Mrs Paul', Va: 'Values / Ms Kapoor' };
  var BUTTERFLY = { Ci: 'Circle time', Ph: 'Phonics', Ma: 'Numbers', St: 'Story time', Ar: 'Art', Mu: 'Music and movement', Pl: 'Outdoor play', En: 'Our world', Rh: 'Rhymes', Cl: 'Clay and craft', Pz: 'Puzzles', Yo: 'Yoga' };
  var HOLIDAY = { Ma: 'Maths / Worksheet', Ms: 'Maths / Puzzle page', En: 'English / Diary entry', Er: 'English / Read a chapter', Sc: 'Science / Plant project', Hi: 'Hindi / Kahani', SS: 'Social science / Map work',
    Sw: 'Swimming', Ar: 'Art / Clay model', Re: 'Rest', Fa: 'Family outing', Pl: 'Play outside' };
  var MA_ENG = { Lc: 'Literary criticism / Dr Fernandes / Room 21', Br: 'British poetry / Prof. Menon / Room 21', In: 'Indian writing in English / Dr Rao / Room 23', Ln: 'Linguistics / Dr Kaul / Room 12',
    Am: 'American novel / Ms Pereira / Room 23', Tr: 'Translation studies / Dr Rao / Room 12', Se: 'Seminar / Dr Fernandes / Seminar hall', Tu: 'Tutorial / Prof. Menon', Lb: 'Library hour' };

  var TEMPLATES = [
    tpl('bright-week', 'Bright class week', 'In a design style', 'Soft colour clouds and a clear week', 'class', {
      look: 'gradient', accent: '#6D3BE0', corners: 'round', headStyle: 'band', title: 'Class 6A timetable', school: 'Sunrise Valley School', subline: 'Session 2027 to 2028\nClass teacher: Ms Ritu Kapoor\nFrom 5 April 2027',
      footer: 'Coding club meets on Wednesday after school. Bring your library book back every Friday.',
      periods: [per('1', '7:50', '8:35'), per('2', '8:35', '9:20'), per('Break', '9:20', '9:40', true), per('3', '9:40', '10:25'), per('4', '10:25', '11:10'), per('5', '11:10', '11:55'),
        per('Lunch', '11:55', '12:35', true), per('6', '12:35', '1:20'), per('7', '1:20', '2:05')],
      days: week(MON_FRI, ['Ma En Sc Hi SS Ar Ar', 'En Ma Hi Sk Co Co PE', 'Sc Ma En SL SL Hi Li', 'Ma Hi En SS Sk Da PE', 'En Sc Ma SS Hi Va Da'], SIX_A) }),
    tpl('secondary-week', 'Secondary school week', 'School', 'Eight periods and two breaks', 'class', {}),
    tpl('primary-week', 'Primary school week', 'School', 'Six periods with snack and lunch', 'class', {
      accent: '#E0731D', font: 'Nunito', title: 'Class 2A timetable', school: 'Little Oaks Primary School', subline: 'Class teacher: Ms Priya Menon\nFrom 5 April 2027',
      footer: 'Library books go home on Wednesday. Please send a water bottle and a healthy snack every day.', size: 13, showKey: false,
      periods: [per('1', '8:30', '9:10'), per('2', '9:10', '9:50'), per('Snack break', '9:50', '10:10', true), per('3', '10:10', '10:50'), per('4', '10:50', '11:30'),
        per('Lunch', '11:30', '12:10', true), per('5', '12:10', '12:50'), per('6', '12:50', '1:30')],
      days: week(MON_FRI, ['En Ma Ev Hi Ar Ar', 'Ma En Hi Ev Mu PE', 'En Ma Ev Li Hi Ga', 'Ma En Hi Ev Co St', 'En Ma Ev Hi PE Sh'], PRIMARY) }),
    tpl('half-saturday', 'Week with half Saturday', 'School', 'Days down the side, Saturday ends early', 'class', {
      accent: '#0F766E', font: 'Figtree', title: 'Class 9A timetable', school: 'Riverside High School', subline: 'Session 2027 to 2028\nClass teacher: Ms Ira Dutta\nSaturday ends at 12:10',
      footer: 'Clubs meet on Saturday after the break. Sports uniform on Tuesday and Thursday.', layout: 'down', headStyle: 'band',
      periods: [per('1', '8:00', '8:45'), per('2', '8:45', '9:30'), per('3', '9:30', '10:15'), per('Break', '10:15', '10:40', true), per('4', '10:40', '11:25'), per('5', '11:25', '12:10'),
        per('Lunch', '12:10', '12:50', true), per('6', '12:50', '1:35'), per('7', '1:35', '2:20')],
      days: week(MON_SAT, ['Ma En Ph L2 Hi Co Co', 'En Ma Ch Bi Ge L2 PE', 'Ph Ma En L2 Hi Ch Ar', 'Ma Bi En Ge L2 Ph PE', 'Ch Ma En Hi Bi Ge L2', 'Ma En Ph Cl Cl - -'], NINE_A) }),
    tpl('teacher-week', 'Teacher\'s timetable', 'School', 'Classes and rooms for one teacher', 'teacher', {
      accent: '#6D3FC4', title: 'Mr Sanjay Mehta', school: 'Greenfield Public School', subline: 'Mathematics\nTerm 1, 2027 to 2028\n26 periods a week',
      footer: 'Corridor duty: Tuesday and Thursday at the short break. Staff meeting on the first Friday of the month.', headStyle: 'underline',
      days: week(MON_FRI, ['c b - d e a - -', 'b - a c d - e e', 'a b c - e d - m', 'c d b a - e - -', 'b a - e c d m -'], MEHTA) }),
    tpl('room-week', 'Computer lab timetable', 'School', 'Who has the room, period by period', 'room', {
      accent: '#0E7490', font: 'Lexend', title: 'Computer lab timetable', school: 'Greenfield Public School', subline: 'Lab in charge: Mr Vikram Iyer\nTerm 1, 2027 to 2028',
      footer: 'Leave the lab as you found it. Report a fault in the lab register.', corners: 'square', headStyle: 'plain', size: 10.5,
      days: week(MON_FRI, ['6A 6B - 8A 8A - 7B 7B', '5A - 9A 9A - 10B 10B -', '- 6B 6A - 7A 7A 8B 8B', '5B 5A - 10A 10A - 9B 9B', '- 8C 8C 5B - - CC CC'], LAB) }),
    tpl('college-labs', 'College timetable', 'College and coaching', 'Lectures with long lab sessions', 'class', {
      accent: '#1D4E89', font: 'Source Serif 4', title: 'B.Sc. Computer Science, Semester 3', school: 'Hillview College of Science', subline: 'Odd semester 2027\nSection A\nClass adviser: Dr Meera Kulkarni',
      footer: 'LH is lecture hall. Batch B has labs in the same hours in Lab 4. Attendance below 75% is reported every month.', corners: 'square', headStyle: 'underline', size: 10,
      periods: [per('1', '9:00', '9:55'), per('2', '9:55', '10:50'), per('Tea', '10:50', '11:10', true), per('3', '11:10', '12:05'), per('4', '12:05', '1:00'), per('Lunch', '1:00', '2:00', true),
        per('5', '2:00', '2:55'), per('6', '2:55', '3:50'), per('7', '3:50', '4:45')],
      days: week(MON_FRI, ['DS DM OS DB DL DL DL', 'DM DS ST TW BL BL BL', 'OS DB DS DM TU LI -', 'ST OS DB DS OL OL OL', 'DM ST TW OS SP SP -'], COLLEGE) }),
    tpl('tuition-batches', 'Tuition centre batches', 'College and coaching', 'Evening batches for six days', 'class', {
      accent: '#BE185D', font: 'Poppins', title: 'Evening batches', school: 'Bright Minds Tuition Centre', subline: 'From 7 June 2027\nAsk at the front desk to change a batch',
      footer: 'Weekly tests are on Saturday. Marks go up on the notice board every Monday.', size: 10.5,
      periods: [per('Batch 1', '4:00 pm', '5:15 pm'), per('Batch 2', '5:15 pm', '6:30 pm'), per('Batch 3', '6:30 pm', '7:45 pm'), per('Batch 4', '7:45 pm', '9:00 pm')],
      days: week(MON_SAT, ['M8 M9 M10 P12', 'SE S9 S10 C12', 'M8 M9 M10 M12', 'SE S9 S10 P12', 'M8 M9 M10 C12', 'DC WT WT M12'], TUITION) }),
    tpl('studio-classes', 'Studio class schedule', 'College and coaching', 'A gym or studio week, seven days', 'class', {
      accent: '#0D9488', font: 'Figtree', title: 'Weekly class schedule', school: 'Flow Yoga and Fitness Studio', subline: 'July 2027\nBook at the front desk or by phone',
      footer: 'Please come ten minutes early. Mats are provided. Kids yoga is for ages 6 to 12.', size: 10, showKey: false,
      periods: [per('6:30 am'), per('7:45 am'), per('9:30 am'), per('Studio closed', '11:00 am', '4:30 pm', true), per('5:30 pm'), per('6:45 pm'), per('8:00 pm')],
      days: week(MON_SUN, ['Yo St Pi Zu Sp PY', 'Yo Sp St Bo Pi SR', 'Yo St Pi Zu Sp PY', 'Yo Sp St Bo Pi SR', 'Yo St Pi Zu Sp PY', 'Yo Pi KY Zu - -', 'PY - KY - - -'], STUDIO) }),
    tpl('half-yearly-sheet', 'Half-yearly date sheet', 'Exams', 'Dates, days and times with notes', 'exam', {
      orientation: 'portrait', accent: '#B4233A', title: 'Half-yearly examination', school: 'Greenfield Public School', subline: 'Date sheet for classes 6 to 8\nSeptember 2027',
      footer: 'Issued by the examination cell on 20 August 2027' }),
    tpl('board-sheet', 'Board exam date sheet', 'Exams', 'A formal sheet with paper codes', 'exam', {
      orientation: 'portrait', accent: '#1F2937', font: 'Source Serif 4', title: 'Class 10 board examination 2028', school: 'Central Valley Board of Secondary Education',
      subline: 'Date sheet for regular candidates\nCentre: Greenfield Public School', footer: 'Check the dates again with your school one week before the first paper', corners: 'square', headStyle: 'underline',
      exams: [
        { date: '2028-02-15', subject: 'English language and literature', time: '10:30 am to 1:30 pm', note: 'Paper 101' },
        { date: '2028-02-21', subject: 'Hindi course A', time: '10:30 am to 1:30 pm', note: 'Paper 102' },
        { date: '2028-02-25', subject: 'Science', time: '10:30 am to 1:30 pm', note: 'Paper 201' },
        { date: '2028-03-01', subject: 'Social science', time: '10:30 am to 1:30 pm', note: 'Paper 202' },
        { date: '2028-03-06', subject: 'Mathematics standard', time: '10:30 am to 1:30 pm', note: 'Paper 301' },
        { date: '2028-03-06', subject: 'Mathematics basic', time: '10:30 am to 1:30 pm', note: 'Paper 302' },
        { date: '2028-03-10', subject: 'Information technology', time: '10:30 am to 12:30 pm', note: 'Paper 401' },
        { date: '2028-03-14', subject: 'Sanskrit', time: '10:30 am to 1:30 pm', note: 'Paper 103' }
      ],
      examNotes: ['Be in your seat by 10:00 am. Question papers are given out at 10:15 am.', 'Carry your admit card and school identity card every day.',
        'Fifteen minutes of reading time is given before each paper.', 'Use only blue or black ink. Calculators are not allowed.'] }),
    tpl('study-week', 'Weekly study planner', 'Study', 'Time slots, seven days and a to-do list', 'study', {
      accent: '#2E7D5B', font: 'Nunito', title: 'My study week', school: '', subline: 'Kavya, class 8\nWeek of 8 March 2027', footer: 'Tick each box when it is done. Small steps every day.', showKey: false, size: 10.5,
      periods: [per('Early morning', '6:00', '7:00'), per('After school', '4:00', '5:30'), per('Tea and play', '5:30', '6:00', true), per('Evening', '6:00', '7:30'), per('Night', '8:30', '9:15')],
      days: week(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], ['Rv Ma Sc Rd', 'Rv En SS Rd', 'Rv Ma Hi Rd', 'Rv Sc En Rd', 'Rv Ma SS Rd', 'Mt Pr Fa Re', 'Re Pr Rv Re'], STUDY),
      checklist: ['Finish the algebra worksheet', 'Learn 20 new words', 'Science model: buy card and glue', 'Map of India: rivers', 'Read two chapters of the library book'] }),
    tpl('revision-two-weeks', 'Two-week revision plan', 'Study', 'Fourteen days down, three slots a day', 'study', {
      orientation: 'portrait', accent: '#C2410C', title: 'Two-week revision plan', school: 'Half-yearly exams start on 13 September', subline: 'Rohan Verma, class 10A', footer: 'Seven hours of sleep. A short walk after every two hours of study.',
      layout: 'down', showKey: false, size: 9.5, checkTitle: 'Before the exams',
      periods: [per('Morning', '9:00', '11:30'), per('Afternoon', '2:00', '4:30'), per('Evening', '6:00', '8:00')],
      days: REVISION.map(function (r) { return { name: r[0], cells: r.slice(1) }; }),
      checklist: ['Solve three sample papers', 'Formula sheet for maths', 'Biology diagrams', 'Map practice', 'Grammar rules', 'Ask doubts in school'] }),
    tpl('child-routine', 'Child\'s daily routine', 'Home', 'A school day in big friendly type', 'routine', {
      orientation: 'portrait', accent: '#F08A24', font: 'Fredoka', title: 'Aarav\'s day', school: '', subline: 'School days', footer: 'Tick each box when it is done. Five ticks earn a star.', size: 12 }),
    tpl('bedtime-routine', 'Bedtime routine', 'Home', 'Six steps to tick off, no times', 'routine', {
      orientation: 'portrait', accent: '#6D4AC9', font: 'Baloo 2', title: 'Mira\'s bedtime', school: '', subline: 'Every night, in this order', footer: '', size: 13,
      routine: [{ time: '', activity: 'Tidy up the toys' }, { time: '', activity: 'Bath time' }, { time: '', activity: 'Pyjamas on' }, { time: '', activity: 'Brush teeth' },
        { time: '', activity: 'Choose a story' }, { time: '', activity: 'Cuddle and lights out' }] }),
    tpl('rainbow-class', 'Rainbow nursery week', 'In a design style', 'Big bright boxes for the youngest class', 'class', {
      look: 'colour-pop', accent: '#E5386D', corners: 'round', headStyle: 'band', title: 'Butterflies class', school: 'Tiny Steps Preschool', subline: 'Teacher: Ms Asha Varghese\nMorning group, 9:00 to 12:30',
      footer: 'Please pack a fruit snack and a water bottle. Wednesday is colour day: wear something yellow!', size: 14, showKey: false, details: false,
      periods: [per('9:00'), per('9:40'), per('Snack time', '10:20', '10:40', true), per('10:40'), per('11:20'), per('Goodbye song', '12:10', '12:30', true)],
      days: week(MON_FRI, ['Ci Ph Pl Ar', 'Ci Ma Mu St', 'Ci Rh Cl Pl', 'Ci Ph Pz Yo', 'Ci Ma En St'], BUTTERFLY) }),
    tpl('holiday-planner', 'Holiday homework planner', 'In a design style', 'A notebook page for a week of the holidays', 'study', {
      look: 'notebook', accent: '#D8473F', corners: 'round', headStyle: 'plain', title: 'My holiday week', school: '', subline: 'Zara, class 5\nWeek of 24 May 2027', footer: 'Two tasks a day, then play. Tick the list when a task is done!', showKey: false, size: 11,
      periods: [per('Morning', '9:30', '10:30'), per('Late morning', '11:00', '12:00'), per('Lunch and rest', '12:00', '3:00', true), per('Afternoon', '4:00', '5:00')],
      days: week(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], ['Ma Er Sw', 'En Sc Pl', 'Hi Ms Sw', 'SS Er Ar', 'Ma Sc Pl', 'Fa Fa Re', 'Re Er Ar'], HOLIDAY),
      checkTitle: 'Holiday homework', checklist: ['Maths worksheets 1 to 5', 'Diary: one page a day', 'Plant project photos', 'Hindi story in my own words', 'Map of my state', 'Read two library books'] }),
    tpl('college-lectures', 'College lecture week', 'In a design style', 'A clean grid of lectures and rooms', 'class', {
      look: 'minimal', accent: '#2F5BEA', corners: 'square', headStyle: 'underline', title: 'M.A. English, Semester 1', school: 'St. Anselm\'s College', subline: 'Monsoon semester 2027\nDepartment of English\nRoom numbers are in the boxes', size: 10,
      footer: 'Seminar presentations begin in week four. Tutorials are in the department office.',
      periods: [per('1', '9:30', '10:30'), per('2', '10:30', '11:30'), per('Tea', '11:30', '11:45', true), per('3', '11:45', '12:45'), per('Lunch', '12:45', '1:45', true), per('4', '1:45', '2:45')],
      days: week(MON_FRI, ['Lc Br In Lb', 'Ln Am Tr Tu', 'Br Lc Se Se', 'In Ln Am Lb', 'Tr Br Lc -'], MA_ENG) }),
    tpl('annual-sheet', 'Annual exam date sheet', 'In a design style', 'An editorial sheet for two classes', 'exam', {
      look: 'editorial', accent: '#B3261E', orientation: 'portrait', corners: 'square', headStyle: 'underline', title: 'Annual examination 2028', school: 'Westbrook Senior Secondary School',
      subline: 'Date sheet for classes 9 and 11\nIssued on 2 February 2028', footer: 'The examination cell, Westbrook Senior Secondary School',
      exams: [
        { date: '2028-02-21', subject: 'English', time: '9:00 am to 12:00 noon', note: 'Both classes' },
        { date: '2028-02-23', subject: 'Mathematics', time: '9:00 am to 12:00 noon', note: 'Applied maths in hall B' },
        { date: '2028-02-25', subject: 'Science or Physics', time: '9:00 am to 12:00 noon', note: 'Physics for class 11' },
        { date: '2028-02-28', subject: 'Social science or Chemistry', time: '9:00 am to 12:00 noon', note: 'Chemistry for class 11' },
        { date: '2028-03-01', subject: 'Hindi', time: '9:00 am to 12:00 noon', note: 'Both classes' },
        { date: '2028-03-03', subject: 'Biology or Computer science', time: '9:00 am to 12:00 noon', note: 'Class 11 only' },
        { date: '2028-03-06', subject: 'Sanskrit or French', time: '9:00 am to 11:30 am', note: 'Class 9 only' }
      ],
      examNotes: ['Report at 8:30 am in full uniform. Doors close at 8:50 am.', 'Carry your admit card and two blue pens. Nothing else is allowed on the desk.', 'Results are shared on 28 March 2028 at the parent-teacher meeting.'] }),
    tpl('after-school', 'After-school routine', 'In a design style', 'Warm paper and big steps to tick', 'routine', {
      look: 'paper', accent: '#A4532A', orientation: 'portrait', corners: 'round', headStyle: 'band', title: 'Ayaan\'s afternoon', school: '', subline: 'Every school day', footer: 'Five ticks and we read an extra story tonight.', size: 12,
      routine: [{ time: '2:30 pm', activity: 'Home, wash hands and change' }, { time: '2:45 pm', activity: 'Lunch with Nani' }, { time: '3:30 pm', activity: 'Rest or quiet reading' },
        { time: '4:30 pm', activity: 'Homework at the desk' }, { time: '5:15 pm', activity: 'Cycle in the park' }, { time: '6:30 pm', activity: 'Help lay the table' }, { time: '7:00 pm', activity: 'Dinner and a chat about the day' }] }),
    tpl('blank-grid', 'Blank grid', 'Blank', 'Print it and fill it in by hand', 'class', {
      accent: '#16131C', title: 'My timetable', school: '', subline: 'Name ______________________________\nClass ____________', footer: '', showKey: false, showTimes: false, inkSave: true, headStyle: 'plain', corners: 'square',
      periods: [per('1'), per('2'), per('3'), per('Break', '', '', true), per('4'), per('5'), per('6'), per('Lunch', '', '', true), per('7'), per('8')],
      days: MON_SAT.map(function (n) { return { name: n, cells: [] }; }) })
  ];

  /* ---------- the grid editor (a custom control): one small box for every period of every day ---------- */
  function mountEditor(host, api) {
    var doc = host.ownerDocument, wrap = M.el('div', 'tt-ed'), sig = null, inputs = [];
    host.appendChild(wrap);
    function teaching(s) { return (s.periods || []).filter(function (p) { return !p.isBreak; }); }
    function signature(s) { return s.kind + '\n' + (s.days || []).map(function (d) { return d.name; }).join('\u0001') + '\n' + teaching(s).map(function (p) { return p.name + '\u0002' + timeText(p); }).join('\u0001'); }
    function hint(s) {
      return s.kind === 'teacher' ? 'Type the class, then a slash and the room: 7B / Room 12. Leave a box empty for a free period.'
        : s.kind === 'room' ? 'Type the class, then a slash and the teacher: 7B / Mr Iyer. Leave a box empty when the room is free.'
          : s.kind === 'study' ? 'Type the subject, then a slash and what to do: Maths / Algebra practice.'
            : 'Type the subject, then a slash and the teacher, then the room: Science / Ms Nair / Lab 2. Only the subject is needed.';
    }
    function send(inp, final) {
      var s = api.spec(), days = M.clone(s.days || []), d = +inp.getAttribute('data-d'), t = +inp.getAttribute('data-t');
      if (!days[d]) return;
      var cells = (days[d].cells || []).slice();
      while (cells.length <= t) cells.push('');
      cells[t] = inp.value;
      days[d].cells = cells;
      api.set({ days: days }, final);
    }
    function move(inp, dd, dt) {
      var d = +inp.getAttribute('data-d') + dd, t = +inp.getAttribute('data-t') + dt;
      for (var i = 0; i < inputs.length; i++) if (+inputs[i].getAttribute('data-d') === d && +inputs[i].getAttribute('data-t') === t) { inputs[i].focus(); inputs[i].select(); return true; }
      return false;
    }
    function build(s) {
      sig = signature(s);
      wrap.textContent = '';
      inputs = [];
      var T = teaching(s), days = s.days || [];
      if (!T.length || !days.length) { wrap.appendChild(M.el('p', 'tt-ed-note', 'Add days and periods first. Then fill in the week here.')); return; }
      wrap.appendChild(M.el('p', 'tt-ed-note', hint(s)));
      var scroll = M.el('div', 'tt-ed-scroll'), table = M.el('table', 'tt-ed-table'), thead = M.el('thead'), tr = M.el('tr'), tbody = M.el('tbody');
      scroll.setAttribute('tabindex', '-1');
      var corner = M.el('th', 'tt-ed-corner', s.kind === 'study' ? 'Time slot' : 'Period'); corner.setAttribute('scope', 'col'); tr.appendChild(corner);
      days.forEach(function (d, di) { var th = M.el('th', '', trim(d.name) || 'Day ' + (di + 1)); th.setAttribute('scope', 'col'); tr.appendChild(th); });
      thead.appendChild(tr); table.appendChild(thead);
      T.forEach(function (p, ti) {
        var row = M.el('tr'), th = M.el('th', 'tt-ed-per'), pname = trim(p.name) || String(ti + 1);
        th.setAttribute('scope', 'row');
        th.appendChild(M.el('span', 'tt-ed-pn', pname));
        if (timeText(p)) th.appendChild(M.el('span', 'tt-ed-pt', timeText(p)));
        row.appendChild(th);
        days.forEach(function (d, di) {
          var td = M.el('td'), inp = M.el('input', 'tt-ed-in');
          inp.type = 'text'; inp.maxLength = 200; inp.autocomplete = 'off';
          inp.value = (d.cells && d.cells[ti]) || '';
          inp.setAttribute('data-d', String(di)); inp.setAttribute('data-t', String(ti));
          inp.setAttribute('aria-label', (trim(d.name) || 'Day ' + (di + 1)) + ', ' + (/^\d+$/.test(pname) ? 'period ' + pname : pname));
          inp.addEventListener('input', function () { send(inp, false); });
          inp.addEventListener('change', function () { send(inp, true); });
          inp.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === 'ArrowDown') { if (move(inp, 0, 1)) e.preventDefault(); }
            else if (e.key === 'ArrowUp') { if (move(inp, 0, -1)) e.preventDefault(); }
          });
          inputs.push(inp); td.appendChild(inp); row.appendChild(td);
        });
        tbody.appendChild(row);
      });
      table.appendChild(tbody); scroll.appendChild(table); wrap.appendChild(scroll);
    }
    function sync(s) {
      inputs.forEach(function (inp) {
        if (doc.activeElement === inp) return;
        var d = (s.days || [])[+inp.getAttribute('data-d')], v = (d && d.cells && d.cells[+inp.getAttribute('data-t')]) || '';
        if (inp.value !== v) inp.value = v;
      });
    }
    build(api.spec());
    return {
      update: function (s) { s = s || api.spec(); if (signature(s) !== sig) build(s); else sync(s); },
      destroy: function () { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); inputs = []; }
    };
  }

  /* ---------- the days, in one box with quick choices (a custom control for the wizard and the settings) ---------- */
  function btnCss(b) { b.type = 'button'; b.style.cssText = 'font:inherit;min-height:44px;padding:0 14px;border-radius:10px;border:1px solid rgba(128,128,128,.45);background:transparent;color:inherit;cursor:pointer'; return b; }
  function boxCss(el) { el.style.cssText = 'box-sizing:border-box;width:100%;min-width:0;font:inherit;font-size:16px;padding:8px 10px;min-height:44px;border-radius:8px;border:1px solid rgba(128,128,128,.45);background:transparent;color:inherit'; return el; }
  function setDays(api, names, final) {
    var s = api.spec(), old = s.days || [];
    api.set({ days: names.map(function (n, i) { return { name: n, cells: old[i] ? old[i].cells.slice() : [] }; }) }, final);
  }
  function mountDays(host, api) {
    var d = host.ownerDocument, wrap = M.el('div', 'tt-ed'), id = 'tt-days-' + M.hash(String(host.childNodes.length) + 'd');
    wrap.style.cssText = 'display:flex;flex-direction:column;gap:8px;min-width:0';
    var bar = M.el('div', ''); bar.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px';
    [['Monday to Friday', MON_FRI], ['Monday to Saturday', MON_SAT], ['Every day', MON_SUN]].forEach(function (o) {
      var b = btnCss(M.el('button', '', o[0]));
      b.addEventListener('click', function () { setDays(api, o[1].slice(), true); ta.value = o[1].join('\n'); });
      bar.appendChild(b);
    });
    var lab = M.el('label', '', 'One day on each line'); lab.setAttribute('for', id); lab.style.fontWeight = '600';
    var ta = boxCss(M.el('textarea', '')); ta.id = id; ta.rows = 6; ta.spellcheck = false; ta.style.resize = 'vertical';
    function names() { return ta.value.split(/\r?\n/).map(trim).filter(Boolean).slice(0, 14); }
    ta.value = (api.spec().days || []).map(function (x) { return x.name; }).join('\n');
    ta.addEventListener('input', function () { setDays(api, names(), false); });
    ta.addEventListener('change', function () { setDays(api, names(), true); });
    var note = M.el('p', 'tt-ed-note', 'What is already typed for a day stays with it.');
    wrap.appendChild(bar); wrap.appendChild(lab); wrap.appendChild(ta); wrap.appendChild(note);
    host.appendChild(wrap);
    return {
      update: function (s) { s = s || api.spec(); if (d.activeElement === ta) return; var v = (s.days || []).map(function (x) { return x.name; }).join('\n'); if (v !== names().join('\n')) ta.value = v; },
      destroy: function () { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); }
    };
  }

  /* ---------- make the periods from a start time and a length (a custom control) ---------- */
  /* clock('8:00 am') → { m: minutes after midnight, style: 'ampm' | '24' | '12' } or null */
  function clock(t) {
    var m = /^\s*(\d{1,2})(?:[:.](\d{2}))?\s*([ap])?\.?\s*m?\.?\s*$/i.exec(String(t || ''));
    if (!m) return null;
    var h = +m[1], mi = +(m[2] || 0), ap = m[3] ? m[3].toLowerCase() : '';
    if (h > 23 || mi > 59) return null;
    if (ap === 'p' && h < 12) h += 12;
    if (ap === 'a' && h === 12) h = 0;
    return { m: h * 60 + mi, style: ap ? 'ampm' : (/^\s*0\d/.test(t) || h > 12 ? '24' : '12') };
  }
  function clockText(min, style) {
    min = ((min % 1440) + 1440) % 1440;
    var h = Math.floor(min / 60), mi = min % 60, mm2 = (mi < 10 ? '0' : '') + mi;
    if (style === '24') return (h < 10 ? '0' : '') + h + ':' + mm2;
    var h12 = h % 12 || 12;
    return h12 + ':' + mm2 + (style === 'ampm' ? (h < 12 ? ' am' : ' pm') : '');
  }
  /* makePeriods(o) → the periods: o = { start, len, count, brAfter, brLen, luAfter, luLen } */
  function makePeriods(o) {
    var c = clock(o.start) || { m: 480, style: '12' }, t = c.m, out = [], len = M.clamp(Math.round(M.num(o.len, 40)), 5, 240), n = M.clamp(Math.round(M.num(o.count, 8)), 1, 16);
    function add(name, mins, isBreak) { out.push({ name: name, start: clockText(t, c.style), end: clockText(t + mins, c.style), isBreak: isBreak }); t += mins; }
    for (var i = 1; i <= n; i++) {
      add(String(i), len, false);
      if (i < n && +o.brAfter === i && +o.brLen > 0) add('Break', M.clamp(+o.brLen, 5, 180), true);
      if (i < n && +o.luAfter === i && +o.luLen > 0) add('Lunch', M.clamp(+o.luLen, 5, 180), true);
    }
    return out;
  }
  function guessQuick(s) {
    var p = s.periods || [], T = p.filter(function (x) { return !x.isBreak; }), o = { start: '8:00', len: 40, count: T.length || 8, brAfter: 0, brLen: 20, luAfter: 0, luLen: 40 };
    if (T[0] && clock(T[0].start)) o.start = trim(T[0].start);
    if (T[0] && clock(T[0].start) && clock(T[0].end)) { var L = clock(T[0].end).m - clock(T[0].start).m; if (L > 0) o.len = L; }
    var k = 0, breaks = 0;
    p.forEach(function (x) {
      if (!x.isBreak) { k++; return; }
      var a = clock(x.start), b = clock(x.end), L2 = a && b ? b.m - a.m : 0;
      if (!breaks) { o.brAfter = k; if (L2 > 0) o.brLen = L2; } else if (breaks === 1) { o.luAfter = k; if (L2 > 0) o.luLen = L2; }
      breaks++;
    });
    return o;
  }
  function mountQuick(host, api) {
    var wrap = M.el('div', 'tt-ed'), o = guessQuick(api.spec()), uid = M.hash(String(host.childNodes.length) + 'q');
    wrap.style.cssText = 'display:flex;flex-direction:column;gap:10px;min-width:0';
    wrap.appendChild(M.el('p', 'tt-ed-note', 'Type when the day starts and how long a period is. The times are worked out for you.'));
    var grid = M.el('div', ''); grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px';
    var fields = {};
    [['start', 'First period starts', 'text', '8:00'], ['len', 'Minutes in a period', 'number', '40'], ['count', 'Periods in a day', 'number', '8'],
      ['brAfter', 'Short break after period', 'number', '3'], ['brLen', 'Short break, minutes', 'number', '20'], ['luAfter', 'Lunch after period', 'number', '6'], ['luLen', 'Lunch, minutes', 'number', '40']].forEach(function (f) {
      var cell = M.el('div', ''); cell.style.cssText = 'display:flex;flex-direction:column;gap:4px;min-width:0';
      var lab = M.el('label', '', f[1]), inp = boxCss(M.el('input', '')), id = 'tt-q-' + f[0] + '-' + uid;
      lab.setAttribute('for', id); lab.style.fontWeight = '600';
      inp.id = id; inp.type = f[2] === 'number' ? 'number' : 'text'; inp.inputMode = f[2] === 'number' ? 'numeric' : 'text'; inp.placeholder = f[3]; inp.value = String(o[f[0]]);
      if (f[2] === 'number') { inp.min = '0'; inp.max = f[0] === 'count' ? '16' : '240'; }
      fields[f[0]] = inp;
      cell.appendChild(lab); cell.appendChild(inp); grid.appendChild(cell);
    });
    wrap.appendChild(grid);
    var bar = M.el('div', ''); bar.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;align-items:center';
    var go = btnCss(M.el('button', '', 'Make the periods')), say = M.el('span', ''); say.setAttribute('role', 'status'); say.setAttribute('aria-live', 'polite');
    go.style.fontWeight = '600';
    go.addEventListener('click', function () {
      var v = {}; Object.keys(fields).forEach(function (k) { v[k] = fields[k].value; });
      if (!clock(v.start)) { say.textContent = 'Type the start like 8:00 or 8:00 am.'; fields.start.focus(); return; }
      var list = makePeriods(v);
      api.set({ periods: list }, true);
      say.textContent = 'Made ' + list.filter(function (x) { return !x.isBreak; }).length + ' periods, from ' + list[0].start + ' to ' + list[list.length - 1].end + '.';
    });
    bar.appendChild(go); bar.appendChild(say); wrap.appendChild(bar);
    host.appendChild(wrap);
    return { update: function () {}, destroy: function () { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); } };
  }

  /* ---------- a balanced week from an AI assistant (docs/MINIAPPS.md, "AI prompt and import") ----------
     The prompt gives the days, the periods and the breaks from the page, and the subjects with how many periods a week
     each needs. The reply is one line for each day: "Monday: English / Mrs Rao | Maths / Mr Mehta | ...". The reader
     also takes a table (days across or down), a JSON object, numbering, bullets and bold. */
  var DAY_WORDS = [['monday', 'mon', 'सोमवार'], ['tuesday', 'tue', 'tues', 'मंगलवार'], ['wednesday', 'wed', 'बुधवार'], ['thursday', 'thu', 'thur', 'thurs', 'गुरुवार', 'बृहस्पतिवार'], ['friday', 'fri', 'शुक्रवार'], ['saturday', 'sat', 'शनिवार'], ['sunday', 'sun', 'रविवार']];
  function dayKey(t) {
    var w = String(t || '').toLowerCase().replace(/[*_`#:.]/g, '').trim();
    for (var i = 0; i < DAY_WORDS.length; i++) if (DAY_WORDS[i].indexOf(w) >= 0) return i;
    return -1;
  }
  function freeWord(t) { return /^(free|free period|-+|–|—|none|empty|blank|x|n\/?a|\.{1,3})$/i.test(trim(t)); }
  function ttPrompt(spec, a) {
    a = a || {};
    var days = (spec.days || []).map(function (d) { return trim(d.name); }).filter(Boolean), T = (spec.periods || []).filter(function (p) { return !p.isBreak; });
    if (!days.length) days = MON_FRI.slice();
    var subj = (a.subjects || []).map(trim).filter(Boolean);
    var times = (spec.periods || []).map(function (p) { return (p.isBreak ? 'break: ' : 'period ' + trim(p.name) + ': ') + (timeText(p) || '(no time)') + (p.isBreak && trim(p.name) ? ' (' + trim(p.name) + ')' : ''); });
    var n = T.length || 8, rules = [];
    rules.push('Spread each subject across the week: no subject twice on the same day unless it is a double period.');
    if (a.doubles) rules.push('Labs, art and computer work may be double periods: the same subject in two periods next to each other, with no break between them.');
    if (a.morning) rules.push('Put the subjects that need the most concentration (such as mathematics and science) in the morning periods.');
    (a.rules || []).map(trim).filter(Boolean).forEach(function (r) { rules.push(r); });
    return 'Make a balanced weekly timetable for ' + (trim(spec.title) || 'a class') + (trim(spec.school) ? ' at ' + trim(spec.school) : '') + '.\n\n' +
      'Days: ' + days.join(', ') + '.\n' +
      'Each day has ' + n + ' teaching periods. The day runs like this (breaks are already placed, do not put anything in them):\n' + times.map(function (x) { return '- ' + x; }).join('\n') + '\n\n' +
      'Subjects and teachers, with how many periods a week each needs:\n' + (subj.length ? subj.map(function (x) { return '- ' + x; }).join('\n') : '- (list each subject here, like: Mathematics / Mr Mehta: 7)') + '\n\n' +
      'Rules:\n' + rules.map(function (r) { return '- ' + r; }).join('\n') + '\n' +
      '- Give every subject exactly the number of periods it needs. If the periods do not add up, write Free in the spare ones.\n\n' +
      'Reply with only the timetable, one line for each day, in exactly this format, with ' + n + ' entries a line separated by | and no break entries:\n' +
      days[0] + ': Subject / Teacher | Subject / Teacher | ...\n';
  }
  function splitRow(rest) {
    var r = trim(rest);
    if (r.indexOf('|') >= 0) return r.replace(/^\||\|$/g, '').split('|').map(function (x) { return x.replace(/\*\*|__|`/g, '').trim(); });
    if (r.indexOf('\t') >= 0) return r.split('\t').map(trim);
    if (r.indexOf(';') >= 0) return r.split(';').map(trim);
    return r.split(/,\s+(?=[A-Z\u0900-\u097F])/).map(trim);
  }
  /* readWeek(text) → [{ key: weekday index or -1, name, cells }] in the order found */
  function readWeek(text) {
    var src = String(text || '').replace(/\r\n?/g, '\n'), out = [];
    var fence = /```(?:json|JSON)?\s*([\s\S]*?)```/.exec(src), raw = fence ? fence[1] : src, from = raw.indexOf('{'), to = raw.lastIndexOf('}'), data = null;
    if (from >= 0 && to > from) { try { data = JSON.parse(raw.slice(from, to + 1)); } catch (e) { data = null; } }
    if (data && typeof data === 'object') {
      var obj = data.timetable && typeof data.timetable === 'object' ? data.timetable : data.days && typeof data.days === 'object' && !Array.isArray(data.days) ? data.days : data;
      if (Array.isArray(data.days)) data.days.forEach(function (d) { if (d && d.name && Array.isArray(d.periods || d.cells)) out.push({ key: dayKey(d.name), name: trim(d.name), cells: (d.periods || d.cells).map(function (c) { return trim(typeof c === 'string' ? c : c && (c.subject ? c.subject + (c.teacher ? ' / ' + c.teacher : '') : '')); }) }); });
      else Object.keys(obj).forEach(function (k) { if (Array.isArray(obj[k])) out.push({ key: dayKey(k), name: trim(k), cells: obj[k].map(function (c) { return trim(typeof c === 'string' ? c : c && c.subject ? c.subject + (c.teacher ? ' / ' + c.teacher : '') : ''); }) }); });
      if (out.length) return out;
    }
    var lines = src.split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
    /* a markdown table: is the first column the days, or the header row? */
    var table = lines.filter(function (l) { return /^\|.*\|$/.test(l) && !/^\|[\s:|-]+\|$/.test(l); }).map(function (l) { return l.replace(/^\||\|$/g, '').split('|').map(function (c) { return c.replace(/\*\*|__|`/g, '').trim(); }); });
    if (table.length >= 2) {
      var head = table[0], dayCols = head.map(dayKey);
      if (dayCols.filter(function (k) { return k >= 0; }).length >= 2) {
        head.forEach(function (h, ci) { if (dayCols[ci] < 0) return; out.push({ key: dayCols[ci], name: trim(h), cells: table.slice(1).filter(function (r) { return !/break|lunch|recess|interval/i.test(r.join(' ')) || r.slice(1).some(function (x) { return x && !/break|lunch|recess|interval/i.test(x); }); }).map(function (r) { return r[ci] || ''; }) }); });
      } else table.forEach(function (r) { var k = dayKey(r[0]); if (k >= 0) out.push({ key: k, name: trim(r[0]), cells: r.slice(1) }); });
      if (out.length) return out;
    }
    lines.forEach(function (l) {
      var b = l.replace(/^#{1,6}\s*/, '').replace(/^(?:[-*•●]|\d{1,2}[.)])\s+/, '').replace(/^\*\*([^*]+)\*\*/, '$1');
      var m = /^([^\s:：|\-–—]+(?:\s[^\s:：|\-–—]+)?)\s*[:：\-–—]\s*(.+)$/.exec(b);
      if (!m) return;
      var k = dayKey(m[1]);
      if (k < 0) return;
      out.push({ key: k, name: trim(m[1]).replace(/[*_]/g, ''), cells: splitRow(m[2]) });
    });
    return out;
  }
  function parseWeek(text, spec) {
    var found = readWeek(text), T = (spec.periods || []).filter(function (p) { return !p.isBreak; }).length, notes = [];
    if (!found.length) throw new Error('No days were found. Paste the whole answer: one line for each day, starting with the day and a colon.');
    var old = spec.days || [], days, longest = 0;
    found.forEach(function (f) {
      f.cells = f.cells.map(function (c) {
        c = c.replace(/^\d{1,2}[.)]\s+/, '').replace(/^(?:p(?:eriod)?\s*)?\d{1,2}\s*[:：]\s+/i, '').replace(/\s*\(\s*double(?: period)?\s*\)\s*$/i, '').trim();
        if (c.indexOf('/') < 0) c = c.replace(/^(.+?)\s*\(([^()]+)\)$/, '$1 / $2').replace(/^(.+?)\s+[–—-]\s+(.+)$/, '$1 / $2');
        return freeWord(c) ? '' : c.slice(0, 200);
      });
      longest = Math.max(longest, f.cells.length);
    });
    /* match the page's days by weekday, else by order */
    var used = {};
    days = old.length ? old.map(function (d, i) {
      var k = dayKey(d.name), f = null;
      found.forEach(function (x, j) { if (!f && !used[j] && k >= 0 && x.key === k) { f = x; used[j] = 1; } });
      if (!f && k < 0 && found[i] && !used[i]) { f = found[i]; used[i] = 1; }
      return { name: d.name, cells: f ? f.cells.slice(0, 20) : d.cells.slice() };
    }) : [];
    var matched = Object.keys(used).length;
    found.forEach(function (x, j) { if (!used[j] && days.length < 14) { days.push({ name: x.name, cells: x.cells.slice(0, 20) }); used[j] = 1; notes.push(x.name + ' was added as a new day.'); } });
    if (!matched && !old.length) matched = found.length;
    if (T && longest > T) notes.push('Some days have ' + longest + ' entries but the page has ' + T + ' periods: add periods to see the rest.');
    if (T && longest && longest < T) notes.push('The answer has ' + longest + ' entries a day for ' + T + ' periods: the last boxes stay empty.');
    var count = found.length, filled = 0;
    found.forEach(function (f) { f.cells.forEach(function (c) { if (c) filled++; }); });
    var patch = { days: days };
    if (!isGrid(spec)) patch.kind = 'class';
    return { patch: patch, count: count, summary: 'Found ' + count + (count === 1 ? ' day' : ' days') + ' with ' + filled + (filled === 1 ? ' lesson.' : ' lessons.'), notes: notes };
  }
  /* "Fill empty boxes only": a lesson from the reply goes only where the box is empty */
  function addWeek(spec, patch) {
    var days = (spec.days || []).map(function (d, i) {
      var p = patch.days && patch.days[i], cells = d.cells.slice();
      if (p) p.cells.forEach(function (c, t) { if (c && !trim(cells[t])) { while (cells.length <= t) cells.push(''); cells[t] = c; } });
      return { name: d.name, cells: cells };
    });
    return { days: days };
  }

  /* ---------- controls ---------- */
  function controls(s) {
    function grid(x) { return isGrid(x); }
    function exam(x) { return x.kind === 'exam'; }
    function routine(x) { return x.kind === 'routine'; }
    function study(x) { return x.kind === 'study'; }
    var cellHelp = s.kind === 'teacher' ? 'One line for each period, from the first. Write the class, a slash, then the room: 7B / Room 12.'
      : s.kind === 'room' ? 'One line for each period, from the first. Write the class, a slash, then the teacher: 7B / Mr Iyer.'
        : s.kind === 'study' ? 'One line for each time slot, from the first. Write the subject, a slash, then what to do.'
          : 'One line for each period, from the first. Write the subject, a slash, the teacher, a slash, the room. Only the subject is needed.';
    return [
      { id: 'kind', type: 'select', label: 'What to make', group: 'Content', options: Object.keys(KINDS).map(function (k) { return [k, KINDS[k].name, { preview: PIC_KIND[k], note: KINDS[k].note }]; }) },
      { id: 'title', type: 'text', label: 'Title', group: 'Content', max: 200, placeholder: 'Class 7B timetable' },
      { id: 'school', type: 'text', label: 'School or place', group: 'Content', max: 200, placeholder: 'Greenfield Public School' },
      { id: 'subline', type: 'text', label: 'Lines under the title', group: 'Content', rows: 3, max: 400, placeholder: 'With effect from 6 April 2027', help: 'The term, the class teacher or the date it starts. One on each line.' },
      { id: 'logo', type: 'image', label: 'Logo', group: 'Content', tabs: ['upload', 'samples', 'illus', 'icons', 'stickers', 'stock'] },
      { id: 'dayNames', type: 'custom', label: s.kind === 'study' ? 'Days or dates' : 'Days', group: 'Content', when: grid, mount: mountDays },
      { id: 'quick', type: 'custom', label: 'Make the periods for me', group: 'Content', when: function (x) { return grid(x) && x.kind !== 'study'; }, mount: mountQuick },
      { id: 'grid', type: 'custom', label: 'Fill in the week', group: 'Content', when: grid, mount: mountEditor },
      { id: 'periods', type: 'rows', label: s.kind === 'study' ? 'Time slots and breaks' : 'Periods and breaks', group: 'Content', when: grid, max: 20,
        addLabel: s.kind === 'study' ? 'Add a time slot' : 'Add a period', blank: { name: '', start: '', end: '', isBreak: false },
        itemLabel: function (p, i) { return (p.isBreak ? 'Break: ' : '') + (trim(p.name) || 'Period ' + (i + 1)) + (timeText(p) ? ', ' + timeText(p) : ''); },
        fields: [
          { id: 'name', type: 'text', label: 'Name', max: 60, placeholder: '1, or Lunch' },
          { id: 'start', type: 'text', label: 'Starts at', max: 20, placeholder: '8:00', help: 'Shown as you type it: 8:00, 08:00 or 8:00 am.' },
          { id: 'end', type: 'text', label: 'Ends at', max: 20, placeholder: '8:40' },
          { id: 'isBreak', type: 'toggle', label: 'This is a break', help: 'A break is one band across every day.' }
        ] },
      { id: 'days', type: 'rows', label: 'Days', group: 'Content', when: grid, max: 14, addLabel: 'Add a day', blank: { name: '', cells: [] },
        itemLabel: function (d, i) { return trim(d.name) || 'Day ' + (i + 1); },
        fields: [
          { id: 'name', type: 'text', label: 'Day', max: 60, placeholder: 'Monday' },
          { id: 'cells', type: 'lines', label: 'What happens in each period', rows: 8, max: 20, placeholder: 'English / Mrs Rao', help: cellHelp }
        ] },
      { id: 'emptyCells', type: 'action', label: 'Empty every box', group: 'Content', when: grid, help: 'Keeps the days and periods, for a grid to fill in by hand.',
        run: function (spec) { return { days: spec.days.map(function (d) { return { name: d.name, cells: [] }; }) }; } },
      { id: 'showKey', type: 'toggle', label: 'Key of subjects', group: 'Content', when: grid, help: 'A line under the grid with each colour, its subject and the teacher.' },
      { id: 'showCheck', type: 'toggle', label: 'Checklist at the side', group: 'Content', when: study },
      { id: 'checkTitle', type: 'text', label: 'Checklist heading', group: 'Content', max: 80, placeholder: 'To do this week', when: function (x) { return study(x) && x.showCheck; } },
      { id: 'checklist', type: 'lines', label: 'Checklist', group: 'Content', rows: 5, max: 24, when: function (x) { return study(x) && x.showCheck; }, help: 'One on each line. Empty lines fill the rest of the column.' },
      { id: 'exams', type: 'rows', label: 'Exams', group: 'Content', when: exam, max: 120, addLabel: 'Add an exam', blank: { date: '', subject: '', time: '', note: '' },
        itemLabel: function (x, i) { var d = M.date(x.date); return (d ? d.getDate() + ' ' + MONTHS[d.getMonth()].slice(0, 3) + ': ' : '') + (trim(x.subject) || 'Exam ' + (i + 1)); },
        fields: [
          { id: 'date', type: 'date', label: 'Date', help: 'The day of the week is worked out for you.' },
          { id: 'subject', type: 'text', label: 'Subject', max: 120, placeholder: 'Mathematics' },
          { id: 'time', type: 'text', label: 'Time', max: 60, placeholder: '9:00 am to 12:00 noon' },
          { id: 'note', type: 'text', label: 'Note', max: 160, placeholder: 'Bring a geometry box' }
        ] },
      { id: 'sortExams', type: 'action', label: 'Sort by date', group: 'Content', when: exam,
        run: function (spec) {
          var list = spec.exams.map(function (x, i) { return { x: x, i: i, d: M.date(x.date) ? x.date : '9999' }; });
          list.sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : a.i - b.i; });
          return { exams: list.map(function (o) { return o.x; }) };
        } },
      { id: 'examNotes', type: 'lines', label: 'Notes under the table', group: 'Content', when: exam, rows: 4, max: 12, help: 'One on each line. They are numbered for you.' },
      { id: 'routine', type: 'rows', label: 'Times and activities', group: 'Content', when: routine, max: 24, addLabel: 'Add a line', blank: { time: '', activity: '' },
        itemLabel: function (x, i) { return (trim(x.time) ? trim(x.time) + ': ' : '') + (trim(x.activity) || 'Line ' + (i + 1)); },
        fields: [
          { id: 'time', type: 'text', label: 'Time', max: 20, placeholder: '7:00 am' },
          { id: 'activity', type: 'text', label: 'Activity', max: 120, placeholder: 'Brush teeth and get dressed' }
        ] },
      { id: 'boxes', type: 'toggle', label: 'Tick box on each line', group: 'Content', when: routine },
      { id: 'footer', type: 'text', label: 'Note at the bottom', group: 'Content', rows: 2, max: 300, placeholder: 'Bring your PE kit on Friday' },

      { id: 'layout', type: 'select', label: 'Days run', group: 'Layout', when: grid, options: [['across', 'Across the top', { preview: PIC_LAYOUT.across }], ['down', 'Down the side', { preview: PIC_LAYOUT.down }]] },
      { id: 'merge', type: 'toggle', label: 'Join double periods', group: 'Layout', when: grid, help: 'The same words in two periods in a row become one bigger box.' },
      { id: 'showTimes', type: 'toggle', label: 'Show the times', group: 'Layout', when: grid },
      { id: 'details', type: 'toggle', label: 'Show the smaller line', group: 'Layout', when: grid, help: 'The teacher and room under each subject.' },

      { id: 'accent', type: 'color', label: 'Colour', group: 'Look', options: ['#3D4DB7', '#0F766E', '#B4233A', '#E0731D', '#6D3FC4', '#1D4E89', '#16131C'], help: 'Subject colours are worked out from this one. Black gives a sheet with no colour.' },
      { id: 'decor', type: 'select', label: 'Decoration', group: 'Look', when: function (x) { return !!x.look; }, options: [['full', 'Full'], ['quiet', 'Light'], ['none', 'None']], help: 'Light saves ink: white paper and fewer motifs.' },
      { id: 'font', type: 'font', label: 'Font', group: 'Look', options: FONTS, when: function (x) { return !x.look; } },
      { id: 'size', type: 'range', label: 'Text size', group: 'Look', min: 8, max: 16, step: 0.5, unit: 'pt' },
      { id: 'corners', type: 'select', label: 'Boxes', group: 'Look', options: [['round', 'Rounded', { preview: PIC_CORNERS.round }], ['square', 'Square', { preview: PIC_CORNERS.square }]] },
      { id: 'headStyle', type: 'select', label: 'Heading style', group: 'Look', options: [['band', 'Band', { preview: PIC_HEAD.band }], ['underline', 'Underline', { preview: PIC_HEAD.underline }], ['plain', 'Plain', { preview: PIC_HEAD.plain }]] },
      { id: 'inkSave', type: 'toggle', label: 'Save ink', group: 'Look', help: 'Outlines in place of filled colour.' },

      { id: 'paper', type: 'select', label: 'Paper', group: 'Paper', options: [['a4', 'A4'], ['letter', 'US Letter'], ['a3', 'A3']] },
      { id: 'orientation', type: 'select', label: 'Direction', group: 'Paper', options: [['landscape', 'Sideways', { icon: 'landscape' }], ['portrait', 'Upright', { icon: 'portrait' }]] }
    ];
  }

  /* ---------- drawing: shared pieces ---------- */
  function newPage(c, cls, pad) {
    var s = c.s, pads = (Array.isArray(pad) ? pad : [pad]).map(function (v) { return v * c.k; });
    var o = { cls: cls + (c.round ? ' tt-rd' : ' tt-sq') + ' tt-h' + s.headStyle.charAt(0) + (s.inkSave ? ' tt-ink' : ''), pad: pads };
    if (c.look) o.decor = c.decor;
    var pg = c.env.page(o);
    /* in a design style the page takes the style's faces (the core sets them); otherwise the chosen font */
    if (!c.look) pg.style.fontFamily = '"' + s.font + '", ' + (SERIF[s.font] ? 'var(--mp-serif)' : 'var(--mp-font)');
    pg.style.setProperty('--tt-k', String(c.k));
    pg.style.setProperty('--tt-deep', c.deep);
    pg.style.setProperty('--tt-on', M.readable(s.accent));
    pg.style.setProperty('--tt-soft', M.lighten(s.accent, 0.9));
    pg.style.setProperty('--tt-accline', M.lighten(s.accent, 0.4));
    return pg;
  }
  /* The heading. mode: 'wide' (the lines under the title sit at the right), 'stack' (under it) or 'mid' (centred). */
  function addHeader(c, pg, mode) {
    var s = c.s, el = c.env.el, lines = String(s.subline || '').split(/\n+/).map(trim).filter(Boolean), title = trim(s.title), school = trim(s.school);
    if (!title && !school && !lines.length && !c.logo) return null;
    var h = el('header', 'tt-head tt-head-' + mode);
    if (c.logo) {
      var im = el('img', 'tt-logo'), lh = 17 * c.k, lw = Math.min(40 * c.k, lh * c.logo.w / c.logo.h);
      im.alt = ''; im.src = c.logo.url; im.style.width = mm(lw); im.style.height = mm(lh);
      h.appendChild(im);
    }
    var main = el('div', 'tt-hmain'), ed = c.edit;
    if (school) { var sw = el('div', 'tt-schoolw'); sw.appendChild(ed(el('span', 'tt-school' + (c.look ? ' mp-tag' : ''), school), 'school', { max: 200 })); main.appendChild(sw); }
    if (title) main.appendChild(ed(el('div', 'tt-title', title), 'title', { max: 200 }));
    if (lines.length && mode !== 'wide') main.appendChild(ed(el('div', 'tt-subl', lines.join('  ·  ')), 'subline', { lines: true, max: 400 }));
    h.appendChild(main);
    if (lines.length && mode === 'wide') {
      var meta = el('div', 'tt-meta');
      lines.forEach(function (l) { meta.appendChild(el('div', '', l)); });
      h.appendChild(ed(meta, 'subline', { lines: true, max: 400 }));
    }
    pg.appendChild(h);
    return h;
  }
  function fitHeader(c, pg, big) {
    var t = pg.querySelector('.tt-title'), m = pg.querySelector('.tt-meta'), k = c.k;
    if (t) {
      /* measured against the cap in the stylesheet, not the node's own box: tall faces report an overflow on one line */
      var size = (big || 22) * k, low = 11 * k, cap = parseFloat(getComputedStyle(t).maxHeight) || 0;
      t.style.maxHeight = 'none';
      t.style.fontSize = pt(size);
      for (var i = 0; cap && i < 40 && size > low && t.getBoundingClientRect().height > cap + 0.5; i++) { size = Math.max(low, size * 0.94); t.style.fontSize = pt(size); }
      t.style.maxHeight = '';
    }
    if (m && M.over(m)) c.env.fit(m, 9.5 * k, 6.5 * k);
  }
  function addNote(c, pg) {
    var t = String(c.s.footer || '').trim();
    if (!t) return null;
    var n = c.edit(c.env.el('div', 'tt-note', t), 'footer', { lines: true, max: 300 });
    pg.appendChild(n);
    return n;
  }
  /* The widest of some labels, each on one line, in mm. host is mounted and carries the font size. */
  function widest(c, host, nodes) {
    var box = c.env.el('div', 'tt-measure'), w = 0;
    nodes.forEach(function (n) { if (n) box.appendChild(n); });
    host.appendChild(box);
    for (var i = 0; i < box.children.length; i++) w = Math.max(w, box.children[i].getBoundingClientRect().width);
    host.removeChild(box);
    return w / c.pxmm;
  }
  /* Keep every box's text inside it: shrink the type, then drop the smaller line, then clamp to whole lines. */
  function fitBoxes(c, list, maxPt, minPt) {
    var over = list.filter(function (n) { return M.over(n); });
    over.forEach(function (n) {
      c.env.fit(n, maxPt, minPt);
      if (!M.over(n)) return;
      var small = n.querySelector('.tt-det, .tt-ptime');
      if (small) { small.style.display = 'none'; if (!M.over(n)) return; }
      var main = n.querySelector('.tt-sub, .tt-pname') || n.firstElementChild;
      if (!main) return;
      var cs = getComputedStyle(n), lh = parseFloat(getComputedStyle(main).lineHeight) || 12;
      var room = n.clientHeight - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0);
      main.style.maxHeight = mm(Math.max(1, Math.floor(room / lh)) * lh / c.pxmm);
      main.style.overflow = 'hidden';
    });
  }
  /* timeNode(c, cls, p, i): "8:00 – 8:40" with each time on its own, so a click on the page changes just that one */
  function timeNode(c, cls, p, i, tag) {
    var el = c.env.el, n = el(tag || 'div', cls), a = trim(p.start), b = trim(p.end);
    if (a) n.appendChild(c.edit(el('span', '', a), 'periods.' + i + '.start', { max: 20 }));
    if (a && b) n.appendChild(document.createTextNode(' – '));
    if (b) n.appendChild(c.edit(el('span', '', b), 'periods.' + i + '.end', { max: 20 }));
    return n;
  }
  function paint(node, col, ink) {
    if (ink) { node.style.borderColor = col.edge; return; }
    node.style.background = col.fill;
  }

  /* ---------- the week grid (class, teacher, room, study) ---------- */
  function drawGrid(c) {
    var s = c.s, env = c.env, el = env.el, k = c.k, u = c.u;
    var land = env.paper.landscape, turned = s.layout === 'down', study = s.kind === 'study';
    var pg = newPage(c, 'tt-pg-grid' + (turned ? ' tt-turn' : ''), land ? 10 : 12);
    addHeader(c, pg, land ? 'wide' : 'stack');
    var body = env.body(pg, 'tt-body');
    addNote(c, pg);
    env.mount(pg);
    fitHeader(c, pg);
    c.pxmm = pg.getBoundingClientRect().width / env.paper.w;

    var periods = s.periods, days = s.days, D = days.length, tOf = [], T = 0;
    periods.forEach(function (p, i) { tOf[i] = p.isBreak ? -1 : T++; });
    if (!T || !D) return [pg];
    var B = periods.length - T;

    /* a colour for every subject, in the order they first appear */
    var seen = {}, order = [];
    days.forEach(function (d) {
      for (var t = 0; t < T; t++) {
        var q = parse(d.cells[t]);
        if (!q.key) continue;
        var o = seen[q.key];
        if (!o) { o = seen[q.key] = { label: q.head, more: [], col: c.pal(order.length) }; order.push(o); }
        if (q.rest[0] && o.more.indexOf(q.rest[0]) < 0) o.more.push(q.rest[0]);
      }
    });

    var key = null;
    if (s.showKey && order.length) {
      key = el('div', 'tt-key');
      order.forEach(function (o) {
        var it = el('div', 'tt-keyi'), sw = el('i', 'tt-sw');
        sw.style.borderColor = o.col.edge;
        if (!s.inkSave) sw.style.background = o.col.fill;
        it.appendChild(sw);
        it.appendChild(el('span', 'tt-keyn', o.label));
        if (o.more.length) it.appendChild(el('span', 'tt-keyt', o.more.slice(0, 3).join(', ')));
        key.appendChild(it);
      });
      body.appendChild(key);
    }
    var box = body.getBoundingClientRect(), W = box.width / c.pxmm, H = box.height / c.pxmm - 0.6;
    if (key) H -= key.getBoundingClientRect().height / c.pxmm + 3 * k;

    var main = el('div', 'tt-main');
    main.style.fontSize = pt(s.size * k);
    body.insertBefore(main, key);
    var sideW = study && s.showCheck ? Math.min(54 * u, W * 0.3) : 0, sideGap = 4 * k;
    var gridW = W - (sideW ? sideW + sideGap : 0);
    var g = c.round ? 1.1 * k : 0;
    var anyTime = s.showTimes && periods.some(function (p) { return !p.isBreak && timeText(p); });

    var grid = el('div', 'tt-grid'), cols, rows, gridH;
    if (!turned) {
      var wLab = widest(c, main, periods.map(function (p) { return p.isBreak ? null : el('div', 'tt-pname', p.name); })
        .concat(periods.map(function (p) { return !p.isBreak && s.showTimes && timeText(p) ? el('div', 'tt-ptime', timeText(p)) : null; })));
      var colW = M.clamp(wLab + 5 * u, 12 * u, Math.min(40 * u, gridW * 0.24));
      var headH = 9.5 * u, avail = H - headH - g * periods.length;
      var breakH = Math.min(7.5 * u, avail / (T + B)), perH = (avail - B * breakH) / T;
      if (perH < breakH) perH = breakH = avail / (T + B);
      perH = Math.max(2, Math.min(perH, 46 * u)); breakH = Math.max(2, breakH);
      cols = mm(colW) + ' repeat(' + D + ', minmax(0, 1fr))';
      rows = [headH].concat(periods.map(function (p) { return p.isBreak ? breakH : perH; }));
    } else {
      var wDay = widest(c, main, days.map(function (d) { return el('div', 'tt-dname', d.name); }));
      var dayW = M.clamp(wDay + 6 * u, 13 * u, Math.min(40 * u, gridW * 0.2));
      var topH = (anyTime ? 13 : 9.5) * u;
      var rowH = Math.max(2, Math.min((H - topH - g * D) / D, 40 * u));
      cols = mm(dayW) + ' ' + periods.map(function (p) { return p.isBreak ? mm(8 * u) : 'minmax(0, 1fr)'; }).join(' ');
      rows = [topH]; for (var r = 0; r < D; r++) rows.push(rowH);
    }
    gridH = rows.reduce(function (a, b) { return a + b; }, 0) + g * (rows.length - 1);
    grid.style.gridTemplateColumns = cols;
    grid.style.gridTemplateRows = rows.map(mm).join(' ');
    function place(node, row, col, rs, cs) {
      node.style.gridRow = row + ' / span ' + (rs || 1);
      node.style.gridColumn = col + ' / span ' + (cs || 1);
      grid.appendChild(node);
      return node;
    }

    var heads = [], cells = [];
    place(el('div', 'tt-corner'), 1, 1);
    days.forEach(function (d, di) {
      var h = el('div', 'tt-dayh');
      h.appendChild(c.edit(el('div', 'tt-dname', d.name), 'days.' + di + '.name', { max: 60 }));
      heads.push(turned ? place(h, di + 2, 1) : place(h, 1, di + 2));
    });
    periods.forEach(function (p, i) {
      if (p.isBreak) {
        var b = el('div', 'tt-break');
        b.appendChild(c.edit(el('span', 'tt-bname', p.name), 'periods.' + i + '.name', { max: 60 }));
        if (s.showTimes && timeText(p)) b.appendChild(timeNode(c, 'tt-btime', p, i, 'span'));
        if (turned) place(b, 1, i + 2, D + 1, 1); else place(b, i + 2, 1, 1, D + 1);
        return;
      }
      var h = el('div', 'tt-ph');
      h.appendChild(c.edit(el('div', 'tt-pname', p.name), 'periods.' + i + '.name', { max: 60 }));
      if (s.showTimes && timeText(p)) h.appendChild(timeNode(c, 'tt-ptime', p, i));
      heads.push(turned ? place(h, 1, i + 2) : place(h, i + 2, 1));
    });
    days.forEach(function (d, di) {
      var run = null;
      periods.forEach(function (p, i) {
        if (p.isBreak) { run = null; return; }
        var text = trim(d.cells[tOf[i]]);
        if (s.merge && run && text && run.text === text) {
          run.span++;
          if (turned) run.node.style.gridColumn = (run.i + 2) + ' / span ' + run.span; else run.node.style.gridRow = (run.i + 2) + ' / span ' + run.span;
          return;
        }
        var cell = el('div', 'tt-cell' + (text ? '' : ' tt-empty')), path = 'days.' + di + '.cells.' + tOf[i];
        if (!text) c.edit(cell, path, { max: 200 });
        if (text) {
          var q = parse(text), o = seen[q.key];
          if (o) {
            paint(cell, o.col, s.inkSave);
            if (s.inkSave && !c.round) { var tab = el('i', 'tt-tab'); tab.style.background = o.col.edge; cell.appendChild(tab); }
          }
          cell.appendChild(c.edit(el('div', 'tt-sub', q.head), path, { max: 200 }));
          if (s.details && q.rest.length) cell.appendChild(c.edit(el('div', 'tt-det', q.rest.join(' · ')), path, { max: 200 }));
        }
        run = { text: text, i: i, span: 1, node: cell };
        if (turned) place(cell, di + 2, i + 2); else place(cell, i + 2, di + 2);
        cells.push(cell);
      });
    });
    main.style.height = mm(gridH + (c.round ? 0 : 0.3));
    main.appendChild(grid);

    if (sideW) {
      var side = el('div', 'tt-side'), used = 5 * k;
      side.style.width = mm(sideW);
      side.style.marginLeft = mm(sideGap);
      main.appendChild(side);
      if (trim(s.checkTitle)) { var st = c.edit(el('div', 'tt-sidet', trim(s.checkTitle)), 'checkTitle', { max: 80 }); side.appendChild(st); used += st.getBoundingClientRect().height / c.pxmm + 1.5 * k; }
      var itemH = 10 * u, n = Math.max(0, Math.floor((gridH - used - 0.4) / itemH)), todo = [];
      s.checklist.forEach(function (t, ti) { if (trim(t)) todo.push({ t: trim(t), i: ti }); });
      for (var x = 0; x < n; x++) {
        var it = el('div', 'tt-chk');
        it.style.height = mm(itemH);
        it.appendChild(el('i', 'tt-tick'));
        it.appendChild(todo[x] && todo[x].t === s.checklist[todo[x].i] ? c.edit(el('span', 'tt-chkt', todo[x].t), 'checklist.' + todo[x].i, { max: 200 }) : el('span', 'tt-chkt', todo[x] ? todo[x].t : ''));
        side.appendChild(it);
      }
    }

    var max = s.size * k, min = Math.max(6.5, s.size * 0.6) * k;
    fitBoxes(c, heads, max, min);
    fitBoxes(c, cells, max, min);
    return [pg];
  }

  /* ---------- the exam date sheet ---------- */
  function drawExam(c) {
    var s = c.s, env = c.env, el = env.el, k = c.k, land = env.paper.landscape;
    var pad = land ? [11, 13, 8, 13] : [14, 15, 9, 15];
    var list = s.exams.map(function (x) {
      var d = M.date(x.date);
      return { key: d ? x.date : '', date: d ? d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear() : '', day: d ? WEEK[d.getDay()] : '', subject: trim(x.subject), time: trim(x.time), note: trim(x.note) };
    });
    var hasNote = list.some(function (x) { return x.note; }), hasTime = list.some(function (x) { return x.time; });

    /* column widths from the widest date, day and time, measured on a spare page */
    var probe = newPage(c, 'tt-pg-exam', pad), pb = env.body(probe, 'tt-xbody');
    env.mount(probe);
    pb.style.fontSize = pt(s.size * k);
    c.pxmm = probe.getBoundingClientRect().width / env.paper.w;
    var W = pb.getBoundingClientRect().width / c.pxmm;
    var wDate = widest(c, pb, list.map(function (x) { return el('div', 'tt-xdate', x.date); }).concat([el('div', 'tt-xhl', 'Date')]));
    var wDay = widest(c, pb, list.map(function (x) { return el('div', 'tt-xday', x.day); }).concat([el('div', 'tt-xhl', 'Day')]));
    var wTime = hasTime ? widest(c, pb, list.map(function (x) { return el('div', 'tt-xtime', x.time); }).concat([el('div', 'tt-xhl', 'Time')])) : 0;
    if (probe.parentNode) probe.parentNode.removeChild(probe);
    var gap = 5 * k, inner = W - 6 * k;
    var cols = [mm(Math.min(wDate + 1, inner * 0.24)), mm(Math.min(wDay + 1, inner * 0.18)), 'minmax(0, 1fr)'];
    var heads = ['Date', 'Day', 'Subject'];
    if (hasTime) { cols.push(mm(Math.min(wTime + 1, inner * 0.27))); heads.push('Time'); }
    if (hasNote) { cols.push('minmax(0, 1.15fr)'); heads.push('Note'); }
    cols = cols.join(' ');

    var blocks = [];
    list.forEach(function (x, i) {
      var row = el('div', 'tt-xrow'), same = i > 0 && x.key && list[i - 1].key === x.key;
      if (same) row.className += ' tt-xsame';
      row.style.gridTemplateColumns = cols;
      row.style.columnGap = mm(gap);
      row.appendChild(el('div', 'tt-xc tt-xdate', same ? '' : x.date));
      row.appendChild(el('div', 'tt-xc tt-xday', same ? '' : x.day));
      var raw = s.exams[i];
      row.appendChild(x.subject === raw.subject ? c.edit(el('div', 'tt-xc tt-xsub', x.subject), 'exams.' + i + '.subject', { max: 120 }) : el('div', 'tt-xc tt-xsub', x.subject));
      if (hasTime) row.appendChild(x.time === raw.time ? c.edit(el('div', 'tt-xc tt-xtime', x.time), 'exams.' + i + '.time', { max: 60 }) : el('div', 'tt-xc tt-xtime', x.time));
      if (hasNote) row.appendChild(x.note === raw.note ? c.edit(el('div', 'tt-xc tt-xnote', x.note), 'exams.' + i + '.note', { max: 160 }) : el('div', 'tt-xc tt-xnote', x.note));
      blocks.push(row);
    });
    var notes = [];
    s.examNotes.forEach(function (t, ni) { if (trim(t)) notes.push({ t: trim(t), i: ni }); });
    if (notes.length) {
      var nh = el('div', 'tt-xnh', 'Notes'); nh.setAttribute('data-keep-next', ''); blocks.push(nh);
      notes.forEach(function (o, i) {
        var n = el('div', 'tt-xn');
        n.appendChild(el('span', 'tt-xnn', (i + 1) + '.'));
        n.appendChild(o.t === s.examNotes[o.i] ? c.edit(el('span', 'tt-xnt', o.t), 'examNotes.' + o.i, { max: 300 }) : el('span', 'tt-xnt', o.t));
        blocks.push(n);
      });
    }
    var pages = env.flow({ blocks: blocks, make: function (n) {
      var pg = newPage(c, 'tt-pg-exam', pad);
      if (n === 0) addHeader(c, pg, land ? 'wide' : 'stack');
      var xh = el('div', 'tt-xhead');
      xh.style.gridTemplateColumns = cols; xh.style.columnGap = mm(gap); xh.style.fontSize = pt(s.size * k);
      heads.forEach(function (t) { xh.appendChild(el('div', 'tt-xhl', t)); });
      pg.appendChild(xh);
      var body = env.body(pg, 'tt-xbody');
      body.style.fontSize = pt(s.size * k);
      pg.appendChild(el('div', 'mp-foot'));
      env.mount(pg);
      if (n === 0) fitHeader(c, pg);
      return { page: pg, body: body };
    } });
    var foot = trim(s.footer);
    pages.forEach(function (pg, i) {
      var f = pg.querySelector('.mp-foot');
      f.appendChild(foot && foot === s.footer ? c.edit(el('span', '', foot), 'footer', { lines: true, max: 300 }) : el('span', '', foot));
      f.appendChild(el('span', '', pages.length > 1 ? 'Page ' + (i + 1) + ' of ' + pages.length : ''));
    });
    return pages;
  }

  /* ---------- a child's daily routine ---------- */
  function drawRoutine(c) {
    var s = c.s, env = c.env, el = env.el, k = c.k, u = c.u, land = env.paper.landscape;
    var pg = newPage(c, 'tt-pg-routine', land ? 12 : 15);
    addHeader(c, pg, 'mid');
    var body = env.body(pg, 'tt-rbody');
    addNote(c, pg);
    env.mount(pg);
    fitHeader(c, pg, 30);
    c.pxmm = pg.getBoundingClientRect().width / env.paper.w;
    var list = s.routine, n = list.length;
    if (!n) return [pg];
    var box = body.getBoundingClientRect(), W = box.width / c.pxmm, H = box.height / c.pxmm - 0.6;
    var g = (c.round ? 2.2 : 1.2) * k;
    var rowH = Math.max(3, Math.min((H - g * (n - 1)) / n, 27 * u));
    var actPt = Math.max(7, Math.min(s.size * 1.7 * k, rowH * 2.835 * 0.44)), timePt = actPt * 0.74;
    var anyTime = list.some(function (x) { return trim(x.time); });
    body.style.fontSize = pt(actPt);
    var probe = list.map(function (x, i) { var t = el('div', 'tt-rtime', anyTime ? trim(x.time) : String(i + 1)); t.style.fontSize = pt(timePt); return t; });
    var pillPad = rowH * 0.5;
    var timeW = M.clamp(widest(c, body, probe) + pillPad, Math.min(rowH * 1.1, W * 0.2), W * 0.36);
    var tick = s.boxes ? M.clamp(rowH * 0.46, 3, 11 * u) : 0;
    list.forEach(function (x, i) {
      var col = c.pal(i), row = el('div', 'tt-rrow');
      row.style.height = mm(rowH);
      if (i) row.style.marginTop = mm(g);
      row.style.gridTemplateColumns = mm(timeW) + ' minmax(0, 1fr)' + (tick ? ' ' + mm(tick + rowH * 0.36) : '');
      paint(row, col, s.inkSave);
      var t = el('div', 'tt-rtime', anyTime ? trim(x.time) : String(i + 1));
      if (anyTime && trim(x.time) === x.time && x.time) c.edit(t, 'routine.' + i + '.time', { max: 20 });
      t.style.fontSize = pt(timePt); t.style.color = col.deep;
      row.appendChild(t);
      var a = el('div', 'tt-ract');
      a.appendChild(c.edit(el('div', 'tt-sub', trim(x.activity)), 'routine.' + i + '.activity', { max: 120 }));
      row.appendChild(a);
      if (tick) { var b = el('i', 'tt-rbox'); b.style.width = b.style.height = mm(tick); b.style.borderColor = col.edge; row.appendChild(b); }
      body.appendChild(row);
    });
    var acts = [].slice.call(body.querySelectorAll('.tt-ract')), times = [].slice.call(body.querySelectorAll('.tt-rtime'));
    fitBoxes(c, acts, actPt, Math.min(actPt, 7.5 * k));
    times.forEach(function (t) { if (M.over(t)) env.fit(t, timePt, Math.min(timePt, 6.5 * k)); });
    return [pg];
  }

  function draw(s, env, logo) {
    var k = env.paper.id === 'a3' ? 1.4 : 1;
    var look = env.look || null;
    var c = { s: s, env: env, k: k, u: k * M.clamp(s.size / 11, 0.82, 1.4), round: s.corners !== 'square', pal: palette(s.accent), deep: deepOf(s.accent), logo: logo, pxmm: 96 / 25.4,
      look: look, decor: look ? (s.inkSave && s.decor === 'full' ? 'quiet' : s.decor) : null, edit: env.edit || function (n) { return n; } };
    if (s.kind === 'exam') return drawExam(c);
    if (s.kind === 'routine') return drawRoutine(c);
    return drawGrid(c);
  }
  /* The logo's shape is needed before the heading is measured, so the picture is loaded first. */
  function loadLogo(url) {
    return new Promise(function (resolve) {
      var im = new Image(), done = false;
      function end(ok) { if (done) return; done = true; resolve(ok && im.naturalWidth && im.naturalHeight ? { url: url, w: im.naturalWidth, h: im.naturalHeight } : null); }
      im.onload = function () { end(true); };
      im.onerror = function () { end(false); };
      setTimeout(function () { end(false); }, 5000);
      im.src = url;
    });
  }

  M.define({
    id: 'timetable',
    css: 'assets/css/mini/timetable.css',
    defaults: DEFAULTS,
    shapes: { periods: { name: '', start: '', end: '', isBreak: false }, days: { name: '', cells: [] }, exams: { date: '', subject: '', time: '', note: '' }, routine: { time: '', activity: '' } },
    maxItems: { periods: 20, days: 14, 'days[].cells': 20, exams: 120, examNotes: 12, checklist: 24, routine: 24 },
    maxPages: 12,
    fonts: function (s) { return (ONE_WEIGHT[s.font] ? [[s.font, 400]] : [[s.font, 400], [s.font, 700]]).concat(M.lookFonts(s)); },
    /* Styles that suit a sheet pinned on a wall or a fridge: calm ones for a senior class or college, bright ones for
       the young. Marble, comic or origami would crowd a grid of forty boxes. */
    styles: ['minimal', 'editorial', 'colour-pop', 'notebook', 'paper', 'gradient'],
    onLook: function (spec, style) {
      if (!style) return null;
      var o = { minimal: { corners: 'square', headStyle: 'underline' }, editorial: { corners: 'square', headStyle: 'underline' }, 'colour-pop': { corners: 'round', headStyle: 'band' },
        notebook: { corners: 'round', headStyle: 'plain' }, paper: { corners: 'round', headStyle: 'band' }, gradient: { corners: 'round', headStyle: 'band' } }[style.id] || {};
      o.inkSave = false;
      return o;
    },
    profile: { school: 'name', logo: 'logo', accent: 'accent' },
    wizard: [
      { id: 'school', kind: 'profile', title: 'Your school', note: 'Type your school\'s details once. Every timetable, and every other maker, fills them in from now on.' },
      { id: 'start', kind: 'template', title: 'Pick a starting point', note: 'A class week, a teacher\'s week, an exam date sheet or a child\'s routine. Everything on it can be changed next.' },
      { id: 'style', kind: 'style', title: 'Choose a design style', ids: ['decor'], note: 'Calm styles suit a senior class or college; the bright ones make a young class\'s timetable cheerful on the wall.' },
      { id: 'about', kind: 'controls', title: 'What it is and who it is for', ids: ['kind', 'title', 'school', 'subline', 'logo'], note: 'These words go at the top of the sheet. You can also click them on the page.' },
      { id: 'when', kind: 'controls', title: 'Days and times', ids: ['dayNames', 'quick', 'periods', 'layout', 'showTimes', 'exams', 'sortExams', 'routine', 'boxes'], note: 'Choose the days, then make the periods from a start time, with the breaks where they fall. A date sheet lists each exam with its date.' },
      { id: 'ai', kind: 'import', title: 'Plan a balanced week with an AI assistant', note: 'List the subjects and how many periods each needs. ChatGPT, Gemini or Grok spreads them across the week; paste the answer back here. Check it before you print.' },
      { id: 'what', kind: 'controls', title: 'Subjects and teachers', ids: ['grid', 'details', 'merge', 'showKey', 'showCheck', 'checkTitle', 'checklist', 'examNotes', 'footer'], note: 'Type each box as Subject / Teacher. A click on a box on the page changes it too.' },
      { id: 'extras', kind: 'elements', title: 'Add a logo, a picture or a sticker', note: 'A sticker or an illustration brightens a young class\'s timetable. A QR code can link to the online version.' },
      { id: 'done', kind: 'review', title: 'Print or download', note: 'Print it for the classroom wall, or save a PDF to share with parents.' }
    ],
    ai: {
      name: 'days',
      label: 'Plan the week with ChatGPT or Gemini',
      addLabel: 'Fill empty boxes only',
      replaceLabel: 'Use this timetable',
      ask: [
        { id: 'subjects', type: 'lines', label: 'Subjects, teachers and periods a week', rows: 8, placeholder: 'Mathematics / Mr Mehta: 7', value: ['English / Mrs Rao: 6', 'Mathematics / Mr Mehta: 7', 'Science / Ms Nair: 6', 'Social studies / Mr Thomas: 5', 'Hindi / Mrs Sharma: 5', 'Computer / Mr Iyer: 2', 'PE / Mr Khan: 2', 'Art / Ms Das: 2', 'Music / Mrs Bose: 1', 'Library / Ms George: 1', 'French / Ms Fernandes: 3'] },
        { id: 'doubles', type: 'toggle', label: 'Allow double periods for labs and art', value: true },
        { id: 'morning', type: 'toggle', label: 'Hard subjects in the morning', value: true },
        { id: 'rules', type: 'lines', label: 'Anything else (optional)', rows: 3, placeholder: 'No PE in the last period on Friday', value: [] }
      ],
      prompt: ttPrompt,
      parse: parseWeek,
      add: addWeek,
      example: 'Monday: English / Mrs Rao | Mathematics / Mr Mehta | Science / Ms Nair | Social studies / Mr Thomas | Hindi / Mrs Sharma | French / Ms Fernandes | Computer / Mr Iyer | Computer / Mr Iyer\n' +
        'Tuesday: Mathematics / Mr Mehta | English / Mrs Rao | Hindi / Mrs Sharma | Science / Ms Nair | Science / Ms Nair | Social studies / Mr Thomas | PE / Mr Khan | Library / Ms George\n' +
        'Wednesday: Science / Ms Nair | Mathematics / Mr Mehta | English / Mrs Rao | French / Ms Fernandes | Social studies / Mr Thomas | Hindi / Mrs Sharma | Art / Ms Das | Art / Ms Das\n' +
        'Thursday: English / Mrs Rao | Science / Ms Nair | Mathematics / Mr Mehta | Hindi / Mrs Sharma | French / Ms Fernandes | Social studies / Mr Thomas | Music / Mrs Bose | Mathematics / Mr Mehta\n' +
        'Friday: Mathematics / Mr Mehta | Social studies / Mr Thomas | English / Mrs Rao | Science / Ms Nair | Hindi / Mrs Sharma | Mathematics / Mr Mehta | PE / Mr Khan | English / Mrs Rao'
    },
    templates: TEMPLATES,
    controls: controls,
    _test: { readWeek: readWeek, parseWeek: parseWeek, ttPrompt: ttPrompt, addWeek: addWeek, makePeriods: makePeriods, clock: clock },
    clean: function (s) {
      if (FONTS.indexOf(s.font) < 0) s.font = DEFAULTS.font;
      if (!KINDS[s.kind]) s.kind = DEFAULTS.kind;
      /* Choosing another kind turns the paper the way that kind reads best (grids sideways, lists upright). After that
         the Direction control is the person's own choice again. */
      if (s.madeFor !== s.kind) { s.orientation = KINDS[s.kind].land ? 'landscape' : 'portrait'; s.madeFor = s.kind; }
      /* every box of the week exists, so an empty one can be typed in on the page */
      var T = s.periods.filter(function (p) { return !p.isBreak; }).length;
      s.days.forEach(function (d) { while (d.cells.length < T && d.cells.length < 20) d.cells.push(''); });
      return s;
    },
    title: function (s) { return trim(s.title) || KINDS[s.kind] && KINDS[s.kind].name || 'Timetable'; },
    render: function (s, env) {
      var url = s.logo ? env.image(s.logo) : null;
      if (!url) return draw(s, env, null);
      return loadLogo(url).then(function (logo) { return draw(s, env, logo); });
    }
  });
})();
