// Install the entire deck atomically. Keep open presentations on their own release.
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(version);
  try {
    for (let i = 0; i < files.length; i += 8)
      await cache.addAll(files.slice(i, i+8).map(path => new Request(path, {cache:'no-cache'})));
  } catch (err) {
    await caches.delete(version);
    throw err;
  }
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys())
    if (key.startsWith('night-shift-') && key !== version) await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const req = event.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const path = url.pathname === '/index.html' ? '/' : ['/cue.html','/cue/'].includes(url.pathname) ? '/cue' : url.pathname;
  if (!files.includes(path)) return;
  event.respondWith((async () => {
    const res = await (await caches.open(version)).match(path);
    if (!res) return fetch(req);
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get('Range'));
    if (!range) return res;
    const bytes = await res.arrayBuffer(), size = bytes.byteLength;
    const start = Number(range[1]), end = Math.min(Number(range[2] || size-1), size-1);
    if (start > end) return new Response(null, {status:416, headers:{'Content-Range':'bytes */'+size}});
    return new Response(bytes.slice(start,end+1), {status:206, headers:{
      'Content-Type':res.headers.get('Content-Type'), 'Content-Length':String(end-start+1),
      'Content-Range':'bytes '+start+'-'+end+'/'+size, 'Accept-Ranges':'bytes'
    }});
  })());
});
