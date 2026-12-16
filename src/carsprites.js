// Рисованные машины из 8 ракурсов (assets/car_sedan8.webp): игра смотрит, под каким углом камера
// видит машину, и показывает нужный рисунок. Кузов перекрашивается в разные цвета, стёкла,
// фары и колёса остаются как на рисунке. Пока картинка не загрузилась — машины объёмные (props.js).
import * as THREE from 'three';

// ракурсы на атласе 2048×177, по порядку: сзади, сзади-слева, слева, спереди-слева, спереди,
// спереди-справа, справа, сзади-справа («слева» — левый бок машины, если смотреть по её ходу)
const RECTS = [[0, 12, 189, 176], [191, 10, 473, 176], [475, 45, 779, 176], [781, 13, 1026, 176], [1028, 1, 1230, 176],
  [1232, 5, 1483, 176], [1485, 43, 1790, 176], [1792, 5, 2043, 176]];
const AW = 2048, AH = 177;
// ширина каждого ракурса в метрах (на картинке ракурсы нарисованы в разном масштабе): сзади/спереди ~2 м с зеркалами,
// сбоку — длина машины 4.45 м, в три четверти — около 4.2 м
const WIDTH = [2.05, 4.2, 4.45, 4.2, 2.05, 4.2, 4.45, 4.2];
// цвета кузова (как на улицах Астаны: больше всего белых, чёрных и серебристых) и вес
const COLORS = [[null, 30], [0x2a2d33, 20], [0xb4bac2, 18], [0xd8ccb0, 8], [0x2e4a72, 8], [0x7a1f26, 6], [0xf2c21c, 10]];
let mats = null, geos = null, shadowMat = null;
const LIVE = new Set();

export async function loadCarSprites(url) {
  const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
  const base = document.createElement('canvas'); base.width = AW; base.height = AH;
  const bx = base.getContext('2d'); bx.drawImage(img, 0, 0);
  const src = bx.getImageData(0, 0, AW, AH);
  mats = COLORS.map(([col]) => {
    const c = document.createElement('canvas'); c.width = AW; c.height = AH;
    const x = c.getContext('2d');
    if (col === null) x.drawImage(img, 0, 0);
    else {
      const d = new ImageData(new Uint8ClampedArray(src.data), AW, AH), p = d.data;
      const tr = (col >> 16) & 255, tg = (col >> 8) & 255, tb = col & 255;
      for (let i = 0; i < p.length; i += 4) {
        if (p[i + 3] < 10) continue;
        const r = p[i], g = p[i + 1], b = p[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        if (mx - mn < 30 && mx > 140) {          // белый/серый кузов: перекрашиваем, сохраняя светотень
          const L = mx / 255, k = 0.25 + 0.85 * L;
          p[i] = Math.min(255, tr * k); p[i + 1] = Math.min(255, tg * k); p[i + 2] = Math.min(255, tb * k);
        }
      }
      x.putImageData(d, 0, 0);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6 });
  });
  geos = RECTS.map(([x0, y0, x1, y1], i) => {
    const w = WIDTH[i], h = w * (y1 - y0) / (x1 - x0);
    const g = new THREE.PlaneGeometry(w, h);
    g.translate(0, h / 2 - 0.02, 0);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) ? x1 : x0) / AW, 1 - (uv.getY(i) ? y0 : y1) / AH);
    return g;
  });
  const c = document.createElement('canvas'); c.width = 32; c.height = 64;
  const x = c.getContext('2d'), gr = x.createRadialGradient(16, 32, 2, 16, 32, 30);
  gr.addColorStop(0, 'rgba(0,0,0,0.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 32, 64);
  shadowMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false });
}
export const carSpritesReady = () => !!mats;

export function makeSpriteCar() {
  if (!mats) return null;
  let r = Math.random() * COLORS.reduce((a, c) => a + c[1], 0), ci = 0;
  for (; ci < COLORS.length - 1; ci++) if ((r -= COLORS[ci][1]) <= 0) break;
  const g = new THREE.Group();
  const m = new THREE.Mesh(geos[0], mats[ci]);
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 5.0), shadowMat);
  sh.rotation.x = -Math.PI / 2; sh.position.y = 0.03;
  m.userData.keep = sh.userData.keep = true;      // не сливать при «запекании»
  g.add(sh, m);
  g.userData.sprite = m;
  LIVE.add(g);
  return g;
}

// каждый кадр: выбрать ракурс и развернуть рисунок к камере
const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const VIEW = { 0: 4, 1: 3, 2: 2, 3: 1, 4: 0, '-4': 0, '-3': 7, '-2': 6, '-1': 5 };
export function updateCarSprites(camera) {
  if (!mats) return;
  for (const g of LIVE) {
    if (!g.parent || !g.visible) continue;
    g.getWorldPosition(_p);
    g.getWorldQuaternion(_q);
    const yaw = _e.setFromQuaternion(_q, 'YXZ').y;
    const dx = camera.position.x - _p.x, dz = camera.position.z - _p.z;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const lx = dx * c - dz * s, lz = dx * s + dz * c;        // камера в осях машины (+Z — перёд, +X — левый бок)
    const k = Math.round(Math.atan2(lx, lz) / (Math.PI / 4));
    const m = g.userData.sprite;
    m.geometry = geos[VIEW[k]];
    m.rotation.y = Math.atan2(dx, dz) - yaw;                   // плоскость — к камере
  }
}
