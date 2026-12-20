// Standalone bridge compatibility tests, without the real Telegram client.
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
const script=readFileSync(new URL('../src/telegram-bridge.js',import.meta.url),'utf8');
function setup({hash='',app=null,stored=false}={}) {
 const events={}, styles={}, scripts=[], timers=new Map(), classes=new Set();
 const window={innerWidth:390,innerHeight:844,Telegram:app?{WebApp:app}:undefined,dispatchEvent(e){(events[e.type]||[]).forEach(fn=>fn(e))},addEventListener(e,fn){(events[e]??=[]).push(fn)}};
 const document={readyState:'complete',documentElement:{style:{setProperty(k,v){styles[k]=v}},classList:{add(k){classes.add(k)}}},createElement(){return {remove(){this.removed=true}}},head:{appendChild(s){scripts.push(s)}}};
 const context={window,document,location:{hash,search:''},sessionStorage:{getItem:()=>stored?'1':null,setItem(){}},setTimeout(fn){timers.set(1,fn);return 1},clearTimeout(id){timers.delete(id)},requestAnimationFrame(fn){fn()},Event:class {constructor(type){this.type=type}}};
 runInNewContext(script,context);
 return {window,styles,scripts,timers,classes};
}
{
 const x=setup();assert.equal(x.scripts.length,0);assert.equal(x.window.__astanaTelegram,undefined);
}
for (const fallback of ['error','timeout']) {
 const x=setup({hash:'#tgWebAppVersion=8.0&tgWebAppData=test'});
 assert.equal(x.scripts.length,1);
 if(fallback==='error')x.scripts[0].onerror();else x.timers.get(1)();
 await x.window.__astanaTelegramReady;
 assert.equal(x.window.__astanaTelegram,undefined);assert(x.scripts[0].removed);
}
{
 const calls=[];
 const app={initData:'mock',isVersionAtLeast:()=>false,ready(){calls.push('ready')},expand(){calls.push('expand')},onEvent(){},requestFullscreen(){throw Error('unsupported')}};
 const x=setup({app});await x.window.__astanaTelegramReady;
 const tg=x.window.__astanaTelegram;assert(tg.active);assert.equal(tg.fullscreenAvailable,false);
 tg.enterGame();tg.setPlaying(true);assert.deepEqual(calls,['ready','expand','expand']);
 assert.equal(tg.viewport().height,844);assert.equal(tg.share('test'),false);
}
{
 const x=setup({hash:'#tgWebAppData=mock'});
 x.window.Telegram={WebApp:{initData:'mock',isVersionAtLeast:()=>true,ready(){},expand(){},viewportStableHeight:770,safeAreaInset:{top:30},contentSafeAreaInset:{top:25}}};
 x.scripts[0].onload();await x.window.__astanaTelegramReady;
 assert(x.classes.has('telegram-mini-app'));assert.equal(x.styles['--ar-tg-top'],'55px');assert.equal(x.window.__astanaTelegram.viewport().height,715);
}
console.log('OK: normal browser without SDK, Telegram SDK load/error/timeout, legacy clients and safe areas');
