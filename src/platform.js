// Yandex Games adapter. No SDK dependency in the core game; requests have explicit fallbacks.
const allowed = ['astanaRush.progress','astanaRush.best','astanaRush.bestEarn','astanaRush.yg.lb'];
const empty = () => ({v:1,updatedAt:0,values:{}});
function validate(s) {
  if (!s || s.v !== 1 || !Number.isFinite(s.updatedAt) || !s.values) return empty();
  const out={v:1,updatedAt:Math.max(0,s.updatedAt),values:{}};
  for(const k of allowed) if(typeof s.values[k]==='string' && s.values[k].length<100000) {
    try {
      const v=JSON.parse(s.values[k]);
      if(k.endsWith('.progress') && (!v || typeof v!=='object'||!v.up||!Array.isArray(v.missions)||!Array.isArray(v.outfits))) continue;
      if(k.endsWith('.lb') && (!v||typeof v!=='object'||Array.isArray(v)))continue;
      if(k.endsWith('.best')||k.endsWith('.bestEarn')) if(!Number.isFinite(v)||v<0)continue;
      out.values[k]=s.values[k];
    }catch{}
  }
  return out;
}
function bounded(p,ms=8000) {
  let timer;
  return Promise.race([Promise.resolve(p),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('SDK timeout')),ms);})]).finally(()=>clearTimeout(timer));
}
export function createPlatform(host=globalThis) {
  let sdk=null, player=null, language='', snapshot=empty(), key='astanaRush.yg.v1:offline';
  let sdkPaused=false, adActive=false, ready=false, playing=false, requested=false;
  let canCloud=false, dirty=false, saving=false, timer=null, lastSave=0, initPromise;
  let completed=0, lastAd=0;
  const listeners=new Set();
  const blocked=()=>sdkPaused||adActive||!!host.document?.hidden;
  const sendPlay=()=>{
    const active=ready&&requested&&!blocked();
    if(active===playing)return;
    try { sdk?.features?.GameplayAPI?.[active?'start':'stop']?.(); } catch{}
    playing=active;
  };
  function notify(){sendPlay();for(const fn of listeners)try{fn();}catch(e){console.warn(e);}}
  function persist(){try{host.localStorage.setItem(key,JSON.stringify(snapshot));}catch{}}
  function readLocal(){try{return validate(JSON.parse(host.localStorage.getItem(key)||'null'));}catch{return empty();}}
  function schedule(delay=0){
    if(!canCloud||!dirty||saving||timer!==null)return;
    timer=setTimeout(()=>{timer=null;void flush();},Math.max(delay,5000-(Date.now()-lastSave),0));
    timer.unref?.();
  }
  async function flush(){
    if(!canCloud||!dirty||saving)return;
    if(Date.now()-lastSave<5000){schedule();return;}
    saving=true;dirty=false;lastSave=Date.now();
    const data=JSON.parse(JSON.stringify(snapshot));
    let retry=0;
    try{await bounded(player.setData({astanaRush:data},true),12000);}
    catch{dirty=true;retry=15000;}
    finally{saving=false;schedule(retry);}
  }
  async function initialize(){
    try{
      if(!host.YaGames) await bounded(new Promise((resolve,reject)=>{
        const s=host.document.createElement('script');s.src='/sdk.js';s.onload=resolve;s.onerror=reject;host.document.head.appendChild(s);
      }),8000);
      sdk=await bounded(host.YaGames.init(),6000);
      language=sdk.environment?.i18n?.lang||'';host.__loaderLanguage?.(language);
      sdk.on?.('game_api_pause',()=>{sdkPaused=true;notify();});
      sdk.on?.('game_api_resume',()=>{sdkPaused=false;notify();});
      try{
        player=await bounded(sdk.getPlayer(),5000);
        const uid=player.getUniqueID?.();
        if(uid) key='astanaRush.yg.v1:'+encodeURIComponent(uid);
      }catch{}
    }catch{sdk=null;}
    snapshot=readLocal();
    if(key!=='astanaRush.yg.v1:offline'&&player?.getData&&player?.setData){
      try{
        const cloud=validate((await bounded(player.getData(['astanaRush']),6500))?.astanaRush);
        if(cloud.updatedAt>snapshot.updatedAt){snapshot=cloud;persist();}
        else if(snapshot.updatedAt>cloud.updatedAt)dirty=true;
        canCloud=true;schedule();
      }catch{ /* Never overwrite an unread cloud save. */ }
    }
    host.document?.addEventListener('visibilitychange',()=>{notify();if(host.document.hidden)schedule();});
    return api;
  }
  function ad(kind,onReward){
    if(!sdk?.adv?.[kind]||blocked()||!ready)return Promise.resolve(false);
    adActive=true;notify();
    return new Promise(resolve=>{
      let done=false,rewarded=false,opened=false;
      const finish=shown=>{if(done)return;done=true;clearTimeout(watch);adActive=false;notify();resolve(!!shown);};
      const watch=setTimeout(()=>{if(!opened)finish(false);},20000);
      const callbacks={onOpen(){if(!done){opened=true;clearTimeout(watch);}},
        onClose(shown){finish(kind==='showRewardedVideo'?rewarded:shown);},
        onError(){finish(false);},
        onRewarded(){if(!done&&!rewarded&&kind==='showRewardedVideo'){rewarded=true;try{onReward?.();}catch(e){console.warn(e);}}}};
      try{sdk.adv[kind]({callbacks})?.catch?.(()=>finish(false));}catch{finish(false);}
    });
  }
  const api={
    init(){return initPromise??=initialize();},
    get sdk(){return sdk;},get player(){return player;},get language(){return language;},
    get blocked(){return blocked();},get canReward(){return !!sdk?.adv?.showRewardedVideo;},
    get authorized(){try{return !!player?.isAuthorized?.();}catch{return false;}},
    get uid(){try{return player?.getUniqueID?.()||'local';}catch{return 'local';}},
    onChange(fn){listeners.add(fn);return()=>listeners.delete(fn);},
    markReady(){if(ready)return;ready=true;try{sdk?.features?.LoadingAPI?.ready?.();}catch{}sendPlay();},
    syncGameplay(active){requested=!!active;sendPlay();},
    readSave(k){return snapshot.values[k]??null;},
    writeSave(k,v){if(!allowed.includes(k)||snapshot.values[k]===v)return;snapshot.values[k]=v;snapshot.updatedAt=Math.max(Date.now(),snapshot.updatedAt+1);persist();dirty=true;schedule();},
    flush,recordRun(){completed++;},
    async maybeInterstitial(){if(completed<2||Date.now()-lastAd<90000||!sdk?.adv?.showFullscreenAdv||blocked())return false;lastAd=Date.now();return ad('showFullscreenAdv');},
    rewarded(fn){return ad('showRewardedVideo',fn);}
  };
  return api;
}
export const platform=createPlatform();
