# 14 号岗位 Stage 1 调研与长线设计：留存闭环与 1F→5F 巴黎时装周终局蓝图

- **岗位**：14 号员工 · 留存与中后期长线策划（`14-retention-meta`）
- **分支 / 阶段**：`rebuild/fleur-v2` · Stage 1（2026 前沿调研与长线规划）
- **调研日期**：2026-12-27
- **对齐基线**：
  - [CHARTER.md](../CHARTER.md)（重点：硬指令 #1、#2、#5、#10、#14）
  - [01-core-and-benchmark.md](01-core-and-benchmark.md)（方案 C「前店高光 + 极简日营」、2 货币 `cash` + `fame`、16 SKU 垂直切片）
  - [10-local-core.md](10-local-core.md)（Decider 纯函数 + Event Sourcing + Valibot v1 + Dexie v4 + `TransportAdapter` / `McpBridgeInterface`）
  - [16-人靠衣装FLEUR-产品定位蓝图与技术落地总纲.md](../../docs/16-人靠衣装FLEUR-产品定位蓝图与技术落地总纲.md)（北极星定位、巴黎祖母绿大皇宫走秀宣传片、20 周里程碑 KPI：TapTap D1 ≥ 35%、D7 ≥ 12%）

> **边界声明**：本期严格遵守 **服务器暂缓** 铁律。本文所有留存系统、楼层演进与 `<2 KB` 签名款互访数据均以 **纯本地 `packages/shared-core` 权威内核** 为落点，仅预留数据表与接口接缝，不改任何业务代码、不提前做联网后端。

---

## 一、2025–2026 模拟经营 / 换装手游 D1 / D3 / D7 / D30 留存拆解

通过 `search_web` 核验 2025–2026 公开行业数据（GameAnalytics 跨品类基准、Adjust / Tenjin 归因规律、国内伽马数据 / DataEye / 微信小游戏报告），必须**严格区分「全行业大盘中位数」与「健康模拟经营 / 换装赛道目标」**，避免用超休闲数据误导决策。

### 1.1 留存基准分层对照表

| 数据分层 / 渠道口径 | D1 次留 | D3 留存（诊断位） | D7 七留 | D30 三十留 | 来源与口径说明 |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **全球手游全品类基准（中位数）** | ~22%（Top 25%: 30–33%） | *公开汇总少单独披露* | ~3.4–3.9%（Top 25%: 6–7%） | ~0.7–0.8%（Top 25%: 1.6–1.8%） | GameAnalytics 2025–2026 跨品类 Classic Retention（涵盖超休闲长尾拉低均值） |
| **海外模拟 / 换装 / Tycoon（健康目标）** | 32–38%（爆款 40%+） | *约 18–24%（推导诊断区间）* | 10–14%（模拟偏重 14–22%） | 3–5%（优质长青 5–8%+） | 综合 GameAnalytics / Adjust / Tenjin 2025–2026 细分模拟/换装评估 |
| **微信小游戏模拟经营 / 女性向（及格 → 优秀）** | 35–45% → **50–60%** | *约 22–30%（推导诊断区间）* | 10–15% → **18–25%** | 3–6% → **8–12%+** | 2025–2026 伽马数据 / DataEye / 微信小游戏公开披露区间（女性占比升至 ~47%，MAU 5–6.5 亿） |
| **《FLEUR》立项门禁与进阶目标** | **≥ 35%**（总纲 Phase 3）<br>冲击 **42–48%** | **≥ 22%**（内部早筛红线） | **≥ 12%**（总纲 Phase 3）<br>冲击 **16–20%** | **≥ 4%**（Web/TapTap）<br>冲击 **6–9%**（小游戏期） | 对应总纲 `16` 号文档 Phase 3 Go/No-Go，叠加去广告反噬与 3D 质感优势 |

> **诚实口径说明**：GameAnalytics、Adjust 等公开年报在 2025–2026 周期内主要披露 **D1 / D7 / D30** 经典留存（Classic Retention，而非 Rolling Retention），极少单独公开全行业 D3 均值。上表中的 D3 区间属于结合模拟经营衰减曲线设置的**内部研发诊断位**，用于提前拦截“D1 看脸进店爽、D3 没活干就润”的断层。

### 1.2 三个核心留存断层诊断与《FLEUR》对策

| 流失窗口 | 竞品常见死因（2025–2026 实证） | 《FLEUR》必须守住的反制机制 |
| :--- | :--- | :--- |
| **D1 → D3 断层**<br>（预期落差 + 手动疲惫） | Adjust / Tenjin 指出换装买量常现「素材承诺 vs 实机落差」；模拟店 D2–D3 重复搬箱、强迫看广告卡库存引发集中卸载；*Infinity Nikki* 1.5 危机证实过度活动压迫与弹窗逼氪会严重反噬。 | 1. **首屏 3 秒见静奢真店** + 前 15 分钟快节奏（2 分钟首单、5 分钟手绘签名款溢价、12 分钟首名店员，协同 `13`/`16`）；<br>2. **D2 解锁首名高精店员**，完成从“搬砖”到“主理人”的第一次解压跃迁；<br>3. **D3 开启首封 VIP 委托明信片与 2F 礼服层预告**，给玩家一个“明天店里会发生什么”的温柔悬念。 |
| **D3 → D7 断层**<br>（内容枯竭 + 数值卡墙） | 货币产出与升级成本失衡，玩家卡在同一层重复刷收银；衣服全是换色凑数，搭配缺少情绪回应；纯单机缺目标感。 | 1. **每日高定委托（仅 1–2 封轻任务）+ VIP 好感图鉴进阶**；<br>2. **D5–D7 顺滑解锁 2F 高定丝绸与礼服层**，空间视觉与单价阶跃；<br>3. **声望曲线杜绝硬墙**：单日正常经营 4–8 分钟即可明显推进至少 1 个可见节点（新款式、VIP 新故事或陈列升级）。 |
| **D7 → D30 断层**<br>（无终局舞台 + 无社交回流） | 传统单机买手店买完所有货架即毕业；微信小游戏报告明确 2026 年头部产品正转向 **「轻度经营 + UGC 表达 + 异步社交」** 撑长青留存。 | 1. **1F→5F 清晰垂直终局**：最终直指「巴黎祖母绿大皇宫时装周走秀评比」；<br>2. **14–21 天主题季橱窗轮换**（光影、花艺、主色氛围切换）；<br>3. **异步好友名店街互访 + `<2 KB` 600 点矢量签名款交易/展示**，零同步压力带来高审美分享回流。 |

### 1.3 节奏指标校准（Sessions vs 焦虑感）

- 参考模拟/换装品类健康画像：**单日 2–3 次轻量会话，每次 5–8 分钟**（早午通勤/睡前打开巡店、写一张搭配、看一眼昨日小票）。
- 明确**不做**强体力恢复倒计时与每小时闹钟催收——我们的玩家主体是追求松弛审美的都市女性与治愈经营玩家，**「想来就来看看我的店」比「不登录就会亏」更能抬高 D30 与口碑评分（TapTap ≥ 8.5）**。

---

## 二、优雅克制的留存闭环（拒绝掠夺式 FOMO 与强弹签到）

坚决执行硬指令 #5（去 AI 味、做减法）与 #14（拒绝强弹签到、0 强制插屏、0 底部横幅）。把传统手游的“红点打卡牢笼”重构为 **4 件像巴黎左岸 boutique 日常仪式一样的留存装置**。

### 2.1 四大非掠夺式留存装置

| 留存装置 | 触发与展现形态（克制、零弹窗轰炸） | 心理驱动（替代 FOMO） | 反掠夺底线（红线） |
| :--- | :--- | :--- | :--- |
| **1. 每日高定委托**<br>（对接 `15` 号 VIP 明信片） | 每日开店时，收银台边静置 **1 封带蜡封的纸质明信片**（不自动全屏弹窗，仅微光角标 + 轻声纸张音效）。展开即 `15` 号设计的 2–3 句精致委托短语（如 Sophia 需要出席左岸晚宴的“沉静墨绿丝绒 + 珍珠”搭配），附 1–2 个清晰搭配/工艺意图。 | **被信任与被期待**：不是冷冰冰的“完成 10 次收银”，而是一次具体的人情与审美委托。 | - **无连续断签清零惩罚**：当天没空做，明信片在桌面温和保留最多 **3 张**（`maxPending = 3`），做完自动续发新信。<br>- 奖励以 `fame` 声望、限定配色/刺绣纹样碎片与专属 VIP 对话为主，不卡基础经营主线。 |
| **2. VIP 好感图鉴与常客回访** | 聚焦 **6–8 位高记忆点常客**（如 `Sophia`、`Mei`、`Kenji` 等，对齐 `15` 号角色表）。每次进店或完成委托提升 1 阶好感（`Lv.0 路过 → Lv.1 熟客 → Lv.2 知己 → Lv.3 灵感缪斯 → Lv.4 秀场席位`），记入「客情手账（VIP 图鉴）」。 | **人情累积与惊喜回访**：熟客下次进店会自动穿上你曾经推荐给她的签名款，并在橱窗前多停留驻足，带来“她真喜欢我选的衣服”的真实感动。 | - 严禁好感衰减/掉级机制。<br>- 不做 AVG 长文字墙：每次相遇严格 **2–3 句精炼对白**，可一键略过。<br>- 图鉴同时作为 **3D 人物检视台** 入口，复用已有写实头模资产。 |
| **3. 主题季橱窗**<br>（14–21 天轻季轮换） | 无需大更包体，通过 **主光源色温 + 橱窗底布材质 + 陈列花艺/背景 props + 3 条氛围标签权重** 构成轮换主题季：<br>- **第一季 · 左岸秋雨**（冷雾灰蓝天光、湿润石灰石、驼色/燕麦/墨绿权重↑）<br>- **第二季 · 塞纳暖阳**（金午斜射暖光、干草黄铜、米白/亚麻/焦糖权重↑）<br>- **第三季 · 歌剧院之夜**（祖母绿暗调聚光、香槟香氛、缎面/丝绒/珍珠权重↑） | **空间新鲜感与拍照欲**：打开游戏发现街光和橱窗气氛换了，天然激发重新换装陈列与截图分享冲动。 | - **无永久绝版勒索**：季节限定灵感配色与纹样在后续赛季可进入「档案库回溯（Archive）」用普通 `fame`/委托印章缓慢兑换。<br>- 赛季长度宽松（14–21 天），轻度玩家 6–8 天即可拿满当季全部非付费核心装饰。 |
| **4. 温和离线打烊收益仪式** | 玩家离店超过 `15 分钟` 再次进店时，**不弹花哨大转盘与倒计时广告框**，而是呈现 **“拉开百叶窗 + 晨间日结手写小票”** 仪式：按店铺当前陈列完整度、在岗 AI 店员数与楼层倍率，温和结算离线 `1–8 小时` 基础收益（上限 8h 防刷，但哪怕离线 3 天也仍给满 8h 温润兜底并由店员留一句纸条“您不在时店里一切安静有序”）。 | **安心归属与零焦虑回归**：店员和老客都在替你守着店，回来第一秒是温暖回报而非“再不收菜就烂了”。 | - 收益全额免费领取，按钮只有干净的 **「收下入账」**。<br>- 严禁“不看广告只给 50%”的负向剥削。若接 `13` 号激励广告口，仅在小票右下角放一枚静奢纸签：**「自愿翻倍日结（看短片）」**，完全可选（对齐硬指令 #14）。 |

### 2.2 每日极简心流闭环（与 `01` 号方案 C 无缝合流）

```mermaid
flowchart LR
    A["晨间回店<br/>拉开百叶窗 · 温和离线小票"] --> B["收银台蜡封信<br/>拆阅 1 封 VIP 高定委托"]
    B --> C["巡店调陈列<br/>补挂缺货 · 顺应主题季橱窗"]
    C --> D["接待高光时刻<br/>试衣台 2.8s 聚光 + 常客 2 句对白"]
    D --> E["手绘/签名款小确幸<br/>（可选）给 4F/5F 攒秀场作品"]
    E --> F["优雅打烊小票<br/>记录 fame/好感/明信片进度 · 留明日悬念"]
    F -.->|"次日 / 离线 1–8h"| A
```

**去红点原则（硬约束）**：
- 主界面常驻通知点数上限 = **1**（仅一枚小巧黄铜圆点落在桌边明信片或新解锁手账页）；
- 取消一切「累计登录 7 天送 SSR」「在线 30 分钟领金币」「弹窗限时 2 小时特惠礼包」。

---

## 三、中后期长线蓝图（1F → 5F 巴黎时装周终局）

将总纲 `16` 号文档的 1F–5F 垂直空间定位与前 15 分钟快节奏体验（`13`/`16`）贯通，设计一条 **有空间惊喜、有经营质变、有终局高光、且严格受控于单层 64 MB VRAM 红线** 的 30 天+ 长线弧线。

### 3.1 楼层定位、解锁条件与周期表

| 楼层 | 主题定位与新增体验 | 目标到达周期 | 解锁条件（`cash` + `fame` + 里程碑） | 关键体验质变 |
| :---: | :--- | :---: | :--- | :--- |
| **1F** | **左岸静奢买手首店**<br>（本期 Vertical Slice 焦点） | **D1**（开局即入）<br>*2 min 首单 · 5 min 签名款 · 12 min 首名店员* | 初始开放（`¥1200`, `0 ★`） | 亲手陈列、试衣高光、收银闭环、D2 迎第 1 名店员；完成首个 VIP 委托明信片解锁 2F 预告。 |
| **2F** | **高定丝绸与礼服层**<br>（垂坠晚宴裙、真丝衬衫、柔光试衣廊） | **D3**（轻肝 D2 晚） | 现金 `¥3,500` + 声望 `45 ★` + 至少 **1 位** VIP 达 `Lv.1 熟客` | **客单价跃升（约 1.8×）**；开启“成套礼服搭配加成”；允许指派第 2 名店员自动接管 1F 理货，玩家重心上移至 2F 搭配与招待。 |
| **3F** | **香氛与珠宝沙龙**<br>（玻璃珠宝柜、定制香调陈列、低音沙龙灯） | **D7**（目标留存锚点） | 现金 `¥12,000` + 声望 `160 ★` + 完成 **3 封** 主题季委托 + 拥有 **2 件** 签名款 | **引入“高价值连带销售”**：服装 + 珠宝/香氛成套陈列显著抬升小费与好感；解锁主题季橱窗完整光影切换权限与第 3–4 名员工。 |
| **4F** | **私人订制工坊**<br>（600 点矢量印花台、版型裁缝案、面料样册墙） | **D14** | 现金 `¥38,000` + 声望 `420 ★` + 至少 **3 位** VIP 达 `Lv.2 知己` | **UGC 创作成为核心生产力**：接受 VIP 专属“手绘签名高定单”，生成唯一 `<2 KB` 矢量印花作品（绑定法线底布），溢价 2.2×–3×，为 5F 大秀蓄水。 |
| **5F** | **巴黎时装周走秀大秀评比**<br>（呼应祖母绿大皇宫宣传片高光）<br>+ **异步好友名店街互访** | **D21–D30+** | 现金 `¥95,000` + 声望 `900 ★` + 累计 **5 件** 签名高定作品 + 至少 **1 位** VIP 达 `Lv.3 灵感缪斯` | **终局循环与社交外溢**：定期举办主题大秀（T 台 3 套连走 + 镜头推拉复刻宣传片祖母绿丝绒柱廊氛围）+ 名店街异步互访与 `<2 KB` 签名款交流。 |

> **关键切换与显存铁律**：延续总纲 `16` 号与硬指令 #2，**楼层按单层独立场景挂载**（切层异步卸载非当前层纹理并重建阴影视锥），严禁 1F–5F 同框堆叠，确保任意单层始终死守 **移动端 VRAM ≤ 64 MB / 桌面 ≤ 128 MB**。

### 3.2 5F 巴黎时装周走秀评比（Runway Show）规则草案

直接呼应已有 18 秒概念宣传片 `Huajian_Boutique_Paris_Runway_1080p.mp4` 的祖母绿丝绒高幕、镀金柱廊与镜面黑大理石 T 台高光：

1. **周期**：每 **7 天**（自然周）一届本地小秀；每 **21 天** 随主题季更替举办一届 **季末大秀（Grand Palais Show）**。
2. **参赛阵容**：玩家提交 **3 套 Look（前奏 / 压轴主款 / 谢幕）**，其中至少 1 套包含 4F 原创 600 点矢量签名印花。
3. **四维透明评分（拒绝黑箱数值逼氪，满分 100）**：
   - **主题契合（30 分）**：是否呼应当前主题季（如「歌剧院之夜」的丝绒/缎面/珍珠 tag 与低明度主色）。
   - **材质与廓形层次（25 分）**：跨品类完整度 + 面料对比（如哑光羊毛 vs 光泽真丝 vs 黄铜/珍珠高光）。
   - **原创手作分（25 分）**：600 点矢量印花密度均衡度、颜色和谐度与留白比例（可纯本地算法实时计算，零 LLM 成本）。
   - **VIP 评审偏爱（20 分）**：前排就座的 3 位高好感 VIP 根据自身人设偏好现场亮灯点评（1 句精致判词）。
4. **奖赏与分享闭环**：按 `新锐 / 注目 / 左岸金剪 / 巴黎大秀桂冠` 四档颁发展示奖牌（陈列在 1F 收银台后墙或 5F 荣誉厅）、限定高定面料色卡，以及一张 **可导出竖屏海报帧**（直连小红书/TapTap/微信自然分享回流）。

### 3.3 异步好友名店街互访（`<2 KB` 600 点矢量签名款交易/交流）

严格对齐硬指令 #1（服务器暂缓）与 #14（异步仅传 `<2 KB` 矢量串，零金融化红线）：

- **本期做法（纯本地导出/导入码 + 预设 3 家官方示范名店）**：玩家可将自己店铺名片 + 1 件手绘签名款编码为 **短分享码 / 二维码（Gzip/Base64 后严格 `< 2 KB`）**，通过剪贴板/图片分享；导入好友分享码即可在本地「好友名店街」漫步参观其 1–3 套精选橱窗与签名衣架。
- **交易克制红线（防倒卖/防金融化）**：只允许 **「灵感收藏 / 橱窗点赞 / 以店内固定品牌券（或等价游戏币）购买非唯一授权复刻版」**——原作者收获 `fame` 声望与「被穿走 N 次」荣誉计数，**禁止自由定价转账、禁止炒作稀有度现金套现**。
- **网络衔接**：未来接入 `18` 号异步服务后，仅需替换 `TransportAdapter` 的目录拉取接口，名店街前端与 `<2 KB` 解码器 **0 行返工**。

### 3.4 声望曲线（`fame`）与反疲劳控制

为避免前期升级过慢劝退、后期数值膨胀失控，声望采用 **分段幂次平滑曲线**：

- **目标累计声望函数**（供 `10-local-core` 与数值表验证）：
  - 达到楼层 $F \in \{1..5\}$ 累计门槛为 `[0, 45, 160, 420, 900]`，满足近似倍数 `×2.2 ~ ×3.5`（前期陡爽、后期依靠 2F–4F 高客单 + 委托 + 大秀多通道叠加，并非纯线性死刷）。
  - 单次 5–8 分钟轻会话合理产出区间：
    - D1–D2（1F）：`+15 ~ +25 ★ / 日` → D3 轻松破 `45 ★`
    - D3–D6（1F–2F）：`+30 ~ +40 ★ / 日`（含明信片 `+8~12 ★`）→ D7 轻松破 `160 ★`
    - D7–D13（1F–3F）：`+45 ~ +55 ★ / 日`（连带销售 + 季主题 bonus）→ D14 轻松破 `420 ★`
    - D14–D20（1F–4F）：`+65 ~ +80 ★ / 日`（签名高定单 `+20 ★`）→ D21 稳达 `900 ★`
- **双曲线示意图**（D1 / D3 / D7 / D14 / D30 累计声望与对应楼层锚点）：

```mermaid
xychart-beta
    title "FLEUR 30-Day Cumulative Fame Curve (Target Casual Pace)"
    x-axis ["D1 (1F)", "D3 (2F)", "D7 (3F)", "D14 (4F)", "D21 (5F)", "D30 (Show+)"]
    y-axis "Cumulative Fame (Stars)" 0 --> 1600
    bar [18, 52, 175, 445, 920, 1480]
    line [18, 52, 175, 445, 920, 1480]
```

### 3.5 高复用低成本内容策略（死守 64 MB 显存与小团队产能）

小团队绝对不能靠“每层重做 50 个新 GLB”支撑 D30 留存。采用 **「骨架/网格不动，参数与语义做乘法」** 的 4 级复用公式：

1. **服装 SKU 乘法（8 网格 → 16 → 64+ 视觉观感）**：复用现有 8 类精模 GLB，通过 `materialVariantId`（色相/粗糙度/织物微法线平铺）+ **4F 600 点矢量印花贴图合成**（运行期动态覆写至前片 UV）产生几乎无限的差异化视觉。
2. **楼层空间变奏（共享模块化组件库）**：2F–4F 复用 `fleur_main_shell_v3.glb` 的石灰石/人字拼/黄铜框架语汇，通过局部道具组合（如 `prop_jewelry_case`、`prop_fitting_room`、`prop_chandelier`）、色温 LUT 与壁面材质切换建立强辨识度；仅 **5F 大皇宫 T 台** 作为独立高光场景包按需懒加载。
3. **VIP 角色复用**：6–8 位常客直接使用 `17` 号归一化后的写实人物基座 + 换装材质切换 + `15` 号独立明信片口吻，零额外高模头模制作债。
4. **主题季零发包轮换**：通过 JSON 配置驱动 `seasonConfig`（光源色温、橱窗主推 `styleTags`、背景花艺/挂画贴图、委托文本池与周赛评委权重），线上阶段仅需下发 `< 10 KB` JSON 即可换季。

---

## 四、给 `10-local-core` 的今日数据接缝清单（确保 Stage 5–6 不返工）

严格对接 [10-local-core.md](10-local-core.md) 的 **Decider 纯函数 + Event Sourcing + Valibot v1 + Dexie v4** 架构。本期 **1F 垂直切片无需实现 2F–5F 业务规则**，但必须在 Stage 5 冻结 `packages/shared-core` 时 **一次性预留以下表结构、字段与接缝枚举**，避免 Stage 6 扩层/接入 `15`/`18` 号功能时推翻重做存档迁移。

### 4.1 必须现在就预留进 `BoutiqueState` 的根字段

```ts
// 建议挂入 packages/shared-core/src/domain/state.ts（本期默认空集合/1F 激活）
export interface MetaRetentionSlice {
  /** 当前已解锁楼层清单（1F 垂直切片默认 [1]） */
  unlockedFloors: readonly (1 | 2 | 3 | 4 | 5)[];
  /** 当前所在楼层（供单层挂载与离线结算倍率读取） */
  activeFloor: 1 | 2 | 3 | 4 | 5;
  /** 温和离线结算锚点（epoch ms，严禁信任客户端大跳变，受 clamp 保护） */
  lastActiveAtMs: number;
  /** 当次待确认的温和离线小票（null 表示已收下，不强弹） */
  pendingOfflineReceipt: OfflineReceipt | null;
  /** 每日委托明信片队列（对接 15 号；上限 maxPending=3，无断签惩罚） */
  commissions: readonly CommissionCard[];
  /** 常客 VIP 好感图鉴（key = vipId，如 "vip_sophia" | "vip_mei" | "vip_kenji"） */
  vipBonds: Readonly<Record<string, VipBondRecord>>;
  /** 当前主题季状态（轮换周期 ID + 已收集档案印章） */
  seasonState: SeasonState;
  /** 原创 600 点矢量签名款库（<2 KB 序列化契约，供 4F/5F 与 18 号互访共享） */
  signatureGarments: readonly VectorSignatureGarment[];
  /** 5F 时装周秀场历史记录（本期空数组） */
  runwayHistory: readonly RunwayEntrySummary[];
  /** 异步好友名店街已收藏名片（本期仅本地导入或官方预设） */
  streetBookmarks: readonly StreetVisitCard[];
}
```

### 4.2 核心子结构契约（含 `<2 KB` 矢量签名款格式）

```ts
export interface CommissionCard {
  id: string;
  vipId: string;                     // 对接 15 号常客 ID
  issuedDay: number;                 // 游戏内营业日
  letterKey: string;                 // 委托文稿索引（2–3 句短文，不含大段正文入存档）
  requiredTags: readonly string[];   // 如 ["evening", "quiet_lux"]
  preferredFabricId?: string;
  status: 'unread' | 'active' | 'fulfilled' | 'archived';
  rewardFame: number;
  rewardSealId?: string;             // 季节/档案印章，不设绝版死锁
}

export interface VipBondRecord {
  vipId: string;
  affinityXp: number;
  level: 0 | 1 | 2 | 3 | 4;          // 路过 -> 熟客 -> 知己 -> 灵感缪斯 -> 秀场席位
  visitCount: number;
  giftedSkuIds: readonly string[];   // 常客回访时随机穿回玩家曾推荐的款式
  unlockedStoryIds: readonly string[];
  lastVisitedDay: number;
}

export interface SeasonState {
  seasonId: 'left_bank_rain' | 'seine_sun' | 'opera_night' | string;
  startedAtDay: number;
  cycleDays: number;                 // 默认 14 或 21
  windowShowcaseSkuId: string | null;// 联动 1F window_poster 橱窗位
  archiveSeals: number;              // 往季档案返场兑换印章
}

export interface OfflineReceipt {
  fromMs: number;
  toMs: number;
  cappedHours: number;               // clamp(elapsedHours, 0.25, 8)
  earnedCash: number;
  earnedFame: number;
  staffNoteKey: string;              // 温润留字索引
  doubledByOptionalAd: boolean;      // 对接 13 号 AdAdapter（100% 自愿，默认 false）
}

/** 硬指令 #14 关键接缝：严格 < 2 KB（UTF-8 JSON <= 1800 B，Base64+Deflate 更小） */
export interface VectorSignatureGarment {
  sigId: string;
  baseSkuId: string;                 // 映射 8 类精模之一
  materialVariantId: string;         // 底布 PBR 法线/色卡
  authorHandle: string;              // <= 24 字符
  paletteHex: readonly string[];     // 最多 4 色
  /** 归一化矢量笔触：最多 600 个量化定点 [dx, dy, penState]，严禁存 PNG DataURL */
  packedStrokesB64: string;
  strokePointCount: number;          // <= 600，Valibot 强校验上限
  byteSize: number;                  // <= 1800 B，入库硬拦截超限载荷
  createdAtDay: number;
  wornCount: number;                 // 异步互访“被穿走/点赞”计数
}

export interface RunwayEntrySummary {
  showId: string;
  seasonId: string;
  submittedLookIds: readonly [string, string, string];
  scores: { theme: number; craft: number; original: number; vip: number; total: number };
  rankTier: 'emerging' | 'notable' | 'golden_shears' | 'grand_palais';
  completedAtDay: number;
}

export interface StreetVisitCard {
  shareCodeId: string;
  shopName: string;
  ownerHandle: string;
  showcaseSeasonId: string;
  featuredGarment: VectorSignatureGarment; // 直接内嵌 <2 KB 签名款，离线也能逛
  liked: boolean;
  savedAtMs: number;
}
```

### 4.3 Dexie v4 新增对象仓库 / 索引与 `DomainEvent` 预留清单

| 分类 | 今日必须预留项 | 作用与防返工理由 |
| :--- | :--- | :--- |
| **Dexie v4 `stores` 版本 1 表预留** | 在 `snapshots` / `eventLog` / `idempotencyKeys` 之外，预留轻量索引表：<br>- `signatureGarments: 'sigId, baseSkuId, createdAtDay'`<br>- `streetBookmarks: 'shareCodeId, savedAtMs'` | 防止大体积矢量画稿或导入的好友名片反复拖慢主 `snapshot` 序列化，且未来可直接增量同步。 |
| **`DomainEvent` 枚举占位** | `FLOOR_UNLOCKED`、`COMMISSION_ISSUED`、`COMMISSION_FULFILLED`、`VIP_BOND_CHANGED`、`SEASON_ROTATED`、`OFFLINE_RECEIPT_CLAIMED`、`SIGNATURE_GARMENT_SAVED`、`RUNWAY_SHOW_SCORED`、`STREET_CARD_IMPORTED` | Stage 5 仅写 1F 用到的前 4 个核心 handler；保留事件联合类型签名后，历史 EventLog 重放与未来服务器回放无需推翻 Schema。 |
| **`DomainErrorCode` 增量预留** | `E_FLOOR_LOCKED`、`E_PAYLOAD_TOO_LARGE`（`> 1800 B` 签名载荷拒收）、`E_COMMISSION_LIMIT`（超过 3 封）、`E_SIGNATURE_INVALID` | 与 `10-local-core.md` 既有 17 码统一收口于 `contracts/errors.ts`，保持单一来源。 |
| **`TransportAdapter` 扩展接缝** | 维持 `10` 号 `dispatch(envelope)` 单一入口不变；额外在只读查询口预留 `exportShareCard(sigId)` / `importShareCard(encoded)` 签名（本期纯本地编解码）。 | 未来接 `18` 号好友名店街服务端时，调用方零修改。 |
| **`AdAdapter` 账本接缝** | `OFFLINE_RECEIPT_CLAIMED` 事件带可选 `adReceiptId?: string` 幂等键（对接 `13` 号，防重复双倍入账）。 | 与 `10` 号 `idempotencyKeys` 天然合流，保证日结翻倍 100% 幂等且默认免费领取。 |

---

## 五、开源留存 / 任务图参考（严格遵循硬指令 #10）

> **隔离声明**：以下开源项目均为 **MIT 许可**，仅作为架构语义与离线校验参考。若 Stage 5–6 决定引入辅助工具脚本，**必须仅下载/隔离放入本仓库 `.studio-vendor/` 并在 [VENDOR-REGISTRY.md](../VENDOR-REGISTRY.md) 登记 commit 与 `LICENSE`**。**绝对禁止**执行任何全局安装（`npm -g` / `~/.gemini` / `~/.codex`）。

| 仓库 / 项目 | 许可 | 2025–2026 状态 | 本项目参考用途（是否进运行时） |
| :--- | :---: | :--- | :--- |
| **`statelyai/xstate`**<br>https://github.com/statelyai/xstate | **MIT** | 活跃维护（v5，核心包与 Actor 模型持续 MIT） | **语义参考（不强塞进运行时内核）**：遵循 `10-local-core.md` 选型（经营域坚持纯函数 Decider），仅借鉴 XState 的状态转移表与 guard 思维校验 `CommissionCard`（`unread → active → fulfilled → archived`）与 `RunwayShow` 阶段合法转换，杜绝非法跳状态。 |
| **`graphology/graphology`**<br>https://github.com/graphology/graphology | **MIT** | 活跃维护（JS/TS 标准图结构与算法生态） | **离线拓扑校验工具参考（开发期隔离）**：用于将 `1F→5F 解锁条件 + VIP 好感支线 + 主题季委托前置` 建模为 DAG 有向无环图，在 Vitest 单测中检测死锁/成环依赖与不可达楼层，**不进首屏客户端包体**（守护移动端首屏与 64 MB VRAM 预算）。 |

---

## 六、Stage 2 跨岗位协同确认项

1. **致 `10-local-core`**：请在 Stage 5 建仓时核定 `MetaRetentionSlice` 与 `VectorSignatureGarment`（`<= 1800 B`）入 `packages/shared-core/src/domain/state.ts` 与 Dexie v4 `version(1)` 索引表。
2. **致 `15`（轻剧情与 VIP 常客文案）**：对齐 `vipId` 命名规范（`vip_sophia` / `vip_mei` / `vip_kenji` 等）、`letterKey` 委托短文模板（2–3 句限制）与 `staffNoteKey` 离线留字表。
3. **致 `13`（商业化与前 15 分钟节奏）**：对齐温和离线小票左下/右下静奢纸签 `AdAdapter` 入口（零强弹、默认全额免费领取、自愿翻倍携带幂等 `adReceiptId`），并核对 D1 2/5/12 分钟节奏与 D3 2F 解锁门槛的现金流衔接。
4. **致 `18`（联机流畅性与异步互访）**：对齐 `VectorSignatureGarment` 的 `<2 KB` 编码格式与 `StreetVisitCard` 字段，确保本地导入/导出码与未来服务端目录无缝同构。
5. **致 `12`（玩家体验批判官）**：在 Stage 4/7 走店评审时，顺手把「D1–D3 是否有想回来看信的温柔悬念」「小票是否像巴黎精品店而非页游弹窗」纳入主观体验 critique。

---

## 七、外部核验来源（2025–2026 `search_web`）

1. **GameAnalytics 2025–2026 移动端游戏留存基准**（跨品类 D1 ~22%、D7 ~3.4–3.9%、D30 ~0.7–0.8% 与 iOS/Android 分布差异、Classic vs RollingRetention 口径）：
   - `gameanalytics.com`、`gamestats.ai`、`galaxy4games.com`、`asomehdi.com`
2. **海外模拟经营 / 换装 / Tycoon 细分基准与 Adjust / Tenjin 归因洞察**（D1 32–38%、D7 10–14%/模拟 14–22%、D30 3–5%+，以及素材预期差与 Live-Ops 诊断框架）：
   - `gametactics.io`、`appagent.com`、`playableadsmaker.com`
3. **2025–2026 微信小游戏与国内女性向/模拟经营行业报告**（MAU 5–6.5 亿、女性占比 ~47%、模拟/换装小游戏次留 35–45%→50–60%、七留 10–15%→18–25%、30 留 3–6%→8–12%+ 及长青化/UGC 趋势）：
   - `36kr.com`、`huxiu.com`、`questmobile.com.cn`、`jiemian.com`、`pingwest.com`、`163.com`
4. **开源许可与项目状态核验**：
   - `statelyai/xstate`（MIT）：https://github.com/statelyai/xstate
   - `graphology/graphology`（MIT）：https://github.com/graphology/graphology
