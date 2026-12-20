from playwright.sync_api import sync_playwright
import os,subprocess,sys,time
from pathlib import Path
remote='--remote' in sys.argv
root=Path(__file__).resolve().parent
base='https://yizhuang-m23-online.pig-ong.workers.dev/' if remote else 'http://127.0.0.1:8798/'
server=None
if not remote:
 db=root/'.local'/('story-%s.sqlite'%time.time_ns())
 server=subprocess.Popen([sys.executable,'server.py','--port','8798'],env={**os.environ,'SHOP_DB':str(db)},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 time.sleep(1)
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
  for mode in ('showcase','starter'):
   pg=browser.new_page(viewport={'width':920,'height':440},has_touch=True)
   pg.set_default_timeout(60000)
   errors=[]
   pg.on('pageerror', lambda e: (errors.append(str(e)),print('ERROR',e)))
   pg.on('response',lambda r: print('HTTP',r.status,r.url.split('?')[0]) if r.status>=400 else None)
   if not remote:
    hook="""
    window.testScenePose=(x,z,angle=0)=>{
     player.set(x,1.61,z);yaw=angle;pitch=-.17
    }
    window.testRadio=()=>{
     const v=furnishings.find(m=>m.userData.place==='audio').getWorldPosition(new V()).project(camera)
     return [(v.x+1)*innerWidth/2,(1-v.y)*innerHeight/2]
    }
    """
    pg.route('**/scene.js*',lambda r:r.fulfill(content_type='text/javascript; charset=utf-8',body=(root/'public'/'scene.js').read_text('utf8')+hook))
   pg.goto(base+'?'+mode+'=1&v=34',wait_until='domcontentloaded')
   pg.wait_for_function("window.floor3d&&s?.setup&&document.querySelector('#storyGuide:not([hidden])')")
   print(mode,pg.evaluate("[s.stories,document.querySelector('#storyGuide').innerText,document.querySelectorAll('#head button').length]"))
   pg.screenshot(path=str(root/'.local'/(mode+'34.png')))
   if mode=='showcase':
    pg.wait_for_function("s.stories.includes(4)")
    assert pg.evaluate("s.stories.join(',')")== '0,1,2,3,4'
    print('5 chapters in order, automatic')
   else:
    assert pg.evaluate("s.stories.length===0")
    pg.reload(wait_until='domcontentloaded')
    pg.wait_for_function("window.floor3d&&s?.setup")
    pg.wait_for_timeout(3800)
    assert pg.evaluate("document.querySelector('#storyGuide').hidden")
    print('No duplicate intro')
    if not remote:
     pg.evaluate('testScenePose(-3.6,-1.5)')
     pg.wait_for_function("!document.querySelector('#storyGuide').hidden && document.querySelector('#storyGuide').textContent.includes('收边')")
     print('Tailor encounter detected')
     pg.evaluate('testScenePose(3.15,.46,Math.PI/2)')
     pg.wait_for_timeout(650)
     pg.mouse.click(*pg.evaluate('testRadio()'))
     pg.wait_for_function("page==='audio'&&document.querySelector('dialog[open]')",timeout=6000)
     print('3D radio opens audio settings')
   assert not errors,errors
   pg.close()
  browser.close()
finally:
 if server:server.terminate()
