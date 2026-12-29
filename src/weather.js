// Астанинская зима: иногда забег выпадает на снегопад — серое небо,
// белые газоны, сугробы у бордюров, заснеженные кроны и падающий снег.
import * as THREE from 'three';
import { CFG } from './config.js';
import { frame, param, rnd, toast } from './extrasState.js';
import { lang } from './i18n.js';

const N = 1400;
// Свой генератор для частиц: не сдвигает Math.random игры (трафик, препятствия).
let fxSeed = 977;
const fxRandom = () => ((fxSeed = (Math.imul(fxSeed, 1664525) + 1013904223) >>> 0) >>> 8) / 16777216;
// Размер точки из атрибута aSize (множитель к size материала). Одна программа, без лишних проходов.
function sizedPoints(shader) {
  shader.vertexShader = 'attribute float aSize;\n' + shader.vertexShader.replace('gl_PointSize = size;', 'gl_PointSize = size * aSize;');
}
// Середина между «бьёт в глаза» и «снега не видно». Обычный снегопад: хлопья видны уже в 4–8 м
// от камеры, над курьером чуть прозрачнее. В буран (uStorm 0…1) снег подлетает почти вплотную.
const stormUniform = { value: 0 };
function softSnow(shader) {
  sizedPoints(shader);
  shader.uniforms.uStorm = stormUniform;
  shader.vertexShader = 'uniform float uStorm;\nvarying float vSnow;\n' + shader.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>
    float sd = -mvPosition.z;
    vec2 sc = gl_Position.xy / max(gl_Position.w, 0.001);
    float edge = smoothstep(0.25, 0.95, length(sc * vec2(1.0, 0.75)));
    float near = smoothstep(mix(2.8, 1.2, uStorm), mix(7.0, 3.4, uStorm), sd);
    vSnow = near * mix(mix(mix(0.7, 0.78, uStorm), 1.0, edge), 1.0, smoothstep(12.0, 28.0, sd));
    gl_PointSize = vSnow < 0.02 ? 0.0 : min(gl_PointSize, scale * mix(0.021, 0.04, uStorm));`);
  shader.fragmentShader = 'varying float vSnow;\n' + shader.fragmentShader.replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'if (vSnow < 0.02) discard;\n\tvec4 diffuseColor = vec4( diffuse, opacity * vSnow );');
}
// Текущая погода для модулей, которые читают её внутри onChange (свет неба).
// season: spring | summer | autumn | winter — независимо от времени суток.
export const weatherState = { rain: false, winter: false, night: false, season: 'summer' };
export function createWeather(scene) {
  // снежинки — точки в коробке вокруг игрока; мир едет на нас, снег тоже
  const pos = new Float32Array(N * 3), sinPhase = new Float32Array(N), cosPhase = new Float32Array(N);
  // Объём осадков — видимая часть улицы перед камерой (раньше половина частиц была вне кадра)
  const box = { x: 13, y: 14, z0: -62, z1: 3.5 };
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
  // Разные снежинки: мелкая крупа, обычные и редкие крупные хлопья. Средний размер прежний.
  const flakeSize = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const r = fxRandom();
    flakeSize[i] = r < 0.62 ? 0.55 + r * 0.6 : r < 0.94 ? 1.15 + (r - 0.62) * 1.4 : 1.9 + (r - 0.94) * 8;
  }
  geo.setAttribute('aSize', new THREE.BufferAttribute(flakeSize, 1));
  const dot = document.createElement('canvas');
  dot.width = dot.height = 32;
  const g = dot.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  const flakeMat = new THREE.PointsMaterial({ size: 0.2, map: new THREE.CanvasTexture(dot), transparent: true, depthWrite: false, fog: false });
  flakeMat.onBeforeCompile = softSnow;
  const flakes = new THREE.Points(geo, flakeMat);
  flakes.visible = false;
  flakes.frustumCulled = false;
  scene.add(flakes);

  // Ближний снег бурана: отдельная горсть хлопьев прямо перед камерой, вне бурана не рисуется.
  const CLOSE = 230, nearBox = { x: 5, y0: .4, y1: 7.4, z0: -7, z1: 3.4 }, nearPos = new Float32Array(CLOSE * 3), nearSize = new Float32Array(CLOSE);
  for (let i = 0; i < CLOSE; i++) {
    nearPos[i * 3] = (fxRandom() * 2 - 1) * nearBox.x; nearPos[i * 3 + 1] = nearBox.y0 + fxRandom() * (nearBox.y1 - nearBox.y0); nearPos[i * 3 + 2] = nearBox.z0 + fxRandom() * (nearBox.z1 - nearBox.z0);
    nearSize[i] = .55 + fxRandom() * .9;
  }
  const nearGeo = new THREE.BufferGeometry();
  nearGeo.setAttribute('position', new THREE.BufferAttribute(nearPos, 3).setUsage(THREE.DynamicDrawUsage));
  nearGeo.setAttribute('aSize', new THREE.BufferAttribute(nearSize, 1));
  const nearMat = new THREE.PointsMaterial({ size: .15, map: flakeMat.map, transparent: true, depthWrite: false, fog: false });
  nearMat.onBeforeCompile = softSnow;
  const nearFlakes = new THREE.Points(nearGeo, nearMat);
  nearFlakes.visible = false; nearFlakes.frustumCulled = false; scene.add(nearFlakes);
  function driveNear(dt, dz, px, live) {
    nearFlakes.visible = storm.k > .02;
    if (!nearFlakes.visible) return;
    nearMat.opacity = storm.k * .9; nearGeo.setDrawRange(0, live);
    const w = nearBox.x * 2, h = nearBox.y1 - nearBox.y0, l = nearBox.z1 - nearBox.z0;
    for (let i = 0; i < live; i++) {
      let x = nearPos[i * 3] - dt * (9 + (i % 6) * 1.3), y = nearPos[i * 3 + 1] - dt * (2.4 + (i % 5) * .5), z = nearPos[i * 3 + 2] + dz * .6;
      while (x < px - nearBox.x) x += w; while (x > px + nearBox.x) x -= w;
      if (y < nearBox.y0) y += h; if (z > nearBox.z1) z -= l;
      nearPos[i * 3] = x; nearPos[i * 3 + 1] = y; nearPos[i * 3 + 2] = z;
    }
    nearGeo.attributes.position.needsUpdate = true;
  }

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
  // Брызги от капель на асфальте вокруг курьера: короткое кольцо, которое
  // расширяется и гаснет. Аддитивно: погасшая брызга — чёрная и невидима.
  const SPLASH=120;
  const splashPos=new Float32Array(SPLASH*3), splashCol=new Float32Array(SPLASH*3);
  const splashSize=new Float32Array(SPLASH), splashAge=new Float32Array(SPLASH);
  for(let i=0;i<SPLASH;i++) splashAge[i]=fxRandom();
  const splashGeo=new THREE.BufferGeometry();
  splashGeo.setAttribute('position',new THREE.BufferAttribute(splashPos,3).setUsage(THREE.DynamicDrawUsage));
  splashGeo.setAttribute('color',new THREE.BufferAttribute(splashCol,3).setUsage(THREE.DynamicDrawUsage));
  splashGeo.setAttribute('aSize',new THREE.BufferAttribute(splashSize,1).setUsage(THREE.DynamicDrawUsage));
  const ringC=document.createElement('canvas'); ringC.width=ringC.height=64;
  { const g=ringC.getContext('2d');
    g.strokeStyle='rgba(255,255,255,0.9)'; g.lineWidth=3;
    g.save(); g.translate(32,40); g.scale(1,0.42); g.beginPath(); g.arc(0,0,24,0,7); g.restore(); g.stroke();
    g.fillStyle='#fff';
    for(const [x,y,r] of [[32,14,2.6],[20,20,1.8],[45,19,2],[27,8,1.4],[39,9,1.5]]){ g.beginPath(); g.arc(x,y,r,0,7); g.fill(); } }
  const splashMat=new THREE.PointsMaterial({size:0.5,map:new THREE.CanvasTexture(ringC),vertexColors:true,
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
  splashMat.onBeforeCompile=sizedPoints;
  const splashes=new THREE.Points(splashGeo,splashMat);
  splashes.visible=false; splashes.frustumCulled=false; scene.add(splashes);
  function spawnSplash(i,px){
    splashPos[i*3]=px+(fxRandom()*2-1)*7.5;
    splashPos[i*3+1]=0.05;
    splashPos[i*3+2]=-1-fxRandom()*fxRandom()*26;   // гуще у камеры
  }
  for(let i=0;i<SPLASH;i++) spawnSplash(i,0);
  // ---------- буран ----------
  // Раз за одну-две минуты зимнего забега: ~17 с метели. Даль закрывает белая пелена,
  // снег летит боком. Ближняя дорога видна всегда: не меньше 75 м и не меньше 4 с бега.
  // storm.k (0…1) доступен снаружи как weather.blizzard — для плотности препятствий и звука.
  const STORM=17, storm={k:0,t:-1,wait:0,near:0,far:0,color:new THREE.Color(),was:new THREE.Color()};
  const veil=new THREE.Mesh(new THREE.PlaneGeometry(700,420),
    new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,fog:false,depthWrite:false,toneMapped:false}));
  veil.visible=false; veil.renderOrder=-50; veil.position.set(0,60,-80); scene.add(veil);
  function endStorm(){
    if(storm.k>0&&scene.fog){ scene.fog.near=storm.near; scene.fog.far=storm.far; scene.fog.color.copy(storm.was); }
    storm.k=0; storm.t=-1; veil.visible=nearFlakes.visible=false; flakeMat.size=.2; stormUniform.value=0;
  }
  function updateStorm(dt,speed,px){
    if(speed<2)dt=0;                               // в меню и на остановке буран не начинается
    if(storm.t<0){
      storm.wait-=dt;
      if(storm.wait>0||!scene.fog||!dt)return;
      storm.t=0; storm.near=scene.fog.near; storm.far=scene.fog.far; storm.was.copy(scene.fog.color);
      storm.color.copy(storm.was).lerp(new THREE.Color(night?0x59688a:0xe9f0f6),.75);
      toast(lang==='en'?'Blizzard! Watch the road':'Боран! Буран, смотри на дорогу','',true);
    }
    storm.t+=dt;
    if(storm.t>=STORM){ endStorm(); storm.wait=rnd(70,130); return; }
    const u=Math.min(1,storm.t/2.6,(STORM-storm.t)/3.2), k=storm.k=u*u*(3-2*u);
    const far=Math.max(75,speed*4);
    scene.fog.far=storm.far+(far-storm.far)*k; scene.fog.near=storm.near+(16-storm.near)*k;
    scene.fog.color.copy(storm.was).lerp(storm.color,k);
    // пелена закрывает небо и здания без тумана; стоит там, где туман уже сплошной
    veil.visible=true; veil.position.x=px; veil.position.z=-scene.fog.far*1.03;
    veil.material.color.copy(scene.fog.color); veil.material.opacity=k*.96;
    flakeMat.size=.2+.09*k; stormUniform.value=k;
  }
  const calm=window.matchMedia('(prefers-reduced-motion: reduce)');
  let on = false, night = false, wet=false, time = 0;
  const hooks = [];
  const fire = () => { for (const fn of hooks) fn(on, night, wet); };
  return {
    get rain(){return wet;},
    get winter() { return on; },
    get season() { return weatherState.season; },
    get blizzard() { return storm.k; },
    get night() { return night; },
    // кто перекрашивается зимой/ночью: hooks(winter, night)
    onChange(fn) { hooks.push(fn); },
    set(v, n = night, rainOn=false, season='summer') {
      endStorm(); storm.wait=param('buran')?2:rnd(35,65);
      on = !!v; night = !!n;
      wet=!!rainOn&&!on;
      weatherState.rain=wet; weatherState.winter=on; weatherState.night=night; weatherState.season=on?'winter':season==='winter'?'summer':season;
      rain.visible=splashes.visible=wet;
      rain.material.opacity=night ? .43 : .32;
      flakes.visible = on;
      stars.visible = moon.visible = night && !on && !wet;   // зимой ночью — тучи, без звёзд
      fire();
    },
    update(dt, speed, px, quality=0) {
      frame.dt=dt; frame.speed=speed;
      if (!on && !wet) return;
      if (on) updateStorm(dt,speed,px);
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
        // брызги: возраст 0→1 за ~0.3 с, кольцо растёт и гаснет; мир едет навстречу
        const live=sparse?60:SPLASH, glow=night?0.55:0.34;
        splashGeo.setDrawRange(0,live);
        for(let i=0;i<live;i++){
          let age=splashAge[i]+dt*(3+(i%5)*0.4);
          if(age>=1){ age-=1; spawnSplash(i,px); }
          splashAge[i]=age;
          splashPos[i*3+2]+=dz;
          splashSize[i]=0.35+age*0.9;
          const f=(1-age)*(1-age)*glow;
          splashCol[i*3]=f*0.85; splashCol[i*3+1]=f*0.93; splashCol[i*3+2]=f;
        }
        splashGeo.attributes.position.needsUpdate=true;
        splashGeo.attributes.color.needsUpdate=true;
        splashGeo.attributes.aSize.needsUpdate=true;
        return;
      }
      driveNear(dt,dz,px,sparse?110:CLOSE);
      // sin(t + phase) по формуле сложения. Две функции на кадр для всего снега.
      const blow=storm.k*dt*15, fall=1+storm.k*1.6;     // метель сносит снег вбок и быстрее вниз
      const sx = Math.sin(time*1.3)*dt*.6, cx = Math.cos(time*1.3)*dt*.6;
      for (let i = 0; i < count; i++) {
        let y = pos[i * 3 + 1] - dt * (1.4 + (i % 5) * 0.25) * fall;
        let z = pos[i * 3 + 2] + dz * .5;            // снег плывёт навстречу мягче, чем едет дорога
        let x = pos[i * 3] + sx * cosPhase[i] + cx * sinPhase[i] - blow * (0.7 + (i % 7) * 0.1);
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
