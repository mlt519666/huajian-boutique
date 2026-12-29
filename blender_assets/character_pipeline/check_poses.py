"""Chrome contact sheet. Run from repository root with Python Playwright and Pillow."""

import http.server as h, threading, os, sys, base64, io
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image


class Handler(h.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


os.chdir("public")
s = h.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
threading.Thread(target=s.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", args=["--enable-unsafe-swiftshader"])
    page = b.new_page()
    page.on("pageerror", lambda e: print(e))
    page.goto("http://127.0.0.1:%s/" % s.server_port + "char-anim.js")
    page.evaluate("""async()=>{
 const T=await import('./three.module.min.js'),{RealCharacterPipeline}=await import('./char-asset-pipeline.js')
 let p=new RealCharacterPipeline(),r=new T.WebGLRenderer({antialias:true}),s=new T.Scene(),c=new T.OrthographicCamera(-.6,.6,1.05,-1.05,.01,10)
 r.setSize(300,525);r.setClearColor(0x686462);c.position.set(0,.98,4)
 let l=new T.DirectionalLight(0xffeddf,2);l.position.set(-2,4,3);s.add(l,new T.HemisphereLight(0xffffff,0xffeeee,1.55))
 for(let k of ['idle','walk_female','walk_male','talk'])await p.registerSharedMotionPack(new URL('assets/animations/'+k+'.glb',location).href,{[k]:'*'})
 window.shots=async id=>{
 let g=await p.loadRawGLB(new URL('assets/characters/opt/'+id+'.glb',location).href),a=p.buildRigInstance(g,{targetHeightM:1.85}),o=new T.Group();s.add(o);o.add(a.root)
 let out=[]
 for(let [k,t,y] of window.cases){
 a.mixer.stopAllAction()
 const male=/kid_boy|clerk_male|user_custom_0[257]/.test(id)
 const act=a.actions[k==='walk'?(male?'walk_male':'walk_female'):k]
 act.play();a.mixer.update(act.getClip().duration*t)
 o.rotation.y=y;r.render(s,c);out.push(r.domElement.toDataURL('image/jpeg',.93).split(',')[1])}
 s.remove(o);return out}
}""")
    cases = [
        ("idle", 0, 0),
        ("idle", 0, 1.57),
        ("idle", 0, 3.14),
        ("walk", 0.25, 0),
        ("walk", 0.75, 0),
        ("talk", 0.5, 0),
    ]
    page.evaluate("v=>window.cases=v", cases)
    ids = sorted(
        p.stem
        for p in Path("assets/characters/opt").glob("*_lod" + sys.argv[1] + ".glb")
    )
    im = Image.new("RGB", (300 * len(cases), 525 * len(ids)))
    for j, id in enumerate(ids):
        print(j + 1, id, flush=True)
        for i, x in enumerate(page.evaluate("shots", id)):
            im.paste(Image.open(io.BytesIO(base64.b64decode(x))), (300 * i, 525 * j))
    im.save("../" + sys.argv[2] + ".jpg", quality=94)
