// Плитка на тротуарах Астаны. Семь видов мощения; меняются на перекрёстках и зависят от района:
// новый гранит и ковры с орнаментом на левом берегу, старая брусчатка 10×20 — на правом, «волна» — во дворах.
// Все тротуары рисует один материал: рядом с границей он показывает два покрытия и латунный шов между ними.
import * as THREE from 'three';
import { CFG } from './config.js';

export const PAVE = 5, FIRST = 60;                          // размер рисунка, м; место первого перекрёстка
const N = 1024, M = N / PAVE;                              // точек в рисунке и на метр
const SEQ = {
  bulvar: ['carpet', 'granite', 'planks'], avenue: ['granite', 'carpet'], turan: ['planks', 'granite'], square: ['diamond', 'granite'],
  old: ['brick', 'diamond', 'wave'], wide: ['planks', 'granite', 'brick'], yard: ['wave', 'brick'], park: ['cobble', 'diamond'],
};

const rng = (s) => () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) >>> 8) / 16777216;
const tint = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = (v) => Math.max(0, Math.min(255, v + k | 0)); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; };

// камень-многоугольник с фаской: светлая кромка сверху и слева, тёмная — снизу и справа
function stone(g, pts, color, bevel = 1.6) {
  g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fillStyle = color; g.fill();
  if (!bevel) return;
  g.lineWidth = bevel;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length], d = (y1 - y0) - (x1 - x0);         // нормаль наружу: вниз-вправо — тень
    g.strokeStyle = d > 0 ? 'rgba(30,26,22,.26)' : 'rgba(255,255,255,.34)';
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  }
}
const slab = (g, x, y, w, h, color, gap = 1.6, bevel) => stone(g, [[x + gap, y + gap], [x + w - gap, y + gap], [x + w - gap, y + h - gap], [x + gap, y + h - gap]].reverse(), color, bevel);
// крошка гранита
function speckle(g, r, n, x = 0, w = N, a = .3) { for (let i = 0; i < n; i++) { g.fillStyle = r() < .5 ? `rgba(48,46,50,${a})` : `rgba(255,252,246,${a})`; const s = r() < .8 ? 1 : 2; g.fillRect(x + r() * w | 0, r() * N | 0, s, s); } }
function stains(g, r, n, dark = '#3a332a', a = .1) {
  for (let i = 0; i < n; i++) { const x = r() * N, y = r() * N, q = 30 + r() * 110; for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { if (x + dx + q < 0 || x + dx - q > N || y + dy + q < 0 || y + dy - q > N) continue; const c = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, q); c.addColorStop(0, dark + Math.round(a * 255).toString(16).padStart(2, '0')); c.addColorStop(1, dark + '00'); g.fillStyle = c; g.fillRect(x + dx - q, y + dy - q, q * 2, q * 2); } }
}
// жёлтая тактильная полоса для незрячих
function tactile(g, r, x, w) {
  const h = N / 16;
  for (let j = 0; j < 16; j++) { slab(g, x, j * h, w, h, tint('#dcb03c', r() * 18 - 9)); for (let i = 0; i < 4; i++) { const q = x + w * (i + .5) / 4 - 3.5; g.fillStyle = 'rgba(96,66,10,.5)'; g.fillRect(q + 2, j * h + 6, 7, h - 12); g.fillStyle = '#efc95c'; g.fillRect(q, j * h + 6, 6, h - 12); } }
}
// «қошқар мүйіз» — бараньи рога
function horns(g, x, y, s, a) {
  g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); g.lineWidth = .17; g.lineCap = 'round';
  for (const q of [-1, 1]) { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(0, -.6, q * .1, -.95, q * .42, -.95); g.bezierCurveTo(q * .84, -.95, q * .84, -.36, q * .5, -.36); g.bezierCurveTo(q * .32, -.36, q * .3, -.6, q * .46, -.64); g.stroke(); }
  g.beginPath(); g.moveTo(0, -1.28); g.lineTo(.13, -1.1); g.lineTo(0, -.92); g.lineTo(-.13, -1.1); g.fill(); g.restore();
}

const DRAW = {
  // бульвар Нұржол: светлый гранит, бордовая кайма и ковёр с орнаментом
  carpet(g) {
    const r = rng(11), q = N / 10; g.fillStyle = '#8d867b'; g.fillRect(0, 0, N, N);
    for (let j = 0; j < 10; j++) for (let i = 0; i < 10; i++) slab(g, i * q, j * q, q, q, i === 0 || i === 9 ? tint('#6c6a6b', r() * 16 - 8) : tint(i % 2 ? '#bfb8aa' : '#b3ac9f', r() * 20 - 10));
    for (const x of [1, 8.5]) for (let j = 0; j < 20; j++) slab(g, x * q, j * q / 2, q / 2, q / 2, tint('#80554b', r() * 18 - 9));
    speckle(g, r, 16000, 0, N, .2);
    const c = N / 2, R = q * 2.55;
    for (const [k, col] of [[1, '#724840'], [.93, '#e2dacb'], [.86, '#80554b']]) stone(g, [[c, c - R * k], [c - R * k, c], [c, c + R * k], [c + R * k, c]], col, 2);
    g.strokeStyle = g.fillStyle = '#dccba4'; for (let i = 0; i < 4; i++) horns(g, c, c, R * .56, i * Math.PI / 2);
    stone(g, [[c, c - 26], [c - 26, c], [c, c + 26], [c + 26, c]], '#d9b25e', 2);
    for (const y of [0, N]) { for (const [k, col] of [[.42, '#724840'], [.33, '#e2dacb'], [.2, '#80554b']]) stone(g, [[c, y - R * k], [c - R * k, y], [c, y + R * k], [c + R * k, y]], col, 2); }
    // швы плит проходят и по ковру
    g.fillStyle = 'rgba(60,46,38,.30)'; for (let i = 2; i < 9; i++) { g.fillRect(i * q - 1, 0, 2, N); } for (let j = 0; j < 10; j++) g.fillRect(2 * q, j * q - 1, 6.4 * q, 2);
    stains(g, r, 9);
  },
  // Мәңгілік Ел после обновления: крупный светлый гранит, тёмная лента у бордюра, тактильная полоса
  granite(g) {
    const r = rng(23), h = N / 16, w = N / 8; g.fillStyle = '#85847f'; g.fillRect(0, 0, N, N);
    const tones = ['#c4c2bc', '#b8b6b1', '#cbc8c1', '#a9a8a5', '#bfbcb5', '#969696'];
    for (let j = 0; j < 16; j++) for (let i = -1; i < 8; i++) { const x = i * w + (j % 2) * w / 2, c = tones[r() * r() * 6 | 0], k = r() * 12 - 6; slab(g, x, j * h, w, h, tint(c, k), 1.4); if (i < 0) { slab(g, x + N, j * h, w, h, tint(c, k), 1.4); } }
    g.fillStyle = '#5e5e60'; g.fillRect(0, 0, N * .075, N); for (let j = 0; j < 8; j++) slab(g, 0, j * N / 8, N * .075, N / 8, tint('#595b60', r() * 14 - 7));
    tactile(g, r, N * .84, N * .075);
    for (let i = 0; i < 8; i++) slab(g, N * .075 + i * N * .765 / 8, 0, N * .765 / 8, h, tint('#6d6f74', r() * 12 - 6), 1.4);
    speckle(g, r, 26000, 0, N, .2); stains(g, r, 6, '#3a332a', .07);
  },
  // Тұран: длинные узкие плитки трёх серых тонов с редкими охристыми
  planks(g) {
    const r = rng(37), rows = 40, h = N / rows, w = N / 8; g.fillStyle = '#55534f'; g.fillRect(0, 0, N, N);
    const tones = ['#b9b7b2', '#a19f9b', '#8a8986', '#c8c5bf', '#6e6e6e', '#bf9a62'];
    for (let j = 0; j < rows; j++) { const o = (r() * 6 | 0) / 6 * w; for (let i = 0; i < 8; i++) { const c = tint(tones[[0, 0, 1, 1, 2, 3, 3, 4, 2, r() < .5 ? 5 : 1][r() * 10 | 0]], r() * 12 - 6), x = i * w + o; slab(g, x, j * h, w, h, c, 1.1, 1.2); if (x + w > N) slab(g, x - N, j * h, w, h, c, 1.1, 1.2); } }
    for (let j = 0; j < 10; j++) slab(g, 0, j * N / 10, N * .05, N / 10, tint('#4d4f53', r() * 12 - 6));
    speckle(g, r, 14000, 0, N, .16); stains(g, r, 9);
  },
  // площадь Независимости: розовый и бежевый гранит ромбами в серой раме
  diamond(g) {
    const r = rng(41), n = 8, q = N / n / 2; g.fillStyle = '#81766c'; g.fillRect(0, 0, N, N);
    const col = ['#c2a095', '#dccdb4', '#c2a095', '#b7b2ab'];
    for (let j = -1; j <= n * 2; j++) for (let i = 0; i <= n; i++) { const x = (i + (j & 1) * .5) * q * 2, y = j * q, R = rng(((j + 32) % 16) * 97 + (i % n) * 13 + 5), b = q - 1.6; stone(g, [[x, y - b], [x - b, y], [x, y + b], [x + b, y]], tint(col[((j + 32) % 4)], R() * 22 - 11)); }
    for (const x of [0, N * .92]) for (let j = 0; j < 12; j++) slab(g, x, j * N / 12, N * .08, N / 12, tint('#85807b', r() * 16 - 8));
    for (let i = 0; i < 10; i++) slab(g, N * .08 + i * N * .084, 0, N * .084, N * .05, tint('#85807b', r() * 16 - 8));
    speckle(g, r, 22000, 0, N, .24); stains(g, r, 8);
  },
  // правый берег: серая брусчатка 10×20 «ёлочкой», красная кайма, заплатки и трава в швах
  brick(g) {
    const r = rng(53), n = 48, q = N / n; g.fillStyle = '#5d5a50'; g.fillRect(0, 0, N, N);
    const patch = (x, y) => (x > 26 && x < 36 && y > 9 && y < 18) || (x > 9 && x < 15 && y > 31 && y < 41);
    const col = (x, y) => tint(patch(x % n, y % n) ? '#b9b3a8' : r() < .06 ? '#77736c' : '#999590', r() * 26 - 13);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = (x - y + n) % 4; if (k === 0) { const c = col(x, y); slab(g, x * q, y * q, q * 2, q, c, .9, 1.3); if (x === n - 1) slab(g, -q, y * q, q * 2, q, c, .9, 1.3); } else if (k === 3) { const c = col(x, y); slab(g, x * q, y * q, q, q * 2, c, .9, 1.3); if (y === n - 1) slab(g, x * q, -q, q, q * 2, c, .9, 1.3); } }
    for (const x of [0, 40]) { g.fillStyle = '#4e4038'; g.fillRect(x * q, 0, q * 2, N); for (let j = 0; j < 24; j++) for (let i = 0; i < 2; i++) slab(g, (x + i) * q, (j + (i ? .5 : 0)) * q * 2, q, q * 2, tint('#7c5c53', r() * 24 - 12), .9, 1.3); }
    stains(g, r, 16, '#2f2b24', .17);
    for (let i = 0; i < 260; i++) { const x = (r() * n | 0) * q, y = r() * N; g.fillStyle = r() < .5 ? 'rgba(86,112,52,.75)' : 'rgba(104,122,66,.6)'; g.fillRect(x - 1.5, y, 3, 4 + r() * 12); }
    speckle(g, r, 12000, 0, N, .15);
  },
  // дворы: бетонная «волна» — фигурная плитка серыми и терракотовыми рядами
  wave(g) {
    const r = rng(67), cx = 20, cy = 40, w = N / cx, h = N / cy, tri = (t) => 1 - 4 * Math.abs(((t % 1) + 1) % 1 - .5), W = (x, y) => [x + tri(y / h / 2) * 0, y + tri(x / w * 2) * h * .2];
    g.fillStyle = '#5a564e'; g.fillRect(0, 0, N, N);
    for (let j = -1; j <= cy; j++) for (let i = -1; i < cx; i++) {
      const J = (j + cy) % cy, I = (i + cx) % cx, R = rng(J * 131 + I * 17 + 9), o = (J & 1) * w / 2, x = i * w + o, y = j * h, p = 1.2, pts = [];
      for (let k = 0; k <= 4; k++) pts.push(W(x + p + (w - p * 2) * k / 4, y + p)); for (let k = 4; k >= 0; k--) pts.push(W(x + p + (w - p * 2) * k / 4, y + h - p));
      const red = J % 10 < 3 || (J % 10 === 6 && I % 4 === 0); stone(g, pts.reverse(), tint(red ? '#927061' : '#a7a49b', R() * 26 - 13 - (R() < .07 ? 26 : 0)), 1.2);
    }
    for (const x of [0, N * .95]) for (let j = 0; j < 10; j++) slab(g, x, j * N / 10, N * .05, N / 10, tint('#8f8c84', r() * 14 - 7));
    stains(g, r, 14, '#2f2b24', .15); speckle(g, r, 14000, 0, N, .17);
  },
  // парк: мелкий гранитный камень веером
  cobble(g) {
    const r = rng(79), P = N / 4, tones = ['#a5968a', '#b7a797', '#8f8780', '#c2b19c', '#9b8578']; g.fillStyle = '#6a6156'; g.fillRect(0, 0, N, N);
    for (let j = -1; j <= 9; j++) for (let i = -1; i <= 5; i++) {
      const cx = (i + (((j + 8) & 1) ? .5 : 0)) * P, cy = j * P / 2, K = rng(((j + 8) % 8) * 31 + ((i + 4) % 4) * 7 + 3);
      g.save(); g.beginPath(); g.arc(cx, cy, P / 2, 0, 7); g.clip(); g.fillStyle = '#6a6156'; g.fillRect(cx - P, cy - P, P * 2, P * 2);
      for (let k = 0; k < 6; k++) { const r1 = P / 2 * (1 - k / 6), r0 = P / 2 * (1 - (k + 1) / 6), n = Math.max(4, Math.round(Math.PI * 2 * r1 / 21)); for (let a = 0; a < n; a++) { const a0 = (a + .06 + k * .5) / n * Math.PI * 2, a1 = (a + .94 + k * .5) / n * Math.PI * 2, f = (R, A) => [cx + Math.cos(A) * R, cy + Math.sin(A) * R]; stone(g, [f(r1 - 1, a0), f(r1 - 1, (a0 + a1) / 2), f(r1 - 1, a1), f(r0 + 1, a1), f(r0 + 1, a0)].reverse(), tint(k ? tones[K() * 5 | 0] : '#77706a', K() * 18 - 9), 1); } }
      g.restore();
    }
    for (const x of [0, N * .94]) for (let j = 0; j < 12; j++) slab(g, x, j * N / 12, N * .06, N / 12, tint('#8a8078', r() * 14 - 7));
    stains(g, r, 8); speckle(g, r, 12000, 0, N, .16);
  },
};

export function createPaving(len, near) {
  const offset = new THREE.Vector2(), ready = new Map(), u = { pvB: { value: null }, pvEdge: { value: -1e4 } };
  function get(kind) {
    let t = ready.get(kind); if (t) return t;
    const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); g.lineJoin = 'round'; DRAW[kind](g);
    t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.repeat.set(1, len / PAVE); t.offset = offset;
    ready.set(kind, t); return t;
  }
  const mat = new THREE.MeshStandardMaterial({ map: get('carpet'), roughness: .93 }); u.pvB.value = mat.map;
  mat.customProgramCacheKey = () => 'paving';
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float pvZ;').replace('#include <project_vertex>', '#include <project_vertex>\npvZ = (modelMatrix * vec4(transformed, 1.)).z;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float pvZ; uniform float pvEdge; uniform sampler2D pvB;')
      .replace('#include <map_fragment>', `vec4 pvA = texture2D(map, vMapUv), pvN = texture2D(pvB, vMapUv);
        float pvD = pvZ - pvEdge, pvW = fwidth(pvZ);
        diffuseColor *= mix(pvN, pvA, step(0., pvD));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.12, .12, .125), 1. - smoothstep(.2, .2 + pvW, abs(pvD)));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .45, .18), 1. - smoothstep(.035, .035 + pvW, abs(pvD)));`);
  };
  // ширина полосы в метрах и край у бордюра зашиты в развёртку: рисунок всегда начинается от дороги
  function fit(geo, width, curbLeft) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) { const k = uv.getX(i); uv.setX(i, (curbLeft ? k : 1 - k) * width / PAVE); } return geo; }

  let street = () => 'bulvar', salt = 0, shown = null;
  const kindOf = (block) => { const q = SEQ[street(Math.max(5, FIRST + block * CFG.crossEvery + 5))] || SEQ.bulvar; return q[(((block + 1 + salt) % q.length) + q.length) % q.length]; };
  function update(d) {
    const block = Math.floor((d - near - FIRST) / CFG.crossEvery);
    if (shown !== block) { shown = block; mat.map = get(kindOf(block)); u.pvB.value = get(kindOf(block + 1)); }
    u.pvEdge.value = d - (FIRST + (block + 1) * CFG.crossEvery);
  }
  // рисунки готовим по одному за загрузочным экраном, чтобы не дёргалось в забеге
  function prewarm(renderer) { for (const k of Object.keys(DRAW)) if (!ready.has(k)) { renderer?.initTexture(get(k)); return true; } return false; }
  return { mat, fit, update, prewarm, scroll: { offset }, reset(fn, fresh) { if (fn) street = fn; if (fresh) salt = Math.random() * 6 | 0; shown = null; }, kindAt: (d) => kindOf(Math.floor((d - FIRST) / CFG.crossEvery)) };
}
