// Люди на тротуаре — модели из Blender (assets/people.glb, tools/blender/people.py).
// Один скелет, четыре варианта: man, woman, youth, elder. Анимации: walk, phone, idle, offer.
// Пока модель не загрузилась (или её нет), makePed возвращает null — тогда остаются старые человечки.
import * as THREE from 'three';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';

let src = null, clips = {};
export function setPeopleModel(gltf) {
  src = gltf.scene;
  for (const c of gltf.animations) clips[c.name] = c;
}
export const peopleReady = () => !!src;

const pick = (a) => a[(Math.random() * a.length) | 0];
const PAL = {
  skin: [0xe0b08a, 0xd29b73, 0xc48a60, 0xeac3a0, 0xb07a52],
  hair: [0x1e1612, 0x2a1d14, 0x3a2a1a, 0x5b4128, 0x7a7d82],
  shoes: [0x18191b, 0x2a2420, 0xe9e9e6, 0x3b2a1f],
  bottom: [0x2c3a57, 0x22262e, 0x3a3a3a, 0x4a4136, 0x5d6b7d],
  top: {
    man: [0x2b2f3a, 0x3b4f6b, 0x5b4636, 0x1f3a5c, 0x6b7076, 0x8a1f24],
    woman: [0xb33a3a, 0xd9c7a8, 0x6b4a8a, 0x2a2f45, 0xc28b3c, 0x3d6e5a],
    youth: [0xe94f37, 0x3b6bd6, 0x2a9d5c, 0xf09a2a, 0x7b4fc9, 0x2b2f3a],
    elder: [0x6b6f75, 0x4f5458, 0x7a6a55, 0x3d4650],
  },
  acc: {
    man: [0xd7dbe0, 0x111111], woman: [0xf0d9a0, 0xc0392b, 0x2a2a2a, 0xe6e2da],
    youth: [0x1f1f24, 0x2b6cb0, 0xd94b2b, 0x3a8a4a], elder: [0x2e3236, 0x4a3b2e, 0x23324a],
  },
};
const matCache = new Map();
function roleMat(role, color) {
  const k = role + color;
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color, roughness: role === 'shoes' || role === 'acc' ? 0.55 : 0.85 }));
  return matCache.get(k);
}

// kind: 'man' | 'woman' | 'youth' | 'elder' | undefined (случайно); anim: имя анимации
export function makePed({ kind, anim = 'walk', t = 0 } = {}) {
  if (!src) return null;
  kind ||= pick(['man', 'man', 'woman', 'woman', 'youth', 'elder']);
  const root = skClone(src);
  // оставляем только нужный вариант одежды
  const drop = [];
  root.traverse((o) => { if (o.isSkinnedMesh || (o.isGroup && ['man', 'woman', 'youth', 'elder'].includes(o.name))) {
    let p = o; while (p && !['man', 'woman', 'youth', 'elder'].includes(p.name)) p = p.parent;
    if (p && p.name !== kind) drop.push(p);
  } });
  for (const o of new Set(drop)) o.removeFromParent();
  const col = {
    skin: pick(PAL.skin), hair: kind === 'elder' ? pick([0x7a7d82, 0xa9acb0]) : pick(PAL.hair), shoes: pick(PAL.shoes),
    bottom: pick(PAL.bottom), top: pick(PAL.top[kind]), acc: pick(PAL.acc[kind]),
  };
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.material = roleMat(o.material.name, col[o.material.name] ?? 0x888888);
    o.castShadow = true;
    o.frustumCulled = false;          // габарит скелетной модели считается по позе привязки — не отсекаем
  });
  const mixer = new THREE.AnimationMixer(root);
  const clip = clips[anim] || clips.walk;
  const action = mixer.clipAction(clip);
  action.play();
  const dur = clip.duration || 1;
  mixer.setTime(t % dur);
  const g = new THREE.Group();
  g.add(root);
  g.userData.ped = { kind, mixer, dur, setTime: (tt) => mixer.setTime(((tt % dur) + dur) % dur) };
  return g;
}
