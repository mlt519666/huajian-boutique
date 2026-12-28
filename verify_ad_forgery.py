"""Signed reward contract tests. No provider calls or production database."""
from copy import deepcopy
from unittest.mock import patch
import server as game
from ad_test_fixture import issue, TEST_KEY

NOW=10000
RUSH='ad_rush_promo'

def world(preset='starter'):
    state=dict(users={},jobs=[])
    game.run(state,'owner',dict(action=preset),NOW)
    return state

def claim(state,action=RUSH,now=NOW,receipt=None,**fields):
    user=state['users']['owner']
    packet=dict(action=action,job=None,day=1,at=0,receipt=receipt if receipt is not None else issue(action,user['adSubject'],now))
    packet.update(fields)
    # Discard failed mutations as the SQLite request transaction does.
    candidate=deepcopy(state)
    result=game.run(candidate,'owner',packet,now)
    state.update(candidate)
    return result

def reject(state,code=None,**args):
    try:
        claim(state,**args)
    except game.floor.GameError as exc:
        assert not code or exc.code==code,(code,exc.code)
        return
    raise AssertionError('unexpected reward')

def check_rejections():
    state=world()
    user=state['users']['owner']
    subject=user['adSubject']
    with patch.dict('os.environ', SHOP_AD_SECRET=''):
        reject(state,'E_AD_DISABLED')
    reject(state,'E_AD_SCOPE',receipt={},receiptId='unsigned')
    reject(state,'E_AD_SCOPE',receipt=issue(RUSH,world()['users']['owner']['adSubject'],NOW))
    reject(state,'E_AD_SCOPE',receipt=issue('ad_relief',subject,NOW))
    reject(state,'E_AD_SIG',receipt=dict(issue(RUSH,subject,NOW),sig='0'*64))
    for ts in (NOW-301,NOW+301):
        reject(state,'E_AD_TIME',receipt=issue(RUSH,subject,ts))
    for a in ['skip_build','ad_relief','ad_daily_bonus','ad_airdrop_orders','ad_staff_boost','ad_design_bonus','ad_offline_double']:
        reject(state,action=a,floor=1)
    assert game.ad_budget(user,NOW)['globalLeft']==14
    signed=issue(RUSH,subject,NOW)
    claim(state,receipt=signed)
    reject(state,'E_REPLAY',receipt=signed)
    reject(state,'E_AD_WAIT',action='ad_fabric',now=NOW+44)
    reject(state,'E_AD_WAIT',now=NOW+899)
    claim(state,now=NOW+900)
    reject(state,'E_AD_LIMIT',now=NOW+1800)
    user=state['users']['owner']
    user.update(adCashDay='1970-01-01',adCashToday=game.BALANCE['adDailyCashCap'],cash=20)
    reject(state,'E_AD_CASH',action='ad_relief',now=NOW+1800)
    for key in ['Skip','Relief','Fabric','Gacha','Airdrop','AutoTidy']:
        user['ad'+key+'Day']='1970-01-01'
        user['ad'+key+'CountToday']=2
    reject(state,'E_AD_LIMIT',action='ad_vip_visit',now=NOW+1800)
    assert claim(state,now=86401)['adBudget']['globalLeft']==13
    midnight=world()
    ticket=issue(RUSH,midnight['users']['owner']['adSubject'],86395)
    claim(midnight,now=86395,receipt=ticket)
    reject(midnight,'E_REPLAY',now=86401,receipt=ticket)
    reject(midnight,'E_AD_WAIT',now=86401)

def check_trial_restore():
    import json
    action='ad_flagship_trial'
    state=world()
    user=state['users']['owner']
    user.update(guideSeen=True,guideCompleted=True,cash=1723,speedLevel=2)
    user['shops'].append(deepcopy(user['shops'][0]))
    user['at']=1
    shop=user['shops'][1]
    shop.update(day=3,expanded=True,theme=2,clockElapsed=84)
    shop['staff']=[dict(id='manager',role='cashier',level=1,xp=0,floor=1,name='A')]
    view=claim(state,action,at=1,day=3)
    assert 'saved' not in view['flagshipTrial']
    state=json.loads(json.dumps(state))
    finish=dict(action='finish_flagship_trial',at=0,day=1,job=None)
    legacy=deepcopy(state)
    legacy['users']['owner']['flagshipTrial'].pop('saved')
    assert game.run(legacy,'owner',finish,NOW+20)['shop']['day']==1
    restored=game.run(state,'owner',finish,NOW+600)
    assert restored['at']==1 and restored['count']==2 and restored['speedLevel']==2
    assert restored['cash']==1843 and restored['shop']['staff']==shop['staff']
    assert restored['shop']['expanded'] and restored['shop']['clockElapsed']==84
    assert not restored['flagshipTrialEligible']
    reject(state,action='finish_flagship_trial',now=NOW+601)
    print('TRIAL RESTORE OK')

def check_awards():
    for a in game.AD_ACTIONS:
        if a=='ad_flagship_trial':
            state=dict(users={},jobs=[])
            assert not game.run(state,'owner',None,NOW)['flagshipTrialEligible']
            reject(state,'E_TRIAL_USED',action=a)
            game.run(state,'owner',dict(action='starter'),NOW)
            reject(state,'E_TRIAL_USED',action=a)
            game.run(state,'owner',dict(action='mark_guide_seen',completed=True),NOW)
            state['users']['owner']['shops'][0].update(day=2,theme=2)
            state['users']['owner']['cash']=710
        else:
            state=world('starter' if a in ('ad_restock_size','ad_auto_tidy','ad_relief','ad_daily_bonus') else 'showcase')
        user=state['users']['owner']
        s=user['shops'][0]
        if a=='skip_build':s['floorMeta']['2']['readyAt']=NOW+300
        if a=='ad_daily_bonus':s.update(closed=True,bill=dict(sales=2000))
        if a=='ad_relief':user['cash']=20
        if a=='ad_airdrop_orders':s['orders']=[dict(i=0,qty=3,at=NOW+8)]
        if a=='ad_offline_double':user['offlinePending']=dict(amount=360,minutes=60,at=NOW)
        if a=='ad_restock_size':s['shelf'][0]=s['ledgerIn'][0]=0
        if a=='ad_auto_tidy':s['stock'][0]=2;s['ledgerIn'][0]+=2
        baseline=game.run(deepcopy(state),'owner',None,NOW)['shop']
        with patch('server.secrets.randbelow',return_value=0):
            d=claim(state,a,floor=2)
        t=d['shop']
        assert d['adBudget']['globalLeft']==13
        assert d['adBudget']['slots'][a]['left']==game.AD_SLOTS[a]['limit']-1
        if a=='ad_flagship_trial':
            assert d['flagshipTrial']['active'] and d['cash']==12000 and t['isFlagshipTrial']
            # Simulate net revenue during trial day and verify carryover cap + zero leakage
            state['users']['owner']['shops'][0]['profit']=500.0
            state['users']['owner']['shops'][0]['sales']=900.0
            state['users']['owner']['shops'][0]['sold']=5
            fin=game.run(state,'owner',dict(action='finish_flagship_trial',at=0,day=1,job=None,key='fin_trial'),NOW+60)
            assert fin['flagshipTrial'] is None
            assert fin['flagshipTrialDone']['bonus']==270.0
            assert fin['cash']==980.0 and fin['shop']['day']==2 and fin['shop']['theme']==2 and fin['brandLevel']==1 and len(fin['shop']['floorMeta'])==1
            assert not fin['flagshipTrialEligible']
            assert fin['shop']['clockElapsed']==baseline['clockElapsed']
            assert fin['shop']['arrivals']==[x+60 for x in baseline['arrivals']]
            assert fin['shop']['satisfaction']==baseline['satisfaction']
            assert fin['shop']['layout']==baseline['layout']
            print(a,'OK')
            continue
        cash=round(d['cash']-user['cash'],1)
        assert cash==dict(ad_vip_visit=160,ad_daily_bonus=110,ad_gacha=55,ad_relief=85,ad_offline_double=520).get(a,0),(a,cash)
        if a=='skip_build':assert t['floorMeta']['2']['readyAt']==NOW
        if a=='ad_daily_bonus':assert t['bill']['adBonusClaimed']
        if a=='ad_gacha':
            assert t['gachaCount']==s['gachaCount']+1
            assert claim(state,a,NOW+1800)['shop']['lastGacha']['tier']==1
        if a=='ad_rush_promo':assert t['promoUntil']==NOW+45
        if a=='ad_airdrop_orders':assert not t['orders'] and t['stock'][0]==s['stock'][0]+3
        if a=='ad_fabric':assert t['fabricRolls']==s['fabricRolls']+2
        if a=='ad_staff_boost':assert t['staffBoostUntil']>=NOW+180
        if a=='ad_offline_double':assert not d['offlinePending']
        if a=='ad_restock_size':assert t['shelf'][0]==1
        if a=='ad_auto_tidy':assert t['shelf'][0]==baseline['shelf'][0]+2 and not t['stock'][0]
        if a=='ad_design_bonus':assert t['stock'][-1]==s['stock'][-1]+3
        print(a,'OK')

if __name__=='__main__':
    with patch.dict('os.environ', SHOP_AD_SECRET=TEST_KEY):
        check_rejections()
        check_awards()
        check_trial_restore()
        print('AD CONTRACT OK: 14 slots, signature, scope, replay, time, gates, limits, cooldowns, reset, cash cap')
