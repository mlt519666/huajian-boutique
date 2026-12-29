"""Run against a local game server. See README for the isolated test setup."""

from playwright.sync_api import sync_playwright
from PIL import Image
import io, base64, sys, server, os
from pathlib import Path

js = """
window.readyMotion=()=>SKINNED_SPECS.every(([k])=>skinnedCharGLBs[k])&&!!propGLBs.sofa
window.sim=(shop,key,kind,mode)=>{
 data={shop}
 const stage=new T.Scene()
 stage.background=new T.Color(0xd4cbbd)
 const light=new T.DirectionalLight(0xfff7e8,2.1)
 light.position.set(2,4,4)
 stage.add(light,new T.HemisphereLight(0xffffff,0xf1dece,1.42))
 const cam=new T.PerspectiveCamera(35,1,.01,50)
 const av=buildSkinnedPerson(2,null,kind,key)
 const p=av.root.position
 stage.add(av.root)
 box(stage,'#aa8866',0,-.04,0,8,.08,8)
 displayItems.length=0
 const o={av,path:[]},m={x:0,z:.88,aim:Math.PI,o,path:[]}
 const visit={shape:'bench',turn:0,x:0,z:0,age:0,party:[m]}
 const staff=mode==='staff',mount=group(av.root)
 if(staff){
  garment(mount,0,'#ba7355').scale.setScalar(.74)
 }else if(mode==='seat'){
  stage.add(clonePropGLB(propGLBs.sofa));p.set(0,0,.88)
  av.root.rotation.y=Math.PI
 }else{
  const g=group(stage,0,0,.75)
  rack(g,0,4,80)
  displayItems.forEach((a,i)=>{a.slot=0;a.piece=i})
  av.path=[];av.spot=[0,0,0]
 }
 R.setSize(460,460,false)
 const shots=[]
 for(let i=0;i<=60;i++){
  if(staff){
   const crate=i>=30
   if(i===30){clear(mount);parcel(mount).scale.setScalar(.66)}
   av.carryBox=crate
   avatar(av,crate?.04:0,.035,0)
   staffGrip(av,mount,crate)
   for(const side of ['l','r']){
    const pt=palmPoint(av,av.rigBones['hand_'+side])
    const sign=side==='l'?1:-1
    const target=crate?new V(sign*.236,mount.position.y-.04,.35):mount.position.clone().add(side==='l'?new V(0,.11,0):new V(-.155,0,0))
    if(!(pt.distanceTo(target)<.055))throw Error(key+' '+i+' '+side+' '+pt.distanceTo(target))
   }
  }else if(mode==='seat')playVisit(visit,.05)
  else{avatar(av,0,.035,0);shopWithBasket(av,[0],'挑选',.035,shop,0)}
  if(mode==='demo'&&i%2===0||mode!=='demo'&&(mode==='seat'?[22,40,60]:[9,19,29,42,58]).includes(i)){
   if(mode==='seat')cam.position.set(...(i===22?[1.7,1.05,2.8]:i===40?[2.8,.96,.6]:[0,1.05,3.25]))
   else if(staff)cam.position.set(i===19||i===58?1.6:.2,1.45,1.65)
   else cam.position.set(2.65,1.95,1.37)
   cam.lookAt(0,mode==='seat'?.75:1,.28)
   R.render(stage,cam)
   shots.push(R.domElement.toDataURL('image/jpeg',.94))
  }
 }
 return [shots,displayItems.map(a=>a.node.visible),av.cart?.items.length]
}
"""
js += """window.integration=({shop,guest,shoppingPlans})=>{
 data={shop,guest,shoppingPlans,now:100,queueStatus:{},team:[],peers:[]}
 window.itemName=k=>shop.designs[k]?.name||String(k);walkers.clear()
 rebuild(shop.layout,shop.theme)
 const original=JSON.stringify(shop.shelf),result=[],actors=[]
 let minGap=10,active=0
 for(let frame=0;frame<460;frame++){
  stamp=performance.now()
  data.now=100+frame*.05
  animatePeople(.05)
  actors.length=0
  for(const w of walkers.values())actors.push({av:w})
  separatePeople(actors,player,free)
  for(const [id,w] of walkers){
   if(!w.root.visible)continue
   if(w.cart?.pickup)active++
   for(const [j,o] of walkers)if(j>id&&o.root.visible)minGap=Math.min(minGap,w.root.position.distanceTo(o.root.position))
  }
  if([100,200,300,390,459].includes(frame))result.push([...walkers].map(([id,w])=>[id,w.pick,w.cart?.items.map(a=>a.k),w.path.length,w.root.position.toArray().map(n=>n.toFixed(1))]))
 }
 return {result,active,minGap,stocks:JSON.stringify(shop.shelf)===original,visible:displayItems.filter(o=>o.node.visible).length}
}

window.verifyRestock=async shop=>{
 const employee=shop.staff.find(st=>st.role==='merchandiser')
 employee.floor=1;employee.serviceAt=0
 data={shop,now:150}
 shop.currentFloor=1
 shop.shelf.fill(0);shop.stock.fill(0);shop.stock[0]=4
 rebuild(shop.layout,shop.theme)
 const av=buildSkinnedPerson(1,null,'man','hero_staff_male')
 const st={id:employee.id,av,holdMount:group(av.root),heldSku:-1}
 const out=[]
 for(let trip=0;trip<2;trip++){
  const rack=st.restockRack=pickRestockRack(trip)
  if(!rack||rack.sku!==0)throw Error('missing rack')
  av.root.position.set(rack.x,0,rack.z)
  window.dutyCommand=async p=>{
   if(p.sku!==0||p.slot!==rack.slot)throw Error('wrong target')
   shop.shelf[0]+=2;shop.stock[0]-=2
   rebuild(shop.layout,shop.theme)
   return true
  }
  await reportDuty(st,'restock')
  if(rising.length!==2)throw Error('new pieces '+rising.length)
  const t=rising[0].start
  for(const when of [-290,200,500,1200,1500]){
   animateStock(t+when)
   if(st.heldSku>=0)staffGrip(av,st.holdMount)
   out.push(displayItems.filter(m=>m.k===0&&m.node.visible).length)
  }
 }
 scene.remove(av.root)
 return out
}
window.verifyBodies=async ids=>{
 let count=0,penetration=[]
 for(const id of ids){
  const type=id.includes('kid_boy')?'boy':id.includes('kid_girl')?'girl':/clerk_male_|custom_0[257]/.test(id)?'man':'woman'
  const key='probe_'+id
  skinnedCharGLBs[key]=await loadSharedCharGLB(id)
  const av=buildSkinnedPerson(count,null,type,key)
  const m={aim:Math.PI,x:0,z:.88}
  for(const angle of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
   const f=new V(Math.sin(angle),0,Math.cos(angle))
   m.x=.88*f.x;m.z=.88*f.z;m.aim=angle+Math.PI
   for(let tick=0;tick<=58;tick++){
    avatar(av,0,.1,m.aim)
    seatPose(av,{turn:angle,x:0,z:0},m,tick*.1)
    if(tick===29){
     const v=new V(),up=new V(0,1,0)
     let inside=0,minY=1,back=1
     av.root.updateMatrixWorld(true)
     av.glbRoot.traverse(m=>{
      if(!m.isSkinnedMesh)return
      for(let k=0;k<m.geometry.attributes.position.count;k++){
       m.getVertexPosition(k,v).applyMatrix4(m.matrixWorld).applyAxisAngle(up,-angle)
       if(Math.abs(v.x)<.72&&v.z>-.21&&v.z<.335&&v.y<.41&&v.y>.27){inside++;minY=Math.min(minY,v.y);back=Math.min(back,v.z)}
      }
     })
     if(inside)penetration.push([id,angle,inside,minY,back])
    }
    const bones=av.rigBones
    for(const side of ['l','r']){
     const at=k=>bones[k+'_'+side].getWorldPosition(new V())
     const foot=at('foot'),knee=at('calf'),hip=at('thigh')
     if(!Number.isFinite(foot.y+hip.y+knee.y)||foot.y<-.002)throw Error(id+' ground '+tick)
     if(tick===29&&(knee.dot(f)<.38||foot.dot(f)<.39||hip.y<.46||hip.y>.67))throw Error(id+' seat '+JSON.stringify({hip,knee,foot}))
    }
   }
   if(Math.abs(av.root.position.y)>.001)throw Error(id+' stand')
  }
  scene.remove(av.root);count++
 }
 const actors=[0,1].map(()=>({av:{root:group(scene)}}))
 const far=new V(8,0,8)
 separatePeople(actors,far,()=>true)
 if(actors[0].av.root.position.distanceTo(actors[1].av.root.position)<.619)throw Error('coincident')
 const a=actors[0].av
 a.safePosition=new V(-.27,0,0);a.root.position.set(.27,0,0)
 separatePeople([actors[0]],far,(x,z)=>Math.abs(x)>.055)
 if(a.root.position.x>0)throw Error('sweep')
 for(const {av} of actors)scene.remove(av.root)
 return {count,penetration}
}
"""
with sync_playwright() as pw:
    b = pw.chromium.launch(channel="chrome", args=["--enable-unsafe-swiftshader"])
    page = b.new_page(viewport={"width": 900, "height": 600})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on(
        "console",
        lambda e: (
            print(e.text[:400], flush=True)
            if e.type == "error" or "fallback" in e.text or "warning:" in e.text
            else None
        ),
    )
    page.route(
        "**/scene.js*",
        lambda r: r.fulfill(
            content_type="text/javascript",
            body=Path("public/scene.js")
            .read_text("utf8")
            .replace("requestAnimationFrame(render)", "void 0")
            + js,
        ),
    )
    page.goto(
        os.environ.get("SHOP_PREVIEW", "http://127.0.0.1:8777/"),
        wait_until="domcontentloaded",
    )

    page.wait_for_function("window.readyMotion?.()", timeout=90000)
    for mode in sys.argv[1:] or ["bodies", "shop", "seat", "pickup", "demo"]:
        if mode == "stock":
            counts=page.evaluate("verifyRestock",server.flagship_store(100))
            print("Restock", counts,flush=True)
            assert counts==[0,1,1,2,2,2,3,3,4,4]
            continue
        if mode == "bodies":
            ids = sorted(
                p.name for p in Path("public/assets/characters/opt").glob("*lod?.glb")
            )
            check = page.evaluate("verifyBodies", ids)
            print(check, flush=True)
            assert check["count"] == len(ids) > 0 and not check["penetration"]
            continue
        if mode == "shop":
            s = server.flagship_store(100)
            s["arrivals"] = [100, 102, 104, 106]
            s["sold"] = s["lost"] = 0
            plans = {i: server.visitor(s, 100, i)["basket"] for i in range(4)}
            print("plans", plans, flush=True)
            check = page.evaluate(
                "integration",
                dict(shop=s, guest=server.visitor(s, 100, 0), shoppingPlans=plans),
            )
            assert check["stocks"] and check["active"] and check["minGap"] > 0.80, check
            assert [r[2] for r in check["result"][-1]] == list(plans.values()), check
            print("Stock, gap and basket checks passed", check["minGap"], flush=True)
            continue
        out = []
        for key, kind in ([("hero_staff_female","woman"),("hero_staff_male","man")] if mode=="staff" else [
            ("cust_man_base", "man"),
            ("cust_woman_qipao", "woman"),
            ("cust_girl_base", "girl"),
            ("cust_boy_base", "boy"),
            ("hero_cust_qipao", "woman"),
        ]):
            frames, visible, items = page.evaluate(
                "args=>sim(...args)", [server.flagship_store(100), key, kind, mode]
            )
            if mode == "pickup":
                assert visible.count(False) == items == 1
            print(key, visible, items, flush=True)
            out.append(
                [
                    Image.open(io.BytesIO(base64.b64decode(x.split(",")[1])))
                    for x in frames
                ]
            )
            if mode == "demo":
                frames = out[0]
                frames[0].save(
                    "basket.gif",
                    save_all=True,
                    append_images=frames[1:],
                    duration=[70] * (len(frames) - 1) + [750],
                    loop=0,
                )
                break
        if mode == "demo":
            continue
        im = Image.new("RGB", (460 * len(frames), 460 * len(out)))
        for j, row in enumerate(out):
            for i, f in enumerate(row):
                im.paste(f, (460 * i, 460 * j))
        im.save(mode + ".jpg", quality=94)
        im.resize((230 * len(frames), 230 * len(out))).save(
            mode + "-small.jpg", quality=92
        )

    assert not errors, errors
