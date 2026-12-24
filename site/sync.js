(() => {
  const cue = !!document.querySelector('#stepsList');
  const read = () => cue ? [curSlide, curStep] : [cur, step];
  const button = document.createElement('button');
  button.type = 'button';
  button.style.cssText = 'font:inherit;font-size:14px;border:1px solid #43506a;border-radius:7px;background:#151d2d;padding:7px 12px;cursor:pointer;color:#ffd58a';
  if (cue) {
    const bar = document.querySelector('.topbar');
    const wide = matchMedia('(orientation: landscape) and (max-height: 520px) and (min-width: 640px)');
    function placeButton() {
      button.style.flex = 'none';
      button.style.margin = wide.matches ? '0' : '5px var(--safe-r) 5px var(--safe-l)';
      button.style.padding = '5px 8px';
      if (wide.matches) bar.append(button);
      else bar.after(button);
    }
    wide.addEventListener('change', placeButton);
    placeButton();
  } else document.querySelector('#present').before(button);

  let code = '', socket, retry, heartbeat, lastReply, linked = false;
  let outstanding = 0;
  let applying = false, pending, frame;
  const idle = cue ? '联动演示' : '联动提词器';
  const show = label => {
    linked = label === '已联动';
    button.textContent = label;
    button.style.color = linked ? '#7ce3b1' : '#ffd58a';
  };
  show(idle);

  // Never accumulate commands during a transition. Only the newest target matters.
  function receive(target) {
    pending = target;
    cancelAnimationFrame(frame);
    function apply() {
      if (!cue && wiping) { frame = requestAnimationFrame(apply); return; }
      const [page, k] = pending;
      pending = null;
      if (read().join() === target.join()) return;
      const move = () => {
        applying = true;
        try {
          if (cue) { curSlide = page; curStep = k; render(true); }
          else go(page, k);
        } finally { applying = false; }
      };
      if (!cue && page === cur + 1 && !k && step === stepsOf(slides[cur])) next(move);
      else move();
    }
    apply();
  }

  function send() {
    if (socket?.readyState !== WebSocket.OPEN) return;
    outstanding++;
    socket.send(JSON.stringify(read()));
  }
  window.pageLink = {
    changed() {
      if (applying) return;
      cancelAnimationFrame(frame);
      pending = null;
      if (linked) send();
    }
  };

  function drop() {
    clearTimeout(retry);
    clearInterval(heartbeat);
    cancelAnimationFrame(frame);
    pending = null;
    outstanding = 0;
    const old = socket;
    socket = null;
    old?.close();
    show(code ? '独立翻页 · 重连中' : idle);
  }
  function reconnect() {
    drop();
    if (code && navigator.onLine) retry = setTimeout(connect, 2500);
  }
  function connect() {
    drop();
    if (!code || !navigator.onLine) return;
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = socket = new WebSocket(protocol + '//' + location.host + '/pair/' + (cue ? 'cue/' : 'deck/') + code);
    lastReply = Date.now();
    heartbeat = setInterval(() => {
      if (Date.now() - lastReply > 11000) return reconnect();
      if (ws.readyState === 1) ws.send('ping');
    }, 4000);
    ws.onclose = e => {
      if (socket !== ws) return;
      if (e.code === 4002) { code = ''; drop(); return; }
      if (e.code === 4001) {
        show('连接占用 · 重试中');
        clearInterval(heartbeat);
        retry = setTimeout(connect, 4000);
      } else reconnect();
    };
    ws.onmessage = e => {
      if (socket !== ws) return;
      lastReply = Date.now();
      if (e.data === 'pong') return;
      if (e.data === 'waiting') {
        outstanding = 0;
        show(cue ? '等待演示端 · 点击退出' : '配对码 ' + code.slice(0,5) + ' ' + code.slice(5));
        return;
      }
      if (e.data === 'snapshot') return send();
      if (e.data === 'ack') {
        outstanding = Math.max(0, outstanding - 1);
        show('已联动');
        return;
      }
      // A pending local action will be sequenced after this incoming position.
      if (outstanding) return;
      const [page, k] = JSON.parse(e.data);
      const count = cue ? DECK[page]?.steps.length : slides[page] && stepsOf(slides[page]) + 1;
      if (!count || k >= count) return;
      show('已联动');
      receive([page, k]);
    };
  }
  const panel = document.createElement('dialog');
  panel.style.cssText = 'margin:auto;width:min(360px,90vw);box-sizing:border-box;padding:22px;color:#f3f5fa;background:#141d2d;border:1px solid #43506a;border-radius:15px;box-shadow:0 12px 60px #0009;font:16px/1.5 system-ui';
  panel.innerHTML = `
    <form style="display:grid;gap:14px">
      <strong style="font-size:20px"></strong>
      <p style="color:#b7c4da;font-size:14px"></p>
      <input aria-label="配对码" inputmode="numeric" autocomplete="off" placeholder="00000 00000" style="width:100%;box-sizing:border-box;padding:12px;border-radius:8px;border:1px solid #60718d;background:#080f1c;color:white;font:22px 'Demo Mono','Demo Sans',monospace;text-align:center;letter-spacing:3px">
      <div style="display:flex;justify-content:flex-end;gap:12px">
        <button type="button">取消</button><button type="submit"></button>
      </div>
    </form>`;
  document.body.append(panel);
  const input = panel.querySelector('input');
  const [cancel, submit] = panel.querySelectorAll('button');
  for (const action of [cancel, submit]) action.style.cssText = button.style.cssText + ';margin:0;padding:9px 18px';
  submit.style.background = '#ffd58a';
  submit.style.color = '#141d2d';
  cancel.onclick = () => panel.close();
  panel.onkeydown = event => event.stopPropagation();
  panel.onclick = event => event.stopPropagation();
  panel.querySelector('form').onsubmit = event => {
    event.preventDefault();
    if (code) {
      code = '';
      drop();
    } else {
      const value = input.value.replace(/\s/g, '');
      if (!/^\d{10}$/.test(value)) {
        panel.querySelector('p').textContent = '请填写完整的 10 位数字配对码。';
        input.focus();
        return;
      }
      code = value;
      connect();
    }
    panel.close();
  };
  button.onclick = () => {
    button.blur();
    if (cue || code) {
      panel.querySelector('strong').textContent = code ? '结束联动？' : '联动演示';
      panel.querySelector('p').textContent = code ? '两端将恢复独立翻页。' : '输入演示端显示的 10 位配对码。连接后，提词器会跟随演示端当前进度。';
      submit.textContent = code ? '结束联动' : '连接';
      input.hidden = !!code;
      input.value = '';
      panel.showModal();
      if (!code) input.focus();
    } else {
      code = Array.from(crypto.getRandomValues(new Uint32Array(2)), n => String(n % 100000).padStart(5,'0')).join('');
      connect();
    }
  };
  addEventListener('offline', drop);
  addEventListener('online', connect);
  addEventListener('pagehide', drop);
  addEventListener('pageshow', () => { if (code && !socket) connect(); });
})();
