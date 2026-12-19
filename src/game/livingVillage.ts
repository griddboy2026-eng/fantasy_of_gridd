import * as THREE from 'three';
import type { TexturePack } from './textures';
import { getWalkableHeight } from './openWorld';
import type { InteractablePoint } from './worldBuilder';
import type { NpcAssetRegistry, NpcModelInstanceController, NpcMotionState, NpcSlot } from './npcAssets';

// =========================================================================
// GRAND VILLAGE ARCHITECTURE (Chief's Longhouse, Astral Elder Hall, Gardens,
// Market Stalls, Stone Well, Dynamic Scenario Props) + LIVING VILLAGERS
// =========================================================================

/**
 * Noticeably larger, grander 2-story Chief's Longhouse for Hollowbrook's upper mountain terrace:
 * Raised stone foundation, wide steps, wrap-around veranda, double oak doors, carved timber gables,
 * upper & lower glowing amber windows, twin hanging banners, and flickering porch braziers.
 */
export function createChiefLonghouse(textures: TexturePack): THREE.Group {
  const g = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.weatheredStone,
    color: 0x5c5b75,
    roughness: 0.9,
    flatShading: true,
  });
  const plasterMat = new THREE.MeshStandardMaterial({
    map: textures.weatheredStone,
    color: 0x8f8377,
    roughness: 0.88,
    flatShading: true,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    map: textures.timber,
    color: 0x4b3428,
    roughness: 0.9,
    flatShading: true,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: textures.weatheredStone,
    color: 0x26294a,
    roughness: 0.85,
    flatShading: true,
  });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xffd57a,
    emissive: 0xffa638,
    emissiveIntensity: 1.65,
    roughness: 0.25,
  });
  const bannerMat = new THREE.MeshStandardMaterial({
    map: textures.wovenCloak,
    color: 0x293b75,
    emissive: 0x101c3d,
    emissiveIntensity: 0.35,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    map: textures.weatheredMetal,
    color: 0xdca84e,
    roughness: 0.38,
    metalness: 0.72,
  });

  // 1. Heavy raised stone terrace foundation + grand front staircase
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(11.6, 1.4, 8.8), stoneMat);
  foundation.position.set(0, 0.7, 0);
  foundation.castShadow = true;
  foundation.receiveShadow = true;
  g.add(foundation);

  // Wrap-around porch deck extending forward
  const porchDeck = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.32, 2.4), timberMat);
  porchDeck.position.set(0, 1.32, 5.2);
  porchDeck.receiveShadow = true;
  g.add(porchDeck);

  // Wide grand stone steps leading up to the double oak doors
  for (let s = 0; s < 4; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(4.2 - s * 0.12, 0.32, 0.65), stoneMat);
    step.position.set(0, 0.16 + s * 0.32, 7.6 - s * 0.56);
    step.receiveShadow = true;
    g.add(step);
  }

  // 2. First Story Grand Hall Walls
  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(10.6, 3.4, 7.8), plasterMat);
  lowerBody.position.set(0, 3.1, 0);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  g.add(lowerBody);

  // Corner & mid-wall heavy timber support beams
  [-5.32, -2.1, 2.1, 5.32].forEach((bx) => {
    [-3.92, 3.92].forEach((bz) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.34, 3.55, 0.34), timberMat);
      post.position.set(bx, 3.1, bz);
      g.add(post);
    });
  });

  // Porch colonnade pillars + overhang canopy
  [-5.1, -2.35, 2.35, 5.1].forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 3.3, 6), timberMat);
    pillar.position.set(px, 3.0, 6.1);
    g.add(pillar);
  });
  const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.26, 2.8), roofMat);
  porchRoof.position.set(0, 4.72, 5.25);
  porchRoof.rotation.x = 0.22;
  g.add(porchRoof);

  // 3. Second Story Overhanging Timber-Framed Great Hall
  const upperBody = new THREE.Mesh(new THREE.BoxGeometry(8.8, 2.6, 6.6), plasterMat);
  upperBody.position.set(0, 6.0, -0.2);
  upperBody.castShadow = true;
  g.add(upperBody);

  const beltBeam = new THREE.Mesh(new THREE.BoxGeometry(11.1, 0.34, 8.3), timberMat);
  beltBeam.position.set(0, 4.78, 0);
  g.add(beltBeam);

  // Steep pitched lower eaves + towering grand peaked longhouse roof
  const mainRoofL = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.36, 5.4), roofMat);
  mainRoofL.position.set(0, 8.15, -2.0);
  mainRoofL.rotation.x = -0.62;
  mainRoofL.castShadow = true;
  const mainRoofR = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.36, 5.4), roofMat);
  mainRoofR.position.set(0, 8.15, 1.6);
  mainRoofR.rotation.x = 0.62;
  mainRoofR.castShadow = true;
  const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.42, 0.45), timberMat);
  ridgeBeam.position.set(0, 9.55, -0.2);
  g.add(mainRoofL, mainRoofR, ridgeBeam);

  // Carved Dragon/Stag Horn Ridge Finials at both gable peaks!
  [-5.25, 5.25].forEach((gx) => {
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.35, 5), goldTrimMat);
    finial.position.set(gx, 10.1, -0.2);
    finial.rotation.z = gx < 0 ? 0.32 : -0.32;
    g.add(finial);
  });

  // Grand stone hearth chimney on the north-west roof slope
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.5, 4.2, 1.5), stoneMat);
  chimney.position.set(-3.4, 8.4, -2.5);
  const chimneyRim = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.32, 1.8), stoneMat);
  chimneyRim.position.set(-3.4, 10.55, -2.5);
  g.add(chimney, chimneyRim);

  // 4. Double Iron-Studded Oak Doors + Arched Transom Window
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.0, 0.38), timberMat);
  doorFrame.position.set(0, 2.85, 3.92);
  const doorLeafL = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.55, 0.22), timberMat);
  doorLeafL.position.set(-0.6, 2.68, 4.02);
  const doorLeafR = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.55, 0.22), timberMat);
  doorLeafR.position.set(0.6, 2.68, 4.02);
  const doorRingL = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 6, 10), goldTrimMat);
  doorRingL.position.set(-0.22, 2.58, 4.18);
  const doorRingR = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 6, 10), goldTrimMat);
  doorRingR.position.set(0.22, 2.58, 4.18);
  const transom = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.52, 0.16), windowMat);
  transom.position.set(0, 4.18, 3.98);
  g.add(doorFrame, doorLeafL, doorLeafR, doorRingL, doorRingR, transom);

  // 5. Warm Glowing Multi-Pane Windows (Lower & Upper Stories + Sides)
  const frontWindows: [number, number, number, number, number][] = [
    [-3.5, 3.05, 3.96, 1.45, 1.3],
    [3.5, 3.05, 3.96, 1.45, 1.3],
    [-2.5, 6.1, 3.16, 1.35, 1.25],
    [0.0, 6.2, 3.16, 1.65, 1.4],
    [2.5, 6.1, 3.16, 1.35, 1.25],
  ];
  frontWindows.forEach(([wx, wy, wz, ww, wh]) => {
    const pane = new THREE.Mesh(new THREE.BoxGeometry(ww, wh, 0.14), windowMat);
    pane.position.set(wx, wy, wz);
    const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.1, wh + 0.12, 0.2), timberMat);
    mullionV.position.set(wx, wy, wz + 0.04);
    const mullionH = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.12, 0.1, 0.2), timberMat);
    mullionH.position.set(wx, wy, wz + 0.04);
    g.add(pane, mullionV, mullionH);
  });

  // Side windows
  [-5.35, 5.35].forEach((sx) => {
    [-1.6, 1.6].forEach((sz) => {
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.25, 1.35), windowMat);
      pane.position.set(sx, 3.05, sz);
      g.add(pane);
    });
  });

  // 6. Twin Hanging Chief's Banners & Glowing Porch Braziers
  [-2.35, 2.35].forEach((bx) => {
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 2.35), bannerMat);
    banner.position.set(bx, 3.35, 6.32);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.14, 0.08), goldTrimMat);
    trim.position.set(bx, 4.48, 6.32);
    const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), goldTrimMat);
    emblem.position.set(bx, 3.55, 6.37);

    // Porch brazier bowls flanking the grand staircase
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.26, 0.72, 7), stoneMat);
    bowl.position.set(bx * 1.15, 1.82, 6.55);
    const flame = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 1),
      new THREE.MeshBasicMaterial({ color: 0xffb84d }),
    );
    flame.position.set(bx * 1.15, 2.32, 6.55);
    g.add(banner, trim, emblem, bowl, flame);
  });

  // Warm hearth light radiating from Chief's Porch
  const porchLight = new THREE.PointLight(0xffb454, 6.5, 22, 1.5);
  porchLight.position.set(0, 4.2, 6.4);
  g.add(porchLight);

  return g;
}

/** Grander Starlit Elder Hall for the upper cliff terrace of the Cosmic Village in Astral Grasslands */
export function createAstralElderHall(textures: TexturePack): THREE.Group {
  const g = createChiefLonghouse(textures);
  // Swap roof/window accents toward celestial cyan & astral indigo!
  g.traverse((child) => {
    if (child instanceof THREE.PointLight) {
      child.color.setHex(0x66e8ff);
      child.intensity = 6.2;
    } else if (child instanceof THREE.Mesh) {
      const mat = child.material as THREE.MeshStandardMaterial;
      if (mat && mat.emissive && mat.emissive.getHex() === 0xffa638) {
        const cyanWin = mat.clone();
        cyanWin.color.setHex(0x9ef4ff);
        cyanWin.emissive.setHex(0x3ad8ff);
        child.material = cyanWin;
      }
    }
  });
  const orb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.65, 1),
    new THREE.MeshBasicMaterial({ color: 0x62f2ff }),
  );
  orb.position.set(0, 10.6, -0.2);
  g.add(orb);
  return g;
}

/** Raised timber village garden bed filled with herbs & softly glowing moon-blooms */
export function createVillageGardenBed(textures: TexturePack): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.timber,
    color: 0x573d2e,
    roughness: 0.9,
    flatShading: true,
  });
  const soilMat = new THREE.MeshStandardMaterial({
    color: 0x2c2320,
    roughness: 0.96,
    flatShading: true,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x2f7c66,
    roughness: 0.85,
    flatShading: true,
  });
  const bloomMat = new THREE.MeshBasicMaterial({ color: 0x64f2ff });
  const amberBloomMat = new THREE.MeshBasicMaterial({ color: 0xffcc66 });

  const frame = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.45, 1.9), woodMat);
  frame.position.y = 0.22;
  const soil = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.42, 1.6), soilMat);
  soil.position.y = 0.26;
  g.add(frame, soil);

  for (let i = 0; i < 8; i++) {
    const px = -1.15 + (i % 4) * 0.76;
    const pz = i < 4 ? -0.36 : 0.36;
    const tuft = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), leafMat);
    tuft.position.set(px, 0.56, pz);
    tuft.scale.set(1.1, 0.78, 1.1);
    const bloom = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      i % 2 === 0 ? bloomMat : amberBloomMat,
    );
    bloom.position.set(px, 0.78, pz);
    g.add(tuft, bloom);
  }
  return g;
}

/** Cozy village market stall with timber frame, colored awning, crates, and warm lantern */
export function createMarketStall(textures: TexturePack, awningHex = 0x7a3844): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.timber,
    color: 0x593d2d,
    roughness: 0.9,
    flatShading: true,
  });
  const clothMat = new THREE.MeshStandardMaterial({
    map: textures.wovenCloak,
    color: awningHex,
    roughness: 0.88,
    side: THREE.DoubleSide,
  });

  const counter = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.95, 1.35), woodMat);
  counter.position.set(0, 0.48, 0);
  counter.castShadow = true;
  g.add(counter);

  [-1.45, 1.45].forEach((px) => {
    [-0.58, 0.58].forEach((pz) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.45, 0.14), woodMat);
      post.position.set(px, 1.22, pz);
      g.add(post);
    });
  });

  const awning = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.12, 1.9), clothMat);
  awning.position.set(0, 2.42, 0.08);
  awning.rotation.x = 0.22;
  g.add(awning);

  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.52, 0.65), woodMat);
  crate.position.set(-0.8, 1.2, 0);
  const sack = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.32, 0),
    new THREE.MeshStandardMaterial({ color: 0x9c8262, roughness: 0.95, flatShading: true }),
  );
  sack.position.set(0.65, 1.18, 0.05);
  const lantern = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.18, 0),
    new THREE.MeshBasicMaterial({ color: 0xffc663 }),
  );
  lantern.position.set(1.25, 2.08, 0.58);
  g.add(crate, sack, lantern);
  return g;
}

/** Village centerpiece stone well with timber roof & shimmering moonlit water */
export function createStoneWell(textures: TexturePack): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.weatheredStone,
    color: 0x5c6078,
    roughness: 0.9,
    flatShading: true,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.timber,
    color: 0x4d3629,
    roughness: 0.9,
    flatShading: true,
  });

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.38, 1.0, 10), stoneMat);
  rim.position.y = 0.5;
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(0.95, 10),
    new THREE.MeshBasicMaterial({ color: 0x38c8e8 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.85;
  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.2, 0.16), woodMat);
  postL.position.set(-1.05, 1.6, 0);
  const postR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.2, 0.16), woodMat);
  postR.position.set(1.05, 1.6, 0);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.65, 1.05, 4), woodMat);
  roof.position.y = 3.0;
  roof.rotation.y = Math.PI / 4;
  g.add(rim, water, postL, postR, roof);
  return g;
}

/** Overturned timber supply cart for a dynamic village scenario near Hollowbrook's gate */
export function createOverturnedCartProp(textures: TexturePack): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.timber,
    color: 0x543929,
    roughness: 0.92,
    flatShading: true,
  });
  const bed = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.72, 1.45), woodMat);
  bed.position.set(0, 0.62, 0);
  bed.rotation.z = 0.55;
  bed.rotation.y = 0.25;
  const wheel1 = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.14, 10), woodMat);
  wheel1.rotation.x = Math.PI / 2;
  wheel1.position.set(-0.9, 0.55, 0.88);
  const wheel2 = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.14, 10), woodMat);
  wheel2.rotation.z = Math.PI / 2;
  wheel2.position.set(1.2, 0.15, -0.7);
  const spilledCrate = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.56, 0.68), woodMat);
  spilledCrate.position.set(1.35, 0.28, 0.65);
  spilledCrate.rotation.y = 0.7;
  const lantern = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.18, 0),
    new THREE.MeshBasicMaterial({ color: 0xffb84c }),
  );
  lantern.position.set(-0.85, 1.15, 0.2);
  g.add(bed, wheel1, wheel2, spilledCrate, lantern);
  return g;
}

// =========================================================================
// ACTIVE LIVING VILLAGER SYSTEM (30 Animated Task-Performing Townsfolk!)
// =========================================================================

export type VillagerTask =
  | 'garden'
  | 'carry'
  | 'sweep'
  | 'tend_fire'
  | 'patrol'
  | 'converse'
  | 'blacksmith';

interface LivingVillagerActor {
  id: string;
  name: string;
  role: string;
  task: VillagerTask;
  slot: NpcSlot;
  slotCandidates: NpcSlot[];
  accent: 'amber' | 'cyan';
  dialogue: string[];
  root: THREE.Group;
  proceduralGroup: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  toolGroup: THREE.Group;
  customController: NpcModelInstanceController | null;
  customSlotUsed: NpcSlot | null;
  customProtoId: string | null;
  waypoints: [number, number][];
  wpIndex: number;
  speed: number;
  baseYaw: number;
  phase: number;
  pauseTimer: number;
  accumDt: number;
}

interface VillagerSpec {
  id: string;
  name: string;
  role: string;
  task: VillagerTask;
  x: number;
  z: number;
  yaw?: number;
  waypoints?: [number, number][];
  tunicHex: number;
  cloakHex: number;
  accent?: 'amber' | 'cyan';
  slotOverride?: NpcSlot[];
  dialogue: string[];
}

function resolveVillagerNpcSlotCandidates(spec: VillagerSpec, index: number): NpcSlot[] {
  if (spec.slotOverride && spec.slotOverride.length > 0) return spec.slotOverride;
  if (spec.task === 'patrol') return ['village_warrior', 'village_swordman', 'guard'];
  if (spec.task === 'blacksmith' || /(peddler|merchant|provisioner|trader|artisan)/i.test(spec.role)) {
    return ['blacksmith', 'male_villager', 'villager'];
  }
  if (/(head|chief|elder|chronicler|scribe|scholar|astronomer)/i.test(spec.role)) {
    return ['village_head', 'elder', 'villager'];
  }
  if (spec.task === 'garden' || /(herb|baker|weaver|shepherd|farmer|orchard)/i.test(spec.role)) {
    return ['farmer', 'female_villager', 'villager'];
  }
  return index % 2 === 0 ? ['male_villager', 'villager'] : ['female_villager', 'villager'];
}

function buildActiveVillagerRig(spec: VillagerSpec, textures: TexturePack): LivingVillagerActor {
  const root = new THREE.Group();
  const proceduralGroup = new THREE.Group();
  root.add(proceduralGroup);
  const y0 = getWalkableHeight(spec.x, spec.z);
  root.position.set(spec.x, y0, spec.z);
  root.rotation.y = spec.yaw ?? 0;

  const tunicMat = new THREE.MeshStandardMaterial({
    map: textures.wovenCloak,
    color: spec.tunicHex,
    roughness: 0.9,
    flatShading: true,
  });
  const cloakMat = new THREE.MeshStandardMaterial({
    map: textures.stitchedLeather,
    color: spec.cloakHex,
    roughness: 0.88,
    flatShading: true,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xd9b394,
    roughness: 0.82,
    flatShading: true,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x2c201a,
    roughness: 0.92,
    flatShading: true,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.timber,
    color: 0x6b4a33,
    roughness: 0.9,
    flatShading: true,
  });

  // Legs
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.14, 0.72, 0);
  const legMeshL = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.68, 6), bootMat);
  legMeshL.position.y = -0.34;
  leftLeg.add(legMeshL);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.14, 0.72, 0);
  const legMeshR = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.68, 6), bootMat);
  legMeshR.position.y = -0.34;
  rightLeg.add(legMeshR);

  // Torso (layered tunic + apron/shawl)
  const torso = new THREE.Group();
  torso.position.set(0, 0.72, 0);
  const bodyMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.31, 0.78, 7), tunicMat);
  bodyMesh.position.y = 0.39;
  bodyMesh.castShadow = true;
  const shoulderShawl = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.27, 0.28, 7), cloakMat);
  shoulderShawl.position.y = 0.66;
  torso.add(bodyMesh, shoulderShawl);

  // Head + hood/cap
  const head = new THREE.Group();
  head.position.set(0, 0.84, 0);
  const skull = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 1), skinMat);
  skull.position.y = 0.16;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.26, 7), cloakMat);
  cap.position.set(0, 0.32, -0.02);
  head.add(skull, cap);
  torso.add(head);

  // Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.31, 0.68, 0);
  const armMeshL = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.56, 6), tunicMat);
  armMeshL.position.y = -0.24;
  leftArm.add(armMeshL);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.31, 0.68, 0);
  const armMeshR = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.56, 6), tunicMat);
  armMeshR.position.y = -0.24;
  rightArm.add(armMeshR);

  // Task-specific handheld tool / carried prop!
  const toolGroup = new THREE.Group();
  if (spec.task === 'carry') {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.44, 0.46), woodMat);
    crate.position.set(0, 0.42, 0.42);
    torso.add(crate);
  } else if (spec.task === 'sweep') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.35, 5), woodMat);
    handle.position.set(0, -0.45, 0.22);
    handle.rotation.x = 0.35;
    const bristles = new THREE.Mesh(
      new THREE.ConeGeometry(0.2, 0.35, 6),
      new THREE.MeshStandardMaterial({ color: 0xbfa368, roughness: 0.95, flatShading: true }),
    );
    bristles.position.set(0, -1.05, 0.45);
    toolGroup.add(handle, bristles);
    rightArm.add(toolGroup);
  } else if (spec.task === 'patrol') {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 5), woodMat);
    rod.position.set(0, -0.48, 0.22);
    rod.rotation.x = Math.PI / 2.2;
    const glow = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      new THREE.MeshBasicMaterial({ color: spec.accent === 'cyan' ? 0x62f2ff : 0xffc65e }),
    );
    glow.position.set(0, -0.58, 0.46);
    toolGroup.add(rod, glow);
    rightArm.add(toolGroup);
  } else if (spec.task === 'garden') {
    const trowel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.14), woodMat);
    trowel.position.set(0, -0.52, 0.14);
    toolGroup.add(trowel);
    rightArm.add(toolGroup);
  } else if (spec.task === 'blacksmith') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.58, 5), woodMat);
    shaft.position.set(0, -0.46, 0.22);
    shaft.rotation.x = Math.PI / 2;
    const hammerHead = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.16, 0.3),
      new THREE.MeshStandardMaterial({ map: textures.weatheredMetal, color: 0x6c7388, metalness: 0.7, roughness: 0.4 }),
    );
    hammerHead.position.set(0, -0.46, 0.48);
    toolGroup.add(shaft, hammerHead);
    rightArm.add(toolGroup);
  } else if (spec.task === 'tend_fire') {
    const poker = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.85, 5), bootMat);
    poker.position.set(0, -0.48, 0.36);
    poker.rotation.x = Math.PI / 2.4;
    toolGroup.add(poker);
    rightArm.add(toolGroup);
  }

  torso.add(leftArm, rightArm);
  proceduralGroup.add(leftLeg, rightLeg, torso);

  return {
    id: spec.id,
    name: spec.name,
    role: spec.role,
    task: spec.task,
    slot: resolveVillagerNpcSlotCandidates(spec, 0)[0],
    slotCandidates: resolveVillagerNpcSlotCandidates(spec, Math.abs(spec.x + spec.z) | 0),
    accent: spec.accent ?? 'amber',
    dialogue: spec.dialogue,
    root,
    proceduralGroup,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    toolGroup,
    customController: null,
    customSlotUsed: null,
    customProtoId: null,
    waypoints: spec.waypoints ?? [[spec.x, spec.z]],
    wpIndex: 0,
    speed: spec.task === 'carry' ? 1.55 : spec.task === 'patrol' ? 1.85 : 0,
    baseYaw: spec.yaw ?? 0,
    phase: (spec.x * 0.37 + spec.z * 0.53) % (Math.PI * 2),
    pauseTimer: 0,
    accumDt: 0,
  };
}

const VILLAGE_CROWD_SPECS: VillagerSpec[] = [
  // ---- HOLLOWBROOK TIER 1: LOWER MARKET & COMMONS (12 Active Townsfolk) ----
  {
    id: 'vil_hb_porter_1',
    name: 'Bram the Porter',
    role: 'Supply Carrier',
    task: 'carry',
    x: -68,
    z: 18,
    waypoints: [
      [-68, 18],
      [-60, 14],
      [-55, 6],
      [-64, 8],
    ],
    tunicHex: 0x5c4738,
    cloakHex: 0x3b2c25,
    dialogue: [
      '“Hauling lantern-oil up from the market cellars before dusk settles in.”',
      '“If you climb the west or east cliff trails, mind the loose stones—the Chief’s Longhouse sits right under the mountain brow.”',
    ],
  },
  {
    id: 'vil_hb_porter_2',
    name: 'Mina of the Steps',
    role: 'Timber Carrier',
    task: 'carry',
    x: -74,
    z: 4,
    waypoints: [
      [-74, 4],
      [-83, -3],
      [-74, -18],
      [-83, -3],
    ],
    tunicHex: 0x455c4e,
    cloakHex: 0x2f3b38,
    dialogue: [
      '“Every day we carry cedar logs up the cliff ramps to keep the Chief’s hearth burning.”',
      '“The higher you live in Hollowbrook, the closer those watching eyes in the sky seem...”',
    ],
  },
  {
    id: 'vil_hb_gardener_1',
    name: 'Tamsin',
    role: 'Herb Gardener',
    task: 'garden',
    x: -73.8,
    z: 16.5,
    yaw: 0.4,
    tunicHex: 0x3f6b56,
    cloakHex: 0x6e553b,
    dialogue: [
      '“Pale dew-mint only blooms where the fireflies linger after twilight.”',
      '“We brew it for the elders whenever the Hollow Fog creeps past the south arch.”',
    ],
  },
  {
    id: 'vil_hb_gardener_2',
    name: 'Oswin',
    role: 'Moon-Root Tender',
    task: 'garden',
    x: -54.5,
    z: 17.8,
    yaw: -0.6,
    tunicHex: 0x566142,
    cloakHex: 0x3d332c,
    dialogue: [
      '“Soil’s still warm beneath the frost! Must be those glowing mushrooms spreading from Whispering Woods.”',
      '“Knock on the cottages if you’re looking for folk—half of Hollowbrook stays indoors when the Sun Face stares too hard.”',
    ],
  },
  {
    id: 'vil_hb_sweeper_1',
    name: 'Della',
    role: 'Market Sweeper',
    task: 'sweep',
    x: -60.2,
    z: 15.2,
    yaw: -1.1,
    tunicHex: 0x6e474e,
    cloakHex: 0x3c2e38,
    dialogue: [
      '“Ash on the cobblestones again—even before the Night of Ash begins.”',
      '“Old Torven’s sparks fly halfway across the square when he’s hammering ancient iron!”',
    ],
  },
  {
    id: 'vil_hb_fire_1',
    name: 'Garrick',
    role: 'Hearth Keeper',
    task: 'tend_fire',
    x: -62.4,
    z: 13.8,
    yaw: -2.3,
    tunicHex: 0x734a34,
    cloakHex: 0x422b23,
    dialogue: [
      '“Keep the market fire fed and the shadows keep their manners.”',
      '“Warm your boots anytime, Wanderer. You’ve got the look of someone who’s walked through a dream.”',
    ],
  },
  {
    id: 'vil_hb_conv_1',
    name: 'Sera',
    role: 'Weaver',
    task: 'converse',
    x: -66.8,
    z: 9.2,
    yaw: 1.55,
    tunicHex: 0x4d4675,
    cloakHex: 0x2c284a,
    dialogue: [
      '“I was just telling Hal—the Moon Face over the ridge blinked last night. I swear on my loom it did!”',
      '“Elder Maren says not to fear it, only to keep our pendant charms close.”',
    ],
  },
  {
    id: 'vil_hb_conv_2',
    name: 'Hal',
    role: 'Miller',
    task: 'converse',
    x: -65.0,
    z: 9.2,
    yaw: -1.55,
    tunicHex: 0x70634f,
    cloakHex: 0x40382e,
    dialogue: [
      '“Sera sees blinking moons everywhere, though I admit the grain tastes faintly of starlight lately.”',
      '“Follow the dirt trail east past our gate if you want the Watchtower—or climb north to greet the Chief.”',
    ],
  },
  {
    id: 'vil_hb_smith_app',
    name: 'Caleb',
    role: 'Forge Apprentice',
    task: 'blacksmith',
    x: -49.5,
    z: 13.5,
    yaw: -1.2,
    tunicHex: 0x4d3a34,
    cloakHex: 0x292120,
    dialogue: [
      '“Clang, quench, repeat! Master Torven says my wrist is still too stiff for Moonstone blades.”',
      '“Speak to Old Torven right beside the anvil if you want your armor mended or forged.”',
    ],
  },
  {
    id: 'vil_hb_merchant_1',
    name: 'Nora',
    role: 'Lantern Peddler',
    task: 'converse',
    x: -70.4,
    z: 12.2,
    yaw: 0.9,
    tunicHex: 0x6b563c,
    cloakHex: 0x3b2f24,
    dialogue: [
      '“Fresh tallow, amber glass, and dried mountain berries! Everything a traveler needs for the Whispering Woods.”',
      '“Craftswoman Orla has the real curiosities over by the southern lantern stall.”',
    ],
  },
  {
    id: 'vil_hb_patrol_low',
    name: 'Watchman Corin',
    role: 'Village Lantern Watch',
    task: 'patrol',
    x: -64,
    z: 24,
    waypoints: [
      [-64, 24],
      [-54, 21],
      [-53, 8],
      [-74, 8],
      [-74, 21],
    ],
    tunicHex: 0x384866,
    cloakHex: 0x222c42,
    dialogue: [
      '“All quiet along the southern commons... though a supply cart flipped near the south arch an hour ago.”',
      '“Reeve Aldric is looking for steady hands at the western watchwall.”',
    ],
  },
  {
    id: 'vil_hb_well_1',
    name: 'Lina',
    role: 'Water Bearer',
    task: 'converse',
    x: -61.8,
    z: 7.4,
    yaw: -0.7,
    tunicHex: 0x3b596b,
    cloakHex: 0x293b47,
    dialogue: [
      '“Draw a bucket from the well at midnight and you’ll see constellations rippling at the bottom.”',
      '“That’s how we know Gridd is still dreaming.”',
    ],
  },

  // ---- HOLLOWBROOK TIER 2: ELEVATED WEST & EAST CLIFF LEDGES (6 Active Townsfolk) ----
  {
    id: 'vil_hb_west_garden',
    name: 'Faye of the Ledge',
    role: 'Cliff Gardener',
    task: 'garden',
    x: -87.5,
    z: -1.5,
    yaw: 0.8,
    tunicHex: 0x3c6958,
    cloakHex: 0x2a453c,
    dialogue: [
      '“Up here on the West Ledge, the mountain breeze keeps the bog-mist away from my bluebells.”',
      '“Look out over the rail—you can see the whole lower market glowing below!”',
    ],
  },
  {
    id: 'vil_hb_west_sweep',
    name: 'Rowan',
    role: 'Ledge Caretaker',
    task: 'sweep',
    x: -82.2,
    z: -6.8,
    yaw: 1.8,
    tunicHex: 0x5e4d42,
    cloakHex: 0x382e29,
    dialogue: [
      '“Sweeping pine needles off the cliff stairs so nobody tumbles down to the market square.”',
      '“Keep climbing northeast along the ramp and you’ll reach Chief Aldren’s Longhouse.”',
    ],
  },
  {
    id: 'vil_hb_west_patrol',
    name: 'Sentinel Mara',
    role: 'West Cliff Watch',
    task: 'patrol',
    x: -85,
    z: -3,
    waypoints: [
      [-85, -3],
      [-89, -8],
      [-81, -11],
      [-79, -1],
    ],
    tunicHex: 0x3a4769,
    cloakHex: 0x242c47,
    dialogue: [
      '“From this ledge I can spot corrupted wolves slipping out of the Ashen border miles to the west.”',
      '“My lantern stays lit till dawn—or whatever passes for dawn in Gridd.”',
    ],
  },
  {
    id: 'vil_hb_east_conv1',
    name: 'Vance',
    role: 'Mason',
    task: 'converse',
    x: -44.2,
    z: -4.2,
    yaw: 1.4,
    tunicHex: 0x695a4c,
    cloakHex: 0x3f362f,
    dialogue: [
      '“We cut every retaining block on this East Ledge straight from the northern mountain wall.”',
      '“Built to outlast the Hollow Kings—and it did!”',
    ],
  },
  {
    id: 'vil_hb_east_conv2',
    name: 'Hilda',
    role: 'Carpenter',
    task: 'converse',
    x: -42.5,
    z: -4.2,
    yaw: -1.4,
    tunicHex: 0x5c3e48,
    cloakHex: 0x36242b,
    dialogue: [
      '“My grandfather raised the ridge-beam of the Chief’s Longhouse above us.”',
      '“Go on up and knock on the great oak doors—the Chief welcomes anyone who carries the celestial pendant.”',
    ],
  },
  {
    id: 'vil_hb_east_fire',
    name: 'Beric',
    role: 'Beacon Tender',
    task: 'tend_fire',
    x: -46.5,
    z: -9.0,
    yaw: 2.2,
    tunicHex: 0x704832,
    cloakHex: 0x3d281d,
    dialogue: [
      '“This cliff beacon guides travelers coming off the Whispering Woods trail.”',
      '“Follow the worn stone path north from here to reach the Chief’s Terrace.”',
    ],
  },

  // ---- HOLLOWBROOK TIER 3: UPPER MOUNTAIN SLOPE & CHIEF'S LONGHOUSE TERRACE (6 Active Townsfolk) ----
  {
    id: 'vil_hb_chief_guard_l',
    name: 'Hearthguard Thane',
    role: 'Chief’s Honor Guard',
    task: 'patrol',
    x: -69,
    z: -18,
    waypoints: [
      [-69, -18],
      [-59, -18],
      [-57, -23],
      [-71, -23],
    ],
    tunicHex: 0x2f416e,
    cloakHex: 0x735229,
    dialogue: [
      '“You stand before the Longhouse of Hollowbrook, built directly beneath the Old Mountain Spine.”',
      '“Step up to the great double doors and knock if you seek Chief Aldren’s counsel.”',
    ],
  },
  {
    id: 'vil_hb_chief_sweeper',
    name: 'Elowen',
    role: 'Longhouse Steward',
    task: 'sweep',
    x: -61.2,
    z: -17.5,
    yaw: -0.5,
    tunicHex: 0x4f436b,
    cloakHex: 0x312845,
    dialogue: [
      '“Keeping the Chief’s steps clear of mountain frost and ash.”',
      '“From up here, you can look straight up into the surreal sky—both Moon and Sun watching over our roofs.”',
    ],
  },
  {
    id: 'vil_hb_chief_garden',
    name: 'Pip',
    role: 'Terrace Botanist',
    task: 'garden',
    x: -73.0,
    z: -24.5,
    yaw: 0.7,
    tunicHex: 0x3d6b5e,
    cloakHex: 0x2b473e,
    dialogue: [
      '“High-altitude fireflies love these glowing mountain petals!”',
      '“Stand still a moment and watch them pool gold light across the stones.”',
    ],
  },
  {
    id: 'vil_hb_chief_carry',
    name: 'Tobias',
    role: 'Provisioner',
    task: 'carry',
    x: -56,
    z: -22,
    waypoints: [
      [-56, -22],
      [-45, -7],
      [-56, 3],
      [-45, -7],
    ],
    tunicHex: 0x63503b,
    cloakHex: 0x3d3024,
    dialogue: [
      '“Up the east cliff ramp, down to the market, and back again before the stars drift west!”',
      '“Hollowbrook is bigger than most travelers think—three full tiers carved right into the mountainside.”',
    ],
  },
  {
    id: 'vil_hb_chief_conv1',
    name: 'Scribe Aldis',
    role: 'Village Chronicler',
    task: 'converse',
    x: -55.8,
    z: -25.2,
    yaw: -1.6,
    tunicHex: 0x393c69,
    cloakHex: 0x232545,
    dialogue: [
      '“I’m recording every dreamer who arrives in Hollowbrook.”',
      '“Our ancestors built the Chief’s Hall up against the cliff so the mountain itself would shield the village heart.”',
    ],
  },
  {
    id: 'vil_hb_chief_conv2',
    name: 'Widow Greta',
    role: 'Elder Council',
    task: 'converse',
    x: -57.5,
    z: -25.2,
    yaw: 1.6,
    tunicHex: 0x5c4459,
    cloakHex: 0x382836,
    dialogue: [
      '“Don’t be shy—talk to everyone in town, knock on doors, and check the cliffs.”',
      '“A village survives on kindness as much as iron.”',
    ],
  },

  // ---- COSMIC VILLAGE (ASTRAL GRASSLANDS — 6 Active Starlit Villagers) ----
  {
    id: 'vil_cos_1',
    name: 'Aelion',
    role: 'Star-Harvester',
    task: 'garden',
    x: 215,
    z: -19,
    yaw: 0.6,
    tunicHex: 0x2d4e78,
    cloakHex: 0x1d3152,
    accent: 'cyan',
    dialogue: [
      '“We tend dew-petals that drink starlight straight from the Astral Grasslands.”',
      '“Climb the northern terrace ramp to visit the Astral Elder Hall.”',
    ],
  },
  {
    id: 'vil_cos_2',
    name: 'Lyris',
    role: 'Prism Carrier',
    task: 'carry',
    x: 220,
    z: -24,
    waypoints: [
      [220, -24],
      [222, -39],
      [228, -24],
      [218, -16],
    ],
    tunicHex: 0x3c3d7a,
    cloakHex: 0x24234f,
    accent: 'cyan',
    dialogue: [
      '“Carrying resonance prisms up to the Elder Hall before the sky-tides shift.”',
      '“The trails east lead all the way to Sunken Heaven—if your boots can endure the heat.”',
    ],
  },
  {
    id: 'vil_cos_3',
    name: 'Orin of the Rift',
    role: 'Lantern Watcher',
    task: 'patrol',
    x: 229,
    z: -20,
    waypoints: [
      [229, -20],
      [232, -29],
      [214, -29],
      [214, -15],
    ],
    tunicHex: 0x284b6e,
    cloakHex: 0x1b304a,
    accent: 'cyan',
    dialogue: [
      '“Even here in the Astral Grasslands, fireflies cluster where the dream is gentlest.”',
      '“Look up whenever the nebula bands part—the giant Moon and Sun faces never stop watching.”',
    ],
  },
  {
    id: 'vil_cos_4',
    name: 'Vespera',
    role: 'Sky Weaver',
    task: 'sweep',
    x: 224.5,
    z: -38.5,
    yaw: -0.9,
    tunicHex: 0x4b3b75,
    cloakHex: 0x2b204a,
    accent: 'cyan',
    dialogue: [
      '“Stardust settles thick on the Elder Hall steps every dusk.”',
      '“Knock on the Astral Hall doors if you seek ancient star-lore.”',
    ],
  },
  {
    id: 'vil_cos_5',
    name: 'Cael',
    role: 'Astral Listener',
    task: 'converse',
    x: 218.2,
    z: -27.0,
    yaw: 1.5,
    tunicHex: 0x325673,
    cloakHex: 0x1e364a,
    accent: 'cyan',
    dialogue: [
      '“We hear the Mistveil River singing far to the west across the great stone bridge.”',
      '“Have you visited the Forgotten Observatory south of our meadow?”',
    ],
  },
  {
    id: 'vil_cos_6',
    name: 'Thalia',
    role: 'Glassblower',
    task: 'converse',
    x: 220.0,
    z: -27.0,
    yaw: -1.5,
    tunicHex: 0x4d416e,
    cloakHex: 0x2c2445,
    accent: 'cyan',
    dialogue: [
      '“Our lamps trap stray glow-moth dust—soft light that never scorches the dark.”',
      '“Rest in our village as long as you wish, Wanderer.”',
    ],
  },
  // =========================================================================
  // THE LONG STRETCH HAMLETS (Starbloom Hamlet & Duskwood Crossing)
  // =========================================================================
  {
    id: 'vil_ls_1',
    name: 'Master Rowan',
    role: 'Starbloom Village Head',
    task: 'converse',
    x: 277.5,
    z: -19.5,
    yaw: -0.4,
    tunicHex: 0x384370,
    cloakHex: 0x5c3e26,
    accent: 'amber',
    slotOverride: ['village_head', 'elder', 'villager'],
    dialogue: [
      '“Under these indigo Milky Way skies, travelers rarely linger—orcs raid the eastern woods.”',
      '“Visit my Village Head lectern nearby to take up the Starbloom defense quest or ask directions to the two river dams.”',
    ],
  },
  {
    id: 'vil_ls_2',
    name: 'Farmer Bram',
    role: 'Twilight Barley Farmer',
    task: 'garden',
    x: 271.5,
    z: -15.5,
    yaw: 0.9,
    tunicHex: 0x4b5c3b,
    cloakHex: 0x3c2e22,
    accent: 'amber',
    slotOverride: ['farmer', 'male_villager', 'villager'],
    dialogue: [
      '“The starlight turns the dew silver every night. Our pumpkins and pale barley grow twice as sweet along this stretch.”',
    ],
  },
  {
    id: 'vil_ls_3',
    name: 'Evelyn',
    role: 'Hamlet Weaver',
    task: 'sweep',
    x: 283.5,
    z: -15.0,
    yaw: -1.1,
    tunicHex: 0x5c3959,
    cloakHex: 0x342442,
    accent: 'amber',
    slotOverride: ['female_villager', 'villager'],
    dialogue: [
      '“Warm lanterns keep the woodland whispers kind. Stop by the inn hearth whenever your wounds ache.”',
    ],
  },
  {
    id: 'vil_ls_4',
    name: 'Sergeant Garett',
    role: 'Road Garrison',
    task: 'patrol',
    x: 285.0,
    z: -24.0,
    waypoints: [
      [285, -24],
      [272, -25],
      [274, -12],
      [286, -13],
    ],
    tunicHex: 0x34465e,
    cloakHex: 0x1e2536,
    accent: 'cyan',
    slotOverride: ['village_warrior', 'guard'],
    dialogue: [
      '“Keep your blade ready east of the first river dam—orc marauders and wild rock golems wander the old trail.”',
    ],
  },
  {
    id: 'vil_ls_5',
    name: 'Alder',
    role: 'Duskwood Rancher',
    task: 'carry',
    x: 340.5,
    z: -45.5,
    waypoints: [
      [340.5, -45.5],
      [346.0, -50.5],
      [338.0, -52.5],
    ],
    tunicHex: 0x45523b,
    cloakHex: 0x2e261f,
    accent: 'amber',
    slotOverride: ['male_villager', 'farmer', 'villager'],
    dialogue: [
      '“Past the second river dam rises the Volcano Citadel... they say the Lava Queen chained villagers in iron cages inside.”',
    ],
  },
  {
    id: 'vil_ls_6',
    name: 'Warden Soren',
    role: 'Duskwood Watchman',
    task: 'patrol',
    x: 347.5,
    z: -44.0,
    waypoints: [
      [347.5, -44.0],
      [337.0, -44.0],
      [338.0, -54.0],
    ],
    tunicHex: 0x4a3338,
    cloakHex: 0x241921,
    accent: 'amber',
    slotOverride: ['village_swordman', 'village_warrior', 'guard'],
    dialogue: [
      '“If you carry the Forest Wizard’s Ice Staff, strike the fiery braziers at the Volcano Citadel to dim their light and slip past the Flame Skeletons!”',
    ],
  },
];

export class LivingVillageManager {
  public readonly root = new THREE.Group();
  private villagers: LivingVillagerActor[] = [];
  private npcRegistry: NpcAssetRegistry | null = null;
  private syncedRevision = -1;

  constructor(textures: TexturePack, npcRegistry?: NpcAssetRegistry) {
    this.npcRegistry = npcRegistry ?? null;
    for (const spec of VILLAGE_CROWD_SPECS) {
      const actor = buildActiveVillagerRig(spec, textures);
      this.villagers.push(actor);
      this.root.add(actor.root);
    }
    this.syncCustomAssets();
  }

  public syncCustomAssets(): void {
    if (!this.npcRegistry) return;
    const rev = this.npcRegistry.getAssetsRevision();
    if (rev === this.syncedRevision) return;
    this.syncedRevision = rev;

    const statusList = this.npcRegistry.getStatusSnapshot();
    const statusMap = new Map(statusList.map((s) => [s.slot, s]));

    for (const v of this.villagers) {
      const resolvedSlot = this.npcRegistry.resolveSlot(...v.slotCandidates) ?? v.slot;
      const proto = this.npcRegistry.getPrototype(resolvedSlot);
      const slotStatus = statusMap.get(resolvedSlot);
      if (!proto) {
        if (v.customController) {
          v.root.remove(v.customController.root);
          v.customController.dispose();
          v.customController = null;
          v.customSlotUsed = null;
          v.customProtoId = null;
        }
        v.proceduralGroup.visible = true;
        continue;
      }

      if (v.customController && v.customSlotUsed === resolvedSlot && v.customProtoId === proto.id) {
        v.customController.setTargetHeight(slotStatus?.targetHeight ?? proto.targetHeight);
        v.proceduralGroup.visible = false;
        continue;
      }

      if (v.customController) {
        v.root.remove(v.customController.root);
        v.customController.dispose();
      }

      const instance = this.npcRegistry.createInstance(resolvedSlot);
      if (instance) {
        v.customController = instance;
        v.customSlotUsed = resolvedSlot;
        v.customProtoId = proto.id;
        v.root.add(instance.root);
        v.proceduralGroup.visible = false;
      }
    }
  }

  private frameCounter = 0;

  public update(dt: number, elapsed: number, playerX: number, playerZ: number, lowTier = false): void {
    this.syncCustomAssets();
    this.frameCounter = (this.frameCounter + 1) & 0x3fffffff;

    const maxActiveVillagers = lowTier ? 12 : this.villagers.length;
    const cullSq = lowTier ? 48 * 48 : 80 * 80;
    const throttleSq = lowTier ? 24 * 24 : 35 * 35;
    let activeCount = 0;

    for (let i = 0; i < this.villagers.length; i++) {
      const v = this.villagers[i];
      const dxP = playerX - v.root.position.x;
      const dzP = playerZ - v.root.position.z;
      const distSqP = dxP * dxP + dzP * dzP;

      // Beyond cull radius (or past low-tier active cap): pause animations & AI completely and hide distant villager rigs
      if (distSqP > cullSq || activeCount >= maxActiveVillagers) {
        v.root.visible = false;
        v.accumDt = 0;
        continue;
      }
      v.root.visible = true;
      activeCount++;

      // Mid-range: throttle AnimationMixer & AI pathing to every 4th frame (preserving full speed via accumDt)
      let stepDt = Math.min(0.05, dt);
      if (distSqP > throttleSq) {
        v.accumDt += Math.min(0.05, dt);
        if ((this.frameCounter + i) % 4 !== 0) {
          continue;
        }
        stepDt = Math.min(0.05, v.accumDt);
        v.accumDt = 0;
      } else {
        v.accumDt = 0;
      }

      const t = elapsed + v.phase;
      const playerClose = distSqP < 3.6 * 3.6;
      let motionState: NpcMotionState = 'idle';

      if (v.waypoints.length > 1 && v.speed > 0 && !playerClose) {
        if (v.pauseTimer > 0) {
          v.pauseTimer -= stepDt;
          motionState = v.task === 'blacksmith' || v.task === 'garden' || v.task === 'sweep' ? 'work' : 'idle';
          if (!v.customController) {
            this.animateIdleWork(v, t);
          }
        } else {
          const [tx, tz] = v.waypoints[v.wpIndex];
          const dx = tx - v.root.position.x;
          const dz = tz - v.root.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.45) {
            v.wpIndex = (v.wpIndex + 1) % v.waypoints.length;
            v.pauseTimer = 0.85 + (i % 3) * 0.4;
            motionState = 'idle';
          } else {
            const step = Math.min(dist, v.speed * stepDt);
            v.root.position.x += (dx / dist) * step;
            v.root.position.z += (dz / dist) * step;
            v.root.position.y = getWalkableHeight(v.root.position.x, v.root.position.z);
            const targetYaw = Math.atan2(dx, dz);
            const diff = Math.atan2(
              Math.sin(targetYaw - v.root.rotation.y),
              Math.cos(targetYaw - v.root.rotation.y),
            );
            v.root.rotation.y += diff * Math.min(1, stepDt * 6.5);
            motionState = v.speed > 3.2 ? 'run' : 'walk';

            if (!v.customController) {
              // Fluid walking stride + task-aware upper body!
              const walk = Math.sin(t * 6.2);
              v.leftLeg.rotation.x = walk * 0.52;
              v.rightLeg.rotation.x = -walk * 0.52;
              v.torso.position.y = 0.72 + Math.abs(walk) * 0.045;

              if (v.task === 'carry') {
                v.torso.rotation.x = 0.12;
                v.leftArm.rotation.x = -1.05;
                v.rightArm.rotation.x = -1.05;
              } else if (v.task === 'patrol') {
                v.torso.rotation.x = 0.04;
                v.leftArm.rotation.x = -walk * 0.38;
                v.rightArm.rotation.x = -0.78 + Math.sin(t * 2.5) * 0.08;
              }
            }
          }
        }
      } else if (playerClose) {
        // Politely face the player when approached so the village feels genuinely alive!
        const faceYaw = Math.atan2(dxP, dzP);
        const diff = Math.atan2(
          Math.sin(faceYaw - v.root.rotation.y),
          Math.cos(faceYaw - v.root.rotation.y),
        );
        v.root.rotation.y += diff * Math.min(1, stepDt * 7.0);
        motionState = 'idle';
        if (!v.customController) {
          v.leftLeg.rotation.x *= 0.85;
          v.rightLeg.rotation.x *= 0.85;
          v.torso.rotation.x *= 0.85;
          v.head.rotation.x = Math.sin(t * 2.6) * 0.08;
          v.rightArm.rotation.x = -0.32 + Math.sin(t * 3.1) * 0.12;
        }
      } else {
        // Return gently toward base work heading & perform active animated task!
        const diff = Math.atan2(
          Math.sin(v.baseYaw - v.root.rotation.y),
          Math.cos(v.baseYaw - v.root.rotation.y),
        );
        v.root.rotation.y += diff * Math.min(1, stepDt * 3.5);
        motionState =
          v.task === 'garden' || v.task === 'sweep' || v.task === 'blacksmith' || v.task === 'tend_fire'
            ? 'work'
            : 'idle';
        if (!v.customController) {
          this.animateIdleWork(v, t);
        }
      }

      if (v.customController) {
        v.customController.update(stepDt, elapsed, motionState, v.phase, Math.max(0.85, v.speed / 1.7));
      }
    }
  }

  private animateIdleWork(v: LivingVillagerActor, t: number): void {
    v.leftLeg.rotation.x = 0;
    v.rightLeg.rotation.x = 0;
    v.torso.position.y = 0.72;

    if (v.task === 'garden') {
      // Rhythmic kneeling & tending herbs
      v.torso.position.y = 0.58 + Math.sin(t * 1.9) * 0.04;
      v.torso.rotation.x = 0.48 + Math.sin(t * 2.4) * 0.08;
      v.rightArm.rotation.x = -0.75 + Math.sin(t * 4.4) * 0.28;
      v.leftArm.rotation.x = -0.55 + Math.cos(t * 3.8) * 0.16;
      v.head.rotation.x = 0.18;
    } else if (v.task === 'sweep') {
      // Wide rhythmic broom sweeps
      const sw = Math.sin(t * 3.6);
      v.torso.rotation.y = sw * 0.28;
      v.torso.rotation.x = 0.16;
      v.rightArm.rotation.x = -0.62 + sw * 0.22;
      v.rightArm.rotation.z = sw * 0.34;
      v.leftArm.rotation.x = -0.52 - sw * 0.18;
    } else if (v.task === 'blacksmith') {
      // Crisp anvil hammering cadence!
      const strike = Math.pow(Math.max(0, Math.sin(t * 4.8)), 3);
      v.torso.rotation.x = 0.14 + strike * 0.16;
      v.rightArm.rotation.x = -1.55 + strike * 1.35;
      v.leftArm.rotation.x = -0.65;
    } else if (v.task === 'tend_fire') {
      // Leaning gently and stoking hearth embers
      v.torso.rotation.x = 0.28 + Math.sin(t * 2.1) * 0.06;
      v.rightArm.rotation.x = -0.82 + Math.sin(t * 3.2) * 0.22;
      v.leftArm.rotation.x = -0.35;
    } else if (v.task === 'converse') {
      // Expressive neighbor conversation (nods & hand gestures)
      v.torso.rotation.x = 0.04;
      v.torso.rotation.y = Math.sin(t * 1.4) * 0.12;
      v.head.rotation.x = Math.sin(t * 2.8) * 0.12;
      v.rightArm.rotation.x = -0.45 + Math.sin(t * 3.4) * 0.24;
      v.leftArm.rotation.x = -0.28 + Math.cos(t * 2.7) * 0.18;
    } else {
      // Resting carrier / lantern watcher breathing
      v.torso.rotation.x = 0.05;
      v.rightArm.rotation.x = v.task === 'carry' ? -1.02 : -0.65;
      v.leftArm.rotation.x = v.task === 'carry' ? -1.02 : -0.15;
    }
  }

  /** Returns an InteractablePoint for the closest living villager within interaction reach (3.6m) */
  public getNearbyVillagerInteractable(px: number, pz: number): InteractablePoint | null {
    let best: LivingVillagerActor | null = null;
    let bestDist = 3.6;

    for (let i = 0; i < this.villagers.length; i++) {
      const v = this.villagers[i];
      const d = Math.hypot(px - v.root.position.x, pz - v.root.position.z);
      if (d < bestDist) {
        bestDist = d;
        best = v;
      }
    }

    if (!best) return null;
    return {
      id: best.id,
      x: best.root.position.x,
      z: best.root.position.z,
      radius: 3.6,
      label: `${best.name} · ${best.role}`,
      actionHint: 'Speak',
      kind: 'villager',
      dialogueSpeaker: `${best.name} (${best.role})`,
      dialogueLines: best.dialogue,
      dialogueAccent: best.accent,
    };
  }

  /** Contributes nearby moving villagers to GPU foliage bending so grass parts around townsfolk too */
  public appendBenders(px: number, pz: number, out: THREE.Vector4[], maxTotal: number): void {
    for (let i = 0; i < this.villagers.length && out.length < maxTotal; i++) {
      const p = this.villagers[i].root.position;
      if (Math.hypot(p.x - px, p.z - pz) < 22) {
        out.push(new THREE.Vector4(p.x, p.y, p.z, 1.35));
      }
    }
  }

  public dispose(): void {
    for (const v of this.villagers) {
      if (v.customController) {
        v.customController.dispose();
        v.customController = null;
      }
    }
    this.root.clear();
    this.villagers = [];
  }
}
