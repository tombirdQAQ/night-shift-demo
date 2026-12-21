'use strict';
/* 正文 9 · 临时加班框架 / 正文 10 · 种子确定性。
   random 与 makePlan 逐字取自 server/src/free-plan.js（客户端与存档服务共用），各随机流的种子公式取自 src/free/run.js；
   演示用普通值班包、期末周（difficulty 2），编号 1708 与 1780 的七夜排程由下面的同一段代码现场算出。 */
(() => {
  const maps = ['dining-hall', 'siyuan-lake'];
  const specialNights = [3, 5, 7], finalsNights = [2, 3, 5, 7];
  const categories = { maintenance: 'team', drill: 'enemy', flu: 'team', rush: 'enemy', fitness: 'enemy', winter: 'enemy', morning: 'team', rotation: 'team', budget: 'economy', sprint: 'enemy', inspection: 'team', canteen: 'economy' };
  function random(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function makePlan(seed, pack, difficulty) {
    const nights = 7, roll = random(seed), plan = [];
    for (let i = 0; i < nights; i++) {
      let map = maps[Math.floor(roll() * maps.length)];
      if (i >= 2 && plan[i - 1].map === map && plan[i - 2].map === map) map = maps.find(other => other !== map);
      plan.push({ map, special: null });
    }
    const used = new Set(); let previous;
    for (const night of difficulty >= 2 ? finalsNights : specialNights) {
      const pool = Object.keys(categories).filter(id => {
        const category = categories[id];
        if (used.has(id) || category === previous) return false;
        if (night === 2 && (category === 'economy' || id === 'rush' || id === 'inspection')) return false;
        if (id === 'inspection' && pack === 'elite') return false;
        return id !== 'rotation' || !['dove', 'alumni'].includes(pack);
      });
      const id = pool[Math.floor(roll() * pool.length)];
      plan[night - 1].special = id; used.add(id); previous = categories[id];
    }
    return plan;
  }
  const SP_NAME = { maintenance: '停电检修', drill: '正步方阵', flu: '流感季', rush: '赶校车', fitness: '没抢到课', winter: '加厚羽绒服', morning: '集体早八', rotation: '一人一岗', budget: '经费紧张', sprint: '咖啡续命', inspection: '查寝', canteen: '食堂涨价' };
  const SP_ICON = { maintenance: 8, drill: 9, flu: 10, rush: 11, fitness: 12, winter: 13, morning: 14, rotation: 15, budget: 16, sprint: 17, inspection: 18, canteen: 19 };
  const MAP_IMG = { 'dining-hall': 'img/dining-hall.webp', 'siyuan-lake': 'img/siyuan-lake.webp' };
  const icon = (i, cls = 'ico') => `<i class="${cls}" style="background-position:-${i % 10 * 48}px -${Math.floor(i / 10) * 48}px"></i>`;
  const nightCard = (p, n) => `<b>第 ${n} 夜</b><div class="thumb" style="background-image:url(${MAP_IMG[p.map]})"></div>` +
    (p.special ? `<div class="sp">${icon(SP_ICON[p.special])}${SP_NAME[p.special]}</div>` : `<div class="sp none">无风波</div>`);
  const helpers = (slide) => {
    const qs = [...slide.querySelectorAll('ol li')]; let timers = [], intervals = [];
    return {
      at: (s, fn) => timers.push(setTimeout(fn, s * 1000)),
      every: (ms, fn) => { const id = setInterval(fn, ms); intervals.push(id); return id; },
      step: i => qs.forEach((li, k) => li.className = k < i ? 'done' : k === i ? 'on' : ''),
      stop: () => { timers.forEach(clearTimeout); timers = []; intervals.forEach(clearInterval); intervals = []; },
    };
  };

  /* ================= 正文 9 · 临时加班：先搭框架，再一层层往里加 ================= */
  (() => {
    const slide = document.querySelector('.frsl'), H = helpers(slide), main = slide.querySelector('.fr-main');
    const $ = s => main.querySelector(s);
    const track = $('.fw-track'), hero = $('.fw-hero'), pips = $('.pips'), purseEl = $('.purse'), daysEl = $('.days');
    const [hpBox, coinBox, fraudBox] = [...main.querySelectorAll('.fw-hud .st')];
    const stall = $('.fw-stall'), tier = stall.querySelector('.tier'), goods = stall.querySelector('.goods');
    const desk = $('.fw-desk'), slotsBox = desk.querySelector('.slots');
    const board = $('.fw-board'), aura = board.querySelector('.aura'), foes = board.querySelector('.foes'), unitsBox = board.querySelector('.units');
    const fx = $('.fw-fx');
    board.querySelector('.grid').innerHTML = Array.from({ length: 32 }, (_, i) => `<i class="${i >= 16 && i < 24 ? 'road' : ''}"></i>`).join('');
    const PLAN = makePlan(1708, 'normal', 2), NEXT = makePlan(1780, 'normal', 2);
    // 交我贴：[stickers.png 格号, 名字, 档次, 标价（鹿币）]，名字与标价取自 src/free/text.js、docs/free-mode.md
    const STK = {
      loner: [14, '孤勇者', '', 6], teamBuilding: [15, '出门团建', '', 6], practice: [47, '练习两年半', '', 6], fans: [48, '小黑子', '', 6],
      center: [49, 'C位出道', 'rare', 10], topStar: [52, '顶流', 'leg', 12], early: [11, '早八', '', 6], crazyThursday: [20, '疯狂星期四', '', 6],
      finalsEve: [24, '明天期末', '', 6], laborHours: [27, '劳动学时', '', 6], minimalist: [39, '四人寝', 'rare', 10], revision: [41, '论文返修', 'rare', 10],
      piggyBank: [36, '存钱罐', '', 3], stoneSpirit: [17, '石墩の怒', 'rare', 10],
    };
    const stk = key => icon(STK[key][0], 'stk');
    const rel = el => { let x = 0, y = 0; for (let e = el; e && e !== main; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } return { x, y, w: el.offsetWidth, h: el.offsetHeight, cx: x + el.offsetWidth / 2, cy: y + el.offsetHeight / 2 }; };
    const bump = el => { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); };
    let nts = [], slots = [], purse = 0, days = 0, hp = 10;
    const units = {};

    // ---------- 小工具 ----------
    function setHp(n, hit) { hp = n; pips.innerHTML = Array.from({ length: 10 }, (_, i) => `<i class="${i < n ? '' : 'lost'}${i === n && hit ? ' hit' : ''}"></i>`).join(''); }
    function setPurse(v, delta) {
      purse = v; purseEl.textContent = v; bump(coinBox);
      if (delta) { const r = rel(coinBox); text(r.x + r.w - 150, r.y + 14, (delta > 0 ? '+' : '') + delta, delta > 0 ? 'var(--amber-hi)' : 'var(--led)'); }
    }
    function countDays(to, t) { const from = days; days = to; for (let k = 1; k <= 8; k++) H.at(t + k * .05, () => { daysEl.textContent = Math.round(from + (to - from) * k / 8); if (k === 8) bump(fraudBox); }); }
    function text(x, y, s, color) {
      const el = document.createElement('div'); el.className = 'pt'; el.textContent = s; el.style.cssText = `left:${x}px;top:${y}px;color:${color}`; fx.appendChild(el);
      el.animate([{ transform: 'translateY(16px) scale(.6)', opacity: 0 }, { transform: 'translateY(-6px) scale(1.15)', opacity: 1, offset: .25 }, { transform: 'translateY(-34px)', opacity: 1, offset: .75 }, { transform: 'translateY(-50px)', opacity: 0 }], { duration: 1200, easing: 'ease-out' }).onfinish = () => el.remove();
    }
    function coins(from, to, n) {
      for (let k = 0; k < n; k++) {
        const el = document.createElement('i'); el.className = 'coin'; fx.appendChild(el);
        const sx = from.cx + (Math.random() - .5) * 80, sy = from.y + from.h - 30;
        el.style.cssText = `left:${sx}px;top:${sy}px`;
        const dx = to.cx - sx + (Math.random() - .5) * 30, dy = to.cy - sy;
        el.animate([{ transform: 'translate(0,0) scale(.3)', opacity: 0 }, { transform: `translate(${dx * .2}px,${-70 - Math.random() * 40}px) scale(1.2)`, opacity: 1, offset: .3 }, { transform: `translate(${dx}px,${dy}px) scale(.8)`, opacity: 1 }],
          { duration: 650, delay: k * 55, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'both' }).onfinish = () => el.remove();
      }
    }
    function setCur(n) { nts.forEach((el, i) => el.classList.toggle('cur', i === n)); }
    // 钱包生利息：硬币从钱包里蹦出来再落回去，每 5 鹿币生 1，最多 5
    function sprout(n) {
      const r = rel(coinBox);
      for (let k = 0; k < n; k++) {
        const el = document.createElement('i'); el.className = 'coin'; fx.appendChild(el);
        const sx = r.x + r.w - 90 + (k - (n - 1) / 2) * 26, sy = r.y + 10;
        el.style.cssText = `left:${sx}px;top:${sy}px`;
        el.animate([{ transform: 'translate(0,0) scale(.3)', opacity: 0 }, { transform: `translate(0,-${60 + k * 6}px) scale(1.2)`, opacity: 1, offset: .45 }, { transform: 'translate(0,6px) scale(.8)', opacity: 1 }],
          { duration: 600, delay: k * 70, easing: 'cubic-bezier(.3,.6,.6,1)', fill: 'both' }).onfinish = () => el.remove();
      }
    }
    // 过完一夜：亮卡 → 打勾；天亮先按钱包余额生利息，再把剩下的思元化成硬币换进钱包；无诈骗日跟着涨
    function night(n, t, gain, toDays, leak) {
      H.at(t, () => setCur(n));
      if (leak) H.at(t + .2, () => { nts[n].classList.add('leak'); setHp(hp - leak, true); bump(hpBox); });
      H.at(t + .4, () => { nts[n].classList.remove('cur'); nts[n].classList.add('done'); });
      if (!gain) return;
      H.at(t + .6, () => coins(rel(nts[n]), rel(coinBox), Math.min(9, gain)));
      H.at(t + .2, () => {
        const interest = Math.min(5, Math.floor(purse / 5));
        if (!interest) return;
        sprout(interest);
      });
      H.at(t + .65, () => {
        const interest = Math.min(5, Math.floor(purse / 5));
        if (!interest) return;
        purse += interest; purseEl.textContent = purse; bump(coinBox);
        const r = rel(coinBox); text(r.x + 150, r.y + 14, '+' + interest + ' 利息', 'var(--teal)');
      });
      H.at(t + 1.25, () => setPurse(purse + gain, gain)); countDays(toDays, t + .9);
    }
    function stock(keys, extraLeg) {
      goods.innerHTML = keys.map((k, i) => `<div class="good deal ${STK[k][2]}" data-k="${k}" style="animation-delay:${i * 90}ms">${stk(k)}<b>${STK[k][1]}</b><span class="price">${STK[k][3]}</span></div>`).join('');
    }
    // 买下：卡片抬起 → 插图从卡面揭起、划一道弧飞到值班台 → 落到空位同样大小，压一下贴实
    function buy(key, si, t) {
      H.at(t, () => goods.querySelector(`[data-k="${key}"]`)?.classList.add('pick'));
      H.at(t + .35, () => {
        const card = goods.querySelector(`[data-k="${key}"]`), c = rel(card), to = rel(slots[si]);
        card.classList.add('lifted');
        card.animate([{ opacity: 1, transform: 'translateY(-14px)' }, { opacity: 0, transform: 'translateY(6px) scale(.92)' }], { duration: 320, delay: 120, easing: 'ease-in', fill: 'forwards' });
        setPurse(purse - STK[key][3], -STK[key][3]);
        const el = document.createElement('div'); el.className = 'fly'; el.innerHTML = stk(key); fx.appendChild(el);
        const x0 = c.cx - 48, y0 = c.y - 14 + 3 + 14; el.style.cssText = `left:${x0}px;top:${y0}px`;
        const dx = to.cx - 48 - x0, dy = to.cy - 48 - y0;
        const fl = el.animate([
          { transform: 'translate(0,0) scale(1) rotate(0)', easing: 'cubic-bezier(.3,0,.4,1)' },
          { transform: 'translate(0,-26px) scale(1.12) rotate(-5deg)', offset: .2, easing: 'cubic-bezier(.45,0,.25,1)' },
          { transform: `translate(${dx}px,${dy - 22}px) scale(.88) rotate(3deg)`, offset: .82, easing: 'cubic-bezier(.5,0,.8,.4)' },
          { transform: `translate(${dx}px,${dy}px) scale(.8) rotate(0)` },
        ], { duration: 720, fill: 'forwards' });
        fl.onfinish = () => {
          el.remove();
          const s = slots[si]; s.dataset.k = key; s.innerHTML = stk(key); s.classList.toggle('gold', STK[key][2] === 'leg');
          s.firstChild.animate([{ transform: 'scale(1.12,.86)' }, { transform: 'scale(.96,1.05)', offset: .5 }, { transform: 'none' }], { duration: 220, easing: 'ease-out' });
          s.animate([{ boxShadow: '0 0 0 6px #ffd58a, 0 0 30px #efb24a' }, { boxShadow: '0 0 0 0 #ffd58a00, 0 0 0 #efb24a00' }], { duration: 450, easing: 'ease-out' });
        };
      });
    }
    // 撕掉：沿锯齿撕口分成两半倒向两边，退回三成标价
    function tear(si, t) {
      H.at(t, () => slots[si].firstChild?.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-6deg)' }, { transform: 'rotate(5deg)' }, { transform: 'rotate(0)' }], { duration: 300 }));
      H.at(t + .32, () => {
        const s = slots[si], r = rel(s), key = s.dataset.k; s.innerHTML = ''; delete s.dataset.k;
        const zig = 'polygon(0 0, 52% 0, 44% 18%, 56% 36%, 42% 54%, 55% 72%, 45% 88%, 50% 100%, 0 100%)';
        const zag = 'polygon(52% 0, 100% 0, 100% 100%, 50% 100%, 45% 88%, 55% 72%, 42% 54%, 56% 36%, 44% 18%)';
        [[zig, -1], [zag, 1]].forEach(([clip, d]) => {
          const h = document.createElement('div'); h.className = 'half'; h.innerHTML = stk(key); h.style.cssText = `left:${r.cx - 42}px;top:${r.cy - 42}px;clip-path:${clip}`; fx.appendChild(h);
          h.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${d * 40}px,-20px) rotate(${d * 18}deg)`, opacity: 1, offset: .3 }, { transform: `translate(${d * 90}px,160px) rotate(${d * 60}deg)`, opacity: 0 }], { duration: 750, easing: 'cubic-bezier(.4,0,.8,.6)', fill: 'forwards' }).onfinish = () => h.remove();
        });
        setPurse(purse + 2, 2);
      });
    }
    // 小棋盘：第 2 行是路，其余格站干员
    const cell = (c, r) => ({ left: c * 64 + 'px', top: r * 64 + 'px' });
    function place(id, unit, c, r) { const el = makeSpr(unit, 'fight'); el.classList.add('drop'); Object.assign(el.style, cell(c, r)); unitsBox.appendChild(el); units[id] = { el, c, r }; }
    function move(id, c, r) {
      const unit = units[id];
      faceTravel(unit.el, c - unit.c);
      Object.assign(unit.el.style, cell(c, r));
      Object.assign(unit, { c, r });
    }
    function hit(id, s, dy = 0, color = 'var(--amber-hi)') { const u = units[id]; text(rel(board).x + 17 + u.c * 64 + 32, rel(board).y + 22 + u.r * 64 - 18 + dy, s, color); }
    function setAura(c0, r0, c1, r1) { Object.assign(aura.style, { left: 17 + c0 * 64 + 'px', top: 22 + r0 * 64 + 'px', width: (c1 - c0 + 1) * 64 + 'px', height: (r1 - r0 + 1) * 64 + 'px', opacity: 1 }); }
    function setTier(cls, label) { tier.className = 'tier flip ' + cls; tier.textContent = label; stall.classList.toggle('leg', cls === 'leg'); }

    function resetBoardBase() {
      fx.innerHTML = ''; unitsBox.innerHTML = ''; foes.innerHTML = ''; goods.innerHTML = '';
      for (const k in units) delete units[k];
      purse = 0; days = 0; purseEl.textContent = '0'; daysEl.textContent = '0'; setHp(10);
      [hpBox, coinBox, fraudBox, stall, desk, board].forEach(el => el.classList.remove('in'));
      setTier('', '普通'); tier.classList.remove('flip');
      Object.assign(aura.style, { opacity: 0, left: '17px', top: '22px', width: '0px', height: '0px' });
      slotsBox.innerHTML = '<div class="slot"></div>'.repeat(5); slots = [...slotsBox.children];
      track.innerHTML = PLAN.map((_, i) => `<div class="nt" style="z-index:${i ? 6 - i : 7}"><b>第 ${i + 1} 夜</b><div class="thumb" style="background-image:url(img/dining-hall-gameplay.png)"></div><div class="sp"></div></div>`).join('');
      nts = [...track.children];
      hero.getAnimations().forEach(a => a.cancel()); hero.style.opacity = 0; hero.classList.remove('small');
    }

    function applyTrackInstant(withPlan) {
      nts.forEach((el, i) => {
        el.classList.add('in'); el.style.zIndex = '';
        if (withPlan) {
          el.querySelector('.thumb').style.backgroundImage = `url(${MAP_IMG[PLAN[i].map]})`;
          if (PLAN[i].special) {
            el.querySelector('.sp').innerHTML = `${icon(SP_ICON[PLAN[i].special])}<span>${SP_NAME[PLAN[i].special]}</span>`;
          }
        }
      });
      hpBox.classList.add('in');
    }

    function putSlot(si, key) {
      const s = slots[si];
      s.dataset.k = key; s.innerHTML = stk(key); s.classList.toggle('gold', STK[key][2] === 'leg');
    }

    function goStage(k) {
      H.stop(); H.step(k); resetBoardBase();

      if (k === 0) {
        H.at(.15, () => hero.animate([{ opacity: 0, transform: 'scale(.8)' }, { opacity: 1, transform: 'scale(1.03)', offset: .7 }, { opacity: 1, transform: 'none' }], { duration: 480, fill: 'forwards', easing: 'ease-out' }));
        H.at(1.25, () => {
          const c = rel(nts[0].querySelector('.thumb')), sc = c.w / 600;
          hero.classList.add('small');
          const a = hero.animate([{ opacity: 1, transform: 'none' }, { opacity: 1, transform: `translate(${c.x - 308}px,${c.y - 150 - (380 * sc - c.h) / 2}px) scale(${sc})` }],
            { duration: 600, fill: 'forwards', easing: 'cubic-bezier(.6,0,.2,1)' });
          a.onfinish = () => { hero.getAnimations().forEach(x => x.cancel()); hero.style.opacity = 0; };
        });
        H.at(1.55, () => nts[0].classList.add('in'));
        H.at(1.9, () => nts.slice(1).forEach((el, i) => {
          el.style.zIndex = 6 - i; el.classList.add('in');
          el.animate([{ transform: `translateX(${-(i + 1) * 176}px)`, opacity: 1 }, { transform: 'none', opacity: 1 }], { duration: 620, easing: 'cubic-bezier(.25,.8,.25,1)' });
        }));
        H.at(2.55, () => { hpBox.classList.add('in'); nts.forEach(el => el.style.zIndex = ''); });
        for (let n = 0; n < 7; n++) night(n, 2.9 + n * .28, 0, 0, n === 2 ? 1 : n === 5 ? 2 : 0);
        return;
      }

      if (k === 1) {
        applyTrackInstant(false);
        const imgs = Object.values(MAP_IMG);
        nts.forEach((el, i) => {
          const th = el.querySelector('.thumb');
          for (let j = 0; j < 8 + i * 2; j++) H.at(0.15 + j * .06, () => th.style.backgroundImage = `url(${imgs[j % 2]})`);
          H.at(0.15 + (8 + i * 2) * .06, () => { th.style.backgroundImage = `url(${MAP_IMG[PLAN[i].map]})`; el.animate([{ transform: 'scale(1.08)' }, { transform: 'none' }], { duration: 250 }); });
        });
        PLAN.forEach((p, i) => p.special && H.at(1.6 + [1, 2, 4, 6].indexOf(i) * .26, () => {
          nts[i].querySelector('.sp').innerHTML = `${icon(SP_ICON[p.special])}<span>${SP_NAME[p.special]}</span><i class="ring"></i><i class="ring" style="animation-delay:.2s"></i>`;
        }));
        return;
      }

      if (k === 2) {
        applyTrackInstant(true);
        coinBox.classList.add('in'); fraudBox.classList.add('in');
        night(0, 0.25, 7, 12);
        H.at(1.4, () => { stall.classList.add('in'); desk.classList.add('in'); board.classList.add('in'); });
        H.at(1.6, () => {
          stock(['loner', 'early', 'crazyThursday']);
          foes.append(makeSpr('scholar', 'walk'), makeSpr('deadline', 'walk')); foes.lastChild.style.animationDelay = '-3.5s';
        });
        buy('loner', 0, 2.35);
        return;
      }

      if (k === 3) {
        applyTrackInstant(true);
        nts[0].classList.add('done');
        coinBox.classList.add('in'); fraudBox.classList.add('in'); stall.classList.add('in'); desk.classList.add('in'); board.classList.add('in');
        purse = 1; days = 12; purseEl.textContent = '1'; daysEl.textContent = '12';
        putSlot(0, 'loner');
        foes.append(makeSpr('scholar', 'walk'), makeSpr('deadline', 'walk')); foes.lastChild.style.animationDelay = '-3.5s';
        place('basic', 'basic', 1, 1); place('counselor', 'counselor', 6, 0); place('dove', 'dove', 4, 3);
        ['basic', 'counselor', 'dove'].forEach((id, i) => H.at(0.45 + i * .14, () => hit(id, '+32.5%')));
        night(1, 1.4, 10, 26);
        H.at(2.5, () => stock(['teamBuilding', 'finalsEve', 'laborHours']));
        tear(0, 3.1);
        buy('teamBuilding', 0, 3.8);
        H.at(4.8, () => { move('basic', 3, 1); move('counselor', 4, 1); move('dove', 5, 1); });
        H.at(5.5, () => hit('basic', '+15%', 18)); H.at(5.65, () => hit('counselor', '+30%', -30)); H.at(5.8, () => hit('dove', '+15%', 18));
        night(2, 6.2, 15, 39);
        H.at(7.3, () => stock(['practice', 'fans', 'center']));
        buy('practice', 1, 7.9); buy('fans', 2, 8.3); buy('center', 3, 8.7);
        H.at(9.7, () => { move('counselor', 3, 0); place('medic', 'medic', 5, 0); });
        H.at(10.0, () => place('kunkun', 'kunkun', 4, 1));
        H.at(10.4, () => setAura(3, 0, 5, 2));
        H.at(11.0, () => {
          [0, 1, 2, 3].forEach(i => slots[i].classList.add('glow'));
          ['basic', 'counselor', 'dove', 'medic'].forEach(id => hit(id, '↑'));
        });
        return;
      }

      if (k === 4) {
        applyTrackInstant(true);
        [0, 1, 2].forEach(i => nts[i].classList.add('done'));
        coinBox.classList.add('in'); fraudBox.classList.add('in'); stall.classList.add('in'); desk.classList.add('in'); board.classList.add('in');
        purse = 6; days = 39; purseEl.textContent = '6'; daysEl.textContent = '39';
        putSlot(0, 'teamBuilding'); putSlot(1, 'practice'); putSlot(2, 'fans'); putSlot(3, 'center');
        foes.append(makeSpr('scholar', 'walk'), makeSpr('deadline', 'walk')); foes.lastChild.style.animationDelay = '-3.5s';
        place('basic', 'basic', 3, 1); place('counselor', 'counselor', 3, 0); place('dove', 'dove', 5, 1); place('medic', 'medic', 5, 0); place('kunkun', 'kunkun', 4, 1);
        setAura(3, 0, 5, 2);

        night(3, 0.25, 13, 58);
        H.at(1.4, () => { setTier('rare', '稀有'); stock(['minimalist', 'piggyBank', 'revision', 'stoneSpirit']); });
        night(4, 2.5, 14, 76);
        H.at(3.65, () => { setTier('leg', '传说'); stock(['topStar', 'early', 'finalsEve', 'minimalist']); });
        buy('topStar', 4, 4.9);
        H.at(5.9, () => { place('alumni', 'alumni', 0, 3); setAura(0, 0, 7, 3); });
        H.at(6.4, () => hit('alumni', '↑'));
        night(5, 7.0, 15, 93); night(6, 7.6, 0, 110);
        H.at(8.4, () => {
          setCur(-1); H.step(5);
          const st = document.createElement('div'); st.className = 'fw-stamp'; st.textContent = '本周通关'; fx.appendChild(st);
        });
        H.at(10.1, () => {
          fx.querySelector('.fw-stamp')?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' });
          slots.forEach((s, i) => s.firstChild?.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${(i - 2) * 14}px,240px) rotate(${(i % 2 ? 1 : -1) * 70}deg)`, opacity: 0 }], { duration: 700, delay: i * 70, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'forwards' }));
          Object.values(units).forEach(u => u.el.classList.add('poof'));
          aura.style.opacity = 0;
          goods.querySelectorAll('.good').forEach(g => g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' }));
        });
        H.at(11.0, () => {
          slots.forEach(s => { s.innerHTML = ''; s.className = 'slot'; }); setTier('', '普通');
          setHp(10); setPurse(0); purse = 0; days = 0; daysEl.textContent = '0'; bump(fraudBox);
          nts.forEach((el, i) => {
            el.classList.remove('done', 'cur', 'leak');
            el.animate([{ transform: 'none' }, { transform: 'rotateY(90deg)', offset: .5 }, { transform: 'none' }], { duration: 500, delay: i * 70 });
            H.at(11.25 + i * .07, () => {
              const p = NEXT[i]; el.querySelector('.thumb').style.backgroundImage = `url(${MAP_IMG[p.map]})`;
              el.querySelector('.sp').innerHTML = p.special ? `${icon(SP_ICON[p.special])}<span>${SP_NAME[p.special]}</span>` : '';
            });
          });
        });
      }
    }
    slide.addEventListener('step', e => goStage(e.detail));
    slide.addEventListener('leave', H.stop);
    if (slide.classList.contains('active')) goStage(Number(slide.dataset.k || 0));
  })();

  /* ================= 正文 10 · 种子确定性 ================= */
  (() => {
    const slide = document.querySelector('.sdsl'), H = helpers(slide);
    const seedBox = slide.querySelector('.sd-seed'), seedEl = seedBox.querySelector('.seed');
    const wires = slide.querySelector('.sd-wires'), streamsBox = slide.querySelector('.sd-streams'), planBox = slide.querySelector('.sd-plan');
    const main = slide.querySelector('.sd-main'), wave = slide.querySelector('.sd-wave'), slotsBox = wave.querySelector('.wv-slots');
    const numEl = wave.querySelector('.wv-num'), curEl = numEl.querySelector('.cur'), fill = wave.querySelector('.wv-bar .fill'), bar = wave.querySelector('.wv-bar'), backEl = wave.querySelector('.wv-back');
    // 编号 1780 第 5 夜（二餐，预算 66）的真实搜索：每叠按编号洗好的顺序，取自 src/free/wave-tables.js 与 encounter.js 的回溯
    const BUDGET = 66;
    const WAVE = [
      ['正面起势', [[16, [['scholar', 2], ['scammer', 1], ['elder', 1]]], [15, [['elder', 1], ['scholar', 1], ['deadline', 3]]]]],
      ['重远程合', [[17, [['treant', 1], ['scammer', 1], ['scholar', 2]]], [17, [['treant', 1], ['elder', 1], ['deadline', 2]]], [17, [['elder', 1], ['treant', 1], ['scammer', 1]]]]],
      ['上路侧击', [[17, [['treant', 1], ['scholar', 2], ['deadline', 2]]], [16, [['elder', 1], ['scammer', 1], ['deadline', 3]]]]],
      ['决胜加压', [[17, [['treant', 1], ['scammer', 1], ['elder', 1]]], [17, [['elder', 1], ['treant', 1], ['deadline', 2]]]]],
    ];
    let stacks = [], spent = 0;
    function buildWave() {
      slotsBox.innerHTML = WAVE.map(([name, cards]) => `<div class="wv-slot"><b>${name}</b><div class="stack">${cards.map(([cost], k) =>
        `<div class="wv-card" style="--k:${k}"><div class="front"><div class="foes"></div><b class="cost">${cost}</b></div><div class="back">?</div></div>`).join('')}</div></div>`).join('');
      stacks = [...slotsBox.querySelectorAll('.stack')].map((st, i) => [...st.children].map((card, k) => {
        const foes = card.querySelector('.foes');
        WAVE[i][1][k][1].forEach(([u, n]) => { const row = document.createElement('span'); row.append(makeSpr(u)); row.insertAdjacentHTML('beforeend', `<em>×${n}</em>`); foes.append(row); });
        return card;
      }));
      spent = 0; curEl.textContent = '0'; fill.style.width = '0%'; numEl.className = 'wv-num'; bar.className = 'wv-bar';
    }
    const setSpent = (v, over) => {
      spent = v; curEl.textContent = v; fill.style.width = Math.min(100, v / BUDGET * 100) + '%';
      numEl.className = 'wv-num' + (over ? ' over' : v >= BUDGET * .9 ? ' ok' : '');
      bar.className = 'wv-bar' + (over ? ' over' : v >= BUDGET * .9 ? ' ok' : '');
      if (over) { numEl.animate([{ transform: 'none' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(6px)' }, { transform: 'none' }], { duration: 400 }); }
    };
    // 翻牌：转到侧面时换面
    // 换面按计时器走、只认最后一次的目标朝向，后台标签页节流时也不会翻错
    function flip(card, up) {
      card.dataset.up = up ? '1' : '';
      card.animate([{ transform: 'translateY(var(--y)) rotateY(0)' }, { transform: 'translateY(var(--y)) rotateY(90deg)' }], { duration: 140, easing: 'ease-in' });
      H.at(.14, () => {
        card.classList.toggle('up', !!card.dataset.up);
        card.animate([{ transform: 'translateY(var(--y)) rotateY(-90deg)' }, { transform: 'translateY(var(--y)) rotateY(0)' }], { duration: 160, easing: 'ease-out' });
      });
    }
    function take(i, k, t) {
      H.at(t, () => { const c = stacks[i][k]; c.classList.add('top'); flip(c, true); });
      H.at(t + .32, () => setSpent(spent + WAVE[i][1][k][0]));
    }
    function reject(i, k, t) {
      H.at(t, () => { const c = stacks[i][k]; c.classList.add('top'); flip(c, true); });
      H.at(t + .32, () => { setSpent(spent + WAVE[i][1][k][0], true); stacks[i][k].classList.add('bad'); });
      H.at(t + .95, () => { const c = stacks[i][k]; c.classList.remove('bad', 'top'); flip(c, false); setSpent(spent - WAVE[i][1][k][0]); });
    }
    function shuffle() {
      stacks.flat().forEach((c, n) => c.animate([{ transform: 'translateY(var(--y))' }, { transform: `translate(${n % 2 ? 46 : -46}px, calc(var(--y) - 30px)) rotate(${n % 2 ? 8 : -8}deg)` }, { transform: 'translateY(var(--y))' }],
        { duration: 520, delay: (n % 3) * 70, easing: 'ease-in-out' }));
    }
    const STREAMS = [
      ['地图与风波', 'random(编号)', s => s],
      ['上岗领用', 'random(编号×17+3)', s => s * 17 + 3],
      ['告警邮件', 'random(编号×73+19)', s => s * 73 + 19],
      ['摊位货品', 'random(编号×31+夜×7+…)', s => s * 31 + 7],
    ];
    const Y = [50, 165, 280, 395];
    wires.innerHTML = Y.map(y => `<path d="M340 230 C 385 230, 385 ${y}, 430 ${y}"/>`).join('');
    streamsBox.innerHTML = STREAMS.map(([name, f]) => `<div class="row"><div><b>${name}</b><code>${f}</code></div><div class="nums">${'<i>.--</i>'.repeat(4)}</div></div>`).join('');
    const rows = [...streamsBox.children], paths = [...wires.children];
    const fmt = v => '.' + String(Math.floor(v * 100)).padStart(2, '0');
    function roll(seed, settle) {
      rows.forEach((r, k) => {
        const nums = [...r.querySelectorAll('i')], gen = random(STREAMS[k][2](seed)), real = nums.map(() => fmt(gen()));
        let n = 0; const iv = H.every(settle, () => {
          nums.forEach((el, i) => el.textContent = n < 6 + i ? fmt(Math.random()) : real[i]);
          if (++n > 11) clearInterval(iv);
        });
      });
    }
    function setStreamsInstant(seed) {
      paths.forEach(p => p.classList.add('on'));
      rows.forEach((r, k) => {
        r.classList.add('in');
        const nums = [...r.querySelectorAll('i')], gen = random(STREAMS[k][2](seed));
        nums.forEach(el => { el.textContent = fmt(gen()); });
      });
    }
    // 编号定下时，每条线上跑一个光点，从编号送到各条随机流
    function pulse(only) {
      paths.forEach((p, k) => {
        if (only != null && k !== only) return;
        const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.setAttribute('r', 9); wires.appendChild(c);
        const L = p.getTotalLength(), t0 = performance.now();
        const f = now => { const u = Math.min(1, (now - t0) / 450), e = u * u * (3 - 2 * u), pt = p.getPointAtLength(L * e); c.setAttribute('cx', pt.x); c.setAttribute('cy', pt.y); c.setAttribute('opacity', u < .85 ? 1 : (1 - u) / .15); u < 1 ? requestAnimationFrame(f) : (c.remove(), rows[k].animate([{ borderColor: '#ffd58a', boxShadow: '0 0 24px #efb24a' }, { borderColor: '', boxShadow: '0 0 0 #0000' }], { duration: 500 })); };
        requestAnimationFrame(f);
      });
    }
    function typeSeed(t, text) {
      [...text].forEach((_, i) => H.at(t + i * .16, () => { seedEl.textContent = text.slice(0, i + 1).padEnd(4, '-'); }));
      H.at(t + text.length * .16, () => { seedBox.classList.remove('flash'); void seedBox.offsetWidth; seedBox.classList.add('flash'); if (paths[0].classList.contains('on')) pulse(); });
    }
    function showPlan(seed, compare) {
      const plan = makePlan(seed, 'normal', 2);
      planBox.innerHTML = plan.map((p, i) => {
        const same = compare && compare[i].map === p.map && compare[i].special === p.special;
        return `<div class="nt flip ${compare ? (same ? 'same' : 'diff') : ''}" style="animation-delay:${i * 90}ms;--d:${i * 90 + 320}ms">${nightCard(p, i + 1)}</div>`;
      }).join('');
      return plan;
    }
    function goStage(k) {
      H.stop(); H.step(k);
      seedEl.textContent = '----'; planBox.innerHTML = ''; main.classList.remove('wave'); backEl.classList.remove('on'); buildWave();
      rows.forEach(r => { r.classList.remove('in', 'hot'); r.querySelectorAll('i').forEach(i => i.textContent = '.--'); });
      paths.forEach(p => p.classList.remove('on', 'hot'));

      if (k === 0) {
        typeSeed(.2, '1708');
        return;
      }
      if (k === 1) {
        seedEl.textContent = '1708';
        paths.forEach(p => p.classList.add('on'));
        rows.forEach((r, i) => H.at(.15 + i * .22, () => r.classList.add('in')));
        H.at(.6, () => pulse());
        H.at(1.05, () => roll(1708, 55));
        H.at(2.15, () => { rows[0].classList.add('hot'); paths[0].classList.add('hot'); showPlan(1708); });
        return;
      }
      if (k === 2) {
        seedEl.textContent = '1708';
        setStreamsInstant(1708);
        const A = makePlan(1708, 'normal', 2);
        planBox.innerHTML = A.map((p, i) => `<div class="nt">${nightCard(p, i + 1)}</div>`).join('');
        typeSeed(.2, '1708');
        H.at(.95, () => { roll(1708, 38); showPlan(1708, A); });
        typeSeed(2.7, '1780');
        H.at(3.45, () => { roll(1780, 38); showPlan(1780, A); });
        return;
      }
      if (k === 3) {
        seedEl.textContent = '1780';
        setStreamsInstant(1780);
        const plan = makePlan(1780, 'normal', 2);
        planBox.innerHTML = plan.map((p, i) => `<div class="nt ${i !== 4 ? 'dim' : 'scan'}">${nightCard(p, i + 1)}</div>`).join('');
        main.classList.add('wave');
        H.at(.55, shuffle);
        take(0, 0, 1.3); take(1, 0, 2.0); take(2, 0, 2.7);
        reject(3, 0, 3.5); reject(3, 1, 4.6);
        H.at(5.7, () => {
          backEl.classList.remove('on'); void backEl.offsetWidth; backEl.classList.add('on');
          const c = stacks[2][0]; c.classList.remove('top'); flip(c, false); setSpent(spent - WAVE[2][1][0][0]);
        });
        take(2, 1, 6.4);
        take(3, 0, 7.2);
        H.at(7.9, () => { const c = planBox.children[4]; c.classList.remove('scan'); c.style.setProperty('--d', '0ms'); c.classList.add('same'); });
        H.at(8.2, () => H.step(4));
      }
    }
    slide.addEventListener('step', e => goStage(e.detail));
    slide.addEventListener('leave', H.stop);
    if (slide.classList.contains('active')) goStage(Number(slide.dataset.k || 0));
  })();
})();
