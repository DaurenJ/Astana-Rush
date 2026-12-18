// Точки доставки — заведения у тротуара: павильон с прилавком, за прилавком
// продавец, на прилавке ждёт новый заказ. Курьер сам перебегает на тротуар
// (полоса 2): у прилавка он отдаёт сумку и забирает новую. Пробежал мимо — −10 с.
import * as THREE from 'three';
import { CFG, avenue, laneX as centerX } from './config.js';
import { disposeGeometries } from './bake.js';
import { createVenues } from './venues.js';
export { setKioskModel } from './venues.js';
import { makeTakeaway, makeSnack } from './courier.js';
import { makePed } from './people.js';

const SKINS = [0xd9a77e, 0xc68f63, 0xe3b590, 0xb07a52];
const CLOTHES = [0xe94f37, 0x3b6bd6, 0x2a9d5c, 0x7b4fc9, 0xf09a2a, 0x2b2f3a, 0xffffff];
const pick = (a) => a[(Math.random() * a.length) | 0];
const mat = (c, r = 0.75) => new THREE.MeshStandardMaterial({ color: c, roughness: r });

// Получатель: простой человечек, протягивает руки к дороге (вдоль -X)
function makePerson(customer = false) {
  // продавец из Blender: стоит лицом к дороге (−X) и протягивает руки с заказом
  const ped = makePed({ kind: customer ? pick(['man', 'woman', 'youth']) : 'seller', anim: 'offer', t: 0.5 });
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

export function createDelivery(scene) {
  const root = new THREE.Group();
  scene.add(root);
  const laneX = CFG.walkLaneX;
  const counterX = laneX + 0.95;               // лицевая сторона прилавка — сразу у полосы
  const kioskL=5;
  const venues=createVenues();
  let pendingDistrict=null;
  const kiosk=venues.root;
  kiosk.position.x=counterX;
  root.add(kiosk);
  const lamp=new THREE.PointLight(0xffdfae,5,4.5,1.5);
  lamp.position.set(.34,2.46,0);
  kiosk.add(lamp);

  // продавец за прилавком, лицом к улице
  let person = makePerson();
  root.add(person);
  let customer = false, departed = false;
  const orders=[makeSnack('coffee'),makeSnack('doner'),makeTakeaway(),makeTakeaway(true)];
  let orderIndex=0;
  function takeOrder(){
    if(!customer)return null;
    const item=orders[orderIndex];
    orderIndex=(orderIndex+1)%orders.length;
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
  function renew(district = 'left', direct = false) {
    customer = direct;
    departed = false;
    kiosk.visible = sign.visible = signPole.visible = !customer;
    if (flight) { flight.bag.removeFromParent(); flight = null; }
    if (held) { held.removeFromParent(); held = null; }
    root.remove(person);
    if(person.userData.ped) {
      // SkeletonUtils создаёт отдельные скелеты. Текстуры одежды общие.
      person.traverse(o=>{ if(o.isSkinnedMesh) o.skeleton.dispose(); });
    } else {          // у старого человечка свои геометрии и материалы; у модели — общие
      disposeGeometries(person);
      person.traverse((o) => { if (o.material) o.material.dispose(); });
    }
    person = makePerson(customer);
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
      venues.next(pendingDistrict);
      pendingDistrict=null;
    }
    root.position.z = -ahead;
    root.rotation.y = left ? Math.PI : 0;
    root.position.x = left ? centerX(avenue.yard ? -1 : -3) + laneX : centerX(2) - laneX;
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
    arrow.position.set(counterX + 0.2, 2.25 + 0.18 * Math.abs(Math.sin(time * 4)), 0);
    arrow.rotation.y = time * 2;
    if(root.visible && ahead<55 && person.userData.ped?.receive){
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
      person.userData.hands.getWorldPosition(to);
      flight.bag.position.lerpVectors(flight.from,to,e);
      flight.bag.position.y+=Math.sin(Math.PI*u)*(customer ? .045 : .32);
      const angle=customer ? (left ? .2 : -.2) : (left ? Math.PI/2 : -Math.PI/2);
      facing.setFromAxisAngle(THREE.Object3D.DEFAULT_UP,angle);
      flight.bag.quaternion.slerpQuaternions(flight.fromQ,facing,e);
      if(u>=1){
        person.userData.hands.attach(flight.bag);
        flight.bag.position.set(0,0,0);
        held = flight.bag;
        flight = null;
      }
    }
  }

  return { update, handover, takeOrder, renew, miss, depart() { departed = true; root.visible = false; } };
}
