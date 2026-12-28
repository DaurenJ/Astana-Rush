// Праздничные площадки у тротуара и салют.
//  • Жаңа жыл (15 декабря – 10 января, см. newyear.js): ёлка, ледовый городок, ночной салют;
//  • Наурыз (14–25 марта по времени Астаны): юрты, алтыбакан, дастархан, тюльпаны.
// Проверка: ?ny=1, ?nauryz=1. Всё стоит за тротуаром (x > 9.5) и не участвует в столкновениях.
import * as THREE from 'three';
import { bake } from './bake.js';
import { NEW_YEAR, bulbMats } from './newyear.js';
import { frame, param, rnd } from './extrasState.js';
import { weatherState } from './weather.js';

const now = new Date(Date.now() + 5 * 3600e3), month = now.getUTCMonth(), day = now.getUTCDate();
export const NAURYZ = param('nauryz') === '1' || (param('nauryz') !== '0' && month === 2 && day >= 14 && day <= 25);
// в саму новогоднюю ночь салют почти без пауз
const EVE = (month === 11 && day === 31) || (month === 0 && day === 1);

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o });
const put = (g, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = false; g.add(o); return o;
};
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (a, b, h, n = 12, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open);
const ball = (r, n = 10) => new THREE.SphereGeometry(r, n, Math.max(6, n >> 1));
// балка между двумя точками
const UP = new THREE.Vector3(0, 1, 0);
function rod(g, m, a, b, r) {
  const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), L = d.length();
  const o = put(g, cyl(r, r, L, 6), m, 0, 0, 0);
  o.position.copy(A).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(UP, d.normalize());
}
function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t;
}
// завиток «қошқар мүйіз» для поясов юрт и ледяных стен
function horns(c, x, y, k, color) {
  c.save(); c.translate(x, y); c.scale(k, k); c.strokeStyle = color; c.lineWidth = 5; c.lineCap = 'round';
  for (const s of [-1, 1]) {
    c.beginPath(); c.moveTo(0, 26); c.bezierCurveTo(0, -4, s * 8, -24, s * 25, -20);
    c.bezierCurveTo(s * 40, -15, s * 34, 7, s * 20, 3); c.stroke();
  }
  c.restore();
}

// ---------- новогодняя ёлка ----------
function makeTree() {
  const g = new THREE.Group();
  const needle = std(0x14633d, { flatShading: true }), light = std(0x1d7a4b, { flatShading: true }), snow = std(0xf0f7ff);
  put(g, cyl(5.2, 5.4, 0.35, 28), snow, 0, 0.17, 0);
  put(g, cyl(0.42, 0.5, 1.4, 10), std(0x5b3a22), 0, 0.9, 0);
  const tiers = [[3.5, 3.5, 2.8], [2.95, 3.2, 4.7], [2.35, 2.9, 6.5], [1.75, 2.6, 8.2], [1.1, 2.2, 9.7]];
  tiers.forEach(([r, h, y], i) => {
    put(g, new THREE.ConeGeometry(r, h, 18), i % 2 ? light : needle, 0, y, 0, 0, i * 0.4);
    put(g, new THREE.ConeGeometry(r * 0.52, h * 0.5, 18), snow, 0, y + h * 0.262, 0, 0, i * 0.4);
  });
  // гирлянда по спирали и крупные шары
  const bulb = ball(0.13, 7), toy = ball(0.24, 9);
  const R = (y) => 3.35 * (1 - (y - 1.5) / 9.4) + 0.12;
  for (let i = 0; i < 92; i++) {
    const y = 1.55 + i / 92 * 8.7, a = i * 0.46;
    put(g, bulb, bulbMats[i % bulbMats.length], Math.cos(a) * R(y), y, Math.sin(a) * R(y));
  }
  const toys = [std(0xe23b36, { roughness: 0.25, metalness: 0.3 }), std(0xf2bd37, { roughness: 0.25, metalness: 0.5 }), std(0x24a9d8, { roughness: 0.25, metalness: 0.3 })];
  for (let i = 0; i < 30; i++) {
    const y = 1.8 + i / 30 * 7.4, a = i * 2.4;
    put(g, toy, toys[i % 3], Math.cos(a) * R(y), y, Math.sin(a) * R(y));
  }
  const star = new THREE.MeshBasicMaterial({ color: 0xffdc55 });
  const s = put(g, new THREE.OctahedronGeometry(0.75, 0), star, 0, 11.35, 0); s.scale.set(1, 1.3, 0.4);
  const s2 = put(g, new THREE.OctahedronGeometry(0.75, 0), star, 0, 11.35, 0, 0, 0, Math.PI / 2); s2.scale.set(1, 1.3, 0.4);
  // подарки у подножия
  const ribbon = std(0xffd24a, { roughness: 0.35 });
  [[0xd8262d, -2.8, 3, 1.1], [0x1f77c9, -3.9, 1.5, 0.85], [0x7a3fc0, -1.3, 3.9, 0.8], [0x1fa66a, -4.2, -0.6, 1]].forEach(([c, x, z, k]) => {
    put(g, box(k, k * 0.85, k), std(c), x, 0.35 + k * 0.42, z, 0, 0.4);
    put(g, box(k * 0.2, k * 0.88, k * 1.02), ribbon, x, 0.35 + k * 0.43, z, 0, 0.4);
    put(g, box(k * 1.02, k * 0.88, k * 0.2), ribbon, x, 0.35 + k * 0.43, z, 0, 0.4);
  });
  return bake(g);
}

// ---------- ледовый городок ----------
const iceM = std(0x9fd6f5, { roughness: 0.16, metalness: 0.08, emissive: 0x1c6fae, emissiveIntensity: 0.25 });
const iceDeep = std(0x62b3e6, { roughness: 0.2, metalness: 0.08, emissive: 0x2450c8, emissiveIntensity: 0.3 });
const iceWarm = std(0xe8c7f2, { roughness: 0.2, emissive: 0xb03f9f, emissiveIntensity: 0.3 });
function makeIceTown() {
  const g = new THREE.Group();
  const snow = std(0xf2f8ff);
  put(g, box(11, 0.3, 27), snow, 0.4, 0.15, 0);
  // стена с воротами лицом к бегущему
  const tower = (x, z, h, m) => {
    put(g, cyl(0.95, 1.1, h, 10), iceM, x, h / 2, z);
    put(g, cyl(1.25, 1.05, 0.5, 10), iceDeep, x, h, z);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; put(g, box(0.36, 0.5, 0.36), iceM, x + Math.cos(a) * 1.02, h + 0.45, z + Math.sin(a) * 1.02, 0, -a); }
    put(g, new THREE.ConeGeometry(0.9, 1.9, 10), m, x, h + 1.35, z);
  };
  tower(-3.6, 9, 4.6, iceWarm); tower(4, 9, 5.6, iceWarm);
  put(g, box(2.5, 3.3, 0.8), iceM, -1.95, 1.65, 9); put(g, box(2.4, 3.3, 0.8), iceM, 2.5, 1.65, 9);
  put(g, new THREE.TorusGeometry(1.35, 0.42, 8, 18, Math.PI), iceDeep, 0.3, 2.4, 9);
  // ледяная горка: лестница, площадка, спуск вдоль улицы
  for (let i = 0; i < 6; i++) put(g, box(1.9, 0.5 * (i + 1), 0.55), iceDeep, -2.8, 0.25 * (i + 1), 4.8 - i * 0.55);
  put(g, box(2.1, 3.2, 1.7), iceM, -2.8, 1.6, 0.8);
  const L = 8.2, ang = Math.asin(2.9 / L);
  put(g, box(1.5, 0.35, L), iceM, -2.8, 1.72, -4.1, -ang);
  for (const s of [-1, 1]) put(g, box(0.25, 0.75, L), iceDeep, -2.8 + s * 0.85, 1.95, -4.1, -ang);
  // ледяной Байтерек
  put(g, cyl(0.28, 0.5, 5.4, 10), iceM, 2.6, 2.7, 1.5);
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; rod(g, iceDeep, [2.6 + Math.cos(a) * 0.2, 3.9, 1.5 + Math.sin(a) * 0.2], [2.6 + Math.cos(a) * 1.35, 6.4, 1.5 + Math.sin(a) * 1.35], 0.09); }
  put(g, ball(0.95, 16), std(0xffd46a, { roughness: 0.2, emissive: 0xffa51c, emissiveIntensity: 0.55 }), 2.6, 6.25, 1.5);
  // шаңырақ изо льда
  put(g, cyl(1.5, 1.7, 0.7, 14), iceDeep, 2.6, 0.6, -6.5);
  put(g, new THREE.TorusGeometry(1.6, 0.2, 8, 26), iceM, 2.6, 2.7, -6.5);
  for (const o of [-0.34, 0, 0.34]) {
    const h = Math.sqrt(1.6 * 1.6 - o * o) * 2;
    put(g, cyl(0.07, 0.07, h, 6), iceWarm, 2.6 + o, 2.7, -6.5);
    put(g, cyl(0.07, 0.07, h, 6), iceWarm, 2.6, 2.7 + o, -6.5, 0, 0, Math.PI / 2);
  }
  // гирлянда по стене
  for (let i = 0; i < 24; i++) put(g, ball(0.12, 7), bulbMats[i % bulbMats.length], -3.2 + i * 0.29, 3.55 - 0.35 * Math.sin((i % 8) / 7 * Math.PI), 9.5);
  return bake(g);
}

// ---------- Наурыз ----------
const beltTex = canvas(512, 96, (c, w, h) => {
  c.fillStyle = '#a92332'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#f0c34e'; c.fillRect(0, 5, w, 5); c.fillRect(0, h - 10, w, 5);
  for (let x = 32; x < w; x += 64) horns(c, x, 50, 0.9, '#f9e3a4');
});
beltTex.repeat.set(3, 1);
function yurt(g, x, z, k, facing) {
  const y = new THREE.Group(); y.position.set(x, 0, z); y.scale.setScalar(k); y.rotation.y = facing;
  const felt = std(0xf7f1e2, { roughness: 0.95 }), belt = new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.9 });
  put(y, cyl(2.75, 2.8, 2, 28), felt, 0, 1, 0);
  put(y, cyl(2.79, 2.79, 0.52, 28, true), belt, 0, 1.75, 0);
  const pts = [[2.86, 0], [2.55, 0.55], [1.9, 1.15], [1.1, 1.6], [0.6, 1.75]].map(([a, b]) => new THREE.Vector2(a, b));
  put(y, new THREE.LatheGeometry(pts, 28), std(0xfbf7ea, { roughness: 0.95, side: THREE.DoubleSide }), 0, 1.95, 0);
  const wood = std(0xa4422c);
  put(y, new THREE.TorusGeometry(0.62, 0.09, 6, 20), wood, 0, 3.74, 0, Math.PI / 2);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; rod(y, std(0x3c79b8), [Math.cos(a) * 2.6, 2.4, Math.sin(a) * 2.6], [Math.cos(a) * 1.25, 3.55, Math.sin(a) * 1.25], 0.05); }
  // резная дверь и порог
  put(y, box(1.25, 1.75, 0.16), std(0x7b2f1e), 0, 0.88, 2.76);
  for (const s of [-1, 1]) { put(y, box(0.5, 1.45, 0.08), std(0x2577a8), s * 0.28, 0.86, 2.86); put(y, ball(0.09, 8), std(0xf0c34e), s * 0.1, 0.9, 2.93); }
  g.add(y);
}
function tulips(g, x, z, n) {
  const stem = std(0x2f8a3c), colors = [0xe0322f, 0xf6b820, 0xf0567f].map((c) => std(c, { roughness: 0.6 }));
  put(g, box(1.7, 0.28, 3.4), std(0x7a5236), x, 0.14, z);
  for (let i = 0; i < n; i++) {
    const px = x - 0.65 + (i % 4) * 0.43, pz = z - 1.45 + ((i / 4) | 0) * 0.42;
    put(g, cyl(0.03, 0.03, 0.5, 4), stem, px, 0.5, pz);
    put(g, cyl(0.15, 0.07, 0.3, 6), colors[((i / 4) | 0) % 3], px, 0.87, pz);
  }
}
function makeAul() {
  const g = new THREE.Group();
  put(g, box(11.5, 0.16, 27), std(0x76a758), 0.6, 0.08, 0);
  yurt(g, 1.6, 8.4, 1.18, -0.35); yurt(g, 2.3, -7, 1, -0.75);
  tulips(g, -3.6, 9.4, 32); tulips(g, -3.6, -8.6, 32);
  return bake(g);
}
// алтыбакан: шесть шестов треногами, перекладина и живые качели
function makeSwing() {
  const g = new THREE.Group(), frameG = new THREE.Group();
  const wood = std(0x9c6236), rope = std(0xd9c08a), red = std(0xc72c36);
  for (const z of [-1.9, 1.9]) for (const [x, dz] of [[-1.5, 0], [1.5, 0], [0, Math.sign(z) * 1.4]]) rod(frameG, wood, [x, 0, z + dz], [-x * 0.1, 4.7, z - dz * 0.08], 0.1);
  rod(frameG, wood, [0, 4.55, -2.2], [0, 4.55, 2.2], 0.12);
  for (const z of [-1.9, 1.9]) for (const y of [4.2, 4.5]) put(frameG, cyl(0.2, 0.2, 0.12, 8), red, 0, y, z);
  // дастархан: низкий стол, кесе с көже и бауырсаки
  put(frameG, box(2, 0.12, 3.6), wood, -0.4, 0.62, -6.2);
  put(frameG, box(2.04, 0.04, 3.64), red, -0.4, 0.71, -6.2);
  for (const [x, z] of [[-1.2, -7.7], [0.4, -7.7], [-1.2, -4.7], [0.4, -4.7]]) put(frameG, box(0.14, 0.6, 0.14), wood, x, 0.3, z);
  for (let i = 0; i < 6; i++) {
    const x = i % 2 ? 0.1 : -0.9, z = -7.3 + ((i / 2) | 0) * 1.1;
    put(frameG, cyl(0.26, 0.14, 0.2, 12), std(0x1c93a8), x, 0.83, z); put(frameG, cyl(0.22, 0.22, 0.03, 12), std(0xfff4dc), x, 0.93, z);
  }
  for (let i = 0; i < 9; i++) put(frameG, ball(0.13, 7), std(0xd98f35), -0.4 + ((i % 3) - 1) * 0.2, 0.82 + (i > 6 ? 0.13 : 0), -6 + ((i / 3) | 0) * 0.2 - 0.2);
  g.add(bake(frameG));
  const seat = new THREE.Group(); seat.position.y = 4.5;
  for (const z of [-0.8, 0.8]) put(seat, cyl(0.035, 0.035, 3.5, 5), rope, 0, -1.75, z);
  put(seat, box(0.55, 0.09, 1.8), red, 0, -3.5, 0);
  bake(seat); g.add(seat); g.userData.seat = seat;
  g.position.set(-2.6, 0.12, 2);
  return g;
}

// ---------- көже: предмет в том же формате, что қымыз (userData.spin) ----------
// Подбор и эффект подключает владелец механики.
export function makeKozhePickup() {
  const g = new THREE.Group(), spin = new THREE.Group();
  const tex = canvas(256, 256, (c) => {
    c.fillStyle = '#123b45'; c.beginPath(); c.moveTo(18, 96); c.bezierCurveTo(26, 214, 230, 214, 238, 96); c.fill();
    c.fillStyle = '#b8283a'; c.beginPath(); c.moveTo(26, 98); c.bezierCurveTo(34, 204, 222, 204, 230, 98); c.fill();
    c.fillStyle = '#f0c34e'; c.beginPath(); c.ellipse(128, 96, 108, 35, 0, 0, 7); c.fill();
    c.fillStyle = '#fff6e0'; c.beginPath(); c.ellipse(128, 95, 97, 28, 0, 0, 7); c.fill();
    c.fillStyle = '#d99b3c'; for (let i = 0; i < 16; i++) { c.beginPath(); c.ellipse(60 + (i * 47) % 140, 82 + (i * 13) % 28, 6, 3.4, i, 0, 7); c.fill(); }
    c.font = '900 40px system-ui,sans-serif'; c.textAlign = 'center'; c.fillStyle = '#fff5d8'; c.fillText('КӨЖЕ', 128, 164);
  });
  const cup = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.05 }));
  g.userData.drinkMap = tex;
  cup.scale.set(1.65, 1.65, 1); spin.add(cup); g.add(spin); g.userData.spin = spin;
  return g;
}

// ---------- қазан: семь продуктов наурыз-көже (подбор считает progress.addKozhe) ----------
export function makeKazanPickup() {
  const g = new THREE.Group(), spin = new THREE.Group();
  const iron = std(0x2b2f36, { roughness: 0.45, metalness: 0.5 }), gold = std(0xf0c34e, { roughness: 0.3, metalness: 0.5 });
  put(spin, new THREE.SphereGeometry(0.46, 18, 9, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), iron, 0, 0.12, 0);
  put(spin, new THREE.TorusGeometry(0.46, 0.055, 8, 24), gold, 0, 0.12, 0, Math.PI / 2);
  put(spin, cyl(0.42, 0.42, 0.04, 20), std(0xfff1cf), 0, 0.12, 0);
  for (const s of [-1, 1]) put(spin, new THREE.TorusGeometry(0.11, 0.035, 6, 12), gold, s * 0.52, 0.08, 0);
  [[0xe0322f, -0.14, 0.1], [0xf6b820, 0.16, 0.04], [0xf0567f, 0, -0.16]].forEach(([c, x, z]) => {
    put(spin, cyl(0.025, 0.025, 0.4, 5), std(0x2f8a3c), x, 0.32, z); put(spin, cyl(0.12, 0.05, 0.22, 7), std(c, { roughness: 0.6 }), x, 0.6, z);
  });
  spin.scale.setScalar(1.15); g.add(spin);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.05, 8, 32), new THREE.MeshBasicMaterial({ color: 0x57d68a }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.08; g.add(ring);
  g.userData.spin = spin;
  return g;
}
// разноцветные флажки поперёк дороги
export function makeNauryzGarland(x0, x1) {
  const g = new THREE.Group(), N = 18, pts = [];
  for (let i = 0; i <= N; i++) { const u = i / N; pts.push(new THREE.Vector3(x0 + (x1 - x0) * u, 6.1 - 3.6 * u * (1 - u), 0)); }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.03, 4), std(0xfaf3e0)));
  const tri = new THREE.Shape(); tri.moveTo(-0.24, 0); tri.lineTo(0.24, 0); tri.lineTo(0, -0.58); tri.closePath();
  const geo = new THREE.ShapeGeometry(tri), mats = [0xe0322f, 0xf6b820, 0x17a9b8, 0x3fae5a].map((c) => std(c, { side: THREE.DoubleSide, emissive: c, emissiveIntensity: 0.18 }));
  for (let i = 1; i < N; i++) put(g, geo, mats[i % 4], pts[i].x, pts[i].y, 0);
  return g;
}

// ---------- салют ----------
// Каждый залп — один вызов отрисовки; полёт искр считает шейдер, без работы на процессоре.
const SHELLS = 6, SPARKS = 150;
const PALETTE = [[0xffd35a, 0xfff2c0], [0x35d6ff, 0xffffff], [0xff4d6d, 0xffd0a8], [0x62f58d, 0xf2ffd8], [0xc07bff, 0xffc6f4], [0xffa23a, 0xff5a3a]];
function createFireworks(scene) {
  const group = new THREE.Group(); group.visible = false; scene.add(group);
  const shells = [];
  for (let k = 0; k < SHELLS; k++) {
    const dir = new Float32Array(SPARKS * 3), mixv = new Float32Array(SPARKS);
    for (let i = 0; i < SPARKS; i++) {
      // равномерная сфера + лёгкий разброс скорости; у части залпов — кольцо
      const y = 1 - 2 * (i + 0.5) / SPARKS, a = i * 2.39996, r = Math.sqrt(1 - y * y), v = 0.82 + rnd() * 0.22;
      const ring = k % 3 === 2 && i % 3 === 0;
      dir[i * 3] = ring ? Math.cos(a) * 1.35 : Math.cos(a) * r * v;
      dir[i * 3 + 1] = ring ? Math.sin(a) * 0.35 : y * v;
      dir[i * 3 + 2] = ring ? Math.sin(a) * 1.3 : Math.sin(a) * r * v;
      mixv[i] = rnd();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(dir, 3));
    geo.setAttribute('aMix', new THREE.BufferAttribute(mixv, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      uniforms: { uAge: { value: 9 }, uSize: { value: 26 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() } },
      vertexShader: `attribute float aMix; uniform float uAge,uSize; varying float vK; varying float vM;
        void main(){ vM=aMix; float up=step(uAge,0.0);
          float t=max(uAge,0.0); float e=1.0-exp(-t*2.6);
          vec3 p=position*uSize*e; p.y-=t*t*2.3;
          // до разрыва все искры собраны в тонкий след ракеты
          p=mix(p,vec3(0.0,uAge*46.0-aMix*5.0,0.0),up);
          vK=mix(pow(max(0.0,1.0-t/2.5),1.3)*(0.72+0.28*sin(t*22.0+aMix*40.0)),0.5*(1.0-aMix),up);
          vec4 mv=modelViewMatrix*vec4(p,1.0); gl_Position=projectionMatrix*mv;
          gl_PointSize=clamp((2.0+3.6*vK)*230.0/-mv.z,1.5,11.0)*${Math.min(2, window.devicePixelRatio || 1).toFixed(2)}; }`,
      fragmentShader: `uniform vec3 uA,uB; varying float vK; varying float vM;
        void main(){ float d=length(gl_PointCoord-0.5)*2.0; float a=pow(max(0.0,1.0-d),1.7);
          vec3 c=mix(uA,uB,step(0.62,vM)); gl_FragColor=vec4((c+vec3(0.5)*a)*a*vK*1.6,1.0); }`,
    });
    const p = new THREE.Points(geo, mat); p.frustumCulled = false; p.visible = false; group.add(p);
    shells.push({ p, mat, age: 9 });
  }
  let wait = 1.5, volley = 0;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  // open: 0 — далеко от праздничного места, 1 — мост или площадка рядом
  function update(dt, allowed, open) {
    if (!allowed && !group.visible) return;
    wait -= dt;
    if (allowed && wait <= 0) {
      const s = shells.find((q) => q.age > 2.6);
      if (s) {
        const side = rnd() < 0.5 ? -1 : 1, c = PALETTE[(rnd() * PALETTE.length) | 0];
        s.age = -0.9; s.p.position.set(side * rnd(3, 48), rnd(52, 88), -rnd(170, 235));
        s.mat.uniforms.uA.value.setHex(c[0]); s.mat.uniforms.uB.value.setHex(c[1]); s.mat.uniforms.uSize.value = rnd(17, 28);
      }
      volley++;
      const busy = open || EVE;
      wait = calm.matches ? 4 : busy ? (volley % 5 ? rnd(0.3, 0.8) : rnd(1.6, 2.6)) : (volley % 4 ? rnd(0.4, 0.9) : rnd(14, 24));
    }
    let any = false;
    for (const s of shells) {
      if (s.age < 0 && s.age + dt >= 0 && allowed) dispatchEvent(new Event('astana:firework'));
      if (s.age < 2.6) s.age += dt;
      s.p.visible = s.age < 2.6; any ||= s.p.visible;
      s.mat.uniforms.uAge.value = s.age;
    }
    group.visible = any || allowed;
  }
  function reset() { for (const s of shells) { s.age = 9; s.p.visible = false; } wait = 2; }
  return { update, reset };
}

// ---------- расстановка ----------
const X = 13.7, HALF = 17, OPEN = 62, GAP = 600, CROSS = 320;   // площадка в середине квартала: перекрёстки на 60 + 320k
export function createFestive(scene) {
  const active = NEW_YEAR || NAURYZ;
  const kinds = [];
  if (NEW_YEAR) kinds.push(makeTree(), makeIceTown());
  else if (NAURYZ) { const a = new THREE.Group(); const sw = makeSwing(); a.add(makeAul(), sw); a.userData.seat = sw.userData.seat; kinds.push(a); }
  for (const k of kinds) { k.visible = false; scene.add(k); }
  const fire = NEW_YEAR ? createFireworks(scene) : null;
  let spots = [], cursor = 0, time = 0;
  function reset() { spots = []; cursor = 0; fire?.reset(); }
  // free(s) — рядом нет реки и достопримечательности справа
  function plan(to, free) {
    if (!active) return;
    while (cursor * CROSS + 220 < to) {
      const mid = 220 + CROSS * cursor++;
      if (spots.length && mid - spots.at(-1).s < GAP - 60) continue;
      const shift = [0, 55, -55, 100, -100].find((q) => free(mid + q));
      if (shift !== undefined) spots.push({ s: mid + shift, k: spots.length % kinds.length });
    }
  }
  function clear(side, kind, from, to) {
    if (!active || side < 0 || (kind !== 'building' && kind !== 'tree')) return false;
    // перед площадкой открытый сквер: иначе её закрывают ближние дома и видно лишь мельком
    const before = kind === 'tree' ? 34 : OPEN, after = kind === 'tree' ? 14 : HALF;
    return spots.some((p) => to >= p.s - before && from <= p.s + after);
  }
  function update(d, river) {
    if (!active) return;
    time += frame.dt;
    for (const k of kinds) k.visible = false;
    let near = false;
    for (const p of spots) {
      const ahead = p.s - d;
      if (ahead < -35 || ahead > 190) continue;
      near = true;
      const o = kinds[p.k]; o.visible = true; o.position.set(X, 0, -ahead);
      if (o.userData.seat) o.userData.seat.rotation.z = Math.sin(time * 1.7) * 0.42;
    }
    const n = weatherState.night;
    if (NEW_YEAR) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 1.4);
      iceM.emissiveIntensity = n ? 0.62 + 0.2 * pulse : 0.12;
      iceDeep.emissiveIntensity = n ? 0.95 - 0.25 * pulse : 0.16;
      iceWarm.emissiveIntensity = n ? 0.8 + 0.3 * pulse : 0.14;
    }
    fire?.update(frame.dt, n, near || river);
  }
  return { reset, plan, clear, update, get spots() { return spots; } };
}
