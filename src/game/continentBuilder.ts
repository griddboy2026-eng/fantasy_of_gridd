import * as THREE from 'three';
import {
  createAbandonedBoat,
  createAmberLanternPost,
  createAncientShrine,
  createAwakeningMonument,
  createBlueHermitNpc,
  createBrannickNpc,
  createBrazier,
  createBrokenTwinNpc,
  createCaveOutcrop,
  createCelestialFlower,
  createCelestialHeartAltar,
  createCompanionModel,
  createElderNpc,
  createFloatingStaircase,
  createForgottenThrone,
  createFrostHazard,
  createGlowingMushroomCluster,
  createGravityAnchor,
  createHollowFacedTree,
  createInvertedHangingCastle,
  createJaggedPeak,
  createMageLabProp,
  createMemoryEcho,
  createMountainForge,
  createObservatoryOrrery,
  createOreVein,
  createRiverSeerNpc,
  createRoyalBookshelf,
  createSecretWall,
  createSilverDreamTree,
  createSolarMachinery,
  createStarlessOneNpc,
  createTideBell,
  createTownsfolkNpc,
  createTreasureChest,
  createVillageCottage,
  createWatchtower,
  createWatchingStatue,
  type BrazierRig,
  type ChestRig,
  type FrostHazardRig,
  type GravityAnchorRig,
  type HollowTreeRig,
  type LoopingHouseRig,
  type MemoryEchoRig,
  type OreVeinRig,
  type SecretWallRig,
  type ShiftingStarRig,
  type WatchingStatueRig,
} from './models';
import {
  createBarrelCluster,
  createCampfire,
  createGriddSkybox,
  createMossyBoulder,
  createRoadSignpost,
  createRuinedArch,
  createStoneWallSegment,
  type CampfireRig,
} from './environment';
import {
  createAstralElderHall,
  createChiefLonghouse,
  createMarketStall,
  createOverturnedCartProp,
  createStoneWell,
  createVillageGardenBed,
} from './livingVillage';
import { CorruptedAcidParkourManager } from './acidParkour';
import {
  CONTINENT_BRIDGES,
  CONTINENT_HALF_W,
  buildContinentBridgeMesh,
  getRegionAnchor,
  getWalkableHeight,
  isDeepRiverWater,
  isInsideAcidPoolZone,
} from './openWorld';
import type { ResolvedGraphicsTier } from './performance';
import type { TexturePack } from './textures';
import type { SavedProgress } from './types';
import type {
  BiomeBarrierZone,
  BuiltRegion,
  ColliderCircle,
  EnemySpawnSpec,
  InteractablePoint,
} from './worldBuilder';
import { buildWorldAdditions } from './worldAdditions';
import { buildFrontierExpansion } from './frontierExpansion';

/**
 * Builds the single seamless 70 × 40 sq mi continuous continent of Gridd.
 * Zero portals, zero waygates, zero teleport barriers: every village, forest,
 * dungeon basin, cosmic river bridge, castle, observatory, and Act IV frontier
 * exists simultaneously in one unified world-space scene.
 */
export function buildContinentScene(
  textures: TexturePack,
  progress: SavedProgress,
  initialQualityTier: ResolvedGraphicsTier = 'medium',
): BuiltRegion {
  const group = new THREE.Group();
  const colliders: ColliderCircle[] = [];
  const hollowTrees: HollowTreeRig[] = [];
  const interactables: InteractablePoint[] = [];
  const biomeBarriers: BiomeBarrierZone[] = []; // Permanently empty — zero portals/barriers!
  const secretWalls: SecretWallRig[] = [];
  const chests: ChestRig[] = [];
  const braziers: BrazierRig[] = [];
  const oreVeins: OreVeinRig[] = [];
  const frostHazards: FrostHazardRig[] = [];
  const gravityAnchors: GravityAnchorRig[] = [];
  const shiftingStars: ShiftingStarRig[] = [];
  const watchingStatues: WatchingStatueRig[] = [];
  const loopingHouses: LoopingHouseRig[] = [];
  const memoryEchoes: MemoryEchoRig[] = [];
  const movingIslands: { mesh: THREE.Object3D; baseX: number; baseY: number; phase: number }[] = [];
  const solarMachines: THREE.Group[] = [];
  const lunarPlatforms: { mesh: THREE.Mesh; baseX: number; baseZ: number; phase: number }[] = [];
  const enemySpawns: EnemySpawnSpec[] = [];
  const skyLights: THREE.Light[] = [];
  const campfires: CampfireRig[] = [];

  const groundHeightAt = (x: number, z: number): number => getWalkableHeight(x, z);

  // =========================================================================
  // 1. GLOBAL LIGHTING & GRIDD SKYBOX (Moon + Sun watching faces, follows player)
  // =========================================================================
  const hemi = new THREE.HemisphereLight(0x8899d8, 0x16192e, 1.38);
  group.add(hemi);
  skyLights.push(hemi);

  const keyLight = new THREE.DirectionalLight(0xc2d4ff, 1.65);
  keyLight.position.set(-18, 28, 16);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 96;
  const sBound = 36;
  keyLight.shadow.camera.left = -sBound;
  keyLight.shadow.camera.right = sBound;
  keyLight.shadow.camera.top = sBound;
  keyLight.shadow.camera.bottom = -sBound;
  keyLight.shadow.bias = -0.0005;
  keyLight.userData.isMainKeyLight = true;
  keyLight.userData.noGroundSeat = true;
  group.add(keyLight);
  group.add(keyLight.target);
  skyLights.push(keyLight);

  const rimLight = new THREE.DirectionalLight(0x52e8ff, 0.58);
  rimLight.position.set(22, 16, -24);
  rimLight.userData.noGroundSeat = true;
  group.add(rimLight);
  skyLights.push(rimLight);

  const skyAct: 1 | 2 | 3 | 4 = progress.defeatedMirrorWanderer
    ? 4
    : progress.defeatedFacelessKing
      ? 3
      : progress.defeatedGravekeeper
        ? 2
        : 1;
  const skyboxRig = createGriddSkybox(progress.region, skyAct, textures);
  skyboxRig.group.userData.noGroundSeat = true;
  group.add(skyboxRig.group);

  // Helpers
  const addTree = (x: number, z: number, scale = 1, hollow = true) => {
    if (isDeepRiverWater(x, z)) return;
    const t = createHollowFacedTree(textures, scale, hollow);
    t.root.position.set(x, 0, z);
    t.root.rotation.y = Math.sin(x * 1.3 + z * 0.7) * Math.PI;
    group.add(t.root);
    if (hollow) hollowTrees.push(t);
    colliders.push({ x, z, r: 0.9 * scale });
  };

  const addCampfireAt = (x: number, z: number, phase = 0) => {
    const cf = createCampfire(textures, phase);
    cf.root.position.set(x, 0, z);
    group.add(cf.root);
    campfires.push(cf);
    colliders.push({ x, z, r: 1.05 });
  };

  const addLanternAt = (x: number, z: number) => {
    if (isDeepRiverWater(x, z) || isInsideAcidPoolZone(x, z, 2.5)) return;
    const post = createAmberLanternPost();
    post.position.set(x, 0, z);
    group.add(post);
    colliders.push({ x, z, r: 0.4 });
  };

  const addChestAt = (
    x: number,
    z: number,
    id: string,
    label: string,
    shards: number,
    potions: number,
    loreTitle?: string,
    loreText?: string,
    ores?: Partial<Record<'moonstone' | 'ember_ore' | 'ancient_iron' | 'void_crystal', number>>,
    trinketId?: string,
    gearId?: string,
  ) => {
    const chest = createTreasureChest(
      id,
      progress.openedChests.includes(id),
      label,
      shards,
      potions,
      loreTitle,
      loreText,
      ores,
      trinketId,
      gearId,
    );
    chest.root.position.set(x, 0, z);
    group.add(chest.root);
    chests.push(chest);
    colliders.push({ x, z, r: 0.85 });
    interactables.push({
      id: `chest_${id}`,
      x,
      z,
      radius: 2.5,
      label,
      actionHint: 'Open Chest',
      kind: 'chest',
      chestId: id,
    });
  };

  const addBrazierAt = (x: number, z: number, id: string, label = 'Ancient Brazier') => {
    const b = createBrazier(id, progress.ignitedBraziers.includes(id));
    b.root.position.set(x, 0, z);
    group.add(b.root);
    braziers.push(b);
    colliders.push({ x, z, r: 0.85 });
    interactables.push({
      id: `brazier_${id}`,
      x,
      z,
      radius: 2.8,
      label,
      actionHint: 'Ignite with Ember Spark',
      kind: 'brazier',
    });
  };

  const addShrineAt = (x: number, z: number, id: string, label: string) => {
    const shrine = createAncientShrine(textures);
    shrine.position.set(x, 0, z);
    group.add(shrine);
    colliders.push({ x, z, r: 1.5 });
    interactables.push({
      id,
      x,
      z,
      radius: 3.4,
      label,
      actionHint: 'Rest & Commune at Shrine',
      kind: 'shrine',
    });
  };

  // =========================================================================
  // 2. ALL 6 PHYSICAL BRIDGES SPANNING THE WINDING COSMIC RIVERS
  // =========================================================================
  for (const bridgeSpec of CONTINENT_BRIDGES) {
    const bridgeMesh = buildContinentBridgeMesh(bridgeSpec, textures);
    bridgeMesh.userData.noGroundSeat = true;
    group.add(bridgeMesh);
  }

  // =========================================================================
  // 3. WHISPERING WOODS (0, 0) — Awakening Glade, Ancient Forest & Hollow Stag
  // =========================================================================
  const ww = getRegionAnchor('whispering_woods');
  {
    const mon = createAwakeningMonument(textures);
    mon.position.set(ww.x, 0, ww.z - 6.5);
    group.add(mon);
    colliders.push({ x: ww.x, z: ww.z - 6.5, r: 2.1 });
    interactables.push({
      id: 'awakening_monument',
      x: ww.x,
      z: ww.z - 6.5,
      radius: 3.8,
      label: 'Awakening Monument',
      actionHint: 'Inspect Carved Symbols',
      kind: 'monument',
    });

    addCampfireAt(ww.x - 4.8, ww.z + 3.2, 0.2);
    const barrels = createBarrelCluster(textures, 1.0);
    barrels.position.set(ww.x - 6.6, 0, ww.z + 2.4);
    group.add(barrels);

    const signpost = createRoadSignpost(textures, 0x62f0ff);
    signpost.position.set(ww.x + 5.6, 0, ww.z + 4.2);
    signpost.rotation.y = -0.35;
    group.add(signpost);

    // Dense enchanted forest ring & bioluminescent mushrooms
    const forestRing: [number, number, number, boolean][] = [
      [-14, -12, 1.25, true], [-22, -6, 1.35, true], [-18, 12, 1.15, true],
      [-10, 18, 1.3, false], [12, 16, 1.25, true], [20, 8, 1.35, true],
      [16, -14, 1.2, true], [8, -22, 1.4, true], [-8, -24, 1.3, true],
      [-28, -20, 1.45, false], [-32, 4, 1.3, true], [-26, 22, 1.2, false],
      [28, -16, 1.35, false], [32, 14, 1.25, true], [4, 28, 1.35, false],
      [-14, 30, 1.15, false], [22, 26, 1.3, false], [-36, -8, 1.4, false],
      [18, -32, 1.35, true], [-18, -34, 1.3, true], [38, -2, 1.25, false],
    ];
    for (const [dx, dz, sc, hol] of forestRing) {
      addTree(ww.x + dx, ww.z + dz, sc, hol);
    }

    const mushSpots: [number, number, number][] = [
      [-6.5, -2.5, 1.1], [7.2, -3.8, 1.0], [-11.5, 7.2, 1.25],
      [11.0, 9.5, 1.15], [3.5, -13.5, 1.2], [-15.5, -15.0, 1.3],
    ];
    for (const [dx, dz, sc] of mushSpots) {
      const m = createGlowingMushroomCluster(sc);
      m.position.set(ww.x + dx, 0, ww.z + dz);
      group.add(m);
    }

    // Secret Cave Alcove + Illusionary Wall + Moon-Glass Lens Chest
    const cave = createCaveOutcrop(textures);
    cave.position.set(ww.x - 19, 0, ww.z - 22);
    cave.rotation.y = 0.65;
    group.add(cave);

    const wall = createSecretWall(
      'woods_illusion_wall',
      'illusionary',
      ww.x - 16.5,
      ww.z - 19.5,
      textures,
      progress.brokenWalls.includes('woods_illusion_wall'),
      'Hidden hollow behind the whispering bark.',
    );
    group.add(wall.root);
    secretWalls.push(wall);
    interactables.push({
      id: 'secret_woods_wall',
      x: ww.x - 16.5,
      z: ww.z - 19.5,
      radius: 3.1,
      label: 'Shimmering Hollow Bark',
      actionHint: 'Strike or Dispel Wall',
      kind: 'secret_wall',
      wallId: 'woods_illusion_wall',
    });

    addChestAt(
      ww.x - 19.5,
      ww.z - 22.8,
      'woods_secret_lens',
      'Hollow Relic Cache',
      45,
      2,
      'The Moon-Glass Lens',
      'Forged by forgotten watchers to reveal fractured illusions hidden in the bark of Gridd.',
      { moonstone: 2 },
      'moon_glass_lens',
    );

    addChestAt(
      ww.x + 15.5,
      ww.z + 12.2,
      'woods_glade_chest',
      'Mossy Wayfarer Chest',
      30,
      2,
      'Lantern-Keeper Notes',
      'Follow the amber trail west to Hollowbrook Village, or climb east to the Blue Hermit’s Watchtower.',
      { ancient_iron: 2 },
    );

    // Woodland Enemies & Hollow Stag Boss (Northern Clearing)
    enemySpawns.push(
      {
        id: 'ww_wolf_1',
        kind: 'corrupted_wolf',
        archetype: 'swarmer',
        warbandId: 'woods_pack',
        x: ww.x + 14,
        z: ww.z - 14,
        hp: 58,
        damage: 11,
        speed: 5.8,
        aggroRange: 14,
        attackRange: 2.3,
      },
      {
        id: 'ww_wolf_2',
        kind: 'corrupted_wolf',
        archetype: 'swarmer',
        warbandId: 'woods_pack',
        x: ww.x + 19,
        z: ww.z - 11,
        hp: 55,
        damage: 11,
        speed: 6.0,
        aggroRange: 14,
        attackRange: 2.3,
      },
      {
        id: 'ww_bat_1',
        kind: 'giant_bat',
        archetype: 'swarmer',
        x: ww.x - 16,
        z: ww.z + 18,
        hp: 46,
        damage: 9,
        speed: 6.4,
        aggroRange: 13,
        attackRange: 2.2,
      },
    );

    if (!progress.defeatedHollowStag) {
      enemySpawns.push({
        id: 'boss_hollow_stag',
        kind: 'hollow_stag',
        archetype: 'boss',
        x: ww.x + 2,
        z: ww.z - 34,
        hp: 260,
        damage: 19,
        speed: 4.9,
        aggroRange: 18,
        attackRange: 3.4,
        isBoss: true,
        bossName: 'The Hollow Stag',
        bossSubtitle: 'Antlered Sentinel of the Whispering Woods',
        trinketDropId: 'stag_antler_charm',
        rareOreDrop: { moonstone: 2 },
      });
    }
  }

  // =========================================================================
  // 4. BLUE HERMIT'S WATCHTOWER (56, -10)
  // =========================================================================
  const hw = getRegionAnchor('hermit_watchtower');
  {
    const tower = createWatchtower(textures);
    tower.position.set(hw.x, 0, hw.z - 5);
    group.add(tower);
    colliders.push({ x: hw.x, z: hw.z - 5, r: 3.4 });

    const hermit = createBlueHermitNpc(textures);
    hermit.position.set(hw.x - 3.6, 0, hw.z + 2.5);
    hermit.rotation.y = 0.4;
    group.add(hermit);
    interactables.push({
      id: 'blue_hermit_npc',
      x: hw.x - 3.6,
      z: hw.z + 2.5,
      radius: 3.4,
      label: 'The Blue Hermit',
      actionHint: 'Speak & Learn Ember Spark',
      kind: 'npc',
    });

    addCampfireAt(hw.x + 3.2, hw.z + 3.2, 1.4);
    addBrazierAt(hw.x + 6.5, hw.z - 1.5, 'watchtower_brazier', 'Hermit Practice Brazier');

    const arch = createRuinedArch(textures, 1.15, 0x3b667a);
    arch.position.set(hw.x - 10, 0, hw.z + 3);
    arch.rotation.y = Math.PI / 2;
    group.add(arch);

    addTree(hw.x + 12, hw.z - 10, 1.25, true);
    addTree(hw.x + 11, hw.z + 10, 1.15, false);
    addTree(hw.x - 11, hw.z - 12, 1.3, true);
  }

  // =========================================================================
  // 5. HOLLOWBROOK VILLAGE (-64, 12) — MASSIVE 3-TIER MOUNTAIN-SLOPE VILLAGE
  //    Tier 1: Lower Market Commons (elev 1.4)
  //    Tier 2: West & East Elevated Cliff Ledges (elev 5.0 / 4.8)
  //    Tier 3: Upper Mountain Slope & Grand Chief's Longhouse (elev 8.6)
  // =========================================================================
  const hv = getRegionAnchor('hollowbrook_village');
  {
    const addDoorInteractable = (
      id: string,
      hx: number,
      hz: number,
      rotY: number,
      distForward: number,
      label: string,
      speaker: string,
      lines: string[],
      accent: 'amber' | 'cyan' = 'amber',
      rewardShards?: number,
      rewardTrust?: number,
    ) => {
      const dx = Math.sin(rotY) * distForward;
      const dz = Math.cos(rotY) * distForward;
      interactables.push({
        id,
        x: hx + dx,
        z: hz + dz,
        radius: 3.6,
        label,
        actionHint: 'Knock on Door',
        kind: 'door',
        dialogueSpeaker: speaker,
        dialogueLines: lines,
        dialogueAccent: accent,
        rewardShards,
        rewardTrust,
      });
    };

    // Entry Stone Arches & Road Signposts welcoming travelers from Whispering Woods & South Road
    const eastArch = createRuinedArch(textures, 1.4, 0x5c4a35);
    eastArch.position.set(hv.x + 22, 0, hv.z);
    eastArch.rotation.y = Math.PI / 2;
    group.add(eastArch);

    const southArch = createRuinedArch(textures, 1.4, 0x5c4a35);
    southArch.position.set(hv.x, 0, hv.z + 23);
    group.add(southArch);

    const villageSign = createRoadSignpost(textures, 0xffbe5c);
    villageSign.position.set(hv.x + 17.5, 0, hv.z + 3.2);
    villageSign.rotation.y = 0.25;
    group.add(villageSign);

    const rampSignW = createRoadSignpost(textures, 0xffbe5c);
    rampSignW.position.set(hv.x - 10.5, 0, hv.z - 6.5);
    rampSignW.rotation.y = -0.6;
    group.add(rampSignW);

    const rampSignE = createRoadSignpost(textures, 0xffbe5c);
    rampSignE.position.set(hv.x + 10.5, 0, hv.z - 6.5);
    rampSignE.rotation.y = 0.6;
    group.add(rampSignE);

    // ---- TIER 1: LOWER MARKET COMMONS (7 Cottages, Market Stalls, Stone Well, Gardens, Forge) ----
    const lowerCottages: [number, number, number, string, string, string[]][] = [
      [
        -15.5,
        -6.5,
        0.52,
        'Baker’s Cottage Door',
        'Baker Maren (Through the Door)',
        [
          '“*Knock, knock!* Smell that rye crust? Pull a loaf off the sill if you’re heading into the woods!”',
          '“Climb either cliff trail behind the well if you’re looking for Chief Aldren’s Longhouse.”',
        ],
      ],
      [
        15.5,
        -6.8,
        -0.55,
        'Herbalist’s Door',
        'Herbalist Fen (Through the Shutter)',
        [
          '“*Knock, knock!* Careful—my jars rattle whenever someone raps the oak!”',
          '“Gather glowing mushrooms along the forest trail; they brew the finest midnight salve.”',
        ],
      ],
      [
        -16.8,
        7.5,
        1.25,
        'Weaver’s Cottage Door',
        'Old Weaver Ivo (Inside)',
        [
          '“*Knock, knock!* Come back after dusk if you need your cloak patched—I’m spinning star-thread while the lamp holds.”',
        ],
      ],
      [
        16.2,
        8.0,
        -1.2,
        'Woodcutter’s Door',
        'Woodcutter Bairn (Inside)',
        [
          '“*Knock, knock!* Aye, I’m sharpening my axe! The trees in Whispering Woods have been turning their carved faces again.”',
        ],
      ],
      [
        -11.5,
        17.5,
        2.35,
        'Southgate Cottage Door',
        'Resident of Southgate',
        [
          '“*Knock, knock!* Did you see that supply cart overturned just outside the south arch? Poor porter nearly lost his lantern oil.”',
        ],
      ],
      [
        11.8,
        17.2,
        -2.35,
        'Lantern-Maker’s Door',
        'Lantern-Maker Yael',
        [
          '“*Knock, knock!* Keep the amber lamps lit and the Hollow Fog cannot cross our threshold.”',
        ],
      ],
      [
        -21.5,
        14.0,
        1.55,
        'Westgate Cottage Door',
        'Watchman’s Family',
        [
          '“*Knock, knock!* Reeve Aldric stands guard near the market—ask him if the Night of Ash draws near.”',
        ],
      ],
    ];
    for (let i = 0; i < lowerCottages.length; i++) {
      const [dx, dz, ry, doorLabel, speaker, lines] = lowerCottages[i];
      const house = createVillageCottage(textures, true);
      house.position.set(hv.x + dx, 0, hv.z + dz);
      house.rotation.y = ry;
      group.add(house);
      colliders.push({ x: hv.x + dx, z: hv.z + dz, r: 3.1 });
      addDoorInteractable(
        `door_hb_lower_${i}`,
        hv.x + dx,
        hv.z + dz,
        ry,
        3.2,
        doorLabel,
        speaker,
        lines,
      );
    }

    // Centerpiece Stone Well, Market Stalls, Raised Garden Beds & Campfire
    const well = createStoneWell(textures);
    well.position.set(hv.x + 1.2, 0, hv.z - 5.2);
    group.add(well);
    colliders.push({ x: hv.x + 1.2, z: hv.z - 5.2, r: 1.5 });

    const stall1 = createMarketStall(textures, 0x7d3544);
    stall1.position.set(hv.x - 8.2, 0, hv.z + 0.5);
    stall1.rotation.y = 1.2;
    const stall2 = createMarketStall(textures, 0x2f546e);
    stall2.position.set(hv.x + 8.5, 0, hv.z - 0.5);
    stall2.rotation.y = -1.15;
    group.add(stall1, stall2);
    colliders.push({ x: hv.x - 8.2, z: hv.z + 0.5, r: 1.7 }, { x: hv.x + 8.5, z: hv.z - 0.5, r: 1.7 });

    const garden1 = createVillageGardenBed(textures);
    garden1.position.set(hv.x - 10.5, 0, hv.z + 6.5);
    garden1.rotation.y = 0.35;
    const garden2 = createVillageGardenBed(textures);
    garden2.position.set(hv.x + 10.5, 0, hv.z + 6.5);
    garden2.rotation.y = -0.35;
    group.add(garden1, garden2);

    const marketBarrels = createBarrelCluster(textures, 1.05);
    marketBarrels.position.set(hv.x - 5.2, 0, hv.z + 10.5);
    group.add(marketBarrels);

    addCampfireAt(hv.x, hv.z + 1.8, 0.7);
    addLanternAt(hv.x + 16, hv.z - 2.8);
    addLanternAt(hv.x + 16, hv.z + 2.8);
    addLanternAt(hv.x - 4.5, hv.z + 17);
    addLanternAt(hv.x + 4.5, hv.z + 17);
    addLanternAt(hv.x - 13, hv.z - 1.5);
    addLanternAt(hv.x + 13, hv.z - 1.5);
    addShrineAt(hv.x, hv.z - 12.2, 'shrine_hollowbrook', 'Hollowbrook Hearth Shrine');

    // ---- TIER 2: ELEVATED WEST & EAST CLIFF LEDGES (5 Cliffside Houses, Gardens, Beacons) ----
    const cliffCottages: [number, number, number, string, string, string[]][] = [
      [
        -92.0,
        -6.5,
        1.15,
        'West Cliff Cottage Door',
        'Cliffside Watch-Wife',
        [
          '“*Knock, knock!* From our ledge window we watch the mist curl through the valley every evening.”',
          '“If you keep climbing northeast up the stone ramp, you’ll stand before the Chief’s Longhouse!”',
        ],
      ],
      [
        -88.5,
        -13.5,
        0.55,
        'Falconer’s Ledge Door',
        'Falconer Corvus',
        [
          '“*Knock, knock!* My owls refuse to fly past the Castle of Hollow Kings to the northwest.”',
        ],
      ],
      [
        -79.5,
        -10.5,
        -0.45,
        'Herb-Drier’s Cottage Door',
        'Herb-Drier Lin',
        [
          '“*Knock, knock!* The mountain draft dries moon-petals twice as fast up on this ledge!”',
        ],
      ],
      [
        -36.5,
        -8.5,
        -1.15,
        'East Cliff Cottage Door',
        'Stone-Cutter Bram',
        [
          '“*Knock, knock!* Every stair-slab leading up to the Chief’s terrace was quarried right out of this crag.”',
        ],
      ],
      [
        -41.0,
        -14.5,
        -0.55,
        'Star-Gazer’s Ledge Door',
        'Star-Gazer Rhea',
        [
          '“*Knock, knock!* Look straight up into the sky from our cliff terrace—the Moon Face and Sun Face watch every soul in Gridd.”',
        ],
      ],
    ];
    for (let i = 0; i < cliffCottages.length; i++) {
      const [wx, wz, ry, doorLabel, speaker, lines] = cliffCottages[i];
      const house = createVillageCottage(textures, true);
      house.position.set(wx, 0, wz);
      house.rotation.y = ry;
      group.add(house);
      colliders.push({ x: wx, z: wz, r: 3.1 });
      addDoorInteractable(`door_hb_cliff_${i}`, wx, wz, ry, 3.2, doorLabel, speaker, lines);
    }

    const westGarden = createVillageGardenBed(textures);
    westGarden.position.set(-87.2, 0, -0.5);
    westGarden.rotation.y = 0.6;
    group.add(westGarden);

    addCampfireAt(-46.5, -8.5, 1.9);
    addLanternAt(-81.5, -1.5);
    addLanternAt(-85.0, -10.0);
    addLanternAt(-47.5, -3.5);
    addLanternAt(-43.0, -11.0);

    // ---- TIER 3: UPPER MOUNTAIN-SLOPE TERRACE & GRAND 2-STORY CHIEF'S LONGHOUSE ----
    const chiefHouse = createChiefLonghouse(textures);
    chiefHouse.position.set(-64.0, 0, -29.5);
    chiefHouse.rotation.y = 0; // Faces south overlooking all three tiers of Hollowbrook!
    group.add(chiefHouse);
    colliders.push({ x: -64.0, z: -29.5, r: 5.6 });

    // Knockable Grand Chief's Longhouse Double Doors!
    interactables.push({
      id: 'door_chiefs_longhouse',
      x: -64.0,
      z: -21.8,
      radius: 4.2,
      label: 'Chief Aldren’s Longhouse Doors',
      actionHint: 'Knock on Grand Oak Doors',
      kind: 'door',
      dialogueSpeaker: 'Chief Aldren of Hollowbrook',
      dialogueLines: [
        '“*Thud, thud!* The heavy studded oak doors part slightly, spilling warm hearthlight across the mountain stones.”',
        '“Welcome to the upper terrace, Forgotten Wanderer! Our ancestors built Hollowbrook into these cliffs so the mountain itself would shelter our people.”',
        '“Take this purse of Moon Shards from the village treasury—and keep our watchfires burning when the Night of Ash descends.”',
      ],
      dialogueAccent: 'amber',
      rewardShards: 30,
      rewardTrust: 10,
    });

    // 3 Upper Mountain-Slope Cottages flanking the Chief's Longhouse!
    const upperCottages: [number, number, number, string, string, string[]][] = [
      [
        -76.5,
        -25.5,
        0.72,
        'Mountain-Side Cottage Door',
        'Hearth-Elder Kael',
        [
          '“*Knock, knock!* Few travelers climb all the way up under the mountain ridge. Sit by the terrace fire anytime.”',
        ],
      ],
      [
        -51.5,
        -25.5,
        -0.72,
        'Chronicler’s Cottage Door',
        'Chronicler’s Household',
        [
          '“*Knock, knock!* Our mountain shelves hold three centuries of Hollowbrook’s dream-records.”',
        ],
      ],
      [
        -74.5,
        -33.5,
        0.38,
        'High-Ridge Cottage Door',
        'Mountain Shepherd',
        [
          '“*Knock, knock!* Up beneath the crag you can hear the wind humming right through the ancient stones.”',
        ],
      ],
    ];
    for (let i = 0; i < upperCottages.length; i++) {
      const [wx, wz, ry, doorLabel, speaker, lines] = upperCottages[i];
      const house = createVillageCottage(textures, true);
      house.position.set(wx, 0, wz);
      house.rotation.y = ry;
      group.add(house);
      colliders.push({ x: wx, z: wz, r: 3.1 });
      addDoorInteractable(`door_hb_upper_${i}`, wx, wz, ry, 3.2, doorLabel, speaker, lines);
    }

    const upperGarden = createVillageGardenBed(textures);
    upperGarden.position.set(-72.0, 0, -23.5);
    upperGarden.rotation.y = 0.25;
    group.add(upperGarden);

    addLanternAt(-70.5, -19.5);
    addLanternAt(-57.5, -19.5);
    addLanternAt(-72.5, -15.5);
    addLanternAt(-55.5, -15.5);

    // ---- DYNAMIC VILLAGE SCENARIOS (Stumble into living village moments!) ----
    const cartProp = createOverturnedCartProp(textures);
    cartProp.position.set(hv.x - 2.8, 0, hv.z + 27.5);
    group.add(cartProp);
    interactables.push({
      id: 'scenario_overturned_cart',
      x: hv.x - 2.8,
      z: hv.z + 27.5,
      radius: 3.8,
      label: 'Overturned Supply Cart',
      actionHint: 'Help Right the Cart & Salvage Crates',
      kind: 'scenario',
      dialogueSpeaker: 'Relieved Hollowbrook Carter',
      dialogueLines: [
        '“By the Moon’s grace—thank you! A startled wolf spooked my mule right outside the south arch!”',
        '“With your help lifting the axle, the lantern-oil casks are saved. Please take these Moon Shards for your trouble!”',
      ],
      dialogueAccent: 'amber',
      rewardShards: 25,
      rewardTrust: 8,
    });

    const cliffMush = createGlowingMushroomCluster(1.25);
    cliffMush.position.set(-88.0, 0, 2.5);
    group.add(cliffMush);
    interactables.push({
      id: 'scenario_cliff_moonwatcher',
      x: -85.8,
      z: 2.0,
      radius: 3.8,
      label: 'Cliffside Star-Cairn',
      actionHint: 'Inspect the Cliffside Offering',
      kind: 'scenario',
      dialogueSpeaker: 'Hollowbrook Cliff Cairn',
      dialogueLines: [
        'Villagers have stacked smooth river-stones along the West Cliff Ledge facing the giant Moon Face overhead.',
        'Tucked inside a moss-lined niche are freshly left Moon Shards and a note: “For whoever walks the road between waking and dreaming.”',
      ],
      dialogueAccent: 'cyan',
      rewardShards: 20,
      rewardTrust: 5,
    });

    // ---- CORE QUEST & GUILD NPCS (EXACT MATCHING ENGINE IDs!) ----
    // 1. Elder Maren — Lower Market Plaza
    const elder = createElderNpc(textures);
    elder.position.set(hv.x - 3.8, 0, hv.z - 3.5);
    elder.rotation.y = 0.55;
    group.add(elder);
    interactables.push({
      id: 'village_elder_npc',
      x: hv.x - 3.8,
      z: hv.z - 3.5,
      radius: 3.8,
      label: 'Elder Maren',
      actionHint: 'Speak to Village Elder',
      kind: 'npc',
    });

    // 2. Reeve Aldric — Eastern Market Watch
    const reeve = createTownsfolkNpc(textures, 'reeve');
    reeve.position.set(hv.x + 5.8, 0, hv.z + 2.5);
    reeve.rotation.y = -0.6;
    group.add(reeve);
    interactables.push({
      id: 'hollowbrook_reeve_npc',
      x: hv.x + 5.8,
      z: hv.z + 2.5,
      radius: 3.8,
      label: 'Reeve Aldric',
      actionHint: 'Speak & Check Village Defense',
      kind: 'npc',
    });

    // 3. Old Torven's Forge (Ironbound Guild)
    const forge = createMountainForge(textures);
    forge.position.set(hv.x + 12.2, 0, hv.z + 1.8);
    forge.rotation.y = -0.85;
    group.add(forge);
    colliders.push({ x: hv.x + 12.2, z: hv.z + 1.8, r: 2.0 });

    const torven = createTownsfolkNpc(textures, 'torven');
    torven.position.set(hv.x + 10.2, 0, hv.z + 3.2);
    torven.rotation.y = -0.75;
    group.add(torven);
    interactables.push({
      id: 'torven_forge',
      x: hv.x + 10.2,
      z: hv.z + 3.2,
      radius: 4.0,
      label: 'Old Torven — Ironbound Forge',
      actionHint: 'Craft, Upgrade & Repair',
      kind: 'forge',
    });

    // 4. Craftswoman Orla — Curio & Trinket Stall
    const orla = createTownsfolkNpc(textures, 'craftswoman');
    orla.position.set(hv.x + 4.2, 0, hv.z - 6.8);
    orla.rotation.y = -0.5;
    group.add(orla);
    interactables.push({
      id: 'hollowbrook_orla_npc',
      x: hv.x + 4.2,
      z: hv.z - 6.8,
      radius: 3.8,
      label: 'Craftswoman Orla',
      actionHint: 'Speak & Craft Trinkets',
      kind: 'npc',
    });

    // 5. Lantern-Keeper Lyra (Companion recruitment NPC — visible until recruited!)
    if (!progress.companionRecruited) {
      const lyra = createCompanionModel(textures);
      lyra.root.position.set(hv.x + 12.5, 0, hv.z - 3.2);
      lyra.root.rotation.y = -1.2;
      lyra.root.userData.companionNpcRig = lyra;
      group.add(lyra.root);
      interactables.push({
        id: 'companion_lyra_npc',
        x: hv.x + 12.5,
        z: hv.z - 3.2,
        radius: 3.8,
        label: 'Lantern-Keeper Lyra',
        actionHint: 'Recruit Companion',
        kind: 'npc',
      });
    }

    // Secret Smuggler Cache beneath western rock edge
    const villageWall = createSecretWall(
      'hollowbrook_smuggler_wall',
      'breakable',
      hv.x - 20.5,
      hv.z + 2.0,
      textures,
      progress.brokenWalls.includes('hollowbrook_smuggler_wall'),
      'Cracked cellar wall hiding a smuggler vault.',
    );
    group.add(villageWall.root);
    secretWalls.push(villageWall);
    interactables.push({
      id: 'secret_village_wall',
      x: hv.x - 20.5,
      z: hv.z + 2.0,
      radius: 3.2,
      label: 'Cracked Cellar Masonry',
      actionHint: 'Shatter with Heavy Cleave',
      kind: 'secret_wall',
      wallId: 'hollowbrook_smuggler_wall',
    });

    addChestAt(
      hv.x - 23.0,
      hv.z + 2.0,
      'hollowbrook_vault_chest',
      'Smuggler’s Relic Chest',
      65,
      2,
      'Hearth Seal',
      'Warm bronze emblem kept beneath Hollowbrook to mend weary wanderers.',
      { ancient_iron: 3 },
      'hearth_seal',
    );
  }

  // =========================================================================
  // 6. ROOTBOUND CATACOMBS SUNKEN BASIN (-24, -76) — Walk-In Underground Ruins
  // =========================================================================
  const rc = getRegionAnchor('rootbound_catacombs');
  {
    const cryptArch = createRuinedArch(textures, 1.6, 0x3b455e);
    cryptArch.position.set(rc.x, 0, rc.z + 18);
    group.add(cryptArch);

    // Sunken canyon masonry flanking the dungeon basin
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      if (Math.sin(ang) > 0.72) continue; // Keep south entrance wide open!
      const rx = rc.x + Math.cos(ang) * 21;
      const rz = rc.z + Math.sin(ang) * 21;
      const seg = createStoneWallSegment(textures, 11, 3.8);
      seg.position.set(rx, 0, rz);
      seg.rotation.y = ang + Math.PI / 2;
      group.add(seg);
    }

    // Twin Catacomb Puzzle Braziers
    addBrazierAt(rc.x - 6.5, rc.z + 6, 'catacomb_left', 'West Ossuary Brazier');
    addBrazierAt(rc.x + 6.5, rc.z + 6, 'catacomb_right', 'East Ossuary Brazier');

    // Abandoned Mage Lab
    const lab = createMageLabProp();
    lab.position.set(rc.x - 11.5, 0, rc.z - 2.5);
    group.add(lab);
    colliders.push({ x: rc.x - 11.5, z: rc.z - 2.5, r: 1.8 });
    interactables.push({
      id: 'abandoned_mage_lab',
      x: rc.x - 11.5,
      z: rc.z - 2.5,
      radius: 3.2,
      label: 'Abandoned Mage Alchemy Desk',
      actionHint: 'Inspect Lunar Notes',
      kind: 'lab',
    });

    addChestAt(
      rc.x + 12.2,
      rc.z - 3.5,
      'catacomb_ossuary_chest',
      'Ossuary Reliquary',
      70,
      2,
      'Shadow-Etched Dagger',
      'A swift curved blade left by an apprentice of the Forgotten Circle.',
      { moonstone: 2 },
      undefined,
      'whisper_daggers',
    );

    enemySpawns.push(
      {
        id: 'rc_skel_1',
        kind: 'forest_skeleton',
        archetype: 'shield_guard',
        warbandId: 'catacomb_guard',
        x: rc.x - 5,
        z: rc.z + 10,
        hp: 74,
        damage: 13,
        speed: 4.1,
        aggroRange: 14,
        attackRange: 2.5,
      },
      {
        id: 'rc_cultist_1',
        kind: 'rogue_dark_mage',
        archetype: 'caster',
        warbandId: 'catacomb_guard',
        x: rc.x + 6,
        z: rc.z + 9,
        hp: 62,
        damage: 14,
        speed: 3.8,
        aggroRange: 16,
        attackRange: 9.5,
      },
    );

    if (!progress.defeatedGravekeeper) {
      enemySpawns.push({
        id: 'boss_gravekeeper',
        kind: 'gravekeeper',
        archetype: 'boss',
        x: rc.x,
        z: rc.z - 11,
        hp: 340,
        damage: 22,
        speed: 4.4,
        aggroRange: 18,
        attackRange: 3.6,
        isBoss: true,
        bossName: 'The Gravekeeper',
        bossSubtitle: 'Warden of the Rootbound Ossuary',
        rareOreDrop: { moonstone: 3, ancient_iron: 2 },
      });
    }
  }

  // =========================================================================
  // 7. MISTVEIL RIVERS (112, 14) — East of Mistveil Stone Bridge
  // =========================================================================
  const mr = getRegionAnchor('mistveil_rivers');
  {
    const seer = createRiverSeerNpc(textures);
    seer.position.set(mr.x + 2, 0, mr.z - 4);
    seer.rotation.y = -0.8;
    group.add(seer);
    interactables.push({
      id: 'river_seer_npc',
      x: mr.x + 2,
      z: mr.z - 4,
      radius: 3.5,
      label: 'The River Seer',
      actionHint: 'Speak & Learn Frost Veil',
      kind: 'npc',
    });

    const bell = createTideBell(textures);
    bell.position.set(mr.x + 12, 0, mr.z + 6);
    group.add(bell);
    colliders.push({ x: mr.x + 12, z: mr.z + 6, r: 1.6 });
    interactables.push({
      id: 'ancient_tide_bell',
      x: mr.x + 12,
      z: mr.z + 6,
      radius: 3.5,
      label: 'Ancient Tide Bell',
      actionHint: 'Ring the Mistveil Bell',
      kind: 'tide_bell',
    });

    const boat1 = createAbandonedBoat(textures);
    boat1.position.set(mr.x - 4, 0, mr.z + 10);
    boat1.rotation.y = 0.5;
    group.add(boat1);

    const boat2 = createAbandonedBoat(textures);
    boat2.position.set(mr.x + 9, 0, mr.z - 13);
    boat2.rotation.y = -0.7;
    group.add(boat2);

    addCampfireAt(mr.x - 2.5, mr.z - 1.5, 2.2);
    addTree(mr.x + 16, mr.z - 12, 1.35, true);
    addTree(mr.x + 18, mr.z + 12, 1.25, true);
    addTree(mr.x + 6, mr.z + 19, 1.2, false);

    const vein1 = createOreVein('mistveil_moonstone_1', 'moonstone', 2, progress.minedNodes.includes('mistveil_moonstone_1'));
    vein1.root.position.set(mr.x + 18, 0, mr.z - 2);
    group.add(vein1.root);
    oreVeins.push(vein1);
    interactables.push({
      id: 'ore_mistveil_moonstone_1',
      x: mr.x + 18,
      z: mr.z - 2,
      radius: 2.8,
      label: 'Luminous Moonstone Vein',
      actionHint: 'Mine Moonstone',
      kind: 'ore_vein',
      oreId: 'mistveil_moonstone_1',
    });

    enemySpawns.push(
      {
        id: 'mr_drowned_1',
        kind: 'drowned_skeleton',
        archetype: 'shield_guard',
        x: mr.x + 15,
        z: mr.z + 13,
        hp: 88,
        damage: 15,
        speed: 4.2,
        aggroRange: 14,
        attackRange: 2.6,
      },
      {
        id: 'mr_troll_1',
        kind: 'river_troll',
        archetype: 'brute',
        x: mr.x + 22,
        z: mr.z + 3,
        hp: 165,
        damage: 21,
        speed: 3.6,
        aggroRange: 15,
        attackRange: 3.2,
      },
    );
  }

  // =========================================================================
  // 8. THORNWATCH HIGHLANDS (52, -116) — Mountain Peaks & Brannick's Forge
  // =========================================================================
  const th = getRegionAnchor('thornwatch_highlands');
  {
    const peakOffsets: [number, number, number][] = [
      [-24, -18, 1.45], [22, -22, 1.65], [30, 8, 1.35], [-26, 14, 1.25],
    ];
    for (const [dx, dz, sc] of peakOffsets) {
      const pk = createJaggedPeak(sc);
      pk.position.set(th.x + dx, 0, th.z + dz);
      group.add(pk);
      colliders.push({ x: th.x + dx, z: th.z + dz, r: 3.8 * sc });
    }

    const mForge = createMountainForge(textures);
    mForge.position.set(th.x - 4, 0, th.z - 6);
    group.add(mForge);
    colliders.push({ x: th.x - 4, z: th.z - 6, r: 2.2 });

    const brannick = createBrannickNpc(textures);
    brannick.position.set(th.x - 1.2, 0, th.z - 3.2);
    brannick.rotation.y = 0.4;
    group.add(brannick);
    interactables.push({
      id: 'brannick_forge',
      x: th.x - 1.2,
      z: th.z - 3.2,
      radius: 3.6,
      label: 'Brannick Ironveil — Mountain Forge',
      actionHint: 'Forge Masterwork Gear',
      kind: 'forge',
    });

    const steward = createTownsfolkNpc(textures, 'steward');
    steward.position.set(th.x + 7.5, 0, th.z + 2.5);
    steward.rotation.y = -0.8;
    group.add(steward);
    interactables.push({
      id: 'thornwatch_steward_npc',
      x: th.x + 7.5,
      z: th.z + 2.5,
      radius: 3.8,
      label: 'Steward Vaelen',
      actionHint: 'Speak about the Highlands',
      kind: 'npc',
    });

    addCampfireAt(th.x + 3.5, th.z + 4.0, 3.1);
    addShrineAt(th.x + 12, th.z - 10, 'shrine_highlands', 'Thornwatch Summit Shrine');

    const hz = createFrostHazard(
      'highlands_ember_vent',
      th.x - 14,
      th.z + 5,
      3.1,
      true,
      false,
    );
    group.add(hz.root);
    frostHazards.push(hz);

    const vein2 = createOreVein('highlands_ember_ore', 'ember_ore', 3, progress.minedNodes.includes('highlands_ember_ore'));
    vein2.root.position.set(th.x - 15, 0, th.z - 5);
    group.add(vein2.root);
    oreVeins.push(vein2);
    interactables.push({
      id: 'ore_highlands_ember',
      x: th.x - 15,
      z: th.z - 5,
      radius: 2.8,
      label: 'Ember Ore Seam',
      actionHint: 'Mine Ember Ore',
      kind: 'ore_vein',
      oreId: 'highlands_ember_ore',
    });

    enemySpawns.push(
      {
        id: 'th_knight_1',
        kind: 'armored_skeleton',
        archetype: 'shield_guard',
        x: th.x + 16,
        z: th.z + 10,
        hp: 135,
        damage: 20,
        speed: 4.3,
        aggroRange: 15,
        attackRange: 2.9,
      },
      {
        id: 'th_wraith_1',
        kind: 'mist_wraith',
        archetype: 'caster',
        x: th.x - 12,
        z: th.z + 14,
        hp: 95,
        damage: 18,
        speed: 4.5,
        aggroRange: 17,
        attackRange: 10.5,
      },
    );
  }

  // =========================================================================
  // 9. CASTLE OF THE HOLLOW KINGS (-136, -108) — Elevated Fortress & Throne
  // =========================================================================
  const ck = getRegionAnchor('castle_hollow_kings');
  {
    const gateArch = createRuinedArch(textures, 1.9, 0x45496b);
    gateArch.position.set(ck.x + 18, 0, ck.z + 14);
    gateArch.rotation.y = 0.7;
    group.add(gateArch);

    // Fortress perimeter battlements
    const cWalls: [number, number, number][] = [
      [-18, -18, 0], [0, -20, 0], [18, -18, 0],
      [-22, 0, Math.PI / 2], [22, -4, Math.PI / 2],
      [-14, 18, 0.2],
    ];
    for (const [dx, dz, ry] of cWalls) {
      const seg = createStoneWallSegment(textures, 14, 4.8);
      seg.position.set(ck.x + dx, 0, ck.z + dz);
      seg.rotation.y = ry;
      group.add(seg);
    }

    const throne = createForgottenThrone(textures);
    throne.position.set(ck.x, 0, ck.z - 12);
    group.add(throne);
    colliders.push({ x: ck.x, z: ck.z - 12, r: 2.2 });

    const shelf1 = createRoyalBookshelf(textures);
    shelf1.position.set(ck.x - 11, 0, ck.z - 10);
    shelf1.rotation.y = 0.4;
    group.add(shelf1);
    interactables.push({
      id: 'castle_royal_bookshelf',
      x: ck.x - 11,
      z: ck.z - 10,
      radius: 3.6,
      label: 'Royal Archive Bookshelf',
      actionHint: 'Inspect Ancient Chronicles',
      kind: 'lore_pillar',
      dialogueSpeaker: 'Chronicles of the Hollow Kings',
      dialogueLines: [
        '“When the Third Light slipped from the firmament, the Kings sealed their crowns in silence and turned their throne toward the endless violet sky.”',
        '“Only one who carries the two-symbol pendant may mend the Lunar and Solar Hearts.”',
      ],
      dialogueAccent: 'violet',
    });

    addChestAt(
      ck.x + 12,
      ck.z - 11,
      'castle_armory_chest',
      'Hollow King’s Reliquary',
      110,
      2,
      'Moonfall Greatsword',
      'Forged for the defenders of the old throne before the sky split.',
      { moonstone: 2, ancient_iron: 3 },
      undefined,
      'moonfall_greatsword',
    );

    if (!progress.defeatedFacelessKing) {
      enemySpawns.push({
        id: 'boss_faceless_king',
        kind: 'faceless_king',
        archetype: 'boss',
        x: ck.x,
        z: ck.z - 4,
        hp: 440,
        damage: 25,
        speed: 4.8,
        aggroRange: 19,
        attackRange: 3.8,
        isBoss: true,
        bossName: 'The King Without a Face',
        bossSubtitle: 'Sovereign of the Hollow Citadel',
        rareOreDrop: { moonstone: 3, void_crystal: 2 },
      });
    }
  }

  // =========================================================================
  // 10. ASTRAL GRASSLANDS & COSMIC VILLAGE (222, -22)
  // =========================================================================
  const ag = getRegionAnchor('astral_grasslands');
  {
    // Cosmic Village (6 bioluminescent cyan-lit cottages + Upper Cliff Astral Elder Hall!)
    const cosmicHouses: [number, number, number][] = [
      [-15, -10, 0.55],
      [15, -10, -0.55],
      [-14, 11, 1.15],
      [14, 10, -1.15],
      [-21, 1, 1.5],
      [21, 0, -1.5],
    ];
    for (let i = 0; i < cosmicHouses.length; i++) {
      const [dx, dz, ry] = cosmicHouses[i];
      const h = createVillageCottage(textures, false); // Bioluminescent cyan windows!
      h.position.set(ag.x + dx, 0, ag.z + dz);
      h.rotation.y = ry;
      group.add(h);
      colliders.push({ x: ag.x + dx, z: ag.z + dz, r: 3.2 });
      interactables.push({
        id: `door_cosmic_house_${i}`,
        x: ag.x + dx + Math.sin(ry) * 3.1,
        z: ag.z + dz + Math.cos(ry) * 3.1,
        radius: 3.5,
        label: 'Starlit Cottage Door',
        actionHint: 'Knock on Door',
        kind: 'door',
        dialogueSpeaker: 'Astral Villager (Inside)',
        dialogueLines: [
          '“*Knock, knock!* A chime of cyan starlight answers from inside the cottage.”',
          '“Follow the northern ramp up to the Astral Elder Hall if you seek the oldest songs of Gridd.”',
        ],
        dialogueAccent: 'cyan',
      });
    }

    // Upper Starlit Cliff Terrace: Grand Astral Elder Hall!
    const astralHall = createAstralElderHall(textures);
    astralHall.position.set(222, 0, -49.5);
    group.add(astralHall);
    colliders.push({ x: 222, z: -49.5, r: 5.6 });
    interactables.push({
      id: 'door_astral_elder_hall',
      x: 222,
      z: -41.8,
      radius: 4.2,
      label: 'Astral Elder Hall Doors',
      actionHint: 'Knock on Starlit Doors',
      kind: 'door',
      dialogueSpeaker: 'Keeper of the Astral Hall',
      dialogueLines: [
        '“*Chime!* Soft bioluminescent warmth pours across the upper cliff terrace.”',
        '“You have crossed the Mistveil Bridge and reached the village of drifting stars. Take these shards for the road to Sunken Heaven.”',
      ],
      dialogueAccent: 'cyan',
      rewardShards: 35,
    });

    const cosGarden = createVillageGardenBed(textures);
    cosGarden.position.set(ag.x - 8, 0, ag.z + 2);
    group.add(cosGarden);

    addCampfireAt(ag.x - 2, ag.z + 1, 4.1);
    addLanternAt(ag.x - 4, ag.z - 16);
    addLanternAt(ag.x + 4, ag.z - 16);
    addShrineAt(ag.x + 14, ag.z + 12, 'shrine_cosmic_village', 'Cosmic Village Starlight Shrine');

    const starless = createStarlessOneNpc(textures);
    starless.position.set(ag.x + 4, 0, ag.z - 4);
    starless.rotation.y = -0.6;
    group.add(starless);
    interactables.push({
      id: 'starless_one_npc',
      x: ag.x + 4,
      z: ag.z - 4,
      radius: 3.8,
      label: 'The Starless One',
      actionHint: 'Speak & Learn Cosmic Magic',
      kind: 'npc',
    });

    // Giant Glowing Celestial Flowers across the astral plains
    const flowerOffsets: [number, number, number][] = [
      [-24, -4, 1.3], [-18, 22, 1.4], [24, -18, 1.5],
      [26, 4, 1.25], [6, -24, 1.4], [-4, 24, 1.2],
    ];
    for (const [dx, dz, sc] of flowerOffsets) {
      const fl = createCelestialFlower(sc);
      fl.position.set(ag.x + dx, 0, ag.z + dz);
      group.add(fl);
      colliders.push({ x: ag.x + dx, z: ag.z + dz, r: 1.2 * sc });
    }

    // Gravity Anchors
    const ga1 = createGravityAnchor(
      'astral_anchor_1',
      ag.x + 18,
      ag.z - 14,
      progress.alignedAnchors.includes('astral_anchor_1'),
    );
    group.add(ga1.root);
    gravityAnchors.push(ga1);

    const ga2 = createGravityAnchor(
      'astral_anchor_2',
      ag.x - 20,
      ag.z + 14,
      progress.alignedAnchors.includes('astral_anchor_2'),
    );
    group.add(ga2.root);
    gravityAnchors.push(ga2);

    enemySpawns.push(
      {
        id: 'ag_astral_wolf_1',
        kind: 'astral_wolf',
        archetype: 'swarmer',
        x: ag.x + 28,
        z: ag.z - 8,
        hp: 110,
        damage: 19,
        speed: 6.4,
        aggroRange: 16,
        attackRange: 2.5,
      },
      {
        id: 'ag_void_knight_1',
        kind: 'void_knight',
        archetype: 'brute',
        x: ag.x + 24,
        z: ag.z + 16,
        hp: 185,
        damage: 24,
        speed: 4.5,
        aggroRange: 16,
        attackRange: 3.1,
      },
    );
  }

  // =========================================================================
  // 11. FORGOTTEN OBSERVATORY & ANCIENT TEMPLE (204, 108)
  // =========================================================================
  const fo = getRegionAnchor('forgotten_observatory');
  let orrery: THREE.Group | undefined;
  {
    orrery = createObservatoryOrrery();
    orrery.position.set(fo.x, 0, fo.z);
    group.add(orrery);
    colliders.push({ x: fo.x, z: fo.z, r: 2.4 });

    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const arch = createRuinedArch(textures, 1.5, 0x3a4f82);
      arch.position.set(fo.x + Math.cos(ang) * 16, 0, fo.z + Math.sin(ang) * 16);
      arch.rotation.y = ang + Math.PI / 2;
      group.add(arch);
    }

    const st1 = createWatchingStatue(textures);
    st1.root.position.set(fo.x - 10, 0, fo.z - 9);
    group.add(st1.root);
    watchingStatues.push(st1);

    const st2 = createWatchingStatue(textures);
    st2.root.position.set(fo.x + 10, 0, fo.z - 9);
    group.add(st2.root);
    watchingStatues.push(st2);

    interactables.push({
      id: 'third_companion_records',
      x: fo.x,
      z: fo.z - 14,
      radius: 3.6,
      label: 'Star-Etched Observatory Tablet',
      actionHint: 'Read Erased Celestial Records',
      kind: 'lore_pillar',
    });

    addShrineAt(fo.x + 13, fo.z + 11, 'shrine_observatory', 'Observatory Astrolabe Shrine');
  }

  // =========================================================================
  // 12. ACT IV FRONTIER — Ashen Horizon, Moon's Kingdom, Sunken Heaven & Eye Beyond
  // =========================================================================
  const ah = getRegionAnchor('ashen_horizon');
  {
    const altar = createCelestialHeartAltar(
      textures,
      progress.hasLunarHeart,
      progress.hasSolarHeart,
      progress.eyeBeyondOpened,
    );
    altar.position.set(ah.x, 0, ah.z - 6);
    group.add(altar);
    colliders.push({ x: ah.x, z: ah.z - 6, r: 2.2 });
    interactables.push({
      id: 'celestial_heart_altar',
      x: ah.x,
      z: ah.z - 6,
      radius: 3.8,
      label: 'Celestial Heart Altar',
      actionHint: 'Attune Lunar & Solar Hearts',
      kind: 'heart_altar',
    });

    addCampfireAt(ah.x + 8, ah.z + 4, 5.2);
    const brokenTwin = createBrokenTwinNpc(textures);
    brokenTwin.position.set(ah.x - 8, 0, ah.z + 4);
    brokenTwin.rotation.y = 0.7;
    group.add(brokenTwin);
    interactables.push({
      id: 'broken_twin_npc',
      x: ah.x - 8,
      z: ah.z + 4,
      radius: 3.4,
      label: 'The Broken Twin',
      actionHint: 'Speak & Learn Rift Step',
      kind: 'npc',
    });

    enemySpawns.push(
      {
        id: 'ah_ember_knight_1',
        kind: 'ember_knight',
        archetype: 'brute',
        x: ah.x - 16,
        z: ah.z - 10,
        hp: 210,
        damage: 25,
        speed: 4.5,
        aggroRange: 17,
        attackRange: 3.1,
      },
      {
        id: 'ah_dark_mage_1',
        kind: 'astral_dark_mage',
        archetype: 'caster',
        x: ah.x + 15,
        z: ah.z - 12,
        hp: 150,
        damage: 24,
        speed: 4.2,
        aggroRange: 18,
        attackRange: 12.0,
      },
    );
  }

  // Moon's Kingdom (-22, -206) — North across Moonlit Arch Bridge
  const mk = getRegionAnchor('moons_kingdom');
  {
    const dreamTrees: [number, number, number][] = [
      [-16, -12, 1.35], [16, -14, 1.4], [-22, 8, 1.25], [20, 10, 1.3], [0, -24, 1.5],
    ];
    for (const [dx, dz, sc] of dreamTrees) {
      const dt = createSilverDreamTree(sc);
      dt.position.set(mk.x + dx, 0, mk.z + dz);
      group.add(dt);
      colliders.push({ x: mk.x + dx, z: mk.z + dz, r: 1.2 * sc });
    }

    const stair = createFloatingStaircase(textures);
    stair.position.set(mk.x - 12, 0, mk.z + 4);
    group.add(stair);

    const echo = createMemoryEcho(
      'moon_kingdom_memory',
      progress.collectedMemories.includes('moon_kingdom_memory'),
      'Memory of the Third Star',
      [
        'Before the Moon wept silver and the Sun burned crimson, three lights held Gridd in gentle sleep.',
        'When the third was forgotten, the dream began to fracture.',
      ],
    );
    echo.root.position.set(mk.x + 11, 0, mk.z + 6);
    group.add(echo.root);
    memoryEchoes.push(echo);
    interactables.push({
      id: 'memory_moon_kingdom',
      x: mk.x + 11,
      z: mk.z + 6,
      radius: 3.0,
      label: 'Suspended Lunar Memory',
      actionHint: 'Touch Memory Prism',
      kind: 'memory_echo',
      memoryId: 'moon_kingdom_memory',
    });

    if (!progress.defeatedHollowMoon) {
      enemySpawns.push({
        id: 'boss_hollow_moon',
        kind: 'hollow_moon',
        archetype: 'boss',
        x: mk.x,
        z: mk.z - 8,
        hp: 520,
        damage: 27,
        speed: 4.5,
        aggroRange: 20,
        attackRange: 4.2,
        isBoss: true,
        bossName: 'The Hollow Moon',
        bossSubtitle: 'Weeping Sovereign of Silver Dreams',
        rareOreDrop: { moonstone: 4, void_crystal: 2 },
      });
    }
  }

  // Sunken Heaven (326, 36) — Solar Machinery & Hollow Sun
  const sh = getRegionAnchor('sunken_heaven');
  {
    const m1 = createSolarMachinery();
    m1.position.set(sh.x - 12, 0, sh.z - 10);
    group.add(m1);
    solarMachines.push(m1);

    const m2 = createSolarMachinery();
    m2.position.set(sh.x + 12, 0, sh.z - 10);
    group.add(m2);
    solarMachines.push(m2);

    const castleFloat = createInvertedHangingCastle(textures);
    castleFloat.position.set(sh.x, 18, sh.z - 18);
    castleFloat.userData.noGroundSeat = true;
    group.add(castleFloat);
    movingIslands.push({ mesh: castleFloat, baseX: sh.x, baseY: 18, phase: 0.7 });

    if (!progress.defeatedHollowSun) {
      enemySpawns.push({
        id: 'boss_hollow_sun',
        kind: 'hollow_sun',
        archetype: 'boss',
        x: sh.x,
        z: sh.z - 4,
        hp: 540,
        damage: 29,
        speed: 4.6,
        aggroRange: 20,
        attackRange: 4.2,
        isBoss: true,
        bossName: 'The Hollow Sun',
        bossSubtitle: 'Blinding Furnace of Sunken Heaven',
        rareOreDrop: { ember_ore: 4, void_crystal: 2 },
      });
    }
  }

  // The Eye Beyond (196, -202) — North across Celestial Summit Aqueduct
  const eb = getRegionAnchor('the_eye_beyond');
  {
    addShrineAt(eb.x, eb.z + 14, 'shrine_eye_beyond', 'Threshold of the Last Dream');

    const archN = createRuinedArch(textures, 2.0, 0x5c368f);
    archN.position.set(eb.x, 0, eb.z - 18);
    group.add(archN);

    if (!progress.defeatedHollowGaze) {
      enemySpawns.push({
        id: 'boss_hollow_gaze',
        kind: 'hollow_gaze',
        archetype: 'boss',
        x: eb.x,
        z: eb.z - 6,
        hp: 680,
        damage: 31,
        speed: 4.9,
        aggroRange: 22,
        attackRange: 4.6,
        isBoss: true,
        bossName: 'The Hollow Gaze',
        bossSubtitle: 'The Forgotten Third Light of Gridd',
        rareOreDrop: { void_crystal: 5 },
      });
    }
  }

  // =========================================================================
  // 12B. ROAMING CELESTIAL FUSION MINI-BOSSES (Eclipse Conjoined & Crescent Herald)
  // =========================================================================
  {
    // Eclipse Conjoined (Sun + Moon Fusion) roaming the open moonlit crossroads ridge between Whispering Woods & Thornwatch Highlands
    const ecX = 24;
    const ecZ = -48;
    const ecArch = createRuinedArch(textures, 1.45, 0x7d4c2b);
    ecArch.position.set(ecX - 5.5, 0, ecZ - 4.5);
    ecArch.rotation.y = 0.45;
    group.add(ecArch);
    enemySpawns.push({
      id: 'roam_miniboss_eclipse_conjoined',
      kind: 'eclipse_conjoined',
      archetype: 'brute',
      x: ecX,
      z: ecZ,
      hp: 360,
      damage: 24,
      speed: 3.7,
      aggroRange: 20,
      attackRange: 3.6,
      isMiniBoss: true,
      roamRadius: 15,
      bossName: 'Eclipse Conjoined',
      bossSubtitle: 'Twin-Faced Solar-Lunar Abomination',
      cutsceneLines: [
        'A towering celestial silhouette steps out from the moonlit pines — a blazing Sun visage fused beside a weeping Moon face upon one fractured torso.',
        'Golden solar embers and pale lunar gravity coil around its twin cleaver. Brace for solar flare slams and crushing lunar pulls!',
      ],
      trinketDropId: 'trinket_eclipse_heart',
      gearDropId: 'eclipse_twinblade',
      rareOreDrop: { ember_ore: 2, moonstone: 2, void_crystal: 1 },
    });

    // Star-Crowned Dark Crescent Herald roaming the misty astral-river overlook between Mistveil Rivers & Astral Grasslands
    const chX = 132;
    const chZ = -26;
    const chArch = createRuinedArch(textures, 1.5, 0x4b367d);
    chArch.position.set(chX + 5.0, 0, chZ - 4.2);
    chArch.rotation.y = -0.35;
    group.add(chArch);
    enemySpawns.push({
      id: 'roam_miniboss_crescent_herald',
      kind: 'crescent_herald',
      archetype: 'caster',
      x: chX,
      z: chZ,
      hp: 330,
      damage: 23,
      speed: 4.1,
      aggroRange: 21,
      attackRange: 10.5,
      isMiniBoss: true,
      roamRadius: 16,
      bossName: 'Dark Crescent Herald',
      bossSubtitle: 'Star-Crowned Phantom of the Eclipse',
      cutsceneLines: [
        'Six burning stars wheel through sudden midnight fog as a shadowed crescent-crowned figure drifts across the ridge.',
        'Watch the darkening sky — it blinks through shadow-rifts and calls down torrents of falling starlight!',
      ],
      trinketDropId: 'trinket_crescent_crown',
      gearDropId: 'crescent_starstaff',
      rareOreDrop: { moonstone: 3, void_crystal: 2 },
    });
  }

  // =========================================================================
  // 13. SCENIC INTER-REGION ROAD LANTERNS & BOULDERS (Guiding the Eye!)
  // =========================================================================
  const roadLanternWaypoints: [number, number][] = [
    // Whispering Woods -> Hollowbrook Village
    [-16, 4], [-32, 8], [-46, 10],
    // Whispering Woods -> Hermit Watchtower -> Mistveil Bridge
    [16, -2], [32, -6], [46, -8], [72, 0], [82, 4],
    // Whispering Woods -> Rootbound Catacombs
    [-6, -22], [-12, -38], [-18, -54],
    // Mistveil Rivers -> Cosmic Village (Astral Grasslands)
    [136, 4], [164, -6], [192, -14],
    // Hollowbrook -> Ashen Horizon
    [-98, 14], [-140, 15], [-176, 16],
    // Highlands -> Moonlit Bridge
    [16, -124], [-10, -140],
  ];
  for (const [lx, lz] of roadLanternWaypoints) {
    addLanternAt(lx, lz);
    const b = createMossyBoulder(textures, 0.9 + ((Math.abs(lx + lz) % 5) * 0.14), 0x3b6359);
    b.position.set(lx + 4.2, 0, lz - 3.6);
    if (!isDeepRiverWater(b.position.x, b.position.z) && !isInsideAcidPoolZone(b.position.x, b.position.z, 2.0)) {
      group.add(b);
    }
  }

  // =========================================================================
  // 13B. ADDITIONS #1-#4 (Frozen Tomb, Long Stretch, Volcano Citadel, Moonlit Halls)
  // =========================================================================
  const additions = buildWorldAdditions({
    group,
    textures,
    progress,
    colliders,
    interactables,
    enemySpawns,
    braziers,
    campfires,
  });

  // =========================================================================
  // 13B-2. ACT V: 100KM FRONTIER EXPANSION BEYOND FORGOTTEN HALLS
  // =========================================================================
  const frontierOutput = buildFrontierExpansion({
    group,
    textures,
    progress,
    colliders,
    interactables,
    enemySpawns,
    campfires,
  });

  // =========================================================================
  // 13C. CORRUPTED COBBLESTONE PARKOUR & ACID POOLS (Groves & Dimensions)
  // =========================================================================
  const acidParkour = new CorruptedAcidParkourManager(textures, initialQualityTier);
  group.add(acidParkour.root);

  // =========================================================================
  // 14. AUTOMATICALLY SEAT ALL GROUNDED PROPS FLUSH & COLLECT CULLABLE PROPS
  // =========================================================================
  const cullableProps: THREE.Object3D[] = [];
  const cullableLights: { light: THREE.PointLight; baseIntensity: number }[] = [];

  for (const child of group.children) {
    if (child !== skyboxRig.group && !(child instanceof THREE.Light)) {
      if (
        !(child instanceof THREE.Mesh && child.userData?.noGroundSeat) ||
        child.userData?.allowPropCull
      ) {
        cullableProps.push(child);
      }
      child.traverse((sub) => {
        if (sub instanceof THREE.PointLight) {
          cullableLights.push({ light: sub, baseIntensity: sub.intensity });
        }
      });
    }
    if (child.userData && child.userData.noGroundSeat) continue;
    if (child instanceof THREE.Light) continue;
    const gy = groundHeightAt(child.position.x, child.position.z);
    child.position.y += gy;
  }

  // Compute starting spawn point from saved region anchor (default Awakening Glade!)
  const startAnchor = getRegionAnchor(progress.region);
  const spawnX = startAnchor.x;
  const spawnZ = startAnchor.z + (progress.region === 'whispering_woods' ? 4.5 : 8.5);
  const spawnPoint = new THREE.Vector3(spawnX, groundHeightAt(spawnX, spawnZ), spawnZ);

  return {
    group,
    spawnPoint,
    playableRadius: CONTINENT_HALF_W - 18,
    colliders,
    hollowTrees,
    interactables,
    biomeBarriers,
    secretWalls,
    chests,
    braziers,
    oreVeins,
    frostHazards,
    gravityAnchors,
    shiftingStars,
    watchingStatues,
    loopingHouses,
    memoryEchoes,
    movingIslands,
    solarMachines,
    lunarPlatforms,
    orrery,
    enemySpawns,
    catacombGateOpen: true, // Open walk-in dungeon basin (no portal gates!)
    riverCausewayRaised: true, // Physical bridges span all cosmic rivers!
    skyLights,
    skyboxRig,
    campfires,
    groundHeightAt,
    animatedWaterfalls: [...additions.animatedWaterfalls, ...frontierOutput.animatedWaterfalls],
    volcanoBraziers: additions.volcanoBraziers,
    volcanoCages: additions.volcanoCages,
    tombSealingPillars: additions.tombSealingPillars,
    heartOfWinterPedestal: additions.heartOfWinterPedestal,
    lavaQueenAuraShield: additions.lavaQueenAuraShield,
    cullableProps,
    cullableLights,
    acidParkour,
    frontierOutput,
  };
}
