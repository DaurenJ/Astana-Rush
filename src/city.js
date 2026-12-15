// Городская застройка в духе Астаны: жилые комплексы с коронами и шпилями,
// стеклянные башни, золотая «зажигалка», дома с бирюзовыми куполами,
// первые этажи с вывесками на казахском; флаги на фонарях, остановки.
import * as THREE from 'three';

const rnd = (a, b) => a + Math.random() * (b - a);
const pickOf = (arr) => arr[(Math.random() * arr.length) | 0];

const cache = {};
function canvasTex(key, w, h, draw) {
  if (cache[key]) return cache[key];
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return (cache[key] = t);
}

// окна: одна клетка = 1 этаж × 1 окно
const winTex = (frame, glass) => canvasTex('win' + frame + glass, 64, 64, (g, w, h) => {
  g.fillStyle = frame; g.fillRect(0, 0, w, h);
  g.fillStyle = glass; g.fillRect(12, 14, 40, 36);
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(12, 14, 40, 7);
});
// стеклянный фасад: тонкие рамы
const glassTex = (tint) => canvasTex('glass' + tint, 64, 64, (g, w, h) => {
  g.fillStyle = tint; g.fillRect(0, 0, w, h);
  const gr = g.createLinearGradient(0, 0, w, h);
  gr.addColorStop(0, 'rgba(255,255,255,0.25)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,0.12)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(230,240,245,0.55)'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h);
});

const MAT = {};
const mat = (key, opts) => (MAT[key] ||= new THREE.MeshStandardMaterial(opts));
function facadeMat(key, tex, rx, ry, color = 0xffffff, extra = {}) {
  const t = tex.clone();
  t.needsUpdate = true;
  t.repeat.set(rx, ry);
  return new THREE.MeshStandardMaterial({ map: t, color, roughness: 0.75, ...extra });
}
const box = (w, h, d, m, x = 0, y = 0, z = 0) => {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  b.position.set(x, y, z);
  return b;
};

const STONE = ['#efe3c8', '#f3ede0', '#e8d6b8', '#dcc6a4', '#f4f1ea', '#e9d9c6'];
const GLASS = ['#3d7fa8', '#2f6f86', '#4a8fb0', '#2e5f7a', '#5b9fb8'];
const ROOF_ACCENTS = [0x1fb5b9, 0x2a9fd6, 0xd8a531, 0x3fa7a0];

// ---------- архетипы ----------
// ЖК: башня из светлого камня, ступенчатый верх, шпиль или купол
function residentialTower() {
  const g = new THREE.Group();
  const w = rnd(14, 20), d = rnd(14, 18), floors = (rnd(14, 22) | 0), fh = 3.1, h = floors * fh;
  const stone = pickOf(STONE);
  const m = facadeMat('rt', winTex(stone, '#7fa6c4'), Math.round(w / 2.6), floors);
  g.add(box(w, h, d, m, 0, h / 2));
  // ступенчатая корона
  const m2 = facadeMat('rt2', winTex(stone, '#7fa6c4'), Math.round(w * 0.7 / 2.6), 3);
  g.add(box(w * 0.72, fh * 3, d * 0.72, m2, 0, h + fh * 1.5));
  g.add(box(w * 0.46, fh * 2, d * 0.46, mat('stone' + stone, { color: stone, roughness: 0.8 }), 0, h + fh * 4));
  const top = h + fh * 5;
  const accent = pickOf(ROOF_ACCENTS);
  if (Math.random() < 0.55) { // шпиль
    const sp = new THREE.Mesh(new THREE.ConeGeometry(w * 0.12, 14, 8), mat('spire' + accent, { color: accent, roughness: 0.35, metalness: 0.5 }));
    sp.position.y = top + 7;
    g.add(sp);
  } else { // купол
    const dm = new THREE.Mesh(new THREE.SphereGeometry(w * 0.2, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat('dome' + accent, { color: accent, roughness: 0.35, metalness: 0.4 }));
    dm.position.y = top;
    g.add(dm);
  }
  g.userData.h = top + 14;
  return g;
}

// стеклянная офисная башня, иногда со скошенным верхом
function glassTower() {
  const g = new THREE.Group();
  const w = rnd(12, 18), d = rnd(12, 16), h = rnd(45, 75);
  const tint = pickOf(GLASS);
  const m = facadeMat('gt', glassTex(tint), Math.round(w / 3), Math.round(h / 3.4), 0xffffff, { roughness: 0.2, metalness: 0.35 });
  const b = box(w, h, d, m, 0, h / 2);
  if (Math.random() < 0.5) { // скошенная крыша
    const p = b.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, p.getY(i) + (p.getX(i) / w) * 10);
    b.geometry.computeVertexNormals();
  }
  g.add(b);
  g.add(box(w + 1, 4, d + 1, mat('podium', { color: 0xe9e4da, roughness: 0.8 }), 0, 2));
  g.userData.h = h;
  return g;
}

// золотой цилиндр со скошенным верхом — как «зажигалка»
function goldCylinder() {
  const g = new THREE.Group();
  const r = rnd(7, 9), h = rnd(60, 80);
  const geo = new THREE.CylinderGeometry(r, r, h, 28, 1);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, p.getY(i) + p.getX(i) * 0.9);
  geo.computeVertexNormals();
  const m = facadeMat('gold', glassTex('#c99a3a'), 14, Math.round(h / 3.4), 0xffffff, { roughness: 0.25, metalness: 0.6 });
  const c = new THREE.Mesh(geo, m);
  c.position.y = h / 2;
  g.add(c);
  g.userData.h = h + 8;
  return g;
}

// среднеэтажный жилой дом с цветными балконами и бирюзовой крышей
const SIGNS = ['ДӘМХАНА', 'АПТЕКА', 'КОФЕ', 'ГҮЛДЕР', 'КІТАП', 'НАН', 'ДҮКЕН', 'ШАШТАРАЗ'];
const SIGN_BG = ['#1b6fa8', '#c8372d', '#2a8a57', '#6b3fa0', '#d9822b', '#14a3c7'];
function signTex(text, bg) {
  return canvasTex('sign' + text + bg, 256, 64, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; g.font = '900 38px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 2);
  });
}
function midRise() {
  const g = new THREE.Group();
  const w = rnd(16, 22), d = rnd(12, 16), floors = (rnd(8, 13) | 0), fh = 3, h = floors * fh;
  const stone = pickOf(STONE);
  const m = facadeMat('mr', winTex(stone, '#86a9c2'), Math.round(w / 2.8), floors - 1);
  g.add(box(w, h - fh, d, m, 0, fh + (h - fh) / 2));
  // балконные пояса
  const band = mat('band' + stone, { color: pickOf([0xc8744f, 0xb85d43, 0x8f6a4a, 0xd49a4a]), roughness: 0.8 });
  for (let f = 2; f < floors; f += 2) g.add(box(w + 0.6, 0.35, d + 0.6, band, 0, f * fh));
  // первый этаж: витрины и вывеска
  const shop = mat('shop', { color: 0x2c3e50, roughness: 0.3, metalness: 0.3 });
  g.add(box(w, fh, d, shop, 0, fh / 2));
  const s = box(Math.min(w * 0.6, 9), 1.1, 0.2, new THREE.MeshStandardMaterial({ map: signTex(pickOf(SIGNS), pickOf(SIGN_BG)), emissive: 0x222222 }), 0, fh - 0.1, d / 2 + 0.15);
  g.add(s);
  // крыша
  const rc = pickOf([0x1fb5b9, 0x2a9fd6, 0x3fa7a0]);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0, Math.max(w, d) * 0.62, 4, 4, 1), mat('roof' + rc, { color: rc, roughness: 0.5, metalness: 0.2 }));
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
  roof.position.y = h + 2;
  g.add(roof);
  g.userData.h = h + 4;
  g.userData.front = true; // вывеска смотрит на дорогу
  return g;
}

const ARCHETYPES = [
  [residentialTower, 4],
  [midRise, 4],
  [glassTower, 3],
  [goldCylinder, 1],
];
export function makeBuilding() {
  let t = Math.random() * ARCHETYPES.reduce((a, [, w]) => a + w, 0);
  for (const [f, w] of ARCHETYPES) if ((t -= w) <= 0) return f();
  return midRise();
}

// ---------- флаг Казахстана: небесно-голубой, солнце, орнамент у древка ----------
export function flagTexture() {
  return canvasTex('flagKZ', 256, 128, (g, w, h) => {
    g.fillStyle = '#00afca'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fec50c';
    // орнамент вертикальной полосой у древка
    for (let y = 8; y < h; y += 22) {
      g.beginPath(); g.arc(16, y + 6, 6, 0, 7); g.fill();
      g.fillRect(12, y + 10, 8, 8);
    }
    // солнце с лучами
    g.save(); g.translate(w * 0.56, h * 0.42);
    for (let i = 0; i < 32; i++) {
      g.rotate(Math.PI / 16);
      g.beginPath(); g.moveTo(-3, 22); g.lineTo(0, 34); g.lineTo(3, 22); g.fill();
    }
    g.beginPath(); g.arc(0, 0, 19, 0, 7); g.fill();
    g.restore();
    // парящий орёл — упрощённый силуэт
    g.beginPath();
    g.moveTo(w * 0.38, h * 0.82);
    g.quadraticCurveTo(w * 0.5, h * 0.64, w * 0.56, h * 0.76);
    g.quadraticCurveTo(w * 0.62, h * 0.64, w * 0.74, h * 0.82);
    g.quadraticCurveTo(w * 0.6, h * 0.76, w * 0.56, h * 0.86);
    g.quadraticCurveTo(w * 0.52, h * 0.76, w * 0.38, h * 0.82);
    g.fill();
  });
}
export function makeFlag() {
  const geo = new THREE.PlaneGeometry(1.4, 0.7, 8, 1);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) + 0.7) * 3) * 0.08);
  geo.computeVertexNormals();
  const f = new THREE.Mesh(geo, mat('flag', { map: flagTexture(), side: THREE.DoubleSide, roughness: 0.8 }));
  f.position.x = 0.7;
  const g = new THREE.Group();
  g.add(f);
  return g;
}

// ---------- остановка «АЯЛДАМА» ----------
export function makeBusStop() {
  const g = new THREE.Group();
  const frame = mat('stopFrame', { color: 0x48525e, roughness: 0.5, metalness: 0.5 });
  const glass = mat('stopGlass', { color: 0xaedcef, transparent: true, opacity: 0.35, roughness: 0.1 });
  const roof = mat('stopRoof', { color: 0x14a3c7, roughness: 0.5 });
  g.add(box(4.2, 0.15, 1.6, roof, 0, 2.55, 0));
  for (const x of [-2, 2]) g.add(box(0.08, 2.5, 0.08, frame, x, 1.25, -0.7));
  g.add(box(4, 2.2, 0.05, glass, 0, 1.25, -0.75));
  g.add(box(3, 0.08, 0.45, frame, 0, 0.5, -0.45));
  const sign = box(1.6, 0.4, 0.06, new THREE.MeshStandardMaterial({ map: signTex('АЯЛДАМА', '#0f5f8f'), emissive: 0x111111 }), 0, 2.85, 0.4);
  g.add(sign);
  return g;
}
