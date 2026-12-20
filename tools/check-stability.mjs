// Run from the repository root with Node 22+: node tools/check-stability.mjs
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const html = readFileSync('index.html', 'utf8');
const map = JSON.parse(html.match(/<script type="importmap">([\s\S]+?)<\/script>/)[1]).imports;
const version = map['./src/main.js'].split('?')[1];
assert.match(version, /^v=\d+(?:\.\d+)?$/);
assert(html.includes('v'+version.slice(2)), 'loading/version label');
assert(readFileSync('sw.js','utf8').includes("astana-rush-v"+version.slice(2)), 'bump service worker cache with release');
assert(html.includes('./src/interface.css?'+version),'stylesheet version');
for (const file of readdirSync('src').filter(f => f.endsWith('.js'))) {
  const url = './src/' + file;
  assert.equal(map[url], url + '?' + version);
}
const script = html.match(/<script>([\s\S]*?window\.__loadDone[\s\S]*?)<\/script>/)[1];
function load() {
  const nodes = {}, timers = new Map();
  const node = id => nodes[id] ??= { style: {}, hidden: true, querySelector: node,
    querySelectorAll: () => [node('retry'), node('low')] };
  const w = {};
  runInNewContext(script, {
    window: w, document: {getElementById:node}, navigator:{language:'ru'},
    performance, requestAnimationFrame(){}, setInterval(){}, clearInterval(){},
    console:{error(){}}, setTimeout(fn,ms){timers.set(fn,ms);return fn},
    clearTimeout(fn){timers.delete(fn)}
  });
  return {w, nodes, timers};
}
{
  const {w, nodes, timers} = load();
  for (const [fn, ms] of timers) if (ms === 30000) fn();
  assert.equal(nodes.recovery.hidden, false);
  assert.notEqual(nodes.lfill.style.width,'100%');
  w.__loadDone();
  assert.equal(nodes.recovery.hidden,true);
  assert.equal(nodes.lfill.style.width,'100%');
  w.__boot.context(true);
  assert.equal(nodes.recovery.hidden,false);
  w.__boot.context(false);
  assert.equal(nodes.recovery.hidden,true);
}
{
  const {w, nodes} = load();
  w.__boot.fail(new Error('no context'),1);
  w.__loadDone();
  assert.match(nodes.p.textContent,/WebGL 2/);
  assert.equal(nodes.recovery.hidden,false);
}
const settings = new Map();
globalThis.localStorage = {getItem:k=>settings.get(k),setItem:(k,v)=>settings.set(k,v)};
globalThis.devicePixelRatio = 2;
globalThis.document={hidden:false};
async function quality(search, telegram = false, inputs = Array(100).fill(1/30)) {
  settings.clear();
  globalThis.location = {search};
  const {createPerf} = await import('../src/perf.js'+search);
  const perf = createPerf({THREE:{},renderer:{shadowMap:{},getPixelRatio(){return 2},setPixelRatio(){}},
    sun:{shadow:{mapSize:{x:1024,set(x){this.x=x}}}},getSize:()=>[0,0],isRunning:()=>true, telegram});
  for (const dt of inputs) perf.tick(dt);
  return perf.level;
}
assert.equal(await quality(''),2); // more responsive to sustained 30 FPS
assert.equal(await quality('?q=0'),0);
assert.equal(await quality('?q=3'),3);
assert.equal(await quality('?q=1.5'),2);
assert.equal(await quality('?tgDefault',true,[]),2);
assert.equal(await quality('?tgStable',true,Array(600).fill(1/60)),2);
assert.equal(await quality('?tgSlow',true,Array(75).fill(1/30)),3);
assert.equal(await quality('?tgManual&q=0',true,Array(100).fill(.04)),0);
// A high average FPS can mask a pair of long frames per window.
const uneven = Array.from({length:3},()=>[...Array(48).fill(1/120),.05,...Array(48).fill(1/120),.05]).flat();
assert(await quality('?uneven',false,uneven)>0,'repeated long frames must reduce graphics load even with high average FPS');
const handlers = {};
const scope = 'https://example.org/game/';
const store = new Map();
const cache = {match:async r=>store.get(r.url)?.clone(),put:async (r,res)=>store.set(r.url,res)};
let online = true, networkCalls=0;
runInNewContext(readFileSync('sw.js','utf8'),{
  self:{registration:{scope},addEventListener:(k,fn)=>handlers[k]=fn},
  caches:{open:async()=>cache,match:async()=>undefined},
  fetch:async()=>{networkCalls++;if (!online) throw Error('offline'); return new Response('module')}
});
async function fetchGame(url) {
  const pending = [];
  let result;
  handlers.fetch({request:new Request(scope+url),waitUntil:p=>pending.push(p),respondWith:p=>result=p});
  return Promise.all([result,...pending]).then(([res])=>res.text());
}
assert.equal(await fetchGame('main.js?v=41'),'module');
assert.equal(await fetchGame('assets/hero.glb'),'module');
const before=networkCalls;
assert.equal(await fetchGame('assets/hero.glb'),'module');
assert.equal(networkCalls,before,'cached heavy files should not trigger a network request');
online=false;
assert.equal(await fetchGame('main.js?v=41'),'module');
await assert.rejects(fetchGame('main.js?v=42'),/offline/);
settings.clear();
globalThis.location={search:'?test=stall'};
const {createPerf}=await import('../src/perf.js?test=stall');
const perf=createPerf({THREE:{},renderer:{shadowMap:{},getPixelRatio(){return 2},setPixelRatio(){}},sun:{shadow:{mapSize:{x:1024,set(x){this.x=x}}}},getSize:()=>[390,844],isRunning:()=>true});
for(let n=0;n<3;n++)perf.tick(1.1);
assert(perf.level>=1,'long visible frame stalls must lower quality');
const beforeHidden=perf.level;
perf.resetClock();document.hidden=true;
for(let n=0;n<5;n++)perf.tick(2);
assert.equal(perf.level,beforeHidden,'background time must not lower quality');
document.hidden=false;
console.log('OK: module versions, slow boot, recovery, quality and offline fallback');
