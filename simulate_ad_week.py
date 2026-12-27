"""Deterministic seven-day sensitivity model. No online player data."""
from server import BASE,COST,BALANCE,catalog,add_brand_reviews

def model(advertising):
    cashier=catalog.STAFF_ROLES[0]
    account=dict(shops=[],brandReviews=0)
    cash=BALANCE['startCash']
    sales=ad_cash=0
    for day in range(1,8):
        pieces=day+5
        revenue=pieces*BASE[0]
        purchases=pieces*COST[0]
        rent=BALANCE['dailyRent'] if day>1 else 0
        wages=cashier['dailyWage'] if day>=3 else 0
        hiring=cashier['hireCost'] if day==3 else 0
        add_brand_reviews(account,1)
        # Sensitivity case: one daily settlement plus a VIP visit when eligible.
        vip=(350 if account['brandLevel']>=6 else 260 if account['brandLevel']>=4 else 160 if account['brandLevel']>=2 else 0) if advertising else 0
        if vip:add_brand_reviews(account,2)
        bonus=min(180,max(60,(revenue+vip)*.2)) if advertising else 0
        ads=min(BALANCE['adDailyCashCap'],vip+bonus)
        cash+=revenue+ads-purchases-rent-wages-hiring
        sales+=revenue
        ad_cash+=ads
        print(f'| {day} | {revenue} | {purchases} | {rent} | {wages} | {hiring} | {ads:.1f} | {cash:.1f} | {account["brandLevel"]} |')
    print(f'\n累计广告现金占比 {ad_cash/(sales+ad_cash):.1%}，分母为商品销售额加直接视频现金。\n')

if __name__=='__main__':
    for advertising in (False,True):
        print('### 日结补贴与博主探店' if advertising else '### 全程不看广告')
        print('\n| 日 | 销售 | 补货 | 租金 | 工资 | 招聘 | 广告 | 现金 | 品牌等级 |')
        print('|---|---|---|---|---|---|---|---|---|')
        model(advertising)
    print('### 静态回收期\n')
    margin=BASE[0]-COST[0]
    costs=[('第一次扩建',200),('第二次扩建',680),('首个地上风格样本',catalog.UPPER_STYLES[0]['cost'])]
    for name,cost in costs:
        print(f'- {name} ¥{cost}，每日多卖 2 件时为 {cost/(2*margin):.1f} 天。')
    for b in catalog.BRANCH_SPECS[1:]:
        cost=b['openCost']
        profit=8*margin-BALANCE['dailyRent']-catalog.STAFF_ROLES[0]['dailyWage']
        print(f'- 分店 {b["idx"]} 开店 ¥{cost}，每日卖 8 件、付 1 名收银工资和租金时，回收期 {cost/profit:.1f} 天。')
