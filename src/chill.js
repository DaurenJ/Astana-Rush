// Парень у Ботанического сада: 192 см, рука в кармане, никуда не торопится. Стоит у края правого тротуара
// напротив входа в сад, провожает курьера взглядом и говорит свою фразу. Столкнуться с ним нельзя.
// Модель (chillModel.js) подгружается, когда сад впервые оказывается недалеко.
import * as THREE from 'three';
import { CFG, bayOffset } from './config.js';
import { lang } from './i18n.js';

const LINE = lang === 'en' ? ['Why strain yourself', 'if you don’t have to?'] : ['Зачем напрягаться,', 'если можно не напрягаться'];

function phrase() {
  const c = document.createElement('canvas'); c.width = 768; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#fffef5'; g.strokeStyle = '#1b2a3a'; g.lineWidth = 8;
  g.beginPath(); g.roundRect(8, 8, 752, 188, 56); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(628, 192); g.lineTo(700, 248); g.lineTo(700, 192); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(626, 196); g.lineTo(700, 248); g.lineTo(702, 190); g.stroke();
  g.fillStyle = '#1b2a3a'; g.textAlign = 'center'; g.textBaseline = 'middle';
  LINE.forEach((s, i) => { let px = 58; do g.font = `900 ${px}px system-ui, sans-serif`; while (g.measureText(s).width > 690 && (px -= 2) > 30); g.fillText(s, 384, 68 + i * 70); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true, fog: false }));
  s.scale.set(4.2, 1.4, 1); s.center.set(.95, 0); s.visible = false; return s;
}

const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
function geo(m) {
  const q = new Uint16Array(bytes(m.p).buffer), n = new Int8Array(bytes(m.n).buffer), pos = new Float32Array(q.length), g = new THREE.BufferGeometry();
  for (let i = 0; i < q.length; i++) pos[i] = m.lo[i % 3] + q[i] / 65535 * m.size[i % 3];
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3, true));
  if (m.c) { const a = bytes(m.c), col = new Float32Array(a.length); for (let i = 0; i < a.length; i++) col[i] = (a[i] / 255) ** 2; g.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
  if (m.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(bytes(m.uv).buffer), 2, true));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(m.i).buffer), 1));
  return g;
}
async function load() {
  const M = await import('./chillModel.js');
  const img = new Image(); img.src = M.f; await img.decode();
  const face = new THREE.Texture(img); face.colorSpace = THREE.SRGBColorSpace; face.anisotropy = 4; face.needsUpdate = true;
  const root = new THREE.Group(), head = new THREE.Group(), cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75, side: THREE.DoubleSide });
  const body = new THREE.Mesh(geo(M.body), cloth); body.castShadow = true; root.add(body, head); head.position.fromArray(M.neck);
  head.add(new THREE.Mesh(geo(M.head), cloth), new THREE.Mesh(geo(M.face), new THREE.MeshStandardMaterial({ map: face, transparent: true, roughness: .6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
  return { root, head };
}

export function createChill({ scene, landmarks, deliveryNear, feastAt }) {
  const bubble = phrase(); scene.add(bubble);
  let guy = null, loading = false, spot = null, garden = null, time = 0;
  const free = (s) => !bayOffset(1, s) && !feastAt(s, 12) && !deliveryNear(s, 26, 26) && !landmarks.nearRiver(s) && !landmarks.quizBetween(s - 40, s + 60);
  function hide() { if (guy) guy.root.visible = false; bubble.visible = false; }
  function preload() {
    if (loading) return false;
    loading = true;
    load().then((m) => { guy = m; hide(); scene.add(m.root); }, (e) => console.warn('chill', e));
    return true;
  }
  function update(dt, c) {
    const g = landmarks.gardenNear(c.d);
    if (g !== garden) { garden = g; spot = null; if (g !== null) for (const o of [-10, 12, -32, 34, -54, 56]) if (g + o > c.d + 150 && free(g + o)) { spot ??= g + o; if (!landmarks.lrtAt(g + o)) { spot = g + o; break; } } }
    if (spot === null) { hide(); return; }
    if (!guy) { preload(); return; }
    const ahead = spot - c.d, x = CFG.roadHalf + 2.9;
    if (ahead > 150 || ahead < -12) { hide(); return; }
    time += dt;
    const r = guy.root; r.visible = true; r.position.set(x, CFG.curbHeight - .04, -ahead); r.rotation.y = -.42 + Math.sin(time * .5) * .012; r.scale.y = 1 + Math.sin(time * 1.5) * .0015;
    // голова поворачивается за курьером, но не дальше, чем позволяет шея
    const look = THREE.MathUtils.clamp(Math.atan2(-x, Math.max(-4, ahead) + .001) - r.rotation.y, -1.05, .5), k = 1 - THREE.MathUtils.smoothstep(ahead, 14, 45);
    guy.head.rotation.y += (look * k - guy.head.rotation.y) * Math.min(1, dt * 7); guy.head.rotation.z = .03 + Math.sin(time * .7) * .012;
    // облачко издалека крупнее, чтобы фраза успела прочитаться, и не уходит за правый край экрана
    const k2 = THREE.MathUtils.clamp(ahead / 15, .72, 3.4);
    bubble.visible = c.state === 'run' && ahead < 58 && ahead > 8; bubble.scale.set(4.4 * k2, 4.4 / 3 * k2, 1); bubble.position.set(Math.min(x + .3, .6 + .62 * ahead), 2.3, -ahead);
    bubble.material.opacity = Math.min(1, (58 - ahead) / 5, (ahead - 8) / 2);
  }
  return { preload, update, reset() { garden = spot = null; hide(); }, clearAt: (side, s, kind) => side > 0 && spot !== null && kind !== 'building' && Math.abs(s - spot) < (kind === 'stop' ? 14 : 5), get spot() { return spot; }, get talking() { return bubble.visible; } };
}
