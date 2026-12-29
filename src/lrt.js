import { skipHiddenTransforms, uploadInstances } from './perf.js';
// LRT «Tarlan Astana»: эстакада над разделителем проспекта на левом берегу,
// синий беспилотный поезд с орнаментом и застеклённые станции.
// Участки эстакады задаёт маршрут (landmarks.lrtSegments): начало и конец в метрах.
import { t } from './i18n.js';
import * as THREE from 'three';
import { bake } from './bake.js';
import { CFG } from './config.js';
import { makePed } from './people.js';

const SPAN = 30;           // пролёт между опорами, м
const DECK_Y = 7.0;        // высота полотна (ниже — поезд лучше видно с дороги)
export const STATIONS = [
  ['ӘУЕЖАЙ','Аэропорт'],['АТАМЕКЕН','Атамекен'],['ЕСІЛ','Есиль'],
  ['МӘҢГІЛІК ЕЛ','Мәңгілік Ел'],['АСТАНА ЖҰЛДЫЗЫ','Астана Жұлдызы'],['НҰРА','Нура'],
  ['УНИВЕРСИТЕТ','Университет'],['ҰЛЫ ДАЛА','Ұлы Дала'],['АСТАНА АРЕНА','Астана Арена'],
  ['ЖЕКПЕ-ЖЕК САРАЙЫ','Дворец единоборств'],['СЫҒАНАҚ','Сыганак'],['БӘЙТЕРЕК','Байтерек'],
  ['МИНИСТРЛІКТЕР ҮЙІ','Дом министерств'],['ҰЛТТЫҚ МУЗЕЙ','Национальный музей'],['ТЕАТР','Театр'],
  ['МЫҢЖЫЛДЫҚ АЛЛЕЯСЫ','Аллея тысячелетия'],['ЖІБЕК ЖОЛЫ','Жібек жолы'],['НҰРЛЫ ЖОЛ','Нурлы Жол']
].map(([kz,ru],i)=>[kz,ru,101+i]);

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
  const rail = new THREE.MeshStandardMaterial({ color: 0x8d939a, roughness: 0.4, metalness: 0.7 });

  // пролёт: опора-«молоток» и кусок полотна длиной SPAN (опора в начале пролёта)
  const safety=new THREE.MeshStandardMaterial({color:0xffbd33,emissive:0x523000});
  // Опора как на настоящей линии: прямой ствол плавно расходится кверху двумя «рукавами»,
  // между ними на лицевой стороне — V-образный паз. На ней лежит коробчатая балка.
  const PIER_TOP = DECK_Y - .82, SHAFT = .8, WING = 2.55;
  // Правая половина сечения плиты: тонкий карниз со ступенькой, широкий свес и плавный изгиб к узкому низу.
  const GIRDER = [[3.8, DECK_Y + .8], [3.8, DECK_Y + .6], [3.72, DECK_Y + .57], [3.72, DECK_Y + .36]];
  for (const p of new THREE.CubicBezierCurve(new THREE.Vector2(3.6, DECK_Y + .3), new THREE.Vector2(2.75, DECK_Y + .16), new THREE.Vector2(2.35, DECK_Y - .1), new THREE.Vector2(2.06, PIER_TOP + .06)).getPoints(8)) GIRDER.push([p.x, p.y]);
  const SECTION = [...GIRDER, ...[...GIRDER].reverse().map(([x, y]) => [-x, y])];
  // Низ балки: своя поверхность с фактурой бетона, под ней сердцевина чуть меньше, чтобы плоскости не спорили.
  const CORE = GIRDER.map(([x, y], i) => i < 4 ? [x, y] : [x - .1, y + .1]), CORE_RING = [...CORE, ...[...CORE].reverse().map(([x, y]) => [-x, y])];
  const HALF = [GIRDER[3], ...GIRDER.slice(4)], SOFFIT = [...HALF, ...[...HALF].reverse().map(([x, y]) => [-x, y])];
  const ACROSS = [0]; for (let i = 1; i < SOFFIT.length; i++) ACROSS.push(ACROSS[i - 1] + Math.hypot(SOFFIT[i][0] - SOFFIT[i - 1][0], SOFFIT[i][1] - SOFFIT[i - 1][1]));
  const WIDE = ACROSS.at(-1), BELLY = ACROSS[HALF.length - 1] / WIDE;            // где кончается изгиб и начинается плоское дно
  const RIBS = [6, 12, 18, 24], LAMPS = [3, 9, 15, 21, 27];                         // метры от опоры
  const soffitDay = tex(1024, 512, (c, w, h) => {
    const m = w / SPAN, e0 = BELLY * h, e1 = h - e0;
    c.fillStyle = '#c9c4ba'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 10; i++) { c.fillStyle = `rgba(${i % 2 ? '255,250,240' : '96,90,80'},${.03 + (i * 37 % 10) / 130})`; c.fillRect(i * 3 * m, 0, 3 * m, h); }   // блоки отлиты в разные дни
    for (let i = 0; i < 260; i++) { const x = Math.random() * w, y = Math.random() * h, q = 8 + Math.random() * 46, g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, Math.random() < .55 ? 'rgba(92,86,76,.09)' : 'rgba(255,252,244,.1)'); g.addColorStop(1, 'rgba(120,115,105,0)'); c.fillStyle = g; c.fillRect(x - q, y - q, q * 2, q * 2); }
    // потёки от карниза вниз по изгибу
    for (let i = 0; i < 70; i++) { const x = Math.random() * w, l = e0 * (.25 + Math.random() * .7), a = .06 + Math.random() * .13, up = i % 2; const g = c.createLinearGradient(0, up ? 0 : h, 0, up ? l : h - l); g.addColorStop(0, `rgba(70,64,54,${a})`); g.addColorStop(1, 'rgba(70,64,54,0)'); c.fillStyle = g; c.fillRect(x, up ? 0 : h - l, 2 + Math.random() * 7, l); }
    // тень у опор и под карнизом
    for (const [x0, x1] of [[0, 3.2 * m], [w, w - 3.2 * m]]) { const g = c.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, 'rgba(40,36,30,.5)'); g.addColorStop(1, 'rgba(40,36,30,0)'); c.fillStyle = g; c.fillRect(Math.min(x0, x1), 0, 3.2 * m, h); }
    for (const [y0, y1] of [[0, 34], [h, h - 34]]) { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, 'rgba(40,36,30,.4)'); g.addColorStop(1, 'rgba(40,36,30,0)'); c.fillStyle = g; c.fillRect(0, Math.min(y0, y1), w, 34); }
    // тёмная полоса рядом с рёбрами
    for (const u of RIBS) { const x = u * m, g = c.createLinearGradient(x - 22, 0, x + 22, 0); g.addColorStop(0, 'rgba(40,36,30,0)'); g.addColorStop(.5, 'rgba(40,36,30,.42)'); g.addColorStop(1, 'rgba(40,36,30,0)'); c.fillStyle = g; c.fillRect(x - 22, 0, 44, h); }
    // швы опалубки и отверстия от стяжек
    c.fillStyle = 'rgba(66,60,52,.62)'; for (let u = 3; u < SPAN; u += 6) c.fillRect(u * m - 1, 0, 2, h); for (const y of [e0, h / 2, e1]) c.fillRect(0, y - 1, w, 2);
    c.fillStyle = 'rgba(255,252,245,.35)'; for (let u = 3; u < SPAN; u += 6) c.fillRect(u * m + 1, 0, 1, h); for (const y of [e0, h / 2, e1]) c.fillRect(0, y + 1, w, 1);
    for (let u = 1; u < SPAN; u += 2) for (const y of [e0 * .55, e0 + 30, h / 2 - 30, h / 2 + 30, e1 - 30, h - e0 * .55]) { c.fillStyle = 'rgba(58,53,46,.7)'; c.beginPath(); c.arc(u * m, y, 1.6, 0, 7); c.fill(); }
    // смотровой люк
    c.fillStyle = 'rgba(88,84,77,.75)'; c.fillRect(17 * m, h * .53, 30, 44); c.strokeStyle = 'rgba(48,44,38,.8)'; c.lineWidth = 2; c.strokeRect(17 * m, h * .53, 30, 44);
  });
  // ночью: тёплые пятна от светильников и бирюзовый отсвет вдоль кромок
  const soffitNight = tex(512, 256, (c, w, h) => {
    const m = w / SPAN, e0 = BELLY * h;
    c.fillStyle = '#1a1713'; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'lighter';
    for (const u of LAMPS) { c.save(); c.translate(u * m, h / 2); c.scale(1, 1.75); const g = c.createRadialGradient(0, 0, 0, 0, 0, 3.4 * m); g.addColorStop(0, 'rgba(255,196,120,.95)'); g.addColorStop(.3, 'rgba(226,150,80,.5)'); g.addColorStop(1, 'rgba(120,70,30,0)'); c.fillStyle = g; c.fillRect(-60, -80, 120, 160); c.restore(); }
    for (const y of [e0, h - e0]) { const g = c.createLinearGradient(0, y - 26, 0, y + 26); g.addColorStop(0, 'rgba(0,110,125,0)'); g.addColorStop(.5, 'rgba(20,175,190,.6)'); g.addColorStop(1, 'rgba(0,110,125,0)'); c.fillStyle = g; c.fillRect(0, y - 26, w, 52); }
    c.globalCompositeOperation = 'source-over'; c.fillStyle = 'rgba(0,0,0,.45)'; for (let u = 3; u < SPAN; u += 6) c.fillRect(u * m - .5, 0, 1, h); for (const u of RIBS) c.fillRect(u * m - 4, 0, 8, h);
  });
  for (const t of [soffitDay, soffitNight]) { t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; }
  const soffit = new THREE.MeshStandardMaterial({ map: soffitDay, emissiveMap: soffitDay, emissive: 0x8a8a88, roughness: .92, side: THREE.DoubleSide });
  const ledLine = new THREE.MeshBasicMaterial({ color: 0xcfd6d8 }), ledLamp = new THREE.MeshBasicMaterial({ color: 0xe9e4d8 });
  function setNight(on) {
    soffit.emissiveMap = on ? soffitNight : soffitDay; soffit.emissive.setHex(on ? 0xffffff : 0x8a8a88);
    ledLine.color.setHex(on ? 0x35e6ee : 0xcfd6d8); ledLamp.color.setHex(on ? 0xffe2ad : 0xe9e4d8);
  }
  // поверхность низа вдоль пути: us — метры, at(u, смещение) → [x, z]
  function soffitStrip(us, at) {
    const v = [], uv = [], id = [], n = SOFFIT.length;
    us.forEach((u, i) => SOFFIT.forEach(([o, y], k) => { const [x, z] = at(u, o); v.push(x, y, z); uv.push(u / SPAN, ACROSS[k] / WIDE); if (i && k) { const b = i * n + k, a = b - n; id.push(a - 1, b - 1, a, a, b - 1, b); } }));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(id); g.computeVertexNormals();
    return new THREE.Mesh(g, soffit);
  }
  // поперечное ребро: повторяет изгиб и выступает на 7 см
  const ribShape = () => { const sh = new THREE.Shape(), q = HALF.map(([x, y], i) => { const k = Math.min(1, i / 4); return [x + .05 * k, y - .07 * k]; }); [...q, ...[...q].reverse().map(([x, y]) => [-x, y])].forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y)); return sh; };
  const sectionShape = (ring = SECTION) => { const sh = new THREE.Shape(); ring.forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y)); return sh; };
  const rust = new THREE.MeshStandardMaterial({ color: 0x7d5238, roughness: .6, metalness: .35 });      // рельсы
  const plate = new THREE.MeshStandardMaterial({ color: 0xb9c6d1, roughness: .45, metalness: .25, emissive: 0x20262b });   // мостик между путями
  const seam = new THREE.MeshStandardMaterial({ color: 0x77736b, roughness: 1 });
  const white = new THREE.MeshStandardMaterial({ color: 0xe6ecf1, roughness: .5, emissive: 0x34383b, side: THREE.DoubleSide });
  // Перила: белые изогнутые стойки и тонкие прутья, секция 2 м
  const bars = tex(256, 128, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.strokeStyle = '#fff'; const line = (x, lw, k) => { c.lineWidth = lw; c.beginPath(); c.moveTo(x, h); c.bezierCurveTo(x - k, h * .7, x + k, h * .35, x, 0); c.stroke(); }; for (const x of [0, w]) line(x, 30, 9); for (let i = 1; i < 11; i++) line(i * w / 11, 6, 9); c.fillStyle = '#fff'; c.fillRect(0, h - 9, w, 9); });
  bars.colorSpace = THREE.NoColorSpace; bars.wrapS = THREE.RepeatWrapping;
  const fence = new THREE.MeshStandardMaterial({ color: 0xe6ecf1, roughness: .5, emissive: 0x34383b, side: THREE.DoubleSide, alphaMap: bars, transparent: true, depthWrite: false });
  const FENCE = [[3.7, .8], [3.8, 1], [3.8, 1.2], [3.7, 1.42], [3.66, 1.58]];
  // лента перил вдоль пути: us — метры, at(u, смещение) → [x, z]
  function fenceStrip(us, at, side) {
    const v = [], uv = [], id = [], n = FENCE.length;
    us.forEach((u, i) => FENCE.forEach(([o, y], k) => { const [x, z] = at(u, side * o); v.push(x, DECK_Y + y, z); uv.push(u / 2, k / (n - 1)); if (i && k) { const b = i * n + k, a = b - n; id.push(a - 1, a, b - 1, a, b, b - 1); } }));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(id); g.computeVertexNormals();
    return new THREE.Mesh(g, fence);
  }
  function makePier() {
    const g = new THREE.Group();
    const flare = (sh, q) => sh.bezierCurveTo(q * SHAFT, 4.5, q * (SHAFT + .5), PIER_TOP - .95, q * WING, PIER_TOP - .52);
    const solid = (sh, d) => { const e = new THREE.ExtrudeGeometry(sh, { depth: d - .16, bevelEnabled: true, bevelThickness: .08, bevelSize: .08, bevelOffset: -.08, bevelSegments: 1, curveSegments: 9 }); e.translate(0, 0, -(d - .16) / 2); const o = new THREE.Mesh(e, concreteDark); g.add(o); return o; };
    const core = new THREE.Shape(); core.moveTo(-SHAFT, 0); core.lineTo(SHAFT, 0); core.lineTo(SHAFT, 3.1); flare(core, 1); core.lineTo(WING, PIER_TOP - .12); core.lineTo(WING - .12, PIER_TOP);
    core.lineTo(-WING + .12, PIER_TOP); core.lineTo(-WING, PIER_TOP - .12); core.lineTo(-WING, PIER_TOP - .52); core.bezierCurveTo(-(SHAFT + .5), PIER_TOP - .95, -SHAFT, 4.5, -SHAFT, 3.1);
    solid(core, 1.22);
    for (const q of [-1, 1]) { const w = new THREE.Shape(); w.moveTo(q * .1, 0); w.lineTo(q * SHAFT, 0); w.lineTo(q * SHAFT, 3.1); flare(w, q); w.lineTo(q * WING, PIER_TOP - .12); w.lineTo(q * (WING - .12), PIER_TOP); w.lineTo(q * .95, PIER_TOP); w.quadraticCurveTo(q * .3, PIER_TOP - 1.1, q * .1, 3.5); solid(w, 1.6); }
    for (const x of [-1.5, 1.5]) g.add(box(.7, .12, .8, rail, x, PIER_TOP + .04, 0));   // опорные части
    return g;
  }
  function makeSpan() {
    const g = new THREE.Group();
    g.add(...makePier().children);
    const e = new THREE.ExtrudeGeometry(sectionShape(CORE_RING), { depth: SPAN, bevelEnabled: false }); e.translate(0, 0, -SPAN);
    g.add(new THREE.Mesh(e, concreteDark), soffitStrip([0, SPAN], (u, o) => [o, -u]));
    // стык пролётов над опорой
    { const q = new THREE.ExtrudeGeometry(sectionShape(), { depth: .16, bevelEnabled: false }); q.translate(0, -DECK_Y, 0); q.scale(1.004, 1.012, 1); q.translate(0, DECK_Y - .006, -.08); g.add(new THREE.Mesh(q, seam)); }
    for (const u of RIBS) { const q = new THREE.ExtrudeGeometry(ribShape(), { depth: .34, bevelEnabled: false }); q.translate(0, 0, -u - .17); g.add(new THREE.Mesh(q, concreteDark)); }
    const LOW = PIER_TOP + .06;
    for (const u of LAMPS) g.add(box(.34, .1, 1.3, seam, 0, LOW - .05, -u), box(.24, .03, 1.16, ledLamp, 0, LOW - .115, -u));   // светильники
    for (const q of [-1, 1]) {
      g.add(box(.07, .07, SPAN - 1.7, ledLine, q * 2.12, LOW - .02, -SPAN / 2));                                                    // световая линия по кромке
      g.add(box(.1, .1, SPAN - 1.7, seam, q * .95, LOW - .1, -SPAN / 2));                                                           // кабельные трубы
    }
    g.add(box(.13, PIER_TOP - .5, .13, white, SHAFT + .1, (PIER_TOP - .5) / 2 - .6, -.45));                                      // водосток вдоль опоры
    for (const side of [-1, 1]) {
      for (let j = 0; j < 24; j++) g.add(box(2.1, .06, .5, concrete, side * 1.7, DECK_Y + .83, -.62 - 1.25 * j));   // шпалы
      for (const x of [1, 2.4]) g.add(box(.1, .14, SPAN, rust, side * x, DECK_Y + .88, -SPAN / 2));
      g.add(box(.13, .12, SPAN, safety, side * 3.08, DECK_Y + 1.06, -SPAN / 2));                                 // жёлтый контактный рельс
      for (let j = 0; j < 10; j++) g.add(box(.09, .24, .16, seam, side * 3.08, DECK_Y + .9, -1.5 - 3 * j), box(.2, .16, .22, safety, side * 3.08, DECK_Y + 1.07, -1.5 - 3 * j));
      g.add(box(.42, .1, SPAN, concrete, side * 3.48, DECK_Y + .85, -SPAN / 2));                                 // кабельный лоток
    }
    g.add(box(.84, .05, SPAN, plate, 0, DECK_Y + 1.03, -SPAN / 2), box(.62, .22, SPAN, seam, 0, DECK_Y + .9, -SPAN / 2));   // мостик
    for (let i = 0; i < 3; i++) g.children[i].castShadow = true;   // тень только от опоры — полотно не затемняет дорогу
    return g;
  }
  // Все пролёты одинаковые. Храним единственную геометрию каждого элемента
  // и передаём смещения видимых копий одним буфером на элемент.
  const spanModel = bake(makeSpan());
  const matrix = new THREE.Matrix4(), want = new Set();
  // Перила отдельно, кусками по 6 м: у станции их нет, там платформа.
  const FENCE_L = 6, fenceModel = new THREE.Group();
  for (const q of [-1, 1]) fenceModel.add(fenceStrip([0, FENCE_L], (u, o) => [o, -u], q), box(.12, .1, FENCE_L, white, q * 3.66, DECK_Y + 1.62, -FENCE_L / 2));
  bake(fenceModel);
  const batches = (model, max) => model.children.map(part => {
    part.updateMatrix();
    const batch = new THREE.InstancedMesh(part.geometry, part.material, max);
    batch.count = 0;
    batch.frustumCulled = false;
    batch.castShadow = part.castShadow;
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(batch);
    return { batch, local: part.matrix };
  });
  const spanMax = Math.ceil((CFG.viewDistance + 100) / SPAN) + 2, spanBatches = batches(spanModel, spanMax), fenceBatches = batches(fenceModel, spanMax * SPAN / FENCE_L), fenceAt = new Set();

  // станция: стеклянный павильон на эстакаде и башня с эскалатором вниз
  const glass = new THREE.MeshStandardMaterial({ color: 0x4695b1, roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.74 });
  const frame = new THREE.MeshStandardMaterial({ color: 0xe9edf0, roughness: 0.4, metalness: 0.3, emissive: 0x3a3c3e });
  const signMat = new THREE.MeshBasicMaterial();
  const stripLight=new THREE.MeshBasicMaterial({color:0xffefc3});
  const trim=new THREE.MeshStandardMaterial({color:0x09698a,emissive:0x022734});
  frame.side=THREE.DoubleSide;
  const station = new THREE.Group();
  {
    const L = 48;
    station.add(box(11, 0.5, L, concrete, 0, DECK_Y + 0.65, 0));                     // платформы шире полотна
    for (const sx of [-1, 1]) {
      station.add(box(0.15, 3.6, L, glass, sx * 5.4, DECK_Y + 3.6, 0));
      for (let z = -L / 2; z <= L / 2; z += 4) station.add(box(0.2, 3.6, 0.2, frame, sx * 5.4, DECK_Y + 3.6, z));
    }
    // Витражный зал с арочным навесом и тонкими поперечными рёбрами.
    function canopy(radius,length,z,m){
      const roof=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,length,28,1,true,-Math.PI/2,Math.PI),m);
      roof.rotation.x=-Math.PI/2;roof.scale.set(1,1,.37);
      roof.position.set(0,DECK_Y+5.3,z);station.add(roof);
    }
    canopy(6.2,L+3,0,frame);
    for(let z=-24;z<=24;z+=6)canopy(6.26,.15,z,trim);
    // Внутри: светлый свод с рёбрами и линиями ламп.
    const inside=(radius,length,z,m)=>{
      const o=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,length,24,1,true,-Math.PI/2,Math.PI),m);
      o.rotation.x=-Math.PI/2;o.scale.set(1,1,.37);o.position.set(0,DECK_Y+5.3,z);station.add(o);
    };
    const vault=new THREE.MeshBasicMaterial({color:0xd5dee3,side:THREE.BackSide}), rib=new THREE.MeshBasicMaterial({color:0x2f87a6,side:THREE.BackSide});
    inside(6.12,L+2.8,0,vault);
    for(let z=-24;z<=24;z+=4)inside(6.06,z%8?.12:.34,z,rib);
    for(const x of [-3.4,0,3.4])station.add(box(.34,.07,L+2,stripLight,x,DECK_Y+5.3+.37*Math.sqrt(6*6-x*x)-.08,0));
    // Приподнятые платформы: плитка, жёлтая линия у края, табло и орнамент-пояс.
    const tile=new THREE.MeshStandardMaterial({color:0xe7e2d6,roughness:.7,emissive:0x2c2a26}), seam=new THREE.MeshStandardMaterial({color:0xbfb9ab,roughness:.8,emissive:0x24221f});
    const board=tex(512,160,(c,w,h)=>{
      c.fillStyle='#08131f';c.fillRect(0,0,w,h);c.fillStyle='#f2c230';c.fillRect(0,0,w,8);
      c.textBaseline='middle';c.font='900 50px sans-serif';c.fillStyle='#ffce57';c.fillText('LRT → НҰРЛЫ ЖОЛ',22,56);
      c.font='700 42px sans-serif';c.fillStyle='#eaf6ff';c.fillText('Пойыз · поезд',22,118);c.textAlign='right';c.fillStyle='#6df0c2';c.fillText('2 мин',w-22,118);
    });
    const boardM=new THREE.MeshBasicMaterial({map:board});
    for(const side of [-1,1]){
      station.add(box(1.62,.42,L,tile,side*4.58,DECK_Y+1,0),box(.26,.03,L,safety,side*3.95,DECK_Y+1.215,0));
      for(let z=-22;z<=22;z+=2)station.add(box(1.2,.012,.05,seam,side*4.72,DECK_Y+1.213,z));
      for(const z of [16,-6]){
        const face=new THREE.Mesh(new THREE.PlaneGeometry(2.1,.66),boardM);face.position.set(side*4.35,DECK_Y+4.35,z+.09);
        station.add(face,box(2.2,.76,.14,trim,side*4.35,DECK_Y+4.35,z),box(.06,1.6,.06,frame,side*4.35,DECK_Y+5.4,z));
      }
    }
    for(const side of [-1,1]){
      station.add(box(.38,.65,L+3,trim,side*6.07,DECK_Y+5.15,0));
      station.add(box(.41,.08,L+3,stripLight,side*6.07,DECK_Y+4.95,0));
      station.add(box(.36,.58,L+1,frame,side*5.48,DECK_Y+1.3,0));
      station.add(box(.36,.08,L+1,stripLight,side*5.48,DECK_Y+1.61,0));
      station.add(box(.18,1.32,9.4,signMat,side*5.62,DECK_Y+3.46,0));
      station.add(box(.12,.04,L,safety,side*3.63,DECK_Y+.905,0));
      for(let z=-20;z<=20;z+=8){
        const brace=box(.16,4.3,.22,frame,side*5.57,DECK_Y+3.26,z);
        brace.rotation.x=(Math.abs(z)%16===4 ? .55 : -.55);station.add(brace);
      }
    }
    // башня с эскалатором и лифтом — к тротуару разделителя
    station.add(box(1.85, DECK_Y, 6, glass, 0, DECK_Y / 2, L / 2 + 3));
    for(const side of [-1,1])station.add(box(.09,DECK_Y,.1,frame,side*.87,DECK_Y/2,L/2+6));
    station.add(box(4.2,.59,6.2,trim,0,DECK_Y-.34,L/2+3));
    station.add(box(4.9,.74,.08,signMat,0,DECK_Y-1,L/2+6.1));

    // табличка с названием — торцом к игроку
    // Она стоит на арке: проём под ней свободен для курьера и камеры.
    const sign = box(9, 1.3, 0.2, signMat, 0, DECK_Y + 8.55, L / 2 + 1.3);
    station.add(sign,box(9.3,.12,.3,frame,0,DECK_Y+9.26,L/2+1.3),box(9.3,.12,.3,frame,0,DECK_Y+7.84,L/2+1.3));
    for(const x of [-3.6,0,3.6])station.add(box(.16,1.6,.16,frame,x,DECK_Y+7.6,L/2+1.12));
  }
  // Островки ожидания вдоль внешнего края платформы.
  const signal=new THREE.MeshBasicMaterial({color:0xff3829});
  for(const side of [-1,1]){
    for(const z of [-15.6,1.7,12.4]){
      station.add(box(.32,.5,.29,trim,side*4.95,DECK_Y+1.47,z));
      station.add(box(.035,.4,.035,rail,side*4.95,DECK_Y+1.88,z));
    }
    for(const z of [-14,0,14]){
      station.add(box(.48,.11,2.3,trim,side*5,DECK_Y+1.66,z));
      for(const dz of [-.84,.84])station.add(box(.14,.46,.12,rail,side*5,DECK_Y+1.42,z+dz));
    }
    // Сигналы и световые полосы видны ещё на подходе.
    station.add(box(.19,2.63,.19,rail,side*3.49,DECK_Y+2.1,29.4));
    station.add(box(.49,.92,.25,trim,side*3.49,DECK_Y+3.36,29.4));
    const light=new THREE.Mesh(new THREE.SphereGeometry(.175,10,6),signal);
    light.position.set(side*3.49,DECK_Y+3.53,29.55);station.add(light);
    for(let j=0;j<3;j++)station.add(box(2.76,.026,.18,safety,side*1.7,DECK_Y+.934,31.5+j*1.45));
  }
  bake(station);
  station.visible = false;
  skipHiddenTransforms(station);
  scene.add(station);

  // Четыре секции. Ось Z направлена к кабине, сцепки закрыты переходными мостиками.
  const train=new THREE.Group();
  const CAR=13.76, GAP=.32, TRAIN_LEN=4*CAR+3*GAP;
  const blue=new THREE.MeshStandardMaterial({color:0x008ccc,metalness:.21,roughness:.35,emissive:0x002037});
  const ink=new THREE.MeshStandardMaterial({color:0x111f31,roughness:.3,metalness:.28});
  const silver=new THREE.MeshStandardMaterial({color:0xd3e1ec,metalness:.24,roughness:.38});
  const gold=new THREE.MeshStandardMaterial({color:0xffc34d,emissive:0x653400});
  const lamp=new THREE.MeshBasicMaterial({color:0xf3ffff});
  const flank=tex(1024,256,(c,w,h)=>{
    const paint=c.createLinearGradient(0,0,0,h);
    for(const [v,col] of [[0,'#93e7ff'],[.13,'#00a8de'],[.62,'#007eba'],[1,'#035486']])paint.addColorStop(v,col);
    c.fillStyle=paint;c.fillRect(0,0,w,h);
    c.fillStyle='#122232';c.fillRect(0,34,w,106);
    const pane=c.createLinearGradient(0,40,0,140);
    pane.addColorStop(0,'#1b364f');pane.addColorStop(.5,'#507b95');pane.addColorStop(1,'#1f374a');
    for(let i=0;i<12;i++){
      const x=i*85+5;
      c.fillStyle=pane;c.fillRect(x,42,78,89);
      c.fillStyle='#beefff38';c.fillRect(x,45,78,5);
      c.fillStyle='#112839aa';c.fillRect(x+8,109,55,22);
    }
    c.fillStyle='#e6f5ff';c.fillRect(0,146,w,4);
    c.fillStyle='#ffcd47';c.fillRect(0,154,w,4);
    c.lineWidth=5;c.strokeStyle='#ffd262';
    for(let i=0;i<16;i++){
      c.save();c.translate(i*64+32,198);
      for(const s of [-1,1]){
        c.save();c.scale(s,1);c.beginPath();c.moveTo(0,21);c.lineTo(0,-5);
        c.bezierCurveTo(0,-29,29,-27,27,-6);c.bezierCurveTo(26,12,6,8,14,-4);c.stroke();c.restore();
      }
      c.restore();
    }
    for(const x of [158,512,866]){
      c.fillStyle='#092944';c.fillRect(x-62,22,124,221);
      for(const dx of [-58,2]){
        c.fillStyle='#059ace';c.fillRect(x+dx,25,56,215);
        c.fillStyle='#102c40';c.fillRect(x+dx+5,41,46,109);
        c.fillStyle=pane;c.fillRect(x+dx+8,44,40,103);
        c.fillStyle='#ffc945';c.fillRect(x+dx,234,56,5);
      }
      c.fillStyle='#f9ffff';c.fillRect(x-14,13,28,5);
    }
    c.fillStyle='#d4dfe4';c.fillRect(0,242,w,14);
  });
  const skin=new THREE.MeshStandardMaterial({map:flank,emissiveMap:flank,emissive:0x454545,roughness:.44});
  const face=tex(512,512,(c,w,h)=>{
    const pane=c.createLinearGradient(0,0,0,h);
    for(const [v,col] of [[0,'#061321'],[.32,'#42627a'],[.62,'#142e43'],[1,'#06111d']])pane.addColorStop(v,col);
    c.fillStyle=pane;c.fillRect(0,0,w,h);
    c.fillStyle='#07131f';c.fillRect(40,30,432,80);
    c.textAlign='center';c.font='bold 43px sans-serif';c.fillStyle='#ffce57';c.fillText('НҰРЛЫ ЖОЛ',256,87);
    c.strokeStyle='#b9efff30';c.lineWidth=28;c.beginPath();c.moveTo(146,123);c.lineTo(12,310);c.stroke();
    c.fillStyle='#f3ffff';c.font='900 55px sans-serif';c.fillText('LRT',256,381);
    c.font='bold 25px sans-serif';c.fillText('LRV  002',256,432);
  });
  const windshield=new THREE.MeshBasicMaterial({map:face});
  function carBody(end){
    const body=new THREE.Group();
    const nose=end?1.2:0, size=CAR-nose;
    body.add(box(2.69,2.78,size,blue,0,1.79,-nose/2));
    body.add(box(2.55,.36,size,ink,0,.33,-nose/2));
    body.add(box(2.56,.23,size,silver,0,3.28,-nose/2));
    for(const side of [-1,1]){
      const stripe=new THREE.Mesh(new THREE.PlaneGeometry(size-.03,2.75),skin);
      stripe.rotation.y=side*Math.PI/2;stripe.position.set(side*1.348,1.79,-nose/2);body.add(stripe);
      const lip=box(.15,.22,size,blue,side*1.27,3.22,-nose/2);lip.rotation.z=-side*.55;body.add(lip);
      body.add(box(.075,.08,size,gold,side*1.17,3.4,-nose/2));
    }
    for(const z of [-3.9,3.9]){
      body.add(box(1.72,.12,2.52,frame,0,3.45,z));
      for(let j=-3;j<=3;j++)body.add(box(1.39,.018,.1,rail,0,3.515,z+j*.27));
      body.add(box(2.09,.29,1.82,ink,0,.15,z));
    }
    if(end){
      const z=size/2-nose/2;
      // Сечения образуют наклонный лоб, скруглённые скулы и нижний обтекатель.
      const profile=[[.21,1.04,.73],[.44,1.23,1.08],[.98,1.34,1.2],[1.52,1.34,1.14],[2.95,1.28,.63],[3.25,1.18,.42],[3.39,1,.18]];
      const verts=[],ids=[];
      profile.forEach(([y,x,d],j)=>{
        const row=[[-1.34,0],[-x,d*.54],[-x*.84,d*.91],[-x*.62,d],[x*.62,d],[x*.84,d*.91],[x,d*.54],[1.34,0]];
        for(const [a,b] of row)verts.push(a,y,z+b);
        if(j)for(let i=0;i<7;i++){const a=(j-1)*8+i;ids.push(a,a+1,a+8,a+1,a+9,a+8);}
      });
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));geo.setIndex(ids);geo.computeVertexNormals();
      body.add(new THREE.Mesh(geo,blue));
      const visor=new THREE.Mesh(new THREE.PlaneGeometry(1.99,1.95),windshield);
      visor.rotation.x=.34;visor.position.set(0,2.22,z+.895);body.add(visor);
      for(const side of [-1,1]){
        const blade=box(.55,.1,.07,lamp,side*.89,1.1,z+1.135);blade.rotation.z=side*.33;blade.rotation.y=side*.22;body.add(blade);
        body.add(box(.16,.12,.09,lamp,side*.77,.84,z+1.174));
      }
      body.add(box(1.2,.19,.15,ink,0,.56,z+1.09));
      body.add(box(1.94,.06,.11,gold,0,.71,z+1.15));
    }
    return body;
  }
  for(let i=0;i<4;i++){
    const car=carBody(i===0||i===3);
    car.position.set(0,DECK_Y+.92,-CAR/2-i*(CAR+GAP));
    if(i===3)car.rotation.y=Math.PI;
    train.add(car);
    if(i!==3)train.add(box(2.43,3.07,GAP+.02,ink,0,DECK_Y+2.69,-(i+1)*(CAR+GAP)+GAP/2));
  }
  bake(train);
  train.visible=false;
  skipHiddenTransforms(train);
  scene.add(train);
  // Пассажиры — те же горожане, что и на тротуаре. Ближний путь у платформы свободен:
  // по нему курьер пробегает станцию насквозь, поезд идёт по дальнему.
  const crowd=new THREE.Group(), passengers=[];
  crowd.visible=false;scene.add(crowd);
  // сторона, z от центра станции, вид, поворот от взгляда на путь, машет ли курьеру
  for(const [side,z,kind,turn,wave,dx=0] of [
    [1,19,'woman',.35,true],[1,11.2,'man',.1],[1,4.6,'elder',.3,true],[1,-3.4,'youth',1.35,false],[1,-4.7,'girl',-1.35,true],[1,-17.5,'man',.4,true],
    [-1,15,'girl',.35,true],[-1,6.8,'man',.25],[-1,-2.5,'woman',.4,true],[-1,-12,'youth',.3,true]]){
    const obj=makePed({kind,anim:'idle',t:Math.random()*3});
    if(!obj)continue;
    obj.position.set(side*(4.3+Math.abs(z*7%3)*.12+dx),DECK_Y+1.21,z);
    obj.rotation.y=-side*(Math.PI/2-turn);
    obj.traverse(o=>{o.castShadow=false;});
    crowd.add(obj);
    passengers.push({ped:obj.userData.ped,z,side,wave});
  }
  let clock=0, tick=0, blink=0;
  function animateCrowd(dt,ahead,onDeck){
    clock+=dt;tick++;
    passengers.forEach((p,i)=>{
      const near=ahead-p.z;                       // сколько метров курьеру до пассажира
      if(near<-9 || (near>45 && (tick+i)%5))return; // далеко — обновляем реже
      const hello=onDeck && p.wave ? THREE.MathUtils.smoothstep(near,2,7)*(1-THREE.MathUtils.smoothstep(near,24,32)) : 0;
      if(hello>0 && p.ped.greet)p.ped.greet(clock,0,hello,i);
      else p.ped.wait?.(clock,p.side);
    });
  }

  let roofY=DECK_Y+.92+3.524, service=null;
  // Подводим поезд к участку с трамплином заранее, пока он за горизонтом.
  function prepare(s){
    const seg=segs(s).find(g=>g.from<=s && g.to>s);
    if(seg)service={seg,s,dir:Math.random()<.5?-1:1};
  }
  // ---------- поворот: полотно плавно уходит с проспекта вбок ----------
  // Собран для поворота направо; налево — та же модель, отражённая по X. Ноль — начало дуги.
  const R = 34, LEG = 62, HIT_NEAR = 16.5, HIT_FAR = 10;
  // точка пути: u — метры от начала дуги, off — смещение от оси, side — куда поворот
  function bend(u, off, side = 1) {
    if (u <= 0) return { x: off, s: u, a: 0 };
    const r = R - side * off, arc = r * Math.PI / 2;
    if (u < arc) { const a = u / r; return { x: side * (R - r * Math.cos(a)), s: r * Math.sin(a), a: side * a }; }
    return { x: side * (R + u - arc), s: r, a: side * Math.PI / 2 };
  }
  const flash = new THREE.MeshBasicMaterial({ color: 0xffb020 });
  const arrowTex = (bg, fg, draw) => new THREE.MeshBasicMaterial({ map: tex(256, 160, (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.strokeStyle = fg; c.fillStyle = fg; c.lineWidth = 30; c.lineJoin = 'miter'; draw(c, w, h); }) });
  const chevron = arrowTex('#d8202c', '#ffffff', (c, w, h) => { for (const x of [40, 118]) { c.beginPath(); c.moveTo(x, 24); c.lineTo(x + 62, h / 2); c.lineTo(x, h - 24); c.stroke(); } });
  const warnArrow = arrowTex('#ffc928', '#15181c', (c, w, h) => { c.lineWidth = 24; c.beginPath(); c.moveTo(84, h - 12); c.lineTo(84, 74); c.quadraticCurveTo(84, 44, 116, 44); c.lineTo(168, 44); c.stroke(); c.beginPath(); c.moveTo(160, 8); c.lineTo(226, 44); c.lineTo(160, 82); c.fill(); });
  const turnout = new THREE.Group();
  {
    const sweep = (o0, o1, y0, y1, m) => sweepRing([[o0, y0], [o1, y0], [o1, y1], [o0, y1]], m);
    const sweepRing = (ring, m) => {                              // профиль вдоль всего поворота
      const v = [], id = [], N = 20, us = [];
      for (let i = 0; i <= N; i++) us.push(i / N); us.push(2);
      const at = (t, o) => { const r = R - o; return t <= 1 ? [R - r * Math.cos(t * Math.PI / 2), -r * Math.sin(t * Math.PI / 2)] : [R + LEG, -r]; };
      const n = ring.length * 2;
      us.forEach((t, i) => { ring.forEach(([o, y], k) => { const [o2, y2] = ring[(k + 1) % ring.length], [ax, az] = at(t, o), [bx, bz] = at(t, o2); v.push(ax, y, az, bx, y2, bz); }); if (i) for (let q = 0; q < n; q += 2) { const a = (i - 1) * n + q, b = i * n + q; id.push(a, a + 1, b, a + 1, b + 1, b); } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(id); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(v.length / 3 * 2), 2));
      const o = new THREE.Mesh(g, m); turnout.add(o); return o;
    };
    const both2 = (m) => { m.side = THREE.DoubleSide; return m; };
    const both = (m) => { const k = m.clone(); k.side = THREE.DoubleSide; return k; };
    const C = both(concrete), D = both(concreteDark), RL = both(rust), Y = both(safety), S = both(seam), P = both(plate);
    sweepRing(CORE_RING, D);
    { const us = [], arc = R * Math.PI / 2; for (let u = 0; u < arc; u += 2.5) us.push(u); us.push(arc, arc + LEG); turnout.add(soffitStrip(us, (u, o) => { const r = R - o; return u < arc ? [R - r * Math.cos(u / R), -r * Math.sin(u / R)] : [R + u - arc, -r]; })); }
    for (const q of [-2.12, 2.12]) sweep(q - .035, q + .035, PIER_TOP + .005, PIER_TOP + .075, both2(ledLine));
    for (const x of [-2.4, -1, 1, 2.4]) sweep(x - .05, x + .05, DECK_Y + .81, DECK_Y + .95, RL);
    sweep(-.42, .42, DECK_Y + 1, DECK_Y + 1.05, P); sweep(-.31, .31, DECK_Y + .8, DECK_Y + 1.01, S);
    for (const q of [-1, 1]) {
      sweep(q * 3.08 - .065, q * 3.08 + .065, DECK_Y + 1, DECK_Y + 1.12, Y); sweep(q * 3.48 - .21, q * 3.48 + .21, DECK_Y + .8, DECK_Y + .9, C); sweep(q * 3.66 - .06, q * 3.66 + .06, DECK_Y + 1.57, DECK_Y + 1.67, white);
      const us = []; for (let u = 0; u < R * Math.PI / 2; u += 2) us.push(u); us.push(R * Math.PI / 2, R * Math.PI / 2 + LEG);
      turnout.add(fenceStrip(us, (u, o) => { const arc = R * Math.PI / 2, r = R - o; return u < arc ? [R - r * Math.cos(u / R), -r * Math.sin(u / R)] : [R + u - arc, -r]; }, q));
    }
    for (let u = .62; u < R * Math.PI / 2 + LEG; u += 1.25) for (const o of [-1.7, 1.7]) { const p = bend(u, o); const t = box(2.1, .06, .5, concrete, p.x, DECK_Y + .83, -p.s); t.rotation.y = -p.a; turnout.add(t); }
    // опоры — вне проезжей части и тротуара
    for (const u of [0, 1.063 * R, R * Math.PI / 2 + 6, R * Math.PI / 2 + 32]) {
      const p = bend(u, 0), pier = makePier(); pier.position.set(p.x, 0, -p.s); pier.rotation.y = -p.a; turnout.add(pier);
    }
    // щиты со стрелками по внешнему борту: прямо по ходу курьера
    for (const u of [5, 9.5, 14, 18.5, 23, 27.5]) {
      const p = bend(u, -3.25), g = new THREE.Group(); g.position.set(p.x, DECK_Y + .8, -p.s); g.rotation.y = .12 + p.a * .45;
      g.add(box(2.5, 1.5, .12, frame, 0, 1.75, -.05)); const f = new THREE.Mesh(new THREE.PlaneGeometry(2.36, 1.36), chevron); f.position.set(0, 1.75, .03); g.add(f);
      for (const x of [-.95, .95]) g.add(box(.12, 1.1, .12, rail, x, .5, -.05)); for (let i = 0; i < 6; i++) g.add(box(.42, .34, .16, i % 2 ? frame : signal, -1.05 + i * .42, .72, 0));
      turnout.add(g);
    }
    // жёлтые знаки «поворот» ещё на прямой
    for (const s of [70, 46, 24]) for (const x of [-3.62, 3.62]) { const g = new THREE.Group(); g.position.set(x, DECK_Y + 1.1, s); g.add(box(.1, 1.3, .1, rail, 0, .6, -.06)); const f = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .94), warnArrow); f.position.set(0, 1.6, .02); g.add(box(1.6, 1.04, .07, ink0(), 0, 1.6, -.04), f); turnout.add(g); }
  }
  function ink0() { return concreteDark; }
  bake(turnout);
  const lamps = new THREE.Group(); for (const s of [70, 46, 24]) for (const x of [-3.62, 3.62]) { const l = new THREE.Mesh(new THREE.SphereGeometry(.2, 10, 8), flash); l.position.set(x, DECK_Y + 3.45, s); lamps.add(l); } bake(lamps); lamps.userData.keep = true; turnout.add(lamps);
  turnout.visible = false; scene.add(turnout);
  // на дуге состав едет отдельными вагонами
  const bendCars = new THREE.Group(); bendCars.visible = false; scene.add(bendCars);
  for (let i = 0; i < 4; i++) { const holder = new THREE.Group(), car = bake(carBody(i === 0 || i === 3)); car.position.y = DECK_Y + .92; if (i === 3) car.rotation.y = Math.PI; holder.add(car); bendCars.add(holder); }
  function turnAt(s) { for (const g of segs(s)) if (g.turn && s > g.turn.s - 160 && s < g.turn.s + 60) return g.turn; return null; }

  let segs = () => [];
  const tr = { seg: null, s: 0, v: 0, lane: 1.2 };

  function segAt(s, segments) { return segments.find((g) => s >= g.from - 160 && s <= g.turn.s + 60) || null; }

  function fill(list, at) {
    for (const { batch, local } of list) {
      batch.count = 0; batch.visible = at.size > 0;
      for (const s of at) { matrix.makeTranslation(X, 0, distNow - s).multiply(local); batch.setMatrixAt(batch.count++, matrix); }
      uploadInstances(batch);
    }
  }
  let distNow = 0;
  function update(dt, d, holdNext=false, onDeck=false) {
    distNow = d;
    // пролёты в зоне видимости
    want.clear();
    const segments = segs(d);
    for (const g of segments) {
      if (g.to < d - 40 || g.from > d + CFG.viewDistance + 60) continue;
      const k0 = Math.max(0, Math.floor((d - 40 - g.from) / SPAN)), k1 = Math.floor((Math.min(g.to, d + CFG.viewDistance + 60) - g.from) / SPAN);
      for (let k = k0; k <= k1; k++) want.add(g.from + k * SPAN);
    }
    fenceAt.clear();
    for (const s of want) for (let u = 0; u < SPAN; u += FENCE_L) {
      const g = segments.find((q) => s >= q.from && s <= q.to);
      if (!(g?.stops || []).some((q) => Math.abs(s + u + FENCE_L / 2 - q.station) < 24)) fenceAt.add(s + u);
    }
    fill(spanBatches, want); fill(fenceBatches, fenceAt);

    const curve = segments.find((q) => q.turn.s > d - 75 && q.turn.s < d + CFG.viewDistance + 60)?.turn;
    turnout.visible = !!curve;
    if (curve) { turnout.position.set(X, 0, -(curve.s - d)); turnout.scale.x = curve.side; blink += dt; flash.color.setHex(blink % .7 < .35 ? 0xffb020 : 0x5a3500); }

    // Переиспользуем павильон после того, как он полностью ушёл за камеру.
    const g = segAt(d, segments);
    let label = null;
    const stop=g && (g.stops||[g]).find(p=>p.station>d-60);
    if (stop) {
      const ahead = stop.station - d;
      station.visible = ahead < 260 && ahead > -60;
      station.position.set(X, 0, -ahead);
      crowd.visible = ahead < 125 && ahead > -32;
      if (crowd.visible) { crowd.position.copy(station.position); animateCrowd(dt, ahead, onDeck); }
      if (stop !== station.userData.seg) {
        station.userData.seg = stop;
        station.userData.label={name:'LRT · '+stop.name[2]+' · '+stop.name[0],ru:t('станция «{0}»',t(stop.name[1]))};
        const [kz, ru, code] = stop.name;
        if (signMat.map) signMat.map.dispose();
        signMat.map = tex(512, 72, (c, w, h) => {
          c.fillStyle = '#0d3a63'; c.fillRect(0, 0, w, h);
          c.fillStyle = '#f2c230'; c.fillRect(0, 0, 70, h);
          c.fillStyle = '#0d3a63'; c.font = '900 30px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(code), 35, h / 2);
          c.fillStyle = '#fff'; c.textAlign = 'left'; let fs = 34; c.font = `900 ${fs}px sans-serif`;
          while (c.measureText(kz).width > w - 90 && fs > 18) { fs -= 2; c.font = `900 ${fs}px sans-serif`; }
          c.fillText(kz, 84, h / 2 + 2);
        });
        signMat.needsUpdate = true;
      }
      if (ahead < 230 && ahead > 40) label = station.userData.label;
    } else station.visible = crowd.visible = false;

    // поезд: идёт навстречу или в ту же сторону; ушёл из вида — новый рейс
    // поезд всегда целиком на эстакаде: полотно идёт от g.from до g.to + SPAN
    const deckLo = g ? g.from : 0, deckHi = g ? g.turn.s + (R + 1.7 * g.turn.side) * Math.PI / 2 + LEG : 0;   // дуга и прямая за ней
    const clampHead = () => {
      // s — голова поезда; навстречу хвост дальше головы, попутно — ближе
      if (tr.v < 0) tr.s = Math.min(Math.max(tr.s, deckLo), deckHi);
      else tr.s = Math.min(Math.max(tr.s, deckLo + TRAIN_LEN), deckHi + TRAIN_LEN);     // дальше состав уходит за дома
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
      if (!holdNext && (hi < d - 60 || (tr.v > 0 && lo >= deckHi - 1) || (!waiting && tr.v > 0 && lo > d + 240))){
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
      bendCars.visible = train.visible && hi > g.turn.s;
      if (bendCars.visible) {
        train.visible = false; bendCars.position.set(X, 0, d - g.turn.s);
        bendCars.children.forEach((car, i) => {
          const u = (tr.v < 0 ? tr.s + CAR / 2 + i * (CAR + GAP) : tr.s - CAR / 2 - i * (CAR + GAP)) - g.turn.s;
          const a = bend(u - 4.2, -1.7, g.turn.side), b = bend(u + 4.2, -1.7, g.turn.side);
          car.visible = g.turn.s + u + CAR / 2 < deckHi;
          car.position.set((a.x + b.x) / 2, 0, -(a.s + b.s) / 2);
          car.rotation.y = -Math.atan2(b.x - a.x, b.s - a.s) + (tr.v < 0 ? 0 : Math.PI);
        });
      }
    } else { train.visible = bendCars.visible = false; tr.seg = null; }
    return label;
  }

  // Проходимая часть эстакады: сквозь станцию и ещё немного за ней.
  // short — запасной спуск перед станцией (если за ней поворот к клиенту).
  function runway(s,short=false){
    const g=segs(s).find(seg=>s>=seg.from && s<seg.to);
    if(!g)return 0;
    for(const stop of g.stops||[g]){
      if(s<stop.station-54)return short ? stop.station-39 : stop===(g.stops||[g]).at(-1) ? g.turn.s+HIT_NEAR : stop.station+75;   // последняя станция: дальше только поворот
      if(s<stop.station+55)return 0;              // под навес с автобуса не запрыгнуть
    }
    return 0;
  }
  // Расстояние до центра ближайшей станции (минус — уже позади) или null.
  function stationNear(s){
    for(const g of segs(s))for(const stop of g.stops||[g])if(Math.abs(stop.station-s)<90)return stop.station-s;
    return null;
  }
  // На сколько может подняться камера: под навесом она ниже арки.
  function ceiling(s){
    const a=stationNear(s);
    if(a===null)return Infinity;
    const k=THREE.MathUtils.smoothstep(Math.abs(a+3),32,52);
    return k===1 ? Infinity : DECK_Y+6.35+k*7;
  }
  // Опоры стоят в начале каждого пролёта. У станции есть ещё кабина лифта.
  function crossingClear(from,to){
    const clearance=1.25;
    for(const seg of segs(from)){
      const k=Math.max(0,Math.ceil((from-clearance-seg.from)/SPAN));
      const pole=seg.from+k*SPAN;
      if(pole<=seg.to && pole<=to+clearance)return false;
      for(const stop of seg.stops||[seg]){
        const lift=stop.station-27;
        if(lift+3.55>=from && lift-3.55<=to)return false;
      }
    }
    return true;
  }
  return { setNight, crossingClear, runway, stationNear, ceiling, headroom:DECK_Y+5.45, prepare, turnAt, hitFar:HIT_FAR, hitNear:HIT_NEAR, live:() => train.visible || bendCars.visible, get roofY(){return roofY;}, farX:X-1.7, runnerX:X+1.7, runnerY:DECK_Y+.92, update, setSegments(fn) { segs = fn; }, STATIONS, train, tr };
}




