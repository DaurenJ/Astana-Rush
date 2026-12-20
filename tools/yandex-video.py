"""Capture actual runtime gameplay for store media, with no real SDK calls."""
from playwright.sync_api import sync_playwright
import os, threading, http.server, functools, pathlib
root=pathlib.Path(__file__).resolve().parent.parent
class Server(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Server,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
mock="""
window.sdkCalls=[];window.sdkEvents={};window.sdkAdMode='reward';
window.YaGames={init:async()=>({
environment:{i18n:{lang:'ru'}},
on:(k,v)=>sdkEvents[k]=v,
features:{LoadingAPI:{ready:()=>sdkCalls.push('ready')},GameplayAPI:{start:()=>sdkCalls.push('start'),stop:()=>sdkCalls.push('stop')}},
getPlayer:async()=>({getUniqueID:()=> 'test-user',isAuthorized:()=>true,getData:async()=>JSON.parse(localStorage.getItem('mockCloud')||'{}'),setData:async v=>{sdkCalls.push('save');localStorage.setItem('mockCloud',JSON.stringify(v));}}),
leaderboards:{getEntries:async()=>({entries:[{rank:1,score:999,player:{uniqueID:'test-user',publicName:'Tester'}}]}),setScore:async()=>{},getPlayerEntry:async()=>({rank:1})},
adv:{showRewardedVideo:({callbacks:c})=>{sdkCalls.push('reward');c.onOpen();setTimeout(()=>{if(sdkAdMode==='reward'){c.onRewarded();c.onRewarded();}c.onClose();},300);},showFullscreenAdv:({callbacks:c})=>{sdkCalls.push('ad');c.onOpen();setTimeout(()=>c.onClose(true),200);}}
})};
"""


# Real gameplay recording, with mock platform only. No game files are changed.
import sys, time, subprocess, json
lang=sys.argv[1]
out=root/'store-videos'
out.mkdir(exist_ok=True)
temp=out/'takes'
temp.mkdir(exist_ok=True)
length=14
# Drive the real public controls based on upcoming obstacles. No god mode,
# teleports, fake stats, edited HUD or altered physics.
drive="""(n) => {
 const g=window.__game, p=g.player.st;
 if(g.state!=='run')return {state:g.state,d:p.distance};
 const danger=(l)=>g.track.obstacles.some(o=>o.lane===l && o.p.block && o.s < p.distance+19 && o.s+o.p.len > p.distance-2);
 let move=null;
 if (p.laneT>=.96 && danger(p.lane)) {
   for(const dir of (n%2?[-1,1]:[1,-1])){
     const l=p.lane+dir;
     if(l>=g.avenue.leftWalk && l<=2 && !danger(l)){move=dir===1?'right':'left';break;}
   }
   if(!move&&!p.air)move='jump';
 } else if(!p.air && n%12===8)move='jump';
 if(move)g.act(move);
 return {state:g.state,d:p.distance,road:g.avenue.mode};
}"""
def run(cmd): subprocess.run(cmd,check=True)
def probe(path):
    return float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',str(path)]))
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,args=['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    clips=[]
    frames=72
    fps=10
    for take in range(3):
        for attempt in range(3):
            ctx=browser.new_context(viewport={'width':360,'height':640},device_scale_factor=1,is_mobile=True,has_touch=True,locale={'ru':'ru-RU','en':'en-US','kk':'kk-KZ'}[lang])
            page=ctx.new_page()
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.add_init_script('window.__ASTANA_TEST__=true')
            localized_mock=mock.replace("lang:'ru'",f"lang:'{lang}'")
            page.route('**/sdk.js',lambda r:r.fulfill(status=200,content_type='text/javascript',body=localized_mock))
            page.goto(url+'?debug=1',wait_until='domcontentloaded')
            page.wait_for_function("window.sdkCalls?.includes('ready') && !document.getElementById('loader')",timeout=120000)
            page.locator('#start').click()
            page.wait_for_function('window.__game.player.st.distance>2',timeout=20000)
            folder=temp/f'{lang}-{take+1}-{attempt}'
            folder.mkdir(exist_ok=True)
            # Each image is real output from the runtime. Advance actual simulation
            # at fixed time steps between frames so software GPU slowdown doesn't
            # make the final promo look like slow motion.
            for i in range(35+take*12):
                page.evaluate(drive,i//4)
                page.evaluate("window.__game.sim(.1,1/60,false)")
                if page.evaluate("window.__game.state")!='run':break
            result={}
            for n in range(frames):
                result=page.evaluate(drive,n//4)
                if result['state']!='run':break
                page.evaluate("window.__game.sim(.075,1/60,true)")
                page.screenshot(path=str(folder/f'{n:04}.jpg'),type='jpeg',quality=90,animations='disabled')
            ctx.close()
            print(lang,take+1,attempt+1,n,result,'errors',errors,flush=True)
            if n==frames-1 and result.get('state')=='run' and not errors:
                clip=temp/f'{lang}-{take+1}.mp4'
                run(['ffmpeg','-hide_banner','-loglevel','error','-y','-framerate',str(fps),'-i',str(folder/'%04d.jpg'),'-an','-vf','fps=25,scale=404:720:flags=lanczos,setsar=1','-c:v','libx264','-pix_fmt','yuv420p','-crf','20','-movflags','+faststart',str(clip)])
                clips.append(clip)
                break
            if attempt==2:raise RuntimeError(f'Could not record valid {lang} take {take}')
    browser.close()
    dest=out/f'{lang}-gameplay-horizontal.mp4'
    inputs=sum((['-i',str(p)] for p in clips),[])
    run(['ffmpeg','-hide_banner','-loglevel','error','-y',*inputs,'-filter_complex','[0:v][1:v][2:v]hstack=inputs=3:shortest=1,pad=1280:720:34:0:color=0x0b2034[v]','-map','[v]','-an','-c:v','libx264','-pix_fmt','yuv420p','-crf','20','-movflags','+faststart',str(dest)])
    # QA preview: three actual frames from the finished MP4.
    run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(dest),'-vf','fps=1/2,scale=640:360,tile=1x3','-frames:v','1',str(out/f'{lang}-preview.jpg')])
    print('PASS',dest,probe(dest),dest.stat().st_size,flush=True)
server.shutdown()
