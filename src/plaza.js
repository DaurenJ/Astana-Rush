// Сквер перед достопримечательностями. Деревья там убраны, чтобы здание было видно издалека,
// поэтому место заполняем низким: газоны, изгородь, клумбы, дорожка с фонарями и скамейками,
// зимой — снежные шапки, сугробы, снеговик и ёлка с огоньками. Высокого ничего нет.
// Секция 22 м вдоль дороги; +x — от тротуара к зданию. Каждая часть — один InstancedMesh на все секции.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { uploadInstances } from './perf.js';
import { squareGreens } from './flora.js';

export const PLAZA_STEP = 22, PLAZA_DEEP = 27, PLAZA_SLIM = 7.5;
const MAX = 14;

export function createPlaza(scene) {
  const S = (o) => new THREE.MeshStandardMaterial({ roughness: 1, ...o });
  const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  const turf = tex(128, 128, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.fillStyle = '#e4e8df'; c.fillRect(0, 0, w / 2, h); for (let i = 0; i < 2600; i++) { c.fillStyle = i % 2 ? 'rgba(48,66,30,.2)' : 'rgba(255,255,225,.24)'; c.fillRect(Math.random() * w, Math.random() * h, 1, 3); } });
  const tile = tex(128, 128, (c, w, h) => { c.fillStyle = '#b9a893'; c.fillRect(0, 0, w, h); for (let r = 0; r < 4; r++) for (let q = -1; q < 4; q++) { c.fillStyle = ['#d8c8b1', '#cfbda5', '#dccfbb', '#c9b69c'][(r * 3 + q * 5 + 8) % 4]; c.fillRect(q * 32 + (r % 2) * 16 + 1, r * 32 + 1, 30, 30); } });
  // материалы: у «живых» две окраски — лето и зима
  const green = squareGreens();
  const mats = {
    lawn: S({ map: turf, color: 0x769850 }), path: S({ map: tile }), hedge: S({ map: green.wall, color: 0x6fa052 }), bush: green.leaf(0x8fb550),
    fir: green.firMat, soil: S({ color: 0x43352a }), stone: S({ color: 0xd6cfc2, roughness: .9 }), wood: S({ color: 0x9a6236, roughness: .8 }), iron: S({ color: 0x1d2329, roughness: .5, metalness: .3 }),
    bloom: green.flowerMat(), snow: S({ color: 0xffffff, roughness: .95 }), globe: S({ color: 0xfff6dd, emissive: 0xffd89a, emissiveIntensity: 0, roughness: .4 }), spark: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  };
  const SEASON = { lawn: [0x769850, 0xeaf1f8], hedge: [0x6fa052, 0x7d8f84], bush: [0x8fb550, 0xb9c2b4], path: [0xffffff, 0xb9c0c8] };
  const SUMMER = new Set(['bloom', 'soil']), WINTER = new Set(['snow', 'spark']), SHADOW = new Set(['hedge', 'bush', 'fir', 'wood', 'snow']);

  function build(draw) {
    const parts = {};
    const put = (key, geo, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, ry = 0, color = null) => {
      let g = geo.index ? geo.toNonIndexed() : geo.clone();
      g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(sx, sy, sz)));
      if (key === 'hedge') { const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const top = Math.abs(n.getY(i)) > .7, side = Math.abs(n.getX(i)) > .7; uv.setXY(i, (side ? p.getZ(i) : p.getX(i)) / 1.3, (top ? p.getZ(i) : p.getY(i)) / 1.3); } }
      else if (key === 'lawn' || key === 'path') { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 4.4, p.getZ(i) / 4.4); }
      if (mats[key].vertexColors) { const c = new THREE.Color(color ?? 0xffffff), a = new Float32Array(g.attributes.position.count * 3), o = g.attributes.color?.array; for (let i = 0; i < a.length; i += 3) { a[i] = c.r * (o ? o[i] : 1); a[i + 1] = c.g * (o ? o[i + 1] : 1); a[i + 2] = c.b * (o ? o[i + 2] : 1); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
      (parts[key] ||= []).push(g);
    };
    const cube = new THREE.BoxGeometry(1, 1, 1), ball = new THREE.IcosahedronGeometry(1, 1), low = new THREE.IcosahedronGeometry(1, 0), cone = new THREE.ConeGeometry(1, 1, 8), rod = new THREE.CylinderGeometry(1, 1, 1, 8), disc = new THREE.CylinderGeometry(1, 1, 1, 28), dome = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    const k = {
      put,
      panel(x0, x1, z0, z1) {                                     // газон в каменной кромке
        const w = x1 - x0, l = z1 - z0, x = (x0 + x1) / 2, z = (z0 + z1) / 2;
        put('stone', cube, x, .09, z, w + .36, .18, l + .36); put('lawn', cube, x, .12, z, w, .2, l);
      },
      hedge(x, z, w, l, h = .72) { put('hedge', cube, x, .2 + h / 2, z, w, h, l); const along = l > w, L = along ? l : w, W = along ? w : l; for (let i = 0, n = Math.round(L / .85); i < n; i++) { const q = -L / 2 + (i + .5) * L / n; put('bush', green.tuft, x + (along ? 0 : q), .14 + h, z + (along ? q : 0), along ? W * .52 : .62, .2, along ? .62 : W * .52, i * Math.PI); } put('snow', cube, x, .29 + h, z, w * .94, .13, l - .04); },
      bush(x, z, r) { put('bush', green.bush, x, .16 + r * .74, z, r, r * .9, r, x + z); put('snow', dome, x, .2 + r * 1.05, z, r * .8, r * .66, r * .8); },
      fir(x, z, h) { put('wood', rod, x, .3, z, .1, .5, .1); put('fir', green.fir, x, .2, z, h * 1.15, h * 1.1, h * 1.15, x); for (let i = 0; i < 4; i++) { const r = h * (.24 - i * .05), y = .35 + h * (.16 + i * .2); put('snow', cone, x, y + h * .075, z, r * .74, h * .2, r * .74, i + .5); } },
      flowers(x, z, r, cols, y = .3, n = 1) {                       // пятно цветов: низкие кочки разных оттенков
        const m = Math.max(3, Math.round(r * r * 2.6 * n)); for (let i = 0; i < m; i++) { const a = i * 2.399, q = r * Math.sqrt((i + .5) / m); put('bloom', green.flower, x + Math.cos(a) * q, y + (i % 3) * .03, z + Math.sin(a) * q, .4, .3, .4, i, cols[i % cols.length]); }
      },
      mound(x, z, a, b, h, ry = 0) { put('snow', dome, x, .12, z, a, h, b, ry); },
      bench(x, z, ry) { const c = Math.cos(ry), s = Math.sin(ry), at = (key, dx, y, dz, w, h, l) => put(key, cube, x + dx * c + dz * s, y, z - dx * s + dz * c, w, h, l, ry); for (const q of [-.8, .8]) { at('iron', 0, .32, q, .5, .5, .08); at('iron', .24, .72, q, .07, .5, .08); } for (const q of [-.17, .02, .2]) at('wood', q, .58, 0, .15, .06, 1.9); for (const q of [.76, .93]) at('wood', .26, q, 0, .05, .13, 1.9); at('snow', 0, .64, 0, .44, .07, 1.8); },
      lamp(x, z) { put('iron', rod, x, 1.6, z, .06, 3.1, .06); put('iron', rod, x, .25, z, .15, .4, .15); put('globe', new THREE.SphereGeometry(1, 14, 10), x, 3.35, z, .27, .27, .27); put('snow', dome, x, 3.52, z, .2, .13, .2); },
      ring(x, z, r, key, h, w) { for (let i = 0; i < 20; i++) { const a = (i + .5) / 20 * Math.PI * 2; put(key, cube, x + Math.cos(a) * r, .2 + h / 2, z + Math.sin(a) * r, w, h, r * .325, -a); if (key === 'hedge') put('snow', cube, x + Math.cos(a) * r, .23 + h, z + Math.sin(a) * r, w * .95, .1, r * .33, -a); } },
      disc, cube, ball, dome, rod, low, cone,
    };
    draw(k);
    return Object.entries(parts).map(([key, list]) => {
      const m = new THREE.InstancedMesh(mergeGeometries(list.map((g) => { if (!mats[key].map) g.deleteAttribute('uv'); return g; }), false), mats[key], MAX);
      m.name = 'Plaza ' + key; m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = SHADOW.has(key); m.receiveShadow = !mats[key].isMeshBasicMaterial;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.userData.key = key; scene.add(m); return m;
    });
  }
  const RED = [0xd8344a, 0xe8566a, 0xc22a40], SUN = [0xf4b92f, 0xf7cf57, 0xee9b25], LILAC = [0x8a5bc4, 0xa679da, 0x6f49aa], WHITE = [0xfdf6ee, 0xf3e4ee, 0xffffff];
  const Z0 = -8.6, Z1 = 10.8;                                      // между секциями поперечная дорожка
  const paths = (k, deep) => { k.put('path', k.cube, deep / 2, .035, -10, deep, .07, 2.5); if (deep > 20) k.put('path', k.cube, 13.8, .04, 0, 2.7, .08, 22); };
  // круглая клумба
  const A = (k) => {
    paths(k, PLAZA_DEEP); k.panel(.7, 12, Z0, Z1); k.panel(15.6, 26.6, Z0, Z1);
    for (const [z, l] of [[-5, 6.4], [7.2, 6.4]]) k.hedge(1.5, z, .8, l);
    k.put('stone', k.disc, 6.6, .2, 1.1, 3.5, .24, 3.5); k.put('soil', k.disc, 6.6, .3, 1.1, 2.95, .14, 2.95); k.ring(6.6, 1.1, 3.1, 'hedge', .42, .5); k.flowers(6.6, 1.1, 2.6, RED, .38); k.flowers(6.6, 1.1, 1.5, SUN, .56, 1.4); k.flowers(6.6, 1.1, .6, WHITE, .74, 2.6); k.mound(6.6, 1.1, 2.8, 2.8, .75);
    for (const [x, z, r] of [[3.4, -6.6, .7], [10.4, -6.9, .85], [10.6, 8.9, .8], [3.6, 9, .65], [17.2, 8.8, .85], [25, -6.6, .9]]) k.bush(x, z, r);
    for (const [x, z, h] of [[21, -2.6, 3], [23.4, .6, 3.6], [19.6, 2.4, 2.4], [22.6, 6.4, 2.7]]) k.fir(x, z, h);
    k.bench(15.1, 4, 0); k.bench(15.1, -3, 0); k.lamp(12.2, .8); k.lamp(15.4, .5); k.lamp(.9, -10);
    k.mound(9.8, 4.8, 1.9, 1.2, .5, .6); k.mound(18, -5.4, 2.3, 1.4, .6, -.4); k.mound(3.2, 5, 1.2, 1.9, .35);
    // ёлка с огоньками стоит в клумбе только зимой
    for (let i = 0; i < 4; i++) k.put('snow', k.cone, 6.6, 1.35 + i * .62, 1.1, 1.15 - i * .24, .95, 1.15 - i * .24, i); for (let i = 0; i < 34; i++) { const a = i * 2.4, q = i / 34, r = 1.12 * (1 - q) + .1; k.put('spark', k.low, 6.6 + Math.cos(a) * r, 1.0 + q * 2.5, 1.1 + Math.sin(a) * r, .085, .085, .085, 0, [0xff4b4b, 0xffd24a, 0x4bd0ff, 0x74ff8a][i % 4]); } k.put('spark', k.low, 6.6, 3.85, 1.1, .2, .24, .2, 0, 0xffe27a);
  };
  // узор из цветов: два завитка «қошқар мүйіз»
  const B = (k) => {
    paths(k, PLAZA_DEEP); k.panel(.7, 12, Z0, Z1); k.panel(15.6, 26.6, Z0, Z1);
    k.hedge(1.5, 1.1, .8, 17.4, .6);
    for (const s of [-1, 1]) for (let i = 0; i < 30; i++) { const t = i / 29, a = Math.PI * (1.0 - 1.72 * t), r = 2.7 * (1 - .52 * t), x = 6.4 + Math.sin(a) * r * .95 + .6, z = 1.1 + s * (3.0 + Math.cos(a) * r); k.put('bloom', green.flower, x, .34, z, .36, .3, .36, i, SUN[i % 3]); k.put('bloom', green.flower, x + .1, .28, z + s * .42, .28, .24, .28, i, LILAC[i % 3]); if (i % 2 === 0) k.put('snow', k.dome, x, .2, z, .55, .3, .55); }
    k.flowers(6.9, 1.1, .9, RED, .4, 1.6);
    for (const [x, z, r] of [[10.9, -7.4, .75], [10.9, -4.6, .6], [10.9, 6.8, .6], [10.9, 9.6, .75], [16.9, -7, .8], [16.9, 9.2, .8], [25.2, 1, .9]]) k.bush(x, z, r);
    k.hedge(21, -5.6, 7, .8, .6); k.hedge(21, 8, 7, .8, .6); k.flowers(21, 1.2, 2.1, LILAC); k.ring(21, 1.2, 2.5, 'stone', .16, .24); k.mound(21, 1.2, 2.2, 2.2, .5);
    k.bench(12.6, 4.2, Math.PI); k.bench(12.6, -2.2, Math.PI); k.lamp(12.2, 1); k.lamp(15.4, 8.4); k.lamp(.9, -10);
    // снеговик у дорожки
    k.put('snow', k.ball, 17.4, .62, 3.6, .62, .56, .62); k.put('snow', k.ball, 17.4, 1.42, 3.6, .44, .42, .44); k.put('snow', k.ball, 17.4, 2.02, 3.6, .3, .3, .3); k.put('spark', k.cone, 17.1, 2.02, 3.75, .07, .1, .3, -.9, 0xff8a2b); for (const s of [-.1, .12]) k.put('spark', k.low, 17.16, 2.12, 3.72 + s * 1.2, .04, .04, .04, 0, 0x1a1d22); k.put('spark', k.disc, 17.4, 1.76, 3.6, .37, .12, .37, 0, 0xc92f3c);
    k.mound(3.6, -5.6, 1.4, 2, .4); k.mound(9, 9, 1.8, 1, .45); k.mound(24, 5, 1.6, 2, .5);
  };
  // узкая полоса между тротуаром и самим зданием
  const C = (k) => {
    paths(k, PLAZA_SLIM); k.panel(.7, 6.9, Z0, Z1);
    k.hedge(1.4, -5, .75, 6, .55); k.hedge(1.4, 7.2, .75, 6, .55); for (const [z, c] of [[-5, RED], [1.1, SUN], [7.2, RED]]) { k.flowers(4.2, z, 1.35, c); k.ring(4.2, z, 1.65, 'stone', .16, .2); k.mound(4.2, z, 1.5, 1.5, .4); }
    for (const z of [-2, 4.2]) k.bush(4.2, z, .62); k.lamp(.9, -10);
  };
  const kinds = [build(A), build(B), build(C)], m = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
  let winter = false, night = false;
  // ночью снег чуть светится сам: иначе в тени фонарей он выглядит чёрной землёй
  const glow = () => { for (const key of ['lawn', 'snow']) { mats[key].emissive.setHex(0x9fb4dc); mats[key].emissiveIntensity = night ? (winter ? .34 : key === 'lawn' ? .04 : 0) : 0; } for (const key of ['hedge', 'bush', 'bloom']) { mats[key].emissive.setHex(0x2c3d33); mats[key].emissiveIntensity = night ? .5 : 0; } };
  // list: { x, z, side, kind } — kind 0/1 широкая секция, 2 узкая
  function update(list) {
    for (const [n, meshes] of kinds.entries()) {
      let c = 0;
      for (const it of list) if (it.kind === n && c < MAX) { m.compose(P.set(it.x, .1, it.z), q.setFromAxisAngle(UP, it.side > 0 ? 0 : Math.PI), ONE); for (const o of meshes) o.setMatrixAt(c, m); c++; }
      for (const o of meshes) { o.count = c; o.visible = c > 0 && !(winter ? SUMMER : WINTER).has(o.userData.key); if (o.visible) uploadInstances(o); }
    }
  }
  return {
    update,
    setWinter(on) { winter = !!on; glow(); for (const [key, c] of Object.entries(SEASON)) mats[key].color.setHex(c[on ? 1 : 0]); },
    setNight(on) { night = !!on; glow(); mats.globe.emissiveIntensity = on ? 1.5 : 0; },
  };
}
