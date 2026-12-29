// Курьер-соперник: догоняет сзади, равняется плечом к плечу и выталкивает из полосы.
// Замах виден заранее (знак «!» над головой). Уйти: сменить полосу или прыгнуть.
// Можно толкнуть первым — свайп прямо в него. Толкает только туда, где впереди свободно.
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { avenue, laneX } from './config.js';
import { dressCourier, makeBag, RIVAL_BAG } from './courier.js';
import { prepareOutfits, applyOutfit } from './outfits.js';
import { skipHiddenTransforms } from './perf.js';

const LOOK = { id:'rival', sweater:0xd3262b, collar:0xa81a20, pants:0x34333f, shoes:0xf4ece0, hat:'helmet', hatColor:0xd3262b };
const BEHIND = 10, WINDUP = .62, WAIT = 9, SIDE = 1.3, AHEAD = .9, HIT_Y = .9;
export const SAFE_TIME = 1;                       // столько секунд бега новая полоса должна быть свободна

const firstLane = () => avenue.wide ? -2 : -1;      // во дворе и в парке −1 — левый тротуар

// Свободна ли полоса на ближайшие секунды (с учётом того, что машины сами едут)
export function laneFree(obstacles, lane, d, speed, time) {
  for (const o of obstacles) {
    const closing = speed + (o.k ? o.k * speed : o.v || 0);
    if (o.s + o.p.len < d - 1.2 || o.s - d - Math.max(closing, speed) * time > 1.5) continue;
    if (o.rover || o.taxiWeave && !o.taxiWeave.done || o.jay || o.merge) return false;
    if (Math.abs(o.x - laneX(lane, o.s)) < o.p.w / 2 + .6) return false;
  }
  return true;
}

function makeSign() {
  const c = document.createElement('canvas'); c.width = c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = '#ff3128'; g.beginPath(); g.arc(48, 48, 44, 0, 7); g.fill();
  g.lineWidth = 6; g.strokeStyle = '#fff'; g.stroke();
  g.fillStyle = '#fff'; g.fillRect(41, 19, 14, 38); g.beginPath(); g.arc(48, 71, 8, 0, 7); g.fill();
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, toneMapped: false }));
  s.scale.setScalar(.62); s.renderOrder = 9;
  return s;
}

export function createBully(scene) {
  const root = new THREE.Group();
  root.visible = false;
  skipHiddenTransforms(root);
  scene.add(root);
  const sign = makeSign();
  sign.position.y = 2.35;
  root.add(sign);
  let holder = null, mixer = null, actions = {}, current = null;
  const b = { phase: 'off', gap: 0, lane: 0, side: 1, x: 0, y: 0, vy: 0, t: 0, wait: 0, slip: 0 };

  function setModel(gltf) {
    const model = cloneSkinned(gltf.scene);
    model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false;
      for (const m of [].concat(o.material)) if (m.transparent) { m.alphaTest = .4; m.depthWrite = true; } } });
    const dress = dressCourier(model);
    if (dress) {                                     // сумка другого сервиса — красная
      dress.bag.removeFromParent();
      const bag = makeBag(RIVAL_BAG);
      bag.scale.setScalar(dress.scale);
      bag.position.set(0, .02 * dress.scale, -.2 * dress.scale);
      bag.rotation.y = Math.PI;
      dress.spine.add(bag);
    }
    applyOutfit(prepareOutfits(model), LOOK);
    holder = new THREE.Group(); holder.add(model); root.add(holder);
    mixer = new THREE.AnimationMixer(model);
    for (const c of gltf.animations) {
      const a = mixer.clipAction(c);
      if (c.name === 'stumble' || c.name === 'jump') { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; }
      actions[c.name] = a;
    }
  }
  function play(name, fade = .12) {
    const a = actions[name];
    if (!a || current === name) return;
    const prev = actions[current];
    a.reset().play();
    if (prev) a.crossFadeFrom(prev, fade, false);
    current = name;
  }
  function hide() { b.phase = 'off'; root.visible = false; }
  const on = l => l >= firstLane() && l <= 1;
  // толкает от себя: его полоса — на дороге, место для игрока — дорога или тротуар справа
  const fits = (lane, side) => on(lane + side) && lane - side >= firstLane() && lane - side <= 2;

  function spawn(lane) {
    if (!holder) return false;
    const sides = [-1, 1].filter(s => fits(lane, s));
    if (!sides.length) return false;
    const side = sides[Math.random() * sides.length | 0];
    Object.assign(b, { phase: 'chase', gap: -BEHIND, side, lane: lane + side, x: laneX(lane + side), y: 0, vy: 0, t: 0, wait: 0, slip: 0 });
    mixer.stopAllAction(); current = null; play('run', 0);
    sign.visible = false; root.visible = true;
    return true;
  }

  // p: d, speed, x, y, lane, moving, alive, clear, obstacles → 'near' | 'windup' | 'shove' | 'dodged' | 'countered' | null
  function update(dt, p) {
    if (b.phase === 'off') return null;
    if (!p.alive) { hide(); return null; }
    let ev = null;
    b.t += dt;
    const beside = b.phase === 'beside' || b.phase === 'windup';
    if (!p.clear && (beside || b.phase === 'chase')) { b.phase = 'drop'; b.t = 0; }

    // игрок свернул прямо в него — оттолкнул
    if (beside && p.lane === b.lane && Math.abs(p.x - b.x) < 1.25 && Math.abs(p.y - b.y) < 1.1) {
      b.phase = 'fallen'; b.t = 0; b.slip = b.side * 4.6; play('stumble', .06); ev = 'countered';
    } else if (b.phase === 'chase') {
      if (p.lane + b.side !== b.lane) {
        if (!fits(p.lane, b.side) && b.gap < -2.4 && fits(p.lane, -b.side)) b.side *= -1;
        if (on(p.lane + b.side)) b.lane = p.lane + b.side;
      }
      b.gap = Math.min(0, b.gap + 6 * dt * Math.min(1, .35 - b.gap * .4));
      if (b.gap > -.35) { b.phase = 'beside'; b.wait = 0; ev = 'near'; }
    } else if (b.phase === 'beside') {
      b.wait += dt;
      b.gap += (AHEAD - b.gap) * Math.min(1, dt * 5);
      if (p.lane !== b.lane && on(p.lane + b.side)) b.lane = p.lane + b.side;
      const set = b.lane === p.lane + b.side && !p.moving && p.y < .4 && b.y < .3 && Math.abs(b.x - p.x - b.side * SIDE) < .35;
      if (b.wait > .35 && set && fits(p.lane, b.side) &&
          laneFree(p.obstacles, p.lane - b.side, p.d, p.speed, WINDUP + SAFE_TIME) &&
          laneFree(p.obstacles, b.lane, p.d, p.speed, WINDUP - .1)) {
        b.phase = 'windup'; b.t = 0; b.aim = p.lane; ev = 'windup';
      } else if (b.wait > WAIT) { b.phase = 'drop'; b.t = 0; }
    } else if (b.phase === 'windup' && b.t >= WINDUP) {
      const to = p.lane - b.side;
      const hit = p.lane === b.aim && !p.moving && p.y < HIT_Y;
      if (hit && laneFree(p.obstacles, to, p.d, p.speed, SAFE_TIME)) { b.phase = 'away'; b.to = to; ev = 'shove'; }
      else { b.phase = 'drop'; if (!hit) { ev = 'dodged'; play('stumble', .08); } }
      b.t = 0;
    } else if (b.phase === 'away') {                  // вытолкнул и убегает вперёд
      b.gap += Math.min(11, b.t * 14) * dt;
      if (b.gap > 62) { hide(); return ev; }
    } else if (b.phase === 'drop' || b.phase === 'fallen') {
      b.gap -= Math.min(p.speed * .75, b.t * 26) * dt;
      if (b.gap < -BEHIND) { hide(); return ev; }
    }

    // боковое движение: замах — чуть от игрока, потом рывок плечом
    let want = laneX(b.lane, p.d + b.gap), lean = 0;
    // рядом бежит вплотную, чтобы помещаться на узком экране телефона
    if ((b.phase === 'beside' || b.phase === 'windup') && b.lane === p.lane + b.side) want = p.x + b.side * SIDE;
    if (b.phase === 'windup') {
      const u = b.t / WINDUP, back = Math.sin(Math.min(1, u / .72) * Math.PI / 2), rush = THREE.MathUtils.smoothstep(u, .72, 1);
      want += b.side * (.32 * back - 1.05 * rush); lean = b.side * (.2 * back - .5 * rush);
    }
    if (b.slip) { b.x += b.slip * dt; b.slip *= Math.exp(-dt * 5); if (Math.abs(b.slip) < .1) b.slip = 0; }
    else { const m = (b.phase === 'windup' ? 14 : 7.5) * dt; b.x += THREE.MathUtils.clamp(want - b.x, -m, m); }

    // через препятствия перепрыгивает, по крышам пробегает
    const s = p.d + b.gap;
    let floor = b.x > laneX(1) + 1.3 || avenue.yard && b.x < laneX(0) - 1.3 ? .15 : 0;
    for (const o of p.obstacles) {
      if (o.p.y0 > 1 || o.s - s > p.speed * .24 + .6 || o.s + o.p.len < s - .35 || Math.abs(o.x - b.x) > o.p.w / 2 + .3) continue;
      floor = Math.max(floor, o.p.top ? Math.max(...o.p.top.map(r => r[2])) : Math.min(1.4, o.p.y1));
    }
    if (b.y < floor) { b.y = Math.min(floor, b.y + Math.max(5, (floor - b.y) * 13) * dt); b.vy = 0; }
    else if (b.y > floor) { b.vy -= 26 * dt; b.y = Math.max(floor, b.y + b.vy * dt); if (b.y === floor) b.vy = 0; }
    if (b.phase !== 'fallen' && !(b.phase === 'drop' && current === 'stumble')) play(b.y > floor + .25 || b.y < floor - .1 ? 'jump' : 'run');

    root.position.set(b.x, b.y, -b.gap);
    holder.rotation.set(0, Math.PI, 0);
    holder.rotation.z = -lean;
    sign.visible = b.phase === 'windup';
    if (sign.visible) sign.scale.setScalar(.6 + .1 * Math.sin(b.t * 24));
    if (actions.run) actions.run.timeScale = THREE.MathUtils.clamp(p.speed / 11, .95, 1.6);
    mixer.update(dt);
    return ev;
  }
  return { spawn, update, hide, setModel, st: b, get active() { return b.phase !== 'off'; } };
}
