// Tests for the recorded movement effects with a mock Web Audio graph.
import assert from 'node:assert/strict';
import { MOTION_PCM, MOTION_SAMPLE_RATE } from '../src/motion-sfx.js';
let created=0, played=0, buffers=[], disconnected=0;
const param=()=>({value:1,setTargetAtTime(){}});
const node=()=>({gain:param(),connect(){},disconnect(){disconnected++}});
globalThis.window={AudioContext:class{
  state='running';currentTime=0;
  createGain=node;createDynamicsCompressor=node;
  createBuffer(c,n,s){
    assert.equal(c,1);assert.equal(s,MOTION_SAMPLE_RATE);created++;
    const data=new Float32Array(n);buffers.push(data);
    return {getChannelData:()=>data};
  }
  createBufferSource(){
    return {...node(),playbackRate:param(),start(){played++;this.onended?.()}};
  }
}};
globalThis.document={hidden:false};
const { audio }=await import('../src/audio.js');
audio.unlock();audio.music('menu');
assert.equal(played,0);assert.equal(created,0);
for(let i=0;i<5;i++) audio.step();
audio.jump();audio.energyJump();
assert.equal(created,7);assert.equal(played,7);
assert.equal(Object.keys(MOTION_PCM).length,7);
for(const [i,d] of buffers.entries()){
  assert(d.length>1500 && d.length<10000);
  const peak=Math.max(...d.map(Math.abs));
  const rms=Math.sqrt(d.reduce((s,x)=>s+x*x,0)/d.length);
  assert(peak>.8 && peak<=1,'normalized PCM');
  assert(rms>.07 && rms<.24,'audible but bounded');
  assert(Math.abs(d[0])<.001 && Math.abs(d.at(-1))<.001,'fades');
  if(i>0)assert.notDeepEqual(d,buffers[i-1]);
}
for(let i=0;i<10000;i++)audio.step();
assert.equal(created,7,'reuse recordings, no additional buffer allocations');
assert.equal(played,10007);assert.equal(disconnected,2*played);
audio.setEnabled(false);audio.step();audio.jump();assert.equal(played,10007);
console.log('OK: five different concrete recordings, two takeoffs, 10,000 steps, cache and cleanup, sound disabled');
