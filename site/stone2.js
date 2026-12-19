'use strict';
/* 正文 8 · 石墩（二餐）：复现 src/core/state.js 的 toggleBarrier 检查顺序——
   （游戏里这些检查在同一帧内完成；演示时先让敌人停住，逐项展示。）
   暂放 → 每个入口到守护点跑 A*（routesFromGates）→ 场上每个动态寻路的敌人从当前位置再跑一遍（changedRoutes）→ 任一失败就拒绝。
   地图数据来自 src/maps/dining-hall.json（data.js 的 MAP_DH）；成图按 campus-art.json 的 shift 右移半格。 */
(() => {
  const slide = document.querySelector('.stsl');
  const M = window.MAP_DH, C = M.columns, CELL = 90;
  const cv = slide.querySelector('canvas'), g = cv.getContext('2d');
  const qs = [...slide.querySelectorAll('.stsl-qs li')];
  const adj = new Map(M.roads.map(t => [t, []]));
  for (const [a, b] of M.edges) { adj.get(a).push(b); adj.get(b).push(a); }
  for (const v of adj.values()) v.sort((a, b) => a - b);
  const cx = t => (t % C + .5) * CELL, cy = t => (Math.floor(t / C) + .5) * CELL;
  const GOAL = M.screens[0].tile, GATES = M.gates;
  const STONE = 56, BAD = 27; // 56：二餐北侧路口；27：致远学院门口唯一的出路
  const sheet = new Image(); sheet.src = 'img/units.png';
  const ART = window.UNIT_ART;

  function astar(start, barriers) {
    const h = t => Math.hypot(cx(t) - cx(GOAL), cy(t) - cy(GOAL)) / CELL;
    const G = new Map([[start, 0]]), prev = new Map(), closed = new Set(), order = [];
    let open = [start];
    while (open.length) {
      let best, bs = Infinity;
      for (const t of open) { const f = G.get(t) + h(t); if (f < bs - 1e-9 || (Math.abs(f - bs) < 1e-9 && t < best)) { bs = f; best = t; } }
      open = open.filter(t => t !== best); closed.add(best); order.push(best);
      if (best === GOAL) { const p = [GOAL]; while (p[0] !== start) p.unshift(prev.get(p[0])); return { path: p, order }; }
      for (const n of adj.get(best)) {
        if (barriers.has(n)) continue;
        const ng = G.get(best) + 1; if (closed.has(n) || ng >= (G.get(n) ?? Infinity)) continue;
        G.set(n, ng); prev.set(n, best); if (!open.includes(n)) open.push(n);
      }
    }
    return { path: null, order };
  }

  /* ---------- 状态 ---------- */
  let S, timers = [], raf, last;
  const at = (s, fn) => timers.push(setTimeout(fn, s * 1000));
  const step = (i, bad) => qs.forEach((li, k) => li.className = k < i ? 'done' : k === i ? (bad ? 'bad' : 'on') : '');
  const pop = t => { const k = Math.min(1, (performance.now() - t) / 260); return k < 1 ? 1 + Math.sin(k * Math.PI) * .5 : 1; };

  function walkerAlong(unit, gate, offset) {
    const path = astar(gate.tile, S.stones).path;
    return { unit, gate, path, d: offset, check: null };
  }
  function tileOf(w) { return w.path[Math.min(w.path.length - 1, Math.round(w.d))]; }

  /* ---------- 绘制 ---------- */
  function draw(now) {
    raf = requestAnimationFrame(draw);
    const dt = Math.min(.05, (now - (last ?? now)) / 1000); last = now;
    g.clearRect(0, 0, 1170, 810);
    g.fillStyle = 'rgba(7,10,17,.22)'; g.fillRect(0, 0, 1170, 810);
    // 扫描中的 A* 区域
    for (const sc of S.scans) {
      const n = Math.min(sc.order.length, Math.floor((now - sc.t0) / 45));
      g.fillStyle = sc.fail ? 'rgba(255,107,61,.45)' : 'rgba(124,207,176,.42)';
      for (let i = 0; i < n; i++) { const t = sc.order[i]; g.fillRect(t % C * CELL + 4, Math.floor(t / C) * CELL + 4, CELL - 8, CELL - 8); }
    }
    // 入口路线
    for (const r of S.routes) if (r.path) path(r.path, r.color, 10, now, r.alpha ?? .9);
    // 石墩：已确认的实心；暂放的半透明 + 金色虚线框 + 问号（还在检查）
    for (const st of S.stones) if (S.tent?.tile !== st) stone(st, 1);
    for (const tt of [S.tent, S.ghost]) {
      if (!tt) continue;
      tt.k = Math.min(1, tt.k + dt * 3.5);
      const shake = tt.x ? Math.sin(now / 30) * 8 * Math.max(0, 1 - (now - tt.xT) / 600) : 0;
      g.save(); g.translate(shake, -(tt.up ?? 0) * 160); g.globalAlpha = .6 * (1 - (tt.up ?? 0));
      stone(tt.tile, tt.k); g.globalAlpha = 1 - (tt.up ?? 0);
      const [x, y, w] = cell(tt.tile, 6);
      g.setLineDash([12, 8]); g.lineDashOffset = -now / 30; g.strokeStyle = tt.x ? '#ff6b3d' : '#ffd58a'; g.lineWidth = 5; g.strokeRect(x, y, w, w); g.setLineDash([]);
      if (tt.x) { g.strokeStyle = '#ff6b3d'; g.lineWidth = 12; g.beginPath(); g.moveTo(x + 10, y + 10); g.lineTo(x + w - 10, y + w - 10); g.moveTo(x + w - 10, y + 10); g.lineTo(x + 10, y + w - 10); g.stroke(); }
      else if (tt.k >= 1) { const b = 1 + .1 * Math.sin(now / 150); g.fillStyle = '#ffd58a'; g.beginPath(); g.arc(x + w, y, 20 * b, 0, 7); g.fill(); g.fillStyle = '#0e131e'; g.font = '900 28px "PingFang SC",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', x + w, y + 1); }
      g.restore();
    }
    // 确认放下：落地冲击圈
    if (S.impact) { const k = (now - S.impact.t0) / 600; if (k < 1) { g.strokeStyle = `rgba(255,213,138,${1 - k})`; g.lineWidth = 8 * (1 - k) + 2; g.beginPath(); g.arc(cx(S.impact.tile), cy(S.impact.tile), 40 + k * 110, 0, 7); g.stroke(); } }
    // 敌人
    for (const w of S.walkers) {
      if (!w.path) continue;
      w.d += dt * (S.paused ? 0 : 1.1);
      if (w.d >= w.path.length - 1) { const nw = walkerAlong(w.unit, w.gate, 0); w.path = nw.path; w.d = 0; }
      const i = Math.floor(w.d), f = w.d - i, a = w.path[i], b = w.path[Math.min(i + 1, w.path.length - 1)];
      const x = cx(a) + (cx(b) - cx(a)) * f, y = cy(a) + (cy(b) - cy(a)) * f;
      if (w.check === 'scan') {
        g.strokeStyle = '#ffd58a'; g.lineWidth = 6; g.beginPath(); g.arc(x, y, 50 + 4 * Math.sin(now / 120), 0, 7); g.stroke();
        g.save(); g.translate(x, y); g.rotate(now / 260); g.fillStyle = 'rgba(255,213,138,.25)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 54, 0, 1.1); g.closePath(); g.fill(); g.restore();
      }
      if (w.okT) badge(x + 34, y - 74, true, pop(w.okT));
      if (w.turnT && now - w.turnT < 1400) uturn(x, y - 86, 1 - (now - w.turnT) / 1400);
      const fr = ART.units[w.unit].frames, n = Math.floor(now / 170) % 2 ? fr.walk : fr.walk2;
      const sx = n % 8 * 64, sy = Math.floor(n / 8) * 64, s = CELL * 1.15;
      // 走竖直路段时沿用上一次水平朝向。
      if (cx(b) !== cx(a)) w.flip = mirrorUnit(w.unit, cx(b) - cx(a));
      g.imageSmoothingEnabled = false; g.save(); g.translate(x, y);
      if (w.flip) g.scale(-1, 1);
      g.drawImage(sheet, sx, sy, 64, 64, -s / 2, -s * .78, s, s); g.restore();
    }
    // 标签
    for (const gt of GATES) tag(gt.tile, gt.name, '#efb24a', S.gateMark?.[gt.tile]);
    tag(GOAL, '二餐 · 守护点', '#7ccfb0', null, true);
  }
  function badge(x, y, ok, s = 1) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.fillStyle = ok ? '#7bd88f' : '#ff6b3d'; g.beginPath(); g.arc(0, 0, 22, 0, 7); g.fill(); g.strokeStyle = '#0e131e'; g.lineWidth = 3; g.stroke();
    g.strokeStyle = '#0e131e'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath();
    if (ok) { g.moveTo(-10, 1); g.lineTo(-3, 9); g.lineTo(11, -8); } else { g.moveTo(-8, -8); g.lineTo(8, 8); g.moveTo(8, -8); g.lineTo(-8, 8); }
    g.stroke(); g.restore();
  }
  function uturn(x, y, a) {
    g.save(); g.globalAlpha = Math.min(1, a * 2); g.strokeStyle = '#ffd58a'; g.lineWidth = 7; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x + 16, y + 14); g.lineTo(x + 16, y - 2); g.arc(x, y - 2, 16, 0, Math.PI, true); g.lineTo(x - 16, y + 10); g.stroke();
    g.fillStyle = '#ffd58a'; g.beginPath(); g.moveTo(x - 27, y + 6); g.lineTo(x - 5, y + 6); g.lineTo(x - 16, y + 22); g.closePath(); g.fill(); g.restore();
  }
  function cell(t, inset) { return [t % C * CELL + inset, Math.floor(t / C) * CELL + inset, CELL - inset * 2]; }
  function path(p, color, w, now, alpha) {
    g.save(); g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.setLineDash([20, 14]); g.lineDashOffset = -now / 25;
    g.beginPath(); p.forEach((t, i) => i ? g.lineTo(cx(t), cy(t)) : g.moveTo(cx(t), cy(t))); g.stroke(); g.restore();
  }
  function stone(t, k) {
    const [x, y0, w] = cell(t, 14), y = y0 - (1 - k) * 120;
    g.fillStyle = '#5c564f'; g.fillRect(x, y + 10, w, w - 10);
    g.fillStyle = '#b9afa3'; g.fillRect(x, y, w, w - 16);
    g.fillStyle = '#d8d0c4'; g.fillRect(x + 8, y + 8, w * .45, 10);
    g.strokeStyle = '#2a2622'; g.lineWidth = 4; g.strokeRect(x, y, w, w);
  }
  function tag(t, text, color, mark, below) {
    g.font = '800 30px "PingFang SC","Microsoft YaHei",sans-serif';
    const w = g.measureText(text).width + 24; let x = cx(t) - w / 2, y = cy(t) - CELL / 2 - 46;
    x = Math.max(6, Math.min(1170 - w - 6 - (mark ? 50 : 0), x)); if (y < 6 || below) y = cy(t) + CELL / 2 + 6;
    g.fillStyle = mark?.v === 'bad' ? '#ff6b3d' : color; g.fillRect(x, y, w, 42);
    g.fillStyle = '#0e131e'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(text, x + 12, y + 22);
    if (mark) badge(x + w + 28, y + 21, mark.v === 'ok', pop(mark.t));
  }

  /* ---------- 剧本：不用文字提示，全靠画面 ---------- */
  function play() {
    stop(); step(-1);
    S = { stones: new Set(), scans: [], routes: [], walkers: [], gateMark: {} };
    S.routes = GATES.map(gt => ({ path: astar(gt.tile, S.stones).path, color: '#ff6b3d' }));
    S.walkers = [walkerAlong('deadline', GATES[0], 2.2), walkerAlong('scholar', GATES[1], 1)];
    last = undefined; raf = requestAnimationFrame(draw);
    const mark = (tile, v) => { S.gateMark[tile] = { v, t: performance.now() }; };
    // ① 暂放：半透明石墩落下，带问号
    at(1.6, () => { step(0); S.paused = true; S.stones.add(STONE); S.tent = { tile: STONE, k: 0 }; });
    // ② 每个入口跑一遍 A*，通了就在入口亮绿勾
    at(3, () => { step(1); S.routes.forEach(r => r.alpha = .25); });
    GATES.forEach((gt, i) => {
      at(3.4 + i * 1.6, () => { const r = astar(gt.tile, S.stones); S.scans = [{ order: r.order, t0: performance.now() }]; });
      at(4.5 + i * 1.6, () => { S.routes[i] = { path: astar(gt.tile, S.stones).path, color: '#ff6b3d', alpha: .9 }; mark(gt.tile, 'ok'); S.scans = []; });
    });
    // ③ 场上每个敌人：雷达扫一圈，通了头顶亮绿勾
    at(7, () => step(2));
    [0, 1].forEach(i => {
      at(7.4 + i * 1.6, () => { const w = S.walkers[i]; w.check = 'scan'; const r = astar(tileOf(w), S.stones); S.scans = [{ order: r.order, t0: performance.now() }]; });
      at(8.4 + i * 1.6, () => { const w = S.walkers[i], r = astar(tileOf(w), S.stones); w.path = r.path; w.d = 0; w.check = null; w.okT = performance.now(); S.scans = []; });
    });
    // 全部通过：石墩落实（冲击圈），敌人头顶出现掉头箭头，继续走新路线
    at(10.6, () => { S.tent = null; S.impact = { tile: STONE, t0: performance.now() }; S.walkers.forEach(w => { w.okT = null; w.turnT = performance.now(); }); S.paused = false; S.gateMark = {}; });
    // ④ 再试一块：堵在致远学院门口
    at(13.2, () => { step(3); S.ghost = { tile: BAD, k: 0 }; });
    at(14.2, () => { const r = astar(GATES[0].tile, new Set([...S.stones, BAD])); S.scans = [{ order: r.order, t0: performance.now(), fail: true }]; });
    at(15.4, () => { S.ghost.x = true; S.ghost.xT = performance.now(); mark(GATES[0].tile, 'bad'); step(3, true); });
    // 被拒绝：石墩弹回去消失
    at(16.8, () => { const t0 = performance.now(); const up = () => { if (!S.ghost) return; S.ghost.up = Math.min(1, (performance.now() - t0) / 500); if (S.ghost.up < 1) requestAnimationFrame(up); }; up(); });
    at(17.6, () => { S.ghost = null; S.scans = []; S.gateMark = {}; step(4); });
  }
  function stop() { timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(raf); }
  slide.addEventListener('enter', play);
  slide.addEventListener('leave', stop);
  if (slide.classList.contains('active')) play();
})();
