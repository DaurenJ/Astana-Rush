// Тазы — казахская борзая. Сидит у края тротуара; пробежал рядом — бежит с курьером ~25 секунд.
// Модель собрана из простых форм, анимация процедурная. Столкновений и влияния на трассу нет.
// Угощение бауырсаком и сбор тенге подключает владелец механики: dog.feed(), dog.running, dog.position.
import * as THREE from 'three';
import { bake } from './bake.js';
import { CFG, avenue, bayOffset } from './config.js';
import { lang } from './i18n.js';
import { frame, param, rnd, toast } from './extrasState.js';

const SAND = 0xd9ab6c, CREAM = 0xf3dfbd, DARK = 0x6d4626;
function makeTazy() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const m = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 });
  const sand = m(SAND), cream = m(CREAM), dark = m(DARK), black = m(0x17120f), collar = m(0x13a0c4);
  const ell = (g, mat, x, y, z, sx, sy, sz, rx = 0) => { const o = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 9), mat); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.x = rx; o.castShadow = true; g.add(o); return o; };
  const part = (x, y, z) => { const g = new THREE.Group(); g.userData.keep = true; g.position.set(x, y, z); body.add(g); return g; };
  // глубокая грудь, подтянутый живот, круп (голова смотрит в −Z)
  ell(body, sand, 0, 0.68, -0.2, 0.135, 0.19, 0.27); ell(body, sand, 0, 0.73, 0.1, 0.1, 0.115, 0.3, 0.08); ell(body, sand, 0, 0.7, 0.32, 0.125, 0.155, 0.19);
  ell(body, cream, 0, 0.58, -0.25, 0.1, 0.12, 0.18);
  const neck = part(0, 0.8, -0.37);
  ell(neck, sand, 0, 0.11, -0.07, 0.07, 0.19, 0.085, -0.5); ell(neck, collar, 0, 0.07, -0.05, 0.083, 0.035, 0.095, -0.5);
  ell(neck, sand, 0, 0.27, -0.17, 0.075, 0.075, 0.11); ell(neck, cream, 0, 0.245, -0.31, 0.04, 0.038, 0.13, 0.12); ell(neck, black, 0, 0.245, -0.435, 0.025, 0.022, 0.022);
  for (const s of [-1, 1]) { ell(neck, black, s * 0.052, 0.295, -0.245, 0.014, 0.016, 0.014); ell(neck, dark, s * 0.09, 0.235, -0.12, 0.026, 0.11, 0.055, 0.2); }
  const tail = part(0, 0.76, 0.48);
  for (let i = 0; i < 5; i++) ell(tail, i > 2 ? cream : sand, 0, 0.012 * i * i, 0.05 + i * 0.1, 0.03 - i * 0.003, 0.03 - i * 0.003, 0.08, -0.1 - i * 0.18);
  const legs = [[-0.085, 0.62, -0.27], [0.085, 0.62, -0.27], [-0.09, 0.66, 0.36], [0.09, 0.66, 0.36]].map(([x, y, z], i) => {
    const g = part(x, y, z), k = i > 1 ? 1.35 : 1;
    ell(g, sand, 0, -0.14, 0, 0.05 * k, 0.18, 0.066 * k);
    const low = new THREE.Group(); low.userData.keep = true; low.position.y = -0.29; g.add(low);
    ell(low, cream, 0, -0.15, 0, 0.028, 0.18, 0.032); ell(low, cream, 0, -y + 0.32, -0.03, 0.035, 0.028, 0.06);
    bake(low, { collapse: true }); bake(g, { collapse: true });
    g.userData.low = low; return g;
  });
  bake(neck, { collapse: true }); bake(tail, { collapse: true }); bake(body, { collapse: true });
  root.userData = { body, neck, tail, legs };
  root.scale.setScalar(0.92);
  return root;
}

export function createTazy(scene) {
  const obj = makeTazy(), U = obj.userData; obj.visible = false; scene.add(obj);
  let mode = 'off', s = 0, next = 0, t = 0, side = 1, phase = 0, y = 0;
  const RUN = 25;
  function reset() { mode = 'off'; obj.visible = false; next = param('dog') ? 40 : rnd(420, 800); }
  function join() { mode = 'run'; t = 0; y = frame.st?.y ?? 0; toast(lang === 'en' ? 'A tazy is running with you!' : 'Тазы жүгірді! Тазы бежит с тобой'); }
  function pose(run, dt) {
    if (!run) {                                   // сидит, оглядывается, виляет хвостом
      phase += dt;
      U.body.rotation.x = 0.5; U.body.position.set(0, -0.13, 0.05);
      U.legs.forEach((l, i) => { l.rotation.x = i < 2 ? -0.5 : -1.5; l.userData.low.rotation.x = i < 2 ? 0 : 1.75; });
      U.neck.rotation.set(-0.45, Math.sin(phase * 0.9) * 0.5, 0); U.tail.rotation.set(0.3, Math.sin(phase * 9) * 0.55, 0);
      return;
    }
    phase += dt * (9 + Math.min(9, frame.speed * 0.45));   // галоп: корпус складывается и вытягивается
    const st = frame.st, air = st && st.y - st.ground > 0.25;
    const a = Math.sin(phase);
    U.body.rotation.x = air ? 0.12 : Math.cos(phase) * 0.1; U.body.position.set(0, air ? 0 : Math.max(0, a) * 0.09, 0);
    U.legs.forEach((l, i) => {
      const f = i < 2, p = phase + (i % 2) * 0.45 + (f ? 0 : Math.PI);
      l.rotation.x = air ? (f ? 0.95 : -0.95) : Math.sin(p) * 0.95;
      l.userData.low.rotation.x = air ? (f ? 0.15 : 0.35) : (f ? -1 : 1) * Math.max(0, Math.cos(p)) * 0.9;
    });
    U.neck.rotation.set(-0.35 + a * 0.08, 0, 0); U.tail.rotation.set(-0.75 + a * 0.15, Math.sin(phase * 0.5) * 0.25, 0);
  }
  function update(d, running, free) {
    const dt = frame.dt, st = frame.st;
    if (mode === 'off') {
      if (!running || d < next) return;
      if (!free(d + 150) || !st || st.railX != null) { next = d + 60; return; }
      s = d + 150; mode = 'sit'; obj.visible = true;
    }
    if (mode === 'sit') {
      const ahead = s - d, x = CFG.roadHalf + CFG.sidewalk - 1.25 + bayOffset(1, s);
      obj.position.set(x, CFG.curbHeight, -ahead); obj.rotation.y = Math.PI + 0.55;     // смотрит на бегущего
      pose(false, dt);
      if (running && ahead < 4 && ahead > -1 && st && Math.abs(st.x - x) < 9 && st.railX == null && st.ground < 2) { side = st.x > x ? -1 : 1; join(); }
      else if (ahead < -15) { mode = 'off'; obj.visible = false; next = d + rnd(500, 900); }
      return;
    }
    // бежит рядом в той же полосе, чуть впереди; на эстакаду LRT не поднимается
    t += dt;
    if (!st || !running || st.railX != null) { mode = 'off'; obj.visible = false; next = d + rnd(900, 1500); return; }
    const leave = t > RUN ? (t - RUN) * 9 : 0;                 // в конце обгоняет и убегает вперёд
    const k = 1 - Math.exp(-dt * 9);
    if (avenue.leftWalk && st.lane === avenue.leftWalk) side = 1;
    obj.position.x += (st.x + side * 0.72 + (leave ? Math.min(3, leave * 0.4) : 0) - obj.position.x) * k;
    y += (Math.max(st.ground, st.y * 0.92) - y) * (1 - Math.exp(-dt * 16)); obj.position.y = y;
    obj.position.z += (-0.55 - leave - obj.position.z) * (1 - Math.exp(-dt * 6));
    obj.rotation.y *= Math.exp(-dt * 8); if (obj.rotation.y > Math.PI) obj.rotation.y -= Math.PI * 2;
    pose(true, dt);
    if (leave > 40) { mode = 'off'; obj.visible = false; next = d + rnd(900, 1500); }
  }
  reset();
  return { reset, update, position: obj.position, get running() { return mode === 'run' && t < RUN; }, feed() { if (mode === 'run') t = 0; else { obj.visible = true; obj.position.set((frame.st?.x ?? 0) + 2, CFG.curbHeight, 4); join(); } } };
}
