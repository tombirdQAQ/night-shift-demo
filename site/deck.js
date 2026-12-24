'use strict';
/* ================= 舞台与翻页 ================= */
const stage = document.getElementById('stage');
const slides = [...document.querySelectorAll('.slide')];
const notesEl = document.getElementById('notes');
const viewport = document.getElementById('viewport');
const present = document.getElementById('present');
const hint = document.getElementById('hint');
let cur = 0, step = 0;

// 以实际投影区域为准，保留画布、精灵和二维码的原始比例。
function fit() {
  const scale = Math.min(viewport.clientWidth / stage.offsetWidth, viewport.clientHeight / stage.offsetHeight);
  stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
}
new ResizeObserver(fit).observe(viewport);
fit();

function syncFullscreen() {
  document.body.classList.toggle('presenting', !!(document.fullscreenElement || document.webkitFullscreenElement));
  fit();
}
for (const event of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(event, syncFullscreen);
async function toggleFullscreen() {
  present.blur();
  hint.hidden = true;
  try {
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    } else {
      const root = document.documentElement;
      await (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
    }
  } catch {
    hint.textContent = '请使用浏览器菜单进入全屏';
    hint.hidden = false;
  }
}
present.addEventListener('click', toggleFullscreen);

const frags = s => [...s.querySelectorAll('.f')];
const stepsOf = s => s.dataset.steps ? Number(s.dataset.steps) : frags(s).length;

function updatePageno() {
  const s = slides[cur];
  const totalSteps = stepsOf(s);
  const el = document.getElementById('pageno');
  el.textContent = totalSteps > 0
    ? `${cur + 1} / ${slides.length} · ${step + 1}/${totalSteps + 1}`
    : `${cur + 1} / ${slides.length}`;
}

function applyStep(s, k) {
  s.dataset.k = k;
  window.pageLink?.changed();
  frags(s).forEach((f, i) => f.classList.toggle('on', i < k));
  updatePageno();
  s.dispatchEvent(new CustomEvent('step', { detail: k }));
}

window.goStep = k => {
  if (wiping) return;
  const s = slides[cur];
  const max = stepsOf(s);
  if (max <= 0) return;
  step = Math.max(0, Math.min(max, k));
  applyStep(s, step);
};

function go(n, k = 0) {
  n = Math.max(0, Math.min(slides.length - 1, n));
  const changed = n !== cur || !slides[n].classList.contains('active');
  slides.forEach((s, i) => { s.classList.toggle('active', i === n); s.classList.toggle('past', i < n); });
  const s = slides[n];
  if (changed) { slides[cur]?.dispatchEvent(new Event('leave')); cur = n; s.dispatchEvent(new Event('enter')); }
  step = k; applyStep(s, k);
  updatePageno();
  notesEl.textContent = s.querySelector('aside.notes')?.textContent ?? '';
  history.replaceState(null, '', '#' + (n + 1));
}
/* 像素转场：方块随机铺满旧页 → 换页 → 方块随机散开（用于进入 data-trans="pixel" 的页） */
let wiping = false;
function pixelWipe(swap) {
  wiping = true;
  const cv = document.createElement('canvas'); cv.width = 1920; cv.height = 1080; cv.className = 'wipe'; stage.appendChild(cv);
  const g = cv.getContext('2d'), B = 80, cols = 24, rows = 14, cells = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push([c, r, Math.random()]);
  const pal = ['#0e131e', '#0e131e', '#0e131e', '#161d2b', '#1e2738', '#efb24a'];
  cells.forEach(c => c.push(pal[Math.random() < .06 ? 5 : Math.floor(Math.random() * 5)]));
  const IN = 320, HOLD = 120, OUT = 460, t0 = performance.now();
  let swapped = false;
  const tickW = now => {
    const t = now - t0; g.clearRect(0, 0, 1920, 1080);
    for (const [c, r, k, col] of cells) {
      const on = t < IN ? k < t / IN : t < IN + HOLD ? true : k >= (t - IN - HOLD) / OUT;
      if (!on) continue;
      g.fillStyle = t >= IN && col === '#efb24a' && t > IN + HOLD * .5 ? '#0e131e' : col; g.fillRect(c * B, r * B, B, B);
    }
    if (!swapped && t >= IN) { swapped = true; swap(); }
    if (t < IN + HOLD + OUT) requestAnimationFrame(tickW); else { cv.remove(); wiping = false; }
  };
  requestAnimationFrame(tickW);
}
/* 均衡器转场：一排频谱柱从底部涨满屏幕 → 换页 → 柱子落下（用于进入 data-trans="eq" 的页） */
function eqWipe(swap) {
  wiping = true;
  const cv = document.createElement('canvas'); cv.width = 1920; cv.height = 1080; cv.className = 'wipe'; stage.appendChild(cv);
  const g = cv.getContext('2d'), N = 48, CW = 1920 / N, caps = ['#efb24a', '#ffd58a', '#7ccfb0', '#ff6b3d'];
  const cols = Array.from({ length: N }, (_, i) => ({ d: (Math.sin(i * 1.7) * .5 + .5) * .45 + Math.random() * .12, d2: Math.random() * .4, c: caps[i % 4] }));
  const IN = 420, HOLD = 260, OUT = 480, t0 = performance.now(); let swapped = false;
  const e = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 - (1 - x) ** 3;
  const tickE = now => {
    const t = now - t0; g.clearRect(0, 0, 1920, 1080);
    for (let i = 0; i < N; i++) {
      const c = cols[i];
      const h = t < IN + HOLD ? e((t / IN - c.d) / .55) : 1 - e(((t - IN - HOLD) / OUT - c.d2) / .6);
      const hh = h * 1110; if (hh <= 0) continue;
      g.fillStyle = '#0e131e'; g.fillRect(i * CW, 1080 - hh, CW + 1, hh);
      g.fillStyle = c.c; g.fillRect(i * CW + 3, 1080 - hh, CW - 6, 14);
    }
    if (!swapped && t >= IN + 60) { swapped = true; swap(); }
    if (t < IN + HOLD + OUT + 200) requestAnimationFrame(tickE); else { cv.remove(); wiping = false; }
  };
  requestAnimationFrame(tickE);
}
/* 代码转场：一行行代码字符从上往下打满屏幕 → 换页 → 字符随机熄灭（用于进入 data-trans="code" 的页） */
function codeWipe(swap) {
  wiping = true;
  const cv = document.createElement('canvas'); cv.width = 1920; cv.height = 1080; cv.className = 'wipe'; stage.appendChild(cv);
  const g = cv.getContext('2d'), CW = 24, RH = 40, COLS = 80, ROWS = 27;
  const SRC = 'export function update(state, dt) { const events = []; if (state.outcome !== playing) return events; advance(state, dt, events); events.push({ type: shot }); return events; } ';
  const cells = [];
  for (let r = 0; r < ROWS; r++) {
    const indent = (r * 7) % 5 * 2, len = 30 + ((r * 37) % 46);
    for (let c = 0; c < COLS; c++) {
      const ch = c >= indent && c < indent + len ? SRC[(r * 31 + c) % SRC.length] : ' ';
      cells.push({ r, c, ch, kin: r / ROWS * .7 + c / COLS * .25, kout: Math.random(), col: /[{}()\[\];=]/.test(ch) ? '#efb24a' : /[a-z]/.test(ch) ? '#7ccfb0' : '#8a97b0' });
    }
  }
  const IN = 420, HOLD = 140, OUT = 460, t0 = performance.now(); let swapped = false;
  g.font = '600 30px "Demo Mono", "Demo Sans", ui-monospace, "SF Mono", Menlo, monospace'; g.textBaseline = 'top';
  const tickC = now => {
    const t = now - t0; g.clearRect(0, 0, 1920, 1080);
    const pIn = t / IN, pOut = (t - IN - HOLD) / OUT;
    for (const k of cells) {
      const on = t < IN + HOLD ? k.kin < pIn * 1.05 : k.kout > pOut;
      if (!on) continue;
      g.fillStyle = '#0e131e'; g.fillRect(k.c * CW, k.r * RH, CW + 1, RH + 1);
      if (k.ch !== ' ') { const fresh = t < IN && pIn - k.kin < .06; g.fillStyle = fresh ? '#ffffff' : k.col; g.fillText(k.ch, k.c * CW + 3, k.r * RH + 5); }
    }
    if (!swapped && t >= IN + 40) { swapped = true; swap(); }
    if (t < IN + HOLD + OUT + 60) requestAnimationFrame(tickC); else { cv.remove(); wiping = false; }
  };
  requestAnimationFrame(tickC);
}
/* 寻路转场：格子从左侧起点像搜索一样一圈圈铺开（前沿亮色），铺满后亮出一条路径 → 换页 → 从路径向上下两边退去（用于 data-trans="path"） */
function pathWipe(swap) {
  wiping = true;
  const cv = document.createElement('canvas'); cv.width = 1920; cv.height = 1080; cv.className = 'wipe'; stage.appendChild(cv);
  const g = cv.getContext('2d'), S = 60, C = 32, R = 18, r0 = 9, cells = [];
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) cells.push({ r, c, d: c + Math.abs(r - r0) * 1.15 + Math.random() * 2.5, o: Math.abs(r - r0) + Math.random() * 1.5 });
  const maxD = Math.max(...cells.map(k => k.d)), maxO = Math.max(...cells.map(k => k.o));
  const route = []; let rr = r0; for (let c = 0; c < C; c++) { route.push([c, rr]); if (c % 6 === 3) { rr += c < 16 ? -1 : 1; route.push([c, rr]); } }
  const IN = 460, HOLD = 260, OUT = 460, t0 = performance.now(); let swapped = false;
  const tickP = now => {
    const t = now - t0; g.clearRect(0, 0, 1920, 1080);
    const front = t / IN * (maxD + 3), back = (t - IN - HOLD) / OUT * (maxO + 1);
    for (const k of cells) {
      const on = t < IN + HOLD ? k.d < front : k.o >= back;
      if (!on) continue;
      const edge = t < IN && front - k.d < 2.2;
      g.fillStyle = edge ? '#2b1f0c' : '#0e131e'; g.fillRect(k.c * S, k.r * S, S, S);
      g.strokeStyle = edge ? '#efb24a' : '#1e2738'; g.lineWidth = edge ? 3 : 1; g.strokeRect(k.c * S + 1.5, k.r * S + 1.5, S - 3, S - 3);
    }
    if (t >= IN * .85) {
      const k = Math.min(1, (t - IN * .85) / (HOLD + IN * .15)), n = Math.ceil(route.length * k), fade = t > IN + HOLD ? Math.max(0, 1 - (t - IN - HOLD) / (OUT * .6)) : 1;
      g.save(); g.globalAlpha = fade; g.strokeStyle = '#ffd58a'; g.lineWidth = 10; g.lineJoin = 'round'; g.shadowColor = '#efb24a'; g.shadowBlur = 18; g.beginPath();
      route.slice(0, n).forEach(([c, r], i) => i ? g.lineTo(c * S + S / 2, r * S + S / 2) : g.moveTo(c * S + S / 2, r * S + S / 2)); g.stroke(); g.restore();
    }
    if (!swapped && t >= IN + 40) { swapped = true; swap(); }
    if (t < IN + HOLD + OUT + 60) requestAnimationFrame(tickP); else { cv.remove(); wiping = false; }
  };
  requestAnimationFrame(tickP);
}
/* 石墩转场：一整块像素石板从上方砸下盖满屏幕（落地扬尘、画面一震）→ 换页 → 石板碎成方块往下掉（用于 data-trans="stone"） */
function stoneWipe(swap) {
  wiping = true;
  const cv = document.createElement('canvas'); cv.width = 1920; cv.height = 1080; cv.className = 'wipe'; stage.appendChild(cv);
  const g = cv.getContext('2d'), B = 120, COLS = 16, ROWS = 9;
  // 预先画好石板：每块 120 px 的石砖，带像素噪点、高光和暗边
  const slab = document.createElement('canvas'); slab.width = 1920; slab.height = 1080; const sg = slab.getContext('2d');
  const tones = ['#7d766d', '#857e74', '#8f877c', '#776f66'];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const x = c * B, y = r * B; sg.fillStyle = tones[(r * 7 + c * 3) % 4]; sg.fillRect(x, y, B, B);
    for (let k = 0; k < 26; k++) { sg.fillStyle = Math.random() < .5 ? '#9c948a' : '#6a635b'; const px = 12 * Math.floor(Math.random() * 10); sg.fillRect(x + px, y + 12 * Math.floor(Math.random() * 10), 12, 12); }
    sg.fillStyle = '#b9afa3'; sg.fillRect(x, y, B, 8); sg.fillStyle = '#4c463f'; sg.fillRect(x, y + B - 8, B, 8); sg.fillRect(x + B - 6, y, 6, B);
  }
  const blocks = []; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) blocks.push({ r, c, d: (ROWS - 1 - r) * .06 + Math.random() * .25, vx: (Math.random() - .5) * 300, rot: (Math.random() - .5) * 1.2 });
  const dust = Array.from({ length: 60 }, () => ({ x: Math.random() * 1920, vx: (Math.random() - .5) * 900, vy: -200 - Math.random() * 500, s: 10 + Math.random() * 22 }));
  const DROP = 320, HOLD = 260, OUT = 1400, t0 = performance.now(); let swapped = false, shook = false;
  const tickS = now => {
    const t = now - t0; g.clearRect(0, 0, 1920, 1080);
    if (t < DROP) { const k = t / DROP, y = -1080 * (1 - k * k); g.drawImage(slab, 0, y); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, y + 1080, 1920, 40); }
    else if (t < DROP + HOLD) {
      g.drawImage(slab, 0, 0);
      if (!shook) { shook = true; stage.animate([{ translate: '0 0' }, { translate: '-10px 8px' }, { translate: '8px -6px' }, { translate: '-4px 3px' }, { translate: '0 0' }], { duration: 260, composite: 'add' }); }
      const dt = (t - DROP) / 1000;
      for (const p of dust) { g.fillStyle = `rgba(185,175,163,${Math.max(0, .8 - dt * 2.4)})`; g.fillRect(p.x + p.vx * dt, 1060 + p.vy * dt + 900 * dt * dt, p.s, p.s); }
    } else {
      const dt = (t - DROP - HOLD) / 1000;
      for (const b of blocks) {
        const tt = dt - b.d, sx = b.c * B, sy = b.r * B;
        if (tt <= 0) { g.drawImage(slab, sx, sy, B, B, sx, sy, B, B); continue; }
        const y = sy + 2600 * tt * tt, x = sx + b.vx * tt; if (y > 1100) continue;
        g.save(); g.translate(x + B / 2, y + B / 2); g.rotate(b.rot * tt * 2); g.drawImage(slab, sx, sy, B, B, -B / 2, -B / 2, B, B); g.restore();
      }
    }
    if (!swapped && t >= DROP + 40) { swapped = true; swap(); }
    if (t < DROP + HOLD + OUT) requestAnimationFrame(tickS); else { cv.remove(); wiping = false; }
  };
  requestAnimationFrame(tickS);
}
/* 贴纸转场：一张张交我贴啪啪贴满屏幕 → 换页 → 贴纸一张张被揭起飞走（用于 data-trans="sticker"） */
const STICKER_SHEET = new Image(); STICKER_SHEET.src = 'img/stickers.png';
function stickerWipe(swap) {
  wiping = true;
  const cv = document.createElement('canvas'); cv.width = 1920; cv.height = 1080; cv.className = 'wipe'; stage.appendChild(cv);
  const g = cv.getContext('2d'), W = 400, Hh = 340, COLS = 7, ROWS = 5;
  const RIM = { c: '#2d394f', r: '#5b8fe0', l: '#efb24a' };
  // 预先画好每张贴：白色模切边 + 深色卡底 + 放大的像素插图 + 底部档次色条
  function card(art, kind) {
    const c = document.createElement('canvas'); c.width = W; c.height = Hh; const k = c.getContext('2d');
    k.fillStyle = '#f3eee0'; k.fillRect(0, 0, W, Hh);
    k.fillStyle = kind === 'l' ? '#3a2a0c' : kind === 'r' ? '#172440' : '#1e2738'; k.fillRect(16, 16, W - 32, Hh - 32);
    k.fillStyle = RIM[kind]; k.fillRect(16, Hh - 44, W - 32, 28);
    if (STICKER_SHEET.complete && STICKER_SHEET.naturalWidth) {
      k.imageSmoothingEnabled = false;
      k.drawImage(STICKER_SHEET, (art % 10) * 48, Math.floor(art / 10) * 48, 48, 48, W / 2 - 120, 28, 240, 240);
    }
    return c;
  }
  const arts = Array.from({ length: 58 }, (_, i) => i).sort(() => Math.random() - .5);
  const cards = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const art = arts[cards.length % arts.length], kind = art >= 50 ? 'l' : [4, 6, 8, 9, 18, 19, 31, 39, 40, 41, 42, 43, 44, 45, 49, 17, 26, 22].includes(art) ? 'r' : 'c';
    cards.push({ img: card(art, kind), x: c * 320 + (Math.random() - .5) * 16, y: r * 270 + (Math.random() - .5) * 14, rot: (Math.random() - .5) * .16, d: 0, o: 0, ox: (Math.random() - .5) * 2, orot: (Math.random() - .5) * 2.4 });
  }
  // 落下顺序：从中间往外一圈圈贴；揭起顺序随机
  const mid = [960, 540]; cards.forEach(k => k.dist = Math.hypot(k.x - mid[0], k.y - mid[1]) + Math.random() * 260);
  const order = [...cards].sort((a, b) => a.dist - b.dist); order.forEach((k, i) => k.d = i * 22);
  const out = [...cards].sort(() => Math.random() - .5); out.forEach((k, i) => k.o = i * 20);
  const SLAP = 130, IN = order.at(-1).d + SLAP, HOLD = 160, OUTD = 420, END = IN + HOLD + out.at(-1).o + OUTD, t0 = performance.now();
  let swapped = false, thud = false;
  const draw = (k, sc, dx, dy, rot, alpha) => {
    g.save(); g.globalAlpha = alpha; g.translate(k.x + dx, k.y + dy); g.rotate(k.rot + rot); g.scale(sc, sc);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(-W / 2 + 10 * sc, -Hh / 2 + 14 * sc, W, Hh);
    g.drawImage(k.img, -W / 2, -Hh / 2); g.restore();
  };
  const tickK = now => {
    const t = now - t0; g.clearRect(0, 0, 1920, 1080);
    if (t < IN + HOLD) {
      for (const k of order) {
        const u = (t - k.d) / SLAP; if (u <= 0) continue;
        const e = Math.min(1, u), sc = 1 + .45 * (1 - e) * (1 - e) - (u > 1 && u < 1.6 ? .03 * Math.sin((u - 1) / .6 * Math.PI) : 0);
        draw(k, sc, 0, 0, (1 - e) * .25, Math.min(1, e * 2));
      }
      if (!thud && t > IN) { thud = true; stage.animate([{ translate: '0 0' }, { translate: '-6px 5px' }, { translate: '4px -3px' }, { translate: '0 0' }], { duration: 200, composite: 'add' }); }
    } else {
      const tt = t - IN - HOLD;
      // 先画还贴着的，再画正在揭起的（揭起的在最上层）
      const flying = [];
      for (const k of order) { const u = (tt - k.o) / OUTD; if (u <= 0) draw(k, 1, 0, 0, 0, 1); else if (u < 1) flying.push([k, u]); }
      for (const [k, u] of flying) { const e = u * u; draw(k, 1 + .25 * u, k.ox * 500 * e, -900 * e - 40 * u, k.orot * e, 1 - e); }
    }
    if (!swapped && t >= IN + HOLD / 2) { swapped = true; swap(); }
    if (t < END) requestAnimationFrame(tickK); else { cv.remove(); wiping = false; }
  };
  requestAnimationFrame(tickK);
}
/* 种子转场：一格格随机数从左上斜着翻满屏幕、不停跳动 → 换页 → 数字锁定，格子按随机顺序一格格熄灭（用于 data-trans="seed"） */
function seedWipe(swap) {
  wiping = true;
  const cv = document.createElement('canvas'); cv.width = 1920; cv.height = 1080; cv.className = 'wipe'; stage.appendChild(cv);
  const g = cv.getContext('2d'), CW = 160, CH = 90, COLS = 12, ROWS = 12;
  const cells = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) cells.push({ c, r, d: (c + r) * 22, o: Math.random() * 520, v: Math.random(), hot: Math.random() < .12 });
  const IN = (COLS + ROWS - 2) * 22 + 160, HOLD = 220, OUT = 520 + 180, t0 = performance.now();
  let swapped = false, last = 0;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '44px "Fusion Pixel", "Demo Sans", monospace';
  const tickD = now => {
    const t = now - t0; g.clearRect(0, 0, 1920, 1080);
    const roll = now - last > 55; if (roll) last = now;
    for (const k of cells) {
      let a = Math.min(1, (t - k.d) / 160); if (a <= 0) continue;
      let sy = 1;
      if (t > IN + HOLD) { const u = (t - IN - HOLD - k.o) / 180; if (u >= 1) continue; if (u > 0) sy = 1 - u * u; }
      if (roll && t < IN + HOLD * .6) k.v = Math.random();
      const x = k.c * CW, y = k.r * CH, h = CH * sy * (a < 1 ? .6 + .4 * a : 1), yy = y + (CH - h) / 2;
      g.fillStyle = a < 1 ? `rgba(255,213,138,${1 - a})` : '#0b1020'; g.fillRect(x, yy, CW, h);
      if (a < 1) { g.globalAlpha = a; g.fillStyle = '#0b1020'; g.fillRect(x, yy, CW, h); g.globalAlpha = 1; }
      g.strokeStyle = '#1e2738'; g.lineWidth = 2; g.strokeRect(x + 1, yy + 1, CW - 2, h - 2);
      if (sy > .35) {
        g.save(); g.translate(x + CW / 2, y + CH / 2); g.scale(1, sy);
        g.fillStyle = k.hot ? '#ff6b3d' : '#ffd58a'; g.globalAlpha = a; g.fillText('.' + String(Math.floor(k.v * 100)).padStart(2, '0'), 0, 2); g.restore();
      }
    }
    if (!swapped && t >= IN + HOLD / 2) { swapped = true; swap(); }
    if (t < IN + HOLD + OUT) requestAnimationFrame(tickD); else { cv.remove(); wiping = false; }
  };
  requestAnimationFrame(tickD);
}
/* 测试转场：整屏是一根进度条，绿色从左扫到右、中间数到 558 / 558 → 换页 → 绿条分成七条各模块颜色的横条，左右交错抽走（用于 data-trans="test"） */
function testWipe(swap) {
  wiping = true;
  const cv = document.createElement('canvas'); cv.width = 1920; cv.height = 1080; cv.className = 'wipe'; stage.appendChild(cv);
  const g = cv.getContext('2d'), N = 558, COLORS = ['#efb24a', '#c9a6e8', '#7a86b8', '#ff9b5e', '#8dc7d1', '#f7d995', '#97a3ba'], SH = 1080 / 7;
  const FADE = 140, FILL = 720, HOLD = 260, OUT = 620, STAG = 55, t0 = performance.now();
  const font = '700 150px "Fusion Pixel", "Demo Sans", monospace';
  const text = (k, color) => { k.font = font; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillStyle = color; };
  // 抽走阶段要用的整屏画面：七条模块色横条 + 已经数满的 558 / 558
  const full = document.createElement('canvas'); full.width = 1920; full.height = 1080; const fg = full.getContext('2d');
  COLORS.forEach((c, i) => { fg.fillStyle = c; fg.fillRect(0, Math.round(i * SH), 1920, Math.ceil(SH) + 1); });
  text(fg, '#0e131e'); fg.fillText(`✓ ${N} / ${N}`, 960, 540);
  let swapped = false;
  const tickT = now => {
    const t = now - t0; g.clearRect(0, 0, 1920, 1080);
    if (t < FADE + FILL + HOLD) {
      const a = Math.min(1, t / FADE), p = Math.max(0, Math.min(1, (t - FADE) / FILL)), e = 1 - Math.pow(1 - p, 2.2), w = 1920 * e;
      g.globalAlpha = a; g.fillStyle = '#0b1020'; g.fillRect(0, 0, 1920, 1080);
      const label = p < 1 ? `${Math.round(N * e)} / ${N}` : `✓ ${N} / ${N}`;
      if (t < FADE + FILL) {
        text(g, '#7bd88f'); g.fillText(label, 960, 540);
        g.save(); g.beginPath(); g.rect(0, 0, w, 1080); g.clip(); g.fillStyle = '#7bd88f'; g.fillRect(0, 0, 1920, 1080); text(g, '#0e131e'); g.fillText(label, 960, 540);
        g.fillStyle = '#ffffff55'; g.fillRect(w - 18, 0, 18, 1080); g.restore();
      } else {
        // 跑满后绿色化成七条模块色
        const k = Math.min(1, (t - FADE - FILL) / 200);
        g.fillStyle = '#7bd88f'; g.fillRect(0, 0, 1920, 1080); g.globalAlpha = k; g.drawImage(full, 0, 0); g.globalAlpha = 1;
        if (k < 1) { text(g, '#0e131e'); g.globalAlpha = 1 - k; g.fillText(label, 960, 540); }
      }
      g.globalAlpha = 1;
    } else {
      const tt = t - FADE - FILL - HOLD;
      for (let i = 0; i < 7; i++) {
        const u = Math.max(0, Math.min(1, (tt - i * STAG) / (OUT - 6 * STAG))), e = u * u * u, dx = (i % 2 ? 1 : -1) * 1980 * e, y = Math.round(i * SH), h = Math.ceil(SH) + 1;
        if (u < 1) g.drawImage(full, 0, y, 1920, h, dx, y, 1920, h);
      }
    }
    if (!swapped && t >= FADE + FILL + HOLD / 2) { swapped = true; swap(); }
    if (t < FADE + FILL + HOLD + OUT) requestAnimationFrame(tickT); else { cv.remove(); wiping = false; }
  };
  requestAnimationFrame(tickT);
}
/* 分支转场：一条条分支线带着提交点从左边长出、铺满屏幕 → 换页 → 所有分支向中间主线收拢合并，最后主线一闪消失（用于 data-trans="branch"） */
function branchWipe(swap) {
  wiping = true;
  const cv = document.createElement('canvas'); cv.width = 1920; cv.height = 1080; cv.className = 'wipe'; stage.appendChild(cv);
  const g = cv.getContext('2d'), N = 12, BH = 1080 / N, COLS = ['#1c3a33', '#2b2414', '#1b2436'], ACC = ['#7ccfb0', '#efb24a', '#55688a'];
  const bands = Array.from({ length: N }, (_, i) => ({ i, d: Math.abs(i - (N - 1) / 2) * 30 + Math.random() * 60, k: i % 3, dots: Array.from({ length: 5 }, (_, j) => 140 + j * 400 + (Math.random() - .5) * 120) }));
  const GROW = 420, IN = Math.max(...bands.map(b => b.d)) + GROW, HOLD = 160, OUT = 560, t0 = performance.now();
  let swapped = false;
  const tickB = now => {
    const t = now - t0; g.clearRect(0, 0, 1920, 1080);
    const out = Math.max(0, Math.min(1, (t - IN - HOLD) / OUT)), oe = out * out * (3 - 2 * out);
    for (const b of bands) {
      const p = Math.max(0, Math.min(1, (t - b.d) / GROW)), e = 1 - Math.pow(1 - p, 3), w = 1920 * e; if (w <= 0) continue;
      // 收拢：每条带子高度缩小并移向屏幕中线
      const y0 = b.i * BH, cy = y0 + BH / 2, ny = cy + (540 - cy) * oe, h = (BH + 1) * (1 - oe);
      if (h > .5) {
        g.fillStyle = COLS[b.k]; g.fillRect(0, ny - h / 2, w, h);
        g.fillStyle = ACC[b.k]; const lh = Math.max(2, 8 * (1 - oe)); g.fillRect(0, ny - lh / 2, w, lh);
        for (const x of b.dots) if (x < w - 20) { g.beginPath(); g.arc(x, ny, Math.max(2, 16 * (1 - oe)), 0, Math.PI * 2); g.fillStyle = '#0e131e'; g.fill(); g.lineWidth = Math.max(1, 6 * (1 - oe)); g.strokeStyle = ACC[b.k]; g.stroke(); }
      }
    }
    if (out > 0) { g.fillStyle = `rgba(123,216,143,${Math.sin(out * Math.PI)})`; g.fillRect(0, 536, 1920, 8); }
    if (!swapped && t >= IN + HOLD / 2) { swapped = true; swap(); }
    if (t < IN + HOLD + OUT) requestAnimationFrame(tickB); else { cv.remove(); wiping = false; }
  };
  requestAnimationFrame(tickB);
}
/* 胶片转场：三条胶片从两侧滑入盖满屏幕 → 换页 → 滚动慢下来，正中一格是正在播放的战斗短片 → 镜头推进这一格直到铺满（用于 data-trans="film"） */
const FILM_IMGS = ['dining-hall-gameplay.png', 'siyuan-lake-gameplay.png', 'mail-desktop@2x.png', 'title-night.png', 'dining-hall.webp', 'siyuan-lake.webp', 'title-dawn.png', 'dining-hall-sketch.jpg', 'siyuan-lake-sketch.jpg']
  .map(f => { const im = new Image(); im.src = 'img/' + f; return im; });
function filmWipe(swap) {
  wiping = true;
  window.deckBgm?.(null); // 胶片盖住画面时先收掉上一页配乐，短片开播时再起「最后防线」。
  const film = document.querySelector('.pd-live video');
  film.pause(); film.currentTime = 0;
  const cv = document.createElement('canvas'); cv.width = 1920; cv.height = 1080; cv.className = 'wipe'; stage.appendChild(cv);
  const g = cv.getContext('2d'), SH = 360, FW = 420, FH = 236, GAP = 30, HOLE = 22;
  // 预先画好每条胶片（比屏幕宽一倍，便于滚动）
  const strips = [0, 1, 2].map(r => {
    const c = document.createElement('canvas'); c.width = 3840; c.height = SH; const k = c.getContext('2d');
    k.fillStyle = '#0a0a0c'; k.fillRect(0, 0, 3840, SH);
    for (let x = 10; x < 3840; x += 48) { k.fillStyle = '#2a2620'; k.fillRect(x, 20, 26, HOLE); k.fillRect(x, SH - 20 - HOLE, 26, HOLE); }
    for (let i = 0, x = 12; x < 3840; i++, x += FW + GAP) {
      const im = FILM_IMGS[(i * 2 + r * 3) % FILM_IMGS.length], y = (SH - FH) / 2;
      k.fillStyle = '#1b1d22'; k.fillRect(x, y, FW, FH);
      if (im.complete && im.naturalWidth) { const s = Math.max(FW / im.naturalWidth, FH / im.naturalHeight), sw = FW / s, sh = FH / s; k.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) / 2, sw, sh, x, y, FW, FH); }
      k.fillStyle = '#ffffff10'; k.fillRect(x, y, FW, 3);
    }
    return c;
  });
  const IN = 520, ZOOM = 1080, PUSH = 950, t0 = performance.now(); let swapped = false;
  const tickF = now => {
    const t = now - t0, u = Math.max(0, Math.min(1, (t - ZOOM) / PUSH));
    // 按对数推进，镜头速度看起来才均匀
    const k = (1920 / FW) ** (u * u * (3 - 2 * u));
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 1920, 1080);
    g.setTransform(k, 0, 0, k, 960 * (1 - k), 540 * (1 - k));
    const rest = Math.max(0, (ZOOM - t) / 1000) ** 1.6 * 420;
    strips.forEach((c, r) => {
      const dir = r % 2 ? -1 : 1, d = r * 60;
      const e = 1 - (1 - Math.max(0, Math.min(1, (t - d) / IN))) ** 3, x = -dir * 1920 * (1 - e);
      // 停下时中间一条的第 4 格正好在屏幕正中
      const off = r === 1 ? 612 + rest : 900 - rest;
      g.drawImage(c, off, 0, 1920, SH, x, r * SH, 1920, SH);
      if (r === 1 && film.readyState >= 2) g.drawImage(film, 750 - rest + x, 540 - FH / 2, FW, FH);
    });
    if (!swapped && t >= IN + 140) { swapped = true; swap(); }
    if (t < ZOOM + PUSH) requestAnimationFrame(tickF); else { cv.remove(); wiping = false; }
  };
  requestAnimationFrame(tickF);
}
/* 天亮转场：夜色压下来 → 太阳从底部升起、天色由深蓝变成橙金 → 一片暖光 → 换页 → 暖光褪去露出清晨的结尾（用于 data-trans="dawn"） */
function dawnWipe(swap) {
  wiping = true;
  const cv = document.createElement('canvas'); cv.width = 1920; cv.height = 1080; cv.className = 'wipe'; stage.appendChild(cv);
  const g = cv.getContext('2d'), DARK = 300, RISE = 1500, FLASH = 300, OUT = 900, t0 = performance.now(); let swapped = false;
  window.deckBgm?.('morning');
  const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
  const SKY = [[[10, 16, 34], [16, 22, 48]], [[40, 30, 80], [150, 70, 90]], [[120, 70, 90], [250, 150, 80]], [[255, 214, 150], [255, 240, 205]]];
  const sky = p => { const n = SKY.length - 1, i = Math.min(n - 1, Math.floor(p * n)), k = p * n - i; return [mix(SKY[i][0], SKY[i + 1][0], k), mix(SKY[i][1], SKY[i + 1][1], k)]; };
  const rays = Array.from({ length: 14 }, (_, i) => i / 14 * Math.PI + Math.random() * .1);
  const tickW = now => {
    const t = now - t0; g.clearRect(0, 0, 1920, 1080);
    if (t < DARK + RISE + FLASH) {
      const a = Math.min(1, t / DARK), p = Math.max(0, Math.min(1, (t - DARK) / RISE)), e = p * p * (3 - 2 * p);
      const [top, bot] = sky(e), gr = g.createLinearGradient(0, 0, 0, 1080);
      gr.addColorStop(0, `rgb(${top})`); gr.addColorStop(1, `rgb(${bot})`);
      g.globalAlpha = a; g.fillStyle = gr; g.fillRect(0, 0, 1920, 1080);
      // 太阳 + 光芒
      const sy = 1240 - e * 700, R = 150 + e * 60;
      g.save(); g.translate(960, sy); g.globalAlpha = a * e * .35; g.fillStyle = '#ffe4a8';
      for (const r of rays) { g.save(); g.rotate(r + t / 4000); g.beginPath(); g.moveTo(0, 0); g.lineTo(1600, -60); g.lineTo(1600, 60); g.closePath(); g.fill(); g.restore(); }
      g.restore();
      const glow = g.createRadialGradient(960, sy, R * .4, 960, sy, R * 4);
      glow.addColorStop(0, `rgba(255,236,180,${.9 * a})`); glow.addColorStop(1, 'rgba(255,200,120,0)');
      g.globalAlpha = 1; g.fillStyle = glow; g.fillRect(0, 0, 1920, 1080);
      g.fillStyle = `rgba(255,${200 + e * 40},${120 + e * 80},${a})`; g.beginPath(); g.arc(960, sy, R, 0, Math.PI * 2); g.fill();
      // 最后一片暖光
      const f = Math.max(0, (t - DARK - RISE) / FLASH); if (f > 0) { g.fillStyle = `rgba(255,244,220,${f})`; g.fillRect(0, 0, 1920, 1080); }
    } else {
      const u = Math.min(1, (t - DARK - RISE - FLASH) / OUT); g.fillStyle = `rgba(255,244,220,${1 - u * u})`; g.fillRect(0, 0, 1920, 1080);
    }
    if (!swapped && t >= DARK + RISE + FLASH) { swapped = true; swap(); }
    if (t < DARK + RISE + FLASH + OUT) requestAnimationFrame(tickW); else { cv.remove(); wiping = false; }
  };
  requestAnimationFrame(tickW);
}
/* 封面 → 创意。等归零后再激活下一页，保留手写动画的开头。 */
let cancelIntro;
function zeroWipe(swap) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return swap();
  const cv = document.createElement('canvas');
  cv.width = 1920; cv.height = 1080; cv.className = 'wipe';
  const g = cv.getContext('2d');
  if (!g) return swap();
  stage.appendChild(cv);
  wiping = true;
  // 音乐跟画面一起倒带：倒数到 DAY 00（约 1.9 秒）时刚好归于无声——这时还没有音乐
  window.deckRewind?.(1.9);
  const start = performance.now();
  const blocks = [];
  for (let y = 0; y < 1080; y += 30) {
    for (let x = 0; x < 1920; x += 30) {
      // 先抹掉右侧成品入口，最后才是左侧标题。
      blocks.push({ x, y, at: 320 + (1920 - x) * .42 + Math.random() * 620 });
    }
  }
  let frame, fadeStart;
  cancelIntro = () => {
    cancelAnimationFrame(frame);
    cv.remove();
    cancelIntro = null;
    wiping = false;
  };
  function draw(now) {
    const t = now - start;
    if (fadeStart !== undefined) {
      const progress = (now - fadeStart) / 450;
      if (progress >= 1) return cancelIntro();
      cv.style.opacity = 1 - progress;
      frame = requestAnimationFrame(draw);
      return;
    }
    const day = Math.round(36 * Math.max(0, Math.min(1, (1900 - t) / 1650)));
    g.clearRect(0, 0, 1920, 1080);
    g.fillStyle = 'rgba(7,10,17,' + Math.min(.74, t / 380) + ')';
    g.fillRect(0, 0, 1920, 1080);
    for (const { x, y, at } of blocks) {
      if (t < at) continue;
      g.fillStyle = t < at + 70 ? '#34455d' : '#0e131e';
      g.fillRect(x, y, 30, 30);
    }

    // 磁带跟踪噪声、扫描线和错位的色通道在第 0 天停下。
    const jitter = day ? Math.sin(Math.floor(t / 65) * 17) * 5 : 0;
    if (day) {
      g.fillStyle = '#ffffff0b';
      for (let y = 0; y < 1080; y += 6) g.fillRect(0, y, 1920, 2);
      g.fillStyle = '#dbeaff56';
      const band = 1080 - (t * 1.55 % 1140);
      for (let i = 0; i < 95; i++) g.fillRect(Math.random() * 1920, band + Math.random() * 42, Math.random() * 160, 2);
    }
    g.textAlign = 'center';
    g.font = 'bold 38px "Demo Mono", "Demo Sans", monospace';
    g.fillStyle = '#efb24a';
    g.fillText(day ? '◀◀  REW' : '■  STOP', 960, 380);
    g.font = 'bold 164px "Demo Mono", "Demo Sans", monospace';
    const label = 'DAY ' + String(day).padStart(2, '0');
    if (day) {
      g.fillStyle = '#d85746'; g.fillText(label, 952 + jitter, 566);
      g.fillStyle = '#45bcbc'; g.fillText(label, 968 + jitter, 566);
    }
    g.fillStyle = '#faf4e4'; g.fillText(label, 960 + jitter, 566);
    g.fillStyle = '#435068'; g.fillRect(600, 622, 720, 8);
    g.fillStyle = '#efb24a'; g.fillRect(600, 622, day * 20, 8);
    g.fillRect(594 + day * 20, 610, 12, 32);
    g.font = '46px "Fusion Pixel", "Demo Sans", sans-serif';
    g.fillText(day ? '制作记录倒带中' : '从零开始', 960, 732);
    // 先在完整的 DAY 00 画面下换页，再与创意页同步淡化。
    if (t >= 2600) {
      fadeStart = now;
      swap();
    }
    frame = requestAnimationFrame(draw);
  }
  frame = requestAnimationFrame(draw);
}

function next(advance = () => go(cur + 1)) {
  if (wiping) return;
  const s = slides[cur];
  if (step < stepsOf(s)) { step++; applyStep(s, step); }
  else if (cur < slides.length - 1) {
    const tr = slides[cur + 1].dataset.trans;
    const fx = slides[cur + 1].intro || { zero: zeroWipe, pixel: pixelWipe, eq: eqWipe, code: codeWipe, path: pathWipe, stone: stoneWipe, sticker: stickerWipe, seed: seedWipe, test: testWipe, branch: branchWipe, film: filmWipe, dawn: dawnWipe }[tr];
    fx ? fx(advance) : advance();
  }
}
function prev() { const s = slides[cur]; if (step > 0) { step--; applyStep(s, step); } else if (cur > 0) go(cur - 1, stepsOf(slides[cur - 1])); }

addEventListener('keydown', e => {
  if (e.target === present && ['Enter', ' '].includes(e.key)) return;
  if (e.target.tagName === 'INPUT' || (e.key === 'Enter' && e.target.closest?.('a'))) return;
  if (cancelIntro && ['ArrowLeft', 'PageUp', 'Backspace', 'Home', 'End'].includes(e.key)) {
    const stayed = cancelIntro();
    if (stayed && e.key !== 'Home' && e.key !== 'End') { e.preventDefault(); return; }
  }
  if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); next(); }
  else if (['ArrowLeft', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); prev(); }
  else if (e.key === 'Home') go(0);
  else if (e.key === 'End') go(slides.length - 1);
  else if (e.key === 'n' || e.key === 'N') document.body.classList.toggle('show-notes');
  else if (e.key.toLowerCase() === 'f' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) toggleFullscreen();
});

stage.addEventListener('click', e => {
  const li = e.target.closest('ol[class$="-qs"] li');
  if (!li) return;
  const s = slides[cur];
  if (!s.contains(li) || stepsOf(s) <= 0) return;
  e.stopPropagation();
  const items = [...li.parentElement.children];
  const idx = items.indexOf(li);
  if (idx >= 0) window.goStep(Math.min(idx, stepsOf(s)));
});

viewport.addEventListener('click', e => {
  if (e.defaultPrevented || e.button !== 0 || wiping) return;
  if (window.getSelection()?.toString()) return;
  if (e.target.closest('a, button, input, select, textarea, #chrome, #notes, ol[class$="-qs"] li')) return;
  next();
});

/* ================= 音效 ================= */
const sfx = name => { const a = new Audio(`audio/${name}.m4a`); a.volume = .55; a.play().catch(() => {}); };

/* ================= 精灵动画 ================= */
const ART = window.UNIT_ART;
function frameXY(n) { return [(n % 8) * 64, Math.floor(n / 8) * 64]; }
function framesFor(unit, anim) {
  const f = ART.units[unit].frames;
  if (anim === 'walk') return f.walk != null ? [f.walk, f.walk2 ?? f.idle] : [f.idle, f.windup ?? f.idle];
  if (anim === 'fight') return [f.idle, f.walk ?? f.idle, f.walk2 ?? f.idle, f.windup ?? f.idle, f.action ?? f.idle, f.action ?? f.idle];
  if (anim === 'still') return [f.idle];
  return Object.entries(f).filter(([k]) => k !== 'ko').map(([, v]) => v);
}
function setFrame(el, n) { const [x, y] = frameXY(n); el.style.backgroundPosition = `-${x}px -${y}px`; }
// 与游戏 unit-art.js 一致：敌人原图向左，干员向右，日历数字不翻转。
const enemySprites = new Set(['scholar', 'deadline', 'elder', 'bull', 'lakeFrog', 'soda', 'iceCream',
  'artStudent', 'wasp', 'malware', 'football', 'treant', 'scammer', 'campusCourier']);
function mirrorUnit(unit, dx) {
  return unit !== 'deadline' && (enemySprites.has(unit) ? dx > 0 : dx < 0);
}
function faceTravel(el, dx) {
  if (dx) el.style.scale = mirrorUnit(el.dataset.unit, dx) ? '-1 1' : 'none';
}
function makeSpr(unit, anim, z, dx = 0) {
  const el = document.createElement('i');
  el.className = 'spr'; el.dataset.unit = unit; if (anim) el.dataset.anim = anim; if (z) el.style.setProperty('--z', z);
  // 一创建就显示该角色自己的第一帧；否则要等下一次 170 ms 刷新，期间会闪出精灵表左上角（别的角色）
  faceTravel(el, dx);
  if (ART.units[unit]) setFrame(el, framesFor(unit, anim)[0]);
  return el;
}
let tick = 0;
setInterval(() => {
  tick++;
  document.querySelectorAll('.slide.active .spr[data-unit]').forEach((el, i) => {
    const unit = el.dataset.unit;
    if (!ART.units[unit]) return;
    if (el.dataset.frame) return setFrame(el, ART.units[unit].frames[el.dataset.frame]);
    const fr = framesFor(unit, el.dataset.anim);
    const off = Number(el.dataset.off ?? i);
    setFrame(el, fr[Math.floor((tick + off) / (el.dataset.anim === 'walk' ? 1 : 2)) % fr.length]);
  });
}, 170);

/* 封面小鹿说话 */
(() => {
  const deer = document.querySelector('.cover-deer .deer');
  const col = 0; let t = 0;
  setInterval(() => {
    t++;
    const talking = (t % 40) < 22;
    const row = talking ? [0, 1, 2, 1][t % 4] : 0;
    deer.style.backgroundPosition = `-${col * 64}px -${row * 64}px`;
  }, 110);
})();


/* 结尾游行 */
(() => {
  const box = document.getElementById('endParade'); if (!box) return;
  ['bull', 'deadline', 'scholar', 'elder', 'soda', 'iceCream', 'wasp', 'lakeFrog', 'football', 'treant', 'scammer', 'campusCourier', 'artStudent'].forEach((u, i) => {
    const w = document.createElement('div'); w.className = 'walker'; w.style.animationDelay = `${-i * 2}s`;
    w.appendChild(makeSpr(u, 'walk', 2, 1)); box.appendChild(w);
  });
})();
/* ================= 启动 ================= */
document.fonts?.load('20px "Fusion Pixel"');
// 画布文字不会等字体，开场就全部加载
for (const f of ['400 20px "Demo Sans"', '400 20px "Demo Mono"', '700 20px "Demo Mono"', '20px "Fusion Pixel"']) document.fonts.load(f);
go(Math.max(0, (parseInt(location.hash.slice(1), 10) || 1) - 1));
