// Живая зелень в духе концептов: кроны из «мазков» листвы, цветущие деревья, кусты и клумбы.
// Мазок — плоская карточка с нарисованной веткой; нормали направлены от центра кроны,
// поэтому свет ложится как на объём. Общая текстура, геометрия и материалы на весь город.
import * as THREE from 'three';

const rng = (s) => () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) >>> 8) / 16777216;
const uWind = { value: 0 };
export const windTick = (t) => { uWind.value = t; };

function canvas(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function leafShape(g, x, y, a, l, w) {
  g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0);
  g.quadraticCurveTo(l * .45, -w, l, 0); g.quadraticCurveTo(l * .45, w, 0, 0); g.fill(); g.restore();
}
// Серая ветка: цвет даёт материал, поэтому сезон меняется без новой текстуры.
const leafTex = () => canvas(256, (g, S) => {
  const r = rng(91), C = S / 2;
  for (let layer = 0; layer < 4; layer++) {
    const n = [70, 74, 62, 34][layer], v = [150, 186, 222, 252][layer];
    for (let i = 0; i < n; i++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * C * [.78, .76, .66, .5][layer], x = C + Math.cos(a) * d, y = C + Math.sin(a) * d - layer * 5;
      const k = v + (r() - .5) * 26 | 0; g.fillStyle = `rgb(${k},${k},${k * .94 | 0})`;
      leafShape(g, x, y, a + (r() - .5) * 1.9, 24 + r() * 15, 6 + r() * 4);
    }
  }
});
const flowerTex = () => canvas(256, (g, S) => {
  const r = rng(37), C = S / 2;
  for (let i = 0; i < 110; i++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * C * .8; g.fillStyle = ['#2f4a26', '#3f5c2b', '#516d33', '#263e21'][r() * 4 | 0];
    leafShape(g, C + Math.cos(a) * d, C + Math.sin(a) * d + 8, a + (r() - .5) * 2, 24 + r() * 12, 7);
  }
  const fl = (x, y, R, c, hi) => {
    for (let p = 0; p < 5; p++) { const a = p * 1.2566 + r(); g.fillStyle = c; g.beginPath(); g.ellipse(x + Math.cos(a) * R * .6, y + Math.sin(a) * R * .6, R * .62, R * .46, a, 0, 7); g.fill(); }
    g.fillStyle = hi; g.beginPath(); g.arc(x - R * .15, y - R * .2, R * .5, 0, 7); g.fill();
    g.fillStyle = '#ffe9a0'; g.beginPath(); g.arc(x, y, R * .2, 0, 7); g.fill();
  };
  for (let i = 0; i < 40; i++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * C * .74, deep = i < 14;
    fl(C + Math.cos(a) * d, C + Math.sin(a) * d - 4, 12 + r() * 6, deep ? '#b9b0b4' : '#e9e2e5', deep ? '#cfc6ca' : '#ffffff');
  }
});
// Карточка листвы освещается одинаково с обеих сторон и слегка просвечивает на солнце.
function leafy(mat, sway) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uWind = uWind;
    s.vertexShader = 'uniform float uWind;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { float w = sin(uWind*1.7 + position.x*2.1 + position.z*1.7 + position.y) ; transformed.x += w*${sway.toFixed(3)}*position.y; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb*vec3(.15,.15,.07);\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => 'leafy' + sway;
  return mat;
}
let leafMap = null, flowerMap = null;
const M = {};
function leafMat(key, color) {
  return (M[key] ||= leafy(new THREE.MeshStandardMaterial({ map: (leafMap ||= leafTex()), color, alphaTest: .42, side: THREE.DoubleSide, vertexColors: true, roughness: .95 }), .010));
}
const trunkSnow = { value: 0 };
const bark = () => (M.bark ||= (() => {
  const m = new THREE.MeshStandardMaterial({ color: 0x6b4c3b, roughness: .95 });
  m.onBeforeCompile = (s) => { s.uniforms.uSnow = trunkSnow; s.fragmentShader = 'uniform float uSnow;\n' + s.fragmentShader.replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
    diffuseColor.rgb = mix(diffuseColor.rgb*(.82+.3*fract(sin(dot(floor(gl_FragCoord.xy*.33),vec2(12.9,78.2)))*43758.5)*.5), vec3(.86,.92,1.), uSnow*smoothstep(-.05,.5,dot(normal,viewMatrix[1].xyz)));`); };
  return m;
})());

const v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), q0 = new THREE.Quaternion();
// облако мазков вокруг набора шаров; shade: низ и сердцевина темнее, верх к солнцу светлее
function cards(blobs, per, size, seed, centre, squash = 1) {
  const pos = [], nor = [], uv = [], col = [], idx = [], r = rng(seed);
  let lo = 1e9, hi = -1e9; for (const b of blobs) { lo = Math.min(lo, b[1] - b[3]); hi = Math.max(hi, b[1] + b[3]); }
  for (const [bx, by, bz, R] of blobs) for (let i = 0; i < per; i++) {
    const y = 1 - 2 * (i + .5) / per, a = i * 2.39996 + r() * .5, h = Math.sqrt(1 - y * y);
    v0.set(Math.cos(a) * h, y * squash, Math.sin(a) * h);
    const px = bx + v0.x * R * .78, py = by + v0.y * R * .78, pz = bz + v0.z * R * .78;
    v1.set(px - centre[0], (py - centre[1]) * 1.1, pz - centre[2]).normalize().lerp(v0, .35); v1.y += .22; v1.normalize();
    q0.setFromUnitVectors(new THREE.Vector3(0, 0, 1), v0.set(v0.x + (r() - .5) * 1.1, v0.y + (r() - .5) * .8, v0.z + (r() - .5) * 1.1).normalize());
    const s = size * (.8 + r() * .5), roll = r() * 6.283, base = pos.length / 3;
    const t = (py - lo) / (hi - lo), out = Math.min(1, Math.hypot(px - centre[0], py - centre[1], pz - centre[2]) / ((hi - lo) * .5)), k = (.62 + .42 * t) * (.76 + .30 * out) * (.92 + r() * .16);
    for (const [cx, cy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const x = (cx * Math.cos(roll) - cy * Math.sin(roll)) * s * .5, yy = (cx * Math.sin(roll) + cy * Math.cos(roll)) * s * .5;
      v0.set(x, yy, 0).applyQuaternion(q0); pos.push(px + v0.x, py + v0.y, pz + v0.z); nor.push(v1.x, v1.y, v1.z);
      uv.push(cx * .5 + .5, cy * .5 + .5); col.push(k * (1.02 + .05 * t), k, k * (1.02 - .1 * t));
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  g.userData.shared = true; g.userData.batch = true;
  return g;
}
function tubeInto(out, pts, r0, r1) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(c, 6, 1, 6, false), p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { const u = Math.floor(i / 7) / 6, k = r0 + (r1 - r0) * u; c.getPointAt(Math.min(1, u), v0); p.setXYZ(i, v0.x + n.getX(i) * k, v0.y + n.getY(i) * k, v0.z + n.getZ(i) * k); }
  const base = out.pos.length / 3; out.pos.push(...p.array); out.nor.push(...n.array); for (const i of g.index.array) out.idx.push(base + i); g.dispose();
}
function wood(seed, H, crownY, spread) {
  const r = rng(seed), out = { pos: [], nor: [], idx: [] }, bend = (r() - .5) * .5;
  tubeInto(out, [[0, -.1, 0], [bend * .2, H * .2, 0], [bend * .5, H * .42, bend * .2], [bend * .4, H * .72, 0]], .17, .06);
  const n = 7; for (let i = 0; i < n; i++) {
    const a = i * 2.4 + r(), y = H * (.32 + i * .055), R = spread * (.62 + r() * .4), x = bend * .45;
    tubeInto(out, [[x, y, 0], [x + Math.cos(a) * R * .45, y + H * .1, Math.sin(a) * R * .45], [x + Math.cos(a) * R, crownY + (r() - .2) * H * .16, Math.sin(a) * R]], .075, .016);
    tubeInto(out, [[x + Math.cos(a) * R * .5, y + H * .11, Math.sin(a) * R * .5], [x + Math.cos(a + .6) * R * .8, y + H * .24, Math.sin(a + .6) * R * .8], [x + Math.cos(a + .5) * R * .9, crownY + H * .16, Math.sin(a + .5) * R * .9]], .035, .010);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(out.nor, 3)); g.setIndex(out.idx);
  g.userData.shared = true; g.userData.batch = true;
  return g;
}
// формы крон: раскидистая липа, округлый клён, стройная берёза
const SHAPES = [
  { H: 6.6, s: 1.9, y: 4.5, blobs: [[0, 5.5, 0, 1.35], [1.25, 4.6, .3, 1.15], [-1.2, 4.7, -.3, 1.2], [.2, 4.4, 1.2, 1.1], [-.2, 4.5, -1.2, 1.1], [.8, 5.7, -.7, .9], [-.8, 5.6, .7, .95]] },
  { H: 5.6, s: 1.55, y: 3.9, blobs: [[0, 4.8, 0, 1.25], [.95, 3.9, .4, 1.05], [-.95, 3.95, .1, 1.05], [.1, 3.8, -1, 1], [-.1, 3.85, 1, 1]] },
  { H: 7.8, s: 1.15, y: 5.2, blobs: [[0, 7, 0, .8], [.45, 6, .25, .95], [-.5, 5.8, -.2, .95], [.15, 4.8, -.6, .95], [-.1, 4.7, .65, .95], [.6, 3.9, .1, .75], [-.6, 3.8, 0, .75]] },
];
const forms = [];
function form(i) {
  return (forms[i] ||= (() => {
    const f = SHAPES[i], c = [0, f.y + .2, 0], leaves = cards(f.blobs, 17, 1.18, 11 + i, c);
    leaves.userData.low = cards(f.blobs, 7, 1.72, 11 + i, c);
    return { leaves, trunk: wood(5 + i, f.H, f.y + .3, f.s) };
  })());
}
const KINDS = { leaf: ['flLeaf', 0x9dc63a], bloom: ['flBloom', 0x9dc63a], birch: ['flBirch', 0xaed14e] };
export function leafTree(kind, shape) {
  const { leaves, trunk } = form(shape), [key, color] = KINDS[kind], g = new THREE.Group();
  const a = new THREE.Mesh(trunk, bark()), b = new THREE.Mesh(leaves, leafMat(key, color));
  a.castShadow = b.castShadow = true; g.add(a, b); g.userData.noBake = true;
  return g;
}
// Куст в цвету: одна форма, оттенок задаёт экземпляр.
let bushGeo = null, bushMat = null;
export function flowerBushes(scene, max) {
  bushGeo ||= cards([[0, .3, 0, .42], [.3, .24, .22, .32], [-.3, .24, -.2, .32], [.05, .24, -.36, .3], [-.05, .24, .38, .3]], 7, .46, 71, [0, 0, 0], .8);
  bushMat ||= leafy(new THREE.MeshStandardMaterial({ map: (flowerMap ||= flowerTex()), alphaTest: .4, side: THREE.DoubleSide, vertexColors: true, roughness: .95 }), .03);
  const m = new THREE.InstancedMesh(bushGeo, bushMat, max);
  m.name = 'Flower bushes'; m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.setColorAt(0, new THREE.Color(1, 1, 1)); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
  scene.add(m);
  return m;
}
// Цвета по временам года: листва, цветущие деревья, берёзы; кусты у дороги.
const TONE = {
  spring: { flLeaf: 0x9db45c, flBloom: 0xeab4c6, flBirch: 0xa9bd68, bush: [0xdf8aa8, 0xe8c9d4, 0xd46a90, 0xeee6e8] },
  summer: { flLeaf: 0x82994a, flBloom: 0x8da352, flBirch: 0x93a65a, bush: [0xd9668c, 0xdca350, 0xe9dcdf, 0xc24d74] },
  autumn: { flLeaf: 0xcf9038, flBloom: 0xb35530, flBirch: 0xd6ac42, bush: [0xe8742c, 0xc83a4e, 0xf6b63c, 0xa8448c] },
  winter: { flLeaf: 0xffffff, flBloom: 0xffffff, flBirch: 0xffffff, bush: [0xffffff, 0xf1f6ff, 0xe6effc, 0xffffff] },
};
// Адаптивное качество: на слабых телефонах цветущие кусты только рядом, на минимуме — без них.
export const bushReach = { z: -68 };
export function setFloraQuality(q) { bushReach.z = q >= 3 ? 99 : q === 2 ? -34 : q === 1 ? -52 : -68; }
export let bushTones = TONE.summer.bush.map(c => new THREE.Color(c));
export function setFloraSeason(season) {
  const t = TONE[season] || TONE.summer, bare = season === 'winter';
  for (const [k] of Object.values(KINDS)) { const m = leafMat(k, 0xffffff); m.color.setHex(t[k]); m.visible = !bare; }
  trunkSnow.value = bare ? 1 : 0;
  bushTones = t.bush.map(c => new THREE.Color(c));
}
// Опавшие листья осенью и лепестки весной: один слой поверх дороги и тротуара.
function petals() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), r = rng(23);
  for (let i = 0; i < 230; i++) { const k = 205 + r() * 50 | 0; g.fillStyle = `rgb(255,${k - 14},${k})`; g.beginPath(); g.ellipse(8 + r() * 496, 8 + r() * 496, 2.5 + r() * 1.6, 1.6 + r() * .7, r() * 3, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
export function groundLitter() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), r = rng(17);
  for (let i = 0; i < 74; i++) {
    const x = 20 + r() * 472, y = 20 + r() * 472, k = 190 + r() * 65 | 0, a = r() * 6.283, s = 6 + r() * 5;
    g.fillStyle = `rgb(${k},${k * (.78 + r() * .22) | 0},${k * .9 | 0})`;
    for (let p = -1; p <= 1; p++) leafShape(g, x, y, a + p * .75, s * (p ? 1.3 : 1.8), s * .42);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ map: t, alphaTest: .5, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const spring = petals();
  return { tex: t, extra: spring, mat: m, season(name) { m.map = name === 'spring' ? spring : t; m.visible = name === 'autumn' || name === 'spring'; m.color.setHex(name === 'autumn' ? 0xf0962a : 0xffc4d8); } };
}
