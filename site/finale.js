'use strict';
/* 正文 11 测试 / 12 AI 协作 / 13 成品与限制。
   测试名取自 node --test 的真实输出（src/core、src/free），分模块数为 2026-12-18 实测（合计 558）；
   CI 步骤取自 .github/workflows/ci.yml 与 pr-description.yml；PR 数据取自 gh pr list（data.js 的 PR_DAYS）。 */
(() => {
  const mk = slide => {
    const qs = [...slide.querySelectorAll('ol li')]; let timers = [];
    return {
      at: (s, fn) => timers.push(setTimeout(fn, s * 1000)),
      step: i => qs.forEach((li, k) => li.className = k < i ? 'done' : k === i ? 'on' : ''),
      stop: () => { timers.forEach(clearTimeout); timers = []; },
    };
  };
  const bind = (slide, H, play) => { slide.addEventListener('enter', play); slide.addEventListener('leave', H.stop); if (slide.classList.contains('active')) play(); };

  /* ---------- 测试 ---------- */
  (() => {
    const slide = document.querySelector('.tssl'), H = mk(slide);
    const names = JSON.parse(document.getElementById('testNames').textContent);
    const term = slide.querySelector('.ts-term'), lines = slide.querySelector('.ts-lines'), count = slide.querySelector('.ts-count'), bar = slide.querySelector('.ts-bar i');
    const mods = slide.querySelector('.ts-mods'), stack = mods.querySelector('.stack'), legend = mods.querySelector('.legend');
    const pipe = slide.querySelector('.ts-pipe'), fill = pipe.querySelector('.fill'), tok = pipe.querySelector('.tok'), nodesBox = pipe.querySelector('.nodes');
    const MODS = [['规则引擎', 158, '#efb24a'], ['临时加班', 147, '#c9a6e8'], ['账号与存档', 79, '#7a86b8'], ['音频', 45, '#ff9b5e'],
      ['界面', 39, '#8dc7d1'], ['剧情', 34, '#f7d995'], ['网站与工具', 56, '#97a3ba']];
    // 取自 .github/workflows/ci.yml 与 pr-description.yml 的检查顺序
    const CI = ['地图核对', '558 个测试', '正式站构建', '开发站构建', '两站隔离', 'PR 描述检查', '合并'];
    stack.innerHTML = MODS.map(([, , c]) => `<i style="background:${c}"></i>`).join('');
    legend.innerHTML = MODS.map(([n, v, c]) => `<div><i style="background:${c}"></i>${n}<b>0</b></div>`).join('');
    const X = i => 70 + i * (1216 - 140) / (CI.length - 1);
    nodesBox.innerHTML = CI.map((t, i) => `<div class="nd${i === CI.length - 1 ? ' end' : ''}" style="left:${X(i)}px"><div class="o"></div><span>${t}</span></div>`).join('');
    const nds = [...nodesBox.children];
    const setNode = (i, st) => { nds[i].className = 'nd' + (i === CI.length - 1 ? ' end' : '') + (st ? ' ' + st : ''); nds[i].querySelector('.o').textContent = st === 'ok' ? '✓' : st === 'bad' ? '✗' : st === 'lock' ? '✗' : ''; };
    const moveTok = (i, back) => { tok.classList.toggle('back', !!back); tok.style.left = (i < 0 ? 0 : X(i)) + 'px'; };
    const setFill = (i, bad) => { fill.classList.toggle('bad', !!bad); fill.style.width = Math.max(0, X(i) - 70) + 'px'; };
    function countUp(el, to, t) { for (let k = 1; k <= 10; k++) H.at(t + k * .04, () => el.textContent = Math.round(to * k / 10)); }
    function play() {
      H.stop(); H.step(-1); lines.innerHTML = ''; count.textContent = '0 / 558'; count.classList.remove('all'); term.classList.remove('all'); bar.style.width = '0';
      mods.classList.remove('on'); [...stack.children].forEach(i => i.style.width = '0'); [...legend.children].forEach(d => { d.classList.remove('in'); d.querySelector('b').textContent = '0'; });
      pipe.classList.remove('on'); nds.forEach((_, i) => setNode(i)); tok.className = 'tok'; tok.style.transition = 'none'; moveTok(-1); setFill(-1); void tok.offsetWidth; tok.style.transition = '';

      // ① 测试名一条条滚过，跑满 558 个后终端整体亮一下
      H.at(.4, () => H.step(0));
      const per = .03;
      names.forEach((n, i) => H.at(.6 + i * per, () => {
        const d = document.createElement('div'); d.textContent = n; lines.appendChild(d);
        while (lines.children.length > 7) lines.firstChild.remove();
        const done = Math.round((i + 1) / names.length * 558); count.textContent = `${done} / 558`; bar.style.width = `${done / 558 * 100}%`;
      }));
      const T1 = .6 + names.length * per;
      H.at(T1 + .05, () => { count.classList.add('all'); term.classList.add('all'); });

      // ② 每块代码的测试数：色块逐段长出，对应的图例同时亮起、数字数上来
      const T2 = T1 + .6;
      H.at(T2, () => { H.step(1); mods.classList.add('on'); });
      MODS.forEach(([, v], i) => H.at(T2 + .2 + i * .22, () => {
        stack.children[i].style.width = `${v / 558 * 100}%`; legend.children[i].classList.add('in'); countUp(legend.children[i].querySelector('b'), v, 0);
      }));

      // ③ 改动过检查：第一次测试挂了 → 退回，合并口锁住；修好重跑，一路通过才合并
      const T3 = T2 + 2.4;
      H.at(T3, () => { H.step(2); pipe.classList.add('on'); });
      const pass = (i, t) => {
        H.at(t, () => { moveTok(i); setNode(i, 'run'); });
        H.at(t + .38, () => { setNode(i, 'ok'); setFill(i); });
      };
      pass(0, T3 + .4);
      H.at(T3 + 1.0, () => { moveTok(1); setNode(1, 'run'); });
      H.at(T3 + 1.45, () => { setNode(1, 'bad'); setFill(1, true); tok.classList.add('bad'); setNode(6, 'lock'); });
      H.at(T3 + 2.4, () => { tok.classList.remove('bad'); moveTok(-1, true); setFill(-1); setNode(0); setNode(1); setNode(6); });
      const R = T3 + 3.2;
      for (let i = 0; i < 6; i++) pass(i, R + i * .5);
      H.at(R + 3.0, () => { moveTok(6); setNode(6, 'run'); });
      H.at(R + 3.4, () => { setNode(6, 'ok'); setFill(6); tok.classList.add('merged'); });
      H.at(R + 4.0, () => H.step(3));
    }
    bind(slide, H, play);
  })();

  /* ---------- 人和 AI：一次改动沿 git 图走完 → 拉远看 36 天的全部合并（PR_DAYS 取自 gh pr list） ---------- */
  (() => {
    const slide = document.querySelector('.aisl'), H = mk(slide);
    const $ = q => slide.querySelector(q), git = $('.ai-git');
    const cards = { req: $('.c-req'), code: $('.c-code'), desc: $('.c-desc'), rev: $('.c-rev'), fix: $('.c-fix'), play: $('.c-play') };
    const total = $('.ai-total'), totalN = total.querySelector('b'), tag = $('.c-rev .tag'), stamp = $('.c-play .stamp');
    const NS = 'http://www.w3.org/2000/svg', MY = 415, BY = 470;
    const el = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); git.appendChild(e); return e; };
    // 36 天的每日合并数
    const greens = ['#25764a', '#29a35b', '#40ce70', '#8afa9b'];
    const map = new Map(window.PR_DAYS), d0 = new Date(2026, 10, 13);
    const days = Array.from({ length: 36 }, (_, i) => { const d = new Date(d0.getTime() + i * 864e5); return map.get(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`) ?? 0; });
    const SUM = days.reduce((a, b) => a + b, 0);
    function draw(path, dur, delay = 0) {
      const L = path.getTotalLength(); path.style.strokeDasharray = L; path.style.strokeDashoffset = L;
      path.animate([{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: dur, delay, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
    }
    function dot(x, y, cls) { const c = el('circle', { cx: x, cy: y, r: 13, class: 'dot ' + cls }); c.animate([{ r: 0 }, { r: 20, offset: .6 }, { r: 13 }], { duration: 380, easing: 'ease-out' }); return c; }
    function show(k, hot = true) { cards[k].classList.add('in'); if (hot) Object.values(cards).forEach(c => c.classList.toggle('hot', c === cards[k])); }
    function lines(k, t, gap = .13) { [...cards[k].querySelectorAll('.sk i, .code i')].forEach((e, i) => H.at(t + i * gap, () => e.classList.add('on'))); }
    function play() {
      H.stop(); H.step(-1); git.innerHTML = ''; total.classList.remove('on'); totalN.textContent = '0';
      Object.values(cards).forEach(c => { c.className = c.className.replace(/ (in|hot|out|playing)/g, ''); c.querySelectorAll('i, p, li').forEach(e => e.classList.remove('on', 'ok', 'bad', 'fixed', 'cur')); });
      tag.className = 'tag'; tag.textContent = '合并前必须修复'; stamp.classList.remove('on');
      const main = el('path', { d: `M100 ${MY} H1216`, class: 'main' });
      const seg = [
        el('path', { d: `M230 ${MY} C260 ${MY} 260 ${BY} 300 ${BY} H470`, class: 'br' }),
        el('path', { d: `M470 ${BY} H710`, class: 'br' }),
        el('path', { d: `M710 ${BY} H950`, class: 'br' }),
        el('path', { d: `M950 ${BY} H1010 C1040 ${BY} 1040 ${MY} 1070 ${MY}`, class: 'br' }),
      ];
      seg.forEach(p => { const L = p.getTotalLength(); p.style.strokeDasharray = L; p.style.strokeDashoffset = L; });
      const dots = [];

      // ① 人写需求：主线画出来，需求卡里的文字和验收标准一条条出现
      H.at(.3, () => { H.step(0); draw(main, 700); });
      H.at(.8, () => { show('req'); dots.push(dot(230, MY, 'h')); });
      lines('req', 1.0);
      [...cards.req.querySelectorAll('.acc p')].forEach((p, i) => H.at(1.5 + i * .25, () => { p.classList.add('on'); p.querySelector('i').classList.add('on'); }));

      // ② AI 从主线拉出分支写代码
      H.at(2.5, () => { H.step(1); draw(seg[0], 500); });
      H.at(2.9, () => { show('code'); dots.push(dot(470, BY, 'a')); });
      const codeLines = [...cards.code.querySelectorAll('.code i')];
      codeLines.forEach((e, i) => H.at(3.1 + i * .17, () => { codeLines.forEach(x => x.classList.remove('cur')); e.classList.add('on', 'cur'); }));

      // ③ 写清说明：四项依次打勾
      H.at(4.8, () => { H.step(2); codeLines.forEach(x => x.classList.remove('cur')); draw(seg[1], 450); });
      H.at(5.1, () => { show('desc'); dots.push(dot(710, BY, 'a')); });
      [...cards.desc.querySelectorAll('li')].forEach((li, i) => H.at(5.4 + i * .35, () => li.classList.add('ok')));

      // ④ 人逐行审查：一行标红「合并前必须修复」→ AI 提交修复 → 那一行变绿
      H.at(7.1, () => { H.step(3); show('rev'); });
      lines('rev', 7.3, .1);
      const badLine = cards.rev.querySelectorAll('.code i')[2];
      H.at(8.1, () => badLine.classList.add('bad'));
      H.at(8.3, () => tag.classList.add('on'));
      H.at(9.0, () => { draw(seg[2], 450); });
      H.at(9.3, () => { show('fix'); dots.push(dot(950, BY, 'a')); });
      lines('fix', 9.45, .1);
      H.at(10.1, () => { badLine.classList.replace('bad', 'fixed'); tag.classList.add('fixed'); tag.textContent = '已修复'; cards.rev.classList.add('hot'); });

      // ⑤ 试玩后合并回主线
      H.at(10.8, () => { H.step(4); show('play'); });
      H.at(11.2, () => cards.play.classList.add('playing'));
      H.at(12.2, () => draw(seg[3], 450));
      H.at(12.65, () => { dots.push(dot(1070, MY, 'm')); stamp.classList.add('on'); });

      // 拉远：卡片退场，36 天里每次合并都是主线下的一道弧，数到 112
      H.at(14.0, () => {
        Object.values(cards).forEach(c => { c.classList.remove('hot'); c.classList.add('out'); });
        [...seg, ...dots].forEach(e => e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' }));
      });
      H.at(14.5, () => total.classList.add('on'));
      // 只画有合并的日子，等距排开（不按日历留空白）；当天合并越多，弧越深、绿色越亮
      const act = days.filter(v => v), W = (1216 - 130) / act.length; let made = 0;
      act.forEach((v, i) => H.at(14.6 + i * .08, () => {
        const cx = 130 + W * (i + .5);
        const green = greens[v <= 2 ? 0 : v <= 4 ? 1 : v <= 7 ? 2 : 3];
        for (let j = 0; j < v; j++) {
          const d = 26 + j * 20, hw = 7 + Math.min(j, 8) * 1.8;
          const p = el('path', { d: `M${cx - hw} ${MY} C${cx - hw} ${MY + d} ${cx + hw} ${MY + d} ${cx + hw} ${MY}`, class: 'arc', stroke: green });
          draw(p, 260, j * 22);
        }
        const tip = el('circle', { cx, cy: MY + .75 * (26 + (v - 1) * 20), r: 6, fill: green }); tip.animate([{ opacity: 0 }, { opacity: 0, offset: .7 }, { opacity: 1 }], { duration: 260 + v * 22 });
        made += v; totalN.textContent = made;
      }));
      H.at(14.6 + 21 * .08 + .2, () => { totalN.textContent = SUM; totalN.animate([{ transform: 'scale(1.15)' }, { transform: 'none' }], { duration: 400 }); });
      H.at(17.0, () => H.step(5));
    }
    bind(slide, H, play);
  })();

  /* ---------- 成品：放映屏轮播实机画面与素材，素材飞进右侧计数牌 → 收成一块屏，复制成一片：让更多人来玩 ---------- */
  (() => {
    const slide = document.querySelector('.pdsl'), H = mk(slide);
    const stage = slide.querySelector('.pd-stage'), screen = slide.querySelector('.pd-screen'), scenes = screen.querySelector('.scenes'), cap = screen.querySelector('.cap');
    const tilesBox = slide.querySelector('.pd-tiles'), more = slide.querySelector('.pd-more'), minis = more.querySelector('.minis'), links = more.querySelector('.links');
    const chip = more.querySelector('.chip');
    const NUMS = [[2, '张校园地图'], [8, '名干员'], [14, '种来敌'], [18, '封战斗邮件'], [58, '张交我贴'], [26, '项成就'], [15, '段原创配乐'], [3, '类设备适配']];
    tilesBox.innerHTML = NUMS.map(([, t]) => `<div class="t"><b>0</b><span>${t}</span></div>`).join('');
    const tiles = [...tilesBox.children];
    const OPS = ['basic', 'medic', 'alumni', 'elderGuard', 'defender', 'dove', 'counselor', 'kunkun'];
    const FOES = [...enemySprites];
    const SHOTS = ['img/dining-hall.webp', 'img/siyuan-lake.webp'];
    const gallery = ['gallery-shop', 'gallery-battle', 'gallery-won', 'lake',
      'gallery-pick', 'gallery-ready@lake', 'gallery-start', 'title-night'];
    // achievements.json 中 25–27 是问号、奖章和奖杯，复核成就在 28。
    const awards = [...Array.from({ length: 25 }, (_, i) => i), 28];
    function spectrum() {
      const sc = scene('<div class="logic"><img src="img/logic-pro.png" alt="">Logic Pro®</div><canvas class="eq" width="1200" height="460"></canvas>', { dark: true, cap: '原创配乐' });
      const g = sc.querySelector('canvas').getContext('2d');
      const N = 48, levels = new Float32Array(N), peaks = new Float32Array(N);
      const bins = new Float32Array(1024), wave = new Float32Array(2048);
      const colors = g.createLinearGradient(0, 0, 0, -280);
      ['#5353df', '#29caff', '#61ffcd', '#ffe395', '#ff9060'].forEach((c,i) => colors.addColorStop(i/4,c));
      const halo = g.createRadialGradient(600,300,0,600,300,590);
      halo.addColorStop(0,'#2176b866'); halo.addColorStop(1,'#163a8400');
      let last = performance.now(), ceiling = -60;
      function draw(now) {
        if (cur !== sc || !slide.classList.contains('active')) return;
        const dt = Math.min(.06, (now-last)/1000); last = now;
        const hz = window.readDeckAudio(bins, wave);
        g.clearRect(0,0,1200,460);
        g.fillStyle = halo; g.fillRect(0,0,1200,460);
        // 跟随响度缓慢调节显示范围，静音时保留底线。
        ceiling = Math.max(-65, ceiling - dt*8, ...bins);
        const edge = i => Math.max(1, Math.round(45 * 240 ** (i/N) / hz));
        for (let i=0; i<N; i++) {
          let db = -Infinity;
          const start = edge(i), end = Math.min(bins.length,Math.max(start+1,edge(i+1)));
          for (let j=start; j<end; j++) db = Math.max(db,bins[j]);
          const power = Math.max(0,Math.min(1, (db-ceiling+42+5*i/N)/46));
          levels[i] += (power-levels[i]) * (1-Math.exp(-dt*(power>levels[i]?55:12)));
          peaks[i] = Math.max(levels[i],peaks[i]-dt*.66);
        }
        g.save(); g.translate(600,300);
        for (const side of [-1,1]) {
          for (let i=0; i<N; i++) {
            const x = side*(i*12+6)-4;
            g.fillStyle = colors;
            for (let y=0; y<levels[i]*270; y+=10) g.fillRect(x,-y-8,8,7);
            if (peaks[i]>.01) {
              g.fillStyle = '#fff2c2'; g.fillRect(x,-peaks[i]*270-16,8,4);
            }
          }
        }
        g.restore();
        g.save(); g.globalAlpha = .32; g.translate(0,454); g.scale(1,-1);
        g.drawImage(g.canvas,0,0,1200,300,0,0,1200,144);
        g.restore();
        g.beginPath();
        let max = .025;
        for (const v of wave) max = Math.max(max,Math.abs(v));
        for (let x=0; x<=1200; x++) {
          const y = 300 + wave[x]*54/max * Math.sin(Math.PI*x/1200);
          g.lineTo(x,y);
        }
        g.strokeStyle = '#ecffff'; g.lineWidth = 3; g.shadowColor = '#32eaff'; g.shadowBlur = 16;
        g.stroke(); g.shadowBlur = 0;
        requestAnimationFrame(draw);
      }
      requestAnimationFrame(draw);
    }
    function lineup(units, map, caption, anim) {
      const sc = scene('<div class="lineup"></div>', { bg: 'img/' + map + '.webp', cap: caption });
      const row = sc.querySelector('.lineup');
      if (units === FOES) row.classList.add('foes');
      units.forEach((id, k) => {
        const slot = document.createElement('div');
        slot.className = 'actor';
        slot.style.animationDelay = (200 + k * 38) + 'ms';
        slot.appendChild(makeSpr(id, anim, 2, 1));
        row.appendChild(slot);
      });
    }
    function packStickers() {
      const grid = cur.querySelector('.stk-grid');
      count(4);
      // 整版只飞一次。先将每张贴纸连同底纸叠到中心，顶端几张略微错开。
      fly(grid, 4, .43);
      const cells = [...grid.children];
      const center = box(grid);
      const positions = cells.map(box);
      cells.forEach((cell, i) => {
        const r = positions[i];
        const x = center.x + center.w / 2 - r.x - r.w / 2;
        const y = center.y + center.h / 2 - r.y - r.h / 2;
        const depth = Math.min(5, cells.length - 1 - i);
        cell.animate([
          { transform: 'none', backgroundColor: 'transparent' },
          { transform: `translate(${x - depth * 3}px, ${y + depth * 4}px) rotate(${depth * -3}deg)`, backgroundColor: '#faf4e4', boxShadow: '0 0 0 3px #343b51' }
        ], { duration: 340, delay: i * 1.5, easing: 'cubic-bezier(.42,0,.18,1)', fill: 'forwards' });
      });
    }
    function collect(selector, i) {
      count(i);
      const items = [...cur.querySelectorAll(selector)].reverse();
      items.forEach((item, k) => fly(item, i, .34 * k / items.length, k === items.length - 1));
    }
    const scale = () => stage.getBoundingClientRect().width / 1700;
    const box = el => { const r = el.getBoundingClientRect(), S = stage.getBoundingClientRect(), k = scale(); return { x: (r.left - S.left) / k, y: (r.top - S.top) / k, w: r.width / k, h: r.height / k }; };
    function count(i) {
      const b = tiles[i].querySelector('b'), to = NUMS[i][0], t0 = performance.now();
      tiles.forEach((t, k) => t.classList.toggle('hot', k === i)); tiles[i].classList.add('on');
      const f = now => { const p = Math.min(1, (now - t0) / 900); b.textContent = Math.round(to * (1 - (1 - p) ** 3)); if (p < 1 && slide.classList.contains('active')) requestAnimationFrame(f); else b.textContent = to; };
      requestAnimationFrame(f);
    }
    // 保留原位占位，直接将原件移到舞台，避免布局回流和原地残影。
    function fly(el, i, delay = 0, hit = true) {
      const r = box(el), t = box(tiles[i]), w = document.createElement('div');
      w.className = 'pd-fly';
      w.style.cssText = `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px`;
      if (el.parentElement.classList.contains('fx')) el.style.position = 'static';
      else {
        const spacer = document.createElement('div');
        spacer.style.cssText = `width:${r.w}px;height:${r.h}px`;
        el.replaceWith(spacer);
      }
      el.style.animation = 'none';
      w.appendChild(el);
      stage.appendChild(w);
      const dx = t.x + t.w / 2 - (r.x + r.w / 2), dy = t.y + t.h / 2 - (r.y + r.h / 2), k = el.classList.contains('stk-grid') ? .8 : Math.min(1, 70 / Math.max(r.w, r.h));
      w.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx * .5}px,${dy * .5 - 80}px) scale(${(1 + k) / 2})`, opacity: 1, offset: .5 }, { transform: `translate(${dx}px,${dy}px) scale(${k * .6})`, opacity: .2 }],
        { duration: 520, delay: delay * 1000, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'both' }).onfinish = () => { w.remove(); if (!hit) return; tiles[i].classList.remove('hit'); void tiles[i].offsetWidth; tiles[i].classList.add('hit'); };
    }
    // 没有可拆的元素时，飞一张当前画面的缩略图
    function flyShot(img, i, delay = 0) { const d = document.createElement('div'); d.style.cssText = `position:absolute;left:500px;top:250px;width:180px;height:101px;background:url(${img}) center/cover;border:3px solid #ffd58a`; screen.querySelector('.fx').appendChild(d); fly(d, i, delay); }
    let cur = null;
    function scene(html, opts = {}) {
      const sc = document.createElement('div'); sc.className = 'sc' + (opts.kb ? ' kb' : '') + (opts.dark ? ' dark' : '');
      if (opts.bg) sc.style.backgroundImage = `url(${opts.bg})`; sc.innerHTML = html; scenes.appendChild(sc);
      void sc.offsetWidth; sc.classList.add('on'); const prev = cur; cur = sc;
      if (prev) setTimeout(() => prev.remove(), 700);
      cap.classList.remove('on'); if (opts.cap) H.at(.25, () => { cap.textContent = opts.cap; cap.classList.add('on'); });
      return sc;
    }
    function play() {
      H.stop(); scenes.innerHTML = ''; cur = null; cap.classList.remove('on'); stage.querySelectorAll('.pd-fly').forEach(e => e.remove());
      tiles.forEach(t => { t.className = 't'; t.querySelector('b').textContent = '0'; });
      screen.getAnimations().forEach(a => a.cancel()); tilesBox.getAnimations().forEach(a => a.cancel()); screen.style.opacity = ''; tilesBox.style.opacity = '';
      more.classList.remove('on'); screen.classList.remove('gather'); minis.innerHTML = ''; links.innerHTML = ''; chip.classList.remove('on');

      // ① 地图：两张手绘草图被擦成像素地图
      H.at(.5, () => scene(`<div class="duo"><div style="background-image:url(img/dining-hall-sketch.jpg)"><i style="background-image:url(img/dining-hall.webp)"></i></div><div style="background-image:url(img/siyuan-lake-sketch.jpg)"><i style="background-image:url(img/siyuan-lake.webp);transition-delay:.25s"></i></div></div>`, { cap: '手绘草图 → 像素地图' }));
      H.at(2.1, () => { count(0); flyShot(SHOTS[0], 0); flyShot(SHOTS[1], 0, .13); });
      H.at(3.4, () => lineup(OPS, 'dining-hall', '二餐 · 干员集结', 'fight'));
      H.at(5.3, () => collect('.actor', 1));
      H.at(6.3, () => lineup(FOES, 'siyuan-lake', '思源湖 · 校园来敌', 'walk'));
      H.at(8.5, () => collect('.actor', 2));
      // ④ 游戏预览 offer:libraryFineMismatch，1440×810，DPR 2。弹窗与战场分层，正文停稳后再标记。
      H.at(9.5, () => scene(`
        <div class="mail-popup">
          <img src="img/mail-card@2x.png" alt="校园邮件：图书馆超期免罚券领取确认">
          <i class="sender"></i><i class="shown"></i><i class="actual"></i>
        </div>
        <div class="mail-domains">
          <div>显示域名<strong>lib.hjtu.edu.cn</strong></div>
          <div>实际域名<strong>hjtu-lib-claim.top</strong></div>
        </div>`, { bg: 'img/mail-field@2x.png', cap: '战斗邮件 · 辨真伪' }));
      H.at(11.8, () => count(3));
      // ⑤ 58 张交我贴铺满屏幕
      H.at(14.2, () => {
        scene(`<div class="stk-grid">${Array.from({ length: 58 }, (_, k) => `<span><i class="stk" style="background-position:-${k % 10 * 48}px -${Math.floor(k / 10) * 48}px;animation-delay:${k * 13}ms"></i></span>`).join('')}</div>`, { dark: true, cap: '交我贴' });
      });
      H.at(16.0, packStickers);
      // ⑥ 成就
      H.at(17.0, () => scene(`<div class="ach">${awards.map((n, k) =>
        `<i class="award-icon" style="background-position:-${n % 10 * 96}px -${Math.floor(n / 10) * 96}px;animation-delay:${k * 18}ms"></i>`).join('')}</div>`,
        { dark: true, cap: '值班成就' }));
      H.at(18.8, () => collect('.award-icon', 5));
      // ⑦ 原创配乐
      H.at(19.7, spectrum);
      H.at(20.7, () => count(6));
      H.at(21.95, () => cur.classList.add('coda'));
      // ⑧ 三种屏幕依次亮起，键盘、手柄和触控反馈随之出现。
      H.at(22.4, () => scene(`
        <div class="devices">
          <div class="desktop"><i></i>桌面端</div>
          <div class="tablet"><i></i>平板</div>
          <div class="phone"><i></i>手机</div>
        </div>
        <div class="inputs">
          <span><kbd>←</kbd><kbd>↑</kbd><kbd>→</kbd>键盘</span>
          <span><svg viewBox="0 0 100 60" fill="none" stroke="currentColor" stroke-width="5"><path d="M30 7H70Q85 6 90 26L94 45Q94 62 78 52L67 42H33L22 52Q6 62 6 45L10 26Q15 6 30 7Z"/><path d="M21 25H41M31 15V35"/><circle cx="66" cy="29" r="2"/><circle cx="76" cy="20" r="2"/></svg>手柄</span>
          <span><i></i>触屏</span>
        </div>
        <small class="platform-note">暂不支持 HarmonyOS<sup>®</sup> NEXT</small>`, { dark: true, cap: '多端适配' }));
      H.at(23.5, () => count(7));
      // 进入最后两幕前，按实际音频时钟校准。无声预览仍按 32.5 秒完成。
      H.at(24, () => {
        const left = window.dawnOutroIn?.();
        const end = left > 7 && left < 10 ? left : 8.5;
        const beforeEnd = (seconds, fn) => H.at(end - seconds, fn);
        // ⑨ 完整剧情 + 临时加班：计数牌一起亮
        beforeEnd(6.875, () => { scene('<div class="logo"><div class="title-logo dawn"></div></div><div class="both">完整剧情 + 临时加班</div>', { bg: 'img/title-dawn.png', kb: true }); tiles.forEach(t => t.classList.remove('hot')); });
        tiles.forEach((t, k) => beforeEnd(6.125 - k * .09, () => { t.classList.add('hot'); setTimeout(() => t.classList.remove('hot'), 500); }));

        // 还差什么：屏幕收成中间一块，再复制成一片 —— 让更多人来玩
        beforeEnd(3.75, () => {
          cap.classList.remove('on');
          screen.classList.add('gather');
          screen.style.transformOrigin = '0 0';
          screen.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(690px,310px) scale(${320 / 1290},${180 / 726})`, opacity: 1 }], { duration: 700, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'forwards' });
          tilesBox.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(60px)' }], { duration: 450, fill: 'forwards' });
        });
        beforeEnd(3.0, () => more.classList.add('on'));
        const C = [850, 400], spots = [];
        for (let k = 0; k < gallery.length; k++) {
          const a = (k + .5) * 2 * Math.PI / gallery.length;
          spots.push([C[0] + 713 * Math.cos(a), C[1] + 215 * Math.sin(a)]);
        }
        spots.forEach(([x, y], k) => beforeEnd(2.625 - k * .22, () => {
          const m = document.createElement('div'); m.className = 'mini'; m.style.cssText = `left:${x}px;top:${y}px;background-image:url(img/${gallery[k]}.png)`;
          minis.appendChild(m); requestAnimationFrame(() => m.classList.add('in'));
          const l = document.createElementNS('http://www.w3.org/2000/svg', 'line'); Object.entries({ x1: C[0], y1: C[1], x2: x, y2: y }).forEach(([a, v]) => l.setAttribute(a, v)); links.appendChild(l);
          l.animate([{ opacity: 0 }, { opacity: .5 }], { duration: 400 });
        }));
        beforeEnd(.5, () => chip.classList.add('on'));
        beforeEnd(.5, () => { let k = 0; const iv = setInterval(() => { const ms = [...minis.children]; if (!slide.classList.contains('active') || !ms.length) return clearInterval(iv); ms.forEach(m => m.classList.remove('lit')); ms[(k * 7) % ms.length].classList.add('lit'); ms[(k * 7 + 4) % ms.length].classList.add('lit'); k++; }, 260); slide.addEventListener('leave', () => clearInterval(iv), { once: true }); });
      });
    }
    bind(slide, H, play);
  })();
})();
