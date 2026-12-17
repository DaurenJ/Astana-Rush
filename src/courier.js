// Образ курьера: жёлтая термосумка-короб за спиной, голубая форма.
// Бренд «ЖЕТКІЗ» («Доставь») выдуманный.
import * as THREE from 'three';

export const COURIER = {
  uniform: 0x1b9fd6,   // цвет свитера (форма)
  brand: 'ЖЕТКІЗ',
};

// Сумки заказов: после каждой доставки курьер получает следующую по списку.
// bag — цвет короба, gold — узор и солнце, text — надпись
export const BAGS = [
  { name: 'жёлтая', bag: '#f6c21c', gold: '#1593cf', text: '#0d3a63' },
  { name: 'красная', bag: '#e0453a', gold: '#ffd34d', text: '#ffffff' },
  { name: 'зелёная', bag: '#2fae68', gold: '#fff3b0', text: '#ffffff' },
  { name: 'фиолетовая', bag: '#8a5ad6', gold: '#ffd34d', text: '#ffffff' },
  { name: 'оранжевая', bag: '#ff8a1e', gold: '#ffffff', text: '#5a2a00' },
  { name: 'голубая', bag: '#19a6dc', gold: '#f2c230', text: '#ffffff' },
];

// Узор «қошқар мүйіз» (бараний рог) — упрощённый завиток, рисуем полосой
function ornamentBand(g, x, y, w, h, color) {
  g.save();
  g.strokeStyle = color;
  g.lineWidth = h * 0.13;
  g.lineCap = 'round';
  const n = Math.max(2, Math.round(w / (h * 1.6)));
  const step = w / n;
  for (let i = 0; i < n; i++) {
    const cx = x + step * (i + 0.5), cy = y + h / 2, r = h * 0.3;
    // два рога, закрученные наружу
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(cx, cy + r * 0.9);
      g.bezierCurveTo(cx, cy - r * 0.2, cx + s * r * 0.2, cy - r * 1.1, cx + s * r * 0.9, cy - r * 0.9);
      g.bezierCurveTo(cx + s * r * 1.6, cy - r * 0.6, cx + s * r * 1.3, cy + r * 0.4, cx + s * r * 0.75, cy + r * 0.15);
      g.stroke();
    }
  }
  g.restore();
}

const texCache = {};
function bagTexture(front, pal) {
  const key = pal.bag + front;
  if (texCache[key]) return texCache[key];
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = pal.bag;
  g.fillRect(0, 0, 512, 512);
  // лёгкий объём: светлее сверху
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, 'rgba(255,255,255,0.18)');
  gr.addColorStop(1, 'rgba(0,0,0,0.18)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 512, 512);
  // окантовка
  g.strokeStyle = 'rgba(120,80,0,0.45)';
  g.lineWidth = 14;
  g.strokeRect(7, 7, 498, 498);
  if (front) {
    // золотые полосы орнамента сверху и снизу
    ornamentBand(g, 24, 30, 464, 70, pal.gold);
    ornamentBand(g, 24, 412, 464, 70, pal.gold);
    // солнце с лучами — как на флаге
    g.save();
    g.translate(256, 215);
    g.fillStyle = pal.gold;
    for (let i = 0; i < 24; i++) {
      g.rotate(Math.PI / 12);
      g.beginPath();
      g.moveTo(-7, 52); g.lineTo(0, 78); g.lineTo(7, 52);
      g.fill();
    }
    g.beginPath(); g.arc(0, 0, 44, 0, 7); g.fill();
    g.restore();
    // надпись
    g.fillStyle = pal.text;
    g.font = '900 76px system-ui, "Segoe UI", Roboto, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = pal.text === '#ffffff' ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.5)';
    g.shadowBlur = 4;
    g.fillText(COURIER.brand, 256, 345);
  } else {
    ornamentBand(g, 24, 221, 464, 70, pal.gold);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return (texCache[key] = t);
}

// Короб 42×44×30 см с крышкой и лямками
export function makeBag(pal = BAGS[0]) {
  const back = new THREE.MeshStandardMaterial({ map: bagTexture(true, pal), roughness: 0.6 });
  const side = new THREE.MeshStandardMaterial({ map: bagTexture(false, pal), roughness: 0.6 });
  const plain = new THREE.MeshStandardMaterial({ color: pal.bag, roughness: 0.6 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1d2a36, roughness: 0.8 });
  const g = new THREE.Group();
  // порядок граней BoxGeometry: +x, -x, +y, -y, +z, -z. Спина персонажа и надпись — +z (к камере)
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.3), [side, side, plain, plain, back, plain]);
  box.castShadow = true;
  g.add(box);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.035, 0.32), plain);
  lid.position.y = 0.23;
  g.add(lid);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 12, Math.PI), dark);
  handle.position.y = 0.25;
  g.add(handle);
  for (const s of [-1, 1]) { // лямки, уходящие на плечи
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.02), dark);
    strap.position.set(s * 0.13, 0.02, -0.16);
    g.add(strap);
  }
  return g;
}

// Переодеть модель Mixamo в курьера
export function dressCourier(model) {
  let spine = null;
  model.traverse((o) => {
    if (o.isBone && !spine && /Spine2$/.test(o.name)) spine = o;
    if (o.isMesh && /Sweater/i.test(o.name)) {
      // свитер — ровный цвет формы, складки остаются за счёт карты нормалей
      const m = o.material.clone();
      m.map = null;
      m.color = new THREE.Color(COURIER.uniform);
      m.roughness = 0.85;
      o.material = m;
    }
  });
  if (!spine) return null;
  for (const c of [...spine.children]) if (c.userData.courierBag) c.removeFromParent();
  model.updateMatrixWorld(true);
  const bag = makeBag();
  bag.userData.courierBag = true;
  // кость в сантиметрах внутри уменьшенной модели — компенсируем масштаб
  const ws = new THREE.Vector3();
  spine.getWorldScale(ws);
  bag.scale.setScalar(1 / ws.x);
  spine.add(bag);
  return { bag, spine, scale: 1 / ws.x };
}
