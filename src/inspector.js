// Инспектор: видит, что курьер бежит по проезжей части, свистит, машет «стоп»
// и бросается за ним вдогонку. Поймал — забирает время (−8 с), курьер спотыкается.
// Уйти можно: сменить полосу, прыгнуть во время рывка или бежать по тротуару (там можно).
// Основная модель — police.glb. Резервная — курьер в форме инспектора,
// фуражка и полосатый жезл; анимации — общие (wave, run, give, idle).
import * as THREE from 'three';
import { skipHiddenTransforms } from './perf.js';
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
  { const back=part(vest,new THREE.PlaneGeometry(.27,.07),patch,0,1.33,-.152);back.rotation.y=Math.PI; }
  // рация на плече и витой провод к поясу
  box(vest,.05,.085,.045,dark,.125,1.40,-.105);
  { const pts=[];for(let i=0;i<=40;i++){const u=i/40;pts.push(new THREE.Vector3(.13+.035*u+.008*Math.sin(i*2.2),1.36-u*.36,-.135-.02*Math.sin(u*3)+.008*Math.cos(i*2.2)));}
    vest.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),60,.006,5),dark)); }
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

// Форма по листу 04: жилет перекрашен в тёмно-синюю куртку, светоотражающие полосы остаются.
function navyKit(m) {
  if (!m.map?.image || m.userData.navy) return;
  try {
    const src = m.map.image, c = document.createElement('canvas'), S = c.width = c.height = Math.min(1024, src.width); const g = c.getContext('2d'); g.drawImage(src, 0, 0, S, S);
    const im = g.getImageData(0, 0, S, S), a = im.data;
    for (let i = 0; i < a.length; i += 4) { const r = a[i], G = a[i + 1], b = a[i + 2]; if (G > 70 && G > b * 1.45 && r > b * 1.25 && G > r * .86) { const k = (r + G) / 330; a[i] = 34 * k; a[i + 1] = 44 * k; a[i + 2] = 78 * k; } }
    g.putImageData(im, 0, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = m.map.colorSpace; t.flipY = m.map.flipY; t.wrapS = m.map.wrapS; t.wrapT = m.map.wrapT; t.anisotropy = 4; m.map = t; m.userData.navy = true;
  } catch { /* чтение текстуры недоступно — остаётся исходный жилет */ }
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
    if (meshy) for (const m of [].concat(o.material)) navyKit(m);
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
  skipHiddenTransforms(root);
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
    Object.assign(st,{phase:'warn',s,x,caught:false,left,lock:null,age:0,elapsed:0});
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
    if(st.phase==='chase' && st.lock!==null)axis.set(-.38,.1,.93).normalize();
    if(st.phase==='ticket') axis.set(-.96,.32,.02).normalize();
    axis.applyQuaternion(st.holder.quaternion);
    baton.parent.getWorldQuaternion(orientation).invert();
    baton.quaternion.setFromUnitVectors(up,axis).premultiply(orientation);
  }

  // Сначала инспектор выходит сбоку, разворачивается и бежит следом с одной постоянной скоростью —
  // чуть быстрее обычного бега курьера. Ускорился, сел на велосипед — оторвался; бежишь как бежал — догонит.
  // Вплотную он фиксирует полосу и протягивает руку: ещё можно сменить полосу или прыгнуть.
  const REACH=1.3, GRAB=.46, ESCAPE=7.5, TIRED=8, TURN=2.4;
  function update(dt,p){
    if(st.phase==='off')return null;
    if(!p.alive){hide();return null;}
    let ev=null;
    st.age+=dt;
    let ahead=st.s-p.d;
    const first=avenue.wide?-2:-1;
    const sidewalk=p.lane<first || p.lane>1;
    const side=st.left?-1:1;
    const turnAt=Math.max(5,p.speed*.42);
    let face=-side*.54;
    const startX=st.x;
    if(st.phase==='warn' && ahead<Math.max(31,p.speed*1.85)){
      if(sidewalk){hide();return null;}
      st.phase='intercept';ev='whistle';play('run',.14);
    }
    if(st.phase==='intercept'){
      const target=THREE.MathUtils.clamp(p.x+side*1.18,laneX(first)-.56,laneX(1)+.56);
      st.x+=THREE.MathUtils.clamp(target-st.x,-4.7*dt,4.7*dt);
      st.s-=2.1*dt;
      ahead=st.s-p.d;
      const turn=1-THREE.MathUtils.smoothstep(ahead,0,turnAt);
      face=THREE.MathUtils.lerp(Math.atan2(st.x-startX,2.1*dt),-side*Math.PI,turn);
      if(ahead<=0){
        st.phase='chase';st.elapsed=0;st.gap=0;
        st.pace=(p.pace||p.speed)*1.035+.2;             // дальше не меняется до конца погони
        st.followX=p.x;
        st.flank=st.x>=p.x?1:-1;
      }
    }
    if(st.phase==='chase'){
      st.elapsed+=dt;
      const t=st.elapsed;
      if(sidewalk || !p.clear){
        st.phase='missed';
      }else{
        st.followX+=(p.x-st.followX)*(1-Math.exp(-dt*4.7));
        if(st.lock===null && t*st.pace>2*TURN && st.gap<=REACH){
          st.lock=laneX(p.lane);st.grab=0;
          ev='dash';
        }
        const target=st.lock??(st.followX+st.flank*.67);
        const step=dt*(st.lock===null?4.3:5.2);
        st.x+=THREE.MathUtils.clamp(target-st.x,-step,step);
        // Отрыв — просто разница скоростей; после разворота он разгоняется и отстаёт на TURN метров.
        const pace=st.pace*Math.min(1,t*st.pace/(2*TURN));
        st.gap=Math.max(t>.5?.72:0,st.gap+(p.speed-pace)*dt);
        const gap=st.gap;
        st.s=p.d-gap;
        ahead=-gap;
        face=-side*Math.PI-Math.atan2(st.x-startX,Math.max(.001,dt*p.speed));
        if(st.gap>ESCAPE || t>TIRED){
          st.phase='missed';ev='escaped';
        }else if(st.lock!==null){
          st.grab+=dt;
          if(st.gap>REACH+.9)st.lock=null;               // рванул из-под руки — погоня продолжается
          else if(st.grab>=GRAB){
            if(Math.abs(p.x-st.x)<.77 && p.y<1.05){
              st.phase='ticket';st.caught=true;ev='caught';play('give',.075);
            }else st.phase='missed';
          }
        }
      }
    }
    if(current==='run' && actions.run){
      actions.run.timeScale=st.phase==='intercept'?1.03:1.36;
    }
    if(st.phase==='missed'||st.phase==='ticket'){
      face=-side*Math.PI;
      if(st.phase==='missed' && ahead< -5)play('idle',.25);
    }
    if(ahead< -12){hide();return ev;}
    const delta=face-st.holder.rotation.y;
    st.holder.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*14));
    const curb=st.x>CFG.roadHalf || avenue.wide && st.x<avenue.left;
    root.position.set(st.x,curb ? .15 : 0,-ahead);
    if(current==='wave'){
      actions.wave.paused=true;
      actions.wave.time=1.58+.62*Math.sin(st.age*3);
    }
    mixer.update(dt);
    gesture(dt);
    return ev;
  }

  return { spawn, update, hide, st, setModel, get active() { return st.phase !== 'off'; }, get debug() { return { mixer, actions, current, root }; } };
}
