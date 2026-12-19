import * as THREE from 'three';
import type { TexturePack } from './textures';
import type { OreType, PortalTheme } from './types';

export {
  type WandererRig,
  type CompanionRig,
  buildWandererModel as createWandererModel,
  buildCompanionModel as createCompanionModel,
  buildBlueHermitNpc as createBlueHermitNpc,
  buildRiverSeerNpc as createRiverSeerNpc,
  buildStarlessOneNpc as createStarlessOneNpc,
  buildBrokenTwinNpc as createBrokenTwinNpc,
  buildBrannickNpc as createBrannickNpc,
  buildElderNpc as createElderNpc,
  buildTownsfolkNpc as createTownsfolkNpc,
} from './characterModels';

export {
  type EnemyKind,
  type EnemyVisualRig,
  buildEnemyVisual as createEnemyVisual,
} from './enemyModels';

export interface HollowTreeRig {
  root: THREE.Group;
  facePivot: THREE.Group;
  hasTurnedOnce: boolean;
}

export interface BrazierRig {
  id: string;
  root: THREE.Group;
  flameGroup: THREE.Group;
  light: THREE.PointLight;
  lit: boolean;
}

export interface ChestRig {
  id: string;
  root: THREE.Group;
  lidPivot: THREE.Group;
  glow: THREE.Mesh;
  opened: boolean;
  rewardLabel: string;
  moonShards: number;
  potions: number;
  oreReward?: Partial<Record<OreType, number>>;
  loreTitle?: string;
  loreText?: string;
  trinketId?: string;
  gearId?: string;
}

export interface SecretWallRig {
  id: string;
  kind: 'illusionary' | 'breakable';
  x: number;
  z: number;
  radius: number;
  root: THREE.Group;
  wallMesh: THREE.Group;
  shimmerMesh: THREE.Mesh;
  broken: boolean;
  secretHint: string;
}


export interface OreVeinRig {
  id: string;
  oreType: OreType;
  amount: number;
  root: THREE.Group;
  crystalGroup: THREE.Group;
  mined: boolean;
}

export interface FrostHazardRig {
  id: string;
  x: number;
  z: number;
  radius: number;
  root: THREE.Group;
  flameCore: THREE.Group;
  iceShell: THREE.Mesh;
  light: THREE.PointLight;
  frozenTimer: number;
  permanentUnlock?: boolean;
  unlocked: boolean;
}

// Act III Rigs
export interface GravityAnchorRig {
  id: string;
  x: number;
  z: number;
  root: THREE.Group;
  crystal: THREE.Mesh;
  ring: THREE.Mesh;
  aligned: boolean;
  baseY: number;
}

export interface ShiftingStarRig {
  mesh: THREE.Mesh;
  angle: number;
  radius: number;
  height: number;
  shiftedOnce: boolean;
}

export interface WatchingStatueRig {
  root: THREE.Group;
  eyePivot: THREE.Group;
}

export interface LoopingHouseRig {
  group: THREE.Group;
  baseX: number;
  baseZ: number;
  baseRot: number;
}

export interface MemoryEchoRig {
  id: string;
  root: THREE.Group;
  prism: THREE.Mesh;
  collected: boolean;
  title: string;
  lines: string[];
}


function addContactShadow(parent: THREE.Object3D, radius: number, textures: TexturePack): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), mat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  parent.add(shadow);
  return shadow;
}


export function createHollowFacedTree(
  textures: TexturePack,
  scale = 1,
  hollowFaced = true,
): HollowTreeRig {
  const root = new THREE.Group();
  addContactShadow(root, 2.2 * scale, textures);

  const barkMat = new THREE.MeshStandardMaterial({
    map: textures.bark,
    color: 0x453b63,
    roughness: 0.92,
    metalness: 0.04,
    flatShading: true,
  });
  const foliageDeepMat = new THREE.MeshStandardMaterial({
    color: 0x181f42,
    emissive: 0x0b132b,
    emissiveIntensity: 0.42,
    roughness: 0.88,
    metalness: 0.04,
    flatShading: true,
  });
  const foliageTipMat = new THREE.MeshStandardMaterial({
    color: 0x223859,
    emissive: 0x10283d,
    emissiveIntensity: 0.45,
    roughness: 0.84,
    flatShading: true,
  });
  const paleBarkMat = new THREE.MeshStandardMaterial({
    color: 0x67608a,
    roughness: 0.84,
    flatShading: true,
  });
  const cavityMat = new THREE.MeshStandardMaterial({
    color: 0x05040c,
    roughness: 1.0,
    flatShading: true,
  });

  // Gnarled lower & subtly bent upper trunk (organic taper, zero rigid cylinder stick)
  const lowerTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.88, 2.6, 6), barkMat);
  lowerTrunk.position.y = 1.25;
  lowerTrunk.castShadow = true;
  lowerTrunk.receiveShadow = true;
  const upperTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.56, 2.5, 6), barkMat);
  upperTrunk.position.set(0.12, 3.55, -0.06);
  upperTrunk.rotation.z = -0.09;
  upperTrunk.rotation.x = -0.05;
  upperTrunk.castShadow = true;
  root.add(lowerTrunk, upperTrunk);

  // 4 sprawling root buttresses gripping the uneven forest floor
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + 0.35;
    const rootLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.34, 1.85, 5), barkMat);
    rootLeg.position.set(Math.cos(ang) * 0.88, 0.36, Math.sin(ang) * 0.88);
    rootLeg.rotation.z = -Math.cos(ang) * 0.92;
    rootLeg.rotation.x = Math.sin(ang) * 0.92;
    root.add(rootLeg);
  }

  // 4 gnarled reaching branches with layered sculpted faceted foliage boughs (no cones!)
  const branchSpecs = [
    { ang: 0.35, h: 4.05, len: 2.05, tilt: 0.68, leafR: 1.48 },
    { ang: 1.95, h: 4.35, len: 1.9, tilt: 0.62, leafR: 1.38 },
    { ang: 3.45, h: 3.9, len: 2.1, tilt: 0.72, leafR: 1.52 },
    { ang: 5.05, h: 4.5, len: 1.75, tilt: 0.58, leafR: 1.32 },
  ];

  branchSpecs.forEach((b, idx) => {
    const bx = Math.cos(b.ang) * b.len * 0.52;
    const bz = Math.sin(b.ang) * b.len * 0.52;
    const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.22, b.len, 5), barkMat);
    limb.position.set(bx, b.h, bz);
    limb.rotation.z = -Math.cos(b.ang) * b.tilt;
    limb.rotation.x = Math.sin(b.ang) * b.tilt;
    root.add(limb);

    const bough = new THREE.Mesh(
      new THREE.DodecahedronGeometry(b.leafR, 0),
      idx % 2 === 0 ? foliageDeepMat : foliageTipMat,
    );
    bough.scale.set(1.22, 0.66, 1.12);
    bough.position.set(Math.cos(b.ang) * (b.len * 0.86), b.h + 0.62, Math.sin(b.ang) * (b.len * 0.86));
    bough.rotation.set(0.2 * idx, b.ang, 0.15);
    bough.castShadow = idx === 0;
    root.add(bough);
  });

  // Crown canopy clusters overhead
  const crownMain = new THREE.Mesh(new THREE.DodecahedronGeometry(1.92, 0), foliageDeepMat);
  crownMain.scale.set(1.18, 0.72, 1.14);
  crownMain.position.set(0.12, 5.75, -0.04);
  const crownTop = new THREE.Mesh(new THREE.DodecahedronGeometry(1.28, 0), foliageTipMat);
  crownTop.scale.set(1.1, 0.68, 1.05);
  crownTop.position.set(-0.22, 6.72, 0.18);
  root.add(crownMain, crownTop);

  const facePivot = new THREE.Group();
  facePivot.position.y = 2.08;
  root.add(facePivot);

  if (hollowFaced) {
    const facePlate = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), paleBarkMat);
    facePlate.scale.set(0.86, 1.32, 0.42);
    facePlate.position.set(0, 0, 0.56);
    facePivot.add(facePlate);

    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.22, 0.14), cavityMat);
    eyeL.position.set(-0.15, 0.16, 0.68);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.15;

    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.34, 0.14), cavityMat);
    mouth.position.set(0, -0.22, 0.68);

    const glintMat = new THREE.MeshBasicMaterial({ color: 0x4ef0ff });
    const glintL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.03), glintMat);
    glintL.position.set(-0.15, 0.16, 0.76);
    const glintR = glintL.clone();
    glintR.position.x = 0.15;

    facePivot.add(eyeL, eyeR, mouth, glintL, glintR);
  }

  root.scale.setScalar(scale);
  return { root, facePivot, hasTurnedOnce: false };
}

export function createGlowingMushroomCluster(scale = 1): THREE.Group {
  const group = new THREE.Group();
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x9ec4db, roughness: 0.72, flatShading: true });
  const gillMat = new THREE.MeshStandardMaterial({
    color: 0x62f7ff,
    emissive: 0x26e8ff,
    emissiveIntensity: 1.75,
    roughness: 0.3,
    flatShading: true,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x1688b5,
    emissive: 0x1bd2f2,
    emissiveIntensity: 1.15,
    roughness: 0.38,
    metalness: 0.08,
    flatShading: true,
  });
  const spotMat = new THREE.MeshBasicMaterial({ color: 0xb8fbff });

  const offsets = [
    { x: 0, z: 0, h: 0.74, r: 0.46, leanX: 0.08, leanZ: -0.05 },
    { x: 0.48, z: 0.24, h: 0.5, r: 0.32, leanX: -0.18, leanZ: 0.12 },
    { x: -0.38, z: 0.3, h: 0.4, r: 0.25, leanX: 0.2, leanZ: 0.1 },
    { x: 0.14, z: -0.34, h: 0.32, r: 0.19, leanX: -0.1, leanZ: -0.18 },
  ];

  offsets.forEach((m) => {
    const shroom = new THREE.Group();
    shroom.position.set(m.x, 0, m.z);
    shroom.rotation.set(m.leanX, m.x * 3, m.leanZ);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(m.r * 0.22, m.r * 0.36, m.h, 6), stemMat);
    stem.position.y = m.h * 0.5;

    // Sculpted domed cap (hemisphere) + glowing bioluminescent under-gills (zero plain cones!)
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(m.r, 7, 4, 0, Math.PI * 2, 0, Math.PI * 0.58),
      capMat,
    );
    cap.scale.set(1.06, 0.78, 1.06);
    cap.position.y = m.h - m.r * 0.08;

    const gills = new THREE.Mesh(new THREE.CylinderGeometry(m.r * 0.92, m.r * 0.32, m.r * 0.18, 7), gillMat);
    gills.position.y = m.h - m.r * 0.1;

    const spot = new THREE.Mesh(new THREE.DodecahedronGeometry(m.r * 0.16, 0), spotMat);
    spot.scale.set(1.2, 0.45, 1.2);
    spot.position.set(m.r * 0.28, m.h + m.r * 0.42, m.r * 0.12);

    shroom.add(stem, cap, gills, spot);
    group.add(shroom);
  });

  group.scale.setScalar(scale);
  return group;
}

export function createAwakeningMonument(textures: TexturePack): THREE.Group {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.weatheredStone,
    color: 0x5c6288,
    roughness: 0.85,
    metalness: 0.12,
    flatShading: true,
  });
  const cyanGlyphMat = new THREE.MeshStandardMaterial({
    color: 0x7ef2ff,
    emissive: 0x22e6ff,
    emissiveIntensity: 1.5,
    roughness: 0.25,
    flatShading: true,
  });
  const sunGlyphMat = new THREE.MeshStandardMaterial({
    color: 0xf7b955,
    emissive: 0xe6882e,
    emissiveIntensity: 1.1,
    roughness: 0.3,
    flatShading: true,
  });

  const step1 = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.9, 0.32, 8), stoneMat);
  step1.position.y = 0.16;
  const step2 = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.0, 0.34, 8), stoneMat);
  step2.position.y = 0.48;
  const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.92, 4.1, 6), stoneMat);
  obelisk.position.y = 2.65;
  obelisk.castShadow = true;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.8, 6), stoneMat);
  cap.position.y = 5.1;

  const moonRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.06, 5, 10, Math.PI * 1.35), cyanGlyphMat);
  moonRing.position.set(0, 3.2, 0.68);
  moonRing.rotation.z = 0.6;
  const sunDisc = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), sunGlyphMat);
  sunDisc.position.set(0, 2.1, 0.76);
  group.add(step1, step2, obelisk, cap, moonRing, sunDisc);
  return group;
}

export function createWatchtower(textures: TexturePack): THREE.Group {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.weatheredStone,
    color: 0x4c527a,
    roughness: 0.88,
    metalness: 0.1,
    flatShading: true,
  });
  const runeMat = new THREE.MeshStandardMaterial({
    color: 0x62e8ff,
    emissive: 0x22e6ff,
    emissiveIntensity: 1.4,
    flatShading: true,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.8, 1.2, 8), stoneMat);
  base.position.y = 0.6;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.7, 9.5, 8), stoneMat);
  shaft.position.set(0, 5.7, -3.5);
  shaft.castShadow = true;
  group.add(base, shaft);

  for (let i = 0; i < 6; i++) {
    const ang = (i * Math.PI * 2) / 6;
    const h = i % 2 === 0 ? 1.4 : 0.75;
    const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.95, h, 0.75), stoneMat);
    merlon.position.set(Math.cos(ang) * 2.9, 10.6 + h * 0.5, -3.5 + Math.sin(ang) * 2.9);
    merlon.rotation.y = -ang;
    group.add(merlon);
  }

  const archFrame = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.2, 1.1), stoneMat);
  archFrame.position.set(0, 2.2, -0.35);
  const doorVoid = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 2.5, 1.15),
    new THREE.MeshBasicMaterial({ color: 0x090b1a }),
  );
  doorVoid.position.set(0, 1.85, -0.32);
  const astrolabe = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.08, 5, 12), runeMat);
  astrolabe.position.set(0, 11.4, -3.5);
  astrolabe.rotation.x = Math.PI / 3;
  group.add(archFrame, doorVoid, astrolabe);
  return group;
}

// =========================================================================
// ACT III SURREAL LANDMARKS
// =========================================================================

// Giant Celestial Flower (Astral Grasslands landmark)
export function createCelestialFlower(scale = 1): THREE.Group {
  const group = new THREE.Group();
  const stemMat = new THREE.MeshStandardMaterial({
    color: 0x1a3b5c,
    emissive: 0x0e2a47,
    roughness: 0.75,
    flatShading: true,
  });
  const petalMat = new THREE.MeshStandardMaterial({
    color: 0x45d8ff,
    emissive: 0x22c8ff,
    emissiveIntensity: 1.25,
    roughness: 0.3,
    flatShading: true,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xffd27a,
    emissive: 0xff9b42,
    emissiveIntensity: 1.7,
    flatShading: true,
  });

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 3.2, 5), stemMat);
  stem.position.y = 1.6;
  group.add(stem);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const petal = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.85, 4), petalMat);
    petal.position.set(Math.cos(a) * 0.85, 3.45, Math.sin(a) * 0.85);
    petal.rotation.z = -Math.cos(a) * 0.9;
    petal.rotation.x = Math.sin(a) * 0.9;
    group.add(petal);
  }

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), coreMat);
  core.position.y = 3.65;
  group.add(core);
  group.scale.setScalar(scale);
  return group;
}

// Gravity Thread Floating Anchor (levitates high until tethered into alignment!)
export function createGravityAnchor(
  id: string,
  x: number,
  z: number,
  aligned: boolean,
): GravityAnchorRig {
  const root = new THREE.Group();
  root.position.set(x, 0, z);

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x3b355e,
    roughness: 0.82,
    metalness: 0.25,
    flatShading: true,
  });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: aligned ? 0x5be8ff : 0xb86bff,
    emissive: aligned ? 0x22e6ff : 0x7b29e6,
    emissiveIntensity: 1.65,
    roughness: 0.2,
    flatShading: true,
  });

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.15, 0.65, 6), stoneMat);
  plinth.position.y = 0.32;
  root.add(plinth);

  const baseY = aligned ? 1.8 : 4.8;
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.72, 0), crystalMat);
  crystal.position.y = baseY;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.07, 5, 10), crystalMat);
  ring.position.y = baseY;
  root.add(crystal, ring);

  return { id, x, z, root, crystal, ring, aligned, baseY };
}

// Forgotten Observatory Spinning Celestial Orrery (with missing 3rd sphere!)
export function createObservatoryOrrery(): THREE.Group {
  const group = new THREE.Group();
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc9a45a,
    roughness: 0.3,
    metalness: 0.85,
    flatShading: true,
  });
  const moonMat = new THREE.MeshStandardMaterial({
    color: 0x9cf7ff,
    emissive: 0x22e6ff,
    emissiveIntensity: 1.5,
    flatShading: true,
  });
  const sunMat = new THREE.MeshStandardMaterial({
    color: 0xff9e42,
    emissive: 0xe64a1c,
    emissiveIntensity: 1.5,
    flatShading: true,
  });

  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.2, 1.4, 8), brassMat);
  pedestal.position.y = 0.7;
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.14, 5, 18), brassMat);
  ring1.position.y = 4.2;
  ring1.rotation.x = Math.PI / 3;
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.12, 5, 16), brassMat);
  ring2.position.y = 4.2;
  ring2.rotation.y = Math.PI / 4;
  // Broken 3rd orbital track symbolizing the erased Third Companion
  const ring3Broken = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.1, 5, 10, Math.PI * 1.1), brassMat);
  ring3Broken.position.y = 4.2;

  const moonOrb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 0), moonMat);
  moonOrb.position.set(-4.2, 4.5, 0);
  const sunOrb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 0), sunMat);
  sunOrb.position.set(3.0, 4.8, 0.8);

  group.add(pedestal, ring1, ring2, ring3Broken, moonOrb, sunOrb);
  return group;
}

// Dimension A: Inverted Hanging Castle beneath a Floating Sky Slab
export function createInvertedHangingCastle(textures: TexturePack): THREE.Group {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.weatheredStone,
    color: 0x3b2f59,
    roughness: 0.85,
    flatShading: true,
  });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xb86bff });

  // Floating island top cap
  const slab = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 3.8, 1.8, 7), stoneMat);
  slab.position.y = 0;
  // Inverted keep pointing DOWNWARD beneath the island!
  const keep = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.6, 4.2), stoneMat);
  keep.position.y = -2.4;
  const spire = new THREE.Mesh(new THREE.ConeGeometry(1.6, 4.2, 5), stoneMat);
  spire.rotation.x = Math.PI; // pointing down
  spire.position.y = -6.2;
  const win = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.2, 4.35), glowMat);
  win.position.y = -2.4;
  group.add(slab, keep, spire, win);
  return group;
}

// Dimension A: Upward-Flowing Celestial River Column
export function createUpwardRiverColumn(): THREE.Group {
  const group = new THREE.Group();
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x3ceeff,
    emissive: 0x1fc4eb,
    emissiveIntensity: 1.25,
    transparent: true,
    opacity: 0.62,
    flatShading: true,
  });
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.65, 22, 6, 1, true), waterMat);
  col.position.y = 11;
  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.16, 4, 10), waterMat);
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = 0.25;
  group.add(col, baseRing);
  return group;
}

// Dimension B: Hidden Memory Echo Prism
export function createMemoryEcho(
  id: string,
  collected: boolean,
  title: string,
  lines: string[],
): MemoryEchoRig {
  const root = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0x9cf7ff,
    emissive: 0x3ceeff,
    emissiveIntensity: 1.8,
    transparent: true,
    opacity: collected ? 0.25 : 0.9,
    flatShading: true,
  });
  const prism = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), mat);
  prism.position.y = 1.45;
  const base = new THREE.Mesh(
    new THREE.TorusGeometry(0.75, 0.06, 4, 10),
    new THREE.MeshBasicMaterial({ color: 0x52eeff, transparent: true, opacity: collected ? 0.2 : 0.7 }),
  );
  base.rotation.x = Math.PI / 2;
  base.position.y = 0.12;
  root.add(prism, base);
  return { id, root, prism, collected, title, lines };
}

// Dimension C: Celestial Statue with Moving Eyes that track the Wanderer!
export function createWatchingStatue(textures: TexturePack): WatchingStatueRig {
  const root = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.weatheredStone,
    color: 0x453d63,
    roughness: 0.85,
    flatShading: true,
  });
  const eyeGlow = new THREE.MeshBasicMaterial({ color: 0x62f2ff });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.2, 2.2), stoneMat);
  plinth.position.y = 0.6;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 1.05, 3.8, 6), stoneMat);
  body.position.y = 3.1;
  const wingL = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.4, 0.26), stoneMat);
  wingL.position.set(-1.15, 3.6, -0.45);
  wingL.rotation.z = 0.3;
  const wingR = wingL.clone();
  wingR.position.x = 1.15;
  wingR.rotation.z = -0.3;
  root.add(plinth, body, wingL, wingR);

  // Articulated Head/Eye Pivot that smoothly follows the player
  const eyePivot = new THREE.Group();
  eyePivot.position.y = 5.45;
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 0), stoneMat);
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.14), eyeGlow);
  eyeL.position.set(-0.2, 0.08, 0.56);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.2;
  eyePivot.add(head, eyeL, eyeR);
  root.add(eyePivot);

  return { root, eyePivot };
}

// Dimension C: Floating Impossible Staircase
export function createFloatingStaircase(textures: TexturePack): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    map: textures.weatheredStone,
    color: 0x3b325c,
    roughness: 0.86,
    flatShading: true,
  });
  for (let i = 0; i < 8; i++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.35, 1.15), mat);
    step.position.set(0, i * 0.72, -i * 1.15);
    group.add(step);
  }
  return group;
}

export function createMountainForge(textures: TexturePack): THREE.Group {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.weatheredStone,
    color: 0x4a4559,
    roughness: 0.88,
    flatShading: true,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x2c2d3d,
    roughness: 0.38,
    metalness: 0.82,
    flatShading: true,
  });
  const emberMat = new THREE.MeshStandardMaterial({
    color: 0xff8a2b,
    emissive: 0xff5a1f,
    emissiveIntensity: 2.0,
    flatShading: true,
  });

  const hearth = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.6, 2.4), stoneMat);
  hearth.position.set(0, 0.8, -1.8);
  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.25, 4.8, 6), stoneMat);
  chimney.position.set(0, 3.8, -2.1);
  const coalBed = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.35, 1.1), emberMat);
  coalBed.position.set(0, 1.62, -1.55);
  const anvilBase = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.65, 0.72), ironMat);
  anvilBase.position.set(0, 0.33, 0.8);
  const anvilTop = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.36, 0.62), ironMat);
  anvilTop.position.set(0, 0.82, 0.8);
  const anvilHorn = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.65, 5), ironMat);
  anvilHorn.rotation.z = -Math.PI / 2;
  anvilHorn.position.set(1.02, 0.82, 0.8);
  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 3.4, 0.26), stoneMat);
  postL.position.set(-2.2, 1.7, 1.2);
  const postR = postL.clone();
  postR.position.x = 2.2;
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 0.32, 4.6),
    new THREE.MeshStandardMaterial({ map: textures.timber, color: 0x3b2a25, roughness: 0.9, flatShading: true }),
  );
  roof.position.set(0, 3.55, -0.2);
  roof.rotation.x = 0.14;
  const forgeLight = new THREE.PointLight(0xff8c38, 7.2, 18, 1.5);
  forgeLight.position.set(0, 2.3, -0.5);
  group.add(hearth, chimney, coalBed, anvilBase, anvilTop, anvilHorn, postL, postR, roof, forgeLight);
  return group;
}


export function createAbandonedBoat(textures: TexturePack): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.timber,
    color: 0x3d2e29,
    roughness: 0.92,
    flatShading: true,
  });
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.52, 3.2), woodMat);
  hull.position.y = 0.24;
  const prow = new THREE.Mesh(new THREE.ConeGeometry(0.92, 1.1, 4), woodMat);
  prow.rotation.x = Math.PI / 2;
  prow.rotation.y = Math.PI / 4;
  prow.position.set(0, 0.28, 2.05);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.12, 0.4), woodMat);
  seat.position.set(0, 0.45, 0);
  group.add(hull, prow, seat);
  return group;
}

export function createTideBell(textures: TexturePack): THREE.Group {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.weatheredStone,
    color: 0x455069,
    roughness: 0.85,
    flatShading: true,
  });
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0xc29855,
    emissive: 0x45708a,
    emissiveIntensity: 0.7,
    metalness: 0.78,
    roughness: 0.32,
    flatShading: true,
  });
  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.7, 0.32), stoneMat);
  postL.position.set(-0.78, 1.35, 0);
  const postR = postL.clone();
  postR.position.x = 0.78;
  const beam = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.32, 0.38), stoneMat);
  beam.position.set(0, 2.72, 0);
  const bell = new THREE.Mesh(new THREE.ConeGeometry(0.44, 0.78, 7), bronzeMat);
  bell.position.set(0, 2.05, 0);
  group.add(postL, postR, beam, bell);
  return group;
}

export function createOreVein(
  id: string,
  oreType: OreType,
  amount: number,
  mined: boolean,
): OreVeinRig {
  const root = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x2c2b3d, roughness: 0.92, flatShading: true });
  const colorMap: Record<OreType, { color: number; emissive: number }> = {
    moonstone: { color: 0x8ef5ff, emissive: 0x22e6ff },
    ember_ore: { color: 0xff8a3d, emissive: 0xe64a1c },
    ancient_iron: { color: 0xa6b2cc, emissive: 0x4c5d85 },
    void_crystal: { color: 0xc57bff, emissive: 0x8729e6 },
  };
  const pal = colorMap[oreType];
  const crystalMat = new THREE.MeshStandardMaterial({
    color: pal.color,
    emissive: pal.emissive,
    emissiveIntensity: 1.45,
    roughness: 0.25,
    metalness: 0.5,
    flatShading: true,
  });

  const base = new THREE.Mesh(new THREE.DodecahedronGeometry(0.92, 0), rockMat);
  base.scale.set(1.15, 0.75, 1.1);
  base.position.y = 0.48;
  root.add(base);

  const crystalGroup = new THREE.Group();
  [
    [0, 1.05, 0, 0.26, 0.95, 0.12],
    [0.36, 0.82, 0.22, 0.2, 0.68, -0.35],
    [-0.32, 0.78, -0.18, 0.18, 0.62, 0.32],
  ].forEach(([cx, cy, cz, r, h, rot]) => {
    const shard = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), crystalMat);
    shard.position.set(cx, cy, cz);
    shard.rotation.z = rot;
    crystalGroup.add(shard);
  });
  crystalGroup.visible = !mined;
  root.add(crystalGroup);
  return { id, oreType, amount, root, crystalGroup, mined };
}

export function createFrostHazard(
  id: string,
  x: number,
  z: number,
  radius: number,
  permanentUnlock: boolean,
  alreadyUnlocked: boolean,
): FrostHazardRig {
  const root = new THREE.Group();
  root.position.set(x, 0, z);

  const ringMat = new THREE.MeshStandardMaterial({ color: 0x3b2630, roughness: 0.88, flatShading: true });
  const base = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.78, 0.24, 5, 10), ringMat);
  base.rotation.x = Math.PI / 2;
  base.position.y = 0.12;
  root.add(base);

  const flameCore = new THREE.Group();
  const emberMat = new THREE.MeshStandardMaterial({
    color: 0xff5a26,
    emissive: 0xe62e19,
    emissiveIntensity: 2.0,
    flatShading: true,
  });
  for (let i = 0; i < 3; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.48 - i * 0.08, 2.2 - i * 0.35, 5), emberMat);
    spike.position.set((i - 1) * 0.45, 1.1, (i % 2 === 0 ? 1 : -1) * 0.2);
    flameCore.add(spike);
  }
  flameCore.visible = !alreadyUnlocked;
  root.add(flameCore);

  const iceShell = new THREE.Mesh(
    new THREE.OctahedronGeometry(radius * 0.62, 0),
    new THREE.MeshStandardMaterial({
      color: 0x9cf7ff,
      emissive: 0x38d9ff,
      emissiveIntensity: 1.1,
      transparent: true,
      opacity: 0.65,
      flatShading: true,
    }),
  );
  iceShell.position.y = 0.75;
  iceShell.visible = false;
  root.add(iceShell);

  const light = new THREE.PointLight(0xff4c24, alreadyUnlocked ? 0 : 6.0, 12, 1.6);
  light.position.y = 1.8;
  root.add(light);

  return {
    id,
    x,
    z,
    radius,
    root,
    flameCore,
    iceShell,
    light,
    frozenTimer: 0,
    permanentUnlock,
    unlocked: alreadyUnlocked,
  };
}

export function createJaggedPeak(scale = 1): THREE.Group {
  const group = new THREE.Group();
  const cragMat = new THREE.MeshStandardMaterial({ color: 0x2c2d4a, roughness: 0.92, flatShading: true });
  const slateMat = new THREE.MeshStandardMaterial({ color: 0x3b3e5e, roughness: 0.9, flatShading: true });
  const snowCapMat = new THREE.MeshStandardMaterial({ color: 0x8fa0c7, roughness: 0.82, flatShading: true });

  // Sculpted faceted granite massif with stepped ledges (zero plain cones!)
  const baseMass = new THREE.Mesh(new THREE.DodecahedronGeometry(3.8, 0), cragMat);
  baseMass.scale.set(1.28, 1.35, 1.08);
  baseMass.position.y = 3.2;
  baseMass.rotation.y = 0.4;

  const upperSpire = new THREE.Mesh(new THREE.OctahedronGeometry(2.7, 0), slateMat);
  upperSpire.scale.set(0.95, 2.25, 0.85);
  upperSpire.position.set(-0.35, 7.6, 0.15);
  upperSpire.rotation.set(0.08, 0.7, -0.1);

  const shoulderCrag = new THREE.Mesh(new THREE.DodecahedronGeometry(2.5, 0), cragMat);
  shoulderCrag.scale.set(1.15, 1.55, 1.0);
  shoulderCrag.position.set(2.55, 2.8, 1.15);
  shoulderCrag.rotation.set(0.15, 1.2, 0.18);

  const snowRidge = new THREE.Mesh(new THREE.OctahedronGeometry(1.55, 0), snowCapMat);
  snowRidge.scale.set(1.05, 1.45, 0.9);
  snowRidge.position.set(-0.4, 9.65, 0.18);

  const snowLedge = new THREE.Mesh(new THREE.DodecahedronGeometry(1.3, 0), snowCapMat);
  snowLedge.scale.set(1.25, 0.48, 1.0);
  snowLedge.position.set(2.4, 4.95, 1.1);

  group.add(baseMass, upperSpire, shoulderCrag, snowRidge, snowLedge);
  group.scale.setScalar(scale);
  return group;
}

export function createRoyalBookshelf(textures: TexturePack): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.timber,
    color: 0x2d1f36,
    roughness: 0.86,
    flatShading: true,
  });
  const bookMat = new THREE.MeshStandardMaterial({ color: 0x5c3663, roughness: 0.75, flatShading: true });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 4.6, 0.9), woodMat);
  frame.position.y = 2.3;
  const books1 = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.8, 0.98), bookMat);
  books1.position.y = 1.4;
  const books2 = books1.clone();
  books2.position.y = 2.9;
  group.add(frame, books1, books2);
  return group;
}

export function createForgottenThrone(textures: TexturePack): THREE.Group {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.weatheredStone,
    color: 0x2b2242,
    roughness: 0.8,
    metalness: 0.25,
    flatShading: true,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xc9a255,
    roughness: 0.35,
    metalness: 0.82,
    flatShading: true,
  });
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.8, 0.55, 8), stoneMat);
  dais.position.y = 0.28;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 1.8), stoneMat);
  seat.position.set(0, 1.1, -0.6);
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.4, 4.8, 0.55), stoneMat);
  back.position.set(0, 3.0, -1.4);
  const spireL = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.6, 4), goldMat);
  spireL.position.set(-1.05, 5.9, -1.4);
  const spireR = spireL.clone();
  spireR.position.x = 1.05;
  group.add(dais, seat, back, spireL, spireR);
  return group;
}

export function createVillageCottage(textures: TexturePack, amberLit = true): THREE.Group {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.weatheredStone,
    color: 0x4c485e,
    roughness: 0.92,
    flatShading: true,
  });
  const plasterMat = new THREE.MeshStandardMaterial({
    map: textures.weatheredStone,
    color: 0x6b616e,
    roughness: 0.88,
    flatShading: true,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    map: textures.timber,
    color: 0x3b2824,
    roughness: 0.88,
    flatShading: true,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: textures.timber,
    color: 0x2e2336,
    roughness: 0.86,
    flatShading: true,
  });
  const windowMat = new THREE.MeshStandardMaterial({
    color: amberLit ? 0xffbf5e : 0x161421,
    emissive: amberLit ? 0xe68829 : 0x000000,
    emissiveIntensity: amberLit ? 1.65 : 0,
    roughness: 0.35,
    flatShading: true,
  });

  // Stepped stone foundation + timber-framed main cottage walls
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.72, 4.3), stoneMat);
  foundation.position.y = 0.36;
  const body = new THREE.Mesh(new THREE.BoxGeometry(4.7, 2.7, 3.9), plasterMat);
  body.position.y = 2.02;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(foundation, body);

  // Corner timber posts & horizontal mid-beam
  [
    [-2.34, 1.92],
    [2.34, 1.92],
    [-2.34, -1.92],
    [2.34, -1.92],
  ].forEach(([cx, cz]) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.85, 0.24), timberMat);
    post.position.set(cx, 2.0, cz);
    group.add(post);
  });
  const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(4.92, 0.22, 4.12), timberMat);
  crossBeam.position.y = 3.32;
  group.add(crossBeam);

  // Authentic pitched overhanging gable roof (two sloped shingle planes + gable wall + ridge beam)
  const slopeL = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.24, 3.05), roofMat);
  slopeL.position.set(0, 4.35, -1.16);
  slopeL.rotation.x = -0.68;
  const slopeR = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.24, 3.05), roofMat);
  slopeR.position.set(0, 4.35, 1.16);
  slopeR.rotation.x = 0.68;
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.3, 0.34), timberMat);
  ridge.position.y = 5.32;
  const gableFill = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 2.75, 1.85, 4), plasterMat);
  gableFill.scale.set(1.22, 1, 0.96);
  gableFill.rotation.y = Math.PI / 4;
  gableFill.position.y = 4.24;
  group.add(slopeL, slopeR, ridge, gableFill);

  // Stone hearth chimney with flue cap
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.84, 2.4, 0.84), stoneMat);
  chimney.position.set(1.55, 4.95, -0.75);
  const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.2, 1.02), stoneMat);
  chimneyCap.position.set(1.55, 6.2, -0.75);
  group.add(chimney, chimneyCap);

  // Recessed porch awning + heavy plank door + warm paned windows with muntins
  const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.16, 1.05), roofMat);
  porchRoof.position.set(0, 2.48, 2.35);
  porchRoof.rotation.x = 0.26;
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.85, 0.16), timberMat);
  door.position.set(0, 1.25, 1.98);
  group.add(porchRoof, door);

  [-1.38, 1.38].forEach((wx) => {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.92, 0.14), timberMat);
    frame.position.set(wx, 2.02, 1.96);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.72, 0.16), windowMat);
    pane.position.set(wx, 2.02, 1.98);
    const muntinV = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.76, 0.18), timberMat);
    muntinV.position.set(wx, 2.02, 2.0);
    const muntinH = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.07, 0.18), timberMat);
    muntinH.position.set(wx, 2.02, 2.0);
    group.add(frame, pane, muntinV, muntinH);
  });

  if (amberLit) {
    const porchLamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), windowMat);
    porchLamp.position.set(0.68, 2.22, 2.45);
    group.add(porchLamp);
  }

  return group;
}

export function createAmberLanternPost(): THREE.Group {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x45475e, roughness: 0.9, flatShading: true });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2a293a, roughness: 0.48, metalness: 0.68, flatShading: true });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xffd17a,
    emissive: 0xf29933,
    emissiveIntensity: 1.95,
    flatShading: true,
  });

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.42, 6), stoneMat);
  plinth.position.y = 0.21;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 3.35, 6), ironMat);
  pole.position.y = 1.98;
  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.1, 0.1), ironMat);
  bracket.position.set(0.34, 3.55, 0);
  const brace = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.07), ironMat);
  brace.position.set(0.2, 3.32, 0);
  brace.rotation.z = 0.72;
  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.24, 6), ironMat);
  lanternCap.position.set(0.64, 3.36, 0);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.36, 6), glowMat);
  lamp.position.set(0.64, 3.08, 0);
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.08, 0.1, 6), ironMat);
  lampBase.position.set(0.64, 2.86, 0);
  group.add(plinth, pole, bracket, brace, lanternCap, lamp, lampBase);
  return group;
}


export function createBrazier(id: string, lit: boolean): BrazierRig {
  const root = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x3b3852, roughness: 0.82, metalness: 0.25, flatShading: true });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x262436, roughness: 0.45, metalness: 0.75, flatShading: true });

  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.66, 0.95, 6), stoneMat);
  pedestal.position.y = 0.475;
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.38, 0.42, 6), ironMat);
  bowl.position.y = 1.12;
  root.add(pedestal, bowl);

  const flameGroup = new THREE.Group();
  flameGroup.position.y = 1.38;
  const flameOuter = new THREE.Mesh(
    new THREE.ConeGeometry(0.42, 0.95, 5),
    new THREE.MeshStandardMaterial({
      color: 0xff8a2b,
      emissive: 0xff5a1f,
      emissiveIntensity: 2.1,
      flatShading: true,
    }),
  );
  flameOuter.position.y = 0.36;
  const flameCore = new THREE.Mesh(
    new THREE.ConeGeometry(0.22, 0.6, 5),
    new THREE.MeshBasicMaterial({ color: 0xffe28a }),
  );
  flameCore.position.y = 0.28;
  flameGroup.add(flameOuter, flameCore);
  flameGroup.visible = lit;
  root.add(flameGroup);

  const light = new THREE.PointLight(0xff7728, lit ? 5.5 : 0, 14, 1.7);
  light.position.y = 2.0;
  root.add(light);

  return { id, root, flameGroup, light, lit };
}

export function createTreasureChest(
  id: string,
  opened: boolean,
  rewardLabel: string,
  moonShards: number,
  potions: number,
  loreTitle?: string,
  loreText?: string,
  oreReward?: Partial<Record<OreType, number>>,
  trinketId?: string,
  gearId?: string,
): ChestRig {
  const root = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x52362a, roughness: 0.85, flatShading: true });
  const bandMat = new THREE.MeshStandardMaterial({ color: 0x8e95b2, roughness: 0.35, metalness: 0.82, flatShading: true });
  const glowMat = new THREE.MeshBasicMaterial({
    color: trinketId || gearId ? 0xffc85c : 0x22e6ff,
    transparent: true,
    opacity: opened ? 0 : 0.78,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.62, 0.82), woodMat);
  base.position.y = 0.31;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.12, 0.86), bandMat);
  trim.position.y = 0.56;
  root.add(base, trim);

  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.62, -0.41);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.26, 0.84), woodMat);
  lid.position.set(0, 0.13, 0.41);
  const latch = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.1), bandMat);
  latch.position.set(0, 0.06, 0.83);
  lidPivot.add(lid, latch);
  lidPivot.rotation.x = opened ? -1.25 : 0;
  root.add(lidPivot);

  const glow = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), glowMat);
  glow.position.set(0, 1.15, 0);
  root.add(glow);

  return {
    id,
    root,
    lidPivot,
    glow,
    opened,
    rewardLabel,
    moonShards,
    potions,
    oreReward,
    loreTitle,
    loreText,
    trinketId,
    gearId,
  };
}

export function createMageLabProp(): THREE.Group {
  const group = new THREE.Group();
  const tableMat = new THREE.MeshStandardMaterial({ color: 0x3b3552, roughness: 0.86, flatShading: true });
  const cyanGlass = new THREE.MeshStandardMaterial({
    color: 0x4aefff,
    emissive: 0x1fd8f7,
    emissiveIntensity: 1.5,
    roughness: 0.2,
    flatShading: true,
  });
  const violetGlass = new THREE.MeshStandardMaterial({
    color: 0xb06bff,
    emissive: 0x7b33e6,
    emissiveIntensity: 1.3,
    roughness: 0.25,
    flatShading: true,
  });

  const top = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 1.35), tableMat);
  top.position.y = 1.0;
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.95, 1.1), tableMat);
  legL.position.set(-1.25, 0.48, 0);
  const legR = legL.clone();
  legR.position.x = 1.25;
  const flask1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), cyanGlass);
  flask1.position.set(-0.75, 1.32, 0.1);
  const flask2 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.44, 6), violetGlass);
  flask2.position.set(0.65, 1.34, -0.1);
  const astrolabe = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.04, 5, 10), cyanGlass);
  astrolabe.position.set(0, 1.55, 0);
  astrolabe.rotation.y = 0.5;
  group.add(top, legL, legR, flask1, flask2, astrolabe);
  return group;
}

export function createWaygate(colorHex: number): THREE.Group {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x3f4364, roughness: 0.85, flatShading: true });
  const portalMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 1.4,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    flatShading: true,
  });

  const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.2, 0.55), stoneMat);
  pillarL.position.set(-1.25, 1.6, 0);
  const pillarR = pillarL.clone();
  pillarR.position.x = 1.25;
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.55, 0.72), stoneMat);
  lintel.position.set(0, 3.35, 0);
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 2.9), portalMat);
  veil.position.set(0, 1.55, 0);
  group.add(pillarL, pillarR, lintel, veil);
  return group;
}


// =========================================================================
// ACT IV ARCHITECTURAL LANDMARK BUILDERS
// =========================================================================
export function createCelestialHeartAltar(
  textures: TexturePack,
  hasLunar: boolean,
  hasSolar: boolean,
  opened: boolean,
): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.weatheredStone,
    color: 0x32284a,
    roughness: 0.82,
    flatShading: true,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.1, 0.6, 8), stoneMat);
  base.position.y = 0.3;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.5, 1.4), stoneMat);
  plinth.position.y = 1.2;

  const lunarOrb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.45, 0),
    new THREE.MeshStandardMaterial({
      color: hasLunar ? 0x62f2ff : 0x2a3147,
      emissive: hasLunar ? 0x22d4ff : 0x000000,
      emissiveIntensity: hasLunar ? 2.2 : 0,
      flatShading: true,
    }),
  );
  lunarOrb.position.set(-0.65, 2.55, 0);

  const solarOrb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.45, 0),
    new THREE.MeshStandardMaterial({
      color: hasSolar ? 0xffb338 : 0x3b2c22,
      emissive: hasSolar ? 0xff6e1a : 0x000000,
      emissiveIntensity: hasSolar ? 2.2 : 0,
      flatShading: true,
    }),
  );
  solarOrb.position.set(0.65, 2.55, 0);

  const riftRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.75, 0.12, 5, 14),
    new THREE.MeshBasicMaterial({
      color: opened ? 0xe62e4d : hasLunar && hasSolar ? 0xb86bff : 0x383a5c,
    }),
  );
  riftRing.position.y = 3.1;

  g.add(base, plinth, lunarOrb, solarOrb, riftRing);
  return g;
}

export function createSilverDreamTree(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x95b0d9, roughness: 0.68, flatShading: true });
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0xc2ecff,
    emissive: 0x3f88cf,
    emissiveIntensity: 0.78,
    roughness: 0.52,
    flatShading: true,
  });
  const wispMat = new THREE.MeshBasicMaterial({ color: 0x7ef2ff, transparent: true, opacity: 0.65 });

  const trunk1 = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.44, 2.8, 6), trunkMat);
  trunk1.position.y = 1.4;
  const trunk2 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 2.2, 6), trunkMat);
  trunk2.position.set(0.18, 3.6, -0.08);
  trunk2.rotation.z = -0.14;
  g.add(trunk1, trunk2);

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.15, 1.8, 5), trunkMat);
    limb.position.set(Math.cos(a) * 0.72, 4.3, Math.sin(a) * 0.72);
    limb.rotation.z = -Math.cos(a) * 0.65;
    limb.rotation.x = Math.sin(a) * 0.65;
    const bough = new THREE.Mesh(new THREE.DodecahedronGeometry(1.25, 0), leafMat);
    bough.scale.set(1.25, 0.62, 1.15);
    bough.position.set(Math.cos(a) * 1.45, 5.15, Math.sin(a) * 1.45);
    const thread = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.01, 1.4, 4), wispMat);
    thread.position.set(Math.cos(a) * 1.65, 4.1, Math.sin(a) * 1.65);
    g.add(limb, bough, thread);
  }

  const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.65, 0), leafMat);
  crown.scale.set(1.22, 0.72, 1.18);
  crown.position.set(0.12, 6.1, -0.06);
  g.add(crown);
  g.scale.setScalar(scale);
  return g;
}

export function createSolarMachinery(): THREE.Group {
  const g = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xc98b32,
    roughness: 0.3,
    metalness: 0.88,
    flatShading: true,
  });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffb838 });
  const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.24, 5, 14), goldMat);
  const ringInner = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.18, 5, 12), glowMat);
  ringInner.rotation.y = Math.PI / 2;
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 9.6, 6), goldMat);
  g.add(ringOuter, ringInner, axle);
  return g;
}

export function createWorldEchoFragment(
  textures: TexturePack,
  variant: 'woods' | 'village' | 'castle',
): THREE.Group {
  const g = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({
    map: textures.weatheredStone,
    color: variant === 'village' ? 0x47384d : variant === 'castle' ? 0x2d2147 : 0x202745,
    roughness: 0.88,
    flatShading: true,
  });
  const island = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 1.8, 2.4, 7), rockMat);
  g.add(island);

  if (variant === 'woods') {
    const t = createSilverDreamTree(0.7);
    t.position.set(-1.1, 1.1, 0.4);
    const t2 = createSilverDreamTree(0.55);
    t2.position.set(1.2, 1.1, -0.5);
    g.add(t, t2);
  } else if (variant === 'village') {
    const hut = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 2.0, 2.2),
      new THREE.MeshStandardMaterial({ map: textures.timber, roughness: 0.88, flatShading: true }),
    );
    hut.position.y = 2.1;
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(2.2, 1.5, 4),
      new THREE.MeshStandardMaterial({ color: 0x452d36, roughness: 0.9, flatShading: true }),
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 3.8;
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.1), new THREE.MeshBasicMaterial({ color: 0xf2b25c }));
    win.position.set(0, 2.1, 1.12);
    g.add(hut, roof, win);
  } else {
    const keep = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.8, 2.4), rockMat);
    keep.position.y = 2.9;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.6, 5), rockMat);
    spire.position.set(0, 6.0, 0);
    g.add(keep, spire);
  }

  return g;
}

export function createAncientShrine(textures: TexturePack): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.weatheredStone,
    color: 0x333a61,
    roughness: 0.82,
    metalness: 0.18,
    flatShading: true,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.85, 0.45, 7), stoneMat);
  base.position.y = 0.22;
  const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 2.8, 0.38), stoneMat);
  pillarL.position.set(-0.82, 1.6, 0);
  const pillarR = pillarL.clone();
  pillarR.position.x = 0.82;
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.34, 0.54), stoneMat);
  lintel.position.set(0, 3.05, 0);
  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.42, 0),
    new THREE.MeshStandardMaterial({
      color: 0xbcf7ff,
      emissive: 0x32e6ff,
      emissiveIntensity: 1.5,
      roughness: 0.15,
      metalness: 0.7,
      flatShading: true,
    }),
  );
  crystal.position.set(0, 1.75, 0);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.45, 16),
    new THREE.MeshBasicMaterial({
      color: 0x3eeaff,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.47;
  g.add(base, pillarL, pillarR, lintel, crystal, ring);
  return g;
}

// =========================================================================
// MOBILE OVERHAUL: THEMED PORTALS, SECRET WALLS, COMPANION & SETTLEMENT NPCS
// =========================================================================

export function createSecretWall(
  id: string,
  kind: 'illusionary' | 'breakable',
  x: number,
  z: number,
  textures: TexturePack,
  alreadyBroken: boolean,
  secretHint: string,
): SecretWallRig {
  const root = new THREE.Group();
  root.position.set(x, 0, z);

  const wallMesh = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.weatheredStone,
    color: kind === 'illusionary' ? 0x2f355c : 0x45394a,
    roughness: kind === 'illusionary' ? 0.68 : 0.92,
    metalness: kind === 'illusionary' ? 0.22 : 0.06,
    transparent: kind === 'illusionary',
    opacity: kind === 'illusionary' ? 0.92 : 1,
    flatShading: true,
  });

  const slab = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.6, 1.05), stoneMat);
  slab.position.y = 1.8;
  wallMesh.add(slab);

  if (kind === 'breakable') {
    // Cracked ember/amber fracture seams signaling destructible masonry
    const crackMat = new THREE.MeshBasicMaterial({ color: 0xf08c3a });
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.2, 1.14), crackMat);
    c1.position.set(-0.45, 1.9, 0);
    c1.rotation.z = 0.28;
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.6, 1.14), crackMat);
    c2.position.set(0.6, 1.4, 0);
    c2.rotation.z = -0.35;
    const rubble = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), stoneMat);
    rubble.position.set(-1.4, 0.35, 0.6);
    wallMesh.add(c1, c2, rubble);
  } else {
    // Faint rune frame on illusionary veil
    const runeMat = new THREE.MeshBasicMaterial({
      color: 0x5be8ff,
      transparent: true,
      opacity: 0.28,
    });
    const seam = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.08, 1.12), runeMat);
    seam.position.y = 2.6;
    wallMesh.add(seam);
  }

  const shimmerMesh = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.35, 10),
    new THREE.MeshBasicMaterial({
      color: kind === 'illusionary' ? 0x62f0ff : 0xff9a44,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  shimmerMesh.position.set(0, 1.8, 0.62);
  wallMesh.add(shimmerMesh);

  wallMesh.visible = !alreadyBroken;
  root.add(wallMesh);

  return {
    id,
    kind,
    x,
    z,
    radius: 2.35,
    root,
    wallMesh,
    shimmerMesh,
    broken: alreadyBroken,
    secretHint,
  };
}

export function createThemedPortal(theme: PortalTheme): THREE.Group {
  const g = new THREE.Group();

  const palette: Record<
    PortalTheme,
    { frame: number; core: number; ring: number; light: number }
  > = {
    lunar: { frame: 0x6b84b8, core: 0x8ef2ff, ring: 0xdcf7ff, light: 0x5be8ff },
    solar: { frame: 0xb87028, core: 0xffa638, ring: 0xffe07a, light: 0xff9929 },
    eye: { frame: 0x3b1838, core: 0xe6294b, ring: 0xa855f7, light: 0xe6294b },
    astral: { frame: 0x3d3673, core: 0x7b61ff, ring: 0x52eeff, light: 0x8b6eff },
    crypt: { frame: 0x36324d, core: 0x7d42c9, ring: 0x9b6eff, light: 0x8a52e0 },
    citadel: { frame: 0x453b59, core: 0x5485ff, ring: 0xa8c2ff, light: 0x5c8aff },
    forest: { frame: 0x384d45, core: 0x38d9ff, ring: 0x8ef2ff, light: 0x38d9ff },
  };

  const c = palette[theme];
  const frameMat = new THREE.MeshStandardMaterial({
    color: c.frame,
    roughness: 0.52,
    metalness: theme === 'solar' || theme === 'citadel' ? 0.72 : 0.25,
    flatShading: true,
  });

  // Base dais
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.7, 0.36, 8), frameMat);
  dais.position.y = 0.18;
  g.add(dais);

  // Twin pillars
  const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 4.4, 0.68), frameMat);
  pillarL.position.set(-1.8, 2.3, 0);
  const pillarR = pillarL.clone();
  pillarR.position.x = 1.8;
  g.add(pillarL, pillarR);

  // Destination-matched crown & aperture
  if (theme === 'lunar') {
    const crescent = new THREE.Mesh(
      new THREE.TorusGeometry(1.85, 0.22, 6, 16, Math.PI),
      new THREE.MeshStandardMaterial({
        color: 0xd8ecff,
        emissive: 0x3b86c9,
        emissiveIntensity: 0.9,
        roughness: 0.3,
        flatShading: true,
      }),
    );
    crescent.position.set(0, 4.4, 0);
    g.add(crescent);
  } else if (theme === 'solar') {
    const sunGear = new THREE.Mesh(
      new THREE.TorusGeometry(2.1, 0.24, 5, 10),
      new THREE.MeshBasicMaterial({ color: c.ring }),
    );
    sunGear.position.set(0, 2.9, 0);
    g.add(sunGear);
  } else if (theme === 'eye') {
    const outerVoid = new THREE.Mesh(
      new THREE.TorusGeometry(2.15, 0.28, 5, 12),
      new THREE.MeshBasicMaterial({ color: c.ring }),
    );
    outerVoid.position.set(0, 2.8, 0);
    const pupil = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 3.1, 0.24),
      new THREE.MeshBasicMaterial({ color: 0x05020a }),
    );
    pupil.position.set(0, 2.75, 0.12);
    g.add(outerVoid, pupil);
  } else {
    const arch = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.56, 0.8), frameMat);
    arch.position.set(0, 4.65, 0);
    g.add(arch);
  }

  const veil = new THREE.Mesh(
    new THREE.PlaneGeometry(3.0, 4.0),
    new THREE.MeshBasicMaterial({
      color: c.core,
      transparent: true,
      opacity: 0.44,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  veil.position.set(0, 2.4, 0);
  g.add(veil);

  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.25, 0.1, 5, 14),
    new THREE.MeshBasicMaterial({ color: c.ring, transparent: true, opacity: 0.85 }),
  );
  innerRing.position.set(0, 2.45, 0.08);
  g.add(innerRing);

  const pt = new THREE.PointLight(c.light, 6.2, 16, 1.6);
  pt.position.set(0, 2.6, 0.6);
  g.add(pt);

  return g;
}


export function createCaveOutcrop(textures: TexturePack): THREE.Group {
  const g = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({
    map: textures.weatheredStone,
    color: 0x262842,
    roughness: 0.94,
    flatShading: true,
  });
  const wallL = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 0), rockMat);
  wallL.position.set(-2.9, 2.0, 0);
  wallL.scale.set(0.9, 1.25, 1.4);
  const wallR = wallL.clone();
  wallR.position.x = 2.9;
  const roof = new THREE.Mesh(new THREE.DodecahedronGeometry(3.2, 0), rockMat);
  roof.position.set(0, 4.1, -0.4);
  roof.scale.set(1.55, 0.62, 1.3);
  const back = new THREE.Mesh(new THREE.BoxGeometry(6.8, 4.6, 1.2), rockMat);
  back.position.set(0, 2.3, -3.8);
  g.add(wallL, wallR, roof, back);
  return g;
}

