/* 末班车 2026 · 票面绘制：页面里的小条码 + 可保存的票根图 */
(function () {
  'use strict';
  var NY = (window.NY = window.NY || {});
  var SERIF = '"NYSerif","Songti SC","Noto Serif CJK SC","Source Han Serif SC","STSong",serif';
  var HAND = '"NYHand","Kaiti SC","STKaiti","KaiTi",serif';
  var MONO = 'ui-monospace,"SF Mono","Menlo","Consolas","Roboto Mono",monospace';
  var INK = '#1b1a17', PAPER = '#efe6d3', RED = '#b8402e', TAU = Math.PI * 2;

  function rng(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function barsTo(ctx, x, y, w, h, seed) {
    var r = rng(seed || 1), cx = x;
    ctx.fillStyle = INK;
    while (cx < x + w - 1) {
      var bw = 2 + Math.floor(r() * 5), gap = 2 + Math.floor(r() * 5);
      if (cx + bw > x + w) break;
      ctx.fillRect(cx, y, bw, h);
      cx += bw + gap;
    }
  }
  function fit(ctx, text, size, weight, family, maxW) {
    var s = size;
    ctx.font = weight + ' ' + s + 'px ' + family;
    var w = ctx.measureText(text).width;
    if (w > maxW) { s = Math.max(18, Math.floor(s * maxW / w)); ctx.font = weight + ' ' + s + 'px ' + family; }
    return text;
  }

  NY.Ticket = {
    /* 页面内车票上的小条码 */
    bars: function (canvas, seed) {
      var ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      barsTo(ctx, 0, 0, canvas.width, canvas.height, seed);
    },

    /* 票根图：1080 × 1520，抽了新年签则加高到 1080 × 1760，交给长按保存 */
    render: function (info, cb) {
      var hasF = !!(info.fortune && info.fortune.name);
      var W = 1080, H = hasF ? 1760 : 1520, cv = document.createElement('canvas');
      cv.width = W; cv.height = H;
      var ctx = cv.getContext('2d');
      var r = rng(20261231), i;

      /* 夜色、星星、颗粒 */
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#121921'); g.addColorStop(0.5, '#0d1116'); g.addColorStop(1, '#090c10');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      for (i = 0; i < 130; i++) {
        ctx.fillStyle = 'rgba(233,227,214,' + (0.14 + r() * 0.45).toFixed(2) + ')';
        ctx.fillRect(r() * W, r() * H * 0.28, 2, 2);
      }
      for (i = 0; i < 5200; i++) {
        ctx.fillStyle = 'rgba(233,227,214,' + (r() * 0.05).toFixed(3) + ')';
        ctx.fillRect(r() * W, r() * H, 1.5, 1.5);
      }

      /* 顶栏 */
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = 'rgba(233,227,214,.6)';
      ctx.font = '500 24px ' + MONO; ctx.textAlign = 'left';
      ctx.fillText('LAST TRAIN · 2026', 72, 96);
      ctx.font = '500 26px ' + SERIF; ctx.textAlign = 'right';
      ctx.fillText('双人票', 1008, 96);

      /* 纸 */
      var X = 72, Y = 130, TW = 936, PAD = 46, x0 = X + PAD, x1 = X + TW - PAD, xm = X + TW / 2 + 8;
      ctx.save();
      rr(ctx, X, Y, TW, 1150, 16); ctx.fillStyle = PAPER; ctx.fill(); ctx.clip();
      for (i = 0; i < 3800; i++) {
        ctx.fillStyle = 'rgba(27,26,23,' + (r() * 0.045).toFixed(3) + ')';
        ctx.fillRect(X + r() * TW, Y + r() * 1150, 2, 2);
      }
      ctx.fillStyle = RED; ctx.fillRect(X, Y, TW, 112);
      ctx.fillStyle = PAPER; ctx.textAlign = 'left';
      ctx.font = '500 46px ' + SERIF; ctx.fillText('末班车', x0, Y + 72);
      var tw = ctx.measureText('末班车').width;
      ctx.font = '300 54px ' + SERIF; ctx.fillText('2026', x0 + tw + 16, Y + 72);
      ctx.font = '500 24px ' + MONO; ctx.textAlign = 'right';
      ctx.fillText(info.serial, x1, Y + 68);
      ctx.restore();

      function label(t, x, y, align) {
        ctx.font = '500 22px ' + MONO; ctx.fillStyle = 'rgba(27,26,23,.58)';
        ctx.textAlign = align || 'left'; ctx.fillText(t, x, y);
      }
      function dashed(y) {
        ctx.strokeStyle = 'rgba(27,26,23,.32)'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 6]);
        ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); ctx.setLineDash([]);
      }

      /* 出发 / 到达 */
      label('出发', x0, 300); label('到达', x1, 300, 'right');
      ctx.fillStyle = INK;
      ctx.textAlign = 'left'; ctx.font = '300 64px ' + SERIF; ctx.fillText('12.31', x0, 368);
      ctx.font = '500 30px ' + SERIF; ctx.fillText('23:59', x0, 412);
      ctx.textAlign = 'right'; ctx.font = '300 64px ' + SERIF; ctx.fillText('01.01', x1, 368);
      ctx.font = '500 30px ' + SERIF; ctx.fillText('00:00', x1, 412);
      ctx.strokeStyle = 'rgba(27,26,23,.5)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x0 + 250, 350); ctx.lineTo(x1 - 252, 350); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x1 - 264, 340); ctx.lineTo(x1 - 250, 350); ctx.lineTo(x1 - 264, 360); ctx.stroke();

      /* 乘客 */
      dashed(448);
      label('乘客', x0, 494); label('同行', xm, 494);
      ctx.fillStyle = INK; ctx.textAlign = 'left';
      ctx.fillText(fit(ctx, info.a, 58, 500, SERIF, TW / 2 - PAD - 24), x0, 562);
      ctx.fillText(fit(ctx, info.b, 58, 500, SERIF, TW / 2 - PAD - 24), xm, 562);

      /* 座位 / 检票口 */
      dashed(598);
      label('座位', x0, 644); label('检票口', xm, 644);
      ctx.fillStyle = INK; ctx.font = '500 32px ' + SERIF;
      ctx.fillText('相邻 · ' + info.seat.car + ' 车 ' + info.seat.a + ' / ' + info.seat.b, x0, 690);
      ctx.fillText(info.gate, xm, 690);

      /* 约定 */
      dashed(726);
      for (i = 0; i < info.picks.length; i++) {
        var py = 772 + i * 46;
        label(info.picks[i].label, x0, py);
        ctx.fillStyle = INK; ctx.font = '500 28px ' + SERIF; ctx.textAlign = 'right';
        ctx.fillText(info.picks[i].value, x1, py);
        ctx.textAlign = 'left';
      }

      /* 条码 */
      barsTo(ctx, x0, 894, x1 - x0, 56, info.seed);
      ctx.font = '500 20px ' + MONO; ctx.fillStyle = 'rgba(27,26,23,.62)'; ctx.textAlign = 'center';
      ctx.fillText(info.code, X + TW / 2, 980);

      /* 齿孔 */
      ctx.fillStyle = 'rgba(27,26,23,.32)';
      for (i = x0; i <= x1; i += 14) { ctx.beginPath(); ctx.arc(i, 1010, 3, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#0e1217';
      ctx.beginPath(); ctx.arc(X, 1010, 14, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(X + TW, 1010, 14, 0, TAU); ctx.fill();

      /* 票根两半 */
      ctx.strokeStyle = 'rgba(27,26,23,.3)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 5]);
      ctx.beginPath(); ctx.moveTo(X + TW / 2, 1034); ctx.lineTo(X + TW / 2, 1258); ctx.stroke(); ctx.setLineDash([]);
      [['a', x0, '票根 · 乘客'], ['b', xm, '票根 · 同行']].forEach(function (col) {
        var k = col[0], x = col[1];
        label(col[2], x, 1062);
        ctx.fillStyle = INK; ctx.textAlign = 'left';
        ctx.fillText(fit(ctx, info[k], 46, 500, SERIF, TW / 2 - PAD - 24), x, 1124);
        ctx.font = '500 20px ' + MONO; ctx.fillStyle = 'rgba(27,26,23,.7)';
        ctx.fillText('2027.01.01 00:00 到站', x, 1166);
        ctx.fillText(info.seat.car + ' 车 ' + info.seat[k] + ' 座', x, 1198);
      });

      /* 印章 */
      ctx.save();
      ctx.translate(x1 - 88, 640); ctx.rotate(-0.175);
      ctx.strokeStyle = RED; ctx.fillStyle = RED; ctx.globalAlpha = 0.86;
      ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 76, 0, TAU); ctx.stroke();
      ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, 67, 0, TAU); ctx.stroke();
      ctx.font = '500 34px ' + SERIF; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(info.stamp, 0, 2);
      ctx.restore();

      /* 票下方 */
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#e9e3d6'; ctx.font = '300 44px ' + SERIF;
      ctx.fillText('2026 → 2027', 72, 1362);
      if (info.sync) {
        ctx.textAlign = 'right'; ctx.font = '500 26px ' + MONO; ctx.fillStyle = 'rgba(233,227,214,.72)';
        ctx.fillText('默契 ' + info.sync, 1008, 1358);
      }
      ctx.textAlign = 'left';
      var lines = info.lines && info.lines.length ? info.lines : null;
      if (lines) {
        var ly = 1420;
        lines.forEach(function (ln) {
          ctx.fillStyle = 'rgba(233,227,214,.78)';
          ctx.fillText(fit(ctx, ln.who + '：' + ln.text, 30, 400, HAND, 936), 72, ly);
          ly += 44;
        });
      } else {
        ctx.fillStyle = 'rgba(233,227,214,.7)';
        ctx.fillText(fit(ctx, '末班车不等人，但等你们。', 36, 400, HAND, 936), 72, 1424);
      }

      /* 2027 新年签（抽了签才画进票根图） */
      if (hasF) {
        var FX0 = 72, FY0 = 1512, FW = 936, FH = 196;
        ctx.save();
        rr(ctx, FX0, FY0, FW, FH, 14); ctx.fillStyle = PAPER; ctx.fill(); ctx.clip();
        ctx.fillStyle = RED; ctx.fillRect(FX0, FY0, 8, FH);
        for (i = 0; i < 900; i++) {
          ctx.fillStyle = 'rgba(27,26,23,' + (r() * 0.045).toFixed(3) + ')';
          ctx.fillRect(FX0 + r() * FW, FY0 + r() * FH, 2, 2);
        }
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = RED; ctx.font = '500 26px ' + SERIF;
        ctx.fillText('2027 新年签', FX0 + 34, FY0 + 46);
        ctx.fillStyle = 'rgba(27,26,23,.58)'; ctx.font = '500 20px ' + MONO; ctx.textAlign = 'right';
        ctx.fillText('第 ' + info.fortune.no + ' 签', FX0 + FW - 30, FY0 + 44);
        ctx.strokeStyle = 'rgba(27,26,23,.28)'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 5]);
        ctx.beginPath(); ctx.moveTo(FX0 + 34, FY0 + 62); ctx.lineTo(FX0 + FW - 30, FY0 + 62); ctx.stroke(); ctx.setLineDash([]);
        ctx.textAlign = 'left';
        ctx.fillStyle = INK; ctx.font = '500 40px ' + SERIF;
        ctx.fillText(fit(ctx, info.fortune.name, 40, 500, SERIF, 560), FX0 + 34, FY0 + 118);
        ctx.fillStyle = RED; ctx.font = '500 24px ' + SERIF; ctx.textAlign = 'right';
        ctx.fillText(info.fortune.lv, FX0 + FW - 30, FY0 + 116);
        ctx.textAlign = 'left';
        ctx.fillStyle = 'rgba(27,26,23,.86)';
        ctx.fillText(fit(ctx, info.fortune.text, 29, 400, HAND, FW - 68), FX0 + 34, FY0 + 166);
        ctx.restore();
      }

      ctx.textAlign = 'center'; ctx.font = '500 20px ' + MONO; ctx.fillStyle = 'rgba(233,227,214,.4)';
      ctx.fillText('双人票 · 请妥善保管', W / 2, H - 26);

      if (cv.toBlob) {
        cv.toBlob(function (b) { cb(b ? URL.createObjectURL(b) : cv.toDataURL('image/png'), cv); }, 'image/png');
      } else {
        cb(cv.toDataURL('image/png'), cv);
      }
    }
  };
})();
