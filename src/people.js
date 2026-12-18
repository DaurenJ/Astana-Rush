// Люди на тротуаре — модели из Blender (assets/people.glb, tools/blender/people.py).
// Один скелет, четыре варианта: man, woman, youth, elder. Анимации: walk, phone, idle, offer.
// Пока модель не загрузилась (или её нет), makePed возвращает null — тогда остаются старые человечки.
import * as THREE from 'three';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { convertClips } from './retarget.js';

let src = null, clips = {};
// горожане Quaternius (assets/people/*.glb): у каждого свой скелет и анимации Idle/Walk/Walk_Carry/SitDown
const Q = {};
export function addQuaterniusPerson(name, gltf) {
  const box = new THREE.Box3().setFromObject(gltf.scene);
  const h = box.max.y - box.min.y;
  Q[name] = { scene: gltf.scene, clips: Object.fromEntries(gltf.animations.map((c) => [c.name, c])), k: 1.72 / (h || 1.72), y0: -box.min.y };
}
// астанчане из Meshy (assets/people/m_*.glb: модель + ходьба). Если есть для этого типа — берём только их.
export const MESHY_PEOPLE = { m_man: ['man'], m_woman: ['woman'], m_youth: ['youth'], m_azhe: ['elder'], m_seller: ['seller'] };
const M_KIND = {};
export function addMeshyPerson(name, gltf) {
  const box = new THREE.Box3().setFromObject(gltf.scene);
  const h = box.max.y - box.min.y;
  const walk = gltf.animations[0];
  Q[name] = { scene: gltf.scene, clips: { Walk: walk, Walk_Carry: walk, Idle: walk, SitDown: walk }, k: 1.74 / (h || 1.74), y0: -box.min.y, meshy: true };
  for (const k of MESHY_PEOPLE[name] || []) (M_KIND[k] ||= []).push(name);
}
// движения героя (стойка, «отдать заказ») — астанчанам из Meshy: продавщица стоит и протягивает заказ
export function setHeroClips(hero) {
  for (const q of Object.values(Q)) {
    if (!q.meshy) continue;
    const c = Object.fromEntries(convertClips(hero.animations, hero.scene, q.scene, ['idle', 'give']).map((x) => [x.name, x]));
    if (c.idle) { q.clips.Idle = c.idle; q.clips.SitDown = c.idle; }
    if (c.give) q.clips.Walk_Carry = c.give;
  }
}
const Q_KIND = {
  man: ['Casual_Male', 'Casual2_Male', 'Casual3_Male', 'Casual_Bald'],
  woman: ['Casual_Female', 'Casual2_Female', 'Casual3_Female'],
  youth: ['Casual2_Male', 'Casual3_Female', 'Casual3_Male'],
  elder: ['Doctor_Female_Old', 'Casual_Bald'],
  seller: ['Chef_Male', 'Chef_Female'],
};
export const PEOPLE_FILES = ['Casual_Male', 'Casual2_Male', 'Casual3_Male', 'Casual_Bald', 'Casual_Female', 'Casual2_Female', 'Casual3_Female', 'Doctor_Female_Old', 'Chef_Male', 'Chef_Female'];
const Q_ANIM = { walk: 'Walk', phone: 'Walk', idle: 'Idle', offer: 'Walk_Carry', sit: 'SitDown' };
// цвета по названиям материалов (в файлах Quaternius цвета не экспортируются — задаём сами).
// «Skin» — кожа, «Face» — глаза и брови.
const Q_COL = {   // перекрашиваем одежду и кожу, чтобы прохожие не повторялись
  Shirt: [0x2b2f3a, 0x3b4f6b, 0x8a1f24, 0x2a9d5c, 0xe94f37, 0x3b6bd6, 0xd9c7a8, 0x6b4a8a, 0xf09a2a, 0xe6e2da, 0x4b5b76],
  Pants: [0x2c3a57, 0x22262e, 0x3a3a3a, 0x4a4136, 0x5d6b7d, 0x6b5a45],
  Main: [0x7a6a5a, 0x5a4a6a, 0x3d5a6b, 0x8a5a4a, 0x6b6f75],
  Skin: [0xf0c8a6, 0xe3b38d, 0xd9a47c, 0xc8916a, 0xf4d2b4],
  Hair: [0x1e1612, 0x2a1d14, 0x3a2a1a, 0x5c402e, 0x7e423f],
};
const Q_FIX = { Face: 0x2a2220, Belt: 0x4a392c, Clothes: 0xf2f2ee, DarkClothes: 0x9a9a9a, Band: 0x83382b, Hat: 0xf4f3e8,
  Black: 0x46806e, Brown: 0x1f3436, Moustache: 0x3a2a1a };
const SELLER_KEEP = { Shirt: 0xe8e8e6, Pants: 0x7d7c5e };
function makeQ(kind, anim, t) {
  const meshy = (M_KIND[kind] || []).filter((n) => Q[n]);
  const names = meshy.length && (kind === 'seller' || Math.random() < 0.85) ? meshy : (Q_KIND[kind] || Q_KIND.man).filter((n) => Q[n]);
  if (!names.length) return null;
  const q = Q[names[(Math.random() * names.length) | 0]];
  const root = skClone(q.scene);
  const recol = {};
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.frustumCulled = false;
    if (q.meshy) return;                                  // у астанчан из Meshy своя текстура
    const nm = o.material.name;
    let c = Q_FIX[nm];
    if (kind === 'seller' && SELLER_KEEP[nm]) c = SELLER_KEEP[nm];
    if (c === undefined && Q_COL[nm]) c = recol[nm] ??= (kind === 'elder' && nm === 'Hair' ? pick([0x9a9a9a, 0xbdbdbd]) : pick(Q_COL[nm]));
    if (c !== undefined) o.material = roleMat('q' + nm, c);
  });
  const kk = q.k * (kind === 'seller' ? 1.22 : 1);   // продавца за высоким прилавком делаем крупнее — видно руки
  root.scale.setScalar(kk);
  root.position.y = q.y0 * kk;
  const mixer = new THREE.AnimationMixer(root);
  const clip = q.clips[Q_ANIM[anim] || 'Walk'] || q.clips.Walk || Object.values(q.clips)[0];
  mixer.clipAction(clip).play();
  const dur = clip.duration || 1;
  mixer.setTime(anim === 'offer' ? dur * 0.25 : anim === 'sit' ? dur * 0.99 : t % dur);
  const g = new THREE.Group();
  g.add(root);
  g.userData.ped = { kind, mixer, dur, setTime: (tt) => mixer.setTime(((tt % dur) + dur) % dur) };
  return g;
}
export function setPeopleModel(gltf) {
  src = gltf.scene;
  for (const c of gltf.animations) clips[c.name] = c;
}
export const peopleReady = () => !!src || Object.keys(Q).length > 0;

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
  const q = makeQ(kind || pick(['man', 'man', 'woman', 'woman', 'youth', 'elder']), anim, t);
  if (q) return q;
  if (!src) return null;
  if (kind === 'seller') kind = 'man'; // общий people.glb без костюма повара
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
