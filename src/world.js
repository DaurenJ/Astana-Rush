import { photo, tile } from './photo.js';
import { skipHiddenTransforms, uploadInstances } from './perf.js';
import { createBatcher } from './batcher.js';
import { lightFacades } from './facadeLights.js';
// Мир: бесконечная дорога в три полосы, тротуары и придорожные объекты.
// Персонаж стоит на месте (z = 0, бежит в сторону -Z), а мир едет навстречу.
// Дорога и тротуар — длинные полосы с прокруткой текстуры, объекты по бокам
// переиспользуются: уехал за камеру — переставляем далеко вперёд.

import * as THREE from 'three';
import { setPeopleWinter, makePed } from './people.js';
import { createCrowd } from './crowd.js';
import { bake } from './bake.js';
import { CFG, avenue, BAY, bayWidth } from './config.js';
import { featuredBlocks, makeTriumph, makeGracia, makeBuilding, makeFlag, makeBusStop } from './city.js';
import { makeBanner } from './venues.js';
import { districtProps } from './districts.js';
import { createBorders, createParkPath } from './park.js';
import { makeTreeSlot } from './trees.js';
import { groundLitter, windTick, setFloraQuality } from './flora.js';
import { weatherState } from './weather.js';
import { NEW_YEAR, makeGarland, twinkle } from './newyear.js';
import { NAURYZ, makeNauryzGarland } from './festive.js';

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

// Повторяемый генератор только для рисования текстур (не трогает Math.random).
function seeded(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>8)/16777216;
}
// Пятно, повторённое через край по вертикали: тайл остаётся бесшовным.
function blotchY(g,h,x,y,r,color){
  for(const dy of [-h,0,h]){
    if(y+dy+r<0 || y+dy-r>h) continue;
    const grad=g.createRadialGradient(x,y+dy,0,x,y+dy,r);
    grad.addColorStop(0,color); grad.addColorStop(1,color.slice(0,7)+'00');
    g.fillStyle=grad; g.fillRect(x-r,y+dy-r,2*r,2*r);
  }
}
// Асфальт: крупные пятна старого и нового покрытия, щебень, заливка трещин,
// следы масла по центру полос. Всё в одном холсте, без дополнительных карт.
function asphaltDetail(g,w,h,px,centers,seed){
  const r=seeded(seed);
  for(let i=0;i<26;i++) blotchY(g,h,w*r(),h*r(),px*(0.6+r()*1.8),r()<0.5?'#2b30361c':'#8a8e921a');
  // светлый и тёмный щебень
  for(let i=0;i<5200;i++){
    const light=r()<0.55;
    g.fillStyle=light?'rgba(196,198,200,'+(0.1+r()*0.18).toFixed(2)+')':'rgba(24,27,31,'+(0.1+r()*0.2).toFixed(2)+')';
    const s=r()<0.85?1:2;
    g.fillRect(w*r()|0,h*r()|0,s,s);
  }
  // масляная дорожка по центру полосы
  for(const c of centers) for(let i=0;i<9;i++) blotchY(g,h,c+(r()-0.5)*px*0.5,h*r(),px*(0.12+r()*0.16),'#1b1f2430');
  // заливка трещин битумом: тёмные извилистые линии поперёк
  g.lineCap='round';
  for(let i=0;i<3;i++){
    let x=w*r(), y=h*(0.1+0.8*r());
    g.beginPath(); g.moveTo(x,y);
    const dir=r()<0.5?-1:1, steps=6+r()*8|0;
    for(let j=0;j<steps;j++){ x+=dir*px*(0.12+r()*0.25); y+=(r()-0.5)*px*0.35; g.lineTo(x,y); }
    g.strokeStyle='#22272d6e'; g.lineWidth=2.6+r()*1.6; g.stroke();
  }
}
// Стёртая разметка: кусочки асфальта поверх краски.
function wearPaint(g,x,y,w,h,r){
  const n=Math.max(4,(w*h)/45)|0;
  for(let i=0;i<n;i++){
    g.fillStyle=r()<0.5?'rgba(84,88,94,0.32)':'rgba(84,88,94,0.16)';
    g.fillRect(x+w*r(),y+h*r(),1+r()*2,1+r()*3);
  }
  // длинные затёртые колёсами участки
  for(let i=0;i<h/260;i++) blotchY(g,y+h,x+w/2,y+h*r(),w*1.6,'#5a5f6640');
}

// Бесшовный рисунок газона с полосами покоса и короткими травинками.
function meadow(g,w,h){
  g.fillStyle='#76a64c';g.fillRect(0,0,w,h);
  if(tile(g,'grass',w,h,w/2)){g.fillStyle='#4f7a2c4d';g.fillRect(0,0,w,h);return;}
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
    g.fillStyle=yard?'#6a6b6d':'#585a5d';
    g.fillRect(0,0,w,h);
    // настоящий асфальт: плитка 3 × 3 м, чуть приглушённая
    if(tile(g,'asphalt',w,h,px*3,h/4)){g.save();g.translate(w,h);g.scale(-1,-1);tile(g,'asphalt',w,h,px*4,h/3,'source-over',.6);g.restore();g.fillStyle=yard?'#77797b55':'#4c4f5366';g.fillRect(0,0,w,h);}
    const laneCenters=lanes.map(k=>(yard?(k+0.5)*2.5:k*(wide?avenue.width:CFG.laneWidth)+width/2)*px);
    asphaltDetail(g,w,h,px,laneCenters,yard?71:wide?29:13);
    const wr=seeded(97);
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
        const paint=g.fillStyle;
        wearPaint(g,x*px-size/2,0,size,h,wr);
        g.fillStyle=paint;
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
  return canvasTex(512,512,(g,w,h)=>{
    g.scale(2,2);w=h=256;
    const r=seeded(23);
    g.fillStyle='#7d7972'; g.fillRect(0,0,w,h);
    for(let j=0;j<16;j++) for(let i=-1;i<8;i++) {
      const x=i*32+(j%2)*16,y=j*16;
      // каждая плитка немного своего тона, изредка — потемневшая от времени
      const v=181+((i*23+j*31+64)%27)+(r()*10|0)-(r()<0.07?18:0);
      g.fillStyle=j===4||j===11?'#a48b7e':'rgb('+(v-8)+','+(v-11)+','+(v-16)+')';
      g.fillRect(x+0.5,y+0.5,31,15);
      // фаска: свет сверху и слева, тень снизу и справа
      g.fillStyle='#ffffff4a'; g.fillRect(x+1,y+1,30,1); g.fillRect(x+1,y+1,1,14);
      g.fillStyle='#2b241c33'; g.fillRect(x+1,y+14.5,30,1); g.fillRect(x+30.5,y+1,1,14);
    }
    tile(g,'asphalt',w,h,w/2,h/2,'soft-light',.85);
    // редкие пятна и потёртости
    for(let i=0;i<7;i++) blotchY(g,h,w*r(),h*r(),10+r()*22,r()<0.6?'#3a33291a':'#ffffff14');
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
    g.fillStyle='#d4d1c7'; g.fillRect(0,0,w,h);
    const r=seeded(61);
    // гранитная крошка
    for(let i=0;i<900;i++){
      g.fillStyle=r()<0.5?'rgba(70,72,78,0.35)':'rgba(255,252,244,0.45)';
      g.fillRect(w*r()|0,h*r()|0,1,1);
    }
    for(let y=0;y<h;y+=64) {
      // у каждого камня свой оттенок; стыки — тёмный шов и светлая кромка
      g.fillStyle=r()<0.5?'#ffffff12':'#5a554a14'; g.fillRect(0,y,w,64);
      g.fillStyle='#6d6e70'; g.fillRect(0,y,w,2);
      g.fillStyle='#faf5e9'; g.fillRect(0,y+2,w,1);
    }
    grain(g,w,h,20);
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
  const curbGeo=new THREE.BoxGeometry(0.22,CFG.curbHeight+.02,len);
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
    const geo=side?new THREE.BoxGeometry(.22,CFG.curbHeight+.02,len,1,1,len):curbGeo;
    if(side){
      const {position,uv}=geo.attributes;
      for(let i=0;i<position.count;i++)uv.setY(i,.5-position.getZ(i)/len);
    }
    const c = new THREE.Mesh(geo, curbMat);
    c.position.set(x, CFG.curbHeight/2, NEAR - len / 2);
    c.receiveShadow=true; scene.add(c); return side?bendable(c,side):c;
  };
  // справа — тротуар
  strip(CFG.sidewalk, CFG.roadHalf + CFG.sidewalk / 2, CFG.curbHeight, walkMat,1);
  curbAt(CFG.roadHalf + 0.05,1);
  scrollers.push({ tex: walkTex, tile: WALK_TILE });

  // слева — разделитель с газоном и красными цветами по краям, как на Мәңгілік Ел
  const MED_TILE = 6;
  function drawPaths(g,w,h,snow){
    for(const side of [-1,1]){
      const cx=w*(.5+side*1.55/CFG.median), width=w*.21;
      g.fillStyle=snow?'#9eacb8':'#827b73';
      g.fillRect(cx-width/2,0,width,h);
      for(let row=0;row<12;row++){
        const y=row*h/12;
        g.fillStyle=snow?(row%2?'#c8d5df':'#cdd9e3'):(row%2?'#cabb9e':'#c2b49a');
        g.fillRect(cx-width/2+2,y+1,width-4,h/12-1);
        g.fillStyle='#394c572b';
        g.fillRect(cx+(row%2?-.17:.17)*width,y,1,h/12);
      }
      g.fillStyle=snow?'#fff':'#fff0cb';
      for(const edge of [-1,1])g.fillRect(cx+edge*(width/2-4),0,2,h);
    }
  }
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
    drawPaths(g,w,h,false);
  });
  medTex.repeat.set(1, len / MED_TILE);
  const medL = CFG.roadHalf, medR = CFG.roadHalf + CFG.median;
  const medMat = new THREE.MeshStandardMaterial({ map: medTex, roughness: 1 });
  const median = strip(CFG.median, -(medL + medR) / 2, CFG.curbHeight, medMat);
  // зимний вариант разделителя: снег, из-под него торчат сухие стебли
  const medSnow = canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = '#eef3f7'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(160,180,200,${0.08 + Math.random() * 0.12})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 2); }
    for (let i = 0; i < 70; i++) { g.fillStyle = 'rgba(110,90,70,0.6)'; g.fillRect(Math.random() * w, Math.random() * h, 1, 5); }
    drawPaths(g,w,h,true);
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
  edges.push(strip(CFG.farWalk, farWalkX, CFG.curbHeight, new THREE.MeshStandardMaterial({ map: farWalkTex, roughness: 0.95 }),-1));
  edges.push(curbAt(-(medR + CFG.farRoad + 0.05),-1));
  const yardTex = roadTexture(false, true);
  yardTex.repeat.set(1, len / ROAD_TILE);
  scrollers.push({tex:yardTex, tile:ROAD_TILE});
  const yardParts = [
    strip(5, avenue.yardCenter, 0, new THREE.MeshStandardMaterial({map:yardTex, roughness:1})),
    strip(CFG.sidewalk, avenue.yardLeft - CFG.sidewalk/2, CFG.curbHeight, walkMat),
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
    strip(medR + CFG.farRoad + avenue.left, (avenue.left - medR - CFG.farRoad)/2, CFG.curbHeight,
      new THREE.MeshStandardMaterial({map:wideWalk, roughness:0.95}),-1),
    curbAt(avenue.left - 0.05,-1)
  ];
  for (const part of wideParts) part.visible = false;
  scrollers.push({ tex: farWalkTex, tile: WALK_TILE });
  const leftEdge = medR + CFG.farRoad + CFG.farWalk;   // где начинается застройка слева

  // газон за тротуаром и земля до горизонта
  const turf=canvasTex(512,512,meadow,300,300);
  const whiteTurf=canvasTex(256,256,(g,w,h)=>{
    g.fillStyle='#d1dae0';g.fillRect(0,0,w,h);
    grain(g,w,h,24);
  },300,300);
  scrollers.push({tex:whiteTurf,tile:6});
  scrollers.push({tex:turf,tile:6});
  const lawn = new THREE.Mesh(
    new THREE.PlaneGeometry(1800, 1800),
    new THREE.MeshStandardMaterial({ map:turf, roughness:1 }),
  );
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.set(0, -0.025, -250);
  scene.add(lawn);

  // Hardscape beneath the city blocks. Previously the almost white snow plane
  // merged with the façades and fog. Two continuous, shared-material planes
  // overlap the outer sidewalks, including bus bays, and remain below river water.
  const FORECOURT_WIDTH=44, FORECOURT_LENGTH=len+70, FORECOURT_TILE=4;
  const frontageSummer=canvasTex(256,256,(g,w,h)=>{
    g.fillStyle='#aaa69b';g.fillRect(0,0,w,h);
    for(let j=0;j<4;j++)for(let i=0;i<4;i++){
      const v=155+((i*17+j*23)%24);
      g.fillStyle='rgb('+v+','+(v-3)+','+(v-10)+')';
      g.fillRect(i*64+1,j*64+1,62,62);
    }
    grain(g,w,h,18);
  },FORECOURT_WIDTH/FORECOURT_TILE,FORECOURT_LENGTH/FORECOURT_TILE);
  const frontageSnow=canvasTex(256,256,(g,w,h)=>{
    g.fillStyle='#a6a7a4';g.fillRect(0,0,w,h);grain(g,w,h,29);
  },FORECOURT_WIDTH/FORECOURT_TILE,FORECOURT_LENGTH/FORECOURT_TILE);
  // Optional compressed texture: fallback is immediately usable, even offline.
  const groundArt=new Image();
  groundArt.onload=()=>{
    const c=frontageSnow.image;
    c.getContext('2d').drawImage(groundArt,0,0,c.width,c.height);
    frontageSnow.needsUpdate=true;
  };
  groundArt.src='assets/urban-ground.webp';
  scrollers.push({tex:frontageSummer,tile:FORECOURT_TILE},{tex:frontageSnow,tile:FORECOURT_TILE});
  const frontageMat=new THREE.MeshStandardMaterial({map:frontageSummer,roughness:1});
  const frontageGeom=new THREE.PlaneGeometry(FORECOURT_WIDTH,FORECOURT_LENGTH);
  const frontage=[-1,1].map(side=>{
    const mesh=new THREE.Mesh(frontageGeom,frontageMat);
    mesh.name=side<0?'City ground left':'City ground right';
    mesh.rotation.x=-Math.PI/2;
    mesh.position.set(0,CFG.curbHeight-.055,NEAR-FORECOURT_LENGTH/2);
    mesh.receiveShadow=true;scene.add(mesh);return mesh;
  });
  function alignFrontage(){
    const leftOuter=avenue.yard?avenue.yardLeft-CFG.sidewalk:
      avenue.wide?-(medR+CFG.farRoad):-leftEdge;
    const rightOuter=CFG.roadHalf+CFG.sidewalk;
    frontage[0].position.x=leftOuter+.45-FORECOURT_WIDTH/2;
    frontage[1].position.x=rightOuter-.45+FORECOURT_WIDTH/2;
  }
  alignFrontage();

  // листья и лепестки на дороге: один общий слой
  const litter=groundLitter(), LITTER_TILE=9;
  for(const tex of [litter.tex,litter.extra]){tex.repeat.set(26/LITTER_TILE,len/LITTER_TILE);scrollers.push({tex,tile:LITTER_TILE});}
  const litterPlane=new THREE.Mesh(new THREE.PlaneGeometry(26,len),litter.mat);
  litterPlane.rotation.x=-Math.PI/2;litterPlane.position.set(-1,.022,NEAR-len/2);litterPlane.renderOrder=1;scene.add(litterPlane);

  // ---------- придорожные объекты ----------
  // Каждый объект знает свою сторону и вид; когда уезжает за камеру, его
  // переставляют вперёд и решают, показывать ли (у достопримечательностей
  // и на мосту — простор).
  const batcher = createBatcher(scene, CFG.viewDistance + 12);
  const props = [];
  let clearFn = () => false;
  let dNow = 0;
  const span = (spacing) => Math.ceil(len / spacing) * spacing;
  function addProp(obj, z, spacing, side, kind, onRecycle, target=props) {
    if (kind !== 'building' && kind !== 'tree' && !obj.userData.noBake) bake(obj);   // фонари, остановки, переходы — одним мешем на материал
    if(obj.isGroup) skipHiddenTransforms(obj);
    obj.position.z = z;
    if(target===props)scene.add(obj);
    const p = { obj, spacing, side, kind, onRecycle };
    target.push(p);
    if(kind==='tree')batcher.add(obj);
    return p;
  }
  // Готовим парк под загрузчиком. До первого входа его объекты не участвуют
  // в обходе сцены, перемещении декораций и прокрутке текстур.
  const parkProps=[], parkScroll=[];
  let parkAttached=false;
  const parkPath=createParkPath({
    center:avenue.yardCenter,len,canvasTex,grain,meadow,scrollers:parkScroll,
    addProp:(obj,z,spacing,side,kind,fn)=>addProp(obj,z,spacing,side,kind,fn,parkProps)
  });
  parkPath.season(true);
  parkPath.season(false);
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
    if(p.kind==='building' && s<150 && (p.towerSlot && triumphPreview || preview && p.showcase!=null))return true;
    if(p.kind==='grove')return avenue.park && !clearFn(p.side,s,'tree',{from:-10,to:10});
    if(p.kind==='parkGate')return avenue.park && !clearFn(1,s,'street') && !clearFn(-1,s,'street');
    if(avenue.park && (p.kind==='court'||p.kind==='street'))return false;
    if(p.kind==='building' && p.side>0 && graciaAllowed &&
       s+p.footprint.from<graciaS+26 && s+p.footprint.to>graciaS-26)return false;
    if(avenue.classic && p.side<0 && !p.obj.userData.farRow && (p.kind==='tree'||p.kind==='street'||p.kind==='banner') && clearFn(-1,s,'median'))return false;
    if(p.kind==='stop')return stopAllowed(p.side,s);
    if(!avenue.yard && (p.side>0 || avenue.wide || p.obj.userData.farRow)){
      const station=nearestStop(p.side,s);
      if(Math.abs(s-station)<BAY.end+3 && stopAllowed(p.side,station))return false;
    }
    if(p.kind==='court' && !avenue.yard)return false;
    if(p.kind==='tree' && !avenue.park && (p.signSlot || (avenue.yard && p.courtSlot)))return false;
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
    p.obj.position.y=CFG.curbHeight-.15;
    p.apron.position.set(edge,0,p.obj.position.z);
    p.apron.visible=p.obj.visible;
    BAY[p.side>0?'right':'left']=p.obj.visible?s:Infinity;
  }
  function place(p) {
    const s = dNow - p.obj.position.z;
    if (p.onRecycle) p.onRecycle(p);
    p.obj.visible = visibleAt(p,s);
    if(p.garden) positionGarden(p.garden,s);
    if(p.apron)syncStop(p,s);
  }

  // Проспект: высокая дуга над асфальтом, нижняя консоль над тротуаром.
  const poleMat=new THREE.MeshStandardMaterial({color:0x2c2f40,roughness:.5,metalness:.35});
  const brass=new THREE.MeshStandardMaterial({color:0xe4b558,metalness:.42,roughness:.4});
  const roadLED=new THREE.MeshStandardMaterial({color:0xffedcf,emissive:0xffd08a,emissiveIntensity:0});
  const walkLED=new THREE.MeshStandardMaterial({color:0xffeed2,emissive:0xffcc83,emissiveIntensity:0});
  const accent=new THREE.MeshStandardMaterial({color:0x138e9b,emissive:0x1fd7e6,emissiveIntensity:0});
  for(const led of [roadLED,walkLED,accent])led.userData.live=true;
  const streetLights=[];
  function mast(median){
    const g=new THREE.Group();
    const h=median?9.35:8.18;
    function add(geo,material,x,y,z=0){
      const obj=new THREE.Mesh(geo,material);
      obj.position.set(x,y,z);g.add(obj);return obj;
    }
    function collar(y,r,length,m){
      add(new THREE.CylinderGeometry(r,r,length,12),m,0,y);
    }
    function tube(points,r,material){
      const path=new THREE.CatmullRomCurve3(points.map(([x,y])=>new THREE.Vector3(x,y,0)));
      add(new THREE.TubeGeometry(path,points.length*3,r,6,false),material,0,0);
    }
    const pole=add(new THREE.CylinderGeometry(.082,.154,h,12),poleMat,0,h/2);
    pole.castShadow=true;
    add(new THREE.CylinderGeometry(.164,.265,1.24,12),poleMat,0,.64);
    collar(.12,.286,.18,poleMat);
    for(const y of [.26,1.21,1.4,h-.12])collar(y,y<1 ? .26 : .175,.067,brass);
    collar(1.31,.168,.105,accent);
    collar(h+.16,.066,.45,brass);
    add(new THREE.OctahedronGeometry(.159),brass,0,h+.43).scale.y=1.78;
    function arm(x,y,walk){
      const s=Math.sign(x),w=walk ? .77 : 1.17;
      tube([[0,y-1.62],[x*.22,y-.52],[x*.6,y-.06],[x,y]],walk ? .055 : .072,poleMat);
      tube([[0,y-1.15],[x*.32,y-.26],[x*.7,y+.012]],.024,brass);
      // Парные завитки «қошқар мүйіз» под верхней консолью.
      if(!walk){
        const scroll=[[0,-2.05],[.54,-1.46],[1.17,-.92],[1.5,-1.26],[1.2,-1.53],[1.07,-1.3],[1.23,-1.22]];
        tube(scroll.map(([u,v])=>[s*u,y+v]),.042,brass);
        tube([[s*1.17,y-.92],[s*1.74,y-.59],[x*.68,y-.06]],.038,brass);
      }
      // мягкий овальный плафон: тёмный колпак и тёплое стекло снизу
      add(new THREE.SphereGeometry(1,16,8,0,Math.PI*2,0,Math.PI/2),poleMat,x,y-.05).scale.set(w*.56,.17,.27);
      add(new THREE.SphereGeometry(1,16,6,0,Math.PI*2,Math.PI/2,Math.PI/2),walk?walkLED:roadLED,x,y-.05).scale.set(w*.52,.12,.24);
    }
    if(median){arm(-4.65,9.5,false);arm(4.65,9.5,false);}
    else{arm(-5.35,8.35,false);arm(-1.72,5.55,true);}
    return bake(g,{collapse:true});
  }
  // Бирюзовое полотнище с солнцем и орнаментом на каждой опоре
  const bannerTex=canvasTex(256,640,(g,w,h)=>{
    const gr=g.createLinearGradient(0,0,w,h);gr.addColorStop(0,'#0aa0ae');gr.addColorStop(.5,'#078c9c');gr.addColorStop(1,'#056d80');
    g.fillStyle=gr;g.fillRect(0,0,w,h);
    g.strokeStyle='#f6c33c';g.fillStyle='#f6c33c';g.lineWidth=5;g.strokeRect(12,12,w-24,h-24);
    g.save();g.translate(w/2,h*.36);
    for(let i=0;i<28;i++){g.rotate(Math.PI/14);g.beginPath();g.moveTo(-5,52);g.lineTo(0,82);g.lineTo(5,52);g.fill();}
    g.beginPath();g.arc(0,0,43,0,7);g.fill();g.restore();
    // парящий орёл: два крыла и хвост
    for(const s of [-1,1]){g.beginPath();g.moveTo(w/2,h*.55);g.quadraticCurveTo(w/2+s*44,h*.50,w/2+s*88,h*.455);g.quadraticCurveTo(w/2+s*78,h*.545,w/2+s*26,h*.585);g.quadraticCurveTo(w/2+s*10,h*.60,w/2,h*.625);g.fill();}
    g.lineWidth=9;g.lineCap='round';
    for(const y of [.76,.89])for(const s of [-1,1]){g.beginPath();g.moveTo(w/2,h*y+30);g.bezierCurveTo(w/2,h*y-18,w/2+s*22,h*y-38,w/2+s*54,h*y-26);g.bezierCurveTo(w/2+s*86,h*y-10,w/2+s*66,h*y+26,w/2+s*44,h*y+4);g.stroke();}
  });
  const bannerMat=new THREE.MeshStandardMaterial({map:bannerTex,emissiveMap:bannerTex,emissive:0x3a3a3a,roughness:.85,side:THREE.DoubleSide});
  function pennant(){
    const g=new THREE.Group(),geo=new THREE.PlaneGeometry(1.02,2.5,3,8),p=geo.attributes.position;
    for(let i=0;i<p.count;i++)p.setZ(i,Math.sin(p.getY(i)*2.1+p.getX(i)*2)*.045);
    geo.computeVertexNormals();
    const cloth=new THREE.Mesh(geo,bannerMat);cloth.position.set(-.74,4.05,0);g.add(cloth);
    for(const y of [2.78,5.32]){const rod=new THREE.Mesh(new THREE.CylinderGeometry(.026,.026,1.26,6),poleMat);rod.rotation.z=Math.PI/2;rod.position.set(-.66,y,0);g.add(rod);}
    g.traverse(o=>{if(o.isMesh)o.geometry.userData.batch=true;});
    return g;
  }
  const streetFlag=pennant();
  const streetMast=mast(false), medianMast=mast(true);
  for(const m of [streetMast,medianMast])m.traverse(o=>{if(o.isMesh && !o.material.transparent && !Array.isArray(o.material))o.geometry.userData.batch=true;});
  function addMast(side,z,median,flag){
    const obj=(median?medianMast:streetMast).clone();
    obj.userData.noBake=true;
    if(side<0 && !median)obj.rotation.y=Math.PI;
    if(flag){
      const f=streetFlag.clone();obj.add(f);
    }
    addProp(obj,z,median?30:24,side,median?'mlamp':'lamp');
    streetLights.push({obj,side,median});batcher.add(obj);
  }
  let lampIndex=0;
  for(let z=NEAR;z>NEAR-span(24);z-=24){
    addMast(1,z-12,false,true);lampIndex++;
    addMast(-1,z,false,true);
  }
  if (NEW_YEAR || NAURYZ) {
    const garland = bake(NEW_YEAR ? makeGarland() : makeNauryzGarland(-(CFG.roadHalf + 0.5), CFG.roadHalf + CFG.sidewalk - 4.75));                         // одна форма на все гирлянды — рисуются пачкой
    garland.traverse((o) => { if (o.isMesh) o.geometry.userData.batch = true; });
    for (let z = NEAR; z > NEAR - span(48); z -= 48) { const g = garland.clone(); g.userData.noBake = true; addProp(g, z - 12, 48, 1, 'lamp'); batcher.add(g); }
  }
  for(let z=NEAR;z>NEAR-span(30);z-=30)addMast(-1,z,true,false);
  function positionMasts(){
    for(const {obj,side,median} of streetLights){
      const edge=side>0?CFG.roadHalf:avenue.classic?-(medR+CFG.farRoad):avenue.yard?avenue.yardLeft:avenue.left;
      const inset=side<0 && avenue.classic?CFG.farWalk-.35:CFG.sidewalk-.35;
      obj.position.set(median?-(medL+medR)/2:edge+side*inset,CFG.curbHeight,obj.position.z);
      obj.scale.y=avenue.yard ? .73 : 1;
    }
  }
  positionMasts();

  // Общие плоскости для всего квартала: два вызова отрисовки независимо от числа опор.
  function glowBatch(ground){
    const tex=canvasTex(128,128,c=>{
      const grad=c.createRadialGradient(64,64,0,64,64,64);
      for(const [r,a] of (ground?[[0,.63],[.28,.49],[.64,.19],[1,0]]:[[0,1],[.08,.86],[.24,.31],[.55,.09],[1,0]]))
        grad.addColorStop(r,'rgba(255,255,255,'+a+')');
      c.fillStyle=grad;c.fillRect(0,0,128,128);
    });
    const geo=new THREE.PlaneGeometry();
    if(ground)geo.rotateX(-Math.PI/2);
    const material=new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
    const batch=new THREE.InstancedMesh(geo,material,streetLights.length*2);
    batch.count=0;batch.frustumCulled=false;batch.visible=false;
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(batch);return batch;
  }
  const poolsFX=glowBatch(true),halosFX=glowBatch(false);
  const lampMatrix=new THREE.Matrix4();
  const lampLight=new THREE.PointLight(0xffbd74,0,0,2400);scene.add(lampLight);   // см. lampRow в lighting.js
  const cool=new THREE.Color(0xffd9a6),warm=new THREE.Color(0xffce8d);
  let lampStrength=0, lampPower=0, wet=false;
  const asphalt=[road,farRoad,yardParts[0],wideParts[0]];
  function setRain(on){
    wet=!!on;
    for(const surface of asphalt){
      surface.material.roughness=wet ? .38:surface===yardParts[0]?1:.92;
      surface.material.color.setHex(wet?0x9cb0c3:0xffffff);
    }
  }
  function syncStreetLights(px=0,quality=0){
    if(!lampStrength)return 0;
    // На слабых устройствах ограничиваем только дальние прозрачные ореолы и пятна.
    const reach=quality===3 ? 68 : quality===2 ? 98 : CFG.viewDistance;
    let closest=0,count=0;
    function emit(x,y,z,walk){
      const color=walk?warm:cool;
      const w=walk?5.6:wet?5:11, length=walk?18:wet?36:26;
      lampMatrix.makeScale(w,1,length).setPosition(x,walk ? CFG.curbHeight+.016 : .026,z);
      poolsFX.setMatrixAt(count,lampMatrix);poolsFX.setColorAt(count,color);
      const r=walk?2.65:3.7;
      lampMatrix.makeScale(r*1.25,r,1).setPosition(x,y-.14,z+.23);
      halosFX.setMatrixAt(count,lampMatrix);halosFX.setColorAt(count,color);
      count++;
      const u=(px-x)/(w*.62),v=z/(length*.5);
      closest=Math.max(closest,1-u*u-v*v);
    }
    // настоящий свет: правый ряд опор и второй — середина проспекта или левый тротуар
    const A=streetLights.find(l=>l.side>0&&!l.median).obj.position,B=streetLights.find(l=>avenue.classic?l.median:l.side<0&&!l.median);
    const ax=A.x-3.4,step=avenue.classic?30:24,bx=B.obj.position.x+(avenue.classic?2.6:3.4);
    lampLight.position.set(ax,avenue.yard?6.2:8.2,A.z);
    lampLight.distance=bx-ax;lampLight.decay=step*100+(((B.obj.position.z-A.z)%step)+step)%step;
    lampLight.intensity=lampStrength*lampPower;
    for(const {obj,side,median} of streetLights){
      const {x,y,z}=obj.position;
      if(!obj.visible || z>15 || z< -reach)continue;
      if(median){
        emit(x-4.65,y+9.5,z,false);
        emit(x+4.65,y+9.5,z,false);
      }else{
        emit(x-side*5.35,y+8.35*obj.scale.y,z,false);
        emit(x-side*1.72,y+5.55*obj.scale.y,z,true);
      }
    }
    for(const batch of [poolsFX,halosFX]){
      batch.count=count;
      uploadInstances(batch);
    }
    return lampStrength*closest*closest*(3-2*closest);
  }

  // деревья по краю тротуара — породы, которые сажают в Астане (см. trees.js)
  function tree(s, far = false) {
    const g = makeTreeSlot();
    g.position.y=CFG.curbHeight;
    g.userData.farRow=far;
    if (far) { g.position.x = -(medR + CFG.farRoad + 3.15); g.scale.setScalar(0.9); return g; }   // за встречной проезжей частью
    if (s > 0) g.position.x = CFG.roadHalf + CFG.sidewalk - 0.7;
    else { g.position.x = -(medL + medR) / 2; g.scale.setScalar(0.72); } // молодые деревья на разделителе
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
      holder.position.y=CFG.curbHeight;
      const index=sign?Number(i>7)+(side<0?2:0):Math.floor(i/4)+(side>0?1:0);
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
  // Клумбы занимают только свободные промежутки. Решение о размещении
  // пересчитывается при смене улицы и переносе ряда вперёд, а не каждый кадр.
  const gardens=[];
  for(const side of [-1,1]){
    const line=rows.filter(p=>p.side===side);
    for(let i=0;i<line.length;i++){
      const a=line[i], b=line[(i+1)%line.length];
      const distance=(a.obj.position.z-b.obj.position.z+span(9))%span(9);
      // Длина бордюра вокруг дерева 4.4 м. Не занимать места у рекламных щитов.
      if(distance<8.25 || distance>11.1 || a.signSlot || b.signSlot)continue;
      const gap={a,b,offset:distance/2,open:false,palette:i%2,x:0,width:1};
      a.garden=gap;
      gardens.push(gap);
    }
  }
  function positionGarden(gap,anchor){
    const {a,b,offset}=gap, side=a.side, s=anchor+offset;
    gap.open=false;
    if(avenue.yard && (a.courtSlot || b.courtSlot))return;
    const median=avenue.classic && side<0;
    if(avenue.classic && Math.abs(s-60-Math.round((s-60)/CFG.crossEvery)*CFG.crossEvery)<5)return;
    if(!median){
      const lamp=side>0?-6:-18;
      if(Math.abs(s-lamp-Math.round((s-lamp)/24)*24)<2.3)return;
      if(!avenue.yard){
        const station=nearestStop(side,s);
        if(Math.abs(station-s)<BAY.end+3 && stopAllowed(side,station))return;
      }
    }
    if(clearFn(side,s,'tree',{from:-2,to:2}) ||
       clearFn(side,s-2,'tree') || clearFn(side,s+2,'tree'))return;
    // На разделителе — между бордюром и опорами LRT. На тротуарах
    // цветы у дальнего края, за линией курьера и гуляющих пешеходов.
    const edge=side>0?CFG.roadHalf:avenue.yard?avenue.yardLeft:avenue.left;
    if(median && clearFn(-1,s,'median'))return;
    gap.x=median ? -(medL+medR)/2 : edge+side*(CFG.sidewalk-(side>0 ? .55 : .79));
    gap.width=median ? 1.10 : side>0 ? .74 : .96;
    gap.palette=(Math.floor(s/25)+(side>0?1:0))&1;
    gap.open=true;
  }
  const {update:plant,season:setBordersWinter}=createBorders(scene,rows,gardens);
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
    const stop=makeBusStop(side);bake(stop,{collapse:true});
    stop.rotation.y=side>0?-Math.PI/2:Math.PI/2;
    const p=addProp(stop,side>0?-115:-40,span(150),side,'stop');
    p.passengers=stop.children.filter(child=>child.userData.ped);
    for(const passenger of p.passengers)skipHiddenTransforms(passenger);
    p.apron=new THREE.Mesh(apronGeo,apronMaterial);
    p.apron.scale.x=side;
    p.apron.receiveShadow=true;
    scene.add(p.apron);
  }

  // Собственный участок под широкую дугу. Соседние дома остаются в пуле.
  const graciaS=270, gracia=lightFacades(bake(makeGracia()), 'gracia');
  let graciaAllowed=false;
  gracia.rotation.y=-Math.PI/2;
  gracia.position.x=CFG.roadHalf+CFG.sidewalk+6;
  gracia.visible=false;
  skipHiddenTransforms(gracia);
  scene.add(gracia);
  function showGracia(){
    gracia.position.z=dNow-graciaS;
    gracia.visible=graciaAllowed && gracia.position.z<NEAR+26 && gracia.position.z> -CFG.viewDistance-26;
  }

  // дома: у каждого района свой набор (левый берег — новая Астана, правый — старый город);
  // при каждом повторе берётся новый дом того района, где он окажется
  let districtAt = () => 'left';
  const pools = { left: [], right: [] };
  const lotWidths=[26,46,26,26,46,26];
  const blockLength=lotWidths.reduce((a,b)=>a+b,0);
  const options=new URLSearchParams(location.search);
  const preview=options.has('architecture'),triumphPreview=options.has('triumph');
  function bakeB(b){
    const model=lightFacades(b.userData.noBake?b:bake(b,{collapse:'facade'}),b.userData.facadeStyle);
    const bounds=new THREE.Box3().setFromObject(model);
    model.userData.frontWidth=bounds.max.x-bounds.min.x;
    return model;
  }
  const triumph=bakeB(makeTriumph());
  const featured=featuredBlocks.map(build=>bakeB(build()));
  const poolSize=2*lotWidths.length+5;
  for(const k of ['left','right']){
    const pool=pools[k];
    if(k==='left')pool.push(...featured);
    while(pool.length<poolSize)pool.push(bakeB(makeBuilding(k)));
    for(const b of pool)b.userData.district=k;
  }
  function takeBuilding(dist,p,distance){
    if(preview && p.showcase!=null && distance<blockLength){
      const model=featured[p.showcase];
      const i=pools.left.indexOf(model);
      if(i>=0)return pools.left.splice(i,1)[0];
    }
    const pool=pools[dist];
    const start=Math.floor(Math.random()*pool.length);
    let best=-1,score=Infinity;
    for(let i=0;i<pool.length;i++){
      const j=(start+i)%pool.length,b=pool[j];
      if(preview && distance<blockLength && featured.includes(b))continue;
      const excess=b.userData.frontWidth-p.lot+1.4;
      const penalty=excess>0?excess*3:Math.max(0,-excess-10);
      if(penalty<score){best=j;score=penalty;}
      if(!penalty)break;
    }
    if(best<0)best=start;
    return pool.splice(best,1)[0];
  }
  function positionBuilding(p) {
    const half=p.halfDepth;
    p.obj.position.x=avenue.park ? avenue.yardCenter+p.side*(29+half) : avenue.yard ? avenue.yardCenter+p.side*(7.6+half) :
      p.side>0 ? CFG.roadHalf+CFG.sidewalk+4+half+p.gap : -(leftEdge+3+half+p.gap);
  }
  const baseGeo=new THREE.BoxGeometry(1,1,1);
  const baseMat=new THREE.MeshStandardMaterial({color:0x85837c,roughness:1});
  function releaseBuilding(p){
    if(!p.current)return;
    p.obj.remove(p.current);
    if(p.current!==triumph)pools[p.current.userData.district].push(p.current);
    p.current=null;
  }
  function setBuilding(p) {
    releaseBuilding(p);
    const distance=dNow-p.obj.position.z;
    // Use the same recycled left-hand slot once every three street cycles.
    const tower=p.towerSlot && Math.floor((distance+1)/blockLength)%3===0;
    const b = tower ? triumph : takeBuilding(districtAt(distance),p,distance);
    p.current = b;
    // фасадом к дороге
    b.rotation.y = p.side > 0 ? -Math.PI / 2 : Math.PI / 2;
    // Размеры статичной модели вычисляем один раз для каждой стороны.
    b.position.set(0, 0, 0);
    // Keep both the walls and projecting trim inside the lot on each reuse.
    b.scale.x=Math.min(1,(p.lot-1.4)/b.userData.frontWidth);
    const cache=b.userData.lotBounds ||= {};
    const key=p.side*p.lot;
    const bounds=cache[key] ||= new THREE.Box3().setFromObject(b);
    const bySide=b.userData.streetBounds ||= {};
    bySide[p.side]=bounds;
    const spare=Math.max(0,p.lot-1.4-(bounds.max.z-bounds.min.z));
    const shift=b.position.z=-(bounds.min.z+bounds.max.z)/2+(Math.random()-.5)*Math.min(2,spare);
    if(!p.base){
      p.base=new THREE.Mesh(baseGeo,baseMat);
      p.base.receiveShadow=true;
      p.obj.add(p.base);
    }
    const {min,max}=bounds;
    const top=CFG.curbHeight-.04+(.01*(p.obj.position.z%52)/52);
    p.base.scale.set(max.x-min.x+.8,top+.12,max.z-min.z+.8);
    p.base.position.set((min.x+max.x)/2,(top-.12)/2,(min.z+max.z)/2+shift);
    b.position.y=top-Math.max(-.25,min.y)-.01;
    p.footprint={from:-bounds.max.z-shift,to:-bounds.min.z-shift};
    p.halfDepth=(bounds.max.x-bounds.min.x)/2;
    p.gap=Math.random()*2;
    positionBuilding(p);
    p.obj.add(b);
  }
  const buildingProps = [];
  for(const side of [-1,1]){
    let end=25;
    for(const [i,width] of lotWidths.entries()){
      const group=new THREE.Group();
      group.name='Street lot';
      const p=addProp(group,end-width/2,blockLength,side,'building',setBuilding);
      p.lot=width;
      p.startZ=group.position.z;
      p.towerSlot=side<0 && i===3;
      p.showcase=side<0?[null,2,0,null,3,null][i]:[null,4,1,null,null,null][i];
      end-=width;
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
      pad.position.set(x+side*0.51,CFG.curbHeight+.012,0);
      const ramp=new THREE.Mesh(new THREE.PlaneGeometry(0.59,3.3),poleMat);
      ramp.rotation.order='ZXY'; ramp.rotation.set(-Math.PI/2,0,side*Math.atan(CFG.curbHeight/.55));
      ramp.position.set(x-side*0.33,CFG.curbHeight/2+.01,0);
      g.add(pad,ramp);
    }
    g.add(trafficLight(CFG.roadHalf + 0.6));
    g.add(trafficLight(-(medL + 0.6)));
    g.add(trafficLight(-(medR + CFG.farRoad + 0.6)));
    for(const child of g.children) if(child.isGroup) child.position.z=-2.35;
    return g;
  }
  addProp(crossing(), -60, CFG.crossEvery, 0, 'cross');

  // Все машины на обеих дорогах теперь принадлежат track.
  const traffic = [];

  // Спокойная прогулка вне игровых полос. Короткие маршруты вдоль квартала
  // позволяют не заходить в павильоны и не появляться перед самым игроком.
  const walkers=[];
  const snowPairs=[];
  let snowWinter=false, lastCourierSnow=-Infinity;
  let snowThrows=0, courierThrows=0, snowHits=0;
  // По одному мячу на пару — геометрия/материал общие, частицы заранее в пуле.
  const ballGeo=new THREE.IcosahedronGeometry(.105,1);
  const flakeGeo=new THREE.OctahedronGeometry(.038);
  const snowMat=new THREE.MeshBasicMaterial({color:0xf4fbff});
  function makeSnowPair(a,b){
    const ball=new THREE.Mesh(ballGeo,snowMat);
    ball.visible=false;scene.add(ball);
    const flakes=Array.from({length:5},()=>{const o=new THREE.Mesh(flakeGeo,snowMat);o.visible=false;scene.add(o);return o;});
    return {a,b,ball,flakes,center:NaN,phase:'idle',age:0,done:false,
      start:new THREE.Vector3(),end:new THREE.Vector3(),tmp:new THREE.Vector3(),landing:new THREE.Vector3()};
  }
  function clearSnow(pair){
    pair.ball.visible=false;for(const f of pair.flakes)f.visible=false;
    pair.phase='idle';pair.age=0;pair.done=false;
  }
  function resetSnow(){
    for(const pair of snowPairs){clearSnow(pair);pair.center=NaN;}
  }
  const stops=props.filter(p=>p.kind==='stop');
  const cast=['schoolgirl','woman','youth','schoolboy','man','girl','woman','elder','man','youth','woman','girl'];   // последние четыре — только при хорошем качестве графики
  const walkSpacing=13, walkSpan=cast.length*walkSpacing;
  for(const [i,kind] of cast.entries()){
    const obj=makePed({kind,anim:'walk',t:Math.random()*2});
    if(!obj)continue;
    obj.userData.person=kind;          // кто идёт — для уличных сценок (cityHumor.js)
    obj.visible=false;
    scene.add(obj);
    const school=kind.startsWith('school');
    const pace=school?1.04+Math.random()*.15:1.08+Math.random()*.42;
    const route={slot:i,side:i%2?-1:1,offset:14+i*walkSpacing,center:0,phase:i*3.71,pace,elapsed:0,allowed:false};
    walkers.push({...route,obj,lateral:school?-.27:0});
    if(school){
      const friend=makePed({kind:kind==='schoolboy'?'schoolgirl':'schoolboy',anim:'walk',t:Math.random()*2});
      if(friend){
        friend.userData.person=kind==='schoolboy'?'schoolgirl':'schoolboy';
        friend.visible=false;scene.add(friend);
        walkers[walkers.length-1].paired=true;
        walkers.push({...route,paired:true,obj:friend,lateral:.43,phase:route.phase+.36});
        snowPairs.push(makeSnowPair(walkers[walkers.length-2],walkers[walkers.length-1]));
      }
    }
  }
  for (const p of walkers) skipHiddenTransforms(p.obj);
  function installEngineer(obj){
    const p=walkers.find(w=>w.slot===4);
    if(!obj || !p || p.engineer)return;
    p.regular=p.obj;p.engineer=obj;
    skipHiddenTransforms(obj);obj.visible=false;scene.add(obj);
    placeWalker(p,p.center);
  }
  function placeWalker(p,center){
    p.center=center;
    const cycle=Math.floor(center/walkSpan);
    if(p.engineer){
      p.obj.visible=false;
      if(dNow===0)p.visits=0;
      p.obj=p.regular;
    }
    p.chat=p.paired && (cycle+p.slot)%2===0;
    p.snowScene=p.paired && ((cycle+p.slot)%3!==1);
    p.watch=!p.paired && (cycle+p.slot)%3===0;
    const side=p.side;
    const x=side>0 ? (avenue.classic ? 6.86 : 6.06) :
      avenue.classic ? -18.55 : avenue.yard ? avenue.yardLeft-2.63 : avenue.left-2.63;
    p.obj.position.set(x+side*p.lateral,CFG.curbHeight,dNow-center);
    p.obj.visible=false;
    p.allowed=!clearFn(side,center,'stroll') && !clearFn(side,center-6,'stroll') &&
      !clearFn(side,center+6,'stroll') && !stops.some(stop=>stop.side===side &&
        stop.obj.visible && Math.abs(dNow-stop.obj.position.z-center)<BAY.end+7);
    if(p.engineer && p.allowed){
      const visit=p.visits||0;p.visits=visit+1;
      if(visit%2===0){
        p.obj=p.engineer;
        p.obj.position.copy(p.regular.position);
        p.busy=visit%4===2;
        p.obj.userData.job=p.busy?'plans':'rush';
        p.obj.rotation.y=p.busy?-.85:0;
        p.travel=-6;
      }
    }
    p.elapsed=1;
  }
  // Те же восемь групп. Паре назначаем одну точку за пределами видимости.
  const centers=new Float64Array(cast.length);
  let lastCenter=0;
  // Толпа за спинами у обычных прохожих: занимает тротуар у домов, в игровую полосу не заходит.
  const crowd=createCrowd(scene);
  const crowdX=side=>side>0 ? (avenue.classic ? 6.95 : 6.35) :
    avenue.classic ? -18.75 : avenue.yard ? avenue.yardLeft-2.85 : avenue.left-2.85;
  crowdX.y=CFG.curbHeight;
  const crowdBlocked=(side,s)=>clearFn(side,s,'stroll') || stops.some(stop=>stop.side===side &&
    stop.obj.visible && Math.abs(dNow-stop.obj.position.z-s)<BAY.end+5);
  function resetWalks(d){
    crowd.reset(d,crowdBlocked);
    resetSnow();
    if(d===0)lastCourierSnow=-Infinity;
    lastCenter=d<1 ? 8+(cast.length-1)*7.5 : d+14+(cast.length-1)*walkSpacing;
    for(const p of walkers){
      centers[p.slot]=d<1 ? 8+p.slot*7.5 : d+p.offset;   // на старте людей больше и они ближе
      placeWalker(p,centers[p.slot]);
    }
  }
  function stroll(dt,quality,runnerX,cheering,boost,running){
    const spacing=8.5-1.5*boost;
    const poseDelay=quality>=2 ? .05 : 0;
    for(const p of walkers){
      if(dNow>p.center+14){
        if(centers[p.slot]<=p.center){
          lastCenter=Math.max(dNow+68,lastCenter+spacing);
          centers[p.slot]=lastCenter;
        }
        placeWalker(p,centers[p.slot]);
      }
      const ahead=p.center-dNow;
      if(!p.allowed || ahead>(quality>=2?46:68) || (quality>=2 && p.slot>=8)){
        p.obj.visible=false;
        continue;
      }
      const interval=ahead>42 ? .14 : ahead>24 ? .10 : ahead>14 ? Math.max(.033,poseDelay) : poseDelay;
      // При разговоре оба остаются на своей стороне тротуара.
      if(p.obj===p.engineer){
        const obj=p.obj;
        if(!p.busy && running)p.travel+=dt*3.25;
        obj.position.z=-ahead+(p.busy?0:p.travel);
        obj.visible=obj.position.z<7;
        p.elapsed+=dt;
        if(obj.visible && p.elapsed>=(p.busy?interval:Math.min(interval,.04))){
          p.elapsed=0;obj.userData.engineer(passengerTime,p.busy);
        }
        continue;
      }
      const ped=p.obj.userData.ped;
      if(snowWinter && running && p.snowScene){
        // Ребята стоят на тротуаре в 2,8 м друг от друга, не выходя на дорогу.
        const partner=p.lateral<0?1:-1, obj=p.obj;
        obj.position.z=-ahead-partner*1.4;
        obj.rotation.y=Math.atan2(partner*p.side*.7,partner*2.8);
        obj.visible=obj.position.z<7;
        p.elapsed+=dt;
        if(obj.visible && p.elapsed>=interval){p.elapsed=0;ped.wait(passengerTime,p.side);}
        continue;
      }
      if((p.chat || p.watch) && ped.greet){
        const obj=p.obj, partner=p.lateral<0?1:-1;
        obj.position.z=-ahead+(p.chat?partner*.26:0);
        obj.visible=obj.position.z<7;
        p.elapsed+=dt;
        if(!obj.visible || p.elapsed<interval)continue;
        p.elapsed=0;
        const dx=runnerX-obj.position.x;
        const near=1-THREE.MathUtils.smoothstep(Math.abs(dx),3,8);
        const wave=THREE.MathUtils.smoothstep(ahead,-3,2)*
          (1-THREE.MathUtils.smoothstep(ahead,10,21))*(cheering?1:near);
        const rest=p.chat?Math.atan2(partner*p.side*.7,-partner*.52):-p.side*.8;
        const target=Math.atan2(dx,Math.max(1,ahead));
        const delta=target-rest;
        const angle=Math.atan2(Math.sin(delta),Math.cos(delta));
        obj.rotation.y=rest+angle*wave*.86;
        ped.greet(passengerTime,angle*wave*.14,wave,partner);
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
      if(!obj.visible || p.elapsed<interval)continue;
      p.elapsed=0;
      const facing=cheering ? Math.sign(runnerX-obj.position.x)*1.45 : -p.side;
      obj.userData.ped.street(passengerTime,p.pace,facing*direction,-obj.position.z);
    }
  }

  function updateSnow(dt,runnerX,runnerY,running){
    if(!snowWinter || !running){resetSnow();return;}
    for(const pair of snowPairs){
      const {a,b,ball,flakes,start,end,tmp,landing}=pair;
      if(a.center!==b.center || !a.allowed || !b.allowed || !a.snowScene ||
        !a.obj.visible || !b.obj.visible){
        clearSnow(pair);pair.center=NaN;continue;
      }
      if(pair.center!==a.center){clearSnow(pair);pair.center=a.center;}
      const ahead=a.center-dNow;
      if(pair.phase==='idle' && !pair.done){
        const cycle=Math.floor(a.center/walkSpan);
        const wantsCourier=(cycle*7+a.slot*3)%5===0 && dNow-lastCourierSnow>145;
        const close=Math.abs(runnerX-a.obj.position.x)<8.5 && runnerY<2;
        const aim=wantsCourier && close;
        if(ahead<= (aim?14:21) && ahead>4){
          pair.actor=cycle%2===0?a:b;
          pair.target=pair.actor===a?b:a;
          pair.courier=aim;pair.phase='windup';pair.age=0;pair.done=true;
          pair.aimX=runnerX;pair.aimY=runnerY+.9;
        }
      }
      if(pair.phase==='idle')continue;
      const actor=pair.actor.obj, target=pair.target.obj, ped=actor.userData.ped;
      if(pair.phase==='windup'){
        pair.age+=dt;
        const x=pair.courier?pair.aimX:target.position.x;
        const z=pair.courier?0:target.position.z;
        actor.rotation.y=Math.atan2(x-actor.position.x,z-actor.position.z);
        ped.snowThrow?.(passengerTime,Math.min(.52,pair.age/.68));
        if(ped.snowHand)ped.snowHand(ball.position);
        else {ball.position.set(-.21,.96,.22);actor.localToWorld(ball.position);}
        ball.visible=true;
        if(pair.age>=.34){
          start.copy(ball.position);pair.launchD=dNow;
          pair.flight=pair.courier?.68:.4;
          pair.phase='flight';pair.age=0;snowThrows++;
          if(pair.courier){courierThrows++;lastCourierSnow=dNow;}
        }
        continue;
      }
      if(pair.phase==='flight'){
        pair.age+=dt;
        const u=Math.min(1,pair.age/pair.flight);
        const x=pair.courier?pair.aimX:target.position.x;
        const z=pair.courier?0:target.position.z;
        end.set(x,pair.courier?pair.aimY:target.position.y+.9,z);
        actor.rotation.y=Math.atan2(x-actor.position.x,z-actor.position.z);
        ped.snowThrow?.(passengerTime,Math.min(1,.52+pair.age/.68));
        tmp.copy(start);tmp.z+=dNow-pair.launchD;
        ball.position.lerpVectors(tmp,end,u);
        ball.position.y+=Math.sin(Math.PI*u)*(pair.courier?.7:.35);
        if(u>=1){
          ball.visible=false;landing.copy(end);pair.hitD=dNow;
          if(pair.courier){
            if(Math.abs(runnerX-pair.aimX)<.52 && Math.abs(runnerY+.9-pair.aimY)<.65)snowHits++;
            else landing.y=CFG.curbHeight+.12;
          }
          pair.phase='burst';pair.age=0;
        }
        continue;
      }
      pair.age+=dt;
      const u=pair.age/.28;
      if(u>=1){for(const f of flakes)f.visible=false;pair.phase='idle';continue;}
      for(let i=0;i<flakes.length;i++){
        const f=flakes[i], phi=i*2.399;
        f.visible=true;f.position.set(landing.x+Math.cos(phi)*u*.36,
          landing.y+Math.sin(Math.PI*u)*.25,landing.z+(dNow-pair.hitD)+Math.sin(phi)*u*.35);
        f.scale.setScalar(1-u*.77);
      }
    }
  }

  // ---------- движение ----------
  let nyTime = 0, passengerTime = 0;
  function update(dt, speed, d = dNow, quality=0, runnerX=0, cheering=false, boost=0, runnerY=0, running=false) {
    passengerTime+=dt;
    if (NEW_YEAR) twinkle(nyTime += dt);
    windTick(passengerTime);setFloraQuality(quality);
    dNow = d;
    showGracia();
    const dz = speed * dt;
    for (const s of scrollers) s.tex.offset.y += dz / s.tile;
    for (const p of props) {
      p.obj.position.z += dz;
      if(p.passengers && p.obj.visible){
        const near=p.obj.position.z>-(quality>=2?56:78) && p.obj.position.z<10;
        if(near!==p.showPassengers){
          p.showPassengers=near;
          for(const passenger of p.passengers)passenger.visible=near;
        }
      }
      // Дальние пассажиры получают позу по абсолютному времени, без замедления шага.
      if(p.showPassengers && p.obj.visible && Math.abs(p.obj.position.z)<55 &&
         (Math.abs(p.obj.position.z)<20 || passengerTime >= (p.nextPose || 0))){
        p.nextPose=passengerTime+(quality>=2 ? .1 : .066);
        for(const child of p.passengers){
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
    if (dz !== 0) { bendWalks(); plant(); }
    stroll(dt,quality,runnerX,cheering,boost,running);
    crowd.update(dt,d,quality,crowdX,crowdBlocked,running);
    updateSnow(dt,runnerX,runnerY,running);
  }
  // новый забег или новая карта зон — пересчитать видимость всех объектов
  function refresh(d, fn = clearFn, districtFn = null, keepBuildings = false) {
    clearFn = fn;
    if (districtFn) districtAt = districtFn;
    dNow = d;
    if(avenue.park && d===0)parkPath.entrance.obj.position.z=-32;
    graciaAllowed=!avenue.yard && [-25,0,25].every(offset=>
      !clearFn(1,graciaS+offset,'building',{from:-25-offset,to:25-offset}));
    showGracia();
    if(!keepBuildings)for(const p of buildingProps)releaseBuilding(p);
    for(const p of buildingProps){
      if(d===0)p.obj.position.z=p.startZ;
      if(keepBuildings)positionBuilding(p);else setBuilding(p);
    }   // дома того района, где окажемся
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
      if(p.garden)positionGarden(p.garden,d-p.obj.position.z);
      if(p.apron)syncStop(p,d-p.obj.position.z);
    }
    bendWalks();
    syncStreetLights();
    resetWalks(d);
    plant();
  }

  // ---------- зима ----------
  const driftMat = new THREE.MeshStandardMaterial({ color: 0xf2f6f9, roughness: 0.95 });
  const drifts = [];
  for (const [x, y] of [[CFG.roadHalf + 0.35, CFG.curbHeight], [-(medL + 0.35), CFG.curbHeight], [-(medR - 0.35), CFG.curbHeight], [-(medR + CFG.farRoad + 0.35), CFG.curbHeight]]) {
    const d = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, len, 6, (drifts.length===0||drifts.length===3)?len:1, false, 0, Math.PI), driftMat);
    d.rotation.x = -Math.PI / 2;
    d.rotation.y = Math.PI / 2;
    d.position.set(x, y - 0.12, NEAR - len / 2);
    d.visible = false;
    scene.add(d);
    if(drifts.length===0||drifts.length===3)bendable(d,x>0?1:-1);
    drifts.push(d);
  }
  function setNight(on,period='day',snow=false) {
    lampStrength=on ? 1 : (period==="sunset" || period==="dawn") ? .42 : 0;
    poolsFX.visible=halosFX.visible=lampStrength>0;
    lampPower=on ? (snow ? 3 : 4.9) : 1.6;if(!lampStrength)lampLight.intensity=0;
    poolsFX.material.opacity=lampStrength*(wet ? .6 : snow ? .2 : .3);
    halosFX.material.opacity=lampStrength*.88;
    roadLED.emissiveIntensity=.35+lampStrength*3;
    walkLED.emissiveIntensity=.35+lampStrength*2.65;
    accent.emissiveIntensity=lampStrength*1.15;
    syncStreetLights();
  }
  let borderSeason;
  function setWinter(on) {
    snowWinter=on;if(!on)resetSnow();
    setPeopleWinter(on);
    if(on!==borderSeason)setBordersWinter(on);
    borderSeason=on;
    const season=weatherState.season;
    litter.season(season);litterPlane.visible=litter.mat.visible;
    // газон: сочный летом, салатовый весной, выгоревший осенью
    const turfTone=on?0xffffff:season==='autumn'?0xffd796:season==='spring'?0xf3ffd2:0xffffff;
    lawn.material.color.setHex(turfTone);medMat.color.setHex(turfTone);
    lawn.material.map=on ? whiteTurf : turf;
    if(avenue.park)parkPath.season(on);
    frontageMat.map=avenue.park ? (on?parkPath.winterGrass:parkPath.grass) : on?frontageSnow:frontageSummer;

    medMat.map = on ? medSnow : medTex;

    drifts.forEach((d,i) => d.visible = on && (avenue.classic || i === 0));
  }

  // The rare cash case originates at an actual visible tall building's roof.
  // Cached bounds already exist from setBuilding; no frame-by-frame mesh traversal.
  function roofSource(at){
    let best=null,score=Infinity;
    for(const p of buildingProps){
      if(!p.obj.visible||!p.current||avenue.classic&&p.side<0)continue;
      const b=p.current,bounds=b.userData.streetBounds?.[p.side];
      if(!bounds)continue;
      const y=b.position.y+bounds.max.y;
      if(y<24)continue;
      const s=dNow-p.obj.position.z-b.position.z;
      const offset=Math.abs(s-at);
      if(offset>17)continue;
      const x=p.obj.position.x+(p.side>0?bounds.min.x:bounds.max.x)-p.side*.55;
      if(offset<score){score=offset;best={x,y,s};}
    }
    return best;
  }

  // В пределах видимости находится максимум одна остановка с каждой стороны.
  function stopsBetween(a,b){
    return BAY.right>=a && BAY.right<=b ? [BAY.right] : [];
  }

  function changeRoad(d) {
    if(avenue.park){
      if(!parkAttached){
        parkAttached=true;
        for(const p of parkProps)scene.add(p.obj);
        props.push(...parkProps);
        scrollers.push(...parkScroll);
      }
      parkPath.entrance.obj.position.z=-32;
    }
    yardParts[0].material.map=avenue.park ? parkPath.path : yardTex;
    alignFrontage();
    positionMasts();
    for (const part of yardParts) part.visible = avenue.yard;
    for (const part of wideParts) part.visible = avenue.wide;
    for (const part of [road, median, farRoad, ...edges]) part.visible = avenue.classic;
    for(const p of props) if(p.kind==='banner' && p.side<0)
      p.obj.position.x=avenue.wide ? avenue.left-4.25 : -(medL+medR)/2;
    for(const p of props) if(p.kind==='tree' && p.side<0 && !p.obj.userData.farRow) {
      p.obj.position.x=avenue.yard ? avenue.yardLeft-CFG.sidewalk+.7 :
        avenue.wide ? avenue.left-4.25 : p.obj.userData.originalX;
    }
    setWinter(medMat.map === medSnow);
    refresh(d,clearFn,null,true);
  }
  const dividers=props.filter(p=>p.kind==='mlamp'||(p.side<0 && !p.obj.userData.farRow && ['tree','street','banner'].includes(p.kind)));
  function medianClear(distance){
    return !dividers.some(p=>p.obj.visible && Math.abs(p.obj.position.z+distance)<.95);
  }
  return { syncBatches: batcher.sync, installEngineer, walkers, traffic, roofSource, medianClear, changeRoad, update, refresh, setRain, setWinter, setNight, syncStreetLights, stopsBetween, get snowHitCount(){return snowHits;}, get snowStats(){return {throws:snowThrows,courier:courierThrows,hits:snowHits,active:snowPairs.filter(p=>p.ball.visible||p.phase==='burst').length}} };
}


