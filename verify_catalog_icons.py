"""Render catalog icons in Edge and check shape routing and pixel collisions."""
from pathlib import Path
from playwright.sync_api import sync_playwright

src = Path('public/app.js').read_text('utf8')
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='msedge')
    page = browser.new_page()
    page.add_script_tag(path='public/catalog.js')
    page.add_script_tag(content=src[src.index('const itemShapes='):src.index('function desk()')])
    rows = page.evaluate("""async () => {
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=32
      const ctx=canvas.getContext('2d'), seen=new Map(), result=[]
      for(const item of BOUTIQUE_DATA.CATALOG_200){
        const svg=catIcon(item).replace(/#[0-9a-f]{6}/gi,hex=>['#433447','#fff4db','#f6bd58','#d74460'].includes(hex)?hex:'#7696ad').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" stroke="#513626" ').replace('><', '><style>.trim{fill:none;stroke:#ffe2ae;stroke-width:1.5}</style><')
        const img=new Image()
        img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
        await img.decode()
        ctx.clearRect(0,0,32,32)
        ctx.drawImage(img,0,0)
        const pixels=canvas.toDataURL()
        if(!itemShapes[itemShapeKey(item)] || seen.has(pixels))throw Error([item.name,seen.get(pixels)])
        seen.set(pixels,item.name)
        result.push([item.name,itemShapeKey(item)])
      }
      return result
    }""")
    browser.close()
assert len(rows)==280
for name, shape in rows:
    if '鞋' in name or '靴' in name:
        assert shape in ('heel','shoe','boot'), name
    if '牛仔裤' in name:
        assert shape=='jeans', name
for name, expected in {'翠玉平安扣':'jade','宴会礼服西装':'blazer','舒适平角裤':'boxers','小小绅士礼服套':'suit','甜美卫衣裙':'hoodDress','学院针织马甲':'vest'}.items():
    assert dict(rows)[name]==expected, name
print('280 single-color distinct 32px icons and category checks passed')
