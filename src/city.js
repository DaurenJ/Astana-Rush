import { setFacadeNight } from './facadeLights.js';
// Городская застройка в духе Астаны: жилые комплексы с коронами и шпилями,
// стеклянные башни, золотая «зажигалка», дома с бирюзовыми куполами,
// первые этажи с вывесками на казахском; флаги на фонарях, остановки.
import * as THREE from 'three';
import { tile } from './photo.js';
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

// Атлас 4×2 окна: одно и то же окно, но у жильцов разные шторы, жалюзи,
// тюль и отражение неба. Сетка домов не меняется: в facadeMat повтор делится
// на число клеток, поэтому на стене по-прежнему одна клетка = одно окно.
// Варианты заданы по порядку, а не Math.random: не сдвигаем случайность застройки.
const VARIANTS = [0, 1, 5, 2, 3, 0, 4, 6];
function paneVariant(g, [x, y, w, h], v) {
  // отражение неба: светлее сверху; тень откоса — тёмная полоса над стеклом
  const sky = g.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, 'rgba(225,240,255,0.30)'); sky.addColorStop(0.55, 'rgba(225,240,255,0.04)'); sky.addColorStop(1, 'rgba(10,20,30,0.10)');
  g.fillStyle = sky; g.fillRect(x, y, w, h);
  if (v === 1) { g.fillStyle = 'rgba(238,214,176,0.95)'; g.fillRect(x, y, w * 0.3, h); g.fillRect(x + w * 0.7, y, w * 0.3, h); }
  else if (v === 2) { g.fillStyle = 'rgba(242,242,234,0.7)'; for (let k = 0; k < h * 0.7; k += 3) g.fillRect(x, y + k, w, 1.6); }
  else if (v === 3) { g.fillStyle = 'rgba(12,22,34,0.5)'; g.fillRect(x, y, w, h); }
  else if (v === 4) { g.fillStyle = 'rgba(250,244,226,0.58)'; g.fillRect(x, y + h * 0.1, w, h * 0.9); }
  else if (v === 5) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = 'rgba(255,255,255,0.28)';
    g.beginPath(); g.moveTo(x + w * 0.2, y); g.lineTo(x + w * 0.55, y); g.lineTo(x + w * 0.15, y + h); g.lineTo(x - w * 0.2, y + h); g.fill(); g.restore(); }
  else if (v === 6) { g.fillStyle = 'rgba(196,120,96,0.8)'; g.fillRect(x, y, w * 0.36, h); }
  g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(x, y, w, 2);
}
// Глубина окна: тёмное стекло с отражением улицы, тень от откоса сверху и слева, отлив снизу
function glassPane(g, [x, y, w, h]) {
  const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, 'rgba(150,178,205,.42)'); q.addColorStop(.42, 'rgba(60,78,96,.35)'); q.addColorStop(.5, 'rgba(18,24,32,.62)'); q.addColorStop(1, 'rgba(24,30,38,.5)');
  g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = q; g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(x, y, w, 2.5); g.fillRect(x, y, 1.6, h);
  g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x - 3, y + h + 1.2, w + 6, 1.3); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x - 3, y + h + 2.6, w + 6, 2);
  g.restore();
}
// Стена до окон: зерно штукатурки и потёки; для кирпича — фотография кладки в тон стены
function wallGrain(g, w, h, brick) {
  if (brick) tile(g, 'brick', w, h, 32, 32, 'overlay', .7);   // «overlay» сохраняет тон стены: «multiply» делал красный кирпич бордовым
  tile(g, 'asphalt', w, h, 64, 64, 'soft-light', brick ? .3 : .55);
}
const windowAtlas = (key, pane, draw) => {
  const t = canvasTex(key, 512, 256, (g) => {
    g.scale(2, 2);
    for (let i = 0; i < 8; i++) {
      g.save(); g.translate((i % 4) * 64, (i >> 2) * 64);
      draw(g, 64, 64); glassPane(g, pane); paneVariant(g, pane, VARIANTS[i]);
      g.restore();
    }
  });
  t.userData.cells = [4, 2];
  return t;
};
// окна: одна клетка = 1 этаж × 1 окно
const winTex = (frame, glass) => windowAtlas('win' + frame + glass, [12, 14, 40, 36], (g, w, h) => {
  g.fillStyle = frame; g.fillRect(0, 0, w, h);
  wallGrain(g, w, h);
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
let litBase = null, litSource = null;
function litTexture(rx, ry) {
  litBase ||= (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 512;                       // 8×8 окон
    const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512);
    const warm = ['#ffd58a', '#ffe2a8', '#ffc670', '#fff1cf', '#ffb85c'];
    let seed = 913;
    const r = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 8) / 16777216;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      if (r() >= 0.45) continue;
      const X = x * 64 + 17, Y = y * 64 + 13, kind = r();
      // свет из глубины комнаты: ярче внизу у подоконника
      const col = kind < 0.08 ? '#9fc2ff' : warm[(r() * warm.length) | 0];
      const grad = g.createLinearGradient(0, Y, 0, Y + 36);
      grad.addColorStop(0, col + (kind < 0.3 ? '99' : 'cc')); grad.addColorStop(1, col);
      g.fillStyle = grad; g.fillRect(X, Y, 30, 36);
      if (kind > 0.55) { g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(X, Y, 8, 36); g.fillRect(X + 22, Y, 8, 36); }   // шторы
      else if (kind > 0.4) { g.fillStyle = 'rgba(0,0,0,0.45)'; for (let k = 0; k < 18; k += 4) g.fillRect(X, Y + k, 30, 2); }   // жалюзи
      if (r() < 0.25) { g.fillStyle = 'rgba(30,20,10,0.6)'; g.fillRect(X + 4 + r() * 16, Y + 26, 7, 10); }   // цветок на подоконнике
    }
    return c;
  })();
  // Разные сдвиги окон, один общий источник текстуры на GPU.
  const t = (litSource ||= new THREE.CanvasTexture(litBase)).clone();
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
  const [cx, cy] = tex.userData.cells || [1, 1];
  t.repeat.set(rx / cx, ry / cy);
  const m = new THREE.MeshStandardMaterial({ map: t, color, roughness: 0.75, ...extra });
  m.userData.lit = { rx, ry };
  if (nightOn) applyNight(m, true);
  FACADES.push(m);
  return m;
}
let nightOn = false;
function applyNight(m, on) {
  m.userData.lightsOn = on;
  if (on) {
    m.userData.dayE ||= { c: m.emissive.clone(), i: m.emissiveIntensity, map: m.emissiveMap };
    m.emissiveMap = m.userData.litMap ||= litTexture(m.userData.lit.rx, m.userData.lit.ry);
    m.emissive.set(0xffffff); m.emissiveIntensity = 1.8;
  } else if (m.userData.dayE) {
    m.emissiveMap = m.userData.dayE.map; m.emissive.copy(m.userData.dayE.c); m.emissiveIntensity = m.userData.dayE.i;
  }
  m.needsUpdate = true;
}
export function setCityNight(on) {
  setFacadeNight(on);
  for (const m of CM_NIGHT) m.emissive.setScalar(on ? 0.08 : 0);   // лёгкий отсвет стен, окна — в шейдере
  nightOn = on;
  if (retail) retail.emissiveIntensity = on ? 1.3 : 0.18;
  for (const m of PODIUM) m.emissiveIntensity = on ? .8 : .04;
  for (const m of FACADES) if (!!m.userData.lightsOn !== on) applyNight(m, on);
  for (const m of LEDS) { m.emissiveIntensity = on ? 3 : 0; m.color.set(on ? m.userData.led : LED_DAY); }
}
const box = (w, h, d, m, x = 0, y = 0, z = 0) => {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  // торец короче фасада: окон на нём меньше, а не те же самые, сжатые в щели
  const lit = m.userData?.lit;
  if (lit && lit.rx > 3 && w > d * 1.25) {
    const k = Math.max(2, Math.round(lit.rx * d / w)) / lit.rx, uv = b.geometry.attributes.uv, n = b.geometry.attributes.normal;
    for (let i = 0; i < uv.count; i++) if (Math.abs(n.getX(i)) > .5) uv.setX(i, uv.getX(i) * k);
  }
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
function signTex(text, bg) {
  return canvasTex('sign' + text + bg, 256, 64, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = 38; g.font = `900 ${fs}px system-ui, sans-serif`;
    while (g.measureText(text).width > w - 16 && fs > 18) { fs -= 2; g.font = `900 ${fs}px system-ui, sans-serif`; }
    g.fillText(text, w / 2, h / 2 + 2);
  });
}
// ---------- дома проспекта Мәңгілік Ел (по фото) ----------
// фасад: окно в клетке с рамкой; arch — арочное окно (верхний этаж неоклассики)
const stoneWin = (wall, glass, arch = false) => windowAtlas('sw' + wall + glass + arch, arch ? [21, 26, 22, 26] : [21, 12, 22, 40], (g, w, h) => {
  g.fillStyle = wall; g.fillRect(0, 0, w, h); wallGrain(g, w, h);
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
// Один атлас для витрин и двух сторон выносных вывесок.
// В каждой ячейке 512×256 верхняя полоса содержит знак, ниже — витрина.
const STORES = [
  ['КОФЕХАНА', '#114d51', '#ffdf9a', 'coffee'],
  ['ДӘРІХАНА', '#007456', '#f2fff6', 'plus'],
  ['НАУБАЙХАНА', '#8a422b', '#ffdfa2', 'bread'],
  ['ГҮЛДЕР', '#8b3751', '#ffe1da', 'flower'],
  ['КІТАП', '#254676', '#ffe0ab', 'book'],
  ['АЗЫҚ-ТҮЛІК', '#42672c', '#feefb2', 'market'],
  ['АСХАНА', '#9f3625', '#fff1d5', 'bowl'],
  ['ОПТИКА', '#283a50', '#8aebeb', 'glasses'],
  ['ШАЙХАНА', '#0f6b6b', '#ffe3a6', 'bowl'],
  ['ДӘРІХАНА 24', '#b3262e', '#ffffff', 'plus'],
  ['ДҮКЕН 24/7', '#1d4f9c', '#ffe27a', 'market'],
  ['ТАТТІЛЕР', '#a8476c', '#ffe9ee', 'bread'],
  ['ДОНЕР', '#c8531c', '#fff3d6', 'bowl'],
  ['ТІС ДӘРІГЕРІ', '#1a86a8', '#f2fdff', 'plus'],
  ['COFFEE GO', '#3a2a22', '#f4c98a', 'coffee'],
  ['ЖЕТКІЗУ ПУНКТІ', '#5a2d91', '#ffffff', 'book'],
];
function paintShop(c, [name, bg, ink, kind]) {
  const rect = (x,y,w,h,col) => { c.fillStyle=col; c.fillRect(x,y,w,h); };
  const oval = (x,y,w,h,col,angle=0) => {
    c.beginPath(); c.ellipse(x,y,w,h,angle,0,Math.PI*2); c.fillStyle=col; c.fill();
  };
  const steel='#152533', gold='#ffd993';
  function icon(x,y) {
    c.save(); c.translate(x,y);
    if (kind==='plus') {
      rect(-6,-18,12,36,ink); rect(-18,-6,36,12,ink);
    } else if (kind==='flower') {
      for(let i=0;i<6;i++){ c.rotate(Math.PI/3); oval(0,-11,5,8,ink); }
      oval(0,0,5,5,gold);
    } else if(kind==='bread'){
      oval(0,0,21,12,ink,-0.42);
      for(const dx of [-8,0,8]) oval(dx,-4-dx*.4,1.8,6,bg,-.8);
    } else if(kind==='book'){
      for(const dx of [-17,2]) rect(dx,-13,15,26,ink);
      rect(-2,9,4,7,ink);
    } else if(kind==='market'){
      oval(-7,4,9,12,ink); oval(7,4,9,12,ink); oval(4,-13,8,4,ink,-.6);
    } else if(kind==='glasses'){
      rect(-9,-3,18,4,ink);
      for(const dx of [-11,11]){oval(dx,1,10,10,ink);oval(dx,1,6,6,bg);}
    } else {
      if(kind==='coffee'){ oval(13,3,8,8,ink); oval(13,3,5,5,bg); }
      const r=kind==='coffee'?13:18;
      oval(0,0,r,13,ink); rect(-r,-14,r,14,bg); rect(0,-14,r,14,bg);
      rect(-r,-3,2*r,4,ink); rect(-12,14,24,2,ink);
      for(const dx of [-6,1,8]) oval(dx,-11,1.6,5,ink,.32);
    }
    c.restore();
  }
  rect(0,0,512,256,bg); icon(28,28);
  rect(0,54,512,202,steel); rect(5,56,502,50,bg);
  icon(48,80);
  c.font='bold 37px sans-serif'; c.textAlign='center'; c.textBaseline='middle';
  c.fillStyle=ink; c.fillText(name,261,82,345);
  rect(452,79,38,2,ink); rect(462,75,6,10,ink);
  const grad=c.createLinearGradient(0,110,0,245);
  grad.addColorStop(0,'#233749'); grad.addColorStop(.62,'#ac744c'); grad.addColorStop(1,'#413434');
  rect(9,111,494,133,grad);
  for (const x of [52,155,356,459]){
    rect(x,112,2,21,steel); oval(x,135,12,5,gold);
    const glow=c.createRadialGradient(x,140,2,x,140,42);
    glow.addColorStop(0,'#ffeea6b0'); glow.addColorStop(1,'#ffc57600');
    rect(x-42,112,84,70,glow);
    if(['coffee','bowl'].includes(kind)){
      rect(x-32,194,64,5,gold); rect(x-2,199,4,42,steel);
      for(const dx of [-39,23]){rect(x+dx,186,16,31,bg);rect(x+dx+6,217,4,25,steel);}
      rect(x-5,183,10,11,'#fff3ce');
    } else if(kind==='flower'){
      rect(x-14,199,28,36,'#db9272');
      for(let j=-3;j<=3;j++){
        const y=165+Math.abs(j)*7;
        rect(x+j*6,y,4,202-y,'#458457');
        oval(x+j*8,y,10,10,[ink,'#fa8c86','#e84c67'][Math.abs(j)%3]);
      }
    } else {
      for(let row=0;row<3;row++){
        const y=181+row*24;
        rect(x-42,y,84,4,steel);
        for(let j=0;j<7;j++){
          const col=[ink,'#c05a41','#ffbd61','#73a6aa','#ede7ce'][(j+row*3)%5];
          if(kind==='glasses'){
            if(j%3===0){
              rect(x-39+j*11,y-9,13,2,ink);
              for(const offset of [-39,-26]){
                oval(x+offset+j*11,y-8,6,5,ink);
                oval(x+offset+j*11,y-8,4,3,steel);
              }
            }
          } else if(kind==='market'){
            oval(x-34+j*11,y-7,6,7,['#d75430','#90b94e','#f5ae32'][row]);
            rect(x-34+j*11,y-16,3,4,'#506234');
          } else if(kind==='book'){
            rect(x-39+j*11,y-20+(j%3)*2,10,20-(j%3)*2,col);
            rect(x-38+j*11,y-6,8,2,ink);
          } else if(kind==='bread') oval(x-34+j*11,y-6,6,5,gold,-.5);
          else rect(x-39+j*11,y-16+(j%3)*2,9,16-(j%3)*2,col);
        }
      }
    }
  }
  rect(205,111,102,133,'#233c49b0');
  c.save(); c.translate(0,111); c.transform(1,0,-.52,1,0,0);
  for(const x of [100,283,406]){rect(x,0,36,132,'#b3eeff36');rect(x+41,0,9,132,'#dcfaff38');}
  c.restore();
  for(const x of [99,201,253,304,407]) rect(x,110,6,134,steel);
  rect(6,148,499,5,steel); rect(241,188,4,32,gold); rect(267,188,4,32,gold);
  rect(206,243,100,6,'#bbad9a'); rect(9,106,494,3,gold);
}
let retail;
function storePanel(g, id, width, height, x, y, z, side=0) {
  if(!retail){
    const map=canvasTex('retail',1024,2048,c=>{
      STORES.forEach((shop,i)=>{
        c.save(); c.translate((i%2)*512,Math.floor(i/2)*256); paintShop(c,shop); c.restore();
      });
    });
    retail=mat('retail',{map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:nightOn ? 0.88 : 0.18,roughness:.56});
  }
  const geo=new THREE.PlaneGeometry(width,height), uv=geo.attributes.uv;
  for(let i=0;i<uv.count;i++){
    const u=(id%2)*512+3+uv.getX(i)*(side?50:506);
    const v=Math.floor(id/2)*256+(side?3:56)+(1-uv.getY(i))*(side?49:196);
    uv.setXY(i,u/1024,1-v/2048);
  }
  const panel=new THREE.Mesh(geo,retail);
  panel.position.set(x,y,z); panel.rotation.y=side*Math.PI/2;
  g.add(panel);
}
function stores(g,w,z,h,district) {
  const modern=district==='left', count=Math.max(1,Math.round((w-3.6)/9));
  const span=(w-3.6)/count, trim=mat('retailFrame',{color:0x2b3943,roughness:.55});
  const first=Math.floor(Math.random()*STORES.length);
  for(let i=0;i<count;i++){
    const x=-w/2+.35+(i+.5)*span, id=(first+i*3)%STORES.length;
    const width=span-(modern ? 0.32 : 1.12);
    storePanel(g,id,width,h,x,h/2,z+.05);
    g.add(box(width+.11,.12,.81,trim,x,h+.05,z+.36));
    for(const dir of [-1,1]) g.add(box(.12,h,.22,trim,x+dir*width/2,h/2,z+.08));
    // На бегу видна торцевая сторона вывески. По одной на край здания.
    if(i===0 || i===count-1){
      const sx=x+width*.39, sy=h-.38;
      g.add(box(.14,.93,.93,trim,sx,sy,z+.68));
      g.add(box(.11,.13,.38,trim,sx,sy+.27,z+.16));
      for(const side of [-1,1]) storePanel(g,id,.86,.86,sx+side*.078,sy,z+.68,side);
    }
  }
  streetPlate(g,district,w,z+.07);
}
// Боковая стена первого этажа: плитка, витрина, дверь служебного входа, решётка, светильники.
const PODIUM=[];
function podiumMat(wall){
  if(MAT['podium'+wall])return MAT['podium'+wall];
  const base=new THREE.Color(wall),tone=k=>'#'+base.clone().multiplyScalar(k).getHexString();
  const draw=(lit)=>c=>{
    const R=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h);};
    if(lit)R(0,0,512,160,'#000');
    else{
      for(let y=0;y<5;y++)for(let x=-1;x<9;x++){R(x*64+(y%2)*32,y*30,64,30,tone(.94+((x*7+y*5+20)%5)*.04));}
      for(let y=0;y<=5;y++){R(0,y*30,512,1.5,'rgba(0,0,0,.28)');R(0,y*30+1.5,512,1,'rgba(255,255,255,.1)');}
      for(let y=0;y<5;y++)for(let x=0;x<9;x++)R(x*64+(y%2)*32,y*30,1.5,30,'rgba(0,0,0,.24)');
      R(0,144,512,16,'#3a3d40');R(0,143,512,2,'rgba(255,255,255,.16)');R(0,0,512,7,'rgba(0,0,0,.3)');
    }
    // три витрины; четвёртый проём — служебная дверь
    [[44,96],[156,96],[372,96]].forEach(([x,w],k)=>{
      const q=c.createLinearGradient(0,38,0,138);
      if(lit){q.addColorStop(0,'#ffdf9f');q.addColorStop(.5,'#b98d52');q.addColorStop(1,'#4d3820');}
      else{q.addColorStop(0,'#2b4354');q.addColorStop(.5,'#54788c');q.addColorStop(1,'#20303c');R(x-5,33,w+10,109,'#22282d');}
      c.fillStyle=q;c.fillRect(x,38,w,100);
      // полки и товар силуэтом
      for(const y of [78,104,130]){R(x+5,y,w-10,2,lit?'#2a1d10':'rgba(0,0,0,.35)');for(let i=0;i<7;i++){const H=8+((i*5+k*3+y)%4)*3;R(x+9+i*(w-18)/7,y-H,7,H,lit?'#3a2917':'rgba(12,20,26,.4)');}}
      R(x+w/2-1.5,38,3,100,'#22282d');R(x,60,w,2,'#22282d');
      if(!lit){c.fillStyle='rgba(255,255,255,.12)';c.beginPath();c.moveTo(x+12,138);c.lineTo(x+40,38);c.lineTo(x+56,38);c.lineTo(x+28,138);c.fill();}
    });
    if(!lit){R(290,46,42,98,'#23292e');R(294,50,34,92,'#59646c');R(294,50,34,3,'#7b868e');R(320,96,3,12,'#d2d7da');for(let y=122;y<136;y+=4)R(300,y,22,2,'#3c454b');R(482,52,22,16,'#30363b');for(let y=54;y<67;y+=3)R(484,y,18,1.5,'#6c757c');}
    for(const x of [22,268,348])if(lit){const q=c.createRadialGradient(x,34,1,x,44,40);q.addColorStop(0,'#ffe2a6');q.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=q;c.fillRect(x-20,24,40,70);}else R(x-3,26,6,11,'#1d2226');
  };
  const m=mat('podium'+wall,{map:canvasTex('podium'+wall,512,160,draw(false)),emissiveMap:canvasTex('podiumLit',512,160,draw(true)),emissive:0xffffff,emissiveIntensity:nightOn?.8:.04,roughness:.8});
  PODIUM.push(m);return m;
}
// Ящик первого этажа: рисунок только на торцах, на фасаде за витринами — ровная плитка.
function podium(w,h,d,wall){
  const b=box(w,h,d,podiumMat(wall)),uv=b.geometry.attributes.uv,n=b.geometry.attributes.normal;
  for(let i=0;i<uv.count;i++)if(Math.abs(n.getX(i))<.5)uv.setXY(i,.018+uv.getX(i)*.004,.3+uv.getY(i)*.004);
  b.position.y=h/2;return b;
}
function shopFront(g,w,d,h,wall,district='left'){
  g.add(podium(w+.4,h,d+.4,wall));
  const storefrontHeight=Math.min(3.65,h-.16);
  if(h>5){
    const upper=h-storefrontHeight-.32;
    const panes=facadeMat('upper',glassTex('#486478'),Math.round(w/2.2),1);
    g.add(box(w+.44,upper,d+.44,panes,0,h-upper/2-.14));
  }
  stores(g,w,d/2+.2,storefrontHeight,district);
}

// Street-scale interpretations. Each complex shares its stone, trim and glazing.
function streetBlock(name,w,d,wall,cool=false,district='left'){
  const g=new THREE.Group();
  g.name=name;g.userData.architecture=true;
  g.userData.facadeStyle=cool?'cool':'warm';
  shopFront(g,w,d,4.3,wall,district);
  const frame=mat('streetBronze',{color:0x8a6038,metalness:.34,roughness:.46});
  const light=mat('entryLight',{color:0xffefbd,emissive:0xffbd69,emissiveIntensity:.62});
  const z=d/2,x=w/2-1.58;
  g.add(box(w+.6,.28,d+.6,frame,0,4.23),box(3.2,.23,2.3,frame,x,3.34,z+1.1),
    box(2.95,.105,1.95,light,x,3.2,z+1.1));
  for(const s of [-1,1])g.add(box(.13,3.25,.13,frame,x+s*1.38,1.62,z+1.93),
    box(1.19,2.96,.09,mat('entryPane',{color:0x325768,metalness:.24,roughness:.21}),x+s*.63,1.5,z+.28),
    box(.05,.66,.08,light,x+s*.12,1.45,z+.37));
  return g;
}
const limestone=()=>mat('limestone',{color:0xf3ddb5,roughness:.76});
const slate=()=>mat('roofSlate',{color:0x314455,roughness:.64});
// Витраж: 4×4 ячейки. В ячейке два стекла с тонким алюминиевым переплётом, внизу глухая
// полоса перекрытия; стёкла чуть разного тона, кое-где опущены рулонные шторы.
const curtainTex=(tint)=>{
  const t=canvasTex('curtain4'+tint,512,512,c=>{
    let seed=41;const r=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>8)/16777216;
    const base=new THREE.Color(tint),col=(k,mix=0)=>'#'+base.clone().multiplyScalar(k).lerp(new THREE.Color('#5d93b4'),mix).getHexString();
    for(let y=0;y<4;y++)for(let x=0;x<8;x++){
      const X=x*64,Y=y*128,k=.8+r()*.4,q=c.createLinearGradient(X,Y,X+22,Y+96);
      q.addColorStop(0,col(.42*k,.05));q.addColorStop(.55,col(.8*k,.16));q.addColorStop(1,col(.62*k,.1));
      c.fillStyle=q;c.fillRect(X,Y,64,96);
      if(r()<.16){c.fillStyle='rgba(206,214,216,.34)';c.fillRect(X+3,Y+5,58,16+r()*34);}
      c.fillStyle='rgba(0,0,0,.3)';c.fillRect(X,Y,64,5);
      c.fillStyle=col(.34,.04);c.fillRect(X,Y+98,64,30);
      c.fillStyle='rgba(255,255,255,.07)';c.fillRect(X,Y+99,64,3);
      c.fillStyle='#8d9aa3';c.fillRect(X,Y,3,128);c.fillStyle='rgba(0,0,0,.35)';c.fillRect(X+3,Y,2,128);
    }
    for(let y=0;y<4;y++){c.fillStyle='#8d9aa3';c.fillRect(0,y*128+96,512,3);c.fillRect(0,y*128+126,512,2);}
  });
  t.userData.cells=[4,4];return t;
};
function curtain(key,tint,bays,rows){
  return facadeMat(key,curtainTex(tint),bays,rows,0xffffff,{metalness:.1,roughness:.3});
}
// Офисная башня в стекле: скруглённые углы, белые рёбра на всю высоту, техэтаж и корона.
function curvedTower(){
  const tint=pickOf(['#1c7f86','#2a6d99','#31596f']),g=streetBlock('Glass Tower',22,17,'#2c3942',true);
  const floors=pickOf([13,15,17]),h=floors*3.6,q=3.1,seg=5;
  const white=mat('towerFin',{color:0xe4e9ea,roughness:.5}),steel=mat('towerSteel',{color:0x5b6a74,roughness:.5,metalness:.25});
  // стена по скруглённому контуру; развёртка идёт вдоль периметра, поэтому переплёт нигде не тянется
  const wall=(w,d,H,y,m,cap)=>{
    const pts=[];
    for(const [cx,cz,a0] of [[w/2-q,d/2-q,0],[-w/2+q,d/2-q,1],[-w/2+q,-d/2+q,2],[w/2-q,-d/2+q,3]])
      for(let i=0;i<=seg;i++){const a=(a0+i/seg)*Math.PI/2;pts.push([cx+Math.cos(a)*q,cz+Math.sin(a)*q,Math.cos(a),Math.sin(a)]);}
    pts.push(pts[0]);
    const P=[],N=[],U=[],I=[];let run=0,len=0;for(let i=1;i<pts.length;i++)len+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);
    pts.forEach(([x,z,nx,nz],i)=>{if(i)run+=Math.hypot(x-pts[i-1][0],z-pts[i-1][1]);for(const v of [0,1]){P.push(x,y+v*H,z);N.push(nx,0,nz);U.push(run/len,v);}if(i){const b=i*2;I.push(b-2,b-1,b,b,b-1,b+1);}});
    const n=pts.length-1,c=P.length/3;
    if(cap){P.push(0,y+H,0);N.push(0,1,0);U.push(0,0);for(let i=0;i<=n;i++){P.push(pts[i][0],y+H,pts[i][1]);N.push(0,1,0);U.push(0,0);}for(let i=0;i<n;i++)I.push(c,c+2+i,c+1+i);}
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(P,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));geo.setIndex(I);
    g.add(new THREE.Mesh(geo,m));
  };
  wall(21,16,h,4.3,curtain('tower'+tint,tint,20,floors),false);
  for(let f=5;f<floors;f+=5)wall(21.36,16.36,.34,4.3+f*3.6-.4,white,true);
  wall(21.5,16.5,.7,4.3+h,white,true);
  wall(17,12,3.2,5+h,steel,true);wall(17.5,12.5,.3,8.2+h,white,true);
  for(const s of [-1,1]){
    for(const x of [-5.4,-1.8,1.8,5.4])g.add(box(.34,h+1.6,.62,white,x,5.1+h/2,s*8.2));
    for(const z of [-3,0,3])g.add(box(.62,h+1.6,.34,white,s*10.7,5.1+h/2,z));
  }
  g.userData.h=h+9;return g;
}
function emerald(){
  const g=streetBlock('Emerald Quarter',23,17,'#214a51',true);
  // Cantilevered glazed towers with a continuously widening upper profile.
  const edge=mat('emeraldEdge',{color:0xbcdedb,roughness:.41});
  for(const [x,z,h,w,lean] of [[-6.4,3,49,7,-1.2],[4.5,3,64,8.8,1.38],[-1,-5,78,10,-1.65]]){
    const mesh=box(w,h,6.5,curtain('emerald','#007969',4,Math.round(h/3.45)),x,4.3+h/2,z);
    const pos=mesh.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){
      const u=pos.getY(i)/h+.5;
      pos.setX(i,pos.getX(i)*(1+u*.24)+u*lean);
    }
    mesh.geometry.computeVertexNormals();g.add(mesh);
    for(const s of [-1,1]){
      const dx=lean+s*w*.12;
      for(const e of [-1,1]){
        const rib=box(.3,Math.hypot(h,dx),.42,edge,x+s*w/2+dx/2,4.3+h/2,z+e*3.2);
        rib.rotation.z=-Math.atan2(dx,h);g.add(rib);
      }
    }
    for(const u of [.48,.96,1])g.add(box(w*(1+u*.24)+.45,.46,6.9,edge,x+u*lean,4.3+h*u,z));
  }
  g.userData.h=83;return g;
}
function moscow(){
  const g=streetBlock('Moscow',22,15,'#574334',true);
  const cream=limestone(),blue=curtain('moscow','#29619a',3,14);
  for(const s of [-1,1]){
    const x=s*6.9;
    g.add(box(7.8,46,13,blue,x,27.3),box(8.3,.55,13.55,cream,x,50.5));
    g.add(box(.4,47,13.6,cream,x,27.8));
    for(const j of [-1,1])for(const e of [-1,0,1])g.add(box(.4,47,.7,cream,x+j*3.8,27.8,e*6.45));   // стойки, а не глухая стена поверх стекла
    for(const y of [12,25,38])g.add(box(8.3,.46,13.6,cream,x,y));
  }
  g.add(box(6.3,53,13.9,facadeMat('ms',stoneWin('#e6c8a0','#314f65'),3,16),0,30.8));
  for(let i=0;i<4;i++)g.add(box(7-i*1.4,1.4,14-2.8*i,i%2?slate():cream,0,58+i*1.4));
  g.userData.h=63;return g;
}
function paris(){
  const g=streetBlock('Paris Quarter',22,14,'#55413a');
  const cream=limestone(),rail=slate();
  g.add(box(22,16,14,facadeMat('paris',stoneWin('#f6e6cc','#446478'),7,5),0,12.3));
  for(const y of [4.5,10.8,17.2,20.4])g.add(box(22.8,.38,14.9,cream,0,y));
  for(const s of [-1,1]){
    for(const y of [10.95,17.35]){
      for(const dy of [.16,.91])g.add(box(22,.085,.09,rail,0,y+dy,s*7.43));
      for(let j=-26;j<=26;j++)g.add(box(.043,.79,.055,rail,j*.412,y+.52,s*7.43));
    }
  }
  const roof=box(22.55,4.4,14.5,rail,0,22.76);
  const p=roof.geometry.attributes.position;
  for(let i=0;i<p.count;i++)if(p.getY(i)>0)p.setXYZ(i,p.getX(i)*.8,p.getY(i),p.getZ(i)*.6);
  roof.geometry.computeVertexNormals();g.add(roof);
  const dormer=facadeMat('mansard',stoneWin('#efddbf','#344e68',true),1,1);
  for(let x=-9;x<=9;x+=3)g.add(box(1.98,2.33,1.76,dormer,x,21.72,6.51),box(2.1,.16,1.87,cream,x,22.95,6.51));
  g.userData.h=25;return g;
}
function english(){
  const g=streetBlock('English Quarter',22,14,'#55372e');
  const cream=limestone(),brick=facadeMat('eng',brickTex('#a95740'),7,6);
  g.add(box(22,18,14,brick,0,13.3));
  const bay=facadeMat('engBay',stoneWin('#ebd5ab','#244457'),2,6);
  for(const x of [-8,0,8]){
    g.add(box(4.4,18,2.4,bay,x,13.3,6.96));
    const peak=new THREE.Mesh(new THREE.ConeGeometry(3.8,3.65,4),slate());
    peak.rotation.y=Math.PI/4;peak.scale.z=.62;peak.position.set(x,24.1,6.74);g.add(peak);
    for(const y of [4.6,13.3,22.3])g.add(box(4.7,.28,2.56,cream,x,y,6.96));
  }
  g.add(box(22.46,.53,14.45,slate(),0,22.48));
  for(const x of [-5,5])g.add(box(1.3,2.8,1.2,brick,x,23.7,2),box(1.56,.24,1.43,cream,x,25.2,2));
  g.userData.h=26;return g;
}
function modern(district='left'){
  const g=streetBlock('Garden Residences',22,14,'#36434a',true,district);
  const warm=mat('terracotta',{color:0xc3764e,roughness:.73});
  const glass=curtain('garden','#386573',8,9),rail=mat('gardenRail',{color:0x45798a,metalness:.32,roughness:.24});
  g.add(box(22,27,14,glass,0,17.8));
  for(const x of [-3.7,3.7])g.add(box(.53,27.6,14.7,warm,x,18));
  const ends=facadeMat('gardenEnd',stoneWin('#b9714c','#486478'),4,9);
  for(const x of [-10.8,10.8])g.add(box(.53,27.6,14.7,ends,x,18));
  for(let i=0;i<9;i++){
    const y=4.5+i*3,x=i%2?6.95:-6.95;
    g.add(box(22.53,.22,14.46,limestone(),0,y),box(6.61,.21,1.76,limestone(),x,y,7.83),
      box(6.45,.93,.09,rail,x,y+.55,8.64),box(6.6,.09,.13,warm,x,y+1,8.64));
  }
  g.add(box(22.85,.45,14.8,limestone(),0,31.5),box(14,2.5,9,slate(),0,32.95));
  g.userData.h=34.2;return g;
}

// ---------- правый берег: старый город (Акмолинск / Целиноград) ----------
// Советские панельки и кирпичные пятиэтажки, «сталинки» с карнизами,
// разношёрстные застеклённые балконы, кондиционеры, магазины на первых этажах.
// панель: окно 3 м × этаж, швы между плитами
const panelTex = (wall) => windowAtlas('pn' + wall, [19, 17, 26, 28], (g, w, h) => {
  g.fillStyle = wall; g.fillRect(0, 0, w, h); wallGrain(g, w, h);
  g.fillStyle = 'rgba(0,0,0,0.13)'; g.fillRect(0, 62, w, 2); g.fillRect(62, 0, 2, h);   // швы
  g.fillStyle = '#e9e9e4'; g.fillRect(16, 14, 32, 34);
  g.fillStyle = '#5d6f7c'; g.fillRect(19, 17, 26, 28);
  g.fillStyle = '#e9e9e4'; g.fillRect(31, 17, 2, 28); g.fillRect(19, 27, 12, 2);
});
// кирпичная пятиэтажка
const brickTex = (wall) => windowAtlas('br' + wall, [20, 15, 24, 32], (g, w, h) => {
  g.fillStyle = wall; g.fillRect(0, 0, w, h); wallGrain(g, w, h, true);
  g.fillStyle = 'rgba(0,0,0,0.07)';
  for (let y = 0; y < h; y += 5) g.fillRect(0, y, w, 1);
  g.fillStyle = '#f2efe8'; g.fillRect(17, 12, 30, 38);
  g.fillStyle = '#566978'; g.fillRect(20, 15, 24, 32);
  g.fillStyle = '#f2efe8'; g.fillRect(31, 15, 2, 32);
});
// «сталинка»: высокие окна с наличниками
const stalinTex = (wall) => windowAtlas('st' + wall, [18, 9, 28, 44], (g, w, h) => {
  g.fillStyle = wall; g.fillRect(0, 0, w, h); wallGrain(g, w, h);
  g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(14, 4, 36, 52); g.fillRect(10, 2, 44, 5);
  g.fillStyle = '#5e6b74'; g.fillRect(18, 9, 28, 44);
  g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(31, 9, 2, 44); g.fillRect(18, 22, 28, 2);
});
const BALC = [0xe8e6df, 0xd9d4c4, 0xc9cfd6, 0xbfc7b8, 0x9fb3c4, 0xe2cfa8, 0xc8b6a0, 0xf0f0ea];
const balconyTex = () => canvasTex('balconyWall', 512, 256, (g) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) { g.fillStyle = 'rgba(40,46,54,.3)'; g.fillRect(x, 0, 2, 256); g.fillStyle = 'rgba(40,46,54,.07)'; g.fillRect(x + 9, 0, 7, 256); }
  g.fillStyle = 'rgba(30,34,40,.28)'; g.fillRect(0, 0, 256, 12); g.fillRect(0, 238, 256, 18);
  // четыре створки: стекло с отсветом, занавески, белые рамы
  g.fillStyle = '#eef0f0'; g.fillRect(256, 0, 256, 256);
  for (let k = 0; k < 4; k++) {
    const x = 256 + 6 + k * 62.5, q = g.createLinearGradient(x, 0, x + 40, 256); q.addColorStop(0, '#8fa9bd'); q.addColorStop(.45, '#4c6274'); q.addColorStop(1, '#2d3a46');
    g.fillStyle = q; g.fillRect(x, 14, 56, 226);
    if (k % 3 === 0) { g.fillStyle = 'rgba(240,232,214,.55)'; g.fillRect(x + (k ? 30 : 0), 14, 26, 226); }
    g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.moveTo(x + 8, 240); g.lineTo(x + 34, 14); g.lineTo(x + 46, 14); g.lineTo(x + 20, 240); g.fill();
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, 14, 56, 5);
  }
});
// балконы «кто во что горазд» и кондиционеры — главный признак постсоветского двора
function balconies(g, w, d, floors, fh, base, step) {
  // все балконы и кондиционеры дома — одной сеткой с цветами вершин (один вызов отрисовки)
  const parts = [];
  // half: 0 — обшивка из вагонки, 1 — остекление с рамами (левая и правая половины одной картинки)
  const part = (bw, bh, bd, color, x, y, z, half = 0) => {
    const geo = new THREE.BoxGeometry(bw, bh, bd).toNonIndexed();
    geo.translate(x, y, z);
    const c = new THREE.Color(color), n = geo.attributes.position.count, arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    const uv = geo.attributes.uv, nrm = geo.attributes.normal, side = Math.min(1, bd / bw + .02);
    for (let i = 0; i < uv.count; i++) uv.setXY(i, half * .5 + .01 + .48 * uv.getX(i) * (Math.abs(nrm.getX(i)) > .5 ? side : 1), Math.abs(nrm.getY(i)) > .5 ? .03 : .02 + .96 * uv.getY(i));
    parts.push(geo);
  };
  for (let x = -w / 2 + step / 2; x < w / 2 - 1; x += step) {
    if (Math.random() < 0.25) continue;
    for (let f = 1; f < floors; f++) {
      const y = base + f * fh;
      if (Math.random() < 0.55) {
        part(2.6, 1.1, 1.1, pickOf(BALC), x, y + 0.55, d / 2 + 0.55);
        if (Math.random() < 0.6) { part(2.6, 1.3, 1.06, 0xffffff, x, y + 1.72, d / 2 + 0.54, 1); part(2.7, .08, 1.18, 0x8d949b, x, y + 2.4, d / 2 + .58); }
        else part(2.66, .07, 1.16, 0xf4f4f2, x, y + 1.13, d / 2 + .56);
      }
      if (Math.random() < 0.22) part(0.8, 0.5, 0.3, 0xf2f2ef, x + 1.7, y + 1.6, d / 2 + 0.2);
    }
  }
  if (!parts.length) return;
  const geo = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  g.add(new THREE.Mesh(geo, mat('balcVC', { vertexColors: true, roughness: 0.6, map: balconyTex() })));
}
function shopRu(g, w, d, fh) {
  stores(g,w,d/2,Math.min(fh-.25,3.55),'right');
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
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, d * 0.745, 2.4, 4, 1).rotateY(Math.PI / 4), mat('b5r' + roofC, { color: roofC, roughness: 0.8 }));
  roof.scale.set(w / d, 1, 1); roof.position.y = h + 1.2;
  g.add(roof);
  balconies(g, w, d, floors, fh, 0, 7);
  if (Math.random() < 0.7) shopRu(g, w, d, fh);
  g.userData.h = h + 3;
  return g;
}
// Девятиэтажка с муралом на торце: торец бегущий видит лучше всего.
const MURALS = [
  ['#1f8fb5', (c) => {                                          // степь, солнце и юрта
    c.fillStyle = '#ffcf4a'; c.beginPath(); c.arc(128, 170, 62, 0, 7); c.fill(); c.strokeStyle = '#ffcf4a'; c.lineWidth = 9;
    for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; c.beginPath(); c.moveTo(128 + Math.cos(a) * 76, 170 + Math.sin(a) * 76); c.lineTo(128 + Math.cos(a) * 100, 170 + Math.sin(a) * 100); c.stroke(); }
    c.fillStyle = '#57a65a'; c.beginPath(); c.moveTo(0, 370); c.quadraticCurveTo(80, 320, 160, 360); c.quadraticCurveTo(210, 380, 256, 340); c.lineTo(256, 512); c.lineTo(0, 512); c.fill();
    c.fillStyle = '#fbf6e8'; c.fillRect(70, 380, 116, 60); c.beginPath(); c.moveTo(62, 382); c.quadraticCurveTo(128, 296, 194, 382); c.fill(); c.fillStyle = '#b3262e'; c.fillRect(70, 392, 116, 13); c.fillRect(116, 408, 26, 32);
  }],
  ['#f3e4c4', (c) => {                                          // орнамент во всю стену
    const h = (x, y, k, col) => { c.save(); c.translate(x, y); c.scale(k, k); c.strokeStyle = col; c.lineWidth = 7; c.lineCap = 'round'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, 26); c.bezierCurveTo(0, -4, s * 8, -24, s * 25, -20); c.bezierCurveTo(s * 40, -15, s * 34, 7, s * 20, 3); c.stroke(); } c.restore(); };
    for (let j = 0; j < 4; j++) { h(128, 72 + j * 122, 2.1, j % 2 ? '#c0392b' : '#127a8c'); c.fillStyle = '#e0a92e'; c.fillRect(20, 128 + j * 122, 216, 6); }
  }],
  ['#274a7a', (c) => {                                          // Байтерек и ночное небо
    c.fillStyle = '#fff4cf'; for (let i = 0; i < 34; i++) c.fillRect((i * 73) % 250, (i * 47) % 260, 3, 3);
    c.strokeStyle = '#f7f3e8'; c.lineWidth = 9; c.lineCap = 'round'; for (const s of [-34, -12, 12, 34]) { c.beginPath(); c.moveTo(128 + s * .5, 470); c.quadraticCurveTo(128 + s * .2, 330, 128 + s * 1.9, 190); c.stroke(); }
    c.fillStyle = '#ffc62e'; c.beginPath(); c.arc(128, 182, 46, 0, 7); c.fill(); c.fillStyle = '#17705f'; c.fillRect(0, 468, 256, 44);
  }],
];
function mural9() {
  const g = panel9(), i = Math.floor(Math.random() * MURALS.length), [bg, draw] = MURALS[i];
  const map = canvasTex('mural' + i, 256, 512, (c) => { c.fillStyle = bg; c.fillRect(0, 0, 256, 512); draw(c); });
  const m = mat('mural' + i, { map, roughness: .9 });
  const b = new THREE.Box3().setFromObject(g.children[0]), w = b.max.x, d = b.max.z - b.min.z, h = b.max.y;
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(d - .5, h - 1.4), m); p.position.set(s * (w + .06), h / 2 + .3, 0); p.rotation.y = s * Math.PI / 2; g.add(p); }
  return g;
}
// Обычный новый ЖК: двухцветный фасад, лоджии, магазины внизу
function zhk() {
  const g = new THREE.Group(), w = rnd(32, 42), d = 15, floors = 9 + (Math.random() * 6 | 0), fh = 3, base = 4.3, H = floors * fh;
  const [a, b] = pickOf([['#efe3cd', '#a4553a'], ['#e9e6df', '#6f7f8c'], ['#f1e7d3', '#c58b45'], ['#e6ddd0', '#7a4a3a']]);
  g.add(box(w, H, d, facadeMat('zh', stoneWin(a, '#486478'), Math.round(w / 3), floors), 0, base + H / 2));
  g.add(podium(w + .4, base, d + .4, b));
  const n = Math.max(2, Math.round(w / 12)), dark = facadeMat('zhd', stoneWin(b, '#5b7f93'), 2, floors + 1);
  for (let i = 0; i < n; i++) g.add(box(5.4, H + 1.6, d + 1.3, dark, -w / 2 + (i + .5) * w / n, base + (H + 1.6) / 2));   // тёмные выступы делят дом на секции
  g.add(box(w + .8, .6, d + .8, mat('zhr', { color: 0x5a6066, roughness: .9 }), 0, base + H + .3));
  stores(g, w, d / 2 + .7, 3.65, 'left');
  g.userData.h = base + H + 2;
  return g;
}
// «сталинка» 4–5 этажей: тёплый цвет, карнизы, высокий первый этаж с магазинами
function stalinka() {
  const g = new THREE.Group();
  const w = rnd(30, 42), d = rnd(14, 16), floors = (rnd(4, 6) | 0), fh = 3.4, base = 4.2, h = base + floors * fh;
  const wall = pickOf(['#e8c9a0', '#f0d9b5', '#e2b98f', '#eedfc4', '#d9a98a']);
  g.add(box(w, floors * fh, d, facadeMat('sk', stalinTex(wall), Math.round(w / 3.2), floors), 0, base + floors * fh / 2));
  g.add(podium(w, base, d, '#' + new THREE.Color(wall).multiplyScalar(0.8).getHexString()));
  const corn = mat('skc', { color: 0xf6f1e6, roughness: 0.7 });
  for (const y of [base, h]) g.add(box(w + 1.2, 0.7, d + 1.2, corn, 0, y));
  g.add(box(w * 0.22, 3, 1, corn, 0, h + 1.5, d / 2 - 0.5));                      // фронтон
  shopRu(g, w, d, base);
  g.userData.h = h + 3;
  return g;
}
// Стилизованный «Триумф Астаны». Силуэт вписан в один участок улицы.
export function makeTriumph(){
  const g=new THREE.Group();
  g.name='Triumph Astana';g.userData.facadeStyle='warm';
  const stone=mat('trStone',{color:0xf6ddba,roughness:.84});
  const copper=mat('trCopper',{color:0x966139,roughness:.43,metalness:.24});
  const tile=canvasTex('trBay',128,192,c=>{
    c.fillStyle='#e7c79e';c.fillRect(0,0,128,192);
    for(let y=0;y<192;y+=24){c.fillStyle='#cba984';c.fillRect(0,y,128,1);}
    c.fillStyle='#96704b';c.fillRect(13,0,102,192);
    c.fillStyle='#213b46';c.fillRect(18,0,92,192);
    const sky=c.createLinearGradient(0,0,32,157);
    for(const [p,v] of [[0,'#142d38'],[.26,'#447683'],[.7,'#8fc1c9'],[1,'#356573']])sky.addColorStop(p,v);
    c.fillStyle=sky;c.fillRect(23,6,82,146);
    c.fillStyle='#182f3c';c.fillRect(61,4,6,150);c.fillRect(20,43,88,6);
    c.fillStyle='#e5ba7b';c.fillRect(19,157,90,3);c.fillRect(19,188,90,2);
    for(let x=29;x<105;x+=23){
      c.strokeStyle='#c99a5c';c.lineWidth=2;c.beginPath();c.moveTo(x,164);c.lineTo(x+9,174);c.lineTo(x,184);c.lineTo(x-9,174);c.closePath();c.stroke();
    }
  });
  const arcade=canvasTex('trArcade',192,256,c=>{
    c.fillStyle='#d7ae80';c.fillRect(0,0,192,256);
    c.beginPath();c.arc(96,106,77,Math.PI,2*Math.PI);
    c.lineTo(173,256);c.lineTo(19,256);c.closePath();
    c.strokeStyle='#ffe5b9';c.lineWidth=18;c.stroke();c.clip();
    const glow=c.createLinearGradient(0,42,0,256);
    glow.addColorStop(0,'#36291d');glow.addColorStop(.74,'#ffc875');glow.addColorStop(1,'#825533');
    c.fillStyle=glow;c.fillRect(0,0,192,256);
    c.strokeStyle='#3e3025';c.lineWidth=8;c.stroke();
    c.fillStyle='#38291b';for(const x of [46,94,142])c.fillRect(x,0,6,256);
    for(const y of [105,225])c.fillRect(0,y,192,7);
  });
  const storefront=mat('trShops',{map:arcade,emissiveMap:arcade,emissive:0xffc17c,emissiveIntensity:.48});
  for(const face of [-1,1])for(let i=-3;i<=3;i++)
    g.add(box(3.4,4.6,2,storefront,i*3.4,2.3,face*6));
  g.add(box(23.78,4.6,10.08,stone,0,2.3));
  function tier(w,d,y,rows,bays){
    const h=rows*3.25,top=y+h;
    g.add(box(w,h,d,facadeMat('tr',tile,bays,rows),0,y+h/2));
    g.add(box(w+.66,.42,d+.68,stone,0,top),box(w+.46,.14,d+.48,copper,0,top-.37));
    for(const side of [-1,1]){
      for(let i=0;i<=bays;i++){
        const a=(i/bays-.5);
        g.add(box(.32,h,.44,stone,a*w,y+h/2,side*d/2),
          box(.4,h,.28,stone,side*w/2,y+h/2,a*d));
      }
    }
    return top;
  }
  function needle(x,y,z,h){
    const spire=new THREE.Mesh(new THREE.ConeGeometry(h*.091,h,8),copper);
    spire.position.set(x,y+h/2,z);g.add(spire);
  }
  g.add(box(24.3,.42,14.55,stone,0,4.6));
  let y=tier(23.8,14,4.62,4,10);
  for(const side of [-1,1])for(const end of [-1,1]){
    const x=side*10.52,z=end*5.75;
    g.add(box(3.18,1.1,3.15,stone,x,y+.55,z),box(2.65,.85,2.65,copper,x,y+1.52,z),
      box(1.68,.76,1.68,stone,x,y+2.32,z));needle(x,y+2.7,z,3.4);
  }
  y=tier(15,10,y+.2,2,6);
  y=tier(10,8,y+.2,5,4);
  y=tier(6,5.8,y+.2,2,3);
  for(let j=0;j<4;j++)g.add(box(5.4-j,.94,5.4-j,j%2?stone:copper,0,y+.62+j*.94));
  needle(0,y+3.8,0,9);
  g.userData.h=y+12.8;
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
      // ночью светятся только окна: маску стекла строит шейдер фасада (facadeLights.js)
      o.material.userData.meshyWindows = true;
      o.material.emissiveMap = o.material.map;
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
const lOrnament = () => meshyBuilding('lornament', 44, 58, 30) || moscow();
const lGlass = curvedTower;
const rPanel = () => meshyBuilding('rpanel', 26, 29, 46) || panel9();
const rBrick = () => meshyBuilding('rbrick', 16, 18, 44) || brick5();

// «Грация»: наружная дуга с жилыми этажами над торговой галереей.
export function makeGracia(){
  const g=new THREE.Group();
  const stone=mat('graciaStone',{color:0xffefd4,roughness:.78});
  const bronze=mat('graciaBronze',{color:0xbf824b,metalness:.34,roughness:.46});
  const base=mat('graciaBase',{color:0x344653,roughness:.54});
  const glass=mat('graciaRail',{color:0x428995,roughness:.23,metalness:.24});
  const windows=canvasTex('graciaWindows',128,128,c=>{
    const sky=c.createLinearGradient(0,0,0,128);
    for(const [t,color] of [[0,'#183849'],[.32,'#608fa4'],[.6,'#b6d7df'],[1,'#28495d']])sky.addColorStop(t,color);
    c.fillStyle='#253847';c.fillRect(0,0,128,128);
    c.fillStyle=sky;c.fillRect(6,7,116,114);
    c.fillStyle='#fdf1d65c';c.fillRect(8,8,20,109);c.fillRect(100,8,20,109);
    c.fillStyle='#294253';c.fillRect(60,6,7,116);c.fillRect(5,31,117,5);
    c.fillStyle='#ffffff32';c.transform(1,0,-.4,1,0,0);c.fillRect(93,7,14,110);
  });
  const facade=facadeMat('gracia',windows,18,12,0xffffff,{roughness:.31});
  const flank=facadeMat('graciaEnd',windows,4,12);
  const radius=31, arc=1.57, floors=12, floor=3.08, podium=4.6;
  const height=podium+floors*floor;
  // Радиальное сечение. Каждая лента имеет верх, низ и закрытые торцы.
  function band(a,b,inner,outer,y,h,material,steps=36){
    const geo=new THREE.BoxGeometry(1,h,1,steps,1,1);
    const p=geo.attributes.position;
    for(let i=0;i<p.count;i++){
      const angle=a+(p.getX(i)+.5)*(b-a);
      const r=radius+inner+(p.getZ(i)+.5)*(outer-inner);
      p.setXYZ(i,r*Math.sin(angle),p.getY(i)+y+h/2,r*Math.cos(angle)-radius);
    }
    geo.computeVertexNormals();
    g.add(new THREE.Mesh(geo,material));
  }
  const edge=arc/2;
  const ribbon=(inner,outer,y,h,m)=>band(-edge,edge,inner,outer,y,h,m);
  ribbon(-11,-.16,0,height,base);
  ribbon(-.22,0,podium,floors*floor,facade);
  for(const s of [-1,1]){
    const a=s*edge;
    const wing=new THREE.Group();
    wing.rotation.y=a;
    wing.position.set(25.5*Math.sin(a),0,25.5*Math.cos(a)-radius);
    wing.add(box(.12,height-podium,10.6,flank,0,(height+podium)/2,0));
    for(const z of [-5.28,-2.65,0,2.65,5.28])wing.add(box(.44,height,.42,stone,0,height/2,z));
    g.add(wing);
  }
  for(let i=0;i<=18;i++){
    const a=arc*(i/18-.5),thick=i%3===0;
    const pier=box(thick?.61:.19,height-podium,thick?.57:.23,thick?stone:bronze,
      radius*Math.sin(a),(height+podium)/2,radius*Math.cos(a)-radius);
    pier.rotation.y=a;g.add(pier);
  }
  for(let i=0;i<floors;i++){
    const y=podium+i*floor;
    ribbon(-.4,.35,y,.42,stone);
    // Три выступающие лоджии на каждом этаже.
    for(const mid of [-.52,0,.52]){
      const half=mid===0?.151:.12;
      const section=(inner,outer,dy,h,m)=>band(mid-half,mid+half,inner,outer,y+dy,h,m,8);
      section(-.18,1.24,0,.29,stone);
      section(1.08,1.16,.29,.87,glass);
      section(1.05,1.22,1.16,.078,bronze);
      for(const s of [-1,1])band(mid+s*half-.004,mid+s*half+.004,0,1.14,y+.28,.9,glass,1);
    }
  }
  ribbon(-11,.7,height,.68,stone);
  ribbon(-.12,.74,height+.4,.12,LEDS[1]);
  ribbon(-10,-1,height+.68,1.48,base);
  ribbon(-.32,1.35,4.14,.41,bronze);
  ribbon(1.29,1.39,4.15,.085,LEDS[1]);
  const shops=[4,2,0,3,7,1,2];
  for(let i=-3;i<=3;i++){
    const a=i*arc/7;
    const bay=new THREE.Group();
    bay.rotation.y=a;bay.position.set(radius*Math.sin(a),0,radius*Math.cos(a)-radius);
    storePanel(bay,shops[i+3],6.32,3.78,0,2.08,0);
    for(const s of [-1,1])bay.add(box(.34,4.15,.64,stone,s*3.28,2.075,-.12));
    g.add(bay);
  }
  const logo=canvasTex('graciaEntry',512,96,c=>{
    c.fillStyle='#193848';c.fillRect(0,0,512,96);c.fillStyle='#ffdc93';
    c.font='bold 62px serif';c.textAlign='center';c.fillText('Г Р А Ц И Я',256,70);
  });
  const title=mat('graciaSign',{map:logo,emissiveMap:logo,emissive:0xc5ad8a});
  // На подъезде первым виден ближний торец. Дублируем название над витриной.
  const end=new THREE.Group();
  end.rotation.y=edge;end.position.set(25.5*Math.sin(edge),0,25.5*Math.cos(edge)-radius);
  end.add(box(.29,1.19,6.44,title,0,3.85,0));
  for(const z of [-2.32,2.32])storePanel(end,0,4.5,3.05,.07,1.69,z,0);
  for(const panel of end.children.slice(1))panel.rotation.y=Math.PI/2;
  g.add(end);
  g.add(box(7.1,.21,2.56,base,0,3.44,1),box(6.88,1.14,.18,title,0,3.92,2.24));
  for(const x of [-3.16,3.16])g.add(box(.23,3.5,.23,bronze,x,1.75,1.95));
  return g;
}

const ARCHETYPES = {
  right: [[rPanel, 6], [rBrick, 6], [panel9, 1], [mural9, 3], [brick5, 1], [stalinka, 3], [modern, 1]],
  left: [[lOrnament, 6], [lGlass, 5], [paris, 2], [english, 2], [modern, 2], [zhk, 6]],
};
// district: 'left' — новая Астана (Мәңгілік Ел), 'right' — старый город
export const featuredBlocks=[emerald,moscow,paris,english,modern];
export function makeBuilding(district = 'left') {
  const A = ARCHETYPES[district];
  let t = Math.random() * A.reduce((a, [, w]) => a + w, 0);
  let g = null, coolStyle = false;
  for (const [f, w] of A) if ((t -= w) <= 0) { coolStyle = [lGlass, emerald, moscow, modern].includes(f); g = f===modern ? modern(district) : f(); break; }
  g ||= modern(district);
  g.userData.facadeStyle = district === 'left' && coolStyle ? 'cool' : 'warm';
  if (!g.userData.architecture && !g.userData.noBake && Math.random() < 0.7) addLed(g);   // у домов из Meshy своя форма — контур не ставим
  return g;
}
// ночная подсветка Астаны: светодиодный контур по краю крыши и по углам здания.
// Днём — светлый кант, ночью светится (бирюзовый, золотой, белый, сиреневый).
const LED_COLORS = [0x3fd8ff, 0xffc845, 0x9a7dff, 0x3fd8ff, 0xffc845, 0xff5ac8, 0xffffff];
// днём контур — матовый серый металл, а не белые «каркасные» линии
const LED_DAY = 0xa3aab2;
const LEDS = LED_COLORS.map((c) => { const m = new THREE.MeshStandardMaterial({ color: LED_DAY, emissive: c, emissiveIntensity: 0, roughness: 0.5 }); m.userData.led = c; return m; });
function addLed(g) {
  // Контур — по основному объёму дома, а не по габаритам всей группы:
  // иначе кольцо висит над крышей (лифтовые будки, кровля), а рёбра — в воздухе.
  let b = null, best = 0;
  for (const o of g.children) {
    if (!o.isMesh) continue;
    const box = new THREE.Box3().setFromObject(o), sz = box.getSize(new THREE.Vector3());
    const v = sz.x * sz.y * sz.z;
    if (v > best) { best = v; b = box; }
  }
  if (!b) return;
  const w = b.max.x - b.min.x, d = b.max.z - b.min.z, h = b.max.y - b.min.y;
  if (h < 8) return;
  const m = LEDS[(Math.random() * LEDS.length) | 0], k = 0.28, cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, y = b.max.y - 0.3;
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

// Тёплый павильон и открытая площадка под общей крышей.
// Локальная ось +Z направлена к бордюру, открытый торец встречает игрока.
export function makeBusStop(side=1) {
  const g=new THREE.Group();
  const graphite=mat('shelterGraphite',{color:0x293545,metalness:.34,roughness:.47});
  const steel=mat('shelterSteel',{color:0x526171,metalness:.48,roughness:.38});
  const copper=mat('shelterCopper',{color:0xd18a55,metalness:.38,roughness:.38});
  const wood=mat('shelterSeat',{color:0xb57042,roughness:.81});
  const light=mat('shelterLed',{color:0xfff1db,emissive:0xffe6c2,emissiveIntensity:.88});
  const reflection=canvasTex('shelterSky',128,256,(c,w,h)=>{
    const grad=c.createLinearGradient(0,0,0,h);
    for(const [v,col] of [[0,'#568499'],[.4,'#b7d8e1'],[.58,'#72939d'],[1,'#2c4859']])grad.addColorStop(v,col);
    c.fillStyle=grad;c.fillRect(0,0,w,h);
    c.fillStyle='#ffffff40';c.transform(1,0,-.34,1,0,0);
    c.fillRect(87,0,17,h);c.fillRect(108,0,4,h);
  });
  const glass=mat('shelterGlass',{map:reflection,side:THREE.DoubleSide,transparent:true,
    opacity:.43,depthWrite:false,roughness:.19});
  function block(w,h,d,m,x,y,z){g.add(box(w,h,d,m,x*side,y+.15,z));}
  function panel(w,h,m,x,y,z,end=0){
    const plane=new THREE.Mesh(new THREE.PlaneGeometry(w,h),m);
    plane.position.set(x*side,y+.15,z);
    plane.rotation.y=end*side*Math.PI/2;
    g.add(plane);
  }
  // Фасад выступает к дороге на 92 см. До оси бега остаётся 83 см.
  block(10.6,.16,2.26,graphite,0,2.72,-.19);
  block(10.62,.145,.09,copper,0,2.74,.93);
  block(5.75,.54,2.2,graphite,-2.415,3.07,-.19);
  block(.17,.56,2.22,graphite,5.21,3.08,-.19);
  block(.09,.145,2.25,copper,5.28,2.74,-.19);
  block(.22,2.65,2.16,graphite,-5.15,1.325,-.2);
  block(.15,2.68,.13,copper,-5.13,1.34,.91);
  block(.16,2.65,1.15,graphite,.39,1.325,-.72);
  for(let i=0;i<14;i++)block(.035,.022,1.91,light,-4.85+i*.75,2.633,-.18);
  for(const x of [-5,-3.65,-2.3,-.95,.4,2,3.6,5.2]){
    block(.065,2.64,.07,steel,x,1.32,-1.23);
    if(x!==2 && x!==3.6)block(.065,2.64,.07,steel,x,1.32,.81);
  }
  for(const [a,b] of [[-5,-3.65],[-3.65,-2.3],[-2.3,-.95],[-.95,.4],[.4,2],[2,3.6],[3.6,5.2]]){
    panel(b-a,2.58,glass,(a+b)/2,1.34,-1.23);
    if(b<=-.95)panel(b-a,2.58,glass,(a+b)/2,1.34,.81);
  }
  block(4.1,.09,.085,steel,-2.975,.05,.81);
  block(4.1,.036,.02,steel,-2.975,1.05,.825);
  block(.035,.44,.06,steel,-1.05,1.05,.862);
  panel(2.04,2.56,glass,5.2,1.35,-.21,1);
  block(.07,.075,2.1,steel,5.2,.1,-.21);
  for(const x of [-2.36,2.78]){
    block(4.26,.42,.43,graphite,x,.22,-.98);
    for(let i=0;i<3;i++)block(4.34,.065,.15,wood,x,.47,-1.15+i*.165);
    for(const offset of [-1.07,0,1.07])block(.019,.41,.015,steel,x+offset,.22,-.76);
  }
  const scroll=canvasTex('shelterScroll',256,512,(c,w,h)=>{
    const q=c.createLinearGradient(0,0,w,h);q.addColorStop(0,'#1d7f93');q.addColorStop(.5,'#2f9bac');q.addColorStop(1,'#146577');
    c.fillStyle=q;c.fillRect(0,0,w,h);c.strokeStyle='#f3bd3a';c.lineCap='round';c.lineWidth=17;
    for(let i=0;i<4;i++)for(const s of [-1,1]){
      const y=64+i*128,x=w/2;c.beginPath();c.moveTo(x,y+62);c.bezierCurveTo(x+s*4,y+18,x+s*70,y+26,x+s*82,y-14);
      c.bezierCurveTo(x+s*88,y-46,x+s*44,y-54,x+s*38,y-24);c.bezierCurveTo(x+s*36,y-6,x+s*58,y-6,x+s*58,y-18);c.stroke();
      c.beginPath();c.moveTo(x,y+62);c.bezierCurveTo(x+s*2,y+20,x+s*22,y-30,x,y-64);c.stroke();
    }
    c.strokeStyle='#ffffff55';c.lineWidth=4;c.strokeRect(6,6,w-12,h-12);
  });
  const ornament=mat('shelterOrnament',{map:scroll,emissiveMap:scroll,emissive:0x3a3a3a,roughness:.4,side:THREE.DoubleSide});
  panel(1.3,2.5,ornament,5.245,1.35,-.5,1);
  panel(1.32,2.52,ornament,-4.32,1.34,-1.215);
  panel(1.32,2.52,ornament,2.8,1.34,-1.215);
  const name=canvasTex('shelterName',512,112,(c,w,h)=>{
    c.fillStyle='#263345';c.fillRect(0,0,w,h);
    c.strokeStyle=c.fillStyle='#f2f6ff';c.lineWidth=5;
    c.beginPath();c.arc(62,56,41,0,Math.PI*2);c.stroke();
    c.beginPath();c.arc(62,48,17,Math.PI*.83,Math.PI*2.17);c.lineTo(62,82);c.closePath();c.fill();
    c.fillStyle='#263345';c.beginPath();c.arc(62,48,7,0,Math.PI*2);c.fill();
    c.fillStyle='#f2f6ff';c.font='bold 41px sans-serif';c.fillText('АСТАНА САЯБАҒЫ',122,71,365);
  });
  const title=mat('shelterTitle',{map:name,emissiveMap:name,emissive:0x858585});
  panel(2.18,.49,title,5.302,3.08,-.19,1);
  panel(2.3,.5,title,-2.42,3.07,.917);
  const routes=canvasTex('shelterRoutes',256,448,(c,w,h)=>{
    c.fillStyle='#202d3e';c.fillRect(0,0,w,h);
    c.fillStyle='white';c.font='bold 23px sans-serif';c.fillText('АЯЛДАМА',20,36);
    const colors=['#f7a24c','#4ad4d0','#e36a85'];
    for(let i=0;i<3;i++){
      const y=77+i*58;
      c.strokeStyle=colors[i];c.lineWidth=6;c.beginPath();c.moveTo(18,y);
      c.lineTo(75,y);c.lineTo(145,224-i*62);c.lineTo(235,224-i*62);c.stroke();
      c.fillStyle='white';
      for(const x of [30,65,165,202,228]){
        c.beginPath();c.arc(x,x<100?y:224-i*62,5,0,2*Math.PI);c.fill();
      }
      c.fillStyle=colors[i];c.fillRect(16,264+i*55,62,40);
      c.fillStyle='#182736';c.font='bold 29px sans-serif';c.fillText(['10','12','21'][i],30,295+i*55);
      c.fillStyle='white';c.font='20px sans-serif';c.fillText(['Вокзал','Орталық','Есіл'][i],94,292+i*55);
    }
  });
  block(.064,1.63,.94,graphite,5.21,1.78,-.71);
  panel(.9,1.58,mat('shelterMap',{map:routes,emissiveMap:routes,emissive:0x777777}),5.248,1.78,-.71,1);
  // Стойка у бордюра, урна у павильона. Линия бега проходит между ними (z=1.75).
  const silver=mat('stopAluminium',{color:0xc2c9ce,metalness:.42,roughness:.39});
  const charcoal=mat('stopBin',{color:0x15191f,roughness:.52});
  function cylinder(x,y,z,top,bottom,h,m){
    const item=new THREE.Mesh(new THREE.CylinderGeometry(top,bottom,h,24),m);
    item.position.set(side*x,y+.15,z);
    g.add(item);
  }
  const poleX=6.65, poleZ=2.49;
  cylinder(poleX,1.49,poleZ,.041,.046,2.98,silver);
  cylinder(poleX,.048,poleZ,.068,.084,.096,steel);
  const signMap=canvasTex('stopBusPictogram',256,384,c=>{
    function rect(x,y,w,h,r,color){
      c.fillStyle=color;c.beginPath();
      if(c.roundRect)c.roundRect(x,y,w,h,r);
      else c.rect(x,y,w,h);
      c.fill();
    }
    const ink='#101820',white='#f8fbff';
    rect(0,0,256,384,16,'#c5cdd4');
    rect(7,7,242,370,11,'#00499c');
    rect(26,58,204,204,6,white);
    c.fillStyle=ink;c.beginPath();c.moveTo(40,188);c.lineTo(40,151);
    c.lineTo(61,110);c.lineTo(201,110);c.lineTo(216,143);
    c.lineTo(216,188);c.closePath();c.fill();
    c.fillStyle=white;c.beginPath();c.moveTo(50,148);c.lineTo(65,119);
    c.lineTo(77,119);c.lineTo(77,148);c.fill();
    for(let i=0;i<3;i++)rect(85+38*i,119,31,29,4,white);
    for(const x of [74,181])for(const [r,color] of [[21,white],[17,ink],[8,white]]){
      c.fillStyle=color;c.beginPath();c.arc(x,190,r,0,Math.PI*2);c.fill();
    }
  });
  const signFace=mat('stopBusFace',{map:signMap,alphaTest:.5,emissiveMap:signMap,emissive:0x888888});
  const timetable=canvasTex('stopTimes',200,232,c=>{
    c.fillStyle='#fafcff';c.fillRect(0,0,200,232);
    c.fillStyle='#134685';c.fillRect(5,5,190,40);
    c.fillStyle='#fff';c.font='bold 22px sans-serif';c.textAlign='center';c.fillText('АЯЛДАМА',100,33);
    for(const [i,line] of ['10','12','21'].entries()){
      const y=54+i*58;
      c.fillStyle='#165398';c.fillRect(8,y,48,44);
      c.fillStyle='white';c.font='bold 30px sans-serif';c.fillText(line,32,y+33);
      c.fillStyle='#233653';c.font='bold 17px sans-serif';c.fillText(['Вокзал','Орталық','Есіл'][i],124,y+17);
      c.font='15px sans-serif';c.fillText('06:00 – 23:00',124,y+38);
      c.fillStyle='#94aec5';c.fillRect(8,y+49,184,2);
    }
  });
  const timeFace=mat('stopTimeFace',{map:timetable,emissiveMap:timetable,emissive:0x555555});
  block(.075,1.04,.68,silver,poleX,2.83,poleZ);
  block(.068,.58,.5,steel,poleX,1.94,poleZ);
  for(const end of [-1,1]){
    panel(.72,1.08,signFace,poleX+end*.043,2.83,poleZ,end);
    panel(.46,.54,timeFace,poleX+end*.039,1.94,poleZ,end);
  }
  // Вертикальные ламели, открытая горловина и приподнятый козырёк.
  const binX=6.06, binZ=.68;
  cylinder(binX,.41,binZ,.19,.19,.82,charcoal);
  cylinder(binX,.038,binZ,.218,.218,.076,steel);
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8;
    const slat=box(.052,.758,.034,charcoal,side*binX+.202*Math.sin(a),.585,binZ+.202*Math.cos(a));
    slat.rotation.y=a;g.add(slat);
  }
  cylinder(binX,.816,binZ,.218,.218,.036,silver);
  cylinder(binX,.836,binZ,.163,.163,.008,charcoal);
  for(const s of [-1,1])block(.035,.19,.054,silver,binX+s*.18,.924,binZ);
  cylinder(binX,1.025,binZ,.199,.237,.044,silver);
  cylinder(binX,1.05,binZ,.15,.202,.012,steel);
  // ждущие пассажиры: двое-трое у навеса
  const tops = [0xe94f37, 0x3b6bd6, 0x2a9d5c, 0x7b4fc9, 0xf09a2a, 0x2b2f3a, 0xffffff];
  const skin = mat('paxSkin', { color: 0xd9a77e, roughness: 0.7 });
  const legs = mat('paxLegs', { color: 0x2c3a57, roughness: 0.8 });
  const n = 2 + ((Math.random() * 2) | 0);
  for (let i = 0; i < n; i++) {
    const px=side*[2.75,-.36,-2.65][i], pz=i===0?.34:.05;
    const kind=i===1 ? (side>0?'schoolboy':'schoolgirl') : undefined;
    const ped = makePed({ kind, anim: i===0?'walk':'idle', t: Math.random()*2 });
    if (ped) {
      if(i===0)ped.userData.paceStop=Math.random()*6;
      ped.position.set(px, .15, pz);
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
    p.position.set(px, .15, pz);   // под навесом, не на пути курьера
    p.rotation.y = (Math.random() - 0.5) * 0.8;
    p.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    g.add(p);
  }
  return g;
}
