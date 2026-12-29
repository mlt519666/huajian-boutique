import subprocess,sys
from playwright.sync_api import sync_playwright
proc=subprocess.Popen([sys.executable,'-m','http.server','18779','--bind','127.0.0.1','--directory','.local/m1/dist'],stderr=subprocess.DEVNULL)
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='msedge',args=['--enable-unsafe-swiftshader'])
  a=b.new_page(viewport={'width':915,'height':412},has_touch=True,is_mobile=True)
  a.set_default_timeout(24000)
  errors=[]
  a.on('pageerror',lambda e: errors.append(str(e)))
  a.on('response',lambda r:print(r.status,r.url) if r.status>=400 else None)
  import os
  a.add_init_script("localStorage.setItem('rkyz-zoom-pct','130')")
  a.goto(os.getenv('GAME_URL','http://127.0.0.1:18779/'))
  try:
   a.locator('[data-a=setup]').click()
   a.wait_for_function('s?.setup && window.floor3d')
   session=a.context.new_cdp_session(a)
   def swipe(dx,dy):
    for kind,x,y in [('touchStart',610,170),('touchMove',610+dx,170+dy),('touchEnd',0,0)]:
     session.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=[dict(x=x,y=y)] if x else []))
    a.wait_for_timeout(150)
    return a.evaluate('[+floor3d.pose()[2],floor3d.debug().pitch]')
   y,p=a.evaluate('[+floor3d.pose()[2],floor3d.debug().pitch]')
   assert swipe(70,0)[0]>y
   assert abs(swipe(-70,0)[0]-y)<.01
   assert swipe(0,-60)[1]>p
   assert abs(swipe(0,60)[1]-p)<.01
   print('Touch directions OK',flush=True)

   assert a.evaluate("floor3d.fov()===70 && !document.querySelector('[data-a=缩放]')")
   a.mouse.move(430,140)
   a.mouse.wheel(0,2000)
   a.wait_for_function("floor3d.zoom()===.7")
   def touches(kind,points):
    session.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=[dict(x=x,y=y,id=n) for n,(x,y) in enumerate(points)]))
   touches('touchStart',[(430,140),(530,140)])
   touches('touchMove',[(300,140),(650,140)])
   touches('touchEnd',[])
   assert a.evaluate("floor3d.zoom()===1.3 && floor3d.fov()===70 && Math.abs(+floor3d.pose()[2])<.001")
   pad=a.locator('#pad').bounding_box()
   x=pad['x']+pad['width']/2
   z=pad['y']+pad['height']/2
   a.evaluate('''window.heights=[];window.track=true;requestAnimationFrame(function sample(){
    heights.push(floor3d.debug().eye[1]);if(track)requestAnimationFrame(sample)
   })''')
   touches('touchStart',[(x,z)])
   touches('touchMove',[(x-2,z-46)])
   try:a.wait_for_function('Number(floor3d.pose()[1]) < -1.68')
   finally:touches('touchEnd',[])
   a.wait_for_timeout(1250)
   a.evaluate('window.track=false')
   assert a.evaluate('heights.length>4 && Math.max(...heights)-Math.min(...heights)<.00001')
   def error():
    return a.evaluate('''()=>{const [x,y,z]=floor3d.debug().eye;return Math.max(Math.abs(Math.atan2(-x,z+3.38)-floor3d.pose()[2]),Math.abs(Math.atan2(1.24-y,Math.hypot(x,z+3.38))-floor3d.debug().pitch))}''')
   print('Off-axis pose and angular error',a.evaluate('floor3d.pose()'),error(),flush=True)
   assert error()<.015
   before=a.evaluate('floor3d.pose().slice(0,2)')
   manual=swipe(84,0)
   a.wait_for_timeout(720)
   assert a.evaluate('Number(floor3d.pose()[2])')==manual[0] and error()>.15
   a.keyboard.press('e')
   a.wait_for_function("floor3d.work.active()==='收银'")
   a.wait_for_timeout(950)
   assert before==a.evaluate('floor3d.pose().slice(0,2)') and error()<.015
   a.keyboard.press('Escape')
   # Verify 3D displayed sample count matches shelf stock on the rack
   assert a.evaluate("floor3d.debug().samples.length === s.shelf[0]")
   # Walk near the display booth/rack at (-3, 1) slightly off-axis and confirm view aligns to rack center
   a.evaluate("floor3d.goto(-1.95, 1.35)")
   a.wait_for_function("Math.hypot(Number(floor3d.pose()[0])+1.95, Number(floor3d.pose()[1])-1.35) < .28")
   a.wait_for_timeout(150)
   # Aim roughly toward the rack (off-center by ~25 deg) then nudge with walk key so stop-alignment fires
   swipe(-280,0)
   a.keyboard.down('a');a.wait_for_timeout(120);a.keyboard.up('a')
   a.wait_for_timeout(1150)
   rack_err=a.evaluate('''()=>{const [x,y,z]=floor3d.debug().eye;const dx=-3-x,dz=1-z;const dyaw=Math.atan2(Math.sin(Math.atan2(dx,-dz)-Number(floor3d.pose()[2])),Math.cos(Math.atan2(dx,-dz)-Number(floor3d.pose()[2])));return Math.max(Math.abs(dyaw),Math.abs(Math.atan2(1.24-y,Math.hypot(dx,dz))-floor3d.debug().pitch))}''')
   print('Rack off-axis angular error',rack_err,flush=True)
   assert rack_err<.02
   a.set_viewport_size(dict(width=412,height=915))
   a.wait_for_function('floor3d.fov()===86')
   assert not errors
   print('Stable walk, fixed FOV, stop alignment, rack alignment, manual override and desk alignment OK')
  finally:
   print(ascii(errors[:3]))
   a.screenshot(path='.local/camera.png')
finally: proc.terminate()
