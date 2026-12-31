const $=id=>document.getElementById(id),mods=R3_DATA.modules
const data={
G2:['返工 · 补全底栏版|按第一份意见补上时间、余额和楼层，工位与清屏在下沿','R4 甲 · 同行顶栏|时间和经营入口并列，底部留给状态','右下工位列|左上保留时间和余额，纵向选择工位','中轴时间条|时间金额居中，常用入口集中在右下','建议甲。四个工位一触可达，底栏占用较大。丁更适合观察陈列，但工位多一步。第一份只指出缺少时间和金额，甲是据此补做的方案。'],
G4:['R4 甲 · 原版对齐|左侧商品，右侧款式，数量和付款对齐','R4 丙 · 底部订单|横排比较款式和进价，下方统一采购','清单配大图|左边双列紧凑清单，右边看货','下沿款式带|顶部看样衣、选数量，底部横滑切款','建议乙。对比进价更直观，但横屏需压缩图册高度。甲的操作习惯变化最少。'],
G6:['R4 乙 · 先演出再归档|先看对白和选择，结束后回到手账','R4 丙 · 演出与委托并排|左页看人物和场景，右侧核对委托','章节目录与当前幕|左栏定位章节，右边看选择和任务','宽幅场景与双栏对白|上方留给场景，下方分人物和抉择','建议丁。对白和任务同时可见，场景仍有空间。甲沉浸感更强，需记住归档位置。'],
O3:['R4 甲 · 双列报价墙|保留原版供应商卡，签约状态和按钮对齐','R4 丁 · 色样先行|左看面料大样，右看供应商','先选商再看样|左边选择供应商，右侧合并权益和色样','横向样布与报价表|色样在上，逐行比较供货范围与条款','建议丙。切换供应商不丢失详情位置。甲改动少。色样为布局示意，游戏目前没有面料与供应商的逐项匹配数据。'],
O4:['R4 丁 · 沉浸调灯|参数和主题收进下沿，保留大面积卖场','R4 乙 · 预览与参数|左侧预览，右侧调色温、亮度和主题','双光照同参|晨光和夜场并排，共用调节栏','场景右侧调灯|卖场保持可见，参数与图标集中在一侧','建议丁。比甲保留更多横向视野，比乙少一层预览。色温与亮度是候选控件，游戏已有的光照预设可在下方对照。'],
O5:['R4 甲 · 精简原版|人物居中，左选人，右看简档','R4 乙 · 名单与完整档案|左边角色列表，人物和履历并排','服装近景与摘要|精看服装，人物信息缩到右下','单人翻档|隐藏名单，放大头像，右侧逐位翻阅','建议甲。能看到全身和主要资料。乙保留更完整的信息，阅读时视线移动更多。'],
O6:['R4 甲 · 分组单列|声音、触屏、隐私顺序排列','R4 丙 · 顶部页签|只展开所选分组，节省宽度','左右分区|左侧直接调音，右侧保留触屏和协议入口','两级设置|声音与操作同页，法律信息单独一页','建议乙。横屏分类清晰。甲适合快速浏览，但屏幕较矮时需要滚动。'],
O7:['R4 丁 · 任务找路|先选要做的事，再看对应工位','R4 乙 · 地图与工位|右边列出工位名称与方位','顶部任务条|保留地图宽度，在图上方切任务','单目标路线|淡化其他工位，突出目标和路线','建议丙。动作名称利于新手，地图仍有足够宽度。丁的路线是示意，实装须按实际障碍寻路。'],
O8:['返工 · 连续 GIF|游戏实录循环，右边保留原说明步骤','R4 丙 · 起点与目标|左右并列静态图，可逐项核对','关键帧配动图|左边保留上一步，右边循环扫码','全宽分步演示|放大动作，下方只留一句当前提示','建议丙。既能回看起点，又能看清动作。乙适合慢读，甲适合跟做。动图来自真实操作的连续截图，按教学节奏播放。']
}
const scope={
G2:'甲乙重排控件成本中等，清屏和切镜需另验恢复入口与触控区域',
G4:'甲成本低，其他方案需重排采购区并核对货号、数量与支付金额',
G6:'甲需新增返回与进度恢复，成本较高。其他方案需检查长对白、奖励和任务状态',
O3:'甲仅调整间距，成本低。色样方案需补足供货数据并验证所选商家',
O4:'连续调光成本高，须验证渲染性能、取消恢复与存档兼容',
O5:'甲改动最少，切换镜头与面板需复核三维画布宽度',
O6:'布局成本低，需复验设置保存与隐私入口',
O7:'甲乙丙主要变更入口，丁需寻路校验。须验证跨楼层和不可达状态',
O8:'乙成本低。动图需控制包体和低端设备解码，保留静帧回退'
}
const done={
G1:'R4 甲 · 全景开场，保留店铺光线和开始入口。',G3:'R3 A · 单侧抽屉，保留光圈。',G5:'R4 丙 · 对照当前与拟建楼层，下方核对费用。图中为基于存档的楼层示意。',G7:'R4 乙 · 福利站使用满版海报，单入口打开原有福利清单。',G8:'R4 乙 · 有售后需求时显示角色提醒，点击进入服务台。',O1:'R4 乙 · 无框竖排登录、注册、游客三个入口。',O2:'R3 B · 名单与档案，单独确认招聘。'}
const gifMap={1:[204,239.33,650.16,'checkout'],3:[731,310.19,505,'scan'],4:[284,170,872,'checkout']}
function animated(n){
 const [x,y,w,file]=gifMap[n]
 return '<img class="motion" alt="游戏操作实录" src="r6/'+file+'.gif" style="left:'+x/14.4+'%;top:'+y/9+'%;width:'+w/14.4+'%">'
}
let key='fleur-r6-1',state=JSON.parse(localStorage.getItem(key)||'{}')
$('who').onchange=()=>{key='fleur-r6-'+$('who').value;state=JSON.parse(localStorage.getItem(key)||'{}');load()}
const names=['开场','卖场 HUD','工位','采购','扩建','剧情','福利站','服务台','账号','员工','供应商','灯光','人物图鉴','设置','地图','说明书']
const fixed={G1:['全景开场'],G5:['楼层对比','横屏','费用确认'],G7:['福利海报'],G8:['售后提醒'],O1:['账号入口','开店准备'],G3:['收银','改衣','原创设计','装修'],O2:['员工档案']},letters=['甲','乙','丙','丁'],dialog=document.querySelector('dialog')
let m,id,d,labels,urls,i,grid
function button(t,fn,on=false){const b=document.createElement('button');b.textContent=t;b.onclick=fn;b.classList.toggle('on',on);return b}
function save(change){
 state[id]={...state[id],...change};localStorage.setItem(key,JSON.stringify(state));progress()
}
function progress(){
 $('progress').textContent=Object.values(state).filter(x=>x.vote).length+' / 9 已评'
 $('nav').innerHTML=mods.map((x,j)=>(j===0?'<span>重做模块</span>':j===8?'<span>优化模块</span>':'')+'<a class="'+(x.id===id?'on':'')+'" href="#'+x.id+'">'+x.id+'　'+names[j]+' '+(state[x.id]?.vote|| (fixed[x.id]?'✓':''))+'</a>').join('')
}
function load(){
 m=mods.find(x=>x.id===location.hash.slice(1))||mods[1];id=m.id;d=data[id]
 labels=['原版',...(fixed[id]||letters)]
 urls=[m.oldImg,...(d?letters.map((_,j)=>'r6/'+id+j+'.jpg'):id!=='O2'&&id!=='G3'?(id==='G5'?['r6/G5.jpg','r6/G5touch.jpg','r6/confirm.jpg']:id==='O1'?['r6/O1.jpg','r6/setup.jpg']:['r6/'+id+'.jpg']):(id==='O2'?['staff']:['cash','alter','design','build']).map(x=>'r4-'+x+'.jpg'))]
 i=1;grid=false;$('name').textContent=id+'　'+m.title
 progress();paint();scrollTo(0,0)
}
function select(n){i=n;grid=false;paint()}
function enlarge(n){i=n;$('large').src=urls[i];$('label').textContent=id+'　'+labels[i]+'　'+(d&&i?d[i-1].split('|')[0]:'');if(!dialog.open)dialog.showModal()
 $('fullscreen').querySelector('.motion')?.remove()
 if(id==='O8'&&gifMap[i])$('fullscreen').insertAdjacentHTML('beforeend',animated(i))
}
function paint(){
 $('tabs').replaceChildren(...labels.map((x,j)=>button(x,()=>select(j),!grid&&i===j)))
 $('grid').hidden=!d&&id!=='G3';$('grid').textContent=grid?'单张精看':'四稿并排'
 const view=$('image'),extra=$('extra')
 view.className=grid?'grid':'';view.innerHTML='';extra.innerHTML=''
 for(const n of grid?urls.map((_,n)=>n).slice(1):[i]){
 const image=new Image();image.alt=id+' '+labels[n];image.src=urls[n];image.onclick=()=>enlarge(n)
 if(grid||id==='O8'&&gifMap[n]){const f=document.createElement('figure');f.append(image);if(id==='O8'&&gifMap[n])f.insertAdjacentHTML('beforeend',animated(n));if(grid)f.insertAdjacentHTML('beforeend','<b>'+labels[n]+'</b>');view.append(f)}else view.append(image)
 }
 const text=d&&i?d[i-1].split('|'):[]
 $('caption').textContent=grid?'点击任意画面放大，用左右键切换。':!i?'原版游戏截图，取景时间和存档状态可能不同。':d?labels[i]+'　'+text.join('　·　'):'评审分支实装截图'
 const reset=()=>select(i)
 function bonus(t,fn){extra.append(button(t,fn))}
 function still(t,url){bonus(t,()=>{view.innerHTML='<img src="'+url+'">';view.firstChild.onclick=reset;$('caption').textContent=t+'　·　点击画面返回'})}
 if(!grid&&id==='G1')still('进入账号选择','r6/O1.jpg')
 if(!grid&&id==='G2'){
 still('清屏实景','r5/light1.jpg');still('第三人称 · 员工跟拍','r5/watch.jpg');still('俯视 · 扩建镜头','r5/above.jpg');bonus('返回方案',reset)
 }
 if(!grid&&id==='G6')still('查看原版手账','screens/journal.jpg')
 if(!grid&&id==='O4'){
 bonus('拖动比较晨光与夜场',()=>{
 view.innerHTML='<div class="light"><img src="r5/light0.jpg"><img src="r5/light2.jpg"></div>'
 extra.innerHTML='晨光暖阳 <input type="range" aria-label="昼夜对照"> 霓虹夜场'
 extra.querySelector('input').oninput=e=>view.firstChild.style.setProperty('--cut',e.target.value+'%')
 bonus('返回方案',reset);$('caption').textContent='隔离存档中切换引擎光照预设，拍摄时顾客仍在移动。'
 })
 }
 if(!grid&&id==='O8'){
  still('拖衣 GIF','r6/place.gif');still('扫码 GIF','r6/scan.gif');still('完整 GIF','r6/checkout.gif');bonus('暂停画面',()=>{
   for(const img of view.querySelectorAll('img[src$=".gif"]')){
    if(!img.naturalWidth)continue
    const c=document.createElement('canvas')
    c.width=img.naturalWidth;c.height=img.naturalHeight
    c.getContext('2d').drawImage(img,0,0)
    c.className=img.className;c.style.cssText=img.style.cssText
    if(!c.className)c.style.width='100%'
    c.onclick=img.onclick;img.replaceWith(c)
   }
  });bonus('回到方案',reset)
 }
 const panel=$('choices')
 if(!d){panel.innerHTML='<h3>两人已同选</h3>'+done[id];return}
 panel.innerHTML='<h3>选定方案</h3>甲 · 第一份清单　乙 · 第二份清单<br>丙、丁 · 新增折中方案'
 const vote=x=>{save({vote:x===state[id]?.vote?'':x});paint()}
 letters.forEach((x,j)=>{
 const b=button('',()=>{i=j+1;vote(x)},state[id]?.vote===x);b.classList.add('choice')
 const [t,n]=d[j].split('|');b.innerHTML='<b>'+x+'　'+t+'</b><small>'+n+'</small>';panel.append(b)
 })
 const note=document.createElement('textarea');note.placeholder='还要改哪里？';note.value=state[id]?.note||'';note.oninput=()=>save({note:note.value});panel.append(note)
 const row=document.createElement('div');row.className='actions';row.append(button('全部退回',()=>vote('返工'),state[id]?.vote==='返工'),button('下一组 →',()=>location.hash=Object.keys(data)[(Object.keys(data).indexOf(id)+1)%9]));panel.append(row)
 panel.insertAdjacentHTML('beforeend','<details><summary>建议与实施成本</summary><p>'+d[4]+'</p>'+scope[id]+'。批准后单独提交，回归桌面和横屏操作，异常可单独撤回。</details><small>候选图在隔离游戏中临时改版后截取，部分预览使用已有游戏图片。仅供视觉评审，图中按钮不可操作。两个评审席位分别保存在当前浏览器。</small>')
}
$('save').onclick=()=>{
 const a=document.createElement('a');a.download='FLEUR-R6-'+$('who').value+'.md'
 const body=mods.map(x=>{const s=state[x.id]||{},j=letters.indexOf(s.vote);return '- '+x.id+' '+x.title+'　'+(fixed[x.id]?done[x.id]:(s.vote||'待定')+(j<0?'':' '+data[x.id][j]))+'　'+(s.note||'')})
 a.href=URL.createObjectURL(new Blob(['# FLEUR R6 评审' + $('who').value + '\n\n'+body.join('\n')]));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
$('grid').onclick=()=>{grid=!grid;paint()};$('big').onclick=()=>enlarge(i)
$('close').onclick=$('large').onclick=()=>dialog.close();dialog.onclose=paint
function move(step){const n=(i+step+urls.length)%urls.length;dialog.open?enlarge(n):select(n)}
$('prev').onclick=()=>move(-1);$('next').onclick=()=>move(1)
onkeydown=e=>{if(['INPUT','TEXTAREA'].includes(e.target.tagName))return;if(e.key==='ArrowLeft')move(-1);if(e.key==='ArrowRight')move(1)}
onhashchange=load;load()
