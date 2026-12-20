import assert from 'node:assert/strict';
import {CFG,latePressure,lateSpeedBoost,hardStage,guardRecoveryTime,mistakePenalty,coinTimeAt} from '../src/config.js';
for(const d of [0,500,4599,5999]){
 assert.equal(latePressure(d),0);assert.equal(lateSpeedBoost(d),0);
 assert.equal(hardStage(d),0);assert.equal(guardRecoveryTime(15,d),15);
 assert.equal(mistakePenalty(7,d),7);assert.equal(mistakePenalty(0,d,12),0);
 assert.equal(coinTimeAt(d),CFG.coinTime);
}
assert.equal(hardStage(6000),1);assert.equal(hardStage(9000),2);assert.equal(hardStage(12000),3);
let last=0;
for(let d=6000;d<=30000;d+=100){
 const p=latePressure(d);assert(p>=last && p<=1);last=p;
 assert(guardRecoveryTime(15,d)>=21&&guardRecoveryTime(15,d)<=33);
 assert(mistakePenalty(7,d)>=10&&mistakePenalty(7,d)<=17);
 assert(lateSpeedBoost(d)>=0&&lateSpeedBoost(d)<=3.5);
 assert(coinTimeAt(d)>=.24-1e-8&&coinTimeAt(d)<=.3);
 // Upgrading the shield still saves exactly eight seconds at every distance.
 assert.equal(guardRecoveryTime(15,d)-guardRecoveryTime(7,d),8);
}
assert.equal(guardRecoveryTime(15,12000),33);
assert.equal(mistakePenalty(0,12000,12),12);
assert.equal(lateSpeedBoost(25000),3.5);
console.log('OK: unchanged early game; bounded late speed, obstacle pressure, recovery, mistake penalties and coin time');
