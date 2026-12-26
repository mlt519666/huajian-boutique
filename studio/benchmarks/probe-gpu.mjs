/**
 * probe-gpu.mjs — Stage 4 硬件 GPU / ANGLE D3D11 / WebGPU / webgl-memory 自检探针
 * 使用本机 Microsoft Edge (`channel: 'msedge'`) + 新无头硬件加速模式，严禁 SwiftShader 冒充。
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..');
const WEBGL_MEMORY_PATH = path.join(REPO_ROOT, '.studio-vendor', 'tools', 'webgl-memory', 'webgl-memory.js');

export const EDGE_GPU_ARGS = [
  '--headless=new',
  '--enable-gpu',
  '--use-gl=angle',
  '--use-angle=d3d11',
  '--ignore-gpu-blocklist',
  '--disable-software-rasterizer',
  '--disable-dev-shm-usage',
  '--enable-unsafe-webgpu',
];

export function isSoftwareRendererString(str = '') {
  return /swiftshader|llvmpipe|software|warp|subzero/i.test(str);
}

async function runProbe() {
  const hasWebglMemory = fs.existsSync(WEBGL_MEMORY_PATH);
  // Serve over localhost so WebGPU (navigator.gpu) runs in a Secure Context
  const srv = http.createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<!doctype html><html><body>probe</body></html>');
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const probeUrl = `http://127.0.0.1:${srv.address().port}/`;

  const browser = await chromium.launch({
    channel: 'msedge',
    headless: true,
    args: EDGE_GPU_ARGS,
  });

  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    if (hasWebglMemory) {
      await context.addInitScript({ path: WEBGL_MEMORY_PATH });
    }
    const page = await context.newPage();
    await page.goto(probeUrl);

    const result = await page.evaluate(async () => {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 256;
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
      let webgl = { ok: false, version: null, vendor: '', renderer: '', debugExt: false, memExt: false, memBytes: null, disjointTimer: false };

      if (gl) {
        const dbg = gl.getExtension('WEBGL_debug_renderer_info');
        const mem = gl.getExtension('GMAN_webgl_memory');
        const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
        const vendor = dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR);
        const renderer = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);

        // Allocate a tiny 64x64 RGBA texture to verify webgl-memory byte counting
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 64, 64, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(64 * 64 * 4));
        const memInfo = mem ? mem.getMemoryInfo() : null;
        gl.deleteTexture(tex);

        webgl = {
          ok: true,
          version: gl.getParameter(gl.VERSION),
          vendor: String(vendor || ''),
          renderer: String(renderer || ''),
          debugExt: Boolean(dbg),
          memExt: Boolean(mem),
          memBytes: memInfo ? memInfo.memory : null,
          disjointTimer: Boolean(timer),
        };
      }

      let webgpu = { available: Boolean(navigator.gpu), adapterOk: false, info: null, error: null };
      if (navigator.gpu) {
        try {
          const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
          if (adapter) {
            const info = adapter.info || (adapter.requestAdapterInfo ? await adapter.requestAdapterInfo() : null);
            webgpu = {
              available: true,
              adapterOk: true,
              info: info
                ? {
                    vendor: info.vendor || '',
                    architecture: info.architecture || '',
                    device: info.device || '',
                    description: info.description || '',
                    isFallbackAdapter: Boolean(adapter.isFallbackAdapter ?? info.isFallbackAdapter),
                  }
                : null,
              error: null,
            };
          } else {
            webgpu.error = 'requestAdapter() returned null';
          }
        } catch (err) {
          webgpu.error = String(err && err.message ? err.message : err);
        }
      }

      return {
        userAgent: navigator.userAgent,
        webgl,
        webgpu,
      };
    });

    const swWebGL = !result.webgl.ok || isSoftwareRendererString(result.webgl.renderer);
    const report = {
      timestamp: new Date().toISOString(),
      channel: 'msedge',
      webglMemoryVendored: hasWebglMemory,
      webglMemoryPath: WEBGL_MEMORY_PATH,
      hardwareAccelerated: !swWebGL,
      hg1Pass: !swWebGL,
      ...result,
    };

    console.log(JSON.stringify(report, null, 2));
    if (swWebGL) {
      console.error('\n[HG-1 FAIL] 检出软件渲染或 WebGL 不可用！严禁录入性能基准分。');
      process.exitCode = 2;
    }
  } finally {
    await browser.close();
    await new Promise((r) => srv.close(r));
  }
}

runProbe().catch((err) => {
  console.error('[probe-gpu] 致命错误:', err);
  process.exit(1);
});
