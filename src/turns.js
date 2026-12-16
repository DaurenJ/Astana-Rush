// Повороты: на перекрёстке с боковой улицей нужно свернуть направо или налево.
// За 130 м — большая стрелка на экране, указатель над дорогой, стрелки на асфальте, шеврон на углу.
// Успел встать в нужную сторону (направо — правая полоса или тротуар, налево — левая полоса):
// камера поворачивает в боковую улицу, и бег продолжается по новой улице. Не успел — −8 с.
import * as THREE from 'three';
import { CFG, laneX } from './config.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const STREET_W = 14;          // ширина боковой улицы вдоль трассы, м
const MISS = 8, BONUS = 2;

function tex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
// стрелка поворота (вверх и вбок): dir = 1 направо, -1 налево
function drawTurnArrow(c, x, y, s, dir, col) {
  c.save();
  c.translate(x, y); c.scale(dir * s, s);
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(-10, 40); c.lineTo(-10, -4); c.quadraticCurveTo(-10, -18, 4, -18); c.lineTo(14, -18); c.lineTo(14, -32);
  c.lineTo(40, -10); c.lineTo(14, 12); c.lineTo(14, -2); c.lineTo(10, -2); c.quadraticCurveTo(8, -2, 8, 2); c.lineTo(8, 40);
  c.closePath(); c.fill();
  c.restore();
}

// повороты налево/направо выключены по решению; включить — true
const ENABLED = false;

export function createTurns({ scene, landmarks, deliveryNear, ui, audio, busy }) {
  const leftEdge = CFG.roadHalf + CFG.median + CFG.farRoad + CFG.farWalk;
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);

  // боковая улица (по обе стороны — показываем нужную)
  const asphalt = tex(256, 64, (c, w, h) => {
    c.fillStyle = '#3b3e43'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 400; i++) { c.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    c.fillStyle = '#e9e9e4'; for (let x = 0; x < w; x += 32) c.fillRect(x, h / 2 - 1, 18, 2);   // разметка по оси
  });
  asphalt.wrapS = THREE.RepeatWrapping; asphalt.repeat.set(6, 1);
  const street = { 1: new THREE.Group(), [-1]: new THREE.Group() };
  for (const dir of [1, -1]) {
    const x0 = dir > 0 ? CFG.roadHalf + CFG.sidewalk : leftEdge, len = 90;
    const road = new THREE.Mesh(new THREE.PlaneGeometry(len, STREET_W - 4), new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.95 }));
    road.rotation.x = -Math.PI / 2;
    road.position.set(dir * (x0 + len / 2), 0.03, 0);
    street[dir].add(road);
    for (const sz of [-1, 1]) {   // тротуары боковой улицы
      const walk = new THREE.Mesh(new THREE.BoxGeometry(len, 0.15, 2), new THREE.MeshStandardMaterial({ color: 0xcfcac0, roughness: 0.9 }));
      walk.position.set(dir * (x0 + len / 2), 0.075, sz * (STREET_W / 2 - 1));
      street[dir].add(walk);
    }
    root.add(street[dir]);
  }

  // «зебра» поперёк всей улицы перед перекрёстком и поперёк боковой улицы
  const zebraT = tex(256, 32, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#f2f2ee'; for (let x = 4; x < w; x += 24) c.fillRect(x, 0, 14, h); });
  const zebraM = new THREE.MeshStandardMaterial({ map: zebraT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, roughness: 0.8 });
  const fullW = leftEdge + CFG.roadHalf;
  const zebra = new THREE.Mesh(new THREE.PlaneGeometry(fullW, 3.5), zebraM);
  zebra.rotation.x = -Math.PI / 2;
  zebra.position.set((CFG.roadHalf - leftEdge) / 2 + 0.0, 0.025, STREET_W / 2 + 2.5);
  zebraT.wrapS = THREE.RepeatWrapping; zebraT.repeat.set(fullW / 10, 1);
  zebra.visible = false;     // «зебра» уже есть на перекрёстке
  root.add(zebra);

  // указатель над дорогой: синий щит со стрелкой и надписью
  const signMat = new THREE.MeshStandardMaterial({ roughness: 0.5, emissive: 0x222222 });
  const signTex = {};
  const signFor = (dir) => (signTex[dir] ||= tex(512, 200, (c, w, h) => {
    c.fillStyle = '#1f5fb0'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#fff'; c.lineWidth = 8; c.strokeRect(8, 8, w - 16, h - 16);
    drawTurnArrow(c, dir > 0 ? 120 : w - 120, 110, 2.2, dir, '#fff');
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '900 52px sans-serif'; c.fillText(dir > 0 ? 'ОҢҒА' : 'СОЛҒА', dir > 0 ? 340 : 172, 78);
    c.font = '700 36px sans-serif'; c.fillText(dir > 0 ? 'направо' : 'налево', dir > 0 ? 340 : 172, 136);
  }));
  const gantry = new THREE.Group();
  const poleM = new THREE.MeshStandardMaterial({ color: 0x9aa1a8, roughness: 0.4, metalness: 0.6 });
  for (const x of [-CFG.roadHalf - 0.3, CFG.roadHalf + 0.3]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.25, 6.4, 0.25), poleM); p.position.set(x, 3.2, 0); gantry.add(p); }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(CFG.roadHalf * 2 + 0.8, 0.25, 0.25), poleM); beam.position.set(0, 6.3, 0); gantry.add(beam);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.8), signMat);
  board.position.set(0, 5.1, 0.15); gantry.add(board);
  scene.add(gantry); gantry.visible = false;

  // стрелки на асфальте в нужной полосе
  const paintTex = {};
  const paintFor = (dir) => (paintTex[dir] ||= tex(128, 160, (c, w, h) => { c.clearRect(0, 0, w, h); drawTurnArrow(c, w / 2 - dir * 12, h / 2, 1.7, dir, '#f4f4ef'); }));
  const paintM = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, roughness: 0.8 });
  const paints = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 3.2), paintM); m.rotation.x = -Math.PI / 2; scene.add(m); m.visible = false; return m; });

  // шеврон на углу — видно издалека
  const chevTex = {};
  const chevFor = (dir) => (chevTex[dir] ||= tex(256, 96, (c, w, h) => {
    c.fillStyle = '#111'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffd21a';
    for (let i = 0; i < 3; i++) {
      const x = dir > 0 ? 40 + i * 70 : w - 40 - i * 70;
      c.beginPath(); c.moveTo(x, 12); c.lineTo(x + dir * 40, h / 2); c.lineTo(x, h - 12); c.lineTo(x - dir * 18, h - 12); c.lineTo(x + dir * 22, h / 2); c.lineTo(x - dir * 18, 12); c.fill();
    }
  }));
  const chevM = new THREE.MeshStandardMaterial({ emissive: 0x554400, roughness: 0.5 });
  const chev = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.6), chevM);
  root.add(chev);
  const chevPoles = [-1.6, 1.6].map((x) => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.6, 0.12), poleM); p.position.set(x, 0.8, 0); chev.add(p); p.position.z = -0.05; p.position.y = -1.6; return p; });

  const st = { next: ENABLED ? rnd(1100, 1500) : Infinity, cur: null, anim: null };
  const plan = [];          // ближайшие повороты (для очистки трассы и домов)

  // поворот — только на перекрёстке: там, где «зебра» и светофоры (каждые CFG.crossEvery от 60 м),
  // боковая улица сразу за переходом
  const CROSS0 = 60, AFTER = STREET_W / 2 + 3;
  const snap = (s) => CROSS0 + Math.ceil((s - CROSS0) / CFG.crossEvery) * CFG.crossEvery + AFTER;
  function schedule(s) {
    s = snap(s);
    while (landmarks.nearRiver(s) || deliveryNear(s, 200, 80) || landmarks.lrtAt?.(s)) s += CFG.crossEvery;
    const dir = Math.random() < 0.5 ? 1 : -1;
    const t = { s, dir, done: false };
    plan.push(t);
    return t;
  }
  // нужна ли расчистка: дома/деревья на стороне поворота, препятствия на дороге перед ним
  function near(s, before, after) { return plan.some((t) => s > t.s - before && s < t.s + after); }
  function clearAt(side, s, kind) {
    for (const t of plan) {
      if (Math.abs(s - t.s) > STREET_W / 2 + 24) continue;
      if (side === t.dir && (kind === 'building' || kind === 'tree' || kind === 'stop' || kind === 'lamp')) return true;
      if (t.dir < 0 && kind === 'mlamp' && Math.abs(s - t.s) < STREET_W / 2 + 2) return true;
    }
    return false;
  }

  // c: { d, state, lane }
  function update(dt, c) {
    if (c.state === 'run' && !st.cur && c.d > st.next - 260 && !busy()) st.cur = schedule(st.next);
    // поворот впереди
    let hint = null;
    const t = st.cur;
    if (t) {
      const ahead = t.s - c.d;
      const ok = t.dir > 0 ? c.lane >= 1 : c.lane <= -1;
      root.visible = ahead < CFG.viewDistance + 40 && ahead > -40;
      root.position.z = -ahead;
      street[1].visible = t.dir > 0; street[-1].visible = t.dir < 0;
      chev.position.set(t.dir > 0 ? CFG.roadHalf + CFG.sidewalk + 2.5 : -(leftEdge + 2.5), 2.6, -(STREET_W / 2 + 1.5));
      if (chevM.map !== chevFor(t.dir)) { chevM.map = chevFor(t.dir); chevM.needsUpdate = true; }
      gantry.visible = root.visible;
      gantry.position.z = -(ahead - 40);
      if (signMat.map !== signFor(t.dir)) { signMat.map = signFor(t.dir); signMat.needsUpdate = true; }
      if (paintM.map !== paintFor(t.dir)) { paintM.map = paintFor(t.dir); paintM.needsUpdate = true; }
      paints.forEach((m, i) => { m.visible = root.visible; m.position.set(laneX(t.dir > 0 ? 1 : -1), 0.03, -(ahead - 18 - i * 16)); });
      if (ahead < 130 && ahead > 0 && c.state === 'run') hint = { dir: t.dir, ok };
      if (ahead <= 0 && !t.done && c.state === 'run') {
        t.done = true;
        if (ok) {
          st.anim = { t: 0, dir: t.dir, swapped: false };
          audio.lane(); audio.coin(6);
          ui.addTime(BONUS);
          ui.bonus((t.dir > 0 ? 'Направо' : 'Налево') + '! +' + BONUS + ' с');
        } else {
          ui.addTime(-MISS);
          audio.bonk();
          ui.bonus('Пропустил поворот! −' + MISS + ' с', true);
        }
      }
      if (ahead < -45) {
        st.cur = null; root.visible = gantry.visible = false; paints.forEach((m) => { m.visible = false; });
        st.next = ENABLED ? c.d + rnd(1800, 2600) : Infinity;   // повороты редкие
        while (plan.length && plan[0].s < c.d - 200) plan.shift();
      }
    }
    // анимация поворота: камера уходит в боковую улицу, затемнение, новая улица «выезжает» с другой стороны
    let yaw = 0, fade = 0;
    if (st.anim) {
      const a = st.anim;
      a.t += dt;
      const T1 = 0.32, T2 = 0.42;
      if (a.t < T1) { const k = a.t / T1; yaw = -a.dir * (Math.PI / 2) * k * k; fade = k * k; }
      else {
        if (!a.swapped) { a.swapped = true; ui.newStreet(); }
        const k = Math.min(1, (a.t - T1) / T2), e = 1 - (1 - k) * (1 - k);
        yaw = a.dir * (Math.PI / 2) * (1 - e); fade = 1 - e;
        if (k >= 1) st.anim = null;
      }
    }
    return { hint, yaw, fade: Math.min(0.85, fade) };
  }
  function reset() {
    st.cur = null; st.anim = null; plan.length = 0;
    st.next = ENABLED ? rnd(1100, 1500) : Infinity;   // повороты выключены — следующий никогда
    root.visible = gantry.visible = false; paints.forEach((m) => { m.visible = false; });
  }
  return { update, reset, near, clearAt, st, get turning() { return !!st.anim; } };
}
