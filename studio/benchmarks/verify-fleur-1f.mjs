/**
 * verify-fleur-1f.mjs — Stage 7 Hardware GPU E2E + Mother-Image Comparison + Locomotion/Collider QA
 * Runs against E:\huajian-boutique\apps\fleur-1f\dist on real AMD Radeon 780M (Edge D3D11).
 * Outputs screenshots + summary.json to studio/benchmarks/screenshots/stage7-fleur-1f/.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..');
const DIST_DIR = path.join(REPO_ROOT, 'apps', 'fleur-1f', 'dist');
const OUT_DIR = path.join(__dirname, 'screenshots', 'stage7-fleur-1f');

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
      const ext = path.extname(full).toLowerCase();
      res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
      fs.createReadStream(full).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function waitForReady(page) {
  await page.waitForFunction(() => Boolean(window.__fleurDebug && window.__fleurDebug.ready), { timeout: 60000 });
  await page.evaluate(() => {
    window.__fleurDebug.stepFrames(8, 1 / 60);
  });
  await page.waitForTimeout(350);
}

async function capture(page, fileName) {
  await page.evaluate(() => window.__fleurDebug.stepFrames(6, 1 / 60));
  await page.waitForTimeout(180);
  const fullPath = path.join(OUT_DIR, fileName);
  await page.screenshot({ path: fullPath });
  return fullPath;
}

async function stitchMotherVsGame(browser, tiles, outPath, headerText) {
  const tw = 640, th = 480;
  const cols = tiles.length;
  const w = tw * cols, h = th + 42;
  const payload = tiles.map((t) => ({
    label: t.label,
    url: `data:image/${t.path.endsWith('.jpg') ? 'jpeg' : 'png'};base64,${fs.readFileSync(t.path).toString('base64')}`,
  }));
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  const dataUrl = await p.evaluate(async ({ items, tw, th, w, h, headerText }) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.fillStyle = '#1f1d19'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f7f7f4'; g.font = '600 18px sans-serif'; g.fillText(headerText, 16, 27);
    for (let i = 0; i < items.length; i++) {
      const img = new Image();
      img.src = items[i].url;
      await img.decode();
      const x = i * tw;
      const scale = Math.min(tw / img.width, th / img.height);
      const dw = img.width * scale, dh = img.height * scale;
      g.fillStyle = '#2a2824'; g.fillRect(x, 42, tw, th);
      g.drawImage(img, x + (tw - dw) / 2, 42 + (th - dh) / 2, dw, dh);
      g.fillStyle = 'rgba(20,18,16,0.72)'; g.fillRect(x + 8, 50, 250, 28);
      g.fillStyle = '#f7f7f4'; g.font = '600 14px sans-serif'; g.fillText(items[i].label, x + 16, 69);
    }
    return c.toDataURL('image/png');
  }, { items: payload, tw, th, w, h, headerText });
  fs.writeFileSync(outPath, Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ''), 'base64'));
  await ctx.close();
}

async function run() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const { server, baseUrl } = await startStaticServer(DIST_DIR);
  const browser = await chromium.launch({
    headless: true,
    channel: 'msedge',
    args: [
      '--headless=new', '--enable-gpu', '--use-gl=angle', '--use-angle=d3d11',
      '--ignore-gpu-blocklist', '--disable-software-rasterizer', '--disable-dev-shm-usage',
    ],
  });

  const summary = { timestamp: new Date().toISOString(), gpu: null, desktop: {}, locomotion: {}, gameplay: {}, mobile: {}, gsCheck: {}, errors: [], http404s: [] };

  try {
    // 1) Desktop 1280x720 Cinema Audit (Mesh)
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error') summary.errors.push(m.text()); });
    page.on('pageerror', (e) => summary.errors.push(`PAGEERROR: ${e.message}`));
    page.on('response', (r) => { if (r.status() === 404) summary.http404s.push(r.url()); });

    await page.goto(`${baseUrl}/?charMode=mesh&tier=cinema`, { waitUntil: 'domcontentloaded' });
    await waitForReady(page);

    summary.gpu = await page.evaluate(() => {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      const dbg = gl?.getExtension('WEBGL_debug_renderer_info');
      return dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : 'UNKNOWN';
    });

    // Audio 0 KB check before any gesture!
    summary.gameplay.initialAudio = await page.evaluate(() => window.__fleurAudioDebug ?? null);
    summary.desktop.initialTelemetry = await page.evaluate(() => window.__fleurDebug.getTelemetry());

    // Capture hero boutique follow view
    await capture(page, 'desktop_follow_hero.png');

    // A) Mother-image portrait shots (Clerk 01 Mesh)
    await page.evaluate(() => {
      window.__fleurDebug.setPlayerPose(0.0, 1.85, 0.0);
      window.__fleurDebug.setExpression(0.28, 0.0);
      window.__fleurDebug.setCameraPreset('face_front');
    });
    const faceFrontPath = await capture(page, 'mesh_face_front.png');

    await page.evaluate(() => window.__fleurDebug.setCameraPreset('face_3q'));
    const face3qPath = await capture(page, 'mesh_face_3q.png');

    await page.evaluate(() => window.__fleurDebug.setCameraPreset('eye_macro'));
    await capture(page, 'mesh_eye_macro.png');

    await page.evaluate(() => window.__fleurDebug.setCameraPreset('back_bun'));
    const backBunPath = await capture(page, 'mesh_back_bun.png');

    await page.evaluate(() => window.__fleurDebug.setCameraPreset('full_body'));
    await capture(page, 'mesh_full_body.png');

    // A2) Stage 9 Full-Cast Portraits (02 Male Stylist, 03 Sweet Guest, 04 VIP Sophia) + Room ArchViz
    await page.evaluate(() => window.__fleurDebug.setCameraPreset('cast_02'));
    const cast02Path = await capture(page, 'cast_02_male_clerk.png');

    await page.evaluate(() => window.__fleurDebug.setCameraPreset('cast_03'));
    const cast03Path = await capture(page, 'cast_03_sweet_guest.png');

    await page.evaluate(() => window.__fleurDebug.setCameraPreset('cast_04'));
    const cast04Path = await capture(page, 'cast_04_vip_sophia.png');

    await page.evaluate(() => window.__fleurDebug.setCameraPreset('room_hero'));
    await capture(page, 'room_hero_archviz.png');

    await page.evaluate(() => window.__fleurDebug.setCameraPreset('room_atelier'));
    await capture(page, 'room_atelier_window.png');

    await page.evaluate(() => window.__fleurDebug.setCameraPreset('room_cashier'));
    await capture(page, 'room_cashier_counter.png');

    // B) Locomotion & Collision Verification
    await page.evaluate(() => {
      window.__fleurDebug.setCameraPreset('follow');
      window.__fleurDebug.setLightingPreset('boutique');
      window.__fleurDebug.resetLocomotionStats();
      // Test collision against center island from south facing north
      window.__fleurDebug.setPlayerPose(0.0, 1.15, Math.PI);
      window.__fleurDebug.setSyntheticInput({ forward: 1, right: 0.35, sprint: true });
      window.__fleurDebug.stepFrames(120, 1 / 60);
    });
    const islandTest = await page.evaluate(() => window.__fleurDebug.getTelemetry());

    // Test corner/wall sprint
    await page.evaluate(() => {
      window.__fleurDebug.setPlayerPose(4.6, 2.2, -Math.PI / 2);
      window.__fleurDebug.setSyntheticInput({ forward: 1, right: 0.4, sprint: true });
      window.__fleurDebug.stepFrames(120, 1 / 60);
    });
    const wallTest = await page.evaluate(() => window.__fleurDebug.getTelemetry());

    // Walk & Run gait capture + footIK telemetry (open south lane z=2.65 well clear of marble island!)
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
    await page.evaluate(() => window.__fleurDebug.setCameraPreset('walk_side'));
    await page.screenshot({ path: path.join(OUT_DIR, 'loco_walk_side.png') });

    await page.evaluate(() => {
      window.__fleurDebug.setPlayerPose(-1.85, 2.65, Math.PI / 2);
      window.__fleurDebug.stepFrames(2, 1 / 60);
      window.__fleurDebug.resetLocomotionStats();
      window.__fleurDebug.setSyntheticInput({ forward: 0, right: 1, sprint: true });
      window.__fleurDebug.stepFrames(22, 1 / 60);
      window.__fleurDebug.setCameraPreset('run_side');
    });
    const runTel = await page.evaluate(() => window.__fleurDebug.getTelemetry());
    await page.evaluate(() => window.__fleurDebug.setCameraPreset('run_side'));
    await page.screenshot({ path: path.join(OUT_DIR, 'loco_run_side.png') });

    // A* pathfinding around center island from entrance to cashier side
    await page.evaluate(() => {
      window.__fleurDebug.setSyntheticInput(null);
      window.__fleurDebug.resetLocomotionStats();
      window.__fleurDebug.setPlayerPose(0.2, 4.1, Math.PI);
      window.__fleurDebug.setColliderDebug(true);
      window.__fleurDebug.setCameraPreset('overview');
    });
    const astarReq = await page.evaluate(() => window.__fleurDebug.commandPathTo(-2.1, -2.1));
    await capture(page, 'debug_colliders_overview.png');
    await page.evaluate(() => window.__fleurDebug.stepFrames(360, 1 / 60));
    const astarEnd = await page.evaluate(() => window.__fleurDebug.getTelemetry());
    await page.evaluate(() => window.__fleurDebug.setColliderDebug(false));

    summary.locomotion = {
      islandCollisionTest: { penetrations: islandTest.penetrationsTotal, insideNow: islandTest.insideObstacleNow, endPos: islandTest.playerPos, blocked: islandTest.blockedByCollider },
      wallCollisionTest: { penetrations: wallTest.penetrationsTotal, insideNow: wallTest.insideObstacleNow, endPos: wallTest.playerPos },
      walkTelemetry: { state: walkTel.gaitState, speed: walkTel.speed, minFootY: walkTel.minFootY, maxFootSlipM: walkTel.maxFootSlipM },
      runTelemetry: { state: runTel.gaitState, speed: runTel.speed, minFootY: runTel.minFootY, maxFootSlipM: runTel.maxFootSlipM },
      astarPathTest: {
        requestedWaypoints: astarReq.pathLen,
        endPos: astarEnd.playerPos,
        distToGoalM: Number(Math.hypot(astarEnd.playerPos.x + 2.1, astarEnd.playerPos.z + 2.1).toFixed(3)),
        penetrations: astarEnd.penetrationsTotal,
      },
    };

    // C) Gameplay E2E: Ledger -> 600-pt Print -> Checkout -> Ad Slot -> VIP Postcard
    await page.evaluate(() => {
      window.__fleurDebug.setCameraPreset('follow');
      window.__fleurDebug.setPlayerPose(0.0, 1.85, 0.0);
      window.__fleurDebug.openLedger();
    });
    await capture(page, 'ui_ledger_open.png');

    await page.evaluate(() => {
      window.__fleurDebug.closeLedger();
      window.__fleurDebug.openPrintStudio();
    });
    await capture(page, 'ui_print_studio.png');

    const cashBefore = await page.evaluate(() => window.__fleurDebug.getTelemetry().cash);
    await page.evaluate(() => {
      window.__fleurDebug.applyDemoPrint('左岸鸢尾');
      document.querySelector('[aria-label="关闭印花画板"]')?.click();
    });
    const checkoutRes = await page.evaluate(() => window.__fleurDebug.triggerCheckout());
    const adRes = await page.evaluate(() => window.__fleurDebug.triggerAdSlot('AD_DAILY_GRANT'));
    const cashAfter = await page.evaluate(() => window.__fleurDebug.getTelemetry().cash);
    summary.gameplay = { ...summary.gameplay, cashBefore, checkoutRes, adRes, cashAfter };

    await page.evaluate(() => window.__fleurDebug.triggerVipPostcard());
    await capture(page, 'ui_vip_postcard.png');

    // D) Check 3DGS mode availability if model.ply exists
    const gsExists = fs.existsSync(path.join(DIST_DIR, 'assets', 'characters', 'clerk_01_3dgs', 'model.ply'));
    let gsFacePath = null;
    let gsBackPath = null;
    if (gsExists) {
      await page.reload({ waitUntil: 'domcontentloaded' });
      await waitForReady(page);
      const gsOk = await page.evaluate(() => window.__fleurDebug.setCharMode('3dgs'));
      await page.evaluate(() => {
        window.__fleurDebug.setPlayerPose(0.0, 1.85, 0.0);
        window.__fleurDebug.setCameraPreset('face_front');
      });
      gsFacePath = await capture(page, 'gs_face_front.png');
      await page.evaluate(() => window.__fleurDebug.setCameraPreset('back_bun'));
      gsBackPath = await capture(page, 'gs_back_bun.png');
      await page.evaluate(() => window.__fleurDebug.setCameraPreset('full_body'));
      await capture(page, 'gs_full_body.png');
      summary.gsCheck = { exists: true, loaded: gsOk, telemetry: await page.evaluate(() => window.__fleurDebug.getTelemetry()) };
    } else {
      summary.gsCheck = { exists: false, loaded: false };
    }
    await ctx.close();

    // E) Stitch mother image vs live Mesh & 3DGS comparison sheets
    const motherSheet = path.join(REPO_ROOT, 'assets-bench', 'references', 'clerk_01_face_back_sheet.jpg');
    await stitchMotherVsGame(
      browser,
      [
        { label: 'MOTHER REF (Approved)', path: motherSheet },
        { label: 'GAME MESH · FRONT', path: faceFrontPath },
        { label: 'GAME MESH · 3/4', path: face3qPath },
        { label: 'GAME MESH · BACK BUN', path: backBunPath },
      ],
      path.join(OUT_DIR, 'mother_vs_game_mesh.png'),
      'FLEUR · 01 女店长母图 vs 实机渲染 (AMD Radeon 780M · Cinema)',
    );
    await stitchMotherVsGame(
      browser,
      [
        { label: '01 · DIRECTOR (CHIGNON)', path: faceFrontPath },
        { label: '02 · MALE STYLIST', path: cast02Path },
        { label: '03 · SWEET GUEST', path: cast03Path },
        { label: '04 · VIP SOPHIA + KELLY', path: cast04Path },
      ],
      path.join(OUT_DIR, 'cast_lineup_all4.png'),
      'FLEUR · 全员 4 角母图级实机同框 (AMD Radeon 780M · Cinema)',
    );
    if (gsFacePath && gsBackPath) {
      await stitchMotherVsGame(
        browser,
        [
          { label: 'MOTHER REF (Approved)', path: motherSheet },
          { label: 'TRACK B · MESH FRONT', path: faceFrontPath },
          { label: 'TRACK A · 3DGS FRONT', path: gsFacePath },
          { label: 'TRACK A · 3DGS BACK', path: gsBackPath },
        ],
        path.join(OUT_DIR, 'mother_vs_game_dual.png'),
        'FLEUR · 双轨 PK：母图 vs 次世代 Mesh vs 可驱动 3DGS (AMD Radeon 780M)',
      );
    }

    // F) Mobile 390x844 + 4x CPU throttle + ?tier=mobile
    const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const mPage = await mCtx.newPage();
    mPage.on('console', (m) => { if (m.type() === 'error') summary.errors.push(`MOBILE: ${m.text()}`); });
    mPage.on('response', (r) => { if (r.status() === 404) summary.http404s.push(`MOBILE: ${r.url()}`); });
    const cdp = await mCtx.newCDPSession(mPage);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await mPage.goto(`${baseUrl}/?tier=mobile`, { waitUntil: 'domcontentloaded' });
    await waitForReady(mPage);
    // Warm up 1s after shader compile so FPS reflects steady-state mobile gameplay rather than first-frame compile spike
    await mPage.waitForTimeout(1000);
    await mPage.evaluate(() => window.__fleurDebug.stepFrames(16, 1 / 60));
    const mobileMetrics = await mPage.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
      tel: window.__fleurDebug.getTelemetry(),
    }));
    await capture(mPage, 'mobile_390x844.png');
    summary.mobile = mobileMetrics;
    await mCtx.close();

    fs.writeFileSync(path.join(OUT_DIR, 'summary.json'), JSON.stringify(summary, null, 2));
    console.log(JSON.stringify(summary, null, 2));
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
