([k,v])=>{
const q=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],p=q('#panel'),m=p.closest('dialog'),put=(el,html)=>el.insertAdjacentHTML('beforeend',html),pick=(...a)=>a[v]
q('#rev')?.remove()
const css=document.createElement('style');css.id='rev';document.head.append(css)
css.textContent=`*{transition:none!important}dialog[open]{border:0!important;border-radius:12px!important;max-height:92vh!important;width:1080px!important;max-width:96vw!important;background:#fcf8ef!important;padding:24px!important}dialog::backdrop{background:#1b191459!important;backdrop-filter:none!important}#panel{max-height:none!important}#panel h2{font:600 26px serif!important}#panel button{min-height:40px}#fleurMasterStationBtn,#fleurCastBookBtn,#chapterTrack,#serviceHint{display:none!important}.rphoto{display:block;width:100%;object-fit:cover;height:320px;border-radius:7px}.rnote{padding:16px 0;font:600 18px serif;color:#214837}.rside{display:grid;gap:22px;grid-template-columns:1fr 1fr;align-items:start}.rrail{display:grid;gap:10px}.rrail button{text-align:left;padding:14px;background:#efe7d8;color:#264636}.rrail button:first-child{background:#1a493d;color:white}.rband{display:flex;align-items:center;gap:16px;padding:15px 22px;background:#163e35;color:#f8eacb;border-radius:8px}.rband button{background:#efe6d3;color:#173f35}.rband button:last-child{margin-left:auto}.rcap{font-size:15px;line-height:1.8;color:#685741}.rhero{font:600 38px/1.35 serif;margin:18px 0}.rt{font-size:17px;line-height:1.8}`
const style=t=>css.textContent+=t,photo=(n='scene-clean')=>'<img class="rphoto" src="/r6/'+n+'.jpg">',rail=a=>'<div class="rrail">'+a.map(x=>'<button>'+x+'</button>').join('')+'</div>',band=t=>'<div class="rband">'+t+'</div>',html=s=>q(s)?.outerHTML||'',title=html('.panelTitle')
const side=(a,b)=>'<div class="rside"><div>'+a+'</div><div>'+b+'</div></div>'
const drawer=()=>style('body dialog[open]{width:440px!important;margin:4vh 3vw auto auto!important}dialog::backdrop{background:transparent!important}')
const sub=(x)=>'<h3 style="font:600 20px serif;margin:14px 0">'+x+'</h3>'
const hero=(x)=>'<div class="rhero">'+x+'</div>'
const offer=(x)=>'<button class="green">'+x+'</button>'
if(k==='G2'){
 const ops=['收银台','改衣台','店务电脑','设计台'].map(x=>'<button>'+x+'</button>').join('')
 const menus=html('#warpBtn')+html('[data-a="菜单"].h1Btn')+html('#opsBtn')
 style('#trialEntry{display:none!important}.addon{position:fixed;bottom:22px;left:50%;transform:translateX(-50%);z-index:25}.addon button{font-size:16px;padding:12px 20px}.hudCluster{background:#fff9e9!important}.hudRight{gap:6px!important}')
 put(document.body,'<div class="addon">'+pick(band(ops+'<button>切换视角</button><button>清屏</button>'),band('营业中　　·　　总店 1F　　　　　　　收银台　/　改衣台　/　店务电脑　/　设计台'),rail(['前往工位　×','收银台','改衣台','店务电脑','设计台']),band(menus+'<button>视角</button>'))+'</div>')
 style(pick('.hudRight{display:none!important}', '#head{background:#fefaf1eb;padding:9px 16px!important;border-radius:8px}.addon{bottom:0;width:100%}.rband{border-radius:0;justify-content:center}', '.addon{left:auto;right:20px;transform:none;width:205px;background:#fffaf0;padding:14px;border-radius:10px}.hudRight{display:none!important}', '.hudRight{display:none!important}.addon{right:24px;left:auto;transform:none}.hudCluster{position:fixed;left:50%;transform:translateX(-50%);top:20px}'))
}
if(k==='G4'){
 style('.catalogScroll{max-height:370px!important;gap:9px!important}.catTile{min-height:85px!important}.orderSheet{gap:18px!important}.extOps,.nextDayRow{gap:8px!important}.pcModel{background:#f3eada!important}.pcTop{padding:16px!important}.deptTabs{padding-bottom:12px!important}.extOps{display:grid!important;grid-template-columns:repeat(4,1fr)}')
 style(pick('.orderSheet{grid-template-columns:40% 1fr!important}', '.orderSheet{grid-template-columns:300px 1fr!important}.pcCart{display:contents!important}.catalogScroll{grid-template-columns:repeat(5,1fr)!important}.extOps,.nextDayRow{grid-column:1/-1;justify-content:center!important}.extOps{background:#eee2c9;padding:10px}', '.pcModel{order:2}.orderSheet{grid-template-columns:52% 1fr!important}.catalogScroll{grid-template-columns:1fr 1fr!important}.catTile{flex-direction:row!important;min-height:60px!important}', '.orderSheet{display:grid!important;grid-template-columns:43% 1fr!important}.pcCart{display:contents!important}.catalogScroll{grid-row:2;grid-column:1/-1;display:flex!important;overflow:auto!important}.catTile{min-width:124px!important}.pcModel{grid-row:1/4}.extOps{grid-row:1;align-self:end;grid-template-columns:1fr 1fr}.nextDayRow{grid-row:2;align-self:start}.catalogScroll{grid-row:4}'))
}
if(k==='G6'){
 const cards=all('.storyCard'),ch=cards[0],info=html('.storyTop'),plot=html('.dilemmaBox'),task=html('.celNext')+html('.checks')+html('.storyFootS1')
 const book=rail(cards.map(el=>el.querySelector('.storyHeadMeta').innerText.split('\n')[0]))
 style('.dilemmaPrompt{font-size:18px!important;line-height:1.8!important}.storyPortraitS1{width:86px!important;height:104px!important;object-fit:cover}.storyHeadMeta{font-size:18px!important}.rrail button{font-size:15px}.rphoto{height:310px}.celNext{padding:14px!important}')
 p.innerHTML=pick('<div style="position:absolute;bottom:6%;left:8%;width:84%;padding:26px 36px;background:#fffaf0f7;border-radius:10px;display:grid;grid-template-columns:29% 1fr;gap:20px">'+info+'<div>'+plot+offer('继续　·　返回手账　→')+'</div></div>',title+side(photo('flagship')+info,sub('当前委托')+plot+task+html('.celHeirloom')),title+side(book,info+plot+task),title+photo('flagship')+side(info+task,plot))
 if(!v)style('body dialog[open]{width:100vw!important;max-width:none!important;height:100vh!important;max-height:none!important;background:linear-gradient(transparent 35%,#21160fbf),url(/r6/flagship.jpg) center/cover!important}')
 if(v===2)style('.rside{grid-template-columns:32% 1fr}')
}
if(k==='O3'){
 const cards=all('.wsCard'),grid=q('.wsGrid'),names=cards.map(x=>x.querySelector('b').textContent)
 const swatches=['棉麻','提花缎','牛仔布','毛呢'].map((n,i)=>'<div><div style="background:repeating-linear-gradient('+(i*25+30)+'deg,#fff2 0 1px,transparent 1px 4px),repeating-linear-gradient(130deg,#0001 0 1px,transparent 1px 3px),'+['#c4ad8a','#853d37','#415a72','#53574b'][i]+';height:94px;border:5px solid #fff;box-shadow:1px 2px 4px #46350037"></div>'+n+'</div>').join('')
 const colors='<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:15px">'+swatches+'</div>'
 const material=cards[11].outerHTML,stack=cards.slice(0,3).map(x=>x.outerHTML).join('')
 style('.wsCard{padding:15px!important;gap:7px!important;margin-bottom:10px}.wsCard small{font-size:14px!important}.wsCard button{margin-top:auto}.wsGrid{gap:13px!important;max-height:535px;overflow:auto}')
 if(v)style('.wsGrid{display:block!important}')
 if(v===1)grid.innerHTML=side(sub('面料色样')+colors,sub('面料与成衣供应商')+material+cards[3].outerHTML+cards[4].outerHTML)
 if(v===2)grid.innerHTML=side(rail([names[11],...names.slice(0,6)]),material+colors)
 if(v===3){grid.innerHTML=colors+stack;style('.wsGrid>div:first-child{grid-template-columns:repeat(4,1fr)!important;margin-bottom:15px}.wsCard{display:grid!important;grid-template-columns:2fr 2fr 2fr 135px;align-items:center}')}
}

if(k==='O4'){
 const lights=html('.lightGrid'),decor=html('.decorGrid')
 const params='<div style="font-size:16px;display:grid;grid-template-columns:90px 1fr 74px;gap:16px;padding:18px;background:#ede6d6;align-items:center">色温<input type="range" value="36"><span>暖光</span><span>亮度</span><input type="range" value="72">72%</div>'
 style('.lightGrid,.decorGrid{display:grid!important;grid-template-columns:repeat(4,1fr)!important;margin:10px 0}.lightCard,.decorCard{padding:12px!important}input{accent-color:#225244}.lightCard small{font-size:13px}.rphoto{height:410px}')
 p.innerHTML=title+pick(params+decor,side(photo('light1'),lights+params+decor),side(photo('light0'),photo('light2'))+params+decor,params+lights+decor)
 style(pick('body dialog[open]{margin:auto auto 3vh!important;width:940px!important}dialog::backdrop{background:none!important}','.lightGrid,.decorGrid{grid-template-columns:1fr 1fr!important}.rphoto{height:488px}', '.rphoto{height:305px}', 'body dialog[open]{margin:5vh 3vw auto auto!important;width:430px!important}dialog::backdrop{background:none!important}.lightGrid,.decorGrid{grid-template-columns:1fr 1fr!important}'))
}
if(k==='O6'){
 const audio=html('.audioConsole'),tabs=['音乐与音效','触屏与移动','隐私政策','用户协议'],other=rail(tabs.slice(1))
 style('.audioConsole{padding:24px!important}.audioBtns{gap:15px!important}.audioCard{min-height:104px!important}.rrail button{padding:18px;font-size:16px}.volRow{margin:20px 0!important}')
 p.innerHTML=title+pick(audio+other,band(tabs.map(x=>'<button>'+x+'</button>').join(''))+audio,side(audio,sub('操作与隐私')+other),band('声音与操作　　　　　　　　　　隐私与协议')+audio+sub('触屏操作')+rail(['移动摇杆　·　拖动视角　·　点击工位　›']))
 style(pick('body dialog[open]{width:660px!important}', 'body dialog[open]{width:780px!important}.audioBtns{display:grid!important;grid-template-columns:1fr!important}', '.rside{grid-template-columns:60% 1fr}', 'body dialog[open]{width:800px!important}.vinyl{display:none!important}'))
}
if(k==='O7'){
 const el=q('.floorMap'),tasks=['给顾客结账','修改衣服','采购补货','接待售后','设计新款'],loc=['北侧　收银台','左上　改衣台','北侧　店务电脑','右上　服务台','右下　设计台']
 style('.propPin{display:none!important}.mapPin{font-size:14px!important;padding:8px 10px!important}.mapPin[data-a="收银"]{background:#a9532d!important;color:white!important}.floorMap{border-radius:8px!important}.mapFooter{margin-top:16px!important}')
 if(v<2){
 el.insertAdjacentHTML('beforebegin','<div class="rside"></div>')
 const wrap=q('.rside');wrap.append(el);put(wrap,rail(v?loc:tasks))
 style('.rside{grid-template-columns:1fr 206px}.floorMap{width:100%!important}')
 if(!v)wrap.prepend(q('.rrail')),style('.rside{grid-template-columns:206px 1fr}')
 }else if(v===2){
 el.insertAdjacentHTML('beforebegin',band(tasks.map(offer).join('')))
 put(p,sub('给顾客结账　→　北侧收银台'))
 }else{
 put(p,band('当前任务　·　给顾客结账　　　　　　　北侧收银台　　<button>开始引路　→</button>'))
 for(const pin of all('.mapPin'))if(pin.dataset.a!=='收银')pin.style.opacity='.48'
 const b=el.getBoundingClientRect(),t=q('.mapPin[data-a="收银"]').getBoundingClientRect()
 put(el,'<svg style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none"><path d="M '+b.width*.5+' '+b.height*.84+' V '+(t.bottom-b.y+30)+' H '+(t.left-b.x+t.width/2)+' v-29" stroke="#d96823" stroke-width="6" stroke-dasharray="12 5" fill="none"/></svg>')
 }
}
if(k==='O5'){
 style('.fcb-sec:last-child{display:none!important}.fcb-card,.fcb-drawer{border-radius:9px!important}.fcb-sec-body{line-height:1.7!important}')
 style(pick('.fcb-sec:nth-last-child(-n+3),.fcb-count-bar{display:none!important}.fcb-card{height:auto!important;bottom:auto!important;width:300px!important}.fcb-drawer{width:280px!important}', '.fcb-drawer{width:342px!important;left:0!important}.fcb-card{width:380px!important;right:0!important}.fcb-sec-title{font-size:17px!important}.fcb-card:before{content:"个人档案　 /　 到店记录";display:block;padding:15px;background:#214639;color:white}', '.fcb-card{height:375px!important;top:auto!important;bottom:100px!important}.fcb-drawer{height:450px!important}.fcb-sec:nth-last-child(-n+4){display:none!important}', '.fcb-drawer{visibility:hidden!important;width:5px!important}.fcb-card{width:414px!important;right:28px!important}.fcb-card:before{content:"‹　上一位　　　　　　　　　　　下一位　›";display:block;padding:18px;background:#214639;color:white}'))
 window.dispatchEvent(new Event('resize'))
}
if(k==='O8'){
 const clip='<img class="rphoto" style="height:auto" src="/r6/checkout.gif">',steps=html('.fSteps')
 style('.fSteps{font-size:16px!important;line-height:1.65}.rphoto{height:auto}.rnote{font-size:20px}.rband{margin-top:12px}')
 p.innerHTML=title+pick(side(clip,sub('收银与扫码')+steps)+band('01　取衣　　02　对准条码　　03　等待变绿　<button>重播</button>'),side(sub('01　拿起扫码枪')+photo('step2'),sub('02　扫完进入收款')+photo('step3'))+steps,side(sub('01　拖到柜台')+photo('step1'),sub('02　移动扫码枪')+'<img class="rphoto" src="/r6/scan.gif">')+band('按住扫码枪　→　移到条码上　→　停到变绿　<button>下一步</button>'),clip+band('第 2 步　　按住扫码枪并对准条码　　<button>暂停演示</button>'))
 if(!v)style('.rside{grid-template-columns:63% 1fr}')
 if(v===3)style('body dialog[open]{width:920px!important}')
}


}
