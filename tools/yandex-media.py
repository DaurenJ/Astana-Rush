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


out=root/'store-screenshots'
out.mkdir(exist_ok=True)
# All pictures use the real release renderer and HUD. Test-only invulnerability
# prevents the run from ending before a location can be photographed.
# Only unobstructed frames are saved, avoiding intersections with traffic.
capture_js="""(arg) => {
 const g=window.__game, p=g.player.st;
 const clear=()=>!g.track.obstacles.some(o=>Math.abs(o.x-p.x)<2.3 &&
    o.p.block && o.s<p.distance+3 && o.s+o.p.len>p.distance-13);
 if(arg.location!==null){g.teleport(arg.location); g.sim(.7,1/30,false)}
 g.sim(arg.seconds,1/30,false);
 for(let i=0;i<80&&!clear();i++)g.sim(.13,1/30,false);
 if(arg.jump&&clear()) {g.act('jump');g.sim(.22,1/60,false)}
 g.sim(.01,1/60,true);
 return {distance:Math.round(p.distance),clear:clear(),state:g.state,road:g.avenue.mode};
}"""
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,args=['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    for lang in ['ru','en','kk']:
        page=browser.new_page(viewport={'width':360,'height':640},device_scale_factor=3,is_mobile=True,has_touch=True,locale={'ru':'ru-RU','en':'en-US','kk':'kk-KZ'}[lang])
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.add_init_script('window.__ASTANA_TEST__=true')
        localized_mock=mock.replace("lang:'ru'",f"lang:'{lang}'")
        page.route('**/sdk.js',lambda r:r.fulfill(status=200,content_type='text/javascript',body=localized_mock))
        page.goto(url+'?debug=1',wait_until='domcontentloaded')
        try:
            page.wait_for_function("window.sdkCalls?.includes('ready') && !document.getElementById('loader')",timeout=120000)
        except Exception:
            print(lang,'startup error:',errors,page.locator('body').inner_text()[:1500],flush=True)
            raise
        page.locator('#start').click()
        page.wait_for_function("window.__game.player.st.distance>2")
        page.evaluate("window.__game.god=true")
        # Capture a variety of actual sections; teleports are only for testing,
        # and every frame is rendered by the actual game (no synthetic scenery/UI).
        for n,(location,seconds,jump) in enumerate([(None,7,False),(None,11,True),(680,5,False),(1300,5,True),(1950,4,False),(2650,4,True)],1):
            result=page.evaluate(capture_js,{'location':location,'seconds':seconds,'jump':jump})
            if result['state']!='run' or not result['clear']:
                page.evaluate("window.__game.restart();window.__game.god=true")
                result=page.evaluate(capture_js,{'location':location,'seconds':2,'jump':jump})
            if result['state']!='run' or not result['clear']:
                raise RuntimeError(f'Unusable frame: {lang} {n} {result}')
            page.screenshot(path=str(out/f'{lang}-{n:02}.png'),animations='disabled')
            print(lang,n,result,flush=True)
        assert not errors, errors
        page.close()
    browser.close()
server.shutdown()
