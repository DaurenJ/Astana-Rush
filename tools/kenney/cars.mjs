// Машины Kenney Car Kit (CC0) → assets/cars.glb под размеры игры.
// Запуск: node tools/kenney/cars.mjs <папка «GLB format» из kenney_car-kit.zip>
// (нужен @gltf-transform/core: npm i @gltf-transform/core @gltf-transform/extensions)
//
// Что делает:
//  • растягивает модель до габаритов из CAR_MODELS (ширина ×1.25, высота ×1.22, длина — до L);
//    колёса масштабируются равномерно, чтобы не стать овалами;
//  • кузов делит на две части: «paint» — треугольники, окрашенные клеткой палитры кузова
//    (в игре им ставится случайный цвет, как у астанинских машин), и «colormap» — остальное с текстурой Kenney;
//  • такси и полиция остаются в родных цветах.
import { NodeIO, Document } from '@gltf-transform/core';
import fs from 'node:fs';
import path from 'node:path';

const SRC = process.argv[2];
const OUT = new URL('../../assets/cars.glb', import.meta.url).pathname;
// ключ игры: [файл Kenney, длина, клетка палитры кузова (столбец, строка) или null]
const MAP = {
  camry: ['sedan', 4.45, [6, 1]],
  cobalt: ['sedan-sports', 4.3, [6, 1]],
  cruiser: ['suv-luxury', 4.5, [4, 1]],
  tucson: ['suv', 4.45, [3, 1]],
  taxi: ['taxi', 4.3, null],
};
const SX = 1.25, SY = 1.22;

const io = new NodeIO();
const out = new Document();
const buf = out.createBuffer();
const scene = out.createScene('cars');
const tex = out.createTexture('colormap').setImage(fs.readFileSync(path.join(SRC, 'Textures/colormap.png'))).setMimeType('image/png');
const matTex = out.createMaterial('colormap').setBaseColorTexture(tex).setRoughnessFactor(0.6).setMetallicFactor(0);
const matPaint = out.createMaterial('paint').setBaseColorFactor([0.9, 0.9, 0.9, 1]).setRoughnessFactor(0.35).setMetallicFactor(0.3);

for (const [key, [file, L, cell]] of Object.entries(MAP)) {
  const doc = await io.read(path.join(SRC, file + '.glb'));
  // длина исходника по всем узлам
  let zmin = 1e9, zmax = -1e9;
  const parts = [];
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh(); if (!mesh) continue;
    const T = node.getTranslation();
    for (const prim of mesh.listPrimitives()) {
      const P = prim.getAttribute('POSITION');
      for (let i = 0; i < P.getCount(); i++) { const p = P.getElement(i, []); zmin = Math.min(zmin, p[2] + T[2]); zmax = Math.max(zmax, p[2] + T[2]); }
      parts.push({ name: node.getName(), T, prim });
    }
  }
  const SZ = L / (zmax - zmin), zc = (zmin + zmax) / 2;
  const groups = { colormap: { p: [], n: [], uv: [] }, paint: { p: [], n: [], uv: [] } };
  for (const { name, T, prim } of parts) {
    const wheel = name.startsWith('wheel');
    const P = prim.getAttribute('POSITION'), N = prim.getAttribute('NORMAL'), U = prim.getAttribute('TEXCOORD_0'), I = prim.getIndices();
    const cnt = I ? I.getCount() : P.getCount();
    const vert = (j) => {
      const p = P.getElement(j, []), n = N.getElement(j, []), u = U.getElement(j, []);
      let q;
      if (wheel) q = [p[0] * SY + T[0] * SX, p[1] * SY + T[1] * SY, p[2] * SY + (T[2] - zc) * SZ];
      else q = [(p[0] + T[0]) * SX, (p[1] + T[1]) * SY, (p[2] + T[2] - zc) * SZ];
      let m = wheel ? n : [n[0] / SX, n[1] / SY, n[2] / SZ];
      const l = Math.hypot(...m) || 1; m = m.map((v) => v / l);
      return { q, m, u };
    };
    for (let i = 0; i < cnt; i += 3) {
      const vs = [0, 1, 2].map((k) => vert(I ? I.getScalar(i + k) : i + k));
      const cu = (vs[0].u[0] + vs[1].u[0] + vs[2].u[0]) / 3, cv = (vs[0].u[1] + vs[1].u[1] + vs[2].u[1]) / 3;
      const isPaint = cell && !wheel && Math.floor(cu * 8) === cell[0] && Math.floor(cv * 4) === cell[1];
      const g = groups[isPaint ? 'paint' : 'colormap'];
      for (const v of vs) { g.p.push(...v.q); g.n.push(...v.m); g.uv.push(...v.u); }
    }
  }
  const mesh = out.createMesh(key);
  for (const [role, g] of Object.entries(groups)) {
    if (!g.p.length) continue;
    const prim = out.createPrimitive()
      .setAttribute('POSITION', out.createAccessor().setType('VEC3').setArray(new Float32Array(g.p)).setBuffer(buf))
      .setAttribute('NORMAL', out.createAccessor().setType('VEC3').setArray(new Float32Array(g.n)).setBuffer(buf))
      .setMaterial(role === 'paint' ? matPaint : matTex);
    if (role !== 'paint') prim.setAttribute('TEXCOORD_0', out.createAccessor().setType('VEC2').setArray(new Float32Array(g.uv)).setBuffer(buf));
    mesh.addPrimitive(prim);
  }
  scene.addChild(out.createNode(key).setMesh(mesh));
  console.log(key, '←', file, 'длина ×' + SZ.toFixed(2), 'треугольников', (groups.colormap.p.length + groups.paint.p.length) / 9);
}
await io.write(OUT, out);
console.log('сохранено', OUT, (fs.statSync(OUT).size / 1024).toFixed(0), 'КБ');
