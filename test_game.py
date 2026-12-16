import unittest, tempfile, uuid, concurrent.futures, threading
from unittest.mock import patch
import server as game

def view(u='A'):
    return game.request(u,None)

def command(u,a,**kw):
    d=view(u)
    g=d['guest']
    s=d['shop']
    pos=game.atelier.point(s,a,kw.get('i',0))[0]
    return game.request(u,dict(dict(key=uuid.uuid4().hex,action=a,at=d['at'],day=s['day'],pos=pos,
        n=g['n'],value=s['price'][g['i']],job=(d['work'] or {}).get('id')),**kw))

def act(u,a,**kw):
    if a=='裁剪':
        now=game.time.time
        now.return_value+=7
        command(u,'talk')
        command(u,'receive')
        command(u,'place')
        command(u,'stitch',kind=view(u)['shop']['day']%4)
        now.return_value+=3
    if a=='收银':
        t=command(u,'scan',gesture='barcode')['shop']['ticket']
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
        for u in 'ABC':view(u)
    def test_payments(self):
        self.clock.return_value+=80
        act('A','宣传')
        for method in ('qr','cash','pos'):
            t=command('A','scan',gesture='barcode')['shop']['ticket']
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
        self.assertEqual((view()['cash'],view('B')['cash']),(996,920))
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
        self.assertEqual(view()['shop']['bill']['net'],68-34-20-80)
        self.assertEqual(view()['cash'],848)
        self.assertFalse(view('B')['work'])
        with self.assertRaises(ValueError):command('A','close')
        self.assertEqual(view()['cash'],848)
        self.assertEqual(command('A','open')['shop']['day'],2)
        self.assertEqual(view()['shop']['hours'],[1438,2])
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
        with self.assertRaises(ValueError):command('A','talk')
        for k in range(4):
            self.clock.return_value+=7
            command('A','talk')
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
        self.clock.return_value+=46
        with self.assertRaises(ValueError):command('A','收银',token=t['token'],gesture='bag')
        self.assertEqual(view()['cash'],880)
    def test_extension_design(self):
        spec=dict(color='#aaff00',length=0,sleeve=2,trim=1,pattern=2)
        command('A','design',design=spec,i=0,gesture='sew')
        items=view()['shop']['layout']+[[3,3,6,0]]
        with self.assertRaises(ValueError):command('A','layout',revision=0,items=items,theme=0)
        command('A','expand',gesture='build')
        with self.assertRaises(ValueError):command('A','expand',gesture='build')
        d=command('A','layout',revision=1,items=items,theme=0)
        self.assertEqual(d['cash'],520)
        self.assertEqual(d['shop']['designs'][0],spec)
    def test_all(self):
        for role,kw in [('补货',dict(i=0)),('宣传',{}),('裁剪',dict(size=72))]:
            self.hire(role)
            act('B',role,**kw)
        self.assertEqual(view('B')['earned'],60)
        self.hire(shift=True)
        for k in range(12):
            self.clock.return_value+=7
            if k in (9,10,11):act('A','补货',i=k-9)
            act('B','收银')
        self.assertFalse(view('B')['work'])
        self.assertEqual(view('B')['earned'],300)
        self.assertEqual(act('A','close')['cash'],1651)
        self.assertEqual(act('A','branch')['at'],1)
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
        for i in range(3):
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
        self.assertEqual(view()['shop']['lost'],11)
        self.assertEqual(view()['cash'],928)
        self.assertIsNone(view('B')['work'])

    def test_layout(self):
        items=view()['shop']['layout']
        items[0][1]=0
        with self.assertRaises(ValueError):act('A','layout',items=items,theme=1,revision=0)
        items[0][1]=-3.5
        act('A','layout',items=items,theme=1,revision=0)
        with self.assertRaises(ValueError):act('A','layout',items=items,theme=0,revision=0)
        self.assertEqual(view()['shop']['theme'],1)

if __name__=='__main__':unittest.main()
