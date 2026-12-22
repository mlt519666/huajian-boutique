// Each marker is expressed as a percentage of the original game frame.
const fieldBook=(()=>{
const base='/lessons/'
const groups=['入门与存档','进货与成交','店务与创作','扩建与协作']
const data=`0|login|开第一家店|33,48|切到新用户注册，填写账号和密码，昵称可选。|选短衫或半裙，再选墙色、货架位置和朝向。|点绿色开门迎客，从 ¥880 开始。金色旗舰馆适合考察高级玩法。
0|walk|移动与看向柜台|11,77>11,66|电脑按 W 前进、S 后退、A D 横移。手机把左下轮盘往目标方向推。|在空白处按住拖动转头，双指捏合或滚轮调视野。看不见柜台就先原地转身。|靠近后点互动键或按 E。距离数字越小，离工位越近。
0|map|用地图找工位|51,29|点右上角地图。上沿是改衣、收银、电脑和试衣间，下沿是收货区与设计台。|点电脑，关图后按距离提示走向柜台。站定再点店务电脑。|手里有箱子时优先补架或退箱，空手后再选其他工位。
0|controls|轮盘和按钮布局|15,72>23,60|从地图进入轮盘设置。拖动轮盘、地图键和互动键，避开拇指遮挡。|用滑杆改变直径，点完成，再走几步检查手感。|布局只存在当前浏览器。遮住操作键时用重置恢复。
0|sound|音乐与音效|50,53|在店铺菜单进入音乐与音效，分别开关背景音乐和操作音。|先点一次游戏画面让浏览器允许播放。切到后台会暂停声音。|关掉音乐仍可保留扫码和收款提示音。
0|story|跟随剧情拿奖励|32,45|点剧情，找到第一张还没达成的章节卡。|点未打勾的任务标签，对照目标去相应工位。绿色勾表示完成。|条件全齐后回到同一章领取奖励，再查看下一章。
0|account|游客绑定与换设备|34,70|保留游客店时先点顶部登录，在注册栏勾选绑定并继承，注册新账号。|登录已有账号会切换存档。先记下原店玩家 ID、资金和楼层，别直接清缓存。|在同一试玩网址登录，核对这三项。公用设备离开前点安全退出。本地版与公网版分开。
1|pc|订第一箱货|65,77|地图点电脑，走近后交互。选有货架的首发款，数量先选 3。|选择即时配送，核对单价、运费和总价，再点确认订货。会扣游戏金币。|在途列表出现新订单就别重复点。次日整箱适合备货，撤单先看定金损失。
1|market|货源、面料与尾货|66,47|地图点设施，查看解锁条件。店务电脑里切换品类、选批发商，核对等级与签约费。|女装、男装、童装、鞋包配饰和珠宝要匹配楼层和陈列设备。签约后再订新品。|面料用于复产原创款。尾货盲盒款式不固定，先留够租金和工资。
1|cargo|收货、验收与上架|51,79>51,38|看订单到货状态，到门口收货台。出现验收并入库就先验收，已入仓则直接扛箱。|点对应款的扛箱，走到同款货架旁。上划挂一件，或点整箱上货。|没有扛箱按钮先看是否满架或未配架。退箱只把余货送回仓库。
1|price|定价与缺码|50,68|点吊牌或地图价签。用加减键调整，检查成本、毛利和顾客反应。|点贴价签生效。经营总览检查 S、M、L，架上有货也可能缺指定尺码。|顾客预算不足时可降价或推荐别款。缺码就补架，别盲目调价。
1|sale|拿样、搭配与珠宝|35,49>49,71|直接点货架实物拿样，走近顾客点对方递出。也能在推销面板委派在岗导购。|被婉拒时手里还有样品，换一位顾客或放回。试试上衣配裙子、鞋包配首饰。|接受后只是预留，付款才入账。珠宝先开柜并在陪同时间内推荐。
1|fitting|试衣留件|84,47|看地图试衣数字，有留件再去试衣间。|点整理，把留下的衣服收回，确认占用数量减少。|没有留件时不用守在这里。忙时派陈列理货员，定期查库存。
1|checkout|收银与扫码|45,56>58,57|等顾客到柜台，空手走近收银台，点收银。没人结账就先查看预算和缺码。|按住扫码枪，把激光移到条码上，停到变绿。看清剩余件数，漏扫时回到那一件。|全部扫完进入付款。收银台和电脑相邻，选错时退出再点地图收银。
1|cash|现金找零|61,56|先看应收和实收。例如收到 ¥100，应收 ¥68，需要找回 ¥32。|依次点 ¥20、¥10、¥1、¥1，核对已选面额总数。|选错先撤回或清空，差额为零再交付找零。
1|payment|刷卡与扫码付款|74,66|看顾客选择的支付方式，在刷卡机或收款码面板输入准确的应收金额。|核对金额，等待确认收款，再进入装袋环节。|不要同时按现金找零。画面未切换时先确认上一件是否漏扫。
1|bagging|装袋与交付|44,57>70,54|付款后把已结商品逐件移到右侧纸袋。|检查柜台和剩余件数，按提示交给顾客。|看到成交记录再接下一单。中途离开工位后先查当前顾客，别重复收款。
1|kiosk|自助机分流|34,43|在设施的收银服务类购买自助机，再进布局摆放并保存。|留出通道，顾客会前往空闲机器。在设备面板查看忙闲和成交数。|排队时继续手动收银，避免把同一订单算两次。
1|returns|退货、换码与 VIP 积分|55,60|出现售后请求时查看经营总览里的订单和顾客诉求。|按可选项换码、熨烫修边或退货，确认前检查库存和退款。|退货后查仓存与余额，服务后查会员积分。满 100 点增加一位 VIP。
2|finance|读懂经营总览|30,45|地图点账本，先看可用现金、营收、满意度和顾客需求。|对照仓库和货架找缺货款，缺码先补；检查员工日薪和次日采购支出。|现金紧张可清仓或查看自愿补贴。广告奖励入口可跳过，试玩不等于真实广告到账。
2|clock|排班、倍速与打烊|41,55|点营业时间牌，选班次或修改起止时间，确认后生效。|用倍速或快进等候到货，先处理排队顾客。设置已过去的时段可能立即打烊。|收工前先结束协作、退箱并处理收银，再确认关店。
2|receipt|日结与复盘|51,53|打烊后读小票，先看收入，再看成本、租金和薪酬。|对照净利润与现金，进货占用现金，没卖出的货仍在库存里。|记下缺货和积压款，下一天调整进货量，再开门。
2|report|核对库存|43,53|地图点日报。首日还没打烊时先看库存核对。|把仓存、在架、试衣留件、预留和已售相加，与入库数核对。|顾客接受推荐后先查预留；付款才转成已售。换店前确认正在看哪家店。
2|tailor|量体与改衣|53,52|有改衣需求时从地图选改衣，到左后方工作台。|按工位提示量体，对齐标记再裁边，确认完成。|检查手工费与满意度。店里忙时安排裁缝在相应楼层工作。
2|design|制作原创款|75,56>87,70|到右侧设计台，选版型与颜色。先在画板上拖动一笔，再完成图案。|填写款名，查看成本和成衣预览，确认制作。|准备空货架给新品，在布局里指定款式。想再生产时检查面料库存。
2|signature|原创复产与陈列|39,45|查原创款库存和动销，确定是否需要复产。|在设计台选择已有原创款并核对用料；完成后检查仓库。|给它配架、补货，再点吊牌看毛利。别把同名款当成同一件库存。
2|builder|装修与家具|48,84>51,53|地图点布局，选设施、款式和空地。先摆货架，入口和收银台前留出通道。|移动或旋转后检查碰撞提示。撤销试摆可用还原，确认后保存。|刚买的设施要摆好才生效。正搬箱时先上架或退箱。
2|layout|检查动线与配架|52,42|在布局视图看入口、试衣间、柜台和货架相对位置。|把货架朝向通道，检查商品绑定，再保存。|回到第一人称从门口走到架旁，能出现上货提示才算方便。
2|poster|海报与引流|39,58|从地图点海报，到门口挑选主打款。|优先选库存充足的款式，确认悬挂。|回到经营总览观察顾客预算与排队情况。缺货时先补货。
2|desk|服务台接待|49,64|从地图的服务台进入，先看当前是否有可接待的客人。|按提示选择可用服务，确认后查看顾客状态。|空闲时返回卖场。安排协作岗位时不要重复占用同一个工位。
2|tea|茶歇与等候|49,64|购买并摆放茶歇设施，走近吧台。|顾客排队时点奉茶，查看满意度和本轮服务人数。|冷却期间处理其他工作，咖啡师可协助服务。
2|photo|打卡花墙|48,62|把花墙摆在留有空间的位置，进入打卡点。|点拍照，查看本次赏金、满意度和客流提示。|等待冷却结束再拍。奖励以当前面板为准。
2|gacha|扭蛋与奖励|48,63|摆好扭蛋机，先看今日剩余次数和本次价格。|点一次抽取，等结果出现再核对金币或奖励。|额外奖励由你选择，关闭后可继续正常经营。
3|store|旗舰馆与楼层动线|53,39|想先看高级玩法可用新游客体验旗舰馆。已有店请先绑定账号再换浏览器体验。|用楼层牌、扶梯或电梯前往不同区域，查看当前层。|部分工位只在指定楼层出现，找不到收货台就回 1F。
3|staff|招聘、培训和托管|37,46|点员工，按瓶颈选收银、导购、裁缝、理货、迎宾或咖啡师，先看日薪。|招聘后派到目标楼层，用观察跟随员工。培训前核对费用。|服务次数与实际成交分开统计。离店前指定托管人，再切分店。
3|floor|扩建、风格和专柜|67,47|点楼层，选地上层或 B1，先看面积、预算与前置条件。|选模板和风格并预览。确认锁定前核对用途，主体风格建成后不能随意改。|建好后点前往，配架、派员并补货。地上最多 7 层，加地下 1 层。
3|light|切换灯光|35,46|打开光影，比较晨光、暮色、霓虹和樱花效果。|点击目标氛围，返回店内看衣物和价签是否清晰。|灯光可以再调，不能借此重选已锁定的楼层主题。
3|show|B1 与主题活动|38,49|在地下层建设时先看秀场、发布和接待方向，确定后再锁定。|活动面板核对楼层、费用和条件，选走秀、发布、名人接待、促销或联机快闪。|同一时段只开一场。提前配足货品和收银人手，结束后对比营收。
3|vip|VIP 委托|34,46|点 VIP 委托，查看客户要求、进度和赏金。|按要求解锁新品、完成成交或制作指定商品，回面板核对。|达到条件后领取奖励。会员积分和委托目标分开记录。
3|branch|分店与调货|66,61|分店图里先为当前门店指定托管人，核对开店预算。总店加分店最多三家。|选择来源店、接收店、款式和数量，发出调货单。到店后签收，未完成时查看是否可取消。|各店分别查库存和经营时间。出售前先读回收金额与确认提示。
3|friends|好友、邀请与权限|29,41|点好友，复制自己的玩家 ID 或生成限时邀请链接。对方接受后选一个空闲岗位。|协作中按岗位收银、理货、推销宣传或服务。货架权限由房主单独开启。|结束后核对结算与互评。可撤销邀请、锁房或拉黑；退出协作后才能打烊。
3|street|离店前检查|55,58|先把手上的货放好，查看调货单和协作状态。|回到门店看时间牌，按需要打烊并读取日报。|点账号确认已登录并记下玩家 ID。网络中断时等待重连，核对余额再关网页。`.split('\n').map(row=>row.split('|'))
let index=0,paused=false
const styles=document.createElement('style')
styles.textContent=`
#rehearsal{position:fixed;inset:0;margin:auto;width:min(760px,96vw);max-width:96vw;height:fit-content;max-height:94dvh;overflow:auto;padding:clamp(10px,2vw,20px);border:1px solid #e1ceaa;border-radius:19px;background:#fffbf1;box-shadow:0 14px 50px #142a2444;overscroll-behavior:contain}
#rehearsal::backdrop{background:#112c29b8}
#rehearsal .labHead,#rehearsal footer,#rehearsal .labTabs,#rehearsal .labOps{display:flex;align-items:center;justify-content:space-between;gap:6px}
#rehearsal .labTabs{margin:9px 0}
#rehearsal .labTabs button{flex:1;padding:6px 2px}
#rehearsal button{font-size:14px;min-height:43px;white-space:normal;line-height:1.3;touch-action:manipulation}
#rehearsal .labGrid{display:grid;grid-template-columns:1fr 1fr;gap:15px;align-items:center}
#rehearsal .fImage{cursor:auto;border-radius:12px}
#rehearsal .labOps{flex-wrap:wrap;justify-content:center}
#rehearsal .labOps button{flex:auto;font-weight:bold}
#rehearsal [data-lab=source]{touch-action:none;position:relative;z-index:2}
#rehearsal .labDrop{border:2px dashed #317861;background:#e1f2e8}
#rehearsal input{width:115px;padding:10px;background:white;color:#183c34;border:1px solid #998864;border-radius:8px;font:16px system-ui}
#rehearsal h3{color:#185344;font-size:19px;margin:0}
#rehearsal p{margin:7px 0;font-size:14px;line-height:1.5}
#rehearsal [role=status]{color:#a13e14;font-weight:600}
#rehearsal footer{margin-top:9px;color:#516d62}
@media(max-width:590px){#rehearsal .labGrid{grid-template-columns:1fr;gap:9px}#rehearsal .fImage{width:min(100%,43vh);margin:auto}}
@media(max-height:480px){#rehearsal{padding:8px 12px}#rehearsal .labTabs{margin:4px 0}#rehearsal button{min-height:36px}#rehearsal .fImage{max-width:37vw;margin:auto}#rehearsal .labGrid{grid-template-columns:2fr 3fr}}

.field{color:#213e35;font:14px/1.55 system-ui,sans-serif;text-align:left;min-width:0}
.field *{box-sizing:border-box}
.field button,.field select,.field a{font:inherit;color:inherit;background:#f3eddf;border:1px solid #dcd1bb;padding:7px 10px;border-radius:9px;cursor:pointer;text-decoration:none;min-height:36px;max-width:100%}
.field button:hover,.field a:hover{background:#e7d9ba}
.field .selected,.field .selected:hover{background:#1c5145;color:#fff6df;border-color:#1c5145}
.fTabs,.fBar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:8px 0}
.fTabs button{flex:1;padding:6px 3px;white-space:nowrap;font-weight:650;font-size:13px}
.fBody{display:grid;grid-template-columns:1.42fr 1fr;gap:16px;margin:12px 0;align-items:start}
.fBody h3{font:700 21px/1.4 system-ui;margin:3px 0 9px;color:#153f36}
.field .fImage{display:block;width:100%;position:relative;overflow:hidden;padding:0;border:0;background:#183c34;cursor:zoom-in}
.fImage img{width:100%;display:block;height:auto}
.fPin{position:absolute;width:25px;height:25px;border:3px solid white;border-radius:50%;background:#ce562bbb;box-shadow:0 0 0 5px #ffbc5388;transform:translate(-50%,-50%);animation:fTap 2.8s infinite;pointer-events:none}
@keyframes fTap{0%,100%{left:var(--x);top:var(--y);opacity:.35}23%{left:var(--x);top:var(--y);opacity:1;box-shadow:0 0 0 14px #ffb94424}65%,85%{left:var(--u);top:var(--v);opacity:1}}
.field .fStill .fPin{animation:none;top:var(--y);left:var(--x)}
.fSteps{display:grid;gap:8px}
.fSteps div{display:flex;align-items:flex-start;gap:9px;color:#294b41;font-size:14px}
.fSteps b{border-radius:50%;min-width:24px;color:#fff;background:#267062;text-align:center;line-height:24px}
.field .fIndex{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(143px,100%),1fr));gap:8px}
.field .fIndex button{display:block;white-space:normal;width:100%;padding:5px;overflow:hidden;font-size:13px}
.fIndex img{display:block;width:100%;aspect-ratio:1.7;object-fit:contain;margin-bottom:4px}
.fBar select{flex:1;min-width:115px}
.till{background:#e7f1ea;padding:10px 15px;border-radius:13px;margin:12px 0}
.field .till button{background:#185445;color:white}
.scanTag{display:inline-block;position:relative;background:white;padding:5px 14px;margin:5px 12px 5px 0;vertical-align:middle}
.scanTag i{display:block;height:26px;background:repeating-linear-gradient(90deg,#143c32 0 2px,white 2px 4px,#143c32 4px 5px,white 5px 8px)}
.scanTag:after{content:"";height:3px;background:#ff5936;position:absolute;bottom:6px;left:4px;right:4px;animation:scanMove 2s infinite}
.packDemo{display:inline-block;font:30px system-ui;padding:0 15px 0 84px}
.packDemo i{display:inline-block;animation:packMove 2s infinite}
@keyframes scanMove{50%{transform:translateY(-22px)}85%,100%{background:#0ca658}}
@keyframes packMove{0%{transform:translate(-72px,0)}50%{transform:translate(0,-14px)}90%,100%{transform:translate(33px,4px) scale(.45);opacity:0}}
@media(prefers-reduced-motion:reduce){.packDemo i,.scanTag:after{animation:none}}
.fZoom{width:96vw;max-width:96vw;max-height:92dvh;overflow:auto;padding:8px;background:#173f37;border:none}
.fZoom img{display:block;max-width:none;width:max(100%,950px)}
.fZoom button{position:sticky;left:6px;top:0;background:white;color:#173f37;padding:9px;border-radius:9px}
@media(max-width:730px){.fBody{display:block}.fTabs{display:grid;grid-template-columns:1fr 1fr}.fBody h3{font-size:18px}.fSteps div{font-size:13px}.field button,.field a,.field select{font-size:12px}}
@media(prefers-reduced-motion:reduce){.fPin{animation:none;top:var(--y);left:var(--x)}}
`
document.head.append(styles)
const src=k=>base+k+'.webp'
// A self-contained practice till. No requests or changes to a live order.
let phase=0,notes=[]
// A rehearsal is isolated from the store. It never submits game commands.
function rehearse(fromCoach=false){
 if(document.querySelector('#rehearsal'))return
 const box=document.createElement('dialog')
 box.id='rehearsal'
 box.className='field'
 box.setAttribute('aria-label','店长实训')
 const chapters=['收银','打烊','招聘','扩建']
 const steps=[
 ['map','找到收银台','顾客已排队。打开地图，选收银台，走近后点互动键。','收银台','店务电脑','电脑用于进货。找标有收银的工位。'],
 ['checkout','摆好商品','把顾客的衣服从左侧移到扫码区。','短衫','扫码区','drag'],
 ['checkout','扫吊牌','把扫码枪拖到条码。实店要对准到变绿，每件都要扫。','扫码枪','▎▌▏▍ 条码','drag'],
 ['cash','找回零钱','衣服 ¥68，收到 ¥100。用面额凑齐找零，再交给顾客。','交付找零'],
 ['bagging','装入纸袋','收款成功！把已付款的衣服放进右侧纸袋。','短衫','纸袋','drag'],
 ['bagging','完成第一单','把纸袋递给顾客，看到成交记录再接下一单。','纸袋','顾客','drag'],
 ['payment','练习另一种付款','第二单选择刷卡或扫码。输入应收金额 ¥86，确认收款后再装袋。','确认收款'],
 ['clock','检查收尾工作','从地图打开打烊预览。柜台还有一笔已付订单，先处理哪件事？','装袋并交付','直接打烊','先交付已收款的订单，避免顾客还在等。'],
 ['clock','核对营业预览','最后一单已交付。核对今天的成交和租金。未验收的货物可留到明天。','拉下卷帘门并打印账单'],
 ['receipt','读懂日结小票','今天营收 ¥320，售出成本 ¥140，日租 ¥80，无工资支出。净利润是多少？','¥100','¥320','营收减去售出成本和日租，剩余才是净利润。'],
 ['report','核对库存再开门','入库 10 件，仓库 2、在架 3、试衣 1、预留 1、已售 3。合计相符，明天优先补缺码款。','开门迎客'],
 ['staff','选对岗位','从店铺进入员工管理。收银队伍太长，哪个岗位能直接分担？','收银专员','陈列理货员','理货员负责货架和试衣整理，收银员能分流结账。'],
 ['staff','留足日薪','招聘费 ¥180，日薪 ¥80。只算招聘及首日工资，至少准备多少？','¥260','¥180','招聘费只付一次，日薪要另外预留。'],
 ['staff','确认招聘','预算已留足。在员工面板核对岗位、费用和所在楼层，再确认。','招聘收银专员 · ¥180'],
 ['staff','安排岗位','一楼收银台排队。派到对应楼层，随后点观察，检查接单和服务次数。','派到 1F 收银台','派到 B1 活动层','排队发生在一楼，先把人派到一楼。'],
 ['floor','选择扩建用途','打开楼层面板。准备办走秀，地上七层用于商品经营，活动场地选哪里？','B1 活动层','2F 商品层','活动场地建在地下层，每间店最多一个 B1。'],
 ['floor','选风格和模板','选择霓裳红毯秀场和 T05 模板，先查看布局、造价与工期。','预览 T05 秀场'],
 ['floor','检查可用资金','练习金 ¥1,500，建造费 ¥1,280，明日预留 ¥300。现在开工会影响周转吗？','先多赚 ¥80','马上开工','¥1,500 减去 ¥1,280 只剩 ¥220，离预留目标还差 ¥80。'],
 ['floor','确认风格锁定','模拟资金已达 ¥1,580。核对 B1、180㎡、工期 120 秒。实店确认后风格不可撤回。','确认锁定并模拟开工'],
 ['floor','完工后检查','练习已快进至完工。前往 B1 检查动线和活动入口。商品层还要配架、派员和补货。','前往 B1 检查']
 ]
 const starts=[0,7,11,15,steps.length]
 const key='practice44:'+(document.querySelector('#world')?d?.pid+':'+d?.at:'manual')
 let i=0,change=0,armed=false,passed=0
 try{const [n,mask]=JSON.parse(localStorage.getItem(key)||"[0,0]");passed=mask|0;if(Number.isInteger(n)&&n>=0&&n<steps.length)i=n}catch{}
 const button=(a,label,cls='')=>'<button class="'+cls+'" data-lab="'+a+'">'+label+'</button>'
 function tell(t){box.querySelector('[role=status]').textContent=t}
 function show(n){
  i=n;change=0;armed=false
  try{if(i===steps.length)localStorage.removeItem(key);else localStorage.setItem(key,JSON.stringify([i,passed]))}catch{}
  const ch=starts.findLastIndex(x=>x<=i)
  const [pic,title,tip,ok,other,why]=steps[i]||['receipt','四课练习完成','回到卖场，等顾客排队后再去收银。打烊前先清单，招聘和扩建前先预留明天的开支。']
  let controls=''
  if(why==='drag')controls=button('source',ok,'selected')+'<span>→</span>'+button('target',other,'labDrop')
  else if(i===3)controls=[20,10,5,1].map(v=>button(v,'¥'+v)).join('')+button('reset','清空')+'<strong id="due">已选 ¥0</strong>'+button('ok',ok,'selected')
  else if(i===6)controls='<input inputmode="numeric" maxlength="4" aria-label="应收金额" placeholder="应收金额">'+button('ok',ok,'selected')
  else if(i===steps.length)controls=button('done',fromCoach?'完成教学，返回卖场':'结束练习','selected')
  else{
   const yes=button('ok',ok,other?'':'selected'),no=other?button('wrong',other):''
   controls=i%2?no+yes:yes+no
  }
  const row=data.find(r=>r[1]===pic),[x,y]=row[3].split('>')[0].split(',')
  box.innerHTML='<div class="labHead"><b>店长实训 · '+Math.min(i+1,steps.length)+' / '+steps.length+'</b>'+button('pause','稍后继续')+'</div>'+
   '<div class="labTabs">'+chapters.map((v,j)=>button('c'+j,v,j===ch?'selected':'')).join('')+'</div>'+
   '<div class="labGrid"><div class="fImage"><img src="'+src(pic)+'" alt="'+row[2]+'"><i class="fPin" style="--x:'+x+'%;--y:'+y+'%;--u:'+x+'%;--v:'+y+'%"></i></div>'+
   '<section><h3>'+title+'</h3><p>'+tip+'</p><div class="labOps">'+controls+'</div><p role="status">'+(why==='drag'?'拖动，或依次轻点左右两项。':'')+'</p></section></div>'+
   '<footer>'+ (i?button('back','上一步'):'')+'<small>模拟练习 · 不扣店铺资金'+(document.querySelector('#world')&&s?.setup&&!s.closed?' · 营业继续计时':'')+'</small></footer>'
  box.scrollTop=0
 }
 box.onclick=e=>{
  const a=e.target.closest('[data-lab]')?.dataset.lab
  if(!a)return
  if(a==='pause')return box.close()
  if(a==='done'){box.close();if(fromCoach)dismissOnboard(false);return}
  if(a==='back')return show(i-1)
  if(/^c[0-3]$/.test(a))return show(starts[+a[1]])
  if(a==='wrong')return tell(steps[i][5])
  if(a==='source'){armed=true;tell('已拿起，点右边的目标。');return}
  if(a==='target'&&!armed)return tell('先拿起左侧物品。')
  if(i===3){
   if(a!=='ok'){
    change=a==='reset'?0:change+Number(a)
    box.querySelector('#due').textContent='已选 ¥'+change
    return tell(change>32?'找多了，请清空重选。':change===32?'正好，交付找零。':'还差 ¥'+(32-change))
   }
   if(change!==32)return tell('应找 ¥32。试试 20、10、1、1。')
  }
  if(i===6&&box.querySelector('input').value.trim()!=='86')return tell('输入应收金额 86。')
  if(a==='ok'||a==='target'){
   passed|=1<<i
   const next=i+1===steps.length?steps.findIndex((_,j)=>!(passed&(1<<j))):i+1
   show(next<0?steps.length:next)
  }
 }
 box.onpointerdown=e=>{
  const item=e.target.closest('[data-lab=source]')
  if(!item)return
  const step=i
  item.setPointerCapture(e.pointerId)
  item.onpointermove=m=>{item.style.transform='translate('+(m.clientX-e.clientX)+'px,'+(m.clientY-e.clientY)+'px)'}
  item.onpointercancel=()=>{item.style.transform='';item.onpointermove=null}
  item.onpointerup=m=>{
   item.onpointercancel()
   const r=box.querySelector('.labDrop').getBoundingClientRect()
   if(step===i&&m.clientX>=r.left&&m.clientX<=r.right&&m.clientY>=r.top&&m.clientY<=r.bottom){armed=true;box.querySelector('.labDrop').click()}
  }
 }
 box.onclose=()=>box.remove()
 document.body.append(box);show(i);box.showModal()
}

function practiceTill(){
 const total=notes.reduce((a,b)=>a+b,0)
 const button=(act,label)=>'<button type="button" data-demo="'+act+'">'+label+'</button>'
 const display=[
  '<div class="scanTag">桃花短衫　¥68<i></i></div>'+button('scan','对准条码 · 模拟扫码'),
  '<b>顾客给了 ¥100，应收 ¥68</b><div class="fBar">'+[50,20,10,5,1].map(v=>button(v,'¥'+v)).join('')+button('undo','撤回')+'</div><output aria-live="polite">'+(total>32?'多了 ¥'+(total-32)+'，请撤回':total===32?'金额正确，可以交付':'已选 ¥'+total+'，还要找 ¥'+(32-total))+'</output> '+(total===32?button('paid','交付找零'):''),
  '<div class="packDemo"><i>👚</i>🛍️</div>'+button('bag','放进纸袋'),
  '<b>✓ 完成一笔模拟交易！</b> 应收 ¥68，找零 ¥32。现在可以在柜台操作了。'
 ]
 return '<div class="till"><div class="fBar"><strong>收银练习 · '+(phase+1)+' / 4</strong> 不扣金币，不改存档 '+button('reset','重来')+'</div>'+display[phase]+'</div>'
}
document.addEventListener('click',e=>{
 const btn=e.target.closest('[data-demo]')
 if(!btn)return
 const cmd=btn.dataset.demo
 if(cmd==='reset'){phase=0;notes=[]}
 else if(cmd==='undo')notes.pop()
 else if(+cmd)notes.push(+cmd)
 else if(cmd==='scan')phase=1
 else if(cmd==='paid')phase=2
 else if(cmd==='bag')phase=3
 btn.closest('.till').outerHTML=practiceTill()
})

const render=()=>{
 const [g,key,title,xy,...steps]=data[index]
 const [a,b=a]=xy.split('>'),[x,y]=a.split(','),[u,v]=b.split(',')
 const game=!!document.querySelector('#world')
 return '<section class="field"><button class="selected" style="width:100%" data-field="lab">店长实训 · 收银 / 打烊 / 招聘 / 扩建</button><div class="fTabs">'+groups.map((name,i)=>'<button class="'+(g==i?'selected':'')+'" data-a="guideTab:'+i+'" data-group-id="'+i+'">'+name+'</button>').join('')+
 '</div><div class="fBar"><button data-field="prev">上一页</button><select aria-label="选择图解章节" id="fSelect">'+data.map((r,i)=>'<option value="'+i+'" '+(index===i?'selected':'')+'>'+(i+1)+' · '+r[2]+'</option>').join('')+'</select><button data-field="next">下一页</button></div>'+
 '<div class="fBody"><div><button class="fImage '+(paused?'fStill':'')+'" data-field="zoom" aria-label="放大截图"><img src="'+src(key)+'" alt="'+title+'实机截图"><i class="fPin" style="--x:'+x+'%;--y:'+y+'%;--u:'+u+'%;--v:'+v+'%"></i></button>'+
 '<div class="fBar"><button data-field="pause">'+(paused?'播放指示':'暂停指示')+'</button><button data-field="zoom">放大图解</button>'+(game?'<a href="/manual.html#'+key+'" target="_blank" rel="noopener">独立阅读 ↗</a>':'<a href="/#">进入游戏</a>')+'</div></div>'+
 '<div><h3>'+title+'</h3><div class="fSteps">'+steps.map((s,i)=>'<div><b>'+(i+1)+'</b><span>'+s+'</span></div>').join('')+'</div></div></div>'+
 (['cash','checkout','payment','bagging'].includes(key)?practiceTill():'')+
 (game&&s?.setup?'<div class="fBar"><button class="selected" data-field="train">重练首箱进货</button><button data-field="close">返回店铺</button></div>':'')+
 '<h4>'+groups[g]+' · 点图切换</h4><div class="fIndex">'+data.map((r,i)=>r[0]===g?'<button data-field="'+i+'" class="'+(i===index?'selected':'')+'"><img loading="lazy" alt="" src="'+src(r[1])+'">'+r[2]+'</button>':'').join('')+'</div></section>'
}
const choose=k=>{index=Math.max(0,data.findIndex(r=>r[1]===k))}
function update(i){
 index=(i+data.length)%data.length
 const el=document.querySelector('.field')
 if(!el)return
 if(document.querySelector('#world'))guideTab=+data[index][0]
 else history.replaceState(null,'','#'+data[index][1])
 el.outerHTML=render()
 document.querySelector('.field').scrollIntoView({block:'start'})
}
document.addEventListener('change',e=>{if(e.target.id==='fSelect')update(+e.target.value)})
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-field],[data-group-id]')
 if(!el)return
 const a=el.dataset.field
 if(a==='zoom'){
  const z=document.createElement('dialog')
  z.className='fZoom'
  z.innerHTML='<button>关闭大图 ×</button><img src="'+src(data[index][1])+'" alt="'+data[index][2]+'">'
  document.body.append(z);z.onclose=()=>z.remove();z.onclick=e=>{if(e.target.tagName!=='IMG')z.close()};z.showModal();return
 }
 if(a==='close'){modal.close();return}
 if(a==='lab'){rehearse();return}
 if(a==='train'){startPractice();return}
 if(a==='pause'){paused=!paused;el.textContent=paused?'播放指示':'暂停指示';document.querySelector('.fImage').classList.toggle('fStill',paused);return}
 if(!a){e.stopImmediatePropagation();update(data.findIndex(r=>r[0]===el.dataset.groupId));return}
 update(a==='prev'?index-1:a==='next'?index+1:+a)
},true)
if(document.querySelector('#book')){
 choose(location.hash.slice(1))
 document.querySelector('#book').innerHTML=render()
 if(location.hash==='#practice')rehearse()
}
return {render,choose,src,rehearse}
})()
