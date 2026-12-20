// Вывески и наружная реклама вымышленных заведений Астаны.
// Рисуются локально, один раз на заведение. Без сетевых запросов и переходов.
import * as THREE from 'three';
import { bake } from './bake.js';

const shops=[
  ['SÄLEM','КОФЕХАНА','Жаңа күн. Жаңа дәм.','#103e41','#f6bc77'],
  ['DALA','БАУЫРСАҚ','Үйдің дәмі','#133a77','#ffcc5b'],
  ['ESIL','PIZZA','Пештен жаңа шықты','#a12529','#ffd572'],
  ['QALA','DÖNER','Ыстық әрі тойымды','#6b1e13','#ffd267'],
  ['ТАНДЫР','САМСА','Ыстық әрі дәмді','#502b49','#ff9859'],
];
const cream='#fff4d9';
const cache=new Map();
function artwork(id,wide){
  const key=id+(wide?'-sign':'-poster');
  if(cache.has(key))return cache.get(key);
  const [brand,food,line,bg,accent]=shops[id];
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=wide?112:256;
  const c=canvas.getContext('2d');
  function oval(x,y,w,h,color,a=0){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,a,0,Math.PI*2);c.fill();
  }
  function poly(color,...points){
    c.beginPath();
    for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    c.closePath();c.fillStyle=color;c.fill();
  }
  function text(label,x,y,size,color,max){
    c.fillStyle=color;c.font='900 '+size+'px system-ui, sans-serif';
    c.textBaseline='middle';c.fillText(label,x,y,max);
  }
  c.fillStyle=bg;c.fillRect(0,0,512,canvas.height);
  if(wide){
    c.textAlign='center';
    for(const x of [29,483])poly(accent,x,33,x+12,56,x,79,x-12,56);
    text(brand,256,41,61,cream,396);
    text(food,256,89,26,accent,396);
  }else{
    // Вдали остаются крупный логотип и силуэт блюда.
    oval(428,120,155,155,accent);
    for(let j=0;j<5;j++){
      const x=29+j*24;
      poly(accent,x,12,x+10,23,x,34,x-10,23);
      oval(x,23,4,4,bg);
    }
    text(brand,17,87,72,cream,245);
    text(food,21,151,39,accent,229);
    text(line,21,221,23,cream,240);
    c.save();c.translate(397,129);c.rotate(-.13);
    oval(0,83,96,16,'#47211644');
    if(id===0){
      poly(cream,-78,-65,78,-65,56,83,-56,83);
      poly(bg,-72,-27,72,-27,61,45,-61,45);
      oval(0,10,29,29,accent);oval(0,10,13,24,bg,.61);
      oval(1,10,2,21,accent,.61);
      c.fillStyle='#242632';c.fillRect(-86,-72,172,19);c.fillRect(-77,-83,154,13);
      c.fillStyle=cream;c.fillRect(-62,-78,62,3);
    }else if(id===1){
      oval(0,9,97,33,'#703b24');
      for(let i=0;i<15;i++){
        const x=(i%5-2)*34,y=-52+Math.floor(i/5)*31+Math.abs(i%5-2)*11;
        oval(x,y,24,21,'#9e4821',i);
        oval(x,y-5,22,19,'#ed902a',i);
        oval(x-5,y-12,12,6,'#ffe097',-.4);
      }
      poly(bg,-99,13,99,13,62,78,-62,78);
      oval(0,18,98,11,cream);
      for(let i=-2;i<=2;i++)poly(accent,i*27,34,i*27+13,49,i*27,64,i*27-13,49);
    }else if(id===2){
      oval(0,0,101,101,'#aa5426');oval(0,-5,99,99,'#eb8a34');oval(0,-5,86,86,'#ffe6a1');
      for(let i=0;i<8;i++){
        c.rotate(Math.PI/4);oval(0,58,16,16,'#c53322');
        oval(17,32,7,13,'#398048',.63);oval(-17,38,6,6,'#583222');
      }
      oval(0,-4,19,19,'#b93326');
    }else if(food==='DÖNER'){
      c.rotate(.46);
      poly('#bc5823',-68,-57,68,-57,48,86,-42,92);
      poly('#ffdb97',-69,-60,63,-60,38,83,-43,84);
      oval(-3,-59,66,32,'#934221');
      for(let i=-2;i<=2;i++){
        oval(i*22,-67+6*(i%2),16,17,'#63963a',i);
        oval(i*21+3,-60,12,9,i%2?'#ff4827':'#e89950',i);
      }
      poly(cream,-59,-9,57,-28,43,85,-46,86);
      poly(bg,-55,12,54,-4,49,50,-51,64);
      oval(0,29,17,17,accent);oval(0,29,9,9,bg);
    }else{
      for(let i=0;i<2;i++){
        c.save();c.translate(i?30:-28,i?25:-28);c.rotate(i ? .25 : -.22);
        poly('#9c4220',0,-75,80,57,-80,57);
        poly('#df7325',0,-76,76,46,-76,46);
        poly('#ffc14e',0,-56,59,37,-59,37);
        for(let j=0;j<12;j++)oval(Math.sin(j*4)*21,j*3-13,2.5,5,j%2?cream:bg,j);
        c.restore();
      }
    }
    c.restore();
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  const material=new THREE.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.57,roughness:.76});
  cache.set(key,material);
  return material;
}

const metal=0x233340,wood=0xa96336,light=0xffedc7;
function block(g,x,y,z,w,h,d,color){
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color}));
  m.position.set(x,y,z);g.add(m);return m;
}
function panel(g,x,y,z,w,h,yaw,material){
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),material);
  mesh.position.set(x,y,z);mesh.rotation.y=yaw;g.add(mesh);
}
const half=Math.PI/2;

// Панели обращены к приближающемуся игроку с обеих сторон улицы.
export function makeBanner(index){
  const g=new THREE.Group();
  g.name='Street banner';
  block(g,0,.26,0,.86,.49,.66,metal);
  block(g,0,1.76,0,.24,3.15,.24,metal);
  block(g,0,3.63,0,4.32,2.23,.18,metal);
  block(g,0,4.8,0,4.42,.105,.38,0x536472);
  block(g,0,2.46,0,3.17,.11,.28,0xd9a854);
  bake(g,{collapse:true});
  g.userData.noBake=true;
  let id=index;
  const face=new THREE.Mesh(new THREE.PlaneGeometry(4.16,2.08),artwork(id,false));
  face.position.set(0,3.63,.10);g.add(face);
  g.userData.rotateAd=()=>{
    id=(id+2)%shops.length;
    face.material=artwork(id,false);
  };
  return g;
}

let bakery=null;
export function setKioskModel(scene){
  const bounds=new THREE.Box3().setFromObject(scene);
  const size=bounds.getSize(new THREE.Vector3());
  if(!size.x)return;
  const scale=5/size.x;
  const pivot=new THREE.Group();
  const obj=scene.clone(true);
  obj.scale.setScalar(scale);
  obj.position.copy(bounds.getCenter(new THREE.Vector3())).multiplyScalar(-scale);
  obj.position.y=-bounds.min.y*scale;
  obj.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;o.material.roughness=.7;o.material.metalness=0;}});
  pivot.add(obj);pivot.rotation.y=-half;
  pivot.position.set(-.2+size.z*scale/2,.15,0);
  bakery=pivot;
}

function pavilion(id){
  const g=new THREE.Group();
  const [name,,,bg,accent]=shops[id];
  g.name='Venue '+name;
  const sign=artwork(id,true),ad=artwork(id,false);
  const color=new THREE.Color(bg),trim=new THREE.Color(accent);
  const original=id===1 && bakery;
  if(!original){
    const wall=id===0?metal:id===2?0xf6dfb7:0xcb884d;
    block(g,2.56,1.83,0,1.28,3.36,5,wall);
    block(g,1.92,1.88,0,.08,1.82,4.55,0x392d2c);
    for(const s of [-1,1]){
      block(g,1.04,1.83,s*2.35,1.97,3.36,.30,wall);
      block(g,.06,1.89,s*2.31,.18,3.46,.37,color);
      for(let i=0;i<6;i++)block(g,.26+i*.54,1.81,s*2.523,.064,3.27,.053,id===2?color:wood);
      for(let i=0;i<3;i++){
        const y=1.36+.33*i;
        block(g,1.64,y,s*1.54,.52,.057,1.12,wood);
        for(let j=0;j<4;j++)block(g,1.58,y+.146,s*(1.17+.245*j),.155,.231,.152,[cream,accent,bg][(i+j)%3]);
      }
    }
    block(g,.18,.696,0,.69,1.09,4.48,color);
    for(let j=-11;j<=11;j++)block(g,-.178,.676,j*.19,.045,.916,.137,id===0?wood:wall);
    block(g,.12,1.24,0,.85,.08,4.58,light);
    block(g,.46,2.99,0,.88,.71,4.91,color);
    block(g,1.52,3.81,0,3.63,.24,5.29,metal);
    block(g,1.52,3.95,0,3.69,.068,5.35,trim);
    block(g,.15,3.47,0,.29,.76,5.1,color);
    // Полосатая маркиза пиццерии, деревянный козырёк кофейни, латунный карниз.
    if(id===2){
      for(let i=-7;i<=7;i++){
        const stripe=i%2?cream:bg;
        block(g,-.34,2.95,i*.34,.99,.1,.34,stripe).rotation.z=.29;
        block(g,-.81,2.76,i*.34,.07,.18,.34,stripe);
      }
    }else{
      block(g,-.29,2.92,0,.92,.135,5.12,id===0?wood:color);
      block(g,-.76,2.92,0,.045,.075,5.15,trim);
    }
    for(const z of [-1.72,0,1.72]){
      block(g,.32,2.57,z,.028,.24,.028,metal);
      block(g,.32,2.453,z,.255,.094,.28,light);
    }
    if(id===0){
      block(g,.2,1.52,1.55,.45,.47,.75,metal);
      for(const z of [1.38,1.69])block(g,.17,1.85,z,.14,.18,.14,cream);
    }else if(id===4){
      for(let i=-2;i<=2;i++){
        const tile=block(g,-.22,.68,i*.76,.06,.326,.326,trim);
        tile.rotation.x=Math.PI/4;
      }
    }
    panel(g,-.036,3.394,0,4.69,.68,-half,sign);
  }else{
    panel(g,-.32,3.45,0,4.46,1.17,-half,sign);
  }
  for(const s of [-1,1]){
    const x=original?1.30:1.6;
    block(g,x,1.89,s*2.57,2.78,1.46,.106,metal);
    panel(g,x,1.89,s*2.635,2.66,1.33,s<0?Math.PI:0,ad);
    block(g,x,2.64,s*2.64,2.83,.06,.21,trim);
  }
  bake(g,{collapse:true});
  if(original)g.add(bakery);
  return g;
}

export function createVenues(){
  const root=new THREE.Group();
  root.name='Delivery pavilion';
  // Сначала показываем новую точку. Выдачи людям не расходуют очередь заведений.
  const models=shops.map((_,id)=>pavilion(id));
  let last=-1;
  const remaining=new Set();
  function next(district,preferred){
    if(!remaining.size) for(let i=0;i<shops.length;i++) remaining.add(i);
    const choices=[...remaining].filter(n=>n!==last);
    const forced=shops.findIndex(shop=>shop[1]===preferred);
    const id=forced>=0?forced:choices[Math.floor(Math.random()*choices.length)];
    remaining.delete(id);
    if(last>=0)root.remove(models[last]);
    root.add(models[id]);last=id;
  }
  return {root,next,get food(){return shops[last]?.[1];}};
}

// Для просмотра тех же фасадов и баннеров без забега.
export function venueGallery(){
  return shops.map(([brand,food],id)=>({
    label:brand+' · '+food, model:pavilion(id), poster:artwork(id,false).map.image
  }));
}

