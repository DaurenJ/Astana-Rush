// Образ курьера: жёлтая термосумка-короб за спиной, голубая форма.
// Бренд «ЖЕТКІЗ» («Доставь») выдуманный.
import * as THREE from 'three';
import { bake } from './bake.js';

export const COURIER = {
  uniform: 0x1b9fd6,   // цвет свитера (форма)
  brand: 'ЖЕТКІЗ',
};

// Сумки заказов: после каждой доставки курьер получает следующую по списку.
// bag — цвет короба, gold — узор и солнце, text — надпись
export const BAGS = [
  { name: 'жёлтая', bag: '#f6c21c', gold: '#1593cf', text: '#0d3a63' },
  { name: 'красная', bag: '#e0453a', gold: '#ffd34d', text: '#ffffff' },
  { name: 'зелёная', bag: '#2fae68', gold: '#fff3b0', text: '#ffffff' },
  { name: 'фиолетовая', bag: '#8a5ad6', gold: '#ffd34d', text: '#ffffff' },
  { name: 'оранжевая', bag: '#ff8a1e', gold: '#ffffff', text: '#5a2a00' },
  { name: 'голубая', bag: '#19a6dc', gold: '#f2c230', text: '#ffffff' },
];

// Узор «қошқар мүйіз» (бараний рог) — упрощённый завиток, рисуем полосой
function ornamentBand(g, x, y, w, h, color) {
  g.save();
  g.strokeStyle = color;
  g.lineWidth = h * 0.13;
  g.lineCap = 'round';
  const n = Math.max(2, Math.round(w / (h * 1.6)));
  const step = w / n;
  for (let i = 0; i < n; i++) {
    const cx = x + step * (i + 0.5), cy = y + h / 2, r = h * 0.3;
    // два рога, закрученные наружу
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(cx, cy + r * 0.9);
      g.bezierCurveTo(cx, cy - r * 0.2, cx + s * r * 0.2, cy - r * 1.1, cx + s * r * 0.9, cy - r * 0.9);
      g.bezierCurveTo(cx + s * r * 1.6, cy - r * 0.6, cx + s * r * 1.3, cy + r * 0.4, cx + s * r * 0.75, cy + r * 0.15);
      g.stroke();
    }
  }
  g.restore();
}

const texCache = {};
function bagTexture(front, pal) {
  const key = pal.bag + front;
  if (texCache[key]) return texCache[key];
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  if(pal.arrow){arrows(g,front);const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;return texCache[key]=tex}
  if(pal.emblem){emblem(g,front,pal);const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;return texCache[key]=tex}
  if(pal.tower){symbol(g,front);const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;return texCache[key]=tex}
  g.fillStyle = pal.bag;
  g.fillRect(0, 0, 512, 512);
  // лёгкий объём: светлее сверху
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, 'rgba(255,255,255,0.18)');
  gr.addColorStop(1, 'rgba(0,0,0,0.18)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 512, 512);
  // окантовка
  g.strokeStyle = 'rgba(120,80,0,0.45)';
  g.lineWidth = 14;
  g.strokeRect(7, 7, 498, 498);
  if (front) {
    // золотые полосы орнамента сверху и снизу
    ornamentBand(g, 24, 30, 464, 70, pal.gold);
    ornamentBand(g, 24, 412, 464, 70, pal.gold);
    // солнце с лучами — как на флаге
    g.save();
    g.translate(256, 215);
    g.fillStyle = pal.gold;
    for (let i = 0; i < 24; i++) {
      g.rotate(Math.PI / 12);
      g.beginPath();
      g.moveTo(-7, 52); g.lineTo(0, 78); g.lineTo(7, 52);
      g.fill();
    }
    g.beginPath(); g.arc(0, 0, 44, 0, 7); g.fill();
    g.restore();
    // надпись
    g.fillStyle = pal.text;
    g.font = '900 76px system-ui, "Segoe UI", Roboto, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = pal.text === '#ffffff' ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.5)';
    g.shadowBlur = 4;
    g.fillText(COURIER.brand, 256, 345, 420);
  } else {
    ornamentBand(g, 24, 221, 464, 70, pal.gold);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return (texCache[key] = t);
}

// Мягкие углы: проекция крайних рядов вершин на скругление.
function padded(w,h,d,r){
  const geo=new THREE.BoxGeometry(w,h,d,4,4,4);
  const {position,normal}=geo.attributes;
  const point=new THREE.Vector3(), core=new THREE.Vector3();
  const limit=new THREE.Vector3(w/2-r,h/2-r,d/2-r);
  const min=limit.clone().negate();
  for(let i=0;i<position.count;i++){
    point.fromBufferAttribute(position,i);
    core.copy(point).clamp(min,limit);
    point.sub(core).normalize();
    normal.setXYZ(i,point.x,point.y,point.z);
    core.addScaledVector(point,r);
    position.setXYZ(i,core.x,core.y,core.z);
  }
  return geo;
}

// Все заказы одного цвета используют общие геометрию и материалы.
const packs=new Map();
export function makeBag(pal=BAGS[0]){
  if(packs.has(pal.bag)) return packs.get(pal.bag).clone();
  const g=new THREE.Group();
  g.userData.courierBag=true;
  const dark=new THREE.MeshStandardMaterial({color:0x192b40,roughness:.72});
  const cloth=new THREE.MeshStandardMaterial({color:pal.bag,roughness:.72});
  const silver=new THREE.MeshStandardMaterial({color:0xe1f3fa,roughness:.33,metalness:.22,emissive:0x364b58});
  function part(geo,mat,x,y,z){
    const mesh=new THREE.Mesh(geo,mat);
    mesh.position.set(x,y,z);
    g.add(mesh);
    return mesh;
  }
  part(padded(.42,.44,.30,.021),cloth,0,0,0).castShadow=true;
  part(padded(.436,.024,.316,.008),dark,0,.204,0);
  part(padded(.44,.043,.32,.014),cloth,0,.233,0);
  part(padded(.426,.03,.306,.009),dark,0,-.208,0);
  part(new THREE.TorusGeometry(.055,.011,6,16,Math.PI),dark,0,.252,0);
  const face=new THREE.MeshStandardMaterial({map:bagTexture(true,pal),roughness:.7});
  const side=new THREE.MeshStandardMaterial({map:bagTexture(false,pal),roughness:.73});
  part(new THREE.PlaneGeometry(.386,.377),face,0,0,.151);
  for(const s of [-1,1]){
    part(new THREE.PlaneGeometry(.264,.377),side,s*.211,0,0).rotation.y=s*Math.PI/2;
    part(padded(.05,.36,.04,.009),dark,s*.13,.02,-.157);
    part(padded(.021,.392,.017,.006),dark,s*.189,0,.149);
    part(padded(.043,.059,.018,.006),dark,s*.144,.17,.158);
    part(new THREE.BoxGeometry(.028,.015,.004),silver,s*.144,.169,.168);
    part(new THREE.BoxGeometry(.016,.075,.004),silver,s*.189,-.10,.159);
    part(new THREE.BoxGeometry(.004,.025,.244),silver,s*.214,-.115,0);
  }
  bake(g,{collapse:true});
  packs.set(pal.bag,g);
  return g.clone();
}

// Переодеть модель Mixamo в курьера
export function dressCourier(model) {
  let spine = null;
  model.traverse((o) => {
    if (o.isBone && !spine && /Spine2$/.test(o.name)) spine = o;
    if (o.isMesh && /Sweater/i.test(o.name) && !/^cloth_/.test(o.material.name)) {
      // свитер — ровный цвет формы, складки остаются за счёт карты нормалей
      const m = o.material.clone();
      m.map = null;
      m.color = new THREE.Color(COURIER.uniform);
      m.roughness = 0.85;
      o.material = m;
    }
  });
  if (!spine) return null;
  for (const c of [...spine.children]) if (c.userData.courierBag) c.removeFromParent();
  model.updateMatrixWorld(true);
  const bag = courierPack();
  bag.userData.courierBag = true;
  // кость в сантиметрах внутри уменьшенной модели — компенсируем масштаб
  const ws = new THREE.Vector3();
  spine.getWorldScale(ws);
  bag.scale.setScalar(1 / ws.x);
  spine.add(bag);
  return { bag, spine, scale: 1 / ws.x };
}

// Заказ в руках клиента. Ручки обеих упаковок на высоте 28 см от центра.
export function makeTakeaway(bucket=false){
  const g=new THREE.Group();
  const canvas=document.createElement('canvas');
  canvas.width=bucket?768:256;canvas.height=256;
  const c=canvas.getContext('2d');
  const red='#d72c28', cream='#fff3d5';
  c.fillStyle=bucket?cream:'#edb76c';
  c.fillRect(0,0,canvas.width,256);
  if(bucket){
    c.fillStyle=red;
    for(let i=0;i<12;i+=2)c.fillRect(i*64,0,64,256);
    for(const x of [192,576]){
      c.fillStyle=cream;c.beginPath();c.arc(x,128,103,0,2*Math.PI);c.fill();
      c.fillStyle='#241f2c';c.textAlign='center';c.font='1000 58px sans-serif';
      c.fillText('CRISP',x,148,180);
      c.fillStyle=red;c.fillRect(x-47,76,94,12);c.fillRect(x-47,164,94,12);
    }
  }else{
    c.fillStyle=red;c.fillRect(0,0,256,28);c.fillRect(0,211,256,45);
    ornamentBand(c,5,216,246,32,cream);
    c.fillStyle='#823b20';c.beginPath();c.arc(128,119,84,0,Math.PI*2);c.fill();
    c.fillStyle='#ffbd3d';c.beginPath();c.ellipse(128,101,60,44,0,Math.PI,2*Math.PI);c.fill();
    c.fillRect(68,99,120,6);
    c.fillStyle=cream;
    for(const [x,y] of [[95,87],[116,71],[144,85],[161,91]]){c.beginPath();c.ellipse(x,y,5,2,-.4,0,2*Math.PI);c.fill();}
    for(const [y,col] of [[114,'#87d451'],[131,'#ef4732'],[150,'#ffcc4c']]){
      c.strokeStyle=col;c.lineCap='round';c.lineWidth=12;
      c.beginPath();c.moveTo(72,y);c.lineTo(184,y);c.stroke();
    }
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  const label=new THREE.MeshStandardMaterial({map,roughness:.84,emissiveMap:map,emissive:0x313131});
  const paper=new THREE.MeshStandardMaterial({color:bucket?0xfff1da:0xc78b47});
  const cord=new THREE.MeshStandardMaterial({color:0x70412c});
  function piece(geo,mat,x,y,z,parent=g){
    const mesh=new THREE.Mesh(geo,mat);
    mesh.position.set(x,y,z);
    mesh.castShadow=true;
    parent.add(mesh);
    return mesh;
  }
  if(!bucket){
    piece(new THREE.BoxGeometry(.425,.385,.225),paper,0,-.022,0);
    for(const side of [-1,1]){
      piece(new THREE.PlaneGeometry(.425,.385),label,0,-.022,side*.114).rotation.y=side>0?0:Math.PI;
      piece(new THREE.BoxGeometry(.432,.034,.022),paper,0,.166,side*.111);
      const grip=piece(new THREE.TorusGeometry(.098,.009,6,20,Math.PI),cord,0,.17,side*.085);
      grip.rotation.x=-side*.66;
      grip.scale.y=1.38;
      piece(new THREE.BoxGeometry(.008,.35,.01),cord,side*.213,-.02,0);
    }
  }else{
    const rim=.215;
    piece(new THREE.CylinderGeometry(rim,.159,.325,32,1,true,Math.PI/2),label,0,-.059,0);
    piece(new THREE.CylinderGeometry(.159,.159,.015,32),paper,0,-.224,0);
    piece(new THREE.TorusGeometry(rim,.012,7,32),paper,0,.106,0).rotation.x=Math.PI/2;
    const grip=piece(new THREE.TorusGeometry(.218,.008,6,32,Math.PI),paper,0,.055,0);
    grip.scale.y=1.04;
    const crust=[0xc25c17,0xf49f2c,0xe17b1e].map(color=>new THREE.MeshStandardMaterial({color,roughness:.95,flatShading:true}));
    piece(new THREE.CylinderGeometry(.207,.18,.04,24),crust[0],0,.07,0);
    for(let i=0;i<5;i++){
      const a=i*2*Math.PI/5+.3;
      const leg=new THREE.Group();
      leg.position.set(.118*Math.cos(a),.13+(i%2)*.026,.118*Math.sin(a));
      leg.rotation.set(.5*Math.sin(a),0,-.5*Math.cos(a));
      g.add(leg);
      const meat=piece(new THREE.IcosahedronGeometry(.078,1),crust[i%3],0,0,0,leg);
      meat.scale.y=1.18;
      piece(new THREE.CylinderGeometry(.026,.057,.082,8),crust[2],0,.081,0,leg);
      piece(new THREE.CylinderGeometry(.014,.016,.052,8),paper,0,.132,0,leg);
      for(const x of [-.013,.013])piece(new THREE.SphereGeometry(.019,7,5),paper,x,.158,0,leg);
      for(let j=0;j<6;j++)piece(new THREE.DodecahedronGeometry(.015),crust[(j+1)%3],
        .067*Math.cos(j),.028*Math.sin(j*3),.067*Math.sin(j),leg);
    }
  }
  return bake(g,{collapse:true});
}

// Точка привязки у всех заказов на 28 см ниже кисти.
// Стакан и донер держат за корпус, поэтому поднимаем модель внутри группы.
export function makeSnack(kind){
  const coffee=kind==='coffee', g=new THREE.Group();
  const canvas=document.createElement('canvas');
  canvas.width=768;canvas.height=256;
  const c=canvas.getContext('2d'), cream='#fff4dc', ink=coffee?'#006866':'#ba2521';
  c.fillStyle=coffee?ink:cream;c.fillRect(0,0,768,256);
  c.fillStyle=coffee?'#ffcb69':ink;
  for(const y of [6,238])c.fillRect(0,y,768,12);
  c.textAlign='center';
  for(const x of [192,576]){
    if(coffee){
      c.fillStyle=cream;c.beginPath();c.ellipse(x,93,48,61,.65,0,2*Math.PI);c.fill();
      c.strokeStyle=ink;c.lineWidth=9;c.beginPath();c.moveTo(x+36,44);
      c.bezierCurveTo(x-34,64,x+34,121,x-36,142);c.stroke();
      c.font='bold 55px sans-serif';c.fillText('COFFEE',x,213,196);
    }else{
      ornamentBand(c,x-125,31,250,38,ink);
      ornamentBand(c,x-125,187,250,38,ink);
      c.fillStyle=ink;c.font='900 72px sans-serif';c.fillText('DÖNER',x,156,201);
    }
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  const label=new THREE.MeshStandardMaterial({map,roughness:.85});
  const mat=color=>new THREE.MeshStandardMaterial({color,roughness:.82});
  const paper=mat(0xfff4de);
  function layer(top,bottom,h,y,material){
    const geo=new THREE.CylinderGeometry(top,bottom,h,32,1,material===label,Math.PI/2);
    const mesh=new THREE.Mesh(geo,material);
    mesh.position.y=y;mesh.castShadow=true;g.add(mesh);
  }
  if(coffee){
    const lid=mat(0x25202b);
    layer(.133,.096,.33,0,paper);
    layer(.128,.104,.21,-.007,label);
    layer(.14,.14,.016,.163,paper);
    layer(.145,.147,.026,.181,lid);
    layer(.124,.136,.033,.209,lid);
    layer(.116,.124,.008,.229,lid);
    const lip=new THREE.Mesh(new THREE.TorusGeometry(.103,.01,6,32),lid);
    lip.rotation.x=Math.PI/2;lip.position.y=.234;g.add(lip);
  }else{
    const bread=mat(0xf1bd70), toast=mat(0xab5721);
    layer(.119,.087,.43,.028,bread);
    layer(.114,.091,.309,-.048,label);
    layer(.093,.087,.014,-.204,paper);
    layer(.117,.115,.016,.108,paper);
    for(let i=0;i<3;i++)layer(.115+i*.002,.115+i*.002,.008,.143+i*.031,toast);
    const filling=[0x78b634,0xa84922,0xf53e27,0x9ad444,0xd57b34,0xffedbe].map(mat);
    for(let i=0;i<15;i++){
      const a=i*2.4,r=i<10?.085:.034;
      const bite=new THREE.Mesh(new THREE.IcosahedronGeometry(.043,0),filling[i%6]);
      bite.position.set(r*Math.sin(a),.25+.012*(i%4),r*Math.cos(a));
      bite.scale.set(1.24,1,.64);bite.rotation.set(.32,a,.55*Math.sin(i));
      g.add(bite);
    }
  }
  const order=new THREE.Group(), model=bake(g,{collapse:true});
  model.position.y=coffee?.25:.29;
  order.add(model);
  return order;
}
// Своя служба доставки (глава 3 истории): игрок выбирает знак — беркут или тұлпар
const BRANDS={
  qyran:{bag:'#17408f',gold:'#ffc83a',text:'#ffffff',emblem:'qyran',top:'#0f2f6e',mid:'#2459b8'},
  tulpar:{bag:'#8f1f2c',gold:'#ffd27a',text:'#ffffff',emblem:'tulpar',top:'#64131d',mid:'#b32c3b'},
};
let ownBrand=null;
export const setCourierBrand=(id)=>{ownBrand=BRANDS[id]||null;};
function emblem(g,front,pal){
  const bg=g.createLinearGradient(0,0,0,512);bg.addColorStop(0,pal.top);bg.addColorStop(.25,pal.mid);bg.addColorStop(1,pal.top);
  g.fillStyle=bg;g.fillRect(0,0,512,512);g.fillStyle='#101a2c';g.fillRect(0,0,512,17);
  for(const x of [42,424]){g.fillRect(x,438,46,74);g.fillStyle='#d8d2c0';g.fillRect(x,456,46,10);g.fillStyle='#101a2c'}
  if(!front){ornamentBand(g,24,205,464,84,pal.gold);return}
  g.fillStyle=g.strokeStyle=pal.gold;g.lineJoin=g.lineCap='round';
  if(pal.emblem==='qyran'){
    // беркут с раскрытыми крыльями: по пять маховых перьев, голова повёрнута вправо
    for(const s of [-1,1])for(let i=0;i<5;i++){
      const a=.12+i*.27,len=208-i*17,x=256+s*30,y=196+i*13,ex=x+s*Math.cos(a)*len,ey=y+Math.sin(a)*len*.92-64+i*6;
      g.beginPath();g.moveTo(x,y-16);g.quadraticCurveTo(x+s*len*.5,y-66+i*13,ex,ey);g.quadraticCurveTo(x+s*len*.56,y-14+i*17,x,y+20);g.closePath();g.fill();
    }
    g.beginPath();g.moveTo(228,170);g.quadraticCurveTo(212,262,238,318);g.lineTo(274,318);g.quadraticCurveTo(300,262,284,170);g.closePath();g.fill();
    g.beginPath();g.moveTo(236,306);g.lineTo(204,378);g.lineTo(232,364);g.lineTo(256,388);g.lineTo(280,364);g.lineTo(308,378);g.lineTo(276,306);g.closePath();g.fill();
    g.beginPath();g.arc(259,140,33,0,7);g.fill();
    g.beginPath();g.moveTo(280,118);g.quadraticCurveTo(326,126,318,164);g.quadraticCurveTo(304,148,276,158);g.closePath();g.fill();
    g.fillStyle=pal.top;g.beginPath();g.arc(272,134,6,0,7);g.fill();
  }else{
    // тұлпар: голова и шея скакуна, грива и крыло
    g.beginPath();g.moveTo(330,82);g.lineTo(318,120);g.quadraticCurveTo(364,142,384,190);g.quadraticCurveTo(394,216,372,226);g.quadraticCurveTo(352,232,336,212);g.quadraticCurveTo(312,206,296,216);
    g.quadraticCurveTo(312,268,300,322);g.quadraticCurveTo(292,358,304,384);g.lineTo(168,384);g.quadraticCurveTo(170,286,206,214);g.quadraticCurveTo(234,150,292,118);g.closePath();g.fill();
    g.lineWidth=15;for(let i=0;i<5;i++){const x=286-i*24,y=112+i*34;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x-46,y-6,x-84,y+30);g.stroke();}
    g.strokeStyle=pal.mid;g.lineWidth=11;for(let i=0;i<3;i++){g.beginPath();g.moveTo(282-i*6,268+i*34);g.quadraticCurveTo(232,262+i*32,190+i*3,318+i*22);g.stroke();}
    g.fillStyle=pal.top;g.beginPath();g.arc(328,160,7,0,7);g.fill();g.beginPath();g.arc(371,206,5,0,7);g.fill();
  }
  g.fillStyle=pal.text;g.font='900 62px system-ui,"Segoe UI",Roboto,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('ЕРЛАН',256,434,250);
}
const amberBag={bag:'#008997',gold:'#ffcd32',text:'#ffffff',tower:true};
export function courierPack(){
  const root=new THREE.Group(), fresh=makeBag(ownBrand||amberBag);
  fresh.scale.set(.97,.88,.84);
  fresh.position.set(0,-.041,0);
  root.userData.courierBag=true;
  root.add(fresh);
  return root;
}
// Сумка соперника: красная, с белыми стрелками
export const RIVAL_BAG={bag:'#c4232a',gold:'#ffffff',text:'#ffffff',arrow:true};
function arrows(g,front){
  const bg=g.createLinearGradient(0,0,0,512);bg.addColorStop(0,'#a51b22');bg.addColorStop(.25,'#d8323a');bg.addColorStop(1,'#981820');
  g.fillStyle=bg;g.fillRect(0,0,512,512);g.fillStyle='#17141f';g.fillRect(0,0,512,20);
  for(const x of [42,424]){g.fillRect(x,430,46,82);g.fillStyle='#d9c4c6';g.fillRect(x,454,46,10);g.fillStyle='#17141f'}
  if(!front){g.fillStyle='#f0dfe0';g.fillRect(0,376,512,14);return}
  g.strokeStyle='#fff';g.lineWidth=44;g.lineJoin='miter';
  for(const x of [150,262]){g.beginPath();g.moveTo(x,160);g.lineTo(x+92,252);g.lineTo(x,344);g.stroke()}
}
function symbol(g,front){
  const bg=g.createLinearGradient(0,0,0,512);
  bg.addColorStop(0,'#006775');bg.addColorStop(.22,'#079daa');bg.addColorStop(1,'#006276');
  g.fillStyle=bg;g.fillRect(0,0,512,512);
  g.fillStyle='#112433';g.fillRect(0,0,512,17);
  for(let x of [42,424]){g.fillRect(x,438,46,74);g.fillStyle='#96b9bc';g.fillRect(x,456,46,10);g.fillStyle='#112433'}
  if(!front){g.fillStyle='#bce2e5';g.fillRect(0,376,512,17);return}
  // Байтерек: шар в «короне» из шести ветвей, стянутых к узкому стволу
  g.fillStyle=g.strokeStyle='#ffc61a';g.lineCap='round';
  g.beginPath();g.arc(256,150,64,0,Math.PI*2);g.fill();
  for(const dir of [-1,1])for(const [top,x0,waist,foot,w] of [[92,112,20,66,17],[150,82,13,40,15],[212,42,6,15,14]]){
    g.lineWidth=w;g.beginPath();g.moveTo(256+dir*x0,top);
    g.bezierCurveTo(256+dir*(x0*.62),top+92,256+dir*waist,268,256+dir*(waist+5),322);
    g.bezierCurveTo(256+dir*(waist+8),372,256+dir*foot*.8,398,256+dir*foot,424);g.stroke();
  }
  g.fillRect(176,416,160,24);
}
