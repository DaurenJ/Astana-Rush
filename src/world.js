// Мир: бесконечная дорога в три полосы, тротуары и придорожные объекты.
// Персонаж стоит на месте (z = 0, бежит в сторону -Z), а мир едет навстречу.
// Дорога и тротуар — длинные полосы с прокруткой текстуры, объекты по бокам
// переиспользуются: уехал за камеру — переставляем далеко вперёд.

import * as THREE from 'three';
import { setPeopleWinter, makePed } from './people.js';
import { bake } from './bake.js';
import { CFG, avenue, BAY, bayWidth } from './config.js';
import { makeGracia, makeBuilding, makeFlag, makeBusStop, meshyLamp } from './city.js';
import { makeBanner } from './venues.js';
import { districtProps } from './districts.js';
import { createBorders } from './park.js';
import { makeTreeSlot } from './trees.js';
import { roll } from './vehicleFx.js';
import { nextCar, makeFleetCar } from './fleet.js';
import { makeAnyCar } from './props.js';
import { NEW_YEAR, makeGarland, twinkle } from './newyear.js';

const NEAR = 18;                         // объекты живут от z = +NEAR (за камерой)
const FAR = () => -CFG.viewDistance;     // до z = -viewDistance

function canvasTex(w, h, draw, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Текстуры создаются один раз. Шум не влияет на генератор препятствий.
function grain(g,w,h,amount) {
  const image=g.getImageData(0,0,w,h), a=image.data;
  let seed=43;
  for(let i=0;i<a.length;i+=4) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const n=((seed>>>24)/255-0.5)*amount;
    a[i]+=n; a[i+1]+=n; a[i+2]+=n;
  }
  g.putImageData(image,0,0);
}

// Бесшовный рисунок газона с полосами покоса и короткими травинками.
function meadow(g,w,h){
  g.fillStyle='#76a64c';g.fillRect(0,0,w,h);
  for(let i=0;i<4;i++){
    g.fillStyle=i%2?'#284c2814':'#e3e99316';
    g.fillRect(i*w/4,0,w/4,h);
  }
  let seed=51;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>8)/16777216;
  for(const tint of ['#38552c52','#ddeb814a','#39704055']){
    g.strokeStyle=tint;g.beginPath();
    for(let i=0;i<1800;i++){
      const x=w*rnd(),y=h*rnd();
      g.moveTo(x,y);g.lineTo(x+3*rnd()-1.5,y-1-rnd()*3);
    }
    g.stroke();
  }
  grain(g,w,h,19);
}

const ROAD_TILE=12;
function roadTexture(wide=false,yard=false) {
  const width=yard?5:wide?4*avenue.width:2*CFG.roadHalf;
  const lanes=yard?[0,1]:wide?[-1.5,-0.5,0.5,1.5]:[-1,0,1];
  return canvasTex(512,1024,(g,w,h)=>{
    const px=w/width;
    g.fillStyle=yard?'#686969':'#505660';
    g.fillRect(0,0,w,h);
    function shade(x,r,c) {
      const grad=g.createLinearGradient(x-r,0,x+r,0);
      grad.addColorStop(0,'#17212c00'); grad.addColorStop(0.5,c); grad.addColorStop(1,'#17212c00');
      g.fillStyle=grad; g.fillRect(x-r,0,2*r,h);
    }
    for(const k of lanes) {
      const center=yard?(k+0.5)*2.5:k*(wide?avenue.width:CFG.laneWidth)+width/2;
      for(const side of [-1,1]) shade((center+side*0.67)*px,px*0.39,'#16202d38');
    }
    for(const x of [0,w]) shade(x,px*0.47,'#101624a0');
    // Тонкие усадочные трещины по краям, водосток у бордюра.
    for(let i=0;i<5;i++) {
      let x=i%2?0:w, y=95+i*185;
      g.beginPath(); g.moveTo(x,y);
      for(let j=0;j<10;j++) {
        x+=(i%2?1:-1)*px*(0.04+0.05*Math.cos(i+j*3));
        y+=Math.sin(i+j*4)*9+3; g.lineTo(x,y);
      }
      g.strokeStyle='#1e273580'; g.lineWidth=1.3; g.stroke();
    }
    if(yard){
      // Швы ремонтных карт асфальта и прерывистая краевая краска.
      g.fillStyle='#43454b40';g.fillRect(62,127,171,257);
      g.strokeStyle='#36374180';g.lineWidth=2;g.strokeRect(62,127,171,257);
      g.fillStyle='#f7e7b188';
      for(const x of [12,w-20])for(let y=0;y<h;y+=256)g.fillRect(x,y,8,100);
    }
    if(!yard) {
      g.fillStyle='#edece1';
      const line=(x,dashed=false)=>{
        const size=px*(dashed?0.145:0.115);
        if(!dashed) g.fillRect(x*px-size/2,0,size,h);
        else for(let y=0;y<h;y+=h/2) g.fillRect(x*px-size/2,y,size,h/4);
      };
      line(0.24); line(width-0.24);
      if(wide) { line(width/2-0.12); line(width/2+0.12); }
      for(const d of [-1,1]) line(width/2+d*(wide?avenue.width:CFG.laneWidth/2),true);
    }
    g.fillStyle='#333940'; g.fillRect(w-0.18*px,340,px*0.15,44);
    g.fillStyle='#73797a';
    for(let y=342;y<384;y+=5) g.fillRect(w-0.17*px,y,0.13*px,2);
    grain(g,w,h,25);
  });
}

const WALK_TILE=4;
function walkTexture() {
  return canvasTex(256,256,(g,w,h)=>{
    g.fillStyle='#847f78'; g.fillRect(0,0,w,h);
    for(let j=0;j<16;j++) for(let i=-1;i<8;i++) {
      const x=i*32+(j%2)*16,y=j*16;
      const v=186+((i*23+j*31+64)%27);
      g.fillStyle=j===4||j===11?'#b58770':'rgb('+v+','+(v-7)+','+(v-19)+')';
      g.fillRect(x+0.5,y+0.5,31,15);
      g.fillStyle='#ffffff55'; g.fillRect(x+1,y+1,30,1);
    }
    grain(g,w,h,13);
  });
}

export function createWorld(scene) {
  const scrollers = []; // текстуры, которые прокручиваются
  const len = CFG.viewDistance + NEAR;

  // ---------- дорога ----------
  const roadTex = roadTexture();
  roadTex.repeat.set(1, len / ROAD_TILE);
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(CFG.roadHalf * 2, len),
    new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.92 }),
  );
  road.rotation.x = -Math.PI / 2;
  road.position.z = NEAR - len / 2;
  road.receiveShadow = true;
  scene.add(road);
  scrollers.push({ tex: roadTex, tile: ROAD_TILE });

  // ---------- тротуары и бордюры ----------
  const walkTex = walkTexture();
  walkTex.repeat.set(CFG.sidewalk / WALK_TILE, len / WALK_TILE);
  const walkMat = new THREE.MeshStandardMaterial({ map: walkTex, roughness: 0.95 });
  const curbTex=canvasTex(32,256,(g,w,h)=>{
    g.fillStyle='#dad7cc'; g.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=64) {
      g.fillStyle='#757677'; g.fillRect(0,y,w,2);
      g.fillStyle='#faf5e9'; g.fillRect(0,y+2,w,1);
    }
    grain(g,w,h,24);
  },1,len/WALK_TILE);
  scrollers.push({tex:curbTex,tile:WALK_TILE});
  const curbMat = new THREE.MeshStandardMaterial({ map:curbTex, roughness:0.9 });
  // Подгибаем существующее покрытие и бордюр. Узлы через метр,
  // профиль вычисляется один раз на поперечное сечение всех сеток.
  const flexible=[];
  const profiles=[new Float32Array(len+1),new Float32Array(len+1)];
  function bendable(obj,side){
    const geo=obj.geometry, pos=geo.attributes.position;
    geo.applyQuaternion(obj.quaternion);
    obj.quaternion.identity();
    const base=new Float32Array(pos.count), row=new Uint16Array(pos.count);
    for(let i=0;i<pos.count;i++){
      base[i]=pos.getX(i);
      row[i]=Math.round(len/2-pos.getZ(i));
    }
    pos.setUsage(THREE.DynamicDrawUsage);
    obj.frustumCulled=false;
    flexible.push({obj,side,pos,base,row,bent:false});
    return obj;
  }
  function bendWalks(){
    for(const side of [-1,1]){
      const profile=profiles[side>0?1:0];
      const center=side>0?BAY.right:BAY.left;
      const active=center-dNow<CFG.viewDistance+BAY.end && center-dNow> -NEAR-BAY.end;
      if(active)for(let i=0;i<=len;i++)profile[i]=side*bayWidth(dNow-NEAR+i-center);
      for(const item of flexible){
        if(item.side!==side || !item.obj.visible || (!active && !item.bent))continue;
        const {pos,base,row}=item;
        for(let i=0;i<pos.count;i++)pos.setX(i,base[i]+(active?profile[row[i]]:0));
        pos.needsUpdate=true;
        item.bent=active;
      }
    }
  }
  const curbGeo=new THREE.BoxGeometry(0.22,0.17,len);
  const {position,uv}=curbGeo.attributes;
  for(let i=0;i<position.count;i++) uv.setY(i,0.5-position.getZ(i)/len);
  const strip = (w, x, y, mat, side=0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, len,1,side?len:1), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, NEAR - len / 2);
    m.receiveShadow = true;
    scene.add(m);
    return side?bendable(m,side):m;
  };
  const curbAt = (x,side=0) => {
    const geo=side?new THREE.BoxGeometry(.22,.17,len,1,1,len):curbGeo;
    if(side){
      const {position,uv}=geo.attributes;
      for(let i=0;i<position.count;i++)uv.setY(i,.5-position.getZ(i)/len);
    }
    const c = new THREE.Mesh(geo, curbMat);
    c.position.set(x, 0.075, NEAR - len / 2);
    c.receiveShadow=true; scene.add(c); return side?bendable(c,side):c;
  };
  // справа — тротуар
  strip(CFG.sidewalk, CFG.roadHalf + CFG.sidewalk / 2, 0.15, walkMat,1);
  curbAt(CFG.roadHalf + 0.05,1);
  scrollers.push({ tex: walkTex, tile: WALK_TILE });

  // слева — разделитель с газоном и красными цветами по краям, как на Мәңгілік Ел
  const MED_TILE = 6;
  const medTex = canvasTex(384,384,(g,w,h)=>{
    meadow(g,w,h);
    // Партерная полоса из чередующихся красных и золотистых ромбов.
    for(const x of [28,w-28]){
      g.fillStyle='#3e6739';g.fillRect(x-22,0,44,h);
      for(let i=0;i<48;i++)for(let j=-2;j<=2;j++){
        const dx=x+j*8, y=4+i*8;
        const diamond=Math.abs(i%12-5.5)+Math.abs(j)*1.6;
        g.fillStyle=diamond<2.6?'#ffcb51':diamond<4.8?'#ed4142':'#578343';
        g.beginPath(); g.arc(dx,y,4.1,0,Math.PI*2);g.fill();
        g.fillStyle='#ffffff38';g.fillRect(dx-2,y-2,3,2);
      }
    }
  });
  medTex.repeat.set(1, len / MED_TILE);
  const medL = CFG.roadHalf, medR = CFG.roadHalf + CFG.median;
  const medMat = new THREE.MeshStandardMaterial({ map: medTex, roughness: 1 });
  const median = strip(CFG.median, -(medL + medR) / 2, 0.15, medMat);
  // зимний вариант разделителя: снег, из-под него торчат сухие стебли
  const medSnow = canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = '#eef3f7'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(160,180,200,${0.08 + Math.random() * 0.12})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 2); }
    for (let i = 0; i < 70; i++) { g.fillStyle = 'rgba(110,90,70,0.6)'; g.fillRect(Math.random() * w, Math.random() * h, 1, 5); }
  });
  medSnow.repeat.set(1, len / MED_TILE);
  const edges = [curbAt(-(medL + 0.05)), curbAt(-(medR - 0.05))];
  scrollers.push({ tex: medTex, tile: MED_TILE }, { tex: medSnow, tile: MED_TILE });

  // вторая проезжая часть (по ней едет поток) и тротуар за ней
  const farTex = roadTex.clone();
  farTex.repeat.set(1, len / ROAD_TILE);
  const farX = -(medR + CFG.farRoad / 2);
  const farRoad = strip(CFG.farRoad, farX, 0.005, new THREE.MeshStandardMaterial({ map: farTex, roughness: 0.92 }));
  scrollers.push({ tex: farTex, tile: ROAD_TILE });
  const farWalkTex = walkTex.clone();
  farWalkTex.needsUpdate = true;
  farWalkTex.repeat.set(CFG.farWalk / WALK_TILE, len / WALK_TILE);
  const farWalkX = -(medR + CFG.farRoad + CFG.farWalk / 2);
  edges.push(strip(CFG.farWalk, farWalkX, 0.15, new THREE.MeshStandardMaterial({ map: farWalkTex, roughness: 0.95 }),-1));
  edges.push(curbAt(-(medR + CFG.farRoad + 0.05),-1));
  const yardTex = roadTexture(false, true);
  yardTex.repeat.set(1, len / ROAD_TILE);
  scrollers.push({tex:yardTex, tile:ROAD_TILE});
  const yardParts = [
    strip(5, avenue.yardCenter, 0, new THREE.MeshStandardMaterial({map:yardTex, roughness:1})),
    strip(CFG.sidewalk, avenue.yardLeft - CFG.sidewalk/2, 0.15, walkMat),
    curbAt(avenue.yardLeft - 0.05)
  ];
  for (const part of yardParts) part.visible = false;
  const wideTex = roadTexture(true);
  wideTex.repeat.set(1, len / ROAD_TILE);
  scrollers.push({ tex: wideTex, tile: ROAD_TILE });
  const wideWalk = walkTex.clone();
  wideWalk.repeat.x = (medR + CFG.farRoad + avenue.left) / WALK_TILE;
  scrollers.push({ tex: wideWalk, tile: WALK_TILE });
  const wideParts = [
    strip(4 * avenue.width, avenue.center, 0, new THREE.MeshStandardMaterial({map:wideTex, roughness:0.92})),
    strip(medR + CFG.farRoad + avenue.left, (avenue.left - medR - CFG.farRoad)/2, 0.15,
      new THREE.MeshStandardMaterial({map:wideWalk, roughness:0.95}),-1),
    curbAt(avenue.left - 0.05,-1)
  ];
  for (const part of wideParts) part.visible = false;
  scrollers.push({ tex: farWalkTex, tile: WALK_TILE });
  const leftEdge = medR + CFG.farRoad + CFG.farWalk;   // где начинается застройка слева

  // газон за тротуаром и земля до горизонта
  const turf=canvasTex(256,256,meadow,400/6,(len+200)/6);
  const whiteTurf=canvasTex(256,256,(g,w,h)=>{
    g.fillStyle='#eff5fc';g.fillRect(0,0,w,h);
    grain(g,w,h,13);
  },400/6,(len+200)/6);
  scrollers.push({tex:whiteTurf,tile:6});
  scrollers.push({tex:turf,tile:6});
  const lawn = new THREE.Mesh(
    new THREE.PlaneGeometry(400, len + 200),
    new THREE.MeshStandardMaterial({ map:turf, roughness:1 }),
  );
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.set(0, -0.02, NEAR - len / 2 - 100);
  scene.add(lawn);

  // ---------- придорожные объекты ----------
  // Каждый объект знает свою сторону и вид; когда уезжает за камеру, его
  // переставляют вперёд и решают, показывать ли (у достопримечательностей
  // и на мосту — простор).
  const props = [];
  let clearFn = () => false;
  let dNow = 0;
  const span = (spacing) => Math.ceil(len / spacing) * spacing;
  function addProp(obj, z, spacing, side, kind, onRecycle) {
    if (kind !== 'building' && kind !== 'tree' && !obj.userData.noBake) bake(obj);   // фонари, остановки, переходы — одним мешем на материал
    obj.position.z = z;
    scene.add(obj);
    const p = { obj, spacing, side, kind, onRecycle };
    props.push(p);
    return p;
  }
  function stopAllowed(side,s){
    if(avenue.yard)return false;
    if(avenue.classic && Math.abs(s-60-Math.round((s-60)/CFG.crossEvery)*CFG.crossEvery)<BAY.end+5)return false;
    return !clearFn(side,s,'stop') && !clearFn(side,s-BAY.end,'stop') && !clearFn(side,s+BAY.end,'stop');
  }
  function nearestStop(side,s){
    const first=side>0?115:40;
    return first+Math.round((s-first)/span(150))*span(150);
  }
  function visibleAt(p,s) {
    if(p.kind==='building' && p.side>0 && graciaAllowed &&
       s+p.footprint.from<graciaS+26 && s+p.footprint.to>graciaS-26)return false;
    if(p.kind==='stop')return stopAllowed(p.side,s);
    if(!avenue.yard && (p.side>0 || avenue.wide || p.obj.userData.farRow)){
      const station=nearestStop(p.side,s);
      if(Math.abs(s-station)<BAY.end+3 && stopAllowed(p.side,station))return false;
    }
    if(p.kind==='court' && !avenue.yard)return false;
    if(p.kind==='tree' && (p.signSlot || (avenue.yard && p.courtSlot)))return false;
    if(p.kind==='court' || p.kind==='street'){
      if(clearFn(p.side,s,'tree') || clearFn(p.side,s,'street'))return false;
      if(p.side>0 && Math.abs(s+6-Math.round((s+6)/24)*24)<3.6)return false;
      if(!avenue.yard && p.side>0 && Math.abs(s-115-Math.round((s-115)/span(150))*span(150))<6)return false;
      return true;
    }
    if(!avenue.classic && p.obj.userData.farRow) return false;
    if(p.kind==='banner'){
      if(avenue.yard || clearFn(p.side,s,'banner'))return false;
      // Проверяем зону вокруг щита и перед ним для обзора перекрёстков.
      for(const offset of [-8,0,8]){
        if(clearFn(p.side,s+offset,'tree'))return false;
      }
      return true;
    }
    return !clearFn(p.side,s,p.kind,p.footprint);
  }
  function syncStop(p,s){
    const edge=p.side>0?CFG.roadHalf:avenue.wide?avenue.left:-(medR+CFG.farRoad);
    p.obj.position.x=edge+p.side*(BAY.width+2.85);
    p.apron.position.set(edge,0,p.obj.position.z);
    p.apron.visible=p.obj.visible;
    BAY[p.side>0?'right':'left']=p.obj.visible?s:Infinity;
  }
  function place(p) {
    const s = dNow - p.obj.position.z;
    if (p.onRecycle) p.onRecycle(p);
    p.obj.visible = visibleAt(p,s);
    if(p.apron)syncStop(p,s);
  }

  // фонари через 24 м, на каждом втором — флаг Казахстана
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x5b6270, roughness: 0.5, metalness: 0.4 });
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xfff0c0, emissiveIntensity: 0.4 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd9a531, metalness: 0.7, roughness: 0.3 });
  // ночью под фонарями — тёплые пятна света
  const poolTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,214,150,0.9)'); gr.addColorStop(0.5, 'rgba(255,200,120,0.35)'); gr.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85 });
  // ореол вокруг светильника — ночью фонари Астаны светят ярко
  const haloMat = new THREE.SpriteMaterial({ map: poolTex, color: 0xfff0d0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9 });
  const halos = [];
  const halo = (x, y, s = 2.2) => { const h = new THREE.Sprite(haloMat); h.position.set(x, y, 0); h.scale.setScalar(s); h.visible = false; halos.push(h); return h; };
  const lightPools = [];
  const lightPool = (r, x, y = 0.2) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), poolMat);
    m.rotation.x = -Math.PI / 2; m.position.set(x, y, 0); m.visible = false; m.userData.keep = true; lightPools.push(m); return m;
  };
  function lamp(s, withFlag) {
    const m = meshyLamp(6.8);
    if (m) {
      // фонарь из Meshy: кронштейн и плафоны вдоль улицы, флаг висит на кронштейне (на высоте ~4.6 м)
      m.rotation.y = -Math.PI / 2;
      const ly = 6.8 * 0.86, lz = 0.27 * m.userData.k;
      for (const x of [-lz, lz]) m.add(halo(x, ly - 0.25, 1.6));   // по x модели = вдоль улицы
      m.add(lightPool(4.5, 0));
      if (withFlag) {
        const f = makeFlag();
        f.position.set(0, 6.8 * 0.68 - 0.4, 0);
        f.rotation.y = Math.PI;          // по −x модели, как кронштейн → вдоль дороги
        m.add(f);
      }
      m.position.x = CFG.roadHalf + CFG.sidewalk - 0.35;
      return m;
    }
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 6.5, 8), poleMat);
    pole.position.y = 3.25;
    pole.castShadow = true;
    g.add(pole);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.03, 6, 12), goldMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 2.6;
    g.add(ring);
    // столб у домов, длинная стрела над тротуаром к дороге (камера с тротуара не упирается в столб)
    const reach = s > 0 ? 4.6 : 1.4;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(reach, 0.08, 0.08), poleMat);
    arm.position.set(-s * (reach / 2 - 0.05), 6.4, 0);
    g.add(arm);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.25), lampMat);
    head.position.set(-s * (reach - 0.1), 6.32, 0);
    g.add(head);
    g.add(lightPool(6, -s * (reach - 0.1)));
    g.add(halo(-s * (reach - 0.1), 6.15));
    if (withFlag) {
      const f = makeFlag();
      f.position.set(0, 4.6, 0);
      f.rotation.y = Math.PI / 2; // полотнище вдоль дороги, видно с дороги
      g.add(f);
    }
    g.position.x = s > 0 ? CFG.roadHalf + CFG.sidewalk - 0.35 : s * (CFG.roadHalf + 0.5);
    return g;
  }
  { // справа — фонари с флагами
    let i = 0;
    for (let z = NEAR; z > NEAR - span(24); z -= 24) addProp(lamp(1, (i++ % 2) === 0), z - 12, 24, 1, 'lamp');
  }
  // Жаңа жыл: гирлянды над дорогой — от каждого второго фонаря к разделителю
  if (NEW_YEAR) for (let z = NEAR; z > NEAR - span(48); z -= 48) addProp(makeGarland(), z - 12, 48, 1, 'lamp');
  // на разделителе — высокие двухрожковые фонари над обеими проезжими частями
  function doubleLamp() {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 9, 8), poleMat);
    pole.position.y = 4.5;
    pole.castShadow = true;
    g.add(pole);
    const base=new THREE.Mesh(new THREE.CylinderGeometry(0.17,0.29,1.15,8),poleMat);
    base.position.y=0.72;
    g.add(base);
    for(const y of [1.25,7.65,8.95]) {
      const band=new THREE.Mesh(new THREE.CylinderGeometry(0.19,0.19,0.1,12),goldMat);
      band.position.y=y;
      g.add(band);
    }
    for (const s of [-1, 1]) {
      const scroll=new THREE.Mesh(new THREE.TorusGeometry(0.39,0.042,5,18,Math.PI*1.65),goldMat);
      scroll.position.set(s*0.52,8.42,0);
      scroll.rotation.z=s>0?-1.1:Math.PI-0.05;
      g.add(scroll);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.4, 6), poleMat);
      arm.rotation.z = s * 1.2;
      arm.position.set(s * 1.05, 8.9, 0);
      g.add(arm);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, 0.3), lampMat);
      head.position.set(s * 2.1, 9.35, 0);
      g.add(head);
      const cap=new THREE.Mesh(new THREE.BoxGeometry(0.81,0.09,0.37),poleMat);
      cap.position.set(s*2.1,9.45,0);
      g.add(cap);
      g.add(lightPool(7, s * 2.1, 0.04));
      g.add(halo(s * 2.1, 9.2, 2.6));
    }
    g.position.x = -(medL + medR) / 2;
    return g;
  }
  for (let z = NEAR; z > NEAR - span(30); z -= 30) addProp(doubleLamp(), z, 30, -1, 'mlamp');   // под эстакадой LRT не ставим

  // деревья по краю тротуара — породы, которые сажают в Астане (см. trees.js)
  function tree(s, far = false) {
    const g = makeTreeSlot();
    g.position.y=0.15;
    g.userData.farRow=far;
    if (far) { g.position.x = -(medR + CFG.farRoad + 1.4); g.scale.setScalar(0.9); return g; }   // за встречной проезжей частью
    if (s > 0) g.position.x = CFG.roadHalf + CFG.sidewalk - 0.7;
    else { g.position.x = -(medL + medR) / 2 + (Math.random() < 0.5 ? -1.3 : 1.3); g.scale.setScalar(0.72); } // молодые деревья на разделителе
    g.userData.originalX=g.position.x;
    return g;
  }
  // в Астане деревья сажают плотными рядами — шаг 9 м; и ещё ряд за встречной проезжей частью
  for (let z = NEAR; z > NEAR - span(11); z -= 11) addProp(tree(-1, true), z - 3 - Math.random() * 3, 11, -1, 'tree', (p) => p.obj.userData.shuffle());
  for (const s of [-1, 1]) {
    let slot=0;
    for(let z=NEAR;z>NEAR-span(9);z-=9,slot++){
      // Один рекламный щит вместо дерева на каждой стороне проспекта.
      if(slot===(s>0?5:13)){
        const board=makeBanner(s>0?0:1);
        board.position.x=s>0 ? 9.48 : -(medL+medR)/2;
        board.rotation.y=-s*.26;
        addProp(board,z-4.5,9,s,'banner',p=>p.obj.userData.rotateAd());
      }else addProp(tree(s),z-4.5-Math.random()*2,9,s,'tree',p=>p.obj.userData.shuffle());
    }
  }

  const rows=props.filter(p=>p.kind==='tree' && !p.obj.userData.farRow);
  // Декор занимает отдельные места в ряду деревьев за игровым тротуаром.
  const model=districtProps();
  for(const side of [-1,1]){
    const line=rows.filter(r=>r.side===side);
    line.forEach((row,i)=>{
      const sign=i===(side>0?3:10) || i===(side>0?12:2);
      if(!sign && i%4!==(side>0?1:3))return;
      row.signSlot=sign;row.courtSlot=!sign;
      const holder=new THREE.Group();
      holder.userData.noBake=true;
      holder.position.y=.15;
      const index=sign?Number(i>7):Math.floor(i/4)+(side>0?1:0);
      const left=model('left',index,sign),right=model('right',index,sign);
      holder.add(left,right);
      const slot=addProp(holder,row.obj.position.z,9,side,sign?'street':'court',p=>{
        const bank=districtAt(dNow-p.obj.position.z);
        left.visible=bank==='left'; right.visible=!left.visible;
        holder.rotation.y=sign?-side*.34:0;
        holder.position.x=avenue.yard ? avenue.yardCenter+side*5.95 :
          side>0 ? CFG.roadHalf+3.68 : avenue.wide ? avenue.left-3.7 : -(medL+medR)/2;
      });
      slot.districtProp=true;
    });
  }
  const {update:plant,season:setBordersWinter}=createBorders(scene,rows);
  plant();

  // Остановка: тёмный асфальт, выцветшая жёлтая разметка и прерывистая граница.
  const apronMap=canvasTex(256,2048,(g,w,h)=>{
    g.fillStyle='#505660';g.fillRect(0,0,w,h);
    const shade=g.createLinearGradient(0,0,w,0);
    for(const [p,c] of [[0,'#10162400'],[.35,'#10162435'],[.56,'#10162408'],[.78,'#10162436'],[1,'#10162479']])
      shade.addColorStop(p,c);
    g.fillStyle=shade;g.fillRect(0,0,w,h);
    const x=m=>(m+.52)/(BAY.width+.68)*w;
    const y=m=>(.5+m/(2*BAY.end))*h;
    g.strokeStyle='#f2c54a';g.lineWidth=7;g.lineJoin='round';g.lineCap='round';
    g.beginPath();
    for(let i=0;i<=10;i++){
      const px=x(i%2 ? .72:BAY.width-.19),py=y(-11+2.2*i);
      if(i)g.lineTo(px,py);else g.moveTo(px,py);
    }
    g.stroke();
    g.fillStyle='#eeeada';
    for(let i=-27;i<28;i+=3)g.fillRect(x(-.24),y(i),x(.12)-x(0),y(1.55)-y(0));
    grain(g,w,h,33);
  });
  const apronMaterial=new THREE.MeshStandardMaterial({map:apronMap,roughness:.96});
  const apronGeo=new THREE.PlaneGeometry(BAY.width+.68,BAY.end*2);
  apronGeo.rotateX(-Math.PI/2);
  apronGeo.translate((BAY.width-.36)/2,.014,0);
  for(const side of [-1,1]){
    const stop=makeBusStop(side);
    stop.rotation.y=side>0?-Math.PI/2:Math.PI/2;
    const p=addProp(stop,side>0?-115:-40,span(150),side,'stop');
    p.apron=new THREE.Mesh(apronGeo,apronMaterial);
    p.apron.scale.x=side;
    p.apron.receiveShadow=true;
    scene.add(p.apron);
  }

  // Собственный участок под широкую дугу. Соседние дома остаются в пуле.
  const graciaS=270, gracia=bake(makeGracia());
  let graciaAllowed=false;
  gracia.rotation.y=-Math.PI/2;
  gracia.position.x=CFG.roadHalf+CFG.sidewalk+6;
  gracia.visible=false;
  scene.add(gracia);
  function showGracia(){
    gracia.position.z=dNow-graciaS;
    gracia.visible=graciaAllowed && gracia.position.z<NEAR+26 && gracia.position.z> -CFG.viewDistance-26;
  }

  // дома: у каждого района свой набор (левый берег — новая Астана, правый — старый город);
  // при каждом повторе берётся новый дом того района, где он окажется
  let districtAt = () => 'left';
  const pools = { left: [], right: [] };
  const bakeB = (b) => (b.userData.noBake ? b : bake(b));   // дома из Meshy не запекаем: геометрия общая
  for (let i = 0; i < 30; i++) for (const k of ['left', 'right']) pools[k].push(bakeB(makeBuilding(k)));
  const takeBuilding = (dist) => {
    const pool = pools[dist];
    if (!pool.length) { const b = bakeB(makeBuilding(dist)); b.userData.district = dist; return b; }
    return pool.splice((Math.random() * pool.length) | 0, 1)[0];
  };
  for (const k in pools) for (const b of pools[k]) b.userData.district = k;
  function positionBuilding(p) {
    const half=p.halfDepth;
    p.obj.position.x=avenue.yard ? avenue.yardCenter+p.side*(7.6+half) :
      p.side>0 ? CFG.roadHalf+CFG.sidewalk+4+half+p.gap : -(leftEdge+3+half+p.gap);
  }
  function setBuilding(p) {
    if (p.current) { p.obj.remove(p.current); pools[p.current.userData.district].push(p.current); }
    const b = takeBuilding(districtAt(dNow - p.obj.position.z));
    p.current = b;
    // фасадом к дороге
    b.rotation.y = p.side > 0 ? -Math.PI / 2 : Math.PI / 2;
    b.position.set(0, 0, (Math.random() - 0.5) * 3);
    // До добавления в группу координаты учитывают поворот фасада и сдвиг дома.
    // Вперёд по маршруту идёт -Z, поэтому границы меняются местами.
    const bounds = new THREE.Box3().setFromObject(b);
    p.footprint={from:-bounds.max.z,to:-bounds.min.z};
    p.halfDepth=(bounds.max.x-bounds.min.x)/2;
    p.gap=Math.random()*2;
    positionBuilding(p);
    p.obj.add(b);
  }
  const buildingProps = [];
  for (const s of [-1, 1]) {
    for (let z = NEAR; z > NEAR - span(26); z -= 26) {
      const p = addProp(new THREE.Group(), z - (s > 0 ? 13 : 0), 26, s, 'building', setBuilding);
      setBuilding(p);
      buildingProps.push(p);
    }
  }

  // ---------- перекрёсток: «зебра» через обе стороны и светофоры в жёлтых корпусах ----------
  const zebraTex = canvasTex(512, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(245,245,240,0.95)';
    for (let x = 4; x < w; x += 24) g.fillRect(x, 0, 13, h);
  });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xf2c21c, roughness: 0.5 });
  const lightOn = (c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.9 });
  const lightOff = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.4 });
  const pedestrian=canvasTex(128,128,(g,w,h)=>{
    g.fillStyle='#cdef4c'; g.fillRect(0,0,w,h);
    g.fillStyle='#174f9c'; g.fillRect(9,9,110,110);
    g.fillStyle='white'; g.beginPath(); g.moveTo(64,15); g.lineTo(14,105); g.lineTo(114,105); g.fill();
    g.fillStyle=g.strokeStyle='#182136'; g.lineWidth=7;
    g.beginPath(); g.arc(69,46,6,0,7); g.fill();
    g.beginPath(); g.moveTo(45,90); g.lineTo(58,77); g.lineTo(66,55); g.lineTo(75,67); g.lineTo(85,67);
    g.moveTo(64,57); g.lineTo(52,62); g.lineTo(47,72);
    g.moveTo(60,71); g.lineTo(77,90); g.stroke();
    for(let x=30;x<100;x+=15) g.fillRect(x,94,10,6);
  });
  const crossingSign=new THREE.MeshStandardMaterial({map:pedestrian,emissiveMap:pedestrian,emissive:0x555555});
  const tactile=canvasTex(256,64,(g,w,h)=>{
    g.fillStyle='#e2ae42'; g.fillRect(0,0,w,h);
    for(let x=5;x<w;x+=10) for(let y=6;y<h;y+=10) {
      g.fillStyle='#9d6c28'; g.fillRect(x,y,5,5);
      g.fillStyle='#ffe397'; g.fillRect(x,y,4,3);
    }
  });
  const warningMat=new THREE.MeshStandardMaterial({map:tactile});
  function trafficLight(x, faceZ = 1) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 3.6, 8), poleMat);
    pole.position.y = 1.8;
    g.add(pole);
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.05, 0.3), yellow);
    housing.position.y = 3.3;
    g.add(housing);
    [[0xe0302a, 3.62], [0xf2b21c, 3.3], [0x2fd36b, 2.98]].forEach(([c, y], i) => {
      const l = new THREE.Mesh(new THREE.CircleGeometry(0.11, 14), i === 2 ? lightOn(c) : lightOff);
      l.position.set(0, y, 0.16 * faceZ);
      if (faceZ < 0) l.rotation.y = Math.PI;
      g.add(l);
    });
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(0.77,0.77),crossingSign);
    sign.position.set(0,2.27,0.1);
    g.add(sign);
    g.position.x = x;
    return g;
  }
  function crossing() {
    const g = new THREE.Group();
    const totalW = CFG.roadHalf * 2 + CFG.median + CFG.farRoad;
    const z = new THREE.Mesh(new THREE.PlaneGeometry(totalW, 4), new THREE.MeshStandardMaterial({ map: zebraTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    z.rotation.x = -Math.PI / 2;
    z.position.set(CFG.roadHalf - totalW / 2, 0.02, 0);
    zebraTex.repeat.set(totalW / 12, 1);
    zebraTex.wrapS = THREE.RepeatWrapping;
    g.add(z);
    // Пандусы и рельефная плитка на входе с обоих тротуаров.
    for(const [x,side] of [[CFG.roadHalf,1],[-medR-CFG.farRoad,-1]]) {
      const pad=new THREE.Mesh(new THREE.PlaneGeometry(3.3,0.53),warningMat);
      pad.rotation.order='YXZ'; pad.rotation.set(-Math.PI/2,Math.PI/2,0);
      pad.position.set(x+side*0.51,0.162,0);
      const ramp=new THREE.Mesh(new THREE.PlaneGeometry(0.59,3.3),poleMat);
      ramp.rotation.order='ZXY'; ramp.rotation.set(-Math.PI/2,0,side*0.27);
      ramp.position.set(x-side*0.33,0.086,0);
      g.add(pad,ramp);
    }
    g.add(trafficLight(CFG.roadHalf + 0.6));
    g.add(trafficLight(-(medL + 0.6)));
    g.add(trafficLight(-(medR + CFG.farRoad + 0.6)));
    for(const child of g.children) if(child.isGroup) child.position.z=-2.35;
    return g;
  }
  addProp(crossing(), -60, CFG.crossEvery, 0, 'cross');

  // ---------- поток машин по второй проезжей части (едут в ту же сторону) ----------
  const farLanes = [-1, 0, 1].map((k) => farX + k * CFG.laneWidth * 1.05);
  const traffic = [];
  // Четыре машины на полосу. Внутри полосы скорость общая, чтобы
  // при повторении потока никто не догонял и не проезжал сквозь соседа.
  const trafficSpan=CFG.viewDistance+50;
  const laneSpeeds=[17.5,14.5,11.5];
  const carCount=farLanes.length*4;
  for (let i = 0; i < carCount; i++) {
    const car = makeFleetCar(nextCar()) || bake(makeAnyCar(), { collapse: true });
    car.rotation.y = Math.PI;                        // к нам задом
    scene.add(car);
    const lane=i%farLanes.length;
    car.position.set(farLanes[lane],0,10-i*trafficSpan/carCount-Math.random()*11);
    traffic.push({obj:car,v:laneSpeeds[lane]});
  }

  // Спокойная прогулка вне игровых полос. Короткие маршруты вдоль квартала
  // позволяют не заходить в павильоны и не появляться перед самым игроком.
  const walkers=[];
  const stops=props.filter(p=>p.kind==='stop');
  const cast=['schoolgirl','woman','youth','schoolboy','man','girl','woman','elder'];
  const walkSpacing=13, walkSpan=cast.length*walkSpacing;
  for(const [i,kind] of cast.entries()){
    const obj=makePed({kind,anim:'walk',t:Math.random()*2});
    if(!obj)continue;
    obj.visible=false;
    scene.add(obj);
    const school=kind.startsWith('school');
    const pace=school?1.04+Math.random()*.15:1.08+Math.random()*.42;
    const route={side:i%2?-1:1,offset:14+i*walkSpacing,center:0,phase:i*3.71,pace,elapsed:0,allowed:false};
    walkers.push({...route,obj,lateral:school?-.27:0});
    if(school){
      const friend=makePed({kind:kind==='schoolboy'?'schoolgirl':'schoolboy',anim:'walk',t:Math.random()*2});
      if(friend){
        friend.visible=false;scene.add(friend);
        walkers.push({...route,obj:friend,lateral:.43,phase:route.phase+.36});
      }
    }
  }
  function placeWalker(p,center){
    p.center=center;
    const side=p.side;
    const x=side>0 ? (avenue.classic ? 6.86 : 6.06) :
      avenue.classic ? -18.55 : avenue.yard ? avenue.yardLeft-2.63 : avenue.left-2.63;
    p.obj.position.set(x+side*p.lateral,.15,dNow-center);
    p.obj.visible=false;
    p.allowed=!clearFn(side,center,'stroll') && !clearFn(side,center-6,'stroll') &&
      !clearFn(side,center+6,'stroll') && !stops.some(stop=>stop.side===side &&
        stop.obj.visible && Math.abs(dNow-stop.obj.position.z-center)<BAY.end+7);
    p.elapsed=1;
  }
  function stroll(dt,quality){
    for(const p of walkers){
      if(dNow>p.center+14)placeWalker(p,p.center+walkSpan);
      const ahead=p.center-dNow;
      if(!p.allowed || ahead>(quality>=2?46:68)){
        p.obj.visible=false;
        continue;
      }
      // Разворот по полукругу у конца маршрута, без мгновенной смены направления.
      const travel=(passengerTime*p.pace+p.phase)%24;
      const returning=travel>=12;
      const leg=travel%12;
      const turn=THREE.MathUtils.smoothstep(leg,11,12);
      const direction=returning?-1:1;
      const z=direction*(leg<11 ? leg-5.5 : 5.5+Math.sin(turn*Math.PI)*.2);
      const obj=p.obj;
      obj.position.z=z-ahead;
      obj.rotation.y=(returning?Math.PI:0)+turn*Math.PI;
      obj.visible=obj.position.z<7;
      p.elapsed+=dt;
      if(!obj.visible || p.elapsed<(ahead>28 ? .1:quality>=2 ? .05:0))continue;
      p.elapsed=0;
      obj.userData.ped.street(passengerTime,p.pace,-p.side*direction,-obj.position.z);
    }
  }

  // ---------- движение ----------
  let nyTime = 0, passengerTime = 0;
  function update(dt, speed, d = dNow, quality=0) {
    passengerTime+=dt;
    if (NEW_YEAR) twinkle(nyTime += dt);
    dNow = d;
    showGracia();
    const dz = speed * dt;
    for (const s of scrollers) s.tex.offset.y += dz / s.tile;
    for (const c of traffic) {
      if(c.obj.visible) roll(c.obj,c.v*dt);
      c.obj.position.z += (speed - c.v) * dt;        // мир едет на нас, машина — от нас
      if (c.obj.position.z > 20) c.obj.position.z-=trafficSpan;
      else if (c.obj.position.z < 20-trafficSpan) c.obj.position.z+=trafficSpan;
    }
    for (const p of props) {
      p.obj.position.z += dz;
      if(p.kind==='stop' && p.obj.visible && Math.abs(p.obj.position.z)<55){
        for(const child of p.obj.children){
          const {ped,paceStop}=child.userData;
          if(!ped)continue;
          if(paceStop===undefined){ped.wait(passengerTime,p.side);continue;}
          // Один пассажир прохаживается у торца павильона, остальные ждут автобус.
          const u=(passengerTime+paceStop)%7, leg=u%3.5;
          const turn=THREE.MathUtils.smoothstep(leg,2.9,3.5);
          const along=u<3.5 ? 1 : -1;
          child.position.x=p.side*2.75+along*(Math.min(leg,2.9)-1.45+.15*Math.sin(turn*Math.PI));
          child.rotation.y=along*Math.PI/2+Math.PI*turn;
          ped.street(passengerTime,1,along*.4,8);
        }
      }
      if (p.obj.position.z > NEAR+(p.apron?BAY.end:0)) { p.obj.position.z -= span(p.spacing); place(p); }
      if(p.apron)p.apron.position.z=p.obj.position.z;
    }
    bendWalks();
    stroll(dt,quality);
    plant();
  }
  // новый забег или новая карта зон — пересчитать видимость всех объектов
  function refresh(d, fn = clearFn, districtFn = null, keepBuildings = false) {
    clearFn = fn;
    if (districtFn) districtAt = districtFn;
    dNow = d;
    graciaAllowed=!avenue.yard && [-25,0,25].every(offset=>
      !clearFn(1,graciaS+offset,'building',{from:-25-offset,to:25-offset}));
    showGracia();
    for (const p of buildingProps) keepBuildings ? positionBuilding(p) : setBuilding(p);   // дома того района, где окажемся
    for (const p of props) {
      // На новом забеге совмещаем павильон и разметку с координатами маршрута.
      if(p.apron || p.kind==='cross'){
        const first=p.apron ? (p.side>0?115:40) : 60;
        const period=span(p.spacing);
        const n=Math.ceil((d-NEAR-(p.apron?BAY.end:0)-first)/period);
        p.obj.position.z=d-(first+n*period);
      }
      if(p.districtProp)p.onRecycle(p);
      p.obj.visible = visibleAt(p,d-p.obj.position.z);
      if(p.apron)syncStop(p,d-p.obj.position.z);
    }
    bendWalks();
    for(const p of walkers)placeWalker(p,d+p.offset);
    plant();
  }

  // ---------- зима ----------
  const driftMat = new THREE.MeshStandardMaterial({ color: 0xf2f6f9, roughness: 0.95 });
  const drifts = [];
  for (const [x, y] of [[CFG.roadHalf + 0.35, 0.15], [-(medL + 0.35), 0.15], [-(medR - 0.35), 0.15], [-(medR + CFG.farRoad + 0.35), 0.15]]) {
    const d = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, len, 6, (drifts.length===0||drifts.length===3)?len:1, false, 0, Math.PI), driftMat);
    d.rotation.x = -Math.PI / 2;
    d.rotation.y = Math.PI / 2;
    d.position.set(x, y - 0.12, NEAR - len / 2);
    d.visible = false;
    scene.add(d);
    if(drifts.length===0||drifts.length===3)bendable(d,x>0?1:-1);
    drifts.push(d);
  }
  function setNight(on) {
    for (const p of lightPools) p.visible = on;
    for (const h of halos) h.visible = on;
    lampMat.emissiveIntensity = on ? 3.2 : 0.4;
  }
  function setWinter(on) {
    setPeopleWinter(on);
    setBordersWinter(on);
    lawn.material.map=on ? whiteTurf : turf;
    medMat.map = on ? medSnow : medTex;
    medMat.needsUpdate = true;
    drifts.forEach((d,i) => d.visible = on && (avenue.classic || i === 0));
  }

  // В пределах видимости находится максимум одна остановка с каждой стороны.
  function stopsBetween(a,b){
    return BAY.right>=a && BAY.right<=b ? [BAY.right] : [];
  }

  function changeRoad(d) {
    for (const part of yardParts) part.visible = avenue.yard;
    for (const part of wideParts) part.visible = avenue.wide;
    for (const part of [road, median, farRoad, ...edges]) part.visible = avenue.classic;
    for (const c of traffic) c.obj.visible = avenue.classic;
    for(const p of props) if(p.kind==='banner' && p.side<0)
      p.obj.position.x=avenue.wide ? avenue.left-4.25 : -(medL+medR)/2;
    for(const p of props) if(p.kind==='tree' && p.side<0 && !p.obj.userData.farRow) {
      p.obj.position.x=avenue.yard ? avenue.yardLeft-CFG.sidewalk+.7 :
        avenue.wide ? avenue.left-4.25 : p.obj.userData.originalX;
    }
    setWinter(medMat.map === medSnow);
    refresh(d,clearFn,null,true);
  }
  return { traffic, changeRoad, update, refresh, setWinter, setNight, stopsBetween };
}
