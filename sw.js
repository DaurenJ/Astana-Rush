// Офлайн-режим: всё, что игра однажды загрузила, остаётся в кеше телефона.
// Код (html/js) — сначала из сети, чтобы обновления приходили сразу; без сети — из кеша.
// Модели, звуки, картинки — сразу из кеша (быстрый старт), а в фоне тихо обновляются.
const CACHE = 'astana-rush-v19';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const heavy = /\/(assets|lib|icons)\//.test(new URL(req.url).pathname);
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: !heavy && req.mode === 'navigate' });
    const net = fetch(req).then((r) => { if (r.ok) cache.put(req, r.clone()); return r; });
    if (heavy && hit) { e.waitUntil(net.catch(() => {})); return hit; }
    try { return await net; } catch (err) { if (hit) return hit; throw err; }
  })());
});
