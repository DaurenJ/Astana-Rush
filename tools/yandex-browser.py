"""Chromium integration against production HTML + mock SDK; never calls a real account."""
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
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),headless=True,args=['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    page=browser.new_page(viewport={'width':390,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True,locale='en-US')
    errors=[];bad=[];external=[];recorded_requests=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('response',lambda r:bad.append((r.status,r.url)) if r.status>=400 else None)
    page.on('request',lambda r:external.append(r.url) if not r.url.startswith(url) and not r.url.startswith(('data:','blob:')) else None)
    page.on('request',lambda r:recorded_requests.append(r.url) if '/assets/sfx/' in r.url else None)
    page.add_init_script('window.__ASTANA_TEST__=true')
    page.route('**/sdk.js',lambda r:r.fulfill(status=200,content_type='text/javascript',body=mock))
    page.goto(url+'?debug=1&q=3',wait_until='domcontentloaded')
    page.wait_for_function("window.sdkCalls?.includes('ready') && !document.getElementById('loader')",timeout=90000)
    assert page.locator('#start').inner_text()=='Начать забег'
    assert page.evaluate("sdkCalls.filter(x=>x==='ready').length")==1
    page.locator('#menu .gearBtn').click()
    page.locator('#settings .credits summary').click()
    page.locator('#settings .credits[open] p').first.wait_for(state='visible')
    assert 'Meshy' in page.locator('#settings .credits').inner_text()
    page.evaluate("window.__game.audio.ride(true,.5);window.__game.audio.ride(false)")
    page.locator('#settings .close').click()
    page.locator('#start').click()
    page.wait_for_function("sdkCalls.includes('start')")
    page.wait_for_function("window.__game.player.st.distance>2")
    page.evaluate("window.__game.god=true; sdkEvents.game_api_pause()")
    d=page.evaluate('window.__game.player.st.distance')
    page.wait_for_timeout(600)
    assert page.evaluate('window.__game.player.st.distance')==d
    page.evaluate("sdkEvents.game_api_resume()")
    page.wait_for_function('window.__game.player.st.distance > '+str(d))
    page.locator('#pauseBtn').click()
    page.evaluate("sdkEvents.game_api_pause();sdkEvents.game_api_resume()")
    d=page.evaluate('window.__game.player.st.distance')
    page.wait_for_timeout(400)
    assert page.evaluate('window.__game.player.st.distance')==d
    page.locator('#resume').click()
    page.evaluate("window.__game.timeLeft=.05")
    page.wait_for_function("window.__game.state==='over'")
    wallet=lambda:page.evaluate("JSON.parse(JSON.parse(localStorage.getItem('astanaRush.yg.v1:test-user')).values['astanaRush.progress']).wallet")
    balance=wallet()
    page.locator('#oReward').click()
    page.wait_for_function("document.querySelector('#shareStatus').textContent.includes('5 000')")
    assert wallet()==balance+5000
    assert page.locator('#oReward').is_disabled()
    page.wait_for_timeout(400)
    page.locator('#again').click()
    page.wait_for_function("window.__game.state==='run'")
    assert page.evaluate("sdkCalls.filter(x=>x==='ad').length")==0
    page.evaluate("window.__game.timeLeft=.05")
    page.wait_for_function("window.__game.state==='over'")
    page.evaluate("sdkAdMode='no-reward'")
    balance=wallet()
    page.locator('#oReward').click()
    page.wait_for_function("document.querySelector('#shareStatus').textContent.includes('недоступно')")
    assert wallet()==balance
    page.locator('#again').click()
    page.wait_for_function("window.__game.state==='run'")
    assert page.evaluate("sdkCalls.filter(x=>x==='ad').length")==1
    page.set_viewport_size({'width':844,'height':390})
    page.wait_for_timeout(500)
    assert not page.evaluate("window.__boot.failed")
    page.screenshot(path='/tmp/astana-yg-landscape.png')
    page.wait_for_function("JSON.parse(localStorage.getItem('mockCloud')||'{}').astanaRush?.values?.['astanaRush.progress']",timeout=15000)
    print('PASS browser:',page.evaluate('sdkCalls'), 'wallet',wallet(),'errors',errors,'bad',bad,'external',external)
    assert not errors and not bad and not external and not recorded_requests
    page.reload(wait_until='domcontentloaded');page.wait_for_function("window.sdkCalls?.includes('ready')",timeout=90000)
    assert wallet()>=balance
    page.set_viewport_size({'width':390,'height':844})
    page.screenshot(path='/tmp/astana-yg-menu.png')
    print('PASS: reload, persistent wallet, portrait/landscape, SDK language overrides browser locale')
    browser.close()
server.shutdown()
