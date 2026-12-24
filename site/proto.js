'use strict';
/* 正文 2 · 玩法原型：自动播放的灰盒模拟。
   第 1 段几何与配色取自 PR #5（11/14）的 level1 与 GameScene；
   第 2–4 段取自 PR #22（11/19）的双门关卡，干员参数取自当时的 config.js。 */
(() => {
  const canvas = document.getElementById('protoCanvas');
  const slide = canvas.closest('.slide');
  const g = canvas.getContext('2d');
  const qs = [...slide.querySelectorAll('.proto-qs li')];
  const T = 40, PH = [0, 8, 17, 25], END = 33, MORPH = 2.4;
  const clamp01 = x => Math.max(0, Math.min(1, x)), ease = x => x * x * (3 - 2 * x), lerp = (a, b, k) => a + (b - a) * k;

  /* ---------- 几何 ---------- */
  const P = (x, y) => ({ x, y });
  const V0 = {
    path: [P(0, 120), P(300, 120), P(300, 400), P(660, 400), P(660, 200), P(900, 200)],
    slots: [P(180, 200), P(220, 320), P(380, 260), P(480, 320), P(580, 300), P(740, 280), P(780, 120)],
  };
  // 把创意页的手绘下划线拉直，落到原型第一段路上，再让模拟接着画。
  const firstRoad = V0.path[1].x, roadWidth = 44, roadColor = '#6b5d4a';
  slide.intro = swap => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return swap();
    const ink = document.querySelector('.idea .underline path');
    const overlay = document.createElement('canvas');
    overlay.width = 1920; overlay.height = 1080; overlay.className = 'wipe';
    const ctx = overlay.getContext('2d');
    if (!ctx) return swap();
    const length = ink.getTotalLength();
    const points = Array.from({ length: 61 }, (_, i) => ink.getPointAtLength(length * i / 60));
    const start = performance.now();
    let frameId, reveal;
    stage.appendChild(overlay);
    wiping = true;
    cancelIntro = () => {
      cancelAnimationFrame(frameId);
      ink.style.visibility = '';
      overlay.remove();
      wiping = false;
      cancelIntro = null;
      return reveal === undefined;
    };
    function render(now) {
      const ms = now - start;
      if (reveal !== undefined && now - reveal >= 450) return cancelIntro();
      const fade = ease(clamp01(ms / 470));
      const move = ease(clamp01((ms - 230) / 830));
      const widen = ease(clamp01((ms - 670) / 390));
      const page = stage.getBoundingClientRect(), scale = page.width / 1920;
      const src = ink.ownerSVGElement.getBoundingClientRect(), dst = canvas.getBoundingClientRect();
      const sx = (src.left - page.left) / scale, sy = (src.top - page.top) / scale;
      const x = (dst.left - page.left) / scale, y = (dst.top - page.top) / scale;
      const w = dst.width / scale, h = dst.height / scale;
      ctx.clearRect(0, 0, 1920, 1080);
      ctx.globalAlpha = fade;
      ctx.fillStyle = '#0e131e'; ctx.fillRect(0, 0, 1920, 1080);
      ctx.fillStyle = '#8cc8dc0f';
      for (let j = 0; j < 1920; j += 60) {
        ctx.fillRect(j, 0, 2, 1080); ctx.fillRect(0, j, 1920, 2);
      }
      ctx.globalAlpha = move;
      ctx.fillStyle = '#1b1f26'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#3a4250'; ctx.lineWidth = 3; ctx.strokeRect(x, y, w, h);
      ctx.globalAlpha = 1;
      ctx.beginPath();
      points.forEach((pt, i) => {
        const endX = x + (firstRoad + roadWidth / 2) * w / 960 * i / (points.length - 1);
        ctx.lineTo(lerp(sx + pt.x, endX, move), lerp(sy + pt.y, y + V0.path[0].y * h / 540, move));
      });
      ctx.lineCap = widen < .6 ? 'round' : 'butt';
      ctx.lineWidth = lerp(9, roadWidth * h / 540, widen);
      ctx.strokeStyle = '#efb24a'; ctx.stroke();
      ctx.globalAlpha = widen; ctx.strokeStyle = roadColor; ctx.stroke();
      ink.style.visibility = 'hidden';
      if (ms >= 1060 && reveal === undefined) {
        reveal = now;
        swap();
      }
      if (reveal !== undefined) overlay.style.opacity = 1 - ease(clamp01((now - reveal) / 450));
      frameId = requestAnimationFrame(render);
    }
    frameId = requestAnimationFrame(render);
  };
  const N_MAIN = [P(0, 140), P(260, 140), P(260, 340), P(620, 340), P(620, 180), P(860, 180)];
  const N_DET = [P(0, 140), P(260, 140), P(260, 340), P(420, 340), P(420, 260), P(540, 260), P(540, 340), P(620, 340), P(620, 180), P(860, 180)];
  const S_MAIN = [P(0, 460), P(380, 460), P(380, 340), P(620, 340), P(860, 340)];
  const S_DET = [P(0, 460), P(380, 460), P(380, 340), P(420, 340), P(420, 260), P(540, 260), P(540, 340), P(620, 340), P(860, 340)];
  const ROADS = [N_MAIN, S_MAIN, [P(620, 340), P(860, 340)],
    [P(100, 140), P(100, 60), P(220, 60), P(220, 140)], [P(420, 340), P(420, 260), P(540, 260), P(540, 340)]];
  const TERR = [[2, 4, 4, 2], [7, 5, 4, 3], [10, 9, 5, 2], [16, 5, 4, 2]];
  const SCREENS = [{ name: '湖畔屏', x: 860, y: 180 }, { name: '南苑屏', x: 860, y: 340 }];
  const STONE = P(480, 340);

  const segLen = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
  const lenOf = pts => pts.slice(1).reduce((s, p, i) => s + segLen(pts[i], p), 0);
  function at(pts, d) {
    for (let i = 1; i < pts.length; i++) {
      const l = segLen(pts[i - 1], pts[i]);
      if (d <= l) { const t = d / l; return P(pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t, pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t); }
      d -= l;
    }
    return { ...pts.at(-1) };
  }
  function distOn(pts, q) {
    let acc = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], l = segLen(a, b);
      const t = ((q.x - a.x) * (b.x - a.x) + (q.y - a.y) * (b.y - a.y)) / (l * l);
      const c = P(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
      if (t >= 0 && t <= 1 && segLen(c, q) < 2) return acc + l * t;
      acc += l;
    }
    return null;
  }

  /* ---------- 状态 ---------- */
  let W, last, phase, simT = 0, phaseT = 0, morphing = false;
  let rafId = null;
  function makeBaseWorld() {
    return { enemies: [], towers: [], shots: [], fx: [], floats: [], spawnT: {}, base: 10, dur: 10, stone: false, stoneAt: 0, routeShow: 0, money: 20, alumniT: 0, flash: 0, nextId: 1, m: 0, ghosts: [] };
  }
  function reset() {
    W = makeBaseWorld();
    last = performance.now(); phase = -1; simT = 0; phaseT = 0; morphing = false;
    qs.forEach(q => q.className = '');
  }
  function enemy(path, o = {}) {
    W.enemies.push({ id: W.nextId++, path, len: lenOf(path), d: 0, speed: o.speed ?? 76, hp: o.hp ?? 44, max: o.hp ?? 44, slow: 0, gate: o.gate, passed: new Set(), atk: 1 });
  }
  function float(x, y, text, color, size = 26) { W.floats.push({ x, y, text, color, size, age: 0 }); }

  function setStage(p) {
    if (!W) reset();
    const prev = phase;
    phase = p;
    phaseT = 0;
    qs.forEach((q, i) => q.className = i < p ? 'done' : i === p ? 'on' : '');

    if (p === 0) {
      W = makeBaseWorld();
      simT = 0;
      morphing = false;
      W.m = 0;
      W.towers = [
        { kind: 'v0', ...V0.slots[0], cd: 0, pop: 1 },
        { kind: 'v0', ...V0.slots[3], cd: 0, pop: 1 },
        { kind: 'v0', ...V0.slots[5], cd: 0, pop: 1 },
      ];
      return;
    }

    if (p === 1 && prev === 0) {
      for (const e of W.enemies) W.fx.push({ x: e.x, y: e.y, kind: 'pop', age: 0 });
      W.enemies = []; W.shots = [];
      const old = W.towers.filter(k => k.kind === 'v0'), o = old[0] ?? V0.slots[0];
      W.ghosts = old.slice(1).map(k => ({ x: k.x, y: k.y }));
      W.towers = [
        { kind: 'guard', x: 180, y: 140, from: { x: o.x, y: o.y }, hp: 100, max: 100, block: 2, held: [], cd: 0, pop: 1 },
        { kind: 'mist', x: 180, y: 220, from: { x: o.x, y: o.y }, cd: .4, pop: 1 },
      ];
      W.m = 0; W.stone = false; W.stoneAt = 0; W.routeShow = 0; W.spawnT = {};
      morphing = true;
      return;
    }

    morphing = false;
    W.m = 1;
    W.ghosts = [];
    if (p === 1) {
      W.enemies = []; W.shots = []; W.fx = []; W.floats = []; W.spawnT = {};
      W.dur = 10; W.stone = false; W.stoneAt = 0; W.routeShow = 0;
      W.towers = [
        { kind: 'guard', x: 180, y: 140, hp: 100, max: 100, block: 2, held: [], cd: 0, pop: 1 },
        { kind: 'mist', x: 180, y: 220, cd: .4, pop: 1 },
      ];
      return;
    }

    // p === 2 or p === 3: ensure base v1 towers exist
    if (prev !== 2 && prev !== 3) {
      W.enemies = []; W.shots = []; W.fx = []; W.floats = []; W.spawnT = {};
      W.dur = 10;
      W.towers = [
        { kind: 'guard', x: 180, y: 140, hp: 100, max: 100, block: 2, held: [], cd: 0, pop: 1 },
        { kind: 'mist', x: 180, y: 220, cd: .4, pop: 1 },
        { kind: 'mist', x: 380, y: 300, cd: .8, pop: 1 },
      ];
    } else if (!W.towers.some(k => k.kind === 'mist' && k.x === 380)) {
      W.towers.push({ kind: 'mist', x: 380, y: 300, cd: .8, pop: 0 });
    }

    if (p === 2) {
      W.towers = W.towers.filter(k => k.kind !== 'alumni');
      W.routeShow = prev === 3 ? 1 : 0;
      W.stone = false;
      W.stoneAt = 0;
      for (const e of W.enemies) {
        if (e.path === N_DET && e.d < distOn(N_DET, P(420, 340))) { e.path = N_MAIN; e.len = lenOf(N_MAIN); }
        if (e.path === S_DET && e.d < distOn(S_DET, P(420, 340))) { e.path = S_MAIN; e.len = lenOf(S_MAIN); }
      }
      if (prev === 3) { W.stone = true; W.stoneAt = 1; }
    }

    if (p === 3) {
      W.routeShow = 1;
      W.stone = true;
      W.stoneAt = 1;
      for (const e of W.enemies) {
        if (e.path === N_MAIN && e.d < distOn(N_MAIN, P(420, 340))) { e.path = N_DET; e.len = lenOf(N_DET); }
        if (e.path === S_MAIN && e.d < distOn(S_MAIN, P(420, 340))) { e.path = S_DET; e.len = lenOf(S_DET); }
      }
      if (!W.towers.some(k => k.kind === 'alumni')) {
        W.towers.push({ kind: 'alumni', x: 700, y: 240, cd: 0, pop: 0 });
      }
      W.money = 20; W.alumniT = 0;
    }
  }

  function spawnRules(dt) {
    const every = (key, period, fn) => { W.spawnT[key] = (W.spawnT[key] ?? period * .6) + dt; if (W.spawnT[key] >= period) { W.spawnT[key] -= period; fn(); } };
    if (phase === 0) every('v0', .9, () => enemy(V0.path, { hp: 70, speed: 220 }));
    if (phase >= 1 && (!morphing || W.m >= 1)) every('n', phase === 1 ? 1.1 : 1.5, () => enemy(W.stone ? N_DET : N_MAIN, { gate: 0 }));
    if (phase >= 2) every('s', 1.9, () => enemy(W.stone ? S_DET : S_MAIN, { gate: 1 }));
  }

  /* ---------- 规则 ---------- */
  function step(dt) {
    if (phase === 2 && !W.stone && phaseT >= 1.2) {
      W.stone = true; W.stoneAt = 0;
      for (const e of W.enemies) {
        if (e.path === N_MAIN && e.d < distOn(N_MAIN, P(420, 340))) { e.path = N_DET; e.len = lenOf(N_DET); }
        if (e.path === S_MAIN && e.d < distOn(S_MAIN, P(420, 340))) { e.path = S_DET; e.len = lenOf(S_DET); }
      }
    }
    spawnRules(dt);
    const guards = W.towers.filter(k => k.kind === 'guard');
    for (const e of W.enemies) {
      e.slow = Math.max(0, e.slow - dt);
      let v = e.speed * (e.slow > 0 ? .7 : 1);
      if (e.blockedBy) { v = 0; e.atk -= dt; if (e.atk <= 0) { e.atk = 1; e.blockedBy.hp = Math.max(35, e.blockedBy.hp - 10); W.fx.push({ x: e.blockedBy.x, y: e.blockedBy.y, kind: 'hit', age: 0 }); } }
      for (const gd of guards) {
        if (e.blockedBy || e.passed.has(gd)) continue;
        const gdist = distOn(e.path, gd); if (gdist == null) continue;
        if (e.d + v * dt >= gdist - 18) {
          if (gd.held.length < gd.block) { gd.held.push(e); e.blockedBy = gd; e.d = gdist - 18 - 0.1; e.slot = gd.held.length - 1; v = 0; }
          else { e.passed.add(gd); float(gd.x, gd.y - 44, '挡满了', '#ff8f7a', 22); }
        }
      }
      e.d += v * dt;
      const p = at(e.path, e.d); e.x = p.x; e.y = p.y;
      if (e.blockedBy) e.y += (e.slot ? 10 : -10) * (e.path[0].y === e.y ? 1 : 1);
      if (e.d >= e.len) {
        e.dead = true;
        if (phase === 0) { W.base = Math.max(0, W.base - 1); W.flash = .5; }
        else { W.dur = Math.max(0, W.dur - 1); W.flash = .5; }
      }
    }
    for (const k of W.towers) {
      k.pop = Math.min(1, k.pop + dt * 4);
      k.cd -= dt;
      if (k.kind === 'v0' && k.cd <= 0) {
        const tg = W.enemies.filter(e => !e.dead && Math.hypot(e.x - k.x, e.y - k.y) <= 130).sort((a, b) => b.d - a.d)[0];
        if (tg) { k.cd = .6; tg.hp -= 10; W.shots.push({ x1: k.x, y1: k.y, x2: tg.x, y2: tg.y, age: 0, color: '#fff3b0' }); }
      }
      if (k.kind === 'guard' && k.cd <= 0 && k.held.length) {
        const tg = k.held[0]; k.cd = .85; tg.hp -= 16; W.fx.push({ x: tg.x, y: tg.y, kind: 'slash', age: 0 });
      }
      if (k.kind === 'mist' && k.cd <= 0) {
        const tg = W.enemies.filter(e => !e.dead && Math.abs(e.x - k.x) <= 60 + 20 && Math.abs(e.y - k.y) <= 60 + 20)[0];
        if (tg) {
          k.cd = 2.4;
          const cx = Math.floor(tg.x / T) * T + T / 2, cy = Math.floor(tg.y / T) * T + T / 2;
          W.fx.push({ kind: 'mist', x: cx, y: cy, age: 0, pulses: 3, next: 0 });
        }
      }
      if (k.kind === 'alumni') {
        W.alumniT += dt;
        if (W.alumniT >= 3.5) { W.alumniT = 0; W.money += 39.5; float(k.x, k.y - 40, '+39.5', '#efb24a', 34); }
      }
    }
    for (const f of W.fx) {
      if (f.kind !== 'mist') continue;
      f.next -= dt;
      if (f.pulses > 0 && f.next <= 0) {
        f.pulses--; f.next = .45;
        for (const e of W.enemies) {
          const dx = Math.abs(e.x - f.x), dy = Math.abs(e.y - f.y);
          if ((dx <= T * 1.5 && dy <= T / 2) || (dy <= T * 1.5 && dx <= T / 2)) { e.hp -= 6; e.slow = 1.2; }
        }
      }
    }
    for (const e of W.enemies) if (!e.dead && e.hp <= 0) {
      e.dead = true; W.fx.push({ x: e.x, y: e.y, kind: 'pop', age: 0 });
    }
    for (const gd of guards) gd.held = gd.held.filter(e => !e.dead);
    for (const e of W.enemies) if (e.dead && e.blockedBy) e.blockedBy = null;
    W.enemies = W.enemies.filter(e => !e.dead);
    if (phase === 3) W.money += 2 * dt;
    if (W.stone) W.stoneAt = Math.min(1, W.stoneAt + dt * 3);
    if (phase >= 2) W.routeShow = Math.min(1, (W.routeShow ?? 0) + dt);
    W.flash = Math.max(0, W.flash - dt);
  }

  /* ---------- 绘制 ---------- */
  const F = (s, w = 700) => `${w} ${s}px "Demo Sans","Demo Mono","PingFang SC","Microsoft YaHei",sans-serif`;
  const MONO = s => `600 ${s}px "Demo Mono", "Demo Sans", ui-monospace,"SF Mono",Menlo,monospace`;
  function label(text, x, y, color = '#e8eaed', size = 22, align = 'center', font = F) {
    g.font = font(size); g.textAlign = align; g.textBaseline = 'middle';
    g.lineWidth = 5; g.strokeStyle = '#1b1f26'; g.strokeText(text, x, y); g.fillStyle = color; g.fillText(text, x, y);
  }
  function road(pts, w, color) {
    g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'square'; g.lineJoin = 'miter';
    g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.stroke();
  }
  function drawV0() {
    const total = lenOf(V0.path), grow = ease(clamp01(simT / .9)), shown = firstRoad + (total - firstRoad) * grow;
    const part = [V0.path[0]]; let acc = 0;
    for (let i = 1; i < V0.path.length; i++) { const l = segLen(V0.path[i - 1], V0.path[i]); if (acc + l >= shown) { part.push(at(V0.path, shown)); break; } part.push(V0.path[i]); acc += l; }
    road(part, roadWidth, roadColor);
    g.save(); g.globalAlpha = clamp01((simT - .7) / .4);
    g.fillStyle = '#3d7dd8'; g.fillRect(900 - 36, 200 - 36, 72, 72); g.strokeStyle = '#cfe0ff'; g.lineWidth = 3; g.strokeRect(900 - 36, 200 - 36, 72, 72);
    label('基地', 900, 200, '#fff', 22);
    for (const s of V0.slots) if (!W.towers.some(k => k.x === s.x && k.y === s.y)) { g.strokeStyle = '#e8eaed99'; g.lineWidth = 2; g.beginPath(); g.arc(s.x, s.y, 22, 0, 7); g.stroke(); }
    label(`基地生命 ${W.base}`, 20, 512, W.flash > 0 ? '#ff6b5d' : '#e8eaed', 26, 'left');
    g.restore();
  }
  function drawV1() {
    const m = W.m;
    g.save(); g.globalAlpha = m;
    g.strokeStyle = '#ffffff10'; g.lineWidth = 1;
    for (let x = 0; x <= 960; x += T) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 540); g.stroke(); }
    for (let y = 0; y <= 540; y += T) { g.beginPath(); g.moveTo(0, y); g.lineTo(960, y); g.stroke(); }
    for (const [c, r, w, h] of TERR) {
      const up = (1 - m) * 24;
      g.fillStyle = '#3c4656'; g.fillRect(c * T, r * T + up, w * T, h * T);
      g.fillStyle = '#56627a'; g.fillRect(c * T, r * T + up, w * T, 5);
      g.strokeStyle = '#6c7a94'; g.lineWidth = 2; g.strokeRect(c * T + 1, r * T + 1 + up, w * T - 2, h * T - 2);
    }
    ROADS.slice(1).forEach(r => road(r, 40, '#6b5d4a'));
    g.restore();
    road(V0.path.map((a, i) => P(lerp(a.x, N_MAIN[i].x, m), lerp(a.y, N_MAIN[i].y, m))), lerp(44, 40, m), '#6b5d4a');
    const s1 = SCREENS[0], s2 = SCREENS[1], k2 = ease(clamp01((m - .35) / .65));
    const b1 = P(lerp(900, s1.x, m), lerp(200, s1.y, m)), b2 = P(lerp(b1.x, s2.x, k2), lerp(b1.y, s2.y, k2)), hs = lerp(36, 30, m);
    for (const [b, a] of [[b2, k2 > 0 ? 1 : 0], [b1, 1]]) {
      if (!a) continue;
      g.fillStyle = '#3d7dd8'; g.fillRect(b.x - hs, b.y - hs, hs * 2, hs * 2); g.strokeStyle = '#cfe0ff'; g.lineWidth = 3; g.strokeRect(b.x - hs, b.y - hs, hs * 2, hs * 2);
    }
    g.save(); g.globalAlpha = clamp01(1 - m * 2); label('基地', b1.x, b1.y, '#fff', 22); g.restore();
    g.save(); g.globalAlpha = clamp01(m * 2 - 1);
    for (const b of [b1, b2]) { g.fillStyle = '#10243f'; g.fillRect(b.x - 20, b.y - 16, 40, 28); g.fillStyle = '#cfe0ff'; g.fillRect(b.x - 6, b.y + 14, 12, 6); }
    for (const s of SCREENS) label(s.name, s.x - 20, s.y - 52, '#cfe0ff', 22);
    g.restore();
    g.save(); g.globalAlpha = m;
    label('北门', 30, 108, '#efb24a', 24);
    g.restore();
    if (phase >= 2) label('南门', 30, 428, '#efb24a', 24);
    if (phase >= 2) {
      g.save(); g.globalAlpha = .75 * W.routeShow; g.setLineDash([14, 10]); g.lineDashOffset = -performance.now() / 30;
      road(W.stone ? N_DET : N_MAIN, 6, '#ff6b5d'); road(W.stone ? S_DET : S_MAIN, 6, '#ff6b5d'); g.restore();
    }
    if (W.stone) {
      const k = W.stoneAt, y = STONE.y - (1 - k) * 80;
      g.fillStyle = '#5c564f'; g.fillRect(STONE.x - 17, y - 10, 34, 30);
      g.fillStyle = '#b9afa3'; g.fillRect(STONE.x - 17, y - 17, 34, 26);
      g.strokeStyle = '#2a2622'; g.lineWidth = 3; g.strokeRect(STONE.x - 17, y - 17, 34, 37);
    }
    g.save(); g.globalAlpha = clamp01(1 - m * 2); label(`基地生命 ${W.base}`, 20, 512, '#e8eaed', 26, 'left'); g.restore();
    g.save(); g.globalAlpha = clamp01(m * 2 - 1); label(`屏幕耐久 ${W.dur}`, 20, 512, W.flash > 0 ? '#ff6b5d' : '#e8eaed', 26, 'left'); g.restore();
  }
  function drawUnits() {
    const m = phase >= 1 ? W.m : 1;
    if (phase >= 1 && m < 1) for (const gh of W.ghosts ?? []) {
      g.save(); g.globalAlpha = 1 - m; g.translate(gh.x, gh.y); g.scale(1 - m, 1 - m); g.fillStyle = '#f2c94c'; g.fillRect(-16, -16, 32, 32); g.restore();
    }
    for (const k of W.towers) {
      const s = .4 + .6 * k.pop;
      if (k.from && m < 1) {
        const mx = lerp(k.from.x, k.x, m), my = lerp(k.from.y, k.y, m);
        g.save(); g.translate(mx, my); g.globalAlpha = 1 - m; g.fillStyle = '#f2c94c'; g.fillRect(-16, -16, 32, 32); g.restore();
        g.save(); g.translate(mx, my); g.globalAlpha = m; g.scale(.6 + .4 * m, .6 + .4 * m);
      } else { g.save(); g.translate(k.x, k.y); g.scale(s, s); }
      if (k.kind === 'v0') { g.strokeStyle = '#f2c94c40'; g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, 130, 0, 7); g.stroke(); g.fillStyle = '#f2c94c'; g.fillRect(-16, -16, 32, 32); }
      if (k.kind === 'guard') {
        g.fillStyle = '#7ccfb0'; g.fillRect(-17, -17, 34, 34); g.strokeStyle = '#0e2a22'; g.lineWidth = 3; g.strokeRect(-17, -17, 34, 34);
        for (let i = 0; i < k.block; i++) { g.fillStyle = i < k.held.length ? '#ff6b5d' : '#0e2a22'; g.fillRect(-12 + i * 14, 22, 10, 8); }
        g.fillStyle = '#1f242c'; g.fillRect(-17, -27, 34, 5); g.fillStyle = '#7bd88f'; g.fillRect(-17, -27, 34 * k.hp / k.max, 5);
      }
      if (k.kind === 'mist') { g.strokeStyle = '#e49ad155'; g.lineWidth = 1.5; g.strokeRect(-60, -60, 120, 120); g.fillStyle = '#e49ad1'; g.beginPath(); g.moveTo(0, -18); g.lineTo(18, 0); g.lineTo(0, 18); g.lineTo(-18, 0); g.closePath(); g.fill(); }
      if (k.kind === 'alumni') { g.fillStyle = '#ffb3c8'; g.beginPath(); g.arc(0, 0, 17, 0, 7); g.fill(); g.strokeStyle = '#4a1f2c'; g.lineWidth = 3; g.stroke();
        g.strokeStyle = '#efb24a'; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 25, -Math.PI / 2, -Math.PI / 2 + W.alumniT / 3.5 * Math.PI * 2); g.stroke(); }
      g.restore();
    }
    for (const f of W.fx) if (f.kind === 'mist') {
      const a = f.pulses > 0 || f.next > 0 ? .35 + .25 * Math.sin(performance.now() / 60) : 0;
      g.fillStyle = `rgba(228,154,209,${Math.max(0, a)})`;
      g.fillRect(f.x - T * 1.5, f.y - T / 2, T * 3, T); g.fillRect(f.x - T / 2, f.y - T * 1.5, T, T * 3);
    }
    for (const e of W.enemies) {
      g.fillStyle = e.slow > 0 ? '#b5567f' : '#d9534f'; g.beginPath(); g.arc(e.x, e.y, 12, 0, 7); g.fill();
      g.fillStyle = '#1f242c'; g.fillRect(e.x - 14, e.y - 22, 28, 4);
      g.fillStyle = '#7bd88f'; g.fillRect(e.x - 14, e.y - 22, 28 * Math.max(0, e.hp / e.max), 4);
    }
    for (const s of W.shots) { g.strokeStyle = `rgba(255,243,176,${1 - s.age / .12})`; g.lineWidth = 3; g.beginPath(); g.moveTo(s.x1, s.y1); g.lineTo(s.x2, s.y2); g.stroke(); }
    for (const f of W.fx) {
      if (f.kind === 'pop') { const r = 8 + f.age * 60; g.strokeStyle = `rgba(255,255,255,${1 - f.age / .35})`; g.lineWidth = 3; g.strokeRect(f.x - r / 2, f.y - r / 2, r, r); }
      if (f.kind === 'slash') { g.strokeStyle = `rgba(255,255,255,${1 - f.age / .2})`; g.lineWidth = 4; g.beginPath(); g.moveTo(f.x - 12, f.y - 12); g.lineTo(f.x + 12, f.y + 12); g.stroke(); }
      if (f.kind === 'hit') { g.fillStyle = `rgba(255,107,93,${.5 - f.age * 2})`; g.fillRect(f.x - 18, f.y - 18, 36, 36); }
    }
    for (const f of W.floats) label(f.text, f.x, f.y - f.age * 30, f.color, f.size);
  }
  function drawHud(t) {
    const ver = phase === 0 ? 'v0 · 一条路 · 一种塔' : 'v1 · 地形 · 阻挡 · 双门';
    g.fillStyle = '#0e1116cc'; g.font = MONO(24); const w = g.measureText(ver).width + 28;
    g.fillRect(0, 0, w, 44); label(ver, 14, 22, '#e8eaed', 24, 'left', MONO);
    if (phase === 3) {
      g.fillStyle = '#0e1116dd'; g.fillRect(680, 0, 280, 62);
      label('思元', 700, 31, '#97a3ba', 24, 'left');
      label(W.money.toFixed(1), 940, 31, '#ff6b3d', 40, 'right', MONO);
      label('每秒 +2', 820, 84, '#efb24a', 22, 'center');
    }
    label('演示已加速', 948, 524, '#6b7280', 16, 'right');
  }

  function frame(now) {
    if (!slide.classList.contains('active')) { rafId = null; return; }
    rafId = requestAnimationFrame(frame);
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if (!live) { g.setTransform(2, 0, 0, 2, 0, 0); g.fillStyle = '#1b1f26'; g.fillRect(0, 0, 960, 540); return; }
    simT += dt; phaseT += dt;
    if (morphing) {
      W.m = ease(clamp01(phaseT / MORPH));
      if (phaseT >= MORPH) morphing = false;
    }
    step(dt);
    for (const s of W.shots) s.age += dt; W.shots = W.shots.filter(s => s.age < .12);
    for (const f of W.fx) f.age += dt; W.fx = W.fx.filter(f => f.kind === 'mist' ? (f.pulses > 0 || f.next > -.2) : f.age < .35);
    for (const f of W.floats) f.age += dt; W.floats = W.floats.filter(f => f.age < 1.6);

    g.setTransform(2, 0, 0, 2, 0, 0);
    g.fillStyle = '#1b1f26'; g.fillRect(0, 0, 960, 540);
    phase === 0 ? drawV0() : drawV1();
    drawUnits(); drawHud(simT);
    g.globalAlpha = 1;
  }
  let live = false;
  function ensureLoop() {
    if (rafId != null) return;
    last = performance.now();
    rafId = requestAnimationFrame(t => { last = t; frame(t); });
  }
  const stop = () => {
    live = false;
    if (rafId != null) { cancelAnimationFrame(rafId); rafId = null; }
  };
  const onStep = e => {
    live = true; slide.classList.add('live');
    setStage(e.detail);
    ensureLoop();
  };
  slide.addEventListener('enter', () => { reset(); live = true; slide.classList.add('live'); ensureLoop(); });
  slide.addEventListener('step', onStep);
  slide.addEventListener('leave', stop);
  if (slide.classList.contains('active')) {
    reset(); live = true; slide.classList.add('live');
    setStage(Number(slide.dataset.k || 0));
    ensureLoop();
  }
})();
