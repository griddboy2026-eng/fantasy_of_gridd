import * as THREE from 'three';
import {
  createAmberLanternPost,
  createBrazier,
  createCaveOutcrop,
  createElderNpc,
  createForgottenThrone,
  createTownsfolkNpc,
  createVillageCottage,
} from './models';
import {
  createCampfire,
  createMossyBoulder,
  createRoadSignpost,
  createRuinedArch,
  type CampfireRig,
} from './environment';
import type { TexturePack } from './textures';
import { getContinentHeight, VOLCANO_CITADEL_CENTER } from './openWorld';
import type { SavedProgress } from './types';
import type {
  ColliderCircle,
  EnemySpawnSpec,
  InteractablePoint,
  VolcanoBrazierProp,
  VolcanoCageProp,
} from './worldBuilder';
import type { BrazierRig } from './models';
import type { NpcAnimRig } from './characterSystem';
import type { NpcSlot } from './npcAssets';

function tagNpcSlot(obj: THREE.Object3D, slot: NpcSlot): void {
  const rig = obj.userData?.npcAnimRig as NpcAnimRig | undefined;
  if (rig) {
    rig.npcSlot = slot;
  }
}

export interface WorldAdditionsInput {
  group: THREE.Group;
  textures: TexturePack;
  progress: SavedProgress;
  colliders: ColliderCircle[];
  interactables: InteractablePoint[];
  enemySpawns: EnemySpawnSpec[];
  braziers: BrazierRig[];
  campfires: CampfireRig[];
}

export interface WorldAdditionsOutput {
  animatedWaterfalls: THREE.Mesh[];
  volcanoBraziers: VolcanoBrazierProp[];
  volcanoCages: VolcanoCageProp[];
  tombSealingPillars: THREE.Group;
  heartOfWinterPedestal: { group: THREE.Group; gem: THREE.Object3D; x: number; z: number };
  lavaQueenAuraShield: THREE.Mesh;
}

function createIceCluster(textures: TexturePack, scale = 1, colorHex = 0x7ae2ff): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.45,
    map: textures.weatheredStone,
    roughness: 0.25,
    metalness: 0.15,
    transparent: true,
    opacity: 0.88,
    flatShading: true,
  });
  const main = new THREE.Mesh(new THREE.ConeGeometry(0.42 * scale, 1.9 * scale, 5), mat);
  main.position.y = 0.95 * scale;
  main.castShadow = true;
  const sideA = new THREE.Mesh(new THREE.ConeGeometry(0.28 * scale, 1.25 * scale, 5), mat);
  sideA.position.set(0.32 * scale, 0.58 * scale, 0.12 * scale);
  sideA.rotation.z = -0.32;
  const sideB = new THREE.Mesh(new THREE.ConeGeometry(0.24 * scale, 1.05 * scale, 5), mat);
  sideB.position.set(-0.28 * scale, 0.48 * scale, -0.18 * scale);
  sideB.rotation.z = 0.28;
  sideB.rotation.x = -0.22;
  g.add(main, sideA, sideB);
  return g;
}

function buildBoatMesh(textures: TexturePack): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x5c3e2a,
    map: textures.timber,
    roughness: 0.88,
    flatShading: true,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x876143,
    roughness: 0.8,
    flatShading: true,
  });
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.55, 3.8), woodMat);
  hull.position.y = 0.28;
  hull.castShadow = true;
  const prow = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.35, 4), trimMat);
  prow.rotation.x = Math.PI / 2;
  prow.rotation.y = Math.PI / 4;
  prow.scale.set(1, 0.52, 1);
  prow.position.set(0, 0.34, 2.35);
  const bench1 = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.12, 0.45), trimMat);
  bench1.position.set(0, 0.58, -0.5);
  const bench2 = bench1.clone();
  bench2.position.set(0, 0.58, 0.7);
  const lanternPost = createAmberLanternPost();
  lanternPost.scale.setScalar(0.55);
  lanternPost.position.set(0.65, 0.45, 1.3);
  g.add(hull, prow, bench1, bench2, lanternPost);
  return g;
}

function buildPrisonerCageMesh(
  textures: TexturePack,
  id: string,
  x: number,
  y: number,
  z: number,
  unlocked: boolean,
): VolcanoCageProp {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.userData.noGroundSeat = true;

  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x454954,
    map: textures.weatheredMetal,
    metalness: 0.75,
    roughness: 0.45,
    flatShading: true,
  });
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 2.6), ironMat);
  base.position.y = 0.11;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.2, 2.7), ironMat);
  roof.position.y = 2.65;
  group.add(base, roof);

  for (let i = -1; i <= 1; i++) {
    for (const side of [-1, 1]) {
      const barSide = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.5, 5), ironMat);
      barSide.position.set(side * 1.2, 1.38, i * 0.9);
      const barBack = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.5, 5), ironMat);
      barBack.position.set(i * 0.9, 1.38, -1.2);
      group.add(barSide, barBack);
    }
  }

  // Hinged front door
  const door = new THREE.Group();
  door.position.set(-1.2, 0.22, 1.2);
  for (let i = 0; i < 4; i++) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.42, 5), ironMat);
    bar.position.set(0.35 + i * 0.56, 1.21, 0);
    door.add(bar);
  }
  const lockRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.16, 0.04, 5, 8),
    new THREE.MeshStandardMaterial({
      color: unlocked ? 0x5be8ff : 0xffaa3b,
      emissive: unlocked ? 0x2299cc : 0xcc5511,
      emissiveIntensity: 1.4,
    }),
  );
  lockRing.position.set(2.15, 1.2, 0.08);
  door.add(lockRing);
  if (unlocked) {
    door.rotation.y = -Math.PI * 0.62;
  }
  group.add(door);

  // Captured prisoner inside
  const prisoner = createTownsfolkNpc(textures, 'craftswoman');
  prisoner.position.set(0, 0.2, unlocked ? 1.85 : -0.15);
  group.add(prisoner);

  return { id, group, door, x, z, y, unlocked };
}

function buildVolcanoBrazierProp(
  textures: TexturePack,
  id: string,
  x: number,
  y: number,
  z: number,
  cooled: boolean,
): VolcanoBrazierProp {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.userData.noGroundSeat = true;

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x332226,
    map: textures.weatheredStone,
    roughness: 0.9,
    flatShading: true,
  });
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 1.15, 7), stoneMat);
  ped.position.y = 0.57;
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.42, 0.48, 8), stoneMat);
  bowl.position.y = 1.32;
  group.add(ped, bowl);

  const flameMat = new THREE.MeshStandardMaterial({
    color: cooled ? 0x62f2ff : 0xff6222,
    emissive: cooled ? 0x2299ff : 0xff3b12,
    emissiveIntensity: cooled ? 0.95 : 2.35,
    transparent: true,
    opacity: cooled ? 0.68 : 0.92,
    flatShading: true,
  });
  const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), flameMat);
  flame.scale.set(0.88, cooled ? 0.65 : 1.48, 0.88);
  flame.position.y = cooled ? 1.62 : 1.9;
  group.add(flame);

  const light = new THREE.PointLight(
    cooled ? 0x5be8ff : 0xff5a22,
    cooled ? 1.3 : 4.2,
    cooled ? 7.5 : 15,
  );
  light.position.set(0, 2.35, 0);
  group.add(light);

  return { id, group, flame, light, x, z, y, cooled };
}

export function buildWorldAdditions(input: WorldAdditionsInput): WorldAdditionsOutput {
  const { group, textures, progress, colliders, interactables, enemySpawns, braziers, campfires } = input;
  const groundAt = (x: number, z: number) => getContinentHeight(x, z);

  const seatProp = (obj: THREE.Object3D, x: number, z: number, yOffset = 0, extraY?: number) => {
    obj.userData.noGroundSeat = true;
    obj.position.set(x, (extraY ?? groundAt(x, z)) + yOffset, z);
    group.add(obj);
  };

  // =========================================================================
  // ADDITION #1: THE FOREST WIZARD & GREAT FROZEN TOMB (Heart of Winter)
  // =========================================================================
  const wizX = 34;
  const wizZ = -64;
  const wizardShack = createVillageCottage(textures, true);
  wizardShack.rotation.y = 0.45;
  seatProp(wizardShack, wizX, wizZ);
  colliders.push({ x: wizX, z: wizZ, r: 3.1 });

  // Alchemy cauldron + potion table outside Forest Wizard's secluded forest shack
  const cauldronGroup = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x343a47,
    map: textures.weatheredMetal,
    roughness: 0.45,
    metalness: 0.78,
    flatShading: true,
  });
  const pot = new THREE.Mesh(new THREE.SphereGeometry(0.65, 8, 6), ironMat);
  pot.position.y = 0.7;
  const brew = new THREE.Mesh(
    new THREE.CylinderGeometry(0.54, 0.54, 0.14, 8),
    new THREE.MeshStandardMaterial({
      color: 0x52e8ff,
      emissive: 0x24b4ff,
      emissiveIntensity: 1.85,
      flatShading: true,
    }),
  );
  brew.position.y = 1.06;
  const cauldronLight = new THREE.PointLight(0x52e8ff, 2.4, 9);
  cauldronLight.position.y = 1.7;
  cauldronGroup.add(pot, brew, cauldronLight);
  seatProp(cauldronGroup, wizX + 3.6, wizZ + 2.4);

  const wizLantern = createAmberLanternPost();
  seatProp(wizLantern, wizX - 3.6, wizZ + 3.4);
  const wizSign = createRoadSignpost(textures, 0x5be8ff);
  seatProp(wizSign, wizX + 5.2, wizZ + 6.2);

  const forestWizardNpc = createElderNpc(textures);
  tagNpcSlot(forestWizardNpc, 'village_wizard');
  forestWizardNpc.rotation.y = -0.3;
  seatProp(forestWizardNpc, wizX + 0.6, wizZ + 4.4);
  colliders.push({ x: wizX + 0.6, z: wizZ + 4.4, r: 0.65 });

  interactables.push({
    id: 'forest_wizard_npc',
    x: wizX + 0.6,
    z: wizZ + 4.4,
    radius: 3.6,
    label: 'Alchemist Vaelen (Forest Wizard)',
    actionHint: progress.hasHeartOfWinter && !progress.hasIceStaff
      ? 'Brew the Ice Staff'
      : 'Speak to Forest Wizard',
    kind: 'npc',
    dialogueSpeaker: 'Alchemist Vaelen',
    dialogueAccent: 'cyan',
    dialogueLines: [
      'Few wander into these deep pines. Beyond Thornwatch Ridge lies an icy tunnel carved into ancient frost.',
      'Seek the Great Frozen Tomb, wake its sleeping Frost Golem guardian, and bring me the Heart of Winter so I may forge the Ice Staff.',
    ],
  });

  interactables.push({
    id: 'forest_wizard_cauldron',
    x: wizX + 3.6,
    z: wizZ + 2.4,
    radius: 3.0,
    label: 'Wizard Alchemy Cauldron',
    actionHint: progress.hasHeartOfWinter && !progress.hasIceStaff
      ? 'Forge Ice Staff of Winter'
      : 'Inspect Alchemy Cauldron',
    kind: 'alchemy',
    dialogueSpeaker: 'Alchemy Cauldron',
    dialogueAccent: 'cyan',
    dialogueLines: [
      'Frost-infused reagents shimmer inside the cauldron, awaiting the Heart of Winter.',
    ],
  });

  // Interconnected Icy Cave Tunnel Network -> Great Frozen Tomb (x: 94..128, z: -156..-192)
  const caveWaypoints: [number, number][] = [
    [94, -158],
    [101, -165],
    [109, -172],
  ];
  for (const [cx, cz] of caveWaypoints) {
    const caveArch = createRuinedArch(textures, 2.2, 0x7ae2ff);
    caveArch.rotation.y = Math.PI * 0.25;
    seatProp(caveArch, cx, cz, -0.3);
    const iceSpikeL = createIceCluster(textures, 1.45, 0x7ae2ff);
    seatProp(iceSpikeL, cx - 3.6, cz + 2.8);
    const iceSpikeR = createIceCluster(textures, 1.35, 0x56c7ff);
    seatProp(iceSpikeR, cx + 3.6, cz - 2.6);
    const outcrop = createCaveOutcrop(textures);
    outcrop.scale.setScalar(1.35);
    seatProp(outcrop, cx - 5.2, cz - 1.5);
  }

  // Great Frozen Tomb Temple Courtyard (118, -182)
  const tombX = 118;
  const tombZ = -182;
  const iceTempleMat = new THREE.MeshStandardMaterial({
    color: 0x3b658c,
    map: textures.weatheredStone,
    roughness: 0.36,
    metalness: 0.18,
    flatShading: true,
  });
  const iceGlowMat = new THREE.MeshStandardMaterial({
    color: 0x80f2ff,
    emissive: 0x2ec7ff,
    emissiveIntensity: 1.45,
    transparent: true,
    opacity: 0.85,
    flatShading: true,
  });

  // 6 Great Frozen Tomb perimeter columns
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + 0.3;
    const px = tombX + Math.cos(ang) * 11.5;
    const pz = tombZ + Math.sin(ang) * 11.5;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.18, 9.2, 6), iceTempleMat);
    col.position.y = 4.6;
    col.castShadow = true;
    const cap = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), iceGlowMat);
    cap.position.y = 9.6;
    const colGroup = new THREE.Group();
    colGroup.add(col, cap);
    seatProp(colGroup, px, pz);
    colliders.push({ x: px, z: pz, r: 1.15 });
  }

  // Tomb Sealing Pillars protecting the Heart of Winter pedestal
  const tombSealingPillars = new THREE.Group();
  tombSealingPillars.userData.noGroundSeat = true;
  const pedX = 118;
  const pedZ = -188;
  const pedY = groundAt(pedX, pedZ);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 4.6, 5), iceGlowMat);
    pillar.position.set(pedX + Math.cos(a) * 2.1, pedY + 2.3, pedZ + Math.sin(a) * 2.1);
    tombSealingPillars.add(pillar);
  }
  tombSealingPillars.visible = !progress.defeatedFrostGolem;
  group.add(tombSealingPillars);

  // Heart of Winter Pedestal
  const pedGroup = new THREE.Group();
  const altarStone = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.65, 1.4, 7), iceTempleMat);
  altarStone.position.y = 0.7;
  const heartGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 0), iceGlowMat);
  heartGem.position.y = 2.25;
  heartGem.visible = !progress.hasHeartOfWinter;
  const pedLight = new THREE.PointLight(0x62f2ff, 2.8, 13);
  pedLight.position.y = 2.6;
  pedGroup.add(altarStone, heartGem, pedLight);
  seatProp(pedGroup, pedX, pedZ);
  colliders.push({ x: pedX, z: pedZ, r: 1.35 });

  interactables.push({
    id: 'heart_of_winter_pedestal',
    x: pedX,
    z: pedZ,
    radius: 3.4,
    label: 'Heart of Winter',
    actionHint: progress.defeatedFrostGolem ? 'Claim Heart of Winter' : 'Sealed by Frost Golem',
    kind: 'winter_relic',
    relicId: 'heart_of_winter',
    dialogueSpeaker: 'Heart of Winter',
    dialogueAccent: 'cyan',
    dialogueLines: [
      'A crystalline relic humming with primal glacial power rests atop the tomb dais.',
    ],
  });

  // Frost Tunnel Sentinels + Sleeping Frost Golem Boss
  enemySpawns.push(
    {
      id: 'frozen_tunnel_guard_1',
      kind: 'moon_cursed_skeleton',
      archetype: 'shield_guard',
      x: 99,
      z: -163,
      hp: 155,
      damage: 16,
      speed: 3.1,
      aggroRange: 10,
      attackRange: 2.2,
    },
    {
      id: 'frozen_tunnel_guard_2',
      kind: 'rock_golem',
      archetype: 'brute',
      x: 108,
      z: -171,
      hp: 210,
      damage: 20,
      speed: 2.7,
      aggroRange: 11,
      attackRange: 2.6,
    },
    {
      id: 'boss_frost_golem',
      kind: 'frost_golem',
      archetype: 'boss',
      x: 118,
      z: -176,
      hp: 580,
      damage: 27,
      speed: 3.0,
      aggroRange: 1.45,
      attackRange: 3.6,
      isBoss: true,
      dormant: true,
      bossName: 'The Frost Golem',
      bossSubtitle: 'Warden of the Great Frozen Tomb',
      cutsceneLines: [
        'Ancient ice fractures beneath your boots as the colossal Frost Golem stirs from centuries of slumber.',
        'Glacial energy crackles along its jagged back — brace yourself, adventurer!',
      ],
      rareOreDrop: { ancient_iron: 2, void_crystal: 2, moonstone: 2 },
    },
  );

  // =========================================================================
  // ADDITION #2: THE LONG STRETCH (x: 245..405, Galactic Villages & 2 Dams)
  // =========================================================================
  // Road Encounter 1: Traveling Knight
  const knightNpc = createElderNpc(textures);
  tagNpcSlot(knightNpc, 'village_swordman');
  knightNpc.rotation.y = -0.6;
  seatProp(knightNpc, 254, -20);
  colliders.push({ x: 254, z: -20, r: 0.65 });
  interactables.push({
    id: 'road_knight_npc',
    x: 254,
    z: -20,
    radius: 3.5,
    label: 'Sir Kaelen (Traveling Knight)',
    actionHint: 'Seek Road Counsel',
    kind: 'npc',
    dialogueSpeaker: 'Sir Kaelen',
    dialogueAccent: 'violet',
    dialogueLines: [
      'Hold steady beneath the galactic sky, traveler. Two villages and two wide rivers lie ahead across the Long Stretch.',
      'Beyond the eastern ridge rises the Volcano Citadel, where the Lava Queen shields herself in living flame. Only true frost can break her ward.',
    ],
  });

  // Starbloom Hamlet (278, -18)
  const sbX = 278;
  const sbZ = -18;
  const sbCot1 = createVillageCottage(textures, true);
  sbCot1.rotation.y = 0.2;
  seatProp(sbCot1, sbX - 6.5, sbZ - 5.2);
  colliders.push({ x: sbX - 6.5, z: sbZ - 5.2, r: 3.0 });
  const sbCot2 = createVillageCottage(textures, true);
  sbCot2.rotation.y = -0.5;
  seatProp(sbCot2, sbX + 7.2, sbZ - 4.8);
  colliders.push({ x: sbX + 7.2, z: sbZ - 4.8, r: 3.0 });
  const sbCamp = createCampfire(textures);
  seatProp(sbCamp.root, sbX, sbZ);
  campfires.push(sbCamp);

  const sbHead = createElderNpc(textures);
  tagNpcSlot(sbHead, 'village_head');
  seatProp(sbHead, sbX, sbZ + 4.5);
  colliders.push({ x: sbX, z: sbZ + 4.5, r: 0.65 });
  interactables.push(
    {
      id: 'village_head_starbloom',
      x: sbX,
      z: sbZ + 4.5,
      radius: 3.4,
      label: 'Aldric (Starbloom Village Head)',
      actionHint: 'Speak to Village Head',
      kind: 'npc',
      dialogueSpeaker: 'Village Head Aldric',
      dialogueAccent: 'amber',
      dialogueLines: [
        'Welcome to Starbloom Hamlet! Our lanterns burn low under the Milky Way haze.',
        'Cross both eastern river dams via the Ferry Fishermen or over the dam walkways if you have the coin, and visit Duskwood Crossing beyond the first bend.',
      ],
    },
    {
      id: 'starbloom_shop',
      x: sbX - 5.5,
      z: sbZ + 2.5,
      radius: 3.2,
      label: 'Starbloom Provisioner',
      actionHint: 'Buy Provisions (20 MS)',
      kind: 'shop',
      dialogueSpeaker: 'Starbloom Merchant',
      dialogueAccent: 'amber',
      dialogueLines: ['Fresh travel potions and twilight rations ready for the eastern road!'],
    },
    {
      id: 'starbloom_repair',
      x: sbX + 5.8,
      z: sbZ + 2.2,
      radius: 3.2,
      label: 'Twilight Forge Anvil',
      actionHint: 'Repair & Hone Gear (15 MS)',
      kind: 'repair',
      dialogueSpeaker: 'Hamlet Smith',
      dialogueAccent: 'amber',
      dialogueLines: ['Let me hone your blade and mend your wards before you brave the Volcano Citadel.'],
    },
    {
      id: 'starbloom_inn',
      x: sbX,
      z: sbZ - 5.8,
      radius: 3.2,
      label: 'Starbloom Inn Hearth',
      actionHint: 'Rest & Restore HP/Mana',
      kind: 'rest',
      dialogueSpeaker: 'Starbloom Innkeeper',
      dialogueAccent: 'amber',
      dialogueLines: ['Rest beside our hearth and recover your strength beneath the galactic stars.'],
    },
  );

  // Dam 1 Ferry Pier & Boat (near x ~ 308, z ~ -32)
  const dam1Boat = buildBoatMesh(textures);
  seatProp(dam1Boat, 300.2, -31.5, 0, 0.28);
  const dam1Fisher = createTownsfolkNpc(textures, 'steward');
  tagNpcSlot(dam1Fisher, 'farmer');
  dam1Fisher.rotation.y = Math.PI * 0.45;
  seatProp(dam1Fisher, 297.6, -30.0);
  colliders.push({ x: 297.6, z: -30.0, r: 0.65 });
  interactables.push({
    id: 'ferry_dam_1',
    x: 297.6,
    z: -30.0,
    radius: 3.8,
    label: 'Ferry Fisherman (Starbloom Dam)',
    actionHint: progress.ferryUnlockedRivers.includes('dam_1')
      ? 'Cross River (Unlocked)'
      : 'Pay 15 Shards to Ferry Across',
    kind: 'ferry',
    ferryRiverId: 'dam_1',
    ferryCost: 15,
    ferryDestX: 314.5,
    ferryDestZ: -34.0,
    dialogueSpeaker: 'Ferry Fisherman',
    dialogueAccent: 'cyan',
    dialogueLines: ['Strong currents below the timber dam! Hop aboard and I will pole you safely to the east bank.'],
  });

  // Road Encounter 2: Fallen Wizard between Dams
  const fallenWiz = createElderNpc(textures);
  tagNpcSlot(fallenWiz, 'village_wizard');
  seatProp(fallenWiz, 325, -40);
  colliders.push({ x: 325, z: -40, r: 0.65 });
  interactables.push({
    id: 'fallen_wizard_npc',
    x: 325,
    z: -40,
    radius: 3.5,
    label: 'Marrowen (Fallen Wizard)',
    actionHint: 'Speak to Fallen Wizard (+Potion)',
    kind: 'npc',
    dialogueSpeaker: 'Fallen Wizard Marrowen',
    dialogueAccent: 'violet',
    dialogueLines: [
      'My robes burned on the Volcano slopes... Remember my warning: her Braziers feed the patrol alarm.',
      'Strike those blazing braziers with the Ice Staff to shroud the courtyard in frost and slip past her guards!',
    ],
  });

  // Duskwood Crossing (342, -48)
  const dwX = 342;
  const dwZ = -48;
  const dwCot1 = createVillageCottage(textures, true);
  dwCot1.rotation.y = -0.3;
  seatProp(dwCot1, dwX - 6.8, dwZ - 5.0);
  colliders.push({ x: dwX - 6.8, z: dwZ - 5.0, r: 3.0 });
  const dwCot2 = createVillageCottage(textures, true);
  dwCot2.rotation.y = 0.4;
  seatProp(dwCot2, dwX + 6.5, dwZ - 4.4);
  colliders.push({ x: dwX + 6.5, z: dwZ - 4.4, r: 3.0 });
  const dwCamp = createCampfire(textures);
  seatProp(dwCamp.root, dwX, dwZ);
  campfires.push(dwCamp);

  const dwHead = createElderNpc(textures);
  tagNpcSlot(dwHead, 'village_head');
  seatProp(dwHead, dwX, dwZ + 4.4);
  colliders.push({ x: dwX, z: dwZ + 4.4, r: 0.65 });
  interactables.push(
    {
      id: 'village_head_duskwood',
      x: dwX,
      z: dwZ + 4.4,
      radius: 3.4,
      label: 'Evelyn (Duskwood Elder)',
      actionHint: 'Speak to Duskwood Elder',
      kind: 'npc',
      dialogueSpeaker: 'Elder Evelyn',
      dialogueAccent: 'violet',
      dialogueLines: [
        'We hear chains clanking atop the Volcano Citadel across the second river. Free our kin locked inside her iron cages!',
      ],
    },
    {
      id: 'duskwood_shop',
      x: dwX - 5.4,
      z: dwZ + 2.5,
      radius: 3.2,
      label: 'Duskwood Outfitter',
      actionHint: 'Buy Provisions (20 MS)',
      kind: 'shop',
      dialogueSpeaker: 'Duskwood Outfitter',
      dialogueAccent: 'amber',
      dialogueLines: ['Elixirs for the volcano climb — stock up before crossing the eastern dam!'],
    },
    {
      id: 'duskwood_inn',
      x: dwX + 5.6,
      z: dwZ + 2.4,
      radius: 3.2,
      label: 'Duskwood Lantern Inn',
      actionHint: 'Rest & Restore HP/Mana',
      kind: 'rest',
      dialogueSpeaker: 'Duskwood Innkeeper',
      dialogueAccent: 'amber',
      dialogueLines: ['Warm shelter beneath violet clouds. Rest until your wounds mend.'],
    },
  );

  // Dam 2 Ferry Pier & Boat (near x ~ 368, z ~ -38)
  const dam2Boat = buildBoatMesh(textures);
  seatProp(dam2Boat, 359.8, -37.2, 0, 0.28);
  const dam2Fisher = createTownsfolkNpc(textures, 'steward');
  tagNpcSlot(dam2Fisher, 'farmer');
  seatProp(dam2Fisher, 357.2, -35.8);
  colliders.push({ x: 357.2, z: -35.8, r: 0.65 });
  interactables.push({
    id: 'ferry_dam_2',
    x: 357.2,
    z: -35.8,
    radius: 3.8,
    label: 'Ferry Fisherman (Duskwood Dam)',
    actionHint: progress.ferryUnlockedRivers.includes('dam_2')
      ? 'Cross River (Unlocked)'
      : 'Pay 15 Shards to Ferry Across',
    kind: 'ferry',
    ferryRiverId: 'dam_2',
    ferryCost: 15,
    ferryDestX: 374.5,
    ferryDestZ: -40.5,
    dialogueSpeaker: 'Eastern Ferryman',
    dialogueAccent: 'cyan',
    dialogueLines: ['The Volcano Citadel looms just east of this bank. Say the word and I will ferry you across.'],
  });

  // Eastern Long Stretch Roamers
  enemySpawns.push(
    {
      id: 'long_stretch_orc_1',
      kind: 'orc_warrior',
      archetype: 'brute',
      x: 266,
      z: -24,
      hp: 175,
      damage: 19,
      speed: 3.1,
      aggroRange: 11,
      attackRange: 2.5,
    },
    {
      id: 'long_stretch_rock_golem',
      kind: 'rock_golem',
      archetype: 'brute',
      x: 318,
      z: -36,
      hp: 235,
      damage: 22,
      speed: 2.7,
      aggroRange: 11,
      attackRange: 2.7,
    },
    {
      id: 'long_stretch_orc_2',
      kind: 'orc_warrior',
      archetype: 'brute',
      x: 353,
      z: -42,
      hp: 195,
      damage: 21,
      speed: 3.2,
      aggroRange: 11,
      attackRange: 2.5,
    },
  );

  // =========================================================================
  // ADDITION #3: VOLCANO CITADEL & THE LAVA QUEEN (422, -44)
  // =========================================================================
  const vc = VOLCANO_CITADEL_CENTER;
  const basaltMat = new THREE.MeshStandardMaterial({
    color: 0x22161b,
    map: textures.weatheredStone,
    roughness: 0.9,
    flatShading: true,
  });
  const magmaGlowMat = new THREE.MeshStandardMaterial({
    color: 0xff5a1f,
    emissive: 0xe62b0e,
    emissiveIntensity: 1.95,
    flatShading: true,
  });

  // Citadel mountain core cliff cylinder + magma rim ring
  const coreHeight = vc.topY - 2.6;
  const coreCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(vc.innerR, vc.innerR + 1.1, coreHeight, 18),
    basaltMat,
  );
  coreCyl.userData.noGroundSeat = true;
  coreCyl.position.set(vc.x, 2.6 + coreHeight * 0.5, vc.z);
  coreCyl.castShadow = true;
  coreCyl.receiveShadow = true;
  group.add(coreCyl);

  const upperDeckCap = new THREE.Mesh(
    new THREE.CylinderGeometry(vc.innerR + 0.3, vc.innerR + 0.3, 0.45, 18),
    basaltMat,
  );
  upperDeckCap.userData.noGroundSeat = true;
  upperDeckCap.position.set(vc.x, vc.topY - 0.22, vc.z);
  upperDeckCap.receiveShadow = true;
  group.add(upperDeckCap);

  const lavaRing = new THREE.Mesh(new THREE.TorusGeometry(vc.innerR + 1.25, 0.52, 6, 28), magmaGlowMat);
  lavaRing.rotation.x = Math.PI / 2;
  lavaRing.userData.noGroundSeat = true;
  lavaRing.position.set(vc.x, 3.05, vc.z);
  group.add(lavaRing);

  // Walkable physical spiral staircase matching getVolcanoSpiralStairHeightAt(x, z)
  const stairGroup = new THREE.Group();
  stairGroup.userData.noGroundSeat = true;
  const stepCount = 56;
  const rMid = (vc.innerR + vc.outerR) * 0.5;
  const stepWidth = vc.outerR - vc.innerR + 0.55;
  for (let i = 0; i <= stepCount; i++) {
    const t = i / stepCount;
    const cwAngle = t * Math.PI * 1.85;
    const rawAng = Math.PI - cwAngle;
    const sx = vc.x + Math.cos(rawAng) * rMid;
    const sz = vc.z + Math.sin(rawAng) * rMid;
    const sy = THREE.MathUtils.lerp(vc.baseY, vc.topY, t);
    const step = new THREE.Mesh(new THREE.BoxGeometry(stepWidth, 0.48, 1.55), basaltMat);
    step.position.set(sx, sy - 0.24, sz);
    step.rotation.y = -rawAng;
    step.receiveShadow = true;
    step.castShadow = true;
    stairGroup.add(step);

    if (i % 7 === 0) {
      const torch = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.6, 5), basaltMat);
      const outerR = vc.outerR - 0.35;
      torch.position.set(vc.x + Math.cos(rawAng) * outerR, sy + 0.8, vc.z + Math.sin(rawAng) * outerR);
      const ember = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), magmaGlowMat);
      ember.position.set(torch.position.x, sy + 1.75, torch.position.z);
      stairGroup.add(torch, ember);
    }
  }
  group.add(stairGroup);

  // Gothic Throne on upper Volcano Citadel courtyard
  const throne = createForgottenThrone(textures);
  throne.rotation.y = -Math.PI * 0.5;
  seatProp(throne, vc.x + 8.6, vc.z, 0, vc.topY);
  colliders.push({ x: vc.x + 8.6, z: vc.z, r: 1.4 });

  // Molten Aura Shield Sphere around Lava Queen
  const lavaQueenAuraShield = new THREE.Mesh(
    new THREE.SphereGeometry(2.35, 16, 12),
    new THREE.MeshStandardMaterial({
      color: 0xff6e24,
      emissive: 0xff3510,
      emissiveIntensity: 1.7,
      transparent: true,
      opacity: 0.34,
      wireframe: false,
      depthWrite: false,
    }),
  );
  lavaQueenAuraShield.userData.noGroundSeat = true;
  lavaQueenAuraShield.position.set(vc.x + 6.2, vc.topY + 1.85, vc.z);
  lavaQueenAuraShield.visible = !progress.defeatedLavaQueen;
  group.add(lavaQueenAuraShield);

  // 4 Pleading Slaves at the Volcano Approach Plaza (386, -44)
  for (let i = 0; i < 4; i++) {
    const slv = createTownsfolkNpc(textures, i % 2 === 0 ? 'reeve' : 'craftswoman');
    slv.rotation.y = -Math.PI * 0.45 + (i - 1.5) * 0.15;
    seatProp(slv, 385.5 + (i % 2) * 1.8, -46.4 + i * 1.6);
  }
  interactables.push({
    id: 'volcano_slaves_approach',
    x: 386,
    z: -44,
    radius: 4.0,
    label: 'Fleeing Volcano Slaves',
    actionHint: 'Hear Their Plea (Quest)',
    kind: 'npc',
    dialogueSpeaker: 'Escaped Prisoners',
    dialogueAccent: 'crimson',
    dialogueLines: [
      'Please, hero! More of our villagers remain locked inside iron cages along the Volcano Citadel!',
      'Douse her glowing Volcano Braziers with frost to blind the patrol, free our kin, and shatter the Lava Queen’s flame shield!',
    ],
  });

  // 4 Volcano Braziers (2 lower, 2 upper courtyard)
  const brazierCoords: [string, number, number, number][] = [
    ['volcano_brazier_1', 403.5, groundAt(403.5, -39.5), -39.5],
    ['volcano_brazier_2', 404.5, groundAt(404.5, -49.5), -49.5],
    ['volcano_brazier_3', vc.x - 6.8, vc.topY, vc.z - 5.2],
    ['volcano_brazier_4', vc.x + 2.4, vc.topY, vc.z + 6.4],
  ];
  const volcanoBraziers: VolcanoBrazierProp[] = [];
  for (const [bid, bx, by, bz] of brazierCoords) {
    const vb = buildVolcanoBrazierProp(textures, bid, bx, by, bz, progress.cooledBraziers.includes(bid));
    group.add(vb.group);
    volcanoBraziers.push(vb);
    colliders.push({ x: bx, z: bz, r: 0.75 });
  }

  // 2 Prison Cages
  const cage1Y = groundAt(400, -53);
  const cage2Y = vc.topY;
  const cage1 = buildPrisonerCageMesh(textures, 'cage_lower', 400, cage1Y, -53, progress.unlockedCages.includes('cage_lower'));
  const cage2 = buildPrisonerCageMesh(textures, 'cage_citadel', vc.x - 4.2, cage2Y, vc.z + 5.8, progress.unlockedCages.includes('cage_citadel'));
  group.add(cage1.group, cage2.group);
  const volcanoCages: VolcanoCageProp[] = [cage1, cage2];
  interactables.push(
    {
      id: 'volcano_cage_1',
      x: 400,
      z: -53,
      radius: 3.4,
      label: 'Lower Prison Cage',
      actionHint: cage1.unlocked ? 'Prisoners Freed' : 'Unlock Prison Cage',
      kind: 'cage',
      cageId: 'cage_lower',
      yOverride: cage1Y,
      dialogueSpeaker: 'Imprisoned Villager',
      dialogueAccent: 'amber',
      dialogueLines: ['Thank the Moon! We will flee straight back down to Duskwood Crossing!'],
    },
    {
      id: 'volcano_cage_2',
      x: vc.x - 4.2,
      z: vc.z + 5.8,
      radius: 3.4,
      label: 'Citadel Courtyard Cage',
      actionHint: cage2.unlocked ? 'Prisoners Freed' : 'Unlock Citadel Cage',
      kind: 'cage',
      cageId: 'cage_citadel',
      yOverride: cage2Y,
      dialogueSpeaker: 'Citadel Captive',
      dialogueAccent: 'amber',
      dialogueLines: ['You reached the summit! Break the Lava Queen’s flame shield with frost!'],
    },
  );

  // Volcano Patrols, Dormant Magma Golems & Boss Lava Queen
  enemySpawns.push(
    {
      id: 'volcano_flame_skel_1',
      kind: 'flame_skeleton',
      archetype: 'swarmer',
      x: 401,
      z: -41,
      hp: 195,
      damage: 20,
      speed: 3.3,
      aggroRange: 9.5,
      attackRange: 2.3,
    },
    {
      id: 'volcano_flame_leader_1',
      kind: 'flame_skeleton_leader',
      archetype: 'brute',
      x: 404,
      z: -46.5,
      hp: 260,
      damage: 25,
      speed: 3.2,
      aggroRange: 9.5,
      attackRange: 2.6,
    },
    {
      id: 'volcano_corrupted_armor_1',
      kind: 'corrupted_armor_guard',
      archetype: 'shield_guard',
      x: 396,
      z: -48,
      hp: 245,
      damage: 23,
      speed: 3.0,
      aggroRange: 9.5,
      attackRange: 2.5,
    },
    {
      id: 'volcano_summit_skel',
      kind: 'flame_skeleton',
      archetype: 'swarmer',
      x: vc.x - 3.5,
      z: vc.z - 4.5,
      yOverride: vc.topY,
      hp: 210,
      damage: 22,
      speed: 3.3,
      aggroRange: 9.0,
      attackRange: 2.4,
    },
    {
      id: 'volcano_summit_leader',
      kind: 'flame_skeleton_leader',
      archetype: 'brute',
      x: vc.x + 1.5,
      z: vc.z + 3.5,
      yOverride: vc.topY,
      hp: 275,
      damage: 26,
      speed: 3.2,
      aggroRange: 9.0,
      attackRange: 2.6,
    },
    {
      id: 'volcano_magma_golem_gate',
      kind: 'magma_golem',
      archetype: 'brute',
      x: 396,
      z: -34,
      hp: 340,
      damage: 30,
      speed: 2.9,
      aggroRange: 14,
      attackRange: 3.0,
      isMiniBoss: true,
      dormant: true,
      bossName: 'Magma Golem',
      bossSubtitle: 'Awakened by Citadel Alarm',
    },
    {
      id: 'volcano_magma_golem_summit',
      kind: 'magma_golem',
      archetype: 'brute',
      x: vc.x - 1.5,
      z: vc.z - 6.8,
      yOverride: vc.topY,
      hp: 355,
      damage: 32,
      speed: 2.9,
      aggroRange: 14,
      attackRange: 3.0,
      isMiniBoss: true,
      dormant: true,
      bossName: 'Molten Sentinel',
      bossSubtitle: 'Citadel Alarm Golem',
    },
    {
      id: 'boss_lava_queen',
      kind: 'lava_queen',
      archetype: 'boss',
      x: vc.x + 6.2,
      z: vc.z,
      yOverride: vc.topY,
      hp: 690,
      damage: 31,
      speed: 3.5,
      aggroRange: 11.5,
      attackRange: 9.5,
      isBoss: true,
      bossName: 'The Lava Queen',
      bossSubtitle: 'Sovereign of the Volcano Citadel',
      cutsceneLines: [
        'Heat warps the gothic throne room as the Lava Queen rises above a ring of living magma.',
        'Her Flame Aura burns fiercely — cool and shatter her molten ward with the Ice Staff of Winter!',
      ],
      rareOreDrop: { ember_ore: 4, void_crystal: 2 },
    },
  );

  // =========================================================================
  // ADDITION #4: MOONLIT REALMS & FORGOTTEN HALLS (North of Volcano Citadel)
  // =========================================================================
  const animatedWaterfalls: THREE.Mesh[] = [];

  // 4A. Luminous Blue Waterfall Cliff at (402, -166)
  const wfX = 402;
  const wfZ = -166;
  const wfCliff = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 7.8, 17, 7), basaltMat);
  wfCliff.position.set(0, 8.5, -2.5);
  const wfMat = new THREE.MeshStandardMaterial({
    color: 0x52e8ff,
    emissive: 0x1ea8ff,
    emissiveIntensity: 1.55,
    transparent: true,
    opacity: 0.78,
    roughness: 0.15,
    side: THREE.DoubleSide,
  });
  const wfRibbon1 = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 16.2, 2, 8), wfMat);
  wfRibbon1.position.set(0, 8.2, 2.35);
  wfRibbon1.userData.baseY = 8.2;
  wfRibbon1.userData.phase = 0;
  const wfRibbon2 = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 15.6, 2, 8), wfMat);
  wfRibbon2.position.set(0.3, 8.0, 2.65);
  wfRibbon2.userData.baseY = 8.0;
  wfRibbon2.userData.phase = 1.7;
  const wfPool = new THREE.Mesh(
    new THREE.CylinderGeometry(6.8, 7.2, 0.2, 16),
    new THREE.MeshStandardMaterial({
      color: 0x24b4ff,
      emissive: 0x1277cc,
      emissiveIntensity: 1.25,
      transparent: true,
      opacity: 0.74,
    }),
  );
  wfPool.position.set(0, 0.12, 4.2);
  const wfGroup = new THREE.Group();
  wfGroup.add(wfCliff, wfRibbon1, wfRibbon2, wfPool);
  seatProp(wfGroup, wfX, wfZ);
  animatedWaterfalls.push(wfRibbon1, wfRibbon2);
  colliders.push({ x: wfX, z: wfZ - 2.2, r: 5.5 });

  // 4B. Secluded Riverside Timber Cabin (396, -176)
  const cabin = createVillageCottage(textures, true);
  cabin.rotation.y = 0.55;
  seatProp(cabin, 395, -177);
  colliders.push({ x: 395, z: -177, r: 3.0 });
  const cabinLantern = createAmberLanternPost();
  seatProp(cabinLantern, 398.5, -173.5);
  interactables.push({
    id: 'riverside_cabin_rest',
    x: 398.5,
    z: -173.5,
    radius: 3.4,
    label: 'Riverside Falls Cabin',
    actionHint: 'Rest by the Waterfall',
    kind: 'rest',
    dialogueSpeaker: 'Riverside Cabin',
    dialogueAccent: 'cyan',
    dialogueLines: ['The roar of luminous blue water echoes softly outside while your wounds mend.'],
  });

  // 4C. Lantern-Lit Misty Stone Archway (416, -188)
  const mistyArch = createRuinedArch(textures, 2.3, 0x6c42c2);
  mistyArch.rotation.y = -0.35;
  seatProp(mistyArch, 416, -188);
  const archLanternL = createAmberLanternPost();
  seatProp(archLanternL, 413, -186);
  const archLanternR = createAmberLanternPost();
  seatProp(archLanternR, 419, -190);

  // 4D. Candle-Lit Gothic Grand Hall Castle (426, -222)
  const hallX = 426;
  const hallZ = -222;
  const hallStoneMat = new THREE.MeshStandardMaterial({
    color: 0x262138,
    map: textures.weatheredStone,
    roughness: 0.78,
    flatShading: true,
  });
  const hallGroup = new THREE.Group();
  const hallFloor = new THREE.Mesh(new THREE.BoxGeometry(22, 0.4, 24), hallStoneMat);
  hallFloor.position.y = 0.2;
  hallFloor.receiveShadow = true;
  hallGroup.add(hallFloor);

  // 8 Gothic Pillars + Overhead Arches
  for (let row = 0; row < 4; row++) {
    const rz = -9 + row * 6;
    for (const side of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 11.5, 6), hallStoneMat);
      col.position.set(side * 8.2, 5.8, rz);
      col.castShadow = true;
      hallGroup.add(col);
      colliders.push({ x: hallX + side * 8.2, z: hallZ + rz, r: 0.9 });
    }
    const vaultArch = createRuinedArch(textures, 3.6, 0x5c3b9c);
    vaultArch.position.set(0, 0.3, rz);
    hallGroup.add(vaultArch);
  }

  // Flickering warm golden candles + low atmospheric floor mist
  const candleWaxMat = new THREE.MeshStandardMaterial({ color: 0xe6dac3, roughness: 0.75 });
  const candleFlameMat = new THREE.MeshStandardMaterial({
    color: 0xffc85c,
    emissive: 0xff922b,
    emissiveIntensity: 2.3,
  });
  for (let i = 0; i < 10; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const cz = -8 + Math.floor(i / 2) * 4;
    const stand = new THREE.Group();
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.85, 5), candleWaxMat);
    stick.position.y = 0.42;
    const cFlame = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), candleFlameMat);
    cFlame.position.y = 0.94;
    stand.add(stick, cFlame);
    if (i % 3 === 0) {
      const cl = new THREE.PointLight(0xffaa44, 2.0, 12);
      cl.position.y = 1.3;
      stand.add(cl);
    }
    stand.position.set(side * 5.2, 0.4, cz);
    hallGroup.add(stand);
  }

  // Glowing Indigo/Violet Mist Carpets
  const mistMat = new THREE.MeshBasicMaterial({
    color: 0x563b9c,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  for (let m = 0; m < 3; m++) {
    const mist = new THREE.Mesh(new THREE.CylinderGeometry(7.2 - m, 7.6 - m, 0.12, 14), mistMat);
    mist.position.set(0, 0.46 + m * 0.14, -4 + m * 4);
    hallGroup.add(mist);
  }
  seatProp(hallGroup, hallX, hallZ);

  // Dimensional Fracture Lore Relics inside the Forgotten Halls
  const loreCoords: [string, number, number, string, string[]][] = [
    [
      'lore_relic_fracture_1',
      hallX - 4.2,
      hallZ - 2.5,
      'Tablet of the First Dream',
      [
        'Ancient runes describe how the Sun and Moon tore open a sleeping rift between the cosmic oceans.',
        'Forgotten kings built these halls to anchor memories that refused to dissolve into the void.',
      ],
    ],
    [
      'lore_relic_fracture_2',
      hallX + 4.2,
      hallZ - 6.5,
      'Chronicle of the Fracture',
      [
        'Beneath the candlelit arches, echoes of the Frost Tomb and Volcano Citadel converge inside one fractured dream.',
        'Only those who bear both Frost and Ember understand why Gridd still dreams.',
      ],
    ],
  ];
  for (const [rid, rx, rz, title, lines] of loreCoords) {
    const b = createBrazier(rid, true);
    seatProp(b.root, rx, rz);
    braziers.push(b);
    interactables.push({
      id: rid,
      x: rx,
      z: rz,
      radius: 3.3,
      label: title,
      actionHint: 'Read Dimensional Lore',
      kind: 'lore_relic',
      relicId: rid,
      dialogueSpeaker: title,
      dialogueAccent: 'violet',
      dialogueLines: lines,
    });
  }

  // Forgotten Halls ghostly guardians
  enemySpawns.push(
    {
      id: 'forgotten_halls_wraith_1',
      kind: 'mist_wraith',
      archetype: 'caster',
      x: hallX - 3.5,
      z: hallZ + 4,
      hp: 205,
      damage: 21,
      speed: 3.6,
      aggroRange: 12,
      attackRange: 6.5,
    },
    {
      id: 'forgotten_halls_knight_1',
      kind: 'void_knight',
      archetype: 'shield_guard',
      x: hallX + 3.5,
      z: hallZ - 3.5,
      hp: 250,
      damage: 24,
      speed: 3.3,
      aggroRange: 12,
      attackRange: 2.6,
    },
  );

  // Road guideposts connecting Additions 1–4
  const guide1 = createRoadSignpost(textures, 0xffa042);
  seatProp(guide1, 246, -15);
  const guide2 = createRoadSignpost(textures, 0x80d8ff);
  seatProp(guide2, 412, -162);

  return {
    animatedWaterfalls,
    volcanoBraziers,
    volcanoCages,
    tombSealingPillars,
    heartOfWinterPedestal: {
      group: pedGroup,
      gem: heartGem,
      x: pedX,
      z: pedZ,
    },
    lavaQueenAuraShield,
  };
}
