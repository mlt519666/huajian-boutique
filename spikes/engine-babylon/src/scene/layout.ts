export type Vec3Tuple = [number, number, number];

export interface FixturePlacement {
  id: string;
  zone: string;
  file: string;
  position: Vec3Tuple;
  rotationYDeg: number;
  scale: number;
  enabledInBakeoff: boolean;
}

export interface CharacterPlacement {
  id: string;
  slotRole: string;
  file: string;
  position: Vec3Tuple;
  rotationYDeg: number;
  lookAtTarget: Vec3Tuple;
}

export interface GarmentPlacement {
  id: string;
  file: string;
  position: Vec3Tuple;
  rotationYDeg: number;
  scale: number;
}

/**
 * Resolves `/assets-bench/` relative to the server origin so both
 * `/spikes/engine-babylon/dist/index.html` and Vite dev server work seamlessly.
 */
export function resolveBenchAssetUrl(relPath: string): string {
  const clean = relPath.replace(/^\/+/, '');
  return `/assets-bench/${clean}`;
}

export const SHELL_ASSET = {
  id: 'shell_fleur_1f',
  file: 'arch/fleur_main_shell_v3.glb',
  position: [0.0, 0.0, 0.0] as Vec3Tuple,
  rotationYDeg: 0,
  scale: 1,
};

/**
 * Exact enabled 1F fixtures mirrored from `studio/benchmarks/layout-f1-bench.json` (v1.0.0).
 * Duplicate guards (`fx_counter_duplicate_guard`, `fx_chandelier_duplicate_guard`) and
 * `fx_facade_exterior` stay excluded (`enabledInBakeoff: false`) per FB-09.
 */
export const ENABLED_FIXTURES: FixturePlacement[] = [
  {
    id: 'fx_jute_rug_center',
    zone: '2_center_island_focal',
    file: 'fixtures/prop_jute_rug.glb',
    position: [0.03, 0.0, -0.53],
    rotationYDeg: 0,
    scale: 1,
    enabledInBakeoff: true,
  },
  {
    id: 'fx_arch_rack_powerwall',
    zone: '3_north_power_wall',
    file: 'fixtures/prop_arch_rack.glb',
    position: [0.0, 0.0, -4.55],
    rotationYDeg: 0,
    scale: 1,
    enabledInBakeoff: true,
  },
  {
    id: 'fx_arch_cabinet_ne',
    zone: '4_north_east_cabinet',
    file: 'fixtures/prop_arch_cabinet.glb',
    position: [2.5, 0.0, -4.75],
    rotationYDeg: 0,
    scale: 1,
    enabledInBakeoff: true,
  },
  {
    id: 'fx_atelier_design_table_placeholder',
    zone: '5_sunlit_atelier_desk',
    file: 'fixtures/prop_island.glb',
    position: [3.95, 0.0, 0.0],
    rotationYDeg: -90,
    scale: 1,
    enabledInBakeoff: true,
  },
  {
    id: 'fx_double_rack_front_right',
    zone: '6_front_right_rack',
    file: 'fixtures/prop_double_rack.glb',
    position: [3.85, 0.0, 2.85],
    rotationYDeg: -18,
    scale: 1,
    enabledInBakeoff: true,
  },
  {
    id: 'fx_jewelry_case_front_left',
    zone: '7_front_left_jewelry',
    file: 'fixtures/prop_jewelry_case.glb',
    position: [-4.85, 0.0, 1.9],
    rotationYDeg: 90,
    scale: 1,
    enabledInBakeoff: true,
  },
  {
    id: 'fx_bench_lounge',
    zone: '8_lounge_bench',
    file: 'fixtures/prop_bench.glb',
    position: [-2.65, 0.0, 1.5],
    rotationYDeg: 90,
    scale: 1,
    enabledInBakeoff: true,
  },
  {
    id: 'fx_fitting_room_vip',
    zone: '10_vip_fitting_room',
    file: 'fixtures/prop_fitting_room.glb',
    position: [5.1, 0.0, -4.5],
    rotationYDeg: -90,
    scale: 1,
    enabledInBakeoff: true,
  },
];

/**
 * Primary Phase 2 characters backed by actual files present in `/assets-bench/characters/`.
 * Left PK slot = `hero_legacy_smoothed.glb`, Right PK slot = `sophia_formal.glb`,
 * Cashier/supporting slot = `mei_casual.glb`.
 */
export const HERO_CHARACTERS: CharacterPlacement[] = [
  {
    id: 'hero_legacy_smoothed',
    slotRole: 'hero_legacy_smoothed',
    file: 'characters/hero_legacy_smoothed.glb',
    position: [-0.85, 0.0, 0.95],
    rotationYDeg: 12,
    lookAtTarget: [0.0, 1.5, 4.4],
  },
  {
    id: 'sophia_formal',
    slotRole: 'hero_github_pk',
    file: 'characters/sophia_formal.glb',
    position: [0.95, 0.0, 0.95],
    rotationYDeg: -12,
    lookAtTarget: [0.0, 1.5, 4.4],
  },
  {
    id: 'mei_casual',
    slotRole: 'clerk',
    file: 'characters/mei_casual.glb',
    position: [-3.9, 0.0, -4.65],
    rotationYDeg: 0,
    lookAtTarget: [-2.8, 1.45, -1.8],
  },
];

/** Extra crowd slots for `setCrowdCount()` using instanced clones of loaded character containers. */
export const CROWD_SLOT_OFFSETS: Array<{ position: Vec3Tuple; rotationYDeg: number }> = [
  { position: [0.55, 0.0, -3.25], rotationYDeg: 180 },
  { position: [2.75, 0.0, 0.35], rotationYDeg: 98 },
  { position: [-4.35, 0.0, -1.72], rotationYDeg: -90 },
  { position: [2.2, 0.0, 2.25], rotationYDeg: 72 },
  { position: [-3.75, 0.0, 1.75], rotationYDeg: -80 },
  { position: [1.65, 0.0, -2.55], rotationYDeg: 155 },
  { position: [-1.8, 0.0, -2.1], rotationYDeg: 35 },
  { position: [4.25, 0.0, -2.4], rotationYDeg: -120 },
  { position: [0.15, 0.0, -2.65], rotationYDeg: 180 },
  { position: [-2.9, 0.0, -0.35], rotationYDeg: 75 },
  { position: [3.05, 0.0, 1.5], rotationYDeg: -40 },
];

export const SHARED_ANIMATION_FILES = {
  idle: 'animations/idle.glb',
  walk_female: 'animations/walk_female.glb',
  talk: 'animations/talk.glb',
} as const;

/** Phase 3 garment display prototypes placed cleanly on existing racks / island. */
export const GARMENT_PLACEMENTS: GarmentPlacement[] = [
  {
    id: 'garment_cat_shirt',
    file: 'garments/cat_shirt.glb',
    position: [-0.32, 1.18, -4.55],
    rotationYDeg: 0,
    scale: 1,
  },
  {
    id: 'garment_cat_coat',
    file: 'garments/cat_coat.glb',
    position: [0.32, 1.16, -4.55],
    rotationYDeg: 0,
    scale: 1,
  },
  {
    id: 'garment_cat_bag',
    file: 'garments/cat_bag.glb',
    position: [0.03, 0.92, -0.53],
    rotationYDeg: 22,
    scale: 1,
  },
];
