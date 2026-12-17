// Инспектор: видит, что курьер бежит по проезжей части, свистит, машет «стоп»
// и выходит на дорогу в его полосу. Поймал — забирает время (−8 с), курьер спотыкается.
// Уйти можно: сменить полосу, перепрыгнуть его или бежать по тротуару (там можно).
// Модель — та же, что у курьера (Mixamo), переодетая: жилет, тёмные брюки,
// фуражка и полосатый жезл; анимации — общие (wave, run, give, idle).
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { CFG, laneX } from './config.js';

const UNIFORM = { Sweater: 0xc6ec2f, Collar: 0x1e2b45, Pants: 0x1e2b45, Shoes: 0x141414 };

function dressInspector(model, meshy = false) {
  let head = null, hand = null;
  model.traverse((o) => {
    if (o.isBone && !head && /Head$/.test(o.name)) head = o;
    if (o.isBone && !hand && /RightHand$/.test(o.name)) hand = o;
    if (!o.isMesh) return;
    o.castShadow = true;
    o.frustumCulled = false;
    const key = Object.keys(UNIFORM).find((k) => o.name.includes(k));
    o.material = [].concat(o.material).map((m) => {
      const c = m.clone();
      if (c.transparent) { c.alphaTest = 0.4; c.depthWrite = true; }
      if (key) { c.map = null; c.color = new THREE.Color(UNIFORM[key]); c.roughness = 0.7; }
      return c;
    });
    if (o.material.length === 1) o.material = o.material[0];
    if (/Hair/.test(o.name)) o.visible = false;      // под фуражкой
  });
  model.updateMatrixWorld(true);
  const ws = new THREE.Vector3();
  if (head && !meshy) {
    head.getWorldScale(ws);
    const u = 1 / ws.x;                              // метры → единицы кости
    const cap = new THREE.Group();
    const navy = new THREE.MeshStandardMaterial({ color: 0x1e2b45, roughness: 0.6 });
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.11, 0.09, 18), navy);
    crown.position.y = 0.045;
    cap.add(crown);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.025, 18), navy);
    top.position.set(0, 0.1, 0.02);
    cap.add(top);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.137, 0.137, 0.03, 18), new THREE.MeshStandardMaterial({ color: 0xc8372d, roughness: 0.6 }));
    band.position.y = 0.025;
    cap.add(band);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.015, 0.09), new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.3 }));
    visor.position.set(0, 0.01, 0.12);
    visor.rotation.x = 0.25;
    cap.add(visor);
    const badge = new THREE.Mesh(new THREE.CircleGeometry(0.025, 10), new THREE.MeshStandardMaterial({ color: 0xf0b43a, metalness: 0.8, roughness: 0.3 }));
    badge.position.set(0, 0.06, 0.128);
    cap.add(badge);
    cap.scale.setScalar(u);
    cap.position.set(0, 0.13 * u, 0.02 * u);
    head.add(cap);
  }
  if (hand) {
    hand.getWorldScale(ws);
    const u = 1 / ws.x;
    // жезл: белые и чёрные полосы
    const c = document.createElement('canvas');
    c.width = 8; c.height = 64;
    const g = c.getContext('2d');
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#111' : '#fff'; g.fillRect(0, i * 8, 8, 8); }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const baton = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.5, 8), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 }));
    baton.position.y = 0.25;
    const holder = new THREE.Group();
    holder.add(baton);
    holder.scale.setScalar(u);
    holder.position.set(0, 0.08 * u, 0);
    hand.add(holder);
  }
}

export function createInspector(scene) {
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);
  let mixer = null, actions = {}, current = null;
  const st = { phase: 'off', s: 0, x: 0, caught: false };

  function setModel(gltf, meshy = false) {
    if (st.holder) st.holder.removeFromParent();
    const model = cloneSkinned(gltf.scene);
    if (meshy) model.rotation.y = 0;
    dressInspector(model, meshy);
    const holder = new THREE.Group();
    holder.add(model);
    root.add(holder);
    st.holder = holder;
    mixer = new THREE.AnimationMixer(model);
    for (const c of gltf.animations) {
      const a = mixer.clipAction(c);
      if (c.name === 'give') { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; }
      actions[c.name] = a;
    }
  }
  function play(name, fade = 0.2) {
    const a = actions[name];
    if (!a || current === name) return;
    const prev = actions[current];
    a.reset().play();
    if (prev) a.crossFadeFrom(prev, fade, false);
    current = name;
  }

  // появиться впереди на тротуаре у бордюра
  function spawn(s) {
    if (!mixer) return false;
    Object.assign(st, { phase: 'warn', s, x: CFG.roadHalf + 0.9, caught: false });
    root.visible = true;
    play('wave', 0);
    return true;
  }
  function hide() { st.phase = 'off'; root.visible = false; }

  // p: { d, x, y, lane, alive } — состояние курьера. Возвращает 'whistle' | 'caught' | null.
  function update(dt, p) {
    if (st.phase === 'off') return null;
    let ev = null;
    const ahead = st.s - p.d;
    if (st.phase === 'warn' && ahead < 34) { st.phase = 'chase'; ev = 'whistle'; play('run'); }
    if (st.phase === 'chase' && p.alive) {
      // бежит навстречу и смещается в полосу курьера; на тротуар не выходит
      st.s -= 2.6 * dt;
      const tx = p.lane <= 1 ? laneX(p.lane) : CFG.roadHalf - 0.4;
      st.x += THREE.MathUtils.clamp(tx - st.x, -3.4 * dt, 3.4 * dt);
      if (actions.run) actions.run.timeScale = 0.75;
      // поймал: поравнялись, рядом по x, курьер не в прыжке над ним
      if (Math.abs(ahead) < 0.7 && Math.abs(st.x - p.x) < 0.75 && p.y < 1.05) {
        st.phase = 'ticket'; st.caught = true; ev = 'caught';
        play('give', 0.15);
      } else if (ahead < -1.5) { st.phase = 'missed'; play('idle'); }
    }
    if (ahead < -40) hide();
    // лицом: в «стоп» — к дороге и чуть к курьеру, в погоне — к курьеру
    const face = st.phase === 'warn' ? -1.0 : st.phase === 'missed' ? Math.PI : 0;
    if (st.holder) st.holder.rotation.y += (face - st.holder.rotation.y) * Math.min(1, dt * 6);
    root.position.set(st.x, st.x > CFG.roadHalf ? 0.15 : 0, -ahead);
    if (mixer) mixer.update(dt);
    return ev;
  }

  return { spawn, update, hide, st, setModel, get active() { return st.phase !== 'off'; }, get debug() { return { mixer, actions, current, root }; } };
}
