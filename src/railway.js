// Железнодорожный переезд: рельсы поперёк улицы, светофоры, шлагбаумы и поезд. Рядом — вокзал.
// Два случая: 'chase' — поезд стоит справа у переезда, гудит, трогается и проходит сразу за спиной (шлагбаум ещё закрывается, на ускорении
// можно успеть под поднятую стрелу); 'first' — состав идёт перед курьером и освобождает путь к его приходу.
// Шлагбаум трёх видов: уже закрыт — через него ↑ или под ним ↓; ещё опускается (closing) — только ↓;
// закрыт с решёткой до земли (fence) — только ↑.
// Поезд привязан к метрам курьера, поэтому задавить не может: препятствие здесь только стрела шлагбаума.
import * as THREE from 'three';
import { t } from './i18n.js';
import { CFG, avenue, laneX } from './config.js';
import { bake } from './bake.js';
import { speedAt } from './track.js';
import { rookie } from './rookie.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const Q = new URLSearchParams(location.search), DEMO = Q.get('rail');   // ?rail=1|2 — переезд сразу, 2 — поезд впереди
const GATE = 6, ARM_Y = 1.02, UP = 1.38, EDGE = 10.2, HALF = 90;            // стрела за 6 м до рельсов; EDGE — где стоит нос поезда, пока ждёт
const HOLD = 1.36;                                                          // высота опускающейся стрелы над полосой курьера
const LOWER_FROM = .6, LOWER_TIME = 1.7, WARN = 2.9;                     // секунды; запас считаем по самому быстрому рывку: стрела всегда внизу к приходу

function canvas(w, h, draw, rx = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4; x.wrapS = x.wrapT = THREE.RepeatWrapping; x.repeat.x = rx; return x;
}
const M = (o) => new THREE.MeshStandardMaterial({ roughness: .8, envMapIntensity: .5, ...o });
const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };

// ---------- поезд ----------
function sideTexture(kind) {
  return canvas(1024, 192, (g, w, h) => {
    const base = kind === 'loco' ? '#1597b0' : '#eef3f5';
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1597b0'; g.fillRect(0, 128, w, 40); g.fillStyle = '#f2b52b'; g.fillRect(0, 120, w, 8);
    g.fillStyle = '#2b3138'; g.fillRect(0, 168, w, 24);
    if (kind === 'loco') {
      g.fillStyle = '#f2f6f8'; g.fillRect(0, 26, w, 34); g.fillStyle = '#f7d46a'; g.font = '900 58px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('АСТАНА', w * .46, 92);
      for (let i = 0; i < 9; i++) { g.fillStyle = '#0c6577'; g.fillRect(150 + i * 78, 130, 58, 30); }
    } else {
      for (let i = 0; i < 10; i++) { const x = 92 + i * 86; const q = g.createLinearGradient(x, 34, x + 40, 100); q.addColorStop(0, '#5f7c90'); q.addColorStop(1, '#22313d'); g.fillStyle = '#c3cdd3'; g.fillRect(x - 4, 32, 68, 72); g.fillStyle = q; g.fillRect(x, 36, 60, 64); if (i % 3 === 1) { g.fillStyle = '#e9ddc2'; g.fillRect(x, 36, 17, 64); } }
      for (const x of [24, w - 70]) { g.fillStyle = '#c3cdd3'; g.fillRect(x, 28, 46, 136); g.fillStyle = '#31434f'; g.fillRect(x + 9, 40, 28, 48); }
    }
  });
}
function glowTexture(kind) {                         // ночью светятся окна
  return canvas(1024, 192, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); if (kind === 'loco') return; g.fillStyle = '#ffdf9e'; for (let i = 0; i < 10; i++) if (i % 4 !== 3) g.fillRect(92 + i * 86, 36, 60, 64); });
}
const CAR = 21, LOCO = 17.5, GAP = .7;
function makeTrain(freight) {
  const g = new THREE.Group(), glow = [], dark = M({ color: 0x2a2f35 }), roof = M({ color: 0xa9b4bb }), wheel = M({ color: 0x1d2024, metalness: .4, roughness: .5 });
  const bogies = (to, len) => { for (const x of [-len * .33, len * .33]) { to.add(box(3.4, .5, 2.1, dark, x, .62, 0)); for (const dx of [-1.05, 1.05]) for (const z of [-.82, .82]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.46, .46, .14, 14), wheel); w.rotation.x = Math.PI / 2; w.position.set(x + dx, .5, z); to.add(w); } } };
  const wall = (kind) => { const map = sideTexture(kind), m = M({ map, roughness: .4, metalness: .15, emissiveMap: glowTexture(kind), emissive: 0xffffff, emissiveIntensity: 0 }); glow.push(m); return m; };
  // локомотив: нос смотрит в −x (туда едет)
  const loco = new THREE.Group(), blue = M({ color: 0x1597b0, roughness: .4, metalness: .15 }), white = M({ color: 0xf2f6f8, roughness: .4 }), glass = M({ color: 0x16222c, roughness: .12, metalness: .3, envMapIntensity: 1 }), lw = wall('loco');
  for (const z of [-1.52, 1.52]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(LOCO - 2.6, 3.1), lw); p.position.set(1.3, 2.55, z); if (z < 0) p.rotation.y = Math.PI; loco.add(p); }
  loco.add(box(LOCO - 2.6, 3.1, 3, blue, 1.3, 2.55, 0), box(LOCO - 3, .3, 2.5, roof, 1.3, 4.22, 0), box(5, .45, 1.6, dark, 3, 4.55, 0));
  { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(-2.7, 0); s.lineTo(-2.75, 1.25); s.lineTo(-1.15, 3.1); s.lineTo(0, 3.1); s.closePath(); const e = new THREE.ExtrudeGeometry(s, { depth: 3, bevelEnabled: false }); e.translate(0, 0, -1.5); const n = new THREE.Mesh(e, blue); n.position.set(1.3 - (LOCO - 2.6) / 2, 1, 0); loco.add(n);
    const X = n.position.x; const gl = box(1.95, .06, 2.5, glass, X - 1.96, 3.21, 0); gl.rotation.z = .857; loco.add(gl); loco.add(box(.1, .5, 3.04, white, X - 2.72, 1.75, 0), box(.35, .55, 2.7, dark, X - 2.75, .75, 0));
    const lamp = new THREE.MeshBasicMaterial({ color: 0xfff6d8 }); for (const z of [-1, 1]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, .1, 14), lamp); l.rotation.z = Math.PI / 2; l.position.set(X - 2.8, 1.72, z); loco.add(l); }
    g.userData.nose = X - 2.8; }
  bogies(loco, LOCO); loco.position.x = -g.userData.nose; g.add(loco);
  let x = -g.userData.nose + LOCO / 2 + GAP;
  const colors = [0xb5402f, 0x2c6da3, 0x3f7d4f, 0xd08a2c, 0x7a828a, 0x8b3f63];
  const cw = freight ? null : wall('car'), n = 4;
  for (let i = 0; i < n; i++) {
    const c = new THREE.Group(); c.position.x = x + CAR / 2; x += CAR + GAP;
    if (freight && i % 2) {                          // цистерна
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, CAR - 2, 22), M({ color: 0xd9dee2, roughness: .35, metalness: .35 })); tank.rotation.z = Math.PI / 2; tank.position.y = 2.55; c.add(tank, box(1.2, .6, 1.2, dark, 0, 4.1, 0), box(CAR, .3, 2.6, dark, 0, 1, 0));
      for (const dx of [-6, 0, 6]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(1.47, 1.47, .18, 22), M({ color: 0xe0a82e })); r.rotation.z = Math.PI / 2; r.position.set(dx, 2.55, 0); c.add(r); }
    } else if (freight) {                            // платформа с контейнерами
      c.add(box(CAR, .35, 2.8, dark, 0, 1, 0));
      for (const [k, dx] of [[0, -5.2], [1, 5.2]]) { const col = colors[(i * 2 + k) % colors.length], m = M({ color: col, roughness: .6 }), rib = M({ color: new THREE.Color(col).multiplyScalar(.72) }); c.add(box(9.9, 2.7, 2.6, m, dx, 2.55, 0)); for (let r = -4.5; r <= 4.5; r += .9) c.add(box(.14, 2.6, 2.68, rib, dx + r, 2.55, 0)); }
    } else {
      for (const z of [-1.5, 1.5]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(CAR, 3.2), cw); p.position.set(0, 2.5, z * 1.01); if (z < 0) p.rotation.y = Math.PI; c.add(p); }
      c.add(box(CAR, 3.2, 3, white, 0, 2.5, 0), box(CAR - .3, .34, 2.4, roof, 0, 4.24, 0));
    }
    bogies(c, CAR); c.add(box(GAP + .3, .3, .5, dark, -CAR / 2 - GAP / 2, .95, 0)); g.add(c);
  }
  bake(g, { collapse: true }); g.userData.len = x; g.userData.glow = glow;
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.frustumCulled = false; } });
  return g;
}

export function createRailway({ scene, track, player, audio, landmarks, deliveryNear, isWinter, isNight, wanted, ui }) {
  const root = new THREE.Group(); root.visible = false; scene.add(root);
  let patience = 0, built = false, trains = [], bed, snowBed, arms = [], lamps = [], cur = null, next = 0, bell = 0;
  const lampOn = new THREE.MeshBasicMaterial({ color: 0xff3524 }), lampOff = new THREE.MeshStandardMaterial({ color: 0x4a0f0c, roughness: .4 });
  const haloMap = canvas(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,120,90,.95)'); q.addColorStop(.35, 'rgba(255,50,30,.4)'); q.addColorStop(1, 'rgba(255,30,20,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });
  const halo = new THREE.SpriteMaterial({ map: haloMap, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false });

  // ---------- полотно ----------
  function buildBed() {
    const g = new THREE.Group();
    const stones = canvas(256, 128, (c, w, h) => { c.fillStyle = '#7c766e'; c.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const v = 70 + Math.random() * 110 | 0; c.fillStyle = `rgb(${v + 8},${v + 3},${v - 4})`; c.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 3); } }, 22);
    const deck = canvas(512, 128, (c, w, h) => { c.fillStyle = '#4b4d50'; c.fillRect(0, 0, w, h); for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#55585b' : '#434548'; c.fillRect(i * w / 12, 0, w / 12 - 2, h); } c.fillStyle = 'rgba(255,205,60,.85)'; c.fillRect(0, 0, w, 5); c.fillRect(0, h - 5, w, 5); }, 4);
    const steel = M({ color: 0xaab2b8, metalness: .75, roughness: .28, envMapIntensity: 1 }), wood = M({ color: 0x5a4a3c });
    snowBed = M({ map: stones, roughness: 1 });
    // щебень — только за тротуарами, на улице сплошной настил
    for (const [a, b] of [[-HALF, -21], [10.5, HALF]]) { const ground = new THREE.Mesh(new THREE.PlaneGeometry(b - a, 6.6), snowBed); ground.rotation.x = -Math.PI / 2; ground.position.set((a + b) / 2, .17, 0); ground.receiveShadow = true; g.add(ground); }
    const slab = new THREE.Mesh(new THREE.BoxGeometry(32, .07, 5), M({ map: deck, roughness: .9 })); slab.position.set(-5.4, .165, 0); slab.receiveShadow = true; g.add(slab);
    // пологий въезд с дороги на настил
    for (const s of [-1, 1]) { const r = box(32, .04, 2.2, M({ color: 0x54575a, roughness: .95 }), -5.4, .1, s * 3.55); r.rotation.x = s * .075; r.receiveShadow = true; g.add(r); }
    for (const z of [-.76, .76]) g.add(box(HALF * 2, .1, .15, steel, 0, .235, z), box(32, .012, .16, M({ color: 0x17191c }), -5.4, .206, z + (z < 0 ? .17 : -.17)));
    const ties = new THREE.InstancedMesh(new THREE.BoxGeometry(.26, .1, 2.6), wood, 200), m4 = new THREE.Matrix4(); let n = 0;
    for (let x = -HALF; x < HALF && n < 200; x += .95) if (x < -21.5 || x > 11) ties.setMatrixAt(n++, m4.setPosition(x, .18, 0)); ties.count = n; ties.frustumCulled = false;
    bake(g); g.add(ties); return g;
  }
  // ---------- шлагбаумы и светофоры ----------
  function buildGate(px, dir, len, z, lanes, high = false) {
    const g = new THREE.Group(); g.position.set(px, high ? .15 : 0, z); root.add(g);
    const grey = M({ color: 0xc9ced2, roughness: .5 }), dark = M({ color: 0x24282d }), post = new THREE.Group();
    post.add(box(.42, 1.15, .42, grey, 0, .58, 0), box(.5, .1, .5, dark, 0, 1.18, 0), box(.12, 3.3, .12, grey, dir * -.42, 1.65, 0));
    // крест «ТЕМІР ЖОЛ» и два красных огня
    const sign = M({ color: 0xf7f7f4 }), red = M({ color: 0xc92a22 });
    for (const a of [.62, -.62]) { const b = box(1.35, .2, .05, sign, dir * -.42, 3.05, .1); b.rotation.z = a; post.add(b); for (const e of [-1, 1]) { const r = box(.34, .2, .06, red, dir * -.42 + Math.cos(a) * e * .5, 3.05 + Math.sin(a) * e * .5, .1); r.rotation.z = a; post.add(r); } }
    post.add(box(1, .42, .16, dark, dir * -.42, 2.28, .06)); bake(post); g.add(post);
    const pair = [-1, 1].map((e) => { const l = new THREE.Mesh(new THREE.CylinderGeometry(.15, .15, .06, 16), lampOff); l.rotation.x = Math.PI / 2; l.position.set(dir * -.42 + e * .27, 2.28, .17); g.add(l); const s = new THREE.Sprite(halo); s.scale.setScalar(1.5); s.position.set(l.position.x, 2.28, .3); s.visible = false; g.add(s); return { l, s }; });
    lamps.push(pair);
    const pivot = new THREE.Group(); pivot.position.y = ARM_Y; g.add(pivot);
    const stripes = canvas(256, 16, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#f6f6f2' : '#d42a20'; c.fillRect(i * 32, 0, 32, h); } }, Math.max(1, Math.round(len / 4)));
    const arm = new THREE.Group(); arm.add(box(len, .13, .1, M({ map: stripes, roughness: .5, emissiveMap: stripes, emissive: 0xffffff, emissiveIntensity: .12 }), dir * (len / 2 + .1), 0, .27), box(.7, .3, .24, dark, dir * -.42, 0, .27)); bake(arm); pivot.add(arm);
    // решётка под стрелой: красно-белые прутья до земли
    const n = Math.floor(len / .3), grille = new THREE.Group(), bars = new THREE.InstancedMesh(new THREE.BoxGeometry(.075, .84, .05), M({ emissive: 0xffffff, emissiveIntensity: .06, roughness: .5 }), n), m4 = new THREE.Matrix4(), tone = new THREE.Color();
    for (let i = 0; i < n; i++) { bars.setMatrixAt(i, m4.setPosition(dir * (.35 + i * .3), -.46, .27)); bars.setColorAt(i, tone.setHex(i % 4 < 2 ? 0xd42a20 : 0xf6f6f2)); }
    bars.frustumCulled = false; grille.add(bars, box(len - .1, .08, .07, M({ color: 0xd42a20, roughness: .5 }), dir * (len / 2 + .1), -.88, .27)); grille.visible = false; pivot.add(grille);
    arms.push({ grille, pivot, px, dir, len, z, lanes, base: high ? .15 : 0, gates: [] });
  }
  function layout() {
    for (const a of arms) a.pivot.parent.removeFromParent(); arms = []; lamps = [];
    const R = CFG.roadHalf + .55, walk = laneX(2, 1e9);
    if (avenue.classic) { buildGate(R, -1, CFG.roadHalf * 2 + .3, GATE, [-1, 0, 1]); buildGate(laneX(-3, 1e9) - 1.35, 1, laneX(-2, 1e9) - laneX(-3, 1e9) + 2.5, GATE, [-3, -2], true); buildGate(-(CFG.roadHalf + CFG.median + CFG.farRoad + .55), 1, CFG.farRoad + .2, -GATE, [-6, -5, -4]); }
    else if (avenue.wide) { const half = (R - avenue.left + .55) / 2; buildGate(R, -1, half - .3, GATE, [1, 0]); buildGate(avenue.left - .55, 1, half - .3, GATE, [-2, -1]); buildGate(laneX(-3, 1e9) - 1.5, 1, 2.5, GATE, [-3], true); }
    else { buildGate(R, -1, CFG.roadHalf + 1.9, GATE, [0, 1]); buildGate(laneX(-1) - 1.5, 1, 2.5, GATE, [-1], true); }
    buildGate(walk + 1.6, -1, 2.6, GATE, [2], true);
  }
  function build() {
    if (built) return false;
    built = true; bed = buildBed(); root.add(bed);
    for (const f of [false, true]) { const g = makeTrain(f); g.visible = false; root.add(g); trains.push(g); }
    return true;
  }

  // ---------- где поставить ----------
  const crossAt = (s) => Math.round((s - 60) / CFG.crossEvery) * CFG.crossEvery + 60;
  function free(S) {
    if (Math.abs(S - crossAt(S)) < 36 || landmarks.nearRiver(S) || landmarks.quizBetween(S - 90, S + 90) || landmarks.gateBetween(S - 60, S + 60) !== null || deliveryNear(S, 95, 70)) return false;
    for (const x of [-60, -30, 0, 30, 60]) if (landmarks.lrtAt(S + x)) return false;
    if (landmarks.turnNear(S, 150)) return false;
    for (const side of [-1, 1]) if (landmarks.clear(side, S, 'building', { from: -13, to: 13 })) return false;
    return !track.stopsNear?.(S - 34, S + 34);
  }
  function find(d) {
    let spare = 0;
    for (let S = d + (DEMO ? 235 : 330); S < d + 800; S += 12) {
      if (!free(S)) continue;
      if (landmarks.stationBefore(S, 40, 150) || landmarks.addStation(S, d + 215)) return S;
      spare ||= S;
    }
    return DEMO || d > patience ? spare : 0;     // лучше с вокзалом; не нашлось вовремя — просто переезд
  }
  function start(S) {
    build(); layout();
    const kind = DEMO === '2' ? 'first' : DEMO ? 'chase' : last === 'chase' ? 'first' : 'chase'; last = kind;
    const train = trains[Math.random() < .6 ? 0 : 1]; for (const g of trains) g.visible = false;
    cur = { S, kind, closing: false, fence: false, train, dir: kind === 'chase' ? -1 : Math.random() < .5 ? -1 : 1, t: -1, x: 0, done: false, horn: false, warned: false, clean: true };
    // вид шлагбаума: два раза подряд один и тот же не бывает
    const pick = DEMO ? { 3: 'closing', 4: 'fence' }[DEMO] || 'closed' : (() => { const q = ['closing', 'fence', 'closing', 'fence', 'closed'].filter((v) => v !== lastArm); return q[Math.random() * q.length | 0]; })();
    lastArm = pick; cur.closing = pick === 'closing'; cur.fence = pick === 'fence';
    train.scale.x = cur.dir < 0 ? 1 : -1;
    for (const a of arms) a.gates = a.lanes.map((lane) => {
      const s = S - a.z, x = laneX(lane, s), g = track.addGate(lane, s, { w: 2.3, len: .15, y0: 9, y1: 9.2, act: 'jump|slide' }); return { p: g.p, far: Math.abs(x - a.px) };
    });
  }
  let lastArm = ''; 
  let last = Math.random() < .5 ? 'first' : 'chase';
  function stop() { cur = null; root.visible = false; for (const g of trains) g.visible = false; audio.railStop?.(); }
  function reset() { if (cur) stop(); const soon = wanted?.(); next = DEMO ? 0 : soon ? 60 : rnd(260, 520); patience = next + (soon ? 120 : 550); }
  reset();

  const near = (s, before = 0, after = 0) => !!cur && s > cur.S - before && s < cur.S + after;
  function clearAt(side, s, kind, f) {
    if (!cur) return false;
    const a = s - cur.S;
    if (kind === 'building') return a + (f?.to ?? 8) > (side < 0 ? -20 : -13) && a + (f?.from ?? -8) < 11;
    if (kind === 'stop' || kind === 'banner' || kind === 'cross') return Math.abs(a) < 26;
    if (kind === 'stroll') return Math.abs(a) < 13;
    return a > -15 && a < 9;
  }

  // Стрела идёт вниз вместе с приближением курьера: на любой скорости она у него над головой, на высоте груди-плеч.
  // Прыжок ударит о неё сверху, поэтому выход один — под неё.
  function lowering(dt, c, toGate) {
    const left = toGate / Math.max(9, c.speed || 0), past = toGate < -.6;
    for (const a of arms) {
      const mine = a.z > 0 && player.st.x > Math.min(a.px, a.px + a.dir * a.len) - .3 && player.st.x < Math.max(a.px, a.px + a.dir * a.len) + .3;
      const far = Math.max(1.1, mine ? Math.abs(player.st.x - a.px) : a.len * .5), low = past ? 0 : Math.asin(Math.min(.6, (HOLD - ARM_Y - a.base * .4) / far));
      const q = THREE.MathUtils.clamp(left / 1.5, 0, 1), want = low + (UP - low) * q * q * (3 - 2 * q);
      a.th = Math.max(want, (a.th ?? UP) - 3.2 * dt); if (cur.t < 0) a.th = UP;
      a.pivot.rotation.z = -a.dir * -a.th; const sn = Math.sin(Math.max(0, a.th));
      for (const g of a.gates) { const y = a.base + ARM_Y - .07 + g.far * sn; g.p.y0 = toGate < 2 ? Math.min(y, a.base + HOLD) : y; g.p.y1 = g.p.y0 + 1.5; }
    }
  }
  // c: { d, speed, state }; возвращает тряску камеры
  function update(dt, c) {
    if (!cur) {
      if (c.state === 'run' && c.d > next && !avenue.park && !c.busy && (DEMO || rookie.level(c.d + 400) === 2)) { const S = find(c.d); if (S) { start(S); next = 1e9; c.changed?.(); } else next = c.d + 60; }
      return 0;
    }
    const S = cur.S, ahead = S - c.d, T = cur.train;
    root.visible = ahead < CFG.viewDistance + 30 && ahead > -40;
    root.position.z = -ahead;
    if (!root.visible) { if (ahead < -40) { stop(); next = S + rnd(1100, 1700); patience = next + 550; } return 0; }
    snowBed.color.setHex(isWinter() ? 0xf0f4f8 : 0xffffff); snowBed.map.offset.x = 0;
    const lit = isNight() ? .95 : .0; for (const m of T.userData.glow) m.emissiveIntensity = lit;

    const toGate = ahead - GATE, pace = Math.max(8, speedAt(c.d));
    if (cur.t < 0 && c.state === 'run' && (cur.kind === 'first' ? ahead < 128 : toGate < (pace + 15) * WARN)) cur.t = 0;
    if (!cur.warned && ahead < 132 && c.state === 'run') { cur.warned = true; if (!cur.closing && !cur.fence) ui.tip(t('🚂 Поезд! Под шлагбаум ↓ или через него ↑')); }
    if (cur.t >= 0) cur.t += dt;
    // стрелы
    if (cur.fence && !cur.told && c.state === 'run' && toGate < pace * 2.4) { cur.told = true; ui.warn(t('🚂 Решётка! Только прыжок ↑')); }
    if (cur.closing && !cur.told && c.state === 'run' && toGate < pace * 2.1) { cur.told = true; ui.warn(t('🚂 Закрывается! Ныряй под шлагбаум ↓')); }
    const k = THREE.MathUtils.clamp((cur.t - LOWER_FROM) / LOWER_TIME, 0, 1), th = UP * (1 - k * k * (3 - 2 * k)) + (k >= 1 ? Math.sin(cur.t * 9) * .012 * Math.exp(-(cur.t - LOWER_FROM - LOWER_TIME) * 1.5) : 0);
    if (cur.closing) lowering(dt, c, toGate);
    else for (const a of arms) { a.pivot.rotation.z = -a.dir * -th; const sn = Math.sin(Math.max(0, th)); for (const g of a.gates) { g.p.y0 = a.base + ARM_Y - .07 + g.far * sn; g.p.y1 = g.p.y0 + .2; if (cur.fence && k > .8) g.p.y0 = 0; } }
    for (const a of arms) { a.grille.visible = cur.fence && k > .25; a.grille.scale.y = Math.max(.02, k * k); }
    // огни и звонок
    const on = cur.t >= 0 && ahead > -30, blink = Math.floor(Math.max(0, cur.t) * 2.4) % 2;
    for (const pair of lamps) pair.forEach(({ l, s }, i) => { const v = on && i === blink; l.material = v ? lampOn : lampOff; s.visible = v; });
    if (on && ahead > -8) { bell -= dt; if (bell <= 0) { bell = .42; audio.railBell?.(Math.max(.15, 1 - ahead / 150)); } }

    // поезд: положение носа на оси движения (+ — ещё не доехал)
    let nose;
    if (cur.kind === 'chase') {
      // стоит у переезда на виду, с закрытием шлагбаума трогается; дорогу занимает, когда камера уже проехала рельсы
      if (ahead > 24) cur.x = EDGE; else if (ahead > -6.5) cur.x = EDGE - 4.6 * ((24 - ahead) / 30.5) ** 2; else { cur.v = Math.min(26, (cur.v || 9) + 16 * dt); cur.x -= cur.v * dt; }
      nose = cur.x;
    } else nose = 12 - (S - 82 - c.d) * -((T.userData.len + 22) / 66);
    T.visible = nose < HALF + 5 && nose > -HALF - T.userData.len;
    T.position.x = cur.dir < 0 ? nose : -nose;
    const over = nose < 16 && nose + T.userData.len > -16;
    if (!cur.horn && T.visible && (cur.kind === 'chase' ? ahead < 46 : ahead < 112)) { cur.horn = true; audio.trainHorn?.(); }
    if (over && !cur.roll) { cur.roll = true; audio.trainRoll?.(cur.kind === 'chase' ? 3.2 : 4); }
    // машины не едут сквозь поезд: убираем их с переезда, пока они далеко
    if (on) track.clearVehicles(S - 14, S + 40, c.d + 48);

    if (player.st.stumbleT > 0 && ahead < GATE + 3 && ahead > 0) { if (cur.clean) cur.knock = 1; cur.clean = false; }
    // от удара стрела отгибается вперёд и качается
    if (cur.knock > .01) { cur.knock *= Math.exp(-dt * 2.6); for (const a of arms) if (a.z > 0) a.pivot.rotation.y = -a.dir * -.5 * cur.knock * Math.cos((1 - cur.knock) * 9); }
    if (!cur.done && ahead < 1 && c.state === 'run') { cur.done = true; if (cur.clean) ui.passed(th > .22 && player.st.slideT <= 0 && !player.st.air); }
    const dist = Math.abs(ahead);
    return over && c.state === 'run' ? (cur.kind === 'chase' ? .3 * Math.max(0, 1 - dist / 38) : .16 * Math.max(0, 1 - dist / 75)) : 0;
  }
  return { update, reset, near, clearAt, prewarm: build, get cur() { return cur; }, get root() { return root; } };
}
