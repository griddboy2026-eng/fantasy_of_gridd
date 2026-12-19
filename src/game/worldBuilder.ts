import * as THREE from 'three';
import type { CorruptedAcidParkourManager } from './acidParkour';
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
  createThemedPortal,
  createTideBell,
  createTownsfolkNpc,
  createTreasureChest,
  createUpwardRiverColumn,
  createVillageCottage,
  createWatchtower,
  createWatchingStatue,
  createWaygate,
  createWorldEchoFragment,
  type BrazierRig,
  type ChestRig,
  type EnemyKind,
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
  createInstancedFoliage,
  createMossyBoulder,
  createOrganicTerrain,
  createRoadSignpost,
  createRuinedArch,
  createStoneBridge,
  createStoneWallSegment,
  getTerrainHeight,
  type CampfireRig,
  type SkyboxRig,
} from './environment';
import type { TexturePack } from './textures';
import { REGION_META, type EnemyArchetype, type OreType, type RegionId, type SavedProgress } from './types';

export interface ColliderCircle {
  x: number;
  z: number;
  r: number;
}

export interface InteractablePoint {
  id: string;
  x: number;
  z: number;
  radius: number;
  label: string;
  actionHint: string;
  kind:
    | 'npc'
    | 'chest'
    | 'monument'
    | 'waygate'
    | 'lab'
    | 'brazier'
    | 'ore_vein'
    | 'tide_bell'
    | 'forge'
    | 'frost_hazard'
    | 'lore_pillar'
    | 'gravity_anchor'
    | 'reality_rift'
    | 'memory_echo'
    | 'heart_altar'
    | 'shrine'
    | 'secret_wall'
    | 'door'
    | 'villager'
    | 'scenario'
    | 'ferry'
    | 'cage'
    | 'shop'
    | 'repair'
    | 'rest'
    | 'alchemy'
    | 'winter_relic'
    | 'lore_relic'
    | 'frontier_spore'
    | 'frontier_hermit'
    | 'frontier_altar'
    | 'dimensional_tear';
  targetRegion?: RegionId;
  chestId?: string;
  oreId?: string;
  memoryId?: string;
  wallId?: string;
  ferryRiverId?: string;
  ferryCost?: number;
  ferryDestX?: number;
  ferryDestZ?: number;
  cageId?: string;
  relicId?: string;
  sporeId?: string;
  tearId?: string;
  yOverride?: number;
  dialogueSpeaker?: string;
  dialogueLines?: string[];
  dialogueAccent?: 'cyan' | 'amber' | 'crimson' | 'violet';
  rewardShards?: number;
  rewardTrust?: number;
}

export interface BiomeBarrierZone {
  id: string;
  x: number;
  z: number;
  radius: number;
  targetRegion: RegionId;
  label: string;
  tone: 'indigo' | 'cyan' | 'amber' | 'crimson' | 'violet';
}

export interface EnemySpawnSpec {
  id: string;
  kind: EnemyKind;
  archetype?: EnemyArchetype;
  warbandId?: string;
  x: number;
  z: number;
  hp: number;
  damage: number;
  speed: number;
  aggroRange: number;
  attackRange: number;
  isBoss?: boolean;
  isMiniBoss?: boolean;
  bossName?: string;
  bossSubtitle?: string;
  cutsceneLines?: string[];
  dropFromSky?: boolean;
  trinketDropId?: string;
  gearDropId?: string;
  roamRadius?: number;
  dormant?: boolean;
  yOverride?: number;
  rareOreDrop?: Partial<Record<OreType, number>>;
}

export interface VolcanoBrazierProp {
  id: string;
  group: THREE.Group;
  flame: THREE.Object3D;
  light: THREE.PointLight;
  x: number;
  z: number;
  y: number;
  cooled: boolean;
}

export interface VolcanoCageProp {
  id: string;
  group: THREE.Group;
  door: THREE.Object3D;
  x: number;
  z: number;
  y: number;
  unlocked: boolean;
}

export interface BuiltRegion {
  group: THREE.Group;
  spawnPoint: THREE.Vector3;
  playableRadius: number;
  colliders: ColliderCircle[];
  hollowTrees: HollowTreeRig[];
  interactables: InteractablePoint[];
  biomeBarriers: BiomeBarrierZone[];
  secretWalls: SecretWallRig[];
  chests: ChestRig[];
  braziers: BrazierRig[];
  oreVeins: OreVeinRig[];
  frostHazards: FrostHazardRig[];
  gravityAnchors: GravityAnchorRig[];
  shiftingStars: ShiftingStarRig[];
  watchingStatues: WatchingStatueRig[];
  loopingHouses: LoopingHouseRig[];
  memoryEchoes: MemoryEchoRig[];
  movingIslands: { mesh: THREE.Object3D; baseX: number; baseY: number; phase: number }[];
  solarMachines: THREE.Group[];
  lunarPlatforms: { mesh: THREE.Mesh; baseX: number; baseZ: number; phase: number }[];
  gazeFractureChasm?: THREE.Mesh;
  gazeStitchedBridge?: THREE.Mesh;
  orrery?: THREE.Group;
  stitchedBridge?: THREE.Mesh;
  observatoryVaultBarrier?: THREE.Mesh;
  enemySpawns: EnemySpawnSpec[];
  catacombGate?: THREE.Mesh;
  catacombGateOpen: boolean;
  riverCausewayGroup?: THREE.Group;
  riverCausewayRaised: boolean;
  skyLights: THREE.Light[];
  skyboxRig: SkyboxRig;
  campfires: CampfireRig[];
  groundHeightAt: (x: number, z: number) => number;
  animatedWaterfalls?: THREE.Mesh[];
  volcanoBraziers?: VolcanoBrazierProp[];
  volcanoCages?: VolcanoCageProp[];
  tombSealingPillars?: THREE.Group;
  heartOfWinterPedestal?: { group: THREE.Group; gem: THREE.Object3D; x: number; z: number };
  lavaQueenAuraShield?: THREE.Mesh;
  cullableProps?: THREE.Object3D[];
  cullableLights?: { light: THREE.PointLight; baseIntensity: number }[];
  acidParkour?: CorruptedAcidParkourManager;
  frontierOutput?: import('./frontierExpansion').FrontierExpansionOutput;
}

export function buildRegionScene(
  region: RegionId,
  textures: TexturePack,
  progress: SavedProgress,
): BuiltRegion {
  const group = new THREE.Group();
  const colliders: ColliderCircle[] = [];
  const hollowTrees: HollowTreeRig[] = [];
  const interactables: InteractablePoint[] = [];
  const biomeBarriers: BiomeBarrierZone[] = [];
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

  const meta = REGION_META[region];

  // Deterministic playable radius per region (computed upfront so organic terrain rim matches exactly)
  const REGION_PLAYABLE_RADIUS: Partial<Record<RegionId, number>> = {
    whispering_woods: 33,
    hermit_watchtower: 24,
    hollowbrook_village: 27,
    rootbound_catacombs: 29,
    mistveil_rivers: 32,
    thornwatch_highlands: 33,
    castle_hollow_kings: 31,
    astral_grasslands: 35,
    forgotten_observatory: 30,
    dim_forgotten_village: 28,
    dim_upside_down: 30,
    dim_endless_cathedral: 32,
    ashen_horizon: 36,
    moons_kingdom: 34,
    sunken_heaven: 33,
    the_eye_beyond: 32,
  };
  let playableRadius = REGION_PLAYABLE_RADIUS[region] ?? 32;
  const groundHeightAt = (x: number, z: number) => getTerrainHeight(region, x, z, playableRadius);

  // Organic undulating PS1-textured terrain with multi-tone vertex-color paths/moss/ridges (zero uniform grid!)
  const ground = createOrganicTerrain(region, textures, playableRadius);
  ground.userData.noGroundSeat = true;
  group.add(ground);

  // GRIDD AESTHETIC SKYBOX: midnight indigo/violet star & nebula dome + distant horizon + watching Moon & Sun FACES!
  const skyboxRig = createGriddSkybox(region, meta.act, textures);
  skyboxRig.group.userData.noGroundSeat = true;
  group.add(skyboxRig.group);

  // Act IV Fractured Overlapping Sky Rifts overhead
  if (meta.act === 4 && region !== 'rootbound_catacombs') {
    [
      [-34, 38, -56, 0.45, 0x4eeeff],
      [4, 42, -62, -0.3, 0xe62e4d],
      [36, 36, -54, 0.62, 0xffa838],
    ].forEach(([rx, ry, rz, rot, col]) => {
      const rift = new THREE.Mesh(
        new THREE.PlaneGeometry(32, 1.1),
        new THREE.MeshBasicMaterial({
          color: col as number,
          fog: false,
          transparent: true,
          opacity: 0.68,
          side: THREE.DoubleSide,
        }),
      );
      rift.position.set(rx as number, ry as number, rz as number);
      rift.rotation.z = rot as number;
      rift.userData.noGroundSeat = true;
      group.add(rift);
    });
  }

  // Balanced warm/cool lighting rig
  const hemiSky =
    region === 'sunken_heaven'
      ? 0xffb35c
      : region === 'moons_kingdom'
        ? 0x6ea8ff
        : region === 'ashen_horizon'
          ? 0x8c4d66
          : region === 'the_eye_beyond'
            ? 0x5c3b8a
            : meta.act === 3
              ? region === 'dim_forgotten_village'
                ? 0x735b7a
                : 0x4b63ad
              : region === 'hollowbrook_village'
                ? 0x5d4c73
                : region === 'mistveil_rivers'
                  ? 0x4b7999
                  : region === 'castle_hollow_kings'
                    ? 0x664994
                    : 0x4b5b9e;
  const hemi = new THREE.HemisphereLight(hemiSky, 0x100d1f, region === 'rootbound_catacombs' ? 0.65 : 0.96);
  group.add(hemi);
  skyLights.push(hemi);

  const keyLight = new THREE.DirectionalLight(
    region === 'sunken_heaven'
      ? 0xffd27a
      : region === 'moons_kingdom'
        ? 0xbce6ff
        : region === 'ashen_horizon'
          ? 0xf59978
          : meta.act === 3
            ? region === 'dim_forgotten_village'
              ? 0xf2ba7c
              : 0xa6c8ff
            : region === 'hollowbrook_village'
              ? 0xf2ba7c
              : 0x8ea4e6,
    region === 'rootbound_catacombs' ? 0.75 : region === 'sunken_heaven' ? 1.65 : 1.38,
  );
  keyLight.position.set(-18, 28, 16);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -30;
  keyLight.shadow.camera.right = 30;
  keyLight.shadow.camera.top = 30;
  keyLight.shadow.camera.bottom = -30;
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 85;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  group.add(keyLight);
  skyLights.push(keyLight);

  let spawnPoint = new THREE.Vector3(0, 0, 12);
  let catacombGate: THREE.Mesh | undefined;
  let catacombGateOpen = false;
  let riverCausewayGroup: THREE.Group | undefined;
  let orrery: THREE.Group | undefined;
  let stitchedBridge: THREE.Mesh | undefined;
  let observatoryVaultBarrier: THREE.Mesh | undefined;
  let gazeFractureChasm: THREE.Mesh | undefined;
  let gazeStitchedBridge: THREE.Mesh | undefined;
  const riverCausewayRaised = progress.riverCausewayRaised;

  // =========================================================================
  // ACT I & ACT II REGIONS (preserved intact)
  // =========================================================================
  if (region === 'whispering_woods') {
    spawnPoint = new THREE.Vector3(0, 0, 12.5);
    playableRadius = 33;

    const monument = createAwakeningMonument(textures);
    monument.position.set(0, 0, 7.5);
    group.add(monument);
    colliders.push({ x: 0, z: 7.5, r: 2.3 });
    interactables.push({
      id: 'awakening_monument',
      x: 0,
      z: 7.5,
      radius: 4.1,
      label: 'Awakening Stone Monument',
      actionHint: 'Inspect the Celestial Engravings',
      kind: 'monument',
    });
    const monLight = new THREE.PointLight(0x22e6ff, 4.2, 14, 1.6);
    monLight.position.set(0, 3.3, 8.6);
    group.add(monLight);

    for (let i = 0; i < 34; i++) {
      const ang = (i / 34) * Math.PI * 2;
      const dist = 34.5 + (i % 3) * 2.4;
      const tree = createHollowFacedTree(textures, 1.15 + (i % 3) * 0.2, false);
      tree.root.position.set(Math.cos(ang) * dist, 0, Math.sin(ang) * dist);
      group.add(tree.root);
    }

    const hollowCoords: [number, number, number][] = [
      [-8.5, 4.5, 1.05],
      [9.0, 4.2, 1.0],
      [-13.5, -3.0, 1.12],
      [13.0, -4.5, 1.08],
      [-7.5, -11.5, 1.0],
      [8.2, -12.0, 1.1],
      [-18.0, 10.5, 1.15],
      [17.5, 11.2, 1.05],
    ];
    hollowCoords.forEach(([x, z, s], idx) => {
      const tree = createHollowFacedTree(textures, s, true);
      tree.root.position.set(x, 0, z);
      tree.facePivot.rotation.y = idx * 1.1;
      group.add(tree.root);
      hollowTrees.push(tree);
      colliders.push({ x, z, r: 0.95 * s });
    });

    [
      [-5.2, 9.2, true],
      [5.6, 8.8, false],
      [-11.2, 0.5, true],
      [-19.5, -6.5, true],
      [18.5, -8.0, true],
    ].forEach(([x, z, hasLight], i) => {
      const cluster = createGlowingMushroomCluster(0.95 + (i % 2) * 0.25);
      cluster.position.set(x as number, 0, z as number);
      group.add(cluster);
      if (hasLight) {
        const pt = new THREE.PointLight(0x22e6ff, 3.0, 10, 1.8);
        pt.position.set(x as number, 1.1, z as number);
        group.add(pt);
      }
    });

    const chest1 = createTreasureChest(
      'woods_shrine_chest',
      progress.openedChests.includes('woods_shrine_chest'),
      '35 Moon Shards, Pale Dew, 1 Moonstone & Moss-Carved Lantern Charm',
      35,
      1,
      'Echo of the Great Blinking',
      '“When the sky blinked once, half the forest forgot it was awake.”',
      { moonstone: 1 },
      'trinket_moss_lantern',
    );
    chest1.root.position.set(-20.5, 0, -6.5);
    group.add(chest1.root);
    chests.push(chest1);
    colliders.push({ x: -20.5, z: -6.5, r: 0.9 });
    interactables.push({
      id: 'chest_woods_shrine',
      x: -20.5,
      z: -6.5,
      radius: 2.6,
      label: 'Hidden Shrine Chest',
      actionHint: 'Open Chest',
      kind: 'chest',
      chestId: chest1.id,
    });

    // Secret Cave Outcrop sealed behind an Illusionary Wall (Micro-Puzzle!)
    const caveOutcrop = createCaveOutcrop(textures);
    caveOutcrop.position.set(19.5, 0, -17.5);
    caveOutcrop.rotation.y = -0.45;
    group.add(caveOutcrop);

    const woodsIllusionWall = createSecretWall(
      'wall_woods_illusion',
      'illusionary',
      18.6,
      -15.6,
      textures,
      progress.brokenWalls.includes('wall_woods_illusion'),
      'Illusionary Moss Veil dissolved — Secret Woodland Cave revealed!',
    );
    woodsIllusionWall.root.rotation.y = -0.45;
    group.add(woodsIllusionWall.root);
    secretWalls.push(woodsIllusionWall);
    if (!woodsIllusionWall.broken) {
      interactables.push({
        id: 'wall_woods_illusion',
        x: 18.6,
        z: -15.6,
        radius: 3.1,
        label: 'Shimmering Moss Wall',
        actionHint: 'Dispel Illusion (Slash or Interact)',
        kind: 'secret_wall',
        wallId: 'wall_woods_illusion',
      });
    }

    const secretCaveChest = createTreasureChest(
      'woods_secret_cave_chest',
      progress.openedChests.includes('woods_secret_cave_chest'),
      'Cracked Moon-Glass Lens (Trinket) & Rootbound Relic Spear',
      50,
      1,
      'Hidden Ranger Cache',
      '“Behind false bark sleeps the lens that spots every lie carved in stone.”',
      { ancient_iron: 2 },
      'trinket_moonglass_lens',
      'hollow_secret_spear',
    );
    secretCaveChest.root.position.set(19.8, 0, -18.8);
    group.add(secretCaveChest.root);
    chests.push(secretCaveChest);
    interactables.push({
      id: 'chest_woods_secret_cave',
      x: 19.8,
      z: -18.8,
      radius: 2.6,
      label: 'Secret Cave Relic Chest',
      actionHint: 'Claim Relic & Trinket',
      kind: 'chest',
      chestId: secretCaveChest.id,
    });

    // Seamless Invisible Biome Barriers along East & West Forest Roads (framed by ruined stone arches & lantern posts!)
    const eastArch = createRuinedArch(textures, 1.1, 0x2d665c);
    eastArch.position.set(25.8, 0, 5.0);
    eastArch.rotation.y = Math.PI / 2;
    const westArch = createRuinedArch(textures, 1.1, 0x3a6152);
    westArch.position.set(-25.8, 0, 6.0);
    westArch.rotation.y = Math.PI / 2;
    const northArch = createRuinedArch(textures, 1.05, 0x2a5459);
    northArch.position.set(0, 0, -24.0);
    group.add(eastArch, westArch, northArch);

    const eastLantern = createAmberLanternPost();
    eastLantern.position.set(23.5, 0, 2.2);
    const westLantern = createAmberLanternPost();
    westLantern.position.set(-23.5, 0, 3.2);
    const roadSign = createRoadSignpost(textures, 0x6ef2ff);
    roadSign.position.set(3.8, 0, 6.2);
    roadSign.rotation.y = -0.35;
    group.add(eastLantern, westLantern, roadSign);

    // Warm woodland traveler's camp & weathered ruins flanking the Awakening Glade
    const woodsCamp = createCampfire(textures, 0.4);
    woodsCamp.root.position.set(-4.6, 0, 11.4);
    group.add(woodsCamp.root);
    campfires.push(woodsCamp);
    const woodsBarrels = createBarrelCluster(textures, 0.95);
    woodsBarrels.position.set(-6.4, 0, 12.6);
    woodsBarrels.rotation.y = 0.6;
    group.add(woodsBarrels);

    const ruinedWallL = createStoneWallSegment(textures, 6.5, 2.1, true);
    ruinedWallL.position.set(-14.5, 0, 14.2);
    ruinedWallL.rotation.y = 0.42;
    const ruinedWallR = createStoneWallSegment(textures, 6.2, 2.0, true);
    ruinedWallR.position.set(14.8, 0, 13.5);
    ruinedWallR.rotation.y = -0.38;
    group.add(ruinedWallL, ruinedWallR);

    [
      [-9.5, 13.5, 1.15],
      [10.2, 12.2, 0.95],
      [-16.2, -12.8, 1.35],
      [15.4, -2.5, 1.05],
      [-5.8, -16.8, 1.2],
      [6.4, -17.5, 0.92],
    ].forEach(([bx, bz, bs]) => {
      const b = createMossyBoulder(textures, bs, 0x3b3e5c, 0x2b635e);
      b.position.set(bx, 0, bz);
      b.rotation.y = bx * 0.7;
      group.add(b);
    });

    biomeBarriers.push(
      {
        id: 'barrier_woods_to_watchtower',
        x: 27.5,
        z: 5,
        radius: 3.8,
        targetRegion: 'hermit_watchtower',
        label: "Blue Hermit's Watchtower",
        tone: 'cyan',
      },
      {
        id: 'barrier_woods_to_village',
        x: -27.5,
        z: 6,
        radius: 3.8,
        targetRegion: 'hollowbrook_village',
        label: 'Hollowbrook Village',
        tone: 'amber',
      },
    );

    // Destination-Matched Crypt Portal to Rootbound Catacombs
    const gateCatacombs = createThemedPortal('crypt');
    gateCatacombs.position.set(0, 0, -29.5);
    group.add(gateCatacombs);
    interactables.push({
      id: 'gate_to_catacombs',
      x: 0,
      z: -29.5,
      radius: 3.4,
      label: 'Rootbound Catacombs',
      actionHint: 'Descend into Catacombs',
      kind: 'waygate',
      targetRegion: 'rootbound_catacombs',
    });

    // Dense woodland patrols + Chokepoint Mini-Boss Ashen Vanguard Captain & coordinated warband
    enemySpawns.push(
      { id: 'woods_skel_1', kind: 'forest_skeleton', warbandId: 'woods_vanguard', x: -10.5, z: -3.5, hp: 46, damage: 11, speed: 3.2, aggroRange: 11.5, attackRange: 1.9 },
      { id: 'woods_wolf_1', kind: 'corrupted_wolf', archetype: 'swarmer', warbandId: 'woods_vanguard', x: -11.5, z: -7.5, hp: 38, damage: 11, speed: 5.0, aggroRange: 12.0, attackRange: 1.9 },
      { id: 'woods_wolf_2', kind: 'corrupted_wolf', archetype: 'swarmer', x: 12.2, z: -6.5, hp: 38, damage: 12, speed: 5.0, aggroRange: 11.5, attackRange: 1.9 },
      { id: 'woods_cultist_1', kind: 'dark_apprentice', archetype: 'caster', warbandId: 'woods_vanguard', x: -17.5, z: -7.2, hp: 44, damage: 12, speed: 3.0, aggroRange: 13.0, attackRange: 11.5 },
      { id: 'woods_spirit_1', kind: 'shadow_spirit', archetype: 'swarmer', x: 14.5, z: -12.0, hp: 42, damage: 13, speed: 3.8, aggroRange: 11.5, attackRange: 2.3 },
      {
        id: 'miniboss_ashen_captain',
        kind: 'possessed_warrior',
        archetype: 'shield_guard',
        warbandId: 'woods_vanguard',
        x: -14.2,
        z: -5.2,
        hp: 135,
        damage: 16,
        speed: 3.4,
        aggroRange: 12.5,
        attackRange: 2.4,
        isMiniBoss: true,
        bossName: 'Ashen Vanguard Captain',
        bossSubtitle: 'Woodland Chokepoint Mini-Boss · Shield Warband',
        trinketDropId: 'trinket_vanguard_crest',
        rareOreDrop: { ancient_iron: 1 },
        cutsceneLines: [
          'A shielded vanguard locks down the woodland trail as corrupted wolves circle and a dark apprentice weaves wards behind him.',
          'Hold Attack for a Charged Heavy or time your Parry to shatter his iron guard!',
        ],
      },
    );

    if (!progress.defeatedHollowStag) {
      enemySpawns.push({
        id: 'boss_hollow_stag',
        kind: 'hollow_stag',
        x: 0,
        z: -18.5,
        hp: 195,
        damage: 18,
        speed: 4.4,
        aggroRange: 12.5,
        attackRange: 3.0,
        isBoss: true,
        bossName: 'The Hollow Stag',
        bossSubtitle: 'Act I Mini-Boss · Antler Glade',
        trinketDropId: 'trinket_hollow_antler',
      });
    }
  } else if (region === 'hermit_watchtower') {
    spawnPoint = new THREE.Vector3(0, 0, 14);
    playableRadius = 24;
    const tower = createWatchtower(textures);
    tower.position.set(0, 0, -4.5);
    group.add(tower);
    colliders.push({ x: 0, z: -8.0, r: 4.2 });
    const hermit = createBlueHermitNpc(textures);
    hermit.position.set(0, 0, -0.5);
    group.add(hermit);
    colliders.push({ x: 0, z: -0.5, r: 0.85 });
    interactables.push({
      id: 'blue_hermit_npc',
      x: 0,
      z: -0.5,
      radius: 3.4,
      label: 'The Blue Hermit',
      actionHint: progress.hasEmberSpark ? 'Speak with Blue Hermit' : 'Learn Ember Spark (Rapid Spell)',
      kind: 'npc',
    });
    const practiceBrazier = createBrazier('watchtower_brazier', progress.ignitedBraziers.includes('watchtower_brazier'));
    practiceBrazier.root.position.set(5.5, 0, 3.2);
    group.add(practiceBrazier.root);
    braziers.push(practiceBrazier);
    colliders.push({ x: 5.5, z: 3.2, r: 0.85 });

    // Seamless invisible forest return trail framed by ruined archway & lantern
    const watchArch = createRuinedArch(textures, 1.05, 0x2e6463);
    watchArch.position.set(0, 0, 18.8);
    const trailPost = createAmberLanternPost();
    trailPost.position.set(-3.2, 0, 17.5);
    const watchCamp = createCampfire(textures, 1.2);
    watchCamp.root.position.set(-5.8, 0, 4.2);
    campfires.push(watchCamp);
    const watchBarrels = createBarrelCluster(textures, 1.0);
    watchBarrels.position.set(-7.5, 0, 2.5);
    const watchWallL = createStoneWallSegment(textures, 7.2, 2.2, true);
    watchWallL.position.set(-12.5, 0, -5.5);
    watchWallL.rotation.y = 1.2;
    const watchWallR = createStoneWallSegment(textures, 7.2, 2.2, true);
    watchWallR.position.set(12.5, 0, -5.5);
    watchWallR.rotation.y = -1.2;
    group.add(watchArch, trailPost, watchCamp.root, watchBarrels, watchWallL, watchWallR);
    [
      [-10.5, 9.5, 1.1],
      [11.2, 8.8, 1.25],
      [9.5, -11.5, 1.15],
    ].forEach(([bx, bz, bs]) => {
      const b = createMossyBoulder(textures, bs, 0x414666, 0x2e6661);
      b.position.set(bx, 0, bz);
      group.add(b);
    });
    biomeBarriers.push({
      id: 'barrier_watchtower_to_woods',
      x: 0,
      z: 20.5,
      radius: 3.6,
      targetRegion: 'whispering_woods',
      label: 'Whispering Woods',
      tone: 'indigo',
    });
  } else if (region === 'hollowbrook_village') {
    spawnPoint = new THREE.Vector3(0, 0, 16);
    playableRadius = 27;
    // Sculpted crenellated stone perimeter walls (replaces plain box slabs!) + grand South Gate Arch
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      if (Math.abs(ang - Math.PI * 0.5) < 0.28) continue;
      const seg = createStoneWallSegment(textures, 9.6, 3.1, i % 5 === 0);
      seg.position.set(Math.cos(ang) * 28.2, 0, Math.sin(ang) * 28.2);
      seg.rotation.y = -ang + Math.PI / 2;
      group.add(seg);
    }
    const villageGate = createRuinedArch(textures, 1.25, 0x3b5c4d);
    villageGate.position.set(0, 0, 22.8);
    const villageCamp = createCampfire(textures, 0.9);
    villageCamp.root.position.set(0, 0, 2.2);
    campfires.push(villageCamp);
    const smithyBarrels = createBarrelCluster(textures, 1.05);
    smithyBarrels.position.set(14.0, 0, 2.8);
    smithyBarrels.rotation.y = -0.8;
    const stallBarrels = createBarrelCluster(textures, 0.95);
    stallBarrels.position.set(-11.2, 0, 11.4);
    stallBarrels.rotation.y = 0.5;
    const villageSign = createRoadSignpost(textures, 0xffbe5c);
    villageSign.position.set(-4.2, 0, 17.6);
    group.add(villageGate, villageCamp.root, smithyBarrels, stallBarrels, villageSign);
    [
      [-13.5, -9.0, Math.PI / 3, true],
      [13.5, -9.5, -Math.PI / 3, true],
      [-14.5, 9.5, Math.PI * 0.45, false],
      [14.5, 8.5, -Math.PI * 0.45, true],
    ].forEach(([x, z, rot, lit]) => {
      const c = createVillageCottage(textures, lit as boolean);
      c.position.set(x as number, 0, z as number);
      c.rotation.y = rot as number;
      group.add(c);
      colliders.push({ x: x as number, z: z as number, r: 3.1 });
    });
    [
      [-6.5, 6.5],
      [6.5, 6.5],
      [-7.0, -7.5],
      [7.0, -7.5],
    ].forEach(([x, z]) => {
      const post = createAmberLanternPost();
      post.position.set(x, 0, z);
      group.add(post);
      const l = new THREE.PointLight(0xe69a45, 5.0, 15, 1.6);
      l.position.set(x + 0.4, 3.0, z);
      group.add(l);
      skyLights.push(l);
    });

    // Naturally Spread Settlement NPCs (NEVER clumped together!)
    // 1. Elder Maren — Northern Square
    const elder = createElderNpc(textures);
    elder.position.set(0, 0, -11.5);
    group.add(elder);
    colliders.push({ x: 0, z: -11.5, r: 0.8 });
    interactables.push({
      id: 'village_elder_npc',
      x: 0,
      z: -11.5,
      radius: 3.4,
      label: 'Elder Maren',
      actionHint: progress.ownedTrinkets.includes('trinket_hearth_seal')
        ? 'Speak with Elder Maren'
        : 'Speak / Receive Hearth Favor',
      kind: 'npc',
    });

    // 2. Reeve Aldric — Western Watchwall (Questgiver for Night of Ash)
    const reeve = createTownsfolkNpc(textures, 'reeve');
    reeve.position.set(-16.5, 0, 0.5);
    reeve.rotation.y = Math.PI / 2;
    group.add(reeve);
    colliders.push({ x: -16.5, z: 0.5, r: 0.9 });
    interactables.push({
      id: 'hollowbrook_reeve_npc',
      x: -16.5,
      z: 0.5,
      radius: 3.5,
      label: 'Reeve Aldric (Questgiver)',
      actionHint: 'Oath of Hollowbrook · Defend Night of Ash',
      kind: 'npc',
    });

    // 3. Old Torven — Eastern Smithy Anvil (Repairs & Armor/Weapon Forge!)
    const torven = createTownsfolkNpc(textures, 'torven');
    torven.position.set(16.5, 0, -1.0);
    torven.rotation.y = -Math.PI / 2;
    group.add(torven);
    colliders.push({ x: 16.5, z: -1.0, r: 1.3 });
    interactables.push({
      id: 'hollowbrook_torven_forge',
      x: 16.5,
      z: -1.0,
      radius: 3.8,
      label: 'Old Torven · Village Smithy',
      actionHint: 'Repair Armor & Forge Gear',
      kind: 'forge',
    });

    // 4. Craftswoman Orla — Southern Lantern Curio Stall (Crafts Trinkets from Rare Materials!)
    const orla = createTownsfolkNpc(textures, 'craftswoman');
    orla.position.set(-8.5, 0, 12.5);
    orla.rotation.y = 0.65;
    group.add(orla);
    colliders.push({ x: -8.5, z: 12.5, r: 1.2 });
    interactables.push({
      id: 'hollowbrook_orla_npc',
      x: -8.5,
      z: 12.5,
      radius: 3.6,
      label: 'Craftswoman Orla',
      actionHint: progress.ownedTrinkets.includes('trinket_orla_prism')
        ? 'Speak with Orla'
        : 'Craft Filigree Prism Trinket (1 Moonstone)',
      kind: 'npc',
    });

    // 5. Lantern-Keeper Lyra — Recruitable Companion at the Southeastern Archway!
    if (!progress.companionRecruited) {
      const lyra = createCompanionModel(textures);
      lyra.root.position.set(9.5, 0, 12.0);
      lyra.root.rotation.y = -0.65;
      group.add(lyra.root);
      colliders.push({ x: 9.5, z: 12.0, r: 0.85 });
      interactables.push({
        id: 'companion_lyra_npc',
        x: 9.5,
        z: 12.0,
        radius: 3.6,
        label: 'Lantern-Keeper Lyra',
        actionHint: 'Invite Companion to Join Quest',
        kind: 'npc',
      });
    }

    // Breakable Cellar Wall in Northeast Corner hiding Smuggler's Cache
    const cellarWall = createSecretWall(
      'wall_hollowbrook_cellar',
      'breakable',
      15.5,
      -16.5,
      textures,
      progress.brokenWalls.includes('wall_hollowbrook_cellar'),
      'Cracked masonry crumbled — Abandoned Hollowbrook Smuggler Vault open!',
    );
    cellarWall.root.rotation.y = -0.5;
    group.add(cellarWall.root);
    secretWalls.push(cellarWall);
    if (!cellarWall.broken) {
      interactables.push({
        id: 'wall_hollowbrook_cellar',
        x: 15.5,
        z: -16.5,
        radius: 3.1,
        label: 'Cracked Stone Wall',
        actionHint: 'Shatter Wall (Slash / Ember Spark)',
        kind: 'secret_wall',
        wallId: 'wall_hollowbrook_cellar',
      });
    }
    const cellarChest = createTreasureChest(
      'hollowbrook_cellar_chest',
      progress.openedChests.includes('hollowbrook_cellar_chest'),
      '60 Moon Shards, 2 Ancient Iron & 1 Moonstone',
      60,
      2,
      'Smuggler’s Ledger',
      '“Keep the ancient iron hidden till the smiths return.”',
      { ancient_iron: 2, moonstone: 1 },
    );
    cellarChest.root.position.set(17.5, 0, -19.0);
    group.add(cellarChest.root);
    chests.push(cellarChest);
    interactables.push({
      id: 'chest_hollowbrook_cellar',
      x: 17.5,
      z: -19.0,
      radius: 2.6,
      label: 'Smuggler Vault Chest',
      actionHint: 'Open Chest',
      kind: 'chest',
      chestId: cellarChest.id,
    });

    // Seamless Road Barrier returning to Whispering Woods
    biomeBarriers.push({
      id: 'barrier_village_to_woods',
      x: 0,
      z: 23.5,
      radius: 3.8,
      targetRegion: 'whispering_woods',
      label: 'Whispering Woods',
      tone: 'indigo',
    });
  } else if (region === 'rootbound_catacombs') {
    spawnPoint = new THREE.Vector3(0, 0, 21);
    playableRadius = 29;
    const stoneMat = new THREE.MeshStandardMaterial({ map: textures.weatheredStone, color: 0x2e2a45, roughness: 0.9, flatShading: true });
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(10.8, 7.5, 1.8), stoneMat);
      wall.position.set(Math.cos(a) * 30.2, 3.75, Math.sin(a) * 30.2);
      wall.rotation.y = -a + Math.PI / 2;
      group.add(wall);
    }
    const b1Lit = progress.ignitedBraziers.includes('catacomb_brazier_left');
    const b2Lit = progress.ignitedBraziers.includes('catacomb_brazier_right');
    catacombGateOpen = b1Lit && b2Lit;
    const brazierL = createBrazier('catacomb_brazier_left', b1Lit);
    brazierL.root.position.set(-5.2, 0, -1.5);
    const brazierR = createBrazier('catacomb_brazier_right', b2Lit);
    brazierR.root.position.set(5.2, 0, -1.5);
    group.add(brazierL.root, brazierR.root);
    braziers.push(brazierL, brazierR);
    colliders.push({ x: -5.2, z: -1.5, r: 0.85 }, { x: 5.2, z: -1.5, r: 0.85 });

    const dividerL = new THREE.Mesh(new THREE.BoxGeometry(22, 6.2, 1.5), stoneMat);
    dividerL.position.set(-14.5, 3.1, -4.5);
    const dividerR = new THREE.Mesh(new THREE.BoxGeometry(22, 6.2, 1.5), stoneMat);
    dividerR.position.set(14.5, 3.1, -4.5);
    group.add(dividerL, dividerR);

    catacombGate = new THREE.Mesh(
      new THREE.BoxGeometry(7.0, 5.2, 0.55),
      new THREE.MeshStandardMaterial({ color: 0x4b4e69, roughness: 0.42, metalness: 0.8, flatShading: true }),
    );
    catacombGate.position.set(0, catacombGateOpen ? -5.0 : 2.6, -4.5);
    group.add(catacombGate);

    // Breakable Crypt Wall hiding Secret Ossuary Chest (Dewdrop Phial Casual Trinket!)
    const cataWall = createSecretWall(
      'wall_catacomb_secret',
      'breakable',
      -19.0,
      7.5,
      textures,
      progress.brokenWalls.includes('wall_catacomb_secret'),
      'Crypt wall shattered — Hidden Alchemist Reliquary exposed!',
    );
    cataWall.root.rotation.y = Math.PI / 2;
    group.add(cataWall.root);
    secretWalls.push(cataWall);
    if (!cataWall.broken) {
      interactables.push({
        id: 'wall_catacomb_secret',
        x: -19.0,
        z: 7.5,
        radius: 3.1,
        label: 'Cracked Crypt Wall',
        actionHint: 'Break Wall (Slash / Ember Spark)',
        kind: 'secret_wall',
        wallId: 'wall_catacomb_secret',
      });
    }
    const cataSecretChest = createTreasureChest(
      'catacomb_secret_chest',
      progress.openedChests.includes('catacomb_secret_chest'),
      'Dewdrop Phial Charm (Trinket) & 45 Moon Shards',
      45,
      2,
      'Catacomb Apothecary',
      '“Even underground, pale dew remembers the moon.”',
      { ember_ore: 1 },
      'trinket_dewdrop_phial',
    );
    cataSecretChest.root.position.set(-22.8, 0, 7.5);
    group.add(cataSecretChest.root);
    chests.push(cataSecretChest);
    interactables.push({
      id: 'chest_catacomb_secret',
      x: -22.8,
      z: 7.5,
      radius: 2.6,
      label: 'Reliquary Chest',
      actionHint: 'Open Chest',
      kind: 'chest',
      chestId: cataSecretChest.id,
    });

    const lab = createMageLabProp();
    lab.position.set(17.5, 0, 7.0);
    group.add(lab);
    colliders.push({ x: 17.5, z: 7.0, r: 1.9 });
    interactables.push({ id: 'abandoned_mage_lab', x: 17.5, z: 7.0, radius: 3.4, label: 'Abandoned Mage Lab', actionHint: 'Examine Notes', kind: 'lab' });

    const ascendGate = createThemedPortal('forest');
    ascendGate.position.set(0, 0, 25.5);
    group.add(ascendGate);
    interactables.push({ id: 'catacombs_to_woods', x: 0, z: 25.5, radius: 3.2, label: 'Whispering Woods', actionHint: 'Return to Surface', kind: 'waygate', targetRegion: 'whispering_woods' });

    // Connected Act II Passage beyond The Gravekeeper!
    if (progress.defeatedGravekeeper) {
      const act2Pass = createThemedPortal('lunar');
      act2Pass.position.set(0, 0, -25.8);
      group.add(act2Pass);
      interactables.push({
        id: 'catacombs_to_mistveil',
        x: 0,
        z: -25.8,
        radius: 3.6,
        label: 'Act II · The Mistveil Rivers',
        actionHint: 'Cross Northern Mist Pass',
        kind: 'waygate',
        targetRegion: 'mistveil_rivers',
      });
    }

    // Catacombs Gate Chokepoint: Hollow Cultist Captain + Shield Skeletons & Giant Cave Bats
    enemySpawns.push(
      { id: 'cata_shield_1', kind: 'armored_skeleton', archetype: 'shield_guard', warbandId: 'cata_cult', x: -4.2, z: 6.5, hp: 64, damage: 14, speed: 3.1, aggroRange: 12.0, attackRange: 2.0 },
      { id: 'cata_shield_2', kind: 'armored_skeleton', archetype: 'shield_guard', warbandId: 'cata_cult', x: 4.2, z: 6.8, hp: 64, damage: 14, speed: 3.1, aggroRange: 12.0, attackRange: 2.0 },
      { id: 'cata_bat_1', kind: 'giant_bat', archetype: 'swarmer', warbandId: 'cata_cult', x: -9.5, z: 9.0, hp: 36, damage: 10, speed: 5.4, aggroRange: 12.5, attackRange: 1.85 },
      { id: 'cata_bat_2', kind: 'giant_bat', archetype: 'swarmer', warbandId: 'cata_cult', x: 9.5, z: 9.2, hp: 36, damage: 10, speed: 5.4, aggroRange: 12.5, attackRange: 1.85 },
      {
        id: 'miniboss_cultist_captain',
        kind: 'rogue_dark_mage',
        archetype: 'caster',
        warbandId: 'cata_cult',
        x: 0,
        z: 3.2,
        hp: 145,
        damage: 17,
        speed: 3.2,
        aggroRange: 13.5,
        attackRange: 12.0,
        isMiniBoss: true,
        bossName: 'Hollow Cultist Captain',
        bossSubtitle: 'Catacomb Gate Mini-Boss · Shield & Bat Warband',
        trinketDropId: 'trinket_cultist_idol',
        rareOreDrop: { moonstone: 1 },
        cutsceneLines: [
          'Before the sealed ossuary gate, the Hollow Cultist Captain rallies armored skeletons while cave bats dive from the vaults.',
          'Break through the frontline shields or blink past them to disrupt his dark rituals!',
        ],
      },
    );
    if (!progress.defeatedGravekeeper) {
      enemySpawns.push({
        id: 'boss_gravekeeper',
        kind: 'gravekeeper',
        x: 0,
        z: -16.5,
        hp: 250,
        damage: 21,
        speed: 3.6,
        aggroRange: 14.5,
        attackRange: 3.4,
        isBoss: true,
        bossName: 'The Gravekeeper',
        bossSubtitle: 'Act I Boss · Rootbound Pit',
        trinketDropId: 'trinket_bone_bell',
      });
    }
  } else if (region === 'mistveil_rivers') {
    spawnPoint = new THREE.Vector3(0, 0, 21.5);
    playableRadius = 32;
    const stoneMat = new THREE.MeshStandardMaterial({ map: textures.weatheredStone, color: 0x3b4d63, roughness: 0.88, flatShading: true });
    const southBank = new THREE.Mesh(new THREE.CylinderGeometry(16, 17.5, 0.45, 14), stoneMat);
    southBank.position.set(-2, 0.02, 16);
    southBank.userData.noGroundSeat = true;
    const bridgeDeck = createStoneBridge(textures, 19.5, 6.2);
    bridgeDeck.position.set(-2, 0.0, 1.5);
    bridgeDeck.userData.noGroundSeat = true;
    const riverArchS = createRuinedArch(textures, 1.1, 0x2d5e66);
    riverArchS.position.set(-2, 0, 11.4);
    const riverCamp = createCampfire(textures, 1.7);
    riverCamp.root.position.set(-8.2, 0, 15.5);
    campfires.push(riverCamp);
    const riverBarrels = createBarrelCluster(textures, 1.0);
    riverBarrels.position.set(-10.4, 0, 14.2);
    group.add(southBank, bridgeDeck, riverArchS, riverCamp.root, riverBarrels);
    [
      [-12.5, 6.5, 1.35],
      [9.5, 7.2, 1.2],
      [-14.0, -9.5, 1.45],
      [6.8, -14.5, 1.1],
    ].forEach(([bx, bz, bs]) => {
      const b = createMossyBoulder(textures, bs, 0x35475e, 0x296369);
      b.position.set(bx, 0, bz);
      group.add(b);
    });

    const bell = createTideBell(textures);
    bell.position.set(0.8, 0.4, -2.5);
    group.add(bell);
    colliders.push({ x: 0.8, z: -2.5, r: 0.9 });
    interactables.push({
      id: 'mist_tide_bell',
      x: 0.8,
      z: -2.5,
      radius: 3.1,
      label: 'Ancient Mist Tide Bell',
      actionHint: riverCausewayRaised ? 'Causeway Raised' : 'Ring Bell to Calm Mist Surge',
      kind: 'tide_bell',
    });

    riverCausewayGroup = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const slab = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.0, 0.65, 6), stoneMat);
      slab.position.set(THREE.MathUtils.lerp(2.5, 13.5, t), 0.05, THREE.MathUtils.lerp(-5.0, -12.5, t));
      riverCausewayGroup.add(slab);
    }
    riverCausewayGroup.position.y = riverCausewayRaised ? 0.12 : -1.55;
    group.add(riverCausewayGroup);

    const seerIsland = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 8.8, 0.65, 10), stoneMat);
    seerIsland.position.set(17.5, 0.05, -16.0);
    const seer = createRiverSeerNpc(textures);
    seer.position.set(17.5, 0.35, -16.5);
    group.add(seerIsland, seer);
    colliders.push({ x: 17.5, z: -16.5, r: 0.9 });
    interactables.push({
      id: 'river_seer_npc',
      x: 17.5,
      z: -16.5,
      radius: 3.8,
      label: 'The River Seer',
      actionHint: progress.hasFrostVeil ? 'Speak with The River Seer' : 'Learn Spell 02: Frost Veil',
      kind: 'npc',
    });

    const boat1 = createAbandonedBoat(textures);
    boat1.position.set(13.5, 0.05, 9.5);
    boat1.rotation.y = 0.65;
    group.add(boat1);

    const riverChest = createTreasureChest(
      'mistveil_river_chest',
      progress.openedChests.includes('mistveil_river_chest'),
      'Tideworn River Coin (Trinket) & 50 Moon Shards',
      50,
      1,
      'Drowned Ferryman’s Purse',
      '“Mist carries memory downstream—and coins that never rust.”',
      { moonstone: 1 },
      'trinket_tideworn_coin',
    );
    riverChest.root.position.set(11.8, 0.1, 10.5);
    group.add(riverChest.root);
    chests.push(riverChest);
    interactables.push({
      id: 'chest_mistveil_river',
      x: 11.8,
      z: 10.5,
      radius: 2.8,
      label: 'Submerged Ferryman Chest',
      actionHint: 'Open Chest',
      kind: 'chest',
      chestId: riverChest.id,
    });

    // Seamless invisible biome barriers connecting Mistveil Rivers ↔ Catacombs & Highlands
    biomeBarriers.push(
      {
        id: 'barrier_mistveil_to_highlands',
        x: -8,
        z: -26.0,
        radius: 4.0,
        targetRegion: 'thornwatch_highlands',
        label: 'Thornwatch Highlands',
        tone: 'amber',
      },
      {
        id: 'barrier_mistveil_to_catacombs',
        x: 0,
        z: 27.5,
        radius: 3.8,
        targetRegion: 'rootbound_catacombs',
        label: 'Rootbound Catacombs',
        tone: 'violet',
      },
    );

    // Mistveil Bridge Chokepoint: Drowned River Hulker + Shield Drowned Skeletons, Mist Wraith & Apprentice
    enemySpawns.push(
      { id: 'river_drowned_1', kind: 'drowned_skeleton', archetype: 'shield_guard', warbandId: 'river_bridge', x: -6.5, z: 8.5, hp: 62, damage: 13, speed: 3.1, aggroRange: 11.5, attackRange: 2.0 },
      { id: 'river_drowned_2', kind: 'drowned_skeleton', archetype: 'shield_guard', warbandId: 'river_bridge', x: -10.5, z: 3.5, hp: 62, damage: 13, speed: 3.2, aggroRange: 11.5, attackRange: 2.0 },
      { id: 'river_wraith_1', kind: 'mist_wraith', archetype: 'swarmer', warbandId: 'river_bridge', x: -3.5, z: -4.5, hp: 52, damage: 15, speed: 4.3, aggroRange: 12.5, attackRange: 2.3 },
      { id: 'river_mage_1', kind: 'dark_apprentice', archetype: 'caster', warbandId: 'river_bridge', x: -16.2, z: -12.5, hp: 56, damage: 15, speed: 3.0, aggroRange: 13.5, attackRange: 11.5 },
      {
        id: 'river_troll_1',
        kind: 'river_troll',
        archetype: 'brute',
        warbandId: 'river_bridge',
        x: -12.8,
        z: -9.5,
        hp: 175,
        damage: 20,
        speed: 2.8,
        aggroRange: 13.0,
        attackRange: 3.0,
        isMiniBoss: true,
        bossName: 'Drowned River Hulker',
        bossSubtitle: 'Mistveil Crossing Mini-Boss · Tidal Warband',
        trinketDropId: 'trinket_tidebreaker_fang',
        rareOreDrop: { moonstone: 2 },
        cutsceneLines: [
          'The bridge timbers shudder as the Drowned River Hulker heaves out of the black silt with his sodden retinue.',
          'Watch the expanding crimson rings beneath his fists — dodge his heavy ground slams and punish the recovery!',
        ],
      },
    );
  } else if (region === 'thornwatch_highlands') {
    spawnPoint = new THREE.Vector3(0, 0, 22);
    playableRadius = 31;
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const peak = createJaggedPeak(1.0 + (i % 3) * 0.32);
      peak.position.set(Math.cos(a) * 35.5, -0.5, Math.sin(a) * 35.5);
      group.add(peak);
    }
    // Spread-out Highland Outpost NPCs (Forge West, Steward East)
    const forge = createMountainForge(textures);
    forge.position.set(-16.5, 0, 6.5);
    forge.rotation.y = Math.PI / 3;
    const brannick = createBrannickNpc(textures);
    brannick.position.set(-13.8, 0, 8.2);
    group.add(forge, brannick);
    colliders.push({ x: -17.0, z: 5.5, r: 2.6 }, { x: -13.8, z: 8.2, r: 0.85 });
    interactables.push({ id: 'brannick_forge_npc', x: -13.8, z: 8.2, radius: 3.8, label: 'Brannick Ironveil · Mountain Forge', actionHint: 'Open Ironbound Forge', kind: 'forge' });

    const steward = createTownsfolkNpc(textures, 'steward');
    steward.position.set(16.0, 0, 6.0);
    steward.rotation.y = -Math.PI / 2;
    group.add(steward);
    colliders.push({ x: 16.0, z: 6.0, r: 0.9 });
    interactables.push({
      id: 'thornwatch_steward_npc',
      x: 16.0,
      z: 6.0,
      radius: 3.6,
      label: 'Steward Vaelen',
      actionHint: progress.ownedTrinkets.includes('trinket_steward_locket')
        ? 'Speak with Steward Vaelen'
        : 'Watch of the Crags Quest (Frostbound Locket)',
      kind: 'npc',
    });

    const vent = createFrostHazard('highland_ember_vent', -13.5, -13.5, 3.2, false, false);
    group.add(vent.root);
    frostHazards.push(vent);

    // Breakable Highland Crag Wall hiding Ember Ore & Void Crystal Cache
    const highlandWall = createSecretWall(
      'wall_highland_vault',
      'breakable',
      17.5,
      -10.5,
      textures,
      progress.brokenWalls.includes('wall_highland_vault'),
      'Highland shale shattered — Hidden Miners’ Seam discovered!',
    );
    highlandWall.root.rotation.y = -Math.PI / 2;
    group.add(highlandWall.root);
    secretWalls.push(highlandWall);
    if (!highlandWall.broken) {
      interactables.push({
        id: 'wall_highland_vault',
        x: 17.5,
        z: -10.5,
        radius: 3.1,
        label: 'Cracked Highland Shale',
        actionHint: 'Shatter Wall (Slash / Ember Spark)',
        kind: 'secret_wall',
        wallId: 'wall_highland_vault',
      });
    }
    const highlandSecretChest = createTreasureChest(
      'highland_secret_chest',
      progress.openedChests.includes('highland_secret_chest'),
      '2 Ember Ore, 1 Void Crystal & 75 Moon Shards',
      75,
      2,
      'Thornwatch Miner’s Stash',
      '“Deep in the crag sleeps void crystal untouched by the mist.”',
      { ember_ore: 2, void_crystal: 1 },
    );
    highlandSecretChest.root.position.set(21.5, 0, -10.5);
    group.add(highlandSecretChest.root);
    chests.push(highlandSecretChest);
    interactables.push({
      id: 'chest_highland_secret',
      x: 21.5,
      z: -10.5,
      radius: 2.6,
      label: 'Miner’s Hidden Chest',
      actionHint: 'Open Chest',
      kind: 'chest',
      chestId: highlandSecretChest.id,
    });

    const vein1 = createOreVein('highland_iron_1', 'ancient_iron', 2, progress.minedNodes.includes('highland_iron_1'));
    vein1.root.position.set(11.5, 0, 14.5);
    group.add(vein1.root);
    oreVeins.push(vein1);
    interactables.push({ id: 'interact_highland_iron_1', x: 11.5, z: 14.5, radius: 2.7, label: 'Ancient Iron Vein (+2)', actionHint: 'Mine Ore', kind: 'ore_vein', oreId: vein1.id });

    // Destination-Matched Citadel Portal to Castle of Hollow Kings + Invisible Barrier South to Mistveil Rivers
    const gateCastle = createThemedPortal('citadel');
    gateCastle.position.set(0, 0, -27.0);
    group.add(gateCastle);
    interactables.push({ id: 'highlands_to_castle', x: 0, z: -27.0, radius: 3.5, label: 'Castle of Hollow Kings', actionHint: 'Ascend to Castle', kind: 'waygate', targetRegion: 'castle_hollow_kings' });

    biomeBarriers.push({
      id: 'barrier_highlands_to_mistveil',
      x: 0,
      z: 27.5,
      radius: 3.8,
      targetRegion: 'mistveil_rivers',
      label: 'The Mistveil Rivers',
      tone: 'cyan',
    });

    // Highland Ridge Chokepoint: Troll Chieftain + Giant Cave Bats, Armored Shield Skeletons & Dark Apprentice
    enemySpawns.push(
      { id: 'high_armored_1', kind: 'armored_skeleton', archetype: 'shield_guard', warbandId: 'highland_ridge', x: -5.5, z: -11.5, hp: 82, damage: 15, speed: 3.1, aggroRange: 12.0, attackRange: 2.0 },
      { id: 'high_armored_2', kind: 'armored_skeleton', archetype: 'shield_guard', warbandId: 'highland_ridge', x: 4.5, z: -11.5, hp: 82, damage: 15, speed: 3.1, aggroRange: 12.0, attackRange: 2.0 },
      { id: 'high_bat_1', kind: 'giant_bat', archetype: 'swarmer', warbandId: 'highland_ridge', x: -8.5, z: -14.5, hp: 48, damage: 13, speed: 5.5, aggroRange: 13.0, attackRange: 1.9 },
      { id: 'high_bat_2', kind: 'giant_bat', archetype: 'swarmer', warbandId: 'highland_ridge', x: 7.5, z: -14.5, hp: 48, damage: 13, speed: 5.5, aggroRange: 13.0, attackRange: 1.9 },
      { id: 'high_mage_1', kind: 'dark_apprentice', archetype: 'caster', warbandId: 'highland_ridge', x: 0.5, z: -20.0, hp: 66, damage: 16, speed: 3.1, aggroRange: 14.0, attackRange: 12.0 },
      {
        id: 'high_troll_1',
        kind: 'mountain_troll',
        archetype: 'brute',
        warbandId: 'highland_ridge',
        x: -1.5,
        z: -16.5,
        hp: 210,
        damage: 23,
        speed: 2.9,
        aggroRange: 13.5,
        attackRange: 3.2,
        isMiniBoss: true,
        bossName: 'Highland Troll Chieftain',
        bossSubtitle: 'Thornwatch Ridge Mini-Boss · Mountain Warband',
        rareOreDrop: { ember_ore: 2, ancient_iron: 2, void_crystal: 1 },
        cutsceneLines: [
          'Snow cascades down the crag as the Highland Troll Chieftain slams his fists beside armored skeletons and shrieking cave bats.',
          'Break the frontline shields, silence the apprentice behind them, and evade the Chieftain’s quake slams!',
        ],
      },
    );
  } else if (region === 'castle_hollow_kings') {
    spawnPoint = new THREE.Vector3(0, 0, 23);
    playableRadius = 31;
    const stoneMat = new THREE.MeshStandardMaterial({ map: textures.weatheredStone, color: 0x352c52, roughness: 0.85, flatShading: true });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.1, 8.2, 2.1), stoneMat);
      pillar.position.set(Math.cos(a) * 32.2, 4.1, Math.sin(a) * 32.2);
      group.add(pillar);
    }
    const shelf1 = createRoyalBookshelf(textures);
    shelf1.position.set(-19.5, 0, 6.5);
    shelf1.rotation.y = Math.PI / 2;
    const throne = createForgottenThrone(textures);
    throne.position.set(0, 0, -23.5);
    group.add(shelf1, throne);
    colliders.push({ x: -19.5, z: 6.5, r: 1.8 }, { x: 0, z: -24.5, r: 2.6 });

    // Destination-Matched Astral Rift Portal to Act III + Return Citadel Portal
    const gateAct3 = createThemedPortal('astral');
    gateAct3.position.set(17, 0, -21);
    gateAct3.rotation.y = -Math.PI / 4;
    group.add(gateAct3);
    interactables.push({ id: 'castle_to_act3', x: 17, z: -21, radius: 3.4, label: 'Act III · The Astral Grasslands', actionHint: 'Step Through Astral Rift', kind: 'waygate', targetRegion: 'astral_grasslands' });

    const gateBackHighlands = createThemedPortal('citadel');
    gateBackHighlands.position.set(0, 0, 27.5);
    group.add(gateBackHighlands);
    interactables.push({ id: 'castle_to_highlands', x: 0, z: 27.5, radius: 3.3, label: 'Thornwatch Highlands', actionHint: 'Descend to Highlands', kind: 'waygate', targetRegion: 'thornwatch_highlands' });

    if (!progress.defeatedFacelessKing) {
      enemySpawns.push({
        id: 'boss_faceless_king',
        kind: 'faceless_king',
        x: 0,
        z: -16.5,
        hp: 340,
        damage: 24,
        speed: 3.9,
        aggroRange: 15.5,
        attackRange: 3.6,
        isBoss: true,
        bossName: 'The King Without a Face',
        bossSubtitle: 'Act II Boss · Hollow Throne',
        trinketDropId: 'trinket_faceless_shard',
      });
    }
  } else if (region === 'astral_grasslands') {
    // =========================================================================
    // ACT III · REGION 7: THE ASTRAL GRASSLANDS
    // =========================================================================
    spawnPoint = new THREE.Vector3(0, 0, 22);
    playableRadius = 33;

    // Overhead Shifting Starfield (reposition silently when unwatched!)
    const starMat = new THREE.MeshBasicMaterial({ color: 0xbcf7ff, fog: false });
    for (let i = 0; i < 24; i++) {
      const angle = (i / 24) * Math.PI * 2;
      const radius = 32 + (i % 3) * 10;
      const height = 22 + (i % 4) * 5;
      const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.65 + (i % 2) * 0.25, 0), starMat);
      mesh.position.set(Math.cos(angle) * radius, height, Math.sin(angle) * radius);
      group.add(mesh);
      shiftingStars.push({ mesh, angle, radius, height, shiftedOnce: false });
    }

    // Giant Glowing Celestial Flowers
    [
      [-11, 10, 1.05],
      [12, 9, 1.15],
      [-17, -6, 1.2],
      [16, -8, 1.0],
      [-7, -18, 1.1],
      [8, -19, 1.25],
    ].forEach(([x, z, s]) => {
      const flower = createCelestialFlower(s);
      flower.position.set(x, 0, z);
      group.add(flower);
      colliders.push({ x, z, r: 0.9 });
      const light = new THREE.PointLight(0x38e4ff, 3.2, 11, 1.8);
      light.position.set(x, 3.8, z);
      group.add(light);
    });

    // Moving Floating Islands drifting beyond the perimeter
    const stoneMat = new THREE.MeshStandardMaterial({ map: textures.weatheredStone, color: 0x323359, roughness: 0.85, flatShading: true });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const island = new THREE.Group();
      const slab = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 2.2, 2.2, 6), stoneMat);
      const ruin = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.4, 1.1), stoneMat);
      ruin.position.y = 2.6;
      island.add(slab, ruin);
      const bx = Math.cos(a) * 39;
      const by = 4.5 + (i % 3) * 3.5;
      island.position.set(bx, by, Math.sin(a) * 39);
      group.add(island);
      movingIslands.push({ mesh: island, baseX: bx, baseY: by, phase: i * 0.9 });
    }

    // Star-filled glowing river ribbon winding across grasslands
    const starRiver = new THREE.Mesh(
      new THREE.PlaneGeometry(5.5, 62),
      new THREE.MeshBasicMaterial({ color: 0x1fc4eb, transparent: true, opacity: 0.42 }),
    );
    starRiver.rotation.x = -Math.PI / 2;
    starRiver.rotation.z = 0.25;
    starRiver.position.set(-4.5, 0.04, 0);
    group.add(starRiver);

    // Ancient Mage: The Starless One (teaches Starfall & Gravity Thread)
    const starless = createStarlessOneNpc(textures);
    starless.position.set(0, 0, 5.5);
    group.add(starless);
    colliders.push({ x: 0, z: 5.5, r: 1.0 });
    interactables.push({
      id: 'starless_one_npc',
      x: 0,
      z: 5.5,
      radius: 3.8,
      label: 'The Starless One',
      actionHint:
        progress.hasStarfall && progress.hasGravityThread
          ? 'Speak with The Starless One'
          : 'Learn Starfall (1) & Gravity Thread (2)',
      kind: 'npc',
    });
    const sageLight = new THREE.PointLight(0x52eeff, 6.2, 16, 1.5);
    sageLight.position.set(0, 3.8, 6.2);
    group.add(sageLight);

    // Floating Gravity Anchor Mechanism (pull down with Spell 04: Gravity Thread!)
    const astralAnchor = createGravityAnchor(
      'astral_anchor_1',
      -14.5,
      2.5,
      progress.alignedAnchors.includes('astral_anchor_1'),
    );
    group.add(astralAnchor.root);
    gravityAnchors.push(astralAnchor);
    colliders.push({ x: -14.5, z: 2.5, r: 1.0 });
    interactables.push({
      id: 'anchor_astral_hint',
      x: -14.5,
      z: 2.5,
      radius: 3.4,
      label: 'Floating Astral Anchor',
      actionHint: astralAnchor.aligned ? 'Gravity Anchor Aligned' : 'Pull with Gravity Thread (2)',
      kind: 'gravity_anchor',
    });

    // Astral Relic Chest (rewards Void Crystal & Moonstone)
    const astralChest = createTreasureChest(
      'astral_grass_chest',
      progress.openedChests.includes('astral_grass_chest'),
      '75 Moon Shards, 1 Void Crystal & 1 Moonstone',
      75,
      1,
      'Tablet of Dream-Tethers',
      '“The guardians of the sky do not obey commands—they obey the dreams injected into the Moon.”',
      { void_crystal: 1, moonstone: 1 },
    );
    astralChest.root.position.set(-18.5, 0, 2.5);
    group.add(astralChest.root);
    chests.push(astralChest);
    interactables.push({ id: 'chest_astral', x: -18.5, z: 2.5, radius: 2.8, label: 'Astral Relic Chest', actionHint: 'Open Chest', kind: 'chest', chestId: astralChest.id });

    // Waygates to Region 8 (Forgotten Observatory) & Dimension A (Upside-Down Kingdom)
    const gateObs = createWaygate(0xf0b462);
    gateObs.position.set(0, 0, -27.5);
    group.add(gateObs);
    interactables.push({ id: 'astral_to_obs', x: 0, z: -27.5, radius: 3.3, label: 'The Forgotten Observatory', actionHint: 'Enter Observatory', kind: 'waygate', targetRegion: 'forgotten_observatory' });

    const gateDimA = createWaygate(0xb86bff);
    gateDimA.position.set(24, 0, -4);
    gateDimA.rotation.y = -Math.PI / 2;
    group.add(gateDimA);
    interactables.push({ id: 'astral_to_dima', x: 24, z: -4, radius: 3.3, label: 'Fractured Dimension A', actionHint: 'Enter Upside-Down Kingdom', kind: 'waygate', targetRegion: 'dim_upside_down' });

    // Astral Observatory Chokepoint: Astral Warden-Captain + Void Knight, Astral Wolves & Dark Mage
    enemySpawns.push(
      { id: 'astral_wolf_1', kind: 'astral_wolf', archetype: 'swarmer', warbandId: 'astral_wardens', x: -10.5, z: -8.5, hp: 72, damage: 16, speed: 5.3, aggroRange: 12.5, attackRange: 1.9 },
      { id: 'astral_wolf_2', kind: 'astral_wolf', archetype: 'swarmer', warbandId: 'astral_wardens', x: 9.5, z: -9.5, hp: 72, damage: 16, speed: 5.3, aggroRange: 12.5, attackRange: 1.9 },
      { id: 'astral_knight_1', kind: 'void_knight', archetype: 'shield_guard', warbandId: 'astral_wardens', x: 5.5, z: -14.5, hp: 120, damage: 19, speed: 3.4, aggroRange: 13.0, attackRange: 2.4 },
      { id: 'astral_mage_1', kind: 'astral_dark_mage', archetype: 'caster', warbandId: 'astral_wardens', x: -5.5, z: -21.0, hp: 85, damage: 18, speed: 3.2, aggroRange: 14.0, attackRange: 12.5 },
      {
        id: 'astral_guard_1',
        kind: 'celestial_guardian',
        archetype: 'brute',
        warbandId: 'astral_wardens',
        x: -1.5,
        z: -17.5,
        hp: 215,
        damage: 23,
        speed: 3.1,
        aggroRange: 13.5,
        attackRange: 3.0,
        isMiniBoss: true,
        bossName: 'Astral Warden-Captain',
        bossSubtitle: 'Observatory Bridge Mini-Boss · Starlit Warband',
        rareOreDrop: { void_crystal: 2, moonstone: 1 },
        cutsceneLines: [
          'The Astral Warden-Captain steps across the floating threshold, flanked by a Void Knight and prowling star-wolves.',
          'Shatter the knight’s guard and dodge the Warden’s celestial hammer slams!',
        ],
      },
    );
  } else if (region === 'forgotten_observatory') {
    // =========================================================================
    // ACT III · REGION 8: THE FORGOTTEN OBSERVATORY
    // =========================================================================
    spawnPoint = new THREE.Vector3(0, 0, 23);
    playableRadius = 30;

    const stoneMat = new THREE.MeshStandardMaterial({ map: textures.weatheredStone, color: 0x302b52, roughness: 0.85, flatShading: true });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const archPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.15, 11, 6), stoneMat);
      archPillar.position.set(Math.cos(a) * 31.0, 5.5, Math.sin(a) * 31.0);
      group.add(archPillar);
    }

    // Grand Celestial Orrery at center
    orrery = createObservatoryOrrery();
    orrery.position.set(0, 0, 0);
    group.add(orrery);
    colliders.push({ x: 0, z: 0, r: 2.5 });
    const orreryLight = new THREE.PointLight(0x4eeeff, 6.5, 22, 1.5);
    orreryLight.position.set(0, 5.2, 0);
    group.add(orreryLight);

    // Archive of the Erased Third Companion
    const archiveLab = createMageLabProp();
    archiveLab.position.set(-14.5, 0, 5.5);
    archiveLab.rotation.y = Math.PI / 3;
    group.add(archiveLab);
    colliders.push({ x: -14.5, z: 5.5, r: 1.9 });
    interactables.push({
      id: 'third_companion_records',
      x: -14.5,
      z: 5.5,
      radius: 3.6,
      label: 'Records of the Third Companion',
      actionHint: 'Read Erased Celestial Archive',
      kind: 'lore_pillar',
    });

    // Twin Gravity Thread Prism Anchors unlocking the Observatory Major Vault!
    const a1 = createGravityAnchor('obs_anchor_left', -9.5, -10.5, progress.alignedAnchors.includes('obs_anchor_left'));
    const a2 = createGravityAnchor('obs_anchor_right', 9.5, -10.5, progress.alignedAnchors.includes('obs_anchor_right'));
    group.add(a1.root, a2.root);
    gravityAnchors.push(a1, a2);
    colliders.push({ x: -9.5, z: -10.5, r: 1.0 }, { x: 9.5, z: -10.5, r: 1.0 });
    interactables.push(
      { id: 'obs_anchor_l_hint', x: -9.5, z: -10.5, radius: 3.3, label: 'West Celestial Prism', actionHint: a1.aligned ? 'Aligned' : 'Align with Gravity Thread (2)', kind: 'gravity_anchor' },
      { id: 'obs_anchor_r_hint', x: 9.5, z: -10.5, radius: 3.3, label: 'East Celestial Prism', actionHint: a2.aligned ? 'Aligned' : 'Align with Gravity Thread (2)', kind: 'gravity_anchor' },
    );

    const vaultOpen = a1.aligned && a2.aligned;
    observatoryVaultBarrier = new THREE.Mesh(
      new THREE.CylinderGeometry(3.8, 3.8, 5.2, 8, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xb86bff, transparent: true, opacity: vaultOpen ? 0 : 0.45, side: THREE.DoubleSide }),
    );
    observatoryVaultBarrier.position.set(0, 2.6, -21.0);
    observatoryVaultBarrier.visible = !vaultOpen;
    group.add(observatoryVaultBarrier);

    // Major Observatory Treasure Vault Chest
    const obsChest = createTreasureChest(
      'observatory_major_vault',
      progress.openedChests.includes('observatory_major_vault'),
      '120 Moon Shards, 2 Pale Dew Vials, 1 Void Crystal & 2 Moonstone',
      120,
      2,
      'Vault of the Nameless Third',
      '“Moon kept Dream. Sun kept Time. The Third kept the boundary between them—until an apprentice tried to sever Dream from Reality.”',
      { void_crystal: 1, moonstone: 2 },
    );
    obsChest.root.position.set(0, 0, -21.0);
    group.add(obsChest.root);
    chests.push(obsChest);
    interactables.push({ id: 'chest_obs_vault', x: 0, z: -21.0, radius: 3.0, label: 'Major Observatory Vault', actionHint: 'Open Vault', kind: 'chest', chestId: obsChest.id });

    // Waygates back to Astral Grasslands & into Dimension B (Forgotten Village)
    const gateBack = createWaygate(0x3ceeff);
    gateBack.position.set(0, 0, 26.5);
    group.add(gateBack);
    interactables.push({ id: 'obs_to_astral', x: 0, z: 26.5, radius: 3.2, label: 'The Astral Grasslands', actionHint: 'Return to Grasslands', kind: 'waygate', targetRegion: 'astral_grasslands' });

    const gateDimB = createWaygate(0xe69a45);
    gateDimB.position.set(22, 0, 4);
    gateDimB.rotation.y = -Math.PI / 2;
    group.add(gateDimB);
    interactables.push({ id: 'obs_to_dimb', x: 22, z: 4, radius: 3.2, label: 'Dimension B · Forgotten Village', actionHint: 'Enter Forgotten Village', kind: 'waygate', targetRegion: 'dim_forgotten_village' });

    enemySpawns.push(
      { id: 'obs_knight_1', kind: 'void_knight', x: -11, z: -2, hp: 120, damage: 19, speed: 3.4, aggroRange: 12, attackRange: 2.4 },
      { id: 'obs_guard_1', kind: 'celestial_guardian', x: 11, z: -3, hp: 170, damage: 22, speed: 3.1, aggroRange: 12, attackRange: 2.8 },
    );
  } else if (region === 'dim_upside_down') {
    // =========================================================================
    // ACT III · REGION 9A — DIMENSION A: THE UPSIDE-DOWN KINGDOM
    // =========================================================================
    spawnPoint = new THREE.Vector3(0, 0, 21);
    playableRadius = 31;

    // Inverted Castles hanging overhead beneath floating islands!
    [
      [-14, 15.5, -6],
      [15, 17.0, -10],
      [0, 18.5, -22],
    ].forEach(([x, y, z], idx) => {
      const invCastle = createInvertedHangingCastle(textures);
      invCastle.position.set(x, y, z);
      group.add(invCastle);
      movingIslands.push({ mesh: invCastle, baseX: x, baseY: y, phase: idx * 1.4 });
    });

    // Upward-Flowing Cyan River Columns rising straight into the sky
    [
      [-18, 8],
      [18, 6],
      [-15, -18],
      [16, -16],
    ].forEach(([x, z]) => {
      const col = createUpwardRiverColumn();
      col.position.set(x, 0, z);
      group.add(col);
      const l = new THREE.PointLight(0x38e4ff, 4.0, 14, 1.7);
      l.position.set(x, 4.5, z);
      group.add(l);
    });

    // Inverted forest trunks suspended upside-down around perimeter
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const tree = createHollowFacedTree(textures, 1.15, false);
      tree.root.rotation.x = Math.PI;
      tree.root.position.set(Math.cos(a) * 32, 13.5, Math.sin(a) * 32);
      group.add(tree.root);
    }

    // Fractured Void Chasm across z = -3..3 (blink across easily with Spell 05: Rift Step!)
    const chasm = new THREE.Mesh(
      new THREE.PlaneGeometry(62, 5.2),
      new THREE.MeshBasicMaterial({ color: 0x05020d }),
    );
    chasm.rotation.x = -Math.PI / 2;
    chasm.position.set(0, 0.05, 0);
    group.add(chasm);

    const chasmGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(62, 5.4),
      new THREE.MeshBasicMaterial({ color: 0x9b42ff, transparent: true, opacity: 0.25 }),
    );
    chasmGlow.rotation.x = -Math.PI / 2;
    chasmGlow.position.set(0, 0.06, 0);
    group.add(chasmGlow);

    // Inverted Chest on northern side of chasm
    const invChest = createTreasureChest(
      'dima_inverted_chest',
      progress.openedChests.includes('dima_inverted_chest'),
      '90 Moon Shards, 1 Void Crystal & Pale Dew Vial',
      90,
      1,
      'Sky-Fallen Chronicle',
      '“When gravity forgot which way the earth lay, only those who stepped through rifts could cross.”',
      { void_crystal: 1 },
    );
    invChest.root.position.set(-10.5, 0, -14.5);
    group.add(invChest.root);
    chests.push(invChest);
    interactables.push({ id: 'chest_dima', x: -10.5, z: -14.5, radius: 2.8, label: 'Inverted Kingdom Chest', actionHint: 'Open Chest', kind: 'chest', chestId: invChest.id });

    // Waygates to Dimension B (Forgotten Village) & Astral Grasslands
    const gateDimB = createWaygate(0xe69a45);
    gateDimB.position.set(0, 0, -25.5);
    group.add(gateDimB);
    interactables.push({ id: 'dima_to_dimb', x: 0, z: -25.5, radius: 3.2, label: 'Dimension B · Forgotten Village', actionHint: 'Enter Forgotten Village', kind: 'waygate', targetRegion: 'dim_forgotten_village' });

    const gateBack = createWaygate(0x3ceeff);
    gateBack.position.set(0, 0, 26.5);
    group.add(gateBack);
    interactables.push({ id: 'dima_to_astral', x: 0, z: 26.5, radius: 3.2, label: 'The Astral Grasslands', actionHint: 'Return to Grasslands', kind: 'waygate', targetRegion: 'astral_grasslands' });

    // Sky-spawning enemies dropping down from overhead castles!
    enemySpawns.push(
      { id: 'dima_wolf_1', kind: 'astral_wolf', x: -7, z: 9, hp: 75, damage: 16, speed: 5.0, aggroRange: 12, attackRange: 1.9, dropFromSky: true },
      { id: 'dima_shadow_1', kind: 'floating_shadow', x: 8, z: -9, hp: 70, damage: 17, speed: 4.0, aggroRange: 13, attackRange: 2.3, dropFromSky: true },
      { id: 'dima_knight_1', kind: 'void_knight', x: 0, z: -16, hp: 125, damage: 20, speed: 3.5, aggroRange: 13, attackRange: 2.4, dropFromSky: true },
    );
  } else if (region === 'dim_forgotten_village') {
    // =========================================================================
    // ACT III · REGION 9B — DIMENSION B: THE FORGOTTEN VILLAGE (Looping Memory)
    // =========================================================================
    spawnPoint = new THREE.Vector3(0, 0, 21);
    playableRadius = 29;

    // Looping Shifting Houses (subtly shift position on every 14-second time loop!)
    const houseDefs: [number, number, number, boolean][] = [
      [-12.5, 6.5, Math.PI / 3, true],
      [12.5, 5.5, -Math.PI / 3, true],
      [-14.0, -9.5, Math.PI * 0.4, true],
      [14.0, -9.0, -Math.PI * 0.4, false],
    ];
    houseDefs.forEach(([x, z, rot, lit]) => {
      const c = createVillageCottage(textures, lit);
      c.position.set(x, 0, z);
      c.rotation.y = rot;
      group.add(c);
      loopingHouses.push({ group: c, baseX: x, baseZ: z, baseRot: rot });
      colliders.push({ x, z, r: 3.0 });
    });

    // Warm haunted amber lanterns
    [
      [-6, 4],
      [6, 4],
      [-6, -8],
      [6, -8],
    ].forEach(([x, z]) => {
      const post = createAmberLanternPost();
      post.position.set(x, 0, z);
      group.add(post);
      const l = new THREE.PointLight(0xe69a45, 4.8, 15, 1.6);
      l.position.set(x, 3.0, z);
      group.add(l);
    });

    // Repeating Looping Villager NPC
    const loopVillager = createElderNpc(textures);
    loopVillager.position.set(-5.5, 0, 10.5);
    group.add(loopVillager);
    colliders.push({ x: -5.5, z: 10.5, r: 0.85 });
    interactables.push({
      id: 'looping_villager_npc',
      x: -5.5,
      z: 10.5,
      radius: 3.2,
      label: 'Frozen Villager',
      actionHint: 'Listen to Looping Words',
      kind: 'npc',
    });

    // Mage Encounter: The Broken Twin (teaches Rift Step & Reality Stitch!)
    const twin = createBrokenTwinNpc(textures);
    twin.position.set(0, 0, -2.5);
    group.add(twin);
    colliders.push({ x: 0, z: -2.5, r: 0.9 });
    interactables.push({
      id: 'broken_twin_npc',
      x: 0,
      z: -2.5,
      radius: 3.8,
      label: 'The Broken Twin',
      actionHint:
        progress.hasRiftStep && progress.hasRealityStitch
          ? 'Speak with The Broken Twin'
          : 'Learn Rift Step (3) & Reality Stitch (4)',
      kind: 'npc',
    });
    const twinLight = new THREE.PointLight(0xb86bff, 5.5, 15, 1.5);
    twinLight.position.set(0, 3.2, -2.0);
    group.add(twinLight);

    // 3 Hidden Memory Echo Prisms revealing the protagonist's true identity!
    const memDefs: [string, number, number, string, string[]][] = [
      [
        'memory_apprentice',
        -10.5,
        -1.5,
        'Memory I — The Celestial Apprentice',
        [
          'You see your own younger hands holding the twin Sun-and-Moon pendant inside an unbroken Observatory.',
          '“You were an apprentice of the ancient celestial order. Your masters warned you never to sever Dream from Reality.”',
        ],
      ],
      [
        'memory_experiment',
        10.5,
        -1.5,
        'Memory II — Birth of The Hollow Gaze',
        [
          'Blinding violet lightning splits the village sky. The Moon blinks—and something dark pours through the tear you opened.',
          '“Your failed experiment birthed the first fragment of The Hollow Gaze and triggered The Great Blinking.”',
        ],
      ],
      [
        'memory_puppets',
        0,
        -14.5,
        'Memory III — Stolen Reflections',
        [
          'Your severed memories drift upward like blue fireflies straight into the twin rings around the Moon and Sun.',
          '“The Hollow Gaze feeds on your scattered memories to control the Moon and Sun. Your own reflection waits inside the Endless Cathedral.”',
        ],
      ],
    ];
    memDefs.forEach(([id, x, z, title, lines]) => {
      const echo = createMemoryEcho(id, progress.collectedMemories.includes(id), title, lines);
      echo.root.position.set(x, 0, z);
      group.add(echo.root);
      memoryEchoes.push(echo);
      interactables.push({
        id: `interact_${id}`,
        x,
        z,
        radius: 2.8,
        label: title,
        actionHint: 'Absorb Hidden Memory',
        kind: 'memory_echo',
        memoryId: id,
      });
    });

    // Waygates to Dimension C (Endless Cathedral) & Dimension A
    const gateDimC = createWaygate(0xe62e4d);
    gateDimC.position.set(0, 0, -25.5);
    group.add(gateDimC);
    interactables.push({ id: 'dimb_to_dimc', x: 0, z: -25.5, radius: 3.3, label: 'Dimension C · Endless Cathedral', actionHint: 'Enter Endless Cathedral', kind: 'waygate', targetRegion: 'dim_endless_cathedral' });

    const gateDimA = createWaygate(0xb86bff);
    gateDimA.position.set(0, 0, 26.0);
    group.add(gateDimA);
    interactables.push({ id: 'dimb_to_dima', x: 0, z: 26.0, radius: 3.2, label: 'Dimension A · Upside-Down Kingdom', actionHint: 'Return to Dimension A', kind: 'waygate', targetRegion: 'dim_upside_down' });
  } else if (region === 'dim_endless_cathedral') {
    // =========================================================================
    // ACT III · REGION 9C — DIMENSION C: THE ENDLESS CATHEDRAL
    // =========================================================================
    spawnPoint = new THREE.Vector3(0, 0, 23.5);
    playableRadius = 31;

    const stoneMat = new THREE.MeshStandardMaterial({ map: textures.weatheredStone, color: 0x2b2247, roughness: 0.85, flatShading: true });

    [-11.5, 11.5].forEach((x) => {
      [-20, -10, 4, 14].forEach((z) => {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.25, 15.5, 6), stoneMat);
        col.position.set(x, 7.75, z);
        group.add(col);
        colliders.push({ x, z, r: 1.25 });
      });
    });

    [
      [-18, 3.5, 12, 0.3],
      [18, 5.0, 10, -0.4],
      [-19, 6.0, -12, 0.5],
      [19, 4.5, -14, -0.5],
    ].forEach(([x, y, z, rot], idx) => {
      const st = createFloatingStaircase(textures);
      st.position.set(x, y, z);
      st.rotation.y = rot;
      group.add(st);
      movingIslands.push({ mesh: st, baseX: x, baseY: y, phase: idx * 1.1 });
    });

    [
      [-8.5, 11.5],
      [8.5, 11.5],
      [-8.5, -12.5],
      [8.5, -12.5],
    ].forEach(([x, z]) => {
      const statue = createWatchingStatue(textures);
      statue.root.position.set(x, 0, z);
      group.add(statue.root);
      watchingStatues.push(statue);
      colliders.push({ x, z, r: 1.3 });
    });

    const riftChasm = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 5.4),
      new THREE.MeshBasicMaterial({ color: 0x05020c }),
    );
    riftChasm.rotation.x = -Math.PI / 2;
    riftChasm.position.set(0, 0.05, 3.5);
    group.add(riftChasm);

    stitchedBridge = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 0.25, 5.8),
      new THREE.MeshStandardMaterial({
        color: 0x52eeff,
        emissive: 0x22d4ff,
        emissiveIntensity: 1.5,
        transparent: true,
        opacity: 0.14,
        flatShading: true,
      }),
    );
    stitchedBridge.position.set(0, 0.14, 3.5);
    group.add(stitchedBridge);

    interactables.push({
      id: 'cathedral_rift_hint',
      x: 0,
      z: 7.2,
      radius: 3.4,
      label: 'Shattered Nave Chasm',
      actionHint: 'Cast Reality Stitch (4) to Repair Bridge (or Rift Step 3)',
      kind: 'reality_rift',
    });

    const altarLight = new THREE.PointLight(0xe62e4d, 7.2, 24, 1.5);
    altarLight.position.set(0, 5.5, -16.5);
    group.add(altarLight);

    const gateBack = createWaygate(0xe69a45);
    gateBack.position.set(0, 0, 27.5);
    group.add(gateBack);
    interactables.push({ id: 'dimc_to_dimb', x: 0, z: 27.5, radius: 3.2, label: 'Dimension B · Forgotten Village', actionHint: 'Return to Village', kind: 'waygate', targetRegion: 'dim_forgotten_village' });

    const gateAct4 = createWaygate(0xff6a2b);
    gateAct4.position.set(0, 0, -26.5);
    group.add(gateAct4);
    interactables.push({ id: 'dimc_to_act4', x: 0, z: -26.5, radius: 3.4, label: 'Act IV · The Ashen Horizon', actionHint: 'Step into The Last Dream', kind: 'waygate', targetRegion: 'ashen_horizon' });

    if (!progress.defeatedMirrorWanderer) {
      enemySpawns.push({
        id: 'boss_mirror_wanderer',
        kind: 'mirror_wanderer',
        x: 0,
        z: -15.5,
        hp: 420,
        damage: 25,
        speed: 4.4,
        aggroRange: 17.5,
        attackRange: 3.4,
        isBoss: true,
        bossName: 'The Mirror Wanderer',
        bossSubtitle: 'Act III Boss · Corrupted Reflection of Your Memories',
      });
    }
  } else if (region === 'ashen_horizon') {
    // =========================================================================
    // ACT IV · REGION 10: THE ASHEN HORIZON (Shattered Realities & Survivors)
    // =========================================================================
    spawnPoint = new THREE.Vector3(0, 0, 23);
    playableRadius = 33;

    // Corrupted ember-black river slicing across the horizon
    const corruptRiver = new THREE.Mesh(
      new THREE.PlaneGeometry(5.5, 64),
      new THREE.MeshBasicMaterial({ color: 0x6b1426, transparent: true, opacity: 0.65 }),
    );
    corruptRiver.rotation.x = -Math.PI / 2;
    corruptRiver.rotation.z = -0.28;
    corruptRiver.position.set(9.5, 0.04, 0);
    group.add(corruptRiver);

    // Floating shattered mountain shards & broken burnt forest trunks overhead
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const peak = createJaggedPeak(0.95 + (i % 3) * 0.25);
      const bx = Math.cos(a) * 38;
      const by = 5.5 + (i % 4) * 3.0;
      peak.position.set(bx, by, Math.sin(a) * 38);
      group.add(peak);
      movingIslands.push({ mesh: peak, baseX: bx, baseY: by, phase: i * 0.8 });
    }

    // Broken deserted village cottages & charred forest trees
    [
      [-17, 13, 0.5],
      [18, 12, -0.6],
    ].forEach(([x, z, rot]) => {
      const ruin = createVillageCottage(textures, false);
      ruin.position.set(x, 0, z);
      ruin.rotation.y = rot;
      ruin.rotation.z = 0.08;
      group.add(ruin);
      colliders.push({ x, z, r: 3.1 });
    });

    [
      [-15, -4],
      [16, -6],
      [-20, 3],
    ].forEach(([x, z]) => {
      const burntTree = createHollowFacedTree(textures, 1.05, true);
      burntTree.root.position.set(x, 0, z);
      group.add(burntTree.root);
      hollowTrees.push(burntTree);
      colliders.push({ x, z, r: 1.0 });
    });

    // Ashen Survivors' Refuge Camp (south-center around warm amber lantern)
    const campLantern = createAmberLanternPost();
    campLantern.position.set(-4.5, 0, 15.5);
    group.add(campLantern);
    const campLight = new THREE.PointLight(0xf2a649, 6.2, 16, 1.5);
    campLight.position.set(-4.5, 3.2, 15.5);
    group.add(campLight);

    // Spread-out Surviving NPCs around Ashen Horizon Refuge (never clumped!)
    if (progress.villagerTrust >= 35) {
      const elder = createElderNpc(textures);
      elder.position.set(-14.5, 0, 15.5);
      elder.rotation.y = 0.7;
      group.add(elder);
      colliders.push({ x: -14.5, z: 15.5, r: 0.8 });
      interactables.push({
        id: 'survivor_elder',
        x: -14.5,
        z: 15.5,
        radius: 3.3,
        label: 'Surviving Elder Maren',
        actionHint: 'Speak & Claim Pale Dew Supplies',
        kind: 'npc',
      });
    }
    if (progress.villagerTrust >= 50) {
      const hermit = createBlueHermitNpc(textures);
      hermit.position.set(-6.0, 0, 19.5);
      hermit.rotation.y = 0.25;
      group.add(hermit);
      colliders.push({ x: -6.0, z: 19.5, r: 0.85 });
      interactables.push({
        id: 'survivor_hermit',
        x: -6.0,
        z: 19.5,
        radius: 3.3,
        label: 'The Blue Hermit (Survivor)',
        actionHint: 'Receive Astral Blessing',
        kind: 'npc',
      });
    }
    if (progress.villagerTrust >= 70) {
      const brannick = createBrannickNpc(textures);
      brannick.position.set(14.5, 0, 14.0);
      brannick.rotation.y = -0.6;
      group.add(brannick);
      colliders.push({ x: 14.5, z: 14.0, r: 0.85 });
      interactables.push({
        id: 'survivor_brannick',
        x: 14.5,
        z: 14.0,
        radius: 3.5,
        label: 'Brannick Ironveil (Survivor)',
        actionHint: 'Instant Free Armor Repair & Forge',
        kind: 'npc',
      });

      const seer = createRiverSeerNpc(textures);
      seer.position.set(5.5, 0, 18.5);
      seer.rotation.y = -0.2;
      group.add(seer);
      colliders.push({ x: 5.5, z: 18.5, r: 0.85 });
      interactables.push({
        id: 'survivor_seer',
        x: 5.5,
        z: 18.5,
        radius: 3.3,
        label: 'The River Seer (Survivor)',
        actionHint: 'Listen to Final Prophecy',
        kind: 'npc',
      });
    }

    // Optional Mage 5: Keeper of Ash at the Western Ruin Overlook
    const keeperOfAsh = createBrokenTwinNpc(textures);
    keeperOfAsh.position.set(-18.5, 0, 4.5);
    keeperOfAsh.rotation.y = 0.9;
    group.add(keeperOfAsh);
    colliders.push({ x: -18.5, z: 4.5, r: 0.85 });
    interactables.push({
      id: 'mage_keeper_of_ash',
      x: -18.5,
      z: 4.5,
      radius: 3.4,
      label: 'Keeper of Ash (Optional Mage)',
      actionHint: progress.hasShadowVeil ? 'Speak of Shadow School' : 'Learn Shadow Veil',
      kind: 'npc',
    });

    // Ancient Wayshrine at the Southeastern Cliff
    const ashenShrine = createAncientShrine(textures);
    ashenShrine.position.set(12.5, 0, 21.5);
    ashenShrine.rotation.y = -0.45;
    group.add(ashenShrine);
    colliders.push({ x: 12.5, z: 21.5, r: 1.5 });
    interactables.push({
      id: 'shrine_ashen_horizon',
      x: 12.5,
      z: 21.5,
      radius: 3.6,
      label: 'Ancient Wayshrine of Ash',
      actionHint: 'Attune & Restore Health / Mana',
      kind: 'shrine',
    });

    // Center-North Celestial Heart Altar
    const altar = createCelestialHeartAltar(
      textures,
      progress.hasLunarHeart,
      progress.hasSolarHeart,
      progress.eyeBeyondOpened,
    );
    altar.position.set(0, 0, -16.5);
    group.add(altar);
    colliders.push({ x: 0, z: -16.5, r: 2.5 });
    const altarGlow = new THREE.PointLight(
      progress.eyeBeyondOpened ? 0xe62e4d : 0xb86bff,
      6.5,
      18,
      1.5,
    );
    altarGlow.position.set(0, 3.8, -16.5);
    group.add(altarGlow);
    interactables.push({
      id: 'celestial_heart_altar',
      x: 0,
      z: -16.5,
      radius: 4.5,
      label: 'Celestial Heart Altar',
      actionHint: progress.eyeBeyondOpened
        ? 'Enter The Eye Beyond'
        : progress.hasLunarHeart && progress.hasSolarHeart
          ? 'Combine Lunar & Solar Hearts!'
          : 'Requires Lunar Heart & Solar Heart',
      kind: 'heart_altar',
    });

    // Destination-Matched Visual Portals (Lunar Silver -> Moon's Kingdom, Solar Fire -> Sunken Heaven, Fractured Eye -> Eye Beyond!)
    const gateMoon = createThemedPortal('lunar');
    gateMoon.position.set(-24, 0, -6);
    gateMoon.rotation.y = Math.PI / 2;
    group.add(gateMoon);
    interactables.push({
      id: 'ashen_to_moon',
      x: -24,
      z: -6,
      radius: 3.6,
      label: "The Moon's Kingdom (Lunar Portal)",
      actionHint: progress.defeatedHollowMoon ? 'Revisit Moon’s Kingdom' : 'Enter Lunar Portal',
      kind: 'waygate',
      targetRegion: 'moons_kingdom',
    });

    const gateSun = createThemedPortal('solar');
    gateSun.position.set(24, 0, -6);
    gateSun.rotation.y = -Math.PI / 2;
    group.add(gateSun);
    interactables.push({
      id: 'ashen_to_sun',
      x: 24,
      z: -6,
      radius: 3.6,
      label: 'The Sunken Heaven (Solar Rift)',
      actionHint: progress.defeatedHollowSun ? 'Revisit Sunken Heaven' : 'Enter Solar Rift',
      kind: 'waygate',
      targetRegion: 'sunken_heaven',
    });

    if (progress.eyeBeyondOpened) {
      const gateEye = createThemedPortal('eye');
      gateEye.position.set(0, 0, -27.5);
      group.add(gateEye);
      interactables.push({
        id: 'ashen_to_eye',
        x: 0,
        z: -27.5,
        radius: 3.8,
        label: 'The Eye Beyond (Fractured Void Rift)',
        actionHint: 'Confront The Hollow Gaze',
        kind: 'waygate',
        targetRegion: 'the_eye_beyond',
      });
    }

    // Act IV Ashen Horizon Enemies
    // Ashen Horizon Chokepoint: Ashen Siege-Breaker + Ember Knight, Moon-Cursed Guard & Astral Dark Mage
    enemySpawns.push(
      { id: 'ashen_knight_1', kind: 'ember_knight', archetype: 'shield_guard', warbandId: 'ashen_siege', x: -6.5, z: -5.5, hp: 140, damage: 21, speed: 3.6, aggroRange: 13.0, attackRange: 2.5 },
      { id: 'ashen_skel_1', kind: 'moon_cursed_skeleton', archetype: 'shield_guard', warbandId: 'ashen_siege', x: 6.5, z: -5.0, hp: 105, damage: 18, speed: 3.9, aggroRange: 13.0, attackRange: 2.2 },
      { id: 'ashen_mage_1', kind: 'astral_dark_mage', archetype: 'caster', warbandId: 'ashen_siege', x: 0, z: -14.5, hp: 115, damage: 20, speed: 3.3, aggroRange: 14.5, attackRange: 12.5 },
      {
        id: 'ashen_troll_1',
        kind: 'corrupted_troll',
        archetype: 'brute',
        warbandId: 'ashen_siege',
        x: 2.5,
        z: -10.5,
        hp: 255,
        damage: 25,
        speed: 3.0,
        aggroRange: 13.5,
        attackRange: 3.3,
        isMiniBoss: true,
        bossName: 'Ashen Siege-Breaker',
        bossSubtitle: 'Corrupted River Mini-Boss · Ember Warband',
        rareOreDrop: { ember_ore: 2, void_crystal: 2 },
        cutsceneLines: [
          'The Ashen Siege-Breaker blocks the scorched river crossing behind a wall of Ember Knights and an Astral Dark Mage.',
          'Parry the knights, shatter their shields with Charged Heavies, and weather the Siege-Breaker’s cinder quakes!',
        ],
      },
    );
  } else if (region === 'moons_kingdom') {
    // =========================================================================
    // ACT IV · REGION 11: THE MOON'S KINGDOM (Boss 1: The Hollow Moon)
    // =========================================================================
    spawnPoint = new THREE.Vector3(0, 0, 23);
    playableRadius = 31;

    // Silver Dream Forest around perimeter
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const tree = createSilverDreamTree(1.0 + (i % 3) * 0.25);
      tree.position.set(Math.cos(a) * 32, 0, Math.sin(a) * 32);
      group.add(tree);
    }

    // Moonlit mirror pools
    [
      [-12, 8],
      [12, 8],
      [-14, -10],
      [14, -10],
    ].forEach(([x, z]) => {
      const pool = new THREE.Mesh(
        new THREE.CircleGeometry(4.4, 12),
        new THREE.MeshBasicMaterial({ color: 0x38d9ff, transparent: true, opacity: 0.34 }),
      );
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(x, 0.04, z);
      group.add(pool);
      const pt = new THREE.PointLight(0x52eeff, 3.8, 13, 1.7);
      pt.position.set(x, 2.2, z);
      group.add(pt);
    });

    // Floating Marble Staircases
    [
      [-18, 4.5, 0, 0.4],
      [18, 5.2, -2, -0.4],
    ].forEach(([x, y, z, rot], idx) => {
      const st = createFloatingStaircase(textures);
      st.position.set(x, y, z);
      st.rotation.y = rot;
      group.add(st);
      movingIslands.push({ mesh: st, baseX: x, baseY: y, phase: idx * 1.5 });
    });

    // Dream-Shifting Floating Arena Platforms (shift slowly during The Hollow Moon encounter!)
    const platMat = new THREE.MeshStandardMaterial({
      color: 0x8ec8f5,
      emissive: 0x1e4a7a,
      emissiveIntensity: 0.65,
      roughness: 0.45,
      flatShading: true,
    });
    [
      [-9, -2],
      [9, -2],
      [-9, -15],
      [9, -15],
    ].forEach(([bx, bz], idx) => {
      const plat = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.8, 0.35, 8), platMat);
      plat.position.set(bx, 0.18, bz);
      group.add(plat);
      lunarPlatforms.push({ mesh: plat, baseX: bx, baseZ: bz, phase: idx * 1.4 });
    });

    const moonLight = new THREE.PointLight(0x7eeeff, 7.5, 28, 1.5);
    moonLight.position.set(0, 7.5, -13);
    group.add(moonLight);

    const gateBack = createWaygate(0xf2a649);
    gateBack.position.set(0, 0, 27.5);
    group.add(gateBack);
    interactables.push({ id: 'moon_to_ashen', x: 0, z: 27.5, radius: 3.3, label: 'The Ashen Horizon', actionHint: 'Return to Ashen Horizon', kind: 'waygate', targetRegion: 'ashen_horizon' });

    if (!progress.defeatedHollowMoon) {
      enemySpawns.push({
        id: 'boss_hollow_moon',
        kind: 'hollow_moon',
        x: 0,
        z: -13.5,
        hp: 480,
        damage: 25,
        speed: 3.6,
        aggroRange: 22,
        attackRange: 4.5,
        isBoss: true,
        bossName: 'The Hollow Moon',
        bossSubtitle: 'Act IV Boss I · Dream-Distorted Guardian of Memory',
      });
    }
  } else if (region === 'sunken_heaven') {
    // =========================================================================
    // ACT IV · REGION 12: THE SUNKEN HEAVEN (Boss 2: The Hollow Sun)
    // =========================================================================
    spawnPoint = new THREE.Vector3(0, 0, 23);
    playableRadius = 31;

    // Melted Golden Temple Pillars slumping at eerie angles
    const goldStone = new THREE.MeshStandardMaterial({
      map: textures.weatheredStone,
      color: 0xa66a2e,
      roughness: 0.55,
      metalness: 0.45,
      flatShading: true,
    });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.45, 9.5, 6), goldStone);
      p.position.set(Math.cos(a) * 31.5, 4.5, Math.sin(a) * 31.5);
      p.rotation.z = Math.sin(i * 1.7) * 0.22;
      group.add(p);
    }

    // Giant Rotating Celestial Machinery flanking the Furnace Arena
    [
      [-18, 9.5, -8],
      [18, 9.5, -8],
      [0, 14.5, -24],
    ].forEach(([x, y, z]) => {
      const mach = createSolarMachinery();
      mach.position.set(x, y, z);
      group.add(mach);
      solarMachines.push(mach);
    });

    const sunLight = new THREE.PointLight(0xffb338, 8.5, 32, 1.4);
    sunLight.position.set(0, 8.0, -13);
    group.add(sunLight);

    const gateBack = createWaygate(0x52eeff);
    gateBack.position.set(0, 0, 27.5);
    group.add(gateBack);
    interactables.push({ id: 'sun_to_ashen', x: 0, z: 27.5, radius: 3.3, label: 'The Ashen Horizon', actionHint: 'Return to Ashen Horizon', kind: 'waygate', targetRegion: 'ashen_horizon' });

    if (!progress.defeatedHollowSun) {
      enemySpawns.push({
        id: 'boss_hollow_sun',
        kind: 'hollow_sun',
        x: 0,
        z: -13.5,
        hp: 520,
        damage: 27,
        speed: 4.1,
        aggroRange: 22,
        attackRange: 4.5,
        isBoss: true,
        bossName: 'The Hollow Sun',
        bossSubtitle: 'Act IV Boss II · Runaway Solar Furnace of Time',
      });
    }
  } else {
    // =========================================================================
    // ACT IV · TRUE FINAL REGION: THE EYE BEYOND (Final Boss: The Hollow Gaze)
    // =========================================================================
    spawnPoint = new THREE.Vector3(0, 0, 24);
    playableRadius = 32;

    // Orbiting World Echo Fragments (Whispering Woods, Hollowbrook Village, Castle of Hollow Kings!)
    const echoDefs: ['woods' | 'village' | 'castle', number, number, number][] = [
      ['woods', -24, 6.5, -4],
      ['village', 24, 5.5, -2],
      ['castle', 0, 11.5, -28],
    ];
    echoDefs.forEach(([variant, x, y, z], idx) => {
      const frag = createWorldEchoFragment(textures, variant);
      frag.position.set(x, y, z);
      group.add(frag);
      movingIslands.push({ mesh: frag, baseX: x, baseY: y, phase: idx * 2.1 });
    });

    // Phase 2 Arena Fracture Chasm + Reality Stitch Bridge (tears open when Hollow Gaze reaches Phase 2!)
    gazeFractureChasm = new THREE.Mesh(
      new THREE.PlaneGeometry(58, 5.6),
      new THREE.MeshBasicMaterial({ color: 0x04010a, transparent: true, opacity: 0.92 }),
    );
    gazeFractureChasm.rotation.x = -Math.PI / 2;
    gazeFractureChasm.position.set(0, 0.06, 2.0);
    gazeFractureChasm.visible = false;
    group.add(gazeFractureChasm);

    gazeStitchedBridge = new THREE.Mesh(
      new THREE.BoxGeometry(8.5, 0.28, 6.2),
      new THREE.MeshStandardMaterial({
        color: 0x52eeff,
        emissive: 0x22d4ff,
        emissiveIntensity: 1.8,
        transparent: true,
        opacity: 0.16,
        flatShading: true,
      }),
    );
    gazeStitchedBridge.position.set(0, 0.14, 2.0);
    gazeStitchedBridge.visible = false;
    group.add(gazeStitchedBridge);

    // Core lighting
    const eyeLight = new THREE.PointLight(0xe62e4d, 9.0, 36, 1.4);
    eyeLight.position.set(0, 8.5, -12);
    group.add(eyeLight);

    const gateBack = createWaygate(0xb86bff);
    gateBack.position.set(0, 0, 28.0);
    group.add(gateBack);
    interactables.push({ id: 'eye_to_ashen', x: 0, z: 28.0, radius: 3.3, label: 'The Ashen Horizon', actionHint: 'Return to Ashen Horizon', kind: 'waygate', targetRegion: 'ashen_horizon' });

    // Optional Mage 6: The Unwritten (Reality Stitch Mastery + 4th Memory Fragment for Secret Ending)
    const unwritten = createStarlessOneNpc(textures);
    unwritten.position.set(-8.5, 0, 20.5);
    unwritten.rotation.y = 0.65;
    group.add(unwritten);
    colliders.push({ x: -8.5, z: 20.5, r: 0.9 });
    interactables.push({
      id: 'mage_the_unwritten',
      x: -8.5,
      z: 20.5,
      radius: 3.5,
      label: 'The Unwritten (Optional Mage)',
      actionHint: progress.collectedMemories.includes('memory_first_dream')
        ? 'Speak of The First Dream'
        : 'Master Reality Stitch & Recover 4th Memory',
      kind: 'npc',
    });

    // Ancient Shrine of the Threshold
    const eyeShrine = createAncientShrine(textures);
    eyeShrine.position.set(8.8, 0, 20.5);
    eyeShrine.rotation.y = -0.6;
    group.add(eyeShrine);
    colliders.push({ x: 8.8, z: 20.5, r: 1.5 });
    interactables.push({
      id: 'shrine_eye_beyond',
      x: 8.8,
      z: 20.5,
      radius: 3.6,
      label: progress.defeatedHollowGaze ? 'Dream Convergence Altar' : 'Ancient Threshold Shrine',
      actionHint: progress.defeatedHollowGaze ? 'Choose Gridd’s Ending' : 'Attune & Restore Health / Mana',
      kind: 'shrine',
    });

    if (!progress.defeatedHollowGaze) {
      enemySpawns.push({
        id: 'boss_hollow_gaze',
        kind: 'hollow_gaze',
        x: 0,
        z: -13.5,
        hp: 750,
        damage: 28,
        speed: 3.8,
        aggroRange: 28,
        attackRange: 5.0,
        isBoss: true,
        bossName: 'The Hollow Gaze',
        bossSubtitle: 'True Final Boss · The Fracture Born of Your First Dream',
      });
    }
  }

  // Universal outer-rim scenic boulders/ruins & instanced foliage tufts for lush biome density
  const instFoliage = createInstancedFoliage(region, playableRadius, groundHeightAt);
  if (instFoliage) {
    instFoliage.userData.noGroundSeat = true;
    group.add(instFoliage);
  }
  if (
    region !== 'rootbound_catacombs' &&
    region !== 'castle_hollow_kings' &&
    region !== 'forgotten_observatory' &&
    region !== 'dim_endless_cathedral' &&
    region !== 'the_eye_beyond'
  ) {
    const outerRockTint =
      region === 'ashen_horizon'
        ? 0x452d36
        : region === 'sunken_heaven'
          ? 0x6b472b
          : region === 'moons_kingdom'
            ? 0x526b94
            : 0x3b3f5e;
    const outerMossTint =
      region === 'ashen_horizon'
        ? 0x7d3626
        : region === 'astral_grasslands'
          ? 0x389eb8
          : region === 'moons_kingdom'
            ? 0x68c4e8
            : 0x2d5e59;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.35;
      const dist = playableRadius + 4.5 + (i % 3) * 3.5;
      const rx = Math.cos(a) * dist;
      const rz = Math.sin(a) * dist;
      if (Math.abs(rx) < 4.5 || Math.abs(rz) < 4.5) continue;
      const rock = createMossyBoulder(textures, 1.35 + (i % 3) * 0.45, outerRockTint, outerMossTint);
      rock.position.set(rx, 0, rz);
      rock.rotation.y = a * 2.1;
      group.add(rock);
    }
  }

  // Automatic terrain ground-seating pass: keeps every grounded tree, cottage, prop, NPC, chest & brazier flush on organic elevation!
  for (const child of group.children) {
    if (child.userData && child.userData.noGroundSeat) continue;
    if (child instanceof THREE.HemisphereLight || child instanceof THREE.DirectionalLight) continue;
    if (child instanceof THREE.PointLight) {
      child.position.y += groundHeightAt(child.position.x, child.position.z);
      continue;
    }
    if (Math.abs(child.position.y) <= 0.25) {
      child.position.y += groundHeightAt(child.position.x, child.position.z);
    }
  }
  spawnPoint.y = groundHeightAt(spawnPoint.x, spawnPoint.z);

  void meta;

  return {
    group,
    spawnPoint,
    playableRadius,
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
    gazeFractureChasm,
    gazeStitchedBridge,
    orrery,
    stitchedBridge,
    observatoryVaultBarrier,
    enemySpawns,
    catacombGate,
    catacombGateOpen,
    riverCausewayGroup,
    riverCausewayRaised,
    skyLights,
    skyboxRig,
    campfires,
    groundHeightAt,
  };
}
