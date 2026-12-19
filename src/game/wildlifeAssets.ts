import * as THREE from 'three';
import {
  GLTFLoader,
  type GLTFLoaderPlugin,
  type GLTFParser,
} from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { downscaleTextureIfNeeded, getLowRamMaxTextureSize } from './performance';

export type WildlifeAssetSlot = 'owl' | 'bat' | 'wolf' | 'firefly' | 'deer' | 'rabbit';

export interface WildlifeClipMap {
  idle: THREE.AnimationClip | null;
  move: THREE.AnimationClip | null;
  fly: THREE.AnimationClip | null;
  attack: THREE.AnimationClip | null;
}

export interface NormalizedWildlifePrototype {
  slot: WildlifeAssetSlot;
  unitGroup: THREE.Group;
  clips: THREE.AnimationClip[];
  clipMap: WildlifeClipMap;
  hasAnimations: boolean;
  targetHeight: number;
  ownedGeometries: Set<THREE.BufferGeometry>;
  ownedMaterials: Set<THREE.Material>;
  ownedTextures: Set<THREE.Texture>;
}

const SLOT_CONFIG: Record<
  WildlifeAssetSlot,
  { path: string; targetHeight: number; emissiveHex?: number; emissiveIntensity?: number }
> = {
  owl: {
    path: './assets/wildlife/owl.glb',
    targetHeight: 0.72,
  },
  bat: {
    path: './assets/wildlife/bat.glb',
    targetHeight: 0.56,
  },
  wolf: {
    path: './assets/wildlife/wolf.glb',
    targetHeight: 0.96,
  },
  firefly: {
    path: './assets/wildlife/firefly.glb',
    targetHeight: 0.28,
    emissiveHex: 0xffe46b,
    emissiveIntensity: 1.4,
  },
  deer: {
    path: './assets/wildlife/deer.glb',
    targetHeight: 1.38,
  },
  rabbit: {
    path: './assets/wildlife/rabbit.glb',
    targetHeight: 0.42,
  },
};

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

function isValidGltfOrGlbBuffer(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 12) return false;
  const view = new DataView(buffer);
  if (view.getUint32(0, true) === 0x46546c67) return true;
  const head = new TextDecoder()
    .decode(buffer.slice(0, Math.min(256, buffer.byteLength)))
    .trimStart();
  return head.startsWith('{') && head.includes('"asset"');
}

function classifyClips(clips: THREE.AnimationClip[]): WildlifeClipMap {
  const map: WildlifeClipMap = { idle: null, move: null, fly: null, attack: null };
  for (const clip of clips) {
    const n = clip.name.toLowerCase();
    if (!map.fly && /(fly|flap|wing|glide|soar|hover)/.test(n)) {
      map.fly = clip;
    } else if (!map.attack && /(attack|bite|snap|strike|howl|roar|lunge)/.test(n)) {
      map.attack = clip;
    } else if (!map.move && /(run|walk|trot|hop|jump|gallop|sprint|move)/.test(n)) {
      map.move = clip;
    } else if (!map.idle && /(idle|rest|perch|stand|breath|look)/.test(n)) {
      map.idle = clip;
    }
  }
  if (!map.idle && clips.length > 0) map.idle = clips[0];
  if (!map.move && clips.length > 1) map.move = clips[1];
  return map;
}

export class WildlifeModelController {
  public readonly root = new THREE.Group();
  private readonly visual: THREE.Object3D;
  private readonly mixer: THREE.AnimationMixer | null = null;
  private readonly actions: Partial<Record<keyof WildlifeClipMap, THREE.AnimationAction>> = {};
  private currentAction: THREE.AnimationAction | null = null;
  private readonly emissiveMats: THREE.MeshStandardMaterial[] = [];
  public readonly slot: WildlifeAssetSlot;
  public readonly hasRigAnimations: boolean;

  constructor(proto: NormalizedWildlifePrototype, scaleMul = 1.0) {
    this.slot = proto.slot;
    this.hasRigAnimations = proto.hasAnimations;

    // SkeletonUtils.clone preserves bone rigs while sharing geometry, materials & textures
    const cloned = SkeletonUtils.clone(proto.unitGroup);
    const h = proto.targetHeight * scaleMul;
    cloned.scale.setScalar(h);
    this.visual = cloned;
    this.root.add(cloned);

    if (proto.slot === 'firefly') {
      cloned.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (m instanceof THREE.MeshStandardMaterial) {
            this.emissiveMats.push(m);
          }
        }
      });
    }

    if (proto.clips.length > 0) {
      this.mixer = new THREE.AnimationMixer(cloned);
      for (const key of ['idle', 'move', 'fly', 'attack'] as const) {
        const clip = proto.clipMap[key];
        if (!clip) continue;
        const action = this.mixer.clipAction(clip);
        action.setLoop(THREE.LoopRepeat, Infinity);
        this.actions[key] = action;
      }
      const starter = this.actions.fly ?? this.actions.move ?? this.actions.idle;
      if (starter) {
        starter.play();
        this.currentAction = starter;
      }
    }
  }

  public update(
    dt: number,
    elapsed: number,
    mode: 'idle' | 'move' | 'fly' | 'attack',
    phase: number,
  ): void {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    if (this.mixer) {
      const target =
        (mode === 'fly' && (this.actions.fly ?? this.actions.move)) ||
        (mode === 'attack' && (this.actions.attack ?? this.actions.move)) ||
        (mode === 'move' && (this.actions.move ?? this.actions.fly)) ||
        this.actions.idle;
      if (target && target !== this.currentAction) {
        target.reset();
        target.setEffectiveWeight(1);
        target.play();
        if (this.currentAction) {
          this.currentAction.crossFadeTo(target, 0.2, true);
        }
        this.currentAction = target;
      }
      this.mixer.update(safeDt);
    }

    // Gentle procedural fallback motion for static / unrigged wildlife GLBs
    if (!this.hasRigAnimations) {
      if (this.slot === 'owl' || this.slot === 'bat') {
        const flap = Math.sin(elapsed * (this.slot === 'bat' ? 14 : 7.5) + phase);
        this.visual.rotation.z = flap * (this.slot === 'bat' ? 0.16 : 0.08);
        this.visual.rotation.x = mode === 'fly' ? 0.14 + Math.cos(elapsed * 4 + phase) * 0.06 : 0;
        if (mode === 'idle' && this.slot === 'owl') {
          this.visual.rotation.y = Math.sin(elapsed * 1.4 + phase) * 0.35;
        } else {
          this.visual.rotation.y = 0;
        }
      } else if (this.slot === 'firefly') {
        this.visual.rotation.x = Math.sin(elapsed * 3.8 + phase) * 0.14;
        this.visual.rotation.z = Math.cos(elapsed * 3.1 + phase) * 0.14;
      } else if (this.slot === 'wolf' || this.slot === 'deer' || this.slot === 'rabbit') {
        if (mode === 'move' || mode === 'attack') {
          const freq = this.slot === 'rabbit' ? 11 : this.slot === 'wolf' ? 9 : 7;
          const amp = this.slot === 'rabbit' ? 0.14 : 0.055;
          this.visual.rotation.x = Math.sin(elapsed * freq + phase) * amp;
          this.visual.rotation.z = Math.cos(elapsed * freq * 0.5 + phase) * (amp * 0.5);
        } else {
          this.visual.rotation.x = Math.sin(elapsed * 1.8 + phase) * 0.03;
          this.visual.rotation.z = 0;
        }
      }
    }

    if (this.slot === 'firefly' && this.emissiveMats.length > 0) {
      const pulse = 0.75 + 0.65 * Math.sin(elapsed * 3.2 + phase);
      for (const m of this.emissiveMats) {
        m.emissiveIntensity = pulse;
      }
    }
  }

  public dispose(): void {
    if (this.mixer) {
      this.mixer.stopAllAction();
      this.mixer.uncacheRoot(this.visual);
    }
    this.root.clear();
  }
}

/**
 * Lazy, zone-scoped wildlife .GLB registry.
 * Never fetches anything before Play is clicked; loads sequentially with a brief yield
 * and downscales textures to fit low-RAM devices (Itel P70 / Safe Mode).
 */
export class WildlifeAssetRegistry {
  private readonly loader = new GLTFLoader();
  private readonly prototypes = new Map<WildlifeAssetSlot, NormalizedWildlifePrototype>();
  private readonly probedSlots = new Set<WildlifeAssetSlot>();
  private probeChain: Promise<void> = Promise.resolve();
  private revision = 0;
  private disposed = false;

  constructor() {
    this.loader.register(createSpecularGlossinessPlugin);
  }

  public getRevision(): number {
    return this.revision;
  }

  public hasPrototype(slot: WildlifeAssetSlot): boolean {
    return this.prototypes.has(slot);
  }

  public createController(slot: WildlifeAssetSlot, scaleMul = 1.0): WildlifeModelController | null {
    const proto = this.prototypes.get(slot);
    if (!proto) return null;
    return new WildlifeModelController(proto, scaleMul);
  }

  public probeSlots(slots: WildlifeAssetSlot[]): Promise<void> {
    if (this.disposed) return this.probeChain;
    const pending = slots.filter((slot) => !this.probedSlots.has(slot));
    if (pending.length === 0) return this.probeChain;
    for (const slot of pending) {
      this.probedSlots.add(slot);
    }

    this.probeChain = this.probeChain.then(async () => {
      for (const slot of pending) {
        if (this.disposed) return;
        const cfg = SLOT_CONFIG[slot];
        try {
          const res = await fetch(cfg.path, { cache: 'no-cache' });
          if (!res.ok) continue;
          const contentType = res.headers.get('content-type') || '';
          if (contentType.includes('text/html')) continue;
          const buf = await res.arrayBuffer();
          if (!isValidGltfOrGlbBuffer(buf) || this.disposed) continue;

          const gltf = await this.loader.parseAsync(buf, '');
          if (this.disposed) continue;

          const proto = this.buildPrototype(slot, gltf.scene, gltf.animations ?? []);
          this.prototypes.set(slot, proto);
          this.revision += 1;
        } catch {
          // Missing or malformed wildlife .glb: keep procedural placeholder silently
        }
        await new Promise((r) => window.setTimeout(r, 48));
      }
    });
    return this.probeChain;
  }

  private buildPrototype(
    slot: WildlifeAssetSlot,
    scene: THREE.Object3D,
    clips: THREE.AnimationClip[],
  ): NormalizedWildlifePrototype {
    const cfg = SLOT_CONFIG[slot];
    const ownedGeometries = new Set<THREE.BufferGeometry>();
    const ownedMaterials = new Set<THREE.Material>();
    const ownedTextures = new Set<THREE.Texture>();
    const maxTexSize = getLowRamMaxTextureSize();

    const unitGroup = new THREE.Group();
    const mount = new THREE.Group();
    mount.add(scene);
    unitGroup.add(mount);
    unitGroup.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(unitGroup);
    if (box.isEmpty()) {
      throw new Error(`No renderable geometry in wildlife ${slot}.glb`);
    }
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(0.001, size.x, size.y, size.z);
    const scale = 1 / maxDim;
    scene.position.x -= center.x;
    scene.position.y -= box.min.y;
    scene.position.z -= center.z;
    mount.scale.setScalar(scale);

    // Orient quadrupeds & flying creatures forward along +Z if authored along X
    if (size.x > size.z * 1.45 && (slot === 'wolf' || slot === 'deer' || slot === 'rabbit')) {
      mount.rotation.y = Math.PI / 2;
    }
    unitGroup.updateMatrixWorld(true);

    unitGroup.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
        mesh.frustumCulled = false;
      }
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
        if (cfg.emissiveHex !== undefined && std instanceof THREE.MeshStandardMaterial) {
          std.emissive.setHex(cfg.emissiveHex);
          std.emissiveIntensity = cfg.emissiveIntensity ?? 1.2;
        }
      }
    });

    return {
      slot,
      unitGroup,
      clips,
      clipMap: classifyClips(clips),
      hasAnimations: clips.length > 0,
      targetHeight: cfg.targetHeight,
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
  }
}
