// Мир: бесконечная дорога в три полосы, тротуары и придорожные объекты.
// Персонаж стоит на месте (z = 0, бежит в сторону -Z), а мир едет навстречу.
// Дорога и тротуар — длинные полосы с прокруткой текстуры, объекты по бокам
// переиспользуются: уехал за камеру — переставляем далеко вперёд.
// Временные «дома»-коробки дают глубину; на этапе 3 их заменит Астана.
import * as THREE from 'three';
import { CFG } from './config.js';
import { makeBuilding, makeFlag, makeBusStop } from './city.js';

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

// асфальт с разметкой: текстура на 12 м дороги
const ROAD_TILE = 12;
function roadTexture() {
  return canvasTex(512, 1024, (g, w, h) => {
    g.fillStyle = '#41444b';
    g.fillRect(0, 0, w, h);
    // зерно асфальта
    for (let i = 0; i < 9000; i++) {
      const v = 50 + Math.random() * 40 | 0;
      g.fillStyle = `rgba(${v},${v},${v + 4},0.5)`;
      g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    // пятна
    for (let i = 0; i < 14; i++) {
      g.fillStyle = `rgba(30,32,36,${0.08 + Math.random() * 0.1})`;
      g.beginPath();
      g.ellipse(Math.random() * w, Math.random() * h, 20 + Math.random() * 60, 30 + Math.random() * 90, 0, 0, 7);
      g.fill();
    }
    const mx = (x) => (x / (CFG.roadHalf * 2) + 0.5) * w; // метры → пиксели
    const my = (m) => m / ROAD_TILE * h;
    g.fillStyle = '#f2f2ee';
    // сплошные у бордюров
    g.fillRect(mx(-CFG.roadHalf + 0.25), 0, 10, h);
    g.fillRect(mx(CFG.roadHalf - 0.25) - 10, 0, 10, h);
    // прерывистые между полосами: 3 м штрих, 3 м разрыв
    for (const lx of [-CFG.laneWidth / 2, CFG.laneWidth / 2]) {
      for (let m = 0; m < ROAD_TILE; m += 6) g.fillRect(mx(lx) - 6, my(m), 12, my(3));
    }
  });
}

// тротуарная плитка: текстура на 4 м
const WALK_TILE = 4;
function walkTexture() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#cfc8ba';
    g.fillRect(0, 0, w, h);
    const n = 8, s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const v = 190 + Math.random() * 30 | 0;
      g.fillStyle = `rgb(${v},${v - 6},${v - 16})`;
      g.fillRect(i * s + 1.5, j * s + 1.5, s - 3, s - 3);
    }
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
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xe9e6df, roughness: 0.8 });
  for (const s of [-1, 1]) {
    const walk = new THREE.Mesh(new THREE.PlaneGeometry(CFG.sidewalk, len), walkMat);
    walk.rotation.x = -Math.PI / 2;
    walk.position.set(s * (CFG.roadHalf + CFG.sidewalk / 2), 0.15, NEAR - len / 2);
    walk.receiveShadow = true;
    scene.add(walk);
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.17, len), curbMat);
    curb.position.set(s * (CFG.roadHalf + 0.05), 0.075, NEAR - len / 2);
    scene.add(curb);
  }
  scrollers.push({ tex: walkTex, tile: WALK_TILE });

  // газон за тротуаром и земля до горизонта
  const lawn = new THREE.Mesh(
    new THREE.PlaneGeometry(400, len + 200),
    new THREE.MeshStandardMaterial({ color: 0x86c45e, roughness: 1 }),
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
    obj.position.z = z;
    scene.add(obj);
    const p = { obj, spacing, side, kind, onRecycle };
    props.push(p);
    return p;
  }
  function place(p) {
    const s = dNow - p.obj.position.z;
    if (p.onRecycle) p.onRecycle(p);
    p.obj.visible = !clearFn(p.side, s, p.kind);
  }

  // фонари через 24 м, на каждом втором — флаг Казахстана
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x5b6270, roughness: 0.5, metalness: 0.4 });
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xfff0c0, emissiveIntensity: 0.4 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd9a531, metalness: 0.7, roughness: 0.3 });
  function lamp(s, withFlag) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 6.5, 8), poleMat);
    pole.position.y = 3.25;
    pole.castShadow = true;
    g.add(pole);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.03, 6, 12), goldMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 2.6;
    g.add(ring);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.08), poleMat);
    arm.position.set(-s * 0.65, 6.4, 0);
    g.add(arm);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.25), lampMat);
    head.position.set(-s * 1.3, 6.32, 0);
    g.add(head);
    if (withFlag) {
      const f = makeFlag();
      f.position.set(0, 4.6, 0);
      f.rotation.y = Math.PI / 2; // полотнище вдоль дороги, видно с дороги
      g.add(f);
    }
    g.position.x = s * (CFG.roadHalf + 0.5);
    return g;
  }
  for (const s of [-1, 1]) {
    let i = 0;
    for (let z = NEAR; z > NEAR - span(24); z -= 24) addProp(lamp(s, (i++ % 2) === 0), z - (s > 0 ? 12 : 0), 24, s, 'lamp');
  }

  // деревья по краю тротуара
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a5636, roughness: 1 });
  const leafMats = [0x4f9b3f, 0x5aa846, 0x3f8a3a].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, flatShading: true }));
  function tree(s) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 1.8, 6), trunkMat);
    trunk.position.y = 0.9;
    g.add(trunk);
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 0), leafMats[(Math.random() * 3) | 0]);
    crown.position.y = 2.6;
    crown.scale.set(1, 1.15, 1);
    crown.castShadow = true;
    g.add(crown);
    g.position.x = s * (CFG.roadHalf + CFG.sidewalk - 0.7);
    return g;
  }
  for (const s of [-1, 1]) for (let z = NEAR; z > NEAR - span(12); z -= 12) addProp(tree(s), z - 6, 12, s, 'tree');

  // остановки «АЯЛДАМА» — изредка, по очереди с разных сторон
  for (const s of [-1, 1]) {
    const stop = makeBusStop();
    stop.position.x = s * (CFG.roadHalf + CFG.sidewalk - 1.4);
    stop.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2;
    addProp(stop, -40 - (s > 0 ? 75 : 0), span(150), s, 'stop');
  }

  // дома: набор готовых вариантов в стиле Астаны, при каждом повторе — новый
  const pool = [];
  for (let i = 0; i < 34; i++) pool.push(makeBuilding());
  const takeBuilding = () => pool.splice((Math.random() * pool.length) | 0, 1)[0];
  function setBuilding(p) {
    if (p.current) { p.obj.remove(p.current); pool.push(p.current); }
    const b = takeBuilding();
    p.current = b;
    // фасадом к дороге
    b.rotation.y = p.side > 0 ? -Math.PI / 2 : Math.PI / 2;
    const depth = new THREE.Box3().setFromObject(b).getSize(new THREE.Vector3());
    b.position.set(0, 0, (Math.random() - 0.5) * 3);
    p.obj.position.x = p.side * (CFG.roadHalf + CFG.sidewalk + 4 + depth.x / 2 + Math.random() * 2);
    p.obj.add(b);
  }
  for (const s of [-1, 1]) {
    for (let z = NEAR; z > NEAR - span(26); z -= 26) {
      const p = addProp(new THREE.Group(), z - (s > 0 ? 13 : 0), 26, s, 'building', setBuilding);
      setBuilding(p);
    }
  }

  // ---------- движение ----------
  function update(dt, speed, d = dNow) {
    dNow = d;
    const dz = speed * dt;
    for (const s of scrollers) s.tex.offset.y += dz / s.tile;
    for (const p of props) {
      p.obj.position.z += dz;
      if (p.obj.position.z > NEAR) { p.obj.position.z -= span(p.spacing); place(p); }
    }
  }
  // новый забег или новая карта зон — пересчитать видимость всех объектов
  function refresh(d, fn = clearFn) {
    clearFn = fn;
    dNow = d;
    for (const p of props) p.obj.visible = !clearFn(p.side, d - p.obj.position.z, p.kind);
  }

  return { update, refresh };
}
