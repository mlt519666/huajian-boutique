"""Local optical fixture. Compare the same camera, lighting and pose across revisions."""
from pathlib import Path
import subprocess
from playwright.sync_api import sync_playwright

OUT = Path('.local/optics')
OUT.mkdir(exist_ok=True, parents=True)
baseline = subprocess.check_output(['git','show','986e7c1:public/jewelry-studio.js'])
def serve(route):
    name = route.request.url.split('/')[-1]
    if name == 'fixture':
        route.fulfill(content_type='text/html',body='<style>body{margin:0}</style>')
    elif name == 'baseline.js':
        route.fulfill(content_type='text/javascript',body=baseline)
    elif name in ['three.module.min.js','three.core.min.js','materials-pbr.js','jewelry-studio.js']:
        route.fulfill(content_type='text/javascript',path=Path('public')/name)
    else:
        route.abort()

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport=dict(width=480,height=420))
    errors=[]
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('**/*',serve)
    page.goto('http://localhost/fixture')
    page.evaluate("""async ()=>{
      const T=await import('./three.module.min.js')
      const {buildParisianStudioEnv}=await import('./materials-pbr.js')
      const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
      renderer.setSize(480,420)
      renderer.toneMapping=T.ACESFilmicToneMapping
      renderer.toneMappingExposure=.96
      document.body.append(renderer.domElement)
      const scene=new T.Scene(),cam=new T.PerspectiveCamera(38,480/420,.02,24)
      scene.environment=buildParisianStudioEnv(renderer)
      scene.environmentIntensity=.86
      scene.background=new T.Color(0x263e37)
      scene.add(new T.HemisphereLight(0xfffaf0,0x7c6c5a,.74))
      for(const [c,intensity,x,y,z] of [[0xfff2dc,2.15,-2.4,2.8,2.6],[0xffe0b0,1.15,2.4,1.6,-2.2],[0xeef4ff,.52,1.8,2.4,2.2]]){
        const light=new T.DirectionalLight(c,intensity)
        light.position.set(x,y,z)
        scene.add(light)
      }
      window.draw=async ([name,sku,angle])=>{
        const group=new T.Group()
        scene.add(group)
        const {buildJewel}=await import(name==='before'?'./baseline.js':'./jewelry-studio.js')
        const jewel=buildJewel(group,sku,name.startsWith('low'))
        let count=0
        group.traverse(mesh=>{
          const faces=mesh.material?.uniforms?.faces?.value
          if(!faces)return
          if(name.includes('night'))mesh.material.uniforms.night.value=1
          count=faces.length
          const p=mesh.geometry.attributes.position
          for(const plane of faces)for(let i=0;i<p.count;i++){
            if(plane.w<=0 || plane.x*p.getX(i)+plane.y*p.getY(i)+plane.z*p.getZ(i)>plane.w+.00001)
              throw Error('Cut is not outward convex')
          }
        })
        const [,x,y]=jewel.views[sku==="JWL18"?1:0]
        group.rotation.set(.09,angle,0)
        const focus=new T.Vector3(x,y,0).applyEuler(group.rotation)
        cam.position.copy(focus).add(new T.Vector3(0,0,sku==='JWL18'?.185:.55))
        cam.lookAt(focus)
        renderer.render(scene,cam)
        const gl=renderer.getContext()
        if(gl.getError())throw Error('GL error')
        scene.remove(group)
        jewel.dispose()
        return count
      }
    }""")
    # The jade bangle is built in the overlay, not this catalogue factory.
    for i in range(1,19):
        if i==8:
            continue
        count=page.evaluate('args=>draw(args)',['night',f'JWL{i:02}',.06])
        assert count==(65 if i in (4,9) else 0),(i,count)
        assert not errors,errors
    for sku in ['JWL04','JWL09','JWL18']:
        for name,angle in [('before',.06),('after',.06),('turn',.36),('low',.06),('night',.06),('low-night',.06)]:
            count=page.evaluate('args=>draw(args)',[name,sku,angle])
            assert not errors,errors
            if name!='before' and sku!='JWL18':
                assert count==65,count
            page.screenshot(path=OUT/f'{sku}-{name}.png')
    sheet=browser.new_page(viewport=dict(width=1200,height=1158))
    doc=OUT/'comparison.html'
    labels=['基线 986e7c1','同角度精修','转动后']
    html='<meta charset="utf-8"><style>body{margin:0;display:grid;grid-template-columns:repeat(3,400px);background:#182c28;color:#f5e4c0;text-align:center;font:17px/36px sans-serif}img{width:400px;display:block}</style>'
    for sku in ['JWL04','JWL09','JWL18']:
        for label,key in zip(labels,['before','after','turn']):
            html+=f'<div><img src="{sku}-{key}.png">{sku} · {label}</div>'
    doc.write_text(html,'utf8')
    sheet.goto(doc.resolve().as_uri())
    sheet.screenshot(path=OUT/'comparison.png')
    browser.close()
    print('OPTICS_OK')
