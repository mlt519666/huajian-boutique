import os, unittest
from unittest.mock import patch
import server as game
from verify_ad_forgery import world, claim, NOW, TEST_KEY

class BatchFour(unittest.TestCase):
    def setUp(self):
        self.state=world()
        self.me=self.state['users']['owner']
        self.me['guideSeen']=True

    def call(self,a=None,now=NOW,**args):
        return game.run(self.state,'owner',dict(action=a,at=0,day=1,job=None,**args) if a else None,now)

    def start(self):
        with patch.dict(os.environ,SHOP_AD_SECRET=TEST_KEY):
            view=claim(self.state,'ad_flagship_trial')
        self.me=self.state['users']['owner']
        self.assertEqual(view['flagshipTrial']['expiresAt'],NOW+600)
        return self.me['shops'][0]

    def test_paused_offline_timeout_once(self):
        trial=self.start()
        trial.update(clockSpeed=0,profit=500)
        self.assertTrue(self.call(now=NOW+599)['flagshipTrial'])
        result=self.call(now=NOW+900)
        self.assertIsNone(result['flagshipTrial'])
        self.assertTrue(result['flagshipTrialDone']['automatic'])
        self.assertEqual(result['cash'],980)
        self.assertEqual(self.call(now=NOW+901)['cash'],980)

    def test_expiry_preempts_checkout(self):
        trial=self.start()
        trial['ticket']=dict(n=0,day=1,expires=NOW+800,lines=[[0,68]])
        result=self.call('pack',now=NOW+600)
        self.assertIsNone(result['shop'].get('ticket'))
        self.assertIsNone(result['flagshipTrial'])
        with self.assertRaises(ValueError):self.call('close',now=NOW+601,trialStartedAt=NOW)
        self.assertFalse(result['shop']['closed'])

    def test_no_trial_checkin_and_close(self):
        self.start()
        with self.assertRaises(ValueError):self.call('daily_checkin')
        self.assertIsNone(self.call('close')['flagshipTrial'])
        self.assertFalse(self.me['shops'][0]['closed'])

    def test_legacy_timeout(self):
        self.start()
        self.me['flagshipTrial'].pop('expiresAt')
        self.assertIsNone(self.call(now=NOW+600)['flagshipTrial'])

    def test_week_of_stamps(self):
        for i in range(7):
            now=NOW+i*86400
            result=self.call('daily_checkin',now)
            self.assertEqual(result['checkin']['count'],i+1)
            with self.assertRaises(ValueError):self.call('daily_checkin',now)
        self.assertEqual(result['cash'],880+sum(game.CHECKIN_CASH))
        self.assertEqual(self.call('daily_checkin',NOW+7*86400)['checkin']['count'],1)
        self.assertEqual(self.call('daily_checkin',NOW+9*86400)['checkin']['count'],1)
        self.assertEqual(game.calendar_day(57600),game.calendar_day(57599)+1)

    def test_rush_and_week(self):
        self.call('close')
        s=self.call('open')['shop']
        before=s.get('fabricRolls',0)
        game.record_paid_item(s,0)
        game.record_paid_item(s,0)
        self.assertEqual(s['fabricRolls'],before+1)
        s['dailyOrder']['done']=False
        s['clockElapsed']=180
        game.record_paid_item(s,0)
        self.assertEqual(s['fabricRolls'],before+1)
        t=next(k*604800 for k in range(6) if game.weekly_style(k*604800)['sku']==0)
        self.assertEqual(game.visitor(s,t,n=0)['styleBonus'],12)
        self.assertEqual(game.visitor(s,t+604800,n=0)['styleBonus'],0)

    def test_returning_profile(self):
        s=self.me['shops'][0]
        ids=[game.guest_profile(s,i) for i in range(8)]
        self.assertEqual(len(set(ids)),8)
        game.remember_sale(s,4,0)
        self.call('close')
        self.assertEqual(self.call('open')['guest']['profile'],ids[4])

    def test_ch1_ab_lin_wanqing_revisit(self):
        for side, expected_sku, expected_event in [('a', 2, 'EVENT_LIN_GALLERY_DINNER'), ('b', 0, 'EVENT_LIN_COLLEAGUE_GROUP')]:
            st=world()
            sh=st['users']['owner']['shops'][0]
            sh.update(sold=1,cut=1)
            game.run(st,'owner',dict(action='story',chapter=0,at=0,day=1,job=None),NOW)
            after=game.run(st,'owner',dict(action='story_choice',chapter=0,side=side,at=0,day=1,job=None),NOW)
            rel=after['shop']['npcRelations']['lin_wanqing']
            self.assertEqual(rel['service_choice'],side)
            self.assertEqual(rel['target_sku'],expected_sku)
            self.assertEqual(rel['next_event'],expected_event)
            self.assertEqual(after['shop']['nextRegular']['sku'],expected_sku)
            self.assertIn('林婉清',after['shop']['nextRegular']['note'])
            game.run(st,'owner',dict(action='close',at=0,day=1,job=None),NOW)
            day2=game.run(st,'owner',dict(action='open',at=0,day=1,job=None),NOW+10)
            self.assertEqual(day2['shop']['regular']['sku'],expected_sku)
            self.assertIn('林婉清',day2['shop']['last'])
            self.assertIn('lin_wanqing',day2['shop']['npcRelations'])

    def test_tutorial_instant_delivery_and_post_tutorial_timer(self):
        st=world()
        # Day 1 active tutorial (guideSeen=False, guideCompleted=False, tutorial=True): instant delivery into stock
        res=game.run(st,'owner',dict(action='buy',i=0,qty=3,tutorial=True,at=0,day=1,job=None,pos=[.68,-1.96]),NOW)
        self.assertEqual(res['shop']['orders'],[])
        self.assertEqual(res['shop']['stock'][0],3)
        self.assertTrue(res['inventoryAudit']['balanced'])
        # After tutorial finishes (mark_guide_seen), normal 8-second timer resumes even if tutorial=True is sent
        game.run(st,'owner',dict(action='mark_guide_seen',completed=True,at=0,day=1,job=None),NOW+1)
        res2=game.run(st,'owner',dict(action='buy',i=0,qty=2,tutorial=True,at=0,day=1,job=None,pos=[.68,-1.96]),NOW+2)
        self.assertEqual(len(res2['shop']['orders']),1)
        self.assertEqual(res2['shop']['orders'][0]['at'],NOW+10)
        self.assertEqual(res2['shop']['stock'][0],3)

    def test_multi_item_batch_checkout(self):
        st=world('showcase')
        t=NOW+40
        g=game.run(st,'owner',None,t)['guest']
        # Force a 3-item basket on the head guest
        sh=st['users']['owner']['shops'][0]
        sold_before=sh['sold']
        shelf_before=sh['shelf'][0]
        self.assertGreaterEqual(shelf_before,3)
        sh['price'][0]=68
        with patch.object(game,'visitor',return_value=dict(g,n=g['n'],i=0,ok=True,basket=[0,0,0],reservedOnly=False)):
            scanned=game.run(st,'owner',dict(action='scan',slot=0,sku=0,batch=True,gesture='barcode',n=g['n'],value=68,at=0,day=1,job=None,pos=[.68,-2.5]),t)
            tk=scanned['shop']['ticket']
            self.assertEqual(tk['scanned'],3)
            self.assertEqual(tk['value'],204)
            chg=round(tk['tender']-tk['value'],1) if tk['method']=='cash' else 0
            proof=dict(token=tk['token'],method=tk['method'],amount=tk['value'],change=chg,n=g['n'],value=68,at=0,day=1,job=None,pos=[.68,-2.5])
            packed=game.run(st,'owner',dict(action='pack',slot=0,sku=0,batch=True,gesture='insert',**proof),t+1)
            self.assertEqual(packed['shop']['ticket']['packed'],3)
            done=game.run(st,'owner',dict(action='收银',gesture='bag',**proof),t+2)
            self.assertIsNone(done['shop']['ticket'])
            self.assertEqual(done['shop']['sold'],sold_before+1)
            self.assertEqual(done['shop']['shelf'][0],shelf_before-3)
            self.assertTrue(done['inventoryAudit']['balanced'])

if __name__=='__main__':unittest.main()
