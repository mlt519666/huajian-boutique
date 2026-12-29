(function () {
  /* ---------------- O1: Login / Register / Account / Save ---------------- */
  function login(v) {
    if (v === 'A') {
      return `<div class="mk" style="padding:14px;background:#efe8dc;justify-content:center;align-items:center">
        <div class="mk-panel" style="width:min(270px,100%);padding:13px">
          <div class="mk-lbl">方案 A · 居中精修单卡</div>
          <div class="mk-h">回到花间衣铺</div>
          <div class="mk-input" style="margin:6px 0">手机号 / 账号</div>
          <div class="mk-input" style="margin:6px 0">密码</div>
          <span class="mk-btn" style="width:100%;margin-top:4px">登录并继续</span>
          <div style="display:flex;justify-content:space-between;margin-top:8px;font-size:10px" class="muted">
            <span>游客体验（不覆写）</span><span>隐私说明</span>
          </div>
        </div>
      </div>`;
    }
    if (v === 'B') {
      return `<div class="mk" style="display:grid;grid-template-columns:1fr 1.15fr;gap:9px;padding:11px;background:#efe8dc;align-items:stretch">
        <div class="mk-panel" style="display:flex;flex-direction:column;justify-content:center;gap:6px">
          <div class="mk-lbl">方案 B · 账号入口</div>
          <div class="mk-h">登录或注册</div>
          <div class="mk-input">账号 / 手机号</div>
          <span class="mk-btn" style="width:100%">登录账号</span>
          <span class="mk-btn ghost" style="width:100%">游客体验</span>
        </div>
        <div class="mk-panel" style="display:flex;flex-direction:column;gap:6px;border-top:3px solid #a97c3e">
          <div class="mk-lbl">存档状态核对</div>
          <div class="mk-row" style="background:#eff5f2;padding:6px;border-radius:3px"><span><b>苏掌柜 · D1</b><br><span class="muted tnum" style="font-size:9.5px">09:38 已保存</span></span><span class="mk-chip ok">云端</span></div>
          <div class="mk-row" style="padding:6px"><span><b>新建存档</b><br><span class="muted" style="font-size:9.5px">不覆盖旧进度</span></span><span class="mk-chip">安全</span></div>
          <div class="mk-p" style="margin-top:auto">隐私协议勾选框已放大至 44px 触控区。</div>
        </div>
      </div>`;
    }
    if (v === 'C') {
      return `<div class="mk mk-scene" style="background-image:linear-gradient(120deg,rgba(20,44,37,0.72),rgba(20,44,37,0.25)),url('assets/storefront.jpg');padding:14px;justify-content:center;align-items:center">
        <div class="mk-panel" style="width:min(360px,100%);border-left:4px solid #a97c3e;padding:13px">
          <div class="mk-lbl">方案 C · 门面实景路由</div>
          <div class="mk-h">你要从哪里继续？</div>
          <p class="mk-p" style="margin:4px 0 9px">检测到现有存档「苏掌柜 · D1」，游客体验不会覆盖账号数据。</p>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <span class="mk-btn">继续现有存档</span>
            <span class="mk-btn sec">登录其他账号</span>
            <span class="mk-btn ghost">隐私</span>
          </div>
        </div>
      </div>`;
    }
    return `<div class="mk mk-scene" style="background-image:linear-gradient(180deg,rgba(16,32,27,0.12),rgba(16,32,27,0.72)),url('assets/storefront.jpg');justify-content:space-between;padding:12px">
      <div style="text-align:center;color:#fff;padding-top:16px">
        <div class="mk-lbl" style="color:#e5c589">方案 D · 紧凑横幅条</div>
        <div class="mk-h mk-h-lg" style="color:#fff">FLEUR · 花间衣铺</div>
      </div>
      <div class="mk-panel" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px">
        <span style="font-size:11px"><b>存档就绪</b> <span class="muted">· 苏掌柜 D1</span></span>
        <div style="display:flex;gap:5px">
          <span class="mk-btn gold sm">开始营业</span>
          <span class="mk-btn sec sm">账号</span>
          <span class="mk-btn ghost sm">游客</span>
        </div>
      </div>
    </div>`;
  }

  /* ---------------- O2: Staff ---------------- */
  function staff(v) {
    const people = [
      ['林婉清', '收银 · Lv.4', 'assets/p-cashier.webp', '在岗', 'ok'],
      ['程慕远', '导购 · Lv.3', 'assets/p-stylist.webp', '可培训', 'warn'],
      ['顾清韵', '改衣 · Lv.2', 'assets/p-tailor.webp', '在岗', 'ok'],
      ['周明安', '理货 · Lv.2', 'assets/p-merch.webp', '休息', 'info']
    ];
    if (v === 'A') {
      return `<div class="mk" style="padding:10px;background:#efe8dc;gap:7px">
        <div style="display:flex;justify-content:space-between;align-items:center"><span class="mk-lbl">方案 A · 立绘卡片网格</span><span class="mk-btn sm">招聘员工</span></div>
        <div class="mk-grid-2" style="flex:1">
          ${people.map((p, i) => `<div class="mk-panel" style="display:flex;gap:8px;align-items:center;padding:7px;${i === 0 ? 'border:2px solid #a97c3e' : ''}">
            <img class="mk-avatar lg" src="${p[2]}" alt="${p[0]}">
            <div><b style="font-size:11.5px">${p[0]}</b><div class="muted" style="font-size:10px">${p[1]}</div><span class="mk-chip ${p[4]}" style="margin-top:3px">${p[3]}</span></div>
          </div>`).join('')}
        </div>
      </div>`;
    }
    if (v === 'B') {
      return `<div class="mk" style="display:grid;grid-template-columns:138px minmax(0,1fr);gap:8px;padding:9px;background:#efe8dc">
        <div class="mk-panel" style="padding:7px">
          <div class="mk-lbl">方案 B · 名单</div>
          ${people.map((p, i) => `<div class="mk-row" style="padding:5px;${i === 0 ? 'background:#eff5f2;border-left:3px solid #a97c3e' : ''}">
            <span style="display:flex;gap:6px;align-items:center"><img class="mk-avatar" style="width:24px;height:24px" src="${p[2]}" alt="${p[0]}"><span style="font-size:10.5px"><b>${p[0]}</b></span></span>
            <span class="mk-dot ${p[4] === 'warn' ? 'gold' : ''}"></span>
          </div>`).join('')}
        </div>
        <div class="mk-panel" style="display:flex;flex-direction:column;gap:5px;padding:9px">
          <div style="display:flex;gap:9px;align-items:center">
            <img class="mk-avatar lg" src="assets/p-cashier.webp" alt="林婉清">
            <div><div class="mk-lbl">员工档案</div><div class="mk-h">林婉清</div><span class="mk-chip ok">收银岗位 · 在岗</span></div>
          </div>
          <div class="mk-row"><span>熟练度</span><b class="tnum">Lv.4 · 78%</b></div>
          <div class="mk-bar"><i style="width:78%"></i></div>
          <div class="mk-row"><span>日薪</span><b class="tnum">¥60 / 日</b></div>
          <div style="display:flex;gap:5px;margin-top:auto"><span class="mk-btn sm">培训</span><span class="mk-btn sec sm">调岗</span><span class="mk-btn danger sm">解雇</span></div>
        </div>
      </div>`;
    }
    if (v === 'C') {
      return `<div class="mk" style="padding:10px;background:#efe8dc;gap:7px">
        <div class="mk-lbl">方案 C · 岗位排班看板</div>
        <div class="mk-grid-3" style="flex:1">
          <div class="mk-panel" style="border-top:3px solid #1d4a3f"><b>收银台 (1/1)</b><div style="display:flex;gap:6px;align-items:center;margin:7px 0 5px"><img class="mk-avatar" style="width:26px;height:26px" src="assets/p-cashier.webp" alt=""><span style="font-size:11px">林婉清</span></div><span class="mk-chip ok">满员稳定</span></div>
          <div class="mk-panel" style="border-top:3px solid #9b443b"><b>导购区 (1/2)</b><div style="display:flex;gap:6px;align-items:center;margin:7px 0 5px"><img class="mk-avatar" style="width:26px;height:26px" src="assets/p-stylist.webp" alt=""><span style="font-size:11px">程慕远</span></div><span class="mk-chip err">缺 1 人</span></div>
          <div class="mk-panel" style="border-top:3px solid #a97c3e"><b>改衣台 (1/1)</b><div style="display:flex;gap:6px;align-items:center;margin:7px 0 5px"><img class="mk-avatar" style="width:26px;height:26px" src="assets/p-tailor.webp" alt=""><span style="font-size:11px">顾清韵</span></div><span class="mk-chip warn">可培训</span></div>
        </div>
      </div>`;
    }
    return `<div class="mk" style="padding:9px;background:#f4efe6;gap:6px">
      <div style="display:flex;justify-content:space-between;align-items:center"><span class="mk-lbl">方案 D · 紧凑花名册</span><span class="mk-btn sm">+ 招聘</span></div>
      <table class="mk-tbl">
        <thead><tr><th>姓名</th><th>岗位</th><th>等级</th><th>日薪</th><th>状态</th></tr></thead>
        <tbody>
          ${people.map((p, i) => `<tr class="${i === 0 ? 'sel' : ''}"><td><b>${p[0]}</b></td><td>${p[1].split(' · ')[0]}</td><td class="tnum">${p[1].split(' · ')[1]}</td><td class="tnum">¥${60 - i * 8}</td><td><span class="mk-chip ${p[4]}">${p[3]}</span></td></tr>`).join('')}
        </tbody>
      </table>
    </div>`;
  }

  /* ---------------- O3: Suppliers ---------------- */
  function supplier(v) {
    if (v === 'A') {
      return `<div class="mk" style="padding:10px;background:#efe8dc;gap:7px">
        <div class="mk-lbl">方案 A · 供应商磁贴</div>
        <div class="mk-grid-3" style="flex:1">
          <div class="mk-panel" style="border:2px solid #a97c3e"><b>春风布行</b><div class="mk-p">女装面料 · 起订 2 件</div><span class="mk-chip ok" style="margin-top:6px">当日达</span></div>
          <div class="mk-panel"><b>素色工坊</b><div class="mk-p">真丝配饰 · 起订 5 件</div><span class="mk-chip info" style="margin-top:6px">1 日达</span></div>
          <div class="mk-panel"><b>童趣织造</b><div class="mk-p">童装棉麻 · 起订 4 件</div><span class="mk-chip warn" style="margin-top:6px">2 日达</span></div>
        </div>
      </div>`;
    }
    if (v === 'B') {
      return `<div class="mk" style="display:grid;grid-template-columns:130px minmax(0,1fr);gap:8px;padding:9px;background:#efe8dc">
        <div class="mk-panel" style="padding:7px">
          <div class="mk-lbl">方案 B · 供应商</div>
          <div class="mk-row" style="background:#eff5f2;padding:5px;border-left:3px solid #a97c3e"><b>春风布行</b></div>
          <div class="mk-row" style="padding:5px">素色工坊</div>
          <div class="mk-row" style="padding:5px">童趣织造</div>
        </div>
        <div class="mk-panel" style="display:flex;flex-direction:column;padding:9px">
          <div class="mk-lbl">当期报价</div>
          <div class="mk-h">桃花短衫 · 春风布行</div>
          <div class="mk-row"><span>单件进价</span><b class="tnum">¥34</b></div>
          <div class="mk-row"><span>起订量</span><b class="tnum">2 件</b></div>
          <div class="mk-row"><span>预计到货</span><b class="tnum">D1 18:00</b></div>
          <span class="mk-btn sm" style="margin-top:auto">加入采购单 (¥68)</span>
        </div>
      </div>`;
    }
    if (v === 'C') {
      return `<div class="mk" style="padding:10px;background:#efe8dc;gap:8px;justify-content:center">
        <div class="mk-lbl">方案 C · 采购链路看板</div>
        <div style="display:grid;grid-template-columns:1fr auto 1fr auto 1fr;gap:6px;align-items:center">
          <div class="mk-panel" style="border-top:3px solid #1d4a3f"><b>春风布行</b><div class="mk-p">关联 12 款女装</div></div>
          <span style="color:var(--gold);font-weight:700">→</span>
          <div class="mk-panel" style="border-top:3px solid #a97c3e"><b>桃花短衫</b><div class="mk-p tnum">¥34 × 2</div></div>
          <span style="color:var(--gold);font-weight:700">→</span>
          <div class="mk-panel" style="border-top:3px solid #466675"><b>在途 D1</b><div class="mk-p tnum">18:00 到仓</div></div>
        </div>
        <div style="display:flex;justify-content:flex-end"><span class="mk-btn sm">查看全部在途单</span></div>
      </div>`;
    }
    return `<div class="mk" style="padding:9px;background:#f4efe6;gap:6px">
      <div class="mk-lbl">方案 D · 比价矩阵表格</div>
      <table class="mk-tbl">
        <thead><tr><th>供应商</th><th>主营</th><th>均价</th><th>起订</th><th>交期</th></tr></thead>
        <tbody>
          <tr class="sel"><td><b>春风布行</b></td><td>女装</td><td class="tnum">¥34</td><td class="tnum">2</td><td><span class="mk-chip ok">当日</span></td></tr>
          <tr><td><b>素色工坊</b></td><td>丝巾</td><td class="tnum">¥22</td><td class="tnum">5</td><td><span class="mk-chip info">1 日</span></td></tr>
          <tr><td><b>童趣织造</b></td><td>童装</td><td class="tnum">¥29</td><td class="tnum">4</td><td><span class="mk-chip warn">2 日</span></td></tr>
        </tbody>
      </table>
    </div>`;
  }

  /* ---------------- O4: Theme & Lighting ---------------- */
  function light(v) {
    if (v === 'A') {
      return `<div class="mk" style="padding:10px;background:#efe8dc;gap:7px">
        <div class="mk-lbl">方案 A · 预设色板磁贴</div>
        <div class="mk-grid-2" style="flex:1">
          <div class="mk-panel" style="padding:6px;border:2px solid #a97c3e"><div style="height:36px;border-radius:3px;background:linear-gradient(120deg,#1d4a3f,#c29b57);margin-bottom:4px"></div><b>翡翠鎏金</b> <span class="mk-chip ok">当前</span></div>
          <div class="mk-panel" style="padding:6px"><div style="height:36px;border-radius:3px;background:linear-gradient(120deg,#6e5a47,#d4bda3);margin-bottom:4px"></div><b>暖陶侘寂</b></div>
          <div class="mk-panel" style="padding:6px"><div style="height:36px;border-radius:3px;background:linear-gradient(120deg,#25384d,#7a98b0);margin-bottom:4px"></div><b>黛蓝轻奢</b></div>
          <div class="mk-panel" style="padding:6px"><div style="height:36px;border-radius:3px;background:linear-gradient(120deg,#8a5a68,#e7c2c8);margin-bottom:4px"></div><b>樱花柔光</b></div>
        </div>
      </div>`;
    }
    if (v === 'B') {
      return `<div class="mk" style="display:grid;grid-template-columns:118px minmax(0,1fr);gap:8px;padding:9px;background:#efe8dc">
        <div class="mk-panel" style="padding:7px">
          <div class="mk-lbl">方案 B · 主题</div>
          <div class="mk-row" style="background:#eff5f2;padding:5px;border-left:3px solid #a97c3e"><b>翡翠鎏金</b></div>
          <div class="mk-row" style="padding:5px">暖陶侘寂</div>
          <div class="mk-row" style="padding:5px">黛蓝轻奢</div>
          <div class="mk-row" style="padding:5px">樱花柔光</div>
        </div>
        <div class="mk-panel" style="padding:8px;display:flex;flex-direction:column;gap:5px">
          <div class="mk-scene" style="height:68px;border-radius:3px;background-image:linear-gradient(120deg,rgba(29,74,63,0.45),rgba(194,155,87,0.28)),url('screens/ambiance.jpg')">
            <span class="mk-chip ok" style="position:absolute;left:6px;bottom:6px;background:rgba(255,253,248,0.92)">预览中 · 未扣款</span>
          </div>
          <div class="mk-row"><span>主灯强度</span><b class="tnum">72%</b></div>
          <div class="mk-bar"><i style="width:72%"></i></div>
          <div class="mk-row"><span>色温</span><b class="tnum">4200K</b></div>
          <span class="mk-btn sm" style="margin-top:auto">保存并应用</span>
        </div>
      </div>`;
    }
    if (v === 'C') {
      return `<div class="mk mk-scene" style="background-image:linear-gradient(90deg,rgba(25,58,49,0.25),rgba(194,155,87,0.2)),url('screens/ambiance.jpg');padding:10px;justify-content:space-between;flex-direction:row;align-items:stretch">
        <span class="mk-chip" style="align-self:start;background:rgba(255,253,248,0.92)">方案 C · 店内直调浮层</span>
        <div class="mk-panel-dark" style="width:126px;display:flex;flex-direction:column;gap:5px">
          <div class="mk-lbl" style="color:#dfc188">快捷光效</div>
          <span class="mk-btn gold sm">翡翠鎏金</span>
          <span class="mk-btn sec sm">暖陶侘寂</span>
          <span class="mk-btn sec sm">黛蓝轻奢</span>
          <span class="muted" style="font-size:9.5px;margin-top:auto">已保存预设</span>
        </div>
      </div>`;
    }
    return `<div class="mk" style="padding:10px;background:#efe8dc;gap:7px">
      <div class="mk-lbl">方案 D · 昼夜光效对比</div>
      <div style="flex:1;display:grid;grid-template-columns:1fr 1fr;gap:4px;min-height:110px">
        <div class="mk-scene" style="border-radius:4px;background-image:linear-gradient(180deg,rgba(255,244,224,0.18),rgba(255,244,224,0.08)),url('screens/ambiance.jpg')">
          <span class="mk-chip" style="position:absolute;left:6px;top:6px;background:rgba(255,253,248,0.92)">日间 5200K</span>
        </div>
        <div class="mk-scene" style="border-radius:4px;background-image:linear-gradient(180deg,rgba(22,38,34,0.52),rgba(176,126,64,0.34)),url('screens/ambiance.jpg')">
          <span class="mk-chip warn" style="position:absolute;right:6px;top:6px">暮色 3200K</span>
        </div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center"><span class="mk-p">同屏评估夜间客流氛围</span><span class="mk-btn sm">应用此方案</span></div>
    </div>`;
  }

  /* ---------------- O5: Cast / Character Encyclopedia ---------------- */
  function cast(v) {
    const chars = [
      ['苏掌柜', '店主', 'assets/p-su.webp', '已解锁'],
      ['林婉清', '首单委托', 'assets/p-lin.webp', '4/6'],
      ['顾清韵', '改衣师', 'assets/p-tailor.webp', '3/6'],
      ['程慕远', '导购', 'assets/p-stylist.webp', '2/6']
    ];
    if (v === 'A') {
      return `<div class="mk" style="padding:10px;background:#efe8dc;gap:7px">
        <div class="mk-lbl">方案 A · 头像索引网格</div>
        <div class="mk-grid-4" style="flex:1">
          ${chars.map((c, i) => `<div class="mk-panel" style="padding:6px;text-align:center;${i === 1 ? 'border:2px solid #a97c3e' : ''}">
            <img class="mk-avatar lg" style="margin:0 auto 5px;width:46px;height:46px" src="${c[2]}" alt="${c[0]}">
            <b style="font-size:10.5px;display:block">${c[0]}</b>
            <span class="muted" style="font-size:9px">${c[3]}</span>
          </div>`).join('')}
        </div>
      </div>`;
    }
    if (v === 'B') {
      return `<div class="mk" style="display:grid;grid-template-columns:118px minmax(0,1fr);gap:8px;padding:9px;background:#efe8dc">
        <div class="mk-panel" style="padding:7px">
          <div class="mk-lbl">方案 B · 名单</div>
          ${chars.map((c, i) => `<div class="mk-row" style="padding:5px;${i === 1 ? 'background:#eff5f2;border-left:3px solid #a97c3e' : ''}"><b>${c[0]}</b><span class="muted tnum" style="font-size:9.5px">${c[3]}</span></div>`).join('')}
        </div>
        <div class="mk-panel" style="display:grid;grid-template-columns:84px 1fr;gap:9px;padding:8px;align-items:center">
          <img class="mk-avatar xl" style="height:112px" src="assets/p-lin.webp" alt="林婉清">
          <div>
            <div class="mk-lbl">角色档案</div>
            <div class="mk-h">林婉清</div>
            <div class="mk-row"><span>身份</span><b>首单委托客</b></div>
            <div class="mk-row"><span>资料</span><b class="tnum">4 / 6</b></div>
            <span class="mk-btn sm" style="margin-top:6px">前往所在工位</span>
          </div>
        </div>
      </div>`;
    }
    if (v === 'C') {
      return `<div class="mk" style="padding:10px;background:#efe8dc;gap:7px">
        <div class="mk-lbl">方案 C · 店内站位场景卡</div>
        <div class="mk-grid-2" style="flex:1">
          <div class="mk-scene" style="border-radius:4px;background-image:linear-gradient(180deg,transparent,rgba(18,38,32,0.78)),url('screens/alter-scene.jpg');display:flex;align-items:end;padding:7px;color:#fff">
            <div style="display:flex;gap:6px;align-items:center"><img class="mk-avatar" style="width:28px;height:28px" src="assets/p-lin.webp" alt=""><div><b style="font-size:11px">改衣台 · 林婉清</b><div style="font-size:9.5px;color:#dbe4de">点击前往互动</div></div></div>
          </div>
          <div class="mk-scene" style="border-radius:4px;background-image:linear-gradient(180deg,transparent,rgba(18,38,32,0.78)),url('screens/cashier-scene.jpg');display:flex;align-items:end;padding:7px;color:#fff">
            <div style="display:flex;gap:6px;align-items:center"><img class="mk-avatar" style="width:28px;height:28px" src="assets/p-su.webp" alt=""><div><b style="font-size:11px">收银台 · 苏掌柜</b><div style="font-size:9.5px;color:#dbe4de">可查看开店记录</div></div></div>
          </div>
        </div>
      </div>`;
    }
    return `<div class="mk" style="display:grid;grid-template-columns:92px minmax(0,1fr) 104px;gap:6px;padding:8px;background:#e8dfd1">
      <div class="mk-panel" style="padding:6px">
        <div class="mk-lbl">名册</div>
        <div class="mk-row" style="font-size:10px">苏掌柜</div>
        <div class="mk-row" style="font-size:10px;background:#eff5f2"><b>林婉清</b></div>
        <div class="mk-row" style="font-size:10px">顾清韵</div>
      </div>
      <div class="mk-panel" style="padding:6px;display:flex;align-items:center;justify-content:center">
        <img class="mk-avatar xl" style="height:128px;object-fit:contain;background:#f4efe6" src="assets/p-lin.webp" alt="林婉清">
      </div>
      <div class="mk-panel" style="padding:6px">
        <div class="mk-lbl">方案 D · 双侧</div>
        <b style="font-size:11px">关系 4/6</b>
        <p class="mk-p" style="margin:4px 0">偏好真丝与合身腰线。</p>
        <span class="mk-btn sec sm" style="width:100%">收起侧栏</span>
      </div>
    </div>`;
  }

  /* ---------------- O6: Audio / Settings / Legal ---------------- */
  function settings(v) {
    if (v === 'A') {
      return `<div class="mk" style="padding:11px;background:#efe8dc;justify-content:center">
        <div class="mk-panel" style="width:min(380px,100%);margin:0 auto;padding:10px">
          <div class="mk-lbl">方案 A · 分组单列清单</div>
          <div class="mk-row"><span>背景音乐</span><span class="mk-toggle"></span></div>
          <div class="mk-row"><span>交互音效</span><span class="mk-toggle"></span></div>
          <div class="mk-row"><span>触屏操作说明</span><span class="muted">查看 →</span></div>
          <div class="mk-row"><span>隐私政策与用户协议</span><span class="muted">查看 →</span></div>
          <div class="mk-row" style="border-top:1px dashed #d6a29a;padding-top:7px"><span style="color:var(--red)">注销账号</span><span class="mk-chip err">二次确认</span></div>
        </div>
      </div>`;
    }
    if (v === 'B') {
      return `<div class="mk" style="display:grid;grid-template-columns:112px minmax(0,1fr);gap:8px;padding:9px;background:#efe8dc">
        <div class="mk-panel" style="padding:7px">
          <div class="mk-lbl">方案 B · 分类</div>
          <div class="mk-row" style="background:#eff5f2;padding:5px;border-left:3px solid #a97c3e"><b>音频</b></div>
          <div class="mk-row" style="padding:5px">操作</div>
          <div class="mk-row" style="padding:5px">隐私</div>
          <div class="mk-row" style="padding:5px;color:var(--red)">危险操作</div>
        </div>
        <div class="mk-panel" style="padding:9px;display:flex;flex-direction:column;gap:5px">
          <div class="mk-lbl">音频设置</div>
          <div class="mk-row"><span>背景音乐</span><span class="mk-toggle"></span></div>
          <div class="mk-row"><span>主音量</span><b class="tnum">68%</b></div>
          <div class="mk-bar"><i style="width:68%"></i></div>
          <div style="margin-top:auto;display:flex;justify-content:space-between;align-items:center"><span class="mk-chip ok">已保存</span><span class="mk-btn sm">恢复默认</span></div>
        </div>
      </div>`;
    }
    if (v === 'C') {
      return `<div class="mk mk-scene" style="background-image:url('screens/hud.jpg');padding:10px;align-items:flex-end">
        <div class="mk-panel" style="width:196px;padding:9px">
          <div class="mk-lbl">方案 C · 右上轻量浮层</div>
          <div class="mk-row"><span>音乐</span><span class="mk-toggle"></span></div>
          <div class="mk-row"><span>音效</span><span class="mk-toggle off"></span></div>
          <div class="mk-row"><span>静音</span><span class="mk-chip">快捷 M</span></div>
          <span class="mk-btn sec sm" style="width:100%;margin-top:5px">完整设置与协议</span>
        </div>
      </div>`;
    }
    return `<div class="mk mk-scene" style="background-image:url('screens/hud.jpg');justify-content:flex-end;padding:10px">
      <div class="mk-panel" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:7px 11px">
        <span class="mk-lbl" style="margin:0">方案 D · 底部快捷条</span>
        <div style="display:flex;gap:8px;align-items:center;font-size:11px">
          <span style="display:inline-flex;gap:4px;align-items:center">音乐 <span class="mk-toggle"></span></span>
          <span style="display:inline-flex;gap:4px;align-items:center">音效 <span class="mk-toggle"></span></span>
          <span class="mk-btn ghost sm">协议 / 注销</span>
        </div>
      </div>
    </div>`;
  }

  /* ---------------- O7: Floor Map & Navigation ---------------- */
  function map(v) {
    const plan = `<div style="position:relative;flex:1;min-height:96px;background:#e9e1d2;border:1px solid #c3b49d;border-radius:4px;display:grid;grid-template-columns:1fr 1.2fr 1fr;grid-template-rows:1fr 1fr;gap:4px;padding:5px;font-size:9.5px">
      <div style="background:#f5efe3;border:1px solid #c9bba5;padding:4px;border-radius:2px">后仓收货</div>
      <div style="background:#eaf2ee;border:1.5px solid #1d4a3f;padding:4px;border-radius:2px"><b>女装主厅</b></div>
      <div style="background:#f5efe3;border:1px solid #c9bba5;padding:4px;border-radius:2px">试衣间</div>
      <div style="background:#f7efe0;border:1.5px solid #a97c3e;padding:4px;border-radius:2px"><b>改衣台 ●</b></div>
      <div style="background:#edf3f5;border:1.5px solid #466675;padding:4px;border-radius:2px"><b>收银台</b></div>
      <div style="background:#f5efe3;border:1px solid #c9bba5;padding:4px;border-radius:2px">花墙茶歇</div>
    </div>`;
    if (v === 'A') {
      return `<div class="mk" style="padding:10px;background:#efe8dc;gap:6px">
        <div class="mk-lbl">方案 A · 简洁平面分区图</div>
        ${plan}
        <div class="mk-p">点击任意区域直接瞬切，金色圆点为当前待办。</div>
      </div>`;
    }
    if (v === 'B') {
      return `<div class="mk" style="display:grid;grid-template-columns:1.35fr 1fr;gap:8px;padding:9px;background:#efe8dc">
        <div class="mk-panel" style="display:flex;flex-direction:column;gap:5px"><div class="mk-lbl">方案 B · 平面图</div>${plan}</div>
        <div class="mk-panel" style="padding:7px;display:flex;flex-direction:column">
          <div class="mk-lbl">直达工位</div>
          <div class="mk-row"><span><b>收银台</b></span><span class="mk-btn sm">前往</span></div>
          <div class="mk-row"><span><b>改衣台</b></span><span class="mk-chip warn">待办</span></div>
          <div class="mk-row"><span>后仓收货</span><span class="mk-btn ghost sm">前往</span></div>
          <div class="mk-row"><span>花墙茶歇</span><span class="mk-btn ghost sm">前往</span></div>
        </div>
      </div>`;
    }
    if (v === 'C') {
      return `<div class="mk mk-scene" style="background-image:url('screens/hud.jpg');padding:10px;justify-content:space-between;flex-direction:row;align-items:start">
        <span class="mk-chip" style="background:rgba(255,253,248,0.92)">方案 C · 右上角迷你雷达</span>
        <div class="mk-panel" style="width:142px;padding:6px">
          <div class="mk-lbl">1F 雷达</div>
          <div style="height:68px;background:#e8e0d1;border:1px solid #bfb09a;border-radius:3px;position:relative">
            <span style="position:absolute;left:18%;top:22%;font-size:8.5px;color:#1d4a3f">仓</span>
            <span style="position:absolute;left:48%;top:42%;width:8px;height:8px;border-radius:50%;background:#1d4a3f"></span>
            <span style="position:absolute;right:16%;bottom:20%;width:8px;height:8px;border-radius:50%;background:#a97c3e"></span>
          </div>
          <span class="mk-btn sec sm" style="width:100%;margin-top:4px">展开全图</span>
        </div>
      </div>`;
    }
    return `<div class="mk" style="padding:10px;background:#efe8dc;gap:7px;justify-content:center">
      <div class="mk-lbl">方案 D · 经营动线路线卡</div>
      <div style="display:grid;grid-template-columns:1fr auto 1fr auto 1fr auto 1fr;gap:4px;align-items:center">
        <div class="mk-panel" style="text-align:center;padding:6px"><b>1. 收货</b><div class="muted" style="font-size:9px">后仓</div></div>
        <span style="color:var(--gold)">→</span>
        <div class="mk-panel" style="text-align:center;padding:6px"><b>2. 上架</b><div class="muted" style="font-size:9px">主厅</div></div>
        <span style="color:var(--gold)">→</span>
        <div class="mk-panel" style="text-align:center;padding:6px;border:1.5px solid #a97c3e"><b>3. 改衣</b><div style="font-size:9px;color:var(--gold)">待办</div></div>
        <span style="color:var(--gold)">→</span>
        <div class="mk-panel" style="text-align:center;padding:6px"><b>4. 收银</b><div class="muted" style="font-size:9px">前台</div></div>
      </div>
    </div>`;
  }

  /* ---------------- O8: Illustrated Help ---------------- */
  function help(v) {
    if (v === 'A') {
      return `<div class="mk" style="padding:10px;background:#efe8dc;justify-content:center">
        <div class="mk-panel" style="width:min(380px,100%);margin:0 auto;padding:9px;display:flex;flex-direction:column;gap:6px">
          <div style="display:flex;justify-content:space-between"><span class="mk-lbl">方案 A · 步骤图卡翻页</span><span class="tnum" style="font-size:10px">1 / 4</span></div>
          <img src="assets/help-checkout.webp" alt="收银图解" style="height:78px;width:100%;object-fit:cover;border-radius:3px;border:1px solid #d4c6b2">
          <div style="display:flex;justify-content:space-between;align-items:center"><span style="font-size:11px"><b>扫码收银：</b>点击商品扫条码再收款</span><span class="mk-btn sm">下一步</span></div>
        </div>
      </div>`;
    }
    if (v === 'B') {
      return `<div class="mk" style="display:grid;grid-template-columns:112px minmax(0,1fr);gap:8px;padding:9px;background:#efe8dc">
        <div class="mk-panel" style="padding:7px">
          <div class="mk-lbl">方案 B · 目录</div>
          <div class="mk-row" style="background:#eff5f2;padding:5px;border-left:3px solid #a97c3e"><b>收银流程</b></div>
          <div class="mk-row" style="padding:5px">改衣工位</div>
          <div class="mk-row" style="padding:5px">采购补货</div>
          <div class="mk-row" style="padding:5px">触屏手势</div>
        </div>
        <div class="mk-panel" style="padding:8px;display:flex;flex-direction:column;gap:5px">
          <img src="assets/help-checkout.webp" alt="收银图解" style="height:72px;width:100%;object-fit:cover;border-radius:3px;border:1px solid #d4c6b2">
          <div class="mk-p"><b>要点：</b>先扫描全部商品 → 确认金额 → 装入纸袋递给顾客。</div>
        </div>
      </div>`;
    }
    if (v === 'C') {
      return `<div class="mk mk-scene" style="background-image:url('screens/cashier-scene.jpg');padding:10px;justify-content:center;align-items:center">
        <div class="mk-panel" style="width:min(270px,100%);border-top:3px solid #a97c3e;padding:9px">
          <div style="display:flex;justify-content:space-between"><span class="mk-lbl">方案 C · 情境弹出卡</span><span class="mk-chip">?</span></div>
          <img src="assets/help-checkout.webp" alt="收银图解" style="height:64px;width:100%;object-fit:cover;border-radius:3px;margin:4px 0">
          <div style="display:flex;justify-content:space-between;align-items:center"><span class="mk-p">不离场看完当前步骤</span><span class="mk-btn sm">知道了</span></div>
        </div>
      </div>`;
    }
    return `<div class="mk" style="padding:9px;background:#f4efe6;gap:6px">
      <div class="mk-lbl">方案 D · 键位与手势速查表</div>
      <table class="mk-tbl">
        <thead><tr><th>操作</th><th>键鼠</th><th>横屏触控</th></tr></thead>
        <tbody>
          <tr class="sel"><td>打开地图</td><td class="tnum">M</td><td>点左上雷达</td></tr>
          <tr><td>切换工位</td><td class="tnum">T</td><td>底栏工位钮</td></tr>
          <tr><td>互动/扫码</td><td class="tnum">E / 单击</td><td>直接点商品</td></tr>
          <tr><td>打开图解</td><td class="tnum">H</td><td>右上角 ?</td></tr>
        </tbody>
      </table>
    </div>`;
  }

  window.R3_MOCKS_O = { login, staff, supplier, light, cast, settings, map, help };
})();
