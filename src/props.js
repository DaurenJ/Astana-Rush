// Модели препятствий и монет — пока кодом, в стилизованном low-poly.
// Позже любую можно заменить на скачанную модель: важно только сохранить
// габариты из PROPS (по ним считаются столкновения).
// Машины строятся «мордой» к +Z (на игрока); попутные разворачиваются.
import { tile } from './photo.js';
import { makeGazelle, makeHauler, plowBody } from './trucks.js';
import { makeBaursakBowl } from './goods.js';
import { trackActor } from './lod.js';
import * as THREE from 'three';
import { equip, equipCar } from './vehicleFx.js';
import { skyGloss } from './fleet.js';
import { bake, toFloat } from './bake.js';
import { parkFurniture } from './park.js';
import { makePed } from './people.js';
import { makeSpriteCar } from './carsprites.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

// Габариты для столкновений: w — ширина, len — длина вдоль дороги,
// y0..y1 — по высоте. Персонаж задевает препятствие, если пересекается по всем трём.
// эвакуатор: платформа опущена к земле и поднимается до крыши кабины — трамплин на автобусы
const TOW_RAMP = 7.0, TOW_LEN = 9.0, TOW_TOP = 3.05;
const towTop = [];
for (let u = 0; u < TOW_RAMP; u += 0.35) towTop.push([u, u + 0.35, 0.05 + (TOW_TOP - 0.05) * (u / TOW_RAMP)]);
towTop.push([TOW_RAMP, TOW_LEN, TOW_TOP]);

export const PROPS = {
  tow:     { w: 2.3, len: TOW_LEN, y0: 0, y1: TOW_TOP, block: true, top: towTop },
  plow:    { w: 2.5, len: 8.5, y0: 0, y1: 3.0, block: true, top: [[0, 8.5, 3.0]] },   // снегоуборочная машина (зимой)
  sweeper: { w: 2.5, len: 8.5, y0: 0, y1: 3.0, block: true, top: [[0, 8.5, 3.0]] },   // подметальная машина
  // правительственный кортеж: полиция и чёрные внедорожники (хитбокс как у легковушки)
  // летний ремонт дорог: огороженная полоса (длина задаётся), стрела экскаватора над соседней, траншея
  workzone:{ w: 2.0, len: 50, y0: 0, y1: 1.4, block: true },
  exarm:   { w: 1.8, len: 1.6, y0: 1.2, y1: 3.2, act: 'slide' },
  trench:  { w: 1.9, len: 2.4, y0: -1, y1: 0.25, act: 'jump' },
  police:  { w: 1.85, len: 4.5, y0: 0, y1: 1.6, block: true, top: [[0, 1.1, 0.98], [1.1, 3.4, 1.6], [3.4, 4.5, 0.98]] },
  govcar:  { w: 1.85, len: 4.5, y0: 0, y1: 1.62, block: true, top: [[0, 0.9, 1.0], [0.9, 4.0, 1.62], [4.0, 4.5, 1.0]] },
  bus:     { w: 2.5, len: 11.0, y0: 0, y1: 3.2, block: true, top: [[0, 11.0, 3.2]] },   // по крыше можно бежать
  bendy:   { w: 2.5, len: 17.5, y0: 0, y1: 3.2, block: true, top: [[0, 17.5, 3.2]] },   // автобус-гармошка: в игре это тот же 'bus', только длиннее
  // по машине можно пробежать: top — рельеф крыши вдоль длины [от, до, высота]
  // (багажник/капот ниже, крыша выше)
  car:     { w: 1.85, len: 4.5, y0: 0, y1: 1.6, block: true,
             top: [[0, 1.1, 0.98], [1.1, 3.4, 1.6], [3.4, 4.5, 0.98]] },
  barrier: { w: 1.9, len: 0.5, y0: 0, y1: 0.9, act: 'jump' },
  cones:   { w: 1.8, len: 0.5, y0: 0, y1: 0.7, act: 'jump' },
  boom:    { w: 2.0, len: 0.15, y0: 0.95, y1: 1.15, act: 'jump|slide' },
  gantry:  { w: 2.1, len: 0.3, y0: 1.0, y1: 2.7, act: 'slide' },
  hole:    { w: 1.9, len: 2.0, y0: -1, y1: 0.12, act: 'jump' },
  truck:   { w: 2.4, len: 11.0, y0: 0, y1: 3.1, block: true, top: [[0, 11.0, 3.1]] },   // спецмашина: настоящие габариты — у самой машины (userData.p)
  // тротуар (стоят на бордюре +0.15)
  stand:   { w: 1.0, len: 0.6, y0: 0, y1: 1.15, act: 'jump' },
  planter: { w: 1.2, len: 1.2, y0: 0, y1: 0.95, act: 'jump' },
  bench:   { w: 1.5, len: 0.6, y0: 0, y1: 0.95, act: 'jump' },
  hatch:   { w: 1.1, len: 1.2, y0: -1, y1: 0.25, act: 'jump' },
  scaffold:{ w: 1.6, len: 2.4, y0: 1.15, y1: 3.4, act: 'slide' },
  walker:  { w: 0.8, len: 0.6, y0: 0, y1: 1.2, act: 'jump' },   // прохожий: можно обойти или перепрыгнуть (над головой)
  jay:     { w: 0.8, len: 0.6, y0: 0, y1: 1.2, act: 'jump' },   // выбежал на дорогу: обойти или перепрыгнуть
  bins:    { w: 1.6, len: 1.0, y0: 0, y1: 1.3, act: 'jump' },    // жёлтый и зелёный контейнеры раздельного сбора
  flowerbin:{ w: 0.9, len: 0.9, y0: 0, y1: 1.15, act: 'jump' },  // урна с клумбой сверху (Сарыарка)
  meshbox: { w: 1.6, len: 1.3, y0: 0, y1: 1.35, act: 'jump' },   // сетчатый бокс для пластика (ниже ростом) — перепрыгнуть или обойти
  // свадебный кортеж (едет попутно, медленно): лимузин и машины с лентами
  limo:    { w: 1.9, len: 7.0, y0: 0, y1: 1.5, block: true, top: [[0, 1.3, 0.95], [1.3, 5.9, 1.5], [5.9, 7.0, 0.95]] },
  wcar:    { w: 1.85, len: 4.5, y0: 0, y1: 1.6, block: true, top: [[0, 1.1, 0.98], [1.1, 3.4, 1.6], [3.4, 4.5, 0.98]] },     // прохожий навстречу — только обойти
};

const M = {};
const mat = (key, opts) => (M[key] ||= new THREE.MeshStandardMaterial(opts));
export const box = (w, h, d, m, x = 0, y = 0, z = 0) => {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  b.position.set(x, y, z);
  b.castShadow = true;
  return b;
};
const glass = () => mat('glass', { color: 0x1b2836, roughness: 0.15, metalness: 0.5 });
const tyre = () => mat('tyre', { color: 0x1a1a1c, roughness: 0.9 });
const rim = () => mat('rim', { color: 0xb9bec6, roughness: 0.4, metalness: 0.6 });
const headl = () => mat('headl', { color: 0xfffbe6, emissive: 0xfff2c4, emissiveIntensity: 0.8 });
const taill = () => mat('taill', { color: 0xc81e1e, emissive: 0xff2a2a, emissiveIntensity: 0.6 });
// ночью фары и стоп-сигналы горят ярче
export function setVehiclesNight(on,period='day') {
  glassPeriod=on?'night':period;
  reflectSky();
  glass().color.set(on?0x253452:period==='sunset'||period==='dawn'?0x987d77:0x517792);
  lightBuses(!!on);
  headl().emissiveIntensity = on ? 3 : 0.8;
  taill().emissiveIntensity = on ? 1.25 : 0.6;
}

export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function wheels(g, xs, zs, r, y = r) {
  const geo = new THREE.CylinderGeometry(r, r, 0.28, 16);
  geo.rotateZ(Math.PI / 2);
  const hub = new THREE.CylinderGeometry(r * 0.55, r * 0.55, 0.3, 12);
  hub.rotateZ(Math.PI / 2);
  for (const x of xs) for (const z of zs) {
    const w = new THREE.Mesh(geo, tyre());
    w.position.set(x, y, z);
    g.add(w);
    const h = new THREE.Mesh(hub, rim());
    h.position.set(x * 1.02, y, z);
    g.add(h);
  }
}

// ---------- городской автобус (как в Астане) ----------
// Три ливреи по фото: Yutong QAZTEHNA (чёрный/серый с зелёной полосой),
// IVECO (белый с зелёной полосой), Yutong голубой с казахским орнаментом.
const BUS_ROUTES = [['12', 'EXPO'], ['47', 'ХАН ШАТЫР'], ['51', 'ВОКЗАЛ'], ['503', 'АРНАУ ТК']];
const LIVERIES = {                                           // по снимкам автобусов Астаны
  iveco: { w: 0.48, body: '#f1f3f4', belt: '#16964a', beltH: .13, sill: 1.36, accent: '#16964a', roof: '#f1f3f4', top: '#eef0f1', brand: 'IVECO', logo: '', front: '#f1f3f4', no: 'G', reg: 'BO' },
  qaz:   { w: 0.30, body: '#c3c7ca', belt: '#12b455', beltH: .09, sill: 1.34, accent: '#12b455', roof: '#14bd5a', top: '#e4e7e9', brand: 'YUTONG', logo: 'QAZTEHNA', front: '#c3c7ca', no: 'A', reg: 'CQ' },
  blue:  { w: 0.22, body: '#2ba3d8', belt: '#1c84b8', beltH: .08, sill: 1.34, accent: '#f2f6f8', roof: '#2ba3d8', top: '#e4e7e9', brand: 'YUTONG', logo: 'QAZTEHNA', front: '#2ba3d8', no: 'A', reg: 'CS', ornament: true },
};
const DOORS = [[0.25, 1.45], [5.0, 6.3], [8.92, 10.12]];       // три двери: м от передка
const BUS_L = 11, BUS_W = 2.5, BUS_Y0 = 0.32, BUS_Y1 = 3.2;   // кузов по высоте
const AXLES = [3.15, -2.55];                                  // z осей (перед — +Z)
const BUS_TEX = {};
const pickLivery = () => {
  let r = Math.random();
  for (const k in LIVERIES) { if ((r -= LIVERIES[k].w) < 0) return k; }
  return 'qaz';
};

// бок: canvas 1024×256 = 11 м × 2.88 м; frontLeft — перед автобуса слева на холсте
// Силуэты за тонированными стёклами рисуем один раз на общих текстурах.
// Люди в салоне: приглушённые цвета, видны только выше подоконника. px — пикселей в метре.
const SKIN = ['#a98567', '#8f6c50', '#b8957a'], HAIR = ['#17120f', '#241a14', '#3a2a20', '#55504c'], WEAR = ['#3c4a5e', '#5d4038', '#4b5146', '#6a6258', '#2f3542', '#6b3f45'];
function bust(c, x, y, px, n, behind = false) {            // спереди или со спины; (x, y) — середина головы
  const r = .105 * px;
  c.save(); c.translate(x, y);
  c.fillStyle = WEAR[n % 6]; c.beginPath(); c.moveTo(-.25 * px, .75 * px); c.bezierCurveTo(-.26 * px, .3 * px, -.21 * px, .235 * px, -.07 * px, .185 * px); c.lineTo(.07 * px, .185 * px); c.bezierCurveTo(.21 * px, .235 * px, .26 * px, .3 * px, .25 * px, .75 * px); c.fill();
  c.fillStyle = SKIN[n % 3]; c.fillRect(-.05 * px, .06 * px, .1 * px, .15 * px);
  c.beginPath(); c.ellipse(0, 0, r * .84, r * 1.12, 0, 0, 7); c.fill();
  c.fillStyle = HAIR[n % 4]; c.beginPath();
  if (behind) c.ellipse(0, -.012 * px, r * .93, r * 1.14, 0, 0, 7); else { c.ellipse(0, -.022 * px, r * .95, r * 1.12, 0, Math.PI * 1.02, Math.PI * 1.98); c.quadraticCurveTo(0, -.075 * px, -r * .95, -.03 * px); }
  c.fill(); c.restore();
}
function rider(c, x, y, px, dir, n) {                       // в профиль, лицом по ходу (dir = ±1)
  c.save(); c.translate(x, y); c.scale(dir * px, px);
  c.fillStyle = WEAR[(n * 5 + 1) % 6]; c.beginPath(); c.moveTo(-.17, .95); c.bezierCurveTo(-.2, .5, -.19, .25, -.055, .185); c.lineTo(.045, .19); c.bezierCurveTo(.13, .25, .17, .5, .19, .95); c.fill();
  c.fillStyle = SKIN[n % 3]; c.beginPath(); c.moveTo(-.05, .05); c.lineTo(-.055, .215); c.lineTo(.045, .215); c.lineTo(.03, .08); c.fill();
  c.beginPath(); c.ellipse(.012, 0, .087, .112, -.08, 0, 7); c.fill(); c.beginPath(); c.moveTo(.09, -.02); c.lineTo(.12, .025); c.lineTo(.088, .04); c.fill();
  c.fillStyle = HAIR[(n * 3) % 4]; c.beginPath(); c.moveTo(.075, -.075); c.bezierCurveTo(.05, -.15, -.1, -.15, -.105, -.02);
  if (n % 3 === 1) { c.bezierCurveTo(-.115, .1, -.12, .2, -.09, .23); c.lineTo(-.035, .2); c.lineTo(-.03, .02); } else { c.lineTo(-.09, .06); c.lineTo(-.045, .055); }
  c.lineTo(-.02, -.045); c.closePath(); c.fill(); c.restore();
}
// где кто сидит: метры от передка и рост головы; у дверей стоят, часть мест пустые
const RIDERS = [[2.05, 1.86], [2.75, 1.9], [3.5, 1.84], [4.15, 1.88], [4.85, 2.26], [6.75, 1.87], [8.1, 1.9], [8.75, 1.83], [9.95, 1.92]];
const SEATS = [1.85, 2.55, 3.3, 3.95, 6.55, 7.2, 7.9, 8.55, 9.15, 9.75];
function cabin(c, X, Y, px, frontLeft, seat, pole) {
  const x0 = Math.min(X(0), X(BUS_L)), y0 = Y(2.55), y1 = Y(1.22), dir = frontLeft ? -1 : 1;
  c.save(); c.beginPath(); c.rect(x0, y0, Math.abs(X(BUS_L) - X(0)), y1 - y0); c.clip();
  RIDERS.forEach(([m, y], n) => rider(c, X(m), Y(y), px, dir, n));
  c.fillStyle = seat; for (const m of SEATS) { c.beginPath(); c.roundRect(X(m + .08) - .055 * px, Y(1.72), .11 * px, Y(1.1) - Y(1.72), .04 * px); c.fill(); }
  c.fillStyle = pole; for (const m of [1.7, 4.7, 6.45, 9.4]) c.fillRect(X(m), y0, Math.max(1, .022 * px), y1 - y0);
  c.restore();
}
function windowTint(c,x,y,w,h) {
  const sky=c.createLinearGradient(x,y,x,y+h);
  sky.addColorStop(0,'#a1d9ff75'); sky.addColorStop(0.46,'#6394bf4a');
  sky.addColorStop(0.6,'#b6dbed50'); sky.addColorStop(0.64,'#2c536c39');
  sky.addColorStop(1,'#06131f66');
  c.fillStyle=sky; c.fillRect(x,y,w,h);
}
// Тёмно-синее стекло: шейдер блеска узнаёт его по цвету и отражает в нём небо (skyGloss в fleet.js)
const PANE = '#0d1826', BLACK = '#0a0c0f';
const rr = (c, x, y, w, h, q, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, q); c.fill(); };
const PILLARS = [1.6, 3.05, 4.5, 5.95, 7.4, 8.85, 10.3];
function busSide(key, frontLeft, doors, logoAt = 3.4) {
  const L = LIVERIES[key];
  const H = BUS_Y1 - BUS_Y0;
  return canvasTex(1024, 256, (c, w, h) => {
    const X = m => (frontLeft ? m : BUS_L - m) * w / BUS_L;      // m — метры от передка
    const Y = y => (BUS_Y1 - y) * h / H;                          // y — высота над землёй
    const rect = (m0, m1, y0, y1, col) => { c.fillStyle = col; const a = X(m0), b = X(m1); c.fillRect(Math.min(a, b), Y(y1), Math.abs(b - a), Y(y0) - Y(y1)); };
    c.fillStyle = L.body; c.fillRect(0, 0, w, h);
    // сплошная чёрная лента остекления почти до крыши
    const glass = (m0, m1, y0, y1) => {
      rect(m0, m1, y0, y1, '#0d1319');
      const q = c.createLinearGradient(0, Y(y1), 0, Y(y0));       // в стекле отражаются небо и тёмная линия деревьев
      q.addColorStop(0, 'rgba(150,182,204,.68)'); q.addColorStop(.42, 'rgba(120,150,172,.5)'); q.addColorStop(.52, 'rgba(24,36,40,.5)'); q.addColorStop(1, 'rgba(34,42,48,.35)');
      rect(m0, m1, y0, y1, q);
    };
    rect(0.05, BUS_L - 0.12, L.sill, 3.02, '#0c1015');
    glass(0.05, BUS_L - 0.12, L.sill, 2.72);
    c.globalAlpha = .34; cabin(c, X, Y, w / BUS_L, frontLeft, '#2a3540', '#8a7a4c'); c.globalAlpha = 1;
    for (const m of PILLARS) rect(m - .015, m + .02, L.sill, 3.02, '#05070a');
    for (let i = 0; i < PILLARS.length - 1; i += 2) rect(PILLARS[i] + .05, PILLARS[i + 1] - .05, 2.38, 2.4, '#2c363f');   // форточки
    rect(0, BUS_L, L.sill - L.beltH, L.sill, L.belt);
    // борт: люки, стыки, оранжевые катафоты, порог
    c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 1.4;
    for (const [m0, m1, y0, y1] of [[3.2, 4.75, .5, 1], [6.5, 7.3, .5, 1.02], [10.25, 10.85, .5, .95]]) c.strokeRect(Math.min(X(m0), X(m1)), Y(y1), Math.abs(X(m1) - X(m0)), Y(y0) - Y(y1));
    for (const m of [3.15, 4.85, 6.4, 8.8, 10.2]) rect(m, m + .09, .62, .67, '#f08a1c');
    for (let i = 0; i < 5; i++) rect(10.4 + i * .08, 10.44 + i * .08, .55, .85, 'rgba(0,0,0,.35)');
    if (L.ornament) for (let i = 0; i < 5; i++) {                  // орнамент на голубом Yutong
      const m = 3.35 + i * .3, y = .78; c.strokeStyle = i % 2 ? '#f2c21b' : '#e6f6fd'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(X(m), Y(y + .17)); c.lineTo(X(m + .13), Y(y)); c.lineTo(X(m), Y(y - .17)); c.lineTo(X(m - .13), Y(y)); c.closePath(); c.stroke();
    }
    if (doors) {
      for (const [m0, m1] of DOORS) {
        rect(m0 - .03, m1 + .03, BUS_Y0 + .03, 2.98, '#20262c');
        const mid = (m0 + m1) / 2;
        for (const [a, b] of [[m0 + .05, mid - .03], [mid + .03, m1 - .05]]) { rect(a, b, .72, 2.86, '#0d1319'); glass(a, b, .72, 2.86); rect((a + b) / 2 - .02, (a + b) / 2 + .02, 1.05, 1.95, '#d8b43a'); }
        rect(m0, m1, L.sill - L.beltH, L.sill, L.belt);           // полоса проходит и по дверям
      }
      // зелёный «лист» на передней двери
      c.save(); c.beginPath(); c.rect(Math.min(X(.25), X(1.62)), Y(1.5), Math.abs(X(1.62) - X(.25)), h); c.clip(); c.fillStyle = L.accent;
      c.beginPath(); c.moveTo(X(1.55), Y(1.36)); c.quadraticCurveTo(X(.7), Y(1.3), X(1.15), Y(.34)); c.lineTo(X(1.55), Y(.34)); c.fill(); c.restore();
    }
    rect(0, BUS_L, BUS_Y0, .37, '#1b1e21');
    { const q = c.createLinearGradient(0, Y(.8), 0, h); q.addColorStop(0, 'rgba(70,62,50,0)'); q.addColorStop(1, 'rgba(70,62,50,.35)'); c.fillStyle = q; c.fillRect(0, Y(.8), w, h); }
    c.fillStyle = '#0b0d0f';
    for (const z of AXLES) { const x = X(BUS_L / 2 - z), q = .62 * w / BUS_L; c.beginPath(); c.arc(x, Y(.5), q, Math.PI, 0); c.lineTo(x + q, h); c.lineTo(x - q, h); c.fill(); }
    c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillStyle = '#e9edf0'; c.font = 'bold 15px sans-serif';
    c.fillText(L.no + (100 + ((Math.random() * 899) | 0)), X(1.95), Y(2.87));
    if (L.logo) { c.fillStyle = key === 'blue' ? '#ffffff' : '#30363b'; c.font = 'bold 17px sans-serif'; c.fillText(L.logo, X(logoAt + .55), Y(.62)); }
  });
}
const wind = (c, x, y, w, h) => {                                // лобовое и заднее стекло: небо сверху, улица снизу
  rr(c, x, y, w, h, 9, '#0e151c');
  const q = c.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, 'rgba(156,188,210,.68)'); q.addColorStop(.45, 'rgba(124,154,176,.5)'); q.addColorStop(.56, 'rgba(28,38,42,.55)'); q.addColorStop(1, 'rgba(40,46,50,.4)');
  c.save(); c.beginPath(); c.roundRect(x, y, w, h, 9); c.clip(); c.fillStyle = q; c.fillRect(x, y, w, h);
  c.fillStyle = 'rgba(190,212,226,.09)'; c.beginPath(); c.moveTo(x + w * .58, y); c.lineTo(x + w * .8, y); c.lineTo(x + w * .52, y + h); c.lineTo(x + w * .3, y + h); c.fill(); c.restore();
};
function busFront(key, route) {
  const L = LIVERIES[key], iveco = key === 'iveco';
  return faceTex((c, w, h) => {
    const Y = y => (BUS_Y1 - y) * h / (BUS_Y1 - BUS_Y0);
    c.fillStyle = L.front; c.fillRect(0, 0, w, h);
    // чёрная маска от крыши до бампера; у Yutong по бокам светлые стойки
    rr(c, iveco ? 5 : 13, Y(3.13), w - (iveco ? 10 : 26), Y(iveco ? 1.0 : .74) - Y(3.13), 15, '#0b0e12');
    if (!iveco) rr(c, 34, Y(3.18), w - 68, Y(2.96) - Y(3.18), 11, L.roof);          // козырёк
    wind(c, iveco ? 13 : 20, Y(2.56), w - (iveco ? 26 : 40), Y(1.1) - Y(2.56));
    c.globalAlpha = .4; bust(c, 184, Y(1.9), 103, 4); c.globalAlpha = 1;
    c.strokeStyle = '#0a0d10'; c.lineWidth = 5; c.beginPath(); c.ellipse(184, Y(1.2), 25, 11, 0, Math.PI, Math.PI * 2); c.stroke();
    if (!iveco) { c.fillStyle = '#07090c'; c.fillRect(w / 2 - 1, Y(2.56), 2, Y(1.1) - Y(2.56)); }
    c.lineWidth = 3.5; for (const [a, b] of iveco ? [[42, 112], [120, 206]] : [[84, 122], [172, 134]]) { c.beginPath(); c.moveTo(a, Y(1.08)); c.lineTo(b, Y(iveco ? 1.24 : 1.62)); c.stroke(); }
    // табло: у IVECO зелёный номер и красная конечная, у Yutong янтарное
    c.fillStyle = '#05070a'; c.fillRect(16, Y(2.9), w - 32, Y(2.59) - Y(2.9)); c.textBaseline = 'middle'; c.textAlign = 'left';
    c.fillStyle = iveco ? '#3dff72' : '#ff9a3c'; c.font = 'bold 28px monospace'; c.fillText(route[0], 26, Y(2.74));
    if (iveco) c.fillStyle = '#ff4a38'; c.font = 'bold 18px monospace'; c.fillText(route[1], 34 + route[0].length * 17, Y(2.74), w - 58 - route[0].length * 17);
    c.textAlign = 'center';
    if (iveco) {                                                 // зелёная «улыбка» и серебристая накладка
      c.fillStyle = L.belt; c.beginPath(); c.moveTo(0, Y(1.06)); c.lineTo(w, Y(1.06)); c.lineTo(w, Y(.98)); c.quadraticCurveTo(w / 2, Y(.62), 0, Y(.98)); c.fill();
      c.fillStyle = '#c9cfd4'; c.beginPath(); c.moveTo(52, Y(.98)); c.lineTo(w - 52, Y(.98)); c.quadraticCurveTo(w / 2, Y(.66), 52, Y(.98)); c.fill();
      c.fillStyle = '#4a535b'; c.font = 'bold 17px sans-serif'; c.fillText('IVECO', w / 2, Y(.89));
      c.fillStyle = '#121519'; c.beginPath(); c.moveTo(62, Y(.56)); c.lineTo(w - 62, Y(.56)); c.lineTo(w - 78, Y(.38)); c.lineTo(78, Y(.38)); c.fill();
    } else {
      c.fillStyle = '#d5dade'; c.font = '600 12px sans-serif'; [...'YUTONG'].forEach((s, i) => c.fillText(s, w / 2 - 40 + i * 16, Y(1.02)));
      c.strokeStyle = '#dfe4e8'; c.lineWidth = 3; c.beginPath(); c.moveTo(66, Y(.94)); c.quadraticCurveTo(76, Y(.84), 96, Y(.83)); c.lineTo(w - 96, Y(.83)); c.quadraticCurveTo(w - 76, Y(.84), w - 66, Y(.94)); c.stroke();
      c.beginPath(); c.arc(w / 2, Y(.92), 7, 0, 7); c.stroke();
      c.fillStyle = L.accent; for (const s of [0, 1]) { c.beginPath(); c.moveTo(s * w, Y(.7)); c.lineTo(s * w, h); c.lineTo(s ? w - 26 : 26, h); c.fill(); }
    }
    c.fillStyle = '#1b1e21'; c.fillRect(0, Y(.36), w, h); edgeShade(c, w, h);
  });
}
function busBack(key, route) {
  const L = LIVERIES[key], P = () => 100 + ((Math.random() * 899) | 0);
  return faceTex((c, w, h) => {
    const Y = y => (BUS_Y1 - y) * h / (BUS_Y1 - BUS_Y0);
    c.fillStyle = L.body; c.fillRect(0, 0, w, h);
    rr(c, 14, Y(3.0), w - 28, Y(key === 'blue' ? 1.5 : 2.12) - Y(3.0), 10, '#0b0e12');
    wind(c, 20, Y(2.56), w - 40, Y(2.18) - Y(2.56));
    c.fillStyle = key === 'iveco' ? '#e8ecff' : '#ff9a3c'; c.font = 'bold 21px monospace'; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillText(route[0], 184, Y(2.715));
    c.textAlign = 'center';
    const dark = key === 'blue' ? '#e9f5fb' : '#23282d';
    // жалюзи мотора рядами коротких прорезей
    for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) rr(c, 48 + k * 42, Y(key === 'blue' ? 1.42 : 1.98) + r * 8, 32, 4.5, 2, key === 'blue' ? '#10405a' : '#3a4046');
    // крупный госномер на корме, как положено городским автобусам
    c.fillStyle = dark; c.font = 'bold 27px sans-serif'; c.fillText(`${P()} ${L.reg} 01`, w / 2, Y(key === 'blue' ? 1.02 : 1.44));
    c.font = 'bold 11px sans-serif'; c.fillText(L.brand, w - 74, Y(.84));
    if (key !== 'blue') { c.fillStyle = L.belt; c.fillRect(0, Y(L.sill), 14, Y(L.sill - L.beltH) - Y(L.sill)); c.fillRect(w - 14, Y(L.sill), 14, Y(L.sill - L.beltH) - Y(L.sill)); }
    c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1.5; c.strokeRect(38, Y(2.04), w - 76, Y(.92) - Y(2.04)); c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(0, Y(.74), w, 2);
    c.fillStyle = '#1b1e21'; c.fillRect(0, Y(.37), w, h); grime(c, w, h, Y(1)); edgeShade(c, w, h);
  });
}
// салон ночью: тёплый свет и силуэты в окнах; один рисунок на все ливреи
function busSideNight(frontLeft, doors) {
  return (BUS_TEX['night' + frontLeft + doors] ||= canvasTex(512, 128, (c, w, h) => {
    const X = m => (frontLeft ? m : BUS_L - m) * w / BUS_L, Y = y => (BUS_Y1 - y) * h / (BUS_Y1 - BUS_Y0);
    c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
    const posts = [0.12, ...PILLARS, BUS_L - 0.3];
    const pane = (a, b, y0) => { const x0 = Math.min(X(a), X(b)), ww = Math.abs(X(b) - X(a)), q = c.createLinearGradient(0, Y(2.86), 0, Y(y0)); q.addColorStop(0, '#b9a67c'); q.addColorStop(.3, '#83724e'); q.addColorStop(1, '#2f281b'); c.fillStyle = q; c.fillRect(x0, Y(2.86), ww, Y(y0) - Y(2.86)); };
    for (let i = 0; i < posts.length - 1; i++) pane(posts[i] + .03, posts[i + 1] - .02, 1.37);
    if (doors) for (const [a, b] of DOORS) { c.fillStyle = '#000'; c.fillRect(Math.min(X(a), X(b)) - 2, Y(2.92), Math.abs(X(b) - X(a)) + 4, h); pane(a + .06, (a + b) / 2 - .035, .55); pane((a + b) / 2 + .035, b - .06, .55); }
    c.globalAlpha = .9; cabin(c, X, Y, w / BUS_L, frontLeft, '#26323f', '#5d4a24'); c.globalAlpha = 1;
  }));
}
// передок и корма рисуются в координатах 256×296, но в полтора раза чётче
const FACE = 1.5, faceTex = (draw) => canvasTex(256 * FACE, 296 * FACE, (c) => { c.scale(FACE, FACE); draw(c, 256, 296); });
const edgeShade = (c, w, h) => { for (const [a, b] of [[0, 26], [w, w - 26]]) { const q = c.createLinearGradient(a, 0, b, 0); q.addColorStop(0, 'rgba(0,0,0,.34)'); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; c.fillRect(Math.min(a, b), 0, 26, h); } };
const grime = (c, w, h, y) => { const q = c.createLinearGradient(0, y, 0, h); q.addColorStop(0, 'rgba(70,60,46,0)'); q.addColorStop(1, 'rgba(70,60,46,.55)'); c.fillStyle = q; c.fillRect(0, y, w, h - y); };
const board = (c, x, y, w, h, route) => {
  rr(c, x, y, w, h, 3, '#040506'); c.fillStyle = '#ffae22'; c.textBaseline = 'middle';
  c.textAlign = 'left'; c.font = `bold ${h * .8 | 0}px monospace`; c.fillText(route[0], x + 7, y + h / 2 + 1);
  if (route[1]) { c.font = `bold ${h * .5 | 0}px monospace`; c.fillText(route[1], x + 14 + route[0].length * h * .5, y + h / 2 + 1, w - 20 - route[0].length * h * .5); }
  c.fillStyle = 'rgba(0,0,0,.34)'; for (let i = 0; i < w; i += 2) c.fillRect(x + i, y, .7, h); for (let i = 0; i < h; i += 2) c.fillRect(x, y + i, w, .7);
};

// перёд: 2.5 × 2.88 м; панорамное стекло в чёрной раме, табло маршрута, маска с фарами

// корма: чёрное стекло с табло, моторный люк с жалюзи, бампер, гнёзда круглых фонарей

// крыша: панели, люки, решётки и цветная кромка — по ней бегают
function busRoof(key) {
  const L = LIVERIES[key];
  return canvasTex(128, 512, (c, w, h) => {
    c.fillStyle = L.top; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(0,0,0,0.12)';
    for (let y = 0; y < h; y += 46) c.fillRect(0, y, w, 2);                 // швы панелей
    c.fillStyle = L.roof; c.fillRect(0, 0, 10, h); c.fillRect(w - 10, 0, 10, h);   // кромка в цвет ливреи
    c.fillStyle = '#5d646b';
    for (const y of [90, 330]) { c.fillRect(38, y, 52, 40); c.fillStyle = '#7d858c'; c.fillRect(42, y + 4, 44, 32); c.fillStyle = '#5d646b'; }   // люки
    c.fillStyle = 'rgba(0,0,0,0.25)';
    for (let i = 0; i < 6; i++) c.fillRect(30, 200 + i * 8, 68, 3);          // решётка вентиляции
  });
}

// Белый трёхосный Iveco. Профили в координатах (z, y), нос смотрит по +Z.
function makeRefuseTruck(S) {
  const g=new THREE.Group();
  const white=mat('ivecoWhite',{color:0xf4f5f3,roughness:.42});
  const grey=mat('ivecoPress',{color:0x858c91,roughness:.63});
  const dark=mat('ivecoTrim',{color:0x20232a,roughness:.64});
  const orange=mat('ivecoTape',{color:0xff9417});
  const red=mat('ivecoRed',{color:0xe12e32});
  const metal=rim(), black=tyre(), pane=glass(), plate=plateMat();
  function part(w,h,d,m,x,y,z,angle=0){
    const o=box(w,h,d,m,x,y,z);o.rotation.x=angle;g.add(o);return o;
  }
  function profile(x,w,m,points){
    const outline=new THREE.Shape(points.map(([z,y])=>new THREE.Vector2(z,y)));
    const geo=new THREE.ExtrudeGeometry(outline,{depth:w,bevelEnabled:false});
    geo.rotateY(-Math.PI/2);
    const mesh=new THREE.Mesh(geo,m);mesh.position.x=x+w/2;mesh.castShadow=true;g.add(mesh);
  }
  function strut(x,y,z,y2,z2,r,m){
    const geo=new THREE.CylinderGeometry(r,r,Math.hypot(y2-y,z2-z),8);
    const o=new THREE.Mesh(geo,m);o.position.set(x,(y+y2)/2,(z+z2)/2);
    o.rotation.x=Math.atan2(z2-z,y2-y);g.add(o);
  }
  const badge=M.ivecoBadge ||= new THREE.MeshStandardMaterial({map:canvasTex(256,48,(c,w,h)=>{
    c.fillStyle='#14191e';c.fillRect(0,0,w,h);c.fillStyle='#f4f5f6';
    c.textAlign='center';c.font='900 44px sans-serif';c.fillText('IVECO',128,40);
  })});
  const brand=M.zeroWaste ||= new THREE.MeshStandardMaterial({transparent:true,alphaTest:.4,map:canvasTex(512,224,c=>{
    c.save();c.translate(105,118);
    for(let i=0;i<3;i++){
      c.fillStyle=['#00866f','#18ab85','#126753'][i];
      c.beginPath();c.moveTo(-84,54);c.lineTo(-66,22);c.lineTo(14,22);
      c.lineTo(14,7);c.lineTo(54,38);c.lineTo(14,69);c.lineTo(14,54);c.fill();
      c.rotate(2*Math.PI/3);
    }
    c.restore();
    c.textAlign='left';c.fillStyle='#182434';c.font='900 78px sans-serif';
    c.fillText('ZERO',215,80);c.fillText('WASTE',215,158);
    c.fillStyle='#00796b';c.font='bold 30px sans-serif';c.fillText('A S T A N A',218,202);
  })});
  const axles=[-2.62,-1.48,3.0];
  part(1.77,.49,7.86,dark,0,.78,.12);
  wheels(g,[-1,1],axles,.5);
  // Кузов с наклонной задней стенкой и отбортовками.
  profile(0,2.22,white,[[-3.21,1.1],[2.08,1.1],[2.08,3.02],[-2.62,3.02]]);
  part(2.33,.08,4.77,white,0,3.01,-.27);
  part(2.3,.14,5.26,white,0,1.14,-.55);
  // Кабина, наклонное стекло, козырёк и три прорези решётки.
  profile(0,2.15,white,[[2.22,1.08],[4.22,1.08],[4.22,1.86],[4.03,2.77],[3.88,2.87],[2.27,2.87]]);
  part(2.02,.82,.055,pane,0,2.28,4.145,-.205);
  part(2.21,.145,.23,dark,0,2.74,4.095,-.18);
  part(2.2,.5,.57,dark,0,.79,4.01);
  part(1.33,.21,.04,black,0,.87,4.288);
  for(let i=0;i<3;i++)part(1.16+i*.12,.122,.046,black,0,1.265+i*.195,4.232);
  part(.68,.133,.02,badge,0,1.46,4.26);
  part(.58,.132,.02,plate,0,.69,4.291);
  // Открытый приёмный бункер, лоток и поперечина подъёмника.
  part(2.04,1.68,.12,dark,0,1.98,-3.13);
  part(2.04,.89,.1,grey,0,1.64,-3.56,.83);
  part(2.02,.14,.49,metal,0,1.32,-3.98);
  part(2.12,.11,.12,dark,0,1.29,-4.2);
  part(2.24,.29,.66,white,0,2.88,-3.13);
  part(2.14,.052,.04,red,0,2.979,-3.47);
  part(.68,.13,.025,badge,0,2.85,-3.475);
  part(1.94,.19,.25,grey,0,.64,-4.06);
  part(.62,.14,.035,plate,0,.64,-4.21);
  part(1.48,.12,.12,metal,0,1.07,-4.23);
  for(const s of [-1,1]){
    for(const z of axles){
      const arch=new THREE.Mesh(new THREE.TorusGeometry(.545,.055,5,16,Math.PI),dark);
      arch.rotation.y=Math.PI/2;arch.position.set(s*1.11,.5,z);g.add(arch);
      part(.33,.38,.055,black,s,.48,z-.54);
    }
    for(const y of [.44,.85]){
      part(.09,.095,3.16,metal,s*1.09,y,.65);
      part(.02,.045,3.14,orange,s*1.14,y,.65);
    }
    for(const z of [-.76,1.96])part(.07,.63,.075,grey,s*1.06,.74,z);
    part(.024,.05,5.21,orange,s*1.156,1.135,-.55);
    part(.08,1.9,.1,white,s*1.12,2.06,2.03);
    part(.02,.35,.07,orange,s*1.166,2.82,2.03);
    const decal=new THREE.Mesh(new THREE.PlaneGeometry(2.56,1.12),brand);
    decal.rotation.y=s*Math.PI/2;decal.position.set(s*1.116,2.05,-.12);g.add(decal);
    profile(s*1.084,.025,pane,[[2.59,1.98],[3.98,1.83],[3.85,2.66],[2.59,2.66]]);
    part(.025,.055,1.48,orange,s*1.083,1.43,3.28);
    part(.04,.11,.21,dark,s*1.102,1.43,2.65);
    part(.21,.05,.055,dark,s*1.12,2.47,3.82);
    part(.14,.49,.24,black,s*1.17,2.27,3.82);
    part(.29,.255,.035,headl(),s*.894,.825,4.297);
    part(.28,.063,.035,orange,s*.894,.64,4.297);
    // Боковины пресса, гидроцилиндры и светоотражающая кромка.
    profile(s*1.06,.21,white,[[-2.49,3.04],[-3.38,3.04],[-4.23,1.48],[-4.23,1.03],[-3.49,.85],[-3.1,1.08]]);
    for(const z of [-2.54,-2.86])strut(s*1.167,2.99,z,1.12,z-.61,.033,metal);
    strut(s*1.16,2.84,-3.25,1.84,-3.79,.059,grey);
    strut(s*1.16,1.84,-3.79,1.29,-4.09,.032,metal);
    strut(s*1.03,3,-3.42,1.48,-4.25,.035,red);
    strut(s*.72,2.47,-3.25,1.65,-3.71,.064,metal);
    part(.2,.44,.07,dark,s*1.019,2.56,-3.69);
    part(.143,.26,.06,taill(),s*1.019,2.55,-3.748);
    part(.14,.077,.06,orange,s*1.019,2.72,-3.748);
    part(.23,.115,.04,taill(),s*.93,1.13,-4.247);
    part(.14,.62,.14,metal,s*.59,.88,-4.17);
    part(.23,.16,.13,dark,s*.59,1.12,-4.23);
  }
  equip(g,S.L/2,axles,.5,1.177,.92,.825,1.13);
  g.userData.truck='garbage';
  g.userData.p={w:S.W,len:S.L,y0:0,y1:S.H,block:true,top:[[0,S.L,S.H]]};
  return g;
}

// Общий кузов высокого фургона. Отдельное оснащение для доставки и скорой.
function makeHighVan(S,delivery=false){
  const g=new THREE.Group();
  const paint=delivery?mat('vanWhite',{color:0xf6f7fa}):mat('medYellow',{color:0xffe529,roughness:.38});
  const trim=mat('medTrim',{color:0x20242d,roughness:.6});
  const red=mat('medRed',{color:0xde1531});
  const plum=mat('medPlum',{color:0x851449});
  const blue=mat('medBlue',{color:0x1344ae,emissive:0x165fff,emissiveIntensity:.85});
  const amber=mat('medAmber',{color:0xff8510});
  const plate=plateMat(), axles=[-1.68,1.95];
  function part(w,h,d,m,x,y,z,tilt=0){
    const o=box(w,h,d,m,x,y,z);o.rotation.x=tilt;g.add(o);return o;
  }
  function decal(w,h,m,x,y,z,angle){
    const o=new THREE.Mesh(new THREE.PlaneGeometry(w,h),m);
    o.position.set(x,y,z);o.rotation.y=angle;g.add(o);
  }
  function print(key,w,h,draw){
    return M[key] ||= new THREE.MeshStandardMaterial({map:canvasTex(w,h,draw),alphaTest:.4,roughness:.48});
  }
  const shape=new THREE.Shape();
  shape.moveTo(-2.84,.41);
  for(const z of axles){
    shape.lineTo(z-.5,.41);
    shape.absarc(z,.41,.5,Math.PI,0,true);
  }
  for(const [z,y] of [[2.86,.41],[2.86,.99],[2.76,1.14],[2.38,1.27],[1.69,2.09],
    [1.44,2.34],[1.13,2.46],[-2.62,2.46],[-2.8,2.36],[-2.84,2.14]])shape.lineTo(z,y);
  shape.closePath();
  const shell=new THREE.ExtrudeGeometry(shape,{depth:1.92,bevelThickness:.061,bevelSize:.058,bevelSegments:3,curveSegments:8});
  shell.rotateY(-Math.PI/2);shell.translate(.96,0,0);
  const body=new THREE.Mesh(shell,paint);body.castShadow=true;g.add(body);
  part(1.64,.36,5.16,trim,0,.5,0);
  wheels(g,[-.88,.88],axles,.395);
  const logo=delivery && print('rushVanLogo',768,224,c=>{
    c.fillStyle='#007868';c.fillRect(0,0,768,224);
    c.fillStyle='#ffda57';c.beginPath();c.moveTo(30,122);c.lineTo(125,30);c.lineTo(98,95);
    c.lineTo(161,95);c.lineTo(63,195);c.lineTo(89,122);c.fill();
    c.font='italic 900 82px sans-serif';c.fillStyle='#fff';c.fillText('ASTANA RUSH',180,108,563);
    c.font='bold 52px sans-serif';c.fillStyle='#a9ffed';c.fillText('ЖЕТКІЗУ',183,180);
  });
  const teal=mat('rushVanTeal',{color:0x007868});
  const digits=!delivery && print('med103',256,120,c=>{
    c.fillStyle='#d41128';c.font='900 135px Arial,sans-serif';c.textAlign='center';c.fillText('103',128,109,246);
  });
  const stripe=!delivery && print('medStripe',768,52,c=>{
    c.fillStyle='#df1725';c.fillRect(0,0,768,52);
    c.fillStyle='white';c.font='bold 38px sans-serif';c.textAlign='center';c.fillText('МЕДИЦИНАЛЫҚ ЖЕДЕЛ ЖӘРДЕМ',384,40,725);
  });
  const rearMark=!delivery && print('medRear',512,84,c=>{
    c.fillStyle='#c81029';c.font='900 76px sans-serif';c.textAlign='center';c.fillText('AMBULANCE',256,70,505);
  });
  const safety=!delivery && print('medSafety',512,84,c=>{
    c.fillStyle='#fff';c.fillRect(0,0,512,84);c.fillStyle='#db1427';c.transform(1,0,-.46,1,0,0);
    for(let x=0;x<570;x+=36)c.fillRect(x,0,18,84);
  });
  const cabGlass=print('medSideWindow',384,256,c=>{
    c.beginPath();c.moveTo(5,10);c.lineTo(172,10);c.lineTo(375,245);c.lineTo(35,245);
    c.quadraticCurveTo(5,240,5,202);c.closePath();c.clip();
    const tint=c.createLinearGradient(0,0,60,256);
    tint.addColorStop(0,'#102232');tint.addColorStop(.6,'#567584');tint.addColorStop(1,'#15202d');
    c.fillStyle=tint;c.fillRect(0,0,384,256);
    c.fillStyle='#18212b';c.fillRect(214,0,10,256);c.strokeStyle='#121923';c.lineWidth=18;c.stroke();
  });
  for(const s of [-1,1]){
    const angle=s*Math.PI/2;
    if(!delivery){
      decal(.97,.45,digits,s*1.027,1.78,-1.77,angle);
      part(.014,.122,5.36,red,s*1.026,1.23,-.1);
      decal(2.02,.136,stripe,s*1.037,1.23,-.86,angle);
      part(.018,.082,4.19,red,s*1.024,2.225,-.61);
    }else{
      part(.012,1.108,3.61,teal,s*1.026,1.695,-.9);
      decal(3.5,1.02,logo,s*1.037,1.695,-.9,angle);
      part(.016,.089,5.31,amber,s*1.028,1.074,-.12);
    }
    const sidePane=new THREE.Mesh(new THREE.PlaneGeometry(1.27,.82),cabGlass);
    sidePane.rotation.y=angle;sidePane.scale.x=-s;sidePane.position.set(s*1.031,1.72,1.68);g.add(sidePane);
    part(.015,.21,3.2,trim,s*1.023,.6,.13);
    if(!delivery){
      for(let i=0;i<9;i++){
        const z=-2.44+i*.59;
        if(i%2 && axles.some(a=>Math.abs(a-z)<.69))continue;
        part(.022,.216,.59,plum,s*1.025,i%2?.813:1.029,z);
      }
    }
    for(const z of axles){
      const arch=new THREE.Mesh(new THREE.TorusGeometry(.446,.028,6,20,Math.PI),paint);
      arch.rotation.y=angle;arch.position.set(s*1.022,.398,z);g.add(arch);
    }
    for(const z of [-1.98,1.08])part(.025,.046,.19,trim,s*1.05,1.265,z);
    for(const z of [-.99,.89])part(.025,.048,.13,amber,s*1.05,.58,z);
    part(.16,.05,.08,trim,s*(delivery?1.012:1.066),1.41,2.12);
    part(.119,.292,.158,trim,s*(delivery?1.039:1.123),1.52,2.12);
    if(!delivery){
      for(const z of [-2.5,1.19])part(.046,.088,.182,blue,s*1.04,2.32,z);
    }
    // Створки, петли, фонари и задние маячки.
    part(.89,1.74,.052,paint,s*.454,1.49,-2.91);
    if(!delivery){
      part(.89,.776,.04,trim,s*.454,1.786,-2.943);
      part(.758,.635,.038,glass(),s*.454,1.79,-2.968);
    }
    part(.165,.608,.105,taill(),s*.984,1.079,-2.874);
    part(.17,.126,.11,rim(),s*.984,.918,-2.882);
    for(const y of [.71,1.75])part(.1,.065,.071,paint,s*.89,y,-2.949);
    part(.216,.061,.054,trim,s*.16,1.097,-2.961);
    part(.17,.09,.06,taill(),s*.855,.464,-2.957);
    if(!delivery){
      part(.172,.105,.186,blue,s*.635,2.556,-2.57);
    }
    part(.325,.19,.09,headl(),s*.798,.945,2.922);
    part(.135,.07,.068,amber,s*.896,.806,2.926);
  }
  part(.022,1.85,.03,trim,0,1.47,-2.936);
  if(!delivery){
    decal(.74,.306,digits,0,2.316,-2.966,Math.PI);
    decal(1.14,.187,rearMark,0,1.267,-2.972,Math.PI);
    decal(1.794,.236,safety,0,.703,-2.983,Math.PI);
  }else{
    decal(1.72,.502,logo,0,1.764,-2.966,Math.PI);
  }
  decal(.561,.128,plate,.466,.957,-2.973,Math.PI);
  part(2.116,.253,.284,trim,0,.448,-2.842);
  part(1.76,.046,.175,rim(),0,.344,-2.908);
  part(.42,.051,.075,taill(),0,2.47,-2.848);
  // Наклонное лобовое стекло и световая панель над кабиной.
  part(1.89,1.07,.051,trim,0,1.717,2.095,-.7);
  part(1.8,.985,.043,glass(),0,1.747,2.117,-.7);
  part(2.113,.34,.263,trim,0,.54,2.848);
  part(1.173,.428,.065,trim,0,.924,2.929);
  for(let i=0;i<4;i++)part(1.02,.023,.024,rim(),0,.77+i*.095,2.969);
  decal(.56,.128,plate,0,.563,2.986,0);
  if(!delivery){
    part(1.23,.066,.263,trim,0,2.542,1.01);
    part(1.18,.075,.254,blue,0,2.6,1.01);
    part(.67,.077,.26,rim(),0,2.601,1.01);
    part(.8,.076,.661,paint,0,2.55,-.912);
  }
  equip(g,S.L/2,axles,.395,1.052,.889,.94,1.1,delivery?0:2.59);
  g.userData.truck=delivery?'van':'ambulance';
  g.userData.p={w:S.W,len:S.L,y0:0,y1:S.H,block:true,top:[[0,S.L,S.H]]};
  return g;
}

// Пожарная автоцистерна. Кабина с наклонным стеклом, три секции оборудования.
function makeFireEngine(S){
  const g=new THREE.Group(), paint=mat('fireRed',{color:0xdf2028,roughness:.35});
  const white=mat('fireWhite',{color:0xfafafa}),trim=mat('fireTrim',{color:0x18212e});
  const blue=mat('fireBlue',{color:0x124ecb,emissive:0x123dbb});
  const gold=mat('fireGold',{color:0xffcd38}),plate=plateMat(), axles=[-2.86,-1.65,3.17];
  function part(w,h,d,m,x,y,z,tilt=0){
    const o=box(w,h,d,m,x,y,z);o.rotation.x=tilt;g.add(o);return o;
  }
  function panel(w,h,m,x,y,z,a=0){
    const o=new THREE.Mesh(new THREE.PlaneGeometry(w,h),m);
    o.position.set(x,y,z);o.rotation.y=a;g.add(o);
  }
  const sign=M.fireSign ||= new THREE.MeshStandardMaterial({map:canvasTex(512,96,c=>{
    c.fillStyle='#b8141a';c.fillRect(0,0,512,96);c.fillStyle='#fff';
    c.textAlign='center';c.font='900 62px sans-serif';c.fillText('101   АСТАНА',256,71,478);
  })});
  const shutter=M.fireDoor ||= new THREE.MeshStandardMaterial({map:canvasTex(256,256,c=>{
    c.fillStyle='#bdc6cd';c.fillRect(0,0,256,256);
    for(let y=0;y<256;y+=16){
      c.fillStyle='#7b8996';c.fillRect(0,y,256,3);
      c.fillStyle='#e5edf1';c.fillRect(0,y+3,256,2);
    }
    c.fillStyle='#303c48';c.fillRect(95,223,66,12);
  })});
  wheels(g,[-.88,.88],axles,.49);
  part(1.44,.52,8.49,trim,0,.72,0);
  part(2.08,1.79,5.93,paint,0,1.94,-1.39);
  part(2.03,.52,2.61,paint,0,1.31,2.99);
  part(2.01,1.26,2.35,white,0,2.185,2.89);
  part(2.06,.14,2.48,paint,0,2.83,2.91);
  part(1.96,.95,.14,trim,0,2.21,4.114,-.15);
  part(1.84,.83,.046,glass(),0,2.22,4.211,-.15);
  part(1.94,.13,.2,paint,0,2.715,4.08);
  part(1.05,.53,.16,trim,0,1.12,4.29);
  for(let j=0;j<4;j++)part(.94,.028,.04,rim(),0,.946+.11*j,4.379);
  for(const s of [-1,1]){
    const a=s*Math.PI/2;
    for(const z of [2.3,3.49]){
      part(.044,.91,1.055,trim,s*1.01,2.18,z);
      part(.025,.8,.95,glass(),s*1.036,2.18,z);
      part(.025,.059,.22,trim,s*1.024,1.63,z-.31);
    }
    part(.11,.07,.32,trim,s*1.03,1.9,4.16);
    part(.084,.42,.18,trim,s*1.052,2.064,4.295);
    part(.46,.26,1.4,paint,s*.78,.95,2.36);
    part(.48,.42,.64,paint,s*.77,.87,4.04);
    part(.39,.18,.065,headl(),s*.771,.952,4.386);
    part(.33,.047,.06,gold,s*.77,.816,4.387);
    part(.15,.104,5.88,white,s*.976,1.124,-1.38);
    for(const z of [-3.31,-1.396,.52]){
      part(.025,1.276,1.811,trim,s*1.044,1.88,z);
      panel(1.72,1.19,shutter,s*1.062,1.88,z,a);
    }
    part(.03,.38,1.71,rim(),s*1.028,.744,.353);
    part(.06,.086,5.85,rim(),s*.944,2.884,-1.395);
    part(.062,.118,5.71,rim(),s*.362,2.984,-1.388);
    part(.53,.148,.29,blue,s*.558,2.998,3.74);
    part(.192,.145,.16,blue,s*.88,2.91,-4.274);
    part(.191,.42,.083,taill(),s*.889,1.012,-4.388);
    part(.194,.067,.084,gold,s*.889,1.11,-4.398);
    panel(1.44,.27,sign,s*1.047,2.675,.54,a);
  }
  for(let i=0;i<15;i++)part(.69,.045,.055,rim(),0,2.975,-4+i*.37);
  part(1.66,.057,.34,trim,0,2.919,3.74);
  part(2.09,.285,.346,trim,0,.61,4.311);
  part(2.09,.24,.218,trim,0,.622,-4.37);
  panel(1.42,1.258,shutter,0,1.815,-4.365,Math.PI);
  panel(1.589,.298,sign,0,2.642,-4.369,Math.PI);
  panel(1.28,.24,sign,0,1.475,4.322);
  panel(.61,.14,plate,0,.608,4.49);
  panel(.61,.14,plate,0,.624,-4.487,Math.PI);
  equip(g,S.L/2,axles,.49,1.057,.771,.952,1.012,3);
  g.userData.truck='fire';
  g.userData.p={w:S.W,len:S.L,y0:0,y1:S.H,block:true,top:[[0,S.L,S.H]]};
  return g;
}

const TRUCKS = {garbage:makeRefuseTruck,ambulance:makeHighVan,fire:makeFireEngine,van:S=>newTruck(makeGazelle,S,'van'),hauler:S=>newTruck(makeHauler,S,'hauler')};
function newTruck(build,S,name){
  const {g,axles,r,side,lampX,head,tail}=build(S,plateMat());
  equip(g,S.L/2,axles,r,side,lampX,head,tail);
  g.userData.truck=name;
  g.userData.p={w:S.W,len:S.L,y0:0,y1:S.H,block:true,top:[[0,S.L,S.H]]};
  return g;
}
const TRUCK_SPEC = {
  garbage:   { L: 8.6, W: 2.4, H: 3.05, w: 1.4 },
  hauler:    { L: 8.6, W: 2.4, H: 3.05, w: 1.6 },   // те же габариты, что у мусоровоза: поток не изменился
  fire:      { L: 9.0, W: 2.19, H: 3.1, w: 2 },
  ambulance: { L: 6.0, W: 2.2, H: 2.55, w: 2 },
  van:       { L: 6.0, W: 2.2, H: 2.52, w: 3 },
};
export const hasTrucks = () => true;
function makeTruck(localOnly=false) {
  const keys = localOnly ? ['garbage','ambulance'] : Object.keys(TRUCKS);
  let r = Math.random() * keys.reduce((a, k) => a + TRUCK_SPEC[k].w, 0), key = keys[0];
  for (const k of keys) if ((r -= TRUCK_SPEC[k].w) < 0) { key = k; break; }
  return TRUCKS[key](TRUCK_SPEC[key]);
}

// Все стороны кузова на одном холсте: автобус рисуется одним вызовом вместо шести
// (в пробке это сотни вызовов на кадр). Табло светится через общую карту свечения.
const ATLAS = [[0, 0, 1024, 256], [0, 256, 1024, 256], [768, 512, 128, 512], [768, 512, 128, 512], [0, 512, 384, 444], [384, 512, 384, 444]];
// Кузов со скруглёнными рёбрами: грани и развёртка как у обычного ящика, но углы гнутые и ловят блик.
// front/back = false — торец плоский (стык гармошки).
export function softBox(w, h, d, q = .2, front = true, back = true) {
  const g = new THREE.BoxGeometry(w, h, d, 7, 7, 7), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, e = [0, .42, .73, 1].map((k) => k * q);
  const line = (size) => { const H = size / 2; return [-H, -H + e[1], -H + e[2], -H + e[3], H - e[3], H - e[2], H - e[1], H]; };
  const X = line(w), Y = line(h), Z = line(d), at = (L, v, size) => L[Math.round((v / size + .5) * 7)];
  const v = new THREE.Vector3(), a = new THREE.Vector3(), face = new Int8Array(p.count);
  g.groups.forEach((o) => { for (let i = o.start; i < o.start + o.count; i++) face[g.index.getX(i)] = o.materialIndex; });
  for (let i = 0; i < p.count; i++) {
    v.set(at(X, p.getX(i), w), at(Y, p.getY(i), h), at(Z, p.getZ(i), d));
    const x = v.x / w, y = v.y / h, z = v.z / d;
    uv.setXY(i, ...[[.5 - z, .5 + y], [.5 + z, .5 + y], [.5 + x, .5 - z], [.5 + x, .5 + z], [.5 + x, .5 + y], [.5 - x, .5 + y]][face[i]]);
    const zl = -d / 2 + (back ? q : 0), zh = d / 2 - (front ? q : 0);
    a.set(THREE.MathUtils.clamp(v.x, -w / 2 + q, w / 2 - q), THREE.MathUtils.clamp(v.y, -h / 2 + q, h / 2 - q), THREE.MathUtils.clamp(v.z, zl, zh));
    if (face[i] > 3 && !(face[i] === 4 ? front : back)) { a.copy(v); a.x = THREE.MathUtils.clamp(v.x, -w / 2 + q, w / 2 - q); a.y = THREE.MathUtils.clamp(v.y, -h / 2 + q, h / 2 - q); }
    v.sub(a); if (v.lengthSq() < 1e-8) { p.setXYZ(i, a.x, a.y, a.z); continue; }
    v.normalize(); p.setXYZ(i, a.x + v.x * q, a.y + v.y * q, a.z + v.z * q); n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
let shellGeo = null;
const busLit = [], busSides = []; let busNight = false;
function sideMat(map, night) { const m = new THREE.MeshStandardMaterial({ map, roughness: .45, metalness: .1, emissiveMap: night, emissive: 0xffffff, emissiveIntensity: busNight ? .7 : 0 }); busSides.push(m); return m; }
function lightBuses(on) { busNight = on; for (const m of busLit) m.emissiveMap = m.userData.glow[+on]; for (const m of busSides) m.emissiveIntensity = on ? .7 : 0; }
function busShell() {
  if (shellGeo) return shellGeo;
  const g = softBox(BUS_W, BUS_Y1 - BUS_Y0, BUS_L, .2), uv = g.attributes.uv, done = new Uint8Array(uv.count);
  for (const { start, count, materialIndex } of g.groups) { const [x, y, w, h] = ATLAS[materialIndex]; for (let i = start; i < start + count; i++) { const v = g.index.getX(i); if (done[v]) continue; done[v] = 1; const px = Math.min(w - 1, Math.max(1, uv.getX(v) * w)), py = Math.min(h - 1, Math.max(1, (1 - uv.getY(v)) * h)); uv.setXY(v, (x + px) / 1024, 1 - (y + py) / 1024); } }
  g.clearGroups(); g.userData.shared = true;
  return (shellGeo = g);
}
function busAtlas(id, mats) {
  return (BUS_TEX['atlas' + id] ||= (() => {
    const paint = (pick, back) => canvasTex(1024, 1024, (c) => { c.fillStyle = back; c.fillRect(0, 0, 1024, 1024); ATLAS.forEach(([x, y, w, h], i) => { const im = pick(mats[i]); if (im && i !== 3) c.drawImage(im, x, y, w, h); });
      // крыша: не белый лист, а выгоревшая краска с пылью и потёками
      if (back !== '#000') { c.save(); c.globalCompositeOperation = 'multiply'; c.fillStyle = '#b4b6b6'; c.fillRect(768, 512, 128, 512); c.restore(); c.save(); c.translate(768, 512); tile(c, 'asphalt', 128, 512, 128, 128, 'soft-light', .9); c.fillStyle = 'rgba(60,58,52,.16)'; for (let k = 0; k < 14; k++) c.fillRect((k * 37) % 128, (k * 91) % 480, 3 + k % 5, 30 + (k * 53) % 90); c.restore(); } });
    const m = new THREE.MeshStandardMaterial({ map: paint((q) => q.map.image, '#f5f1ea'), roughness: .45, metalness: .1 });
    // днём светится только табло, ночью ещё и салон в окнах
    const glow = (night) => canvasTex(512, 512, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, 512, 512); c.scale(.5, .5); if (night) { c.drawImage(busSideNight(true, false).image, 0, 0, 1024, 256); c.drawImage(busSideNight(false, true).image, 0, 256, 1024, 256); } for (const q of [4, 5]) { const [x, y, w, h] = ATLAS[q]; c.drawImage(mats[q].emissiveMap.image, x, y, w, h); if (night) {      // салон через стекло: светлый потолок с лампами, головы и спинки сидений
        const X0 = x + w * (q === 4 ? .06 : .09), W = w * (q === 4 ? .88 : .82), Y0 = y + h * (q === 4 ? .222 : .215), H = h * (q === 4 ? .5 : .13), l = c.createLinearGradient(0, Y0, 0, Y0 + H);
        l.addColorStop(0, '#6e5c3c'); l.addColorStop(.25, '#3d3220'); l.addColorStop(1, '#0c0a07'); c.save(); c.beginPath(); c.roundRect(X0, Y0, W, H, 10); c.clip(); c.fillStyle = l; c.fillRect(X0, Y0, W, H);
        c.globalAlpha = .62; for (const [u, v, n] of (q === 4 ? [[.76, .4, 4]] : [[.13, .72, 1], [.33, .78, 2], [.745, .72, 3], [.905, .78, 4]])) bust(c, X0 + W * u, Y0 + H * v, w * .4, n, q === 5); c.globalAlpha = 1;
        c.restore(); } } });
    m.userData.glow = [glow(false), glow(true)]; m.emissive.set(0xffffff); m.emissiveIntensity = 1.4; m.emissiveMap = m.userData.glow[+busNight]; busLit.push(m);
    return m;
  })());
}
// Фонари: круглые светодиодные в корме, пара линз и ходовая полоска спереди.
const busGeo = new Map(), once = (key, make) => { if (!busGeo.has(key)) { const g = make(); g.userData.shared = true; busGeo.set(key, g); } return busGeo.get(key); };
const lampGeo = (q) => once('l' + q.toFixed(3), () => { const g = new THREE.CylinderGeometry(q, q * 1.08, .05, 14); g.rotateX(Math.PI / 2); return g; });
const softOnce = (...a) => once(a.join(), () => softBox(...a));
function busLamps(g, tail, front, back = -front, key = 'iveco') {
  const y = key === 'iveco' ? .78 : .9, frame = mat('busLampBox', { color: 0x14181c, roughness: .4 });
  for (const s of [-1, 1]) {
    const add = (to, geo, m, x, yy, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, yy, z); to.add(o); };
    add(g, softOnce(.42, .19, .05, .02), frame, s * .94, y, front + .005);
    for (const u of [-.095, .095]) add(g, softOnce(.155, .055, .05, .015), headl(), s * .94 + u, y + .04, front + .03), add(g, softOnce(.155, .055, .05, .015), headl(), s * .94 + u, y - .04, front + .03);
    if (key === 'iveco') add(g, lampGeo(.05), headl(), s * .95, .52, front + .01);
    add(tail, softOnce(.13, .62, .09, .035), taill(), s * 1.15, 1.22, back - .005);          // узкие вертикальные фонари
  }
}
function makeBus() {
  const g = new THREE.Group();
  const key = pickLivery(), L = LIVERIES[key];
  const ri = (Math.random() * BUS_ROUTES.length) | 0, route = BUS_ROUTES[ri];
  const tk = BUS_TEX[key] ||= {
    left: busSide(key, true, false),            // +X — слева по ходу, без дверей
    right: busSide(key, false, true),           // −X — справа по ходу, двери
    top: new THREE.MeshStandardMaterial({ map: busRoof(key), roughness: 0.75, color: 0xb4b6b6 }),
  };
  const fb = BUS_TEX[key + ri] ||= { front: busFront(key, route), back: busBack(key, route) };
  const sm = t => new THREE.MeshStandardMaterial({ map: t, roughness: 0.45, metalness: 0.1 });
  tk.mats ||= [sideMat(tk.left, busSideNight(true, false)), sideMat(tk.right, busSideNight(false, true)), tk.top, tk.top];
  // Светятся только символы табло. Маска общая для одинаковых маршрутов.
  const panel=(map,front)=>{
    const material=sm(map);
    material.emissiveMap=canvasTex(256*FACE,296*FACE,c=>{
      c.fillStyle='#000'; c.fillRect(0,0,256*FACE,296*FACE);
      const [x,y,w,h]=(front?[16,31,224,32]:[70,39,116,22]).map(v=>v*FACE);
      c.drawImage(map.image,x,y,w,h,x,y,w,h);
    });
    material.emissive.set(0xffffff);
    material.emissiveIntensity=1.4;
    return material;
  };
  const mats = [...tk.mats, fb.fm ||= panel(fb.front,true), fb.bm ||= panel(fb.back,false)];
  const H = BUS_Y1 - BUS_Y0;
  const body = new THREE.Mesh(busShell(), busAtlas(key + ri, mats));
  g.userData.mats = mats;
  body.position.y = BUS_Y0 + H / 2;
  body.castShadow = true;
  g.add(body);
  // воздуховоды на крыше; кондиционер — у края, чтобы по середине можно было бежать
  const ac = mat('busRoofUnit', { color: 0xe9ecef, roughness: 0.6 });
  g.add(new THREE.Mesh(softOnce(BUS_W - 0.42, 0.14, BUS_L - 0.6, .06), tk.top)); g.children.at(-1).position.y = BUS_Y1 + 0.03;
  // блок у края: по середине крыши бегает курьер
  { const o = new THREE.Mesh(softOnce(0.62, 0.34, 3.0, .1), ac); o.position.set(0.8, BUS_Y1 + 0.2, -1.2); o.castShadow = true; g.add(o); }
  for (let i = 0; i < 6; i++) g.add(box(.5, .02, .05, mat('busSlot', { color: 0x23282d, roughness: .8 }), .8, BUS_Y1 + .375, -2.2 + i * .13));
  busLamps(g, g, BUS_L / 2, -BUS_L / 2, key);
  // зеркала-«уши», как у городских автобусов
  const mirM = mat('busMirror', { color: 0x15181b, roughness: 0.5 });
  for (const s of [-1, 1]) {
    g.add(box(0.05, 0.05, 0.5, mirM, s * 1.28, 2.95, BUS_L / 2 - 0.1));
    { const o = new THREE.Mesh(softOnce(0.2, 0.44, 0.1, .045), mirM); o.position.set(s * 1.32, 2.6, BUS_L / 2 + 0.16); g.add(o); }
  }
  wheels(g, [-1.1, 1.1], AXLES, 0.5);
  equip(g,BUS_L/2,AXLES,0.5,1.28,0.92,0.86,1.0);
  const plate=plateMat();
  g.add(box(0.6,0.13,0.03,plate,0,0.48,BUS_L/2+0.01));
  g.add(box(0.71,0.16,0.03,plate,0,0.58,-BUS_L/2-0.01));
  // на остановке: открытые двери (справа по ходу — сторона −X), поворотник, наклон к бордюру
  const doorM = mat('busDoorOpen', { color: 0x0d1115, roughness: 0.9 });
  const doors = [];
  for (const [m0, m1] of DOORS) {
    const dz = BUS_L / 2 - (m0 + m1) / 2;
    const d = box(0.06, 2.4, m1 - m0 - 0.1, doorM, -BUS_W / 2 - 0.02, BUS_Y0 + 1.25, dz);
    d.visible = false; d.userData.keep = true; g.add(d); doors.push(d);
  }
  const blinkM = new THREE.MeshStandardMaterial({ color: 0xff9a1a, emissive: 0xff8a00, emissiveIntensity: 0 });
  const rearBlink = new THREE.Mesh(lampGeo(.088), blinkM); rearBlink.position.set(-1.14, 1.64, -BUS_L / 2 - .02);
  const blinkers = [rearBlink, box(0.04, 0.07, 0.16, blinkM, -BUS_W / 2 - 0.01, 1.08, BUS_L / 2 - 1.7)];
  blinkers.forEach((b) => g.add(b));
  let stopped = false;
  g.userData.setStopped = (on) => {
    stopped = g.userData.stopped = on;
    g.userData.indicator=false;
    blinkM.emissiveIntensity=0;
    doors.forEach((d) => { d.visible = on; });
    g.rotation.z = on ? 0.012 : 0;
  };
  g.userData.tick = (t) => {
    g.userData.indicator=(stopped || g.userData.arriving) && Math.sin(t*8)>0;
    blinkM.emissiveIntensity=g.userData.indicator?1.4:0;
  };
  g.userData.livery = key;
  return g;
}

// ---------- автобус-гармошка: передний салон, складчатое сочленение, прицеп со своей осью ----------
const BENDY = { L: 17.5, a: 9, b: 7.2 };                         // общая длина, передняя и задняя секции, м
function makeBendy() {
  const src = makeBus(), mats = src.userData.mats, key = src.userData.livery;
  const g = new THREE.Group(), rear = new THREE.Group(), fold = new THREE.Group();
  const half = BENDY.L / 2, za = half - BENDY.a / 2, zb = -half + BENDY.b / 2, joint = half - BENDY.a - (BENDY.L - BENDY.a - BENDY.b) / 2;
  const H = BUS_Y1 - BUS_Y0, dark = mat('bendyEnd', { color: 0x15181b, roughness: 0.9 });
  // секция берёт свою часть общего рисунка борта: from — сколько метров от передка пропустить
  const tail = BUS_TEX[key + '/tail'] ||= [busSide(key, true, false, 7.4), busSide(key, false, true, 7.4)].map((map, n) => sideMat(map, busSideNight(!n, !!n)));   // у прицепа надпись посередине
  const section = (len, from, front, z, to) => {
    const geo = once('b' + [len, from, front], () => { const geo = softBox(BUS_W, H, len, .2, front, !front), uv = geo.attributes.uv, done = new Set();
    for (const { start, count, materialIndex: f } of geo.groups.slice(0, 2)) for (let i = start; i < start + count; i++) { const q = geo.index.getX(i); if (done.has(q)) continue; done.add(q); uv.setX(q, f ? 1 - (from + (1 - uv.getX(q)) * len) / BUS_L : (from + uv.getX(q) * len) / BUS_L); }
    return geo; });
    const b = new THREE.Mesh(geo, mats.map((m, n) => n === (front ? 5 : 4) ? dark : !front && n < 2 ? tail[n] : m));
    b.position.set(0, BUS_Y0 + H / 2, z); b.castShadow = true; to.add(b);
    to.add(box(BUS_W - 0.3, 0.12, len - 0.3, mats[2], 0, BUS_Y1 + 0.06, z));
    to.add(box(0.6, 0.3, 2.4, mat('busRoofUnit', { color: 0xe9ecef, roughness: 0.6 }), 0.8, BUS_Y1 + 0.2, z - 0.3));
  };
  rear.position.z = fold.position.z = joint;
  section(BENDY.a, 0, true, za, g); section(BENDY.b, BUS_L - BENDY.b, false, zb - joint, rear);
  busLamps(g, rear, half, -half - joint, key);
  const mirM = mat('busMirror', { color: 0x15181b, roughness: 0.5 });
  for (const s of [-1, 1]) { g.add(box(0.05, 0.05, 0.5, mirM, s * 1.28, 2.95, half - 0.1)); { const o = new THREE.Mesh(softOnce(0.2, 0.44, 0.1, .045), mirM); o.position.set(s * 1.32, 2.6, half + 0.16); g.add(o); } }
  // гармошка: рёбра через одно выступают, складки между ними утоплены
  const rib = mat('bendyRib', { color: 0x4b5157, roughness: 0.85 }), crease = mat('bendyFold', { color: 0x1b1e22, roughness: 0.95 });
  const N = 13, span = BENDY.L - BENDY.a - BENDY.b + 0.12;
  for (let i = 0; i < N; i++) { const out = i % 2 === 0; fold.add(box(out ? 2.46 : 2.22, out ? H - 0.08 : H - 0.3, span / N, out ? rib : crease, 0, BUS_Y0 + H / 2 + (out ? 0 : -0.02), span / 2 - (i + 0.5) * span / N)); }
  fold.add(box(1.7, 0.16, span + 0.5, dark, 0, 0.4, 0));
  const front = [half - 2.35, half - 8.05], back = -half + 2.95;
  wheels(g, [-1.1, 1.1], front, 0.5); wheels(rear, [-1.1, 1.1], [back - joint], 0.5);
  equip(g, half, [...front, back], 0.5, 1.28, 0.92, 0.86, 1.0);
  const plate = plateMat();
  g.add(box(0.65, 0.16, 0.03, plate, 0, 0.52, half + 0.01)); rear.add(box(0.71, 0.16, 0.03, plate, 0, 0.58, -half - 0.01 - joint));
  for (const part of [rear, fold]) { bake(part, { collapse: true }); part.userData.keep = true; g.add(part); }
  g.userData.setStopped = (on) => { g.userData.stopped = on; };
  g.userData.tick = (t) => {                                     // на ходу прицеп чуть «виляет», складки идут за ним
    const a = g.userData.vehicle.moving ? 0.014 * Math.sin(t * 1.7) : 0;
    rear.rotation.y = a; fold.rotation.y = a / 2;
  };
  g.userData.livery = key; g.userData.p = PROPS.bendy;
  return g;
}

// ---------- легковые машины (как на улицах Астаны) ----------
// Силуэт выдавливается из бокового профиля — так получается узнаваемая форма.
// Габариты все в пределах хитбокса PROPS.car: длина ≤ 4.5, ширина ≤ 1.85,
// капот/багажник ≈ 0.98, крыша ≈ 1.6 — по ним бегает курьер.
const CAR_MODELS = {
  // Toyota Camry — самая «астанинская» машина
  camry:  { w: 0.20, L: 4.45, W: 1.82, H: 1.58, bot: 0.28, belt: 0.98, nose: 0.7, tail: 0.96, ws: 1.08, wsTop: 0.0, rwTop: -0.82, rw: -1.68, r: 0.35, round: 0.07, camry: true,
            colors: [0xf4f4f2, 0xf4f4f2, 0x16181b, 0x16181b, 0xb9bfc6, 0x6f747b, 0xe9e4d8], grille: 'dark' },
  // Chevrolet Cobalt / Hyundai Accent — компактный седан
  cobalt: { w: 0.15, L: 4.3, W: 1.74, H: 1.58, bot: 0.3, belt: 1.0, nose: 0.8, tail: 0.97, ws: 0.78, wsTop: -0.02, rwTop: -0.92, rw: -1.45, r: 0.32, round: 0.04,
            colors: [0xf4f4f2, 0xf4f4f2, 0xc2c6cb, 0xd9ccb2, 0x7a1c22, 0x5d6168], grille: 'dark' },
  // Toyota Land Cruiser / Lexus LX — большой рамный внедорожник
  cruiser:{ w: 0.14, L: 4.5, W: 1.85, H: 1.62, bot: 0.4, belt: 1.02, nose: 0.98, tail: 1.02, ws: 1.2, wsTop: 0.62, rwTop: -2.08, rw: -2.18, r: 0.39,
            colors: [0x111316, 0x111316, 0x111316, 0xf2f2ef, 0xe8e4da, 0x6b7076], grille: 'chrome', rails: true },
  // Hyundai Tucson / Kia Sportage — кроссовер
  tucson: { w: 0.13, L: 4.45, W: 1.84, H: 1.6, bot: 0.36, belt: 1.0, nose: 0.86, tail: 1.0, ws: 1.12, wsTop: 0.36, rwTop: -1.82, rw: -2.08, r: 0.37,
            colors: [0xf4f4f2, 0x8d939a, 0x16181b, 0x1f3a5c, 0x4a4f55], grille: 'dark' },
  // Новые профили в пределах прежнего объёма для столкновений.
  sonata:{w:0.09,L:4.46,W:1.80,H:1.49,bot:0.29,belt:0.94,nose:0.78,tail:0.99,
    ws:1.12,wsTop:0.09,rwTop:-0.68,rw:-1.82,r:0.34,round:0.055,
    colors:[0xf6f5ef,0xb7c0ca,0x334862,0x35383f],bar:'front'},
  k5:{w:0.09,L:4.45,W:1.81,H:1.48,bot:0.31,belt:0.99,nose:0.81,tail:1.01,
    ws:1.04,wsTop:0.14,rwTop:-0.88,rw:-1.7,r:0.35,round:0.035,
    colors:[0xe8ebed,0x323840,0x652331,0xf9f7f5],bar:'rear'},
  crossover:{w:0.10,L:4.39,W:1.84,H:1.60,bot:0.37,belt:1.01,nose:0.98,tail:1.02,
    ws:1.17,wsTop:0.52,rwTop:-1.49,rw:-2.04,r:0.38,round:0.04,rails:true,
    colors:[0x3b6468,0xedeae6,0x2d3f54,0xb4b7b4],bar:'both'},
  // такси — Cobalt с шашечками
  taxi:   { w: 0.10, base: 'cobalt', colors: [0xf6c21c, 0xf4f4f2], taxi: true },
};
const CAR_GEO = {};
const pickCar = () => { let r = Math.random(); for (const k in CAR_MODELS) if ((r -= CAR_MODELS[k].w) < 0) return k; return 'camry'; };

// выдавливание профиля (z — вдоль машины, y — вверх) на ширину width по оси X
function profile(pts, width, bevel = 0.04) {
  const sh = new THREE.Shape(); sh.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: width - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2 });
  geo.rotateY(-Math.PI / 2);
  geo.translate(width / 2 - bevel, 0, 0);
  return geo;
}
function carGeo(key) {
  if (CAR_GEO[key]) return CAR_GEO[key];
  const m = CAR_MODELS[key], h = m.L / 2;
  const body = profile([
    [-h, m.bot], [h, m.bot], [h, m.nose - 0.22], [h - 0.1, m.nose], ...(m.camry ? [[h - 0.6, m.nose + 0.12]] : []), [m.ws, m.belt],
    [m.rw, m.belt], [-h + 0.12, m.tail], [-h, m.tail - 0.24],
  ], m.W);
  // скруглённая линия стёкол: лобовое и заднее чуть выпуклые, крыша — дугой
  const b = m.round || 0, top = m.H - 0.06, A = [m.ws - 0.03, m.belt - 0.02], B = [m.wsTop, top], C = [m.rwTop, top], D = [m.rw + 0.03, m.belt - 0.02];
  const mid = (p, q, t, bulge) => [p[0] + (q[0] - p[0]) * t + bulge * 0.6, p[1] + (q[1] - p[1]) * t + bulge];
  const gl = b ? [A, mid(A, B, 0.55, b), [B[0] + 0.12, top - 0.01], [(B[0] + C[0]) / 2, top + b * 0.3], [C[0] - 0.12, top - 0.01], mid(D, C, 0.55, b).map((v, i) => i ? v : v - b * 1.2), D] : [A, B, C, D];
  const glassG = profile(gl, m.W - 0.2, 0.02);
  const rb = (m.round || 0) * 0.3;
  const roof = profile([[m.wsTop + 0.1, m.H - 0.08], [m.wsTop - 0.02, m.H - 0.01], [(m.wsTop + m.rwTop) / 2, m.H + rb], [m.rwTop + 0.03, m.H - 0.01], [m.rwTop - 0.08, m.H - 0.08]], m.W - 0.26, 0.02);
  return (CAR_GEO[key] = { body, glassG, roof });
}

// казахстанский номер: флаг и KZ слева, «123 ABC», код региона 01 (Астана)
const PLATES = [];
function plateTex() {
  if (PLATES.length < 14) {
    const L = 'ABCEHKMOPTXYZ';
    const num = String(100 + ((Math.random() * 900) | 0)) + ' ' + Array.from({ length: 3 }, () => L[(Math.random() * L.length) | 0]).join('');
    PLATES.push(canvasTex(256, 56, (c, w, h) => {
      c.fillStyle = '#fbfbf8'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#111'; c.lineWidth = 4; c.strokeRect(2, 2, w - 4, h - 4);
      c.fillStyle = '#00afca'; c.fillRect(8, 8, 30, 22);                  // флаг
      c.fillStyle = '#fec50c'; c.beginPath(); c.arc(23, 18, 5, 0, 7); c.fill();
      c.fillStyle = '#111'; c.font = 'bold 15px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('KZ', 23, 41);
      c.font = 'bold 36px sans-serif'; c.fillText(num, 124, 30, 154);
      c.fillRect(206, 6, 3, h - 12);
      c.font = 'bold 30px sans-serif'; c.fillText('01', 230, 30);
    }));
  }
  return PLATES[(Math.random() * PLATES.length) | 0];
}
const plateMats = [];
const plateMat = () => {
  if (plateMats.length < 14) plateMats.push(new THREE.MeshStandardMaterial({ map: plateTex(), roughness: 0.5 }));
  return plateMats[(Math.random() * plateMats.length) | 0];
};

const paintM = (c) => { const m = mat('paint' + c, { color: c, roughness: 0.32, metalness: 0.4 }); m.userData.paint = true; return m; };
// перекрасить кузов (все части с краской), для любого варианта модели
const repaint = (g, m) => g.traverse((o) => { if (o.material?.userData?.paint) o.material = m; });
// модели кузовов из Blender (assets/cars.glb, tools/blender/cars.py): части по ролям материалов
const CAR_GLB = {};
let carTexMat = null;   // материал с палитрой Kenney (одна текстура на все машины)
// Первая полоса палитры cars.glb — стекло. Сохраняем остальную раскраску
// и меняем только эту полосу при смене освещения.
let windowStrip, glassPeriod='day';
function reflectSky() {
  if(!windowStrip) return;
  const {ctx,tex}=windowStrip;
  const colors=glassPeriod==='night'?['#384b74','#223251','#6e7191','#101a30']:
    glassPeriod==='sunset'||glassPeriod==='dawn'?['#5b7397','#b6a2ad','#ffd39d','#29384d']:
    ['#325175','#72a1c2','#d0e5eb','#233e58'];
  const g=ctx.createLinearGradient(0,0,0,512);
  [0,0.48,0.61,0.68].forEach((k,i)=>g.addColorStop(k,colors[i]));
  ctx.fillStyle=g; ctx.fillRect(0,0,62,512);
  ctx.fillStyle='#10263f7a';
  for(let i=0;i<12;i++) ctx.fillRect(i*6,310-((i*41)%69),6,88);
  ctx.fillStyle='#ffffff38'; ctx.fillRect(0,125,62,17);
  tex.needsUpdate=true;
}
function carPalette(source) {
  if(!source.map?.image) return source;
  const material=source.clone();
  const tex=canvasTex(512,512,c=>c.drawImage(source.map.image,0,0,512,512));
  tex.flipY=false;
  windowStrip={ctx:tex.image.getContext('2d'),tex};
  material.map=tex;
  reflectSky();
  return material;
}
export function setCarModels(gltf) {
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    let p = o; while (p.parent && !CAR_MODELS[p.name]) p = p.parent;   // узел машины называется по модели
    if (!CAR_MODELS[p.name]) return;
    const g = toFloat(o.geometry.clone());
    g.applyMatrix4(o.matrixWorld);   // в узле — масштаб квантования; сами машины стоят в начале координат
    if (o.material.name === 'colormap') {
      carTexMat ||= carPalette(o.material);
      const {position,uv}=g.attributes;
      const top={camry:1.49,cobalt:1.27,cruiser:1.59,tucson:1.47,taxi:1.49}[p.name];
      if(windowStrip && top && uv) for(let i=0;i<position.count;i++) {
        if(Math.abs(uv.getX(i)-0.094)>0.006) continue;
        const v=(top-position.getY(i))/(top-0.98);
        uv.setXY(i,0.06+position.getX(i)*0.055+position.getZ(i)*0.004,0.06+v*0.88);
      }
    }
    (CAR_GLB[p.name] ||= []).push({ geo: g, role: o.material.name });
  });
}
// ---------- рисованные машины: на зад и перёд объёмной машины — картинка из assets/cars2d.webp ----------
// атлас 1536×512: верхний ряд — вид сзади, нижний — спереди; [x0, y0, x1, y1] (низ ячейки — колёса)
const ART_RECTS = [[3, 33, 253, 256], [259, 14, 509, 256], [515, 19, 765, 256], [771, 27, 1021, 256], [1027, 9, 1277, 256], [1283, 9, 1533, 256],
  [3, 290, 253, 512], [259, 275, 509, 512], [515, 275, 765, 512], [771, 292, 1021, 512], [1027, 273, 1277, 512], [1283, 269, 1533, 512]];
// модель → номер рисунка и цвет кузова под рисунок
const ART = { camry: [0, 0xf2f2f0, 2.0], cruiser: [1, 0x1b1d21, 2.12], tucson: [2, 0xb9bfc6, 2.08], cobalt: [3, 0xf2f2f0, 1.96], taxi: [4, 0xf6c21c, 1.98], police: [5, 0xf6f7f8, 2.0] };
let artMat = null;
// краска под рисунок: без металлика, чтобы белый кузов не серел рядом с белым рисунком
const artPaint = (c) => { const m = mat('apaint' + c, { color: c, roughness: 0.5, metalness: 0.05 }); m.userData.paint = true; return m; };
const artGeo = {};
export function setCarArt(tex) {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  artMat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, roughness: 0.55, metalness: 0 });
}
function artPlane(idx, width) {
  const key = idx + ':' + width;
  if (!artGeo[key]) {
    const [x0, y0, x1, y1] = ART_RECTS[idx], h = width * (y1 - y0) / (x1 - x0);
    const g = new THREE.PlaneGeometry(width, h);
    g.translate(0, h / 2 - 0.02, 0);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) ? x1 : x0) / 1536, 1 - (uv.getY(i) ? y0 : y1) / 512);
    artGeo[key] = g;
  }
  return artGeo[key];
}
// навесить рисунки на машину; art — ключ из ART; L — длина кузова
function addCarArt(g, art, L) {
  if (!artMat || !ART[art]) return false;
  const [i, , w] = ART[art];
  const back = new THREE.Mesh(artPlane(i, w), artMat), front = new THREE.Mesh(artPlane(i + 6, w * 1.01), artMat);
  back.position.z = -L / 2 - 0.04; back.rotation.y = Math.PI;
  front.position.z = L / 2 + 0.04;
  back.userData.art = front.userData.art = true;
  g.add(back, front);
  // номер KZ 01 — на место пустой таблички на рисунке
  const pl = g.userData.plates, hb = back.geometry.parameters.height, hf = front.geometry.parameters.height;
  if (pl) {
    pl[0].position.set(0, hf * 0.215, L / 2 + 0.07); pl[0].scale.set(w / 2.0, 1, 1);
    pl[1].position.set(0, hb * 0.405, -L / 2 - 0.07); pl[1].scale.set(w / 2.0, 1, 1);
  }
  return true;
}
// перекрасить машину под рисунок другой модели (полиция, правительственная)
function setCarArt2(g, art, L) {
  for (const c of [...g.children]) if (c.userData.art) g.remove(c);
  if (addCarArt(g, art, L)) repaint(g, artPaint(ART[art][1]));
}

function carFromGlb(parts, paint) {
  const g = new THREE.Group();
  const role = {
    paint: () => paint, glass: glass, dark: () => mat('carDark', { color: 0x1d1f22, roughness: 0.7 }),
    chrome: () => mat('chrome', { color: 0xd7dbe0, roughness: 0.2, metalness: 0.9 }), headl, taill, tyre, rim,
    grey: () => mat('rimDark', { color: 0x2a2c30, roughness: 0.6, metalness: 0.4 }),
    colormap: () => carTexMat,
  };
  for (const { geo, role: r } of parts) {
    const m = new THREE.Mesh(geo, (role[r] || role.dark)());
    m.castShadow = r !== 'chrome' && r !== 'headl' && r !== 'taill';
    g.add(m);
  }
  return g;
}
let taxiTex;
function makeCar(kind = pickCar()) {
  const spec = CAR_MODELS[kind];
  const key = spec.base || kind, m = { ...CAR_MODELS[key], ...spec };
  const paint = paintM(m.colors[(Math.random() * m.colors.length) | 0]);
  const glbParts = CAR_GLB[kind] || CAR_GLB[key];
  if (glbParts) {
    const art = ART[kind] ? kind : key;
    const body = carFromGlb(glbParts, artMat && ART[art] ? artPaint(ART[art][1]) : paint);
    const car = finishCar(body, m, kind, true, !!CAR_GLB[kind] && kind === 'taxi');
    addCarArt(car, art, m.L);
    return car;
  }
  const g = new THREE.Group();
  const geo = carGeo(key);
  const dark = mat('carDark', { color: 0x1d1f22, roughness: 0.7 });
  const chrome = mat('chrome', { color: 0xd7dbe0, roughness: 0.2, metalness: 0.9 });
  const add = (geom, material) => { const o = new THREE.Mesh(geom, material); o.castShadow = true; g.add(o); return o; };
  add(geo.body, paint);
  add(geo.glassG, glass());
  add(geo.roof, paint);
  const h = m.L / 2;
  // стойка B между окнами
  g.add(box(m.W - 0.17, m.H - m.belt - 0.1, 0.1, dark, 0, (m.H + m.belt) / 2 - 0.03, (m.wsTop + m.rwTop) / 2 + 0.12));
  // фары, решётка, бамперы
  for (const s of [-1, 1]) {
    if (m.camry) g.add(box(0.5, 0.07, 0.1, headl(), s * (m.W / 2 - 0.32), m.nose - 0.05, h - 0.03).rotateX(-0.5));   // узкие фары Camry
    else g.add(box(0.42, 0.12, 0.08, headl(), s * (m.W / 2 - 0.3), m.nose - 0.1, h + 0.01));
    g.add(box(m.camry ? 0.5 : 0.38, m.camry ? 0.09 : 0.13, 0.06, taill(), s * (m.W / 2 - 0.28), m.tail - 0.1, -h - 0.04));
    g.add(box(0.07, 0.1, 0.26, dark, s * (m.W / 2 + 0.04), m.belt + 0.08, m.ws - 0.12));   // зеркала
  }
  if (m.grille === 'chrome') {
    g.add(box(0.95, 0.36, 0.05, chrome, 0, m.nose - 0.24, h + 0.04));
    for (let i = 0; i < 4; i++) g.add(box(0.88, 0.03, 0.06, dark, 0, m.nose - 0.36 + i * 0.08, h + 0.05));
  } else {
    if (m.camry) {   // у Camry узкая верхняя и большая нижняя решётка «в сетку»
      g.add(box(0.5, 0.06, 0.06, dark, 0, m.nose - 0.08, h + 0.03));
      g.add(box(1.35, 0.26, 0.06, dark, 0, m.bot + 0.17, h + 0.04));
      g.add(box(0.2, 0.06, 0.07, chrome, 0, m.nose - 0.08, h + 0.04));
    } else {
      g.add(box(0.72, 0.16, 0.05, dark, 0, m.nose - 0.14, h + 0.04));
      g.add(box(1.1, 0.16, 0.05, dark, 0, m.bot + 0.14, h + 0.04));
    }
  }
  g.add(box(m.W - 0.04, 0.12, 0.08, dark, 0, m.bot + 0.06, -h + 0.02));
  if (m.rails) for (const s of [-1, 1]) g.add(box(0.05, 0.05, m.wsTop - m.rwTop - 0.3, dark, s * (m.W / 2 - 0.2), m.H + 0.03, (m.wsTop + m.rwTop) / 2));
  wheels(g, [-(m.W / 2 - 0.06), m.W / 2 - 0.06], [-(h - 0.92), h - 0.98], m.r);
  finishCar(g,m,kind,false);
  if(m.bar) {
    // Вписываем в игровой объём вместе с зеркалами и бамперами.
    const b=new THREE.Box3().setFromObject(g);
    g.scale.set(PROPS.car.w/(2*Math.max(-b.min.x,b.max.x)),
      Math.min(1,PROPS.car.y1/b.max.y),PROPS.car.len/(2*Math.max(-b.min.z,b.max.z)));
    const fx=g.userData.vehicle;
    fx.half*=g.scale.z; fx.side*=g.scale.x; fx.lampX*=g.scale.x;
    fx.axles=fx.axles.map(z=>z*g.scale.z);
    fx.headY*=g.scale.y; fx.tailY*=g.scale.y;
    fx.radius*=g.scale.y; fx.scale.multiplyScalar(g.scale.y);
  }
  return g;
}
// номера, такси — общие для обоих вариантов кузова
function finishCar(g, m, kind, glb, ownTaxi = false) {
  equipCar(g,m,kind,glb);
  const h = m.L / 2;
  if(m.bar) {
    if(m.bar!=='rear') g.add(box(1.57,0.037,0.035,headl(),0,m.nose-0.036,h+0.015));
    if(m.bar!=='front') g.add(box(1.56,0.042,0.035,taill(),0,m.tail-0.084,-h-0.05));
    const trim=mat('sportTrim',{color:0x1b2531,roughness:0.4});
    for(const side of [-1,1]) {
      g.add(box(0.05,0.095,2.08,trim,side*m.W/2,m.bot+0.05,0));
      for(const z of [-0.8,0.29]) g.add(box(0.045,0.045,0.24,trim,side*(m.W/2+0.038),m.belt-0.13,z));
    }
  }
  const pm = plateMat();   // один номер спереди и сзади
  const fr = box(0.52, 0.11, 0.02, pm, 0, m.bot + 0.24, h + (glb ? 0.0 : 0.07));
  g.add(fr);
  const rear = box(0.52, 0.11, 0.02, pm, 0, m.tail - 0.34, -h - (glb ? 0.0 : 0.07));
  g.userData.plates = [fr, rear];
  rear.rotation.y = Math.PI; g.add(rear);
  if (m.taxi) {
    taxiTex ||= canvasTex(128, 32, (c, w, hh) => {
      for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#111' : '#f6c21c'; c.fillRect(i * 8, j * 8, 8, 8); }
      c.fillStyle = '#f6c21c'; c.fillRect(0, 16, w, 16);
      c.fillStyle = '#111'; c.font = 'bold 15px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('TAXI', w / 2, 24);
    });
    const tm = mat('taxiSign', { map: taxiTex, emissiveMap:taxiTex, emissive:0x685419, roughness: 0.5 });
    if(!ownTaxi) g.add(box(0.62, 0.18, 0.24, tm, 0, m.H + 0.09, (m.wsTop + m.rwTop) / 2));
    // шашечки по борту
    for (const s of [-1,1]) g.add(box(0.018,0.24,1.42,tm,s*(ownTaxi?0.818:m.W/2+0.04),0.825,-0.13));
  }
  g.userData.model = kind;
  return g;
}
const makeAnyCar = () => makeSpriteCar() || makeCar();   // рисованная машина, если картинка загрузилась

// ---------- водоналивное ограждение ----------
function makeBarrier() {
  const g = new THREE.Group();
  const red = mat('bRed', { color: 0xd8312a, roughness: 0.6 });
  const wht = mat('bWht', { color: 0xf4f2ee, roughness: 0.6 });
  for (let i = 0; i < 2; i++) {
    const b = box(0.94, 0.9, 0.5, i ? wht : red, -0.48 + i * 0.96, 0.45);
    const p = b.geometry.attributes.position; // трапеция: уже сверху
    for (let j = 0; j < p.count; j++) if (p.getY(j) > 0) p.setZ(j, p.getZ(j) * 0.45);
    b.geometry.computeVertexNormals();
    g.add(b);
    const x=b.position.x, trim=i ? red : wht;
    g.add(box(.93,.12,.5,b.material,x,.06));
    for(const side of [-1,1]){
      g.add(box(.07,.47,.38,b.material,x+side*.32,.39));
      g.add(box(.14,.09,.29,trim,x+side*.31,.77));
    }
    g.add(box(.32,.072,.3,mat('barrierSlot',{color:0x372f31}),x,.74));
  }
  return g;
}

// ---------- конусы ----------
function makeCones() {
  const g = new THREE.Group();
  const orange = mat('cone', { color: 0xff6a1a, roughness: 0.55 });
  const stripe = mat('coneStripe', { color: 0xffffff, roughness: 0.5, emissive: 0x333333 });
  const base = mat('coneBase', { color: 0x2b2b2b, roughness: 0.9 });
  for (const x of [-0.62, 0, 0.62]) {
    const z=x===0?.045:-.035;
    g.add(box(.41,.055,.41,base,x,.028,z));
    const levels=[.055,.21,.30,.42,.51,.7];
    const radius=y=>.209-.26*y;
    for(let j=1;j<levels.length;j++){
      const a=levels[j-1], b=levels[j];
      const band=new THREE.Mesh(new THREE.CylinderGeometry(radius(b),radius(a),b-a,12,1,true),j%2?orange:stripe);
      band.position.set(x,(a+b)/2,z);
      band.castShadow=true;
      g.add(band);
    }
  }
  return g;
}

// ---------- шлагбаум: перепрыгнуть или подкатиться ----------
const stripesTex = () => (M.stripes ||= canvasTex(256, 32, (c, w, h) => {
  for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#e0261f'; c.fillRect(i * 32, 0, 32, h); }
}));
function makeBoom() {
  const g = new THREE.Group();
  const post = mat('post', { color: 0x9aa1ab, roughness: 0.5, metalness: 0.4 });
  g.add(box(0.22, 1.15, 0.22, post, -1.12, 0.575));
  g.add(box(0.34, 0.24, 0.3, mat('boomBox', { color: 0xf0c22a, roughness: 0.6 }), -1.12, 1.05));
  const arm = box(2.2, 0.13, 0.1, new THREE.MeshStandardMaterial({ map: stripesTex(), roughness: 0.5 }), 0, 1.05);
  g.add(arm);
  g.add(box(0.12, 0.12, 0.12, taill(), 1.05, 1.05, 0.03));
  return g;
}

// ---------- строительный щит: только подкат ----------
const chevronTex = () => (M.chevron ||= canvasTex(256, 160, (c, w, h) => {
  c.fillStyle = '#ffd21a'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#1c1c1c';
  for (let i = -4; i < 10; i++) {
    c.beginPath();
    c.moveTo(i * 40, h); c.lineTo(i * 40 + 20, h); c.lineTo(i * 40 + 60, 104); c.lineTo(i * 40 + 40, 104);
    c.fill();
  }
  c.fillStyle = '#1c1c1c';
  c.font = '900 38px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('ЖӨНДЕУ', w / 2, 34);
  c.font = '700 22px system-ui, sans-serif';
  c.fillText('жұмыстары', w / 2, 72);
}));
function makeGantry() {
  const g = new THREE.Group();
  const post = mat('post');
  for (const x of [-1.1, 1.1]) g.add(box(0.14, 2.75, 0.14, post, x, 1.375));
  g.add(box(2.2, 1.55, 0.08, new THREE.MeshStandardMaterial({ map: chevronTex(), roughness: 0.6 }), 0, 1.85));
  for (const x of [-0.9, 0.9]) g.add(box(0.16, 0.16, 0.16, mat('flash', { color: 0xffb020, emissive: 0xff9900, emissiveIntensity: 1 }), x, 2.7));
  return g;
}

// ---------- яма / ремонт дороги: только прыжок ----------
// яма с водой: светлый край разбитого асфальта, внутри лужа с отражением неба — видно издалека
const holeTex = () => (M.hole ||= canvasTex(256, 320, (c, w, h) => {
  c.clearRect(0, 0, w, h);
  const blob = (k, wob, col) => {
    c.fillStyle = col; c.beginPath();
    const n = 22;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2, r = k * (0.9 + Math.sin(i * 2.7) * wob);
      const x = w / 2 + Math.cos(a) * w * 0.48 * r, y = h / 2 + Math.sin(a) * h * 0.48 * r;
      i ? c.lineTo(x, y) : c.moveTo(x, y);
    }
    c.fill();
  };
  blob(1.0, 0.08, '#b9b4a8');                     // светлый выкрошенный асфальт
  for (let i = 0; i < 220; i++) {                 // крошка по краю
    const a = Math.random() * 7, r = 0.36 + Math.random() * 0.13;
    c.fillStyle = `rgba(${150 + Math.random() * 70},${145 + Math.random() * 60},${130 + Math.random() * 50},0.95)`;
    c.fillRect(w / 2 + Math.cos(a) * w * r, h / 2 + Math.sin(a) * h * r, 3, 3);
  }
  blob(0.8, 0.06, '#6b5a45');                     // земля
  // вода: отражение неба — светло-голубая сверху, глубже к низу
  c.save();
  c.beginPath(); c.ellipse(w / 2, h / 2, w * 0.34, h * 0.35, 0, 0, 7); c.clip();
  const gr = c.createLinearGradient(0, h * 0.15, 0, h * 0.85);
  gr.addColorStop(0, '#cfe8fb'); gr.addColorStop(0.5, '#7fb6e0'); gr.addColorStop(1, '#3f73a6');
  c.fillStyle = gr; c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 3;   // рябь
  for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(w / 2 + (i - 1.5) * 18, h / 2 + (i % 2 ? -20 : 25), 30 + i * 8, 8, 0, 0, 7); c.stroke(); }
  c.fillStyle = 'rgba(255,255,255,0.9)';                      // блики
  c.fillRect(w * 0.36, h * 0.3, 46, 5); c.fillRect(w * 0.5, h * 0.36, 28, 4);
  c.restore();
}));
function makeHole() {
  const g = new THREE.Group();
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.1),
    new THREE.MeshStandardMaterial({ map: holeTex(), transparent: true, roughness: 0.25, metalness: 0.1, emissive: 0x1c2630, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  decal.rotation.x = -Math.PI / 2;
  decal.position.y = 0.012;
  g.add(decal);
  // конусы со светоотражающими полосами
  const orange = mat('cone', { color: 0xff6a1a, roughness: 0.6 });
  const stripe = mat('coneStripe', { color: 0xffffff, emissive: 0x777777, roughness: 0.4 });
  for (const [x, z] of [[-1.0, 0.95], [1.0, 0.95], [-1.0, -0.95], [1.0, -0.95]]) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.62, 12), orange);
    c.position.set(x, 0.31, z);
    c.castShadow = true;
    g.add(c);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.125, 0.1, 12), stripe);
    st.position.set(x, 0.33, z);
    g.add(st);
  }
  // знак «!» сбоку, повёрнут к игроку
  holeSign ||= canvasTex(128, 112, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = '#d8282f'; c.beginPath(); c.moveTo(w / 2, 4); c.lineTo(w - 4, h - 4); c.lineTo(4, h - 4); c.fill();
    c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(w / 2, 22); c.lineTo(w - 22, h - 14); c.lineTo(22, h - 14); c.fill();
    c.fillStyle = '#111'; c.font = '900 52px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('!', w / 2, h * 0.62);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.62), new THREE.MeshBasicMaterial({ map: holeSign, transparent: true, side: THREE.DoubleSide }));
  sign.position.set(1.15, 0.95, 1.05);
  g.add(sign);
  g.add(box(0.04, 0.7, 0.04, mat('sgPole', { color: 0x9aa1a8, roughness: 0.4, metalness: 0.6 }), 1.15, 0.35, 1.04));
  return g;
}
let holeSign;

// Монета 200 теңге образца 2020 года: кольцо из светлого нейзильбера, внутри золотистый диск
// (18,3 мм из 26). «200» на горизонтальной штриховке, внизу TEŃGE, слева QUB.
// Рисуется один раз для всей трассы. Номинал декоративный.
function tengeFace(c) {
  const O=256, R=236, D=172, grad=(stops)=>{const g=c.createLinearGradient(70,30,430,490);stops.forEach(([t,v])=>g.addColorStop(t,v));return g;};
  const silver=grad([[0,'#dfe5ea'],[.22,'#b4bdc5'],[.45,'#8d98a2'],[.62,'#ccd4da'],[1,'#7c8791']]);
  const gold=grad([[0,'#f3cd55'],[.25,'#e0a422'],[.5,'#c07f0c'],[.7,'#ecb93c'],[1,'#a96c08']]);
  const circle=(r)=>{c.beginPath();c.arc(O,O,r,0,7);}, ring=(r,col,w)=>{circle(r);c.strokeStyle=col;c.lineWidth=w;c.stroke();};
  c.fillStyle='#14171c';c.fillRect(0,0,512,512);                 // тёмный ободок: монета видна и на снегу, и на асфальте
  circle(R);c.fillStyle=silver;c.fill();
  ring(R-5,'#eef2f5',6);ring(R-12,'#59636d',3);
  // орнамент кольца: вертикальные штрихи волной сверху и снизу
  c.save();circle(R-14);c.arc(O,O,D+10,0,7,true);c.clip('evenodd');
  for(let x=96;x<=416;x+=9){
    const u=(x-O)/160, lift=16*Math.cos(u*9);
    for(const q of [-1,1]){
      if(q>0&&Math.abs(x-O)<92)continue;                          // место для TEŃGE
      const y0=O+q*(Math.sqrt(Math.max(0,(D+16)**2-(x-O)**2))||60), y1=y0+q*(26+lift);
      c.strokeStyle='#6f7a84';c.lineWidth=4;c.beginPath();c.moveTo(x,y0);c.lineTo(x,y1);c.stroke();
      c.strokeStyle='#ffffff';c.lineWidth=2;c.beginPath();c.moveTo(x-3,y0);c.lineTo(x-3,y1);c.stroke();
    }
  }
  c.restore();
  // диск
  circle(D);c.fillStyle=gold;c.fill();ring(D,'#3a2606',9);ring(D-7,'#ffe28a',4);
  c.save();circle(D-9);c.clip();
  for(let y=84;y<430;y+=9){c.fillStyle='rgba(150,98,14,.42)';c.fillRect(80,y,352,3);c.fillStyle='rgba(255,246,196,.5)';c.fillRect(80,y+3,352,2);}
  c.restore();
  c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
  c.font='900 176px Arial, sans-serif';
  c.strokeStyle='#ffdf80';c.lineWidth=30;c.strokeText('200',O,O+6,286);
  c.strokeStyle='#2e1c02';c.lineWidth=22;c.strokeText('200',O,O+6,286);
  c.fillStyle='#fffbe6';c.fillText('200',O,O+4,286);
  // буквы по кольцу
  const arc=(t,a,r,size,flip)=>{c.font='900 '+size+'px Arial, sans-serif';const step=size*.76/r;[...t].forEach((ch,i)=>{const q=a+(flip?-1:1)*(i-(t.length-1)/2)*step;c.save();c.translate(O+Math.cos(q)*r,O+Math.sin(q)*r);c.rotate(q+(flip?-1:1)*Math.PI/2);c.strokeStyle='#ffffff';c.lineWidth=6;c.strokeText(ch,0,0);c.fillStyle='#3a424b';c.fillText(ch,0,0);c.restore();});};
  arc('TEŃGE',Math.PI/2,207,48,true);arc('QUB',Math.PI,207,32,false);
  c.save();c.translate(O+207,O);c.rotate(Math.PI/4);c.fillStyle='#3a424b';c.fillRect(-13,-13,26,26);c.fillStyle='#f3f6f8';c.fillRect(-6,-6,12,12);c.restore();
}

// ---------- монета ₸ ----------
const COIN_R = .36;                               // чуть крупнее прежней: издалека читаются кольцо и середина
let coinGeo = null, coinMats = null;
// все монеты — один инстанс-меш (3 вызова отрисовки на все монеты вместо 3 на каждую)
export function makeCoinMesh(max) {
  makeCoin();
  const m = new THREE.InstancedMesh(coinGeo, coinMats, max);
  m.count = 0; m.castShadow = true; m.frustumCulled = false;
  return m;
}
export function makeCoin() {
  if (!coinGeo) {
    coinGeo = new THREE.CylinderGeometry(COIN_R,COIN_R,.075,36);
    coinGeo.rotateX(Math.PI/2);
    // Разворачиваем оборотную сторону по горизонтали относительно камеры.
    const {position,normal,uv}=coinGeo.attributes;
    for(let i=0;i<position.count;i++){
      const nz=normal.getZ(i);
      if(Math.abs(nz)>.99)uv.setXY(i,.5+nz*position.getX(i)/COIN_R/2,.5+position.getY(i)/COIN_R/2);
    }
    const face=canvasTex(512,512,tengeFace);
    const milling=canvasTex(512,32,(c,w,h)=>{
      c.fillStyle='#59626b';c.fillRect(0,0,w,h);                 // гурт: 16 секторов, гладкие чередуются с рифлёными
      for(let x=0;x<w;x+=8)if((x>>5)%2){c.fillStyle='#a5afb8';c.fillRect(x,0,3,h);c.fillStyle='#2f363d';c.fillRect(x+5,0,2,h);}
    });
    const edge=new THREE.MeshStandardMaterial({map:milling,metalness:.35,roughness:.35,
      emissiveMap:milling,emissive:0xffffff,emissiveIntensity:.2});
    const faceM=new THREE.MeshStandardMaterial({map:face,color:0xb8b8b8,metalness:.15,roughness:.4,
      emissiveMap:face,emissive:0xffffff,emissiveIntensity:.34});
    coinMats = [edge, faceM, faceM];
  }
  const m = new THREE.Mesh(coinGeo, coinMats);
  m.castShadow = true;
  return m;
}

export { makeAnyCar, makeCar };
// ---------- тротуар: штендер кафе (раскладная табличка) ----------
const STAND_TEXT = [['КОФЕ', '#6b3e26'], ['ШАУРМА', '#c8372d'], ['САМСА', '#d9822b'], ['АҚЦИЯ', '#1b6fa8'], ['ЛАВАШ', '#2a8a57'], ['ОБЕД 1500 ₸', '#3a3f47']];
const standTex = {};
function makeStand() {
  const g = new THREE.Group();
  const [t, bg] = STAND_TEXT[(Math.random() * STAND_TEXT.length) | 0];
  const tex = standTex[t] ||= canvasTex(128, 160, (c, w, h) => {
    c.fillStyle = '#20242a'; c.fillRect(0, 0, w, h);
    c.fillStyle = bg; c.fillRect(8, 8, w - 16, h - 16);
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    let fs = 30; c.font = `900 ${fs}px sans-serif`;
    while (c.measureText(t).width > w - 24 && fs > 14) { fs -= 2; c.font = `900 ${fs}px sans-serif`; }
    c.fillText(t, w / 2, h / 2);
  });
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 });
  for (const sgn of [-1, 1]) {
    const b = box(0.85, 1.0, 0.04, m, 0, 0.15 + 0.5, sgn * 0.2);
    b.rotation.x = sgn * 0.33;
    g.add(b);
  }
  return g;
}
// бетонный вазон с цветами
const makePlanter=()=>parkFurniture('planter');

// ---------- электросамокат (как прокатные в Астане) ----------
export function makeScooter() {
  const g=new THREE.Group(), fork=new THREE.Group();
  fork.name='steeringFork';
  fork.position.z=-.54;
  const dark=mat('rentalTrim',{color:0x242a32,roughness:.68});
  const alloy=mat('rentalAlloy',{color:0x485360,roughness:.46,metalness:.35});
  // Своя окраска у каждого экземпляра, включая повторно используемые бонусы.
  const paint=new THREE.MeshStandardMaterial({color:0xffcc09,roughness:.38});
  const deck=new THREE.MeshStandardMaterial({color:0x485360,roughness:.48});
  paint.userData.live=deck.userData.live=true;
  g.userData.setBlue=blue=>{
    g.userData.blue=blue;
    paint.color.setHex(blue?0x119ff5:0xffcc09);
    deck.color.setHex(blue?0x1266ce:0x485360);
  };
  function tube(parent,m,r,h,x,y,z,angle=0){
    const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,12),m);
    o.position.set(x,y,z);o.rotation.z=angle;parent.add(o);return o;
  }
  // Широкая батарейная дека, накладка с поперечными канавками и задний фонарь.
  g.add(box(.212,.083,.77,deck,0,.128,-.038),box(.19,.016,.72,dark,0,.176,-.038));
  for(let i=0;i<12;i++)g.add(box(.168,.004,.008,alloy,0,.185,-.33+i*.054));
  for(const side of [-1,1]){
    g.add(box(.012,.022,.61,paint,.106*side,.14,-.046));
    g.add(box(.036,.062,.225,deck,.081*side,.129,.387));
    fork.add(box(.032,.178,.057,alloy,side*.064,.204,0));
  }
  const neck=box(.114,.29,.111,deck,0,.244,-.445);
  neck.rotation.x=-.57;g.add(neck);
  g.add(box(.113,.068,.06,dark,0,.21,.596),box(.095,.045,.017,taill(),0,.213,.633));
  // Нижняя муфта, цветная стойка и складной замок.
  for(const [m,r,h,y] of [[alloy,.055,.245,.344],[paint,.042,.604,.756],[dark,.047,.109,1.105]]){
    tube(fork,m,r,h,0,y,(y-.13)*.078).rotation.x=.078;
  }
  fork.add(box(.108,.082,.087,dark,0,.425,.023),box(.055,.053,.023,paint,0,.418,.074));
  tube(fork,dark,.024,.634,0,1.16,.08,Math.PI/2);
  for(const side of [-1,1]){
    const grip=tube(fork,tyre(),.034,.133,side*.27,1.16,.08,Math.PI/2);
    grip.name=side<0?'leftGrip':'rightGrip';
    grip.userData.keep=true;
    tube(fork,paint,.035,.017,side*.197,1.16,.08,Math.PI/2);
    fork.add(box(.111,.015,.019,alloy,side*.226,1.142,.014));
    fork.add(box(.02,.018,.069,alloy,side*.174,1.145,.045));
  }
  fork.add(box(.139,.087,.124,dark,0,1.184,.084));
  fork.add(box(.105,.009,.076,mat('rentalScreen',{color:0x143b43,emissive:0x075143}),0,1.231,.084));
  fork.add(box(.086,.043,.02,headl(),0,1.17,.014));
  // Крылья остаются неподвижны относительно вилки и деки.
  function wheel(parent,z){
    const axle=new THREE.Group();
    axle.position.set(0,.13,z);
    const rubber=new THREE.Mesh(new THREE.TorusGeometry(.098,.032,8,24),tyre());
    rubber.rotation.y=Math.PI/2;axle.add(rubber);
    tube(axle,alloy,.081,.068,0,0,0,Math.PI/2);
    tube(axle,dark,.055,.074,0,0,0,Math.PI/2);
    tube(axle,rim(),.022,.079,0,0,0,Math.PI/2);
    for(const side of [-1,1])axle.add(box(.006,.034,.015,paint,side*.036,.061,0));
    const guard=new THREE.Mesh(new THREE.CylinderGeometry(.149,.149,.104,20,1,true,Math.PI/2-1.27,2.54),
      mat('rentalGuard',{color:0x313943,side:THREE.DoubleSide}));
    guard.rotation.z=Math.PI/2;guard.position.set(0,.13,z);parent.add(guard);
    bake(axle,{collapse:true});
    axle.userData.keep=true;parent.add(axle);return axle;
  }
  const front=wheel(fork,0), rear=wheel(g,.49);
  g.userData.roll=meters=>{
    front.rotation.x=rear.rotation.x=(rear.rotation.x-meters/.13)%(2*Math.PI);
  };
  bake(fork,{collapse:true});
  fork.userData.keep=true;g.add(fork);
  return bake(g,{collapse:true});
}
// Городской прокатный велосипед. Вилка, колёса и педали движутся независимо.
export function makeCityBike(){
  const g=new THREE.Group(), fork=new THREE.Group();
  fork.name='steeringFork';fork.position.z=-.61;
  const metal=mat('bikeSilver',{color:0xc6d5dc,metalness:.48,roughness:.39});
  const dark=mat('bikeGraphite',{color:0x222931});
  const cyan=mat('bikeAqua',{color:0x00bfcf}), gold=mat('bikeGold',{color:0xffce37});
  const orange=mat('bikeReflector',{color:0xff9206,emissive:0x753500});
  function rod(parent,m,r,a,b){
    const start=new THREE.Vector3(...a), end=new THREE.Vector3(...b);
    const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,start.distanceTo(end),8),m);
    o.position.lerpVectors(start,end,.5);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),end.sub(start).normalize());
    parent.add(o);return o;
  }
  function wheel(parent,z){
    const hub=new THREE.Group();hub.position.set(0,.35,z);
    for(const [r,t,m] of [[.324,.026,tyre()],[.297,.014,metal]]){
      const ring=new THREE.Mesh(new THREE.TorusGeometry(r,t,7,32),m);
      ring.rotation.y=Math.PI/2;hub.add(ring);
    }
    for(let i=0;i<18;i++){
      const angle=i*Math.PI/9, y=Math.cos(angle), z=Math.sin(angle);
      rod(hub,metal,.003,[i%2?.028:-.028,0,0],[0,y*.295,z*.295]);
      if(i%9===0)hub.add(box(.017,.042,.104,orange,0,y*.236,z*.236));
    }
    rod(hub,dark,.042,[-.055,0,0],[.055,0,0]);
    bake(hub,{collapse:true});hub.userData.keep=true;parent.add(hub);
    const fender=new THREE.Mesh(new THREE.CylinderGeometry(.37,.37,.08,22,1,true,.28,2.58),
      mat('bikeFender',{color:0x313943,side:THREE.DoubleSide}));
    fender.rotation.z=Math.PI/2;fender.position.copy(hub.position);parent.add(fender);
    return hub;
  }
  const front=wheel(fork,0),rear=wheel(g,.55);
  for(const side of [-1,1]){
    const x=side*.062;
    rod(g,metal,.018,[x,.35,.55],[x,.31,-.04]);
    rod(g,metal,.016,[x,.35,.55],[x,.71,.08]);
    rod(fork,metal,.022,[x,.35,0],[x,.77,.108]);
    // Жёлтые щитки над задним колесом.
    const shield=new THREE.Mesh(new THREE.RingGeometry(.125,.354,24,1,.33,2.41),
      mat('bikeSkirt',{color:0xffcd46,side:THREE.DoubleSide}));
    shield.rotation.y=Math.PI/2;shield.position.set(side*.051,.35,.55);g.add(shield);
    rod(g,cyan,.022,[x,.36,.46],[x,.335,-.04]);
    rod(fork,metal,.016,[0,1.066,.15],[side*.27,1.125,.222]);
    const grip=rod(fork,tyre(),.024,[side*.197,1.125,.222],[side*.335,1.125,.222]);
    grip.name=side<0?'leftGrip':'rightGrip';grip.userData.keep=true;
  }
  rod(g,metal,.033,[0,.31,-.04],[0,.87,.105]);
  const curve=new THREE.CatmullRomCurve3([[0,.34,.13],[0,.37,-.205],[0,.69,-.33],[0,.81,-.51]].map(p=>new THREE.Vector3(...p)));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve,14,.045,8,false),metal));
  rod(g,gold,.048,[0,.46,-.264],[0,.607,-.297]);
  const saddle=new THREE.Mesh(new THREE.SphereGeometry(1,14,8),tyre());
  saddle.scale.set(.114,.053,.143);saddle.position.set(0,.877,.097);g.add(saddle);
  g.add(box(.091,.062,.047,taill(),0,.599,.836));
  rod(fork,metal,.035,[0,.724,.09],[0,1.087,.158]);
  fork.add(box(.34,.04,.26,dark,0,.835,-.071),box(.349,.197,.027,cyan,0,.943,-.198));
  for(const s of [-1,1]){
    fork.add(box(.02,.206,.262,cyan,.17*s,.945,-.07));
    for(const z of [-.2,.059])rod(fork,dark,.016,[.17*s,.835,z],[.18*s,1.074,z]);
    rod(fork,dark,.016,[.18*s,1.074,-.2],[.18*s,1.074,.059]);
    rod(fork,dark,.016,[-.18,1.074,s<0?-.2:.059],[.18,1.074,s<0?-.2:.059]);
  }
  fork.add(box(.081,.047,.044,headl(),0,.795,-.17));
  bake(fork,{collapse:true});fork.userData.keep=true;g.add(fork);
  rod(g,dark,.104,[-.061,.312,-.04],[.074,.312,-.04]);
  const crank=new THREE.Group();crank.position.set(0,.312,-.04);
  const pedals=[-1,1].map(s=>{
    rod(crank,metal,.015,[s*.085,0,0],[s*.085,s*.156,0]);
    const pedal=box(.108,.027,.076,dark,s*.126,s*.156,0);
    crank.add(pedal);return pedal;
  });
  crank.userData.keep=true;g.add(crank);
  g.userData.pedals=pedals;
  g.userData.roll=(meters,dt)=>{
    front.rotation.x=rear.rotation.x=(rear.rotation.x-meters/.35)%(2*Math.PI);
    crank.rotation.x=(crank.rotation.x-Math.min(meters*1.38,dt*9.8))%(2*Math.PI);
    for(const pedal of pedals)pedal.rotation.x=-crank.rotation.x;
  };
  return bake(g,{collapse:true});
}

// Подбираемый транспорт в светящемся кольце
export function makeRidePickup(bike) {
  const g = new THREE.Group();
  const sc = bike ? makeCityBike() : makeScooter();
  sc.position.y = 0.35;
  sc.scale.setScalar(bike ? .94 : 1.15);
  g.add(sc);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.06, 8, 32), new THREE.MeshBasicMaterial({ color: 0x7dffb0 }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.08;
  g.add(ring);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(0.75, 32), new THREE.MeshBasicMaterial({ color: 0x7dffb0, transparent: true, opacity: 0.3, depthWrite: false }));
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.06;
  g.add(glow);
  g.userData.spin = sc;
  return g;
}

// скамейка поперёк тротуара
const makeBench=()=>parkFurniture('bench');
// открытый люк: колодец, сдвинутая крышка, два конуса
function makeHatch() {
  const g = new THREE.Group();
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), mat('hatchHole', { color: 0x0b0b0c, roughness: 1 }));
  hole.rotation.x = -Math.PI / 2; hole.position.y = 0.16;
  g.add(hole);
  const rim = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.6, 20), mat('hatchRim', { color: 0xd9dde1, emissive: 0x3a3c3e, roughness: 0.5, metalness: 0.3 }));
  rim.rotation.x = -Math.PI / 2; rim.position.y = 0.161;
  g.add(rim);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.05, 20), mat('hatchLid', { color: 0x3a3d42, roughness: 0.6, metalness: 0.5 }));
  lid.position.set(0.55, 0.18, 0.35); lid.rotation.z = 0.08;
  g.add(lid);
  const cone = mat('cone', { color: 0xff6a1a, roughness: 0.6 });
  const stripe = mat('coneStripe', { color: 0xffffff, emissive: 0x777777, roughness: 0.4 });
  for (const [x, z] of [[-0.6, -0.5], [0.6, -0.5], [-0.6, 0.55]]) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.58, 10), cone);
    c.position.set(x, 0.15 + 0.29, z); c.castShadow = true;
    g.add(c);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.115, 0.09, 10), stripe);
    st.position.set(x, 0.15 + 0.31, z);
    g.add(st);
  }
  return g;
}
// строительные леса над тротуаром: стойки по краям, настил, зелёная сетка — пройти подкатом
let scaffoldSign;
function makeScaffold() {
  const g = new THREE.Group();
  const pipe = mat('scaffPipe', { color: 0xb9bec6, roughness: 0.4, metalness: 0.6 });
  for (const x of [-1.0, 1.0]) for (const z of [-1.1, 1.1]) g.add(box(0.07, 3.6, 0.07, pipe, x, 0.15 + 1.8, z));
  g.add(box(2.1, 0.12, 2.5, mat('scaffDeck', { color: 0x8a6a45, roughness: 0.9 }), 0, 0.15 + 1.25, 0));
  for (const y of [1.25, 2.4, 3.6]) for (const z of [-1.1, 1.1]) g.add(box(2.1, 0.06, 0.06, pipe, 0, 0.15 + y, z));
  const net = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.1, 0.04), mat('scaffNet', { color: 0x2f8a45, roughness: 0.9, transparent: true, opacity: 0.85 }));
  net.position.set(0, 0.15 + 2.45, 1.12);
  g.add(net);
  scaffoldSign ||= canvasTex(256, 64, (c, w, h) => {
    c.fillStyle = '#f2c21c'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#111'; c.font = '900 30px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('ФАСАД ЖӨНДЕУ', w / 2, h / 2 + 2);
  });
  g.add(box(1.8, 0.45, 0.04, new THREE.MeshStandardMaterial({ map: scaffoldSign, roughness: 0.6 }), 0, 0.15 + 1.6, 1.16));
  return g;
}
// прохожий: идёт навстречу, ноги и руки качаются (tick вызывает трасса)
const PED_TOP = [0xe94f37, 0x3b6bd6, 0x2a9d5c, 0x7b4fc9, 0xf09a2a, 0x2b2f3a, 0xffffff, 0x8a1f24];
const PED_SKIN = [0xd9a77e, 0xc68f63, 0xe3b590, 0xb07a52];
function makeWalker() {
  const ped=makePed({anim:'walk',t:Math.random()*2});
  if (ped) {
    // Корень препятствия остаётся на уровне дороги, ступни — на тротуаре.
    ped.children[0].position.y+=.15;
    return ped;
  }
  const g = new THREE.Group();
  const pick = (a) => a[(Math.random() * a.length) | 0];
  const top = mat('pedTop' + pick(PED_TOP), { color: pick(PED_TOP), roughness: 0.75 });
  const legsM = mat('pedLegs', { color: 0x2c3a57, roughness: 0.8 });
  const skin = mat('pedSkin' + pick(PED_SKIN), { color: pick(PED_SKIN), roughness: 0.7 });
  const cap = (r, l, m) => { const o = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 4, 8), m); o.castShadow = true; return o; };
  const limb = (r, l, m, x, y) => { const pivot = new THREE.Group(); pivot.position.set(x, y, 0); const c = cap(r, l, m); c.position.y = -l / 2 - r; pivot.add(c); g.add(pivot); return pivot; };
  const legs = [limb(0.09, 0.62, legsM, -0.11, 0.95), limb(0.09, 0.62, legsM, 0.11, 0.95)];
  const body = cap(0.22, 0.45, top); body.position.y = 1.3; body.scale.set(1, 1, 0.75); g.add(body);
  const arms = [limb(0.06, 0.5, top, -0.3, 1.55), limb(0.06, 0.5, top, 0.3, 1.55)];
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), skin); head.position.y = 1.8; g.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), mat('pedHair', { color: 0x1e1612, roughness: 0.8 }));
  hair.position.y = 1.82; g.add(hair);
  // в руке телефон — смотрит в экран и не замечает курьера
  if (Math.random() < 0.5) { arms[1].rotation.x = -1.2; const ph = box(0.08, 0.14, 0.02, mat('phone', { color: 0x111111 }), 0, -0.55, 0.05); arms[1].add(ph); arms[1].userData.fixed = true; }
  const inner = new THREE.Group();
  while (g.children.length) inner.add(g.children[0]);
  inner.position.y = 0.15;
  g.add(inner);
  g.userData.tick = (t) => {
    const a = Math.sin(t * 7) * 0.5;
    legs[0].rotation.x = a; legs[1].rotation.x = -a;
    if (!arms[0].userData.fixed) arms[0].rotation.x = -a * 0.7;
    if (!arms[1].userData.fixed) arms[1].rotation.x = a * 0.7;
    inner.position.y = 0.15 + Math.abs(Math.cos(t * 7)) * 0.04;
  };
  return g;
}

// ---------- мусорки Астаны ----------
// контейнер раздельного сбора: корпус, крышка, колёса, наклейка
const binTex = {};
function binLabel(text, bg) {
  return binTex[text] ||= canvasTex(128, 96, (c, w, h) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffffff'; c.fillRect(10, 10, w - 20, h - 20);
    c.fillStyle = '#1b2a3a'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '900 18px sans-serif'; c.fillText(text[0], w / 2, 32);
    c.font = '700 13px sans-serif'; c.fillText(text[1], w / 2, 56);
    c.font = '900 22px sans-serif'; c.fillText('♻', w / 2, 76);
  });
}
function wheelieBin(color, label) {
  const g = new THREE.Group();
  const body = mat('bin' + color, { color, roughness: 0.55 });
  const dark = mat('binDark', { color: 0x2a2d31, roughness: 0.7 });
  const shell = box(0.72, 1.0, 0.9, body, 0, 0.15 + 0.62, 0);
  shell.scale.x = 1;
  g.add(shell);
  g.add(box(0.78, 0.08, 0.98, body, 0, 0.15 + 1.16, -0.02));                    // крышка
  g.add(box(0.7, 0.05, 0.06, dark, 0, 0.15 + 1.12, 0.47));                      // ручка
  const lbl = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.34), new THREE.MeshStandardMaterial({ map: binLabel(label, '#' + color.toString(16).padStart(6, '0')), roughness: 0.6 }));
  lbl.position.set(0, 0.15 + 0.72, 0.456);
  g.add(lbl);
  const wheel = new THREE.CylinderGeometry(0.09, 0.09, 0.06, 10); wheel.rotateZ(Math.PI / 2);
  for (const x of [-0.3, 0.3]) for (const z of [-0.35, 0.35]) { const w = new THREE.Mesh(wheel, tyre()); w.position.set(x, 0.15 + 0.09, z); g.add(w); }
  return g;
}
// пара контейнеров: жёлтый — сухие отходы, зелёный — пищевые
function makeBins() {
  const g = new THREE.Group();
  const a = wheelieBin(0xf2c21c, ['ҚҰРҒАҚ', 'сухие отходы']); a.position.x = -0.42; a.rotation.y = 0.05;
  const b = wheelieBin(0x2a9d4a, ['ТАМАҚ', 'пищевые отходы']); b.position.x = 0.42; b.rotation.y = -0.07;
  g.add(a, b);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
// урна с клумбой сверху: металлический цилиндр, сверху — живые цветы
const makeFlowerBin=()=>parkFurniture('flowerbin');
// сетчатый бокс для пластика: металлический каркас, сетка, внутри видны бутылки
let meshTex;
function makeMeshBox() {
  const g = new THREE.Group();
  const frame = mat('mbFrame', { color: 0x2f6d3f, roughness: 0.5, metalness: 0.4 });
  meshTex ||= canvasTex(64, 64, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.strokeStyle = '#9fa8b0'; c.lineWidth = 2;
    for (let i = -h; i < w; i += 8) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + h, h); c.stroke(); c.beginPath(); c.moveTo(i + h, 0); c.lineTo(i, h); c.stroke(); }
  });
  meshTex.wrapS = meshTex.wrapT = THREE.RepeatWrapping;
  meshTex.repeat.set(4, 4);
  const net = mat('mbNet', { map: meshTex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.4 });
  const W = 1.5, H = 1.8, D = 1.2;
  for (const x of [-W / 2, W / 2]) for (const z of [-D / 2, D / 2]) g.add(box(0.06, H, 0.06, frame, x, 0.15 + H / 2, z));
  for (const y of [0.05, H]) { g.add(box(W, 0.06, 0.06, frame, 0, 0.15 + y, D / 2)); g.add(box(W, 0.06, 0.06, frame, 0, 0.15 + y, -D / 2)); g.add(box(0.06, 0.06, D, frame, W / 2, 0.15 + y, 0)); g.add(box(0.06, 0.06, D, frame, -W / 2, 0.15 + y, 0)); }
  const sides = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), net);
  sides.position.y = 0.15 + H / 2; g.add(sides);
  g.add(box(W + 0.1, 0.1, D + 0.1, frame, 0, 0.15 + H + 0.05, 0));       // крыша
  // бутылки внутри (голубые и прозрачные)
  const bot = [mat('btl1', { color: 0x7cc4e8, transparent: true, opacity: 0.8, roughness: 0.2 }), mat('btl2', { color: 0xdfe9ee, transparent: true, opacity: 0.7, roughness: 0.2 })];
  for (let i = 0; i < 26; i++) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.28, 6), bot[i % 2]);
    b.position.set((Math.random() - 0.5) * (W - 0.2), 0.15 + 0.1 + Math.random() * 0.8, (Math.random() - 0.5) * (D - 0.2));
    b.rotation.set(Math.random() * 3, 0, Math.random() * 3);
    g.add(b);
  }
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.3), new THREE.MeshStandardMaterial({ map: binLabel(['ПЛАСТИК', 'только бутылки'], '#2f6d3f'), roughness: 0.6 }));
  plate.position.set(0, 0.15 + 1.5, D / 2 + 0.04); g.add(plate);
  g.traverse((o) => { if (o.isMesh && o.material !== net) o.castShadow = true; });
  g.scale.y = 0.72;                                    // пониже — чтобы перепрыгнуть
  return g;
}

// ---------- той: свадебный кортеж ----------
// украшения: ленты крест-накрест на капоте, шары, кольца на крыше
function weddingDecor(g, L, H, belt, front) {
  const rib = [mat('ribbonW', { color: 0xffffff, roughness: 0.5 }), mat('ribbonR', { color: 0xd8282f, roughness: 0.5 })];
  for (let i = 0; i < 2; i++) {
    const r = box(0.08, 0.02, 2.2, rib[i], 0, belt + 0.03, front - 1.0);
    r.rotation.y = i ? 0.55 : -0.55;
    g.add(r);
  }
  const rings = mat('weddingRings', { color: 0xf2c230, metalness: 0.9, roughness: 0.25 });
  for (const x of [-0.26, 0.26]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.06, 8, 24), rings);
    ring.position.set(x, H + 0.36, front - 1.9);
    ring.rotation.y = x * 2;
    g.add(ring);
  }
  const bc = [0xffffff, 0xd8282f, 0xf2c230, 0xf7b6c8];
  // связки шаров у задних углов — их видно, когда догоняешь кортеж
  for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), mat('balloon' + i, { color: bc[(i + (sx > 0 ? 2 : 0)) % 4], roughness: 0.25 }));
    b.scale.y = 1.2;
    const bx = sx * (0.7 + (i % 2) * 0.32), by = H + 0.55 + (i >> 1) * 0.5, bz = -front + 0.5 + (i % 2) * 0.25;
    b.position.set(bx, by, bz);
    g.add(b);
    const str = box(0.015, by - belt, 0.015, rib[0], (bx + sx * 0.75) / 2, (by + belt) / 2, bz);
    g.add(str);
  }
  // надпись «ТОЙ» на заднем стекле и бант на багажнике
  g.add(box(0.5, 0.32, 0.03, mat('bowR', { color: 0xd8282f, roughness: 0.5 }), 0, belt + 0.05, -front + 0.15));
  const toi = canvasTex(128, 48, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '900 34px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ТОЙ ♥', w / 2, h / 2 + 2); });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.3), new THREE.MeshBasicMaterial({ map: toi, transparent: true }));
  sign.position.set(0, (belt + H) / 2 + 0.05, -front + 0.95);
  sign.rotation.y = Math.PI;
  sign.rotation.x = 0.5;
  g.add(sign);
}
// белый лимузин (строится мордой к +Z, потом разворачивается от игрока)
function makeLimo() {
  const inner = new THREE.Group();
  const L = 7.0, W = 1.88, H = 1.48, h = L / 2, belt = 0.95;
  const paint = paintM(0xf6f6f3);
  const body = new THREE.Mesh(profile([[-h, 0.3], [h, 0.3], [h, 0.52], [h - 0.12, 0.74], [h - 1.25, belt], [-h + 1.0, belt], [-h + 0.12, 0.92], [-h, 0.68]], W), paint);
  body.castShadow = true;
  inner.add(body);
  inner.add(new THREE.Mesh(profile([[h - 1.27, belt - 0.02], [h - 2.0, H - 0.06], [-h + 1.6, H - 0.06], [-h + 1.02, belt - 0.02]], W - 0.2, 0.02), glass()));
  inner.add(new THREE.Mesh(profile([[h - 1.95, H - 0.08], [h - 2.05, H], [-h + 1.65, H], [-h + 1.55, H - 0.08]], W - 0.26, 0.02), paint));
  const dark = mat('carDark', { color: 0x1d1f22, roughness: 0.7 });
  for (const z of [h - 2.6, 0, -h + 2.2]) inner.add(box(W - 0.17, H - belt - 0.1, 0.1, dark, 0, (H + belt) / 2 - 0.03, z));   // стойки
  for (const sgn of [-1, 1]) {
    inner.add(box(0.4, 0.12, 0.08, headl(), sgn * 0.62, 0.66, h + 0.01));
    inner.add(box(0.36, 0.12, 0.06, taill(), sgn * 0.66, 0.8, -h - 0.04));
  }
  inner.add(box(0.8, 0.22, 0.05, mat('chrome', { color: 0xd7dbe0, roughness: 0.2, metalness: 0.9 }), 0, 0.55, h + 0.04));
  weddingDecor(inner, L, H, belt, h);
  wheels(inner, [-(W / 2 - 0.06), W / 2 - 0.06], [-(h - 1.0), h - 1.05], 0.35);
  inner.rotation.y = Math.PI;                       // едет от игрока — к нему задом
  const g = new THREE.Group(); g.add(inner);
  return g;
}
// машина кортежа: белая Camry с лентами и шарами
function makeWeddingCar() {
  const inner = makeCar('camry');
  const m = CAR_MODELS.camry;
  repaint(inner, paintM(Math.random() < 0.7 ? 0xf4f4f2 : 0x16181b));
  weddingDecor(inner, m.L, m.H, m.belt, m.L / 2);
  inner.rotation.y = Math.PI;
  const g = new THREE.Group(); g.add(inner);
  return g;
}

// ---------- камера «Сергек»: опора у бордюра, консоль над дорогой, белые камеры ----------
let sergekSign;
export function makeSergek() {
  const g = new THREE.Group();
  const grey = mat('sgPole', { color: 0x9aa1a8, roughness: 0.4, metalness: 0.6 });
  const white = mat('sgCam', { color: 0xf2f4f5, roughness: 0.4 });
  const lens = mat('sgLens', { color: 0x0c0f12, roughness: 0.1, metalness: 0.5 });
  g.add(box(0.22, 6.6, 0.22, grey, 0, 3.3, 0));
  g.add(box(7.4, 0.18, 0.18, grey, -3.7, 6.3, 0));
  for (const x of [-1.2, -3.4, -5.6]) {
    g.add(box(0.36, 0.3, 0.6, white, x, 5.95, 0.05));
    g.add(box(0.2, 0.2, 0.04, lens, x, 5.95, 0.36));
    g.add(box(0.3, 0.06, 0.6, white, x, 6.14, 0.1));                  // козырёк
  }
  g.add(box(0.3, 0.3, 0.3, mat('sgBox', { color: 0xdfe3e6, roughness: 0.6 }), 0, 1.4, 0.2));   // шкаф
  sergekSign ||= canvasTex(256, 96, (c, w, h) => {
    c.fillStyle = '#1f5fb0'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '900 30px sans-serif'; c.fillText('📷 СЕРГЕК', w / 2, 32);
    c.font = '700 18px sans-serif'; c.fillText('фото-видеофиксация', w / 2, 70);
  });
  g.add(box(1.4, 0.52, 0.04, new THREE.MeshStandardMaterial({ map: sergekSign, roughness: 0.6 }), -0.2, 4.2, 0.14));
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

// ---------- тарелка бауырсаков (бонус +время) ----------
export function makeBaursakPickup() {
  const g = new THREE.Group();
  const plate = makeBaursakBowl();
  plate.position.y = .55; plate.scale.setScalar(1.25); plate.rotation.x = .2;
  g.add(plate);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.05, 8, 32), new THREE.MeshBasicMaterial({ color: 0xffd36b }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.08;
  g.add(ring);
  g.userData.spin = plate;
  return g;
}

// ---------- голубь ----------
export function makePigeon() {
  const g = new THREE.Group();
  const greyM = mat('pigeon', { color: 0x8b93a1, roughness: 0.8 });
  const darkM = mat('pigeonHead', { color: 0x4d5563, roughness: 0.7 });
  const neckM = mat('pigeonNeck', { color: 0x4f8f78, roughness: 0.5, metalness: 0.3 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), greyM); body.scale.set(0.85, 0.8, 1.3); body.position.y = 0.14; g.add(body);
  const neck = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), neckM); neck.position.set(0, 0.22, 0.1); g.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), darkM); head.position.set(0, 0.28, 0.14); g.add(head);
  g.add(box(0.02, 0.02, 0.05, darkM, 0, 0.27, 0.2));
  g.add(box(0.1, 0.02, 0.14, darkM, 0, 0.14, -0.18));
  const wings = [];
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(sx * 0.07, 0.19, 0);
    const w = box(0.26, 0.015, 0.16, greyM, sx * 0.13, 0, -0.02); pivot.add(w);
    pivot.rotation.z = sx * 1.2;                     // сложены
    pivot.userData.keep = true;
    g.add(pivot); wings.push(pivot);
  }
  g.userData.wings = wings;
  return g;
}

// ---------- эвакуатор с опущенной платформой ----------
let towSign;
function makeTowTruck() {
  const g = new THREE.Group();
  const yellow = mat('towYellow', { color: 0xf2b51c, roughness: 0.5 });
  const dark = mat('carDark', { color: 0x1d1f22, roughness: 0.7 });
  const steel = mat('towSteel', { color: 0x8f969d, roughness: 0.4, metalness: 0.6 });
  const L = TOW_LEN, near = L / 2, far = -L / 2;
  // кабина у дальнего конца, мордой от игрока
  g.add(box(2.3, 2.3, 2.0, yellow, 0, 0.45 + 1.15, far + 1.0));
  g.add(box(2.1, 0.8, 0.05, glass(), 0, 2.15, far - 0.01));
  g.add(box(2.32, 0.1, 2.02, mat('towLight', { color: 0xff8a00, emissive: 0xff7a00, emissiveIntensity: 0.8 }), 0, 2.85, far + 1.0));
  // рама и колёса
  g.add(box(1.2, 0.4, L - 1.0, dark, 0, 0.55, -0.3));
  wheels(g, [-1.05, 1.05], [far + 1.1, near - 2.6, near - 3.8], 0.48);
  // наклонная платформа: от земли (ближний край) до крыши кабины
  const len = Math.hypot(TOW_RAMP, TOW_TOP - 0.1), ang = Math.atan2(TOW_TOP - 0.1, TOW_RAMP);
  const bedTex = canvasTex(64, 256, (c, w, h) => {
    c.fillStyle = '#7d848b'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#5f666d'; for (let y = 0; y < h; y += 16) c.fillRect(0, y, w, 4);   // рифление
    c.fillStyle = '#f2b51c'; for (let y = 0; y < h; y += 32) { c.fillRect(0, y, 8, 16); c.fillRect(w - 8, y + 16, 8, 16); }
  });
  const bed = box(2.2, 0.14, len, new THREE.MeshStandardMaterial({ map: bedTex, roughness: 0.6, metalness: 0.4 }), 0, 0, 0);
  bed.rotation.x = ang;
  bed.position.set(0, (0.1 + TOW_TOP) / 2 - 0.07, near - TOW_RAMP / 2);
  g.add(bed);
  for (const sx of [-1, 1]) {                                      // борта платформы
    const rail = box(0.08, 0.18, len, steel, sx * 1.1, 0, 0);
    rail.rotation.x = ang;
    rail.position.set(sx * 1.1, (0.1 + TOW_TOP) / 2 + 0.05, near - TOW_RAMP / 2);
    g.add(rail);
  }
  g.add(box(2.2, 0.14, L - TOW_RAMP, steel, 0, TOW_TOP - 0.07, far + (L - TOW_RAMP) / 2));   // площадка над кабиной
  // гидроцилиндр под платформой
  const cyl = box(0.18, 0.18, 3.2, steel, 0, 1.3, near - 4.6); cyl.rotation.x = 0.55; g.add(cyl);
  // табличка «ЭВАКУАТОР» на кабине сзади
  towSign ||= canvasTex(256, 64, (c, w, h) => {
    c.fillStyle = '#111'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#f2b51c'; c.font = '900 34px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ЭВАКУАТОР', w / 2, h / 2 + 2);
  });
  g.add(box(1.8, 0.45, 0.04, new THREE.MeshStandardMaterial({ map: towSign, roughness: 0.6 }), 0, 1.6, far + 2.02));
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

// ---------- снегоуборочная машина (КДМ): оранжевая, отвал, мигалки, пескоразбрасыватель, стрелка объезда ----------
let arrowTex = {};
// Летом вместо отвала и разбрасывателя — две боковые щётки и задний вал.
let sweepLabel;
function addSweeperGear(inner, h, grey, dark, teal) {
  sweepLabel ||= mat('sweepLabel', {map:canvasTex(512,80,(c,w,hh)=>{
    c.fillStyle='#006771'; c.fillRect(0,0,w,hh);
    c.fillStyle='#fff'; c.font='bold 55px sans-serif'; c.textAlign='center';
    c.fillText('ТАЗА АСТАНА',w/2,61);
  })});
  inner.add(box(1.8,.28,.04,sweepLabel,0,1.31,-h-.08));
  const brushes=[];
  const bristles=mat('sweepBrush',{map:canvasTex(256,64,(c,w,hh)=>{
    for(let i=0;i<w;i+=4){
      c.fillStyle=i%64<12?'#ffc14c':i%8?'#233341':'#496275';
      c.fillRect(i,0,4,hh);
    }
  }),roughness:1});
  for(const side of [-1,1]){
    inner.add(box(.04,.54,4.7,teal,side*1.26,1.46,-1.25));
    inner.add(box(.05,.38,2.48,sweepLabel,side*1.27,2.16,-.52));
    for(let i=0;i<6;i++) inner.add(box(.05,.075,1.12,dark,side*1.27,1.92+i*.12,-3.22));
    inner.add(box(.04,.24,2.12,teal,side*1.21,1.34,h-1.1));
    inner.add(box(.96,.11,.16,grey,side*.69,.52,1.56));
    inner.add(box(.14,.24,.14,dark,side*.99,.39,1.56));
    inner.add(box(.13,.42,.15,grey,side*1.06,.51,-h+.16));
    const disc=new THREE.Mesh(new THREE.CylinderGeometry(.28,.49,.27,24),bristles);
    disc.position.set(side*.99,.15,1.56);
    disc.userData.keep=true;
    inner.add(disc); brushes.push(disc);
  }
  const roller=new THREE.Mesh(new THREE.CylinderGeometry(.29,.29,2.08,20),bristles);
  roller.position.set(0,.30,-h+.12);
  roller.rotation.z=Math.PI/2;
  roller.userData.keep=true;
  inner.add(roller);
  inner.add(box(2.32,.12,.63,teal,0,.62,-h+.15));
  return t=>{
    roller.rotation.x=-t*11;
    brushes[0].rotation.y=t*8;
    brushes[1].rotation.y=-t*8;
  };
}

function makeRoadCleaner(sweeper) {
  const inner = new THREE.Group();
  const L = 8.5, h = L / 2;
  const orange = mat('plowOrange', { color: 0xf07a12, roughness: 0.5 });
  const grey = mat('plowGrey', { color: 0x59606a, roughness: 0.6, metalness: 0.3 });
  const dark = mat('carDark', { color: 0x1d1f22, roughness: 0.7 });
  const paint = sweeper ? mat('sweepWhite',{color:0xf3f7f6,roughness:.42}) : orange;
  const trim = sweeper ? mat('sweepTeal',{color:0x008e99,roughness:.45}) : grey;
  // кабина спереди (+Z), кузов-бункер сзади
  if (!sweeper) plowBody(inner, h);
  else {
  inner.add(box(2.4, 2.2, 2.2, paint, 0, 0.6 + 1.1, h - 1.1));
  inner.add(box(2.2, 0.9, 0.05, glass(), 0, 2.1, h + 0.0));
  inner.add(box(2.42, 0.6, 1.4, glass(), 0, 2.15, h - 1.0));
  }
  inner.add(box(1.0, 0.45, 2.4, dark, 0, 0.55, 0));                         // рама
  const hopper = box(2.5, 1.9, L - 2.6, paint, 0, 0.9 + 0.95, -1.3);
  if (sweeper) { inner.add(hopper);
  inner.add(box(2.52, 0.12, L - 2.6, trim, 0, 2.86, -1.3)); }                // край бункера
  // мигалки на крыше кабины
  const beaconM = new THREE.MeshStandardMaterial({ color: 0xff8a00, emissive: 0xff7000, emissiveIntensity: 1 });
  const beacons = [box(0.3, 0.22, 0.3, beaconM, -0.8, 2.95, h - 1.1), box(0.3, 0.22, 0.3, beaconM, 0.8, 2.95, h - 1.1)];
  beacons.forEach((b) => inner.add(b));
  // Рама табло, лоток подачи песка и парные задние фонари.
  inner.add(box(1.85,1.14,.1,dark,0,2.05,-h-.05));
  if (!sweeper) {
    inner.add(box(.64,.42,.32,grey,0,1.18,-h-.12));
    inner.add(box(.32,.56,.28,dark,0,.77,-h-.26));
  }
  for(const side of [-1,1]){
    inner.add(box(.8,.29,.2,dark,side*.81,.79,-h-.08));
    inner.add(box(.36,.14,.06,taill(),side*.93,.8,-h-.2));
    inner.add(box(.17,.14,.06,beaconM,side*.59,.8,-h-.2));
    inner.add(box(.14,1.86,.09,grey,side*1.14,1.86,-h-.05));
    inner.add(box(.18,.18,.14,beaconM,side*1.1,2.68,-h-.14));
    inner.add(box(.78,.15,.08,mat('plowTape',{map:stripesTex()}),side*.75,1.18,-h-.1));
  }
  let animateGear;
  if (sweeper) {
    animateGear = addSweeperGear(inner,h,grey,dark,trim);
  } else {
    // пескоразбрасыватель сзади: диск и летящий песок
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 12), grey);
    disc.position.set(0, 0.45, -h - 0.3);
    disc.userData.keep = true;
    inner.add(disc);
    const sandM = mat('sand', { color: 0x6b5a45, roughness: 1 });
    const grains = new THREE.InstancedMesh(new THREE.BoxGeometry(.07,.07,.07),sandM,18);
    grains.frustumCulled=false;
    grains.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const grainMatrix=new THREE.Matrix4();
    inner.add(grains);
    animateGear = t => {
      disc.rotation.y = t * 20;
      for(let i=0;i<grains.count;i++){
        const phase=i/grains.count, u=(t*1.6+phase)%1, a=phase*Math.PI*2+t*3;
        grains.setMatrixAt(i,grainMatrix.makeTranslation(Math.cos(a)*(.4+u*2.2),.45+u*.6-u*u*.9,-h-.3+Math.sin(a)*.3*u-u*1.2));
      }
      grains.instanceMatrix.needsUpdate=true;
    };
  }
  // табло со стрелкой объезда на задней стенке
  const arrowM = new THREE.MeshStandardMaterial({ roughness: 0.4, emissive: 0xffffff, emissiveIntensity: 0.6 });
  const board = box(1.7, 1.0, 0.06, arrowM, 0, 2.05, -h - 0.12);
  inner.add(board);
  wheels(inner, [-1.1, 1.1], [h - 1.3, -h + 2.0, -h + 0.9], 0.5);
  inner.rotation.y = Math.PI;               // едет от игрока
  const g = new THREE.Group(); g.add(inner);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  let dir = -1;
  g.userData.setArrow = (d) => {
    dir = d;
    const key = d < 0 ? 'L' : 'R';
    arrowM.map = arrowTex[key] ||= canvasTex(160, 96, (c, w, hh) => {
      c.fillStyle = '#111'; c.fillRect(0, 0, w, hh);
      c.fillStyle = '#ffd21a';
      // стрелка: смотрим на табло сзади, поэтому рисуем как видит игрок
      c.save(); if (d > 0) { c.translate(w, 0); c.scale(-1, 1); }
      c.beginPath(); c.moveTo(20, hh / 2); c.lineTo(70, 12); c.lineTo(70, 34); c.lineTo(140, 34); c.lineTo(140, 62); c.lineTo(70, 62); c.lineTo(70, 84); c.closePath(); c.fill();
      c.restore();
    });
    arrowM.emissiveMap = arrowM.map;
    arrowM.needsUpdate = true;
  };
  g.userData.setArrow(-1);
  g.userData.tick = (t) => {
    const on = Math.sin(t * 9) > 0;
    beacons[0].material.emissiveIntensity = on ? 1.6 : 0.15;
    arrowM.emissiveIntensity = Math.sin(t * 5) > -0.2 ? 0.9 : 0.15;
    animateGear(t);
  };
  return g;
}

// ---------- правительственный кортеж ----------
// полицейская машина: белая, синяя полоса «ПОЛИЦИЯ», мигалка красно-синяя
let policeTex;
function makePolice() {
  const g = makeCar('camry');
  repaint(g, paintM(0xf6f7f8));
  setCarArt2(g, 'police', CAR_MODELS.camry.L);
  const m = CAR_MODELS.camry;
  policeTex ||= canvasTex(256, 40, (c, w, h) => {
    c.fillStyle = '#1f4fa8'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffffff'; c.font = '900 26px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('POLISIA   102', w / 2, h / 2 + 1);
  });
  const stripe = new THREE.MeshStandardMaterial({ map: policeTex, roughness: 0.5 });
  for (const sx of [-1, 1]) {
    const st = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.32), stripe);
    st.position.set(sx * (m.W / 2 + 0.01), m.belt - 0.2, -0.2);
    st.rotation.y = sx * Math.PI / 2;
    g.add(st);
  }
  const red = new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff0000, emissiveIntensity: 0 });
  const blue = new THREE.MeshStandardMaterial({ color: 0x2060ff, emissive: 0x0040ff, emissiveIntensity: 0 });
  g.add(box(0.5, 0.14, 0.26, red, -0.27, m.H + 0.08, -0.4));
  g.add(box(0.5, 0.14, 0.26, blue, 0.27, m.H + 0.08, -0.4));
  g.userData.tick = (t) => { const a = Math.sin(t * 14) > 0; red.emissiveIntensity = a ? 2 : 0.05; blue.emissiveIntensity = a ? 0.05 : 2; };
  return g;
}
// чёрный внедорожник кортежа с флажками на крыльях и мигалкой за решёткой
function makeGovCar() {
  const g = makeCar('cruiser');
  repaint(g, paintM(0x0b0c0e));   // чёрный внедорожник — и рисунок такой же
  const m = CAR_MODELS.cruiser;
  const flagT = canvasTex(64, 40, (c, w, h) => {
    c.fillStyle = '#00afca'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fec50c'; c.beginPath(); c.arc(w / 2, h / 2 - 2, 8, 0, 7); c.fill();
    c.fillRect(4, 4, 4, h - 8);
  });
  const flagM = new THREE.MeshStandardMaterial({ map: flagT, side: THREE.DoubleSide, roughness: 0.6 });
  for (const sx of [-1, 1]) {
    g.add(box(0.02, 0.5, 0.02, mat('chrome', { color: 0xd7dbe0, roughness: 0.2, metalness: 0.9 }), sx * (m.W / 2 - 0.15), m.nose + 0.25, m.L / 2 - 0.4));
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.22), flagM);
    f.position.set(sx * (m.W / 2 - 0.15), m.nose + 0.4, m.L / 2 - 0.58);
    f.rotation.y = Math.PI / 2;
    g.add(f);
  }
  const blue = new THREE.MeshStandardMaterial({ color: 0x2060ff, emissive: 0x0040ff, emissiveIntensity: 0 });
  g.add(box(0.7, 0.08, 0.04, blue, 0, m.nose - 0.2, m.L / 2 + 0.07));
  g.userData.tick = (t) => { blue.emissiveIntensity = Math.sin(t * 16) > 0 ? 2 : 0.05; };
  return g;
}

// ---------- летний ремонт дорог ----------
let worksSign, fenceTex;
function worker(vest = 0xff7a12) {
  const p = new THREE.Group();
  const v = mat('vest' + vest, { color: vest, roughness: 0.6, emissive: 0x331800 });
  const legs = mat('workLegs', { color: 0x2b3442, roughness: 0.8 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.5, 4, 8), v); body.position.y = 1.15; body.scale.z = 0.75; p.add(body);
  const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.55, 4, 8), legs); leg.position.y = 0.45; p.add(leg);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), mat('paxSkin', { color: 0xd9a77e, roughness: 0.7 })); head.position.y = 1.62; p.add(head);
  const hat = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat('hardhat', { color: 0xffffff, roughness: 0.4 }));
  hat.position.y = 1.66; p.add(hat);
  for (const y of [1.0, 1.3]) p.add(box(0.44, 0.05, 0.33, mat('reflect', { color: 0xe8e8e8, emissive: 0x666666 }), 0, y, 0));   // светоотражающие полосы
  p.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return p;
}
// строитель Mixamo (каска, жилет): машет флажком-рукой встречным или стоит
let WORKER = null;
export function setWorkerModel(gltf) {
  gltf.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; if (o.geometry) o.geometry.userData.shared = true; } });
  WORKER = { scene: gltf.scene, clips: Object.fromEntries(gltf.animations.map((c) => [c.name, c])) };
}
// One reusable site engineer. Only the clone gets a company uniform.
export function makeSiteEngineer(){
  if(!WORKER?.clips.run || !WORKER.clips.give)return null;
  const body=SkeletonUtils.clone(WORKER.scene),g=new THREE.Group();
  const head=body.getObjectByName('mixamorig1Head'),hand=body.getObjectByName('mixamorig1RightHand');
  if(!head || !hand)return null;
  const navy=mat('siteBlue',{color:0x102e56}),white=mat('siteWhite',{color:0xf7fafc});
  const orange=mat('siteOrange',{color:0xff7905});
  body.traverse(m=>{
    if(!m.isMesh)return;
    if(m.name.endsWith('_Helmet'))m.material=white;
    if(m.name.endsWith('_Shirt'))m.material=orange;
    if(m.name.endsWith('_Pants'))m.material=navy;
    if(!m.name.endsWith('_Vest'))return;
    const geo=m.geometry.clone(),pos=geo.attributes.position;
    geo.computeBoundingBox();
    const {min,max}=geo.boundingBox,uv=new Float32Array(pos.count*2);
    for(let i=0;i<pos.count;i++){
      uv[2*i]=(pos.getX(i)-min.x)/(max.x-min.x);
      uv[2*i+1]=(pos.getY(i)-min.y)/(max.y-min.y);
    }
    geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));
    const map=canvasTex(128,128,c=>{
      c.fillStyle='#133664';c.fillRect(0,0,128,128);
      c.fillStyle='#ff8907';c.fillRect(0,0,128,31);
      for(const x of [17,101])c.fillRect(x,0,10,128);
      c.fillStyle='#e1f0ec';for(const y of [30,106])c.fillRect(0,y,128,8);
      c.fillStyle='#092442';c.fillRect(62,0,4,128);
      c.fillStyle='#91b9ce';for(const x of [32,72])c.fillRect(x,48,24,3);
    });
    m.geometry=geo;m.material=new THREE.MeshStandardMaterial({map,roughness:.75});
  });
  const goggles=new THREE.Group(),amber=mat('safetyAmber',{color:0xffb519,roughness:.17,metalness:.28});
  goggles.add(box(.18,.014,.018,navy,0,.018,0));
  for(const side of [-1,1]){
    goggles.add(box(.081,.043,.014,amber,side*.044,-.005,0),box(.012,.015,.122,navy,side*.087,.011,-.055));
  }
  bake(goggles,{collapse:true});
  goggles.name='Safety glasses';goggles.scale.setScalar(100);goggles.position.set(0,10,11);
  head.add(goggles);
  const roll=new THREE.Group(),sheet=new THREE.Group();
  const tube=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,.58,12),white);
  tube.rotation.x=Math.PI/2;roll.add(tube);
  for(const z of [-.17,.17])roll.add(box(.092,.092,.018,navy,0,0,z));
  bake(roll,{collapse:true});
  const plan=canvasTex(256,160,c=>{
    c.fillStyle='#effaff';c.fillRect(0,0,256,160);
    c.strokeStyle='#8fc9dd';c.lineWidth=1;
    for(let x=8;x<256;x+=16)c.strokeRect(x,8,16,144);
    c.strokeStyle='#126596';c.lineWidth=5;
    for(const r of [[16,16,224,128],[16,16,84,84],[100,16,54,64],[154,16,86,64],[154,80,86,64]])c.strokeRect(...r);
  });
  sheet.add(box(.57,.018,.38,navy));
  const paper=new THREE.Mesh(new THREE.PlaneGeometry(.54,.35),new THREE.MeshStandardMaterial({map:plan}));
  paper.rotation.x=-Math.PI/2;paper.position.y=.011;sheet.add(paper);
  roll.name='Rolled drawings';sheet.name='Floor plan';
  g.name='Site engineer';g.add(body,roll,sheet);
  const mixer=new THREE.AnimationMixer(body);
  const run=mixer.clipAction(WORKER.clips.run).play(),read=mixer.clipAction(WORKER.clips.give).play();
  const tmp=new THREE.Vector3();
  g.userData.engineer=(time,busy)=>{
    run.setEffectiveWeight(busy?0:1);read.setEffectiveWeight(busy?1:0);
    run.time=(time*1.09)%WORKER.clips.run.duration;
    read.time=WORKER.clips.give.duration*(.39+.055*Math.sin(time*2));
    mixer.update(0);
    roll.visible=!busy;sheet.visible=busy;
    if(busy){head.rotateX(.31+.065*Math.sin(time*2));head.rotateY(.18*Math.sin(time*1.7));}
    hand.getWorldPosition(tmp);g.worldToLocal(tmp);
    if(busy){
      sheet.position.copy(tmp);sheet.position.x+=.16;sheet.position.z+=.09;
      sheet.rotation.x=-.32+.06*Math.sin(time*2);
    }else{
      roll.position.copy(tmp);roll.rotation.x=.38+.14*Math.cos(time*8);
    }
  };
  trackActor(g);
  return g;
}

function mixamoWorker(clip, phase = 0) {
  const o = SkeletonUtils.clone(WORKER.scene);
  o.userData.keep = true;
  const mixer = new THREE.AnimationMixer(o);
  const c = WORKER.clips[clip] || Object.values(WORKER.clips)[0];
  if (c) mixer.clipAction(c).play();
  o.userData.pose = (t) => mixer.setTime(t + phase);
  return o;
}
// погрузчик и конусы Kenney Car Kit (CC0) для зоны ремонта
const KW = {};
export function setWorkProps(models) {
  for (const [k, scene] of Object.entries(models)) {
    const box = new THREE.Box3().setFromObject(scene);
    KW[k] = { scene, box, size: box.getSize(new THREE.Vector3()) };
  }
}
function kenney(k, width) {
  const m = KW[k];
  const sc = width / m.size.x, o = m.scene.clone(true);
  o.scale.setScalar(sc);
  o.position.set(-(m.box.min.x + m.size.x / 2) * sc, -m.box.min.y * sc, -(m.box.min.z + m.size.z / 2) * sc);
  const g = new THREE.Group(); g.add(o);
  return g;
}
export function makeWorkZone(len, armDir, reach=2.2) {
  const g = new THREE.Group();
  const h = len / 2;
  worksSign ||= canvasTex(256, 128, (c, w, hh) => {
    c.fillStyle='#fffae7'; c.fillRect(0,0,w,hh);
    for (let x = -hh; x < w; x += 40) { c.fillStyle = '#d8282f'; c.beginPath(); c.moveTo(x, hh); c.lineTo(x + 20, hh); c.lineTo(x + 20 + hh, 0); c.lineTo(x + hh, 0); c.fill(); }
    c.fillStyle='#162433'; c.fillRect(0,18,w,92);
    c.fillStyle='#ffc328'; c.beginPath(); c.moveTo(44,28); c.lineTo(81,94); c.lineTo(7,94); c.fill();
    c.fillStyle='#162433'; c.fillRect(40,51,8,22); c.fillRect(40,78,8,8);
    c.fillStyle='#fff'; c.font='900 32px sans-serif'; c.textAlign='center';
    c.fillText('ЖОЛ',165,58); c.fillText('ЖӨНДЕУ',165,94,153);
  });
  fenceTex ||= canvasTex(128,64,(c,w,hh)=>{
    c.fillStyle='#e85b16'; c.fillRect(0,0,w,hh);
    c.fillStyle='#a33815';
    for(let x=9;x<w;x+=16)c.fillRect(x,28,7,27);
    c.fillStyle='#fff3ce'; c.fillRect(3,7,122,14);
    c.fillStyle='#e23520';
    for(let x=-12;x<w;x+=32){c.beginPath();c.moveTo(x,21);c.lineTo(x+14,21);c.lineTo(x+27,7);c.lineTo(x+13,7);c.fill();}
  });
  // щит поперёк полосы спереди и мигающие фонари
  const front = box(2.1, 1.1, 0.12, new THREE.MeshStandardMaterial({ map: worksSign, roughness: 0.6 }), 0, 0.75, h);
  g.add(front);
  const lampM = new THREE.MeshStandardMaterial({ color: 0xffb020, emissive: 0xffa000, emissiveIntensity: 1 });
  const lamps = [-0.9, 0.9].map((x) => { const l = box(0.16, 0.16, 0.16, lampM, x, 1.4, h); g.add(l); return l; });
  // заборчики вдоль полосы
  const fenceM = new THREE.MeshStandardMaterial({ map: fenceTex, roughness: 0.6 });
  const steel=mat('worksSteel',{color:0x54606a,metalness:.46,roughness:.51});
  const count=Math.ceil(len/2.4), panel=len/count;
  for(const side of [-1,1]){
    g.add(box(.1,1.4,.11,steel,side*.9,.7,h-.09));
    g.add(box(.32,.12,.57,steel,side*.9,.06,h-.23));
    for(let i=0;i<count;i++){
      const z=h-(i+.5)*panel;
      g.add(box(.075,.85,panel-.045,fenceM,side*.99,.55,z));
      g.add(box(.21,.16,.28,steel,side*.99,.08,z));
    }
  }
  // траншея внутри и кучи песка
  const pit = new THREE.Mesh(new THREE.PlaneGeometry(1.4, len * 0.5), mat('pitDark', { color: 0x2a2018, roughness: 1 }));
  pit.rotation.x = -Math.PI / 2; pit.position.set(0, 0.02, -h * 0.3); g.add(pit);
  const sand = mat('sandPile', { color: 0xc9a46a, roughness: 1 });
  for (const z of [h - 6, -h + 5]) { const pile = new THREE.Mesh(new THREE.ConeGeometry(0.9, 0.9, 10), sand); pile.position.set(0.1, 0.45, z); g.add(pile); }
  // экскаватор: гусеницы, поворотная платформа, кабина, стрела над соседней полосой с ковшом
  const yellow = mat('excav', { color: 0xf2b51c, roughness: 0.5 });
  const dark = mat('carDark', { color: 0x1d1f22, roughness: 0.7 });
  const ex = new THREE.Group();
  for(const side of [-1,1]){
    ex.add(box(.42,.53,2.58,dark,side*.63,.29));
    for(let i=-4;i<=4;i++)ex.add(box(.45,.57,.09,steel,side*.63,.29,i*.29));
    ex.add(box(.33,.29,.09,steel,side*.63,.29,1.3));
  }
  ex.add(box(1.55,.23,1.92,steel,0,.63));
  ex.add(box(1.76,.49,2.12,yellow,0,.95));
  const cab=-armDir*.37;
  ex.add(box(.9,1.22,1.16,dark,cab,1.78,.34));
  ex.add(box(.94,.86,1.2,glass(),cab,1.84,.34));
  ex.add(box(1,.12,1.29,yellow,cab,2.43,.34));
  for(const side of [-1,1])ex.add(box(.065,1.05,.09,steel,cab+side*.42,1.87,.95));
  ex.add(box(.17,.15,.17,lampM,cab,2.56,.34));
  ex.add(box(.69,.48,1.54,yellow,armDir*.49,1.43,-.12));
  for(let i=0;i<4;i++)ex.add(box(.52,.04,.035,dark,armDir*.49,1.29+i*.09,.66));
  // Стрела и гидроцилиндр в вертикальной плоскости над полосами.
  function link(x,y,x2,y2,width,depth,z,m){
    const part=box(Math.hypot(x2-x,y2-y),width,depth,m,armDir*(x+x2)/2,(y+y2)/2,z);
    part.rotation.z=Math.atan2(y2-y,armDir*(x2-x));
    ex.add(part);
  }
  link(.4,1.29,1.12,3,.29,.48,0,yellow);
  link(1.06,3,reach,2.78,.29,.46,0,yellow);
  link(reach,2.78,reach,2.02,.25,.38,0,yellow);
  link(.46,1.32,.92,2.1,.13,.13,.31,dark);
  link(.92,2.1,1.38,2.88,.075,.075,.31,steel);
  link(1.14,3.15,reach,2.97,.105,.1,.23,steel);
  for(const [x,y] of [[1.12,3],[reach,2.78],[reach,2.05]]){
    const pin=new THREE.Mesh(new THREE.CylinderGeometry(.115,.115,.62,12),steel);
    pin.rotation.x=Math.PI/2; pin.position.set(armDir*x,y,0); ex.add(pin);
  }
  const bucket=new THREE.Group();
  bucket.add(box(1.73,.67,.16,dark,0,-.33,-.48));
  bucket.add(box(1.76,.12,1.16,steel,0,-.69));
  for(const side of [-1,1])bucket.add(box(.11,.66,1.12,steel,side*.82,-.33));
  for(let i=-2;i<=2;i++)bucket.add(box(.19,.13,.32,dark,i*.36,-.73,.62));
  bucket.add(box(1.64,.48,.07,yellow,0,-.24,.56));
  for(const side of [-1,1]){
    const mark=box(.49,.11,.04,dark,side*.2,-.24,.61);
    mark.rotation.z=side*.54; bucket.add(mark);
  }
  bake(bucket,{collapse:true});
  bucket.userData.keep=true;
  bucket.position.set(armDir*reach,2.05,0);
  ex.add(bucket);
  ex.position.z=.8;
  g.add(ex);
  // погрузчик толкает отвалом кучу песка, конусы вдоль забора
  if (KW.loader) { const ld = kenney('loader', 1.75); ld.position.set(0.05, 0, h - 9.6); g.add(ld); }
  if (KW.cone) {
    for (const sx of [-0.78, 0.78]) {
      { const c = kenney('cone', 0.42); c.position.set(sx, 0, h - 0.9); g.add(c); }
      for (let z = h - 5; z > -h + 2; z -= 5.5) if (Math.abs(z - 0.8) > 2.2 && Math.abs(z - (h - 9.6)) > 2) { const c = kenney('cone', 0.42); c.position.set(sx * 1.08, 0, z); g.add(c); }
    }
  }
  // рабочие
  const mx = !!WORKER;
  const w1 = mx ? mixamoWorker('wave') : worker(); w1.position.set(-0.3, 0, h - 3); w1.rotation.y = mx ? 0.25 : 0.6; g.add(w1);   // машет встречным
  const w2 = mx ? mixamoWorker('idle', 1.7) : worker(0x9bdc28); w2.position.set(0.35, 0, -h + 8); w2.rotation.y = -2.4; g.add(w2);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.userData.tick = (t) => {
    lampM.emissiveIntensity = Math.sin(t * 6) > 0 ? 1.8 : 0.1;
    bucket.rotation.x = .055 * Math.sin(t * 1.3);
    if (mx) { w1.userData.pose(t); w2.userData.pose(t); }
  };
  return g;
}
// траншея поперёк полосы: яма, отвалы земли, столбики с лентой
function makeTrench() {
  const g = new THREE.Group();
  const cut=M.trenchCut ||= canvasTex(192,240,(c,w,h)=>{
    c.fillStyle='#44352c'; c.fillRect(0,0,w,h);
    const wall=c.createLinearGradient(0,0,0,110);
    wall.addColorStop(0,'#a47042'); wall.addColorStop(.42,'#503322'); wall.addColorStop(1,'#17181e');
    c.fillStyle=wall; c.fillRect(7,6,w-14,h-12);
    for(let i=0;i<155;i++){
      c.fillStyle=i%2?'#25180988':'#edbb773a';
      c.fillRect((i*73)%w,(i*i*31)%94,3+i%9,2+i%4);
    }
    for(const y of [104,150]){
      const pipe=c.createLinearGradient(0,y,0,y+24);
      pipe.addColorStop(0,'#244457');pipe.addColorStop(.29,'#8db7be');pipe.addColorStop(1,'#0a1c28');
      c.fillStyle=pipe;c.fillRect(5,y,182,24);
      for(const x of [32,149]){c.fillStyle='#38424b';c.fillRect(x,y-2,9,28);}
    }
  });
  const pit=new THREE.Mesh(new THREE.PlaneGeometry(1.9,2.4),mat('trenchSurface',{map:cut}));
  pit.rotation.x=-Math.PI/2; pit.position.y=.024; g.add(pit);
  const dirt=mat('dirt',{color:0x8a6a45,roughness:1});
  for(const z of [-1.06,1.06]){
    for(let i=-4;i<=4;i++){
      const stone=new THREE.Mesh(new THREE.DodecahedronGeometry(.16),dirt);
      stone.scale.set(1,.76+.17*Math.cos(i*5),1);
      stone.position.set(i*.205,.09,z+.045*Math.sin(i*7));g.add(stone);
    }
  }
  const tape=mat('trenchTape',{map:stripesTex()});
  g.add(box(1.92,.16,.08,tape,0,.16,1.18));
  for (const sx of [-1, 1]) {
    g.add(box(0.05, 0.6, 0.05, mat('sgPole', { color: 0x9aa1a8, roughness: 0.4, metalness: 0.6 }), sx * 1.0, 0.3, 1.3));
    g.add(box(0.05, 0.6, 0.05, mat('sgPole', { color: 0x9aa1a8, roughness: 0.4, metalness: 0.6 }), sx * 1.0, 0.3, -1.3));
    g.add(box(0.02, 0.06, 2.6, tape, sx * 1.0, 0.52, 0));
  }
  return g;
}

// ---------- әже на скамейке: платок, кофта, тарелка бауырсаков ----------
const AZHE_DRESS = [0x7a1f3d, 0x1f4f8a, 0x2f6b3a, 0x5b2a86];
const AZHE_SCARF = [0xffffff, 0xf2d24a, 0xd8282f, 0x9fd3f5];
export function makeAzhe() {
  const g = new THREE.Group();                         // строится лицом к +Z (к дороге после поворота)
  const pick = (a) => a[(Math.random() * a.length) | 0];
  // скамейка
  const wood = mat('benchWood', { color: 0x9a6a3e, roughness: 0.8 });
  const iron = mat('benchIron', { color: 0x2b2f35, roughness: 0.5, metalness: 0.5 });
  for (const x of [-0.75, 0.75]) g.add(box(0.08, 0.5, 0.5, iron, x, 0.4, 0));
  for (let i = 0; i < 3; i++) g.add(box(1.8, 0.06, 0.13, wood, 0, 0.65, -0.18 + i * 0.15));
  for (let i = 0; i < 2; i++) g.add(box(1.8, 0.12, 0.05, wood, 0, 0.87 + i * 0.16, -0.26));
  // Та же әже, что на улицах. Она стоит у скамейки и протягивает баурсаки.
  const elder=makePed({kind:'elder',anim:'offer',t:.35});
  if(elder){
    elder.position.set(.12,0,.58);
    g.add(elder);
    const plate=new THREE.Group();
    const rim=mat('azheRim',{color:0x157c93,roughness:.38});
    const porcelain=mat('azhePlate',{color:0xfff6de,roughness:.4});
    plate.add(new THREE.Mesh(new THREE.CylinderGeometry(.195,.13,.052,20),porcelain));
    const edge=new THREE.Mesh(new THREE.TorusGeometry(.19,.011,5,24),rim);
    edge.rotation.x=Math.PI/2; edge.position.y=.024; plate.add(edge);
    for(let i=0;i<7;i++){
      const bread=new THREE.Mesh(new THREE.DodecahedronGeometry(.054),mat('baursak1',{color:0xd99a3e}));
      bread.position.set(i ? .114*Math.cos(i*Math.PI/3):0,i ? .067:.105,i ? .114*Math.sin(i*Math.PI/3):0);
      bread.rotation.set(.24,i,.26*i); plate.add(bread);
    }
    bake(plate,{collapse:true});
    plate.position.set(-.24,1,.38);
    elder.add(plate);
    g.userData.plate=plate;
    g.userData.offer=(k,time)=>{
      const ped=elder.userData.ped;
      if(ped.treat)ped.treat(time,k,plate);
      else plate.position.set(-.24,.96+k*.18,.36+.2*k);
    };
    return bake(g,{collapse:true});
  }
  // бабушка сидит
  const dress = mat('azDress', { color: pick(AZHE_DRESS), roughness: 0.8 });
  const cardi = mat('azCardi', { color: 0x6b5848, roughness: 0.9 });
  const skin = mat('azSkin', { color: 0xc9946a, roughness: 0.7 });
  const lap = box(0.5, 0.2, 0.55, dress, 0.2, 0.78, 0.15); g.add(lap);
  const shins = box(0.45, 0.5, 0.16, dress, 0.2, 0.42, 0.42); g.add(shins);
  g.add(box(0.48, 0.08, 0.26, mat('azShoes', { color: 0x1a1a1a }), 0.2, 0.19, 0.5));
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.35, 4, 10), cardi);
  torso.position.set(0.2, 1.15, -0.05); torso.scale.z = 0.8; g.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), skin); head.position.set(0.2, 1.62, 0); g.add(head);
  const scarfM = mat('azScarf' + (Math.random() * 4 | 0), { color: pick(AZHE_SCARF), roughness: 0.7 });
  const scarf = new THREE.Mesh(new THREE.SphereGeometry(0.175, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), scarfM);
  scarf.position.set(0.2, 1.64, -0.02); scarf.rotation.x = -0.35; g.add(scarf);
  const knot = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.25, 4), scarfM); knot.position.set(0.2, 1.5, -0.17); knot.rotation.x = 2.6; g.add(knot);
  g.add(box(0.2, 0.03, 0.02, mat('azGlasses', { color: 0x222222 }), 0.2, 1.64, 0.145));
  // рука с тарелкой: поднимается, когда курьер рядом
  const armPivot = new THREE.Group(); armPivot.position.set(-0.05, 1.32, 0.0); armPivot.userData.keep = true; g.add(armPivot);
  const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.4, 4, 8), cardi); arm.position.y = -0.25; armPivot.add(arm);
  const plate = new THREE.Group(); plate.position.set(0, -0.5, 0.05); armPivot.add(plate);
  plate.add(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.03, 16), mat('plateSide', { color: 0xffffff, roughness: 0.3 })));
  const dough = mat('baursak1', { color: 0xd99a3e, roughness: 0.6 });
  for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.DodecahedronGeometry(0.05, 0), dough); b.position.set(Math.cos(i) * 0.08, 0.05 + (i > 3 ? 0.05 : 0), Math.sin(i * 1.7) * 0.07); plate.add(b); }
  armPivot.rotation.x = 0.2;
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.userData.offer = (k) => { armPivot.rotation.x = 0.2 - k * 1.25; };   // 0 — тарелка на коленях, 1 — протягивает
  g.userData.plate = plate;
  return g;
}

// Пешеход, который выбегает на дорогу; над головой — «Ойбай!»
let cryTex=null;
function makeJay() {
  const o = makePed({ kind: ['man', 'youth', 'woman', 'youth'][(Math.random() * 4) | 0], anim: 'walk', t: Math.random() });
  const g = o || new THREE.Group();
  if (!cryTex) {
    const c = document.createElement('canvas'); c.width = 384; c.height = 160; const x = c.getContext('2d');
    x.fillStyle = '#ffd93b'; x.strokeStyle = '#1b2a3a'; x.lineWidth = 8; x.lineJoin = 'round';
    x.beginPath(); x.roundRect(8, 8, 368, 108, 40); x.fill(); x.stroke();
    x.beginPath(); x.moveTo(166, 113); x.lineTo(192, 150); x.lineTo(218, 113); x.closePath(); x.fill();
    x.fillStyle = '#1b2a3a'; x.font = '900 66px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Ойбай!', 192, 66);
    cryTex = new THREE.CanvasTexture(c); cryTex.colorSpace = THREE.SRGBColorSpace;
  }
  const cry = new THREE.Sprite(new THREE.SpriteMaterial({ map: cryTex, transparent: true, depthWrite: false, fog: false }));
  cry.scale.set(1.9, .79, 1); cry.position.y = 2.45; cry.visible = false; g.add(cry); g.userData.cry = cry;
  return g;
}
export const MAKERS = { bendy: makeBendy, jay: makeJay, exarm: () => new THREE.Group(), trench: makeTrench, police: makePolice, govcar: makeGovCar, plow: () => makeRoadCleaner(false), sweeper: () => makeRoadCleaner(true), tow: makeTowTruck, limo: makeLimo, wcar: makeWeddingCar, bins: makeBins, flowerbin: makeFlowerBin, meshbox: makeMeshBox, bench: makeBench, hatch: makeHatch, scaffold: makeScaffold, walker: makeWalker, stand: makeStand, planter: makePlanter, bus: makeBus, car: makeAnyCar, barrier: makeBarrier, cones: makeCones, boom: makeBoom, gantry: makeGantry, hole: makeHole, truck: makeTruck };
// Кузова транспорта отражают небо так же, как основной поток машин.
// Материалы общие, поэтому шейдер назначается каждому только один раз.
function glossy(obj) {
  obj.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) skyGloss(m); });
  return obj;
}
for (const k of ['bus','bendy','truck','tow','plow','sweeper','police','govcar','limo','wcar','car']) {
  const make = MAKERS[k];
  MAKERS[k] = (...args) => glossy(make(...args));
}

// ---------- карточка «Кэшбэк» (возвращает деньги с монет и заказов) ----------
export function makeCashbackPickup() {
  const g = new THREE.Group();
  const spin = new THREE.Group();
  const face = canvasTex(256, 160, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#16c47f'); gr.addColorStop(1, '#0a7d6a');
    c.fillStyle = gr; c.beginPath(); c.roundRect(0, 0, w, h, 18); c.fill();
    c.fillStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.arc(w * 0.92, h * 0.1, 90, 0, 7); c.fill();
    c.fillStyle = '#f2c94c'; c.beginPath(); c.roundRect(22, 58, 42, 32, 6); c.fill();       // чип
    c.strokeStyle = '#b8902c'; c.lineWidth = 2; c.strokeRect(30, 64, 26, 20);
    c.fillStyle = '#fff'; c.font = '900 30px sans-serif'; c.textAlign = 'left';
    c.fillText('КЭШБЭК', 22, 42);
    c.font = '900 52px sans-serif'; c.textAlign = 'right'; c.fillText('%', w - 20, 98);
    c.font = '700 18px monospace'; c.textAlign = 'left'; c.fillText('**** **** 2026', 22, 136);
  });
  const edge = mat('cardEdge', { color: 0x0c8f70, roughness: 0.4 });
  const fm = new THREE.MeshStandardMaterial({ map: face, roughness: 0.35, metalness: 0.1, transparent: true });
  const card = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.54, 0.03), [edge, edge, edge, edge, fm, fm]);
  card.castShadow = true;
  spin.add(card);
  spin.scale.setScalar(1.45);
  card.rotation.x = -0.12;
  g.add(spin);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.05, 8, 32), new THREE.MeshBasicMaterial({ color: 0x3fe0a0 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.08;
  g.add(ring);
  g.userData.spin = spin;
  return g;
}

