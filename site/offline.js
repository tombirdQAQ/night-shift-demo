(async () => {
  const status = document.createElement('span');
  document.querySelector('#chrome').prepend(status);
  status.textContent = '正在缓存…';
  try {
    const reg = await navigator.serviceWorker.register('/sw.js', {updateViaCache:'none'});
    function report() {
      if (reg.waiting) status.textContent = '新版已缓存，关闭所有演示页后重开';
      else if (reg.installing) status.textContent = '正在缓存…';
      else status.textContent = reg.active ? '可离线演示' : '缓存失败，请联网刷新';
    }
    function watch() {
      reg.installing?.addEventListener('statechange', () => setTimeout(report, 0));
      report();
    }
    reg.addEventListener('updatefound', watch);
    watch();
    navigator.serviceWorker.ready.then(report);
  } catch { status.textContent = '仅在线演示'; }
})();
