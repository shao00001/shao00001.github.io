/* 末班车 2026 · 动效引擎：星空与雪、烟花、站台钟 */
(function () {
  'use strict';
  var NY = (window.NY = window.NY || {});
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ---------------- 星空 + 雪 ---------------- */
  NY.Sky = {
    init: function (canvas) {
      var c = canvas, ctx = c.getContext('2d');
      var w = 0, h = 0, dpr = 1, stars = [], flakes = [], raf = 0, last = 0;
      var TAU = Math.PI * 2;

      function resize() {
        dpr = Math.min(2, window.devicePixelRatio || 1);
        w = c.clientWidth; h = c.clientHeight;
        c.width = Math.max(1, Math.round(w * dpr)); c.height = Math.max(1, Math.round(h * dpr));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        seed();
      }
      function seed() {
        var i, n = Math.round(Math.min(130, (w * h) / 5200));
        stars = [];
        for (i = 0; i < n; i++) {
          stars.push({
            x: Math.random() * w, y: Math.random() * h * 0.74,
            r: Math.random() < 0.1 ? 1.5 : 1,
            a: 0.22 + Math.random() * 0.5,
            s: 0.4 + Math.random() * 1.5, p: Math.random() * TAU
          });
        }
        flakes = [];
        n = reduce ? 0 : Math.round(Math.min(52, w / 7));
        for (i = 0; i < n; i++) {
          flakes.push({
            x: Math.random() * w, y: Math.random() * h,
            r: 0.7 + Math.random() * 1.5, v: 0.22 + Math.random() * 0.5,
            d: Math.random() * TAU, a: 0.12 + Math.random() * 0.3, sw: 0.25 + Math.random() * 0.5
          });
        }
      }
      function frame(t) {
        var dt = Math.min(48, t - last || 16); last = t;
        var i, s, f;
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = '#e9e3d6';
        for (i = 0; i < stars.length; i++) {
          s = stars[i];
          ctx.globalAlpha = s.a * (0.62 + 0.38 * Math.sin(t * 0.001 * s.s + s.p));
          ctx.fillRect(s.x, s.y, s.r, s.r);
        }
        ctx.fillStyle = '#ffffff';
        for (i = 0; i < flakes.length; i++) {
          f = flakes[i];
          f.y += f.v * dt * 0.06;
          f.x += Math.sin(t * 0.0008 + f.d) * f.sw * dt * 0.02;
          if (f.y > h + 4) { f.y = -4; f.x = Math.random() * w; }
          if (f.x > w + 4) f.x = -4; else if (f.x < -4) f.x = w + 4;
          ctx.globalAlpha = f.a;
          ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, TAU); ctx.fill();
        }
        ctx.globalAlpha = 1;
        raf = requestAnimationFrame(frame);
      }

      resize();
      window.addEventListener('resize', resize);
      window.addEventListener('orientationchange', function () { setTimeout(resize, 200); });
      if (!reduce) raf = requestAnimationFrame(frame); else { last = 0; frame(0); }
      return { resize: resize };
    }
  };

  /* ---------------- 烟花 ---------------- */
  NY.FW = (function () {
    var c, ctx, w = 0, h = 0, dpr = 1;
    var shells = [], parts = [], flashes = [];
    var raf = 0, last = 0, on = false, nextAuto = 0;
    var TAU = Math.PI * 2;
    var PAL = ['#f2c879', '#d9533b', '#cfe3ee', '#f6e2b4', '#e8a45a'];
    var PAPER = ['#f6e2b4', '#efe6d3', '#e8a45a', '#d9533b', '#cfe3ee', '#f2c879'];
    var MAX_PARTS = 1400; // 粒子总量上限，防泄漏

    function rgba(hex, a) {
      var n = parseInt(hex.slice(1), 16);
      return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a.toFixed(3) + ')';
    }
    function resize() {
      if (!c) return;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = c.clientWidth; h = c.clientHeight;
      c.width = Math.max(1, Math.round(w * dpr)); c.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    // 归一化外部参数：shape / color / text / confetti
    function normOpts(opts) {
      opts = opts || {};
      var shape = opts.shape === 'heart' || opts.shape === 'ring' ? opts.shape : 'burst';
      var color = opts.color || PAL[Math.floor(Math.random() * PAL.length)];
      return { shape: shape, color: color, text: opts.text || '', confetti: !!opts.confetti };
    }
    // 按花型给出初始速度：burst 球形散射 / heart 心形曲线 / ring 圆环均匀分布
    function shapeVel(shape, i, n) {
      var t, ang, sp, hx, hy, k;
      if (shape === 'ring') {
        ang = (i / n) * TAU;
        sp = 2.4 + Math.random() * 0.6; // 圆环速度 2.4–3.0
        return { vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp };
      }
      if (shape === 'heart') {
        t = (i / n) * TAU;
        hx = 16 * Math.pow(Math.sin(t), 3);
        hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        k = (2.2 + Math.random() * 1.0) / 16; // 按半径归一化后乘速度系数 2.2–3.2
        return {
          vx: hx * k + (Math.random() - 0.5) * 0.15,
          vy: hy * k + (Math.random() - 0.5) * 0.15
        };
      }
      ang = Math.random() * TAU;
      sp = Math.random() < 0.22 ? 1.2 + Math.random() * 1.8 : 2 + Math.random() * 2.8;
      return { vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp };
    }
    function paperColor() { return PAPER[Math.floor(Math.random() * PAPER.length)]; }
    // 提取非空白字符，上限 40 字；reduced-motion 下隔字取一半，仍保证可见
    function extractChars(text) {
      var raw = String(text || '');
      var out = [], i, ch, j, half;
      for (i = 0; i < raw.length; i++) {
        ch = raw.charAt(i);
        if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '\u3000') continue;
        out.push(ch);
      }
      if (out.length > 40) out.length = 40;
      if (reduce) {
        half = [];
        for (j = 0; j < out.length; j += 2) half.push(out[j]);
        out = half;
      }
      return out;
    }
    // 生成一枚彩纸粒子（小矩形，带旋转、飘落、横向摆动）
    function pushPaper(x, y, shape) {
      var vel = shapeVel(shape, Math.floor(Math.random() * 64), 64);
      parts.push({
        type: 'paper',
        x: x, y: y, vx: vel.vx * 0.7, vy: vel.vy * 0.7 - 0.4,
        w: 3 + Math.random() * 4, h: 2 + Math.random() * 3,
        rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 0.2,
        a: 1, d: 0.008 + Math.random() * 0.006,
        sw: Math.random() * TAU, swAmp: 0.3 + Math.random() * 0.4,
        c: paperColor()
      });
    }
    // 在 (x, y) 处炸开：普通火花 / 文字粒子 / 彩纸粒子
    function spawnBurst(x, y, opts) {
      var i, n, vel, chars, cn, size, life;
      flashes.push({ x: x, y: y, r: 8, a: 0.5, c: opts.color });

      // 普通火花（reduced-motion 下数量减少）
      n = reduce ? 26 : 54 + Math.round(Math.random() * 38);
      for (i = 0; i < n; i++) {
        vel = shapeVel(opts.shape, i, n);
        parts.push({
          type: 'spark',
          x: x, y: y, px: x, py: y, qx: x, qy: y,
          vx: vel.vx, vy: vel.vy,
          a: 1, d: 0.013 + Math.random() * 0.013,
          c: Math.random() < 0.28 ? '#f6e2b4' : opts.color,
          w: 0.8 + Math.random() * 1
        });
      }

      chars = extractChars(opts.text);
      if (chars.length) {
        // 文字粒子：沿所选花型轨迹炸开，缓缓散落淡出
        for (i = 0; i < chars.length; i++) {
          vel = shapeVel(opts.shape, i, chars.length);
          size = 15 + Math.random() * 7; // 字号 15–22px
          life = (2.2 + Math.random() * 0.8) * 60; // 寿命约 2.2–3s
          parts.push({
            type: 'char', ch: chars[i],
            x: x, y: y, vx: vel.vx * 0.9, vy: vel.vy * 0.9,
            rot: (Math.random() - 0.5) * 0.4, vr: (Math.random() - 0.5) * 0.02,
            size: size,
            font: '500 ' + size + 'px "NYSerif","Songti SC","SimSun",serif',
            a: 1, d: 1 / life,
            c: Math.random() < 0.5 ? '#f6e2b4' : paperColor()
          });
        }
        // 文字烟花额外配一批彩纸
        cn = reduce ? 15 + Math.round(Math.random() * 5) : 40 + Math.round(Math.random() * 20);
        for (i = 0; i < cn; i++) pushPaper(x, y, opts.shape);
      } else if (opts.confetti) {
        // 仅彩纸，无文字
        cn = reduce ? 15 + Math.round(Math.random() * 5) : 40 + Math.round(Math.random() * 20);
        for (i = 0; i < cn; i++) pushPaper(x, y, opts.shape);
      }

      if (parts.length > MAX_PARTS) parts.splice(0, parts.length - MAX_PARTS);
    }
    // 动画循环未在跑时自行启动 rAF
    function ensureLoop() { if (!raf && c) raf = requestAnimationFrame(frame); }

    function frame(t) {
      var dt = Math.min(40, t - last || 16); last = t;
      var k = dt / 16.7, i, p, s, f, g, dr, al;
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      for (i = flashes.length - 1; i >= 0; i--) {
        f = flashes[i]; f.a -= 0.032 * k; f.r += 5 * k;
        if (f.a <= 0) { flashes.splice(i, 1); continue; }
        g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 4);
        g.addColorStop(0, rgba(f.c, f.a * 0.5)); g.addColorStop(1, rgba(f.c, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * 4, 0, TAU); ctx.fill();
      }
      for (i = shells.length - 1; i >= 0; i--) {
        s = shells[i];
        s.x += s.vx * k; s.y += s.vy * k; s.vy += 0.12 * k;
        ctx.strokeStyle = rgba(s.opts.color, 0.85); ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx * 2.4, s.y - s.vy * 2.4 + 4); ctx.stroke();
        if (s.vy >= -1.3 || s.y <= s.ty) { spawnBurst(s.x, s.y, s.opts); shells.splice(i, 1); }
      }

      // 粒子更新：spark 火花 / paper 彩纸 / char 文字
      dr = Math.pow(0.982, k);
      for (i = parts.length - 1; i >= 0; i--) {
        p = parts[i];
        if (p.type === 'spark') {
          p.qx = p.px; p.qy = p.py; p.px = p.x; p.py = p.y;
          p.x += p.vx * k; p.y += p.vy * k; p.vy += 0.05 * k;
          p.vx *= dr; p.vy *= dr; p.a -= p.d * k;
        } else if (p.type === 'paper') {
          p.x += p.vx * k; p.y += p.vy * k;
          p.vy += 0.04 * k; p.vx *= dr; p.vy *= dr;
          p.x += Math.sin(p.sw) * p.swAmp * 0.15 * k; p.sw += 0.05 * k;
          p.rot += p.vr * k; p.a -= p.d * k;
        } else {
          p.x += p.vx * k; p.y += p.vy * k;
          p.vy += 0.02 * k; p.vx *= dr; p.vy *= dr; // 文字下落更慢，留足阅读时间
          p.rot += p.vr * k; p.a -= p.d * k;
        }
        if (p.a <= 0) { parts.splice(i, 1); continue; }
      }

      // 火花：lighter 混合短线段
      for (i = 0; i < parts.length; i++) {
        p = parts[i];
        if (p.type !== 'spark') continue;
        al = p.a < 0.3 ? p.a * (0.55 + 0.45 * Math.random()) : p.a;
        ctx.strokeStyle = rgba(p.c, al * 0.45); ctx.lineWidth = p.w * 0.7;
        ctx.beginPath(); ctx.moveTo(p.qx, p.qy); ctx.lineTo(p.px, p.py); ctx.stroke();
        ctx.strokeStyle = rgba(p.c, al); ctx.lineWidth = p.w;
        ctx.beginPath(); ctx.moveTo(p.px, p.py); ctx.lineTo(p.x, p.y); ctx.stroke();
      }

      // 彩纸 / 文字：source-over
      ctx.globalCompositeOperation = 'source-over';
      for (i = 0; i < parts.length; i++) {
        p = parts[i];
        if (p.type === 'spark') continue;
        if (p.type === 'paper') {
          ctx.save();
          ctx.translate(p.x, p.y); ctx.rotate(p.rot);
          ctx.globalAlpha = p.a; ctx.fillStyle = p.c;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore();
        } else {
          ctx.save();
          ctx.translate(p.x, p.y); ctx.rotate(p.rot);
          ctx.globalAlpha = p.a; ctx.fillStyle = p.c;
          ctx.font = p.font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(p.ch, 0, 0);
          ctx.restore();
        }
      }
      ctx.globalAlpha = 1;

      if (on && t > nextAuto) {
        launch(w * (0.14 + Math.random() * 0.72), h * (0.06 + Math.random() * 0.13));
        nextAuto = t + 1100 + Math.random() * 1700;
      }
      if (!on && !shells.length && !parts.length && !flashes.length) { raf = 0; return; }
      raf = requestAnimationFrame(frame);
    }
    function launch(x, y, opts) {
      if (!c) return;
      opts = normOpts(opts);
      shells.push({
        x: x + (Math.random() - 0.5) * 30, y: h + 8, tx: x, ty: y,
        vx: (Math.random() - 0.5) * 0.7, vy: -(8.6 + Math.random() * 2.6),
        opts: opts
      });
      if (!raf) raf = requestAnimationFrame(frame);
    }

    return {
      init: function (canvas) {
        c = canvas; ctx = c.getContext('2d');
        resize();
        window.addEventListener('resize', resize);
        window.addEventListener('orientationchange', function () { setTimeout(resize, 200); });
      },
      start: function () { on = true; nextAuto = performance.now() + 3200; if (!raf && c) raf = requestAnimationFrame(frame); },
      stop: function () { on = false; },
      tap: function (x, y) { launch(x, Math.max(h * 0.06, Math.min(h * 0.2, y))); },
      volley: function (n) {
        n = n || 7;
        for (var i = 0; i < n; i++) {
          (function (i) {
            setTimeout(function () {
              var r = Math.random();
              var shape = r < 0.4 ? 'burst' : r < 0.7 ? 'heart' : 'ring'; // 40% burst / 30% heart / 30% ring
              launch(w * (0.1 + Math.random() * 0.8), h * (0.06 + Math.random() * 0.14), normOpts({ shape: shape }));
            }, i * 250 + Math.random() * 130);
          })(i);
        }
      },
      // 立即在画布坐标 (x, y) 炸开；opts: { shape, color, text, confetti }
      burst: function (x, y, opts) {
        if (!c) return;
        spawnBurst(x, y, normOpts(opts));
        ensureLoop();
      },
      // 从底部发射一枚礼花弹到 (x, y)，顶点后按 opts 炸开；opts 随弹体保存
      shoot: function (x, y, opts) {
        if (!c) return;
        launch(x, y, normOpts(opts));
      },
      // 清空 shells / parts / flashes，取消并重置 raf（不强改 on 标志）
      clear: function () {
        shells = []; parts = []; flashes = [];
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
        last = 0;
        // 停掉 rAF 后把画布也擦干净，避免彩排结束后留下定格的一帧
        if (ctx) {
          ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
          ctx.clearRect(0, 0, w, h);
        }
      }
    };
  })();

  /* ---------------- 站台钟 ---------------- */
  NY.Clock = {
    init: function () {
      var h = document.getElementById('ck-h'), m = document.getElementById('ck-m'), s = document.getElementById('ck-s');
      if (!h || !m || !s) return;
      var sec = 0;
      function tick() {
        var d = new Date();
        var ss = d.getSeconds(), mm = d.getMinutes() + ss / 60, hh = (d.getHours() % 12) + mm / 60;
        sec += 6; /* 累加，避免 354° → 0° 回转 */
        s.style.transform = 'rotate(' + sec + 'deg)';
        m.style.transform = 'rotate(' + (mm * 6).toFixed(2) + 'deg)';
        h.style.transform = 'rotate(' + (hh * 30).toFixed(2) + 'deg)';
      }
      tick();
      setInterval(tick, 1000);
    }
  };
})();
