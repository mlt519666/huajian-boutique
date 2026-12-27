/**
 * gsplatCharacter.ts — Track A Canonical 3D Gaussian Splatting renderer (pure Three.js r188 WebGL2).
 * Supports binary_little_endian & ASCII standard 3DGS .ply with 1024-bucket CPU counting sort
 * running in group-local coordinates only on camera rotation > 2 deg or every 2 frames.
 * (Stage 8 S8-5: removed unused dead uBoneTex skinning code; Canonical A-Pose grounding intact.)
 */
import * as THREE from 'three';

const SH_C0 = 0.28209479177387814;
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
  const maxProbe = Math.min(bytes.length, 65536);
  const headText = decoder.decode(bytes.subarray(0, maxProbe));
  const marker = 'end_header';
  const mIdx = headText.indexOf(marker);
  if (mIdx < 0) return null;
  const nlIdx = headText.indexOf('\n', mIdx);
  const headerEnd = nlIdx >= 0 ? nlIdx + 1 : mIdx + marker.length;

  const lines = headText.slice(0, mIdx).split(/\r?\n/);
  let isAscii = false;
  let vertexCount = 0;
  let inVertex = false;
  let rowStride = 0;
  const props: Array<{ name: string; type: string; offset: number; idx: number }> = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (line.startsWith('format ascii')) isAscii = true;
    else if (line.startsWith('element vertex')) {
      vertexCount = Number(line.split(/\s+/)[2] ?? 0);
      inVertex = true;
    } else if (line.startsWith('element ')) inVertex = false;
    else if (inVertex && line.startsWith('property ')) {
      const parts = line.split(/\s+/);
      const type = parts[1] ?? 'float';
      props.push({ name: parts[2] ?? '', type, offset: rowStride, idx: props.length });
      rowStride += propByteSize(type);
    }
  }
  if (vertexCount <= 0 || props.length === 0) return null;

  const propByName = new Map(props.map((p) => [p.name, p]));
  const positions = new Float32Array(vertexCount * 3);
  const colors = new Float32Array(vertexCount * 3);
  const opacities = new Float32Array(vertexCount);
  const scales = new Float32Array(vertexCount * 3);
  const quats = new Float32Array(vertexCount * 4);
  const asciiLines = isAscii ? decoder.decode(bytes.subarray(headerEnd)).split(/\r?\n/) : [];
  const view = new DataView(buffer);

  for (let i = 0; i < vertexCount; i++) {
    const cols = isAscii ? (asciiLines[i] ?? '').trim().split(/\s+/) : [];
    const rs = headerEnd + i * rowStride;
    const g = (name: string, fb: number): number => {
      const p = propByName.get(name);
      if (!p) return fb;
      if (isAscii) {
        const v = Number(cols[p.idx]);
        return Number.isFinite(v) ? v : fb;
      }
      return readProp(view, rs + p.offset, p.type);
    };
    positions[i * 3] = g('x', 0);
    positions[i * 3 + 1] = g('y', 0);
    positions[i * 3 + 2] = g('z', 0);
    colors[i * 3] = THREE.MathUtils.clamp(0.5 + SH_C0 * g('f_dc_0', 0), 0, 1);
    colors[i * 3 + 1] = THREE.MathUtils.clamp(0.5 + SH_C0 * g('f_dc_1', 0), 0, 1);
    colors[i * 3 + 2] = THREE.MathUtils.clamp(0.5 + SH_C0 * g('f_dc_2', 0), 0, 1);
    opacities[i] = sigmoid(g('opacity', 1.5));
    scales[i * 3] = THREE.MathUtils.clamp(Math.exp(g('scale_0', -5.2)), 0.001, 0.25);
    scales[i * 3 + 1] = THREE.MathUtils.clamp(Math.exp(g('scale_1', -5.2)), 0.001, 0.25);
    scales[i * 3 + 2] = THREE.MathUtils.clamp(Math.exp(g('scale_2', -5.2)), 0.001, 0.25);
    const qw = g('rot_0', 1), qx = g('rot_1', 0), qy = g('rot_2', 0), qz = g('rot_3', 0);
    const invLen = 1 / Math.max(1e-6, Math.hypot(qw, qx, qy, qz));
    quats[i * 4] = qx * invLen;
    quats[i * 4 + 1] = qy * invLen;
    quats[i * 4 + 2] = qz * invLen;
    quats[i * 4 + 3] = qw * invLen;
  }
  return { count: vertexCount, positions, colors, opacities, scales, quats };
}

const VERT_SHADER = /* glsl */ `
precision highp float;
attribute vec3 aSplatPos;
attribute vec3 aSplatColor;
attribute float aSplatOpacity;
attribute vec3 aSplatScale;
attribute vec4 aSplatQuat;

uniform vec2 uViewport;
uniform float uFocal;

varying vec3 vColor;
varying float vAlpha;
varying vec2 vUvQuad;

vec3 quatRotate(vec4 q, vec3 v) {
  vec3 t = 2.0 * cross(q.xyz, v);
  return v + q.w * t + cross(q.xyz, t);
}

void main() {
  vec4 mvPos = modelViewMatrix * vec4(aSplatPos, 1.0);
  if (mvPos.z > -0.08) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }

  vec3 axisX = normalize(quatRotate(aSplatQuat, vec3(1.0, 0.0, 0.0)));
  vec3 viewAxisX = mat3(modelViewMatrix) * axisX;
  float projFactor = uFocal / max(0.1, -mvPos.z);
  float rMajor = clamp(aSplatScale.x * projFactor * 0.92, 1.1, 7.5);
  float rMinor = clamp(aSplatScale.y * projFactor * 0.92, 1.1, 7.5);

  vec2 dir2 = normalize(viewAxisX.xy + vec2(1e-5, 0.0));
  vec2 perp2 = vec2(-dir2.y, dir2.x);
  vec2 corner = position.xy * 2.0;
  vec2 offsetPx = dir2 * corner.x * rMajor + perp2 * corner.y * rMinor;

  vec4 clip = projectionMatrix * mvPos;
  clip.xy += (offsetPx / max(vec2(1.0), uViewport)) * clip.w * 2.0;
  gl_Position = clip;
  vUvQuad = corner;
  vColor = aSplatColor;
  vAlpha = aSplatOpacity;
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
  private lastCamDir = new THREE.Vector3(0, 0, -1);
  private frameCounter = 0;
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
    this.depthKeys = new Uint16Array(parsed.count);
    this.sortIndices = new Int32Array(parsed.count);

    const geo = new THREE.InstancedBufferGeometry();
    geo.setIndex(new THREE.BufferAttribute(new Uint16Array([0, 2, 1, 2, 3, 1]), 1));
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, -0.5, 0]), 3));
    geo.instanceCount = parsed.count;

    const mkAttr = (src: Float32Array, stride: number, name: string): void => {
      const attr = new THREE.InstancedBufferAttribute(src.slice(), stride);
      geo.setAttribute(name, attr);
      this.sortedAttrs.push({ src, attr, stride });
    };
    mkAttr(parsed.positions, 3, 'aSplatPos');
    mkAttr(parsed.colors, 3, 'aSplatColor');
    mkAttr(parsed.opacities, 1, 'aSplatOpacity');
    mkAttr(parsed.scales, 3, 'aSplatScale');
    mkAttr(parsed.quats, 4, 'aSplatQuat');
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 2.5);

    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT_SHADER,
      fragmentShader: FRAG_SHADER,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      uniforms: {
        uViewport: { value: new THREE.Vector2(1280, 720) },
        uFocal: { value: 650 },
      },
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.name = 'fleur_3dgs_splats';
    this.mesh.frustumCulled = false;
    this.group.add(this.mesh);
  }

  public updateFromDriver(camera: THREE.PerspectiveCamera, viewportW: number, viewportH: number): void {
    if (!this.mesh || !this.rawData || !this.depthKeys || !this.sortIndices) return;
    const u = this.mesh.material.uniforms;
    (u.uViewport!.value as THREE.Vector2).set(viewportW, viewportH);
    u.uFocal!.value = (viewportH * 0.5) / Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));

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
    let minD = Infinity;
    let maxD = -Infinity;
    for (let i = 0; i < this.splatCount; i++) {
      this.tmpView.set(pos[i * 3]! - this.tmpCamLocal.x, pos[i * 3 + 1]! - this.tmpCamLocal.y, pos[i * 3 + 2]! - this.tmpCamLocal.z);
      const d = this.tmpView.dot(this.tmpDirLocal);
      if (d < minD) minD = d;
      if (d > maxD) maxD = d;
    }
    const invRange = (SORT_BUCKETS - 1) / Math.max(1e-4, maxD - minD);
    for (let i = 0; i < this.splatCount; i++) {
      this.tmpView.set(pos[i * 3]! - this.tmpCamLocal.x, pos[i * 3 + 1]! - this.tmpCamLocal.y, pos[i * 3 + 2]! - this.tmpCamLocal.z);
      const bucketIdx = Math.max(0, Math.min(SORT_BUCKETS - 1, Math.floor((maxD - this.tmpView.dot(this.tmpDirLocal)) * invRange)));
      this.depthKeys[i] = bucketIdx;
      this.bucketCounts[bucketIdx] = (this.bucketCounts[bucketIdx] ?? 0) + 1;
    }
    let acc = 0;
    for (let b = 0; b < SORT_BUCKETS; b++) {
      this.bucketOffsets[b] = acc;
      acc += this.bucketCounts[b]!;
    }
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
    this.rawData = null;
    this.sortedAttrs = [];
    this.depthKeys = null;
    this.sortIndices = null;
    this.splatCount = 0;
  }
}
