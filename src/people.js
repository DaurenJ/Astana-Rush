// Люди на тротуаре — модели из Blender (assets/people.glb, tools/blender/people.py).
// Один скелет, четыре варианта: man, woman, youth, elder. Анимации: walk, phone, idle, offer.
// Пока модель не загрузилась (или её нет), makePed возвращает null — тогда остаются старые человечки.
import * as THREE from 'three';
import { bake } from './bake.js';
import { trackActor } from './lod.js';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { convertClips, alignPeopleClips } from './retarget.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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
  if(!walk) return false;
  // взрослые пропорции: у исходных моделей кукольно крупная голова
  const headBone=gltf.scene.getObjectByName('mixamorigHead');
  if(headBone)headBone.scale.multiplyScalar(name==='m_azhe' ? .88 : .82);
  Q[name] = { scene: gltf.scene, clips: { Walk: walk, Walk_Carry: walk, Idle: walk, SitDown: walk }, k: 1.74 / (h || 1.74), y0: -box.min.y, meshy: true };
  for (const k of MESHY_PEOPLE[name] || []) (M_KIND[k] ||= []).push(name);
  return true;
}
// движения героя (стойка, «отдать заказ») — астанчанам из Meshy: продавщица стоит и протягивает заказ
export function setHeroClips(hero) {
  for (const q of Object.values(Q)) {
    if (!q.meshy) continue;
    const c = Object.fromEntries(convertClips(hero.animations, hero.scene, q.scene, ['idle', 'give', 'wave']).map((x) => [x.name, x]));
    alignPeopleClips(hero.scene,q.scene,Object.values(c));
    if (c.idle) { q.clips.Idle = c.idle; q.clips.SitDown = c.idle; }
    if (c.wave) q.clips.Wave = c.wave;
    if (c.give) q.clips.Walk_Carry = c.give;
  }
}
// реалистичные жители (assets/real, Microsoft Rocketbox, MIT): скелет уже в осях героя, движения берут у него
export const REAL_PEOPLE = {
  man: ['Business_Male_02', 'Male_Adult_07', 'Male_Adult_02', 'Male_Adult_14', 'Business_Male_06', 'Male_Adult_20'],
  woman: ['Female_Adult_03', 'Business_Female_03', 'Female_Adult_02', 'Female_Adult_05'],
  youth: ['Male_Adult_09', 'Female_Adult_12'], girl: ['Female_Adult_12', 'Female_Adult_05'],
  elder: ['Female_Adult_06', 'Male_Adult_14'], schoolboy: ['Male_Child_01'], schoolgirl: ['Female_Child_01'], seller: ['Chef_Female_01'],
};
const R_KIND = {};
export function addRealPerson(name, gltf, hero) {
  const c = Object.fromEntries(convertClips(hero.animations, hero.scene, gltf.scene, ['idle', 'give', 'wave', 'walk']).map((x) => [x.name, x]));
  gltf.scene.traverse((o) => { if (o.isMesh) { o.geometry.userData.shared = true; o.material.envMapIntensity = .5; } });
  Q[name] = { scene: gltf.scene, clips: { Walk: c.walk, Idle: c.idle, SitDown: c.idle, Wave: c.wave, Walk_Carry: c.give }, k: 1, y0: 0, meshy: true, real: true };
  for (const k in REAL_PEOPLE) if (REAL_PEOPLE[k].includes(name)) (R_KIND[k] ||= []).push(name);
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
// Варианты ткани на исходных текстурах. Маски специфичны для пяти m_*.glb.
// Не меняем лицо, волосы, орнамент на платье әже и форму продавца.
const dyes = {
  man: [[24,99,99],[127,54,40]],
  youth: [[185,78,21],[65,54,157],[32,52,93],[52,52,58],[126,34,44]],
  woman: [[176,120,66],[150,70,86],[168,132,190],[30,122,126],[36,53,91],[60,62,68]],
  // пальто әже: бордовое, тёмно-зелёное, коричневое, тёмно-синее (платок не трогаем)
  elder: [[78,30,40],[34,58,48],[96,66,46],[34,42,72]],
};
// Индексы школьной формы (вариант = индекс + 1) не сдвигаются при добавлении цветов.
const SCHOOL = { youth: 2, woman: 4 };
// Брюки к вариантам: тёмные брюки женщин, серые штаны молодёжи перекрашиваются.
const PANTS = {
  woman: { 1:[44,70,116], 3:[98,98,104], 4:[44,70,116], 6:[156,134,104] },
  youth: { 1:[30,30,34], 2:[40,60,100], 4:[122,112,84], 5:[30,30,34] },
};
// Комплекты для мужчины из Meshy: куртка, брюки, футболка под курткой.
// Серый пуховик и синие джинсы в текстуре разделяются по цвету, лицо и волосы не трогаем.
const MAN_OUTFITS = [
  { shirt:[24,99,99],  jacket:[32,44,72],  pants:[30,30,34] },    // тёмно-синий пуховик, чёрные брюки
  { shirt:[127,54,40], jacket:[28,28,30],  pants:[78,80,84] },    // чёрная куртка, серые брюки
  { shirt:[200,190,170], jacket:[74,80,52], pants:null },         // хаки, джинсы
  { shirt:[32,52,93],  jacket:[96,34,40],  pants:[26,26,30] },    // бордовая куртка, чёрные джинсы
  { shirt:[24,99,99],  jacket:[140,112,80], pants:[58,58,62] },   // бежевое пальто, тёмно-серые брюки
];
function coat(q, material, kind, variant) {
  if (!variant || !material.map || !dyes[kind]) return material;
  const cache = q.variants ||= [];
  if (cache[variant]) return cache[variant];
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 384;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(material.map.image,0,0,384,384);
    const data = ctx.getImageData(0,0,384,384), pixels = data.data;
    const outfit = kind==='man' ? MAN_OUTFITS[variant-1] : null;
    const dye = outfit ? outfit.shirt : dyes[kind][variant-1];
    for (let i=0; i<pixels.length; i+=4) {
      const r=pixels[i], g=pixels[i+1], b=pixels[i+2];
      if (outfit) {
        const hi=Math.max(r,g,b), lo=Math.min(r,g,b), avg=(r+g+b)/3;
        // серый пуховик: почти без цвета, средняя яркость (волосы и обувь темнее)
        if (hi-lo<=20 && avg>=46 && avg<=104 && b>=r-4) {
          const k=avg/68;
          for(let j=0;j<3;j++) pixels[i+j]=Math.min(255,outfit.jacket[j]*k*1.35);
          continue;
        }
        // джинсы: тёмно-синие
        if (outfit.pants && r<42 && g<70 && b>=44 && b-r>=28) {
          const k=b/68;
          for(let j=0;j<3;j++) pixels[i+j]=Math.min(255,outfit.pants[j]*k*1.5);
          continue;
        }
      }
      const hi=Math.max(r,g,b), lo=Math.min(r,g,b), avg=(r+g+b)/3;
      const pants = PANTS[kind]?.[variant];
      if (pants) {
        // тёмно-синие брюки женщин (волосы тёплые — не попадают) / светло-серые штаны молодёжи
        const leg = kind==='woman' ? hi<44 && b-r>=4 && b>=12 : hi-lo<=22 && avg>=128 && avg<=230 && b>=r-3;
        if (leg) {
          const k = kind==='woman' ? avg/19 : avg/178;
          for(let j=0;j<3;j++) pixels[i+j]=Math.min(255,pants[j]*k);
          continue;
        }
      }
      const cloth = kind==='woman' ? r>85 && r>=g && r-g<39 && g-b>=0 && g-b<38 && r-b<56
        : kind==='elder' ? hi-lo<=17 && avg>=34 && avg<=74 && b>=r-10
        : b-r>22 && b-g>12 && (kind==='man' ? b>85 && b<150 : b>104);
      if (!cloth) continue;
      const brightness = kind==='woman' ? g/158 : kind==='man' ? b/74 : kind==='elder' ? avg/45 : b/200;
      for(let j=0;j<3;j++) pixels[i+j]=dye[j]*brightness;
    }
    ctx.putImageData(data,0,0);
    const m=material.clone();
    m.map=new THREE.CanvasTexture(canvas);
    m.map.colorSpace=material.map.colorSpace;
    m.map.flipY=material.map.flipY;
    return cache[variant]=m;
  } catch {
    // Недоступен Canvas или чтение пикселей — сохраняем авторскую текстуру.
    return cache[variant]=material;
  }
}

let winter=false;
export function setPeopleWinter(on) { winter=on; }
export const peopleWinter=()=>winter;
const knit = new THREE.TorusGeometry(.149,.045,6,20);
// шапка: купол и отворот; координаты в пространстве кости головы
const hatY=.168, hatZ=.012;
// Одна сетка на все шапки: купол и отворот слиты, один вызов отрисовки на человека.
const beanie = (() => {
  const crown = new THREE.SphereGeometry(.156,14,8,0,Math.PI*2,0,Math.PI/2).toNonIndexed();
  crown.scale(1,1.3,1.12); crown.translate(0,hatY,0);
  const cuff = new THREE.TorusGeometry(.152,.028,6,18).toNonIndexed();
  cuff.rotateX(Math.PI/2); cuff.scale(1.02,1.15,1.12); cuff.translate(0,hatY+.008,0);
  for (const g of [crown,cuff]) g.deleteAttribute('uv');
  return mergeGeometries([crown,cuff]);
})();
const parcel = new THREE.BoxGeometry(.235,.275,.144);
const handle = new THREE.TorusGeometry(.065,.009,4,10,Math.PI);
const packBody=new THREE.CapsuleGeometry(.144,.135,4,12);
const packPocket=new THREE.BoxGeometry(.205,.14,.075);
const packTrim=new THREE.BoxGeometry(.175,.018,.012);
const yarn=[0xbc4133,0xe3ae40,0x157578,0xe9dfcf,0x384879];
const pupil=kind=>kind==='schoolboy'||kind==='schoolgirl';
const schoolBase=kind=>kind==='schoolboy'?'youth':kind==='schoolgirl'?'woman':kind;
const uniform=role=>roleMat('uniform',role);
function schoolKit(spine,kind){
  const kit=new THREE.Group();
  const white=uniform(0xfff9ea),navy=uniform(0x182b50);
  const color=uniform(pick([0x008eaa,0xed6133,0x8745ae,0x2173c8]));
  const bag=new THREE.Mesh(packBody,color);
  bag.scale.set(1.06,1,.7);bag.position.set(0,-.088,-.174);
  kit.add(bag);
  const pocket=new THREE.Mesh(packPocket,navy);
  pocket.position.set(0,-.145,-.26);kit.add(pocket);
  const reflector=new THREE.Mesh(packTrim,uniform(0xffec78));
  reflector.position.set(0,-.132,-.302);kit.add(reflector);
  const loop=new THREE.Mesh(handle,navy);
  loop.position.set(0,.102,-.177);kit.add(loop);
  for(const side of [-1,1]){
    const strap=new THREE.Mesh(new THREE.TorusGeometry(.148,.017,5,16,Math.PI),color);
    strap.rotation.y=Math.PI/2;strap.scale.y=1.14;
    strap.position.set(side*.111,-.089,-.018);kit.add(strap);
    const collar=new THREE.Mesh(new THREE.BoxGeometry(.088,.08,.027),white);
    collar.position.set(side*.045,.006,.113);collar.rotation.z=side*.47;kit.add(collar);
  }
  const tie=new THREE.Mesh(new THREE.BoxGeometry(.04,kind==='schoolboy'?.147:.075,.024),uniform(0x9b233d));
  tie.position.set(0,-.076,.135);kit.add(tie);
  spine.add(bake(kit,{collapse:true}));
}
// Зимняя куртка для реалистичных жителей: берём их же туловище и рукава, чуть раздуваем и красим.
// Скелет общий, поэтому куртка гнётся вместе с человеком. Форма одна на модель, видна только зимой.
const JACKET=[0x7a2630,0x24405f,0x2f5a4c,0x3a3d44,0x8a6a45,0x5a3b66,0xb8923e,0x1f6f78,0x6d7680,0xc9bfae];
const jackets=new WeakMap();
let quilt=null;
function quiltMap(){
  if(quilt)return quilt;
  const c=document.createElement('canvas');c.width=16;c.height=128;const x=c.getContext('2d');
  for(let i=0;i<2;i++){const q=x.createLinearGradient(0,i*64,0,i*64+64);q.addColorStop(0,'#a2a2a2');q.addColorStop(.1,'#d6d6d6');q.addColorStop(.42,'#ffffff');q.addColorStop(.88,'#d8d8d8');q.addColorStop(1,'#9c9c9c');x.fillStyle=q;x.fillRect(0,i*64,16,64);}
  quilt=new THREE.CanvasTexture(c);quilt.colorSpace=THREE.SRGBColorSpace;quilt.wrapS=quilt.wrapT=THREE.RepeatWrapping;return quilt;
}
function jacketGeometry(mesh){
  const src=mesh.geometry;if(jackets.has(src))return jackets.get(src);
  const P=src.attributes.position,N=src.attributes.normal,I=src.attributes.skinIndex,W=src.attributes.skinWeight,n=P.count;
  const bones=mesh.skeleton.bones.map(b=>b.name),v=new THREE.Vector3();
  let lo=1e9,hi=-1e9;for(let i=0;i<n;i++){const y=P.getY(i);lo=Math.min(lo,y);hi=Math.max(hi,y);}
  const H=hi-lo,m=H/1.75,hem=lo+H*.455;                    // m — метр в единицах модели
  const pos=new Float32Array(n*3),uv=new Float32Array(n*2),keep=new Uint8Array(n);
  for(let i=0;i<n;i++){
    let body=0,arm=0,hand=0,head=0;
    for(let k=0;k<4;k++){const w=W.getComponent(i,k),b=bones[I.getComponent(i,k)]||'';if(/Hips|Spine|UpLeg/.test(b))body+=w;else if(/Shoulder|Arm|ForeArm/.test(b))arm+=w;else if(/Hand/.test(b))hand+=w;else if(/Neck|Head/.test(b))head+=w;}
    const y=P.getY(i),x=P.getX(i);
    keep[i]=body+arm>.5&&hand<.4&&head<.45&&y>hem?1:0;
    const low=Math.max(0,1-(y-hem)/(H*.16)),fat=(arm>body?.026:.03+.02*low)*m;
    v.set(N.getX(i),N.getY(i),N.getZ(i)).normalize();
    pos[i*3]=x+v.x*fat;pos[i*3+1]=y+v.y*fat*.6;pos[i*3+2]=P.getZ(i)+v.z*fat;
    uv[i*2]=.5;uv[i*2+1]=(arm>.6?Math.abs(x):y)/m/.17;
  }
  const idx=[],S=src.index;for(let i=0;i<S.count;i+=3){const a=S.getX(i),b=S.getX(i+1),c=S.getX(i+2);if(keep[a]&&keep[b]&&keep[c])idx.push(a,b,c);}
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('normal',N);geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  geo.setAttribute('skinIndex',I);geo.setAttribute('skinWeight',W);geo.setIndex(idx);geo.userData.shared=true;
  jackets.set(src,geo);return geo;
}
const jacketMat=(color)=>{const k='jacket'+color;if(!matCache.has(k))matCache.set(k,new THREE.MeshStandardMaterial({color,map:quiltMap(),roughness:.72,envMapIntensity:.5}));return matCache.get(k);};
function putJacket(root,kind){
  let body=null;root.traverse(o=>{if(o.isSkinnedMesh&&!o.userData.cold&&(!body||o.geometry.attributes.position.count>body.geometry.attributes.position.count))body=o;});
  if(!body||!body.geometry.index)return null;
  const o=new THREE.SkinnedMesh(jacketGeometry(body),jacketMat(kind==='seller'?0xf0efe9:pick(JACKET)));
  o.position.copy(body.position);o.quaternion.copy(body.quaternion);o.scale.copy(body.scale);
  o.bind(body.skeleton,body.bindMatrix);o.name='Jacket';o.userData.cold=true;o.castShadow=true;o.frustumCulled=false;o.visible=winter;
  body.parent.add(o);return o;
}
function dress(g,root,kind,anim,real) {
  const jacket=real?putJacket(root,kind):null;
  const neck=root.getObjectByName('mixamorigNeck');
  const wrist=root.getObjectByName('mixamorigLeftHand');
  let scarf, bag;
  const student=pupil(kind)||kind==='girl'||kind==='youth';
  const spine=root.getObjectByName('mixamorigSpine2');
  if(pupil(kind) && spine)schoolKit(spine,kind);
  else if(student && spine && anim!=='offer' && !real){
    const pack=new THREE.Group();
    const body=new THREE.Mesh(packBody,roleMat('schoolBag',pick([0x264678,0x3d315e,0x187365,0xb53c40])));
    body.scale.z=.62;
    const pocket=new THREE.Mesh(packPocket,roleMat('pocket',0x182943));
    pocket.position.set(0,-.055,-.073);
    const strip=new THREE.Mesh(packTrim,roleMat('reflector',0xffd365));
    strip.position.set(0,-.025,-.113);
    pack.add(body,pocket,strip);
    pack.position.set(0,-.074,-.178);
    spine.add(pack);
  }
  if(neck && kind!=='seller'){
    scarf=new THREE.Mesh(knit,roleMat('knit',pick(yarn)));
    scarf.rotation.x=Math.PI/2;
    scarf.scale.set(1,.91,1.26);
    scarf.position.set(0,.012,.015);
    scarf.visible=winter;scarf.userData.cold=true;
    if(real)scarf.scale.multiplyScalar(.78);
    neck.add(scarf);
  }
  // Зимой горожане в вязаной шапке (әже — в платке) (в цвет шарфа, иногда тёмной). Видна только зимой.
  let hat;
  const head=root.getObjectByName('mixamorigHead');
  if(head && kind!=='elder' && scarf){
    const wool=Math.random()<.45 ? roleMat('knit',pick([0x2b2f36,0x3a3f48,0x1f2a3a])) : scarf.material;
    hat=new THREE.Mesh(beanie,wool);
    hat.position.z=hatZ; hat.rotation.x=-.12;   // чуть на затылок: лоб открыт
    // у подростков объёмная причёска — шапка крупнее, чтобы волосы не торчали сквозь неё
    if(schoolBase(kind)==='youth'){ hat.scale.set(1.16,1.12,1.2); hat.position.y=-.012; hat.position.z=hatZ+.012; }
    if(real){hat.scale.set(.74,.7,.74);hat.position.y=.012;hat.position.z=.012;}
    hat.visible=winter;hat.userData.cold=true;
    head.add(hat);
  }
  if(wrist && anim!=='offer' && !student && Math.random()<.48){
    bag=new THREE.Group();
    const paper=new THREE.Mesh(parcel,roleMat('paper',pick([0xd8a861,0x227b76,0x924559])));
    paper.position.y=-.207;
    const loop=new THREE.Mesh(handle,roleMat('cord',0x603f29));
    loop.position.y=-.07;
    bag.add(paper,loop);
    g.add(bag);
  }
  return (phase)=>{
    if(jacket) jacket.visible=winter;
    if(scarf) scarf.visible=winter;
    if(hat) hat.visible=winter;
    if(bag){
      wrist.getWorldPosition(bag.position);
      g.worldToLocal(bag.position);
      bag.position.x+=.065;
      bag.position.y-=.048;
      bag.rotation.x=.13*Math.sin(phase*5);
    }
  };
}

// Переключаем позы уже созданных людей, даже если герой загрузился после остановок.
function animateCitizen(g,root,q,kind,anim,t,mixer,initial) {
  const dressPose=dress(g,root,kind,anim,q.real);
  const head=root.getObjectByName('mixamorigHead');
  const hand=root.getObjectByName('mixamorigRightHand');
  const stepLength=pupil(kind)?1.4*g.userData.ped.heightFactor:1.4;
  const idlePhase=t+Math.random()*5;
  const lookSide=Math.random()<.5 ? -1 : 1;
  const baseHead=new THREE.Quaternion();
  let current=initial, secondary, adjusted=false;
  function pose(primary,seconds,extra,extraTime=0,weight=0,look=0,nod=0){
    if(adjusted) head.quaternion.copy(baseHead);
    if(primary!==current){
      mixer.stopAllAction();
      current=primary;
      secondary=null;
      mixer.clipAction(current).play();
    }
    const a=mixer.clipAction(current);
    a.time=seconds%(current.duration||1);
    if(!extra || extra===current) weight=0;
    if(secondary && secondary.getClip()!==extra){ secondary.stop(); secondary=null; }
    if(weight>0){
      secondary ||= mixer.clipAction(extra).play();
      secondary.time=extraTime;
    }
    a.setEffectiveWeight(1-weight);
    if(secondary) secondary.setEffectiveWeight(weight);
    mixer.update(0);
    if(head){
      baseHead.copy(head.quaternion);
      head.rotateY(look);
      head.rotateX(nod);
      adjusted=true;
    }
    dressPose(seconds);
  }
  const smooth=THREE.MathUtils.smoothstep;
  function street(time,velocity,side,ahead){
    const walking=velocity>0;
    const clip=walking ? q.clips.Walk : q.clips.Idle;
    const seconds=walking ? t+time*velocity/stepLength : idlePhase+time*.87;
    const near=smooth(ahead,-2,2)*(1-smooth(ahead,3,13));
    const glance=side*near*.58+Math.sin(time*1.4+idlePhase)*.12;
    pose(clip,clip===q.clips.Walk && !walking ? t : seconds,null,0,0,glance);
  }
  // Диалог и приветствие используют существующий скелет и клипы.
  function greet(time,look,weight,reply){
    const idle=q.clips.Idle, wave=q.clips.Wave;
    const phase=time+idlePhase;
    const nod=.11*Math.sin(phase*5.4+reply)*(1-weight)+.06*weight;
    pose(idle,idle===q.clips.Walk?t:phase,wave,
      wave ? (phase*1.2)%Math.max(.01,wave.duration) : 0,weight,look,nod);
  }
  function wait(time,side){
    const idle=q.clips.Idle;
    const phase=time+idlePhase;
    pose(idle,idle===q.clips.Walk ? t : phase,null,0,0,
      side*.45*Math.sin(phase*.94)+lookSide*.16,.08*Math.sin(phase*1.52));
  }
  function receive(time,ahead,side,progress,missed,anchor){
    const idle=q.clips.Idle, wave=q.clips.Wave, give=q.clips.Walk_Carry || q.clips.Idle;
    const reach=progress>=0 || missed ? 0 : 1-smooth(ahead,2,9);
    const turn=side*.68*smooth(ahead,1,10);
    const seconds=idle===q.clips.Walk ? .22 : time+idlePhase;
    if(progress>=0 || reach>0){
      // Рука остаётся вытянутой до касания, затем слегка сгибается.
      const p=Math.max(0,progress);
      pose(idle,seconds,give,give.duration*(.24+.41*p),progress>=0?1:reach,turn,
        .15*Math.sin(Math.PI*smooth(p,.7,1)));
    } else {
      const weight=missed?0:smooth(ahead,9,16)*(1-smooth(ahead,30,40));
      pose(idle,seconds,wave,.85+1.5*smooth(35-ahead,0,26),weight,turn*.5);
    }
    if(hand && give!==q.clips.Walk){
      hand.getWorldPosition(anchor.position);
      g.worldToLocal(anchor.position);
      anchor.position.x-=.075;
      // Покупатель берёт короб за ручку. У продавца короб опирается на прилавок.
      if(kind==='seller'){
        anchor.position.y=1.36;
        anchor.position.x-=.105;
      } else anchor.position.y-=.28;
    }
  }
  dressPose(t);
  function treat(time,reach,plate){
    const idle=q.clips.Idle,give=q.clips.Walk_Carry;
    pose(idle,idle===q.clips.Walk ? t : time+idlePhase,give,
      (give?.duration||1)*(.29+.25*reach),.58+.42*reach,.18*(1-reach),.07*reach);
    if(hand && give!==q.clips.Walk){
      hand.getWorldPosition(plate.position);
      g.worldToLocal(plate.position);
      plate.position.y+=.045;
      plate.position.z+=.08;
    }else plate.position.set(-.25,.95+.17*reach,.32+.25*reach);
  }
  // Замах, бросок и возврат в стойку на существующих клипах.
  function snowThrow(time,progress) {
    const idle=q.clips.Idle, wave=q.clips.Wave || q.clips.Walk_Carry;
    const give=q.clips.Walk_Carry || wave;
    const t=THREE.MathUtils.clamp(progress,0,1);
    const wind=t<.52;
    const extra=wind?wave:give;
    const k=wind?smooth(t,0,.52):smooth(t,.52,1);
    const weight=wind ? smooth(t,0,.22) : 1-smooth(t,.76,1);
    pose(idle,idle===q.clips.Walk?.22:time+idlePhase,extra,
      (extra?.duration||1)*(wind?.2+.42*k:.36+.22*k),weight,0,-.08*Math.sin(Math.PI*t));
  }
  function snowHand(out) {
    if(hand) hand.getWorldPosition(out);
    else {out.set(-.21,.96,.22);g.localToWorld(out);}
    return out;
  }
  return {street,wait,greet,receive,treat,snowThrow,snowHand};
}

function makeQ(kind, anim, t) {
  const base=kind==='girl'?'woman':schoolBase(kind);
  const meshy = (M_KIND[base] || []).filter((n) => Q[n]);
  const other = (Q_KIND[base] || Q_KIND.man).filter((n) => Q[n]);
  const names = R_KIND[kind] || (meshy.length ? meshy : other);
  if (!names.length) return null;
  const q = Q[names[(Math.random() * names.length) | 0]];
  if (!q.clips.Walk || !q.clips.Idle) return null;
  const root = skClone(q.scene);
  const recol = {};
  const VARIANTS = { man:[0,1,2,3,4,5], woman:[0,1,2,3,4,6], youth:[0,1,2,4,5], elder:[0,1,2,3,4] };
  const variant = q.real ? 0 : pupil(kind) ? SCHOOL[base]+1 : q.meshy && dyes[base] ? (kind==='girl' ? 3+Math.floor(Math.random()*2) : pick(VARIANTS[base]||[0])) : 0;
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.frustumCulled = false;
    if (q.meshy) { o.material=coat(q,o.material,base,variant); return; }
    const nm = o.material.name;
    let c = Q_FIX[nm];
    if (kind === 'seller' && SELLER_KEEP[nm]) c = SELLER_KEEP[nm];
    if (c === undefined && Q_COL[nm]) c = recol[nm] ??= (kind === 'elder' && nm === 'Hair' ? pick([0x9a9a9a, 0xbdbdbd]) : pick(Q_COL[nm]));
    if(pupil(kind) && ['Shirt','Pants','Main'].includes(nm))c=0x20345d;
    if (c !== undefined) o.material = roleMat('q' + nm, c);
  });
  const sizes={schoolboy:.754,schoolgirl:.735,elder:.9,girl:.86,youth:.89,woman:.94,man:.99};
  const kk=q.real ? .96+Math.random()*.07 : q.k*(kind==='seller'?1.22:(sizes[kind]||.96)+Math.random()*.055);
  root.scale.setScalar(kk);
  if(pupil(kind) && !q.real){
    const head=root.getObjectByName('mixamorigHead');
    if(head)head.scale.multiplyScalar(1.12);
  }
  root.position.y = q.y0 * kk;
  const mixer = new THREE.AnimationMixer(root);
  const clip = q.clips[Q_ANIM[anim] || 'Walk'] || q.clips.Walk || Object.values(q.clips)[0];
  mixer.clipAction(clip).play();
  const dur = clip.duration || 1;
  mixer.setTime(anim === 'offer' ? dur * 0.25 : anim === 'sit' ? dur * 0.99 : t % dur);
  const g = new THREE.Group();
  g.add(root);
  g.userData.ped = { kind, mixer, dur, setTime: (tt) => mixer.setTime(((tt % dur) + dur) % dur) };
  g.userData.keep=true;
  g.userData.ped.heightFactor=kk/q.k;
  Object.assign(g.userData.ped,animateCitizen(g,root,q,kind,anim,t,mixer,clip));
  trackActor(root);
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
  kind ||= pick(['man','woman','girl','youth','woman','man','elder']);
  const q = makeQ(kind,anim,t);
  if (q) return q;
  if (!src) return null;
  const school=pupil(kind);
  kind=schoolBase(kind);
  if (kind === 'seller') kind = 'man'; // общий people.glb без костюма повара
  if(kind==='girl')kind='woman';
  const root = skClone(src);
  if(school)root.scale.multiplyScalar(.78);
  // оставляем только нужный вариант одежды
  const drop = [];
  root.traverse((o) => { if (o.isSkinnedMesh || (o.isGroup && ['man', 'woman', 'youth', 'elder'].includes(o.name))) {
    let p = o; while (p && !['man', 'woman', 'youth', 'elder'].includes(p.name)) p = p.parent;
    if (p && p.name !== kind) drop.push(p);
  } });
  for (const o of new Set(drop)) o.removeFromParent();
  const col = {
    skin: pick(PAL.skin), hair: kind === 'elder' ? pick([0x7a7d82, 0xa9acb0]) : pick(PAL.hair), shoes: pick(PAL.shoes),
    bottom: school?0x192844:pick(PAL.bottom), top: school?0x243966:pick(PAL.top[kind]), acc: pick(PAL.acc[kind]),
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
  g.userData.keep=true;
  g.userData.ped.wait = time => g.userData.ped.setTime(time+t);
  g.userData.ped.street = (time,v) => g.userData.ped.setTime(v ? time*v/1.4+t : t);
  trackActor(root);
  return g;
}
