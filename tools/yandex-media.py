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
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,args=['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    for device,viewport,scale in [('mobile',{'width':360,'height':640},3),('desktop',{'width':1280,'height':720},1)]:
        page=browser.new_page(viewport=viewport,device_scale_factor=scale,is_mobile=device=='mobile',has_touch=device=='mobile',locale='ru-RU')
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.add_init_script('window.__ASTANA_TEST__=true')
        page.route('**/sdk.js',lambda r:r.fulfill(status=200,content_type='text/javascript',body=mock))
        page.goto(url+'?debug=1',wait_until='domcontentloaded')
        page.wait_for_function("window.sdkCalls?.includes('ready') && !document.getElementById('loader')",timeout=90000)
        page.locator('#start').click()
        page.wait_for_function("window.__game.player.st.distance>2")
        page.evaluate("window.__game.god=true; window.__game.sim(8,1/30,true)")
        page.wait_for_timeout(700)
        assert page.evaluate("window.__game.state==='run'")
        page.screenshot(path=str(out/f'{device}-01.png'),animations='disabled')
        page.evaluate("window.__game.sim(25,1/30,true)")
        page.wait_for_timeout(700)
        assert page.evaluate("window.__game.state==='run'")
        page.screenshot(path=str(out/f'{device}-02.png'),animations='disabled')
        assert not errors, errors
        print(device,'captured',page.evaluate('window.__game.player.st.distance'))
        page.close()
    browser.close()
server.shutdown()
