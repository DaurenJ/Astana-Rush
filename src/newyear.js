// Новогоднее событие «Жаңа жыл»: с 15 декабря по 10 января (время Астаны).
// ?ny=1 / ?ny=0 — включить или выключить для проверки.
import * as THREE from 'three';
import { CFG } from './config.js';

function active() {
  const q = new URLSearchParams(location.search).get('ny');
  if (q === '1') return true;
  if (q === '0' || new URLSearchParams(location.search).get('nauryz') === '1') return false;
  const d = new Date(Date.now() + 5 * 3600e3);
  const m = d.getUTCMonth(), day = d.getUTCDate();
  return (m === 11 && day >= 15) || (m === 0 && day <= 10);
}
export const NEW_YEAR = active();

// ---------- гирлянда над дорогой: от фонаря у тротуара до разделителя ----------
const COLORS = [0xff3b3b, 0xffc928, 0x2fe07a, 0x3aa0ff, 0xffffff];
export const bulbMats = COLORS.map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .55, roughness: .22 }));
const starMat = new THREE.MeshStandardMaterial({ color: 0xffc21f, emissive: 0x8a5200, emissiveIntensity: .7, roughness: .3, metalness: .35 });
// объёмная пятиконечная звезда с гранями
const starGeo = (() => { const p = []; for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .2 : .48; p.push([Math.cos(a) * r, Math.sin(a) * r, 0]); } const v = []; for (let i = 0; i < 10; i++) { const a = p[i], b = p[(i + 1) % 10]; v.push(0, 0, .17, ...a, ...b, 0, 0, -.17, ...b, ...a); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(v.length / 3 * 2), 2)); g.computeVertexNormals(); return g; })();
const wireMat = new THREE.MeshBasicMaterial({ color: 0x1d2a36 });
const bulbGeo = new THREE.SphereGeometry(0.095, 10, 8);
export function makeGarland() {
  const g = new THREE.Group();
  const x0 = -(CFG.roadHalf + 0.5), x1 = CFG.roadHalf + CFG.sidewalk - 0.35 - 4.4, y = 6.1, sag = 0.9;
  const N = 20, pts = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N, x = x0 + (x1 - x0) * u;
    pts.push(new THREE.Vector3(x, y - sag * 4 * u * (1 - u), 0));
  }
  const wire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.03, 4), wireMat);
  g.add(wire);
  for (let i = 1; i < N; i++) {
    const b = new THREE.Mesh(bulbGeo, bulbMats[i % COLORS.length]);
    b.position.copy(pts[i]); b.position.y -= 0.09;
    g.add(b);
  }
  // золотая звезда посередине
  const star = new THREE.Mesh(starGeo, starMat);
  star.position.copy(pts[N >> 1]); star.position.y -= 0.45;
  g.add(star);
  return g;
}
// мерцание гирлянд: цвета по очереди ярче/тусклее
const base = COLORS.map((c) => new THREE.Color(c));
export function twinkle(time) {
  for (let i = 0; i < bulbMats.length; i++) {
    const k = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * 3 + i * 1.3));
    bulbMats[i].emissive.copy(base[i]).multiplyScalar(k * 1.5);
  }
}

// ---------- подарок на дороге ----------
export function makeGiftPickup() {
  const g = new THREE.Group();
  const spin = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: 0xd8262d, roughness: 0.45 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc928, roughness: 0.3, metalness: 0.5 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.52, 0.62), red); box.castShadow = true;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 0.68), red); lid.position.y = 0.3;
  const r1 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.66, 0.1), gold); r1.position.y = 0.05;
  const r2 = r1.clone(); r2.rotation.y = Math.PI / 2;
  const bow1 = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.04, 6, 12), gold); bow1.position.set(-0.1, 0.44, 0); bow1.rotation.z = 0.6;
  const bow2 = bow1.clone(); bow2.position.x = 0.1; bow2.rotation.z = -0.6;
  spin.add(box, lid, r1, r2, bow1, bow2);
  spin.scale.setScalar(1.2);
  g.add(spin);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.05, 8, 32), new THREE.MeshBasicMaterial({ color: 0xffd640 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.08;
  g.add(ring);
  g.userData.spin = spin;
  return g;
}
