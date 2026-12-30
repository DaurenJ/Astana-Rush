import { skipHiddenTransforms, uploadInstances } from './perf.js';
import { lang } from './i18n.js';
// Трасса: бесконечная генерация препятствий и монет, встречные машины,
// столкновения, сбор монет. Положение вдоль дороги — «s» в метрах от старта
// (как пройденная дистанция игрока). Ближний край препятствия — s, дальний — s + len.
import * as THREE from 'three';
import { CFG, laneX, avenue, BAY, bayOffset, latePressure, lateSpeedBoost, ONCOMING } from './config.js';
import { bake, disposeGeometries } from './bake.js';
import { makeFleetCar, nextCar } from './fleet.js';
import { roll } from './vehicleFx.js';
import { PROPS, MAKERS, makeCar, hasTrucks, makeCoinMesh, makeRidePickup, makeBaursakPickup, makeCashbackPickup, makeWorkZone } from './props.js';
import { NAURYZ, makeKozhePickup, makeKazanPickup } from './festive.js';
import { makeEnergyPickup, makeKumysPickup } from './energy.js';
import { makeRover } from './delivery.js';
import { makeOutfitPickup } from './outfits.js';
import { makeNoteStack, makeLetterTile, suitcaseBody, pickupGlow } from './goods.js';
import { rookie } from './rookie.js';
import { makeAsykPickup, makeAsykRing } from './asyk.js';
import { NEW_YEAR, makeGiftPickup } from './newyear.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (weights) => {
  let t = Math.random() * Object.values(weights).reduce((a, b) => a + b, 0);
  for (const [k, w] of Object.entries(weights)) if ((t -= w) <= 0) return k;
  return Object.keys(weights)[0];
};

// Сложность и скорость от пройденного пути — плавно, без скачков
// Живой старт: первая машина уже через 2 секунды, первые 300 м ряды чаще и полнее,
// дальше поток чуть спокойнее, но плотнее прежнего. Проходы и проверки безопасности те же.
const FIRST_ROW = 28;
const lively = s => rookie.runs < 2 && s < 1500 ? (rookie.runs ? .2 : -.7) :   // новичку просторнее
  1 - .4 * THREE.MathUtils.smoothstep(s, 300, 700) + .4 * THREE.MathUtils.smoothstep(s, 1500, 5000);   // передышка после старта, дальше снова гуще
export const difficulty = s => THREE.MathUtils.smoothstep(s, 140, 3600);
export const speedAt = (s) => CFG.speedStart + (CFG.speedMax - CFG.speedStart) * (1 - Math.exp(-s / CFG.speedRamp)) + lateSpeedBoost(s);

const BLOCKERS = { car: 3, bus: 2 };
const ACTIONS = { barrier: 1.2, cones: 1, boom: 1, gantry: 1, hole: 0.8 };
// на тротуаре свои препятствия: перепрыгнуть (штендер, вазон, скамейка, люк), подкат (леса), обойти (прохожий)
const WALK_OBST = { stand: 0.8, planter: 0.6, bench: 0.8, hatch: 0.7, scaffold: 0.9, walker: 1.1, bins: 1.0, flowerbin: 0.6, meshbox: 0.5 };

// Одинаковое написание в обоих языках. Индекс нужен и для повторных букв.
// Слово по буквам — на языке игрока: иностранцу кириллица ничего не скажет.
const WORDS=lang==='en' ? ['TAXI','PIZZA','ROBOT','METRO','SPORT','LEMON','MUSIC','BREAD','MOVIE','BANANA'] : ['ТОРТ','ТАКСИ','БАНАН','КИНО','РОБОТ','ПИЦЦА','СПОРТ','МЕТРО','МУЗЕЙ','ЛИМОН'];
const makeToken=note=>note?makeNoteStack():makeLetterTile();

// A rare lightweight 3D pickup, stored in the same pool as other bonuses.
function makeSuitcase(){
  const root=new THREE.Group(),spin=new THREE.Group(),lid=new THREE.Group();
  root.add(spin);spin.add(lid);lid.position.set(0,.38,-.37);
  suitcaseBody(spin,lid);
  const halo=new THREE.Mesh(new THREE.RingGeometry(.77,.88,24),new THREE.MeshBasicMaterial({color:0xffd65b,side:THREE.DoubleSide,transparent:true,opacity:.8,depthWrite:false}));
  halo.rotation.x=-Math.PI/2;halo.position.y=.065;halo.visible=false;root.add(halo);
  root.userData.spin=spin;root.userData.lid=lid;root.userData.halo=halo;
  // золотое сияние вокруг чемодана, пока он летит
  { const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),q=x.createRadialGradient(32,32,2,32,32,32);
    q.addColorStop(0,'rgba(255,225,120,.95)');q.addColorStop(.4,'rgba(255,190,60,.45)');q.addColorStop(1,'rgba(255,170,30,0)');x.fillStyle=q;x.fillRect(0,0,64,64);
    const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthWrite:false,transparent:true,fog:false}));glow.scale.setScalar(6.5);glow.renderOrder=-1;root.add(glow);root.userData.glow=glow; }
  return root;
}

export function createTrack(scene) {
  let word='',letterIndex=0,nextLetter=0,nextNote=0;
  function newWord(){
    const choices=WORDS.filter(w=>w!==word);
    word=choices[Math.floor(Math.random()*choices.length)];
    letterIndex=0;
  }
  const pools = {};                 // переиспользуем модели, чтобы не плодить мусор
  const made = {};
  const COLLAPSE = new Set(['car', 'bus', 'truck', 'tow', 'plow','sweeper', 'bins', 'bench', 'planter', 'flowerbin', 'meshbox', 'hatch', 'scaffold', 'barrier', 'cones']);   // цвета не меняются в игре
  const NO_BAKE = new Set(['walker', 'jay', 'exarm', 'bench', 'planter', 'flowerbin']);   // у прохожего качаются руки и ноги
  // блик фары — общий спрайт; на машину два, на время вспышки
  let glowMat = null;
  function addGlow(o) {
    if (!glowMat) {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,240,1)'); gr.addColorStop(0.25, 'rgba(255,250,215,0.85)'); gr.addColorStop(1, 'rgba(255,240,200,0)');
      x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
      glowMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false });
    }
    const bus = o.type === 'bus' || o.type === 'truck', w = bus ? o.p.w : PROPS.car.w, y = bus ? 0.75 : 0.72, z = o.p.len / 2 + 0.1;
    return [-1, 1].map((sx) => {
      const g = new THREE.Sprite(glowMat);
      g.scale.setScalar(bus ? 3.2 : 2.8);
      g.position.set(sx * (w / 2 - 0.32), y, z);
      g.renderOrder = 5;
      o.obj.add(g);
      return g;
    });
  }
  // Дальний вид автобуса и грузовика: только кузов. Тень — от крупных частей, мелочь её не меняет.
  const BIG=new Set(['bus','truck','tow','plow','sweeper']);
  function farParts(type,obj){
    if(!BIG.has(type)||obj.userData.farParts)return obj;
    const parts=[],size=new THREE.Vector3();
    for(const o of obj.children){
      if(!o.isMesh||o.userData.keep)continue;
      o.geometry.computeBoundingBox();o.geometry.boundingBox.getSize(size);
      const area=size.y*size.z, solid=o.material.map&&size.y>1.4;
      if(!solid && !(size.y>1.6&&size.z>2.2))parts.push(o);
      if(o.castShadow && (area<2.5||size.y<.6))o.castShadow=false;
    }
    if(parts.length<obj.children.length)obj.userData.farParts=parts;
    return obj;
  }
  const specialCars=new Set(['wcar','limo','police','govcar']);
  function buildObstacle(type,localTruck=false,model=null,forcedModel=null){
    made[type] = (made[type] || 0) + 1;
    return farParts(type, (forcedModel==='bendy' && bake(MAKERS.bendy(),{collapse:true})) || (type==='rover' && makeRover()) || (model && makeFleetCar(model)) || (forcedModel==='taxi'&&makeCar('taxi')) || (NO_BAKE.has(type) ? MAKERS[type]() : bake(localTruck ? MAKERS.truck(true) : MAKERS[type](), { collapse: COLLAPSE.has(type) })));   // статичное — одним мешем на материал
  }
  // По одной модели в кадре меню. Не добавляем заготовки в сцену.
  // Размеры колонн соответствуют spawnConvoy в events.js.
  const warmQueue=['truck/local','rover','truck','bus','bendy','hatch','plow','sweeper','plow','sweeper','plow','trench',
    'truck','bendy','tow','walker','jay','meshbox','bins','stand','flowerbin','planter','hole','bench','barrier','cones','gantry','scaffold'];
  let warmIndex=0;
  // и бонусы по одному каждого вида: велосипед и чемодан собираются дольше кадра
  const warmPowers=[['bike',()=>makeRidePickup(true)],['scooter',()=>makeRidePickup(false)],['suitcase',makeSuitcase],
    ['baursak',()=>pickupGlow(makeBaursakPickup())],['energy',()=>pickupGlow(makeEnergyPickup())],['kumys',()=>pickupGlow(makeKumysPickup())],['kozhe',()=>pickupGlow(makeKozhePickup())],
    ['cashback',()=>pickupGlow(makeCashbackPickup())],['outfit',()=>pickupGlow(makeOutfitPickup())],['asyk',makeAsykPickup],['asykring',makeAsykRing],
    ['letter',()=>makeToken(false)],['note',()=>makeToken(true)]];
  function warmTraffic(){
    if(warmIndex>=warmQueue.length){
      const next=warmPowers.shift();
      if(next && !powerPool[next[0]].length)powerPool[next[0]].push(next[1]());
      return !!next;                              // false — все заготовки собраны
    }
    const key=warmQueue[warmIndex++];
    const local=key==='truck/local', type=local?'truck':key==='bendy'?'bus':key;
    const pool=pools[key] ||= [];
    const target=key==='plow'?3:key==='sweeper'||key==='truck'||key==='bendy'?2:1;
    if(pool.length>=target)return true;
    const obj=buildObstacle(type,local,null,key==='bendy'?'bendy':null);
    obj.traverse(child=>{
      const geo=child.geometry;
      if(geo && !geo.boundingSphere && !child.isSkinnedMesh)geo.computeBoundingSphere();
    });
    pool.push(obj);
    return true;
  }
  const take = (type,localTruck=false,forcedModel=null) => {
    const model=type==='car'?(forcedModel||nextCar()):specialCars.has(type)?type:null;
    // Одинаковые модели переиспользуются и в потоке, и в манёврах такси.
    const key=localTruck?'truck/local':forcedModel==='bendy'?'bendy':model?'fleet/'+model:type;
    const list = (pools[key] ||= []);
    const o = list.pop() || buildObstacle(type,localTruck,model,forcedModel);
    if(type==='rover'){
      o.name='Crossing courier';
      o.scale.setScalar(1.22);
      o.userData.p={w:1.04,len:1.04,y0:0,y1:.9,act:'jump'};
    }
    if(o.userData.setSeason) o.userData.setSeason(isWinter());
    if (!o.userData.poolKey && o.isGroup) skipHiddenTransforms(o);
    o.userData.poolKey=key;
    o.visible = true;
    o.userData.turnSignal=0;
    scene.add(o);
    return o;
  };
  const give = (type, o) => { for (const c of [...o.children]) if (c.isSprite && c.material === glowMat) c.removeFromParent(); scene.remove(o); if (type !== 'workzone') (pools[o.userData.poolKey || type] ||= []).push(o); else disposeGeometries(o); };   // зона ремонта — одноразовая

  const coinPool = [];
  const COIN_MAX = 400;
  const coinMesh = makeCoinMesh(COIN_MAX);
  coinMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(coinMesh);
  let obstacles = [], coins = [], reserved = [];
  let guideLane=null;
  let nextFar=54,farOpen=-5;
  let nextRow = 0, coinsTaken = 0, time = 0, lastPass = null, lastRowS = -1e9;
  let quiet = false, magnetT = 0, magnetY = 1;
  const busStops = [];                              // остановки, где стоит автобус — для звука дверей
  let powers = [], nextPower = 0, nextBaursak = 0, nextEnergy = 0, nextCash = 0, nextOutfit = 0, nextGift = 0, nextAsyk = 90, wantRing = false, toyAt = () => false;  // самокаты, бауырсаки и NOMAD ENERGY на трассе
  let blueScooter=false, nextBike=true, nextKumys=true;
  let nextRover=230,nextJay=140,firstMerge=true,nextTaxi=85,nextSuitcase=0,dropAt=null,lastDrop=null;
  let roofSource=()=>null;
  const powerPool = { letter:[], note:[], suitcase:[], bike: [], scooter: [], baursak: [], energy: [], kumys: [], kozhe: [], cashback: [], outfit: [], gift: [], asyk: [], asykring: [] };
  let convoy = null;                                // окно, где едет свадебный кортеж (полосы 0 и 1 заняты)
  let roofRun = null, nextRoofRun = 0;              // эвакуатор-трамплин и колонна автобусов: по крышам

  function clearRows() {
    for (const o of obstacles) give(o.type, o.obj);
    for (const c of coins) { coinPool.push(c.obj); }
    for (const p of powers) { scene.remove(p.obj); powerPool[p.type].push(p.obj); }
    obstacles = []; coins = []; reserved = []; powers = []; convoy = null; roofRun = null; stopWin = null; lastStopBus = -1e9; servedLeft=-Infinity; busStops.length = 0;
    guideLane=null;firstMerge=true;
    jam = works = lastPass = null;
    lastRowS = -1e9;
  }
  // второй шанс: убрать всё, что стоит и едет рядом с упавшим курьером
  function clearAhead(from, to) {
    const keep = [];
    for (const o of obstacles) if (o.s < to && o.s + o.p.len > from) give(o.type, o.obj); else keep.push(o);
    obstacles.length = 0; obstacles.push(...keep);
  }
  // шлагбаум железнодорожного переезда: стрелу рисует railway.js, здесь только столкновение
  function addGate(lane, s, p) { const o = { type: 'railgate', lane, x: laneX(lane, s), s, v: 0, obj: new THREE.Object3D(), p }; obstacles.push(o); return o; }
  // убрать едущие машины с отрезка дороги, если они дальше from2 метров
  function clearVehicles(from, to, beyond) {
    for (let i = obstacles.length - 1; i >= 0; i--) { const o = obstacles[i]; if ((o.v || o.k) && o.type !== 'railgate' && o.s > beyond && o.s + o.p.len > from && o.s < to) { give(o.type, o.obj); obstacles.splice(i, 1); } }
  }
  function changeRoad(d) {
    clearRows();
    nextFar=d+54;farOpen=-5;
    nextRow = d + (d < 1 ? FIRST_ROW : 50);
    nextWorks = Math.max(nextWorks, d + 120);
    nextJam = Math.max(nextJam, d + 210);
    nextRoofRun = Math.max(nextRoofRun, d + 90);
  }
  function reset() {
    clearRows();nextRover=rnd(200,430);nextJay=rnd(120,165);nextTaxi=rnd(85,170);nextSuitcase=rnd(1350,2600);lastDrop=null;
    jam = null; nextJam = rnd(900, 1400);
    newWord();nextLetter=65;nextNote=rnd(240,440);
    nextFar=30;farOpen=-5;
    nextRail=0;lastGate=0;nextAsyk=90;wantRing=false;
    works = null; nextWorks = rnd(255, 305); nextRoofRun = rnd(350, 550);
    nextKumys = Math.random() < .5;
    nextRow = FIRST_ROW; lastPass = null; lastRowS = -1e9; coinsTaken = 0; nextPower = rnd(140, 210); nextBaursak = rnd(380, 560); nextEnergy = rnd(450, 700); nextCash = rnd(300, 500); magnetT = 0; nextOutfit = rnd(220, 380); nextGift = rnd(60, 95);
  }

  const isReserved = (lane, s) => reserved.some((r) => r.lane === lane && s >= r.from && s <= r.to);
  // участок у точки доставки — без препятствий (курьер там замедляется)
  let deliveryNear = () => false;               // задаёт main: где прилавки
  let railEnd=()=>0, prepareTrain=()=>{}, nextRail=0;
  let underLrt = () => false;                    // задаёт main: где эстакада LRT
  let stopsBetween = () => [];                   // задаёт main: где остановки справа
  let lastStopBus = -1e9, servedLeft=-Infinity, stopWin = null;
  let jam = null, nextJam = 0;                      // час пик: пробка во всех полосах
  let gateBetween = () => null, lastGate = 0;       // задаёт main: где арка через проспект
  let works = null, nextWorks = 0, isWinter = () => false;   // летний ремонт дорог
  const inDelivery = (s, before = CFG.deliveryRoadClear) => deliveryNear(s, before, CFG.deliveryClearAfter);

  // stop — автобус к остановке (всегда автобус); иначе изредка вместо автобуса спецмашина
  function addObstacle(type, lane, s, oncoming = 0, stop = false, forcedModel=null) {
    if (type === 'bus' && !stop && forcedModel!=='bendy' && hasTrucks() && Math.random() < 0.3) type = 'truck';
    const obj = take(type,type==='truck' && s<230,forcedModel);
    obj.rotation.y = type === 'bus' || type === 'car' || type === 'truck' ? (oncoming ? 0 : Math.PI) : 0;
    if (obj.userData.setStopped) { obj.userData.setStopped(false); obj.userData.arriving = false; }   // из пула — двери закрыты
    if(obj.userData.fleet && (type==='wcar' || type==='limo')) obj.rotation.y=Math.PI;
    if(obj.userData.vehicle) roll(obj,0);
    const o = { type, lane, x: laneX(lane,s), s, v: oncoming, obj, p: obj.userData.p || PROPS[type] };
    if(obj.userData.fleet && obj.rotation.y===0) {
      // Встречный транспорт обращён к курьеру капотом.
      const {len,top}=o.p;
      o.p={...o.p,top:top.map(([a,b,h])=>[len-b,len-a,h]).reverse()};
    }
    obstacles.push(o);
    return o;
  }

  // Solve the entire relative-motion interval before spawning, not just the
  // starting gap. This also accounts for cars completing a lane change.
  function lateCorridorClear(lane,start,k,len,d,pace,maxTravel=Infinity){
    const exit=Math.min(maxTravel,(start-d+len+18)/Math.max(.1,1+k));
    for(const o of obstacles){
      if(o.lane!==lane && o.rover?.source!==lane && !o.jay?.lanes.includes(lane) && o.merge?.source!==lane && (o.taxiWeave?.done||o.taxiWeave?.source!==lane))continue;
      if(o.s+o.p.len<d-18)continue;
      const ok=o.k||((o.v||0)/Math.max(1,pace));
      // Buses that brake, and independently paced convoys, may slow down.
      const check=otherK=>{
        const end=Math.min(exit,(o.s-d+o.p.len+18)/Math.max(.1,1+otherK));
        if(end<0)return false;
        const gap=o.s-start,finish=gap+(k-otherK)*end;
        return Math.min(gap,finish)<len+2.5 && Math.max(gap,finish)>-o.p.len-2.5;
      };
      if(check(ok) || (o.stopAt!==undefined || o.v&&!o.k) && check(0))return false;
    }
    for(const p of powers){
      if(p.type!=='suitcase'||p.taken||p.lane!==lane)continue;
      const gap=p.s-start,finish=gap+k*exit;
      if(Math.min(gap,finish)<len+2 && Math.max(gap,finish)>-2)return false;
    }
    return true;
  }
  function lateVehicle(type,lane,meet,d,k,pace,model=null){
    const start=meet+k*(meet-d),len=PROPS[model==='bendy'?'bendy':type].len;
    if(!lateCorridorClear(lane,start,k,len,d,pace))return null;
    const o=addObstacle(type,lane,start,k>0?k*pace:0,false,model);
    o.k=k;o.lateTraffic=true;
    if(k>0){
      if(meet>=ONCOMING){o.lateOncoming=true;o.meet=meet;}
      // Existing guide/roof coins must not lead straight through the new car.
      dropCoins(lane,meet-2,start+o.p.len+3);
      // On the classic main carriageway the events/roadworks use reservations.
      if(avenue.classic && lane>=-1 && lane<=1)
        reserved.push({lane,from:meet-2,to:start+o.p.len+6});
      if(Math.random()<.6)o.flash={t:-1,at:rnd(28,42)};
    }
    return o;
  }
  const isCobalt=model=>model==='taxi'||model==='cobalt';
  // Select the model before planning the trajectory. Keep the encounter at
  // meet, trying a second safe speed when a faster vehicle would catch a leader.
  function movingVehicle(type,lane,meet,d,front,pace){
    // перед аркой встречных нет: они проехали бы сквозь препятствия под сводом
    const gate=front && avenue.classic ? gateBetween(meet-5,meet+140) : null;
    if(gate!==null && gate>lastGate)front=false;
    if(front && meet>=ONCOMING && type==='bus')type='car';
    // гармошка — навстречу где угодно, попутно только на проспекте: там ряд ждёт, пока она проедет
    const model=type==='car'?nextCar():type==='bus'&&(front||avenue.classic)&&Math.random()<(avenue.classic?.5:.3)?'bendy':null;
    const fast=isCobalt(model), heavy=type==='bus';
    const k=front ? (fast?rnd(1.3,1.7):heavy?rnd(.6,.85):rnd(.85,1.35))
      : -(fast?rnd(.52,.68):heavy?rnd(.19,.32):rnd(.26,.49));
    const scale=avenue.yard ? .78 : 1;
    // A fast follower must still enter in the distance, outside the dodge zone.
    const planned=front?k*scale:Math.max(k*scale,38/Math.max(38,meet-d)-1);
    return lateVehicle(type,lane,meet,d,planned,pace,model) ||
      lateVehicle(type,lane,meet,d,(front ? .9 : fast ? -.43 : heavy ? -.25 : -.34)*scale,pace,model);
  }
  const taxiReserved=(lane,s)=>reserved.some(r=>r.taxi&&r.lane===lane&&s>=r.from&&s<=r.to);
  const taxiActive=()=>obstacles.some(o=>o.taxiWeave&&!o.taxiWeave.done);
  const protectedMotion=()=>taxiActive()||powers.some(p=>p.type==='suitcase'&&!p.taken);
  // Impatient Cobalt taxi: two or four fast lane changes, then back to its
  // final lane. Keep a readable route around it, including in narrow yards.
  function tryTaxi(s,d,pace){
    if(s<nextTaxi || s-d<81 || inDelivery(s,95) || inDelivery(s-40,65) ||
       convoy || roofRun&&s<roofRun.to+35 || works&&s<works.to+35 ||
       jam&&s<jam.to+35)return false;
    const lanes=avenue.yard?[0,1]:avenue.wide?[-2,-1,0,1]:[-1,0,1];
    const nearStop=avenue.classic&&stopsBetween(s-45,s+25).length>0;
    const candidates=lanes.flatMap(lane=>lanes.filter(source=>Math.abs(source-lane)===1)
      .map(source=>({lane,source})));
    // Try a random adjacent pair; both swept corridors must be clear.
    const shift=Math.floor(Math.random()*candidates.length);
    for(let i=0;i<candidates.length;i++){
      const {lane,source}=candidates[(i+shift)%candidates.length];
      if(nearStop&&(lane===1||source===1))continue;
      if(taxiReserved(lane,s)||taxiReserved(source,s)||isReserved(lane,s)||isReserved(source,s))continue;
      const k=-Math.min(rnd(.53,.66),1-46/(s-d)),start=s+k*(s-d),len=PROPS.car.len,finishAhead=avenue.yard?29:d<6000?23:19;
      const weaveTravel=(start-d-finishAhead)/Math.max(.1,1+k);
      if(!lateCorridorClear(lane,start,k,len,d,pace)||!lateCorridorClear(source,start,k,len,d,pace,weaveTravel))continue;
      const other=lanes.filter(l=>l!==lane&&l!==source);
      const open=other.length?other.reduce((a,b)=>Math.abs(b-(guideLane??0))<Math.abs(a-(guideLane??0))?b:a):source;
      const taxi=addObstacle('car',lane,start,0,false,'taxi');
      taxi.k=k;taxi.taxiWeave={source,base:laneX(lane),dx:laneX(source)-laneX(lane),startAhead:Math.min(116,start-d-2),finishAhead,legs:start-d-finishAhead>43 && Math.random()<.68?4:2,signal:Math.random()<.3,done:false,meet:s};
      for(const l of [lane,source])reserved.push({lane:l,from:start-5,to:s+len+6,taxi:true});
      // Guide points to the free lane, never into the weaving corridor.
      if(avenue.classic){lastPass=lanes.filter(l=>l!==lane).map(l=>l+1);lastRowS=s;}
      else guideLane=open;
      for(let j=-2;j<=2;j++)addCoinRaw(open,s+j*2,.88);
      nextTaxi=s+rnd(85,150);
      return true;
    }
    return false;
  }
  function updateTaxi(o,ahead){
    const w=o.taxiWeave;if(!w||w.done)return;
    const u=THREE.MathUtils.clamp((w.startAhead-ahead)/(w.startAhead-w.finishAhead),0,1);
    const leg=Math.min(w.legs-1,Math.floor(u*w.legs));
    const phase=u*w.legs-leg,outward=leg%2===0;
    const eased=THREE.MathUtils.smoothstep(phase,0,1),f=outward?eased:1-eased;
    const dir=Math.sign(w.dx)*(outward?1:-1);
    o.x=w.base+w.dx*f;
    o.obj.rotation.y=Math.PI-dir*.30*Math.sin(phase*Math.PI);
    o.obj.userData.turnSignal=w.signal&&u>0&&u<1&&time%.52<.33?-dir:0;
    if(u>=1){w.done=true;o.x=w.base;o.obj.rotation.y=Math.PI;o.obj.userData.turnSignal=0;}
  }
  function wideFlow(lane,s){
    if(lane<0)return 1;
    // One of the two normally forward lanes changes direction on long runs.
    // The segment changes naturally, but only if the corridor is clear.
    return s>=ONCOMING&&lane===Math.floor((s-ONCOMING)/900)%2 ? 1:-1;
  }

  // монеты в полосе, по которой проедет машина, убираем
  function dropCoins(lane, from, to) {
    coins = coins.filter((c) => {
      if (c.lane === lane && c.s > from && c.s < to && !c.taken) { coinPool.push(c.obj); return false; }
      return true;
    });
  }

  function addCoin(lane, s, y) {
    if (isReserved(lane, s)) return;
    addCoinRaw(lane, s, y);
  }
  function addCoinRaw(lane, s, y) {
    const obj = coinPool.pop() || new THREE.Object3D();   // монета — только матрица для инстанс-меша
    obj.scale.setScalar(1);
    coins.push({ lane, x: laneX(lane,s), s, y: y + (lane === 2 || lane === avenue.leftWalk || (avenue.classic && (lane===-2 || lane===-3)) ? CFG.curbHeight : 0), obj, taken: 0 });
  }

  // Один ряд препятствий на позиции s. Гарантия: хотя бы одна полоса без
  // машины/автобуса (её можно пройти, максимум прыжком или подкатом).
  function rewards(s, open) {
    if (rookie.level(s) === 0) return;                    // самый первый забег: только монеты
    // самокат — перед рядом в свободной полосе (предыдущий ряд кончился ≥12 м назад)
    if (s >= nextPower && !inDelivery(s - 6, CFG.deliveryClearBefore)) {
      const lane = !isReserved(open - 1, s - 6) ? open - 1 : 2;
      const type=nextBike?'bike':'scooter';
      const obj=powerPool[type].pop() || makeRidePickup(nextBike);
      if(!nextBike){
        obj.userData.spin.userData.setBlue(blueScooter);
        blueScooter=!blueScooter;
      }
      nextBike=!nextBike;
      scene.add(obj);
      powers.push({ type, lane, x: laneX(lane,s-6), s: s - 6, obj, taken: false });
      nextPower = s + rnd(650, 1100);
    } else if (s >= nextBaursak && !inDelivery(s - 6, CFG.deliveryClearBefore)) {
      // тарелка бауырсаков: чаще на тротуаре, иначе в открытой полосе
      const lane = Math.random() < 0.5 && !isReserved(2, s - 6) ? 2 : (!isReserved(open - 1, s - 6) ? open - 1 : 2);
      const obj = powerPool.baursak.pop() || pickupGlow(makeBaursakPickup());
      scene.add(obj);
      powers.push({ type: 'baursak', lane, x: laneX(lane,s-6), s: s - 6, obj, taken: false });
      nextBaursak = s + rnd(480, 800);
    } else if (s >= nextEnergy && !inDelivery(s - 6, CFG.deliveryClearBefore)) {
      // банка NOMAD ENERGY — на одной из трёх дорожек проезжей части, в свободной от машин
      const free = [open - 1, -1, 0, 1].filter((l) => !isReserved(l, s - 6));
      if (free.length) {
        const lane = free[0];
        // Чередуем напитки в существующих энергетических слотах. Частота
        // высоких прыжков не растёт, а специальных бонусов на LRT не касаемся.
        const type = nextKumys ? (NAURYZ ? 'kozhe' : 'kumys') : 'energy';
        const obj = powerPool[type].pop() || (type === 'kozhe' ? pickupGlow(makeKozhePickup()) : nextKumys ? pickupGlow(makeKumysPickup()) : pickupGlow(makeEnergyPickup()));
        nextKumys = !nextKumys;
        scene.add(obj);
        powers.push({ type, lane, x: laneX(lane,s-6), s: s - 6, obj, taken: false });
      }
      nextEnergy = s + rnd(700, 1150);
    } else if (s >= nextCash && !inDelivery(s - 6, CFG.deliveryClearBefore)) {
      // карточка «Кэшбэк» — в свободной полосе проезжей части
      const free = [open - 1, 0, -1, 1].filter((l) => !isReserved(l, s - 6));
      if (free.length) {
        const obj = powerPool.cashback.pop() || pickupGlow(makeCashbackPickup());
        scene.add(obj);
        powers.push({ type: 'cashback', lane: free[0], x: laneX(free[0],s-6), s: s - 6, obj, taken: false });
      }
      nextCash = s + rnd(600, 1000);
    } else if (s >= nextOutfit && !inDelivery(s - 6, CFG.deliveryClearBefore)) {
      // футболка (как в GTA Vice City) — смена одежды на бегу
      const free = [open - 1, 0, 1, -1].filter((l) => !isReserved(l, s - 6));
      if (free.length) {
        const obj = powerPool.outfit.pop() || pickupGlow(makeOutfitPickup());
        obj.userData.tint.color.setHSL(Math.random(), 0.75, 0.55);
        scene.add(obj);
        powers.push({ type: 'outfit', lane: free[0], x: laneX(free[0],s-6), s: s - 6, obj, taken: false });
      }
      nextOutfit = s + rnd(800, 1300);
    } else if ((NEW_YEAR || NAURYZ) && s >= nextGift && !inDelivery(s - 6, CFG.deliveryClearBefore)) {
      // Жаңа жыл: подарок — чаще на тротуаре или в свободной полосе
      const free = [2, open - 1, 0, 1, -1].filter((l) => !isReserved(l, s - 6));
      if (free.length) {
        const lane = free[Math.random() < 0.5 ? 0 : Math.min(1, free.length - 1)];
        const obj = powerPool.gift.pop() || (NEW_YEAR ? pickupGlow(makeGiftPickup()) : pickupGlow(makeKazanPickup()));
        scene.add(obj);
        powers.push({ type: 'gift', lane, x: laneX(lane,s-6), s: s - 6, obj, taken: false });
      }
      nextGift = s + rnd(320, 560);
    }
    // Маршрут уже выбрал проходимую полосу. Пропущенную букву повторяем.
    const at=s-7,lane=open-1;
    if(inDelivery(at,CFG.deliveryClearBefore) || isReserved(lane,at) ||
       powers.some(p=>Math.abs(at-p.s)<9) ||
       obstacles.some(o=>o.lane===lane && !o.k && o.s<at+2 && o.s+o.p.len>at-2))return;
    if(rookie.level(at)<2)return;
    if(at>=nextAsyk || wantRing){
      // асық; после третьего — круг для броска в свободной полосе
      const type=wantRing?'asykring':'asyk';
      if(wantRing && inDelivery(at,130))return;
      const obj=powerPool[type].pop() || (wantRing?makeAsykRing():makeAsykPickup());
      obj.userData.reset?.();scene.add(obj);
      powers.push({type,lane,x:laneX(lane,at),s:at,obj,taken:false});
      wantRing=false;nextAsyk=at+rnd(95,165);
      return;
    }
    const note=at>=nextNote;
    if(!note && (at<nextLetter || powers.some(p=>p.type==='letter'&&!p.taken)))return;
    const type=note?'note':'letter',obj=powerPool[type].pop() || makeToken(note);
    const roll=Math.random();
    const value=note?(roll<.65?500:roll<.93?1000:2000):word[letterIndex];
    obj.userData.print(value);
    scene.add(obj);
    powers.push({type,lane,x:laneX(lane,at),s:at,obj,value,taken:false});
    if(note)nextNote=at+rnd(820,1450);
    else nextLetter=at+85;

  }

  function trySuitcase(s,lane,d,pace){
    const at=s-8;
    const home=dropAt?.(at), atlant=home && home.key!==lastDrop && home.s-at>-14 && home.s-at<86;   // у ЖК «Атлант» — всегда
    if(!atlant&&(avenue.yard||at<nextSuitcase)||at-d<(atlant?60:79)||inDelivery(at,atlant?30:115)||
       convoy&&!(atlant&&lane===convoy.open)||roofRun&&s<roofRun.to+30||works&&s<works.to+30||jam&&s<jam.to+30||
       isReserved(lane,at)||powers.some(p=>!p.taken&&Math.abs(p.s-at)<8)||
       !lateCorridorClear(lane,at,0,2,d,pace))return;
    const roof=atlant ? home : roofSource(at);
    if(!roof)return;
    const obj=powerPool.suitcase.pop()||makeSuitcase();
    obj.userData.lid.rotation.x=0;
    scene.add(obj);
    if(atlant)lastDrop=home.key;
    const value=(atlant?[20000,25000,30000]:[10000,15000,20000])[Math.floor(Math.random()*3)];
    powers.push({type:'suitcase',lane,x:laneX(lane,at),s:at,obj,value,taken:false,
      roof,atlant:!!atlant,startD:atlant?Math.max(d,at-112):d,landD:at-(atlant?26:34),landed:false});
    reserved.push({lane,from:at-3,to:at+3});
    nextSuitcase=Math.max(nextSuitcase,at+rnd(3300,5100));
  }

  // У ЖК «Атлант» ищем свободное место сами, не дожидаясь очередного ряда машин.
  let dropTry=0;
  function atlantDrop(d,pace){
    if(!dropAt||d<dropTry&&dropTry-d<20)return;
    dropTry=d+4;
    const home=dropAt(d+84);
    if(!home||home.key===lastDrop)return;
    const lanes=(avenue.yard?[0,1]:[1,0,-1]).sort(()=>Math.random()-.5);
    for(let at=home.s-28;at>=home.s-84;at-=4)
      if(at-d>=62&&at-d<135)for(const lane of lanes){trySuitcase(at+8,lane,d,pace);if(home.key===lastDrop)return;}
  }
  function animateSuitcase(p,d){
    const u=THREE.MathUtils.clamp((d-p.startD)/Math.max(1,p.landD-p.startD),0,1);
    const glide=THREE.MathUtils.smoothstep(u,0,1);
    const bounce=Math.max(0,1-(d-p.landD)/5);
    p.landed=u>=1;
    const x=THREE.MathUtils.lerp(p.roof.x,p.x,glide);
    const y=p.landed ? Math.abs(Math.sin(bounce*2*Math.PI))*.28*bounce : p.roof.y*(1-u*u);
    const s=THREE.MathUtils.lerp(p.roof.s,p.s,glide);
    p.obj.position.set(x,y,d-s);
    const spin=p.obj.userData.spin;
    spin.position.y=.04;
    spin.rotation.set(p.landed?0:u*4*Math.PI, p.landed?Math.sin(time*2)*.3:u*3*Math.PI, p.landed?0:Math.sin(u*Math.PI)*.55);
    p.obj.userData.lid.rotation.x=p.landed?-1.48*THREE.MathUtils.smoothstep(d-p.landD,0,4):0;
    const halo=p.obj.userData.halo;halo.visible=p.landed;halo.scale.setScalar(1+.06*Math.sin(time*5));
    spin.scale.setScalar(p.landed?1.25:THREE.MathUtils.lerp(3,1.25,u));                 // в полёте крупнее, чтобы его было видно издалека
    if(p.obj.userData.glow)p.obj.userData.glow.visible=!p.landed;
  }

  // Ведущая дорожка из монет: между рядами достаточно одного свайпа.
  function nextGuide(min,max){
    if(guideLane===null)guideLane=THREE.MathUtils.clamp(0,min,max);
    else if(Math.random()<.58){
      if(guideLane===min)guideLane++;
      else if(guideLane===max)guideLane--;
      else guideLane+=Math.random()<.5?-1:1;
    }
    return guideLane;
  }
  function strolling(lane,s,d,pace){
    // Место встречи остаётся у запланированного ряда даже при ускорении курьера.
    const speed=rnd(1.04,1.55)*(Math.random()<.32 ? -1 : 1);
    const k=speed/pace, start=s+k*(s-d);
    const walker=addObstacle('walker',lane,start,speed);
    walker.k=k;
    walker.obj.rotation.y=speed<0 ? Math.PI : 0;
    reserved.push({lane,from:Math.min(start,s)-2,to:Math.max(start,s)+3});
  }
  function sidewalkRow(s,lane,blocked,d,pace){
    if(lane===2 && toyAt(s)){                  // той: дорожка свободна, только монеты
      for(let j=0;j<3;j++)addCoin(lane,s+j*2,.88);
      return;
    }
    if(lane!==-7 && bayOffset(lane===2?1:-1,s)>0){
      for(let i=-2;i<=2;i++)addCoin(lane,s+2*i,.88);
      return;
    }
    const k=difficulty(s);
    if(!inDelivery(s,CFG.deliveryClearBefore) && Math.random()<.43+.18*k+.15*latePressure(s)+.2*lively(s)){
      let kind=avenue.yard ? pick({bench:1,walker:2,planter:1,bins:1,hatch:1}) : pick(WALK_OBST);
      // Оставляем обход к дороге у прохожих и высоких препятствий.
      if(blocked && (kind==='walker'||kind==='meshbox'||kind==='scaffold'))kind='hatch';
      if(kind==='walker')strolling(lane,s,d,pace);
      else addObstacle(kind,lane,s);
    }else if(!inDelivery(s,CFG.deliveryClearBefore)){
      for(let j=0;j<3;j++)addCoin(lane,s+j*2,.88);
    }
  }
  function guideCoins(s,open,d,pace){
    rewards(s,open+1);
    trySuitcase(s,open,d,pace);
    for(let j=-2;j<=2;j++)addCoin(open,s+j*2,.88);
  }
  let traffic=0;
  // Cross a single lane, then stop. The destination is fixed well before
  // the encounter so the robot never chases a player dodging to the side.
  function tryRover(s,d,pace,px){
    if(s<nextRover || s-d<70 || inDelivery(s,135) || convoy || taxiActive() ||
       (roofRun && s<roofRun.to+28) || (works && s<works.to+28) ||
       (jam && s<jam.to+28) || (avenue.classic && stopsBetween(s-22,s+22).length))return false;
    const lanes=avenue.yard?[0,1]:avenue.wide?[-2,-1,0,1]:[-1,0,1];
    const clear=l=>!reserved.some(r=>r.lane===l && r.from<s+8 && r.to>s-8) &&
      lateCorridorClear(l,s,0,1.04,d,pace);
    const targets=lanes.filter(clear).sort((a,b)=>Math.abs(laneX(a)-px)-Math.abs(laneX(b)-px));
    const lane=targets[0],source=targets.find(l=>Math.abs(l-lane)===1);
    if(source===undefined)return false;
    const o=addObstacle('rover',lane,s);
    o.x=laneX(source);
    o.rover={source,from:o.x,to:laneX(lane),finish:Math.max(16,pace*1.04),span:Math.max(21,pace*1.25)};
    o.obj.rotation.y=Math.sign(lane-source)*Math.PI/2;
    for(const l of [source,lane]){
      reserved.push({lane:l,from:s-7,to:s+7});
      dropCoins(l,s-7,s+7);
    }
    for(let j=-2;j<=2;j++)addCoinRaw(source,s+j*2,.9);
    guideLane=source;
    if(avenue.classic){lastPass=[source+1];lastRowS=s;}
    nextRover=s+rnd(460,790);
    return true;
  }

  // Пешеход с тротуара выбегает на дорогу и застывает в одной полосе. Место известно заранее,
  // за секунду до встречи он уже стоит; полосы на его пути и полоса для объезда проверены.
  function tryJay(s,d,pace,px){
    if(s<nextJay || avenue.park || s-d<78 || inDelivery(s,135) || convoy || taxiActive() || bayOffset(1,s)>0 ||
       (roofRun && s<roofRun.to+28) || (works && s<works.to+28) || toyAt(s) ||
       (jam && s<jam.to+28) || stopsBetween(s-24,s+24).length)return false;
    const clear=l=>!reserved.some(r=>r.lane===l && r.from<s+8 && r.to>s-8) && lateCorridorClear(l,s,0,.9,d,pace);
    const min=avenue.yard?0:-1, path=[], spots=[];
    for(let l=1;l>=min && clear(l);l--){
      path.push(l);
      const guide=l<1 ? l+1 : l-1;
      if(l<1 || clear(guide))spots.push({lane:l,guide,lanes:[...path]});
    }
    if(!spots.length)return false;
    spots.sort((a,b)=>Math.abs(laneX(a.lane)-px)-Math.abs(laneX(b.lane)-px));
    const spot=spots[Math.random()<.65 ? 0 : (Math.random()*spots.length)|0];
    const o=addObstacle('jay',spot.lane,s), from=CFG.roadHalf+.75, to=laneX(spot.lane);
    o.x=from;
    o.jay={lanes:spot.lanes,from,to,finish:Math.max(16,pace*1.02),span:THREE.MathUtils.clamp((from-to)/3.7*pace,14,50),run:0};
    for(const l of new Set([...spot.lanes,spot.guide])){
      reserved.push({lane:l,from:s-7,to:s+7});
      dropCoins(l,s-7,s+7);
    }
    for(let j=-2;j<=2;j++)addCoinRaw(spot.guide,s+j*2,.9);
    guideLane=spot.guide;
    if(avenue.classic){lastPass=[spot.guide+1];lastRowS=s;}
    nextJay=s+rnd(360,680);
    return true;
  }
  function updateJay(o,ahead,dt){
    const r=o.jay, ped=o.obj.userData.ped, u=THREE.MathUtils.clamp((r.finish+r.span-ahead)/r.span,0,1);
    const x=r.from+(r.to-r.from)*(1-(1-u)**1.35), step=Math.abs(x-o.x);
    o.x=x; r.run+=step; r.stop=u>=1 ? (r.stop||0)+dt : 0;
    const turn=THREE.MathUtils.smoothstep(u,.86,1), body=o.obj.children[0];
    o.obj.rotation.y=-Math.PI/2*(1-turn);              // бежит поперёк, в конце оборачивается к курьеру
    if(body)body.rotation.x=u>0 && u<1 ? .2*(1-turn) : 0;
    const cry=o.obj.userData.cry;
    if(cry)cry.visible=u>0 && ahead>5 && ahead<60;
    if(!ped)return;
    if(u>=1 && ped.greet)ped.greet(time,0,Math.min(1,r.stop*5),0);
    else ped.street(u>0 ? r.run*.62 : time,u>0 ? 1 : 0,0,30);
  }

  function parkRow(s,d,pace){
    // Keep one central path open and make the coin line follow it.
    const open=nextGuide(0,1),other=1-open;
    const object=pick({bench:3,planter:2,flowerbin:1,walker:3});
    if(object==='walker')strolling(other,s,d,pace);
    else addObstacle(object,other,s);
    for(const lane of [-1,2]){
      if(Math.random()<.43+.19*difficulty(s))addObstacle(Math.random()<.5?'bench':'planter',lane,s);
      else for(let i=-1;i<=1;i++)addCoin(lane,s+i*2,.88);
    }
    guideCoins(s,open,d,pace);
  }
  function yardRow(s,d,pace){
    const first=obstacles.length,open=nextGuide(0,1),blocked=1-open;
    if(taxiReserved(blocked,s)||isReserved(blocked,s)){
      // A weaving taxi or rare pickup already uses this corridor.
    }else if(s>=ONCOMING){
      if(!movingVehicle('car',blocked,s,d,true,pace))lateVehicle('cones',blocked,s,d,0,pace);
    }else if(blocked===0 || Math.random()<.84+.16*traffic){
      movingVehicle('car',blocked,s,d,blocked===0,pace);
    }else lateVehicle('cones',blocked,s,d,0,pace);
    tailgate(first,d,pace);
    sidewalkRow(s,-1,blocked===0,d,pace);
    sidewalkRow(s,2,blocked===1,d,pace);
    guideCoins(s,open,d,pace);
  }
  // На широких улицах автобусы у павильонов стоят носом по ходу потока.

  function wideBuses(d){
    for(const side of [-1,1]){
      const stop=side>0?BAY.right:BAY.left;
      if(stop-d>CFG.viewDistance || stop<d+25 || stop===(side>0?lastStopBus:servedLeft))continue;
      if(side>0)lastStopBus=stop;
      busStops.push(stop); if(busStops.length>8)busStops.shift();
      else servedLeft=stop;
      if(Math.random()>.62)continue;
      const bus=addObstacle('bus',side>0?1:-2,stop-(side>0?8:3),0,true);
      bus.x=(side>0?CFG.roadHalf:avenue.left)+side*BAY.width/2;
      bus.obj.rotation.y=side>0?Math.PI:0;
      bus.obj.userData.setStopped(true);
    }
  }
  // lane — полоса встречи с игроком. Начинаем в соседней только при свободном
  // коридоре до конца манёвра, не меняя проход, монеты и тайминг ряда.
  function planMerge(o,d,meet,source){
    if(o.type!=='car' || !o.k || o.merge || meet-d<98 || (!firstMerge && !isCobalt(o.obj.userData.model) && Math.random()>.94))return;
    const front=o.k>0;
    const finish=front?40:30;
    const travel=(o.s-d-finish)/(1+o.k);
    if(travel<=0)return;
    // Коэффициенты движения заданы на метр пути курьера. Проверяем весь
    // интервал между крайними взаимными положениями, включая второй манёвр.
    for(const other of obstacles){
      if(other===o)continue;
      if(other.lane!==source && other.lane!==o.lane &&
        other.rover?.source!==source && other.rover?.source!==o.lane &&
        other.merge?.source!==source && other.merge?.source!==o.lane &&
        other.taxiWeave?.source!==source && other.taxiWeave?.source!==o.lane)continue;
      if(other.v && !other.k || other.stopAt!==undefined){
        if(other.s+other.p.len>d+finish-5 && other.s<meet+12)return;
        continue;
      }
      const gap=other.s-o.s;
      const endGap=gap+(o.k-(other.k||0))*travel;
      if(Math.min(gap,endGap)<o.p.len+4 && Math.max(gap,endGap)>-other.p.len-4)return;
    }
    const quick=isCobalt(o.obj.userData.model);
    const start=finish+(quick?(front?24:12):(front?30:20));
    const warning=front?42:quick?8:17;
    if(o.s-d<start+warning)return;
    const from=laneX(source),dx=laneX(o.lane)-from;
    firstMerge=false;
    o.merge={source,from,dx,start,finish,warning,signalTime:0};
    o.x=from;
  }

  function updateMerge(o,ahead,dt){
    const m=o.merge, front=o.k>0;
    const base=front?0:Math.PI;
    if(ahead<=m.finish){
      o.x=laneX(o.lane);
      o.obj.rotation.y=base;
      o.obj.userData.turnSignal=0;
      o.merge=null;
      return;
    }
    if(ahead>m.start+m.warning)return;
    m.signalTime+=dt;
    const direction=Math.sign(m.dx)*(front?1:-1);
    o.obj.userData.turnSignal=m.signalTime%.52<.34?direction:0;
    const t=THREE.MathUtils.clamp((m.start-ahead)/(m.start-m.finish),0,1);
    o.x=m.from+m.dx*t*t*t*(10-15*t+6*t*t);
    // Ограничиваем угол кузова, чтобы не задевать край соседней полосы.
    o.obj.rotation.y=base+direction*.2*16*t*t*(1-t)*(1-t);
  }

  // Встречные идут «паровозиком»: следом в той же полосе вторая, иногда третья машина.
  // Полосы для объезда не занимаются, коридор проверяет lateVehicle.
  function tailgate(first,d,pace){
    for(let i=first,end=obstacles.length;i<end;i++){
      let o=obstacles[i];
      if(o.type!=='car' || !(o.k>0) || o.merge || o.taxiWeave || o.lateOncoming)continue;
      for(let n=Math.random()<.22?2:1;n>0 && Math.random()<.72;n--){
        const start=o.s+o.p.len+rnd(2.8,5), next=lateVehicle('car',o.lane,(start+o.k*d)/(1+o.k),d,o.k,pace,nextCar());
        if(!next)break;
        o=next;
      }
    }
  }

  function wideRow(s,d,pace){
    const first=obstacles.length;
    const open=nextGuide(-2,1),density=Math.min(.98,.93+.05*difficulty(s)+traffic*.07+.11*latePressure(s));
    let left=false,right=false;
    for(const lane of [-2,-1,0,1]){
      if(lane===open || taxiReserved(lane,s) || Math.random()>density)continue;
      const car=movingVehicle(pick(BLOCKERS),lane,s,d,wideFlow(lane,s)>0,pace);
      if(!car)continue;
      if(lane===-2)left=true;
      if(lane===1)right=true;
    }
    // Только внутри пары полос одного направления. Сосед может быть
    // свободной дорожкой с монетами: к встрече машина уже покинет её.
    for(let i=first;i<obstacles.length;i++){
      const car=obstacles[i];
      const source=car.lane<0 ? -3-car.lane : 1-car.lane;
      if(s>=ONCOMING && (car.lateOncoming || Math.sign(wideFlow(source,s))!==Math.sign(car.k)))continue;
      planMerge(car,d,s,source);
    }
    tailgate(first,d,pace);
    sidewalkRow(s,-3,left,d,pace);
    sidewalkRow(s,2,right,d,pace);
    guideCoins(s,open,d,pace);
  }

  // Свободный объезд справа. Банка стоит на крыше, а не под автобусом.
  function launchRow(s){
    if(!underLrt(s) || convoy || roofRun && roofRun.to>s-20 || inDelivery(s,185))return false;
    const end=railEnd(s);
    // с любого автобуса до платформы должно хватать места на подъём
    if(end<s+135 || !railEnd(s+50) || reserved.some(r=>r.lane===-1 && r.to>s-6 && r.from<s+52))return false;
    if(obstacles.some(o=>o.lane===-1 && o.s+o.p.len>s-5 && o.s<s+52))return false;
    const lane=-1, start=s+PROPS.tow.len+.5;
    addObstacle('tow',lane,s);
    for(let j=0;j<3;j++)addObstacle('bus',lane,start+j*(PROPS.bus.len+1),0,true);
    reserved.push({lane,from:s-4,to:s+50});
    roofRun={from:s,to:s+46,lane,open:1};
    nextRail=end;
    nextRoofRun=Math.max(nextRoofRun,s+180);
    const obj=powerPool.energy.pop() || pickupGlow(makeEnergyPickup());
    scene.add(obj);
    powers.push({type:'energy',lane,x:laneX(lane,start),s:start+2,y:PROPS.bus.y1,obj,taken:false});
    for(let u=1;u<PROPS.tow.len;u+=1.5)addCoinRaw(lane,s+u,.9+PROPS.tow.top.find(([a,b])=>u>=a&&u<b)[2]);
    for(let u=5;u<34;u+=2)addCoinRaw(lane,start+u,4.1);
    prepareTrain(s);
    const cell=powerPool.energy.pop() || pickupGlow(makeEnergyPickup());
    scene.add(cell);
    const center=-(CFG.roadHalf+CFG.median/2);
    powers.push({type:'energy',lane,x:center+1.7,s:s+68,y:7.92,rail:true,obj:cell,taken:false});
    for(let u=52;u<=end-s-32;u+=4){                 // перед поворотом монет нет: пора спрыгивать
      if(u===68)continue;
      addCoinRaw(lane,s+u,8.82);
      coins[coins.length-1].x=center+1.7;
      if(u<78){
        addCoinRaw(lane,s+u,8.82);
        coins[coins.length-1].x=center-1.7;
      }
    }
    return true;
  }

  function genRow(s, d, speed) {
    const k = difficulty(s), late=latePressure(s);
    const types = [null, null, null];
    // пока рядом кортеж — свободна левая полоса (максимум перепрыгнуть)
    const inRoof = roofRun && s > roofRun.from - 25 && s < roofRun.to + 5;
    // На подъезде к карману оставляем место для перестроения автобуса.
    const stopS = (!convoy && !inRoof && !inDelivery(s, 40)) ? stopsBetween(s - 18, s + 18)[0] : undefined;
    // у ремонта автобус к остановке не подъезжает: свободной там остаётся только полоса с траншеей,
    // и если она правая — автобус перекрыл бы последний выход
    const nearWorks = works && stopS !== undefined && stopS + 3 > works.from - 30 && stopS - 8 < works.to + 10;
    const stopBus = stopS !== undefined && stopS !== lastStopBus && !nearWorks && (stopS===115 || Math.random()<.7) && !isReserved(1, stopS - 8) && !isReserved(1, stopS + 3);
    let open = convoy && s > convoy.from && s < convoy.to ? convoy.open : inRoof ? roofRun.open
      : works && s > works.from && s < works.to ? works.open : (Math.random() * 3) | 0;
    if ((stopBus || (stopWin && s > stopWin.from && s < stopWin.to)) && open === 2) open = 1;   // правая полоса занята автобусом у остановки
    // всегда есть выход: свободная полоса нового ряда — та же или соседняя со свободной полосой прошлого ряда,
    // чтобы между рядами хватало одного перестроения (через две полосы на скорости не успеть)
    // учитываем все полосы, где игрок мог пройти прошлый ряд (не только «открытую»), — новая открытая
    // полоса должна быть рядом с каждой из них. Если ряды далеко друг от друга — успеет, ограничения нет.
    const forced = (convoy && s > convoy.from && s < convoy.to) || inRoof || (works && s > works.from && s < works.to);
    if (!forced && lastPass && s - lastRowS < speed * 1.4 + 10) {
      const busRight = stopBus || (stopWin && s > stopWin.from && s < stopWin.to);   // правая полоса — автобус у остановки
      const ok = [0, 1, 2].filter((c) => lastPass.every((p) => Math.abs(c - p) <= 1) && !isReserved(c - 1, s) && !(busRight && c === 2));
      if (ok.length && !ok.includes(open)) open = ok[(Math.random() * ok.length) | 0];
    }
    const emptyChance = Math.max(.015,0.19 - 0.12 * k - traffic*.06-.065*late-.17*lively(s));
    for (let i = 0; i < 3; i++) {
      const lane = i - 1;
      if (isReserved(lane, s)) continue;               // здесь проедет встречная машина
      if (stopBus && lane === 1) continue;             // тут встанет автобус у остановки
      if (i === open) {
        if (s>160 && !forced && Math.random() < .16+.31*k+.22*late) types[i] = pick(ACTIONS);
      } else if (Math.random() > emptyChance) {
        // Дополнительный поток — легковые машины, без новых рядов препятствий.
        const rollType=Math.random();
        types[i] = rollType < .38+.10*traffic ? 'car' : rollType < .86+.06*traffic ? pick(BLOCKERS) : pick(ACTIONS);
      }
    }
    // совсем пустой ряд в начале — нормально, но не подряд
    const alt = (open + 1) % 3;
    if (!stopBus && types.every((t) => !t) && !isReserved(alt - 1, s)) types[alt] = pick(BLOCKERS);

    lastPass = [0, 1, 2].filter((i) => (!types[i] || types[i] in ACTIONS) && !isReserved(i - 1, s) && !(stopBus && i === 2));
    lastRowS = s;
    // тротуар: изредка штендер кафе или вазон с цветами (у прилавка — пусто)
    if (bayOffset(1,s)>0) {
      for(let i=-2;i<=2;i++)addCoin(2,s+i*2,.88);
    } else if (!inDelivery(s, CFG.deliveryClearBefore) && !isReserved(2, s) && Math.random() < 0.38 + 0.3 * k + .12*late + .2*lively(s)) {
      let t = pick(WALK_OBST);
      // прохожего обойти можно только по дороге — ставим, если правая полоса дороги свободна
      // прохожего и сетчатый бокс обойти можно только по дороге — ставим, если правая полоса дороги свободна
      // …и если правую полосу не займёт колонна, кортеж или машина рядом с этим местом
      const lane1Busy = convoy || inRoof || obstacles.some((o) => o.lane === 1 && o.p.block && o.s + o.p.len > s - 25 && o.s < s + 25);
      if ((t === 'walker' || t === 'meshbox') && (types[2] && PROPS[types[2]].block || isReserved(1, s) || isReserved(1, s + 15) || lane1Busy)) t = 'bins';
      if (t === 'walker') {
        strolling(2,s,d,speed);
      } else {
        addObstacle(t, 2, s);
        if (t === 'scaffold') for (let j = -2; j <= 2; j++) addCoin(2, s + 1.2 + j * 1.1, 0.4);
        else if (Math.random() < 0.5) for (let j = -2; j <= 2; j++) addCoin(2, s + 0.3 + j * 1.3, 0.7 + 1.5 * (1 - (j / 2) ** 2));
      }
    }

    if (stopBus) {
      lastStopBus = stopS; busStops.push(stopS); if (busStops.length > 8) busStops.shift();
      stopWin = { from: stopS - 8 - 3, to: stopS - 8 + PROPS.bus.len + 3 };
      const at = stopS - 8;                            // передняя дверь — у навеса
      const from = at - 24;
      const clearPath = !obstacles.some((o) => o.lane === 1 && o.s + o.p.len > from - 2 && o.s < at + PROPS.bus.len);
      const o = addObstacle('bus', 1, clearPath ? from : at, 0, true);
      o.bayAt=at;
      if (clearPath) { o.k = -.36; o.stopAt = at; o.obj.userData.arriving = true; o.obj.userData.setStopped(false); }
      else { o.x=CFG.roadHalf+BAY.width/2; o.obj.userData.setStopped(true); }
      dropCoins(1, from - 1, at + PROPS.bus.len);
      reserved.push({ lane: 1, from: from - 2, to: at + PROPS.bus.len + 2 });
    }

    // колонна для бега по крышам: эвакуатор-трамплин и 2–3 автобуса подряд в одной полосе
    if (convoy && s > convoy.to + 40) convoy = null;           // кортеж проехал — окно закрыто
    if (!inRoof && !convoy && s >= nextRoofRun && !(avenue.classic && gateBetween(s-5,s+130)>lastGate) && !inDelivery(s, CFG.deliveryClearBefore) && !inDelivery(s + 50, CFG.deliveryClearBefore)) {
      // под эстакадой LRT левую полосу не берём — камера на крыше упрётся в эстакаду
      const lane = underLrt(s) || underLrt(s + 45) ? ((Math.random() * 2) | 0) : ((Math.random() * 3) | 0) - 1;
      const n = 2 + ((Math.random() * 2) | 0), long = Math.random()<.5 ? (Math.random()*n)|0 : -1;   // один из автобусов колонны — гармошка
      // два варианта: эвакуатор-трамплин или легковушка вплотную к автобусу (прыжок на крышу, второй — на автобус)
      const viaCar = Math.random() < 0.5;
      const lead = viaCar ? 'car' : 'tow';
      // две машины подряд (по крышам ~9 м) — успеть прыгнуть второй раз на автобус
      const leadLen = viaCar ? PROPS.car.len * 2 + 1.0 : PROPS.tow.len;
      const from = s, busStart = s + leadLen + (viaCar ? 0.8 : 0.6), to = busStart + n * (PROPS.bus.len + 1.4) + (long<0 ? 0 : PROPS.bendy.len-PROPS.bus.len);
      if (![-1, 0, 1].some((l) => l === lane && reserved.some((r) => r.lane === l && r.to > from && r.from < to))) {
        types[lane + 1] = null;                        // в этом ряду полоса — под эвакуатор
        const leadO = addObstacle(lead, lane, from);
        if (viaCar) extendRoof(addObstacle('car', lane, from + PROPS.car.len + 1.0));
        for (let i = 0, at = busStart; i < n; i++) at += addObstacle('bus', lane, at, 0, false, i===long?'bendy':null).p.len + 1.4;
        reserved.push({ lane, from: from - 3, to: to + 2 });
        if (viaCar) {
          // монеты подсказывают: дуга на крышу машины и вторая дуга — на автобус
          for (let j = 0; j < 5; j++) addCoinRaw(lane, from - 4 + j * 1.1, 0.9 + 1.4 * Math.sin((j / 4) * Math.PI * 0.6));
          for (let j = 0; j < 3; j++) addCoinRaw(lane, from + 1.6 + j * 1.3, 2.5);   // по крышам машин
          for (let j = 0; j < 4; j++) addCoinRaw(lane, from + PROPS.car.len + 2.6 + j * 1.1, 2.6 + 1.6 * Math.sin((j / 3) * Math.PI * 0.55));
        } else {
          // монеты: по платформе вверх
          for (let u = 1; u < PROPS.tow.len; u += 1.2) addCoinRaw(lane, from + u, 0.9 + PROPS.tow.top.find(([a, b]) => u >= a && u < b)[2]);
        }
        for (let u = busStart + 0.8; u < to - 1; u += 1.6) addCoinRaw(lane, u, 4.1);
        // открытая полоса рядом — для тех, кто не полез наверх
        // свободная полоса — соседняя с колонной; у средней колонны — та, до которой игроку ближе
        let ro = lane === 1 ? 1 : lane === -1 ? 1 : (lastPass && lastPass.every((p) => p <= 1) ? 0 : 2);
        roofRun = { from, to, lane, open: ro };
        // в этом же ряду открытая полоса уже могла получить машину — убираем, кроме того, что перепрыгнуть
        if (types[ro] && !(types[ro] in ACTIONS)) types[ro] = null;
        nextRoofRun = to + rnd(450, 800);
      } else nextRoofRun = s + 60;
    }

    const firstVehicle=obstacles.length;
    let longest = 0;
    for (let i = 0; i < 3; i++) {
      const t = types[i];
      if (!t) continue;
      const lane = i - 1;
      // Машины и автобусы едут. Скорость — доля от скорости игрока (o.k), поэтому
      // встреча всегда ровно на этом ряду, даже если игрок ускорился или притормозил.
      const moving = s>=55 && (t==='car'||t==='bus');
      if(moving){
        const front=Math.random()<(s>=ONCOMING?.88:.62+.12*k);
        const o=movingVehicle(t,lane,s,d,front,speed) ||
          (!front?movingVehicle(t,lane,s,d,true,speed):null);
        if(!o || o.k>0)continue;
        dropCoins(lane,o.s-1,s+o.p.len);
        if (t === 'car' && Math.random() < 0.3) for (let u = 0.7; u < 4.2; u += 1.1) addCoin(lane, s + u, 2.35);
      } else {
        if((s>=ONCOMING||protectedMotion()) && !lateCorridorClear(lane,s,0,PROPS[t].len,d,speed))continue;
        addObstacle(t, lane, s);
        // монеты на крыше — повод запрыгнуть
        if (t === 'car' && Math.random() < 0.45) for (let u = 0.7; u < 4.2; u += 1.1) addCoin(lane, s + u, 2.35);
      }
      longest = Math.max(longest, PROPS[t].len, obstacles.at(-1).lane===lane ? obstacles.at(-1).p.len : 0);
    }

    // На старой улице встречные и попутные появляются в общих полосах.
    // Перестраиваются только попутные, вдали от особых участков.
    if(!forced && !stopBus && !inRoof && !nearWorks && !convoy && (!jam || s>jam.to+40) &&
       !bayOffset(1,s) && !(roofRun && roofRun.from===s)){
      for(let i=firstVehicle;i<obstacles.length;i++){
        const car=obstacles[i];
        if(car.type!=='car' || !(car.k<0))continue;
        const source=car.lane===0 ? (open===1 ? (Math.random()<.5?-1:1) : open-1) : 0;
        if(types[source+1] || reserved.some(r=>r.lane===source && r.from<s+8 && r.to>car.s-5))continue;
        planMerge(car,d,s,source);
      }
      tailgate(firstVehicle,d,speed);
    }
    // Монеты и бонус показывают объезд, если в ряду начинается колонна на крыше.
    if(roofRun && roofRun.from===s)open=roofRun.open;
    rewards(s, open);
    trySuitcase(s,open-1,d,speed);
    // монеты: дуга над препятствием в открытой полосе или цепочка после ряда
    const oLane = open - 1, ot = types[open];
    if (ot && !isReserved(oLane, s)) {
      if (ot === 'gantry') {
        for (let j = -2; j <= 2; j++) addCoin(oLane, s + j * 1.4, 0.45);
      } else {
        const half = CFG.jumpTime * speed * 0.42;
        for (let j = -3; j <= 3; j++) {
          const u = j / 3;
          addCoin(oLane, s + PROPS[ot].len / 2 + u * half, 0.7 + CFG.jumpHeight * 0.95 * (1 - u * u));
        }
      }
    }
    return longest;
  }

  function genChainCoins(fromS, toS) {
    const lane = Math.random() < 0.22 && !bayOffset(1,fromS) && !bayOffset(1,toS) ? 2 : ((Math.random() * 3) | 0) - 1;
    if (lane === 2 && (inDelivery(fromS, CFG.deliveryClearBefore) || inDelivery(toS, CFG.deliveryClearBefore))) return;
    const n = Math.min(10, Math.floor((toS - fromS) / 2.4));
    if (n < 4) return;
    for (let j = 0; j < n; j++) addCoin(lane, fromS + j * 2.4, 0.9);
  }

  function farRows(d,speed){
    while(nextFar<d+CFG.viewDistance){
      const s=nextFar,pace=Math.max(speedAt(s),speed);
      const late=latePressure(s);
      nextFar+=Math.max(rnd(22,28)-6*lively(s)-2*late,pace*(1.11-.06*late));
      if(inDelivery(s,62) || inDelivery(s+10,62))continue;
      if(Math.random()<.68)farOpen=farOpen===-5?(Math.random()<.5?-6:-4):-5;
      let outside=false;
      const first=obstacles.length;
      for(let lane=-6;lane<=-4;lane++){
        if(lane===farOpen || Math.random()<Math.max(.015,.03-.07*traffic-.04*late))continue;
        const car=movingVehicle('car',lane,s,d,s>=ONCOMING,pace);
        if(!car)continue;
        if(s<ONCOMING && isCobalt(car.obj.userData.model))
          planMerge(car,d,s,lane===-5?farOpen===-6?-6:-4:-5);
        if(lane===-6)outside=true;
      }
      tailgate(first,d,pace);
      sidewalkRow(s,-7,outside,d,pace);
      for(let j=-2;j<=2;j++)addCoin(farOpen,s+j*2,.88);
      const guide=Math.random()<.5?-2:-3;
      for(let j=-1;j<=1;j++)addCoin(guide,s+j*2,.85);
      if(Math.random()<.55)addObstacle('cones',-5-guide,s);
    }
  }

  // ---------- кадр ----------
  // d — дистанция игрока, speed — скорость, player — состояние для столкновений
  // slow — во сколько раз игрок сейчас медленнее обычного (у точки доставки):
  // встречные машины замедляются так же, чтобы встретиться там, где задумано
  function update(dt, d, speed, alive, slow = 1, px = 0, densityBoost=0, blizzard=0) {
    const storm = blizzard > 0;
    traffic=jam && d<jam.to+15 && d+CFG.viewDistance>=jam.from ? 0 : densityBoost;
    time += dt;
    if(avenue.classic){
      if(quiet || storm)nextFar=Math.max(nextFar,d+CFG.viewDistance+10);
      else farRows(d,speed);
    }
    if(avenue.wide && !quiet && !storm)wideBuses(d);
    // дорисовываем ряды до горизонта
    // обучение: дорога пустая, ряды начнутся за туманом, когда оно кончится
    if (quiet) nextRow = Math.max(nextRow, d + CFG.viewDistance + 10);
    while (!quiet && nextRow < d + CFG.viewDistance) {
      if (inDelivery(nextRow) || inDelivery(nextRow + 12)) { nextRow += 10; continue; }
      // На старте и у прилавка текущая скорость ниже скорости встречи с рядом.
      const pace=Math.max(speedAt(nextRow),speed),late=latePressure(nextRow);
      // В метель ведём монетами по полосе 0 на всех типах улиц.
      if (storm) {
        rewards(nextRow, 1);
        for (let j=-2; j<=2; j++) addCoinRaw(0,nextRow+j*2,.88);
        if (!isReserved(1,nextRow)) addObstacle('cones',1,nextRow);
        nextRow += Math.max(36,pace*1.7)*(1+.5*blizzard);
        continue;
      }
      // перед аркой не начинаем длинные участки, чтобы полоса под сводом поместилась
      const gateSoon=avenue.classic && gateBetween(nextRow-5,nextRow+130)>lastGate;
      if(alive && !gateSoon && tryRover(nextRow,d,pace,px)){
        nextRow+=Math.max(32,pace*1.4);continue;
      }
      if(alive && !gateSoon && tryJay(nextRow,d,pace,px)){
        nextRow+=Math.max(30,pace*1.35);continue;
      }
      if(avenue.park){
        parkRow(nextRow,d,pace);
        nextRow+=Math.max(rnd(24,31)-5*lively(nextRow)-4*difficulty(d)-2*late,pace*(1.12-.09*late));
        continue;
      }
      if(alive && !gateSoon && tryTaxi(nextRow,d,pace)){
        nextRow+=Math.max(29,pace*1.22);continue;
      }
      if (avenue.yard) {
        yardRow(nextRow, d, pace);
        nextRow += Math.max(rnd(23,29)-6*lively(nextRow)-3*difficulty(d)-2*late,pace*(1.13-.07*late));
        continue;
      }
      if (avenue.wide) {
        wideRow(nextRow, d, pace);
        nextRow += Math.max(rnd(24,30)-6*lively(nextRow)-4*difficulty(d)-2*late,pace*(1.15-.08*late));
        continue;
      }
      if (nextRow > lastGate) {
        const end = tryGate(nextRow, pace);
        if (end) { nextRow = end; continue; }
      }
      if (nextRow>=nextRail && launchRow(nextRow)) { nextRow+=64; continue; }
      if (nextRow >= nextWorks && !gateSoon) {
        const length=tryWorks(nextRow);
        if(length){ nextRow+=length+18; continue; }
      }
      if (nextRow >= nextJam && !gateSoon) {
        const L = tryJam(nextRow);
        if (L) { nextRow += L + 16; continue; }
        nextJam = nextRow + 60;
      }
      const longest = genRow(nextRow, d, pace);
      const k = difficulty(nextRow);
      const gap = Math.max(THREE.MathUtils.lerp(24, 18, k) - 6*lively(nextRow) + rnd(0, 5), longest + 12-2*late, pace*(1.17-.09*late));
      if (Math.random() < 0.7) genChainCoins(nextRow + longest + 3, nextRow + gap - 4);
      nextRow += gap;
    }

    // встречные едут
    if (alive) for (const o of obstacles) {
      const before=o.s;
      if (o.k) {
        // Перед остановкой автобус гасит скорость в пределах зарезервированного участка.
        const left=o.stopAt===undefined?Infinity:o.stopAt-o.s;
        const factor=left<6?Math.sqrt(Math.max(0.012,left/6)):1;
        o.s -= o.k * speed * dt * factor;                 // привязка к скорости игрока
        if (o.stopAt !== undefined && o.s >= o.stopAt) {   // подъехал к остановке — встал
          o.s = o.stopAt; o.k = 0; o.obj.userData.arriving = false; o.obj.userData.setStopped(true);
        }
      }
      else if (o.v) o.s -= o.v * slow * dt;   // колонны (кортеж, снегоуборка) — своя скорость
      if(o.rover){
        // Робот едет вперёд по своей полосе (как настоящий робот-доставщик), но не
        // дальше 6 м: остаётся в своём свободном коридоре (резерв ±7 м).
        // Во время перестроения вбок вперёд почти не едет.
        const r=o.rover;
        // Едет только в поле зрения — иначе весь путь уйдёт, пока робота не видно.
        if(r.base===undefined && o.s-d<55)r.base=o.s;
        const u0=THREE.MathUtils.smoothstep(r.finish+r.span-(o.s-d),0,r.span);
        const drive=1-THREE.MathUtils.smoothstep(u0,.05,.3)*(1-THREE.MathUtils.smoothstep(u0,.75,1));
        const ds=r.base===undefined?0:Math.min(r.base+6-o.s,1.3*dt*drive);   // ~5 км/ч, как настоящие роботы
        if(ds>0){
          o.s+=ds;
          if(drive>.5)for(const wheel of o.obj.userData.wheels)wheel.rotation.x-=ds/.136;
        }
        const u=THREE.MathUtils.smoothstep(r.finish+r.span-(o.s-d),0,r.span);
        const x=r.from+(r.to-r.from)*u;
        for(const wheel of o.obj.userData.wheels)wheel.rotation.x+=Math.abs(x-o.x)/.166;
        o.x=x;
        o.obj.rotation.y=Math.sign(r.to-r.from)*Math.PI/2*(1-THREE.MathUtils.smoothstep(u,.77,1));
      }
      if(o.jay)updateJay(o,o.s-d,dt);
      if(o.taxiWeave)updateTaxi(o,o.s-d);
      else if(o.merge)updateMerge(o,o.s-d,dt);
      if(o.bayAt!==undefined){
        // Задняя ось проходит начало отгона до полного смещения к бордюру.
        const u=THREE.MathUtils.clamp((o.s-o.bayAt+20)/18,0,1);
        const dx=CFG.roadHalf+BAY.width/2-laneX(1);
        o.x=laneX(1)+dx*u*u*(3-2*u);
        o.obj.rotation.y=Math.PI-Math.atan(dx*6*u*(1-u)/18);
      }
      if(o.type==='walker')o.x=laneX(o.lane,o.s+o.p.len/2);
      if(o.obj.userData.vehicle) roll(o.obj,Math.abs(o.s-before),o.stopAt!==undefined && o.stopAt-o.s<6);
    }
    // встречная моргает дальним: две вспышки фар, когда до игрока 30–50 м
    for (const o of obstacles) {
      const f = o.flash;
      if (!f || f.done) continue;
      const ahead = o.s - d;
      // моргает, только если курьер прямо перед ней — в её полосе
      if (f.t < 0 && ahead < f.at && ahead > 8 && Math.abs(px - o.x) < 2.6) { f.t = 0; f.glow = addGlow(o); }
      if (f.t < 0) continue;
      f.t += dt;
      const on = (f.t < 0.16) || (f.t > 0.3 && f.t < 0.5);
      for (const g of f.glow) g.visible = on;
      if (f.t > 0.55) { f.done = true; for (const g of f.glow) g.removeFromParent(); }
    }

    // Уплотняем списки на месте, сохраняя порядок для столкновений.
    // расстановка и уборка
    let oWrite = 0;
    for (const o of obstacles) {
      const z = -(o.s - d) - o.p.len / 2;
      // В буран дорога свободнее, но машины на глазах не исчезают: убираем только те,
      // что уже целиком скрыты метелью. Видимые проезжают как обычно — путь среди них был проверен.
      const hidden = storm && -z - o.p.len/2 > (scene.fog?.far ?? CFG.viewDistance) + 2;
      const blocksPath = hidden && (Math.abs(o.x-laneX(0)) <= o.p.w/2+.45 ||
        o.taxiWeave || o.merge || o.rover || o.jay);
      if (z > 14 || blocksPath) { give(o.type, o.obj); continue; }
      o.obj.position.set(o.x, o.obj.userData.vehicle ? o.obj.position.y : (o.lane===2||o.lane===avenue.leftWalk||o.jay&&o.x>CFG.roadHalf ? CFG.curbHeight-.15 : 0), z);
      o.obj.visible = z > -CFG.viewDistance - 6;       // за туманом всё равно не видно — не рисуем
      if (o.type==='walker' && o.obj.userData.ped) {
        o.obj.visible=z>-64 && z<7;
        if(o.obj.visible){
          const rate=Math.abs(o.k*speed);
          o.strideTime=(o.strideTime||0)+dt*rate;
          const side=THREE.MathUtils.clamp((px-o.x)/2,-1,1)*Math.sign(o.v);
          o.obj.userData.ped.street(o.strideTime,1,side,-z);
        }
      } else if (o.obj.visible && o.obj.userData.tick) o.obj.userData.tick(time + o.s * 0.1);
      if (obstacles[oWrite] !== o) obstacles[oWrite] = o;
      oWrite++;
    }
    if (obstacles.length !== oWrite) obstacles.length = oWrite;
    // карточка «Кэшбэк»: собирает монеты со всех полос — но только там, где курьер бежит:
    // монета с соседней полосы прилетает сбоку, когда он с ней поравнялся (вперёд не тянем)
    if (magnetT > 0) {
      magnetT = Math.max(0, magnetT - dt);
      for (const c of coins) {
        if (c.taken) continue;
        const ds = c.s - d;
        if (ds < -0.6 || ds > 2.2) continue;
        const k = Math.min(1, dt * 22);
        c.x += (px - c.x) * k;
        c.y += (magnetY - c.y) * k;
      }
    }
    let ci = 0;
    let cWrite = 0;
    for (const c of coins) {
      const z = -(c.s - d);
      if (z > 8 || c.taken > 0.25) { coinPool.push(c.obj); continue; }
      if (c.taken) { // монета взлетает и тает
        c.taken += dt;
        c.obj.position.y += dt * 6;
        c.obj.scale.setScalar(Math.max(0.01, 1 - c.taken * 4));
      } else {
        c.obj.position.set(c.x, c.y + Math.sin(time * 4 + c.s) * 0.06, z);
      }
      if (z >= -CFG.viewDistance && ci < COIN_MAX) {
        c.obj.rotation.y = time * 4 + c.s * 0.3;
        c.obj.updateMatrix();
        coinMesh.setMatrixAt(ci++, c.obj.matrix);
      }
      if (coins[cWrite] !== c) coins[cWrite] = c;
      cWrite++;
    }
    if (coins.length !== cWrite) coins.length = cWrite;
    coinMesh.count = ci;
    uploadInstances(coinMesh);
    let rWrite = 0;
    for (const r of reserved) if (r.to > d - 20) {
      if (reserved[rWrite] !== r) reserved[rWrite] = r;
      rWrite++;
    }
    if (reserved.length !== rWrite) reserved.length = rWrite;
    if(alive)atlantDrop(d,Math.max(speedAt(d),speed));
    let pWrite = 0;
    for (const p of powers) {
      const z = -(p.s - d);
      if (z > 8 || p.taken) { scene.remove(p.obj); powerPool[p.type].push(p.obj); continue; }
      if(p.type==='suitcase'){
        animateSuitcase(p,d);
        powers[pWrite++]=p;
        continue;
      }
      if(p.type==='asykring'){
        p.obj.position.set(p.x,0,z);
        if(z>-70 && p.obj.userData.tick(dt))p.struck=true;
        if (powers[pWrite] !== p) powers[pWrite] = p;
        pWrite++;
        continue;
      }
      p.obj.position.set(p.x, p.y ?? (p.lane === 2 || p.lane===avenue.leftWalk || (avenue.classic && (p.lane===-3||p.lane===-2)) ? CFG.curbHeight : 0), z);
      // карточку видно лицом: покачивается, а не крутится ребром
      p.obj.userData.spin.rotation.y = p.type === 'cashback' || p.type === 'outfit' ? Math.sin(time * 2.2) * 0.55 : time * 2.5;
      p.obj.userData.spin.position.y = (p.type === 'baursak' ? 0.6 : p.type === 'asyk' ? 0.85 : (p.type === 'energy' || p.type === 'kumys' || p.type === 'kozhe') ? 0.85 : p.type === 'cashback' ? 0.95 : p.type === 'outfit' ? 0.9 : p.type === 'gift' ? 0.45 : 0.35) + Math.sin(time * 4) * 0.08;
      if(p.type==='letter'||p.type==='note'){
        const face=p.obj.userData.spin,note=p.type==='note';
        face.rotation.set(note ? -.53 : -.14,Math.sin(time*2)*.23,note ? .12*Math.sin(time*3) : 0);
        face.position.y=(note ? .42 : 1.08)+.07*Math.sin(time*4);
      }
      if (powers[pWrite] !== p) powers[pWrite] = p;
      pWrite++;
    }
    if (powers.length !== pWrite) powers.length = pWrite;
  }

  // Высота крыши машины на участке [u0, u1] от её ближнего края
  function topOver(p, u0, u1) {
    let h = -1;
    for (const [a, b, y] of p.top) if (u1 > a && u0 < b) h = Math.max(h, y);
    return h;
  }
  // Насколько можно «шагнуть» вверх без прыжка: с асфальта почти никак,
  // а с багажника на крышу — да
  const stepUp = (py,type) => type==="tow" ? 1.05 : (py > 2.0 ? 1.05 : py > 0.5 ? 0.7 : 0.35);   // 0.35 — на платформу эвакуатора; 1.05 — в прыжке с крыши машины на автобус

  // Опора под игроком: асфальт или крыша машины
  const BRIDGE = 1.9;   // на сколько метров вперёд и назад крыша «тянется» над щелями и капотами
  function groundAt(px, py, d) {
    let gnd = 0;
    for (const o of obstacles) {
      const p = o.p;
      if (!p.top || Math.abs(o.x - px) > p.w / 2 + 0.05) continue;
      if (o.s > d + 0.25 || o.s + p.len < d - 0.25) continue;
      const top = topOver(p, d - 0.25 - o.s, d + 0.25 - o.s);
      if (top > 0 && py + stepUp(py,o.type) >= top) gnd = Math.max(gnd, top);
    }
    // бег по крышам: багажник, капот и щели между машинами «перешагиваем» на той же высоте,
    // иначе курьер (и камера) прыгает вверх-вниз на каждой машине — особенно заметно в пробке
    if (py > 0.5 && gnd < py - 0.05) {
      for (const o of obstacles) {
        const p = o.p;
        if (!p.top || Math.abs(o.x - px) > p.w / 2 + 0.05) continue;
        if (o.s > d + BRIDGE || o.s + p.len < d - BRIDGE) continue;
        const top = topOver(p, d - BRIDGE - o.s, d + BRIDGE - o.s);
        if (top > gnd && top <= py + 0.05 && top >= py - 0.75) gnd = Math.max(gnd, top);
      }
    }
    return gnd;
  }

  // Пересечение игрока с препятствиями. Возвращает препятствие или null.
  function hit(px, py, ph, d, fromD=d, fromX=px, fromY=py, rebound=null) {
    for (const o of obstacles) {
      // Одна и та же боковина не должна перезапускать отскок каждый кадр.
      if(o===rebound)continue;
      const p = o.p;
      if (o.s > d + .3) continue;
      let x=px,y=py;
      if(o.s+p.len<d-.3){
        // На самокате за один длинный кадр можно пересечь тонкий шлагбаум целиком.
        if(o.v || o.k || fromD>=o.s-.3 || d<=fromD)continue;
        const u=(o.s+p.len/2-fromD)/(d-fromD);
        x=fromX+(px-fromX)*u;
        y=fromY+(py-fromY)*u;
      }
      if (Math.abs(o.x - x) > p.w / 2 + 0.2) continue;
      if (y >= p.y1 || y + ph <= p.y0) continue;
      if (p.top) { // на машину можно запрыгнуть: удар только если ниже крыши
        const top = topOver(p, d - 0.3 - o.s, d + 0.3 - o.s);
        if (py + stepUp(py,o.type) >= top) continue;
      }
      return o;
    }
    return null;
  }

  // подобрал самокат?
  function collectPower(px, py, ph, d) {
    for (const p of powers) {
      if (p.taken || p.type==='asykring' || p.type==='suitcase'&&!p.landed || Math.abs(p.s - d) > 1.0 || Math.abs(p.x - px) > 1.0 || py > (p.y||0)+1.6 || py+ph < (p.y||0)) continue;
      p.taken = true;
      if(p.type==='letter' && p.value===word[letterIndex]){
        letterIndex++;
        if(letterIndex===word.length){p.completed=word;newWord();nextLetter=d+170;}
      }
      return p;
    }
    return null;
  }

  // свадебный кортеж: лимузин и машины едут попутно в полосах 0 и 1, игрок их обгоняет.
  // На пути кортежа убираем препятствия и держим левую полосу открытой.
  // колонна попутных машин (свадебный кортеж, снегоуборочная техника): едут медленнее игрока,
  // занимают свои полосы; на их пути убираем препятствия и держим одну полосу открытой.
  // items: [тип, полоса, смещение вперёд, м]; open — индекс открытой полосы (0..2)
  function spawnConvoy(d, speed, { vc = 7, items = null, open = 0 } = {}) {
    items ||= [['limo', 1, 0], ['wcar', 0, 2], ['wcar', 1, 11], ['wcar', 0, 13]];
    const lanes = [...new Set(items.map((i) => i[1]))];
    const A = CFG.viewDistance + 20, rel = Math.max(3, speed - vc), t = A / rel;
    const span = Math.max(...items.map(([ty, , off]) => off + PROPS[ty].len));
    const from = d + A - 10, to = d + A + vc * t * 1.6 + span + 30;
    convoy = { from, to, open };
    obstacles = obstacles.filter((o) => { if (o.type === 'walker' && o.s > d + CFG.viewDistance + 5 && o.s < to) { give(o.type, o.obj); return false; } return true; });
    const openLane = open - 1;
    obstacles = obstacles.filter((o) => {
      if (lanes.includes(o.lane) && o.s > from - 4 && o.s < to) { give(o.type, o.obj); return false; }
      if (o.lane === openLane && o.s > from && o.s < to && o.p.block) { give(o.type, o.obj); return false; }
      return true;
    });
    for (const lane of lanes) reserved.push({ lane, from, to });
    return items.map(([ty, lane, off]) => addObstacle(ty, lane, d + A + off, -vc));
  }
  const addCoinAt = (lane, s, y) => addCoin(lane, s, y);

  // ---------- час пик: машины бампер к бамперу во всех полосах, местами автобусы ----------
  // Стоят. Проход — по крышам: на багажник первой машины прыжком, дальше с крыши на крышу;
  // перед автобусом всегда легковушка вплотную — с её крыши допрыгнуть. Тротуар заставлен (перепрыгивать).
  function extendRoof(o) {
    const top=o.p.top.slice(0,-1);
    const last=top.pop();
    top.push([last[0],o.p.len,last[2]]);
    o.p={...o.p,top};
  }
  function tryJam(s) {
    const L = rnd(130, 200);
    if (convoy || (roofRun && s < roofRun.to + 20) || inDelivery(s,L+CFG.deliveryClearBefore)) return 0;
    if ([-1, 0, 1, 2].some((l) => reserved.some((r) => r.lane === l && r.to > s - 5 && r.from < s + L + 5))) return 0;
    const best = ((Math.random() * 3) | 0) - 1;      // в этой полосе — монеты по крышам
    for (const lane of [-1, 0, 1]) {
      let pos = s + rnd(0, 4), prevCar = false, lastCar = null;
      // в каждой полосе дуга монет подсказывает: прыгай на крышу первой машины
      for (let j = 0; j < 4; j++) addCoinRaw(lane, pos - 4.2 + j * 1.2, 0.9 + 1.3 * Math.sin((j / 3) * Math.PI * 0.6));
      while (pos < s + L) {
        const ty = prevCar && Math.random() < 0.16 ? 'bus' : 'car';
        if (ty === 'bus') {
          pos -= 0.6;                                    // вплотную к машине — допрыгнуть с крыши
          if (lastCar) extendRoof(lastCar);       // по её крыше можно добежать до самого автобуса
        }
        const ob = addObstacle(ty, lane, pos, 0);
        lastCar = ty === 'car' ? ob : null;
        if (lane === best) {
          if (ty === 'car') for (let u = 1.3; u < 3.3; u += 1.0) addCoinRaw(lane, pos + u, 2.5);
          else for (let u = 1.0; u < 10.5; u += 1.6) addCoinRaw(lane, pos + u, 4.1);
        }
        pos += PROPS[ty].len + (ty === 'bus' ? 1.4 : rnd(1.0, 1.6));
        prevCar = ty === 'car';
      }
      reserved.push({ lane, from: s - 3, to: s + L + 4 });
    }
    // тротуар: урны, скамейки, штендеры — перепрыгивать
    const JUMPS = ['bins', 'bench', 'stand', 'planter', 'flowerbin'];
    for (let u = s + rnd(13, 18); u < s + L - 12; u += Math.max(rnd(18,23),speedAt(u)*1.35)) addObstacle(JUMPS[(Math.random() * JUMPS.length) | 0], 2, u);
    reserved.push({ lane: 2, from: s - 3, to: s + L + 4 });
    jam = { from: s, to: s + L, roofLane:best };
    nextJam = s + L + rnd(1600, 2600);
    return L;
  }

  // ---------- арка через проспект: полоса испытаний под сводом ----------
  // Два ряда: одна полоса пустая, в остальных только прыжок или подкат. Глухих препятствий нет.
  function tryGate(s, pace) {
    const g = gateBetween(s - 6, s + pace * 2.2);
    if (g === null || g <= lastGate) return 0;
    const a = Math.max(s, g - pace * .75), b = a + pace * 1.3, to = b + pace * .5;
    if (convoy || (roofRun && a < roofRun.to + 20) || (jam && a < jam.to + 30) || (works && a < works.to + 20) || inDelivery(a, 62) || inDelivery(b, 62)
      || [-1, 0, 1].some((l) => reserved.some((r) => r.lane === l && r.to > s - 5 && r.from < to + 5))
      || stopsBetween(s - 12, to + 12).length) return 0;
    lastGate = g;
    let free = lastPass?.length ? lastPass[(Math.random() * lastPass.length) | 0] : 1;
    for (const at of [a, b]) {
      const acts = Math.random() < .5 ? ['gantry', 'barrier'] : ['cones', 'gantry'];
      for (let i = 0, n = 0; i < 3; i++) {
        const lane = i - 1;
        if (i === free) { for (let j = -3; j <= 3; j++) addCoinRaw(lane, at + j * 1.8, .88); continue; }
        const type = acts[n++ % 2];
        addObstacle(type, lane, at);
        for (let j = -2; j <= 2; j++) addCoinRaw(lane, at + j * 1.4, type === 'gantry' ? .45 : .7 + CFG.jumpHeight * .92 * (1 - (j / 2) ** 2));
      }
      free = free === 1 ? (Math.random() < .5 ? 0 : 2) : 1;           // свободная полоса — соседняя
    }
    for (const l of [-1, 0, 1]) reserved.push({ lane: l, from: s - 3, to });
    lastPass = [0, 1, 2]; lastRowS = b;
    return b + pace * 1.3;
  }

  // ---------- летний ремонт дорог: огороженная полоса, стрела над соседней (подкат), траншея в третьей (прыжок) ----------
  function tryWorks(s) {
    const len = rnd(45, 70);
    nextWorks = s + 60;
    if (isWinter() || convoy || (roofRun && s < roofRun.to + 20) || (jam && s < jam.to + 30) || inDelivery(s, len + CFG.deliveryRoadClear) || inDelivery(s + len, 20)) return;
    const lane = ((Math.random() * 3) | 0) - 1;
    const armLane = lane === 0 ? (Math.random() < 0.5 ? -1 : 1) : 0;
    const third = [-1, 0, 1].find((l) => l !== lane && l !== armLane);
    const mid = s + len / 2;
    if ([lane, armLane, third].some((l) => reserved.some((r) => r.lane === l && r.to > s - 5 && r.from < s + len + 5))) return;
    // в своих полосах — ничего лишнего
    obstacles = obstacles.filter((o) => {
      if ((o.lane === lane || o.lane === armLane || o.lane === third) && o.s + o.p.len > s - 4 && o.s < s + len + 4 && !(o.v || o.k)) { give(o.type, o.obj); return false; }
      return true;
    });
    const obj = bake(makeWorkZone(len, armLane > lane ? 1 : -1, Math.abs(laneX(armLane)-laneX(lane))), { collapse: true });
    scene.add(obj);
    obstacles.push({ type: 'workzone', lane, x: laneX(lane), s, v: 0, obj, p: { ...PROPS.workzone, len } });
    const bucketS = mid - .8;
    const jumpS = bucketS + (Math.random()<.5 ? -1 : 1)*Math.min(16,len*.29);
    addObstacle('exarm', armLane, bucketS - PROPS.exarm.len/2);
    addObstacle('trench', third, jumpS - PROPS.trench.len/2);
    for(let j=-2;j<=2;j++){
      addCoin(armLane,bucketS+j*1.4,.42);
      addCoin(third,jumpS+j*1.55,.7+CFG.jumpHeight*.92*(1-(j/2)**2));
    }
    // Не допускаем встречный транспорт из следующего ряда на участок ремонта.
    for(const l of [lane,armLane,third]) reserved.push({lane:l,from:s-3,to:s+len+3});
    lastPass=[armLane+1,third+1];
    works = { from: s - 5, to: s + len + 5, open: third + 1 };
    nextWorks = s + len + rnd(1100, 1700);
    return len;
  }

  // ---------- правительственный кортеж: на скорости навстречу по двум полосам ----------
  // lanes — занятые полосы, open — индекс свободной (0..2). Встреча через ~110 м.
  function spawnMotorcade(d, speed, lanes, open) {
    // встреча — за пределом видимости: всё, что надо убрать с пути кортежа, ещё в тумане,
    // а видимые машины игрок успевает миновать сам (раньше они исчезали на глазах)
    const k = 1.6, meet = d + CFG.viewDistance + 12, n = 5, gapS = 7.5, hidden = d + CFG.viewDistance + 5;
    const types = ['police', 'govcar', 'govcar', 'govcar', 'police'];
    const far = d + (meet + n * gapS - d) * (1 + k) + 10;
    const openLane = open - 1;
    obstacles = obstacles.filter((o) => {
      if (lanes.includes(o.lane) && o.s > hidden && o.s < far) { give(o.type, o.obj); return false; }
      // в свободной полосе убираем то, что не перепрыгнуть (машины, автобусы у остановок)
      if (o.lane === openLane && o.p.block && o.s > hidden && o.s < meet + n * gapS + 30) { give(o.type, o.obj); return false; }
      // прохожие на тротуаре (там, где кортеж встретит) уходят — с тротуара должно быть куда деться
      if (o.type === 'walker' && o.s > hidden && o.s < far) { give(o.type, o.obj); return false; }
      return true;
    });
    for (const lane of lanes) reserved.push({ lane, from: d + 12, to: far });
    convoy = { from: d + 12, to: meet + n * gapS + 20, open };
    const list = [];
    lanes.forEach((lane, li) => {
      for (let i = 0; i < n; i++) {
        const sm = meet + i * gapS + li * 3.5;           // точка встречи этой машины
        const o = addObstacle(types[i], lane, d + (sm - d) * (1 + k), 1);
        o.k = k;
        list.push(o);
      }
    });
    return list;
  }

  // reachDown — высокий прыжок NOMAD ENERGY: монеты под курьером тоже считаются
  function collect(px, py, ph, d, reachDown = false) {
    let n = 0;
    for (const c of coins) {
      if (c.taken || Math.abs(c.s - d) > 0.9 || Math.abs(c.x - px) > 0.9) continue;
      if ((!reachDown && c.y < py - 0.4) || c.y > py + ph + 0.4) continue;
      c.taken = 0.0001;
      n++;
    }
    coinsTaken += n;
    return n;
  }

  reset();
  return { addGate, clearVehicles, stopsNear: (a, b) => stopsBetween(a, b).length > 0, busStops, clearAhead, requestRing(){wantRing=true;}, setToyCheck(fn){toyAt=fn;}, warmTraffic, stock:()=>[...Object.values(pools).flat(),...Object.values(powerPool).flat()], setRoofSource(fn){roofSource=fn;}, setDropSource(fn){dropAt=fn;}, get word(){return word;}, get letterIndex(){return letterIndex;}, changeRoad, made, setWinterCheck: (fn) => { isWinter = fn; }, get works() { return works; }, get jam() { return jam; }, spawnMotorcade, setStopsCheck: (fn) => { stopsBetween = fn; }, setLrtCheck: (fn,end=()=>0,prepare=()=>{}) => { underLrt = fn; railEnd=end; prepareTrain=prepare; }, spawnConvoy, addCoinAt, collectPower, setGateCheck: (fn) => { gateBetween = fn; }, setDeliveryCheck: (fn) => { deliveryNear = fn; }, reset, update, hit, groundAt, collect, spawn: (type, lane, s, v = 0) => addObstacle(type, lane, s, v), get coins() { return coinsTaken; }, get obstacles() { return obstacles; }, get _powers() { return powers; }, set quiet(v) { quiet = v; }, magnet(t) { magnetT = t; }, get magnetT() { return magnetT; }, setMagnetY(y) { magnetY = y; }, get quiet() { return quiet; } };
}





