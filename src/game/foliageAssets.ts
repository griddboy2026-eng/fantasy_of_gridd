import * as THREE from 'three';
import { GLTFLoader, type GLTFParser, type GLTFLoaderPlugin } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { downscaleTextureIfNeeded, getLowRamMaxTextureSize } from './performance';

export type FoliageSlot = 'tree' | 'bush' | 'grass' | 'mushroom' | 'flower';

export interface FoliageSlotStatus {
  slot: FoliageSlot;
  label: string;
  defaultPath: string;
  source: 'fallback' | 'glb';
  assetName: string;
  loading: boolean;
  error: string | null;
}

export interface ExtractedFoliageSubmeshInfo {
  id: string;
  name: string;
  partCount: number;
  aspectRatio: number;
  suggestedSlot: FoliageSlot | null;
  assignedSlots: FoliageSlot[];
}

export interface ExtractedPackSnapshot {
  packName: string | null;
  loading: boolean;
  error: string | null;
  items: ExtractedFoliageSubmeshInfo[];
}

export interface NormalizedFoliageAsset {
  geometry: THREE.BufferGeometry;
  material: THREE.MeshStandardMaterial | THREE.MeshStandardMaterial[];
  castShadow: boolean;
  receiveShadow: boolean;
  useInstanceColor: boolean;
}

interface MaterialBucketSpec {
  map: THREE.Texture | null;
  emissiveMap: THREE.Texture | null;
  emissive: THREE.Color;
  alphaTest: number;
  hasTransparency: boolean;
  doubleSide: boolean;
  roughness: number;
}

interface ExtractedPackTemplate {
  id: string;
  name: string;
  partCount: number;
  rawWidth: number;
  rawHeight: number;
  rawDepth: number;
  aspectRatio: number;
  suggestedSlot: FoliageSlot | null;
  /** Bottom-centered (min.y === 0, center X/Z === 0) geometry scaled to height === 1.0 */
  unitGeometry: THREE.BufferGeometry;
  materialSpecs: MaterialBucketSpec[];
}

const SLOT_CONFIG: Record<
  FoliageSlot,
  {
    label: string;
    shortLabel: string;
    defaultPath: string;
    targetHeight: number;
    castShadow: boolean;
    receiveShadow: boolean;
    bendStrength: number;
    windAmp: number;
    heightBendScale: number;
  }
> = {
  tree: {
    label: 'Tree (tree.glb)',
    shortLabel: 'Tree',
    defaultPath: './assets/foliage/tree.glb',
    targetHeight: 6.4,
    castShadow: true,
    receiveShadow: true,
    bendStrength: 0.08,
    windAmp: 0.045,
    heightBendScale: 0.28,
  },
  bush: {
    label: 'Bush (bush.glb)',
    shortLabel: 'Bush',
    defaultPath: './assets/foliage/bush.glb',
    targetHeight: 1.35,
    castShadow: true,
    receiveShadow: true,
    bendStrength: 0.55,
    windAmp: 0.05,
    heightBendScale: 1.0,
  },
  grass: {
    label: 'Grass (grass.glb)',
    shortLabel: 'Grass',
    defaultPath: './assets/foliage/grass.glb',
    targetHeight: 1.0,
    castShadow: false,
    receiveShadow: true,
    bendStrength: 1.05,
    windAmp: 0.14,
    heightBendScale: 1.0,
  },
  mushroom: {
    label: 'Mushroom (mushroom.glb)',
    shortLabel: 'Mushroom',
    defaultPath: './assets/foliage/mushroom.glb',
    targetHeight: 0.78,
    castShadow: true,
    receiveShadow: true,
    bendStrength: 0.35,
    windAmp: 0.03,
    heightBendScale: 1.0,
  },
  flower: {
    label: 'Flower (flower.glb)',
    shortLabel: 'Flower',
    defaultPath: './assets/foliage/flower.glb',
    targetHeight: 0.62,
    castShadow: true,
    receiveShadow: true,
    bendStrength: 0.72,
    windAmp: 0.1,
    heightBendScale: 1.0,
  },
};

export const FOLIAGE_SLOTS: FoliageSlot[] = ['tree', 'bush', 'grass', 'mushroom', 'flower'];

export function getFoliageSlotConfig(slot: FoliageSlot) {
  return SLOT_CONFIG[slot];
}

const GENERIC_NODE_NAME_RE =
  /^(sketchfab_model|rootnode|scene|sceneroot|gltf_scenerootnode|root|group|node|mesh|object|default|empty|armature|collection|polySurface|pasted|pCube|pCylinder|pSphere|cube|plane|cylinder|sphere|icosphere|circle|lambert\d*|material)([_.\-\s]*\d+)?$/i;

/**
 * Legacy Sketchfab GLTF extension plugin for Three.js r187+ (where KHR_materials_pbrSpecularGlossiness
 * was removed from core GLTFLoader). Maps diffuseTexture / diffuseFactor / glossinessFactor cleanly
 * onto MeshStandardMaterial so bush.glb and grass.glb retain their full albedo & alpha textures.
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
          : 0.8;

      if (ext.diffuseTexture !== undefined) {
        pending.push(parser.assignTexture(materialParams, 'map', ext.diffuseTexture, THREE.SRGBColorSpace));
      }
      return Promise.all(pending);
    },
  };
}

/**
 * Verifies a buffer is either a binary .glb (4-byte magic "glTF" = 0x46546C67)
 * or a valid JSON .gltf document, ensuring Vite's SPA HTML fallback never triggers
 * a noisy GLTFLoader parse failure when optional files in public/assets/foliage/ are absent.
 */
function isValidGltfOrGlbBuffer(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 12) return false;
  const view = new DataView(buffer);
  if (view.getUint32(0, true) === 0x46546c67) return true;
  const head = new TextDecoder()
    .decode(buffer.slice(0, Math.min(256, buffer.byteLength)))
    .trimStart();
  return head.startsWith('{') && head.includes('"asset"');
}

function cleanMeshLabel(raw: string): string {
  return raw
    .replace(/pasted__+/gi, '')
    .replace(/\.[0-9]{3,}$/g, '')
    .replace(/(^|[_\s.-])(mesh|geo|geometry|mat|material|lod\d*)($|[_\s.-])/gi, ' ')
    .replace(/[_\-.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function resolveBestNodeName(mesh: THREE.Mesh, root: THREE.Object3D): string {
  const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  const matName = (mat?.name || '').trim();

  let curr: THREE.Object3D | null = mesh;
  let fallback = '';
  while (curr && curr !== root) {
    const raw = (curr.name || '').trim();
    if (raw) {
      const cleaned = cleanMeshLabel(raw);
      if (cleaned && !GENERIC_NODE_NAME_RE.test(cleaned) && !GENERIC_NODE_NAME_RE.test(raw)) {
        if (cleaned.length >= 2) return cleaned;
      }
      if (!fallback && cleaned) {
        fallback = cleaned;
      }
    }
    curr = curr.parent;
  }

  if (matName && !GENERIC_NODE_NAME_RE.test(matName)) {
    const cleanedMat = cleanMeshLabel(matName);
    if (cleanedMat.length >= 2) return cleanedMat;
  }

  return fallback;
}

function guessSlotFromName(name: string): FoliageSlot | 'rock' | null {
  const s = name.toLowerCase();
  if (/(rock|stone|stoon|steen|boulder|pebble|cliff|crag|log|branch)/.test(s)) return 'rock';
  if (/(mush|shroom|fungi|fungus|toadstool|amanita|bolete|mycel|paddo|minipaddo)/.test(s)) {
    return 'mushroom';
  }
  if (
    /(flower|bloom|bloem|b\s*loem|\bb[0-9]+\b|daisy|tulip|rose|blossom|petal|lily|poppy|lavender|sunflower|orchid|flora|plantje|kleinplantje|plant2)/.test(
      s,
    )
  ) {
    return 'flower';
  }
  if (/(grass|gras|grasspatch|reed|weed|tuft|clover|moss|blade|sedge|wheat|tallgrass)/.test(s)) {
    return 'grass';
  }
  if (/(bush|struik|shrub|fern|hedge|bramble|berry|thicket)/.test(s)) return 'bush';
  if (
    /(tree|boom|leavs|trank|trunk|appel|pine|oak|birch|spruce|willow|cypress|palm|cedar|fir|maple|sapling|canopy|stump)/.test(
      s,
    )
  ) {
    return 'tree';
  }
  return null;
}

interface MeshEntry {
  mesh: THREE.Mesh;
  box: THREE.Box3;
  center: THREE.Vector3;
  size: THREE.Vector3;
  label: string;
}

/**
 * Extracts and merges a group of meshes into a normalized unit-height (height === 1.0) template
 * with its horizontal X/Z pivot strictly centered at (0, 0) and bottom bounding box strictly at Y = 0.
 * Preserves per-material textures & alpha modes via BufferGeometry material groups.
 */
function buildTemplateFromMeshes(
  entries: MeshEntry[],
  id: string,
  name: string,
  suggestedSlot: FoliageSlot | null,
): ExtractedPackTemplate {
  interface Bucket {
    spec: MaterialBucketSpec;
    geos: THREE.BufferGeometry[];
  }

  const buckets = new Map<string, Bucket>();
  const fallbackColor = new THREE.Color(0xffffff);
  const tmpColor = new THREE.Color();

  for (const { mesh } of entries) {
    const srcMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const stdMat = srcMat as THREE.MeshStandardMaterial | undefined;

    const maxTexSize = getLowRamMaxTextureSize();
    if (stdMat?.map) {
      stdMat.map.colorSpace = THREE.SRGBColorSpace;
      downscaleTextureIfNeeded(stdMat.map, maxTexSize);
      stdMat.map.needsUpdate = true;
    }
    if (stdMat?.emissiveMap) {
      stdMat.emissiveMap.colorSpace = THREE.SRGBColorSpace;
      downscaleTextureIfNeeded(stdMat.emissiveMap, maxTexSize);
      stdMat.emissiveMap.needsUpdate = true;
    }

    const map = stdMat?.map ?? null;
    const emissiveMap = stdMat?.emissiveMap ?? null;
    const hasTransparency = Boolean(stdMat?.transparent || (stdMat?.alphaTest ?? 0) > 0);
    const alphaTest = stdMat?.alphaTest && stdMat.alphaTest > 0 ? stdMat.alphaTest : hasTransparency ? 0.34 : 0;
    const doubleSide = stdMat?.side === THREE.DoubleSide || hasTransparency;
    const roughness = typeof stdMat?.roughness === 'number' ? stdMat.roughness : 0.82;
    const emissive = stdMat?.emissive ? stdMat.emissive.clone() : new THREE.Color(0x000000);

    const bucketKey = [
      map?.uuid ?? 'nomap',
      emissiveMap?.uuid ?? 'noemissive',
      alphaTest.toFixed(2),
      doubleSide ? 'ds' : 'fs',
      hasTransparency ? 'tr' : 'op',
    ].join('|');

    const cloned = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    cloned.applyMatrix4(mesh.matrixWorld);

    const posAttr = cloned.getAttribute('position');
    if (!posAttr || posAttr.count === 0) {
      cloned.dispose();
      continue;
    }

    if (!cloned.getAttribute('normal')) {
      cloned.computeVertexNormals();
    }

    if (!cloned.getAttribute('uv')) {
      const zeroUvs = new Float32Array(posAttr.count * 2);
      cloned.setAttribute('uv', new THREE.BufferAttribute(zeroUvs, 2));
    }

    const matColor = stdMat?.color ? tmpColor.copy(stdMat.color) : fallbackColor;
    const existingColor = cloned.getAttribute('color');
    const colArray = new Float32Array(posAttr.count * 3);
    if (existingColor) {
      for (let i = 0; i < posAttr.count; i++) {
        colArray[i * 3] = existingColor.getX(i) * matColor.r;
        colArray[i * 3 + 1] = existingColor.getY(i) * matColor.g;
        colArray[i * 3 + 2] = existingColor.getZ(i) * matColor.b;
      }
    } else {
      for (let i = 0; i < posAttr.count; i++) {
        colArray[i * 3] = matColor.r;
        colArray[i * 3 + 1] = matColor.g;
        colArray[i * 3 + 2] = matColor.b;
      }
    }
    cloned.setAttribute('color', new THREE.BufferAttribute(colArray, 3));

    for (const attrName of Object.keys(cloned.attributes)) {
      if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv' && attrName !== 'color') {
        cloned.deleteAttribute(attrName);
      }
    }
    cloned.clearGroups();

    let bucket = buckets.get(bucketKey);
    if (!bucket) {
      bucket = {
        spec: {
          map,
          emissiveMap,
          emissive,
          alphaTest,
          hasTransparency,
          doubleSide,
          roughness,
        },
        geos: [],
      };
      buckets.set(bucketKey, bucket);
    }
    bucket.geos.push(cloned);
  }

  if (buckets.size === 0) {
    throw new Error('No renderable mesh geometry found inside .glb file.');
  }

  const perBucketGeos: THREE.BufferGeometry[] = [];
  const materialSpecs: MaterialBucketSpec[] = [];

  for (const bucket of buckets.values()) {
    const bucketMerged =
      bucket.geos.length === 1 ? bucket.geos[0] : mergeGeometries(bucket.geos, false);
    if (bucket.geos.length > 1) {
      for (const g of bucket.geos) g.dispose();
    }
    if (bucketMerged) {
      perBucketGeos.push(bucketMerged);
      materialSpecs.push(bucket.spec);
    }
  }

  if (perBucketGeos.length === 0) {
    throw new Error('Failed to merge submeshes from .glb asset.');
  }

  const useGroups = perBucketGeos.length > 1;
  const merged =
    perBucketGeos.length === 1 ? perBucketGeos[0] : mergeGeometries(perBucketGeos, useGroups);
  if (perBucketGeos.length > 1) {
    for (const g of perBucketGeos) g.dispose();
  }
  if (!merged) {
    throw new Error('Failed to merge material groups from .glb asset.');
  }

  // Center X/Z pivot strictly at (0, 0) and ground bottom bounding box strictly at Y = 0
  merged.computeBoundingBox();
  const box = merged.boundingBox!;
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const rawHeight = Math.max(0.001, size.y);
  const rawWidth = Math.max(0.001, size.x);
  const rawDepth = Math.max(0.001, size.z);
  const unitScale = 1 / rawHeight;

  merged.translate(-center.x, -box.min.y, -center.z);
  merged.scale(unitScale, unitScale, unitScale);
  merged.computeBoundingBox();
  merged.computeBoundingSphere();

  return {
    id,
    name,
    partCount: entries.length,
    rawWidth,
    rawHeight,
    rawDepth,
    aspectRatio: rawHeight / Math.max(0.001, Math.max(rawWidth, rawDepth)),
    suggestedSlot,
    unitGeometry: merged,
    materialSpecs,
  };
}

/**
 * Instantiates a slot-scaled NormalizedFoliageAsset from a reusable unit-height template.
 */
function instantiateTemplateForSlot(
  template: ExtractedPackTemplate,
  slot: FoliageSlot,
): NormalizedFoliageAsset {
  const cfg = SLOT_CONFIG[slot];
  const geometry = template.unitGeometry.clone();
  geometry.scale(cfg.targetHeight, cfg.targetHeight, cfg.targetHeight);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();

  const materials = template.materialSpecs.map((spec) => {
    const isDoubleSide = spec.doubleSide || slot === 'grass' || slot === 'flower';
    const hasEmissiveMap = Boolean(spec.emissiveMap);
    const emissive = hasEmissiveMap
      ? spec.emissive.clone()
      : slot === 'mushroom' || slot === 'flower'
        ? new THREE.Color(0x183448)
        : new THREE.Color(0x0a1422);
    const emissiveIntensity = hasEmissiveMap
      ? 0.85
      : slot === 'mushroom' || slot === 'flower'
        ? 0.34
        : 0.18;

    return new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: spec.map,
      emissiveMap: spec.emissiveMap,
      emissive,
      emissiveIntensity,
      vertexColors: true,
      roughness: slot === 'mushroom' ? 0.65 : THREE.MathUtils.clamp(spec.roughness, 0.55, 0.92),
      metalness: 0.03,
      alphaTest: spec.alphaTest,
      transparent: false,
      side: isDoubleSide ? THREE.DoubleSide : THREE.FrontSide,
    });
  });

  const material = materials.length === 1 ? materials[0] : materials;
  const useInstanceColor = materials.every((m) => !m.map);

  return {
    geometry,
    material,
    castShadow: cfg.castShadow,
    receiveShadow: cfg.receiveShadow,
    useInstanceColor,
  };
}

function findEffectivePackRoot(root: THREE.Object3D): THREE.Object3D {
  let curr: THREE.Object3D = root;
  while (curr.children.length === 1) {
    const onlyChild = curr.children[0];
    const hasDirectMesh = (curr as THREE.Mesh).isMesh;
    if (hasDirectMesh) break;
    curr = onlyChild;
  }
  return curr;
}

function collectMeshEntries(subtree: THREE.Object3D, labelRoot: THREE.Object3D): MeshEntry[] {
  const entries: MeshEntry[] = [];
  subtree.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const posAttr = mesh.geometry.getAttribute('position');
    if (!posAttr || posAttr.count === 0) return;

    const box = new THREE.Box3().setFromObject(mesh);
    if (box.isEmpty()) return;

    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    if (size.x + size.y + size.z < 1e-5) return;

    entries.push({
      mesh,
      box,
      center,
      size,
      label: resolveBestNodeName(mesh, labelRoot),
    });
  });
  return entries;
}

/**
 * Automatically splits a loaded GLTF scene into individual sub-assets.
 * Respects scene-graph prop groups under RootNode so overhanging tree canopies in packs
 * (like flower.glb) never accidentally swallow neighboring flowers/stones, while single
 * cohesive multi-part assets (like tree.glb trunk+leaves or mushroom.glb diorama) stay fused.
 */
function splitGltfSceneIntoTemplates(
  root: THREE.Object3D,
  packSeed: number,
  allowSplit = true,
): ExtractedPackTemplate[] {
  root.updateMatrixWorld(true);

  const allEntries = collectMeshEntries(root, root);
  if (allEntries.length === 0) {
    throw new Error('No renderable mesh geometry found inside .glb file.');
  }

  if (!allowSplit) {
    let pickedName = '';
    for (const e of allEntries) {
      if (e.label && (!pickedName || e.label.length > pickedName.length)) {
        pickedName = e.label;
      }
    }
    const guess = guessSlotFromName(pickedName);
    const suggested = guess === 'rock' ? null : guess;
    return [
      buildTemplateFromMeshes(
        allEntries,
        `pack_${packSeed}_0`,
        pickedName || 'Foliage Asset',
        suggested,
      ),
    ];
  }

  const effectiveRoot = findEffectivePackRoot(root);

  interface GroupCluster {
    entries: MeshEntry[];
    box: THREE.Box3;
    center: THREE.Vector3;
    size: THREE.Vector3;
    name: string;
    guess: FoliageSlot | 'rock' | null;
  }

  // Inspect direct children of effectiveRoot as candidate prop groups
  const childGroups: GroupCluster[] = [];
  for (const child of effectiveRoot.children) {
    const entries = collectMeshEntries(child, root);
    if (entries.length === 0) continue;
    const box = new THREE.Box3();
    let bestLabel = '';
    for (const e of entries) {
      box.union(e.box);
      if (e.label && (!bestLabel || e.label.length > bestLabel.length)) {
        bestLabel = e.label;
      }
    }
    const childLabel = cleanMeshLabel(child.name || '');
    const name =
      bestLabel && !GENERIC_NODE_NAME_RE.test(bestLabel)
        ? bestLabel
        : childLabel && !GENERIC_NODE_NAME_RE.test(childLabel)
          ? childLabel
          : bestLabel || childLabel || `Sub-Mesh ${childGroups.length + 1}`;
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);
    childGroups.push({
      entries,
      box,
      center,
      size,
      name,
      guess: guessSlotFromName(name),
    });
  }

  // Check if direct children of effectiveRoot represent distinct props in a pack
  // vs structural parts of one cohesive asset (e.g. Leaves + Trank in tree.glb, or ground + mushrooms).
  const isSingleTreeParts =
    childGroups.length === 2 &&
    childGroups.every((g) => g.guess === 'tree' || /(leaf|leaves|leavs|trunk|trank|bark|stem)/i.test(g.name));

  const hasCommonGroundBase =
    childGroups.length > 2 &&
    childGroups.some((g) => /(^|\s)ground(\s|$)/i.test(g.name)) &&
    childGroups.filter((g) => g.guess !== null && g.guess !== 'mushroom').length === 0;

  let rawClusters: GroupCluster[] = [];

  if (childGroups.length > 1 && !isSingleTreeParts && !hasCommonGroundBase) {
    // Check if any giant flat showcase backdrop floor spans across the whole pack
    const totalBox = new THREE.Box3();
    for (const g of childGroups) totalBox.union(g.box);
    const totalSize = new THREE.Vector3();
    totalBox.getSize(totalSize);
    const totalFootprintArea = Math.max(1e-5, totalSize.x * totalSize.z);

    rawClusters = childGroups.filter((g) => {
      if (childGroups.length < 3) return true;
      const area = g.size.x * g.size.z;
      const maxHoriz = Math.max(g.size.x, g.size.z);
      const isBackdrop = area > totalFootprintArea * 0.65 && g.size.y < maxHoriz * 0.06;
      return !isBackdrop;
    });
    if (rawClusters.length === 0) {
      rawClusters = childGroups;
    }
  } else {
    // Fallback spatial X/Z connected-components clustering when meshes are flat or parts of one asset
    const totalBox = new THREE.Box3();
    for (const e of allEntries) totalBox.union(e.box);
    const totalSize = new THREE.Vector3();
    totalBox.getSize(totalSize);
    const totalFootprintArea = Math.max(1e-5, totalSize.x * totalSize.z);

    const isBackdropFloor = allEntries.map((e) => {
      if (allEntries.length < 3) return false;
      const area = e.size.x * e.size.z;
      const maxHoriz = Math.max(e.size.x, e.size.z);
      return area > totalFootprintArea * 0.65 && e.size.y < maxHoriz * 0.06;
    });

    const n = allEntries.length;
    const parent = Array.from({ length: n }, (_, i) => i);
    const find = (x: number): number => {
      while (parent[x] !== x) {
        parent[x] = parent[parent[x]];
        x = parent[x];
      }
      return x;
    };
    const union = (a: number, b: number) => {
      const ra = find(a);
      const rb = find(b);
      if (ra !== rb) parent[ra] = rb;
    };

    for (let i = 0; i < n; i++) {
      if (isBackdropFloor[i]) continue;
      const a = allEntries[i];
      const minDimA = Math.min(Math.max(a.size.x, a.size.z), Math.max(totalSize.x, totalSize.z));

      for (let j = i + 1; j < n; j++) {
        if (isBackdropFloor[j]) continue;
        const b = allEntries[j];
        const minDimB = Math.min(Math.max(b.size.x, b.size.z), Math.max(totalSize.x, totalSize.z));

        const pad = Math.min(0.04, Math.min(minDimA, minDimB) * 0.06);
        const overlapX = a.box.min.x - pad <= b.box.max.x && a.box.max.x + pad >= b.box.min.x;
        const overlapZ = a.box.min.z - pad <= b.box.max.z && a.box.max.z + pad >= b.box.min.z;

        if (overlapX && overlapZ) {
          union(i, j);
        }
      }
    }

    const clusterMap = new Map<number, MeshEntry[]>();
    for (let i = 0; i < n; i++) {
      if (isBackdropFloor[i]) continue;
      const r = find(i);
      let bucket = clusterMap.get(r);
      if (!bucket) {
        bucket = [];
        clusterMap.set(r, bucket);
      }
      bucket.push(allEntries[i]);
    }
    if (clusterMap.size === 0) {
      clusterMap.set(0, allEntries);
    }

    rawClusters = Array.from(clusterMap.values()).map((clusterEntries, idx) => {
      const box = new THREE.Box3();
      let pickedName = '';
      for (const e of clusterEntries) {
        box.union(e.box);
        if (e.label && (!pickedName || e.label.length > pickedName.length)) {
          pickedName = e.label;
        }
      }
      const center = new THREE.Vector3();
      const size = new THREE.Vector3();
      box.getCenter(center);
      box.getSize(size);
      const name = pickedName || `Sub-Mesh ${idx + 1}`;
      return {
        entries: clusterEntries,
        box,
        center,
        size,
        name,
        guess: guessSlotFromName(name),
      };
    });
  }

  // Sort left-to-right / front-to-back to match showcase pack ordering
  const avgRowDepth =
    rawClusters.reduce((acc, c) => acc + Math.max(0.01, c.size.z), 0) / Math.max(1, rawClusters.length);
  rawClusters.sort((a, b) => {
    const rowDiff = Math.round((a.center.z - b.center.z) / Math.max(0.02, avgRowDepth * 1.5));
    if (rowDiff !== 0) return rowDiff;
    return a.center.x - b.center.x;
  });

  const maxClusterHeight = Math.max(0.001, ...rawClusters.map((c) => c.size.y));
  const usedNames = new Map<string, number>();
  const templates: ExtractedPackTemplate[] = [];

  rawClusters.forEach((cluster, idx) => {
    let suggestedSlot: FoliageSlot | null = null;
    if (cluster.guess === 'rock') {
      suggestedSlot = null;
    } else if (cluster.guess) {
      suggestedSlot = cluster.guess;
    } else if (rawClusters.length > 1) {
      const relH = cluster.size.y / maxClusterHeight;
      const horiz = Math.max(0.001, Math.max(cluster.size.x, cluster.size.z));
      const aspect = cluster.size.y / horiz;
      if (relH >= 0.58 && aspect >= 0.9) {
        suggestedSlot = 'tree';
      } else if (relH >= 0.22 && aspect < 1.15) {
        suggestedSlot = 'bush';
      } else if (aspect >= 1.1) {
        suggestedSlot = 'flower';
      }
    }

    const baseName = cluster.name || `Sub-Mesh ${idx + 1}`;
    const prevCount = usedNames.get(baseName.toLowerCase()) ?? 0;
    usedNames.set(baseName.toLowerCase(), prevCount + 1);
    const displayName = prevCount > 0 ? `${baseName} (${prevCount + 1})` : baseName;

    const id = `pack_${packSeed}_${idx}`;
    templates.push(buildTemplateFromMeshes(cluster.entries, id, displayName, suggestedSlot));
  });

  return templates;
}

function disposeNormalizedAsset(asset: NormalizedFoliageAsset): void {
  asset.geometry.dispose();
  if (Array.isArray(asset.material)) {
    for (const m of asset.material) m.dispose();
  } else {
    asset.material.dispose();
  }
}

export class FoliageAssetRegistry {
  private loader = new GLTFLoader();
  private slotPrimaryAssets = new Map<FoliageSlot, NormalizedFoliageAsset>();
  private slotExtraAssets = new Map<FoliageSlot, NormalizedFoliageAsset[]>();
  private statuses = new Map<FoliageSlot, FoliageSlotStatus>();
  private listeners = new Set<() => void>();
  private probedDefaults = false;
  private assetsRevision = 0;

  // Multi-Asset Pack Auto-Splitter state
  private packSeed = 0;
  private packName: string | null = null;
  private packLoading = false;
  private packError: string | null = null;
  private packTemplates: ExtractedPackTemplate[] = [];
  private slotAssignedPackItemId = new Map<FoliageSlot, string>();

  constructor() {
    this.loader.register(createSpecularGlossinessPlugin);

    for (const slot of FOLIAGE_SLOTS) {
      const cfg = SLOT_CONFIG[slot];
      this.statuses.set(slot, {
        slot,
        label: cfg.label,
        defaultPath: cfg.defaultPath,
        source: 'fallback',
        assetName: 'Procedural Gridd Mesh',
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

  /** Returns the primary normalized .glb asset for a slot (or first extra variant if only extras exist) */
  public getLoadedAsset(slot: FoliageSlot): NormalizedFoliageAsset | undefined {
    return this.slotPrimaryAssets.get(slot) ?? this.slotExtraAssets.get(slot)?.[0];
  }

  /** Returns all active normalized .glb variants for a slot (primary + any pack-extracted variety) */
  public getLoadedAssets(slot: FoliageSlot): NormalizedFoliageAsset[] {
    const out: NormalizedFoliageAsset[] = [];
    const primary = this.slotPrimaryAssets.get(slot);
    if (primary) out.push(primary);
    const extras = this.slotExtraAssets.get(slot);
    if (extras) out.push(...extras);
    return out;
  }

  public getStatusSnapshot(): FoliageSlotStatus[] {
    return FOLIAGE_SLOTS.map((slot) => ({ ...this.statuses.get(slot)! }));
  }

  public getExtractedPackSnapshot(): ExtractedPackSnapshot {
    return {
      packName: this.packName,
      loading: this.packLoading,
      error: this.packError,
      items: this.packTemplates.map((tpl) => {
        const assignedSlots: FoliageSlot[] = [];
        for (const slot of FOLIAGE_SLOTS) {
          if (this.slotAssignedPackItemId.get(slot) === tpl.id) {
            assignedSlots.push(slot);
          }
        }
        return {
          id: tpl.id,
          name: tpl.name,
          partCount: tpl.partCount,
          aspectRatio: tpl.aspectRatio,
          suggestedSlot: tpl.suggestedSlot,
          assignedSlots,
        };
      }),
    };
  }

  /**
   * Immediately loads default static .glb assets from public/assets/foliage/ (/assets/foliage/*.glb):
   * - tree.glb, bush.glb, grass.glb, mushroom.glb, flower.glb
   * Automatically runs the Multi-Asset Pack Auto-Splitter on flower.glb so all flower sub-meshes
   * populate the Flower instanced pool and extracted tree sub-meshes are added as extra variety
   * alongside tree.glb in the Tree instanced pool!
   */
  public async probeDefaultAssets(slots: FoliageSlot[] = FOLIAGE_SLOTS): Promise<void> {
    if (this.probedDefaults) return;
    this.probedDefaults = true;
    // Sequential loading prevents decoding all 5 Sketchfab GLBs simultaneously in RAM on low-end phones.
    for (const slot of slots) {
      const cfg = SLOT_CONFIG[slot];
      const status = this.statuses.get(slot)!;
      if (status.source === 'glb') continue;
      status.loading = true;
      this.notify();
      try {
        const res = await fetch(cfg.defaultPath, { cache: 'no-cache' });
        if (!res.ok) {
          status.loading = false;
          this.notify();
          continue;
        }
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('text/html')) {
          status.loading = false;
          this.notify();
          continue;
        }
        const buf = await res.arrayBuffer();
        if (!isValidGltfOrGlbBuffer(buf)) {
          status.loading = false;
          this.notify();
          continue;
        }
        await this.parseBufferIntoSlot(
          slot,
          buf,
          cfg.defaultPath.split('/').pop() || `${slot}.glb`,
          slot === 'flower' || slot === 'grass',
        );
      } catch {
        status.loading = false;
        this.notify();
      }
      // Yield a frame so mobile GC can reclaim temporary ArrayBuffer/parse objects before the next GLB
      await new Promise((r) => window.setTimeout(r, 32));
    }
  }

  public async loadFromUrl(slot: FoliageSlot, url: string): Promise<void> {
    const trimmed = url.trim();
    if (!trimmed) return;
    const status = this.statuses.get(slot)!;
    status.loading = true;
    status.error = null;
    this.notify();

    try {
      const res = await fetch(trimmed);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} loading model`);
      }
      const buf = await res.arrayBuffer();
      if (!isValidGltfOrGlbBuffer(buf)) {
        throw new Error('File is not a valid .glb or .gltf model.');
      }
      const labelName = trimmed.split('/').pop()?.split('?')[0] || `${slot}.glb`;
      await this.parseBufferIntoSlot(slot, buf, labelName, true);
    } catch (err) {
      status.loading = false;
      status.error = err instanceof Error ? err.message : 'Failed to load model URL';
      this.notify();
    }
  }

  /**
   * Loads a local .glb or embedded .gltf File into a specific slot using URL.createObjectURL(file).
   * If the file is a multi-asset pack with multiple separated meshes/groups,
   * automatically splits it into individual sub-meshes (centered X/Z = 0, bottom Y = 0),
   * populates the Pack Splitter list, and assigns matching sub-meshes to the target slot.
   */
  public async loadFromFile(slot: FoliageSlot, file: File): Promise<{ splitCount: number }> {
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
              const count = this.commitLoadedScene(slot, gltf.scene, file.name, true);
              resolve(count);
            } catch (err) {
              reject(err);
            }
          },
          undefined,
          (err) => {
            reject(err instanceof Error ? err : new Error('Failed to load .glb/.gltf file'));
          },
        );
      });
      return { splitCount };
    } catch (err) {
      status.loading = false;
      status.error = err instanceof Error ? err.message : 'Failed to parse .glb/.gltf file';
      this.notify();
      return { splitCount: 0 };
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  /**
   * Loads a multi-asset foliage pack (.glb / .gltf) directly from device storage using
   * URL.createObjectURL(file), splits all separated sub-meshes/groups,
   * centers each sub-mesh's X/Z pivot at (0,0) and bottom Y at 0, and exposes them
   * for assignment to Tree, Bush, Grass, Mushroom, or Flower slots.
   */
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
              const templates = splitGltfSceneIntoTemplates(gltf.scene, this.packSeed, true);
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
            reject(err instanceof Error ? err : new Error('Failed to load pack .glb/.gltf file'));
          },
        );
      });
      return count;
    } catch (err) {
      this.packLoading = false;
      this.packError = err instanceof Error ? err.message : 'Failed to split .glb pack';
      this.notify();
      return 0;
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  /**
   * Assigns any extracted sub-mesh from the loaded pack directly to a foliage slot
   * (Tree, Bush, Grass, Mushroom, or Flower), hot-swapping all instanced chunks.
   */
  public assignPackItemToSlot(itemId: string, slot: FoliageSlot): boolean {
    const template = this.packTemplates.find((t) => t.id === itemId);
    if (!template) return false;

    const normalized = instantiateTemplateForSlot(template, slot);
    this.clearSlotExtras(slot);
    this.commitPrimaryAssetToSlot(slot, normalized, `${template.name} (${this.packName ?? 'Pack'})`, itemId);
    return true;
  }

  /**
   * Automatically assigns the best matching extracted sub-meshes from the current pack
   * to Tree, Bush, Grass, Mushroom, and Flower slots based on names & proportions.
   */
  public autoAssignPack(): number {
    if (this.packTemplates.length === 0) return 0;
    let assigned = 0;

    for (const slot of FOLIAGE_SLOTS) {
      const matches = this.packTemplates.filter((t) => t.suggestedSlot === slot);
      if (matches.length > 0) {
        const primary = instantiateTemplateForSlot(matches[0], slot);
        const extras = matches.slice(1).map((t) => instantiateTemplateForSlot(t, slot));
        this.setSlotExtras(slot, extras, false);
        const label =
          matches.length > 1
            ? `${matches.length} ${SLOT_CONFIG[slot].shortLabel}s (${this.packName ?? 'Pack'})`
            : `${matches[0].name} (${this.packName ?? 'Pack'})`;
        this.commitPrimaryAssetToSlot(slot, primary, label, matches[0].id, false);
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

  private replacePackTemplates(packName: string, templates: ExtractedPackTemplate[]): void {
    this.disposePackTemplates();
    this.packName = packName;
    this.packTemplates = templates;
    this.slotAssignedPackItemId.clear();
  }

  private disposePackTemplates(): void {
    for (const tpl of this.packTemplates) {
      tpl.unitGeometry.dispose();
    }
    this.packTemplates = [];
  }

  private clearSlotExtras(slot: FoliageSlot): void {
    const prevExtras = this.slotExtraAssets.get(slot);
    if (prevExtras) {
      for (const a of prevExtras) disposeNormalizedAsset(a);
      this.slotExtraAssets.delete(slot);
    }
  }

  private setSlotExtras(slot: FoliageSlot, extras: NormalizedFoliageAsset[], emit = true): void {
    this.clearSlotExtras(slot);
    if (extras.length > 0) {
      this.slotExtraAssets.set(slot, extras);
    }
    if (emit) {
      this.assetsRevision += 1;
      this.notify();
    }
  }

  private commitPrimaryAssetToSlot(
    slot: FoliageSlot,
    normalized: NormalizedFoliageAsset,
    assetName: string,
    packItemId: string | null,
    emit = true,
  ): void {
    const prev = this.slotPrimaryAssets.get(slot);
    if (prev) {
      disposeNormalizedAsset(prev);
    }
    this.slotPrimaryAssets.set(slot, normalized);
    if (packItemId) {
      this.slotAssignedPackItemId.set(slot, packItemId);
    } else {
      this.slotAssignedPackItemId.delete(slot);
    }

    const status = this.statuses.get(slot)!;
    status.source = 'glb';
    status.assetName = assetName;
    status.loading = false;
    status.error = null;

    if (emit) {
      this.assetsRevision += 1;
      this.notify();
    }
  }

  private commitLoadedScene(
    slot: FoliageSlot,
    scene: THREE.Object3D,
    assetName: string,
    allowSplit = true,
  ): number {
    this.packSeed += 1;
    const templates = splitGltfSceneIntoTemplates(scene, this.packSeed, allowSplit);

    if (templates.length > 1) {
      // Multi-asset pack detected! Populate extracted sub-meshes list and route matching sub-meshes.
      this.replacePackTemplates(assetName, templates);
      this.packLoading = false;
      this.packError = null;

      // Match all extracted sub-meshes belonging to the target slot
      const matchingForSlot = templates.filter((t) => t.suggestedSlot === slot);
      const chosen = matchingForSlot.length > 0 ? matchingForSlot : [templates[0]];

      const primary = instantiateTemplateForSlot(chosen[0], slot);
      const extras = chosen.slice(1).map((t) => instantiateTemplateForSlot(t, slot));
      this.setSlotExtras(slot, extras, false);

      const label =
        chosen.length > 1
          ? `${chosen.length} ${SLOT_CONFIG[slot].shortLabel}s (${assetName})`
          : `${chosen[0].name} (${assetName})`;
      this.commitPrimaryAssetToSlot(slot, primary, label, chosen[0].id, false);

      // When loading flower.glb pack, automatically route extracted tree sub-meshes as
      // extra variety alongside tree.glb in the Tree instanced foliage pool!
      if (slot === 'flower') {
        const extractedTrees = templates.filter((t) => t.suggestedSlot === 'tree');
        if (extractedTrees.length > 0) {
          const extraTrees = extractedTrees.map((t) => instantiateTemplateForSlot(t, 'tree'));
          this.setSlotExtras('tree', extraTrees, false);
          const treeStatus = this.statuses.get('tree')!;
          if (treeStatus.source === 'glb') {
            if (!treeStatus.assetName.includes(assetName)) {
              treeStatus.assetName = `${treeStatus.assetName} + ${extractedTrees.length} from ${assetName}`;
            }
          } else {
            treeStatus.source = 'glb';
            treeStatus.assetName = `${extractedTrees.length} Trees (${assetName})`;
            treeStatus.loading = false;
            treeStatus.error = null;
          }
        }
      }

      this.assetsRevision += 1;
      this.notify();
      return templates.length;
    }

    // Single-asset file: instantiate directly and dispose temporary unit template geometry
    // Preserves any pack-extracted extras on the tree slot if tree.glb finishes after flower.glb!
    const single = templates[0];
    const normalized = instantiateTemplateForSlot(single, slot);
    single.unitGeometry.dispose();
    if (slot !== 'tree') {
      this.clearSlotExtras(slot);
    }
    const existingExtras = this.slotExtraAssets.get(slot)?.length ?? 0;
    const label =
      existingExtras > 0 ? `${assetName} + ${existingExtras} pack extras` : assetName;
    this.commitPrimaryAssetToSlot(slot, normalized, label, null);
    return 1;
  }

  private parseBufferIntoSlot(
    slot: FoliageSlot,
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
            this.commitLoadedScene(slot, gltf.scene, assetName, allowSplit);
            resolve();
          } catch (err) {
            const status = this.statuses.get(slot)!;
            status.loading = false;
            status.error = err instanceof Error ? err.message : 'Failed to normalize model';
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

  public resetSlot(slot: FoliageSlot): void {
    const prev = this.slotPrimaryAssets.get(slot);
    if (prev) {
      disposeNormalizedAsset(prev);
      this.slotPrimaryAssets.delete(slot);
    }
    this.clearSlotExtras(slot);
    this.slotAssignedPackItemId.delete(slot);
    const status = this.statuses.get(slot)!;
    status.source = 'fallback';
    status.assetName = 'Procedural Gridd Mesh';
    status.loading = false;
    status.error = null;
    this.assetsRevision += 1;
    this.notify();
  }

  public dispose(): void {
    for (const asset of this.slotPrimaryAssets.values()) {
      disposeNormalizedAsset(asset);
    }
    this.slotPrimaryAssets.clear();
    for (const list of this.slotExtraAssets.values()) {
      for (const asset of list) disposeNormalizedAsset(asset);
    }
    this.slotExtraAssets.clear();
    this.disposePackTemplates();
    this.slotAssignedPackItemId.clear();
    this.listeners.clear();
  }
}
