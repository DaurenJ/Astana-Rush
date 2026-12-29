import { firCrown, firMat } from './flora.js';
import { rookie } from './rookie.js';
import { skipHiddenTransforms } from './perf.js';
import { lightFacades } from './facadeLights.js';
import { setSkylineHidden, skyReflection } from './lighting.js';
import { createCityExtras } from './cityExtras.js';
// Достопримечательности Астаны вдоль маршрута. Каждая появляется на своём
// участке, видна издалека (лёгкая дымка вместо тумана), проплывает мимо и
// остаётся позади. Маршрут бесконечный: районы и здания идут в случайном порядке.
// Пропорции — по реальным размерам, уменьшены примерно в 1,5–2 раза.
import { t } from './i18n.js';
import * as THREE from 'three';
import { bake } from './bake.js';
import { createGuests } from './guests.js';
import { createBuildings } from './buildings.js';
import { createAstana2 } from './astana2.js';
import { CFG, avenue } from './config.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const SKY = new THREE.Color(0xcfe8f7);

// ---------- материалы без тумана (дымку считаем сами) ----------
const hazeList = [];
function M(opts) {
  const m = new THREE.MeshStandardMaterial({ fog: false, envMapIntensity: opts.metalness > .2 || opts.roughness < .35 ? .7 : .22, ...opts });   // стекло отражает небо, камень держит свой цвет
  m.userData.base = m.color.clone();
  m.userData.baseE = m.emissive.clone();
  return m;
}
function canvasTex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 4;
  return t;
}
const mesh = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); return o; };
const WHITE = () => M({ color: 0xf6f4ef, roughness: 0.6 });
const GOLD = () => M({ color: 0xf0b43a, metalness: 0.85, roughness: 0.25, emissive: 0x6b4300, emissiveIntensity: 0.35 });

// ---------- Байтерек: белый ствол из рёбер, крона, золотой шар ----------
// модели достопримечательностей, сгенерированные в Meshy (если загрузились — заменяют самодельные)
const MODELS = {};
export function setLandmarkModels(m) { Object.assign(MODELS, m); }
function fromModel(src, H) {
  const g = new THREE.Group();
  const m = src.clone(true);
  const box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3());
  const k = H / size.y;
  m.scale.setScalar(k);
  m.position.set(-(box.min.x + size.x / 2) * k, -box.min.y * k, -(box.min.z + size.z / 2) * k);
  m.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = false; o.receiveShadow = false;
    o.material = o.material.clone();
    o.material.envMapIntensity = .3;
    o.material.fog = false;                      // дымку считаем сами: туман дороги (140 м) стирал здание добела
    // ночью здание светится своими цветами; без карты свечение было одним белым пятном
    if (o.material.map && !o.material.emissiveMap) { o.material.emissiveMap = o.material.map; o.material.emissiveIntensity = 1; o.material.userData.glow = .42; }
    o.material.userData.base = o.material.color.clone();
    o.material.userData.baseE = (o.material.emissive || new THREE.Color(0)).clone();
  });
  g.add(m);
  return g;
}

// Байтерек: рёбра на дальней стороне темнее ближних — ствол читается сквозной решёткой, а не белым пятном;
// шар — зеркальное золото, а не жёлтая краска. Маску золота берём из цвета текстуры.
function towerLook(m) {
  m.envMapIntensity = .62;
  m.customProgramCacheKey = () => 'baiterek';
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vNear; varying float vUp;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec2 axis = modelMatrix[3].xz, off = (modelMatrix * vec4(transformed, 1.)).xz - axis;
        vNear = dot(off / max(length(off), .01), normalize(cameraPosition.xz - axis)); vUp = transformed.y;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vNear; varying float vUp; float gold, rib;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        gold = smoothstep(.1, .3, (diffuseColor.r + diffuseColor.g) * .5 - diffuseColor.b);
        rib = mix(.26, .84, smoothstep(-.8, .6, vNear));
        diffuseColor.rgb *= mix(vec3(rib) * mix(vec3(.93, .96, 1.04), vec3(1.), rib), vec3(1.22, .98, .62), gold);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(.62, .24, gold);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(0., .72, gold);')
      // ночная подсветка снизу: у земли ярко, к кроне мягче, дальние рёбра в тени
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= mix(rib * rib * mix(1.25, .8, smoothstep(0., 50., vUp)), 1.15, gold);');
  };
}

function baiterek() {
  if (MODELS.baiterek) {
    const g = fromModel(MODELS.baiterek, 97 * 0.75);
    g.traverse((o) => { if (o.isMesh) towerLook(o.material); });
    g.userData = { h: 97 * 0.75, name: 'БӘЙТЕРЕК', ru: 'Байтерек' };
    return g;
  }
  const g = new THREE.Group();
  const S = 0.75, H = 97 * S;
  const white = WHITE();
  g.add(mesh(new THREE.CylinderGeometry(16 * S, 18 * S, 2.5, 40), M({ color: 0xe9e4da, roughness: 0.8 }), 0, 1.25));
  g.add(mesh(new THREE.CylinderGeometry(9 * S, 11 * S, 6 * S, 32), white, 0, 2.5 + 3 * S));
  g.add(mesh(new THREE.CylinderGeometry(2.4 * S, 2.6 * S, 0.75 * H, 16), white, 0, 0.375 * H)); // шахта лифта
  // профиль ствола: радиус от высоты — сужается, потом раскрывается кроной
  const prof = [[7.5, 0.02], [5.5, 0.25], [3.6, 0.52], [4.4, 0.66], [8.5, 0.76], [11.8, 0.84], [12, 0.9], [9.5, 0.97]];
  const N = 16;
  for (const twist of [0.55, -0.55]) {
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * Math.PI * 2;
      const pts = prof.map(([r, h], k) => {
        const a = a0 + twist * (k / (prof.length - 1)) * Math.sin(Math.PI * h); // лёгкое переплетение
        return new THREE.Vector3(Math.cos(a) * r * S, h * H, Math.sin(a) * r * S);
      });
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, 0.32, 5), white));
    }
  }
  // золотой шар диаметром 22 м
  const ball = mesh(new THREE.SphereGeometry(11 * S, 40, 28), M({ color: 0xf2b632, metalness: 0.9, roughness: 0.18, emissive: 0x7a4a00, emissiveIntensity: 0.45 }), 0, 0.86 * H);
  g.add(ball);
  g.userData = { h: H, name: 'БӘЙТЕРЕК', ru: 'Байтерек' };
  return g;
}

// ---------- Хан Шатыр: прозрачный шатёр на эллипсе, наклонная мачта ----------
// Собран по фотографиям: зелёный холм с лестницей, каменное кольцо с круглыми окнами,
// серебристый шатёр из панелей «в разбежку», тёмная решётка наверху и наклонный шпиль.
// Ночью шатёр светится и плавно меняет цвет (userData.show).
function khanShatyr() {
  const root = new THREE.Group(), g = new THREE.Group(); root.add(g);
  g.rotation.y = .85; g.scale.set(.82, .9, .82);                                   // входом к тому, кто подбегает
  const add = (geo, m, x = 0, y = 0, z = 0, ry = 0, to = g) => { const o = mesh(geo, m, x, y, z); o.rotation.y = ry; to.add(o); return o; };
  const lathe = (pts, n, m) => { const o = add(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n), m); o.rotation.y = Math.PI; return o; };
  const led = (m, glow) => { m.userData.led = true; m.userData.glow = glow; return m; };
  const grass = led(M({ color: 0x6ba84a, roughness: 1 }), .06), stone = led(M({ color: 0xcfc4b4, roughness: .9 }), .24), dark = led(M({ color: 0x3a3d42, roughness: .6 }), .22);
  const steel = led(M({ color: 0xf2f5f7, roughness: .35, metalness: .3 }), .42), step = led(M({ color: 0x8d8a86, roughness: .9 }), .2);
  seasonal.push({ m: grass, summer: 0x6ba84a, snow: 0xf2f7fb });
  // холм и каменное кольцо
  lathe([[37, 0], [36, .5], [33.4, 2.2], [31, 4.1], [30.2, 4.35]], 72, grass);
  const slab = canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#cdc3b5'; c.fillRect(0, 0, w, h); for (let r = 0; r < 6; r++) for (let k = 0; k < 8; k++) { c.fillStyle = ['#d2c8ba', '#c8beb0', '#cfc6b9'][(r * 5 + k) % 3]; c.fillRect(k * 32 + (r % 2) * 16 + 1, r * 21.3 + 1, 30, 19.6); } }, 22, 1);
  const ringM = led(M({ map: slab, emissiveMap: slab, roughness: .9 }), .24);
  lathe([[30.6, 3.9], [30.4, 4.5], [28.4, 5.35], [25.4, 6.3], [22.6, 7]], 96, ringM);
  // круглые окна-фонари по кольцу
  const glassDay = led(M({ color: 0x8fc4bf, roughness: .15, metalness: .3, emissive: 0x1c3a38 }), .95);
  for (let i = 0; i < 26; i++) {
    const a = (i + .5) / 26 * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < .2) continue;
    const P = new THREE.Group(); P.position.set(Math.sin(a) * 28.7, 5.25, Math.cos(a) * 28.7); P.rotation.y = a; g.add(P);
    const tube = mesh(new THREE.CylinderGeometry(.92, .92, 1.7, 18), steel); tube.rotation.x = 1.1; P.add(tube);
    const pane = mesh(new THREE.CylinderGeometry(.76, .76, .06, 18), i % 3 ? glassDay : dark, 0, .4, .78); pane.rotation.x = 1.1; P.add(pane);
  }
  // шатёр: профиль снят с фото, вершина смещена
  const Y0 = 6.95, H = 30.5, R0 = 22.9;
  const prof = [[0, 1], [.05, .93], [.12, .815], [.2, .7], [.3, .575], [.4, .47], [.5, .385], [.6, .318], [.7, .265], [.8, .22], [.875, .188]];
  const smoothProf = new THREE.CatmullRomCurve3(prof.map(([u, r]) => new THREE.Vector3(r, u, 0)));
  const lean = (o) => { const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const u = Math.max(0, (p.getY(i) - Y0) / H); p.setX(i, p.getX(i) + 2.3 * u * u); } o.geometry.computeVertexNormals(); };
  const panels = canvasTex(1024, 1024, (c, w, h) => {
    c.fillStyle = '#cfdbe6'; c.fillRect(0, 0, w, h);
    const N = 16, R = 26;
    for (let r = 0; r < R; r++) for (let k = -1; k < N; k++) {
      const x = k * w / N + (r % 2) * w / N / 2, y = r * h / R, v = (r * 7 + k * 13 + 91) % 5;
      const q = c.createLinearGradient(x, 0, x + w / N, 0); q.addColorStop(0, ['#e3ebf2', '#d3dee8', '#dce6ee', '#c8d5e1', '#dfe8ef'][v]); q.addColorStop(1, ['#c3d0dd', '#bccbd9', '#c9d5e0', '#b6c6d5', '#c5d2de'][v]);
      c.fillStyle = q; c.fillRect(x + 1.5, y + 1.5, w / N - 3, h / R - 3);
    }
    c.strokeStyle = 'rgba(120,140,160,.75)'; c.lineWidth = 3; for (let k = 0; k <= N; k++) { c.beginPath(); c.moveTo(k * w / N, 0); c.lineTo(k * w / N, h); c.stroke(); }
    c.fillStyle = 'rgba(105,122,142,.5)'; for (const v of [.3, .46, .6, .73, .86]) c.fillRect(0, h * (1 - v), w, 7);
  }, 6, 1);
  const tentM = led(M({ map: panels, emissiveMap: panels, color: 0xf3f7fb, roughness: .34, metalness: .32 }), .5);
  const tentPts = []; for (let i = 0; i <= 44; i++) { const v = smoothProf.getPoint(i / 44); tentPts.push([v.x * R0, Y0 + v.y * H]); }
  const tent = lathe(tentPts, 96, tentM); tent.rotation.y = 0; lean(tent);
  // нижний кант, белый пояс с окошками, решётка и крышка
  const rim = lathe([[23.15, 6.75], [23.2, 7.1], [22.7, 7.25]], 96, steel);
  const at = (u) => 2.3 * u * u, belt = Y0 + H * .875;
  const cyl = (r1, r0, h, m, y, n = 36) => add(new THREE.CylinderGeometry(r1, r0, h, n), m, at((y - Y0) / H), y, 0);
  cyl(3.95, 4.42, 1.5, steel, belt + .7);
  for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, y = belt + .75; add(new THREE.BoxGeometry(.5, .6, .12), dark, at((y - Y0) / H) + Math.sin(a) * 4.17, y, Math.cos(a) * 4.17, a); }
  cyl(2.55, 3.85, 3.1, dark, belt + 3);
  for (let k = 0; k < 7; k++) { const y = belt + 1.65 + k * .45, r = 3.98 - k * .195; cyl(r, r + .06, .17, k % 2 ? stone : steel, y); }
  cyl(2.35, 2.62, .3, steel, belt + 4.7); cyl(1.1, 2.3, .55, steel, belt + 5.1);
  // шпиль продолжает наклон
  { const s = add(new THREE.CylinderGeometry(.09, .5, 19, 12), steel, at(1.04) + .95, belt + 14.4, 0); s.rotation.z = -.095; const t = add(new THREE.SphereGeometry(.26, 10, 8), glassDay, at(1.04) + 1.86, belt + 23.9, 0); }
  // лестница, тёмный портал и вход
  for (let k = 0; k < 13; k++) { const u = k / 12, z = 38.6 - u * 8.4, w = 17.5 - u * 5.4; add(new THREE.BoxGeometry(w, .36, .9), step, 0, .1 + u * 4, z); add(new THREE.BoxGeometry(w - .1, .05, .1), stone, 0, .3 + u * 4, z + .44); }
  add(new THREE.BoxGeometry(12, 3.9, 8.6), step, 0, 1.9, 31);
  for (const s of [-1, 1]) { const wl = add(new THREE.BoxGeometry(.7, 1.5, 12.4), dark, s * 8.1, 2.55, 34.4); wl.rotation.set(.43, s * .3, 0, 'YXZ'); add(new THREE.BoxGeometry(1.1, 4.4, 6.4), dark, s * 6.7, 5.4, 28.6); }
  add(new THREE.BoxGeometry(14.6, 1.75, 6.6), dark, 0, 7.4, 28.6); add(new THREE.BoxGeometry(15, .16, 6.9), steel, 0, 8.33, 28.6);
  const door = canvasTex(512, 160, (c, w, h) => { c.fillStyle = '#1d2c38'; c.fillRect(0, 0, w, h); for (let k = 0; k < 12; k++) { const q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#9fc3cf'); q.addColorStop(1, '#f0c98a'); c.fillStyle = q; c.fillRect(k * 42.7 + 3, 6, 37, h - 10); } c.fillStyle = '#1d2c38'; c.fillRect(0, 62, w, 6); });
  add(new THREE.PlaneGeometry(12.2, 2.9), led(M({ map: door, emissiveMap: door, roughness: .3 }), 1), 0, 5.25, 31.2);
  const sign = canvasTex(1024, 128, (c, w, h) => {
    c.fillStyle = '#2c2f34'; c.fillRect(0, 0, w, h); c.fillStyle = '#f7f9fb'; c.font = '900 92px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ХАН ШАТЫР', w / 2, h / 2 + 5);
    c.strokeStyle = '#e2b95a'; c.lineWidth = 8; for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const x = w / 2 + s * (345 + k * 56); for (const d of [-1, 1]) { c.beginPath(); c.arc(x + d * 11, 58, 11, d > 0 ? 3.4 : -.3, d > 0 ? 8 : -4.9, d < 0); c.stroke(); } c.beginPath(); c.moveTo(x, 58); c.lineTo(x, 100); c.stroke(); }
  });
  add(new THREE.PlaneGeometry(14, 1.72), led(M({ map: sign, emissiveMap: sign, roughness: .5, emissive: 0x555555 }), 1), 0, 7.4, 31.93);
  // ели на склоне, клумбы и флаги перед входом
  const fir = led(M({ color: 0x2f6b45, roughness: 1, flatShading: true }), .06), bark = led(M({ color: 0x6b4b34, roughness: 1 }), .06);
  seasonal.push({ m: fir, summer: 0x2f6b45, snow: 0xb9cfd0 });
  for (let i = 0; i < 26; i++) {
    const s = i % 2 ? 1 : -1, a = s * (.42 + (i >> 1) * .2), r = 34.4 + (i * 7 % 3) * .7, y = 1.3 - (i * 7 % 3) * .45, k = .8 + (i * 5 % 4) * .13, X = Math.sin(a) * r, Z = Math.cos(a) * r;
    add(new THREE.CylinderGeometry(.1, .13, .9, 5), bark, X, y + .4, Z); add(firCrown(3.7 * k), firMat(false), X, y, Z, i);
  }
  const bloom = [led(M({ color: 0xf08a24, roughness: 1 }), .1), led(M({ color: 0xe0447f, roughness: 1 }), .1)];
  for (const m of bloom) seasonal.push({ m, summer: m.color.getHex(), snow: 0xf4f8fb });
  for (const s of [-1, 1]) for (let r = 0; r < 2; r++) for (let k = 0; k < 11; k++) { const a = s * (.31 + k * .034), R = 37.5 + r * .8; add(new THREE.IcosahedronGeometry(.42, 0), bloom[(r + k) % 2], Math.sin(a) * R, .3, Math.cos(a) * R, k); }
  const cloth = [0x19a9c4, 0xffffff, 0xd9303a, 0xf2b52b].map((c) => led(M({ color: c, roughness: .8, side: THREE.DoubleSide }), .3));
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const a = s * (.36 + k * .075), R = 39.4, X = Math.sin(a) * R, Z = Math.cos(a) * R; add(new THREE.CylinderGeometry(.06, .09, 8.4, 6), steel, X, 4.2, Z); add(new THREE.PlaneGeometry(1, 2.3, 3, 1), cloth[k], X + .55, 7, Z, -.4); }

  root.userData = { h: 55, name: 'ХАН ШАТЫР', ru: 'Хан Шатыр' };
  // ночная подсветка: цвет плавно идёт по кругу, как на настоящем
  const glow = new THREE.Color(), HUES = [0x1f7fe0, 0x18b8b0, 0x7a3fe0, 0xd8327f, 0xf09a2c];
  const A = HUES.map((h) => new THREE.Color(h));
  root.userData.show = (night, sec) => {
    if (!night) return;
    const k = sec / 5 % A.length, a = A[k | 0], b = A[((k | 0) + 1) % A.length], f = THREE.MathUtils.smoothstep(k % 1, .35, 1);
    tentM.userData.baseE.copy(glow.copy(a).lerp(b, f)).multiplyScalar(.8);
  };
  return root;
}

// ---------- Акорда: белый мрамор, сине-золотой купол, золотой шпиль ----------
function akorda() {
  if (MODELS.akorda) { const g = fromModel(MODELS.akorda, 52); g.userData = { h: 52, name: 'АҚОРДА', ru: 'Акорда' }; return g; }
  const g = new THREE.Group();
  const facade = canvasTex(64, 64, (c, w, h) => {
    c.fillStyle = '#f5f2ea'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#8eb4cf'; c.fillRect(20, 14, 24, 38);
    c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(20, 14, 24, 6);
  }, 18, 5);
  const fm = M({ map: facade, roughness: 0.6 });
  const white = WHITE(), gold = GOLD();
  g.add(mesh(new THREE.BoxGeometry(48, 16, 30), fm, 0, 8));
  for (const x of [-34, 34]) g.add(mesh(new THREE.BoxGeometry(22, 11, 24), fm, x, 5.5));
  g.add(mesh(new THREE.BoxGeometry(49, 0.8, 31), gold, 0, 16.3));        // золотой карниз
  // барабан с колоннадой
  g.add(mesh(new THREE.CylinderGeometry(9, 9, 10, 40), white, 0, 21.5));
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    g.add(mesh(new THREE.CylinderGeometry(0.45, 0.45, 9, 8), white, Math.cos(a) * 10, 21.2, Math.sin(a) * 10));
  }
  g.add(mesh(new THREE.CylinderGeometry(10.6, 10.6, 1, 40), white, 0, 26.6));
  // купол: синий с золотыми рёбрами
  const domeTex = canvasTex(512, 128, (c, w, h) => {
    c.fillStyle = '#1d5fae'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#f0b43a';
    for (let i = 0; i < 16; i++) c.fillRect(i * w / 16 - 3, 0, 6, h);
    c.fillRect(0, h - 10, w, 10);
  });
  const dome = mesh(new THREE.SphereGeometry(9.8, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), M({ map: domeTex, roughness: 0.3, metalness: 0.35 }), 0, 27);
  dome.scale.y = 1.15;
  g.add(dome);
  g.add(mesh(new THREE.CylinderGeometry(1.4, 1.8, 3, 16), gold, 0, 39));
  g.add(mesh(new THREE.ConeGeometry(1.1, 12, 12), gold, 0, 46.5));
  // солнце на шпиле
  const sun = mesh(new THREE.TorusGeometry(1.6, 0.25, 8, 24), gold, 0, 53.5);
  g.add(sun);
  g.add(mesh(new THREE.SphereGeometry(0.9, 16, 12), gold, 0, 53.5));
  g.userData = { h: 55, name: 'АҚОРДА', ru: 'Акорда' };
  return g;
}

// ---------- мечеть Хазрет Султан: белая, 1 большой + 8 малых куполов, 4 минарета ----------
function hazretSultan() {
  if (MODELS.hazrat) { const g = fromModel(MODELS.hazrat, 50); g.userData = { h: 50, name: 'ӘЗІРЕТ СҰЛТАН', ru: 'Мечеть Хазрет Султан' }; return g; }
  const g = new THREE.Group();
  const S = 0.6;
  const arches = canvasTex(64, 64, (c, w, h) => {
    c.fillStyle = '#f7f5f0'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#9fbfd6';
    c.beginPath(); c.moveTo(18, 58); c.lineTo(18, 26); c.quadraticCurveTo(32, 6, 46, 26); c.lineTo(46, 58); c.fill();
    c.strokeStyle = '#d7b56d'; c.lineWidth = 3; c.stroke();
  }, 12, 2);
  const white = WHITE(), gold = GOLD();
  const W = 60 * S, Hb = 20 * S;
  g.add(mesh(new THREE.BoxGeometry(W, Hb, W), M({ map: arches, roughness: 0.6 }), 0, Hb / 2));
  g.add(mesh(new THREE.BoxGeometry(W + 1, 0.8, W + 1), gold, 0, Hb + 0.4));
  // центральный купол 51 м, диаметр 28 м
  const R = 14 * S;
  g.add(mesh(new THREE.CylinderGeometry(R * 1.05, R * 1.1, 8 * S, 32), white, 0, Hb + 4 * S));
  const dome = mesh(new THREE.SphereGeometry(R, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2), white, 0, Hb + 8 * S);
  dome.scale.y = 1.25;
  g.add(dome);
  g.add(mesh(new THREE.TorusGeometry(R * 1.02, 0.35, 6, 40), gold, 0, Hb + 8 * S).rotateX(Math.PI / 2));
  const tipY = Hb + 8 * S + R * 1.25;
  g.add(mesh(new THREE.ConeGeometry(0.6, 5, 10), gold, 0, tipY + 2.5));
  const cres = mesh(new THREE.TorusGeometry(1.1, 0.18, 6, 20, Math.PI * 1.4), gold, 0, tipY + 6);
  cres.rotation.z = Math.PI * 0.8;
  g.add(cres);
  // 8 малых куполов
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, big = i % 2 === 0;
    const r = (big ? 10.45 : 7.6) / 2 * S * 1.15, dist = big ? R * 1.7 : R * 1.95;
    const x = Math.cos(a) * dist, z = Math.sin(a) * dist;
    g.add(mesh(new THREE.CylinderGeometry(r, r, 2.5 * S, 20), white, x, Hb + 1.2 * S, z));
    const d = mesh(new THREE.SphereGeometry(r, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), white, x, Hb + 2.5 * S, z);
    d.scale.y = 1.2;
    g.add(d);
    g.add(mesh(new THREE.ConeGeometry(0.25, 2.2, 8), gold, x, Hb + 2.5 * S + r * 1.2 + 1, z));
  }
  // 4 минарета по 77 м
  const Hm = 77 * S;
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const mx = x * (W / 2 + 2), mz = z * (W / 2 + 2);
    g.add(mesh(new THREE.CylinderGeometry(1.25, 1.6, Hm * 0.88, 12), white, mx, Hm * 0.44, mz));
    for (const k of [0.55, 0.78]) {
      g.add(mesh(new THREE.CylinderGeometry(2.1, 1.7, 0.9, 12), white, mx, Hm * k, mz));
      g.add(mesh(new THREE.TorusGeometry(2.1, 0.12, 4, 16), gold, mx, Hm * k + 0.5, mz).rotateX(Math.PI / 2));
    }
    g.add(mesh(new THREE.ConeGeometry(1.4, Hm * 0.12, 12), white, mx, Hm * 0.94, mz));
    g.add(mesh(new THREE.ConeGeometry(0.25, 3, 8), gold, mx, Hm + 1.5, mz));
  }
  g.userData = { h: Hm + 3, name: 'ӘЗІРЕТ СҰЛТАН', ru: 'Мечеть Хазрет Султан' };
  return g;
}

// =================== проспект Мәңгілік Ел ===================

// Триумфальная арка «Мәңгілік Ел» — ворота через весь проспект: курьер пробегает под ней.
// Опоры стоят за обоими тротуарами, поэтому проход свободен на любой улице.
const GATE_X = -6, GATE_IN = 30;                     // центр и ширина проёма
function triumphArch() {
  const g = new THREE.Group();
  const marble = M({ color: 0xf3efe6, roughness: 0.55 });
  const carvedT = (rx, ry) => canvasTex(128, 128, (c, w, h) => {      // резной орнамент на мраморе
    c.fillStyle = '#f1ece0'; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(150,132,98,0.6)'; c.lineWidth = 4;
    c.strokeRect(6, 6, w - 12, h - 12);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {              // қошқар мүйіз
      c.beginPath(); c.moveTo(64, 64 + sy * 40);
      c.bezierCurveTo(64 + sx * 10, 64 + sy * 6, 64 + sx * 48, 64 + sy * 6, 64 + sx * 42, 64 + sy * 32);
      c.bezierCurveTo(64 + sx * 38, 64 + sy * 46, 64 + sx * 20, 64 + sy * 40, 64 + sx * 26, 64 + sy * 28); c.stroke();
    }
  }, rx, ry);
  const bronze = M({ color: 0x3b3a36, metalness: 0.6, roughness: 0.45 });
  const gold = M({ color: 0xe2a93a, metalness: 0.25, roughness: 0.4, emissive: 0x6b4300, emissiveIntensity: 0.4 });
  const W = 44, H = 27, D = 10, R = GATE_IN / 2, SPRING = 11, RISE = 9;
  // тело арки: прямоугольник с пологим сводом
  const shape = new THREE.Shape();
  shape.moveTo(-W / 2, 0); shape.lineTo(-W / 2, H); shape.lineTo(W / 2, H); shape.lineTo(W / 2, 0); shape.lineTo(R, 0); shape.lineTo(R, SPRING);
  shape.absellipse(0, SPRING, R, RISE, 0, Math.PI, false, 0);
  shape.lineTo(-R, 0);
  const body = new THREE.ExtrudeGeometry(shape, { depth: D, bevelEnabled: false, curveSegments: 28 });
  body.translate(0, 0, -D / 2);
  g.add(mesh(body, marble));
  // золотая кайма по своду
  const rim = new THREE.Shape();
  rim.absellipse(0, SPRING, R + 0.9, RISE + 0.9, 0, Math.PI, false, 0);
  rim.absellipse(0, SPRING, R - 0.15, RISE - 0.15, Math.PI, 0, true, 0);
  const rimG = new THREE.ExtrudeGeometry(rim, { depth: D + 0.5, bevelEnabled: false, curveSegments: 28 });
  rimG.translate(0, 0, -D / 2 - 0.25);
  g.add(mesh(rimG, gold));
  const pier = (W - GATE_IN) / 2, carved = M({ map: carvedT(2, 4), roughness: 0.6 });
  for (const sx of [-1, 1]) {
    const x = sx * (R + pier / 2);
    g.add(mesh(new THREE.BoxGeometry(pier + 0.8, 1.6, D + 1.2), marble, x, 0.8));       // цоколь
    for (const f of [-1, 1]) {
      const z = f * (D / 2);
      g.add(mesh(new THREE.BoxGeometry(pier - 1.6, 15, 0.3), carved, x, 10, z + f * 0.1));
      g.add(mesh(new THREE.BoxGeometry(2.8, 6.4, 0.3), M({ color: 0xd9d0bd, roughness: 0.8 }), x, 5.4, z + f * 0.3));
      g.add(mesh(new THREE.CapsuleGeometry(0.6, 2.7, 4, 8), bronze, x, 4.4, z + f * 0.8));  // фигура в нише
      g.add(mesh(new THREE.SphereGeometry(0.48, 10, 8), bronze, x, 7, z + f * 0.8));
      const coat = mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.4, 24), gold, x, 13.4, z + f * 0.4);
      coat.rotation.x = Math.PI / 2; g.add(coat);
    }
    for (const e of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.9, H - 5, D + 0.8), marble, x + e * (pier / 2 - 0.45), (H - 5) / 2));   // пилястры
  }
  g.add(mesh(new THREE.BoxGeometry(W + 1.6, 0.9, D + 1.8), marble, 0, H - 4.8));
  g.add(mesh(new THREE.BoxGeometry(W + 2.4, 1.2, D + 2.6), marble, 0, H + 0.4));
  const att = 24;
  g.add(mesh(new THREE.BoxGeometry(att, 4.4, D * 0.7), marble, 0, H + 3.2));
  g.add(mesh(new THREE.BoxGeometry(att + 1, 0.7, D * 0.7 + 1), gold, 0, H + 5.6));
  const frieze = canvasTex(1024, 128, (c, w, h) => {
    c.fillStyle = '#f3efe6'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#b57f16'; c.font = '700 104px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('МӘҢГІЛІК ЕЛ', w / 2, h / 2 + 6);
  });
  const friezeM = M({ map: frieze, roughness: 0.6 });
  for (const f of [-1, 1]) {
    const word = mesh(new THREE.PlaneGeometry(26, 3.25), friezeM, 0, H - 2.2, f * (D / 2 + 0.06));
    if (f < 0) word.rotation.y = Math.PI;
    g.add(word);
    const sun = mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.3, 24), gold, 0, H + 3.2, f * (D * 0.35 + 0.15));
    sun.rotation.x = Math.PI / 2; g.add(sun);
  }
  g.userData = { h: H + 6, name: 'МӘҢГІЛІК ЕЛ', ru: 'Триумфальная арка' };
  return g;
}

// Ботанический сад: ограда, ворота с надписью, стеклянная оранжерея, много деревьев
function botanicalGarden() {
  const g = new THREE.Group();
  const L = 140;
  const fence = M({ color: 0x2f3b33, metalness: 0.5, roughness: 0.5 });
  for (let z = -L / 2; z <= L / 2; z += 3) g.add(mesh(new THREE.BoxGeometry(0.1, 1.8, 0.1), fence, 18, 0.9, z));
  g.add(mesh(new THREE.BoxGeometry(0.08, 0.08, L), fence, 18, 1.7, 0));
  g.add(mesh(new THREE.BoxGeometry(0.08, 0.08, L), fence, 18, 0.4, 0));
  // ворота
  const sign = canvasTex(512, 96, (c, w, h) => {
    c.fillStyle = '#245a3a'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffffff'; c.font = '800 44px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('БОТАНИКАЛЫҚ БАҚ', w / 2, h / 2 + 2);
  });
  for (const z of [-4, 4]) g.add(mesh(new THREE.BoxGeometry(0.8, 5, 0.8), M({ color: 0xe7e1d4, roughness: 0.8 }), 18, 2.5, z));
  g.add(mesh(new THREE.BoxGeometry(0.4, 1.6, 9.5), [M({ map: sign }), M({ map: sign }), M({ color: 0x245a3a }), M({ color: 0x245a3a }), M({ color: 0x245a3a }), M({ color: 0x245a3a })], 18, 5.4, 0));
  // оранжерея — стеклянный купол
  const dome = mesh(new THREE.SphereGeometry(14, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), M({ color: 0xbfe3ec, roughness: 0.1, metalness: 0.4, transparent: true, opacity: 0.75 }), -12, 0, 10);
  dome.scale.y = 0.8;
  g.add(dome);
  // деревья: тёмные и светлые кроны, ели
  const leaf = [M({ color: 0x3f7f35, roughness: 0.9, flatShading: true }), M({ color: 0x6aaa3f, roughness: 0.9, flatShading: true }), M({ color: 0x5f8f86, roughness: 0.8, flatShading: true })];
  const trunk = M({ color: 0x5e4a3a });
  for (let i = 0; i < 70; i++) {
    const x = 16 - Math.random() * 40, z = (Math.random() - 0.5) * L;
    if (Math.hypot(x + 12, z - 10) < 15) continue;
    const k = (Math.random() * 3) | 0, sc = 0.8 + Math.random() * 0.8;
    g.add(mesh(new THREE.CylinderGeometry(0.15 * sc, 0.2 * sc, 2.5 * sc, 6), trunk, x, 1.25 * sc, z));
    g.add(k === 2 ? mesh(new THREE.ConeGeometry(1.5 * sc, 4.5 * sc, 8), leaf[2], x, 4 * sc, z) : mesh(new THREE.IcosahedronGeometry(1.8 * sc, 0), leaf[k], x, 3.6 * sc, z));
  }
  g.userData = { h: 12, name: 'БОТАНИКАЛЫҚ БАҚ', ru: 'Ботанический сад' };
  return g;
}

// EXPO: стеклянный шар «Нұр Әлем» (в жизни 80 м в диаметре, 100 м высотой) и павильоны вокруг
function nurAlem() {
  if (MODELS.nuralem) { const g = dressNurAlem(fromModel(MODELS.nuralem, 50)); g.userData = { h: 50, name: 'НҰР ӘЛЕМ · EXPO', ru: 'Шар «Нур Алем», EXPO-2017' }; return g; }
  const g = new THREE.Group();
  const R = 21;
  const grid = canvasTex(512, 256, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#cfe8f6'); gr.addColorStop(0.5, '#6aa9d6'); gr.addColorStop(1, '#2f6f9e');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(235,245,252,0.75)'; c.lineWidth = 2;
    for (let i = -16; i < 32; i++) {                                     // треугольная сетка
      c.beginPath(); c.moveTo(i * 24, 0); c.lineTo(i * 24 + h * 0.6, h); c.stroke();
      c.beginPath(); c.moveTo(i * 24, 0); c.lineTo(i * 24 - h * 0.6, h); c.stroke();
    }
    for (let j = 0; j <= h; j += 32) { c.beginPath(); c.moveTo(0, j); c.lineTo(w, j); c.stroke(); }
  });
  const sphere = mesh(new THREE.SphereGeometry(R, 48, 32), M({ map: grid, roughness: 0.12, metalness: 0.55 }), 0, R + 6, 0);
  g.add(sphere);
  g.add(mesh(new THREE.CylinderGeometry(R * 0.7, R * 0.85, 8, 40), M({ color: 0xdfe4e8, roughness: 0.6 }), 0, 4, 0));
  // изогнутые серебристые павильоны вокруг
  const pav = M({ color: 0xc9d1d8, roughness: 0.35, metalness: 0.5 });
  const glassP = M({ color: 0x8ab8d6, roughness: 0.15, metalness: 0.4 });
  for (let i = 0; i < 5; i++) {
    const a0 = -0.9 + i * 0.5;
    const ring = mesh(new THREE.CylinderGeometry(R + 18, R + 18, 10 + (i % 2) * 4, 40, 1, true, a0, 0.4), i % 2 ? glassP : pav, 0, 5 + (i % 2) * 2, 0);
    ring.material.side = THREE.DoubleSide;
    g.add(ring);
  }
  g.add(mesh(new THREE.CylinderGeometry(R + 30, R + 30, 0.25, 48), M({ color: 0xd7d3cb, roughness: 0.9 }), 0, 0.12, 0));
  g.userData = { h: 2 * R + 6, name: 'НҰР ӘЛЕМ · EXPO', ru: 'Шар «Нур Алем», EXPO-2017' };
  return g;
}

// MEGA Silk Way — самостоятельная стилизованная геометрия по мотивам
// реального ТРЦ: панорамное остекление, волнообразный козырёк и центральный вход.
function megaSilkWay(){
  const g=new THREE.Group(),W=39;
  const stone=M({color:0xe5dfce,roughness:.72});
  const roof=M({color:0xf5f1e2,roughness:.39,metalness:.15,side:THREE.DoubleSide});
  const soffit=M({color:0xd2a66a,roughness:.48,metalness:.13,side:THREE.DoubleSide});
  const frame=M({color:0xdce6e8,roughness:.32,metalness:.38});
  const dark=M({color:0x203648,roughness:.45});
  const led=M({color:0xffe6b5,emissive:0xffbf62,emissiveIntensity:.38});
  led.userData.nightEdge=true;
  const block=(mat,x,y,z,w,h,d)=>g.add(mesh(new THREE.BoxGeometry(w,h,d),mat,x,y+h/2,z));
  const front=x=>16+4.4*Math.cos(x/W*Math.PI/2);
  const top=x=>13.4+3.75*Math.cos(x/W*Math.PI/2)+.95*Math.sin(x/W*Math.PI);
  // Панели остекления и мягко освещённые интерьеры — всего два атласа.
  function glassMap(night){
    return canvasTex(1024,384,(c,w,h)=>{
      const grad=c.createLinearGradient(0,0,w*.28,h);
      if(night){grad.addColorStop(0,'#17151a');grad.addColorStop(.48,'#b98246');grad.addColorStop(1,'#ffe4af');}
      else {grad.addColorStop(0,'#c8e7ef');grad.addColorStop(.28,'#7fa9bd');grad.addColorStop(.63,'#34566d');grad.addColorStop(1,'#a2aeb4');}
      c.fillStyle=grad;c.fillRect(0,0,w,h);
      const nx=40,ny=7,dx=w/nx,dy=h/ny;
      for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
        const x=i*dx,y=j*dy;
        c.fillStyle=night?((i*13+j*7)%11<3?'#111c2a':'#e9b364') : ((i*7+j*11)%13<5?'#223c5544':'#edfcff20');
        c.fillRect(x+2,y+2,dx-4,dy-4);
        if(j>=4){
          c.fillStyle=night?'#ffe7a7':'#d0b78c';
          c.fillRect(x+5,y+dy*.24,dx-10,dy*.18);
        }
      }
      c.fillStyle=night?'#21252a':'#b4c6c8';
      for(let i=0;i<=nx;i++)c.fillRect(i*dx-1.1,0,2.2,h);
      for(let j=0;j<=ny;j++)c.fillRect(0,j*dy-1.6,w,3.2);
      for(const j of [3,5])c.fillRect(0,j*dy-3,w,6);
    });
  }
  const glass=M({map:glassMap(false),emissiveMap:glassMap(true),emissiveIntensity:.82,roughness:.27,metalness:.21,side:THREE.DoubleSide});
  glass.userData.nightWindows=true;
  function surface(mat,fn,nx=36,ny=1){
    const p=[],uv=[],indices=[];
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const u=i/nx,v=j/ny;p.push(...fn((u*2-1)*W,v));uv.push(u,v);
    }
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      const a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;
      indices.push(a,b,d,a,d,c);
    }
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();
    g.add(mesh(geo,mat));
  }
  // Глухой объём за стеклом: боковые стены не прозрачные, ничего не просвечивает.
  block(dark,0,.22,-1,77,12.1,31.8);
  for(const x of [-38.75,38.75])block(stone,x,.25,0,.6,12.8,34);
  block(stone,0,.2,-17,78,12.8,1);
  surface(glass,(x,v)=>[x,.45+v*(top(x)-1.13),front(x)],40,7);
  surface(stone,(x,v)=>[x,.18+.29*v,front(x)+.015],40,1);
  surface(stone,(x,v)=>[x,12.85+v*Math.max(0,top(x)-.17-12.85),-17.2],40,1);
  for(const sign of [-1,1]){
    const x=sign*38.96,h=top(x)-.33;
    block(stone,x,12.65,-.2,.4,Math.max(.2,h-12.65),34.2);
  }
  // Козырёк нависает над входом; верхняя и нижняя плоскости имеют реальные объёмы.
  const roofZ=(x,v)=>THREE.MathUtils.lerp(-18.4,front(x)+4.0,v);
  const roofY=(x,v)=>top(x)-.8*Math.sin(v*Math.PI)+.35*(1-v);
  surface(roof,(x,v)=>[x,roofY(x,v),roofZ(x,v)],40,5);
  surface(soffit,(x,v)=>[x,roofY(x,v)-.52,roofZ(x,v)],40,5);
  surface(roof,(x,v)=>[x,top(x)-.52+.52*v,front(x)+4.0],40,1);
  surface(led,(x,v)=>[x,top(x)-.57+.10*v,front(x)+4.025],40,1);
  // Верхний светящийся кант и белые ребра главного входа.
  function rod(mat,a,b,r){
    const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),axis=B.clone().sub(A);
    const o=mesh(new THREE.CylinderGeometry(r*.78,r,axis.length(),9),mat);
    o.position.copy(A).addScaledVector(axis,.5);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),axis.normalize());g.add(o);
  }
  for(const x of [-29,-15,15,29]){
    const z=front(x)+2.6,h=top(x)-.58;
    rod(frame,[x,.3,z],[x,h*.62,z],.38);
    for(const k of [-1,1])rod(frame,[x,h*.62,z],[x+k*3.7,h-.08,z-.8],.22);
  }
  // Витражный главный вход, двери и прозрачные полосы по обеим сторонам.
  const entry=M({color:0x203c50,roughness:.22,metalness:.25,emissive:0x08151b});
  block(frame,0,.3,20.48,15.6,4.5,.42);
  for(let j=-3;j<=3;j++){
    block(entry,j*2.07,.44,20.73,1.88,4.02,.15);
    block(frame,j*2.07,.44,20.85,.075,4,.12);
    block(led,j*2.07,2.05,20.87,.62,.065,.065);
  }
  block(roof,0,4.75,21.17,17.5,.32,3.3);
  block(led,0,4.71,22.84,17.5,.095,.065);
  // Самостоятельно нарисованная вывеска — без фотографий/растровых фасадов.
  const logoMap=canvasTex(1024,224,(c,w,h)=>{
    c.clearRect(0,0,w,h);
    const colors=['#f14c48','#f7a833','#f8d645','#77bf59','#2eb8c7','#3484bd','#7662a8','#c24e87'];
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,b=a+.58,cx=108,cy=112;
      c.fillStyle=colors[i];c.beginPath();c.moveTo(cx,cy);
      c.lineTo(cx+Math.cos(a)*90,cy+Math.sin(a)*90);
      c.lineTo(cx+Math.cos(b)*57,cy+Math.sin(b)*57);c.closePath();c.fill();
    }
    c.textBaseline='middle';c.textAlign='left';c.font='900 110px sans-serif';
    c.strokeStyle='#f9eedc';c.lineWidth=7;c.strokeText('MEGA SILK WAY',220,115,785);
    c.fillStyle='#dc3035';c.fillText('MEGA SILK WAY',220,115,785);
  });
  const logo=M({map:logoMap,emissiveMap:logoMap,emissive:0x7d7d7d,emissiveIntensity:.65,transparent:true,alphaTest:.28,side:THREE.DoubleSide});
  logo.userData.nightEdge=true;
  g.add(mesh(new THREE.PlaneGeometry(26,5.68),logo,0,10.35,20.85));
  // Площадка перед зданием: ровный уровень земли, швы и небольшие клумбы.
  const paving=canvasTex(128,128,(c,w,h)=>{
    c.fillStyle='#d5cfc3';c.fillRect(0,0,w,h);c.strokeStyle='#b9b2a7';c.lineWidth=1.3;
    for(let i=0;i<4;i++){c.beginPath();c.moveTo(0,i*32);c.lineTo(w,i*32);c.stroke();c.beginPath();c.moveTo(i*32,0);c.lineTo(i*32,h);c.stroke();}
  },15,4);
  block(M({map:paving,roughness:.94}),0,0,5,83,.18,45.8);
  // Небольшая зона на входе не заходит на игровой тротуар.
  block(stone,0,.18,21.96,19,.14,2.8);
  const plants=M({color:0x718970,roughness:1});
  for(const x of [-32,32]){
    block(stone,x,.18,24,7,.47,1.8);
    block(plants,x,.65,24,6.6,.13,1.45);
  }
  g.userData={h:18,name:'MEGA SILK WAY',ru:'ТРЦ MEGA Silk Way · EXPO',mega:true};
  return g;
}

// Keruen на Достык: отдельный архитектурный силуэт, не копия модели MEGA.
// Стеклянный атриум, стальные колонны, зелёная вывеска и площадь с фонтаном.
function keruen(){
  const g=new THREE.Group();
  const stone=M({color:0xd7d5cf,roughness:.72}),silver=M({color:0xe0e6e9,roughness:.32,metalness:.43});
  const dark=M({color:0x293e4e,roughness:.42});
  const led=M({color:0xffe3bc,emissive:0xffbd77,emissiveIntensity:.38});
  led.userData.nightEdge=true;
  const block=(m,x,y,z,w,h,d)=>g.add(mesh(new THREE.BoxGeometry(w,h,d),m,x,y+h/2,z));
  function rod(m,a,b,r){
    const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),v=B.clone().sub(A);
    const o=mesh(new THREE.CylinderGeometry(r,r,v.length(),9),m);
    o.position.copy(A).addScaledVector(v,.5);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());g.add(o);
  }
  function glassTex(night){
    return canvasTex(1024,384,(c,w,h)=>{
      const gr=c.createLinearGradient(0,0,w*.35,h);
      if(night){gr.addColorStop(0,'#314151');gr.addColorStop(.45,'#dca96c');gr.addColorStop(1,'#ffe1a4');}
      else{gr.addColorStop(0,'#bce0ea');gr.addColorStop(.32,'#80b1c9');gr.addColorStop(.7,'#345a75');gr.addColorStop(1,'#91aebe');}
      c.fillStyle=gr;c.fillRect(0,0,w,h);
      const cols=32,rows=6,dx=w/cols,dy=h/rows;
      for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
        c.fillStyle=night?((i*11+j*19)%9<2?'#202b36':'#dcb678'):((i*5+j*13)%8<3?'#f4ffff30':'#163e5a25');
        c.fillRect(i*dx+2,j*dy+2,dx-4,dy-4);
        if(j>=3){
          c.fillStyle=night?'#ffedbb':'#d4bf99';
          c.fillRect(i*dx+6,j*dy+dy*.2,dx-12,dy*.12);
        }
      }
      c.fillStyle=night?'#25343b':'#c1d1d6';
      for(let i=0;i<=cols;i++)c.fillRect(i*dx-1,0,2,h);
      for(let j=0;j<=rows;j++)c.fillRect(0,j*dy-1,w,2);
      for(const j of [2,4])c.fillRect(0,j*dy-3,w,6);
    });
  }
  const glass=M({map:glassTex(false),emissiveMap:glassTex(true),emissiveIntensity:.82,roughness:.24,metalness:.28,side:THREE.DoubleSide});
  glass.userData.nightWindows=true;
  // Каменные боковые объёмы, широкие застеклённые витрины и ровный цоколь.
  block(dark,0,.22,-2.6,69,10.9,28.6);
  block(stone,0,.1,-3.2,71,.55,30.6);
  for(const x of [-34.5,34.5]){
    block(stone,x,.55,-3.4,.9,10.6,29.2);
    block(glass,x,.9,-3.2,1.04,9.2,25.4);
  }
  block(stone,0,.55,-17.25,70,10.6,.65);
  for(const x of [-24.6,24.6]){
    block(glass,x,.6,11.9,19.4,9.95,1);
    block(silver,x,10.65,12.1,20,.57,1.8);
    for(const y of [3.9,7.2])block(silver,x,y,12.45,19.5,.15,.22);
  }
  // Выступающая панорамная центральная часть в виде гранёного полукруга.
  const P=15.6,front=x=>14.6+2.25*Math.cos(x/P*Math.PI/2);
  const pos=[],uv=[],idx=[];
  for(let j=0;j<=2;j++)for(let i=0;i<=24;i++){
    const x=(i/12-1)*P,y=.6+j/2*11.6;
    pos.push(x,y,front(x)-.09*y);uv.push(i/24,j/2);
  }
  for(let j=0;j<2;j++)for(let i=0;i<24;i++){
    const a=j*25+i,b=a+1,c=a+25,d=b+25;idx.push(a,b,d,a,d,c);
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();
  g.add(mesh(geo,glass));
  for(const x of [-15,-10,-5,5,10,15]){
    rod(silver,[x,.56,front(x)+.15],[x,12.2,front(x)-.94],.19);
  }
  for(const y of [4.3,8.15,12.2])for(let i=0;i<16;i++){
    const a=(i/8-1)*P,b=((i+1)/8-1)*P;
    rod(y===12.2?silver:dark,[a,y,front(a)-.09*y+.06],[b,y,front(b)-.09*y+.06],y===12.2?.19:.075);
  }
  // Свод большого атриума: половина эллипсоида с геометрическими рёбрами.
  block(silver,0,11.12,-2.1,70.3,.48,31.4);
  const domeTex=canvasTex(256,128,(c,w,h)=>{
    const gr=c.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#e0edf0');gr.addColorStop(1,'#61869e');
    c.fillStyle=gr;c.fillRect(0,0,w,h);c.fillStyle='#becbd1';
    for(let i=0;i<16;i++)c.fillRect(i*w/16,0,1.3,h);
    for(let j=0;j<5;j++)c.fillRect(0,j*h/5,w,1.5);
  });
  const domeMat=M({map:domeTex,roughness:.28,metalness:.28,side:THREE.DoubleSide});
  const dome=mesh(new THREE.SphereGeometry(1,40,15,0,Math.PI*2,0,Math.PI*.5),domeMat,0,11.55,-1.6);
  dome.scale.set(30,5.6,14.1);g.add(dome);
  // Стальной козырёк и колонны перед главным входом.
  block(silver,0,5.6,17.2,25.4,.48,5.3);
  block(led,0,5.59,19.9,25.4,.09,.09);
  for(const x of [-11.3,-6.1,6.1,11.3]){
    rod(silver,[x,.35,19.1],[x,5.6,19.1],.25);
    block(stone,x,.18,19.1,.85,.17,.85);
  }
  block(dark,0,.3,16.6,12.9,4.25,.7);
  for(let i=-3;i<=3;i++){
    block(glass,i*1.74,.43,17.03,1.58,3.99,.1);
    block(silver,i*1.74,.43,17.13,.075,3.99,.08);
  }
  block(led,0,4.52,17.15,12.9,.09,.08);
  // Зелёная надпись характерна для оригинального Keruen; рисуем свой атлас.
  const logoMap=canvasTex(768,224,(c,w,h)=>{
    c.clearRect(0,0,w,h);
    const cols=['#79aa36','#f6c437','#ec7e2e','#df5352','#a14e9b','#3f97c5'];
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3;
      c.fillStyle=cols[i];c.beginPath();c.moveTo(105,105);
      c.lineTo(105+Math.cos(a)*74,105+Math.sin(a)*74);
      c.lineTo(105+Math.cos(a+.78)*52,105+Math.sin(a+.78)*52);c.closePath();c.fill();
    }
    c.textAlign='left';c.textBaseline='middle';c.font='900 142px sans-serif';
    c.strokeStyle='#e2eed5';c.lineWidth=7;c.strokeText('КЕРУЕН',205,112,550);
    c.fillStyle='#67b43b';c.fillText('КЕРУЕН',205,112,550);
  });
  const logo=M({map:logoMap,emissiveMap:logoMap,emissive:0x6e9b56,emissiveIntensity:.7,transparent:true,alphaTest:.29,side:THREE.DoubleSide});
  logo.userData.nightEdge=true;
  g.add(mesh(new THREE.PlaneGeometry(24,7),logo,0,12.15,16.9));
  // Площадь: плитка, ступени и гранитное кольцо небольшого фонтана.
  // Всё снаружи игровой полосы, без дополнительной физики или частиц.
  const paving=canvasTex(128,128,(c,w,h)=>{
    c.fillStyle='#bfc4c1';c.fillRect(0,0,w,h);c.strokeStyle='#969d9d';c.lineWidth=1.2;
    for(let i=0;i<4;i++){c.beginPath();c.moveTo(0,i*32);c.lineTo(w,i*32);c.stroke();c.beginPath();c.moveTo(i*32,0);c.lineTo(i*32,h);c.stroke();}
  },13,4);
  block(M({map:paving,roughness:.96}),0,0,3.6,76,.18,49.4);
  block(stone,0,.18,19.4,25,.14,4.1);
  block(stone,0,.32,18.4,23,.14,2.1);
  const water=M({color:0x70bbd3,roughness:.18,metalness:.25,emissive:0x0c2936});
  const rim=mesh(new THREE.TorusGeometry(2.04,.17,7,36),stone,0,.46,25.35);rim.rotation.x=-Math.PI/2;g.add(rim);
  g.add(mesh(new THREE.CylinderGeometry(2.02,2.13,.28,36),stone,0,.25,25.35));
  g.add(mesh(new THREE.CylinderGeometry(1.91,1.91,.06,36),water,0,.435,25.35));
  const plant=M({color:0x658b70,roughness:1});
  for(const x of [-18,18,-31,31]){
    block(stone,x,.18,24.1,4.2,.48,1.8);
    block(plant,x,.66,24.1,3.9,.18,1.48);
  }
  g.userData={h:17.5,name:'КЕРУЕН',ru:'ТРЦ Keruen · Достық',keruen:true};
  return g;
}

// =================== ещё левый берег ===================

// Пирамида — Дворец мира и согласия: светлый камень, верхушка из сине-жёлтого витража, на зелёном холме
function pyramid() {
  if (MODELS.pyramid) { const g = fromModel(MODELS.pyramid, 46); g.userData = { h: 46, name: 'ПИРАМИДА', ru: 'Дворец мира и согласия' }; return g; }
  const g = new THREE.Group();
  const B = 44, H = 42;
  g.add(mesh(new THREE.CylinderGeometry(B * 0.95, B * 1.05, 5, 4, 1), M({ color: 0x7fb85a, roughness: 1 }), 0, 2.5).rotateY(Math.PI / 4));
  const stone = canvasTex(64, 64, (c, w, h) => {
    c.fillStyle = '#e3dccd'; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(0,0,0,0.08)'; c.fillRect(0, 31, w, 2); c.fillRect(31, 0, 2, h);
  }, 10, 8);
  const body = mesh(new THREE.ConeGeometry(B / Math.SQRT2, H * 0.78, 4, 1), M({ map: stone, roughness: 0.85, flatShading: true }), 0, 5 + H * 0.39);
  body.rotation.y = Math.PI / 4;
  g.add(body);
  // витражная верхушка: жёлтые голуби на синем
  const glassT = canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = '#2d6fb3'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#f2c230';
    for (let i = 0; i < 6; i++) { const x = 20 + (i % 3) * 40, y = 30 + ((i / 3) | 0) * 50; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 10, y - 12, x + 22, y); c.quadraticCurveTo(x + 10, y - 4, x, y); c.fill(); }
  });
  const topH = H * 0.24;
  const tip = mesh(new THREE.ConeGeometry((B / Math.SQRT2) * 0.24, topH, 4, 1), M({ map: glassT, roughness: 0.2, metalness: 0.3, emissive: 0x2a3a50, emissiveIntensity: 0.5, flatShading: true }), 0, 5 + H * 0.78 + topH / 2 - 0.3);
  tip.rotation.y = Math.PI / 4;
  g.add(tip);
  g.userData = { h: H + 5, name: 'ПИРАМИДА', ru: 'Дворец мира и согласия' };
  return g;
}

// «Қазақ Елі»: белая стела на площади Независимости с золотым Самруком наверху
function kazakhEli() {
  if (MODELS.kazakheli) { const g = fromModel(MODELS.kazakheli, 62); g.userData = { h: 62, name: 'ҚАЗАҚ ЕЛІ', ru: 'Монумент «Казах Ели», площадь Независимости' }; return g; }
  const g = new THREE.Group();
  const H = 52, white = WHITE(), gold = GOLD();
  g.add(mesh(new THREE.CylinderGeometry(26, 26, 0.3, 48, 1, false, 0, Math.PI), M({ color: 0xd8d2c6, roughness: 0.9 }), 0, 0.15));
  g.add(mesh(new THREE.CylinderGeometry(6, 7, 3, 24), white, 0, 1.5));
  g.add(mesh(new THREE.CylinderGeometry(1.6, 2.2, H, 16), white, 0, 3 + H / 2));
  g.add(mesh(new THREE.CylinderGeometry(2.6, 1.6, 2, 16), white, 0, 3 + H + 1));
  // Самрук: тело и раскрытые крылья
  const bird = new THREE.Group();
  const body = mesh(new THREE.SphereGeometry(1.1, 12, 10), gold);
  body.scale.set(1, 0.9, 1.8);
  bird.add(body);
  for (const sx of [-1, 1]) {
    const wing = mesh(new THREE.ConeGeometry(1.2, 6.5, 4), gold, sx * 3.3, 1.4, 0);
    wing.rotation.z = sx * -1.15;
    wing.scale.z = 0.35;
    bird.add(wing);
  }
  bird.add(mesh(new THREE.ConeGeometry(0.6, 1.6, 6), gold, 0, 1.5, 1.6).rotateX(0.6));
  bird.position.y = 3 + H + 3.2;
  g.add(bird);
  // монумент у подножия: полукруглая колоннада
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.1 + 0.8 * i / 8);
    g.add(mesh(new THREE.BoxGeometry(1.2, 7, 1.2), white, Math.cos(a) * 18, 3.5, -Math.sin(a) * 18));
  }
  g.userData = { h: H + 8, name: 'ҚАЗАҚ ЕЛІ', ru: 'Монумент «Казах Ели», площадь Независимости' };
  return g;
}

// Стеклянные высотки. Рисунок переплётов и ночные окна хранятся в атласах.
function skylineKit(g,aurora){
  const warm=M({color:0xc6965c,roughness:.38,metalness:.36});
  const silver=M({color:0xd1dee4,roughness:.41,metalness:.3});
  const slate=M({color:0x20354a,roughness:.51});
  const edge=M({color:0xaff5ff,emissive:aurora?0x13e1ee:0x91bfff,emissiveIntensity:.38});
  edge.userData.nightEdge=true;
  function block(m,x,y,z,w,h,d){
    const o=mesh(new THREE.BoxGeometry(w,h,d),m,x,y+h/2,z);
    g.add(o);return o;
  }
  function sign(text,w,y,z,x=0){
    const map=canvasTex(512,80,(c)=>{
      c.fillStyle='#152937';c.fillRect(0,0,512,80);
      c.fillStyle='#fff2d3';c.textAlign='center';c.font='bold 58px sans-serif';
      c.fillText(text,256,61,485);
    });
    block(M({map,emissiveMap:map,emissive:0xffe4ba,emissiveIntensity:.65}),x,y,z,w,w/6.4,.18);
  }
  function glazing(cols,rows,shade){
    const draw=lit=>canvasTex(512,1024,(c,w,h)=>{
      const gradient=c.createLinearGradient(0,0,w*.66,h);
      const tones=aurora?['#a4e4df','#267f8a','#72c2c6','#16516c','#298e9c']:
        ['#cfebfa','#547998','#9bc4d4','#203e60','#6585a2'];
      tones.forEach((color,i)=>gradient.addColorStop(i/4,color));
      c.fillStyle=lit?'#000':gradient;c.fillRect(0,0,w,h);
      const dx=w/cols,dy=h/rows;
      for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
        const x=i*dx,y=j*dy;
        if(lit){
          if((i*17+j*37+i*j*13)%29<7){
            c.fillStyle=(i+j)%4?'#ffcb81':'#beecff';
            c.fillRect(x+2,y+dy*.19,dx-4,dy*.63);
          }
        }else{
          c.fillStyle=(i+j*7)%5?'#15345619':'#edfaff27';c.fillRect(x,y,dx,dy);
          c.fillStyle='#102d49aa';c.fillRect(x,y,dx,dy*.155);
          c.fillStyle='#dbf7ff99';c.fillRect(x,y,1.7,dy);c.fillRect(x,y+dy*.17,dx,1);
        }
      }
    });
    const m=M({map:draw(false),color:shade,roughness:.29,metalness:.18,emissiveMap:draw(true)});
    m.userData.nightWindows=true;
    return m;
  }
  return {block,sign,glazing,warm,silver,slate,edge};
}

// Абу-Даби Плаза по фотографиям: 310 м, узкая стеклянная башня тремя уступами, по бокам белые
// вертикальные рёбра, пояса решёток на технических этажах и открытая золотая рама наверху.
// Рядом три блока пониже и торговый центр с выпуклым стеклянным входом. +z — навстречу курьеру.
function abuDhabiPlaza(){
  const g=new THREE.Group();
  const {block,slate,edge}=skylineKit(g,false);
  const fin=M({color:0xf0eee8,roughness:.5,emissive:0x35332f}), stone=M({color:0xcfc8bd,roughness:.75}), gold=M({color:0xe9c47a,roughness:.35,metalness:.35,emissive:0xb98a3a,emissiveIntensity:.35});
  gold.userData.nightEdge=true;
  // Стекло отражает небо: светлые облака, синева, ровная сетка этажей. Рисунок тянется по высоте здания.
  const glass=(cols,rows,seed)=>{
    const draw=lit=>canvasTex(512,1024,(c,w,h)=>{
      if(lit){c.fillStyle='#000';c.fillRect(0,0,w,h);}
      else{
        const l=c.createLinearGradient(0,0,0,h);[['0','#d3edf8'],['.22','#8fc6e2'],['.42','#b9dff0'],['.62','#5f9fc4'],['.8','#7db5d2'],['1','#3f7598']].forEach(([a,b])=>l.addColorStop(+a,b));
        c.fillStyle=l;c.fillRect(0,0,w,h);
        for(let k=0;k<16;k++){const x=(k*197+seed*83)%w,y=(k*331+seed*57)%h,r=50+k*31%90,q=c.createRadialGradient(x,y,4,x,y,r);q.addColorStop(0,k%3?'rgba(240,250,255,.42)':'rgba(30,85,130,.3)');q.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=q;c.fillRect(0,0,w,h);}
      }
      const dx=w/cols,dy=h/rows;
      for(let r=0;r<rows;r++)for(let q=0;q<cols;q++){
        const v=(q*17+r*37+q*r*13+seed)%29;
        if(lit){if(v<8){c.fillStyle=v%4?'#ffcf8c':'#cdeeff';c.fillRect(q*dx+1.5,r*dy+dy*.2,dx-3,dy*.62);}}
        else{if(v<5){c.fillStyle=v%2?'rgba(20,60,95,.16)':'rgba(255,255,255,.16)';c.fillRect(q*dx,r*dy,dx,dy);}c.fillStyle='rgba(28,70,102,.42)';c.fillRect(q*dx,r*dy,dx,Math.max(1.4,dy*.13));}
      }
      if(!lit){c.fillStyle='rgba(225,244,252,.6)';for(let q=0;q<=cols;q+=Math.max(1,cols/4|0))c.fillRect(q*dx-1,0,2,h);}
    });
    const m=M({map:draw(false),roughness:.22,metalness:.12,emissiveMap:draw(true)});m.userData.nightWindows=true;return m;
  };
  const gMain=glass(12,64,3), gA=glass(14,30,8), gB=glass(12,24,15);
  const ribs=(x,z,y,h,d,n)=>{ for(let i=0;i<n;i++)block(fin,x,y,z+(i/(n-1)-.5)*d,.75,h,d/n*.42); };      // белые рёбра на боковой стене
  const grille=(x,z,y,w,d)=>{ block(slate,x,y,z,w+.1,3.2,d+.1);for(let i=0;i<=11;i++)block(fin,x+(i/11-.5)*w,y,z+d/2+.12,.42,3.2,.35); };
  // ---- главная башня ----
  const X=-9,Z=-14,D=19;
  const tiers=[[0,0,19,D,70],[-1.1,70,16.8,D-.8,50],[-2.1,120,14.8,D-1.6,40]];
  for(const [dx,y,w,d,h] of tiers){
    block(gMain,X+dx,y,Z,w,h,d);
    for(const q of [-1,1]){ribs(X+dx+q*(w/2+.3),Z-1.6,y,h,d-4.6,6);block(fin,X+dx+q*w/2,y,Z+d/2,.45,h,.5);}
    block(fin,X+dx,y+h-.5,Z,w+.5,.7,d+.5);
  }
  for(const [dx,y,w,d] of [[0,66.5,19,D],[-1.1,116.5,16.8,D-.8],[-2.1,151,14.8,D-1.6],[0,32,19,D]])grille(X+dx,Z,y,w,d);
  // открытая корона: стойки, верхняя рама и золотой потолок
  { const x=X-2.1,w=14.8,d=D-1.6,y=160;block(slate,x,y,Z,w-2,2.2,d-2);
    for(const q of [-1,1])for(const e of [-1,0,1])block(fin,x+q*(w/2-.4),y,Z+e*(d/2-.4),.9,8.4,.9);
    block(gold,x,y+7.5,Z,w-.5,.35,d-.5);block(fin,x,y+7.9,Z,w+.5,1.1,d+.5);
    for(const q of [-1,1])block(edge,x+q*(w/2+.1),y+7.5,Z+d/2+.15,.25,.5,.2); }
  // ---- блоки: два офисных справа и гостиница ближе к дороге ----
  const slab=(x,z,w,d,h,m)=>{ block(m,x,9,z,w,h,d);block(fin,x,9+h,z,w+.5,.8,d+.5);block(slate,x,9.8+h,z,w-4,2.6,d-5);
    for(const q of [-1,1]){ribs(x+q*(w/2+.3),z-2,9,h+1.6,d*.5,5);block(fin,x+q*w/2,9,z+d/2,.4,h,.45);} grille(x,z,9+h*.55,w,d); };
  slab(17,-2,21,19,54,gA);slab(20,-24,17,15,67,gA);slab(-22,3,13,15,34,gB);
  // ---- торговый центр ----
  block(stone,0,0,-4,60,10,34);block(fin,0,9.6,-4,60.8,.9,34.8);
  for(const [x,w] of [[-22,14],[21,16]]){block(gB,x,1,13.1,w,7,.3);for(let i=0;i<=4;i++)block(fin,x+(i/4-.5)*w,.6,13.4,.5,7.8,.6);}
  { const r=24,h=12,arc=.62,front=new THREE.CylinderGeometry(r,r,h,24,4,true,-arc,arc*2),u=front.attributes.uv;
    for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i),u.getY(i)*.35+.3);
    const zc=17-r+3;g.add(mesh(front,gB,-1,h/2,zc));
    for(const y of [8.6,h])g.add(mesh(new THREE.CylinderGeometry(r+.5,r+.5,.55,24,1,false,-arc-.03,arc*2+.06),fin,-1,y,zc)); }
  // светящиеся буквы перед входом
  { const map=canvasTex(1024,128,c=>{c.clearRect(0,0,1024,128);c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';let p=118;do c.font=`900 ${p}px sans-serif`;while(c.measureText('ABU DHABI PLAZA').width>1000&&(p-=2)>20);c.lineWidth=8;c.strokeStyle='#8a6a3c';c.strokeText('ABU DHABI PLAZA',512,68);c.fillStyle='#fff6e2';c.fillText('ABU DHABI PLAZA',512,68);});
    const m=new THREE.MeshBasicMaterial({map,transparent:true,side:THREE.DoubleSide,fog:false});
    g.add(mesh(new THREE.PlaneGeometry(24,3),m,-1,1.9,22.6),mesh(new THREE.PlaneGeometry(26,3.2),m,-30.4,7,-6));g.children.at(-1).rotation.y=-Math.PI/2;block(slate,-1,0,22.5,24.5,.35,1); }
  g.userData={h:169,name:'ABU DHABI PLAZA',ru:'Абу-Даби Плаза — самое высокое здание Астаны'};
  return g;
}

function northernLights(){
  const g=new THREE.Group();
  const {block,sign,glazing,silver,slate,edge}=skylineKit(g,true);
  block(slate,0,0,0,61,6,26);
  block(glazing(30,2,0xffffff),0,.4,13,60,5.4,.4);
  for(let i=-9;i<=9;i++)block(silver,i*3.2,0,13.4,.32,6,.55);
  block(silver,0,6,0,61.6,.44,26.6);
  block(edge,0,6.46,13.26,61,.15,.15);
  block(slate,0,4,14,22,.36,4);
  sign('СЕВЕРНОЕ СИЯНИЕ',19,4.45,14);
  // Смещение по высоте общее для стекла, рёбер и верхнего канта.
  for(const [x,z,h,rows] of [[-20,-2,68,34],[0,2,87,43],[20,-2,74,37]]){
    const glass=glazing(12,rows,0xffffff);
    function skin(m,offset,width,depth,front,bottom=0,top=1){
      const geo=new THREE.BoxGeometry(1,1,1,width>1?12:1,top-bottom>.1?32:1,1);
      const p=geo.attributes.position;
      for(let i=0;i<p.count;i++){
        const t=bottom+(p.getY(i)+.5)*(top-bottom);
        const u=offset+p.getX(i)*width;
        const wave=2.55*Math.sin(2*Math.PI*t-.9);
        const crown=(u*.35+1.3*Math.cos(u*.28))*Math.pow(t,5);
        p.setXYZ(i,x+wave+u,6.44+h*t+crown,z+front+p.getZ(i)*depth-.038*u*u);
      }
      geo.computeVertexNormals();g.add(mesh(geo,m));
    }
    skin(glass,0,16,14,0);
    for(const s of [-1,1]){
      for(const end of [-1,1])skin(silver,s*8,.36,.36,end*7);
      skin(edge,s*7.86,.28,.25,7.23);
      skin(slate,s*4,.32,.32,7.1);
    }
    skin(silver,0,16.45,14.49,0,.984,1.002);
    skin(edge,0,16.52,14.56,0,1.002,1.007);
  }
  g.userData={h:96,name:'СЕВЕРНОЕ СИЯНИЕ',ru:'Жилой комплекс на улице Достық'};
  return g;
}

// =================== правый берег: старый город ===================

// ---------- Гость из Алматы: телебашня на Көктөбе ----------
// Настоящая башня: 371,5 м, стальная труба на широком конусе, кольца-площадки на 146 и 252 м,
// выше — антенна в красно-белую полосу. Стоит на зелёном холме, за ним снежные горы, сбоку канатка.
const seasonal = [];                                  // материалы, которые зимой белеют
let plaza = null;
let winterOn = false;
export function setLandmarksWinter(on) { winterOn = on; plaza?.setWinter(on); for (const s of seasonal) s.m.userData.base.setHex(on ? s.snow : s.summer); }
function kokTobe() {
  const g = new THREE.Group();
  // плавный шум для рельефа — без Math.random, чтобы горы были одинаковыми
  const hash = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  const noise = (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y), u = (x - ix) ** 2 * (3 - 2 * (x - ix)), v = (y - iy) ** 2 * (3 - 2 * (y - iy));
    return THREE.MathUtils.lerp(THREE.MathUtils.lerp(hash(ix, iy), hash(ix + 1, iy), u), THREE.MathUtils.lerp(hash(ix, iy + 1), hash(ix + 1, iy + 1), u), v);
  };
  const smooth = THREE.MathUtils.smoothstep;
  const grass = M({ color: 0x6fae4e, roughness: 1, vertexColors: true });
  const fir = M({ color: 0x2c6b46, roughness: 1, flatShading: true }), firTop = M({ color: 0x3d8455, roughness: 1, flatShading: true });
  const rock = M({ color: 0xffffff, roughness: 1, flatShading: true, vertexColors: true });
  for (const m of [grass, fir, firTop, rock]) { m.userData.led = true; m.userData.glow = .06; }           // это не фасады: без подсветки стен
  seasonal.push({ m: grass, summer: 0x6fae4e, snow: 0xf2f7fb }, { m: fir, summer: 0x2c6b46, snow: 0x2f6650 }, { m: firTop, summer: 0x3d8455, snow: 0xe6f0f5 });

  // Заилийский Алатау: сплошная гряда с гребнями, еловым поясом внизу и снегом наверху
  const MW = 118, MD = 46, SX = 76, SZ = 26, geo0 = new THREE.PlaneGeometry(MW, MD, SX, SZ);
  geo0.rotateX(-Math.PI / 2);
  const mp = geo0.attributes.position;
  for (let i = 0; i < mp.count; i++) {
    const x = mp.getX(i), z = mp.getZ(i), u = x / MW + .5, v = .5 - z / MD;       // v: 0 — подножие, 1 — задний край
    const ridge = 1 - Math.abs(2 * noise(x * .05 + 3, z * .026 + 8) - 1), fine = 1 - Math.abs(2 * noise(x * .11 + 20, z * .07 + 4) - 1);
    const spine = Math.pow(smooth(v, -.05, .8), .85) * (1 - .55 * smooth(v, .74, 1));
    const ends = smooth(u, 0, .16) * (1 - smooth(u, .86, 1));
    mp.setY(i, ends * spine * (17 + 17 * ridge + 7 * fine + 3 * noise(x * .3, z * .3)));
    mp.setX(i, x + (hash(i, 1) - .5) * .9); mp.setZ(i, z + (hash(i, 2) - .5) * .9);
  }
  const range = geo0.toNonIndexed(), rp = range.attributes.position, col = [];
  const forest = new THREE.Color(0x3c6657), stone = new THREE.Color(0x62748c), shade = new THREE.Color(0x4a5b75), snow = new THREE.Color(0xffffff), c = new THREE.Color();
  for (let i = 0; i < rp.count; i += 3) {
    const y = (rp.getY(i) + rp.getY(i + 1) + rp.getY(i + 2)) / 3, x = rp.getX(i), z = rp.getZ(i);
    const n = noise(x * .3, z * .3) - .5;
    c.copy(forest).lerp(hash(i, 5) > .5 ? stone : shade, smooth(y + n * 7, 7, 14)).lerp(snow, smooth(y + n * 12, 19, 25));
    for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b);
  }
  range.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  range.computeVertexNormals();
  g.add(mesh(range, rock, 40, -.4, -56));

  // холм Көктөбе: неровный, с тропами и ельником
  const HILL = 13.5, RX = 19, RZ = 23;
  const hillY = (x, z) => {
    const r = Math.min(1, Math.hypot(x / RX, z / RZ));
    return HILL * (1 - smooth(r, .1, 1)) + (1 - r) * r * 5 * (noise(x * .22 + 9, z * .22 + 2) - .35);
  };
  const hill = new THREE.CircleGeometry(1, 40, 0, Math.PI * 2);
  {
    const rings = 14, seg = 40, pos = [], colr = [], idx = [];
    for (let r = 0; r <= rings; r++) for (let a = 0; a <= seg; a++) {
      const k = r / rings, t = a / seg * Math.PI * 2, x = Math.cos(t) * RX * k, z = Math.sin(t) * RZ * k;
      pos.push(x, hillY(x, z), z);
      const f = .8 + .28 * noise(x * .45, z * .45);
      colr.push(f, f, f);
      if (r && a) { const p = r * (seg + 1) + a, q = p - seg - 1; idx.push(q - 1, p, p - 1, q - 1, q, p); }
    }
    hill.setIndex(idx);
    hill.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    hill.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
    hill.deleteAttribute('uv'); hill.deleteAttribute('normal');
    hill.computeVertexNormals();
    if (hill.attributes.normal.getY(0) < 0) { hill.setIndex(idx.reverse()); hill.computeVertexNormals(); }
  }
  g.add(mesh(hill, grass));
  for (let i = 0; i < 46; i++) {
    const a = i * 2.39996, k = Math.sqrt(.12 + .84 * hash(i, 3)), x = Math.cos(a) * RX * k, z = Math.sin(a) * RZ * k;
    const h = 2.6 + 2.4 * hash(i, 7), y = hillY(x, z) - .2;
    g.add(mesh(new THREE.ConeGeometry(h * .33, h * .6, 7), fir, x, y + h * .36, z),
      mesh(new THREE.ConeGeometry(h * .26, h * .5, 7), fir, x, y + h * .62, z),
      mesh(new THREE.ConeGeometry(h * .17, h * .4, 7), firTop, x, y + h * .87, z));
  }

  // башня: расширенное книзу основание, ствол из стальных секций, две кольцевые площадки, антенна
  const skin = canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#eef1f3'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? 'rgba(84,104,124,.20)' : 'rgba(255,255,255,.55)'; x.fillRect(i * 32, 0, 13, h); }
    x.fillStyle = 'rgba(62,80,98,.5)'; for (let y = 0; y < h; y += 64) x.fillRect(0, y, w, 5);
  }, 2, 5);
  const steel = M({ map: skin, roughness: .42, metalness: .2 }), white = M({ color: 0xf3f5f6, roughness: .45 });
  const dark = M({ color: 0x2f4358, roughness: .25, metalness: .35 }), red = M({ color: 0xdc3128, roughness: .5 });
  steel.userData.glow = white.userData.glow = .1;                             // ночью башня не пересвечена
  const lamp = M({ color: 0xffe2a0, emissive: 0xffb84a, emissiveIntensity: .55, roughness: .5 });
  const top = HILL - .5, K = 54 / 371.5;
  const lathe = (pts, m, n = 24) => g.add(mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n), m, 0, top));
  lathe([[5, -1], [4.3, .6], [3.3, 2.6], [2.6, 5], [2.2, 8], [1.95, 13], [1.72, 146 * K], [1.32, 252 * K]], steel);
  for (let i = 0; i < 8; i++) {                       // арочные опоры вокруг основания
    const a = i / 8 * Math.PI * 2, curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(6.4, -1.4, 0), new THREE.Vector3(3.6, 2.6, 0), new THREE.Vector3(2.35, 8, 0));
    const leg = mesh(new THREE.TubeGeometry(curve, 8, .24, 5), white, 0, top); leg.rotation.y = a; g.add(leg);
  }
  for (const [h, r] of [[146, 3.7], [252, 2.9]]) {    // площадки: чаша, стеклянный пояс, огни, козырёк
    const y = h * K;
    lathe([[1.5, y - 2.1], [r * .8, y - .9], [r, y - .5], [r, y - .2]], white, 28);
    lathe([[r * .95, y - .2], [r * .95, y + .8]], dark, 28);
    lathe([[r * 1.03, y + .8], [r * 1.03, y + 1.05], [r * .98, y + 1.08]], lamp, 28);
    lathe([[r * 1.06, y + 1.06], [r * .9, y + 1.45], [1.3, y + 2]], white, 28);
  }
  const base = 252 * K + 1.9;                         // антенна в красно-белую полосу
  for (let i = 0; i < 9; i++) {
    const r = .8 - i * .078;
    g.add(mesh(new THREE.CylinderGeometry(r - .06, r, 2, 10), i % 2 ? white : red, 0, top + base + 1 + i * 2));
  }
  g.add(mesh(new THREE.SphereGeometry(.34, 8, 6), lamp, 0, top + base + 18.2));

  // канатная дорога: два троса, опоры, кабинки со стёклами
  const from = new THREE.Vector3(-4, HILL + 3.4, 5), to = new THREE.Vector3(-17, 8, 33);
  const dir = to.clone().sub(from), len = dir.length(); dir.normalize();
  for (const o of [-.9, .9]) {
    const cable = mesh(new THREE.CylinderGeometry(.06, .06, len, 4), dark);
    cable.position.copy(from).lerp(to, .5); cable.position.x += o;
    cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); g.add(cable);
  }
  for (const [p, h] of [[to, 8.2], [from, 5]]) g.add(mesh(new THREE.CylinderGeometry(.22, .4, h, 8), white, p.x, p.y - h / 2, p.z), mesh(new THREE.BoxGeometry(2.4, .3, .5), dark, p.x, p.y, p.z));
  const blue = M({ color: 0x1597d4, roughness: .4 }), yellow = M({ color: 0xffc42e, roughness: .4 });
  for (const [k, m, o] of [[.16, red, -.9], [.38, blue, .9], [.6, yellow, -.9], [.84, red, .9]]) {
    const p = from.clone().lerp(to, k); p.x += o;
    g.add(mesh(new THREE.BoxGeometry(.08, 1, .08), dark, p.x, p.y - .5, p.z), mesh(new THREE.BoxGeometry(1.5, .5, 1.7), m, p.x, p.y - 2.3, p.z),
      mesh(new THREE.BoxGeometry(1.42, .75, 1.62), dark, p.x, p.y - 1.7, p.z), mesh(new THREE.BoxGeometry(1.55, .22, 1.75), m, p.x, p.y - 1.2, p.z));
  }
  g.userData = { h: top + base + 19, name: 'АЛМАТЫ', ru: 'Телебашня Көктөбе' };
  return g;
}

// ---------- Гость из Шымкента: монумент Независимости «Жер-ана», площадь Ордабасы ----------
// 24-метровая трёхгранная стела из красно-бурого гранита, наверху 8-метровая бронзовая фигура
// с поднятым жезлом-шаныраком. Вокруг — площадь с шарами-фонарями; тюльпаны добавлены для настроения.
function zherAna() {
  const g = new THREE.Group();
  const granite = canvasTex(256, 512, (x, w, h) => {
    x.fillStyle = '#8d4636'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 1500; i++) { x.fillStyle = ['rgba(60,22,18,.25)', 'rgba(225,150,125,.2)', 'rgba(30,14,14,.18)'][i % 3]; x.fillRect(i * 97 % w, i * 211 % h, 3, 3); }
    x.fillStyle = 'rgba(48,18,14,.5)'; for (let y = 0; y < h; y += 52) x.fillRect(0, y, w, 3);
  });
  const stone = M({ map: granite, emissiveMap: granite, roughness: .38, metalness: .08 }), slab = M({ color: 0x6b3529, roughness: .45 });
  const pave = M({ color: 0xd8cbb8, roughness: .9 }), light = M({ color: 0xefe7da, roughness: .8 });
  const bronze = M({ color: 0x7a5a34, roughness: .38, metalness: .55, emissive: 0x2a1a08, emissiveIntensity: .5 }), gold = GOLD();
  const lawn = M({ color: 0x67a84a, roughness: 1 }), leaf = M({ color: 0x3f8a3c, roughness: 1, flatShading: true }), trunk = M({ color: 0x6d5a48, roughness: 1 });
  const tulip = M({ color: 0xe3262e, roughness: .6 }), tulipY = M({ color: 0xffc02e, roughness: .6 }), globe = M({ color: 0xfffbef, emissive: 0xffe9bd, emissiveIntensity: .5, roughness: .3 });
  for (const m of [pave, light, lawn, leaf, trunk, tulip, tulipY, globe]) { m.userData.led = true; m.userData.glow = .06; }
  bronze.userData.glow = .35; stone.userData.led = slab.userData.led = true; stone.userData.glow = .4; slab.userData.glow = .2; globe.userData.glow = .9;
  seasonal.push({ m: lawn, summer: 0x67a84a, snow: 0xf2f7fb }, { m: leaf, summer: 0x3f8a3c, snow: 0xdfeaf0 }, { m: pave, summer: 0xd8cbb8, snow: 0xe2e6ea },
    { m: tulip, summer: 0xe3262e, snow: 0xf4f8fb }, { m: tulipY, summer: 0xffc02e, snow: 0xf4f8fb });
  const cyl = (r1, r0, h, n, m, x, y, z = 0, ry = 0) => { const o = mesh(new THREE.CylinderGeometry(r1, r0, h, n), m, x, y, z); o.rotation.y = ry; g.add(o); return o; };
  // площадь, газон-кольцо и ступени
  cyl(14.6, 14.8, .3, 48, lawn, 0, .12); cyl(11.4, 11.4, .34, 48, pave, 0, .2);
  cyl(7.4, 7.7, .5, 6, light, 0, .6); cyl(6.6, 6.9, .5, 6, slab, 0, 1.1); cyl(5.8, 6.1, .5, 6, light, 0, 1.6);
  // стела: основание с орнаментом, сужающийся ствол, плита наверху
  const TURN = Math.PI + .42, Y0 = 1.85, SH = 33;
  cyl(4.9, 5.2, 2.6, 3, slab, 0, Y0 + 1.3, 0, TURN);
  cyl(4.95, 4.95, .22, 3, gold, 0, Y0 + 2.62, 0, TURN);
  cyl(1.9, 4.2, SH, 3, stone, 0, Y0 + 2.7 + SH / 2, 0, TURN);
  // на каждой грани — доска с изречением и пояс орнамента
  const plate = canvasTex(256, 384, (x, w, h) => {
    x.fillStyle = '#5a2a20'; x.fillRect(0, 0, w, h); x.strokeStyle = x.fillStyle = '#e9bd55'; x.lineWidth = 9; x.strokeRect(12, 12, w - 24, h - 24);
    for (const y of [70, h - 70]) for (const d of [-1, 1]) { x.lineWidth = 9; x.beginPath(); x.arc(w / 2 + d * 26, y, 20, 0, Math.PI * 1.6, d < 0); x.stroke(); }
    for (let i = 0; i < 7; i++) x.fillRect(54 + (i % 2) * 12, 126 + i * 21, w - 108 - (i % 2) * 24, 7);
  });
  const plateM = M({ map: plate, emissiveMap: plate, roughness: .5 }); plateM.userData.led = true; plateM.userData.glow = .5;
  for (let i = 0; i < 3; i++) {
    const side = new THREE.Group(); side.rotation.y = TURN + Math.PI / 3 + i * Math.PI * 2 / 3; g.add(side);
    const lean = Math.atan((4.2 - 1.9) / 2 / SH);
    const p = mesh(new THREE.PlaneGeometry(2.9, 4.4), plateM, 0, Y0 + 8, 2.1 - 5.3 * Math.tan(lean) + .06); p.rotation.x = -lean; side.add(p);
    for (let k = -2; k <= 2; k++) { const o = mesh(new THREE.TorusGeometry(.42, .1, 5, 14), gold, k * 1.25, Y0 + 1.35, 2.62); side.add(o); }
  }
  const T = Y0 + 2.7 + SH;
  cyl(2.7, 2.5, .55, 3, slab, 0, T + .25, 0, TURN); cyl(2.72, 2.72, .16, 3, gold, 0, T + .6, 0, TURN);
  // фигура: лепестки-крылья у ног, развевающееся платье, шаль, рука с жезлом
  const F = new THREE.Group(); F.position.y = T + .65; F.rotation.y = .25; F.scale.setScalar(1.75); g.add(F);
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = mesh(geo, m, x, y, z); o.rotation.set(rx, ry, rz); F.add(o); return o; };
  for (const d of [-1, 1]) { const w = add(new THREE.ConeGeometry(.55, 2.6, 4), bronze, d * 1.05, .75, 0, 0, 0, -d * 1.05); w.scale.z = .35; }
  const dress = new THREE.LatheGeometry([[.95, 0], [.82, .5], [.62, 1.5], [.55, 2.6], [.6, 3.1], [.46, 3.7], [.36, 4.05], [.52, 4.6], [.5, 4.95], [.18, 5.2], [.15, 5.45]].map(([r, y]) => new THREE.Vector2(r, y)), 16);
  { const p = dress.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + .13 * Math.sin(a * 6 + y) * Math.max(0, 1 - y / 3.6); p.setXYZ(i, p.getX(i) * k + .22 * Math.sin(y * .9), y, p.getZ(i) * k * .85); } dress.computeVertexNormals(); }
  add(dress, bronze, 0, 0, 0);
  add(new THREE.SphereGeometry(.34, 12, 10), bronze, -.2, 5.72, .05); add(new THREE.ConeGeometry(.3, .75, 10), bronze, -.2, 6.2, 0);
  const limb = (pts, r) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 14, r, 7), bronze, 0, 0, 0);
  limb([[-.6, 4.75, 0], [-1.05, 5.3, .1], [-.75, 6.1, .15]], .15);                         // рука с жезлом
  limb([[.3, 4.75, 0], [1, 4.75, .15], [1.45, 4.1, .2]], .15);                              // вторая рука
  const shawl = limb([[-1, 4.9, -.2], [0, 5.15, -.4], [1.2, 4.9, -.25], [1.8, 3.9, -.1], [1.65, 2.7, -.2], [2.05, 1.9, -.3]], .3); shawl.scale.z = .7;
  add(new THREE.CylinderGeometry(.07, .07, 4.2, 6), gold, -.75, 7, .15);
  add(new THREE.TorusGeometry(.72, .1, 6, 22), gold, -.75, 9.75, .15);                      // шанырақ
  for (let i = 0; i < 3; i++) { add(new THREE.CylinderGeometry(.045, .045, 1.4, 5), gold, -.75 + (i - 1) * .22, 9.75, .15, 0, 0, .5); add(new THREE.CylinderGeometry(.045, .045, 1.4, 5), gold, -.75 + (i - 1) * .22, 9.75, .15, 0, 0, -.5); }
  // тюльпаны кольцом
  for (let i = 0; i < 132; i++) {
    const a = i / 132 * Math.PI * 2, r = 12 + (i % 3) * .85;
    g.add(mesh(new THREE.SphereGeometry(.3, 6, 4), i % 3 === 1 ? tulipY : tulip, Math.cos(a) * r, .5, Math.sin(a) * r));
  }
  // фонари с гроздьями белых шаров
  const iron = M({ color: 0x26303a, roughness: .5, metalness: .4 });
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 + .5, x = Math.cos(a) * 10, z = Math.sin(a) * 10;
    cyl(.12, .22, 5.4, 8, iron, x, 3, z);
    for (let k = 0; k < 5; k++) {
      const b = k / 4 * Math.PI * 2, dx = k < 4 ? Math.cos(b) * .95 : 0, dz = k < 4 ? Math.sin(b) * .95 : 0, y = k < 4 ? 5.7 : 6.6;
      if (k < 4) g.add(mesh(new THREE.BoxGeometry(Math.abs(dx) + .1, .1, Math.abs(dz) + .1), iron, x + dx / 2, 5.3, z + dz / 2));
      g.add(mesh(new THREE.SphereGeometry(.42, 10, 8), globe, x + dx, y, z + dz));
    }
  }
  // южная зелень: пирамидальные тополя и круглые деревья за площадью
  for (let i = 0; i < 15; i++) {
    const x = -9 + i * 4.3, z = -20 - (i % 3) * 5, tall = i % 2 === 0, h = tall ? 10 + i % 4 : 5.6 + i % 3;
    cyl(.2, .3, 2.4, 6, trunk, x, 1.2, z);
    const o = mesh(new THREE.IcosahedronGeometry(1, 1), leaf, x, 1.6 + h / 2, z); o.scale.set(tall ? 1.35 : 2.5, h / 2, tall ? 1.35 : 2.5); o.rotation.y = i; g.add(o);
  }
  g.userData = { h: T + 14, name: 'ШЫМКЕНТ', ru: 'Монумент «Жер-ана», Ордабасы' };
  return g;
}

// ---------- маршрут: бесконечный, районы сменяются случайно ----------
// Забег идёт без выбора берега: левый берег (новая Астана) и правый берег
// (старый город) чередуются, между ними — мост через Есиль.
// x — отступ от оси дороги (слева за разделителем ещё вторая проезжая часть).
// Загадка «Из какого города?»: здание-гость стоит через QUIZ_AHEAD м после арок с ответами (quiz.js).
const QUIZ_AHEAD = 92;
// Земля вокруг гостя. Дорога и площадь вдали растворяются в тумане, а здание видно за 250 м:
// без своей лужайки оно выглядит висящим в воздухе. Края лужайки мягко сходят на нет.
// Площадки гостей ровно обрезаны по краю тротуара: на дорогу и дорожку ничего не заходит.
function trimToWalk(obj, minX) {
  obj.updateMatrixWorld(true);
  const v = new THREE.Vector3(), back = new THREE.Matrix4();
  obj.traverse((o) => {
    if (!o.isMesh) return;
    const p = o.geometry.attributes.position; back.copy(o.matrixWorld).invert(); let cut = false;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
      if (v.y > .5 || v.x >= minX) continue;
      v.x = minX; v.applyMatrix4(back); p.setXYZ(i, v.x, v.y, v.z); cut = true;
    }
    if (cut) p.needsUpdate = true;
  });
}

let groundMap = null;                                     // пятно газона одно на всех гостей
function guestGroundMap() {
  if (groundMap) return groundMap;
  const W = 256, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), im = g.createImageData(W, H), sm = THREE.MathUtils.smoothstep;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const u = i / (W - 1), v = j / (H - 1), k = (j * W + i) * 4, n = 232 + 14 * Math.sin(i * .9 + Math.sin(j * .5) * 2) * Math.cos(j * .7);
    im.data[k] = im.data[k + 1] = im.data[k + 2] = n;       // v: 0 — дальний край, 1 — ближний
    im.data[k + 3] = 255 * sm(u, 0, .012) * (1 - sm(u, .55, 1)) * sm(v, 0, .3) * (1 - sm(v, .72, 1));
  }
  g.putImageData(im, 0, 0);
  groundMap = new THREE.CanvasTexture(c); groundMap.colorSpace = THREE.SRGBColorSpace; groundMap.anisotropy = 4;
  return groundMap;
}
function guestGround(x) {
  const X0 = 9, X1 = 170, Z0 = -120, Z1 = 88;              // от тротуара вправо, вдоль дороги
  const m = M({ map: guestGroundMap(), color: 0x86b863, roughness: 1, transparent: true, depthWrite: false });
  m.userData.led = true; m.userData.glow = .04;
  seasonal.push({ m, summer: 0x86b863, snow: 0xf0f5f9 });
  const o = mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0), m, (X0 + X1) / 2 - x, .23, (Z0 + Z1) / 2);
  o.rotation.x = -Math.PI / 2; o.renderOrder = -1;
  return o;
}
const guests = createGuests({ M, canvasTex, mesh, GOLD, seasonal });
const { atlant, nationalMuseum, shabyt, kmgArch, hotelKazakhstan, concertHall, tselinny, cathedral, enu, dressNurAlem } = createBuildings({ M, canvasTex, mesh, seasonal });
const { astanaOpera, barysArena, astanaArena, nurlyZhol, ministries, grandMosque, emeraldTowers, oldStation, embankment } = createAstana2({ M, canvasTex, mesh, seasonal });
const QUIZ = [
  { make: kokTobe, x: 28, along: true, city: 'almaty' },
  { make: zherAna, x: 25, along: true, city: 'shymkent' },
  { make: guests.turkistan, x: 35, along: true, city: 'turkistan' },
  { make: guests.aktau, x: 33, along: true, city: 'aktau' },
  { make: guests.karagandy, x: 23, along: true, city: 'karagandy' },
  { make: guests.aktobe, x: 34, along: true, city: 'aktobe' },
  { make: guests.pavlodar, x: 27, along: true, city: 'pavlodar' },
  { make: guests.baikonyr, x: 35.5, along: true, city: 'baikonyr' },
  { make: guests.semey, x: 37, along: true, city: 'semey' },
  { make: guests.atyrau, x: 31, along: true, city: 'atyrau' },
  { make: guests.taraz, x: 32.5, along: true, city: 'taraz' },
  { make: guests.kyzylorda, x: 30, along: true, city: 'kyzylorda' },
  { make: guests.ekibastuz, x: 26, along: true, city: 'ekibastuz' },
  { make: guests.kokshetau, x: 34.5, along: true, city: 'kokshetau' },
  { make: guests.oskemen, x: 32, along: true, city: 'oskemen' },
  { make: guests.petropavl, x: 29.5, along: true, city: 'petropavl' },
  { make: guests.kostanay, x: 28.6, along: true, city: 'kostanay' },
  { make: guests.oral, x: 34, along: true, city: 'oral' },
  { make: guests.zhezkazgan, x: 34, along: true, city: 'zhezkazgan' },
  { make: guests.taldykorgan, x: 32, along: true, city: 'taldykorgan' },
  { make: guests.qonaev, x: 32, along: true, city: 'qonaev' },
  { make: hotelKazakhstan, x: 31, along: true, city: 'almaty' },
];
// Маршруты по карте города. Здания идут в том порядке и примерно с той стороны, как в Астане:
//  bulvar — бульвар Нұржол, с запада на восток: слева север, справа юг;
//  square — за Есилем площадь Независимости;
//  avenue — Мәңгілік Ел, с юга на север (арка-ворота только здесь);
//  old    — старый город, с запада на восток.
// Здания на оси бульвара и площади чередуются по сторонам, чтобы город был вокруг, а не с одного бока.
// x < 0 — слева: там за разделителем вторая дорога и тротуар до −21,5 м, поэтому здания стоят дальше.
const ROUTES = {
  bulvar: { bank: 'left', style: 'left', take: [6, 7], list: [
    { make: khanShatyr, x: 40.5, open: true },
    { make: astanaOpera, x: -51, open: true },
    { make: atlant, x: 28 },
    { make: kmgArch, x: -36.5, open: true },
    { make: emeraldTowers, x: 29.5, open: true },
    { make: northernLights, x: -52.5, along: true },
    { make: abuDhabiPlaza, x: 41, along: true },
    { make: baiterek, x: -35.5, open: true },
    { make: ministries, x: 33, open: true },
    { make: concertHall, x: 43, open: true },
    { make: akorda, x: -61, open: true },
  ] },
  square: { bank: 'right', style: 'left', take: [3, 4], list: [
    { make: pyramid, x: 35 },
    { make: kazakhEli, x: -36, along: true },
    { make: nationalMuseum, x: 29.5, open: true },
    { make: hazretSultan, x: -44.5, open: true },
    { make: shabyt, x: 41, open: true },
  ] },
  avenue: { bank: 'left', style: 'left', take: [4, 4], gate: true, list: [
    { make: grandMosque, x: 39, open: true },
    { make: nurAlem, x: -53, open: true },
    { make: botanicalGarden, x: -40, along: true },
    { make: nurlyZhol, x: 36, open: true },
    { make: abuDhabiPlaza, x: 41, along: true },
  ] },
  // Тұран: спортивный левый берег
  turan: { bank: 'left', style: 'left', take: [2, 2], list: [
    { make: barysArena, x: 46, open: true },
    { make: astanaArena, x: -59, open: true },
  ] },
  old: { bank: 'right', style: 'right', take: [3, 4], list: [
    { make: oldStation, x: 32, open: true },
    { make: tselinny, x: -53.5, open: true },
    { make: cathedral, x: 36, open: true },
    { make: embankment, x: 29, open: true },
    { make: enu, x: -52.5, open: true },
  ] },
};
const RING = ['bulvar', 'square', 'avenue', 'old', 'turan', 'old'];   // между соседями по кругу — мост через Есиль
const ALL = [...new Map(Object.values(ROUTES).flatMap((r) => r.list).map((r) => [r.make, r])).values()];
const place = (make) => ALL.find((r) => r.make === make);
const MEGA = {make:megaSilkWay,x:37};
const KERUEN = {make:keruen,x:38};
// арка-ворота: только на проспекте Мәңгілік Ел, вне эстакады LRT
const GATE = {make:triumphArch,x:GATE_X,along:true,gate:true,side:0};
const GATE_CLEAR = 62;                               // до соседних зданий, м
const BRIDGE = { river:true };
const DISTRICT_NAME = { bulvar: 'бульвар Нұржол', square: 'площадь Независимости', avenue: 'проспект Мәңгілік Ел', turan: 'проспект Тұран', old: 'правый берег · старый город' };
const RIVER_HALF = 95;
const BANK_CLEARANCE = 5; // от кромки воды до ближайшей части здания
import { STATIONS as LRT_STATIONS } from './lrt.js';
import { createPlaza, PLAZA_STEP, PLAZA_DEEP, PLAZA_SLIM } from './plaza.js';
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const rnd = (a, b) => a + Math.random() * (b - a);

export function createLandmarks(scene) {
  // один экземпляр каждого здания: в плане одно и то же здание не встречается ближе ~1 км
  // Гости из других городов стоят дорого (почти всё время сборки), а в забеге нужны один-два:
  // до меню строим первых, остальных — по одному, пока игрок в меню или на итогах (buildAhead).
  const objs = new Map();
  let nightOn = false;
  function build(r) {
    const seasonFrom = seasonal.length;
    const cool = [abuDhabiPlaza, northernLights, nurAlem, concertHall, pyramid].includes(r.make);
    const made = r.make();
    if (r.city) made.add(guestGround(r.x));
    const obj = lightFacades(bake(made), cool ? 'cool' : 'warm');
    if (r.city) trimToWalk(obj, CFG.roadHalf + CFG.sidewalk + .1 - r.x);
    skipHiddenTransforms(obj);
    obj.visible = false;
    obj.rotation.y = r.along ? 0 : r.x > 0 ? -Math.PI / 2 : Math.PI / 2; // фасадом к дороге
    scene.add(obj);
    const mats = new Set();
    obj.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) if (m.userData.base) mats.add(m); });
    // габариты на месте: вдоль дороги (от курьера) и расстояние от оси дороги до ближней стены
    const b = new THREE.Box3().setFromObject(obj);
    objs.set(r.make, { obj, mats: [...mats], from: -b.max.z, to: -b.min.z, near: r.x ? Math.max(0, r.x > 0 ? r.x + b.min.x : -(r.x + b.max.x)) : 0 });
    // построен посреди игры — сразу в нужный сезон и время суток
    if (winterOn) for (const s of seasonal.slice(seasonFrom)) s.m.userData.base.setHex(s.snow);
    if (nightOn) nightLook(objs.get(r.make));
    return objs.get(r.make);
  }
  const built = (r) => objs.get(r.make) || build(r);
  for (const r of [...ALL, MEGA, KERUEN, GATE]) build(r);

  const skylinePreview=new URLSearchParams(location.search).get('skyline')==='1';
  const megaPreview=new URLSearchParams(location.search).get('debug')==='1'&&new URLSearchParams(location.search).get('mega')==='1';
  const keruenPreview=new URLSearchParams(location.search).get('debug')==='1'&&new URLSearchParams(location.search).get('keruen')==='1';
  const earlyBridge=new URLSearchParams(location.search).get('bridge')==='1';
  plaza = createPlaza(scene);
  const extras = createCityExtras(scene);        // праздники, паспорт, флажки рекордов
  let plan = [], zones = [], planEnd = 0, ring = 0, lrt = [], lrtN = 0;
  shuffle(QUIZ); let quizNext = 0; for (const r of QUIZ.slice(0, 2)) built(r);                             // города идут по очереди, в том числе между забегами
  function reset() {
    extras.reset();
    ring = 0; plan = []; zones = []; lrt = []; lrtN = new URLSearchParams(location.search).has('lrt') ? 11 : Math.floor(Math.random()*LRT_STATIONS.length);
    // старт каждый раз новый: случайный берег и случайное первое здание
    if(keruenPreview && !earlyBridge){planZone('bulvar',0,true,[place(baiterek)]);return;}
    if(megaPreview && !earlyBridge){ring=2;planZone('avenue',0,true,[place(nurAlem)]);return;}
    if(skylinePreview && !earlyBridge){
      planZone('bulvar',0,true,[place(abuDhabiPlaza),place(northernLights)]);
      return;
    }
    ring = new URLSearchParams(location.search).has('lrt') ? 0 : (Math.random() * RING.length) | 0;
    planZone(RING[ring], 0, true);
  }
  function planZone(name, from, first = false, fixed = null) {
    const route = ROUTES[name], district = route.style;
    let pick = fixed;
    if (!pick) {                                       // часть зданий маршрута, порядок — как на карте
      const n = route.take[0] + ((Math.random() * (route.take[1] - route.take[0] + 1)) | 0);
      const must = name === 'bulvar' ? [baiterek, atlant, abuDhabiPlaza] : [];
      const keep = new Set([...must.map(place), ...shuffle(route.list.filter((r) => !must.includes(r.make)))].slice(0, n));
      pick = route.list.filter((r) => keep.has(r));
      if (first && Math.random() < .6) pick = pick.slice((Math.random() * (pick.length - 1)) | 0);   // старт каждый раз с другого места
    }
    if (first && earlyBridge) pick = [];
    let s = from + (first ? 160 : 240), n = 0;
    const longGap = (Math.random() * Math.max(1, pick.length - 1)) | 0;
    for (const r of pick) {
      plan.push({ ...r, s, side: Math.sign(r.x), district });
      if(r.make===nurAlem){
        plan.push({...MEGA,s:s+155,side:1,district});
      }
      if(r.make===baiterek){
        plan.push({...KERUEN,s:s+170,side:1,district});
      }
      // чаще настоящая Астана: было 520–640; на левом берегу один длинный отрезок остаётся для LRT
      s += route.bank === 'left' && n++ === longGap ? rnd(620, 700) : rnd(400, 480);
    }
    const bridgeS = first && earlyBridge ? 196 : s - rnd(80, 160);
    zones.push({ from, to: bridgeS, district });
    if (!skylinePreview && !megaPreview && !keruenPreview) planQuiz(from, bridgeS);
    // LRT на левом берегу: линия над разделителем со станцией; в конце путь сворачивает с проспекта.
    // to — начало последнего пролёта, turn.s — где начинается дуга, turn.side — куда она уходит.
    if (route.bank === 'left') {
      const SPAN = 30, demo = first && new URLSearchParams(location.search).has('lrt');
      let a = demo ? 120 : from + rnd(230, 420);
      for (let line = 0; line < (route.gate ? 1 : 2); line++) {
        let done = null;
        for (let a2 = Math.round(a / SPAN) * SPAN; !done && a2 + 520 < bridgeS - RIVER_HALF - 20; a2 += SPAN) {
          const turn = a2 + 420, free = (side) => !plan.some((it) => {
            if (it.river || it.s < turn - 260 || it.s > turn + 260) return false;
            if (it.quiz && it.quiz.gate > turn - 40 && it.quiz.gate < turn + 75) return true;
            const o = objs.get(it.make);
            return it.side === side && it.s + o.from < turn + 62 && it.s + Math.min(o.to, 70) > turn - 8;
          });
          const sides = (Math.random() < .65 ? [1, -1] : [-1, 1]).filter(free);
          if (sides.length) done = { from: a2, to: turn - SPAN, turn: { s: turn, side: sides[0] }, stops: [{ station: a2 + 300, name: LRT_STATIONS[lrtN++ % LRT_STATIONS.length] }] };
          else if (demo && a2 > 600) break;
        }
        if (!done) break;
        lrt.push({ ...done, ...done.stops[0] }); plan.turns = lrt.map((l) => l.turn);
        a = done.turn.s + rnd(260, 420);
      }
      if (route.gate) planGate(from, bridgeS, first);
    }
    const next = RING[(ring + 1) % RING.length];
    plan.push({ ...BRIDGE, s: bridgeS, side: 1, district: ROUTES[next].style, label: { name: 'ЕСІЛ', ru: t('мост через Есиль · дальше') + ' ' + t(DISTRICT_NAME[next]) } });
    planEnd = bridgeS;
  }
  // одна загадка на район, как можно раньше: рядом нет других зданий, ТРЦ с доставкой и реки
  function planQuiz(from, bridgeS) {
    if (rookie.level(from + 300) < 2) return;             // новичку пока без загадок
    for (let gate = from + 240; gate + QUIZ_AHEAD < bridgeS - 190; gate += 10) {
      const s = gate + QUIZ_AHEAD;
      if (plan.some((it) => !it.river && (it.make === megaSilkWay || it.make === keruen || it.make === atlant
        ? it.s > gate - 165 && it.s < gate + 210 : Math.abs(it.s - s) < 105))) continue;
      // следующий по очереди ещё не построен — меняем местами с готовым, который ещё не показывали
      const at = quizNext % QUIZ.length;
      if (!objs.has(QUIZ[at].make)) {
        const j = QUIZ.findIndex((r, i) => i > at && objs.has(r.make));
        if (j > 0) [QUIZ[at], QUIZ[j]] = [QUIZ[j], QUIZ[at]];
      }
      const guest = QUIZ[at]; quizNext++;
      plan.push({ ...guest, s, side: 1, district: zones.at(-1).district, quiz: { gate, city: guest.city, done: false, place: built(guest).obj.userData.ru } });
      plan.sort((a, b) => a.s - b.s);
      return;
    }
  }
  // загадка, чьи арки стоят в отрезке [lo, hi]
  function quizBetween(lo, hi) {
    ensure(hi + QUIZ_AHEAD);
    for (let i = firstAt(lo + QUIZ_AHEAD); i < plan.length && plan[i].s <= hi + QUIZ_AHEAD; i++) if (plan[i].quiz) return plan[i].quiz;
    return null;
  }
  // вокзал у железнодорожного переезда: уже стоит перед ним или ставим сами, если рядом пусто
  const STATIONS = [nurlyZhol, oldStation];
  function stationBefore(S, lo, hi) { ensure(S); return plan.some((it) => STATIONS.includes(it.make) && it.s < S - lo && it.s > S - hi && it.s + (objs.get(it.make)?.to ?? 30) < S - 13); }
  function addStation(S, from) {
    ensure(S + 300);
    const make = districtAt(S) === 'right' ? oldStation : nurlyZhol, o = objs.get(make); if (!o) return false;
    const s = S - 16 - o.to;
    if (s + o.from < from || plan.some((it) => it.make === make && Math.abs(it.s - s) < 520)) return false;
    if (plan.some((it) => { const b = objs.get(it.make); return it.river ? Math.abs(it.s - s) < 190 : Math.abs(it.s - s) < 40 || (it.side > 0 || !it.side || it.quiz) && it.s + (b?.from ?? -40) < s + o.to + 14 && it.s + (b?.to ?? 40) > s + o.from - 14; })) return false;
    if (lrtAt(s) || turnNear(s, 130)) return false;
    plan.push({ ...place(make), s, side: 1, district: districtAt(S) }); plan.sort((a, b) => a.s - b.s);
    return true;
  }
  // свободное место для арки: не под эстакадой, не у реки и не вплотную к зданиям
  function planGate(from, bridgeS, first) {
    const spots = [];
    for (let s = from + (first ? 230 : 260); s < bridgeS - 180; s += 10) {
      if (lrt.some((l) => s > l.from - 45 && s < l.turn.s + 95)) continue;
      if (plan.some((it) => !it.river && (Math.abs(it.s - s) < GATE_CLEAR || it.quiz && s > it.quiz.gate - 150 && s < it.s))) continue;
      spots.push(s);
    }
    if (!spots.length) return;
    plan.push({ ...GATE, s: spots[(Math.random() * spots.length) | 0], district: 'left' });
    plan.sort((a, b) => a.s - b.s);
  }
  // ближайшая арка в отрезке [lo, hi]
  function gateBetween(lo, hi) {
    ensure(hi);
    for (let i = firstAt(lo); i < plan.length && plan[i].s <= hi; i++) if (plan[i].gate) return plan[i].s;
    return null;
  }
  function ensure(d) {
    while (planEnd < d + 1200) {
      ring = (ring + 1) % RING.length;
      planZone(RING[ring], planEnd);
    }
  }
  // балкон ЖК «Атлант», если место s рядом с ним: откуда падает чемодан
  function dropAt(s) {
    ensure(s + 120);
    for (let i = firstAt(s - 60); i < plan.length && plan[i].s <= s + 120; i++) if (plan[i].make === atlant) {
      const it = plan[i], q = objs.get(atlant).obj.userData.drop;
      return { key: it.s, x: it.x - it.side * q.z, y: q.y, s: it.s - it.side * q.x };
    }
    return null;
  }
  // какой район на этой позиции маршрута
  function districtAt(s) {
    ensure(s);
    for (let i = zones.length - 1; i >= 0; i--) if (s >= zones[i].from) return zones[i].district;
    return 'left';
  }
  reset();

  // Две пары коробчатых арок и подвесы вдоль проезжей части.
  const archPaint=new THREE.MeshStandardMaterial({color:0xf4f6f8,metalness:.12,roughness:.48,emissive:0xcadfff,emissiveIntensity:.09});
  const cablePaint=new THREE.MeshStandardMaterial({color:0xc3cfda,roughness:.5,metalness:.34});
  const edgeLight=new THREE.MeshStandardMaterial({color:0xf3f6ff,emissive:0x89dbff,emissiveIntensity:.15});
  function mainSpan(side,inner){
    const group=new THREE.Group(), ribs=[], cables=[], lights=[];
    const half=81, rise=27;
    const height=z=>1.22+rise*(1-(z/half)**2);
    const axis=side*(inner-1.18);
    // Замкнутое прямоугольное сечение с непрерывными гранями по дуге.
    function beam(x,w,h,offset=0){
      const vertices=[];
      let prev;
      for(let i=0;i<=64;i++){
        const z=half*(i/32-1), y=height(z)+offset;
        const ring=[[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]];
        if(prev)for(let k=0;k<4;k++){
          const j=(k+1)%4;
          vertices.push(...prev[k],...prev[j],...ring[j],...prev[k],...ring[j],...ring[k]);
        }
        prev=ring;
      }
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
      geo.computeVertexNormals();
      return geo;
    }
    for(const a of [-1,1]){
      const x=axis+a*.69;
      ribs.push(beam(x,.52,1.04));
      lights.push(beam(x-side*.27,.045,.085,-.27));
    }
    for(let z=-75;z<=75;z+=6){
      const y=height(z), h=y-.97;
      const cable=new THREE.CylinderGeometry(.061,.061,h,6);
      cable.translate(axis,.72+h/2,z); cables.push(cable);
      const anchor=new THREE.BoxGeometry(.28,.74,.32);
      anchor.translate(axis,.76,z);cables.push(anchor);
      const tie=new THREE.BoxGeometry(1.45,.31,.36);
      tie.translate(axis,y-.14,z);cables.push(tie);
    }
    for(const z of [-half,half]){
      const base=new THREE.BoxGeometry(2.11,1.53,3.65);
      base.translate(axis,.79,z);cables.push(base);
      const cap=new THREE.BoxGeometry(2.13,.15,3.68);
      cap.translate(axis,1.6,z);cables.push(cap);
    }
    const sill=new THREE.BoxGeometry(.44,.53,2*half);
    sill.translate(axis,.38,0);cables.push(sill);
    group.add(new THREE.Mesh(mergeGeometries(ribs),archPaint),
      new THREE.Mesh(mergeGeometries(cables),cablePaint),
      new THREE.Mesh(mergeGeometries(lights),edgeLight));
    return group;
  }
  const concreteM = new THREE.MeshStandardMaterial({ color: 0xd9dde2, roughness: 0.85 });
  const railM = new THREE.MeshStandardMaterial({ color: 0xe9edf1, metalness: 0.55, roughness: 0.3 });
  const ornM = new THREE.MeshStandardMaterial({ color: 0x1b9fd6, metalness: 0.3, roughness: 0.4 });
  function bridgeSide(side, inner) {
    const g = new THREE.Group();
    const x = side * (inner - 0.1);
    // бетонный борт снаружи (виден с воды) и низ пролёта
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.6, RIVER_HALF * 2), concreteM);
    fascia.position.set(side * (inner + 0.25), -0.55, 0); g.add(fascia);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(6, 0.5, RIVER_HALF * 2), concreteM);
    deck.position.set(side * (inner + 3.2), -1.1, 0); g.add(deck);
    // опоры в воде
    for (const z of [-RIVER_HALF * 0.5, 0, RIVER_HALF * 0.5]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 3.2), concreteM);
      pier.position.set(side * (inner + 2.4), -1.9, z); g.add(pier);
    }
    // перила: верхний поручень и панели с голубым орнаментом
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, RIVER_HALF * 2), railM);
    top.position.set(x, 1.15, 0); g.add(top);
    const posts = [], orns = [];
    for (let z = -RIVER_HALF; z <= RIVER_HALF; z += 2) {
      const p = new THREE.BoxGeometry(0.1, 1.0, 0.1); p.translate(x, 0.6, z); posts.push(p);
      if (z < RIVER_HALF) {
        const o = new THREE.TorusGeometry(0.3, 0.035, 4, 12); o.rotateY(Math.PI / 2); o.translate(x, 0.62, z + 1); orns.push(o);
        const o2 = new THREE.TorusGeometry(0.14, 0.03, 4, 10); o2.rotateY(Math.PI / 2); o2.translate(x, 0.62, z + 1); orns.push(o2);
      }
    }
    g.add(new THREE.Mesh(mergeGeometries(posts, false), railM));
    g.add(new THREE.Mesh(mergeGeometries(orns.map((o) => o.toNonIndexed()), false), ornM));
    g.add(mainSpan(side,inner));
    return g;
  }
  function setBridgeNight(on){
    archPaint.emissiveIntensity=on ? .54:.09;
    edgeLight.emissiveIntensity=on?2.1:.15;
  }

  // вода по обе стороны дороги на участке реки
  const waterTex = canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = '#3f86b4'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      c.fillStyle = `rgba(255,255,255,${0.08 + Math.random() * 0.18})`;
      c.fillRect(Math.random() * w, Math.random() * h, 6 + Math.random() * 14, 1.5);
    }
  }, 40, 20);
  const waterMat = new THREE.MeshStandardMaterial({ map: waterTex, roughness: 0.15, metalness: 0.3 });
  // Живая вода: рябь из нескольких бегущих волн (без текстур), отражение неба
  // по Френелю — у горизонта вода почти целиком «небо», у моста темнее и видна
  // толща; солнечная дорожка из бликов, на закате золотая. Один материал на реку.
  const waterTime = { value: 0 };
  waterMat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, skyReflection, { uWaterTime: waterTime });
    shader.vertexShader = 'varying vec3 vWaterPos;\n' + shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n  vWaterPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = 'varying vec3 vWaterPos; uniform float uWaterTime;\n' +
      'uniform vec3 uEnvTop, uEnvHorizon, uSunDir, uSunColor; uniform float uSunGlint;\n' +
      shader.fragmentShader.replace('#include <opaque_fragment>', `
      {
        vec2 p = vWaterPos.xz * 0.35;
        float t = uWaterTime;
        vec2 g = vec2(sin(p.x * 1.7 + t * 1.3) + 0.5 * sin(p.x * 3.1 - p.y * 2.3 + t * 2.1) + 0.25 * sin(p.y * 5.7 + p.x * 1.3 + t * 2.9),
                      cos(p.y * 1.9 - t * 1.1) + 0.5 * cos(p.y * 3.7 + p.x * 2.9 + t * 1.7) + 0.25 * cos(p.x * 6.1 - p.y * 1.1 + t * 3.3));
        vec3 wn = normalize(vec3(g.x * 0.2, 1.0, g.y * 0.2));
        vec3 wv = normalize(cameraPosition - vWaterPos);
        vec3 wr = reflect(-wv, wn);
        float wf = 0.04 + 0.96 * pow(1.0 - max(dot(wn, wv), 0.0), 5.0);
        vec3 wsky = mix(uEnvHorizon, uEnvTop, smoothstep(0.02, 0.3, wr.y));
        // вода остаётся синей: отражение не больше половины, полосами по ряби
        outgoingLight = mix(outgoingLight * 0.9, wsky, clamp(wf * 0.55, 0.0, 0.5));
        outgoingLight += pow(max(dot(wr, uSunDir), 0.0), 500.0) * uSunGlint * 7.0 * uSunColor;
      }
      #include <opaque_fragment>`);
  };
  const water = new THREE.Group();
  // справа вода сразу за тротуаром, слева — за второй проезжей частью
  const innerR = CFG.roadHalf + CFG.sidewalk;
  const innerL = CFG.roadHalf + CFG.median + CFG.farRoad + CFG.farWalk;
  const leftBank=new THREE.Group();
  water.add(leftBank);
  for (const s of [-1, 1]) {
    const bankSide=s>0 ? water : leftBank;
    const inner = s > 0 ? innerR : innerL;
    const w = new THREE.Mesh(new THREE.PlaneGeometry(400, RIVER_HALF * 2), waterMat);
    w.rotation.x = -Math.PI / 2;
    w.position.set(s * (inner + 200), 0.18, 0);
    bankSide.add(w);
    // мост по образу моста Тәуелсіздік: бетонный борт, узорные перила, фонари-колосья
    bankSide.add(bridgeSide(s, inner));
    // гранитная набережная на концах
    for (const e of [-1, 1]) {
      const bank = new THREE.Mesh(new THREE.BoxGeometry(400, 1.2, 3), new THREE.MeshStandardMaterial({ color: 0xb9ada0, roughness: 0.9 }));
      bank.position.set(s * (inner + 200), 0.1, e * RIVER_HALF);
      bankSide.add(bank);
    }
  }
  water.visible = false;
  skipHiddenTransforms(water);
  scene.add(water);
  let waterS = null;

  // План формируется по возрастанию дистанции. Поиск окна — логарифмический.
  function firstAt(s) {
    let lo=0, hi=plan.length;
    while(lo<hi){
      const mid=(lo+hi)>>>1;
      if(plan[mid].s<s)lo=mid+1;else hi=mid;
    }
    return lo;
  }
  function mallBetween(lo,hi,make=null){
    ensure(hi);
    for(let i=firstAt(lo);i<plan.length&&plan[i].s<=hi;i++){
      const it=plan[i];
      if(make?it.make===make:it.make===megaSilkWay||it.make===keruen)return it;
    }
    return null;
  }
  function megaStopBetween(lo,hi){return mallBetween(lo,hi,megaSilkWay)?.s??null;}
  function megaAt(s){return megaStopBetween(s-.1,s+.1)!==null;}
  function mallStopBetween(lo,hi){return mallBetween(lo,hi)?.s??null;}
  function mallAt(s){
    const it=mallBetween(s-.1,s+.1);
    return it?.make===megaSilkWay?'MEGA Silk Way':it?.make===keruen?'Keruen':null;
  }
  // Силуэт на горизонте (lighting.js) не дублирует здание, которое уже стоит на улице:
  // пока оно впереди и ещё ~800 м после него, его дальняя копия в небе скрыта.
  const SKYLINE_KEY = new Map([[baiterek,'baiterek'],[khanShatyr,'khan'],[abuDhabiPlaza,'plaza'],
    [northernLights,'lights'],[hazretSultan,'mosque'],[pyramid,'pyramid']]);
  let skylineKey = '';
  function syncSkyline(d) {
    const hide = [];
    for (let i=firstAt(d-800);i<plan.length && plan[i].s<=d+600;i++) {
      const k = SKYLINE_KEY.get(plan[i].make);
      if (k && !hide.includes(k)) hide.push(k);
    }
    const key = hide.sort().join();
    if (key !== skylineKey) { skylineKey = key; setSkylineHidden(hide); }
  }
  // Сквер там, где ради вида на здание убраны деревья. Секции не заходят на само здание, реку, праздничную
  // площадку и к соседям (загадка, ТРЦ). Край тротуара слева зависит от типа улицы.
  const plazaList = [];
  function layPlaza(d) {
    plazaList.length = 0;
    const leftEdge = avenue.yard ? avenue.yardLeft-CFG.sidewalk : avenue.wide ? avenue.left-CFG.sidewalk : -(CFG.roadHalf+CFG.median+CFG.farRoad+CFG.sidewalk);
    const rightEdge = CFG.roadHalf + CFG.sidewalk, H = PLAZA_STEP / 2;
    for (let i = firstAt(d - 60); i < plan.length && plan[i].s <= d + 330; i++) {
      const it = plan[i];
      if (it.river || it.gate || it.quiz || it.make === megaSilkWay || it.make === keruen) continue;
      const o = objs.get(it.make), edge = it.side > 0 ? rightEdge : -leftEdge, room = o.near - edge;
      for (let s = it.s - (it.open ? 156 : 67), n = 0; s < it.s + 30; s += PLAZA_STEP, n++) {
        if (s - d < -H - 6 || s - d > CFG.viewDistance + 40) continue;
        const beside = s + H > it.s + o.from - 1 && s - H < it.s + o.to + 1;
        if (beside && room < PLAZA_SLIM) continue;
        if (extras.clear(it.side, 'tree', s - H, s + H, plan)) continue;
        const bend = avenue.classic && turnNear(s, 60); if (bend && bend.side === it.side && s + H > bend.s + 12 && s - H < bend.s + 46) continue;
        if (plan.some((e) => e !== it && (e.river ? Math.abs(e.s - s) < RIVER_HALF + H + 6
          : !e.gate && e.side === it.side && (e.quiz ? s > e.s - 62 && s < e.s + 62 : s + H > e.s + objs.get(e.make).from - 6 && s - H < e.s + objs.get(e.make).to + 6)))) continue;
        plazaList.push({ x: it.side * (edge - .4), z: -(s - d), side: it.side, kind: beside && room < PLAZA_DEEP + .5 ? 2 : (n + (it.side > 0 ? 0 : 1)) % 2 });
      }
    }
    plaza.update(plazaList);
  }
  function update(d) {
    ensure(d);
    extras.update(d, plan);
    layPlaza(d);
    syncSkyline(d);
    let label = null;
    waterS = null;
    for (const o of objs.values()) o.obj.visible = false;
    for (let i=firstAt(d-180);i<plan.length && plan[i].s<=d+520;i++) {
      const it=plan[i];
      const ahead = it.s - d;
      if(it.river){
        waterS=it.s;
        if(ahead<225 && ahead>40)label=it.label;
        continue;
      }
      const o = objs.get(it.make);
      o.obj.visible = true;
      o.obj.position.set(it.x, 0, -ahead);
      // дымка: чем дальше, тем ближе к цвету неба
      o.obj.userData.show?.(nightOn, performance.now() / 1000);
      const dist = Math.hypot(it.x, ahead);
      const f = THREE.MathUtils.clamp((dist - 170) / 640, 0, 0.45);   // здание должно узнаваться издалека
      for (const m of o.mats) {
        m.color.copy(m.userData.base).lerp(SKY, f);
        m.emissive.copy(m.userData.baseE).lerp(SKY, f * 0.22);   // сильнее — здание выцветает добела
      }
      if (it.quiz && !it.quiz.done) continue;                    // название — только после ответа
      if (!label && ahead < 240 && ahead > (it.quiz ? 8 : 40)) label = it.label || o.obj.userData; // название — пока хорошо видно впереди

    }
    if (waterS !== null && Math.abs(waterS - d) < 400) {
      water.visible = true;
      waterTime.value = performance.now() / 1000 % 1000;
      // Слева арки за игровым тротуаром, на проспекте за встречным потоком.
      const edge=avenue.yard ? avenue.yardLeft-CFG.sidewalk :
        avenue.wide ? avenue.left-CFG.sidewalk : -innerL;
      leftBank.position.x=innerL+edge;
      water.position.z = -(waterS - d);
    } else water.visible = false;
    return label;
  }

  // Зоны, где нужен простор: возле достопримечательности (с её стороны)
  // и на всём участке реки (с обеих сторон) — там не ставим дома и деревья.
  function clear(side, s, kind, footprint) {
    const from=s+(footprint?.from ?? 0), to=s+(footprint?.to ?? 0);
    const edge=RIVER_HALF+(kind==='building' ? BANK_CLEARANCE : 0);
    if (extras.clear(side, kind, from, to, plan)) return true;     // праздничная площадка
    // дуга LRT идёт над дорогой и уходит между домами: место под ней свободно
    const bend = kind === 'stop' || kind === 'cross' || kind === 'stroll' ? null : turnNear(s, 90);
    if (bend && avenue.classic) {
      if (kind === 'median') return s < bend.s + 26 && s > bend.s - 40;
      if (side === bend.side && to > bend.s + (kind === 'building' ? 12 : 4) && from < bend.s + (kind === 'building' ? 50 : 46)) return true;
      if (kind !== 'building' && kind !== 'tree' && s > bend.s - 36 && s < bend.s + 36) return true;
    }
    const lo=Math.min(s-300,from-edge), hi=Math.max(s+300,to+edge);
    for(let i=firstAt(lo);i<plan.length && plan[i].s<=hi;i++){
      const it=plan[i];
      const c = it.s;
      if (it.river) {
        if (from <= c+edge && to >= c-edge) return true;
        continue;
      }
      if (it.gate) {                                 // под аркой и у опор — ничего лишнего
        const r = kind === 'building' ? 30 : 13;
        if (from <= c + r && to >= c - r) return true;
        continue;
      }
      if (it.quiz && kind !== 'building') {           // у арок с городами — ни столбов, ни остановок
        const r = kind === 'stop' ? 60 : 12;
        if (from <= it.quiz.gate + r && to >= it.quiz.gate - r) return true;
      }
      if (it.quiz && kind === 'lamp' && side === it.side && s > it.quiz.gate - 45 && s < c + 25) return true;   // фонари не заслоняют гостя
      if (c < s - 300 || c > s + 300) continue;
      if (kind === 'building' && side === it.side && s > c - 230 && s < c + (it.quiz ? 95 : 60)) return true;
      if (kind === 'tree' && side === it.side && s > c - (it.quiz || it.open ? 170 : 80) && s < c + 40) return true;
    }
    return false;
  }

  // ближайший Ботанический сад на трассе впереди или рядом
  function gardenNear(d) {
    for (let i = firstAt(d - 90); i < plan.length && plan[i].s <= d + 420; i++) if (plan[i].make === botanicalGarden) return plan[i].s;
    return null;
  }

  // расстояние до ближайшей реки — для звука
  function riverDist(d) {
    let m = Infinity;
    for (let i = firstAt(d - 120); i < plan.length && plan[i].s < d + 120; i++) if (plan[i].river) m = Math.min(m, Math.abs(plan[i].s - d));
    return m;
  }
  // рядом мост/река (там не ставим прилавок)
  function nearRiver(s) {
    ensure(s);
    const edge=RIVER_HALF+40;
    for(let i=firstAt(s-edge);i<plan.length && plan[i].s<s+edge;i++)
      if(plan[i].river && Math.abs(plan[i].s-s)<edge)return true;
    return false;
  }

  // участки эстакады LRT рядом с s
  function lrtSegments(s) {
    ensure(s+400);
    let lo=0,hi=lrt.length;
    while(lo<hi){const mid=(lo+hi)>>>1;if(lrt[mid].to<=s-300)lo=mid+1;else hi=mid;}
    const nearby=[];
    for(let i=lo;i<lrt.length && lrt[i].from<s+600;i++)nearby.push(lrt[i]);
    return nearby;
  }
  const turnNear = (s, pad) => { for (const l of lrt) if (Math.abs(l.turn.s + 20 - s) < pad) return l.turn; return null; };
  function lrtAt(s) {
    let lo=0,hi=lrt.length;
    while(lo<hi){const mid=(lo+hi)>>>1;if(lrt[mid].from<=s+8)lo=mid+1;else hi=mid;}
    return lo>0 && s<=lrt[lo-1].to+8;
  }

  // ночь: дымка к ночному небу, здания подсвечены прожекторами снизу
  function setNight(on, skyColor) {
    nightOn = !!on;
    SKY.set(skyColor);
    setBridgeNight(on); plaza.setNight(on);
    for (const o of objs.values()) nightLook(o);
  }
  function nightLook(o) {
    const on = nightOn;
    for (const m of o.mats) {
      if(m.userData.nightWindows){
        m.userData.baseE.setHex(on?0xfff4de:0x000000);
        continue;
      }
      if(m.userData.nightEdge)m.emissiveIntensity=on?2.4:.38;
      m.userData.baseEday ||= m.userData.baseE.clone();
      m.userData.baseE.copy(on ? m.userData.base.clone().multiplyScalar(m.userData.glow ?? 0.32).add(m.userData.baseEday) : m.userData.baseEday);
    }
  }

  return { stationBefore, addStation, update, clear, districtAt, reset, megaAt, megaStopBetween, mallAt, mallStopBetween, gateBetween, quizBetween, dropAt, nearRiver, riverDist, gardenNear, lrtSegments, lrtAt, turnNear, setNight, extras, get plan() { return plan; },
    // один недостроенный город за вызов; false — все готовы
    buildAhead() {
      for (let i = 0; i < QUIZ.length; i++) { const r = QUIZ[(quizNext + i) % QUIZ.length]; if (!objs.has(r.make)) { build(r); return true; } }
      return false;
    },
    places: () => [...objs.values()].map((o) => ({ obj: o.obj })),
    around(lo, hi) { const set = new Set(); for (let i = firstAt(lo); i < plan.length && plan[i].s <= hi; i++) if (plan[i].make && objs.has(plan[i].make)) set.add(objs.get(plan[i].make).obj); return set; } };
}



// для стенда tools/viewer.html
export const LANDMARK_BUILDERS = { baiterek, khanShatyr, nurAlem, akorda, pyramid, northernLights, abuDhabiPlaza, hazretSultan };
