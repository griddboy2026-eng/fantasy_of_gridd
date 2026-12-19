import * as THREE from 'three';
import {
  GLTFLoader,
  type GLTFParser,
  type GLTFLoaderPlugin,
} from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { downscaleTextureIfNeeded, getLowRamMaxTextureSize } from './performance';

export type NpcSlot =
  | 'villager'
  | 'blacksmith'
  | 'guard'
  | 'elder'
  | 'companion'
  // 15 Explicit Character, Enemy & Boss .GLB Slots (/assets/npcs/)
  | 'village_head'
  | 'farmer'
  | 'male_villager'
  | 'female_villager'
  | 'village_warrior'
  | 'village_swordman'
  | 'village_wizard'
  | 'skeleton'
  | 'skeleton_leader'
  | 'corrupted_armor'
  | 'orc_warrior'
  | 'rock_golem'
  | 'magma_golem'
  | 'ice_golem'
  | 'evil_sorceress';

export type NpcMotionState = 'idle' | 'walk' | 'run' | 'work' | 'attack' | 'death';

export interface NpcSlotStatus {
  slot: NpcSlot;
  label: string;
  shortLabel: string;
  defaultPath: string;
  source: 'fallback' | 'glb';
  assetName: string;
  targetHeight: number;
  hasAnimations: boolean;
  detectedClips: string[];
  loading: boolean;
  error: string | null;
}

export interface ExtractedNpcSubmeshInfo {
  id: string;
  name: string;
  partCount: number;
  hasAnimations: boolean;
  clipCount: number;
  suggestedSlot: NpcSlot | null;
  assignedSlots: NpcSlot[];
}

export interface ExtractedNpcPackSnapshot {
  packName: string | null;
  loading: boolean;
  error: string | null;
  items: ExtractedNpcSubmeshInfo[];
}

interface NpcClipMap {
  idle: THREE.AnimationClip | null;
  walk: THREE.AnimationClip | null;
  run: THREE.AnimationClip | null;
  work: THREE.AnimationClip | null;
  attack: THREE.AnimationClip | null;
  death: THREE.AnimationClip | null;
}

export interface NormalizedNpcPrototype {
  id: string;
  name: string;
  /** Wrapper centered on X/Z = (0,0), grounded at Y = 0, scaled to unit height = 1.0 */
  unitGroup: THREE.Group;
  clips: THREE.AnimationClip[];
  clipMap: NpcClipMap;
  detectedClips: string[];
  hasAnimations: boolean;
  targetHeight: number;
  /** Direct texture references owned by this prototype (disposed when prototype is disposed) */
  ownedGeometries: Set<THREE.BufferGeometry>;
  ownedMaterials: Set<THREE.Material>;
  ownedTextures: Set<THREE.Texture>;
}

interface ExtractedNpcTemplate {
  id: string;
  name: string;
  partCount: number;
  suggestedSlot: NpcSlot | null;
  prototype: NormalizedNpcPrototype;
}

const SLOT_CONFIG: Record<
  NpcSlot,
  {
    label: string;
    shortLabel: string;
    defaultPath: string;
    fallbackPaths?: string[];
    defaultHeight: number;
  }
> = {
  village_head: {
    label: 'Village Head (village_head.glb)',
    shortLabel: 'Head',
    defaultPath: './assets/npcs/village_head.glb',
    defaultHeight: 1.78,
  },
  farmer: {
    label: 'Farmer (farmer.glb)',
    shortLabel: 'Farmer',
    defaultPath: './assets/npcs/farmer.glb',
    defaultHeight: 1.74,
  },
  male_villager: {
    label: 'Male Villager (male_villager.glb)',
    shortLabel: 'Male',
    defaultPath: './assets/npcs/male_villager.glb',
    defaultHeight: 1.76,
  },
  female_villager: {
    label: 'Female Villager (female_villager.glb)',
    shortLabel: 'Female',
    defaultPath: './assets/npcs/female_villager.glb',
    defaultHeight: 1.68,
  },
  village_warrior: {
    label: 'Village Warrior (village_warrior.glb)',
    shortLabel: 'Warrior',
    defaultPath: './assets/npcs/village_warrior.glb',
    defaultHeight: 1.82,
  },
  village_swordman: {
    label: 'Road Knight / Swordman (village_swordman.glb)',
    shortLabel: 'Swordman',
    defaultPath: './assets/npcs/village_swordman.glb',
    defaultHeight: 1.82,
  },
  village_wizard: {
    label: 'Forest Wizard (village_wizard.glb)',
    shortLabel: 'Wizard',
    defaultPath: './assets/npcs/village_wizard.glb',
    defaultHeight: 1.78,
  },
  skeleton: {
    label: 'Flame Skeleton (skeleton.glb)',
    shortLabel: 'Skeleton',
    defaultPath: './assets/npcs/skeleton.glb',
    defaultHeight: 1.78,
  },
  skeleton_leader: {
    label: 'Skeleton Leader (skeleton_leader.glb)',
    shortLabel: 'Skl Ldr',
    defaultPath: './assets/npcs/skeleton_leader.glb',
    defaultHeight: 1.98,
  },
  corrupted_armor: {
    label: 'Corrupted Armor (corrupted_armor.glb)',
    shortLabel: 'Armor',
    defaultPath: './assets/npcs/corrupted_armor.glb',
    defaultHeight: 1.95,
  },
  orc_warrior: {
    label: 'Orc Warrior (orc_warrior.glb)',
    shortLabel: 'Orc',
    defaultPath: './assets/npcs/orc_warrior.glb',
    fallbackPaths: ['./assets/npcs/orc__warrior.glb'],
    defaultHeight: 2.08,
  },
  rock_golem: {
    label: 'Rock Golem (rock_golem.glb)',
    shortLabel: 'Rock Glm',
    defaultPath: './assets/npcs/rock_golem.glb',
    defaultHeight: 2.48,
  },
  magma_golem: {
    label: 'Magma Golem (magma_golem.glb)',
    shortLabel: 'Magma',
    defaultPath: './assets/npcs/magma_golem.glb',
    defaultHeight: 2.65,
  },
  ice_golem: {
    label: 'Frost Golem Boss (ice_golem.glb)',
    shortLabel: 'Frost Glm',
    defaultPath: './assets/npcs/ice_golem.glb',
    defaultHeight: 3.05,
  },
  evil_sorceress: {
    label: 'Lava Queen Boss (evil_sorceress.glb)',
    shortLabel: 'Lava Qn',
    defaultPath: './assets/npcs/evil_sorceress.glb',
    defaultHeight: 2.25,
  },
  villager: {
    label: 'Villager Fallback (villager.glb)',
    shortLabel: 'Villager',
    defaultPath: './assets/npcs/villager.glb',
    defaultHeight: 1.75,
  },
  blacksmith: {
    label: 'Blacksmith / Merchant (blacksmith.glb)',
    shortLabel: 'Smith',
    defaultPath: './assets/npcs/blacksmith.glb',
    defaultHeight: 1.78,
  },
  guard: {
    label: 'Guard Fallback (guard.glb)',
    shortLabel: 'Guard',
    defaultPath: './assets/npcs/guard.glb',
    defaultHeight: 1.82,
  },
  elder: {
    label: 'Mage / Elder Fallback (elder.glb)',
    shortLabel: 'Elder',
    defaultPath: './assets/npcs/elder.glb',
    defaultHeight: 1.75,
  },
  companion: {
    label: 'Creature / Companion (companion.glb)',
    shortLabel: 'Companion',
    defaultPath: './assets/npcs/companion.glb',
    defaultHeight: 1.72,
  },
};

export const NPC_SLOTS: NpcSlot[] = [
  'village_wizard',
  'ice_golem',
  'evil_sorceress',
  'magma_golem',
  'rock_golem',
  'orc_warrior',
  'skeleton',
  'skeleton_leader',
  'corrupted_armor',
  'village_head',
  'farmer',
  'male_villager',
  'female_villager',
  'village_warrior',
  'village_swordman',
  'villager',
  'blacksmith',
  'guard',
  'elder',
  'companion',
];

export function getNpcSlotConfig(slot: NpcSlot) {
  return SLOT_CONFIG[slot];
}

const GENERIC_NPC_NODE_RE =
  /^(sketchfab_model|rootnode|scene|sceneroot|gltf_scenerootnode|root|group|node|mesh|object|default|empty|armature|collection|polySurface|pasted|pCube|pCylinder|pSphere|cube|plane|cylinder|sphere|lambert\d*|material)([_.\-\s]*\d+)?$/i;

/**
 * Legacy Sketchfab GLTF extension plugin for Three.js r187+ (where KHR_materials_pbrSpecularGlossiness
 * was removed from core GLTFLoader). Ensures Sketchfab NPCs retain diffuse textures & materials.
 */
function createSpecularGlossinessPlugin(parser: GLTFParser): GLTFLoaderPlugin {
  return {
    name: 'KHR_materials_pbrSpecularGlossiness',
    getMaterialType(materialIndex: number) {
      const matDef = parser.json?.materials?.[materialIndex];
      if (!matDef?.extensions?.KHR_materials_pbrSpecularGlossiness) return null;
      return THREE.MeshStandardMaterial;
    },
    extendMaterialParams(materialIndex: number, materialParams: Record<string, unknown>) {
      const matDef = parser.json?.materials?.[materialIndex];
      const ext = matDef?.extensions?.KHR_materials_pbrSpecularGlossiness;
      if (!ext) return null;

      const pending: Promise<unknown>[] = [];
      const color = new THREE.Color(1, 1, 1);
      if (Array.isArray(ext.diffuseFactor)) {
        color.setRGB(
          ext.diffuseFactor[0] ?? 1,
          ext.diffuseFactor[1] ?? 1,
          ext.diffuseFactor[2] ?? 1,
          THREE.LinearSRGBColorSpace,
        );
        materialParams.opacity = ext.diffuseFactor[3] ?? 1.0;
      }
      materialParams.color = color;
      materialParams.metalness = 0.0;
      materialParams.roughness =
        typeof ext.glossinessFactor === 'number'
          ? THREE.MathUtils.clamp(1.0 - ext.glossinessFactor * 0.55, 0.35, 0.92)
          : 0.78;

      if (ext.diffuseTexture !== undefined) {
        pending.push(parser.assignTexture(materialParams, 'map', ext.diffuseTexture, THREE.SRGBColorSpace));
      }
      return Promise.all(pending);
    },
  };
}

function isValidGltfOrGlbBuffer(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 12) return false;
  const view = new DataView(buffer);
  if (view.getUint32(0, true) === 0x46546c67) return true;
  const head = new TextDecoder()
    .decode(buffer.slice(0, Math.min(256, buffer.byteLength)))
    .trimStart();
  return head.startsWith('{') && head.includes('"asset"');
}

function cleanNpcLabel(raw: string): string {
  return raw
    .replace(/pasted__+/gi, '')
    .replace(/\.[0-9]{3,}$/g, '')
    .replace(/(^|[_\s.-])(mesh|geo|geometry|mat|material|armature|rig|lod\d*)($|[_\s.-])/gi, ' ')
    .replace(/[_\-.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function resolveBestNpcLabel(obj: THREE.Object3D, root: THREE.Object3D): string {
  let curr: THREE.Object3D | null = obj;
  let fallback = '';
  while (curr && curr !== root) {
    const raw = (curr.name || '').trim();
    if (raw) {
      const cleaned = cleanNpcLabel(raw);
      if (cleaned && !GENERIC_NPC_NODE_RE.test(cleaned) && !GENERIC_NPC_NODE_RE.test(raw)) {
        if (cleaned.length >= 2) return cleaned;
      }
      if (!fallback && cleaned) fallback = cleaned;
    }
    curr = curr.parent;
  }
  return fallback;
}

function guessNpcSlotFromName(name: string): NpcSlot | null {
  const s = name.toLowerCase();
  if (/(ice[_\s-]*golem|frost[_\s-]*golem)/.test(s)) return 'ice_golem';
  if (/(magma[_\s-]*golem|lava[_\s-]*golem)/.test(s)) return 'magma_golem';
  if (/(rock[_\s-]*golem|stone[_\s-]*golem)/.test(s)) return 'rock_golem';
  if (/(evil[_\s-]*sorcer|lava[_\s-]*queen|sorceress)/.test(s)) return 'evil_sorceress';
  if (/(skeleton[_\s-]*leader|lich|bone[_\s-]*captain)/.test(s)) return 'skeleton_leader';
  if (/(skeleton|skelly)/.test(s)) return 'skeleton';
  if (/(corrupted[_\s-]*armor|dark[_\s-]*knight|death[_\s-]*knight)/.test(s)) return 'corrupted_armor';
  if (/(orc)/.test(s)) return 'orc_warrior';
  if (/(village[_\s-]*wizard|forest[_\s-]*wizard)/.test(s)) return 'village_wizard';
  if (/(village[_\s-]*head|chief|mayor)/.test(s)) return 'village_head';
  if (/(swordman|swordsman)/.test(s)) return 'village_swordman';
  if (/(village[_\s-]*warrior)/.test(s)) return 'village_warrior';
  if (/(female[_\s-]*villager|woman)/.test(s)) return 'female_villager';
  if (/(male[_\s-]*villager|man)/.test(s)) return 'male_villager';
  if (/(farmer|peasant)/.test(s)) return 'farmer';
  if (/(blacksmith|smith|forge|anvil|hammer|merchant|trader|vendor|shop|peddler|artisan|craft)/.test(s)) {
    return 'blacksmith';
  }
  if (/(guard|knight|soldier|watch|sentinel|halberd|spear|warrior|paladin|defender|shield|captain|reeve)/.test(s)) {
    return 'guard';
  }
  if (/(elder|mage|wizard|witch|sage|hermit|seer|sorcer|priest|monk|mystic|druid|scholar|scribe)/.test(s)) {
    return 'elder';
  }
  if (/(companion|creature|pet|familiar|wolf|fox|owl|hound|spirit|golem|fairy|sprite|beast|lyra|mount)/.test(s)) {
    return 'companion';
  }
  if (/(villager|townsfolk|worker|civilian|citizen|porter|baker|weaver|miller|human|char)/.test(s)) {
    return 'villager';
  }
  return null;
}

function classifyClips(clips: THREE.AnimationClip[]): { clipMap: NpcClipMap; detectedClips: string[] } {
  const clipMap: NpcClipMap = { idle: null, walk: null, run: null, work: null, attack: null, death: null };
  if (clips.length === 0) {
    return { clipMap, detectedClips: [] };
  }

  const pickByRegex = (re: RegExp, exclude = new Set<THREE.AnimationClip>()): THREE.AnimationClip | null => {
    for (const clip of clips) {
      if (exclude.has(clip)) continue;
      if (re.test(clip.name || '')) return clip;
    }
    return null;
  };

  clipMap.death = pickByRegex(/(death|die|dead|fall|collapse|ko|defeat|wither)/i);
  clipMap.attack = pickByRegex(/(attack|slash|swing|strike|hit|punch|slam|smash|cast|roar|bite|cleave)/i);
  clipMap.idle = pickByRegex(/(idle|stand|breath|wait|rest|calm|pose|look|static)/i);
  clipMap.walk = pickByRegex(/(walk|stroll|patrol|march|pace|stride|move|wander)/i);
  clipMap.run = pickByRegex(/(run|sprint|jog|dash|charge|gallop|fast|flee)/i);
  clipMap.work = pickByRegex(
    /(work|hammer|forge|smith|gather|harvest|sweep|dig|talk|wave|greet|interact|action|chop|mine)/i,
  );
  if (!clipMap.work && clipMap.attack) clipMap.work = clipMap.attack;

  // Sensible fallback if the author named the single animation "mixamo.com", "Take 001", or "ArmatureAction"
  if (!clipMap.idle && !clipMap.walk && !clipMap.run && !clipMap.work && !clipMap.attack && !clipMap.death) {
    clipMap.idle = clips[0];
  } else if (!clipMap.idle) {
    const used = new Set<THREE.AnimationClip>(
      [clipMap.walk, clipMap.run, clipMap.work, clipMap.attack, clipMap.death].filter(
        Boolean,
      ) as THREE.AnimationClip[],
    );
    clipMap.idle = clips.find((c) => !used.has(c)) ?? clips[0];
  }

  const detectedClips: string[] = [];
  if (clipMap.idle) detectedClips.push('Idle');
  if (clipMap.walk) detectedClips.push('Walk');
  if (clipMap.run) detectedClips.push('Run');
  if (clipMap.work) detectedClips.push('Work');
  if (clipMap.attack) detectedClips.push('Attack');
  if (clipMap.death) detectedClips.push('Death');

  return { clipMap, detectedClips };
}

/**
 * Computes accurate world bounding box for static OR skinned character hierarchies in bind pose.
 */
function computeAccurateWorldBox(root: THREE.Object3D): THREE.Box3 {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const tempBox = new THREE.Box3();

  root.traverse((obj) => {
    const skinned = obj as THREE.SkinnedMesh;
    if (skinned.isSkinnedMesh) {
      if (skinned.skeleton) {
        skinned.skeleton.pose();
        skinned.skeleton.update();
      }
      skinned.computeBoundingBox();
      if (skinned.boundingBox && !skinned.boundingBox.isEmpty()) {
        tempBox.copy(skinned.boundingBox).applyMatrix4(skinned.matrixWorld);
        box.union(tempBox);
        return;
      }
    }

    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry) {
      if (!mesh.geometry.boundingBox) {
        mesh.geometry.computeBoundingBox();
      }
      if (mesh.geometry.boundingBox && !mesh.geometry.boundingBox.isEmpty()) {
        tempBox.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
        box.union(tempBox);
      }
    }
  });

  if (box.isEmpty()) {
    box.setFromObject(root);
  }
  return box;
}

function collectObjectResources(
  root: THREE.Object3D,
  ownedGeometries: Set<THREE.BufferGeometry>,
  ownedMaterials: Set<THREE.Material>,
  ownedTextures: Set<THREE.Texture>,
): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;

    // Enable shadow casting & receiving across every NPC sub-mesh
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    // Skinned meshes can have stale bind-pose frustum bounds when animated by bones;
    // LivingVillageManager & engine already distance-cull NPCs efficiently.
    if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
      mesh.frustumCulled = false;
    }

    if (mesh.geometry) {
      ownedGeometries.add(mesh.geometry);
    }

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!mat) continue;
      ownedMaterials.add(mat);
      const std = mat as THREE.MeshStandardMaterial;
      const maxTexSize = getLowRamMaxTextureSize();
      if (std.map) {
        std.map.colorSpace = THREE.SRGBColorSpace;
        downscaleTextureIfNeeded(std.map, maxTexSize);
        std.map.needsUpdate = true;
        ownedTextures.add(std.map);
      }
      if (std.emissiveMap) {
        std.emissiveMap.colorSpace = THREE.SRGBColorSpace;
        downscaleTextureIfNeeded(std.emissiveMap, maxTexSize);
        std.emissiveMap.needsUpdate = true;
        ownedTextures.add(std.emissiveMap);
      }
      if (std.normalMap) {
        downscaleTextureIfNeeded(std.normalMap, maxTexSize);
        ownedTextures.add(std.normalMap);
      }
      if (std.roughnessMap) {
        downscaleTextureIfNeeded(std.roughnessMap, maxTexSize);
        ownedTextures.add(std.roughnessMap);
      }
      if (std.metalnessMap) {
        downscaleTextureIfNeeded(std.metalnessMap, maxTexSize);
        ownedTextures.add(std.metalnessMap);
      }
      if (std.aoMap) {
        downscaleTextureIfNeeded(std.aoMap, maxTexSize);
        ownedTextures.add(std.aoMap);
      }
    }
  });
}

function buildNormalizedPrototype(
  sourceRoot: THREE.Object3D,
  clips: THREE.AnimationClip[],
  id: string,
  name: string,
  targetHeight: number,
): NormalizedNpcPrototype {
  const ownedGeometries = new Set<THREE.BufferGeometry>();
  const ownedMaterials = new Set<THREE.Material>();
  const ownedTextures = new Set<THREE.Texture>();

  // Wrap inside unitGroup so SkeletonUtils.clone(unitGroup) preserves X/Z centering,
  // bottom Y=0 grounding, and unit height = 1.0 automatically at any slot targetHeight!
  const unitGroup = new THREE.Group();
  unitGroup.name = `npc_proto_${id}`;

  const charMount = new THREE.Group();
  charMount.add(sourceRoot);
  unitGroup.add(charMount);

  const box = computeAccurateWorldBox(unitGroup);
  if (box.isEmpty()) {
    throw new Error('No renderable character geometry found inside .glb file.');
  }

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const rawHeight = Math.max(0.001, size.y);
  const unitScale = 1 / rawHeight;

  // Offset source inside charMount so bottom is at Y = 0 and X/Z center is at (0, 0),
  // then scale charMount uniformly to unit height = 1.0
  sourceRoot.position.x -= center.x;
  sourceRoot.position.y -= box.min.y;
  sourceRoot.position.z -= center.z;
  charMount.scale.setScalar(unitScale);
  unitGroup.updateMatrixWorld(true);

  collectObjectResources(unitGroup, ownedGeometries, ownedMaterials, ownedTextures);

  const { clipMap, detectedClips } = classifyClips(clips);

  return {
    id,
    name,
    unitGroup,
    clips,
    clipMap,
    detectedClips,
    hasAnimations: clips.length > 0,
    targetHeight,
    ownedGeometries,
    ownedMaterials,
    ownedTextures,
  };
}

function disposePrototype(proto: NormalizedNpcPrototype, clearResources = true): void {
  if (!clearResources) return;
  for (const g of proto.ownedGeometries) g.dispose();
  for (const m of proto.ownedMaterials) m.dispose();
  for (const t of proto.ownedTextures) t.dispose();
  proto.ownedGeometries.clear();
  proto.ownedMaterials.clear();
  proto.ownedTextures.clear();
}

function countRenderableMeshes(root: THREE.Object3D): number {
  let count = 0;
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry) {
      const pos = mesh.geometry.getAttribute('position');
      if (pos && pos.count > 0) count++;
    }
  });
  return count;
}

function findEffectiveNpcRoot(root: THREE.Object3D): THREE.Object3D {
  let curr: THREE.Object3D = root;
  while (curr.children.length === 1) {
    const only = curr.children[0];
    if ((curr as THREE.Mesh).isMesh) break;
    // Stop before descending into a single character node that contains bones + meshes
    const childHasBoneOrSkinned = only.children.some(
      (c) => (c as THREE.Bone).isBone || (c as THREE.SkinnedMesh).isSkinnedMesh,
    );
    if (childHasBoneOrSkinned) break;
    curr = only;
  }
  return curr;
}

/**
 * Filters AnimationClips so an extracted character from a multi-NPC pack keeps
 * only the clips & tracks targeting nodes present in its own hierarchy.
 */
function filterClipsForSubtree(
  subtree: THREE.Object3D,
  allClips: THREE.AnimationClip[],
): THREE.AnimationClip[] {
  if (allClips.length === 0) return [];
  const nodeNames = new Set<string>();
  subtree.traverse((obj) => {
    if (obj.name) nodeNames.add(obj.name);
  });

  const result: THREE.AnimationClip[] = [];
  for (const clip of allClips) {
    const matchingTracks = clip.tracks.filter((track) => {
      const dotIdx = track.name.indexOf('.');
      const targetPart = dotIdx >= 0 ? track.name.slice(0, dotIdx) : track.name;
      // Handle property binding paths like "Armature/Hips.quaternion" or "Bone_01.position"
      const slashLast = targetPart.split('/').pop() ?? targetPart;
      return nodeNames.has(targetPart) || nodeNames.has(slashLast);
    });
    if (matchingTracks.length > 0) {
      result.push(new THREE.AnimationClip(clip.name, clip.duration, matchingTracks, clip.blendMode));
    }
  }
  return result;
}

/**
 * Splits a multi-NPC `.glb` pack into individual normalized prototypes while keeping
 * skeletal rigs and matching AnimationClips intact!
 */
function splitNpcSceneIntoTemplates(
  scene: THREE.Object3D,
  animations: THREE.AnimationClip[],
  packSeed: number,
  defaultHeight: number,
  allowSplit = true,
): ExtractedNpcTemplate[] {
  scene.updateMatrixWorld(true);
  const totalMeshes = countRenderableMeshes(scene);
  if (totalMeshes === 0) {
    throw new Error('No renderable mesh geometry found inside .glb file.');
  }

  if (!allowSplit) {
    const cloned = SkeletonUtils.clone(scene);
    const label = resolveBestNpcLabel(scene, scene) || 'Custom NPC';
    const proto = buildNormalizedPrototype(cloned, animations, `npc_pack_${packSeed}_0`, label, defaultHeight);
    return [
      {
        id: proto.id,
        name: proto.name,
        partCount: totalMeshes,
        suggestedSlot: guessNpcSlotFromName(label),
        prototype: proto,
      },
    ];
  }

  const effectiveRoot = findEffectiveNpcRoot(scene);

  interface CandidateGroup {
    nodes: THREE.Object3D[];
    box: THREE.Box3;
    center: THREE.Vector3;
    size: THREE.Vector3;
    name: string;
    partCount: number;
  }

  const directGroups: CandidateGroup[] = [];
  for (const child of effectiveRoot.children) {
    const partCount = countRenderableMeshes(child);
    if (partCount === 0) continue;
    const box = computeAccurateWorldBox(child);
    if (box.isEmpty()) continue;
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    if (size.x + size.y + size.z < 1e-4) continue;

    const rawName = cleanNpcLabel(child.name || '');
    const bestName =
      rawName && !GENERIC_NPC_NODE_RE.test(rawName)
        ? rawName
        : resolveBestNpcLabel(child, scene) || `NPC ${directGroups.length + 1}`;
    directGroups.push({
      nodes: [child],
      box,
      center,
      size,
      name: bestName,
      partCount,
    });
  }

  // Determine whether directGroups represent multiple distinct characters placed side-by-side
  // vs body parts of ONE single character (e.g., Head + Torso + Legs + Armature).
  let shouldTreatAsMultiPack = false;
  if (directGroups.length > 1) {
    // Check horizontal separation between group centers relative to widths
    let separatedPairs = 0;
    let totalPairs = 0;
    for (let i = 0; i < directGroups.length; i++) {
      for (let j = i + 1; j < directGroups.length; j++) {
        totalPairs++;
        const a = directGroups[i];
        const b = directGroups[j];
        const distXZ = Math.hypot(a.center.x - b.center.x, a.center.z - b.center.z);
        const avgExtent =
          Math.max(0.05, Math.max(a.size.x, a.size.z) * 0.45) +
          Math.max(0.05, Math.max(b.size.x, b.size.z) * 0.45);
        // Also check if both groups are roughly full-figure height (e.g. > 55% of tallest group)
        const overlapX = a.box.min.x <= b.box.max.x && a.box.max.x >= b.box.min.x;
        const overlapZ = a.box.min.z <= b.box.max.z && a.box.max.z >= b.box.min.z;
        if (distXZ > avgExtent && !(overlapX && overlapZ)) {
          separatedPairs++;
        }
      }
    }
    const minPartHeight = Math.min(...directGroups.map((g) => g.size.y));
    const maxPartHeight = Math.max(0.001, ...directGroups.map((g) => g.size.y));
    const mostlyFullCharacters = minPartHeight / maxPartHeight > 0.35;
    if (separatedPairs >= Math.max(1, Math.floor(totalPairs * 0.45)) && mostlyFullCharacters) {
      shouldTreatAsMultiPack = true;
    }
  }

  // Filter out giant showcase floor backdrop planes in multi-NPC packs
  let activeGroups = directGroups;
  if (shouldTreatAsMultiPack && directGroups.length >= 3) {
    const totalBox = new THREE.Box3();
    for (const g of directGroups) totalBox.union(g.box);
    const totalSize = new THREE.Vector3();
    totalBox.getSize(totalSize);
    const totalArea = Math.max(1e-5, totalSize.x * totalSize.z);
    const filtered = directGroups.filter((g) => {
      const area = g.size.x * g.size.z;
      const maxH = Math.max(g.size.x, g.size.z);
      return !(area > totalArea * 0.65 && g.size.y < maxH * 0.06);
    });
    if (filtered.length > 1) activeGroups = filtered;
  }

  if (!shouldTreatAsMultiPack || activeGroups.length <= 1) {
    const cloned = SkeletonUtils.clone(scene);
    const label = resolveBestNpcLabel(scene, scene) || 'Custom NPC';
    const proto = buildNormalizedPrototype(cloned, animations, `npc_pack_${packSeed}_0`, label, defaultHeight);
    return [
      {
        id: proto.id,
        name: proto.name,
        partCount: totalMeshes,
        suggestedSlot: guessNpcSlotFromName(label),
        prototype: proto,
      },
    ];
  }

  // Sort left-to-right / front-to-back
  activeGroups.sort((a, b) => {
    const rowDiff = Math.round((a.center.z - b.center.z) / 1.5);
    if (rowDiff !== 0) return rowDiff;
    return a.center.x - b.center.x;
  });

  const usedNames = new Map<string, number>();
  const templates: ExtractedNpcTemplate[] = [];

  activeGroups.forEach((grp, idx) => {
    const wrapper = new THREE.Group();
    const srcNode = grp.nodes[0];
    // Preserve parent world rotation/scale of effectiveRoot while extracting individual child
    const childClone = SkeletonUtils.clone(srcNode);
    const worldPos = new THREE.Vector3();
    const worldQuat = new THREE.Quaternion();
    const worldScale = new THREE.Vector3();
    srcNode.matrixWorld.decompose(worldPos, worldQuat, worldScale);
    childClone.position.copy(worldPos);
    childClone.quaternion.copy(worldQuat);
    childClone.scale.copy(worldScale);
    wrapper.add(childClone);

    const subClips = filterClipsForSubtree(childClone, animations);
    const clipsToUse = subClips.length > 0 ? subClips : animations;

    const baseName = grp.name || `Character ${idx + 1}`;
    const prevCount = usedNames.get(baseName.toLowerCase()) ?? 0;
    usedNames.set(baseName.toLowerCase(), prevCount + 1);
    const displayName = prevCount > 0 ? `${baseName} (${prevCount + 1})` : baseName;
    const id = `npc_pack_${packSeed}_${idx}`;

    const proto = buildNormalizedPrototype(wrapper, clipsToUse, id, displayName, defaultHeight);
    templates.push({
      id,
      name: displayName,
      partCount: grp.partCount,
      suggestedSlot: guessNpcSlotFromName(displayName),
      prototype: proto,
    });
  });

  return templates;
}

/**
 * Gently relaxes static / T-pose models (e.g. farmer.glb, village_head.glb, village_wizard.glb)
 * by scanning arm/shoulder bones and lowering arms naturally beside the torso.
 */
interface RelaxedBoneRef {
  bone: THREE.Object3D;
  side: -1 | 1;
  baseZ: number;
  baseX: number;
}

function findArmBonesForTPoseRelaxation(root: THREE.Object3D): RelaxedBoneRef[] {
  const list: RelaxedBoneRef[] = [];
  root.traverse((obj) => {
    const bone = obj as THREE.Bone;
    if (!bone.isBone && !/shoulder|clavicle|upperarm|upper_arm|arm/i.test(obj.name || '')) return;
    const n = (obj.name || '').toLowerCase();
    if (/forearm|lower|hand|finger|thumb|wrist/.test(n)) return;
    if (!/(shoulder|clavicle|upper.?arm|bicep|arm_?1|l_?arm|r_?arm|arm\.?l|arm\.?r)/.test(n)) return;

    let side: -1 | 1 | 0 = 0;
    if (/(left|[_\.\-]l$|[_\.\-]l[_\.\-]|^l_|_l_|mixamorigleft)/.test(n)) side = 1;
    else if (/(right|[_\.\-]r$|[_\.\-]r[_\.\-]|^r_|_r_|mixamorigright)/.test(n)) side = -1;
    if (side === 0) return;

    const amount = /clavicle|shoulder/.test(n) ? 0.36 : 0.72;
    list.push({
      bone: obj,
      side,
      baseZ: obj.rotation.z - side * amount,
      baseX: obj.rotation.x + 0.08,
    });
  });
  return list;
}

/**
 * Runtime controller for an individual spawned NPC / enemy / boss instance built with SkeletonUtils.clone().
 * Shares geometry, materials & textures with the prototype, runs its own THREE.AnimationMixer
 * with smooth crossFading between Idle / Walk / Run / Work / Attack / Death, relaxes static T-poses,
 * and falls back to procedural breathing, head-bob, walking tilt, and kneeling death collapse.
 */
export class NpcModelInstanceController {
  public readonly root = new THREE.Group();
  public readonly visualRoot: THREE.Object3D;
  private readonly mixer: THREE.AnimationMixer | null = null;
  private readonly actions: Partial<Record<NpcMotionState, THREE.AnimationAction>> = {};
  public readonly hasRigAnimations: boolean;
  private currentAction: THREE.AnimationAction | null = null;
  private currentState: NpcMotionState = 'idle';
  private targetHeight: number;
  private relaxedBones: RelaxedBoneRef[] = [];
  private attackOneShotTimer = 0;
  private deathPlayed = false;
  private disposed = false;

  constructor(prototype: NormalizedNpcPrototype, targetHeight?: number) {
    this.targetHeight = targetHeight ?? prototype.targetHeight;
    this.hasRigAnimations = prototype.hasAnimations;

    // Memory-safe cloning: SkeletonUtils.clone creates independent bones & skeletons
    // while sharing BufferGeometry, Materials, and Textures across all instances!
    this.visualRoot = SkeletonUtils.clone(prototype.unitGroup);
    this.visualRoot.scale.setScalar(this.targetHeight);
    this.root.add(this.visualRoot);

    if (prototype.hasAnimations) {
      this.mixer = new THREE.AnimationMixer(this.visualRoot);
      const states: NpcMotionState[] = ['idle', 'walk', 'run', 'work', 'attack', 'death'];
      for (const st of states) {
        const clip = prototype.clipMap[st];
        if (clip) {
          const act = this.mixer.clipAction(clip);
          if (st === 'death') {
            act.setLoop(THREE.LoopOnce, 1);
            act.clampWhenFinished = true;
          } else if (st === 'attack') {
            act.setLoop(THREE.LoopOnce, 1);
          }
          this.actions[st] = act;
        }
      }

      const startAction = this.resolveActionForState('idle').action;
      if (startAction) {
        startAction.reset().play();
        this.currentAction = startAction;
      }
    } else {
      this.relaxedBones = findArmBonesForTPoseRelaxation(this.visualRoot);
      for (const b of this.relaxedBones) {
        b.bone.rotation.z = b.baseZ;
        b.bone.rotation.x = b.baseX;
      }
    }
  }

  public setTargetHeight(height: number): void {
    this.targetHeight = THREE.MathUtils.clamp(height, 0.55, 4.2);
    this.visualRoot.scale.setScalar(this.targetHeight);
  }

  public triggerAttack(): void {
    this.attackOneShotTimer = 0.45;
    const attackAct = this.actions.attack ?? this.actions.work;
    if (this.mixer && attackAct && !this.deathPlayed) {
      attackAct.reset();
      attackAct.setLoop(THREE.LoopOnce, 1);
      attackAct.setEffectiveWeight(1.0);
      attackAct.play();
      if (this.currentAction && this.currentAction !== attackAct) {
        this.currentAction.crossFadeTo(attackAct, 0.14, true);
      }
      this.currentAction = attackAct;
    }
  }

  public triggerDeath(): void {
    if (this.deathPlayed) return;
    this.deathPlayed = true;
    const deathAct = this.actions.death;
    if (this.mixer && deathAct) {
      deathAct.reset();
      deathAct.setLoop(THREE.LoopOnce, 1);
      deathAct.clampWhenFinished = true;
      deathAct.setEffectiveWeight(1.0);
      deathAct.play();
      if (this.currentAction && this.currentAction !== deathAct) {
        this.currentAction.crossFadeTo(deathAct, 0.18, true);
      }
      this.currentAction = deathAct;
    }
  }

  public updateDeathCollapse(dt: number, dp: number): void {
    if (this.disposed) return;
    if (!this.deathPlayed) this.triggerDeath();
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    if (this.mixer && this.actions.death) {
      this.mixer.update(safeDt);
      return;
    }
    // Fallback graceful kneel / withering collapse for models without Death clip
    const h = this.targetHeight;
    this.visualRoot.position.y = THREE.MathUtils.lerp(0, -0.34 * h, dp);
    this.visualRoot.rotation.x = THREE.MathUtils.lerp(0, 1.15, dp);
    this.visualRoot.scale.set(h, h * THREE.MathUtils.lerp(1, 0.85, dp), h);
  }

  private resolveActionForState(
    state: NpcMotionState,
  ): { action: THREE.AnimationAction | null; timeScale: number; missingMotion: boolean } {
    if (state === 'death') {
      return { action: this.actions.death ?? null, timeScale: 1.0, missingMotion: !this.actions.death };
    }
    if (state === 'attack') {
      if (this.actions.attack) return { action: this.actions.attack, timeScale: 1.1, missingMotion: false };
      if (this.actions.work) return { action: this.actions.work, timeScale: 1.15, missingMotion: false };
      return { action: this.actions.idle ?? null, timeScale: 1.0, missingMotion: true };
    }
    if (state === 'run') {
      if (this.actions.run) return { action: this.actions.run, timeScale: 1.0, missingMotion: false };
      if (this.actions.walk) return { action: this.actions.walk, timeScale: 1.48, missingMotion: false };
      return { action: this.actions.idle ?? null, timeScale: 1.0, missingMotion: true };
    }
    if (state === 'walk') {
      if (this.actions.walk) return { action: this.actions.walk, timeScale: 1.0, missingMotion: false };
      if (this.actions.run) return { action: this.actions.run, timeScale: 0.65, missingMotion: false };
      return { action: this.actions.idle ?? null, timeScale: 1.0, missingMotion: true };
    }
    if (state === 'work') {
      if (this.actions.work) return { action: this.actions.work, timeScale: 1.0, missingMotion: false };
      return { action: this.actions.idle ?? null, timeScale: 1.0, missingMotion: true };
    }
    return { action: this.actions.idle ?? null, timeScale: 1.0, missingMotion: false };
  }

  public update(
    dt: number,
    elapsed: number,
    state: NpcMotionState,
    phase = 0,
    speedRatio = 1,
  ): void {
    if (this.disposed) return;
    if (this.deathPlayed) {
      if (this.mixer) this.mixer.update(Math.min(0.05, Math.max(0.001, dt)));
      return;
    }

    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const t = elapsed + phase;
    let effectiveState = state;
    if (this.attackOneShotTimer > 0) {
      this.attackOneShotTimer = Math.max(0, this.attackOneShotTimer - safeDt);
      effectiveState = 'attack';
    }

    let applyProceduralOverlay = !this.hasRigAnimations;

    if (this.mixer) {
      const resolved = this.resolveActionForState(effectiveState);
      const nextAction = resolved.action;
      if (nextAction) {
        nextAction.timeScale =
          effectiveState === 'walk' || effectiveState === 'run'
            ? resolved.timeScale * THREE.MathUtils.clamp(speedRatio, 0.72, 1.35)
            : resolved.timeScale;

        if (nextAction !== this.currentAction) {
          nextAction.reset();
          nextAction.setEffectiveWeight(1.0);
          nextAction.play();
          if (this.currentAction) {
            this.currentAction.crossFadeTo(nextAction, 0.22, true);
          }
          this.currentAction = nextAction;
        }
      }
      this.mixer.update(safeDt);
      applyProceduralOverlay = resolved.missingMotion;
    }

    // Apply subtle arm swing/breathing to relaxed static T-pose bones
    if (this.relaxedBones.length > 0) {
      const walkSwing = effectiveState === 'walk' || effectiveState === 'run' ? Math.sin(t * 6.4) * 0.22 : 0;
      const breathArm = Math.sin(t * 2.15) * 0.04;
      for (const b of this.relaxedBones) {
        b.bone.rotation.z = b.baseZ + b.side * breathArm;
        b.bone.rotation.x = b.baseX + b.side * walkSwing;
      }
    }

    if (applyProceduralOverlay) {
      const h = this.targetHeight;
      if (effectiveState === 'attack') {
        const lunge = Math.sin((1 - this.attackOneShotTimer / 0.45) * Math.PI);
        this.visualRoot.position.y = lunge * 0.09;
        this.visualRoot.rotation.x = 0.26 * lunge;
        this.visualRoot.rotation.z = 0;
        this.visualRoot.scale.setScalar(h);
      } else if (effectiveState === 'walk' || effectiveState === 'run') {
        const freq = effectiveState === 'run' ? 9.8 : 6.4;
        const bobAmp = effectiveState === 'run' ? 0.068 : 0.042;
        const tiltAmp = effectiveState === 'run' ? 0.075 : 0.046;
        const stride = Math.sin(t * freq);
        this.visualRoot.position.y = Math.abs(stride) * bobAmp;
        this.visualRoot.rotation.z = stride * tiltAmp;
        this.visualRoot.rotation.x = effectiveState === 'run' ? 0.13 : 0.055;
        this.visualRoot.scale.set(h, h * (1 + Math.sin(t * 2.2) * 0.012), h);
      } else if (effectiveState === 'work') {
        const pulse = Math.sin(t * 4.2);
        this.visualRoot.position.y = Math.max(0, pulse) * 0.028;
        this.visualRoot.rotation.x = 0.07 + pulse * 0.065;
        this.visualRoot.rotation.y = Math.sin(t * 2.3) * 0.085;
        this.visualRoot.rotation.z = Math.cos(t * 2.3) * 0.025;
        this.visualRoot.scale.set(h, h * (1 + Math.sin(t * 2.6) * 0.018), h);
      } else {
        const breath = Math.sin(t * 2.15);
        this.visualRoot.position.y = 0;
        this.visualRoot.rotation.x = breath * 0.018;
        this.visualRoot.rotation.y = Math.sin(t * 0.85) * 0.04;
        this.visualRoot.rotation.z = Math.cos(t * 1.1) * 0.016;
        this.visualRoot.scale.set(h * (1 - breath * 0.006), h * (1 + breath * 0.015), h * (1 - breath * 0.006));
      }
    } else {
      this.visualRoot.position.set(0, 0, 0);
      this.visualRoot.rotation.set(0, 0, 0);
      this.visualRoot.scale.setScalar(this.targetHeight);
    }

    this.currentState = effectiveState;
  }

  public getState(): NpcMotionState {
    return this.currentState;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.mixer) {
      this.mixer.stopAllAction();
      this.mixer.uncacheRoot(this.visualRoot);
    }
    this.root.remove(this.visualRoot);
  }
}

// =========================================================================
// OVERHEAD FLOATING HEALTH BARS FOR STANDARD MOBS (Camera-Facing Sprite)
// =========================================================================

export interface OverheadHealthBar {
  sprite: THREE.Sprite;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
  lastRatio: number;
}

export function createOverheadHealthBar(yOffset = 2.35): OverheadHealthBar {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 10;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.position.set(0, yOffset, 0);
  sprite.scale.set(1.25, 0.2, 1);
  const bar: OverheadHealthBar = { sprite, canvas, ctx, tex, lastRatio: -1 };
  updateOverheadHealthBar(bar, 1);
  return bar;
}

export function updateOverheadHealthBar(bar: OverheadHealthBar | undefined, ratio: number): void {
  if (!bar) return;
  const r = THREE.MathUtils.clamp(ratio, 0, 1);
  if (Math.abs(r - bar.lastRatio) < 0.015) return;
  bar.lastRatio = r;
  const { ctx, canvas } = bar;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = 'rgba(7, 8, 20, 0.88)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#3c4d82';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, canvas.width - 1, canvas.height - 1);
  const innerW = canvas.width - 4;
  ctx.fillStyle = '#2b0d17';
  ctx.fillRect(2, 2, innerW, canvas.height - 4);
  if (r > 0) {
    ctx.fillStyle = r > 0.45 ? '#e63956' : r > 0.22 ? '#ff7c38' : '#ff2e4d';
    ctx.fillRect(2, 2, Math.max(1, Math.round(innerW * r)), canvas.height - 4);
  }
  bar.tex.needsUpdate = true;
}

export function disposeOverheadHealthBar(bar: OverheadHealthBar | undefined): void {
  if (!bar) return;
  bar.sprite.parent?.remove(bar.sprite);
  bar.tex.dispose();
  (bar.sprite.material as THREE.SpriteMaterial).dispose();
}

export class NpcAssetRegistry {
  private loader = new GLTFLoader();
  private prototypes = new Map<NpcSlot, NormalizedNpcPrototype>();
  private statuses = new Map<NpcSlot, NpcSlotStatus>();
  private listeners = new Set<() => void>();
  private probedSlots = new Set<NpcSlot>();
  private probeChain: Promise<void> = Promise.resolve();
  private assetsRevision = 0;

  // Multi-NPC Pack Auto-Splitter state
  private packSeed = 0;
  private packName: string | null = null;
  private packLoading = false;
  private packError: string | null = null;
  private packTemplates: ExtractedNpcTemplate[] = [];
  private slotAssignedPackItemId = new Map<NpcSlot, string>();

  constructor() {
    this.loader.register(createSpecularGlossinessPlugin);

    for (const slot of NPC_SLOTS) {
      const cfg = SLOT_CONFIG[slot];
      this.statuses.set(slot, {
        slot,
        label: cfg.label,
        shortLabel: cfg.shortLabel,
        defaultPath: cfg.defaultPath,
        source: 'fallback',
        assetName: 'Procedural Gridd Rig',
        targetHeight: cfg.defaultHeight,
        hasAnimations: false,
        detectedClips: [],
        loading: false,
        error: null,
      });
    }
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    for (const fn of this.listeners) {
      fn();
    }
  }

  public getAssetsRevision(): number {
    return this.assetsRevision;
  }

  public getPrototype(slot: NpcSlot): NormalizedNpcPrototype | undefined {
    return this.prototypes.get(slot);
  }

  /** Resolves the highest-priority loaded .glb slot from a list of candidates */
  public resolveSlot(...candidates: NpcSlot[]): NpcSlot | null {
    for (const slot of candidates) {
      if (this.prototypes.has(slot)) return slot;
    }
    return null;
  }

  public createInstance(slot: NpcSlot): NpcModelInstanceController | null {
    const proto = this.prototypes.get(slot);
    if (!proto) return null;
    const status = this.statuses.get(slot);
    return new NpcModelInstanceController(proto, status?.targetHeight ?? proto.targetHeight);
  }

  public getStatusSnapshot(): NpcSlotStatus[] {
    return NPC_SLOTS.map((slot) => ({
      ...this.statuses.get(slot)!,
      detectedClips: [...this.statuses.get(slot)!.detectedClips],
    }));
  }

  public getExtractedPackSnapshot(): ExtractedNpcPackSnapshot {
    return {
      packName: this.packName,
      loading: this.packLoading,
      error: this.packError,
      items: this.packTemplates.map((tpl) => {
        const assignedSlots: NpcSlot[] = [];
        for (const slot of NPC_SLOTS) {
          if (this.slotAssignedPackItemId.get(slot) === tpl.id) {
            assignedSlots.push(slot);
          }
        }
        return {
          id: tpl.id,
          name: tpl.name,
          partCount: tpl.partCount,
          hasAnimations: tpl.prototype.hasAnimations,
          clipCount: tpl.prototype.clips.length,
          suggestedSlot: tpl.suggestedSlot,
          assignedSlots,
        };
      }),
    };
  }

  public setSlotTargetHeight(slot: NpcSlot, height: number): void {
    const clamped = THREE.MathUtils.clamp(Number(height.toFixed(2)), 0.7, 4.2);
    const status = this.statuses.get(slot)!;
    status.targetHeight = clamped;
    const proto = this.prototypes.get(slot);
    if (proto) {
      proto.targetHeight = clamped;
    }
    this.assetsRevision += 1;
    this.notify();
  }

  /**
   * Probes specific NPC/enemy/boss slots sequentially with a brief yield between parses
   * so low-memory mobile devices never hit peak RAM spikes decoding 15+ GLBs at once.
   */
  public probeSlots(slots: NpcSlot[]): Promise<void> {
    const pending = slots.filter((slot) => !this.probedSlots.has(slot));
    if (pending.length === 0) return this.probeChain;
    for (const slot of pending) {
      this.probedSlots.add(slot);
    }
    this.probeChain = this.probeChain.then(async () => {
      for (const slot of pending) {
        const cfg = SLOT_CONFIG[slot];
        const status = this.statuses.get(slot);
        if (!status || status.source === 'glb') continue;
        status.loading = true;
        this.notify();
        try {
          const candidates = [cfg.defaultPath, ...(cfg.fallbackPaths ?? [])];
          let loadedBuf: ArrayBuffer | null = null;
          let loadedName = cfg.defaultPath.split('/').pop() || `${slot}.glb`;
          for (const candidate of candidates) {
            try {
              const res = await fetch(candidate, { cache: 'no-cache' });
              if (!res.ok) continue;
              const contentType = res.headers.get('content-type') || '';
              if (contentType.includes('text/html')) continue;
              const buf = await res.arrayBuffer();
              if (!isValidGltfOrGlbBuffer(buf)) continue;
              loadedBuf = buf;
              loadedName = candidate.split('/').pop() || loadedName;
              break;
            } catch {
              continue;
            }
          }
          if (!loadedBuf) {
            status.loading = false;
            this.notify();
            continue;
          }
          await this.parseBufferIntoSlot(slot, loadedBuf, loadedName, false);
        } catch {
          status.loading = false;
          this.notify();
        }
        await new Promise((r) => window.setTimeout(r, 40));
      }
    });
    return this.probeChain;
  }

  /**
   * Probes all public/assets/npcs/*.glb sequentially (used on explicit request).
   */
  public async probeDefaultAssets(): Promise<void> {
    await this.probeSlots(NPC_SLOTS);
  }

  public async loadFromUrl(slot: NpcSlot, url: string): Promise<void> {
    const trimmed = url.trim();
    if (!trimmed) return;
    const status = this.statuses.get(slot)!;
    status.loading = true;
    status.error = null;
    this.notify();

    try {
      const res = await fetch(trimmed);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} loading NPC model`);
      }
      const buf = await res.arrayBuffer();
      if (!isValidGltfOrGlbBuffer(buf)) {
        throw new Error('File is not a valid .glb or .gltf model.');
      }
      const labelName = trimmed.split('/').pop()?.split('?')[0] || `${slot}.glb`;
      await this.parseBufferIntoSlot(slot, buf, labelName, true);
    } catch (err) {
      status.loading = false;
      status.error = err instanceof Error ? err.message : 'Failed to load NPC URL';
      this.notify();
    }
  }

  public async loadFromFile(slot: NpcSlot, file: File): Promise<{ splitCount: number }> {
    const status = this.statuses.get(slot)!;
    status.loading = true;
    status.error = null;
    this.notify();

    const objectUrl = URL.createObjectURL(file);
    try {
      const splitCount = await new Promise<number>((resolve, reject) => {
        this.loader.load(
          objectUrl,
          (gltf) => {
            try {
              const count = this.commitLoadedScene(
                slot,
                gltf.scene,
                gltf.animations ?? [],
                file.name,
                true,
              );
              resolve(count);
            } catch (err) {
              reject(err);
            }
          },
          undefined,
          (err) => {
            reject(err instanceof Error ? err : new Error('Failed to load .glb/.gltf NPC file'));
          },
        );
      });
      return { splitCount };
    } catch (err) {
      status.loading = false;
      status.error = err instanceof Error ? err.message : 'Failed to parse .glb/.gltf NPC file';
      this.notify();
      return { splitCount: 0 };
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  public async loadPackFromFile(file: File): Promise<number> {
    this.packLoading = true;
    this.packError = null;
    this.packName = file.name;
    this.notify();

    const objectUrl = URL.createObjectURL(file);
    try {
      const count = await new Promise<number>((resolve, reject) => {
        this.loader.load(
          objectUrl,
          (gltf) => {
            try {
              this.packSeed += 1;
              const templates = splitNpcSceneIntoTemplates(
                gltf.scene,
                gltf.animations ?? [],
                this.packSeed,
                1.75,
                true,
              );
              this.replacePackTemplates(file.name, templates);
              this.packLoading = false;
              this.packError = null;
              this.notify();
              resolve(templates.length);
            } catch (err) {
              reject(err);
            }
          },
          undefined,
          (err) => {
            reject(err instanceof Error ? err : new Error('Failed to load NPC pack .glb/.gltf'));
          },
        );
      });
      return count;
    } catch (err) {
      this.packLoading = false;
      this.packError = err instanceof Error ? err.message : 'Failed to split NPC pack';
      this.notify();
      return 0;
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  public assignPackItemToSlot(itemId: string, slot: NpcSlot): boolean {
    const template = this.packTemplates.find((t) => t.id === itemId);
    if (!template) return false;

    const status = this.statuses.get(slot)!;
    const cloneProto = this.clonePrototypeForSlot(template.prototype, status.targetHeight);
    this.commitPrototypeToSlot(
      slot,
      cloneProto,
      `${template.name} (${this.packName ?? 'Pack'})`,
      itemId,
    );
    return true;
  }

  public autoAssignPack(): number {
    if (this.packTemplates.length === 0) return 0;
    let assigned = 0;

    for (const slot of NPC_SLOTS) {
      const match = this.packTemplates.find((t) => t.suggestedSlot === slot);
      if (match) {
        const status = this.statuses.get(slot)!;
        const cloneProto = this.clonePrototypeForSlot(match.prototype, status.targetHeight);
        this.commitPrototypeToSlot(
          slot,
          cloneProto,
          `${match.name} (${this.packName ?? 'Pack'})`,
          match.id,
          false,
        );
        assigned++;
      }
    }

    if (assigned > 0) {
      this.assetsRevision += 1;
      this.notify();
    }
    return assigned;
  }

  public clearExtractedPack(): void {
    this.disposePackTemplates();
    this.packName = null;
    this.packLoading = false;
    this.packError = null;
    this.slotAssignedPackItemId.clear();
    this.notify();
  }

  private clonePrototypeForSlot(
    src: NormalizedNpcPrototype,
    targetHeight: number,
  ): NormalizedNpcPrototype {
    const clonedUnit = SkeletonUtils.clone(src.unitGroup) as THREE.Group;
    // Share textures/materials/geometries safely (so we mark ownedSets empty on derived clones
    // while packTemplate retains ownership of shared GPU resources until pack cleared)
    return {
      id: src.id,
      name: src.name,
      unitGroup: clonedUnit,
      clips: src.clips,
      clipMap: src.clipMap,
      detectedClips: [...src.detectedClips],
      hasAnimations: src.hasAnimations,
      targetHeight,
      ownedGeometries: new Set(),
      ownedMaterials: new Set(),
      ownedTextures: new Set(),
    };
  }

  private replacePackTemplates(packName: string, templates: ExtractedNpcTemplate[]): void {
    this.disposePackTemplates();
    this.packName = packName;
    this.packTemplates = templates;
    this.slotAssignedPackItemId.clear();
  }

  private disposePackTemplates(): void {
    for (const tpl of this.packTemplates) {
      // Only dispose if not actively referenced via cloned unit; if slot used a derived clone
      // with empty owned sets, wait until slot resets or dispose safely?
      // Actually if we clone materials/geometries OR let pack templates own shared resources only
      // while pack is open: to avoid breaking an active slot when user clicks "Clear Pack",
      // keep resources alive if any slot is still assigned from this pack!
      const stillInUse = Array.from(this.slotAssignedPackItemId.values()).includes(tpl.id);
      if (!stillInUse) {
        disposePrototype(tpl.prototype, true);
      }
    }
    this.packTemplates = [];
  }

  private commitPrototypeToSlot(
    slot: NpcSlot,
    proto: NormalizedNpcPrototype,
    assetName: string,
    packItemId: string | null,
    emit = true,
  ): void {
    const prev = this.prototypes.get(slot);
    if (prev) {
      disposePrototype(prev, prev.ownedGeometries.size > 0);
    }

    const status = this.statuses.get(slot)!;
    proto.targetHeight = status.targetHeight;
    this.prototypes.set(slot, proto);

    if (packItemId) {
      this.slotAssignedPackItemId.set(slot, packItemId);
    } else {
      this.slotAssignedPackItemId.delete(slot);
    }

    status.source = 'glb';
    status.assetName = assetName;
    status.hasAnimations = proto.hasAnimations;
    status.detectedClips = [...proto.detectedClips];
    status.loading = false;
    status.error = null;

    if (emit) {
      this.assetsRevision += 1;
      this.notify();
    }
  }

  private commitLoadedScene(
    slot: NpcSlot,
    scene: THREE.Object3D,
    animations: THREE.AnimationClip[],
    assetName: string,
    allowSplit = true,
  ): number {
    this.packSeed += 1;
    const status = this.statuses.get(slot)!;
    const templates = splitNpcSceneIntoTemplates(
      scene,
      animations,
      this.packSeed,
      status.targetHeight,
      allowSplit,
    );

    if (templates.length > 1) {
      this.replacePackTemplates(assetName, templates);
      this.packLoading = false;
      this.packError = null;

      const matching = templates.filter((t) => t.suggestedSlot === slot);
      const chosen = matching[0] ?? templates[0];
      const cloneProto = this.clonePrototypeForSlot(chosen.prototype, status.targetHeight);
      this.commitPrototypeToSlot(slot, cloneProto, `${chosen.name} (${assetName})`, chosen.id, false);

      this.assetsRevision += 1;
      this.notify();
      return templates.length;
    }

    const single = templates[0];
    this.commitPrototypeToSlot(slot, single.prototype, assetName, null);
    return 1;
  }

  private parseBufferIntoSlot(
    slot: NpcSlot,
    buffer: ArrayBuffer,
    assetName: string,
    allowSplit = true,
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      this.loader.parse(
        buffer,
        '',
        (gltf) => {
          try {
            this.commitLoadedScene(slot, gltf.scene, gltf.animations ?? [], assetName, allowSplit);
            resolve();
          } catch (err) {
            const status = this.statuses.get(slot)!;
            status.loading = false;
            status.error = err instanceof Error ? err.message : 'Failed to normalize NPC model';
            this.notify();
            reject(err);
          }
        },
        (err) => {
          const status = this.statuses.get(slot)!;
          status.loading = false;
          status.error = err instanceof Error ? err.message : 'GLTFLoader parse failed';
          this.notify();
          reject(err);
        },
      );
    });
  }

  public resetSlot(slot: NpcSlot): void {
    const prev = this.prototypes.get(slot);
    if (prev) {
      disposePrototype(prev, prev.ownedGeometries.size > 0);
      this.prototypes.delete(slot);
    }
    this.slotAssignedPackItemId.delete(slot);
    const cfg = SLOT_CONFIG[slot];
    const status = this.statuses.get(slot)!;
    status.source = 'fallback';
    status.assetName = 'Procedural Gridd Rig';
    status.hasAnimations = false;
    status.detectedClips = [];
    status.targetHeight = cfg.defaultHeight;
    status.loading = false;
    status.error = null;
    this.assetsRevision += 1;
    this.notify();
  }

  public dispose(): void {
    for (const proto of this.prototypes.values()) {
      disposePrototype(proto, proto.ownedGeometries.size > 0);
    }
    this.prototypes.clear();
    for (const tpl of this.packTemplates) {
      disposePrototype(tpl.prototype, true);
    }
    this.packTemplates = [];
    this.slotAssignedPackItemId.clear();
    this.listeners.clear();
  }
}
