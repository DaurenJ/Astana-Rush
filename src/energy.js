// NOMAD ENERGY / ҚЫМЫЗ — предметы высокого прыжка, общий эффект вокруг курьера.
// Здесь только вид: предмет на дороге, «выпил» банку, электрические искры вокруг героя,
// вспышка при подборе и молния при высоком прыжке. Сама механика — в player.js (st.energy) и main.js.
import * as THREE from 'three';
import { frame } from './extrasState.js';

let canTex = null;
function tex() {
  if (!canTex) {
    canTex = new THREE.TextureLoader().load('assets/nomad_energy.webp');
    canTex.colorSpace = THREE.SRGBColorSpace;
  }
  return canTex;
}
// мягкое пятно и зигзаг молнии — рисуем на canvas
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const glowTex = canvasTex(64, 64, (x) => {
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
});
const boltTex = canvasTex(32, 128, (x, w, h) => {
  x.lineCap = 'round'; x.lineJoin = 'round';
  const pts = [[16, 2], [8, 34], [20, 52], [9, 84], [22, 100], [14, 126]];
  for (const [lw, col] of [[9, 'rgba(255,255,255,0.35)'], [3.5, '#ffffff']]) {
    x.strokeStyle = col; x.lineWidth = lw; x.beginPath();
    pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke();
  }
});
// Лёгкая общая текстура национальной пиалы: молоко, бирюзовая керамика,
// золотой орнамент и крупная надпись. Без загрузки новых изображений.
let bowlTex = null;
function kumysTex() {
  if (bowlTex) return bowlTex;
  bowlTex = canvasTex(256, 256, (c) => {
    c.lineJoin = 'round'; c.lineCap = 'round';
    const gold = '#e9bf66', ink = '#123b45';
    const ellipse = (x,y,rx,ry,fill,stroke,width=2) => {
      c.beginPath(); c.ellipse(x,y,rx,ry,0,0,Math.PI*2);
      c.fillStyle=fill;c.fill();
      if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
    };
    // Подставка и объёмная стенка пиалы.
    ellipse(128,196,59,13,'#064752',ink,4);
    const glaze=c.createLinearGradient(21,95,226,194);
    glaze.addColorStop(0,'#126c79');glaze.addColorStop(.4,'#22a8a8');glaze.addColorStop(.72,'#087687');glaze.addColorStop(1,'#064653');
    c.beginPath();c.moveTo(20,96);c.bezierCurveTo(25,153,62,195,128,198);
    c.bezierCurveTo(194,195,231,153,236,96);c.closePath();
    c.fillStyle=glaze;c.fill();c.strokeStyle=ink;c.lineWidth=5;c.stroke();
    // Золотая линия и стилизованные завитки кошкар-мүйіз.
    c.beginPath();c.moveTo(41,143);c.quadraticCurveTo(128,181,215,143);
    c.strokeStyle=gold;c.lineWidth=3;c.stroke();
    for(const x of [61,195]){
      c.save();c.translate(x,150);c.scale(x<128?1:-1,1);
      c.beginPath();c.moveTo(-15,-11);c.bezierCurveTo(-3,-26,17,-18,12,-6);
      c.bezierCurveTo(9,4,-4,2,-3,-6);c.bezierCurveTo(-2,-12,6,-9,5,-5);
      c.strokeStyle=gold;c.lineWidth=3.2;c.stroke();c.restore();
    }
    ellipse(128,94,109,36,'#b4ece6',ink,5);
    ellipse(128,94,99,29,'#e8e4d2',gold,3);
    const milk=c.createLinearGradient(0,70,0,115);
    milk.addColorStop(0,'#fffffa');milk.addColorStop(1,'#f3e8cc');
    ellipse(128,95,93,24,milk,'#d9d1ba',1.5);
    for(const [x,y,r] of [[75,95,2.4],[96,82,1.8],[155,101,2.5],[182,92,1.5],[144,85,1.6]])
      ellipse(x,y,r,r*.58,'#fff','#eae0c9',.8);
    // Читаемая этикетка под краем чаши.
    c.fillStyle='#fff5d8';c.strokeStyle=ink;c.lineWidth=3;
    c.font='900 24px system-ui, sans-serif';c.textAlign='center';c.textBaseline='middle';
    c.strokeText('ҚЫМЫЗ',128,146);c.fillText('ҚЫМЫЗ',128,146);
    c.font='700 15px system-ui,sans-serif';c.strokeText('КУМЫС',128,165);c.fillText('КУМЫС',128,165);
  });
  return bowlTex;
}
const add = (map, color, opacity = 1) => new THREE.SpriteMaterial({ map, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
const CYAN = 0x4fe3ff, GOLD = 0xffd23f;

// ---------- предмет на дороге ----------
export function makeEnergyPickup() {
  const g = new THREE.Group(), spin = new THREE.Group();
  const halo = new THREE.Sprite(add(glowTex, CYAN, 0.55)); halo.scale.setScalar(2.1);
  const can = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(), transparent: true, alphaTest: 0.05 }));
  can.scale.set(1.08, 1.3, 1);
  spin.add(halo, can);
  g.add(spin);
  g.userData.spin = spin;
  return g;
}

// Та же лёгкая спрайтовая структура, что у NOMAD ENERGY.
export function makeKumysPickup() {
  const g = new THREE.Group(), spin = new THREE.Group();
  const halo = new THREE.Sprite(add(glowTex, GOLD, .48)); halo.scale.setScalar(2.0);
  const cup = new THREE.Sprite(new THREE.SpriteMaterial({map:kumysTex(),transparent:true,alphaTest:.05}));
  cup.scale.set(1.65,1.65,1);
  spin.add(halo,cup);g.add(spin);g.userData.spin=spin;
  return g;
}

// ---------- эффекты вокруг героя ----------
export function createEnergyFx(scene) {
  // Готовим маленькую текстуру на экране загрузки, а не во время забега.
  kumysTex();
  const root = new THREE.Group();
  scene.add(root);
  const aura = new THREE.Sprite(add(glowTex, CYAN, 0.0)); aura.scale.set(1.6, 2.4, 1); aura.position.y = 1.0;
  root.add(aura);
  const sparks = Array.from({ length: 9 }, (_, i) => {
    const s = new THREE.Sprite(add(boltTex, i % 3 === 2 ? GOLD : CYAN, 0));
    s.scale.set(0.12, 0.42, 1);
    s.userData = { a: Math.random() * 6.28, h: 0.3 + Math.random() * 1.5, r: 0.38 + Math.random() * 0.2, t: Math.random() };
    root.add(s);
    return s;
  });
  const flash = new THREE.Sprite(add(glowTex, 0xcff8ff, 0)); flash.position.y = 1.1; root.add(flash);
  const drink = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(), transparent: true, alphaTest: 0.05, opacity: 0 }));
  drink.scale.set(0.38, 0.46, 1); root.add(drink);
  const bolt = new THREE.Sprite(add(boltTex, CYAN, 0)); root.add(bolt);
  const bolt2 = new THREE.Sprite(add(boltTex, GOLD, 0)); root.add(bolt2);
  let flashT = 9, drinkT = 9, boltT = 9, time = 0;

  return {
    // Показываем именно подобранный напиток; у баурсака только вспышка.
    pickup(kind = 'energy', drinkMap) {
      flashT = 0;
      if (kind === 'baursak') { drinkT = 9; drink.material.opacity = 0; return; }
      drinkT = 0;
      drink.material.map = kind === 'kumys' ? (drinkMap || kumysTex()) : tex();
      drink.scale.set(kind === 'kumys' ? .58 : .38, kind === 'kumys' ? .58 : .46, 1);
    },
    // оттолкнулся высоким прыжком: молния от земли
    jump(groundY) { boltT = 0; bolt.userData.g = groundY; },
    reset() { flashT = drinkT = boltT = 9; aura.material.opacity = 0; for (const s of sparks) s.material.opacity = 0; flash.material.opacity = drink.material.opacity = bolt.material.opacity = bolt2.material.opacity = 0; },
    update(dt, hero, energy, st) {
      time += dt;
      root.position.set(hero.position.x, hero.position.y, hero.position.z);
      root.rotation.y = hero.rotation.y;
      const on = energy > 0;
      // последние 2 с — заметно мигает: эффект вот-вот кончится
      const blink = energy > 0 && energy < 2 ? (Math.sin(time * (energy < 1 ? 30 : 18)) > 0 ? 1 : 0.15) : 1;
      const fade = on ? Math.min(1, energy / 0.4) * blink : 0;
      // свечение вокруг героя: мерцает, последние секунды — реже
      aura.material.opacity = on ? (0.22 + 0.1 * Math.sin(time * 23)) * fade : 0;
      for (const s of sparks) {
        const u = s.userData;
        u.t += dt * (2.5 + Math.random());
        const vis = on && (Math.sin(u.t * 9) > 0.3);
        s.material.opacity = vis ? 0.95 * fade : 0;
        if (Math.random() < dt * 6) { u.a = Math.random() * 6.28; u.h = 0.25 + Math.random() * 1.6; }
        s.position.set(Math.cos(u.a) * u.r, u.h, Math.sin(u.a) * u.r * 0.6);
        s.material.rotation = Math.sin(u.t * 3) * 0.8;
      }
      // вспышка при подборе
      flashT += dt;
      const f = Math.max(0, 1 - flashT / 0.35);
      flash.material.opacity = f * 0.9; flash.scale.setScalar(1 + (1 - f) * 2.6);
      // глоток: банка подлетает ко рту и опрокидывается
      drinkT += dt;
      if (drinkT < 0.75) {
        const k = Math.min(1, drinkT / 0.25), tilt = Math.min(1, Math.max(0, (drinkT - 0.2) / 0.35));
        drink.material.opacity = drinkT > 0.6 ? (0.75 - drinkT) / 0.15 : 1;
        drink.position.set(0.32 - 0.12 * k, 1.05 + 0.6 * k, 0.25);
        drink.material.rotation = 0.3 + tilt * 1.9;
      } else drink.material.opacity = 0;
      // молния при высоком прыжке
      boltT += dt;
      const b = Math.max(0, 1 - boltT / 0.28);
      const h = Math.max(0.6, hero.position.y - (bolt.userData.g || 0));
      for (const [s, dx] of [[bolt, -0.15], [bolt2, 0.18]]) {
        s.material.opacity = b * (Math.random() < 0.8 ? 1 : 0.3);
        s.scale.set(0.35, h + 0.6, 1);
        s.position.set(dx, -h / 2 + 0.3, 0.1);
      }
    },
  };
}
