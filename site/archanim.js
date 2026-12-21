'use strict';
/* 正文 6 · 代码架构：
   ① 代码地图（方块面积 = 行数）→ 每块按职责归位成三层：表现 / 规则 / 平台，依赖箭头全部指向规则引擎，规则引擎不 import Phaser；
   ② 一帧：输入进规则引擎，update(state, dt) 吐出事件，画面、界面、剧情、声音各自接住；
   ③ 规则引擎复制出四份，分别驱动主线关卡、临时加班（free/run.js）、成就判定（story/award-events.js 读事件）和测试。
   行数为 2026-12-18 git ls-files 统计的 src/ 下非测试 .js/.css；事件名取自 src/core/state.js 的真实事件类型；
   src/core 不引用 Phaser（state.js 文件头注明，可直接 node --test）。 */
(() => {
  const slide = document.querySelector('.archsl');
  const qs = [...slide.querySelectorAll('.archsl-qs li')];
  const box = slide.querySelector('.ar-blocks'), wires = slide.querySelector('.ar-wires'), pills = slide.querySelector('.ar-pills');
  const ins = [...slide.querySelectorAll('.ar-ins div')], usesBox = slide.querySelector('.ar-uses');
  const MODS = [
    ['free', '临时加班', 'free/', 6683, '#c9a6e8'], ['ui', '界面', 'ui/', 3808, '#8dc7d1'], ['story', '剧情', 'story/', 3291, '#f7d995'],
    ['site', '网站与工具', 'src/*.js', 3093, '#97a3ba'], ['core', '规则引擎', 'core/', 2761, '#efb24a'], ['account', '账号与云存档', 'account/', 1491, '#7a86b8'],
    ['audio', '声音', 'audio/', 1387, '#ff9b5e'], ['scenes', '画面', 'scenes/', 1369, '#7ccfb0'], ['loading', '加载', 'loading/', 224, '#55688a'],
  ];
  // 分层后的位置（.ar-main 坐标）
  const TOPW = 257, LAYER = {
    scenes: [140, 20, TOPW, 150], ui: [413, 20, TOPW, 150], story: [686, 20, TOPW, 150], audio: [959, 20, TOPW, 150],
    core: [418, 300, 380, 220], free: [840, 300, 376, 220],
    account: [140, 640, 348, 130], site: [504, 640, 348, 130], loading: [868, 640, 348, 130],
  };
  const CORE_UP = [418, 40, 380, 220];
  const mid = k => LAYER[k][0] + LAYER[k][2] / 2;
  const EVENTS = [['shot', ['scenes', 'audio']], ['enemyKilled', ['scenes', 'audio', 'story']], ['alertShown', ['ui', 'story']], ['shot', ['scenes', 'audio']],
    ['stoneSmashed', ['scenes', 'audio']], ['subsidy', ['ui']], ['enemyLeaked', ['ui', 'audio']], ['burstStarted', ['scenes', 'audio']],
    ['guardFallen', ['scenes']], ['stolen', ['ui']], ['enemyKilled', ['scenes', 'audio', 'story']]];
  const USES = [['主线关卡', '二餐 · 思源湖', 2, ' 岗'], ['临时加班', '每夜随机生成', 7, ' 夜'], ['成就判定', '读事件解锁', 26, ' 个'], ['自动化测试', 'node --test', 558, ' ✓']];

  /* 正方化树图：第一眼看到的代码地图 */
  function squarify(items, x, y, w, h) {
    const total = items.reduce((s, it) => s + it.v, 0), scale = w * h / total, out = [];
    let rest = items.map(it => ({ ...it, a: it.v * scale }));
    while (rest.length) {
      const side = Math.min(w, h); let row = [], best = Infinity;
      for (const it of rest) {
        const r = [...row, it], s = r.reduce((a, b) => a + b.a, 0);
        const worst = Math.max(...r.map(q => Math.max(side * side * q.a / (s * s), s * s / (side * side * q.a))));
        if (worst > best) break; row = r; best = worst;
      }
      const s = row.reduce((a, b) => a + b.a, 0), thick = s / side; let off = 0;
      for (const it of row) {
        const len = it.a / thick;
        out.push(w >= h ? { ...it, x, y: y + off, w: thick, h: len } : { ...it, x: x + off, y, w: len, h: thick });
        off += len;
      }
      if (w >= h) { x += thick; w -= thick; } else { y += thick; h -= thick; }
      rest = rest.slice(row.length);
    }
    return out;
  }
  const rects = squarify(MODS.map(([k, name, dir, v, c]) => ({ k, name, dir, v, c })), 0, 0, 1216, 790);
  const blocks = Object.fromEntries(rects.map(r => {
    const el = document.createElement('div');
    el.className = 'ab' + (r.k === 'core' ? ' core' : '') + (r.w * r.h < 30000 ? ' tiny' : '');
    el.style.setProperty('--c', r.c);
    el.innerHTML = `<b>${r.name}</b><span class="dir">${r.dir}</span><span class="n">${r.v} 行</span>`
      + (r.k === 'core' ? '<code>update(state, dt)</code><span class="fr"></span>' : '');
    box.appendChild(el); return [r.k, { el, r }];
  }));
  const frEl = blocks.core.el.querySelector('.fr');

  /* 连线：表现层 → 规则引擎、临时加班 → 规则引擎；规则引擎 → Phaser 被拦下；规则引擎 → 四个使用方 */
  const NS = 'http://www.w3.org/2000/svg';
  wires.innerHTML = `<defs><marker id="arArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="#8a97b0"/></marker></defs>`;
  const path = (d, cls, arrow = true) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('class', cls); if (arrow) p.setAttribute('marker-end', 'url(#arArrow)'); wires.appendChild(p); return p; };
  const deps = [['scenes', 470], ['ui', 560], ['story', 656], ['audio', 746]].map(([k, x2]) => path(`M${mid(k)} 172 C ${mid(k)} 238, ${x2} 236, ${x2} 296`, 'dep'));
  deps.push(path('M840 410 H 804', 'dep'));
  const no = path('M418 330 C 300 330, 200 260, 200 176', 'no', false);
  const xg = document.createElementNS(NS, 'g'); xg.setAttribute('class', 'x');
  xg.innerHTML = '<path d="M252 271 l26 26 M278 271 l-26 26" style="stroke:#ff6b3d;stroke-width:8;stroke-dasharray:none;opacity:1;animation:none"/><text x="150" y="344">不 import Phaser</text>';
  wires.appendChild(xg);
  const useW = [143, 453, 763, 1073].map(x => path(`M608 262 C 608 400, ${x} 380, ${x} 516`, 'use', false));

  usesBox.innerHTML = USES.map(([t, f]) => `<div class="u"><b>${t}</b><span class="big">0</span><code>${f}</code></div>`).join('');
  const useEls = [...usesBox.children];

  let timers = [], loops = [], raf;
  const at = (s, fn) => timers.push(setTimeout(fn, s * 1000));
  const step = i => qs.forEach((li, k) => li.className = k < i ? 'done' : k === i ? 'on' : '');
  const place = (el, [x, y, w, h]) => Object.assign(el.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
  const ping = el => { el.classList.add('ping'); setTimeout(() => el.classList.remove('ping'), 220); };

  function shoot(text, from, to, color, dur, onEnd) {
    const el = document.createElement('i'); el.textContent = text; el.style.setProperty('--c', color); pills.appendChild(el);
    const w = el.offsetWidth / 2;
    el.animate([{ transform: `translate(${from[0] - w}px, ${from[1]}px) scale(.6)`, opacity: 0 }, { opacity: 1, offset: .15 },
      { transform: `translate(${to[0] - w}px, ${to[1]}px) scale(1)`, opacity: 1, offset: .85 }, { transform: `translate(${to[0] - w}px, ${to[1]}px) scale(1)`, opacity: 0 }],
    { duration: dur, easing: 'cubic-bezier(.3,0,.3,1)' }).onfinish = () => { el.remove(); onEnd?.(); };
  }

  function beat() {
    let n = 0, frame = 0;
    const t0 = performance.now();
    const tick = now => { raf = requestAnimationFrame(tick); frEl.textContent = `第 ${Math.floor((now - t0) / 1000 * 60)} 帧`; };
    raf = requestAnimationFrame(tick);
    loops.push(setInterval(() => {
      const i = frame++ % 3, y = 300 + i * 74 + 14;
      ping(ins[i]);
      shoot('▶', [372, y], [414, 396], '#e8ebf2', 420);
    }, 700));
    loops.push(setInterval(() => {
      const [name, targets] = EVENTS[n++ % EVENTS.length], core = blocks.core.el;
      core.classList.remove('pulse'); void core.offsetWidth; core.classList.add('pulse');
      targets.forEach((k, j) => setTimeout(() => shoot(name, [608, 272], [mid(k), 178], blocks[k].r.c, 720, () => ping(blocks[k].el)), j * 70));
    }, 640));
  }

  function countUp(el, to, unit) {
    const t0 = performance.now(), dur = to > 50 ? 1500 : 700;
    const run = now => { const k = Math.min(1, (now - t0) / dur); el.textContent = Math.round(to * k * (2 - k)) + unit; if (k < 1) requestAnimationFrame(run); };
    requestAnimationFrame(run);
  }
  function reuse() {
    slide.classList.add('reuse'); slide.classList.remove('beat');
    loops.forEach(clearInterval); loops = []; cancelAnimationFrame(raf);
    place(blocks.core.el, CORE_UP);
    at(.9, () => useW.forEach(p => p.classList.add('on')));
    useEls.forEach((u, i) => at(1 + i * .28, () => {
      const g = document.createElement('div'); g.className = 'ghost'; pills.appendChild(g);
      const x = i * (286 + 24);
      g.animate([{ transform: `translate(${CORE_UP[0]}px, ${CORE_UP[1]}px)`, width: CORE_UP[2] + 'px', height: CORE_UP[3] + 'px', opacity: .9 },
        { transform: `translate(${x}px, 520px)`, width: '286px', height: '220px', opacity: .2 }], { duration: 600, easing: 'cubic-bezier(.5,0,.2,1)' })
        .onfinish = () => { g.remove(); u.classList.add('in', 'hit'); setTimeout(() => u.classList.remove('hit'), 300); countUp(u.querySelector('.big'), USES[i][2], USES[i][3]); };
    }));
  }

  function setLayeredInstant() {
    slide.classList.add('layered');
    slide.classList.remove('beat', 'reuse');
    no.classList.remove('on'); xg.classList.remove('on');
    Object.entries(blocks).forEach(([k, b]) => {
      b.el.classList.add('in');
      b.el.classList.remove('dim', 'ping', 'pulse');
      place(b.el, LAYER[k]);
    });
    deps.forEach(p => p.classList.add('on'));
    useW.forEach(p => p.classList.remove('on'));
    useEls.forEach(u => { u.classList.remove('in', 'hit'); u.querySelector('.big').textContent = '0'; });
  }

  function goStage(k) {
    stop(); step(k); pills.innerHTML = '';
    if (k === 0) {
      slide.classList.remove('layered', 'beat', 'reuse');
      [...wires.querySelectorAll('path')].forEach(p => p.classList.remove('on')); xg.classList.remove('on');
      useEls.forEach(u => { u.classList.remove('in', 'hit'); u.querySelector('.big').textContent = '0'; });
      Object.values(blocks).forEach(({ el, r }) => { el.classList.remove('in', 'dim', 'ping', 'pulse'); place(el, [r.x, r.y, r.w, r.h]); });
      Object.values(blocks).sort((a, b) => b.r.v - a.r.v).forEach((b, i) => at(.2 + i * .1, () => b.el.classList.add('in')));
      at(2.1, () => { slide.classList.add('layered'); Object.entries(blocks).forEach(([key, b]) => place(b.el, LAYER[key])); });
      deps.forEach((p, i) => at(3.1 + i * .12, () => p.classList.add('on')));
      at(3.9, () => no.classList.add('on'));
      at(4.35, () => xg.classList.add('on'));
      return;
    }
    if (k === 1) {
      setLayeredInstant();
      slide.classList.add('beat');
      ['free', 'account', 'site', 'loading'].forEach(key => blocks[key].el.classList.add('dim'));
      beat();
      return;
    }
    if (k === 2) {
      setLayeredInstant();
      ['free', 'account', 'site', 'loading'].forEach(key => blocks[key].el.classList.add('dim'));
      reuse();
      at(3.2, () => step(3));
    }
  }
  function stop() { timers.forEach(clearTimeout); timers = []; loops.forEach(clearInterval); loops = []; cancelAnimationFrame(raf); raf = null; }
  slide.addEventListener('step', e => goStage(e.detail));
  slide.addEventListener('leave', stop);
  if (slide.classList.contains('active')) goStage(Number(slide.dataset.k || 0));
})();
