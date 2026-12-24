// Одинаковые предметы улицы (фонари, деревья) рисуются одной пачкой вместо десятков отдельных вызовов.
// Сами предметы остаются в сцене и двигаются как раньше: batcher читает их положение каждый кадр.
// Их меши уходят на слой, который камера не видит, поэтому второй раз они не рисуются.
import * as THREE from 'three';
import { uploadInstances } from './perf.js';
import { lowDetail } from './lod.js';

const HIDDEN = 30;
const NEAR_Z = -26;                                      // ближе — полная модель и тень, дальше — упрощённая без тени

export function createBatcher(scene, reach) {
  const items = [], batches = new Map();
  function add(obj) { items.push(obj); }
  function batchFor(mesh, near) {
    const geo = near ? mesh.geometry : lowDetail(mesh.geometry, .34, .035);
    const key = geo.id + '|' + mesh.material.id + '|' + (near ? 1 : 0);
    let b = batches.get(key);
    if (!b) {
      const make = (cap) => {
        const m = new THREE.InstancedMesh(geo, mesh.material, cap);
        m.name = 'Street batch'; m.count = 0; m.frustumCulled = false; m.castShadow = near && mesh.castShadow; m.receiveShadow = mesh.receiveShadow;
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m;
      };
      b = { mesh: make(24), n: 0, grow() { const old = b.mesh; b.mesh = make(old.instanceMatrix.count * 2); b.mesh.instanceMatrix.array.set(old.instanceMatrix.array); old.removeFromParent(); old.dispose(); } };
      batches.set(key, b);
    }
    return b;
  }
  function visit(o, z) {
    if (!o.visible) return;
    if (o.isMesh && o.geometry.userData.batch && o.material.visible) {
      o.layers.set(HIDDEN);
      const split = o.castShadow || o.geometry.index?.count > 900;
      const b = batchFor(o, !split || z > NEAR_Z);
      if (b.n === b.mesh.instanceMatrix.count) b.grow();
      b.mesh.setMatrixAt(b.n++, o.matrixWorld);
    }
    for (const c of o.children) visit(c, z);
  }
  function sync() {
    for (const b of batches.values()) b.n = 0;
    for (const obj of items) {
      const z = obj.position.z;
      if (!obj.visible || !obj.parent || z > 14 || z < -reach) continue;
      obj.updateMatrixWorld();
      visit(obj, z);
    }
    for (const b of batches.values()) {
      b.mesh.count = b.n; b.mesh.visible = b.n > 0;
      if (b.n) uploadInstances(b.mesh);
    }
  }
  return { add, sync, get count() { return batches.size; } };
}
