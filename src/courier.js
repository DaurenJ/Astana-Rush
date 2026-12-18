// Образ курьера: жёлтая термосумка-короб за спиной, голубая форма.
// Бренд «ЖЕТКІЗ» («Доставь») выдуманный.
import * as THREE from 'three';
import { bake } from './bake.js';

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
    g.fillText(COURIER.brand, 256, 345, 420);
  } else {
    ornamentBand(g, 24, 221, 464, 70, pal.gold);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return (texCache[key] = t);
}

// Мягкие углы: проекция крайних рядов вершин на скругление.
function padded(w,h,d,r){
  const geo=new THREE.BoxGeometry(w,h,d,4,4,4);
  const {position,normal}=geo.attributes;
  const point=new THREE.Vector3(), core=new THREE.Vector3();
  const limit=new THREE.Vector3(w/2-r,h/2-r,d/2-r);
  const min=limit.clone().negate();
  for(let i=0;i<position.count;i++){
    point.fromBufferAttribute(position,i);
    core.copy(point).clamp(min,limit);
    point.sub(core).normalize();
    normal.setXYZ(i,point.x,point.y,point.z);
    core.addScaledVector(point,r);
    position.setXYZ(i,core.x,core.y,core.z);
  }
  return geo;
}

// Все заказы одного цвета используют общие геометрию и материалы.
const packs=new Map();
export function makeBag(pal=BAGS[0]){
  if(packs.has(pal.bag)) return packs.get(pal.bag).clone();
  const g=new THREE.Group();
  g.userData.courierBag=true;
  const dark=new THREE.MeshStandardMaterial({color:0x192b40,roughness:.72});
  const cloth=new THREE.MeshStandardMaterial({color:pal.bag,roughness:.72});
  const silver=new THREE.MeshStandardMaterial({color:0xe1f3fa,roughness:.33,metalness:.22,emissive:0x364b58});
  function part(geo,mat,x,y,z){
    const mesh=new THREE.Mesh(geo,mat);
    mesh.position.set(x,y,z);
    g.add(mesh);
    return mesh;
  }
  part(padded(.42,.44,.30,.021),cloth,0,0,0).castShadow=true;
  part(padded(.436,.024,.316,.008),dark,0,.204,0);
  part(padded(.44,.043,.32,.014),cloth,0,.233,0);
  part(padded(.426,.03,.306,.009),dark,0,-.208,0);
  part(new THREE.TorusGeometry(.055,.011,6,16,Math.PI),dark,0,.252,0);
  const face=new THREE.MeshStandardMaterial({map:bagTexture(true,pal),roughness:.7});
  const side=new THREE.MeshStandardMaterial({map:bagTexture(false,pal),roughness:.73});
  part(new THREE.PlaneGeometry(.386,.377),face,0,0,.151);
  for(const s of [-1,1]){
    part(new THREE.PlaneGeometry(.264,.377),side,s*.211,0,0).rotation.y=s*Math.PI/2;
    part(padded(.05,.36,.04,.009),dark,s*.13,.02,-.157);
    part(padded(.021,.392,.017,.006),dark,s*.189,0,.149);
    part(padded(.043,.059,.018,.006),dark,s*.144,.17,.158);
    part(new THREE.BoxGeometry(.028,.015,.004),silver,s*.144,.169,.168);
    part(new THREE.BoxGeometry(.016,.075,.004),silver,s*.189,-.10,.159);
    part(new THREE.BoxGeometry(.004,.025,.244),silver,s*.214,-.115,0);
  }
  bake(g,{collapse:true});
  packs.set(pal.bag,g);
  return g.clone();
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
