// RUSH ENERGY — банка энергетика (assets/nomad_energy.webp): 6 секунд очень высокого прыжка.
// Здесь только вид: предмет на дороге, «выпил» банку, электрические искры вокруг героя,
// вспышка при подборе и молния при высоком прыжке. Сама механика — в player.js (st.energy) и main.js.
import * as THREE from 'three';

let canTex = null;
function tex() {
  if (!canTex) {
    canTex=canvasTex(128,192,(x)=>{
      const grad=x.createLinearGradient(20,0,108,0);grad.addColorStop(0,'#08435a');grad.addColorStop(.4,'#20bee8');grad.addColorStop(1,'#073d62');
      x.fillStyle=grad;x.fillRect(20,20,88,150);x.fillStyle='#8da9b3';x.fillRect(20,18,88,9);x.fillRect(20,166,88,9);
      x.fillStyle='#e9faff';x.font='bold 22px sans-serif';x.textAlign='center';x.fillText('RUSH',64,62);x.font='bold 13px sans-serif';x.fillText('ENERGY',64,80);
      x.fillStyle='#ffe13d';x.beginPath();for(const [i,p] of [[0,[68,86]],[1,[45,123]],[2,[60,123]],[3,[51,155]],[4,[86,110]],[5,[69,110]]])i?x.lineTo(...p):x.moveTo(...p);x.closePath();x.fill();
    });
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

// ---------- эффекты вокруг героя ----------
export function createEnergyFx(scene) {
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
    // взял банку: вспышка и «глоток»
    pickup() { flashT = 0; drinkT = 0; },
    // оттолкнулся высоким прыжком: молния от земли
    jump(groundY) { boltT = 0; bolt.userData.g = groundY; },
    reset() { flashT = drinkT = boltT = 9; aura.material.opacity = 0; for (const s of sparks) s.material.opacity = 0; flash.material.opacity = drink.material.opacity = bolt.material.opacity = bolt2.material.opacity = 0; },
    update(dt, hero, energy) {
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
