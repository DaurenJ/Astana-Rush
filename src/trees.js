// Деревья и кусты, которые сажают на улицах Астаны: берёза повислая,
// вяз мелколистный, голубая ель, сосна обыкновенная, тополь, липа;
// у бордюра — подстриженные кусты (спирея, кизильник).
import * as THREE from 'three';
import { bake, toFloat } from './bake.js';
import { leafTree, setFloraSeason, firTree } from './flora.js';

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

// Низ куста в тени, верх на солнце: цвет вершин, без лишних проходов.
function shadeByHeight(geo) {
  const p = geo.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const k = 0.68 + 0.42 * Math.min(1, Math.max(0, p.getY(i) / 1.1 + 0.5));
    c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = k;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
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
// больше всего — ели и сосны (смотрятся лучше всего), деревьев с круглыми кронами — немного
// ---------- деревья из Meshy: голубая ель, сосна, тополь, берёза, вяз (+ голое дерево для зимы) ----------
// у каждой породы один общий материал (M['mx_…']) и общая геометрия — деревьев на экране много
// Снег ложится на обращённые вверх ветви. Сезон меняет один параметр
// существующего материала, без дублирования крон или дополнительных проходов.
const snowAmount={value:0};
function snowOnBranches(shader){
  shader.uniforms.parkSnow=snowAmount;
  shader.fragmentShader='uniform float parkSnow;\n'+shader.fragmentShader.replace(
    '#include <normal_fragment_begin>',
    `#include <normal_fragment_begin>
    float branchTop = dot(normal, viewMatrix[1].xyz);
    float frost = parkSnow * smoothstep(0.12,0.83,branchTop);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.79,0.88,0.98), frost*0.88);`);
}
const MX = {};
const MX_H = { spruce: 6.8, pine: 10.5, poplar: 11.5, birch: 9.5, elm: 8, bare: 8.5 };
export function setMeshyTrees(models) {
  for (const [k, scene] of Object.entries(models)) {
    const box = new THREE.Box3().setFromObject(scene), size = box.getSize(new THREE.Vector3());
    const parts = [];
    scene.updateMatrixWorld(true);
    scene.traverse((o) => {
      if (!o.isMesh) return;
      const g = toFloat(o.geometry.clone());               // распаковать сжатые координаты перед пересчётом
      g.applyMatrix4(o.matrixWorld);
      g.translate(-(box.min.x + size.x / 2), -box.min.y, -(box.min.z + size.z / 2));
      g.scale(1 / size.y, 1 / size.y, 1 / size.y);          // высота 1 — масштаб задаём при посадке
      const m = (M['mx_' + k] ||= o.material);
      m.roughness = 0.9; m.metalness = 0;
      if (k === 'spruce') m.color.setScalar(1.25);           // голубая ель — светлее, серебристее
      if (k==='spruce'||k==='pine') m.onBeforeCompile=snowOnBranches;
      if (k === 'bare') m.visible = false;                 // голое дерево видно только зимой
      g.userData.batch = true;                             // одинаковые деревья рисуются пачкой, см. batcher.js
      parts.push(g);
    });
    MX[k] = parts;
  }
}
function mxTree(k, deciduous) {
  if (!MX[k]) return null;
  const g = new THREE.Group();
  const h = MX_H[k] * rnd(0.85, 1.15);
  const add = (key, hh) => { for (const geo of MX[key]) { const o = new THREE.Mesh(geo, M['mx_' + key]); o.scale.setScalar(hh); o.castShadow = true; g.add(o); } };
  add(k, h);
  if (deciduous && MX.bare) add('bare', h * 0.95);       // зимой вместо листвы — голые ветки
  g.userData.noBake = true;
  return g;
}
// лиственные с живой листвой (flora.js) и голубые ели — как на концептах
const MX_SPECIES = [[() => firTree(true, rnd(5.6, 7.8)), 9], [() => firTree(false, rnd(6.4, 9)), 7], [() => leafTree('leaf', 0), 26], [() => leafTree('leaf', 1), 18], [() => leafTree('bloom', 1), 26], [() => leafTree('birch', 2), 16]];

const SPECIES = [[blueSpruce, 42], [pine, 20], [poplar, 10], [birch, 9], [willow, 6], [young, 5], [elm, 4], [linden, 2], [oleaster, 2]];

// Ячейка для одного дерева: внутри по экземпляру каждой породы,
// при каждом повторе показывается случайная — без создания новых мешей.
// ---------- рисованные деревья: «картонки» из assets/trees2d.webp, всегда повёрнуты к камере ----------
// прямоугольники на исходной картинке 1536×1024: [x0, y0, x1, y1, высота в метрах, вес]
const BB_TREES = [
  [51, 12, 264, 558, 8.2, 12],    // тополь
  [286, 76, 622, 557, 6.0, 13],   // вяз
  [635, 30, 909, 558, 6.6, 14],   // берёза
  [905, 70, 1242, 560, 6.4, 11],  // липа
  [1246, 76, 1518, 564, 6.2, 15], // голубая ель
  [15, 573, 298, 995, 5.2, 12],   // ель
  [322, 596, 626, 979, 6.8, 10],  // сосна
];
const BB_BUSH = [[648, 741, 931, 989, 1.3], [959, 743, 1227, 990, 1.5], [1253, 791, 1522, 982, 1.1]];   // кусты, сирень
let bbMat = null, bbGeo = null, bbShadow = null;
const BB_LIVE = new Set();   // ячейки с картонками — их поворачиваем к камере
export function setTreeBillboards(tex) {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  bbMat = M.bbTree = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 1, metalness: 0 });
  const geo = ([x0, y0, x1, y1, h]) => {
    const w = h * (x1 - x0) / (y1 - y0);
    const g = new THREE.PlaneGeometry(w, h);
    g.translate(0, h / 2 - h * 0.012, 0);     // низ ствола — на земле
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) ? x1 : x0) / 1536, 1 - (uv.getY(i) ? y0 : y1) / 1024);
    return g;
  };
  bbGeo = { trees: BB_TREES.map(geo), bush: BB_BUSH.map(geo) };
  // мягкая тень под деревом — плоское пятно (картонка сама тень не отбрасывает)
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(0,0,0,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  bbShadow = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false });
}
function bbSlot() {
  const g = new THREE.Group();
  const tree = new THREE.Mesh(bbGeo.trees[0], bbMat), bush = new THREE.Mesh(bbGeo.bush[0], bbMat);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), bbShadow);
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.03;
  for (const o of [tree, bush, shadow]) { o.userData.keep = true; g.add(o); }
  bush.position.set(rnd(-0.6, 0.6), 0, rnd(2.2, 3.6));
  g.userData.shuffle = () => {
    let t = Math.random() * BB_TREES.reduce((a, b) => a + b[5], 0), i = 0;
    for (; i < BB_TREES.length - 1; i++) if ((t -= BB_TREES[i][5]) <= 0) break;
    tree.geometry = bbGeo.trees[i];
    const k = rnd(0.85, 1.12);
    tree.scale.set(Math.random() < 0.5 ? -k : k, k, k);    // зеркалим половину — меньше повторов
    shadow.scale.setScalar(k * (BB_TREES[i][4] > 7 ? 0.7 : 1));
    bush.visible = Math.random() < 0.45;
    bush.geometry = bbGeo.bush[(Math.random() * BB_BUSH.length) | 0];
  };
  g.userData.bb = [tree, bush];
  g.userData.shuffle();
  BB_LIVE.add(g);
  return g;
}
// поворот картонок к камере (только вокруг вертикали)
const _p = new THREE.Vector3();
export function updateTreeBillboards(camera) {
  if (!bbMat) return;
  for (const g of BB_LIVE) {
    if (!g.visible || !g.parent) continue;
    g.getWorldPosition(_p);
    const a = Math.atan2(camera.position.x - _p.x, camera.position.z - _p.z);
    for (const o of g.userData.bb) o.rotation.y = a;
  }
}

let shrubGeo = null;
export function makeTreeSlot() {
  if (bbMat) return bbSlot();
  const g = new THREE.Group();
  // если загрузились деревья из Meshy — сажаем их (без запекания: общая геометрия на все деревья)
  const list = MX.spruce ? MX_SPECIES : SPECIES;
  const variants = list.map(([f, w]) => { const t0 = f(); const t = t0.userData.noBake ? t0 : bake(t0); t.userData.w = w; return t; });
  // подстриженный куст у основания (не у всех)
  const shrub = blob(0.55, mat('shrub', { color: 0x4d8f3c, flatShading: true, vertexColors: true }), 1);
  if (shrubGeo) { shrub.geometry.dispose(); shrub.geometry = shrubGeo; } else { shadeByHeight(shrub.geometry); shrubGeo = shrub.geometry; shrubGeo.userData.batch = true; }
  shrub.scale.set(1.4, 0.6, 1);
  shrub.position.set(0, 0.32, rnd(2.5, 4));
  g.add(shrub);
  let current = null;
  g.userData.shuffle = () => {
    let t = Math.random() * 100;
    let pick = variants[0];
    for (const v of variants) { if ((t -= v.userData.w) <= 0) { pick = v; break; } }
    // В граф сцены попадает только выбранный вид дерева.
    if (pick !== current) {
      if (current) g.remove(current);
      g.add(pick);
      current = pick;
    }
    pick.rotation.y = Math.random() * Math.PI * 2;
    pick.scale.setScalar(rnd(0.85, 1.12));
    shrub.visible = Math.random() < 0.5;
  };
  g.userData.shuffle();
  return g;
}

// зима: кроны и хвоя под снегом (цвет листвы смешивается с белым)
const LEAVES = ['bbTree', 'birchLeaf', 'elmLeaf', 'linden', 'pine', 'poplar', 'shrub', 'spruce', 'willow', 'oleaster', 'young'];
// зима в Астане: лиственные деревья стоят голые (листва прячется, видны ствол и ветки),
// ели и сосны — в снегу (хвоя светлеет и белеет сверху)
const BARE = ['birchLeaf', 'elmLeaf', 'linden', 'poplar', 'willow', 'oleaster', 'young', 'shrub', 'mx_poplar', 'mx_birch', 'mx_elm'];
const SNOWY = ['pine', 'spruce', 'mx_spruce', 'mx_pine'];
export function setTreesWinter(on, season = 'summer') {
  snowAmount.value=on?1:0;
  setFloraSeason(on ? 'winter' : season);
  for (const k of Object.keys(M)) {
    const m = M[k];
    if (BARE.includes(k)) { m.visible = !on; continue; }
    if (k === 'mx_bare') { m.visible = on; continue; }
    if (SNOWY.includes(k)) {
      m.userData.base ||= m.color.clone();
      m.color.copy(m.userData.base);
      if (on) m.color.lerp(new THREE.Color(0xf4f7fa), 0.55);
    }
  }
}
