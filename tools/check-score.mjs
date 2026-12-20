// Ensure background audio stays disabled and event sound still works.
import assert from 'node:assert/strict';
let context, starts=0;
const param=()=>({setTargetAtTime(){}, setValueAtTime(){}, exponentialRampToValueAtTime(){}});
const node=()=>({connect(){},disconnect(){},gain:param(),frequency:param(),start(){starts++},stop(){}});
globalThis.window={AudioContext:class {
  constructor(){context=this;this.currentTime=0;this.state='running'}
  createGain=node; createDynamicsCompressor=node; createOscillator=node;
  createBuffer(){throw Error('Unexpected continuous audio buffer')};
  createBufferSource(){throw Error('Unexpected ambient source')};
  async suspend(){this.state='suspended'}
  async resume(){this.state='running'}
}};
globalThis.document={hidden:false};
globalThis.setInterval=()=>{throw Error('Unexpected background music scheduler')};
const {audio}=await import('../src/audio.js');
audio.unlock();
for(let i=0;i<25;i++){
  audio.music('menu');audio.music('run');audio.suspend(true);audio.unlock();
  assert.equal(context.state,'suspended');audio.suspend(false);audio.music('off');
}
assert.equal(starts,0,'no background audio');
audio.coin();assert(starts>0,'coin SFX retained');
const before=starts;audio.click();assert(starts>before,'UI SFX retained');
audio.setEnabled(false);audio.setEnabled(true);
console.log('OK: no background audio; pause/resume, 25 restarts, coin and UI effects');
