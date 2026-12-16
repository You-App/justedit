/* JustEdit mini app: question paper maker (docs/MINIAPPS.md).
   A test or exam paper from a list of sections and questions: a heading block, numbered questions with a marks column,
   multiple choice, fill in the blank, true or false, match the following, passages and OR alternatives; up to four
   shuffled sets and an answer key. The heading and the questions are flowed block by block, so any length of text stays
   on its pages. No network, nothing leaves the device. ES2018. */
(function () {
  'use strict';
  var M = window.LE && window.LE.mini;
  if (!M) return;
  var doc = document, PX = 96 / 25.4;

  /* ---------- the words printed on the paper ---------- */
  var WORDS = {
    en: { time: 'Time allowed', marks: 'Maximum marks', klass: 'Class', subject: 'Subject', date: 'Date', code: 'Paper code', set: 'Set', name: 'Name', roll: 'Roll no.', section: 'Section', score: 'Marks obtained', instr: 'General instructions', or: 'OR', pto: 'P.T.O.', mark1: 'mark', markN: 'marks', yes: 'True', no: 'False', colA: 'Column A', colB: 'Column B', key: 'Answer key', total: 'Total', q: 'Q', page: function (n, of) { return 'Page ' + n + ' of ' + of; } },
    hi: { time: 'निर्धारित समय', marks: 'पूर्णांक', klass: 'कक्षा', subject: 'विषय', date: 'दिनांक', code: 'प्रश्न-पत्र कोड', set: 'सेट', name: 'नाम', roll: 'अनुक्रमांक', section: 'वर्ग', score: 'प्राप्तांक', instr: 'सामान्य निर्देश', or: 'अथवा', pto: 'कृ.पृ.उ.', mark1: 'अंक', markN: 'अंक', yes: 'सही', no: 'गलत', colA: 'स्तंभ क', colB: 'स्तंभ ख', key: 'उत्तर कुंजी', total: 'कुल', q: 'प्र.', page: function (n, of) { return 'पृष्ठ ' + n + ' / ' + of; } }
  };
  var TYPES = [['mcq', 'Multiple choice'], ['short', 'Short answer'], ['long', 'Long answer'], ['blank', 'Fill in the blank'], ['tf', 'True or false'], ['match', 'Match the following'], ['passage', 'Passage (no number)'], ['note', 'Heading or instruction (no number)'], ['or', 'OR (another choice for the question above)']];
  var TYPE_OK = {}, TYPE_NAME = {};
  TYPES.forEach(function (t) { TYPE_OK[t[0]] = 1; TYPE_NAME[t[0]] = t[1]; });
  var FONTS = ['Tinos', 'Source Serif 4', 'PT Serif', 'Libre Baskerville', 'Noto Serif', 'Inter', 'Noto Sans', 'Atkinson Hyperlegible', 'Nunito', 'Lexend', 'Noto Serif Devanagari', 'Noto Sans Devanagari'];
  var SANS = { 'Inter': 1, 'Noto Sans': 1, 'Atkinson Hyperlegible': 1, 'Nunito': 1, 'Lexend': 1, 'Noto Sans Devanagari': 1 };
  var KA = ['क', 'ख', 'ग', 'घ', 'ङ', 'च', 'छ', 'ज', 'झ', 'ञ'];
  var ROMAN = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii', 'xiii', 'xiv', 'xv', 'xvi', 'xvii', 'xviii', 'xix', 'xx'];
  var SUB_RE = /^(\(\S{1,4}\)|[A-Za-z0-9]{1,3}\))\s+(.*)$/;
  var MK_RE = /\s+(?:\[(\d{1,3}(?:\.\d)?)\]|\((\d{1,3}(?:\.\d)?)\s*marks?\))\s*$/i;
  var PIN_RE = /^(all|none|both|neither)\b.*\b(above|these|them)\b|^(उपरोक्त|इनमें से)/i;

  function isQ(t) { return t !== 'passage' && t !== 'note' && t !== 'or'; }
  function fmtN(n) { return Math.round(n) === n ? String(n) : String(Math.round(n * 10) / 10); }
  /* A question's text as rows: the stem, then parts such as (a), (b). A line may end with [2] for its own marks. */
  function parts(text) {
    var out = [];
    String(text || '').split('\n').forEach(function (ln) {
      ln = ln.trim();
      if (!ln) return;
      var mk = 0, m = MK_RE.exec(ln);
      if (m) { mk = Number(m[1] || m[2]) || 0; ln = ln.slice(0, m.index); }
      var sub = SUB_RE.exec(ln);
      out.push(sub ? { label: sub[1], text: sub[2], marks: mk } : { label: '', text: ln, marks: mk });
    });
    return out;
  }
  function marksOf(q) {
    if (q.marks > 0) return q.marks;
    var t = 0;
    parts(q.text).forEach(function (p) { t += p.marks; });
    return t;
  }
  function pairs(q) {
    var left = [], right = [];
    (q.options || []).forEach(function (ln, k) {
      var i = String(ln).indexOf('|'), a = (i < 0 ? String(ln) : String(ln).slice(0, i)).trim(), b = i < 0 ? '' : String(ln).slice(i + 1).trim();
      if (!a && !b) return;
      var id = left.length + right.length;
      if (a) left.push({ id: id, text: a, pair: b ? id + 1 : -1, src: k });
      if (b) right.push({ id: a ? id + 1 : id, text: b, src: k });
    });
    return { left: left, right: right };
  }
  /* sections → units: a question with its OR alternatives, or a passage or heading that carries no number */
  function build(s) {
    return s.sections.map(function (sec, si) {
      var units = [], total = 0, count = 0, each = null, same = true;
      sec.questions.forEach(function (q, qi) {
        var prev = units[units.length - 1];
        if (q.type === 'or' && prev && prev.isQ) { prev.alts.push(q); prev.altQi.push(qi); return; }
        var u = { q: q, qi: qi, si: si, alts: [], altQi: [], type: q.type === 'or' ? 'short' : q.type };
        u.isQ = isQ(u.type);
        if (u.isQ) {
          u.marks = marksOf(q); total += u.marks; count++;
          if (each === null) each = u.marks; else if (each !== u.marks) same = false;
        }
        units.push(u);
      });
      return { sec: sec, si: si, units: units, total: total, count: count, each: same && count > 1 && each > 0 ? each : 0 };
    });
  }

  /* ---------- reading questions from text ----------
     One reader serves the paste box and the answer an AI assistant gives (ChatGPT, Gemini, Grok). It reads the plain
     format the prompt asks for, and forgives what assistants really do: markdown headings, bold, bullets, numbered lists in
     any style, "**Answer:** b", answers gathered at the end, tables for match the following, code fences, a JSON block,
     stray words before and after, Windows line endings, Hindi. */
  var MAXQ = 100, MAXS = 12;
  var MK_END = /\s*(?:\[\s*(?:marks?\s*[:=]?\s*)?(\d{1,3}(?:\.\d)?)\s*(?:marks?|m|अंक)?\s*\]|\(\s*(\d{1,3}(?:\.\d)?)\s*(?:marks?|m|अंक)\s*\)|\(\s*marks?\s*[:=]?\s*(\d{1,3}(?:\.\d)?)\s*\)|\{\s*(\d{1,3}(?:\.\d)?)\s*\}|[-–—]\s*(\d{1,3}(?:\.\d)?)\s*marks?)\s*\.?$/i;
  var DEVA = '०१२३४५६७८९', HKA = 'कखगघङचछजझञ';
  function digits(t) { return String(t).replace(/[०-९]/g, function (d) { return String(DEVA.indexOf(d)); }); }
  function cutMarks(t) {
    var m = MK_END.exec(t);
    if (!m) return { text: t, marks: null };
    var v = Number(m[1] || m[2] || m[3] || m[4] || m[5]);
    return { text: t.slice(0, m.index).replace(/\s+$/, ''), marks: isFinite(v) ? v : null };
  }
  /* words → a kind of question, or '' */
  function kindOf(t) {
    t = String(t || '').toLowerCase();
    if (/multiple[\s-]*choice|\bmcqs?\b|objective|choose the (correct|right)|tick the|बहुविकल्प|सही विकल्प/.test(t)) return 'mcq';
    if (/fill|blank|रिक्त/.test(t)) return 'blank';
    if (/true|false|\bt\s*\/\s*f\b|सही\s*(या|अथवा|\/)\s*गलत|सत्य|असत्य/.test(t)) return 'tf';
    if (/\bmatch|मिलान|मिलाइए|सुमेलित/.test(t)) return 'match';
    if (/passage|comprehension|unseen|\breading\b|case[\s-]*(study|based)|source[\s-]*based|गद्यांश|अपठित/.test(t)) return 'passage';
    if (/long|essay|descriptive|in detail|दीर्घ|निबंध/.test(t)) return 'long';
    if (/very short/.test(t)) return 'short';
    if (/short|one word|one sentence|brief|लघु/.test(t)) return 'short';
    return '';
  }
  /* one line as an assistant wrote it → the plain words, and what the markdown said about it */
  function tidy(raw) {
    var s = String(raw).replace(/[​-‍﻿]/g, '').replace(/[   ]/g, ' ').replace(/\t/g, ' ').trim();
    var o = { head: false, bold: false, ital: false, text: '' };
    var m = /^#{1,6}\s*/.exec(s);
    if (m && m[0].length) { o.head = true; s = s.slice(m[0].length); }
    s = s.replace(/^>+\s?/, '').replace(/^(\d)\uFE0F?\u20E3\s*/, '$1. ').replace(/^(?:[-*+•●▪◦‣–])\s+/, '');
    s = s.replace(/^(?:[\u2600-\u27BF\u2B50\u2705]|[\uD83C-\uDBFF][\uDC00-\uDFFF])[\uFE0F\s]*/, '');
    if (/^\*\*[^*]+\*\*:?$/.test(s) || /^__[^_]+__:?$/.test(s)) o.bold = true;
    s = s.replace(/\*\*([^*]+?)\*\*/g, '$1').replace(/__([^_\s](?:[^_]*?[^_\s])?)__/g, '$1').replace(/\*\*/g, '');
    if (/^\*[^*\s][^*]*\*$/.test(s)) o.ital = true;
    s = s.replace(/(^|[\s(\[])\*([^*\s](?:[^*]*?[^*\s])?)\*(?=$|[\s).,:;!?\]])/g, '$1$2').replace(/(^|\s)_([A-Za-zऀ-ॿ][^_]*?[A-Za-z.!?ऀ-ॿ])_(?=$|[\s.,:;!?])/g, '$1$2');
    s = s.replace(/`([^`]*)`/g, '$1').replace(/\\([_*()[\]#.\-+!|>`~{}])/g, '$1');
    o.text = s.replace(/\s+/g, ' ').trim();
    return o;
  }
  function joinNote(a, b) { return a ? a.replace(/\s+$/, '') + (/[.:;!?।]$/.test(a) ? ' ' : '. ') + b : b; }
  function blanks(t) { return String(t).replace(/…{2,}|\.{5,}|_{3,}(?:\s*_{2,})*/g, '______'); }
  var CHAT = /^(i(?:'|’)?m sorry|sorry|i can(?:not|'t|’t)|as an ai|sure|certainly|of course|absolutely|great|okay|ok|here(?:'|’)?s|here is|here are|below is|below are|i hope|hope this|let me know|feel free|would you like|do you want|if you(?:'|’)?d like|good luck|best of luck|all the best|happy teaching|note to (the )?teacher|end of (the )?(question )?paper|\*\*\*|this (question )?paper|i(?:'|’)ve (made|written|created|prepared)|i have (made|written|created|prepared))\b/i;
  var META = /^(subject|class|grade|standard|std|time|time allowed|duration|maximum marks|max\.? ?marks|full marks|total marks|marks|date|name|roll(?: no\.?| number)?|board|curriculum|school|exam(?:ination)?|topic|topics|chapter|language|difficulty|level|विषय|कक्षा|समय|पूर्णांक|अधिकतम अंक|पूर्णांक)\s*[:：\-–]/i;
  var SEC_RE = /^(section|part|unit|खंड|खण्ड|भाग)\s*[-–—:.]?\s*([A-Za-z]|[IVX]{1,4}|\d{1,2}|[क-ह])(?=$|[\s:.\-–—)(])\s*[:.\-–—)]?\s*(.*)$/i;
  var QN_Q = /^(?:q(?:uestion|ues|n)?|प्रश्न|प्र)\s*\.?\s*(?:no\.?\s*)?(\d{1,3}|[०-९]{1,3})\s*[.):：\-–—]?\s*(.*)$/i;
  var QN_N = /^(\d{1,3}|[०-९]{1,3})(?:[.)](?![\d])|\s*[:：]|\s+[-–—])\s*(.*)$/;
  var QN_BARE = /^(?:q|question|प्रश्न)\s*[:.]\s*(.+)$/i;
  var OPT_RE = /^\(?([a-hA-H]|[क-ञ])\s*[).:]\s*(.+)$/;
  var ROMAN_RE = /^\(?(i{1,3}|iv|vi{0,3}|ix|x)\)\s*(.+)$/i;
  var ANS_RE = /^(?:correct\s+(?:answer|option)|ans(?:wer)?s?|key|right answer|सही उत्तर|उत्तर)\s*[:：.\-–)]\s*(.*)$/i;
  var OR_RE = /^[(\[\-–—\s*]*(?:or|अथवा)[)\]\-–—\s*]*$/i;
  var KEY_HEAD = /^(?:(?:the\s+)?answer\s*key|answers|answer sheet|marking scheme|solutions?|key|उत्तर\s*कुंजी|उत्तरमाला|उत्तर)\s*(?:\(.*\))?\s*[:：]?$/i;
  var INS_HEAD = /^(?:general\s+)?instructions?\s*(?:for (?:the )?(?:candidates?|students?|pupils?))?\s*[:：]?$|^सामान्य निर्देश\s*[:：]?$/i;
  var EXPL_RE = /^(?:explanation|reason|hint|solution|working|why|व्याख्या|हल)\s*[:：.\-–]/i;
  var PASS_RE = /^(?:(?:unseen\s+)?passage|extract|poem|गद्यांश|अपठित गद्यांश|पद्यांश)\s*(?:\d{1,2}|[A-Z])?\s*[:：.\-–]\s*(.*)$|^(?:(?:unseen\s+)?passage|गद्यांश)\s*(?:\d{1,2}|[A-Z])?$/i;
  var SEC_WORDS = /^(?:very\s+)?(?:multiple[\s-]*choice|mcqs?|objective(?:\s+type)?|fill(?:\s+in)?\s+the\s+blanks?|true\s*(?:or|\/)\s*false|match(?:\s+the)?\s+(?:following|columns?)|short(?:\s+answers?)?|long(?:\s+answers?)?|one[\s-]word(?:\s+answers?)?|answer\s+in\s+(?:brief|detail|one\s+(?:word|sentence))|case[\s-]*(?:study|based)|source[\s-]*based|assertion|reading(?:\s+comprehension)?|comprehension|grammar|writing|literature|passage(?:\s+based)?|diagram\s+based|numericals?|बहुविकल्पीय|रिक्त\s+स्थान|लघु\s+उत्तरीय|दीर्घ\s+उत्तरीय|अति\s+लघु)(?:\s+(?:type\s+)?(?:questions?|answers?|answer\s+questions?|प्रश्न))?\s*(?:\(.*\))?\s*[:：]?$/i;
  var READ_RE = /\bread (?:the |this )?(?:following |given )?(?:passage|extract|poem|text|story|paragraph|case)|पढ़कर|पढ़िए|ध्यान से पढ़/i;

  /* splits "(a) 2 (b) 4 (c) 6 (d) 8" into options; [] when the line is not a run of options */
  function optionRun(t) {
    var re = /(^|\s)\(?([a-hA-H]|[क-ञ])[).]\s*/g, m, at = [], want = 0;
    while ((m = re.exec(t))) {
      var c = m[2], k = /[क-ञ]/.test(c) ? HKA.indexOf(c) : c.toLowerCase().charCodeAt(0) - 97;
      if (k !== want) continue;
      at.push({ i: m.index + m[1].length, end: re.lastIndex });
      want++;
    }
    if (at.length < 2 || at[0].i !== 0) return [];
    return at.map(function (p, j) { return t.slice(p.end, j + 1 < at.length ? at[j + 1].i : t.length).trim(); }).filter(function (x) { return x; });
  }
  /* "1. b", "1) (b) Paddy", "Q1: True", "1-b, 2-c 3-a" → [[1, 'b'], ...] */
  function keyPairs(t) {
    var out = [], re = /(?:^|[\s,;|])(?:q\.?\s*)?(\d{1,3})\s*[.):：\-–=]\s*/gi, m, at = [];
    while ((m = re.exec(t))) at.push({ n: Number(m[1]), i: m.index, end: re.lastIndex });
    at.forEach(function (p, j) {
      var v = t.slice(p.end, j + 1 < at.length ? at[j + 1].i : t.length).replace(/^[\s,;|]+|[\s,;|]+$/g, '').trim();
      if (v) out.push([p.n, v]);
    });
    return out;
  }
  function letterIndex(c) { return /[क-ञ]/.test(c) ? HKA.indexOf(c) : String(c).toLowerCase().charCodeAt(0) - 97; }
  /* a true or false answer → 'True', 'False', 'सही', 'गलत', or '' */
  function TF(a) {
    var t = String(a || '').trim().toLowerCase();
    if (/^(true|t)(?![a-z])/.test(t)) return 'True';
    if (/^(false|f)(?![a-z])/.test(t)) return 'False';
    if (/^(सही|सत्य)/.test(t)) return 'सही';
    if (/^(गलत|ग़लत|असत्य)/.test(t)) return 'गलत';
    return '';
  }

  /* raw questions → the maker's questions, with the kind, the marks and the lines worked out */
  function finish(r, hint, each, notes) {
    var q = { type: 'short', text: '', options: [], marks: 0, lines: 0, answer: '' };
    var text = blanks(String(r.text || '').replace(/\n{3,}/g, '\n\n').trim()), opts = (r.options || []).map(function (o) { return String(o).trim(); }).filter(Boolean).slice(0, 10);
    var ans = String(r.answer || '').replace(/\s+$/, '').trim(), kind = r.kind || '';
    if (r.or) kind = kind || '';
    if (kind === 'passage' || kind === 'note') {
      q.type = kind; q.text = text.slice(0, 4000);
      return q;
    }
    var pairs = (r.pairs || []).slice(0, 12);
    if (!kind) {
      if (pairs.length) kind = 'match';
      else if (opts.length >= 2) {
        kind = opts.length === 2 && TF(opts[0]) && TF(opts[1]) ? 'tf' : 'mcq';
      } else if (/______/.test(text)) kind = 'blank';
      else if (r.tf || (hint === 'tf' && !opts.length) || (!opts.length && /^(true|false|t|f|सही|गलत|ग़लत)(?![a-z])/i.test(ans) && ans.length < 120)) kind = 'tf';
      else if (hint === 'match' && !opts.length) kind = 'short';
      else if (hint === 'long') kind = 'long';
      else kind = 'short';
    }
    if (kind === 'mcq' && opts.length < 2) kind = 'short';
    if (kind === 'match' && !pairs.length) kind = 'short';
    var marks = r.marks;
    if ((marks == null) && /\[\d{1,3}(?:\.\d)?\]\s*$/m.test(text) && /^\(\S{1,4}\)\s/m.test(text)) marks = 0;
    if (!(marks >= 0) || marks === null) {
      if (each > 0) marks = each;
      else { marks = kind === 'long' ? 5 : kind === 'short' ? 2 : kind === 'match' ? pairs.length : 1; q._dflt = true; }
    }
    if (kind === 'short' && marks >= 4 && hint !== 'short') kind = 'long';
    q.type = kind;
    q.marks = Math.round(M.clamp(marks, 0, 100) * 2) / 2;
    if (kind === 'match') { q.options = pairs.map(function (p) { return p[0] + ' | ' + p[1]; }); ans = ''; }
    else if (kind === 'mcq') {
      q.options = opts;
      var mm = /^(?:option\s*)?\(?([a-hA-H]|[क-ञ])\)?(?=$|[\s.):,-])/.exec(ans), k = -1;
      if (mm) k = letterIndex(mm[1]);
      else if (/^\d$/.test(ans)) k = Number(ans) - 1;
      else if (ans) opts.forEach(function (o, i) { if (k < 0 && o.toLowerCase().replace(/[.\s]+$/, '') === ans.toLowerCase().replace(/[.\s]+$/, '')) k = i; });
      if (r.mark >= 0) k = r.mark;
      ans = k >= 0 && k < opts.length ? String.fromCharCode(65 + k) : ans;
    } else if (kind === 'tf') {
      text = text.replace(/^(?:state\s+)?(?:whether\s+)?(?:true\s*(?:or|\/)\s*false|t\s*\/\s*f|सही\s*(?:या|अथवा|\/)\s*गलत)\s*[:：.\-–)]\s*/i, '');
      var tfa = TF(ans);
      if (tfa) { var rest = ans.replace(/^(true|false|t|f|सही|गलत|ग़लत|सत्य|असत्य)[\s.,:\-–]*/i, ''); ans = rest ? tfa + '. ' + rest.charAt(0).toUpperCase() + rest.slice(1) : tfa; }
    } else if (kind === 'blank') {
      text = text.replace(/^fill in the blanks?\s*(?:with[^:]*)?[:：.\-–]\s*/i, '');
    }
    q.text = text.slice(0, 4000);
    q.answer = ans.slice(0, 800);
    var eff = q.marks;
    if (!eff) text.split('\n').forEach(function (ln) { var pm = /\[(\d{1,3}(?:\.\d)?)\]\s*$/.exec(ln); if (pm) eff += Number(pm[1]); });
    q.lines = kind === 'long' ? (eff >= 8 ? 12 : 8) : kind === 'short' ? (eff <= 1 ? 2 : eff <= 2 ? 3 : 4) : 0;
    return q;
  }

  function fromJson(data, notes) {
    var list = data;
    if (list && !Array.isArray(list) && typeof list === 'object') list = list.paper || list.questionPaper || list.question_paper || list;
    var secs = [];
    if (list && !Array.isArray(list) && Array.isArray(list.sections)) secs = list.sections;
    else if (list && !Array.isArray(list) && Array.isArray(list.questions)) secs = [{ title: '', questions: list.questions }];
    else if (Array.isArray(list)) secs = list.length && list[0] && typeof list[0] === 'object' && Array.isArray(list[0].questions || list[0].items) ? list : [{ title: '', questions: list }];
    var raw = [];
    secs.slice(0, MAXS).forEach(function (sx) {
      if (!sx || typeof sx !== 'object') return;
      var title = String(sx.title || sx.name || sx.heading || sx.section || '').trim(), note = String(sx.note || sx.instructions || sx.instruction || sx.description || sx.subtitle || '').trim();
      var hint = kindOf(title + ' ' + note), each = Number(sx.marks_each || sx.marksEach || sx.each) || 0;
      var st = SEC_RE.exec(title);
      if (st && st[3]) { note = joinNote(st[3].replace(/^[(\s]+|[)\s]+$/g, ''), note); title = title.slice(0, title.length - st[3].length).replace(/[\s:.\-–—)]+$/, ''); }
      var out = { title: title.slice(0, 160), note: note.slice(0, 400), questions: [], hint: hint, each: each };
      raw.push(out);
      (sx.questions || sx.items || []).forEach(function (x) {
        if (out.questions.length >= MAXQ) { notes.cut = true; return; }
        if (typeof x === 'string') { out.questions.push(finish({ text: x }, hint, each, notes)); return; }
        if (!x || typeof x !== 'object') return;
        if (x.passage && typeof x.passage === 'string') out.questions.push(finish({ kind: 'passage', text: x.passage }, hint, each, notes));
        var t = String(x.type || x.kind || x.question_type || x.questionType || x.format || '').toLowerCase();
        var kind = /passage|comprehension|reading/.test(t) && !(x.options || x.choices) ? 'passage' : /note|heading|instruction/.test(t) ? 'note' : kindOf(t);
        if (/short/.test(t)) kind = 'short';
        if (/long|essay/.test(t)) kind = 'long';
        var text = String(x.text || x.question || x.q || x.prompt || x.stem || x.statement || x.title || '').trim();
        var parts = x.parts || x.subparts || x.sub_questions || x.subQuestions;
        if (Array.isArray(parts)) parts.forEach(function (p, i) {
          var pt = typeof p === 'string' ? p : p && (p.text || p.question) || '';
          var pm = p && typeof p === 'object' && Number(p.marks) > 0 ? ' [' + fmtN(Number(p.marks)) + ']' : '';
          if (pt) text += '\n(' + String.fromCharCode(97 + i) + ') ' + String(pt).trim() + pm;
        });
        var opts = x.options || x.choices || x.answers_options || [];
        if (opts && !Array.isArray(opts) && typeof opts === 'object') opts = Object.keys(opts).map(function (k) { return opts[k]; });
        opts = (Array.isArray(opts) ? opts : []).map(function (o) { return typeof o === 'string' || typeof o === 'number' ? String(o) : o && (o.text || o.option || o.value || o.label) || ''; }).map(function (o) { return String(o).replace(/^\(?[a-hA-H][).]\s+/, '').trim(); });
        var pairs = [];
        var pl = x.pairs || x.matches || x.match || (kind === 'match' ? opts : null);
        if (Array.isArray(pl)) pl.forEach(function (p) {
          if (Array.isArray(p) && p.length >= 2) pairs.push([String(p[0]).trim(), String(p[1]).trim()]);
          else if (p && typeof p === 'object') { var a = p.left || p.a || p.term || p.item || p.column_a || p.columnA, b = p.right || p.b || p.match || p.definition || p.column_b || p.columnB; if (a && b) pairs.push([String(a).trim(), String(b).trim()]); }
          else if (typeof p === 'string' && p.indexOf('|') > 0) pairs.push([p.slice(0, p.indexOf('|')).trim(), p.slice(p.indexOf('|') + 1).trim()]);
        });
        if (kind === 'match') opts = [];
        var ans = x.answer != null ? x.answer : x.correct != null ? x.correct : x.correct_answer != null ? x.correct_answer : x.correctAnswer != null ? x.correctAnswer : x.correct_option != null ? x.correct_option : x.key != null ? x.key : x.solution;
        var markIdx = -1;
        if (typeof ans === 'number' && opts.length) { markIdx = ans >= 1 && ans <= opts.length ? ans - 1 : ans === 0 ? 0 : -1; ans = ''; }
        if (typeof ans === 'boolean') ans = ans ? 'True' : 'False';
        if (Array.isArray(ans)) ans = ans.join('\n');
        if (ans && typeof ans === 'object') ans = Object.keys(ans).map(function (k) { return k + ': ' + ans[k]; }).join('\n');
        var mk = Number(x.marks != null ? x.marks : x.mark != null ? x.mark : x.points != null ? x.points : x.score);
        var r = { kind: kind === 'passage' || kind === 'note' ? kind : (kind === 'short' || kind === 'long' || kind === 'tf' || kind === 'blank' || kind === 'mcq' || kind === 'match' ? kind : ''), text: text, options: opts, pairs: pairs, answer: ans == null ? '' : String(ans), marks: isFinite(mk) && mk >= 0 && (x.marks != null || x.mark != null || x.points != null || x.score != null) ? mk : null, mark: markIdx };
        if (r.kind === 'passage' || r.kind === 'note') r.marks = 0;
        out.questions.push(finish(r, hint, each, notes));
        var alt = x.or || x.alternative || x.or_question || x.orQuestion || x.choice;
        if (alt) {
          var at = typeof alt === 'string' ? alt : String(alt.text || alt.question || '');
          var aa = typeof alt === 'object' && alt ? String(alt.answer || alt.correct || '') : String(x.or_answer || x.alternative_answer || '');
          if (at) { var fq = finish({ text: at, answer: aa, marks: 0, kind: 'short' }, hint, each, notes); fq.type = 'or'; fq.marks = 0; fq.lines = 0; delete fq._dflt; out.questions.push(fq); notes.or++; }
        }
      });
    });
    return raw;
  }

  function readText(text, notes) {
    var lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
    var secs = [], ins = [], cur = null, sec = null, mode = '', nextOr = false, letters = [], started = false, numbered = 0;
    var byNum = {}, keyMode = false, keySec = -1, gap = false, passageNext = false;
    /* a paste with numbers or sections: the words before the first of them are a title or chatter */
    var shaped = lines.some(function (l) { var t = tidy(l).text; return QN_Q.test(t) || QN_N.test(t) || QN_BARE.test(t) || SEC_RE.test(t); });
    function section(title, note) {
      done();
      sec = { title: title, note: note || '', questions: [], hint: kindOf(title + ' ' + (note || '')), each: 0, fresh: true };
      var em = /(\d{1,3}(?:\.\d)?)\s*marks?\s*(?:each|apiece)|each (?:question )?(?:carries|carrying|is of|of|for)\s*(\d{1,3}(?:\.\d)?)\s*marks?|प्रत्येक[^0-9]{0,20}(\d{1,3})\s*अंक/i.exec(sec.title + ' ' + sec.note);
      if (em) sec.each = Number(em[1] || em[2] || em[3]) || 0;
      else { var tm = /\(\s*(\d{1,3})\s*marks?\s*\)|(?:^|[\s:–—-])(\d{1,3})\s*marks?\s*$/i.exec(sec.title + ' ' + sec.note); if (tm) sec.total = Number(tm[1] || tm[2]) || 0; }
      if (secs.length < MAXS) secs.push(sec); else notes.cut = true;
      started = true; mode = '';
    }
    function needSec() { if (!sec) section('', ''); return sec; }
    function flushLetters() {
      if (!cur || !letters.length) { letters = []; return; }
      var sh = sec ? sec.hint : '', partsHint = (sh === 'short' || sh === 'long') && letters.every(function (l) { return /[.?!।]$/.test(l.text) && l.text.split(' ').length >= 3; });
      var asOptions = cur.hintMcq || (!partsHint && letters.length >= 2 && letters.every(function (l) { return l.marks == null && (l.text.length <= 90 || cur.hintMcq) && !/\?\s*$/.test(l.text); }) && !(cur.marks >= 4 && letters.some(function (l) { return l.text.length > 40; })));
      if (asOptions && letters.length >= 2) {
        letters.forEach(function (l) { var t = l.text, ok = /\s*(?:✅|✔️?|☑️?|\((?:correct|right|answer)\)|\[(?:correct|answer)\]|<-+\s*(?:correct|answer))\s*$/i.exec(t); if (ok) { t = t.slice(0, ok.index); cur.mark = cur.options.length; } cur.options.push(t.trim()); });
      } else letters.forEach(function (l) { cur.text += '\n' + l.label + ' ' + l.text + (l.marks != null ? ' [' + fmtN(l.marks) + ']' : ''); });
      letters = [];
    }
    function done() {
      flushLetters();
      if (cur) {
        var s = needSec();
        if (s.questions.length >= MAXQ) notes.cut = true;
        else {
          var fq = finish(cur, s.hint, s.each, notes);
          if (cur.or) { fq.type = 'or'; fq.marks = 0; fq.lines = 0; delete fq._dflt; notes.or++; }
          s.questions.push(fq);
          if (cur.num != null) (byNum[cur.num] = byNum[cur.num] || []).push(fq);
        }
      }
      cur = null; mode = mode === 'instr' ? 'instr' : '';
    }
    function start(t, num, kind) {
      done();
      var s = needSec();
      s.fresh = false;
      started = true;
      var c = cutMarks(t);
      if (c.marks != null && /^\(?(?:[a-h]|i{1,3}|iv|vi{0,3})\)\s/i.test(c.text)) c = { text: c.text + ' [' + fmtN(c.marks) + ']', marks: null };
      var r = { text: c.text, marks: c.marks, options: [], pairs: [], answer: '', num: num, kind: kind || '', or: nextOr, hintMcq: s.hint === 'mcq', mark: -1 };
      nextOr = false;
      var pre = /^(true\s*(?:or|\/)\s*false|state\s+(?:whether\s+)?true\s+or\s+false|t\s*\/\s*f|fill in the blanks?(?:\s+with[^:]*)?|match the following|match (?:column|the columns)[^:]*|mcq|multiple choice(?: question)?|short answer(?: question)?|very short answer(?: question)?|long answer(?: question)?|सही\s*(?:या|अथवा|\/)\s*गलत)\s*[:：.\-–)]\s*(.*)$/i.exec(r.text);
      if (pre) {
        var k = kindOf(pre[1]);
        if (/very short|short/i.test(pre[1])) k = 'short';
        if (k === 'match') { r.kind = 'match'; mode = 'match'; if (!String(pre[2]).trim()) r.text = 'Match the following.'; }
        else { if (k === 'tf') r.tf = true; if (k && k !== 'passage') r.kind = k === 'short' || k === 'long' || k === 'blank' || k === 'mcq' ? (k === 'mcq' ? '' : k) : r.kind; r.text = pre[2]; if (k === 'mcq') r.hintMcq = true; }
      } else if (/^match\b|मिलान कीजिए|मिलाइए|सुमेलित/i.test(r.text) || (s.hint === 'match' && /column|स्तंभ/i.test(r.text))) { r.kind = 'match'; mode = 'match'; }
      var run = optionRun(r.text);
      if (!run.length) { var at = r.text.search(/\s\(?a[).]\s/i); if (at > 0) { var tail = r.text.slice(at + 1), rr = optionRun(tail); if (rr.length >= 2) { r.text = r.text.slice(0, at).trim(); run = rr; } } }
      else run = [];
      if (run.length) {
        var lastC = cutMarks(run[run.length - 1]);
        if (lastC.marks != null) { run[run.length - 1] = lastC.text; if (r.marks == null) r.marks = lastC.marks; }
        var c2 = cutMarks(r.text); if (c2.marks != null) { r.text = c2.text; if (r.marks == null) r.marks = c2.marks; }
        r.options = run;
      }
      cur = r;
      if (r.text === '' && r.kind === 'match') r.text = 'Match the following.';
    }
    function pair(t) {
      t = t.replace(/^\(?(?:\d{1,2}|[ivx]{1,4}|[A-Ha-h])[.)]\s+/i, '');
      var i = t.indexOf('|'), a, b;
      if (i >= 0) { a = t.slice(0, i); b = t.slice(i + 1); }
      else {
        var m = /\s+(?:→|->|=>|⟶|–|—|-|:)\s+/.exec(t);
        if (!m) return false;
        a = t.slice(0, m.index); b = t.slice(m.index + m[0].length);
      }
      a = a.replace(/^\|+|\|+$/g, '').trim(); b = b.replace(/^\|+|\|+$/g, '').replace(/^\(?(?:[a-hA-H]|\d{1,2}|[ivx]{1,4})[.)]\s+/i, '').trim();
      if (!a || !b) return false;
      if (/^(column\s*a|column\s*i|left|स्तंभ\s*क|स्तम्भ\s*क|a)$/i.test(a) && /^(column\s*b|column\s*ii|right|स्तंभ\s*ख|स्तम्भ\s*ख|b)$/i.test(b)) return true;
      cur.pairs.push([a, b]);
      return true;
    }
    lines.forEach(function (raw) {
      var o = tidy(raw), ln = o.text, m, rt = String(raw).trim();
      if (/^([-*_=]\s*){3,}$/.test(rt) && !/^_+$/.test(rt.replace(/\s/g, '')) ) return;
      if (/^`{3,}/.test(ln) || /^([-*_=]\s*){3,}$/.test(ln) || /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?$/.test(ln)) { return; }
      if (!ln) {
        gap = true;
        if (mode === 'passage' && cur) cur.text = cur.text.replace(/\s+$/, '') + '\n\n';
        if (mode === 'ans' || mode === 'skip') mode = '';
        return;
      }
      var wasGap = gap; gap = false;
      if (keyMode) {
        if (SEC_RE.test(ln) || o.head || o.bold) { keySec++; return; }
        var kl = /^\|.*\|$/.test(ln) ? ln.slice(1, -1).split('|').map(function (c) { return c.trim(); }) : null;
        var kp = kl ? (/^(?:q\.?\s*)?\d{1,3}$/i.test(kl[0]) && kl[1] ? [[Number(kl[0].replace(/\D/g, '')), kl.slice(1).join(' ')]] : []) : keyPairs(ln);
        kp.forEach(function (p) { var list = byNum[p[0]]; if (!list) return; var q = list.length > 1 ? list[Math.max(0, keySec)] || list[list.length - 1] : list[0]; q._key = p[1]; });
        return;
      }
      if (KEY_HEAD.test(ln) && (o.head || o.bold || started)) { done(); keyMode = true; return; }
      if (mode === 'instr') {
        if (SEC_RE.test(ln) || MK_END.test(ln) || /\?\s*$/.test(ln) || OPT_RE.test(ln) || PASS_RE.test(ln) || ANS_RE.test(ln) || ins.length >= 20) mode = '';
        else {
          var it = QN_N.exec(ln);
          var t0 = it ? it[2] : ln;
          if (t0) ins.push(t0.slice(0, 300));
          return;
        }
      }
      if (INS_HEAD.test(ln) && !cur) { mode = 'instr'; return; }
      if ((m = SEC_RE.exec(ln)) && ln.length < 180 && !/\?\s*$/.test(ln)) {
        var word = m[1], id = m[2], rest = m[3] || '';
        var title = /[a-z]/i.test(word) ? (word + ' ' + id).toUpperCase() : word + ' ' + id;
        rest = rest.replace(/^[\s:.\-–—)]+/, '').replace(/^\((.*)\)$/, '$1').trim();
        section(title, rest);
        return;
      }
      if (OR_RE.test(ln)) { done(); nextOr = true; return; }
      if ((m = PASS_RE.exec(ln)) && !(cur && mode === 'match')) {
        done();
        var ps = needSec(); ps.fresh = false; started = true;
        cur = { kind: 'passage', text: (m[1] || '').trim(), options: [], pairs: [], answer: '', marks: 0 };
        mode = 'passage';
        return;
      }
      if ((m = ANS_RE.exec(ln)) && cur) { flushLetters(); cur.answer = m[1].trim(); mode = 'ans'; return; }
      if ((m = /^\(?\s*marks?\s*[:=]\s*(\d{1,3}(?:\.\d)?)\s*\)?$/i.exec(ln)) && cur) { cur.marks = Number(m[1]); return; }
      if (EXPL_RE.test(ln)) { if (cur) mode = 'skip'; return; }
      if (CHAT.test(ln) && !(mode === 'passage')) { if (started) done(); return; }
      if (/^total(?:\s+marks)?\s*[:=]?\s*\d/i.test(ln) || /^(?:कुल|पूर्णांक)\s*[:：]?\s*\d/.test(ln)) return;
      if (!started && META.test(ln)) return;
      /* a heading: "## Multiple choice questions", "**Fill in the blanks**", "1. Short answer questions (2 marks each)" */
      var hn = /^(?:\d{1,2}|[IVX]{1,4}|[A-H])[.)]\s+(.*)$/.exec(ln), htext = hn ? hn[1] : ln, hk = kindOf(htext);
      var phrase = SEC_WORDS.test(htext) && !/\?\s*$/.test(htext) && htext.length < 90;
      if (!ANS_RE.test(ln) && !OPT_RE.test(ln) && !/\?\s*$/.test(ln) && ln.length < 120 && !QN_Q.test(ln) &&
          (((o.head || o.bold) && (started || hk || phrase)) || (phrase && (hn || !cur || wasGap)))) {
        var hp = /\s*\(([^()]{1,60})\)\s*[:：]?$/.exec(htext);
        section((hp ? htext.slice(0, hp.index) : htext).replace(/[:：]\s*$/, '').trim(), hp ? hp[1] : '');
        return;
      }
      if (/^\|.*\|$/.test(ln)) {
        var cells = ln.slice(1, -1).split('|').map(function (c) { return c.trim(); });
        if (cur && (cur.kind === 'match' || mode === 'match' || kindOf(cur.text) === 'match') && cells.length >= 2) { cur.kind = 'match'; mode = 'match'; pair(cells.slice(cells.length > 2 && /^\(?[ivx\d]{1,4}[.)]?$/i.test(cells[0]) ? 1 : 0).join(' | ')); }
        return;
      }
      if (cur && mode === 'match' && (ln.indexOf('|') > 0 || (!QN_Q.test(ln) && !(QN_N.test(ln) && !/\s(?:→|->|=>|–|—|-|:)\s/.test(ln)) && /\s(?:→|->|=>|⟶|–|—|-)\s/.test(ln)))) { if (pair(ln)) return; }
      if (cur && mode === 'match' && /^\(?(?:\d{1,2}|[ivx]{1,4})[.)]\s+.+\|/i.test(ln)) { if (pair(ln)) return; }
      var qm = QN_Q.exec(ln), qn = !qm && QN_N.exec(ln), qb = !qm && !qn && QN_BARE.exec(ln);
      if (qm || qn) {
        var num = Number(digits((qm || qn)[1])), body = ((qm || qn)[2] || '').trim();
        if (cur && cur.kind === 'passage' && mode === 'passage' && !body) return;
        numbered++;
        start(body, num);
        return;
      }
      if (qb) { start(qb[1].trim(), null); return; }
      if (cur && mode !== 'passage') {
        var rm = ROMAN_RE.exec(ln);
        if (rm && !(cur.kind === 'mcq')) { flushLetters(); var cm = cutMarks(rm[2]); cur.text += '\n(' + rm[1].toLowerCase() + ') ' + cm.text + (cm.marks != null ? ' [' + fmtN(cm.marks) + ']' : ''); mode = ''; return; }
        var run2 = optionRun(ln);
        if (run2.length >= 2 && mode !== 'ans') { flushLetters(); var lc = cutMarks(run2[run2.length - 1]); if (lc.marks != null) { run2[run2.length - 1] = lc.text; if (cur.marks == null) cur.marks = lc.marks; } letters = run2.map(function (t, i) { return { label: '(' + String.fromCharCode(97 + i) + ')', text: t, marks: null }; }); flushLetters(); return; }
        var om = OPT_RE.exec(ln);
        if (om && mode !== 'ans') {
          var ocm = cutMarks(om[2]);
          letters.push({ label: '(' + (/[क-ञ]/.test(om[1]) ? om[1] : om[1].toLowerCase()) + ')', text: ocm.text, marks: ocm.marks });
          return;
        }
      }
      if (mode === 'passage' && cur) {
        if (passageNext) passageNext = false;
        cur.text += (cur.text && !/\n\n$/.test(cur.text) ? ' ' : '') + ln;
        return;
      }
      if (mode === 'skip') return;
      if (mode === 'ans' && cur) {
        if (wasGap) mode = '';
        else { cur.answer += '\n' + ln; return; }
      }
      if (!started && !SEC_RE.test(ln)) {
        /* before the paper starts: titles and chatter, unless the paste is plain questions with no numbers at all */
        if (shaped || o.head || o.bold || CHAT.test(ln) || META.test(ln) || /:\s*$/.test(ln)) return;
      }
      if (sec && sec.fresh && !cur && (o.ital || /^(?:note|instructions?|directions?|निर्देश)\s*[:：.\-–]/i.test(ln) || (/^\(.*\)$/.test(ln)))) {
        var nt = ln.replace(/^(?:note|instructions?|directions?|निर्देश)\s*[:：.\-–]\s*/i, '').replace(/^\((.*)\)$/, '$1');
        sec.note = joinNote(sec.note, nt);
        var em2 = /(\d{1,3}(?:\.\d)?)\s*marks?\s*each|each (?:question )?(?:carries|carrying|is of|of)\s*(\d{1,3}(?:\.\d)?)\s*marks?|प्रत्येक[^0-9]{0,20}(\d{1,3})\s*अंक/i.exec(nt);
        if (em2) sec.each = Number(em2[1] || em2[2] || em2[3]) || sec.each;
        return;
      }
      if (READ_RE.test(ln) && ln.length < 200) {
        done();
        var hs = needSec(); hs.fresh = false; started = true;
        cur = { kind: 'note', text: ln, options: [], pairs: [], answer: '', marks: 0 };
        done();
        cur = { kind: 'passage', text: '', options: [], pairs: [], answer: '', marks: 0 };
        mode = 'passage'; passageNext = true;
        return;
      }
      if (sec && sec.fresh && !cur && sec.hint === 'passage' && ln.length > 140) {
        cur = { kind: 'passage', text: ln, options: [], pairs: [], answer: '', marks: 0 }; sec.fresh = false; mode = 'passage';
        return;
      }
      if (sec && sec.fresh && !cur && !numbered && ln.length < 120 && !/\?\s*$/.test(ln) && !MK_END.test(ln)) {
        sec.note = joinNote(sec.note, ln);
        return;
      }
      if (cur && shaped && cur.kind !== 'passage' && (numbered || !wasGap) && !(cur.answer && wasGap)) { flushLetters(); cur.text += '\n' + ln; return; }
      start(ln, null);
    });
    done();
    /* answers that came at the end, as a key */
    var all = [];
    Object.keys(byNum).forEach(function (n) { all = all.concat(byNum[n]); });
    all.forEach(function (q) {
      if (q._key == null) return;
      var v = String(q._key).trim();
      delete q._key;
      if (q.answer) return;
      if (q.type === 'mcq') {
        var mm = /^\(?([a-hA-H]|[क-ञ])\)?(?=$|[\s.):,-])/.exec(v), k = mm ? letterIndex(mm[1]) : -1;
        if (k < 0) q.options.forEach(function (o, i) { if (k < 0 && o.toLowerCase() === v.toLowerCase()) k = i; });
        q.answer = k >= 0 && k < q.options.length ? String.fromCharCode(65 + k) : v;
      } else if (q.type === 'tf') q.answer = TF(v) || v;
      else if (q.type !== 'match') q.answer = v;
    });
    /* "Section C: Match the following (4 marks)": the section's marks go to its questions that had none */
    secs.forEach(function (x) {
      if (!x.total) return;
      var qs = x.questions.filter(function (q) { return isQ(q.type); });
      if (!qs.length || !qs.every(function (q) { return q._dflt; })) return;
      var each = x.total / qs.length;
      if (Math.round(each * 2) !== each * 2) return;
      qs.forEach(function (q) { q.marks = each; delete q._dflt; });
    });
    return { secs: secs, ins: ins };
  }

  /* readPaper(text) → { sections, instructions, count, marks, answers, notes } */
  function readPaper(text) {
    var notes = { noMarks: 0, cut: false, or: 0 }, secs = null, ins = [];
    var src = String(text || '');
    var fence = /```(?:json|javascript|js)?\s*\n?([\s\S]*?)```/i.exec(src), js = null, body = fence ? fence[1].trim() : src.trim();
    if (/^[\[{]/.test(body)) { try { js = JSON.parse(body); } catch (e) { js = null; } }
    if (!js && !fence) { var a = src.indexOf('{'), b = src.lastIndexOf('}'); if (a >= 0 && b > a && /"(questions|sections)"/.test(src)) { try { js = JSON.parse(src.slice(a, b + 1)); } catch (e2) { js = null; } } }
    if (js && typeof js === 'object') {
      secs = fromJson(js, notes);
      if (js.instructions && Array.isArray(js.instructions)) ins = js.instructions.map(String);
    }
    if (!secs || !secs.some(function (x) { return x.questions.length; })) {
      var got = readText(src.replace(/```[a-z]*\n?/gi, ''), notes);
      secs = got.secs; ins = got.ins;
    }
    var out = [], count = 0, marks = 0, answers = 0, passages = 0;
    secs.forEach(function (x) {
      x.questions.forEach(function (q) { if (q._dflt) { notes.noMarks++; delete q._dflt; } });
      var qs = x.questions.filter(function (q) { return q.type === 'note' || q.type === 'passage' ? String(q.text).trim() : true; });
      if (!qs.length && !x.title) return;
      qs.forEach(function (q) { if (isQ(q.type)) { count++; marks += q.marks; if (String(q.answer).trim() || q.type === 'match') answers++; } if (q.type === 'passage') passages++; });
      /* assistants like dashes in headings; the paper uses a colon or a comma */
      out.push({ title: String(x.title || '').replace(/\s*[—–]\s*/g, ': ').slice(0, 160), note: String(x.note || '').replace(/\s+[—–]\s+/g, ', ').slice(0, 400), questions: qs });
    });
    out = out.filter(function (x) { return x.questions.length; });
    return { sections: out, instructions: ins.filter(function (x) { return String(x).trim(); }).slice(0, 20), count: count, marks: marks, answers: answers, passages: passages, notes: notes };
  }

  /* read sections onto a paper: questions with no section join the last section, the others follow it */
  function mergeSections(have, got) {
    var secs = M.clone(have || []);
    (got || []).forEach(function (x, i) {
      if (i === 0 && !x.title && !x.note && secs.length) secs[secs.length - 1].questions = secs[secs.length - 1].questions.concat(x.questions).slice(0, MAXQ);
      else secs.push(x);
    });
    return secs.slice(0, MAXS);
  }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  function mountPaste(host, api) {
    var ta = M.el('textarea'), row = M.el('div'), btn = M.el('button', '', 'Add these questions'), msg = M.el('span', '', '');
    ta.rows = 7;
    ta.setAttribute('aria-label', 'Questions as text');
    ta.placeholder = 'SECTION B: Short answers\n1. Name the largest planet. [1]\n(a) Earth\n(b) Jupiter\n(c) Mars\nAnswer: b\n2. Why do we see lightning before we hear thunder? [2]\nOR\n3. Why does sound not travel in a vacuum? [2]';
    ta.style.cssText = 'display:block;width:100%;box-sizing:border-box;min-height:120px;padding:8px 12px;border:1px solid rgba(128,128,128,.45);border-radius:8px;background:transparent;color:inherit;font:inherit;font-size:16px;line-height:1.4;resize:vertical';
    row.style.cssText = 'display:flex;align-items:center;gap:12px;margin-top:8px;flex-wrap:wrap';
    btn.type = 'button';
    btn.style.cssText = 'min-height:44px;padding:8px 16px;border:1px solid rgba(128,128,128,.45);border-radius:8px;background:transparent;color:inherit;font:inherit;font-weight:600;cursor:pointer';
    msg.style.cssText = 'font-size:13px;opacity:.8';
    msg.setAttribute('role', 'status');
    btn.addEventListener('click', function () {
      var got = readPaper(ta.value);
      if (!got.count && !got.passages) { msg.textContent = 'No questions found. Start each one on a new line with a number, such as 1. or Q1.'; return; }
      api.set({ sections: mergeSections(api.spec().sections, got.sections) }, true);
      msg.textContent = 'Added ' + plural(got.count, 'question', 'questions') + '.';
      ta.value = '';
    });
    row.appendChild(btn); row.appendChild(msg);
    host.appendChild(ta); host.appendChild(row);
    return { update: function () {}, destroy: function () {} };
  }

  /* ---------- the prompt for ChatGPT, Gemini or Grok ---------- */
  var AI_ASK = [
    { id: 'subject', type: 'text', label: 'Subject', max: 80, placeholder: 'Leave empty to use the subject on the paper', value: '' },
    { id: 'klass', type: 'text', label: 'Class', max: 60, placeholder: 'Leave empty to use the class on the paper', value: '' },
    { id: 'board', type: 'text', label: 'Board or curriculum (if you like)', max: 80, placeholder: 'CBSE, ICSE, a state board, IGCSE', value: '' },
    { id: 'topics', type: 'text', label: 'Topics or chapters', rows: 2, max: 400, placeholder: 'Crop production, microorganisms', value: '' },
    { id: 'lang', type: 'select', label: 'Language of the questions', options: [['en', 'English'], ['hi', 'Hindi']], value: 'en' },
    { id: 'level', type: 'select', label: 'How hard', options: [['easy', 'Easy'], ['mixed', 'A mix'], ['hard', 'Hard']], value: 'mixed' },
    { id: 'total', type: 'number', label: 'Total marks', min: 0, max: 200, step: 5, value: 40, help: '0 lets the assistant choose.' },
    { id: 'mcq', type: 'number', label: 'Multiple choice', min: 0, max: 40, step: 1, value: 8 },
    { id: 'blank', type: 'number', label: 'Fill in the blank', min: 0, max: 30, step: 1, value: 4 },
    { id: 'tf', type: 'number', label: 'True or false', min: 0, max: 30, step: 1, value: 4 },
    { id: 'match', type: 'number', label: 'Match the following', min: 0, max: 4, step: 1, value: 1, help: 'Each one is a set of four or five pairs.' },
    { id: 'short', type: 'number', label: 'Short answer', min: 0, max: 30, step: 1, value: 5 },
    { id: 'long', type: 'number', label: 'Long answer', min: 0, max: 15, step: 1, value: 3 },
    { id: 'passage', type: 'number', label: 'Reading passages', min: 0, max: 3, step: 1, value: 0, help: 'A short passage with its own questions after it.' },
    { id: 'or', type: 'toggle', label: 'OR choices for the long answers', value: true },
    { id: 'key', type: 'toggle', label: 'Answers for the answer key', value: true }
  ];
  function aiFormat(key) {
    var A = function (t) { return key ? 'Answer: ' + t + '\n' : ''; };
    return 'SECTION A: Multiple choice questions\nNote: Choose the correct option.\n' +
      '1. Which gas do plants take in to make their food? [1]\n(a) Oxygen\n(b) Carbon dioxide\n(c) Nitrogen\n(d) Hydrogen\n' + A('b') +
      '\nSECTION B: Fill in the blanks, true or false, match the following\n' +
      '2. The Sun rises in the ______. [1]\n' + A('east') +
      '3. True or false: A spider has six legs. [1]\n' + A('False') +
      '4. Match the following. [4]\nCow | Milk\nHen | Eggs\nBee | Honey\nSheep | Wool\n' +
      '\nSECTION C: Short answer questions\n' +
      '5. Why do we see lightning before we hear thunder? [2]\n' + A('Light travels much faster than sound.') +
      '\nSECTION D: Long answer questions\n' +
      '6. (a) What is evaporation? [2]\n(b) Give two examples of evaporation from daily life. [3]\n' + (key ? 'Answer: (a) A liquid slowly changing into a gas.\n(b) Wet clothes drying; a puddle drying up.\n' : '') +
      'OR\n7. Describe the water cycle in four steps. [5]\n' + A('Evaporation, condensation, precipitation and collection.') +
      '\nSECTION E: Reading\nPassage:\n(the passage, in one or more short paragraphs)\n' +
      '8. (a question on the passage) [2]\n' + A('(its answer)');
  }
  function aiPrompt(s, a) {
    a = a || {};
    var n = function (k) { return Math.max(0, Math.round(Number(a[k]) || 0)); };
    var subj = String(a.subject || s.subject || '').trim(), kl = String(a.klass || s.klass || '').trim(), board = String(a.board || '').trim(), topics = String(a.topics || '').replace(/\s+/g, ' ').trim();
    var hi = a.lang === 'hi', L = [];
    if (/^(\d{1,2}|[ivxl]{1,5})(\s*[-\s]?\s*[a-z])?$/i.test(kl)) kl = 'Class ' + kl;
    L.push('You are an experienced school teacher. Write a question paper' + (subj ? ' in ' + subj : '') + (kl ? ' for ' + kl : '') + (board ? ', following the ' + board + ' syllabus' : '') + '.');
    if (topics) L.push('Topics: ' + topics + '.');
    L.push('Difficulty: ' + ({ easy: 'easy, for pupils who are new to the topic', hard: 'hard, to stretch the strongest pupils' }[a.level] || 'a mix of easy, medium and hard questions, easiest first') + '.');
    L.push(hi ? 'Language: Hindi. Write every question, option and answer in Hindi (Devanagari script). Keep the format words SECTION, Note, Passage, Answer and OR in English, exactly as shown below.' : 'Language: clear, simple English.');
    var total = n('total');
    L.push(total ? 'Total marks: ' + total + '. The marks of all the questions must add up to exactly ' + total + '.' : 'Give each question sensible marks.');
    var kinds = [];
    if (n('mcq')) kinds.push(plural(n('mcq'), 'multiple choice question', 'multiple choice questions') + ', each with four options');
    if (n('blank')) kinds.push(plural(n('blank'), 'fill in the blank question', 'fill in the blank questions'));
    if (n('tf')) kinds.push(plural(n('tf'), 'true or false question', 'true or false questions'));
    if (n('match')) kinds.push(plural(n('match'), 'match the following question', 'match the following questions') + ' with four or five pairs');
    if (n('short')) kinds.push(plural(n('short'), 'short answer question', 'short answer questions'));
    if (n('long')) kinds.push(plural(n('long'), 'long answer question', 'long answer questions'));
    if (n('passage')) kinds.push(plural(n('passage'), 'reading passage', 'reading passages') + ' of about 150 words, each followed by three or four questions on it');
    if (!kinds.length) kinds.push('about 15 questions of different kinds');
    L.push('', 'Include:');
    kinds.forEach(function (k) { L.push('- ' + k); });
    if (a.or && n('long')) L.push('- an OR choice for ' + (n('long') > 2 ? 'two' : 'one') + ' of the long answer questions: another question with the same marks that a pupil may answer instead');
    L.push('', 'Put the questions in sections by kind (SECTION A, SECTION B and so on), easiest first, with a short note under each section heading.');
    L.push(a.key ? 'After every question, write its correct answer on a line that starts with "Answer:". For multiple choice, write only the letter.' : 'Do not write the answers.');
    L.push('', 'Reply with only the paper, in exactly this plain text format: no title, no introduction, no general instructions, no tables, no markdown. The questions below only show the format; write new questions on the topics above.', '', aiFormat(!!a.key).replace(/\n$/, ''));
    L.push('', 'Rules:',
      '- Number the questions 1, 2, 3 and so on through the whole paper. An OR choice takes the next number.',
      '- Put the marks of each question in square brackets at the end of its line, like [2]. A question in parts has the marks at the end of each part instead.',
      '- Put each option of a multiple choice question on its own line, starting (a), (b), (c), (d).',
      '- For match the following, write the correct pairs, one per line, as: left | right. Do not mix them up: the paper does that by itself.',
      '- Write each blank as ______ (six underscores).',
      '- Put OR on its own line between a question and its choice.',
      '- Start a passage with a line that says only "Passage:", then write its questions straight after it.');
    return L.join('\n');
  }
  function aiParse(text) {
    var got = readPaper(text);
    if (!got.count && !got.passages) throw new Error('No questions were found. Paste the whole answer from the assistant: each question should start with its number, such as 1. or Q1.');
    var patch = { sections: got.sections }, notes = [], nS = got.sections.length;
    if (got.instructions.length) patch.instructions = got.instructions;
    if (got.answers) notes.push(got.answers >= got.count ? 'Every question has its answer. Turn on Answer key to print the answers on their own pages.' : got.answers + ' of the questions have answers for the answer key.');
    if (got.notes.noMarks) notes.push(plural(got.notes.noMarks, 'question had', 'questions had') + ' no marks, so ' + (got.notes.noMarks === 1 ? 'it was' : 'they were') + ' given the usual marks for their kind. Check them before you print.');
    if (got.notes.or) notes.push(plural(got.notes.or, 'question has an OR choice.', 'questions have an OR choice.'));
    if (got.instructions.length) notes.push('Replace also puts in the ' + plural(got.instructions.length, 'general instruction', 'general instructions') + ' it found.');
    if (got.notes.cut) notes.push('A paper holds 12 sections of up to 100 questions each, so the rest were left out.');
    return { patch: patch, count: got.count, summary: 'Found ' + plural(got.count, 'question', 'questions') + (nS > 1 ? ' in ' + nS + ' sections' : '') + ', ' + fmtN(got.marks) + ' marks in all.', notes: notes };
  }
  var AI_EXAMPLE = 'Sure! Here is your paper.\n\n**SECTION A: Multiple choice questions**\nNote: Choose the correct option.\n\n1. Which planet is called the Red Planet? [1]\n(a) Venus\n(b) Mars\n(c) Mercury\n(d) Neptune\n**Answer:** b\n\n2. How many sides does a hexagon have? [1]\n(a) 5\n(b) 6\n(c) 7\n(d) 8\nAnswer: b\n\n**SECTION B: Fill in the blanks and true or false**\n\n3. Water boils at ______ °C at sea level. [1]\nAnswer: 100\n\n4. True or false: The Moon gives out its own light. [1]\nAnswer: False\n\n5. Match the following. [3]\nCow | Milk\nHen | Eggs\nBee | Honey\n\n**SECTION C: Long answer questions**\n\n6. Describe the water cycle. [5]\nAnswer: Evaporation, condensation, precipitation and collection.\nOR\n7. Explain how a seed grows into a plant. [5]\nAnswer: Germination, then the root, the shoot and the first leaves.\n\nLet me know if you would like more questions!';

  /* ---------- sample papers ---------- */
  function mc(text, opts, ans, marks) { return { type: 'mcq', text: text, options: opts, marks: marks == null ? 1 : marks, lines: 0, answer: ans || '' }; }
  function sa(text, marks, ans, lines) { return { type: 'short', text: text, options: [], marks: marks, lines: lines == null ? 3 : lines, answer: ans || '' }; }
  function la(text, marks, ans, lines) { return { type: 'long', text: text, options: [], marks: marks, lines: lines == null ? 8 : lines, answer: ans || '' }; }
  function fb(text, ans, marks) { return { type: 'blank', text: text, options: [], marks: marks == null ? 1 : marks, lines: 0, answer: ans || '' }; }
  function tf(text, ans, marks) { return { type: 'tf', text: text, options: [], marks: marks == null ? 1 : marks, lines: 0, answer: ans || '' }; }
  function mt(text, rows, marks) { return { type: 'match', text: text, options: rows, marks: marks, lines: 0, answer: '' }; }
  function ps(text) { return { type: 'passage', text: text, options: [], marks: 0, lines: 0, answer: '' }; }
  function hd(text) { return { type: 'note', text: text, options: [], marks: 0, lines: 0, answer: '' }; }
  function alt(text, ans) { return { type: 'or', text: text, options: [], marks: 0, lines: 0, answer: ans || '' }; }
  function sec(title, note, questions) { return { title: title, note: note, questions: questions }; }
  var BLANK_Q = { type: 'short', text: '', options: [], marks: 1, lines: 3, answer: '' };

  var UNIT_TEST = [
    sec('SECTION A', 'Multiple choice questions. Choose the correct option.', [
      mc('Which of these is a kharif crop?', ['Wheat', 'Paddy', 'Mustard', 'Gram'], 'B'),
      mc('The process of loosening and turning the soil is called', ['tilling', 'sowing', 'weeding', 'threshing'], 'A'),
      mc('Which microorganism turns milk into curd?', ['Yeast', 'Rhizobium', 'Lactobacillus', 'Penicillium'], 'C'),
      mc('Which non-metal is a liquid at room temperature?', ['Mercury', 'Sodium', 'Iodine', 'Bromine'], 'D'),
      mc('The SI unit of pressure is the', ['newton', 'pascal', 'joule', 'watt'], 'B'),
      mc('Sound cannot travel through', ['air', 'water', 'steel', 'a vacuum'], 'D'),
      mc('Which of these is NOT a way of preserving food?', ['Salting', 'Freezing', 'Germination', 'Pasteurisation'], 'C'),
      mc('The frequency of a sound is measured in', ['hertz', 'decibels', 'metres', 'seconds'], 'A')
    ]),
    sec('SECTION B', 'Fill in the blanks, mark the statements and match the columns.', [
      fb('Coal, petroleum and natural gas are called ______ fuels.', 'fossil'),
      fb('The force that a charged body exerts on another body is called ______ force.', 'electrostatic'),
      fb('The loudness of a sound is measured in ______.', 'decibels (dB)'),
      tf('Friction always opposes the relative motion between two surfaces in contact.', 'True'),
      tf('All metals are solid at room temperature.', 'False. Mercury is a liquid.'),
      tf('Yeast makes bread dough rise because it gives out carbon dioxide.', 'True'),
      mt('Match each item in Column A with its description in Column B.', ['Rhizobium | Fixes nitrogen in the soil', 'Penicillin | An antibiotic', 'Plasmodium | Causes malaria', 'Yeast | Used in baking'], 4)
    ]),
    sec('SECTION C', 'Short answer questions. Answer each in two or three sentences.', [
      sa('What are fossil fuels? Give two examples.', 2, 'Fuels formed from the remains of dead plants and animals over millions of years. Coal, petroleum.'),
      sa('Why are copper wires used for electrical connections? Give two reasons.', 2, 'Copper is a good conductor of electricity and is ductile, so it can be drawn into wires.'),
      sa('State two ways of reducing friction.', 2, 'Using lubricants such as oil or grease; using ball bearings or wheels; polishing the surfaces.'),
      sa('Give one difference between manure and fertiliser.', 2, 'Manure is a natural substance made from plant and animal waste; a fertiliser is a chemical made in factories.'),
      sa('Why does a sharp knife cut better than a blunt one?', 2, 'A sharp edge has a smaller area, so the same force gives a greater pressure.'),
      sa('Name two diseases caused by microorganisms in humans. How does one of them spread?', 2, 'Cholera and typhoid, which spread through contaminated water and food. (Any two correct diseases.)')
    ]),
    sec('SECTION D', 'Long answer questions.', [
      la('Explain the main steps of crop production, from preparing the soil to storing the grain.', 5, 'Preparation of soil, sowing, adding manure and fertilisers, irrigation, weeding, harvesting, storage. One mark for each step explained, to a maximum of five.'),
      alt('What is irrigation? Describe two modern methods of irrigation and write one advantage of each.', 'Supplying water to crops at regular intervals. Sprinkler system: suits uneven land. Drip system: saves water, suits fruit plants.'),
      la('(a) Define pressure and write its formula. [1]\n(b) A force of 200 N acts on an area of 0.5 m². Calculate the pressure. [2]\n(c) Why are the walls of a dam made thicker at the bottom? [2]', 5, '(a) Force acting on a unit area. Pressure = force ÷ area.\n(b) 200 ÷ 0.5 = 400 Pa.\n(c) Liquid pressure increases with depth, so the base must bear a greater pressure.')
    ])
  ];

  var CLASS_TEST = [
    sec('', '', [
      mc('Which fraction is equal to 1/2?', ['2/6', '3/6', '2/5', '4/6'], 'B'),
      mc('0.75 written as a fraction in its lowest terms is', ['3/4', '7/5', '75/10', '1/75'], 'A'),
      fb('3/5 + 1/5 = ______', '4/5'),
      fb('2.5 × 10 = ______', '25'),
      tf('7/8 is greater than 3/4.', 'True'),
      tf('0.5 and 0.05 are equal.', 'False'),
      sa('Arrange in ascending order: 2/3, 1/2, 5/6', 2, '1/2, 2/3, 5/6', 2),
      sa('Subtract 2.75 from 6.4.', 2, '3.65', 2),
      sa('Riya had 3/4 m of ribbon. She used 1/2 m to wrap a gift. How much ribbon is left?', 3, '3/4 − 1/2 = 1/4 m', 3),
      sa('A bottle holds 1.5 litres of juice. How many litres do 6 such bottles hold? Show your working.', 3, '1.5 × 6 = 9 litres', 3),
      la('Meena bought 2.5 kg of apples at ₹120 per kg and 1.5 kg of oranges at ₹80 per kg.\n(a) Find the total cost. [3]\n(b) She paid with a ₹500 note. How much change did she get? [1]', 4, '(a) 300 + 120 = ₹420\n(b) 500 − 420 = ₹80', 5)
    ])
  ];

  var QUIZ = [
    sec('', '', [
      mc('Which is the largest planet in our solar system?', ['Earth', 'Jupiter', 'Saturn', 'Mars'], 'B'),
      mc('What is the capital of Australia?', ['Sydney', 'Melbourne', 'Canberra', 'Perth'], 'C'),
      mc('Who wrote the play "Romeo and Juliet"?', ['Charles Dickens', 'William Shakespeare', 'Jane Austen', 'Mark Twain'], 'B'),
      mc('How many continents are there?', ['Five', 'Six', 'Seven', 'Eight'], 'C'),
      mc('Which gas do plants take in to make food?', ['Oxygen', 'Nitrogen', 'Carbon dioxide', 'Hydrogen'], 'C'),
      mc('Which is the largest ocean?', ['Atlantic', 'Indian', 'Arctic', 'Pacific'], 'D'),
      mc('How many sides does a hexagon have?', ['5', '6', '7', '8'], 'B'),
      mc('Which organ pumps blood around the body?', ['Lungs', 'Liver', 'Heart', 'Kidneys'], 'C'),
      mc('At sea level, water boils at', ['50 °C', '90 °C', '100 °C', '120 °C'], 'C'),
      mc('Which is the smallest prime number?', ['0', '1', '2', '3'], 'C'),
      mc('Mount Everest lies in which mountain range?', ['The Alps', 'The Andes', 'The Himalayas', 'The Rockies'], 'C'),
      mc('Which instrument measures temperature?', ['Barometer', 'Thermometer', 'Compass', 'Ammeter'], 'B'),
      mc('The national animal of India is the', ['lion', 'elephant', 'tiger', 'peacock'], 'C'),
      mc('How many days are there in a leap year?', ['364', '365', '366', '367'], 'C'),
      mc('Which planet is called the Red Planet?', ['Venus', 'Mars', 'Mercury', 'Neptune'], 'B'),
      mc('H₂O is the chemical formula of', ['salt', 'water', 'sugar', 'oxygen'], 'B'),
      mc('Who was the first person to walk on the Moon?', ['Yuri Gagarin', 'Neil Armstrong', 'Buzz Aldrin', 'Rakesh Sharma'], 'B'),
      mc('Which is the hardest natural substance?', ['Gold', 'Iron', 'Diamond', 'Quartz'], 'C'),
      mc('The Great Wall is in', ['Japan', 'China', 'Korea', 'Mongolia'], 'B'),
      mc('How many players does a cricket team have on the field?', ['9', '10', '11', '12'], 'C'),
      mc('Which vitamin does sunlight help the body to make?', ['Vitamin A', 'Vitamin B', 'Vitamin C', 'Vitamin D'], 'D'),
      mc('The currency of Japan is the', ['yuan', 'won', 'yen', 'ringgit'], 'C'),
      mc('What is 15% of 200?', ['15', '20', '30', '45'], 'C'),
      mc('Which of these is a renewable source of energy?', ['Coal', 'Petrol', 'Solar power', 'Natural gas'], 'C'),
      mc('On which continent is the Sahara Desert?', ['Asia', 'Africa', 'Australia', 'South America'], 'B')
    ])
  ];

  var MATHS = [
    sec('SECTION A', 'Choose the correct option.', [
      mc('(−8) + 5 =', ['−13', '−3', '3', '13'], 'B'),
      mc('The product of (−4) and (−6) is', ['−24', '−10', '10', '24'], 'D'),
      mc('2/3 of 18 is', ['6', '9', '12', '27'], 'C'),
      mc('The solution of x + 7 = 12 is', ['x = 5', 'x = 19', 'x = −5', 'x = 84'], 'A'),
      mc('The complement of an angle of 35° is', ['55°', '65°', '145°', '325°'], 'A'),
      mc('The mean of 4, 6, 8, 10 and 12 is', ['6', '8', '10', '40'], 'B'),
      mc('25% of 80 is', ['20', '25', '32', '40'], 'A'),
      mc('A triangle with all three sides equal is called', ['scalene', 'isosceles', 'equilateral', 'right-angled'], 'C'),
      mc('The perimeter of a square of side 9 cm is', ['18 cm', '27 cm', '36 cm', '81 cm'], 'C'),
      mc('0.6 × 0.3 =', ['0.018', '0.18', '1.8', '18'], 'B')
    ]),
    sec('SECTION B', 'Very short answer questions.', [
      sa('Find the value of (−15) × 4 + (−20) ÷ 5.', 2, '−60 + (−4) = −64', 2),
      sa('Simplify: 3/4 + 5/6', 2, '9/12 + 10/12 = 19/12 = 1 7/12', 2),
      sa('Solve: 3x − 5 = 16', 2, '3x = 21, so x = 7', 2),
      sa('Two angles of a triangle measure 65° and 45°. Find the third angle.', 2, '180° − (65° + 45°) = 70°', 2),
      sa('Find the median and the mode of: 3, 7, 5, 7, 9, 4, 7', 2, 'In order: 3, 4, 5, 7, 7, 7, 9. Median = 7, mode = 7.', 2)
    ]),
    sec('SECTION C', 'Short answer questions. Show your working.', [
      sa('A shopkeeper buys a chair for ₹800 and sells it for ₹920. Find his profit and his profit per cent.', 3, 'Profit = ₹120. Profit % = 120 ÷ 800 × 100 = 15%.', 4),
      sa('The sum of three consecutive numbers is 72. Find the numbers.', 3, 'x + (x + 1) + (x + 2) = 72, so x = 23. The numbers are 23, 24 and 25.', 4),
      sa('A rectangular park is 45 m long and 28 m wide. Find its area. Also find the cost of fencing it at ₹12 per metre.', 3, 'Area = 1260 m². Perimeter = 146 m. Cost = 146 × 12 = ₹1752.', 4),
      sa('In an isosceles triangle the vertex angle is 40°. Find each base angle.', 3, '(180° − 40°) ÷ 2 = 70°', 4),
      alt('The angles of a triangle are in the ratio 2 : 3 : 4. Find the angles.', '2x + 3x + 4x = 180°, so x = 20°. The angles are 40°, 60° and 80°.'),
      sa('A car travels 150 km in 2.5 hours. Find its speed. How far will it travel in 4 hours at the same speed?', 3, 'Speed = 60 km/h. Distance = 60 × 4 = 240 km.', 4)
    ]),
    sec('SECTION D', 'Long answer questions.', [
      la('The marks of 10 students in a test are: 12, 15, 18, 15, 20, 9, 15, 18, 12, 16\n(a) Find the mean. [2]\n(b) Find the median. [2]\n(c) Find the mode. [1]', 5, '(a) 150 ÷ 10 = 15\n(b) In order: 9, 12, 12, 15, 15, 15, 16, 18, 18, 20. Median = 15.\n(c) 15', 8),
      la('Ravi is 4 years older than his sister Anu. Five years ago, the sum of their ages was 26.\n(a) Form an equation, taking Anu\'s present age as x years. [2]\n(b) Find their present ages. [3]', 5, '(a) (x − 5) + (x + 4 − 5) = 26\n(b) 2x − 6 = 26, so x = 16. Anu is 16 and Ravi is 20.', 8),
      alt('One number is 5 more than twice another number. Their sum is 41. Find the two numbers.', 'x + (2x + 5) = 41, so x = 12. The numbers are 12 and 29.'),
      la('A hall is 12 m long and 9 m wide. Its floor is to be covered with square tiles of side 30 cm.\n(a) Find the area of the floor. [1]\n(b) How many tiles are needed? [2]\n(c) Find the cost of the tiles at ₹45 each. [2]', 5, '(a) 108 m²\n(b) One tile = 0.09 m². 108 ÷ 0.09 = 1200 tiles.\n(c) 1200 × 45 = ₹54,000', 8)
    ])
  ];

  var SCIENCE = [
    sec('SECTION A: PHYSICS', '', [
      mc('The SI unit of speed is', ['m/s', 'km', 'm/s²', 'kg'], 'A'),
      mc('Which of these is a good conductor of heat?', ['Wood', 'Plastic', 'Copper', 'Glass'], 'C'),
      fb('The distance covered by an object in unit time is called its ______.', 'speed'),
      fb('A ______ thermometer is used to measure body temperature.', 'clinical'),
      sa('A bus covers 180 km in 3 hours. Calculate its average speed.', 2, '180 ÷ 3 = 60 km/h'),
      sa('Why do we prefer light-coloured clothes in summer?', 2, 'Light colours reflect most of the heat that falls on them, so we feel cooler.'),
      la('(a) Name the three ways in which heat is transferred. [2]\n(b) Explain why a sea breeze blows during the day. [2]', 4, '(a) Conduction, convection and radiation.\n(b) Land heats up faster than the sea. Warm air over the land rises and cooler air from the sea moves in to take its place.')
    ]),
    sec('SECTION B: CHEMISTRY', '', [
      mc('Which of these turns blue litmus red?', ['Soap solution', 'Lemon juice', 'Baking soda solution', 'Lime water'], 'B'),
      mc('The rusting of iron is a', ['physical change', 'chemical change', 'reversible change', 'change of state'], 'B'),
      fb('The reaction between an acid and a base is called ______.', 'neutralisation'),
      fb('Turmeric is a natural ______.', 'indicator'),
      sa('Why is an antacid tablet taken to relieve acidity?', 2, 'An antacid is a mild base. It neutralises the extra acid in the stomach.'),
      sa('Give two differences between a physical change and a chemical change.', 2, 'Physical: no new substance, usually reversible. Chemical: a new substance forms, usually cannot be reversed.'),
      la('(a) What is rusting? Write the two conditions needed for it. [2]\n(b) State two ways of preventing rusting. [2]', 4, '(a) The slow change of iron into a brown flaky substance. It needs both air (oxygen) and water.\n(b) Painting or greasing; galvanising (a coat of zinc).')
    ]),
    sec('SECTION C: BIOLOGY', '', [
      mc('Green plants make their food by', ['respiration', 'photosynthesis', 'transpiration', 'digestion'], 'B'),
      mc('Most of the digested food is absorbed in the', ['stomach', 'small intestine', 'large intestine', 'food pipe'], 'B'),
      tf('Fungi make their own food.', 'False'),
      tf('Stomata are found mainly on the surface of leaves.', 'True'),
      mt('Match the plant part with the work it does.', ['Stomata | Exchange of gases', 'Root hair | Absorbs water', 'Chlorophyll | Traps sunlight', 'Xylem | Carries water upwards'], 4),
      sa('Why do we breathe faster after running?', 2, 'The body needs more energy, so it needs more oxygen. Faster breathing brings in more oxygen.'),
      sa('Write one difference between arteries and veins.', 2, 'Arteries carry blood away from the heart; veins carry blood back to the heart.'),
      la('Describe the journey of food from the mouth to the small intestine. Name each organ and write one thing that happens there.', 4, 'Mouth: chewing, saliva acts on starch. Food pipe: pushes food down. Stomach: churning, acid and juices act on proteins. Small intestine: digestion is completed and food is absorbed.'),
      alt('What is photosynthesis? Name the raw materials and the products.', 'The process by which green plants make food using sunlight. Raw materials: carbon dioxide and water. Products: glucose and oxygen.')
    ])
  ];

  var ENGLISH = [
    sec('SECTION A: READING', '', [
      hd('Read the passage and answer the questions that follow.'),
      ps('When the old bus stopped running, the people of Malwadi thought its story was over. Mrs Fernandes, the retired headmistress, thought otherwise. She had the seats taken out, painted the bus bright yellow and filled it with shelves. Within a month the bus was a library on wheels.\n\nEvery Saturday the library bus was pushed to the banyan tree near the market. Children came first, then farmers on their way home, then grandparents who wanted the newspaper read aloud. Nobody paid a fee. The only rule, written on the door, was simple: bring the book back, and bring a friend.\n\nToday the bus holds more than two thousand books, most of them gifts from readers. "A bus is made to carry people from one place to another," says Mrs Fernandes. "This one still does. It just uses stories instead of wheels."'),
      mc('Who turned the bus into a library?', ['A farmer', 'The bus driver', 'Mrs Fernandes', 'The children'], 'C'),
      mc('Where does the bus stand every Saturday?', ['At the school gate', 'Near the banyan tree', 'Outside the bus depot', 'Beside the river'], 'B'),
      sa('What was the only rule of the library?', 2, 'Bring the book back, and bring a friend.'),
      sa('Why does Mrs Fernandes say that the bus still carries people?', 2, 'Its stories take readers to other places in their minds.'),
      sa('Find words in the passage that mean the same as:\n(a) presents\n(b) plain and easy', 2, '(a) gifts\n(b) simple'),
      sa('Suggest a suitable title for the passage. Give a reason for your choice.', 2, 'Any fitting title with a reason, such as "The Library on Wheels".')
    ]),
    sec('SECTION B: GRAMMAR', '', [
      hd('Fill in each blank with the correct form of the verb in brackets.'),
      fb('She ______ (go) to the market every Sunday.', 'goes'),
      fb('They ______ (play) football when it started to rain.', 'were playing'),
      fb('I ______ (finish) my homework already.', 'have finished'),
      hd('Do as directed.'),
      sa('Change into the passive voice: The gardener waters the plants.', 1, 'The plants are watered by the gardener.', 2),
      sa('Change into indirect speech: Ravi said, "I am tired."', 1, 'Ravi said that he was tired.', 2),
      sa('Join the sentences using "although": It was raining. We went for a walk.', 1, 'Although it was raining, we went for a walk.', 2),
      mt('Match each word with its opposite.', ['ancient | modern', 'generous | selfish', 'victory | defeat', 'expand | shrink'], 4)
    ]),
    sec('SECTION C: WRITING', '', [
      la('Write a letter to your friend inviting him or her to spend the summer holidays at your home. (About 100 words)', 5, 'Format 1, content 3, expression 1.', 12),
      alt('Write a notice for your school board about an inter-house quiz to be held next Friday. (About 50 words)', 'Format 1, content 3, expression 1.'),
      la('Write a paragraph of about 120 words on any one of these topics:\n(a) A day without electricity\n(b) My favourite corner of the house\n(c) Why trees matter', 5, 'Content 3, expression 1, accuracy 1.', 12)
    ])
  ];

  var SOCIAL = [
    sec('SECTION A', 'Objective questions.', [
      mc('The Harappan city known for its Great Bath is', ['Lothal', 'Mohenjo-daro', 'Kalibangan', 'Dholavira'], 'B'),
      mc('The imaginary line that divides the Earth into the Northern and Southern Hemispheres is the', ['Prime Meridian', 'Equator', 'Tropic of Cancer', 'Arctic Circle'], 'B'),
      mc('Who is the head of a Gram Panchayat?', ['Sarpanch', 'Collector', 'Mayor', 'Governor'], 'A'),
      mc('The Earth takes about how long to complete one rotation?', ['12 hours', '24 hours', '30 days', '365 days'], 'B'),
      fb('Ashoka gave up war after the battle of ______.', 'Kalinga'),
      fb('______ is the largest continent.', 'Asia'),
      fb('In a democracy, the government is chosen by the ______.', 'people'),
      tf('The Sun rises in the west.', 'False'),
      tf('The Vedas are among the oldest texts of India.', 'True'),
      tf('In India, every citizen aged 18 or above has the right to vote.', 'True')
    ]),
    sec('SECTION B', '', [
      mt('Match the following.', ['Globe | A model of the Earth', 'Atlas | A book of maps', 'Compass | Shows directions', 'Axis | The imaginary line on which the Earth spins', 'Orbit | The path of the Earth around the Sun'], 5)
    ]),
    sec('SECTION C', 'Answer each question in about 40 words.', [
      sa('Why did early humans move from place to place? Give three reasons.', 3, 'In search of food, in search of water, and to follow the animals they hunted as the seasons changed.', 4),
      sa('Name the three heat zones of the Earth.', 3, 'The Torrid Zone, the Temperate Zone and the Frigid Zone.', 4),
      sa('Write any three functions of a Gram Panchayat.', 3, 'Building and repairing roads and drains, supplying drinking water, keeping records of births and deaths. (Any three.)', 4),
      sa('Describe any three features of Harappan cities.', 3, 'Planned streets in a grid, covered drains, houses of baked bricks, a citadel and a lower town. (Any three.)', 4),
      sa('What is the difference between the rotation and the revolution of the Earth?', 3, 'Rotation is the spinning of the Earth on its axis (24 hours, causes day and night). Revolution is its movement around the Sun (one year, causes seasons).', 4)
    ]),
    sec('SECTION D', 'Answer each question in about 100 words.', [
      la('Describe the life and achievements of Emperor Ashoka. Why is he remembered as a great ruler?', 5, 'Mauryan emperor; the Kalinga war and his change of heart; dhamma; edicts on rocks and pillars; welfare works such as roads, wells and hospitals.', 10),
      alt('Describe the main occupations of the people of the Harappan civilisation.', 'Farming, herding, crafts such as bead making and pottery, and trade with distant lands.'),
      la('What is diversity? Explain with examples how India shows unity in diversity.', 5, 'Differences in language, food, dress, festivals and religion; shared national symbols, festivals celebrated together, the freedom struggle.', 10)
    ])
  ];

  var HINDI = [
    sec('खंड क', 'अपठित गद्यांश', [
      hd('निम्नलिखित गद्यांश को ध्यान से पढ़कर नीचे दिए गए प्रश्नों के उत्तर लिखिए।'),
      ps('पेड़ हमारे सच्चे मित्र हैं। वे हमें छाया, फल, फूल और लकड़ी देते हैं। पेड़ हवा को शुद्ध करते हैं और वर्षा लाने में सहायता करते हैं। पक्षी पेड़ों पर अपने घोंसले बनाते हैं और थके हुए यात्री उनकी छाया में आराम करते हैं।\n\nआज मनुष्य अपने लाभ के लिए पेड़ों को काट रहा है। इससे धरती का तापमान बढ़ रहा है और वर्षा कम हो रही है। यदि हम चाहते हैं कि हमारी धरती हरी-भरी रहे, तो हमें अधिक से अधिक पेड़ लगाने चाहिए और उनकी देखभाल करनी चाहिए।'),
      sa('पेड़ हमें क्या-क्या देते हैं?', 2, 'छाया, फल, फूल और लकड़ी।'),
      sa('पेड़ों को काटने से क्या हानि हो रही है?', 2, 'धरती का तापमान बढ़ रहा है और वर्षा कम हो रही है।'),
      sa('धरती को हरा-भरा रखने के लिए हमें क्या करना चाहिए?', 2, 'अधिक से अधिक पेड़ लगाने चाहिए और उनकी देखभाल करनी चाहिए।'),
      mc('"मित्र" शब्द का विलोम है', ['सखा', 'शत्रु', 'साथी', 'बंधु'], 'B'),
      sa('गद्यांश के लिए एक उचित शीर्षक लिखिए।', 1, 'पेड़: हमारे सच्चे मित्र', 1)
    ]),
    sec('खंड ख', 'व्याकरण', [
      mc('"सूर्य" का पर्यायवाची शब्द है', ['चंद्र', 'दिनकर', 'तारा', 'गगन'], 'B'),
      mc('"लड़का" शब्द का बहुवचन है', ['लड़की', 'लड़के', 'लड़कपन', 'लड़कियाँ'], 'B'),
      mc('"सुंदर" शब्द है', ['संज्ञा', 'सर्वनाम', 'विशेषण', 'क्रिया'], 'C'),
      mc('"आँखों का तारा" मुहावरे का अर्थ है', ['बहुत प्यारा', 'बहुत दूर', 'बहुत चमकीला', 'बहुत छोटा'], 'A'),
      fb('उचित कारक चिह्न भरिए: राम ______ पुस्तक पढ़ी।', 'ने'),
      fb('रिक्त स्थान भरिए: सूर्य ______ दिशा में उगता है।', 'पूर्व'),
      mt('शब्दों को उनके विलोम शब्दों से मिलाइए।', ['दिन | रात', 'सुख | दुख', 'आदर | अनादर', 'ज्ञान | अज्ञान'], 4),
      sa('निम्नलिखित शब्दों से एक-एक वाक्य बनाइए:\n(क) परिश्रम\n(ख) ईमानदार', 2, 'कोई भी सही वाक्य।', 4)
    ]),
    sec('खंड ग', 'लेखन', [
      la('अपने विद्यालय के प्रधानाचार्य को दो दिन के अवकाश के लिए प्रार्थना-पत्र लिखिए।', 5, 'प्रारूप 2, विषय-वस्तु 2, भाषा 1', 12),
      alt('अपने मित्र को जन्मदिन की बधाई देते हुए एक पत्र लिखिए।', 'प्रारूप 2, विषय-वस्तु 2, भाषा 1'),
      la('निम्नलिखित में से किसी एक विषय पर लगभग 100 शब्दों में अनुच्छेद लिखिए:\n(क) मेरा प्रिय त्योहार\n(ख) पुस्तकालय का महत्व\n(ग) वर्षा ऋतु', 5, 'विषय-वस्तु 3, भाषा 2', 12)
    ])
  ];

  var EVS = [
    sec('A. Tick the correct answer', '', [
      mc('Which part of a plant grows under the ground?', ['Leaf', 'Root', 'Flower', 'Fruit'], 'B'),
      mc('Which of these animals lives in water?', ['Cow', 'Sparrow', 'Fish', 'Goat'], 'C'),
      mc('We get wool from a', ['hen', 'sheep', 'dog', 'cat'], 'B'),
      mc('Which of these travels on water?', ['Bus', 'Train', 'Bicycle', 'Boat'], 'D')
    ]),
    sec('B. Fill in the blanks', '', [
      fb('Plants need water, air and ______ to grow.', 'sunlight'),
      fb('A baby dog is called a ______.', 'puppy'),
      fb('We should wash our ______ before eating.', 'hands'),
      fb('The ______ gives us light and heat during the day.', 'Sun')
    ]),
    sec('C. True or false', '', [
      tf('Most leaves are green.', 'True'),
      tf('Fish can fly in the sky.', 'False'),
      tf('We should waste water.', 'False'),
      tf('Birds have feathers.', 'True')
    ]),
    sec('D. Match the animal with what it gives us', '', [
      mt('Draw a line or write the letter.', ['Cow | Milk', 'Hen | Eggs', 'Bee | Honey', 'Sheep | Wool'], 4)
    ]),
    sec('E. Answer in one sentence', '', [
      sa('Name two things we get from plants.', 2, 'Fruits, vegetables, wood, shade. (Any two.)', 2),
      sa('Why should we not cut down trees?', 2, 'Trees give us clean air, shade, fruit and homes for birds.', 2)
    ])
  ];

  var COLLEGE = [
    sec('PART A', 'Answer all the questions. Each question carries 2 marks.', [
      sa('Define accounting.', 2, 'The process of recording, classifying, summarising and interpreting financial transactions.'),
      sa('What is meant by the dual aspect concept?', 2, 'Every transaction has two aspects, a debit and an equal credit. Assets = Liabilities + Capital.'),
      sa('State any two differences between a journal and a ledger.', 2, 'The journal is the book of original entry, in date order; the ledger is the book of final entry, arranged by account.'),
      sa('What is a trial balance?', 2, 'A statement of the debit and credit balances of all ledger accounts, prepared to check arithmetical accuracy.'),
      sa('Give two examples of current assets.', 2, 'Cash in hand, debtors, stock, bills receivable. (Any two.)')
    ]),
    sec('PART B', 'Answer both the questions. Each question carries 10 marks.', [
      la('(a) Explain the accounting cycle and its main steps. [5]\n(b) Journalise these transactions in the books of Mehta Traders: started business with cash Rs 2,00,000; bought goods for cash Rs 40,000; paid rent Rs 5,000. [5]', 10, '(a) Identifying, journalising, posting, trial balance, final accounts.\n(b) Cash A/c Dr to Capital A/c 2,00,000; Purchases A/c Dr to Cash A/c 40,000; Rent A/c Dr to Cash A/c 5,000.', 14),
      alt('(a) Explain any five accounting concepts. [5]\n(b) Distinguish between capital expenditure and revenue expenditure, with examples. [5]', 'Any five concepts with a line on each; three clear points of distinction with an example of each.'),
      la('What is depreciation? Explain the straight line method and the written down value method, with one example of each.', 10, 'Meaning 2, straight line method with example 4, written down value method with example 4.', 14),
      alt('A machine was bought on 1 April 2024 for Rs 1,00,000. Depreciation is charged at 10% a year on the straight line method. Show the Machinery Account for the first two years.', 'Depreciation Rs 10,000 each year. Balance carried down: Rs 90,000 after year one and Rs 80,000 after year two.')
    ])
  ];

  var WEEKLY = [
    sec('True or false', '', [
      tf('A spider has eight legs.', 'True'),
      tf('The Moon gives out its own light.', 'False'),
      tf('Ice is the solid form of water.', 'True'),
      tf('A triangle has four corners.', 'False'),
      tf('Plants give out oxygen during the day.', 'True'),
      tf('One metre is equal to 100 centimetres.', 'True')
    ]),
    sec('Fill in the blanks', '', [
      fb('There are ______ days in a week.', 'seven'),
      fb('The capital of India is ______.', 'New Delhi'),
      fb('12 × 5 = ______', '60'),
      fb('A ripe banana is ______ in colour.', 'yellow'),
      fb('A ______ shows us the time.', 'clock'),
      fb('Half of 50 is ______.', '25')
    ]),
    sec('Choose the correct answer', '', [
      mc('Which number is the largest?', ['0.5', '0.25', '0.75', '0.1'], 'C'),
      mc('Which animal is called the ship of the desert?', ['Horse', 'Camel', 'Elephant', 'Donkey'], 'B'),
      mc('How many months of the year have 31 days?', ['5', '6', '7', '8'], 'C')
    ])
  ];

  var COMPUTER = [
    sec('SECTION A', 'Choose the correct option.', [
      mc('Which of these is an input device?', ['Monitor', 'Printer', 'Keyboard', 'Speaker'], 'C'),
      mc('The part called the brain of the computer is the', ['RAM', 'CPU', 'hard disk', 'mouse'], 'B'),
      mc('One kilobyte is equal to', ['100 bytes', '1000 bits', '1024 bytes', '1024 bits'], 'C'),
      mc('Which of these is an operating system?', ['Linux', 'HTML', 'A browser', 'A spreadsheet'], 'A'),
      mc('HTML is used to', ['make web pages', 'edit photos', 'send letters', 'play music'], 'A'),
      mc('Which key moves the cursor to the next line?', ['Shift', 'Enter', 'Tab', 'Esc'], 'B'),
      mc('Which of these is NOT a storage device?', ['Pen drive', 'Hard disk', 'Scanner', 'Memory card'], 'C'),
      mc('A set of instructions given to a computer is called a', ['program', 'network', 'folder', 'window'], 'A'),
      mc('In a spreadsheet, the box where a row meets a column is a', ['cell', 'sheet', 'table', 'range'], 'A'),
      mc('Which symbol begins a formula in a spreadsheet?', ['#', '=', '@', '&'], 'B')
    ]),
    sec('SECTION B', 'Fill in the blanks.', [
      fb('The full form of RAM is ______.', 'Random Access Memory'),
      fb('The ______ is a network of networks that covers the whole world.', 'internet'),
      fb('The shortcut to copy selected text is Ctrl + ______.', 'C'),
      fb('Binary numbers use only two digits: 0 and ______.', '1'),
      fb('A ______ is a program made to harm a computer.', 'virus')
    ]),
    sec('SECTION C', 'Answer in two or three sentences.', [
      sa('What is the difference between hardware and software? Give one example of each.', 2, 'Hardware: the parts we can touch, such as a keyboard. Software: the programs that run on it, such as a word processor.'),
      sa('Write two uses of the internet in education.', 2, 'Finding information for projects; attending online classes; sharing notes. (Any two.)'),
      sa('What is a password? Write two rules for a strong password.', 2, 'A secret word that protects an account. Use at least eight characters; mix letters, numbers and symbols; never share it.'),
      sa('Convert the binary number 1011 to a decimal number. Show your working.', 2, '8 + 0 + 2 + 1 = 11'),
      sa('What is an algorithm? Write an algorithm to add two numbers.', 2, 'A step-by-step method to solve a problem. Start; read A and B; Sum = A + B; show Sum; stop.')
    ])
  ];

  var FORCES = [
    sec('', '', [
      mc('Which of these is a contact force?', ['Gravity', 'Magnetism', 'Friction', 'Static electricity'], 'C'),
      mc('What is the unit of force?', ['joule', 'newton', 'watt', 'pascal'], 'B'),
      fb('Speed = distance ÷ ______', 'time'),
      tf('Balanced forces always make an object speed up.', 'False'),
      sa('A cyclist travels 120 metres in 15 seconds.\n(a) Calculate the speed of the cyclist. [2]\n(b) How far would the cyclist travel in one minute at this speed? [2]', 0, '(a) 120 ÷ 15 = 8 m/s\n(b) 8 × 60 = 480 m', 4),
      sa('State two ways of reducing friction between moving parts.', 2, 'Lubricating with oil or grease; using ball bearings; making the surfaces smoother. (Any two.)', 3),
      sa('Explain why a parachute slows a skydiver down. Use the words "air resistance" and "weight" in your answer.', 3, 'The large canopy greatly increases air resistance. It becomes bigger than the weight, so the skydiver slows down until the two forces balance.', 5),
      sa('A box is pushed to the right with a force of 20 N. Friction of 8 N acts to the left.\n(a) Calculate the resultant force on the box. [2]\n(b) In which direction does the box speed up? [1]', 0, '(a) 20 − 8 = 12 N\n(b) To the right', 3),
      mt('Match each quantity with its unit.', ['Force | newton', 'Speed | metres per second', 'Mass | kilogram', 'Time | second'], 4),
      sa('A car of weight 9000 N is parked on a level road.\n(a) Name the two forces acting on the car. [2]\n(b) What is the size of the upward force? Give a reason. [2]', 0, '(a) Weight (gravity) and the normal contact force from the road.\n(b) 9000 N. The car is not moving, so the forces are balanced.', 4),
      la('Describe an investigation to find out how the type of surface affects the force needed to pull a block. Say what equipment you would use, what you would measure and how you would make it a fair test.', 6, 'Newton meter pulling the same block at a steady speed over different surfaces; read the force each time; keep the block, its mass and the speed the same; repeat and take a mean.', 10)
    ])
  ];

  /* ---------- sample papers for the colourful and the refined templates ---------- */
  var POP_MATHS = [
    sec('A. Choose the right answer', 'Colour the circle next to the right answer.', [
      mc('Which number comes just after 49?', ['48', '50', '59', '40'], 'B'),
      mc('How many sides does a triangle have?', ['2', '3', '4', '5'], 'B'),
      mc('Which is the biggest number?', ['67', '76', '61', '70'], 'B'),
      mc('5 + 4 =', ['8', '9', '10', '1'], 'B'),
      mc('Which shape is round?', ['Square', 'Triangle', 'Circle', 'Rectangle'], 'C')
    ]),
    sec('B. Fill in the blanks', '', [
      fb('10, 20, 30, ______, 50', '40'),
      fb('15 − 6 = ______', '9'),
      fb('There are ______ days in a week.', '7'),
      fb('Half of 12 is ______.', '6')
    ]),
    sec('C. True or false', '', [
      tf('8 is more than 6.', 'True'),
      tf('A square has three corners.', 'False'),
      tf('2 + 2 + 2 = 6', 'True')
    ]),
    sec('D. Match the number with its name', '', [
      mt('Draw a line or write the letter.', ['7 | seven', '12 | twelve', '20 | twenty', '15 | fifteen'], 4)
    ]),
    sec('E. Solve these', 'Show your working in the box.', [
      sa('Riya has 8 balloons. She gets 5 more. How many balloons does she have now?', 2, '8 + 5 = 13 balloons', 3),
      sa('There are 18 birds on a tree. 7 fly away. How many birds are left?', 2, '18 − 7 = 11 birds', 3)
    ])
  ];

  var COMIC_SCIENCE = [
    sec('ROUND 1: QUICK PICKS', 'Colour the circle next to the right answer.', [
      mc('Which planet is closest to the Sun?', ['Venus', 'Mercury', 'Earth', 'Mars'], 'B'),
      mc('Which part of a plant takes in water from the soil?', ['Leaf', 'Flower', 'Root', 'Stem'], 'C'),
      mc('Which of these animals lays eggs?', ['Cow', 'Hen', 'Goat', 'Dog'], 'B'),
      mc('Which gas do we breathe out?', ['Oxygen', 'Nitrogen', 'Carbon dioxide', 'Hydrogen'], 'C'),
      mc('Ice melting into water is a change of', ['colour', 'state', 'size', 'smell'], 'B'),
      mc('Which force pulls things down to the ground?', ['Magnetism', 'Friction', 'Gravity', 'Wind'], 'C')
    ]),
    sec('ROUND 2: TRUE OR FALSE', '', [
      tf('The Moon makes its own light.', 'False'),
      tf('Bats are mammals.', 'True'),
      tf('Plants make their food in their leaves.', 'True'),
      tf('Sound travels faster than light.', 'False')
    ]),
    sec('ROUND 3: MATCH IT', '', [
      mt('Match each animal with its home.', ['Bee | Hive', 'Spider | Web', 'Rabbit | Burrow', 'Horse | Stable'], 4)
    ]),
    sec('ROUND 4: THINK AND WRITE', '', [
      sa('Why should we drink only clean water?', 2, 'Dirty water has germs that can make us ill.', 2),
      sa('Name two things a plant needs to make its food.', 2, 'Sunlight and water (also air, carbon dioxide).', 2)
    ])
  ];

  var NOTEBOOK_ENGLISH = [
    sec('A. Pick the naming word', 'Circle the noun.', [
      mc('Which word is a naming word?', ['run', 'apple', 'happy', 'slowly'], 'B'),
      mc('Which word is a naming word?', ['school', 'jump', 'green', 'quickly'], 'A'),
      mc('Which word is a naming word?', ['sing', 'tall', 'river', 'softly'], 'C')
    ]),
    sec('B. Write the opposite', '', [
      fb('big × ______', 'small'),
      fb('hot × ______', 'cold'),
      fb('day × ______', 'night'),
      fb('happy × ______', 'sad')
    ]),
    sec('C. Match the rhyming words', '', [
      mt('Join the words that rhyme.', ['cat | hat', 'sun | fun', 'tree | bee', 'cake | lake'], 4)
    ]),
    sec('D. Fill in with a or an', '', [
      fb('______ apple', 'an'),
      fb('______ ball', 'a'),
      fb('______ umbrella', 'an')
    ]),
    sec('E. Answer in one sentence', '', [
      sa('What is your favourite fruit? Why do you like it?', 2, 'Any sensible answer in a full sentence.', 2),
      sa('Write two things you can see in your classroom.', 2, 'Any two, such as a board and a desk.', 2)
    ])
  ];

  var WATER_EVS = [
    sec('A. Tick the correct answer', '', [
      mc('Which of these is a source of water?', ['A rock', 'A river', 'A tree', 'A road'], 'B'),
      mc('When water is heated, it turns into', ['ice', 'steam', 'sand', 'oil'], 'B'),
      mc('Which part of the plant makes food?', ['Root', 'Stem', 'Leaf', 'Fruit'], 'C'),
      mc('We should keep drinking water', ['open', 'covered', 'in the sun', 'near the dustbin'], 'B')
    ]),
    sec('B. Fill in the blanks', '', [
      fb('Rain falls from the ______.', 'clouds'),
      fb('A well, a pond and a lake are ______ of water.', 'sources'),
      fb('Water turns into ice when it is very ______.', 'cold')
    ]),
    sec('C. Write true or false', '', [
      tf('We can drink water straight from a pond.', 'False'),
      tf('Plants need water to grow.', 'True'),
      tf('We should leave the tap running while we brush our teeth.', 'False')
    ]),
    sec('D. Answer these questions', '', [
      sa('Why do we need water? Write two reasons.', 2, 'To drink and to cook; to keep clean; to grow crops. (Any two.)', 3),
      sa('What happens to a puddle on a sunny day?', 2, 'The water slowly dries up and goes into the air.', 3),
      la('Write four ways in which we can save water at home.', 4, 'Turn off the tap while brushing; mend leaking taps; use a bucket, not a hose; reuse water for plants. (Any four.)', 5)
    ])
  ];

  var GRADIENT_GK = [
    sec('', '', [
      mc('Which is the longest river in India?', ['Yamuna', 'Ganga', 'Godavari', 'Narmada'], 'B'),
      mc('How many bones does an adult human have?', ['106', '206', '306', '186'], 'B'),
      mc('Which planet has the most moons found so far?', ['Earth', 'Mars', 'Saturn', 'Venus'], 'C'),
      mc('The instrument used to see very small things is a', ['telescope', 'microscope', 'periscope', 'stethoscope'], 'B'),
      mc('Which is the largest hot desert in the world?', ['Thar', 'Gobi', 'Sahara', 'Kalahari'], 'C'),
      mc('Who is known as the Missile Man of India?', ['C. V. Raman', 'A. P. J. Abdul Kalam', 'Homi Bhabha', 'Vikram Sarabhai'], 'B'),
      mc('How many players does a hockey team have on the field?', ['9', '10', '11', '12'], 'C'),
      mc('Which gas makes up most of the air?', ['Oxygen', 'Nitrogen', 'Carbon dioxide', 'Argon'], 'B'),
      mc('The smallest state of India by area is', ['Goa', 'Sikkim', 'Tripura', 'Manipur'], 'A'),
      mc('Which organ cleans the blood in our body?', ['Heart', 'Lungs', 'Kidneys', 'Stomach'], 'C'),
      mc('Which is the fastest land animal?', ['Lion', 'Horse', 'Cheetah', 'Deer'], 'C'),
      mc('In which year did India become independent?', ['1945', '1947', '1950', '1952'], 'B'),
      mc('Which shape has five sides?', ['Hexagon', 'Pentagon', 'Octagon', 'Square'], 'B'),
      mc('The freezing point of water is', ['0 °C', '10 °C', '32 °C', '100 °C'], 'A'),
      mc('Which is the national flower of India?', ['Rose', 'Lotus', 'Sunflower', 'Marigold'], 'B'),
      mc('Which continent is Egypt in?', ['Asia', 'Europe', 'Africa', 'Australia'], 'C'),
      mc('A baby kangaroo is called a', ['cub', 'joey', 'kid', 'calf'], 'B'),
      mc('Which is the hottest planet in our solar system?', ['Mercury', 'Venus', 'Mars', 'Jupiter'], 'B'),
      mc('What do bees make?', ['Milk', 'Silk', 'Honey', 'Paper'], 'C'),
      mc('Which of these is a prime number?', ['9', '15', '21', '23'], 'D')
    ])
  ];

  var POP_HINDI = [
    sec('क. सही उत्तर चुनिए', 'सही उत्तर वाले गोले में रंग भरिए।', [
      mc('इनमें से फल कौन-सा है?', ['आलू', 'केला', 'गाजर', 'प्याज़'], 'B'),
      mc('"दिन" का उल्टा शब्द है', ['सुबह', 'रात', 'शाम', 'धूप'], 'B'),
      mc('गाय के बच्चे को क्या कहते हैं?', ['पिल्ला', 'बछड़ा', 'मेमना', 'चूज़ा'], 'B'),
      mc('सप्ताह में कितने दिन होते हैं?', ['पाँच', 'छह', 'सात', 'आठ'], 'C')
    ]),
    sec('ख. रिक्त स्थान भरिए', '', [
      fb('आसमान का रंग ______ है।', 'नीला'),
      fb('हम ______ से सुनते हैं।', 'कानों'),
      fb('मोर हमारा राष्ट्रीय ______ है।', 'पक्षी')
    ]),
    sec('ग. सही या गलत लिखिए', '', [
      tf('सूरज रात में निकलता है।', 'गलत'),
      tf('मछली पानी में रहती है।', 'सही'),
      tf('हमें रोज़ नहाना चाहिए।', 'सही')
    ]),
    sec('घ. मिलान कीजिए', '', [
      mt('जानवर को उसकी आवाज़ से मिलाइए।', ['कुत्ता | भौं-भौं', 'बिल्ली | म्याऊँ', 'गाय | रँभाना', 'कोयल | कुहू-कुहू'], 4)
    ]),
    sec('ङ. एक वाक्य में उत्तर दीजिए', '', [
      sa('तुम्हारा प्रिय त्योहार कौन-सा है?', 2, 'कोई भी सही उत्तर पूरे वाक्य में।', 2),
      sa('हमें पेड़ क्यों लगाने चाहिए?', 2, 'पेड़ हमें छाया, फल और साफ़ हवा देते हैं।', 2)
    ])
  ];

  var ED_ENGLISH = [
    sec('SECTION A: READING', '', [
      hd('Read the passage carefully and answer the questions that follow.'),
      ps('For a decade the house sparrow seemed to be leaving our cities. Old buildings with gaps under the tiles were pulled down; new towers of glass and steel offered nowhere to nest. Gardens gave way to paving, and the insects that sparrow chicks need in their first days went with them.\n\nYet in the last few years, bird counts in several towns have shown a small but steady return. The reason is not a single grand plan but thousands of small acts: a wooden box fixed under a balcony, a strip of wild grass left uncut, a shallow bowl of water on a hot afternoon. Schools have built nest boxes in craft lessons, and housing societies now compete over who can count the most chicks.\n\nThe lesson is a hopeful one. A city does not have to be a desert for wildlife. It needs only to leave a little room.'),
      mc('According to the passage, why did sparrows leave the cities?', ['They were hunted', 'They lost places to nest and food for their chicks', 'The weather became colder', 'They moved to forests'], 'B'),
      mc('The word "steady" in the second paragraph is closest in meaning to', ['sudden', 'regular', 'noisy', 'weak'], 'B'),
      sa('List two small acts that have helped sparrows return.', 2, 'Nest boxes under balconies; strips of wild grass; bowls of water. (Any two.)', 3),
      sa('What does the writer mean by "A city does not have to be a desert for wildlife"?', 2, 'A city can support animals and birds if people leave some space and food for them.', 3)
    ]),
    sec('SECTION B: WRITING', '', [
      la('Write an article of about 150 words on "Screens and sleep: why teenagers need a digital sunset".', 6, 'Format 1, content 3, expression 2.', 12),
      alt('Write a letter of about 150 words to the editor of a national daily about the need for safe cycling lanes in your city.', 'Format 1, content 3, expression 2.')
    ]),
    sec('SECTION C: LITERATURE', '', [
      sa('Explain the difference between a simile and a metaphor. Give one example of each.', 3, 'A simile compares using like or as (brave as a lion); a metaphor says one thing is another (he is a lion in battle).', 4),
      sa('What is the purpose of a flashback in a story? Give an example from any story you have read.', 3, 'It shows an earlier event to explain the present. Any suitable example.', 4),
      la('"The best stories are about ordinary people facing one hard choice." Discuss with reference to any two stories or plays you have studied this year. (About 120 words)', 6, 'Two texts, a clear argument and close reference. Content 4, expression 2.', 12)
    ])
  ];

  var MIN_PHYSICS = [
    sec('SECTION A', 'Multiple choice questions. Each question carries 1 mark.', [
      mc('The SI unit of electric field is', ['N C⁻¹', 'C N⁻¹', 'J C⁻¹', 'V m'], 'A'),
      mc('The power of a convex lens of focal length 50 cm is', ['+0.5 D', '+2 D', '−2 D', '+50 D'], 'B'),
      mc('In the photoelectric effect, the kinetic energy of the emitted electrons depends on the', ['intensity of light', 'frequency of light', 'area of the plate', 'time of exposure'], 'B'),
      mc('A charge moving parallel to a magnetic field feels a force that is', ['greatest', 'zero', 'along the field', 'against the field'], 'B'),
      mc('In an n-type semiconductor, the majority charge carriers are', ['holes', 'electrons', 'protons', 'positive ions'], 'B'),
      mc('Lenz\'s law follows from the conservation of', ['charge', 'momentum', 'energy', 'mass'], 'C')
    ]),
    sec('SECTION B', 'Very short answer questions. Each question carries 2 marks.', [
      sa('State Gauss\'s law in electrostatics.', 2, 'The electric flux through a closed surface equals the total charge enclosed divided by ε₀.', 3),
      sa('Why is the core of a transformer laminated?', 2, 'To reduce eddy currents and so the energy lost as heat.', 3),
      sa('Write two differences between interference and diffraction.', 2, 'Interference: two coherent sources, fringes of equal width. Diffraction: one source, central fringe widest, brightness falls off.', 3),
      sa('What is meant by the binding energy of a nucleus?', 2, 'The energy needed to separate a nucleus completely into its protons and neutrons.', 3)
    ]),
    sec('SECTION C', 'Short answer questions. Each question carries 3 marks.', [
      sa('Derive an expression for the drift velocity of electrons in a conductor in terms of the relaxation time.', 3, 'a = eE/m; v = aτ = eEτ/m.', 5),
      sa('A ray of light passes from air into glass of refractive index 1.5 at an angle of incidence of 30°. Find the angle of refraction.', 3, 'sin r = sin 30° ÷ 1.5 = 0.333, so r ≈ 19.5°.', 5),
      alt('Find the critical angle for glass of refractive index 1.5.', 'sin C = 1 ÷ 1.5 = 0.667, so C ≈ 41.8°.'),
      sa('Draw a labelled block diagram of a simple communication system and give the work of each part.', 3, 'Transmitter, channel, receiver, with the role of each.', 5)
    ]),
    sec('SECTION D', 'Long answer questions. Each question carries 5 marks.', [
      la('(a) State Kirchhoff\'s two laws. [2]\n(b) Using them, derive the condition for balance of a Wheatstone bridge. [3]', 5, '(a) Junction law: the sum of currents at a junction is zero. Loop law: the sum of potential changes round a loop is zero.\n(b) P/Q = R/S.', 10),
      alt('(a) Explain the working of an AC generator with a labelled diagram. [3]\n(b) Write the expression for the emf it produces. [2]', 'Coil turning in a magnetic field; the changing flux induces an emf. e = NBAω sin ωt.'),
      la('(a) What is a wavefront? [1]\n(b) Using Huygens\' principle, prove the law of reflection. [4]', 5, '(a) The locus of points vibrating in the same phase.\n(b) Construction with secondary wavelets; the angle of incidence equals the angle of reflection.', 10)
    ])
  ];

  var MARBLE_UNI = [
    sec('PART A', 'Answer any five questions. Each question carries 2 marks.', [
      sa('Define gross domestic product.', 2, 'The market value of all final goods and services produced within a country in a year.', 0),
      sa('What is the marginal propensity to consume?', 2, 'The share of an extra rupee of income that is spent on consumption: ΔC/ΔY.', 0),
      sa('Distinguish between nominal and real GDP.', 2, 'Nominal GDP uses current prices; real GDP uses the prices of a base year.', 0),
      sa('What is meant by the investment multiplier?', 2, 'The change in income divided by the change in investment that caused it: 1/(1 − MPC).', 0),
      sa('State two functions of a central bank.', 2, 'Issuing currency; banker to the government; lender of last resort; controlling credit. (Any two.)', 0),
      sa('What is the repo rate?', 2, 'The rate at which the central bank lends to commercial banks for a short time against securities.', 0),
      sa('Define inflation.', 2, 'A continuing rise in the general level of prices.', 0)
    ]),
    sec('PART B', 'Answer any three questions. Each question carries 5 marks.', [
      sa('Explain the circular flow of income in a two-sector economy.', 5, 'Households supply factors and receive income; firms sell goods and receive spending. Flows of money and of real goods.', 0),
      sa('Discuss the difficulties in measuring national income in India.', 5, 'The non-monetised sector, gaps in data, double counting, black money, goods kept for own use.', 0),
      sa('Explain the paradox of thrift.', 5, 'If everyone tries to save more, demand and income fall, so total saving may not rise.', 0),
      sa('Describe the tools of monetary policy.', 5, 'Quantitative: repo rate, reserve ratios, open market operations. Qualitative: margin rules, moral suasion.', 0),
      sa('Distinguish between demand-pull and cost-push inflation.', 5, 'Demand-pull: too much demand for the goods available. Cost-push: rising costs of production passed on to prices.', 0)
    ]),
    sec('PART C', 'Answer any two questions. Each question carries 10 marks.', [
      la('Critically examine the Keynesian theory of income and employment.', 10, 'Effective demand, the consumption function, investment, the multiplier, underemployment equilibrium; criticisms.', 0),
      la('What is fiscal policy? Explain its role in bringing economic stability to a developing economy.', 10, 'Taxation, public spending and borrowing; counter-cyclical use; growth, equality and stability.', 0),
      la('Explain the IS-LM model and show how equilibrium income and the rate of interest are found.', 10, 'Goods market (IS) and money market (LM) curves; where they cross; shifts with fiscal and monetary policy.', 0)
    ])
  ];

  var JP_CHEM = [
    sec('Section A', 'Choose the correct option.', [
      mc('Which of these equations is balanced?', ['H₂ + O₂ → H₂O', '2H₂ + O₂ → 2H₂O', 'H₂ + 2O₂ → H₂O', '2H₂ + 2O₂ → H₂O'], 'B'),
      mc('The pH of pure water at 25 °C is', ['0', '5', '7', '14'], 'C'),
      mc('Which metal does not react with dilute hydrochloric acid?', ['Zinc', 'Magnesium', 'Iron', 'Copper'], 'D'),
      mc('The functional group in ethanol is', ['–COOH', '–OH', '–CHO', '–CO–'], 'B'),
      mc('Baking soda is', ['sodium carbonate', 'sodium hydrogencarbonate', 'calcium carbonate', 'sodium chloride'], 'B')
    ]),
    sec('Section B', 'Answer in one or two sentences.', [
      sa('Why do we keep silver chloride in dark bottles?', 2, 'Light breaks it down into silver and chlorine.', 3),
      sa('What is a displacement reaction? Give one example.', 2, 'A more reactive element pushes a less reactive one out of its compound. Fe + CuSO₄ → FeSO₄ + Cu.', 3),
      sa('Why does carbon form compounds mainly by covalent bonds?', 2, 'It can neither gain nor lose four electrons easily, so it shares them.', 3),
      sa('Name the gas given off when zinc reacts with sodium hydroxide solution.', 1, 'Hydrogen', 2)
    ]),
    sec('Section C', 'Answer in detail.', [
      la('(a) What is corrosion? [1]\n(b) Explain two ways of preventing the rusting of iron. [2]\n(c) Why is aluminium used for cooking vessels although it is a reactive metal? [2]', 5, '(a) The slow eating away of a metal by air, water or chemicals.\n(b) Painting, oiling, galvanising.\n(c) A thin oxide layer protects it, and it conducts heat well.', 8),
      alt('Describe how a metal of middle reactivity is taken out of its sulphide ore, with equations.', 'Roasting the sulphide to an oxide, then reducing the oxide with carbon. 2ZnS + 3O₂ → 2ZnO + 2SO₂; ZnO + C → Zn + CO.'),
      la('Explain how soap cleans, with a labelled diagram of a micelle.', 5, 'Ionic head in water, carbon tail in the oil; micelles hold the dirt; it is washed away.', 8)
    ])
  ];

  var PAPER_HISTORY = [
    sec('SECTION A', 'Objective questions.', [
      mc('The French Revolution began in the year', ['1689', '1776', '1789', '1815'], 'C'),
      mc('The storming of which prison marked its start?', ['The Bastille', 'The Tower', 'Alcatraz', 'Newgate'], 'A'),
      mc('Who wrote "The Social Contract"?', ['Voltaire', 'Rousseau', 'Montesquieu', 'Locke'], 'B'),
      mc('The Russian Revolution of October 1917 was led by the', ['Mensheviks', 'Bolsheviks', 'Liberals', 'Tsarists'], 'B'),
      fb('The national anthem of France is called the ______.', 'Marseillaise'),
      fb('The tax paid directly to the church in France was called the ______.', 'tithe'),
      fb('Lenin\'s April Theses asked for land, peace and ______.', 'bread')
    ]),
    sec('SECTION B', 'Source-based question.', [
      hd('Read the source and answer the questions.'),
      ps('"We have been told for years that the soil belongs to those who hold the papers. Yet it is our hands that turn it, our children who carry the water, and our grain that fills the storehouses of the town. We ask only this: that the man who sows should not go hungry at harvest." (From a petition by the farmers of a northern district, about 1920. Adapted for this paper.)'),
      sa('According to the farmers, who owns the land?', 1, 'Those who hold the papers: the landlords.', 2),
      sa('What do the farmers ask for in the petition?', 2, 'That the person who sows the crop should not go hungry: a fair share of the harvest.', 3),
      sa('Give one reason why petitions like this became common in the early twentieth century.', 2, 'High rents and taxes, debt, falling prices, and new political movements. (Any one, explained.)', 3)
    ]),
    sec('SECTION C', 'Answer each question in about 80 words.', [
      sa('Describe the three estates of French society before the Revolution.', 3, 'Clergy, nobility and the third estate; the privileges of the first two; taxes paid by the third.', 5),
      sa('Explain two ideas of the Enlightenment that inspired the Revolution.', 3, 'Liberty and equality before the law; government by consent; separation of powers.', 5),
      sa('Why had the Tsar\'s government become unpopular by 1917?', 3, 'War losses, food shortages, rising prices, autocratic rule, Rasputin\'s influence.', 5)
    ]),
    sec('SECTION D', 'Answer each question in about 150 words.', [
      la('Explain the main changes that the Revolution brought to the lives of ordinary people in France.', 5, 'End of feudal dues, tithes abolished, the Declaration of Rights, new laws, censorship ended, schooling.', 10),
      alt('Describe the part women played in the French Revolution and the rights they won.', 'Women\'s clubs and newspapers; demands for votes and education; schooling made compulsory, divorce made legal; the vote won only in 1946.')
    ])
  ];

  var ORI_BIOLOGY = [
    sec('Section A', 'Choose the correct option.', [
      mc('The powerhouse of the cell is the', ['nucleus', 'ribosome', 'mitochondrion', 'Golgi body'], 'C'),
      mc('Which of these cells has no nucleus when mature?', ['Nerve cell', 'Red blood cell', 'Muscle cell', 'White blood cell'], 'B'),
      mc('The site of protein synthesis is the', ['lysosome', 'ribosome', 'vacuole', 'centrosome'], 'B'),
      mc('Which kingdom do mushrooms belong to?', ['Plantae', 'Animalia', 'Fungi', 'Monera'], 'C'),
      mc('The two-word naming of living things was introduced by', ['Darwin', 'Linnaeus', 'Mendel', 'Hooke'], 'B')
    ]),
    sec('Section B', 'Match and explain.', [
      mt('Match each cell part with its work.', ['Cell membrane | Controls what enters and leaves', 'Chloroplast | Makes food using light', 'Lysosome | Breaks down waste', 'Nucleus | Holds the genetic material', 'Cell wall | Gives shape and support'], 5),
      sa('Write two differences between prokaryotic and eukaryotic cells.', 2, 'Prokaryotic: no true nucleus, no membrane-bound organelles. Eukaryotic: a true nucleus and membrane-bound organelles.', 3),
      sa('What is binomial nomenclature? Write the scientific name of human beings.', 2, 'Naming with a genus and a species name. Homo sapiens.', 3),
      sa('Why are viruses called a link between the living and the non-living?', 2, 'They multiply only inside living cells but can be crystallised like non-living matter.', 3)
    ]),
    sec('Section C', 'Explain in detail.', [
      la('Describe the structure of the plasma membrane according to the fluid mosaic model. Why is it called selectively permeable?', 5, 'A lipid bilayer with proteins floating in it; carbohydrates on the surface; it lets some substances pass and stops others.', 8),
      alt('Explain the five-kingdom classification, with one example of each kingdom.', 'Monera (bacteria), Protista (amoeba), Fungi (yeast), Plantae (mango), Animalia (frog).'),
      la('(a) What is mitosis? [1]\n(b) Describe its four stages. [4]', 5, '(a) Division of a cell into two cells with the same number of chromosomes.\n(b) Prophase, metaphase, anaphase, telophase, with the main events of each.', 8)
    ])
  ];

  var DEFAULTS = {
    paper: 'a4', orientation: 'portrait', accent: '#16131C', font: 'Tinos', lang: 'en',
    school: 'GREENFIELD PUBLIC SCHOOL', tagline: '', exam: 'Unit Test 2 (2026-27)', subject: 'Science', klass: 'VIII', date: '14 August 2026',
    time: '1 hour 30 minutes', maxMarks: '', code: 'SC/08/UT2', setLabel: '', logo: '',
    showName: true, showRoll: true, showSection: true, showScore: false,
    instructions: ['All questions are compulsory.', 'The paper has four sections: A, B, C and D.', 'Marks for each question are shown against it.', 'Write neatly and number your answers correctly.'],
    sections: UNIT_TEST,
    header: 'classic', secStyle: 'centre', numbering: 'continuous', numStyle: 'dot', optStyle: 'a', marksStyle: 'bracket', totals: true, columns: 'one',
    answerLines: false, lineStyle: 'lines', ruleGap: 8, sets: 1, seed: 2027, shuffleQuestions: true, shuffleOptions: true, answerKey: false,
    footer: true, pto: true, border: true, frame: 'line', size: 11, spacing: 1.35, gap: 3, decor: 'full'
  };

  var TEMPLATES = [
    { id: 'unit-test', name: 'Unit test, four sections', group: 'School exams', note: 'Science, 40 marks, sections A to D', spec: {} },
    { id: 'half-yearly-maths', name: 'Half-yearly maths', group: 'School exams', note: 'Class VII, 50 marks, with OR choices',
      spec: { school: 'ST. XAVIER\'S HIGH SCHOOL, NASHIK', exam: 'Half-Yearly Examination 2026-27', subject: 'Mathematics', klass: 'VII', date: '21 September 2026', time: '2 hours', code: 'MA/07/HY', border: false,
        instructions: ['All questions are compulsory. Two questions have an internal choice.', 'Section A has 10 questions of 1 mark each. Section B has 5 questions of 2 marks each.', 'Section C has 5 questions of 3 marks each. Section D has 3 questions of 5 marks each.', 'Calculators are not allowed. Show all the steps of your working.'], sections: MATHS } },
    { id: 'science-term', name: 'Science term paper', group: 'School exams', note: 'Physics, chemistry and biology in a boxed heading',
      spec: { school: 'Lakeview International School', exam: 'Term 1 Examination, 2026-27', subject: 'General Science', klass: 'VII', date: '5 October 2026', time: '1 hour 30 minutes', code: '', header: 'boxed', font: 'Source Serif 4', size: 10.5, accent: '#1E3A5F', border: false, showSection: false,
        instructions: ['Answer all the questions. Question 22 has a choice.', 'No diagrams are needed in this paper.', 'Write the question number clearly before each answer.'], sections: SCIENCE } },
    { id: 'english-passage', name: 'English with a passage', group: 'School exams', note: 'Reading, grammar and writing',
      spec: { school: 'HILLCREST SECONDARY SCHOOL', exam: 'Periodic Test 1', subject: 'English Language', klass: 'VIII', date: '20 July 2026', time: '1 hour 30 minutes', code: '', font: 'PT Serif', size: 10.5, border: false, showSection: true,
        instructions: ['The paper has three sections: Reading, Grammar and Writing.', 'All questions are compulsory. Keep to the word limits.'], sections: ENGLISH } },
    { id: 'social-studies', name: 'Social studies paper', group: 'School exams', note: 'History, geography and civics with a matching question',
      spec: { school: 'NEW HORIZON PUBLIC SCHOOL', exam: 'Term 2 Examination', subject: 'Social Studies', klass: 'VI', date: '8 February 2027', time: '1 hour 30 minutes', code: 'SST/06/T2', numStyle: 'q', font: 'Libre Baskerville', size: 10, accent: '#6B1D1D',
        instructions: ['All questions are compulsory.', 'Answers to Sections C and D should keep to the word limit.', 'Write neatly. Marks may be cut for untidy work.'], sections: SOCIAL } },
    { id: 'hindi-paper', name: 'Hindi paper', group: 'School exams', note: 'Devanagari, with Hindi labels and option letters',
      spec: { lang: 'hi', font: 'Noto Serif Devanagari', optStyle: 'ka', size: 11, spacing: 1.6, school: 'सरस्वती विद्या मंदिर, इंदौर', exam: 'अर्धवार्षिक परीक्षा 2026-27', subject: 'हिंदी', klass: '6', date: '21 सितंबर 2026', time: '2 घंटे', code: '',
        instructions: ['सभी प्रश्न अनिवार्य हैं।', 'प्रत्येक प्रश्न के अंक उसके सामने दिए गए हैं।', 'उत्तर साफ़ और सुंदर लिखावट में लिखिए।'], sections: HINDI } },
    { id: 'class-test-20', name: 'Class test, 20 marks', group: 'Tests and quizzes', note: 'One page of maths with a short heading',
      spec: { school: 'Maple Grove School', exam: 'Class Test: Fractions and Decimals', subject: 'Mathematics', klass: 'VI', date: '12 August 2026', time: '40 minutes', code: '', header: 'compact', font: 'Inter', size: 10.5, border: false, totals: false, pto: false, showSection: true, showScore: true, instructions: [], sections: CLASS_TEST } },
    { id: 'mcq-quiz', name: 'MCQ quiz, two columns', group: 'Tests and quizzes', note: '25 questions on one page, with the answer key',
      spec: { school: 'Sunrise Academy', exam: 'Inter-House Quiz, Round 1', subject: 'General Knowledge', klass: 'VII', date: '4 September 2026', time: '20 minutes', code: '', header: 'compact', font: 'Inter', size: 9.5, columns: 'two', border: false, totals: false, pto: false, answerKey: true, showScore: true, showSection: false, gap: 1.8, spacing: 1.3,
        instructions: ['Each question carries 1 mark. Circle the letter of the correct answer.'], sections: QUIZ } },
    { id: 'weekly-quiz', name: 'Weekly quiz on A5', group: 'Tests and quizzes', note: 'True or false, blanks and three choices on a half sheet',
      spec: { paper: 'a5', school: 'Little Oaks School', exam: 'Friday Quiz 7', subject: 'Science and Maths', klass: 'V', date: '', time: '15 minutes', code: '', header: 'compact', font: 'Nunito', size: 9.5, spacing: 1.25, accent: '#0F5C55', totals: true, pto: false, footer: false, showRoll: false, showSection: false, showScore: true, gap: 1.2, instructions: [], sections: WEEKLY } },
    { id: 'two-sets-key', name: 'Two sets with a key', group: 'Tests and quizzes', note: 'Set A and Set B in a different order, then the answers',
      spec: { school: 'RIVERSIDE MODEL SCHOOL', exam: 'Unit Test 1', subject: 'Computer Science', klass: 'VIII', date: '27 July 2026', time: '45 minutes', code: 'CS/08/UT1', sets: 2, answerKey: true, font: 'Source Serif 4', size: 10.5, border: true, seed: 4821,
        instructions: ['All questions are compulsory.', 'Write the set of your paper on your answer sheet.'], sections: COMPUTER } },
    { id: 'primary-evs', name: 'Primary EVS worksheet', group: 'Worksheets', note: 'Big type, tick boxes and lines to write on',
      spec: { school: 'Rainbow Primary School', exam: 'My EVS Test', subject: 'EVS', klass: 'III', date: '', time: '30 minutes', code: '', header: 'compact', font: 'Nunito', size: 13.5, spacing: 1.45, gap: 3.5, accent: '#1F5FA8', answerLines: true, ruleGap: 10, optStyle: 'A', totals: true, showRoll: false, showSection: true, showScore: true, pto: false, numbering: 'section', instructions: [], sections: EVS } },
    { id: 'topic-test-lines', name: 'Topic test with answer lines', group: 'Worksheets', note: 'Pupils write on the paper; marks shown in words',
      spec: { school: 'Ashdown Community School', exam: 'End of Topic Test: Forces and Motion', subject: 'Science', klass: 'Year 8', date: '', time: '40 minutes', code: '', font: 'Atkinson Hyperlegible', size: 10.5, marksStyle: 'words', optStyle: 'Adot', answerLines: true, ruleGap: 8.5, border: false, totals: false, showRoll: false, showSection: false, showScore: true, gap: 4,
        instructions: ['Answer all the questions in the spaces provided.', 'You may use a calculator.', 'Show your working in calculations.'], sections: FORCES } },
    { id: 'college-internal', name: 'College internal test', group: 'College', note: 'Two parts with OR choices and marks for each part',
      spec: { school: 'Northbridge College of Arts and Commerce', exam: 'First Internal Assessment Test, October 2026', subject: 'Financial Accounting (BC 101)', klass: 'B.Com Semester I', date: '12 October 2026', time: '1 hour 30 minutes', code: 'BC101/IA1', header: 'boxed', font: 'PT Serif', size: 10.5, border: false, showName: true, showRoll: true, showSection: false,
        instructions: ['Answer all the questions in Part A.', 'In Part B, each question has a choice. Answer either the question or its alternative.', 'Figures in brackets show the marks.'], sections: COLLEGE } },
    /* colourful papers for young classes: bright, friendly and still clear in print */
    { id: 'pop-maths', name: 'Colour pop maths', group: 'Colourful papers', note: 'Class 2, big type, circles to colour in',
      spec: { look: 'colour-pop', accent: '#E5386D', school: 'Little Stars Public School', exam: 'My Maths Test', subject: 'Maths', klass: '2', date: '', time: '45 minutes', code: '', header: 'card', secStyle: 'pill', numStyle: 'circle', optStyle: 'bubble', marksStyle: 'pill',
        font: 'Nunito', size: 13, spacing: 1.45, gap: 3.5, border: false, answerLines: true, lineStyle: 'box', ruleGap: 9, totals: false, pto: false, numbering: 'section', showRoll: false, showSection: true, showScore: true, instructions: [], sections: POP_MATHS } },
    { id: 'comic-science', name: 'Comic science quiz', group: 'Colourful papers', note: 'Class 5, four rounds with a bold banner',
      spec: { look: 'comic', accent: '#E5352B', school: 'Bright Minds Academy', exam: 'Super Science Quiz', subject: 'Science', klass: 'V', date: '', time: '40 minutes', code: '', header: 'banner', secStyle: 'pill', numStyle: 'circle', optStyle: 'bubble', marksStyle: 'pill',
        font: 'Nunito', size: 12, spacing: 1.4, gap: 3, border: false, answerLines: true, lineStyle: 'lines', ruleGap: 8.5, totals: true, pto: false, showRoll: false, showScore: true, instructions: ['Read each question twice before you answer.', 'Colour the circle fully for your answer.'], sections: COMIC_SCIENCE } },
    { id: 'notebook-english', name: 'Notebook English test', group: 'Colourful papers', note: 'Class 3, squared paper and a handwritten heading',
      spec: { look: 'notebook', accent: '#D8473F', school: 'Green Valley School', exam: 'English Test 2', subject: 'English', klass: 'III', date: '', time: '40 minutes', code: '', header: 'compact', secStyle: 'line', numStyle: 'dot', optStyle: 'a', marksStyle: 'bracket',
        font: 'Nunito', size: 12.5, spacing: 1.45, gap: 3.2, border: false, answerLines: true, lineStyle: 'lines', ruleGap: 9, totals: true, pto: false, numbering: 'section', showRoll: false, showScore: true, instructions: [], sections: NOTEBOOK_ENGLISH } },
    { id: 'watercolour-evs', name: 'Watercolour EVS test', group: 'Colourful papers', note: 'Class 4, soft washes and dotted lines to write on',
      spec: { look: 'watercolour', accent: '#2E86A6', school: 'Riverside Primary School', exam: 'EVS Test: Water and Plants', subject: 'EVS', klass: 'IV', date: '', time: '45 minutes', code: '', header: 'card', secStyle: 'band', numStyle: 'circle', optStyle: 'bubble', marksStyle: 'pill',
        font: 'Nunito', size: 12, spacing: 1.45, gap: 3.2, border: false, answerLines: true, lineStyle: 'dots', ruleGap: 9, totals: true, pto: false, showRoll: false, showScore: true, instructions: [], sections: WATER_EVS } },
    { id: 'gradient-gk', name: 'Gradient GK quiz', group: 'Colourful papers', note: 'Class 7, 20 questions in two columns with a key',
      spec: { look: 'gradient', accent: '#6D3BE0', school: 'Orchid International School', exam: 'General Knowledge Quiz', subject: 'GK', klass: 'VII', date: '18 November 2026', time: '20 minutes', code: '', header: 'banner', secStyle: 'pill', numStyle: 'circle', optStyle: 'bubble', marksStyle: 'none',
        font: 'Inter', size: 10, spacing: 1.3, gap: 2.2, columns: 'two', border: false, totals: false, pto: false, answerKey: true, showSection: false, showScore: true, instructions: ['Each question carries 1 mark. Colour the circle of the right answer.'], sections: GRADIENT_GK } },
    { id: 'pop-hindi', name: 'Colour pop Hindi', group: 'Colourful papers', note: 'Class 3 Hindi with bright labels',
      spec: { look: 'colour-pop', accent: '#F08A24', lang: 'hi', font: 'Noto Sans Devanagari', school: 'बाल भारती पब्लिक स्कूल, भोपाल', exam: 'हिंदी परीक्षा', subject: 'हिंदी', klass: '3', date: '', time: '45 मिनट', code: '', header: 'card', secStyle: 'pill', numStyle: 'circle', optStyle: 'bubble', marksStyle: 'pill',
        size: 12.5, spacing: 1.6, gap: 3.2, border: false, answerLines: true, lineStyle: 'lines', ruleGap: 9.5, totals: false, pto: false, numbering: 'section', showRoll: false, showScore: true, instructions: [], sections: POP_HINDI } },
    /* refined papers for senior classes and colleges */
    { id: 'editorial-english', name: 'Editorial English paper', group: 'Refined papers', note: 'Class 12, reading, writing and literature',
      spec: { look: 'editorial', accent: '#B3261E', school: 'Westbrook Senior Secondary School', tagline: 'Affiliated to CBSE, New Delhi', exam: 'Pre-Board Examination 2026-27', subject: 'English Core', klass: 'XII', date: '9 January 2027', time: '1 hour 30 minutes', code: 'ENG/12/PB', header: 'classic', secStyle: 'line', numStyle: 'dot', optStyle: 'a', marksStyle: 'bracket',
        font: 'Source Serif 4', size: 10.5, spacing: 1.4, gap: 3, border: false, totals: true, pto: true, showSection: true,
        instructions: ['The paper has three sections. All questions are compulsory.', 'Question 6 has an internal choice.', 'Keep to the word limits where they are given.'], sections: ED_ENGLISH } },
    { id: 'minimal-physics', name: 'Minimal physics paper', group: 'Refined papers', note: 'Class 12, a clean grid of boxes and hairlines',
      spec: { look: 'minimal', accent: '#2F5BEA', school: 'Crescent Senior Secondary School', exam: 'Half-Yearly Examination 2026-27', subject: 'Physics (042)', klass: 'XII', date: '24 September 2026', time: '2 hours', code: 'PHY/12/HY', header: 'boxed', secStyle: 'band', numStyle: 'dot', optStyle: 'a', marksStyle: 'bracket',
        font: 'Inter', size: 10, spacing: 1.4, gap: 2.8, border: false, totals: true, pto: true, showSection: false,
        instructions: ['All questions are compulsory. There is an internal choice in Sections C and D.', 'Use of calculators is not allowed.', 'Draw neat, labelled diagrams wherever needed.'], sections: MIN_PHYSICS } },
    { id: 'marble-university', name: 'Marble university exam', group: 'Refined papers', note: 'B.A. semester paper with answer any choices',
      spec: { look: 'marble', accent: '#9A7326', school: 'KAVERI UNIVERSITY', tagline: 'Department of Economics', exam: 'B.A. Semester III Examination, November 2026', subject: 'Macroeconomics (ECO 301)', klass: 'B.A. Economics, Semester III', date: '21 November 2026', time: '3 hours', maxMarks: '50', code: 'ECO301', header: 'classic', secStyle: 'centre', numStyle: 'dot', marksStyle: 'bracket',
        font: 'PT Serif', size: 10.5, spacing: 1.4, gap: 2.8, border: false, totals: false, pto: true, showName: false, showSection: false, showRoll: true,
        instructions: ['Answer the number of questions asked in each part.', 'Figures in brackets show the marks.', 'Write the question number clearly before each answer.'], sections: MARBLE_UNI } },
    { id: 'japanese-chemistry', name: 'Japanese chemistry test', group: 'Refined papers', note: 'Class 10, quiet white space and a red seal',
      spec: { look: 'japanese', accent: '#C23B2A', school: 'Pinewood High School', exam: 'Chemistry Test: Metals and Carbon', subject: 'Chemistry', klass: 'X', date: '6 November 2026', time: '1 hour', code: '', header: 'compact', secStyle: 'pill', numStyle: 'dot', optStyle: 'a', marksStyle: 'bracket',
        font: 'Inter', size: 10.5, spacing: 1.4, gap: 3, border: false, totals: true, pto: true, showSection: true, instructions: [], sections: JP_CHEM } },
    { id: 'paper-history', name: 'Textured history paper', group: 'Refined papers', note: 'Class 9, a source to read on warm paper',
      spec: { look: 'paper', accent: '#A4532A', school: 'Mapleleaf Public School', exam: 'Periodic Test 2', subject: 'History', klass: 'IX', date: '30 October 2026', time: '1 hour 30 minutes', code: 'HIS/09/PT2', header: 'classic', secStyle: 'band', numStyle: 'paren', optStyle: 'a', marksStyle: 'bracket',
        font: 'Source Serif 4', size: 10.5, spacing: 1.4, gap: 3, border: false, totals: true, pto: true, showSection: true,
        instructions: ['All questions are compulsory.', 'Keep to the word limits in Sections C and D.'], sections: PAPER_HISTORY } },
    { id: 'origami-biology', name: 'Origami biology test', group: 'Refined papers', note: 'Class 11, folded cards and crisp labels',
      spec: { look: 'origami', accent: '#E0533D', school: 'Northfield Junior College', exam: 'Unit Test 1', subject: 'Biology', klass: 'XI Science', date: '22 July 2026', time: '1 hour', code: 'BIO/11/UT1', header: 'card', secStyle: 'pill', numStyle: 'box', optStyle: 'a', marksStyle: 'pill',
        font: 'Inter', size: 10.5, spacing: 1.4, gap: 3, border: false, totals: true, pto: true, showSection: false, instructions: ['All questions are compulsory. Section C has a choice.'], sections: ORI_BIOLOGY } }
  ];

  /* ---------- small pictures for the menus and the layouts, drawn here as SVG (our own art, no files) ---------- */
  var PIC = { ink: '#2B2834', accent: '#3B5BDB', soft: '#E3E9FC', muted: '#C2BFCC', paper: '#FFFFFF' };
  function svgUrl(w, h, body) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w * 2 + '" height="' + h * 2 + '">' + body + '</svg>'); }
  function sR(x, y, w, h, f, more) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + f + '"' + (more || '') + '/>'; }
  function sC(x, y, r, f, more) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + f + '"' + (more || '') + '/>'; }
  function sL(x1, y1, x2, y2, c, w, more) { return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + c + '" stroke-width="' + w + '"' + (more || '') + '/>'; }
  function sT(x, y, t, c, size, more) { return '<text x="' + x + '" y="' + y + '" fill="' + c + '" font-family="Inter, Arial, sans-serif" font-weight="700" font-size="' + size + '"' + (more || '') + '>' + String(t).replace(/[<&>"]/g, '') + '</text>'; }
  function picColours(s) {
    var lk = s && s.look ? M.style(s.look) : null, A = M.hex(s && s.accent) || PIC.accent;
    var P = lk ? (s.decor === 'full' || !s.decor ? lk.palette.paper : '#FFFFFF') : '#FFFFFF', K = lk ? lk.palette.ink : '#1F1C26';
    return { A: A, P: P, K: K, soft: M.mix(A, P, 0.84), tint: M.mix(A, P, 0.92), mute: M.mix(K, P, 0.72), on: M.readable(A, '#16131C', '#FFFFFF'), lk: lk };
  }
  /* the decoration of a design style, as a hint in the corners */
  function picDecor(id, c, W, H) {
    var o = '';
    if (id === 'colour-pop') o += sC(W - 8, 8, 14, c.A, ' opacity=".9"') + sC(8, H - 6, 11, '#FFC83D') + sC(W - 22, H - 8, 5, '#2CC6A0') + sC(14, 34, 3, '#2CC6A0');
    else if (id === 'comic') { for (var i = 0; i < 6; i++) for (var j = 0; j < 4; j++) o += sC(W - 6 - i * 5, 5 + j * 5, 1.4, c.A, ' opacity=".55"'); o += sR(2, 2, W - 4, H - 4, 'none', ' stroke="#141414" stroke-width="2"'); }
    else if (id === 'notebook') { for (var x = 6; x < W; x += 8) o += sL(x, 0, x, H, '#CFDCF0', 0.5); for (var y = 6; y < H; y += 8) o += sL(0, y, W, y, '#CFDCF0', 0.5); o += sL(12, 0, 12, H, '#E58A84', 0.9); }
    else if (id === 'gradient') o += sC(W - 6, 4, 26, c.A, ' opacity=".22"') + sC(W - 30, 0, 14, M.mix(c.A, '#FF7AB6', 0.5), ' opacity=".25"') + sC(0, H, 24, M.mix(c.A, '#35C4E5', 0.5), ' opacity=".25"');
    else if (id === 'watercolour') o += '<ellipse cx="' + (W - 6) + '" cy="6" rx="24" ry="15" fill="' + c.A + '" opacity=".22"/><ellipse cx="6" cy="' + (H - 4) + '" rx="22" ry="12" fill="' + c.A + '" opacity=".18"/>';
    else if (id === 'japanese') o += sC(W - 18, 18, 11, 'none', ' stroke="#2A2723" stroke-width="2.4" opacity=".5"') + sR(W - 16, H - 16, 9, 9, c.A, ' rx="1.4"');
    else if (id === 'marble') o += '<path d="M0 30 C40 20 60 50 160 28 M10 120 C50 90 90 110 160 80" stroke="#B9B6B0" stroke-width=".8" fill="none" opacity=".7"/>' + sR(4, 4, W - 8, H - 8, 'none', ' stroke="' + c.A + '" stroke-width="1.2"');
    else if (id === 'paper') o += '<path d="M0 ' + (H - 6) + ' L20 ' + (H - 8) + ' L40 ' + (H - 5) + ' L60 ' + (H - 8) + ' L80 ' + (H - 6) + ' L100 ' + (H - 9) + ' L120 ' + (H - 6) + ' L140 ' + (H - 8) + ' L160 ' + (H - 6) + '" stroke="#C9B48F" stroke-width="1" fill="none"/>';
    else if (id === 'origami') o += '<polygon points="' + (W - 30) + ',0 ' + W + ',0 ' + W + ',30" fill="' + c.A + '"/><polygon points="' + (W - 30) + ',0 ' + W + ',30 ' + (W - 18) + ',22" fill="' + M.mix(c.A, '#000000', 0.2) + '"/><polygon points="0,' + (H - 22) + ' 0,' + H + ' 22,' + H + '" fill="' + M.mix(c.A, '#FFFFFF', 0.45) + '"/>';
    else if (id === 'editorial') o += sR(16, 6, W - 32, 2, c.K);
    return o;
  }
  /* the heading block of each heading style; returns [markup, the y under it] */
  function picHead(kind, c, y0) {
    var o = '', y = y0;
    if (kind === 'boxed') {
      o += sR(16, y, 128, 36, 'none', ' stroke="' + c.K + '" stroke-width="1"') + sR(44, y + 5, 72, 6, c.A, ' rx="1"') + sR(58, y + 14, 44, 4, c.K, ' rx="1"');
      o += sL(16, y + 22, 144, y + 22, c.K, 0.8) + sL(58, y + 22, 58, y + 36, c.K, 0.8) + sL(101, y + 22, 101, y + 36, c.K, 0.8);
      for (var i = 0; i < 3; i++) o += sR(21 + i * 43, y + 26, 18, 2.6, c.mute) + sR(21 + i * 43, y + 30.5, 26, 3, c.K);
      return [o, y + 40];
    }
    if (kind === 'compact') {
      o += sR(16, y + 1, 70, 8, c.A, ' rx="1.5"') + sR(16, y + 13, 50, 3.4, c.mute) + sR(110, y + 2, 34, 3.4, c.mute) + sR(118, y + 9, 26, 3.4, c.mute) + sL(16, y + 21, 144, y + 21, c.A, 1.6);
      return [o, y + 25];
    }
    if (kind === 'banner') {
      o += sR(16, y, 128, 26, c.A, ' rx="3"') + sR(26, y + 6, 72, 6, c.on, ' rx="1"') + sR(26, y + 15, 46, 3.4, c.on, ' rx="1" opacity=".75"') + sC(128, y + 13, 7, c.on, ' opacity=".25"');
      for (var k = 0; k < 4; k++) o += sR(16 + k * 33, y + 30, 29, 7, c.soft, ' rx="3.5"');
      return [o, y + 41];
    }
    if (kind === 'card') {
      o += sR(16, y, 128, 32, c.tint, ' rx="7"') + sC(30, y + 16, 8, c.A) + sR(44, y + 7, 58, 6, M.mix(c.A, c.K, 0.35), ' rx="1"') + sR(44, y + 17, 40, 3.4, c.K, ' rx="1"') + sR(44, y + 24, 50, 2.8, c.mute);
      o += sC(128, y + 16, 10, c.A) + sR(122, y + 13, 12, 5, c.on, ' rx="1"');
      return [o, y + 36];
    }
    o += sR(40, y + 1, 80, 7, c.A, ' rx="1"') + sR(56, y + 12, 48, 4.4, c.K, ' rx="1"') + sL(16, y + 21, 144, y + 21, c.A, 1.4) + sR(16, y + 24, 34, 3.2, c.mute) + sR(110, y + 24, 34, 3.2, c.mute) + sL(16, y + 31, 144, y + 31, c.A, 0.7);
    return [o, y + 35];
  }
  function picSection(kind, c, y, x0, x1, lk) {
    var o = '', w = x1 - x0, tot = sR(x1 - 14, y + 0.5, 14, 3.4, c.K, ' rx="1"');
    if (kind === 'band') return sR(x0, y - 2.5, w, 9, c.tint, ' rx="2"') + sR(x0, y - 2.5, 2.4, 9, c.A) + sR(x0 + 6, y, 30, 4, c.A, ' rx="1"') + sR(x1 - 16, y + 0.5, 12, 3.4, c.K, ' rx="1"');
    if (kind === 'pill') return sR(x0, y - 2, 36, 8, c.A, ' rx="4"') + sR(x0 + 6, y + 0.5, 24, 3, c.on, ' rx="1"') + tot;
    if (kind === 'line') return sR(x0, y, 30, 4, c.A, ' rx="1"') + sL(x0 + 34, y + 2, x1 - 18, y + 2, c.mute, 0.9) + tot;
    o += sR(x0 + w / 2 - 18, y, 36, 4.4, c.A, ' rx="1"') + tot;
    return o;
  }
  function picNum(kind, c, x, y) {
    if (kind === 'circle') return sC(x + 3, y + 1.8, 3.6, c.A) + sR(x + 1.8, y + 0.8, 2.4, 2, c.on);
    if (kind === 'box') return sR(x, y - 1.6, 6.6, 6.6, 'none', ' stroke="' + c.K + '" stroke-width="0.9" rx="1"') + sR(x + 2.2, y + 0.4, 2.2, 2.4, c.K);
    if (kind === 'q') return sR(x - 2, y, 8, 3.6, c.K, ' rx="1"');
    return sR(x, y, 5, 3.6, c.K, ' rx="1"');
  }
  function picOpts(kind, c, x, y, w) {
    var o = '', step = w / 4;
    for (var i = 0; i < 4; i++) {
      var ox = x + i * step;
      if (kind === 'bubble') o += sC(ox + 2.4, y + 1.8, 2.6, 'none', ' stroke="' + c.A + '" stroke-width="0.9"') + sR(ox + 7, y + 0.4, step - 11, 2.8, c.mute, ' rx="1"');
      else o += sR(ox, y + 0.2, 4, 3.2, c.K, ' rx="0.8"') + sR(ox + 6, y + 0.4, step - 10, 2.8, c.mute, ' rx="1"');
    }
    return o;
  }
  function picMarks(kind, c, x1, y) {
    if (kind === 'none') return '';
    if (kind === 'pill') return sR(x1 - 16, y - 0.8, 16, 5.2, c.soft, ' rx="2.6"') + sR(x1 - 12, y + 0.6, 8, 2.4, M.mix(c.A, c.K, 0.4), ' rx="1"');
    if (kind === 'words') return sR(x1 - 16, y, 16, 3.4, c.mute, ' rx="1"');
    return sR(x1 - 8, y, 8, 3.4, c.mute, ' rx="1"');
  }
  function picLines(kind, c, x0, x1, y, n) {
    var o = '';
    if (kind === 'box' || kind === 'grid') {
      o += sR(x0, y, x1 - x0, n * 7, kind === 'grid' ? '#FFFFFF' : 'none', ' rx="2" stroke="' + c.mute + '" stroke-width="0.9"');
      if (kind === 'grid') { for (var gx = x0 + 3.5; gx < x1; gx += 3.5) o += sL(gx, y, gx, y + n * 7, c.mute, 0.3); for (var gy = y + 3.5; gy < y + n * 7; gy += 3.5) o += sL(x0, gy, x1, gy, c.mute, 0.3); }
      return o;
    }
    for (var i = 1; i <= n; i++) o += sL(x0, y + i * 7, x1, y + i * 7, c.mute, 0.9, kind === 'dots' ? ' stroke-dasharray="0.9 1.8" stroke-linecap="round"' : '');
    return o;
  }
  /* a picture of a whole layout: the top of the first page as it would look */
  function layoutPic(s) {
    var c = picColours(s), W = 160, H = 120, o = sR(0, 0, W, H, c.P);
    if (c.lk && s.decor !== 'none') o += picDecor(c.lk.id, c, W, H);
    if (s.border) o += sR(9, 9, W - 18, H + 20, 'none', ' stroke="' + c.A + '" stroke-width="' + (s.frame === 'double' ? 2.4 : 1) + '"' + (s.frame === 'round' ? ' rx="7"' : '') + (s.frame === 'dashed' ? ' stroke-dasharray="3 2"' : ''));
    var hd = picHead(s.header, c, 14);
    o += hd[0];
    var y = hd[1] + 5, two = s.columns === 'two', cols = two ? [[16, 77], [83, 144]] : [[16, 144]];
    if (two) o += sL(80, y - 2, 80, H, c.mute, 0.6);
    cols.forEach(function (cx, ci) {
      var yy = y;
      if (ci === 0) { o += picSection(s.secStyle, c, yy, cx[0], cx[1], c.lk); yy += 11; }
      for (var q = 0; q < (two ? 5 : 3) && yy < H - 4; q++) {
        o += picNum(s.numStyle, c, cx[0] + 1, yy) + sR(cx[0] + 10, yy, (cx[1] - cx[0]) - (two ? 22 : 40), 3.6, c.mute, ' rx="1"') + picMarks(s.marksStyle, c, cx[1], yy);
        yy += 7;
        if (q < 2 || two) { o += picOpts(s.optStyle, c, cx[0] + 10, yy, cx[1] - cx[0] - 10); yy += 8; }
        else if (s.answerLines) { o += picLines(s.lineStyle, c, cx[0] + 10, cx[1], yy - 3, 2); yy += 17; }
      }
    });
    return svgUrl(W, H, o);
  }
  /* pictures for one choice of one setting */
  function partPic(key, v) {
    var c = { A: PIC.accent, P: PIC.paper, K: PIC.ink, soft: PIC.soft, tint: '#EEF2FE', mute: PIC.muted, on: '#FFFFFF' }, W = 120, H = 90, o = sR(0, 0, W, H, '#FFFFFF');
    if (key === 'header') return layoutPic({ header: v, secStyle: 'centre', numStyle: 'dot', optStyle: 'a', marksStyle: 'bracket', columns: 'one', accent: PIC.accent, look: '', border: false });
    if (key === 'secStyle') { o += picSection(v, c, 22, 12, 108) + sR(12, 40, 70, 3.4, c.mute, ' rx="1"') + sR(12, 50, 84, 3.4, c.mute, ' rx="1"') + sR(12, 60, 60, 3.4, c.mute, ' rx="1"'); return svgUrl(W, H, o); }
    if (key === 'numStyle') {
      for (var i = 0; i < 3; i++) {
        var y = 18 + i * 24, n = String(i + 1), label = v === 'q' ? 'Q' + n + '.' : v === 'paren' ? '(' + n + ')' : v === 'dot' ? n + '.' : n;
        if (v === 'circle') o += sC(22, y, 8, c.A) + sT(22, y + 4.2, n, '#FFFFFF', 11, ' text-anchor="middle"');
        else if (v === 'box') o += sR(14, y - 8, 16, 16, 'none', ' stroke="' + c.K + '" stroke-width="1.4" rx="2"') + sT(22, y + 4.2, n, c.K, 11, ' text-anchor="middle"');
        else o += sT(v === 'q' ? 30 : 26, y + 4.2, label, c.K, 12, ' text-anchor="end"');
        o += sR(38, y - 2, 66, 4, c.mute, ' rx="1"');
      }
      return svgUrl(W, H, o);
    }
    if (key === 'optStyle') {
      var lets = v === 'ka' ? ['क', 'ख', 'ग', 'घ'] : v === 'a' || v === 'bubble' ? ['a', 'b', 'c', 'd'] : ['A', 'B', 'C', 'D'];
      o += sR(12, 12, 96, 4, c.K, ' rx="1"');
      lets.forEach(function (L, i) {
        var x = 12 + (i % 2) * 52, y = 36 + Math.floor(i / 2) * 26, t = v === 'Adot' ? L + '.' : v === 'bubble' ? L : '(' + L + ')';
        if (v === 'bubble') o += sC(x + 7, y - 4, 7.5, 'none', ' stroke="' + c.A + '" stroke-width="1.4"') + sT(x + 7, y, t, c.A, 10, ' text-anchor="middle"');
        else o += sT(x, y, t, c.K, 11);
        o += sR(x + 20, y - 6, 26, 3.6, c.mute, ' rx="1"');
      });
      return svgUrl(W, H, o);
    }
    if (key === 'marksStyle') {
      var lab = { bracket: '[2]', words: '(2 marks)', pill: '2 marks', none: '' }[v];
      for (var j = 0; j < 3; j++) {
        var yy = 20 + j * 24;
        o += sR(12, yy - 4, v === 'words' || v === 'pill' ? 54 : 70, 4, c.mute, ' rx="1"');
        if (v === 'pill') o += sR(70, yy - 9, 40, 13, c.soft, ' rx="6.5"') + sT(90, yy, lab, '#2D3E91', 9, ' text-anchor="middle"');
        else if (lab) o += sT(108, yy, lab, c.K, v === 'words' ? 9.5 : 11, ' text-anchor="end"');
      }
      return svgUrl(W, H, o);
    }
    if (key === 'frame') {
      o += sR(12, 10, 96, 70, 'none', ' stroke="' + c.A + '" stroke-width="' + (v === 'double' ? 4 : 1.6) + '"' + (v === 'round' ? ' rx="10"' : '') + (v === 'dashed' ? ' stroke-dasharray="5 3"' : ''));
      if (v === 'double') o += sR(14, 12, 92, 66, 'none', ' stroke="#FFFFFF" stroke-width="1.2"');
      o += sR(30, 22, 60, 5, c.A, ' rx="1"') + sR(22, 36, 76, 3.4, c.mute, ' rx="1"') + sR(22, 46, 64, 3.4, c.mute, ' rx="1"') + sR(22, 56, 70, 3.4, c.mute, ' rx="1"');
      return svgUrl(W, H, o);
    }
    if (key === 'lineStyle') { o += sR(12, 12, 90, 4, c.K, ' rx="1"') + picLines(v, c, 12, 108, 20, 3) + sR(12, 52 + 14, 70, 3.4, c.mute, ' rx="1"'); return svgUrl(W, H, o); }
    return svgUrl(W, H, o);
  }

  /* ---------- ready-made layouts: a template's look, put on the questions already on the paper ---------- */
  var LAYOUT_KEYS = ['look', 'decor', 'header', 'secStyle', 'numStyle', 'optStyle', 'marksStyle', 'columns', 'numbering', 'totals', 'border', 'frame', 'answerLines', 'lineStyle', 'ruleGap', 'font', 'size', 'spacing', 'gap', 'accent', 'footer', 'pto'];
  var DEF = null, LAYOUT_PICS = {};
  /* what a person writes on a paper, as opposed to how it looks */
  var CONTENT_KEYS = ['sections', 'instructions', 'school', 'tagline', 'exam', 'subject', 'klass', 'date', 'time', 'maxMarks', 'code', 'setLabel', 'logo', 'showName', 'showRoll', 'showSection', 'showScore', 'answerKey', 'lang', 'sets', 'shuffleQuestions', 'shuffleOptions', 'seed'];
  function isDeva(f) { return /Devanagari/.test(String(f || '')); }
  function layoutPatch(s, tid) {
    var t = M.templateSpec(DEF, tid), p = {};
    LAYOUT_KEYS.forEach(function (k) { p[k] = M.clone(t[k]); });
    if (isDeva(t.font) !== isDeva(s.font)) delete p.font;
    return p;
  }
  function layoutIs(s, tid) {
    var p = layoutPatch(s, tid);
    return Object.keys(p).every(function (k) { return JSON.stringify(p[k]) === JSON.stringify(s[k]); });
  }
  function mountLayouts(host, api) {
    var groups = [], by = {}, tiles = [];
    DEF.templates.forEach(function (t) {
      if (t.id === 'hindi-paper' || t.id === 'pop-hindi' || t.id === 'two-sets-key') return;
      var g = t.group === 'Colourful papers' || t.group === 'Refined papers' ? t.group : 'Classic papers';
      if (!by[g]) { by[g] = []; groups.push(g); }
      by[g].push(t);
    });
    groups.forEach(function (g) {
      var head = M.el('p', 'qp-lay-h', g);
      head.style.cssText = 'margin:12px 0 6px;font-size:13px;font-weight:600;opacity:.8';
      host.appendChild(head);
      var box = M.el('div', 'ms-tiles is-pics');
      box.setAttribute('role', 'radiogroup');
      box.setAttribute('aria-label', g);
      by[g].forEach(function (t) {
        if (!LAYOUT_PICS[t.id]) LAYOUT_PICS[t.id] = layoutPic(M.templateSpec(DEF, t.id));
        var b = M.el('button', 'ms-tile'), pic = M.el('span', 'ms-v ms-v-pic'), im = M.el('img'), lab = M.el('span', 'ms-tile-l', t.name);
        b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', 'false'); b.title = t.note || t.name;
        im.alt = ''; im.src = LAYOUT_PICS[t.id]; im.decoding = 'async';
        pic.appendChild(im); b.appendChild(pic); b.appendChild(lab);
        b.addEventListener('click', function () { api.set(layoutPatch(api.spec(), t.id), true); mark(api.spec()); });
        box.appendChild(b);
        tiles.push({ b: b, id: t.id });
      });
      host.appendChild(box);
    });
    function mark(s) { tiles.forEach(function (t) { var on = layoutIs(s, t.id); t.b.setAttribute('aria-checked', String(on)); }); }
    mark(api.spec());
    return { update: function (s) { mark(s); }, destroy: function () {} };
  }

  /* ---------- controls ---------- */
  function hasMatch(s) { return s.sections.some(function (x) { return x.questions.some(function (q) { return q.type === 'match'; }); }); }
  function pv(key, list) { return list.map(function (o) { return [o[0], o[1], { preview: partPic(key, o[0]), note: o[2] }]; }); }
  var OPT_HEADER = pv('header', [['classic', 'Centred', 'The school name in the middle'], ['boxed', 'Boxed', 'Details in a grid of boxes'], ['compact', 'Short', 'One line, for class tests'], ['banner', 'Banner', 'A coloured band across the top'], ['card', 'Card', 'A soft card with a marks badge']]);
  var OPT_SEC = pv('secStyle', [['centre', 'Centred', 'The classic heading'], ['band', 'Band', 'A tinted strip across'], ['pill', 'Label', 'A label on the left'], ['line', 'Title and line', 'A rule after the title']]);
  var OPT_NUM = pv('numStyle', [['dot', '1.'], ['q', 'Q1.'], ['paren', '(1)'], ['circle', 'In a circle'], ['box', 'In a box']]);
  var OPT_OPT = pv('optStyle', [['a', '(a)'], ['A', '(A)'], ['Adot', 'A.'], ['ka', '(क)'], ['bubble', 'Circles to colour']]);
  var OPT_MARKS = pv('marksStyle', [['bracket', '[2]'], ['words', '(2 marks)'], ['pill', 'A soft label'], ['none', 'Hidden']]);
  var OPT_FRAME = pv('frame', [['line', 'Line'], ['double', 'Double'], ['round', 'Rounded'], ['dashed', 'Dashed']]);
  var OPT_LINES = pv('lineStyle', [['lines', 'Lines'], ['dots', 'Dotted lines'], ['box', 'A box'], ['grid', 'Squares']]);
  function controls() {
    return [
      { id: 'school', type: 'text', label: 'School or institute', group: 'Content', max: 200, placeholder: 'Greenfield Public School' },
      { id: 'tagline', type: 'text', label: 'Line under the name', group: 'Content', max: 200, placeholder: 'Affiliated to CBSE, New Delhi', help: 'An address, a board or a motto. Leave it empty to leave it off.' },
      { id: 'exam', type: 'text', label: 'Exam name', group: 'Content', max: 200, placeholder: 'Unit Test 2' },
      { id: 'subject', type: 'text', label: 'Subject', group: 'Content', max: 120 },
      { id: 'klass', type: 'text', label: 'Class', group: 'Content', max: 80, placeholder: 'VIII' },
      { id: 'date', type: 'text', label: 'Date', group: 'Content', max: 80, placeholder: '14 August 2026' },
      { id: 'time', type: 'text', label: 'Time allowed', group: 'Content', max: 80, placeholder: '2 hours' },
      { id: 'maxMarks', type: 'text', label: 'Maximum marks', group: 'Content', max: 40, placeholder: 'Added up from the questions', help: 'Leave empty to add up the marks of all the questions.' },
      { id: 'code', type: 'text', label: 'Paper code', group: 'Content', max: 60 },
      { id: 'setLabel', type: 'text', label: 'Set label', group: 'Content', max: 40, placeholder: 'Set A', when: function (s) { return s.sets < 2; } },
      { id: 'logo', type: 'image', label: 'Logo', group: 'Content', samples: [], tabs: ['upload', 'illus', 'icons', 'stickers', 'stock'] },
      { id: 'showName', type: 'toggle', label: 'Line for the name', group: 'Content' },
      { id: 'showRoll', type: 'toggle', label: 'Line for the roll number', group: 'Content' },
      { id: 'showSection', type: 'toggle', label: 'Line for the section', group: 'Content' },
      { id: 'showScore', type: 'toggle', label: 'Line for marks obtained', group: 'Content' },
      { id: 'instructions', type: 'lines', label: 'General instructions', group: 'Content', max: 20, rows: 4, help: 'One per line. They are numbered on the paper.' },
      { id: 'sections', type: 'rows', label: 'Sections and questions', group: 'Content', max: 12, addLabel: 'Add a section',
        blank: { title: '', note: '', questions: [M.clone(BLANK_Q)] },
        itemLabel: function (it, i) { var n = (it.questions || []).length; return (it.title || 'Section ' + (i + 1)) + ', ' + n + (n === 1 ? ' question' : ' questions'); },
        fields: [
          { id: 'title', type: 'text', label: 'Section heading', max: 160, placeholder: 'SECTION A' },
          { id: 'note', type: 'text', label: 'Note under the heading', rows: 2, max: 400, placeholder: 'Answer all the questions.' },
          { id: 'questions', type: 'rows', label: 'Questions', max: 100, addLabel: 'Add a question', blank: M.clone(BLANK_Q),
            itemLabel: function (q, i) { var t = String(q.text || '').replace(/\s+/g, ' ').slice(0, 42); return (q.type === 'or' ? 'OR: ' : (i + 1) + '. ') + (t || TYPE_NAME[q.type] || 'New question'); },
            fields: [
              { id: 'type', type: 'select', label: 'Kind of question', options: TYPES },
              { id: 'text', type: 'text', label: 'Question', rows: 4, max: 4000, help: 'Start a line with (a), (b) for parts. Type ___ for a blank. End a line with [2] to give that part its own marks.' },
              { id: 'options', type: 'lines', label: 'Options', rows: 4, max: 10, placeholder: 'One per line', when: function (q) { return q.type === 'mcq' || q.type === 'match'; }, help: 'One per line. For match the following, write each pair as: left | right' },
              { id: 'marks', type: 'number', label: 'Marks', min: 0, max: 100, step: 1, when: function (q) { return isQ(q.type); } },
              { id: 'lines', type: 'number', label: 'Answer lines', min: 0, max: 30, step: 1, when: function (q) { return q.type === 'short' || q.type === 'long'; } },
              { id: 'answer', type: 'text', label: 'Answer for the key', rows: 2, max: 800, when: function (q) { return q.type !== 'passage' && q.type !== 'note' && q.type !== 'match'; }, help: 'For multiple choice, type the letter of the right option as you typed them, such as B.' }
            ] }
        ] },
      { id: 'paste', type: 'custom', label: 'Paste questions as text', group: 'Content', help: 'Start each question with a number, such as 1. or Q1. Options start with (a), (b). Marks go in square brackets, such as [2]. An answer goes on a line that starts with Answer:', mount: mountPaste },

      { id: 'layouts', type: 'custom', label: 'Ready-made layouts', group: 'Layout', help: 'Changes how the paper looks. Your questions and headings stay as they are.', mount: mountLayouts },
      { id: 'header', type: 'select', label: 'Heading style', group: 'Layout', options: OPT_HEADER },
      { id: 'secStyle', type: 'select', label: 'Section headings', group: 'Layout', options: OPT_SEC },
      { id: 'numStyle', type: 'select', label: 'Number style', group: 'Layout', options: OPT_NUM },
      { id: 'optStyle', type: 'select', label: 'Option letters', group: 'Layout', options: OPT_OPT },
      { id: 'marksStyle', type: 'select', label: 'Marks shown as', group: 'Layout', options: OPT_MARKS },
      { id: 'columns', type: 'select', label: 'Columns', group: 'Layout', options: [['one', 'One column', { icon: 'cols1' }], ['two', 'Two columns', { icon: 'cols2' }]], help: 'Two columns suit papers with many multiple choice questions.' },
      { id: 'numbering', type: 'select', label: 'Question numbers', group: 'Layout', options: [['continuous', 'Run on'], ['section', 'Restart in each section']] },
      { id: 'totals', type: 'toggle', label: 'Section totals', group: 'Layout' },
      { id: 'answerLines', type: 'toggle', label: 'Space to write answers', group: 'Layout', help: 'On: pupils write on the paper. Off: a question sheet only.' },
      { id: 'lineStyle', type: 'select', label: 'Answer space', group: 'Layout', options: OPT_LINES, when: function (s) { return s.answerLines; } },
      { id: 'ruleGap', type: 'range', label: 'Space between answer lines', group: 'Layout', min: 6, max: 12, step: 0.5, unit: 'mm', when: function (s) { return s.answerLines; } },
      { id: 'sets', type: 'number', label: 'Sets', group: 'Layout', min: 1, max: 4, step: 1, help: 'Set A keeps your order. Sets B to D are shuffled.' },
      { id: 'shuffleQuestions', type: 'toggle', label: 'Shuffle the questions in each section', group: 'Layout', when: function (s) { return s.sets > 1; } },
      { id: 'shuffleOptions', type: 'toggle', label: 'Shuffle the options', group: 'Layout', when: function (s) { return s.sets > 1; } },
      { id: 'seed', type: 'seed', label: 'Shuffle again', group: 'Layout', when: function (s) { return s.sets > 1 || hasMatch(s); } },
      { id: 'answerKey', type: 'toggle', label: 'Answer key', group: 'Layout', help: 'Adds the answers on their own pages at the end.' },
      { id: 'footer', type: 'toggle', label: 'Page numbers', group: 'Layout' },
      { id: 'pto', type: 'toggle', label: 'P.T.O. at the foot', group: 'Layout' },

      { id: 'decor', type: 'select', label: 'Decoration', group: 'Look', options: [['full', 'Full'], ['quiet', 'Light'], ['none', 'None']], help: 'Light saves ink: white paper and a few soft shapes.', when: function (s) { return !!s.look; } },
      { id: 'font', type: 'font', label: 'Font', group: 'Look', options: FONTS, when: function (s) { return !s.look || isDeva(s.font) || s.lang === 'hi'; }, help: 'With a design style on, its own fonts are used for English letters.' },
      { id: 'size', type: 'range', label: 'Text size', group: 'Look', min: 9, max: 16, step: 0.5, unit: 'pt' },
      { id: 'spacing', type: 'range', label: 'Line spacing', group: 'Look', min: 1.15, max: 1.9, step: 0.05 },
      { id: 'gap', type: 'range', label: 'Space between questions', group: 'Look', min: 1, max: 8, step: 0.5, unit: 'mm' },
      { id: 'border', type: 'toggle', label: 'Border', group: 'Look' },
      { id: 'frame', type: 'select', label: 'Border style', group: 'Look', options: OPT_FRAME, when: function (s) { return s.border; } },
      { id: 'accent', type: 'color', label: 'Heading colour', group: 'Look', options: ['#16131C', '#1E3A5F', '#6B1D1D', '#0F5C55', '#1F5FA8', '#4A2D7A', '#E5386D', '#F08A24', '#2E86A6', '#6D3BE0'] },
      { id: 'lang', type: 'select', label: 'Printed labels', group: 'Look', options: [['en', 'English'], ['hi', 'हिन्दी']], help: 'The fixed words on the paper, such as Time allowed and Page 1 of 2.' },

      { id: 'paper', type: 'select', label: 'Paper', group: 'Paper', options: [['a4', 'A4'], ['letter', 'US Letter'], ['a5', 'A5'], ['legal', 'US Legal']] },
      { id: 'orientation', type: 'select', label: 'Direction', group: 'Paper', options: [['portrait', 'Upright', { icon: 'portrait' }], ['landscape', 'Sideways', { icon: 'landscape' }]] }
    ];
  }

  /* ---------- drawing ---------- */
  var SERIF_FACE = { 'Playfair Display': 1, 'Newsreader': 1, 'Cinzel': 1, 'EB Garamond': 1, 'Cormorant Garamond': 1, 'DM Serif Display': 1, 'Fraunces': 1, 'Literata': 1 };
  function render(s, env) {
    var el = env.el, W = WORDS[s.lang] || WORDS.en, pp = env.paper, lk = env.look;
    var edit = env.edit || function (n) { return n; };
    var small = pp.w < 160, two = s.columns === 'two';
    var margin = small ? 10 : 14, hasFoot = s.footer || s.pto;
    var pad = s.border ? [8, 8, 8, 8] : [margin, margin, hasFoot ? 8 : margin, margin];
    var fx = s.border ? (small ? 4 : 6) : 0, fy = s.border ? (small ? 4 : 5) : 0;
    var em = s.size * 25.4 / 72, CG = 1.8;
    var fam = String(s.font || '').replace(/["'\\;{}<>]/g, '').trim();
    var family = (fam ? '"' + fam + '", ' : '') + (SANS[fam] ? 'var(--mp-font)' : 'var(--mp-serif)');
    var headFamily = family;
    if (lk) {
      /* a design style sets the faces; a Devanagari font stays behind them for Hindi */
      var deva = isDeva(fam) ? '"' + fam + '", ' : '';
      var face = function (f) { return '"' + f[0] + '", ' + deva + (SERIF_FACE[f[0]] ? 'var(--mp-serif)' : 'var(--mp-font)'); };
      family = face(lk.fonts.body); headFamily = face(lk.fonts.head);
    }
    /* colours worked out from the heading colour, for bands, badges and pills */
    var accent = M.hex(s.accent) || '#16131C', paperC = lk ? (s.decor === 'full' ? lk.palette.paper : '#FFFFFF') : '#FFFFFF';
    var deep = accent;
    for (var di = 0; di < 12 && M.contrast(deep, paperC) < 4.5; di++) deep = M.darken(deep, 0.12);
    var COL = { soft: M.mix(accent, paperC, 0.84), tint: M.mix(accent, paperC, 0.92), on: M.readable(accent, '#16131C', '#FFFFFF'), deep: deep };
    var lang = WORDS[s.lang] ? s.lang : 'en';
    var cls = 'qp-' + lang + ' qp-h-' + s.header + ' qp-s-' + s.secStyle + ' qp-n-' + s.numStyle + ' qp-o-' + s.optStyle + ' qp-m-' + s.marksStyle + ' qp-l-' + s.lineStyle + (s.border ? ' qp-f-' + s.frame : '') + (two ? ' qp-two' : '');
    var vars = { nw: 7, mw: 8, tw: 0 };
    var made = [];
    var bubble = s.optStyle === 'bubble', badge = s.numStyle === 'circle' || s.numStyle === 'box';

    function tx(tag, c, text) { var n = el(tag, c, text); n.setAttribute('dir', 'auto'); return n; }
    function qp(si, qi) { return 'sections.' + si + '.questions.' + qi; }
    /* text with runs of underscores drawn as even blanks */
    function rich(node, text) {
      text = String(text == null ? '' : text);
      var re = /_{3,}/g, last = 0, m;
      while ((m = re.exec(text))) {
        if (m.index > last) node.appendChild(doc.createTextNode(text.slice(last, m.index)));
        var b = el('span', 'qp-blank');
        b.style.width = M.clamp(m[0].length * 3, 14, 60) + 'mm';
        node.appendChild(b);
        last = re.lastIndex;
      }
      if (last < text.length) node.appendChild(doc.createTextNode(text.slice(last)));
      return node;
    }
    function fmtMarks(n) {
      if (!(n > 0) || s.marksStyle === 'none') return '';
      if (s.marksStyle === 'pill') return fmtN(n) + ' ' + (n === 1 ? W.mark1 : W.markN);
      return s.marksStyle === 'words' ? '(' + fmtN(n) + ' ' + (n === 1 ? W.mark1 : W.markN) + ')' : '[' + fmtN(n) + ']';
    }
    function numLabel(n) { return badge ? String(n) : s.numStyle === 'q' ? W.q + n + '.' : s.numStyle === 'paren' ? '(' + n + ')' : n + '.'; }
    function optLetter(k) {
      if (s.optStyle === 'ka' || (bubble && s.lang === 'hi')) return KA[k] || String(k + 1);
      var c = k < 26 ? String.fromCharCode(97 + k) : String(k + 1);
      return s.optStyle === 'a' || bubble ? c : c.toUpperCase();
    }
    function optLabel(k) { return bubble ? optLetter(k) : s.optStyle === 'Adot' ? optLetter(k) + '.' : '(' + optLetter(k) + ')'; }
    function keyLabel(k) { return bubble ? '(' + optLetter(k) + ')' : optLabel(k); }
    function totalLabel(m) {
      if (!s.totals || !(m.total > 0)) return '';
      if (s.marksStyle === 'words' || s.marksStyle === 'pill') return (s.marksStyle === 'words' ? '(' : '') + fmtN(m.total) + ' ' + (m.total === 1 ? W.mark1 : W.markN) + (s.marksStyle === 'words' ? ')' : '');
      return m.each ? m.count + ' × ' + fmtN(m.each) + ' = ' + fmtN(m.total) : fmtN(m.total) + ' ' + (m.total === 1 ? W.mark1 : W.markN);
    }
    /* the number and the marks cells: in a circle, a box or a pill the text sits in its own span */
    function numCell(text, tag) { var d = el(tag || 'div', 'qp-num'); if (text) { if (badge) d.appendChild(el('span', 'qp-nb', text)); else d.textContent = text; } return d; }
    function mkCell(text, tag) { var d = el(tag || 'div', 'qp-mk'); if (text) { if (s.marksStyle === 'pill') d.appendChild(el('span', 'qp-mb', text)); else d.textContent = text; } return d; }

    /* one sheet: the page, an optional border frame and the foot line */
    function sheet() {
      var pg = env.page({ pad: pad, cls: cls });
      pg.style.fontFamily = family;
      pg.style.fontSize = s.size + 'pt';
      pg.style.lineHeight = String(s.spacing);
      pg.style.setProperty('--qp-head', headFamily);
      pg.style.setProperty('--qp-nw', vars.nw + 'mm');
      pg.style.setProperty('--qp-mw', vars.mw + 'mm');
      pg.style.setProperty('--qp-tw', vars.tw + 'mm');
      pg.style.setProperty('--qp-gap', s.gap + 'mm');
      pg.style.setProperty('--qp-rule', s.ruleGap + 'mm');
      pg.style.setProperty('--qp-soft', COL.soft);
      pg.style.setProperty('--qp-tint', COL.tint);
      pg.style.setProperty('--qp-on', COL.on);
      pg.style.setProperty('--qp-deep', COL.deep);
      var fr = el('div', 'qp-frame' + (s.border ? ' qp-bordered' : ''));
      if (s.border) fr.style.padding = fy + 'mm ' + fx + 'mm';
      pg.appendChild(fr);
      var sh = { page: pg, frame: fr, foot: null };
      if (hasFoot) {
        sh.foot = el('div', 'qp-foot');
        sh.fl = el('span', 'qp-foot-l'); sh.fc = el('span', 'qp-foot-c'); sh.fr = el('span', 'qp-foot-r');
        sh.foot.appendChild(sh.fl); sh.foot.appendChild(sh.fc); sh.foot.appendChild(sh.fr);
        pg.appendChild(sh.foot);
      }
      made.push(pg);
      return sh;
    }

    var model = build(s);
    var grand = 0, qCount = 0;
    model.forEach(function (m) { grand += m.total; qCount += m.count; });

    /* ---------- measure the number, marks and total columns and the options, once ---------- */
    var optCols = {};
    (function measure() {
      var ps0 = sheet(), probe = el('div', 'qp-probe');
      env.mount(ps0.page);
      ps0.frame.appendChild(probe);
      function pm(c, text) { var n = el('span', 'qp-pm' + (c ? ' ' + c : ''), text); probe.appendChild(n); return n; }
      function pmCell(node) { node.classList.add('qp-pm'); probe.appendChild(node); return node; }
      var maxNum = 1;
      if (s.numbering === 'section') model.forEach(function (m) { maxNum = Math.max(maxNum, m.count); }); else maxNum = Math.max(1, qCount);
      var nNode = pmCell(numCell(numLabel(String(maxNum).replace(/\d/g, '8')), 'span'));
      var mkSeen = {}, mkNodes = [], twNodes = [], optNodes = [];
      model.forEach(function (m) {
        var tl = totalLabel(m);
        if (tl) twNodes.push(pm('qp-sec-total', tl));
        m.units.forEach(function (u) {
          var list = [u.q].concat(u.alts), vals = [u.q.marks];
          list.forEach(function (q) { parts(q.text).forEach(function (p) { vals.push(p.marks); }); });
          vals.forEach(function (v) { var t = fmtMarks(v); if (t && !mkSeen[t]) { mkSeen[t] = 1; mkNodes.push(pmCell(mkCell(t, 'span'))); } });
          if (u.type === 'mcq') {
            var nodes = [];
            (u.q.options || []).forEach(function (o) { if (String(o).trim()) nodes.push(rich(pm('qp-opt-t', ''), o)); });
            optNodes.push({ key: u.si + '.' + u.qi, nodes: nodes });
          }
        });
      });
      function w(n) { return n.getBoundingClientRect().width / PX; }
      vars.nw = Math.round((w(nNode) + 0.4) * 10) / 10;
      var mw = 0, tw = 0;
      mkNodes.forEach(function (n) { mw = Math.max(mw, w(n)); });
      twNodes.forEach(function (n) { tw = Math.max(tw, w(n)); });
      vars.mw = mw ? Math.round((mw + 0.6) * 10) / 10 : 0;
      vars.tw = tw ? Math.round((tw + 0.8) * 10) / 10 : 0;
      /* the room inside the frame, as the page really is (a design style may have widened the margins) */
      var inner = ps0.frame.clientWidth / PX - 2 * fx;
      var bodyW = two ? (inner - 0.2) / 2 - 4 : inner;
      var mainW = bodyW - vars.nw - vars.mw - 2 * CG, olw = bubble ? 2.1 : 1.75;
      optNodes.forEach(function (o) {
        var n = o.nodes.length, widest = 0;
        o.nodes.forEach(function (x) { widest = Math.max(widest, w(x)); });
        var tries = n <= 1 ? [1] : n === 2 ? [2, 1] : n === 3 ? [3, 1] : n === 4 ? [4, 2, 1] : n === 6 ? [3, 2, 1] : [4, 2, 1], use = 1;
        for (var i = 0; i < tries.length; i++) {
          var c = tries[i], room = (mainW - (c - 1) * 5) / c - olw * em - 0.8;
          if (widest <= room) { use = c; break; }
        }
        optCols[o.key] = use;
      });
      if (ps0.page.parentNode) ps0.page.parentNode.removeChild(ps0.page);
      made.pop();
    })();

    /* ---------- the order of one set: set A as typed, the others shuffled ---------- */
    function arrange(setIdx) {
      var n = 0;
      return model.map(function (m) {
        var units = m.units;
        if (setIdx > 0 && s.shuffleQuestions) {
          var out = [], run = [], k = 0;
          var flush = function () { if (run.length) out = out.concat(M.shuffle(run, env.rng('q' + setIdx + '.' + m.si + '.' + (k++)))); run = []; };
          units.forEach(function (u) { if (u.isQ) run.push(u); else { flush(); out.push(u); } });
          flush();
          units = out;
        }
        if (s.numbering === 'section') n = 0;
        var items = units.map(function (u) {
          var it = { u: u, num: 0 };
          if (u.isQ) it.num = ++n;
          if (u.type === 'mcq') {
            var idx = [];
            (u.q.options || []).forEach(function (o, i) { if (String(o).trim()) idx.push(i); });
            if (setIdx > 0 && s.shuffleOptions && idx.length > 1) {
              var tail = [];
              while (idx.length > 1 && PIN_RE.test(String(u.q.options[idx[idx.length - 1]]).trim())) tail.unshift(idx.pop());
              idx = M.shuffle(idx, env.rng('o' + setIdx + '.' + u.si + '.' + u.qi)).concat(tail);
            }
            it.order = idx;
          }
          if (u.type === 'match') {
            var pr = pairs(u.q), ord = M.shuffle(pr.right, env.rng('m' + setIdx + '.' + u.si + '.' + u.qi));
            if (ord.length > 1 && ord.every(function (r, i) { return r === pr.right[i]; })) ord.push(ord.shift());
            it.left = pr.left; it.right = ord;
          }
          return it;
        });
        return { m: m, items: items };
      });
    }

    /* ---------- the heading ---------- */
    function kv(label, value, path) {
      var d = el('div', 'qp-kv');
      if (label) d.appendChild(el('span', 'qp-k', label + ': '));
      var v = tx('span', 'qp-v', value);
      if (path) edit(v, path, { max: 200 });
      d.appendChild(v);
      return d;
    }
    function student(blocks, into) {
      var f = [];
      if (s.showName) f.push([W.name, 3.2]);
      if (s.showRoll) f.push([W.roll, 1.3]);
      if (s.showSection) f.push([W.section, 1]);
      if (s.showScore) f.push([W.score, 1]);
      if (!f.length) return false;
      var row = el('div', 'qp-student');
      f.forEach(function (x) {
        var c = el('div', 'qp-field');
        c.style.flex = x[1] + ' 1 ' + (x[1] > 2 ? 44 : 24) + 'mm';
        c.appendChild(el('span', 'qp-field-k', x[0] + ':'));
        c.appendChild(el('span', 'qp-field-line'));
        row.appendChild(c);
      });
      if (into) into.appendChild(row); else blocks.push(row);
      return true;
    }
    function logoImg(url) { var im = el('img', 'qp-logo'); im.alt = ''; im.src = url; return im; }
    function schoolLines(into, withExam) {
      if (s.school) into.appendChild(edit(tx('div', 'qp-school', s.school), 'school', { max: 200 }));
      if (s.tagline) into.appendChild(edit(tx('div', 'qp-tagline', s.tagline), 'tagline', { max: 200 }));
      if (withExam && s.exam) into.appendChild(edit(tx('div', 'qp-exam', s.exam), 'exam', { max: 200 }));
    }
    function titleBlock(setText, logo) {
      var t = el('div', 'qp-title'), side = logo || setText ? (small ? 15 : 22) : 0;
      t.style.setProperty('--qp-side', side + 'mm');
      var a = el('div', 'qp-title-side'), mid = el('div', 'qp-title-mid'), b = el('div', 'qp-title-side');
      if (logo) a.appendChild(logoImg(logo));
      schoolLines(mid, true);
      if (setText) b.appendChild(setNode(setText));
      t.appendChild(a); t.appendChild(mid); t.appendChild(b);
      return { node: t, mid: mid };
    }
    function setNode(setText) { var n = tx('div', 'qp-set', setText); if (s.sets < 2 && setText === s.setLabel) edit(n, 'setLabel', { max: 40 }); return n; }
    function classText() { return /^(\d{1,2}|[ivx]{1,5})(\s*[-\s]?\s*[a-z])?$/i.test(String(s.klass).trim()); }
    function headBlocks(setIdx) {
      var blocks = [];
      var setText = s.sets > 1 ? W.set + ' ' + 'ABCD'.charAt(setIdx) : s.setLabel;
      var marksText = s.maxMarks || (grand > 0 ? fmtN(grand) : '');
      var marksPath = s.maxMarks ? 'maxMarks' : '';
      var logo = s.logo ? env.image(s.logo) : null;
      var plainClass = classText();
      var endsWithRule = false;
      if (s.header === 'boxed') {
        var box = el('div', 'qp-box'), tb = titleBlock(setText, logo);
        if (s.school || s.tagline || s.exam || logo || setText) box.appendChild(tb.node);
        var cells = [];
        if (s.klass) cells.push([W.klass, s.klass, 'klass']);
        if (s.subject) cells.push([W.subject, s.subject, 'subject']);
        if (s.date) cells.push([W.date, s.date, 'date']);
        if (s.time) cells.push([W.time, s.time, 'time']);
        if (marksText) cells.push([W.marks, marksText, marksPath]);
        if (s.code) cells.push([W.code, s.code, 'code']);
        if (cells.length) {
          var per = Math.min(cells.length, small ? 3 : cells.length > 5 ? 3 : cells.length), grid = el('div', 'qp-cells');
          grid.style.gridTemplateColumns = 'repeat(' + per + ', minmax(0, 1fr))';
          while (cells.length % per) cells.push(['', '', '']);
          cells.forEach(function (c) {
            var d = el('div', 'qp-cell');
            if (c[0]) { d.appendChild(el('div', 'qp-cell-k', c[0])); var v = tx('div', 'qp-cell-v', c[1]); if (c[2]) edit(v, c[2], { max: 200 }); d.appendChild(v); }
            grid.appendChild(d);
          });
          if (!box.children.length) grid.style.borderTop = '0';
          box.appendChild(grid);
        }
        student(null, box);
        if (box.children.length) {
          var only = box.firstElementChild;
          if (only && only.classList.contains('qp-student')) only.style.borderTop = '0';
          blocks.push(box);
        }
      } else if (s.header === 'compact') {
        var c = el('div', 'qp-compact'), main = el('div', 'qp-c-main'), sideBox = el('div', 'qp-c-side');
        var headKey = s.exam ? 'exam' : s.subject ? 'subject' : s.school ? 'school' : '', sub = el('div', 'qp-c-sub'), bits = 0;
        var addBit = function (node) { if (bits++) sub.appendChild(doc.createTextNode('  ·  ')); sub.appendChild(node); };
        if (s.school && headKey !== 'school') addBit(edit(tx('span', 'qp-c-school', s.school), 'school', { max: 200 }));
        if (s.subject && headKey !== 'subject') addBit(edit(tx('span', '', s.subject), 'subject', { max: 120 }));
        if (s.klass) { if (plainClass) { var kc = el('span', ''); kc.appendChild(doc.createTextNode(W.klass + ' ')); kc.appendChild(edit(tx('span', '', s.klass), 'klass', { max: 80 })); addBit(kc); } else addBit(edit(tx('span', '', s.klass), 'klass', { max: 80 })); }
        if (s.date) addBit(edit(tx('span', '', s.date), 'date', { max: 80 }));
        if (logo) c.appendChild(logoImg(logo));
        if (headKey) main.appendChild(edit(tx('div', 'qp-c-title', s[headKey]), headKey, { max: 200 }));
        if (s.tagline && headKey === 'school') main.appendChild(edit(tx('div', 'qp-tagline', s.tagline), 'tagline', { max: 200 }));
        if (bits) main.appendChild(sub);
        if (s.time) sideBox.appendChild(kv(W.time, s.time, 'time'));
        if (marksText) sideBox.appendChild(kv(W.marks, marksText, marksPath));
        if (s.code) sideBox.appendChild(kv(W.code, s.code, 'code'));
        if (setText) sideBox.appendChild(kv('', setText, s.sets < 2 ? 'setLabel' : ''));
        c.appendChild(main);
        if (sideBox.children.length) c.appendChild(sideBox);
        if (main.children.length || sideBox.children.length || logo) { blocks.push(c); endsWithRule = true; }
        if (student(blocks)) endsWithRule = false;
      } else if (s.header === 'banner' || s.header === 'card') {
        var isCard = s.header === 'card', bn = el('div', isCard ? 'qp-card' : 'qp-banner'), bm = el('div', 'qp-bn-main');
        if (logo) bn.appendChild(logoImg(logo));
        schoolLines(bm, true);
        var chips = [];
        if (s.subject) chips.push([W.subject, s.subject, 'subject']);
        if (s.klass) chips.push([W.klass, s.klass, 'klass']);
        if (s.time) chips.push([W.time, s.time, 'time']);
        if (!isCard && marksText) chips.push([W.marks, marksText, marksPath]);
        if (s.date) chips.push([W.date, s.date, 'date']);
        if (s.code) chips.push([W.code, s.code, 'code']);
        var cb = el('div', 'qp-chips');
        chips.forEach(function (x) { var ch = el('span', 'qp-chip'); ch.appendChild(el('span', 'qp-chip-k', x[0])); var v = tx('span', 'qp-chip-v', x[1]); if (x[2]) edit(v, x[2], { max: 200 }); ch.appendChild(v); cb.appendChild(ch); });
        if (isCard && chips.length) bm.appendChild(cb);
        if (bm.children.length) bn.appendChild(bm);
        if (isCard && (marksText || setText)) {
          var bg = el('div', 'qp-badge');
          if (marksText) { var bv = tx('div', 'qp-badge-v', marksText); if (marksPath) edit(bv, marksPath, { max: 40 }); bg.appendChild(bv); bg.appendChild(el('div', 'qp-badge-k', W.markN)); }
          else bg.appendChild(tx('div', 'qp-badge-v qp-badge-set', setText));
          bn.appendChild(bg);
        } else if (setText) bn.appendChild(setNode(setText));
        if (bn.children.length) blocks.push(bn);
        if (!isCard && chips.length) blocks.push(cb);
        if (isCard && marksText && setText) cb.appendChild(setNode(setText));
        student(blocks);
      } else {
        var t = titleBlock(setText, logo);
        if (s.subject) { var sl = el('div', 'qp-subject'); sl.appendChild(el('span', 'qp-k', W.subject + ': ')); sl.appendChild(edit(tx('span', 'qp-v', s.subject), 'subject', { max: 120 })); t.mid.appendChild(sl); }
        if (s.school || s.tagline || s.exam || s.subject || logo || setText) blocks.push(t.node);
        var items = [];
        if (s.time) items.push(kv(W.time, s.time, 'time'));
        if (marksText) items.push(kv(W.marks, marksText, marksPath));
        if (s.klass) items.push(kv(plainClass ? W.klass : '', s.klass, 'klass'));
        if (s.date) items.push(kv(W.date, s.date, 'date'));
        if (s.code) items.push(kv(W.code, s.code, 'code'));
        if (items.length) {
          var meta = el('div', 'qp-meta');
          items.forEach(function (x) { meta.appendChild(x); });
          if (!blocks.length) meta.style.marginTop = '0';
          blocks.push(meta); endsWithRule = true;
        }
        if (student(blocks)) endsWithRule = false;
      }
      var ins = [];
      s.instructions.forEach(function (x, i) { if (String(x).trim()) ins.push([x, i]); });
      if (ins.length) {
        var ih = el('div', 'qp-ih', W.instr + ':');
        ih.setAttribute('data-keep-next', '');
        blocks.push(ih);
        ins.forEach(function (x, i) {
          var r = el('div', 'qp-ins');
          r.appendChild(el('span', 'qp-ins-n', (i + 1) + '.'));
          r.appendChild(edit(tx('span', 'qp-ins-t', x[0]), 'instructions.' + x[1], { max: 400 }));
          blocks.push(r);
        });
        endsWithRule = false;
      }
      var fancy = s.header === 'banner' || s.header === 'card';
      if (blocks.length && !endsWithRule && !(s.header === 'boxed' && !ins.length) && !(fancy && !ins.length)) blocks.push(el('div', 'qp-hr'));
      if (blocks.length) blocks[0].style.marginTop = '0';
      return blocks;
    }

    /* ---------- questions ---------- */
    function row(parent, num, content, mk, c) {
      var r = el('div', 'qp-row' + (c ? ' ' + c : ''));
      r.appendChild(numCell(num));
      content.classList.add('qp-main');
      r.appendChild(content);
      r.appendChild(typeof mk === 'object' && mk ? mk : mkCell(mk || ''));
      parent.appendChild(r);
      return r;
    }
    function textRows(b, num, q, mk, path) {
      var list = parts(q.text);
      if (!list.length) list = [{ label: '', text: '', marks: 0 }];
      list.forEach(function (p, i) {
        var c, tnode;
        if (p.label) {
          c = el('div', 'qp-sub');
          c.appendChild(el('span', 'qp-sub-l', p.label));
          tnode = rich(tx('span', 'qp-sub-t'), p.text);
          c.appendChild(tnode);
        } else c = tnode = rich(tx('div', 'qp-text'), p.text);
        /* the first row holds the whole question text when it is typed on the page */
        if (i === 0 && path) edit(tnode, path + '.text', { lines: true, max: 4000 });
        var mkText = i === 0 && mk && !(p.label && p.marks) ? mk : fmtMarks(p.marks), mkn = mkCell(mkText);
        if (i === 0 && path && mkText && mkText === mk && q.marks > 0 && s.marksStyle !== 'pill') edit(mkn, path + '.marks', { max: 5 });
        row(b, i === 0 ? num : '', c, mkn, i > 0 ? 'qp-part-row' : '');
      });
    }
    function secHead(m) {
      var t = String(m.sec.title).trim(), n = String(m.sec.note).trim(), tot = totalLabel(m), base = 'sections.' + m.si;
      if (!t && !n && !tot) return null;
      var tNode = function (c) { return edit(tx('div', c, t), base + '.title', { max: 160 }); };
      var nNode = function (c) { return edit(tx('div', c, n), base + '.note', { lines: true, max: 400 }); };
      var h;
      if (s.secStyle !== 'centre') {
        h = el('div', 'qp-sec qp-sec2');
        var bar = el('div', 'qp-sec-bar');
        if (t) bar.appendChild(tNode('qp-sec-title' + (lk && s.secStyle === 'pill' ? ' mp-h2' : '')));
        else if (n) bar.appendChild(nNode('qp-sec-note qp-in-bar'));
        bar.appendChild(el('div', s.secStyle === 'line' && t ? 'qp-sec-fill' : 'qp-sec-gap'));
        if (tot) bar.appendChild(el('div', 'qp-sec-total', tot));
        h.appendChild(bar);
        if (t && n) h.appendChild(nNode('qp-sec-note'));
        h.setAttribute('data-keep-next', '');
        return h;
      }
      h = el('div', 'qp-sec' + (two || small ? ' qp-sec-narrow' : ''));
      h.setAttribute('data-keep-next', '');
      if (two || small) {
        if (t) h.appendChild(tNode('qp-sec-title'));
        if (t && !n && tot) { h.classList.add('qp-sec-flat'); h.appendChild(el('div', 'qp-sec-total', tot)); }
        else if (n || tot) { h.appendChild(n ? nNode('qp-sec-note') : tx('div', 'qp-sec-note', '')); h.appendChild(el('div', 'qp-sec-total', tot)); }
      } else {
        if (t) h.appendChild(tNode('qp-sec-title')); else if (n) h.appendChild(nNode('qp-sec-note qp-in-title'));
        if (tot) h.appendChild(el('div', 'qp-sec-total', tot));
        if (t && n) h.appendChild(nNode('qp-sec-note'));
      }
      return h;
    }
    function passage(text, blocks, path) {
      var paras = String(text || '').split(/\n\s*\n/), first = true;
      paras.forEach(function (p) {
        p = p.replace(/^\s+|\s+$/g, '');
        if (!p) return;
        var chunks = [p];
        if (p.length > 1400) {
          chunks = []; var cur = '';
          p.split(/(?<=[.!?।])\s+/).forEach(function (sen) {
            if (cur && cur.length + sen.length > 900) { chunks.push(cur); cur = sen; } else cur = cur ? cur + ' ' + sen : sen;
          });
          if (cur) chunks.push(cur);
        }
        chunks.forEach(function (c) {
          var d = tx('div', 'qp-passage' + (first ? ' qp-first' : ''), c);
          edit(d, path, { lines: true, max: 4000 });
          first = false;
          blocks.push(d);
        });
      });
    }
    /* space to write: lines, or one box (plain or squared) cut into rows so it can carry over to the next page */
    function answerSpace(b, blocks, nl) {
      if (!nl) return;
      var boxy = s.lineStyle === 'box' || s.lineStyle === 'grid', first = Math.min(nl, 4), segs = [];
      var ls = el('div', 'qp-lines' + (boxy ? ' qp-ans qp-ans-first' : ''));
      if (boxy) ls.style.height = 'calc(var(--qp-rule) * ' + first + ')';
      else for (var i = 0; i < first; i++) ls.appendChild(el('div', 'qp-line'));
      b.appendChild(ls); segs.push(ls);
      blocks.push(b);
      for (var j = first; j < nl; j++) { var x = el('div', 'qp-line qp-line-x' + (boxy ? ' qp-ans' : '')); blocks.push(x); segs.push(x); }
      if (boxy) segs[segs.length - 1].classList.add('qp-ans-last');
    }
    function paperBlocks(arr) {
      var blocks = [], count = 0;
      arr.forEach(function (S) {
        var h = secHead(S.m);
        if (h) blocks.push(h);
        S.items.forEach(function (it) {
          if (env.thumb && count > 45) return;
          var u = it.u, q = u.q, path = qp(u.si, u.qi);
          if (u.type === 'passage') { passage(q.text, blocks, path + '.text'); return; }
          if (u.type === 'note') {
            if (!String(q.text).trim()) return;
            var nt = edit(tx('div', 'qp-note', q.text), path + '.text', { lines: true, max: 4000 });
            nt.setAttribute('data-keep-next', '');
            blocks.push(nt);
            return;
          }
          count++;
          var b = el('div', 'qp-q');
          textRows(b, numLabel(it.num), q, fmtMarks(q.marks), path);
          if (u.type === 'mcq' && it.order.length) {
            var g = el('div', 'qp-opts');
            g.style.gridTemplateColumns = 'repeat(' + (optCols[u.si + '.' + u.qi] || 1) + ', minmax(0, 1fr))';
            it.order.forEach(function (oi, k) {
              var o = el('div', 'qp-opt');
              o.appendChild(el('span', 'qp-opt-l', optLabel(k)));
              o.appendChild(edit(rich(tx('span', 'qp-opt-t'), q.options[oi]), path + '.options.' + oi, { max: 400 }));
              g.appendChild(o);
            });
            row(b, '', g, '');
          } else if (u.type === 'tf') {
            var tfb = el('div', 'qp-tf');
            [W.yes, W.no].forEach(function (lab) {
              var o = el('span', 'qp-tf-o');
              o.appendChild(el('span', 'qp-tick'));
              o.appendChild(el('span', '', lab));
              tfb.appendChild(o);
            });
            row(b, '', tfb, '');
          } else if (u.type === 'match' && (it.left.length || it.right.length)) {
            var tb = el('table', 'qp-match'), hr = el('tr'), rows = Math.max(it.left.length, it.right.length);
            hr.appendChild(el('th', '', W.colA)); hr.appendChild(el('th', '', W.colB));
            tb.appendChild(hr);
            for (var r = 0; r < rows; r++) {
              var tr = el('tr'), td1 = el('td'), td2 = el('td');
              if (it.left[r]) { var p1 = el('div', 'qp-pair'); p1.appendChild(el('span', 'qp-pair-l', '(' + (ROMAN[r] || r + 1) + ')')); p1.appendChild(edit(tx('span', '', it.left[r].text), path + '.options.' + it.left[r].src, { max: 400 })); td1.appendChild(p1); }
              if (it.right[r]) { var p2 = el('div', 'qp-pair'); p2.appendChild(el('span', 'qp-pair-l', '(' + optLetter(r) + ')')); p2.appendChild(edit(tx('span', '', it.right[r].text), path + '.options.' + it.right[r].src, { max: 400 })); td2.appendChild(p2); }
              tr.appendChild(td1); tr.appendChild(td2);
              tb.appendChild(tr);
            }
            var holder = el('div');
            holder.appendChild(tb);
            row(b, '', holder, '');
          }
          u.alts.forEach(function (a, ai) {
            b.appendChild(el('div', 'qp-or', W.or));
            textRows(b, '', a, '', qp(u.si, u.altQi[ai]));
          });
          var nl = s.answerLines && (u.type === 'short' || u.type === 'long') ? Math.round(q.lines) : 0;
          if (nl) answerSpace(b, blocks, nl); else blocks.push(b);
        });
      });
      return blocks;
    }

    /* ---------- the answer key ---------- */
    function answerOf(it) {
      var u = it.u, q = u.q, a = String(q.answer || '').trim();
      if (u.type === 'mcq') {
        var oi = -1, m = /^\(?([a-z])[).]?$/i.exec(a);
        if (m) oi = m[1].toLowerCase().charCodeAt(0) - 97;
        else if (/^\d$/.test(a)) oi = Number(a) - 1;
        else if (a && KA.indexOf(a.replace(/[()]/g, '')) >= 0) oi = KA.indexOf(a.replace(/[()]/g, ''));
        else if (a) (q.options || []).forEach(function (o, i) { if (oi < 0 && String(o).trim().toLowerCase() === a.toLowerCase()) oi = i; });
        var pos = it.order.indexOf(oi);
        if (pos >= 0) return keyLabel(pos) + ' ' + String(q.options[oi]).trim();
        return a;
      }
      if (u.type === 'match') {
        return it.left.map(function (l, i) {
          var pos2 = -1;
          it.right.forEach(function (r, k) { if (r.id === l.pair) pos2 = k; });
          return '(' + (ROMAN[i] || i + 1) + ') ' + (pos2 >= 0 ? optLetter(pos2) : '?');
        }).join(',  ');
      }
      return a;
    }
    function keyBlocks(sets) {
      var blocks = [], longest = 0;
      sets.forEach(function (arr, si) {
        if (sets.length > 1 || s.sets > 1) {
          var sh = el('div', 'qp-key-set', W.set + ' ' + 'ABCD'.charAt(si));
          sh.setAttribute('data-keep-next', '');
          blocks.push(sh);
        }
        arr.forEach(function (S) {
          if (!S.m.count) return;
          var t = String(S.m.sec.title).trim();
          if (t) { var kh = tx('div', 'qp-key-sec', t); kh.setAttribute('data-keep-next', ''); blocks.push(kh); }
          S.items.forEach(function (it) {
            if (!it.u.isQ) return;
            var b = el('div', 'qp-k'), ans = answerOf(it), c = tx('div', 'qp-text'), path = qp(it.u.si, it.u.qi);
            if (ans) c.textContent = ans; else c.appendChild(el('span', 'qp-k-blank'));
            if (ans && it.u.type !== 'mcq' && it.u.type !== 'match') edit(c, path + '.answer', { lines: true, max: 800 });
            longest = Math.max(longest, ans.length);
            row(b, numLabel(it.num), c, fmtMarks(it.u.marks));
            it.u.alts.forEach(function (a, ai) {
              var c2 = tx('div', 'qp-text'), at = String(a.answer || '').trim();
              c2.appendChild(el('span', 'qp-k-or', W.or));
              if (at) c2.appendChild(edit(tx('span', '', at), qp(it.u.si, it.u.altQi[ai]) + '.answer', { lines: true, max: 800 })); else c2.appendChild(el('span', 'qp-k-blank'));
              longest = Math.max(longest, at.length + 4);
              row(b, '', c2, '');
            });
            blocks.push(b);
          });
        });
        /* the total sits in the last answer's block, so it never lands alone on a page */
        if (grand > 0) { var kt = el('div', 'qp-key-total', W.total + ': ' + fmtN(grand) + ' ' + (grand === 1 ? W.mark1 : W.markN)); if (blocks.length) blocks[blocks.length - 1].appendChild(kt); else blocks.push(kt); }
      });
      blocks.longest = longest;
      return blocks;
    }
    function keyHead() {
      var blocks = [el('div', 'qp-key-title', W.key)], bits = [];
      if (s.exam) bits.push(s.exam);
      if (s.subject) bits.push(s.subject);
      if (s.klass) bits.push(classText() ? W.klass + ' ' + s.klass : s.klass);
      if (bits.length) blocks.push(tx('div', 'qp-key-sub', bits.join('  ·  ')));
      blocks.push(el('div', 'qp-hr'));
      return blocks;
    }

    /* ---------- laying blocks out on sheets ---------- */
    function clampBody(b) {
      if (!b || !M.over(b)) return;
      var tall = null, th = 0;
      [].forEach.call(b.children, function (k) { var h = k.offsetHeight; if (h > th) { th = h; tall = k; } });
      if (!tall) return;
      tall.style.maxHeight = Math.max(8, Math.floor((b.clientHeight - (b.scrollHeight - th)) / PX * 10) / 10 - 0.3) + 'mm';
      tall.style.overflow = 'hidden';
    }
    function balance(a, b) {
      var kids = [].slice.call(a.children).concat([].slice.call(b.children)), k0 = a.children.length;
      if (kids.length < 2) return;
      var hs = kids.map(function (k) { return k.getBoundingClientRect().height + (parseFloat(getComputedStyle(k).marginTop) || 0); });
      var total = 0, run = 0, cut = k0;
      hs.forEach(function (h) { total += h; });
      for (var i = 0; i < kids.length - 1; i++) {
        run += hs[i];
        if (run >= total / 2 && !kids[i].hasAttribute('data-keep-next')) { cut = i + 1; break; }
      }
      if (cut >= k0) return;
      function split(k) { kids.forEach(function (n, j) { (j < k ? a : b).appendChild(n); }); }
      split(cut);
      if (M.over(a) || M.over(b)) split(k0);
    }
    function drop(sh) { if (sh.page.parentNode) sh.page.parentNode.removeChild(sh.page); var i = made.indexOf(sh.page); if (i >= 0) made.splice(i, 1); }
    /* lay({ head, blocks, cols, footLeft, pto }) → pages. The heading blocks flow first, over the full width; the question
       blocks follow under them, in one or two columns, and carry on over as many sheets as they need. */
    function lay(o) {
      var sheets = [];
      function fresh() { var sh = sheet(); sheets.push(sh); return sh; }
      function flowRun(blocks, make, max) { return env.thumb ? M.flow({ blocks: blocks, make: make, max: max }) : env.flow({ blocks: blocks, make: make }); }
      flowRun(o.head, function () {
        var sh = fresh(), b = el('div', 'mp-body');
        sh.frame.appendChild(b); sh.headBody = b;
        return { page: sh.page, body: b };
      }, 1);
      var last = sheets[sheets.length - 1], hb = last.headBody;
      clampBody(hb);
      var used = hb.lastElementChild ? hb.lastElementChild.getBoundingClientRect().bottom - hb.getBoundingClientRect().top : 0;
      var room = hb.clientHeight - used;
      sheets.forEach(function (sh) { sh.headBody.className = 'qp-head'; });
      function run(onHead) {
        var st = { mine: [], bodies: [], pairs: [] }, pend = null, first = true;
        flowRun(o.blocks, function () {
          if (pend) { var p = pend; pend = null; st.bodies.push(p.body); return p; }
          var sh;
          if (first && onHead) sh = last; else { sh = fresh(); st.mine.push(sh); }
          first = false;
          if (o.cols === 2) {
            var wrap = el('div', 'qp-cols'), a = el('div', 'mp-body qp-col'), b = el('div', 'mp-body qp-col qp-col2');
            wrap.appendChild(a); wrap.appendChild(b);
            sh.frame.appendChild(wrap); sh.wrap = wrap;
            st.pairs.push([a, b]);
            pend = { page: sh.page, body: b };
            st.bodies.push(a);
            return { page: sh.page, body: a };
          }
          var body = el('div', 'mp-body');
          sh.frame.appendChild(body); sh.wrap = body;
          st.bodies.push(body);
          return { page: sh.page, body: body };
        }, o.cols);
        return st;
      }
      if (o.blocks.length) {
        var onHead = room >= 40 * PX;
        if (onHead || !env.thumb) {
          var st = run(onHead);
          if (onHead && !env.thumb && st.bodies.length && M.over(st.bodies[0])) {
            /* the first question is taller than the room under the heading: start again on a new sheet */
            if (last.wrap && last.wrap.parentNode) last.wrap.parentNode.removeChild(last.wrap);
            last.wrap = null;
            st.mine.forEach(function (sh) { drop(sh); sheets.splice(sheets.indexOf(sh), 1); });
            st = run(false);
          }
          if (o.cols === 2 && st.pairs.length) { var lp = st.pairs[st.pairs.length - 1]; balance(lp[0], lp[1]); }
          st.bodies.forEach(clampBody);
          /* an answer box cut by the end of a page is closed at the cut and opened again on the next page */
          st.bodies.forEach(function (bd) {
            var f = bd.firstElementChild, l = bd.lastElementChild;
            if (f && f.classList.contains('qp-ans') && !f.classList.contains('qp-ans-first')) f.classList.add('qp-ans-top');
            if (l && l.classList.contains('qp-ans') && !l.classList.contains('qp-ans-last')) l.classList.add('qp-ans-end');
            if (l && l.classList.contains('qp-q')) { var la = l.querySelector('.qp-ans-first'); if (la && !la.classList.contains('qp-ans-last')) la.classList.add('qp-ans-end'); }
          });
        }
      }
      var n = sheets.length;
      sheets.forEach(function (sh, i) {
        if (!sh.foot) return;
        sh.fl.textContent = o.footLeft || '';
        if (s.footer) sh.fc.textContent = W.page(i + 1, n);
        if (s.pto && o.pto && i < n - 1) sh.fr.textContent = W.pto;
      });
      return sheets.map(function (sh) { return sh.page; });
    }

    /* ---------- the sets, then the key ---------- */
    var pages = [], sets = [], nSets = env.thumb ? 1 : Math.round(M.clamp(s.sets, 1, 4));
    var footBits = [];
    if (s.subject) footBits.push(s.subject);
    if (s.exam) footBits.push(s.exam);
    for (var si = 0; si < nSets; si++) {
      var arr = arrange(si);
      sets.push(arr);
      var fl = footBits.slice();
      if (s.sets > 1) fl.push(W.set + ' ' + 'ABCD'.charAt(si)); else if (s.setLabel) fl.push(s.setLabel);
      pages = pages.concat(lay({ head: headBlocks(si), blocks: paperBlocks(arr), cols: two ? 2 : 1, footLeft: fl.join('  ·  '), pto: true }));
    }
    if (s.answerKey && !env.thumb && qCount) {
      var kb = keyBlocks(sets);
      pages = pages.concat(lay({ head: keyHead(), blocks: kb, cols: kb.longest <= (small ? 24 : 46) ? 2 : 1, footLeft: [W.key].concat(footBits).join('  ·  '), pto: false }));
    }
    if (env.thumb) pages = pages.slice(0, 1);
    /* sheets that were made but are not handed back must not stay in the measuring area */
    made.forEach(function (pg) { if (pages.indexOf(pg) < 0 && pg.parentNode) pg.parentNode.removeChild(pg); });
    return pages;
  }

  DEF = M.define({
    id: 'questionpaper',
    css: 'assets/css/mini/questionpaper.css',
    defaults: DEFAULTS,
    /* every style can dress a paper: the bright ones suit young classes, the calm ones senior classes and colleges */
    styles: ['colour-pop', 'comic', 'notebook', 'gradient', 'watercolour', 'editorial', 'minimal', 'japanese', 'marble', 'paper', 'origami'],
    shapes: {
      sections: { title: '', note: '', questions: [] },
      'sections[].questions': BLANK_Q,
      'sections.questions': BLANK_Q
    },
    maxPages: 80,
    fonts: function (s) {
      var f = String(s.font || 'Tinos'), out = !s.look || isDeva(f) ? [[f, 400], [f, 700], [f, 400, true]] : [];
      return out.concat(M.lookFonts(s));
    },
    templates: TEMPLATES,
    controls: controls,
    profile: {
      school: 'name',
      tagline: function (p) { return [p.address, p.board].filter(function (x) { return String(x || '').trim(); }).join(' · '); },
      logo: 'logo',
      accent: 'accent'
    },
    wizard: [
      { id: 'school', kind: 'profile', title: 'Your school', note: 'Type your school\'s details once. They go at the top of every paper you make, and you can change them at any time.' },
      { id: 'layout', kind: 'controls', title: 'Choose a layout', ids: ['layouts'], note: 'Pick the paper you like the look of. Your questions stay as they are, and every part can be changed later.' },
      { id: 'style', kind: 'style', title: 'Choose a design style', ids: ['decor'], note: 'Original is the plain paper that prints best. Bright styles suit young classes; calm ones suit senior classes and colleges.' },
      { id: 'details', kind: 'controls', title: 'About the paper', ids: ['school', 'exam', 'subject', 'klass', 'time', 'maxMarks', 'date', 'instructions', 'lang'], note: 'These words go in the heading. Leave a box empty to leave it off the paper.' },
      { id: 'import', kind: 'import', title: 'Write the questions with AI', note: 'Say what you need, copy the prompt into ChatGPT, Gemini or Grok, then paste its answer here. Read the questions before you print: assistants make mistakes.' },
      { id: 'questions', kind: 'controls', title: 'Check the questions', ids: ['sections', 'answerKey'], note: 'Change anything here, or click a question on the page and type. The marks add up by themselves.' },
      { id: 'arrange', kind: 'controls', title: 'Arrange the page', ids: ['header', 'secStyle', 'numStyle', 'optStyle', 'marksStyle', 'columns', 'answerLines', 'lineStyle', 'border', 'frame', 'size'], note: 'Choose how each part looks. The page beside this panel changes as you pick.' },
      { id: 'extras', kind: 'elements', title: 'Add a QR code or a seal', note: 'A QR code can lead to the answer key or your class page after the test. Your school seal or logo fits a top corner. Drag anything you add into place.' },
      { id: 'done', kind: 'review', title: 'Print or download' }
    ],
    ai: {
      name: 'questions',
      ask: AI_ASK,
      prompt: aiPrompt,
      parse: aiParse,
      example: AI_EXAMPLE,
      add: function (spec, patch) { return { sections: mergeSections(spec.sections, patch.sections) }; },
      label: 'Write the questions with ChatGPT, Gemini or Grok',
      addLabel: 'Add to the paper',
      replaceLabel: 'Replace the questions'
    },
    /* carry(prev, next, { from, to }): opening another template keeps what the person made (questions, heading details,
       answer key), but only what they changed from the template they came from, so an untouched sample gives way to the
       new template's sample. The new template's layout and look always come in. */
    carry: function (prev, next, info) {
      if (!prev || !next) return next;
      var from = info && info.from && DEF.templates.some(function (t) { return t.id === info.from; }) ? M.templateSpec(DEF, info.from) : M.clean(DEF, null);
      var out = M.clone(next), kept = false;
      CONTENT_KEYS.forEach(function (k) {
        if (!Object.prototype.hasOwnProperty.call(prev, k)) return;
        if (JSON.stringify(prev[k]) === JSON.stringify(from[k])) return;
        out[k] = M.clone(prev[k]); kept = true;
      });
      if (!kept) return next;
      /* questions that are kept bring their language with them */
      if (JSON.stringify(out.sections) === JSON.stringify(prev.sections)) out.lang = prev.lang;
      /* Hindi words keep a Devanagari font behind them */
      if (out.lang === 'hi' && !isDeva(out.font)) out.font = isDeva(prev.font) ? prev.font : 'Noto Serif Devanagari';
      if (out.lang === 'en' && isDeva(out.font) && !isDeva(prev.font)) out.font = prev.font;
      if (out.lang === 'hi' && out.optStyle !== 'ka' && out.optStyle !== 'bubble') out.optStyle = 'ka';
      return out;
    },
    clean: function (s) {
      s.sets = Math.round(M.clamp(M.num(s.sets, 1), 1, 4));
      s.seed = Math.round(M.clamp(M.num(s.seed, 1), 1, 999999));
      if (!WORDS[s.lang]) s.lang = 'en';
      s.sections.forEach(function (sec) {
        sec.questions.forEach(function (q) {
          if (!TYPE_OK[q.type]) q.type = 'short';
          q.marks = Math.round(M.clamp(M.num(q.marks, 0), 0, 100) * 2) / 2;
          q.lines = Math.round(M.clamp(M.num(q.lines, 0), 0, 30));
        });
      });
      return s;
    },
    title: function (s) {
      var t = [s.subject, s.exam].filter(function (x) { return String(x || '').trim(); }).join(' ').replace(/\s+/g, ' ').trim();
      return (t || 'Question paper').slice(0, 80);
    },
    render: render
  });
})();
