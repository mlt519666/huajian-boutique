/**
 * run-bakeoff.mjs — Stage 4 三强引擎 + UI 备选自动化评测主脚本
 * 严格遵循 `studio/rfc/engine-bakeoff-spec.md` v2 Frozen 与硬指令 #13。
 * 用法：
 *   node run-bakeoff.mjs --target three|babylon|r3f|ui|all [--fast] [--char <id>] [--mode parity|enhanced]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { PNG } from 'pngjs';
import { startBenchServer, measureDirBundleSizes } from './bench-server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..');
const WEBGL_MEMORY_PATH = path.join(REPO_ROOT, '.studio-vendor', 'tools', 'webgl-memory', 'webgl-memory.js');
const OUT_SHOTS_DIR = path.join(__dirname, 'screenshots');

const EDGE_GPU_ARGS = [
  '--headless=new',
  '--enable-gpu',
  '--use-gl=angle',
  '--use-angle=d3d11',
  '--ignore-gpu-blocklist',
  '--disable-software-rasterizer',
  '--disable-dev-shm-usage',
  '--enable-unsafe-webgpu',
];

const ENGINES = {
  three: { id: 'three-ecs', dir: 'spikes/engine-three-ecs', urlPath: '/spikes/engine-three-ecs/dist/index.html' },
  babylon: { id: 'babylon-9', dir: 'spikes/engine-babylon', urlPath: '/spikes/engine-babylon/dist/index.html' },
  r3f: { id: 'r3f-v9', dir: 'spikes/engine-r3f', urlPath: '/spikes/engine-r3f/dist/index.html' },
};

const SHOP_PRESETS_DESKTOP = ['CAM_OVERVIEW', 'CAM_BOUTIQUE_MERCH', 'CAM_HERO_MEDIUM'];
const CHAR_PRESETS_STATIC = ['FACE_FRONT', 'FACE_3Q_LEFT', 'FACE_3Q_RIGHT', 'FACE_PROFILE', 'FACE_MACRO_EYE_JAW'];
const WALK_BURST_PHASES = ['start', 'mid-stance', 'stop-pivot'];
const BYTES_PER_MIB = 1048576;

function parseArgs(argv) {
  const args = { target: 'all', fast: false, mode: 'parity', char: null, charOnly: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--target' && argv[i + 1]) args.target = argv[++i];
    else if (a === '--fast') args.fast = true;
    else if (a === '--mode' && argv[i + 1]) args.mode = argv[++i];
    else if (a === '--char' && argv[i + 1]) args.char = argv[++i];
    else if (a === '--char-only') args.charOnly = true;
  }
  return args;
}

function isSoftwareRenderer(str = '') {
  return /swiftshader|llvmpipe|software|warp|subzero/i.test(str);
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function inspectPngStats(filePath) {
  const png = PNG.sync.read(fs.readFileSync(filePath));
  const total = png.width * png.height;
  let black = 0;
  let white = 0;
  let sumLum = 0;
  for (let i = 0; i < png.data.length; i += 4) {
    const lum = 0.2126 * png.data[i] + 0.7152 * png.data[i + 1] + 0.0722 * png.data[i + 2];
    sumLum += lum;
    if (lum < 10) black++;
    if (lum > 250) white++;
  }
  return {
    width: png.width,
    height: png.height,
    meanLum: Number((sumLum / total).toFixed(2)),
    nearBlackPct: Number(((black / total) * 100).toFixed(2)),
    nearWhitePct: Number(((white / total) * 100).toFixed(2)),
  };
}

function qaInitScript() {
  const qa = {
    contexts: [],
    paint: [],
    lcp: null,
    loafs: [],
    firstDrawEventMs: null,
    pageErrors: [],
    consoleErrors: [],
    contextLostCount: 0,
  };
  window.__FLEUR_QA__ = qa;

  const origGetContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, attrs) {
    const ctx = origGetContext.call(this, type, attrs);
    if (ctx && (type === 'webgl2' || type === 'webgl' || type === 'experimental-webgl')) {
      qa.contexts.push(ctx);
      this.addEventListener('webglcontextlost', () => {
        qa.contextLostCount += 1;
      });
    }
    return ctx;
  };

  window.addEventListener('fleur:first-draw', () => {
    if (qa.firstDrawEventMs === null) qa.firstDrawEventMs = performance.now();
  });

  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) qa.paint.push({ name: e.name, startTime: e.startTime });
    }).observe({ type: 'paint', buffered: true });
  } catch {}
  try {
    new PerformanceObserver((list) => {
      const entries = list.getEntries();
      if (entries.length) {
        const last = entries[entries.length - 1];
        qa.lcp = { startTime: last.startTime, size: last.size };
      }
    }).observe({ type: 'largest-contentful-paint', buffered: true });
  } catch {}
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        qa.loafs.push({
          startTime: Number(e.startTime.toFixed(1)),
          duration: Number(e.duration.toFixed(1)),
          blockingDuration: Number((e.blockingDuration || 0).toFixed(1)),
          scripts: (e.scripts || []).slice(0, 3).map((s) => ({
            url: s.sourceURL,
            invoker: s.invoker,
            duration: Number((s.duration || 0).toFixed(1)),
          })),
        });
      }
    }).observe({ type: 'long-animation-frame', buffered: true });
  } catch {}
}

async function assertHardwareGpu(page) {
  const gpu = await page.evaluate(() => {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return { ok: false, vendor: '', renderer: 'NO_WEBGL' };
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      ok: true,
      vendor: dbg ? String(gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL)) : String(gl.getParameter(gl.VENDOR)),
      renderer: dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER)),
    };
  });
  if (!gpu.ok || isSoftwareRenderer(gpu.renderer)) {
    throw new Error(`[HG-1 FAIL] 非硬件 GPU 渲染器: ${gpu.renderer}`);
  }
  return gpu;
}

async function readInterceptedVram(page) {
  return page.evaluate(() => {
    const qa = window.__FLEUR_QA__;
    const ctxs = (qa && qa.contexts) || [];
    let totalBytes = 0;
    let textureBytes = 0;
    let bufferBytes = 0;
    let renderbufferBytes = 0;
    let drawingbufferBytes = 0;
    let hooked = false;
    for (const gl of ctxs) {
      const ext = gl.getExtension && gl.getExtension('GMAN_webgl_memory');
      if (ext) {
        hooked = true;
        const m = ext.getMemoryInfo().memory;
        totalBytes += m.total || 0;
        textureBytes += m.texture || 0;
        bufferBytes += m.buffer || 0;
        renderbufferBytes += m.renderbuffer || 0;
        drawingbufferBytes += m.drawingbuffer || 0;
      }
    }
    return { hooked, totalBytes, textureBytes, bufferBytes, renderbufferBytes, drawingbufferBytes };
  });
}

function resolveEngineEntry(engineSpec) {
  const distIndex = path.join(REPO_ROOT, engineSpec.dir, 'dist', 'index.html');
  const rootIndex = path.join(REPO_ROOT, engineSpec.dir, 'index.html');
  if (fs.existsSync(distIndex)) return { entryUrlPath: engineSpec.urlPath, distDir: path.join(REPO_ROOT, engineSpec.dir, 'dist') };
  if (fs.existsSync(rootIndex)) return { entryUrlPath: `/${engineSpec.dir}/index.html`, distDir: path.join(REPO_ROOT, engineSpec.dir) };
  return null;
}

async function benchEngine(browser, baseUrl, key, opts) {
  const spec = ENGINES[key];
  const entry = resolveEngineEntry(spec);
  if (!entry) {
    console.warn(`[SKIP] ${spec.id}: 未找到构建产物 (${spec.dir}/dist/index.html)`);
    return { engineId: spec.id, skipped: true };
  }

  const outDir = path.join(OUT_SHOTS_DIR, key);
  ensureDir(outDir);
  const bundle = measureDirBundleSizes(entry.distDir);
  const perfSec = opts.fast ? 10 : 30;
  const pageUrl = `${baseUrl}${entry.entryUrlPath}?mode=${encodeURIComponent(opts.mode)}`;

  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const cdp = await context.newCDPSession(context.pages()[0] || (await context.newPage()));
  const page = context.pages()[0];
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await context.addInitScript({ path: WEBGL_MEMORY_PATH });
  await context.addInitScript(qaInitScript);

  const consoleErrors = [];
  const pageErrors = [];
  const http404s = [];
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => pageErrors.push(String(e)));
  page.on('response', (res) => { if (res.status() >= 400) http404s.push(`${res.status()} ${res.url()}`); });

  await page.goto(pageUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  const gpu = await assertHardwareGpu(page);
  await page.waitForFunction(() => Boolean(window.__FLEUR_BENCH__), null, { timeout: 30000 });

  // Fast path: capture only the 6-preset (8 PNG) character exam without overwriting summary.json
  if (opts.charOnly) {
    await page.evaluate(() => window.__FLEUR_BENCH__.waitForStage(2, 60000));
    await page.evaluate(() => window.__FLEUR_BENCH__.waitFrames(6));
    const charId = opts.char || 'default';
    const charDir = path.join(outDir, 'character-audit', charId);
    ensureDir(charDir);
    await page.setViewportSize({ width: 1440, height: 900 });
    if (opts.char) {
      await page.evaluate((id) => window.__FLEUR_BENCH__.setCharacter(id), opts.char);
    }
    const charShots = [];
    for (const cp of CHAR_PRESETS_STATIC) {
      await page.evaluate((id) => window.__FLEUR_BENCH__.setCamera(id), cp);
      await page.evaluate(() => window.__FLEUR_BENCH__.waitFrames(8));
      const p = path.join(charDir, `${cp}_1440x900.png`);
      await page.screenshot({ path: p });
      charShots.push({ file: path.basename(p), ...inspectPngStats(p) });
    }
    await page.evaluate(() => window.__FLEUR_BENCH__.setCamera('WALK_STRIDE_BURST'));
    for (let i = 0; i < WALK_BURST_PHASES.length; i++) {
      await page.evaluate((ph) => window.__FLEUR_BENCH__.setWalkBurstPhase(ph), WALK_BURST_PHASES[i]);
      await page.evaluate(() => window.__FLEUR_BENCH__.waitFrames(4));
      const p = path.join(charDir, `WALK_STRIDE_BURST_${i}_1440x900.png`);
      await page.screenshot({ path: p });
      charShots.push({ file: path.basename(p), ...inspectPngStats(p) });
    }
    const renderCost = await page.evaluate(() => window.__FLEUR_BENCH__.getRenderCost());
    const meta = {
      timestamp: new Date().toISOString(),
      engineId: spec.id,
      charId,
      mode: opts.mode,
      gpu,
      renderCost,
      http404s,
      consoleErrors,
      pageErrors,
      characterExamComplete: charShots.length === 8,
      shots: charShots,
    };
    fs.writeFileSync(path.join(charDir, 'character-meta.json'), JSON.stringify(meta, null, 2));
    await context.close();
    console.log(`[DONE] ${spec.id} char-only=${charId} (${charShots.length} PNGs, 404=${JSON.stringify(http404s)}) → ${charDir}`);
    return meta;
  }

  // Wait for Phase 1 shell & capture FIRST_DRAW
  await page.evaluate(() => window.__FLEUR_BENCH__.waitForStage(1, 30000));
  await page.evaluate(() => window.__FLEUR_BENCH__.waitFrames(2));
  const firstDrawPath = path.join(outDir, 'FIRST_DRAW_1280x720.png');
  await page.screenshot({ path: firstDrawPath });

  // Wait for Phase 2/3 streaming
  await page.evaluate(() => window.__FLEUR_BENCH__.waitForStage(2, 60000));
  await page.evaluate(() => window.__FLEUR_BENCH__.waitForStage(3, 60000));
  await page.evaluate(() => window.__FLEUR_BENCH__.waitFrames(6));

  const shotManifest = [];
  const grab = async (name) => {
    const p = path.join(outDir, name);
    await page.screenshot({ path: p });
    shotManifest.push({ file: name, ...inspectPngStats(p) });
  };

  for (const preset of SHOP_PRESETS_DESKTOP) {
    await page.evaluate((id) => window.__FLEUR_BENCH__.setCamera(id), preset);
    await page.evaluate(() => window.__FLEUR_BENCH__.waitFrames(8));
    await grab(`${preset}_1280x720.png`);
  }

  // Steady-state perf capture
  await page.evaluate(() => window.__FLEUR_BENCH__.setCamera('CAM_OVERVIEW'));
  await page.evaluate(() => window.__FLEUR_BENCH__.waitFrames(30));
  const perf = await page.evaluate((s) => window.__FLEUR_BENCH__.runPerfCapture(s, 'orbit_tour'), perfSec);
  const vramBeforeSwap = await readInterceptedVram(page);
  const engineReport = await page.evaluate(() => window.__FLEUR_BENCH__.dumpReport());

  // 5-round garment swap leak test
  const swapTrend = [];
  for (let i = 0; i < 5; i++) {
    await page.evaluate(() => window.__FLEUR_BENCH__.runAction('swap-garment-cycle'));
    await page.evaluate(() => window.__FLEUR_BENCH__.waitFrames(12));
    await page.evaluate(() => window.__FLEUR_BENCH__.runAction('flush-unused-resources'));
    await page.evaluate(() => window.__FLEUR_BENCH__.waitFrames(12));
    swapTrend.push((await readInterceptedVram(page)).totalBytes / BYTES_PER_MIB);
  }

  // Character 6-preset close-up exam (1440x900, DPR 1, 3000K)
  const charDir = path.join(outDir, 'character-audit', opts.char || 'default');
  ensureDir(charDir);
  await page.setViewportSize({ width: 1440, height: 900 });
  if (opts.char) {
    await page.evaluate((id) => window.__FLEUR_BENCH__.setCharacter(id), opts.char);
  }
  const charShots = [];
  for (const cp of CHAR_PRESETS_STATIC) {
    await page.evaluate((id) => window.__FLEUR_BENCH__.setCamera(id), cp);
    await page.evaluate(() => window.__FLEUR_BENCH__.waitFrames(8));
    const p = path.join(charDir, `${cp}_1440x900.png`);
    await page.screenshot({ path: p });
    charShots.push({ file: path.basename(p), ...inspectPngStats(p) });
  }
  await page.evaluate(() => window.__FLEUR_BENCH__.setCamera('WALK_STRIDE_BURST'));
  for (let i = 0; i < WALK_BURST_PHASES.length; i++) {
    await page.evaluate((ph) => window.__FLEUR_BENCH__.setWalkBurstPhase(ph), WALK_BURST_PHASES[i]);
    await page.evaluate(() => window.__FLEUR_BENCH__.waitFrames(4));
    const p = path.join(charDir, `WALK_STRIDE_BURST_${i}_1440x900.png`);
    await page.screenshot({ path: p });
    charShots.push({ file: path.basename(p), ...inspectPngStats(p) });
  }

  // Mobile portrait shot (390x844, DPR 2 + CPU 4x throttling)
  const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const mPage = await mCtx.newPage();
  const mCdp = await mCtx.newCDPSession(mPage);
  await mCdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await mCdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await mCtx.addInitScript({ path: WEBGL_MEMORY_PATH });
  await mCtx.addInitScript(qaInitScript);
  await mPage.goto(pageUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await mPage.waitForFunction(() => Boolean(window.__FLEUR_BENCH__), null, { timeout: 30000 });
  await mPage.evaluate(() => window.__FLEUR_BENCH__.waitForStage(2, 60000));
  await mPage.evaluate(() => window.__FLEUR_BENCH__.setCamera('CAM_PORTRAIT_MOBILE'));
  await mPage.evaluate(() => window.__FLEUR_BENCH__.waitFrames(8));
  const mShotPath = path.join(outDir, 'CAM_PORTRAIT_MOBILE_390x844.png');
  await mPage.screenshot({ path: mShotPath });
  const mobilePerf = await mPage.evaluate((s) => window.__FLEUR_BENCH__.runPerfCapture(s, 'static'), opts.fast ? 5 : 15);
  await mCtx.close();

  // Explicit disposal & residual check
  await page.evaluate(() => window.__FLEUR_BENCH__.disposeAll());
  await page.evaluate(() => window.__FLEUR_BENCH__.waitFrames(6));
  const residual = await page.evaluate(() => window.__FLEUR_BENCH__.getResidualResources());
  const qaLog = await page.evaluate(() => ({
    paint: window.__FLEUR_QA__.paint,
    lcp: window.__FLEUR_QA__.lcp,
    loafs: window.__FLEUR_QA__.loafs,
    blockingLoafMs: Number(window.__FLEUR_QA__.loafs.reduce((s, l) => s + (l.blockingDuration || 0), 0).toFixed(1)),
    contextLostCount: window.__FLEUR_QA__.contextLostCount,
  }));

  const interceptedMiB = vramBeforeSwap.hooked ? vramBeforeSwap.totalBytes / BYTES_PER_MIB : null;
  const selfMiB = engineReport?.renderCost?.estimatedVramMB ?? null;
  let vramAuditWarn = false;
  if (interceptedMiB !== null && selfMiB && selfMiB > 0) {
    vramAuditWarn = Math.abs(selfMiB - interceptedMiB) / Math.max(interceptedMiB, 1e-3) > 0.15;
  }

  const summary = {
    timestamp: new Date().toISOString(),
    engineId: spec.id,
    mode: opts.mode,
    fast: opts.fast,
    gpu,
    bundleKB: {
      raw: Number((bundle.rawBytes / 1024).toFixed(2)),
      gzip: Number((bundle.gzipBytes / 1024).toFixed(2)),
      brotli: Number((bundle.brotliBytes / 1024).toFixed(2)),
    },
    engineReport,
    desktopPerf: perf,
    mobilePerf,
    vramAudit: {
      interceptedHooked: vramBeforeSwap.hooked,
      interceptedMiB: interceptedMiB !== null ? Number(interceptedMiB.toFixed(2)) : null,
      engineEstimatedMiB: selfMiB,
      vramAuditWarn,
      swapTrendMiB: swapTrend.map((v) => Number(v.toFixed(2))),
      residual,
    },
    qaLog,
    consoleErrors,
    pageErrors,
    shopShots: [{ file: 'FIRST_DRAW_1280x720.png', ...inspectPngStats(firstDrawPath) }, ...shotManifest, { file: 'CAM_PORTRAIT_MOBILE_390x844.png', ...inspectPngStats(mShotPath) }],
    characterShots: charShots,
    characterExamComplete: charShots.length === 8,
  };

  fs.writeFileSync(path.join(outDir, 'summary.json'), JSON.stringify(summary, null, 2));
  await context.close();
  console.log(`[DONE] ${spec.id} → ${outDir}/summary.json`);
  return summary;
}

async function benchUiMockups(browser, baseUrl) {
  const uiDir = path.join(OUT_SHOTS_DIR, 'ui');
  ensureDir(uiDir);
  const results = [];
  const waitSettle = (page) => page.waitForTimeout(350);

  const indexFile = path.join(REPO_ROOT, 'spikes', 'ui-mockups', 'index.html');
  if (fs.existsSync(indexFile)) {
    const iCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    const iPage = await iCtx.newPage();
    await iPage.goto(`${baseUrl}/spikes/ui-mockups/index.html`, { waitUntil: 'networkidle' });
    await waitSettle(iPage);
    await iPage.screenshot({ path: path.join(uiDir, 'index_1440x900.png'), fullPage: true });
    await iCtx.close();
  }

  for (const opt of ['a', 'b', 'c']) {
    const filePath = path.join(REPO_ROOT, 'spikes', 'ui-mockups', `option-${opt}.html`);
    if (!fs.existsSync(filePath)) {
      console.warn(`[SKIP] ui option-${opt}: 不存在 ${filePath}`);
      continue;
    }
    const base = `${baseUrl}/spikes/ui-mockups/option-${opt}.html`;
    const errors = [];

    const dCtx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const dPage = await dCtx.newPage();
    dPage.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    dPage.on('pageerror', (e) => errors.push(String(e)));

    const variants = [
      { suffix: 'desktop_1280x720', url: base },
      { suffix: 'drawer-print_1280x720', url: `${base}?drawer=print` },
      { suffix: 'mode-inspect_1280x720', url: `${base}?mode=inspect` },
      { suffix: 'bg-sun_1280x720', url: `${base}?bg=sun` },
    ];
    const shots = [];
    for (const v of variants) {
      await dPage.goto(v.url, { waitUntil: 'networkidle' });
      await waitSettle(dPage);
      const out = path.join(uiDir, `option-${opt}_${v.suffix}.png`);
      await dPage.screenshot({ path: out });
      shots.push({ file: path.basename(out), ...inspectPngStats(out) });
    }
    await dCtx.close();

    const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    const mPage = await mCtx.newPage();
    mPage.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    mPage.on('pageerror', (e) => errors.push(String(e)));
    await mPage.goto(base, { waitUntil: 'networkidle' });
    await waitSettle(mPage);
    const mOut = path.join(uiDir, `option-${opt}_mobile_390x844.png`);
    await mPage.screenshot({ path: mOut });
    shots.push({ file: path.basename(mOut), ...inspectPngStats(mOut) });
    await mCtx.close();

    results.push({ option: opt, status: 'captured', shots, errors });
    console.log(`[DONE] UI option-${opt} (${shots.length} shots, ${errors.length} errors) → ${uiDir}`);
  }
  fs.writeFileSync(path.join(uiDir, 'summary.json'), JSON.stringify({ timestamp: new Date().toISOString(), results }, null, 2));
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  ensureDir(OUT_SHOTS_DIR);
  const server = await startBenchServer({ repoRoot: REPO_ROOT });
  const browser = await chromium.launch({ channel: 'msedge', headless: true, args: EDGE_GPU_ARGS });
  try {
    // Upfront HG-1 gate before any target executes
    const checkCtx = await browser.newContext();
    const checkPage = await checkCtx.newPage();
    await checkPage.goto('about:blank');
    const gpu = await assertHardwareGpu(checkPage);
    console.log(`[HG-1 PASS] GPU=${gpu.renderer} | Vendor=${gpu.vendor}`);
    await checkCtx.close();

    if (opts.target === 'ui') {
      await benchUiMockups(browser, server.url);
    } else if (opts.target === 'all') {
      for (const k of ['three', 'babylon', 'r3f']) await benchEngine(browser, server.url, k, opts);
      await benchUiMockups(browser, server.url);
    } else if (ENGINES[opts.target]) {
      await benchEngine(browser, server.url, opts.target, opts);
    } else {
      throw new Error(`未知 --target: ${opts.target}（支持 three|babylon|r3f|ui|all）`);
    }
  } finally {
    await browser.close();
    await server.close();
  }
}

main().catch((err) => {
  console.error('[run-bakeoff] 失败:', err);
  process.exit(1);
});
