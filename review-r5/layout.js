([k,v])=>{
const q=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],p=q('#panel'),m=p.closest('dialog'),put=(el,html)=>el.insertAdjacentHTML('beforeend',html),pick=(...a)=>a[v]
q('#rev')?.remove()
const css=document.createElement('style');css.id='rev';document.head.append(css)
css.textContent=`*{transition:none!important}dialog[open]{border:0!important;border-radius:12px!important;max-height:92vh!important;width:1080px!important;max-width:96vw!important;background:#fcf8ef!important;padding:24px!important}dialog::backdrop{background:#1b191459!important;backdrop-filter:none!important}#panel{max-height:none!important}#panel h2{font:600 26px serif!important}#panel button{min-height:40px}#fleurMasterStationBtn,#fleurCastBookBtn,#chapterTrack{display:none!important}.rphoto{display:block;width:100%;object-fit:cover;height:320px;border-radius:7px}.rnote{padding:16px 0;font:600 18px serif;color:#214837}.rside{display:grid;gap:22px;grid-template-columns:1fr 1fr;align-items:start}.rrail{display:grid;gap:10px}.rrail button{text-align:left;padding:14px;background:#efe7d8;color:#264636}.rrail button:first-child{background:#1a493d;color:white}.rband{display:flex;align-items:center;gap:16px;padding:15px 22px;background:#163e35;color:#f8eacb;border-radius:8px}.rband button{background:#efe6d3;color:#173f35}.rband button:last-child{margin-left:auto}.rcap{font-size:15px;line-height:1.8;color:#685741}.rhero{font:600 38px/1.35 serif;margin:18px 0}.rt{font-size:17px;line-height:1.8}`
const style=t=>css.textContent+=t,photo=(n='scene-clean')=>'<img class="rphoto" src="/r5/'+n+'.jpg">',rail=a=>'<div class="rrail">'+a.map(x=>'<button>'+x+'</button>').join('')+'</div>',band=t=>'<div class="rband">'+t+'</div>',html=s=>q(s)?.outerHTML||'',title=html('.panelTitle')
const side=(a,b)=>'<div class="rside"><div>'+a+'</div><div>'+b+'</div></div>'
const drawer=()=>style('body dialog[open]{width:440px!important;margin:4vh 3vw auto auto!important}dialog::backdrop{background:transparent!important}')
if(['G1','O1'].includes(k)){
 const brand='<div style="letter-spacing:8px">FLEUR</div><div class="rhero" style="font-size:52px;letter-spacing:6px">人靠衣装</div>',auth=html('#openAuthSlot'),links=html('.openBtnGroup'),foot=html('.openFootA'),story=html('.letter'),steps=rail(['01　登录或以游客开始','02　准备第一家店','03　迎接首位顾客'])
 style('body dialog[open]{background:#ede2d0 url(/r5/storefront.jpg) center/cover!important;inset:0!important;width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;padding:0!important;border-radius:0!important}#panel{width:100%!important;height:100vh!important;padding:0!important;display:flex;align-items:center} .rintro{width:455px;margin-left:7%;padding:38px;background:#fffaf0f5;color:#21463c;border-radius:9px}.rintro button{min-height:52px!important}.rintro .letter{background:none}.rintro .openBtnGroup{margin:18px 0}.rintro .openFootA{display:flex}.rintro .rrail{margin:22px 0}.rintro .btnA1Primary{font-size:17px}.rintro .entry{display:block;width:290px;background:none;color:white;font:500 23px serif;text-align:left;padding:13px 0;box-shadow:none;border:none}.rintro .rband{margin-top:25px}')
 const entry=['登录账号','注册账号','以游客身份继续'].map(x=>'<button class="entry">'+x+'</button>').join('')
 if(k==='G1'){
 p.innerHTML='<div class="rintro">'+brand+pick('<button class="green wide">开始游戏　→</button>',steps+links,links+foot,'<div class="rt">首单教学　·　01 / 03<br>桃花短衫　¥68</div><br><button class="green wide">准备开店</button>')+'</div>'
 style(pick('#panel{background:linear-gradient(90deg,#f2e9d8 0%,#f2e9d8ed 18%,transparent 59%)}.rintro{background:none;margin-left:5%}', '.rintro{margin:0;width:36%;height:100vh;padding:17vh 5vw}', '.rintro{margin:0 6% 13vh auto}#panel:after{content:"01　账号　　　　　02　店铺准备　　　　　03　首单教学";position:absolute;bottom:0;width:100%;background:#183e35ef;color:white;padding:34px;text-align:center;font-size:20px}', '.rintro{margin:40vh 6% 0 auto;width:345px}'))
 }else{
 p.innerHTML='<div class="rintro">'+pick(side(brand+auth,photo('storefront')+links+foot),brand+entry,brand+auth+links+foot,brand+'<p class="rt">春日街　·　第一家店</p>'+links+'<button class="green wide">账号登录</button>'+foot)+'</div>'
 style(pick('.rintro{width:965px;margin:auto}.rphoto{height:215px}', '#panel{background:linear-gradient(90deg,#102d26eb,transparent 63%)}.rintro{background:none;color:white}', '.rintro{margin:auto}', '.rintro{height:100vh;margin:0 0 0 auto;padding-top:21vh;border-radius:0}'))
 }
}
if(k==='G4'){
 style('.catalogScroll{max-height:378px!important;gap:9px!important}.catTile{min-height:92px!important}.orderSheet{gap:20px!important}.extOps,.nextDayRow{gap:8px!important}.pcModel{background:#f3eada!important}.pcTop{padding:16px!important}.deptTabs{padding-bottom:12px!important}')
 style(pick('.orderSheet{grid-template-columns:40% 1fr!important}.extOps{display:grid!important;grid-template-columns:repeat(4,1fr)}','.desktop{display:grid!important;grid-template-columns:154px 1fr}.pcTop{grid-column:1/-1}.deptTabs{display:flex!important;flex-direction:column}.orderSheet{grid-template-columns:1fr 42%!important}.pcModel{order:2}.catalogScroll{grid-template-columns:repeat(3,1fr)!important}', '.orderSheet{display:grid!important;grid-template-columns:330px 1fr!important}.pcCart{display:contents!important}.catalogScroll{grid-template-columns:repeat(5,1fr)!important}.extOps,.nextDayRow{grid-column:1/-1;justify-content:center!important}.extOps{background:#ece3d0;padding:12px}.extOps button{flex:1}', '.pcModel{order:2}.orderSheet{grid-template-columns:49% 1fr!important}.catalogScroll{grid-template-columns:1fr 1fr!important}.catTile{flex-direction:row!important;min-height:64px!important}'))
}
if(k==='O3'){
 const cards=all('.wsCard'),grid=q('.wsGrid')
 style('.wsCard{padding:16px!important;gap:8px!important}.wsCard small{font-size:14px!important}.wsCard button{margin-top:auto}.wsGrid{gap:13px!important;max-height:540px;overflow:auto}')
 if(v===1)grid.innerHTML=side(rail(cards.map(x=>x.querySelector('b').textContent).slice(0,8)),cards[0].outerHTML+photo('storefront'))
 if(v===2)style('.wsGrid{grid-template-columns:1fr!important}.wsCard{display:grid!important;grid-template-columns:2fr 2fr 2fr 140px;align-items:center}.wsCard button{margin:auto}')
 if(v===3){grid.innerHTML=side(photo('design-scene')+'<div class="rnote">面料采购</div>'+html('.wsCats')+html('.wsPerk'),cards.slice(0,3).map(x=>x.outerHTML).join(''))}
 if(v%2)style('.wsGrid{display:block!important}.wsCard{margin-bottom:10px}.rphoto{height:235px}')
}
if(k==='G5'){
 const c=all('.splitCol'),l=html('.elvPanel'),fee=html('.lockWarnBox'),bp=c[1].innerHTML
 style('.elvRow{min-height:53px}.bpGrid{max-height:425px;overflow:auto}.rphoto{height:255px}')
 if(!v)c[0].insertAdjacentHTML('afterbegin',band('●　当前楼层　　 ◇　可切换　　 +　可扩建'))
 if(v===1)p.innerHTML=title+'<div style="display:grid;grid-template-columns:235px 1fr 265px;gap:16px">'+l+'<div>'+photo()+html('.floorModeTabs')+html('.tplPills')+'</div>'+fee+'</div>'
 if(v===2)p.innerHTML=title+side('<h3>当前卖场</h3>'+photo(),'<h3>扩建取景</h3>'+photo('above'))+side(l,fee)
 if(v===3){drawer();p.innerHTML=title+l+fee}
}
if(k==='G2'){
 style('#trialEntry{display:none!important}.addon{position:fixed;z-index:40;bottom:22px;left:50%;transform:translateX(-50%);box-shadow:0 4px 18px #1c292644}.addon button{font-size:16px;padding:12px 19px}.hudRight{gap:6px!important}')
 const acts=['收银台','改衣台','原创设计','店务电脑'].map((x,i)=>'<button>'+['01','02','03','04'][i]+'　'+x+'</button>').join('')
 put(document.body,'<div class="addon">'+pick(band('当前工位　·　卖场入口　　　客流正常　　<button>前往收银</button>'),band(acts+'<button>俯视</button><button>清屏</button>'),'<div style="background:#fff8ea;padding:12px">'+photo('map')+'<div class="rnote">总店　1F　　前往收银台 →</div></div>',rail(['工位速达　×','收银台','改衣台','店务电脑','原创设计']))+'</div>')
 style(pick('#head{background:#fdf8ebea;padding:9px 15px!important;border-radius:9px}.addon{bottom:0;width:100%}.rband{border-radius:0}', '.hudRight{display:none!important}', '.addon{left:auto;right:22px;transform:none}.rphoto{width:340px;height:220px}.rnote{padding-bottom:0}', '.addon{left:auto;right:22px;transform:none;width:230px;background:#fff7eb;padding:14px;border-radius:10px}'))
}
if(k==='G6'){
 const ch=all('.storyCard'),story=ch[0],por=html('.storyPortraitS1'),text=html('.dilemmaBox'),meta=html('.storyHeadMeta'),index=rail(ch.map(el=>el.querySelector('.storyHeadMeta b')?.innerText||el.querySelector('.storyHeadMeta').innerText.split('\n')[0]))
 style('.dilemmaPrompt{font-size:17px!important;line-height:1.8!important}.storyPortraitS1{width:96px!important;height:108px!important;object-fit:cover}.storyCard{padding:20px!important}.storyHeadMeta{font-size:18px!important}.rrail button{font-size:16px}')
 if(!v)p.innerHTML=title+html('.actRow')+side(index,story.outerHTML)
 if(v===1){
 p.innerHTML='<div style="position:absolute;bottom:6%;left:8%;width:84%;padding:25px 36px;background:#fffaf0f7;border-radius:10px;display:grid;grid-template-columns:125px 1fr"><div>'+por+'</div><div>'+meta+text+'<button class="green">继续　·　回到手账　→</button></div></div>'
 style('body dialog[open]{width:100vw!important;max-width:none!important;height:100vh!important;max-height:none!important;background:linear-gradient(transparent 35%,#21160fbf),url(/r5/flagship.jpg) center/cover!important}')
 }
 if(v===2)p.innerHTML=title+side(photo('flagship')+html('.storyTop'),text+html('.celHeirloom')+html('.checks')+html('.storyFootS1'))
 if(v===3)p.innerHTML=title+ch.slice(0,4).map((x,i)=>'<div style="display:grid;grid-template-columns:70px 320px 1fr;align-items:center;border-bottom:1px solid #d2c4ab;padding:14px"><strong>0'+(i+1)+'</strong>'+x.querySelector('.storyTop').outerHTML+'<div>'+x.querySelector('.celNext').outerHTML+x.querySelector('.storyFootS1').outerHTML+'</div></div>').join('')
}
if(k==='G7'){
 const trial=html('.trialOfferCard'),benefit=html('.perkGrid'),off=html('.offlineCard'),link=band('<button>福利站</button><button>旗舰体验</button><button>好友协作</button><button>营销海报</button>')
 style('.trialSpread{min-height:240px}.trialPhoto{min-height:230px}.rphoto{height:365px}.perkCard small{font-size:14px!important}.rband{margin-top:17px}')
 p.innerHTML=title+pick(side(photo('flagship'),off+benefit)+link,'<div style="padding:340px 45px 32px;color:white;background:linear-gradient(transparent,#1a211bdd),url(/r5/flagship.jpg) center/cover"><div class="rhero">春日街　旗舰店体验</div>'+html('.trialOfferCard button')+'</div>',side(photo('flagship')+html('.trialOfferCard button'),photo('storefront')+'<button class="green wide">邀请好友协作</button>')+link,trial+link)
 if(v===3)style('.trialSpread{display:grid!important;grid-template-columns:65% 1fr!important}.trialPhoto{width:100%!important;min-height:368px!important;background-size:cover!important}.trialCopy{padding:26px!important}')
}
if(k==='G8'){
 const tea=html('.teaStage'),after=html('.cleanCard.warn'),person='<img style="height:82px;width:75px;object-fit:cover;border-radius:6px" src="/r5/p-cashier.webp">'
 if(v===0)p.innerHTML=title+side(photo('cashier-scene')+after,tea)
 if(v===1){drawer();p.innerHTML=band(person+'<b>收银专员　·　售后提醒</b>')+after;style('body dialog[open]{margin:auto 3vw 5vh auto!important}')}
 if(v===2){drawer();p.innerHTML=title+tea;style('body dialog[open]{margin:13vh auto auto 4vw!important;width:350px!important}')}
 if(v===3){p.innerHTML=band(person+'<b>服务台</b>'+html('.teaCupBox small')+html('.teaStage .gold')+'<button>查看售后</button><button>导览</button>');style('body dialog[open]{margin:auto auto 4vh!important;padding:0!important}.rband button{width:auto!important}dialog::backdrop{background:none!important}')}
}
if(k==='O4'){
 const lights=html('.lightGrid'),decor=html('.decorGrid'),day=photo('light0'),night=photo('light2')
 const split='<div style="position:relative">'+day+'<div style="position:absolute;inset:0;clip-path:inset(0 0 0 50%)">'+night+'</div><div style="position:absolute;inset:0 50% 0 auto;border-right:3px solid white"></div></div>'
 style('.lightGrid,.decorGrid{display:grid!important;grid-template-columns:repeat(4,1fr)!important;margin:12px 0}.lightCard,.decorCard{padding:12px!important}.rphoto{height:354px}.lightCard small{font-size:13px}')
 p.innerHTML=title+pick(split+band('晨光暖阳　　　　　　　　　　　　　　　◀　拖动对比　▶　　　　　　　　　　　　　　　霓虹夜场')+lights+decor,side(photo('light1'),'<h3>光照时段</h3>'+lights+'<h3>店铺主题</h3>'+decor),side(day+'<h3>晨光暖阳</h3>',night+'<h3>霓虹夜场</h3>')+decor,lights+decor)
 if(v===1)style('.lightGrid,.decorGrid{grid-template-columns:1fr 1fr!important}.rphoto{height:465px}')
 if(v===3)style('body dialog[open]{margin:auto auto 3vh!important;width:910px!important}dialog::backdrop{background:none!important}')
}
if(k==='O6'){
 const audio=html('.audioConsole'),tabs=['音乐与音效','触屏与移动','隐私政策','用户协议'],other=rail(tabs.slice(1))
 style('.audioConsole{padding:28px!important}.audioBtns{gap:15px!important}.audioCard{min-height:112px!important}.rrail button{padding:19px;font-size:16px}.volRow{margin:20px 0!important}')
 p.innerHTML=title+pick(audio+other,side(rail(tabs),audio),band(tabs.map(x=>'<button>'+x+'</button>').join(''))+audio,'<div class="rnote">−　声音设置</div>'+audio+rail(['＋　触屏说明','＋　隐私与法律']))
 style(pick('body dialog[open]{width:640px!important}', '.rside{grid-template-columns:260px 1fr}', 'body dialog[open]{width:780px!important}.audioBtns{display:grid!important;grid-template-columns:1fr!important}', 'body dialog[open]{width:820px!important}.vinyl{display:none!important}.audioConsole{padding:12px!important}'))
}
if(k==='O7'){
 style('.propPin{display:none!important}.mapPin{font-size:16px!important;padding:9px 14px!important}.floorMap{border-radius:8px!important}.mapFooter{margin-top:16px!important}')
 for(const e of all('.mapPin:not(.propPin) span'))e.textContent='去'+e.textContent
 if(v===1||v===3){
 let el=q('.floorMap')
 el.insertAdjacentHTML('beforebegin','<div class="rside"></div>')
 let wrap=q('.rside');wrap.append(el);put(wrap,rail(v===1?['收银台　·　前台','改衣台　·　左侧','店务电脑','试衣间','后场收货','原创设计']:['给顾客结账　→','修改衣服','补货上架','设计新款','接待售后']))
 style('.rside{grid-template-columns:1fr 205px}.floorMap{width:100%!important}.mapPin{font-size:13px!important;padding:6px!important}')
 if(v===3)wrap.prepend(q('.rrail')),style('.rside{grid-template-columns:205px 1fr}')
 }
 if(v===2){
 const el=q('.floorMap'),b=el.getBoundingClientRect(),t=q('.mapPin[data-a="收银"]').getBoundingClientRect()
 put(el,'<svg style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none"><path d="M '+b.width*.5+' '+b.height*.84+' V '+(t.bottom-b.y+30)+' H '+(t.left-b.x+t.width/2)+' v-29" stroke="#ffca5f" stroke-width="6" stroke-dasharray="12 5" fill="none"/></svg>')
 put(p,band('入口　　→　　收银台　　　沿黄色路线前进'))
 }
}
if(k==='O8'){
 const image=html('.fImage'),steps=html('.fSteps'),bar=html('.fBody .fBar')
 style('.fSteps{font-size:17px!important;line-height:1.7}.fImage{width:100%!important}.fImage img{width:100%!important}.rnote{font-size:21px}')
 if(v===0)style('.fIndex,.field h4{display:none!important}.fBody{grid-template-columns:62% 1fr!important}')
 if(v===1){p.innerHTML=image+band('按住扫码枪　　→　　激光对准条码　　→　　变绿松手');style('body dialog[open]{width:1180px!important;padding:0!important}.fImage img{max-height:76vh!important;object-fit:contain}')}
 if(v===2)p.innerHTML=title+side(photo('cashier-scene')+'<div class="rnote">01　走近收银台</div>',image+'<div class="rnote">02　对准条码</div>')+steps
 if(v===3){p.innerHTML=title+image+bar+band('01　取扫码枪　　　 02　对准条码　　　 03　等待变绿　　　<button>下一步 →</button>');style('body dialog[open]{width:860px!important}')}
}
if(k==='O5'){
 style('.fcb-sec:last-child{display:none!important}.fcb-card,.fcb-drawer{border-radius:9px!important}.fcb-sec-body{line-height:1.7!important}')
 style(pick('.fcb-sec:nth-last-child(-n+3),.fcb-count-bar{display:none!important}.fcb-card{height:auto!important;bottom:auto!important;width:300px!important}.fcb-drawer{width:280px!important}', '.fcb-drawer{width:345px!important;left:0!important}.fcb-card{width:365px!important;right:0!important}.fcb-sec-title{font-size:17px!important}', '.fcb-card{visibility:hidden!important;width:4px!important}.fcb-search,.fcb-tabs,.fcb-count-bar{display:none!important}.fcb-drawer{visibility:hidden!important;width:4px!important}.rFilm{inset:auto 3vw 12px 3vw!important;width:auto!important;height:108px!important}.fcb-list{display:flex!important;flex-direction:row!important;overflow:hidden!important}.fcb-row{min-width:210px!important}.fcb-dock{bottom:140px!important}', '.fcb-drawer{display:none!important}.fcb-card{width:410px!important;right:35px!important}.fcb-card:before{content:"‹　上一位　　　　　　　　　　　下一位　›";display:block;padding:18px;background:#214639;color:white}'))
}

if(k==='O5'&&v===2){
 const original=q('.fcb-drawer'),film=original.cloneNode(true)
 film.classList.add('rFilm')
 film.style.setProperty('visibility','visible','important')
 original.after(film)
 window.dispatchEvent(new Event('resize'))
}
}