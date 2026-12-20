"""Preview-only checks with independent browser sessions and a random test room."""
import uuid,time
from playwright.sync_api import sync_playwright

base='https://yizhuang-m23-online.pig-ong.workers.dev'
room=uuid.uuid4().hex
def request(page, action=None, error=False, **fields):
    time.sleep(.12)
    result=page.evaluate("""async ([room,p])=>{
      const r=await fetch('/api',{headers:{'X-Boutique':room,'Content-Type':'application/json'},...(p?{method:'POST',body:JSON.stringify(p)}:{})})
      return r.json()
    }""",[room,dict({'at':0,'job':None,'day':1,'pos':[0,-2],'action':action,'key':uuid.uuid4().hex},**fields) if action else None])
    assert ('error' in result)==error,result.get('error','expected refusal')
    return result

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='msedge')
    a,b=browser.new_page(),browser.new_page()
    for page in (a,b):
        page.goto(base+'/style.css',timeout=65000)
        assert 'staffResult' in page.content()
    host=request(a,'showcase')
    starter=request(b,'starter')
    assert host['pid']!=starter['pid'] and starter['cash']==880
    a.reload()
    assert request(a)['pid']==host['pid']
    demo=a.evaluate("""async ()=> (await fetch('/demo/vip-friend',{redirect:'manual'})).type""")
    assert demo=='opaqueredirect'
    assert {'boutique_demo','boutique'}<={c['name'] for c in a.context.cookies()}
    assert request(a)['pid']==host['pid']
    print('Separate accounts, reload, demo cookie isolation OK')
    for sid in ['f_jewel_versailles','f_general_milan','f_general_liuli']:
        request(a,'build_floor',styleId=sid,confirmLock=True)
    assert len(request(a)['shop']['floorMeta'])==8 and len(request(b)['shop']['floorMeta'])==1
    print('8 floors saved, new account unchanged')
    inv=request(a,'create_invite_link',service='服务台服务',wage=35,duration=300)['inviteLinks'][0]['token']
    request(a,'join_invite_link',token=inv,error=True)
    joined=request(b,'join_invite_link',token=inv)
    j=joined['activeInvite']['id']
    request(b,'send_phrase',job=j,phrase='补货')
    assert any(x['text']=='补货' for x in request(a)['coopPhrases'])
    key=uuid.uuid4().hex
    def settle():return request(b,'service_desk',job=j,key=key,pos=[.68,-2.1])
    paid=settle()
    assert paid['activeInvite'] is None and paid['cash']>starter['cash']+35
    assert settle()['cash']==paid['cash']
    request(b,'join_invite_link',token=inv,error=True)
    assert any(f['pid']==starter['pid'] and f['intimacy']>=10 for f in request(a)['friends'])
    assert request(a,'toggle_coop_decor')['coopDecorAllowed'] is True
    assert request(a,'toggle_coop_decor')['coopDecorAllowed'] is False
    rated=request(a,'rate_coop',inviteId=j)
    assert any(f['pid']==starter['pid'] and f['intimacy']>=15 for f in rated['friends'])
    request(a,'rate_coop',inviteId=j,error=True)
    print('Self-join refused, invite, phrase, settlement, replay, decor-perm and rating OK')
    browser.close()
