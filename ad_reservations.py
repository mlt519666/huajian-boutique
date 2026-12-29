"""Durable reward reservations, called inside the existing state transaction."""
from copy import deepcopy
import time
import uuid

TTL = 300


def day(now):
    return time.strftime('%Y-%m-%d', time.gmtime(now))


def account_day(g, user, stamp):
    days = user.setdefault('adDays', {})
    if stamp not in days:
        days[stamp] = dict(cash=user.get('adCashToday', 0) if user.get('adCashDay') == stamp else 0,
                           counts={a: user.get('ad'+k+'CountToday', 0) if user.get('ad'+k+'Day') == stamp else 0
                                   for a, k in g.AD_ACTIONS.items()})
    return days[stamp]


def maintenance(user, now):
    """Restore the original deadline on release, pause only the reserved building."""
    for r in user.get('adReservations', {}).values():
        if r['state'] == 'reserved' and now >= r['expiresAt']:
            r['state'] = 'expired'
        if r['action'] == 'skip_build' and r['state'] in ('reserved', 'released', 'expired'):
            shop = user['shops'][r['at']]
            meta = shop.get('floorMeta', {}).get(str(r['floor']))
            if meta and not r.get('deadlineRestored'):
                meta['readyAt'] = r['readyAt'] + (now-r['createdAt'] if r['state'] == 'reserved' else 0)

        if r['state'] in ('released','expired'):r['deadlineRestored']=True

def active(user):
    return next((r for r in user.get('adReservations', {}).values() if r['state'] == 'reserved'), None)


def public(r):
    result = {k: r[k] for k in ('id', 'action', 'state', 'cash', 'createdAt', 'expiresAt', 'day')}
    if 'summary' in r:result['summary'] = r['summary']
    return result


def attach_response(world, uid, packet, result):
    """The existing request cache returns snapshots on retries. Preserve reservation identity."""
    if not packet or packet.get('action') not in ('reserve_ad', 'release_ad', 'settle_ad', 'ad_reservation_status'):
        return
    records = world['users'][uid].get('adReservations', {})
    r = records.get(packet.get('reservationId'))
    if packet['action'] == 'reserve_ad' and packet.get('key'):
        r = next((x for x in records.values() if x.get('requestKey') == packet['key']), None)
    if r:
        result['adReservation'] = public(r)


def command(g, world, uid, p, now):
    user = world['users'][uid]
    records = user.setdefault('adReservations', {})
    op = p['action']
    if op == 'reserve_ad':
        g.check(not active(user), '另一个页面正在观看或确认奖励，请先完成或取消', 'E_AD_PENDING')
        action = p.get('rewardAction')
        g.check(action in g.AD_ACTIONS, '未知福利', 'E_AD_DISABLED')
        g.check(g.ad_secret(), '视频奖励暂未开通', 'E_AD_DISABLED')
        g.check(not user.get('flagshipTrial',{}).get('active') if isinstance(user.get('flagshipTrial'),dict) else True, '旗舰体验中不提供其他视频奖励', 'E_TRIAL_ONLY')
        shop = user['shops'][user['at']]
        g.check(not shop.get('ticket') and not shop.get('cargo') and not shop.get('repair'),'请先完成手上的操作','E_IN_TRANSIT')
        g.sync_sizes(shop)
        packet = dict(action=action, at=user['at'], day=shop['day'], job=None)
        if action == 'skip_build':
            packet['floor'] = p.get('floor')
        # Validate the real award path on an isolated copy, before video playback.
        preview = g.run(deepcopy(world), uid, packet, now, _ad_probe=True)
        budget = g.ad_budget(user, now, shop['day'])
        cash = g.ad_quotes(shop, user, budget['cashLeft']).get(action, 0) if action != 'ad_fabric' else 0
        r = dict(id=uuid.uuid4().hex, action=action, state='reserved', at=user['at'], shopDay=shop['day'],
                 day=day(now), cash=cash, createdAt=now, expiresAt=now+TTL, requestKey=p.get('key'))
        if action == 'skip_build':
            meta = shop['floorMeta'][str(packet['floor'])]
            g.check(meta['readyAt']-now > 60, '施工即将完成，无需观看视频', 'E_AD_TARGET')
            r.update(floor=packet['floor'], readyAt=meta['readyAt'])
        if action == 'ad_restock_size':
            target = next(i for i, n in enumerate(preview['shop']['shelf']) if n > shop['shelf'][i])
            old = shop.get('sizes', {}).get(str(target), {})
            sizes = preview['shop']['sizes'][str(target)]
            r.update(sku=target, size=next(k for k in sizes if sizes[k] > old.get(k, 0)))
        if action == 'ad_offline_double':
            r['base'] = user['offlinePending']['amount']
        account_day(g, user, r['day'])
        records[r['id']] = r
        return r
    r = records.get(p.get('reservationId'))
    g.check(r is not None, '奖励预留不存在', 'E_AD_RESERVATION')
    if op == 'release_ad':
        if r['state'] == 'reserved':
            r['state'] = 'released'
        maintenance(user, now)
        return r
    if op == 'ad_reservation_status':
        return r
    if r['state'] == 'settled':
        return r
    g.check(r['state'] == 'reserved', '奖励预留已结束，请重新观看前确认', 'E_AD_EXPIRED')
    # Existing authenticated reward receipt validation is retained unchanged.
    g.check(isinstance(p.get('receipt'),dict) and p['receipt'].get('reservationId')==r['id'],'视频结果不属于本次预留','E_AD_SCOPE')
    journal = g.verify_ad_receipt(r['action'], p.get('receipt'), user, now)
    a = r['action']
    shop = user['shops'][r['at']]
    g.check(user['at'] == r['at'], '请返回原店确认奖励', 'E_AD_TARGET')
    if a == 'ad_flagship_trial':
        keys=['adDays','lastAdAt','adLastBySlot']+['ad'+k+suffix for k in g.AD_ACTIONS.values() for suffix in ('Day','CountToday')]
        saved={k:deepcopy(user.get(k)) for k in keys}
        r['state']='settling'
        g.run(world, uid, dict(action=a, at=r['at'], day=shop['day'], job=None), now, _ad_probe=True)
        for k,v in saved.items():
            if v is None:user.pop(k,None)
            else:user[k]=v
    elif a == 'ad_daily_bonus':
        shop['bill'].update(adBonusClaimed=True, adBonus=r['cash'])
    elif a == 'ad_offline_double':
        user['cash'] = round(user['cash']+r['base'], 1)
        shop['profit'] = round(shop['profit']+r['base']+r['cash'], 1)
        user['offlinePending'] = None
        user['lastActiveAt'] = now
    elif a == 'ad_fabric':
        shop['fabricRolls'] = shop.get('fabricRolls', 0)+g.BALANCE['adRewards']['fabricRollsPerAd']
    elif a == 'ad_restock_size':
        i = r['sku']
        shop['shelf'][i] += 1
        shop['ledgerIn'][i] += 1
        sizes = shop.setdefault('sizes', {}).setdefault(str(i), dict(S=0, M=0, L=0))
        sizes[r['size']] += 1
        g.sync_sizes(shop)
    elif a == 'skip_build':
        shop['floorMeta'][str(r['floor'])].update(readyAt=now, completedOnce=True)
    elif a == 'ad_vip_visit':
        shop['sales'] = round(shop['sales']+r['cash'], 1)
        shop['totalSales'] = round(shop['totalSales']+r['cash'], 1)
        shop['profit'] = round(shop['profit']+r['cash'], 1)
        shop['vipCount'] = shop.get('vipCount', 0)+1
        shop['promoUntil'] = max(shop.get('promoUntil', 0), now)+g.BALANCE['adRewards']['vipPromoSeconds']
    if a != 'ad_flagship_trial':
        user['cash'] = round(user['cash']+r['cash'], 1)
        slot_day = account_day(g, user, r['day'])
        slot_day['counts'][a] += 1
        slot_day['cash'] = round(slot_day['cash']+r['cash'], 1)
        user['lastAdAt'] = now
        user.setdefault('adLastBySlot', {})[a] = now
    else:
        # Trial award runs its original isolated business-state swap; charge the reserved day.
        slot_day = account_day(g, user, r['day'])
        slot_day['counts'][a] += 1
    user['lastAdAt']=now
    user.setdefault('adLastBySlot',{})[a]=now
    journal[-1]['cash'] = r['cash']
    user['adJournal'] = journal
    r['state'] = 'settled'
    r['settledAt'] = now
    if a == 'ad_flagship_trial':
        summary = user['shops'][user['at']]['last']
    elif a == 'ad_fabric':
        summary = '面料补给 +1 卷已到账'
    elif a == 'ad_restock_size':
        summary = '缺码补给 '+r['size']+' 码 ×1 已上架，预约仍按实际成交数量履约'
    elif a == 'skip_build':
        summary = shop['floorMeta'][str(r['floor'])]['label']+' 已完工，可继续经营'
    elif a == 'ad_offline_double':
        summary = '托管收益 +¥'+str(round(r['base']+r['cash'],1))+'（视频额外 +¥'+str(r['cash'])+'）'
    else:
        summary = '视频奖励 +¥'+str(r['cash'])+' 已到账'+(' · 45 秒探店热潮' if a == 'ad_vip_visit' else '')
    r['summary'] = summary
    user['shops'][user['at']]['last'] = summary
    return r
