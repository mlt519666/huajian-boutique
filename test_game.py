import unittest, tempfile, uuid, concurrent.futures, threading
from unittest.mock import patch
import server as game
from ad_test_fixture import TEST_KEY, issue
import sqlite3,json

def view(u='A'):
    return game.request(u,None)

def command(u,a,**kw):
    d=view(u)
    g=d['guest']
    s=d['shop']
    if a=='scan':
        kw.setdefault('slot',0)
        kw.setdefault('sku',g['i'])
    pos=game.atelier.point(s,a,kw.get('i',0))[0]
    return game.request(u,dict(dict(key=uuid.uuid4().hex,action=a,at=d['at'],day=s['day'],pos=pos,
        n=g['n'],value=s['price'][g['i']],job=(d['work'] or {}).get('id')),**kw))

def scan_all(u):
    t=None
    for n,j in enumerate(view(u)['guest']['basket']):
        t=command(u,'scan',slot=n,sku=j,token=t and t['token'],gesture='barcode')['shop']['ticket']
    pack_all(u,t)
    return t

def pack_all(u,t):
    for slot,(sku,_) in enumerate(t['lines']):
        command(u,'pack',token=t['token'],method=t['method'],amount=t['value'],change=round(max(0,t['tender']-t['value']),1),slot=slot,sku=sku,gesture='insert')

def act(u,a,**kw):
    if a=='裁剪':
        now=game.time.time
        now.return_value+=7
        command(u,'receive')
        command(u,'place')
        command(u,'stitch',kind=view(u)['shop']['day']%4)
        now.return_value+=3
    if a=='收银':
        t=scan_all(u)
        kw.update(token=t['token'],gesture='bag',method=t['method'],amount=t['value'],change=max(0,t['tender']-t['value']))
    if a=='补货':
        c=command(u,'pickup',**kw)['shop']['cargo']
        command(u,'unseal',box=c['id'],gesture='cut',**kw)
        for left in range(c['left'],0,-1):
            d=command(u,a,box=c['id'],left=left,gesture='hang',**kw)
        return d
    return command(u,a,**kw)

class ShopTest(unittest.TestCase):
    def setUp(self):
        fake=patch('server.time.time',return_value=10000)
        self.clock=fake.start()
        self.addCleanup(fake.stop)
        t=tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        game.DB=t.name+'/db'
        game.init()
        for u in 'ABCD':command(u,'setup',i=0,x=-3,z=1,r=0,theme=0)
        # Legacy scenarios start with three unlocked lines and stock.
        with game.closing(sqlite3.connect(game.DB)) as db, db:
            data=json.loads(db.execute('select data from state').fetchone()[0])
            for user in data['users'].values():
                user['shops'][0].update(trials={'2':{'state':'none'},'3':{'state':'none'}},layout=[[0,-3,1,0],[1,3,1,0],[2,-3,-1.5,0]],stock=[4]*6,shelf=[3]*6,suppliers=[0,1,2,3,4,5],owned=[3,1,1,1,1,1,1,1,1])
                user['shops'][0].update(ledgerIn=[7]*6,ledgerSold=[0]*6)
            db.execute('update state set data=?',(json.dumps(data),))

    def test_choice_and_daily_event(self):
        with self.assertRaises(ValueError):command('A','story_choice',chapter=0,side='a')
        shop=command('E','showcase')['shop']
        with self.assertRaises(ValueError):command('E','story_choice',chapter=0,side='x')
        a=command('E','story_choice',chapter=0,side='a')['shop']
        self.assertEqual(a['vipPoints'],(shop.get('vipPoints',0)+25)%100)
        with self.assertRaises(ValueError):command('E','story_choice',chapter=0,side='b')
        b=command('E','story_choice',chapter=1,side='b')['shop']
        self.assertEqual(b['fabricRolls'],shop['fabricRolls']+1)
        command('E','close')
        self.assertEqual(command('E','open')['shop']['storyChoices'],{'0':'a','1':'b'})
        for day in (2,3):
            command('A','close')
            shop=command('A','open')['shop']
            if day==2:self.assertNotIn('streetEvent',shop)
        self.assertEqual(shop['streetEvent'],view()['shop']['streetEvent'])
        event=shop['streetEvent']
        guest=game.visitor(shop)
        event['sku']=guest['i']
        budget=game.visitor(shop)['budget']
        del shop['streetEvent']
        self.assertAlmostEqual(budget-game.visitor(shop)['budget'],event['bonus'])

    def test_phase_c_rewards(self):
        for day in range(7):
            if day:
                command('A','close')
                self.clock.return_value+=86400
                command('A','open')
            before=view()['shop'].get('fabricRolls',0)
            result=command('A','daily_checkin')
            self.assertEqual(result['shop'].get('fabricRolls',0),before+(day==2))
            with self.assertRaises(ValueError):command('A','daily_checkin')
        self.assertEqual(result['shop']['trainingPass'],1)
        sid=command('A','hire_staff',role='cashier',floor=1)['shop']['staff'][0]['id']
        command('A','close')
        cash=command('A','open')['cash']
        self.assertEqual(command('A','train_staff',id=sid)['cash'],cash)
        self.assertEqual(command('A','train_staff',id=sid)['cash'],cash-90)

    def test_phase_c_routes(self):
        shop=view()['shop']
        base=game.visitor(shop)['budget']
        shop.update(storyChoices={str(i):'a' for i in range(7)},level=3)
        self.assertEqual(game.visitor(shop)['budget'],base+12)
        self.assertEqual(game.sale_detail(shop,2,[6],100,12,3,15),185)
        self.assertEqual(sum(shop['saleDetail']['extras'].values()),85)
        shop['storyChoices']={str(i):'b' for i in range(7)}
        self.assertEqual(game.floor.arrival_interval(shop,7),6)
        self.assertEqual(game.sale_detail(shop,0,[6],100),100)
        shop['ledgerSold'].append(0)
        game.record_paid_item(shop,6)
        self.assertEqual(shop['designTags']['6']['likes'],1)

    def test_phase_c_week_without_ads(self):
        command('N','setup',i=0,x=-3,z=1,r=0,theme=0)
        for day in range(1,8):
            if day>1:command('N','open')
            command('N','price',i=0,value=48)
            act('N','收银')
            if day==1:act('N','裁剪')
            command('N','buy',i=0,qty=1)
            self.clock.return_value+=9
            command('N','restock_shelf',i=0,qty=1)
            result=command('N','close')
            self.assertEqual(result['shop']['columnDay'],1)
            self.assertEqual(result['shop']['day'],day)
            self.assertGreater(result['cash'],0)

    def test_daily_order_checkout(self):
        self.assertNotIn('dailyOrder',view()['shop'])
        command('A','close')
        s=command('A','open')['shop']
        self.assertFalse(s['dailyOrder']['done'])
        command('A','clearance_liquidate',i=0,qty=1)
        self.assertFalse(view()['shop']['dailyOrder']['done'])
        paid=act('A','收银')['shop']
        self.assertTrue(paid['dailyOrder']['done'])
        self.assertEqual(paid['vipPoints'],s.get('vipPoints',0)+25)
        self.assertEqual(view()['shop']['orderBook']['total'],1)
        self.assertTrue(command('A','close')['shop']['dailyOrder']['done'])
        next_shop=command('A','open')['shop']
        self.assertEqual(next_shop['dailyOrder']['sku'],next_shop['streetEvent']['sku'])
        self.assertFalse(next_shop['dailyOrder']['done'])
        self.assertEqual(next_shop['orderBook']['total'],1)
        self.assertNotIn('orderBook',view('B')['shop'])

    def test_order_automated_checkout(self):
        command('E','showcase')
        command('E','close')
        command('E','open')
        self.clock.return_value+=12
        paid=command('E','staff_duty',kind='cashier',employee='st1',floor=1)['shop']
        self.assertTrue(paid['dailyOrder']['done'])
        self.assertEqual(paid['orderBook']['total'],1)

    def test_order_streak(self):
        shop=dict(ledgerSold=[0,0],closed=False,vipPoints=95)
        for day in (2,3,4,6,7,9,11):
            shop.update(day=day,dailyOrder=dict(day=day,sku=1,done=False,points=10))
            game.record_paid_item(shop,0)
            self.assertFalse(shop['dailyOrder']['done'])
            game.record_paid_item(shop,1)
            game.record_paid_item(shop,1)
        self.assertEqual(shop['orderBook'],dict(total=7,last=11,streak=1,best=3))
        self.assertEqual((shop['vipCount'],shop['vipPoints']),(1,65))

    def test_regular_weather(self):
        first=view()['guest']
        self.assertFalse(first['weather'])
        act('A','收银')
        command('A','close')
        guest=command('A','open')['guest']
        self.assertEqual(guest['regularSku'],first['i'])
        self.assertEqual(guest['weatherBonus'],4)
        for field in ('i','segment','size'):
            self.assertEqual(guest[field],first[field])
        shop=view()['shop']
        shop['shelf'][first['i']]=0
        self.assertNotEqual(game.visitor(shop)['i'],first['i'])
        self.assertIsNone(game.visitor(shop,n=1)['regularSku'])
        act('A','收银')
        command('A','close')
        self.assertIsNone(command('A','open')['guest']['regularSku'])
        command('B','skip')
        command('B','close')
        self.assertIsNone(command('B','open')['guest']['regularSku'])

    def test_trial_cycle(self):
        command('F','setup',i=0,x=-3,z=1,r=0,theme=0)
        self.clock.return_value+=8
        v=view('F')['shop']
        self.assertEqual(v['trials']['2']['state'],'left')
        self.assertEqual(v['trials']['3']['state'],'trying')
        self.clock.return_value+=7
        self.assertEqual(view('F')['shop']['trials']['3']['state'],'returning')
        self.clock.return_value+=7
        self.assertEqual(view('F')['shop']['shelf'][0],2)
        with self.assertRaises(ValueError):command('F','整理',id=2,i=0,pos=[0,4],gesture='sort')
        job=command('F','post',role='整理',pay=12)['own']['id']
        command('B','accept',job=job)
        command('B','整理',id=2,i=0,gesture='sort')
        self.assertEqual(view('F')['shop']['shelf'][0],3)
        self.assertEqual(view('B')['earned'],12)
        with self.assertRaises(ValueError):command('F','整理',id=2,i=0,gesture='sort')

    def test_bagging_in_order(self):
        act('A','收银')
        self.clock.return_value+=8
        t=command('A','scan',gesture='barcode')['shop']['ticket']
        command('A','scan',slot=1,sku=2,gesture='barcode',token=t['token'])
        proof=dict(token=t['token'],method='cash',amount=206,change=94)
        with self.assertRaises(ValueError):command('A','pack',slot=1,sku=2,gesture='insert',**proof)
        command('A','pack',slot=0,sku=1,gesture='insert',**proof)
        with self.assertRaises(ValueError):command('A','pack',slot=0,sku=1,gesture='insert',**proof)
        with self.assertRaises(ValueError):command('A','收银',gesture='bag',**proof)
        self.assertEqual(view()['shop']['sales'],68)
        command('A','pack',slot=1,sku=2,gesture='insert',**proof)
        self.assertEqual(command('A','收银',gesture='bag',**proof)['shop']['sales'],274)

    def test_new_store(self):
        a=command('N','setup',i=1,x=3,z=1,r=0,theme=1)
        self.assertEqual(a['guest']['i'],1)
        self.assertEqual(a['shop']['stock'],[0]*6)
        with self.assertRaises(ValueError):command('N','supplier',i=0)
        with self.assertRaises(ValueError):command('N','buy',i=0,qty=1)
        command('N','buy',i=1,qty=5)
        self.assertEqual(view('N')['shop']['stock'][1],0)
        self.clock.return_value+=9
        self.assertEqual(view('N')['shop']['stock'][1],5)
        for i in range(2):
            self.clock.return_value+=7
            for action in ['receive','place']:command('N',action)
            command('N','stitch',kind=i+1)
            self.clock.return_value+=3
            command('N','裁剪')
        self.assertEqual(view('N')['shop']['level'],2)
        command('N','fixture',i=1)
        command('N','supplier',i=0)
        command('N','layout',items=[[3,-3,1,0,0]],theme=1,revision=0)
        self.assertEqual(view('N')['shop']['stock'][1],7)
        self.assertEqual(view('N')['shop']['trials']['2']['state'],'left')
        command('N','整理',id=2,i=1,gesture='sort')
        self.assertEqual(view('N')['shop']['stock'][1],8)
        for i in range(16):
            self.clock.return_value+=8
            command('N','skip')
        self.assertEqual(view('N')['guest']['n'],16)

    def test_two_sewing_stations(self):
        self.hire('裁剪')
        job=command('A','post',role='设计',pay=15)['team'][1]['id']
        command('C','accept',job=job)
        self.clock.return_value+=7
        command('B','receive')
        with self.assertRaises(ValueError):command('C','place')
        command('C','design',i=2,gesture='sew',design=dict(color='#873305',length=1,sleeve=1,trim=1,pattern=0))
        self.assertEqual(view()['shop']['repair']['stage'],'place')
        command('B','place')
        command('B','stitch',kind=1)
        self.clock.return_value+=3
        command('B','裁剪')
        self.assertEqual(view()['shop']['reviews'],1)
        self.assertEqual(view()['shop']['stock'][6],10)
        self.assertEqual([view(u)['earned'] for u in 'BC'],[20,15])

    def test_three_lines_once(self):
        self.clock.return_value+=65
        act('A','宣传')
        for _ in range(4):command('A','skip')
        self.clock.return_value+=24
        t=scan_all('A')
        self.assertEqual((t['scanned'],t['value'],t['tender']),(3,274,300))
        result=command('A','收银',amount=274,change=26,method='cash',gesture='bag',token=t['token'])
        quantities=result['shop']['shelf'].copy()
        for trial in result['shop']['trials'].values():
            if trial['state'] in ('trying','returning','left'):quantities[trial['i']]+=1
        self.assertEqual(quantities,[2,2,2,3,3,3])
        self.assertEqual(result['shop']['sold'],1)
        self.assertEqual(result['shop']['profit'],274-34-51-60)
        self.assertEqual(result['shop']['saleDetail']['total'],274)

    def test_pattern_label_and_reproduction(self):
        spec=dict(color='#226644',length=0,sleeve=1,trim=0,pattern=2,motif='01ffafee3300ab')
        command('A','design',i=2,name='玉兰',design=spec,gesture='sew')
        command('A','layout',items=[[0,3,1,0,6]],revision=0,theme=0)
        with self.assertRaises(ValueError):command('A','label',i=6,pos=[0,0],name='新款',value=60)
        with self.assertRaises(ValueError):command('A','label',i=6,name='<x>',value=60)
        command('A','label',i=6,name='玉兰初绽',value=66.6)
        command('A','reproduce',i=6,gesture='sew')
        self.assertEqual(view()['shop']['stock'][6],20)
        self.assertEqual(view()['shop']['price'][6],66.6)
        self.assertEqual(view()['shop']['designs'][6],dict(spec,kind=2,name='玉兰初绽'))

    def test_ticket_order(self):
        act('A','收银')
        self.clock.return_value+=10
        t=command('A','scan',gesture='barcode')['shop']['ticket']
        self.assertEqual(t['lines'],[[1,88],[2,118]])
        with self.assertRaises(ValueError):command('A','收银',amount=88,change=12,method='cash',gesture='bag',token=t['token'])
        with self.assertRaises(ValueError):command('A','scan',gesture='barcode',slot=1,sku=1,token=t['token'])
        req=dict(gesture='barcode',slot=1,sku=2,token=t['token'])
        self.assertEqual(command('A','scan',**req)['shop']['ticket']['value'],206)
        with self.assertRaises(ValueError):command('A','scan',**req)
        command('A','price',i=2,value=117)
        with self.assertRaises(ValueError):command('A','收银',amount=206,change=94,method='cash',gesture='bag',token=t['token'])
        self.assertEqual(view()['shop']['shelf'],[2,3,3,3,3,3])

    def test_design_worker(self):
        self.hire('设计')
        command('B','design',i=1,gesture='sew',design=dict(color='#ccbbaa',length=1,sleeve=0,trim=1,pattern=1))
        self.assertEqual(view('B')['earned'],20)
        self.assertEqual(view()['shop']['stock'][6],10)
        with self.assertRaises(ValueError):command('A','buy',i=6,qty=2)
        command('A','price',i=6,value=56.4)
        command('A','layout',items=[[0,3,1,0,6]],theme=0,revision=0)
        act('A','补货',i=6)
        self.assertEqual(view()['guest']['i'],6)
        self.assertEqual(view()['shop']['stock'][6],7)

    def test_payments(self):
        self.clock.return_value+=80
        act('A','宣传')
        for method in ('qr','cash','pos'):
            t=scan_all('A')
            self.assertEqual(t['method'],method)
            params=dict(token=t['token'],gesture='bag',method=method,amount=t['value'],change=max(0,t['tender']-t['value']))
            for bad in [dict(method='wrong'),dict(amount=1),dict(change=1)]:
                with self.assertRaises(ValueError):command('A','收银',**(params|bad))
            command('A','收银',**params)
            with self.assertRaises(ValueError):command('A','收银',**params)

    def test_stock_gestures(self):
        c=command('A','pickup',i=0)['shop']['cargo']
        command('A','补货',box=c['id'],i=0,left=c['left'],gesture='swipe')
        with self.assertRaises(ValueError):command('A','补货',box=c['id'],i=0,left=c['left'],gesture='bulk')
        self.assertIsNone(command('A','补货',box=c['id'],i=0,left=c['left']-1,gesture='bulk')['shop']['cargo'])

    def hire(self,r='收银',shift=False):
        job=act('A','post',role=r,pay=20,shift=shift)['own']['id']
        act('B','accept',job=job)
        return job
    def test_race(self):
        j=act('A','post',role='收银',pay=20)['own']['id']
        b=threading.Barrier(2)
        def take(u):
            b.wait()
            try:
                act(u,'accept',job=j)
                return 1
            except ValueError:
                return 0
        with concurrent.futures.ThreadPoolExecutor(2) as pool:
            self.assertEqual(sum(pool.map(take,'BC')),1)
        self.assertEqual(sum(bool(view(u)['work']) for u in 'BC'),1)
    def test_replay(self):
        j=self.hire()
        t=command('B','scan',gesture='barcode')['shop']['ticket']
        pack_all('B',t)
        p=dict(key='one',action='收银',at=0,day=1,n=0,value=68,job=j,pos=[.68,-2.5],method='qr',amount=68,change=0,token=t['token'],gesture='bag')
        with self.assertRaises(ValueError):game.request('B',dict(p,value=69))
        for _ in range(2):game.request('B',p)
        with self.assertRaises(ValueError):game.request('B',dict(p,value=69))
        self.assertEqual((view()['cash'],view('B')['cash'],view()['shop']['shelf'][0]),(928,900,2))
    def test_shift(self):
        self.hire(shift=True)
        self.assertEqual(view()['cash'],640)
        with self.assertRaises(ValueError):act('B','buy',i=1)
        with self.assertRaises(ValueError):act('A','收银')
        act('B','收银')
        self.clock.return_value+=7
        act('B','收银')
        act('B','leave')
        self.assertEqual((view()['cash'],view('B')['cash']),(1114,920))
    def test_timeout(self):
        self.hire()
        with patch('server.time.time',return_value=10181):
            self.assertEqual(view()['cash'],880)
            self.assertIsNone(view('B')['work'])
    def test_hours(self):
        with self.assertRaises(ValueError):command('A','hours',hours=[60,60])
        command('A','hours',hours=[1438,2])
        self.hire(shift=True)
        act('B','收银')
        self.clock.return_value+=4
        self.assertEqual(view()['shop']['bill']['rent'],0)
        self.assertEqual(view()['shop']['bill']['net'],68-34-20)
        self.assertEqual(view()['cash'],928)
        self.assertFalse(view('B')['work'])
        with self.assertRaises(ValueError):command('A','close')
        self.assertEqual(view()['cash'],928)
        self.assertEqual(command('A','open')['shop']['day'],2)
        self.assertEqual(view()['shop']['hours'],[1438,2])
        # Day 2+ charges normal ¥80 rent
        command('A','close')
        self.assertEqual(view()['shop']['bill']['rent'],80)
        self.assertEqual(view()['cash'],848)
    def test_cargo(self):
        self.hire('补货')
        c=command('B','pickup',i=0)['shop']['cargo']
        with self.assertRaises(ValueError):command('B','unseal',i=0,box=c['id'],gesture='cut',pos=[0,4])
        with self.assertRaises(ValueError):command('B','补货',i=0,box=c['id'],gesture='hang',left=3)
        command('B','unseal',i=0,box=c['id'],gesture='cut')
        command('B','补货',i=0,box=c['id'],gesture='hang',left=3)
        with self.assertRaises(ValueError):command('B','补货',i=0,box=c['id'],gesture='hang',left=3)
        self.assertEqual(view('B')['earned'],0)
        act('B','leave')
        self.assertEqual((view()['shop']['shelf'][0],view()['shop']['stock'][0]),(4,3))
    def test_tailor(self):
        with self.assertRaises(ValueError):command('A','receive')
        for k in range(4):
            self.clock.return_value+=7
            with self.assertRaises(ValueError):command('A','place')
            command('A','receive')
            command('A','place')
            with self.assertRaises(ValueError):command('A','stitch',kind=k)
            command('A','stitch',kind=(k+1)%4)
            with self.assertRaises(ValueError):command('A','裁剪')
            self.clock.return_value+=3
            self.assertEqual(command('A','裁剪')['shop']['sales'],55)
            with self.assertRaises(ValueError):command('A','裁剪')
            for _ in range(12):
                self.clock.return_value+=7
                command('A','skip')
            command('A','close')
            command('A','open')
    def test_physical_sale(self):
        with self.assertRaises(ValueError):command('A','收银')
        with self.assertRaises(ValueError):command('A','scan',pos=[0,4],gesture='barcode')
        t=command('A','scan',gesture='barcode')['shop']['ticket']
        self.clock.return_value+=151
        with self.assertRaises(ValueError):command('A','收银',token=t['token'],gesture='bag')
        self.assertEqual(view()['cash'],880)
    def test_extension_design(self):
        spec=dict(color='#aaff00',length=0,sleeve=2,trim=1,pattern=2)
        with self.assertRaises(ValueError):command('A','design',design=spec,i=0,gesture='sew',pos=[-3.65,-2.5])
        self.clock.return_value+=7
        with self.assertRaises(ValueError):command('A','receive',pos=[3.15,3.32])
        command('A','design',design=spec,i=0,gesture='sew')
        items=view()['shop']['layout']+[[3,3,6,0]]
        with self.assertRaises(ValueError):command('A','layout',revision=0,items=items,theme=0)
        command('A','expand',gesture='build')
        with self.assertRaises(ValueError):command('A','expand',gesture='build')
        d=command('A','layout',revision=1,items=items,theme=0)
        self.assertEqual(d['cash'],680)
        self.assertEqual(d['shop']['designs'][6],dict(spec,kind=0,name='原创 1',motif=''))
    def test_all(self):
        for role,kw in [('补货',dict(i=0)),('宣传',{}),('裁剪',dict(size=72))]:
            self.hire(role)
            act('B',role,**kw)
        self.assertEqual(view('B')['earned'],60)
        self.hire(shift=True)
        revenue=0
        for k in range(12):
            self.clock.return_value+=7
            for j in range(3):
                store=view()['shop']
                if store['shelf'][j]<=1 and store['stock'][j]:act('A','补货',i=j)
            revenue+=sum(view()['shop']['price'][i] for i in view()['guest']['basket'])
            act('B','收银')
        self.assertFalse(view('B')['work'])
        self.assertEqual(view('B')['earned'],300)
        self.assertEqual(act('A','close')['cash'],880+55-60-240+revenue)
        self.assertEqual(act('A','branch')['at'],1)
        command('A','setup',i=1,x=-3,z=1,r=0,theme=0)
        act('A','price',i=1,value=97)
        self.assertEqual(act('A','switch')['shop']['price'][1],88)
    def test_cancel(self):
        j=act('A','post',role='收银',pay=20)['own']['id']
        with self.assertRaises(ValueError):act('A','accept',job=j)
        self.assertEqual(act('A','cancel',job=j)['cash'],880)
        with self.assertRaises(ValueError):act('B','accept',job=j)
    def test_match(self):
        act('A','post',role='收银',pay=20,shift=True)
        act('C','post',role='裁剪',pay=12)
        with self.assertRaises(ValueError):act('B','match',role='不限',minPay=13,long=False)
        self.assertEqual(act('B','match',role='不限',minPay=12,long=False)['work']['role'],'裁剪')
        act('B','leave')
        self.assertEqual(act('B','match',role='收银',minPay=20,long=True)['work']['role'],'收银')
    def test_loss(self):
        act('A','price',i=0,value=999)
        # Day 1 is rent-free (net == 0 with zero sales), so Days 2-4 form the 3 consecutive loss days.
        for i in range(4):
            for k in range(12):
                self.clock.return_value+=7
                act('A','skip')
            act('A','close')
            act('A','open')
        self.assertEqual(view()['shop']['price'][0],68)

    def test_team(self):
        self.hire(shift=True)
        j=act('A','post',role='补货',pay=13)['team'][1]
        act('C','accept',job=j['id'])
        j=act('A','post',role='裁剪',pay=15)['team'][2]
        act('D','accept',job=j['id'])
        with self.assertRaises(ValueError):act('A','post',role='宣传',pay=10)
        with self.assertRaises(ValueError):act('C','收银')
        act('B','收银')
        act('C','补货',i=0)
        act('D','裁剪',size=72)
        self.assertEqual((view()['shop']['shelf'][0],view()['shop']['stock'][0]),(5,1))
        self.assertEqual([view(u)['earned'] for u in 'BCD'],[20,13,15])
        self.assertEqual(len(view()['team']),1)

    def test_rush(self):
        self.hire(shift=True)
        act('A','rush')
        act('B','收银')
        with self.assertRaises(ValueError):act('B','收银')
        self.clock.return_value+=90
        v=view()
        self.assertEqual(v['shop']['lost'],0)
        self.assertEqual(v['guest']['mood'],'angry')
        self.assertLess(v['shop']['satisfaction'],80)
        act('B','leave')
        self.assertEqual(view()['cash'],928)
        self.assertIsNone(view('B')['work'])

    def test_v11_promo_poster_pitch(self):
        d=command('A','poster',i=0)
        self.assertEqual(d['shop']['poster']['i'],0)
        self.assertEqual(d['shop']['boost'],6)
        d=act('A','宣传')
        self.assertGreater(d['shop']['promoUntil'],10000)
        self.assertEqual(d['shop']['boost'],16)
        self.hire('推销')
        command('B','推销',i=0)
        self.assertEqual(view('A')['shop']['pitchCount'],1)
        self.assertGreater(view('A')['shop']['pitchUntil'],10000)
        self.assertEqual(view('B')['earned'],20)

    def test_daily_order_kiosk(self):
        command('A','layout',items=[[0,-3,1,0],[1,3,1,0],[2,-3,-1.5,0],[8,3,-1.5,0]],theme=0,revision=0)
        command('A','close')
        command('A','open')
        command('A','scan',gesture='barcode')
        self.clock.return_value+=7
        s=view()['shop']
        self.assertFalse(s['dailyOrder']['done'])
        self.clock.return_value=s['selfLanes'][0]['finishAt']
        paid=view()['shop']
        self.assertTrue(paid['dailyOrder']['done'])
        self.assertEqual(paid['orderBook']['total'],1)

    def test_kiosk_bypasses_locked_ticket_and_closes_cleanly(self):
        items=[[0,-3,1,0],[1,3,1,0],[2,-3,-1.5,0],[8,3,-1.5,0]]
        command('A','layout',items=items,theme=0,revision=0)
        self.assertEqual(view()['shop']['selfLanes'],[])
        self.assertEqual(len(view()['queueStatus']),1)
        ticket=command('A','scan',gesture='barcode')['shop']['ticket']
        self.clock.return_value+=7
        d=view()
        lane=d['shop']['selfLanes'][0]
        self.assertEqual((d['guest']['n'],lane['n']),(0,1))
        self.assertEqual(len(d['queueStatus']),1)
        self.assertEqual(d['shop']['selfUsed'],0)
        self.assertTrue(d['inventoryAudit']['balanced'])
        self.clock.return_value=lane['finishAt']
        d=view()
        self.assertEqual(d['shop']['ticket'],ticket)
        self.assertEqual(d['shop']['selfDone'],[1])
        self.assertEqual(d['cash'],880+sum(price for _,price in lane['lines']))
        self.assertEqual(view()['cash'],d['cash'])
        self.assertEqual(d['inventoryAudit']['reserved'],0)
        self.assertTrue(d['inventoryAudit']['balanced'])
        pack_all('A',ticket)
        d=command('A','收银',token=ticket['token'],method='qr',amount=68,change=0,gesture='bag')
        self.assertEqual((d['guest']['n'],d['shop']['sold'],d['shop']['selfDone']),(2,2,[]))
        self.clock.return_value+=6
        self.assertTrue(view()['shop']['selfLanes'])
        closed=command('A','close')
        self.assertEqual(closed['shop']['selfLanes'],[])
        self.assertEqual(closed['shop']['bill']['sold'],2)
        self.assertEqual(closed['inventoryAudit']['reserved'],0)
        self.assertTrue(closed['inventoryAudit']['balanced'])
        self.assertEqual(command('A','open')['shop']['selfUsed'],0)

    def test_v11_equipment_and_story(self):
        for k in range(4):
            self.clock.return_value+=7
            command('A','receive');command('A','place')
            command('A','stitch',kind=(k+1)%4)
            self.clock.return_value+=3
            command('A','裁剪')
        self.assertEqual(view()['shop']['level'],3)
        items=[[6,-3,1,0,0],[7,3,1,0,1],[8,-3,-1.5,0],[9,3,-1.5,0],[10,-3,3.5,0]]
        command('A','layout',items=items,theme=0,revision=0)
        self.assertEqual(game.floor.capacity(view()['shop'],0),8)
        self.assertEqual(game.floor.capacity(view()['shop'],1),2)
        d=view()
        self.assertEqual(d['shop']['sold'],0)
        lane=d['shop']['selfLanes'][0]
        self.assertNotIn(lane['n'],d['queueStatus'])
        self.assertEqual(d['inventoryAudit']['reserved'],len(lane['lines']))
        self.assertTrue(d['inventoryAudit']['balanced'])
        self.clock.return_value=lane['finishAt']
        d=view()
        self.assertEqual(d['shop']['sold'],1)
        self.assertEqual(d['shop']['selfUsed'],1)
        with self.assertRaises(ValueError):command('A','self_checkout')
        g1=command('A','gacha')
        self.assertEqual(g1['shop']['gachaCount'],1)
        self.assertIsNotNone(g1['shop']['lastGacha'])
        st=command('A','story',chapter=0)
        self.assertIn(0,st['shop']['stories'])
        self.assertEqual(st['shop']['level'],4)
        with self.assertRaises(ValueError):command('A','story',chapter=0)

    def test_layout(self):
        items=view()['shop']['layout']
        items[0][1]=0
        with self.assertRaises(game.floor.GameError) as ctx:act('A','layout',items=items,theme=0,revision=0)
        self.assertEqual(ctx.exception.code,'E_LAYOUT_BLOCKED')
        items[0][1]=-3.5
        # Ch6.2: Locked 1F theme change rejected with E_IRREVERSIBLE
        with self.assertRaises(game.floor.GameError) as ctx2:act('A','layout',items=items,theme=1,revision=0)
        self.assertEqual(ctx2.exception.code,'E_IRREVERSIBLE')
        act('A','layout',items=items,theme=0,revision=0)
        with self.assertRaises(ValueError):act('A','layout',items=items,theme=0,revision=0)
        self.assertEqual(view()['shop']['revision'],1)

    def test_v12_migration_and_offline_clock(self):
        legacy=dict(day=4,setup=True,hours=[600,1140],started=10000,closed=False,
            price=[70,90,120,160],shelf=[3,2,1,4],stock=[5,4,3,6],
            designs=[None,None,None,dict(kind=0,color='#ff99aa',length=1,sleeve=1,trim=1,pattern=0,name='旧版原创',motif='')],
            suppliers=[0,1,2],owned=[3,1,2,1],layout=[[0,-3,1,0,3]],theme=2,expanded=False,revision=2)
        game.floor.migrate_store(legacy,10000)
        self.assertEqual(len(legacy['owned']),11)
        self.assertEqual(len(legacy['price']),7)
        self.assertEqual(legacy['designs'][6]['name'],'旧版原创')
        self.assertEqual(legacy['layout'][0][4],6)
        self.assertEqual(legacy['clockSpeed'],1)
        # Offline jump of 1 hour (3600s) must NOT close the store!
        self.clock.return_value+=3600
        d=view()
        self.assertFalse(d['shop']['closed'])
        self.assertLessEqual(d['shop']['clockElapsed'],5)
        # Pause clock -> zero elapsed progression; speed 4x & skip +60m work
        command('A','clock',speed=0)
        e0=view()['shop']['clockElapsed']
        self.clock.return_value+=3
        self.assertEqual(view()['shop']['clockElapsed'],e0)
        command('A','clock',speed=4)
        self.clock.return_value+=2
        self.assertGreaterEqual(view()['shop']['clockElapsed'],e0+7)
        d=command('A','clock',skip=60)
        self.assertGreaterEqual(d['shop']['clockElapsed'],e0+67)

    def test_v12_photo_tea_ambiance_showcase(self):
        # Ch6.2: Lighting adjustable freely; locked floor theme irreversible!
        d=command('A','ambiance',lightMode=2)
        self.assertEqual(d['shop']['lightMode'],2)
        with self.assertRaises(game.floor.GameError) as ctx:
            command('A','ambiance',theme=9)
        self.assertEqual(ctx.exception.code,'E_IRREVERSIBLE')
        d=command('A','showcase')
        self.assertEqual(d['cash'],28800)
        self.assertEqual(d['count'],3)
        self.assertEqual(d['shop']['level'],8)
        self.assertEqual(d['shop']['floors'],4)
        self.assertTrue(d['shop']['hasBasement'])
        self.assertEqual(d['shop']['scale'],2)
        self.assertTrue(d['shop']['expanded'])
        self.assertEqual(len(d['shop']['suppliers']),6)
        self.assertEqual(len(d['shop']['extUnlocked']),274)
        self.assertEqual(len(d['shop']['staff']),6)
        self.assertGreaterEqual(len(d['shop']['arrivals']),d['shop']['sold']+d['shop']['lost']+4)
        self.assertGreaterEqual(len(d['incomingInvites']),1)
        self.assertTrue(d['inventoryAudit']['balanced'])
        game.floor.validate(d['shop']['layout'],True,2)
        t=command('A','serve_tea',pos=[4.5,6.0])
        self.assertEqual(t['shop']['teaCount'],1)
        sd=command('A','service_desk',pos=[.68,-2.1])
        self.assertEqual(sd['shop']['serviceDeskCount'],1)

    def test_v13_multifloor_catalog200_fixtures60_staff_decor_show(self):
        self.assertEqual(len(game.catalog.CATALOG_200),280)
        self.assertEqual(len(game.catalog.FIXTURES_60),60)
        self.assertEqual(len(game.catalog.DECOR_THEMES),10)
        self.assertEqual(len(game.catalog.WHOLESALERS),15)
        self.assertEqual(len(game.catalog.FLOOR_ZONES),6)
        self.assertEqual(len(game.catalog.B1_STYLES),3)
        self.assertEqual(len(game.catalog.UPPER_STYLES),7)
        self.assertEqual(len(game.catalog.COOP_SERVICES),4)
        d=command('A','showcase')
        # Switch floors B1 -> 2 -> 3 -> 4 and test staff training & reassignment
        self.assertEqual(command('A','switch_floor',floor=0)['shop']['currentFloor'],0)
        self.assertEqual(command('A','switch_floor',floor=2)['shop']['currentFloor'],2)
        self.assertEqual(command('A','switch_floor',floor=3)['shop']['currentFloor'],3)
        self.assertEqual(command('A','switch_floor',floor=4)['shop']['currentFloor'],4)
        sid=d['shop']['staff'][0]['id']
        tr=command('A','train_staff',id=sid)['shop']['staff'][0]
        self.assertGreaterEqual(tr['xp'],0)
        self.assertEqual(command('A','assign_staff',id=sid,floor=3)['shop']['staff'][0]['floor'],3)
        # Hire extra staff & buy extended fixture #55 & order/price extended catalog #262 (Jewelry)
        self.assertEqual(len(command('A','hire_staff',role='stylist',floor=2)['shop']['staff']),7)
        self.assertEqual(command('A','buy_fixture_ext',k=55)['shop']['extOwned']['55'],3)
        self.assertGreater(command('A','buy_ext',id=262,qty=4)['shop']['extShelf']['262'],6)
        self.assertEqual(command('A','price_ext',id=262,value=188.5)['shop']['extPrice']['262'],188.5)
        # Claim commissions & trigger B1 event & switch 3 branches
        self.assertIn(3,command('A','claim_commission',id=3)['shop']['commissions'])
        self.clock.return_value+=30
        sh=command('A','b1_event',event='launch')['shop']
        self.assertEqual(sh['b1EventCount'],1)
        self.assertEqual(command('A','switch',to=2,requireCustodian=True)['at'],2)
        # Test fresh starter preset & progressive speed/scale upgrade
        st=command('A','starter')
        self.assertEqual((st['cash'],st['shop']['level'],st['shop']['floors']),(880,1,1))
        self.assertTrue(st['inventoryAudit']['balanced'])
        self.assertEqual(command('A','upgrade_speed')['speedLevel'],2)
        self.assertEqual(len(command('A','unlock_catalog',dept=1)['shop']['extUnlocked']),10)
        self.assertEqual(command('A','expand_scale')['shop']['scale'],1)

    def test_v20_8floors_nonrepeatable_styles_friends_and_crisis_sale(self):
        # 1. 8-floor B1 (3-of-1) + 1~7F (7 non-repeatable styles)
        d=command('A','showcase')
        # Cannot build a second basement!
        with self.assertRaises(ValueError):
            command('A','build_floor',styleId='b1_launch',confirmLock=True)
        # Cannot reuse an already chosen upper style (men_savile is on 2F)!
        with self.assertRaises(ValueError):
            command('A','build_floor',styleId='men_savile',confirmLock=True)
        # Must confirm irreversible lock!
        with self.assertRaises(ValueError):
            command('A','build_floor',styleId='jewelry_vault',confirmLock=False)
        # Build remaining 3 unique upper styles (5F jewelry_vault, 6F omni_minimal, 7F omni_guofeng -> total 8 floors!)
        for st_id, exp_fl in (('jewelry_vault',5),('omni_minimal',6),('omni_guofeng',7)):
            b=command('A','build_floor',styleId=st_id,confirmLock=True)['shop']
            self.assertIn(str(exp_fl),b['floorMeta'])
            self.assertTrue(b['floorMeta'][str(exp_fl)]['locked'])
            with self.assertRaises(ValueError):
                command('A','switch_floor',floor=exp_fl)
            with self.assertRaises(ValueError):
                command('A','skip_build',floor=exp_fl)
            game.time.time.return_value=b['floorMeta'][str(exp_fl)]['readyAt']+1
            self.assertEqual(command('A','switch_floor',floor=exp_fl)['shop']['currentFloor'],exp_fl)
        self.assertEqual(len(view()['shop']['floorMeta']),8)
        # 9th floor strictly blocked!
        with self.assertRaises(ValueError):
            command('A','build_floor',zone='women',blueprint=0,confirmLock=True)
        # 2. Invite-only friend co-op: Method 1 (ID -> Accept -> Invite 1-of-4 services -> One role per friend -> Reject/Accept -> Subsidy + Intimacy)
        b_view=view('B')
        c_view=view('C')
        # Non-friend invite strictly rejected!
        with self.assertRaises(ValueError):
            command('A','invite_friend',toUid='B',service='服务台服务',wage=30,duration=300)
        # Add B & C as friends via Player ID
        command('A','friend_request',pid=b_view['pid'])
        command('B','friend_accept',fromUid='A')
        command('A','friend_request',pid=c_view['pid'])
        command('C','friend_accept',fromUid='A')
        # Invite B for 服务台服务 and C for 推销宣传 in parallel!
        cash_before=view('A')['cash']
        inv_b=command('A','invite_friend',toUid='B',service='服务台服务',wage=30,duration=300)
        self.assertEqual(inv_b['cash'],cash_before-30)
        # Same friend B cannot hold two roles at once!
        with self.assertRaises(ValueError):
            command('A','invite_friend',toUid='B',service='理货',wage=25,duration=300)
        # Different friend C CAN be invited concurrently!
        command('A','invite_friend',toUid='C',service='推销宣传',wage=25,duration=300)
        # C rejects -> refunded to A!
        c_inc=view('C')['incomingInvites'][0]['id']
        command('C','reject_invite',inviteId=c_inc)
        self.assertEqual(view('A')['cash'],cash_before-30)
        # Unauthorized C cannot accept B's invite!
        b_inc=view('B')['incomingInvites'][0]
        with self.assertRaises(ValueError):
            command('C','accept_invite',inviteId=b_inc['id'])
        # B accepts -> cannot execute non-assigned service (理货/推销) -> completes 服务台服务 -> earns wage + subsidy & both gain intimacy!
        b_cash0=view('B')['cash']
        b_act=command('B','accept_invite',inviteId=b_inc['id'])
        self.assertEqual(b_act['activeInvite']['service'],'服务台服务')
        with self.assertRaises(ValueError):
            command('B','推销',i=0,pos=[0,0],job=b_inc['id'])
        b_done=command('B','service_desk',pos=[.68,-2.1],job=b_inc['id'])
        self.assertIsNone(b_done['activeInvite'])
        self.assertEqual(b_done['cash'],round(b_cash0+30+b_inc['subsidy'],1))
        self.assertEqual(b_done['friends'][0]['intimacy'],10)
        # Method 2: Specific invite link auto-friends D and joins on assigned service!
        view('D')
        lk_view=command('A','create_invite_link',service='理货',wage=20,duration=180)
        tok=lk_view['inviteLinks'][0]['token']
        d_joined=command('D','join_invite_link',token=tok)
        self.assertEqual(d_joined['activeInvite']['service'],'理货')
        command('D','leave_invite',inviteId=d_joined['activeInvite']['id'])
        # 3. Chain branch transfer state machine + Crisis irreversible branch sale!
        tf_res=command('A','transfer_stock',to=1,i=0,qty=4)
        tid=tf_res['transfers'][-1]['id']
        self.assertEqual(tf_res['transfers'][-1]['status'],'IN_TRANSIT')
        command('A','receive_transfer',transferId=tid)
        self.assertTrue(view('A')['inventoryAudit']['balanced'])
        with self.assertRaises(ValueError):
            command('A','sell_branch',idx=1,confirmIrreversible=False)
        cash_pre_sell=view('A')['cash']
        sold_view=command('A','sell_branch',idx=1,confirmIrreversible=True)
        self.assertGreater(sold_view['cash'],cash_pre_sell)
        self.assertIn(1,sold_view['soldBranches'])
        # Sold branch cannot be entered or sold again!
        with self.assertRaises(ValueError):
            command('A','switch',to=1,requireCustodian=True)
        with self.assertRaises(ValueError):
            command('A','sell_branch',idx=1,confirmIrreversible=True)

    def test_ch1_to_ch6_prd_overrides(self):
        # --- Ch1: Daily Platform Subsidy 5-Cap ---
        bv=view('B')
        command('A','friend_request',pid=bv['pid'])
        command('B','friend_accept',fromUid='A')
        sub_earned=0
        for round_idx in range(6):
            command('A','invite_friend',toUid='B',service='服务台服务',wage=20,duration=300)
            iid=view('B')['incomingInvites'][0]['id']
            command('B','accept_invite',inviteId=iid)
            b_before=view('B')['cash']
            self.clock.return_value+=12
            b_after=command('B','service_desk',pos=[.68,-2.1],job=iid)
            delta=round(b_after['cash']-b_before,1)
            if round_idx<5:
                self.assertGreater(delta,20)
                sub_earned+=1
            else:
                self.assertEqual(delta,20) # 6th time: platform subsidy capped at 0!
        self.assertEqual(sub_earned,5)
        self.assertEqual(view('B')['subsidyLeftToday'],0)

        # --- Ch5: Closing Guard blocked by active/pending invite + 7 Customer Segments ---
        self.assertIn(view('A')['guest']['segment'],{x['id'] for x in game.catalog.CUSTOMER_SEGMENTS})
        command('A','invite_friend',toUid='B',service='理货',wage=20,duration=300)
        with self.assertRaises(game.floor.GameError) as ctx_close:
            command('A','close')
        self.assertEqual(ctx_close.exception.code,'E_IN_TRANSIT')
        pending_id=view('A')['outgoingInvites'][0]['id']
        command('A','cancel_invite',inviteId=pending_id)

        # --- Ch4: Tag mismatch, High-Value Glass Cabinet, Warehouse Cap, Locked Price E_PRICE_EXPIRED ---
        # Showcase has full fixtures & floors for Ch4/Ch6 tests
        sh=command('A','showcase')
        # High-value jewelry (id=262) on non-glass hanging rack (fixture kind 13 -> RACK_ISLAND) -> E_HIGH_VALUE_UNLOCK
        with self.assertRaises(game.floor.GameError) as ctx_hv:
            command('A','place_floor',floor=2,items=[[13,-3.5,-1.5,0,262]],isExt=True)
        self.assertEqual(ctx_hv.exception.code,'E_HIGH_VALUE_UNLOCK')
        # High-value jewelry (id=262) on CABINET_JEWELRY_01 (fixture id 37 -> layout kind 39) -> OK!
        command('A','place_floor',floor=2,items=[[39,-3.5,-1.5,0,262]],isExt=True)
        # Pants (D19, id=52, tag='裤装') on SHELF_GRID (fixture id 25 -> layout kind 27, accept=['叠装','小件']) -> E_TAG_MISMATCH
        with self.assertRaises(game.floor.GameError) as ctx_tag:
            command('A','place_floor',floor=2,items=[[27,-3.5,-1.5,0,52]],isExt=True)
        self.assertEqual(ctx_tag.exception.code,'E_TAG_MISMATCH')

        # --- Ch4: Transfer State Machine (IN_TRANSIT -> E_IN_TRANSIT -> RECEIVED -> E_DUPLICATE + CANCELLED) ---
        t1=command('A','transfer_stock',to=1,i=0,qty=3,transitSec=10)['transfers'][-1]
        with self.assertRaises(game.floor.GameError) as ctx_tr1:
            command('A','receive_transfer',transferId=t1['id'])
        self.assertEqual(ctx_tr1.exception.code,'E_IN_TRANSIT')
        self.clock.return_value+=11
        command('A','receive_transfer',transferId=t1['id'])
        with self.assertRaises(game.floor.GameError) as ctx_tr2:
            command('A','receive_transfer',transferId=t1['id'])
        self.assertEqual(ctx_tr2.exception.code,'E_DUPLICATE')
        stock_pre=view('A')['shop']['stock'][0]
        t2=command('A','transfer_stock',to=1,i=0,qty=2)['transfers'][-1]
        self.assertEqual(view('A')['shop']['stock'][0],stock_pre-2)
        command('A','cancel_transfer',transferId=t2['id'])
        self.assertEqual(view('A')['shop']['stock'][0],stock_pre)

        # --- Ch5: Staff Daily Wages + Negative Cash Block + Clearance Liquidation + Fire Staff ---
        st_v=command('C','starter')
        command('C','hire_staff',role='cashier',floor=1) # -180 -> 700, dailyWage=80
        command('C','hire_staff',role='stylist',floor=1) # -200 -> 500, dailyWage=100
        # Spend down cash and settle so rent(80)+staffWage(180)=260 pushes cash negative!
        command('C','buy',i=0,qty=14) # -476 -> 24
        self.clock.return_value+=10
        v_closed=command('C','close')
        self.assertEqual(v_closed['shop']['bill']['staffWage'],180)
        self.assertLess(v_closed['cash'],0) # Negative cash allowed after daily settlement!
        command('C','open')
        with self.assertRaises(game.floor.GameError) as ctx_neg:
            command('C','buy',i=0,qty=1)
        self.assertEqual(ctx_neg.exception.code,'E_INSUFFICIENT_FUNDS')
        # Recover cash via clearance_liquidate!
        for _ in range(14):
            command('C','clearance_liquidate',i=0,qty=1)
        self.assertGreater(view('C')['cash'],0)
        self.assertTrue(view('C')['inventoryAudit']['balanced'])
        # Fire staff settles daily wage and removes staff
        st_id=view('C')['shop']['staff'][0]['id']
        cash_bf=view('C')['cash']
        v_fired=command('C','fire_staff',id=st_id)
        self.assertEqual(len(v_fired['shop']['staff']),1)
        self.assertEqual(v_fired['cash'],round(cash_bf-80,1))

        # --- Ch6: Exact f_* style IDs, preview_floor, T01-T05, max-1 zones, Global Shared Matrix & Unvisited Clock Frozen ---
        sh2=command('A','showcase')
        # Free preview does NOT debit cash or lock style!
        cash_p=sh2['cash']
        pv=command('A','preview_floor',styleId='f_jewel_versailles',template='T04',targetZone='jewelry')
        self.assertEqual(pv['cash'],cash_p)
        self.assertNotIn('f_jewel_versailles',pv['shop']['usedStyleIds'])
        # Confirm build with T04 + idempotent skip_build
        b5=command('A','build_floor',styleId='f_jewel_versailles',template='T04',confirmLock=True)
        self.assertEqual(b5['shop']['floorMeta']['5']['template'],'T04')
        # Constructing floor blocks staff hiring & entry
        with self.assertRaises(game.floor.GameError) as ctx_con:
            command('A','hire_staff',role='cashier',floor=5)
        self.assertEqual(ctx_con.exception.code,'E_IN_TRANSIT')
        sat_before_skip=view('A')['shop']['satisfaction']
        for _ in range(2):
            with self.assertRaises(ValueError):
                command('A','skip_build',floor=5)
        self.assertEqual(view('A')['shop']['satisfaction'],sat_before_skip)
        game.time.time.return_value=view()['shop']['floorMeta']['5']['readyAt']+1
        # Repeating used style raises E_STYLE_USED
        with self.assertRaises(game.floor.GameError) as ctx_dup_st:
            command('A','build_floor',styleId='f_jewel_versailles',confirmLock=True)
        self.assertEqual(ctx_dup_st.exception.code,'E_STYLE_USED')
        # Universal style binds targetZone cleanly
        b6=command('A','build_floor',styleId='f_general_liuli',template='T01',targetZone='women',confirmLock=True)
        self.assertEqual(b6['shop']['floorMeta']['6']['zone'],'women')
        # Global staff transfer between branches (no double occupancy)
        s0_cnt=len(view('A')['shop']['staff'])
        move_sid=view('A')['shop']['staff'][-1]['id']
        command('A','transfer_staff',id=move_sid,to=1)
        self.assertEqual(len(view('A')['shop']['staff']),s0_cnt-1)
        # Unvisited branch clock stays FROZEN while operating branch 0!
        self.clock.return_value+=3
        v_s0=view('A')
        self.assertGreater(v_s0['shop']['clockElapsed'],120)
        b1_sw=command('A','switch',to=1,requireCustodian=True)
        self.assertEqual(b1_sw['shop']['clockElapsed'],0) # Unvisited branch clock never advanced!
        # 5 Events: floor_promo works on any floor & non-stacking guard
        self.clock.return_value+=40
        ev_res=command('A','store_event',event='floor_promo')
        self.assertEqual(ev_res['shop']['b1EventType'],'floor_promo')
        with self.assertRaises(game.floor.GameError) as ctx_ev:
            command('A','store_event',event='coop_flash')
        self.assertEqual(ctx_ev.exception.code,'E_IN_TRANSIT')

    @patch.dict('os.environ', SHOP_AD_SECRET=TEST_KEY)
    @patch.dict(game.BALANCE, adCooldownSeconds=0)  # freeze customer simulation during inventory assertions
    def test_calibrated_ads_and_extended_story(self):
        def reward(action, tag):
            subject=view('D')['adSubject']
            reservation=command('D','reserve_ad',rewardAction=action)['adReservation']
            try:
                return command('D','settle_ad',reservationId=reservation['id'],receipt=issue(action,subject,self.clock.return_value,tag,reservationId=reservation['id']))
            except Exception:
                command('D','release_ad',reservationId=reservation['id'])
                raise
        def edit_db(fn):
            with game.closing(sqlite3.connect(game.DB)) as db, db:
                data=json.loads(db.execute('select data from state').fetchone()[0])
                fn(data)
                db.execute('update state set data=?',(json.dumps(data),))
        # CF-01: Single source of truth for BASE_SIX costs
        self.assertEqual([x['cost'] for x in game.catalog.BASE_SIX], game.COST)
        self.assertEqual(game.BALANCE['baseCosts'], game.COST)
        # Lv.1 Day 1 starter: disabled slots return E_AD_DISABLED, D2/MID slots return E_AD_STAGE
        st=command('D','starter')
        self.assertEqual(st['shop']['level'],1)
        for act_name in ('ad_airdrop_orders','ad_auto_tidy','ad_staff_boost','ad_design_bonus','ad_gacha','ad_rush_promo'):
            with self.assertRaises(game.floor.GameError) as ctx:
                reward(act_name,'rec_dis_'+act_name)
            self.assertEqual(ctx.exception.code,'E_AD_DISABLED')
        for act_name in ('ad_relief','ad_offline_double','ad_restock_size','ad_fabric','skip_build','ad_vip_visit'):
            with self.assertRaises(game.floor.GameError) as ctx:
                reward(act_name,'rec_stage_'+act_name)
            self.assertEqual(ctx.exception.code,'E_AD_STAGE')
        # Day 2 unlocks emergency size restock (1/day) & fabric (1 roll, 1/day) -> 5-ledger balanced!
        def bump_day2_empty(w):
            sh=w['users']['D']['shops'][0]
            sh['day']=2
            delta=sh['shelf'][0]
            sh['shelf'][0]=0;sh['ledgerIn'][0]-=delta
        edit_db(bump_day2_empty)
        r_size=reward('ad_restock_size','rec_size_1')
        self.assertEqual(r_size['shop']['shelf'][0],1)
        self.assertEqual(r_size['adRestockSizeLeftToday'],0)
        self.assertTrue(r_size['inventoryAudit']['balanced'])
        # Day 2 Lv.2 allows ad_fabric (+1 roll, 1/day), still blocks Day 3 VIP visit
        def bump_lv2(w):
            w['users']['D']['brandReviews']=2;w['users']['D']['brandLevel']=2;w['users']['D']['shops'][0]['level']=2
        edit_db(bump_lv2)
        # Cross-slot replay blocked
        with self.assertRaises(game.floor.GameError) as ctx_rep:
            reward('ad_fabric','rec_size_1')
        self.assertEqual(ctx_rep.exception.code,'E_REPLAY')
        fab_pre=view('D')['shop'].get('fabricRolls',0)
        r_fab=reward('ad_fabric','rec_fab_1')
        self.assertEqual(r_fab['shop']['fabricRolls'],fab_pre+1)
        self.assertEqual(r_fab['adFabricLeftToday'],0)
        with self.assertRaises(game.floor.GameError) as ctx_vip:
            reward('ad_vip_visit','rec_vip_d2')
        self.assertEqual(ctx_vip.exception.code,'E_AD_STAGE')
        # Day 3 unlocks VIP visit (Lv.2 -> ¥90 under Batch 2 cap)
        edit_db(lambda w: w['users']['D']['shops'][0].__setitem__('day',3))
        cash_pre=view('D')['cash']
        r_vip=reward('ad_vip_visit','rec_vip_lv2')
        self.assertEqual(r_vip['cash'],round(cash_pre+90,1))
        self.assertEqual(r_vip['brandReviews'],2)
        # Piecewise brand curve: Lv.1-4 = 2 reviews/lv, Lv.5+ = 3 reviews/lv
        self.assertEqual([game.brand_level_from_reviews(r) for r in (0,2,4,6,8,9,12)], [1,2,3,4,4,5,6])
        # Extended Chapters 6 & 7 work in flagship showcase once conditions are met
        command('E','showcase')
        with self.assertRaises(ValueError):
            command('E','story',chapter=5) # commissions is empty initially
        command('E','claim_commission',id=1)
        r_ch6=command('E','story',chapter=5)
        self.assertIn(5,r_ch6['shop']['stories'])
        command('E','claim_commission',id=3)
        edit_db(lambda w: w['users']['E']['shops'][0].__setitem__('totalSales',6500))
        r_ch7=command('E','story',chapter=6)
        self.assertIn(6,r_ch7['shop']['stories'])

    def test_ch1_promise_closure(self):
        def edit_db(fn):
            with game.closing(sqlite3.connect(game.DB)) as db, db:
                data=json.loads(db.execute('select data from state').fetchone()[0])
                fn(data)
                db.execute('update state set data=?',(json.dumps(data),))
        # 1) Route A: Day 1 choice A -> Day 2 3D tailoring locks kind=1 (改腰围) -> fulfills ch1 + unlocks Commission 0 (idempotent)
        command('CA','setup',i=0,x=-3,z=1,r=0,theme=0)
        self.clock.return_value=100.0
        edit_db(lambda w: w['users']['CA']['shops'][0].update(sold=1,cut=1,reviews=1))
        command('CA','story',chapter=0)
        command('CA','story_choice',chapter=0,side='a')
        command('CA','close')
        d2a=command('CA','open',day=1)
        self.assertEqual(d2a['shop']['ch1']['choice'],'a')
        self.assertEqual(d2a['shop']['ch1']['promiseDay'],2)
        self.assertEqual(d2a['shop']['ch1']['result'],'pending')
        self.clock.return_value=200.0
        pos_tailor=[-3.65,-2.5]
        command('CA','receive',pos=pos_tailor)
        command('CA','place',pos=pos_tailor)
        # Wrong repair kind rejected when Ch1 Route A is active on Day 2
        with self.assertRaises(ValueError):
            command('CA','stitch',pos=pos_tailor,kind=2)
        command('CA','stitch',pos=pos_tailor,kind=1)
        self.clock.return_value=210.0
        cash_before=view('CA')['cash']
        done_a=command('CA','裁剪',pos=pos_tailor)
        self.assertEqual(done_a['cash'],round(cash_before+55,1))
        self.assertEqual(done_a['shop']['ch1']['result'],'success')
        self.assertEqual(done_a['shop']['ch1']['completedSource'],'alter')
        # Commission 0 now claimable once, idempotent on second attempt
        c0=command('CA','claim_commission',id=0)
        self.assertIn(0,c0['shop']['commissions'])
        self.assertEqual(c0['cash'],round(done_a['cash']+260,1))
        with self.assertRaises(ValueError):
            command('CA','claim_commission',id=0)

        # 2) Route B auto-default on Day 1 settle (no choice bonus), strict M-size>=2 validation, and missed on Day 2 close
        command('CB','setup',i=0,x=-3,z=1,r=0,theme=0)
        self.clock.return_value=300.0
        edit_db(lambda w: w['users']['CB']['shops'][0].update(sold=1,cut=1,reviews=1,fabricRolls=0))
        command('CB','story',chapter=0)
        # Settle Day 1 without picking A/B -> auto-defaults to Route B with autoDefault=True and NO exclusive choice bonus (fabricRolls & vipPoints unchanged)
        vip_before=view('CB')['shop'].get('vipPoints',0)
        closed_b=command('CB','close')
        self.assertEqual(closed_b['shop']['storyChoices']['0'],'b')
        self.assertTrue(closed_b['shop']['ch1']['autoDefault'])
        self.assertEqual(closed_b['shop']['fabricRolls'],0)
        self.assertEqual(closed_b['shop'].get('vipPoints',0),vip_before)
        self.assertIn('常规备货',closed_b['shop']['nextRegular']['note'])
        d2b=command('CB','open',day=1)
        g0=d2b['guest']
        self.assertEqual(g0['reservationId'],'CH1_LIN_B')
        self.assertEqual(g0['basket'],[0,0])
        self.assertEqual(g0['size'],'M')
        def pay_proof(tk):
            return dict(method=tk['method'],amount=tk['value'],change=round(tk['tender']-tk['value'],1) if tk['method']=='cash' else 0)
        # When M size < 2 (shelf=2 -> S:0,M:1,L:1), checkout fallback must NOT mark Route B as success
        edit_db(lambda w: w['users']['CB']['shops'][0].update(shelf=[2,0,0,0,0,0],sizes={'0':{'S':0,'M':1,'L':1}}))
        g_short=view('CB')['guest']
        self.assertTrue(g_short['sizeShortage'])
        self.clock.return_value=400.0
        tk1=command('CB','scan',n=0,slot=0,sku=0,gesture='barcode',batch=True)['shop']['ticket']
        pf1=pay_proof(tk1)
        command('CB','pack',n=0,slot=0,sku=0,gesture='insert',batch=True,token=tk1['token'],**pf1)
        after_short=command('CB','收银',n=0,gesture='bag',token=tk1['token'],**pf1)
        self.assertEqual(after_short['shop']['ch1']['result'],'pending')
        # Closing Day 2 without fulfilling softly marks missed, preserves base chapter reward, and leaves Commission 0 completable via natural women's wear sale
        cash_before_missed=view('CB')['cash']
        missed_b=command('CB','close')
        self.assertEqual(missed_b['shop']['ch1']['result'],'missed')
        self.assertGreaterEqual(missed_b['cash'],cash_before_missed-100) # base ¥120 never clawed back
        self._edit_db(lambda w: w['users']['CB']['shops'][0].update(extUnlocked=[6],sold=2))
        c0_nat=command('CB','claim_commission',id=0)
        self.assertIn(0,c0_nat['shop']['commissions'])

        # 3) Route B strict success when M >= 2 (shelf=6 -> M=2) + downgrade switch check
        command('CC','setup',i=0,x=-3,z=1,r=0,theme=0)
        self.clock.return_value=500.0
        edit_db(lambda w: w['users']['CC']['shops'][0].update(sold=1,cut=1,reviews=1))
        command('CC','story',chapter=0)
        command('CC','story_choice',chapter=0,side='b')
        command('CC','close')
        command('CC','open',day=1)
        edit_db(lambda w: w['users']['CC']['shops'][0].update(shelf=[6,0,0,0,0,0],sizes={'0':{'S':2,'M':2,'L':2}}))
        self.clock.return_value=600.0
        tk2=command('CC','scan',n=0,slot=0,sku=0,gesture='barcode',batch=True)['shop']['ticket']
        pf2=pay_proof(tk2)
        command('CC','pack',n=0,slot=0,sku=0,gesture='insert',batch=True,token=tk2['token'],**pf2)
        ok_b=command('CC','收银',n=0,gesture='bag',token=tk2['token'],**pf2)
        self.assertEqual(ok_b['shop']['ch1']['result'],'success')
        self.assertEqual(ok_b['shop']['ch1']['completedSource'],'sale')
        # Prior natural claim idempotency: claiming Commission 0 cannot repeat after ch1 success
        c0_b=command('CC','claim_commission',id=0)
        self.assertIn(0,c0_b['shop']['commissions'])
        with self.assertRaises(ValueError):
            command('CC','claim_commission',id=0)
        # Downgrade switch disables Ch1 promise cleanly
        old_flag=game.BALANCE.get('ch1PromiseEnabled',True)
        try:
            game.BALANCE['ch1PromiseEnabled']=False
            command('CD','setup',i=0,x=-3,z=1,r=0,theme=0)
            edit_db(lambda w: w['users']['CD']['shops'][0].update(sold=1,cut=1,reviews=1))
            command('CD','story',chapter=0)
            command('CD','story_choice',chapter=0,side='a')
            self.assertNotIn('ch1',view('CD')['shop'])
        finally:
            game.BALANCE['ch1PromiseEnabled']=old_flag

    def _edit_db(self, fn):
        with game.closing(sqlite3.connect(game.DB)) as db, db:
            data=json.loads(db.execute('select data from state').fetchone()[0])
            fn(data)
            db.execute('update state set data=?',(json.dumps(data),))

    def test_b0_old_save_compatibility(self):
        # 1) Brand-new save: no ch1 field, storyChoices empty, story_ready unchanged
        v_new=view('OS1')
        self.assertNotIn('ch1',v_new['shop'])
        self.assertEqual(v_new['shop']['stories'],[])
        self.assertEqual(v_new['shop'].get('storyChoices',{}),{})

        # 2) Legacy save: Ch1 done & choice A already locked BEFORE ch1 dict existed -> settle must NOT overwrite choice or inject autoDefault
        command('OS2','setup',i=0,x=-3,z=1,r=0,theme=0)
        self._edit_db(lambda w: w['users']['OS2']['shops'][0].update(stories=[0],storyChoices={'0':'a'}))
        self._edit_db(lambda w: w['users']['OS2']['shops'][0].pop('ch1',None))
        self.clock.return_value=700.0
        closed_os2=command('OS2','close')
        self.assertEqual(closed_os2['shop']['storyChoices']['0'],'a')
        self.assertNotIn('ch1',closed_os2['shop'])

        # 3) Legacy save: Ch1 done & Commission 0 already claimed -> duplicate claim rejected, cash unchanged even if ch1 succeeds
        command('OS3','setup',i=0,x=-3,z=1,r=0,theme=0)
        self._edit_db(lambda w: w['users']['OS3']['shops'][0].update(stories=[0],commissions=[0],ch1=dict(choice='a',autoDefault=False,promiseDay=1,result='success',completedSource='alter',completedDay=1)))
        cash_before=view('OS3')['cash']
        with self.assertRaises(ValueError):
            command('OS3','claim_commission',id=0)
        self.assertEqual(view('OS3')['cash'],cash_before)

        # 4) Legacy save: Chapters 0..6 already completed -> stories array intact, re-claim rejected, no duplicate reward
        command('OS4','setup',i=0,x=-3,z=1,r=0,theme=0)
        self._edit_db(lambda w: w['users']['OS4']['shops'][0].update(stories=[0,1,2,3,4,5,6],storyChoices={str(k):'a' for k in range(7)}))
        cash_os4=view('OS4')['cash']
        for ch in range(7):
            with self.assertRaises(ValueError):
                command('OS4','story',chapter=ch)
        self.assertEqual(view('OS4')['shop']['stories'],[0,1,2,3,4,5,6])
        self.assertEqual(view('OS4')['cash'],cash_os4)

    def test_b0_molan_and_telemetry_boundaries(self):
        # 1) Mo Lan (+¥45 budget-only) boundary verification across order types
        command('ML','setup',i=0,x=-3,z=1,r=0,theme=0)
        # Before Lv.3 / Ch2 / 2F: Mo Lan locked even at n=2
        with game.closing(sqlite3.connect(game.DB)) as db:
            w=json.loads(db.execute('select data from state').fetchone()[0])
        sh=w['users']['ML']['shops'][0]
        g_locked=game.visitor(sh,100.0,n=2)
        self.assertFalse(g_locked['mysteryGuest'])
        self.assertEqual(g_locked['mysteryBonus'],0)
        # Unlock via Ch2 completion (1 in stories): n=2 -> mysteryGuest=True (+45 budget ONLY); n=1 -> False (0)
        self._edit_db(lambda d: d['users']['ML']['shops'][0].update(stories=[0,1],shelf=[6,0,0,0,0,0],price=[68,88,118,142,168,208]))
        with game.closing(sqlite3.connect(game.DB)) as db:
            w2=json.loads(db.execute('select data from state').fetchone()[0])
        sh2=w2['users']['ML']['shops'][0]
        g_non=game.visitor(sh2,100.0,n=1)
        self.assertFalse(g_non['mysteryGuest'])
        self.assertEqual(g_non['mysteryBonus'],0)
        g_ml=game.visitor(sh2,100.0,n=2)
        self.assertTrue(g_ml['mysteryGuest'])
        self.assertEqual(g_ml['mysteryBonus'],45)
        # Normal guest (n=1, n%5!=2) gets NO mystery bonus in cash or saleDetail
        self._edit_db(lambda d: d['users']['ML']['shops'][0].update(arrivals=[0,0,0,0]))
        self.clock.return_value=120.0
        command('ML','skip',n=0)
        self.assertEqual(view('ML')['guest']['n'],1)
        cash_n1=view('ML')['cash']
        tk1=command('ML','scan',n=1,slot=0,sku=0,gesture='barcode',batch=True)['shop']['ticket']
        pf1=dict(method=tk1['method'],amount=tk1['value'],change=round(tk1['tender']-tk1['value'],1) if tk1['method']=='cash' else 0)
        command('ML','pack',n=1,slot=0,sku=0,gesture='insert',batch=True,token=tk1['token'],**pf1)
        after_n1=command('ML','收银',n=1,gesture='bag',token=tk1['token'],**pf1)
        self.assertEqual(round(after_n1['cash']-cash_n1,1),round(tk1['value'],1))
        self.assertNotIn('神秘鉴赏',after_n1['shop']['saleDetail']['extras'])
        # Mo Lan herself (n=2, n%5==2) adds realized +¥45 '神秘鉴赏' ONLY on her own order; adCashToday unaffected
        self.assertEqual(view('ML')['guest']['n'],2)
        self.assertTrue(view('ML')['guest']['mysteryGuest'])
        cash0=view('ML')['cash']
        tk=command('ML','scan',n=2,slot=0,sku=0,gesture='barcode',batch=True)['shop']['ticket']
        pf=dict(method=tk['method'],amount=tk['value'],change=round(tk['tender']-tk['value'],1) if tk['method']=='cash' else 0)
        command('ML','pack',n=2,slot=0,sku=0,gesture='insert',batch=True,token=tk['token'],**pf)
        after_ml=command('ML','收银',n=2,gesture='bag',token=tk['token'],**pf)
        self.assertEqual(after_ml['shop']['saleDetail']['extras'].get('神秘鉴赏'),45)
        self.assertEqual(round(after_ml['cash']-cash0,1),round(tk['value']+45,1))
        self.assertEqual(after_ml.get('adCashToday',0),0)
        # Refund uses actual selling price * 0.8 (no mystery_bonus inflation)
        self._edit_db(lambda d: d['users']['ML']['shops'][0].update(afterSales=dict(sku=0,size='M',swapTo='L',price=68,guest='墨兰')))
        c_pre_ref=view('ML')['cash']
        after_ref=command('ML','resolve_after_sales',mode='refund')
        self.assertEqual(round(c_pre_ref-after_ref['cash'],1),round(68*0.8,1))
        # Original design order at n=7 (7%5==2) also gets budget +45 without altering deterministic n%5==2 rule
        self._edit_db(lambda d: (d['users']['ML']['shops'][0]['designs'].append(dict(name='春日真丝',kind=0,color='#d77d68')),
                                 d['users']['ML']['shops'][0]['shelf'].append(4),
                                 d['users']['ML']['shops'][0]['stock'].append(0),
                                 d['users']['ML']['shops'][0]['price'].append(120),
                                 d['users']['ML']['shops'][0]['ledgerIn'].append(4),
                                 d['users']['ML']['shops'][0]['ledgerSold'].append(0),
                                 d['users']['ML']['shops'][0].update(day=2)))
        with game.closing(sqlite3.connect(game.DB)) as db:
            w3=json.loads(db.execute('select data from state').fetchone()[0])
        g_cross=game.visitor(w3['users']['ML']['shops'][0],200.0,n=7)
        self.assertTrue(g_cross['mysteryGuest'])
        self.assertEqual(g_cross['mysteryBonus'],45)

        # 2) Telemetry verification: all 7 server state events recorded in telemetry_daily + idempotent on duplicate rejection
        with game.closing(sqlite3.connect(game.DB)) as db:
            db.execute('DELETE FROM telemetry_daily')
            db.commit()
        # Trigger ch1_choice_a + ch1_success_a + comm0_claim (and duplicate story_choice rejected without extra count)
        command('TM1','setup',i=0,x=-3,z=1,r=0,theme=0)
        self.clock.return_value=300.0
        self._edit_db(lambda d: d['users']['TM1']['shops'][0].update(sold=1,cut=1,reviews=1))
        command('TM1','story',chapter=0)
        command('TM1','story_choice',chapter=0,side='a')
        with self.assertRaises(ValueError):
            command('TM1','story_choice',chapter=0,side='b')
        command('TM1','close')
        command('TM1','open',day=1)
        self.clock.return_value=400.0
        pos_t=[-3.65,-2.5]
        command('TM1','receive',pos=pos_t)
        command('TM1','place',pos=pos_t)
        command('TM1','stitch',kind=1,pos=pos_t)
        self.clock.return_value=410.0
        command('TM1','裁剪',pos=pos_t)
        command('TM1','claim_commission',id=0)
        with self.assertRaises(ValueError):
            command('TM1','claim_commission',id=0)
        # Trigger ch1_auto_default + ch1_missed
        command('TM2','setup',i=0,x=-3,z=1,r=0,theme=0)
        self._edit_db(lambda d: d['users']['TM2']['shops'][0].update(sold=1,cut=1,reviews=1))
        command('TM2','story',chapter=0)
        command('TM2','close')
        command('TM2','open',day=1)
        command('TM2','close')
        # Trigger ch1_choice_b + ch1_success_b
        command('TM3','setup',i=0,x=-3,z=1,r=0,theme=0)
        self._edit_db(lambda d: d['users']['TM3']['shops'][0].update(sold=1,cut=1,reviews=1))
        command('TM3','story',chapter=0)
        command('TM3','story_choice',chapter=0,side='b')
        command('TM3','close')
        command('TM3','open',day=1)
        self._edit_db(lambda d: d['users']['TM3']['shops'][0].update(shelf=[6,0,0,0,0,0],sizes={'0':{'S':2,'M':2,'L':2}}))
        self.clock.return_value=500.0
        tk_b=command('TM3','scan',n=0,slot=0,sku=0,gesture='barcode',batch=True)['shop']['ticket']
        pf_b=dict(method=tk_b['method'],amount=tk_b['value'],change=round(tk_b['tender']-tk_b['value'],1) if tk_b['method']=='cash' else 0)
        command('TM3','pack',n=0,slot=0,sku=0,gesture='insert',batch=True,token=tk_b['token'],**pf_b)
        command('TM3','收银',n=0,gesture='bag',token=tk_b['token'],**pf_b)
        with game.closing(sqlite3.connect(game.DB)) as db:
            counts={r[0]:r[1] for r in db.execute('SELECT event, SUM(count) FROM telemetry_daily GROUP BY event').fetchall()}
        for ev in ('ch1_choice_a','ch1_choice_b','ch1_auto_default','ch1_success_a','ch1_success_b','ch1_missed','comm0_claim'):
            self.assertEqual(counts.get(ev),1,f'telemetry event {ev} expected 1, got {counts}')
        # Verify heirloom_from_story HTTP allowlist (202 on JWL08, 400 on invalid JWL99, 400 on unknown event)
        import os, http.client, threading
        old_diag=os.environ.get('SHOP_DIAGNOSTICS')
        os.environ['SHOP_DIAGNOSTICS']='1'
        srv=game.BoutiqueHTTPServer(('127.0.0.1',0),game.Handler)
        port=srv.server_address[1]
        th=threading.Thread(target=srv.serve_forever,daemon=True)
        th.start()
        try:
            def post_ev(payload):
                c=http.client.HTTPConnection('127.0.0.1',port,timeout=3)
                body=json.dumps(payload).encode()
                c.request('POST','/api/events',body,{'Content-Type':'application/json','Origin':f'http://127.0.0.1:{port}'})
                resp=c.getresponse(); resp.read(); st=resp.status; c.close(); return st
            self.assertEqual(post_ev({'event':'heirloom_from_story','host':'web','action':'JWL08'}),202)
            self.assertEqual(post_ev({'event':'heirloom_from_story','host':'web','action':'JWL99'}),400)
            self.assertEqual(post_ev({'event':'unknown_story_evt','host':'web'}),400)
        finally:
            srv.shutdown(); srv.server_close()
            with game.state_lock:
                game._close_cache_locked()
            if old_diag is None: os.environ.pop('SHOP_DIAGNOSTICS',None)
            else: os.environ['SHOP_DIAGNOSTICS']=old_diag

if __name__=='__main__':unittest.main()
