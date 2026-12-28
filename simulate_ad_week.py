"""Deterministic 7/14/30-day sensitivity model aligned with config/balance.json. No online player data."""
from server import BASE, COST, BALANCE, catalog, add_brand_reviews


def model(advertising, days=7, verbose=False, cap=None, trial_bonus=0.0, *, daily_only=False, trace=None):
    cap = float(BALANCE['adDailyCashCap'] if cap is None else cap)
    rw = BALANCE['adRewards']
    tiers = rw['vipTiers']
    vip_rev = int(rw['vipReviews'])
    rate = float(rw['dailyBonusRate'])
    bmin = float(rw['dailyBonusMin'])
    bcap = float(rw['dailyBonusCap'])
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
        vip = (tiers[2] if lv >= 6 else tiers[1] if lv >= 4 else tiers[0] if lv >= 2 else 0) if advertising and not daily_only else 0
        vip = min(float(vip), cap)
        if vip and vip_rev:
            add_brand_reviews(account, vip_rev)
        bonus = min(bcap, max(bmin, (revenue + vip) * rate)) if advertising else 0.0
        ads = round(min(cap, vip + bonus),1)
        if trace is not None:
            trace.append(cash-purchases-rent-wages-hiring)
        cash += revenue + ads - purchases - rent - wages - hiring
        sales += revenue
        ad_cash += ads
        if verbose:
            print(f'| {day} | {revenue} | {purchases} | {rent} | {wages} | {hiring} | {ads:.1f} | {cash:.1f} | {account["brandLevel"]} |')
    daily_share = ad_cash / (sales + ad_cash)
    incl_share = (ad_cash + trial_bonus) / (sales + ad_cash + trial_bonus)
    if not verbose:
        return round(cash, 1), account['brandLevel'], daily_share, incl_share
    print(f'\n累计日常广告现金占比 {daily_share:.1%}，分母为商品销售额加直接视频现金。\n')


def check_week():
    # One operating day per reward reset. Assume all bills and stock prepaid.
    for label, ads, daily_only in [('零广告',False,False),('日结',True,True),('日结+探店',True,False)]:
        trace=[]
        cash,level,share,_=model(ads,daily_only=daily_only,trace=trace)
        print(f'{label} D1–D7 预付后最低余额 {min(trace):.1f}，期末 {cash:.1f}，累计广告占比 {share:.2%}')
        if len(trace)!=7 or min(trace)<0 or share>.20:
            raise ValueError(label+' 未通过周模拟')

if __name__ == '__main__':
    import sys
    if hasattr(sys.stdout,'reconfigure'):sys.stdout.reconfigure(encoding='utf-8')
    check_week()
    for advertising in (False, True):
        print('### 日结补贴与博主探店（Batch 2 收敛后）' if advertising else '### 全程不看广告')
        print('\n| 日 | 销售 | 补货 | 租金 | 工资 | 招聘 | 广告 | 现金 | 品牌等级 |')
        print('|---|---|---|---|---|---|---|---|---|')
        model(advertising, verbose=True)

    print('\n| 天数 | 情景 | 现金 | 等级 | 日常广告现金占比 | 含一次性旗舰体验补贴占比 |')
    print('|---|---|---:|---:|---:|---:|')
    for days in (7, 14, 30):
        for label, ads, tb in [
            ('无广告', False, 0),
            ('收敛现行（日帽 ¥160）', True, 0),
            ('收敛 + 旗舰体验中值（+¥250）', True, 250),
            ('收敛 + 旗舰体验封顶（+¥350）', True, 350),
        ]:
            cash, level, dshare, ishare = model(ads, days, trial_bonus=tb)
            print(f'| {days} | {label} | {cash} | {level} | {dshare:.1%} | {ishare:.1%} |')
