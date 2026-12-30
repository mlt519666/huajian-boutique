const $=id=>document.getElementById(id), mods=R3_DATA.modules
// 甲、乙原始选择及两个独立折中方向。末列为建议与实际取舍。
const data={
G1:['返工 · 全景开场|删左栏长文，店内光线自然过渡到开店按钮','B · 双栏阶段轨道|左边看准备进度，右边看店铺','门楣下的三步|进度贴在画面下沿，入口始终在右边','橱窗引导|只给当前任务，完成后换下一步','丙保留阶段感，代价是占用下缘。丁留白最多，无法提前查看后续步骤。'],
G2:['返工 · 顶栏归组|同类操作归在同一水平线，底部仅留状态','A · 底栏清屏|选工位即隐藏操作，可切换第一人称和俯视','地图直达|左下小地图常驻，路线和工位合一','按需展开|右下仅留工位开关，点开纵向菜单','乙方便观察场景，但清屏后需再点一次恢复。丙适合找路，会占用左下摇杆区。'],
G4:['返工 · 原版对齐|保留左侧商品和右侧款式，数量与付款同排','B · 三栏采购|分类、货品、订单独立滚动','底部订单|横排图册对比单价，下沿汇总采购','侧边清单|右边固定商品大图，左边快速核对库存','甲沿用原操作位置，改动小。乙并排信息最多，窄屏需要收起分类。'],
G5:['返工 · 楼层图例|用楼层剖面区分营业、待建和未解锁','B · 楼层树与费用|左选楼层，中间看实景，右边核价','扩建前后|两张图对照，底部确认费用','图上选层|整屏预览，费用跟随选中的楼层','丙便于看清改变，需准备成对预览。甲便于查状态，缺少空间细节。'],
G6:['返工 · 角色手账|头像配状态图例，委托、手账和回执分开','C → B · 先演出再归档|看完对白自动回到手账列表','并排阅读|左页演出，右页显示当前委托','时间线|情节与奖励按发生顺序排列','乙能把剧情与办事分开，需保留播放进度。丙方便随时核对目标，演出面积较小。'],
G7:['返工 · B+C|保留旗舰主图，旁边只放三个入口','C · 满版海报|压到一句标题和一个入口','双橱窗|福利与协作并排，营销另放页脚','海报轮播|一次突出一项，用底部索引切换','甲能同时看到入口与海报。乙最清爽，其他服务要多走一步。'],
G8:['B · 服务状态单|现场状态和服务清单同屏','C · 角色轻提醒|只在需要时显示助手','柜台标记|提示直接挂在对应工位','底部值班条|时间、待办和导览排在一行','丁适合频繁巡店，占用底边。乙干扰少，可能漏看第二项待办。'],
O1:['B · 账号与存档|保留双栏，主按钮改为 A 式宽高','C · 无框门面|去掉小标题、描边、小字，三个入口竖排','单列续玩|存档信息与继续按钮合一，账号次级','门店侧签|实景过渡到窄栏，竖排入口附存档日期','乙符合极简要求，但选档前看不到进度。丁能在进入前确认存档。'],
O3:['返工 · 原版报价墙|保留双列供应商，按钮与价格同线','B · 名单与报价|左边选供应商，右边核对面料和运期','按料比价|同种面料逐行比较交期、单价','色样先行|选面料大样，再看供应商排序','丙适合同料比价，需要统一计价单位。甲方便照旧找熟悉的供应商。'],
O4:['D + 原版图标|保留主题小图标，拖动看昼夜差异','B · 预览与参数|右栏调色温、亮度和主题','双图同参|两张明暗预览共用一行参数','沉浸调灯|全景上滑动调节，主题收进下沿','甲便于对比且保留图标。乙更适合精调。这里用同图明暗模拟，正式效果需在引擎复核。'],
O5:['返工 · 精简原版|保留中央人物，左选人右看简档','B · 名单与详情|左边名单，右边合并人物和履历','底片式图鉴|底部横向头像，人物占满高度','档案翻页|左边放大人物，右页显示经历与上一位、下一位','甲保持熟悉的检视位置。丙适合看造型，但多人切换需要横向滚动。'],
O6:['A · 分组单列|声音、触屏与隐私顺序浏览','B · 设置工作台|左边分类，右边只呈现当前设置','顶部页签|为横屏节省左侧宽度','就地展开|同屏保留所有标题，仅展开一组','丁能兼顾目录与留白，多一次展开操作。甲适合选项少的页面。'],
O7:['返工 · R1 直达|保留浅色平面图，直接写去哪里','B · 地图与清单|右栏列出工位与方位','路线高亮|在图上标出起点、目的地与路线','按任务找路|先选想做的事，再显示对应工位','丙对新手最直观，需要同步可行走路线。甲成本低，复杂楼层仍可能迷路。'],
O8:['A · 动态翻页|拖动步骤用动图演示，可暂停、翻页','C 去浮窗 · 场内教学|删除提示小窗，直接在场景标出动作','左右对照|左边展示起点，右边展示目标','底部演示带|动作演示与步骤条同屏，不弹窗','甲适合反复学习，需维护分步素材。乙更自然，但引导标记需要跟随镜头。']
}
const rec='丙乙甲丙乙甲丁丁丙甲甲丁丙甲'
const scene='screens/scene-clean.jpg',shop='assets/storefront.jpg',flag='assets/flagship.jpg',cash='screens/cashier-scene.jpg'
const pic=(url,c='')=>'<img class="photo '+c+'" src="'+url+'" alt="">'
const btn=t=>'<b class="cta">'+t+'</b>',h=t=>'<h2>'+t+'</h2>',row=t=>'<div class="line">'+t+'</div>'
const list=t=>t.split('/').map(row).join('')
const split=(...a)=>'<div class="split">'+a.map(x=>'<div>'+x+'</div>').join('')+'</div>'
const box=(c,t)=>'<div class="'+c+'">'+t+'</div>'
const face=n=>pic('assets/p-'+n+'.webp','face')
const sign=h('F L E U R'),bar='收银　　改衣　　设计　　地图',clock='第 1 天　11:33　　 ¥ 29,899'
const people=['lin','su','tailor','cashier'],names=['林婉清','苏小姐','裁缝','收银员']
const roster=people.map((p,i)=>row(face(p)+names[i])).join('')
const fabric=['#b48273','#436359','#d5bb92','#968a97'].map((c,i)=>'<i style="background-color:'+c+'"></i>'+['棉麻','丝绸','羊毛','薄纱'][i]).join('　')
const plan='<div class="plan"><em>去改衣</em><em>去收银</em><em>试衣间</em><em>去设计</em><b>● 你在这里</b></div>'
const archive=list('今日委托　　　改衣中/昨日来信　　　已读/奖励回执　　　已领取')
const overhead='<div class="overhead"><div>改衣台</div><div>收银台</div><div>试衣间</div><i></i><b>▲<br>你</b><i></i><div>陈列</div><div>入口</div><div>设计台</div></div>'
const light='☀　晴日　　 ◐　暖暮　　 ✧　夜灯'
const slide='<input aria-label="调节光效" type="range" oninput="this.parentElement.closest(\'.art\').style.setProperty(\'--shade\',(100-this.value)/130);this.closest(\'.art\').style.setProperty(\'--lit\',this.value+\'%\')">'
const tee='<svg viewBox="0 0 160 125" class="tee"><path fill="#c67874" d="M53 8Q80 28 107 8L148 33 130 62 113 53 116 114Q80 121 44 114L47 53 30 62 12 33Z"/><path d="M53 8Q80 44 107 8M45 107Q80 114 115 107M20 28L36 56M140 28L124 56" fill="none" stroke="#854a42" stroke-width="3"/></svg>'
function render(id,v){
 const a=(...x)=>x[v], foot=t=>box('foot dark',t),side=t=>box('side',t),left=t=>box('left',t),paper=t=>box('paper',t)
 let bg=scene,x=''
 switch(id){
 case 'G1':
 bg=shop
 x=a(box('fade',sign+btn('开始营业　→')),left(sign+list('01　确认店名/02　准备货架/03　迎接首单')+btn('继续准备')),foot('① 店名　 ─　② 陈列　 ─　③ 首单　'+btn('下一步')),box('tag','桃花短衫　¥68<br>'+btn('迎接第一位顾客')));break
 case 'G2':
 x=a(box('top dark','店务　│　'+bar+'　　 设置')+foot(clock+'　　　　　　营业中'),overhead+'<div class="hud">'+foot('<button data-do="clear">收银　 改衣　 设计　 地图</button>')+'</div>'+box('corner','<button data-do="view">切俯视</button> <button data-do="clear">清屏</button>'),box('mini',plan)+box('corner dark',clock),box('tag','<div hidden>'+list('地图/收银/改衣/设计')+'</div><button data-do="menu">工位　＋</button>'));break
 case 'G4':{
 const item=tee+row('桃花短衫　 ¥34'),order='−　 4　 ＋　'+btn('采购　¥136'),catalog=list('桃花短衫　  ¥34/青黛半裙　  ¥46/杏色旗袍　  ¥88')
 x=paper(h('店务电脑　 /　 采购')+a(split(item,'女装　　男装　　配饰'+catalog)+row(order),split(list('女装/男装/配饰'),catalog,'桃花短衫'+tee+btn('4 件　¥136')),split(...['短衫　¥34','半裙　¥46','旗袍　¥88'].map((s,i)=>box('sku s'+i,[tee,tee.replace(/d="M53[^>]+/,'d="M45 15H115L145 108Q80 123 15 108Z"/').replace(/<path d=[^>]+>/,''),tee.replace('M53 8','M64 2').replace('116 114','104 120').replace('44 114','56 120')][i]+s)))+row(order),split(h('库存')+list('短衫　　 2 件/半裙　　 8 件/旗袍　　 3 件'),item+btn('补货 4 件'))));break}
 case 'G5':{
 const floors=list('3F　○ 未解锁/2F　◑ 待扩建/1F　● 营业中'),bill=btn('核对扩建费用')
 x=a(paper(split(h('总店')+floors,pic(flag)+row('● 营业　◑ 待建　○ 锁定'))+bill),paper(split(floors,pic(scene)+'2F 男装层',h('费用')+row('建造费')+row('装潢费')+bill)),paper(split('当前 · 1F'+pic(scene),'扩建预想 · 2F'+pic(flag))+row('新增男装层　　　'+bill)),box('tag',floors+bill));break}
 case 'G6':{
 const talk=face('lin')+'林婉清　「请帮我收半寸腰线。」'
 x=a(paper(h('手账　 /　 委托')+split(roster,archive+row('◑ 进行中　● 已完成'))),foot(talk+' <button data-do="story">继续 →</button>')+box('paper after',h('今日手账')+archive+btn('查看委托')),side(h('画廊酒会')+archive+btn('接下委托'))+box('low dark',talk),paper(h('本周纪事')+row('周一　│　'+talk)+row('周二　│　改衣委托　◑ 进行中')+row('周三　│　酒会回执　○ 待开启')));break}
 case 'G7':
 bg=flag
 x=a(side(h('旗舰体验')+list('福利站　　 →/协作　　 　→/营销海报　 →')),box('fade',h('春日旗舰店')+btn('入场')),paper(split(pic(flag)+btn('旗舰福利'),pic(shop)+btn('邀请协作'))+row('营销海报　　　　　　　　 →')),foot('<button data-do="poster">01 旗舰　　02 协作　　03 海报　　›</button>'));break
 case 'G8':
 x=a(side(h('服务台')+list('自助收银　运行中/待接待　　 2 人/导览　　　 可用')+btn('前往服务台')),box('low dark',face('cashier')+'有两位顾客等待接待　→'),box('tag','自助收银　● 运行中')+box('mini dark','服务台　2 人等候'),foot('11:33　　 服务台 2 人　　 自助 运行中　　 导览 →'));break
 case 'O1':{
 bg=shop
 const links=['继续游戏','登录账号','新建存档'].map(t=>box('entry',t)).join('')
 x=a(paper(split(h('账号')+list('账号 /密码 ')+btn('　　登录　　'),h('本机存档')+list('总店 · 1F/第 3 天')+btn('　继续营业　'))),box('fade',links),box('tag',sign+btn('继续第 3 天　→')+row('切换账号　　新建')),side(sign+'第 3 天 · 总店'+links));break}
 case 'O3':{
 const suppliers=list('江南织造/云锦工坊/青禾布行'),detail=h('棉麻　¥18 / 米')+row('交期　2 天')+btn('选择供应商')
 x=paper(h('供应链　 /　 面料')+a(split(...['江南织造','云锦工坊'].map((n,i)=>row(n+'　 ¥'+(18+i*2))+btn('查看样布')+row(['青禾布行','南城织坊'][i]+'　 ¥'+(16+i*3))+btn('查看样布'))),split(suppliers,detail),fabric+list('青禾布行　　　 3 天　　　 ¥16/江南织造　　　 2 天　　　 ¥18/云锦工坊　　　 1 天　　　 ¥20'),split(box('swatch','棉麻')+fabric,suppliers+btn('按交期排序'))));break}
 case 'O4':
 x=a(box('night','')+foot(light+slide),side(h('灯光')+row('亮度')+slide+row('色温')+slide+btn('应用')),paper(split(pic(scene)+'晴日',pic(scene,'dusk')+'夜灯')+row(light)),foot(light+slide))
 break
 case 'O5':{
 bg='screens/cast.jpg'
 const bio=h('林婉清')+list('常客　 ·　画廊酒会/委托　 ·　改腰围')
 x=a(left(roster)+side(bio+btn('旋转查看')),left(h('图鉴')+roster)+side(bio+row('喜好　棉麻')+btn('查看经历')),box('mask','')+foot(people.map(n=>face(n)).join('　')+'　林婉清'),box('portrait','')+side(bio+row('初次到店　 第 1 天')+'‹ 上一位　下一位 ›'));break}
 case 'O6':{
 const sound=list('音乐　　　 ━━━●━━　60%/音效　　　 ━━━━●━　80%')
 x=paper(h('设置')+a(sound+list('触屏操作　　　　　　　　　 ›/隐私与法律　　　　　　　　 ›'),split(list('声音/触屏/隐私与法律'),sound),box('dark','声音　　 触屏　　 隐私与法律')+sound,row('− 声音')+sound+row('＋ 触屏　　 ＋ 隐私与法律')));break}
 case 'O7':
 x=paper(h('总店　 /　 1F')+a(plan,split(plan,list('北　收银台/西　改衣台/东　设计台')+btn('前往收银')),box('route',plan)+row('● 入口　→　直走到收银台'),split(list('给顾客结账/修改衣服/制作新款'),plan)+btn('带我去结账')));break
 case 'O8':{
 bg=cash
 const demo='<div class="ring"></div><div class="move"></div>',pause='<button data-do="pause">暂停</button>'
 x=a(demo+foot('<button data-do="step">1 / 3　拖到柜台　下一步 ›</button> '+pause),demo+box('label','拖至光圈 →'),paper(split(pic(cash)+'① 拿起衣物',pic('assets/help-checkout.webp')+'② 对准光圈松手')),demo+foot('拿起　 ━━━　拖动　 ───　松手　'+pause));break}
 }
 return '<div class="art '+id+' v'+v+'" style="background-image:url('+bg+')">'+x+'</div>'
}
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
const key='fleur-r4-v1',state=JSON.parse(localStorage.getItem(key)||'{}'),labels=['甲','乙','丙','丁','返工']
const agreed={G3:['A · 单侧抽屉',['cash','alter','design','build'],['收银','改衣','原创设计','装修摆放']],O2:['B · 名单与档案',['staff'],['员工管理']]}
let id
function refresh(){
 const pick=state[id]?.pick
 $('count').textContent='已执行 2　｜　已复选 '+Object.values(state).filter(s=>s.pick).length+' / 14'
 $('nav').innerHTML=mods.map(m=>'<a href="#'+m.id+'" class="'+(id===m.id?'on':'')+'">'+m.id+' '+m.title.split(/[、与]/)[0].replace('卖场 HUD','卖场')+(agreed[m.id]?' ✓':state[m.id]?.pick||'')+'</a>').join('')
 document.querySelectorAll('[data-pick]').forEach(b=>{
 const on=b.dataset.pick===pick
 b.classList.toggle('on',on)
 b.closest('article')?.classList.toggle('selected',on)
 })
}
function show(){
 const m=mods.find(t=>t.id===location.hash.slice(1))||mods[0]
 id=m.id
 const d=data[id],ok=agreed[id]
 let body='<div class="head"><h1>'+id+'　'+m.title+'</h1><button data-img="'+m.oldImg+'">看原版</button><button data-img="'+m.propImg+'">R1 图例</button><a href="R3-FRONTEND-REDESIGN.html#mod-'+id+'">R3</a></div>'
 if(ok){
 body+='<b>两人同选 '+ok[0]+'　·　评审分支实装截图</b><p>'+(id==='G3'?'甲补充了保留光圈、缩窄右栏和减少提示。乙同选 A，未另提细节。':'点左边名单看详情，选岗位后在右边确认招募。')+'</p><div class="grid">'+ok[1].map((n,i)=>'<article><div class="row">'+ok[2][i]+'<button data-img="r4-'+n+'.jpg">放大</button></div><img class="shot" src="r4-'+n+'.jpg"></article>').join('')+'</div>'
 }else{
 body+='<p>甲 12:47　·　乙 12:31　·　丙和丁为新增折中稿。四张均为布局示意，数值仅作排版样例。</p>'
 if(id==='G2')body+='<p>甲参考 <a href="https://github.com/OpenRCT2/OpenRCT2/blob/develop/src/openrct2-ui/windows/TopToolbar.cpp">OpenRCT2 顶栏</a> 和 <a href="https://github.com/OpenTTD/OpenTTD/blob/master/src/statusbar_gui.cpp">OpenTTD 状态栏</a>。乙可试清屏与切换，俯视用店内鸟瞰布局示意，未接入 3D 镜头。</p>'
 body+='<div class="grid">'+d.slice(0,4).map((s,i)=>{
 const [title,desc]=s.split('|')
 return '<article><div class="row"><small>'+labels[i]+'</small><b>'+title+'</b><button data-zoom="'+i+'">放大</button><button data-pick="'+labels[i]+'">选'+labels[i]+'</button></div><div class="frame">'+render(id,i)+'</div><p>'+desc+'</p></article>'
 }).join('')+'</div><p><b>建议选'+rec[Object.keys(data).indexOf(id)]+'　</b>'+d[4]+'</p><details><summary>实施范围、成本与回退</summary><p>'+scope[id]+'。拍板后先在独立分支复验桌面、横屏触控与旧入口。若出现遮挡或原操作失效，撤回该模块提交并恢复原版。当前四稿均未改游戏。</p></details><div class="row">只保存到当前浏览器，再次点选可撤销。<button data-pick="返工">全部退回</button><button id="next">下一项 →</button></div><textarea id="notes" placeholder="保留哪些细节？哪些还要改？"></textarea>'
 }
 $('stage').innerHTML=body
 if(d){
 $('notes').value=state[id]?.notes||''
 $('notes').oninput=e=>save({notes:e.target.value})
 $('next').onclick=()=>location.hash=Object.keys(data)[(Object.keys(data).indexOf(id)+1)%14]
 }
 refresh();scrollTo(0,0)
}
function save(change){state[id]={...state[id],...change};localStorage.setItem(key,JSON.stringify(state));refresh()}
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!b)return
 const t=b.dataset,a=b.closest('.art')
 if(t.pick)save({pick:state[id]?.pick===t.pick?'':t.pick})
 if(t.img||t.zoom){$('zoom').innerHTML=t.img?'<img src="'+t.img+'">':render(id,+t.zoom);document.querySelector('dialog').showModal()}
 switch(t.do){
 case 'clear':a.classList.toggle('clear');a.querySelector('.corner button:last-child').textContent=a.classList.contains('clear')?'恢复':'清屏';break
 case 'view':b.textContent=a.classList.toggle('view')?'回第一视角':'切俯视';break
 case 'menu':b.previousElementSibling.hidden=!b.previousElementSibling.hidden;break
 case 'story':a.classList.add('done');break
 case 'poster':a.dataset.n=(+(a.dataset.n||0)+1)%3;a.style.backgroundImage='url('+[flag,shop,scene][a.dataset.n]+')';b.textContent=['01 旗舰 ›','02 协作 ›','03 海报 ›'][a.dataset.n];break
 case 'pause':b.textContent=a.classList.toggle('paused')?'播放':'暂停';break
 case 'step':{
 const i=a.dataset.i=(+(a.dataset.i||0)+1)%3
 b.textContent=['1 / 3　拖到柜台　下一步 ›','2 / 3　对准条码　下一步 ›','3 / 3　收款　重新看 ›'][i]
 a.style.backgroundImage='url('+[cash,'assets/help-checkout.webp','screens/cashier.jpg'][i]+')'
 a.querySelectorAll('.move,.ring').forEach(el=>el.hidden=!!i)
 break}
 }
})
$('exportBtn').onclick=()=>{
 const lines=mods.map(m=>{
 const s=state[m.id]||{},i=labels.indexOf(s.pick)
 return '- '+m.id+' '+m.title+'　'+(agreed[m.id]?.[0]||((s.pick||'待定')+(i>=0&&i<4?' '+data[m.id][i]:'')+'　'+(s.notes||'')))
 })
 const a=document.createElement('a')
 a.download='FLEUR-R4.md';a.href=URL.createObjectURL(new Blob(['# FLEUR R4 复选清单\n\n'+lines.join('\n')],{type:'text/markdown'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
onhashchange=show;show()
document.querySelector('dialog').onclose=()=>$('zoom').replaceChildren()
