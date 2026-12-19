import { skipHiddenTransforms, uploadInstances } from './perf.js';
// LRT «Tarlan Astana»: эстакада над разделителем проспекта на левом берегу,
// синий беспилотный поезд с орнаментом и застеклённые станции.
// Участки эстакады задаёт маршрут (landmarks.lrtSegments): начало и конец в метрах.
import { t } from './i18n.js';
import * as THREE from 'three';
import { bake, toFloat } from './bake.js';
import { CFG } from './config.js';

const SPAN = 30;           // пролёт между опорами, м
const DECK_Y = 7.0;        // высота полотна (ниже — поезд лучше видно с дороги)
const STATIONS = [['БӘЙТЕРЕК', 'Байтерек'], ['МИНИСТРЛІКТЕР ҮЙІ', 'Дом министерств'], ['ҰЛТТЫҚ МУЗЕЙ', 'Национальный музей'],
  ['МЫҢЖЫЛДЫҚ АЛЛЕЯСЫ', 'Аллея тысячелетия'], ['EXPO', 'EXPO'], ['ӘУЕЖАЙ', 'Аэропорт']];

function tex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };

export function createLRT(scene) {
  const X = -(CFG.roadHalf + CFG.median / 2);       // ось разделителя
  const concrete = new THREE.MeshStandardMaterial({ color: 0xdcd8d0, roughness: 0.85, emissive: 0x3c3a36 });   // снизу не зеленеет от травы
  const concreteDark = new THREE.MeshStandardMaterial({ color: 0xc4bfb5, roughness: 0.9, emissive: 0x34322e });
  const underside = new THREE.MeshBasicMaterial({ color: 0x9d9a93 });   // низ полотна — ровный серый бетон
  const rail = new THREE.MeshStandardMaterial({ color: 0x8d939a, roughness: 0.4, metalness: 0.7 });

  // пролёт: опора-«молоток» и кусок полотна длиной SPAN (опора в начале пролёта)
  const safety=new THREE.MeshStandardMaterial({color:0xffbd33,emissive:0x523000});
  function makeSpan() {
    const g = new THREE.Group();
    g.add(box(1.5, DECK_Y - 0.6, 1.5, concrete, 0, (DECK_Y - 0.6) / 2, 0));
    for(const y of [.58,1.05])g.add(box(1.515,.14,1.515,safety,0,y,0));
    g.add(box(5.2, 1.0, 1.9, concreteDark, 0, DECK_Y - 0.4, 0));
    const deck = box(7.4, 0.8, SPAN, [concrete, concrete, concrete, underside, concrete, concrete], 0, DECK_Y + 0.4, -SPAN / 2);
    g.add(deck);
    g.add(box(7.6, 0.25, SPAN, [concreteDark, concreteDark, concreteDark, underside, concreteDark, concreteDark], 0, DECK_Y + 0.05, -SPAN / 2));                 // нижняя кромка
    for (const sx of [-1, 1]) g.add(box(0.2, 0.35, SPAN, concrete, sx * 3.6, DECK_Y + 0.97, -SPAN / 2)); // низкие бортики — поезд видно снизу
    for (const x of [-2.4, -1.0, 1.0, 2.4]) g.add(box(0.1, 0.12, SPAN, rail, x, DECK_Y + 0.86, -SPAN / 2));
    // контактной сети нет — у LRT питание снизу; столбики освещения
    g.add(box(0.1, 2.2, 0.1, rail, 3.5, DECK_Y + 1.9, -SPAN / 2));
    g.children[0].castShadow = true;   // тень только от опоры — полотно не затемняет дорогу
    return g;
  }
  // Все пролёты одинаковые. Храним единственную геометрию каждого элемента
  // и передаём смещения видимых копий одним буфером на элемент.
  const spanModel = bake(makeSpan());
  const matrix = new THREE.Matrix4(), want = new Set();
  const spanBatches = spanModel.children.map(part => {
    part.updateMatrix();
    const batch = new THREE.InstancedMesh(part.geometry, part.material, Math.ceil((CFG.viewDistance + 100) / SPAN) + 2);
    batch.count = 0;
    batch.frustumCulled = false;
    batch.castShadow = part.castShadow;
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(batch);
    return { batch, local: part.matrix };
  });

  // станция: стеклянный павильон на эстакаде и башня с эскалатором вниз
  const glass = new THREE.MeshStandardMaterial({ color: 0x9cc6e0, roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.55 });
  const frame = new THREE.MeshStandardMaterial({ color: 0xe9edf0, roughness: 0.4, metalness: 0.3, emissive: 0x3a3c3e });
  const signMat = new THREE.MeshStandardMaterial({ emissive: 0x222222, roughness: 0.4 });
  const station = new THREE.Group();
  {
    const L = 48;
    station.add(box(11, 0.5, L, concrete, 0, DECK_Y + 0.65, 0));                     // платформы шире полотна
    for (const sx of [-1, 1]) {
      station.add(box(0.15, 3.6, L, glass, sx * 5.4, DECK_Y + 3.6, 0));
      for (let z = -L / 2; z <= L / 2; z += 4) station.add(box(0.2, 3.6, 0.2, frame, sx * 5.4, DECK_Y + 3.6, z));
    }
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.2, L + 2, 24, 1, false, -Math.PI / 2, Math.PI), frame);
    roof.rotation.x = Math.PI / 2;
    roof.scale.set(1, 1, 0.35);
    roof.position.set(0, DECK_Y + 5.3, 0);
    station.add(roof);
    // башня с эскалатором и лифтом — к тротуару разделителя
    station.add(box(1.85, DECK_Y + 5, 6, glass, 0, (DECK_Y + 5) / 2, L / 2 + 3));
    station.add(box(4.2, 0.4, 6.2, frame, 0, DECK_Y + 5.2, L / 2 + 3));
    // табличка с названием — торцом к игроку
    const sign = box(9, 1.3, 0.2, signMat, 0, DECK_Y + 7.0, L / 2 + 0.2);
    station.add(sign);
  }
  bake(station);
  station.visible = false;
  skipHiddenTransforms(station);
  scene.add(station);

  // поезд: три вагона, синий с орнаментом, тёмная лента окон, белая крыша
  const sideTex = tex(512, 128, (c, w, h) => {
    c.fillStyle = '#1d63b5'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#f4f6f8'; c.fillRect(0, 0, w, 14);                             // крыша
    c.fillStyle = '#0f1a24'; c.fillRect(0, 26, w, 44);                            // окна
    for (let x = 0; x < w; x += 64) { c.fillStyle = '#2c4b66'; c.fillRect(x + 60, 26, 4, 44); }
    c.fillStyle = '#9fd3f5';                                                       // орнамент «қошқар мүйіз» по низу
    for (let x = 10; x < w; x += 48) {
      c.beginPath(); c.arc(x, 96, 10, Math.PI, 0); c.arc(x + 20, 96, 10, Math.PI, 0, true); c.lineWidth = 4; c.strokeStyle = '#9fd3f5'; c.stroke();
    }
    c.fillStyle = '#f2c230'; c.fillRect(0, 74, w, 4);
    c.fillStyle = '#ffffff'; c.font = '900 16px sans-serif'; c.fillText('TARLAN ASTANA', 20, 120);
  });
  const sideM = new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.4, metalness: 0.2 });
  const capM = new THREE.MeshStandardMaterial({ color: 0x1d63b5, roughness: 0.4, metalness: 0.2 });
  const roofM = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.5 });
  const frontM = new THREE.MeshStandardMaterial({ color: 0x0f1a24, roughness: 0.15, metalness: 0.4 });
  const lightM = new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xfff0c0, emissiveIntensity: 1 });
  const train = new THREE.Group();
  const CAR = 13, GAP = 0.6;
  for (let i = 0; i < 3; i++) {
    const car = new THREE.Mesh(new THREE.BoxGeometry(2.7, 3.2, CAR), [sideM, sideM, roofM, capM, capM, capM]);
    car.position.set(0, DECK_Y + 0.9 + 1.75, -i * (CAR + GAP));
    train.add(car);
  }
  // «носы» на обоих концах: скошенное лобовое стекло и фары
  for (const [z, dir] of [[CAR / 2, 1], [-(2 * (CAR + GAP)) - CAR / 2, -1]]) {
    const nose = box(2.7, 2.2, 1.2, capM, 0, DECK_Y + 0.9 + 1.25, z + dir * 0.6);
    train.add(nose);
    const ws = box(2.4, 1.2, 0.1, frontM, 0, DECK_Y + 0.9 + 2.6, z + dir * 0.35);
    ws.rotation.x = dir * 0.35;
    train.add(ws);
    for (const x of [-0.9, 0.9]) train.add(box(0.4, 0.14, 0.06, lightM, x, DECK_Y + 0.9 + 1.0, z + dir * 1.22));
  }
  // сдвигаем вагоны так, чтобы поезд занимал ровно [0, -TRAIN_LEN] от точки привязки (кончик носа)
  const NOSE = CAR / 2 + 1.2;
  let TRAIN_LEN = 3 * CAR + 2 * GAP + 2 * 1.2;
  for (const o of train.children) o.position.z -= NOSE;
  bake(train);
  train.visible = false;
  scene.add(train);

  let roofY=DECK_Y+4.25, service=null;
  // Подводим поезд к участку с трамплином заранее, пока он за горизонтом.
  function prepare(s){
    const seg=segs(s).find(g=>g.from<=s && g.to>s);
    if(seg)service={seg,s,dir:Math.random()<.5?-1:1};
  }
  let segs = () => [];
  const tr = { seg: null, s: 0, v: 0, lane: 1.2 };

  function segAt(s, segments) { return segments.find((g) => s >= g.from - 160 && s <= g.to + 20) || null; }

  function update(dt, d, holdNext=false) {
    // пролёты в зоне видимости
    want.clear();
    const segments = segs(d);
    for (const g of segments) {
      if (g.to < d - 40 || g.from > d + CFG.viewDistance + 60) continue;
      const k0 = Math.max(0, Math.floor((d - 40 - g.from) / SPAN)), k1 = Math.floor((Math.min(g.to, d + CFG.viewDistance + 60) - g.from) / SPAN);
      for (let k = k0; k <= k1; k++) want.add(g.from + k * SPAN);
    }
    for (const {batch, local} of spanBatches) {
      batch.count = 0;
      batch.visible = want.size > 0;
      for (const s of want) {
        matrix.makeTranslation(X, 0, d - s).multiply(local);
        batch.setMatrixAt(batch.count++, matrix);
      }
      uploadInstances(batch);
    }

    // станция — посередине участка
    const g = segAt(d, segments);
    let label = null;
    if (g) {
      const ahead = g.station - d;
      station.visible = ahead < 260 && ahead > -60;
      station.position.set(X, 0, -ahead);
      if (g !== station.userData.seg) {
        station.userData.seg = g;
        const [kz, ru] = g.name;
        if (signMat.map) signMat.map.dispose();
        signMat.map = tex(512, 72, (c, w, h) => {
          c.fillStyle = '#0d3a63'; c.fillRect(0, 0, w, h);
          c.fillStyle = '#f2c230'; c.fillRect(0, 0, 70, h);
          c.fillStyle = '#0d3a63'; c.font = '900 30px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('LRT', 35, h / 2);
          c.fillStyle = '#fff'; c.textAlign = 'left'; let fs = 34; c.font = `900 ${fs}px sans-serif`;
          while (c.measureText(kz).width > w - 90 && fs > 18) { fs -= 2; c.font = `900 ${fs}px sans-serif`; }
          c.fillText(kz, 84, h / 2 + 2);
        });
        signMat.needsUpdate = true;
      }
      if (ahead < 230 && ahead > 40) label = { name: 'LRT · TARLAN ASTANA', ru: t('станция «{0}»', t(g.name[1])) };
    } else station.visible = false;

    // поезд: идёт навстречу или в ту же сторону; ушёл из вида — новый рейс
    // поезд всегда целиком на эстакаде: полотно идёт от g.from до g.to + SPAN
    const deckLo = g ? g.from : 0, deckHi = g ? g.to + SPAN : 0;
    const clampHead = () => {
      // s — голова поезда; навстречу хвост дальше головы, попутно — ближе
      if (tr.v < 0) tr.s = Math.min(Math.max(tr.s, deckLo), deckHi - TRAIN_LEN);
      else tr.s = Math.min(Math.max(tr.s, deckLo + TRAIN_LEN), deckHi);
    };
    const respawn = () => {
      tr.v = Math.random() < 0.6 ? -15 : 15;
      tr.s = tr.v < 0 ? d + 125 : d + 60;
      clampHead();
    };
    if (g && tr.seg !== g) { tr.seg = g; respawn(); }
    if (tr.seg && g) {
      if(service?.seg===g && !service.ready){
        service.ready=true;
        tr.v=service.dir<0 ? -6 : 4;
        tr.s=service.s+99+(tr.v>0 ? TRAIN_LEN : 0);
      }
      const waiting=service?.seg===g && d<service.s+66;
      if(!waiting)tr.s += tr.v * dt;
      clampHead();                                     // доехал до конца эстакады — стоит в тупике
      let lo = tr.v < 0 ? tr.s : tr.s - TRAIN_LEN, hi = lo + TRAIN_LEN;
      if (!holdNext && (hi < d - 60 || (!waiting && tr.v > 0 && lo > d + 240))){
        respawn();
        lo=tr.v<0?tr.s:tr.s-TRAIN_LEN;hi=lo+TRAIN_LEN;
      }
      tr.lo=lo; tr.hi=hi;
      tr.speed=waiting?0:tr.v;
      // полотно рисуется только рядом (d-40 … d+200): за этими пределами поезд не показываем
      train.visible = hi >= d-40 && lo <= d+CFG.viewDistance+12;
      // Оба направления обслуживают дальний путь, ближний открыт для обхода.
      train.position.set(X - 1.7, 0, -(tr.s - d));
      train.rotation.y = tr.v < 0 ? 0 : Math.PI;
    } else { train.visible = false; tr.seg = null; }
    return label;
  }

  // поезд из Kenney Train Kit (assets/lrt.glb): голова, три средних вагона, хвост (та же голова задом)
  function setTrainModel(gltf) {
    const part = {};
    gltf.scene.traverse((o) => { if (o.isMesh) { let p = o; while (p.parent && !['head', 'mid'].includes(p.name)) p = p.parent; part[p.name] = o; } });
    if (!part.head || !part.mid) return;
    gltf.scene.updateMatrixWorld(true);
    const geo = (o) => { const g = toFloat(o.geometry.clone()); g.applyMatrix4(o.matrixWorld); return g; };
    const head = geo(part.head), mid = geo(part.mid), m = part.head.material;
    head.computeBoundingBox();
    mid.computeBoundingBox();
    const high=Math.max(head.boundingBox.max.y,mid.boundingBox.max.y);
    const scaleY=high>4.1 ? 4.1/high : 1;
    roofY=DECK_Y+.92+high*scaleY;
    const L = head.boundingBox.max.z - head.boundingBox.min.z, G = 0.35;
    while (train.children.length) train.remove(train.children[0]);
    const seq = ['head', 'mid', 'mid', 'mid', 'tail'];
    seq.forEach((k, i) => {
      const o = new THREE.Mesh(k === 'mid' ? mid : head, m);
      o.position.set(0, DECK_Y + 0.92, -L / 2 - i * (L + G));
      o.scale.y=scaleY;
      if (k === 'tail') o.rotation.y = Math.PI;
      train.add(o);
    });
    TRAIN_LEN = seq.length * L + (seq.length - 1) * G;
    bake(train);
  }

  // Проходимая часть эстакады. Оставляем место на спуск перед башней станции.
  function runway(s){
    const g=segs(s).find(seg=>s>=seg.from && s<seg.to);
    if(!g || Math.abs(g.station-s)<60)return 0;
    return s<g.station ? g.station-60 : g.to;
  }
  // Опоры стоят в начале каждого пролёта. У станции есть ещё кабина лифта.
  function crossingClear(from,to){
    const clearance=1.25;
    for(const seg of segs(from)){
      const k=Math.max(0,Math.ceil((from-clearance-seg.from)/SPAN));
      const pole=seg.from+k*SPAN;
      if(pole<=seg.to && pole<=to+clearance)return false;
      const lift=seg.station-27;
      if(lift+3.55>=from && lift-3.55<=to)return false;
    }
    return true;
  }
  return { crossingClear, runway, prepare, get roofY(){return roofY;}, farX:X-1.7, runnerX:X+1.7, runnerY:DECK_Y+.92, update, setSegments(fn) { segs = fn; }, setTrainModel, STATIONS, train, tr };
}


