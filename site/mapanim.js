'use strict';
/* 正文 3 · 地图：灰盒原型翻面成手绘草图 → 画成 13×9 标准格 → 地图素材逐格铺满。
   格子类型取自 src/maps/siyuan-lake.json（data.js 中的 MAP_SY）；思源湖成图与格子没有平移（campus-art.json 的 shift 为 0）。 */
(() => {
  const stage = document.getElementById('mapStage');
  const slide = stage.closest('.slide');
  const qs = [...slide.querySelectorAll('.mapsl-qs li')];
  const M = window.MAP_SY, C = M.columns, R = M.rows, N = C * R;
  const SW = 1224, SH = 748;
  const ROAD = new Set(M.roads), HIGH = new Set(M.terraces), BLOCK = new Set(M.blockers), WATER = new Set(M.water), RAFT = new Set(M.rafts);
  const type = t => RAFT.has(t) ? 'raft' : WATER.has(t) ? 'water' : ROAD.has(t) ? 'road' : HIGH.has(t) ? 'high' : BLOCK.has(t) ? 'block' : 'grass';
  stage.style.setProperty('--cols', C); stage.style.setProperty('--rows', R);
  stage.style.setProperty('--art', 'url(img/siyuan-lake.webp)');

  /* 灰盒正面：沿用 11/19 原型的双门关卡 */
  (function drawFront() {
    const cv = stage.querySelector('.front canvas'), g = cv.getContext('2d');
    g.fillStyle = '#1b1f26'; g.fillRect(0, 0, cv.width, cv.height);
    const k = 1210 / 960; g.scale(k, k);   // 与上一页原型画布同尺寸同位置，翻页时无缝接上
    g.strokeStyle = '#ffffff10'; g.lineWidth = 1;
    for (let x = 0; x <= 960; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 540); g.stroke(); }
    for (let y = 0; y <= 540; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(960, y); g.stroke(); }
    for (const [c, r, w, h] of [[2, 4, 4, 2], [7, 5, 4, 3], [10, 9, 5, 2], [16, 5, 4, 2]]) {
      g.fillStyle = '#3c4656'; g.fillRect(c * 40, r * 40, w * 40, h * 40); g.fillStyle = '#56627a'; g.fillRect(c * 40, r * 40, w * 40, 5);
      g.strokeStyle = '#6c7a94'; g.lineWidth = 2; g.strokeRect(c * 40 + 1, r * 40 + 1, w * 40 - 2, h * 40 - 2);
    }
    const road = pts => { g.strokeStyle = '#6b5d4a'; g.lineWidth = 40; g.lineCap = 'square'; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };
    road([[0, 140], [260, 140], [260, 340], [620, 340], [620, 180], [860, 180]]);
    road([[0, 460], [380, 460], [380, 340]]); road([[620, 340], [860, 340]]);
    road([[100, 140], [100, 60], [220, 60], [220, 140]]); road([[420, 340], [420, 260], [540, 260], [540, 340]]);
    for (const [x, y] of [[860, 180], [860, 340]]) {
      g.fillStyle = '#3d7dd8'; g.fillRect(x - 30, y - 30, 60, 60); g.strokeStyle = '#cfe0ff'; g.lineWidth = 3; g.strokeRect(x - 30, y - 30, 60, 60);
      g.fillStyle = '#10243f'; g.fillRect(x - 20, y - 16, 40, 28); g.fillStyle = '#cfe0ff'; g.fillRect(x - 6, y + 14, 12, 6);
    }
    g.fillStyle = '#5c564f'; g.fillRect(463, 330, 34, 30); g.fillStyle = '#b9afa3'; g.fillRect(463, 323, 34, 26); g.strokeStyle = '#2a2622'; g.lineWidth = 3; g.strokeRect(463, 323, 34, 37);
    g.fillStyle = '#7ccfb0'; g.fillRect(163, 123, 34, 34); g.strokeStyle = '#0e2a22'; g.lineWidth = 3; g.strokeRect(163, 123, 34, 34);
    const dia = (x, y) => { g.fillStyle = '#e49ad1'; g.beginPath(); g.moveTo(x, y - 18); g.lineTo(x + 18, y); g.lineTo(x, y + 18); g.lineTo(x - 18, y); g.closePath(); g.fill(); };
    dia(180, 220); dia(380, 300);
    g.fillStyle = '#ffb3c8'; g.beginPath(); g.arc(700, 240, 17, 0, 7); g.fill(); g.strokeStyle = '#4a1f2c'; g.lineWidth = 3; g.stroke();
  })();

  /* 标准格线 */
  const svg = stage.querySelector('.gridlines');
  const cw = SW / C, ch = SH / R;
  let lines = '';
  for (let c = 0; c <= C; c++) lines += `<line x1="${c * cw}" y1="0" x2="${c * cw}" y2="${SH}" style="transition-delay:${c * 40}ms"/>`;
  for (let r = 0; r <= R; r++) lines += `<line x1="0" y1="${r * ch}" x2="${SW}" y2="${r * ch}" style="transition-delay:${r * 40 + 200}ms"/>`;
  svg.innerHTML = lines;

  /* 道路铺设顺序：从两个入口同时广度优先，铺到守护点 */
  const adj = new Map(M.roads.map(t => [t, []]));
  for (const [a, b] of M.edges) { adj.get(a).push(b); adj.get(b).push(a); }
  const roadOrder = [], seen = new Set(M.gates.map(g => g.tile));
  let q = M.gates.map(g => g.tile);
  while (q.length) { const nq = []; for (const t of q) { roadOrder.push(t); for (const n of adj.get(t)) if (!seen.has(n)) { seen.add(n); nq.push(n); } } q = nq; }

  /* 方块交大地标（成图上的建筑，按格对齐的范围），铺完地面后一栋栋叠起来，最后是主楼 */
  const LM = [[0, 6, 3, 5], [0, 3, 3, 3], [0, 0, 3, 3], [8, 0, 3, 2], [15, 8, 3, 3], [15, 5, 2, 3], [8, 4, 7, 3]];
  const lmOf = t => LM.findIndex(([c, r, w, h]) => t % C >= c && t % C < c + w && Math.floor(t / C) >= r && Math.floor(t / C) < r + h);
  const lmsBox = stage.querySelector('.lms');
  const cellsBox = stage.querySelector('.cells'), tilesBox = stage.querySelector('.tiles'), marksBox = stage.querySelector('.marks');
  let timers = [];
  const at = (s, fn) => timers.push(setTimeout(fn, s * 1000));
  const step = i => qs.forEach((li, k) => li.className = k < i ? 'done' : k === i ? 'on' : '');

  function build() {
    cellsBox.innerHTML = ''; tilesBox.innerHTML = ''; marksBox.innerHTML = ''; lmsBox.innerHTML = '';
    for (let t = 0; t < N; t++) {
      const c = document.createElement('i'); c.className = type(t); cellsBox.appendChild(c);
      const tile = document.createElement('i');
      tile.style.backgroundPosition = `${(t % C) / (C - 1) * 100}% ${Math.floor(t / C) / (R - 1) * 100}%`;
      tilesBox.appendChild(tile);
      const mk = document.createElement('div'); mk.className = 'mk-slot'; marksBox.appendChild(mk);
    }
  }

  function play() {
    timers.forEach(clearTimeout); timers = [];
    stage.className = 'mapsl-stage'; svg.classList.remove('draw', 'fade');
    build(); step(-1);
    const cells = [...cellsBox.children], tiles = [...tilesBox.children], slots = [...marksBox.children];

    // ① 原型翻面成草图
    at(1.0, () => { step(0); stage.classList.add('flipped'); });
    // ② 画格线、按类型填格
    at(3.4, () => { step(1); svg.classList.add('draw'); });
    at(4.3, () => stage.classList.add('sketch-dim'));
    const order = [...Array(N).keys()].sort((a, b) => ((a % C) + Math.floor(a / C)) - ((b % C) + Math.floor(b / C)));
    order.forEach((t, i) => at(4.4 + i * 0.011, () => cells[t].classList.add('on')));
    // ③ 铺素材：先草地、高台和建筑，再沿路线铺道路
    const T0 = 7.6;
    at(T0, () => { step(2); stage.classList.add('tiling', 'sketch-gone'); });
    const ground = order.filter(t => !ROAD.has(t) && lmOf(t) < 0);
    ground.forEach((t, i) => at(T0 + 0.2 + i * 0.02, () => tiles[t].classList.add('in')));
    // 地标：先闪一下占地虚线框，再把建筑切成一层层从上方落下叠好
    const lmStart = T0 + 0.5 + ground.length * 0.02;
    LM.forEach(([c, r, w, h], i) => {
      const t0 = lmStart + i * 0.5, n = h * 3, sh = h * ch / n;
      at(t0, () => {
        const box = document.createElement('div'); box.className = 'lm plan';
        Object.assign(box.style, { left: c * cw + 'px', top: r * ch + 'px', width: w * cw + 'px', height: h * ch + 'px' });
        for (let k = 0; k < n; k++) {
          const sl = document.createElement('i'); sl.className = 'sl';
          Object.assign(sl.style, { top: k * sh + 'px', height: sh + 1 + 'px', backgroundPosition: `${-c * cw}px ${-(r * ch + k * sh)}px` });
          box.appendChild(sl);
        }
        lmsBox.appendChild(box);
        const sls = [...box.querySelectorAll('.sl')].reverse();
        sls.forEach((sl, k) => at(0.25 + k * 0.045, () => sl.classList.add('in')));
        at(0.25 + n * 0.045 + 0.2, () => box.classList.remove('plan'));
      });
    });
    const roadStart = lmStart + LM.length * 0.5 + 0.6;
    roadOrder.forEach((t, i) => at(roadStart + i * 0.05, () => tiles[t].classList.add('in')));
    const end = roadStart + roadOrder.length * 0.05 + 0.4;
    at(end, () => { stage.classList.add('cells-gone'); svg.classList.add('fade'); });
    // 入口与守护点
    const mark = (tile, cls, text, d) => at(end + d, () => {
      const el = slots[tile]; el.className = `mk ${cls} in`; el.innerHTML = `<b>${text}</b>`;
    });
    M.gates.forEach((g, i) => mark(g.tile, 'gate', g.name, 0.3 + i * 0.25));
    M.screens.forEach((s, i) => mark(s.tile, 'goal', `${s.name} · 守护点`, 0.9 + i * 0.25));
    at(end + 1.4, () => { stage.classList.add('done'); step(3); });
  }

  slide.addEventListener('enter', play);
  slide.addEventListener('leave', () => { timers.forEach(clearTimeout); timers = []; });
  if (slide.classList.contains('active')) play();
})();
