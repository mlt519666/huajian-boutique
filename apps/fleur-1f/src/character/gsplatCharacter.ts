/**
 * gsplatCharacter.ts — Track A Drivable 3D Gaussian Splatting renderer (pure Three.js r188 WebGL2).
 * Supports binary_little_endian & ASCII standard 3DGS .ply + optional companion rig.json LBS bone weights.
 * CPU 1024-bucket counting sort runs only on camera rotation > 2 deg or every 2 frames.
 */
import * as THREE from 'three';

const SH_C0 = 0.28209479177387814;
const MAX_BONES = 128;
const SORT_BUCKETS = 1024;
const SORT_ANGLE_COS = Math.cos((2 * Math.PI) / 180);

export interface GsplatLoadResult {
  readonly ok: boolean;
  readonly reason?: 'missing' | 'invalid-format' | 'empty';
  readonly splatCount: number;
  readonly assetUri: string;
}

interface ParsedPly {
  count: number;
  positions: Float32Array;
  colors: Float32Array;
  opacities: Float32Array;
  scales: Float32Array;
  quats: Float32Array;
  boneIndices: Float32Array;
  boneWeights: Float32Array;
  hasBoneWeights: boolean;
}

interface CompanionRigJson {
  boneNames?: string[];
  boneIndices?: number[];
  boneWeights?: number[];
  weights?: Array<Array<[number, number]>>;
}

function sigmoid(x: number): number {
  if (x >= 16) return 1;
  if (x <= -16) return 0;
  return 1 / (1 + Math.exp(-x));
}

function readProp(view: DataView, offset: number, type: string): number {
  if (type === 'float' || type === 'float32') return view.getFloat32(offset, true);
  if (type === 'double' || type === 'float64') return view.getFloat64(offset, true);
  if (type === 'uchar' || type === 'uint8') return view.getUint8(offset);
  if (type === 'char' || type === 'int8') return view.getInt8(offset);
  if (type === 'ushort' || type === 'uint16') return view.getUint16(offset, true);
  if (type === 'short' || type === 'int16') return view.getInt16(offset, true);
  if (type === 'uint' || type === 'uint32') return view.getUint32(offset, true);
  if (type === 'int' || type === 'int32') return view.getInt32(offset, true);
  return 0;
}

function propByteSize(type: string): number {
  if (type === 'double' || type === 'float64') return 8;
  if (type === 'float' || type === 'float32' || type === 'int' || type === 'int32' || type === 'uint' || type === 'uint32') return 4;
  if (type === 'short' || type === 'int16' || type === 'ushort' || type === 'uint16') return 2;
  return 1;
}

function parsePlyBuffer(buffer: ArrayBuffer): ParsedPly | null {
  const bytes = new Uint8Array(buffer);
  const decoder = new TextDecoder('ascii');
  let headerEnd = -1;
  const maxProbe = Math.min(bytes.length, 65536);
  const headText = decoder.decode(bytes.subarray(0, maxProbe));
  const marker = 'end_header';
  const mIdx = headText.indexOf(marker);
  if (mIdx < 0) return null;
  const nlIdx = headText.indexOf('\n', mIdx);
  headerEnd = nlIdx >= 0 ? nlIdx + 1 : mIdx + marker.length;

  const lines = headText.slice(0, mIdx).split(/\r?\n/);
  let isAscii = false, vertexCount = 0, inVertex = false, rowStride = 0;
  const props: Array<{ name: string; type: string; offset: number; idx: number }> = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (line.startsWith('format ascii')) isAscii = true;
    else if (line.startsWith('element vertex')) { vertexCount = Number(line.split(/\s+/)[2] ?? 0); inVertex = true; }
    else if (line.startsWith('element ')) inVertex = false;
    else if (inVertex && line.startsWith('property ')) {
      const parts = line.split(/\s+/);
      const type = parts[1] ?? 'float';
      props.push({ name: parts[2] ?? '', type, offset: rowStride, idx: props.length });
      rowStride += propByteSize(type);
    }
  }
  if (vertexCount <= 0 || props.length === 0) return null;

  const propByName = new Map(props.map((p) => [p.name, p]));
  const positions = new Float32Array(vertexCount * 3), colors = new Float32Array(vertexCount * 3);
  const opacities = new Float32Array(vertexCount), scales = new Float32Array(vertexCount * 3);
  const quats = new Float32Array(vertexCount * 4), boneIndices = new Float32Array(vertexCount * 4);
  const boneWeights = new Float32Array(vertexCount * 4);
  const hasBoneWeights = propByName.has('bone_0') && propByName.has('weight_0');
  const asciiLines = isAscii ? decoder.decode(bytes.subarray(headerEnd)).split(/\r?\n/) : [];
  const view = new DataView(buffer);

  for (let i = 0; i < vertexCount; i++) {
    const cols = isAscii ? (asciiLines[i] ?? '').trim().split(/\s+/) : [];
    const rs = headerEnd + i * rowStride;
    const g = (name: string, fb: number): number => {
      const p = propByName.get(name);
      if (!p) return fb;
      if (isAscii) { const v = Number(cols[p.idx]); return Number.isFinite(v) ? v : fb; }
      return readProp(view, rs + p.offset, p.type);
    };
    positions[i * 3] = g('x', 0); positions[i * 3 + 1] = g('y', 0); positions[i * 3 + 2] = g('z', 0);
    colors[i * 3] = THREE.MathUtils.clamp(0.5 + SH_C0 * g('f_dc_0', 0), 0, 1);
    colors[i * 3 + 1] = THREE.MathUtils.clamp(0.5 + SH_C0 * g('f_dc_1', 0), 0, 1);
    colors[i * 3 + 2] = THREE.MathUtils.clamp(0.5 + SH_C0 * g('f_dc_2', 0), 0, 1);
    opacities[i] = sigmoid(g('opacity', 1.5));
    scales[i * 3] = THREE.MathUtils.clamp(Math.exp(g('scale_0', -5.2)), 0.001, 0.25);
    scales[i * 3 + 1] = THREE.MathUtils.clamp(Math.exp(g('scale_1', -5.2)), 0.001, 0.25);
    scales[i * 3 + 2] = THREE.MathUtils.clamp(Math.exp(g('scale_2', -5.2)), 0.001, 0.25);
    const qw = g('rot_0', 1), qx = g('rot_1', 0), qy = g('rot_2', 0), qz = g('rot_3', 0);
    const invLen = 1 / Math.max(1e-6, Math.hypot(qw, qx, qy, qz));
    quats[i * 4] = qx * invLen; quats[i * 4 + 1] = qy * invLen; quats[i * 4 + 2] = qz * invLen; quats[i * 4 + 3] = qw * invLen;
    if (hasBoneWeights) {
      for (let k = 0; k < 4; k++) { boneIndices[i * 4 + k] = g(`bone_${k}`, 0); boneWeights[i * 4 + k] = g(`weight_${k}`, k === 0 ? 1 : 0); }
    } else boneWeights[i * 4] = 1;
  }
  return { count: vertexCount, positions, colors, opacities, scales, quats, boneIndices, boneWeights, hasBoneWeights };
}

const VERT_SHADER = /* glsl */ `
precision highp float;
attribute vec3 aSplatPos;
attribute vec3 aSplatColor;
attribute float aSplatOpacity;
attribute vec3 aSplatScale;
attribute vec4 aSplatQuat;
attribute vec4 aBoneIndices;
attribute vec4 aBoneWeights;
attribute float aOrderIndex;

uniform sampler2D uBoneTex;
uniform float uUseSkinning;
uniform vec2 uViewport;
uniform float uFocal;

varying vec3 vColor;
varying float vAlpha;
varying vec2 vUvQuad;

vec3 quatRotate(vec4 q, vec3 v) {
  vec3 t = 2.0 * cross(q.xyz, v);
  return v + q.w * t + cross(q.xyz, t);
}

mat4 getBoneMat(float idxF) {
  int row = int(clamp(idxF + 0.5, 0.0, float(${MAX_BONES - 1})));
  vec4 c0 = texelFetch(uBoneTex, ivec2(0, row), 0);
  vec4 c1 = texelFetch(uBoneTex, ivec2(1, row), 0);
  vec4 c2 = texelFetch(uBoneTex, ivec2(2, row), 0);
  vec4 c3 = texelFetch(uBoneTex, ivec2(3, row), 0);
  return mat4(c0, c1, c2, c3);
}

mat4 computeSkinMatrix(vec4 idx, vec4 w) {
  float sumW = w.x + w.y + w.z + w.w;
  if (sumW < 0.001) return mat4(1.0);
  vec4 nw = w / sumW;
  mat4 m = mat4(0.0);
  if (nw.x > 0.0001) m += getBoneMat(idx.x) * nw.x;
  if (nw.y > 0.0001) m += getBoneMat(idx.y) * nw.y;
  if (nw.z > 0.0001) m += getBoneMat(idx.z) * nw.z;
  if (nw.w > 0.0001) m += getBoneMat(idx.w) * nw.w;
  return m;
}

void main() {
  mat4 skinMat = uUseSkinning > 0.5 ? computeSkinMatrix(aBoneIndices, aBoneWeights) : mat4(1.0);
  vec4 localSkinned = skinMat * vec4(aSplatPos, 1.0);
  vec4 mvPos = modelViewMatrix * localSkinned;
  if (mvPos.z > -0.08) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }

  // Approximate 2D projected ellipse from rotated principal scale axes
  vec3 axisX = normalize(quatRotate(aSplatQuat, vec3(1.0, 0.0, 0.0)));
  vec3 axisY = normalize(quatRotate(aSplatQuat, vec3(0.0, 1.0, 0.0)));
  vec3 viewAxisX = mat3(modelViewMatrix) * mat3(skinMat) * axisX;
  vec3 viewAxisY = mat3(modelViewMatrix) * mat3(skinMat) * axisY;
  float projFactor = uFocal / max(0.1, -mvPos.z);
  float rMajor = clamp(aSplatScale.x * projFactor * 0.92, 1.1, 7.5);
  float rMinor = clamp(aSplatScale.y * projFactor * 0.92, 1.1, 7.5);

  vec2 dir2 = normalize(viewAxisX.xy + vec2(1e-5, 0.0));
  vec2 perp2 = vec2(-dir2.y, dir2.x) * (length(viewAxisY.xy) > 0.01 ? 1.0 : 1.0);
  vec2 corner = position.xy * 2.0;
  vec2 offsetPx = (dir2 * corner.x * rMajor + perp2 * corner.y * rMinor);

  vec4 clip = projectionMatrix * mvPos;
  clip.xy += (offsetPx / max(vec2(1.0), uViewport)) * clip.w * 2.0;
  gl_Position = clip;
  vUvQuad = corner;
  vColor = aSplatColor;
  vAlpha = aSplatOpacity * (1.0 - step(999999.0, aOrderIndex));
}
`;

const FRAG_SHADER = /* glsl */ `
precision highp float;
varying vec3 vColor;
varying float vAlpha;
varying vec2 vUvQuad;

void main() {
  float r2 = dot(vUvQuad, vUvQuad);
  if (r2 > 4.0) discard;
  float gaussian = exp(-1.35 * r2);
  float alpha = clamp(gaussian * vAlpha * 1.25, 0.0, 1.0);
  if (alpha < 0.025) discard;
  gl_FragColor = vec4(vColor, alpha);
}
`;

export class GsplatCharacter {
  public readonly group = new THREE.Group();
  private mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> | null = null;
  private splatCount = 0;
  private assetUri = './assets/characters/clerk_01_3dgs/model.ply';
  private rawData: ParsedPly | null = null;
  private sortedAttrs: Array<{ src: Float32Array; attr: THREE.InstancedBufferAttribute; stride: number }> = [];
  private bucketCounts = new Int32Array(SORT_BUCKETS);
  private bucketOffsets = new Int32Array(SORT_BUCKETS);
  private depthKeys: Uint16Array | null = null;
  private sortIndices: Int32Array | null = null;
  private boneTexData = new Float32Array(MAX_BONES * 16);
  private boneTex: THREE.DataTexture | null = null;
  public boneNames: string[] = [];
  private lastCamDir = new THREE.Vector3(0, 0, -1);
  private frameCounter = 0;
  private hasSkinning = false;
  private readonly tmpDir = new THREE.Vector3();
  private readonly tmpView = new THREE.Vector3();
  private readonly tmpCamLocal = new THREE.Vector3();
  private readonly tmpDirLocal = new THREE.Vector3();
  private readonly tmpInvGroup = new THREE.Matrix4();

  constructor() {
    this.group.name = 'fleur_3dgs_character';
  }

  public get count(): number { return this.splatCount; }
  public get uri(): string { return this.assetUri; }

  public async load(plyUrl = './assets/characters/clerk_01_3dgs/model.ply'): Promise<GsplatLoadResult> {
    this.assetUri = plyUrl;
    try {
      const head = await fetch(plyUrl, { method: 'HEAD', cache: 'no-store' });
      if (!head.ok) return { ok: false, reason: 'missing', splatCount: 0, assetUri: plyUrl };
      const resp = await fetch(plyUrl, { cache: 'no-store' });
      if (!resp.ok) return { ok: false, reason: 'missing', splatCount: 0, assetUri: plyUrl };
      const parsed = parsePlyBuffer(await resp.arrayBuffer());
      if (!parsed || parsed.count === 0) return { ok: false, reason: 'invalid-format', splatCount: 0, assetUri: plyUrl };

      // Optional companion rig.json bone weights
      if (!parsed.hasBoneWeights) {
        const rigUrl = plyUrl.replace(/model\.ply$/i, 'rig.json');
        const rigResp = await fetch(rigUrl, { cache: 'no-store' }).catch(() => null);
        if (rigResp?.ok) {
          const rig = (await rigResp.json()) as CompanionRigJson;
          if (Array.isArray(rig.boneNames)) this.boneNames = rig.boneNames;
          if (rig.boneIndices && rig.boneWeights && rig.boneIndices.length === parsed.count * 4) {
            parsed.boneIndices.set(rig.boneIndices);
            parsed.boneWeights.set(rig.boneWeights);
            parsed.hasBoneWeights = true;
          } else if (rig.weights && rig.weights.length === parsed.count) {
            for (let i = 0; i < parsed.count; i++) {
              const infs = rig.weights[i] ?? [];
              for (let k = 0; k < Math.min(4, infs.length); k++) {
                parsed.boneIndices[i * 4 + k] = infs[k]![0];
                parsed.boneWeights[i * 4 + k] = infs[k]![1];
              }
            }
            parsed.hasBoneWeights = true;
          }
        }
      }

      this.buildGpuResources(parsed);
      return { ok: true, splatCount: parsed.count, assetUri: plyUrl };
    } catch {
      return { ok: false, reason: 'missing', splatCount: 0, assetUri: plyUrl };
    }
  }

  private buildGpuResources(parsed: ParsedPly): void {
    this.dispose();
    this.splatCount = parsed.count;
    this.rawData = parsed;
    this.hasSkinning = parsed.hasBoneWeights;
    this.depthKeys = new Uint16Array(parsed.count);
    this.sortIndices = new Int32Array(parsed.count);

    const geo = new THREE.InstancedBufferGeometry();
    geo.setIndex(new THREE.BufferAttribute(new Uint16Array([0, 2, 1, 2, 3, 1]), 1));
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, -0.5, 0]), 3));
    geo.instanceCount = parsed.count;

    const orderArr = new Float32Array(parsed.count);
    for (let i = 0; i < parsed.count; i++) orderArr[i] = i;
    const mkAttr = (src: Float32Array, stride: number, name: string): THREE.InstancedBufferAttribute => {
      const attr = new THREE.InstancedBufferAttribute(src.slice(), stride);
      geo.setAttribute(name, attr);
      this.sortedAttrs.push({ src, attr, stride });
      return attr;
    };
    mkAttr(parsed.positions, 3, 'aSplatPos');
    mkAttr(parsed.colors, 3, 'aSplatColor');
    mkAttr(parsed.opacities, 1, 'aSplatOpacity');
    mkAttr(parsed.scales, 3, 'aSplatScale');
    mkAttr(parsed.quats, 4, 'aSplatQuat');
    mkAttr(parsed.boneIndices, 4, 'aBoneIndices');
    mkAttr(parsed.boneWeights, 4, 'aBoneWeights');
    geo.setAttribute('aOrderIndex', new THREE.InstancedBufferAttribute(orderArr, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 2.5);

    // Fill identity matrices initially in 4xMAX_BONES RGBA Float32 DataTexture
    this.boneTexData.fill(0);
    for (let b = 0; b < MAX_BONES; b++) {
      const o = b * 16;
      this.boneTexData[o] = 1; this.boneTexData[o + 5] = 1; this.boneTexData[o + 10] = 1; this.boneTexData[o + 15] = 1;
    }
    this.boneTex = new THREE.DataTexture(this.boneTexData, 4, MAX_BONES, THREE.RGBAFormat, THREE.FloatType);
    this.boneTex.minFilter = THREE.NearestFilter;
    this.boneTex.magFilter = THREE.NearestFilter;
    this.boneTex.generateMipmaps = false;
    this.boneTex.needsUpdate = true;

    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT_SHADER,
      fragmentShader: FRAG_SHADER,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      uniforms: {
        uBoneTex: { value: this.boneTex },
        uUseSkinning: { value: 0.0 },
        uViewport: { value: new THREE.Vector2(1280, 720) },
        uFocal: { value: 650 },
      },
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.name = 'fleur_3dgs_splats';
    this.mesh.frustumCulled = false;
    this.group.add(this.mesh);
  }

  public updateFromDriver(
    camera: THREE.PerspectiveCamera,
    viewportW: number,
    viewportH: number,
    driverBoneMatrices?: readonly THREE.Matrix4[],
  ): void {
    if (!this.mesh || !this.rawData || !this.depthKeys || !this.sortIndices) return;
    const u = this.mesh.material.uniforms;
    (u.uViewport!.value as THREE.Vector2).set(viewportW, viewportH);
    u.uFocal!.value = viewportH * 0.5 / Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    if (driverBoneMatrices && this.hasSkinning && this.boneTex) {
      const n = Math.min(MAX_BONES, driverBoneMatrices.length);
      for (let i = 0; i < n; i++) {
        this.boneTexData.set(driverBoneMatrices[i]!.elements, i * 16);
      }
      this.boneTex.needsUpdate = true;
    }

    // Re-sort only when camera direction rotates > 2 deg or every 2 frames
    this.frameCounter++;
    camera.getWorldDirection(this.tmpDir);
    if (this.frameCounter % 2 !== 0 && this.tmpDir.dot(this.lastCamDir) >= SORT_ANGLE_COS) return;
    this.lastCamDir.copy(this.tmpDir);

    this.group.updateMatrixWorld(true);
    this.tmpInvGroup.copy(this.group.matrixWorld).invert();
    this.tmpCamLocal.copy(camera.position).applyMatrix4(this.tmpInvGroup);
    this.tmpDirLocal.copy(this.tmpDir).transformDirection(this.tmpInvGroup);

    this.bucketCounts.fill(0);
    const pos = this.rawData.positions;
    let minD = Infinity, maxD = -Infinity;
    for (let i = 0; i < this.splatCount; i++) {
      this.tmpView.set(pos[i * 3]! - this.tmpCamLocal.x, pos[i * 3 + 1]! - this.tmpCamLocal.y, pos[i * 3 + 2]! - this.tmpCamLocal.z);
      const d = this.tmpView.dot(this.tmpDirLocal);
      if (d < minD) minD = d; if (d > maxD) maxD = d;
    }
    const invRange = (SORT_BUCKETS - 1) / Math.max(1e-4, maxD - minD);
    for (let i = 0; i < this.splatCount; i++) {
      this.tmpView.set(pos[i * 3]! - this.tmpCamLocal.x, pos[i * 3 + 1]! - this.tmpCamLocal.y, pos[i * 3 + 2]! - this.tmpCamLocal.z);
      const bucketIdx: number = Math.max(0, Math.min(SORT_BUCKETS - 1, Math.floor((maxD - this.tmpView.dot(this.tmpDirLocal)) * invRange)));
      this.depthKeys[i] = bucketIdx;
      this.bucketCounts[bucketIdx] = (this.bucketCounts[bucketIdx] ?? 0) + 1;
    }
    let acc = 0;
    for (let b = 0; b < SORT_BUCKETS; b++) { this.bucketOffsets[b] = acc; acc += this.bucketCounts[b]!; }
    for (let i = 0; i < this.splatCount; i++) {
      const bucketIdx: number = this.depthKeys[i]!;
      const dst = this.bucketOffsets[bucketIdx]!;
      this.sortIndices[dst] = i;
      this.bucketOffsets[bucketIdx] = dst + 1;
    }
    for (let a = 0; a < this.sortedAttrs.length; a++) {
      const { src, attr, stride } = this.sortedAttrs[a]!;
      const dstArr = attr.array as Float32Array;
      for (let i = 0; i < this.splatCount; i++) {
        const sOff = this.sortIndices[i]! * stride;
        const dOff = i * stride;
        for (let k = 0; k < stride; k++) dstArr[dOff + k] = src[sOff + k]!;
      }
      attr.needsUpdate = true;
    }
  }

  public dispose(): void {
    if (this.mesh) {
      this.group.remove(this.mesh);
      this.mesh.geometry.dispose();
      this.mesh.material.dispose();
      this.mesh = null;
    }
    if (this.boneTex) {
      this.boneTex.dispose();
      this.boneTex = null;
    }
    this.rawData = null;
    this.sortedAttrs = [];
    this.depthKeys = null;
    this.sortIndices = null;
    this.splatCount = 0;
  }
}
