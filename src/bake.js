// «Запекание» статичных объектов: все неподвижные меши группы сливаются в один меш на материал.
// Так у машины или дома вместо 10–30 вызовов отрисовки остаётся 3–6 — это главное для телефонов.
// Не трогаем: скелетные и инстанс-меши, меши с массивом материалов и всё, что помечено userData.keep
// (или лежит внутри помеченной группы) — подвижные части: двери, крылья, руки, ковш и т.п.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _inv = new THREE.Matrix4(), _m = new THREE.Matrix4();

function kept(o, root) {
  for (let p = o; p && p !== root; p = p.parent) if (p.userData.keep) return true;
  return false;
}

// collapse: простые материалы (без текстуры, свечения и прозрачности) сводятся в один общий
// материал с цветом в вершинах — у машины вместо 9 вызовов остаётся 3–4.
// Только для объектов, у которых цвета таких материалов не меняются во время игры.
const shared = new Map();
const _c = new THREE.Color();
function plain(m) {
  return m.isMeshStandardMaterial && !m.map && !m.transparent && !m.vertexColors && !m.userData.live &&
    m.emissive.getHex() === 0 && !m.alphaMap && !m.normalMap && m.userData.led == null && !m.userData.meshyWindows;
}
function sharedMat(m, kind) {
  const r = m.roughness < 0.55 ? 0.35 : 0.8, mt = m.metalness < 0.3 ? 0 : 0.6;   // крупные корзины — меньше материалов
  const key = kind + '|' + r + '|' + mt + '|' + (m.flatShading ? 1 : 0) + '|' + m.side;
  let s = shared.get(key);
  if (!s) shared.set(key, (s = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r, metalness: mt, flatShading: m.flatShading, side: m.side })));
  return s;
}

// квантованные атрибуты (int8/int16 из сжатых .glb) → обычные float
export function toFloat(g) {
  for (const k of Object.keys(g.attributes)) {
    const at = g.attributes[k];
    if (!(at.array instanceof Float32Array) || at.normalized) {
      const f = new Float32Array(at.count * at.itemSize);
      for (let i = 0; i < at.count; i++) for (let c = 0; c < at.itemSize; c++) f[i * at.itemSize + c] = at.getComponent(i, c);
      g.setAttribute(k, new THREE.BufferAttribute(f, at.itemSize));
    }
  }
  return g;
}

export function bake(root, opt = {}) {
  root.updateMatrixWorld(true);
  _inv.copy(root.matrixWorld).invert();
  const groups = new Map();
  root.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || Array.isArray(o.material) || !o.visible) return;
    if (kept(o, root)) return;
    // невидимые предки (например, скрытый вариант) — не сливаем
    for (let p = o.parent; p && p !== root; p = p.parent) if (!p.visible) return;
    const g0 = o.geometry;
    const g = g0.index ? g0.toNonIndexed() : g0.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    g.morphAttributes = {};
    // одинаковый набор атрибутов, чтобы куски с одним материалом точно слились
    // квантованные (из сжатых .glb) атрибуты — в обычные float, иначе слияние не сработает
    toFloat(g);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.clearGroups();
    _m.multiplyMatrices(_inv, o.matrixWorld);
    g.applyMatrix4(_m);
    let material = o.material;
    if (opt.collapse && plain(material)) {
      _c.copy(material.color);
      const n = g.attributes.position.count, col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; }
      if (g.attributes.color) g.deleteAttribute('color');
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      material = sharedMat(material, opt.collapse === 'facade' ? 'facade' : '');   // у домов свой набор: на него ложится шейдер фасадов
    }
    const sig = Object.keys(g.attributes).sort().join(',');
    const key = material.uuid + '|' + sig + '|' + (o.castShadow ? 1 : 0) + (o.receiveShadow ? 1 : 0);
    let e = groups.get(key);
    if (!e) groups.set(key, (e = { mat: material, cast: o.castShadow, recv: o.receiveShadow, geos: [], srcs: [] }));
    e.geos.push(g); e.srcs.push(o);
  });
  for (const e of groups.values()) {
    if (e.srcs.length < 2 && e.mat === e.srcs[0].material) { e.geos.forEach((g) => g.dispose()); continue; }
    const merged = mergeGeometries(e.geos, false);
    e.geos.forEach((g) => g.dispose());
    if (!merged) continue;
    const m = new THREE.Mesh(merged, e.mat);
    m.castShadow = e.cast; m.receiveShadow = e.recv;
    for (const o of e.srcs) o.parent.remove(o);
    root.add(m);
  }
  // пустые группы-обёртки убираем
  const empty = [];
  root.traverse((o) => { if (o !== root && !o.isMesh && o.children.length === 0 && o.type === 'Group' && !o.userData.keep) empty.push(o); });
  for (const o of empty) o.parent && o.parent.remove(o);
  return root;
}

// освободить геометрии одноразового объекта (зона ремонта, әже, продавец)
export function disposeGeometries(root) {
  root.traverse((o) => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); });
}
