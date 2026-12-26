# 10 号报告：本地权威 TypeScript 内核架构调研与双方案设计

- **岗位**：10 号员工 · 本地权威 TS 内核架构师
- **阶段**：Stage 1（2026 前沿调研与单源本地内核设计）
- **分支基准**：`rebuild/fleur-v2`（只读对照 `origin/feat/realistic-3d-m43` 与 `studio/legacy-refs/PRD-V2.1.md`）
- **铁律约束**：
  1. **服务器暂缓（Server Deferred）**：本期不开发、不部署独立后端、Cloudflare Worker、Durable Objects 或在线 MCP 进程；所有状态裁决与持久化均在浏览器本地完成。
  2. **零耦合接缝预留**：内核仅通过纯 TS 接口预留 `TransportAdapter` 与 `McpBridgeInterface`，未来接入联机服务器或 `open-boutique-mcp` 时**零重写业务逻辑**。
  3. **工程红线**：`packages/shared-core` 内新建源码单文件 `< 400 行`，TypeScript `strict: true`，单一职责，严禁搬运旧版巨石 JS/Python 代码。

---

## 一、旧版双份手写实现（`server.py` + `online/game.mjs`）撕裂法医式审计

通过 `git ls-tree` 与 `git show` 对 `origin/feat/realistic-3d-m43` 进行只读取证，旧架构在规则层已出现严重的**结构性双源撕裂**。

### 1.1 实测体量与双轨运行事实

| 维度 | `origin/feat/realistic-3d-m43:server.py` | `origin/feat/realistic-3d-m43:online/game.mjs` | 风险评级 |
| :--- | :--- | :--- | :--- |
| 文件体积 / 行数 | **150,951 B / 2,542 行** | **133,866 B / 2,177 行** | P0 巨石失控 |
| 运行时与持久化 | Python + SQLite（广州 ECS） | Cloudflare Worker + Durable Objects | P0 双数据库孤岛 |
| 配置读取方式 | 混用 Python 模块常量与手写字面量 | `import ... with {type:'json'}` + `globalThis.BOUTIQUE_DATA` 副作用注入 | P0 假单源配置 |
| 边界校验 | 散落手写 `check(...)` 与 `dict.update(...)` | 散落手写 `check(...)` 与 `Object.assign(...)` | P1 无 Schema 契约 |

> 证据来源：PRD V2.1 第十章亦明文确认“云存档继续使用原服务的 Durable Objects。广州 ECS 上的 Python 与 SQLite 为另一环境，未合并数据库”。

### 1.2 五类已取证的致命规则撕裂

1. **错误码契约撕裂（11 vs 17）**
   按独立字符串字面量统计 `E_[A-Z_]+`：
   - `server.py` 仅存在 **11 个**：`E_DUPLICATE`, `E_IN_TRANSIT`, `E_INSUFFICIENT_FUNDS`, `E_IRREVERSIBLE`, `E_LAYOUT_BLOCKED`, `E_OUT_OF_STOCK`, `E_PERMISSION`, `E_REPLAY`, `E_SHELF_CAPACITY`, `E_STYLE_USED`, `E_WAREHOUSE_FULL`。
   - `online/game.mjs` 存在 **17 个**，多出 **6 个 `server.py` 完全缺失的错误码**：
     `E_HIGH_VALUE_UNLOCK`、`E_INVITE_EXPIRED`、`E_INVITE_INVALID`、`E_PRICE_EXPIRED`、`E_ROOM_FULL`、`E_TAG_MISMATCH`。
   - 后果：同一业务拒绝（例如结账定价过期、珠宝高价值未上玻璃柜、顾客标签不匹配）在本地 Python 与线上 Worker 返回截然不同的契约语义，客户端无法稳定渲染可执行的恢复引导。

2. **哈希/身份与平台激励算法撕裂**
   - `server.py` 使用标准 **SHA-256**（`hashlib.sha256`）计算玩家编号 `RK-XXXXXX` 与 `platformSubsidy`（激励种子）。
   - `online/game.mjs` 因 Workers 环境未对齐 `hashlib`，手写了自定义 **FNV-1a 双 32 位哈希** `simpleHashHex(str)`。
   - 后果：**同一用户名在两套引擎下生成的玩家 ID 与平台补贴金额根本不一致**，彻底破坏跨环境确定性与可重现性。

3. **“外置 JSON 配置”名存实亡**
   - 尽管 `origin/feat/realistic-3d-m43:config/` 已有 `balance.json`、`branches.json`、`online_invite.json`、`floors_styles.json`、`staff.json`、`suppliers.json`、`catalog.json` (131 KB) 与 `fixtures.json` (28 KB)，双端仍大量绕过配置硬编码：
     - `online/game.mjs` 导入了 `balanceCfg`，却仍在结账扫描与装袋逻辑中写死 `t.expires = now + 150`（未读 `balanceCfg.priceLockSeconds`），写死 `cash: 880`、`base = [68,88,118,142,168,208]`、`cost = [34,46,60,72,86,105]`、`baseCount = 6`、`fixtureCount = 11`。
     - `server.py` 直接硬编码 `FIXTURE_LVL = [1,2,1,2,2,2,3,3,1,2,3]`、`FIXTURE_COST = [65,140,25,55,165,150,240,190,85,210,230]`、`COOP_ROLE_NAMES = ('收银','推销宣传','服务台服务','理货')`、`cash=880`。
   - 此外 `online/game.mjs` 通过顶层副作用导入 `../public/catalog.js` / `display.js` 并读写 `globalThis.BOUTIQUE_DATA`，导致领域逻辑无法脱离全局隐式状态在独立单测或无 DOM 环境中纯净复用。

4. **原地可变对象图导致“失败半写入”隐患**
   - 两端均依赖 `s.update(...)`、`Object.assign(me, ...)` 与调用方外部兜底注释（`// Room state is committed atomically by the caller only when this function succeeds`）。一旦中途抛错或重入，容易产生扣款成功但库存/订单未落盘、或预留未释放的幽灵账。

5. **双重维护税与回归失效**
   - 任何一次数值调整（定价锁、缺货率阈值、扩层风格锁、负现金阻断动作表 `negativeCashBlockedActions`）都必须人肉同步两份 2,000+ 行文件并分别跑 Python 单测与 JS `verify-game.mjs`。PRD V2.1 已记录旧 `verify_ui.py` / `verify_private.py` 滞后失配。

### 1.3 从 PRD V2.1 提炼的 8 条单源内核硬不变式

重构后的 `packages/shared-core` 必须通过**纯函数 + Schema + 属性测试**机械化守护以下不变式：

1. **库存守恒**：每店每款满足 `入库总量 = 仓存 + 在架 + 试衣留件 + 预留 + 净售出`（跨店在途单独立账本，发出与签收互斥）。
2. **尺码精确账**：基础与扩展 SKU 按 `S / M / L` 独立扣减与退回，禁止出现负库存或架上有货但掩盖指定尺码缺货。
3. **资金安全与负现金阻断**：初始资金 `¥880`、日租 `¥80`、新手保护 `3` 天、改衣基准 `¥55`、原创批产 `10` 件/上限 `70` 款；负现金时严格拦截 `negativeCashBlockedActions`（采购、扩建、分店、招工/托管等）。
4. **严格幂等与防重**：下单、验收、收款、退款、任务领奖、评价加分均须携带 `commandId`（幂等键），重复提交只认首次生效（返回 `E_DUPLICATE` / `E_REPLAY`）。
5. **定价锁与票据保护**：结账票据按 `balance.priceLockSeconds`（默认 `150s`）锁定；售价变更或超时后返回 `E_PRICE_EXPIRED` 并要求重新扫码，禁止脏价成交。
6. **确定性时钟上限**：推进步长严格受限于 `dt = clamp(now - prev, 0, balance.clockMaxDtSeconds)`（默认 `4s`），防后台切回或时钟篡改瞬移爆仓。
7. **扩层不可逆与风格锁**：单店上限 `B1 + 1F–7F`（共 8 层），未二次确认返回 `E_IRREVERSIBLE`，地上重复风格返回 `E_STYLE_USED`，越权员工返回 `E_PERMISSION`。
8. **连锁分店共享/独立边界**：最多总店 + 2 分店（`3` 店），现金/品牌声望/供应商/商品库共享，仓库库存/定价/布局/营业时钟分店独立，单店员工上限 `12` 人、调货在途上限 `8` 笔。

> 架构结论：**业务规则只允许有一份源码（TypeScript），所有配置由 JSON 经 Schema 强校验后静态注入；不再存在“本地一套、在线一套”的双语言重写。**

---

## 二、2025–2026 前沿技术栈调研（已核验）

### 2.1 状态管理三范式：纯函数 Reducer + Event Sourcing vs XState v5 vs Zustand

| 维度 | 纯函数 Reducer + Event Sourcing (Decider 模式) | XState v5 | Zustand |
| :--- | :--- | :--- | :--- |
| 核心心智 | `decide(state, cmd) -> Result<DomainEvent[], DomainError>` + `evolve(state, event) -> nextState` | 层级状态图 + Actor 模型（v5 重写减小体积并强化 TS 推断） | 轻量可变感全局 Store + 精细 Selector 订阅 |
| 经营账本契合度 | **极高**：日结、退换货流水、库存审计、幂等重放、未来联机仲裁全部天然对齐 | **中**：适合流程门槛（菜单/跟练/收银步进），不适合管理 280+ SKU 账本聚合 | **低**：缺乏状态边界约束，易退化为任意组件直改余额/库存的意大利面代码 |
| 60fps 高频表现 | 差（高频坐标不宜走事件日志） | 差（转移管线有开销） | **极佳**（Selector 隔离渲染重绘） |
| 确定性与可测性 | **极致**：纯函数零 Mock，天然时间旅行与回放 | 高（可视化的 Stately Studio 调试） | 中（需手工隔离副作用） |
| 内存/日志风险 | 需定期把事件日志压实为 Snapshot | Actor 树生命周期需显式回收 | 极低 |

**调研结论**：**将“低频权威经营域”与“60fps 空间表现域”彻底分层**——经营/商品/库存/定价/日结/扩层/分店采用 **Decider 纯函数 + Event Sourcing（定期 Snapshot 压实）**；高频摇杆输入、镜头朝向、NPC 逐帧插值坐标留在 3D 引擎/ECS 内部（由轻量观察者或 Zustand 仅向极简 HUD 投影只读快照）。

### 2.2 单源 Schema 校验：Valibot v1 vs Zod v4 vs Standard Schema v1

| 方案 | Gzip 体积 | 运行时性能 | API 风格 | `~standard` (Standard Schema v1) | 关键特性 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Valibot v1** | **~1.37–1.5 kB** | 快（约 2× Zod v3） | 函数式管道 `v.pipe(...)` | 原生支持 | 全模块化 `@__NO_SIDE_EFFECTS__` 极致 Tree-shake，契合移动端首屏预算 |
| **Zod v4 (Classic)** | ~13–14 kB | 快（官方称字符串 14×、对象 6.5× 提速，TSC 类型推断提速最高 10×） | 链式 `z.object().min()` | 原生支持 | 生态统治力最强，内置 `z.toJSONSchema()` 与 `z.int()` |
| **Zod v4 Mini (`zod/mini`)** | ~3.9–5 kB | 快 | 函数式包装 | 原生支持 | 折中体积与 Zod 生态 |
| **Standard Schema v1** (`@standard-schema/spec`) | 0 运行时依赖（规范） | N/A | `~standard.validate()` | 规范本身 | 由 Zod/Valibot/ArkType 维护者共创；让 `McpBridgeInterface` 与未来路由层脱离具体校验库绑定 |

**调研结论**：针对移动端首屏与单层 VRAM 严苛预算的 3D 网页手游，`packages/shared-core` 推荐 **Valibot v1**，并在对外暴露的 `McpBridgeInterface` / `TransportAdapter` 接缝中优先遵循 **Standard Schema v1** 抽象（如需直接导出 JSON Schema 给 MCP Tool 注册，可在开发/构建期通过 Valibot JSON Schema 插件生成静态清单，避免把重型校验器塞进运行时首包）。

### 2.3 浏览器本地异步持久化：`idb` vs Dexie v4 vs WASM SQLite + OPFS

| 方案 | 体积与部署门槛 | 写入模型 | 查询/事务能力 | 适用场景 |
| :--- | :--- | :--- | :--- | :--- |
| **`idb`** | ~1 kB，零特殊响应头 | 异步 Key-Value / 整包 Blob | 基础 KeyRange，无二级索引查询 | 存档极小、纯整包覆写 |
| **Dexie v4** | 轻量成熟，100% 现代浏览器免特殊头 | 异步多表事务 + 批量写入（bulk API） | 强 TS 推断、复合索引、版本迁移钩子 (`version().stores().upgrade()`) | **多表结构化经营游戏存档**（`snapshots` + `eventLog` + `idempotencyKeys` + `meta`） |
| **WASM SQLite + OPFS** | 需加载 SQLite WASM；同步 VFS（如 `OPFSCoopSyncVFS`）通常需 `COOP/COEP` 跨源隔离头 | Worker 内 `SyncAccessHandle` 后台 WAL 增量写 | 完整 SQL / JOIN / 聚合 | 万级高频增量写的桌面移植/重型模拟 |

**调研结论**：本期坚持静态部署友好与零 COOP/COEP 限制（避免影响第三方托管/静态预览页），**选用 Dexie v4** 作为默认本地持久化后端，配合 `navigator.storage.persist()` 申请抗驱逐保护；`eventLog` 按批防抖事务落盘，并定期压实写入 `snapshots` 表，避免主线程卡顿与无限增长。同时通过 `PersistencePort` 接口隔离，未来若升级重型多店万条日志，可零改动替换为 Worker OPFS-SQLite。

### 2.4 确定性测试与回归：Vitest 3/4 + `@fast-check/vitest`

- **Vitest 3/4（2025 重要里程碑）**：
  - Vitest 3 引入 `vitest.config.ts` 内联 `projects`（替代独立 `vitest.workspace`）与 `scope` 级 Fixture，精简 monorepo 配置。
  - Vitest 4（2025 年 10 月）正式将 **Browser Mode** 毕业为稳定版，拆出 `@vitest/browser-playwright` 等独立 provider，原生支持 `toMatchScreenshot` 与 Playwright Trace 调试。
  - 原生支持**确定性种子模拟测试（DST）**：单一 seed 控制 `context.random` / `random.fork()`、`fakeTimers` 与执行顺序，失败时输出精确 `Replay vitest run ... --seed ...` 命令。
- **`@fast-check/vitest`**：提供 `test.prop(...)` 与自动 Counterexample **Shrinking**，可直接对 `decide` + `evolve` 执行上千次随机操作序列（订货、验收、上错架、调价、顾客预留、超时释放、退货、扩层、切店），机械化证明 **库存守恒** 与 **资金非负/幂等** 等 8 条不变式永不违背。

### 2.5 未来 MCP 接缝趋势对齐（2025–2026）

- **MCP TypeScript SDK v2** 已拆分为 `@modelcontextprotocol/server` 与 `@modelcontextprotocol/client`，并支持 Zod v4+ / Standard Schema 以及自定义 `Transport` 接口（`start` / `send` / `close`），可用内存或 `MessageChannel` 做本地无 socket 通信。
- **WebMCP（`document.modelContext`）**：2025–2026 新兴浏览器原生协议允许网页直接通过 `document.modelContext.registerTool()` 把本地 JS 动作注册为结构化工具（`webmcp-ts-sdk` 可桥接标准 MCP Tool 契约）。
- **对本项目的意义**：本期**绝不启动在线 MCP 进程**，但只要 `packages/shared-core` 的命令层天然是「`CommandSchema`（Standard Schema v1）+ 纯函数 `dispatch(cmd)` + 结构化 `Result<Events, DomainError>`」，未来无论是接 `open-boutique-mcp`（Node/stdio/HTTP）、还是浏览器内 `WebMCP` 自动化评测代理（供 11/12 号 QA/批判官调用），都只是套一层薄适配器。

---

## 三、两套纯本地 `packages/shared-core` 架构方案

### 3.1 方案 A（推荐）：Decider 纯函数内核 + Snapshot/EventLog + Dexie v4 + Valibot v1

核心思想：**Command 驱动、Event 落账、State 可重放、Port 全反转**。内核零 DOM、零 `window`、零 `globalThis`、零网络依赖，在浏览器、Web Worker、Vitest Node 环境表现 100% 一致。

```mermaid
flowchart LR
    UI["3D 表现层 / 极简 HUD"] -->|"Command + commandId"| TA["TransportAdapter<br/>(本期: LocalMemoryTransport)"]
    MCP["未来: open-boutique-mcp / WebMCP"] -.->|"McpBridgeInterface<br/>(本期仅静态契约+本地回环)"| TA
    TA --> VAL["Valibot v1 边界校验<br/>(Standard Schema v1)"]
    VAL --> DEC["Decider 纯函数内核<br/>decide(state, cmd, cfg, clock, rng)"]
    DEC -->|"DomainError (统一 17+ 码)"| UI
    DEC -->|"DomainEvent[]"| EVO["evolve(state, event)"]
    EVO --> STORE["只读状态订阅<br/>(冻结快照 / 分片 selector)"]
    STORE --> UI
    DEC -->|"原子事务批写"| DEX["Dexie v4 (IndexedDB)<br/>snapshots + eventLog + seenCmdIds"]
```

**推荐目录拆分（严格每文件 `< 400 行`）**：

```text
packages/shared-core/
  src/
    contracts/
      errors.ts          # 统一错误码枚举（收口旧版 17 码 + 恢复建议）
      commands.ts        # Valibot v1 命令 Schema 与 Discriminated Union
      events.ts          # 领域事件 Schema（订货/验收/上架/销售/日结/扩层等）
      ports.ts           # TransportAdapter / McpBridgeInterface / PersistencePort / Clock / Rng
    config/
      schemas.ts         # balance / branches / staff / suppliers / catalog / fixtures 强校验
      loader.ts          # 静态 JSON 注入与版本哈希锁定（彻底禁用 globalThis 注入）
    domain/
      state.ts           # 不可变根状态与子域类型（含 schemaVersion）
      invariants.ts      # inventoryAudit / sizeAudit / cashGuard 等纯校验函数
      id.ts              # 统一纯 TS SHA-256 或稳定 FNV/hash（彻底终结 Python/JS ID 分裂）
      decide-supply.ts   # 订货、验收、扛箱、补架、退箱、尾货
      decide-sales.ts    # 拿样、预留、定价锁 150s、收银扫码找零装袋、退款售后
      decide-day.ts      # 时钟步进 (dt ≤ 4s)、员工日薪、租金、日结小票
      decide-expand.ts   # 扩层 (B1/1F–7F 不可逆+风格锁)、分店调货 (≤ 8 在途)
      evolve.ts          # 纯函数事件折叠 (state, event) => nextState
      engine.ts          # createLocalBoutiqueEngine() 装配入口
    adapters/
      local-transport.ts # 本期唯一实现：纯内存直调 + 幂等去重 + 异步队列串行化
      dexie-store.ts     # Dexie v4 持久化（Snapshot 压实 + EventLog + 幂等键表）
      mcp-bridge-stub.ts # 纯本地 Tool Catalog 生成与 invokeLocalTool（零网络进程）
    index.ts
  tests/
    invariants.prop.test.ts  # Vitest + fast-check 随机命令序列证明 8 大不变式
    checkout.dst.test.ts     # Vitest 确定性 seed 模拟（定价锁过期/并发抢占/时钟跳变）
    migration.test.ts        # 存档版本升级与破损恢复测试
```

**核心零耦合接缝定义（TypeScript 契约草案）**：

```ts
// packages/shared-core/src/contracts/ports.ts
export interface CommandEnvelope<TCmd = unknown> {
  commandId: string;          // 强制幂等键（UUID 或单调客户端键）
  shopId: string;             // 目标门店（store_main | branch_1 | branch_2）
  actorId: string;            // 店长或员工标识（用于 E_PERMISSION 越权判定）
  clientTimeMs: number;       // 仅作参考，内核按 ClockPort + dt ≤ 4s 裁决
  payload: TCmd;
}

export type DispatchResult<TEvent = unknown> =
  | { ok: true; version: number; events: TEvent[]; snapshotHash: string }
  | { ok: false; code: DomainErrorCode; message: string; recoveryHint?: string };

/** 传输层接缝：本期仅注册 LocalMemoryTransport；未来可平滑换为 Http/WebSocket/WorkerTransport */
export interface TransportAdapter {
  readonly mode: 'local' | 'remote-stub';
  dispatch(envelope: CommandEnvelope): Promise<DispatchResult>;
  subscribe(listener: (stateVersion: number, events: readonly DomainEvent[]) => void): () => void;
  getReadOnlyState(): Readonly<BoutiqueState>;
}

/** MCP 桥接接缝：本期零在线进程；仅暴露本地工具描述符与同步/异步回环执行 */
export interface McpToolDescriptor {
  name: string;               // 如 "boutique.order.place" / "boutique.audit.inventory"
  description: string;
  inputJsonSchema: Record<string, unknown>; // 构建期由 Valibot 生成，免运行时重依赖
  readOnlyHint: boolean;      // Query vs Mutating Command 显式区分
  idempotentHint: boolean;
}

export interface McpBridgeInterface {
  listTools(): readonly McpToolDescriptor[];
  callTool(name: string, args: unknown, meta: { actorId: string; commandId: string }): Promise<{
    isError: boolean;
    content: unknown;
  }>;
}
```

- **优点**：规则单源率 100%；每笔交易天然带不可变 `DomainEvent` 流水，日结小票/库存核对/客服排错/回放复现是架构副产品；幂等表与快照原子提交彻底消灭“半写入”幽灵账；Valibot v1 仅约 1.5 kB gzip，首屏加载极度友好；`TransportAdapter` 与 `McpBridgeInterface` 天然同构。
- **缺点与治理**：
  - 模板代码略多于直接写 `set()`：通过按域拆分（supply/sales/day/expand）+ 统一 `CommandResult` 辅助函数控制在每文件 `< 400 行`。
  - 事件日志无限增长：设定压实阈值（如每满 `200` 条事件或每次日结打烊自动写一份新 `snapshot` 并裁剪旧日志）。
  - 60fps 渲染高频更新：明确禁区——玩家移动坐标、镜头 yaw/pitch、骨骼动画帧**严禁**走 `dispatch`，只把离散业务意图（如抵达电脑、开始结账、提交订单）送入内核。

---

### 3.2 方案 B（备选）：XState v5 流程机 + Zustand 状态切片 + `idb` 整包快照 + Zod v4 (`zod/mini`)

核心思想：用 **XState v5 Actor 状态图** 显式管控店面流程与工位状态，用 **Zustand** 承接仓库/货架/资金等扁平数据切片与 UI 订阅，用 **`idb`** 异步整包序列化 JSON 存档，用 **`zod/mini`** 做入口校验。

- **结构特征**：
  - 主机（Root Actor）管营业周期（`setup -> open -> closing -> settled`）与工位子机（`checkout` 四步扫码/付款/装袋/交付、`tutorial` 十步引导）。
  - Zustand store 存 `shopsById`、`catalog`、`cash`、`staff`，通过 Action 方法直接调用 `set()`。
  - `TransportAdapter` 通过封装 Zustand Action 调用实现；`McpBridgeInterface` 需额外维护一层命令映射表把工具名翻译到不同的 Actor Event 与 Store Action。
  - 持久化采用 `idb` 定时把整个 `store` 状态树防抖写入单个 IndexedDB key。
- **优点**：
  - 上手门槛低，日常写 CRUD 动作样板代码极少。
  - XState v5 对“不可能状态”（如未扫完码不能装袋、已打烊不能接新客）有可视化状态图与强类型保护。
  - Zustand 与 React/R3F UI 层天然顺滑，选择器重绘控制极佳。
  - Zod v4 生态极其庞大，社区文档与 AI 协作语料最丰富。
- **缺点（为何不作为主推荐）**：
  - **强守恒账本失守风险**：Zustand 允许任意订阅方通过 Action 就地更新嵌套字段，缺少 `Event` 流水层后，库存守恒、日结复盘、退款冲销、幂等重放都要靠额外中间件手工补丁。
  - **未来联机与 MCP 成本更高**：Actor 内部私有上下文与 Zustand Store 双轨并存，序列化整包快照和远端仲裁比单一 `Decider + Event` 模型难得多；一旦接服务器极易退化为“前端一套 Store、后端再写一套”的历史重演。
  - **主线程整包序列化尖峰**：280+ 商品 + 3 家分店 + 8 层布局 + 订单流水整包 `structuredClone` / `idb.put` 在中低端手机上易触发偶发掉帧，且缺少 Dexie v4 的索引查询与局部表事务。

---

### 3.3 双方案七维综合评分矩阵（满分 5）

| 评估维度 | 方案 A：Decider + EventLog + Dexie v4 + Valibot v1 | 方案 B：XState v5 + Zustand + `idb` + `zod/mini` |
| :--- | :---: | :---: |
| 规则防撕裂 & 单源权威度 | **5.0** | 3.2 |
| 8 条核心不变式可测性 (Vitest + fast-check) | **5.0** | 3.4 |
| 移动端首屏体积 & 运行时平滑度 | **4.6** | 4.1 |
| 离线持久化可靠性与升级迁移 | **4.8** | 3.6 |
| 未来接入联网服务器平滑度 (`TransportAdapter`) | **5.0** | 3.0 |
| 未来接入 `open-boutique-mcp` / WebMCP 干净度 | **5.0** | 3.5 |
| 短期上手与样板代码简洁度 | 3.7 | **4.5** |
| **加权总评（推荐指数）** | **4.8 / 5.0（主推）** | **3.6 / 5.0（备选）** |

---

## 四、推荐架构决策与 Stage 2/5 推进建议

### 4.1 明确推荐

**主推方案 A（Decider 纯函数内核 + Snapshot/EventLog + Dexie v4 + Valibot v1 + Standard Schema v1 接缝）**。

同时吸收方案 B 的局部亮点作为**严格受限的辅助工具**：
- **禁止**把 Zustand 或 XState 引入 `packages/shared-core` 账本与经济核心；
- 仅在 **UI / 3D 交互外壳层**（如 10 步跟练引导、收银台扫码/找零/装袋视觉步进、双区触控相机）允许使用极简 Zustand 只读镜像或显式枚举 FSM 承接 60fps 交互表现。

### 4.2 Stage 2 跨岗位对齐清单（需 `send_message` 确认）

1. **与 3D 引擎/架构岗（01/02/03）**：确认高频渲染态（玩家位置、旋转、动画混合、Crowd NPC 漫游路径）100% 驻留渲染/ECS 层，仅通过离散 `Command`（进店/拿样/开柜/结账/上架）与 `shared-core` 通信。
2. **与 UI/极简 HUD 岗**：确认错误码统一收口为 `contracts/errors.ts`（含可执行的中文 `recoveryHint`），严禁 UI 层自行硬编码资金/库存/定价锁判断。
3. **与 QA / 玩家体验批判官（11/12）**：确认 Stage 5 交付 `packages/shared-core` 时同步交付 `invariants.prop.test.ts`（`fast-check` 1,000+ 随机命令序列）与 `checkout.dst.test.ts`（Vitest seed 回放）；并预留本地 `McpBridgeInterface` 供未来自动化巡店评测脚本调用（无需起服务器）。
4. **与托管/部署确认**：确认本期静态托管无需强制开启 `COOP/COEP`，从而锁定 Dexie v4 为默认 `PersistencePort` 实现。

---

## 五、参考文献与核验来源

### 仓库一手取证
- [CHARTER.md](file:///E:/huajian-boutique/studio/CHARTER.md)（九条硬指令与 `< 400 行` 工程红线）
- [PRD-V2.1.md](file:///E:/huajian-boutique/studio/legacy-refs/PRD-V2.1.md)（商品/库存/定价/日结/扩层/分店与双数据库现状）
- `origin/feat/realistic-3d-m43:server.py`（150,951 B / 2,542 行，11 个 `E_*` 错误码，`hashlib.sha256`）
- `origin/feat/realistic-3d-m43:online/game.mjs`（133,866 B / 2,177 行，17 个 `E_*` 错误码，`simpleHashHex`，硬编码 `150` / `880` / `globalThis.BOUTIQUE_DATA`）
- `origin/feat/realistic-3d-m43:config/{balance,branches,online_invite}.json`

### 2025–2026 前沿技术核验（`search_web`）
1. **状态管理**：XState v5 Actor Model / Zustand / Pure Reducer Decider Event Sourcing — [stately.ai](https://stately.ai/) / [pkgpulse.com](https://www.pkgpulse.com/) / [sirlisko.com](https://sirlisko.com/)
2. **Schema 校验**：Valibot v1 (~1.4 kB gzip, `@__NO_SIDE_EFFECTS__`) vs Zod v4 / `zod/mini` (14× string / 6.5× object / 10× tsc 提速, 内置 `toJSONSchema`) — [valibot.dev](https://valibot.dev/) / [zod.dev](https://zod.dev/) / [infoq.com](https://www.infoq.com/)
3. **跨库契约规范**：Standard Schema v1 (`@standard-schema/spec`, `~standard`) — [standardschema.dev](https://standardschema.dev/)
4. **浏览器持久化**：Dexie v4 vs `idb` vs WASM SQLite + OPFS (`OPFSCoopSyncVFS`, COOP/COEP 限制) — [dexie.org](https://dexie.org/) / [powersync.com](https://www.powersync.com/)
5. **确定性测试**：Vitest 3 inline `projects` & Vitest 4 (2025.10) 稳定 Browser Mode / 原生 seeded `context.random` & `random.fork()` — [vitest.dev](https://vitest.dev/) / [infoq.com](https://www.infoq.com/) / [voidzero.dev](https://voidzero.dev/)
6. **属性测试**：`fast-check` + `@fast-check/vitest` (`test.prop` 与 shrinking) — [fast-check.dev](https://fast-check.dev/)
7. **MCP & WebMCP 趋势**：MCP TypeScript SDK v2 (`@modelcontextprotocol/server` & `client`, 自定义 Transport) 与 WebMCP (`document.modelContext.registerTool`) — [modelcontextprotocol.io](https://modelcontextprotocol.io/) / [developer.chrome.com](https://developer.chrome.com/) / [webmcp.org](https://webmcp.org/)
