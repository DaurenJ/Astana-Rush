// Гардероб курьера: образы меняют цвета свитера, воротника, штанов, обуви и добавляют
// головной убор или очки. Переодеться можно в магазине (купленные образы) или прямо на бегу —
// подобрав на дороге значок футболки, как в GTA Vice City (образ — до конца забега).
import * as THREE from 'three';

export const OUTFITS = [
  { id: 'courier', name: 'Курьер', price: 0 },
  { id: 'sport', name: 'Спортсмен', price: 20000, sweater: 0xd8262d, collar: 0xffffff, pants: 0xc21f26, shoes: 0xf4f4f4, hair: 0x1a1a1a },
  { id: 'summer', name: 'Летний', price: 25000, sweater: 0xffffff, collar: 0x2fb4e8, pants: 0xd9c39a, shoes: 0xf0a020, glasses: true },
  { id: 'night', name: 'Ночной', price: 30000, sweater: 0x1c1f26, collar: 0x39ff88, pants: 0x23262d, shoes: 0x39ff88, hat: 'cap', hatColor: 0x15171c },
  { id: 'winter', name: 'Зимний', price: 35000, sweater: 0xb3262e, collar: 0xf2f2f2, pants: 0x2b3442, shoes: 0x5a3a22, hat: 'ushanka', hatColor: 0x6b4a32 },
  { id: 'national', name: 'Ұлттық', price: 50000, sweater: 0x1d4f9c, collar: 0xf2c230, pants: 0xf4f1e8, shoes: 0x6b3e1e, hat: 'takiya', hatColor: 0x8a1c2b },
  { id: 'kosmos', name: 'Байқоңыр', price: 80000, sweater: 0xeef2f6, collar: 0xff7a1a, pants: 0xe4e9ee, shoes: 0x8c96a3, hat: 'cap', hatColor: 0xff7a1a },
  { id: 'ayaz', name: 'Аяз Ата', price: 40000, sweater: 0x1f5fbf, collar: 0xffffff, pants: 0xf2f4f7, shoes: 0x8a1c2b, hat: 'ushanka', hatColor: 0x1f5fbf, fur: 0xffffff },
  { id: 'gold', name: 'Золотой', price: 150000, sweater: 0xe0ac22, collar: 0xfff1a8, pants: 0xb88a16, shoes: 0xfff1a8, hat: 'cap', hatColor: 0xe0ac22, metal: true, glasses: true },
  { id:'esil', name:'Есіл', goal:'5 доставок', sweater:0x00b6bf, collar:0xffffff, pants:0x102953, shoes:0x40ffdf, hat:'cap', hatColor:0x00b6bf },
  { id:'tulpar', name:'Тұлпар', goal:'4 доставки подряд', sweater:0x7125bc, collar:0xffaf4f, pants:0x281443, shoes:0xff7936, glasses:true, hat:'cap', hatColor:0xff7936 },
  { id:'capital', name:'Астана', goal:'Уровень 10', sweater:0x082955, collar:0xffd45f, pants:0x091830, shoes:0xffcc43, hat:'takiya', hatColor:0x009eae, metal:true },
];
export const outfitById = (id) => OUTFITS.find((o) => o.id === id) || OUTFITS[0];
// цвета для кружков в магазине и для значка на дороге
export const swatch = (o) => [o.sweater ?? 0x1b9fd6, o.pants ?? 0x2d3a4f, o.shoes ?? 0xe8e8e8].map((c) => '#' + c.toString(16).padStart(6, '0'));

// ---------- головные уборы (размеры в метрах; кость головы в сантиметрах — масштаб снаружи) ----------
function makeHat(kind, color, metal, furColor = 0x8c6a4c) {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color, roughness: metal ? 0.3 : 0.75, metalness: metal ? 0.8 : 0 });
  if (kind === 'cap') {
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.108, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), m);
    crown.scale.set(1, 0.8, 1.08);
    const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.012, 16, 1, false, -Math.PI / 2, Math.PI), m);
    visor.scale.set(1, 1, 1.25); visor.position.set(0, 0.004, 0.07);
    g.add(crown, visor);
  } else if (kind === 'ushanka') {
    const fur = new THREE.MeshStandardMaterial({ color: furColor, roughness: 1 });
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.115, 0.1, 16), m); top.position.y = 0.04;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.03, 8, 20), fur); band.rotation.x = Math.PI / 2;
    const flapL = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.1, 0.08), fur); flapL.position.set(-0.12, -0.05, 0);
    const flapR = flapL.clone(); flapR.position.x = 0.12;
    g.add(top, band, flapL, flapR);
  } else if (kind === 'takiya') {
    // тақия — круглая шапочка с узором-полосой
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.07, 18), m); cap.position.y = 0.02;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.012, 6, 20), new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.4, metalness: 0.5 }));
    rim.rotation.x = Math.PI / 2; rim.position.y = -0.01;
    const top = new THREE.Mesh(new THREE.CircleGeometry(0.095, 18), new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.5, metalness: 0.4 }));
    top.rotation.x = -Math.PI / 2; top.position.y = 0.056; top.scale.setScalar(0.55);
    g.add(cap, rim, top);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
function makeGlasses() {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: 0x0d0f14, roughness: 0.15, metalness: 0.6 });
  for (const sx of [-1, 1]) {
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.032, 0.01), m);
    lens.position.set(sx * 0.036, 0, 0); g.add(lens);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.006, 0.006), m); g.add(bridge);
  return g;
}

// Запоминает исходные материалы модели и находит кость головы
export function prepareOutfits(model) {
  const parts = {};
  let head = null;
  model.traverse((o) => {
    if (o.isBone && !head && /Head$/.test(o.name)) head = o;
    if (!o.isMesh) return;
    const k = /Sweater/i.test(o.name) ? 'sweater' : /Collar/i.test(o.name) ? 'collar' : /Pants/i.test(o.name) ? 'pants'
      : /Shoes/i.test(o.name) ? 'shoes' : /Hair/i.test(o.name) ? 'hair' : null;
    if (k) parts[k] = { mesh: o, orig: o.material };
  });
  const ws = new THREE.Vector3();
  if (head) { model.updateMatrixWorld(true); head.getWorldScale(ws); }
  return { parts, head, k: head ? 1 / ws.x : 1, extras: [] };
}

// Надеть образ: цвета частей + головной убор/очки
export function applyOutfit(rig, o) {
  if (!rig) return;
  for (const [k, p] of Object.entries(rig.parts)) {
    const c = o[k];
    if (c === undefined) { p.mesh.material = p.orig; continue; }
    const m = p.orig.clone();
    m.map = null;                         // ровный цвет, складки — от карты нормалей
    m.color = new THREE.Color(c);
    m.roughness = o.metal ? 0.35 : 0.85;
    m.metalness = o.metal && k !== 'hair' ? 0.7 : 0;
    p.mesh.material = m;
  }
  for (const e of rig.extras) e.removeFromParent();
  rig.extras = [];
  if (!rig.head) return;
  if (o.hat) {
    const hat = makeHat(o.hat, o.hatColor ?? 0x222222, o.metal, o.fur);
    hat.scale.setScalar(rig.k);
    hat.position.set(0, (o.hat === 'ushanka' ? 0.15 : 0.158) * rig.k, 0.012 * rig.k);
    rig.head.add(hat); rig.extras.push(hat);
  }
  if (o.glasses) {
    const gl = makeGlasses();
    gl.scale.setScalar(rig.k);
    gl.position.set(0, 0.078 * rig.k, 0.122 * rig.k);
    rig.head.add(gl); rig.extras.push(gl);
  }
}

// значок на дороге — футболка, как в GTA Vice City
export function makeOutfitPickup() {
  const g = new THREE.Group();
  const spin = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(-0.22, 0.3); s.lineTo(-0.08, 0.3); s.quadraticCurveTo(0, 0.22, 0.08, 0.3); s.lineTo(0.22, 0.3);
  s.lineTo(0.42, 0.14); s.lineTo(0.32, 0.02); s.lineTo(0.22, 0.1); s.lineTo(0.22, -0.32); s.lineTo(-0.22, -0.32);
  s.lineTo(-0.22, 0.1); s.lineTo(-0.32, 0.02); s.lineTo(-0.42, 0.14); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
  geo.translate(0, 0, -0.035);
  const mat = new THREE.MeshStandardMaterial({ color: 0xff4fa3, roughness: 0.5, emissive: 0x551133 });
  const shirt = new THREE.Mesh(geo, mat);
  shirt.castShadow = true;
  spin.add(shirt);
  spin.scale.setScalar(1.25);
  g.add(spin);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.05, 8, 32), new THREE.MeshBasicMaterial({ color: 0xff7ac0 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.08;
  g.add(ring);
  g.userData.spin = spin;
  g.userData.tint = mat;
  return g;
}
