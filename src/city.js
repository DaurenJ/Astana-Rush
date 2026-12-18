// Городская застройка в духе Астаны: жилые комплексы с коронами и шпилями,
// стеклянные башни, золотая «зажигалка», дома с бирюзовыми куполами,
// первые этажи с вывесками на казахском; флаги на фонарях, остановки.
import * as THREE from 'three';
import { makePed } from './people.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const pickOf = (arr) => arr[(Math.random() * arr.length) | 0];

const cache = {};
function canvasTex(key, w, h, draw) {
  if (cache[key]) return cache[key];
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return (cache[key] = t);
}

// окна: одна клетка = 1 этаж × 1 окно
const winTex = (frame, glass) => canvasTex('win' + frame + glass, 64, 64, (g, w, h) => {
  g.fillStyle = frame; g.fillRect(0, 0, w, h);
  g.fillStyle = glass; g.fillRect(12, 14, 40, 36);
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(12, 14, 40, 7);
});
// стеклянный фасад: тонкие рамы
const glassTex = (tint) => canvasTex('glass' + tint, 64, 64, (g, w, h) => {
  g.fillStyle = tint; g.fillRect(0, 0, w, h);
  const gr = g.createLinearGradient(0, 0, w, h);
  gr.addColorStop(0, 'rgba(255,255,255,0.25)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,0.12)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(230,240,245,0.55)'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h);
});

const MAT = {};
const mat = (key, opts) => (MAT[key] ||= new THREE.MeshStandardMaterial(opts));
// ночью окна горят вразнобой: свой «свет окон» на каждый фасад, клетка — одно окно
const FACADES = [];
let litBase = null;
function litTexture(rx, ry) {
  litBase ||= (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 512;                       // 8×8 окон
    const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512);
    const warm = ['#ffd58a', '#ffe2a8', '#ffc670', '#fff1cf', '#cfe6ff'];
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      if (Math.random() < 0.45) { g.fillStyle = warm[(Math.random() * warm.length) | 0]; g.fillRect(x * 64 + 17, y * 64 + 13, 30, 36); }
    }
    return c;
  })();
  const t = new THREE.CanvasTexture(litBase);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx / 8, ry / 8);
  t.offset.set(Math.random(), Math.random() * 0.5);   // у каждого дома свой рисунок
  t.offset.x = Math.floor(t.offset.x * 8) / 8; t.offset.y = Math.floor(t.offset.y * 8) / 8;
  return t;
}
function facadeMat(key, tex, rx, ry, color = 0xffffff, extra = {}) {
  const t = tex.clone();
  t.needsUpdate = true;
  t.repeat.set(rx, ry);
  const m = new THREE.MeshStandardMaterial({ map: t, color, roughness: 0.75, ...extra });
  m.userData.lit = { rx, ry };
  if (nightOn) applyNight(m, true);
  FACADES.push(m);
  return m;
}
let nightOn = false;
function applyNight(m, on) {
  if (on) {
    m.userData.dayE ||= { c: m.emissive.clone(), i: m.emissiveIntensity, map: m.emissiveMap };
    m.emissiveMap = m.userData.litMap ||= litTexture(m.userData.lit.rx, m.userData.lit.ry);
    m.emissive.set(0xffffff); m.emissiveIntensity = 1.35;
  } else if (m.userData.dayE) {
    m.emissiveMap = m.userData.dayE.map; m.emissive.copy(m.userData.dayE.c); m.emissiveIntensity = m.userData.dayE.i;
  }
  m.needsUpdate = true;
}
export function setCityNight(on) {
  for (const m of CM_NIGHT) m.emissive.setScalar(on ? 0.16 : 0);
  nightOn = on;
  for (const m of FACADES) applyNight(m, on);
  for (const m of LEDS) { m.emissiveIntensity = on ? 3 : 0; m.color.set(on ? m.userData.led : 0xd9dde2); }
}
const box = (w, h, d, m, x = 0, y = 0, z = 0) => {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  b.position.set(x, y, z);
  return b;
};

const STONE = ['#efe3c8', '#f3ede0', '#e8d6b8', '#dcc6a4', '#f4f1ea', '#e9d9c6'];
const GLASS = ['#3d7fa8', '#2f6f86', '#4a8fb0', '#2e5f7a', '#5b9fb8'];
const ROOF_ACCENTS = [0x1fb5b9, 0x2a9fd6, 0xd8a531, 0x3fa7a0];

// ---------- архетипы ----------
// ЖК: башня из светлого камня, ступенчатый верх, шпиль или купол
function residentialTower() {
  const g = new THREE.Group();
  const w = rnd(14, 20), d = rnd(14, 18), floors = (rnd(14, 22) | 0), fh = 3.1, h = floors * fh;
  const stone = pickOf(STONE);
  const m = facadeMat('rt', winTex(stone, '#7fa6c4'), Math.round(w / 2.6), floors);
  g.add(box(w, h, d, m, 0, h / 2));
  // ступенчатая корона
  const m2 = facadeMat('rt2', winTex(stone, '#7fa6c4'), Math.round(w * 0.7 / 2.6), 3);
  g.add(box(w * 0.72, fh * 3, d * 0.72, m2, 0, h + fh * 1.5));
  g.add(box(w * 0.46, fh * 2, d * 0.46, mat('stone' + stone, { color: stone, roughness: 0.8 }), 0, h + fh * 4));
  const top = h + fh * 5;
  const accent = pickOf(ROOF_ACCENTS);
  if (Math.random() < 0.55) { // шпиль
    const sp = new THREE.Mesh(new THREE.ConeGeometry(w * 0.12, 14, 8), mat('spire' + accent, { color: accent, roughness: 0.35, metalness: 0.5 }));
    sp.position.y = top + 7;
    g.add(sp);
  } else { // купол
    const dm = new THREE.Mesh(new THREE.SphereGeometry(w * 0.2, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat('dome' + accent, { color: accent, roughness: 0.35, metalness: 0.4 }));
    dm.position.y = top;
    g.add(dm);
  }
  g.userData.h = top + 14;
  return g;
}

// стеклянная офисная башня, иногда со скошенным верхом
function glassTower() {
  const g = new THREE.Group();
  const w = rnd(12, 18), d = rnd(12, 16), h = rnd(45, 75);
  const tint = pickOf(GLASS);
  const m = facadeMat('gt', glassTex(tint), Math.round(w / 3), Math.round(h / 3.4), 0xffffff, { roughness: 0.2, metalness: 0.35 });
  const b = box(w, h, d, m, 0, h / 2);
  if (Math.random() < 0.5) { // скошенная крыша
    const p = b.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, p.getY(i) + (p.getX(i) / w) * 10);
    b.geometry.computeVertexNormals();
  }
  g.add(b);
  g.add(box(w + 1, 4, d + 1, mat('podium', { color: 0xe9e4da, roughness: 0.8 }), 0, 2));
  g.userData.h = h;
  return g;
}

// золотой цилиндр со скошенным верхом — как «зажигалка»
function goldCylinder() {
  const g = new THREE.Group();
  const r = rnd(7, 9), h = rnd(60, 80);
  const geo = new THREE.CylinderGeometry(r, r, h, 28, 1);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, p.getY(i) + p.getX(i) * 0.9);
  geo.computeVertexNormals();
  const m = facadeMat('gold', glassTex('#c99a3a'), 14, Math.round(h / 3.4), 0xffffff, { roughness: 0.25, metalness: 0.6 });
  const c = new THREE.Mesh(geo, m);
  c.position.y = h / 2;
  g.add(c);
  g.userData.h = h + 8;
  return g;
}

// среднеэтажный жилой дом с цветными балконами и бирюзовой крышей
const SIGNS = ['ДӘМХАНА', 'ДӘРІХАНА', 'КОФЕХАНА', 'ГҮЛДЕР', 'КІТАП', 'НАН', 'ДҮКЕН', 'ШАШТАРАЗ'];
const SIGN_BG = ['#1b6fa8', '#c8372d', '#2a8a57', '#6b3fa0', '#d9822b', '#14a3c7'];
function signTex(text, bg) {
  return canvasTex('sign' + text + bg, 256, 64, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = 38; g.font = `900 ${fs}px system-ui, sans-serif`;
    while (g.measureText(text).width > w - 16 && fs > 18) { fs -= 2; g.font = `900 ${fs}px system-ui, sans-serif`; }
    g.fillText(text, w / 2, h / 2 + 2);
  });
}
function midRise() {
  const g = new THREE.Group();
  const w = rnd(16, 22), d = rnd(12, 16), floors = (rnd(8, 13) | 0), fh = 3, h = floors * fh;
  const stone = pickOf(STONE);
  const m = facadeMat('mr', winTex(stone, '#86a9c2'), Math.round(w / 2.8), floors - 1);
  g.add(box(w, h - fh, d, m, 0, fh + (h - fh) / 2));
  // балконные пояса
  const band = mat('band' + stone, { color: pickOf([0xc8744f, 0xb85d43, 0x8f6a4a, 0xd49a4a]), roughness: 0.8 });
  for (let f = 2; f < floors; f += 2) g.add(box(w + 0.6, 0.35, d + 0.6, band, 0, f * fh));
  const rail=mat('blueRails',{color:0x51768b,roughness:0.25,metalness:0.35});
  for(let f=2;f<floors;f+=2) for(const side of [-1,1]) {
    const x=side*w*0.31;
    g.add(box(3.85,0.18,1.1,band,x,f*fh,d/2+0.5));
    g.add(box(3.8,0.92,0.1,rail,x,f*fh+0.54,d/2+1));
    g.add(box(3.85,0.07,0.15,band,x,f*fh+1.02,d/2+1));
  }
  // первый этаж: витрины и вывеска
  const shop = mat('shop', { map:shopTex("#81878a"), roughness: 0.3, metalness: 0.3 });
  g.add(box(w, fh, d, shop, 0, fh / 2));
  const s = box(Math.min(w * 0.6, 9), 1.1, 0.2, new THREE.MeshStandardMaterial({ map: signTex(pickOf(SIGNS), pickOf(SIGN_BG)), emissive: 0x222222 }), 0, fh - 0.1, d / 2 + 0.15);
  g.add(s);
  // крыша
  const rc = pickOf([0x1fb5b9, 0x2a9fd6, 0x3fa7a0]);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0, Math.max(w, d) * 0.62, 4, 4, 1), mat('roof' + rc, { color: rc, roughness: 0.5, metalness: 0.2 }));
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
  roof.position.y = h + 2;
  g.add(roof);
  g.userData.h = h + 4;
  g.userData.front = true; // вывеска смотрит на дорогу
  return g;
}

// ---------- дома проспекта Мәңгілік Ел (по фото) ----------
// фасад: окно в клетке с рамкой; arch — арочное окно (верхний этаж неоклассики)
const stoneWin = (wall, glass, arch = false) => canvasTex('sw' + wall + glass + arch, 64, 64, (g, w, h) => {
  g.fillStyle = wall; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(0, 60, w, 4);                 // межэтажная тяга
  g.fillStyle = '#f7f3ea'; g.fillRect(17, 8, 30, 46);                        // наличник
  g.fillStyle = glass;
  if (arch) { g.beginPath(); g.moveTo(21, 52); g.lineTo(21, 26); g.arc(32, 26, 11, Math.PI, 0); g.lineTo(43, 52); g.fill(); }
  else g.fillRect(21, 12, 22, 40);
  g.fillStyle='#29394d55'; g.fillRect(21,arch?26:12,4,arch?26:40);
  g.fillStyle='#eee7d9'; g.fillRect(31,arch?16:12,2,arch?36:40);
  g.fillRect(21,26,22,2); g.fillRect(15,53,34,2);
  g.fillStyle='#44342344'; g.fillRect(16,55,34,2);
});
const shopTex = (wall) => canvasTex('shop' + wall, 128, 128, (g, w, h) => {
  g.fillStyle=wall; g.fillRect(0,0,w,h);
  const glass=g.createLinearGradient(0,20,0,120);
  glass.addColorStop(0,'#263542'); glass.addColorStop(0.52,'#618493'); glass.addColorStop(1,'#223241');
  g.fillStyle=glass; g.fillRect(7,11,114,108);
  for(const x of [24,95]) {
    g.fillStyle='#293949'; g.fillRect(x,12,2,27);
    g.fillStyle='#ffe2a2'; g.fillRect(x-6,39,14,5);
    for(let i=0;i<3;i++) {
      g.fillStyle='#284052'; g.fillRect(x-13,85+i*12,32,3);
      for(let j=0;j<4;j++) {
        g.fillStyle=['#dfad72','#b06744','#749d83','#e8cfad'][(i+j)%4];
        g.fillRect(x-12+7*j,78+i*12,5,7);
      }
    }
  }
  g.fillStyle='#c2edff38'; g.beginPath(); g.moveTo(9,84); g.lineTo(67,12);
  g.lineTo(91,12); g.lineTo(9,111); g.fill();
  g.fillStyle='#172c39';
  for(const x of [7,44,80,117]) g.fillRect(x,11,4,108);
  g.fillRect(7,28,114,4); g.fillRect(5,116,118,5);
  g.fillStyle='#eddbbc'; g.fillRect(74,70,2,18);
});
// Стилизованные адреса для игровой застройки, без привязки к реальным домам.
function streetPlate(g,district,w,z) {
  const modern=district==='left';
  const number=pickOf([8,12,16,24,32,36]);
  const key='address'+district+number;
  const map=canvasTex(key,384,112,(ctx,w,h)=>{
    ctx.fillStyle=modern?'#006277':'#184886'; ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#f8edcc'; ctx.lineWidth=3; ctx.strokeRect(5,5,w-10,h-10);
    ctx.fillStyle='#fff'; ctx.textBaseline='middle'; ctx.textAlign='center';
    ctx.font='bold 32px sans-serif'; ctx.fillText(modern?'МӘҢГІЛІК ЕЛ':'АБАЙ',139,39,245);
    ctx.font='20px sans-serif'; ctx.fillText('ДАҢҒЫЛЫ',139,80);
    ctx.fillRect(272,10,2,92);
    ctx.font='bold 64px sans-serif'; ctx.fillText(String(number),326,59,91);
  });

  const plate=new THREE.Mesh(new THREE.PlaneGeometry(2.75,0.8),mat(key,{map,emissiveMap:map,emissive:0x666666}));
  plate.position.set(w/2-1.56,1.96,z);
  g.add(plate);
}
const SIGNS2 = ['ДӘМХАНА', 'ДӘРІХАНА', 'КОФЕХАНА', 'ГҮЛДЕР', 'КІТАП', 'НАН', 'ДҮКЕН', 'ОПТИКА', 'СТОМАТОЛОГИЯ', 'БАНК', 'ШАШТАРАЗ'];
function shopFront(g, w, d, h, wall) {
  streetPlate(g,'left',w,d/2+0.23);
  g.add(box(w+0.5,0.16,0.88,mat('canopy',{color:0x344252}),0,h-1.17,d/2+0.52));
  // первые этажи с витринами и вывесками — со стороны дороги (+z)
  const m = facadeMat('sf', shopTex(wall), Math.max(1, Math.round(w / 4)), Math.max(1, Math.round(h / 3.3)));
  g.add(box(w + 0.4, h, d + 0.4, m, 0, h / 2));
  const n = Math.max(1, Math.floor(w / 12));
  for (let i = 0; i < n; i++) {
    const sx = -w / 2 + (i + 0.5) * (w / n);
    g.add(box(Math.min(7, w / n - 1), 0.9, 0.15, new THREE.MeshStandardMaterial({ map: signTex(pickOf(SIGNS2), pickOf(SIGN_BG)), emissive: 0x222222 }), sx, h - 0.6, d / 2 + 0.3));
  }
}

// бежевый ЖК 16–20 этажей с вертикальными полосами синего стекла (фото 5)
function blueBandTower() {
  const g = new THREE.Group();
  const w = rnd(24, 32), d = rnd(15, 18), floors = (rnd(15, 21) | 0), fh = 3, base = 2 * fh, h = base + floors * fh;
  const wall = pickOf(['#e9dcc3', '#efe4cf', '#e3d3b6']);
  g.add(box(w, h - base, d, facadeMat('bb', stoneWin(wall, '#6f8fa8'), Math.round(w / 2.6), floors), 0, base + (h - base) / 2));
  const glass = facadeMat('bbg', glassTex('#2f5f8f'), 1, floors, 0xffffff, { roughness: 0.15, metalness: 0.4 });
  for (const fx of [-0.34, 0.02, 0.36]) g.add(box(2.4, h - base + 1.5, d + 0.5, glass, fx * w, base + (h - base) / 2 + 0.75));
  g.add(box(w + 0.6, 0.6, d + 0.6, mat('corn' + wall, { color: wall, roughness: 0.8 }), 0, h + 0.3));
  shopFront(g, w, d, base, '#8d5d4a');
  g.userData.h = h + 2;
  return g;
}

// белый неоклассический дом: арочные окна наверху, карнизы, тёмный низ (фото 1)
function neoClassical() {
  const g = new THREE.Group();
  const w = rnd(30, 40), d = rnd(16, 20), floors = (rnd(7, 10) | 0), fh = 3.3, base = 2 * fh;
  const h = base + floors * fh;
  const wall = pickOf(['#f4f1ea', '#f1ece1']);
  g.add(box(w, (floors - 1) * fh, d, facadeMat('nc', stoneWin(wall, '#7a6a58'), Math.round(w / 3), floors - 1), 0, base + (floors - 1) * fh / 2));
  g.add(box(w, fh, d, facadeMat('nca', stoneWin(wall, '#7a6a58', true), Math.round(w / 3), 1), 0, h - fh / 2));
  const corn = mat('nccorn', { color: 0xfbf8f1, roughness: 0.7 });
  for (const y of [base, h - fh, h]) g.add(box(w + 1, 0.5, d + 1, corn, 0, y));
  g.add(box(w * 0.3, 2.2, 1, corn, 0, h + 1.1, d / 2 - 0.5));        // аттик по центру
  shopFront(g, w, d, base, '#4a3a2f');
  g.userData.h = h + 3;
  return g;
}

// бежевая башня с зелёным куполом и шпилем (фото 4)
function greenDomeTower() {
  const g = new THREE.Group();
  const w = rnd(16, 20), d = rnd(16, 20), floors = (rnd(14, 20) | 0), fh = 3.1, h = floors * fh;
  const wall = pickOf(['#e6d6b8', '#eadfc8']);
  g.add(box(w, h, d, facadeMat('gd', stoneWin(wall, '#6d8aa0'), Math.round(w / 2.6), floors), 0, h / 2));
  for (const sx of [-1, 1]) g.add(box(w * 0.5, h * 0.55, d * 0.9, facadeMat('gdw', stoneWin(wall, '#6d8aa0'), Math.round(w / 5), Math.round(floors * 0.55)), sx * w * 0.7, h * 0.275, 0));
  g.add(box(w * 0.7, fh * 2, d * 0.7, mat('st' + wall, { color: wall, roughness: 0.8 }), 0, h + fh));
  const green = mat('greenDome', { color: 0x2f7d5a, roughness: 0.35, metalness: 0.3 });
  g.add(box(w * 0.5, 1.2, d * 0.5, green, 0, h + fh * 2 + 0.6));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(w * 0.24, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), green);
  dome.position.y = h + fh * 2 + 1.2;
  dome.scale.y = 1.3;
  g.add(dome);
  const sp = new THREE.Mesh(new THREE.ConeGeometry(0.5, 7, 8), mat('goldSp', { color: 0xd9a531, metalness: 0.7, roughness: 0.3 }));
  sp.position.y = h + fh * 2 + 1.2 + w * 0.31 + 3.5;
  g.add(sp);
  g.userData.h = h + 20;
  return g;
}

// бирюзовое стеклянное офисное здание (фото 4, справа)
function tealOffice() {
  const g = new THREE.Group();
  const w = rnd(28, 38), d = rnd(16, 20), h = rnd(22, 34);
  g.add(box(w, h, d, facadeMat('to', glassTex('#2b8a86'), Math.round(w / 3), Math.round(h / 3.4), 0xffffff, { roughness: 0.15, metalness: 0.4 }), 0, h / 2));
  g.add(box(w + 0.4, 0.8, d + 0.4, mat('toTop', { color: 0xdfe6e6, roughness: 0.6 }), 0, h + 0.4));
  g.userData.h = h;
  return g;
}

// ---------- правый берег: старый город (Акмолинск / Целиноград) ----------
// Советские панельки и кирпичные пятиэтажки, «сталинки» с карнизами,
// разношёрстные застеклённые балконы, кондиционеры, вывески на русском.
const SIGNS_RU = ['ПРОДУКТЫ', 'АПТЕКА', 'ЦВЕТЫ', 'ОБМЕН ВАЛЮТ', 'ШАШЛЫЧНАЯ', 'ОПТИКА', 'РЕМОНТ ОБУВИ', 'МАГАЗИН',
  'ХОЗТОВАРЫ', 'САЛОН КРАСОТЫ', 'КАФЕ', 'СТОЛОВАЯ', 'НОТАРИУС', 'ЗООМАГАЗИН', 'ТЕЛЕФОНЫ', 'ПЕКАРНЯ', 'ДӘМХАНА', 'АЗЫҚ-ТҮЛІК'];
// панель: окно 3 м × этаж, швы между плитами
const panelTex = (wall) => canvasTex('pn' + wall, 64, 64, (g, w, h) => {
  g.fillStyle = wall; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(0,0,0,0.13)'; g.fillRect(0, 62, w, 2); g.fillRect(62, 0, 2, h);   // швы
  g.fillStyle = '#e9e9e4'; g.fillRect(16, 14, 32, 34);
  g.fillStyle = '#5d6f7c'; g.fillRect(19, 17, 26, 28);
  g.fillStyle = '#e9e9e4'; g.fillRect(31, 17, 2, 28); g.fillRect(19, 27, 12, 2);
});
// кирпичная пятиэтажка
const brickTex = (wall) => canvasTex('br' + wall, 64, 64, (g, w, h) => {
  g.fillStyle = wall; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(0,0,0,0.07)';
  for (let y = 0; y < h; y += 5) g.fillRect(0, y, w, 1);
  g.fillStyle = '#f2efe8'; g.fillRect(17, 12, 30, 38);
  g.fillStyle = '#566978'; g.fillRect(20, 15, 24, 32);
  g.fillStyle = '#f2efe8'; g.fillRect(31, 15, 2, 32);
});
// «сталинка»: высокие окна с наличниками
const stalinTex = (wall) => canvasTex('st' + wall, 64, 64, (g, w, h) => {
  g.fillStyle = wall; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(14, 4, 36, 52); g.fillRect(10, 2, 44, 5);
  g.fillStyle = '#5e6b74'; g.fillRect(18, 9, 28, 44);
  g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(31, 9, 2, 44); g.fillRect(18, 22, 28, 2);
});
const BALC = [0xe8e6df, 0xd9d4c4, 0xc9cfd6, 0xbfc7b8, 0x9fb3c4, 0xe2cfa8, 0xc8b6a0, 0xf0f0ea];
// балконы «кто во что горазд» и кондиционеры — главный признак постсоветского двора
function balconies(g, w, d, floors, fh, base, step) {
  // все балконы и кондиционеры дома — одной сеткой с цветами вершин (один вызов отрисовки)
  const parts = [];
  const part = (bw, bh, bd, color, x, y, z) => {
    const geo = new THREE.BoxGeometry(bw, bh, bd).toNonIndexed();
    geo.translate(x, y, z);
    const c = new THREE.Color(color), n = geo.attributes.position.count, arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    geo.deleteAttribute('uv');
    parts.push(geo);
  };
  for (let x = -w / 2 + step / 2; x < w / 2 - 1; x += step) {
    if (Math.random() < 0.25) continue;
    for (let f = 1; f < floors; f++) {
      const y = base + f * fh;
      if (Math.random() < 0.55) {
        part(2.6, 1.1, 1.1, pickOf(BALC), x, y + 0.55, d / 2 + 0.55);
        if (Math.random() < 0.6) part(2.6, 1.0, 1.08, 0x7d93a3, x, y + 1.6, d / 2 + 0.56);
      }
      if (Math.random() < 0.22) part(0.8, 0.5, 0.3, 0xf2f2ef, x + 1.7, y + 1.6, d / 2 + 0.2);
    }
  }
  if (!parts.length) return;
  const geo = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  g.add(new THREE.Mesh(geo, mat('balcVC', { vertexColors: true, roughness: 0.7 })));
}
function shopRu(g, w, d, fh) {
  streetPlate(g,'right',w,d/2+0.16);
  const n = Math.max(1, Math.floor(w / 11));
  for (let i = 0; i < n; i++) {
    const sx = -w / 2 + (i + 0.5) * (w / n);
    g.add(box(Math.min(7, w / n - 1.2), fh - 0.6, 0.15, mat('shopGl', { map:shopTex("#b2ac99"), roughness: 0.35, metalness: 0.3 }), sx, (fh - 0.6) / 2 + 0.1, d / 2 + 0.05));
    g.add(box(Math.min(7.5, w / n - 1), 0.9, 0.2, new THREE.MeshStandardMaterial({ map: signTex(pickOf(SIGNS_RU), pickOf(SIGN_BG)), emissive: 0x222222 }), sx, fh - 0.1, d / 2 + 0.3));
  }
}
// девятиэтажка из панелей
function panel9() {
  const g = new THREE.Group();
  const w = rnd(36, 48), d = rnd(12, 13), floors = 9, fh = 2.8, h = floors * fh;
  const wall = pickOf(['#e3e1da', '#d8d6cf', '#e6e2d4', '#dfe3e3']);
  g.add(box(w, h, d, facadeMat('p9', panelTex(wall), Math.round(w / 3), floors), 0, h / 2));
  g.add(box(w + 0.3, 0.6, d + 0.3, mat('p9roof', { color: 0x8b8f93, roughness: 0.9 }), 0, h + 0.3));
  // машинные отделения лифтов на крыше
  for (const x of [-w / 4, w / 4]) g.add(box(3, 2.2, 4, mat('p9lift', { color: 0xcfccc4, roughness: 0.9 }), x, h + 1.4, 0));
  balconies(g, w, d, floors, fh, 0, 6);
  if (Math.random() < 0.6) shopRu(g, w, d, fh);
  g.userData.h = h + 3;
  return g;
}
// кирпичная «хрущёвка» в пять этажей
function brick5() {
  const g = new THREE.Group();
  const w = rnd(34, 46), d = rnd(11, 12), floors = 5, fh = 2.9, h = floors * fh;
  const wall = pickOf(['#e4d7b8', '#d9c9a5', '#e8e1cf', '#c98a6a', '#d3b48f']);
  g.add(box(w, h, d, facadeMat('b5', brickTex(wall), Math.round(w / 3), floors), 0, h / 2));
  // двускатная шиферная/жестяная крыша
  const roofC = pickOf([0x8a8f94, 0x6f8b6a, 0x9c5b46]);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, d * 0.62, 2.4, 4, 1), mat('b5r' + roofC, { color: roofC, roughness: 0.8 }));
  roof.rotation.y = Math.PI / 4; roof.scale.set(w / d * 1.0, 1, 1); roof.position.y = h + 1.2;
  g.add(roof);
  balconies(g, w, d, floors, fh, 0, 7);
  if (Math.random() < 0.7) shopRu(g, w, d, fh);
  g.userData.h = h + 3;
  return g;
}
// «сталинка» 4–5 этажей: тёплый цвет, карнизы, высокий первый этаж с магазинами
function stalinka() {
  const g = new THREE.Group();
  const w = rnd(30, 42), d = rnd(14, 16), floors = (rnd(4, 6) | 0), fh = 3.4, base = 4.2, h = base + floors * fh;
  const wall = pickOf(['#e8c9a0', '#f0d9b5', '#e2b98f', '#eedfc4', '#d9a98a']);
  g.add(box(w, floors * fh, d, facadeMat('sk', stalinTex(wall), Math.round(w / 3.2), floors), 0, base + floors * fh / 2));
  g.add(box(w, base, d, mat('skb' + wall, { color: new THREE.Color(wall).multiplyScalar(0.85), roughness: 0.9 }), 0, base / 2));
  const corn = mat('skc', { color: 0xf6f1e6, roughness: 0.7 });
  for (const y of [base, h]) g.add(box(w + 1.2, 0.7, d + 1.2, corn, 0, y));
  g.add(box(w * 0.22, 3, 1, corn, 0, h + 1.5, d / 2 - 0.5));                      // фронтон
  shopRu(g, w, d, base);
  g.userData.h = h + 3;
  return g;
}
// советское административное здание: длинное, ленточные окна, флагшток
function sovietOffice() {
  const g = new THREE.Group();
  const w = rnd(40, 52), d = rnd(16, 18), floors = (rnd(5, 8) | 0), fh = 3.3, h = floors * fh;
  g.add(box(w, h, d, facadeMat('so', winTex('#e9e6dc', '#62788a'), Math.round(w / 2.4), floors), 0, h / 2));
  for (let x = -w / 2 + 3; x < w / 2; x += 4) g.add(box(0.5, h, 0.6, mat('soFin', { color: 0xf4f1e8, roughness: 0.8 }), x, h / 2, d / 2 + 0.3));
  g.add(box(w + 0.8, 0.8, d + 0.8, mat('soTop', { color: 0xd8d4c8, roughness: 0.8 }), 0, h + 0.4));
  g.userData.h = h + 1;
  return g;
}

// ---------- дома из Meshy: ЖК с орнаментом, стеклянная башня (левый берег); панелька, кирпичная пятиэтажка (правый) ----------
const CM = {};
const CM_NIGHT = [];
export function setCityModels(models) {
  for (const [k, scene] of Object.entries(models)) {
    scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(scene), size = box.getSize(new THREE.Vector3());
    scene.traverse((o) => {
      if (!o.isMesh) return;
      o.material.roughness = 0.75; o.material.metalness = 0;
      o.material.emissiveMap = o.material.map;            // ночью окна слегка светятся
      o.material.emissive = new THREE.Color(0);
      CM_NIGHT.push(o.material);
      o.castShadow = false; o.receiveShadow = false;
    });
    CM[k] = { scene, box, size };
  }
}
function meshyBuilding(k, hMin, hMax, maxW) {
  const m = CM[k];
  if (!m) return null;
  const g = new THREE.Group();
  const H = rnd(hMin, hMax);
  const sc = Math.min(H / m.size.y, maxW / Math.max(m.size.x, m.size.z));
  const o = m.scene.clone(true);                          // геометрия и материал общие на все копии
  o.scale.setScalar(sc);
  o.position.set(-(m.box.min.x + m.size.x / 2) * sc, -m.box.min.y * sc, -(m.box.min.z + m.size.z / 2) * sc);
  g.add(o);
  g.userData.h = m.size.y * sc;
  g.userData.noBake = true;
  return g;
}
const lOrnament = () => meshyBuilding('lornament', 44, 58, 30) || blueBandTower();
const lGlass = () => meshyBuilding('lglass', 52, 70, 26) || tealOffice();
const rPanel = () => meshyBuilding('rpanel', 26, 29, 46) || panel9();
const rBrick = () => meshyBuilding('rbrick', 16, 18, 44) || brick5();

const ARCHETYPES = {
  right: [[rPanel, 6], [rBrick, 6], [panel9, 1], [brick5, 1], [stalinka, 3], [sovietOffice, 1], [midRise, 1]],
  left: [[lOrnament, 6], [lGlass, 5], [blueBandTower, 1], [neoClassical, 3], [greenDomeTower, 2], [tealOffice, 1], [midRise, 1]],
};
// district: 'left' — новая Астана (Мәңгілік Ел), 'right' — старый город
export function makeBuilding(district = 'left') {
  const A = ARCHETYPES[district];
  let t = Math.random() * A.reduce((a, [, w]) => a + w, 0);
  let g = null;
  for (const [f, w] of A) if ((t -= w) <= 0) { g = f(); break; }
  g ||= midRise();
  if (!g.userData.noBake && Math.random() < 0.7) addLed(g);   // у домов из Meshy своя форма — контур не ставим
  return g;
}
// ночная подсветка Астаны: светодиодный контур по краю крыши и по углам здания.
// Днём — светлый кант, ночью светится (бирюзовый, золотой, белый, сиреневый).
const LED_COLORS = [0x3fd8ff, 0xffc845, 0x9a7dff, 0x3fd8ff, 0xffc845, 0xff5ac8, 0xffffff];
const LEDS = LED_COLORS.map((c) => { const m = new THREE.MeshStandardMaterial({ color: 0xd9dde2, emissive: c, emissiveIntensity: 0, roughness: 0.5 }); m.userData.led = c; return m; });
function addLed(g) {
  const b = new THREE.Box3().setFromObject(g);
  const w = b.max.x - b.min.x, d = b.max.z - b.min.z, h = b.max.y - b.min.y;
  if (h < 8) return;
  const m = LEDS[(Math.random() * LEDS.length) | 0], k = 0.32, cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, y = b.max.y - 0.25;
  const add = (sx, sy, sz, x, yy, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); o.position.set(x, yy, z); g.add(o); };
  add(w + 0.1, k, k, cx, y, b.min.z - 0.03); add(w + 0.1, k, k, cx, y, b.max.z + 0.03);       // венец по крыше
  add(k, k, d + 0.1, b.min.x - 0.03, y, cz); add(k, k, d + 0.1, b.max.x + 0.03, y, cz);
  if (Math.random() < 0.6) for (const x of [b.min.x - 0.03, b.max.x + 0.03]) for (const z of [b.min.z - 0.03, b.max.z + 0.03]) add(k, h - 0.6, k, x, b.min.y + h / 2, z);   // рёбра
  if (Math.random() < 0.4) for (let yy = b.min.y + 12; yy < y - 4; yy += 12) { add(w + 0.1, k * 0.7, k * 0.7, cx, yy, b.min.z - 0.03); add(w + 0.1, k * 0.7, k * 0.7, cx, yy, b.max.z + 0.03); }   // пояса
}

// ---------- флаг Казахстана: небесно-голубой, солнце, орнамент у древка ----------
export function flagTexture() {
  return canvasTex('flagKZ', 256, 128, (g, w, h) => {
    g.fillStyle = '#00afca'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fec50c';
    // орнамент вертикальной полосой у древка
    for (let y = 8; y < h; y += 22) {
      g.beginPath(); g.arc(16, y + 6, 6, 0, 7); g.fill();
      g.fillRect(12, y + 10, 8, 8);
    }
    // солнце с лучами
    g.save(); g.translate(w * 0.56, h * 0.42);
    for (let i = 0; i < 32; i++) {
      g.rotate(Math.PI / 16);
      g.beginPath(); g.moveTo(-3, 22); g.lineTo(0, 34); g.lineTo(3, 22); g.fill();
    }
    g.beginPath(); g.arc(0, 0, 19, 0, 7); g.fill();
    g.restore();
    // парящий орёл — упрощённый силуэт
    g.beginPath();
    g.moveTo(w * 0.38, h * 0.82);
    g.quadraticCurveTo(w * 0.5, h * 0.64, w * 0.56, h * 0.76);
    g.quadraticCurveTo(w * 0.62, h * 0.64, w * 0.74, h * 0.82);
    g.quadraticCurveTo(w * 0.6, h * 0.76, w * 0.56, h * 0.86);
    g.quadraticCurveTo(w * 0.52, h * 0.76, w * 0.38, h * 0.82);
    g.fill();
  });
}
// уличный фонарь Астаны из Meshy: два плафона, орнамент на основании, кронштейн под флаг
const LAMP = {};
export function setLampModel(scene) {
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene), size = box.getSize(new THREE.Vector3());
  scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
  LAMP.m = { scene, box, size };
}
// высота H; кронштейн модели смотрит в −x, плафоны — по x. Возвращает null, если модели нет
export function meshyLamp(H) {
  if (!LAMP.m) return null;
  const { scene, box, size } = LAMP.m, sc = H / size.y;
  const o = scene.clone(true);
  o.scale.setScalar(sc);
  o.position.set(-(box.min.x + size.x / 2) * sc, -box.min.y * sc, -(box.min.z + size.z / 2) * sc);
  const g = new THREE.Group();
  g.add(o);
  g.userData.k = sc;          // множитель: координата модели × k = метры
  return g;
}

export function makeFlag() {
  const geo = new THREE.PlaneGeometry(1.4, 0.7, 8, 1);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) + 0.7) * 3) * 0.08);
  geo.computeVertexNormals();
  const f = new THREE.Mesh(geo, mat('flag', { map: flagTexture(), side: THREE.DoubleSide, roughness: 0.8 }));
  f.position.x = 0.7;
  const g = new THREE.Group();
  g.add(f);
  return g;
}

// ---------- остановка «АЯЛДАМА» ----------
export function makeBusStop() {
  const g = new THREE.Group();
  // остановки как в Астане (из Meshy): тёплый закрытый павильон или открытый навес с голубой крышей
  const key = ['s_closed', 's_open'].filter((k) => CM[k])[Math.random() < 0.5 ? 0 : 1] || ['s_closed', 's_open'].find((k) => CM[k]);
  if (key) {
    const m = CM[key];
    const sc = 4.6 / m.size.x;                             // длина вдоль тротуара ~4.6 м
    const o = m.scene.clone(true);
    o.scale.setScalar(sc);
    o.position.set(-(m.box.min.x + m.size.x / 2) * sc, -m.box.min.y * sc, -(m.box.min.z + m.size.z / 2) * sc - 0.25);
    g.add(o);
    const top = m.size.y * sc;
    g.add(box(1.6, 0.4, 0.06, new THREE.MeshStandardMaterial({ map: signTex('АЯЛДАМА', '#0f5f8f'), emissive: 0x111111 }), 0, top + 0.25, m.size.z * sc / 2 - 0.3));
  } else {
  const frame = mat('stopFrame', { color: 0x48525e, roughness: 0.5, metalness: 0.5 });
  const glass = mat('stopGlass', { color: 0xaedcef, transparent: true, opacity: 0.35, roughness: 0.1 });
  const roof = mat('stopRoof', { color: 0x14a3c7, roughness: 0.5 });
  g.add(box(4.2, 0.15, 1.6, roof, 0, 2.55, 0));
  for (const x of [-2, 2]) g.add(box(0.08, 2.5, 0.08, frame, x, 1.25, -0.7));
  g.add(box(4, 2.2, 0.05, glass, 0, 1.25, -0.75));
  g.add(box(3, 0.08, 0.45, frame, 0, 0.5, -0.45));
  const sign = box(1.6, 0.4, 0.06, new THREE.MeshStandardMaterial({ map: signTex('АЯЛДАМА', '#0f5f8f'), emissive: 0x111111 }), 0, 2.85, 0.4);
  g.add(sign);
  }
  // Торцевая панель на стойке видна при приближении к остановке.
  const info=canvasTex('busInfo',160,224,(ctx,w,h)=>{
    ctx.fillStyle='#114560'; ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#00a7ae'; ctx.fillRect(0,0,w,50);
    ctx.fillStyle='white'; ctx.textAlign='center'; ctx.font='bold 25px sans-serif';
    ctx.fillText('АЯЛДАМА',80,34,150);
    ctx.fillRect(29,68,102,71); ctx.fillRect(34,138,16,9); ctx.fillRect(110,138,16,9);
    ctx.fillStyle='#114560'; ctx.fillRect(36,80,88,34);
    ctx.fillRect(40,122,14,8); ctx.fillRect(106,122,14,8);
    ctx.fillStyle='#ffe59a'; ctx.font='bold 34px sans-serif'; ctx.fillText('10   12',80,195);
  });
  g.add(box(0.08,2.6,0.08,mat('busPole',{color:0x334558}),2.49,1.3,0));
  g.add(box(0.09,1.12,0.8,mat('busInfo',{map:info,emissiveMap:info,emissive:0x606060}),2.49,2.4,0));
  // ждущие пассажиры: двое-трое у навеса
  const tops = [0xe94f37, 0x3b6bd6, 0x2a9d5c, 0x7b4fc9, 0xf09a2a, 0x2b2f3a, 0xffffff];
  const skin = mat('paxSkin', { color: 0xd9a77e, roughness: 0.7 });
  const legs = mat('paxLegs', { color: 0x2c3a57, roughness: 0.8 });
  const n = 2 + ((Math.random() * 2) | 0);
  for (let i = 0; i < n; i++) {
    const ped = makePed({ anim: 'idle', t: Math.random() * 2 });
    if (ped) {
      ped.position.set(-1.6 + i * 1.3 + Math.random() * 0.3, 0.15, 0.4 + Math.random() * 0.2);
      ped.rotation.y = (Math.random() - 0.5) * 0.8 + (Math.random() < 0.5 ? 0 : 0.6);   // лицом к дороге; кто-то посматривает в сторону
      g.add(ped);
      continue;
    }
    const p = new THREE.Group();
    const c = tops[(Math.random() * tops.length) | 0];
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.5, 4, 8), mat('paxTop' + c, { color: c, roughness: 0.75 }));
    body.position.y = 1.15; body.scale.z = 0.75; p.add(body);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.55, 4, 8), legs); leg.position.y = 0.45; p.add(leg);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), skin); head.position.y = 1.62; p.add(head);
    p.position.set(-1.6 + i * 1.3 + Math.random() * 0.3, 0.15, 0.4 + Math.random() * 0.2);   // под навесом, не на пути курьера
    p.rotation.y = (Math.random() - 0.5) * 0.8;
    p.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    g.add(p);
  }
  return g;
}
