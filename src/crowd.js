// Толпа на тротуарах: много прохожих почти бесплатно. Походка каждого облика заранее «снята» в несколько
// неподвижных поз, все прохожие одного облика рисуются одним вызовом. Только вид: на бег и столкновения не влияет.
import * as THREE from 'three';
import { makePed, peopleWinter } from './people.js';
import { lowDetail } from './lod.js';

const LOOKS = ['man', 'woman', 'youth', 'girl', 'elder', 'woman', 'man', 'youth', 'schoolgirl', 'man'];
const FRAMES = 8, MAX = 56, STEP = 1.4;                  // STEP — метров за цикл походки
const AMOUNT = [56, 44, 26, 12];                         // сколько людей при каждом качестве графики
const REACH = 118, SHADE = 13;                           // SHADE — дальше тень всё равно не попадает в карту теней

export function createCrowd(scene) {
  const distant = [], looks = [], people = [], m4 = new THREE.Matrix4(), v = new THREE.Vector3();
  const rnd = (a, b) => a + Math.random() * (b - a);
  let job = 0, tick = 0, on = false, far = 0;

  // одна поза одного облика — небольшая работа, делаем по одной за кадр в меню
  function bakeNext() {
    if (job >= LOOKS.length * FRAMES) return false;
    const i = Math.floor(job / FRAMES), f = job % FRAMES; job++;
    let L = looks[i];
    if (!L) {
      const ped = makePed({ kind: LOOKS[i], anim: 'walk', t: 0 });
      L = looks[i] = { ped, parts: [], phase: Math.random(), ready: false };
      if (!ped) return true;
      ped.traverse((o) => {
        // шапки, шарфы и куртки снимаем всегда, а показываем по сезону: погода меняется от забега к забегу
        if (!o.isMesh || !o.visible && !o.userData.cold || !o.geometry.attributes.position) return;
        const mesh = new THREE.InstancedMesh(o.geometry, o.material, MAX);
        mesh.count = 0; mesh.visible = false; mesh.frustumCulled = false; mesh.name = 'Crowd';
        // В карту теней идут только ближние: они стоят в начале пачки.
        mesh.onBeforeShadow = () => { mesh.count = mesh.userData.near; };
        mesh.onAfterShadow = () => { mesh.count = mesh.userData.all; };
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        L.parts.push({ src: o, mesh, frames: [], cold: !!o.userData.cold });
      });
    }
    if (!L.ped) return true;
    L.ped.userData.ped.setTime(f / FRAMES * L.ped.userData.ped.dur);
    L.ped.updateMatrixWorld(true);
    for (const p of L.parts) {
      const o = p.src, from = o.geometry, geo = new THREE.BufferGeometry(), n = from.attributes.position.count, at = new Float32Array(n * 3);
      if (o.isSkinnedMesh) o.skeleton.update();
      for (let k = 0; k < n; k++) { o.getVertexPosition(k, v).applyMatrix4(o.matrixWorld); at[k * 3] = v.x; at[k * 3 + 1] = v.y; at[k * 3 + 2] = v.z; }
      geo.setAttribute('position', new THREE.BufferAttribute(at, 3));
      for (const name of ['uv', 'color']) if (from.attributes[name]) geo.setAttribute(name, from.attributes[name]);
      geo.setIndex(lowDetail(from, .45, .03).index || from.index);
      geo.computeVertexNormals();
      p.frames.push(geo);
    }
    if (f === FRAMES - 1) {
      for (const p of L.parts) { p.mesh.geometry = p.frames[0]; scene.add(p.mesh); delete p.src; }
      L.ped.userData.ped.mixer.stopAllAction?.(); L.ped = null; L.ready = true;
    }
    return true;
  }

  function place(p, s, blocked) {
    p.s = s; p.look = (Math.random() * LOOKS.length) | 0; p.side = Math.random() < .5 ? -1 : 1;
    p.dir = Math.random() < .5 ? -1 : 1; p.v = rnd(.95, 1.6); p.out = rnd(-.15, 1.25); p.size = rnd(.95, 1.05);
    // путь прохожего за время встречи должен быть свободен: остановки, прилавки, здания-загадки
    p.ok = ![0, 7, 14].some((u) => blocked(p.side, s + p.dir * u));
    if (!p.ok) { p.side = -p.side; p.ok = ![0, 7, 14].some((u) => blocked(p.side, s + p.dir * u)); }
  }
  function reset(d, blocked) {
    people.length = 0; far = d + 4; on = true;
    for (let i = 0; i < MAX; i++) {
      const p = { s: 0, ok: false }; people.push(p);
      far += REACH / MAX * rnd(.4, 1.6); place(p, far, blocked);
    }
  }

  // xOf(side) — где на этой улице гуляют; d — дистанция курьера
  function update(dt, d, quality, xOf, blocked, moving) {
    if (!moving || ++tick % 4 === 0) bakeNext();          // во время бега снимаем позы реже
    for (const L of looks) if (L) for (const p of L.parts) p.n = 0;
    if (!on) reset(d, blocked);
    const amount = AMOUNT[Math.min(3, quality)] ?? 12, gap = REACH / amount;
    for (let i = 0; i < MAX; i++) {
      const p = people[i];
      if (i >= amount) { p.s = -1e9; continue; }
      if (p.s < d - 7) {
        far = Math.max(far, d + REACH * .92) + gap * rnd(.3, 1.4);
        place(p, far, blocked);
      }
      if (moving) p.s += p.dir * p.v * dt;
      const ahead = p.s - d, L = looks[p.look];
      if (!p.ok || !L?.ready || ahead > REACH) continue;
      if (ahead > SHADE) { distant.push(p); continue; }
      put(p, L, ahead);
    }
    for (const L of looks) if (L) for (const p of L.parts) p.near = p.n;
    for (const p of distant) put(p, looks[p.look], p.s - d);
    distant.length = 0;
    function put(p, L, ahead) {
      // лицом туда, куда идёт: модель смотрит на +z, вперёд по улице — это −z
      m4.makeRotationY(p.dir > 0 ? Math.PI : 0);
      m4.scale(v.setScalar(p.size)); m4.setPosition(xOf(p.side) + p.side * p.out, xOf.y, -ahead);
      for (const part of L.parts) part.mesh.setMatrixAt(part.n++, m4);
    }
    for (const L of looks) {
      if (!L?.ready) continue;
      if (moving) L.phase = (L.phase + dt * 1.25 / STEP) % 1;
      for (const p of L.parts) {
        p.mesh.count = p.mesh.userData.all = p.n; p.mesh.userData.near = p.near;
        p.mesh.visible = p.n > 0 && (!p.cold || peopleWinter()); p.mesh.castShadow = quality < 2 && p.near > 0;
        if (!p.n) continue;
        p.mesh.geometry = p.frames[Math.floor(L.phase * FRAMES) % FRAMES];
        p.mesh.instanceMatrix.needsUpdate = true;
      }
    }
  }
  return { update, reset, get looks() { return looks; }, get people() { return people; } };
}
