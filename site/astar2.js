'use strict';
/* 正文 7 · A* 寻路（思源湖）：地图变成图 → Dijkstra → A* → 为什么一定最短。
   图来自 src/maps/siyuan-lake.json；搜索规则与 src/core/routes.js 相同：f 最小优先、平局取编号小的格子，
   h 为到终点的直线距离（思源湖湖面只按路程计价，系数为 1）。演示路线「光体 → 化院」是游戏里配置的真实入口与守护点。 */
(() => {
  const slide = document.querySelector('.algsl');
  const M = window.MAP_SY, C = M.columns, R = M.rows, CELL = 68;
  const cv = slide.querySelector('canvas'), g = cv.getContext('2d');
  const qs = [...slide.querySelectorAll('.algsl-qs li')];
  const count = slide.querySelector('.al-count'), cName = count.querySelector('.al-name'), cNum = count.querySelector('.al-num');
  const bars = slide.querySelector('.al-bars');
  const adj = new Map(M.roads.map(t => [t, []]));
  for (const [a, b] of M.edges) { adj.get(a).push(b); adj.get(b).push(a); }
  const cx = t => (t % C + .5) * CELL, cy = t => (Math.floor(t / C) + .5) * CELL;
  const START = M.gates.find(x => x.name === '光体').tile, GOAL = M.screens.find(x => x.name === '化院').tile;

  function search(astar) {
    const h = t => astar ? Math.hypot(cx(t) - cx(GOAL), cy(t) - cy(GOAL)) / CELL : 0;
    const G = new Map([[START, 0]]), prev = new Map(), closed = new Set(), trace = [];
    let open = [START];
    while (open.length) {
      let best, bs = Infinity;
      for (const t of open) { const f = G.get(t) + h(t); if (f < bs - 1e-9 || (Math.abs(f - bs) < 1e-9 && t < best)) { bs = f; best = t; } }
      open = open.filter(t => t !== best); closed.add(best);
      if (best !== GOAL) for (const n of adj.get(best)) {
        const ng = G.get(best) + 1;
        if (closed.has(n) || ng >= (G.get(n) ?? Infinity)) continue;
        G.set(n, ng); prev.set(n, best); if (!open.includes(n)) open.push(n);
      }
      trace.push({ cur: best, open: [...open], closed: new Set(closed) });
      if (best === GOAL) break;
    }
    const path = [GOAL]; while (path[0] !== START) path.unshift(prev.get(path[0]));
    return { trace, path };
  }
  const DIJ = search(false), AST = search(true);
  slide.querySelector('.q0').textContent = `${M.roads.length} 个节点 · ${M.edges.length} 条边`;
  slide.querySelector('.q1').textContent = `探索 ${DIJ.trace.length} 格才找到`;
  slide.querySelector('.q2').textContent = `只探索 ${AST.trace.length} 格，路一样长 ${AST.path.length - 1} 格`;

  let L = {}, timers = [], raf;
  const at = (s, fn) => timers.push(setTimeout(fn, s * 1000));
  const step = i => qs.forEach((li, k) => li.className = k < i ? 'done' : k === i ? 'on' : '');
  const COL = { d: [124, 207, 176], a: [239, 178, 74] };

  function draw(now) {
    raf = requestAnimationFrame(draw);
    g.clearRect(0, 0, 1224, 748);
    g.fillStyle = `rgba(7,10,17,${L.dim ?? 0})`; g.fillRect(0, 0, 1224, 748);
    if (L.closed) { const [r, gg, b] = COL[L.mode]; g.fillStyle = `rgba(${r},${gg},${b},.55)`; for (const t of L.closed) g.fillRect(t % C * CELL + 3, Math.floor(t / C) * CELL + 3, CELL - 6, CELL - 6); }
    if (L.open) { const [r, gg, b] = COL[L.mode]; g.strokeStyle = `rgb(${r},${gg},${b})`; g.lineWidth = 5; for (const t of L.open) g.strokeRect(t % C * CELL + 6, Math.floor(t / C) * CELL + 6, CELL - 12, CELL - 12); }
    if (L.cur != null) { g.fillStyle = '#fff3dc'; g.fillRect(L.cur % C * CELL + 3, Math.floor(L.cur / C) * CELL + 3, CELL - 6, CELL - 6); }
    g.globalAlpha = L.gA ?? 1;
    if (L.edges) {
      g.strokeStyle = 'rgba(124,207,176,.85)'; g.lineWidth = 5;
      for (let i = 0; i < Math.min(M.edges.length, L.edges); i++) { const [a, b] = M.edges[i]; g.beginPath(); g.moveTo(cx(a), cy(a)); g.lineTo(cx(b), cy(b)); g.stroke(); }
    }
    if (L.nodes) for (let i = 0; i < Math.min(M.roads.length, L.nodes); i++) {
      const t = M.roads[i]; g.fillStyle = '#0e131e'; g.beginPath(); g.arc(cx(t), cy(t), 13, 0, 7); g.fill();
      g.fillStyle = '#7ccfb0'; g.beginPath(); g.arc(cx(t), cy(t), 9, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
    if (L.path) line(L.path, '#ff6b3d', 12, now);
    if (L.fork) drawFork2(now);
    if (L.ends) { tag(START, '光体 · 起点', '#efb24a'); tag(GOAL, '化院 · 终点', '#7ccfb0'); }
  }
  // 岔口打分：从 167 出发，往上 149、往右 168
  const FORK = { walked: [165, 166, 167], cands: [
    { t: 149, dir: '往上', card: [480, 330] },
    { t: 168, dir: '往右', card: [560, 500] }] };
  const hOf = t => Math.hypot(cx(t) - cx(GOAL), cy(t) - cy(GOAL)) / CELL;
  function drawFork(now) {
    const F = L.fork, from = FORK.walked.at(-1);
    line(FORK.walked, '#ffffff', 10, null);
    FORK.cands.forEach((c, i) => {
      const chosen = i === 0, dim = F.picked && !chosen;
      g.globalAlpha = dim ? .35 : 1;
      g.strokeStyle = '#ffffff'; g.lineWidth = 10; g.beginPath(); g.moveTo(cx(from), cy(from)); g.lineTo(cx(c.t), cy(c.t)); g.stroke();
      if (F.lines) {
        g.save(); g.setLineDash([16, 12]); g.lineDashOffset = -now / 40; g.strokeStyle = chosen ? '#ffd58a' : '#97a3ba'; g.lineWidth = 6;
        g.beginPath(); g.moveTo(cx(c.t), cy(c.t)); g.lineTo(cx(GOAL), cy(GOAL)); g.stroke(); g.restore();
      }
      const pulse = 1 + .08 * Math.sin(now / 160);
      g.strokeStyle = chosen && F.picked ? '#ffd58a' : '#ffffff'; g.lineWidth = 6;
      const s = (CELL - 8) * (F.picked ? 1 : pulse); g.strokeRect(cx(c.t) - s / 2, cy(c.t) - s / 2, s, s);
      if (F.cards) {
        const [x, y] = c.card, w = 470, hh = 120;
        g.fillStyle = '#0e131ef0'; g.fillRect(x, y, w, hh);
        g.strokeStyle = chosen && F.picked ? '#efb24a' : '#55688a'; g.lineWidth = 4; g.strokeRect(x, y, w, hh);
        g.beginPath(); g.moveTo(x, y + hh / 2); g.lineTo(cx(c.t) + CELL / 2, cy(c.t)); g.stroke();
        g.textAlign = 'left'; g.textBaseline = 'middle';
        g.font = '800 34px "Demo Sans","Demo Mono","PingFang SC","Microsoft YaHei",sans-serif'; g.fillStyle = chosen ? '#ffd58a' : '#e8ebf2';
        g.fillText(c.dir, x + 22, y + 36);
        g.font = '700 30px "Demo Sans","Demo Mono","PingFang SC","Microsoft YaHei",sans-serif'; g.fillStyle = '#e8ebf2';
        const hv = hOf(c.t), f = 3 + hv;
        g.fillText(`已走 3 + 直线 ${hv.toFixed(1)} = ${f.toFixed(1)}`, x + 22, y + 84);
        if (chosen && F.picked) { g.font = '800 54px "Demo Sans","Demo Mono","PingFang SC",sans-serif'; g.fillStyle = '#7bd88f'; g.fillText('✓', x + w - 60, y + 40); }
      }
      g.globalAlpha = 1;
    });
  }
  function line(path, color, w, now) {
    g.strokeStyle = color; g.lineWidth = w; g.lineCap = g.lineJoin = 'round';
    g.beginPath(); path.forEach((t, i) => i ? g.lineTo(cx(t), cy(t)) : g.moveTo(cx(t), cy(t))); g.stroke();
    if (now == null) return;
    const n = path.length - 1;
    for (let k = 0; k < 4; k++) {
      const p = ((now / 1000 * 1.4 / n + k / 4) % 1) * n, i = Math.floor(p), f = p - i, a = path[i], b = path[Math.min(i + 1, n)];
      g.fillStyle = '#fff3e0'; g.beginPath(); g.arc(cx(a) + (cx(b) - cx(a)) * f, cy(a) + (cy(b) - cy(a)) * f, 8, 0, 7); g.fill();
    }
  }
  function label(text, x, y, color) {
    g.font = '800 34px "Demo Sans","Demo Mono","PingFang SC","Microsoft YaHei",sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.lineWidth = 8; g.strokeStyle = '#0e131e'; g.strokeText(text, x, y); g.fillStyle = color; g.fillText(text, x, y);
  }
  function tag(t, text, color) {
    g.font = '800 30px "Demo Sans","Demo Mono","PingFang SC","Microsoft YaHei",sans-serif'; const w = g.measureText(text).width + 24;
    let x = cx(t) - w / 2, y = cy(t) - CELL * .5 - 44; x = Math.max(6, Math.min(1224 - w - 6, x)); if (y < 6) y = cy(t) + CELL * .5 + 6;
    g.fillStyle = color; g.fillRect(x, y, w, 42); g.fillStyle = '#0e131e'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(text, x + 12, y + 22);
    g.strokeStyle = color; g.lineWidth = 5; g.strokeRect(t % C * CELL + 2, Math.floor(t / C) * CELL + 2, CELL - 4, CELL - 4);
  }

  function runSearch(res, mode, t0, per, name, color) {
    at(t0, () => { L = { ...L, mode, closed: null, open: null, cur: null, path: null }; count.style.setProperty('--c', color); cName.textContent = name; cNum.textContent = '0'; count.classList.add('on'); });
    res.trace.forEach((s, i) => at(t0 + .2 + i * per, () => { L.closed = s.closed; L.open = s.open; L.cur = s.cur; cNum.textContent = s.closed.size; }));
    const end = t0 + .2 + res.trace.length * per;
    at(end, () => { L.cur = null; L.open = null; L.path = res.path; });
    return end;
  }

  function fadeTo(key, to, dur, t) { const from = L[key] ?? 1; for (let i = 1; i <= 12; i++) at(t + dur * i / 12, () => { L[key] = from + (to - from) * i / 12; }); }

  /* ④ 岔口打分（动画版）：小人走到岔口 → 两个候选格各拉一条到终点的直线 → 已走（白）+ 直线（金）叠成两根条 → 短的胜出，小人往上走；
     最后把“直线”和真实剩余路程并排比：直线从不比真实路长，所以不会错过最短路。 */
  const ease = x => x * x * (3 - 2 * x), cl = x => Math.max(0, Math.min(1, x));
  function bfs(from) { const d = new Map([[from, 0]]), q = [from]; while (q.length) { const t = q.shift(); for (const n of adj.get(t)) if (!d.has(n)) { d.set(n, d.get(t) + 1); q.push(n); } } return d; }
  const REM = (() => { const d = bfs(GOAL); return d.get(149); })();
  const restPath = (() => { const d = bfs(GOAL), p = [149]; while (p.at(-1) !== GOAL) p.push(adj.get(p.at(-1)).find(n => d.get(n) === d.get(p.at(-1)) - 1)); return p; })();
  const PX = 640, PY = 540, PW = 560, PH = 190, U = 26;
  function bar(x, y, segs, total, label) {
    let ox = x;
    for (const [len, col, txt] of segs) {
      if (len <= 0) continue; g.fillStyle = col; g.fillRect(ox, y, len * U, 44);
      if (txt && len * U > 70) { g.fillStyle = '#0e131e'; g.font = '800 24px "Demo Sans","Demo Mono","PingFang SC",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, ox + len * U / 2, y + 23); }
      ox += len * U;
    }
    if (label) { g.fillStyle = '#e8ebf2'; g.font = '800 34px "Demo Sans","Demo Mono","PingFang SC",sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(label, ox + 14, y + 23); }
  }
  function arrowIcon(x, y, dir, col) {
    g.save(); g.translate(x, y); if (dir === 'right') g.rotate(Math.PI / 2);
    g.fillStyle = col; g.beginPath(); g.moveTo(0, -20); g.lineTo(16, 0); g.lineTo(6, 0); g.lineTo(6, 20); g.lineTo(-6, 20); g.lineTo(-6, 0); g.lineTo(-16, 0); g.closePath(); g.fill(); g.restore();
  }
  function drawFork2(now) {
    const e = (now - L.fork.t0) / 1000, from = 167, cands = [[149, 'up'], [168, 'right']];
    const walkK = cl(e / 1.2), nWalk = walkK * 2;
    // 已走：小人从起点走到岔口，脚下格子依次标 1、2、3
    const wp = [165, 166, 167], seg = Math.min(1, Math.floor(nWalk)), f = nWalk - seg;
    const wx = e < 1.2 ? cx(wp[seg]) + (cx(wp[Math.min(2, seg + 1)]) - cx(wp[seg])) * f : null;
    g.strokeStyle = '#ffffff'; g.lineWidth = 10; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx(165), cy(165));
    g.lineTo(e < 1.2 ? wx : cx(167), cy(165)); g.stroke();
    // 候选格 + 到终点的直线
    cands.forEach(([t, dir], i) => {
      const win = i === 0, show = cl((e - 1.3) / .3), picked = e > 5.2;
      g.globalAlpha = show * (picked && !win ? .3 : 1);
      g.strokeStyle = '#ffffff'; g.lineWidth = 10; g.beginPath(); g.moveTo(cx(from), cy(from)); g.lineTo(cx(t), cy(t)); g.stroke();
      const pulse = picked ? 1 : 1 + .08 * Math.sin(now / 160), sz = (CELL - 8) * pulse;
      g.strokeStyle = picked && win ? '#ffd58a' : '#ffffff'; g.lineWidth = 6; g.strokeRect(cx(t) - sz / 2, cy(t) - sz / 2, sz, sz);
      arrowIcon(cx(t), cy(t), dir, picked && win ? '#ffd58a' : '#ffffff');
      const dk = ease(cl((e - 1.8 - i * .25) / .8));
      if (dk > 0 && e < 7.4) {
        g.save(); g.setLineDash([16, 12]); g.lineDashOffset = -now / 40; g.strokeStyle = win ? '#efb24a' : '#97a3ba'; g.lineWidth = 6;
        g.beginPath(); g.moveTo(cx(t), cy(t)); g.lineTo(cx(t) + (cx(GOAL) - cx(t)) * dk, cy(t) + (cy(GOAL) - cy(t)) * dk); g.stroke(); g.restore();
      }
      g.globalAlpha = 1;
    });
    // 小人
    const mx = e < 1.2 ? wx : cx(from), my = cy(from);
    if (e < 5.4) { g.fillStyle = '#fff3dc'; g.beginPath(); g.arc(mx, my, 14, 0, 7); g.fill(); }
    // 打分面板：两根叠加条
    const pk = ease(cl((e - 2.8) / .4));
    if (pk > 0) {
      g.globalAlpha = pk; g.fillStyle = '#0e131ef2'; g.fillRect(PX, PY, PW, PH); g.strokeStyle = '#55688a'; g.lineWidth = 3; g.strokeRect(PX, PY, PW, PH);
      const phase2 = e > 7.6;
      if (!phase2) {
        cands.forEach(([t, dir], i) => {
          const y = PY + 32 + i * 80, grow = ease(cl((e - 3.1 - i * .3) / .9)), hv = hOf(t), win = i === 0, picked = e > 5.2;
          g.globalAlpha = pk * (picked && !win ? .35 : 1);
          arrowIcon(PX + 40, y + 22, dir, win && picked ? '#ffd58a' : '#e8ebf2');
          bar(PX + 80, y, [[3 * cl(grow * 2), '#e8ebf2', '已走 3'], [hv * cl(grow * 2 - 1), win ? '#efb24a' : '#97a3ba', '直线 ' + hv.toFixed(1)]], 0, grow >= 1 ? (3 + hv).toFixed(1) : '');
          if (win && picked) { g.font = '800 48px "Demo Sans","Demo Mono","PingFang SC",sans-serif'; g.fillStyle = '#7bd88f'; g.textAlign = 'right'; g.fillText('✓', PX + PW - 18, y + 22); }
        });
      } else {
        // 直线估计 vs 真实剩余路程
        const k2 = ease(cl((e - 7.8) / 1)), hv = hOf(149);
        g.globalAlpha = pk;
        bar(PX + 30, PY + 32, [[hv * k2, '#efb24a', '直线 ' + hv.toFixed(1)]], 0, '');
        bar(PX + 30, PY + 112, [[REM * k2, '#ff6b3d', '实际 ' + REM]], 0, '');
        if (k2 >= 1) { const ka = ease(cl((e - 8.9) / .4)); g.globalAlpha = pk * ka; g.font = '800 52px "Demo Sans","Demo Mono","PingFang SC",sans-serif'; g.fillStyle = '#7bd88f'; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(`${hv.toFixed(1)} ≤ ${REM}`, PX + PW - 24, PY + PH / 2); g.globalAlpha = pk; }
      }
      g.globalAlpha = 1;
    }
    // 选中后：沿真实路线走到终点，并画出真实剩余路程
    if (e > 5.4) {
      const k = cl((e - 5.4) / 2.2), n = restPath.length - 1, p = k * n, i = Math.min(n - 1, Math.floor(p)), ff = p - i;
      g.strokeStyle = '#ff6b3d'; g.lineWidth = 10; g.beginPath(); g.moveTo(cx(from), cy(from)); g.lineTo(cx(149), cy(149));
      for (let j = 1; j <= i; j++) g.lineTo(cx(restPath[j]), cy(restPath[j]));
      const a = restPath[i], b = restPath[i + 1]; const x = cx(a) + (cx(b) - cx(a)) * ff, y = cy(a) + (cy(b) - cy(a)) * ff; g.lineTo(x, y); g.stroke();
      g.fillStyle = '#fff3dc'; g.beginPath(); g.arc(x, y, 14, 0, 7); g.fill();
      if (e > 7.6) { g.save(); g.setLineDash([16, 12]); g.lineDashOffset = -now / 40; g.strokeStyle = '#efb24a'; g.lineWidth = 6; g.beginPath(); g.moveTo(cx(149), cy(149)); g.lineTo(cx(GOAL), cy(GOAL)); g.stroke(); g.restore(); }
    }
  }

  function goStage(k) {
    stop(); step(k);
    count.classList.remove('on'); bars.classList.remove('on');
    bars.querySelectorAll('i').forEach(i => i.style.width = '0');
    if (k === 0) {
      L = { dim: .45 };
      raf = requestAnimationFrame(draw);
      for (let i = 0; i <= 20; i++) at(.15 + i * .05, () => { L.nodes = M.roads.length * i / 20; });
      for (let i = 0; i <= 20; i++) at(1.25 + i * .045, () => { L.edges = M.edges.length * i / 20; });
      at(2.3, () => { L.ends = true; });
      return;
    }
    if (k === 1) {
      L = { dim: .25, gA: .28, nodes: M.roads.length, edges: M.edges.length, ends: true };
      raf = requestAnimationFrame(draw);
      runSearch(DIJ, 'd', .1, .095, 'Dijkstra', '#7ccfb0');
      return;
    }
    if (k === 2) {
      L = { dim: .25, gA: .28, nodes: M.roads.length, edges: M.edges.length, ends: true };
      raf = requestAnimationFrame(draw);
      const e2 = runSearch(AST, 'a', .1, .14, 'A*', '#efb24a');
      at(e2 + .45, () => {
        const max = DIJ.trace.length;
        bars.querySelector('.d b').textContent = DIJ.trace.length; bars.querySelector('.a b').textContent = AST.trace.length;
        bars.classList.add('on');
        at(.1, () => { bars.querySelector('.d i').style.width = `${DIJ.trace.length / max * 360}px`; bars.querySelector('.a i').style.width = `${AST.trace.length / max * 360}px`; });
      });
      return;
    }
    if (k === 3) {
      L = { dim: .4, ends: true, fork: { t0: performance.now() } };
      raf = requestAnimationFrame(draw);
      at(9.8, () => step(4));
    }
  }
  function stop() { timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(raf); raf = null; }
  slide.addEventListener('step', e => goStage(e.detail));
  slide.addEventListener('leave', stop);
  if (slide.classList.contains('active')) goStage(Number(slide.dataset.k || 0));
})();
