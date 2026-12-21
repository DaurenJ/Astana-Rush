// Астанинская зима: иногда забег выпадает на снегопад — серое небо,
// белые газоны, сугробы у бордюров, заснеженные кроны и падающий снег.
import * as THREE from 'three';
import { CFG } from './config.js';

const N = 1400;
// Текущая погода для модулей, которые читают её внутри onChange (свет неба).
export const weatherState = { rain: false, winter: false, night: false };
export function createWeather(scene) {
  // снежинки — точки в коробке вокруг игрока; мир едет на нас, снег тоже
  const pos = new Float32Array(N * 3), sinPhase = new Float32Array(N), cosPhase = new Float32Array(N);
  const box = { x: 26, y: 16, z0: -70, z1: 8 };
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (Math.random() * 2 - 1) * box.x;
    pos[i * 3 + 1] = Math.random() * box.y;
    pos[i * 3 + 2] = box.z0 + Math.random() * (box.z1 - box.z0);
    const phase = Math.fround(Math.random() * 6.28);
    sinPhase[i] = Math.sin(phase);
    cosPhase[i] = Math.cos(phase);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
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

  // Одна геометрия на весь дождь, без выделений памяти в цикле.
  const drops=new Float32Array(640*6);
  const lines=new THREE.BufferGeometry();
  const points=new THREE.BufferAttribute(drops,3).setUsage(THREE.DynamicDrawUsage);
  lines.setAttribute('position',points);
  const rain=new THREE.LineSegments(lines,new THREE.LineBasicMaterial({
    color:0xb9e6ff,transparent:true,opacity:.36,depthWrite:false
  }));
  rain.visible=false;rain.frustumCulled=false;scene.add(rain);
  const calm=window.matchMedia('(prefers-reduced-motion: reduce)');
  let on = false, night = false, wet=false, time = 0;
  const hooks = [];
  const fire = () => { for (const fn of hooks) fn(on, night, wet); };
  return {
    get rain(){return wet;},
    get winter() { return on; },
    get night() { return night; },
    // кто перекрашивается зимой/ночью: hooks(winter, night)
    onChange(fn) { hooks.push(fn); },
    set(v, n = night, rainOn=false) {
      on = !!v; night = !!n;
      wet=!!rainOn&&!on;
      weatherState.rain=wet; weatherState.winter=on; weatherState.night=night;
      rain.visible=wet;
      rain.material.opacity=night ? .43 : .32;
      flakes.visible = on;
      stars.visible = moon.visible = night && !on && !wet;   // зимой ночью — тучи, без звёзд
      fire();
    },
    update(dt, speed, px, quality=0) {
      if (!on && !wet) return;
      const sparse=calm.matches||quality>=2;
      const count=wet?(sparse?260:640):(sparse?720:N);
      // Осадки неподвижны в мире по X: при смене полосы курьер пробегает
      // сквозь снег и дождь. Коробка частиц только «переносится» за ним краями.
      const left=px-box.x, right=px+box.x;
      if(wet) lines.setDrawRange(0,count*2);
      else geo.setDrawRange(0,count);
      time += dt;
      const dz = speed * dt;
      if (wet) {
        for (let i = 0; i < count; i++) {
          const a=3*i,b=6*i;
          const v=15+i%6;
          let x=pos[a]+dt*1.9,y=pos[a+1]-v*dt,z=pos[a+2]+dz;
          while(x>right)x-=2*box.x; while(x<left)x+=2*box.x;
          if(y<0)y+=box.y;
          if(z>box.z1)z-=box.z1-box.z0;
          drops[b]=pos[a]=x;drops[b+1]=pos[a+1]=y;drops[b+2]=pos[a+2]=z;
          drops[b+3]=x-.045;drops[b+4]=y+v*.022;drops[b+5]=z-speed*.012;
        }
        points.needsUpdate=true;
        return;
      }
      // sin(t + phase) по формуле сложения. Две функции на кадр для всего снега.
      const sx = Math.sin(time*1.3)*dt*.6, cx = Math.cos(time*1.3)*dt*.6;
      for (let i = 0; i < count; i++) {
        let y = pos[i * 3 + 1] - dt * (1.4 + (i % 5) * 0.25);
        let z = pos[i * 3 + 2] + dz;
        let x = pos[i * 3] + sx * cosPhase[i] + cx * sinPhase[i];
        while (x > right) x -= 2 * box.x; while (x < left) x += 2 * box.x;
        pos[i * 3] = x;
        if (y < 0) y += box.y;
        if (z > box.z1) z -= box.z1 - box.z0;
        pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      }
      geo.attributes.position.needsUpdate=true;
    },
  };
}
