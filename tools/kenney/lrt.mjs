// Поезд LRT из Kenney Train Kit (CC0) → assets/lrt.glb
// node tools/kenney/lrt.mjs <папка «GLB format» из kenney_train-kit.zip> <colormap.png с синей полосой>
// Голова — train-electric-city-a, средний вагон — train-electric-city-c; красная полоса перекрашена
// в синий Tarlan Astana. Вагоны растянуты до ~6.5 м, ширина ×2.4, высота ×2.0.
import { NodeIO, Document } from '@gltf-transform/core';
import fs from 'node:fs';
import path from 'node:path';
const [SRC, CM] = process.argv.slice(2);
const OUT = process.argv[4] || new URL('../../assets/lrt.glb', import.meta.url).pathname;
const SX = 2.4, SY = 2.0, LEN = 6.5;
const io = new NodeIO(), out = new Document(), buf = out.createBuffer(), scene = out.createScene('lrt');
const tex = out.createTexture('colormap').setImage(fs.readFileSync(CM)).setMimeType('image/png');
const mat = out.createMaterial('lrt').setBaseColorTexture(tex).setRoughnessFactor(0.5).setMetallicFactor(0.1);
for (const [name, file] of [['head', 'train-electric-city-a'], ['mid', 'train-electric-city-c']]) {
  const doc = await io.read(path.join(SRC, file + '.glb'));
  const parts = []; let zmin = 1e9, zmax = -1e9;
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh(); if (!mesh) continue;
    const M = node.getWorldMatrix();
    for (const prim of mesh.listPrimitives()) {
      const P = prim.getAttribute('POSITION');
      for (let i = 0; i < P.getCount(); i++) { const p = P.getElement(i, []); const z = M[2] * p[0] + M[6] * p[1] + M[10] * p[2] + M[14]; zmin = Math.min(zmin, z); zmax = Math.max(zmax, z); }
      parts.push({ M, prim });
    }
  }
  const SZ = LEN / (zmax - zmin), zc = (zmin + zmax) / 2;
  const P2 = [], N2 = [], U2 = [];
  for (const { M, prim } of parts) {
    const P = prim.getAttribute('POSITION'), N = prim.getAttribute('NORMAL'), U = prim.getAttribute('TEXCOORD_0'), I = prim.getIndices();
    const cnt = I ? I.getCount() : P.getCount();
    for (let i = 0; i < cnt; i++) {
      const j = I ? I.getScalar(i) : i;
      const p = P.getElement(j, []), n = N.getElement(j, []), u = U.getElement(j, []);
      const w = [0, 1, 2].map((r) => M[r] * p[0] + M[4 + r] * p[1] + M[8 + r] * p[2] + M[12 + r]);
      const wn = [0, 1, 2].map((r) => M[r] * n[0] + M[4 + r] * n[1] + M[8 + r] * n[2]);
      P2.push(w[0] * SX, w[1] * SY, (w[2] - zc) * SZ);
      let m = [wn[0] / SX, wn[1] / SY, wn[2] / SZ]; const l = Math.hypot(...m) || 1;
      N2.push(m[0] / l, m[1] / l, m[2] / l); U2.push(...u);
    }
  }
  const prim = out.createPrimitive()
    .setAttribute('POSITION', out.createAccessor().setType('VEC3').setArray(new Float32Array(P2)).setBuffer(buf))
    .setAttribute('NORMAL', out.createAccessor().setType('VEC3').setArray(new Float32Array(N2)).setBuffer(buf))
    .setAttribute('TEXCOORD_0', out.createAccessor().setType('VEC2').setArray(new Float32Array(U2)).setBuffer(buf))
    .setMaterial(mat);
  scene.addChild(out.createNode(name).setMesh(out.createMesh(name).addPrimitive(prim)));
  console.log(name, '←', file, 'длина ×' + SZ.toFixed(2), 'треугольников', P2.length / 9);
}
await io.write(OUT, out);
console.log('сохранено', OUT);
