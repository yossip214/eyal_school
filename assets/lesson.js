/*
  מנגנון הדפים: מקטעים שנפתחים אחד אחרי השני, שאלות עם משוב, שמירת התקדמות.

  סוגי שאלות (בתוך <div class="q" data-type="...">):
    mc    – בחירה. <ol class="opts"><li>..</li></ol>, data-answer = מספר התשובה הנכונה (מ-1).
    num   – מספר. data-answer = "12" או "3/4" או כמה תשובות מופרדות ב-|. data-tol = סטייה מותרת.
    text  – מילה/ביטוי. data-answer = "seven|7". לא תלוי באותיות גדולות/קטנות.
    open  – תשובה פתוחה. אחרי שכותבים משהו אפשר לראות תשובה לדוגמה (.explain).
  בתוך שאלה: <p class="q-text">, <div class="hint"> (מוצג אחרי טעות), <div class="explain"> (מוצג בסוף).
  data-say="..." על שאלה מוסיף כפתור השמעה באנגלית.
*/
(function () {
  'use strict';

  var parts = location.pathname.replace(/\\/g, '/').split('/');
  var PAGE_ID = parts.slice(-2).join('/');          // למשל math/01-big-numbers.html
  var STATE_KEY = 'g4:state:' + PAGE_ID;
  var DONE_KEY = 'g4:done:' + PAGE_ID;

  function load(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  var state = load(STATE_KEY) || { step: 0, q: {} };
  var steps = Array.prototype.slice.call(document.querySelectorAll('section.step'));
  var questions = Array.prototype.slice.call(document.querySelectorAll('.q'));

  /* ---------- השמעה באנגלית ---------- */
  var enVoice = null;
  function pickVoice() {
    if (!('speechSynthesis' in window)) return;
    var vs = speechSynthesis.getVoices();
    enVoice = vs.filter(function (v) { return /^en[-_]US/i.test(v.lang); })[0] ||
              vs.filter(function (v) { return /^en/i.test(v.lang); })[0] || null;
  }
  if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  function speak(text) {
    if (!('speechSynthesis' in window)) { alert('הטלפון הזה לא תומך בהשמעה'); return; }
    speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US'; u.rate = 0.8;
    if (enVoice) u.voice = enVoice;
    speechSynthesis.speak(u);
  }
  function sayButton(text, label) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'say'; b.textContent = label || text;
    b.addEventListener('click', function () { speak(text); });
    return b;
  }
  // <span class="say" data-say="seven">seven</span> הופך לכפתור
  Array.prototype.forEach.call(document.querySelectorAll('span.say'), function (s) {
    s.parentNode.replaceChild(sayButton(s.getAttribute('data-say') || s.textContent, s.textContent), s);
  });

  /* ---------- לוח מספרים לסימון ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('.grid100'), function (g) {
    var n = parseInt(g.getAttribute('data-n') || '100', 10);
    for (var i = 1; i <= n; i++) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = i;
      b.addEventListener('click', function () {
        if (this.classList.contains('x')) { this.classList.remove('x'); this.classList.add('o'); }
        else if (this.classList.contains('o')) { this.classList.remove('o'); }
        else { this.classList.add('x'); }
      });
      g.appendChild(b);
    }
  });

  /* ---------- ציור שברים ----------
     <span class="fbar" data-n="3" data-d="4"></span>  מלבן מחולק ל-4, 3 צבועים
     <span class="fpie" data-n="3" data-d="4"></span>  עיגול
     data-w = רוחב בפיקסלים. data-n יכול להיות גדול מ-d (אז מצויר יותר משלם אחד). */
  var SVGNS = 'http://www.w3.org/2000/svg';
  function svgEl(tag, attrs) {
    var e = document.createElementNS(SVGNS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }
  Array.prototype.forEach.call(document.querySelectorAll('.fbar, .fpie'), function (el) {
    var n = parseInt(el.getAttribute('data-n'), 10), d = parseInt(el.getAttribute('data-d'), 10);
    var wholes = Math.max(1, Math.ceil(n / d));
    var fill = getComputedStyle(document.body).getPropertyValue('--accent').trim() || '#2563eb';
    var pie = el.classList.contains('fpie');
    var size = parseInt(el.getAttribute('data-w') || (pie ? '70' : '220'), 10);
    for (var w = 0; w < wholes; w++) {
      var filled = Math.min(d, n - w * d);
      var svg;
      if (pie) {
        svg = svgEl('svg', { width: size, height: size, viewBox: '-1.1 -1.1 2.2 2.2' });
        for (var i = 0; i < d; i++) {
          var a0 = 2 * Math.PI * i / d - Math.PI / 2, a1 = 2 * Math.PI * (i + 1) / d - Math.PI / 2;
          var big = (a1 - a0) > Math.PI ? 1 : 0;
          var dpath = d === 1 ? 'M -1 0 A 1 1 0 1 1 1 0 A 1 1 0 1 1 -1 0 Z' :
            'M 0 0 L ' + Math.cos(a0) + ' ' + Math.sin(a0) + ' A 1 1 0 ' + big + ' 1 ' + Math.cos(a1) + ' ' + Math.sin(a1) + ' Z';
          svg.appendChild(svgEl('path', { d: dpath, fill: i < filled ? fill : '#fff', stroke: '#374151', 'stroke-width': 0.03 }));
        }
      } else {
        var h = 34, cw = size / d;
        svg = svgEl('svg', { width: size + 2, height: h + 2, viewBox: '-1 -1 ' + (size + 2) + ' ' + (h + 2) });
        for (var j = 0; j < d; j++) {
          svg.appendChild(svgEl('rect', { x: j * cw, y: 0, width: cw, height: h, fill: j >= d - filled ? fill : '#fff', stroke: '#374151', 'stroke-width': 1.5 }));
        }
      }
      svg.style.display = 'block'; svg.style.margin = '4px auto';
      el.appendChild(svg);
    }
  });

  /* ---------- בדיקת תשובות ---------- */
  function parseNum(s) {
    s = String(s).replace(/[,\s‏‎]/g, '').replace(/[−–]/g, '-').replace(/[×xX]/g, '*');
    var m = s.match(/^(-?\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/);
    if (m) return parseFloat(m[1]) / parseFloat(m[2]);
    if (!/^-?\d+(\.\d+)?$/.test(s)) return NaN;
    return parseFloat(s);
  }
  function normText(s) {
    return String(s).toLowerCase().replace(/[֑-ׇ]/g, '')
      .replace(/[.!?,;:'"״׳]/g, '').replace(/\s+/g, ' ').trim();
  }
  function isRight(q, val) {
    var type = q.getAttribute('data-type');
    var answers = (q.getAttribute('data-answer') || '').split('|');
    if (type === 'num') {
      var v = parseNum(val); if (isNaN(v)) return null;
      var tol = parseFloat(q.getAttribute('data-tol') || '0') + 1e-9;
      return answers.some(function (a) { return Math.abs(parseNum(a) - v) <= tol; });
    }
    if (type === 'text') {
      if (!normText(val)) return null;
      return answers.some(function (a) { return normText(a) === normText(val); });
    }
    return String(val) === answers[0];
  }
  function maxTries(q) {
    if (q.getAttribute('data-tries')) return parseInt(q.getAttribute('data-tries'), 10);
    if (q.getAttribute('data-type') === 'mc') {
      var n = q.querySelectorAll('.opts li').length;
      return n <= 2 ? 1 : 2;
    }
    return 3;
  }

  /* ---------- בניית שאלה ---------- */
  questions.forEach(function (q, idx) {
    q.setAttribute('data-id', idx);
    var type = q.getAttribute('data-type');
    var fb = document.createElement('div'); fb.className = 'feedback';
    var hint = q.querySelector('.hint');
    var explain = q.querySelector('.explain');
    q._tries = 0;

    if (q.getAttribute('data-say')) {
      var qt = q.querySelector('.q-text');
      var sb = sayButton(q.getAttribute('data-say'), 'הקשב');
      if (qt) qt.appendChild(document.createTextNode(' ')), qt.appendChild(sb); else q.insertBefore(sb, q.firstChild);
    }

    if (type === 'mc') {
      var ol = q.querySelector('.opts');
      var lis = Array.prototype.slice.call(ol.querySelectorAll('li'));
      lis.forEach(function (li, i) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'opt'; b.innerHTML = li.innerHTML;
        b.setAttribute('data-v', i + 1);
        li.innerHTML = ''; li.appendChild(b);
        b.addEventListener('click', function () { submit(q, String(i + 1)); });
      });
      ol.parentNode.insertBefore(fb, ol.nextSibling);
    } else if (type === 'num' || type === 'text') {
      var row = document.createElement('div'); row.className = 'answer-row';
      var inp = document.createElement('input');
      inp.type = 'text'; inp.autocomplete = 'off'; inp.setAttribute('autocapitalize', 'off'); inp.spellcheck = false;
      if (type === 'num' && !q.hasAttribute('data-kbd')) inp.inputMode = 'decimal';
      if (type === 'text' && q.getAttribute('lang') !== 'he') inp.dir = 'ltr';
      inp.placeholder = q.getAttribute('data-placeholder') || 'התשובה שלי';
      var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn'; btn.textContent = 'בדיקה';
      row.appendChild(inp); row.appendChild(btn);
      var anchor = q.querySelector('.q-text');
      q.insertBefore(row, anchor ? anchor.nextSibling : q.firstChild);
      row.parentNode.insertBefore(fb, row.nextSibling);
      btn.addEventListener('click', function () { submit(q, inp.value); });
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); submit(q, inp.value); } });
      q._input = inp; q._btn = btn;
    } else if (type === 'open') {
      var ta = document.createElement('textarea'); ta.placeholder = 'כתוב כאן את התשובה שלך';
      var ob = document.createElement('button'); ob.type = 'button'; ob.className = 'btn secondary';
      ob.textContent = 'הצג תשובה לדוגמה'; ob.disabled = true;
      var anchor2 = q.querySelector('.q-text');
      q.insertBefore(ta, anchor2 ? anchor2.nextSibling : q.firstChild);
      q.insertBefore(ob, ta.nextSibling);
      ta.addEventListener('input', function () { ob.disabled = ta.value.trim().length < 3; });
      ob.addEventListener('click', function () { finishOpen(q, ta.value); });
      q._input = ta; q._btn = ob;
    }
    q._fb = fb; q._hint = hint; q._explain = explain;
  });

  function setFeedback(q, cls, text) { q._fb.className = 'feedback ' + cls; q._fb.textContent = text; }

  function submit(q, val) {
    if (q.classList.contains('correct') || q.classList.contains('revealed')) return;
    var r = isRight(q, val);
    if (r === null) { setFeedback(q, 'bad', q.getAttribute('data-type') === 'num' ? 'כתוב מספר (אפשר גם שבר כמו 3/4)' : 'כתוב תשובה'); return; }
    var id = q.getAttribute('data-id');
    if (r) {
      var first = q._tries === 0;
      renderFinal(q, 'c', val, first);
      state.q[id] = { s: 'c', f: first, v: val };
    } else {
      q._tries++;
      if (q.getAttribute('data-type') === 'mc') {
        var wb = q.querySelector('button.opt[data-v="' + val + '"]');
        if (wb) { wb.classList.add('wrong'); wb.disabled = true; }
      }
      if (q._tries >= maxTries(q)) {
        renderFinal(q, 'r', val, false);
        state.q[id] = { s: 'r', f: false, v: val };
      } else {
        setFeedback(q, 'bad', 'לא בדיוק. נסה שוב.');
        if (q._hint) q._hint.classList.add('show');
        if (q._input) q._input.select && q._input.select();
      }
    }
    store(STATE_KEY, state);
    updateContinue();
  }

  function correctText(q) {
    if (q.getAttribute('data-show')) return q.getAttribute('data-show');
    if (q.getAttribute('data-type') === 'mc') {
      var b = q.querySelector('button.opt[data-v="' + q.getAttribute('data-answer') + '"]');
      return b ? b.textContent : '';
    }
    return (q.getAttribute('data-answer') || '').split('|')[0];
  }

  function renderFinal(q, s, val, first) {
    var type = q.getAttribute('data-type');
    q.classList.add(s === 'c' ? 'correct' : 'revealed');
    if (type === 'mc') {
      Array.prototype.forEach.call(q.querySelectorAll('button.opt'), function (b) {
        b.disabled = true;
        if (b.getAttribute('data-v') === q.getAttribute('data-answer')) b.classList.add('right');
      });
    } else if (q._input) {
      if (val != null) q._input.value = val;
      q._input.disabled = true; q._btn.disabled = true;
    }
    if (s === 'c') setFeedback(q, 'ok', first ? 'נכון!' : 'נכון, בניסיון נוסף.');
    else if (type === 'mc' && !q.getAttribute('data-show')) setFeedback(q, 'rev', 'התשובה הנכונה מסומנת בירוק.');
    else setFeedback(q, 'rev', 'התשובה הנכונה: ' + correctText(q));
    if (q._hint) q._hint.classList.remove('show');
    if (q._explain) q._explain.classList.add('show');
  }

  function finishOpen(q, val) {
    q.classList.add('correct');
    q._input.readOnly = true; q._btn.disabled = true;
    setFeedback(q, 'ok', 'השווה את מה שכתבת לתשובה לדוגמה:');
    if (q._explain) q._explain.classList.add('show');
    state.q[q.getAttribute('data-id')] = { s: 'o', v: val };
    store(STATE_KEY, state);
    updateContinue();
  }

  /* ---------- מקטעים ---------- */
  var bar = document.querySelector('.progress > div');
  steps.forEach(function (st, i) {
    var num = document.createElement('div'); num.className = 'step-num';
    num.textContent = 'חלק ' + (i + 1) + ' מתוך ' + steps.length;
    st.insertBefore(num, st.firstChild);
    var b = document.createElement('button'); b.type = 'button'; b.className = 'btn continue';
    b.textContent = i < steps.length - 1 ? 'המשך לחלק הבא' : 'סיום הדף';
    var note = document.createElement('div'); note.className = 'continue-note';
    st.appendChild(b); st.appendChild(note);
    st._btn = b; st._note = note;
    b.addEventListener('click', function () {
      if (i < steps.length - 1) {
        state.step = Math.max(state.step, i + 1); store(STATE_KEY, state);
        showSteps(); steps[i + 1].scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        finish(true);
      }
    });
  });

  function stepDone(st) {
    return Array.prototype.every.call(st.querySelectorAll('.q'), function (q) {
      return q.classList.contains('correct') || q.classList.contains('revealed');
    });
  }
  function updateContinue() {
    steps.forEach(function (st, i) {
      var done = stepDone(st);
      st._btn.disabled = !done;
      st._note.textContent = done ? '' : 'ענה על כל השאלות בחלק הזה כדי להמשיך';
      st._btn.style.display = (i < state.step) ? 'none' : '';
      st._note.style.display = (i < state.step) ? 'none' : '';
    });
    if (bar) {
      var answered = questions.filter(function (q) { return q.classList.contains('correct') || q.classList.contains('revealed'); }).length;
      bar.style.width = (questions.length ? Math.round(100 * answered / questions.length) : 0) + '%';
    }
  }
  function showSteps() {
    steps.forEach(function (st, i) { st.classList.toggle('hidden', i > state.step); });
    updateContinue();
  }

  /* ---------- סיום ---------- */
  function score() {
    var total = 0, good = 0;
    questions.forEach(function (q) {
      if (q.getAttribute('data-type') === 'open') return;
      total++;
      var r = state.q[q.getAttribute('data-id')];
      if (r && r.s === 'c' && r.f) good++;
    });
    return { good: good, total: total };
  }

  function finish(scroll) {
    var sc = score();
    var title = document.querySelector('h1') ? document.querySelector('h1').textContent : document.title;
    var prev = load(DONE_KEY);
    var rec = { good: sc.good, total: sc.total, date: new Date().toISOString().slice(0, 10) };
    if (!prev || !prev.date || rec.date >= prev.date) store(DONE_KEY, rec);
    state.finished = true; store(STATE_KEY, state);
    steps[steps.length - 1]._btn.style.display = 'none';

    var old = document.getElementById('summary'); if (old) old.remove();
    var s = document.createElement('section'); s.className = 'step'; s.id = 'summary';
    s.innerHTML = '<h2>סיימת את הדף!</h2>' +
      '<div>תשובות נכונות בניסיון הראשון:</div>' +
      '<div class="score">' + sc.good + ' / ' + sc.total + '</div>' +
      '<div class="btns"></div>';
    var btns = s.querySelector('.btns');
    var text = 'סיימתי את הדף "' + title + '". נכון בניסיון הראשון: ' + sc.good + ' מתוך ' + sc.total + '.';
    var share = document.createElement('button'); share.type = 'button'; share.className = 'btn';
    share.textContent = 'לשלוח את התוצאה';
    share.addEventListener('click', function () {
      if (navigator.share) { navigator.share({ text: text }).catch(function () {}); }
      else { location.href = 'https://wa.me/?text=' + encodeURIComponent(text); }
    });
    var home = document.createElement('a'); home.href = '../index.html'; home.className = 'btn secondary';
    home.style.textDecoration = 'none'; home.style.display = 'block'; home.style.padding = '12px'; home.textContent = 'חזרה לרשימת הדפים';
    var again = document.createElement('button'); again.type = 'button'; again.className = 'btn secondary';
    again.textContent = 'לעשות את הדף מחדש';
    again.addEventListener('click', function () {
      if (confirm('למחוק את התשובות בדף הזה ולהתחיל מחדש?')) { localStorage.removeItem(STATE_KEY); location.reload(); }
    });
    btns.appendChild(share); btns.appendChild(home); btns.appendChild(again);
    document.querySelector('main').appendChild(s);
    if (scroll) s.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ---------- שחזור מצב שמור ---------- */
  questions.forEach(function (q) {
    var r = state.q[q.getAttribute('data-id')];
    if (!r) return;
    if (r.s === 'o') {
      if (q._input) q._input.value = r.v || '';
      finishOpen(q, r.v);
    } else {
      renderFinal(q, r.s, q.getAttribute('data-type') === 'mc' ? null : r.v, r.f);
    }
  });
  if (state.step >= steps.length) state.step = steps.length - 1;
  showSteps();
  if (state.finished) finish(false);
})();
