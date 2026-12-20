import assert from 'node:assert/strict';
import { SIZE,BLOCK,TURN_RADIUS,TURN_NOTICE,makeRoute,advance,pose,available,choose } from '../city-preview/route.js';
const limit=(SIZE-1)*BLOCK;
let n=0;
for(const preference of ['left','straight','right','auto']){
 const r=makeRoute();let maxStep=0;let previous=pose(r);
 for(let i=0;i<36000;i++){
   if(!r.arc&&BLOCK-r.s<=TURN_NOTICE&&preference!=='auto'&&available(r.b,r.d).includes(preference))choose(r,preference);
   const p=advance(r,.25);
   const step=Math.hypot(p.x-previous.x,p.z-previous.z);
   maxStep=Math.max(maxStep,step);previous=p;
   assert(step<=.250001,'no teleportation');
   assert(p.x>=-1e-7&&p.x<=limit+1e-7&&p.z>=-1e-7&&p.z<=limit+1e-7,'within city');
   assert(Math.abs(Math.hypot(p.dx,p.dz)-1)<1e-7,'normalized continuous heading');
 }
 assert(r.turns>10);n+=r.turns;
 console.log(preference,'distance',r.total,'turns',r.turns,'max displacement',maxStep);
}
const r=makeRoute();
assert(!choose(r,'right'),'turn only inside notice zone');
advance(r,BLOCK-r.s-20);assert(choose(r,'right'));advance(r,20-TURN_RADIUS+1);assert(r.arc);assert(!choose(r,'left'),'commit turning before arc');
advance(r,50);assert(r.turns===1&&r.d.x===1&&r.d.z===0);
console.log('OK: '+n+' turns, all strategies, no teleporting or leaving the network');
