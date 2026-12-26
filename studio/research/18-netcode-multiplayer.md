# 18 号报告：联机同步与网络稳定性架构规范（Stage 1）

- **岗位**：18 号员工 · 联机同步与网络稳定性架构师（`18-netcode-multiplayer`）
- **分支 / 阶段**：`rebuild/fleur-v2` · Stage 1 前沿调研与协议契约设计
- **对齐前提**：
  - [CHARTER.md](../CHARTER.md)（硬指令 #1 服务器暂缓、#10 开源库隔离复用禁全局安装、#14 本地 0 延迟单店 + 2–4 人实时串门/协同/5F 秀场 + `<2 KB` 异步签名款精品街）
  - [10-local-core.md](10-local-core.md)（纯本地 `Decider + EventLog + Dexie v4`、`commandId` 幂等键、原版 `TransportAdapter` 接缝）
  - [07-controls-feel.md](07-controls-feel.md)（`LocomotionFrameState` 胶囊体速率、`timeScale` / `strideScale` / `orientationWarpRad` / `headbobPhase` / `inertializeSeq` 接口）
- **工程红线**：本期（Stage 5/6）**不部署任何联网服务器**；先冻结 `TransportAdapter` v1.0 契约与纯本地双端弱网抖动模拟器，Stage 6 后零重写平滑接入真实服。单文件 `< 400 行`，TS `strict: true`。

---

## 一、2025–2026 Web / 小游戏轻量联机技术选型调研（已核验）

### 1.1 房间框架对比：Colyseus 0.16/0.17 vs PartyServer + Cloudflare DO

| 维度 | **Colyseus 0.16 / 0.17**（MIT） | **PartyServer (`partyserver`) + Cloudflare DO**（ISC） | 对《人靠衣装 · FLEUR》适配结论 |
| :--- | :--- | :--- | :--- |
| **生态现状 (2026)** | 活跃演进，升级 `@colyseus/schema` v4.x，引入 `StateView` / `@view` 与实验性 WebTransport | **2026 年 10 月托管 PartyKit (`*.partykit.dev`) 已正式关停**，官方继任者为直连 Cloudflare 的 `partyserver` (`0.5.x`) + `wrangler` | **L2 实时房优选 Colyseus**（或纯 DO 房间）；注意避开旧版 `partykit` CLI |
| **同步带宽效率** | `@colyseus/schema` 原生 Delta 编码：100 实体初始快照 `~2.5–2.7 KB`，单实体位置补丁 **`~9 B`**，50 实体 `~340–350 B`；默认 `patchRate = 50ms (20 Hz)` | 无内置游戏级 Schema Delta，需自行搭配二进制编码 / MessagePack / DataView | 2–4 人精品店房间单帧极小，两者均可轻松 `< 1 KB/s/人` |
| **AOI / 裁剪** | 内置 `StateView` / `@view` 按客户端隔离可见集合 | 需手工维护连接映射按房间/楼层分发 | 1F–5F 多层房间按 `floorId` 分区广播即可 |
| **空载成本与休眠** | 常驻 Node.js / `uWebSockets.js` 进程（单机高 CCU 极强，但空房占内存） | **WebSocket Hibernation API**：房间无消息时从内存卸载，不收 Duration 费；用 `serializeAttachment/deserializeAttachment` 保存连接元数据 | 串门/异步访客极度稀疏场景下，**DO Hibernation 成本优势碾压**；实时秀场高频 20 Hz 场景 Colyseus 更省心 |
| **国内/微信小游戏直连** | 国内云主机直连稳定，低 RTT（`20–60 ms`），易过 ICP/wss 域名白名单 | Cloudflare 边缘在国内移动端常遇跨境抖动/高 RTT | **国区/微信小游戏主推国内自建 Colyseus (wss) / 轻量 WS 网关**；海外静态演示可复用 PartyServer + DO |

> **选型拍板**：因核心业务层通过 `TransportAdapter` v1.0 与传输实现完全解耦，**Stage 6+ 生产后端默认选型「国内 wss 轻量房（Colyseus 0.17 / `uWebSockets.js`）+ 同构 TS 共享 `packages/shared-core`」**；边缘无状态签名街（L3）走 CDN / Workers 静态化缓存；海外或低频房可无缝切换 `PartyServer + DO`。

### 1.2 传输协议：WebTransport vs WebSocket

| 特性 | WebSocket (TCP / TLS) | WebTransport (HTTP/3 / QUIC / UDP) |
| :--- | :--- | :--- |
| **2026 浏览器支持** | 全端 100% 通用（含旧 iOS、Android WebView） | **Safari 26.4 (iOS/iPadOS/macOS) 已上线，达成 Baseline** |
| **微信 / 抖音小游戏** | 原生支持（`wx.connectSocket`） | **不支持**（受限于小游戏容器网络栈） |
| **不可靠数据报** | 无（TCP 队头阻塞，丢 1 包卡整条流） | 原生 `sendUnreliable` Datagram + 多路复用 Stream |
| **防火墙 / 运维门槛** | 极低（标准 TCP 443，任意 Nginx/CDN 穿透） | 较高（需 UDP 443 与 HTTP/3 服务端栈，部分政企/校园网限速 UDP） |

**结论**：**WebSocket (`wss://`) 为本期与首发的唯一主干传输**（微信小游戏 + 全 iOS 版本 100% 覆盖）；`TransportAdapter` 在契约层原生拆分 **可靠通道 (`sendReliable`)** 与 **可丢弃通道 (`sendVolatile`)**，未来仅在现代浏览器且 2–4 人实时秀场需要时按特性探测无缝挂载 WebTransport Datagram 作为增强通道（不可靠失败自动降级 WS）。

### 1.3 二进制序列化：`msgpackr` vs `protobuf-ts` vs 零依赖量化 `DataView`

| 方案 | 许可证 | 浏览器 Gzip 体积 | 特点与适用通道 |
| :--- | :---: | :---: | :--- |
| **`kriszyp/msgpackr`** | **MIT** | **`~10.0–10.4 KB`** | 无 Schema 限制、JS/TS 极速、支持 Record Structures；**适合 L1 命令/事件包与 L3 签名街元信息** |
| **`timostamm/protobuf-ts`** | **Apache-2.0** | 视 `.proto` 代码生成大小（可开 `optimize_code_size`） | 强契约整数 Tag、跨语言最佳；本期全栈单源 TS（`shared-core`），引入 `.proto` 编译链略重 |
| **零依赖定长 `DataView` 量化帧** | 自研 | **`0 KB`** | **专供 L2 高频 `10–20 Hz` 位姿快照**：`int16` 坐标（毫米/厘米精度 `±327m`）+ `uint16` Yaw + `uint8` 速度/动画枚举/序号，**单人单帧仅 `24 B`**（4 人同屏 `20 Hz` 裸载荷仅 `1.92 KB/s`） |

**结论**：**L2 高频位姿帧用 `0 KB` 零依赖定长 `DataView` 量化二进制包**；**L1/L2 可靠领域事件与重连对账包用 `msgpackr`（MIT，~10 KB gzip）**；**L3 异步签名款用定制紧凑矢量二进制编码 + Base64URL**（详见 2.3）。

### 1.4 微信小游戏 `wx.connectSocket` 后台挂起与重连五大踩坑

1. **5 秒后台中断铁律**：切后台超过 `5 s` 未完成的网络请求会被强制终止并抛 `fail interrupted`，且后台**禁止**发起新的网络 API 调用。
2. **幽灵连接与延迟 `onClose`**：切后台 JS 线程挂起，TCP 断连回调往往**推迟到 `wx.onAppShow` 回到前台后扎堆触发**，极易误判连接存活或与新重连打架。
3. **短/长切回必须分流**：
   - 离开 `< 30 s`：回到前台先 **延迟 `500 ms`** 等运行时冲刷遗留 `onClose/onMessage`，再发轻量 Ping 心跳探测，存活则继续复用，失败才重连；
   - 离开 `≥ 30 s`：直接视为硬断线，销毁旧 `SocketTask` 并携带 `sessionToken + lastAckSeq` 重新握手补账。
4. **并发上限 5 个 WebSocket**：若未清理旧 `setTimeout`/重连锁，前后台频繁切换会触发“定时器风暴”，迅速打爆 5 连接配额并静默失败。**必须**使用独立的 `SocketTask` 实例（禁用全局 `wx.onSocketMessage`），并加 `isReconnecting` 互斥锁 + 单一重试计时器句柄。
5. **死 socket 调 `send()` 抛错崩溃**：严格维护 `socketState: 'idle' | 'connecting' | 'open' | 'closing'` 状态机，所有 `send()` 守卫状态并包裹 `try/catch`，非 `open` 态的可靠业务命令自动静默落入 L1 本地 Outbox，**绝不丢单或弹窗报错**。

---

## 二、三层稳定性架构（铁律：永不弹“重连转圈”打断经营）

```mermaid
flowchart TB
    subgraph Client["客户端（浏览器 / 微信小游戏）"]
        HUD["极简 HUD（仅右上角 4px 静默状态微点，绝无弹窗转圈）"]
        L1["L1 本地 0 延迟单店权威<br/>Decider + EventLog + opId 幂等 Outbox (Dexie v4)"]
        L2["L2 2–4 人实时位姿 & 协同层<br/>预测 + 100ms Hermite/Slerp 插值 + ≤150ms 外推"]
        L3["L3 异步签名印花精品街<br/>&lt;2 KB 600 点矢量串 + 本地 LRU 缓存"]
    end
    subgraph Adapter["TransportAdapter v1.0（可无缝切换）"]
        LOCAL["LocalLoopback / JitterSim<br/>(Stage 5 无服测试)"]
        NET["WSS / Colyseus / PartyServer<br/>(Stage 6+ 生产)"]
    end
    L1 -->|"Reliable Event (opId + HLC)"| Adapter
    L2 -->|"Volatile Pose 10–20 Hz (24B DataView)"| Adapter
    L3 -->|"HTTPS GET/PUT + ETag"| Adapter
```

### 2.1 L1：本地 0 延迟单店权威（断网如常经营，零重复扣款/刷货）

- **本地先行提交（Local-First Instant Commit）**：进货、上架、改价、收银扫码、找零、日结、VIP 对话等单店命令 **0 ms 同步写入** `10-local-core.md` 的 `Decider -> evolve -> Dexie v4`，画面与音效零等待，**彻底杜绝“正在连接服务器...”遮罩**。
- **`opId` 幂等事件队列（Outbox）**：
  - 每条命令携带全局唯一 **`opId`**（对齐 `10-local-core.md` 的 `commandId`，格式 `${devicePrefix}:${hlcHex}:${seq36}`，避免纯 UUIDv4 在无 `crypto` 环境下报错）。
  - 断网/弱网/后台切回期间，命令静默标记 `syncState: 'pending'` 并按 `localSeq` 顺序持久化到 IndexedDB `outbox` 表。
- **逻辑时钟（HLC + `dt ≤ 4s` 护栏）**：
  - 采用混合逻辑时钟 `HLC = (physicalMs, logicalCounter, nodeId)` 解决玩家手机本地时间快慢或回调回拨导致的事件乱序；
  - 经营推进步长仍受 `10-local-core.md` `clamp(dt, 0, balance.clockMaxDtSeconds = 4s)` 限制，防切后台或改系统时间刷钱/爆仓。
- **恢复增量对账（防重复扣款/刷货）**：
  - 联网恢复时按 `localSeq` 升序分批上传 `outbox`（每批 `≤ 25` 条，带 `baseServerVersion`）。
  - 服务端按 `(playerId, opId)` 查重表执行 **Exactly-Once** 裁决：
    - 若已执行过 → 直接幂等返回原回执（`duplicateAck: true`），绝不二次扣款或二次发货；
    - 若通过 → 推进 `serverVersion` 并返回新回执，客户端删除对应 Outbox 条目；
    - 若出现冲突（如另一设备已卖掉同一件库存）→ 以服务端为唯一权威返回 `conflictPatch`，客户端在下次帧缝静默重放校准本地投影，并仅在极简角落显示轻柔文字提示（如「已同步另一端售出记录」），不打断当前走位。

### 2.2 L2：2–4 人轻量实时串门 / 协同 / 5F 秀场（防瞬移、防滑步）

针对 4G 移动网常见的 **`50–250 ms` 抖动与偶发丢包**，L2 专门针对《人靠衣装 · FLEUR》步行巡店与 5F 走秀场景设计：

1. **双频权威快照**：
   - **巡店串门（1F–4F）**：`10 Hz`（`100 ms` 间隔）量化位姿广播；静止超过 `0.5 s` 降频至 `1 Hz` 心跳保活（省流量与电量）。
   - **5F 巴黎时装周走秀 / 协同抢单**：`20 Hz`（`50 ms` 间隔）高频快照，保证同台卡点走秀与并肩转身丝滑。
2. **本地客户端预测（Client-Side Prediction）**：
   - 本地玩家移动**永远由 `07-controls-feel.md` 运动学胶囊体驱动（0 ms 延迟响应摇杆）**；
   - 发往远端的位姿包携带单调递增 `inputSeq`，服务端回传时带 `lastProcessedSeq`。普通串门模式下不做强硬拉回；仅当与服务端防作弊/墙体碰撞边界误差 `> 0.65 m`（持续 2 帧）时，做 `0.20 s` 平滑指数修正（`lerp`），绝不硬跳瞬移。
3. **`100 ms` Hermite / Slerp 实体插值缓冲 + `≤ 150 ms` 外推上限**：
   - 远端玩家维护固定长度快照环形缓冲（最近 `16` 帧，按服务端时间 `tServer` 排序）。
   - 渲染时钟设定为 **`tRender = tEstimatedServer - 100 ms`**（自适应抖动微调区间 `[80 ms, 140 ms]`）：
     - **正常插值（`t0 ≤ tRender ≤ t1`）**：
       - **位置 `(x, z)`**：采用 **三次 Hermite 样条插值**（利用两端速度矢量 `v0, v1` 作为切线，而非生硬线性 Lerp，转弯轨迹顺滑如真人）：
         $$p(u) = (2u^3 - 3u^2 + 1)p_0 + (u^3 - 2u^2 + u)v_0\Delta t + (-2u^3 + 3u^2)p_1 + (u^3 - u^2)v_1\Delta t$$
       - **朝向 `yaw` / 骨骼目标角**：采用 **四元数最短弧 Slerp**，杜绝 `±π` 跨越时打转 360°。
     - **短时丢包外推（`0 < tRender - t1 ≤ 150 ms`）**：按 `p1 + v1 * dtExtrap * damping`（阻尼系数 `0.85` 随时间衰减）温和外推。
     - **超时安全冻结（`tRender - t1 > 150 ms`）**：**严格封顶 `150 ms` 外推**，立刻速度归零并切回 `idle`（防断线 2 秒时远端好友穿墙漂移到巴黎街外！），待重连快照到达后若距离 `< 1.8 m` 用 `0.22 s` 柔和追齐，若 `≥ 1.8 m` 用 `0.15 s` 淡出→复位→淡入避免鬼畜飞雷神。
4. **防滑步驱动耦合（对齐 `07-controls-feel.md`）**：
   - 远端角色**不直接照抄可能抖动的 `animState` 瞬时帧**，而是用插值后 Hermite 导数算出的真实渲染位移速率 `vRendered` 重新喂给 `LocomotionFrameState` 的 `timeScale / strideScale` 公式，确保 **4G 抖动时远端好友脚底依然严丝合缝贴合木地板，零滑步**！
   - 若远端正在做换装/鼓掌/鞠躬/递衣等离散协同动作，通过 **可靠通道** 发 `{ kind: 'emote', seq, id }` 并触发 `inertializeSeq + 1`。
5. **AOI 裁剪**：
   - 按 `(shopId, floorId)` 划分房间兴趣域；单店仅 `2–4` 人串门时全员同楼层互见；5F 大秀若后续扩展观众席，仅广播 `d ≤ 14 m` 且同楼层活跃角色。
   - 楼层切换时先发 `leaveFloor` / `enterFloor`（可靠），避免无意义渲染跨楼层包。
6. **指数退避无感重连 + 差量 `resync`**：
   - 断线后静默执行 **Full Jitter 指数退避**：`delay = random(0, min(8000, 1000 * 2^attempt))`（覆盖 `1s → 2s → 4s → 8s` 上限），前 `2` 次重试期间 HUD 保持完全静默；第 `3` 次起仅在右上角亮起 `4px` 暖琥珀微点（`syncStatus: 'reconnecting'`），**绝不锁屏弹窗**。
   - 重连成功立刻携带 `{ sessionToken, lastRoomSeq, lastOutboxAck }` 执行 **差量 `resync`**：服务端若仍保有环形日志则仅下发缺失事件；若已滚动淘汰（如断线 > 60s），下发单帧轻量化全量房态快照并平滑重置远端缓冲。

### 2.3 L3：异步签名印花精品街（`< 2 KB` 矢量串与边缘缓存）

为了支持好友精品街海量浏览、零实时房负载与秒开加载，手绘签名印花款**绝不传 PNG/JPEG 位图**，仅传输紧凑矢量笔触指令串：

| 字段 | 编码方式 | 字节估算 |
| :--- | :--- | ---: |
| Header（版本 / 底版 GarmentId / 主色板索引 / 签名哈希） | 定长 16 B | `16 B` |
| 笔触控制元数据（最多 `24` 笔：笔宽/颜色索引/起笔点数） | 每笔 `3 B` | `≤ 72 B` |
| **600 点矢量坐标**（画布归一化 `[0..4095]` 12-bit 量化） | 首点绝对 `3 B` + 后续 **相对差分 ZigZag Varint**（连续笔触均值 `Δ ∈ [-31, +31]`，约 `1.5–2.2 B/点`） | **`~900–1,320 B`** |
| **裸二进制总计** | — | **`~0.98–1.41 KB`**（`< 2 KB` 硬红线余量充足！） |
| **gzip / Brotli 传输体积** | 边缘 CDN 自动压缩 | **`~0.55–0.85 KB`** |
| **Base64URL 字符串（可嵌二维码/分享链/JSON）** | 裸二进制 × `1.33` | **`~1.31–1.88 KB`**（仍严格 `< 2 KB`！） |

- **校验与边缘缓存策略**：
  - 客户端与服务端统一做点数硬上限 `points ≤ 600`、总字节 `≤ 2048 B` 校验（超限立即截断或简化 RDP 抽稀）；
  - 每个发布款分配不可变内容哈希 `signatureId = sha256(bytes).slice(0, 16)`；
  - 精品街单品接口返回 `Cache-Control: public, max-age=31536000, immutable` + `ETag`；榜单列表走 `stale-while-revalidate=60` + 本地 `Dexie` LRU 缓存（最多缓存 `200` 件热款，二次进街 `0 ms` 秒渲染）。

---

## 三、`TransportAdapter` v1.0 完整 TypeScript 接口契约

> 设计原则：**100% 向下兼容** [10-local-core.md](10-local-core.md) 的 `dispatch / subscribe / getReadOnlyState`，同时扩展 L1 Outbox 同步态、L2 实时位姿/协同双通道、L3 异步签名街接口，确保 Stage 5–6 零重构。

```ts
// packages/shared-core/src/contracts/transport.ts
// 兼容 10-local-core.md，统一 opId === commandId

export type SyncConnectionState =
  | 'local_only'     // 本期纯本地模式（永不报错）
  | 'connected'      // 联网就绪
  | 'reconnecting'   // 后台指数退避重连中（HUD 仅显示 4px 微点，不打断经营）
  | 'offline_queued';// 离线但 L1 正常本地落盘排队

export type DomainErrorCode = string; // 由 contracts/errors.ts 精确枚举收口

export interface HybridLogicalClock {
  physicalMs: number;
  counter: number;
  nodeId: string;
}

export interface CommandEnvelope<TCmd = unknown> {
  /** 全局唯一幂等键（兼容 10 号 commandId，别名语义完全一致） */
  commandId: string;
  opId: string;
  shopId: string;
  actorId: string;
  clientTimeMs: number;
  hlc: HybridLogicalClock;
  payload: TCmd;
}

export type DispatchResult<TEvent = unknown> =
  | {
      ok: true;
      version: number;
      events: TEvent[];
      snapshotHash: string;
      syncStatus: 'local_committed' | 'acked' | 'duplicate_ack';
    }
  | {
      ok: false;
      code: DomainErrorCode;
      message: string;
      recoveryHint?: string;
    };

/** L2 可丢弃高频位姿帧（定长 DataView 编码后恰好 24 B / 人 / 帧） */
export interface VolatilePoseFrame {
  peerId: string;
  roomSeq: number;        // 服务端或发送端单调递增序号
  inputSeq: number;       // 客户端本地预测确认序号
  serverTimeMs: number;   // 用于 100ms Hermite/Slerp 渲染时钟对齐
  floorId: string;        // AOI 楼层隔离（1F..5F）
  posX: number;           // 量化精度 0.001 m (int16/int32)
  posZ: number;
  velX: number;           // 供 Hermite 切线与 ≤150ms 外推
  velZ: number;
  yawRad: number;         // 最短弧 Slerp
  /** 与 07-controls-feel.md LocomotionFrameState 对齐的精简运动态 */
  moveSpeed: number;
  animCode: 0 | 1 | 2 | 3;// 0=idle 1=walk 2=fast_walk 3=turn_in_place
  inertializeSeq: number; // uint8 环绕计数，触发动作平滑过渡
}

/** L2 可靠协同事件（换装展示、鼓掌、递衣、5F 秀场评分提交等） */
export interface ReliableRoomEvent<TPayload = unknown> {
  eventId: string;        // 幂等键
  roomId: string;
  floorId: string;
  senderId: string;
  roomSeq: number;
  kind: 'join' | 'leave' | 'floor_change' | 'emote' | 'outfit_swap' | 'runway_score' | 'coop_action';
  payload: TPayload;
  serverTimeMs: number;
}

/** L3 异步签名印花款载荷（严格校验 ≤ 2048 B） */
export interface SignatureGarmentPacket {
  signatureId: string;    // SHA-256 前 16 位十六进制
  authorId: string;
  garmentBaseId: string;
  pointCount: number;     // 硬上限 ≤ 600
  byteLength: number;     // 硬上限 ≤ 2048
  vectorPayloadB64Url: string;
  etag?: string;
  createdAtMs: number;
}

export interface SyncHealthSnapshot {
  state: SyncConnectionState;
  rttMs: number;
  jitterMs: number;
  pendingOutboxCount: number;
  reconnectAttempt: number;
  lastServerSeq: number;
}

export interface TransportAdapter<TState = unknown, TDomainEvent = unknown> {
  readonly mode: 'local' | 'jitter_sim' | 'remote_ws' | 'remote_wt';

  // ===== L1: 本地 0 延迟权威经营 =====
  dispatch(envelope: CommandEnvelope): Promise<DispatchResult<TDomainEvent>>;
  subscribe(listener: (stateVersion: number, events: readonly TDomainEvent[]) => void): () => void;
  getReadOnlyState(): Readonly<TState>;
  flushOutbox(): Promise<{ acked: number; duplicates: number; remaining: number }>;

  // ===== L2: 2–4 人轻量实时串门 / 协同 / 5F 秀场 =====
  joinRoom(roomId: string, floorId: string, sessionToken?: string): Promise<{ ok: boolean; resumeSeq: number }>;
  leaveRoom(): Promise<void>;
  sendVolatilePose(frame: VolatilePoseFrame): void; // 非阻塞 fire-and-forget
  onVolatilePose(listener: (frame: VolatilePoseFrame) => void): () => void;
  sendReliableRoomEvent<T>(event: Omit<ReliableRoomEvent<T>, 'roomSeq' | 'serverTimeMs'>): Promise<{ ok: boolean; roomSeq: number }>;
  onReliableRoomEvent(listener: (event: ReliableRoomEvent) => void): () => void;
  requestResync(lastRoomSeq: number): Promise<void>;

  // ===== L3: 异步签名印花精品街 (<2 KB) =====
  publishSignatureGarment(packet: SignatureGarmentPacket): Promise<{ ok: boolean; signatureId: string; etag: string }>;
  fetchStreetFeed(cursor?: string, limit?: number): Promise<{ items: SignatureGarmentPacket[]; nextCursor?: string }>;

  // ===== 生命周期与无感重连 =====
  getSyncHealth(): SyncHealthSnapshot;
  onSyncHealthChange(listener: (health: SyncHealthSnapshot) => void): () => void;
  /** 微信小游戏 wx.onAppHide / onAppShow 桥接钩子 */
  onAppVisibilityChange(visible: boolean): void;
  dispose(): void;
}
```

---

## 四、「本地双端弱网抖动模拟器」设计（Stage 5 无服自动化验证）

在 Stage 5 **不需要启动任何真实服务器**，在 `packages/shared-core/tests/` 与开发调试层内实现纯内存 **`LoopbackJitterTransport`**，让两份独立的客户端引擎（`clientA` 房主 + `clientB` 访客）通过同一条可编程损伤管道互联。

### 4.1 故障注入参数矩阵

| 场景 Preset | RTT 均值 | 抖动 (Jitter) | 随机丢包率 | 乱序 / 断线注入 | 验证目标 |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **`normal_wifi`** | `30 ms` | `±10 ms` | `0%` | 无 | 基线黄金帧率与流畅度 |
| **`mobile_4g_stress`（默认必测）** | **`150 ms`** | **`±60 ms`** | **`3%`** | **`5 s` 完整断线 + 恢复** | **硬性验收线**（防瞬移、防滑步、零丢单） |
| **`subway_drop`** | `260 ms` | `±120 ms` | `8%` | 连续 `2` 次 `5 s` 断线 + 乱序包 | 极端地铁弱网与 Outbox 幂等重放 |
| **`wx_bg_short` / `wx_bg_long`** | `120 ms` | `±40 ms` | `0%` | 模拟切后台 `12 s` / `45 s` 延迟 `onClose` | 验证微信小游戏短/长切回分流与 5 连接防漏 |

### 4.2 核心实现结构（确定性 Seed + `< 250 行` 纯 TS）

- **确定性 PRNG**：复用 Vitest DST seed（`mulberry32` 伪随机），保证每次 CI 跑出完全一致的丢包/抖动序列，失败时可直接 `--seed` 精准复现。
- **双信道差异化模拟**：
  - **Reliable 信道**（模拟 WebSocket TCP）：保证有序不丢，但按 `baseDelay = rttMs / 2 + random(-jitter, +jitter)` 延迟到达；断线窗口 `[dropStartMs, dropStartMs + 5000)` 内挂起并触发 `onClose` 通知重连；恢复后模拟 ACK 丢失重试（**刻意二次投递相同 `opId`**，强测服务端/对端幂等防重复扣款！）。
  - **Volatile 信道**（模拟丢包/抖动位姿）：允许直接丢弃（`3%`）、允许后发先至（乱序测试插值缓冲按 `serverTimeMs` 排序与过期包丢弃）、断线期间静音。
- **自动化断言指标（Stage 5 门禁）**：
  1. **L1 账本绝对一致**：注入 `3%` 丢包 + `5 s` 断线 + **强制重复投递 20% `opId`** 后，双方恢复终态 `snapshotHash` 100% 相等，**重复扣款 = 0，负库存 = 0，丢单 = 0**；
  2. **L2 运动平滑度**：`mobile_4g_stress` 下连续走店 60s，远端实体单帧跳变距离 `maxStepDelta ≤ 0.18 m`（无瞬移），断线超过 `150 ms` 外推后速度立即归 `0`（无穿墙漂移），恢复后 `≤ 1.0 s` 完成差量 `resync`；
  3. **L3 包体硬红线**：随机生成 600 点复杂印花矢量，编码后 `byteLength ≤ 2048 B` 且往返解码最大坐标误差 `≤ 1 / 4096`。

---

## 五、硬指令 #10：开源库隔离推荐清单（严禁全局安装）

以下推荐均为许可清晰（MIT / Apache-2.0）、经 `search_web` 核验的活跃仓库。Stage 5 获批后**仅允许隔离引入工作区 `.studio-vendor/`**（或局部 `package.json`），并由总指挥登记至 `studio/VENDOR-REGISTRY.md`，**严禁全局安装**：

| 建议登记 ID | 仓库与真实 URL | 许可证 | 版本 / 体积 | 用途与引入策略 |
| :---: | :--- | :---: | :--- | :--- |
| **V-18-1** | **[`kriszyp/msgpackr`](https://github.com/kriszyp/msgpackr)** | **MIT** | 浏览器 gzip **`~10.4 KB`** | **首选二进制序列化库**：用于 L1 幂等事件队列、重连差量 `resync` 包与 L3 元数据序列化（纯浏览器构建禁用 Node native addon）。 |
| **V-18-2** | **[`colyseus/colyseus`](https://github.com/colyseus/colyseus)** | **MIT** | **`0.16 / 0.17`**（`@colyseus/schema` v4.x） | **Stage 6+ 生产房间服参考与备选**：仅在开启联网阶段隔离引入服务端子包与前端客户端 SDK，复用其 `StateView` AOI 与 Delta 同步；本期零部署。 |

> **附注备选**：如需跨语言强契约（如 Go/Rust 后台），可备选 **[`timostamm/protobuf-ts`](https://github.com/timostamm/protobuf-ts)**（**Apache-2.0**）或 `@bufbuild/protobuf`；若走 Cloudflare 边缘 Serverless 房，可留意 **[`cloudflare/partykit` (`partyserver`)](https://github.com/cloudflare/partykit/tree/main/packages/partyserver)**（**ISC**，`0.5.10`，WebSocket Hibernation）。至于 **L2 位姿量化编码与弱网抖动模拟器**，自研各 `< 250 行` 零依赖纯 TS 模块最轻量、最贴合 `LocomotionFrameState` 与 Vitest DST。

---

## 六、核验出处（`search_web` 2025–2026）

1. **Colyseus 0.16/0.17 & `@colyseus/schema` v4.x**：`StateView` / `@view`、Delta 基准、实验性 WebTransport — [colyseus.io](https://colyseus.io/) / [github.com/colyseus/colyseus](https://github.com/colyseus/colyseus)
2. **PartyKit 关停与 PartyServer + DO Hibernation**：2026-10 托管关停、`partyserver@0.5.10` (ISC)、WebSocket Hibernation `serializeAttachment` — [partykit.io](https://partykit.io/) / [npmjs.com/package/partyserver](https://www.npmjs.com/package/partyserver)
3. **WebTransport Baseline (Safari 26.4 iOS/macOS)** 与 WebSocket 保底 — [mozilla.org](https://developer.mozilla.org/) / WebTransport 2026 兼容核验
4. **微信小游戏 `wx.connectSocket` 踩坑**：5 秒后台中断 `fail interrupted`、延迟 `onClose`、最大 5 并发连接与 `SocketTask` — 微信开放文档 (`developers.weixin.qq.com`)
5. **序列化库**：`msgpackr`（MIT, ~10.4 KB gzip）— [github.com/kriszyp/msgpackr](https://github.com/kriszyp/msgpackr)；`protobuf-ts`（Apache-2.0）— [npmjs.com/package/@protobuf-ts/runtime](https://www.npmjs.com/package/@protobuf-ts/runtime)
