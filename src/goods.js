// Предметы забега — объёмные, узнаются по силуэту: ₸, пачка купюр, чемодан, банка, баурсаки, пиала, буква.
// Геометрия и материалы общие на все экземпляры.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bake } from './bake.js';

const mats = {}, texs = {};
const mat = (k, o) => (mats[k] ||= new THREE.MeshStandardMaterial({ roughness: .6, ...o }));
function tex(k, w, h, draw) {
  if (texs[k]) return texs[k];
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return (texs[k] = t);
}
const put = (g, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
// Коробка со скруглённым ребром по контуру (фаска ловит блик)
export function slab(w, h, d, r = .04, bevel = .02) {
  const s = new THREE.Shape(), x = w / 2 - bevel, y = h / 2 - bevel, q = Math.min(r, x, y);
  s.moveTo(-x + q, -y); s.lineTo(x - q, -y); s.quadraticCurveTo(x, -y, x, -y + q); s.lineTo(x, y - q); s.quadraticCurveTo(x, y, x - q, y); s.lineTo(-x + q, y); s.quadraticCurveTo(-x, y, -x, y - q); s.lineTo(-x, -y + q); s.quadraticCurveTo(-x, -y, -x + q, -y);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(.001, d - bevel * 2), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 5 });
  g.translate(0, 0, -d / 2 + bevel); return g;
}
function paint(g, fn) {
  g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), col = new THREE.Color();
  for (let i = 0; i < p.count; i++) { fn(col, p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)); col.toArray(c, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
// ---------- монета ₸: широкий гурт, утопленное поле и рельефный знак тенге ----------
export function coinGeometry() {
  const R = .31, T = .045, prof = [[0, T * .5], [R * .72, T * .5], [R * .76, T], [R * .95, T], [R, T * .62], [R, -T * .62], [R * .95, -T], [R * .76, -T], [R * .72, -T * .5], [0, -T * .5]].map(([x, y]) => new THREE.Vector2(Math.max(x, .0001), -y));
  const body = new THREE.LatheGeometry(prof, 28); body.rotateX(Math.PI / 2); body.computeVertexNormals();
  const parts = [paint(body.toNonIndexed(), (c, x, y, z) => { const q = Math.hypot(x, y) / R; c.setHex(q > .74 ? 0xffc624 : 0xe88f08); c.multiplyScalar(.94 + .16 * y / R); })];
  parts[0].computeVertexNormals();
  for (const s of [1, -1]) for (const [w, h, y] of [[.25, .044, .128], [.25, .052, .056], [.062, .22, -.058]]) {
    const b = new THREE.BoxGeometry(w, h, .034); b.translate(0, y, s * (T * .5 + .012)); parts.push(paint(b, (c, X, Y, Z, nx, ny, nz) => c.setHex(Math.abs(nz) > .5 ? 0xfff0a0 : 0xb96a02)));
  }
  return mergeGeometries(parts);
}
export const coinMaterial = () => mat('coin', { vertexColors: true, roughness: .34, metalness: .22, emissive: 0xffa412, emissiveIntensity: .34 });

// ---------- пачка купюр с банковской лентой ----------
export function makeNoteStack() {
  const root = new THREE.Group(), spin = new THREE.Group(); root.add(spin);
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'), map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const top = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0x555555, roughness: .85 });
  const edge = mat('noteEdge', { map: tex('noteEdge', 64, 64, (x) => { for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#e7f2dd' : '#3f8f7d'; x.fillRect(0, i * 4, 64, 4); } }), roughness: .9 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.3, .3, .68), [edge, edge, top, top, edge, edge]); body.castShadow = true; spin.add(body);
  put(spin, new THREE.BoxGeometry(.2, .315, .695), mat('noteBand', { color: 0xe8cda0, roughness: .9 }));
  spin.rotation.set(.62, 0, .1);
  root.userData.spin = spin;
  root.userData.print = (value) => {
    const col = value === 500 ? ['#2f63a8', '#5f93d4'] : value === 1000 ? ['#a8542c', '#dd8a55'] : ['#0b7f70', '#3fb59c'];
    const gr = g.createLinearGradient(0, 0, 512, 256); gr.addColorStop(0, col[0]); gr.addColorStop(.5, col[1]); gr.addColorStop(1, col[0]);
    g.fillStyle = gr; g.fillRect(0, 0, 512, 256); g.strokeStyle = '#ffffffaa'; g.lineWidth = 6; g.strokeRect(14, 14, 484, 228);
    g.lineWidth = 7; g.strokeStyle = '#ffffff55'; g.lineCap = 'round';
    for (const s of [-1, 1]) for (const t of [-1, 1]) { g.save(); g.translate(256 + s * 196, 128 + t * 66); g.scale(s, t); g.beginPath(); g.moveTo(-40, -20); g.bezierCurveTo(0, -44, 44, -20, 30, 14); g.bezierCurveTo(20, 34, -10, 22, 0, 2); g.stroke(); g.restore(); }
    g.save(); g.translate(112, 128); g.fillStyle = '#ffd44a'; for (let i = 0; i < 20; i++) { g.rotate(Math.PI / 10); g.beginPath(); g.moveTo(-5, 36); g.lineTo(0, 58); g.lineTo(5, 36); g.fill(); } g.beginPath(); g.arc(0, 0, 30, 0, 7); g.fill(); g.restore();
    g.fillStyle = '#fff'; g.font = '900 78px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#0006'; g.shadowBlur = 6; g.fillText(value, 398, 132, 170); g.shadowBlur = 0;
    map.needsUpdate = true;
  };
  return root;
}
// ---------- буква: золотая плашка со скруглением ----------
export function makeLetterTile() {
  const root = new THREE.Group(), spin = new THREE.Group(); root.add(spin);
  put(spin, slab(.98, .98, .2, .2, .045), mat('tileGold', { color: 0xffb21c, roughness: .36, metalness: .2, emissive: 0xa35a00, emissiveIntensity: .3 }));
  const c = document.createElement('canvas'); c.width = c.height = 192; const g = c.getContext('2d'), map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  for (const s of [1, -1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(.86, .86), face); p.position.z = s * .103; if (s < 0) p.rotation.y = Math.PI; spin.add(p); }
  root.userData.spin = spin;
  root.userData.print = (v) => {
    g.clearRect(0, 0, 192, 192); g.strokeStyle = '#d98500'; g.lineWidth = 7; g.beginPath(); g.roundRect(10, 10, 172, 172, 34); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 128px system-ui,sans-serif'; g.lineJoin = 'round';
    g.lineWidth = 12; g.strokeStyle = '#b06a00'; g.strokeText(v, 96, 107); g.fillStyle = '#fff3bd'; g.fillText(v, 96, 101); map.needsUpdate = true;
  };
  return root;
}
// ---------- чемодан: тёмная кожа, золотые замки, пачки внутри ----------
export function suitcaseBody(spin, lid) {
  const skin = mat('caseSkin', { color: 0x3a3547, roughness: .62 }), dark = mat('caseIn', { color: 0x1d1a26, roughness: .9 }), gold = mat('caseGold', { color: 0xf4b73c, roughness: .32, metalness: .45 });
  const flat = (w, h, d, r) => slab(w, d, h, r, .022).rotateX(Math.PI / 2);
  const base = new THREE.Group(), top = new THREE.Group();
  put(base, flat(1.4, .36, .82, .1), skin, 0, .18, 0); put(base, flat(1.3, .03, .72, .07), dark, 0, .362, 0);
  put(top, flat(1.4, .2, .82, .1), skin, 0, .1, .37); put(top, flat(1.3, .03, .72, .07), dark, 0, -.004, .37);
  for (const x of [-.44, .44]) { put(base, slab(.17, .15, .05, .03, .012), gold, x, .27, .42); put(base, slab(.07, .06, .04, .02, .01), skin, x, .26, .455); }
  const h = new THREE.TorusGeometry(.17, .034, 8, 18, Math.PI); put(base, h, gold, 0, .13, .45).rotation.x = .55 + Math.PI;
  for (const s of [-1, 1]) put(base, slab(.09, .09, .05, .02, .012), gold, s * .17, .15, .425);
  const bill = tex('bill', 256, 128, (g) => { const q = g.createLinearGradient(0, 0, 256, 128); q.addColorStop(0, '#1d8d72'); q.addColorStop(.5, '#58c39c'); q.addColorStop(1, '#1d8d72'); g.fillStyle = q; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#d9f3df'; g.lineWidth = 5; g.strokeRect(8, 8, 240, 112); g.fillStyle = '#ffd44a'; g.beginPath(); g.arc(196, 64, 25, 0, 7); g.fill(); g.fillStyle = '#ecd3a4'; g.fillRect(100, 0, 42, 128); });
  const cash = mat('cash', { map: bill, roughness: .85, emissiveMap: bill, emissive: 0x3a3a3a }), side = mat('cashSide', { color: 0x9fd0b4, roughness: .9 });
  for (const [x, y, z, a] of [[-.36, .43, -.14, 0], [.36, .43, -.14, 0], [-.36, .43, .19, 0], [.34, .43, .19, .06], [0, .43, .02, 1.57], [-.12, .55, -.1, .18], [.3, .55, .08, -.2]]) { const b = put(base, new THREE.BoxGeometry(.54, .12, .28), [side, side, cash, side, side, side], x, y, z); b.rotation.y = a; }
  bake(base); bake(top); spin.add(base); lid.add(top);
}
// ---------- банка: бирюзовый металл с жёлтой молнией ----------
export function makeCan() {
  const g = new THREE.Group(), R = .26, H = .82;
  const label = tex('can', 512, 512, (c, w, h) => {
    const q = c.createLinearGradient(0, 0, w, 0); for (const [t, k] of [[0, '#0a7f8c'], [.2, '#17a7b0'], [.35, '#0b8894'], [.6, '#056371'], [.8, '#1096a2'], [1, '#0a7f8c']]) q.addColorStop(t, k);
    c.fillStyle = q; c.fillRect(0, 0, w, h);
    for (const cx of [128, 384]) {
      c.fillStyle = '#ffce22'; c.strokeStyle = '#053f4b'; c.lineWidth = 7; c.lineJoin = 'round'; c.beginPath();
      [[44, -190], [-58, 14], [-6, 14], [-46, 150], [70, -40], [12, -40], [66, -190]].forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](cx + x, 222 + y)); c.closePath(); c.stroke(); c.fill();
      for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(cx - 122, 480 - i * 26); c.quadraticCurveTo(cx, 460 - i * 34, cx + 122, 370 - i * 42); c.lineTo(cx + 122, 382 - i * 42); c.quadraticCurveTo(cx, 474 - i * 34, cx - 122, 494 - i * 26); c.fill(); }
      c.fillStyle = '#fff'; c.font = '900 34px system-ui,sans-serif'; c.textAlign = 'center'; c.fillText('NOMAD', cx, 414); c.font = '800 21px system-ui,sans-serif'; c.fillText('ENERGY', cx, 440);
    }
    let s = 7; const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) >>> 8) / 16777216;
    for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, z = 2 + r() * 5; c.fillStyle = '#ffffff66'; c.beginPath(); c.ellipse(x, y, z, z * 1.4, 0, 0, 7); c.fill(); c.fillStyle = '#ffffffdd'; c.fillRect(x - z * .4, y - z * .6, z * .5, z * .5); }
  });
  const metal = mat('canMetal', { color: 0xd4dbe2, roughness: .28, metalness: .5 });
  put(g, new THREE.CylinderGeometry(R, R, H, 28, 1, true), mat('canLabel', { map: label, roughness: .3, metalness: .15, emissiveMap: label, emissive: 0x4a4a4a }));
  put(g, new THREE.CylinderGeometry(R * .84, R, .07, 28), metal, 0, H / 2 + .035); put(g, new THREE.CylinderGeometry(R, R * .82, .06, 28), metal, 0, -H / 2 - .03);
  put(g, new THREE.TorusGeometry(R * .83, .018, 6, 28), metal, 0, H / 2 + .075).rotation.x = Math.PI / 2;
  const tab = put(g, new THREE.TorusGeometry(.055, .017, 6, 14), metal, .03, H / 2 + .085); tab.rotation.x = Math.PI / 2; tab.scale.x = 1.4;
  bake(g); return g;
}
// ---------- пиалы с орнаментом ----------
function scrollBand(c, w, y, h, color, lw) {
  c.strokeStyle = color; c.lineWidth = lw; c.lineCap = 'round'; const n = 8, st = w / n;
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const x = (i + .5) * st; c.beginPath(); c.moveTo(x, y + h * .5); c.bezierCurveTo(x, y - h * .1, x + s * st * .1, y - h * .5, x + s * st * .3, y - h * .42); c.bezierCurveTo(x + s * st * .5, y - h * .3, x + s * st * .42, y + h * .2, x + s * st * .26, y + h * .05); c.stroke(); }
}
function bowl(g, k, base, orn, rim, inner) {
  const map = tex('bowl' + k, 1024, 256, (c, w, h) => { const q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, base[0]); q.addColorStop(1, base[1]); c.fillStyle = q; c.fillRect(0, 0, w, h); scrollBand(c, w, 112, 92, orn, 15); c.fillStyle = rim; c.fillRect(0, 0, w, 20); c.fillRect(0, 214, w, 12); });
  const P = [[.2, 0], [.3, .035], [.42, .13], [.5, .27], [.53, .42]].map(([x, y]) => new THREE.Vector2(x, y));
  put(g, new THREE.LatheGeometry(P, 36), mat('bowlM' + k, { map, roughness: .4, side: THREE.DoubleSide, emissiveMap: map, emissive: 0x333333 }));
  put(g, new THREE.CylinderGeometry(.2, .23, .07, 28), mat('bowlF' + k, { color: base[1], roughness: .5 }), 0, -.03);
  put(g, new THREE.TorusGeometry(.53, .02, 6, 36), mat('bowlR' + k, { color: rim, roughness: .35, metalness: .2 }), 0, .42).rotation.x = Math.PI / 2;
  return put(g, new THREE.CircleGeometry(.5, 32), inner, 0, .36);
}
export function makeKumysBowl() {
  const g = new THREE.Group();
  const milk = mat('milk', { map: tex('milk', 256, 256, (c, w, h) => { const q = c.createRadialGradient(110, 100, 10, 128, 128, 128); q.addColorStop(0, '#fffdf4'); q.addColorStop(1, '#efe3cb'); c.fillStyle = q; c.fillRect(0, 0, w, h); let s = 3; const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) >>> 8) / 16777216; for (let i = 0; i < 60; i++) { c.fillStyle = '#fffffff0'; c.strokeStyle = '#d9caa8'; c.beginPath(); c.arc(60 + r() * 150, 50 + r() * 120, 2 + r() * 6, 0, 7); c.fill(); c.stroke(); } }), roughness: .5 });
  bowl(g, 'K', ['#fff6e2', '#eadbc0'], '#0f9a98', '#efb23a', milk).rotation.x = -Math.PI / 2;
  bake(g); return g;
}
export function makeBaursakBowl() {
  const g = new THREE.Group();
  bowl(g, 'B', ['#a85a35', '#7c3a20'], '#f2c18a', '#c67a48', mat('bowlIn', { color: 0x6a3018 })).rotation.x = -Math.PI / 2;
  const parts = [], q = [[0, .44, .02, 1.25], [.27, .4, .1, 1.1], [-.27, .4, .08, 1.12], [.06, .4, -.28, 1.1], [-.12, .41, .3, 1.05], [.23, .4, -.2, 1], [-.25, .4, -.18, 1.02], [.12, .6, .06, 1.12], [-.13, .61, -.02, 1.1], [.02, .74, .02, 1]];
  q.forEach(([x, y, z, s], i) => {
    const b = slab(.25, .24, .22, .1, .055), p = b.attributes.position; for (let k = 0; k < p.count; k++) { const f = 1 + .1 * Math.sin(p.getX(k) * 23 + i) * Math.cos(p.getY(k) * 19 + i * 2); p.setXYZ(k, p.getX(k) * f, p.getY(k) * f, p.getZ(k) * f); }
    b.computeVertexNormals(); b.scale(s, s, s); b.rotateX(i * 1.3); b.rotateY(i * 2.1); b.rotateZ(i * .7); b.translate(x, y, z);
    parts.push(paint(b, (c, X, Y) => c.setHex(0xf0a63a).lerp(new THREE.Color(0xb8651a), Math.max(0, Math.min(1, .75 - (Y - y + .1) * 4 + (i % 3) * .06)))));
  });
  put(g, mergeGeometries(parts), mat('dough', { vertexColors: true, roughness: .55, emissive: 0x7a3a05, emissiveIntensity: .22 }));
  bake(g); return g;
}

// Общий знак «это можно брать»: золотой столб света и сияющий ободок. У препятствий его нет никогда.
const canvasTex = (w, h, draw) => { const e = document.createElement('canvas'); e.width = w; e.height = h; draw(e.getContext('2d'), w, h); const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; return t; };
let beamMat = null, orbMat = null;
export function pickupGlow(root, { orb = 0, y = .9, height = 4.4 } = {}) {
  beamMat ||= new THREE.SpriteMaterial({ map: canvasTex(64, 256, (c, w, h) => {
    const a = c.createLinearGradient(0, 0, 0, h); a.addColorStop(0, 'rgba(255,214,90,0)'); a.addColorStop(.55, 'rgba(255,220,100,.62)'); a.addColorStop(1, 'rgba(255,232,150,.95)');
    c.fillStyle = a; c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'destination-in';
    const b = c.createLinearGradient(0, 0, w, 0); b.addColorStop(0, 'rgba(0,0,0,0)'); b.addColorStop(.5, '#000'); b.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = b; c.fillRect(0, 0, w, h);
  }), transparent: true, depthWrite: false, fog: false, toneMapped: false });
  const beam = new THREE.Sprite(beamMat); beam.center.set(.5, 0); beam.scale.set(1.35, height, 1); beam.position.y = .05; beam.renderOrder = 1; root.add(beam);
  if (orb) {
    orbMat ||= new THREE.SpriteMaterial({ map: canvasTex(256, 256, (c) => {
      const g = c.createRadialGradient(128, 128, 20, 128, 128, 126);
      g.addColorStop(0, 'rgba(255,240,180,.10)'); g.addColorStop(.68, 'rgba(60,235,225,.22)'); g.addColorStop(.80, 'rgba(255,255,255,.95)'); g.addColorStop(.87, 'rgba(60,235,225,.75)'); g.addColorStop(1, 'rgba(60,235,225,0)');
      c.fillStyle = g; c.beginPath(); c.arc(128, 128, 127, 0, 7); c.fill();
    }), transparent: true, depthWrite: false, fog: false, toneMapped: false });
    const o = new THREE.Sprite(orbMat); o.scale.setScalar(orb); o.position.y = y; o.renderOrder = 2; root.add(o);
  }
  return root;
}
