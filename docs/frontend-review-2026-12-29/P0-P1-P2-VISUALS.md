# P0 + P1 + P2 收银样板图例

这组图只用于确认视觉方向和信息层级，尚未接入游戏代码。

## P0 基础视觉与状态规则

| 范围 | 现状 | 建议图例 |
| --- | --- | --- |
| 基础页面基调 | [开场现状](screens/welcome.jpg) | [开场建议](proposals/welcome.jpg) |
| 登录层级 | [登录现状](screens/login.jpg) | [登录建议](proposals/login.jpg) |
| 注册层级 | [注册现状](screens/register.jpg) | [注册建议](proposals/register.jpg) |
| 存档与隐私 | [账号现状](screens/account.jpg) | [账号建议](proposals/account.jpg) |

P0 还会补充全局按钮、输入框、弹层、加载、空态、错误、保存中和已保存状态。图例中的颜色与间距会收敛为共用规则。

## P1 入口与首次经营

| 范围 | 现状 | 建议图例 |
| --- | --- | --- |
| 开店准备 | [现状](screens/setup.jpg) | [建议](proposals/setup.jpg) |
| 卖场 HUD | [现状](screens/hud.jpg) | [建议](proposals/hud.jpg) |
| 平面地图与导航 | [现状](screens/menu.jpg) | [建议](proposals/menu.jpg) |
| 工位瞬切与回正 | [现状](screens/warp.jpg) | [建议](proposals/warp.jpg) |
| 首单教学 | [现状](screens/onboard.jpg) | [建议](proposals/onboard.jpg) |

P1 的核心判断是保留登录优先，把当前目标、下一步、返回路径和完成反馈放到清楚的位置。玩法和数据规则不在图例阶段改变。

## P2 收银工位样板

| 范围 | 现状 | 建议图例 |
| --- | --- | --- |
| 第一人称收银、扫码与装袋 | [现状](screens/cashier.jpg) | [建议](proposals/cashier.jpg) |

收银样板会验证以下一条完整路径：进入工位 → 看到当前目标 → 扫码 → 装袋 → 完成反馈 → 返回卖场。收银规则、金额计算和库存扣减继续使用现有实现。

## 需要你核验的视觉点

1. 暖纸、墨绿、门店材质是否保留得足够明显。
2. 登录优先的入口层级是否清楚。
3. HUD 是否让玩家知道当前目标和下一步。
4. 收银工位的提示是否避开商品、手部和关键 3D 画面。
5. 现状与建议图之间，信息密度是否已经拉开。

确认图例方向后，我再进入 P0、P1 和收银样板的实际代码修改。