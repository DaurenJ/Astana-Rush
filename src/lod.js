// Упрощённые копии моделей для дальнего плана. Вершины, текстура и кости общие с оригиналом —
// отличается только список треугольников, поэтому памяти почти не прибавляется.
import * as THREE from 'three';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';

let ok = false;
MeshoptSimplifier.ready?.then(() => { ok = MeshoptSimplifier.supported !== false; }).catch(() => {});
const low = new WeakMap();

export function lowDetail(geo, ratio = .3, error = .03) {
  if (geo.userData.low) return geo.userData.low;          // готовая лёгкая форма (листва)
  if (!ok) return geo;                                    // ещё не загрузилось или не поддерживается — рисуем как есть
  const had = low.get(geo); if (had) return had;
  let out = geo;
  try {
    const p = geo.attributes.position, n = p.count, src = geo.index;
    if (src && src.count > 900 && !geo.groups.length) {
      const pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { pos[i * 3] = p.getX(i); pos[i * 3 + 1] = p.getY(i); pos[i * 3 + 2] = p.getZ(i); }
      const [idx] = MeshoptSimplifier.simplify(new Uint32Array(src.array), pos, 3, Math.floor(src.count * ratio / 3) * 3, error);
      if (idx.length >= 90 && idx.length < src.count * .8) {
        out = new THREE.BufferGeometry();
        for (const [k, a] of Object.entries(geo.attributes)) out.setAttribute(k, a);
        out.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(idx) : idx, 1));
        out.boundingBox = geo.boundingBox; out.boundingSphere = geo.boundingSphere;
        out.userData = { ...geo.userData, shared: true };
      }
    }
  } catch { out = geo; }
  low.set(geo, out);
  return out;
}

// Люди: тень и полная модель нужны только рядом. Дальше — без тени и вчетверо легче, за спиной — не рисуем.
const actors = new Set();
export function trackActor(root) {
  const meshes = [];
  root.traverse((o) => { if (o.isSkinnedMesh) meshes.push({ o, full: o.geometry, cast: o.castShadow }); });
  if (meshes.length) actors.add({ root, meshes, near: null, state: -1 });
}
export function updateActors() {
  for (const a of actors) {
    if (!a.root.parent) continue;
    const z = a.root.matrixWorld.elements[14];            // положение с прошлого кадра — этого достаточно
    const state = z > 9 || z < -170 ? 3 : z > -15 ? 0 : z > (a.state >= 2 ? -24 : -27) ? 1 : 2;
    if (state === a.state) continue;
    a.state = state;
    for (const m of a.meshes) {
      m.o.layers.set(state === 3 ? 30 : 0);
      m.o.castShadow = m.cast && state === 0;
      m.o.geometry = state >= 2 ? lowDetail(m.full, .28, .04) : m.full;
    }
    if (state === 2 && a.meshes[0].o.geometry === a.meshes[0].full && !ok) a.state = -1;   // упрощатель ещё загружается
  }
}
