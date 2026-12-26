export {
  AssetBudgetManager,
  BYTES_PER_MIB,
  CINEMA_VRAM_RECOMMENDED_MIB,
  MOBILE_VRAM_HARD_LIMIT_MIB,
  MOBILE_VRAM_SOFT_LIMIT_MIB,
  disposeObjectSubtree,
  estimateObjectVramBytes,
  type AssetBudgetOptions,
  type BudgetReport,
  type DisposableAsset,
  type QualityProfile,
} from './assetBudget';

export {
  createFleurRenderer,
  detectDefaultQuality,
  getDprCapForQuality,
  getShadowSizeForQuality,
  type EngineRenderStats,
  type FleurRendererHandle,
  type FleurRendererOptions,
  type WebGLMemoryInfo,
} from './renderer';

export {
  createContactShadowMesh,
  createContactShadowTexture,
  setupFleurLighting,
  type FleurLightingRig,
  type LightingPreset,
} from './lights';

export {
  createFleurSceneShell,
  type CreateSceneShellOptions,
  type FleurLayoutData,
  type FleurSceneShellHandle,
  type LayoutFixtureEntry,
  type PrintApplyOptions,
} from './sceneShell';
