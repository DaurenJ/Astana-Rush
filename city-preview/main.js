import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { createPlayer } from '../src/player.js';
import { avenue, CFG, laneX } from '../src/config.js';
import { audio } from '../src/audio.js';
import { makeCar, setCarModels } from '../src/props.js';
import { loadFleet, makeFleetCar } from '../src/fleet.js';
import { SIZE, BLOCK, TURN_RADIUS, TURN_NOTICE, makeRoute, available, choose, advance, pose, world, same } from './route.js';

const $=id=>document.getElementById(id);
const root=$('game'), view=$('view'), buttons=[...document.querySelectorAll('[data-turn]')];
const route=makeRoute();
avenue.mode='wide'; // the six existing running lines, including both pavements
const HALF=5.6, WALK=3, EDGE=HALF+WALK, OFFSET=2.1;
const SPEED=10.5, MAX=(SIZE-1)*BLOCK;
let started=false, paused=true, ready=false, toastTime=0, seconds=0, money=0, lastVisits=0, goalIndex=0;
const goals=[
  {node:{x:1,z:2},name:'Байтерек'},
  {node:{x:2,z:1},name:'EXPO · Нұр Әлем'},
  {node:{x:0,z:1},name:'Хан Шатыр'},
  {node:{x:2,z:3},name:'Жилой квартал'},
];
const scene=new THREE.Scene();
scene.background=new THREE.Color(0xb7cfde);
scene.fog=new THREE.Fog(0xb7cfde,65,164);
const camera=new THREE.PerspectiveCamera(66,1,.15,200);
let renderer;
try { renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'}); } catch(error) { console.warn('WebGL unavailable: using 2D city preview'); }
if(!renderer){ await import('./fallback.js?v=2'); } else {
renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
renderer.outputColorSpace=THREE.SRGBColorSpace;
view.append(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xe9f4ff,0x929293,2.0));
const sun=new THREE.DirectionalLight(0xffecc9,2.1);sun.position.set(-40,70,25);scene.add(sun);
const runnerFrame=new THREE.Group();scene.add(runnerFrame);
const player=createPlayer(runnerFrame);
const shadow=new THREE.Mesh(new THREE.CircleGeometry(.65,24),new THREE.MeshBasicMaterial({color:0x192534,transparent:true,opacity:.36,depthWrite:false}));
shadow.rotation.x=-Math.PI/2;shadow.scale.y=.72;scene.add(shadow);

let seed=1373;
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
const mats={};
function material(color,roughness=.9){return new THREE.MeshStandardMaterial({color,roughness});}
function surfaceTexture(type){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');ctx.fillStyle=type==='road'?'#4e535a':'#c7c3ba';ctx.fillRect(0,0,256,256);
  const im=ctx.getImageData(0,0,256,256);
  for(let i=0;i<im.data.length;i+=4){const v=(random()-.5)*(type==='road'?38:15);for(let k=0;k<3;k++)im.data[i+k]+=v;}
  ctx.putImageData(im,0,0);
  if(type!=='road'){ctx.strokeStyle='#a4a5a0';ctx.lineWidth=1.3;for(let y=0;y<256;y+=32){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(256,y);ctx.stroke();for(let x=-32;x<256;x+=64){const ox=x+(y/32%2)*32;ctx.beginPath();ctx.moveTo(ox,y);ctx.lineTo(ox,y+32);ctx.stroke();}}}
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());return tex;
}
mats.road=new THREE.MeshStandardMaterial({map:surfaceTexture('road'),roughness:1});
mats.walk=new THREE.MeshStandardMaterial({map:surfaceTexture('walk'),roughness:.92});
mats.curb=material(0xb5b9bc);mats.snow=material(0xe1e9eb);
mats.paint=material(0xf6f2e7);mats.gold=material(0xe0c66a);mats.plinth=material(0xb5b0a2);
mats.pole=material(0x303e48);mats.light=material(0xe9e4ce);
const boxGeo=new THREE.BoxGeometry(1,1,1);
function box(parent,w,h,d,x,y,z,mat){
  const mesh=new THREE.Mesh(boxGeo,mat);mesh.position.set(x,y,z);mesh.scale.set(w,h,d);parent.add(mesh);return mesh;
}
function plane(parent,w,d,x,y,z,mat){
  // Consistent texture scale in world metres for both road directions.
  const geo=new THREE.PlaneGeometry(w,d);
  const uv=geo.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/5,uv.getY(i)*d/5);
  const mesh=new THREE.Mesh(geo,mat);mesh.rotation.x=-Math.PI/2;mesh.position.set(x,y,z);parent.add(mesh);return mesh;
}
const roads=new THREE.Group();scene.add(roads);
const ground=plane(scene,MAX+116,MAX+116,MAX/2,-.06,MAX/2,mats.snow);
const marks=[];
function mark(w,d,x,z,mat=mats.paint){marks.push({w,d,x,z,mat});}
function street(x,z,horizontal){
  const length=BLOCK-2*TURN_RADIUS;
  const group=new THREE.Group();group.position.set(x,0,z);if(horizontal)group.rotation.y=Math.PI/2;roads.add(group);
  plane(group,2*HALF,length,0,0,0,mats.road);
  for(const sign of [-1,1]){
    box(group,WALK,.2,length,sign*(HALF+WALK/2),.1,0,mats.curb);
    plane(group,WALK,length,sign*(HALF+WALK/2),.202,0,mats.walk);
  }
  const localMark=(w,d,lateral,along,mat)=>horizontal?mark(d,w,x+along,z-lateral,mat):mark(w,d,x+lateral,z+along,mat);
  for(const sign of [-1,1]){
    localMark(.10,length,sign*(HALF-.20),0,mats.paint);
    localMark(.10,length,sign*.12,0,mats.gold);
    for(let j=-length/2+5;j<length/2-3;j+=7)localMark(.13,3,sign*2.8,j,mats.paint);
  }
  // Stop lines and pedestrian crossings, just before the intersection.
  for(const end of [-1,1]){
    for(let j=-HALF+.28;j<HALF-.2;j+=.85)localMark(.47,2.0,j,end*(length/2-1.25),mats.paint);
  }
}
for(let i=0;i<SIZE;i++)for(let j=0;j<SIZE;j++){
  const x=i*BLOCK,z=j*BLOCK;
  plane(roads,2*EDGE,2*EDGE,x,.001,z,mats.road);
  if(i<SIZE-1)street(x+BLOCK/2,z,true);
  if(j<SIZE-1)street(x,z+BLOCK/2,false);
}
// Instance road markings to keep draw calls low.
for(const mat of [mats.paint,mats.gold]){
  const list=marks.filter(m=>m.mat===mat),inst=new THREE.InstancedMesh(boxGeo,mat,list.length);
  const matrix=new THREE.Matrix4();
  list.forEach((m,i)=>{matrix.makeScale(m.w,.012,m.d);matrix.setPosition(m.x,.013,m.z);inst.setMatrixAt(i,matrix);});
  roads.add(inst);
}
const blocks=[];
const models={};
function normalizedTemplate(gltf,h,maxWidth){
  const o=gltf.scene; o.updateMatrixWorld(true);
  const b=new THREE.Box3().setFromObject(o),size=b.getSize(new THREE.Vector3());
  const scale=Math.min(h/size.y,maxWidth/Math.max(size.x,size.z));
  const g=new THREE.Group();o.scale.multiplyScalar(scale);o.position.sub(new THREE.Vector3((b.min.x+b.max.x)*.5,b.min.y,(b.min.z+b.max.z)*.5).multiplyScalar(scale));g.add(o);
  o.traverse(n=>{if(n.isMesh){n.castShadow=false;n.receiveShadow=false;}});
  return g;
}
function place(parent,key,x,z,angle=0,scale=1){
  const template=models[key];if(!template)return null;
  const obj=template.clone(true);obj.position.set(x,.2,z);obj.rotation.y=angle;obj.scale.setScalar(scale);parent.add(obj);return obj;
}
const landmarks=[
  {key:'baiterek',x:126,z:219,h:29,w:24,name:'БАЙТЕРЕК'},
  {key:'nuralem',x:220,z:122,h:27,w:29,name:'НҰР ӘЛЕМ'},
  {key:'khanshatyr',x:29,z:120,h:31,w:34,name:'ХАН ШАТЫР'},
  {key:'akorda',x:220,z:254,h:24,w:34,name:'АҚОРДА'}
];
function label(parent,name,x,z){
  const c=document.createElement('canvas');c.width=256;c.height=64;const g=c.getContext('2d');
  g.fillStyle='#183f59';g.fillRect(0,0,256,64);g.strokeStyle='#deb857';g.lineWidth=3;g.strokeRect(2,2,252,60);g.font='bold 27px sans-serif';g.fillStyle='#fff0b5';g.textAlign='center';g.textBaseline='middle';g.fillText(name,128,32);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,depthTest:true}));sp.position.set(x,2.2,z);sp.scale.set(5.8,1.45,1);parent.add(sp);
}
function makeCity(){
  const keys=['b_lornament','b_lglass','b_rpanel','b_rbrick'];
  for(let ix=-1;ix<SIZE;ix++)for(let iz=-1;iz<SIZE;iz++){
    const loX=ix<0?-48:ix*BLOCK+EDGE,hiX=ix===SIZE-1?MAX+48:(ix+1)*BLOCK-EDGE;
    const loZ=iz<0?-48:iz*BLOCK+EDGE,hiZ=iz===SIZE-1?MAX+48:(iz+1)*BLOCK-EDGE;
    if(hiX-loX<=0||hiZ-loZ<=0)continue;
    const g=new THREE.Group(),cx=(loX+hiX)/2,cz=(loZ+hiZ)/2;scene.add(g);blocks.push({g,x:cx,z:cz});
    box(g,hiX-loX,.17,hiZ-loZ,cx,.035,cz,mats.snow);
    const xs=ix<0?[loX+21]:ix===SIZE-1?[hiX-21]:[loX+18,hiX-18];
    const zs=iz<0?[loZ+21]:iz===SIZE-1?[hiZ-21]:[loZ+18,hiZ-18];
    for(const x of xs)for(const z of zs){
      const special=landmarks.find(l=>Math.hypot(l.x-x,l.z-z)<22);
      if(special)continue;
      const key=keys[(Math.abs(ix*7+iz*11)+Math.floor(random()*3))%keys.length];
      place(g,key,x,z,Math.PI/2*(Math.floor(random()*4)),.94+random()*.16);
    }
    // Snowy trees on the pavement side, not in the parallel running lines.
    for(const x of [loX+2,hiX-2])for(const z of [loZ+8,cz,hiZ-8]){
      place(g,'t_pine',x,z,random()*6.28,.85+random()*.25);
    }
    for(const z of [loZ+2,hiZ-2])for(const x of [cx-11,cx+11])place(g,'t_spruce',x,z,random()*6.28,.85+random()*.22);
  }
  const landmarkGroup=new THREE.Group();scene.add(landmarkGroup);
  for(const l of landmarks){
    box(landmarkGroup,l.w*.95,.20,l.w*.95,l.x,.1,l.z,mats.plinth);
    place(landmarkGroup,l.key,l.x,l.z,0);
    label(landmarkGroup,l.name,l.x,l.z+Math.min(8,l.w*.4));
  }
  // Thin street lamps and a few lights at each intersection, shared meshes.
  for(let i=0;i<SIZE;i++)for(let j=0;j<SIZE;j++){
    for(const [sx,sz] of [[-1,-1],[1,1]]){
      const x=i*BLOCK+sx*(EDGE+1),z=j*BLOCK+sz*(EDGE+1);
      const lamp=place(roads,'lamp',x,z,sz>0?Math.PI:0);
      if(!lamp){box(roads,.16,6,.16,x,3,z,mats.pole);box(roads,1.5,.16,.24,x+sx*.65,6,z,mats.light);}
    }
  }
}
const traffic=[];
function makeTraffic(){
  // Each car follows its own persistent sequence of connected street segments.
  const keys=['camry','cobalt','taxi','sonata','tucson','k5','byd','cruiser'];
  const edges=[[[0,3],[0,2]],[[1,2],[1,1]],[[2,2],[2,3]],[[3,1],[3,2]],[[0,1],[1,1]],[[3,0],[2,0]],[[1,3],[2,3]],[[2,2],[1,2]],[[0,0],[0,1]],[[3,3],[3,2]],[[1,0],[1,1]],[[2,0],[2,1]]];
  edges.forEach(([a,b],i)=>{
    const car=makeFleetCar(keys[i%keys.length])||makeCar();
    scene.add(car);
    const aNode={x:a[0],z:a[1]},bNode={x:b[0],z:b[1]};
    traffic.push({car,route:{...makeRoute(),a:aNode,b:bNode,d:{x:bNode.x-aNode.x,z:bNode.z-aNode.z},s:15+random()*58},speed:6+random()*2.2});
  });
}
function updateTraffic(dt,p){
  for(const t of traffic){
    const r=t.route;
    if(!r.arc&&!r.choice&&BLOCK-r.s<=TURN_NOTICE){
      const opts=available(r.b,r.d);
      if(opts.length)choose(r,opts[Math.floor(random()*opts.length)]);
    }
    const pos=advance(r,t.speed*dt);
    const side=4.2;
    t.car.position.set(pos.x-pos.dz*side,.015,pos.z+pos.dx*side);
    t.car.rotation.y=Math.atan2(pos.dx,pos.dz);
    t.car.visible=Math.hypot(p.x-t.car.position.x,p.z-t.car.position.z)<81;
    if(t.car.userData.fleet?.far){
      const far=Math.hypot(p.x-t.car.position.x,p.z-t.car.position.z)>37;
      t.car.userData.fleet.near.visible=!far;t.car.userData.fleet.far.visible=far;
    }
  }
}
let slow=0;
function toast(s){$('toast').textContent=s;$('toast').classList.add('show');toastTime=2.5;}
const map=$('map'), mc=map.getContext('2d');
function drawMap(p){
  const margin=15,step=(map.width-2*margin)/(SIZE-1),xx=x=>margin+x/BLOCK*step,zz=z=>margin+z/BLOCK*step;
  mc.clearRect(0,0,map.width,map.height);
  mc.lineWidth=6;mc.strokeStyle='#617d91';mc.lineCap='round';
  for(let n=0;n<SIZE;n++){mc.beginPath();mc.moveTo(margin,margin+n*step);mc.lineTo(map.width-margin,margin+n*step);mc.moveTo(margin+n*step,margin);mc.lineTo(margin+n*step,map.height-margin);mc.stroke();}
  const g=goals[goalIndex].node;mc.beginPath();mc.arc(margin+g.x*step,margin+g.z*step,6,0,Math.PI*2);mc.fillStyle='#ffd25c';mc.fill();
  mc.save();mc.translate(xx(p.x),zz(p.z));mc.rotate(Math.atan2(p.dx,-p.dz));mc.beginPath();mc.moveTo(0,-9);mc.lineTo(6,6);mc.lineTo(0,3);mc.lineTo(-6,6);mc.closePath();mc.fillStyle='#75f1df';mc.strokeStyle='#112d44';mc.lineWidth=1.5;mc.fill();mc.stroke();mc.restore();
}
function updateHUD(p){
  $('distance').textContent=Math.floor(route.total).toLocaleString('ru-RU')+' м';
  $('money').textContent=money.toLocaleString('ru-RU')+' ₸';
  const goal=goals[goalIndex],gv=world(goal.node);
  $('goal').textContent='Доставка · '+goal.name;
  $('goalDistance').textContent='До точки ~ '+Math.round(Math.abs(gv.x-p.x)+Math.abs(gv.z-p.z))+' м';
  drawMap(p);
  const show=!route.arc&&BLOCK-route.s<=TURN_NOTICE;
  $('junction').hidden=!show||paused;
  if(show){
    const opts=available(route.b,route.d);
    $('junctionHint').textContent='ПЕРЕКРЁСТОК · '+Math.max(0,Math.ceil(BLOCK-route.s-TURN_RADIUS))+' м';
    for(const b of buttons){b.disabled=!opts.includes(b.dataset.turn);b.classList.toggle('selected',route.choice===b.dataset.turn);}
  }
}
function position(p,dt){
  const rx=-p.dz,rz=p.dx;
  runnerFrame.position.set(p.x+rx*OFFSET,0,p.z+rz*OFFSET);runnerFrame.rotation.y=Math.atan2(-p.dx,-p.dz);
  const x=p.x+rx*(OFFSET+player.st.x),z=p.z+rz*(OFFSET+player.st.x);
  shadow.position.set(x,player.st.ground+.015,z);
  shadow.material.opacity=player.st.air?.18:.32;
  // The camera follows the same continuous quarter circle as the runner.
  const camX=p.x+rx*(OFFSET+player.st.x*.83),camZ=p.z+rz*(OFFSET+player.st.x*.83);
  camera.position.set(camX-p.dx*6.3,4.15+player.st.y*.27,camZ-p.dz*6.3);
  camera.lookAt(camX+p.dx*9.0,1.05+player.st.y*.24,camZ+p.dz*9.0);
  for(const b of blocks)b.g.visible=Math.hypot(b.x-p.x,b.z-p.z)<155;
  updateTraffic(dt,p);
}
function step(dt){
  seconds+=dt;slow=Math.max(0,slow-dt);
  let p=advance(route,(slow>0?SPEED*.55:SPEED)*dt);
  const onWalk=player.st.lane===-3||player.st.lane===2;
  const oldAir=player.st.air,oldSlide=player.st.slideT>0;
  player.setGround(onWalk&&!route.arc ? CFG.curbHeight:0);
  player.update(dt,slow>0?SPEED*.55:SPEED);
  if(oldAir&&!player.st.air){audio.land();if(!oldSlide&&player.st.slideT>0)audio.slide();}
  else if(!player.st.air&&player.st.slideT<=0&&player.st.footstep)audio.step(.75);
  position(p,dt);
  const x=p.x-p.dz*(OFFSET+player.st.x),z=p.z+p.dx*(OFFSET+player.st.x);
  if(slow<=0&&player.st.y<.95){
    for(const t of traffic){if(t.car.visible&&Math.hypot(x-t.car.position.x,z-t.car.position.z)<1.65){slow=1.25;player.stumble();toast('Осторожно, машина!');break;}}
  }
  if(lastVisits!==route.visits){
    lastVisits=route.visits;
    if(same(route.lastNode,goals[goalIndex].node)){money+=1500;goalIndex=(goalIndex+1)%goals.length;audio.coin(5);toast('Заказ доставлен · +1 500 ₸');}
  }
  if(toastTime>0){toastTime-=dt;if(toastTime<=0)$('toast').classList.remove('show');}
  return p;
}
function act(a){
  if(!started||paused)return;
  const wasAir=player.st.air,wasSlide=player.st.slideT>0,wasLane=player.st.lane;
  player.act(a);
  if(!wasAir&&player.st.air)audio.jump();
  else if(!wasSlide&&player.st.slideT>0)audio.slide();
  else if(wasLane!==player.st.lane)audio.lane();
}
function selectTurn(c){if(!paused&&choose(route,c)){audio.click();updateHUD(pose(route));}}
for(const b of buttons)b.addEventListener('click',()=>selectTurn(b.dataset.turn));
let touch=null;
view.addEventListener('pointerdown',e=>{if(paused)return;touch={id:e.pointerId,x:e.clientX,y:e.clientY};view.setPointerCapture(e.pointerId);});
view.addEventListener('pointerup',e=>{if(!touch||touch.id!==e.pointerId)return;const dx=e.clientX-touch.x,dy=e.clientY-touch.y;touch=null;if(Math.max(Math.abs(dx),Math.abs(dy))<18)return;act(Math.abs(dx)>Math.abs(dy)?dx<0?'left':'right':dy<0?'jump':'slide');});
view.addEventListener('pointercancel',()=>touch=null);
addEventListener('keydown',e=>{
  if(e.repeat)return;
  const keys={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'jump',ArrowDown:'slide',KeyA:'left',KeyD:'right',Space:'jump',KeyS:'slide'};
  const turns={KeyQ:'left',KeyW:'straight',KeyE:'right'};
  if(keys[e.code]){e.preventDefault();act(keys[e.code]);}
  if(turns[e.code]){e.preventDefault();selectTurn(turns[e.code]);}
  if(e.code==='Escape'&&started)pause();
});
function pause(){
  if(!ready)return;
  paused=true;audio.suspend(true);$('overlay').hidden=false;$('start').textContent='ПРОДОЛЖИТЬ';$('loading').textContent='Пауза';$('junction').hidden=true;
}
$('pause').addEventListener('click',pause);
$('start').addEventListener('click',()=>{
  if(!ready)return;
  audio.suspend(false);audio.unlock();paused=false;started=true;$('overlay').hidden=true;toast('Выбирайте направление у перекрёстка');
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&started)pause();});
function resize(){
  const w=root.clientWidth,h=root.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(THREE.MathUtils.degToRad(50)/2)/camera.aspect));camera.fov=Math.min(78,camera.fov);camera.updateProjectionMatrix();
}
addEventListener('resize',resize);resize();
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
async function boot(){
  const specs=[['b_lornament',39,26],['b_lglass',49,25],['b_rpanel',25,31],['b_rbrick',17,28],['t_pine',6,4],['t_spruce',6,4],['lamp',7,3.5],...landmarks.map(l=>[l.key,l.h,l.w])];
  let done=0;const count=specs.length+2;
  const report=()=>{$('loading').textContent='Загружаем город… '+Math.round(++done/count*100)+'%';};
  const modelPromises=specs.map(async([name,h,w])=>{
    try{models[name]=normalizedTemplate(await loader.loadAsync('assets/models/'+name+'.glb'),h,w);}catch(e){console.warn('Модель',name,e.message);}finally{report();}
  });
  const heroPromise=loader.loadAsync('assets/hero.glb').then(g=>player.setHero(g)).catch(e=>console.warn('Курьер',e.message)).finally(report);
  const carPromise=Promise.all([loader.loadAsync('assets/cars.glb').then(setCarModels),loadFleet(loader)]).catch(e=>console.warn('Машины',e.message)).finally(report);
  await Promise.all([...modelPromises,heroPromise,carPromise]);
  makeCity();makeTraffic();
  player.update(0,0);position(pose(route),0);updateHUD(pose(route));
  ready=true;$('start').disabled=false;$('loading').textContent='Город готов · 16 перекрёстков';
  // Read-only diagnostics for the independent browser smoke test.
  window.__cityPreview=()=>({ready,started,paused,distance:route.total,visits:route.visits,turns:route.turns,choice:route.choice,arc:!!route.arc,pose:pose(route),lane:player.st.lane,air:player.st.air,slide:player.st.slideT,money,goal:goals[goalIndex].name,calls:renderer.info.render.calls});
}
let last=performance.now(),hudTime=0;
function frame(t){
  requestAnimationFrame(frame);const dt=Math.min(.05,Math.max(0,(t-last)/1000));last=t;
  if(!ready)return;
  let p=pose(route);
  if(!paused){p=step(dt);hudTime+=dt;if(hudTime>.09){updateHUD(p);hudTime=0;}}
  renderer.render(scene,camera);
}
boot().catch(e=>{$('loading').textContent='Не удалось загрузить город. Обновите страницу.';console.error(e);});
requestAnimationFrame(frame);

}
