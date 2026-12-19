import * as THREE from 'three';
import {
  createAmberLanternPost,
  createElderNpc,
  createFloatingStaircase,
  createForgottenThrone,
} from './models';
import {
  createCampfire,
  createMossyBoulder,
  createRoadSignpost,
  createRuinedArch,
  type CampfireRig,
} from './environment';
import { getContinentHeight } from './openWorld';
import type { NpcAnimRig } from './characterSystem';
import type { NpcSlot } from './npcAssets';
import type { TexturePack } from './textures';
import type { SavedProgress } from './types';
import type {
  ColliderCircle,
  EnemySpawnSpec,
  InteractablePoint,
} from './worldBuilder';

function tagNpcSlot(obj: THREE.Object3D, slot: NpcSlot): void {
  const rig = obj.userData?.npcAnimRig as NpcAnimRig | undefined;
  if (rig) rig.npcSlot = slot;
}

export interface FrontierExpansionInput {
  group: THREE.Group;
  textures: TexturePack;
  progress: SavedProgress;
  colliders: ColliderCircle[];
  interactables: InteractablePoint[];
  enemySpawns: EnemySpawnSpec[];
  campfires: CampfireRig[];
}

export interface FrontierExpansionOutput {
  animatedWaterfalls: THREE.Mesh[];
  sporeMeshes: Map<string, THREE.Object3D>;
  tearMeshes: Map<string, THREE.Mesh>;
  peaceBringerAltarGroup: THREE.Group;
  peaceBringerSealRing: THREE.Mesh;
  peaceBringerStaffReplica: THREE.Group;
  cinderCoreShield: THREE.Mesh;
  astralBarrierShield: THREE.Mesh;
  floatingShrines: { obj: THREE.Object3D; baseY: number; phase: number }[];
  geyserPlumes: { obj: THREE.Mesh; baseY: number; phase: number }[];
}

/**
 * Builds the 100km Frontier Expansion beyond the Forgotten Halls (x = 426 → 1326, z ≈ -222).
 * Every landmark/prop is added directly to the root scene group with `noGroundSeat` / exact height
 * grounding so the existing distance-culling loop keeps draw calls ultra-low on mobile & Itel P70.
 */
export function buildFrontierExpansion(input: FrontierExpansionInput): FrontierExpansionOutput {
  const { group, textures, progress, colliders, interactables, enemySpawns, campfires } = input;
  const groundAt = (x: number, z: number) => getContinentHeight(x, z);

  const animatedWaterfalls: THREE.Mesh[] = [];
  const sporeMeshes = new Map<string, THREE.Object3D>();
  const tearMeshes = new Map<string, THREE.Mesh>();
  const floatingShrines: { obj: THREE.Object3D; baseY: number; phase: number }[] = [];
  const geyserPlumes: { obj: THREE.Mesh; baseY: number; phase: number }[] = [];

  const seatProp = (obj: THREE.Object3D, x: number, z: number, yOffset = 0) => {
    obj.userData.noGroundSeat = true;
    obj.userData.allowPropCull = true;
    obj.position.set(x, groundAt(x, z) + yOffset, z);
    group.add(obj);
  };

  // Shared materials across frontier landmarks (low texture & memory footprint)
  const swampStoneMat = new THREE.MeshStandardMaterial({
    color: 0x354d47,
    map: textures.weatheredStone,
    roughness: 0.9,
    flatShading: true,
  });
  const boneStoneMat = new THREE.MeshStandardMaterial({
    color: 0xd0ccd8,
    map: textures.weatheredStone,
    roughness: 0.84,
    flatShading: true,
  });
  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 0x1e1824,
    map: textures.weatheredStone,
    roughness: 0.42,
    metalness: 0.35,
    flatShading: true,
  });
  const marbleMat = new THREE.MeshStandardMaterial({
    color: 0xe6eaf5,
    map: textures.weatheredStone,
    roughness: 0.32,
    metalness: 0.14,
    flatShading: true,
  });
  const astralStoneMat = new THREE.MeshStandardMaterial({
    color: 0x4b3575,
    map: textures.weatheredStone,
    roughness: 0.65,
    metalness: 0.25,
    flatShading: true,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xffd27a,
    emissive: 0xb87a1c,
    emissiveIntensity: 0.65,
    roughness: 0.28,
    metalness: 0.88,
  });

  // Helper to place a glowing Dimensional Tear portal-scar
  const addDimensionalTear = (id: string, x: number, z: number, label: string, colorHex: number) => {
    const mended = progress.mendedDimensionalTears.includes(id);
    const tear = new THREE.Mesh(
      new THREE.TorusGeometry(1.55, 0.22, 8, 20),
      new THREE.MeshBasicMaterial({
        color: mended ? 0x62f2ff : colorHex,
        transparent: true,
        opacity: mended ? 0.35 : 0.88,
      }),
    );
    tear.scale.set(0.68, 1.45, 0.8);
    seatProp(tear, x, z, 2.55);
    tearMeshes.set(id, tear);
    interactables.push({
      id,
      x,
      z,
      radius: 3.6,
      label,
      actionHint: mended ? 'Tear Mended' : progress.hasPeaceBringer ? 'Mend Tear (Peace Bringer)' : 'Inspect Dimensional Tear',
      kind: 'dimensional_tear',
      tearId: id,
      dialogueSpeaker: label,
      dialogueAccent: 'violet',
      dialogueLines: [
        'A jagged seam hangs open between waking and dreaming, humming with echoes of the Forgotten Halls.',
        'Wield Peace Bringer from the Temple of the First Dream to mend it permanently.',
      ],
    });
  };

  // Frontier departure signpost east of Forgotten Halls (0 km -> 100 km!)
  const gateArch = createRuinedArch(textures, 2.8, 0x56f0d8);
  gateArch.rotation.y = Math.PI / 2;
  seatProp(gateArch, 444, -222);
  const signStart = createRoadSignpost(textures, 0x52f0ff);
  seatProp(signStart, 448, -217);

  // =========================================================================
  // 1. THE SUNKEN MIST GROVE (14 km · x ≈ 552, z ≈ -214) — Earn: mist_rod.glb
  // =========================================================================
  const groveX = 552;
  const groveZ = -214;

  // Floating mossy stone shrines around the swamp clearing
  const shrineCoords: [number, number][] = [
    [518, -206],
    [544, -234],
    [574, -228],
    [582, -200],
  ];
  shrineCoords.forEach(([sx, sz], idx) => {
    const sg = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.8, 1.35, 6), swampStoneMat);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.3, 1.1, 6), swampStoneMat);
    cap.position.y = 1.25;
    const rune = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42, 0),
      new THREE.MeshBasicMaterial({ color: 0x4ef0c8 }),
    );
    rune.position.y = 0.0;
    const lamp = new THREE.PointLight(0x46f0c8, 1.5, 11);
    lamp.position.y = 0.6;
    sg.add(base, cap, rune, lamp);
    const baseY = groundAt(sx, sz) + 2.85;
    sg.userData.noGroundSeat = true;
    sg.userData.allowPropCull = true;
    sg.position.set(sx, baseY, sz);
    group.add(sg);
    floatingShrines.push({ obj: sg, baseY, phase: idx * 1.4 });
  });

  // Hermit of the Hollow (blind swamp wizard guarding the first tear)
  const hermitX = 516;
  const hermitZ = -217;
  const hermit = createElderNpc(textures);
  tagNpcSlot(hermit, 'village_wizard');
  hermit.rotation.y = Math.PI * 0.4;
  seatProp(hermit, hermitX, hermitZ);
  colliders.push({ x: hermitX, z: hermitZ, r: 0.75 });
  const hermitCamp = createCampfire(textures, 0.5);
  seatProp(hermitCamp.root, hermitX + 2.4, hermitZ + 1.8);
  campfires.push(hermitCamp);
  const hermitLantern = createAmberLanternPost();
  seatProp(hermitLantern, hermitX - 2.2, hermitZ - 1.5);

  interactables.push({
    id: 'frontier_hermit_hollow',
    x: hermitX,
    z: hermitZ,
    radius: 4.0,
    label: 'Hermit of the Hollow',
    actionHint: progress.hasMistRod ? 'Speak with the Hermit' : 'Claim Trial / Deliver Echoing Spores',
    kind: 'frontier_hermit',
    dialogueSpeaker: 'Hermit of the Hollow',
    dialogueAccent: 'cyan',
    dialogueLines: [
      '“Ah... I hear the footsteps of one who saw the fracturing arches in the Grand Hall.”',
      '“The first dimensional tear bleeds toxic mist through this grove. Bring me three Echoing Spores guarded by bats and corrupted scouts.”',
    ],
  });

  // First Dimensional Tear behind the swamp crossing
  addDimensionalTear('tear_sunken_grove', 572, -214, 'First Dimensional Tear', 0x3ef0c8);

  // 3 Echoing Spores guarded by bat swarms & corrupted scouts
  const sporeSpecs: [string, number, number, string][] = [
    ['spore_mist_north', 536, -242, 'Echoing Spore (North Mire)'],
    ['spore_mist_south', 554, -184, 'Echoing Spore (Sunken Basin)'],
    ['spore_mist_east', 586, -216, 'Echoing Spore (Hollow Shrine)'],
  ];
  sporeSpecs.forEach(([sid, sx, sz, title]) => {
    const collected = progress.echoingSporesCollected.includes(sid);
    const sg = new THREE.Group();
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.22, 0.85, 6),
      new THREE.MeshStandardMaterial({ color: 0xb6e8dc, roughness: 0.7 }),
    );
    stem.position.y = 0.42;
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({
        color: 0x3ef0c8,
        emissive: 0x18b594,
        emissiveIntensity: 1.5,
        roughness: 0.3,
      }),
    );
    cap.position.y = 0.72;
    const light = new THREE.PointLight(0x3ef0c8, 1.8, 9);
    light.position.y = 1.1;
    sg.add(stem, cap, light);
    sg.visible = !collected;
    seatProp(sg, sx, sz);
    sporeMeshes.set(sid, sg);

    interactables.push({
      id: sid,
      x: sx,
      z: sz,
      radius: 3.4,
      label: title,
      actionHint: collected ? 'Collected' : 'Gather Echoing Spore',
      kind: 'frontier_spore',
      sporeId: sid,
    });

    // Bat swarm & corrupted scout guarding each spore
    enemySpawns.push(
      {
        id: `${sid}_bat`,
        kind: 'giant_bat',
        archetype: 'swarmer',
        x: sx + 2.2,
        z: sz + 1.5,
        hp: 165,
        damage: 18,
        speed: 4.5,
        aggroRange: 13,
        attackRange: 2.3,
      },
      {
        id: `${sid}_scout`,
        kind: 'drowned_skeleton',
        archetype: 'shield_guard',
        x: sx - 2.6,
        z: sz - 1.2,
        hp: 215,
        damage: 21,
        speed: 3.3,
        aggroRange: 12,
        attackRange: 2.4,
      },
    );
  });

  // Extra grove scouts & swamp mist wraith
  enemySpawns.push({
    id: 'grove_mist_wraith',
    kind: 'mist_wraith',
    archetype: 'caster',
    x: groveX + 18,
    z: groveZ + 8,
    hp: 235,
    damage: 22,
    speed: 3.7,
    aggroRange: 13,
    attackRange: 7.5,
  });

  // Subtle lanterns along the road to Milestone 2
  [605, 642, 678].forEach((lx, i) => {
    const post = createAmberLanternPost();
    seatProp(post, lx, -220 - i * 4);
  });

  // =========================================================================
  // 2. WHISPERING CRYPTS & SHADOW HOLLOW (34 km · x ≈ 732, z ≈ -236) — Earn: soul_dagger.glb
  // =========================================================================
  const cryptX = 732;
  const cryptZ = -236;

  // Bone-white catacomb archway avenue & ruined columns
  for (let i = 0; i < 4; i++) {
    const ax = 696 + i * 20;
    const az = -234 + (i % 2 === 0 ? 2 : -2);
    const arch = createRuinedArch(textures, 2.8, 0xa892ff);
    arch.rotation.y = Math.PI / 2;
    seatProp(arch, ax, az);
    for (const side of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.62, 6.2, 6), boneStoneMat);
      col.position.set(0, 3.1, 0);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.42, 1.35), boneStoneMat);
      cap.position.set(0, 6.25, 0);
      const cg = new THREE.Group();
      cg.add(col, cap);
      seatProp(cg, ax + 5, az + side * 9.5);
      colliders.push({ x: ax + 5, z: az + side * 9.5, r: 0.72 });
    }
  }
  const cryptGuide = createRoadSignpost(textures, 0xb896ff);
  seatProp(cryptGuide, 686, -229);

  // Hollowed Order faction guards + Boss: Crypt Warden
  enemySpawns.push(
    {
      id: 'crypt_order_guard_1',
      kind: 'corrupted_armor_guard',
      archetype: 'shield_guard',
      x: cryptX - 18,
      z: cryptZ + 5,
      hp: 270,
      damage: 25,
      speed: 3.3,
      aggroRange: 13,
      attackRange: 2.5,
    },
    {
      id: 'crypt_order_leader_1',
      kind: 'flame_skeleton_leader',
      archetype: 'brute',
      x: cryptX - 10,
      z: cryptZ - 6,
      hp: 295,
      damage: 27,
      speed: 3.5,
      aggroRange: 13,
      attackRange: 2.6,
    },
    {
      id: 'boss_crypt_warden',
      kind: 'crypt_warden',
      archetype: 'boss',
      x: cryptX + 12,
      z: cryptZ,
      hp: 760,
      damage: 30,
      speed: 4.3,
      aggroRange: 16,
      attackRange: 2.9,
      isBoss: true,
      bossName: 'The Crypt Warden',
      bossSubtitle: 'Teleporting Reaper of the Hollowed Order',
      cutsceneLines: [
        'Pale bone-dust spirals around the moonlit arches as the Crypt Warden steps from between the catacomb pillars.',
        'He blinks behind careless blades—watch the violet flash before striking back to claim the Soul Dagger!',
      ],
      gearDropId: 'soul_dagger_gear',
      rareOreDrop: { void_crystal: 2, moonstone: 2 },
    },
  );

  // Road markers to Obsidian Caldera
  [796, 834, 868].forEach((lx, i) => {
    const b = createMossyBoulder(textures, 1.35, 0x3b2c32);
    seatProp(b, lx, -214 - i * 4);
  });

  // =========================================================================
  // 3. OBSIDIAN CALDERA & ASH WASTES (56 km · x ≈ 930, z ≈ -208) — Earn: magma_mage_blade.glb
  // =========================================================================
  const calX = 930;
  const calZ = -208;

  // Ring of obsidian fissures & erupting volcanic geysers around the ruined forge arena
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const gx = calX + Math.cos(ang) * 19;
    const gz = calZ + Math.sin(ang) * 19;
    const vent = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.2, 1.6, 7), obsidianMat);
    seatProp(vent, gx, gz, 0.7);
    const plume = new THREE.Mesh(
      new THREE.ConeGeometry(0.95, 4.6, 6),
      new THREE.MeshBasicMaterial({
        color: 0xff6222,
        transparent: true,
        opacity: 0.72,
      }),
    );
    const baseY = groundAt(gx, gz) + 2.4;
    plume.userData.noGroundSeat = true;
    plume.userData.allowPropCull = true;
    plume.position.set(gx, baseY, gz);
    group.add(plume);
    geyserPlumes.push({ obj: plume, baseY, phase: i * 1.1 });
  }

  // Ruined Forge Temple Arch
  const forgeArch = createRuinedArch(textures, 3.6, 0xff5a22);
  forgeArch.rotation.y = Math.PI / 2;
  seatProp(forgeArch, calX - 18, calZ);
  const forgeAnvil = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.1, 1.4), obsidianMat);
  seatProp(forgeAnvil, calX + 16, calZ - 11, 0.55);
  const calderaLight = new THREE.PointLight(0xff5222, 3.2, 24);
  calderaLight.position.set(calX, groundAt(calX, calZ) + 4.8, calZ);
  calderaLight.userData.noGroundSeat = true;
  group.add(calderaLight);

  // Two-Phase Molten Core Shield for Cinder Colossus
  const cinderCoreShield = new THREE.Mesh(
    new THREE.IcosahedronGeometry(2.75, 1),
    new THREE.MeshBasicMaterial({
      color: 0xff5b22,
      transparent: true,
      opacity: 0.34,
      wireframe: true,
    }),
  );
  cinderCoreShield.visible = false;
  cinderCoreShield.userData.noGroundSeat = true;
  group.add(cinderCoreShield);

  enemySpawns.push(
    {
      id: 'caldera_magma_guard',
      kind: 'flame_skeleton',
      archetype: 'swarmer',
      x: calX - 14,
      z: calZ + 7,
      hp: 245,
      damage: 25,
      speed: 3.4,
      aggroRange: 13,
      attackRange: 2.3,
    },
    {
      id: 'boss_cinder_colossus',
      kind: 'cinder_colossus',
      archetype: 'boss',
      x: calX + 6,
      z: calZ,
      hp: 940,
      damage: 34,
      speed: 3.0,
      aggroRange: 17,
      attackRange: 3.4,
      isBoss: true,
      bossName: 'The Cinder Colossus',
      bossSubtitle: 'Ancient Construct of the Obsidian Caldera',
      cutsceneLines: [
        'Black sand fractures beneath a towering magma construct awakened by the volcano’s dying heat.',
        'Strike its blazing core with the Ice Staff of Winter across both phases to shatter it and claim the Magma Mage Blade!',
      ],
      gearDropId: 'magma_mage_blade_gear',
      rareOreDrop: { ember_ore: 4, void_crystal: 2 },
    },
  );

  // =========================================================================
  // 4. THE ASTRAL SPIRE & SKYWARD RUINS (78 km · x ≈ 1128, z ≈ -242) — Earn: celestial_blade.glb
  // =========================================================================
  const spireX = 1128;
  const spireZ = -242;
  const spireGroundY = groundAt(spireX, spireZ);

  // Churning magenta/violet cloud deck below floating islands
  const cloudDeck = new THREE.Mesh(
    new THREE.CylinderGeometry(52, 46, 1.2, 20),
    new THREE.MeshBasicMaterial({
      color: 0x5c249c,
      transparent: true,
      opacity: 0.44,
    }),
  );
  cloudDeck.position.set(spireX - 8, spireGroundY - 3.6, spireZ);
  cloudDeck.userData.noGroundSeat = true;
  cloudDeck.userData.allowPropCull = true;
  group.add(cloudDeck);

  // Floating decorative spire obelisks under the violet-magenta Milky Way sky
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const ox = spireX + Math.cos(ang) * 20;
    const oz = spireZ + Math.sin(ang) * 20;
    const ob = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.95, 7.2, 6), astralStoneMat);
    const tip = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.68, 0),
      new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xff62d8 : 0x6ef2ff }),
    );
    tip.position.y = 4.4;
    ob.add(shaft, tip);
    const by = groundAt(ox, oz) + 3.2;
    ob.userData.noGroundSeat = true;
    ob.userData.allowPropCull = true;
    ob.position.set(ox, by, oz);
    group.add(ob);
    floatingShrines.push({ obj: ob, baseY: by, phase: i * 0.95 + 3.0 });
  }

  // Grand Skyward Staircase flanking the arena entrance
  const spireStair = createFloatingStaircase(textures);
  spireStair.rotation.y = Math.PI / 2;
  seatProp(spireStair, 1078, -236, -0.5);

  const astralBarrierShield = new THREE.Mesh(
    new THREE.SphereGeometry(2.45, 14, 12),
    new THREE.MeshBasicMaterial({
      color: 0xff66e0,
      transparent: true,
      opacity: 0.28,
      wireframe: true,
    }),
  );
  astralBarrierShield.visible = false;
  astralBarrierShield.userData.noGroundSeat = true;
  group.add(astralBarrierShield);

  enemySpawns.push(
    {
      id: 'spire_void_scout',
      kind: 'void_knight',
      archetype: 'shield_guard',
      x: spireX - 10,
      z: spireZ + 6,
      hp: 290,
      damage: 27,
      speed: 3.5,
      aggroRange: 14,
      attackRange: 2.6,
    },
    {
      id: 'boss_astral_sentinel',
      kind: 'astral_sentinel',
      archetype: 'boss',
      x: spireX + 10,
      z: spireZ,
      hp: 1080,
      damage: 35,
      speed: 3.8,
      aggroRange: 17,
      attackRange: 10.5,
      isBoss: true,
      bossName: 'The Astral Sentinel',
      bossSubtitle: 'Guardian of the Skyward Seal',
      cutsceneLines: [
        'Violet starlight surges around the floating sanctuary as the Astral Sentinel raises a shimmering barrier.',
        'Parry its sweeping blows or shatter the shield with heavy strikes and mist magic to earn the Celestial Blade!',
      ],
      gearDropId: 'celestial_blade_gear',
      rareOreDrop: { moonstone: 3, void_crystal: 3 },
    },
  );

  // =========================================================================
  // 5. TEMPLE OF THE FIRST DREAM (100 km · x ≈ 1326, z ≈ -222) — Earn: Peace_Bringer.glb
  // =========================================================================
  const dreamX = 1326;
  const dreamZ = -222;

  // Marble & Obsidian Sanctuary Floor + Perimeter Pillars
  const templeGroup = new THREE.Group();
  const floorMain = new THREE.Mesh(new THREE.CylinderGeometry(26, 28, 0.7, 24), marbleMat);
  floorMain.position.y = 0.35;
  floorMain.receiveShadow = true;
  const innerInlay = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 0.76, 18), obsidianMat);
  innerInlay.position.y = 0.38;
  templeGroup.add(floorMain, innerInlay);

  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const px = Math.cos(ang) * 20;
    const pz = Math.sin(ang) * 20;
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 1.05, 13.5, 8),
      i % 2 === 0 ? marbleMat : obsidianMat,
    );
    pillar.position.set(px, 6.75, pz);
    pillar.castShadow = true;
    const trim = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.14, 6, 12), goldTrimMat);
    trim.rotation.x = Math.PI / 2;
    trim.position.set(px, 13.2, pz);
    templeGroup.add(pillar, trim);
    colliders.push({ x: dreamX + px, z: dreamZ + pz, r: 1.05 });
  }
  const dreamThrone = createForgottenThrone(textures);
  dreamThrone.position.set(16, 0.4, 0);
  dreamThrone.rotation.y = -Math.PI / 2;
  templeGroup.add(dreamThrone);
  seatProp(templeGroup, dreamX, dreamZ);

  // Peaceful twin waterfalls framing the Temple of the First Dream
  const dreamWfMat = new THREE.MeshStandardMaterial({
    color: 0x7ef2ff,
    emissive: 0x2ec8ff,
    emissiveIntensity: 1.35,
    transparent: true,
    opacity: 0.76,
    side: THREE.DoubleSide,
  });
  [-24, 24].forEach((sideZ, idx) => {
    const cliff = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 6.5, 15, 7), marbleMat);
    const ribbon = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 14.5, 2, 6), dreamWfMat);
    ribbon.position.set(-4.6, 0, 0);
    ribbon.rotation.y = Math.PI / 2;
    ribbon.userData.baseY = 0;
    ribbon.userData.phase = idx * 2.1;
    const pool = new THREE.Mesh(
      new THREE.CylinderGeometry(6.2, 6.4, 0.25, 14),
      new THREE.MeshBasicMaterial({ color: 0x4ae8ff, transparent: true, opacity: 0.65 }),
    );
    pool.position.set(-6.5, -7.1, 0);
    const wfg = new THREE.Group();
    wfg.add(cliff, ribbon, pool);
    seatProp(wfg, dreamX + 8, dreamZ + sideZ, 7.2);
    animatedWaterfalls.push(ribbon);
  });

  // Altar of the First Dream holding Peace Bringer (sealed until Architect falls!)
  const altarX = dreamX + 10.5;
  const altarZ = dreamZ;
  const peaceBringerAltarGroup = new THREE.Group();
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 0.85, 8), marbleMat);
  dais.position.y = 0.42;
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.9, 1.4, 6), obsidianMat);
  ped.position.y = 1.45;
  const peaceBringerSealRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.2, 0.14, 8, 28),
    new THREE.MeshBasicMaterial({
      color: progress.defeatedArchitectOfFractures ? 0x62f2ff : 0xff5a8a,
      transparent: true,
      opacity: progress.defeatedArchitectOfFractures ? 0.5 : 0.85,
    }),
  );
  peaceBringerSealRing.rotation.x = Math.PI / 2;
  peaceBringerSealRing.position.y = 2.45;

  const peaceBringerStaffReplica = new THREE.Group();
  const staffShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.35, 8), goldTrimMat);
  const staffCrown = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.28, 0),
    new THREE.MeshBasicMaterial({ color: 0x8ef5ff }),
  );
  staffCrown.position.y = 1.25;
  peaceBringerStaffReplica.add(staffShaft, staffCrown);
  peaceBringerStaffReplica.position.y = 3.25;
  peaceBringerStaffReplica.visible = !progress.hasPeaceBringer;

  const altarLight = new THREE.PointLight(0xffdf88, 2.8, 16);
  altarLight.position.y = 3.8;
  peaceBringerAltarGroup.add(dais, ped, peaceBringerSealRing, peaceBringerStaffReplica, altarLight);
  seatProp(peaceBringerAltarGroup, altarX, altarZ, 0.35);

  interactables.push({
    id: 'altar_peace_bringer',
    x: altarX,
    z: altarZ,
    radius: 4.0,
    label: 'Altar of the First Dream',
    actionHint: progress.hasPeaceBringer
      ? 'Peace Bringer Claimed'
      : progress.defeatedArchitectOfFractures
        ? 'Claim Peace Bringer'
        : 'Sealed — Defeat the Architect of Fractures',
    kind: 'frontier_altar',
    dialogueSpeaker: 'Altar of the First Dream',
    dialogueAccent: 'cyan',
    dialogueLines: [
      'A divine golden-cyan seal hums quietly above the marble pedestal.',
      'Only a traveler who endures the Final Convergence may wield Peace Bringer.',
    ],
  });

  // Final Boss: Architect of Fractures (multi-phase Chamber of Echoes)
  enemySpawns.push({
    id: 'boss_architect_of_fractures',
    kind: 'architect_of_fractures',
    archetype: 'boss',
    x: dreamX + 2,
    z: dreamZ,
    hp: 1320,
    damage: 36,
    speed: 3.9,
    aggroRange: 19,
    attackRange: 12,
    isBoss: true,
    bossName: 'Architect of Fractures',
    bossSubtitle: 'Shadow Sovereign · The Final Convergence',
    cutsceneLines: [
      'Echoes of frost, ash, and moonlight swirl through the Chamber of Echoes as the Architect descends.',
      'Endure all three phases of the Final Convergence to unseal Peace Bringer!',
    ],
    rareOreDrop: { moonstone: 4, ember_ore: 4, void_crystal: 4 },
  });

  // Optional Dimensional Tear inside the Sanctuary Courtyard
  addDimensionalTear('tear_first_dream', dreamX - 18, dreamZ - 14, 'Convergence Rift', 0xd875ff);

  return {
    animatedWaterfalls,
    sporeMeshes,
    tearMeshes,
    peaceBringerAltarGroup,
    peaceBringerSealRing,
    peaceBringerStaffReplica,
    cinderCoreShield,
    astralBarrierShield,
    floatingShrines,
    geyserPlumes,
  };
}
