// Астанинские события на трассе:
//  • ветер — сначала SMS «Штормовое предупреждение», потом порывы сдвигают курьера и несут пакеты и шапки;
//  • «Сергек» — камера над дорогой: проехал под ней на самокате — вспышка и денежный штраф;
//  • той — свадебный кортеж (лимузин и машины с лентами) едет медленно, при обгоне из окон «шашу» — дождь монет;
//  • голуби — стая на площади (у Байтерека и не только) взлетает, когда пробегаешь рядом.
import { t } from './i18n.js';
import * as THREE from 'three';
import { bake } from './bake.js';
import { CFG, laneX, avenue, bayOffset } from './config.js';
import { makeToy, TOY_HALF } from './toy.js';
import { createChill } from './chill.js';
import { makeSergek, makePigeon, makeAzhe } from './props.js';

const rnd = (a, b) => a + Math.random() * (b - a);

export function createEvents({ scene, track, player, audio, landmarks, deliveryNear, ui, isWinter = () => false }) {
  // ---------- ветер ----------
  const wind = { next: rnd(650, 950), phase: 'off', t: 0, dir: 1, pushT: 0 };
  const streakM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false, fog: false });
  const streaks = [];
  for (let i = 0; i < 46; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(rnd(2.5, 5), 0.07, 0.07), streakM);
    m.visible = false; scene.add(m); streaks.push(m);
  }
  // летящий мусор: пакеты, шапки, газеты
  const debrisM = [
    new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.6, side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.6, side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ color: 0xd8282f, roughness: 0.7 }),
    new THREE.MeshStandardMaterial({ color: 0xe8e2cf, roughness: 0.9, side: THREE.DoubleSide }),
  ];
  const debris = [];
  for (let i = 0; i < 12; i++) {
    let m;
    if (i % 3 === 0) { m = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), debrisM[i % 2]); m.scale.set(1, 0.6, 0.8); }   // пакет
    else if (i % 3 === 1) {                                                                                                       // шапка
      m = new THREE.Group();
      m.add(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.16, 10), debrisM[2]));
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 12), debrisM[2]); brim.position.y = -0.08; m.add(brim);
    } else m = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.32), debrisM[3]);                                                   // газета
    if (i % 3 === 1) m.scale.setScalar(1.8); else if (i % 3 === 2) m.scale.setScalar(1.6);
    m.visible = false; scene.add(m);
    debris.push({ m, x: 0, y: 0, z: 0, vx: 0, spin: new THREE.Vector3() });
  }
  function startGust() {
    wind.phase = 'gust'; wind.t = 0; wind.pushT = 1.1;   // первый толчок — не сразу, успеть приготовиться
    wind.dir = Math.random() < 0.5 ? -1 : 1;
    audio.wind(4.5);
    // полосы ветра только впереди: у камеры они перекрывали дорогу
    for (const s of streaks) { s.visible = true; s.position.set(rnd(-16, 16), rnd(0.4, 7), rnd(-60, -14)); }
    for (const d of debris) resetDebris(d, true);
  }
  function resetDebris(d, first) {
    d.x = -wind.dir * rnd(10, 18) + (first ? rnd(-8, 8) : 0);
    d.y = rnd(0.6, 3.0); d.z = rnd(-40, -6);
    d.vx = wind.dir * rnd(9, 15);
    d.spin.set(rnd(-6, 6), rnd(-6, 6), rnd(-6, 6));
    d.m.visible = true;
  }
  function updateWind(dt, c) {
    if (wind.phase === 'off') {
      if (c.state === 'run' && c.d > wind.next && c.calm) {
        wind.phase = 'sms'; wind.t = 0;
        audio.sms();
        ui.sms(t('ДЧС г. Астаны'), t('Штормовое предупреждение! Ветер до 28 м/с'));
      }
      return 0;
    }
    wind.t += dt;
    if (wind.phase === 'sms' && wind.t > 2.6) startGust();
    if (wind.phase !== 'gust') return 0;
    const k = Math.min(1, wind.t / 0.6) * Math.min(1, (5.2 - wind.t) / 0.8);   // сила порыва
    streakM.opacity = 0.5 * Math.max(0, k);
    for (const s of streaks) {
      s.position.x += wind.dir * 34 * dt;
      s.position.z += c.speed * dt;
      if (Math.abs(s.position.x) > 18 || s.position.z > -9) s.position.set(-wind.dir * 17, rnd(0.4, 7), rnd(-60, -18));
    }
    for (const d of debris) {
      d.x += d.vx * dt; d.z += c.speed * dt;
      d.y += Math.sin(wind.t * 3 + d.spin.x) * dt * 1.2;
      d.m.position.set(d.x, d.y, d.z);
      d.m.rotation.x += d.spin.x * dt; d.m.rotation.y += d.spin.y * dt; d.m.rotation.z += d.spin.z * dt;
      if (Math.abs(d.x) > 20 || d.z > 6) resetDebris(d);
    }
    // порыв сдвигает курьера на полосу по ветру (если есть куда)
    wind.pushT -= dt;
    if (wind.pushT <= 0 && c.state === 'run' && c.canPush) {
      wind.pushT = rnd(2.2, 2.9);                         // реже: 1–2 толчка за порыв
      const lane = player.st.lane, to = lane + wind.dir;
      // не сносит под машину: в соседней полосе впереди должно быть свободно
      const busyTo = track.obstacles.some(o=>{
        if(o.lane!==to || o.s+o.p.len<c.d-2)return false;
        const closing=c.speed+(o.k!==undefined ? o.k*c.speed : o.v||0);
        return o.s<c.d+Math.max(24,1.15*closing);
      });
      if (to >= (avenue.wide ? -3 : -1) && to <= 2 && !player.st.air && !busyTo) { player.act(wind.dir > 0 ? 'right' : 'left'); audio.wind(0.8); }
    }
    if (wind.t > 5.2) {
      wind.phase = 'off'; wind.next = c.d + rnd(1800, 2700);
      for (const s of streaks) s.visible = false;
      for (const d of debris) d.m.visible = false;
    }
    return 0.25 * k;   // лёгкая тряска камеры
  }

  // ---------- «Сергек» ----------
  const cam = { s: rnd(450, 650), obj: makeSergek(), prev: 1e9, flashT: 0 };
  scene.add(cam.obj);
  const camLights = [];
  cam.obj.traverse((o) => { if (o.isMesh && o.material.name === '' && o.geometry.parameters?.depth === 0.04 && o.geometry.parameters.width === 0.2) camLights.push(o); });
  const flashM = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const lensM = camLights[0]?.material;
  function placeCam(s) {
    while (landmarks.nearRiver(s) || deliveryNear(s, 30, 30)) s += 60;
    cam.s = s; cam.prev = 1e9;
  }
  function updateSergek(dt, c) {
    if (avenue.yard) { cam.obj.visible = false; return; }
    const ahead = cam.s - c.d;
    cam.obj.visible = ahead < CFG.viewDistance + 30 && ahead > -20;
    cam.obj.position.set(CFG.roadHalf + bayOffset(1,cam.s) + 0.35, 0, -ahead);
    if (cam.flashT > 0) { cam.flashT -= dt; if (cam.flashT <= 0) for (const l of camLights) l.material = lensM; }
    // проезжаем под камерой
    if (cam.prev > 0 && ahead <= 0 && c.state === 'run') {
      if (player.st.scooter > 0 && player.st.lane <= 1 && player.st.lane>avenue.leftWalk && player.st.railX==null) {
        audio.shutter();
        ui.flash();
        const paid=ui.fine();
        ui.bonus(paid?t('📷 Сергек · −{0} ₸',paid):t('📷 Сергек · Предупреждение'),true);
        for (const l of camLights) l.material = flashM;
        cam.flashT = 0.25;
      }
    }
    cam.prev = ahead;
    if (ahead < -25) placeCam(c.d + rnd(500, 850));
  }
  // подобрал самокат — камера скоро впереди (если далеко)
  function onScooter(d) { if (cam.s - d > 120 || cam.s < d) placeCam(d + rnd(70, 95)); }

  // ---------- той: свадебный кортеж ----------
  const wed = { next: rnd(1100, 1600), cars: null, rainT: 0, honked: false, cheered: false };
  function updateWedding(dt, c) {
    if (!wed.cars) {
      if (c.state === 'run' && c.d > wed.next && !plow.cars && !gov.cars && c.allowConvoy && c.calm && !landmarks.nearRiver(c.d + 200) && !landmarks.nearRiver(c.d + 380)
        && !deliveryNear(c.d + 250, 260, 60)) {
        wed.cars = track.spawnConvoy(c.d, c.speed);
        wed.cheered = false; wed.honked = false; wed.rainT = 0;
      } else if (c.d > wed.next) wed.next = c.d + 80;
      return;
    }
    const near = wed.cars.reduce((m, o) => Math.min(m, Math.abs(o.s + o.p.len / 2 - c.d)), 1e9);
    const lead = wed.cars.reduce((m, o) => Math.max(m, o.s), -1e9);
    // сигналят, когда близко
    if (near < 48 && !wed.honked) { wed.honked = true; audio.weddingHorn(); }
    // обгоняешь рядом по свободной полосе — из окон бросают «шашу»
    const lane = player.st.lane;
    if (near < 10 && (lane === -1 || lane === 2) && c.state === 'run') {
      if (!wed.cheered) { wed.cheered = true; ui.small(t('Той! Шашу! 🎉')); }
      wed.rainT -= dt;
      if (wed.rainT <= 0) { wed.rainT = 0.12; track.addCoinAt(lane, c.d + rnd(5, 9), rnd(0.6, 1.6)); }
    }
    if (lead < c.d - 15 || lead > c.d + 400) { wed.cars = null; wed.next = c.d + rnd(1800, 2800); }
  }

  // ---------- сезонная уборка улиц ----------
  // Зимой три КДМ, без снега две подметальные машины лесенкой в двух полосах, мигалки, стрелка «объезжай» в сторону свободной полосы
  const plow = { next: rnd(500, 800), cars: null, warned: false, hornT: 0 };
  function updatePlows(dt, c) {
    if (!plow.cars) {
      if (c.state === 'run' && c.d > plow.next && !gov.cars && (!track.jam || c.d < track.jam.from - 400 || c.d > track.jam.to + 50) && c.allowConvoy && c.calm && !wed.cars && !landmarks.nearRiver(c.d + 200) && !landmarks.nearRiver(c.d + 380)
        && !deliveryNear(c.d + 250, 260, 60)) {
        const leftFree = Math.random() < 0.5;                 // свободна левая полоса или правая
        const [a, b] = leftFree ? [1, 0] : [-1, 0];
        plow.snow = isWinter();
        const items = plow.snow
          ? [['plow', a, 0], ['plow', b, 13], ['plow', a, 26]]
          : [['sweeper', a, 0], ['sweeper', b, 14]];
        plow.cars = track.spawnConvoy(c.d, c.speed, { vc: 6, open: leftFree ? 0 : 2, items });
        for (const o of plow.cars) o.obj.userData.setArrow(leftFree ? -1 : 1);
        plow.warned = false;
      } else if (c.d > plow.next) plow.next = c.d + 80;
      return;
    }
    const near = plow.cars.reduce((m, o) => Math.min(m, o.s - c.d), 1e9);
    if (!plow.warned && near < 70) { plow.warned = true; ui.warn(plow.snow ? t('Снегоуборка! Объезжай по стрелке') : t('Уборка улиц! Объезжай по стрелке')); if (plow.snow) audio.horn(true); }
    const lead = plow.cars.reduce((m, o) => Math.max(m, o.s), -1e9);
    if (lead < c.d - 15 || lead > c.d + 400) { plow.cars = null; plow.next = c.d + rnd(900, 1500); }
  }

  // ---------- әже на скамейке у подъезда: «Балам, жеп кет!» — бауырсақ тому, кто пробежит рядом по тротуару ----------
  const bubbleTex = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 160;
    const g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.strokeStyle = '#1b2a3a'; g.lineWidth = 6;
    g.beginPath(); g.roundRect(8, 8, 496, 110, 40); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(120, 114); g.lineTo(90, 152); g.lineTo(170, 114); g.closePath(); g.fill();
    g.fillStyle = '#1b2a3a'; g.font = '900 52px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Балам, жеп кет!', 256, 64);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const azhe = { obj: null, s: 0, next: rnd(700, 1000), given: false, k: 0 };
  const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTex, depthWrite: false, transparent: true }));
  bubble.scale.set(3.6, 1.13, 1); bubble.visible = false; scene.add(bubble);
  // Не освобождаем общие геометрии горожан при каждом проезде.
  let elderAtBench=null;
  function hideAzhe(){
    if(azhe.obj)scene.remove(azhe.obj);
    azhe.obj=null;
    bubble.visible=false;
  }
  function placeAzhe(s) {
    hideAzhe();
    elderAtBench ||= makeAzhe();
    azhe.obj=elderAtBench;
    azhe.obj.userData.plate.visible=true;
    azhe.obj.rotation.y = -Math.PI / 2;                 // лицом к дороге
    scene.add(azhe.obj);
    azhe.s = s; azhe.given = false; azhe.k = 0;
  }
  function updateAzhe(dt, c) {
    if (!azhe.obj) {
      if (c.state === 'run' && c.d > azhe.next) {
        let s = c.d + 160;
        if (bayOffset(1,s) || feastAt(s, 20) || deliveryNear(s, 40, 40) || landmarks.nearRiver(s)) { azhe.next = c.d + 60; return; }
        placeAzhe(s);
      }
      return;
    }
    const ahead = azhe.s - c.d;
    const x = CFG.roadHalf + CFG.sidewalk - 0.75;
    azhe.obj.position.set(x, 0.15, -ahead);
    bubble.visible = ahead < 50 && ahead > -1 && !azhe.given;
    bubble.position.set(x - 0.9, 2.9, -ahead);
    // протягивает тарелку, когда курьер близко по тротуару
    const want = player.st.lane === 2 && ahead < 18 && ahead > -2 && !azhe.given ? 1 : 0;
    azhe.k += (want - azhe.k) * Math.min(1, dt * 5);
    if(ahead<50 && ahead>-8){
      azhe.time=(azhe.time||0)+dt;
      azhe.obj.userData.offer(azhe.k,azhe.time);
    }
    if (!azhe.given && Math.abs(ahead) < 1.4 && player.st.lane === 2 && c.state === 'run') {
      azhe.given = true;
      azhe.obj.userData.plate.visible = false;
      ui.baursak();
    }
    if (ahead < -25) { hideAzhe(); azhe.next = c.d + rnd(900, 1500); }
  }
  // ---------- той у дороги ----------
  const feast = { obj: null, on: false, s: 0, next: rnd(620, 900), given: false, k: 0, rain: 0, played: false };
  // Площадка выбирается за пределами видимости: деревья, фонари и помехи там ещё не стоят.
  const FEAST_AHEAD = 235;
  function updateFeast(dt, c) {
    if (!feast.on) {
      if (c.state !== 'run' || c.d < feast.next) return;
      const s = c.d + FEAST_AHEAD;
      const cross = Math.round((s - 60) / CFG.crossEvery) * CFG.crossEvery + 60;     // переход со светофором
      const bad = Math.abs(s - cross) < 26 || bayOffset(1, s - 14) || bayOffset(1, s) || bayOffset(1, s + 14) || deliveryNear(s, 75, 45) || landmarks.nearRiver(s) ||
        landmarks.quizBetween(s - 40, s + 120) || landmarks.gateBetween(s - 40, s + 40) !== null || landmarks.clear(1, s, 'street', { from: -14, to: 14 }) || landmarks.clear(1, s, 'tree', { from: -14, to: 14 });
      if (bad) { feast.next = c.d + 35; return; }
      feast.obj ||= makeToy();
      if (!feast.obj.parent) scene.add(feast.obj);
      feast.s = s; feast.on = true; feast.given = false; feast.k = 0; feast.rain = 0; feast.played = false;
      feast.obj.userData.bag.visible = true;
      return;
    }
    const ahead = feast.s - c.d;
    feast.obj.visible = ahead < CFG.viewDistance && ahead > -TOY_HALF - 8;
    feast.obj.position.z = -ahead;
    const walk = player.st.lane === 2 && c.state === 'run';
    const want = walk && ahead < 16 && ahead > -1 && !feast.given ? 1 : 0;
    feast.k += (want - feast.k) * Math.min(1, dt * 6);
    if (feast.obj.visible) feast.obj.userData.tick(dt, ahead, feast.k);
    if (ahead < 34 && !feast.played && c.state === 'run') { feast.played = true; audio.dombra?.(); }
    // шашу: гости осыпают монетами того, кто бежит по дорожке
    if (walk && Math.abs(ahead) < 10.5) {
      ui.dance?.();
      feast.rain -= dt;
      if (feast.rain <= 0) { feast.rain = .16; track.addCoinAt(2, c.d + rnd(5, 9), rnd(.6, 1.6)); }
    }
    if (!feast.given && walk && Math.abs(ahead) < 1.5) {
      feast.given = true; feast.obj.userData.bag.visible = false; ui.sarqyt?.();
    }
    if (ahead < -TOY_HALF - 8) { feast.on = false; feast.obj.visible = false; feast.next = c.d + rnd(1500, 2200); }
  }
  // Той собирается из сотен деталей: строим его в меню, а не посреди забега.
  function prewarm() {
    if (!feast.obj) { feast.obj = makeToy(); feast.obj.visible = false; scene.add(feast.obj); return true; }
    return chill.preload();
  }
  const feastAt = (s, pad = 0) => feast.on && Math.abs(s - feast.s) < TOY_HALF + 2 + pad;
  // не ставим дерево/остановку прямо на скамейку
  const chill = createChill({ scene, landmarks, deliveryNear, feastAt });
  function clearAt(side, s, kind) { return chill.clearAt(side, s, kind) || side > 0 && kind !== 'building' && feastAt(s, kind === 'stop' ? 14 : 2) || side > 0 && azhe.obj && (kind === 'tree' || kind === 'stop') && Math.abs(s - azhe.s) < 5; }

  // ---------- правительственный кортеж ----------
  const gov = { next: rnd(1600, 2400), cars: null };
  function updateGov(dt, c) {
    if (!gov.cars) {
      const jam = track.jam, jamNear = jam && c.d > jam.from - 300 && c.d < jam.to + 50;
      if (c.state === 'run' && c.d > gov.next && c.allowConvoy && c.calm && !wed.cars && !plow.cars && !jamNear) {
        if (landmarks.nearRiver(c.d + 120) || deliveryNear(c.d + 120, 150, 60)) { gov.next = c.d + 80; return; }
        // занимает две полосы; свободна левая или правая
        const leftFree = Math.random() < 0.5;
        const lanes = leftFree ? [0, 1] : [-1, 0];
        gov.cars = track.spawnMotorcade(c.d, c.speed, lanes, leftFree ? 0 : 2);
        gov.free = leftFree ? -1 : 1;
        audio.siren(5);
        ui.warn(t(leftFree ? 'Кортеж! Уйди влево ←' : 'Кортеж! Уйди вправо →'));
      } else if (c.d > gov.next) gov.next = c.d + 80;
      return;
    }
    const last = gov.cars.reduce((m, o) => Math.min(m, o.s), 1e9);
    if (gov.cars.every((o) => o.s < c.d - 10) || last > c.d + 600) { gov.cars = null; gov.next = c.d + rnd(2500, 3800); }
  }

  // ---------- голуби ----------
  const flock = { birds: [], s: 0, x: 0, phase: 'off', t: 0, next: rnd(500, 800), usedBaiterek: new Set() };
  for (let i = 0; i < 12; i++) { const p = bake(makePigeon()); p.scale.setScalar(1.7); p.visible = false; scene.add(p); flock.birds.push({ m: p, ox: 0, oz: 0, y: 0, v: new THREE.Vector3(), ph: Math.random() * 6 }); }
  function placeFlock(s, x) {
    flock.s = s; flock.x = x; flock.phase = 'idle'; flock.t = 0;
    for (const b of flock.birds) {
      b.ox = rnd(-1.4, 1.4); b.oz = rnd(-2.5, 2.5); b.y = 0.15 * (x > CFG.roadHalf ? 1 : 0);
      b.m.rotation.set(0, rnd(-3, 3), 0); b.m.visible = true;
      for (const w of b.m.userData.wings) w.rotation.z = Math.sign(w.position.x) * 1.2;
    }
  }
  function updatePigeons(dt, c) {
    if (flock.phase === 'off') {
      // у Байтерека — обязательно, по пути — изредка
      const bt = landmarks.plan.find((e) => e.make?.name === 'baiterek' && e.s - c.d > 60 && e.s - c.d < 150 && !flock.usedBaiterek.has(e.s));
      if (bt) { flock.usedBaiterek.add(bt.s); placeFlock(bt.s - 20, laneX(Math.random() < 0.5 ? 2 : 1)); }
      else if (c.d > flock.next && c.calm) placeFlock(c.d + (c.d < 10 ? 62 : 120), laneX([2, 2, 1, 0][(Math.random() * 4) | 0]));
      return;
    }
    flock.t += dt;
    const ahead = flock.s - c.d;
    if (flock.phase === 'idle' && ahead < 11 && Math.abs(player.st.x - flock.x) < 5) {
      flock.phase = 'fly'; flock.t = 0;
      audio.flutter();
      for (const b of flock.birds) b.v.set(rnd(-3, 3) + Math.sign(b.ox) * 1.5, rnd(3.5, 6), rnd(-7, -2));
    }
    for (const b of flock.birds) {
      if (flock.phase === 'idle') {
        b.m.rotation.x = Math.max(0, Math.sin(flock.t * 5 + b.ph)) * 0.6;   // клюют
      } else {
        b.ox += b.v.x * dt; b.y += b.v.y * dt; b.oz -= b.v.z * dt;
        b.v.y -= 0.6 * dt;
        b.m.rotation.x = -0.4;
        b.m.rotation.y = Math.atan2(b.v.x, -b.v.z);
        const flap = Math.sin(flock.t * 32 + b.ph) * 0.9;
        for (const w of b.m.userData.wings) w.rotation.z = Math.sign(w.position.x) * flap;
      }
      b.m.position.set(flock.x + b.ox, b.y, -(ahead + b.oz));
    }
    if ((flock.phase === 'fly' && flock.t > 3.5) || ahead < -20) {
      flock.phase = 'off'; flock.next = c.d + rnd(700, 1100);
      for (const b of flock.birds) b.m.visible = false;
    }
  }

  // c: { d, speed, state, calm (нет доставки/моста рядом), canPush }
  function update(dt, c) {
    const shake = updateWind(dt, c);
    updateSergek(dt, c);
    updateWedding(dt, c);
    updatePigeons(dt, c);
    updatePlows(dt, c);
    updateGov(dt, c);
    updateAzhe(dt, c);
    chill.update(dt, c);
    updateFeast(dt, c);
    return shake;
  }
  function reset() {
    wind.phase = 'off'; wind.next = rnd(650, 950);
    for (const s of streaks) s.visible = false;
    for (const d of debris) d.m.visible = false;
    placeCam(rnd(450, 650));
    wed.cars = null; wed.next = rnd(1100, 1600);
    flock.phase = 'off'; flock.next = 1; flock.usedBaiterek.clear();
    plow.cars = null; plow.next = rnd(500, 800);
    gov.cars = null; gov.next = rnd(1600, 2400);
    hideAzhe(); azhe.next = rnd(700, 1000); chill.reset();
    feast.on = false; feast.next = rnd(620, 900); if (feast.obj) feast.obj.visible = false;
    for (const b of flock.birds) b.m.visible = false;
  }
  function clearConvoys() { wed.cars = plow.cars = gov.cars = null; }
  return { prewarm, clearConvoys, update, reset, onScooter, clearAt, busy: () => !!(wed.cars || plow.cars || gov.cars), debug: { wind, cam, wed, flock, plow, gov, azhe, feast, chill }, feastAt, get talking() { return chill.talking; } };
}

