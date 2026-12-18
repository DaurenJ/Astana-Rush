// Код и документ сначала проверяем в сети. Модели можно сразу отдать из кеша.
const CACHE = 'astana-rush-v56.7';
const scope = self.registration.scope;
self.addEventListener('install', e => e.waitUntil(self.skipWaiting()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  await self.clients.claim();
  // Не удаляем кеши других сайтов и последнюю рабочую версию при обновлении.
  const older = (await caches.keys()).filter(k => /^astana-rush-v\d+(?:\.\d+)?$/.test(k) && k !== CACHE);
  older.sort((a,b) => Number(b.split('-v')[1]) - Number(a.split('-v')[1]));
  await Promise.all(older.slice(1).map(k => caches.delete(k)));
})()));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(scope) || req.headers.has('range')) return;
  const heavy = /^(assets|lib|icons)\//.test(req.url.slice(scope.length));
  const options = { ignoreSearch: req.mode === 'navigate' };
  // Регистрируем waitUntil синхронно, пока событие активно.
  const network = fetch(req);
  const cache = caches.open(CACHE);
  const hit = cache.then(c => c.match(req, options)).catch(() => undefined);
  const fresh = network.then(response => {
    if (response.ok && response.status !== 206) {
      const copy = response.clone();
      return cache.then(c => c.put(req, copy));
    }
  });
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith((async () => {
    const cached = await hit;
    if (heavy && cached) return cached;
    try {
      const response = await network;
      return !response.ok && cached ? cached : response;
    } catch (err) {
      if (cached) return cached;
      const previous = await caches.match(req, options);
      if (previous) return previous;
      throw err;
    }
  })());
});
