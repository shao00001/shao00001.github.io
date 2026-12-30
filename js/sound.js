/* 末班车 2026 · 声音：倒计时滴答与零点钟声（纯 WebAudio 合成，不加载任何音频文件） */
(function () {
  'use strict';
  var NY = (window.NY = window.NY || {});
  var doc = document;
  var ctx = null, master = null, on = true, broken = false;

  try { on = localStorage.getItem('lasttrain2026.snd') !== '0'; } catch (e) {}

  /* 第一次用户手势时创建/唤醒 AudioContext，满足浏览器自动播放策略 */
  function ensure() {
    if (!on || broken) return null;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { broken = true; return null; }
    if (!ctx) {
      try {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.5;
        master.connect(ctx.destination);
      } catch (e) { broken = true; ctx = null; return null; }
    }
    if (ctx.state === 'suspended' && ctx.resume) { try { ctx.resume(); } catch (e) {} }
    return ctx;
  }

  /* 一个带指数包络的振荡器音 */
  function voice(c, type, f0, f1, at, peak, attack, decay) {
    var o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + decay * 0.8);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + attack + decay + 0.06);
  }

  NY.Sound = {
    unlock: function () { ensure(); },
    isOn: function () { return on; },
    setOn: function (v) {
      on = !!v;
      try { localStorage.setItem('lasttrain2026.snd', on ? '1' : '0'); } catch (e) {}
      if (on) ensure();
      else if (ctx && ctx.state === 'running' && ctx.suspend) { try { ctx.suspend(); } catch (e) {} }
      return on;
    },
    /* 最后一秒一声：木鱼感的短促滴答；最后三秒更亮更重 */
    tick: function (strong) {
      var c = ensure();
      if (!c) return;
      voice(c, 'triangle', strong ? 1320 : 1040, strong ? 700 : 760, 0, strong ? 0.28 : 0.16, 0.004, 0.09);
      if (strong) voice(c, 'sine', 2640, 1980, 0.004, 0.08, 0.003, 0.06);
    },
    /* 零点钟声：一组泛音叠成的钟，加两声高音收尾 */
    bell: function () {
      var c = ensure();
      if (!c) return;
      var base = 261.63, i;
      var ratios = [0.5, 1, 1.2, 1.5, 2, 2.5, 3, 4.02];
      var amps = [0.32, 0.42, 0.2, 0.18, 0.14, 0.09, 0.07, 0.04];
      var decs = [3.6, 3.2, 2.6, 2.1, 1.7, 1.2, 0.9, 0.6];
      for (i = 0; i < ratios.length; i++) voice(c, 'sine', base * ratios[i], 0, 0, amps[i], 0.012, decs[i]);
      voice(c, 'sine', base * 1.003, 0, 0.004, 0.16, 0.01, 2.4);
      voice(c, 'sine', 1046.5, 0, 0.16, 0.1, 0.01, 1.4);
      voice(c, 'sine', 1318.5, 0, 0.3, 0.07, 0.01, 1.2);
    }
  };

  /* 任意一次点击/按键后解锁音频（真机 iOS Safari 需要手势内 resume） */
  var once = function () {
    ensure();
    doc.removeEventListener('pointerdown', once, true);
    doc.removeEventListener('keydown', once, true);
  };
  doc.addEventListener('pointerdown', once, true);
  doc.addEventListener('keydown', once, true);
})();