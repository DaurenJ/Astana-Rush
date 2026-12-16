// Деревья и кусты, которые сажают на улицах Астаны: берёза повислая,
// вяз мелколистный, голубая ель, сосна обыкновенная, тополь, липа;
// у бордюра — подстриженные кусты (спирея, кизильник).
import * as THREE from 'three';
import { bake, toFloat } from './bake.js';

// модели из Blender (assets/trees.glb, tools/blender/trees.py): порода → варианты → части по материалам
const GLB = {};
export function setTreeModels(gltf) {
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    let p = o; while (p.parent && !/^[a-z]+_\d+$/.test(p.name)) p = p.parent;
    const m = /^([a-z]+)_(\d+)$/.exec(p.name);
    if (!m) return;
    const g = toFloat(o.geometry.clone());
    g.applyMatrix4(o.matrixWorld);
    ((GLB[m[1]] ||= {})[m[2]] ||= []).push({ geo: g, mat: o.material.name });
  });
}
const LEAF_OPTS = { roughness: 0.85, vertexColors: true };   // тень кроны записана в цвет вершин
function glbTree(species, trunkOpts, leafOpts) {
  const vars = GLB[species];
  if (!vars) return null;
  const parts = Object.values(vars)[(Math.random() * Object.keys(vars).length) | 0];
  const g = new THREE.Group();
  for (const { geo, mat: key } of parts) {
    const leaf = !/Trunk$|^birch$|^whitewash$|^stake$/.test(key);
    const m = mat(key, leaf ? { ...LEAF_OPTS, ...leafOpts } : key === 'whitewash' ? { color: 0xeeeee8, roughness: 0.95 } : key === 'stake' ? { color: 0x9e7a4c } : trunkOpts);
    if (leaf && !m.vertexColors) { m.vertexColors = true; m.flatShading = false; m.needsUpdate = true; }
    g.add(mesh(geo, m, 0, 0, 0, leaf));
  }
  return g;
}

const rnd = (a, b) => a + Math.random() * (b - a);
const M = {};
const mat = (key, opts) => (M[key] ||= new THREE.MeshStandardMaterial({ roughness: 0.9, ...opts }));
const mesh = (geo, m, x = 0, y = 0, z = 0, shadow = false) => {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = shadow;
  return o;
};
// «облако» листвы: смятый икосаэдр, чтобы крона не была гладким шаром
function blob(r, m, detail = 1) {
  const geo = new THREE.IcosahedronGeometry(r, detail);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 1 + (Math.sin(p.getX(i) * 7.1 + p.getY(i) * 3.3) + Math.cos(p.getZ(i) * 5.7)) * 0.07;
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, m);
}

// белая кора берёзы с чёрными чёрточками
let birchTex = null;
function birchBark() {
  if (birchTex) return birchTex;
  const c = document.createElement('canvas');
  c.width = 64; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#f1efe8'; g.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 46; i++) {
    g.fillStyle = `rgba(30,30,30,${0.6 + Math.random() * 0.4})`;
    g.fillRect(Math.random() * 64, Math.random() * 256, 6 + Math.random() * 18, 2 + Math.random() * 3);
  }
  birchTex = new THREE.CanvasTexture(c);
  birchTex.colorSpace = THREE.SRGBColorSpace;
  birchTex.wrapS = birchTex.wrapT = THREE.RepeatWrapping;
  return birchTex;
}

// ---------- породы ----------
function birch() {
  const t = glbTree('birch', { map: birchBark() }, { color: 0x8cc152 }); if (t) return t;
  const g = new THREE.Group();
  const bark = mat('birch', { map: birchBark() });
  const h = rnd(4.2, 5.2);
  g.add(mesh(new THREE.CylinderGeometry(0.07, 0.12, h, 7), bark, 0, h / 2));
  const leaf = mat('birchLeaf', { color: 0x8cc152, flatShading: true });
  // лёгкая, «плакучая», вытянутая крона из нескольких облачков
  for (let i = 0; i < 5; i++) {
    const b = blob(rnd(0.6, 0.85), leaf, 0);
    b.position.set(rnd(-0.5, 0.5), h - 0.4 - i * 0.55, rnd(-0.5, 0.5));
    b.scale.set(1, 1.35, 1);
    b.castShadow = true;
    g.add(b);
  }
  return g;
}

function elm() { // вяз мелколистный: плотная округлая тёмная крона
  const t = glbTree('elm', { color: 0x5e4a3a }, { color: 0x3f7f35 }); if (t) return t;
  const g = new THREE.Group();
  const trunk = mat('elmTrunk', { color: 0x5e4a3a });
  g.add(mesh(new THREE.CylinderGeometry(0.11, 0.17, 2.3, 7), trunk, 0, 1.15));
  const leaf = mat('elmLeaf', { color: 0x3f7f35, flatShading: true });
  for (const [x, y, z, r] of [[0, 3.1, 0, 1.25], [0.6, 2.8, 0.3, 0.9], [-0.6, 2.85, -0.2, 0.95], [0.1, 3.6, -0.3, 0.8]]) {
    const b = blob(r, leaf, 0);
    b.position.set(x, y, z);
    b.castShadow = true;
    g.add(b);
  }
  return g;
}

function blueSpruce() { // голубая ель: ярусы конусов
  const t = glbTree('spruce', { color: 0x4a3426 }, { color: 0x5f8f86 }); if (t) return t;
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.8, 6), mat('spruceTrunk', { color: 0x4a3426 }), 0, 0.4));
  const needle = mat('spruce', { color: 0x5f8f86, flatShading: true, roughness: 0.8 });
  const h = rnd(3.6, 4.8);
  for (let i = 0; i < 4; i++) {
    const r = 1.15 - i * 0.24, ch = h * 0.42;
    g.add(mesh(new THREE.ConeGeometry(r, ch, 8), needle, 0, 0.6 + i * h * 0.2 + ch / 2, 0, true));
  }
  return g;
}

function pine() { // сосна: высокий рыжеватый ствол, «шапки» хвои наверху
  const t = glbTree('pine', { color: 0xa0603a }, { color: 0x2f5e3a }); if (t) return t;
  const g = new THREE.Group();
  const h = rnd(5.5, 6.8);
  g.add(mesh(new THREE.CylinderGeometry(0.1, 0.16, h, 7), mat('pineTrunk', { color: 0xa0603a }), 0, h / 2));
  const needle = mat('pine', { color: 0x2f5e3a, flatShading: true });
  for (const [x, y, z, r] of [[0, h, 0, 0.95], [0.7, h - 0.7, 0.2, 0.7], [-0.6, h - 1.1, -0.3, 0.65]]) {
    const b = blob(r, needle, 0);
    b.position.set(x, y, z);
    b.scale.set(1.25, 0.6, 1.25);
    b.castShadow = true;
    g.add(b);
  }
  return g;
}

function poplar() { // тополь: высокая узкая крона
  const t = glbTree('poplar', { color: 0x8a8070 }, { color: 0x5c9a3c }); if (t) return t;
  const g = new THREE.Group();
  const h = rnd(6.5, 8);
  g.add(mesh(new THREE.CylinderGeometry(0.1, 0.16, 1.6, 7), mat('poplarTrunk', { color: 0x8a8070 }), 0, 0.8));
  const b = blob(1, mat('poplar', { color: 0x5c9a3c, flatShading: true }), 1);
  b.scale.set(0.95, h / 2.2, 0.95);
  b.position.y = 1.2 + h / 2.2;
  b.castShadow = true;
  g.add(b);
  return g;
}

function linden() { // липа / ясень: правильная округлая крона
  const t = glbTree('linden', { color: 0x6b5644 }, { color: 0x6aaa3f }); if (t) return t;
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.1, 0.15, 2.2, 7), mat('lindenTrunk', { color: 0x6b5644 }), 0, 1.1));
  const b = blob(1.45, mat('linden', { color: 0x6aaa3f, flatShading: true }), 1);
  b.position.y = 3.3;
  b.scale.set(1, 1.1, 1);
  b.castShadow = true;
  g.add(b);
  return g;
}

// породы Астаны: голубые ели и сосны, тополя, ивы, вязы, берёзы, лох; много молодых деревьев на опорах
function willow() { return glbTree('willow', { color: 0x66543f }, { color: 0x8cb84c }) || elm(); }
function oleaster() { return glbTree('oleaster', { color: 0x5c4c40 }, { color: 0x9eae93 }) || elm(); }
function young() { return glbTree('young', { color: 0x735c47 }, { color: 0x78b347 }) || linden(); }
const SPECIES = [[blueSpruce, 17], [young, 15], [elm, 13], [birch, 12], [pine, 11], [poplar, 10], [willow, 8], [oleaster, 7], [linden, 7]];

// Ячейка для одного дерева: внутри по экземпляру каждой породы,
// при каждом повторе показывается случайная — без создания новых мешей.
export function makeTreeSlot() {
  const g = new THREE.Group();
  const variants = SPECIES.map(([f, w]) => { const t = bake(f()); t.visible = false; t.userData.w = w; g.add(t); return t; });
  // подстриженный куст у основания (не у всех)
  const shrub = blob(0.55, mat('shrub', { color: 0x4d8f3c, flatShading: true }), 1);
  shrub.scale.set(1.4, 0.6, 1);
  shrub.position.set(0, 0.32, rnd(2.5, 4));
  g.add(shrub);
  g.userData.shuffle = () => {
    let t = Math.random() * 100;
    let pick = variants[0];
    for (const v of variants) { if ((t -= v.userData.w) <= 0) { pick = v; break; } }
    for (const v of variants) v.visible = v === pick;
    pick.rotation.y = Math.random() * Math.PI * 2;
    pick.scale.setScalar(rnd(0.85, 1.12));
    shrub.visible = Math.random() < 0.5;
  };
  g.userData.shuffle();
  return g;
}

// зима: кроны и хвоя под снегом (цвет листвы смешивается с белым)
const LEAVES = ['birchLeaf', 'elmLeaf', 'linden', 'pine', 'poplar', 'shrub', 'spruce', 'willow', 'oleaster', 'young'];
export function setTreesWinter(on) {
  for (const k of Object.keys(M)) {
    if (!LEAVES.includes(k)) continue;
    const m = M[k];
    m.userData.base ||= m.color.clone();
    m.color.copy(m.userData.base);
    if (on) m.color.lerp(new THREE.Color(0xf4f7fa), 0.62);
  }
}
