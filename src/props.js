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

// ---------- городской автобус (как в Астане) ----------
// Три ливреи по фото: Yutong QAZTEHNA (чёрный/серый с зелёной полосой),
// IVECO (белый с зелёной полосой), Yutong голубой с казахским орнаментом.
const BUS_ROUTES = [['12', 'EXPO'], ['47', 'ХАН ШАТЫР'], ['51', 'ВОКЗАЛ'], ['503', 'АРНАУ ТК']];
const LIVERIES = {
  qaz:   { w: 0.45, body: '#2b2f34', skirt: '#b7bcc2', band: '#14181c', belt: '#1fa64a', roof: '#1fa64a', top: '#eef0f2',
           brand: 'YUTONG', logo: 'QAZTEHNA', logoCol: '#ffffff', front: '#c4c8cd' },
  iveco: { w: 0.30, body: '#f3f5f6', skirt: '#f3f5f6', band: '#1a2229', belt: '#22a447', roof: '#22a447', top: '#f3f5f6',
           brand: 'IVECO', logo: '', logoCol: '#22a447', front: '#f3f5f6' },
  blue:  { w: 0.25, body: '#3ba7de', skirt: '#eef3f6', band: '#173049', belt: null, roof: '#3ba7de', top: '#3ba7de',
           brand: 'YUTONG', logo: 'QAZTEHNA', logoCol: '#ffffff', front: '#eef3f6', ornament: true },
};
const BUS_L = 11, BUS_W = 2.5, BUS_Y0 = 0.32, BUS_Y1 = 3.2;   // кузов по высоте
const AXLES = [3.15, -2.55];                                  // z осей (перед — +Z)
const BUS_TEX = {};
const pickLivery = () => {
  let r = Math.random();
  for (const k in LIVERIES) { if ((r -= LIVERIES[k].w) < 0) return k; }
  return 'qaz';
};

// бок: canvas 1024×256 = 11 м × 2.88 м; frontLeft — перед автобуса слева на холсте
function busSide(key, frontLeft, doors) {
  const L = LIVERIES[key];
  const H = BUS_Y1 - BUS_Y0;
  return canvasTex(1024, 256, (c, w, h) => {
    const X = m => (frontLeft ? m : BUS_L - m) * w / BUS_L;      // m — метры от передка
    const Y = y => (BUS_Y1 - y) * h / H;                          // y — высота над землёй
    const rect = (m0, m1, y0, y1, col) => { c.fillStyle = col; const a = X(m0), b = X(m1); c.fillRect(Math.min(a, b), Y(y1), Math.abs(b - a), Y(y0) - Y(y1)); };
    c.fillStyle = L.body; c.fillRect(0, 0, w, h);
    rect(0, BUS_L, BUS_Y0, 0.78, L.skirt);                                // юбка
    rect(0, BUS_L, 1.22, 2.88, L.band);                                   // ленточное остекление
    for (let m = 1.6; m < BUS_L - 0.3; m += 1.45) rect(m, m + 0.07, 1.22, 2.88, '#3a454f');  // стойки
    if (L.belt) rect(0, BUS_L, 1.02, 1.22, L.belt);                       // зелёная полоса под окнами
    rect(0, BUS_L, 2.92, BUS_Y1, L.roof);                                 // полоса по крыше
    if (key === 'qaz') {                                                  // зелёный «росчерк» у передней двери
      c.fillStyle = L.belt; c.beginPath();
      c.moveTo(X(1.55), Y(1.22)); c.lineTo(X(1.85), Y(1.22)); c.lineTo(X(0.55), Y(0.35)); c.lineTo(X(0.2), Y(0.35)); c.fill();
    }
    if (key === 'iveco') {                                                // зелёная волна к носу
      c.fillStyle = L.belt; c.beginPath();
      c.moveTo(X(0), Y(2.92)); c.lineTo(X(3.2), Y(2.92)); c.lineTo(X(1.2), Y(2.6)); c.lineTo(X(0), Y(2.6)); c.fill();
    }
    if (L.ornament) {                                                     // казахский орнамент: ромбы
      for (let i = 0; i < 9; i++) {
        const m = 4.2 + i * 0.75, yc = 0.75 + (i % 2) * 0.22, r = 0.26 + (i % 3) * 0.05;
        c.strokeStyle = i % 2 ? '#f2c21b' : '#cfeefc'; c.lineWidth = 5;
        c.beginPath(); c.moveTo(X(m), Y(yc + r)); c.lineTo(X(m + r * 0.8), Y(yc)); c.lineTo(X(m), Y(yc - r)); c.lineTo(X(m - r * 0.8), Y(yc)); c.closePath(); c.stroke();
        c.fillStyle = i % 2 ? '#cfeefc' : '#f2c21b';
        const q = r * 0.4; c.beginPath(); c.moveTo(X(m), Y(yc + q)); c.lineTo(X(m + q * 0.8), Y(yc)); c.lineTo(X(m), Y(yc - q)); c.lineTo(X(m - q * 0.8), Y(yc)); c.fill();
      }
      c.fillStyle = '#1e6fae'; c.fillRect(0, Y(BUS_Y1), w, Y(2.95) - Y(BUS_Y1));
    }
    if (doors) {                                                          // двери (справа по ходу)
      for (const [m0, m1] of [[0.25, 1.45], [5.0, 6.3]]) {
        rect(m0, m1, BUS_Y0 + 0.05, 2.88, '#9aa3ab');
        rect(m0 + 0.06, (m0 + m1) / 2 - 0.02, BUS_Y0 + 0.12, 2.8, '#1c2630');
        rect((m0 + m1) / 2 + 0.02, m1 - 0.06, BUS_Y0 + 0.12, 2.8, '#1c2630');
      }
    }
    // колёсные арки
    c.fillStyle = '#121416';
    for (const z of AXLES) {
      const m = BUS_L / 2 - z;
      c.beginPath(); c.arc(X(m), Y(0.5), 0.62 * w / BUS_L, Math.PI, 0); c.lineTo(X(m) + 0.62 * w / BUS_L, h); c.lineTo(X(m) - 0.62 * w / BUS_L, h); c.fill();
    }
    // надписи (без зеркалирования)
    c.textBaseline = 'middle';
    if (L.logo) { c.fillStyle = L.logoCol; c.font = 'bold 26px sans-serif'; c.textAlign = 'center'; c.fillText(L.logo, X(3.4), Y(3.06) + (key === 'blue' ? 0 : 0)); }
    c.fillStyle = key === 'iveco' ? '#222' : '#fff'; c.font = 'bold 20px sans-serif'; c.textAlign = 'center';
    c.fillText('A ' + (100 + ((Math.random() * 899) | 0)), X(2.3), Y(2.72));
  });
}

// перёд: 2.5 × 2.88 м; большое тёмное стекло, табло маршрута, низ в цвет ливреи
function busFront(key, route) {
  const L = LIVERIES[key];
  return canvasTex(256, 296, (c, w, h) => {
    const Y = y => (BUS_Y1 - y) * h / (BUS_Y1 - BUS_Y0);
    c.fillStyle = L.front; c.fillRect(0, 0, w, h);
    c.fillStyle = key === 'iveco' ? L.belt : L.roof; c.fillRect(0, 0, w, Y(2.95));    // кромка крыши
    c.fillStyle = '#10151a'; c.fillRect(10, Y(2.95), w - 20, Y(0.98) - Y(2.95));      // лобовое стекло
    c.fillStyle = '#2a3540'; c.fillRect(w / 2 - 1, Y(2.55), 2, Y(0.98) - Y(2.55));     // стык стёкол
    // табло: номер + конечная, янтарные светодиоды
    c.fillStyle = '#050607'; c.fillRect(16, Y(2.9), w - 32, Y(2.58) - Y(2.9));
    c.fillStyle = '#ffae22'; c.textBaseline = 'middle'; c.textAlign = 'left';
    c.font = 'bold 24px monospace'; c.fillText(route[0], 24, Y(2.74));
    c.font = 'bold 15px monospace'; c.fillText(route[1], 24 + route[0].length * 15 + 8, Y(2.74));
    if (key === 'iveco') { c.fillStyle = L.belt; c.beginPath(); c.moveTo(0, Y(0.98)); c.lineTo(w, Y(0.98)); c.lineTo(w, Y(0.82)); c.quadraticCurveTo(w / 2, Y(0.6), 0, Y(0.82)); c.fill(); }
    if (key === 'qaz') { c.fillStyle = L.belt; c.beginPath(); c.moveTo(w - 30, Y(0.98)); c.lineTo(w - 4, Y(0.98)); c.lineTo(w - 4, Y(0.4)); c.fill(); }
    if (key === 'blue') { c.fillStyle = '#3ba7de'; c.fillRect(0, Y(2.95), 10, Y(0.98) - Y(2.95)); c.fillRect(w - 10, Y(2.95), 10, Y(0.98) - Y(2.95)); }
    c.fillStyle = '#1c1f23'; c.fillRect(64, Y(0.62), w - 128, Y(0.4) - Y(0.62));     // решётка / номер
    c.fillStyle = '#f4f4f4'; c.fillRect(96, Y(0.6), w - 192, Y(0.44) - Y(0.6));
    c.fillStyle = key === 'iveco' ? '#555' : '#e8eaec'; c.font = 'bold 15px sans-serif'; c.textAlign = 'center';
    c.fillText(L.brand, w / 2, Y(0.85));
  });
}

function busBack(key, route) {
  const L = LIVERIES[key];
  return canvasTex(256, 296, (c, w, h) => {
    const Y = y => (BUS_Y1 - y) * h / (BUS_Y1 - BUS_Y0);
    c.fillStyle = L.body; c.fillRect(0, 0, w, h);
    c.fillStyle = L.roof; c.fillRect(0, 0, w, Y(2.95));
    c.fillStyle = L.skirt; c.fillRect(0, Y(0.78), w, h);
    c.fillStyle = '#10151a'; c.fillRect(22, Y(2.85), w - 44, Y(1.95) - Y(2.85));     // заднее стекло
    c.fillStyle = '#050607'; c.fillRect(70, Y(2.82), w - 140, Y(2.6) - Y(2.82));       // номер маршрута
    c.fillStyle = '#ffae22'; c.font = 'bold 20px monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(route[0], w / 2, Y(2.71));
    if (L.belt) { c.fillStyle = L.belt; c.fillRect(0, Y(1.22), w, Y(1.02) - Y(1.22)); }
    c.fillStyle = '#1c1f23'; c.fillRect(48, Y(1.85), w - 96, Y(1.3) - Y(1.85));        // решётка мотора
    for (let i = 0; i < 6; i++) { c.fillStyle = '#33383e'; c.fillRect(54, Y(1.8) + i * 7, w - 108, 3); }
    c.fillStyle = '#f4f4f4'; c.fillRect(92, Y(0.66), w - 184, Y(0.5) - Y(0.66));
    c.fillStyle = key === 'iveco' ? '#555' : '#e8eaec'; c.font = 'bold 14px sans-serif';
    c.fillText(L.brand, w / 2, Y(0.95));
  });
}

function makeBus() {
  const g = new THREE.Group();
  const key = pickLivery(), L = LIVERIES[key];
  const ri = (Math.random() * BUS_ROUTES.length) | 0, route = BUS_ROUTES[ri];
  const tk = BUS_TEX[key] ||= {
    left: busSide(key, true, false),            // +X — слева по ходу, без дверей
    right: busSide(key, false, true),           // −X — справа по ходу, двери
    top: new THREE.MeshStandardMaterial({ color: L.top, roughness: 0.6 }),
  };
  const fb = BUS_TEX[key + ri] ||= { front: busFront(key, route), back: busBack(key, route) };
  const sm = t => new THREE.MeshStandardMaterial({ map: t, roughness: 0.45, metalness: 0.1 });
  tk.mats ||= [sm(tk.left), sm(tk.right), tk.top, tk.top];
  const mats = [...tk.mats, fb.fm ||= sm(fb.front), fb.bm ||= sm(fb.back)];
  const H = BUS_Y1 - BUS_Y0;
  const body = new THREE.Mesh(new THREE.BoxGeometry(BUS_W, H, BUS_L), mats);
  body.position.y = BUS_Y0 + H / 2;
  body.castShadow = true;
  g.add(body);
  // скруглённая кромка крыши и блок кондиционера / газовые баллоны
  g.add(box(BUS_W - 0.3, 0.12, BUS_L - 0.4, tk.top, 0, BUS_Y1 + 0.06));
  g.add(box(1.7, 0.32, 3.4, mat('busAC_' + key, { color: key === 'blue' ? 0x3ba7de : 0xe9ecef, roughness: 0.6 }), 0, BUS_Y1 + 0.26, -0.6));
  // свечение табло спереди
  const glow = mat('busGlow', { color: 0x221400, emissive: 0xffa21c, emissiveIntensity: 0.35, transparent: true, opacity: 0.35 });
  g.add(box(2.1, 0.28, 0.02, glow, 0, 2.74, BUS_L / 2 + 0.02));
  // фары и задние фонари
  for (const x of [-0.92, 0.92]) {
    g.add(box(0.42, 0.18, 0.06, headl(), x, 0.86, BUS_L / 2 + 0.02));
    g.add(box(0.2, 0.55, 0.06, taill(), x * 1.13, 1.0, -BUS_L / 2 - 0.02));
  }
  // зеркала-«уши», как у городских автобусов
  const mirM = mat('busMirror', { color: 0x15181b, roughness: 0.5 });
  for (const s of [-1, 1]) {
    g.add(box(0.05, 0.05, 0.5, mirM, s * 1.28, 2.95, BUS_L / 2 - 0.1));
    g.add(box(0.12, 0.42, 0.08, mirM, s * 1.3, 2.62, BUS_L / 2 + 0.16));
  }
  wheels(g, [-1.1, 1.1], AXLES, 0.5);
  g.userData.livery = key;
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
