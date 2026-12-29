// The first three layout codes are legacy variations of fixture 0.
;(function(root){
 const db=root.BOUTIQUE_DATA
 const fixture=k=>db.FIXTURES_60[Math.max(0,k-2)]
 function capacity(k){
  const f=fixture(k)
  if(!f?.cap)return 0
  if(f.proto==='MANNEQUIN')return f.shape==='duo_mannequin'?2:1
  if(f.proto==='TABLE_SHOW')return Math.min(8,f.cap)
  return f.cap
 }
 function reason(k,item){
  const f=fixture(k)
  if(!item||!capacity(k))return '请先选择可陈列的货架'
  if(item.high_value&&f.proto!=='CABINET_GLASS')return '高价值商品需要玻璃展示柜'
  if(item.display_tag==='长挂'&&!['RACK_LONG','MANNEQUIN','CABINET_GLASS'].includes(f.proto))
   return '长款请使用礼服长挂架、模特台或玻璃柜'
  if(f.acceptTags?.length&&item.display_tag&&!f.acceptTags.includes(item.display_tag))
   return f.name+'不支持'+item.display_tag
  return ''
 }
 function allocation(layout,stock){
  const slots=layout.map(()=>0)
  const remaining=stock.slice()
  // Fill one position per stand on each pass, skipping stands that are full.
  for(let pass=0;;pass++){
   let added=false
   layout.forEach(([k,x,z,r,id=k<3?k:-1],index)=>{
    if(remaining[id]>0&&capacity(k)>pass){slots[index]++;remaining[id]--;added=true}
   })
   if(!added)return slots
  }
 }
 function offerMatch(shape,it){
  if(it.high_value&&!['jewelry_case','glass_case'].includes(shape))return false
  if(shape==='jewelry_case')return it.dept===4
  if(shape==='glass_case')return [3,4].includes(it.dept)
  if(shape==='shoe_rack')return it.dept===3&&it.name.includes('鞋')
  if(shape==='bag_rack')return it.dept===3&&it.name.includes('包')
  if(['screen','tower','step_stand'].includes(shape))return it.dept===3
  return ['arch_rack','round_rack','double_rack','pants_rack','kids_rack','grid_shelf','clearance_bin','duo_mannequin'].includes(shape)&&it.dept<=2
 }
 // Same SKU allocation in the quick floor, full stage and stock checks.
 function assortment(items,shop,floor){
 const dept={women:0,men:1,kids:2}[shop.floorMeta?.[floor]?.zone]??(floor===1?0:-1)
 const stock=db.CATALOG_200.filter(it=>it.id>=6&&it.dept===dept&&shop.extShelf?.[it.id]>0&&shop.extUnlocked?.includes(it.id))
 const rails=items.map(([k],i)=>{
  const shape=db.FIXTURES_60[Math.max(0,k-2)]?.shape
  if(dept<0||!capacity(k)||(floor===1&&(items[i][4]??(k<3?k:-1))>=0)||!['rack','cabinet','arch_rack','double_rack','round_rack','kids_rack','garment_cart','duo_mannequin','pants_rack','grid_shelf'].includes(shape))return null
  return {shape,cap:Math.min(capacity(k)||5,shape==='duo_mannequin'?2:shape==='double_rack'?8:6),goods:[]}
 })
 // Distribute first pieces before repeats and never exceed a SKU's shelf quantity.
 const remaining={...shop.extShelf}
 let cursor=0
 for(let pass=0;pass<8;pass++)for(const rail of rails){
  if(!rail||rail.goods.length>=rail.cap)continue
  const it=stock[cursor++]
  if(!it)continue
  rail.goods.push(it)
  if(--remaining[it.id]>0)stock.push(it)
 }
 return {rails,wall:stock.slice(cursor,cursor+6)}
 }
 root.ShopDisplay={capacity,reason,allocation,offerMatch,assortment}
})(globalThis)
