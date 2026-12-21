import { setFacadeNight } from './facadeLights.js';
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
let litBase = null, litSource = null;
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
  t.repeat.set(rx, ry);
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
    m.emissive.set(0xffffff); m.emissiveIntensity = 1.35;
  } else if (m.userData.dayE) {
    m.emissiveMap = m.userData.dayE.map; m.emissive.copy(m.userData.dayE.c); m.emissiveIntensity = m.userData.dayE.i;
  }
  m.needsUpdate = true;
}
export function setCityNight(on) {
  setFacadeNight(on);
  for (const m of CM_NIGHT) m.emissive.setScalar(on ? 0.16 : 0);
  nightOn = on;
  if (retail) retail.emissiveIntensity = on ? 0.88 : 0.18;
  for (const m of FACADES) if (!!m.userData.lightsOn !== on) applyNight(m, on);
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
function signTex(text, bg) {
  return canvasTex('sign' + text + bg, 256, 64, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = 38; g.font = `900 ${fs}px system-ui, sans-serif`;
    while (g.measureText(text).width > w - 16 && fs > 18) { fs -= 2; g.font = `900 ${fs}px system-ui, sans-serif`; }
    g.fillText(text, w / 2, h / 2 + 2);
  });
}
function midRise(district) {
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
  shopFront(g,w,d,fh,'#707882',district);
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
    const map=canvasTex('retail',1024,1024,c=>{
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
    uv.setXY(i,u/1024,1-v/1024);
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
function shopFront(g,w,d,h,wall,district='left'){
  g.add(box(w+.4,h,d+.4,mat('plinth'+wall,{color:wall}),0,h/2));
  const storefrontHeight=Math.min(3.65,h-.16);
  if(h>5){
    const upper=h-storefrontHeight-.32;
    const panes=facadeMat('upper',glassTex('#486478'),Math.round(w/2.2),1);
    g.add(box(w+.44,upper,d+.44,panes,0,h-upper/2-.14));
  }
  stores(g,w,d/2+.2,storefrontHeight,district);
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
// разношёрстные застеклённые балконы, кондиционеры, магазины на первых этажах.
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
  right: [[rPanel, 6], [rBrick, 6], [panel9, 1], [brick5, 1], [stalinka, 3], [midRise, 1]],
  left: [[lOrnament, 6], [lGlass, 5], [blueBandTower, 1], [neoClassical, 3], [greenDomeTower, 2], [tealOffice, 1], [midRise, 1]],
};
// district: 'left' — новая Астана (Мәңгілік Ел), 'right' — старый город
export function makeBuilding(district = 'left') {
  const A = ARCHETYPES[district];
  let t = Math.random() * A.reduce((a, [, w]) => a + w, 0);
  let g = null, coolStyle = false;
  for (const [f, w] of A) if ((t -= w) <= 0) { coolStyle = [lGlass, tealOffice, blueBandTower, midRise].includes(f); g = f===midRise ? midRise(district) : f(); break; }
  g ||= midRise(district);
  g.userData.facadeStyle = district === 'left' && coolStyle ? 'cool' : 'warm';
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
