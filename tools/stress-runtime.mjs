// CPU integration test: production modules, GLBs and Three.js. DOM/Canvas/WebGL/audio/network adapters are intentionally mocked.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
const nativeFetch=globalThis.fetch;
class Element {
  constructor(tag='div'){this.tagName=tag.toUpperCase();this.style={setProperty(){}};this.dataset={};this.hidden=false;this.children=[];this.selectors=new Map();this.handlers={};this._classes=new Set();this.classList={add:(...a)=>a.forEach(v=>this._classes.add(v)),remove:(...a)=>a.forEach(v=>this._classes.delete(v)),contains:v=>this._classes.has(v),toggle:(v,b)=>{let x=b??!this._classes.has(v);x?this._classes.add(v):this._classes.delete(v);return x}};this.textContent='';this.width=1;this.height=1;}
  set innerHTML(s){this.html=s;this.children=[];this.selectors.clear();if(s.includes('<')){const el=new Element();el.hidden=/<[^>]*\bhidden\b[^>]*>/.test(s.split('>')[0]+'>');this.children.push(el);if(s.includes('id="lbName"'))nodes.set('lbName',el);}}
  get innerHTML(){return this.html||''}
  get firstElementChild(){return this.firstChild} get firstChild(){return this.children[0]??this.querySelector('first')}
  get lastChild(){return this.children.at(-1)??this.querySelector('last')}
  append(...args){this.children.push(...args)}
  after(...args){this.siblings=args}
  appendChild(e){this.append(e);return e}
  prepend(e){this.children.unshift(e)}
  replaceChildren(...args){this.children=args}
  remove(){}
  removeAttribute(k){this.attrs?.delete(k)}
  setAttribute(k,v){(this.attrs??=new Map()).set(k,String(v))} hasAttribute(k){return this.attrs?.has(k)??false}
  getAttribute(k){return this.attrs?.get(k)??null}
  focus(){}
  addEventListener(k,fn){(this.handlers[k]??=[]).push(fn)} removeEventListener(){}
  querySelector(s){if(!this.selectors.has(s))this.selectors.set(s,new Element());return this.selectors.get(s)}
  querySelectorAll(){return []}
  getContext(){const self=this;return new Proxy({canvas:self,measureText:s=>({width:String(s).length*16}),createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}),createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})}, {get:(o,k)=>o[k]??(()=>{}),set:(o,k,v)=>(o[k]=v,true)})}
}
const nodes=new Map(),doc=new Element('document');
doc.getElementById=id=>{if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id)};
doc.createElement=tag=>new Element(tag);doc.createElementNS=(ns,tag)=>new Element(tag);doc.documentElement=new Element('html');doc.body=new Element('body');doc.head=new Element('head');doc.hidden=false;
globalThis.document=doc;globalThis.window=globalThis;globalThis.self=globalThis;
globalThis.location=new URL('http://audit.local/index.html?'+(process.env.NORMAL?'':'debug=1&')+(process.env.OUTFIT_TEST?'light=day':process.env.QUERY||''));
globalThis.Path2D=class{moveTo(){} lineTo(){} closePath(){} arc(){} bezierCurveTo(){} quadraticCurveTo(){} rect(){}}; const NativeRequest=globalThis.Request; globalThis.Request=class extends NativeRequest{constructor(input,init){super(typeof input==="string"?new URL(input,location.href):input,init)}};
globalThis.innerWidth=390;globalThis.innerHeight=844;globalThis.devicePixelRatio=2;
globalThis.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
globalThis.addEventListener=(...a)=>doc.addEventListener(...a);
globalThis.dispatchEvent=e=>{for(const fn of doc.handlers[e.type]||[])fn(e)};
globalThis.removeEventListener=()=>{};
Object.defineProperty(globalThis,'navigator',{value:{userAgent:'Node audit Chrome',language:'ru',platform:'Linux'},configurable:true});
globalThis.Image=class {set src(s){this.width=this.naturalWidth=256;this.height=this.naturalHeight=s.startsWith('data:image/webp')?1:256;queueMicrotask(()=>this.onload?.())}};
globalThis.createImageBitmap=async blob=>({width:384,height:384,close(){}});
globalThis.ProgressEvent=class {constructor(type,opts){Object.assign(this,opts)}};
const storage=new Map([['astanaRush.lb',JSON.stringify({declined:true})]]);globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};
globalThis.fetch=async(input,opts)=>{
 const url=new URL(input instanceof Request?input.url:input,location.href);
 if(url.protocol==='blob:'||url.protocol==='data:')return nativeFetch(input,opts);
 if(url.host!=='audit.local')return new Response('',{status:503});
 try{return new Response(await readFile(resolve(root,'.'+decodeURIComponent(url.pathname))),{status:200})}catch{return new Response('',{status:404})}
};
// No real timers accumulating during accelerated simulation. Flush scheduled callbacks according to simulated time.
let now=0, timerId=0;const timers=new Map();
globalThis.setTimeout=(f,ms=0,...args)=>{const id=++timerId;timers.set(id,{at:now+ms,f:()=>f(...args)});return id};
globalThis.clearTimeout=id=>timers.delete(id);
globalThis.setInterval=()=>0;globalThis.clearInterval=()=>{};
let raf=[];globalThis.requestAnimationFrame=f=>(raf.push(f),raf.length);
globalThis.__boot={stage:'boot',failed:false,lost:false,fail(e){this.failed=true;throw e},context(v){this.lost=v}};
let ready=false;globalThis.__loadDone=()=>{ready=true};globalThis.__loadProgress=()=>{};
const lib=pathToFileURL(resolve(root,'lib/three.module.min.js')).href;
const wrapper='data:text/javascript,'+encodeURIComponent('export * from '+JSON.stringify(lib)+';export class WebGLRenderer {constructor(){this.domElement=document.createElement("canvas");this.shadowMap={};this.info={memory:{geometries:0,textures:0},render:{calls:0,triangles:0}};this.ratio=1;this.firstRatios=[]}setPixelRatio(v){this.ratio=v}getPixelRatio(){return this.ratio}setSize(){}render(scene,camera){if(this.firstRatios.length<8&&this.firstRatios.at(-1)!==this.ratio)this.firstRatios.push(this.ratio);scene.updateMatrixWorld();camera.updateMatrixWorld()}}');
registerHooks({resolve(specifier,context,nextResolve){
 if(specifier==='three')return {url:wrapper,shortCircuit:true};
 if(specifier.startsWith('three/addons/'))return {url:pathToFileURL(resolve(root,'lib/jsm',specifier.slice(13))).href,shortCircuit:true};
 return nextResolve(specifier,context);
}});
let rnd=Number(process.env.SEED||42);Math.random=()=>((rnd=(Math.imul(rnd,1664525)+1013904223)>>>0)/4294967296);
let tgApp, tgCalls, tgEvents;
if(process.env.TELEGRAM_TEST){
 tgCalls=[];tgEvents={};
 tgApp={initData:'mock',initDataUnsafe:{user:{language_code:'en'}},isActive:true,isFullscreen:false,viewportStableHeight:844,safeAreaInset:{top:30,bottom:18},contentSafeAreaInset:{top:32},
  isVersionAtLeast:()=>true,onEvent(e,fn){(tgEvents[e]??=[]).push(fn)},emit(e,data){for(const fn of tgEvents[e]||[])fn(data)},
  requestFullscreen(){tgCalls.push('fullscreen');this.isFullscreen=true;this.emit('fullscreenChanged')},
  exitFullscreen(){tgCalls.push('exitFullscreen');this.isFullscreen=false;this.emit('fullscreenChanged')},
  openTelegramLink(url){tgCalls.push(url)}};
 for(const key of ['ready','expand','setHeaderColor','setBackgroundColor','setBottomBarColor','disableVerticalSwipes','enableVerticalSwipes','enableClosingConfirmation','disableClosingConfirmation'])tgApp[key]=()=>tgCalls.push(key);
 globalThis.Telegram={WebApp:tgApp};
 await import('../src/telegram-bridge.js');
 await globalThis.__astanaTelegramReady;
 assert(globalThis.__astanaTelegram?.active);
}
if(process.env.NAME_TEST){
 storage.delete('astanaRush.lb');
 (await import('../src/config.js')).CFG.timeStart=2;
}
let stampIds;
if(process.env.EXTRAS_TEST){
 const source=await readFile(resolve(root,'src/passport.js'),'utf8');
 stampIds=Array.from(source.matchAll(/^  \['(\w+)',/gm),m=>m[1]);
 assert.equal(stampIds.length,21);
 if(process.env.EXTRAS_TEST==='saved')localStorage.setItem('astanaRush.passport',JSON.stringify(Object.fromEntries(stampIds.map(id=>[id,1]))));
}
await import('../src/main.js');
const g=window.__game;
assert(g);
function frame(dt){
 now+=dt*1000;
 for(const [id,t] of timers)if(t.at<=now){timers.delete(id);t.f()}
 if(raf.length){const fns=raf;raf=[];for(const fn of fns)fn(performance.now()+now)}
}
for(let i=0;i<3000&&!ready;i++){await new Promise(r=>setImmediate(r));if(raf.length)frame(.016)}
assert(ready,'game did not reach ready state');
if(process.env.WARM_MENU)for(let i=0;i<24;i++)frame(1/60);
if(process.env.POOL_TEST){
 const {track,scene}=g;
 for(let i=0;i<24;i++)frame(1/60);
 const keys=['rover','truck','truck','hatch','plow','plow','plow','sweeper','sweeper','trench'];
 const spawn=()=>keys.map((key,i)=>track.spawn(key,0,i===1?100:300+i*15).obj);
 track.changeRoad(0);
 const before={...track.made}, start=scene.children.length;
 const t=process.hrtime.bigint(), first=spawn();
 const elapsed=Number(process.hrtime.bigint()-t)/1e6;
 console.log('First traffic batch ms',elapsed);
 assert.equal(scene.children.length,start+first.length);
 assert.equal(new Set(first).size,keys.length);
 for(const obj of first)assert.equal(obj.parent,scene);
 assert.equal(first[1].userData.poolKey,'truck/local');
 assert.equal(first[2].userData.poolKey,'truck');
 assert.deepEqual(track.made,before);
 for(let i=0;i<12;i++){
   track.changeRoad(0);
   for(const obj of first)assert.equal(obj.parent,null);
   for(const obj of spawn())assert(first.includes(obj));
   assert.deepEqual(track.made,before);
 }
 console.log('OK: traffic warmup, separate local trucks and reuse across 12 road resets');
 process.exit(0);
}
if(process.env.TELEGRAM_TEST){
 assert.equal(doc.documentElement.lang,'en');
 assert.equal(g.perf.level,0,'Telegram enters the menu with high graphics');
 assert.deepEqual(g.renderer.firstRatios.slice(-2),[1.25,2],'low warm-up followed by a real high-quality frame before menu');
 assert.equal(doc.getElementById('game').style.height,'764px');
 assert(tgCalls.includes('ready')&&tgCalls.includes('expand'));
 assert.equal(doc.getElementById('menuInstall').hidden,true);
 g.startGame();assert.equal(g.state,'run');assert(tgCalls.includes('fullscreen')&&tgCalls.includes('disableVerticalSwipes'));
 for(let i=0;i<30;i++)frame(1/60);
 tgApp.emit('deactivated');assert.equal(doc.getElementById('pause').hidden,false);
 const distance=g.player.st.distance;for(let i=0;i<60;i++)frame(1/60);
 assert.equal(g.player.st.distance,distance);assert(tgCalls.includes('enableVerticalSwipes'));
 tgApp.emit('activated');assert.equal(doc.getElementById('pause').hidden,false);
 g.setPause(false);
 for(let i=0;i<60;i++)frame(1/60);
 assert(g.player.st.distance>distance,'manual resume should continue run');
 tgApp.viewportStableHeight=790;tgApp.emit('viewportChanged',{isStateStable:true});frame(1/60);
 assert.equal(doc.getElementById('game').style.height,'710px');
 assert(globalThis.__astanaTelegram.share('Test run'));
 assert(tgCalls.some(v=>v.includes('https%3A%2F%2Ft.me%2FAstanaRushBot')));
 assert.equal(__boot.failed,false);
 console.log('OK: production main + mocked Telegram SDK (language, safe viewport, fullscreen, game swipe controls, background pause, resume, resize and chat share)');
 process.exit(0);
}
if(process.env.NAME_TEST){
 assert(process.env.NORMAL,'use NORMAL=1');
 const {leaderboard}=await import('../src/leaderboard.js');
 const nm=doc.getElementById('lbName'),btn=doc.getElementById('oName');
 const finish=id=>{
   for(const fn of doc.getElementById(id).handlers.click||[])fn();
   assert.equal(g.state,'run');
   for(let i=0;i<160&&g.state!=='over';i++)frame(.05);
   assert.equal(g.state,'over');
   assert(g.player.st.distance<150);
   console.log('Finish',Math.floor(g.player.st.distance),'m');
 };
 finish('start');
 assert(!nm.hidden && !btn.hidden);
 nm.querySelector('.skip').onclick();await Promise.resolve();
 assert(nm.hidden && leaderboard.declined);
 finish('again');assert(nm.hidden && !btn.hidden);
 btn.onclick();assert(!nm.hidden);
 nm.querySelector('input').value='   ';nm.querySelector('.close').onclick();assert(!nm.hidden);
 nm.querySelector('input').value='Дәурен';nm.querySelector('.close').onclick();await Promise.resolve();
 assert(nm.hidden && !leaderboard.declined && btn.textContent.includes('Дәурен'));
 assert.equal(JSON.parse(storage.get('astanaRush.lb')).name,'Дәурен');
 finish('again');assert(nm.hidden);btn.onclick();assert(!nm.hidden);
 nm.querySelector('.skip').onclick();await Promise.resolve();assert(!leaderboard.declined);
 btn.onclick();nm.querySelector('input').value='Алма';nm.querySelector('.close').onclick();await Promise.resolve();
 assert.equal(leaderboard.name,'Алма');
 console.log('OK: short runs, opt out, manual entry, validation, rename, offline save');
 process.exit(0);
}
if(process.env.NORMAL){
 assert(Object.isFrozen(g));assert.equal(g.sim,undefined);assert.equal(g.god,undefined);
 for(const fn of doc.getElementById('start').handlers.click||[])fn();
 assert.equal(g.state,'run');const d=g.player.st.distance;
 for(let i=0;i<120;i++)frame(1/60);
 assert(g.player.st.distance>d);assert.equal(__boot.failed,false);
 console.log('OK: normal production path, user start action, actual frame loop and diagnostic isolation');
 process.exit(0);
}
let skinned=0;g.player.object.traverse(o=>{if(o.isSkinnedMesh)skinned++});
assert(skinned>0,'hero must use loaded GLB, not fallback');
console.log('Ready with actual GLB parsing; hero skinned meshes:',skinned,'initial scene children:',g.scene.children.length);
g.startGame();assert.equal(g.state,'run');
g.god=true;g.timeLeft=100000;
if(process.env.EXTRAS_TEST){
 const {progress}=await import('../src/progress.js');
 const {laneX}=await import('../src/config.js');
 const {NAURYZ}=await import('../src/festive.js');
 const {passport,flags}=g.landmarks.extras, track=g.track;
 assert.equal(passport.total,21);
 if(process.env.EXTRAS_TEST==='saved'){
   assert.equal(passport.count,21);assert(progress.owns('passport'));console.log('OK saved passport');process.exit(0);
 }
 assert(!progress.owns('passport'));
 for(const id of stampIds){assert(!progress.owns('passport'));passport.visit(id)}
 assert(progress.owns('passport') && progress.wear('passport'));
 assert(flags.list.some(f=>f.dist===300));
 let fireworks=0,storms=0;
 g.audio.firework=()=>fireworks++;g.audio.blizzard=()=>storms++;
 g.sim(.15,.03);
 const collect=track.collectPower;
 track.collectPower=()=>({type:'baursak'});
 g.sim(.01,.02);track.collectPower=collect;
 assert(!('dog' in g.landmarks.extras));
 assert(g.slowTime.left>0);
 track.addCoinAt(0,5,.88);
 assert.equal(track.collect(100,0,1,0),0);
 assert.equal(track.collect(laneX(0),0,1,5),1);
 assert.equal(track.collect(laneX(0),0,1,5),0);
 g.sim(7,.04);
 if(!NAURYZ){
   assert(g.weather.blizzard>0);assert.equal(storms,1);assert(fireworks>0);
 }
 for(const mode of ['wide','yard','park','classic']){
   g.selectRoad(0,mode);track.changeRoad(0);track.quiet=false;
   track.spawn('bus',0,30);
   for(let d=0;d<500;d+=2){
     track.update(.1,d,20,true,1,0,0,d<200?.01:1);
     assert(!track.obstacles.some(o=>Math.abs(o.x-laneX(0))<=o.p.w/2+.2),mode);
   }
 }
 g.restart();g.god=true;g.timeLeft=10000;
 const drink=NAURYZ?'kozhe':'kumys';
 let found;
 for(let i=0;i<500 && !found;i++){
   g.sim(.5,.05);found=track._powers.find(p=>p.type===drink);
 }
 assert(found,drink);
 found.s=g.player.st.distance;found.x=g.player.st.x;g.player.st.energy=0;
 g.sim(.01,.02);
 assert(found.taken && g.player.st.energy>0);
 console.log('OK 21 stamps, baursak, coin, 300m flag, four storm routes,',drink,{storms,fireworks});
 process.exit(0);
}
if(process.env.GESTURE_TEST){
 const p=g.player,s=p.st;
 g.selectRoad(0,'classic');
 const T=window.__THREE;
 const pos=name=>p.object.getObjectByName('mixamorig9'+name).getWorldPosition(new T.Vector3());
 const tick=(obs=[],wind=null,speed=12)=>p.update(1/60,speed,obs,wind);
 const start=()=>{p.reset();s.menu=false;for(let i=0;i<20;i++)tick()};
 const shape={w:1.82,y1:1.5,len:4.4,top:[[0,1,1],[1,3.4,1.5],[3.4,4.4,1]]};
 const car={type:'car',x:0,s:0,p:shape,obj:{rotation:{y:0}}};
 start();g.track.changeRoad(s.distance);
 let bus;
 for(let i=0;i<20 && bus?.type!=='bus';i++)bus=g.track.spawn('bus',0,s.distance);
 assert.equal(bus.type,'bus');
 s.y=bus.p.y1;p.setGround(g.track.groundAt(s.x,s.y,s.distance));
 for(let i=0;i<25;i++)tick([bus]);
 const span=pos('RightHand').x-pos('LeftHand').x;

 assert(p.gesture.bus>.95 && span>.7);
 start();car.x=1.45;car.s=s.distance+.9;
 for(let i=0;i<10;i++)tick([car]);
 assert(p.gesture.dodge<-.6 && s.lane===0 && s.x===0);
 const away=pos('Head').x;
 start();for(let i=0;i<10;i++)tick();
 assert(away<pos('Head').x-.03,'lean away from the car on the right');
 start();for(let i=0;i<32;i++)tick([],{phase:'gust',t:i/60});
 const head=pos('Head'),glove=pos('RightHand');

 assert(glove.distanceTo(head)<.34);
 start();let adjusted=false;
 for(let i=0;i<1000;i++){
   tick();
   if(p.gesture.strap>.9){adjusted=true;assert(pos('RightHand').distanceTo(pos('RightArm'))<.32);break;}
 }
 assert(adjusted);
 start();const variants=new Set();
 for(let i=0;i<3;i++){
   p.act('jump');for(let j=0;j<20;j++)tick();
   variants.add(p.gesture.variant);
   assert(Math.abs(s.y-g.CFG.jumpHeight)<.02);
   for(let j=0;j<35;j++)tick();
 }
 assert.equal(variants.size,3);
 start();car.x=0;car.s=s.distance+1.22;p.act('jump');
 let gap=Infinity;
 for(let i=0;i<18;i++){
   tick([car]);
   const a=p.gesture;
   if(a.vault>.3){
     const hand=pos('RightHand');
     if(hand.z>=s.distance-car.s-1 && hand.z<=s.distance-car.s)gap=Math.min(gap,Math.abs(hand.y-1));
   }
 }
 console.log('contact',gap);
 assert(gap<.17);p.reset();assert.equal(p.gesture.vault,0);
 console.log('OK: six courier movements, unchanged jump height and lane');
 process.exit(0);
}
if(process.env.CONTROLS_TEST){
 const {createInput}=await import('../src/input.js');
 const el=new Element(), input=createInput(el);
 el.clientWidth=390;
 const swipe=(dx,dy)=>{
   const e={pointerId:1,isPrimary:true,button:0,target:{closest:()=>false},preventDefault(){},clientX:100,clientY:120};
   el.handlers.pointerdown[0](e);
   e.clientX+=dx;e.clientY+=dy;
   el.handlers.pointermove[0](e);
   el.handlers.pointerup[0](e);
 };
 const p=g.player,s=p.st;
 g.selectRoad(0,'classic');
 for(const action of ['jump','slide']){
   p.reset();
   swipe(40,0);swipe(40,0);swipe(40,0);
   swipe(0,action==='slide'?50:-50);
   assert.equal(input.next(s),'right');p.act('right');
   assert.equal(input.next(s),action);
   assert.equal(input.next(s),undefined);
   p.update(.15,14);
   assert.equal(input.next(s),'right');
   assert.equal(input.next(s),undefined);
 }
 const arms=[];
 p.object.traverse(o=>{if(o.isBone && /(?:Left|Right)Arm$/.test(o.name))arms.push(o)});
 assert(arms.length>=2);
 for(const hz of [30,60,90,120]){
   p.reset();s.menu=false;
   const dt=1/hz;
   p.act('right');
   for(let i=0;i<Math.round(.05*hz);i++)p.update(dt,16);
   const x=s.x;
   assert(x>0 && x<1.1);
   p.act('left');
   assert.equal(s.x,x);
   let elapsed=0,prev=x;
   while(s.laneT<1 && elapsed<.2){
     p.update(dt,16);elapsed+=dt;
     assert(s.x<=prev && s.x>=0);
     prev=s.x;
   }
   assert.equal(s.x,0);
   assert(elapsed<=.1);
   p.act('right');p.update(.10,16);
   assert(s.laneT<1);
   p.update(.05,16);
   assert.equal(s.laneT,1);
   p.act('jump');
   for(let i=0;i<hz*2;i++){
     if(i===Math.round(hz*.35))p.act('slide');
     p.update(dt,26);
     for(const arm of arms)assert(Math.abs(arm.quaternion.length()-1)<.001);
   }
   assert.equal(s.air,false);assert.equal(s.slideT,0);
   console.log('OK reversal',hz,'Hz',Math.round(elapsed*1000),'ms');
 }
 console.log('OK: pointer queue, reversal, full step, arm rotations and slide recovery');
 process.exit(0);
}
if(process.env.FRAME_TEST){
 const times=[],slow=[],n=Number(process.env.STEPS||1500),dt=1/60;
 for(const mode of ['classic','wide','yard','park']){
   const switched=process.hrtime.bigint();
   g.selectRoad(g.player.st.distance,mode);
   console.log("road",mode,"ms", Number(process.hrtime.bigint()-switched)/1e6);
   for(let i=0;i<n;i++){
     if(i%97===0)g.act(['jump','right','slide','left'][Math.floor(i/97)%4]);
     const a=process.hrtime.bigint();
     g.sim(dt,dt,true);
     const ms=Number(process.hrtime.bigint()-a)/1e6;
     times.push(ms);
     if(ms>8)slow.push([+ms.toFixed(2),mode,i,Math.round(g.player.st.distance)]);
     if(i%60===0)check();
   }
 }
 times.sort((a,b)=>a-b);
 console.log('CPU ms incl. matrices without GPU',times.length,[.5,.95,.99,.999].map(p=>+times[Math.floor(times.length*p)].toFixed(3)),times.filter(x=>x>16.67).length,'over 16.67ms',slow.sort((a,b)=>b[0]-a[0]).slice(0,6));
 process.exit(0);
}
if(process.env.ARCH_TEST){
 const {Box3}=window.__THREE;
 const lots=g.scene.children.filter(o=>o.name==='Street lot');
 assert.equal(lots.length,12);
 const expected=['Emerald Quarter','Moscow','Paris Quarter','English Quarter','Garden Residences'];
 const seen=new Set();
 function check(){
  g.scene.updateMatrixWorld(true);
  for(const side of [-1,1]){
   const plots=lots.filter(o=>Math.sign(o.position.x)===side);
   const spans=plots.map(plot=>{
    const house=plot.children.find(o=>o.isGroup);
    assert(house);
    if(plot.visible)seen.add(house.name);
    plot.updateWorldMatrix(true,true);
    const bounds=new Box3().setFromObject(house);
    assert(bounds.min.y>=-.02 && Number.isFinite(bounds.max.y));
    return bounds;
   }).sort((a,b)=>a.min.z-b.min.z);
   for(let j=1;j<spans.length;j++)assert(spans[j].min.z-spans[j-1].max.z>.99,'overlap between adjacent buildings '+JSON.stringify(spans.map(a=>[a.min.z,a.max.z])));
  }
 }
 for(const night of [false,true]){
  g.restart();g.god=true;g.timeLeft=100000;g.weather.set(false,night);
  seen.clear();check();
  for(const name of expected){
   assert(seen.has(name),'missing '+name);
   const model=g.scene.getObjectByName(name);
   let count=0,lit=0;
   model.traverse(o=>{if(o.isMesh){count++;if(o.material.userData.lightsOn)lit++;}});
   assert(count<=15 && (night?lit>0:lit===0),name+' lighting or mesh budget '+count);
  }
  for(const mode of ['yard','wide','classic','park']){
   g.selectRoad(g.player.st.distance,mode);
   for(let i=0;i<20;i++){g.sim(1,.05);check();}
  }
  console.log('OK architecture',night?'night':'day',Math.round(g.player.st.distance));
 }
 process.exit(0);
}
if(process.env.TRIUMPH_TEST){
 const {Box3,Vector3}=window.__THREE;
 for(let i=0;i<3;i++){
  g.restart();g.sim(.25,.05);
  const tower=g.scene.getObjectByName('Triumph Astana');
  assert(tower && tower.parent.visible && tower.parent.position.x<0);
  const bounds=new Box3().setFromObject(tower),size=bounds.getSize(new Vector3());
  assert(size.y>55 && size.z<26 && bounds.min.y>=0 && bounds.max.x<-6);
  let windows=0,meshes=0;
  g.weather.set(false,true);
  tower.traverse(m=>{if(m.isMesh){meshes++;if(m.material.userData.lightsOn)windows++;}});
  assert(windows>=4 && meshes<=10);
  g.weather.set(true,false);
  console.log('OK: tower on left, warm night lights, bounds',size.toArray(),meshes);
 }
 process.exit(0);
}
if(process.env.BUILDER_TEST){
 const obj=g.scene.getObjectByName('Site engineer');assert(obj);
 const plans=obj.getObjectByName('Floor plan'),tube=obj.getObjectByName('Rolled drawings');
 const head=obj.getObjectByName('mixamorig1Head'),helmet=obj.getObjectByName('Ch17_Helmet');
 assert(head && helmet && obj.getObjectByName('Safety glasses'));
 const kinds=new Set(),words=new Set(),samples={};
 let lastZ=0,previous='',prevD=0;
 for(let i=0;i<1800;i++){
  g.sim(.05,.05);
  const bubble=doc.getElementById('streetTalk');
  if(!bubble.hidden && ['rush','plans'].includes(bubble.dataset.kind))words.add(bubble.textContent);
  if(!obj.visible){previous='';continue;}
  const job=obj.userData.job,d=g.player.st.distance;
  if(!kinds.has(job))console.log('Builder pose',job,Math.round(d));
  kinds.add(job);
  assert.equal(plans.visible,job==='plans');
  assert.equal(tube.visible,job==='rush');
  const handProp=plans.visible?plans:tube;
  assert(handProp.position.y>.35 && handProp.position.y<1.95);
  if(previous===job && Math.abs(obj.position.z-lastZ)<3){
    const pace=(obj.position.z-lastZ-d+prevD)/.05;
    assert(Math.abs(pace-(job==='rush'?3.25:0))<.01);
    samples[job]=(samples[job]||0)+1;
  }
  previous=job;lastZ=obj.position.z;prevD=d;
 }
 console.log('Engineer',samples,[...words]);
 assert(samples.rush>5 && samples.plans>5);
 g.restart();g.sim(.2,.05);
 assert.equal(g.scene.children.filter(o=>o.name==='Site engineer').length,1);
 process.exit(0);
}
if(process.env.REPLY_TEST){
 const venue=location.searchParams.get('venue');
 const node=doc.getElementById('streetTalk');
 for(const kind of venue==='client'?['client','express','late','miss']:[venue,'miss']){
  g.restart();g.god=true;g.timeLeft=100000;
  g.dv.left=kind==='express'||kind==='miss';
  g.player.forceLane(kind==='miss'?0:g.dv.left?g.avenue.leftWalk:2);
  g.sim(.7,1/60);
  g.teleport(g.deliveryS(0)-11);g.sim(.1,.02);
  if(kind==='late'||kind==='express'){g.dv.tier='express';g.dv.remaining=kind==='late'?.015:15;}
  g.teleport(g.deliveryS(0)-.75);g.sim(.52,.02);
  assert.equal(node.dataset.kind,kind);
  assert(!node.hidden && !node.style.transform.includes('NaN'));
  assert.equal(g.dv.count,kind==='miss'?0:1);
  console.log('OK:',kind,node.textContent);
  g.sim(1.8,.03);assert(node.hidden);
 }
 process.exit(0);
}
if(process.env.FLOW_TEST){
 const voices=new Set();
 for(const mode of ['classic','wide','yard','park']){
  g.restart();g.god=true;g.timeLeft=100000;g.selectRoad(0,mode);
  const cars=new Set(),speech=new Set(),durations=new Map();let visible=0,closing=0;
  for(let i=0;i<1200;i++){
   g.sim(.05,.05);
   for(const o of g.track.obstacles){
    if(!o.k || !['car','truck','bus'].includes(o.type) || o.s<g.player.st.distance || o.s-g.player.st.distance>80)continue;
    visible++;cars.add(o);closing+=Math.abs(o.k);
   }
   const bubble=doc.getElementById('streetTalk');
   if(!bubble.hidden && bubble.textContent){
     assert(!bubble.style.transform.includes('NaN'));
     speech.add(bubble.textContent);voices.add(bubble.dataset.kind);
     durations.set(bubble.textContent,(durations.get(bubble.textContent)||0)+1);
     if(mode==='park')assert.notEqual(bubble.dataset.kind,'car','park has no driver dialogue');
   }
  }
  console.log(mode,cars.size,+(visible/1200).toFixed(2),+(closing/Math.max(visible,1)).toFixed(2),[...durations.values()].map(n=>n/20));
  if(mode==='park')assert.equal(cars.size,0);
  assert(speech.size>1);
 }
 assert(voices.has('car') && voices.has('walk'));
 process.exit(0);
}
if(process.env.ROVER_TEST){
 for(const mode of ['classic','wide','yard','park']){
  g.restart();g.god=true;g.timeLeft=100000;
  g.selectRoad(0,mode);g.track.quiet=false;
  let robot,delta=0;
  for(let i=0;i<920;i++){
   g.sim(.05,.05);
   robot=g.track.obstacles.find(o=>o.rover);
   if(!robot)continue;
   const r=robot.rover;
   delta=Math.max(delta,Math.abs(robot.x-r.from));
   if(robot.s-g.player.st.distance<2)break;
  }
  assert(robot && robot.s<450,mode+' needs an early robot');
  assert(delta>2 && robot.warned && robot.obj.visible);
  const {from,to}=robot.rover;
  assert.equal(robot.x,to);
  assert.equal(g.track.hit(to,0,1.7,robot.s),robot);
  assert(!g.track.hit(to,1.1,1.7,robot.s));
  assert(!g.track.hit(from,0,1.7,robot.s));
  console.log('OK: robot crossing, warning, impact, jump, dodge',mode,Math.round(robot.s));
 }
 process.exit(0);
}
if(process.env.OUTFIT_TEST){
 const original=g.player.outfit,collect=g.track.collectPower;
 const mesh=g.player.object.getObjectByName('Ch31_Sweater');
 assert(mesh);
 let model=mesh;while(model && !model.userData.outfitRig)model=model.parent;
 const rig=model.userData.outfitRig;
 assert(rig?.head && rig.neck && rig.parts.sweater);
 const flash=doc.getElementById('flash');
 for(const [winter,night,rain,mode] of [[true,false,false,'snow'],[false,true,true,'rain'],[false,false,false,'sun'],[false,true,false,'mild']]){
   g.weather.set(winter,night,rain);
   const before=rig.head.children.length-rig.extras.filter(e=>e.parent===rig.head).length;
   let first;
   for(let i=0;i<3;i++){
     g.track.collectPower=()=>({type:'outfit'});
     g.sim(.016,.016);g.track.collectPower=collect;
     assert.equal(g.player.outfit.id,mode+(i%2));
     assert(!flash.classList.contains('on'));
     assert(g.player.object.visible && !model.parent.visible);
     assert.equal(rig.head.children.length,before+({snow:1,rain:1,sun:2,mild:0})[mode]);
     if(!i)first=mesh.material;
     if(i===2)assert.equal(mesh.material,first);
     g.sim(.1,.02);
     assert(model.parent.visible);
   }
 }
 g.restart();assert.equal(g.player.outfit,original);
 assert(model.parent.visible);
 console.log('OK: weather pickups, local blink, accessories, cache, wardrobe reset');
 process.exit(0);
}
if(process.env.PARK_TEST){
 assert(g.avenue.park,'use QUERY=park=1');
 const groves=()=>g.scene.children.filter(o=>o.name==='Park grove');
 const count=groves().length;
 assert(count>0);
 let seen=0;
 for(const mode of ['park','yard','park','wide','classic','park']){
   g.selectRoad(g.player.st.distance,mode);
   for(let i=0;i<80;i++){
     g.sim(.05,.05);
     assert.equal(g.avenue.mode,mode);
     assert(Number.isFinite(g.player.st.x));
     assert.equal(groves().length,count);
     if(mode==='park'){
       for(const o of g.track.obstacles){
         assert(!o.obj.userData.vehicle);
         seen++;
       }
     }else assert(!groves().some(o=>o.visible));
   }
 }
 assert(seen>0);
 g.restart();g.sim(.1,.05);
 assert.equal(groves().length,count);
 assert(g.avenue.park);
 assert.equal(g.scene.children.filter(o=>o.name==='Park entrance').length,1);
 console.log('OK: park start, transitions, traffic exclusion, object reuse and restart');
 process.exit(0);
}
if(process.env.MEGA_TEST||process.env.KERUEN_TEST){
 const {Box3}=window.__THREE;
 const types=[
   {make:'megaSilkWay',previous:'nurAlem',gap:155,name:'MEGA Silk Way',flag:'mega',prevLabel:'НҰР ӘЛЕМ · EXPO',label:'MEGA SILK WAY'},
   {make:'keruen',previous:'baiterek',gap:170,name:'Keruen',flag:'keruen',prevLabel:'БӘЙТЕРЕК',label:'КЕРУЕН'}
 ];
 const verifyPlan=()=>{
   const stops=Array.from({length:18},(_,k)=>g.deliveryS(k));
   assert(stops.every((s,i)=>i===0||s>stops[i-1]),'delivery distances increase');
   const plan=g.landmarks.plan;
   const result={};
   for(const type of types){
     const malls=plan.filter(it=>it.make?.name===type.make&&it.s<stops.at(-1)-100);
     assert(malls.length>0,type.name+' appears on the first left-bank route');
     for(const mall of malls){
       const i=plan.indexOf(mall);
       assert.equal(plan[i-1].make?.name,type.previous);
       assert.equal(mall.s-plan[i-1].s,type.gap);
       assert.equal(mall.side,1);assert.equal(mall.district,'left');
       assert.equal(g.landmarks.mallAt(mall.s),type.name);
       assert(g.landmarks.clear(1,mall.s,'building'));
       assert(stops.includes(mall.s),'real planned delivery at '+type.name+' entrance, distance '+mall.s);
     }
     result[type.flag]=malls[0];
   }
   return result;
 };
 const malls=verifyPlan();
 const type=types.find(t=>new URLSearchParams(location.search).has(t.flag));
 if(type){
   const mall=malls[type.flag];
   assert.equal(g.deliveryS(0),mall.s);
   assert.equal(g.dv.mall,type.name);assert.equal(g.dv.left,false);
   assert.equal(g.landmarks.update(mall.s-type.gap-45).name,type.prevLabel);
   assert.equal(g.landmarks.update(mall.s-100).name,type.label);
   const building=g.scene.children.find(o=>o.userData[type.flag]);
   assert(building?.visible);
   const bounds=new Box3().setFromObject(building);
   assert(bounds.min.x>g.CFG.roadHalf+g.CFG.sidewalk-.02,'mall does not overlap the playable sidewalk');
   assert(bounds.max.y>=16&&bounds.max.y<22,'low wide retail building');
   let meshes=0;const materials=new Set();
   building.traverse(o=>{if(o.isMesh){meshes++;for(const m of [].concat(o.material))materials.add(m);}});
   assert(meshes<=18,'mobile-friendly baked geometry');
   g.landmarks.setNight(true,0x101c36);g.landmarks.update(mall.s-90);
   assert([...materials].some(m=>m.userData.nightEdge&&m.emissiveIntensity>2),'night roofline');
   assert([...materials].some(m=>m.userData.nightWindows&&m.userData.baseE.getHex()!==0),'lit glass');
   g.landmarks.setNight(false,0xcfe8f7);g.landmarks.update(mall.s-90);
   assert([...materials].some(m=>m.userData.nightWindows&&m.userData.baseE.getHex()===0));
   g.player.forceLane(2);g.sim(.7,1/60);
   g.teleport(mall.s-.75);const before=g.dv.earned;
   g.sim(.5,1/60);
   assert.equal(g.dv.phase,'hand');assert.equal(g.dv.count,1);assert(g.dv.earned>before);
   console.log(type.name+' preview',JSON.stringify({distance:mall.s,meshes,minX:bounds.min.x,maxY:bounds.max.y,deliveryPaid:g.dv.earned-before}));
 }
 for(let i=0;i<6;i++){g.restart();g.god=true;g.timeLeft=100000;verifyPlan();}
 console.log('OK: paired EXPO and Baiterek landmarks, deliveries at both malls, low mesh count and night lighting');
 process.exit(0);
}
if(process.env.TAXI_TEST){
 const counts={},ordinary=[],cobalts=[],merged=new Set(),sampled=new WeakSet();
 for(const mode of ['classic','wide','yard']){
  g.restart();g.god=true;g.timeLeft=100000;
  g.teleport(0);g.selectRoad(0,mode);g.track.changeRoad(0);
  let k=0;while(g.deliveryS(k)<2400)k++;
  g.dv.k=k;g.dv.phase='idle';g.dv.slow=1;g.track.quiet=false;
  const seen=new Map();let overlaps=0;
  for(let i=0;i<1750;i++){
   g.sim(.05,.05);
   const cars=g.track.obstacles.filter(o=>o.obj.userData.vehicle);
   for(const o of cars){
    const fast=['cobalt','taxi'].includes(o.obj.userData.model);
    if(o.type==='car' && o.k<0 && !sampled.has(o)){
      sampled.add(o);
      (fast?cobalts:ordinary).push(-o.k);
      if(fast && o.merge)merged.add(o);
    }
    const w=o.taxiWeave;if(!w)continue;
    assert(w.meet>=0 && -o.k>.4,'weaving taxis should be fast');
    assert.equal(o.obj.userData.model,'taxi','event uses Cobalt taxi');
    let h=seen.get(o);
    if(!h){h={meet:Math.round(w.meet),max:0,done:false,signs:new Set(),legs:w.legs,previous:o.x};seen.set(o,h);}
    h.max=Math.max(h.max,Math.abs(o.x-w.base)/Math.abs(w.dx));
    h.done ||= w.done;
    if(Math.abs(o.x-h.previous)>.0001)h.signs.add(Math.sign(o.x-h.previous));h.previous=o.x;
    if(w.done)assert(Math.abs(o.x-w.base)<.01,'returns to lane');
    if(w.done)continue;
    for(const other of cars){
     if(o===other||Math.abs(other.x-o.x)>(other.p.w+o.p.w)/2-.12)continue;
     if(Math.min(other.s+other.p.len,o.s+o.p.len)-Math.max(other.s,o.s)>.15){
      if(overlaps<3)console.log('TAXI OVERLAP',mode,Math.round(g.player.st.distance),JSON.stringify([o,other].map(x=>({lane:x.lane,x:x.x,s:x.s,len:x.p.len,k:x.k,type:x.type,merge:x.merge?.source}))));
      overlaps++;
     }
    }
   }
  }
  const events=[...seen.values()].map(h=>({...h,signs:[...h.signs]}));
  console.log('Taxi events',mode,JSON.stringify(events),'overlaps:',overlaps);
  assert(events.some(h=>h.meet<600&&h.max>.95&&h.done&&h.signs.length===2),mode+' must have a completed early weave');
  assert.equal(overlaps,0,mode+' weaving taxi must not intersect traffic');
  counts[mode]=events.length;
 }
 const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
 assert(new Set(ordinary.map(k=>Math.round(k*100))).size>=5);
 assert(mean(cobalts)>mean(ordinary) && merged.size>0);
 console.log('Relative speed',mean(ordinary),mean(cobalts),'Cobalt merges',merged.size);
 console.log('OK: Cobalt weaving from the beginning',JSON.stringify(counts));
 process.exit(0);
}
if(process.env.SUITCASE_TEST){
 g.selectRoad(0,'classic');
 const seen=new Set();let picked=false,observedFall=false,landed=false;
 let target=null,startY=null;
 const money=()=>Number(doc.getElementById('earn').textContent.replace(/[^0-9]/g,''));
 for(let i=0;i<10000&&!picked;i++){
  const before=money();
  g.sim(.05,.05);
  if(target?.taken){
   const after=money();
   assert(after-before>=target.value,'cash suitcase reward credited');
   assert(target.value>=10000&&target.value<=20000);
   const again=g.track.collectPower(target.x,0,1.75,target.s);
   assert(!again||again!==target,'cannot collect the same case twice');
   console.log('Suitcase picked',JSON.stringify({distance:Math.round(target.s),roofHeight:target.roof.y,reward:target.value,credited:after-before}));
   picked=true;break;
  }
  const p=g.track._powers.find(x=>x.type==='suitcase'&&!x.taken);
  if(!p){if(target){target=null;startY=null;}continue;}
  if(target!==p){
   target=p;seen.add(p);startY=p.obj.position.y;
   assert(p.roof.y>=24,'actual tall building roof');
   assert(Math.abs(p.roof.s-p.s)<=17);
   assert(startY>p.roof.y*.85,'appears high above street');
   assert.equal(g.track.collectPower(p.x,0,1.75,p.s),null,'not collectible before falling');
  }
  if(p.obj.position.y<startY-2)observedFall=true;
  if(!p.landed)continue;
  landed=true;assert(Math.abs(p.obj.position.x-p.x)<.001);
  // Approach naturally; select the lane before reaching the pickup.
  g.player.forceLane(p.lane);
 }
 console.log('Case diagnostics',JSON.stringify({seen:seen.size,observedFall,landed,picked,d:g.player.st.distance}));
 assert(picked&&observedFall&&landed,'rare suitcase must naturally spawn, fall, land and be collected');
 assert.equal(__boot.failed,false);
 console.log('OK: natural skyscraper suitcase, fall, pickup and reward');
 process.exit(0);
}
if(process.env.ONCOMING_TEST){
 const counts={};
 const vehicle=o=>['car','bus','truck','police','govcar','wcar','limo','plow','sweeper','tow'].includes(o.type);
 for(const mode of ['classic','wide','yard']){
  g.restart();g.god=true;g.timeLeft=100000;
  g.teleport(10005);g.selectRoad(10005,mode);g.track.changeRoad(10005);
  let k=0;while(g.deliveryS(k)<11500)k++;
  g.dv.k=k;g.dv.phase='idle';g.dv.slow=1;g.track.quiet=false;
  const seen=new WeakSet(),old=new WeakMap();
  let found=0,approached=0,overlaps=0;
  for(let i=0;i<700;i++){
   g.sim(.05,.05);
   const cars=g.track.obstacles.filter(vehicle);
   for(const o of cars){
    if(!o.lateOncoming)continue;
    assert(o.meet>=10000&&o.k>0&&o.v>0);
    assert(Math.abs(o.obj.rotation.y)<.01,'new oncoming cars face courier and do not merge');
    const relevant=mode==='classic'?o.lane>=-1&&o.lane<=1:o.lane>=0;
    if(relevant&&!seen.has(o)){seen.add(o);found++;}
    if(relevant&&old.has(o)&&o.s<old.get(o))approached++;
    old.set(o,o.s);
    for(const other of cars){
     if(other===o || Math.abs(other.x-o.x)>(other.p.w+o.p.w)/2-.12)continue;
     if(Math.min(other.s+other.p.len,o.s+o.p.len)-Math.max(other.s,o.s)>.15){
      if(overlaps<10)console.log('OVERLAP',mode,Math.round(g.player.st.distance),JSON.stringify([o,other].map(x=>({lane:x.lane,x:x.x,s:x.s,len:x.p.len,k:x.k,v:x.v,type:x.type,meet:x.meet,merge:x.merge?.source,late:x.lateTraffic}))));
      overlaps++;
     }
    }
   }
  }
  assert(found>0&&approached>0,mode+' needs real cars moving toward the courier after 10 km');
  assert.equal(overlaps,0,mode+' late oncoming cars must not intersect other cars');
  counts[mode]={found,approached,overlaps};
 }
 console.log('OK: late oncoming traffic in all road layouts',JSON.stringify(counts));
 process.exit(0);
}
if(process.env.HARD_MODE_TEST){
 const {guardRecoveryTime,mistakePenalty,hardStage}=await import('../src/config.js');
 const {speedAt}=await import('../src/track.js');
 const {progress}=await import('../src/progress.js');
 const base=progress.value('guard');
 for(const distance of [5700,6005,9005,12005]){
  g.restart();g.god=true;g.timeLeft=10000;
  g.teleport(distance);g.track.changeRoad(distance);g.track.quiet=true;
  let k=0;while(g.deliveryS(k)<distance+300)k++;
  g.dv.k=k;g.dv.phase='idle';g.dv.slow=1;
  g.player.forceLane(0);g.sim(.6,1/60);
  const st=g.player.st,before=g.timeLeft,expected=mistakePenalty(0,st.distance,12);
  g.god=false;g.track.spawn('barrier',0,st.distance+.1);
  g.sim(1/60,1/60);
  assert.equal(g.guard,0,'real collision consumes shield at '+distance);
  const lost=before-g.timeLeft;
  assert(Math.abs(lost-expected-1/60)<.04,'time penalty mismatch: '+lost+' vs '+expected);
  const recovery=guardRecoveryTime(base,st.distance);
  assert(doc.getElementById('guard').textContent.includes(String(recovery)),'guard HUD must show extended recovery');
  g.god=true;g.sim(.5,1/60);
  assert(g.guard>0&&g.guard<.52/recovery,'shield recovers using late-game duration');
  console.log('Hard-mode impact',JSON.stringify({distance,stage:hardStage(distance),speed:Math.round(speedAt(distance)*10)/10,penalty:expected,recovery}));
 }
 assert(speedAt(12000)>speedAt(6000)+3);
 console.log('OK: live collision path and extended shield recovery before/after 6, 9 and 12 km');
 process.exit(0);
}
if(process.env.GROUND_TEST){
 const T=window.__THREE,scene=g.scene,C=g.CFG;
 const left=scene.getObjectByName('City ground left'),right=scene.getObjectByName('City ground right');
 assert(left&&right&&left.geometry===right.geometry&&left.material===right.material);
 const ray=new T.Raycaster(),hit=(x,z,mesh)=>{ray.set(new T.Vector3(x,10,z),new T.Vector3(0,-1,0));return ray.intersectObject(mesh,false)[0];};
 for(const mode of ['classic','wide','park','yard']){
  g.selectRoad(g.player.st.distance,mode);scene.updateMatrixWorld(true);
  const lx=g.avenue.yard?g.avenue.yardLeft-C.sidewalk:mode==='wide'?-(C.roadHalf+C.median+C.farRoad):-(C.roadHalf+C.median+C.farRoad+C.farWalk);
  const rx=C.roadHalf+C.sidewalk;
  for(const z of [10,-70,-139]){
   for(const [edge,side,mesh] of [[lx,-1,left],[rx,1,right]]){
    for(const offset of [0,3,12,30,43]){
     const h=hit(edge+side*offset,z,mesh);assert(h,mode+' missing ground at '+z+'/'+offset);
     assert(h.point.y>0 && h.point.y<C.curbHeight && h.point.y<.18,'must stay below curb and river water');
    }
    assert(!hit(0,z,mesh),'pavement must not cover running road');
   }
  }
 }
 const snowMap=left.material.map;
 assert.equal(g.weather.winter,true,'winter debug weather');
 // Actual source texture is small; empty/missing media would fail this check.
 assert((await readFile(resolve(root,'assets/urban-ground.webp'))).length<30000);
 assert(snowMap.isCanvasTexture);
 console.log('OK: continuous ground on both sides in all four layouts, curb/road/water height and compressed winter texture');
 process.exit(0);
}
if(process.env.SLIDE_TEST){
 const st=g.player.st, key=()=>{for(const fn of doc.handlers.keydown||[])fn({code:'ArrowDown',target:{closest:()=>null},preventDefault(){},repeat:false});};
 // The real input queue: rapid swipes/keys during one slide must not extend it.
 g.sim(1,1/60);key();g.sim(1/60,1/60);
 assert.equal(g.player.animation.name,'slide');
 let prevT=st.slideT,prevFrame=g.player.animation.time;
 for(let i=0;i<25;i++){
  key();key();g.sim(1/60,1/60);
  assert(st.slideT<prevT,'repeat command must not reset active slide');
  assert(g.player.animation.time>prevFrame,'slide clip must keep advancing');
  prevT=st.slideT;prevFrame=g.player.animation.time;
 }
 g.sim(CFG_SLIDE_REMAIN(),1/60);
 function CFG_SLIDE_REMAIN(){return st.slideT+.15;}
 assert.equal(st.slideT,0);assert.notEqual(g.player.animation.name,'slide');
 for(let i=0;i<3;i++){
  key();g.sim(.15,1/60);assert.equal(g.player.animation.name,'slide');
  g.sim(1,1/60);assert.equal(st.slideT,0);assert.notEqual(g.player.animation.name,'slide');
 }
 g.act('jump');g.sim(.12,1/60);key();g.sim(1/60,1/60);
 assert(st.dropping||st.slideT>0);
 g.sim(1.4,1/60);assert.equal(st.slideT,0);assert.equal(st.air,false);
 console.log('OK: frequent down commands, monotonic slide clock/animation, repeated slides, jump-to-slide and recovery');
 process.exit(0);
}
if(process.env.PARCEL_TEST){
 assert(g.dv.locker && g.dv.item.name==='Посылка','forced parcel order has a locker destination');
 for(const left of [false,true]){
  if(left){g.restart();g.god=true;g.timeLeft=100000;}
  g.dv.left=left;
  const lane=left?g.avenue.leftWalk:2;
  g.player.forceLane(lane);
  g.sim(.7,1/60);
  g.teleport(g.deliveryS(0)-.75);
  const price=g.dv.price,before=g.dv.earned;
  g.sim(.5,1/60);
  assert.equal(g.dv.phase,'hand');assert.equal(g.dv.count,1);
  assert.equal(g.dv.earned-before,price,'parcel paid exactly once without customer tip');
  assert(g.delivery.locker.angle<-.5,'real hinged locker opens');
  g.sim(.4,1/60);
  assert.equal(g.delivery.locker.filled,true);
  assert(doc.getElementById('streetTalk').hidden);
  assert.equal(g.delivery.locker.parcelInside,true);
  g.sim(.55,1/60);
  assert.equal(g.dv.count,1,'no repeated parcel payment');
  assert(Math.abs(g.delivery.locker.angle)<.08,'door closes after depositing');
 }
 g.restart();g.god=true;g.timeLeft=100000;
 assert.equal(g.delivery.locker.filled,false,'restart resets locker');
 g.teleport(g.deliveryS(0)-.75);
 g.sim(.15,1/60);
 assert.equal(g.dv.phase,'leave');assert.equal(g.dv.count,0);
 assert.equal(g.dv.earned,0);assert.equal(g.delivery.locker.filled,false);
 g.teleport(g.deliveryS(0)+31);g.sim(.1,1/60);
 assert.equal(g.dv.k,1);assert.equal(g.dv.locker,false,'missed parcel does not force repeated lockers');
 assert.equal(g.dv.earned,0);
 console.log('OK: actual parcel delivery on both sidewalks, hinged door, deposit, closure, one payment, missed order and reset');
 process.exit(0);
}
if(process.env.BAURSAK_TEST){
 const {makeBaursakPickup}=await import('../src/props.js');
 const {makeEnergyPickup,makeKumysPickup}=await import('../src/energy.js');
 const {UPGRADES}=await import('../src/progress.js');
 for(let lv=1;lv<=5;lv++)assert(UPGRADES.baursak.value(lv)>UPGRADES.baursak.value(lv-1));
 const pick=(type,make)=>{
  const st=g.player.st,obj=make();
  g.scene.add(obj);
  const p={type,lane:st.lane,x:st.x,s:st.distance+.05,obj,taken:false};
  g.track._powers.push(p);
  g.sim(1/60,1/60,true);
  assert(p.taken,type+' pickup not collected');
 };
 const st=g.player.st;
 const before=g.timeLeft;
 pick('baursak',makeBaursakPickup);
 assert.equal(st.energy,0,'baursak no longer boosts the jump');assert(g.slowTime.left>5.9,'baursak slows time');
 {const d0=st.distance;g.sim(1,1/60);const slow=st.distance-d0;g.slowTime.reset();g.sim(1,1/60);const d1=st.distance;g.sim(1,1/60);assert(slow<(st.distance-d1)*.75,'world is slower');}
 assert(g.timeLeft<=before,'baursak no longer adds time to the run clock');
 g.restart();g.god=true;g.timeLeft=100000;
 pick('energy',makeEnergyPickup);
 assert.equal(st.energy,9);
 assert.equal(st.wings,9,'energy gives wings');
 g.act('jump');const boostVy=st.vy;assert(st.superJump);
 // Кумыс uses the same boost, existing upgrade and independent shared texture.
 const cupA=makeKumysPickup(),cupB=makeKumysPickup();
 assert.equal(cupA.userData.spin.children[1].material.map,cupB.userData.spin.children[1].material.map);
 g.restart();g.god=true;g.timeLeft=100000;
 const beforeKumys=g.timeLeft;
 pick('kumys',makeKumysPickup);assert.equal(st.energy,9);
 assert(g.timeLeft<=beforeKumys,'kumys should not add run time');
 g.act('jump');assert.equal(st.vy,boostVy,'kumys must have identical jump physics');
 g.restart();g.god=true;g.timeLeft=100000;st.energy=15;
 pick('kumys',makeKumysPickup);assert(st.energy>14.9,'kumys must not shorten an active boost');
 g.restart();g.god=true;g.timeLeft=100000;st.energy=15;
 pick('baursak',makeBaursakPickup);assert(st.energy>14.9,'baursak keeps an active jump boost');g.slowTime.reset();
 g.sim(16,1/30);assert.equal(st.energy,0,'effect expires normally');
 // Exercise the actual grandmother event rather than only the road pickup.
 g.events.reset();
 g.events.debug.azhe.next=0;
 const context={d:0,speed:0,state:'run',calm:false,allowConvoy:false,canPush:false};
 for(let d=200;d<4000&&!g.events.debug.azhe.obj;d+=80){context.d=d;g.events.update(1/60,context);}
 const grandma=g.events.debug.azhe;assert(grandma.obj,'grandmother should be placed');
 st.lane=2;context.d=grandma.s;
 const beforeGrandma=g.timeLeft;
 g.events.update(1/60,context);assert(grandma.given);
 assert(g.slowTime.left>5.9,'grandmother slows time');
 assert.equal(g.timeLeft,beforeGrandma,'grandmother should not add time');
 assert.equal(grandma.obj.userData.plate.visible,false);
 g.slowTime.reset();g.events.update(1/60,context);assert.equal(g.slowTime.left,0,'grandmother reward is one-time');
 console.log('OK: road baursak, kumys and energy pickups, grandmother event, identical jump, upgrades, duration, expiry and no time bonus');
 process.exit(0);
}
function check(){
 assert(g.snowballs.active<=2,'snowball pool overflow');
 assert(g.snowballs.hits<=g.snowballs.courier && g.snowballs.courier<=g.snowballs.throws);
 assert.equal(__boot.failed,false);assert(Number.isFinite(g.player.st.x+g.player.st.y+g.player.st.distance+g.timeLeft));
 assert(g.track.obstacles.length<180,'unbounded active obstacles');assert(g.track._powers.length<40,'unbounded pickups');
 for(const o of g.track.obstacles)assert(Number.isFinite(o.s+o.x));
}
const seconds=Number(process.env.SECONDS_TO_TEST||60), dt=1/20;
const lateSeen=new WeakSet(), casesSeen=new WeakSet(), naturalTraffic={taxi:0,oncoming:0,suitcase:0};
const modes=new Set(), heapAfterGC=[];const spawnedDrinks=new WeakSet(), drinkCounts={energy:0,kumys:0};let steps=0, maxScene=0, maxObstacles=0, maxHeap=0;const parcelStops=new Set();const start=performance.now();
for(let i=0;i<seconds/dt;i++){
 if(i%11===0 && !process.env.SNOW_TEST)g.act(['left','right','jump','slide'][Math.floor(Math.random()*4)]);
 g.sim(dt,dt,false);now+=dt*1000;
 if(g.dv.locker)parcelStops.add(g.dv.k);
 for(const o of g.track.obstacles){if((o.taxiWeave||o.lateOncoming)&&!lateSeen.has(o)){lateSeen.add(o);if(o.taxiWeave)naturalTraffic.taxi++;if(o.lateOncoming)naturalTraffic.oncoming++;}}
 for(const p of g.track._powers)if(p.type==='suitcase'&&!casesSeen.has(p)){casesSeen.add(p);naturalTraffic.suitcase++;}
 for(const p of g.track._powers)if((p.type==='energy'||p.type==='kumys')&&!spawnedDrinks.has(p)){spawnedDrinks.add(p);drinkCounts[p.type]++}
 if(process.env.DENSE)for(let n=0;n<3;n++)g.perf.tick(1/60);
 for(const [id,t] of timers)if(t.at<=now){timers.delete(id);t.f()}
 if(i%20===0){modes.add(g.avenue.mode);g.scene.updateMatrixWorld();check();maxScene=Math.max(maxScene,g.scene.children.length);maxObstacles=Math.max(maxObstacles,g.track.obstacles.length);maxHeap=Math.max(maxHeap,process.memoryUsage().heapUsed);}
 steps++;
 if(i&&i%12000===0){globalThis.gc?.();heapAfterGC.push(Math.round(process.memoryUsage().heapUsed/1048576));console.log('progress',i*dt,'s',Math.round(g.player.st.distance),'m',Math.round(process.memoryUsage().heapUsed/1048576),'MiB',JSON.stringify(g.track.made))}
}
check();
console.log('Snowball stats',JSON.stringify(g.snowballs));
console.log('Natural late traffic',JSON.stringify(naturalTraffic));
if(g.player.st.distance>13000){assert(naturalTraffic.taxi>0,'natural weaving taxi');assert(naturalTraffic.oncoming>0,'natural late oncoming traffic');assert(naturalTraffic.suitcase>0,'natural falling suitcase');}
if(process.env.SNOW_TEST==='winter'){
 assert(g.snowballs.throws>0,'winter schoolchildren must throw snowballs');
 assert(g.snowballs.courier>0,'rare throws toward the courier must occur');
}
if(process.env.SNOW_TEST==='summer')assert.equal(g.snowballs.throws,0,'snowballs must not spawn in summer');
if(process.env.DENSE)assert(g.perf.traffic>0,'dense traffic did not activate');
if(process.env.PARCEL_SPAWN_TEST){assert(parcelStops.size>0,'parcel lockers must naturally appear in routes');console.log('Natural locker stops',parcelStops.size);}
if(process.env.HUMOR_TEST){const h=g.cityHumor.stats;assert(h.shown>0,'natural city moments did not appear');assert(h.shown<=9&&h.completed<=h.shown,'city moment repeat/reward overflow');console.log('City moments',JSON.stringify(h));}
if(process.env.KUMYS_SPAWN_TEST){assert(drinkCounts.energy>0&&drinkCounts.kumys>0,'both drinks must naturally spawn');console.log('Natural drink spawns',JSON.stringify(drinkCounts));}
console.log(JSON.stringify({seconds,steps,distance:Math.round(g.player.st.distance),maxScene,maxObstacles,maxHeapMiB:Math.round(maxHeap/1048576),heapAfterGC,modes:[...modes],traffic:g.perf.traffic,created:g.track.made,wallSeconds:Math.round((performance.now()-start)/1000)}));

// Check pause at the real frame entry, not sim() (which intentionally bypasses pause).
const d=g.player.st.distance;g.setPause(true);frame(.3);assert.equal(g.player.st.distance,d);
doc.hidden=true;for(const fn of doc.handlers.visibilitychange||[])fn();frame(.3);assert.equal(g.player.st.distance,d);
doc.hidden=false;for(const fn of doc.handlers.visibilitychange||[])fn();frame(.3);assert.equal(g.player.st.distance,d);
g.setPause(false);
for(const fn of g.renderer.domElement.handlers.webglcontextlost||[])fn({preventDefault(){}});
assert.equal(__boot.lost,true);frame(.3);assert.equal(g.player.st.distance,d);
for(const fn of g.renderer.domElement.handlers.webglcontextrestored||[])fn();
assert.equal(__boot.lost,false);g.setPause(false);
console.log('OK pause, tab visibility and context recovery handlers');
g.god=false;
let collisions=0, timedOut=0, cycles=Number(process.env.RESTARTS||20);
for(let r=0;r<cycles;r++){
 g.restart();assert.equal(g.state,'run');assert.equal(g.player.st.distance,0);
 // Exercise genuine collisions with normal protection and random input.
 for(let i=0;i<1600 && g.state!=='over';i++){
  if(i%17===0)g.act(['left','right','jump','slide'][Math.floor(Math.random()*4)]);
  g.sim(dt,dt,false);now+=dt*1000;
 if(g.dv.locker)parcelStops.add(g.dv.k);
  for(const [id,t] of timers)if(t.at<=now){timers.delete(id);t.f()}
  if(i%20===0)check();
 }
 if(g.state==='over')collisions++;
 else {g.timeLeft=0;g.sim(2,.05,false);assert.equal(g.state,'over');timedOut++;}
 check();
}
console.log(JSON.stringify({restarts:cycles,endedNaturally:collisions,forcedTimeouts:timedOut,finalState:g.state}));
