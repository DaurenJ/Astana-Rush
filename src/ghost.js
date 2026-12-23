// Призрак рекорда: полупрозрачный курьер повторяет самый длинный записанный забег.
// Запись и показ идут по часам забега (пауза и обучение не считаются).
// На столкновения, монеты и трассу призрак не влияет.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
const KEY = 'astanaRush.ghost.v1', STEP = .25, MAX = 7200;   // 30 минут
const RUN = 0, JUMP = 1, SLIDE = 2, STAND = 3;

function load() {
  try {
    const g = JSON.parse(localStorage.getItem(KEY));
    // запись плоская: метры ×10 (прирост), x ×10, высота прыжка ×10, поза
    if (!g || !(g.dist > 0) || !Array.isArray(g.a) || g.a.length < 8 || g.a.length % 4 || !g.a.every(Number.isFinite)) return null;
    let d = 0;
    const s = [];
    for (let i = 0; i < g.a.length; i += 4) { d += g.a[i]; s.push([d / 10, g.a[i + 1] / 10, g.a[i + 2] / 10, g.a[i + 3]]); }
    return { dist: g.dist, s };
  } catch { return null; }
}

export function createGhost(scene) {
  const root = new THREE.Group();
  root.visible = false; scene.add(root);
  const mat = new THREE.MeshBasicMaterial({ color: 0x8fe9ff, transparent: true, opacity: 0, depthWrite: false, fog: false });
  let best = load(), rec = [], recD = 0, clock = 0, mixer = null, acts = {}, pose = '', fade = 0, gap = null;

  function setModel(model, clips) {
    const m = clone(model);
    m.rotation.y = Math.PI;
    m.traverse((o) => { if (o.isMesh) { o.material = mat; o.castShadow = o.receiveShadow = false; o.frustumCulled = false; o.renderOrder = 3; } });
    root.add(m);
    mixer = new THREE.AnimationMixer(m);
    for (const c of clips) if (['run', 'jump', 'slide', 'idle'].includes(c.name)) acts[c.name] = mixer.clipAction(c);
  }
  function play(name) {
    if (!acts[name]) name = 'run';
    if (pose === name || !acts[name]) return;
    acts[pose]?.fadeOut(.12);
    const a = acts[name].reset().fadeIn(.12).play();
    if (name === 'jump' || name === 'slide') { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; a.setDuration(name === 'jump' ? .66 : .8); }
    pose = name;
  }
  function start() { rec = []; recD = 0; clock = 0; gap = null; fade = 0; root.visible = false; }

  // running — идёт забег; visible — можно показывать модель (не поворот к клиенту)
  function tick(dt, st, speed, running, visible) {
    if (!running) { root.visible = false; return; }
    clock += dt;
    if (rec.length < MAX * 4 && clock >= rec.length / 4 * STEP) {
      const d = Math.round(st.distance * 10);
      rec.push(d - recD, Math.round(st.x * 10), Math.round(Math.max(0, st.y - st.ground) * 10),
        st.slideT > 0 ? SLIDE : st.air ? JUMP : speed < 1 ? STAND : RUN);
      recD = d;
    }
    gap = null;
    let show = false, dz = 0, a, b, f = 0;
    if (best) {
      const u = clock / STEP, i = Math.floor(u);
      a = best.s[i]; b = best.s[i + 1];
      if (a && b) {
        f = u - i;
        dz = a[0] + (b[0] - a[0]) * f - st.distance;
        gap = -dz;                                  // плюс — игрок впереди
        show = !!mixer && visible && dz > -2 && dz < 95;
      }
    }
    fade += ((show ? 1 : 0) - fade) * (1 - Math.exp(-dt * 7));
    root.visible = show && fade > .03;
    if (!root.visible) return;
    // полосы у улиц разные — держим призрака на проезжей части и тротуаре справа
    const x = THREE.MathUtils.clamp(a[1] + (b[1] - a[1]) * f, -2.2, 4.6);
    root.position.set(x, Math.min(3, a[2] + (b[2] - a[2]) * f) + (x > 3.6 ? .2 : 0), -dz);
    // рядом с героем почти прозрачен, чтобы не закрывать дорогу
    const near = THREE.MathUtils.smoothstep(Math.hypot(dz, x - st.x), .6, 3.5);
    mat.opacity = fade * (.12 + .43 * near);
    play(a[3] === SLIDE ? 'slide' : a[3] === JUMP ? 'jump' : a[3] === STAND ? 'idle' : 'run');
    mixer.update(dt);
  }
  // конец забега: оставляем самую длинную запись
  function finish(dist) {
    root.visible = false; gap = null;
    if (dist < 150 || rec.length < 8 || dist <= (best?.dist ?? 0)) return;
    try { localStorage.setItem(KEY, JSON.stringify({ dist, a: rec })); } catch { /* нет места — живём до перезагрузки */ }
    let d = 0; const s = [];
    for (let i = 0; i < rec.length; i += 4) { d += rec[i]; s.push([d / 10, rec[i + 1] / 10, rec[i + 2] / 10, rec[i + 3]]); }
    best = { dist, s };
  }
  return { setModel, start, tick, finish, get gap() { return gap; }, get object() { return root; } };
}
