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

// Риги имеют разные оси скручивания конечностей. Сохраняем направление
// движущейся кости, переводя вращение из базиса героя в базис горожанина.
export function alignPeopleClips(hero,scene,clips){
  const axes=new Map();
  const up=new THREE.Vector3(0,1,0);
  scene.traverse(b=>{
    if(!b.isBone) return;
    const src=hero.getObjectByName(b.name.replace('mixamorig','mixamorig9'));
    if(!src) return;
    const from=src.getWorldQuaternion(new THREE.Quaternion());
    const to=b.getWorldQuaternion(new THREE.Quaternion());
    const align=new THREE.Quaternion().setFromUnitVectors(
      up.clone().applyQuaternion(to),up.clone().applyQuaternion(from));
    axes.set(b.name,from.invert().multiply(align).multiply(to).normalize());
  });
  const q=new THREE.Quaternion();
  for(const clip of clips) for(const tr of clip.tracks){
    if(!tr.name.endsWith('.quaternion')) continue;
    const name=tr.name.split('.')[0], right=axes.get(name);
    if(!right) continue;
    const parent=scene.getObjectByName(name).parent;
    const left=(axes.get(parent.name)||new THREE.Quaternion()).clone().invert();
    for(let i=0;i<tr.values.length;i+=4)
      q.fromArray(tr.values,i).premultiply(left).multiply(right).normalize().toArray(tr.values,i);
  }
}
