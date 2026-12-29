"""Inventory and checkout boundaries for hand-delivered recommendations."""
import unittest
from unittest.mock import patch
from copy import deepcopy
import server
from ad_test_fixture import TEST_KEY, issue

class OfferTest(unittest.TestCase):
    def setUp(self):
        self.world={'users':{},'jobs':[]}
        self.now=1000
        self.cmd('starter')
        self.item=dict(i=0,slot=0,ext=False)

    def cmd(self,action,**args):
        state=deepcopy(self.world)
        result=server.run(state,'host',dict(dict(action=action,at=0,day=1,job=None,pos=[.05,-1.98]),**args),self.now)
        self.world=state
        return result

    def sample(self):
        return self.cmd('推销',**self.item,mode='sample',pos=[-3,1.8])['offerResult']['token']

    def offer(self,token,roll,target=0):
        with patch('server.secrets.randbelow',return_value=roll):
            return self.cmd('推销',**self.item,mode='offer',sample=token,target=target,point=[0,-2])

    def test_reject_retry_skip(self):
        token=self.sample()
        before=self.world['users']['host']['shops'][0]['shelf'][0]
        refusal=self.offer(token,9999)
        self.assertFalse(refusal['offerResult']['accepted'])
        self.assertEqual(refusal['shop']['shelf'][0],before)
        with self.assertRaises(ValueError):self.offer(token,0)
        self.now+=3
        ok=self.offer(token,0)
        self.assertEqual(ok['shop']['shelf'][0],before-1)
        self.assertEqual(refusal['cash'],ok['cash'])
        with self.assertRaises(ValueError):self.offer(token,0)
        skipped=self.cmd('skip',n=0)
        self.assertEqual(skipped['shop']['shelf'][0],before)
        self.assertTrue(skipped['inventoryAudit']['balanced'])

    def test_final_stock(self):
        s=self.world['users']['host']['shops'][0]
        s['shelf'][0]=1;s['ledgerIn'][0]=1
        self.checkout(68)

    def test_checkout(self):
        self.checkout(136)

    def checkout(self,total):
        offer=self.offer(self.sample(),0)
        ticket=self.cmd('scan',n=0,value=68,gesture='barcode',slot=0,sku=0)['shop']['ticket']
        self.assertEqual(ticket['value'],total)
        receipt=dict(n=0,value=68,token=ticket['token'],method=ticket['method'],amount=total,change=0)
        self.cmd('pack',**receipt,gesture='insert',slot=0,sku=0)
        sale=self.cmd('收银',**receipt,gesture='bag')
        self.assertEqual(sale['cash'],offer['cash']+total)
        self.assertTrue(sale['inventoryAudit']['balanced'])
        self.assertEqual(sale['shop']['offers'],{})
        with self.assertRaises(ValueError):self.cmd('收银',**receipt,gesture='bag')

    def test_accessory_close(self):
        s=self.cmd('showcase')['shop']
        slot=next(j for j,x in enumerate(s['layout']) if x[0]==39)
        self.item=dict(slot=slot,i=262,ext=True)
        token=self.cmd('推销',**self.item,mode='sample',pos=[4.5,8])['offerResult']['token']
        self.assertEqual(self.offer(token,0,-1)['shop']['extShelf']['262'],5)
        self.assertEqual(self.cmd('close')['shop']['extShelf']['262'],6)

    def test_guided_checkout(self):
        shop=self.world['users']['host']['shops'][0]
        shop['staff']=[dict(id='guide',role='stylist',level=1,xp=0,floor=1)]
        guide=dict(self.item,mode='guide',employee='guide',target=0,floor=1)
        with self.assertRaises(ValueError):self.cmd('推销',**dict(guide,floor=2))
        with patch.object(server.secrets,'randbelow',return_value=0):
            held=self.cmd('推销',**guide)
        self.assertEqual(held['shop']['offers']['0']['seller'],'guide')
        ticket=self.cmd('scan',n=0,value=68,gesture='barcode',slot=0,sku=0)['shop']['ticket']
        receipt=dict(n=0,value=68,token=ticket['token'],method=ticket['method'],amount=ticket['value'],change=0)
        self.cmd('pack',**receipt,gesture='insert',slot=0,sku=0)
        sale=self.cmd('收银',**receipt,gesture='bag')
        self.assertEqual(sale['cash'],held['cash']+136)
        self.assertEqual(sale['shop']['staff'][0]['paidSales'],68)
        self.assertTrue(sale['inventoryAudit']['balanced'])

    def test_rack_specific_restock(self):
        self.cmd('showcase')
        self.cmd('assign_staff',id='st4',floor=1)
        s=self.world['users']['host']['shops'][0]
        for k in [0,1]:
            s['stock'][k]+=s['shelf'][k]
            s['shelf'][k]=0
        slot=next(j for j,a in enumerate(s['layout']) if server.floor.sku(a)==1)
        duty=dict(kind='restock',employee='st4',floor=1,sku=1,slot=slot)
        for invalid in [dict(slot=-1),dict(sku=0),dict(sku=True)]:
            with self.assertRaises(ValueError):
                self.cmd('staff_duty',**dict(duty,**invalid))
        result=self.cmd('staff_duty',**duty)
        self.assertEqual(result['shop']['shelf'][0],0)
        self.assertGreater(result['shop']['shelf'][1],0)
        self.assertTrue(result['inventoryAudit']['balanced'])

    def test_care(self):
        self.cmd('showcase')
        s=self.world['users']['host']['shops'][0]
        s['satisfaction']=72
        a=dict(mode='tea',floor=1,employee='st6')
        with self.assertRaises(ValueError):self.cmd('推销',**dict(a,employee='st2'))
        self.assertEqual(self.cmd('推销',**a)['shop']['satisfaction'],75)
        with self.assertRaises(ValueError):self.cmd('推销',**a)
        self.assertEqual(self.cmd('推销',mode='desk',floor=1,employee='st5')['shop']['satisfaction'],77)

    def test_staff_duties_and_boutique_details(self):
        self.cmd('showcase')
        # Verify visitor S/M/L size and jewelry case unlock bonus
        base_g=self.cmd('unlock_case')['guest']
        self.assertIn(base_g['size'],('S','M','L'))
        self.assertGreater(self.world['users']['host']['shops'][0]['caseUnlockedUntil'],self.now)
        # Move merchandiser st4 to 1F via real action, then auto-tidy and auto-restock
        self.cmd('assign_staff',id='st4',floor=1)
        s=self.world['users']['host']['shops'][0]
        s['shelf'][0]-=2;s['stock'][0]+=2
        tidied=self.cmd('staff_duty',kind='tidy',employee='st4',floor=1)
        self.assertEqual(tidied['shop']['trials']['2']['state'],'tidied')
        self.assertTrue(tidied['inventoryAudit']['balanced'])
        self.now+=20
        restocked=self.cmd('staff_duty',kind='restock',employee='st4',floor=1)
        self.assertGreater(restocked['shop']['staff'][3]['restocked'],0)
        self.assertTrue(restocked['inventoryAudit']['balanced'])
        # Tailor autonomous alteration revenue
        cash_before=restocked['cash']
        tailored=self.cmd('staff_duty',kind='tailor',employee='st3',floor=1)
        self.assertGreater(tailored['cash'],cash_before)
        self.assertGreater(tailored['shop']['staff'][2]['paidSales'],0)
        with self.assertRaises(ValueError):
            self.cmd('staff_duty',kind='tailor',employee='st3',floor=1)
        # Outfit pairing upsell (+¥12 pairBonus) + Cashier relief checkout
        s=self.world['users']['host']['shops'][0]
        head_n=tailored['guest']['n']
        s['arrivals'][head_n]=self.now-40
        slot_acc=next(j for j,x in enumerate(s['layout']) if x[0]==39)
        with patch.object(server.secrets,'randbelow',return_value=0):
            paired=self.cmd('推销',mode='guide',employee='st2',floor=1,i=262,slot=slot_acc,ext=True,target=head_n)
        self.assertTrue(paired['offerResult']['paired'])
        self.assertEqual(paired['shop']['offers'][str(head_n)]['pairBonus'],12)
        cash_pre=paired['cash']
        rung=self.cmd('staff_duty',kind='cashier',employee='st1',floor=1)
        self.assertGreater(rung['cash'],cash_pre)
        self.assertGreater(rung['shop']['staff'][0]['paidSales'],0)
        self.assertGreater(rung['shop']['staff'][1]['paidSales'],0)
        self.assertTrue(rung['inventoryAudit']['balanced'])

    @patch.dict('os.environ', SHOP_AD_SECRET=TEST_KEY)
    def test_sizes_after_sales_coop_perm_and_ad_relief(self):
        def reward(tag):
            subject=self.world['users']['host']['adSubject']
            day=self.world['users']['host']['shops'][0]['day']
            return self.cmd('ad_relief',day=day,receipt=issue('ad_relief',subject,self.now,tag))
        res=self.cmd('showcase')
        # Real persisted S/M/L sizes sum exactly to shelf count
        sizes0=res['shop']['sizes']['0']
        self.assertEqual(sum(sizes0.values()),res['shop']['shelf'][0])
        # After-sales exchange (+¥15, +4 sat, +25 VIP pts, balanced inventory)
        cash0=res['cash']
        ex=self.cmd('resolve_after_sales',mode='exchange')
        self.assertEqual(ex['cash'],cash0+15)
        self.assertIsNone(ex['shop']['afterSales'])
        self.assertTrue(ex['inventoryAudit']['balanced'])
        # After-sales refund returns garment to stock while staying 5-account balanced
        self.world['users']['host']['shops'][0]['afterSales']=dict(id='as2',sku=0,size='M',swapTo='L',kind='exchange',price=68,guest='周小姐')
        stock0=self.world['users']['host']['shops'][0]['stock'][0]
        rf=self.cmd('resolve_after_sales',mode='refund')
        self.assertEqual(rf['shop']['stock'][0],stock0+1)
        self.assertTrue(rf['inventoryAudit']['balanced'])
        # Co-op decor permission toggle
        t1=self.cmd('toggle_coop_decor')
        self.assertTrue(t1['coopDecorAllowed'])
        t2=self.cmd('toggle_coop_decor')
        self.assertFalse(t2['coopDecorAllowed'])
        # Emergency ad relief (D1 blocked by E_AD_STAGE; D2+ only when cash < 100, anti-replay, 2/day cap)
        self.world['users']['host']['cash']=40
        with self.assertRaises(server.floor.GameError) as stg:
            reward('rcpt_d1')
        self.assertEqual(stg.exception.code,'E_AD_STAGE')
        self.world['users']['host']['shops'][0]['day']=2
        self.world['users']['host']['cash']=500
        with self.assertRaises(ValueError):
            reward('rcpt_rich')
        self.world['users']['host']['cash']=40
        r1=reward('rcpt_001')
        self.assertEqual(r1['cash'],125)
        self.world['users']['host']['cash']=40
        with self.assertRaises(ValueError):
            reward('rcpt_001')
        with self.assertRaises(server.floor.GameError) as cd:
            reward('rcpt_002')
        self.assertEqual(cd.exception.code,'E_AD_WAIT')
        self.world['users']['host']['adLastBySlot']['ad_relief']-=1800
        self.world['users']['host']['lastAdAt']-=1800
        self.assertEqual(reward('rcpt_002')['adReliefLeftToday'],0)
