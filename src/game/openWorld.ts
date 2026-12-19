import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  FoliageAssetRegistry,
  getFoliageSlotConfig,
  type FoliageSlot,
  type FoliageSlotStatus,
  type NormalizedFoliageAsset,
} from './foliageAssets';
import type { TexturePack } from './textures';
import type { RegionId } from './types';

// =========================================================================
// CONTINUOUS 70 × 40 SQ MI OPEN-WORLD CONTINENT OF GRIDD
// Zero portals — true multi-octave heightmap terrain, winding cosmic rivers,
// physical stone/rope/aqueduct bridges, and 2-LOD chunked streaming for 60 FPS.
// =========================================================================

export const CONTINENT_MILES_W = 70;
export const CONTINENT_MILES_H = 40;
export const UNITS_PER_MILE = 14;
export const CONTINENT_HALF_W = (CONTINENT_MILES_W * UNITS_PER_MILE) / 2; // 490u
export const CONTINENT_HALF_H = (CONTINENT_MILES_H * UNITS_PER_MILE) / 2; // 280u
export const CHUNK_SIZE = 64;
export const RIVER_WATER_Y = -0.68;

// 100km Frontier Corridor extending eastward beyond Forgotten Halls (426, -222)
export const FRONTIER_START_X = 426;
export const FRONTIER_END_X = 1326; // 900 world units = 100.0 km (9u/km)
export const FRONTIER_UNITS_PER_KM = 9.0;
export const FRONTIER_MAX_X = 1406;
export const FRONTIER_MIN_Z = -326;
export const FRONTIER_MAX_Z = -124;

export function isInsideFrontierCorridor(x: number, z: number): boolean {
  return x >= FRONTIER_START_X - 8 && z >= FRONTIER_MIN_Z - 14 && z <= FRONTIER_MAX_Z + 14;
}

export interface RegionAnchor {
  id: RegionId;
  x: number;
  z: number;
  radius: number;
  flatRadius: number;
  targetElevation: number;
  biome:
    | 'forest'
    | 'village'
    | 'catacombs'
    | 'river'
    | 'highlands'
    | 'castle'
    | 'astral'
    | 'observatory'
    | 'ashen'
    | 'lunar'
    | 'solar'
    | 'void';
}

/**
 * Geographic layout of Gridd across the 70 × 40 sq mi continuous continent.
 * Every region is physically reachable on foot via winding roads, mountain passes,
 * stone bridges, wooden rope bridges, and ruined celestial aqueducts.
 */
export const CONTINENT_REGIONS: RegionAnchor[] = [
  // Act I Heartlands (West-Central)
  { id: 'whispering_woods', x: 0, z: 0, radius: 58, flatRadius: 15, targetElevation: 0.6, biome: 'forest' },
  { id: 'hermit_watchtower', x: 56, z: -10, radius: 34, flatRadius: 12, targetElevation: 3.4, biome: 'forest' },
  { id: 'hollowbrook_village', x: -64, z: 12, radius: 42, flatRadius: 23, targetElevation: 1.4, biome: 'village' },
  { id: 'rootbound_catacombs', x: -24, z: -76, radius: 42, flatRadius: 20, targetElevation: -1.8, biome: 'catacombs' },

  // Act II Rivers, Highlands & Citadel
  { id: 'mistveil_rivers', x: 112, z: 14, radius: 52, flatRadius: 12, targetElevation: 0.4, biome: 'river' },
  { id: 'thornwatch_highlands', x: 52, z: -116, radius: 66, flatRadius: 18, targetElevation: 7.2, biome: 'highlands' },
  { id: 'castle_hollow_kings', x: -136, z: -108, radius: 56, flatRadius: 24, targetElevation: 8.6, biome: 'castle' },

  // Act III Cosmic East & Ancient Sanctuaries
  { id: 'astral_grasslands', x: 222, z: -22, radius: 74, flatRadius: 20, targetElevation: 2.8, biome: 'astral' },
  { id: 'forgotten_observatory', x: 204, z: 108, radius: 54, flatRadius: 22, targetElevation: 6.4, biome: 'observatory' },
  { id: 'dim_forgotten_village', x: 162, z: -116, radius: 44, flatRadius: 18, targetElevation: 4.5, biome: 'village' },
  { id: 'dim_upside_down', x: -148, z: 112, radius: 48, flatRadius: 18, targetElevation: 3.6, biome: 'castle' },
  { id: 'dim_endless_cathedral', x: 24, z: 132, radius: 52, flatRadius: 20, targetElevation: 2.2, biome: 'observatory' },

  // Act IV Outer Frontier
  { id: 'ashen_horizon', x: -214, z: 16, radius: 76, flatRadius: 24, targetElevation: 3.2, biome: 'ashen' },
  { id: 'moons_kingdom', x: -22, z: -206, radius: 66, flatRadius: 22, targetElevation: 1.8, biome: 'lunar' },
  { id: 'sunken_heaven', x: 326, z: 36, radius: 66, flatRadius: 22, targetElevation: 4.0, biome: 'solar' },
  { id: 'the_eye_beyond', x: 196, z: -202, radius: 64, flatRadius: 24, targetElevation: 9.2, biome: 'void' },

  // Act V: 100km Frontier Beyond the Forgotten Halls (426 -> 1326, z ≈ -222)
  { id: 'sunken_mist_grove', x: 552, z: -214, radius: 74, flatRadius: 22, targetElevation: 0.4, biome: 'river' },
  { id: 'whispering_crypts', x: 732, z: -236, radius: 78, flatRadius: 24, targetElevation: 2.2, biome: 'catacombs' },
  { id: 'obsidian_caldera', x: 930, z: -208, radius: 80, flatRadius: 24, targetElevation: 3.8, biome: 'ashen' },
  { id: 'astral_spire', x: 1128, z: -242, radius: 78, flatRadius: 24, targetElevation: 11.4, biome: 'astral' },
  { id: 'temple_first_dream', x: 1326, z: -222, radius: 82, flatRadius: 28, targetElevation: 5.2, biome: 'lunar' },
];

export function getRegionAnchor(id: RegionId): RegionAnchor {
  return CONTINENT_REGIONS.find((r) => r.id === id) ?? CONTINENT_REGIONS[0];
}

// =========================================================================
// WINDING COSMIC RIVERS (Dividing key regions while leaving overland routes)
// =========================================================================

/** North–South Mistveil Cosmic River centerline X(z) */
export function river1CenterX(z: number): number {
  return 94 + Math.sin(z * 0.017) * 22 + Math.cos(z * 0.0075) * 12;
}

/** East–West Northern Astral Rift River centerline Z(x) */
export function river2CenterZ(x: number): number {
  return -162 + Math.sin(x * 0.014) * 18 + Math.cos(x * 0.006) * 9;
}

export const VOLCANO_CITADEL_CENTER = { x: 422, z: -44, baseY: 3.0, topY: 16.6, innerR: 11.4, outerR: 15.8 };

export interface AcidPoolZoneSpec {
  id: string;
  name: string;
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
  halfWidth: number;
  rimElevation: number;
  acidSurfaceY: number;
  platformCount: number;
  /** Optional: reveals extra ghostly parkour stepping stones when carrying or firing mist_rod.glb */
  hasHiddenMistPlatforms?: boolean;
  /** Optional: custom toxic mist / astral cloud tint */
  theme?: 'acid' | 'mist' | 'cloud';
}

/**
 * Corrupted groves & dimensional approaches where continuous trails fracture into
 * glowing toxic acid pools spanned by hovering corrupted cobblestone parkour platforms.
 */
export const CORRUPTED_ACID_ZONES: AcidPoolZoneSpec[] = [
  {
    id: 'corrupted_grove_catacombs',
    name: 'Corrupted Rootbound Mire',
    startX: -10,
    startZ: -33,
    endX: -17,
    endZ: -57,
    halfWidth: 10.2,
    rimElevation: 0.6,
    acidSurfaceY: -1.35,
    platformCount: 4,
  },
  {
    id: 'corrupted_dim_upside_down',
    name: 'Inverted Acid Trench',
    startX: -100,
    startZ: 68,
    endX: -124,
    endZ: 90,
    halfWidth: 10.5,
    rimElevation: 2.2,
    acidSurfaceY: 0.25,
    platformCount: 5,
  },
  {
    id: 'corrupted_dim_cathedral',
    name: 'Cathedral Bile Abyss',
    startX: 9,
    startZ: 61,
    endX: 17,
    endZ: 95,
    halfWidth: 10.5,
    rimElevation: 1.5,
    acidSurfaceY: -0.45,
    platformCount: 5,
  },
  {
    id: 'corrupted_dim_ashen_rift',
    name: 'Ashen Blight Fracture',
    startX: -138,
    startZ: 14,
    endX: -168,
    endZ: 15,
    halfWidth: 10.4,
    rimElevation: 2.4,
    acidSurfaceY: 0.45,
    platformCount: 5,
  },
  // Frontier 1: Sunken Mist Grove toxic swamp trench (Mist Rod reveals hidden stepping platforms!)
  {
    id: 'frontier_sunken_mist_trench',
    name: 'Sunken Mist Bog Crossing',
    startX: 526,
    startZ: -214,
    endX: 564,
    endZ: -214,
    halfWidth: 11.5,
    rimElevation: 0.85,
    acidSurfaceY: -1.1,
    platformCount: 5,
    hasHiddenMistPlatforms: true,
    theme: 'mist',
  },
  // Frontier 4: Astral Spire churning cloud abyss with floating corrupted cobblestone parkour
  {
    id: 'frontier_astral_spire_abyss',
    name: 'Skyward Cloud Abyss',
    startX: 1084,
    startZ: -236,
    endX: 1122,
    endZ: -242,
    halfWidth: 12.2,
    rimElevation: 11.2,
    acidSurfaceY: 7.4,
    platformCount: 6,
    hasHiddenMistPlatforms: true,
    theme: 'cloud',
  },
];

function distToSegment(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): { dist: number; t: number } {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = Math.max(1e-5, abx * abx + abz * abz);
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq));
  return {
    dist: Math.hypot(px - (ax + abx * t), pz - (az + abz * t)),
    t,
  };
}

export function getAcidPoolZoneAt(x: number, z: number, margin = 0): AcidPoolZoneSpec | null {
  for (let i = 0; i < CORRUPTED_ACID_ZONES.length; i++) {
    const zone = CORRUPTED_ACID_ZONES[i];
    const { dist } = distToSegment(x, z, zone.startX, zone.startZ, zone.endX, zone.endZ);
    if (dist <= zone.halfWidth + margin) {
      return zone;
    }
  }
  return null;
}

export function isInsideAcidPoolZone(x: number, z: number, margin = 0): boolean {
  return getAcidPoolZoneAt(x, z, margin) !== null;
}

/** Returns signed distance from nearest river edge (< 0 means inside river channel) */
export function getCosmicRiverInfo(x: number, z: number): { inChannel: boolean; depthFactor: number; bankFactor: number } {
  // River 1 flows N-S across the whole eastern-central belt
  const d1 = Math.abs(x - river1CenterX(z));
  const w1 = 10.5 + Math.sin(z * 0.025) * 2.2;

  // River 2 flows E-W across the northern frontier (leaves western & far-eastern overland passes)
  const r2Active = x > -175 && x < 265;
  const d2 = r2Active ? Math.abs(z - river2CenterZ(x)) : 999;
  const w2 = 10.0 + Math.cos(x * 0.022) * 2.0;

  // Long Stretch Dam River 1 (around x = 308, z = -78..24)
  const dam1Active = z > -78 && z < 24;
  const d3 = dam1Active ? Math.abs(x - (308 + Math.sin(z * 0.04) * 4.5)) : 999;
  const w3 = 8.4;

  // Long Stretch Dam River 2 (around x = 368, z = -88..18)
  const dam2Active = z > -88 && z < 18;
  const d4 = dam2Active ? Math.abs(x - (368 + Math.cos(z * 0.035) * 4.2)) : 999;
  const w4 = 8.4;

  // Moonlit Realms Dark River (around z = -202, x = 372..468)
  const moonRiverActive = x > 372 && x < 468;
  const d5 = moonRiverActive ? Math.abs(z - (-202 + Math.sin(x * 0.05) * 3.8)) : 999;
  const w5 = 8.8;

  const norm1 = d1 / w1;
  const norm2 = d2 / w2;
  const norm3 = d3 / w3;
  const norm4 = d4 / w4;
  const norm5 = d5 / w5;
  const minNorm = Math.min(norm1, norm2, norm3, norm4, norm5);

  if (minNorm < 1.0) {
    // Smooth riverbed trough (1 at center -> 0 at edge)
    const t = 1 - minNorm;
    return { inChannel: true, depthFactor: t * t * (3 - 2 * t), bankFactor: 0 };
  }
  if (minNorm < 1.75) {
    const bt = 1 - (minNorm - 1.0) / 0.75;
    return { inChannel: false, depthFactor: 0, bankFactor: bt * bt };
  }
  return { inChannel: false, depthFactor: 0, bankFactor: 0 };
}

// =========================================================================
// PHYSICAL BRIDGES SPANNING COSMIC RIVERS (Stone, Wooden Rope, Aqueducts)
// =========================================================================

export type BridgeStyle = 'stone' | 'rope' | 'aqueduct';

export interface ContinentBridgeSpec {
  id: string;
  name: string;
  style: BridgeStyle;
  x: number;
  z: number;
  rotY: number; // 0 aligns span along local Z; Math.PI/2 aligns span along local X
  length: number;
  width: number;
  deckBaseY: number;
  archHeight: number;
}

export const CONTINENT_BRIDGES: ContinentBridgeSpec[] = [
  {
    id: 'bridge_mistveil_stone',
    name: 'Mistveil Grand Stone Bridge',
    style: 'stone',
    x: river1CenterX(6),
    z: 6,
    rotY: Math.PI / 2,
    length: 34,
    width: 6.8,
    deckBaseY: 0.75,
    archHeight: 1.65,
  },
  {
    id: 'bridge_highland_rope',
    name: 'Thornwatch Rope Suspension Bridge',
    style: 'rope',
    x: river1CenterX(-98),
    z: -98,
    rotY: Math.PI / 2,
    length: 34,
    width: 5.2,
    deckBaseY: 4.2,
    archHeight: -0.75, // natural rope sag!
  },
  {
    id: 'bridge_observatory_rope',
    name: 'Southern Mist Rope Bridge',
    style: 'rope',
    x: river1CenterX(96),
    z: 96,
    rotY: Math.PI / 2,
    length: 34,
    width: 5.2,
    deckBaseY: 1.4,
    archHeight: -0.65,
  },
  {
    id: 'bridge_moon_stone',
    name: 'Moonlit Arch Bridge',
    style: 'stone',
    x: -20,
    z: river2CenterZ(-20),
    rotY: 0,
    length: 34,
    width: 6.8,
    deckBaseY: 1.4,
    archHeight: 1.8,
  },
  {
    id: 'bridge_hollow_kings_aqueduct',
    name: 'Hollow Kings Ruined Aqueduct',
    style: 'aqueduct',
    x: -118,
    z: river2CenterZ(-118),
    rotY: 0,
    length: 36,
    width: 6.4,
    deckBaseY: 4.8,
    archHeight: 1.1,
  },
  {
    id: 'bridge_eye_aqueduct',
    name: 'Celestial Summit Aqueduct',
    style: 'aqueduct',
    x: 190,
    z: river2CenterZ(190),
    rotY: 0,
    length: 36,
    width: 6.4,
    deckBaseY: 5.6,
    archHeight: 1.25,
  },
  {
    id: 'bridge_long_stretch_dam_1',
    name: 'Starbloom Timber Dam',
    style: 'stone',
    x: 308 + Math.sin(-32 * 0.04) * 4.5,
    z: -32,
    rotY: Math.PI / 2,
    length: 28,
    width: 5.8,
    deckBaseY: 2.35,
    archHeight: 0.45,
  },
  {
    id: 'bridge_long_stretch_dam_2',
    name: 'Duskwood Stone Dam',
    style: 'stone',
    x: 368 + Math.cos(-38 * 0.035) * 4.2,
    z: -38,
    rotY: Math.PI / 2,
    length: 28,
    width: 5.8,
    deckBaseY: 2.55,
    archHeight: 0.45,
  },
  {
    id: 'bridge_forgotten_halls_gothic',
    name: 'Forgotten Halls Gothic Bridge',
    style: 'stone',
    x: 422,
    z: -202 + Math.sin(422 * 0.05) * 3.8,
    rotY: 0,
    length: 30,
    width: 6.2,
    deckBaseY: 3.1,
    archHeight: 1.35,
  },
];

// =========================================================================
// MULTI-OCTAVE HEIGHTMAP ENGINE
// =========================================================================

function hash2(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function noise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm(x: number, z: number): number {
  return (
    noise2D(x, z) * 0.52 +
    noise2D(x * 2.07 + 13.1, z * 2.07 - 7.4) * 0.28 +
    noise2D(x * 4.19 - 5.3, z * 4.19 + 11.8) * 0.14 +
    noise2D(x * 8.3 + 2.9, z * 8.3 - 19.2) * 0.06
  );
}

function ridgeNoise(x: number, z: number): number {
  const n = noise2D(x, z) * 2 - 1;
  const r = 1 - Math.abs(n);
  return r * r;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

// Clear, connected road & trail network across the entire continent + multi-tier village ramps
export const ROAD_SEGMENTS: [number, number, number, number][] = [
  // Act I Heartlands & Hollowbrook Multi-Tier Village Roads
  [-64, 12, 0, 0], // Hollowbrook Lower Plaza <-> Whispering Woods Start
  [-64, 12, -85, -4], // Hollowbrook Lower Plaza -> West Cliff Ledge Ramp
  [-85, -4, -64, -24], // West Cliff Ledge -> Upper Chief's Terrace
  [-64, 12, -43, -6], // Hollowbrook Lower Plaza -> East Cliff Ledge Ramp
  [-43, -6, -64, -24], // East Cliff Ledge -> Upper Chief's Terrace
  [-64, 12, -64, 34], // Hollowbrook South Gate Approach
  [0, 0, 56, -10], // Woods <-> Watchtower
  [56, -10, river1CenterX(6), 6], // Watchtower <-> Mistveil Stone Bridge
  [river1CenterX(6), 6, 222, -22], // Mistveil Bridge <-> Astral Grasslands Cosmic Village
  [222, -22, 222, -44], // Cosmic Village Lower <-> Upper Starlit Terrace
  [0, 0, -24, -76], // Woods <-> Rootbound Catacombs
  [56, -10, 52, -116], // Watchtower <-> Thornwatch Highlands
  [52, -116, river1CenterX(-98), -98], // Highlands <-> Rope Bridge
  [river1CenterX(-98), -98, 162, -116], // Rope Bridge <-> Forgotten Village
  [52, -116, -136, -108], // Highlands <-> Hollow Kings Castle
  [-64, 12, -214, 16], // Hollowbrook <-> Ashen Horizon
  [-64, 34, -148, 112], // Hollowbrook South -> Upside-Down Kingdom
  [0, 0, 24, 132], // Woods South -> Endless Cathedral
  [24, 132, river1CenterX(96), 96], // Endless Cathedral -> Southern Rope Bridge
  [river1CenterX(96), 96, 204, 108], // Southern Rope Bridge -> Forgotten Observatory
  [222, -22, 204, 108], // Astral <-> Observatory
  [222, -22, 326, 36], // Astral <-> Sunken Heaven
  [-24, -76, -20, river2CenterZ(-20)], // Catacombs <-> Moonlit Arch Bridge
  [-20, river2CenterZ(-20), -22, -206], // Moonlit Arch Bridge <-> Moon's Kingdom
  [-136, -108, -118, river2CenterZ(-118)], // Hollow Kings <-> Ruined Aqueduct
  [52, -116, 190, river2CenterZ(190)], // Highlands <-> Summit Aqueduct
  [190, river2CenterZ(190), 196, -202], // Summit Aqueduct <-> Eye Beyond
  // Addition #1: Forest Wizard Shack & Northern Icy Caves -> Great Frozen Tomb
  [56, -10, 34, -64], // Watchtower -> Forest Wizard Glade
  [34, -64, 52, -116], // Forest Wizard Glade -> Highlands
  [52, -116, 94, -158], // Highlands -> Northern Ice Cave Approach
  [94, -158, 118, -182], // Ice Cave Tunnel -> Great Frozen Tomb
  // Addition #2 & #3: Astral Grasslands -> The Long Stretch -> Villages & Dams -> Volcano Citadel
  [222, -22, 278, -18], // Astral Grasslands -> Starbloom Hamlet
  [278, -18, 308, -32], // Starbloom -> Dam #1
  [308, -32, 342, -48], // Dam #1 -> Duskwood Crossing
  [342, -48, 368, -38], // Duskwood Crossing -> Dam #2
  [368, -38, 388, -44], // Dam #2 -> Volcano Approach
  [388, -44, 408, -44], // Volcano Approach -> Spiral Staircase Entrance
  // Addition #4: Volcano North Pass -> Moonlit Realms Waterfall -> Cabin -> Stone Bridge -> Forgotten Halls
  [388, -44, 398, -110], // Volcano Foothill North -> Mountain Pass
  [398, -110, 402, -166], // Mountain Pass -> Moonlit Waterfall Basin
  [402, -166, 416, -188], // Waterfall Basin -> Misty Lantern Arch
  [416, -188, 422, -202], // Misty Arch -> Gothic Stone Bridge
  [422, -202, 426, -222], // Gothic Bridge -> Forgotten Halls Grand Castle
  // Act V: 100km Frontier Trails beyond the Forgotten Halls
  [426, -222, 492, -218], // Forgotten Halls -> Frontier Gate
  [492, -218, 552, -214], // Frontier Gate -> Sunken Mist Grove
  [552, -214, 640, -226], // Sunken Mist Grove -> Bone-White Causeway
  [640, -226, 732, -236], // Causeway -> Whispering Crypts & Shadow Hollow
  [732, -236, 832, -220], // Shadow Hollow -> Ashfall Wastes
  [832, -220, 930, -208], // Ashfall Wastes -> Obsidian Caldera & Forge Temple
  [930, -208, 1028, -224], // Caldera -> Skyward Ascent Ridge
  [1028, -224, 1128, -242], // Ascent Ridge -> Astral Spire & Skyward Ruins
  [1128, -242, 1228, -232], // Astral Spire -> Dreamlight Promenade
  [1228, -232, 1326, -222], // Promenade -> Temple of the First Dream (100 km)
];

export function getRoadWeight(x: number, z: number): number {
  let minDist = 999;
  for (let i = 0; i < ROAD_SEGMENTS.length; i++) {
    const [ax, az, bx, bz] = ROAD_SEGMENTS[i];
    const abx = bx - ax;
    const abz = bz - az;
    const lenSq = abx * abx + abz * abz;
    const len = Math.sqrt(Math.max(1, lenSq));
    const t = Math.max(0, Math.min(1, ((x - ax) * abx + (z - az) * abz) / Math.max(1, lenSq)));
    // Gentle organic sinusoidal trail winding (pinned at endpoints so junctions meet cleanly!)
    const windAmp = Math.min(4.2, len * 0.055) * Math.sin(t * Math.PI);
    const windPhase = Math.sin(t * Math.PI * 2.0 + i * 1.7) * windAmp;
    const nx = -abz / len;
    const nz = abx / len;
    const px = ax + abx * t + nx * windPhase;
    const pz = az + abz * t + nz * windPhase;
    const d = Math.hypot(x - px, z - pz);
    if (d < minDist) minDist = d;
  }
  return 1 - smoothstep(2.4, 6.2, minDist);
}

// Helper: smoothly grades a sloped walkable ramp between two (x, z, y) endpoints
function blendSlopedRamp(
  h: number,
  x: number,
  z: number,
  ax: number,
  az: number,
  ay: number,
  bx: number,
  bz: number,
  by: number,
  halfWidth: number,
): number {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  const t = Math.max(0, Math.min(1, ((x - ax) * abx + (z - az) * abz) / Math.max(1, lenSq)));
  const px = ax + abx * t;
  const pz = az + abz * t;
  const d = Math.hypot(x - px, z - pz);
  if (d >= halfWidth * 1.9) return h;
  const w = 1 - smoothstep(halfWidth * 0.65, halfWidth * 1.9, d);
  const rampY = THREE.MathUtils.lerp(ay, by, t * t * (3 - 2 * t));
  return THREE.MathUtils.lerp(h, rampY, w * 0.92);
}

/**
 * Pure multi-octave procedural terrain height at any (x, z) across the 70 × 40 continent.
 * Combines rolling hills, deep valleys, towering northern mountain ridges, elevated castle plateaus,
 * multi-tiered cliffside villages, carved cosmic river channels, and flattened landmark plazas/roads.
 */
export function getContinentHeight(x: number, z: number): number {
  // Base continental rolling hills & valleys
  const macro = (fbm(x * 0.0085, z * 0.0085) - 0.45) * 11.5;
  const rolling = (fbm(x * 0.024 + 4.1, z * 0.024 - 6.3) - 0.5) * 4.4;
  const detail = (noise2D(x * 0.075, z * 0.075) - 0.5) * 0.82;

  // Towering mountain ridge belt along Northern Thornwatch Spine & outer continental rim
  const northMountainMask = smoothstep(-60, -145, z) * (0.65 + 0.55 * ridgeNoise(x * 0.014, z * 0.014));
  const mountainRidges =
    northMountainMask * (8.5 + ridgeNoise(x * 0.022 + 3.2, z * 0.022 - 1.7) * 14.5);

  // Protective mountain backdrop rising directly behind Hollowbrook Village (z < -30 around x=-64)
  const hbBackDist = Math.hypot((x + 64) * 0.65, z + 48);
  const hbMountain = (1 - smoothstep(14, 42, hbBackDist)) * (14.5 + ridgeNoise(x * 0.04, z * 0.04) * 7.0);

  // Outer coastal/continental cliff barrier near the edges of the 70 × 40 mile map
  // Opens cleanly eastward into the 100km Frontier Corridor beyond Forgotten Halls (x >= 426, z in [-326,-124])!
  const inFrontier = isInsideFrontierCorridor(x, z);
  const edgeXBase = smoothstep(CONTINENT_HALF_W - 46, CONTINENT_HALF_W + 18, Math.abs(x));
  const edgeX = x > 420 && inFrontier ? smoothstep(FRONTIER_MAX_X - 42, FRONTIER_MAX_X + 18, x) : edgeXBase;
  const edgeZBase = smoothstep(CONTINENT_HALF_H - 36, CONTINENT_HALF_H + 18, Math.abs(z));
  const edgeZ =
    x > 420 && z < -80
      ? Math.max(
          smoothstep(FRONTIER_MIN_Z + 22, FRONTIER_MIN_Z - 18, z),
          smoothstep(FRONTIER_MAX_Z - 22, FRONTIER_MAX_Z + 18, z),
        )
      : edgeZBase;
  const borderWall = Math.max(edgeX, edgeZ) * (18 + ridgeNoise(x * 0.03, z * 0.03) * 14);

  let h = 1.1 + macro + rolling + detail + mountainRidges + hbMountain + borderWall;

  // Smoothly terrace major landmark plazas (villages, keeps, temples, catacomb basin)
  for (let i = 0; i < CONTINENT_REGIONS.length; i++) {
    const r = CONTINENT_REGIONS[i];
    const d = Math.hypot(x - r.x, z - r.z);
    if (d < r.radius) {
      const blend = 1 - smoothstep(r.flatRadius, r.radius, d);
      h = THREE.MathUtils.lerp(h, r.targetElevation + detail * 0.28, blend * 0.88);
    }
  }

  // Multi-Elevation Hollowbrook Village Terraces (Ground Market, West/East Cliff Ledges, Upper Chief's Mountain Terrace!)
  const hbTerraces: [number, number, number, number, number][] = [
    [-64, 12, 20, 29, 1.4], // Tier 1: Lower Market & Commons
    [-85, -4, 9.5, 16.5, 5.0], // Tier 2W: West Cliff Ledge Cottages
    [-43, -6, 9.5, 16.5, 4.8], // Tier 2E: East Cliff Ledge Cottages
    [-64, -24, 11.5, 19.5, 8.6], // Tier 3: Upper Mountain-Slope Chief's Terrace
    // Cosmic Village Upper Starlit Elder Terrace
    [222, -44, 10.0, 17.5, 6.6],
    // Addition #1: Forest Wizard's Secluded Glade & Great Frozen Tomb
    [34, -64, 9.0, 16.5, 3.6],
    [118, -182, 22.0, 34.0, 7.6],
    // Addition #2: The Long Stretch Hamlets (Starbloom & Duskwood)
    [278, -18, 13.5, 22.5, 2.4],
    [342, -48, 13.5, 22.5, 2.6],
    // Addition #3: Volcano Citadel Approach & Volcanic Citadel Core Plateau
    [388, -44, 10.5, 19.0, 3.0],
    [422, -44, 11.4, 16.4, 16.6],
    // Addition #4: Moonlit Realms Waterfall Basin & Forgotten Halls Gothic Castle Plateau
    [402, -166, 12.0, 20.0, 3.4],
    [426, -222, 17.0, 27.0, 4.2],
  ];
  for (let i = 0; i < hbTerraces.length; i++) {
    const [tx, tz, flatR, outerR, elev] = hbTerraces[i];
    const d = Math.hypot(x - tx, z - tz);
    if (d < outerR) {
      const blend = 1 - smoothstep(flatR, outerR, d);
      h = THREE.MathUtils.lerp(h, elev + detail * 0.16, blend * 0.94);
    }
  }

  // Smooth walkable sloped ramps connecting Hollowbrook tiers & Cosmic Village upper terrace
  h = blendSlopedRamp(h, x, z, -73, 4, 1.4, -85, -4, 5.0, 4.2);
  h = blendSlopedRamp(h, x, z, -85, -4, 5.0, -72, -21, 8.6, 4.2);
  h = blendSlopedRamp(h, x, z, -55, 4, 1.4, -43, -6, 4.8, 4.2);
  h = blendSlopedRamp(h, x, z, -43, -6, 4.8, -56, -21, 8.6, 4.2);
  h = blendSlopedRamp(h, x, z, 222, -29, 2.8, 222, -42, 6.6, 4.5);

  // Smooth road grading (keeps trails gently sloped & cleanly walkable)
  const roadW = getRoadWeight(x, z);
  if (roadW > 0.01 && Math.hypot(x + 64, z + 4) > 36 && Math.hypot(x - 422, z + 44) > 22) {
    const smoothed = 1.1 + macro * 0.72 + mountainRidges * 0.45;
    h = THREE.MathUtils.lerp(h, smoothed, roadW * 0.34);
  }

  // Carve winding Cosmic River channels deep below water level (RIVER_WATER_Y = -0.68)
  const river = getCosmicRiverInfo(x, z);
  if (river.inChannel) {
    const bedY = -2.85;
    h = THREE.MathUtils.lerp(h, bedY, river.depthFactor);
  } else if (river.bankFactor > 0.01) {
    // Gently slope banks down to river edge
    h = THREE.MathUtils.lerp(h, Math.min(h, 0.95), river.bankFactor * 0.65);
  }

  // Smooth bridge approach ramps so bridge ends meet the riverbanks flush
  for (let i = 0; i < CONTINENT_BRIDGES.length; i++) {
    const b = CONTINENT_BRIDGES[i];
    const dx = x - b.x;
    const dz = z - b.z;
    const cosR = Math.cos(-b.rotY);
    const sinR = Math.sin(-b.rotY);
    const lx = dx * cosR - dz * sinR;
    const lz = dx * sinR + dz * cosR;
    const halfL = b.length * 0.5;
    if (Math.abs(lx) < b.width * 0.85 && Math.abs(lz) >= halfL - 3 && Math.abs(lz) <= halfL + 11) {
      const rampT = 1 - smoothstep(halfL - 1, halfL + 10, Math.abs(lz));
      h = THREE.MathUtils.lerp(h, b.deckBaseY - 0.15, rampT * 0.85);
    }
  }

  // Carve sunken toxic acid basins cleanly through corrupted groves & dimensional approaches
  for (let i = 0; i < CORRUPTED_ACID_ZONES.length; i++) {
    const zone = CORRUPTED_ACID_ZONES[i];
    const { dist } = distToSegment(x, z, zone.startX, zone.startZ, zone.endX, zone.endZ);
    const rimOuter = zone.halfWidth + 7.5;
    if (dist < rimOuter) {
      // Grade outer banks gently onto consistent rimElevation ledges at parkour start/end
      const rimMask = 1 - smoothstep(zone.halfWidth + 1.5, rimOuter, dist);
      h = THREE.MathUtils.lerp(h, zone.rimElevation, rimMask * 0.92);
      // Carve deep acid pit inside basin core so no solid land bridge remains
      if (dist < zone.halfWidth + 1.0) {
        const pitMask = 1 - smoothstep(zone.halfWidth - 2.4, zone.halfWidth + 1.0, dist);
        const pitFloor = zone.acidSurfaceY - 2.25;
        h = THREE.MathUtils.lerp(h, pitFloor, pitMask);
      }
    }
  }

  return h;
}

/**
 * Analytical walkable height for the Volcano Citadel's spiraling exterior staircase
 * wrapping clockwise (West -> South -> East -> North -> Upper Courtyard) around (422, -44).
 */
export function getVolcanoSpiralStairHeightAt(x: number, z: number): number | null {
  const dx = x - VOLCANO_CITADEL_CENTER.x;
  const dz = z - VOLCANO_CITADEL_CENTER.z;
  const r = Math.hypot(dx, dz);
  if (r < VOLCANO_CITADEL_CENTER.innerR - 0.4 || r > VOLCANO_CITADEL_CENTER.outerR + 0.5) {
    return null;
  }
  const rawAng = Math.atan2(dz, dx);
  const cwAngle = ((Math.PI - rawAng) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
  // 0 .. 1.85*PI wraps smoothly without vertical self-overlap; 1.85..2.0 is top landing/wall transition
  if (cwAngle > Math.PI * 1.92) return null;
  const t = THREE.MathUtils.clamp(cwAngle / (Math.PI * 1.85), 0, 1);
  return THREE.MathUtils.lerp(VOLCANO_CITADEL_CENTER.baseY, VOLCANO_CITADEL_CENTER.topY, t);
}

/**
 * Returns the bridge deck height if (x, z) is standing on any physical bridge span, or null otherwise.
 */
export function getBridgeDeckHeightAt(x: number, z: number): number | null {
  for (let i = 0; i < CONTINENT_BRIDGES.length; i++) {
    const b = CONTINENT_BRIDGES[i];
    const dx = x - b.x;
    const dz = z - b.z;
    const cosR = Math.cos(-b.rotY);
    const sinR = Math.sin(-b.rotY);
    const lx = dx * cosR - dz * sinR;
    const lz = dx * sinR + dz * cosR;
    const halfL = b.length * 0.5 + 1.2;
    const halfW = b.width * 0.52;
    if (Math.abs(lx) <= halfW && Math.abs(lz) <= halfL) {
      const u = Math.min(1, Math.abs(lz) / halfL);
      const arch = Math.cos(u * Math.PI * 0.5) * b.archHeight;
      return b.deckBaseY + arch;
    }
  }
  return getVolcanoSpiralStairHeightAt(x, z);
}

/**
 * Walkable elevation at (x, z): seamlessly elevates entities onto physical stone bridges,
 * wooden rope bridges, dams, the Volcano Citadel spiral stairs, and ruined aqueducts!
 */
export function getWalkableHeight(x: number, z: number): number {
  const terrainY = getContinentHeight(x, z);
  const bridgeY = getBridgeDeckHeightAt(x, z);
  if (bridgeY !== null) {
    return Math.max(terrainY, bridgeY);
  }
  return terrainY;
}

/** Returns true if (x, z) is deep unbridged cosmic river water (nudges player to use a bridge!) */
export function isDeepRiverWater(x: number, z: number): boolean {
  if (getBridgeDeckHeightAt(x, z) !== null) return false;
  if (isInsideAcidPoolZone(x, z, 2.5)) return false;
  return getContinentHeight(x, z) < RIVER_WATER_Y - 0.62;
}

/** Continuously resolves the named Gridd region for any coordinate on the 70 × 40 continent */
export function getContinentRegionAt(x: number, z: number): RegionId {
  let bestId: RegionId = 'whispering_woods';
  let bestScore = Infinity;
  for (let i = 0; i < CONTINENT_REGIONS.length; i++) {
    const r = CONTINENT_REGIONS[i];
    const d = Math.hypot(x - r.x, z - r.z) / Math.max(24, r.radius);
    if (d < bestScore) {
      bestScore = d;
      bestId = r.id;
    }
  }
  return bestId;
}

/** Formats world coordinates into 70 × 40 sq mi continental mileage or 100 km frontier odometer */
export function formatContinentMiles(x: number, z: number): string {
  if (x > FRONTIER_START_X + 12 && z < -110) {
    const km = THREE.MathUtils.clamp((x - FRONTIER_START_X) / FRONTIER_UNITS_PER_KM, 0, 100);
    return `Frontier ${km.toFixed(1)} / 100.0 km`;
  }
  const eastMi = THREE.MathUtils.clamp((x + CONTINENT_HALF_W) / UNITS_PER_MILE, 0, CONTINENT_MILES_W);
  const northMi = THREE.MathUtils.clamp((CONTINENT_HALF_H - z) / UNITS_PER_MILE, 0, CONTINENT_MILES_H);
  return `${eastMi.toFixed(1)}E · ${northMi.toFixed(1)}N mi`;
}

// =========================================================================
// PHYSICAL BRIDGE BUILDERS (Stone Arch, Wooden Rope Suspension, Ruined Aqueduct)
// =========================================================================

export function buildContinentBridgeMesh(spec: ContinentBridgeSpec, textures: TexturePack): THREE.Group {
  const g = new THREE.Group();
  g.position.set(spec.x, 0, spec.z);
  g.rotation.y = spec.rotY;

  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.weatheredStone,
    color: spec.style === 'aqueduct' ? 0x625d82 : 0x525773,
    roughness: 0.88,
    flatShading: true,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.timber,
    color: 0x4d372b,
    roughness: 0.9,
    flatShading: true,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    color: 0x877355,
    roughness: 0.95,
    flatShading: true,
  });
  const glowMat = new THREE.MeshBasicMaterial({
    color: spec.style === 'aqueduct' ? 0x62f0ff : 0xffbe5c,
  });

  const segs = 11;
  const segLen = spec.length / segs;

  // Segmented arched/sagging walkable deck + rails
  for (let i = 0; i < segs; i++) {
    const t0 = (i / (segs - 1)) * 2 - 1; // -1..1
    const lz = t0 * (spec.length * 0.5 - segLen * 0.45);
    const archY = spec.deckBaseY + Math.cos(t0 * Math.PI * 0.5) * spec.archHeight;
    const slope = -Math.sin(t0 * Math.PI * 0.5) * (spec.archHeight / (spec.length * 0.5)) * 1.4;

    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width, spec.style === 'rope' ? 0.22 : 0.48, segLen * 1.12),
      spec.style === 'rope' ? woodMat : stoneMat,
    );
    deck.position.set(0, archY - (spec.style === 'rope' ? 0.11 : 0.24), lz);
    deck.rotation.x = slope;
    deck.receiveShadow = true;
    g.add(deck);

    // Side rails / parapets / suspension rope segments
    [-spec.width * 0.48, spec.width * 0.48].forEach((sx) => {
      if (spec.style === 'rope') {
        const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, segLen * 1.15, 5), ropeMat);
        rope.position.set(sx, archY + 0.92, lz);
        rope.rotation.x = Math.PI / 2 + slope;
        g.add(rope);
        if (i % 2 === 0) {
          const vert = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.95, 4), ropeMat);
          vert.position.set(sx, archY + 0.46, lz);
          g.add(vert);
        }
      } else {
        if (spec.style === 'aqueduct' && (i === 3 || i === 7)) return;
        const parapet = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, spec.style === 'aqueduct' ? 0.92 : 0.72, segLen * 1.04),
          stoneMat,
        );
        parapet.position.set(sx, archY + 0.36, lz);
        parapet.rotation.x = slope;
        g.add(parapet);
      }
    });
  }

  // Structural piers & entrance posts/lanterns
  if (spec.style === 'rope') {
    [-spec.length * 0.48, spec.length * 0.48].forEach((ez) => {
      [-spec.width * 0.48, spec.width * 0.48].forEach((sx) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 3.2, 6), woodMat);
        post.position.set(sx, spec.deckBaseY + 1.0, ez);
        const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), glowMat);
        lamp.position.set(sx, spec.deckBaseY + 2.55, ez);
        g.add(post, lamp);
      });
    });
  } else {
    [-spec.length * 0.3, 0, spec.length * 0.3].forEach((pz) => {
      const pierH = spec.deckBaseY + 4.4;
      const pier = new THREE.Mesh(
        new THREE.BoxGeometry(spec.width * 0.92, pierH, spec.style === 'aqueduct' ? 2.1 : 1.65),
        stoneMat,
      );
      pier.position.set(0, spec.deckBaseY - pierH * 0.5, pz);
      g.add(pier);
    });
    [-spec.length * 0.46, spec.length * 0.46].forEach((ez) => {
      [-spec.width * 0.5, spec.width * 0.5].forEach((sx) => {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.2, 0.75), stoneMat);
        pillar.position.set(sx, spec.deckBaseY + 1.0, ez);
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), glowMat);
        orb.position.set(sx, spec.deckBaseY + 2.4, ez);
        g.add(pillar, orb);
      });
    });
  }

  return g;
}

// =========================================================================
// CUSTOM BOTANICAL GEOMETRIES + GPU REAL-TIME FOLIAGE BENDING SHADER
// =========================================================================

/** Builds a rich 4-blade tapered meadow grass cluster with vertex height shading */
function createGrassClusterGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const bladeAngles = [0, Math.PI * 0.36, Math.PI * 0.72, Math.PI * 1.15];
  const bladeHeights = [1.0, 0.86, 1.14, 0.78];
  const bladeWidths = [0.16, 0.14, 0.17, 0.13];
  const bladeOffsets: [number, number][] = [
    [0.0, 0.0],
    [0.14, -0.09],
    [-0.13, 0.11],
    [0.07, 0.15],
  ];

  let vBase = 0;
  for (let b = 0; b < bladeAngles.length; b++) {
    const ang = bladeAngles[b];
    const h = bladeHeights[b];
    const w = bladeWidths[b];
    const [ox, oz] = bladeOffsets[b];
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    // Subtle natural bend lean at mid & tip
    const leanX = -sa * 0.18;
    const leanZ = ca * 0.18;

    // 5 vertices per curved blade: base L/R, mid L/R, pointed tip
    const verts: [number, number, number, number][] = [
      [ox - ca * w, 0.0, oz - sa * w, 0.35],
      [ox + ca * w, 0.0, oz + sa * w, 0.35],
      [ox - ca * (w * 0.62) + leanX * 0.4, h * 0.52, oz - sa * (w * 0.62) + leanZ * 0.4, 0.78],
      [ox + ca * (w * 0.62) + leanX * 0.4, h * 0.52, oz + sa * (w * 0.62) + leanZ * 0.4, 0.78],
      [ox + leanX, h, oz + leanZ, 1.15],
    ];

    for (const [vx, vy, vz, shade] of verts) {
      positions.push(vx, vy, vz);
      normals.push(-sa * 0.4, 0.88, ca * 0.4);
      colors.push(shade, shade, shade);
    }

    indices.push(vBase + 0, vBase + 1, vBase + 2);
    indices.push(vBase + 1, vBase + 3, vBase + 2);
    indices.push(vBase + 2, vBase + 3, vBase + 4);
    vBase += 5;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Builds a sculpted multi-lobe shrub/bush cluster geometry */
function createBushClusterGeometry(): THREE.BufferGeometry {
  const src = new THREE.DodecahedronGeometry(0.55, 0);
  const pos = src.attributes.position as THREE.BufferAttribute;
  // Slightly flatten bottom and organically Perturb bush crown
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    y = y < 0 ? y * 0.42 : y * 1.05;
    const ruff = 0.86 + Math.sin(x * 7.1 + z * 5.3) * 0.16;
    pos.setXYZ(i, x * 1.18 * ruff, y + 0.34, z * 1.18 * ruff);
  }
  src.computeVertexNormals();
  return src;
}

/** Builds a luminous glowing wildflower / tiny bioluminescent bloom stem + blossom */
function createGlowingFlowerGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  let v = 0;

  // 3 tiny stems + glowing star blossoms per cluster
  const offsets: [number, number, number][] = [
    [0, 0, 0.46],
    [0.18, 0.14, 0.36],
    [-0.16, 0.11, 0.40],
  ];

  for (const [ox, oz, h] of offsets) {
    // Blossom diamond petals at top
    const r = 0.12;
    positions.push(ox, h + 0.08, oz); // top
    positions.push(ox - r, h, oz);
    positions.push(ox, h, oz + r);
    positions.push(ox + r, h, oz);
    positions.push(ox, h, oz - r);
    positions.push(ox, 0.0, oz); // stem anchor

    // Bright glowing top, subtle darker stem base
    colors.push(1.25, 1.25, 1.25);
    colors.push(1.0, 1.0, 1.0);
    colors.push(1.0, 1.0, 1.0);
    colors.push(1.0, 1.0, 1.0);
    colors.push(1.0, 1.0, 1.0);
    colors.push(0.28, 0.42, 0.38);

    indices.push(v + 0, v + 1, v + 2);
    indices.push(v + 0, v + 2, v + 3);
    indices.push(v + 0, v + 3, v + 4);
    indices.push(v + 0, v + 4, v + 1);
    indices.push(v + 5, v + 2, v + 1);
    indices.push(v + 5, v + 3, v + 2);
    indices.push(v + 5, v + 4, v + 3);
    indices.push(v + 5, v + 1, v + 4);
    v += 6;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Builds a sculpted 3-cap glowing bioluminescent mushroom cluster grounded at y = 0 */
function createMushroomClusterGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const specs: { x: number; z: number; h: number; capR: number; tiltX: number; tiltZ: number }[] = [
    { x: 0, z: 0, h: 0.44, capR: 0.24, tiltX: 0.08, tiltZ: -0.05 },
    { x: 0.22, z: 0.14, h: 0.3, capR: 0.16, tiltX: -0.14, tiltZ: 0.18 },
    { x: -0.18, z: 0.15, h: 0.25, capR: 0.13, tiltX: 0.16, tiltZ: -0.14 },
  ];

  const colorize = (g: THREE.BufferGeometry, r: number, gr: number, b: number) => {
    const nonIdx = g.index ? g.toNonIndexed() : g;
    const count = nonIdx.attributes.position.count;
    const cols = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      cols[i * 3] = r;
      cols[i * 3 + 1] = gr;
      cols[i * 3 + 2] = b;
    }
    nonIdx.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    for (const k of Object.keys(nonIdx.attributes)) {
      if (k !== 'position' && k !== 'normal' && k !== 'color') nonIdx.deleteAttribute(k);
    }
    if (!nonIdx.getAttribute('normal')) nonIdx.computeVertexNormals();
    return nonIdx;
  };

  for (const sp of specs) {
    const stem = new THREE.CylinderGeometry(sp.capR * 0.22, sp.capR * 0.32, sp.h, 6);
    stem.translate(0, sp.h * 0.5, 0);
    stem.rotateX(sp.tiltX);
    stem.rotateZ(sp.tiltZ);
    stem.translate(sp.x, 0, sp.z);
    parts.push(colorize(stem, 0.72, 0.78, 0.85));

    const cap = new THREE.SphereGeometry(sp.capR, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.58);
    cap.scale(1.05, 0.68, 1.05);
    cap.translate(sp.x + Math.sin(sp.tiltZ) * -sp.h * 0.35, sp.h * 0.92, sp.z + Math.sin(sp.tiltX) * sp.h * 0.35);
    parts.push(colorize(cap, 1.15, 1.15, 1.15));
  }

  const merged = mergeGeometries(parts, false)!;
  for (const p of parts) p.dispose();
  merged.computeBoundingSphere();
  return merged;
}

/** Builds a sculpted dark-fantasy multi-tier woodland tree grounded at y = 0 */
function createWoodlandTreeGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const colorize = (g: THREE.BufferGeometry, r: number, gr: number, b: number) => {
    const nonIdx = g.index ? g.toNonIndexed() : g;
    const count = nonIdx.attributes.position.count;
    const cols = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      cols[i * 3] = r;
      cols[i * 3 + 1] = gr;
      cols[i * 3 + 2] = b;
    }
    nonIdx.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    for (const k of Object.keys(nonIdx.attributes)) {
      if (k !== 'position' && k !== 'normal' && k !== 'color') nonIdx.deleteAttribute(k);
    }
    if (!nonIdx.getAttribute('normal')) nonIdx.computeVertexNormals();
    return nonIdx;
  };

  // Gnarled trunk + buttress root flare
  const trunk = new THREE.CylinderGeometry(0.24, 0.46, 2.9, 6);
  trunk.translate(0, 1.45, 0);
  parts.push(colorize(trunk, 0.34, 0.25, 0.22));

  // 3 sculpted organic evergreen/dark-fantasy canopy tiers with slight asymmetry
  const tier1 = new THREE.DodecahedronGeometry(1.75, 0);
  tier1.scale(1.12, 0.72, 1.06);
  tier1.translate(0.08, 3.25, -0.05);
  parts.push(colorize(tier1, 0.85, 0.96, 0.92));

  const tier2 = new THREE.DodecahedronGeometry(1.38, 0);
  tier2.scale(1.06, 0.78, 1.02);
  tier2.translate(-0.1, 4.45, 0.08);
  parts.push(colorize(tier2, 0.94, 1.04, 1.0));

  const tier3 = new THREE.DodecahedronGeometry(0.92, 0);
  tier3.scale(0.96, 0.95, 0.96);
  tier3.translate(0.04, 5.48, 0.0);
  parts.push(colorize(tier3, 1.02, 1.12, 1.08));

  const merged = mergeGeometries(parts, false)!;
  for (const p of parts) p.dispose();
  merged.computeBoundingSphere();
  return merged;
}

export interface FoliageBendUniforms {
  uTime: { value: number };
  uBenders: { value: THREE.Vector4[] };
}

/**
 * Injects GPU wind sway + 8-actor real-time radial foliage bending/parting into MeshStandardMaterial!
 * Roots (position.y <= 0.05) stay pinned to terrain; blades & bushes part smoothly around walkers.
 */
export function attachFoliageBendShader(
  mat: THREE.MeshStandardMaterial,
  uniforms: FoliageBendUniforms,
  bendStrength: number,
  windAmp: number,
  heightBendScale = 1.0,
): void {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uBenders = uniforms.uBenders;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform vec4 uBenders[8];`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float hFactor = clamp(position.y * ${heightBendScale.toFixed(3)}, 0.0, 1.65);
        #ifdef USE_INSTANCING
          vec4 instRootW = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        #else
          vec4 instRootW = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        #endif
        float windPhase = uTime * 1.9 + instRootW.x * 0.37 + instRootW.z * 0.29;
        vec3 worldPush = vec3(
          sin(windPhase) * ${windAmp.toFixed(3)} * hFactor,
          0.0,
          cos(windPhase * 0.83) * ${(windAmp * 0.75).toFixed(3)} * hFactor
        );
        for (int bi = 0; bi < 8; bi++) {
          vec4 bdr = uBenders[bi];
          if (bdr.w > 0.01) {
            vec2 diff = instRootW.xz - bdr.xz;
            float dy = abs(instRootW.y - bdr.y);
            float dist = length(diff);
            if (dist < bdr.w && dy < 2.6) {
              float t = 1.0 - smoothstep(0.15, bdr.w, dist);
              vec2 dir = dist > 0.001 ? (diff / dist) : vec2(1.0, 0.0);
              float push = t * t * ${bendStrength.toFixed(3)} * hFactor;
              worldPush.x += dir.x * push;
              worldPush.z += dir.y * push;
              worldPush.y -= t * t * ${(bendStrength * 0.42).toFixed(3)} * hFactor;
            }
          }
        }
        #ifdef USE_INSTANCING
          // Convert world displacement into instance-local space accounting for instance scale + rotation
          vec3 ic0 = instanceMatrix[0].xyz;
          vec3 ic1 = instanceMatrix[1].xyz;
          vec3 ic2 = instanceMatrix[2].xyz;
          mat3 invInst = transpose(mat3(
            ic0 / max(dot(ic0, ic0), 1e-5),
            ic1 / max(dot(ic1, ic1), 1e-5),
            ic2 / max(dot(ic2, ic2), 1e-5)
          ));
          transformed += invInst * worldPush;
        #else
          transformed += worldPush;
        #endif`,
      );
  };
  mat.customProgramCacheKey = () => `gridd-foliage-bend-${bendStrength}-${windAmp}-${heightBendScale}`;
}

// =========================================================================
// 2-LOD STREAMING TERRAIN CHUNK MANAGER (60 FPS Mobile Continental World)
// =========================================================================

interface TerrainChunkEntry {
  key: string;
  cx: number;
  cz: number;
  lod: 'high' | 'low';
  mesh: THREE.Mesh;
  roadMesh: THREE.Mesh | null;
  grass: THREE.InstancedMesh[];
  bushes: THREE.InstancedMesh[];
  flowers: THREE.InstancedMesh[];
  mushrooms: THREE.InstancedMesh[];
  trees: THREE.InstancedMesh[];
}

const BIOME_COLORS: Record<RegionAnchor['biome'], THREE.Color> = {
  forest: new THREE.Color(0x476878),
  village: new THREE.Color(0x82776b),
  catacombs: new THREE.Color(0x555070),
  river: new THREE.Color(0x437890),
  highlands: new THREE.Color(0x697496),
  castle: new THREE.Color(0x6b608a),
  astral: new THREE.Color(0x4563a8),
  observatory: new THREE.Color(0x706792),
  ashen: new THREE.Color(0x6b4e57),
  lunar: new THREE.Color(0x7aa2cc),
  solar: new THREE.Color(0xa67a4e),
  void: new THREE.Color(0x634580),
};

const COLOR_ROAD_CORE = new THREE.Color(0xd2ba96); // Clear sunlit/lantern-worn packed earth & stone path
const COLOR_ROAD_EDGE = new THREE.Color(0x7a6c5e); // Natural gravel/cobble border
const COLOR_RIVERBANK = new THREE.Color(0x4996ad);
const COLOR_RIVERBED = new THREE.Color(0x1b3652);
const COLOR_SNOW_PEAK = new THREE.Color(0xb8c7e6);
const COLOR_MOSS = new THREE.Color(0x366d66);

export class ContinentChunkManager {
  public readonly root = new THREE.Group();
  private chunks = new Map<string, TerrainChunkEntry>();
  private lastCenterCx = 99999;
  private lastCenterCz = 99999;
  private terrainMat: THREE.MeshStandardMaterial;
  private cobbleRoadMat: THREE.MeshStandardMaterial;
  private basicCobbleRoadMat: THREE.MeshBasicMaterial;
  private lowTierMaterials = false;
  private waterMesh: THREE.Mesh;

  private grassGeo: THREE.BufferGeometry;
  private grassMat: THREE.MeshStandardMaterial;
  private bushGeo: THREE.BufferGeometry;
  private bushMat: THREE.MeshStandardMaterial;
  private flowerGeo: THREE.BufferGeometry;
  private flowerMat: THREE.MeshStandardMaterial;
  private mushroomGeo: THREE.BufferGeometry;
  private mushroomMat: THREE.MeshStandardMaterial;
  private treeGeo: THREE.BufferGeometry;
  private treeMat: THREE.MeshStandardMaterial;

  private readonly foliageUniforms: FoliageBendUniforms;
  public readonly foliageRegistry = new FoliageAssetRegistry();
  private unsubscribeFoliage: () => void;
  private lastFoliageRevision = 0;

  private chunkRadius = 2;
  private foliageDensity = 1.0;
  private shadowsEnabled = true;

  constructor(private textures: TexturePack) {
    this.terrainMat = new THREE.MeshStandardMaterial({
      map: textures.forestGround,
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.05,
      flatShading: false,
    });

    // Dedicated cobblestone trail surface with bump/roughness relief & soft mossy edge fade
    this.cobbleRoadMat = new THREE.MeshStandardMaterial({
      map: textures.cobblestoneRoad,
      bumpMap: textures.cobblestoneBump,
      bumpScale: 0.24,
      roughnessMap: textures.cobblestoneBump,
      roughness: 0.86,
      metalness: 0.04,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.cobbleRoadMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          attribute float aRoadAlpha;
          varying float vRoadAlpha;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vRoadAlpha = aRoadAlpha;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying float vRoadAlpha;`,
        )
        .replace(
          '#include <dithering_fragment>',
          `#include <dithering_fragment>
          gl_FragColor.a *= clamp(vRoadAlpha, 0.0, 1.0);`,
        );
    };
    this.cobbleRoadMat.customProgramCacheKey = () => 'gridd-cobblestone-road-alpha-v1';

    // Lightweight unlit cobblestone road material for Low graphics tier (no bump/roughness maps)
    this.basicCobbleRoadMat = new THREE.MeshBasicMaterial({
      map: textures.cobblestoneRoad,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    // Scrolling glowing starlit Cosmic River water plane following the player
    const waterMat = new THREE.MeshStandardMaterial({
      map: textures.riverWater,
      color: 0x35c2e8,
      emissive: 0x165e85,
      emissiveIntensity: 0.85,
      roughness: 0.22,
      metalness: 0.35,
      transparent: true,
      opacity: 0.88,
    });
    this.waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(360, 360, 1, 1), waterMat);
    this.waterMesh.rotation.x = -Math.PI / 2;
    this.waterMesh.position.y = RIVER_WATER_Y;
    this.root.add(this.waterMesh);

    this.foliageUniforms = {
      uTime: { value: 0 },
      uBenders: {
        value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -999, 0, 0)),
      },
    };

    // 1. Multi-Height Grass Blades with Real-Time GPU Bending
    this.grassGeo = createGrassClusterGeometry();
    this.grassMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      emissive: 0x0e2836,
      emissiveIntensity: 0.35,
      roughness: 0.85,
      side: THREE.DoubleSide,
    });
    attachFoliageBendShader(this.grassMat, this.foliageUniforms, 1.05, 0.14);

    // 2. Interactive Bushes & Bioluminescent Shrubs with GPU Bending
    this.bushGeo = createBushClusterGeometry();
    this.bushMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x102a38,
      emissiveIntensity: 0.34,
      roughness: 0.88,
      flatShading: true,
    });
    attachFoliageBendShader(this.bushMat, this.foliageUniforms, 0.55, 0.05);

    // 3. Glowing Wildflowers & Tiny Bioluminescent Flora with GPU Sway & Bending
    this.flowerGeo = createGlowingFlowerGeometry();
    this.flowerMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      emissive: 0x38d8f0,
      emissiveIntensity: 0.82,
      roughness: 0.55,
      side: THREE.DoubleSide,
    });
    attachFoliageBendShader(this.flowerMat, this.foliageUniforms, 0.72, 0.1);

    // 4. Glowing Bioluminescent Mushrooms with GPU Sway & Subtle Bending
    this.mushroomGeo = createMushroomClusterGeometry();
    this.mushroomMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      emissive: 0x249cc2,
      emissiveIntensity: 0.72,
      roughness: 0.62,
      flatShading: true,
    });
    attachFoliageBendShader(this.mushroomMat, this.foliageUniforms, 0.35, 0.03);

    // 5. Instanced Dark-Fantasy Woodland Trees with Subtle Canopy Wind Sway
    this.treeGeo = createWoodlandTreeGeometry();
    this.treeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      emissive: 0x0a1c29,
      emissiveIntensity: 0.24,
      roughness: 0.88,
      flatShading: true,
    });
    attachFoliageBendShader(this.treeMat, this.foliageUniforms, 0.08, 0.045, 0.28);

    // Subscribe to Sketchfab .glb foliage hot-swaps; actual loading is deferred until Play is pressed!
    this.unsubscribeFoliage = this.foliageRegistry.subscribe(() => {
      const rev = this.foliageRegistry.getAssetsRevision();
      if (rev === this.lastFoliageRevision) return;
      this.lastFoliageRevision = rev;
      this.applyLoadedGlbShaders();
      this.rebuildHighLodChunks();
    });
  }

  /**
   * Starts lazy sequential loading of /assets/foliage/*.glb after the player clicks Play.
   * On low-RAM devices, prioritizes essential silhouettes (tree, bush, grass) first.
   */
  public startLazyFoliageLoad(): void {
    void this.foliageRegistry.probeDefaultAssets();
  }

  private applyLoadedGlbShaders(): void {
    const slots: FoliageSlot[] = ['tree', 'bush', 'grass', 'mushroom', 'flower'];
    for (const slot of slots) {
      const cfg = getFoliageSlotConfig(slot);
      const variants = this.foliageRegistry.getLoadedAssets(slot);
      for (const asset of variants) {
        const mats = Array.isArray(asset.material) ? asset.material : [asset.material];
        for (const mat of mats) {
          if (!mat.userData.bendShaderAttached) {
            attachFoliageBendShader(
              mat,
              this.foliageUniforms,
              cfg.bendStrength,
              cfg.windAmp,
              cfg.heightBendScale,
            );
            mat.userData.bendShaderAttached = true;
            mat.needsUpdate = true;
          }
        }
      }
    }
  }

  private rebuildHighLodChunks(): void {
    for (const [key, entry] of this.chunks.entries()) {
      if (entry.lod !== 'high') continue;
      this.disposeChunk(entry);
      const rebuilt = this.buildChunk(entry.cx, entry.cz, 'high');
      this.chunks.set(key, rebuilt);
      this.addChunkObjects(rebuilt);
    }
  }

  public setQualityProfile(opts: {
    chunkRadius: number;
    foliageDensity: number;
    shadowsEnabled: boolean;
    lowTierMaterials?: boolean;
  }): void {
    const nextLowMats = Boolean(opts.lowTierMaterials);
    const changed =
      this.chunkRadius !== opts.chunkRadius ||
      Math.abs(this.foliageDensity - opts.foliageDensity) > 0.01 ||
      this.shadowsEnabled !== opts.shadowsEnabled ||
      this.lowTierMaterials !== nextLowMats;
    this.chunkRadius = Math.max(1, Math.min(3, Math.round(opts.chunkRadius)));
    this.foliageDensity = THREE.MathUtils.clamp(opts.foliageDensity, 0.25, 1.3);
    this.shadowsEnabled = opts.shadowsEnabled;
    this.lowTierMaterials = nextLowMats;
    if (!changed) return;

    // Force immediate chunk stream & foliage density rebuild around player on next update
    for (const entry of this.chunks.values()) {
      this.disposeChunk(entry);
    }
    this.chunks.clear();
    this.lastCenterCx = 99999;
    this.lastCenterCz = 99999;
  }

  public getFoliageStatus(): FoliageSlotStatus[] {
    return this.foliageRegistry.getStatusSnapshot();
  }

  private addChunkObjects(entry: TerrainChunkEntry): void {
    this.root.add(entry.mesh);
    if (entry.roadMesh) this.root.add(entry.roadMesh);
    for (const m of entry.grass) this.root.add(m);
    for (const m of entry.bushes) this.root.add(m);
    for (const m of entry.flowers) this.root.add(m);
    for (const m of entry.mushrooms) this.root.add(m);
    for (const m of entry.trees) this.root.add(m);
  }

  /** Updates live actor positions (player, companion, wildlife, enemies, villagers) for real-time foliage parting */
  public updateFoliageBenders(elapsed: number, benders: THREE.Vector4[]): void {
    this.foliageUniforms.uTime.value = elapsed;
    const arr = this.foliageUniforms.uBenders.value;
    for (let i = 0; i < 8; i++) {
      if (i < benders.length) {
        arr[i].copy(benders[i]);
      } else {
        arr[i].set(0, -999, 0, 0);
      }
    }
  }

  public update(playerX: number, playerZ: number, dt: number): void {
    // Keep Cosmic River plane centered near player with smooth UV current scroll
    this.waterMesh.position.x = Math.round(playerX / 16) * 16;
    this.waterMesh.position.z = Math.round(playerZ / 16) * 16;
    this.textures.riverWater.offset.y = (this.textures.riverWater.offset.y + dt * 0.14) % 1;
    this.textures.riverWater.offset.x = (this.textures.riverWater.offset.x + dt * 0.03) % 1;

    const cx = Math.floor(playerX / CHUNK_SIZE);
    const cz = Math.floor(playerZ / CHUNK_SIZE);
    if (cx === this.lastCenterCx && cz === this.lastCenterCz) return;
    this.lastCenterCx = cx;
    this.lastCenterCz = cz;

    const desiredKeys = new Set<string>();
    const radius = this.chunkRadius;

    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const tcx = cx + dx;
        const tcz = cz + dz;
        const key = `${tcx},${tcz}`;
        desiredKeys.add(key);
        const wantLod: 'high' | 'low' = Math.abs(dx) <= 1 && Math.abs(dz) <= 1 ? 'high' : 'low';
        const existing = this.chunks.get(key);
        if (!existing) {
          const entry = this.buildChunk(tcx, tcz, wantLod);
          this.chunks.set(key, entry);
          this.addChunkObjects(entry);
        } else if (existing.lod !== wantLod) {
          this.disposeChunk(existing);
          const rebuilt = this.buildChunk(tcx, tcz, wantLod);
          this.chunks.set(key, rebuilt);
          this.addChunkObjects(rebuilt);
        }
      }
    }

    for (const [key, entry] of this.chunks.entries()) {
      if (!desiredKeys.has(key)) {
        this.disposeChunk(entry);
        this.chunks.delete(key);
      }
    }
  }

  private isVillagePlazaClear(rx: number, rz: number): boolean {
    // Keep main cobblestone market square & Chief's front porch clear, while letting lush meadow grass hug village hills & gardens!
    if (Math.hypot(rx + 64, rz - 12) < 13.5) return true;
    if (Math.hypot(rx + 64, rz + 24) < 8.5) return true;
    if (Math.hypot(rx - 222, rz + 22) < 12.5) return true;
    if (Math.hypot(rx - 0, rz - 8) < 6.5) return true;
    return false;
  }

  private buildChunk(cx: number, cz: number, lod: 'high' | 'low'): TerrainChunkEntry {
    const segs = lod === 'high' ? 24 : 9;
    const geo = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const originX = (cx + 0.5) * CHUNK_SIZE;
    const originZ = (cz + 0.5) * CHUNK_SIZE;

    const pos = geo.attributes.position as THREE.BufferAttribute;
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    const count = pos.count;
    const colors = new Float32Array(count * 3);
    const tmp = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const wx = originX + pos.getX(i);
      const wz = originZ + pos.getZ(i);
      const wy = getContinentHeight(wx, wz);
      pos.setY(i, wy);

      // World-continuous UVs so chunks stitch seamlessly with zero texture seams
      uv.setXY(i, wx / 22, wz / 22);

      // Biome vertex coloring + elevation cliffs + cosmic riverbanks + clear carved trails!
      const reg = getRegionAnchor(getContinentRegionAt(wx, wz));
      tmp.copy(BIOME_COLORS[reg.biome]);

      const moss = smoothstep(0.45, 0.78, fbm(wx * 0.045 + 9, wz * 0.045 - 4));
      if (reg.biome === 'forest' || reg.biome === 'river' || reg.biome === 'village') {
        tmp.lerp(COLOR_MOSS, moss * 0.48);
      } else if (reg.biome === 'astral') {
        tmp.lerp(COLOR_RIVERBANK, moss * 0.52);
      }

      // Unmistakable two-tone carved trail (gravel border -> warm worn earth/cobble center)
      const roadW = getRoadWeight(wx, wz);
      if (roadW > 0.02) {
        const edgeMix = smoothstep(0.02, 0.45, roadW);
        const coreMix = smoothstep(0.38, 0.88, roadW);
        tmp.lerp(COLOR_ROAD_EDGE, edgeMix * 0.75);
        tmp.lerp(COLOR_ROAD_CORE, coreMix * 0.85);
      }

      const river = getCosmicRiverInfo(wx, wz);
      if (river.inChannel) {
        tmp.lerp(COLOR_RIVERBED, Math.min(1, river.depthFactor * 1.1));
      } else if (river.bankFactor > 0.05) {
        tmp.lerp(COLOR_RIVERBANK, river.bankFactor * 0.65);
      }

      // Snowy granite mountain ridges at high elevations
      if (wy > 9.5) {
        tmp.lerp(COLOR_SNOW_PEAK, smoothstep(9.5, 18.5, wy) * 0.78);
      }

      const grit = 0.91 + noise2D(wx * 0.18, wz * 0.18) * 0.18;
      colors[i * 3] = Math.min(1, tmp.r * grit);
      colors[i * 3 + 1] = Math.min(1, tmp.g * grit);
      colors[i * 3 + 2] = Math.min(1, tmp.b * grit);
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, this.terrainMat);
    mesh.position.set(originX, 0, originZ);
    mesh.receiveShadow = this.shadowsEnabled && lod === 'high';

    // Dense lush multi-height grass, bushes, wildflowers, glowing mushrooms & trees on high-LOD chunks!
    // Uses all loaded Sketchfab .glb variants (including auto-split flower.glb & grass.glb) with fallback.
    const grass: THREE.InstancedMesh[] = [];
    const bushes: THREE.InstancedMesh[] = [];
    const flowers: THREE.InstancedMesh[] = [];
    const mushrooms: THREE.InstancedMesh[] = [];
    const trees: THREE.InstancedMesh[] = [];

    if (lod === 'high') {
      const dummy = new THREE.Object3D();
      const c = new THREE.Color();

      const resolveVariants = (
        slot: FoliageSlot,
        fallbackGeo: THREE.BufferGeometry,
        fallbackMat: THREE.MeshStandardMaterial,
        castShadow: boolean,
        receiveShadow: boolean,
      ): NormalizedFoliageAsset[] => {
        const loaded = this.foliageRegistry.getLoadedAssets(slot);
        if (loaded.length > 0) return loaded;
        return [
          {
            geometry: fallbackGeo,
            material: fallbackMat,
            castShadow,
            receiveShadow,
            useInstanceColor: true,
          },
        ];
      };

      const finalizePools = (
        variants: NormalizedFoliageAsset[],
        placements: { matrix: THREE.Matrix4; color: THREE.Color | null }[],
        out: THREE.InstancedMesh[],
      ) => {
        if (placements.length === 0) return;
        const buckets: { matrix: THREE.Matrix4; color: THREE.Color | null }[][] = variants.map(
          () => [],
        );
        for (let i = 0; i < placements.length; i++) {
          buckets[i % variants.length].push(placements[i]);
        }
        for (let vIdx = 0; vIdx < variants.length; vIdx++) {
          const list = buckets[vIdx];
          if (list.length === 0) continue;
          const variant = variants[vIdx];
          const inst = new THREE.InstancedMesh(variant.geometry, variant.material, list.length);
          inst.castShadow = this.shadowsEnabled && variant.castShadow;
          inst.receiveShadow = this.shadowsEnabled && variant.receiveShadow;
          for (let j = 0; j < list.length; j++) {
            inst.setMatrixAt(j, list[j].matrix);
            const col = list[j].color;
            if (col && variant.useInstanceColor) {
              inst.setColorAt(j, col);
            }
          }
          inst.count = list.length;
          inst.instanceMatrix.needsUpdate = true;
          if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
          inst.computeBoundingSphere();
          out.push(inst);
        }
      };

      // 1. Multi-height meadow grass (grass.glb patches 1-3 or procedural fallback)
      const grassVariants = resolveVariants('grass', this.grassGeo, this.grassMat, false, true);
      const grassMax = Math.max(40, Math.round(220 * this.foliageDensity));
      const grassPlacements: { matrix: THREE.Matrix4; color: THREE.Color | null }[] = [];
      for (let i = 0; i < grassMax * 2 && grassPlacements.length < grassMax; i++) {
        const rx = originX + (hash2(cx * 31 + i * 1.37, cz * 17 + 3.1) - 0.5) * (CHUNK_SIZE - 1.5);
        const rz = originZ + (hash2(cx * 19 + 7.4, cz * 29 + i * 1.73) - 0.5) * (CHUNK_SIZE - 1.5);
        const ry = getContinentHeight(rx, rz);
        if (ry < RIVER_WATER_Y + 0.25 || ry > 15.5) continue;
        if (getRoadWeight(rx, rz) > 0.14) continue;
        if (isInsideAcidPoolZone(rx, rz, 2.2)) continue;
        if (this.isVillagePlazaClear(rx, rz)) continue;

        const reg = getRegionAnchor(getContinentRegionAt(rx, rz));
        const tierRoll = hash2(i * 3.1, cx + cz * 7);
        const sy =
          tierRoll < 0.36
            ? 0.42 + hash2(i, cz + 13) * 0.32
            : tierRoll < 0.76
              ? 0.82 + hash2(i, cz + 29) * 0.46
              : 1.38 + hash2(i, cz + 51) * 0.72;
        const sx = 0.85 + hash2(i, cx + 11) * 0.85;

        dummy.position.set(rx, ry - 0.08, rz);
        dummy.rotation.set(0, hash2(i, cx * 5 + cz * 11) * Math.PI * 2, 0);
        dummy.scale.set(sx, sy, sx);
        dummy.updateMatrix();

        const hex =
          reg.biome === 'astral'
            ? 0x3adcf7
            : reg.biome === 'lunar'
              ? 0x9bd2ff
              : reg.biome === 'ashen'
                ? 0x7d3f36
                : reg.biome === 'solar'
                  ? 0xc79248
                  : reg.biome === 'highlands'
                    ? 0x5d7a8c
                    : reg.biome === 'village'
                      ? 0x3b7d65
                      : 0x2b7566;
        c.setHex(hex).offsetHSL((hash2(i, 41) - 0.5) * 0.04, 0, (hash2(i, 77) - 0.5) * 0.14);
        grassPlacements.push({ matrix: dummy.matrix.clone(), color: c.clone() });
      }
      finalizePools(grassVariants, grassPlacements, grass);

      // 2. Interactive Bushes & Shrubs (bush.glb or procedural fallback)
      const bushVariants = resolveVariants('bush', this.bushGeo, this.bushMat, true, true);
      const bushMax = Math.max(12, Math.round(38 * this.foliageDensity));
      const bushPlacements: { matrix: THREE.Matrix4; color: THREE.Color | null }[] = [];
      for (let i = 0; i < bushMax * 3 && bushPlacements.length < bushMax; i++) {
        const rx = originX + (hash2(cx * 53 + i * 2.1, cz * 41 + 9.2) - 0.5) * (CHUNK_SIZE - 3);
        const rz = originZ + (hash2(cx * 37 + 12.7, cz * 61 + i * 2.3) - 0.5) * (CHUNK_SIZE - 3);
        const ry = getContinentHeight(rx, rz);
        if (ry < RIVER_WATER_Y + 0.45 || ry > 14.0) continue;
        if (getRoadWeight(rx, rz) > 0.09) continue;
        if (isInsideAcidPoolZone(rx, rz, 2.5)) continue;
        if (this.isVillagePlazaClear(rx, rz)) continue;

        const reg = getRegionAnchor(getContinentRegionAt(rx, rz));
        const sc = 0.72 + hash2(i, cx * 3 + 19) * 0.92;
        dummy.position.set(rx, ry - 0.08, rz);
        dummy.rotation.set(0, hash2(i, cz * 7 + 5) * Math.PI * 2, 0);
        dummy.scale.set(sc * 1.1, sc * 0.92, sc * 1.1);
        dummy.updateMatrix();

        const isGlowBush = hash2(i + 5, cx * 13 + cz) > 0.64;
        const hex = isGlowBush
          ? reg.biome === 'ashen' || reg.biome === 'solar'
            ? 0xd97538
            : 0x36c8d8
          : reg.biome === 'astral'
            ? 0x2d5e8a
            : reg.biome === 'ashen'
              ? 0x573136
              : 0x215750;
        c.setHex(hex).offsetHSL(0, 0, (hash2(i, 91) - 0.5) * 0.1);
        bushPlacements.push({ matrix: dummy.matrix.clone(), color: c.clone() });
      }
      finalizePools(bushVariants, bushPlacements, bushes);

      // 3. Wildflowers & Flora (auto-split flower sub-meshes from flower.glb or procedural fallback)
      const flowerVariants = resolveVariants('flower', this.flowerGeo, this.flowerMat, true, true);
      const flowerMax = Math.max(12, Math.round(46 * this.foliageDensity));
      const flowerPlacements: { matrix: THREE.Matrix4; color: THREE.Color | null }[] = [];
      for (let i = 0; i < flowerMax * 3 && flowerPlacements.length < flowerMax; i++) {
        const rx = originX + (hash2(cx * 71 + i * 3.3, cz * 23 + 5.7) - 0.5) * (CHUNK_SIZE - 2);
        const rz = originZ + (hash2(cx * 43 + 14.1, cz * 83 + i * 2.9) - 0.5) * (CHUNK_SIZE - 2);
        const ry = getContinentHeight(rx, rz);
        if (ry < RIVER_WATER_Y + 0.35 || ry > 13.5) continue;
        if (getRoadWeight(rx, rz) > 0.14) continue;
        if (isInsideAcidPoolZone(rx, rz, 2.2)) continue;
        if (this.isVillagePlazaClear(rx, rz)) continue;

        const sc = 0.8 + hash2(i, cx + 67) * 0.85;
        dummy.position.set(rx, ry - 0.08, rz);
        dummy.rotation.set(0, hash2(i, cz + 89) * Math.PI * 2, 0);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();

        const colorPick = hash2(i * 1.9, cx * 7 + cz * 13);
        const hex =
          colorPick < 0.45 ? 0x4ef4ff : colorPick < 0.76 ? 0xffc864 : 0xc27cff;
        c.setHex(hex);
        flowerPlacements.push({ matrix: dummy.matrix.clone(), color: c.clone() });
      }
      finalizePools(flowerVariants, flowerPlacements, flowers);

      // 4. Bioluminescent Mushrooms (mushroom.glb or procedural fallback)
      const mushroomVariants = resolveVariants('mushroom', this.mushroomGeo, this.mushroomMat, true, true);
      const mushMax = Math.max(8, Math.round(22 * this.foliageDensity));
      const mushPlacements: { matrix: THREE.Matrix4; color: THREE.Color | null }[] = [];
      for (let i = 0; i < mushMax * 3 && mushPlacements.length < mushMax; i++) {
        const rx = originX + (hash2(cx * 89 + i * 4.1, cz * 31 + 11.3) - 0.5) * (CHUNK_SIZE - 3);
        const rz = originZ + (hash2(cx * 27 + 6.9, cz * 97 + i * 3.7) - 0.5) * (CHUNK_SIZE - 3);
        const ry = getContinentHeight(rx, rz);
        if (ry < RIVER_WATER_Y + 0.35 || ry > 12.5) continue;
        if (getRoadWeight(rx, rz) > 0.11) continue;
        if (isInsideAcidPoolZone(rx, rz, 2.2)) continue;
        if (this.isVillagePlazaClear(rx, rz)) continue;

        const sc = 0.75 + hash2(i, cx * 11 + 23) * 0.9;
        dummy.position.set(rx, ry - 0.08, rz);
        dummy.rotation.set(0, hash2(i, cz * 13 + 7) * Math.PI * 2, 0);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();

        const mPick = hash2(i * 2.7, cx * 17 + cz * 5);
        const hex = mPick < 0.5 ? 0x3ef2ff : mPick < 0.82 ? 0xa878ff : 0xffa652;
        c.setHex(hex);
        mushPlacements.push({ matrix: dummy.matrix.clone(), color: c.clone() });
      }
      finalizePools(mushroomVariants, mushPlacements, mushrooms);

      // 5. Instanced Woodland Trees (tree.glb + extracted tree variety from flower.glb, or procedural fallback)
      const treeVariants = resolveVariants('tree', this.treeGeo, this.treeMat, true, true);
      const treeMax = Math.max(5, Math.round(14 * Math.max(0.45, this.foliageDensity)));
      const treePlacements: { matrix: THREE.Matrix4; color: THREE.Color | null }[] = [];
      for (let i = 0; i < treeMax * 4 && treePlacements.length < treeMax; i++) {
        const rx = originX + (hash2(cx * 67 + i * 5.7, cz * 47 + 2.9) - 0.5) * (CHUNK_SIZE - 7);
        const rz = originZ + (hash2(cx * 59 + 8.3, cz * 79 + i * 4.3) - 0.5) * (CHUNK_SIZE - 7);
        const ry = getContinentHeight(rx, rz);
        if (ry < RIVER_WATER_Y + 0.9 || ry > 13.0) continue;
        if (getRoadWeight(rx, rz) > 0.05) continue;
        if (isInsideAcidPoolZone(rx, rz, 3.2)) continue;
        if (this.isVillagePlazaClear(rx, rz)) continue;
        if (Math.hypot(rx + 64, rz - 12) < 28) continue;
        if (Math.hypot(rx - 222, rz + 22) < 24) continue;

        const reg = getRegionAnchor(getContinentRegionAt(rx, rz));
        if (reg.biome === 'void' || reg.biome === 'castle' || reg.biome === 'observatory') continue;

        const sc = 0.78 + hash2(i, cx * 19 + 41) * 0.65;
        dummy.position.set(rx, ry - 0.08, rz);
        dummy.rotation.set(
          (hash2(i, 31) - 0.5) * 0.06,
          hash2(i, cz * 23 + 17) * Math.PI * 2,
          (hash2(i, 43) - 0.5) * 0.06,
        );
        dummy.scale.set(sc, sc * (0.92 + hash2(i, 61) * 0.25), sc);
        dummy.updateMatrix();

        const hex =
          reg.biome === 'astral'
            ? 0x3b6ca8
            : reg.biome === 'lunar'
              ? 0x7da4d4
              : reg.biome === 'ashen'
                ? 0x5c373c
                : reg.biome === 'solar'
                  ? 0x996e3d
                  : 0x2a575e;
        c.setHex(hex).offsetHSL((hash2(i, 73) - 0.5) * 0.04, 0, (hash2(i, 83) - 0.5) * 0.1);
        treePlacements.push({ matrix: dummy.matrix.clone(), color: c.clone() });
      }
      finalizePools(treeVariants, treePlacements, trees);
    }

    const roadMesh = lod === 'high' ? this.buildChunkRoadOverlayMesh(originX, originZ) : null;

    return { key: `${cx},${cz}`, cx, cz, lod, mesh, roadMesh, grass, bushes, flowers, mushrooms, trees };
  }

  /**
   * Builds terrain-conformed cobblestone trail strips (+0.02 vertical offset to prevent z-fighting)
   * across every normal road, village path, and forest trail inside this chunk, blending mossy edges
   * cleanly and halting before river bridges & corrupted acid basins.
   */
  private buildChunkRoadOverlayMesh(originX: number, originZ: number): THREE.Mesh | null {
    const half = CHUNK_SIZE * 0.5;
    const minX = originX - half - 5;
    const maxX = originX + half + 5;
    const minZ = originZ - half - 5;
    const maxZ = originZ + half + 5;

    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const colors: number[] = [];
    const alphas: number[] = [];
    const indices: number[] = [];

    const lateralOffsets = [-3.3, -1.95, 0, 1.95, 3.3];
    const lateralU = [0, 0.22, 0.5, 0.78, 1.0];
    const lateralAlpha = [0.0, 0.84, 0.98, 0.84, 0.0];
    const lateralTint: [number, number, number][] = [
      [0.44, 0.5, 0.39], // Mossy dirt edge
      [0.86, 0.84, 0.78],
      [0.98, 0.95, 0.89], // Warm worn cobble center
      [0.86, 0.84, 0.78],
      [0.44, 0.5, 0.39],
    ];

    for (let sIdx = 0; sIdx < ROAD_SEGMENTS.length; sIdx++) {
      const [ax, az, bx, bz] = ROAD_SEGMENTS[sIdx];
      // Fast segment AABB reject against expanded chunk bounds
      const segMinX = Math.min(ax, bx) - 6;
      const segMaxX = Math.max(ax, bx) + 6;
      const segMinZ = Math.min(az, bz) - 6;
      const segMaxZ = Math.max(az, bz) + 6;
      if (segMaxX < minX || segMinX > maxX || segMaxZ < minZ || segMinZ > maxZ) continue;

      const abx = bx - ax;
      const abz = bz - az;
      const len = Math.max(1, Math.hypot(abx, abz));
      const baseNx = -abz / len;
      const baseNz = abx / len;
      const windAmp = Math.min(4.2, len * 0.055);
      const stepDist = 1.45;
      const steps = Math.max(4, Math.ceil(len / stepDist));

      let runRowStart = -1;
      let prevRowVIdx = -1;
      let distAccum = 0;

      for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        const windPhase = Math.sin(t * Math.PI * 2.0 + sIdx * 1.7) * windAmp * Math.sin(t * Math.PI);
        const cx = ax + abx * t + baseNx * windPhase;
        const cz = az + abz * t + baseNz * windPhase;

        if (k > 0) {
          distAccum += stepDist;
        }

        const inChunk = cx >= minX && cx <= maxX && cz >= minZ && cz <= maxZ;
        const onBridge =
          getBridgeDeckHeightAt(cx, cz) !== null && getVolcanoSpiralStairHeightAt(cx, cz) === null;
        const nearAcid = isInsideAcidPoolZone(cx, cz, 0.8);
        const cy = getContinentHeight(cx, cz);
        const submerged = cy < RIVER_WATER_Y + 0.12;
        const inVolcanoCore = Math.hypot(cx - VOLCANO_CITADEL_CENTER.x, cz - VOLCANO_CITADEL_CENTER.z) < 16.5;

        if (!inChunk || onBridge || nearAcid || submerged || inVolcanoCore) {
          runRowStart = -1;
          prevRowVIdx = -1;
          continue;
        }

        // Compute tangent perpendicular at sample t cleanly via analytical derivative
        const dtEps = 0.002;
        const t2 = Math.min(1, t + dtEps);
        const t1 = Math.max(0, t - dtEps);
        const w2 = Math.sin(t2 * Math.PI * 2.0 + sIdx * 1.7) * windAmp * Math.sin(t2 * Math.PI);
        const w1 = Math.sin(t1 * Math.PI * 2.0 + sIdx * 1.7) * windAmp * Math.sin(t1 * Math.PI);
        const tx = abx * (t2 - t1) + baseNx * (w2 - w1);
        const tz = abz * (t2 - t1) + baseNz * (w2 - w1);
        const tLen = Math.max(1e-4, Math.hypot(tx, tz));
        const perpX = -tz / tLen;
        const perpZ = tx / tLen;

        const rowStartIdx = positions.length / 3;
        const isFirstRow = runRowStart === -1;

        for (let cIdx = 0; cIdx < lateralOffsets.length; cIdx++) {
          const lat = lateralOffsets[cIdx];
          const vx = cx + perpX * lat;
          const vz = cz + perpZ * lat;
          const vy = getContinentHeight(vx, vz) + 0.02;

          positions.push(vx, vy, vz);
          normals.push(0, 1, 0);
          uvs.push(lateralU[cIdx] * 1.35, distAccum / 4.2);

          // Fade start/end caps softly at acid cliffs or bridges
          const nearRim = isInsideAcidPoolZone(vx, vz, 2.6);
          const capFade = isFirstRow || k === steps || nearRim ? 0.25 : 1.0;
          const reg = getRegionAnchor(getContinentRegionAt(vx, vz));
          const isAshen = reg.biome === 'ashen' || reg.biome === 'void';
          const tint = lateralTint[cIdx];
          colors.push(
            tint[0] * (isAshen ? 0.78 : 1.0),
            tint[1] * (isAshen ? 0.7 : 1.0),
            tint[2] * (isAshen ? 0.85 : 1.0),
          );
          alphas.push(lateralAlpha[cIdx] * capFade);
        }

        if (prevRowVIdx !== -1) {
          for (let cIdx = 0; cIdx < lateralOffsets.length - 1; cIdx++) {
            const a = prevRowVIdx + cIdx;
            const b = prevRowVIdx + cIdx + 1;
            const c = rowStartIdx + cIdx;
            const d = rowStartIdx + cIdx + 1;
            indices.push(a, c, b, b, c, d);
          }
        }

        if (runRowStart === -1) runRowStart = rowStartIdx;
        prevRowVIdx = rowStartIdx;
      }
    }

    if (indices.length === 0) return null;

    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    roadGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    roadGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    roadGeo.setAttribute('aRoadAlpha', new THREE.Float32BufferAttribute(alphas, 1));
    roadGeo.setIndex(indices);
    roadGeo.computeVertexNormals();

    const roadMesh = new THREE.Mesh(
      roadGeo,
      this.lowTierMaterials ? this.basicCobbleRoadMat : this.cobbleRoadMat,
    );
    roadMesh.receiveShadow = this.shadowsEnabled && !this.lowTierMaterials;
    roadMesh.renderOrder = 2;
    return roadMesh;
  }

  private disposeChunk(entry: TerrainChunkEntry): void {
    this.root.remove(entry.mesh);
    entry.mesh.geometry.dispose();
    if (entry.roadMesh) {
      this.root.remove(entry.roadMesh);
      entry.roadMesh.geometry.dispose();
    }
    for (const m of entry.grass) {
      this.root.remove(m);
      m.dispose();
    }
    for (const m of entry.bushes) {
      this.root.remove(m);
      m.dispose();
    }
    for (const m of entry.flowers) {
      this.root.remove(m);
      m.dispose();
    }
    for (const m of entry.mushrooms) {
      this.root.remove(m);
      m.dispose();
    }
    for (const m of entry.trees) {
      this.root.remove(m);
      m.dispose();
    }
  }

  public dispose(): void {
    this.unsubscribeFoliage();
    this.foliageRegistry.dispose();
    for (const entry of this.chunks.values()) {
      this.disposeChunk(entry);
    }
    this.chunks.clear();
    this.terrainMat.dispose();
    this.cobbleRoadMat.dispose();
    this.basicCobbleRoadMat.dispose();
    (this.waterMesh.material as THREE.Material).dispose();
    this.waterMesh.geometry.dispose();
    this.grassGeo.dispose();
    this.grassMat.dispose();
    this.bushGeo.dispose();
    this.bushMat.dispose();
    this.flowerGeo.dispose();
    this.flowerMat.dispose();
    this.mushroomGeo.dispose();
    this.mushroomMat.dispose();
    this.treeGeo.dispose();
    this.treeMat.dispose();
  }
}
