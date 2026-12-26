# 09 · 音频与实体拟音调研报告（`09-audio-foley`）

- **日期**：2026-12-27（`rebuild/fleur-v2` · Stage 1 + 硬指令 #10）
- **责任岗位**：09 号员工 · 音频与实体拟音设计师
- **美学基准**：巴黎左岸静奢精品店（The Row / Lemaire / Aesop 气质）——**实体材质拟音优先、严格克制，零廉价街机叮咚**；首屏流畅加载零阻塞（对齐 `CHARTER.md` P0 与 `t3_firstInteractiveMs`）。
- **核心结论**：放弃重型音频框架与半停更的 Howler.js，采用 **原生轻量 TypeScript Web Audio 封装（`< 400 行`，零运行时依赖）+「程序化合成（零下载）+ 短实体采样（延迟解码）」混合管线**；总音频预算严格控制在 **≤ 1.5–1.8 MB**（硬上限 2.0 MB），**0 KB 阻塞首屏**。

---

## 一、2025–2026 Web Audio 与小游戏音频工程调研

### 1.1 方案选型：Howler.js vs 原生轻量封装 vs `AudioWorklet`

| 维度 | `goldfire/howler.js` (v2.2.3) | 原生 Web Audio 轻量封装（**推荐**） | `AudioWorklet`（**按需辅用**） |
| :--- | :--- | :--- | :--- |
| **2025–2026 维护状态** | 半停更 / 极低频维护（长期停留在 v2.2.3，社区积压大量现代 Safari/iOS issue） | 浏览器原生标准，持续演进 | 浏览器原生标准，Safari 14.1+ / Chrome / Firefox 均已稳定 |
| **包体成本** | ~30 KB（含 HTML5 Audio 回退与历史兼容代码） | ~4–6 KB TS 源码（单文件 `< 400 行`，Tree-shakable） | ~2–3 KB 独立 processor 脚本（懒加载） |
| **DSP 与空间能力** | 基础增益/立体声/Audio Sprite；不支持自定义节点图与程序化拟音 | 完整节点图：`BiquadFilter` / `ConvolverNode` / `PannerNode` / `DynamicsCompressor` / 程序化合成 | 独立音频渲染线程运行自定义 DSP（颗粒丝绸摩挲、柔和粉红/棕噪声过滤） |
| **iOS 18+ 静音拨片控制** | 需业务层额外手工适配 `navigator.audioSession` | 内建首手势解锁 + `audioSession.type = 'playback'` | 依赖宿主 `AudioContext` 生命周期 |
| **结论** | **不采纳**（无净收益，增加冗余依赖与维护盲区） | **Stage 3–6 主方案** | **仅作可选扩展**：若主线程在移动端帧紧张，可将持续织物/氛围噪声迁入独立线程 |

### 1.2 iOS Safari 18+ 首次手势解锁与静音拨片踩坑

> 来源核验：`developer.apple.com`、`webkit.org`、MDN、`joellof.com`（2025–2026 实测）。

1. **硬件静音拨片（Silent Switch）默认静音陷阱**：
   - iOS Safari 上 Web Audio 默认走 `"ambient"` 会话类别，拨动侧边静音键后所有声音被静默屏蔽。
   - **正解**：在用户首次交互回调内，先做特性探测并设为 `'playback'`（纯输出不涉及麦克风）：
     ```ts
     if ('audioSession' in navigator) {
       (navigator as Navigator & { audioSession: { type: string } }).audioSession.type = 'playback';
     }
     ```
   - 该属性在 WebKit/Safari iOS 16.4+（含 iOS 18+）受支持，桌面 Chrome/Firefox 忽略即可（不可假设全局存在）。
2. **`AudioContext` 自动播放挂起（Suspended）与 `interrupted` 恢复**：
   - 在首个 `pointerdown` / `touchstart` / `keydown`（非 `click`，以降低首声延迟）中调用 `ctx.resume()`，并播放 1 帧静音 `BufferSource` 预热底层硬件通道。
   - 必须监听 `visibilitychange` 与 `ctx.onstatechange`：切后台/来电后 iOS 会将状态置为 `'interrupted'` 或 `'suspended'`，回前台后在下一次手势内自动恢复。
3. **音频编码与容器兼容陷阱（Safari 18.4 关键节点）**：
   - **Safari 18.4+**（iOS/iPadOS 18.4、macOS 15.4、visionOS 2.4，2025 年初）已正式原生支持 **Ogg Opus / Ogg Vorbis** 及更完整的 **WebM/Opus**。
   - **容器倒挂陷阱**：同一 Opus 编码放进 MP4/ISOBMFF 容器时，`<audio>` 可播但 `decodeAudioData()` 在部分 Safari/CoreAudio 版本仍可能报错；放进 **Ogg / WebM** 容器反而更稳健。
   - **推荐渐进格式策略**：
     - 现代 Chromium / Firefox / Safari 18.4+：主用 **`.ogg`（Opus，单声道拟音 32–48 kbps，立体声氛围 48–64 kbps）**——音质/体积比远优于 MP3。
     - iOS `< 18.4` 与旧版 Safari 回退：**`.m4a`（AAC-LC，单声道 48–64 kbps）**——Apple 硬件解码最省电稳定。
     - 是否再备 `.mp3`：仅针对极端老旧内核作可选兜底（不计入主包或按探测条件单选下载，避免重复占位）。
   - **解码策略**：通过 `ctx.canPlayType` 或轻探测（如 `audio.canPlayType('audio/ogg; codecs="opus"')`）选定**唯一**格式 URL；`fetch` 后用 `decodeAudioData()` 仅在首次需要或首屏空闲期解码，避免阻塞主线程。

---

## 二、FLEUR 1F 静奢实体拟音矩阵（Tactile Foley Palette）

> **声音审美铁律**：所有交互反馈均源自真实物理材质（橡木、粗麻、拉丝黄铜、真丝/羊绒、重磅棉纸、石材/瓷盘）。**禁用**高频正弦叮咚（> 2 kHz 无阻尼纯音）、上升琶音金币声、8-bit 脉冲与过长延迟尾音。

| ID | 交互事件 | 材质与听感描述 | 实现方式 | 主频段 (Hz) | 时长 (ms) | 防重复 / 随机化 | 包络 / 关键参数 | 对接模块 / 触发源 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `F-STEP-WOOD` | 橡木地板脚步 | 软底皮鞋踏在实木人字拼板，温润木腔共鸣、无尖锐鞋跟咔嗒 | 3 变体短采样 + 低通微调 | 80–600（木腔 140–240） | 90–140 | 3 变体轮换不连重；音高 `±4%`；音量 `±1.5 dB` | Attack 4ms / Decay 90ms / LPF 1.4 kHz | `06`/`07` 步态相位（Foot-Down IK 阈值，与步行速度正相关） |
| `F-STEP-RUG` | 粗麻地毯脚步 | 厚实天然黄麻与羊毛织物的闷实踩压摩擦 | 程序化带通粉噪（或 2 变体采样） | 60–320 | 110–160 | 音高 `±6%`；过滤中心 `±15%` | Attack 12ms / Decay 120ms / BPF 220 Hz (Q=0.9) | `06`/`07` 地面材质分区射线标签（`wood` / `rug`） |
| `F-RACK-BRASS` | 衣架黄铜滑轨撞击 | 空心拉丝黄铜杆与实木衣架钩的克制轻碰，短促清脆无长鸣 | 混合（程序化 FM 双谐波 + 微噪声瞬态） | 1,400–3,800（主峰 ~2,150） | 65–130 | 音高 `±5%`；谐波失谐比微扰；音量随拖拽速度缩放 | Attack 1ms / Exp Decay 60–110ms / HPF 600 Hz | 浏览/拨动成衣挂杆、切换悬停SKU |
| `F-FABRIC-SILK` | 丝绸摩挲/提拉 | 轻薄真丝顺滑掠过指尖的柔和嘶响 | 程序化白噪→高架柔切 + 双共振峰扫频 | 1,800–6,500 | 160–280 | 扫频方向与时长 `±18%`；防连发冷却 120ms | Attack 35ms / Release 140ms / 柔和带通 3.2 kHz→2.1 kHz | 试穿/拾取丝绸、衬衫、连衣裙品类 |
| `F-FABRIC-WOOL` | 羊绒/呢料摩挲 | 厚实绒面纤维的温厚低频摩擦，干燥克制 | 程序化棕/粉噪 + 慢速幅度调制 | 250–1,400 | 220–380 | 音高/带宽 `±12%`；冷却 140ms | Attack 50ms / Release 180ms / LPF 1.6 kHz | 试穿/翻阅大衣、针织、羊绒品类 |
| `F-STAMP-PRESS` | 600 点矢量印花烫印 / 布料压印 | 热压机/黄铜印模压入棉麻布料的沉稳“噗—哒”轻响 | 混合（低频正弦下潜 110→55Hz + 纸纤维短噪） | 55–450 + 1.2–3k 微嘶 | 180–260 | 音高 `±3%`；热压尾噪随印花点密度线性微调 | Attack 3ms / Body Decay 90ms / Steam-like Tail 140ms (LPF 2.8k) | 定制台 600 点矢量印花生成 / 确认压印 |
| `F-BAG-FOLD` | 重磅纸袋折痕 | 280g 无涂布棉纸折角、展开与轻晃 | 2–3 变体短采样 | 400–3,200 | 240–420 | 变体轮换；音高 `±4%` | Attack 15ms / Natural Decay | 收银台打包动效 |
| `F-TRAY-BRASS` | 铜牌/凭证落盘 | 实心黄铜铭牌/黑胶卡轻落在大理石或皮革托盘上的低沉顿响 | 程序化短瞬态 + 模态共振器（非金属刺耳铛声） | 180–1,200（皮革阻尼） | 85–150 | 音高 `±3.5%` | Attack 2ms / Exp Decay 75ms / LPF 2.4 kHz | 递交单据、放入收银托盘、切换挂牌 |
| `F-POS-TICK` | 刷卡/核销轻滴 | 欧洲高端精品店静音 POS 的单一温润木质/柔弦确认音（极克制，**禁止尖锐哔声**） | 程序化双音正弦/三角柔波（纯五度或单音 F5→C5 微弱淡出） | 698 / 523（低音量 `-18 dBFS`） | 110–160 | 无连击叠加；最小间隔 250ms | Attack 6ms / Exp Decay 120ms / LPF 1.8 kHz | 结账完成（唯一允许的轻旋律提示） |
| `F-UI-TICK` | 极简 HUD 轻触 | 类机械相机快门微动/硬纸卡片边缘轻点 | 程序化 12ms 过滤脉冲噪声 | 700–2,200 | 18–32 | 音高 `±6%`；冷却 45ms | Attack 1ms / Decay 20ms | 抽屉开合、标签切换（严格低于主拟音 `-6 dB`） |
| `A-ROOM-BED` | 左岸低音量室内氛围 | 极低存在感的空调微风、远处街区闷沉白噪与偶发木梁细微热胀（无洗脑循环 BGM） | 单条无缝循环 `.ogg`（Opus 48 kbps）或程序化超低频滤波粉噪 | 45–1,200（中高大幅衰减） | 24–32s 无缝循环 | 双通道交叉淡入；切后台自动淡出至 0 | 总电平 **-28 至 -24 LUFS**（随时可一键静音） | 进店且完成首次手势解锁后 1.5s 淡入 |

**总线母带处理链（Master Bus，全原生节点）**：
`[各声道 Gain/Panner]` → `ConvolverNode（超短 0.35s 精品店木石小厅脉冲响应，干湿比 Wet 12–18%）` → `BiquadFilter（Highpass 40 Hz 去超低频轰鸣）` → `DynamicsCompressor（threshold -12 dB / ratio 3:1，防多顾客同时触发爆音）` → `Master Gain（默认 0.75，用户可调 + 一键静音）`。

---

## 三、资源预算与零卡顿加载策略

### 3.1 总预算分配（硬上限 ≤ 2.0 MB，目标 ≤ 1.4 MB）

| 资源组 | 策略 | 编码 / 格式 | 目标体积 | 首屏加载？ |
| :--- | :--- | :--- | :--- | :--- |
| **核心拟音合成器**（黄铜滑轨 / 丝绸 / 羊绒 / 压印 / 铜牌 / 刷卡 / UI 轻触） | **纯 Web Audio 程序化合成**（零音频文件请求） | TypeScript | **0 KB**（源码 ~5 KB） | 否（手势后懒建 `AudioContext`） |
| **空间 IR 短脉冲**（精品店 0.35s 木石混响） | 程序化衰减过滤噪声生成 `AudioBuffer`（或 12 KB mono） | 运行时生成 | **0–15 KB** | 否 |
| **核心实体采样包**（木地板×3、粗麻×2、纸袋折痕×2） | 合并为单个 **Audio Sprite**（单次 HTTP 请求，避免多连接开销） | Ogg Opus 40 kbps（回退 M4A 56 kbps） | **~120–220 KB** | 否（首屏可交互后空闲加载） |
| **左岸室内氛围床**（`A-ROOM-BED`，28s 无缝循环） | 单文件流式/异步 fetch | Ogg Opus 48 kbps stereo（回退 M4A 64 kbps） | **~180–260 KB** | 否（解锁后延迟 500ms 拉取并 1.5s 淡入） |
| **预留扩展位**（后续 2F/试衣间/四季雨声） | 按场景分包懒加载 | Ogg Opus | **≤ 900 KB** | 否 |
| **当前 1F 合计** | — | — | **~300–500 KB**（远低于 1.5–2.0 MB 预算） | **首屏阻塞：0 KB** |

### 3.2 与 `t3_firstInteractiveMs` 解耦的三阶段加载时序

1. **Stage A — 首屏框架与渲染就绪（0 KB 音频开销）**：
   - 不发任何音频 `fetch`、不创建 `AudioContext`、不解码 `AudioBuffer`。
   - 仅绑定轻量 `pointerdown` / `keydown` 一次性解锁监听器（`< 1 KB`）。
2. **Stage B — 首次用户手势瞬间（< 2 ms 同步开销）**：
   - 设置 `navigator.audioSession.type = 'playback'`（特性探测）。
   - 创建并 `resume()` `AudioContext`；立即初始化纯程序化合成模块（此时 `F-UI-TICK` / `F-RACK-BRASS` / `F-FABRIC-*` 已 100% 可用，零网络等待）。
3. **Stage C — `requestIdleCallback` 错峰加载采样（不抢主线程解码）**：
   - 后台异步 `fetch` 实体采样 Sprite（~180 KB）→ `decodeAudioData()`；在 Sprite 就绪前，若触发脚步声先以程序化噪声瞬态平滑兜底，无静音断层。
   - 氛围床 `.ogg` 完成后 1.5s 指数淡入；低内存/弱网下可按策略跳过氛围床采样，改用纯程序化低通粉噪氛围。
   - **并发声部上限**：移动端同时活跃发声节点 ≤ 12 个；脚步声按距离衰减（`> 8m` 的 Crowd 不发声），杜绝多 NPC 噪音糊成一团与 GC 尖峰。

---

## 四、硬指令 #10：`.studio-vendor/` 隔离 GitHub 候选清单

> 以下候选仓库均经 `search_web` 核验存在，许可清晰（MIT / CC0），**仅建议作为工作区 `.studio-vendor/` 隔离源码/配方参考，严禁全局安装**。

| 拟登记 ID | 类别 | 名称 | 来源 GitHub URL | 许可 | 本地拟放路径 | 入库价值 / 审核建议 |
| :---: | :---: | :--- | :--- | :---: | :--- | :--- |
| `V-09-1` | `ref`/`tool` | **`eakbulut/foley`** | `https://github.com/eakbulut/foley` | **MIT** | `.studio-vendor/refs/foley/` | 零音频文件、纯 Web Audio 实时合成 UI/交互拟音库，内置 **humanization（防重复微扰）** 与空间定位设计，可直接作为 FLEUR 静音克制拟音引擎的结构与参数参考。 |
| `V-09-2` | `ref`/`tool` | **`maximilianfeix/plinkfx`** | `https://github.com/maximilianfeix/plinkfx` | **代码 MIT / 音效定义 CC0 1.0** | `.studio-vendor/refs/plinkfx/` | ~180 条极简参数化程序音效配方 + 轻量 Web Audio 播放器与离线 WAV/OGG 导出 CLI；可借鉴其“参数即资产”配方架构与离线导出验证工作流（*注意：严禁照搬其复古 8-bit 预设，仅取引擎与过滤/包络结构*）。 |
| `V-09-3` | `ref`（备选） | **`KilledByAPixel/ZzFX`** | `https://github.com/KilledByAPixel/ZzFX` | **MIT** | `.studio-vendor/refs/zzfx/` | `< 1 KB` 极简参数数组合成器参考，适合理解单函数无依赖噪声/滤波/包络紧凑编码；默认偏街机风，不直接用于精品店听感。 |

---

## 五、给跨部门协同与 Stage 2/5 契约的接口建议

- **对接 `06`/`07`（角色与运动/步态）**：在步态系统抛出的动画事件中附带 `{ surface: 'wood' | 'rug', weight: 0..1, distanceToCam: number }`，音频引擎按 `Foot-Down` 相位直接触发 `F-STEP-*`，禁止在音频层轮询角色坐标估算步频。
- **对接 `08`（极简 HUD）**：右上角仅放一个极简细线静音/音量图标按钮（零文字堆砌、零弹窗面板），默认跟随首次手势启用低音量拟音。
- **对接 `10`（`packages/shared-core`）**：拟音层仅订阅只读事件总线（`garment.hover` / `garment.select` / `print.press` / `checkout.complete` / `ui.toggle`），不持有业务状态，也不依赖任何服务器或 MCP。
- **对接 `11`/`12`（QA 与体验批判官）**：提供 `window.__fleurAudioDebug`（只读状态快照：`ctxState`、`audioSessionType`、`activeVoices`、`loadedBytes`、`muted`），方便自动化测试断言首屏 `loadedBytes === 0` 及总包体不超 2.0 MB。
