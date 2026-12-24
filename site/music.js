'use strict';
/* 正文 5 · 音乐（单画布）：
   前半：先静音一拍半，再把「异象升级」第 53–60 小节的 8 件乐器分轨（Stages-v5/Stems）每小节加一件，第 8 小节 8 件齐奏；
         每件乐器是一圈环，环上画它自己的实时波形。
   衔接：第 9 小节分轨走低通扫频淡出，同时「值班准备」从同一和弦位置淡入；画面上 8 圈环收成一条线，再展开成四条音轨。
   后半：四段战斗配乐按 night-shift-stages.json 的规则过渡——在小节线切换，从（当前小节 mod 4）进入，
         新段 from+(1-from)·sin(πp/2)^1.5、旧段 sin(π(1-p)/2)^1.5，切入最后防线时加 −3 dB 重音。
   之后各页循环播放轻声 BGM（默认「值班准备」，可用 data-bgm 指定）。96 BPM，一小节 2.5 秒。 */
(() => {
  const slide = document.querySelector('.musl');
  const all = [...document.querySelectorAll('.slide')];
  const musicIdx = all.indexOf(slide);
  const BAR = 2.5, BEAT = BAR / 4, CH = ['D', 'G', 'Bm', 'A'];
  const STAGES = [['prep', 16], ['defend', 24], ['escalate', 24], ['final', 16]];
  const LOOP_BARS = { prep: 16, defend: 24, escalate: 24, final: 16, dawn: 22, morning: 16, overtime: 16, takeover: 24 };
  const BGM_VOL = 0.16;

  let ctx, master, analyser;
  const buffers = {};
  function audio() {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain(); analyser = ctx.createAnalyser(); analyser.fftSize = 2048; analyser.smoothingTimeConstant = .7;
      master.connect(analyser); analyser.connect(ctx.destination);
    }
    return ctx;
  }
  window.readDeckAudio = (bins, wave) => {
    if (ctx?.state === 'running') {
      analyser.getFloatFrequencyData(bins);
      analyser.getFloatTimeDomainData(wave);
    } else {
      bins.fill(-Infinity); wave.fill(0);
    }
    return (ctx?.sampleRate || 48000) / (analyser?.fftSize || 2048);
  };
  const load = key => buffers[key] ??= fetch(`audio/${key}.m4a`).then(r => r.arrayBuffer()).then(b => audio().decodeAudioData(b));
  ['prep', 'defend', 'escalate', 'final', 'accent', 'dawn', 'morning', 'takeover', 'battle'].forEach(k => load(k).catch(() => {}));

  function voice(buf, at, offset, loopBars) {
    const s = ctx.createBufferSource(); s.buffer = buf;
    if (loopBars) { s.loop = true; s.loopStart = 0; s.loopEnd = loopBars * BAR; offset %= loopBars * BAR; }
    const g = ctx.createGain(); g.gain.value = 0; s.connect(g); g.connect(master); s.start(at, offset);
    return { s, g };
  }
  function fadeOut(v, secs = .8) {
    if (!v) return;
    const now = ctx.currentTime; v.g.gain.cancelScheduledValues(now); v.g.gain.setValueAtTime(v.g.gain.value, now);
    v.g.gain.linearRampToValueAtTime(0, now + secs); v.s.stop(now + secs + .05);
  }

  function fadeCurve(v, secs) {
    if (!v) return;
    const now = ctx.currentTime, gp = v.g.gain, cur = gp.value;
    gp.cancelAndHoldAtTime ? gp.cancelAndHoldAtTime(now) : gp.cancelScheduledValues(now);
    try { gp.setValueCurveAtTime(Float32Array.from({ length: 64 }, (_, i) => cur * Math.sin(Math.PI / 2 * (1 - i / 63)) ** 1.5), now + .02, secs); }
    catch { gp.setValueAtTime(cur, now + .02); gp.linearRampToValueAtTime(0, now + secs); }
    v.s.stop(now + secs + .1);
  }

  /* ---------- 轻声 BGM ---------- */
  // handoff：刚离开音乐页时记下它的节拍起点，BGM 从同一和弦位置进，两边用一小节交叉淡化
  let bgm = null, wanted = null, handoff = null, sun = null;
  const VOL = { dawn: .22, morning: .30 };
  // 第 9 小节切入，保留四小节铺垫和整个日出段。第 22 小节 Gm 上收画。
  const dawnStart = 8 * BAR, dawnOutro = 21 * BAR;
  window.dawnOutroIn = () => bgm?.key === 'dawn' && ctx.state === 'running'
    ? bgm.t0 + dawnOutro - ctx.currentTime : null;
  const activeBeds = new Set();
  // 用短线段组成淡化曲线，回翻时可在当前音量截断，包括尚在等拍的声部。
  function ramp(v, to, at, duration) {
    const gain = v.g.gain, now = ctx.currentTime, from = gain.value;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(from, now);
    gain.setValueAtTime(from, at);
    for (let i = 1; i <= 24; i++) {
      const t = i / 24, k = to ? Math.sin(t * Math.PI / 2) : Math.cos(t * Math.PI / 2);
      gain.linearRampToValueAtTime((to || from) * k ** 1.5, at + duration * t);
    }
    if (!to) v.s.stop(at + duration);
  }
  async function setBgm(key) {
    if (key === wanted) return;
    wanted = key;
    // 战斗短片放到牛来倒下之后，场上已经是「天亮」
    if (sun && ctx.currentTime >= sun.start - .05) bgm = sun;
    sun = null;
    if (!key || key === 'battle') {
      for (const v of activeBeds) fadeOut(v, .8);
      bgm = null;
      return;
    }
    audio().resume();
    let buf;
    try { buf = await load(key); }
    catch (err) {
      delete buffers[key];
      if (wanted === key) wanted = null;
      console.warn('配乐加载失败', key, err);
      return;
    }
    if (wanted !== key || bgm?.key === key) return;
    // 胶片用约两拍收声，日出留约三拍。旧曲停在拍线上，再起新曲。
    const soon = ctx.currentTime + .04;
    let at = soon;
    for (const old of activeBeds) {
      if (old.start >= soon || old.g.gain.value === 0) {
        old.s.stop(ctx.currentTime);
        continue;
      }
      const beats = key === 'morning' ? 3 : 2;
      const next = Math.ceil((soon - old.t0) / BEAT);
      let stopBeat = next + beats - 1;
      if (old.key === 'dawn') {
        // 在末小节内翻页，最迟在循环点停下。
        const cycle = (LOOP_BARS.dawn - 4) * 4;
        const boundary = 16 + Math.ceil((next - 16) / cycle) * cycle;
        stopBeat = Math.min(stopBeat, boundary);
      }
      const stop = Math.max(soon + .06, old.t0 + stopBeat * BEAT);
      ramp(old, 0, soon, stop - soon);
      at = Math.max(at, stop + .06);
    }
    const off = key === 'dawn' ? dawnStart : handoff && at - handoff.at < 1.5 && key === 'prep'
      ? ((at - handoff.t0) % (4 * BAR) + 4 * BAR) % (4 * BAR) : 0;
    handoff = null;
    const v = voice(buf, at, off, LOOP_BARS[key]);
    // 如继续讲解，沿用游戏日出段的第 5–22 小节循环。
    if (key === 'dawn') v.s.loopStart = 4 * BAR;
    v.key = key;
    v.start = at;
    v.t0 = at - off;
    ramp(v, VOL[key] ?? BGM_VOL, at, at > soon ? BEAT : BAR);
    activeBeds.add(v);
    v.s.onended = () => activeBeds.delete(v);
    bgm = v;
  }
  window.deckBgm = setBgm;

  /* ---------- 战斗短片 ----------
     battle.m4a 由「最后防线」第 5–9、11、12 小节拼成：第 8 小节末拍骤停是牛来冲刺，第 9 小节重拍是撞击（短片 10 秒）。
     17.5 秒牛来倒下，A7 正好解决到 D，战斗曲只剩余音；同一拍「天亮」从安静的开头进来，在总体展示里慢慢长起来，
     日出段（第 13 小节）落在总体展示结束前后。 */
  const sunAt = 17.5;
  window.deckBattle = async film => {
    audio().resume();
    let battle, dawn;
    try { [battle, dawn] = await Promise.all([load('battle'), load('dawn')]); } catch { return; }
    if (wanted !== 'battle' || film.paused || ctx.state !== 'running' || film.currentTime > sunAt - .5) return;
    const at = ctx.currentTime + .05, pos = film.currentTime + .05, turn = at + sunAt - pos;
    const v = voice(battle, at, pos), g = v.g.gain;
    Object.assign(v, { key: 'battle', start: at, t0: at - pos });
    g.setValueAtTime(0, at); g.linearRampToValueAtTime(.42, at + .4);
    const d = voice(dawn, turn, 0, LOOP_BARS.dawn), e = d.g.gain;
    d.s.loopStart = 4 * BAR;
    Object.assign(d, { key: 'dawn', start: turn, t0: turn });
    e.setValueAtTime(0, turn); e.linearRampToValueAtTime(.44, turn + .3);
    e.setValueAtTime(.44, turn + 4 * BAR); e.linearRampToValueAtTime(.26, turn + 12 * BAR);
    for (const x of [v, d]) { activeBeds.add(x); x.s.onended = () => activeBeds.delete(x); }
    bgm = v; sun = d;
  };

  /* ---------- 封面「接班」倒带：从此刻往回放，越倒越快、越来越闷，归于无声（这时还没有音乐） ---------- */
  const reversedBuf = {};
  function reversedOf(key, buf) {
    if (reversedBuf[key]) return reversedBuf[key];
    const r = ctx.createBuffer(buf.numberOfChannels, buf.length, buf.sampleRate);
    for (let c = 0; c < buf.numberOfChannels; c++) { const src = buf.getChannelData(c), dst = r.getChannelData(c), n = src.length; for (let i = 0; i < n; i++) dst[i] = src[n - 1 - i]; }
    return reversedBuf[key] = r;
  }
  load('takeover').then(b => (window.requestIdleCallback ?? setTimeout)(() => reversedOf('takeover', b))).catch(() => {});
  window.deckRewind = dur => {
    const cur = bgm; bgm = null; wanted = null;
    if (!ctx) return;
    const now = ctx.currentTime;
    for (const v of activeBeds) if (v !== cur) fadeOut(v, .3);
    if (!cur || ctx.state !== 'running' || !buffers[cur.key]) { if (cur) fadeOut(cur, .3); return; }
    buffers[cur.key].then(buf => {
      const vol = Math.max(.02, cur.g.gain.value), loop = (LOOP_BARS[cur.key] || 16) * BAR, pos = Math.max(0, now - cur.t0) % loop;
      ramp(cur, 0, now, .06);
      const s = ctx.createBufferSource(); s.buffer = reversedOf(cur.key, buf);
      s.playbackRate.setValueAtTime(.6, now); s.playbackRate.exponentialRampToValueAtTime(1.6, now + dur * .25); s.playbackRate.exponentialRampToValueAtTime(4, now + dur * .85);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.5;
      lp.frequency.setValueAtTime(9000, now); lp.frequency.exponentialRampToValueAtTime(2500, now + dur * .5); lp.frequency.exponentialRampToValueAtTime(300, now + dur);
      const g = ctx.createGain(); g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(vol * 1.5, now + .08);
      g.gain.setValueAtTime(vol * 1.5, now + dur * .45); g.gain.exponentialRampToValueAtTime(.0005, now + dur);
      s.connect(lp); lp.connect(g); g.connect(master);
      s.start(now, Math.max(0, buf.duration - pos)); s.stop(now + dur + .05);
    }).catch(() => {});
  };
  all.forEach((s, i) => {
    // 音乐页之前没有配乐（还没做），只有封面用 data-bgm 放「接班」
    const enter = () => setBgm(i > musicIdx ? (s.dataset.bgm || 'prep') : (s.dataset.bgm || null));
    s.addEventListener('enter', enter);
    if (s.classList.contains('active')) enter();
  });
  // 直接打开 #14 或 #15 时，浏览器可能要等第一次操作才能出声。
  for (const event of ['keydown', 'pointerdown']) addEventListener(event, () => {
    if (wanted && ctx?.state === 'suspended') ctx.resume();
  });

  /* ---------- 音乐页 ---------- */
  const STEMS = [['pad', '铺底合成器', '#7a86b8'], ['ep', '电钢琴', '#7ccfb0'], ['bass', '贝斯', '#8dc7d1'], ['marimba', '马林巴', '#c9a6e8'],
    ['drums', '鼓组', '#efb24a'], ['808', '808 低音', '#ff9b5e'], ['lead', '主旋律', '#ffd58a'], ['chip', '芯片音色', '#ff6b3d']];
  const STAGE = [['prep', '值班准备', '#7ccfb0', null], ['defend', '初次布防', '#8dc7d1', [1, 0, '淡化 1 小节']],
    ['escalate', '异象升级', '#efb24a', [2, .25, '淡化 2 小节 · 从 25% 进']], ['final', '最后防线', '#ff6b3d', [1, .25, '淡化 1 小节 · 加重音']]];
  const LEAD = 1.6, FULL = 8, P2 = 9, SW = 2, END = P2 + 4 * SW; // 小节号相对分轨起点
  const RH = JSON.parse(document.getElementById('rhythmData').textContent);
  const qs = [...slide.querySelectorAll('.musl-qs li')];
  const chordEl = slide.querySelector('.chord'), beatEls = [...slide.querySelectorAll('.beats i')];
  const lbl = slide.querySelector('.count .lbl'), num = slide.querySelector('.count .num');
  const cv = slide.querySelector('.mu-cv'), g = cv.getContext('2d'), W = cv.width, H = cv.height;
  ['stems/pad', 'stems/ep', 'stems/bass', 'stems/marimba', 'stems/drums', 'stems/808', 'stems/lead', 'stems/chip'].forEach(k => load(k).catch(() => {}));

  const curveIn = (n, from) => Float32Array.from({ length: n }, (_, i) => from + (1 - from) * Math.sin(Math.PI / 2 * i / (n - 1)) ** 1.5);
  const curveOut = n => Float32Array.from({ length: n }, (_, i) => Math.sin(Math.PI / 2 * (1 - i / (n - 1))) ** 1.5);
  const clamp = x => Math.max(0, Math.min(1, x)), ease = x => x * x * (3 - 2 * x), lerp = (a, b, k) => a + (b - a) * k;
  const FONT = (s, w = 700) => `${w} ${s}px "Demo Sans","Demo Mono","PingFang SC","Microsoft YaHei",sans-serif`;
  let spec = null, specS = [], voices = [], stemV = [], t0 = null, raf, lastBeat = -9, playing = false, lowpass = null, levels = STEMS.map(() => 0);
  const step = i => qs.forEach((li, k) => li.className = k < i ? 'done' : k === i ? 'on' : '');

  function reset(handing) {
    cancelAnimationFrame(raf); [...voices, ...stemV.map(v => v?.v)].forEach(v => v && (handing ? fadeCurve(v, BAR) : fadeOut(v, .5))); voices = []; stemV = []; t0 = null; lastBeat = -9;
    step(-1); lbl.textContent = '乐器'; num.textContent = '0 / 8'; chordEl.textContent = 'D'; beatEls.forEach(b => b.classList.remove('on'));
    levels = STEMS.map(() => 0); specS = []; peaks = []; parts = []; lastK = -1; switchAt = -9; lastS16 = -1; lastNow = 0; g.clearRect(0, 0, W, H);
  }

  async function play() {
    reset(); playing = true; audio().resume();
    let sb, gb;
    try { [sb, gb] = await Promise.all([Promise.all(STEMS.map(([k]) => load('stems/' + k))), Promise.all([...STAGE.map(([k]) => load(k)), load('accent')])]); } catch { return; }
    if (!playing) return;
    t0 = ctx.currentTime + LEAD;
    const at = bar => t0 + bar * BAR;
    // 分轨：循环 8 小节，第 i 小节打开第 i 件；第 9 小节低通扫频 + 淡出
    lowpass = ctx.createBiquadFilter(); lowpass.type = 'lowpass'; lowpass.Q.value = 2; lowpass.frequency.value = 20000; lowpass.connect(master);
    lowpass.frequency.setValueAtTime(20000, at(P2)); lowpass.frequency.exponentialRampToValueAtTime(260, at(P2) + BAR);
    stemV = STEMS.map((_, i) => {
      const s = ctx.createBufferSource(); s.buffer = sb[i]; s.loop = true; s.loopEnd = 8 * BAR;
      const gn = ctx.createGain(); gn.gain.value = 0; s.connect(gn); gn.connect(lowpass); s.start(t0, 0);
      const an = ctx.createAnalyser(); an.fftSize = 1024; gn.connect(an);
      gn.gain.setValueAtTime(0, at(i)); gn.gain.linearRampToValueAtTime(.62, at(i) + .05);
      gn.gain.setValueCurveAtTime(curveOut(64).map(x => x * .62), at(P2), BAR); s.stop(at(P2) + BAR + .1);
      return { v: { s, g: gn }, an, buf: new Float32Array(1024) };
    });
    // 四段战斗配乐：从全曲的（小节 mod 4）位置进，和弦对得上
    STAGE.forEach(([key, , , fade], k) => {
      const bar = P2 + k * SW, start = at(bar);
      const [n, from] = fade ?? [1, 0];
      const v = voice(gb[k], start, (bar % 4) * BAR, LOOP_BARS[key]);
      v.g.gain.setValueCurveAtTime(curveIn(64, from), start, n * BAR);
      if (k < 3) { const [nn] = STAGE[k + 1][3]; const end = at(bar + SW); v.g.gain.setValueCurveAtTime(curveOut(64), end, nn * BAR); v.s.stop(end + nn * BAR + .1); }
      else { v.g.gain.setValueAtTime(1, at(END)); v.g.gain.linearRampToValueAtTime(.45, at(END) + 3); }
      voices.push(v);
    });
    const acc = voice(gb[4], at(P2 + 3 * SW), 0); acc.g.gain.value = 10 ** (-3 / 20); voices.push(acc);
    raf = requestAnimationFrame(frame);
  }

  /* ---------- 画面 ---------- */
  const CX = 400, CY = 340, R0 = 92, DR = 31;
  const LX = 820, LY = 40, LH = 78;           // 右侧乐器表
  const TL = 190, TR = W - 10, LT = 130, LANE = 92, LG = 8, SPY = 536, SPH = 154; // 后半：音轨区
  const bx = b => TL + (b - P2) / (END - P2) * (TR - TL);

  function level(i) {
    const sv = stemV[i]; if (!sv) return 0;
    sv.an.getFloatTimeDomainData(sv.buf); let r = 0; for (const x of sv.buf) r += x * x; return Math.sqrt(r / sv.buf.length);
  }
  function ring(i, rad, alpha, pulse) {
    const sv = stemV[i], [, , c] = STEMS[i], N = 160;
    g.save(); g.globalAlpha = alpha; g.strokeStyle = c; g.lineWidth = 4; g.shadowColor = c; g.shadowBlur = 14;
    g.beginPath();
    for (let j = 0; j <= N; j++) {
      const a = j / N * Math.PI * 2 - Math.PI / 2, smp = sv ? sv.buf[Math.floor(j / N * 900) % 1024] : 0;
      const rr = rad * pulse + smp * 70;
      j ? g.lineTo(CX + Math.cos(a) * rr, CY + Math.sin(a) * rr) : g.moveTo(CX + Math.cos(a) * rr, CY + Math.sin(a) * rr);
    }
    g.stroke(); g.restore();
  }

  function drawPart1(b, beatPhase) {
    const out = ease(clamp((b - (P2 - .35)) / .7));         // 收拢
    const pulse = 1 + .025 * Math.max(0, 1 - beatPhase * 3);
    // 静音：一条平线在呼吸
    if (b < .4) {
      const a = 1 - clamp(b / .4);
      g.save(); g.globalAlpha = .9 * a; g.strokeStyle = '#55688a'; g.lineWidth = 4; g.beginPath();
      for (let x = -260; x <= 260; x += 4) { const y = CY + Math.sin(x / 18 + performance.now() / 300) * 1.5; x === -260 ? g.moveTo(CX + x, y) : g.lineTo(CX + x, y); }
      g.stroke(); g.restore();
    }
    STEMS.forEach(([, name, c], i) => {
      if (b < i) return;
      const k = clamp((b - i) / .25), grow = ease(k), lv = level(i); levels[i] = lerp(levels[i], lv, .3);
      const rad = lerp(R0 + i * DR, 40, out) * (i === 0 && b < .4 ? lerp(.2, 1, grow) : lerp(.6, 1, grow));
      ring(i, rad, (1 - out * .6) * (i === 0 && b < .4 ? grow : 1), pulse);
      // 入场冲击波
      if (b - i < .5) { const w = (b - i) / .5; g.save(); g.globalAlpha = (1 - w) * .8; g.strokeStyle = c; g.lineWidth = 10 * (1 - w) + 2; g.beginPath(); g.arc(CX, CY, R0 + i * DR + w * 160, 0, 7); g.stroke(); g.restore(); }
    });
    // 8 件齐了：一圈白光
    if (b >= FULL - .02 && b < FULL + .6) { const w = (b - FULL) / .6; g.save(); g.globalAlpha = (1 - w) * .7; g.fillStyle = '#fff'; g.beginPath(); g.arc(CX, CY, R0 + 7 * DR + 20, 0, 7); g.fill(); g.restore(); }
    // 右侧乐器表
    STEMS.forEach(([, name, c], i) => {
      if (b < i) return;
      const y = LY + i * LH, d = b - i, fade = 1 - out;
      const pop = ease(clamp(d / .18)), txt = ease(clamp((d - .08) / .3)), sweep = clamp(d / .45);
      g.save(); g.globalAlpha = fade;
      // 整行亮一下：一条色带从左向右展开再淡掉
      if (sweep < 1) { g.globalAlpha = fade * (1 - sweep) * .3; g.fillStyle = c; g.fillRect(LX - 12, y + 8, 410 * ease(Math.min(1, sweep * 2.2)), 46); g.globalAlpha = fade; }
      // 色块弹出
      const sz = 34 * (pop < 1 ? 1 + Math.sin(pop * Math.PI) * .6 : 1) * pop;
      g.fillStyle = c; g.shadowColor = c; g.shadowBlur = 16 * (1 - txt) + 4; g.fillRect(LX + 17 - sz / 2, y + 31 - sz / 2, sz, sz); g.shadowBlur = 0;
      // 名字从左滑入
      g.globalAlpha = fade * txt; g.font = FONT(32); g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#e8ebf2';
      g.fillText(name, LX + 52 + (1 - txt) * -24, y + 31);
      const w = Math.min(130, levels[i] * 700); g.fillStyle = c; g.globalAlpha = fade * .85 * txt; g.fillRect(LX + 250, y + 22, w, 18);
      g.restore();
    });
  }

  function gainAt(k, b) { // b：相对后半起点的小节
    const startB = k * SW, [n, from] = STAGE[k][3] ?? [1, 0];
    if (b < startB) return 0;
    let v = b < startB + n ? from + (1 - from) * Math.sin(Math.PI / 2 * (b - startB) / n) ** 1.5 : 1;
    if (k < 3) { const endB = startB + SW, nn = STAGE[k + 1][3][0]; if (b >= endB) v *= b < endB + nn ? Math.sin(Math.PI / 2 * (1 - (b - endB) / nn)) ** 1.5 : 0; }
    return v;
  }

  /* 后半的动效状态：粒子、换段冲击、频谱峰值 */
  let parts = [], lastK = -1, switchAt = -9, lastS16 = -1, peaks = [], lastNow = 0;
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  function drawPart2(b, beatPhase) {
    const now = performance.now(), dt = Math.min(.05, (now - (lastNow || now)) / 1000); lastNow = now;
    const open = ease(clamp((b - (P2 - .1)) / .45)), unfold = ease(clamp((b - (P2 + .25)) / .6));
    const rel = b - P2, k = Math.max(0, Math.min(3, Math.floor(rel / SW)));
    const half = lerp(0, (TR - TL) / 2 + 90, open), mid = (TL + TR) / 2 - 45;
    if (unfold < 1) { g.save(); g.globalAlpha = 1 - unfold; g.strokeStyle = '#fff'; g.lineWidth = 4; g.shadowColor = '#efb24a'; g.shadowBlur = 20; g.beginPath(); g.moveTo(mid - half, CY); g.lineTo(mid + half, CY); g.stroke(); g.restore(); }
    if (unfold <= 0) return;
    if (k !== lastK && rel >= 0) { if (lastK >= 0) switchAt = now; lastK = k; }
    const sw = clamp((now - switchAt) / 900);          // 换段冲击 0→1
    const kick = Math.max(0, 1 - beatPhase * 2.5);     // 每拍一下
    // 频谱数据与当前混色
    const fb = spec || (spec = new Uint8Array(analyser.frequencyBinCount)); analyser.getByteFrequencyData(fb);
    const NB = 64, wts = STAGE.map((_, i) => gainAt(i, Math.max(0, rel))), sum = wts.reduce((a, v) => a + v, 0) || 1;
    const mix = [0, 1, 2].map(ch => STAGE.reduce((a, st, i) => a + hex(st[2])[ch] * wts[i], 0) / sum).map(Math.round);
    const scol = `rgb(${mix})`, scolA = a => `rgba(${mix},${a})`;
    let energy = 0;
    for (let j = 0; j < NB; j++) {
      const lo = Math.floor(2 * 350 ** (j / NB)), hi = Math.max(lo + 1, Math.floor(2 * 350 ** ((j + 1) / NB)));
      let v = 0; for (let q = lo; q < Math.min(hi, fb.length); q++) v = Math.max(v, fb[q]);
      const tgt = Math.min(1, (v / 255) ** 1.3 * 1.5); specS[j] = Math.max(tgt, (specS[j] ?? 0) - dt * 2.2);
      peaks[j] = Math.max(specS[j], (peaks[j] ?? 0) - dt * .7); energy += specS[j];
    }
    energy /= NB;
    const laneH = 4 * (LANE + LG) - LG, cy = LT + laneH / 2;
    g.save(); g.globalAlpha = unfold;

    // ① 背景：一张大号镜像频谱，铺在音轨后面，随音乐呼吸
    const bw = (TR - TL) / NB;
    g.save(); g.globalAlpha = unfold * (.09 + kick * .05);
    for (let j = 0; j < NB; j++) {
      const h = specS[j] * laneH * .55; if (h < 2) continue;
      const gr = g.createLinearGradient(0, cy - h, 0, cy + h); gr.addColorStop(0, scolA(0)); gr.addColorStop(.5, scol); gr.addColorStop(1, scolA(0));
      g.fillStyle = gr; g.fillRect(TL + j * bw + 3, cy - h, bw - 6, h * 2);
    }
    g.restore();

    // 当前阶段大字：换段时从大到小砸下来，带色块扫过
    const [, name, colr, fade] = STAGE[k];
    g.save(); g.textBaseline = 'middle'; g.textAlign = 'left';
    const sc = 1 + (1 - ease(sw)) * .5; g.translate(0, 52); g.scale(sc, sc);
    g.globalAlpha = unfold * (.35 + .65 * ease(Math.min(1, sw * 2.5)));
    g.font = FONT(58); g.fillStyle = colr; g.shadowColor = colr; g.shadowBlur = 16 * (1 - sw); g.fillText(name, 0, 0);
    const nameW = g.measureText(name).width; g.restore();
    if (fade && rel >= k * SW && rel < k * SW + fade[0] + .6) {
      const tIn = ease(clamp((rel - k * SW) / .3));
      g.save(); g.globalAlpha = unfold * tIn; g.font = FONT(30); g.textBaseline = 'middle'; g.fillStyle = '#e8ebf2';
      g.fillText(fade[2], nameW * 1 + 30 + (1 - tIn) * 30, 56); g.restore();
    }

    // 小节线
    for (let bb = P2; bb <= END; bb++) {
      const x = bx(bb); g.strokeStyle = (bb - P2) % 2 ? '#2d394f' : '#55688a'; g.lineWidth = (bb - P2) % 2 ? 1 : 3;
      g.beginPath(); g.moveTo(x, LT - 12); g.lineTo(x, LT + laneH); g.stroke();
    }

    // ② 四条音轨
    const s16now = Math.floor(rel * 16);
    STAGE.forEach(([key, nm, c], i) => {
      const top = LT + i * (LANE + LG) + lerp(140, 0, ease(clamp(unfold * 1.4 - i * .12))), bot = top + LANE;
      const act = i === k, gNow = wts[i];
      g.globalAlpha = unfold;
      g.fillStyle = act ? `rgba(${hex(c)},${.08 + kick * .1})` : '#141a26'; g.fillRect(TL, top, TR - TL, LANE);
      if (act) { g.fillStyle = '#161d2b'; g.globalAlpha = unfold * .6; g.fillRect(TL, top, TR - TL, LANE); g.globalAlpha = unfold; }
      g.font = FONT(28); g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillStyle = gNow > .05 ? c : '#5a6478';
      g.fillText(nm, TL - 18, top + LANE / 2);
      // 音量包络：已播部分高亮
      const path = () => { g.beginPath(); g.moveTo(TL, bot); for (let j = 0; j <= 320; j++) { const bb = j / 40; g.lineTo(bx(P2 + bb), bot - gainAt(i, bb) * (LANE - 12)); } g.lineTo(TR, bot); g.closePath(); };
      g.save(); path(); g.clip();
      g.fillStyle = `rgba(${hex(c)},.12)`; g.fillRect(TL, top, TR - TL, LANE);
      const px = bx(P2 + Math.max(0, Math.min(8, rel)));
      const gr = g.createLinearGradient(TL, 0, px, 0); gr.addColorStop(0, `rgba(${hex(c)},.25)`); gr.addColorStop(1, `rgba(${hex(c)},.6)`);
      g.fillStyle = gr; g.fillRect(TL, top, px - TL, LANE); g.restore();
      g.strokeStyle = c; g.lineWidth = 3; g.beginPath();
      for (let j = 0; j <= 320; j++) { const bb = j / 40, y = bot - gainAt(i, bb) * (LANE - 12); j ? g.lineTo(bx(P2 + bb), y) : g.moveTo(bx(P2 + bb), y); }
      g.stroke(); g.shadowBlur = 0;
      // 节奏格：刚被播放头扫过的音符炸亮
      const R = RH[key], stepW = (TR - TL) / ((END - P2) * 16);
      for (let s = 0; s < (END - P2) * 16; s++) {
        const bb = s / 16, gv = gainAt(i, bb); if (gv < .05) continue;
        const lo = R.low[s % 16], hi = R.high[s % 16], x = TL + s * stepW + 1, ago = rel - bb, played = ago >= 0;
        const hot = played && ago < .25 ? 1 - ago / .25 : 0;
        g.globalAlpha = unfold * (played ? .55 + .45 * hot : .22) * Math.max(.35, gv);
        if (lo >= .15) { const h = (16 + lo * 24) * (1 + hot * .5); g.fillStyle = hot > 0 ? '#fff' : c; g.fillRect(x, bot - 5 - h, stepW - 2, h); }
        if (hi >= .15) { g.fillStyle = hot > 0 ? c : '#cfd6e4'; g.fillRect(x, top + 8, stepW - 2, 6 + hi * 8 + hot * 6); }
      }
      g.globalAlpha = unfold;
      if (act) { g.strokeStyle = c; g.lineWidth = 3; g.shadowColor = c; g.shadowBlur = 5 + kick * 4; g.strokeRect(TL + 1.5, top + 1.5, TR - TL - 3, LANE - 3); g.shadowBlur = 0; }
      // 新的一步刚打到：从音符位置喷出粒子
      if (s16now !== lastS16 && s16now >= 0 && gNow > .2) {
        const lo = R.low[((s16now % 16) + 16) % 16];
        if (lo >= .15) for (let q = 0; q < 3 + lo * 6; q++) parts.push({ x: bx(P2 + s16now / 16), y: bot - 20, vx: (Math.random() - .3) * 160, vy: -120 - Math.random() * 260 * lo, life: 1, c });
      }
    });
    lastS16 = s16now;

    // 换段：一道色带从左扫到右 + 小节线闪光
    if (sw < 1 && switchAt > 0) {
      const xs = bx(P2 + k * SW);
      g.save(); g.globalAlpha = unfold * (1 - sw) * .9; g.fillStyle = colr; g.shadowColor = colr; g.shadowBlur = 14;
      g.fillRect(xs - 4, LT - 20, 8, laneH + 40); g.restore();
      g.save(); g.globalAlpha = unfold * (1 - sw) * .12; g.fillStyle = colr; g.fillRect(TL, LT, (TR - TL) * ease(Math.min(1, sw * 1.8)), laneH); g.restore();
    }
    // 重音：最后防线入场时整屏一震、橙色冲击
    const ab = rel - 3 * SW;
    if (ab >= 0 && ab < .6) { const w = ab / .6; g.save(); g.globalAlpha = (1 - w) * .5 * unfold; g.strokeStyle = '#ff6b3d'; g.lineWidth = 16 * (1 - w) + 2; g.strokeRect(TL - w * 30, LT - w * 30, TR - TL + w * 60, laneH + w * 60); g.restore(); }

    // ③ 底部频谱：占满整宽，低频在中间、向两边对称展开，上下镜像，带峰值帽和节拍辉光
    {
      const cx = W / 2, base = SPY + SPH * .5, half = SPH * .5 - 6, nb = NB, bwS = (W / 2) / nb;
      const glow = g.createRadialGradient(cx, base, 0, cx, base, W * .55);
      glow.addColorStop(0, scolA(.03 + energy * .08)); glow.addColorStop(1, scolA(0));
      g.fillStyle = glow; g.fillRect(0, SPY - 20, W, SPH + 40);
      for (let j = 0; j < nb; j++) {
        const v = specS[j], h = v * half, w = bwS - 3, pk = peaks[j] * half;
        const lightness = 1 - j / nb;
        for (const dir of [-1, 1]) {
          const x = cx + dir * (j * bwS + 1.5) - (dir < 0 ? w : 0);
          g.shadowColor = scol; g.shadowBlur = 3 + kick * 3;
          const gu = g.createLinearGradient(0, base - h, 0, base);
          gu.addColorStop(0, lightness > .8 ? '#fff' : scol); gu.addColorStop(.35, scol); gu.addColorStop(1, scolA(.35));
          g.fillStyle = gu; g.fillRect(x, base - h, w, h);
          g.shadowBlur = 0;
          const gd = g.createLinearGradient(0, base, 0, base + h * .7);
          gd.addColorStop(0, scolA(.45)); gd.addColorStop(1, scolA(0));
          g.fillStyle = gd; g.fillRect(x, base + 2, w, h * .7);
          g.fillStyle = '#fff'; g.globalAlpha = unfold * Math.min(1, .4 + peaks[j]); g.fillRect(x, base - pk - 6, w, 3); g.globalAlpha = unfold;
        }
      }
      const ln = g.createLinearGradient(0, 0, W, 0); ln.addColorStop(0, scolA(0)); ln.addColorStop(.5, '#fff'); ln.addColorStop(1, scolA(0));
      g.fillStyle = ln; g.fillRect(0, base, W, 2);
    }

    // 粒子
    for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 520 * dt; p.life -= dt * 1.6; }
    parts = parts.filter(p => p.life > 0);
    for (const p of parts) { g.globalAlpha = unfold * p.life; g.fillStyle = p.c; g.fillRect(p.x - 3, p.y - 3, 6, 6); }
    g.globalAlpha = unfold;

    // 播放头：带一段拖尾光
    const px = bx(Math.min(END, Math.max(P2, b)));
    const tr = g.createLinearGradient(px - 120, 0, px, 0); tr.addColorStop(0, 'rgba(255,255,255,0)'); tr.addColorStop(1, `rgba(255,255,255,${.08 + energy * .1})`);
    g.fillStyle = tr; g.fillRect(px - 120, LT - 20, 120, laneH + 28);
    g.strokeStyle = '#fff'; g.lineWidth = 4; g.shadowColor = '#fff'; g.shadowBlur = 6;
    g.beginPath(); g.moveTo(px, LT - 20); g.lineTo(px, LT + laneH + 8); g.stroke();
    g.restore();
  }

  function frame() {
    raf = requestAnimationFrame(frame);
    const tm = ctx.currentTime - t0, b = tm / BAR;
    const beat = Math.floor(tm / BEAT), bar = Math.floor(b);
    if (tm >= 0 && beat !== lastBeat) { lastBeat = beat; beatEls.forEach((el, i) => el.classList.toggle('on', i === beat % 4)); chordEl.textContent = CH[((bar % 4) + 4) % 4]; }
    const beatPhase = tm >= 0 ? (tm / BEAT) % 1 : 1;
    g.clearRect(0, 0, W, H);
    if (b < P2 + .4) drawPart1(b, beatPhase);
    if (b >= P2 - .1) drawPart2(b, beatPhase);
    if (b < P2) { step(0); lbl.textContent = '乐器'; num.textContent = `${b < 0 ? 0 : Math.min(8, bar + 1)} / 8`; }
    else {
      const k = Math.min(3, Math.floor((b - P2) / SW));
      step(b >= END ? 3 : b >= P2 + SW ? 2 : 1); lbl.textContent = '阶段'; num.textContent = `${k + 1} / 4`;
    }
  }

  slide.addEventListener('enter', play);
  slide.addEventListener('leave', () => {
    playing = false;
    if (t0 != null && ctx) handoff = { t0, at: ctx.currentTime };
    reset(true);
  });
  if (slide.classList.contains('active')) play();
})();
