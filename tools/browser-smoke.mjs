// Full browser smoke test. Install playwright and chromium separately:
// npm install --no-save playwright; npx playwright install chromium
// node tools/browser-smoke.mjs (with a local HTTP server listening on port 8000).
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true,args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 // No leaderboard records are submitted from automated tests.
 await page.addInitScript(()=>localStorage.setItem('astanaRush.lb',JSON.stringify({declined:true})));
 const response=await page.goto((process.env.GAME_URL||'http://127.0.0.1:8000/')+'?debug=1&q=3&fps=1&w=snow',{timeout:90000});
 assert(response?.ok());
 await page.waitForFunction(()=>(window.__game && !document.getElementById('loader'))||window.__boot?.failed,undefined,{timeout:90000});
 assert(!(await page.evaluate(()=>window.__boot.failed)),'WebGL/load error');
 await page.locator('#start').click();
 await page.waitForFunction(()=>window.__game.state==='run');
 const seconds=Number(process.env.BROWSER_SECONDS||600);
 const stats=await page.evaluate(async(seconds)=>{
  const g=window.__game;g.god=true;g.timeLeft=10000;
  let skinned=0;g.player.object.traverse(o=>{if(o.isSkinnedMesh)skinned++});
  if(!skinned)throw Error('Hero model did not load');
  const samples=[];
  const step=seconds>60?5:1;
  for(let i=0;i<seconds;i+=step){
   g.act(['left','right','jump','slide'][(i/step)%4]);
   g.sim(step,1/30,true);
   if(i%Math.max(10,seconds/10)===0 || i+step>=seconds){const inf=g.renderer.info;samples.push({distance:g.player.st.distance,geometries:inf.memory.geometries,textures:inf.memory.textures,drawCalls:inf.render.calls})}
   await new Promise(r=>setTimeout(r,10));
  }
  if(window.__boot.failed)throw Error('Runtime failure');
  const previous=g.player.st.distance;g.setPause(true);await new Promise(r=>setTimeout(r,250));
  if(g.player.st.distance!==previous)throw Error('Pause did not freeze distance');
  g.setPause(false);g.restart();
  if(g.state!=='run'||g.player.st.distance>1)throw Error('Restart failed');
  return {seconds,skinned,samples,renderer:g.renderer.getContext().getParameter(g.renderer.getContext().RENDERER)};
 },seconds);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify(stats,null,2));
 await page.screenshot({path:process.env.SCREENSHOT||'browser-smoke.png'});
}finally{await browser.close()}
