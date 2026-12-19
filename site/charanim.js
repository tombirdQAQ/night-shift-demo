'use strict';
/* 正文 4 · 角色美术：以牛来为例，复现 first-pass-v4 的流程。
   描述节选自 imagegen-prompts.txt；原图是 refs2/niulai-idle.png（品红底）；
   抠图 → 减色 → 缩到 64×64 对应 tools/pix64.py，按身体对齐对应 tools/align.py；
   最终帧取自游戏的 units.png。浏览器里的减色用最终精灵的调色板，属演示还原。 */
(() => {
  const slide = document.querySelector('.charsl');
  const qs = [...slide.querySelectorAll('.charsl-qs li')];
  const promptBox = slide.querySelector('.prompt'), body = slide.querySelector('.prompt-body');
  const art = slide.querySelector('.artbox'), cv = art.querySelector('canvas'), g = cv.getContext('2d', { willReadFrequently: true });
  const chip = art.querySelector('.chip'), sw = slide.querySelector('.swatches');
  const framesBox = slide.querySelector('.frames'), cast = slide.querySelector('.cast'), castGrid = cast.querySelector('.cast-grid');
  const ART = window.UNIT_ART;
  const LINES = ['黄色外套', '炭灰色的角', '半眯的呆萌眼睛', '橙红色交通围巾', '矮壮的首领身材', '短短的蹄子', '32 × 32 像素风'];
  const FRAMES = [['idle', '待机'], ['walk', '走路'], ['walk2', '走路'], ['windup', '蓄力'], ['action', '出手'], ['ko', '倒地']];

  const ai = new Image(); ai.src = 'img/niulai-ai.png';
  const sheet = new Image(); sheet.src = 'img/units.png';
  const frameXY = n => [(n % 8) * 64, Math.floor(n / 8) * 64];

  let keyed, quant, palette, timers = [], anim;
  const at = (s, fn) => timers.push(setTimeout(fn, s * 1000));
  const step = i => qs.forEach((li, k) => li.className = k < i ? 'done' : k === i ? 'on' : '');
  const say = t => { chip.textContent = t; chip.classList.toggle('on', !!t); };

  function prepare() {
    if (keyed) return;
    const c = document.createElement('canvas'); c.width = c.height = 640;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(ai, 0, 0, 640, 640);
    const d = x.getImageData(0, 0, 640, 640), p = d.data;
    // 抠品红：与 pix64.py 同一判据（min(r,b) - g 明显偏大）
    for (let i = 0; i < p.length; i += 4) {
      const r = p[i] / 255, gg = p[i + 1] / 255, b = p[i + 2] / 255, mag = Math.min(r, b) - gg;
      if (mag > .33 && Math.abs(r - b) < .35) p[i + 3] = 0;
    }
    keyed = new ImageData(new Uint8ClampedArray(p), 640, 640);
    // 调色板：取游戏里牛来待机帧用到的颜色
    const s = document.createElement('canvas'); s.width = s.height = 64;
    const sx = s.getContext('2d', { willReadFrequently: true }); const [fx, fy] = frameXY(ART.units.bull.frames.idle);
    sx.drawImage(sheet, fx, fy, 64, 64, 0, 0, 64, 64);
    const sp = sx.getImageData(0, 0, 64, 64).data, count = new Map();
    for (let i = 0; i < sp.length; i += 4) if (sp[i + 3] > 128) { const k = (sp[i] << 16) | (sp[i + 1] << 8) | sp[i + 2]; count.set(k, (count.get(k) ?? 0) + 1); }
    palette = [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k]) => [k >> 16 & 255, k >> 8 & 255, k & 255]);
    const q = new Uint8ClampedArray(keyed.data);
    for (let i = 0; i < q.length; i += 4) {
      if (!q[i + 3]) continue;
      let best = 0, bd = Infinity;
      for (let j = 0; j < palette.length; j++) { const [r, gg, b] = palette[j]; const dd = (q[i] - r) ** 2 + (q[i + 1] - gg) ** 2 + (q[i + 2] - b) ** 2; if (dd < bd) { bd = dd; best = j; } }
      [q[i], q[i + 1], q[i + 2]] = palette[best];
    }
    quant = new ImageData(q, 640, 640);
  }
  function show(img) { g.clearRect(0, 0, 640, 640); g.putImageData(img, 0, 0); }
  function downscale(size) {
    const t = document.createElement('canvas'); t.width = 640; t.height = 640; t.getContext('2d').putImageData(quant, 0, 0);
    const s = document.createElement('canvas'); s.width = s.height = size;
    const sx = s.getContext('2d'); sx.imageSmoothingEnabled = false; sx.drawImage(t, 0, 0, size, size);
    g.clearRect(0, 0, 640, 640); g.imageSmoothingEnabled = false; g.drawImage(s, 0, 0, 640, 640);
  }
  function drawFrame(n) {
    const [x, y] = frameXY(n); g.clearRect(0, 0, 640, 640); g.imageSmoothingEnabled = false; g.drawImage(sheet, x, y, 64, 64, 0, 0, 640, 640);
  }

  function play() {
    timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(anim);
    try { prepare(); } catch (e) { console.warn('需要用本地服务器打开才能处理图片', e); }
    step(-1); body.innerHTML = ''; sw.innerHTML = ''; framesBox.innerHTML = ''; framesBox.className = 'frames'; castGrid.innerHTML = ''; runners.innerHTML = '';
    promptBox.className = 'prompt'; art.className = 'artbox'; cast.className = 'cast'; say(''); g.clearRect(0, 0, 640, 640);

    // ① 写描述：逐字打出
    at(0.6, () => { step(0); promptBox.classList.add('on'); });
    const text = LINES.join('\n'); let k = 0;
    for (let i = 0; i <= text.length; i++) at(0.9 + i * 0.05, () => { body.innerHTML = text.slice(0, ++k) + '<span class="cur"></span>'; });
    // ② AI 原图
    const T2 = 0.9 + text.length * 0.05 + 0.5;
    at(T2, () => { step(1); g.drawImage(ai, 0, 0, 640, 640); art.classList.add('on', 'reveal'); say('原画 · 640 × 640'); });
    // ③ 脚本像素化
    const T3 = T2 + 2.2;
    at(T3, () => { step(2); if (keyed) show(keyed); art.classList.remove('reveal'); say('抠掉背景'); });
    at(T3 + 1.1, () => {
      if (quant) show(quant); say(`减到 ${palette?.length ?? 14} 种颜色`);
      (palette ?? []).forEach(([r, gg, b], i) => { const el = document.createElement('i'); el.style.background = `rgb(${r},${gg},${b})`; el.style.animationDelay = `${i * 40}ms`; sw.appendChild(el); });
    });
    [256, 128, 96, 64].forEach((s, i) => at(T3 + 2.3 + i * 0.45, () => { if (quant) downscale(s); say(`缩小到 ${s} × ${s}`); }));
    at(T3 + 4.4, () => { drawFrame(ART.units.bull.frames.idle); art.classList.add('grid'); say('游戏内 · 64 × 64'); });
    // ④ 拆帧、对齐、动起来
    const T4 = T3 + 5.6;
    at(T4, () => { step(3); promptBox.classList.add('off'); sw.innerHTML = ''; art.classList.remove('grid'); });
    FRAMES.forEach(([f, name], i) => at(T4 + 0.3 + i * 0.22, () => {
      const box = document.createElement('div'); box.className = 'fr in';
      const s = makeSpr('bull'); s.dataset.frame = f; setFrame(s, ART.units.bull.frames[f]); box.appendChild(s);
      box.insertAdjacentHTML('beforeend', `<span>${name}</span>`); framesBox.appendChild(box);
    }));
    at(T4 + 1.8, () => { framesBox.classList.add('base'); say('按身体对齐每一帧'); });
    at(T4 + 2.4, () => {
      say('牛来 · 动起来');
      const seq = ['idle', 'walk', 'walk2', 'walk', 'walk2', 'windup', 'action', 'action', 'idle'].map(f => ART.units.bull.frames[f]);
      let t0 = performance.now();
      const loop = now => { anim = requestAnimationFrame(loop); drawFrame(seq[Math.floor((now - t0) / 200) % seq.length]); };
      anim = requestAnimationFrame(loop);
    });
    // 全员
    const T5 = T4 + 6;
    at(T5, () => { step(4); cancelAnimationFrame(anim); cast.classList.add('on'); runAll(); });
  }
  /* 全员流水线：每个角色从左边以“原画”形态（大、糊、带底色）进场，依次过抠图、减色、64×64 三道闸，出来就是游戏里的精灵，再飞到自己的格子 */
  const runners = cast.querySelector('.runners'), countEl = cast.querySelector('.cast-count b');
  const X0 = -150, X1 = 1150, BY = 80, ST = [330, 620, 910].map(x => (x - X0) / (X1 - X0));
  function runAll() {
    runners.innerHTML = ''; castGrid.innerHTML = ''; countEl.textContent = '0';
    const units = Object.keys(ART.units); let done = 0;
    const slots = units.map(() => { const c = document.createElement('div'); c.className = 'c'; castGrid.appendChild(c); return c; });
    units.forEach((u, i) => at(0.4 + i * 0.26, () => {
      const r = document.createElement('div'); r.className = 'run';
      const card = document.createElement('div'); card.className = 'card'; const sprite = makeSpr(u, 'walk', 1.5, X1 - X0); card.appendChild(sprite); r.appendChild(card); runners.appendChild(r);
      const [a, b, c] = ST, e = .012;
      card.animate([
        { offset: 0, background: '#e040c0', filter: 'blur(5px) saturate(1.6)', transform: 'scale(1.25)' },
        { offset: a - e, background: '#e040c0', filter: 'blur(5px) saturate(1.6)', transform: 'scale(1.25)' },
        { offset: a + e, background: 'rgba(224,64,192,0)', filter: 'blur(4px) saturate(1.6) brightness(1.6)', transform: 'scale(1.25)' },
        { offset: b - e, background: 'rgba(224,64,192,0)', filter: 'blur(4px) saturate(1.6)', transform: 'scale(1.25)' },
        { offset: b + e, background: 'rgba(224,64,192,0)', filter: 'blur(2px) contrast(1.25) brightness(1.6)', transform: 'scale(1.25)' },
        { offset: c - e, background: 'rgba(224,64,192,0)', filter: 'blur(2px) contrast(1.25)', transform: 'scale(1.25)' },
        { offset: c + e, background: 'rgba(224,64,192,0)', filter: 'blur(0px) brightness(1.8)', transform: 'scale(1)' },
        { offset: 1, background: 'rgba(224,64,192,0)', filter: 'blur(0px)', transform: 'scale(1)' },
      ], { duration: 2200, fill: 'forwards' });
      const slot = slots[i], sx = castGrid.offsetLeft + slot.offsetLeft, sy = castGrid.offsetTop + slot.offsetTop;
      const belt = r.animate([{ transform: `translate(${X0}px, ${BY}px)` }, { transform: `translate(${X1}px, ${BY}px)` }], { duration: 2200, fill: 'forwards' });
      belt.onfinish = () => {
        faceTravel(sprite, sx - X1);
        const fly = r.animate([
          { transform: `translate(${X1}px, ${BY}px)` },
          { transform: `translate(${(X1 + sx) / 2}px, ${BY - 60}px) scale(1.15)`, offset: .45 },
          { transform: `translate(${sx}px, ${sy}px)` },
        ], { duration: 650, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
        fly.onfinish = () => {
          r.remove(); const s = makeSpr(u, 'fight', 1.5, sx - X1); s.dataset.off = i * 3; slot.appendChild(s); slot.classList.add('in');
          countEl.textContent = ++done; countEl.parentElement.classList.remove('bump'); void countEl.offsetWidth; countEl.parentElement.classList.add('bump');
          if (done === units.length) cast.classList.add('all');
        };
      };
    }));
  }
  // 抠图和减色比较耗时：图片一加载完就在空闲时算好，翻页时不卡
  const warm = () => { if (ai.complete && sheet.complete) (window.requestIdleCallback || setTimeout)(() => { try { prepare(); } catch {} }); };
  ai.addEventListener('load', warm); sheet.addEventListener('load', warm); warm();
  slide.addEventListener('enter', play);
  slide.addEventListener('leave', () => { timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(anim); runners.innerHTML = ''; });
  if (slide.classList.contains('active')) (ai.complete && sheet.complete) ? play() : addEventListener('load', play, { once: true });
})();
