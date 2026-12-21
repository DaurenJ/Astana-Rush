// Код и документ проверяем в сети; крупные ресурсы неизменны в пределах версии.
const CACHE = 'astana-rush-v56.79';
const scope = self.registration.scope;
self.addEventListener('install', e => e.waitUntil(self.skipWaiting()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  await self.clients.claim();
  const older = (await caches.keys()).filter(k => /^astana-rush-v\d+(?:\.\d+)?$/.test(k) && k !== CACHE);
  older.sort((a,b) => b.localeCompare(a, 'en', {numeric:true}));
  await Promise.all(older.slice(1).map(k => caches.delete(k)));
})()));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(scope) || req.headers.has('range')) return;
  const heavy = /^(assets|lib|icons)\//.test(req.url.slice(scope.length));
  const options = {ignoreSearch: req.mode === 'navigate'};
  const cache = caches.open(CACHE).catch(()=>null);
  const result=(async()=>{
    const c=await cache;
    const cached=await c?.match(req,options).catch(()=>undefined);
    if(heavy && cached)return {response:cached};
    try{
      const response=await fetch(req);
      if(response.ok && response.status!==206 && c){
        const write=c.put(req,response.clone()).catch(()=>{});
        return {response,write};
      }
      return {response:!response.ok && cached ? cached : response};
    }catch(err){
      if(cached)return {response:cached};
      const previous=await caches.match(req,options).catch(()=>undefined);
      if(previous)return {response:previous};
      throw err;
    }
  })();
  e.waitUntil(result.then(r=>r.write).catch(()=>{}));
  e.respondWith(result.then(r=>r.response));
});
