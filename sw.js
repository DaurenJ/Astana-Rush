// Код и документ проверяем в сети; крупные ресурсы неизменны в пределах версии.
const CACHE = 'astana-rush-v62.5';
const scope = self.registration.scope;
// Тяжёлые файлы переживают выпуск новой версии: у каждого отпечаток содержимого, заново качаем только изменившиеся.
// Таблицу пишет tools/stamp.py. Если её забыли обновить (STAMP_FOR не от этой версии), работает прежний порядок.
/*STAMP*/
const STAMP_FOR = '62_5';
const STAMPS = {"assets/car_sedan8.webp":"1364f94af7","assets/cars.glb":"ca81f5f9d7","assets/cars2d.webp":"4ff0fc04b2","assets/fleet45/byd.glb.bin":"6fe650ea51","assets/fleet45/camry.glb.bin":"13bdffd8f5","assets/fleet45/changan.glb.bin":"d43121a920","assets/fleet45/cobalt.glb.bin":"27b987abf8","assets/fleet45/crossover.glb.bin":"e65150d2ad","assets/fleet45/cruiser.glb.bin":"7813e77b27","assets/fleet45/distant.glb.bin":"11ef79fd8b","assets/fleet45/govcar.glb.bin":"4da7cdff89","assets/fleet45/k5.glb.bin":"1db320e65a","assets/fleet45/limo.glb.bin":"89b0ac1cc0","assets/fleet45/police.glb.bin":"8540a30b2a","assets/fleet45/sonata.glb.bin":"6cf4177793","assets/fleet45/taxi.glb.bin":"6dd101ba90","assets/fleet45/tucson.glb.bin":"1585505974","assets/fleet45/wcar.glb.bin":"2c166c1127","assets/hero.glb":"ac01cf6d13","assets/kenney-LICENSE.txt":"c33b7f6453","assets/lrt.glb":"e813d975ac","assets/models/akorda.glb":"ae39fd5bd4","assets/models/b_lglass.glb":"038c8ff620","assets/models/b_lornament.glb":"b157930c19","assets/models/b_rbrick.glb":"4dc665c553","assets/models/b_rpanel.glb":"487c68df15","assets/models/baiterek.glb":"e868ec5ed0","assets/models/hazrat.glb":"7205389f97","assets/models/k_ambulance.glb":"969f6f9737","assets/models/k_cone.glb":"6ef9111cb3","assets/models/k_fire.glb":"44af67ac14","assets/models/k_garbage.glb":"330904e0bf","assets/models/k_loader.glb":"61634f7976","assets/models/k_van.glb":"490771e912","assets/models/kazakheli.glb":"129c2442a4","assets/models/khanshatyr.glb":"feeede1e0d","assets/models/kiosk.glb":"966ab1367c","assets/models/lamp.glb":"42e391825c","assets/models/nuralem.glb":"c4aee8f0e0","assets/models/police.glb":"594c2f346c","assets/models/pyramid.glb":"4d65b27736","assets/models/s_closed.glb":"0657f5e5c4","assets/models/s_open.glb":"f2cba0fe7d","assets/models/t_bare.glb":"55b4db3411","assets/models/t_birch.glb":"5bad127a13","assets/models/t_elm.glb":"3695270585","assets/models/t_pine.glb":"c091190ae0","assets/models/t_poplar.glb":"2556f20530","assets/models/t_spruce.glb":"07e7b376e6","assets/models/triumph.glb":"ed874f2930","assets/nomad_energy.png":"4e2375c2a7","assets/nomad_energy.webp":"6bf990cda3","assets/people/Casual2_Female.glb":"7327c2cfa5","assets/people/Casual2_Male.glb":"4f3fc9cd05","assets/people/Casual3_Female.glb":"e65fd023e5","assets/people/Casual3_Male.glb":"615602f62a","assets/people/Casual_Bald.glb":"0acdc628fd","assets/people/Casual_Female.glb":"2728111ef4","assets/people/Casual_Male.glb":"a2c6144bb3","assets/people/Chef_Female.glb":"9ed96313e5","assets/people/Chef_Male.glb":"fc4418259f","assets/people/Doctor_Female_Old.glb":"44d5dcd581","assets/people/m_azhe.glb":"5ee4133264","assets/people/m_man.glb":"f85914fc58","assets/people/m_seller.glb":"0ae17a6a87","assets/people/m_woman.glb":"e427a51b28","assets/people/m_youth.glb":"6aab32e61c","assets/people/worker.glb":"7b6ee3e370","assets/people.glb":"263f6c8837","assets/photo/asphalt.webp":"7e7604ef09","assets/photo/brick.webp":"88517ada8b","assets/photo/grass.webp":"4e075299c7","assets/real/Business_Female_03.glb":"56d641a992","assets/real/Business_Male_02.glb":"e79cedf062","assets/real/Business_Male_06.glb":"c5dceb1ec2","assets/real/Chef_Female_01.glb":"85e2473f36","assets/real/Female_Adult_02.glb":"e675426d5e","assets/real/Female_Adult_03.glb":"89a431ca3d","assets/real/Female_Adult_05.glb":"752d55fd7c","assets/real/Female_Adult_06.glb":"bf54fca779","assets/real/Female_Adult_12.glb":"5aaf62ac76","assets/real/Female_Child_01.glb":"51de5bff9e","assets/real/Male_Adult_02.glb":"ab2f267e64","assets/real/Male_Adult_07.glb":"4a61f8c75d","assets/real/Male_Adult_09.glb":"198bbc10b1","assets/real/Male_Adult_14.glb":"2e907875ba","assets/real/Male_Adult_20.glb":"842f6e0c5a","assets/real/Male_Child_01.glb":"c637c34710","assets/real/Police_Male_03.glb":"11561e51b1","assets/real/README.md":"5f772cc874","assets/real/Rocketbox-LICENSE.txt":"17474e386e","assets/real/hero.glb":"fba3e77236","assets/sfx/bonk.mp3":"7429985320","assets/sfx/click.mp3":"1a8a3a144e","assets/sfx/coin.mp3":"6382f7b2d7","assets/sfx/crash.mp3":"f1fe5d050f","assets/sfx/delivery.mp3":"7f7b787524","assets/sfx/energyDrink.mp3":"28208dd1c8","assets/sfx/energyJump.mp3":"6700b2d0a9","assets/sfx/flutter.mp3":"ad162c9d4d","assets/sfx/horn.mp3":"78895cc60d","assets/sfx/hornBus.mp3":"acdbbc381f","assets/sfx/jump.mp3":"af2318d3b0","assets/sfx/land.mp3":"254c7fe089","assets/sfx/lane.mp3":"651509b4f2","assets/sfx/record.mp3":"7364831c33","assets/sfx/scooterLoop.mp3":"72c58725b3","assets/sfx/scooterOff.mp3":"6d89221ef9","assets/sfx/scooterOn.mp3":"203fc4bafd","assets/sfx/shutter.mp3":"efd0fc1e93","assets/sfx/siren.mp3":"352eaf4ca7","assets/sfx/slide.mp3":"e1ce74369e","assets/sfx/sms.mp3":"8891e1a995","assets/sfx/step1.mp3":"b3a1c107e5","assets/sfx/step2.mp3":"9c4eb7225a","assets/sfx/step3.mp3":"f41bd8ef52","assets/sfx/tick.mp3":"789156c171","assets/sfx/timeUp.mp3":"45f7321cf4","assets/sfx/weddingHorn.mp3":"4737d0b109","assets/sfx/whistle.mp3":"ada5938e9f","assets/sfx/wind.mp3":"412a486515","assets/sky/baiterek.webp":"4607bc0167","assets/sky/cloud.webp":"c9494774b9","assets/sky/dawn.webp":"6b13b499f7","assets/sky/day.webp":"7c2c79f3de","assets/sky/rain.webp":"8f570a20d3","assets/sky/snow.webp":"24421808f7","assets/sky/sunset.webp":"1c025828b4","assets/story/aje.webp":"56306f8435","assets/story/apa.webp":"8b2f82c5f9","assets/story/bolat.webp":"4c2bb6bef8","assets/story/erlan.webp":"d4cac519fd","assets/story/gulnar.webp":"9dad7f55d5","assets/story/serik.webp":"21c0148212","assets/trees.glb":"a9f19daa05","assets/trees2d.webp":"f7ff7b7688","assets/urban-ground.webp":"b35b94798b","lib/jsm/curves/NURBSCurve.js":"4fc55e9646","lib/jsm/curves/NURBSUtils.js":"0abeeab213","lib/jsm/exporters/GLTFExporter.js":"76526d2be0","lib/jsm/libs/fflate.module.js":"209a4412eb","lib/jsm/libs/meshopt_decoder.module.js":"01f48524f4","lib/jsm/libs/meshopt_simplifier.module.js":"0c2e1d0309","lib/jsm/loaders/FBXLoader.js":"67575e554e","lib/jsm/loaders/GLTFLoader.js":"45139faddd","lib/jsm/utils/BufferGeometryUtils.js":"c25b7930e5","lib/jsm/utils/SkeletonUtils.js":"ee412be1aa","lib/three-LICENSE.txt":"4c40a1ef62","lib/three.module.min.js":"08fd7545d1","icons/apple-touch-icon.png":"4da449b530","icons/favicon-32.png":"e913e00fc5","icons/icon-192.png":"0fcf9a9aee","icons/icon-512.png":"1372fc9c93","icons/icon-maskable-512.png":"502dfa777f","icons/loading.jpg":"f26e73ae87"};
/*END*/
const STORE = 'astana-rush-files';
const stamped = typeof STAMPS === 'object' && CACHE.endsWith('-v' + STAMP_FOR.replace('_', '.')) ? STAMPS : null;
const keyOf = (path, stamp) => scope + path + '?stamp=' + stamp;
async function print(response) {
  const sum = new Uint8Array(await crypto.subtle.digest('SHA-256', await response.arrayBuffer()));
  return [...sum.slice(0, 5)].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function fromStore(req, path, stamp) {
  const store = await caches.open(STORE), key = keyOf(path, stamp);
  const own = await caches.open(CACHE);
  const kept = await store.match(key) || await own.match(req);
  if (kept) return {response:kept};
  const response = await fetch(req);
  if (response.status !== 200) return {response};
  // отпечаток не сошёлся (во время выпуска сеть отдаёт ещё старый файл) — храним только в пределах версии
  const copy = response.clone(), check = response.clone();
  const write = print(check).catch(()=>'').then(p => p === stamp ? store.put(key, copy) : own.put(req, copy)).catch(()=>{});
  return {response, write};
}
async function sweep() {
  if (!stamped || !(await caches.has(STORE))) return;
  const store = await caches.open(STORE), live = new Set(Object.entries(stamped).map(([p, s]) => keyOf(p, s)));
  await Promise.all((await store.keys()).filter(r => !live.has(r.url)).map(r => store.delete(r)));
}
self.addEventListener('install', e => e.waitUntil(self.skipWaiting()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  await self.clients.claim();
  const older = (await caches.keys()).filter(k => /^astana-rush-v\d+(?:\.\d+)?$/.test(k) && k !== CACHE);
  older.sort((a,b) => b.localeCompare(a, 'en', {numeric:true}));
  await Promise.all(older.slice(1).map(k => caches.delete(k)));
  await sweep().catch(()=>{});
})()));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(scope) || req.headers.has('range')) return;
  const path = req.url.slice(scope.length).split('?')[0], stamp = stamped?.[path];
  const heavy = /^(assets|lib|icons)\//.test(req.url.slice(scope.length));
  const options = {ignoreSearch: req.mode === 'navigate'};
  const cache = caches.open(CACHE).catch(()=>null);
  const result=(async()=>{
    if(heavy && stamp) try { return await fromStore(req, path, stamp); } catch { /* сеть или хранилище подвели — ниже обычный путь */ }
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
