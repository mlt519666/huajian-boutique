/**
 * bench-server.mjs — 轻量本地静态服务器（Stage 4 公平赛马专用）
 * 托管 `spikes/` 与 `/assets-bench/`，带 GLB/WASM/KTX2 MIME 及 gzip/brotli 估算。
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';

const MIME_MAP = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.wasm': 'application/wasm',
  '.ktx2': 'image/ktx2',
  '.hdr': 'application/octet-stream',
  '.env': 'application/octet-stream',
  '.bin': 'application/octet-stream',
};

function safeResolve(baseDir, relPath) {
  const cleaned = path.normalize(relPath).replace(/^(\.\.(\/|\\|$))+/, '');
  const full = path.resolve(baseDir, cleaned);
  if (!full.startsWith(path.resolve(baseDir))) return null;
  return full;
}

export function measureDirBundleSizes(distDir) {
  if (!fs.existsSync(distDir)) return { rawBytes: 0, gzipBytes: 0, brotliBytes: 0, jsFiles: [] };
  let rawBytes = 0;
  let gzipBytes = 0;
  let brotliBytes = 0;
  const jsFiles = [];

  const walk = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(p);
      else if (/\.(m?js|css)$/i.test(ent.name)) {
        const buf = fs.readFileSync(p);
        const gz = zlib.gzipSync(buf, { level: 6 }).length;
        const br = zlib.brotliCompressSync(buf, {
          params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 },
        }).length;
        rawBytes += buf.length;
        gzipBytes += gz;
        brotliBytes += br;
        jsFiles.push({
          file: path.relative(distDir, p).replace(/\\/g, '/'),
          rawKB: Number((buf.length / 1024).toFixed(2)),
          gzipKB: Number((gz / 1024).toFixed(2)),
          brotliKB: Number((br / 1024).toFixed(2)),
        });
      }
    }
  };
  walk(distDir);
  return { rawBytes, gzipBytes, brotliBytes, jsFiles };
}

export function startBenchServer({ repoRoot, host = '127.0.0.1', port = 0 }) {
  const spikesRoot = path.join(repoRoot, 'spikes');
  const assetsBenchRoot = path.join(repoRoot, 'assets-bench');
  const assetsHarvestedRoot = path.join(repoRoot, 'assets-harvested');
  const vendorRoot = path.join(repoRoot, '.studio-vendor');

  const server = http.createServer((req, res) => {
    const rawUrl = (req.url || '/').split('?')[0];
    let decoded = '/';
    try {
      decoded = decodeURIComponent(rawUrl);
    } catch {
      res.writeHead(400).end('Bad URL');
      return;
    }

    let filePath = null;
    if (decoded.startsWith('/assets-bench/')) {
      filePath = safeResolve(assetsBenchRoot, decoded.slice('/assets-bench/'.length));
    } else if (decoded.startsWith('/assets-harvested/')) {
      filePath = safeResolve(assetsHarvestedRoot, decoded.slice('/assets-harvested/'.length));
    } else if (decoded.startsWith('/.studio-vendor/')) {
      filePath = safeResolve(vendorRoot, decoded.slice('/.studio-vendor/'.length));
    } else if (decoded.startsWith('/spikes/')) {
      filePath = safeResolve(spikesRoot, decoded.slice('/spikes/'.length));
    } else {
      filePath = safeResolve(repoRoot, decoded.replace(/^\/+/, ''));
    }

    if (!filePath || !fs.existsSync(filePath)) {
      res.writeHead(404).end(`Not Found: ${decoded}`);
      return;
    }
    const stat = fs.statSync(filePath);
    if (stat.isDirectory()) {
      const idx = path.join(filePath, 'index.html');
      if (!fs.existsSync(idx)) {
        res.writeHead(403).end('Directory listing disabled');
        return;
      }
      filePath = idx;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_MAP[ext] || 'application/octet-stream';
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Access-Control-Allow-Origin', '*');
    // Enable COOP/COEP for high-res timing / SharedArrayBuffer parity if needed
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    fs.createReadStream(filePath).pipe(res);
  });

  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(port, host, () => {
      const addr = server.address();
      resolve({
        url: `http://${host}:${addr.port}`,
        close: () => new Promise((r) => server.close(() => r())),
      });
    });
  });
}
