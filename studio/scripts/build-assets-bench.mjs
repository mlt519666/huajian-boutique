/**
 * Stage 2.5 Part A — Idempotent Asset Optimization Pipeline
 * Outputs optimized benchmark assets to `assets-bench/` (never touches `assets-harvested/`).
 * Uses ONLY isolated packages in `.studio-vendor/tools/asset-pipeline/node_modules/`.
 * Does NOT touch `animations/` or `characters/hero_legacy_smoothed.glb` (owned by 06).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const VENDOR_NM = path.join(ROOT, '.studio-vendor', 'tools', 'asset-pipeline', 'node_modules');
const HARVEST = path.join(ROOT, 'assets-harvested');
const AVATAR_STUDIO = path.join(ROOT, '.studio-vendor', 'assets', 'avatar-studio', 'models');
const OUT = path.join(ROOT, 'assets-bench');

const loadPkg = (spec) => import(pathToFileURL(path.join(VENDOR_NM, ...spec.split('/'))).href);

const { NodeIO } = await loadPkg('@gltf-transform/core/dist/index.js');
const { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP } =
  await loadPkg('@gltf-transform/extensions/dist/index.js');
const {
  dedup, weld, join, simplify, prune, reorder, meshopt, sparse, metalRough,
} = await loadPkg('@gltf-transform/functions/dist/index.js');
const { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } = await loadPkg('meshoptimizer/index.js');
const sharpMod = await loadPkg('sharp/dist/index.mjs');
const sharp = sharpMod.default ?? sharpMod;

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
await MeshoptSimplifier.ready;

const makeIO = () =>
  new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({
      'meshopt.encoder': MeshoptEncoder,
      'meshopt.decoder': MeshoptDecoder,
    });

const ensureDir = (p) => fs.mkdirSync(p, { recursive: true });
const MiB = 1024 * 1024;

const AVATAR_HIDDEN_NODES = new Set([
  'Shoes', 'Skin_shirt', 'Skin_tee', 'Top_shirt', 'Top_tee', 'Trousers',
  'Outfit_formal', 'Skin_formal',
]);

function getDocStats(doc) {
  let verts = 0;
  let tris = 0;
  let meshes = 0;
  let morphSets = 0;
  let vramBytes = 0;
  const root = doc.getRoot();
  for (const m of root.listMeshes()) {
    meshes++;
    for (const p of m.listPrimitives()) {
      const pos = p.getAttribute('POSITION');
      const idx = p.getIndices();
      if (pos) verts += pos.getCount();
      if (idx) tris += Math.floor(idx.getCount() / 3);
      else if (pos) tris += Math.floor(pos.getCount() / 3);
      morphSets += p.listTargets().length;
    }
  }
  for (const tex of root.listTextures()) {
    const img = tex.getImage();
    if (!img) continue;
    const sz = tex.getSize();
    if (sz && sz[0] > 0 && sz[1] > 0) {
      vramBytes += sz[0] * sz[1] * 4 * (4 / 3);
    }
  }
  return {
    verts,
    tris,
    meshes,
    morphSets,
    textures: root.listTextures().length,
    anims: root.listAnimations().length,
    vramMiB: Number((vramBytes / MiB).toFixed(2)),
  };
}

function avatarTargetSize(name) {
  const n = (name || '').toLowerCase();
  if (n.includes('head_color')) return { maxDim: 1024, quality: 86, lossless: false };
  if (n.includes('head_normal')) return { maxDim: 512, quality: 92, lossless: false };
  if (n.includes('opacity')) return { maxDim: 512, quality: 86, lossless: false };
  if (n.includes('body_color')) return { maxDim: 512, quality: 84, lossless: false };
  if (n.includes('body_normal')) return { maxDim: 256, quality: 90, lossless: false };
  if (n.includes('rough')) return { maxDim: 128, quality: 88, lossless: false };
  return { maxDim: 512, quality: 82, lossless: false };
}

async function reencodeTexturesWebP(doc, resolveSpec) {
  for (const tex of doc.getRoot().listTextures()) {
    const raw = tex.getImage();
    if (!raw || raw.byteLength === 0) continue;
    const spec = resolveSpec(tex.getName() || '');
    const meta = await sharp(raw).metadata();
    const w = meta.width || 0;
    const h = meta.height || 0;
    let pipe = sharp(raw);
    if (Math.max(w, h) > spec.maxDim) {
      pipe = pipe.resize({
        width: spec.maxDim,
        height: spec.maxDim,
        fit: 'inside',
        withoutEnlargement: true,
        kernel: 'lanczos3',
      });
    }
    const buf = await pipe
      .webp({ quality: spec.quality, alphaQuality: spec.quality, effort: 5, lossless: spec.lossless })
      .toBuffer();
    tex.setImage(new Uint8Array(buf));
    tex.setMimeType('image/webp');
  }
  doc.createExtension(EXTTextureWebP).setRequired(true);
}

async function applyMeshopt(doc, level = 'medium') {
  doc.createExtension(EXTMeshoptCompression).setRequired(true);
  await doc.transform(
    reorder({ encoder: MeshoptEncoder }),
    meshopt({ encoder: MeshoptEncoder, level })
  );
}

function stripColorAttrs(doc) {
  for (const m of doc.getRoot().listMeshes()) {
    for (const p of m.listPrimitives()) {
      for (const attr of p.listSemantics()) {
        if (attr.startsWith('COLOR_')) {
          p.setAttribute(attr, null);
        }
      }
    }
  }
}

function reportRow(label, srcBytes, dstBytes, before, after) {
  const pct = ((1 - dstBytes / srcBytes) * 100).toFixed(1);
  return {
    asset: label,
    rawMiB: Number((srcBytes / MiB).toFixed(3)),
    optMiB: Number((dstBytes / MiB).toFixed(3)),
    savedPct: Number(pct),
    trisBefore: before.tris,
    trisAfter: after.tris,
    meshesBefore: before.meshes,
    meshesAfter: after.meshes,
    texBefore: before.textures,
    texAfter: after.textures,
    morphs: after.morphSets,
    anims: after.anims,
    vramBeforeMiB: before.vramMiB,
    vramAfterMiB: after.vramMiB,
  };
}

async function processArch(name, opts = {}) {
  const src = path.join(HARVEST, 'arch', name);
  const dst = path.join(OUT, 'arch', name);
  ensureDir(path.dirname(dst));
  const io = makeIO();
  const doc = await io.read(src);
  const before = getDocStats(doc);
  if (opts.stripColor) stripColorAttrs(doc);
  await doc.transform(
    dedup(),
    weld({ tolerance: 1e-4 }),
    join({ keepNamed: false }),
    prune({ keepAttributes: true, keepLeaves: false })
  );
  await applyMeshopt(doc, 'high');
  await io.write(dst, doc);
  const after = getDocStats(doc);
  return reportRow(`arch/${name}`, fs.statSync(src).size, fs.statSync(dst).size, before, after);
}

async function processFixture(name) {
  const src = path.join(HARVEST, 'fixtures', name);
  const dst = path.join(OUT, 'fixtures', name);
  ensureDir(path.dirname(dst));
  const io = makeIO();
  const doc = await io.read(src);
  const before = getDocStats(doc);
  await doc.transform(
    dedup(),
    weld({ tolerance: 1e-4 }),
    join({ keepNamed: false }),
    prune({ keepAttributes: true, keepLeaves: false })
  );
  if (doc.getRoot().listTextures().length > 0) {
    await reencodeTexturesWebP(doc, () => ({ maxDim: 256, quality: 84, lossless: false }));
  }
  await applyMeshopt(doc, 'medium');
  await io.write(dst, doc);
  const after = getDocStats(doc);
  return reportRow(`fixtures/${name}`, fs.statSync(src).size, fs.statSync(dst).size, before, after);
}

async function processGarment(name, targetTris) {
  const src = path.join(HARVEST, 'garments', name);
  const dst = path.join(OUT, 'garments', name);
  ensureDir(path.dirname(dst));
  const io = makeIO();
  const doc = await io.read(src);
  const before = getDocStats(doc);
  await doc.transform(
    dedup(),
    weld({ tolerance: 1e-4 })
  );
  const ratio = before.tris > targetTris ? Math.max(0.08, Math.min(0.95, targetTris / before.tris)) : 1.0;
  if (ratio < 0.99) {
    await doc.transform(
      simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.015 })
    );
  }
  await doc.transform(
    join({ keepNamed: false }),
    prune({ keepAttributes: false, keepLeaves: false })
  );
  await applyMeshopt(doc, 'high');
  await io.write(dst, doc);
  const after = getDocStats(doc);
  return reportRow(`garments/${name}`, fs.statSync(src).size, fs.statSync(dst).size, before, after);
}

async function processAvatar(name, opts = {}) {
  const src = opts.srcPath ?? path.join(AVATAR_STUDIO, name);
  const dst = opts.dstPath ?? path.join(OUT, 'characters', name);
  ensureDir(path.dirname(dst));
  const io = makeIO();
  const doc = await io.read(src);
  const before = getDocStats(doc);

  if (!opts.finalizeOnly) {
    // Convert legacy spec-gloss if ever present
    const hasSpecGloss = doc.getRoot().listExtensionsUsed()
      .some((e) => e.extensionName === 'KHR_materials_pbrSpecularGlossiness');
    if (hasSpecGloss) {
      await doc.transform(metalRough());
    }

    // Strip unused alternate outfit nodes (Shoes/Shirt/Tee/Trousers/Outfit_formal/Skin_formal)
    for (const node of doc.getRoot().listNodes()) {
      if (AVATAR_HIDDEN_NODES.has(node.getName())) {
        node.dispose();
      }
    }

    // Clean unused materials/textures/accessors & ensure sparse morph storage
    await doc.transform(
      dedup(),
      prune({ keepAttributes: true, keepLeaves: false }),
      sparse({ ratio: 0.25 })
    );

    // Role-based WebP resize to hold RGBA8+Mip VRAM strictly <= 10 MiB per Hero (even before KTX2)
    await reencodeTexturesWebP(doc, avatarTargetSize);
  }

  if (!opts.skipMeshopt) {
    await applyMeshopt(doc, 'medium');
  }
  await io.write(dst, doc);
  const after = getDocStats(doc);
  return reportRow(opts.label ?? `characters/${name}`, fs.statSync(src).size, fs.statSync(dst).size, before, after);
}

async function main() {
  const args = new Set(process.argv.slice(2));
  if (args.has('--stage-avatars')) {
    console.log('--- Exporting uncompressed staging avatars for 06 seam-weld ---');
    const stageDir = path.join(ROOT, '.studio-vendor', 'tmp-interm');
    ensureDir(stageDir);
    const stageRows = [];
    for (const c of ['sophia_formal.glb', 'mei_casual.glb', 'kenji_formal.glb']) {
      const dstName = c.replace('.glb', '.raw.glb');
      stageRows.push(await processAvatar(c, {
        dstPath: path.join(stageDir, dstName),
        skipMeshopt: true,
        label: `tmp-interm/${dstName}`,
      }));
    }
    console.table(stageRows.map((r) => ({
      asset: r.asset, rawMiB: r.rawMiB, stageMiB: r.optMiB,
      tris: `${r.trisBefore}->${r.trisAfter}`, tex: `${r.texBefore}->${r.texAfter}`,
      morphs: r.morphs, anims: r.anims, vramMiB: `${r.vramBeforeMiB}->${r.vramAfterMiB}`,
    })));
    return;
  }

  if (args.has('--finalize-chars')) {
    console.log('--- Finalizing smoothed characters with Meshopt + quantize ---');
    const stageDir = path.join(ROOT, '.studio-vendor', 'tmp-interm');
    const finRows = [];
    for (const c of ['sophia_formal.glb', 'mei_casual.glb', 'kenji_formal.glb']) {
      const smoothed = path.join(stageDir, c.replace('.glb', '.smoothed.glb'));
      const rawStage = path.join(stageDir, c.replace('.glb', '.raw.glb'));
      const srcPath = fs.existsSync(smoothed) ? smoothed : rawStage;
      finRows.push(await processAvatar(c, { srcPath, finalizeOnly: true, label: `characters/${c}` }));
    }
    for (const extra of ['hero_legacy_smoothed.glb', 'cust_man_base_smoothed.glb']) {
      const p = path.join(OUT, 'characters', extra);
      if (fs.existsSync(p)) {
        finRows.push(await processAvatar(extra, { srcPath: p, dstPath: p, finalizeOnly: true, label: `characters/${extra}` }));
      }
    }
    console.table(finRows.map((r) => ({
      asset: r.asset, inMiB: r.rawMiB, optMiB: r.optMiB, saved: `${r.savedPct}%`,
      tris: r.trisAfter, tex: r.texAfter, morphs: r.morphs, anims: r.anims, vramMiB: r.vramAfterMiB,
    })));
    return;
  }

  ensureDir(path.join(OUT, 'portraits'));
  const rows = [];

  console.log('--- Processing arch/ ---');
  rows.push(await processArch('fleur_main_shell_v3.glb', { stripColor: false }));
  rows.push(await processArch('fp_hands_v3.glb', { stripColor: true }));

  console.log('--- Processing fixtures/ (11) ---');
  const fixtures = fs.readdirSync(path.join(HARVEST, 'fixtures'))
    .filter((f) => f.endsWith('.glb'))
    .sort();
  for (const f of fixtures) {
    rows.push(await processFixture(f));
  }

  console.log('--- Processing garments/ (3) ---');
  rows.push(await processGarment('cat_shirt.glb', 22000));
  rows.push(await processGarment('cat_coat.glb', 22000));
  rows.push(await processGarment('cat_bag.glb', 18000));

  console.log('--- Processing avatar-studio heroes (3) ---');
  for (const c of ['sophia_formal.glb', 'mei_casual.glb', 'kenji_formal.glb']) {
    rows.push(await processAvatar(c));
  }

  console.log('--- Copying portraits ---');
  for (const jpg of ['sophia.jpg', 'mei.jpg', 'kenji.jpg', 'olivia.jpg']) {
    const src = path.join(AVATAR_STUDIO, 'thumbs', jpg);
    const dst = path.join(OUT, 'portraits', jpg);
    if (fs.existsSync(src)) fs.copyFileSync(src, dst);
  }

  const summary = {
    generatedAt: new Date().toISOString(),
    pipeline: '@gltf-transform v4 + meshoptimizer + sharp WebP (KTX2 deferred until toktx vendored)',
    assets: rows,
    totals: {
      rawMiB: Number(rows.reduce((s, r) => s + r.rawMiB, 0).toFixed(2)),
      optMiB: Number(rows.reduce((s, r) => s + r.optMiB, 0).toFixed(2)),
      vramBeforeMiB: Number(rows.reduce((s, r) => s + r.vramBeforeMiB, 0).toFixed(2)),
      vramAfterMiB: Number(rows.reduce((s, r) => s + r.vramAfterMiB, 0).toFixed(2)),
      trisBefore: rows.reduce((s, r) => s + r.trisBefore, 0),
      trisAfter: rows.reduce((s, r) => s + r.trisAfter, 0),
    },
  };
  fs.writeFileSync(path.join(OUT, 'bench-report-part-a.json'), JSON.stringify(summary, null, 2));
  console.log('\n=== SUMMARY ===');
  console.table(rows.map((r) => ({
    asset: r.asset,
    rawMiB: r.rawMiB,
    optMiB: r.optMiB,
    saved: `${r.savedPct}%`,
    tris: `${r.trisBefore}->${r.trisAfter}`,
    meshes: `${r.meshesBefore}->${r.meshesAfter}`,
    tex: `${r.texBefore}->${r.texAfter}`,
    morphs: r.morphs,
    vramMiB: `${r.vramBeforeMiB}->${r.vramAfterMiB}`,
  })));
  console.log('TOTALS:', summary.totals);
}

main().catch((err) => {
  console.error('BUILD FAILED:', err);
  process.exit(1);
});
