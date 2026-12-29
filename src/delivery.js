// Точки доставки — заведения у тротуара: павильон с прилавком, за прилавком
// продавец, на прилавке ждёт новый заказ. Курьер сам перебегает на тротуар
// (полоса 2): у прилавка он отдаёт сумку и забирает новую. Пробежал мимо — −10 с.
import * as THREE from 'three';
import { skipHiddenTransforms } from './perf.js';
import { CFG, avenue, laneX as centerX } from './config.js';
import { bake } from './bake.js';
import { createVenues } from './venues.js';
export { setKioskModel } from './venues.js';
import { makeTakeaway, makeSnack, makeBag, BAGS, RIVAL_BAG } from './courier.js';
import { slab } from './goods.js';
import { makePed } from './people.js';
import { createParcelLocker } from './parcelLocker.js';

const SKINS = [0xd9a77e, 0xc68f63, 0xe3b590, 0xb07a52];
const CLOTHES = [0xe94f37, 0x3b6bd6, 0x2a9d5c, 0x7b4fc9, 0xf09a2a, 0x2b2f3a, 0xffffff];
const pick = (a) => a[(Math.random() * a.length) | 0];
const mat = (c, r = 0.75) => new THREE.MeshStandardMaterial({ color: c, roughness: r });

// Получатель: простой человечек, протягивает руки к дороге (вдоль -X)
function makePerson(kind) {
  // продавец из Blender: стоит лицом к дороге (−X) и протягивает руки с заказом
  const ped = makePed({ kind, anim: 'offer', t: 0.5 });
  if (ped) {
    ped.children[0].rotation.y = -Math.PI / 2;
    ped.userData.ped.own = true;
    const hands = new THREE.Object3D();
    hands.position.set(-0.55, 1.36, 0);
    ped.add(hands);
    ped.userData.hands = hands;
    return ped;
  }
  const g = new THREE.Group();
  const skin = mat(pick(SKINS)), top = mat(pick(CLOTHES)), legs = mat(pick([0x2c3a57, 0x3a3a3a, 0x5b4636]));
  const cap = (r, l, m, x, y, z, rx = 0, rz = 0) => {
    const o = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 4, 10), m);
    o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = true;
    g.add(o);
    return o;
  };
  cap(0.08, 0.7, legs, 0, 0.45, -0.1);
  cap(0.08, 0.7, legs, 0, 0.45, 0.1);
  const body = cap(0.2, 0.42, top, 0, 1.2, 0);
  body.scale.set(0.8, 1, 1.05);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), skin);
  head.position.set(0, 1.68, 0);
  g.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(pick([0x1e1612, 0x3a2a1a, 0x6b4a2a])));
  hair.position.set(0.01, 1.7, 0);
  g.add(hair);
  // руки вперёд (к дороге)
  cap(0.05, 0.42, top, -0.28, 1.32, -0.17, 0, Math.PI / 2);
  cap(0.05, 0.42, top, -0.28, 1.32, 0.17, 0, Math.PI / 2);
  for (const z of [-0.17, 0.17]) {
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), skin);
    h.position.set(-0.52, 1.32, z);
    g.add(h);
  }
  const hands = new THREE.Object3D();
  hands.position.set(-0.62, 1.42, 0);
  g.add(hands);
  g.userData.hands = hands;
  return g;
}

function signTexture(color) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = color; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill();
  g.strokeStyle = '#ffffff'; g.lineWidth = 10; g.stroke();
  // коробка-сумка
  g.fillStyle = '#ffffff';
  g.fillRect(84, 70, 88, 76);
  g.fillStyle = color; g.fillRect(84, 92, 88, 6);
  g.fillStyle = '#ffffff';
  g.font = '900 30px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('ТАПСЫРЫС', 128, 186);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Соперник движется рядом с игровой полосой и не участвует в столкновениях.
function makeRival(){
  const g=new THREE.Group(),dark=mat(0x202534),red=mat(0xd02a2c),metal=mat(0x93aabd);
  const light=mat(0xfff5ce),jacket=mat(0xc4232a),pants=mat(0x34333f);
  function oval(m,x,y,z,w,h,d){
    const o=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),m);
    o.position.set(x,y,z);o.scale.set(w,h,d);g.add(o);return o;
  }
  function rod(m,r,a,b){
    const v=new THREE.Vector3(...a),end=new THREE.Vector3(...b);
    const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,v.distanceTo(end),8),m);
    o.position.lerpVectors(v,end,.5);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),end.sub(v).normalize());g.add(o);
  }
  const wheels=[];
  for(const z of [-.59,.59]){
    const hub=new THREE.Group();hub.position.set(0,.253,z);
    const tyre=new THREE.Mesh(new THREE.TorusGeometry(.196,.057,7,20),dark);
    tyre.rotation.y=Math.PI/2;hub.add(tyre);
    for(let i=0;i<5;i++){
      const spoke=new THREE.Mesh(new THREE.BoxGeometry(.055,.28,.022),metal);
      spoke.rotation.x=i*Math.PI/5;hub.add(spoke);
    }
    bake(hub,{collapse:true});hub.userData.keep=true;g.add(hub);wheels.push(hub);
  }
  oval(red,0,.486,.394,.263,.227,.483);
  oval(dark,0,.694,.237,.227,.077,.405);
  oval(red,0,.656,-.495,.242,.384,.136).rotation.x=.26;
  oval(red,0,.487,-.585,.115,.071,.283);
  rod(dark,.105,[0,.285,-.46],[0,.285,.21]);
  rod(metal,.034,[0,.255,-.59],[0,1.045,-.414]);
  rod(dark,.032,[-.351,1.049,-.405],[.351,1.049,-.405]);
  oval(light,0,1.046,-.493,.116,.085,.056);
  oval(new THREE.MeshStandardMaterial({color:0xff2211,emissive:0xff1600}),0,.543,.832,.133,.055,.045);
  for(const s of [-1,1]){
    rod(metal,.012,[s*.218,1.05,-.409],[s*.344,1.233,-.43]);
    oval(dark,s*.344,1.23,-.43,.062,.045,.024);
    rod(pants,.089,[s*.114,.793,.118],[s*.19,.638,-.243]);
    rod(pants,.071,[s*.19,.638,-.243],[s*.153,.394,-.076]);
    oval(light,s*.153,.376,-.15,.075,.051,.134);
    rod(jacket,.068,[s*.178,1.273,-.014],[s*.267,1.033,-.137]);
    rod(jacket,.055,[s*.267,1.033,-.137],[s*.286,1.047,-.378]);
    oval(dark,s*.286,1.047,-.397,.058,.055,.077);
  }
  oval(jacket,0,1.046,.049,.228,.342,.162).rotation.x=-.22;
  oval(red,0,1.53,-.074,.193,.217,.207);
  oval(dark,0,1.526,-.164,.197,.127,.167);
  oval(light,0,1.54,-.056,.042,.214,.2);
  const bag=makeBag(RIVAL_BAG);
  bag.position.set(0,1.091,.328);bag.rotation.x=-.14;g.add(bag);
  const rack=new THREE.Mesh(new THREE.BoxGeometry(.43,.043,.394),dark);
  rack.position.set(0,.78,.748);g.add(rack);
  bake(g,{collapse:true});
  g.userData.wheels=wheels;
  return g;
}

export function makeRover(){
  const g=new THREE.Group(),wheels=[];
  // лист 09: белый скруглённый корпус, тёмный «визор» с глазами, оранжевые полосы, лидар и флажок
  const shell=mat(0xf4f0f2),dark=mat(0x23232e),aqua=mat(0x15a3ad),orange=mat(0xff7a1f),grey=mat(0x4a4a58);
  const led=new THREE.MeshStandardMaterial({color:0x9ff4ff,emissive:0x35dcf2,emissiveIntensity:1.3});
  const tail=new THREE.MeshStandardMaterial({color:0xff4a3a,emissive:0xff1c10,emissiveIntensity:1});
  function box(m,x,y,z,w,h,d,parent=g){
    const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);
    o.position.set(x,y,z);parent.add(o);return o;
  }
  // корпус лежит вдоль Z: скруглённый контур сбоку, фаски по краям
  function hull(m,w,h,l,x,y,z,r,b,parent=g){const o=new THREE.Mesh(slab(l,h,w,r,b),m);o.rotation.y=Math.PI/2;o.position.set(x,y,z);parent.add(o);return o;}
  hull(dark,.56,.17,.86,0,.23,0,.06,.02);
  hull(shell,.66,.34,.90,0,.47,0,.1,.05);
  for(const s of [-1,1]){
    const front=s<0;
    hull(dark,.52,.19,.05,0,.52,s*.45,.02,.012);
    for(const x of [-.13,.13])box(front?led:tail,x,.53,s*.482,front?.09:.17,front?.035:.03,.012);
    for(const x of [-.24,.24])box(led,x,.315,s*.452,.1,.03,.02);
    // косые полосы на борту
    for(let i=0;i<4;i++){const o=box(orange,s*.333,.44,.02+i*.085,.008,.19,.038);o.rotation.x=.5;}
    for(const z of [-.308,0,.308]){
      const wheel=new THREE.Group();
      wheel.position.set(s*.33,.136,z);
      for(const [r,w,m] of [[.136,.11,dark],[.088,.118,orange],[.074,.124,grey],[.03,.13,dark]]){
        const disk=new THREE.Mesh(new THREE.CylinderGeometry(r,r,w,18),m);
        disk.rotation.z=Math.PI/2;wheel.add(disk);
      }
      for(let k=0;k<9;k++){const lug=box(dark,0,Math.cos(k/9*6.283)*.136,Math.sin(k/9*6.283)*.136,.105,.022,.03,wheel);lug.rotation.x=k/9*6.283;}
      bake(wheel,{collapse:true});wheel.userData.keep=true;g.add(wheel);wheels.push(wheel);
    }
  }
  // мачта с флажком заметна над припаркованными автомобилями
  box(dark,-.27,1.05,.36,.016,.95,.016);
  const flag=new THREE.Shape();flag.moveTo(0,0);flag.lineTo(.3,-.09);flag.lineTo(0,-.19);flag.closePath();
  const cloth=new THREE.Mesh(new THREE.ExtrudeGeometry(flag,{depth:.012,bevelEnabled:false}),orange);cloth.position.set(-.265,1.52,.354);g.add(cloth);
  const lid=new THREE.Group();
  lid.position.set(0,.66,-.44);
  hull(shell,.67,.075,.90,0,.02,.44,.035,.03,lid);
  box(grey,0,.062,.72,.17,.014,.042,lid);
  for(const [r,h,y,m] of [[.075,.05,.085,grey],[.07,.035,.127,led],[.078,.022,.155,shell]]){const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,18),m);o.position.set(0,y,.2);lid.add(o);}
  bake(lid,{collapse:true});lid.userData.keep=true;g.add(lid);
  bake(g,{collapse:true});
  g.userData={wheels,lid};
  return g;
}

export function createDelivery(scene) {
  const rider=makeRival(),rover=makeRover();
  rider.visible=rover.visible=false;
  skipHiddenTransforms(rider); skipHiddenTransforms(rover);
  scene.add(rider,rover);
  const boxStart=new THREE.Vector3(),rackPoint=new THREE.Vector3();
  let pickupTime=-1,lastZ=0,lastAhead=0;
  let departure=null;
  function clearDeparture(){
    if(!departure)return;
    departure.bag.removeFromParent();
    departure.vehicle.visible=false;
    departure=null;
  }
  function racePose(dt,left,ahead,race){
    if(departure){
      const {vehicle,bag,robot}=departure;
      const dz=13*dt;
      vehicle.position.z-=dz;
      bag.position.z-=dz;
      for(const wheel of vehicle.userData.wheels)wheel.rotation.x-=dz/(robot ? .136 : .253);
      if(vehicle.position.z < -CFG.viewDistance-4 || race)clearDeparture();
      else return;
    }
    if(!race || ahead>85 || race.won && race.lead< -6){
      rider.visible=rover.visible=false;
      return;
    }
    const {robot,lost,lead,won}=race;
    const rival=robot?rover:rider;
    const side=left?-1:1;
    const trackX=centerX(left?(avenue.leftWalk):2);
    if(lost && pickupTime<0){
      pickupTime=0;
      nextBag.getWorldPosition(boxStart);
      boxStart.z+=ahead;
      scene.attach(nextBag);
      missed=true;
    }
    if(lost)pickupTime+=dt;
    const exit=Math.max(0,pickupTime-.48);
    // Погрузка занимает 0.31 с. Затем догоняем темп игрока и плавно уезжаем.
    const travel=Math.max(0,12-ahead);
    const start=Math.min(travel,7);
    const launch=Math.max(0,pickupTime-.31);
    const z=lost ? -12.32+start-13*launch*launch/(.7+launch) : -lead;

    const pullIn=won?0:THREE.MathUtils.smoothstep(20-ahead,0,8)*(1-THREE.MathUtils.smoothstep(exit,0,.54));
    const x=trackX+side*(-.79+.99*pullIn);
    if(rival.visible){
      const roll=(z-lastZ+ahead-lastAhead)/(robot ? .136 : .253);
      for(const wheel of rival.userData.wheels)wheel.rotation.x+=roll;
    }
    lastZ=z;lastAhead=ahead;
    rival.visible=true;
    rival.position.set(x,CFG.curbHeight,z);
    rival.rotation.y=side*(lost ? .17*Math.sin(Math.min(1,exit/.54)*Math.PI):-.14*Math.sin(pullIn*Math.PI));
    if(robot){
      const open=won?0:THREE.MathUtils.smoothstep(18-ahead,0,6);
      rover.userData.lid.rotation.x=-1.58*open*(1-THREE.MathUtils.smoothstep(pickupTime,.31,.48));
    }
    if(lost){
      const u=Math.min(1,pickupTime/.31);
      rackPoint.set(x,robot ? .51 : .95,z+(robot ? 0 : .748));
      nextBag.position.copy(boxStart);nextBag.position.z-=ahead;
      nextBag.position.lerp(rackPoint,u*u*(3-2*u));
      nextBag.position.y+=.38*Math.sin(Math.PI*u);
      if(robot)nextBag.scale.setScalar(1-.55*u);
    }
  }
  const root = new THREE.Group();
  root.position.y=CFG.curbHeight-.15;
  skipHiddenTransforms(root);
  scene.add(root);
  const laneX = CFG.walkLaneX;
  const counterX = laneX + 0.95;               // лицевая сторона прилавка — сразу у полосы
  const kioskL=5;
  const venues=createVenues();
  let pendingDistrict=null,preferredFood=null;
  const kiosk=venues.root;
  kiosk.position.x=counterX;
  root.add(kiosk);
  const lockerModel=createParcelLocker();
  lockerModel.root.position.set(laneX+1.55,.15,0);root.add(lockerModel.root);
  const lamp=new THREE.PointLight(0xffdfae,5,4.5,1.5);
  lamp.position.set(.34,2.46,0);
  // Keep the point-light count constant across pickups to avoid shader variants.
  scene.add(lamp); lamp.intensity=0;
  skipHiddenTransforms(kiosk); skipHiddenTransforms(lockerModel.root);

  // продавец за прилавком, лицом к улице
  // Reuse each skeleton, mixer and outfit. Only the selected citizen is attached.
  const citizens=new Map();
  function citizen(kind){
    if(!citizens.has(kind)){
      const obj=makePerson(kind);
      skipHiddenTransforms(obj);
      citizens.set(kind,obj);
    }
    return citizens.get(kind);
  }
  let person = citizen('seller');
  root.add(person);
  let customer = false, locker = false, departed = false;
  const orders=[makeSnack('coffee'),makeSnack('doner'),makeTakeaway(),makeTakeaway(true)];
  let orderIndex=-1;
  function takeOrder(){
    if(locker)return lockerModel.take();
    if(!customer)return null;
    const choices=orders.filter((_,i)=>i!==orderIndex);
    const item=choices[Math.floor(Math.random()*choices.length)];
    orderIndex=orders.indexOf(item);
    item.removeFromParent();
    item.rotation.set(0,0,0);
    item.scale.setScalar(1);
    return item;
  }
  const personPos = () => person.position.set(customer ? laneX + 1.2 : counterX + 0.75, 0.15, 0.4);
  personPos();

  // новый заказ на прилавке — сумка цвета следующего заказа
  const nextM = new THREE.MeshStandardMaterial({ roughness: 0.6 });
  const nextBag = new THREE.Group();
  const nb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), nextM);
  nb.position.y = 0.21;
  nextBag.add(nb);
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 0.44), mat(0xffffff, 0.6));
  strap.position.y = 0.3;
  nextBag.add(strap);
  const loop=new THREE.Mesh(new THREE.TorusGeometry(.09,.014,5,12,Math.PI),mat(0x213347));
  loop.position.y=.42;
  loop.rotation.y=Math.PI/2;
  nextBag.add(loop);
  nextBag.position.set(counterX + 0.1, 1.28, -0.9);
  root.add(nextBag);

  // круглая метка «ТАПСЫРЫС» на крыше — видно издалека
  const signMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const sign = new THREE.Mesh(new THREE.CircleGeometry(1.05, 40), signMat);
  sign.position.set(counterX + 1.6, 5.3, kioskL / 2 - 0.3);
  sign.rotation.y = -0.35;
  root.add(sign);
  const signPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.2, 6), mat(0x5b6270, 0.5));
  signPole.position.set(counterX + 1.6, 4.4, kioskL / 2 - 0.3);
  root.add(signPole);
  // прыгающая стрелка над прилавком
  const arrowMat = new THREE.MeshBasicMaterial();
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.6, 4), arrowMat);
  arrow.rotation.x = Math.PI;
  root.add(arrow);
  // светящийся круг на тротуаре у прилавка — «стань сюда»
  const ringMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.8, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.95, 40), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(laneX, 0.17, 0);
  root.add(ring);
  // дорожка из стрелок на тротуаре перед точкой — подсказывает перестроиться
  const guideM = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false });
  const guides = [];
  for (let i = 1; i <= 6; i++) {
    const c = new THREE.Mesh(new THREE.CircleGeometry(0.35, 3), guideM);
    c.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
    c.position.set(laneX, 0.17, i * 6);
    guides.push(c); root.add(c);
  }

  let color = null, held = null, flight = null, time = 0, missed = false;

  function setColor(pal, next) {
    nextM.color.set(next.bag);
    if (color === pal.bag) return;
    color = pal.bag;
    if (signMat.map) signMat.map.dispose();
    signMat.map = signTexture(pal.bag);
    signMat.needsUpdate = true;
    ringMat.color.set(pal.bag);
    arrowMat.color.set(pal.bag);
    guideM.color.set(pal.bag);
  }

  // новая точка: другое заведение и продавец, новый заказ на прилавке
  function renew(district = 'left', direct = false, departing=null, isLocker=false, food=null) {
    preferredFood=food;
    clearDeparture();
    if(departing){
      const vehicle=departing.robot?rover:rider;
      const bag=nextBag.clone(true);
      scene.add(bag);
      departure={vehicle,bag,robot:departing.robot};
    }else rider.visible=rover.visible=false;
    pickupTime=-1;
    nextBag.scale.setScalar(1);
    root.add(nextBag);
    nextBag.position.set(counterX+.1,1.28,-.9);
    nextBag.rotation.set(0,0,0);
    locker = isLocker;
    customer = direct || locker;
    lockerModel.reset(locker ? Math.floor(Math.random()*2) : 0);
    lockerModel.root.visible=locker;
    departed = false;
    kiosk.visible = sign.visible = signPole.visible = !customer;
    if (flight) { flight.bag.removeFromParent(); flight = null; }
    if (held) { held.removeFromParent(); held = null; }
    root.remove(person);
    person = citizen(customer && !locker ? pick(['man','woman','youth']) : 'seller');
    if(person.userData.ped)person.children[0].rotation.y=-Math.PI/2;
    person.visible=!locker;
    personPos();
    root.add(person);
    pendingDistrict=customer ? null : district;
    nextBag.visible = !customer;
    missed = false;
  }

  // Клиенту передаём упаковку, в ресторане меняем курьерский короб.
  const to=new THREE.Vector3(), facing=new THREE.Quaternion();
  function handover(bag) {
    nextBag.visible = false;
    if (!bag) return;
    flight = { bag, t: 0, from: bag.position.clone(), fromQ: bag.quaternion.clone() };
  }
  // пробежал мимо — метка гаснет
  function miss() { missed = true; }

  // s — позиция точки на маршруте, d — дистанция игрока
  function update(dt, s, d, pal, next = pal, left = false) {
    time += dt;
    setColor(pal, next);
    const ahead = s - d;
    root.visible = !departed && ahead < CFG.viewDistance && ahead > -30;
    // Не пропускаем заведения при рестарте до следующей точки.
    if(root.visible && pendingDistrict!==null){
      venues.next(pendingDistrict,preferredFood);
      pendingDistrict=null;
    }
    root.position.z = -ahead;
    root.rotation.y = left ? Math.PI : 0;
    root.position.x = left ? centerX(avenue.leftWalk) + laneX : centerX(2) - laneX;
    lamp.intensity=root.visible && kiosk.visible ? 5 : 0;
    if(lamp.intensity)lamp.position.set(root.position.x+(left?-1:1)*(counterX+.34),root.position.y+2.46,-ahead);
    sign.rotation.y = left ? Math.PI + 0.35 : -0.35;
    sign.position.z = signPole.position.z = (left ? -1 : 1) * (kioskL/2 - 0.3);
    guides.forEach((g,i) => {
      g.position.z = (left ? -6 : 6)*(i+1);
      g.rotation.z = (left ? -1 : 1)*Math.PI/2;
    });
    const pulse = 1 + 0.12 * Math.sin(time * 6);
    ring.scale.setScalar(pulse);
    ring.visible = arrow.visible = !missed && !held && !flight;
    guideM.opacity = missed ? 0 : 0.35 + 0.25 * Math.abs(Math.sin(time * 5));
    arrow.position.set(counterX + (locker?.6:.2), (locker?2.75:2.25) + 0.18 * Math.abs(Math.sin(time * 4)), 0);
    arrow.rotation.y = time * 2;
    person.visible=!locker && ahead<78;
    if(locker && root.visible)lockerModel.update(dt);
    if(!locker && root.visible && ahead<55 && person.userData.ped?.receive){
      const progress=held ? 1 : flight ? Math.min(1,flight.t+dt/(customer ? .34:.45)) : -1;
      // В локальных координатах поворот к приближающемуся курьеру зеркален.
      const side=left ? -1 : 1;
      const facing=customer ? .72 : .32;
      person.children[0].rotation.y=-Math.PI/2+side*facing*THREE.MathUtils.smoothstep(ahead,1,9);
      person.userData.ped.receive(time,ahead,side,progress,missed,person.userData.hands);
    }
    if (flight) {
      flight.t=Math.min(1,flight.t+dt/(customer ? .34 : .45));
      const u=flight.t,e=u*u*(3-2*u);
      if(locker)lockerModel.target(to);
      else person.userData.hands.getWorldPosition(to);
      flight.bag.position.lerpVectors(flight.from,to,e);
      flight.bag.position.y+=Math.sin(Math.PI*u)*(customer ? .045 : .32);
      const angle=customer ? (left ? .2 : -.2) : (left ? Math.PI/2 : -Math.PI/2);
      if(locker)lockerModel.targetRotation(facing);
      else facing.setFromAxisAngle(THREE.Object3D.DEFAULT_UP,angle);
      flight.bag.quaternion.slerpQuaternions(flight.fromQ,facing,e);
      if(u>=1){
        if(locker)lockerModel.insert(flight.bag);
        else {person.userData.hands.attach(flight.bag);flight.bag.position.set(0,0,0);}
        held = flight.bag;
        flight = null;
      }
    }
  }

  return { get food(){return customer?null:venues.food;}, get speaker(){return locker?null:person;}, update, racePose, handover, takeOrder, renew, miss, get locker(){return locker?lockerModel.stats:null;}, depart() { departed = true; root.visible = false; lamp.intensity=0; } };
}



