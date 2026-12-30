const $=id=>document.getElementById(id), mods=R3_DATA.modules
// 甲、乙原始选择及两个独立折中方向。末列为建议与实际取舍。
const data={
G1:['返工 · 全景开场|删左栏长文，店内光线自然过渡到开店按钮','B · 双栏阶段轨道|左边看准备进度，右边看店铺','门楣下的三步|进度贴在画面下沿，入口始终在右边','橱窗引导|只给当前任务，完成后换下一步','丙保留阶段感，代价是占用下缘。丁留白最多，无法提前查看后续步骤。'],
G2:['返工 · 顶栏归组|同类操作归在同一水平线，底部仅留状态','A · 底栏清屏|工位在底部，清屏和俯视入口靠右','地图直达|右下角嵌入游戏地图与收银入口','按需展开|右下仅留工位开关，点开纵向菜单','乙方便观察场景，但清屏后需再点一次恢复。丙适合找路，会遮住右下角场景。'],
G4:['返工 · 原版对齐|保留左侧商品和右侧款式，数量与付款同排','B · 三栏采购|左选品类，中间看款式，右侧核对模型','底部订单|横排图册对比单价，下沿汇总采购','侧边清单|右边固定商品大图，左边快速核对库存','甲沿用原操作位置，改动小。乙并排信息最多，窄屏需要收起分类。'],
G5:['返工 · 楼层图例|在楼层清单上方加状态图例','B · 楼层树与费用|左选楼层，中间看实景，右边核价','内外对照|对照店内陈列和店外扩建位置','图上选层|整屏预览，费用跟随选中的楼层','丙便于核对店内外位置，需准备成对预览。甲便于查状态，缺少空间细节。'],
G6:['返工 · 角色手账|头像配状态图例，委托、手账和回执分开','C → B · 先演出再归档|先看剧场对白，再进入手账','并排阅读|左页演出，右页显示当前委托','时间线|情节与奖励按发生顺序排列','乙能把剧情与办事分开，需保留播放进度。丙方便随时核对目标，演出面积较小。'],
G7:['返工 · B+C|旗舰主图旁并排展示福利操作','C · 满版海报|压到一句标题和一个入口','双橱窗|福利与协作并排，营销另放页脚','海报轮播|一次突出一项，底部索引选服务','甲能同时看到入口与海报。乙最清爽，其他服务要多走一步。'],
G8:['B · 服务状态单|现场状态和服务清单同屏','C · 角色轻提醒|只在需要时显示助手','柜台标记|左侧显示接待动作与排队状态','底部值班条|待办、接待和导览排在一行','丁适合频繁巡店，占用底边。乙干扰少，可能漏看第二项待办。'],
O1:['B · 账号与存档|保留双栏，主按钮改为 A 式宽高','C · 无框门面|去掉小标题、描边、小字，三个入口竖排','单列续玩|登录、读档和游客入口居中','门店侧签|实景过渡到窄栏，竖排入口保留登录和协议','乙符合极简要求，但选档前看不到进度。丁能在进入前确认存档。'],
O3:['返工 · 原版报价墙|保留双列供应商，按钮与价格同线','B · 名单与报价|左边选供应商，右边核对供货品类和权益','横排比选|横向核对品类、签约状态和权益','工位与供货|先看设计台与材料分类，再选供货商','丙适合比较供货范围，长名称需要换行。甲方便照旧找熟悉的供应商。'],
O4:['D + 原版图标|保留主题小图标，拖动看昼夜差异','B · 预览与参数|右栏选择光照预设和主题','双图同参|两张明暗预览共用一行参数','沉浸调灯|光照和主题收进下沿','甲便于对比且保留图标。乙更适合精调。两种光照均由游戏引擎渲染，拍摄时顾客位置有变化。'],
O5:['返工 · 精简原版|保留中央人物，左选人右看简档','B · 名单与详情|左边名单，右边合并人物和履历','底片式图鉴|底部横向名单，人物占满高度','档案翻页|左边放大人物，右页显示经历与上一位、下一位','甲保持熟悉的检视位置。丙适合看造型，但多人切换需要横向滚动。'],
O6:['A · 分组单列|声音、触屏与隐私顺序浏览','B · 设置工作台|左边分类，右边只呈现当前设置','顶部页签|为横屏节省左侧宽度','就地展开|同屏保留所有标题，仅展开一组','丁能兼顾目录与留白，多一次展开操作。甲适合选项少的页面。'],
O7:['返工 · R1 直达|保留浅色平面图，直接写去哪里','B · 地图与清单|右栏列出工位与功能','路线高亮|叠加通往收银台的路线示意','按任务找路|先选想做的事，再显示对应工位','丙对新手最直观，需要同步可行走路线。甲成本低，复杂楼层仍可能迷路。'],
O8:['A · 动态翻页|保留翻页布局，下方可播放扫码示意','C 去浮窗 · 场内教学|删除提示小窗，直接在场景标出动作','左右对照|左边看柜台位置，右边看扫码位置','底部演示带|动作演示与步骤条同屏，不弹窗','甲适合反复学习，需维护分步素材。乙更自然，但引导标记需要跟随镜头。']
}
const rec='丙乙甲丙乙甲丁丁丙甲甲丁丙甲'
const scope={
G1:'甲、丁只调整首屏，成本低。乙、丙要同步开店步骤，需检查旧档跳过教学',
G2:'甲、丁主要调整工具栏，成本中等。乙、丙涉及镜头或坐标映射，成本高，需验证清屏恢复和点击命中',
G4:'甲只重排采购控件，成本低。其余要重组采购与库存视图，成本中等，需核对付款与日报合计',
G5:'甲、丁调整楼层切换，成本中等。乙、丙需额外渲染预览，成本高，需检查预览不会扣费',
G6:'甲、丙、丁调整阅读顺序，成本中等。乙增加场景返回逻辑，需测试跳过、断点续读与奖励防重复',
G7:'甲、乙、丙调整图文位置，成本低。丁增加轮播状态，需检查广告返回时是否仍在原页',
G8:'甲、丁复用状态列表，成本低。乙、丙需要控制提示时机和角色遮挡，成本中等',
O1:'乙、丁调整入口，成本低。甲、丙同时读档案摘要，需验证断网与新旧档冲突',
O3:'甲只移动原按钮，成本低。乙、丙、丁增加选中和排序状态，需复核切换后报价与供应商一致',
O4:'乙、丁调整参数入口，成本中等。甲、丙需昼夜预览，成本高，需测低配设备帧率与取消恢复',
O5:'甲只精简信息，成本低。乙、丙、丁需重排角色视窗，需验证旋转手势和窄屏遮挡',
O6:'四稿均可沿用现有设置，成本低，需验证设置保存和隐私入口可达',
O7:'甲、乙只改图文，成本低。丙、丁需同步路线或任务状态，需测试跨层和不可达目标',
O8:'丙只需静态配图，成本低。甲、丁需要动作演示。乙需把引导绑定到场景目标，成本最高'
}
const key='fleur-r5',state=JSON.parse(localStorage.getItem(key)||'{}'),names=['开场','卖场 HUD','工位','采购','扩建','剧情','福利站','服务台','账号','员工','供应商','灯光','人物图鉴','设置','地图','说明书']
const fixed={G3:['收银','改衣','原创设计','装修'],O2:['员工档案']},letters=['甲','乙','丙','丁'],dialog=document.querySelector('dialog')
let m,id,d,labels,urls,i,grid
function button(t,fn,on=false){const b=document.createElement('button');b.textContent=t;b.onclick=fn;b.classList.toggle('on',on);return b}
function save(change){
 state[id]={...state[id],...change};localStorage.setItem(key,JSON.stringify(state));progress()
}
function progress(){
 $('progress').textContent=Object.values(state).filter(x=>x.vote).length+' / 14 已评'
 $('nav').innerHTML=mods.map((x,j)=>(j===0?'<span>重做模块</span>':j===8?'<span>优化模块</span>':'')+'<a class="'+(x.id===id?'on':'')+'" href="#'+x.id+'">'+x.id+'　'+names[j]+' '+(state[x.id]?.vote|| (fixed[x.id]?'✓':''))+'</a>').join('')
}
function load(){
 m=mods.find(x=>x.id===location.hash.slice(1))||mods[3];id=m.id;d=data[id]
 labels=['原版',...(fixed[id]||letters)]
 urls=[m.oldImg,...(d?letters.map((_,j)=>'r5/'+id+j+'.jpg'):(id==='O2'?['staff']:['cash','alter','design','build']).map(x=>'r4-'+x+'.jpg'))]
 i=1;grid=false;$('name').textContent=id+'　'+m.title
 progress();paint();scrollTo(0,0)
}
function select(n){i=n;grid=false;paint()}
function enlarge(n){i=n;$('large').src=urls[i];$('label').textContent=id+'　'+labels[i]+'　'+(d&&i?d[i-1].split('|')[0]:'');if(!dialog.open)dialog.showModal()}
function paint(){
 $('tabs').replaceChildren(...labels.map((x,j)=>button(x,()=>select(j),!grid&&i===j)))
 $('grid').hidden=id==='O2';$('grid').textContent=grid?'单张精看':'四稿并排'
 const view=$('image'),extra=$('extra')
 view.className=grid?'grid':'';view.innerHTML='';extra.innerHTML=''
 for(const n of grid?urls.map((_,n)=>n).slice(1):[i]){
 const image=new Image();image.alt=id+' '+labels[n];image.src=urls[n];image.onclick=()=>enlarge(n)
 if(grid){const f=document.createElement('figure');f.innerHTML='<b>'+labels[n]+'</b>';f.append(image);view.append(f)}else view.append(image)
 }
 const text=d&&i?d[i-1].split('|'):[]
 $('caption').textContent=grid?'点击任意画面放大，用左右键切换。':!i?'原版游戏截图，取景时间和存档状态可能不同。':d?labels[i]+'　'+text.join('　·　'):'评审分支实装截图'
 const reset=()=>select(i)
 function bonus(t,fn){extra.append(button(t,fn))}
 function still(t,url){bonus(t,()=>{view.innerHTML='<img src="'+url+'">';view.firstChild.onclick=reset;$('caption').textContent=t+'　·　点击画面返回'})}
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
 if(!grid&&id==='O8')bonus('播放扫码示意',()=>{
 view.innerHTML='<div class="demo"><img src="assets/help-checkout.webp"></div>';extra.innerHTML=''
 bonus('暂停 / 播放',()=>view.firstChild.classList.toggle('paused'));bonus('返回方案',reset)
 $('caption').textContent='游戏教程图上的动作示意，按住扫码枪，移向条码，变绿后松手。'
 })
 const panel=$('choices')
 if(!d){panel.innerHTML='<h3>两人已同选</h3>'+ (id==='G3'?'A · 单侧抽屉，保留光圈。':'B · 名单与档案，单独确认招聘。');return}
 panel.innerHTML='<h3>选定方案</h3>甲 12:47　乙 12:31<br>丙、丁为新增方案'
 const vote=x=>{save({vote:x===state[id]?.vote?'':x});paint()}
 letters.forEach((x,j)=>{
 const b=button('',()=>{i=j+1;vote(x)},state[id]?.vote===x);b.classList.add('choice')
 const [t,n]=d[j].split('|');b.innerHTML='<b>'+x+'　'+t+'</b><small>'+n+'</small>';panel.append(b)
 })
 const note=document.createElement('textarea');note.placeholder='还要改哪里？';note.value=state[id]?.note||'';note.oninput=()=>save({note:note.value});panel.append(note)
 const row=document.createElement('div');row.className='actions';row.append(button('全部退回',()=>vote('返工'),state[id]?.vote==='返工'),button('下一组 →',()=>location.hash=Object.keys(data)[(Object.keys(data).indexOf(id)+1)%14]));panel.append(row)
 panel.insertAdjacentHTML('beforeend','<details><summary>建议与实施成本</summary><p>'+d[4]+'</p>'+scope[id]+'。批准后单独提交，回归桌面和横屏操作，异常可单独撤回。</details><small>候选图在隔离游戏中临时改版后截取，部分预览使用已有游戏图片。仅供视觉评审，图中按钮不可操作。选择保存在当前浏览器。</small>')
}
$('save').onclick=()=>{
 const a=document.createElement('a');a.download='FLEUR-R5.md'
 const body=mods.map(x=>{const s=state[x.id]||{},j=letters.indexOf(s.vote);return '- '+x.id+' '+x.title+'　'+(fixed[x.id]?'已同选':(s.vote||'待定')+(j<0?'':' '+data[x.id][j]))+'　'+(s.note||'')})
 a.href=URL.createObjectURL(new Blob(['# FLEUR R5\n\n'+body.join('\n')]));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
$('grid').onclick=()=>{grid=!grid;paint()};$('big').onclick=()=>enlarge(i)
$('close').onclick=$('large').onclick=()=>dialog.close();dialog.onclose=paint
function move(step){const n=(i+step+urls.length)%urls.length;dialog.open?enlarge(n):select(n)}
$('prev').onclick=()=>move(-1);$('next').onclick=()=>move(1)
onkeydown=e=>{if(['INPUT','TEXTAREA'].includes(e.target.tagName))return;if(e.key==='ArrowLeft')move(-1);if(e.key==='ArrowRight')move(1)}
onhashchange=load;load()
