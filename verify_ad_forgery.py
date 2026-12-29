"""Signed reward contract tests (v2.1.0-final: 8 enabled + 6 disabled + stage gates + TC-AD-007 + TC-TRIAL-001~004)."""
from copy import deepcopy
from unittest.mock import patch
import server as game
from ad_test_fixture import issue, TEST_KEY

NOW=10000
PRIMARY='ad_relief'
DISABLED_SLOTS=('ad_airdrop_orders','ad_auto_tidy','ad_staff_boost','ad_design_bonus','ad_gacha','ad_rush_promo')
ENABLED_SLOTS=('ad_daily_bonus','ad_flagship_trial','ad_relief','ad_offline_double','ad_restock_size','ad_fabric','skip_build','ad_vip_visit')

def world(preset='starter'):
    state=dict(users={},jobs=[])
    game.run(state,'owner',dict(action=preset),NOW)
    return state

def claim(state,action=PRIMARY,now=NOW,receipt=None,**fields):
    user=state['users']['owner']
    packet=dict(action=action,job=None,day=user['shops'][user['at']].get('day',1),at=user['at'],receipt=receipt if receipt is not None else issue(action,user['adSubject'],now))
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
        assert not code or exc.code==code,(code,exc.code,args)
        return
    raise AssertionError(f'unexpected reward: {args}')

def check_rejections():
    state=world()
    user=state['users']['owner']
    subject=user['adSubject']
    # Disabled 6 slots must always return E_AD_DISABLED
    for dis in DISABLED_SLOTS:
        reject(state,'E_AD_DISABLED',action=dis)
    # D1 stage gating: D2 and MID slots must return E_AD_STAGE on Day 1
    for gated in ('ad_relief','ad_offline_double','ad_restock_size','ad_fabric','skip_build','ad_vip_visit'):
        reject(state,'E_AD_STAGE',action=gated)
    # D2 unlocks D2 slots, but MID slots still return E_AD_STAGE on Day 2
    user['shops'][0]['day']=2
    user['cash']=20
    for mid in ('skip_build','ad_vip_visit'):
        reject(state,'E_AD_STAGE',action=mid)
    with patch.dict('os.environ', SHOP_AD_SECRET=''):
        reject(state,'E_AD_DISABLED',action=PRIMARY)
    reject(state,'E_AD_SCOPE',receipt={},receiptId='unsigned')
    reject(state,'E_AD_SCOPE',receipt=issue(PRIMARY,world()['users']['owner']['adSubject'],NOW))
    reject(state,'E_AD_SCOPE',receipt=issue('ad_daily_bonus',subject,NOW))
    reject(state,'E_AD_SIG',receipt=dict(issue(PRIMARY,subject,NOW),sig='0'*64))
    for ts in (NOW-301,NOW+301):
        reject(state,'E_AD_TIME',receipt=issue(PRIMARY,subject,ts))
    assert game.ad_budget(user,NOW,2)['globalLeft']==8
    signed=issue(PRIMARY,subject,NOW)
    claim(state,action=PRIMARY,receipt=signed)
    reject(state,'E_REPLAY',action=PRIMARY,receipt=signed)
    # Global 45s cooldown and slot 1800s cooldown
    state['users']['owner']['shops'][0]['shelf'][0]=state['users']['owner']['shops'][0]['ledgerIn'][0]=0
    reject(state,'E_AD_WAIT',action='ad_restock_size',now=NOW+59)
    reject(state,'E_AD_WAIT',action=PRIMARY,now=NOW+1799)
    state['users']['owner']['cash']=20
    claim(state,action=PRIMARY,now=NOW+1800)
    reject(state,'E_AD_LIMIT',action=PRIMARY,now=NOW+3600)
    # Cash cap rejection
    user=state['users']['owner']
    user.update(adCashDay='1970-01-01',adCashToday=game.BALANCE['adDailyCashCap'],cash=20)
    user['adReliefCountToday']=0
    reject(state,'E_AD_CASH',action=PRIMARY,now=NOW+3600)
    # Global 10-limit check
    for key,cnt in [('Skip',1),('Relief',2),('Offline',1),('RestockSize',1),('Fabric',1),('Bonus',1),('Vip',1)]:
        user['ad'+key+'Day']='1970-01-01'
        user['ad'+key+'CountToday']=cnt
    user['shops'][0]['day']=3
    user['shops'][0]['level']=2
    user['adCashToday']=0
    reject(state,'E_AD_LIMIT',action='ad_vip_visit',now=NOW+3600)
    # Next UTC day reset
    user['cash']=20
    assert claim(state,action=PRIMARY,now=86401)['adBudget']['globalLeft']==7
    # Cross-midnight replay & cooldown preservation
    midnight=world()
    midnight['users']['owner']['shops'][0]['day']=2
    midnight['users']['owner']['cash']=20
    ticket=issue(PRIMARY,midnight['users']['owner']['adSubject'],86395)
    claim(midnight,action=PRIMARY,now=86395,receipt=ticket)
    reject(midnight,'E_REPLAY',action=PRIMARY,now=86401,receipt=ticket)
    reject(midnight,'E_AD_WAIT',action=PRIMARY,now=86401)

def check_d1_exception_tc_ad_007():
    """TC-AD-007: D1 daily bonus (up to ¥110) + flagship trial (fixed ¥100) succeed in BOTH orders without clipping."""
    # Order 1: Daily bonus first -> Flagship trial second
    s1=world()
    u1=s1['users']['owner']
    u1.update(guideSeen=True,guideCompleted=True)
    u1['shops'][0].update(closed=True,bill=dict(sales=2000))
    d1=claim(s1,'ad_daily_bonus',now=NOW)
    assert d1['cash']==990.0 and d1['adBudget']['cashLeft']==50.0
    # Reopen Day 1 or start trial after 45s global cooldown (trial ignores cashLeft=50 and awards full ¥100)
    u1['shops'][0]['closed']=False
    claim(s1,'ad_flagship_trial',now=NOW+60)
    fin1=game.run(s1,'owner',dict(action='finish_flagship_trial',at=0,day=1,job=None),NOW+105)
    assert fin1['flagshipTrialDone']['bonus']==100.0
    assert fin1['cash']==1090.0  # 880 + 110 + 100 = 1090 (D1 total ad cash 210, zero clipping!)
    assert fin1['adBudget']['cashLeft']==50.0  # trial did not touch daily cash cap
    reject(s1,'E_AD_LIMIT',action='ad_flagship_trial',now=NOW+160)
    reject(s1,'E_TRIAL_USED',action='ad_flagship_trial',now=NOW+90000)

    # Order 2: Flagship trial first -> Daily bonus second
    s2=world()
    u2=s2['users']['owner']
    u2.update(guideSeen=True,guideCompleted=True)
    claim(s2,'ad_flagship_trial',now=NOW)
    fin2=game.run(s2,'owner',dict(action='finish_flagship_trial',at=0,day=1,job=None),NOW+60)
    assert fin2['cash']==980.0 and fin2['adBudget']['cashLeft']==160.0
    s2['users']['owner']['shops'][0].update(closed=True,bill=dict(sales=2000))
    d2=claim(s2,'ad_daily_bonus',now=NOW+60)
    assert d2['cash']==1090.0 and d2['adBudget']['cashLeft']==50.0
    reject(s2,'E_AD_LIMIT',action='ad_flagship_trial',now=NOW+120)
    reject(s2,'E_TRIAL_USED',action='ad_flagship_trial',now=NOW+90000)
    print('TC-AD-007 OK')

def check_trial_restore():
    """TC-TRIAL-001~004: Sandbox isolation across early close, 600s expiry, background/cross-UTC, zero leakage."""
    import json
    action='ad_flagship_trial'
    state=world()
    user=state['users']['owner']
    user.update(guideSeen=True,guideCompleted=True,cash=1723,speedLevel=2)
    user['shops'].append(deepcopy(user['shops'][0]))
    user['at']=1
    shop=user['shops'][1]
    shop.update(day=3,expanded=True,theme=2,clockElapsed=84,lastTick=86300)
    shop['staff']=[dict(id='manager',role='cashier',level=1,xp=0,floor=1,name='A')]
    view=claim(state,action,at=1,day=3,now=86300)  # start before UTC midnight
    assert 'saved' not in view['flagshipTrial']
    # Mutate layout, orders, staff, profit inside trial sandbox
    tshop=state['users']['owner']['shops'][0]
    tshop['profit']=999.0
    tshop['theme']=9
    tshop['orders'].append(dict(i=0,qty=5,at=86350))
    tshop['staff'].clear()
    state=json.loads(json.dumps(state))
    # Cross UTC midnight expiry (86300 + 600 = 86900 > 86400)
    finish=dict(action='finish_flagship_trial',at=0,day=1,job=None)
    restored=game.run(state,'owner',finish,86900)
    assert restored['at']==1 and restored['count']==2 and restored['speedLevel']==2
    assert restored['cash']==1823.0  # 1723 + fixed 100 (ignores 999 profit)
    assert restored['shop']['staff']==shop['staff']
    assert restored['shop']['theme']==2 and restored['shop']['orders']==[]
    assert restored['shop']['expanded'] and restored['shop']['clockElapsed']==84
    assert not restored['flagshipTrialEligible']
    reject(state,action='finish_flagship_trial',now=86901)
    print('TRIAL RESTORE & TC-TRIAL-001~004 OK')

def check_awards():
    for a in ENABLED_SLOTS:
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
            state=world('starter' if a in ('ad_restock_size','ad_relief','ad_daily_bonus') else 'showcase')
        user=state['users']['owner']
        s=user['shops'][0]
        s['day']=max(s.get('day',1),game.AD_SLOTS[a]['minDay'])
        if a=='skip_build':s['floorMeta']['2']['readyAt']=NOW+300
        if a=='ad_daily_bonus':s.update(closed=True,bill=dict(sales=2000))
        if a=='ad_relief':user['cash']=20
        if a=='ad_offline_double':user['offlinePending']=dict(amount=360,minutes=60,at=NOW)
        if a=='ad_restock_size':s['shelf'][0]=s['ledgerIn'][0]=0
        view=game.run(deepcopy(state),'owner',None,NOW)
        baseline=view['shop']
        quotes=view['adBudget']['quotes']
        d=claim(state,a,floor=2)
        t=d['shop']
        assert d['adBudget']['globalLeft']==7
        assert d['adBudget']['slots'][a]['left']==game.AD_SLOTS[a]['limit']-1
        if a=='ad_flagship_trial':
            assert d['flagshipTrial']['active'] and d['cash']==12000 and t['isFlagshipTrial']
            state['users']['owner']['shops'][0]['profit']=500.0
            state['users']['owner']['shops'][0]['sales']=900.0
            state['users']['owner']['shops'][0]['sold']=5
            fin=game.run(state,'owner',dict(action='finish_flagship_trial',at=0,day=1,job=None,key='fin_trial'),NOW+60)
            assert fin['flagshipTrial'] is None
            assert fin['flagshipTrialDone']['bonus']==100.0
            assert fin['cash']==810.0 and fin['shop']['day']==2 and fin['shop']['theme']==2 and fin['brandLevel']==1 and len(fin['shop']['floorMeta'])==1
            assert not fin['flagshipTrialEligible']
            assert fin['shop']['clockElapsed']==baseline['clockElapsed']
            assert fin['shop']['arrivals']==[x+60 for x in baseline['arrivals']]
            assert fin['shop']['satisfaction']==baseline['satisfaction']
            assert fin['shop']['layout']==baseline['layout']
            print(a,'OK')
            continue
        cash=round(d['cash']-user['cash'],1)
        if a=='ad_fabric':
            assert quotes[a]==t['fabricRolls']-baseline['fabricRolls']
        elif a in quotes:
            base=view['offlinePending']['amount'] if a=='ad_offline_double' else 0
            assert quotes[a]==round(cash-base,1),(a,quotes[a],cash,base)
        assert cash==dict(ad_vip_visit=160,ad_daily_bonus=110,ad_relief=85,ad_offline_double=520).get(a,0),(a,cash)
        if a=='skip_build':assert t['floorMeta']['2']['readyAt']==NOW
        if a=='ad_daily_bonus':assert t['bill']['adBonusClaimed']
        if a=='ad_fabric':assert t['fabricRolls']==s['fabricRolls']+1
        if a=='ad_offline_double':assert not d['offlinePending']
        if a=='ad_restock_size':assert t['shelf'][0]==1
        print(a,'OK')

if __name__=='__main__':
    with patch.dict('os.environ', SHOP_AD_SECRET=TEST_KEY):
        check_rejections()
        check_d1_exception_tc_ad_007()
        check_awards()
        check_trial_restore()
        print('AD CONTRACT OK: 8 enabled, 6 disabled, D1/D2/MID gates, TC-AD-007, TC-TRIAL-001~004')
