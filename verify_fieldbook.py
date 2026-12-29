from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='msedge')
 p=b.new_page(viewport=dict(width=360,height=780))
 p.on('pageerror',lambda e:print(str(e)))
 p.goto('https://yizhuang-play43.pages.dev/manual.html#checkout',wait_until='domcontentloaded',timeout=60000)
 p.wait_for_selector('#fSelect')
 sizes=p.evaluate("""async()=>{let items=Array.from(document.querySelectorAll('#fSelect option'));return await Promise.all(items.map(async opt=>{let sel=document.querySelector('#fSelect');sel.value=opt.value;sel.dispatchEvent(new Event('change',{bubbles:true}));let img=document.querySelector('.fImage img');let i=new Image();i.src=img.src;try{await i.decode();return i.naturalWidth}catch{return img.src}}))}""")
 assert len(sizes)==42 and all(isinstance(n,int) and n>0 for n in sizes),sizes
 print("42 images decoded")
 for width,height in [(360,780),(844,390),(1280,800)]:
  p.set_viewport_size(dict(width=width,height=height))
  bad=p.evaluate("""()=>Array.from(document.querySelectorAll('#fSelect option')).filter(o=>{const s=document.querySelector('#fSelect');s.value=o.value;s.dispatchEvent(new Event('change',{bubbles:true}));return document.documentElement.scrollWidth>innerWidth+1}).map(o=>o.value)""")
  assert not bad,bad
  print(width,"all chapters OK")
 p.locator('[data-field=zoom]').first.click()
 p.locator('.fZoom button').click()
 p.locator('[data-field=pause]').click()
 print('zoom/pause ok')
 assert p.locator('[data-demo], [data-field=lab]').count()==0
 print('No simulated lessons')
 b.close()
