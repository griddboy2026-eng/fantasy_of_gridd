import * as THREE from 'three';
import {
  GLTFLoader,
  type GLTFLoaderPlugin,
  type GLTFParser,
} from 'three/addons/loaders/GLTFLoader.js';
import { downscaleTextureIfNeeded, getLowRamMaxTextureSize } from './performance';

export type WeaponAssetSlot =
  | 'starter_sword'
  | 'soul_dagger'
  | 'mist_rod'
  | 'ice_staff'
  | 'magma_mage_blade'
  | 'celestial_blade'
  | 'peace_bringer';

interface NormalizedWeaponPrototype {
  slot: WeaponAssetSlot;
  /** Grip pivot strictly at (0,0,0), blade/shaft extending forward along +Z */
  group: THREE.Group;
  targetLength: number;
  ownedGeometries: Set<THREE.BufferGeometry>;
  ownedMaterials: Set<THREE.Material>;
  ownedTextures: Set<THREE.Texture>;
}

const WEAPON_CONFIG: Record<
  WeaponAssetSlot,
  {
    /** Paths tried in order (supports exact Peace_Bringer.glb casing plus lowercase disk fallback) */
    paths: string[];
    targetLength: number;
    /** 0..1 fraction from hilt end toward tip placed at the hand grip (0,0,0) */
    gripRatio: number;
  }
> = {
  starter_sword: {
    paths: ['./assets/weapons/starter_sword.glb'],
    targetLength: 1.28,
    gripRatio: 0.16,
  },
  soul_dagger: {
    paths: ['./assets/weapons/soul_dagger.glb'],
    targetLength: 0.82,
    gripRatio: 0.2,
  },
  mist_rod: {
    paths: ['./assets/weapons/mist_rod.glb'],
    targetLength: 1.72,
    gripRatio: 0.42,
  },
  ice_staff: {
    paths: ['./assets/weapons/ice_staff.glb'],
    targetLength: 1.98,
    gripRatio: 0.4,
  },
  magma_mage_blade: {
    paths: ['./assets/weapons/magma_mage_blade.glb'],
    targetLength: 1.52,
    gripRatio: 0.16,
  },
  celestial_blade: {
    paths: ['./assets/weapons/celestial_blade.glb'],
    targetLength: 1.62,
    gripRatio: 0.16,
  },
  peace_bringer: {
    paths: ['./assets/weapons/Peace_Bringer.glb', './assets/weapons/peace_bringer.glb'],
    targetLength: 1.92,
    gripRatio: 0.15,
  },
};

/**
 * Maps equipped gear IDs / weapon IDs to custom /assets/weapons/*.glb slots.
 * Returns null for hammers/spears so they keep their procedural meshes.
 */
export function resolveWeaponAssetSlot(
  equippedGearId: string | undefined,
  weaponId: string,
): WeaponAssetSlot | null {
  switch (equippedGearId) {
    case 'damaged_blade_gear':
      return 'starter_sword';
    case 'whisper_fang_daggers':
    case 'mistveil_dagger':
    case 'soul_dagger_gear':
      return 'soul_dagger';
    case 'astrum_conduit_staff':
    case 'hermit_ember_staff':
    case 'crescent_starstaff':
    case 'mist_rod_gear':
      return 'mist_rod';
    case 'ice_staff_gear':
      return 'ice_staff';
    case 'moonlit_blade_gear':
    case 'celestial_blade_gear':
      return 'celestial_blade';
    case 'eclipse_twinblade':
    case 'magma_mage_blade_gear':
      return 'magma_mage_blade';
    case 'moonfall_greatsword':
    case 'peace_bringer_gear':
      return 'peace_bringer';
    case 'ember_warhammer':
    case 'hollow_secret_spear':
    case 'astral_halberd':
      return null;
    default:
      if (weaponId === 'moonlit_blade') return 'celestial_blade';
      return 'starter_sword';
  }
}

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
          ? THREE.MathUtils.clamp(1.0 - ext.glossinessFactor * 0.55, 0.25, 0.92)
          : 0.45;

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

/**
 * Lazy on-demand weapon .GLB loader for the player's right-hand socket & FPV viewmodel.
 * Never preloads all 7 weapons at startup — only fetches the equipped weapon when requested.
 */
export class WeaponAssetRegistry {
  private readonly loader = new GLTFLoader();
  private readonly prototypes = new Map<WeaponAssetSlot, NormalizedWeaponPrototype>();
  private readonly inFlight = new Map<WeaponAssetSlot, Promise<NormalizedWeaponPrototype | null>>();
  private readonly failed = new Set<WeaponAssetSlot>();
  private disposed = false;

  constructor() {
    this.loader.register(createSpecularGlossinessPlugin);
  }

  public getPrototype(slot: WeaponAssetSlot): NormalizedWeaponPrototype | null {
    return this.prototypes.get(slot) ?? null;
  }

  public createInstance(slot: WeaponAssetSlot): THREE.Group | null {
    const proto = this.prototypes.get(slot);
    if (!proto) return null;
    // Clone hierarchy while sharing geometries, materials, and textures cleanly
    const clone = proto.group.clone(true);
    clone.userData.sharedAsset = true;
    return clone;
  }

  public async ensureLoaded(slot: WeaponAssetSlot): Promise<NormalizedWeaponPrototype | null> {
    if (this.disposed) return null;
    const cached = this.prototypes.get(slot);
    if (cached) return cached;
    if (this.failed.has(slot)) return null;

    const existing = this.inFlight.get(slot);
    if (existing) return existing;

    const cfg = WEAPON_CONFIG[slot];
    const promise = (async (): Promise<NormalizedWeaponPrototype | null> => {
      for (const path of cfg.paths) {
        try {
          const res = await fetch(path, { cache: 'no-cache' });
          if (!res.ok) continue;
          const contentType = res.headers.get('content-type') || '';
          if (contentType.includes('text/html')) continue;
          const buf = await res.arrayBuffer();
          if (!isValidGltfOrGlbBuffer(buf) || this.disposed) continue;

          const gltf = await this.loader.parseAsync(buf, '');
          if (this.disposed) return null;

          const proto = this.normalizeWeaponScene(slot, gltf.scene);
          this.prototypes.set(slot, proto);
          return proto;
        } catch {
          // Try next fallback path (e.g. lowercase peace_bringer.glb)
        }
      }
      this.failed.add(slot);
      return null;
    })().finally(() => {
      this.inFlight.delete(slot);
    });

    this.inFlight.set(slot, promise);
    return promise;
  }

  private normalizeWeaponScene(slot: WeaponAssetSlot, source: THREE.Object3D): NormalizedWeaponPrototype {
    const cfg = WEAPON_CONFIG[slot];
    const ownedGeometries = new Set<THREE.BufferGeometry>();
    const ownedMaterials = new Set<THREE.Material>();
    const ownedTextures = new Set<THREE.Texture>();
    const maxTexSize = getLowRamMaxTextureSize();

    const orientGroup = new THREE.Group();
    orientGroup.add(source);
    orientGroup.updateMatrixWorld(true);

    const rawBox = new THREE.Box3().setFromObject(orientGroup);
    if (rawBox.isEmpty()) {
      throw new Error(`No renderable geometry in weapon ${slot}.glb`);
    }
    const rawSize = new THREE.Vector3();
    rawBox.getSize(rawSize);

    // Align the weapon's longest axis along +Z (matches swordPivot right-hand socket)
    if (rawSize.y >= rawSize.x && rawSize.y >= rawSize.z) {
      source.rotation.x += Math.PI / 2;
    } else if (rawSize.x >= rawSize.y && rawSize.x >= rawSize.z) {
      source.rotation.y -= Math.PI / 2;
    }
    orientGroup.updateMatrixWorld(true);

    const alignedBox = new THREE.Box3().setFromObject(orientGroup);
    const alignedSize = new THREE.Vector3();
    const alignedCenter = new THREE.Vector3();
    alignedBox.getSize(alignedSize);
    alignedBox.getCenter(alignedCenter);

    const len = Math.max(0.001, alignedSize.z);
    const scale = cfg.targetLength / len;

    // Place grip pivot (gripRatio from hilt end toward tip) strictly at (0,0,0)
    const gripZ = THREE.MathUtils.lerp(alignedBox.min.z, alignedBox.max.z, cfg.gripRatio);
    source.position.x -= alignedCenter.x;
    source.position.y -= alignedCenter.y;
    source.position.z -= gripZ;

    const root = new THREE.Group();
    root.name = `weapon_${slot}`;
    orientGroup.scale.setScalar(scale);
    root.add(orientGroup);
    root.updateMatrixWorld(true);

    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      if (mesh.geometry) {
        mesh.geometry.userData.sharedAsset = true;
        ownedGeometries.add(mesh.geometry);
      }
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (!mat) continue;
        mat.userData.sharedAsset = true;
        ownedMaterials.add(mat);
        const std = mat as THREE.MeshStandardMaterial;
        if (std.map) {
          std.map.colorSpace = THREE.SRGBColorSpace;
          downscaleTextureIfNeeded(std.map, maxTexSize);
          std.map.userData.sharedAsset = true;
          std.map.needsUpdate = true;
          ownedTextures.add(std.map);
        }
        if (std.emissiveMap) {
          std.emissiveMap.colorSpace = THREE.SRGBColorSpace;
          downscaleTextureIfNeeded(std.emissiveMap, maxTexSize);
          std.emissiveMap.userData.sharedAsset = true;
          std.emissiveMap.needsUpdate = true;
          ownedTextures.add(std.emissiveMap);
        }
        if (std.normalMap) {
          downscaleTextureIfNeeded(std.normalMap, maxTexSize);
          std.normalMap.userData.sharedAsset = true;
          ownedTextures.add(std.normalMap);
        }
        if (std.roughnessMap) {
          downscaleTextureIfNeeded(std.roughnessMap, maxTexSize);
          std.roughnessMap.userData.sharedAsset = true;
          ownedTextures.add(std.roughnessMap);
        }
        if (std.metalnessMap) {
          downscaleTextureIfNeeded(std.metalnessMap, maxTexSize);
          std.metalnessMap.userData.sharedAsset = true;
          ownedTextures.add(std.metalnessMap);
        }
        if (std.aoMap) {
          downscaleTextureIfNeeded(std.aoMap, maxTexSize);
          std.aoMap.userData.sharedAsset = true;
          ownedTextures.add(std.aoMap);
        }
      }
    });

    return {
      slot,
      group: root,
      targetLength: cfg.targetLength,
      ownedGeometries,
      ownedMaterials,
      ownedTextures,
    };
  }

  public dispose(): void {
    this.disposed = true;
    for (const proto of this.prototypes.values()) {
      for (const g of proto.ownedGeometries) g.dispose();
      for (const m of proto.ownedMaterials) m.dispose();
      for (const t of proto.ownedTextures) t.dispose();
      proto.ownedGeometries.clear();
      proto.ownedMaterials.clear();
      proto.ownedTextures.clear();
    }
    this.prototypes.clear();
    this.inFlight.clear();
  }
}
