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

  let on = false, time = 0;
  const hooks = [];
  return {
    get winter() { return on; },
    // кто перекрашивается зимой: hooks(on)
    onChange(fn) { hooks.push(fn); },
    set(v) {
      on = !!v;
      flakes.visible = on;
      for (const fn of hooks) fn(on);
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
