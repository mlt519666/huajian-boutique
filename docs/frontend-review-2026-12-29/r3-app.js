(function () {
  const STORAGE_KEY = 'fleur_r3_decisions_v2';
  const MODS = window.R3_DATA.modules;
  const KEEP = window.R3_DATA.keepItems;
  const MOCKS_G = window.R3_MOCKS_G;
  const MOCKS_O = window.R3_MOCKS_O;
  const KEYS = ['A', 'B', 'C', 'D'];

  const state = loadState();
  let currentFilter = 'all';
  let viewMode = state.viewMode || 'grid'; // default side-by-side so all 4 options are immediately visible

  function loadState() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return {
        choices: raw.choices || {},
        remarks: raw.remarks || {},
        tabs: raw.tabs || {},
        baseline: raw.baseline || {},
        g3Ctx: raw.g3Ctx || 'cashier',
        viewMode: raw.viewMode || 'grid'
      };
    } catch {
      return { choices: {}, remarks: {}, tabs: {}, baseline: {}, g3Ctx: 'cashier', viewMode: 'grid' };
    }
  }

  function saveState() {
    state.viewMode = viewMode;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch { /* ignore quota */ }
  }

  function toast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove('show'), 1800);
  }

  function esc(str) {
    return String(str || '').replace(/[&<>"']/g, s => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[s]));
  }

  function getMockHtml(mod, variant) {
    if (mod.kind === 'redesign') {
      if (mod.type === 'workbench') return MOCKS_G.workbench(variant, state.g3Ctx);
      return MOCKS_G[mod.type](variant);
    }
    return MOCKS_O[mod.type](variant);
  }

  function renderJumpStrip() {
    const strip = document.getElementById('jumpStrip');
    if (!strip) return;
    strip.innerHTML = `<span class="jump-label">快速跳转</span>` + MODS.map(m => {
      const c = state.choices[m.id];
      const cls = c === 'REJECT' ? 'reject' : c ? 'decided' : '';
      const badge = c === 'REJECT' ? '重做' : c ? c : '待选';
      return `<a href="#mod-${m.id}" class="jump-chip ${cls}"><b>${m.id}</b><span>${badge}</span></a>`;
    }).join('');
  }

  function renderKeep() {
    const box = document.getElementById('keepList');
    if (!box) return;
    box.innerHTML = KEEP.map(k => `<div class="keep-item"><b>${esc(k.title)}</b><span>${esc(k.note)}</span></div>`).join('');
  }

  function renderModule(mod) {
    const picked = state.choices[mod.id] || '';
    const activeTab = state.tabs[mod.id] || mod.rec || 'B';
    const baseMode = state.baseline[mod.id] || 'old';
    const remark = state.remarks[mod.id] || '';

    const imgSrc = baseMode === 'prop' ? mod.propImg : mod.oldImg;
    const imgCap = baseMode === 'prop' ? mod.propLabel : mod.oldLabel;

    const statusText = picked === 'REJECT' ? '需返工重做' : picked ? `已拍板 · 方案 ${picked}` : '待拍板';
    const statusCls = picked === 'REJECT' ? 'reject' : picked ? 'decided' : '';
    const cardCls = picked === 'REJECT' ? 'is-reject' : picked ? 'is-decided' : '';

    const subCtxHtml = mod.subContexts ? `<div class="subctx-bar" aria-label="切换工位场景">
      ${mod.subContexts.map(sc => `<button class="subctx-btn ${state.g3Ctx === sc.id ? 'active' : ''}" data-subctx="${sc.id}">${esc(sc.label)}</button>`).join('')}
    </div>` : '';

    return `<article class="mod type-${mod.kind} ${cardCls}" id="mod-${mod.id}" data-id="${mod.id}" data-kind="${mod.kind}">
      <div class="mod-head">
        <div>
          <div class="mod-title-row">
            <span class="mod-id">${mod.id}</span>
            <h3>${esc(mod.title)}</h3>
          </div>
          <p class="mod-desc">${esc(mod.desc)}</p>
        </div>
        <div class="mod-head-right">
          <span class="status-badge ${statusCls}">${statusText}</span>
          <span class="muted" style="font-size:11px;font-family:var(--font-mono)">${mod.kind === 'redesign' ? '重做 · 4套可选' : '优化 · 4套细节'}</span>
        </div>
      </div>

      <div class="mod-body">
        <aside class="baseline">
          <div>
            <div class="baseline-top">
              <span class="eyebrow">基线对照</span>
              <div class="baseline-toggle">
                <button class="${baseMode === 'old' ? 'active' : ''}" data-base="old">现状</button>
                <button class="${baseMode === 'prop' ? 'active' : ''}" data-base="prop">R1提案</button>
              </div>
            </div>
            <div class="baseline-img-box" style="margin-top:7px" data-zoom-src="${imgSrc}" data-zoom-cap="${esc(mod.id + ' · ' + imgCap)}">
              <img src="${imgSrc}" alt="${esc(imgCap)}" loading="lazy">
              <span class="zoom-hint">放大查看</span>
            </div>
            <p class="baseline-cap" style="margin-top:6px">${esc(imgCap)}（左侧仅作对比基线）</p>
          </div>
          <div class="baseline-meta">
            <b>必须保留</b>
            <div>${esc(mod.keepNote)}</div>
            <b style="margin-top:8px">验收要点</b>
            <ul>${mod.accept.map(a => `<li>${esc(a)}</li>`).join('')}</ul>
          </div>
        </aside>

        <div class="choices-col">
          <div class="choices-bar">
            <div class="choice-tabs">
              ${KEYS.map(k => `<button class="choice-tab ${activeTab === k ? 'active' : ''} ${picked === k ? 'picked' : ''}" data-tab="${k}">
                <span class="k">${k}</span>
                <span>${esc(mod.options[k].name)}</span>
                ${mod.rec === k ? '<span class="rec-dot">参考</span>' : ''}
              </button>`).join('')}
            </div>
            ${subCtxHtml}
          </div>

          <div class="opt-briefs">
            ${KEYS.map(k => {
              const o = mod.options[k];
              const isPicked = picked === k;
              const isAct = activeTab === k && viewMode === 'single';
              return `<button class="opt-brief ${isPicked ? 'picked' : ''} ${isAct ? 'active' : ''}" data-brief="${k}">
                <div class="b-top">
                  <span class="b-key">方案 ${k}</span>
                  ${isPicked ? '<span class="b-mark">已选</span>' : mod.rec === k ? '<span class="b-mark rec">参考</span>' : ''}
                </div>
                <b>${esc(o.name)}</b>
                <p>${esc(o.desc)}</p>
                <div class="b-trade">优：${esc(o.pros)} · <em>${esc(o.cons)}</em></div>
              </button>`;
            }).join('')}
          </div>

          <div class="${viewMode === 'grid' ? 'stage-grid' : 'stage-single'}">
            ${KEYS.map(k => {
              const isPicked = picked === k;
              const isAct = activeTab === k;
              return `<div class="mock-panel ${isAct ? 'active' : ''} ${isPicked ? 'picked' : ''}" data-panel="${k}">
                <div class="mock-panel-head">
                  <span><b>方案 ${k}</b> · ${esc(mod.options[k].name)}${mod.rec === k ? ' <span class="muted">(参考)</span>' : ''}</span>
                  <div style="display:flex;gap:4px">
                    <button data-expand="${k}">精看</button>
                    <button class="${isPicked ? 'is-picked' : ''}" data-pick="${k}">${isPicked ? '已拍板' : '选此项'}</button>
                  </div>
                </div>
                <div class="mock-frame">${getMockHtml(mod, k)}</div>
              </div>`;
            }).join('')}
          </div>

          <div class="decide-bar">
            <div class="decide-btns">
              <span class="decide-lbl">拍板：</span>
              ${KEYS.map(k => `<button class="d-btn ${picked === k ? 'active' : ''}" data-pick="${k}">选 ${k}</button>`).join('')}
              <button class="d-btn reject-btn ${picked === 'REJECT' ? 'active' : ''}" data-pick="REJECT">都不满意·重做</button>
            </div>
            <textarea class="remark-box" data-remark placeholder="可选：写下具体调整要求（如：要 B 的结构 + C 的干净程度，去掉右上角按钮）">${esc(remark)}</textarea>
          </div>
        </div>
      </div>
    </article>`;
  }

  function matchesFilter(mod) {
    const c = state.choices[mod.id];
    if (currentFilter === 'all') return true;
    if (currentFilter === 'redesign') return mod.kind === 'redesign';
    if (currentFilter === 'optimize') return mod.kind === 'optimize';
    if (currentFilter === 'pending') return !c;
    if (currentFilter === 'decided') return c && c !== 'REJECT';
    if (currentFilter === 'reject') return c === 'REJECT';
    return false;
  }

  function renderAll() {
    const gBox = document.getElementById('redesignList');
    const oBox = document.getElementById('optimizeList');
    const gBand = document.getElementById('redesignBand');
    const oBand = document.getElementById('optimizeBand');
    const keepSec = document.getElementById('keepSection');

    const gMods = MODS.filter(m => m.kind === 'redesign' && matchesFilter(m));
    const oMods = MODS.filter(m => m.kind === 'optimize' && matchesFilter(m));

    if (currentFilter === 'keep') {
      gBand.style.display = 'none';
      oBand.style.display = 'none';
      gBox.innerHTML = '';
      oBox.innerHTML = '';
      keepSec.style.display = '';
    } else {
      keepSec.style.display = currentFilter === 'all' ? '' : 'none';
      gBand.style.display = gMods.length ? '' : 'none';
      oBand.style.display = oMods.length ? '' : 'none';
      gBox.innerHTML = gMods.map(renderModule).join('');
      oBox.innerHTML = oMods.map(renderModule).join('');
    }

    updateStats();
    renderJumpStrip();
    syncViewButtons();
  }

  function updateStats() {
    const total = MODS.length;
    let decided = 0;
    let reject = 0;
    MODS.forEach(m => {
      const c = state.choices[m.id];
      if (c === 'REJECT') reject++;
      else if (c) decided++;
    });
    const pending = total - decided - reject;

    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setTxt('cntAll', total);
    setTxt('cntRedesign', MODS.filter(m => m.kind === 'redesign').length);
    setTxt('cntOptimize', MODS.filter(m => m.kind === 'optimize').length);
    setTxt('cntPending', pending);
    setTxt('cntDecided', decided);
    setTxt('cntReject', reject);

    const dockTxt = document.getElementById('dockText');
    if (dockTxt) dockTxt.textContent = `已拍板 ${decided} / ${total}` + (reject ? ` · 需返工 ${reject}` : '') + (pending ? ` · 待定 ${pending}` : ' · 已全部表态');
    const bar = document.getElementById('dockBar');
    if (bar) bar.style.width = `${Math.round(((decided + reject) / total) * 100)}%`;
  }

  function syncViewButtons() {
    document.querySelectorAll('[data-view]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.view === viewMode);
    });
  }

  function rerenderOne(id) {
    const mod = MODS.find(m => m.id === id);
    const el = document.getElementById('mod-' + id);
    if (!mod || !el) return renderAll();
    if (!matchesFilter(mod)) return renderAll();
    el.outerHTML = renderModule(mod);
    updateStats();
    renderJumpStrip();
  }

  function buildMarkdown() {
    const lines = ['# FLEUR 前端评审 R3 · 拍板清单', '', `生成时间：${new Date().toLocaleString('zh-CN')}`, ''];
    const section = (title, list) => {
      lines.push(`## ${title}`, '');
      list.forEach(m => {
        const c = state.choices[m.id];
        const r = (state.remarks[m.id] || '').trim();
        let val = '待定';
        if (c === 'REJECT') val = '都不满意 · 需返工重做';
        else if (c) val = `方案 ${c}（${m.options[c].name}）`;
        lines.push(`- **${m.id} ${m.title}**：${val}${r ? `｜补充意见：${r}` : ''}`);
      });
      lines.push('');
    };
    section('重做模块（G1–G8）', MODS.filter(m => m.kind === 'redesign'));
    section('优化模块（O1–O8）', MODS.filter(m => m.kind === 'optimize'));
    return lines.join('\n');
  }

  // Event delegation on main container
  document.addEventListener('click', e => {
    const target = e.target;

    // Filter pills
    const filterBtn = target.closest('[data-filter]');
    if (filterBtn) {
      currentFilter = filterBtn.dataset.filter;
      document.querySelectorAll('[data-filter]').forEach(b => b.classList.toggle('active', b === filterBtn));
      renderAll();
      return;
    }

    // View mode switch
    const viewBtn = target.closest('[data-view]');
    if (viewBtn) {
      viewMode = viewBtn.dataset.view;
      saveState();
      renderAll();
      return;
    }

    // Lightbox zoom
    const zoomEl = target.closest('[data-zoom-src]');
    if (zoomEl) {
      document.getElementById('viewerImg').src = zoomEl.dataset.zoomSrc;
      document.getElementById('viewerCap').textContent = zoomEl.dataset.zoomCap || '';
      document.getElementById('viewerModal').classList.add('open');
      return;
    }

    const modEl = target.closest('.mod');
    if (!modEl) return;
    const id = modEl.dataset.id;

    // Baseline switch
    const baseBtn = target.closest('[data-base]');
    if (baseBtn) {
      state.baseline[id] = baseBtn.dataset.base;
      saveState();
      rerenderOne(id);
      return;
    }

    // Sub-context switch (G3)
    const scBtn = target.closest('[data-subctx]');
    if (scBtn) {
      state.g3Ctx = scBtn.dataset.subctx;
      saveState();
      rerenderOne(id);
      return;
    }

    // Tab switch
    const tabBtn = target.closest('[data-tab]');
    if (tabBtn) {
      state.tabs[id] = tabBtn.dataset.tab;
      if (viewMode === 'grid') {
        // Jump highlight in single view if clicked directly on tab bar
        viewMode = 'single';
      }
      saveState();
      if (viewMode === 'single') renderAll();
      else rerenderOne(id);
      return;
    }

    // Brief card click
    const briefBtn = target.closest('[data-brief]');
    if (briefBtn) {
      const k = briefBtn.dataset.brief;
      state.tabs[id] = k;
      saveState();
      if (viewMode === 'single') {
        rerenderOne(id);
      } else {
        const panel = modEl.querySelector(`[data-panel="${k}"]`);
        if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        rerenderOne(id);
      }
      return;
    }

    // Expand single from grid
    const expBtn = target.closest('[data-expand]');
    if (expBtn) {
      state.tabs[id] = expBtn.dataset.expand;
      viewMode = 'single';
      saveState();
      renderAll();
      const targetMod = document.getElementById('mod-' + id);
      if (targetMod) targetMod.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    // Pick decision
    const pickBtn = target.closest('[data-pick]');
    if (pickBtn) {
      const val = pickBtn.dataset.pick;
      state.choices[id] = state.choices[id] === val ? '' : val;
      if (val !== 'REJECT' && state.choices[id]) state.tabs[id] = val;
      saveState();
      rerenderOne(id);
      if (val === 'REJECT' && state.choices[id] === 'REJECT') {
        toast(`${id} 已标为“需返工”，可在右侧框补充修改意见`);
      } else if (state.choices[id]) {
        toast(`${id} 已拍板：方案 ${val}`);
      }
    }
  });

  // Remark autosave
  document.addEventListener('input', e => {
    const box = e.target.closest('[data-remark]');
    if (!box) return;
    const modEl = box.closest('.mod');
    if (!modEl) return;
    state.remarks[modEl.dataset.id] = box.value;
    saveState();
  });

  // Dock & modal buttons
  document.getElementById('btnFillRec').onclick = () => {
    let added = 0;
    MODS.forEach(m => {
      if (!state.choices[m.id]) {
        state.choices[m.id] = m.rec;
        added++;
      }
    });
    saveState();
    renderAll();
    toast(added ? `已为 ${added} 个待定项填入参考方案 B` : '没有待定项');
  };

  document.getElementById('btnClear').onclick = () => {
    if (!confirm('确定清空本机保存的所有拍板选择和修改意见吗？')) return;
    state.choices = {};
    state.remarks = {};
    saveState();
    renderAll();
    toast('已清空全部选择');
  };

  document.getElementById('btnExport').onclick = () => {
    document.getElementById('exportText').value = buildMarkdown();
    document.getElementById('exportModal').classList.add('open');
  };

  document.getElementById('btnCopyExport').onclick = async () => {
    const txt = document.getElementById('exportText');
    try {
      await navigator.clipboard.writeText(txt.value);
      toast('已复制拍板清单，直接粘贴发我即可');
    } catch {
      txt.select();
      document.execCommand('copy');
      toast('已复制拍板清单');
    }
  };

  document.getElementById('btnDownloadExport').onclick = () => {
    const blob = new Blob([document.getElementById('exportText').value], { type: 'text/markdown;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'FLEUR-R3-拍板清单.md';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  document.getElementById('btnJumpPending').onclick = () => {
    const next = MODS.find(m => !state.choices[m.id]);
    if (!next) {
      toast('16 项已全部表态，点“生成拍板清单”即可汇总');
      return;
    }
    if (currentFilter !== 'all' && currentFilter !== 'pending') {
      currentFilter = 'all';
      document.querySelectorAll('[data-filter]').forEach(b => b.classList.toggle('active', b.dataset.filter === 'all'));
      renderAll();
    }
    const el = document.getElementById('mod-' + next.id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Close modals
  const closeModal = id => document.getElementById(id).classList.remove('open');
  document.getElementById('closeViewer').onclick = () => closeModal('viewerModal');
  document.getElementById('viewerModal').onclick = e => { if (e.target.id === 'viewerModal') closeModal('viewerModal'); };
  document.getElementById('closeExport').onclick = () => closeModal('exportModal');
  document.getElementById('exportModal').onclick = e => { if (e.target.id === 'exportModal') closeModal('exportModal'); };
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeModal('viewerModal'); closeModal('exportModal'); }
  });

  // Boot
  renderKeep();
  renderAll();
})();
