"""Render the real 3D order previews to contact sheets with local Edge (no saved accounts)."""
import os
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass

dist=Path('.local/m1/dist')
http=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(dist)))
Thread(target=http.serve_forever,daemon=True).start()
hook="""
window.drawSampleForTest=(item,angle)=>{
 const host=document.querySelector('#turntable')
 preview({type:'extSku',id:item.id,shape:window.itemShapeKey(item)},host)
 previewRenderer.setPixelRatio(1)
 previewRenderer.setSize(224,196,false)
 dragged=true
 turnOffset=angle
 previewFrame(performance.now())
 return previewRenderer.domElement
}
"""
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
    a=b.new_page(viewport={'width':1180,'height':740},has_touch=True)
    a.set_default_timeout(25000)
    errors=[]
    a.on('pageerror',lambda error: errors.append(str(error)))
    a.on('console',lambda msg: print(msg.text[:260],flush=True) if msg.type=='error' else None)
    a.route('**/scene.js*',lambda route:route.fulfill(content_type='text/javascript',body=(dist/'public/scene.js').read_text('utf8')+hook))
    a.goto('http://127.0.0.1:%s/'%http.server_port)
    a.locator('[data-a=setup]').click()
    a.wait_for_function('s?.setup && window.floor3d')
    a.evaluate("""()=>{pcDept=0;extSku=13;openPage('电脑');document.querySelector('.catalogScroll').scrollTop=400}""")
    a.wait_for_timeout(650)
    a.screenshot(path='.local/cami.png')
    a.evaluate("""()=>{
      const sheet=document.createElement('canvas')
      sheet.id='sheet'
      Object.assign(sheet.style,{position:'fixed',inset:0,zIndex:10000,background:'#f6ecd9',pointerEvents:'none',maxHeight:'none',maxWidth:'none',width:'1120px',height:'960px'})
      sheet.width=1120;sheet.height=960;document.querySelector('dialog').appendChild(sheet)
      window.previewSignatures=new Map()
    }""")
    for first in range(0,280,80):
        res=a.evaluate("""async first=>{
          const ctx=document.querySelector('#sheet').getContext('2d',{willReadFrequently:true})
          const seen=window.previewSignatures, matches=[]
          ctx.fillStyle='#f7eddc';ctx.fillRect(0,0,1120,960)
          for(const it of BOUTIQUE_DATA.CATALOG_200.slice(first,first+80)){
            const x=(it.id%10)*112,y=Math.floor((it.id-first)/10)*120
            const canvas=drawSampleForTest(it,.12)
            ctx.drawImage(canvas,x,y,112,98)
            let hash=0,count=0
            const pixels=ctx.getImageData(x,y,112,98).data
            for(let k=0;k<pixels.length;k+=4){
              hash=Math.imul(hash,31)+pixels[k]+pixels[k+1]*256+pixels[k+2]*65536|0
              if(pixels[k]<211)count++
            }
            if(count<14)throw Error('Empty model '+it.name)
            if(seen.has(hash))matches.push([it.name,seen.get(hash)])
            seen.set(hash,it.name)
            ctx.fillStyle='#463324';ctx.font='10px Microsoft YaHei';ctx.textAlign='center';ctx.fillText(it.id+' '+it.name,x+56,y+111,110)
          }
          return {matches,src:ctx.canvas.toDataURL()}
        }""",first)
        import base64
        Path(f'.local/samples-{first}.png').write_bytes(base64.b64decode(res['src'].split(',')[1]))
        print(first,res['matches'],flush=True)
        assert not res['matches'],res['matches']
    assert not errors,errors
    b.close()
http.shutdown()
