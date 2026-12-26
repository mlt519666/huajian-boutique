import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, type Plugin } from 'vite';

const ASSETS_BENCH_DIR = path.resolve(__dirname, '../../assets-bench');
const STUDIO_BENCH_DIR = path.resolve(__dirname, '../../studio/benchmarks');
const LAYOUT_JSON_FILE = path.join(STUDIO_BENCH_DIR, 'layout-f1-bench.json');

const MIME_MAP: Record<string, string> = {
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ktx2': 'image/ktx2',
  '.bin': 'application/octet-stream',
  '.wasm': 'application/wasm',
  '.splat': 'application/octet-stream',
  '.ply': 'application/octet-stream',
  '.js': 'text/javascript; charset=utf-8',
};

function createStaticHandler(prefix: string, rootDir: string) {
  const resolvedRoot = path.resolve(rootDir);
  return (req: IncomingMessage, res: ServerResponse, next: () => void): void => {
    const rawUrl = (req.url ?? '').split('?')[0];
    if (!rawUrl.startsWith(prefix)) {
      next();
      return;
    }
    const relPath = decodeURIComponent(rawUrl.slice(prefix.length)).replace(/^[/\\]+/, '');
    const target = path.resolve(resolvedRoot, relPath);
    if (!target.startsWith(resolvedRoot) || !fs.existsSync(target) || fs.statSync(target).isDirectory()) {
      res.statusCode = 404;
      res.end('Not found');
      return;
    }
    const ext = path.extname(target).toLowerCase();
    res.setHeader('Content-Type', MIME_MAP[ext] ?? 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-cache');
    fs.createReadStream(target).pipe(res);
  };
}

function fleurStaticAssetsPlugin(): Plugin {
  const assetsHandler = createStaticHandler('/assets/', ASSETS_BENCH_DIR);
  const studioBenchHandler = createStaticHandler('/studio/benchmarks/', STUDIO_BENCH_DIR);

  return {
    name: 'fleur-static-assets',
    configureServer(server) {
      server.middlewares.use(assetsHandler);
      server.middlewares.use(studioBenchHandler);
    },
    configurePreviewServer(server) {
      server.middlewares.use(assetsHandler);
      server.middlewares.use(studioBenchHandler);
    },
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist');
      const distAssets = path.join(distDir, 'assets');
      if (fs.existsSync(ASSETS_BENCH_DIR)) {
        fs.mkdirSync(distAssets, { recursive: true });
        fs.cpSync(ASSETS_BENCH_DIR, distAssets, {
          recursive: true,
          filter: (src) => {
            const rel = path.relative(ASSETS_BENCH_DIR, src);
            return !rel.startsWith('references');
          },
        });
      }
      if (fs.existsSync(LAYOUT_JSON_FILE)) {
        const distLayoutDir = path.join(distDir, 'studio', 'benchmarks');
        fs.mkdirSync(distLayoutDir, { recursive: true });
        fs.copyFileSync(LAYOUT_JSON_FILE, path.join(distLayoutDir, 'layout-f1-bench.json'));
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [fleurStaticAssetsPlugin()],
  build: {
    target: 'es2022',
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three/examples/jsm')) return 'three-addons';
          if (id.includes('node_modules/three')) return 'three-core';
          return undefined;
        },
      },
    },
  },
  server: {
    port: 5178,
    fs: {
      allow: ['../..'],
    },
  },
});
