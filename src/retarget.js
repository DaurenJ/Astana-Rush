// Перенос анимаций героя (Mixamo, кости «mixamorig9…», сантиметры) на персонажей из Meshy
// (скелет Mixamo, кости «mixamorig…», метры). Вращения костей переносим как есть,
// перемещение бёдер — с поправкой на масштаб (рост) модели.
import * as THREE from 'three';

const key = (name) => name.replace(/^mixamorig\d*/, '');
function bones(root) {
  const m = new Map();
  root.traverse((o) => { if (o.isBone && !m.has(key(o.name))) m.set(key(o.name), o); });
  return m;
}

export function convertClips(animations, srcRoot, dstRoot, names = null) {
  const src = bones(srcRoot), dst = bones(dstRoot);
  const sh = src.get('Hips'), dh = dst.get('Hips');
  // бёдра: высота в покое у источника и у цели (в единицах своих костей)
  const k = sh && dh && Math.abs(sh.position.y) > 1e-6 ? dh.position.y / sh.position.y : 0;
  const out = [];
  for (const clip of animations) {
    if (names && !names.includes(clip.name)) continue;
    const tracks = [];
    for (const t of clip.tracks) {
      const [bone, prop] = [t.name.slice(0, t.name.lastIndexOf('.')), t.name.slice(t.name.lastIndexOf('.') + 1)];
      const target = dst.get(key(bone));
      if (!target) continue;
      if (prop === 'quaternion') {
        const c = t.clone(); c.name = target.name + '.quaternion'; tracks.push(c);
      } else if (prop === 'position' && key(bone) === 'Hips' && k) {
        const c = t.clone(); c.name = target.name + '.position';
        c.values = c.values.map((v) => v * k);
        tracks.push(c);
      }
    }
    out.push(new THREE.AnimationClip(clip.name, clip.duration, tracks));
  }
  return out;
}
