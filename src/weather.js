// Астанинская зима: иногда забег выпадает на снегопад — серое небо,
// белые газоны, сугробы у бордюров, заснеженные кроны и падающий снег.
import * as THREE from 'three';
import { CFG } from './config.js';

const N = 1400;
export function createWeather(scene) {
  // снежинки — точки в коробке вокруг игрока; мир едет на нас, снег тоже
  const pos = new Float32Array(N * 3), drift = new Float32Array(N);
  const box = { x: 26, y: 16, z0: -70, z1: 8 };
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (Math.random() * 2 - 1) * box.x;
    pos[i * 3 + 1] = Math.random() * box.y;
    pos[i * 3 + 2] = box.z0 + Math.random() * (box.z1 - box.z0);
    drift[i] = Math.random() * 6.28;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dot = document.createElement('canvas');
  dot.width = dot.height = 32;
  const g = dot.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  const flakes = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.16, map: new THREE.CanvasTexture(dot), transparent: true, depthWrite: false, fog: false }));
  flakes.visible = false;
  flakes.frustumCulled = false;
  scene.add(flakes);

  // ночное небо: звёзды и луна (без тумана)
  const starPos = new Float32Array(900 * 3);
  for (let i = 0; i < 900; i++) {
    const a = Math.random() * Math.PI * 2, e = 0.12 + Math.random() * 1.3, r = 420;
    starPos[i * 3] = Math.cos(a) * Math.cos(e) * r; starPos[i * 3 + 1] = Math.sin(e) * r; starPos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r - 150;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 1.6, color: 0xffffff, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85 }));
  stars.visible = false;
  scene.add(stars);
  const moonC = document.createElement('canvas'); moonC.width = moonC.height = 128;
  { const g = moonC.getContext('2d'); const gr = g.createRadialGradient(64, 64, 20, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,250,230,1)'); gr.addColorStop(0.45, 'rgba(255,248,220,1)'); gr.addColorStop(0.5, 'rgba(255,245,210,0.35)'); gr.addColorStop(1, 'rgba(255,245,210,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(moonC), fog: false, depthWrite: false }));
  moon.scale.setScalar(70); moon.position.set(-140, 170, -380); moon.visible = false;
  scene.add(moon);

  let on = false, night = false, time = 0;
  const hooks = [];
  const fire = () => { for (const fn of hooks) fn(on, night); };
  return {
    get winter() { return on; },
    get night() { return night; },
    // кто перекрашивается зимой/ночью: hooks(winter, night)
    onChange(fn) { hooks.push(fn); },
    set(v, n = night) {
      on = !!v; night = !!n;
      flakes.visible = on;
      stars.visible = moon.visible = night && !on;   // зимой ночью — тучи, без звёзд
      fire();
    },
    update(dt, speed, px) {
      if (!on) return;
      time += dt;
      flakes.position.x = px * 0.9;
      for (let i = 0; i < N; i++) {
        let y = pos[i * 3 + 1] - dt * (1.4 + (i % 5) * 0.25);
        let z = pos[i * 3 + 2] + dt * speed;
        pos[i * 3] += Math.sin(time * 1.3 + drift[i]) * dt * 0.6;
        if (y < 0) y += box.y;
        if (z > box.z1) z -= box.z1 - box.z0;
        pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}
