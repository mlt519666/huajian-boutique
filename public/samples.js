// Catalog turntable. Local pattern measurements use +Y down, +Z toward the shopper.
// All generated surfaces are owned by one preview and released on selection change.
import * as T from './three.module.min.js'
const {sin,cos,PI:pi,abs,max,min,pow}=Math,tau=2*pi
const point=([x,y,z])=>new T.Vector3(x,-y,z)
const tint=(c,f)=>'#'+new T.Color(c).multiplyScalar(f).getHexString()
const ivory='#fff4da',brass='#dbac58',dark='#2b2330',wood='#945433',rose='#b33a54'
export function sampleModel(parent,item,key){
 const owned=new Set(),palette=new Map()
 const own=o=>{owned.add(o);return o}
 const root=new T.Group()
 parent.add(root)
 const i=item.id,n=item.name,is=(...ids)=>ids.includes(i),has=re=>re.test(n)
 const c=has(/白衬衫|婚纱/)?'#f7f5ec':has(/牛仔/)?(item.dept===2?'#6594c5':has(/水洗/)?'#86a9c9':'#395981'):i===64?'#262230':item.color
 const edge=tint(c,.47),light=tint(c,1.43),thread=has(/牛仔/)?'#e3ae6d':light
 function fabric(col){
  if(col.isMaterial)return col
  if(!palette.has(col)){
   const metal=[brass,'#bfc5d1'].includes(col),sleek=has(/缎|丝|皮|高跟|礼服|绸/)
   const m=own(new T.MeshStandardMaterial({color:col,side:T.DoubleSide,roughness:metal?.21:sleek?.36:.76,metalness:metal?.75:.025,envMapIntensity:metal?1.1:.37}))
   palette.set(col,m)
  }
  return palette.get(col)
 }
 function print(){
  const plaid=has(/格纹|华夫/),knit=has(/毛衣|针织|羊绒/),floral=has(/碎花|印花|织锦|星光|绣花/),stripes=has(/条纹/),twill=has(/牛仔/),quilt=has(/菱格|鳄鱼/)
  if(!plaid&&!knit&&!floral&&!stripes&&!twill&&!quilt)return c
  const el=document.createElement('canvas');el.width=el.height=512
  const ctx=el.getContext('2d')
  ctx.fillStyle=c;ctx.fillRect(0,0,512,512)
  for(let j=0;j<512;j+=plaid?64:stripes?48:knit?12:4){
   if(stripes||plaid){
    ctx.fillStyle=plaid?'#fff1cc73':'#fff2ce'
    if(plaid||has(/衬/))ctx.fillRect(j,0,plaid?15:10,512)
    if(plaid||!has(/衬/))ctx.fillRect(0,j,512,plaid?15:17)
    if(plaid){ctx.fillStyle='#352b404d';ctx.fillRect(j+23,0,6,512);ctx.fillRect(0,j+23,512,6)}
   }
   if(knit||twill){
    ctx.fillStyle='#170c2129';ctx.fillRect(j,0,knit?4:1,512)
    ctx.fillStyle='#ffebbf36';ctx.fillRect(j+3,0,knit?3:1,512)
   }
  }
  if(quilt)for(let a=-512;a<1024;a+=64)for(const v of [-1,1]){
   ctx.strokeStyle=edge;ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(a,0);ctx.lineTo(a+512*v,512);ctx.stroke()
  }
  if(floral)for(let y=32;y<512;y+=64)for(let x=(y%128===32?16:48);x<512;x+=64){
   for(let j=0;j<5;j++){ctx.fillStyle=ivory;ctx.beginPath();ctx.arc(x+cos(tau*j/5)*8,y+sin(tau*j/5)*8,6,0,tau);ctx.fill()}
   ctx.fillStyle=rose;ctx.fillRect(x-4,y-4,8,8)
  }
  const map=own(new T.CanvasTexture(el));map.colorSpace=T.SRGBColorSpace
  const m=own(fabric(c).clone());m.map=map; m.color.set('#ffffff')
  return m
 }
 const cloth=print(),sphere=own(new T.SphereGeometry(1,20,14)),cube=own(new T.BoxGeometry())
 let stage=root
 function put(geo,color,x=0,y=0,z=0){
  const o=new T.Mesh(geo,fabric(color));stage.add(o);o.position.set(x,-y,z);return o
 }
 function ell(color,x,y,z,a,b=a,d=a){let o=put(sphere,color,x,y,z);o.scale.set(a,b,d);return o}
 function block(color,x,y,z,a,b,d){let o=put(cube,color,x,y,z);o.scale.set(a,b,d);return o}
 function cord(color,r,coords,loop=false,smooth=false){
  const pts=coords.map(point)
  const spline=smooth?new T.CatmullRomCurve3(pts,loop):new T.CurvePath()
  if(!smooth)for(let j=1;j<pts.length+(loop?1:0);j++)spline.add(new T.LineCurve3(pts[j-1],pts[j%pts.length]))
  return put(own(new T.TubeGeometry(spline,max(12,coords.length*(smooth?5:2)),r,7,loop)),color)
 }
 function ring(col,x,y,z,a,b,r,horizontal=false){
  const o=put(own(new T.TorusGeometry(a,r,10,48)),col,x,y,z)
  o.scale.y=b/a;if(horizontal)o.rotation.x=pi/2;return o
 }
 function panel(col,coords){
  const geo=own(new T.BufferGeometry()).setFromPoints(coords.map(point))
  const idx=[];for(let j=2;j<coords.length;j++)idx.push(0,j-1,j)
  geo.setIndex(idx);geo.computeVertexNormals();return put(geo,col)
 }
 // Non-circular cross sections allow gathered hems, cut necklines and tapered sleeves.
 function loft(col,rows,{fold=0,count=12,warp,boxy=1,trim=0}={}){
  const N=64,xyz=[],uv=[],idx=[],rings=[]
  const sp=v=>Math.sign(v)*pow(abs(v),boxy)
  rows.forEach(([y,w,d,x=0,z=0,gain=1],j)=>{
   const band=[]
   for(let a=0;a<=N;a++){
    const t=tau*(a/N-.5),f=fold*gain*(cos(count*t)+.23*sin((count+3)*t))
    const pt=[x+sp(sin(t))*(w+f*.5),y,z+sp(cos(t))*(d+f)]
    if(warp)warp(pt,t,j)
    xyz.push(pt[0],-pt[1],pt[2]);uv.push(a/N,1-j/(rows.length-1))
    if(a<N)band.push(pt)
    if(j&&a){
     const k=j*(N+1)+a;idx.push(k-N-2,k-1,k,k-N-2,k,k-N-1)
    }
   }
   rings.push(band)
  })
  const geo=own(new T.BufferGeometry())
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(idx);geo.computeVertexNormals()
  put(geo,col)
  if(trim)cord(trim,.006,rings.at(-1),true)
  return rings
 }
 function flower(x,y,z,r=.05,color=ivory){
  for(let a=0;a<5;a++)ell(color,x+sin(a*tau/5)*r*.56,y+cos(a*tau/5)*r*.56,z,r*.37,r*.48,r*.14).rotation.z=a*tau/5
  ell(brass,x,y,z+r*.12,r*.24)
 }
 function bow(x,y,z,r=.065,col=rose){
  for(const s of [-1,1]){
   ell(col,x+s*r*.6,y,z,r*.7,r*.45,r*.25).rotation.z=s*.23
   panel(col,[[x,y,z],[x+s*r*.7,y+r*1.1,z],[x+s*r*.13,y+r*.95,z+.01]])
  }
  ell(brass,x,y,z+.01,r*.28)
 }
 function hanger(width=.32,clips=false){
  cord(brass,.009,[[0,.05,0],[0,-.045,0],[.036,-.08,0],[.03,-.123,0],[-.017,-.13,0],[-.04,-.095,0]],false,true)
  for(const s of [-1,1]){
   cord(wood,.018,[[0,.008,0],[s*width*.58,.06,0],[s*width,.088,0]],false,true)
   if(clips)block(brass,s*width*.74,.108,.045,.05,.083,.13)
  }
  cord(wood,.009,[[-width,.088,0],[width,.088,0]])
 }
 function pocket(x,y,z,w,col=c){
  const pts=[[x-w,y,z],[x+w,y,z],[x+w,y+w*1.45,z],[x,y+w*1.85,z],[x-w,y+w*1.45,z]]
  panel(col,pts);cord(thread,.005,pts,true);block(edge,x,y+.015,z+.004,2*w,.009,.006)
  ell(brass,x,y+.025,z+.01,.009)
 }
 function trousers(bib=false){
  const short=has(/短裤|裙裤|平角|内裤/),balloon=has(/灯笼/),wide=has(/阔腿|宽松/),flare=i===55,slim=is(54,60,106,115,175),cargo=has(/工装|多袋/),jeans=has(/牛仔/)
  const y=bib?.5:.12, end=y+(is(144,145,207)?.24:short?.43:has(/九分/)?1.04:1.26)
  hanger(.28,true)
  if(bib){
   for(const s of [-1,1]){
    cord(c,.027,[[s*.17,.31,.066],[s*.21,.075,0],[s*.13,.4,-.068]],false,true)
    ell(brass,s*.156,.286,.093,.018)
   }
   loft(cloth,[[.25,.17,.085],[.41,.2,.108],[.51,.262,.133]])
   pocket(0,.3,.124,.08)
  }
  loft(cloth,[[y,.26,.114],[y+.062,.27,.122],[y+.15,.298,.137],[y+.2,.29,.127]],{boxy:.8})
  loft(edge,[[y,.262,.119],[y+.055,.273,.126]],{boxy:.8,trim:thread})
  block(c,0,y+.11,.139,.042,.19,.018);ell(brass,0,y+.03,.154,.016)
  for(const s of [-1,1]){
   const width=wide?.182:flare?.176:short?.156:slim?.068:balloon?.085:cargo?.138:.114
   const rows=[[y+.105,.144,.12,s*.144],[y+.205,.154,.132,s*.147],[y+(end-y)*.61,flare||slim?.099:balloon?.22:wide?.17:.14,.114,s*.168],[end-.044,balloon?.15:width,.1,s*(width+.037)],[end,width,.096,s*(width+.037)]]
   if(end-y<.33)rows.splice(2,1)
   loft(cloth,rows,{fold:.006,trim:thread})
   block(c,s*.167,y+.032,.108,.026,.081,.026)
   cord(thread,.006,[[s*.12,y+.06,.126],[s*.19,y+.135,.13],[s*.27,y+.144,.094]],false,true)
   if(jeans){ell(brass,s*.12,y+.068,.132,.008);pocket(s*.146,y+.103,-.145,.077)}
   if(has(/加绒保暖裤/))block(ivory,s*(width+.037),end-.028,0,width*1.94,.054,.21)
   if(cargo){pocket(s*.23,y+.32,.122,.092,light);if(i===110)pocket(s*.21,y+.59,.116,.068)}
   if(has(/运动|瑜伽|西裤|烟管|通勤|西装裤/))cord(has(/运动/)?ivory:edge,has(/运动/)?.011:.004,rows.map(([h,w,d,x])=>[x,h,d+.006]),false,true)
   if(i===173)ell(edge,s*.17,y+.72,.128,.089,.102,.012)
  }
  if(has(/运动|灯笼|裙裤/))bow(0,y+.04,.17,.044,i===183?rose:ivory)
 }
 function skirt(y=.13,waist=.26){
  const full=has(/伞裙|蓬蓬|公主|婚纱|纱裙|演出/),fitted=has(/旗袍|小黑|包臀|皮半|修身/),tail=has(/鱼尾/),pleat=has(/百褶|马面/),layers=has(/蛋糕|蓬蓬|纱裙|公主/)
  const len=is(44,46,49,64,178,179,180,166)?.57:has(/礼服|婚纱|长裙|马面|旗袍|汉裳/)?1.15:.83
  const w=full?.66:tail?.55:fitted?.29:pleat?.54:is(42,62,65,70,190)?.47:.403
  const rows=[[y,waist,.127,0,0,.12],[y+.09,waist+.042,.15,0,0,.3],[y+len*.35,full?.466:tail?.31:waist+.09,.18,0,0,.7],[y+len*.67,tail?.255:full?.58:fitted?.29:w*.89,full?.29:.19],[y+len,w,full?.36:tail?.32:fitted?.15:.224]]
  const opts={fold:pleat?.037:full?.032:fitted?.008:.021,count:pleat?21:13,trim:thread,warp:(p,t,j)=>{if(j===4)p[1]+=.013*sin(t*7)}}
  loft(cloth,rows,opts)
  if(layers)for(let j=1;j<=3;j++){
   const a=rows[j],b=rows[j+1]
   loft(j===2?light:cloth,[[a[0],a[1]+.02,a[2]+.018],[b[0],b[1]+.06,b[2]+.043]],{fold:.022,count:17,trim:ivory})
  }
  loft(has(/马面|礼服/)?brass:edge,[[y-.008,waist+.008,.134],[y+.045,waist+.029,.152]],{trim:thread})
  if(is(46,49,44,193))for(let k=0;k<5;k++)ell(brass,0,y+.074+.094*k,.166+k*.011,.012)
  if(i===51){panel(edge,[[-.11,y+.04,.166],[.11,y+.04,.166],[.17,y+len,.28],[-.17,y+len,.28]]);flower(0,y+len-.13,.296,.088,brass)}
  if(is(63,71,178,184,181,191,192))bow(0,y+.03,.183,.072,i===71?ivory:rose)
  if(has(/旗袍|汉裳|汉服|星光|茶歇/))for(let j=0;j<3;j++)flower(.124-j*.07,y+len-.16+j*.04,full?.399:fitted?.202:.27,.043-j*.006)
 }
 function upper(){
  const strap=is(13,156,62,181,71),bare=is(14,67),vest=key==='vest'||key==='tank'||strap||bare
  const dress=['dress','qipao','gown','hoodDress'].includes(key)||is(5,190,205)
  const wrap=has(/汉服|汉裳|浴袍|茶歇/),cape=has(/披风/),hood=has(/连帽|冲锋|防晒|派克|卫衣裙/)||i===141
  const jacket=has(/西装|大衣|风衣|燕尾|礼服外套|礼服套|校服|夹克/),shirt=has(/衬衫|Polo|POLO|睡衣/),frog=has(/唐装|盘扣|中山|国风|中式|旗袍|汉服/),high=has(/高领|立领/)||frog&&!wrap
  const open=jacket||shirt||has(/开衫|拉链|羽绒|棒球|马甲|外套|亨利|卫衣套装/),double=has(/双排|双面/),puff=has(/羽绒|棉衣/),wide=has(/oversize|重磅|棒球/), cropped=has(/短款|露脐/)
  const short=has(/短袖|短衫|条纹T|童T|印花T|亨利|Polo|POLO|古巴|度假|旗袍|泡泡袖|短款卫衣|小黑/)||is(22,38,78,63,65,184,186,187,191,193)
  const sleeveless=vest||cape||is(3,66,68)
  const long=has(/风衣|大衣|浴袍|派克|燕尾/), end=dress?.593:long?1.34:cropped?.564:bare?.553:wide?.94:strap?.794:item.dept===2?.804:.88
  const shoulder=sleeveless?.236:wide?.42:puff?.371:.337, waist=dress?.221:wide?.38:bare?.241:jacket?.302:strap?.24:.293
  const hem=cape?.72:long?.436:dress?waist:wide?.378:bare?.26:has(/修身/ )?.265:waist+.045
  const top=strap||bare?.294:has(/一字肩/)?.162:.055
  hanger(bare?.255:strap?.233:shoulder,bare)
  if(bare)for(const s of [-1,1])cord(brass,.009,[[s*.19,.108,.07],[s*.2,top+.035,.08]])
  const vneck=i===7||wrap||jacket||key==='vest'
  const shape=(p,t,j)=>{
   if(j===0){
    if(strap)p[1]+=.098*pow(abs(cos(t)),2)+.038*abs(sin(t))
    else if(bare)p[1]+=.031*cos(t*4)
    else if(!high&&cos(t)>0){
     p[1]+=(vneck?.185:has(/方领/)?.132:.104)*(vneck?1-abs(sin(t)):has(/方领/)?min(1,cos(t)*6):pow(cos(t),2))
    }
   }
   if(j===4&&has(/燕尾/) && cos(t)>0)p[1]-=.48*cos(t)
  }
  const rows=[[top,strap||bare?.242:has(/一字肩/)?.309:has(/方领/)?.167:.137,.093,0,0,0],
   [strap||bare?.42:high?.128:.214,shoulder,.14,0,0,.03],[strap||bare?.45:.316,sleeveless?.264:wide?.39:.327,.163,0,0,.22],[dress?.50:(end+.31)/2,waist,.134,0,0,.51],[end,hem,dress?.127:long?.21:.161]]
  if(cape)rows[3][1]=.53
  const bands=loft(cloth,rows,{fold:dress?.009:.014,warp:shape,trim:thread})
  cord(edge,.009,bands[0],true)
  if(strap)for(const s of [-1,1]){
   const r=i===181?.032:.012
   cord(c,r,[[s*.192,.344,.062],[s*.199,.18,.036],[s*.197,.056,0],[s*.195,.158,-.034],[s*.192,.344,-.062]],false,true)
   block(brass,s*.194,.245,.055,r*2.44,.021,.018)
   if(i===181)ell(brass,s*.183,.36,.08,.021)
  }
  if(!sleeveless)for(const s of [-1,1]){
   const lantern=has(/雪纺|泡泡|马海毛|法式方领/),flow=has(/汉服|汉裳/),raglan=has(/棒球|假两件/),len=short?.406:cropped||dress?.739:.895
   const cuff=flow?.202:short&&!lantern?.123:puff?.105:.073
   const x=shoulder+(flow?.365:short?.161:.172)
   const sleeve=[[.09,.041,.06,s*shoulder*.72,0,0],[.139,.109,.105,s*(shoulder-.011)],[.243,lantern?.169:.123,.139,s*(shoulder+.043)],[(len+.235)/2,lantern?.171:flow?.154:.114,.117,s*(x-.049)],[len-.044,lantern?.134:cuff,.098,s*x],[len,cuff,.09,s*x]]
   loft(raglan?ivory:cloth,sleeve,{fold:.006,trim:thread,warp:(p,t,j)=>{if(short&&j>=4)p[1]-=sin(t)*s*.055}})
   if(!short||lantern)loft(is(93,15,129,201)?ivory:edge,[[len-.052,cuff+.012,.102,s*x],[len+.015,cuff,.094,s*x]],{trim:thread})
   if(i===93)ell(brass,s*x,len-.02,.112,.018)
   if(puff)for(let k=0;k<4;k++)ring(edge,s*(shoulder+.073+.025*k),.32+k*.138,0,.12,.128,.006,true)
  }
  if(high)loft(c,[[has(/高领/)?-.052:.012,.131,.089],[.064,.14,.097]],{trim:thread})
  if(puff)for(let k=0;k<4;k++){
   const y=.233+(end-.23)*k/4
   loft(cloth,[[y,.317,.15],[y+.044,.356,.196],[y+(end-.23)/4,.316,.15]],{trim:edge})
  }
  if(hood){
   ell(edge,0,.085,-.094,.219,.197,.13)
   cord(c,.043,[[-.21,.12,.022],[-.19,-.025,-.025],[0,-.102,-.055],[.19,-.025,-.025],[.21,.12,.022],[0,.203,.15],[-.21,.12,.022]],false,true)
   for(const s of [-1,1])cord(ivory,.008,[[s*.064,.18,.171],[s*.083,.369,.178]])
  }
  if(wrap){
   for(const s of [-1,1])cord(ivory,.024,[[s*.144,.063,.063],[s*.09,.206,.162],[-s*.118,.437,.16],[-s*.226,.515,.094]],false,true)
  }else if(frog){
   cord(brass,.008,[[0,.06,.107],[.04,.143,.143],[.244,.26,.11],[.273,.375,.087]],false,true)
   for(let k=0;k<3;k++){const y=.207+k*.103,x=key==='qipao'?.133+k*.044:0
    cord(brass,.009,[[x-.048,y,.168],[x+.048,y,.168]]);ell(brass,x,y,.176,.019)}
  }else if(open){
   const polo=has(/Polo|POLO|亨利/),bottom=polo?.36:has(/燕尾/)?.829:end,zz=puff?.204:.171
   if(!is(22,38,78,167))cord(edge,.012,[[0,jacket?.32:.164,zz],[0,.317,zz],[0,(bottom+.3)*.5,zz-.016],[0,bottom,long?.22:zz]])
   if(!puff&&!has(/拉链|冲锋|机车/))for(let j=jacket?.408:.234;j<bottom-.035;j+=.112){
    for(const s of double?[-1,1]:[0])ell(brass,s*.074,j,zz+.008+(long?max(0,j-.7)*.077:0),.016,.016,.009)
   }
   if((jacket||shirt)&&!is(22,38,78)&&!hood)for(const s of [-1,1]){
    const fold=jacket?.374:.241,L=jacket?.244:.167
    panel(jacket?edge:ivory,[[s*.132,.043,.086],[s*L,.135,.137],[s*(jacket?.024:.102),fold,.191],[0,.164,.16]])
    cord(thread,.005,[[s*.132,.043,.096],[s*L,.135,.141],[s*(jacket?.024:.102),fold,.197]])
   }
  }
  if(has(/风衣|浴袍/)){
   loft(edge,[[.507,.351,.179],[.578,.348,.184]],{trim:thread})
   block(brass,0,.54,.198,.124,.082,.024);block(c,0,.54,.217,.086,.05,.012)
  }
  if(has(/男士基础白衬衫/))pocket(.147,.29,.175,.093,'#aebecf')
  if(has(/儿童冲锋衣/))for(const s of [-1,1])cord('#ffcc47',.019,[[s*.035,.31,.185],[s*.238,.218,.167]])
  if(has(/牛仔|中山|派克|小香风|飞行|工装|牛津|免烫/)&&!dress)for(const s of [-1,1])pocket(s*.157,.278,.163,.073)
  if(has(/卫衣/)&&!dress)panel(edge,[[-.17,end-.067,.177],[-.121,end-.232,.173],[.121,end-.232,.173],[.17,end-.067,.177]])
  if(has(/桃花|刺绣|绣|星光|童趣|卡通|云朵|印花|棒球|披风/)||i===29)flower(.116,.318,.177,.067)
  if(is(19,159,102,138,139,204,156))bow(0,strap?.413:.177,.181,.069,jacket?dark:rose)
  if(i===15)cord(ivory,.028,[[-.159,.102,.109],[0,.249,.174],[.159,.102,.109]])
  if(dress)skirt(end,waist)
 }
 function shoe(){
  // Side profile from the heel to the toe, with a separate instep and outsole.
  const boot=has(/靴/),heel=is(250,251,253,261),lift=i===250?.287:i===251?.21:heel?.126:.03
  const ht=i===256?.975:i===257?.565:i===255?.425:.21
  const cols=[[-.56,.065,lift+.11],[-.496,.16,lift+.17],[-.318,.171,lift+.171],[-.109,.159,lift*.53+.174],[.105,.194,.181],[.346,.213,.156],[.496,.147,.122],[.584,i===250?.006:.088,.088]]
  for(const side of [-1,1]){
   const pair=new T.Group();root.add(pair);stage=pair
   pair.position.set(side*.087,0,side*.30);pair.rotation.y=side*.216
   const sole=cols.map(([x,z,h])=>[x,z,(x<-.3?lift:x<0?lift*.5:0)+.03])
   function strip(points,col,bottom){
    const coords=[],idx=[]
    points.forEach(([x,z,h],j)=>{
     const l=bottom(j)
     coords.push(x,l,-z,x,l,z,x,h,z,x,h,-z)
     if(j)for(let k=0;k<4;k++){const a=(j-1)*4+k,b=(j-1)*4+(k+1)%4;idx.push(a,b,b+4,a,b+4,a+4)}
    })
    const t=points.length*4-4
    idx.push(0,1,2,0,2,3,t,t+1,t+2,t,t+2,t+3)
    const geom=own(new T.BufferGeometry());geom.setAttribute('position',new T.Float32BufferAttribute(coords,3));geom.setIndex(idx);geom.computeVertexNormals();put(geom,col)
   }
   strip(sole,i===259?ivory:dark,j=>sole[j][2]-(boot||i===259?.078:.042))
   if(heel)block(edge,-.469,-lift*.47,0,i===251?.117:.046,lift+.058,i===251?.247:.048)
   if(i!==258)strip(cols.map(([x,z,h],j)=>[x,z,h+((boot||i===259)&&j<4?.125:0)]),c,j=>sole[j][2]-.012)
   if(boot){
    loft(cloth,[[-ht,.174,.18,-.353],[-ht+.077,.182,.188,-.356],[-.29,.151,.156,-.363],[-.161,.202,.166,-.318]],{trim:edge})
    ring(edge,-.353,-ht,0,.175,.18,.014,true)
    if(i===255)ell(dark,-.347,-.319,.172,.087,.112,.014)
    if(i===256)block(brass,-.252,-.85,.175,.064,.053,.018)
   }else if(i!==259&&i!==258)ell(heel?ivory:dark,-.247,-lift-.166,0,.225,.026,.124).rotation.z=-lift*.8
   if(is(257,259,258))for(let j=0;j<(i===258?3:5);j++){
    const x=i===257?-.17:i===259?-.148+j*.069:-.374+j*.344
    const y=i===257?-.51+j*.055:i===259?-.325+j*.032:-.085
    cord(i===258?c:ivory,i===258?.034:.012,[[x,y+.043,-.145],[x+.03,y-.044,0],[x+.03,y+.04,.154]],false,true)
   }
   if(i===253||i===261||i===252){
    cord(c,.032,[[-.102,-.135,.171],[-.126,-.342,0],[-.102,-.135,-.171]],false,true)
    block(brass,-.102,-.232,.164,.071,.051,.024)
   }
   if(i===254)bow(.203,-.182,.087,.076,light)
   if(i===260||i===261)flower(.287,-.156,.138,.091)
   stage=root
  }
 }
 function bag(){
  const w=is(249,248,244)?.593:is(243,242)?.414:.46,h=is(244,243,242)?.386:i===241?.872:.654
  const bucket=i===245,back=i===241
  const start=back?.17:.363
  const top=back?.29:bucket?.291:w
  loft(cloth,[[start,top,.166],[start+.066,top+.004,.19],[start+h*.67,w,.222],[start+h-.026,i===239?.36:w*.94,.21],[start+h,i===239?.272:w*.89,.187]],{boxy:bucket?.9:.26,trim:edge})
  ring(edge,0,start,0,top,.164,.013,true)
  if(!is(242,243))for(const s of [-1,1]){
   const long=is(239,246,244),x=long?w*.926:w*.58
   cord(i===246?brass:edge,.026,[[-x,start+.088,.17*s],[-x*.88,long?-.23:.054,.168*s],[0,long?-.394:.013,.124*s],[x*.88,long?-.23:.054,.168*s],[x,start+.088,.171*s]],false,true)
   for(const t of [-1,1])ring(brass,x*t,start+.069,s*.19,.037,.037,.01)
  }
  if(is(239,242,246,248,243)){
   panel(light,[[-w,start,.224],[w,start,.224],[w,start+h*.189,.24],[0,start+h*.60,.247],[-w,start+h*.189,.24]])
   block(brass,0,start+h*.546,.259,.139,.092,.026);ell(dark,0,start+h*.55,.279,.015)
  }else if(back)pocket(0,.487,.253,.254,light)
  else if(bucket){ring(brass,0,.513,0,.365,.222,.016,true);bow(0,.5,.255,.11,edge)}
  else if(i===247)flower(0,.699,.248,.155,rose)
  else if(is(240,249))for(const s of [-1,1])block(edge,s*.31,.712,.226,.061,.552,.02)
  else block(brass,0,.492,.213,.135,.048,.021)
 }
 function adorn(){
  const metal=is(265,268,270,279)?'#bfc5d1':brass
  const gem=(x,y,z,r,color=c)=>put(own(new T.OctahedronGeometry(r)),color,x,y,z)
  const arc=(count,fn)=>Array.from({length:count},(_,j)=>fn(j/(count-1)))
  if(is(212,213,214,215,216)){
   const wide=i===215||i===216,cap=i===212
   loft(cloth,[[0,.01,.01],[.018,.246,.208],[.103,.342,.305],[.31,.381,.344],[.344,.382,.345]],{trim:edge,warp:(p,t)=>{if(i===214)p[1]+=.113*sin(t)}})
   if(cap)ell(edge,0,.343,.348,.345,.026,.263)
   else if(i!==214)loft(c,[[.32,.376,.337],[i===213?.534:.377,wide?.668:.488,wide?.588:.433]],{trim:edge})
   if(i===214)ell(c,0,-.02,0,.035)
   if(i===215)bow(.18,.28,.308,.095)
   if(i===216)loft(dark,[[.237,.383,.346],[.308,.389,.358]])
   if(cap)flower(0,.193,.348,.052)
  }else if(is(234,235)){
   for(const s of [-1,1]){
    const x=s*.293
    const m=own(fabric(i===235?'#bbd9dd':dark).clone())
    if(i===235){m.transparent=true;m.opacity=.24}
    ell(m,x,0,0,.245,.196,.04)
    const frame=arc(45,t=>[x+cos(t*tau)*.245,sin(t*tau)*.197-(i===234?.10*max(0,s*cos(t*tau)):0),0])
    cord(i===235?brass:c,i===235?.012:.032,frame)
    cord(c,.018,[[s*.53,-.04,0],[s*.53,-.08,-.613],[s*.51,.057,-.848]],false,true)
   }
   cord(brass,.019,[[-.061,-.02,0],[0,-.044,0],[.061,-.02,0]],false,true)
  }else if(i===236){
   loft(cloth,[[0,.012,.012],[.069,.297,.297],[.193,.53,.53],[.277,.57,.57]],{fold:.013,count:8,trim:ivory})
   cord(brass,.015,[[0,-.048,0],[0,.951,0]]);cord(wood,.032,[[0,.913,0],[0,1.053,0],[.088,1.097,0],[.142,1.002,0]],false,true)
  }else if(i===237){
   for(let k=0;k<16;k++){const a=-1.1+k*.142,b=a+.144
    panel(k%2?cloth:light,[[0,0,0],[sin(a),-cos(a),.04],[sin(b),-cos(b),0]])
    cord(wood,.009,[[0,0,.03],[sin(a)*.7,-cos(a)*.7,.044]])}
   flower(0,-.771,.068,.115)
  }else if(is(227,228,229,211)){
   for(const s of [-1,1]){
    const x=s*.197,b=i===229?.83:.389
    loft(cloth,[[0,.133,.079,x],[.086,.142,.081,x],[b,.14,.079,x]],{trim:edge})
    if(i===227){
     for(let j=0;j<4;j++)ell(c,x-.104+j*.068,b+.068,0,.036,.141-j*.01,.046)
     ell(c,x+s*.142,.276,0,.053,.135,.048).rotation.z=s*.43
    }else ell(c,x+s*.069,b,0,.208,.081,.085)
    ring(ivory,x,.052,0,.14,.083,.015,true)
   }
   if(i===211)bow(0,.219,.125,.082)
  }else if(is(217,218,219,220,224,225,232)){
   if(is(225,232)){bow(0,0,0,.323,c);return}
   if(i===224){panel(cloth,[[-.069,.092,0],[.069,.092,0],[.124,1,0],[0,1.13,0],[-.124,1,0]]);ell(edge,0,.084,.02,.117,.098,.069);return}
   if(i===217||i===220){
    panel(cloth,[[-.56,0,0],[.56,0,0],[0,.612,.13]]);cord(edge,.019,[[-.56,0,0],[0,.612,.13],[.56,0,0]])
    if(i===220)for(const s of [-1,1])for(let j=0;j<12;j++)cord(c,.009,[[s*j*.044,.61-j*.048,.13-j*.01],[s*j*.044,.734-j*.048,.13-j*.01]])
   }else{
    ring(c,0,.119,0,.271,.191,.086,true)
    for(const s of [-1,1])block(cloth,s*.133,.499,.199,i===219?.236:.138,s===1?.781:.595,.059).rotation.z=s*.119
    if(i===218)bow(0,.166,.227,.091)
   }
  }else if(is(221,222,223)){
   const h=i===223?.316:i===222?.074:.144
   loft(cloth,[[0,.46,.345],[h,.46,.345]],{trim:thread})
   block(brass,0,h*.5,.356,.214,h+.044,.04);block(edge,0,h*.5,.381,.165,h*.74,.017);block(brass,.049,h*.5,.39,.124,.017,.025)
  }else if(i===279){
   block(edge,0,0,0,.32,1.49,.065);ring(metal,0,0,.087,.338,.338,.043);ell(ivory,0,0,.081,.336,.336,.042)
   for(let j=0;j<12;j++)block(brass,.276*sin(j*pi/6),.276*cos(j*pi/6),.13,.018,.065,.01).rotation.z=j*pi/6
   cord(dark,.016,[[-.146,-.094,.154],[0,0,.154],[.145,-.193,.154]])
  }else if(is(262,263,264,268,269,270,272,230)){
   const long=i<=264,beads=i===263||i===268||i===230
   const pts=arc(beads?31:64,t=>[.474*cos(t*pi*(long||i===230?1:2)),(long?.789:i===230?-.54:.376)*sin(t*pi*(long||i===230?1:2)),.09*sin(t*pi*2)])
   cord(i===269?'#589f82':metal,i===269?.081:i===270?.041:.014,pts)
   if(beads)for(const p of pts)ell(i===268?brass:ivory,...p,.042)
   if(i===270)gem(0,-.413,-.09,.181,'#addbf0')
   if(i===264||i===262)gem(0,.89,0,i===264?.134:.07,c)
   if(i===272)for(let j=0;j<3;j++)ell(ivory,(j-1)*.195,.423,.096,.072)
  }else if(is(265,266,267,277)){
   for(const s of [-1,1]){
    const x=s*.284
    if(i===266){ring(brass,x,.207,0,.184,.222,.031);flower(x,0,.033,.067,c)}
    else if(i===277){block(dark,x,0,0,.324,.315,.124).rotation.z=pi/4;gem(x,0,.078,.133,c)}
    else{gem(x,0,0,.118,'#b3e5fa');if(i===267){cord(brass,.019,[[x,0,0],[x,.419,0]]);ell(ivory,x,.508,0,.113,.157,.11)}}
   }
  }else if(is(275,276)){
   ring('#4f997a',0,.134,0,.241,i===276?.241:.31,i===276?.139:.077)
   if(i===275)flower(0,.14,0,.167,'#84c097')
   cord(brass,.024,[[0,-.187,0],[0,-.502,0]]);bow(0,-.318,0,.08)
  }else if(i===271)flower(0,0,0,.44,ivory)
  else if(i===233){block(c,0,0,0,.906,.182,.149);for(let j=-3;j<=3;j++)block(c,j*.13,.179,0,.072,.31,.139);flower(0,0,.11,.14)}
  else{
   cord(brass,.028,[[-.399,.41,0],[.341,-.352,0]])
   if(i===226)block(brass,0,0,0,.71,.079,.044).rotation.z=.78
   if(i===278)gem(.332,-.322,0,.162)
   else flower(.231,-.232,.021,.177,c)
   if(i===273)for(let j=0;j<3;j++){cord(brass,.009,[[.26+j*.074,-.21,0],[.26+j*.074,.23+j*.071,0]]);ell(c,.26+j*.074,.23+j*.071,0,.04)}
  }
 }
 function setPiece(x,y,k,draw){
  stage=new T.Group();root.add(stage);stage.position.set(x,-y,0);stage.scale.setScalar(k);draw();stage=root
 }
 if(i>=250&&i<=261)shoe()
 else if(i>=238&&i<=249)bag()
 else if(i>=211)adorn()
 else if(is(79,144,207)){
  if(i===79)for(const s of [-1,1]){ell(c,s*.167,0,0,.172,.124,.103);cord(c,.018,[[s*.3,0,0],[s*.257,-.278,0],[s*.16,0,-.026]],false,true)}
  else loft(cloth,[[0,.339,.147],[.105,.328,.146],[.31,.097,.091]],{trim:edge})
  if(i===79)bow(0,.032,.097,.054)
 }else if(i===206){setPiece(-.26,0,.91,upper);setPiece(.397,.229,.51,upper)}
 else if(key==='suit'||has(/睡衣|家居服|保暖内衣/)){setPiece(-.29,0,.87,upper);setPiece(.418,0,.87,trousers)}
 else if(['pants','jeans','cargo','shorts','boxers','overalls','jumpsuit'].includes(key))trousers(is(61,117,174,182))
 else if(key==='skirt'){hanger(.26,true);skirt()}
 else upper()
 const bounds=new T.Box3().setFromObject(root),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3())
 const scale=min(2.37/size.y,2.62/size.x,2.54/max(.01,size.z))
 root.scale.setScalar(scale)
 root.position.copy(center.multiplyScalar(-scale));root.position.y+=1.32
 root.rotation.y=0
 return ()=>{for(const o of owned)o.dispose()}
}

