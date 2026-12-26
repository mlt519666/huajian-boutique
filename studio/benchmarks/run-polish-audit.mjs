/**
 * run-polish-audit.mjs — Stage 4.5 精修抓拍器（24 张无损 PNG + 3 张 4×2 带角标接触表）
 *
 * 用法：
 *   node run-polish-audit.mjs --round 1 --char sophia_formal [--query "eyeZ=0.012"] [--engine three]
 *
 * 输出目录：`studio/benchmarks/screenshots/polish-lab/round<N>/`
 *   - 脸部 8 张 + `face_8sheet.png` (2880×900)
 *   - 走路 8 张 + `walk_8sheet.png` (2880×900)
 *   - 跑步 8 张 + `run_8sheet.png` (2880×900)
 *   - `summary.json`（含 `minFootY` 实时值、控制台错误、404、亮度统计、24/24 完整性）
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { PNG } from 'pngjs';
import { startBenchServer } from './bench-server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..');
const POLISH_OUT_ROOT = path.join(__dirname, 'screenshots', 'polish-lab');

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

const ENGINE_URLS = {
  three: '/spikes/engine-three-ecs/dist/index.html',
  babylon: '/spikes/engine-babylon/dist/index.html',
  r3f: '/spikes/engine-r3f/dist/index.html',
};

const FACE_SHOTS = [
  'FACE_FRONT',
  'FACE_3Q_LEFT',
  'FACE_3Q_RIGHT',
  'FACE_PROFILE_L',
  'FACE_PROFILE_R',
  'FACE_MACRO_EYE',
  'FACE_MACRO_JAW_NECK',
  'FACE_SMILE_BLINK',
];

const WALK_SHOTS = [
  { id: 'WALK_SIDE_00', mode: 'walk', phase: 0.0, cam: 'GAIT_SIDE' },
  { id: 'WALK_SIDE_25', mode: 'walk', phase: 0.25, cam: 'GAIT_SIDE' },
  { id: 'WALK_SIDE_50', mode: 'walk', phase: 0.5, cam: 'GAIT_SIDE' },
  { id: 'WALK_SIDE_75', mode: 'walk', phase: 0.75, cam: 'GAIT_SIDE' },
  { id: 'WALK_FRONT_25', mode: 'walk', phase: 0.25, cam: 'GAIT_FRONT' },
  { id: 'WALK_FRONT_75', mode: 'walk', phase: 0.75, cam: 'GAIT_FRONT' },
  { id: 'WALK_BACK_25', mode: 'walk', phase: 0.25, cam: 'GAIT_BACK' },
  { id: 'WALK_3Q_50', mode: 'walk', phase: 0.5, cam: 'GAIT_3Q' },
];

const RUN_SHOTS = [
  { id: 'RUN_SIDE_00', mode: 'run', phase: 0.0, cam: 'GAIT_SIDE' },
  { id: 'RUN_SIDE_25', mode: 'run', phase: 0.25, cam: 'GAIT_SIDE' },
  { id: 'RUN_SIDE_50', mode: 'run', phase: 0.5, cam: 'GAIT_SIDE' },
  { id: 'RUN_SIDE_75', mode: 'run', phase: 0.75, cam: 'GAIT_SIDE' },
  { id: 'RUN_FRONT_25', mode: 'run', phase: 0.25, cam: 'GAIT_FRONT' },
  { id: 'RUN_FRONT_75', mode: 'run', phase: 0.75, cam: 'GAIT_FRONT' },
  { id: 'RUN_BACK_25', mode: 'run', phase: 0.25, cam: 'GAIT_BACK' },
  { id: 'RUN_3Q_50', mode: 'run', phase: 0.5, cam: 'GAIT_3Q' },
];

function parseArgs(argv) {
  const args = { round: '1', char: 'sophia_formal', query: '', engine: 'three' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--round' && argv[i + 1]) args.round = argv[++i];
    else if (a === '--char' && argv[i + 1]) args.char = argv[++i];
    else if (a === '--query' && argv[i + 1]) args.query = argv[++i];
    else if (a === '--engine' && argv[i + 1]) args.engine = argv[++i];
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

/**
 * Use Playwright's offscreen <canvas> on a clean blank page to stitch 8 PNGs into a crisp 4×2 contact sheet.
 */
async function buildContactSheet(browser, tiles, outPath, headerLabel) {
  const tileW = 720;
  const tileH = 450;
  const cols = 4;
  const rows = 2;
  const sheetW = tileW * cols;
  const sheetH = tileH * rows;

  const payload = tiles.map((t) => ({
    label: t.label,
    sub: t.sub || '',
    dataUrl: `data:image/png;base64,${fs.readFileSync(t.path).toString('base64')}`,
  }));

  const ctx = await browser.newContext({ viewport: { width: sheetW, height: sheetH }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  const sheetDataUrl = await p.evaluate(
    async ({ items, tileW, tileH, cols, sheetW, sheetH, headerLabel }) => {
      const canvas = document.createElement('canvas');
      canvas.width = sheetW;
      canvas.height = sheetH;
      const g = canvas.getContext('2d');
      g.fillStyle = '#1b1a17';
      g.fillRect(0, 0, sheetW, sheetH);

      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = col * tileW;
        const y = row * tileH;

        const img = new Image();
        await new Promise((resolve, reject) => {
          img.onload = resolve;
          img.onerror = reject;
          img.src = it.dataUrl;
        });
        g.drawImage(img, x, y, tileW, tileH);

        // Crisp hairline grid border
        g.strokeStyle = 'rgba(244, 240, 232, 0.35)';
        g.lineWidth = 2;
        g.strokeRect(x + 1, y + 1, tileW - 2, tileH - 2);

        // Corner label badge (top-left)
        const text = it.sub ? `${it.label}  |  ${it.sub}` : it.label;
        g.font = '600 18px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        const tw = g.measureText(text).width;
        g.fillStyle = 'rgba(22, 20, 17, 0.80)';
        g.fillRect(x + 10, y + 10, tw + 20, 30);
        g.fillStyle = '#F4F0E8';
        g.textBaseline = 'middle';
        g.fillText(text, x + 20, y + 25);
      }

      // Sheet watermark tag at bottom-right
      if (headerLabel) {
        g.font = '600 16px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        const hw = g.measureText(headerLabel).width;
        g.fillStyle = 'rgba(25, 73, 63, 0.88)';
        g.fillRect(sheetW - hw - 28, sheetH - 36, hw + 18, 26);
        g.fillStyle = '#F4F0E8';
        g.textBaseline = 'middle';
        g.fillText(headerLabel, sheetW - hw - 19, sheetH - 23);
      }

      return canvas.toDataURL('image/png');
    },
    { items: payload, tileW, tileH, cols, sheetW, sheetH, headerLabel }
  );
  await ctx.close();

  const b64 = sheetDataUrl.replace(/^data:image\/png;base64,/, '');
  fs.writeFileSync(outPath, Buffer.from(b64, 'base64'));
}

async function runGaitGroup(page, outDir, group, shotList, results) {
  const tiles = [];
  for (const shot of shotList) {
    const info = await page.evaluate(async (s) => {
      const api = window.__FLEUR_BENCH__;
      if (typeof api.setGaitPose === 'function') {
        const res = await api.setGaitPose(s.mode, s.phase);
        await api.setCamera(s.cam);
        await api.waitFrames(6);
        return { ok: true, used: 'setGaitPose+setCamera', meta: res ?? null };
      }
      await api.setCamera(s.id);
      await api.waitFrames(6);
      return { ok: true, used: 'setCamera-fallback', meta: null };
    }, shot).catch((err) => ({ ok: false, error: String(err), meta: null }));

    const fileName = `${shot.id}.png`;
    const filePath = path.join(outDir, fileName);
    await page.screenshot({ path: filePath });
    const stats = inspectPngStats(filePath);
    const meta = info.meta || null;
    const minFootY =
      meta && typeof meta.minFootY === 'number'
        ? Number(meta.minFootY.toFixed(4))
        : meta && typeof meta.leftFootY === 'number' && typeof meta.rightFootY === 'number'
          ? Number(Math.min(meta.leftFootY, meta.rightFootY).toFixed(4))
          : null;

    results.push({
      group,
      id: shot.id,
      mode: shot.mode,
      phase: shot.phase,
      cam: shot.cam,
      file: fileName,
      ok: Boolean(info.ok),
      used: info.used || null,
      error: info.error || null,
      minFootY,
      leftFootY: meta && typeof meta.leftFootY === 'number' ? Number(meta.leftFootY.toFixed(4)) : null,
      rightFootY: meta && typeof meta.rightFootY === 'number' ? Number(meta.rightFootY.toFixed(4)) : null,
      groundOffsetApplied: meta && typeof meta.groundOffsetApplied === 'number' ? Number(meta.groundOffsetApplied.toFixed(4)) : null,
      source: meta && meta.source ? String(meta.source) : null,
      ...stats,
    });
    tiles.push({
      path: filePath,
      label: shot.id,
      sub: minFootY !== null ? `y=${minFootY} ${meta?.source || ''}`.trim() : `lum=${stats.meanLum}`,
    });
  }
  return tiles;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const enginePath = ENGINE_URLS[opts.engine];
  if (!enginePath) throw new Error(`未知 --engine: ${opts.engine}（支持 three|babylon|r3f）`);

  const roundDir = path.join(POLISH_OUT_ROOT, `round${opts.round}`);
  ensureDir(roundDir);

  const server = await startBenchServer({ repoRoot: REPO_ROOT });
  const browser = await chromium.launch({ channel: 'msedge', headless: true, args: EDGE_GPU_ARGS });

  try {
    const cleanQuery = opts.query ? opts.query.replace(/^[?&]+/, '') : '';
    const qs = [`polish=1`, `char=${encodeURIComponent(opts.char)}`, cleanQuery].filter(Boolean).join('&');
    const url = `${server.url}${enginePath}?${qs}`;

    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    const cdp = await context.newCDPSession(context.pages()[0] || (await context.newPage()));
    const page = context.pages()[0];
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });

    const consoleErrors = [];
    const polishLogs = [];
    const pageErrors = [];
    const http404s = [];
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
      else if (m.text().includes('[polish]')) {
        polishLogs.push(m.text());
        console.log(m.text());
      }
    });
    page.on('pageerror', (e) => pageErrors.push(String(e)));
    page.on('response', (res) => { if (res.status() >= 400) http404s.push(`${res.status()} ${res.url()}`); });

    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    const gpu = await assertHardwareGpu(page);
    console.log(`[HG-1 PASS] GPU=${gpu.renderer} | URL=${url}`);

    await page.waitForFunction(() => Boolean(window.__FLEUR_BENCH__), null, { timeout: 30000 });
    await page.evaluate(() => window.__FLEUR_BENCH__.waitForStage(2, 60000));
    await page.evaluate((id) => window.__FLEUR_BENCH__.setCharacter(id), opts.char);
    await page.evaluate(() => window.__FLEUR_BENCH__.waitFrames(8));

    const results = [];
    const faceTiles = [];
    for (const preset of FACE_SHOTS) {
      const info = await page.evaluate(async (id) => {
        const api = window.__FLEUR_BENCH__;
        await api.setCamera(id);
        await api.waitFrames(8);
        return { ok: true };
      }, preset).catch((err) => ({ ok: false, error: String(err) }));

      const fileName = `${preset}.png`;
      const filePath = path.join(roundDir, fileName);
      await page.screenshot({ path: filePath });
      const stats = inspectPngStats(filePath);
      results.push({ group: 'face', id: preset, file: fileName, ok: info.ok, error: info.error || null, ...stats });
      faceTiles.push({ path: filePath, label: preset, sub: `lum=${stats.meanLum}` });
    }

    const walkTiles = await runGaitGroup(page, roundDir, 'walk', WALK_SHOTS, results);
    const runTiles = await runGaitGroup(page, roundDir, 'run', RUN_SHOTS, results);
    await context.close();

    // Stitch 3 high-res 4×2 labeled contact sheets (2880×900)
    const tag = `round${opts.round} | ${opts.engine} | ${opts.char}${cleanQuery ? ' | ' + cleanQuery : ''}`;
    const faceSheet = path.join(roundDir, 'face_8sheet.png');
    const walkSheet = path.join(roundDir, 'walk_8sheet.png');
    const runSheet = path.join(roundDir, 'run_8sheet.png');
    await buildContactSheet(browser, faceTiles, faceSheet, `FACE · ${tag}`);
    await buildContactSheet(browser, walkTiles, walkSheet, `WALK · ${tag}`);
    await buildContactSheet(browser, runTiles, runSheet, `RUN · ${tag}`);

    const summary = {
      timestamp: new Date().toISOString(),
      round: opts.round,
      engine: opts.engine,
      char: opts.char,
      query: cleanQuery,
      url,
      gpu,
      consoleErrors,
      polishLogs,
      pageErrors,
      http404s,
      totalShots: results.length,
      failedShots: results.filter((r) => !r.ok).length,
      complete24: results.length === 24 && results.every((r) => r.ok),
      sheets: ['face_8sheet.png', 'walk_8sheet.png', 'run_8sheet.png'],
      shots: results,
    };
    fs.writeFileSync(path.join(roundDir, 'summary.json'), JSON.stringify(summary, null, 2));
    console.log(
      `[DONE] round${opts.round} (${opts.char}): ${results.length} PNGs + 3 sheets | failed=${summary.failedShots} | errors=${consoleErrors.length + pageErrors.length} | 404=${http404s.length} → ${roundDir}`
    );
  } finally {
    await browser.close();
    await server.close();
  }
}

main().catch((err) => {
  console.error('[run-polish-audit] 失败:', err);
  process.exit(1);
});
