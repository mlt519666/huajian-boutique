(function () {
  const ico = {
    check: '<svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M3 8.5l3.2 3.2L13 4.8"/></svg>',
    pin: '<svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M8 14s4.5-4.3 4.5-7.8a4.5 4.5 0 10-9 0C3.5 9.7 8 14 8 14z"/><circle cx="8" cy="6.2" r="1.4"/></svg>',
    arrow: '<svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M3 8h10M9 4l4 4-4 4"/></svg>',
    clock: '<svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="8" cy="8" r="6"/><path d="M8 4.8V8l2.2 1.4"/></svg>',
    warn: '<svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M8 2.2l6.2 11H1.8L8 2.2zM8 6.4v3.4M8 11.4v.4"/></svg>'
  };

  /* ---------------- G1: Welcome / Setup / Onboard ---------------- */
  function welcome(v) {
    if (v === 'A') {
      return `<div class="mk" style="padding:14px;background:#efe7d9;justify-content:center">
        <div class="mk-panel" style="width:min(540px,100%);margin:0 auto;padding:14px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
            <div><div class="mk-lbl">方案 A · 单页纵向步进</div><div class="mk-h mk-h-lg">开店准备清单</div></div>
            <span class="mk-chip ok">自动存档</span>
          </div>
          <div style="display:grid;gap:6px">
            <div class="mk-row" style="background:#f0f6f3;padding:7px 9px;border:1px solid #b8d3c8;border-radius:4px">
              <span style="display:flex;gap:7px;align-items:center"><span class="mk-chip ok">${ico.check} 1</span><b>账号与存档</b><span class="muted">苏掌柜 · D1 09:38</span></span>
              <span class="mk-chip ok">已完成</span>
            </div>
            <div class="mk-row" style="background:#fffdf6;padding:7px 9px;border:1px solid #a97c3e;border-left:3px solid #a97c3e;border-radius:4px">
              <span style="display:flex;gap:7px;align-items:center"><span class="mk-chip warn">2</span><b>选择开店方案</b><span class="muted">基础店 · 首日免租</span></span>
              <span class="mk-btn sm">继续</span>
            </div>
            <div class="mk-row" style="background:#faf7f1;padding:7px 9px;border:1px solid #e0d5c5;border-radius:4px">
              <span style="display:flex;gap:7px;align-items:center"><span class="mk-chip">3</span><b>收货上架</b><span class="muted">桃花短衫 M 码 × 2</span></span>
              <span class="muted" style="font-size:10px">待解锁</span>
            </div>
            <div class="mk-row" style="background:#faf7f1;padding:7px 9px;border:1px solid #e0d5c5;border-radius:4px">
              <span style="display:flex;gap:7px;align-items:center"><span class="mk-chip">4</span><b>完成首单</b><span class="muted">售价 ¥68 · 进价 ¥34</span></span>
              <span class="muted" style="font-size:10px">待解锁</span>
            </div>
          </div>
          <div style="display:flex;gap:7px;margin-top:11px;justify-content:flex-end">
            <span class="mk-btn ghost">保存并退出</span><span class="mk-btn">进入下一步</span>
          </div>
        </div>
      </div>`;
    }
    if (v === 'B') {
      return `<div class="mk" style="display:grid;grid-template-columns:46% 54%;background:#e9e0d0">
        <div class="mk-scene" style="background-image:linear-gradient(160deg,rgba(20,52,44,0.88),rgba(20,52,44,0.52)),url('assets/storefront.jpg');padding:18px;color:#fff;display:flex;flex-direction:column;justify-content:space-between">
          <div>
            <div class="mk-lbl" style="color:#dfc188">FLEUR BOUTIQUE · 方案 B</div>
            <div class="mk-h mk-h-lg" style="color:#fff;font-size:20px;line-height:1.25">把一间空店，<br>做成自己的衣铺。</div>
            <p style="margin:8px 0 0;color:#dce5df;font-size:11px;max-width:220px">从第一件桃花短衫开始，安排货架、顾客与每一笔现金流。</p>
          </div>
          <div style="font:10px var(--font-mono);color:#d7e1db">横屏优先 · 游客不覆盖账号存档</div>
        </div>
        <div style="padding:14px;display:flex;flex-direction:column;justify-content:center">
          <div class="mk-panel" style="padding:12px">
            <div class="mk-lbl">阶段轨道 · 02 / 04</div>
            <div class="mk-h">确认你的经营入口</div>
            <div style="display:grid;gap:5px;margin:9px 0">
              <div class="mk-row" style="padding:5px 7px;background:#f0f6f3;border-radius:3px"><span>${ico.check} 品牌故事</span><span class="mk-chip ok">已读</span></div>
              <div class="mk-row" style="padding:5px 7px;background:#fbf4e6;border-left:3px solid #a97c3e"><span><b>2. 账号与存档</b></span><span class="mk-chip warn">当前</span></div>
              <div class="mk-row" style="padding:5px 7px"><span>3. 开店准备</span><span class="muted" style="font-size:10px">基础店方案</span></div>
              <div class="mk-row" style="padding:5px 7px"><span>4. 首单教学</span><span class="tnum" style="font-size:10px">桃花短衫 ¥68</span></div>
            </div>
            <div style="display:flex;gap:6px">
              <span class="mk-btn" style="flex:1">登录并继续存档</span>
              <span class="mk-btn sec">游客体验</span>
            </div>
          </div>
        </div>
      </div>`;
    }
    if (v === 'C') {
      return `<div class="mk mk-scene" style="background-image:linear-gradient(180deg,rgba(18,36,30,0.2),rgba(18,36,30,0.68)),url('assets/storefront.jpg');padding:14px;justify-content:space-between">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <span class="mk-chip" style="background:rgba(255,253,248,0.92)">FLEUR · 方案 C 实景对白</span>
          <span class="mk-btn sec sm">已有存档 / 登录</span>
        </div>
        <div class="mk-panel" style="display:grid;grid-template-columns:56px 1fr;gap:10px;align-items:center;border-left:4px solid #a97c3e">
          <img class="mk-avatar lg" src="assets/p-su.webp" alt="苏掌柜">
          <div>
            <div class="mk-lbl">苏掌柜 · 开场</div>
            <div class="mk-h">“先把门打开。第一件桃花短衫已经送到后仓了。”</div>
            <p class="mk-p">先逛一圈再绑定账号，进度会自动保存在本机。</p>
            <div style="display:flex;gap:6px;margin-top:8px">
              <span class="mk-btn">推门开店</span>
              <span class="mk-btn ghost">切换账号</span>
              <span class="mk-btn ghost">跳过序章</span>
            </div>
          </div>
        </div>
      </div>`;
    }
    return `<div class="mk mk-scene" style="background-image:linear-gradient(90deg,rgba(20,44,37,0.82),rgba(20,44,37,0.38)),url('assets/storefront.jpg');padding:16px;justify-content:space-between">
      <div style="display:flex;justify-content:space-between;align-items:start">
        <div>
          <div class="mk-lbl" style="color:#dfc188">方案 D · 快速启动掌柜版</div>
          <div class="mk-h mk-h-lg" style="color:#fff">花间衣铺 · 欢迎回来</div>
        </div>
        <span class="mk-chip ok">云端已同步</span>
      </div>
      <div style="display:grid;grid-template-columns:1.35fr 1fr;gap:10px;align-items:end">
        <div class="mk-panel" style="border-top:3px solid #a97c3e">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <div><div class="mk-lbl">上次存档</div><b>苏掌柜 · 1F 女装厅 · D4</b><div class="mk-p tnum">现金 ¥1,480 · 待处理订单 02</div></div>
            <span class="mk-btn gold">立即进店</span>
          </div>
        </div>
        <div class="mk-panel">
          <div class="mk-lbl">快捷入口</div>
          <div style="display:flex;gap:5px;flex-wrap:wrap">
            <span class="mk-btn sec sm">新建存档</span>
            <span class="mk-btn ghost sm">首单教程</span>
            <span class="mk-btn ghost sm">换账号</span>
          </div>
        </div>
      </div>
    </div>`;
  }

  /* ---------------- G2: Store HUD / Map / Station Switch ---------------- */
  function hud(v) {
    if (v === 'A') {
      return `<div class="mk mk-scene" style="background-image:url('screens/hud.jpg');justify-content:space-between">
        <div class="mk-top" style="background:rgba(22,48,41,0.9);color:#fff;border-bottom:1px solid rgba(215,189,134,0.4)">
          <span class="mk-brand" style="color:#f4ede1">花间衣铺</span>
          <div class="mk-meta" style="color:#e6dfd2"><span>D1 09:40</span><span>现金 ¥880</span><span>客流 03</span><span style="color:#a9dfc9">已保存</span></div>
        </div>
        <div style="padding:10px">
          <div class="mk-panel" style="display:flex;justify-content:space-between;align-items:center;gap:10px;border-top:3px solid #a97c3e">
            <div>
              <div class="mk-lbl">方案 A · 底部固定操作条</div>
              <b style="font-size:12px">首单：将桃花短衫送到收银台（1 / 3）</b>
            </div>
            <div style="display:flex;gap:5px">
              <span class="mk-btn sec sm">地图</span>
              <span class="mk-btn sec sm">工位</span>
              <span class="mk-btn sm">去收银台</span>
            </div>
          </div>
        </div>
      </div>`;
    }
    if (v === 'B') {
      return `<div class="mk mk-scene" style="background-image:linear-gradient(90deg,rgba(18,40,33,0.46),rgba(18,40,33,0.04) 48%),url('screens/hud.jpg');padding:11px;justify-content:space-between">
        <div style="display:flex;justify-content:space-between;align-items:start;gap:10px">
          <div class="mk-panel" style="width:205px;border-left:4px solid #a97c3e;padding:9px">
            <div class="mk-lbl">当前目标 · 首单</div>
            <b style="font-size:12px;display:block">把桃花短衫送到收银台</b>
            <p class="mk-p" style="margin:3px 0 6px">后仓取 1 件 M 码，放下后扫码。</p>
            <div style="display:flex;justify-content:space-between;align-items:center;border-top:1px solid #e2d8c7;padding-top:5px;font-size:10.5px">
              <span class="muted">1 / 3</span><b style="color:var(--green)">前往收货区 →</b>
            </div>
          </div>
          <div style="display:grid;gap:5px">
            <span class="mk-panel-dark" style="padding:5px 9px;font-size:10.5px">地图 · M</span>
            <span class="mk-panel-dark" style="padding:5px 9px;font-size:10.5px">工位 · T</span>
            <span class="mk-panel-dark" style="padding:5px 9px;font-size:10.5px">帮助 · H</span>
          </div>
        </div>
        <div class="mk-panel" style="display:flex;justify-content:space-between;align-items:center;padding:6px 10px">
          <span style="font-size:11px"><b style="color:var(--green)">营业中</b> <span class="muted tnum">· D1 09:40 · ¥880</span></span>
          <div style="display:flex;gap:4px;align-items:center">
            <span class="mk-btn sm">互动</span><span class="mk-btn sec sm">背包</span><span class="mk-btn sec sm">任务</span>
            <span class="mk-chip ok">已保存</span>
          </div>
        </div>
      </div>`;
    }
    if (v === 'C') {
      return `<div class="mk mk-scene" style="background-image:url('screens/hud.jpg');position:relative">
        <div style="position:absolute;left:10px;top:10px;font-size:10.5px" class="mk-chip">方案 C · 仅场景标记</div>
        <div class="mk-panel-dark" style="position:absolute;left:14%;top:36%;padding:5px 8px;font-size:10.5px;display:flex;align-items:center;gap:4px">${ico.pin} 后仓取货 · 1 件</div>
        <div class="mk-panel-dark" style="position:absolute;right:15%;top:48%;padding:5px 8px;font-size:10.5px;border-color:#d9b878;display:flex;align-items:center;gap:4px">${ico.arrow} 收银台 · 扫码</div>
        <div class="mk-panel" style="position:absolute;left:50%;bottom:12px;transform:translateX(-50%);padding:5px 11px;border-radius:99px;font-size:10.5px;display:flex;gap:10px">
          <b>菜单</b><span class="muted">·</span><span>¥880</span><span class="muted">·</span><span style="color:var(--green)">已保存</span>
        </div>
      </div>`;
    }
    return `<div class="mk mk-scene" style="background-image:url('screens/hud.jpg');padding:11px;justify-content:space-between">
      <div style="display:flex;justify-content:space-between;align-items:start">
        <div class="mk-panel" style="width:128px;padding:7px">
          <div class="mk-lbl">迷你雷达</div>
          <div style="height:62px;background:#e8e0d0;border:1px solid #c6b8a2;border-radius:3px;position:relative;background-image:linear-gradient(90deg,rgba(29,74,63,.12) 1px,transparent 1px),linear-gradient(rgba(29,74,63,.12) 1px,transparent 1px);background-size:16px 16px">
            <span style="position:absolute;left:18%;top:22%;width:8px;height:8px;border-radius:50%;background:var(--gold)"></span>
            <span style="position:absolute;right:20%;bottom:22%;width:9px;height:9px;border-radius:2px;background:var(--green)"></span>
            <span style="position:absolute;left:48%;top:50%;width:7px;height:7px;border-radius:50%;background:var(--red)"></span>
          </div>
          <div style="font:9.5px var(--font-mono);color:var(--muted);margin-top:4px">¥880 · D1 09:40</div>
        </div>
        <span class="mk-chip ok">方案 D · 已保存</span>
      </div>
      <div style="display:flex;justify-content:flex-end">
        <div class="mk-panel" style="padding:7px;display:grid;grid-template-columns:repeat(3,56px);gap:4px;text-align:center">
          <span class="mk-btn sm">收银</span><span class="mk-btn sec sm">改衣</span><span class="mk-btn sec sm">后仓</span>
          <span class="mk-btn sec sm">原创</span><span class="mk-btn sec sm">装修</span><span class="mk-btn gold sm">回正</span>
        </div>
      </div>
    </div>`;
  }

  /* ---------------- G3: Workbench (Cashier / Alter / Design / Layout) ---------------- */
  function workbench(v, ctx) {
    const map = {
      cashier: {
        img: 'screens/cashier-scene.jpg',
        title: '收银样板 · 顾客 03',
        sub: '连续收银模式 · 订单 ¥144',
        steps: ['扫码 2/2', '收款 ¥144', '装袋', '递客'],
        activeStep: 1,
        fields: [['桃花短衫 M × 1', '¥68'], ['春日半裙 S × 1', '¥76'], ['支付状态', '待确认']],
        cta: '确认收款 ¥144',
        altBtn: '撤销本件',
        summary: '合计 ¥144',
        tip: '失败不扣款 · 可随时退出连续收银'
      },
      alter: {
        img: 'screens/alter-scene.jpg',
        title: '改衣工位 · 林婉清委托',
        sub: '腰线收半寸 · 保持下摆垂感',
        steps: ['核对尺码', '标记针脚', '缝制调整', '成品交付'],
        activeStep: 1,
        fields: [['目标衣款', '桃花短衫 M'], ['腰围微调', '-1.5 cm'], ['预计工时', '00:25']],
        cta: '确认针脚方案',
        altBtn: '重置标记',
        summary: '腰围 -1.5 cm',
        tip: '保持腰部模型可见，不遮挡参考线'
      },
      design: {
        img: 'screens/design-scene.jpg',
        title: '原创设计 · 春日系列',
        sub: '版型 02 · 真丝斜裁',
        steps: ['选版型', '配面料', '定配色', '制版打样'],
        activeStep: 2,
        fields: [['面料成本', '¥42 / 件'], ['建议零售', '¥128'], ['预计毛利', '67.2%']],
        cta: '生成打样单',
        altBtn: '另存草稿',
        summary: '毛利 67.2%',
        tip: '保留原有原创制版与复产数值'
      },
      layout: {
        img: 'screens/layout.jpg',
        title: '装修摆放 · 原木双面架',
        sub: '1F 女装主厅 · 网格吸附',
        steps: ['选家具', '拖放定位', '旋转对齐', '确认落位'],
        activeStep: 2,
        fields: [['通道净宽', '1.4 m ✓'], ['朝向角度', '90°'], ['摆放费用', '¥240']],
        cta: '确认摆放',
        altBtn: '删除 / 取消',
        summary: '通道 1.4 m ✓',
        tip: '阻塞动线时即时红框提醒'
      }
    };
    const c = map[ctx] || map.cashier;
    if (v === 'A') {
      return `<div class="mk mk-scene" style="background-image:linear-gradient(90deg,rgba(18,36,30,0.12),rgba(18,36,30,0.4)),url('${c.img}');padding:10px;justify-content:center;align-items:flex-end">
        <div class="mk-panel" style="width:min(255px,100%);height:100%;display:flex;flex-direction:column;gap:6px">
          <div class="mk-lbl">方案 A · 单侧抽屉重排</div>
          <div class="mk-h">${c.title}</div>
          <div class="mk-p">${c.sub}</div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;margin:4px 0">
            ${c.steps.map((s, i) => `<span class="mk-chip ${i === c.activeStep ? 'warn' : i < c.activeStep ? 'ok' : ''}">${i + 1}.${s}</span>`).join('')}
          </div>
          <div style="border-top:1px solid #e2d8c7;padding-top:4px">
            ${c.fields.map(f => `<div class="mk-row"><span>${f[0]}</span><b class="tnum">${f[1]}</b></div>`).join('')}
          </div>
          <div style="margin-top:auto;display:flex;gap:5px">
            <span class="mk-btn sec sm">${c.altBtn}</span>
            <span class="mk-btn sm" style="flex:1">${c.cta}</span>
          </div>
        </div>
      </div>`;
    }
    if (v === 'B') {
      return `<div class="mk" style="background:#e9e1d4">
        <div class="mk-top"><span class="mk-brand">方案 B · 三栏标准工作台</span><span class="mk-meta"><span>${c.title}</span><span style="color:var(--green)">步骤 ${c.activeStep + 1}/4</span></span></div>
        <div style="flex:1;display:grid;grid-template-columns:116px minmax(0,1fr) 156px;gap:7px;padding:8px">
          <div class="mk-panel" style="padding:7px;display:flex;flex-direction:column;gap:4px">
            <div class="mk-lbl">流程步骤</div>
            ${c.steps.map((s, i) => `<div style="padding:5px 6px;border-radius:3px;font-size:10.5px;${i === c.activeStep ? 'background:#fbf4e6;border-left:3px solid #a97c3e;font-weight:600;color:var(--green)' : i < c.activeStep ? 'color:var(--green);background:#eff5f2' : 'color:var(--muted)'}">${i + 1}. ${s}</div>`).join('')}
          </div>
          <div class="mk-scene" style="background-image:url('${c.img}');border-radius:4px;border:1px solid #c5b69f;min-height:175px">
            <span class="mk-chip" style="position:absolute;left:7px;bottom:7px;background:rgba(255,253,248,0.92)">${c.tip}</span>
          </div>
          <div class="mk-panel" style="padding:8px;display:flex;flex-direction:column">
            <div class="mk-lbl">属性与确认</div>
            ${c.fields.map(f => `<div class="mk-row" style="font-size:10.5px"><span class="muted">${f[0]}</span><b class="tnum">${f[1]}</b></div>`).join('')}
            <div style="margin-top:auto;display:grid;gap:5px;padding-top:7px">
              <span class="mk-btn sm">${c.cta}</span>
              <span class="mk-btn ghost sm">${c.altBtn}</span>
            </div>
          </div>
        </div>
      </div>`;
    }
    if (v === 'C') {
      return `<div class="mk mk-scene" style="background-image:url('${c.img}');padding:10px;justify-content:space-between">
        <div style="display:flex;justify-content:space-between;align-items:start">
          <div class="mk-panel" style="border-left:4px solid #a97c3e;padding:7px 10px">
            <div class="mk-lbl">方案 C · 沉浸主屏</div>
            <b style="font-size:12px">${c.steps[c.activeStep]}</b>
            <div class="mk-p">${c.sub}</div>
          </div>
          <span class="mk-btn sec sm">退出工位</span>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:end">
          <div style="display:grid;grid-template-columns:repeat(2,68px);gap:4px">
            ${c.steps.map((s, i) => `<span class="mk-btn sm ${i === c.activeStep ? 'gold' : 'sec'}">${s}</span>`).join('')}
          </div>
          <span class="mk-btn">${c.cta}</span>
        </div>
      </div>`;
    }
    return `<div class="mk mk-scene" style="background-image:url('${c.img}');justify-content:space-between">
      <div class="mk-top">
        <span class="mk-brand">方案 D · 编辑器工具坞</span>
        <span class="mk-meta"><span>${c.title}</span><span>${c.fields[0][0]} ${c.fields[0][1]}</span></span>
      </div>
      <div class="mk-panel" style="margin:8px;border-radius:6px;display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 10px">
        <div style="display:flex;gap:4px;flex-wrap:wrap">
          ${c.steps.map((s, i) => `<span class="mk-chip ${i === c.activeStep ? 'warn' : ''}">${s}</span>`).join('')}
        </div>
        <div style="display:flex;gap:5px;align-items:center">
          <span class="tnum" style="font-size:11px;font-weight:700;color:var(--green)">${c.summary}</span>
          <span class="mk-btn ghost sm">${c.altBtn}</span>
          <span class="mk-btn sm">${c.cta}</span>
        </div>
      </div>
    </div>`;
  }

  /* ---------------- G4: Catalog / Inventory / Report ---------------- */
  function catalog(v) {
    if (v === 'A') {
      return `<div class="mk" style="padding:10px;background:#f0e8da">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
          <div><div class="mk-lbl">方案 A · 清爽卡片网格</div><div class="mk-h">商品目录与选品</div></div>
          <span class="mk-btn sm">采购单 (2) · ¥136</span>
        </div>
        <div class="mk-grid-3">
          ${[
            ['桃花短衫', '女装 · 进 ¥34', '库存 02', 'ok', '#d8b69b,#f0dec6'],
            ['黛蓝风衣', '女装 · 进 ¥88', '缺货', 'err', '#47616f,#8da6b2'],
            ['春日半裙', '女装 · 进 ¥38', '库存 05', 'ok', '#9a6875,#dfb5bf'],
            ['真丝方巾', '饰品 · 进 ¥22', '库存 08', 'ok', '#6a8376,#bdd0c4'],
            ['亚麻衬衫', '男装 · 进 ¥46', '偏低 01', 'warn', '#a49078,#dfd2bf'],
            ['针织背心', '童装 · 进 ¥29', '库存 06', 'ok', '#b38d58,#e8d2ae']
          ].map((p, i) => `<div class="mk-panel" style="padding:7px;${i === 0 ? 'border:2px solid #a97c3e' : ''}">
            <div style="height:40px;border-radius:3px;background:linear-gradient(135deg,${p[4]});margin-bottom:5px"></div>
            <b style="font-size:11px;display:block">${p[0]}</b>
            <div class="muted" style="font-size:9.5px">${p[1]}</div>
            <span class="mk-chip ${p[3]}" style="margin-top:4px">${p[2]}</span>
          </div>`).join('')}
        </div>
      </div>`;
    }
    if (v === 'B') {
      return `<div class="mk" style="background:#efe8dc">
        <div class="mk-top"><span class="mk-brand">方案 B · 三栏清单加详情</span><span class="mk-meta"><span>现金 ¥880</span><span>缺货 06</span><span style="color:var(--green)">已保存</span></span></div>
        <div style="flex:1;display:grid;grid-template-columns:104px minmax(0,1fr) 150px;gap:7px;padding:8px">
          <div class="mk-panel" style="padding:7px">
            <div class="mk-lbl">筛选</div>
            <div class="mk-row"><b>全部</b><span class="tnum">200</span></div>
            <div class="mk-row"><span>女装</span><span class="tnum muted">50</span></div>
            <div class="mk-row"><span>男装</span><span class="tnum muted">50</span></div>
            <div class="mk-row"><span>饰品</span><span class="tnum muted">50</span></div>
            <span class="mk-btn danger sm" style="width:100%;margin-top:7px">只看缺货</span>
          </div>
          <div style="display:grid;gap:6px;align-content:start">
            <div class="mk-grid-3">
              <div class="mk-kpi err"><small>待补货</small><b>06 款</b></div>
              <div class="mk-kpi"><small>本日采购</small><b>¥204</b></div>
              <div class="mk-kpi"><small>预计毛利</small><b>38.4%</b></div>
            </div>
            <div class="mk-panel" style="padding:6px">
              <div class="mk-row" style="background:#eff5f2;padding:5px;border-radius:3px"><span><b>桃花短衫</b> <span class="muted">女装 · ¥34</span></span><span class="mk-chip ok">库存 02</span></div>
              <div class="mk-row" style="padding:5px"><span><b>黛蓝风衣</b> <span class="muted">女装 · ¥88</span></span><span class="mk-chip err">缺货</span></div>
              <div class="mk-row" style="padding:5px"><span><b>春日半裙</b> <span class="muted">女装 · ¥38</span></span><span class="mk-chip ok">库存 05</span></div>
              <div class="mk-row" style="padding:5px"><span><b>亚麻衬衫</b> <span class="muted">男装 · ¥46</span></span><span class="mk-chip warn">偏低 01</span></div>
            </div>
          </div>
          <div class="mk-panel" style="padding:8px;display:flex;flex-direction:column">
            <div class="mk-lbl">选中详情</div>
            <b style="font-size:13px">桃花短衫</b>
            <div style="height:48px;margin:5px 0;border-radius:3px;background:linear-gradient(135deg,#c9a587,#6d8578)"></div>
            <div class="mk-row"><span>进价</span><b class="tnum">¥34</b></div>
            <div class="mk-row"><span>数量</span><b class="tnum">− 2 +</b></div>
            <div class="mk-row"><span>小计</span><b class="tnum">¥68</b></div>
            <span class="mk-btn sm" style="margin-top:auto">加入采购单</span>
          </div>
        </div>
      </div>`;
    }
    if (v === 'C') {
      return `<div class="mk" style="padding:10px;background:#efe8dc;gap:7px">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div><div class="mk-lbl">方案 C · 经营仪表盘入口</div><div class="mk-h">今日先处理缺货与现金缺口</div></div>
          <span class="mk-btn sec sm">展开全部商品</span>
        </div>
        <div class="mk-grid-3">
          <div class="mk-kpi"><small>可用现金</small><b>¥880</b></div>
          <div class="mk-kpi err"><small>缺货预警</small><b>06 款</b></div>
          <div class="mk-kpi"><small>今日毛利</small><b>¥214</b></div>
        </div>
        <div class="mk-grid-2" style="flex:1">
          <div class="mk-panel">
            <div class="mk-lbl">优先待办</div>
            <div class="mk-row"><span>黛蓝风衣 · 缺货</span><span class="mk-btn danger sm">去补货 →</span></div>
            <div class="mk-row"><span>桃花短衫 · 库存 02</span><span class="mk-btn sec sm">上架 →</span></div>
            <div class="mk-row"><span>低现金提示</span><span class="muted tnum">距扩建差 ¥320</span></div>
          </div>
          <div class="mk-panel">
            <div class="mk-lbl">营业日报趋势</div>
            <div style="display:flex;align-items:end;gap:5px;height:68px;padding-top:8px">
              <div style="flex:1;height:40%;background:#c5d4cd;border-radius:2px 2px 0 0"></div>
              <div style="flex:1;height:55%;background:#a1bfb2;border-radius:2px 2px 0 0"></div>
              <div style="flex:1;height:48%;background:#a1bfb2;border-radius:2px 2px 0 0"></div>
              <div style="flex:1;height:78%;background:#1d4a3f;border-radius:2px 2px 0 0"></div>
              <div style="flex:1;height:95%;background:#a97c3e;border-radius:2px 2px 0 0"></div>
            </div>
            <div class="muted tnum" style="font-size:9.5px;margin-top:4px">D1–D5 日均流水 ¥412</div>
          </div>
        </div>
      </div>`;
    }
    return `<div class="mk" style="padding:9px;background:#f4efe6;gap:6px">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <span class="mk-brand">方案 D · 账本表格快采</span>
        <div style="display:flex;gap:5px"><span class="mk-chip err">仅看缺货</span><span class="mk-btn sm">批量下单 ¥204</span></div>
      </div>
      <table class="mk-tbl">
        <thead><tr><th>款名</th><th>库存</th><th>进价</th><th>毛利</th><th>补货</th></tr></thead>
        <tbody>
          <tr class="sel"><td><b>桃花短衫</b></td><td class="tnum">02</td><td class="tnum">¥34</td><td class="tnum">50%</td><td><span class="mk-chip warn">− 2 +</span></td></tr>
          <tr><td><b>黛蓝风衣</b></td><td class="tnum" style="color:var(--red)">00</td><td class="tnum">¥88</td><td class="tnum">42%</td><td><span class="mk-chip err">− 1 +</span></td></tr>
          <tr><td><b>春日半裙</b></td><td class="tnum">05</td><td class="tnum">¥38</td><td class="tnum">50%</td><td><span class="mk-chip">− 0 +</span></td></tr>
          <tr><td><b>真丝方巾</b></td><td class="tnum">08</td><td class="tnum">¥22</td><td class="tnum">58%</td><td><span class="mk-chip">− 0 +</span></td></tr>
          <tr><td><b>亚麻衬衫</b></td><td class="tnum" style="color:var(--gold)">01</td><td class="tnum">¥46</td><td class="tnum">45%</td><td><span class="mk-chip warn">− 2 +</span></td></tr>
        </tbody>
      </table>
      <div class="mk-p">等宽数据对齐，适合大宗补货与成本精算。</div>
    </div>`;
  }

  /* ---------------- G5: Floors / Branches / Expansion ---------------- */
  function floor(v) {
    if (v === 'A') {
      return `<div class="mk" style="display:grid;grid-template-columns:44% 56%;gap:8px;padding:9px;background:#efe8dc">
        <div class="mk-panel" style="display:flex;flex-direction:column">
          <div class="mk-lbl">方案 A · 清单 + 静态图</div>
          <div class="mk-h">扩建华堂 · 2F</div>
          <div class="mk-row"><span>经营等级 Lv.4</span><span class="mk-chip ok">满足</span></div>
          <div class="mk-row"><span>现金余额 ¥1,480</span><span class="mk-chip ok">满足</span></div>
          <div class="mk-row"><span>新增面积</span><b class="tnum">42 ㎡</b></div>
          <div class="mk-row"><span>自动扶梯</span><b class="tnum">+1 台</b></div>
          <span class="mk-btn gold sm" style="margin-top:auto">确认扩建 ¥1,200</span>
        </div>
        <div class="mk-scene" style="background-image:url('screens/floors.jpg');border-radius:4px;border:1px solid #c6b8a2">
          <span class="mk-chip" style="position:absolute;right:7px;bottom:7px;background:rgba(255,253,248,0.92)">2F 施工预览图</span>
        </div>
      </div>`;
    }
    if (v === 'B') {
      return `<div class="mk" style="display:grid;grid-template-columns:118px minmax(0,1fr) 142px;gap:7px;padding:8px;background:#e8dfd1">
        <div class="mk-panel" style="padding:7px">
          <div class="mk-lbl">方案 B · 门店树</div>
          <div class="mk-row" style="background:#eff5f2;padding:5px;border-left:3px solid #a97c3e"><span><b>1F</b> 主厅</span><span class="mk-dot"></span></div>
          <div class="mk-row" style="padding:5px"><span><b>2F</b> 绅士馆</span><span class="mk-dot gold"></span></div>
          <div class="mk-row" style="padding:5px"><span><b>3F</b> VIP 层</span><span class="muted">锁</span></div>
          <div class="mk-row" style="padding:5px"><span><b>分店</b> 河岸</span><span class="muted">筹</span></div>
        </div>
        <div class="mk-scene" style="background-image:url('screens/floors.jpg');border-radius:4px;border:1px solid #c4b6a1">
          <div class="mk-panel" style="position:absolute;left:7px;bottom:7px;right:7px;padding:6px 8px;display:flex;justify-content:space-between;align-items:center">
            <span style="font-size:10.5px"><b>1F → 2F 透视预览</b> · +42㎡ · 货架 +8</span>
            <span class="mk-chip info">可旋转</span>
          </div>
        </div>
        <div class="mk-panel" style="padding:8px;display:flex;flex-direction:column">
          <div class="mk-lbl">施工条件</div>
          <div class="tnum" style="font-size:18px;font-weight:700;color:var(--green)">¥1,200</div>
          <div class="mk-row"><span>等级 Lv.4</span><span class="mk-chip ok">✓</span></div>
          <div class="mk-row"><span>工期</span><span class="tnum">02:00</span></div>
          <span class="mk-btn gold sm" style="margin-top:auto">确认扩建</span>
          <span class="mk-btn ghost sm" style="margin-top:4px">存为计划</span>
        </div>
      </div>`;
    }
    if (v === 'C') {
      return `<div class="mk mk-scene" style="background-image:linear-gradient(120deg,rgba(18,40,34,0.28),rgba(18,40,34,0.05)),url('screens/floors.jpg');position:relative;padding:10px">
        <span class="mk-chip" style="position:absolute;left:10px;top:10px;background:rgba(255,253,248,0.92)">方案 C · 全屏空间标注</span>
        <span class="mk-panel" style="position:absolute;left:14%;top:28%;padding:4px 7px;font-size:10px;border-left:3px solid #a97c3e">2F · 绅士与配饰馆</span>
        <span class="mk-panel" style="position:absolute;right:14%;top:42%;padding:4px 7px;font-size:10px;border-left:3px solid #1d4a3f">自动扶梯 · 新增动线</span>
        <div class="mk-panel-dark" style="position:absolute;right:10px;bottom:10px;width:152px">
          <div class="mk-lbl" style="color:#dfc188">扩建华堂</div>
          <div class="tnum" style="font-size:16px;font-weight:700">¥1,200</div>
          <div class="muted" style="font-size:10px;margin-bottom:6px">新增 42㎡ · 工期 02:00</div>
          <span class="mk-btn gold sm" style="width:100%">确认施工</span>
        </div>
      </div>`;
    }
    return `<div class="mk" style="padding:10px;background:#efe7da;gap:7px">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <div><div class="mk-lbl">方案 D · 多店蓝图对比卡</div><div class="mk-h">扩建与分店投资优先级</div></div>
        <span class="mk-chip">现金 ¥1,480</span>
      </div>
      <div class="mk-grid-3" style="flex:1">
        <div class="mk-panel" style="display:flex;flex-direction:column;border-top:3px solid #1d4a3f">
          <b>1F → 2F 扩建</b>
          <div class="tnum" style="color:var(--green);font-weight:700;margin:3px 0">¥1,200</div>
          <div class="mk-p">收益 +38% · 工期 02:00</div>
          <div class="mk-bar" style="margin:6px 0"><i style="width:92%"></i></div>
          <span class="mk-btn sm" style="margin-top:auto">立即扩建</span>
        </div>
        <div class="mk-panel" style="display:flex;flex-direction:column;border-top:3px solid #a97c3e">
          <b>河岸分店</b>
          <div class="tnum" style="color:var(--gold);font-weight:700;margin:3px 0">¥2,600</div>
          <div class="mk-p">差额 ¥1,120 · 需托管员</div>
          <div class="mk-bar gold" style="margin:6px 0"><i style="width:56%"></i></div>
          <span class="mk-btn sec sm" style="margin-top:auto">查看条件</span>
        </div>
        <div class="mk-panel" style="display:flex;flex-direction:column;border-top:3px solid #8a948e">
          <b>3F 童装与 VIP</b>
          <div class="tnum" style="color:var(--muted);font-weight:700;margin:3px 0">¥4,200</div>
          <div class="mk-p">需门店 Lv.7 解锁</div>
          <div class="mk-bar" style="margin:6px 0"><i style="width:24%"></i></div>
          <span class="mk-btn ghost sm" style="margin-top:auto">未解锁</span>
        </div>
      </div>
    </div>`;
  }

  /* ---------------- G6: Story / VIP / Journal / Reward ---------------- */
  function story(v) {
    if (v === 'A') {
      return `<div class="mk" style="padding:12px;background:#efe8dc;justify-content:center">
        <div class="mk-panel" style="width:min(460px,100%);margin:0 auto;padding:11px">
          <div class="mk-lbl">方案 A · 章节卡折叠</div>
          <div class="mk-h">01 · 春日首单</div>
          <p class="mk-p">林婉清把桃花短衫放到案台上，请店主确认腰线。</p>
          <div style="margin-top:7px">
            <div class="mk-row"><span>对白正文</span><span class="mk-chip ok">已展开</span></div>
            <div class="mk-row"><span>完成条件</span><span class="tnum">1 / 2</span></div>
            <div class="mk-row"><span>奖励回执</span><span class="mk-chip warn">待达成后领取</span></div>
            <div class="mk-row"><span>历史回看</span><span class="muted">可查阅</span></div>
          </div>
          <div style="display:flex;gap:6px;margin-top:9px"><span class="mk-btn sm">继续对白</span><span class="mk-btn ghost sm">返回目录</span></div>
        </div>
      </div>`;
    }
    if (v === 'B') {
      return `<div class="mk" style="display:grid;grid-template-columns:116px minmax(0,1fr) 138px;gap:7px;padding:8px;background:#e8dfd1">
        <div class="mk-panel" style="padding:7px">
          <div class="mk-lbl">方案 B · 目录</div>
          <div class="mk-row" style="background:#eff5f2;padding:5px;border-left:3px solid #a97c3e"><span><b>01</b> 春日首单</span></div>
          <div class="mk-row" style="padding:5px"><span class="muted">02 老洋房来信</span></div>
          <div class="mk-row" style="padding:5px"><span class="muted">03 墨兰试衣单</span></div>
          <div class="mk-row" style="padding:5px"><span class="muted">04 待解锁</span></div>
        </div>
        <div class="mk-scene" style="background-image:linear-gradient(180deg,rgba(18,38,32,0.08),rgba(18,38,32,0.45)),url('screens/story.jpg');border-radius:4px;border:1px solid #c4b6a1;display:flex;align-items:end;padding:7px">
          <div class="mk-panel" style="width:100%;display:flex;gap:8px;align-items:center;padding:7px">
            <img class="mk-avatar" src="assets/p-lin.webp" alt="林婉清">
            <div style="min-width:0"><div class="mk-lbl">林婉清 · 对白</div><div style="font-size:10.5px">“腰线再收半寸，客人会更愿意留下。”</div></div>
          </div>
        </div>
        <div class="mk-panel" style="padding:8px;display:flex;flex-direction:column">
          <div class="mk-lbl">条件与回执</div>
          <div class="mk-row"><span>收银 1 笔</span><span class="mk-chip ok">✓</span></div>
          <div class="mk-row"><span>改衣 1 次</span><span class="mk-chip">0/1</span></div>
          <div style="background:#fbf4e4;border:1px solid #dec28e;border-radius:4px;padding:6px;margin-top:6px;font-size:10px">
            <b>奖励未发放</b><br><span class="tnum muted">¥260 · 熟练 +25</span>
          </div>
          <span class="mk-btn sec sm" style="margin-top:auto">去改衣台</span>
        </div>
      </div>`;
    }
    if (v === 'C') {
      return `<div class="mk mk-scene" style="background-image:linear-gradient(180deg,rgba(16,38,31,0.12),rgba(16,38,31,0.68)),url('screens/story.jpg');padding:11px;justify-content:space-between">
        <div style="display:flex;justify-content:space-between;align-items:start">
          <span class="mk-chip" style="background:rgba(255,253,248,0.9)">方案 C · 剧场演出优先</span>
          <div class="mk-panel-dark" style="padding:5px 8px;font-size:10px">奖励：<b class="tnum">¥260</b> · 未领取</div>
        </div>
        <div class="mk-panel" style="display:flex;gap:10px;align-items:center;border-left:4px solid #a97c3e">
          <img class="mk-avatar lg" src="assets/p-lin.webp" alt="林婉清">
          <div style="flex:1">
            <div class="mk-lbl">林婉清 · 01 春日首单</div>
            <div class="mk-h">“把腰线收半寸，我就把这单定下来。”</div>
            <div style="display:flex;gap:5px;margin-top:5px"><span class="mk-btn sm">进入改衣台</span><span class="mk-btn ghost sm">查看条件</span></div>
          </div>
        </div>
      </div>`;
    }
    return `<div class="mk" style="padding:10px;background:#f3ede2;gap:7px">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <div><div class="mk-lbl">方案 D · 手账时间轴</div><div class="mk-h">街区物语与委托进度</div></div>
        <span class="mk-chip ok">已完成 1 / 7</span>
      </div>
      <div style="border-left:2px solid #bcae98;margin-left:8px;padding-left:12px;display:grid;gap:6px">
        <div class="mk-panel" style="padding:7px;border-left:3px solid #1d4a3f">
          <div style="display:flex;justify-content:space-between"><b style="font-size:11.5px">D1 · 首单开张</b><span class="mk-chip ok">已到账</span></div>
          <div class="mk-p">收益 ¥68 已入账 · 回看对白</div>
        </div>
        <div class="mk-panel" style="padding:7px;border-left:3px solid #a97c3e">
          <div style="display:flex;justify-content:space-between"><b style="font-size:11.5px">D1 · 林婉清改衣单</b><span class="mk-chip warn">进行中 1/2</span></div>
          <div class="mk-p">奖励 ¥260 · 待完成改衣后发放</div>
        </div>
        <div class="mk-panel" style="padding:7px;opacity:0.8">
          <div style="display:flex;justify-content:space-between"><b style="font-size:11.5px">D2 · VIP 试衣会</b><span class="mk-chip">未解锁</span></div>
          <div class="mk-p">完成首单章节后开启</div>
        </div>
      </div>
    </div>`;
  }

  /* ---------------- G7: Growth / Ads / Flagship / Coop / Poster ---------------- */
  function growth(v) {
    if (v === 'A') {
      return `<div class="mk" style="padding:10px;background:#efe8dc;gap:7px">
        <div class="mk-lbl">方案 A · 独立卡片补状态</div>
        <div class="mk-grid-2" style="flex:1">
          <div class="mk-panel"><b>离线收益</b><div class="tnum" style="color:var(--green);font-weight:700;margin:3px 0">可领 ¥35</div><span class="mk-chip ok">未触帽</span></div>
          <div class="mk-panel"><b>广告视频奖励</b><div class="mk-p" style="margin:3px 0">等待平台回调</div><span class="mk-chip warn">未确认到账</span></div>
          <div class="mk-panel"><b>旗舰店体验</b><div class="mk-p" style="margin:3px 0">回店补贴 ¥120</div><span class="mk-chip info">可前往</span></div>
          <div class="mk-panel"><b>店外海报主打</b><div class="mk-p" style="margin:3px 0">桃花短衫 · +12%</div><span class="mk-chip ok">生效中</span></div>
        </div>
      </div>`;
    }
    if (v === 'B') {
      return `<div class="mk" style="background:#efe8dc">
        <div class="mk-top"><span class="mk-brand">方案 B · 三分类任务中心</span><span class="mk-meta"><span style="color:var(--gold)">现金帽 ¥500</span><span>离线 ¥35</span></span></div>
        <div style="padding:8px;display:grid;grid-template-columns:1fr 1fr 1fr;gap:7px;flex:1">
          <div class="mk-panel" style="display:flex;flex-direction:column;border-top:3px solid #1d4a3f">
            <div class="mk-lbl">收益</div>
            <div class="mk-row"><span>离线收益</span><b class="tnum">¥35</b></div>
            <div class="mk-row"><span>视频翻倍</span><span class="mk-chip warn">待回调</span></div>
            <div class="mk-p" style="margin-top:4px">回调未确认前不显示已到账</div>
            <span class="mk-btn sm" style="margin-top:auto">领取基础 ¥35</span>
          </div>
          <div class="mk-panel" style="display:flex;flex-direction:column;border-top:3px solid #a97c3e">
            <div class="mk-lbl">邀请与协作</div>
            <div class="mk-row"><span>旗舰店回店</span><b class="tnum">¥120</b></div>
            <div class="mk-row"><span>好友协作</span><span class="mk-chip info">1/3</span></div>
            <img src="assets/flagship.jpg" alt="旗舰店" style="height:46px;width:100%;object-fit:cover;border-radius:3px;margin:6px 0">
            <span class="mk-btn gold sm" style="margin-top:auto">查看邀请</span>
          </div>
          <div class="mk-panel" style="display:flex;flex-direction:column;border-top:3px solid #466675">
            <div class="mk-lbl">推广海报</div>
            <div class="mk-row"><span>主打款</span><b>桃花短衫</b></div>
            <div class="mk-row"><span>到店加成</span><span class="mk-chip ok">+12%</span></div>
            <div class="mk-row"><span>剩余时长</span><span class="tnum">06:20</span></div>
            <span class="mk-btn sec sm" style="margin-top:auto">更换主打</span>
          </div>
        </div>
      </div>`;
    }
    if (v === 'C') {
      return `<div class="mk mk-scene" style="background-image:linear-gradient(90deg,rgba(19,43,36,0.78),rgba(19,43,36,0.18)),url('assets/flagship.jpg');padding:11px;display:grid;grid-template-columns:1.25fr 1fr;gap:10px;align-items:end">
        <div style="color:#fff">
          <div class="mk-lbl" style="color:#e6c486">方案 C · 旗舰海报展柜</div>
          <div class="mk-h mk-h-lg" style="color:#fff">春日主打 · 旗舰回店</div>
          <p style="margin:4px 0 8px;font-size:11px;color:#dfe8e3">先呈现品牌视觉，福利与协作收在右侧任务栏。</p>
          <span class="mk-btn gold sm">进入旗舰体验</span>
        </div>
        <div class="mk-panel" style="padding:8px">
          <div class="mk-lbl">今日福利</div>
          <div class="mk-row"><span>离线收益</span><b class="tnum">¥35</b></div>
          <div class="mk-row"><span>广告状态</span><span class="mk-chip warn">待确认</span></div>
          <div class="mk-row"><span>海报主打</span><span class="mk-chip ok">生效中</span></div>
        </div>
      </div>`;
    }
    return `<div class="mk" style="padding:10px;background:#f4efe6;gap:7px">
      <div class="mk-panel" style="display:flex;justify-content:space-between;align-items:center;border-left:4px solid #a97c3e">
        <div><div class="mk-lbl">方案 D · 紧凑权益进度条</div><b class="tnum">今日待领总计 ¥155 · 距现金帽还差 ¥345</b></div>
        <span class="mk-btn sm">一键领已确认</span>
      </div>
      <div class="mk-panel" style="display:grid;gap:7px">
        <div><div class="mk-row" style="padding:0 0 3px"><span>离线收益</span><span class="tnum">¥35 / 已就绪</span></div><div class="mk-bar"><i style="width:100%"></i></div></div>
        <div><div class="mk-row" style="padding:0 0 3px"><span>视频回调验证</span><span class="mk-chip warn">等待响应</span></div><div class="mk-bar gold"><i style="width:45%"></i></div></div>
        <div><div class="mk-row" style="padding:0 0 3px"><span>好友协作进度</span><span class="tnum">1 / 3</span></div><div class="mk-bar"><i style="width:33%"></i></div></div>
        <div><div class="mk-row" style="padding:0 0 3px"><span>海报推广曝光</span><span class="tnum">68%</span></div><div class="mk-bar"><i style="width:68%"></i></div></div>
      </div>
    </div>`;
  }

  /* ---------------- G8: Service / Self-Checkout / Hours / Global States ---------------- */
  function service(v) {
    if (v === 'A') {
      return `<div class="mk" style="padding:10px;background:#efe8dc;gap:7px">
        <div class="mk-lbl">方案 A · 统一顶部状态条 + 独立页</div>
        <div class="mk-panel" style="background:#edf5f1;border-color:#9fc4b6;display:flex;justify-content:space-between;padding:6px 10px;font-size:10.5px">
          <span>${ico.check} 已保存 09:38</span><span>网络在线</span><span>营业时钟 1×</span><span style="color:var(--gold)">广告等待确认</span>
        </div>
        <div class="mk-panel" style="flex:1">
          <div class="mk-h">服务台 · 退换货请求</div>
          <div class="mk-row"><span>顾客退换春日半裙 S→M</span><span class="mk-btn sm">处理</span></div>
          <div class="mk-row"><span>自助收银 02 号机纸卷偏低</span><span class="mk-btn sec sm">查看</span></div>
          <div class="mk-row"><span>花墙打卡活动运行中</span><span class="mk-chip ok">正常</span></div>
          <div class="mk-row"><span>全功能导览（触屏热区 ≥44px）</span><span class="mk-btn ghost sm">打开</span></div>
        </div>
      </div>`;
    }
    if (v === 'B') {
      return `<div class="mk" style="display:grid;grid-template-columns:1.35fr 1fr;gap:8px;padding:8px;background:#ddd5c7">
        <div class="mk-scene" style="background-image:linear-gradient(120deg,rgba(18,45,38,0.22),rgba(18,45,38,0.04)),url('screens/service.jpg');border-radius:4px;border:1px solid #bdb09b;padding:9px">
          <div class="mk-panel" style="max-width:210px;border-left:4px solid #1d4a3f">
            <div class="mk-lbl">方案 B · 场景服务卡</div>
            <b style="font-size:12px">服务台 · 1 笔待处理</b>
            <p class="mk-p" style="margin:3px 0 6px">顾客申请更换半裙尺码，核对订单后确认。</p>
            <span class="mk-btn sm">查看订单</span>
          </div>
        </div>
        <div class="mk-panel" style="display:flex;flex-direction:column;padding:8px">
          <div class="mk-lbl">全局状态面板</div>
          <div class="mk-row"><span>本地存档</span><span class="mk-chip ok">已保存</span></div>
          <div class="mk-row"><span>网络连接</span><span class="mk-chip ok">在线</span></div>
          <div class="mk-row"><span>广告回调</span><span class="mk-chip warn">结果未知</span></div>
          <div class="mk-row"><span>营业时间</span><span class="tnum">1× · 09:40</span></div>
          <div class="mk-row"><span>横屏适配</span><span class="mk-chip ok">已适配</span></div>
          <span class="mk-btn sec sm" style="margin-top:auto">全功能导览</span>
        </div>
      </div>`;
    }
    if (v === 'C') {
      return `<div class="mk mk-scene" style="background-image:url('screens/service.jpg');padding:10px;justify-content:space-between">
        <div style="display:flex;justify-content:flex-end;gap:5px;flex-wrap:wrap">
          <span class="mk-panel-dark" style="padding:4px 8px;font-size:10px">已保存</span>
          <span class="mk-panel-dark" style="padding:4px 8px;font-size:10px">1× 营业中</span>
          <span class="mk-panel-dark" style="padding:4px 8px;font-size:10px;border-color:#d9b878">回调待确认</span>
        </div>
        <div class="mk-panel" style="max-width:290px;display:flex;gap:9px;align-items:center;border-left:4px solid #a97c3e">
          <img class="mk-avatar lg" src="assets/p-su.webp" alt="苏掌柜">
          <div>
            <div class="mk-lbl">方案 C · 角色助手提醒</div>
            <b style="font-size:11.5px">“服务台有笔退换货，要我带你过去吗？”</b>
            <div style="display:flex;gap:5px;margin-top:6px"><span class="mk-btn sm">带我过去</span><span class="mk-btn ghost sm">稍后</span></div>
          </div>
        </div>
      </div>`;
    }
    return `<div class="mk" style="padding:9px;background:#e8e1d4;gap:7px">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <span class="mk-brand">方案 D · 监控台分屏总览</span>
        <span class="mk-chip info">实时刷新</span>
      </div>
      <div class="mk-grid-2" style="flex:1">
        <div class="mk-panel">
          <div class="mk-lbl">自助收银机</div>
          <div class="mk-row"><span>01 号机</span><span class="mk-chip ok">运行中</span></div>
          <div class="mk-row"><span>02 号机</span><span class="mk-chip warn">缺纸预警</span></div>
        </div>
        <div class="mk-panel">
          <div class="mk-lbl">服务台售后</div>
          <div class="mk-row"><span>退换货</span><span class="mk-chip err">1 待办</span></div>
          <div class="mk-row"><span>茶歇花墙</span><span class="mk-chip ok">正常</span></div>
        </div>
        <div class="mk-panel">
          <div class="mk-lbl">系统与存档</div>
          <div class="mk-row"><span>本地/云端</span><span class="mk-chip ok">已保存</span></div>
          <div class="mk-row"><span>广告回调</span><span class="mk-chip warn">未知</span></div>
        </div>
        <div class="mk-panel">
          <div class="mk-lbl">时间与视口</div>
          <div class="mk-row"><span>流速</span><span class="mk-chip">1× 2× 暂停</span></div>
          <div class="mk-row"><span>布局</span><span class="mk-chip ok">横屏触控</span></div>
        </div>
      </div>
    </div>`;
  }

  window.R3_MOCKS_G = { welcome, hud, workbench, catalog, floor, story, growth, service };
})();
