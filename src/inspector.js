// Инспектор: видит, что курьер бежит по проезжей части, свистит, машет «стоп»
// и выходит на дорогу в его полосу. Поймал — забирает время (−8 с), курьер спотыкается.
// Уйти можно: сменить полосу, перепрыгнуть его или бежать по тротуару (там можно).
// Основная модель — police.glb. Резервная — курьер в форме инспектора,
// фуражка и полосатый жезл; анимации — общие (wave, run, give, idle).
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { bake } from './bake.js';
import { CFG, laneX, avenue } from './config.js';

const UNIFORM = { Sweater: 0xc6ec2f, Collar: 0x1e2b45, Pants: 0x1e2b45, Shoes: 0x141414 };

// Привязка снаряжения к исходной позе, до запуска анимации.
function uniform(model,head) {
  const chest=model.getObjectByName('mixamorigSpine2');
  const hips=model.getObjectByName('mixamorigHips');
  if(!head || !chest || !hips) return;
  const navy=new THREE.MeshStandardMaterial({color:0x102443});
  const dark=new THREE.MeshStandardMaterial({color:0x101823});
  const gold=new THREE.MeshStandardMaterial({color:0xffc550,metalness:.22,roughness:.4});
  const cyan=new THREE.MeshStandardMaterial({color:0x29b5db});
  function part(group,geo,mat,x,y,z){
    const o=new THREE.Mesh(geo,mat);
    o.position.set(x,y,z); group.add(o); return o;
  }
  function box(group,w,h,d,mat,x,y,z) {
    return part(group,new THREE.BoxGeometry(w,h,d),mat,x,y,z);
  }
  function mount(group,bone){
    bake(group,{collapse:true});
    bone.attach(group);
  }
  function emblem(group,x,y,z,r){
    part(group,new THREE.CircleGeometry(r,16),gold,x,y,z);
    part(group,new THREE.CircleGeometry(r*.8,16),cyan,x,y,z+.001);
    const shape=new THREE.Shape();
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5, l=r*(i%2 ? .34 : .78);
      if(!i) shape.moveTo(0,l); else shape.lineTo(Math.sin(a)*l,Math.cos(a)*l);
    }
    shape.closePath();
    part(group,new THREE.ShapeGeometry(shape),gold,x,y,z+.002);
  }
  const cap=new THREE.Group();
  emblem(cap,0,1.673,.153,.043);
  mount(cap,head);
  const belt=new THREE.Group();
  part(belt,new THREE.CylinderGeometry(.218,.211,.058,20),dark,0,.958,.005).scale.z=.76;
  box(belt,.071,.047,.015,gold,0,.96,.172);
  for(const s of [-1,1]){
    box(belt,.062,.085,.059,navy,s*.173,.946,.097);
    box(belt,.065,.021,.061,dark,s*.173,.97,.099);
  }
  mount(belt,hips);
  const vest=new THREE.Group();
  // Рация с антенной, динамиком и клавишей вызова.
  box(vest,.068,.099,.041,dark,-.121,1.239,.14);
  box(vest,.009,.084,.011,dark,-.14,1.32,.14);
  box(vest,.04,.014,.004,cyan,-.121,1.265,.162);
  for(let i=0;i<4;i++)box(vest,.043,.004,.004,navy,-.121,1.21+i*.011,.162);
  box(vest,.011,.031,.019,gold,-.157,1.247,.14);
  emblem(vest,.117,1.247,.142,.038);
  const c=document.createElement('canvas');c.width=256;c.height=64;
  const g=c.getContext('2d');
  g.fillStyle='#102442';g.fillRect(0,0,256,64);
  g.fillStyle='white';g.textAlign='center';g.textBaseline='middle';
  g.font='900 49px sans-serif';g.fillText('POLISIA',128,34,236);
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
  const patch=new THREE.MeshStandardMaterial({map,emissiveMap:map,emissive:0x898989});
  part(vest,new THREE.PlaneGeometry(.217,.055),patch,0,1.163,.187);
  mount(vest,chest);
}

function makeBaton(hand){
  const grip=new THREE.Group();
  const c=document.createElement('canvas');
  c.width=16;c.height=128;
  const g=c.getContext('2d');
  for(let i=0;i<8;i++){
    g.fillStyle=i===0?'#ff662f':i%2?'#f5ffff':'#11192a';
    g.fillRect(0,i*16,16,16);
  }
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
  const stripes=new THREE.MeshStandardMaterial({map,emissiveMap:map,emissive:0xaaaaaa,roughness:.43});
  const shaft=new THREE.Mesh(new THREE.CylinderGeometry(.024,.027,.48,10),stripes);
  shaft.position.y=.313;
  const handle=new THREE.Mesh(new THREE.CylinderGeometry(.022,.026,.175,10),
    new THREE.MeshStandardMaterial({color:0x111827}));
  grip.add(handle,shaft);
  const scale=1/hand.getWorldScale(new THREE.Vector3()).x;
  grip.scale.setScalar(scale);grip.position.y=.067*scale;
  hand.add(grip);
  return grip;
}

function dressInspector(model, meshy = false) {
  let head = null, hand = null;
  model.traverse((o) => {
    if (o.isBone && !head && /Head$/.test(o.name)) head = o;
    if (o.isBone && !hand && /RightHand$/.test(o.name)) hand = o;
    if (!o.isMesh) return;
    o.castShadow = true;
    o.frustumCulled = false;
    const key = Object.keys(UNIFORM).find((k) => o.name.includes(k));
    o.material = [].concat(o.material).map((m) => {
      const c = m.clone();
      if (c.transparent) { c.alphaTest = 0.4; c.depthWrite = true; }
      if (key) { c.map = null; c.color = new THREE.Color(UNIFORM[key]); c.roughness = 0.7; }
      return c;
    });
    if (o.material.length === 1) o.material = o.material[0];
    if (/Hair/.test(o.name)) o.visible = false;      // под фуражкой
  });
  model.updateMatrixWorld(true);
  const ws = new THREE.Vector3();
  if (head && !meshy) {
    head.getWorldScale(ws);
    const u = 1 / ws.x;                              // метры → единицы кости
    const cap = new THREE.Group();
    const navy = new THREE.MeshStandardMaterial({ color: 0x1e2b45, roughness: 0.6 });
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.11, 0.09, 18), navy);
    crown.position.y = 0.045;
    cap.add(crown);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.025, 18), navy);
    top.position.set(0, 0.1, 0.02);
    cap.add(top);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.137, 0.137, 0.03, 18), new THREE.MeshStandardMaterial({ color: 0xc8372d, roughness: 0.6 }));
    band.position.y = 0.025;
    cap.add(band);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.015, 0.09), new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.3 }));
    visor.position.set(0, 0.01, 0.12);
    visor.rotation.x = 0.25;
    cap.add(visor);
    const badge = new THREE.Mesh(new THREE.CircleGeometry(0.025, 10), new THREE.MeshStandardMaterial({ color: 0xf0b43a, metalness: 0.8, roughness: 0.3 }));
    badge.position.set(0, 0.06, 0.128);
    cap.add(badge);
    cap.scale.setScalar(u);
    cap.position.set(0, 0.13 * u, 0.02 * u);
    head.add(cap);
  }
  if(meshy) uniform(model,head);
  return hand ? makeBaton(hand) : null;
}

export function createInspector(scene) {
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);
  let baton=null, signal=0;
  let mixer = null, actions = {}, current = null;
  const st = { phase: 'off', s: 0, x: 0, caught: false };

  function setModel(gltf, meshy = false) {
    if (st.holder) st.holder.removeFromParent();
    const model = cloneSkinned(gltf.scene);
    model.rotation.y=0;
    actions={}; current=null;
    baton=dressInspector(model,meshy);
    const holder = new THREE.Group();
    holder.add(model);
    root.add(holder);
    st.holder = holder;
    mixer = new THREE.AnimationMixer(model);
    for (const c of gltf.animations) {
      const a = mixer.clipAction(c);
      if (c.name === 'give') { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; }
      actions[c.name] = a;
    }
  }
  function play(name, fade = 0.2) {
    const a = actions[name];
    if (!a || current === name) return;
    const prev = actions[current];
    a.reset().play();
    if (prev) a.crossFadeFrom(prev, fade, false);
    current = name;
  }

  // Вариант с четырьмя дорожными полосами: патруль стоит на ближайшем краю.
  function spawn(s,lane=0) {
    if(!mixer || avenue.yard) return false;
    const left=avenue.wide && lane<0;
    const x=left ? avenue.left-.9 : CFG.roadHalf+.9;
    Object.assign(st,{phase:'warn',s,x,caught:false,left,lock:null,age:0,previous:null});
    root.visible=true;
    st.holder.rotation.y=left ? .54 : -.54;
    mixer.stopAllAction();
    current=null;
    play('wave',0);
    signal=1;
    return true;
  }
  function hide(){st.phase='off';root.visible=false;}

  const up=new THREE.Vector3(0,1,0),axis=new THREE.Vector3(),orientation=new THREE.Quaternion();
  function gesture(dt){
    if(!baton) return;
    // Жезл поворачивается в ладони, не повторяет вращение пальцев при беге.
    const raised=current==='wave';
    signal+=((raised?1:0)-signal)*(1-Math.exp(-dt*16));
    const sweep=st.phase==='warn' ? .22*Math.sin(st.age*5) : 0;
    axis.set(-.76+signal*(.45+sweep),-.52+1.5*signal,.44-.3*signal).normalize();
    if(st.phase==='ticket') axis.set(-.96,.32,.02).normalize();
    axis.applyQuaternion(st.holder.quaternion);
    baton.parent.getWorldQuaternion(orientation).invert();
    baton.quaternion.setFromUnitVectors(up,axis).premultiply(orientation);
  }

  // В конце манёвра инспектор фиксирует цель. Игрок может уйти с полосы
  // за оставшиеся полсекунды, уйти на тротуар или перепрыгнуть инспектора.
  function update(dt,p){
    if(st.phase==='off') return null;
    let ev=null;
    st.age+=dt;
    let ahead=st.s-p.d;
    const closing=Math.max(11,p.speed||11)+2.6;
    const first=avenue.wide ? -2 : -1;
    const sidewalk=p.lane<first || p.lane>1;
    if(st.phase==='warn' && p.alive && ahead<Math.max(34,closing*1.98)){
      st.phase='chase'; ev='whistle'; play('run',.14);
    }
    let face=st.left ? .54 : -.54;
    if(st.phase==='chase' && p.alive){
      const target=laneX(THREE.MathUtils.clamp(p.lane,first,1));
      if(st.lock===null && ahead<=closing*.57){
        st.lock=target;
      }
      const dx=(st.lock??target)-st.x;
      const reach=Math.max(3.4,Math.min(4.8,Math.abs(dx)*closing/Math.max(1,ahead-.48*closing)));
      const dxStep=THREE.MathUtils.clamp(dx,-reach*dt,reach*dt);
      st.x+=dxStep;
      const planted=st.lock!==null && Math.abs(st.lock-st.x)<.01;
      if(planted) play('wave',.135);
      const forward=planted ? 0 : 2.6;
      st.s-=forward*dt;
      ahead=st.s-p.d;
      face=planted ? 0 : Math.atan2(dxStep,Math.max(.00001,dt*forward))*.7;
      if(actions.run) actions.run.timeScale=.81+Math.abs(dxStep)/Math.max(dt,.001)*.095;
      // Проверяем и отрезок между кадрами, чтобы пропуск кадра не менял результат.
      const prev=st.previous;
      const crossed=prev && prev.ahead>0 && ahead<=0;
      const u=crossed ? prev.ahead/(prev.ahead-ahead) : 1;
      const offset=crossed ? THREE.MathUtils.lerp(prev.offset,p.x-st.x,u) : p.x-st.x;
      const height=crossed ? THREE.MathUtils.lerp(prev.height,p.y,u) : p.y;
      if(!sidewalk && (crossed || Math.abs(ahead)<.7) && Math.abs(offset)<.75 && height<1.05){
        st.phase='ticket';st.caught=true;ev='caught';play('give',.1);
      } else if(ahead< -1.5){st.phase='missed';play('idle',.2);}
    }
    if(st.phase==='ticket') face=0;
    if(st.phase==='missed') face=p.x<st.x ? -2.65 : 2.65;
    if(ahead< -40){hide();return ev;}
    st.holder.rotation.y+=(face-st.holder.rotation.y)*(1-Math.exp(-dt*10));
    const curb=st.x>CFG.roadHalf || avenue.wide && st.x<avenue.left;
    root.position.set(st.x,curb ? .15 : 0,-ahead);
    if(current==='wave'){
      // Используем только часть клипа с поднятым предплечьем.
      actions.wave.paused=true;
      actions.wave.time=st.phase==='warn' ? 1.58+.62*Math.sin(st.age*3) : 1.42;
    }
    mixer.update(dt);
    gesture(dt);
    st.previous=st.previous||{};
    st.previous.ahead=ahead;st.previous.offset=p.x-st.x;st.previous.height=p.y;
    return ev;
  }

  return { spawn, update, hide, st, setModel, get active() { return st.phase !== 'off'; }, get debug() { return { mixer, actions, current, root }; } };
}
