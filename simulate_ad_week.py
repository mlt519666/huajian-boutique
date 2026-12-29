"""Deterministic 7/14/30-day sensitivity model aligned with config/balance.json (v2.1.0-final). No online player data."""
from server import BASE, COST, BALANCE, catalog, add_brand_reviews


def model(advertising, days=7, verbose=False, cap=None, trial_bonus=0.0, *, daily_only=False, heavy_cap=False, trace=None):
    cap = float(BALANCE['adDailyCashCap'] if cap is None else cap)
    rw = BALANCE['adRewards']
    tiers = rw['vipTiers']
    vip_rev = int(rw['vipReviews'])
    rate = float(rw['dailyBonusRate'])
    bmin = float(rw['dailyBonusMin'])
    bcap = float(rw['dailyBonusCap'])
    vip_min_day = int(BALANCE['adSlots']['ad_vip_visit'].get('minDay', 3))
    cashier = catalog.STAFF_ROLES[0]
    account = dict(shops=[], brandReviews=0)
    cash = float(BALANCE['startCash']) + float(trial_bonus)
    sales = ad_cash = 0.0
    for day in range(1, days + 1):
        pieces = min(day + 5, 12)
        revenue = pieces * BASE[0]
        purchases = pieces * COST[0]
        rent = BALANCE['dailyRent'] if day > 1 else 0
        wages = cashier['dailyWage'] if day >= 3 else 0
        hiring = cashier['hireCost'] if day == 3 else 0
        add_brand_reviews(account, 1)
        lv = account['brandLevel']
        if not advertising:
            ads = 0.0
        elif heavy_cap:
            if day >= vip_min_day and vip_rev:
                add_brand_reviews(account, vip_rev)
            ads = round(min(cap, min(bcap, max(bmin, revenue * rate))), 1) if day == 1 else cap
        else:
            vip = (tiers[2] if lv >= 6 else tiers[1] if lv >= 4 else tiers[0] if lv >= 2 else 0) if (not daily_only and day >= vip_min_day) else 0
            vip = min(float(vip), cap)
            if vip and vip_rev:
                add_brand_reviews(account, vip_rev)
            bonus = min(bcap, max(bmin, (revenue + vip) * rate))
            ads = round(min(cap, vip + bonus), 1)
        if trace is not None:
            trace.append(cash - purchases - rent - wages - hiring)
        cash += revenue + ads - purchases - rent - wages - hiring
        sales += revenue
        ad_cash += ads
        if verbose:
            print(f'| {day} | {revenue} | {purchases} | {rent} | {wages} | {hiring} | {ads:.1f} | {cash:.1f} | {account["brandLevel"]} |')
    daily_share = ad_cash / (sales + ad_cash)
    incl_share = (ad_cash + trial_bonus) / (sales + ad_cash + trial_bonus)
    if not verbose:
        return round(cash, 1), account['brandLevel'], daily_share, incl_share
    print(f'\n累计日常现金广告占比 {daily_share:.1%}，分母为商品销售额加直接视频现金。\n')


def check_week():
    tb = float(BALANCE['flagshipTrial']['baseBonus'])
    for label, ads, daily_only, bonus in [
        ('零广告', False, False, 0.0),
        ('仅日结', True, True, 0.0),
        ('日结+D3起探店+旗舰固定¥100', True, False, tb),
    ]:
        trace = []
        cash, level, dshare, ishare = model(ads, daily_only=daily_only, trial_bonus=bonus, trace=trace)
        print(f'{label} D1–D7 预付后最低余额 {min(trace):.1f}，期末 {cash:.1f}，日常现金占比 {dshare:.2%}，含旗舰 {ishare:.2%}')
        if len(trace) != 7 or min(trace) < 0 or ishare > .20:
            raise ValueError(label + ' 未通过周模拟')


if __name__ == '__main__':
    import sys
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8')
    check_week()
    tb = float(BALANCE['flagshipTrial']['baseBonus'])
    print('\n| 天数 | 情景（现金广告口径；非现金压力上限另计） | 现金 | 等级 | 日常现金占比 | 含旗舰现金占比 |')
    print('|---|---|---:|---:|---:|---:|')
    for days in (7, 14, 30):
        for label, ads, daily_only, heavy, bonus in [
            ('1. 零广告', False, False, False, 0),
            ('2. 仅日报', True, True, False, 0),
            (f'3. 仅日报 + 旗舰¥{int(tb)}', True, True, False, tb),
            (f'4. 日常正常(日报+D3起VIP) + 旗舰¥{int(tb)}', True, False, False, tb),
            (f'5. 重度现金吃满(D1日报+旗舰¥{int(tb)}，D2+满¥160)', True, False, True, tb),
        ]:
            cash, level, dshare, ishare = model(ads, days, trial_bonus=bonus, daily_only=daily_only, heavy_cap=heavy)
            print(f'| {days} | {label} | {cash} | {level} | {dshare:.2%} | {ishare:.2%} |')
