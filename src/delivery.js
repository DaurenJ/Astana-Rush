// Точки доставки: получатель на тротуаре, столб-метка «ТАПСЫРЫС» цвета сумки
// и светящийся круг на правой полосе. Сумка курьера перелетает получателю в руки.
import * as THREE from 'three';
import { CFG } from './config.js';

const SKINS = [0xd9a77e, 0xc68f63, 0xe3b590, 0xb07a52];
const CLOTHES = [0xe94f37, 0x3b6bd6, 0x2a9d5c, 0x7b4fc9, 0xf09a2a, 0x2b2f3a, 0xffffff];
const pick = (a) => a[(Math.random() * a.length) | 0];
const mat = (c, r = 0.75) => new THREE.MeshStandardMaterial({ color: c, roughness: r });

// Получатель: простой человечек, протягивает руки к дороге (вдоль -X)
function makePerson() {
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
  let person = makePerson();
  root.add(person);
  const sideX = CFG.roadHalf + 0.9;            // правый тротуар у бордюра
  person.position.set(sideX, 0.15, 0);

  // столб с круглой меткой
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 4.2, 8), mat(0x5b6270, 0.5));
  pole.position.set(sideX + 0.9, 2.25, -0.6);
  root.add(pole);
  // яркая метка, повёрнута к игроку (не зависит от освещения)
  const signMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const sign = new THREE.Mesh(new THREE.CircleGeometry(1.05, 40), signMat);
  sign.position.set(sideX + 0.9, 4.9, -0.6);
  sign.rotation.y = -Math.PI / 4;
  root.add(sign);
  // прыгающая стрелка над получателем
  const arrowMat = new THREE.MeshBasicMaterial();
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.6, 4), arrowMat);
  arrow.rotation.x = Math.PI;
  root.add(arrow);

  // светящийся круг на правой полосе
  const ringMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.8, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 1.1, 40), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(CFG.laneWidth, 0.03, 0);
  root.add(ring);

  let color = null, held = null, flight = null, time = 0;

  function setColor(pal) {
    if (color === pal.bag) return;
    color = pal.bag;
    if (signMat.map) signMat.map.dispose();
    signMat.map = signTexture(pal.bag);
    signMat.needsUpdate = true;
    ringMat.color.set(pal.bag);
    arrowMat.color.set(pal.bag);
  }

  // новая точка: другой получатель, руки пустые
  function renew() {
    if (held) { held.removeFromParent(); held = null; }
    root.remove(person);
    person = makePerson();
    person.position.set(sideX, 0.15, 0);
    root.add(person);
  }

  // сумка (уже в мире) летит дугой в руки получателю
  function handover(bag) {
    if (!bag) return;
    flight = { bag, t: 0, from: bag.position.clone(), fromQ: bag.quaternion.clone() };
  }

  // s — позиция точки на маршруте, d — дистанция игрока
  function update(dt, s, d, pal) {
    time += dt;
    setColor(pal);
    const ahead = s - d;
    root.visible = ahead < CFG.viewDistance && ahead > -30;
    root.position.z = -ahead;
    const pulse = 1 + 0.12 * Math.sin(time * 6);
    ring.scale.setScalar(pulse);
    arrow.position.set(sideX, 2.45 + 0.18 * Math.abs(Math.sin(time * 4)), 0);
    arrow.rotation.y = time * 2;
    arrow.visible = !held && !flight;
    if (flight) {
      flight.t = Math.min(1, flight.t + dt / 0.45);
      const u = flight.t, e = u * u * (3 - 2 * u);
      const to = new THREE.Vector3();
      person.userData.hands.getWorldPosition(to);
      const p = flight.from.clone().lerp(to, e);
      p.y += Math.sin(Math.PI * u) * 1.1;            // дуга
      flight.bag.position.copy(p);
      flight.bag.rotateY(dt * 6);
      if (u >= 1) { // поймал
        person.userData.hands.attach(flight.bag);
        flight.bag.position.set(0, -0.05, 0);
        flight.bag.rotation.set(0, -Math.PI / 2, 0);
        held = flight.bag;
        flight = null;
      }
    }
  }

  return { update, handover, renew };
}
