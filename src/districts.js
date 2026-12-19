// Уличные ориентиры по берегам Есиля. Модели общие для всех повторов.
import * as THREE from 'three';
import { bake } from './bake.js';

const steel=0x263c50, gold=0xe6ad41, ivory=0xfff2ce;
const materials=new Map();
function box(group,color,w,h,d,x,y,z){
  if(!materials.has(color))materials.set(color,new THREE.MeshStandardMaterial({color,roughness:.73}));
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),materials.get(color));
  m.position.set(x,y,z);
  m.castShadow=true;
  group.add(m);
  return m;
}
function texture(w,h,paint){
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  paint(c.getContext('2d'),w,h);
  const map=new THREE.CanvasTexture(c);
  map.colorSpace=THREE.SRGBColorSpace;
  return map;
}
function panel(group,map,w,h,x,y,z){
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({
    map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.38,roughness:.8
  }));
  mesh.position.set(x,y,z); group.add(mesh);
  return mesh;
}
const labels={
  left:['МӘҢГІЛІК ЕЛ','ҚАБАНБАЙ БАТЫР','ТҰРАН','ҰЛЫ ДАЛА'],
  right:['РЕСПУБЛИКА','САРЫАРҚА','АБАЙ','КЕНЕСАРЫ']
};
function street(bank,index){
  const g=new THREE.Group(), modern=bank==='left';
  const sign=texture(512,160,(c,w,h)=>{
    c.fillStyle=modern?'#07537d':'#125651';c.fillRect(0,0,w,h);
    c.strokeStyle='#f7e6bc';c.lineWidth=4;c.strokeRect(7,7,w-14,h-14);
    // Силуэт Байтерека или арки моста на указателе своего берега.
    c.strokeStyle='#ffe096';c.lineWidth=6;
    c.beginPath();
    if(modern){
      c.moveTo(36,116);c.lineTo(72,116);c.moveTo(54,115);c.lineTo(54,78);
      c.moveTo(33,62);c.lineTo(54,98);c.lineTo(75,62);
      c.moveTo(71,50);c.arc(54,50,17,0,Math.PI*2);
    }else{
      c.moveTo(20,96);c.lineTo(88,96);c.moveTo(24,94);c.quadraticCurveTo(54,0,84,94);
      for(const x of [41,54,67]){c.moveTo(x,59);c.lineTo(x,95);}
    }
    c.stroke();
    c.textAlign='center';c.fillStyle='#fff';c.font='900 51px sans-serif';
    c.fillText(labels[bank][index],296,79,391);
    c.fillStyle='#ffe096';c.font='bold 26px sans-serif';
    c.fillText((modern?'СОЛ':'ОҢ')+' ЖАҒАЛАУ   •   АСТАНА',296,126,390);
  });
  box(g,steel,.105,3.32,.105,0,1.66,0);
  box(g,steel,.29,.43,.29,0,.215,0);
  for(const y of [.44,2.33,3.33])box(g,gold,.17,.06,.17,0,y,0);
  box(g,steel,2.5,.81,.105,0,2.86,0);
  panel(g,sign,2.46,.77,0,2.86,.056);
  return bake(g,{collapse:true});
}

function play(bank,kind){
  const g=new THREE.Group(), modern=bank==='left';
  const paint=modern?0x128c99:0x3863af, accent=modern?gold:0xe45739;
  box(g,modern?0x508681:0xab674f,2.16,.05,6.5,0,.026,0);
  for(const x of [-1.02,1.02])box(g,ivory,.052,.01,6.3,x,.056,0);
  if(kind===0){
    // Горка с башней, лесенкой, скатом и бортиками.
    for(const x of [-.54,.54])for(const z of [-1.54,-.46])
      box(g,paint,.1,2.56,.1,x,1.3,z);
    box(g,accent,1.22,.14,1.26,0,1.2,-1);
    const roof=new THREE.Mesh(new THREE.ConeGeometry(1.1,.77,4),
      new THREE.MeshStandardMaterial({color:accent,flatShading:true}));
    roof.rotation.y=Math.PI/4;roof.position.set(0,2.91,-1);roof.castShadow=true;g.add(roof);
    for(let i=1;i<=5;i++)box(g,gold,.95,.08,.18,0,i*.2,-1.63);
    for(const x of [-.54,.54]){
      for(let j=0;j<5;j++)box(g,ivory,.045,.68,.045,x,1.6,-1.4+j*.2);
      box(g,paint,.09,.1,1.19,x,1.96,-1);
    }
    for(const x of [-.49,0,.49]){
      box(g,x?accent:ivory,x ? .085:.93,x ? .22:.075,2.62,x,x ? .79:.7,.74).rotation.x=.44;
      box(g,x?accent:ivory,x ? .085:.93,x ? .21:.07,.58,x,x ? .24:.15,2.18);
    }
  }else if(kind===1){
    // Две качели на общей балке.
    for(const z of [-2,2])for(const side of [-1,1])
      box(g,paint,.105,2.65,.105,side*.43,1.27,z).rotation.z=side*.34;
    box(g,accent,.16,.16,4.45,0,2.55,0);
    for(const z of [-.92,.92]){
      for(const dz of [-.34,.34])box(g,steel,.03,1.92,.03,0,1.55,z+dz);
      box(g,accent,.47,.1,.85,0,.58,z);
      box(g,paint,.08,.4,.85,.2,.79,z);
    }
  }else{
    // Турники разной высоты и шведская стенка.
    for(let i=0;i<4;i++){
      const z=i*1.55-2.325,h=2.55-.31*Math.max(0,i-1);
      box(g,paint,.13,h,.13,0,h/2,z);
      box(g,accent,.16,.12,.16,0,h,z);
      if(i)box(g,ivory,.08,.08,1.55,0,h-.14,z-.775);
    }
    for(let j=1;j<9;j++)box(g,accent,.06,.06,1.55,0,.26*j,-1.55);
    for(const x of [-.54,.54]){
      for(const z of [1.1,2.6])box(g,steel,.06,1.1,.06,x,.55,z);
      box(g,accent,.09,.09,1.77,x,1.1,1.85);
    }
  }
  return bake(g,{collapse:true});
}

export function districtProps(){
  const models=new Map();
  return (bank,slot,sign)=>{
    const index=slot%(sign?labels[bank].length:3),key=bank+'-'+sign+'-'+index;
    if(!models.has(key))models.set(key,sign?street(bank,index):play(bank,index));
    return models.get(key).clone();
  };
}

// Боковой проход после точки доставки. Колонна за спиной курьера
// на короткое время закрывает объектив в момент смены системы координат.
export function createCorner(scene,camera){
  const opening=new THREE.Group();
  const tiles=texture(512,256,(c,w,h)=>{
    for(let y=0;y<h;y+=32)for(let x=-32;x<w;x+=64){
      c.fillStyle=['#aaa6a1','#b6b3ae','#c3bbb0','#a2a4a5'][Math.floor(Math.random()*4)];
      c.fillRect(x+(y%64?32:0),y,63,31);
    }
    c.fillStyle='#d7ae58';c.fillRect(0,191,w,9);
  });
  tiles.wrapS=THREE.RepeatWrapping;tiles.repeat.x=3;
  const paving=new THREE.Mesh(new THREE.PlaneGeometry(21,6),
    new THREE.MeshStandardMaterial({map:tiles,roughness:.94}));
  paving.rotation.x=-Math.PI/2;paving.position.set(10.5,.163,0);
  paving.receiveShadow=true; opening.add(paving);
  for(const z of [-3,3])for(let i=0;i<6;i++){
    const x=2.7+i*2.6;
    box(opening,steel,.16,.76,.16,x,.54,z);
    box(opening,gold,.17,.095,.17,x,.81,z);
  }
  for(const z of [-3.55,3.55]){
    box(opening,steel,.78,4.9,.92,5,2.6,z);
    for(const y of [.41,4.68])box(opening,gold,.86,.19,1,5,y,z);
    for(const off of [-.25,0,.25])box(opening,0x536778,.08,4,.05,5+off,2.55,z+.47);
  }
  box(opening,steel,.95,.49,8,5,5.02,0);
  box(opening,gold,.98,.06,8,5,4.85,0);
  bake(opening,{collapse:true});
  const arrow=texture(256,256,(c,w,h)=>{
    c.fillStyle='#075788';c.fillRect(0,0,w,h);
    c.strokeStyle='white';c.lineWidth=8;c.strokeRect(6,6,244,244);
    c.lineWidth=32;c.beginPath();c.moveTo(68,208);c.lineTo(68,105);
    c.lineTo(195,105);c.moveTo(135,45);c.lineTo(195,105);c.lineTo(135,165);c.stroke();
  });
  const plate=panel(opening,arrow,1.03,1.03,2.7,2.2,-2.94);
  plate.material.side=THREE.DoubleSide;
  box(opening,steel,.08,2,.08,2.7,1.15,-3);
  scene.add(opening);
  const facade=texture(512,512,(c,w,h)=>{
    const grad=c.createLinearGradient(0,0,w,0);
    for(const [p,col] of [[0,'#152431'],[.12,'#374c56'],[.72,'#203442'],[.74,'#152635'],[1,'#0d1924']])
      grad.addColorStop(p,col);
    c.fillStyle=grad;c.fillRect(0,0,w,h);
    for(let x=20;x<w;x+=42){
      c.fillStyle='#0003';c.fillRect(x,0,12,h);
      c.fillStyle='#fff1';c.fillRect(x+12,0,4,h);
    }
    for(const x of [6,370,496]){c.fillStyle='#ca9c56';c.fillRect(x,0,5,h);}
  });
  const pillar=new THREE.Mesh(new THREE.PlaneGeometry(1,1),
    new THREE.MeshBasicMaterial({map:facade,fog:false,side:THREE.DoubleSide}));
  pillar.frustumCulled=false;
  scene.add(pillar);
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  opening.visible=pillar.visible=false;
  function approach(active,side,x,ahead){
    opening.visible=active && ahead<95 && ahead> -14;
    if(!opening.visible)return;
    opening.position.set(x,0,-ahead-6);
    opening.scale.x=side;
  }
  function pass(u,side,night){
    const offset=(.5-u)*8.2;
    pillar.visible=Math.abs(offset)<2.5;
    if(!pillar.visible)return;
    const z=camera.near+.19, h=z*Math.tan(camera.fov*Math.PI/360)/camera.zoom;
    pillar.position.copy(camera.position);
    pillar.quaternion.copy(camera.quaternion);
    pillar.translateZ(-z);
    pillar.translateX(side*offset*h*camera.aspect);
    pillar.scale.set(2.82*h*camera.aspect,2.15*h,1);
    pillar.material.color.setScalar(night ? .38:1);
  }
  return {approach,pass,reduced};
}
