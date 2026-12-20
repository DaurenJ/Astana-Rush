// Deterministic Web Audio scheduling test. No hardware or network needed.
import assert from 'node:assert/strict';
let context, tick=null, kicks=[], starts=0;
const param=()=>({setTargetAtTime(){},setValueAtTime(v){this.value=v},exponentialRampToValueAtTime(){}});
const node=()=>({connect(){},disconnect(){},gain:param(),frequency:param(),start(t){
  assert(Number.isFinite(t));starts++;
  if(this.frequency.value===92)kicks.push(t);
},stop(){}});
globalThis.window={AudioContext:class {
  constructor(){context=this;this.currentTime=0;this.state='running'}
  createGain=node; createDynamicsCompressor=node; createOscillator=node;
  async suspend(){this.state='suspended'}
  async resume(){this.state='running'}
}};
globalThis.document={hidden:false};
globalThis.setInterval=f=>{assert.equal(tick,null);tick=f;return 1};
globalThis.clearInterval=()=>{tick=null};
const {audio}=await import('../src/audio.js');
const advance=n=>{for(let i=0;i<n;i++){context.currentTime+=.065;tick?.()}};
audio.unlock(); audio.music('menu');assert.equal(tick,null);
audio.music('run');audio.music('run');audio.setTempo(8);advance(300);
const bpm=()=>120/(kicks.at(-1)-kicks.at(-2));
assert(Math.abs(bpm()-96)<.05);
audio.setTempo(32);advance(320);
assert(Math.abs(bpm()-124)<.05);
context.currentTime+=2;
const prev=starts; tick();assert(starts-prev<=4);
audio.suspend(true); audio.unlock(); assert.equal(tick,null);assert.equal(context.state,'suspended');
audio.suspend(false);advance(30);assert(tick);
audio.setEnabled(false);assert.equal(tick,null);
audio.setEnabled(true);assert(tick);
for(let i=0;i<25;i++){audio.music('off');assert.equal(tick,null);audio.music('run');advance(15)}
audio.music('menu');assert.equal(tick,null);
console.log('OK score: 96–124 BPM, no catch-up burst, pause/resume, mute, 25 restarts');
