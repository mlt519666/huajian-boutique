/**
 * verify-stage11-pk.mjs — Stage 11 3-Way Character Breakthrough PK on real AMD Radeon 780M.
 * Compares identical camera angles, animation frames, and mobile 390x844 4xCPU budgets across:
 *   - `mesh`   (Stage 10 Rocketbox baseline)
 *   - `trackA` (A100 Generative 3D PBR + Auto-Rig)
 *   - `trackB` (Blender MPFB2 Layered East-Asian Base + Separate 3D Garments + Hair Cards + SpringBone)
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..');
const DIST_DIR = path.join(REPO_ROOT, 'apps', 'fleur-1f', 'dist');
const OUT_DIR = path.join(__dirname, 'screenshots', 'stage11-char-pk');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.ply': 'application/octet-stream',
};

function startStaticServer(rootDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      const full = path.join(rootDir, rel);
      if (!full.startsWith(rootDir) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.statusCode = 404;
        res.end('Not Found');
        return;
      }
      res.setHeader('Content-Type', MIME[path.extname(full).toLowerCase()] || 'application/octet-stream');
      fs.createReadStream(full).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, baseUrl: `http://127.0.0.1:${server.address().port}` });
    });
  });
}

async function waitForReady(page) {
  await page.waitForFunction(() => Boolean(window.__fleurDebug && window.__fleurDebug.ready), { timeout: 60000 });
  await page.evaluate(() => window.__fleurDebug.stepFrames(10, 1 / 60));
  await page.waitForTimeout(350);
}

async function capture(page, fileName) {
  await page.evaluate(() => window.__fleurDebug.stepFrames(6, 1 / 60));
  await page.waitForTimeout(180);
  const fullPath = path.join(OUT_DIR, fileName);
  await page.screenshot({ path: fullPath });
  return fullPath;
}

async function stitchGrid(browser, rows, cols, cellW, cellH, outPath, title) {
  const headerH = 44;
  const w = cols * cellW;
  const h = headerH + rows.length * cellH;
  const payload = rows.map((r) => ({
    rowLabel: r.label,
    cells: r.cells.map((c) => ({
      label: c.label,
      url: c.path && fs.existsSync(c.path)
        ? `data:image/${c.path.endsWith('.jpg') ? 'jpeg' : 'png'};base64,${fs.readFileSync(c.path).toString('base64')}`
        : null,
    })),
  }));
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  const dataUrl = await p.evaluate(async ({ payload, cols, cellW, cellH, w, h, headerH, title }) => {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const g = cv.getContext('2d');
    g.fillStyle = '#1b1a17'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f7f4ec'; g.font = '600 20px sans-serif'; g.fillText(title, 18, 29);
    for (let r = 0; r < payload.length; r++) {
      const y = headerH + r * cellH;
      for (let c = 0; c < cols; c++) {
        const x = c * cellW;
        const cell = payload[r].cells[c];
        g.fillStyle = '#292622'; g.fillRect(x + 2, y + 2, cellW - 4, cellH - 4);
        if (cell && cell.url) {
          const img = new Image();
          img.src = cell.url;
          await img.decode();
          const sc = Math.min((cellW - 4) / img.width, (cellH - 4) / img.height);
          const dw = img.width * sc, dh = img.height * sc;
          g.drawImage(img, x + (cellW - dw) / 2, y + (cellH - dh) / 2, dw, dh);
        }
        g.fillStyle = 'rgba(18,16,14,0.76)'; g.fillRect(x + 8, y + 8, 290, 24);
        g.fillStyle = '#f7f4ec'; g.font = '600 13px sans-serif';
        g.fillText(`${payload[r].rowLabel} · ${cell?.label ?? 'N/A'}`, x + 14, y + 24);
      }
    }
    return cv.toDataURL('image/png');
  }, { payload, cols, cellW, cellH, w, h, headerH, title });
  fs.writeFileSync(outPath, Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ''), 'base64'));
  await ctx.close();
}

async function runMode(browser, baseUrl, mode) {
  const result = { mode, desktop: {}, locomotion: {}, mobile: {}, shots: {}, errors: [], http404s: [] };

  // Desktop 1280x720 cinema
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') result.errors.push(m.text()); });
  page.on('pageerror', (e) => result.errors.push(`PAGEERROR: ${e.message}`));
  page.on('response', (r) => { if (r.status() === 404) result.http404s.push(r.url()); });

  await page.goto(`${baseUrl}/?charMode=${mode}&tier=cinema`, { waitUntil: 'domcontentloaded' });
  await waitForReady(page);
  result.desktop = await page.evaluate(() => window.__fleurDebug.getTelemetry());

  const shotList = [
    ['face_front', () => {
      window.__fleurDebug.setPlayerPose(0.0, 1.85, 0.0);
      window.__fleurDebug.setExpression(0.24, 0.0);
      window.__fleurDebug.setCameraPreset('face_front');
    }],
    ['face_3q', () => window.__fleurDebug.setCameraPreset('face_3q')],
    ['eye_macro', () => window.__fleurDebug.setCameraPreset('eye_macro')],
    ['back_bun', () => window.__fleurDebug.setCameraPreset('back_bun')],
    ['full_body', () => window.__fleurDebug.setCameraPreset('full_body')],
  ];
  for (const [key, fn] of shotList) {
    await page.evaluate(fn);
    result.shots[key] = await capture(page, `${mode}_${key}.png`);
  }

  // Boutique follow shot
  await page.evaluate(() => {
    window.__fleurDebug.setCameraPreset('follow');
    window.__fleurDebug.setLightingPreset('boutique');
    window.__fleurDebug.setPlayerPose(0.0, 1.45, 0.0);
  });
  result.shots.boutique_hero = await capture(page, `${mode}_boutique_hero.png`);

  // Walk & Run stride + foot slip check
  await page.evaluate(() => {
    window.__fleurDebug.setSyntheticInput(null);
    window.__fleurDebug.setPlayerPose(-1.2, 2.65, Math.PI / 2);
    window.__fleurDebug.stepFrames(2, 1 / 60);
    window.__fleurDebug.resetLocomotionStats();
    window.__fleurDebug.setSyntheticInput({ forward: 0, right: 1, sprint: false });
    window.__fleurDebug.stepFrames(40, 1 / 60);
    window.__fleurDebug.setCameraPreset('walk_side');
  });
  const walkTel = await page.evaluate(() => window.__fleurDebug.getTelemetry());
  result.shots.walk_side = path.join(OUT_DIR, `${mode}_walk_side.png`);
  await page.screenshot({ path: result.shots.walk_side });

  await page.evaluate(() => {
    window.__fleurDebug.setPlayerPose(-1.85, 2.65, Math.PI / 2);
    window.__fleurDebug.stepFrames(2, 1 / 60);
    window.__fleurDebug.resetLocomotionStats();
    window.__fleurDebug.setSyntheticInput({ forward: 0, right: 1, sprint: true });
    window.__fleurDebug.stepFrames(22, 1 / 60);
    window.__fleurDebug.setCameraPreset('run_side');
  });
  const runTel = await page.evaluate(() => window.__fleurDebug.getTelemetry());
  result.shots.run_side = path.join(OUT_DIR, `${mode}_run_side.png`);
  await page.screenshot({ path: result.shots.run_side });

  result.locomotion = {
    walk: { speed: walkTel.speed, minFootY: walkTel.minFootY, maxFootSlipM: walkTel.maxFootSlipM },
    run: { speed: runTel.speed, minFootY: runTel.minFootY, maxFootSlipM: runTel.maxFootSlipM },
  };
  await ctx.close();

  // Mobile 390x844 4xCPU throttling
  const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const mPage = await mCtx.newPage();
  const cdp = await mCtx.newCDPSession(mPage);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  mPage.on('console', (m) => { if (m.type() === 'error') result.errors.push(`MOB: ${m.text()}`); });
  mPage.on('response', (r) => { if (r.status() === 404) result.http404s.push(`MOB: ${r.url()}`); });
  await mPage.goto(`${baseUrl}/?charMode=${mode}&tier=mobile_64mb`, { waitUntil: 'domcontentloaded' });
  await waitForReady(mPage);
  await mPage.waitForTimeout(1000);
  await mPage.evaluate(() => window.__fleurDebug.stepFrames(16, 1 / 60));
  const mInfo = await mPage.evaluate(() => ({
    overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
    tel: window.__fleurDebug.getTelemetry(),
  }));
  result.mobile = mInfo;
  result.shots.mobile = await capture(mPage, `${mode}_mobile_390x844.png`);
  await mCtx.close();
  return result;
}

async function run() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const modes = ['mesh'];
  if (fs.existsSync(path.join(DIST_DIR, 'assets', 'characters', 'clerk_01_trackA_cinema.glb'))) modes.push('trackA');
  if (fs.existsSync(path.join(DIST_DIR, 'assets', 'characters', 'clerk_01_trackB_cinema.glb'))) modes.push('trackB');
  console.log('[Stage11-PK] Testing modes:', modes);

  const { server, baseUrl } = await startStaticServer(DIST_DIR);
  const browser = await chromium.launch({
    headless: true,
    channel: 'msedge',
    args: [
      '--headless=new', '--enable-gpu', '--use-gl=angle', '--use-angle=d3d11',
      '--ignore-gpu-blocklist', '--disable-software-rasterizer', '--disable-dev-shm-usage',
    ],
  });

  const results = {};
  try {
    for (const m of modes) {
      console.log(`[Stage11-PK] Running mode: ${m}`);
      results[m] = await runMode(browser, baseUrl, m);
    }

    // Build 3-way comparison grid
    const labels = { mesh: 'S10 Rocketbox Baseline', trackA: 'Track A: A100 Gen3D', trackB: 'Track B: MPFB2 Layered' };
    const shotRows = [
      ['正脸', 'face_front'],
      ['3/4 翻领', 'face_3q'],
      ['眼周/SSS', 'eye_macro'],
      ['后脑发髻', 'back_bun'],
      ['全身', 'full_body'],
      ['行走侧拍', 'walk_side'],
    ];
    const rows = shotRows.map(([rowLabel, shotKey]) => ({
      label: rowLabel,
      cells: modes.map((m) => ({ label: labels[m] || m, path: results[m].shots[shotKey] })),
    }));
    const sheetPath = path.join(OUT_DIR, 'pk_3way_sheet.png');
    await stitchGrid(browser, rows, modes.length, 460, 270, sheetPath, 'FLEUR Stage 11 · 01 女店长三轨实机 PK (AMD Radeon 780M · Cinema)');

    fs.writeFileSync(path.join(OUT_DIR, 'summary.json'), JSON.stringify({ timestamp: new Date().toISOString(), modes, results }, null, 2));
    console.log('[Stage11-PK] DONE ->', sheetPath);
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => { console.error(err); process.exit(1); });
