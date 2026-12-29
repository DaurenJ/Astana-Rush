// Грузовики по листу 07: Газель с бирюзовым фургоном, бордовый магистральный грузовик, снегоуборщик.
// Кабины — профиль со скруглениями, а не коробки; габариты и крыша те же, по ним бегает курьер.
import * as THREE from 'three';
import { slab } from './goods.js';

const M = {}, T = {};
const mat = (k, o) => (M[k] ||= new THREE.MeshStandardMaterial({ roughness: .45, ...o }));
function tex(k, w, h, draw) {
  if (T[k]) return T[k];
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return (T[k] = t);
}
// профиль сбоку (z, y), нос +Z; w — ширина
function side(points, w, bevel = .07) {
  const s = new THREE.Shape(); points.forEach(([z, y], i) => s[i ? 'lineTo' : 'moveTo'](z, y)); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: w - bevel * 2, bevelThickness: bevel, bevelSize: bevel * .8, bevelOffset: -bevel * .8, bevelSegments: 3 });
  g.rotateY(-Math.PI / 2); g.translate(w / 2 - bevel, 0, 0); return g;
}
function kit(g) {
  const put = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); g.add(o); return o; };
  return { put, box: (w, h, d, m, x, y, z, rx = 0) => put(new THREE.BoxGeometry(w, h, d), m, x, y, z, rx), pad: (w, h, d, m, x, y, z, rx = 0) => put(slab(w, h, d, .06, .02), m, x, y, z, rx),
    face: (w, h, m, x, y, z, ry = 0, rx = 0) => put(new THREE.PlaneGeometry(w, h), m, x, y, z, rx, ry) };
}
function wheelSet(K, xs, zs, r, twin = 0) {
  const tyre = mat('tTyre', { color: 0x211f26, roughness: .9 }), hub = mat('tHub', { color: 0xc3c6cf, roughness: .35, metalness: .4 }), core = mat('tCore', { color: 0x5b5d68, roughness: .6 });
  const a = new THREE.CylinderGeometry(r, r, .28 + twin, 20).rotateZ(Math.PI / 2), b = new THREE.CylinderGeometry(r * .62, r * .62, .3 + twin, 18).rotateZ(Math.PI / 2), c = new THREE.CylinderGeometry(r * .26, r * .26, .33 + twin, 10).rotateZ(Math.PI / 2);
  for (const x of xs) for (const z of zs) { K.put(a, tyre, x, r, z); K.put(b, hub, x, r, z); K.put(c, core, x, r, z); }
}
const glassTex = () => tex('tGlass', 256, 128, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#2b3f72'); q.addColorStop(.55, '#1d2950'); q.addColorStop(1, '#0f1530'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = '#d98a5a66'; for (const [x, y, a] of [[40, 40, 60], [120, 62, 80], [190, 30, 46]]) { g.beginPath(); g.ellipse(x, y, a, 9, -.25, 0, 7); g.fill(); } });
const glass = () => mat('tGlassM', { map: glassTex(), roughness: .16, metalness: .2 });
const lamp = () => mat('tLamp', { color: 0xfff4d8, emissive: 0xffe2a8, emissiveIntensity: .9 }), tail = () => mat('tTail', { color: 0xd81f22, emissive: 0xff2a22, emissiveIntensity: .75 }), amber = () => mat('tAmber', { color: 0xff9420, emissive: 0xff7a00, emissiveIntensity: .5 });
const dark = () => mat('tDark', { color: 0x25242e, roughness: .75 }), steel = () => mat('tSteel', { color: 0xb9bcc8, roughness: .35, metalness: .35 });
const tape = () => mat('tTape', { map: tex('tape', 256, 32, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#fff' : '#e0261f'; g.beginPath(); g.moveTo(i * 32, 32); g.lineTo(i * 32 + 16, 0); g.lineTo(i * 32 + 48, 0); g.lineTo(i * 32 + 32, 32); g.fill(); } }) });

// Знак: Байтерек с сетчатым шаром
function tower(g, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = g.fillStyle = '#ffce3a'; g.lineCap = 'round';
  g.lineWidth = 6; g.beginPath(); g.arc(0, -86, 40, 0, 7); g.stroke();
  g.lineWidth = 3.5; for (const k of [.35, .75]) { g.beginPath(); g.ellipse(0, -86, 40 * k, 40, 0, 0, 7); g.stroke(); } for (const dy of [-20, 0, 20]) { const a = Math.sqrt(1600 - dy * dy); g.beginPath(); g.moveTo(-a, -86 + dy); g.lineTo(a, -86 + dy); g.stroke(); }
  for (const d of [-1, 1]) for (const [tx, ty, w, f, lw] of [[78, -112, 16, 40, 11], [46, -58, 9, 24, 9], [18, -40, 4, 8, 8]]) { g.lineWidth = lw; g.beginPath(); g.moveTo(d * tx, ty); g.bezierCurveTo(d * tx * .6, ty + 60, d * w, 10, d * w, 40); g.bezierCurveTo(d * w, 74, d * f * .8, 96, d * f, 118); g.stroke(); }
  g.fillRect(-46, 112, 92, 13); g.restore();
}
export function makeGazelle(S, plate) {
  const g = new THREE.Group(), K = kit(g), white = mat('gWhite', { color: 0xf3f0f4 }), axles = [-1.75, 1.95];
  const cab = side([[1.0, .42], [2.86, .42], [2.93, .62], [2.9, 1.02], [2.72, 1.16], [2.28, 1.32], [1.72, 2.02], [1.5, 2.12], [1.0, 2.14]], 1.94); K.put(cab, white).castShadow = true;
  const board = mat('gBoard', { map: tex('gBoard', 1024, 512, (c, w, h) => { const q = c.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#0a93a0'); q.addColorStop(1, '#067a8a'); c.fillStyle = q; c.fillRect(0, 0, w, h); c.fillStyle = '#ffffff24'; for (const o of [0, 90]) { c.beginPath(); c.moveTo(0, h - 30 - o); c.quadraticCurveTo(w * .5, h * .95 - o, w, h * .42 - o); c.lineTo(w, h * .56 - o); c.quadraticCurveTo(w * .5, h * 1.06 - o, 0, h + 10 - o); c.fill(); } tower(c, 260, 252, 1.55); c.fillStyle = '#fff'; c.font = 'italic 900 96px system-ui,sans-serif'; c.fillText('ASTANA', 470, 236); c.fillText('RUSH', 470, 334); }), roughness: .55 });
  const plain = mat('gTeal', { color: 0x0a8a98, roughness: .55 });
  const body = K.put(new THREE.BoxGeometry(2.12, 1.78, 3.86), [board, board, plain, plain, plain, plain], 0, 1.62, -1.0); body.castShadow = true;
  const f = steel();
  for (const x of [-1.07, 1.07]) { for (const y of [.75, 2.49]) K.box(.08, .08, 3.92, f, x, y, -1); for (const z of [-2.93, .93]) K.box(.09, 1.78, .09, f, x, 1.62, z); }
  for (const z of [-2.93, .93]) for (const y of [.75, 2.49]) K.box(2.18, .08, .08, f, 0, y, z);
  // задние створки: петли и запоры
  K.box(.03, 1.7, .03, f, 0, 1.62, -2.96); for (const x of [-.24, .24]) { K.box(.045, 1.72, .045, f, x, 1.62, -2.985); K.box(.3, .06, .05, f, x + Math.sign(x) * .1, 1.36, -3.0); }
  for (const s of [-1, 1]) for (const y of [1.0, 1.62, 2.26]) K.box(.26, .07, .04, f, s * .93, y, -2.97);
  K.box(1.0, .2, 5.4, dark(), 0, .5, -.1); K.box(2.0, .16, .12, dark(), 0, .5, -2.96);
  // стекло, фары, решётка
  K.face(1.66, .88, glass(), 0, 1.7, 2.06, 0, -.68); for (const s of [-1, 1]) {
    const w = new THREE.Shape(); w.moveTo(1.16, 1.3); w.lineTo(2.16, 1.3); w.lineTo(1.66, 1.94); w.lineTo(1.16, 1.98); w.closePath(); const wg = new THREE.ShapeGeometry(w); wg.rotateY(-Math.PI / 2); K.put(wg, mat('gSide', { color: 0x22305a, roughness: .2, side: THREE.DoubleSide }), s * .985, 0, 0);
    K.pad(.42, .24, .1, lamp(), s * .72, .98, 2.86, -.25); K.pad(.14, .3, .2, dark(), s * 1.12, 1.5, 2.05); K.box(.16, .05, .06, dark(), s * 1.02, 1.42, 2.05); K.pad(.13, .1, .05, amber(), s * .62, .6, 2.95);
    K.box(.36, .15, .06, tail(), s * .8, .56, -3.02); K.box(.12, .06, .05, amber(), s * 1.08, .66, .2); K.box(.05, .12, 1.3, f, s * 1.0, .5, .1);
  }
  K.pad(1.1, .36, .08, dark(), 0, .9, 2.92); for (let i = 0; i < 3; i++) K.box(.96, .02, .03, f, 0, .8 + i * .1, 2.97); K.pad(1.96, .24, .2, dark(), 0, .5, 2.88);
  K.face(.56, .13, plate, 0, .5, 3.0); K.face(.56, .13, plate, 0, .52, -3.03, Math.PI);
  wheelSet(K, [-.9, .9], axles, .4);
  return { g, axles, r: .4, side: 1.05, lampX: .72, head: .98, tail: .56 };
}
export function makeHauler(S, plate) {
  const g = new THREE.Group(), K = kit(g), red = mat('hRed', { color: 0x9c2438, roughness: .36 }), h = S.L / 2, axles = [-h + 1.15, -h + 2.3, h - 1.35];
  const cab = side([[h - 2.05, .62], [h - .05, .62], [h, .95], [h - .02, 1.55], [h - .22, 2.42], [h - .42, 2.66], [h - .9, 2.86], [h - 2.05, 2.92]], 2.3, .1); K.put(cab, red).castShadow = true;
  const rib = mat('hBox', { map: tex('hBox', 256, 256, (c) => { for (let y = 0; y < 256; y += 32) { const q = c.createLinearGradient(0, y, 0, y + 32); q.addColorStop(0, '#dcd9e6'); q.addColorStop(.4, '#c0bccb'); q.addColorStop(.85, '#a19cb0'); q.addColorStop(1, '#7f7a92'); c.fillStyle = q; c.fillRect(0, y, 256, 32); } }), roughness: .45 });
  const L = S.L - 2.35, plain = mat('hPlain', { color: 0xb9b5c4, roughness: .55 }), body = K.put(new THREE.BoxGeometry(2.36, 2.1, L), [rib, rib, plain, plain, plain, plain], 0, 1.97, -h + L / 2); body.castShadow = true;
  const f = steel(), cz = -h + L / 2;
  for (const x of [-1.19, 1.19]) { for (const y of [.95, 3.0]) K.box(.09, .09, L + .04, f, x, y, cz); for (const z of [-h, -h + L]) K.box(.1, 2.1, .1, f, x, 1.97, z); K.box(.02, .09, L, tape(), x * 1.045, .95, cz); }
  for (const y of [.95, 3.0]) K.box(2.4, .09, .09, f, 0, y, -h);
  for (const x of [-.55, -.2, .2, .55]) { K.box(.045, 2.02, .045, f, x, 1.97, -h - .06); K.box(.2, .06, .05, f, x, 1.55, -h - .08); } K.box(.03, 2.02, .03, dark(), 0, 1.97, -h - .055);
  for (const s of [-1, 1]) for (const y of [1.25, 1.97, 2.7]) K.box(.28, .08, .04, f, s * 1.03, y, -h - .06);
  K.box(1.1, .3, S.L - .6, dark(), 0, .72, 0); K.box(2.2, .18, .1, tape(), 0, .55, -h - .02);
  K.face(2.0, .86, glass(), 0, 2.03, h - .1, 0, -.2); K.pad(2.02, .2, .3, red, 0, 2.52, h - .22, -.1); K.pad(1.86, .1, .3, dark(), 0, 2.46, h + .02, .3);
  for (let i = 0; i < 4; i++) K.pad(1.5 - i * .05, .085, .07, dark(), 0, 1.42 - i * .14, h + .0); K.pad(2.24, .34, .2, red, 0, .72, h - .06); K.pad(1.5, .17, .06, dark(), 0, .7, h + .04);
  for (const s of [-1, 1]) {
    K.pad(.44, .22, .1, lamp(), s * .87, 1.02, h - .01); K.pad(.2, .1, .06, amber(), s * .87, .72, h + .04);
    const w = new THREE.Shape(), z = h - .3; w.moveTo(z - .82, 1.68); w.lineTo(z + .1, 1.66); w.lineTo(z - .06, 2.4); w.lineTo(z - .82, 2.42); w.closePath(); const wg = new THREE.ShapeGeometry(w); wg.rotateY(-Math.PI / 2); K.put(wg, mat('gSide', { color: 0x22305a, roughness: .2, side: THREE.DoubleSide }), s * 1.162, 0, 0);
    K.pad(.16, .56, .22, dark(), s * 1.32, 2.0, h - .1); K.box(.2, .05, .06, dark(), s * 1.22, 2.3, h - .15);
    K.box(.4, .16, .06, tail(), s * .85, .74, -h - .05); K.box(.1, .3, 1.5, f, s * 1.08, .66, .55); K.pad(.5, .5, 1.1, f, s * .9, .72, -.9); K.box(.16, .07, .05, amber(), s * .5, 2.76, h - .42);
  }
  K.face(.6, .14, plate, 0, .7, h + .08); K.face(.6, .14, plate, 0, .74, -h - .08, Math.PI);
  wheelSet(K, [-1.0, 1.0], axles, .5, .06);
  return { g, axles, r: .5, side: 1.18, lampX: .87, head: 1.02, tail: .74 };
}
// Снегоуборщик: кабина, трапециевидный бункер, гнутый отвал. h — половина длины.
export function plowBody(inner, h) {
  const K = kit(inner), o = mat('pOrange', { color: 0xf28a1a, roughness: .42 }), L = h * 2, d = dark(), f = steel();
  K.put(side([[h - 2.1, .7], [h - .02, .7], [h, 1.3], [h - .08, 1.55], [h - .24, 2.5], [h - .42, 2.72], [h - 2.1, 2.78]], 2.36, .1), o);
  K.face(2.0, .86, glass(), 0, 2.02, h - .1, 0, -.17); K.pad(1.5, .5, .07, d, 0, 1.27, h + .01); for (let i = 0; i < 3; i++) K.box(1.3, .03, .03, f, 0, 1.12 + i * .15, h + .06); K.pad(2.36, .4, .25, d, 0, .72, h - .04);
  // бункер: книзу уже
  const s = new THREE.Shape(); s.moveTo(-.62, 0); s.lineTo(.62, 0); s.lineTo(1.24, 1.0); s.lineTo(1.24, 1.62); s.lineTo(-1.24, 1.62); s.lineTo(-1.24, 1.0); s.closePath();
  const hop = new THREE.ExtrudeGeometry(s, { depth: L - 2.75, bevelThickness: .05, bevelSize: .04, bevelOffset: -.04, bevelSegments: 2 }); K.put(hop, o, 0, 1.22, -h + .1);
  for (const x of [-1.25, 1.25]) { K.box(.03, .22, L - 2.9, tape(), x, 2.62, -1.3); for (let z = -h + .8; z < h - 2.6; z += 1.3) K.box(.05, .95, .1, o, x * .98, 2.35, z); for (const z of [h - 2.75]) for (let i = 0; i < 6; i++) K.box(.34, .035, .035, f, x * .9, 1.0 + i * .3, z + .12); }
  K.box(2.1, .24, .04, tape(), 0, 2.62, -h + .02);
  for (const x of [-1, 1]) {
    K.pad(.42, .2, .1, lamp(), x * .84, .95, h + .05); K.pad(.15, .5, .2, d, x * 1.3, 2.0, h - .12); K.box(2.0 * .1, .05, .06, d, x * 1.22, 2.28, h - .2); K.box(.12, .3, 1.3, f, x * 1.06, .66, .5);
    const w = new THREE.Shape(), z = h - .34; w.moveTo(z - .85, 1.62); w.lineTo(z + .1, 1.6); w.lineTo(z - .04, 2.36); w.lineTo(z - .85, 2.38); w.closePath(); const wg = new THREE.ShapeGeometry(w); wg.rotateY(-Math.PI / 2); K.put(wg, mat('gSide', { color: 0x22305a, roughness: .2, side: THREE.DoubleSide }), x * 1.19, 0, 0);
  }
  // отвал: дуга с рёбрами и тёмным ножом
  const arc = new THREE.CylinderGeometry(.62, .62, 3.2, 14, 1, true, Math.PI * .62, Math.PI * .78); arc.rotateZ(Math.PI / 2); const bl = new THREE.Group(), KB = kit(bl);
  const bm = mat('pBlade', { color: 0xf28a1a, roughness: .4, side: THREE.DoubleSide }); KB.put(arc, bm, 0, .7, .12); for (let i = -3; i <= 3; i++) KB.put(new THREE.CylinderGeometry(.64, .64, .05, 14, 1, true, Math.PI * .62, Math.PI * .78).rotateZ(Math.PI / 2), mat('pRib', { color: 0xc4640c, side: THREE.DoubleSide }), i * .5, .7, .12);
  KB.box(3.2, .2, .07, d, 0, .16, .3); bl.position.set(0, 0, h + .55); bl.rotation.y = .3; inner.add(bl); K.box(.5, .16, .8, d, 0, .62, h + .3);
  return o;
}
