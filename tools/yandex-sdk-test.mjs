import assert from 'node:assert/strict';
import {createPlatform} from '../src/platform.js';
let events={},calls=[],opts,cloud={},failRead=false;
const storage=new Map();
const host={document:{hidden:false,addEventListener(){}},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},YaGames:{init:async()=>({
environment:{i18n:{lang:'kk'}},on:(k,v)=>events[k]=v,features:{LoadingAPI:{ready:()=>calls.push('ready')},GameplayAPI:{start:()=>calls.push('start'),stop:()=>calls.push('stop')}},
getPlayer:async()=>({getUniqueID:()=> 'p1',isAuthorized:()=>true,getData:async()=>{if(failRead)throw Error('offline');return cloud;},setData:async v=>{cloud=v;calls.push('save');}}),
adv:{showFullscreenAdv:o=>opts=o.callbacks,showRewardedVideo:o=>opts=o.callbacks}
})}};
const p=createPlatform(host);await p.init();assert.equal(p.language,'kk');p.markReady();p.markReady();
p.syncGameplay(true);p.syncGameplay(true);events.game_api_pause();assert(p.blocked);events.game_api_resume();assert(!p.blocked);
assert.deepEqual(calls,['ready','start','stop','start']);
let n=0;let pending=p.rewarded(()=>n++);assert(p.blocked);opts.onOpen();opts.onRewarded();opts.onRewarded();opts.onClose();assert(await pending);assert.equal(n,1);assert(!p.blocked);
pending=p.rewarded(()=>n++);opts.onError();assert.equal(await pending,false);assert.equal(n,1);
pending=p.rewarded(()=>n++);opts.onClose();assert.equal(await pending,false);assert.equal(n,1);
p.recordRun();assert.equal(await p.maybeInterstitial(),false);p.recordRun();pending=p.maybeInterstitial();opts.onOpen();opts.onClose(true);assert.equal(await pending,true);assert.equal(await p.maybeInterstitial(),false);
p.writeSave('astanaRush.best','42');await p.flush();assert.equal(cloud.astanaRush.values['astanaRush.best'],'42');
let p2=createPlatform(host);await p2.init();assert.equal(p2.readSave('astanaRush.best'),'42');
cloud={astanaRush:{v:1,updatedAt:Date.now()+1000,values:{'astanaRush.best':'99'}}};p2=createPlatform(host);await p2.init();assert.equal(p2.readSave('astanaRush.best'),'99');
failRead=true;p2=createPlatform(host);await p2.init();p2.writeSave('astanaRush.best','100');await p2.flush();assert.equal(cloud.astanaRush.values['astanaRush.best'],'99');
console.log('PASS: readiness, lifecycle, ads, reward once, ad frequency, cloud save, reload, conflict and offline protection');
