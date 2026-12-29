import json
import unittest
import tempfile
import uuid
from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy
from contextlib import contextmanager

@contextmanager
def close_game_cache():
    try:yield
    finally:
        with game.state_lock:game._close_cache_locked()

from unittest.mock import patch

import server as game
from ad_test_fixture import issue, TEST_KEY


class ReservationTests(unittest.TestCase):
    def setUp(self):
        self.env = patch.dict('os.environ', SHOP_AD_SECRET=TEST_KEY)
        self.env.start()
        self.addCleanup(self.env.stop)
        self.now = 10000
        self.world = dict(users={}, jobs=[])
        game.run(self.world, 'owner', dict(action='starter'), self.now)
        self.user = self.world['users']['owner']
        self.user['cash'] = 20
        self.shop = self.user['shops'][0]
        self.shop['day'] = 3

    def cmd(self, action, **fields):
        candidate = deepcopy(self.world)
        result = game.run(candidate, 'owner', dict(action=action, **fields), self.now)
        self.world = candidate
        self.user = self.world['users']['owner']
        self.shop = self.user['shops'][0]
        return result

    def reserve(self, action='ad_relief', **fields):
        return self.cmd('reserve_ad', rewardAction=action, **fields)['adReservation']

    def settle(self, r):
        return self.cmd('settle_ad', reservationId=r['id'], receipt=issue(r['action'], self.user['adSubject'], self.now,reservationId=r['id']))

    def test_reserved_budget_and_duplicate_settlement(self):
        r = self.reserve()
        view = self.cmd('ad_reservation_status', reservationId=r['id'])
        self.assertEqual(view['adBudget']['globalLeft'], 7)
        self.assertEqual(view['adBudget']['cashLeft'], 75)
        with self.assertRaises(game.floor.GameError):
            self.reserve()
        result = self.settle(r)
        self.assertEqual(result['cash'], 105)
        self.assertEqual(result['adBudget']['globalLeft'], 7)
        self.assertEqual(self.settle(r)['cash'], 105)

    def test_cancel_expire_and_reload(self):
        r = self.reserve()
        self.world = json.loads(json.dumps(self.world))
        view = self.cmd('release_ad', reservationId=r['id'])
        self.assertEqual(view['adBudget']['cashLeft'], 160)
        self.assertEqual(view['adBudget']['globalLeft'], 8)
        r = self.reserve()
        self.now += 601
        view = self.cmd('ad_reservation_status', reservationId=r['id'])
        self.assertEqual(view['adReservation']['state'], 'expired')
        self.assertEqual(view['adBudget']['cashLeft'], 160)
        with self.assertRaises(game.floor.GameError):
            self.settle(r)

    def test_play_result_bound_to_reservation(self):
        first = self.reserve()
        proof = issue(first['action'], self.user['adSubject'], self.now, reservationId=first['id'])
        self.cmd('release_ad', reservationId=first['id'])
        second = self.reserve()
        with self.assertRaises(game.floor.GameError) as error:
            self.cmd('settle_ad', reservationId=second['id'], receipt=proof)
        self.assertEqual(error.exception.code, 'E_AD_SCOPE')
        self.assertEqual(self.user['cash'], 20)

    def test_cross_midnight_charges_original_day(self):
        self.now = 86390
        r = self.reserve()
        self.now = 86410
        result = self.settle(r)
        self.assertEqual(result['cash'], 105)
        self.assertEqual(result['adBudget']['cashLeft'], 160)
        self.assertEqual(self.user['adDays']['1970-01-01']['cash'], 85)
        self.assertEqual(result['adBudget']['globalLeft'], 8)

    def test_disabled_and_short_offline_rejected_before_play(self):
        with self.assertRaises(game.floor.GameError):
            self.reserve('ad_gacha')
        self.user['offlinePending'] = dict(amount=24, minutes=2, at=self.now)
        with self.assertRaises(game.floor.GameError) as error:
            self.reserve('ad_offline_double')
        self.assertEqual(error.exception.code, 'E_AD_OFFLINE')
        self.shop['repair']=dict(stage='place')
        with self.assertRaises(game.floor.GameError) as error:
            self.reserve()
        self.assertEqual(error.exception.code, 'E_IN_TRANSIT')

    def test_target_lock_and_build_cancel(self):
        meta = self.shop['floorMeta'].setdefault('2', dict(label='2F', readyAt=self.now+120))
        deadline = meta['readyAt']
        r = self.reserve('skip_build', floor=2)
        self.now += 90
        self.cmd('ad_reservation_status', reservationId=r['id'])
        self.assertEqual(self.shop['floorMeta']['2']['readyAt']-self.now, 120)
        self.now+=30
        game.run(self.world,'visitor',None,self.now)
        self.assertEqual(self.shop['floorMeta']['2']['readyAt']-self.now,120)
        with self.assertRaises(game.floor.GameError):
            self.cmd('starter')
        self.cmd('release_ad', reservationId=r['id'])
        self.assertEqual(self.shop['floorMeta']['2']['readyAt'], deadline)

    def test_vip_does_not_grant_growth_or_satisfaction(self):
        self.user['brandReviews'] = 4
        r = self.reserve('ad_vip_visit')
        before = deepcopy(self.shop)
        result = self.settle(r)
        self.assertEqual(result['brandReviews'], 4)
        self.assertEqual(result['shop'].get('vipPoints', 0), before.get('vipPoints', 0))
        self.assertEqual(result['cash'], 110)

    def test_locked_cash_survives_business_income(self):
        r = self.reserve()
        self.user['cash'] = 1000
        self.assertEqual(self.settle(r)['cash'], 1085)

    def test_reserved_resource_awards(self):
        baseline = deepcopy(self.world)
        for action in ('ad_fabric', 'ad_restock_size', 'skip_build', 'ad_offline_double'):
            with self.subTest(action=action):
                self.world = deepcopy(baseline)
                self.user = self.world['users']['owner']
                self.shop = self.user['shops'][0]
                self.user['brandReviews'] = 2
                self.shop['ledgerIn'][0] -= self.shop['shelf'][0]
                self.shop['shelf'][0] = 0
                self.shop['floorMeta']['2'] = dict(label='2F', readyAt=self.now+120)
                self.user['offlinePending'] = dict(amount=100, minutes=30, at=self.now)
                before_fabric = self.shop.get('fabricRolls', 0)
                r = self.reserve(action, **({'floor': 2} if action == 'skip_build' else {}))
                result = self.settle(r)
                self.assertEqual(result['adBudget']['globalLeft'], 7)
                if action == 'ad_fabric':self.assertEqual(self.shop['fabricRolls'], before_fabric+1)
                if action == 'ad_restock_size':
                    self.assertEqual(self.shop['shelf'][0], 1)
                    self.assertTrue(result['inventoryAudit']['balanced'])
                if action == 'skip_build':self.assertEqual(self.shop['floorMeta']['2']['readyAt'], self.now)
                if action == 'ad_offline_double':
                    self.assertEqual(result['cash'], 220)
                    self.assertIsNone(self.user['offlinePending'])

    def test_offline_no_repeated_minimum(self):
        self.user['lastActiveAt'] = self.now
        self.now += 120
        view = game.run(self.world, 'owner', None, self.now)
        self.assertEqual(view['offlinePending']['amount'], 24)
        game.run(self.world, 'owner', dict(action='claim_offline', job=None, at=0, day=3), self.now)
        self.now += 120
        view = game.run(self.world, 'owner', None, self.now)
        self.assertEqual(view['offlinePending']['amount'], 24)
        self.assertEqual(game.run(self.world, 'owner', None, self.now+5)['offlinePending']['amount'], 24)

    def test_zero_cash_no_stock_tailoring_path(self):
        self.user['cash'] = 0
        self.shop.update(stock=[0]*6, shelf=[0]*6, ledgerIn=[0]*6, ledgerSold=[0]*6, clientAt=self.now)
        for action in ('receive', 'place', 'stitch', '裁剪'):
            if action == '裁剪':self.now += 3
            position = game.atelier.point(self.shop, action, 0)[0]
            self.cmd(action, at=0, day=3, job=None, pos=position, kind=3)
        self.assertEqual(self.user['cash'], 55)
        self.assertEqual(game.ad_budget(self.user, self.now, 3)['globalLeft'], 8)

    def test_trial_and_daily_bonus_both_orders(self):
        for first in ('ad_flagship_trial', 'ad_daily_bonus'):
            self.world = dict(users={}, jobs=[])
            game.run(self.world, 'owner', dict(action='starter'), self.now)
            self.user = self.world['users']['owner']
            self.user.update(guideSeen=True,guideCompleted=True)
            self.shop = self.user['shops'][0]
            self.shop.update(closed=True, bill=dict(sales=2000))
            actions = [first, 'ad_daily_bonus' if first == 'ad_flagship_trial' else 'ad_flagship_trial']
            for action in actions:
                r = self.reserve(action)
                result = self.settle(r)
                if action == 'ad_flagship_trial':
                    self.cmd('finish_flagship_trial', at=0, day=1, job=None)
                    self.shop.update(closed=True, bill=dict(sales=2000))
                self.now += 61
            self.assertEqual(self.user['cash'], 1090)
            self.assertEqual(game.ad_budget(self.user, self.now, 1)['cashLeft'], 50)
            self.assertEqual(game.ad_budget(self.user, self.now, 1)['globalLeft'], 6)

    def test_real_sqlite_concurrent_reserve_and_settle(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(game, 'DB', tmp+'/save.sqlite'), patch.object(game, '_serving', True), close_game_cache():
            game.init()
            import sqlite3
            with game.closing(sqlite3.connect(game.DB)) as db, db:
                db.execute('UPDATE state SET data=?', (json.dumps(self.world),))
            def submit(action, **fields):
                return json.loads(game.request('owner', dict(action=action, key=uuid.uuid4().hex, **fields), _as_json=True))
            def reserve():
                try:
                    return submit('reserve_ad', rewardAction='ad_relief')['adReservation']
                except game.floor.GameError as error:
                    return error.code
            with ThreadPoolExecutor(max_workers=2) as pool:
                results = list(pool.map(lambda _: reserve(), range(2)))
            winners = [r for r in results if isinstance(r, dict)]
            self.assertEqual(len(winners), 1)
            self.assertIn('E_AD_PENDING', results)
            r = winners[0]
            with game.closing(sqlite3.connect(game.DB)) as db:
                stored = json.loads(db.execute('SELECT data FROM state').fetchone()[0])
            original = stored['users']['owner']['adReservations'][r['id']]
            replay = json.loads(game.request('owner', dict(action='reserve_ad', rewardAction='ad_relief', key=original['requestKey']), _as_json=True))
            self.assertEqual(replay['adReservation']['id'], r['id'])
            self.assertEqual(replay['adBudget']['globalLeft'], 7)
            receipt = issue(r['action'], self.user['adSubject'], game.time.time(),reservationId=r['id'])
            with ThreadPoolExecutor(max_workers=2) as pool:
                views = list(pool.map(lambda _: submit('settle_ad', reservationId=r['id'], receipt=receipt), range(2)))
            self.assertEqual([v['cash'] for v in views], [105, 105])
            self.assertEqual(views[-1]['adBudget']['globalLeft'], 7)


if __name__ == '__main__':
    unittest.main()
