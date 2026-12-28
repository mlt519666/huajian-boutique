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
        self.assertEqual(result['cash'],1150)
        self.assertEqual(self.call(now=NOW+901)['cash'],1150)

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

if __name__=='__main__':unittest.main()
