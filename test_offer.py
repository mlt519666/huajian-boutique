"""Inventory and checkout boundaries for hand-delivered recommendations."""
import unittest
from unittest.mock import patch
from copy import deepcopy
import server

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

    def test_care(self):
        self.cmd('showcase')
        s=self.world['users']['host']['shops'][0]
        s['satisfaction']=72
        a=dict(mode='tea',floor=1,employee='st6')
        with self.assertRaises(ValueError):self.cmd('推销',**dict(a,employee='st2'))
        self.assertEqual(self.cmd('推销',**a)['shop']['satisfaction'],75)
        with self.assertRaises(ValueError):self.cmd('推销',**a)
        self.assertEqual(self.cmd('推销',mode='desk',floor=1,employee='st5')['shop']['satisfaction'],77)
