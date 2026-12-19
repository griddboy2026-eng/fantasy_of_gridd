import * as THREE from 'three';
import { disposeObject3DTree } from './performance';
import type { TexturePack } from './textures';
import {
  getContinentRegionAt,
  getRegionAnchor,
  getWalkableHeight,
  isDeepRiverWater,
} from './openWorld';
import type {
  WildlifeAssetRegistry,
  WildlifeAssetSlot,
  WildlifeModelController,
} from './wildlifeAssets';

export type WildlifeKind =
  | 'deer'
  | 'fox'
  | 'owl'
  | 'bat'
  | 'wolf'
  | 'shadow_stag'
  | 'ember_wolf'
  | 'void_boar';

export interface WildlifeEntity {
  kind: WildlifeKind;
  corrupted: boolean;
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  legs: THREE.Group[];
  wings?: [THREE.Group, THREE.Group];
  customController: WildlifeModelController | null;
  yaw: number;
  speed: number;
  targetX: number;
  targetZ: number;
  stateTimer: number;
  phase: number;
  flyHeight: number;
  accumDt: number;
  aggravated: boolean;
}

function kindToAssetSlot(kind: WildlifeKind): WildlifeAssetSlot | null {
  switch (kind) {
    case 'owl':
      return 'owl';
    case 'bat':
      return 'bat';
    case 'wolf':
    case 'ember_wolf':
      return 'wolf';
    case 'deer':
    case 'shadow_stag':
      return 'deer';
    default:
      return null;
  }
}

function buildQuadrupedWildlife(
  kind: Exclude<WildlifeKind, 'owl' | 'bat'>,
  textures: TexturePack,
): WildlifeEntity {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const isDeer = kind === 'deer' || kind === 'shadow_stag';
  const isBoar = kind === 'void_boar';
  const isFox = kind === 'fox';
  const isWolf = kind === 'wolf';
  const corrupted = kind === 'shadow_stag' || kind === 'ember_wolf' || kind === 'void_boar';

  const coatHex =
    kind === 'deer'
      ? 0x7a6554
      : kind === 'wolf'
        ? 0x6a707a
        : kind === 'fox'
          ? 0xc4612d
          : kind === 'shadow_stag'
            ? 0x22193d
            : kind === 'ember_wolf'
              ? 0x261722
              : 0x2c203d;

  const coatMat = new THREE.MeshStandardMaterial({
    map: textures.wovenCloak,
    color: coatHex,
    roughness: 0.88,
    flatShading: true,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color:
      kind === 'shadow_stag'
        ? 0x4eeeff
        : kind === 'ember_wolf'
          ? 0xff6224
          : kind === 'void_boar'
            ? 0xb86bff
            : kind === 'wolf'
              ? 0xc4cad4
              : kind === 'fox'
                ? 0xf0e4d0
                : 0xd1c4a8,
    emissive:
      kind === 'shadow_stag'
        ? 0x22c8ff
        : kind === 'ember_wolf'
          ? 0xe63a17
          : kind === 'void_boar'
            ? 0x862be6
            : 0x000000,
    emissiveIntensity: corrupted ? 1.55 : 0,
    roughness: 0.45,
    flatShading: true,
  });
  const eyeMat = new THREE.MeshBasicMaterial({
    color:
      kind === 'ember_wolf'
        ? 0xff9e38
        : kind === 'wolf'
          ? 0xffdf78
          : kind === 'shadow_stag'
            ? 0x62f2ff
            : kind === 'void_boar'
              ? 0xd98cff
              : 0x100e18,
  });

  const legH = isDeer ? 0.72 : isBoar ? 0.36 : isFox ? 0.32 : 0.52;
  const bodyW = isBoar ? 0.68 : isFox ? 0.32 : isWolf ? 0.44 : 0.48;
  const bodyH = isBoar ? 0.54 : isFox ? 0.28 : 0.46;
  const bodyL = isDeer ? 1.15 : isBoar ? 0.96 : isFox ? 0.72 : 1.08;

  body.position.y = legH + bodyH * 0.45;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(bodyW, bodyH, bodyL), coatMat);
  torso.castShadow = false;
  body.add(torso);

  // Tail
  const tail = new THREE.Mesh(
    new THREE.ConeGeometry(isFox || isWolf ? 0.12 : 0.08, isFox || isWolf ? 0.58 : 0.34, 5),
    isFox ? accentMat : coatMat,
  );
  tail.position.set(0, 0.05, -bodyL * 0.56);
  tail.rotation.x = -Math.PI * 0.68;
  body.add(tail);

  // Head & Neck
  const head = new THREE.Group();
  head.position.set(0, isDeer ? 0.36 : 0.12, bodyL * 0.52);
  body.add(head);

  if (isDeer) {
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.52, 5), coatMat);
    neck.position.set(0, 0.16, 0.08);
    neck.rotation.x = 0.25;
    head.add(neck);
  }
  const headY = isDeer ? 0.44 : 0.08;
  const cranium = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW * 0.62, bodyH * 0.62, bodyL * 0.4),
    coatMat,
  );
  cranium.position.set(0, headY, 0.22);
  head.add(cranium);

  // Eyes
  [-bodyW * 0.24, bodyW * 0.24].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), eyeMat);
    eye.position.set(ex, headY + 0.06, 0.38);
    head.add(eye);
  });

  if (isDeer) {
    [-0.14, 0.14].forEach((ax) => {
      const antler = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.68, 4), accentMat);
      antler.position.set(ax, headY + 0.42, 0.18);
      antler.rotation.z = ax > 0 ? -0.42 : 0.42;
      const tine = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.03, 0.35, 4), accentMat);
      tine.position.set(ax * 1.9, headY + 0.55, 0.24);
      tine.rotation.z = ax > 0 ? 0.35 : -0.35;
      head.add(antler, tine);
    });
  } else if (isBoar) {
    [-0.18, 0.18].forEach((tx) => {
      const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.32, 4), accentMat);
      tusk.position.set(tx, headY - 0.08, 0.44);
      tusk.rotation.x = 0.8;
      head.add(tusk);
    });
    for (let s = 0; s < 3; s++) {
      const crystal = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.32, 4), accentMat);
      crystal.position.set(0, bodyH * 0.65, -0.22 + s * 0.24);
      body.add(crystal);
    }
  } else if (kind === 'ember_wolf' || isWolf) {
    [-0.12, 0.12].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 4), coatMat);
      ear.position.set(ex, headY + 0.22, 0.18);
      head.add(ear);
    });
    if (kind === 'ember_wolf') {
      for (let s = 0; s < 3; s++) {
        const ridge = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 4), accentMat);
        ridge.position.set(0, bodyH * 0.56, -0.25 + s * 0.26);
        body.add(ridge);
      }
    }
  } else if (isFox) {
    [-0.09, 0.09].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.18, 4), coatMat);
      ear.position.set(ex, headY + 0.18, 0.16);
      head.add(ear);
    });
  }

  // 4 Articulated Legs
  const legs: THREE.Group[] = [];
  const legPositions: [number, number][] = [
    [-bodyW * 0.36, bodyL * 0.35],
    [bodyW * 0.36, bodyL * 0.35],
    [-bodyW * 0.36, -bodyL * 0.35],
    [bodyW * 0.36, -bodyL * 0.35],
  ];
  legPositions.forEach(([lx, lz]) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(lx, -bodyH * 0.35, lz);
    const legMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, legH, 5), coatMat);
    legMesh.position.y = -legH * 0.5;
    legPivot.add(legMesh);
    body.add(legPivot);
    legs.push(legPivot);
  });

  if (kind === 'shadow_stag') root.scale.setScalar(1.3);

  return {
    kind,
    corrupted,
    root,
    body,
    head,
    legs,
    customController: null,
    yaw: Math.random() * Math.PI * 2,
    speed: 0,
    targetX: 0,
    targetZ: 0,
    stateTimer: 1 + Math.random() * 4,
    phase: Math.random() * Math.PI * 2,
    flyHeight: 0,
    accumDt: 0,
    aggravated: false,
  };
}

function buildOwlWildlife(textures: TexturePack): WildlifeEntity {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const featherMat = new THREE.MeshStandardMaterial({
    map: textures.wovenCloak,
    color: 0x5c526e,
    roughness: 0.85,
    flatShading: true,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffd266 });

  const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), featherMat);
  torso.scale.set(0.95, 1.25, 0.9);
  body.add(torso);

  const head = new THREE.Group();
  head.position.set(0, 0.26, 0.14);
  const cranium = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), featherMat);
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.04), eyeMat);
  eyeL.position.set(-0.08, 0.04, 0.16);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.08;
  head.add(cranium, eyeL, eyeR);
  body.add(head);

  const wingL = new THREE.Group();
  wingL.position.set(-0.22, 0.06, 0);
  const wingLMesh = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.06, 0.34), featherMat);
  wingLMesh.position.x = -0.36;
  wingL.add(wingLMesh);

  const wingR = new THREE.Group();
  wingR.position.set(0.22, 0.06, 0);
  const wingRMesh = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.06, 0.34), featherMat);
  wingRMesh.position.x = 0.36;
  wingR.add(wingRMesh);

  body.add(wingL, wingR);

  return {
    kind: 'owl',
    corrupted: false,
    root,
    body,
    head,
    legs: [],
    wings: [wingL, wingR],
    customController: null,
    yaw: Math.random() * Math.PI * 2,
    speed: 4.8,
    targetX: 0,
    targetZ: 0,
    stateTimer: 2 + Math.random() * 4,
    phase: Math.random() * Math.PI * 2,
    flyHeight: 7.5 + Math.random() * 6.0,
    accumDt: 0,
    aggravated: false,
  };
}

function buildBatWildlife(): WildlifeEntity {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const batMat = new THREE.MeshStandardMaterial({
    color: 0x261d30,
    roughness: 0.78,
    flatShading: true,
    side: THREE.DoubleSide,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff5a68 });

  const torso = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), batMat);
  torso.scale.set(0.9, 1.0, 1.4);
  body.add(torso);

  const head = new THREE.Group();
  head.position.set(0, 0.04, 0.16);
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.03), eyeMat);
  eyeL.position.set(-0.05, 0.02, 0.05);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.05;
  head.add(eyeL, eyeR);
  body.add(head);

  const wingL = new THREE.Group();
  wingL.position.set(-0.1, 0.02, 0);
  const wingLMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.28), batMat);
  wingLMesh.rotation.x = -Math.PI / 2;
  wingLMesh.position.x = -0.31;
  wingL.add(wingLMesh);

  const wingR = new THREE.Group();
  wingR.position.set(0.1, 0.02, 0);
  const wingRMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.28), batMat);
  wingRMesh.rotation.x = -Math.PI / 2;
  wingRMesh.position.x = 0.31;
  wingR.add(wingRMesh);

  body.add(wingL, wingR);

  return {
    kind: 'bat',
    corrupted: false,
    root,
    body,
    head,
    legs: [],
    wings: [wingL, wingR],
    customController: null,
    yaw: Math.random() * Math.PI * 2,
    speed: 6.8,
    targetX: 0,
    targetZ: 0,
    stateTimer: 1.5 + Math.random() * 2.5,
    phase: Math.random() * Math.PI * 2,
    flyHeight: 3.4 + Math.random() * 4.5,
    accumDt: 0,
    aggravated: false,
  };
}

export class ContinentWildlifeManager {
  public readonly root = new THREE.Group();
  private entities: WildlifeEntity[] = [];
  private maxCount = 15;
  private frameCounter = 0;
  private assetRegistry: WildlifeAssetRegistry | null = null;
  private lastAssetRev = -1;

  constructor(private textures: TexturePack, assetRegistry?: WildlifeAssetRegistry) {
    this.assetRegistry = assetRegistry ?? null;
  }

  public setAssetRegistry(registry: WildlifeAssetRegistry | null): void {
    this.assetRegistry = registry;
    this.lastAssetRev = -1;
  }

  public setMaxCount(maxCount: number): void {
    this.maxCount = Math.max(0, Math.round(maxCount));
    while (this.entities.length > this.maxCount) {
      const removed = this.entities.pop()!;
      this.disposeEntity(removed);
    }
  }

  /**
   * Streams biome-appropriate wildlife .glb assets lazily AFTER Play is pressed.
   * Keeps peak RAM small on low-memory devices like the Itel P70.
   */
  public streamZoneWildlife(px: number, pz: number): void {
    if (!this.assetRegistry) return;
    const biome = getRegionAnchor(getContinentRegionAt(px, pz)).biome;
    const slots: WildlifeAssetSlot[] = ['owl', 'wolf', 'deer', 'rabbit', 'firefly'];

    const nearCaveOrVolcano = (px > 105 && pz < -80) || px > 250;
    const region = getContinentRegionAt(px, pz);
    const darkBiome =
      biome === 'catacombs' ||
      biome === 'void' ||
      biome === 'ashen' ||
      biome === 'castle' ||
      region === 'sunken_mist_grove' ||
      region === 'whispering_crypts' ||
      region === 'obsidian_caldera';
    if (nearCaveOrVolcano || darkBiome) {
      slots.push('bat');
    }
    void this.assetRegistry.probeSlots(slots);
  }

  private attachCustomModelIfAvailable(ent: WildlifeEntity): void {
    if (!this.assetRegistry || ent.customController) return;
    const slot = kindToAssetSlot(ent.kind);
    if (!slot || !this.assetRegistry.hasPrototype(slot)) return;
    const scaleMul = ent.kind === 'shadow_stag' ? 1.25 : ent.kind === 'ember_wolf' ? 1.12 : 1.0;
    const ctrl = this.assetRegistry.createController(slot, scaleMul);
    if (!ctrl) return;
    ent.customController = ctrl;
    ent.body.visible = false;
    ent.root.add(ctrl.root);
  }

  private disposeEntity(ent: WildlifeEntity): void {
    if (ent.customController) {
      ent.root.remove(ent.customController.root);
      ent.customController.dispose();
      ent.customController = null;
    }
    this.root.remove(ent.root);
    disposeObject3DTree(ent.root);
  }

  private pickSpeciesForPos(x: number, z: number): WildlifeKind {
    const region = getContinentRegionAt(x, z);
    const biome = getRegionAnchor(region).biome;
    const r = Math.random();
    if (region === 'sunken_mist_grove') {
      return r < 0.52 ? 'bat' : r < 0.8 ? 'owl' : 'deer';
    }
    if (region === 'whispering_crypts') {
      return r < 0.48 ? 'wolf' : r < 0.82 ? 'owl' : 'bat';
    }
    if (region === 'obsidian_caldera') {
      return r < 0.46 ? 'bat' : r < 0.82 ? 'ember_wolf' : 'owl';
    }
    if (region === 'astral_spire') {
      return r < 0.65 ? 'owl' : 'shadow_stag';
    }
    if (region === 'temple_first_dream') {
      return r < 0.58 ? 'owl' : 'deer';
    }
    const inFrostCave = x > 130 && x < 260 && z < -100;
    if (inFrostCave) {
      return r < 0.62 ? 'bat' : r < 0.85 ? 'wolf' : 'owl';
    }
    if (biome === 'ashen' || biome === 'void' || biome === 'catacombs') {
      return r < 0.36 ? 'bat' : r < 0.64 ? 'ember_wolf' : r < 0.86 ? 'void_boar' : 'shadow_stag';
    }
    if (biome === 'castle') {
      return r < 0.45 ? 'bat' : r < 0.78 ? 'owl' : 'shadow_stag';
    }
    if (biome === 'highlands') {
      return r < 0.36 ? 'wolf' : r < 0.62 ? 'owl' : r < 0.82 ? 'shadow_stag' : 'bat';
    }
    if (biome === 'astral' || biome === 'lunar') {
      return r < 0.34 ? 'owl' : r < 0.6 ? 'wolf' : r < 0.82 ? 'shadow_stag' : 'deer';
    }
    // Enchanted woods, Long Stretch, villages, riverbanks, stone ruins
    if (r < 0.28) return 'deer';
    if (r < 0.5) return 'wolf';
    if (r < 0.72) return 'owl';
    if (r < 0.86) return 'fox';
    return r < 0.94 ? 'bat' : 'shadow_stag';
  }

  private spawnNear(px: number, pz: number): void {
    for (let attempt = 0; attempt < 8; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 18 + Math.random() * 44;
      const x = px + Math.cos(ang) * dist;
      const z = pz + Math.sin(ang) * dist;
      if (isDeepRiverWater(x, z)) continue;

      const kind = this.pickSpeciesForPos(x, z);
      const ent =
        kind === 'owl'
          ? buildOwlWildlife(this.textures)
          : kind === 'bat'
            ? buildBatWildlife()
            : buildQuadrupedWildlife(kind, this.textures);
      const gy = getWalkableHeight(x, z);
      const airborne = kind === 'owl' || kind === 'bat';
      ent.root.position.set(x, airborne ? gy + ent.flyHeight : gy, z);
      ent.targetX = x + (Math.random() - 0.5) * 18;
      ent.targetZ = z + (Math.random() - 0.5) * 18;
      this.attachCustomModelIfAvailable(ent);
      this.root.add(ent.root);
      this.entities.push(ent);
      return;
    }
  }

  public update(dt: number, elapsed: number, playerPos: THREE.Vector3): void {
    this.frameCounter = (this.frameCounter + 1) & 0x3fffffff;

    // Hot-swap newly loaded .glb wildlife onto existing entities lazily
    if (this.assetRegistry) {
      const rev = this.assetRegistry.getRevision();
      if (rev !== this.lastAssetRev) {
        this.lastAssetRev = rev;
        for (const ent of this.entities) {
          this.attachCustomModelIfAvailable(ent);
        }
      }
    }

    // Keep a living ecosystem streamed around the player across the 70 × 40 continent
    while (this.entities.length < this.maxCount) {
      const before = this.entities.length;
      this.spawnNear(playerPos.x, playerPos.z);
      if (this.entities.length === before) break;
    }

    const clampedDt = Math.min(0.05, dt);

    for (let i = this.entities.length - 1; i >= 0; i--) {
      const ent = this.entities[i];
      const dxP = ent.root.position.x - playerPos.x;
      const dzP = ent.root.position.z - playerPos.z;
      const distP = Math.hypot(dxP, dzP);

      // Recycle wildlife that falls far behind the player (>80u) & dispose owned meshes cleanly
      if (distP > 80) {
        this.disposeEntity(ent);
        this.entities.splice(i, 1);
        continue;
      }

      // 35..80 units: update every 4th frame accumulating dt; <=35 units: every frame
      let stepDt = clampedDt;
      if (distP > 35) {
        ent.accumDt += clampedDt;
        if ((this.frameCounter + i) % 4 !== 0) {
          continue;
        }
        stepDt = Math.min(0.05, ent.accumDt);
        ent.accumDt = 0;
      } else {
        ent.accumDt = 0;
      }

      if (ent.kind === 'owl' || ent.kind === 'bat') {
        const isBat = ent.kind === 'bat';
        ent.yaw += stepDt * (isBat ? 0.95 + Math.sin(elapsed * 1.8 + ent.phase) * 0.45 : 0.42);
        const speed = isBat ? 6.8 : 5.4;
        ent.root.position.x += Math.sin(ent.yaw) * speed * stepDt;
        ent.root.position.z += Math.cos(ent.yaw) * speed * stepDt;
        const gy = getWalkableHeight(ent.root.position.x, ent.root.position.z);
        const wave = Math.sin(elapsed * (isBat ? 2.6 : 1.4) + ent.phase) * (isBat ? 1.15 : 1.4);
        ent.root.position.y = THREE.MathUtils.damp(
          ent.root.position.y,
          gy + ent.flyHeight + wave,
          2.6,
          stepDt,
        );
        ent.root.rotation.y = ent.yaw;
        if (ent.customController) {
          ent.customController.update(stepDt, elapsed, 'fly', ent.phase);
        } else if (ent.wings) {
          const flap = Math.sin(elapsed * (isBat ? 14.5 : 8.5) + ent.phase) * (isBat ? 0.78 : 0.62);
          ent.wings[0].rotation.z = flap;
          ent.wings[1].rotation.z = -flap;
        }
        continue;
      }

      // Grounded wildlife: neutral wolves stalk cautiously if approached (<7.5m), deer/foxes flee
      ent.stateTimer -= stepDt;
      if (ent.kind === 'wolf' && distP < 7.5) {
        ent.aggravated = true;
        // Circle/approach cautiously without getting stuck inside player
        const toPlayerYaw = Math.atan2(-dxP, -dzP);
        ent.targetX = playerPos.x + Math.sin(toPlayerYaw + 1.15) * 4.2;
        ent.targetZ = playerPos.z + Math.cos(toPlayerYaw + 1.15) * 4.2;
        ent.speed = 4.4;
        ent.stateTimer = 1.6;
      } else if (ent.kind === 'wolf' && distP > 13) {
        ent.aggravated = false;
      } else if (!ent.corrupted && ent.kind !== 'wolf' && distP < 8.5) {
        const fleeAngle = Math.atan2(dxP, dzP);
        ent.targetX = ent.root.position.x + Math.sin(fleeAngle) * 14;
        ent.targetZ = ent.root.position.z + Math.cos(fleeAngle) * 14;
        ent.speed = ent.kind === 'fox' ? 6.4 : 5.6;
        ent.stateTimer = 2.4;
      } else if (ent.stateTimer <= 0) {
        if (Math.random() < 0.42) {
          ent.speed = 0;
          ent.stateTimer = 2.2 + Math.random() * 3.0;
        } else {
          ent.targetX = ent.root.position.x + (Math.random() - 0.5) * 20;
          ent.targetZ = ent.root.position.z + (Math.random() - 0.5) * 20;
          ent.speed = ent.corrupted || ent.kind === 'wolf' ? 3.2 : 2.3;
          ent.stateTimer = 3.0 + Math.random() * 4.0;
        }
      }

      const tx = ent.targetX - ent.root.position.x;
      const tz = ent.targetZ - ent.root.position.z;
      const tDist = Math.hypot(tx, tz);
      let movingSpeed = 0;
      if (ent.speed > 0.1 && tDist > 1.0) {
        const desiredYaw = Math.atan2(tx, tz);
        let diff = desiredYaw - ent.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        ent.yaw += diff * Math.min(1, stepDt * 4.5);

        const nx = ent.root.position.x + Math.sin(ent.yaw) * ent.speed * stepDt;
        const nz = ent.root.position.z + Math.cos(ent.yaw) * ent.speed * stepDt;
        if (!isDeepRiverWater(nx, nz)) {
          ent.root.position.x = nx;
          ent.root.position.z = nz;
          movingSpeed = ent.speed;
        } else {
          ent.stateTimer = 0;
        }
      }

      const gy = getWalkableHeight(ent.root.position.x, ent.root.position.z);
      ent.root.position.y = THREE.MathUtils.damp(ent.root.position.y, gy, 14, stepDt);
      ent.root.rotation.y = ent.yaw;

      if (ent.customController) {
        const mode = ent.aggravated ? 'attack' : movingSpeed > 0.2 ? 'move' : 'idle';
        ent.customController.update(stepDt, elapsed, mode, ent.phase);
      } else if (movingSpeed > 0.2) {
        ent.phase += stepDt * (4.5 + movingSpeed * 1.4);
        const swing = Math.sin(ent.phase) * 0.58;
        ent.legs[0].rotation.x = swing;
        ent.legs[3].rotation.x = swing;
        ent.legs[1].rotation.x = -swing;
        ent.legs[2].rotation.x = -swing;
        ent.head.rotation.x = THREE.MathUtils.damp(ent.head.rotation.x, 0, 6, stepDt);
      } else {
        for (const leg of ent.legs) {
          leg.rotation.x = THREE.MathUtils.damp(leg.rotation.x, 0, 8, stepDt);
        }
        ent.head.rotation.x = THREE.MathUtils.damp(
          ent.head.rotation.x,
          0.32 + Math.sin(elapsed * 2.2 + ent.phase) * 0.12,
          4,
          stepDt,
        );
      }
    }
  }

  /** Contributes nearby ground wildlife positions to GPU foliage bending */
  public appendBenders(px: number, pz: number, out: THREE.Vector4[], maxTotal: number): void {
    for (let i = 0; i < this.entities.length && out.length < maxTotal; i++) {
      const ent = this.entities[i];
      if (ent.kind === 'owl' || ent.kind === 'bat') continue;
      const p = ent.root.position;
      if (Math.hypot(p.x - px, p.z - pz) < 26) {
        out.push(new THREE.Vector4(p.x, p.y, p.z, 1.45));
      }
    }
  }

  public dispose(): void {
    for (const ent of this.entities) {
      this.disposeEntity(ent);
    }
    this.entities = [];
  }
}
