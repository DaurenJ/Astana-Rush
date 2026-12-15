// Модели препятствий и монет — пока кодом, в стилизованном low-poly.
// Позже любую можно заменить на скачанную модель: важно только сохранить
// габариты из PROPS (по ним считаются столкновения).
// Машины строятся «мордой» к +Z (на игрока); попутные разворачиваются.
import * as THREE from 'three';

// Габариты для столкновений: w — ширина, len — длина вдоль дороги,
// y0..y1 — по высоте. Персонаж задевает препятствие, если пересекается по всем трём.
export const PROPS = {
  bus:     { w: 2.5, len: 11.0, y0: 0, y1: 3.2, block: true },
  // по машине можно пробежать: top — рельеф крыши вдоль длины [от, до, высота]
  // (багажник/капот ниже, крыша выше)
  car:     { w: 1.85, len: 4.5, y0: 0, y1: 1.6, block: true,
             top: [[0, 1.1, 0.98], [1.1, 3.4, 1.6], [3.4, 4.5, 0.98]] },
  barrier: { w: 1.9, len: 0.5, y0: 0, y1: 0.9, act: 'jump' },
  cones:   { w: 1.8, len: 0.5, y0: 0, y1: 0.7, act: 'jump' },
  boom:    { w: 2.0, len: 0.15, y0: 0.95, y1: 1.15, act: 'jump|slide' },
  gantry:  { w: 2.1, len: 0.3, y0: 1.0, y1: 2.7, act: 'slide' },
  hole:    { w: 1.9, len: 2.0, y0: -1, y1: 0.12, act: 'jump' },
};

const M = {};
const mat = (key, opts) => (M[key] ||= new THREE.MeshStandardMaterial(opts));
const box = (w, h, d, m, x = 0, y = 0, z = 0) => {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  b.position.set(x, y, z);
  b.castShadow = true;
  return b;
};
const glass = () => mat('glass', { color: 0x1b2836, roughness: 0.15, metalness: 0.5 });
const tyre = () => mat('tyre', { color: 0x1a1a1c, roughness: 0.9 });
const rim = () => mat('rim', { color: 0xb9bec6, roughness: 0.4, metalness: 0.6 });
const headl = () => mat('headl', { color: 0xfffbe6, emissive: 0xfff2c4, emissiveIntensity: 0.8 });
const taill = () => mat('taill', { color: 0xc81e1e, emissive: 0xff2a2a, emissiveIntensity: 0.6 });

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function wheels(g, xs, zs, r, y = r) {
  const geo = new THREE.CylinderGeometry(r, r, 0.28, 16);
  geo.rotateZ(Math.PI / 2);
  const hub = new THREE.CylinderGeometry(r * 0.55, r * 0.55, 0.3, 12);
  hub.rotateZ(Math.PI / 2);
  for (const x of xs) for (const z of zs) {
    const w = new THREE.Mesh(geo, tyre());
    w.position.set(x, y, z);
    g.add(w);
    const h = new THREE.Mesh(hub, rim());
    h.position.set(x * 1.02, y, z);
    g.add(h);
  }
}

// ---------- городской автобус ----------
// маршруты, которые ходят по проспекту Мәңгілік Ел
const BUS_ROUTES = ['12', '47', '51'];
function makeBus() {
  const g = new THREE.Group();
  const white = mat('busWhite', { color: 0xf3f5f7, roughness: 0.5 });
  const accent = mat('busAccent', { color: 0x14a3c7, roughness: 0.5 });
  const L = 11, W = 2.5;
  g.add(box(W, 1.15, L, white, 0, 0.92));                 // низ кузова
  g.add(box(W + 0.02, 1.15, L - 0.6, glass(), 0, 2.07));  // окна по бокам
  g.add(box(W, 0.4, L, white, 0, 2.85));                  // крыша
  g.add(box(1.6, 0.3, 3, white, 0, 3.15, -1));            // кондиционер
  g.add(box(W + 0.03, 0.22, L - 0.2, accent, 0, 1.35));   // полоса
  g.add(box(W + 0.03, 0.12, L - 0.2, accent, 0, 0.55));
  // перед: большое лобовое стекло, фары, табло маршрута
  g.add(box(2.3, 1.55, 0.06, glass(), 0, 1.95, L / 2 + 0.01));
  for (const x of [-0.85, 0.85]) g.add(box(0.45, 0.16, 0.06, headl(), x, 0.72, L / 2 + 0.02));
  const route = BUS_ROUTES[(Math.random() * BUS_ROUTES.length) | 0];
  const sign = canvasTex(256, 48, (c, w, h) => {
    c.fillStyle = '#111'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffae22'; c.font = 'bold 34px monospace'; c.textBaseline = 'middle';
    c.fillText(route, 14, h / 2 + 2);
    c.font = 'bold 24px monospace'; c.fillText('EXPO', 92, h / 2 + 2);
  });
  const signMesh = box(1.9, 0.32, 0.05, new THREE.MeshStandardMaterial({ map: sign, emissive: 0xffffff, emissiveMap: sign, emissiveIntensity: 0.6 }), 0, 2.88, L / 2 + 0.03);
  g.add(signMesh);
  // зад: окно, фонари
  g.add(box(2.1, 0.9, 0.06, glass(), 0, 2.15, -L / 2 - 0.01));
  for (const x of [-1.05, 1.05]) g.add(box(0.22, 0.5, 0.06, taill(), x, 1.0, -L / 2 - 0.02));
  wheels(g, [-1.1, 1.1], [-3.4, 3.6], 0.5);
  return g;
}

// ---------- легковая машина ----------
// как на улицах Астаны: в основном белые, серебристые, серые и чёрные
const CAR_COLORS = [0xf2f2f2, 0xf2f2f2, 0xb8bec7, 0xb8bec7, 0x6b7078, 0x23262b, 0x23262b, 0xe6e2d6, 0x8a1f24];
// внедорожник (как Prado / Highlander / Santa Fe) — по габаритам столкновений как легковая
function makeSUV() {
  const g = new THREE.Group();
  const c = CAR_COLORS[(Math.random() * CAR_COLORS.length) | 0];
  const paint = new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.35 });
  g.add(box(1.88, 0.78, 4.6, paint, 0, 0.72));
  const cab = box(1.78, 0.6, 2.9, glass(), 0, 1.38, -0.35);
  const p = cab.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * 0.95); p.setZ(i, p.getZ(i) * 0.9); }
  p.needsUpdate = true;
  cab.geometry.computeVertexNormals();
  g.add(cab);
  g.add(box(1.7, 0.07, 2.5, paint, 0, 1.66, -0.4));                    // крыша
  for (const x of [-0.7, 0.7]) g.add(box(0.05, 0.05, 2.2, mat('rail', { color: 0x30333a }), x, 1.72, -0.4)); // рейлинги
  for (const x of [-0.68, 0.68]) {
    g.add(box(0.38, 0.16, 0.05, headl(), x, 0.86, 2.31));
    g.add(box(0.3, 0.22, 0.05, taill(), x, 0.95, -2.31));
  }
  g.add(box(1.9, 0.24, 0.14, mat('bumper', { color: 0x2a2c30, roughness: 0.7 }), 0, 0.42, 2.3));
  g.add(box(1.9, 0.24, 0.14, mat('bumper'), 0, 0.42, -2.3));
  wheels(g, [-0.86, 0.86], [-1.5, 1.55], 0.38);
  return g;
}
const makeAnyCar = () => (Math.random() < 0.45 ? makeSUV() : makeSedan());

function makeSedan() {
  const g = new THREE.Group();
  const c = CAR_COLORS[(Math.random() * CAR_COLORS.length) | 0];
  const paint = new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.35 });
  g.add(box(1.82, 0.62, 4.45, paint, 0, 0.6));                 // кузов
  g.add(box(1.6, 0.12, 4.0, paint, 0, 0.96));                  // плечи
  const cab = box(1.56, 0.55, 2.2, glass(), 0, 1.28, -0.25);   // стёкла
  cab.geometry.translate(0, 0, 0);
  // сужаем кабину кверху
  const p = cab.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * 0.88); p.setZ(i, p.getZ(i) * 0.82); }
  p.needsUpdate = true;
  cab.geometry.computeVertexNormals();
  g.add(cab);
  g.add(box(1.36, 0.07, 1.75, paint, 0, 1.57, -0.3));          // крыша
  for (const x of [-0.66, 0.66]) {
    g.add(box(0.36, 0.14, 0.05, headl(), x, 0.7, 2.23));
    g.add(box(0.36, 0.14, 0.05, taill(), x, 0.75, -2.23));
  }
  g.add(box(1.84, 0.16, 0.12, mat('bumper', { color: 0x2a2c30, roughness: 0.7 }), 0, 0.34, 2.22));
  g.add(box(1.84, 0.16, 0.12, mat('bumper'), 0, 0.34, -2.22));
  wheels(g, [-0.84, 0.84], [-1.4, 1.45], 0.33);
  return g;
}

// ---------- водоналивное ограждение ----------
function makeBarrier() {
  const g = new THREE.Group();
  const red = mat('bRed', { color: 0xd8312a, roughness: 0.6 });
  const wht = mat('bWht', { color: 0xf4f2ee, roughness: 0.6 });
  for (let i = 0; i < 2; i++) {
    const b = box(0.94, 0.9, 0.5, i ? wht : red, -0.48 + i * 0.96, 0.45);
    const p = b.geometry.attributes.position; // трапеция: уже сверху
    for (let j = 0; j < p.count; j++) if (p.getY(j) > 0) p.setZ(j, p.getZ(j) * 0.45);
    b.geometry.computeVertexNormals();
    g.add(b);
  }
  return g;
}

// ---------- конусы ----------
function makeCones() {
  const g = new THREE.Group();
  const orange = mat('cone', { color: 0xff6a1a, roughness: 0.55 });
  const stripe = mat('coneStripe', { color: 0xffffff, roughness: 0.5, emissive: 0x333333 });
  const base = mat('coneBase', { color: 0x2b2b2b, roughness: 0.9 });
  for (const x of [-0.62, 0, 0.62]) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.68, 14), orange);
    c.position.set(x, 0.38, (Math.random() - 0.5) * 0.15);
    c.castShadow = true;
    g.add(c);
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.135, 0.1, 14), stripe);
    r.position.set(x, 0.42, c.position.z);
    g.add(r);
    g.add(box(0.4, 0.05, 0.4, base, x, 0.025, c.position.z));
  }
  return g;
}

// ---------- шлагбаум: перепрыгнуть или подкатиться ----------
const stripesTex = () => (M.stripes ||= canvasTex(256, 32, (c, w, h) => {
  for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#e0261f'; c.fillRect(i * 32, 0, 32, h); }
}));
function makeBoom() {
  const g = new THREE.Group();
  const post = mat('post', { color: 0x9aa1ab, roughness: 0.5, metalness: 0.4 });
  g.add(box(0.22, 1.15, 0.22, post, -1.12, 0.575));
  g.add(box(0.34, 0.24, 0.3, mat('boomBox', { color: 0xf0c22a, roughness: 0.6 }), -1.12, 1.05));
  const arm = box(2.2, 0.13, 0.1, new THREE.MeshStandardMaterial({ map: stripesTex(), roughness: 0.5 }), 0, 1.05);
  g.add(arm);
  g.add(box(0.12, 0.12, 0.12, taill(), 1.05, 1.05, 0.03));
  return g;
}

// ---------- строительный щит: только подкат ----------
const chevronTex = () => (M.chevron ||= canvasTex(256, 160, (c, w, h) => {
  c.fillStyle = '#ffd21a'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#1c1c1c';
  for (let i = -4; i < 10; i++) {
    c.beginPath();
    c.moveTo(i * 40, h); c.lineTo(i * 40 + 20, h); c.lineTo(i * 40 + 60, 104); c.lineTo(i * 40 + 40, 104);
    c.fill();
  }
  c.fillStyle = '#1c1c1c';
  c.font = '900 38px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('ЖӨНДЕУ', w / 2, 34);
  c.font = '700 22px system-ui, sans-serif';
  c.fillText('жұмыстары', w / 2, 72);
}));
function makeGantry() {
  const g = new THREE.Group();
  const post = mat('post');
  for (const x of [-1.1, 1.1]) g.add(box(0.14, 2.75, 0.14, post, x, 1.375));
  g.add(box(2.2, 1.55, 0.08, new THREE.MeshStandardMaterial({ map: chevronTex(), roughness: 0.6 }), 0, 1.85));
  for (const x of [-0.9, 0.9]) g.add(box(0.16, 0.16, 0.16, mat('flash', { color: 0xffb020, emissive: 0xff9900, emissiveIntensity: 1 }), x, 2.7));
  return g;
}

// ---------- яма / ремонт дороги: только прыжок ----------
const holeTex = () => (M.hole ||= canvasTex(256, 320, (c, w, h) => {
  c.clearRect(0, 0, w, h);
  c.fillStyle = '#2a2018';
  c.beginPath();
  const n = 18;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2, r = 0.86 + Math.sin(i * 2.7) * 0.07;
    const x = w / 2 + Math.cos(a) * w * 0.48 * r, y = h / 2 + Math.sin(a) * h * 0.48 * r;
    i ? c.lineTo(x, y) : c.moveTo(x, y);
  }
  c.fill();
  c.fillStyle = '#120d09';
  c.beginPath(); c.ellipse(w / 2, h / 2, w * 0.33, h * 0.34, 0, 0, 7); c.fill();
  for (let i = 0; i < 160; i++) { // щебень по краю
    const a = Math.random() * 7, r = 0.38 + Math.random() * 0.12;
    c.fillStyle = `rgba(${120 + Math.random() * 60},${110 + Math.random() * 40},90,0.9)`;
    c.fillRect(w / 2 + Math.cos(a) * w * r * 1.05, h / 2 + Math.sin(a) * h * r * 1.05, 3, 3);
  }
}));
function makeHole() {
  const g = new THREE.Group();
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.1),
    new THREE.MeshStandardMaterial({ map: holeTex(), transparent: true, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  decal.rotation.x = -Math.PI / 2;
  decal.position.y = 0.012;
  g.add(decal);
  const orange = mat('cone');
  for (const [x, z] of [[-1.0, 0.95], [1.0, 0.95], [-1.0, -0.95], [1.0, -0.95]]) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.55, 12), orange);
    c.position.set(x, 0.28, z);
    c.castShadow = true;
    g.add(c);
  }
  return g;
}

// ---------- монета ₸ ----------
let coinGeo = null, coinMats = null;
export function makeCoin() {
  if (!coinGeo) {
    coinGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.07, 24);
    coinGeo.rotateX(Math.PI / 2);
    const face = canvasTex(128, 128, (c, w, h) => {
      c.fillStyle = '#f7c531'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#d49a12'; c.lineWidth = 8; c.beginPath(); c.arc(64, 64, 54, 0, 7); c.stroke();
      c.fillStyle = '#c98a0c'; c.font = '900 76px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('₸', 64, 70);
    });
    const edge = new THREE.MeshStandardMaterial({ color: 0xe8a91a, metalness: 0.7, roughness: 0.3, emissive: 0x6a4500, emissiveIntensity: 0.4 });
    const faceM = new THREE.MeshStandardMaterial({ map: face, metalness: 0.5, roughness: 0.35, emissive: 0x7a5200, emissiveIntensity: 0.35 });
    coinMats = [edge, faceM, faceM];
  }
  const m = new THREE.Mesh(coinGeo, coinMats);
  m.castShadow = true;
  return m;
}

export { makeAnyCar };
export const MAKERS = { bus: makeBus, car: makeAnyCar, barrier: makeBarrier, cones: makeCones, boom: makeBoom, gantry: makeGantry, hole: makeHole };
