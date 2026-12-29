// Асық ату: собрал три асыка — впереди на дороге появляется круг с пятью асыками.
// Встал в его полосу — курьер бросает сақу и выбивает все пять, рядом — два, далеко — мимо.
import * as THREE from 'three';
import { box, canvasTex } from './props.js';
import { bake } from './bake.js';
import { pickupGlow } from './goods.js';
import { lang } from './i18n.js';

export const ASYK_NEED = 3;
let geo = null;
const mats = new Map();
const dye = (c, metal = 0) => { if (!mats.has(c)) mats.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: metal ? .32 : .5, metalness: metal, emissive: c, emissiveIntensity: .16 })); return mats.get(c); };

// Косточка: вытянутый брусок с «талией», желобом сверху, ямкой снизу и выступами по концам.
function asykGeometry() {
  if (geo) return geo;
  geo = new THREE.BoxGeometry(1, .62, .58, 14, 8, 8);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const u = x * 2, v = y / .31, w = z / .29;                           // −1…1
    const round = 1 - .16 * (v * v * w * w) - .1 * u * u * (v * v + w * w) * .5;
    const waist = 1 - .2 * Math.exp(-u * u * 7);
    y *= round * waist; z *= round * (1 - .12 * Math.exp(-u * u * 6));
    if (v > .2) y -= .15 * Math.exp(-w * w * 5) * (.5 + .5 * u * u) * v;  // желоб вдоль спинки
    if (v < -.2) y += .11 * Math.exp(-(u * u * 6 + w * w * 4));           // ямка «бүк»
    x += Math.sign(x) * .07 * Math.exp(-((w - .45) ** 2) * 6) * Math.abs(u);
    p.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}
export function makeAsyk(color = 0xffc21f, size = 1, metal = 0) {
  const o = new THREE.Mesh(asykGeometry(), dye(color, metal));
  o.scale.setScalar(size); o.castShadow = true;
  return o;
}

// Асык на дороге всегда золотой: цветной издали походил на ограждение.
const GOLD = 0xffc21f;
export function makeAsykPickup() {
  const g = new THREE.Group(), spin = new THREE.Group();
  const bone = makeAsyk(GOLD, 1.02, .25); bone.rotation.z = .5;
  spin.add(bone); g.add(spin);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.62, .05, 8, 32), new THREE.MeshBasicMaterial({ color: 0xffd36b }));
  ring.rotation.x = Math.PI / 2; ring.position.y = .08; g.add(ring);
  pickupGlow(g, { orb: 1.95, y: .9 });
  g.userData.spin = spin;
  return g;
}

// Меловой круг, пять стоящих асыков и сақа, которая прилетает от курьера.
export function makeAsykRing() {
  const g = new THREE.Group(), bones = [];
  const chalk = canvasTex(256, 256, (c) => {
    c.clearRect(0, 0, 256, 256);
    c.fillStyle = 'rgba(255,196,40,.34)'; c.beginPath(); c.arc(128, 128, 118, 0, 7); c.fill();
    c.strokeStyle = '#fff6d8'; c.lineWidth = 12; c.beginPath(); c.arc(128, 128, 116, 0, 7); c.stroke();
    c.lineWidth = 5; c.beginPath(); c.arc(128, 128, 88, 0, 7); c.stroke();
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.15, 40), new THREE.MeshBasicMaterial({ map: chalk, transparent: true, depthWrite: false }));
  disc.rotation.x = -Math.PI / 2; disc.position.y = .035; disc.scale.set(1, 1.5, 1); g.add(disc);
  for (let i = 0; i < 5; i++) { const b = makeAsyk(i % 2 ? GOLD : 0xfff0c4, .56); g.add(b); bones.push({ b, v: new THREE.Vector3(), w: new THREE.Vector3() }); }
  const saqa = makeAsyk(0xffc928, .62, .5); g.add(saqa);
  // стрелка-маячок над кругом: видно, в какую полосу встать
  // и подпись, чтобы круг с косточками не приняли за преграду
  const mark = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(256, 192, (c) => {
    c.clearRect(0, 0, 256, 192); c.lineJoin = 'round';
    c.fillStyle = '#ffd23c'; c.strokeStyle = '#0b2b40'; c.lineWidth = 10;
    c.beginPath(); c.roundRect(10, 10, 236, 96, 30); c.stroke(); c.fill();
    c.beginPath(); c.moveTo(82, 112); c.lineTo(174, 112); c.lineTo(128, 178); c.closePath(); c.stroke(); c.fill();
    c.fillStyle = '#0b2b40'; c.font = '900 66px system-ui,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(lang === 'en' ? 'ASYK' : 'АСЫҚ', 128, 61, 214);
  }), transparent: true, depthWrite: false, fog: false, toneMapped: false })); mark.scale.set(2.1, 1.575, 1); mark.renderOrder = 3; g.add(mark);
  const glow = new THREE.Group(); pickupGlow(glow, { height: 5 }); g.add(glow);
  let t = 0, flight = -1, hits = 0, from = new THREE.Vector3(), clock = 0;
  g.userData.spin = g;
  g.userData.reset = () => {
    flight = -1; t = 0; saqa.visible = false; mark.visible = glow.visible = true;
    bones.forEach(({ b }, i) => { b.position.set((i - 2) * .38, .29, (i % 2 ? -.12 : .12)); b.rotation.set(0, .25 * (i % 2 ? 1 : -1), Math.PI / 2); });
  };
  g.userData.thrown = () => flight >= 0;
  g.userData.throwFrom = (x, y, z, count) => {
    hits = count; flight = 0; mark.visible = glow.visible = false; saqa.visible = true;
    from.set(x - g.position.x, y - g.position.y, z - g.position.z);
    bones.forEach(({ v, w }, i) => { v.set((i - 2) * 1.5 + (Math.random() - .5), 3.4 + Math.random() * 2.2, -3 - Math.random() * 3); w.set(Math.random() * 14, Math.random() * 10, Math.random() * 14); });
  };
  g.userData.tick = (dt) => {
    clock += dt; mark.position.set(0, 2.6 + Math.sin(clock * 5) * .18, 0);
    if (flight < 0) return false;
    const was = flight; flight += dt / .32;
    const k = Math.min(1, flight), miss = hits ? 0 : 1.7 * Math.sign(-from.x || 1);
    saqa.position.set(from.x * (1 - k) - miss * k, from.y * (1 - k) + .25 * k + Math.sin(k * Math.PI) * .7, from.z * (1 - k));
    saqa.rotation.x += dt * 16; saqa.rotation.z += dt * 9;
    if (flight >= 1) for (let i = 0; i < 5; i++) {
      if (hits < 5 && (i < 2 || i > 1 + hits)) continue;
      const { b, v, w } = bones[i];
      v.y -= 13 * dt; b.position.addScaledVector(v, dt);
      if (b.position.y < .2) { b.position.y = .2; v.y *= -.35; v.x *= .6; v.z *= .6; w.multiplyScalar(.5); }
      b.rotation.x += w.x * dt; b.rotation.y += w.y * dt; b.rotation.z += w.z * dt;
    }
    return was < 1 && flight >= 1;                                    // момент удара
  };
  g.userData.reset();
  return g;
}
