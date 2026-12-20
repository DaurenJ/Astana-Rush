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
  set innerHTML(s){this.html=s;this.children=[];this.selectors.clear();if(s.includes('<')){const el=new Element();el.hidden=/<[^>]*\bhidden\b[^>]*>/.test(s.split('>')[0]+'>');this.children.push(el);}}
  get innerHTML(){return this.html||''}
  get firstElementChild(){return this.firstChild} get firstChild(){return this.children[0]??this.querySelector('first')}
  get lastChild(){return this.children.at(-1)??this.querySelector('last')}
  append(...args){this.children.push(...args)}
  appendChild(e){this.append(e);return e}
  prepend(e){this.children.unshift(e)}
  replaceChildren(...args){this.children=args}
  remove(){}
  setAttribute(k,v){(this.attrs??=new Map()).set(k,String(v))} hasAttribute(k){return this.attrs?.has(k)??false}
  getAttribute(k){return this.attrs?.get(k)??null}
  addEventListener(k,fn){(this.handlers[k]??=[]).push(fn)} removeEventListener(){}
  querySelector(s){if(!this.selectors.has(s))this.selectors.set(s,new Element());return this.selectors.get(s)}
  querySelectorAll(){return []}
  getContext(){const self=this;return new Proxy({canvas:self,measureText:s=>({width:String(s).length*16}),createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}),createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})}, {get:(o,k)=>o[k]??(()=>{}),set:(o,k,v)=>(o[k]=v,true)})}
}
const nodes=new Map(),doc=new Element('document');
doc.getElementById=id=>{if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id)};
doc.createElement=tag=>new Element(tag);doc.createElementNS=(ns,tag)=>new Element(tag);doc.documentElement=new Element('html');doc.body=new Element('body');doc.head=new Element('head');doc.hidden=false;
globalThis.document=doc;globalThis.window=globalThis;globalThis.self=globalThis;
globalThis.location=new URL('http://audit.local/city-preview.html');
globalThis.Path2D=class{moveTo(){} lineTo(){} closePath(){} arc(){} bezierCurveTo(){} quadraticCurveTo(){} rect(){}}; const NativeRequest=globalThis.Request; globalThis.Request=class extends NativeRequest{constructor(input,init){super(typeof input==="string"?new URL(input,location.href):input,init)}};
globalThis.innerWidth=390;globalThis.innerHeight=844;globalThis.devicePixelRatio=2;
globalThis.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
globalThis.addEventListener=(...a)=>doc.addEventListener(...a);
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
const wrapper='data:text/javascript,'+encodeURIComponent('export * from '+JSON.stringify(lib)+';export class WebGLRenderer {constructor(){this.domElement=document.createElement("canvas");this.capabilities={getMaxAnisotropy(){return 4}};this.shadowMap={};this.info={memory:{geometries:0,textures:0},render:{calls:0,triangles:0}};this.ratio=1;this.firstRatios=[]}setPixelRatio(v){this.ratio=v}getPixelRatio(){return this.ratio}setSize(){}render(scene,camera){if(this.firstRatios.length<8&&this.firstRatios.at(-1)!==this.ratio)this.firstRatios.push(this.ratio);scene.updateMatrixWorld();camera.updateMatrixWorld()}}');
registerHooks({resolve(specifier,context,nextResolve){
 if(specifier==='three')return {url:wrapper,shortCircuit:true};
 if(specifier.startsWith('three/addons/'))return {url:pathToFileURL(resolve(root,'lib/jsm',specifier.slice(13))).href,shortCircuit:true};
 return nextResolve(specifier,context);
}});
let rnd=Number(process.env.SEED||42);Math.random=()=>((rnd=(Math.imul(rnd,1664525)+1013904223)>>>0)/4294967296);

const buttons=['left','straight','right'].map(t=>{const b=new Element('button');b.dataset.turn=t;return b});
doc.querySelectorAll=()=>buttons;
doc.getElementById('game').clientWidth=390;doc.getElementById('game').clientHeight=844;
await import('../city-preview/main.js');
for(let i=0;i<4000&&!globalThis.__cityPreview;i++)await new Promise(r=>setImmediate(r));
assert(globalThis.__cityPreview,'city boot');
function frame(dt=.05){now+=dt*1000;const fns=raf;raf=[];for(const fn of fns)fn(performance.now()+now)}
function press(id){for(const fn of doc.getElementById(id).handlers.click||[])fn({})}
function key(code){for(const fn of doc.handlers.keydown||[])fn({code,repeat:false,preventDefault(){}})}
press('start');
for(let i=0;i<200&&!globalThis.__cityPreview().choice;i++){
 frame();
 if(!doc.getElementById('junction').hidden && !buttons[2].disabled){for(const fn of buttons[2].handlers.click||[])fn({});break;}
}
assert.equal(globalThis.__cityPreview().choice,'right');
for(let i=0;i<220&&globalThis.__cityPreview().turns===0;i++)frame();
let p=globalThis.__cityPreview();
assert(p.turns>0);assert.equal(p.pose.dx,1);assert.equal(p.pose.dz,0);
assert.equal(p.money,1500);
key('ArrowLeft');for(let i=0;i<5;i++)frame();assert.equal(globalThis.__cityPreview().lane,-1);
key('ArrowUp');frame();assert(globalThis.__cityPreview().air);
for(let i=0;i<25;i++)frame();key('ArrowDown');frame();assert(globalThis.__cityPreview().slide>0);
for(let i=0;i<3000;i++)frame();
p=globalThis.__cityPreview();assert(p.turns>5&&p.distance>1000);assert(p.pose.x>=-1&&p.pose.x<=289&&p.pose.z>=-1&&p.pose.z<=289);
press('pause');const d=p.distance;for(let i=0;i<20;i++)frame();assert.equal(globalThis.__cityPreview().distance,d);
console.log('OK: actual player/assets, boot, turn selection, delivery, jump, slide, automatic edge turns, pause',p);
