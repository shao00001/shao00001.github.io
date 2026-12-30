/* 末班车 2026 · 主程序：状态、路由与过场、七个站点 */
(function () {
  'use strict';
  var NY = window.NY, doc = document;
  var $ = function (s, r) { return (r || doc).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var pad2 = function (n) { return (n < 10 ? '0' : '') + n; };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var qs = new URLSearchParams(location.search);
  var TARGET = (function () {
    var v = qs.get('to'), d = v ? new Date(v) : new Date(2027, 0, 1, 0, 0, 0);
    return isNaN(d.getTime()) ? new Date(2027, 0, 1) : d;
  })();
  var YEAR = TARGET.getFullYear(), FROM = YEAR - 1;

  /* ---------------- 状态 ---------------- */
  var KEY = 'lasttrain2026.v1';
  var S = { v: 1, a: '', b: '', p: [-1, -1, -1], gate: false, qs: null, qa: null, qb: null, ca: '', cb: '', opened: false, torn: false, f: -1, ts: 0 };
  var ORDER = ['station', 'ticket', 'gate', 'quiz', 'capsule', 'midnight', 'stub'];
  var SCENES = {};
  var current = 'station', busy = false, lastHash = '';

  function enc(o) {
    var b = new TextEncoder().encode(JSON.stringify(o)), bin = '', i;
    for (i = 0; i < b.length; i++) bin += String.fromCharCode(b[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function dec(str) {
    try {
      var s = str.replace(/-/g, '+').replace(/_/g, '/');
      while (s.length % 4) s += '=';
      var bin = atob(s), b = new Uint8Array(bin.length), i;
      for (i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
      return JSON.parse(new TextDecoder().decode(b));
    } catch (e) { return null; }
  }
  function readHash() {
    var p = new URLSearchParams(location.hash.replace(/^#/, ''));
    return { s: p.get('s'), d: p.get('d') };
  }
  function normAns(a) {
    return [0, 1, 2].map(function (i) { var v = a[i]; return (typeof v === 'number' && v >= 0 && v < 6) ? (v | 0) : -1; });
  }
  function merge(o) {
    if (!o || typeof o !== 'object') return;
    if (typeof o.a === 'string') S.a = o.a.slice(0, 8);
    if (typeof o.b === 'string') S.b = o.b.slice(0, 8);
    if (Array.isArray(o.p)) {
      S.p = [0, 1, 2].map(function (i) {
        var v = o.p[i];
        return (typeof v === 'number' && v >= 0 && v < NY.PICKS[i].options.length) ? (v | 0) : -1;
      });
    }
    if (o.g || o.gate) S.gate = true;
    if (Array.isArray(o.qs)) {
      var q = [];
      o.qs.forEach(function (v) {
        if (typeof v === 'number' && v >= 0 && v < NY.QUESTIONS.length && q.indexOf(v) < 0 && q.length < 3) q.push(v | 0);
      });
      S.qs = q.length === 3 ? q : null;
    }
    if (Array.isArray(o.qa)) S.qa = normAns(o.qa);
    if (Array.isArray(o.qb)) S.qb = normAns(o.qb);
    if (typeof o.ca === 'string') S.ca = o.ca.slice(0, 40);
    if (typeof o.cb === 'string') S.cb = o.cb.slice(0, 40);
    if (o.o || o.opened) S.opened = true;
    if (o.t || o.torn) S.torn = true;
    if (typeof o.f === 'number' && o.f >= 0 && NY.FORTUNES && o.f < NY.FORTUNES.length) S.f = o.f | 0;
  }
  function load() {
    try { var raw = localStorage.getItem(KEY); if (raw) merge(JSON.parse(raw)); } catch (e) {}
    var h = readHash();
    if (h.d) { var o = dec(h.d); if (o) merge(o); }
  }
  function payload() {
    var o = { v: 1 };
    if (S.a) o.a = S.a;
    if (S.b) o.b = S.b;
    if (S.p.some(function (v) { return v >= 0; })) o.p = S.p;
    if (S.gate) o.g = 1;
    if (S.qs) o.qs = S.qs;
    if (S.qa) o.qa = S.qa;
    if (S.qb) o.qb = S.qb;
    if (S.ca) o.ca = S.ca;
    if (S.cb) o.cb = S.cb;
    if (S.opened) o.o = 1;
    if (S.torn) o.t = 1;
    if (S.f >= 0) o.f = S.f;
    return o;
  }
  function hasData() { return Object.keys(payload()).length > 1; }
  function syncHash() {
    lastHash = '#s=' + current + (hasData() ? '&d=' + enc(payload()) : '');
    try { history.replaceState(null, '', lastHash); } catch (e) {}
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
    syncHash();
  }

  /* ---------------- 派生数据 ---------------- */
  function hashStr(s) {
    var h = 2166136261, i;
    for (i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function names() { return { a: S.a || '乘客 A', b: S.b || '乘客 B' }; }
  function hasTicket() { return !!(S.a && S.b && S.p.every(function (v) { return v >= 0; })); }
  function seed() { return hashStr((S.a || '') + '|' + (S.b || '') + '|' + S.p.join(',')); }
  function gateNo() { return hasTicket() ? pad2(1 + (seed() % 12)) : '07'; }
  function seat() {
    if (!hasTicket()) return { car: '07', row: 13, a: '13A', b: '13B' };
    var h = seed(), row = 1 + ((h >>> 7) % 20);
    return { car: pad2(1 + ((h >>> 3) % 9)), row: row, a: row + 'A', b: row + 'B' };
  }
  function serial() { return 'No. ' + (1226 + ((seed() >>> 5) % 8000)); }
  function codeText() { return String(100000000000 + (seed() % 900000000000)).replace(/(\d{4})(?=\d)/g, '$1 '); }
  function sig() { return S.a + '|' + S.b + '|' + S.p.join(',') + '|' + (S.gate ? 1 : 0); }
  function done(arr) { return !!(arr && arr.every(function (v) { return v >= 0; })); }
  function syncScore() {
    if (!done(S.qa) || !done(S.qb) || !S.qs) return null;
    var n = 0;
    S.qs.forEach(function (_, i) { if (S.qa[i] === S.qb[i]) n++; });
    return n;
  }

  function ticketHTML(o) {
    var n = names(), st = seat();
    return '' +
      '<div class="tk-main">' +
        '<div class="tk-head"><p class="tk-title">末班车<b>' + FROM + '</b></p><p class="mono tk-no">' + serial() + '</p></div>' +
        '<div class="tk-route">' +
          '<div><p class="mono lbl">出发</p><p class="tk-time">12.31<b>23:59</b></p></div>' +
          '<i class="tk-arrow"></i>' +
          '<div><p class="mono lbl">到达</p><p class="tk-time">01.01<b>00:00</b></p></div>' +
        '</div>' +
        '<div class="tk-names"><p><span class="mono lbl">乘客</span><b>' + esc(n.a) + '</b></p><p><span class="mono lbl">同行</span><b>' + esc(n.b) + '</b></p></div>' +
        '<div class="tk-meta"><p><span class="mono lbl">座位</span><b>相邻 · ' + st.car + ' 车 ' + st.a + ' / ' + st.b + '</b></p><p><span class="mono lbl">检票口</span><b>' + gateNo() + '</b></p></div>' +
        '<ul class="tk-picks">' + NY.PICKS.map(function (p, i) {
          return '<li><span>' + p.label + '</span><b>' + esc(S.p[i] >= 0 ? p.options[S.p[i]] : '—') + '</b></li>';
        }).join('') + '</ul>' +
        '<div class="tk-code"><canvas width="640" height="48"></canvas><p>' + codeText() + '</p></div>' +
        '<div class="tk-stamp is-print' + (o.print ? ' is-on' : '') + '">已出票</div>' +
        '<div class="tk-stamp is-gate' + (o.gate ? ' is-on' : '') + '">已检票</div>' +
      '</div>' +
      '<div class="tk-perf"></div>' +
      '<div class="tk-stub">' +
        '<div class="tk-half" data-who="a"><p class="mono lbl">票根 · 乘客</p><p class="tk-name">' + esc(n.a) + '</p><p class="tk-when">' + YEAR + '.01.01 00:00 到站</p></div>' +
        '<div class="tk-half" data-who="b"><p class="mono lbl">票根 · 同行</p><p class="tk-name">' + esc(n.b) + '</p><p class="tk-when">' + YEAR + '.01.01 00:00 到站</p></div>' +
      '</div>';
  }
  function paintTicket(el, o) {
    el.innerHTML = ticketHTML(o);
    NY.Ticket.bars($('canvas', el), seed());
  }

  /* ---------------- 提示 ---------------- */
  var toastTimer = 0;
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg; t.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('is-on'); }, 2000);
  }
  function shake(el) {
    if (!el) return;
    el.classList.remove('is-shake'); void el.offsetWidth; el.classList.add('is-shake');
  }
  function buzz(p) {
    if (!navigator.vibrate) return;
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    try { navigator.vibrate(p); } catch (e) {}
  }

  /* ---------------- 屏幕常亮（Wake Lock，不支持就静默跳过） ---------------- */
  var wake = { want: false, lock: null };
  function wakeOn() {
    wake.want = true;
    if (!navigator.wakeLock || !navigator.wakeLock.request || wake.lock || doc.hidden) return;
    try {
      navigator.wakeLock.request('screen').then(function (l) {
        if (!wake.want) { try { l.release(); } catch (e) {} return; }
        wake.lock = l;
        if (l.addEventListener) l.addEventListener('release', function () { if (wake.lock === l) wake.lock = null; });
      }, function () {});
    } catch (e) {}
  }
  function wakeOff() {
    wake.want = false;
    if (wake.lock) { try { wake.lock.release(); } catch (e) {} wake.lock = null; }
  }
  function fontsReady() {
    if (!doc.fonts || !doc.fonts.load) return Promise.resolve();
    return Promise.all([
      doc.fonts.load('500 40px NYSerif', '末班车2026'),
      doc.fonts.load('300 40px NYSerif', '2026'),
      doc.fonts.load('400 40px NYHand', '两位乘客')
    ]).catch(function () {});
  }

  /* ---------------- 路由与过场 ---------------- */
  function show(name) {
    $$('.scene').forEach(function (s) {
      var on = s.dataset.scene === name;
      s.classList.toggle('is-active', on);
      if (on) s.scrollTop = 0;
    });
    var prev = SCENES[current];
    if (prev && prev.leave && current !== name) prev.leave();
    current = name;
    $('#app').dataset.scene = name;
    var idx = ORDER.indexOf(name);
    $$('#line li').forEach(function (li) {
      li.classList.toggle('is-on', li.dataset.go === name);
      li.classList.toggle('is-done', ORDER.indexOf(li.dataset.go) < idx);
    });
    if (SCENES[name] && SCENES[name].enter) SCENES[name].enter();
  }
  function animateIn(sceneEl) {
    $$('[data-anim]', sceneEl).forEach(function (el, i) { el.style.setProperty('--i', i); });
    sceneEl.classList.remove('is-enter'); void sceneEl.offsetWidth; sceneEl.classList.add('is-enter');
  }
  async function go(name, via) {
    if (busy || !SCENES[name] || name === current) return;
    busy = true;
    try {
      var use = reduce ? 'fade' : (via || 'doors');
      if (use === 'train') {
        var w = $('#wipe');
        w.classList.remove('is-run'); void w.offsetWidth; w.classList.add('is-run');
        await sleep(450);
        show(name); animateIn($('.scene.is-active')); syncHash();
        await sleep(520);
        w.classList.remove('is-run');
      } else if (use === 'doors') {
        var d = $('#doors');
        d.classList.remove('is-open'); d.classList.add('is-closed');
        await sleep(310);
        show(name); animateIn($('.scene.is-active')); syncHash();
        d.classList.remove('is-closed'); d.classList.add('is-open');
        await sleep(470);
        d.classList.remove('is-open');
      } else {
        var el = $('.scene.is-active');
        el.classList.add('is-leaving');
        await sleep(230);
        show(name); animateIn($('.scene.is-active')); syncHash();
        await sleep(380);
      }
    } finally { busy = false; }
  }

  /* ---------------- 00 站台 ---------------- */
  SCENES.station = {
    enter: function () {
      var b1 = $('#s-station .btn-ink'), b2 = $('#btn-resume');
      if (hasTicket()) {
        b1.textContent = '进站';
        b1.dataset.go = (S.torn || Date.now() >= TARGET.getTime()) ? 'midnight' : 'gate';
        b1.dataset.via = 'train';
        b2.hidden = false; b2.textContent = '重新取票'; b2.dataset.go = 'ticket'; b2.dataset.via = 'doors';
      } else {
        b1.textContent = '取票'; b1.dataset.go = 'ticket'; b1.dataset.via = 'train';
        b2.hidden = true;
      }
    }
  };

  /* ---------------- 01 取票 ---------------- */
  var draft = { a: '', b: '', p: [-1, -1, -1] };

  function paintChips(pi, pj) {
    $$('#s-ticket .pick').forEach(function (fs, i) {
      $$('.chip', fs).forEach(function (b, j) {
        var on = draft.p[i] === j;
        b.setAttribute('aria-checked', on ? 'true' : 'false');
        if (on && i === pi && j === pj) { b.classList.remove('is-pop'); void b.offsetWidth; b.classList.add('is-pop'); }
      });
    });
  }
  function showForm() {
    $('#tk-out').hidden = true; $('#tk-form').hidden = false;
    draft.a = S.a; draft.b = S.b; draft.p = S.p.slice();
    $('#in-a').value = S.a; $('#in-b').value = S.b;
    paintChips(); $('#tk-hint').textContent = '';
  }
  function showPrinted() {
    var tk = $('#tk-printed');
    $('#tk-form').hidden = true; $('#tk-out').hidden = false;
    tk.className = 'ticket is-done';
    paintTicket(tk, { print: true, gate: S.gate });
  }
  function fillDemo() {
    var n = NY.DEMO_NAMES.slice();
    var a = n.splice(Math.floor(Math.random() * n.length), 1)[0];
    var b = n[Math.floor(Math.random() * n.length)];
    draft.a = a; draft.b = b;
    $('#in-a').value = a; $('#in-b').value = b;
    draft.p = NY.PICKS.map(function (p) { return Math.floor(Math.random() * p.options.length); });
    paintChips(); $('#tk-hint').textContent = '';
  }
  function submitTicket() {
    var miss = [], i;
    if (!draft.a.trim()) miss.push({ el: $('#in-a').closest('.field'), name: '乘客 A 的名字' });
    if (!draft.b.trim()) miss.push({ el: $('#in-b').closest('.field'), name: '乘客 B 的名字' });
    for (i = 0; i < NY.PICKS.length; i++) {
      if (draft.p[i] < 0) miss.push({ el: $$('#s-ticket .pick')[i], name: NY.PICKS[i].label });
    }
    if (miss.length) {
      $('#tk-hint').textContent = '还差：' + miss.map(function (m) { return m.name; }).join('、');
      shake(miss[0].el);
      if (miss[0].el.scrollIntoView) miss[0].el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    S.a = draft.a.trim(); S.b = draft.b.trim(); S.p = draft.p.slice();
    S.gate = false; S.torn = false; S.ts = Date.now();
    save();
    printTicket();
  }
  async function printTicket() {
    var form = $('#tk-form'), out = $('#tk-out'), tk = $('#tk-printed'), scene = $('#s-ticket');
    $('#tk-hint').textContent = '';
    form.hidden = true; out.hidden = false;
    if (scene.scrollTo) scene.scrollTo({ top: 0, behavior: 'smooth' });
    tk.className = 'ticket';
    paintTicket(tk, { print: false, gate: false });
    tk.classList.add('is-printing');
    await sleep(1520);
    tk.classList.remove('is-printing'); tk.classList.add('is-done');
    $('.tk-stamp.is-print', tk).classList.add('is-on');
    buzz(12);
  }
  function initTicket() {
    $$('#s-ticket .pick').forEach(function (fs, i) {
      var p = NY.PICKS[i], box = fs.querySelector('.chips');
      fs.querySelector('legend').textContent = p.label;
      p.options.forEach(function (opt, j) {
        var b = doc.createElement('button');
        b.type = 'button'; b.className = 'chip'; b.setAttribute('role', 'radio');
        b.setAttribute('aria-checked', 'false'); b.textContent = opt;
        b.addEventListener('click', function () {
          draft.p[i] = j; paintChips(i, j); $('#tk-hint').textContent = '';
        });
        box.appendChild(b);
      });
    });
    $('#in-a').addEventListener('input', function (e) { draft.a = e.target.value; });
    $('#in-b').addEventListener('input', function (e) { draft.b = e.target.value; });
    $('#tk-form').addEventListener('submit', function (e) { e.preventDefault(); submitTicket(); });
    $('#btn-edit').addEventListener('click', showForm);
    $('#btn-fill-demo').addEventListener('click', fillDemo);
  }
  SCENES.ticket = { enter: function () { if (hasTicket()) showPrinted(); else showForm(); } };

  /* ---------------- 02 检票 ---------------- */
  var G = { held: { a: new Set(), b: new Set() }, prog: { a: 0, b: 0 }, solo: false, face: false, done: false, raf: 0, last: 0 };
  var HOLD_MS = 2200, RING = 2 * Math.PI * 54;

  function gatePad(k) { return $('.pad[data-pad="' + k + '"]'); }
  function toggleSolo(force) {
    G.solo = typeof force === 'boolean' ? force : !G.solo;
    G.prog.a = 0; G.prog.b = 0; G.done = false;
    $('#s-gate').classList.toggle('is-solo', G.solo);
    $('#btn-solo').textContent = G.solo ? '两个人都在' : '只有我一个人？';
    $('#gate-msg').textContent = G.solo ? '一个人也上车' : '两个人，同时按住';
  }
  function gateFrame(t) {
    var dt = Math.min(50, t - G.last || 16), keys = G.solo ? ['b'] : ['a', 'b'];
    G.last = t;
    var all = true, held = 0;
    keys.forEach(function (k) {
      var p = G.prog[k], pad = gatePad(k);
      if (G.held[k].size) { p = Math.min(1, p + dt / HOLD_MS); held++; } else p = Math.max(0, p - dt / 450);
      G.prog[k] = p;
      $('.pad-prog', pad).style.strokeDashoffset = (RING * (1 - p)).toFixed(1);
      pad.classList.toggle('is-done', p >= 1);
      if (p < 1) all = false;
    });
    var msg = $('#gate-msg');
    if (all) { if (!G.done) gateDone(); }
    else if (held) msg.textContent = (held === keys.length) ? '按住别松' : '等 TA 按住…';
    else msg.textContent = G.solo ? '一个人也上车' : '两个人，同时按住';
    G.raf = requestAnimationFrame(gateFrame);
  }
  async function gateDone() {
    G.done = true; S.gate = true; save();
    $('#gate-msg').textContent = '咔哒。检票通过';
    buzz([18, 40, 18]);
    await sleep(980);
    go('quiz', 'train');
  }
  function initGate() {
    $$('.pad').forEach(function (pad) {
      var k = pad.dataset.pad;
      $('.pad-prog', pad).style.strokeDasharray = RING.toFixed(1);
      pad.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        try { pad.setPointerCapture(e.pointerId); } catch (_) {}
        G.held[k].add(e.pointerId); pad.classList.add('is-down');
      });
      var up = function (e) {
        G.held[k].delete(e.pointerId);
        if (!G.held[k].size) pad.classList.remove('is-down');
      };
      pad.addEventListener('pointerup', up);
      pad.addEventListener('pointercancel', up);
      pad.addEventListener('lostpointercapture', up);
      pad.addEventListener('keydown', function (e) {
        if (e.key !== ' ' && e.key !== 'Enter') return;
        e.preventDefault();
        if (!e.repeat) { G.held[k].add('key'); pad.classList.add('is-down'); }
      });
      pad.addEventListener('keyup', function (e) {
        if (e.key !== ' ' && e.key !== 'Enter') return;
        G.held[k].delete('key');
        if (!G.held[k].size) pad.classList.remove('is-down');
      });
    });
    $('#btn-solo').addEventListener('click', function () { toggleSolo(); });
    $('#btn-face').addEventListener('click', function () {
      G.face = !G.face;
      $('#s-gate').classList.toggle('is-face', G.face);
      $('#btn-face').textContent = G.face ? '并排坐' : '面对面坐';
    });
  }
  SCENES.gate = {
    enter: function () {
      var n = names();
      $$('#s-gate [data-name]').forEach(function (el) { el.textContent = n[el.dataset.name]; });
      $('#gate-no').textContent = gateNo();
      var st = seat();
      $$('#s-gate [data-seat]').forEach(function (el) { el.textContent = st.car + ' 车 ' + st[el.dataset.seat] + ' 座'; });
      $$('.pad').forEach(function (p) { p.classList.remove('is-done', 'is-down'); });
      G.held.a.clear(); G.held.b.clear();
      toggleSolo(!(navigator.maxTouchPoints > 0));
      cancelAnimationFrame(G.raf);
      G.last = 0;
      G.raf = requestAnimationFrame(gateFrame);
    },
    leave: function () { cancelAnimationFrame(G.raf); }
  };

  /* ---------------- 03 默契 ---------------- */
  var Q = { step: 'a', i: 0, remote: false };

  function pickSet() {
    var idx = NY.QUESTIONS.map(function (_, i) { return i; }), i, j, t;
    for (i = idx.length - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); t = idx[i]; idx[i] = idx[j]; idx[j] = t; }
    return idx.slice(0, 3);
  }
  function firstOpen(arr) {
    if (!arr) return 0;
    for (var i = 0; i < 3; i++) if (!(arr[i] >= 0)) return i;
    return 3;
  }
  function renderQuiz() {
    var n = names(), body = $('#q-body'), title = $('#q-title'), html = '';
    var q = NY.QUESTIONS[S.qs[Math.min(Q.i, 2)]];
    function opts(act) {
      return '<ul class="q-opts">' + q.o.map(function (o, j) {
        return '<li><button class="opt" type="button" data-act="' + act + '" data-j="' + j + '"><span>' + esc(o) +
          '</span><span class="mono">0' + (j + 1) + '</span></button></li>';
      }).join('') + '</ul>';
    }
    function count() { return '<p class="mono q-count">0' + (Q.i + 1) + ' / 03</p>'; }

    if (Q.step === 'a') {
      title.textContent = '先请 ' + n.a + ' 作答';
      html = '<div class="q-step"><p class="q-who">' + esc(n.a) + ' 选自己的答案，' + esc(n.b) + ' 先别看。</p>' +
        '<h3 class="q-text">' + esc(q.q) + '</h3>' + opts('a') + count() + '</div>';
    } else if (Q.step === 'handoff') {
      title.textContent = '写完了';
      html = '<div class="q-step q-curtain"><p class="big">' + esc(n.a) + ' 写完了。</p>' +
        '<p class="small">旁边有人就换人，不在就把题发给 ' + esc(n.b) + '。</p>' +
        '<div class="row"><button class="btn btn-ink" data-act="curtain">TA 在旁边，换人</button>' +
        '<button class="btn btn-ghost" data-act="send">TA 不在，发链接</button></div></div>';
    } else if (Q.step === 'curtain') {
      title.textContent = '换人';
      html = '<div class="q-step q-curtain"><p class="big">换人。</p>' +
        '<p class="small">把手机给 ' + esc(n.b) + '，刚才的答案别让 TA 看见。</p>' +
        '<div class="row"><button class="btn btn-ink" data-act="start-b">我是 ' + esc(n.b) + '</button></div></div>';
    } else if (Q.step === 'b') {
      title.textContent = '猜猜 ' + n.a + ' 会选哪个';
      html = '<div class="q-step"><p class="q-who">' + (Q.remote ? '这三题是 ' + esc(n.a) + ' 答的，猜猜 TA 选了哪个。' : esc(n.b) + ' 猜，' + esc(n.a) + ' 别出声。') + '</p>' +
        '<h3 class="q-text">' + esc(q.q) + '</h3>' + opts('b') + count() + '</div>';
    } else if (Q.step === 'reveal') {
      title.textContent = '揭晓';
      var ok = S.qa[Q.i] === S.qb[Q.i], k = (S.qs[0] + Q.i);
      html = '<div class="q-step"><h3 class="q-text">' + esc(q.q) + '</h3><div class="q-vs">' +
        '<div class="q-col"><p class="mono lbl">' + esc(n.a) + ' 选的</p><p class="q-ans">' + esc(q.o[S.qa[Q.i]]) + '</p></div>' +
        '<div class="q-seal ' + (ok ? 'is-ok' : 'is-off') + '">' + (ok ? '一致' : '岔了') + '</div>' +
        '<div class="q-col"><p class="mono lbl">' + esc(n.b) + ' 猜的</p><p class="q-ans">' + esc(q.o[S.qb[Q.i]]) + '</p></div></div>' +
        '<p class="q-line hand">' + (ok ? NY.SAME[k % NY.SAME.length] : NY.DIFF[k % NY.DIFF.length]) + '</p>' +
        '<div class="row"><button class="btn btn-ink" data-act="next">' + (Q.i < 2 ? '下一题' : '看结果') + '</button></div></div>';
    } else {
      title.textContent = '默契';
      var sc = syncScore() || 0;
      html = '<div class="q-step q-final"><p class="mono lbl">三题里对上</p>' +
        '<p class="q-score"><b>' + sc + '</b><span>/ 3</span></p>' +
        '<p class="q-line hand">' + NY.VERDICT[sc] + '</p>' +
        '<div class="row"><button class="btn btn-ink" data-go="capsule" data-via="train">去写胶囊</button>' +
        '<button class="link" data-act="send">把结果发给 TA</button>' +
        '<button class="link" data-act="again">换一批题</button></div></div>';
    }
    body.innerHTML = html;
  }
  function initQuiz() {
    $('#q-body').addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b) return;
      var act = b.dataset.act, j = +b.dataset.j;
      if (act === 'a') {
        S.qa = S.qa || [-1, -1, -1];
        S.qa[Q.i] = j; save();
        if (Q.i < 2) Q.i++; else Q.step = 'handoff';
        renderQuiz();
      } else if (act === 'curtain') {
        Q.remote = false; Q.step = 'curtain'; renderQuiz();
      } else if (act === 'start-b') {
        Q.i = firstOpen(S.qb); Q.step = 'b'; renderQuiz();
      } else if (act === 'send') {
        openSheet(Q.step === 'final' ? '把结果发给 ' + names().a : '把题发给 ' + names().b, 'quiz');
      } else if (act === 'b') {
        S.qb = S.qb || [-1, -1, -1];
        S.qb[Q.i] = j; save();
        Q.step = 'reveal'; renderQuiz();
        if (S.qa[Q.i] === j) buzz(10);
      } else if (act === 'next') {
        if (Q.i < 2) { Q.i++; Q.step = 'b'; } else Q.step = 'final';
        renderQuiz();
      } else if (act === 'again') {
        S.qs = pickSet(); S.qa = null; S.qb = null; save();
        Q.step = 'a'; Q.i = 0; Q.remote = false; renderQuiz();
      }
    });
  }
  SCENES.quiz = {
    enter: function () {
      if (!S.qs) { S.qs = pickSet(); save(); }
      if (done(S.qa) && done(S.qb)) { Q.step = 'final'; Q.remote = false; }
      else if (done(S.qa)) { Q.step = 'b'; Q.i = firstOpen(S.qb); Q.remote = true; }
      else { Q.step = 'a'; Q.i = firstOpen(S.qa); Q.remote = false; }
      renderQuiz();
    }
  };

  /* ---------------- 04 胶囊 ---------------- */
  function capText(k) { return k === 'a' ? S.ca : S.cb; }
  function capState(k) { var t = capText(k); return S.opened && t ? 'open' : (t ? 'sealed' : 'writing'); }
  function paintCapsule() {
    var n = names(), anyWrite = false, anySealed = false;
    $$('.cap').forEach(function (cap) {
      var k = cap.dataset.who, st = capState(k), ta = $('textarea', cap);
      cap.className = 'cap is-' + st;
      $('[data-name]', cap).textContent = n[k];
      if (st === 'writing') {
        anyWrite = true;
        if (ta.value !== capText(k)) ta.value = capText(k);
        $('.cap-count', cap).textContent = ta.value.length + '/40';
      }
      if (st === 'sealed') anySealed = true;
      if (st === 'open') { $('.cap-text', cap).textContent = capText(k); $('.cap-from', cap).textContent = '—— ' + n[k]; }
    });
    $('#btn-seal').hidden = !anyWrite;
    $('#btn-open').hidden = !(anySealed && !S.opened);
    $('#btn-early').hidden = !(anySealed && !S.opened && Date.now() < TARGET.getTime());
    $('#btn-reseal').hidden = !S.opened;
    $('#btn-cap-next').hidden = anyWrite;
    $('#cap-hint').textContent = '';
  }
  function sealCapsule() {
    var any = false;
    $$('.cap').forEach(function (cap) {
      var k = cap.dataset.who;
      if (capState(k) !== 'writing') return;
      var v = $('textarea', cap).value.trim();
      if (!v) return;
      if (k === 'a') S.ca = v; else S.cb = v;
      any = true;
    });
    if (!any) { $('#cap-hint').textContent = '写一句再封。'; shake($$('.cap.is-writing textarea')[0]); return; }
    save(); paintCapsule(); buzz(10);
  }
  function initCapsule() {
    $$('.cap textarea').forEach(function (ta) {
      var out = $('.cap-count', ta.closest('.cap-write'));
      var sync = function () { out.textContent = ta.value.length + '/40'; };
      ta.addEventListener('input', sync);
      ta.addEventListener('focus', sync);
    });
    $('#btn-seal').addEventListener('click', sealCapsule);
    $('#btn-open').addEventListener('click', function () {
      if (!S.ca && !S.cb) return;
      S.opened = true; save(); paintCapsule(); buzz([10, 30, 10]);
    });
    $('#btn-early').addEventListener('click', function () { $('#btn-open').click(); });
    $('#btn-reseal').addEventListener('click', function () {
      S.ca = ''; S.cb = ''; S.opened = false; save(); paintCapsule();
    });
  }
  SCENES.capsule = { enter: paintCapsule };

  /* ---------------- 05 零点 ---------------- */
  var M = { offset: 0, mode: 'pre', timer: 0, dragging: false, y0: 0, pull: 0, rehearsing: false, lastN: 0, fwTimers: [] };

  function nowMs() { return Date.now() + M.offset; }
  function setNum(id, v) {
    var el = doc.getElementById(id), s = pad2(v);
    if (el.textContent !== s) el.textContent = s;
  }
  /* 最后 10 秒：全屏大数字 + 每秒滴答 + 底部进度条 */
  function lastShow(n, diff) {
    var el = $('#cd-last'), num = $('#cd-last-n');
    var fresh = M.lastN !== n || !el.classList.contains('is-on');
    if (fresh) {
      M.lastN = n;
      num.textContent = String(n);
      num.classList.remove('is-pop'); void num.offsetWidth; num.classList.add('is-pop');
      el.classList.add('is-on');
      el.classList.toggle('is-final', n <= 3);
      el.setAttribute('aria-hidden', 'false');
      NY.Sound.tick(n <= 3);
      if (n <= 3) buzz(12);
    }
    var bar = $('#cd-last-bar');
    if (bar) bar.style.width = clamp(diff / 100, 0, 100).toFixed(1) + '%';
  }
  function lastHide() {
    var el = $('#cd-last');
    M.lastN = 0;
    el.classList.remove('is-on', 'is-final');
    el.setAttribute('aria-hidden', 'true');
  }
  /* 到点的一瞬：收掉大数字，敲钟 */
  function zeroMoment() {
    lastHide();
    NY.Sound.bell();
    buzz([20, 40, 20, 40, 80]);
  }
  function paintCount() {
    var diff = Math.max(0, TARGET.getTime() - nowMs()), s = Math.floor(diff / 1000);
    setNum('cd-d', Math.floor(s / 86400));
    setNum('cd-h', Math.floor(s % 86400 / 3600));
    setNum('cd-m', Math.floor(s % 3600 / 60));
    setNum('cd-s', s % 60);
    var y0 = new Date(FROM, 0, 1).getTime(), pct = clamp((nowMs() - y0) / (TARGET.getTime() - y0) * 100, 0, 100);
    $('#yprog').textContent = pct >= 100 ? FROM + ' 已过完' : FROM + ' 已过 ' + pct.toFixed(1) + '%';
    if (M.mode === 'pre' && diff <= 10000) {
      if (diff > 0) lastShow(Math.ceil(diff / 1000), diff);
    } else if (M.lastN) {
      lastHide();
    }
    if (M.mode === 'pre' && !M.rehearsing && nowMs() >= TARGET.getTime()) {
      M.mode = 'ready'; zeroMoment(); paintMidnight(); toast('到站了');
    }
  }
  function paintMidnight() {
    var scene = $('#s-midnight'), tk = $('#tk-tear'), n = names(), torn = M.mode === 'torn';
    if (tk.dataset.sig !== sig()) { paintTicket(tk, { print: true, gate: S.gate }); tk.dataset.sig = sig(); }
    tk.classList.toggle('is-ready', M.mode === 'ready');
    tk.classList.toggle('is-torn', torn);
    scene.classList.toggle('is-torn', torn);
    $('#ny').classList.toggle('is-on', torn);
    $('#ny-names').textContent = n.a + ' 和 ' + n.b + '，到站了。';
    $('#cd-title').textContent = (torn || M.mode === 'ready') ? '到站' : '距 ' + YEAR + ' 还有';
    $('#cd-hint').textContent = torn ? '票根一人一半。' : (M.mode === 'ready' ? '往下拉，把票根撕下来。' : '到点撕票。');
    $('#btn-tear').hidden = M.mode !== 'ready';
    $('#btn-stub').hidden = !torn;
    $('#btn-fw').hidden = !torn;
    $('#btn-rehearse').hidden = torn || M.rehearsing;
    if (M.mode !== 'pre') lastHide();
    paintCount();
  }
  function clearFwTimers() {
    M.fwTimers.forEach(function (id) { clearTimeout(id); });
    M.fwTimers = [];
  }
  function later(ms, fn) {
    var id = setTimeout(function () {
      M.fwTimers = M.fwTimers.filter(function (t) { return t !== id; });
      fn();
    }, ms);
    M.fwTimers.push(id);
    return id;
  }
  function fwSize() {
    var f = $('#fw');
    return { w: f.clientWidth || window.innerWidth, h: f.clientHeight || window.innerHeight };
  }
  function fwPointAt(sel, fy) {
    var fr = $('#fw').getBoundingClientRect(), el = $(sel), r = el ? el.getBoundingClientRect() : null;
    if (!r || !r.width) return { x: fr.width / 2, y: fr.height * 0.36 };
    return { x: r.left - fr.left + r.width / 2, y: r.top - fr.top + r.height * (fy == null ? 0.5 : fy) };
  }
  /* 撕票后：两人的胶囊文字化作心形 / 环形文字彩纸烟花，再送一发名字烟花 */
  function capsuleFireworks() {
    if (!NY.FW.burst || !NY.FW.shoot) return;
    var n = names(), sz = fwSize(), p = fwPointAt('#tk-tear', 0.52);
    var ca = (S.ca || '').trim(), cb = (S.cb || '').trim();
    if (ca) NY.FW.burst(p.x, p.y, { shape: 'heart', text: ca, color: '#f2c879' });
    else NY.FW.burst(p.x, p.y, { shape: 'heart', color: '#f2c879' });
    later(400, function () {
      if (cb) NY.FW.burst(p.x, p.y + 10, { shape: 'ring', text: cb, color: '#d9533b' });
      else NY.FW.burst(p.x, p.y + 10, { shape: 'ring', color: '#d9533b' });
      NY.FW.burst(p.x, p.y, { shape: 'burst', confetti: true, color: '#efe6d3' });
    });
    later(880, function () {
      NY.FW.shoot(sz.w * 0.5, sz.h * 0.15, { shape: 'heart', text: n.a + '·' + n.b, color: '#f6e2b4' });
    });
    later(1650, function () { NY.FW.shoot(sz.w * 0.24, sz.h * 0.2, { shape: 'ring', color: '#cfe3ee' }); });
    later(2250, function () { NY.FW.shoot(sz.w * 0.76, sz.h * 0.17, { shape: 'heart', color: '#e8a45a' }); });
  }
  /* 再放一次烟花：普通礼花 + 一发名字心形烟花 */
  function fireworksAgain() {
    var n = names(), sz = fwSize();
    NY.FW.start(); NY.FW.volley(6);
    if (NY.FW.shoot) NY.FW.shoot(sz.w * 0.5, sz.h * 0.16, { shape: 'heart', text: n.a + '·' + n.b, color: '#f6e2b4' });
  }
  function resetTear() {
    var tk = $('#tk-tear');
    tk.classList.remove('is-torn', 'is-ready', 'is-drag');
    var st = $('.tk-stub', tk);
    if (st) st.style.transform = '';
    $('#s-midnight').classList.remove('is-torn');
    $('#ny').classList.remove('is-on');
    lastHide();
    clearFwTimers();
    if (NY.FW.clear) NY.FW.clear();
  }
  async function tear(persist) {
    if (M.mode === 'torn') return;
    M.mode = 'torn';
    lastHide();
    clearFwTimers();
    var tk = $('#tk-tear');
    $('.tk-stub', tk).style.transform = '';
    tk.classList.remove('is-ready', 'is-drag');
    tk.classList.add('is-torn');
    buzz([14, 30, 14]);
    if (persist) { S.torn = true; save(); }
    paintMidnight();
    await sleep(760);
    if (current !== 'midnight') return;
    NY.FW.start(); NY.FW.volley(7);
    capsuleFireworks();
  }
  async function rehearse() {
    if (M.rehearsing || M.mode === 'torn') return;
    M.rehearsing = true;
    resetTear();
    M.offset = TARGET.getTime() - 10000 - Date.now();
    M.mode = 'pre';
    lastHide();
    paintMidnight();
    toast('彩排：最后十秒');
    await sleep(10100);
    if (current !== 'midnight' || !M.rehearsing) { M.rehearsing = false; M.offset = 0; resetTear(); return; }
    M.offset = 0; M.mode = 'ready';
    zeroMoment();
    paintMidnight();
    await sleep(900);
    if (current !== 'midnight' || !M.rehearsing) { M.rehearsing = false; resetTear(); return; }
    await tear(false);
    await sleep(5600);
    if (current !== 'midnight' || !M.rehearsing) { M.rehearsing = false; M.offset = 0; resetTear(); return; }
    NY.FW.stop();
    resetTear();
    M.rehearsing = false;
    M.mode = S.torn ? 'torn' : (Date.now() >= TARGET.getTime() ? 'ready' : 'pre');
    paintMidnight();
    toast('彩排结束。零点见。');
  }
  /* 撕口：票面下沿、票根上沿各一排小锯齿 */
  function teethPath(top) {
    var n = 22, amp = [4, 2, 5, 3, 4, 2, 5, 3], pts = [], i, x, y;
    if (top) {
      pts.push('0 100%', '100% 100%');
      for (i = n; i >= 0; i--) { x = (i / n * 100).toFixed(2) + '%'; y = (i % 2 ? amp[i % amp.length] : 0) + 'px'; pts.push(x + ' ' + y); }
    } else {
      pts.push('0 0', '100% 0');
      for (i = n; i >= 0; i--) { x = (i / n * 100).toFixed(2) + '%'; y = (i % 2 ? 'calc(100% - ' + amp[i % amp.length] + 'px)' : '100%'); pts.push(x + ' ' + y); }
    }
    return 'polygon(' + pts.join(',') + ')';
  }
  function initMidnight() {
    var tk = $('#tk-tear'), stub = null;
    tk.style.setProperty('--clip-main', teethPath(false));
    tk.style.setProperty('--clip-stub', teethPath(true));
    tk.addEventListener('pointerdown', function (e) {
      if (M.mode !== 'ready') return;
      stub = e.target.closest('.tk-stub');
      if (!stub) return;
      e.preventDefault();
      M.dragging = true; M.y0 = e.clientY; M.pull = 0;
      tk.classList.add('is-drag');
      $('#s-midnight').classList.add('is-dragging');
      try { tk.setPointerCapture(e.pointerId); } catch (_) {}
    });
    tk.addEventListener('pointermove', function (e) {
      if (!M.dragging) return;
      var dy = e.clientY - M.y0;
      M.pull = dy > 0 ? dy * 0.6 : dy * 0.12;
      stub.style.transform = 'translateY(' + M.pull.toFixed(1) + 'px) rotate(' + (M.pull * 0.02).toFixed(2) + 'deg)';
    });
    var end = function () {
      if (!M.dragging) return;
      M.dragging = false;
      tk.classList.remove('is-drag');
      $('#s-midnight').classList.remove('is-dragging');
      if (M.pull > 58) tear(true);
      else if (stub) stub.style.transform = '';
    };
    tk.addEventListener('pointerup', end);
    tk.addEventListener('pointercancel', end);
    $('#btn-tear').addEventListener('click', function () { tear(true); });
    $('#btn-rehearse').addEventListener('click', rehearse);
    $('#btn-fw').addEventListener('click', function () { fireworksAgain(); });
    var snd = $('#btn-sound');
    function paintSound() { if (snd) snd.textContent = '声音：' + (NY.Sound.isOn() ? '开' : '关'); }
    paintSound();
    if (snd) snd.addEventListener('click', function () { NY.Sound.setOn(!NY.Sound.isOn()); paintSound(); });
    $('#btn-share2').addEventListener('click', function () { openSheet('把票发给 TA', 'midnight'); });
    $('#s-midnight').addEventListener('pointerdown', function (e) {
      if (M.mode !== 'torn' || e.target.closest('button, .ticket')) return;
      var r = e.currentTarget.getBoundingClientRect();
      NY.FW.tap(e.clientX - r.left, e.clientY - r.top);
    });
  }
  SCENES.midnight = {
    enter: function () {
      M.offset = 0; M.rehearsing = false; M.lastN = 0;
      M.mode = S.torn ? 'torn' : (Date.now() >= TARGET.getTime() ? 'ready' : 'pre');
      paintMidnight();
      clearInterval(M.timer);
      M.timer = setInterval(paintCount, 250);
      wakeOn();
      if (M.mode === 'torn') NY.FW.start();
    },
    leave: function () {
      clearInterval(M.timer); NY.FW.stop(); clearFwTimers(); lastHide(); wakeOff();
      if (M.rehearsing) { M.rehearsing = false; M.offset = 0; resetTear(); paintMidnight(); }
    }
  };

  /* ---------------- 06 票根 ---------------- */
  var cardURL = '', cardSeq = 0;
  function renderCard() {
    if (!hasTicket()) return;
    var n = names(), sc = syncScore(), seq = ++cardSeq;
    var f = (S.f >= 0 && NY.FORTUNES && NY.FORTUNES[S.f]) ? NY.FORTUNES[S.f] : null;
    var info = {
      a: n.a, b: n.b, gate: gateNo(), seat: seat(), serial: serial(), seed: seed(), code: codeText(),
      picks: NY.PICKS.map(function (p, i) { return { label: p.label, value: S.p[i] >= 0 ? p.options[S.p[i]] : '—' }; }),
      stamp: S.gate ? '已检票' : '已出票',
      sync: sc === null ? '' : sc + ' / 3',
      lines: S.opened ? ['a', 'b'].filter(function (k) { return capText(k); }).map(function (k) { return { who: n[k], text: capText(k) }; }) : null,
      fortune: f ? { no: pad2(S.f + 1), lv: f.lv, name: f.name, text: f.text } : null
    };
    fontsReady().then(function () {
      if (seq !== cardSeq) return;
      NY.Ticket.render(info, function (url) {
        if (seq !== cardSeq) return;
        if (cardURL && cardURL.indexOf('blob:') === 0) { try { URL.revokeObjectURL(cardURL); } catch (e) {} }
        cardURL = url; $('#card-img').src = url;
      });
    });
  }

  /* ---------------- 07 新年签（票根站里，十二支签 3D 翻牌） ---------------- */
  var F = { busy: false, timer: 0 };

  function paintFortune() {
    var list = NY.FORTUNES || [], box = $('#f-sticks');
    if (!box.children.length) {
      list.forEach(function (_, i) {
        var b = doc.createElement('button');
        b.type = 'button'; b.className = 'f-stick'; b.dataset.i = i;
        b.setAttribute('aria-label', '抽第 ' + (i + 1) + ' 签');
        b.innerHTML = '<i class="f-stem"></i><span class="mono">' + pad2(i + 1) + '</span>';
        box.appendChild(b);
      });
    }
    var picked = S.f >= 0 && S.f < list.length;
    $$('.f-stick', box).forEach(function (b, i) {
      b.classList.toggle('is-on', picked && i === S.f);
      b.classList.toggle('is-dim', picked && i !== S.f);
      b.setAttribute('aria-pressed', (picked && i === S.f) ? 'true' : 'false');
    });
    var stage = $('#f-stage'), sub = $('#f-sub');
    if (!picked) {
      stage.hidden = true;
      $('#f-card').classList.remove('is-flipped');
      $('#f-redraw').hidden = true;
      $('#f-front-no').textContent = '第 01 签';
      sub.textContent = '十二支签，抽一支带走。';
      return;
    }
    var f = list[S.f];
    $('#f-front-no').textContent = '第 ' + pad2(S.f + 1) + ' 签';
    $('#f-front-big').textContent = '2027';
    $('#f-lv').textContent = f.lv;
    $('#f-name').textContent = f.name;
    $('#f-text').textContent = f.text;
    sub.textContent = '第 ' + pad2(S.f + 1) + ' 签 · ' + f.name + '，已写进票根图。';
    stage.hidden = false;
    $('#f-redraw').hidden = false;
  }
  function drawFortune(i) {
    if (i < 0 || i >= (NY.FORTUNES || []).length) return;
    var changed = S.f !== i;
    S.f = i; save();
    paintFortune();
    var card = $('#f-card');
    card.classList.remove('is-flipped');
    F.busy = true;
    clearTimeout(F.timer);
    /* 先露出签面，再用 3D 翻转翻开签文 */
    F.timer = setTimeout(function () {
      F.busy = false;
      card.classList.add('is-flipped');
      NY.Sound.tick(true); buzz(10);
    }, reduce ? 30 : 480);
    renderCard();
    if (changed) toast('第 ' + pad2(i + 1) + ' 签：' + NY.FORTUNES[i].lv + ' · ' + NY.FORTUNES[i].name);
  }
  function clearFortune() {
    clearTimeout(F.timer); F.busy = false;
    S.f = -1; save();
    paintFortune();
    renderCard();
    toast('签已收回，票根图也换回来了');
  }
  function initFortune() {
    $('#f-sticks').addEventListener('click', function (e) {
      var b = e.target.closest('.f-stick');
      if (!b || F.busy) return;
      drawFortune(+b.dataset.i);
    });
    $('#f-card').addEventListener('click', function () {
      var c = $('#f-card');
      if (!F.busy && !c.classList.contains('is-flipped')) c.classList.add('is-flipped');
    });
    $('#f-redraw').addEventListener('click', clearFortune);
  }

  function initStub() {
    $('#btn-copy').addEventListener('click', function () { openSheet('把票发给 TA', 'stub'); });
    $('#btn-save').addEventListener('click', function () {
      if (!cardURL) return;
      var a = doc.createElement('a');
      a.href = cardURL; a.download = '末班车' + FROM + '-票根.png';
      doc.body.appendChild(a); a.click(); doc.body.removeChild(a);
      toast('已保存到下载');
    });
    $('#btn-again').addEventListener('click', function () { fireworksAgain(); });
    initFortune();
  }
  SCENES.stub = {
    enter: function () {
      var hint = $('#s-stub .hint');
      if (!hasTicket()) {
        $('#s-stub .card').hidden = true; $('#card-empty').hidden = false;
        hint.textContent = '';
        $('#btn-save').hidden = true; $('#btn-copy').hidden = true;
        $('#fortune').hidden = true;
        return;
      }
      $('#s-stub .card').hidden = false; $('#card-empty').hidden = true;
      hint.textContent = '长按图片保存。';
      $('#btn-save').hidden = false; $('#btn-copy').hidden = false;
      $('#fortune').hidden = false;
      paintFortune();
      if (S.f >= 0) $('#f-card').classList.add('is-flipped');
      renderCard();
      NY.FW.start(); NY.FW.volley(4);
    },
    leave: function () { NY.FW.stop(); clearTimeout(F.timer); F.busy = false; }
  };

  /* ---------------- 分享 ---------------- */
  function shareURL(scene) { return location.href.split('#')[0] + '#s=' + scene + '&d=' + enc(payload()); }
  function openSheet(title, scene) {
    $('#sheet-title').textContent = title;
    $('#sheet-url').value = shareURL(scene);
    $('#sheet-native').hidden = !navigator.share;
    $('#sheet').hidden = false;
  }
  function closeSheet() { $('#sheet').hidden = true; }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    return new Promise(function (res, rej) {
      try {
        var ta = doc.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        doc.body.appendChild(ta); ta.select();
        var ok = doc.execCommand('copy');
        doc.body.removeChild(ta);
        ok ? res() : rej(new Error('copy'));
      } catch (e) { rej(e); }
    });
  }
  function initShare() {
    $('#sheet').addEventListener('click', function (e) { if (e.target === $('#sheet')) closeSheet(); });
    $('#sheet-close').addEventListener('click', closeSheet);
    $('#sheet-copy').addEventListener('click', function () {
      copyText($('#sheet-url').value).then(function () {
        toast('已复制，去粘贴给 TA'); closeSheet();
      }, function () {
        var i = $('#sheet-url');
        i.focus(); i.select(); toast('长按上面的链接复制');
      });
    });
    $('#sheet-native').addEventListener('click', function () {
      navigator.share({ title: '末班车 ' + FROM + ' · 双人票', text: '我们的跨年票。', url: $('#sheet-url').value }).catch(function () {});
    });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeSheet();
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('#line li[data-go]')) {
        e.preventDefault(); go(e.target.dataset.go, 'doors');
      }
    });
  }

  /* ---------------- 启动 ---------------- */
  function init() {
    load();
    NY.Sky.init($('#sky'));
    NY.FW.init($('#fw'));
    NY.Clock.init();
    initTicket(); initGate(); initQuiz(); initCapsule(); initMidnight(); initStub(); initShare();
    /* 兜底：任何原因把舞台滚偏，都拉回原点 */
    var appEl = $('#app');
    appEl.addEventListener('scroll', function () { appEl.scrollLeft = 0; appEl.scrollTop = 0; });
    doc.addEventListener('click', function (e) {
      var t = e.target.closest('[data-go]');
      if (t) go(t.dataset.go, t.dataset.via);
    });
    var h = readHash();
    show(SCENES[h.s] ? h.s : 'station');
    syncHash();
    /* 等字体到位再揭幕，最多 1.8 秒；超时就用系统字体先上 */
    Promise.all([fontsReady(), new Promise(function (r) { setTimeout(r, 1800); })]).then(function () {
      doc.documentElement.classList.remove('is-loading');
      $('#boot').classList.add('is-off');
      animateIn($('.scene.is-active'));
    });
    window.addEventListener('hashchange', function () { if (location.hash !== lastHash) location.reload(); });
    doc.addEventListener('visibilitychange', function () {
      if (doc.hidden) return;
      if (current === 'midnight') { paintCount(); if (wake.want) wakeOn(); }
    });
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();
})();
