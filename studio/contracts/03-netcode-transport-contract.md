# 03 · 联机同步与 `TransportAdapter` v1.0 冻结契约（Stage 5）

- **契约版本**：`v1.0.0-frozen`（**Gate 2 批复冻结**，改动须经主会话变更评审）
- **责任岗位**：18 号 · 联机同步与网络稳定性架构师（协同 10 号 `shared-core`、07 号 `controls-feel`、11 号 `QA`）
- **来源调研**：[18-netcode-multiplayer.md](../research/18-netcode-multiplayer.md)、[10-local-core.md](../research/10-local-core.md)、[07-controls-feel.md](../research/07-controls-feel.md)
- **本期红线**：`packages/shared-core` **不启动真实联网服务器**；仅落盘 `TransportAdapter` v1.0 接口 + 纯本地 `LocalMemoryTransport` + 确定性弱网模拟 `LoopbackJitterTransport`。单文件 `< 400 行`，TS `strict: true`。

---

## 一、三层硬稳定性不变量（Iron Laws）

| 层级 | 范围 | 冻结硬参数 / 行为契约 |
| :--- | :--- | :--- |
| **L1 本地权威经营** | 进货 / 上架 / 改价 / 收银 / 日结 / VIP 对话 | **0 ms 本地先行提交**（永不弹“重连转圈”遮罩）；`opId === commandId`（格式 `${devicePrefix}:${hlcHex}:${seq36}`）写入 Dexie `outbox`；混合逻辑时钟 `HLC` 受 `clamp(dt, 0, 4s)` 护栏；恢复时按 `localSeq` 升序批传（`≤ 25` 条/批），服务端/对端 `(playerId, opId)` Exactly-Once 去重，返回 `duplicate_ack` 时绝不二次扣款或发货；冲突以远端权威静默重放校准。 |
| **L2 实时串门 / 协同 / 5F 大秀** | 2–4 人同房同层 | 巡店 `10 Hz`（静止 `>0.5s` 降 `1 Hz`），5F 走秀 `20 Hz`；定长 `DataView` 量化帧 **`24 B / 人 / 帧`**；本地玩家由运动学胶囊体 0 ms 预测（误差 `>0.65m` 持续 2 帧才 `0.20s lerp` 拉回）；远端维护 16 帧环形缓冲，**渲染时钟 `tServer - 100 ms`**（自适应 `[80, 140] ms`）：区间内 **三次 Hermite 位置 + 四元数最短弧 Slerp 朝向**；短时丢包 **阻尼外推封顶 `≤ 150 ms`**（`damping = 0.85`），超时速度归零切 `idle` 防穿墙；插值速率喂回 `LocomotionFrameState` 消滑步；按 `(shopId, floorId)` 做 AOI 裁剪。 |
| **L3 异步签名印花街** | 好友手绘印花款交换 | 禁止传位图；**点数 `≤ 600`、12-bit 量化 + 相对差分 ZigZag Varint**，裸二进制 **硬上限 `≤ 2048 B`**（实测预算 `~0.98–1.41 KB`，Base64URL `~1.31–1.88 KB`）；`signatureId = sha256(bytes).slice(0, 16)`；单品 `Cache-Control: immutable` + `ETag`，列表 `stale-while-revalidate=60` + 本地 Dexie LRU（`≤ 200` 件）。 |
| **无感重连 & 静默 HUD** | 断线 / 抖动 | **Full Jitter 指数退避**：`delay = random(0, min(8000, 1000 * 2^attempt))`（`1→2→4→8s`）；前 2 次重试完全静默，第 3 次起仅右上角 `4px` 暖琥珀微点（`reconnecting`）；重连带 `{ sessionToken, lastRoomSeq, lastOutboxAck }` 做差量 `resync`（环形日志淘汰则切单帧轻快照，`<1.8m` 用 `0.22s` 追齐，`≥1.8m` 淡出复位）。 |
| **微信小游戏 WS 生命周期** | `wx.connectSocket` | 禁用全局 `wx.onSocketMessage`，强制独立 `SocketTask` + `isReconnecting` 互斥锁（防打爆 **5 并发 WS 上限**）；`send()` 守卫 `socketState === 'open'` 并 `try/catch`，非 `open` 可靠命令静默入 L1 `outbox`；切后台 `wx.onAppHide` 记录时间戳并停心跳（避 5s `fail interrupted`）；回到前台 `wx.onAppShow`：**离开 `< 30 s` 延迟 `500 ms` 冲刷延迟 `onClose` 后发心跳探活，失败才重连；离开 `≥ 30 s` 直接销毁旧 `SocketTask` 硬重连**。 |

---

## 二、`TransportAdapter` v1.0 唯一 TS 接口契约

实现路径：`packages/shared-core/src/contracts/transport.ts`（`100%` 向下兼容 10 号 `dispatch / subscribe / getReadOnlyState`）：

```ts
export type SyncConnectionState =
  | 'local_only'
  | 'connected'
  | 'reconnecting'
  | 'offline_queued';

export type DomainErrorCode = string; // 由 contracts/errors.ts 精确枚举收口

export interface HybridLogicalClock {
  physicalMs: number;
  counter: number;
  nodeId: string;
}

export interface CommandEnvelope<TCmd = unknown> {
  commandId: string; // 与 opId 等值，兼容 10 号内核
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

/** L2 量化高频位姿帧（DataView 线格式固定 24 B / 人 / 帧） */
export interface VolatilePoseFrame {
  peerId: string;
  roomSeq: number;
  inputSeq: number;
  serverTimeMs: number;
  floorId: string;
  posX: number;
  posZ: number;
  velX: number;
  velZ: number;
  yawRad: number;
  moveSpeed: number;
  animCode: 0 | 1 | 2 | 3; // 0=idle 1=walk 2=fast_walk 3=turn_in_place
  inertializeSeq: number;  // uint8 环绕计数，对齐 07 号 LocomotionFrameState
}

/** L2 可靠协同事件 */
export interface ReliableRoomEvent<TPayload = unknown> {
  eventId: string;
  roomId: string;
  floorId: string;
  senderId: string;
  roomSeq: number;
  kind: 'join' | 'leave' | 'floor_change' | 'emote' | 'outfit_swap' | 'runway_score' | 'coop_action';
  payload: TPayload;
  serverTimeMs: number;
}

/** L3 异步签名印花款载荷（硬上限 ≤ 600 点 / ≤ 2048 B） */
export interface SignatureGarmentPacket {
  signatureId: string;
  authorId: string;
  garmentBaseId: string;
  pointCount: number;
  byteLength: number;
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

  // L1：本地 0 延迟单店权威 + 幂等 Outbox
  dispatch(envelope: CommandEnvelope): Promise<DispatchResult<TDomainEvent>>;
  subscribe(listener: (stateVersion: number, events: readonly TDomainEvent[]) => void): () => void;
  getReadOnlyState(): Readonly<TState>;
  flushOutbox(): Promise<{ acked: number; duplicates: number; remaining: number }>;

  // L2：2–4 人实时位姿 / 协同（可靠通道与可丢弃通道严格分离）
  joinRoom(roomId: string, floorId: string, sessionToken?: string): Promise<{ ok: boolean; resumeSeq: number }>;
  leaveRoom(): Promise<void>;
  sendVolatilePose(frame: VolatilePoseFrame): void;
  onVolatilePose(listener: (frame: VolatilePoseFrame) => void): () => void;
  sendReliableRoomEvent<T>(
    event: Omit<ReliableRoomEvent<T>, 'roomSeq' | 'serverTimeMs'>
  ): Promise<{ ok: boolean; roomSeq: number }>;
  onReliableRoomEvent(listener: (event: ReliableRoomEvent) => void): () => void;
  requestResync(lastRoomSeq: number): Promise<void>;

  // L3：异步签名印花精品街 (<2 KB)
  publishSignatureGarment(
    packet: SignatureGarmentPacket
  ): Promise<{ ok: boolean; signatureId: string; etag: string }>;
  fetchStreetFeed(
    cursor?: string,
    limit?: number
  ): Promise<{ items: SignatureGarmentPacket[]; nextCursor?: string }>;

  // 生命周期与弱网健康态
  getSyncHealth(): SyncHealthSnapshot;
  onSyncHealthChange(listener: (health: SyncHealthSnapshot) => void): () => void;
  onAppVisibilityChange(visible: boolean): void;
  dispose(): void;
}
```

**序列化冻结（Hard Rule #10）**：L2 位姿帧采用自研 `DataView`（`0 KB` 零依赖）；L1/重连包预留 `kriszyp/msgpackr`（MIT，`~10.4 KB` gzip，隔离于 `.studio-vendor/`）；Stage 6+ 生产房间服候选 `colyseus/colyseus`（MIT，`0.16/0.17`）。

---

## 三、`LoopbackJitterTransport` 确定性弱网测试验收阈值

Stage 5 无服自动化测试（Vitest DST，`mulberry32` 确定性 Seed，支持 `--seed` 精准复现）**强制必过门禁**：

### 3.1 默认压力 Profile（`mobile_4g_stress`）

| 注入参数 | 冻结值 | 说明 |
| :--- | :---: | :--- |
| 往返延迟 `RTT` | **`150 ms`**（单向 `75 ms`） | 典型 4G 跨省移动网 |
| 随机抖动 `Jitter` | **`±60 ms`** | 允许 Volatile 位姿包乱序到达 |
| 随机丢包 `Drop` | **`3%`** | 仅丢弃 Volatile 位姿帧；Reliable 挂起等待重传 |
| 完整断线窗口 | **`5 s`** | 触发 `onClose` 与无感指数退避重连 |
| **强制重复 `opId` 投递** | **`20%`** | 模拟 ACK 丢失后的客户端重试风暴 |

### 3.2 自动化硬性验收阈值（任意一项不达标即判 CI Fail）

| 验收域 | 断言指标 | 通过阈值 |
| :--- | :--- | :--- |
| **L1 幂等与账本** | 双端恢复终态 `snapshotHash` | **100% 相等** |
| **L1 防双扣 / 防丢单** | 重复扣款数 / 负库存数 / 丢单数 | **`0 / 0 / 0`**（重复 `opId` 全数命中 `duplicate_ack`） |
| **L2 平滑无瞬移** | 连续 60s 巡店远端单帧位移跳变 `maxStepDelta` | **`≤ 0.18 m`** |
| **L2 防穿墙漂移** | 断线 `> 150 ms` 外推后远端渲染速率 | **`= 0 m/s`**（强制冻结切 `idle`） |
| **L2 断线恢复** | 5s 断线结束至差量 `resync` 完成耗时 | **`< 1.0 s`** |
| **L3 印花包体** | 600 点随机复杂矢量编码 `byteLength` / 往返误差 | **`≤ 2048 B`** 且坐标误差 **`≤ 1 / 4096`** |
| **WX 后台恢复** | 模拟 `<30s`（12s）与 `≥30s`（45s）切回 | 短离先延 `500 ms` 探活、长离直接重连，并发 `SocketTask` 峰值 **`≤ 1`** |
| **UI 零打断** | 弱网与 5s 断线全程全屏阻塞弹窗 / 转圈数 | **`0`** |
