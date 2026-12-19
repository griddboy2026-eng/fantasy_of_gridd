import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GriddAudio } from './audio';
import {
  animateHumanoidRig,
  animateNpcRig,
  animateQuadrupedRig,
  updateClothPanel,
  type NpcAnimRig,
} from './characterSystem';
import { animateGriddSkybox, setSkyboxDetail, setSkyboxMood } from './environment';
import {
  createCompanionModel,
  createEnemyVisual,
  createWandererModel,
  type CompanionRig,
  type EnemyKind,
  type EnemyVisualRig,
  type SecretWallRig,
  type WandererRig,
} from './models';
import {
  computePlayerStats,
  evaluateEndings,
  getAchievementById,
  getActiveWeaponCategory,
  getGearById,
  getSpellById,
  getTrinketById,
  getTrustTier,
  getUnlockedSpells,
  getWeaponCombatProfile,
} from './systems';
import { createPs1Textures, type TexturePack } from './textures';
import {
  REGION_META,
  type BossStatus,
  type CutsceneCategory,
  type CutsceneState,
  type DialogueMessage,
  type EndingId,
  type EnemyArchetype,
  type GamepadSettings,
  type HudSnapshot,
  type NearbyPrompt,
  type NightOfAshEvent,
  type NightOfAshThreatId,
  type OreType,
  type RegionId,
  type SavedProgress,
  type SpellId,
  type TimeOfDayPhase,
  type TransitionVeilState,
  type WeaponCategory,
  type WeatherType,
} from './types';
import { buildContinentScene } from './continentBuilder';
import {
  ContinentChunkManager,
  CONTINENT_HALF_H,
  CONTINENT_HALF_W,
  FRONTIER_MAX_X,
  FRONTIER_MAX_Z,
  FRONTIER_MIN_Z,
  formatContinentMiles,
  getBridgeDeckHeightAt,
  getContinentRegionAt,
  getCosmicRiverInfo,
  getRegionAnchor,
  getRoadWeight,
  getWalkableHeight,
  isDeepRiverWater,
  isInsideAcidPoolZone,
  isInsideFrontierCorridor,
} from './openWorld';
import { DualShockGamepadManager } from './gamepad';
import { VolumetricAtmosphereManager } from './atmosphereFx';
import { LivingVillageManager } from './livingVillage';
import {
  TrinketVolumetricRig,
  VolumetricMagicManager,
  createVolumetricProjectileMesh,
  createVolumetricStarBeam,
} from './volumetricMagic';
import { ContinentWildlifeManager } from './wildlife';
import {
  BOSS_COMBAT_LINES,
  ENEMY_TAUNTS,
  GriddVoiceDirector,
  LYRA_BANTER,
} from './voiceActing';
import type { ExtractedPackSnapshot, FoliageSlot, FoliageSlotStatus } from './foliageAssets';
import {
  NpcAssetRegistry,
  disposeOverheadHealthBar,
  updateOverheadHealthBar,
  type ExtractedNpcPackSnapshot,
  type NpcModelInstanceController,
  type NpcMotionState,
  type NpcSlot,
  type NpcSlotStatus,
} from './npcAssets';
import {
  QUALITY_TIER_PROFILES,
  detectHardwareGraphicsTier,
  detectPreInitLowTier,
  disposeObject3DTree,
  getWebGlRendererString,
  isSafeModeEnabled,
  loadGraphicsSettings,
  saveGraphicsSettings,
  stepTierDown,
  stepTierUp,
  type GraphicsQualitySetting,
  type GraphicsSettings,
  type PerformanceTelemetry,
  type ResolvedGraphicsTier,
} from './performance';
import {
  WeaponAssetRegistry,
  resolveWeaponAssetSlot,
  type WeaponAssetSlot,
} from './weaponAssets';
import { WildlifeAssetRegistry } from './wildlifeAssets';
import {
  clearSavedProgress,
  hasSavedProgress,
  loadSavedProgress,
  writeSavedProgress,
} from './saveData';
import type { BuiltRegion, EnemySpawnSpec, InteractablePoint } from './worldBuilder';

// Module-scope reusable math vectors & shared particle geometries (zero GC in render loop)
const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _toObj = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _npcImpactWorld = new THREE.Vector3();
const _fpvLookDir = new THREE.Vector3();
const _frustum = new THREE.Frustum();
const _projScreenMatrix = new THREE.Matrix4();
const _enemyWorldPos = new THREE.Vector3();
const _cullWorldPos = new THREE.Vector3();
const _tetherStart = new THREE.Vector3();
const _tetherEnd = new THREE.Vector3();
const _tetherDir = new THREE.Vector3();

const SHARED_SPARK_GEO = new THREE.OctahedronGeometry(0.11, 0);
SHARED_SPARK_GEO.userData.sharedAsset = true;
const SHARED_TETHER_GEO = new THREE.CylinderGeometry(0.11, 0.11, 1, 5);
SHARED_TETHER_GEO.userData.sharedAsset = true;

interface ActiveEnemy {
  spec: EnemySpawnSpec;
  archetype: EnemyArchetype;
  rig: EnemyVisualRig;
  hp: number;
  maxHp: number;
  poise: number;
  maxPoise: number;
  guardRaised: boolean;
  guardBrokenTimer: number;
  staggerTimer: number;
  buffTimer: number;
  accumDt?: number;
  vx: number;
  vz: number;
  prevX: number;
  prevZ: number;
  strikeRecoilTimer: number;
  deathTimer: number; // 0 = alive, >0..1.35 = collapsing, -1 = removed
  attackCooldown: number;
  specialCooldown: number;
  supportBuffCooldown: number;
  hitFlashTimer: number;
  chillTimer: number;
  timeSurgeTimer: number;
  telegraphTimer: number;
  telegraphMax: number;
  telegraphAction:
    | 'none'
    | 'brute_slam'
    | 'caster_bolt'
    | 'swarmer_burst'
    | 'miniboss_sig1'
    | 'miniboss_sig2'
    | 'miniboss_sig3';
  telegraphX: number;
  telegraphZ: number;
  telegraphRadius: number;
  strafeSign: number;
  burstHitsLeft: number;
  miniBossCycle: number;
  alive: boolean;
  fromNightOfAsh: boolean;
  skyDropActive: boolean;
  skyDropped: boolean;
  voiceIntroSpoken?: boolean;
  voicePhase70Spoken?: boolean;
  voicePhase35Spoken?: boolean;
  dormant?: boolean;
  purgeActive?: boolean;
  purgeProgress?: number;
  purgeCooldownUsed?: boolean;
  minionSpawnTimer?: number;
  lavaQueenShield?: boolean;
  // Act V Frontier Boss Mechanics
  moltenCoreShield?: boolean;
  cinderPhase2Reignited?: boolean;
  astralBarrier?: boolean;
  cryptTeleportTimer?: number;
  starlightWaveTimer?: number;
  architectPhase?: 1 | 2 | 3;
}

function resolveEnemyArchetype(spec: EnemySpawnSpec): EnemyArchetype {
  if (spec.archetype) return spec.archetype;
  if (spec.isBoss) return 'boss';
  switch (spec.kind) {
    case 'corrupted_wolf':
    case 'giant_bat':
    case 'astral_wolf':
    case 'shadow_spirit':
    case 'floating_shadow':
    case 'mist_wraith':
    case 'flame_skeleton':
    case 'frost_minion':
      return 'swarmer';
    case 'armored_skeleton':
    case 'void_knight':
    case 'ember_knight':
    case 'possessed_warrior':
    case 'drowned_skeleton':
    case 'moon_cursed_skeleton':
    case 'corrupted_armor_guard':
      return 'shield_guard';
    case 'rogue_dark_mage':
    case 'dark_apprentice':
    case 'astral_dark_mage':
    case 'lava_queen':
      return 'caster';
    case 'mountain_troll':
    case 'river_troll':
    case 'ash_troll':
    case 'corrupted_troll':
    case 'mountain_beast':
    case 'celestial_guardian':
    case 'frost_golem':
    case 'magma_golem':
    case 'rock_golem':
    case 'orc_warrior':
    case 'flame_skeleton_leader':
      return 'brute';
    default:
      return 'swarmer';
  }
}

interface ActiveProjectile {
  mesh: THREE.Group;
  light: THREE.PointLight | null;
  vx: number;
  vz: number;
  life: number;
  damage: number;
  fromPlayer: boolean;
  colorHex: number;
  trailTimer: number;
  piercing?: boolean;
  staggerOnHit?: boolean;
  revealsMist?: boolean;
  hitIds?: Set<string>;
}

interface SparkBurst {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface ActiveStarBeam {
  group: THREE.Group;
  x: number;
  z: number;
  life: number;
  maxLife: number;
  fromPlayer: boolean;
  damage: number;
  triggered: boolean;
  telegraphDelay: number;
}

interface ActiveTether {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

function hasExistingSave(): boolean {
  return hasSavedProgress();
}

function defaultProgress(): SavedProgress {
  return {
    region: 'whispering_woods',
    weapon: 'damaged_sword',
    weaponTier: 0,
    armorTier: 0,
    armorDurability: 100,
    hasEmberSpark: false,
    hasFrostVeil: false,
    hasStarfall: false,
    hasGravityThread: false,
    hasRiftStep: false,
    hasRealityStitch: false,
    hasShadowVeil: false,
    activeSpell: 'ember_spark',
    spellWheelSlots: ['ember_spark', null, null, null],
    equippedTrinket: null,
    ownedTrinkets: [],
    metMages: [],
    equippedGear: {
      main_weapon: 'damaged_blade_gear',
      legs: 'wanderer_greaves',
      magical_accessory: 'celestial_pendant',
    },
    ownedGear: ['damaged_blade_gear', 'wanderer_greaves', 'celestial_pendant'],
    villagerTrust: 10,
    villageTrust: {
      hollowbrook: 10,
      mistveil_landing: 0,
      thornwatch_outpost: 0,
    },
    moonShards: 30,
    potions: 3,
    ores: {
      moonstone: 0,
      ember_ore: 0,
      ancient_iron: 0,
      void_crystal: 0,
    },
    openedChests: [],
    minedNodes: [],
    ignitedBraziers: [],
    alignedAnchors: [],
    collectedMemories: [],
    unlockedShrines: ['whispering_woods'],
    brokenWalls: [],
    seenCutscenes: [],
    companionRecruited: false,
    activeQuests: ['quest_ember_watch'],
    completedQuests: [],
    riverCausewayRaised: false,
    castleSecretOpened: false,
    observatoryVaultOpened: false,
    defeatedHollowStag: false,
    defeatedGravekeeper: false,
    defeatedFacelessKing: false,
    defeatedMirrorWanderer: false,
    defeatedHollowMoon: false,
    defeatedHollowSun: false,
    defeatedHollowGaze: false,
    postGamePortalsUnlocked: false,
    hasRoyalMemoryFragment: false,
    hasCelestialKey: false,
    hasLunarHeart: false,
    hasSolarHeart: false,
    eyeBeyondOpened: false,
    brannickTrustGiftClaimed: false,
    completedAshNights: 0,
    discoveredLore: [],
    weather: 'fog',
    timeOfDay: 'midnight',
    chosenEnding: null,
    dreamCycle: 1,
    hasHeartOfWinter: false,
    hasIceStaff: false,
    defeatedFrostGolem: false,
    defeatedLavaQueen: false,
    rescuedSlavesCount: 0,
    unlockedCages: [],
    cooledBraziers: [],
    ferryUnlockedRivers: [],
    achievements: [],
    echoingSporesCollected: [],
    hasMistRod: false,
    defeatedCryptWarden: false,
    defeatedCinderColossus: false,
    defeatedAstralSentinel: false,
    defeatedArchitectOfFractures: false,
    hasPeaceBringer: false,
    mendedDimensionalTears: [],
  };
}

function loadProgress(): SavedProgress {
  return loadSavedProgress(defaultProgress());
}

function saveProgress(p: SavedProgress): void {
  writeSavedProgress(p);
}

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

const ORE_LABELS: Record<OreType, string> = {
  moonstone: 'Moonstone',
  ember_ore: 'Ember Ore',
  ancient_iron: 'Ancient Iron',
  void_crystal: 'Void Crystal',
};

export class GriddEngine {
  private container: HTMLElement;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private onFatalError?: (message: string) => void;
  private safeMode: boolean;
  private lazyAssetsStarted = false;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: TexturePack;
  private audio: GriddAudio;
  private voiceDirector: GriddVoiceDirector;
  private isSoftwareGl: boolean;
  private ps1LowRes = false;

  // Hardware-tiered Graphics Settings, Dynamic Resolution, Bloom & Telemetry
  private graphicsSettings: GraphicsSettings = loadGraphicsSettings();
  private autoDetectedTier: ResolvedGraphicsTier = 'medium';
  private resolvedTier: ResolvedGraphicsTier = 'medium';
  private dynamicScale = 1.0;
  private currentRenderScale = 1.0;
  private lowFpsTimer = 0;
  private highFpsTimer = 0;
  private startupBenchTime = 0;
  private startupBenchFrames = 0;
  private startupBenchDone = false;
  private fpsAccumTime = 0;
  private fpsAccumFrames = 0;
  private currentFps = 60;
  private frameCounter = 0;
  private inFrostCaveZone = false;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private sceneEnvTexture: THREE.Texture | null = null;

  private progress: SavedProgress;
  private hasSavedGame = hasExistingSave();
  private wanderer: WandererRig;
  private companion: CompanionRig | null = null;
  private companionFireCooldown = 1.8;
  private currentRegion: BuiltRegion | null = null;
  private chunkManager: ContinentChunkManager;
  private wildlifeManager: ContinentWildlifeManager;
  private wildlifeRegistry: WildlifeAssetRegistry;
  private weaponRegistry: WeaponAssetRegistry;
  private customWeaponSlot: WeaponAssetSlot | null = null;
  private customWeaponMount: THREE.Group | null = null;
  private customFpvWeaponMount: THREE.Group | null = null;
  private fpvFallbackBladeGroup!: THREE.Group;
  private weaponLoadSeq = 0;
  private atmosphereFx: VolumetricAtmosphereManager;
  private livingVillage: LivingVillageManager;
  private npcRegistry: NpcAssetRegistry;
  private customNpcOverlays = new Map<
    object,
    { slot: NpcSlot; protoId: string; revision: number; controller: NpcModelInstanceController }
  >();
  private preRecruitCompanion: CompanionRig | null = null;
  private volumetricMagic: VolumetricMagicManager;
  private trinketVfx: TrinketVolumetricRig;
  private claimedScenarioIds = new Set<string>();
  private mainKeyLight: THREE.DirectionalLight | null = null;
  private continentLoaded = false;
  private activeNpcs: NpcAnimRig[] = [];
  private enemies: ActiveEnemy[] = [];
  private projectiles: ActiveProjectile[] = [];
  private sparks: SparkBurst[] = [];
  private freeSparks: SparkBurst[] = [];
  private starBeams: ActiveStarBeam[] = [];
  private tethers: ActiveTether[] = [];
  private freeTethers: ActiveTether[] = [];

  // Camera perspective (SPV/FPV), free-look drag & intelligent snapback
  private cameraMode: 'spv' | 'fpv' = 'spv';
  private spiritSightActive = false;
  private cameraDragging = false;
  private cameraFreeLookHold = 0;
  private fpvGroup: THREE.Group;
  private fpvWeaponPivot: THREE.Group;
  private fpvSpellHand: THREE.Group;
  private fpvSpellRing: THREE.Mesh;

  // Independent world-space autonomous companion AI (never glued to player's back)
  private companionState: 'idle_look' | 'wander' | 'inspect_prop' | 'catch_up_run' = 'idle_look';
  private companionTargetX = 0;
  private companionTargetZ = 0;
  private companionYaw = 0;
  private companionStateTimer = 2.4;

  // Player kinematic, skeletal & combat state
  private prevPlayerX = 0;
  private prevPlayerZ = 0;
  private prevPlayerYaw = Math.PI;
  private prevCompanionX = 0;
  private prevCompanionZ = 0;
  private dodgeMaxDuration = 0.25;
  private castAnimTimer = 0;
  private castAnimDuration = 0.44;
  private parryRecoilTimer = 0;
  private playerFlinchTimer = 0;
  private playerDeathProgress = 0;
  private started = false;
  private hp = 125;
  private maxHp = 125;
  private mana = 100;
  private maxMana = 100;
  private stamina = 100;
  private maxStamina = 100;
  private playerYaw = Math.PI;
  private cameraYaw = 0;
  private cameraPitch = 0.22;
  private cameraSensitivity = 1.0;
  private attackCooldown = 0;
  private attackAnimTimer = 0;
  private attackAnimDuration = 0.26;
  private comboStep: 0 | 1 | 2 | 3 = 0;
  private comboResetTimer = 0;
  private isChargingAttack = false;
  private attackChargeTimer = 0;
  private lastAttackWasHeavy = false;
  private lastAttackCategory: WeaponCategory = 'sword';
  private lastAttackVariant: 'standard' | 'dodge_counter' | 'parry_riposte' = 'standard';
  private dodgeFollowupTimer = 0;
  private riposteWindowTimer = 0;
  private pendingTwinHitTimer = 0;
  private lungeTimer = 0;
  private lungeSpeed = 0;
  private isGuarding = false;
  private parryWindowTimer = 0;
  private hitStopTimer = 0;
  private combatCallout: { text: string; tone: 'cyan' | 'amber' | 'crimson'; timer: number } | null = null;
  private lastSpokenDialogueKey = '';
  private spellCooldown = 0;
  private frostCooldown = 0;
  private starfallCooldown = 0;
  private gravityCooldown = 0;
  private riftCooldown = 0;
  private stitchCooldown = 0;
  private lunarHeartCooldown = 0;
  private solarHeartCooldown = 0;
  private shadowVeilCooldown = 0;
  private frostVeilTimer = 0;
  private realityStitchTimer = 0;
  private shadowVeilTimer = 0;
  private lunarSlowTimer = 0;
  private solarBlindingTimer = 0;
  private crescentFogTimer = 0;
  private hollowGazePhase: 0 | 1 | 2 | 3 = 0;
  private dodgeTimer = 0;
  private invulnTimer = 0;
  private hazardBurnCooldown = 0;
  private dodgeDirX = 0;
  private dodgeDirZ = 0;
  private playerDead = false;
  private handleFirstGestureUnlockBound: () => void = () => {};

  // Seamless Biome Barriers, Cutscenes & Atmospheric World Polish
  private transitionVeil: TransitionVeilState | null = null;
  private transitionTimer = 0;
  private transitionSwitched = false;
  private pendingTransitionRegion: RegionId | null = null;
  private barrierCooldown = 0;
  private cutscene: CutsceneState | null = null;
  private cutsceneFocus = new THREE.Vector3();
  private hasCutsceneFocus = false;
  private treesTurnedCount = 0;
  private starsShiftedCount = 0;
  private villageLoopTimer = 0;
  private villageLoopCycle = 1;
  private lastPlayerSpell: 'ember' | 'frost' | 'starfall' | 'rift' = 'ember';
  private mirrorLastSpellLabel = '';
  private lastThreatIndex = -1;
  private activeNightOfAsh: NightOfAshEvent | null = null;
  private threatWarningTimer = 0;
  private pendingThreatSpawns: EnemySpawnSpec[] = [];
  private weatherPoints: THREE.Points | null = null;
  private footstepAccum = 0;
  private ambientCueTimer = 11;
  private dialogue: DialogueMessage | null = null;
  private forgeOpen = false;
  private endingModalOpen = false;
  private toast: { text: string; tone: 'cyan' | 'amber' | 'crimson'; timer: number } | null = null;
  private stealthAlertLevel = 0;
  private inVolcanoStealthZone = false;
  private volcanoAlarmActive = false;
  private longStretchMoodPlayed = false;
  private achievementBanner: {
    id: string;
    title: string;
    subtitle: string;
    timer: number;
  } | null = null;

  // Input state (Keyboard + Mobile Touch Virtual Stick + DualShock Bluetooth Gamepad)
  private keys = new Set<string>();
  private virtualStickX = 0;
  private virtualStickZ = 0;
  private dragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();
  private hudEmitAccum = 0;
  private contextLost = false;
  private gamepadManager: DualShockGamepadManager;
  private gamepadActive = false;
  private gamepadName = '';
  private isSprintToggled = false;
  private isStealthCrouched = false;
  private lockedTarget: ActiveEnemy | null = null;
  private uiPaused = false;
  private customWaypointRegion: RegionId | null = null;
  private gamepadUiHandlers: {
    onToggleSettings?: () => void;
    onToggleInventory?: () => void;
    onToggleMap?: () => void;
    onBackMenu?: () => boolean;
  } = {};

  // Jump & Corrupted Acid Parkour Physics
  private playerVy = 0;
  private playerGrounded = true;
  private coyoteTimer = 0;
  private activeAcidPlatformId: string | null = null;
  private lastSafePos = new THREE.Vector3(0, 0.6, 4.5);
  private acidRespawnTimer = 0;
  private acidFlashTimer = 0;
  private nearAcidParkour = false;

  private handleResizeBound: () => void;
  private handleKeyDownBound: (e: KeyboardEvent) => void;
  private handleKeyUpBound: (e: KeyboardEvent) => void;
  private handlePointerDownBound: (e: PointerEvent) => void;
  private handlePointerMoveBound: (e: PointerEvent) => void;
  private handlePointerUpBound: () => void;
  private handleContextMenuBound: (e: MouseEvent) => void;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snap: HudSnapshot) => void,
    options?: { safeMode?: boolean; onFatalError?: (message: string) => void },
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onFatalError = options?.onFatalError;
    this.safeMode = Boolean(options?.safeMode ?? isSafeModeEnabled());
    this.isSoftwareGl = detectSoftwareGl();
    const preLowTier = this.safeMode || detectPreInitLowTier();

    if (this.safeMode) {
      this.graphicsSettings = {
        ...this.graphicsSettings,
        qualityPreset: 'low',
        lowRenderScale: true,
        showFpsHud: true,
        bloomEnabled: false,
      };
    }

    this.progress = loadProgress();
    this.syncMaxHpFromArmor();
    this.hp = this.maxHp;
    this.audio = new GriddAudio();
    this.voiceDirector = new GriddVoiceDirector((speaking) => {
      this.audio.setVoiceDucked(speaking);
    });
    this.gamepadManager = new DualShockGamepadManager({
      onConnect: (name) => {
        this.gamepadName = name;
        this.gamepadActive = true;
        this.audio.unlock();
        this.showToast(`Controller Connected: ${name}`, 'cyan');
        this.emitHud();
      },
      onDisconnect: (name) => {
        this.gamepadName = '';
        this.gamepadActive = false;
        this.isSprintToggled = false;
        this.isStealthCrouched = false;
        this.showToast(`${name} disconnected — Touch Controls active.`, 'amber');
        this.emitHud();
      },
    });
    const initialPad = this.gamepadManager.poll();
    if (initialPad.connected) {
      this.gamepadName = initialPad.name;
    }

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && !this.ps1LowRes && !preLowTier,
      powerPreference: preLowTier ? 'low-power' : 'high-performance',
      preserveDrawingBuffer: false,
    });
    const gpuName = getWebGlRendererString(this.renderer);
    this.autoDetectedTier = this.safeMode
      ? 'low'
      : detectHardwareGraphicsTier(gpuName, this.isSoftwareGl);
    this.resolvedTier = this.safeMode
      ? 'low'
      : this.graphicsSettings.qualityPreset === 'auto'
        ? this.autoDetectedTier
        : this.graphicsSettings.qualityPreset;

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    const initialShadows = !this.isSoftwareGl && !this.safeMode && QUALITY_TIER_PROFILES[this.resolvedTier].shadowsEnabled;
    this.renderer.shadowMap.enabled = initialShadows;
    this.renderer.shadowMap.type = QUALITY_TIER_PROFILES[this.resolvedTier].shadowType;
    this.applyResolution();

    this.container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.contextLost = true;
      this.onFatalError?.(
        'Graphics context was lost due to low device memory. Try Safe Mode to play smoothly.',
      );
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.contextLost = false;
    });

    this.scene = new THREE.Scene();

    // Skip heavy PMREMGenerator / RoomEnvironment GPU allocation on low-RAM & Safe Mode devices
    if (!preLowTier && !this.isSoftwareGl && this.resolvedTier !== 'low') {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.sceneEnvTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      this.scene.environment = this.sceneEnvTexture;
      pmrem.dispose();
    }

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    // Extended 2000u far plane so distant mountains & massive 1150u Gridd skybox NEVER clip!
    this.camera = new THREE.PerspectiveCamera(60, w / h, 0.14, 2000);
    this.scene.add(this.camera);

    this.textures = createPs1Textures(
      preLowTier || this.resolvedTier === 'low' ? 1 : this.renderer.capabilities.getMaxAnisotropy(),
    );
    this.wanderer = createWandererModel(this.textures, this.progress.weapon);
    this.updateWandererBladeVisual();
    this.scene.add(this.wanderer.root);

    // Build camera-attached First-Person Viewmodel Rig (visible weapon + glowing spell gauntlet)
    const fpvRig = this.buildFpvViewmodel();
    this.fpvGroup = fpvRig.root;
    this.fpvWeaponPivot = fpvRig.weaponPivot;
    this.fpvSpellHand = fpvRig.spellHand;
    this.fpvSpellRing = fpvRig.spellRing;
    this.fpvGroup.visible = false;
    this.camera.add(this.fpvGroup);

    // Initialize 70x40 sq mi streaming terrain chunks, cosmic rivers, wildlife, living villages & volumetric magic
    // Note: foliage, NPC, wildlife, and weapon .glb assets are strictly deferred until Play is pressed!
    this.chunkManager = new ContinentChunkManager(this.textures);
    this.scene.add(this.chunkManager.root);
    this.wildlifeRegistry = new WildlifeAssetRegistry();
    this.weaponRegistry = new WeaponAssetRegistry();
    this.wildlifeManager = new ContinentWildlifeManager(this.textures, this.wildlifeRegistry);
    this.scene.add(this.wildlifeManager.root);
    this.atmosphereFx = new VolumetricAtmosphereManager(this.wildlifeRegistry);
    this.scene.add(this.atmosphereFx.root);
    this.npcRegistry = new NpcAssetRegistry();
    this.livingVillage = new LivingVillageManager(this.textures, this.npcRegistry);
    this.scene.add(this.livingVillage.root);
    this.volumetricMagic = new VolumetricMagicManager();
    this.scene.add(this.volumetricMagic.root);
    this.trinketVfx = new TrinketVolumetricRig();
    this.wanderer.root.add(this.trinketVfx.root);
    this.trinketVfx.setTrinket(this.progress.equippedTrinket);

    this.syncCompanionPresence();
    this.loadRegion(this.progress.region, false);
    this.applyGraphicsSettings(true);

    if (!this.isSoftwareGl && !this.safeMode && this.resolvedTier !== 'low') {
      this.renderer.compile(this.scene, this.camera);
    }

    this.handleResizeBound = this.handleResize.bind(this);
    this.handleKeyDownBound = this.handleKeyDown.bind(this);
    this.handleKeyUpBound = this.handleKeyUp.bind(this);
    this.handlePointerDownBound = this.handlePointerDown.bind(this);
    this.handlePointerMoveBound = this.handlePointerMove.bind(this);
    this.handlePointerUpBound = this.handlePointerUp.bind(this);
    this.handleContextMenuBound = (e: MouseEvent) => e.preventDefault();

    this.handleFirstGestureUnlockBound = () => {
      this.audio.unlock();
      this.audio.setRegionTone(this.progress.region, Boolean(this.activeNightOfAsh));
      window.removeEventListener('pointerdown', this.handleFirstGestureUnlockBound);
      window.removeEventListener('touchstart', this.handleFirstGestureUnlockBound);
      window.removeEventListener('keydown', this.handleFirstGestureUnlockBound);
    };

    window.addEventListener('pointerdown', this.handleFirstGestureUnlockBound, { passive: true });
    window.addEventListener('touchstart', this.handleFirstGestureUnlockBound, { passive: true });
    window.addEventListener('keydown', this.handleFirstGestureUnlockBound, { passive: true });
    window.addEventListener('resize', this.handleResizeBound);
    window.addEventListener('keydown', this.handleKeyDownBound);
    window.addEventListener('keyup', this.handleKeyUpBound);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDownBound);
    window.addEventListener('pointermove', this.handlePointerMoveBound);
    window.addEventListener('pointerup', this.handlePointerUpBound);
    this.renderer.domElement.addEventListener('contextmenu', this.handleContextMenuBound);

    this.emitHud();
    this.clock.start();
    this.tick();
  }

  // Sketchfab .glb Drop-In Foliage Asset Loader & Multi-Asset Pack Splitter Bridge
  public getFoliageAssetStatus(): FoliageSlotStatus[] {
    return this.chunkManager.getFoliageStatus();
  }

  public getExtractedFoliagePack(): ExtractedPackSnapshot {
    return this.chunkManager.foliageRegistry.getExtractedPackSnapshot();
  }

  public subscribeFoliageAssets(listener: () => void): () => void {
    return this.chunkManager.foliageRegistry.subscribe(listener);
  }

  public async loadFoliageGlbFile(slot: FoliageSlot, file: File): Promise<void> {
    const { splitCount } = await this.chunkManager.foliageRegistry.loadFromFile(slot, file);
    if (splitCount > 1) {
      this.showToast(`Auto-split ${splitCount} sub-meshes from pack & assigned ${slot}!`, 'cyan');
    } else if (splitCount === 1) {
      this.showToast(`Loaded custom .glb foliage for ${slot}!`, 'cyan');
    }
  }

  public async loadFoliagePackFile(file: File): Promise<void> {
    const count = await this.chunkManager.foliageRegistry.loadPackFromFile(file);
    if (count > 0) {
      this.showToast(`Extracted ${count} centered sub-mesh${count === 1 ? '' : 'es'} from pack!`, 'cyan');
    }
  }

  public assignExtractedFoliage(itemId: string, slot: FoliageSlot): void {
    if (this.chunkManager.foliageRegistry.assignPackItemToSlot(itemId, slot)) {
      this.showToast(`Assigned sub-mesh to ${slot} foliage!`, 'cyan');
    }
  }

  public autoAssignFoliagePack(): void {
    const count = this.chunkManager.foliageRegistry.autoAssignPack();
    if (count > 0) {
      this.showToast(`Auto-assigned ${count} foliage slot${count === 1 ? '' : 's'} from pack!`, 'cyan');
    } else {
      this.showToast('Tap any slot button under an extracted sub-mesh to assign it.', 'amber');
    }
  }

  public clearExtractedFoliagePack(): void {
    this.chunkManager.foliageRegistry.clearExtractedPack();
  }

  public async loadFoliageGlbUrl(slot: FoliageSlot, url: string): Promise<void> {
    await this.chunkManager.foliageRegistry.loadFromUrl(slot, url);
    this.showToast(`Loaded .glb foliage URL for ${slot}!`, 'cyan');
  }

  public resetFoliageAsset(slot: FoliageSlot): void {
    this.chunkManager.foliageRegistry.resetSlot(slot);
    this.showToast(`Reset ${slot} foliage to procedural Gridd mesh.`, 'amber');
  }

  // Custom .GLB NPC Loader & Multi-NPC Pack Splitter Bridge
  public getNpcAssetStatus(): NpcSlotStatus[] {
    return this.npcRegistry.getStatusSnapshot();
  }

  public getExtractedNpcPack(): ExtractedNpcPackSnapshot {
    return this.npcRegistry.getExtractedPackSnapshot();
  }

  public subscribeNpcAssets(listener: () => void): () => void {
    return this.npcRegistry.subscribe(listener);
  }

  public async loadNpcGlbFile(slot: NpcSlot, file: File): Promise<void> {
    const { splitCount } = await this.npcRegistry.loadFromFile(slot, file);
    if (splitCount > 1) {
      this.showToast(`Auto-split ${splitCount} NPCs from pack & assigned ${slot}!`, 'cyan');
    } else if (splitCount === 1) {
      this.showToast(`Loaded custom .glb NPC for ${slot}!`, 'cyan');
    }
  }

  public async loadNpcPackFile(file: File): Promise<void> {
    const count = await this.npcRegistry.loadPackFromFile(file);
    if (count > 0) {
      this.showToast(`Extracted ${count} centered NPC${count === 1 ? '' : 's'} from pack!`, 'cyan');
    }
  }

  public assignExtractedNpc(itemId: string, slot: NpcSlot): void {
    if (this.npcRegistry.assignPackItemToSlot(itemId, slot)) {
      this.showToast(`Assigned character to ${slot} NPCs!`, 'cyan');
    }
  }

  public autoAssignNpcPack(): void {
    const count = this.npcRegistry.autoAssignPack();
    if (count > 0) {
      this.showToast(`Auto-assigned ${count} NPC slot${count === 1 ? '' : 's'} from pack!`, 'cyan');
    } else {
      this.showToast('Tap any slot button under an extracted character to assign it.', 'amber');
    }
  }

  public clearExtractedNpcPack(): void {
    this.npcRegistry.clearExtractedPack();
  }

  public async loadNpcGlbUrl(slot: NpcSlot, url: string): Promise<void> {
    await this.npcRegistry.loadFromUrl(slot, url);
    this.showToast(`Loaded .glb NPC URL for ${slot}!`, 'cyan');
  }

  public setNpcSlotHeight(slot: NpcSlot, height: number): void {
    this.npcRegistry.setSlotTargetHeight(slot, height);
  }

  public resetNpcAsset(slot: NpcSlot): void {
    this.npcRegistry.resetSlot(slot);
    this.showToast(`Reset ${slot} NPCs to procedural Gridd rig.`, 'amber');
  }

  private getEnemyNpcSlotCandidates(kind: EnemyKind): NpcSlot[] {
    switch (kind) {
      case 'frost_golem':
        return ['ice_golem'];
      case 'magma_golem':
      case 'cinder_colossus':
        return ['magma_golem'];
      case 'rock_golem':
        return ['rock_golem'];
      case 'orc_warrior':
        return ['orc_warrior'];
      case 'flame_skeleton':
      case 'forest_skeleton':
      case 'drowned_skeleton':
      case 'armored_skeleton':
      case 'moon_cursed_skeleton':
        return ['skeleton'];
      case 'flame_skeleton_leader':
      case 'crypt_warden':
        return ['skeleton_leader', 'corrupted_armor', 'skeleton'];
      case 'corrupted_armor_guard':
      case 'possessed_warrior':
      case 'void_knight':
      case 'ember_knight':
      case 'astral_sentinel':
        return ['corrupted_armor', 'village_warrior'];
      case 'lava_queen':
      case 'architect_of_fractures':
      case 'rogue_dark_mage':
      case 'dark_apprentice':
      case 'astral_dark_mage':
        return ['evil_sorceress'];
      default:
        return [];
    }
  }

  private unlockAchievement(id: string): void {
    if (this.progress.achievements.includes(id)) return;
    const def = getAchievementById(id);
    if (!def) return;
    this.progress.achievements.push(id);
    saveProgress(this.progress);
    this.achievementBanner = {
      id: def.id,
      title: def.title,
      subtitle: def.subtitle,
      timer: 5.2,
    };
    this.audio.playChime([523.25, 659.25, 783.99, 1046.5]);
    this.emitHud();
  }

  private coolVolcanoBrazier(brazier: {
    id: string;
    flame: THREE.Object3D;
    light: THREE.PointLight;
    x: number;
    y: number;
    z: number;
    cooled: boolean;
  }): boolean {
    if (brazier.cooled) return false;
    brazier.cooled = true;
    const fMesh = brazier.flame as THREE.Mesh;
    const fMat = fMesh.material as THREE.MeshStandardMaterial;
    fMat.color.setHex(0x62f2ff);
    fMat.emissive.setHex(0x2299ff);
    fMat.emissiveIntensity = 0.95;
    fMat.opacity = 0.68;
    brazier.flame.scale.set(0.88, 0.65, 0.88);
    brazier.flame.position.y = 1.62;
    brazier.light.color.setHex(0x5be8ff);
    brazier.light.intensity = 1.3;
    brazier.light.distance = 7.5;
    if (!this.progress.cooledBraziers.includes(brazier.id)) {
      this.progress.cooledBraziers.push(brazier.id);
      saveProgress(this.progress);
    }
    this.stealthAlertLevel = Math.max(0, this.stealthAlertLevel - 35);
    this.audio.playFrostShatter();
    this.spawnSparks(brazier.x, brazier.y + 1.8, brazier.z, 0x62f2ff, 22);
    this.showToast('Volcano Brazier Extinguished! Patrol vision reduced!', 'cyan');
    return true;
  }

  private syncCustomNpcOverlay(
    keyObj: object,
    root: THREE.Group,
    proceduralTarget: THREE.Object3D,
    slotOrCandidates: NpcSlot | NpcSlot[],
  ): NpcModelInstanceController | null {
    const rev = this.npcRegistry.getAssetsRevision();
    const existing = this.customNpcOverlays.get(keyObj);
    const slot: NpcSlot | null = Array.isArray(slotOrCandidates)
      ? this.npcRegistry.resolveSlot(...slotOrCandidates)
      : slotOrCandidates;
    const proto = slot ? this.npcRegistry.getPrototype(slot) : null;

    if (!proto || !slot) {
      if (existing) {
        root.remove(existing.controller.root);
        existing.controller.dispose();
        this.customNpcOverlays.delete(keyObj);
      }
      proceduralTarget.visible = true;
      return null;
    }

    if (existing && existing.slot === slot && existing.protoId === proto.id) {
      if (existing.revision !== rev) {
        const status = this.npcRegistry.getStatusSnapshot().find((s) => s.slot === slot);
        existing.controller.setTargetHeight(status?.targetHeight ?? proto.targetHeight);
        existing.revision = rev;
      }
      proceduralTarget.visible = false;
      return existing.controller;
    }

    if (existing) {
      root.remove(existing.controller.root);
      existing.controller.dispose();
      this.customNpcOverlays.delete(keyObj);
    }

    const controller = this.npcRegistry.createInstance(slot);
    if (!controller) {
      proceduralTarget.visible = true;
      return null;
    }

    root.add(controller.root);
    proceduralTarget.visible = false;
    this.customNpcOverlays.set(keyObj, {
      slot,
      protoId: proto.id,
      revision: rev,
      controller,
    });
    return controller;
  }

  private disposeCustomNpcOverlays(): void {
    for (const entry of this.customNpcOverlays.values()) {
      entry.controller.root.parent?.remove(entry.controller.root);
      entry.controller.dispose();
    }
    this.customNpcOverlays.clear();
  }

  private syncMaxHpFromArmor(): void {
    const stats = computePlayerStats(this.progress);
    this.maxHp = stats.maxHp;
    this.maxMana = stats.maxMana;
    if (this.hp > this.maxHp) this.hp = this.maxHp;
    if (this.mana > this.maxMana) this.mana = this.maxMana;
  }

  public getProgressSnapshot(): SavedProgress {
    return {
      ...this.progress,
      ores: { ...this.progress.ores },
      villageTrust: { ...this.progress.villageTrust },
      equippedGear: { ...this.progress.equippedGear },
      ownedGear: [...this.progress.ownedGear],
      ownedTrinkets: [...this.progress.ownedTrinkets],
      spellWheelSlots: [...this.progress.spellWheelSlots] as [
        SpellId | null,
        SpellId | null,
        SpellId | null,
        SpellId | null,
      ],
      brokenWalls: [...this.progress.brokenWalls],
      seenCutscenes: [...this.progress.seenCutscenes],
      activeQuests: [...this.progress.activeQuests],
      completedQuests: [...this.progress.completedQuests],
      metMages: [...this.progress.metMages],
      collectedMemories: [...this.progress.collectedMemories],
      unlockedShrines: [...this.progress.unlockedShrines],
      unlockedCages: [...this.progress.unlockedCages],
      cooledBraziers: [...this.progress.cooledBraziers],
      ferryUnlockedRivers: [...this.progress.ferryUnlockedRivers],
      achievements: [...this.progress.achievements],
      discoveredLore: [...this.progress.discoveredLore],
    };
  }

  // =========================================================================
  // MOBILE TOUCH CONTROLS, SPELL WHEEL, TRINKETS & CUTSCENE APIS
  // =========================================================================
  public setVirtualStick(x: number, z: number): void {
    this.virtualStickX = THREE.MathUtils.clamp(x, -1, 1);
    this.virtualStickZ = THREE.MathUtils.clamp(z, -1, 1);
  }

  public handleViewportResize(): void {
    this.handleResize();
  }

  public setTouchInputMode(): void {
    if (this.gamepadActive) {
      this.gamepadActive = false;
      this.emitHud();
    }
  }

  public setGamepadUiHandlers(handlers: {
    onToggleSettings?: () => void;
    onToggleInventory?: () => void;
    onToggleMap?: () => void;
    onBackMenu?: () => boolean;
  }): void {
    this.gamepadUiHandlers = handlers;
  }

  public setUiPaused(paused: boolean): void {
    this.uiPaused = paused;
    if (paused) {
      this.virtualStickX = 0;
      this.virtualStickZ = 0;
      this.cameraDragging = false;
      this.isChargingAttack = false;
      this.isGuarding = false;
      this.parryWindowTimer = 0;
    }
  }

  public setCustomWaypoint(region: RegionId | null): void {
    this.customWaypointRegion = region;
    if (region) {
      this.showToast(`Waypoint set: ${REGION_META[region].title}`, 'amber');
    } else {
      this.showToast('Waypoint reset to active quest objective', 'cyan');
    }
    this.emitHud();
  }

  public getCustomWaypoint(): RegionId | null {
    return this.customWaypointRegion;
  }

  public updateGamepadSettings(partial: Partial<GamepadSettings>): void {
    this.gamepadManager.updateSettings(partial);
    this.emitHud();
  }

  public performJump(): void {
    this.audio.unlock();
    if (
      !this.started ||
      this.playerDead ||
      this.forgeOpen ||
      this.cutscene ||
      this.acidRespawnTimer > 0
    ) {
      return;
    }
    if (this.playerGrounded || this.coyoteTimer > 0) {
      this.playerGrounded = false;
      this.coyoteTimer = 0;
      this.activeAcidPlatformId = null;
      this.playerVy = 9.2;
      this.audio.playJumpWhoosh();
      const p = this.wanderer.root.position;
      this.spawnSparks(p.x, p.y + 0.15, p.z, 0x9b72ff, 6);
    }
  }

  private performIceStaffOrActiveSpell(): void {
    if (this.progress.hasIceStaff && this.spellCooldown <= 0 && this.mana >= 10) {
      this.audio.unlock();
      if (!this.started || this.playerDead || this.forgeOpen || this.cutscene) return;
      this.mana -= 10;
      this.spellCooldown = 0.42;
      this.castAnimTimer = this.castAnimDuration;
      this.audio.playFrostShatter();
      const dirX = Math.sin(this.playerYaw);
      const dirZ = Math.cos(this.playerYaw);
      const sx = this.wanderer.root.position.x + dirX * 1.0;
      const sz = this.wanderer.root.position.z + dirZ * 1.0;
      const frostDmg = Math.round(32 + this.progress.weaponTier * 4);
      this.spawnProjectile(sx, sz, dirX * 21, dirZ * 21, frostDmg, true);
      if (this.currentRegion?.volcanoBraziers) {
        for (const vb of this.currentRegion.volcanoBraziers) {
          if (vb.cooled) continue;
          const d = Math.hypot(
            vb.x - this.wanderer.root.position.x,
            vb.z - this.wanderer.root.position.z,
          );
          if (d <= 8.0) {
            this.coolVolcanoBrazier(vb);
          }
        }
      }
      this.emitHud();
      return;
    }
    this.castSpell();
  }

  public setCameraDragging(active: boolean): void {
    this.cameraDragging = active;
    if (!active) {
      this.cameraFreeLookHold = 0.45;
    }
  }

  public rotateCameraDelta(dx: number, dy: number): void {
    if (!this.started || this.cutscene || this.uiPaused) return;
    this.cameraYaw -= dx * 0.0068 * this.cameraSensitivity;
    const minPitch = this.cameraMode === 'fpv' ? -1.36 : -1.18;
    const maxPitch = this.cameraMode === 'fpv' ? 1.3 : 1.18;
    this.cameraPitch = THREE.MathUtils.clamp(
      this.cameraPitch + dy * 0.0046 * this.cameraSensitivity,
      minPitch,
      maxPitch,
    );
    this.cameraFreeLookHold = 0.55;
  }

  public toggleCameraMode(): void {
    this.cameraMode = this.cameraMode === 'spv' ? 'fpv' : 'spv';
    const isFpv = this.cameraMode === 'fpv';
    this.wanderer.root.visible = !isFpv;
    this.fpvGroup.visible = isFpv;
    if (isFpv) {
      this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch * 0.45, -1.2, 1.2);
      this.cameraYaw = this.playerYaw + Math.PI;
    } else {
      this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch, -1.12, 1.12);
    }
    this.audio.playChime(isFpv ? [523.25, 659.25] : [659.25, 523.25]);
    this.showToast(
      isFpv ? 'First-Person View (FPV) — Full 360° Sky & World Look' : 'Third-Person View (SPV) — Auto-Snapback Orbit',
      'cyan',
    );
    this.emitHud();
  }

  public toggleSpiritSight(): void {
    this.spiritSightActive = !this.spiritSightActive;
    const active = this.spiritSightActive;
    this.currentRegion?.acidParkour?.setMistRodEquipped(
      active ||
        this.progress.equippedGear.main_weapon === 'mist_rod_gear' ||
        this.progress.equippedGear.main_weapon === 'peace_bringer_gear',
    );
    this.audio.playChime(active ? [440, 659.25, 880] : [659.25, 440]);
    this.showToast(
      active
        ? 'Spirit Sight ON — Hidden mist platforms & quest clues revealed'
        : 'Spirit Sight OFF',
      'cyan',
    );
    this.emitHud();
  }

  private buildFpvViewmodel(): {
    root: THREE.Group;
    weaponPivot: THREE.Group;
    spellHand: THREE.Group;
    spellRing: THREE.Mesh;
  } {
    const root = new THREE.Group();

    const leatherMat = new THREE.MeshStandardMaterial({
      map: this.textures.wovenCloak,
      color: 0x262945,
      roughness: 0.85,
      flatShading: true,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      map: this.textures.weatheredMetal,
      color: 0x9eb2d6,
      roughness: 0.35,
      metalness: 0.78,
      flatShading: true,
    });
    const runeMat = new THREE.MeshStandardMaterial({
      color: 0x62f2ff,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.85,
      roughness: 0.25,
      flatShading: true,
    });

    // Right-hand equipped sword + armored gauntlet
    const weaponPivot = new THREE.Group();
    weaponPivot.position.set(0.42, -0.34, -0.62);
    weaponPivot.rotation.set(0.18, -0.22, -0.14);
    root.add(weaponPivot);

    const rForearm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.36), leatherMat);
    rForearm.position.set(0.04, -0.08, 0.14);
    weaponPivot.add(rForearm);

    const rGauntlet = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.14), steelMat);
    rGauntlet.position.set(0, -0.02, -0.02);
    weaponPivot.add(rGauntlet);

    this.fpvFallbackBladeGroup = new THREE.Group();
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.045, 0.05), steelMat);
    guard.position.set(0, 0.06, -0.08);
    this.fpvFallbackBladeGroup.add(guard);

    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.62, 0.022), steelMat);
    blade.position.set(0, 0.38, -0.11);
    blade.rotation.x = -0.18;
    this.fpvFallbackBladeGroup.add(blade);

    const runeEdge = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.54, 0.028), runeMat);
    runeEdge.position.set(0, 0.37, -0.11);
    runeEdge.rotation.x = -0.18;
    this.fpvFallbackBladeGroup.add(runeEdge);
    weaponPivot.add(this.fpvFallbackBladeGroup);

    // Left-hand glowing celestial spell gauntlet + floating rune ring
    const spellHand = new THREE.Group();
    spellHand.position.set(-0.4, -0.36, -0.58);
    spellHand.rotation.set(0.12, 0.28, 0.15);
    root.add(spellHand);

    const lForearm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.34), leatherMat);
    lForearm.position.set(-0.04, -0.07, 0.12);
    spellHand.add(lForearm);

    const lGauntlet = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.14), steelMat);
    lGauntlet.position.set(0, 0, -0.03);
    spellHand.add(lGauntlet);

    const spellOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), runeMat);
    spellOrb.position.set(0.02, 0.09, -0.12);
    spellHand.add(spellOrb);

    const spellRing = new THREE.Mesh(
      new THREE.RingGeometry(0.09, 0.125, 16),
      new THREE.MeshBasicMaterial({
        color: 0x66f2ff,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      }),
    );
    spellRing.position.set(0.02, 0.09, -0.13);
    spellHand.add(spellRing);

    return { root, weaponPivot, spellHand, spellRing };
  }

  public setCameraSensitivity(value: number): void {
    this.cameraSensitivity = THREE.MathUtils.clamp(value, 0.5, 2.0);
  }

  public setActiveSpell(spellId: SpellId): void {
    const unlocked = getUnlockedSpells(this.progress);
    if (!unlocked.includes(spellId)) return;
    this.progress.activeSpell = spellId;
    saveProgress(this.progress);
    this.audio.playChime([523.25, 659.25]);
    const def = getSpellById(spellId);
    this.showToast(`Active Spell: ${def.name}${def.rapidCast ? ' (Rapid-Cast)' : ''}`, 'cyan');
    this.emitHud();
  }

  public setWheelSlot(slotIndex: 0 | 1 | 2 | 3, spellId: SpellId | null): void {
    if (spellId) {
      const unlocked = getUnlockedSpells(this.progress);
      if (!unlocked.includes(spellId)) return;
      for (let i = 0; i < 4; i++) {
        if (this.progress.spellWheelSlots[i] === spellId) {
          this.progress.spellWheelSlots[i] = null;
        }
      }
    }
    this.progress.spellWheelSlots[slotIndex] = spellId;
    saveProgress(this.progress);
    this.emitHud();
  }

  private autoSlotSpell(spellId: SpellId): void {
    if (this.progress.spellWheelSlots.includes(spellId)) return;
    const emptyIdx = this.progress.spellWheelSlots.findIndex((s) => s === null);
    if (emptyIdx !== -1) {
      this.progress.spellWheelSlots[emptyIdx] = spellId;
    }
    const unlocked = getUnlockedSpells(this.progress);
    if (unlocked.length === 1) {
      this.progress.activeSpell = spellId;
    }
  }

  public castSpell(spellId?: SpellId): void {
    const unlocked = getUnlockedSpells(this.progress);
    if (unlocked.length === 0) {
      this.showToast('Seek The Blue Hermit east of Whispering Woods to learn Ember Spark.', 'amber');
      this.emitHud();
      return;
    }
    const target = spellId && unlocked.includes(spellId) ? spellId : unlocked.includes(this.progress.activeSpell) ? this.progress.activeSpell : unlocked[0];
    if (spellId && target !== this.progress.activeSpell) {
      this.progress.activeSpell = target;
      saveProgress(this.progress);
    }
    if (!this.playerDead && !this.forgeOpen && !this.cutscene) {
      this.castAnimTimer = this.castAnimDuration;
    }
    switch (target) {
      case 'ember_spark':
        this.performEmberSpark();
        break;
      case 'frost_veil':
        this.performFrostVeil();
        break;
      case 'gravity_thread':
        this.performGravityThread();
        break;
      case 'starfall':
        this.performStarfall();
        break;
      case 'rift_step':
        this.performRiftStep();
        break;
      case 'reality_stitch':
        this.performRealityStitch();
        break;
      case 'shadow_veil':
        this.performShadowVeil();
        break;
      case 'lunar_heart':
        this.performLunarHeart();
        break;
      case 'solar_heart':
        this.performSolarHeart();
        break;
    }
  }

  public equipTrinket(trinketId: string | null): void {
    if (trinketId !== null && !this.progress.ownedTrinkets.includes(trinketId)) return;
    this.progress.equippedTrinket = trinketId;
    this.trinketVfx.setTrinket(trinketId);
    if (trinketId) {
      const p = this.wanderer.root.position;
      this.volumetricMagic.spawnBurst(p.x, p.y, p.z, 0x62f0ff, 2.2, 'stitch', 0.48);
    }
    this.syncMaxHpFromArmor();
    saveProgress(this.progress);
    this.audio.playChime([440, 587.33]);
    const item = getTrinketById(trinketId);
    this.showToast(item ? `Equipped Trinket: ${item.name}` : 'Unequipped Trinket.', 'cyan');
    this.emitHud();
  }

  private grantTrinket(trinketId: string): boolean {
    if (this.progress.ownedTrinkets.includes(trinketId)) return false;
    this.progress.ownedTrinkets.push(trinketId);
    if (!this.progress.equippedTrinket) {
      this.progress.equippedTrinket = trinketId;
      this.trinketVfx.setTrinket(trinketId);
      this.syncMaxHpFromArmor();
    }
    saveProgress(this.progress);
    return true;
  }

  private syncCompanionPresence(): void {
    if (this.preRecruitCompanion) {
      this.preRecruitCompanion.root.visible = !this.progress.companionRecruited;
    }
    if (this.progress.companionRecruited && !this.companion) {
      this.companion = createCompanionModel(this.textures);
      this.companion.root.position.set(
        this.wanderer.root.position.x - 2.2,
        0,
        this.wanderer.root.position.z + 1.8,
      );
      this.prevCompanionX = this.companion.root.position.x;
      this.prevCompanionZ = this.companion.root.position.z;
      this.scene.add(this.companion.root);
    } else if (!this.progress.companionRecruited && this.companion) {
      const overlay = this.customNpcOverlays.get(this.companion);
      if (overlay) {
        this.companion.root.remove(overlay.controller.root);
        overlay.controller.dispose();
        this.customNpcOverlays.delete(this.companion);
      }
      this.scene.remove(this.companion.root);
      this.companion = null;
    }
  }

  private triggerCutscene(
    id: string,
    category: CutsceneCategory,
    title: string,
    subtitle: string,
    speaker: string,
    accent: 'cyan' | 'amber' | 'crimson' | 'violet',
    lines: string[],
    focusPos?: { x: number; y: number; z: number },
  ): boolean {
    if (this.progress.seenCutscenes.includes(id)) return false;
    this.progress.seenCutscenes.push(id);
    saveProgress(this.progress);
    this.dialogue = null;
    this.cutscene = {
      id,
      category,
      title,
      subtitle,
      speaker,
      accent,
      lines,
      currentLine: 0,
    };
    if (focusPos) {
      this.cutsceneFocus.set(focusPos.x, focusPos.y, focusPos.z);
      this.hasCutsceneFocus = true;
    } else {
      this.hasCutsceneFocus = false;
    }
    this.audio.setDialogueDucked(true);
    this.audio.playCutsceneSting();
    if (lines.length > 0) {
      this.voiceDirector.speakDialogue(speaker, [lines[0]]);
    }
    this.emitHud();
    return true;
  }

  public advanceCutscene(): void {
    if (!this.cutscene) return;
    if (this.cutscene.currentLine + 1 < this.cutscene.lines.length) {
      const nextIdx = this.cutscene.currentLine + 1;
      this.cutscene = {
        ...this.cutscene,
        currentLine: nextIdx,
      };
      this.audio.playChime([392, 493.88]);
      this.voiceDirector.speakDialogue(this.cutscene.speaker, [this.cutscene.lines[nextIdx]]);
    } else {
      this.cutscene = null;
      this.hasCutsceneFocus = false;
      this.voiceDirector.stopSpeech();
      this.audio.setDialogueDucked(Boolean(this.dialogue));
    }
    this.emitHud();
  }

  public skipCutscene(): void {
    if (!this.cutscene) return;
    this.cutscene = null;
    this.hasCutsceneFocus = false;
    this.voiceDirector.stopSpeech();
    this.audio.setDialogueDucked(Boolean(this.dialogue));
    this.emitHud();
  }

  private beginRegionTransition(
    targetRegion: RegionId,
    label: string,
    subtitle: string,
    tone: 'indigo' | 'cyan' | 'amber' | 'crimson' | 'violet',
    isBarrier: boolean,
  ): void {
    if (this.pendingTransitionRegion) return;
    this.pendingTransitionRegion = targetRegion;
    this.transitionSwitched = false;
    this.transitionTimer = 0.56;
    this.transitionVeil = { active: true, label, subtitle, tone };
    if (isBarrier) {
      this.audio.playBarrierShift();
    } else {
      this.audio.playChime([329.63, 440, 523.25]);
    }
    this.emitHud();
  }

  private checkRegionEntryCutscene(region: RegionId): void {
    if (!this.started) return;
    if (region === 'hollowbrook_village') {
      this.triggerCutscene(
        'village_hollowbrook',
        'village_arrival',
        'Hollowbrook Village',
        'Act I · Stone-Walled Haven',
        'Elder Maren',
        'amber',
        [
          'Warm lantern smoke rises above Hollowbrook’s stone palisade—one of the last settlements still resisting the ember-lit dead.',
          'Seek Elder Maren by the chapel, Reeve Aldric by the west wall, Craftswoman Orla, Old Torven’s forge, or Lantern-Keeper Lyra by the south square.',
        ],
        { x: 0, y: 2.2, z: -11.5 },
      );
    } else if (region === 'ashen_horizon') {
      this.triggerCutscene(
        'village_ashen_horizon',
        'village_arrival',
        'The Ashen Horizon',
        'Act IV · Shattered Refuge',
        'Survivors’ Camp',
        'crimson',
        [
          'The sky splits above The Ashen Horizon. Both the corrupted Sun and Moon stare down together upon the floating fragments of Gridd.',
          'Step into the Lunar Portal west and the Solar Portal east to claim both Celestial Hearts before entering The Eye Beyond.',
        ],
        { x: 0, y: 3.5, z: -16.5 },
      );
    } else if (region === 'mistveil_rivers') {
      this.triggerCutscene(
        'biome_mistveil',
        'biome_entry',
        'The Mistveil Rivers',
        'Act II · Fog-Covered Waterways',
        'Entering New Biome',
        'cyan',
        [
          'Black fog glides over the ancient stone bridges of the Mistveil Rivers. Corruption drifts down these waterways carrying fragments of the Moon’s memories.',
          'Ring the Ancient Mist Tide Bell on the bridge to calm the current and cross to The River Seer’s Island.',
        ],
        { x: 0.8, y: 2.4, z: -2.5 },
      );
    } else if (region === 'thornwatch_highlands') {
      this.triggerCutscene(
        'biome_thornwatch',
        'biome_entry',
        'Thornwatch Highlands',
        'Act II · Crags & Mountain Forge',
        'Entering New Biome',
        'amber',
        [
          'Wind howls along the jagged granite passes of Thornwatch. Brannick Ironveil’s mountain forge burns to the west, while Steward Vaelen holds watch to the east.',
        ],
        { x: -13.8, y: 2.5, z: 8.2 },
      );
    } else if (region === 'astral_grasslands') {
      this.triggerCutscene(
        'biome_astral',
        'biome_entry',
        'The Astral Grasslands',
        'Act III · The Shattered Heavens',
        'Entering New Dimension',
        'violet',
        [
          'Gravity loosens across endless glowing grass. Both the corrupted Moon and Sun hang simultaneously overhead, and the stars silently shift whenever you look away.',
        ],
        { x: 0, y: 3.5, z: -12 },
      );
    } else if (region === 'moons_kingdom') {
      this.triggerCutscene(
        'biome_moons_kingdom',
        'biome_entry',
        "The Moon's Kingdom",
        'Act IV · Silver Dreamscape',
        'Entering Celestial Realm',
        'cyan',
        [
          'Floating staircases and silver groves hang suspended inside the corrupted Moon’s dream. Ahead floats The Hollow Moon itself.',
        ],
        { x: 0, y: 5.5, z: -18 },
      );
    } else if (region === 'sunken_heaven') {
      this.triggerCutscene(
        'biome_sunken_heaven',
        'biome_entry',
        'The Sunken Heaven',
        'Act IV · Furnace of the Sun',
        'Entering Celestial Realm',
        'amber',
        [
          'Broken golden machinery turns above seas of cooling ember. At the heart of the furnace waits The Hollow Sun.',
        ],
        { x: 0, y: 5.5, z: -18 },
      );
    } else if (region === 'the_eye_beyond') {
      this.triggerCutscene(
        'biome_eye_beyond',
        'biome_entry',
        'The Eye Beyond',
        'Act IV · Core of The Hollow Gaze',
        'Entering Final Dimension',
        'crimson',
        [
          'Every fractured memory in Gridd converges inside the silent void. Before you hangs The Hollow Gaze—the dream that forgot its dreamer.',
        ],
        { x: 0, y: 6.2, z: -18 },
      );
    }
  }

  public setEndingModalOpen(open: boolean): void {
    this.endingModalOpen = open;
    this.emitHud();
  }

  public setWeather(weather: WeatherType): void {
    this.progress.weather = weather;
    saveProgress(this.progress);
    this.rebuildWeatherParticles();
    this.applyAtmosphereTint();
    this.showToast(`Atmosphere shifted to ${weather.replace('_', ' ')}.`, 'cyan');
    this.emitHud();
  }

  public setTimeOfDay(phase: TimeOfDayPhase): void {
    this.progress.timeOfDay = phase;
    saveProgress(this.progress);
    this.applyAtmosphereTint();
    this.showToast(`Sky cycle shifted to ${phase}.`, 'amber');
    this.emitHud();
  }

  private applyAtmosphereTint(): void {
    const meta = REGION_META[this.progress.region];
    const baseSky = new THREE.Color(meta.skyColor);
    const baseFog = new THREE.Color(meta.fogColor);

    if (this.progress.timeOfDay === 'dawn') {
      baseSky.lerp(new THREE.Color(0x2e213d), 0.36);
      baseFog.lerp(new THREE.Color(0x452d42), 0.32);
    } else if (this.progress.timeOfDay === 'dusk') {
      baseSky.lerp(new THREE.Color(0x361b26), 0.38);
      baseFog.lerp(new THREE.Color(0x4a2328), 0.34);
    } else if (this.progress.timeOfDay === 'eclipse') {
      baseSky.lerp(new THREE.Color(0x0b0414), 0.48);
      baseFog.lerp(new THREE.Color(0x1f081c), 0.45);
    }

    const densityBoost =
      this.progress.weather === 'fog'
        ? 0.011
        : this.progress.weather === 'ashfall'
          ? 0.004
          : this.progress.weather === 'rain'
            ? 0.005
            : 0;

    const profile = QUALITY_TIER_PROFILES[this.resolvedTier];
    this.scene.background = baseSky;
    this.scene.fog = new THREE.FogExp2(
      baseFog.getHex(),
      (meta.fogDensity + densityBoost) * profile.fogScale,
    );
  }

  private rebuildWeatherParticles(): void {
    if (this.weatherPoints) {
      this.scene.remove(this.weatherPoints);
      this.weatherPoints.geometry.dispose();
      (this.weatherPoints.material as THREE.Material).dispose();
      this.weatherPoints = null;
    }
    const w = this.progress.weather;
    if (w === 'clear' || this.safeMode) return;

    const baseCount = w === 'fog' ? 140 : 280;
    const count = this.resolvedTier === 'low' ? Math.round(baseCount * 0.45) : baseCount;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 64;
      positions[i * 3 + 1] = Math.random() * 20 + 0.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 64;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const color =
      w === 'ashfall'
        ? 0xff8c42
        : w === 'celestial_storm'
          ? 0x62f0ff
          : w === 'rain'
            ? 0x9ec8f2
            : 0x9fa8cc;
    const mat = new THREE.PointsMaterial({
      color,
      size: w === 'fog' ? 0.36 : w === 'ashfall' ? 0.2 : 0.16,
      transparent: true,
      opacity: w === 'fog' ? 0.32 : 0.72,
      depthWrite: false,
    });
    this.weatherPoints = new THREE.Points(geo, mat);
    this.weatherPoints.frustumCulled = false;
    this.scene.add(this.weatherPoints);
  }

  public craftGearItem(itemId: string): void {
    this.audio.unlock();
    const item = getGearById(itemId);
    if (!item || !item.craftCost) return;
    if (this.progress.ownedGear.includes(itemId)) {
      this.equipGearItem(itemId);
      return;
    }

    const trustTier = getTrustTier(this.progress.villagerTrust).index;
    if (item.craftCost.minTrustTier !== undefined && trustTier < item.craftCost.minTrustTier) {
      this.showToast(`Requires Trust Tier ${item.craftCost.minTrustTier} to craft ${item.name}.`, 'crimson');
      this.emitHud();
      return;
    }
    if (this.progress.moonShards < item.craftCost.shards) {
      this.showToast(`Need ${item.craftCost.shards} Moon Shards to forge ${item.name}.`, 'crimson');
      this.emitHud();
      return;
    }
    if (item.craftCost.ores) {
      for (const [ore, amt] of Object.entries(item.craftCost.ores) as [OreType, number][]) {
        if ((this.progress.ores[ore] ?? 0) < amt) {
          this.showToast(`Need ${amt} ${ORE_LABELS[ore]} to forge ${item.name}.`, 'crimson');
          this.emitHud();
          return;
        }
      }
      for (const [ore, amt] of Object.entries(item.craftCost.ores) as [OreType, number][]) {
        this.progress.ores[ore] -= amt;
      }
    }

    this.progress.moonShards -= item.craftCost.shards;
    this.progress.ownedGear.push(itemId);
    this.progress.equippedGear[item.slot] = itemId;
    this.syncMaxHpFromArmor();
    this.hp = Math.min(this.maxHp, this.hp + 25);
    this.updateWandererBladeVisual();
    saveProgress(this.progress);
    this.audio.playAnvilStrike();
    this.spawnSparks(this.wanderer.root.position.x, 1.5, this.wanderer.root.position.z, 0xffe066, 20);
    this.showToast(`Forged & equipped ${item.name}!`, 'cyan');
    this.emitHud();
  }

  public equipGearItem(itemId: string): void {
    const item = getGearById(itemId);
    if (!item || !this.progress.ownedGear.includes(itemId)) return;
    this.progress.equippedGear[item.slot] = itemId;
    this.syncMaxHpFromArmor();
    this.updateWandererBladeVisual();
    saveProgress(this.progress);
    this.audio.playChime([392, 523.25]);
    this.showToast(`Equipped ${item.name}.`, 'cyan');
    this.emitHud();
  }

  public buySecretShopBundle(bundle: 'ores' | 'dew' | 'void'): void {
    this.audio.unlock();
    const trustTier = getTrustTier(this.progress.villagerTrust).index;
    if (trustTier < 2) {
      this.showToast('Reach Trust Tier 2 (Trusted · 40%+) to unlock the Secret Guild Shop.', 'crimson');
      this.emitHud();
      return;
    }
    const cost = bundle === 'void' ? 85 : bundle === 'ores' ? 60 : 35;
    if (this.progress.moonShards < cost) {
      this.showToast(`Need ${cost} Moon Shards.`, 'crimson');
      this.emitHud();
      return;
    }
    this.progress.moonShards -= cost;
    if (bundle === 'dew') {
      this.progress.potions += 3;
      this.showToast('Purchased +3 Pale Dew Vials from Secret Guild Shop.', 'cyan');
    } else if (bundle === 'ores') {
      this.progress.ores.ancient_iron += 2;
      this.progress.ores.moonstone += 2;
      this.progress.ores.ember_ore += 2;
      this.showToast('Purchased Ironbound Ore Crate (+2 Iron, +2 Moonstone, +2 Ember).', 'amber');
    } else {
      this.progress.ores.void_crystal += 2;
      this.showToast('Purchased +2 Void Crystals from The Nameless Smith.', 'cyan');
    }
    saveProgress(this.progress);
    this.audio.playChime([440, 587.33, 880]);
    this.emitHud();
  }

  public selectEnding(endingId: EndingId): void {
    this.audio.unlock();
    const evalRes = evaluateEndings(this.progress);
    const chosen = evalRes.endings.find((e) => e.id === endingId);
    if (!chosen || !chosen.unlocked) {
      this.showToast('Ending requirements not yet met.', 'crimson');
      return;
    }
    this.progress.chosenEnding = endingId;
    saveProgress(this.progress);
    this.scene.background = new THREE.Color(chosen.skyColorHex);
    this.scene.fog = new THREE.FogExp2(chosen.fogColorHex, 0.013);
    this.audio.playLunarHeart();
    this.audio.playChime([293.66, 369.99, 440, 587.33, 739.99, 880]);
    this.showToast(`${chosen.roman}: ${chosen.title} sealed.`, 'cyan');
    this.emitHud();
  }

  public beginNextDreamCycle(): void {
    const nextCycle = this.progress.dreamCycle + 1;
    this.progress = {
      ...this.progress,
      dreamCycle: nextCycle,
      chosenEnding: null,
      defeatedHollowStag: false,
      defeatedGravekeeper: false,
      defeatedFacelessKing: false,
      defeatedMirrorWanderer: false,
      defeatedHollowMoon: false,
      defeatedHollowSun: false,
      defeatedHollowGaze: false,
      eyeBeyondOpened: false,
      weather: 'fog',
      timeOfDay: 'midnight',
      region: 'whispering_woods',
    };
    saveProgress(this.progress);
    this.endingModalOpen = false;
    this.syncMaxHpFromArmor();
    this.hp = this.maxHp;
    this.mana = this.maxMana;
    this.loadRegion('whispering_woods', true);
    this.audio.playWhisperedName();
    this.showToast(`Dream Cycle ${nextCycle} begins — your spells and Celestial relics endure.`, 'cyan');
    this.emitHud();
  }

  public getGraphicsSettings(): GraphicsSettings {
    return { ...this.graphicsSettings };
  }

  public setGraphicsQualityPreset(preset: GraphicsQualitySetting): void {
    this.graphicsSettings.qualityPreset = preset;
    this.dynamicScale = 1.0;
    this.lowFpsTimer = 0;
    this.highFpsTimer = 0;
    this.resolvedTier = preset === 'auto' ? this.autoDetectedTier : preset;
    saveGraphicsSettings(this.graphicsSettings);
    this.applyGraphicsSettings(true);
    this.showToast(`Graphics Quality: ${preset === 'auto' ? `Auto (${QUALITY_TIER_PROFILES[this.resolvedTier].label})` : QUALITY_TIER_PROFILES[this.resolvedTier].label}`, 'cyan');
    this.emitHud();
  }

  public setLowRenderScale(enabled: boolean): void {
    this.graphicsSettings.lowRenderScale = enabled;
    saveGraphicsSettings(this.graphicsSettings);
    this.applyResolution();
    this.emitHud();
  }

  public setDynamicResolution(enabled: boolean): void {
    this.graphicsSettings.dynamicResolution = enabled;
    if (!enabled) {
      this.dynamicScale = 1.0;
      this.lowFpsTimer = 0;
      this.highFpsTimer = 0;
    }
    saveGraphicsSettings(this.graphicsSettings);
    this.applyResolution();
    this.emitHud();
  }

  public setShowFpsHud(enabled: boolean): void {
    this.graphicsSettings.showFpsHud = enabled;
    saveGraphicsSettings(this.graphicsSettings);
    this.emitHud();
  }

  public setBloomEnabled(enabled: boolean): void {
    this.graphicsSettings.bloomEnabled = enabled;
    saveGraphicsSettings(this.graphicsSettings);
    this.rebuildBloomComposer();
    this.emitHud();
  }

  private applyGraphicsSettings(refreshChunks: boolean): void {
    const profile = QUALITY_TIER_PROFILES[this.resolvedTier];
    const shadowsOn = !this.isSoftwareGl && profile.shadowsEnabled;

    this.renderer.shadowMap.enabled = shadowsOn;
    this.renderer.shadowMap.type = profile.shadowType;
    this.renderer.shadowMap.needsUpdate = true;

    if (this.mainKeyLight) {
      this.mainKeyLight.castShadow = shadowsOn;
      if (shadowsOn && profile.shadowMapSize > 0) {
        if (this.mainKeyLight.shadow.mapSize.x !== profile.shadowMapSize) {
          this.mainKeyLight.shadow.map?.dispose();
          this.mainKeyLight.shadow.map = null;
          this.mainKeyLight.shadow.mapSize.set(profile.shadowMapSize, profile.shadowMapSize);
        }
        this.mainKeyLight.shadow.camera.left = -profile.shadowBounds;
        this.mainKeyLight.shadow.camera.right = profile.shadowBounds;
        this.mainKeyLight.shadow.camera.top = profile.shadowBounds;
        this.mainKeyLight.shadow.camera.bottom = -profile.shadowBounds;
        this.mainKeyLight.shadow.camera.updateProjectionMatrix();
      }
    }

    this.chunkManager.setQualityProfile({
      chunkRadius: profile.chunkRadius,
      foliageDensity: this.safeMode ? Math.min(0.35, profile.foliageDensity) : profile.foliageDensity,
      shadowsEnabled: shadowsOn,
      lowTierMaterials: this.resolvedTier === 'low',
    });
    this.wildlifeManager.setMaxCount(this.safeMode ? 3 : profile.wildlifeMax);
    this.atmosphereFx.setMaxGlbFireflies(
      this.safeMode ? 0 : this.resolvedTier === 'low' ? 4 : this.resolvedTier === 'medium' ? 8 : 12,
    );
    if (this.currentRegion) {
      setSkyboxDetail(this.currentRegion.skyboxRig, profile.skyHighDetail);
      this.currentRegion.acidParkour?.setQualityTier(this.resolvedTier);
    }

    this.applyAtmosphereTint();
    this.applyResolution();
    this.rebuildBloomComposer();

    if (refreshChunks) {
      this.chunkManager.update(
        this.wanderer.root.position.x,
        this.wanderer.root.position.z,
        0.016,
      );
    }
  }

  private rebuildBloomComposer(): void {
    const profile = QUALITY_TIER_PROFILES[this.resolvedTier];
    const wantBloom =
      !this.isSoftwareGl &&
      !this.ps1LowRes &&
      profile.allowBloom &&
      this.graphicsSettings.bloomEnabled;

    if (!wantBloom) {
      if (this.bloomPass) {
        this.bloomPass.dispose();
        this.bloomPass = null;
      }
      if (this.composer) {
        this.composer.dispose();
        this.composer = null;
      }
      return;
    }

    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    if (!this.composer) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.24, 0.52, 0.88);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }
    const dpr = this.renderer.getPixelRatio();
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(w, h);
    this.bloomPass?.setSize(w, h);
  }

  private applyResolution(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const profile = QUALITY_TIER_PROFILES[this.resolvedTier];
    let scale = 1.0;
    if (this.ps1LowRes) {
      scale = 0.62;
    } else {
      if (this.graphicsSettings.lowRenderScale) scale *= 0.75;
      if (this.graphicsSettings.dynamicResolution) scale *= this.dynamicScale;
    }
    scale = THREE.MathUtils.clamp(scale, 0.58, 1.0);
    this.currentRenderScale = Number(scale.toFixed(2));

    const baseDpr = this.isSoftwareGl
      ? 1
      : Math.min(window.devicePixelRatio || 1, profile.maxPixelRatio);
    const dpr = Math.max(0.55, baseDpr * scale);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    if (this.composer) {
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(w, h);
      this.bloomPass?.setSize(w, h);
    }
  }

  public setPs1RetroMode(enabled: boolean): void {
    this.ps1LowRes = enabled;
    this.applyResolution();
    this.rebuildBloomComposer();
  }

  public toggleMute(): boolean {
    this.audio.unlock();
    const next = !this.audio.isMuted();
    this.audio.setMuted(next);
    this.voiceDirector.setMuted(next);
    return next;
  }

  /**
   * Starts deferred sequential loading of foliage and starting-zone NPC .glb assets.
   * Caves, volcano, and corrupted grove NPCs stream lazily as the player approaches them.
   */
  private startLazyZoneAssets(): void {
    if (this.lazyAssetsStarted) return;
    this.lazyAssetsStarted = true;
    if (!this.safeMode) {
      this.chunkManager.startLazyFoliageLoad();
      this.wildlifeManager.streamZoneWildlife(
        this.wanderer.root.position.x,
        this.wanderer.root.position.z,
      );
    }
    this.streamZoneNpcAssets(this.wanderer.root.position.x, this.wanderer.root.position.z);
    // Load only the player's currently equipped weapon .glb lazily on Play
    this.syncEquippedWeaponGlb();
  }

  private streamZoneNpcAssets(px: number, pz: number): void {
    if (!this.lazyAssetsStarted) return;
    // Always ensure core starting zone & village models are queued first
    const slots: NpcSlot[] = [
      'village_wizard',
      'village_head',
      'farmer',
      'male_villager',
      'female_villager',
      'village_warrior',
      'village_swordman',
      'skeleton',
    ];
    // Stream Frost Cave boss & golems when approaching northeastern highlands / cave
    if (px > 105 && pz < -80) {
      slots.push('ice_golem', 'rock_golem');
    }
    // Stream Volcano boss & magma enemies when approaching eastern volcanic range
    if (px > 260) {
      slots.push('magma_golem', 'evil_sorceress', 'orc_warrior');
    }
    // Stream Corrupted Groves & deep ruin champions on approach
    if (px < -70 || pz > 95 || pz < -160 || REGION_META[this.progress.region].act >= 2) {
      slots.push('skeleton_leader', 'corrupted_armor', 'orc_warrior');
    }
    void this.npcRegistry.probeSlots(slots);
  }

  public continueJourney(): void {
    this.audio.unlock();
    this.started = true;
    this.hasSavedGame = true;
    this.startLazyZoneAssets();
    this.syncCompanionPresence();
    this.audio.setRegionTone(this.progress.region, Boolean(this.activeNightOfAsh));
    this.checkRegionEntryCutscene(this.progress.region);
    this.emitHud();
  }

  public startNewJourney(): void {
    this.audio.unlock();
    this.progress = defaultProgress();
    saveProgress(this.progress);
    this.hasSavedGame = true;
    this.started = true;
    this.startLazyZoneAssets();
    this.syncMaxHpFromArmor();
    this.hp = this.maxHp;
    this.mana = this.maxMana;
    this.stamina = this.maxStamina;
    this.frostVeilTimer = 0;
    this.realityStitchTimer = 0;
    this.shadowVeilTimer = 0;
    this.lunarSlowTimer = 0;
    this.solarBlindingTimer = 0;
    this.hollowGazePhase = 0;
    this.playerDead = false;
    this.playerDeathProgress = 0;
    this.playerFlinchTimer = 0;
    this.parryRecoilTimer = 0;
    this.castAnimTimer = 0;
    this.activeNightOfAsh = null;
    this.dialogue = null;
    this.cutscene = null;
    this.forgeOpen = false;
    this.endingModalOpen = false;
    this.updateWandererBladeVisual();
    this.syncCompanionPresence();
    this.loadRegion('whispering_woods', true);
    this.audio.setRegionTone('whispering_woods', false);

    this.triggerCutscene(
      'awakening_woods',
      'biome_entry',
      'Whispering Woods',
      'Act I · The Sleeping Forest',
      'Mysterious Voice',
      'cyan',
      [
        '“Wake softly, Forgotten Wanderer. Do not let them see you remember.”',
        '“Follow the eastern forest trail to The Blue Hermit’s Watchtower for your first spell, or journey west to Hollowbrook Village.”',
      ],
      { x: 0, y: 2.2, z: 3.5 },
    );
    this.emitHud();
  }

  public startGame(): void {
    if (this.hasSavedGame) {
      this.continueJourney();
    } else {
      this.startNewJourney();
    }
  }

  public dismissDialogue(): void {
    this.dialogue = null;
    this.lastSpokenDialogueKey = '';
    this.voiceDirector.stopSpeech();
    this.audio.setDialogueDucked(Boolean(this.cutscene));
    this.emitHud();
  }

  public setForgeOpen(open: boolean): void {
    this.forgeOpen = open;
    this.emitHud();
  }

  public warpToRegion(region: RegionId, bypassPortalLock = false): void {
    if (!bypassPortalLock && !this.progress.postGamePortalsUnlocked) {
      this.showToast('Portal Travel unlocks only after completing all 4 Acts.', 'amber');
      this.emitHud();
      return;
    }
    this.audio.unlock();
    this.started = true;
    this.dialogue = null;
    this.forgeOpen = false;
    const meta = REGION_META[region];
    this.beginRegionTransition(region, meta.title, meta.subtitle, 'cyan', false);
  }

  public triggerNightOfAsh(forcedId?: NightOfAshThreatId): void {
    this.audio.unlock();
    if (this.progress.region !== 'hollowbrook_village') {
      this.showToast('Night of Ash threats occur inside Hollowbrook Village.', 'amber');
      return;
    }
    if (this.activeNightOfAsh) return;
    this.startRandomNightOfAsh(forcedId);
    this.emitHud();
  }

  public usePotion(): void {
    if (!this.started || this.playerDead || this.cutscene) return;
    if (this.progress.potions <= 0) {
      this.showToast('No Pale Dew Vials remaining.', 'amber');
      return;
    }
    if (this.hp >= this.maxHp) {
      this.showToast('Health is already full.', 'cyan');
      return;
    }
    const stats = computePlayerStats(this.progress);
    const healAmt = Math.round(65 * stats.healMultiplier);
    this.progress.potions -= 1;
    this.hp = Math.min(this.maxHp, this.hp + healAmt);
    saveProgress(this.progress);
    this.audio.playChime([440, 554.37, 659.25]);
    this.spawnSparks(this.wanderer.root.position.x, 1.3, this.wanderer.root.position.z, 0x22e6ff, 10);
    this.showToast(`Drank Pale Dew Vial (+${healAmt} HP).`, 'cyan');
    this.emitHud();
  }

  // =========================================================================
  // IRONBOUND GUILD FORGE ACTIONS (TIERS I–VI)
  // =========================================================================
  public repairArmor(): void {
    this.audio.unlock();
    if (this.progress.armorDurability >= 100) {
      this.showToast('Your armor is already fully restored.', 'amber');
      this.emitHud();
      return;
    }
    const freeTrust = this.progress.villagerTrust >= 65;
    const shardCost = freeTrust ? 0 : this.progress.villagerTrust >= 20 ? 10 : 20;

    if (!freeTrust && this.progress.moonShards < shardCost && this.progress.ores.ancient_iron < 1) {
      this.showToast(`Need ${shardCost} Moon Shards or 1 Ancient Iron to repair.`, 'crimson');
      this.emitHud();
      return;
    }

    if (!freeTrust) {
      if (this.progress.moonShards >= shardCost) {
        this.progress.moonShards -= shardCost;
      } else {
        this.progress.ores.ancient_iron -= 1;
      }
    }

    this.progress.armorDurability = 100;
    this.hp = this.maxHp;
    saveProgress(this.progress);
    this.audio.playAnvilStrike();
    this.spawnSparks(this.wanderer.root.position.x, 1.3, this.wanderer.root.position.z, 0xff9b42, 14);
    this.showToast(
      freeTrust
        ? 'Ironbound Guild restored your armor for free (Guardian Trust Oath).'
        : 'Old Torven hammered your armor back to 100% durability.',
      'amber',
    );
    this.emitHud();
  }

  public upgradeWeapon(): void {
    this.audio.unlock();
    const nextTier = this.progress.weaponTier + 1;
    if (nextTier > 6) {
      this.showToast('Weapon is already forged to Tier VI · Celestial Heart.', 'cyan');
      this.emitHud();
      return;
    }

    const recipes: Record<number, { name: string; req: Partial<Record<OreType, number>>; needsHeart?: boolean }> = {
      1: { name: 'Tier I · Iron & Wood Edge', req: { ancient_iron: 1 } },
      2: { name: 'Tier II · Ancient Iron Blade', req: { ancient_iron: 2 } },
      3: { name: 'Tier III · Moonstone Tempered', req: { moonstone: 2, ancient_iron: 1 } },
      4: { name: 'Tier IV · Ember-Forged Blade', req: { ember_ore: 2, moonstone: 1 } },
      5: { name: 'Tier V · Void Crystal Edge', req: { void_crystal: 2, ember_ore: 1 } },
      6: { name: 'Tier VI · Celestial Heart Resonance', req: { void_crystal: 1, moonstone: 1 }, needsHeart: true },
    };

    const recipe = recipes[nextTier];
    if (recipe.needsHeart && !this.progress.hasLunarHeart && !this.progress.hasSolarHeart) {
      this.showToast('Tier VI requires claiming either the Lunar Heart or Solar Heart first.', 'crimson');
      this.emitHud();
      return;
    }
    for (const [ore, amt] of Object.entries(recipe.req) as [OreType, number][]) {
      if ((this.progress.ores[ore] ?? 0) < amt) {
        this.showToast(`Need ${amt} ${ORE_LABELS[ore]} to forge ${recipe.name}.`, 'crimson');
        this.emitHud();
        return;
      }
    }

    for (const [ore, amt] of Object.entries(recipe.req) as [OreType, number][]) {
      this.progress.ores[ore] -= amt;
    }

    this.progress.weaponTier = nextTier;
    saveProgress(this.progress);
    this.updateWandererBladeVisual();
    this.audio.playAnvilStrike();
    this.spawnSparks(this.wanderer.root.position.x, 1.5, this.wanderer.root.position.z, 0xff9b42, 20);
    this.showToast(`Forged ${recipe.name}! Melee power increased.`, 'amber');
    this.emitHud();
  }

  public upgradeArmor(): void {
    this.audio.unlock();
    const nextTier = this.progress.armorTier + 1;
    if (nextTier > 6) {
      this.showToast('Armor is already at Tier VI · Celestial Heart Ward.', 'cyan');
      this.emitHud();
      return;
    }

    const recipes: Record<number, { name: string; req: Partial<Record<OreType, number>>; needsHeart?: boolean }> = {
      1: { name: 'Tier I · Ironbound Weave', req: { ancient_iron: 1 } },
      2: { name: 'Tier II · Ancient Iron Plate', req: { ancient_iron: 2 } },
      3: { name: 'Tier III · Moonstone Ward', req: { moonstone: 2 } },
      4: { name: 'Tier IV · Ember-Quenched Plate', req: { ember_ore: 2, ancient_iron: 1 } },
      5: { name: 'Tier V · Void Crystal Aegis', req: { void_crystal: 2, moonstone: 1 } },
      6: { name: 'Tier VI · Celestial Heart Plate', req: { void_crystal: 1, ember_ore: 1 }, needsHeart: true },
    };

    const recipe = recipes[nextTier];
    if (recipe.needsHeart && !this.progress.hasLunarHeart && !this.progress.hasSolarHeart) {
      this.showToast('Tier VI requires claiming either the Lunar Heart or Solar Heart first.', 'crimson');
      this.emitHud();
      return;
    }
    for (const [ore, amt] of Object.entries(recipe.req) as [OreType, number][]) {
      if ((this.progress.ores[ore] ?? 0) < amt) {
        this.showToast(`Need ${amt} ${ORE_LABELS[ore]} to forge ${recipe.name}.`, 'crimson');
        this.emitHud();
        return;
      }
    }

    for (const [ore, amt] of Object.entries(recipe.req) as [OreType, number][]) {
      this.progress.ores[ore] -= amt;
    }

    this.progress.armorTier = nextTier;
    this.progress.armorDurability = 100;
    this.syncMaxHpFromArmor();
    this.hp = this.maxHp;
    this.updateWandererBladeVisual();
    saveProgress(this.progress);
    this.audio.playAnvilStrike();
    this.spawnSparks(this.wanderer.root.position.x, 1.4, this.wanderer.root.position.z, 0x4cebff, 20);
    this.showToast(`Forged ${recipe.name}! Max HP is now ${this.maxHp}.`, 'cyan');
    this.emitHud();
  }

  public resetProgress(): void {
    clearSavedProgress();
    this.startNewJourney();
    this.showToast('Journey reset to Act I — Whispering Woods.', 'amber');
  }

  public respawnAtSafeSpot(): void {
    this.playerDead = false;
    this.playerDeathProgress = 0;
    this.playerFlinchTimer = 0;
    this.parryRecoilTimer = 0;
    this.castAnimTimer = 0;
    this.syncMaxHpFromArmor();
    this.hp = this.maxHp;
    this.mana = this.maxMana;
    this.stamina = this.maxStamina;
    this.frostVeilTimer = 0;
    this.realityStitchTimer = 0;
    this.activeNightOfAsh = null;
    this.loadRegion(this.progress.region, false);
    this.showToast('You wake again beneath the fractured heavens.', 'cyan');
    this.emitHud();
  }

  // =========================================================================
  // COMBAT DEPTH: 3-HIT COMBOS, CHARGED HEAVIES, WEAPON VARIETY & GUARD/PARRY
  // =========================================================================
  private showCombatCallout(text: string, tone: 'cyan' | 'amber' | 'crimson'): void {
    this.combatCallout = { text, tone, timer: 1.55 };
  }

  public beginAttackCharge(): void {
    this.audio.unlock();
    if (!this.started || this.playerDead || this.forgeOpen || this.cutscene) return;
    this.isGuarding = false;
    this.isChargingAttack = true;
    this.attackChargeTimer = 0;
  }

  public releaseAttackCharge(): void {
    if (!this.isChargingAttack) return;
    const heldTime = this.attackChargeTimer;
    this.isChargingAttack = false;
    this.attackChargeTimer = 0;
    const chargeRatio = Math.min(1, heldTime / 0.55);
    if (chargeRatio >= 0.42) {
      this.performHeavyAttack(chargeRatio);
    } else {
      this.performSlash();
    }
  }

  public cancelAttackCharge(): void {
    this.isChargingAttack = false;
    this.attackChargeTimer = 0;
  }

  public setGuarding(active: boolean): void {
    this.audio.unlock();
    if (!this.started || this.playerDead || this.forgeOpen || this.cutscene) {
      this.isGuarding = false;
      this.parryWindowTimer = 0;
      return;
    }
    if (active && !this.isGuarding) {
      const stats = computePlayerStats(this.progress);
      this.isChargingAttack = false;
      this.attackChargeTimer = 0;
      this.isGuarding = true;
      this.parryWindowTimer = 0.28 + stats.parryWindowBonus;
      this.emitHud();
    } else if (!active && this.isGuarding) {
      this.isGuarding = false;
      this.emitHud();
    }
  }

  public performSlash(): void {
    this.audio.unlock();
    if (!this.started || this.playerDead || this.forgeOpen || this.cutscene || this.attackCooldown > 0) return;
    this.isGuarding = false;

    const category = getActiveWeaponCategory(this.progress);
    const profile = getWeaponCombatProfile(category);

    // Check for Parry-Riposte or Dodge-Counter follow-up windows!
    let variant: 'standard' | 'dodge_counter' | 'parry_riposte' = 'standard';
    if (this.riposteWindowTimer > 0) {
      variant = 'parry_riposte';
      this.riposteWindowTimer = 0;
    } else if (this.dodgeFollowupTimer > 0) {
      variant = 'dodge_counter';
      this.dodgeFollowupTimer = 0;
    }

    const nextStep: 1 | 2 | 3 =
      variant !== 'standard'
        ? 3
        : this.comboResetTimer > 0
          ? (((this.comboStep % 3) + 1) as 1 | 2 | 3)
          : 1;
    this.comboStep = nextStep;
    this.comboResetTimer = 1.2;
    this.lastAttackWasHeavy = variant === 'parry_riposte';
    this.lastAttackCategory = category;
    this.lastAttackVariant = variant;

    const stepCadence =
      variant === 'parry_riposte'
        ? 1.05
        : variant === 'dodge_counter'
          ? 0.84
          : nextStep === 3
            ? 1.14
            : nextStep === 2
              ? 0.88
              : 1.0;
    this.attackCooldown = profile.cooldown * stepCadence;
    this.attackAnimDuration = profile.animDuration * (nextStep === 3 ? 1.18 : 1.0);
    this.attackAnimTimer = this.attackAnimDuration;
    this.lungeTimer = variant === 'standard' ? 0.1 : 0.14;
    this.lungeSpeed =
      profile.lungeSpeed *
      (variant === 'parry_riposte' ? 1.55 : variant === 'dodge_counter' ? 1.38 : nextStep === 3 ? 1.25 : 0.88);

    // Grounded combat exertion vocalization synced with combo cadence
    if (variant === 'parry_riposte') {
      this.audio.playCombatVocal('parry_kiai');
    } else if (nextStep === 3 || variant === 'dodge_counter') {
      this.audio.playCombatVocal('light_effort');
    } else if (Math.random() < 0.55) {
      this.audio.playCombatVocal('light_effort');
    }

    this.executeMeleeHitbox(variant === 'parry_riposte', 0.8, nextStep, false, variant);

    // Daggers perform a swift twin multi-hit follow-up!
    if (profile.multiHits === 2 && variant !== 'parry_riposte') {
      this.pendingTwinHitTimer = 0.095;
    }
    this.emitHud();
  }

  public performHeavyAttack(chargeRatio = 1): void {
    this.audio.unlock();
    if (!this.started || this.playerDead || this.forgeOpen || this.cutscene || this.attackCooldown > 0.15) return;
    this.isGuarding = false;

    const category = getActiveWeaponCategory(this.progress);
    const profile = getWeaponCombatProfile(category);
    if (this.stamina < 16) {
      this.showToast('Low Stamina — using quick slash!', 'amber');
      this.performSlash();
      return;
    }

    const isRiposte = this.riposteWindowTimer > 0;
    this.riposteWindowTimer = 0;
    this.dodgeFollowupTimer = 0;
    const variant: 'standard' | 'parry_riposte' = isRiposte ? 'parry_riposte' : 'standard';

    this.stamina = Math.max(0, this.stamina - 18);
    this.comboStep = 3;
    this.comboResetTimer = 0.55;
    this.lastAttackWasHeavy = true;
    this.lastAttackCategory = category;
    this.lastAttackVariant = variant;
    this.attackCooldown = profile.cooldown * 1.42;
    this.attackAnimDuration = profile.animDuration * 1.38;
    this.attackAnimTimer = this.attackAnimDuration;
    this.lungeTimer = 0.15;
    this.lungeSpeed = profile.lungeSpeed * 1.48;

    this.audio.playCombatVocal(isRiposte ? 'parry_kiai' : 'heavy_cry');
    this.executeMeleeHitbox(true, chargeRatio, 3, false, variant);
    this.emitHud();
  }

  private executeMeleeHitbox(
    isHeavy: boolean,
    chargeRatio: number,
    comboStep: 1 | 2 | 3,
    isTwinFollowup: boolean,
    variant: 'standard' | 'dodge_counter' | 'parry_riposte' = 'standard',
  ): void {
    const category = getActiveWeaponCategory(this.progress);
    const profile = getWeaponCombatProfile(category);
    const stats = computePlayerStats(this.progress);
    const isMoonlit = this.progress.weapon === 'moonlit_blade';

    // Weapon-weighted dark-fantasy steel whoosh & follow-up foley
    this.audio.playWeaponSwing(category, comboStep, isHeavy, variant === 'parry_riposte');

    const slashMat = this.wanderer.slashArc.material as THREE.MeshBasicMaterial;
    const arcScale =
      isHeavy
        ? category === 'greatsword' || category === 'hammer'
          ? 1.58
          : 1.35
        : category === 'greatsword'
          ? 1.32
          : category === 'spear'
            ? 1.25
            : category === 'dagger'
              ? 0.78
              : 1.0;
    this.wanderer.slashArc.scale.set(arcScale, arcScale, arcScale);
    slashMat.color.setHex(
      variant === 'parry_riposte'
        ? 0xffe478
        : variant === 'dodge_counter'
          ? 0x70f4ff
          : isHeavy
            ? 0xffb84d
            : category === 'staff'
              ? 0x52eeff
              : category === 'hammer'
                ? 0xff7b38
                : comboStep === 3
                  ? 0x6ef2ff
                  : this.progress.weaponTier >= 3
                    ? 0xc47bff
                    : isMoonlit
                      ? 0x22e6ff
                      : 0xd4dcf8,
    );
    slashMat.opacity = isHeavy || variant !== 'standard' ? 0.96 : 0.84;

    const mainGearId = this.progress.equippedGear.main_weapon;
    const hasMoonfall = mainGearId === 'moonfall_greatsword';
    const hasCelestialBlade = mainGearId === 'celestial_blade_gear';
    const hasSoulDagger = mainGearId === 'soul_dagger_gear';
    const hasMagmaMageBlade = mainGearId === 'magma_mage_blade_gear';
    const hasMistRod = mainGearId === 'mist_rod_gear';
    const hasPeaceBringer = mainGearId === 'peace_bringer_gear';
    const range =
      profile.range +
      (hasCelestialBlade ? 1.55 : 0) +
      (variant === 'parry_riposte' ? 0.85 : variant === 'dodge_counter' ? 0.5 : isHeavy ? 0.65 : comboStep === 3 ? 0.35 : 0);
    const arcDot = isHeavy ? Math.min(profile.arcDot, -0.15) : profile.arcDot;

    const shadowAmbush = this.shadowVeilTimer > 0 && !isTwinFollowup;
    const isCrit =
      variant === 'parry_riposte' || Math.random() < stats.critChance + (hasSoulDagger ? 0.18 : 0);
    const variantMul = variant === 'parry_riposte' ? 1.65 : variant === 'dodge_counter' ? 1.28 : 1.0;
    const comboMul = isHeavy
      ? profile.heavyScale * (0.85 + chargeRatio * 0.25) * stats.heavyDamageMultiplier
      : profile.damageScale * (comboStep === 3 ? 1.38 : comboStep === 2 ? 1.08 : 1.0);
    const damage = Math.round(
      stats.attackPower * comboMul * variantMul * (shadowAmbush ? 2.2 : 1) * (isCrit ? 1.55 : 1),
    );
    const poiseDmg = Math.round(
      (isHeavy ? profile.heavyPoiseDamage : profile.poiseDamage * (comboStep === 3 ? 1.5 : 1)) *
        (variant === 'parry_riposte' ? 1.6 : 1.0) *
        stats.poiseDamageMultiplier,
    );

    if (variant === 'parry_riposte') {
      this.showCombatCallout(`PARRY RIPOSTE · ${damage}`, 'amber');
    } else if (variant === 'dodge_counter') {
      this.showCombatCallout(`DODGE COUNTER · ${damage}`, 'cyan');
    } else if (shadowAmbush) {
      this.shadowVeilTimer = 0;
      this.showCombatCallout(`AMBUSH CRIT · ${damage}`, 'cyan');
    } else if (isHeavy) {
      this.showCombatCallout(
        category === 'spear'
          ? 'CHARGED THRUST!'
          : category === 'hammer'
            ? 'CRUSHING SLAM!'
            : 'HEAVY CLEAVE!',
        'amber',
      );
    } else if (isCrit && !isTwinFollowup) {
      this.showCombatCallout(`CRIT · ${damage}`, 'amber');
    }

    const px = this.wanderer.root.position.x;
    const pz = this.wanderer.root.position.z;
    const fwdX = Math.sin(this.playerYaw);
    const fwdZ = Math.cos(this.playerYaw);

    let hitSomething = false;
    let maxHitStop = 0;

    for (const enemy of this.enemies) {
      if (!enemy.alive || !enemy.skyDropped) continue;
      const dx = enemy.rig.root.position.x - px;
      const dz = enemy.rig.root.position.z - pz;
      const dist = Math.hypot(dx, dz);
      if (dist <= range + (enemy.spec.isBoss ? 1.2 : enemy.spec.isMiniBoss ? 0.75 : 0.45)) {
        const dot = (dx * fwdX + dz * fwdZ) / Math.max(0.001, dist);
        if (dot > arcDot || dist < 1.65) {
          const bossBonus = hasMoonfall && (enemy.spec.isBoss || enemy.spec.isMiniBoss) ? 1.2 : 1;
          const isCorruptedFoe =
            enemy.spec.kind === 'corrupted_armor_guard' ||
            enemy.spec.kind === 'astral_sentinel' ||
            enemy.spec.kind === 'crypt_warden' ||
            enemy.spec.kind === 'architect_of_fractures' ||
            enemy.spec.kind === 'void_knight' ||
            enemy.spec.kind === 'mist_wraith' ||
            enemy.spec.kind === 'ember_knight' ||
            enemy.spec.kind === 'corrupted_troll' ||
            enemy.spec.kind === 'corrupted_wolf' ||
            enemy.spec.kind === 'shadow_spirit' ||
            enemy.spec.kind === 'hollow_gaze';
          const celestialBonus = hasCelestialBlade && isCorruptedFoe ? 1.35 : 1;
          const kbScale = profile.knockback * (isHeavy ? 1.45 : comboStep === 3 ? 1.25 : 0.85);
          this.damageEnemy(
            enemy,
            Math.round(damage * bossBonus * celestialBonus),
            (dx / Math.max(0.01, dist)) * kbScale,
            (dz / Math.max(0.01, dist)) * kbScale,
            {
              poiseDamage: poiseDmg,
              isHeavy: isHeavy || variant === 'parry_riposte',
              isSpell: false,
              attackerX: px,
              attackerZ: pz,
            },
          );
          if (hasSoulDagger && isCrit) {
            this.mana = Math.min(this.maxMana, this.mana + 14);
            this.stamina = Math.min(this.maxStamina, this.stamina + 18);
            this.spawnSparks(px, this.wanderer.root.position.y + 1.25, pz, 0xb86bff, 8);
          }
          if (hasPeaceBringer) {
            this.hp = Math.min(this.maxHp, this.hp + 5);
          }
          hitSomething = true;
          maxHitStop = Math.max(maxHitStop, isHeavy ? profile.hitStop * 1.45 : profile.hitStop);
        }
      }
    }

    // Mist Rod: fires piercing mist bolt that staggers enemies & reveals hidden parkour platforms!
    if (hasMistRod && !isTwinFollowup) {
      this.spawnProjectile(px + fwdX * 1.2, pz + fwdZ * 1.2, fwdX * 18, fwdZ * 18, Math.round(stats.attackPower * 0.95), true, {
        colorHex: 0x3ef0c8,
        piercing: true,
        staggerOnHit: true,
        revealsMist: true,
      });
      this.currentRegion?.acidParkour?.revealNear(px + fwdX * 6, pz + fwdZ * 6, 15, 8.0);
    }

    // Magma Mage Blade: AoE ember cleave burst!
    if (hasMagmaMageBlade && !isTwinFollowup) {
      const py = this.wanderer.root.position.y;
      const blastX = px + fwdX * 2.4;
      const blastZ = pz + fwdZ * 2.4;
      this.volumetricMagic.spawnBurst(blastX, py + 0.45, blastZ, 0xff6222, 4.6, 'shockwave', 0.42);
      this.spawnSparks(blastX, py + 1.1, blastZ, 0xff7a2a, 14);
      for (const enemy of this.enemies) {
        if (!enemy.alive || !enemy.skyDropped) continue;
        const ed = Math.hypot(enemy.rig.root.position.x - blastX, enemy.rig.root.position.z - blastZ);
        if (ed <= 5.0) {
          this.damageEnemy(enemy, Math.round(stats.attackPower * 0.45), 0, 0, {
            isSpell: true,
            poiseDamage: 20,
          });
        }
      }
    }

    // Peace Bringer: radiant convergence wave!
    if (hasPeaceBringer && !isTwinFollowup) {
      this.spawnProjectile(px + fwdX * 1.3, pz + fwdZ * 1.3, fwdX * 20, fwdZ * 20, Math.round(stats.attackPower * 1.05), true, {
        colorHex: 0xffde7a,
        piercing: true,
        staggerOnHit: true,
        revealsMist: true,
      });
    }

    // Ice Staff of Winter: chills enemies & extinguishes fiery Volcano Braziers on strike!
    const usingIceStaff = mainGearId === 'ice_staff_gear';
    if (usingIceStaff && this.currentRegion) {
      const py = this.wanderer.root.position.y;
      this.spawnSparks(px + fwdX * 1.4, py + 1.35, pz + fwdZ * 1.4, 0x62f2ff, 8);
      if (this.currentRegion.volcanoBraziers) {
        for (const vb of this.currentRegion.volcanoBraziers) {
          if (vb.cooled) continue;
          const d = Math.hypot(vb.x - px, vb.z - pz);
          if (d <= range + 2.1 && Math.abs(vb.y - py) < 4.5) {
            this.coolVolcanoBrazier(vb);
            hitSomething = true;
          }
        }
      }
      for (const enemy of this.enemies) {
        if (!enemy.alive || !enemy.skyDropped) continue;
        const dist = Math.hypot(enemy.rig.root.position.x - px, enemy.rig.root.position.z - pz);
        if (dist <= range + 1.2) {
          enemy.chillTimer = Math.max(enemy.chillTimer, 3.5);
        }
      }
    }

    // Secret Walls: Illusionary walls yield to any melee strike; Breakable Cracked Walls shatter cleanly on Heavy Attacks (or Combo Finishers)!
    if (this.currentRegion) {
      for (const wall of this.currentRegion.secretWalls) {
        if (wall.broken) continue;
        const d = Math.hypot(wall.x - px, wall.z - pz);
        if (d <= range + 1.5) {
          if (wall.kind === 'illusionary' || isHeavy || comboStep === 3 || category === 'hammer') {
            this.breakSecretWall(wall);
            hitSomething = true;
          } else {
            this.audio.playShieldClang();
            this.spawnSparks(wall.x, 1.5, wall.z, 0xd4a46a, 8);
            this.showToast('Cracked Wall! Hold Attack for a Charged Heavy or cast Ember Spark to shatter it!', 'amber');
          }
        }
      }
    }

    if (hitSomething) {
      const manaGain = isTwinFollowup ? Math.round(profile.manaOnHit * 0.5) : profile.manaOnHit;
      this.mana = Math.min(this.maxMana, this.mana + manaGain);
      if (maxHitStop > 0 && !isTwinFollowup) {
        this.hitStopTimer = Math.max(this.hitStopTimer, maxHitStop);
      }
    }
  }

  private breakSecretWall(wall: SecretWallRig): void {
    if (wall.broken) return;
    wall.broken = true;
    wall.wallMesh.visible = false;
    wall.shimmerMesh.visible = false;
    if (this.currentRegion) {
      const idx = this.currentRegion.interactables.findIndex((i) => i.id === `wall_prompt_${wall.id}`);
      if (idx !== -1) this.currentRegion.interactables.splice(idx, 1);
    }
    if (!this.progress.brokenWalls.includes(wall.id)) {
      this.progress.brokenWalls.push(wall.id);
      saveProgress(this.progress);
    }
    this.audio.playWallBreak(wall.kind === 'illusionary');
    this.spawnSparks(wall.x, 1.8, wall.z, wall.kind === 'illusionary' ? 0x62f0ff : 0xd4a46a, 24);
    this.showToast(wall.secretHint, wall.kind === 'illusionary' ? 'cyan' : 'amber');
    this.emitHud();
  }

  public performShadowVeil(): void {
    this.audio.unlock();
    if (!this.started || this.playerDead || this.forgeOpen || this.cutscene) return;
    if (!this.progress.hasShadowVeil) {
      this.showToast('Speak with Keeper of Ash in The Ashen Horizon to learn Shadow Veil.', 'amber');
      this.emitHud();
      return;
    }
    const stats = computePlayerStats(this.progress);
    const def = getSpellById('shadow_veil');
    const cost = Math.max(5, Math.round(def.manaCost * stats.manaCostMultiplier));
    if (this.shadowVeilCooldown > 0) {
      this.showToast(`Shadow Veil recharging (${this.shadowVeilCooldown.toFixed(1)}s).`, 'amber');
      return;
    }
    if (this.mana < cost) {
      this.showToast(`Need ${cost} Mana for Shadow Veil.`, 'amber');
      return;
    }
    this.mana -= cost;
    this.shadowVeilCooldown = def.cooldown * stats.cooldownMultiplier;
    this.shadowVeilTimer = 6.0;
    this.audio.playShadowVeil();
    const svp = this.wanderer.root.position;
    this.volumetricMagic.spawnBurst(svp.x, svp.y, svp.z, 0xb86bff, 3.0, 'vortex', 0.65);
    this.spawnSparks(svp.x, svp.y + 1.3, svp.z, 0xb86bff, 18);
    this.showToast('Shadow Veil active (6s) · Next slash deals 2.2x Ambush damage!', 'cyan');
    this.emitHud();
  }

  // RAPID-CAST SPELL (0s Cooldown — no wheel needed!)
  public performEmberSpark(): void {
    this.audio.unlock();
    if (!this.started || this.playerDead || this.forgeOpen || this.cutscene) return;
    if (!this.progress.hasEmberSpark) {
      this.showToast('Speak with The Blue Hermit in the eastern Watchtower to learn Ember Spark.', 'amber');
      this.emitHud();
      return;
    }
    const stats = computePlayerStats(this.progress);
    const def = getSpellById('ember_spark');
    const cost = Math.max(4, Math.round(def.manaCost * stats.manaCostMultiplier));
    if (this.spellCooldown > 0) return;
    if (this.mana < cost) {
      this.showToast(`Not enough Mana (${cost} needed).`, 'amber');
      return;
    }

    this.mana -= cost;
    this.spellCooldown = 0.2; // Rapid-cast cadence (0s displayed cooldown)
    this.lastPlayerSpell = 'ember';
    this.audio.playEmberSpark();

    const dirX = Math.sin(this.playerYaw);
    const dirZ = Math.cos(this.playerYaw);
    const sx = this.wanderer.root.position.x + dirX * 0.9;
    const sz = this.wanderer.root.position.z + dirZ * 0.9;

    const emberDmg = Math.round((26 + this.progress.weaponTier * 4) * stats.spellDamageMultiplier);
    this.spawnProjectile(sx, sz, dirX * 20, dirZ * 20, emberDmg, true);
    this.emitHud();
  }

  // HEAVY SPELL (8s Cooldown)
  public performFrostVeil(): void {
    this.audio.unlock();
    if (!this.started || this.playerDead || this.forgeOpen || this.cutscene) return;
    if (!this.progress.hasFrostVeil) {
      this.showToast('Seek The River Seer on her island in Mistveil Rivers to learn Frost Veil.', 'cyan');
      this.emitHud();
      return;
    }
    const stats = computePlayerStats(this.progress);
    const def = getSpellById('frost_veil');
    const cost = Math.max(6, Math.round(def.manaCost * stats.manaCostMultiplier));
    if (this.frostCooldown > 0) {
      this.showToast(`Frost Veil recharging (${this.frostCooldown.toFixed(1)}s).`, 'cyan');
      return;
    }
    if (this.mana < cost) {
      this.showToast(`Not enough Mana (${cost} needed for Frost Veil).`, 'cyan');
      return;
    }

    this.mana -= cost;
    this.frostCooldown = def.cooldown * stats.cooldownMultiplier;
    this.frostVeilTimer = 6.5 + stats.frostDurationBonus;
    this.lastPlayerSpell = 'frost';
    this.audio.playFrostVeil();

    const px = this.wanderer.root.position.x;
    const py = this.wanderer.root.position.y;
    const pz = this.wanderer.root.position.z;
    this.volumetricMagic.spawnBurst(px, py, pz, 0x62f2ff, 4.4, 'ice', 0.72);
    this.spawnSparks(px, py + 1.2, pz, 0x7ef2ff, 16);

    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      const d = Math.hypot(enemy.rig.root.position.x - px, enemy.rig.root.position.z - pz);
      if (d <= 5.5) {
        enemy.chillTimer = 4.5;
        this.damageEnemy(enemy, 14, 0, 0, { isFrostStrike: true });
      }
    }

    let frozeSomething = false;
    if (this.currentRegion?.volcanoBraziers) {
      for (const vb of this.currentRegion.volcanoBraziers) {
        if (vb.cooled) continue;
        const d = Math.hypot(vb.x - px, vb.z - pz);
        if (d <= 6.2 && Math.abs(vb.y - py) < 5.0) {
          if (this.coolVolcanoBrazier(vb)) frozeSomething = true;
        }
      }
    }
    if (this.currentRegion) {
      for (const hz of this.currentRegion.frostHazards) {
        if (hz.unlocked) continue;
        const d = Math.hypot(hz.x - px, hz.z - pz);
        if (d <= hz.radius + 4.0) {
          frozeSomething = true;
          this.spawnSparks(hz.x, 1.4, hz.z, 0x8ef5ff, 18);
          if (hz.permanentUnlock) {
            hz.unlocked = true;
            hz.flameCore.visible = false;
            hz.iceShell.visible = false;
            hz.light.intensity = 0;
            this.progress.castleSecretOpened = true;
            saveProgress(this.progress);
            this.audio.playChime([523.25, 659.25, 880]);
            this.showToast('Frost Veil shattered the Secret Passage Seal! Royal Treasury open.', 'cyan');
          } else {
            hz.frozenTimer = 10.0;
            hz.flameCore.visible = false;
            hz.iceShell.visible = true;
            hz.light.color.setHex(0x4cebff);
            this.showToast('Corrupted Ember Vent frozen solid for 10s — cross safely!', 'cyan');
          }
        }
      }
    }

    if (!frozeSomething) {
      this.showToast(`Frost Veil active (${this.frostVeilTimer.toFixed(1)}s · -60% incoming damage).`, 'cyan');
    }
    this.emitHud();
  }

  // HEAVY SPELL (10s Cooldown)
  public performStarfall(): void {
    this.audio.unlock();
    if (!this.started || this.playerDead || this.forgeOpen || this.cutscene) return;
    if (!this.progress.hasStarfall) {
      this.showToast('Speak with The Starless One in Astral Grasslands to learn Starfall.', 'cyan');
      this.emitHud();
      return;
    }
    const stats = computePlayerStats(this.progress);
    const def = getSpellById('starfall');
    const cost = Math.max(8, Math.round(def.manaCost * stats.manaCostMultiplier));
    if (this.starfallCooldown > 0) {
      this.showToast(`Starfall recharging (${this.starfallCooldown.toFixed(1)}s).`, 'cyan');
      return;
    }
    if (this.mana < cost) {
      this.showToast(`Not enough Mana (${cost} needed for Starfall).`, 'cyan');
      return;
    }

    this.mana -= cost;
    this.starfallCooldown = def.cooldown * stats.cooldownMultiplier;
    this.lastPlayerSpell = 'starfall';
    this.audio.playStarfall();

    const px = this.wanderer.root.position.x;
    const pz = this.wanderer.root.position.z;
    const fwdX = Math.sin(this.playerYaw);
    const fwdZ = Math.cos(this.playerYaw);

    const targets: { x: number; z: number }[] = this.enemies
      .filter((e) => e.alive && Math.hypot(e.rig.root.position.x - px, e.rig.root.position.z - pz) < 19)
      .sort(
        (a, b) =>
          Math.hypot(a.rig.root.position.x - px, a.rig.root.position.z - pz) -
          Math.hypot(b.rig.root.position.x - px, b.rig.root.position.z - pz),
      )
      .slice(0, 3)
      .map((e) => ({ x: e.rig.root.position.x, z: e.rig.root.position.z }));

    while (targets.length < 3) {
      const idx = targets.length;
      const dist = 5.5 + idx * 3.0;
      const spread = (idx - 1) * 2.1;
      targets.push({
        x: px + fwdX * dist - fwdZ * spread,
        z: pz + fwdZ * dist + fwdX * spread,
      });
    }

    const dmg = Math.round((48 + this.progress.weaponTier * 6) * stats.spellDamageMultiplier);
    targets.forEach((pt) => {
      this.spawnStarBeam(pt.x, pt.z, true, dmg, 0);
    });

    this.showToast('Starfall summoned from the shattered sky!', 'cyan');
    this.emitHud();
  }

  // RAPID-CAST SPELL (0s Cooldown)
  public performGravityThread(): void {
    this.audio.unlock();
    if (!this.started || this.playerDead || this.forgeOpen || this.cutscene) return;
    if (!this.progress.hasGravityThread) {
      this.showToast('Speak with The Starless One in Astral Grasslands to learn Gravity Thread.', 'cyan');
      this.emitHud();
      return;
    }
    const stats = computePlayerStats(this.progress);
    const def = getSpellById('gravity_thread');
    const cost = Math.max(5, Math.round(def.manaCost * stats.manaCostMultiplier));
    if (this.gravityCooldown > 0) return;
    if (this.mana < cost) {
      this.showToast(`Not enough Mana (${cost} needed for Gravity Thread).`, 'cyan');
      return;
    }

    this.mana -= cost;
    this.gravityCooldown = 0.28; // Rapid-cast cadence (0s displayed cooldown)
    this.audio.playGravityThread();

    const px = this.wanderer.root.position.x;
    const pz = this.wanderer.root.position.z;
    let alignedAny = false;

    if (this.currentRegion) {
      for (const anchor of this.currentRegion.gravityAnchors) {
        if (anchor.aligned) continue;
        const d = Math.hypot(anchor.x - px, anchor.z - pz);
        if (d <= 13.5) {
          anchor.aligned = true;
          alignedAny = true;
          (anchor.crystal.material as THREE.MeshStandardMaterial).color.setHex(0x4eeeff);
          (anchor.crystal.material as THREE.MeshStandardMaterial).emissive.setHex(0x22d4ff);
          (anchor.ring.material as THREE.MeshBasicMaterial).color.setHex(0x4eeeff);

          this.spawnTether(px, 1.4, pz, anchor.x, anchor.crystal.position.y, anchor.z, 0xb86bff);
          this.spawnSparks(anchor.x, 2.2, anchor.z, 0x4eeeff, 18);

          if (!this.progress.alignedAnchors.includes(anchor.id)) {
            this.progress.alignedAnchors.push(anchor.id);
          }

          if (this.progress.region === 'forgotten_observatory') {
            const allAligned = this.currentRegion.gravityAnchors.every((a) => a.aligned);
            if (allAligned && this.currentRegion.observatoryVaultBarrier) {
              this.currentRegion.observatoryVaultBarrier.visible = false;
              this.progress.observatoryVaultOpened = true;
              this.audio.playChime([440, 587.33, 739.99, 880]);
              this.showToast('Both Celestial Prisms aligned — Major Observatory Vault unsealed!', 'cyan');
            } else {
              this.showToast('Celestial Prism aligned! Align the second prism to unseal the Vault.', 'cyan');
            }
          } else {
            this.showToast('Floating Gravity Anchor pulled into alignment!', 'cyan');
          }
          saveProgress(this.progress);
        }
      }
    }

    let pulledEnemy = false;
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      const dx = px - enemy.rig.root.position.x;
      const dz = pz - enemy.rig.root.position.z;
      const d = Math.hypot(dx, dz);
      if (d <= 11.5 && d > 1.5) {
        pulledEnemy = true;
        this.spawnTether(px, 1.4, pz, enemy.rig.root.position.x, 1.5, enemy.rig.root.position.z, 0x9b52ff);
        this.damageEnemy(enemy, 16, (dx / d) * 8.5, (dz / d) * 8.5);
      }
    }

    if (!alignedAny && !pulledEnemy) {
      const fwdX = Math.sin(this.playerYaw);
      const fwdZ = Math.cos(this.playerYaw);
      this.spawnTether(px, 1.4, pz, px + fwdX * 9, 2.4, pz + fwdZ * 9, 0x9b52ff);
      this.showToast('Gravity Thread cast — aim near a Floating Anchor or enemy.', 'amber');
    }
    this.emitHud();
  }

  // MEDIUM SPELL (4.5s Cooldown)
  public performRiftStep(): void {
    this.audio.unlock();
    if (!this.started || this.playerDead || this.forgeOpen || this.cutscene) return;
    if (!this.progress.hasRiftStep) {
      this.showToast('Speak with The Broken Twin in Dimension B (Forgotten Village) to learn Rift Step.', 'cyan');
      this.emitHud();
      return;
    }
    const stats = computePlayerStats(this.progress);
    const def = getSpellById('rift_step');
    const cost = Math.max(5, Math.round(def.manaCost * stats.manaCostMultiplier));
    if (this.riftCooldown > 0) {
      this.showToast(`Rift Step recharging (${this.riftCooldown.toFixed(1)}s).`, 'cyan');
      return;
    }
    if (this.mana < cost) {
      this.showToast(`Not enough Mana (${cost} needed for Rift Step).`, 'cyan');
      return;
    }

    this.mana -= cost;
    this.riftCooldown = def.cooldown * stats.cooldownMultiplier;
    this.invulnTimer = 0.45;
    this.lastPlayerSpell = 'rift';
    this.audio.playRiftStep();

    const startX = this.wanderer.root.position.x;
    const startY = this.wanderer.root.position.y;
    const startZ = this.wanderer.root.position.z;
    this.volumetricMagic.spawnBurst(startX, startY, startZ, 0xb86bff, 2.5, 'vortex', 0.52);
    this.spawnSparks(startX, startY + 1.2, startZ, 0xb86bff, 14);

    const blinkDist = 7.8;
    const targetX = startX + Math.sin(this.playerYaw) * blinkDist;
    const targetZ = startZ + Math.cos(this.playerYaw) * blinkDist;

    this.wanderer.root.position.x = targetX;
    this.wanderer.root.position.z = targetZ;

    if (this.currentRegion) {
      const rPlay = this.currentRegion.playableRadius;
      const dist = Math.hypot(this.wanderer.root.position.x, this.wanderer.root.position.z);
      if (dist > rPlay) {
        const s = rPlay / dist;
        this.wanderer.root.position.x *= s;
        this.wanderer.root.position.z *= s;
      }
      for (const c of this.currentRegion.colliders) {
        const dx = this.wanderer.root.position.x - c.x;
        const dz = this.wanderer.root.position.z - c.z;
        const minD = c.r + 0.6;
        const d = Math.hypot(dx, dz);
        if (d < minD && d > 0.001) {
          this.wanderer.root.position.x += (dx / d) * (minD - d);
          this.wanderer.root.position.z += (dz / d) * (minD - d);
        }
      }
      this.wanderer.root.position.y = this.currentRegion.groundHeightAt(
        this.wanderer.root.position.x,
        this.wanderer.root.position.z,
      );
    }

    this.volumetricMagic.spawnBurst(
      this.wanderer.root.position.x,
      this.wanderer.root.position.y,
      this.wanderer.root.position.z,
      0x4eeeff,
      2.8,
      'vortex',
      0.56,
    );
    this.spawnSparks(
      this.wanderer.root.position.x,
      this.wanderer.root.position.y + 1.2,
      this.wanderer.root.position.z,
      0x4eeeff,
      16,
    );
    this.emitHud();
  }

  // HEAVY SPELL (9s Cooldown)
  public performRealityStitch(): void {
    this.audio.unlock();
    if (!this.started || this.playerDead || this.forgeOpen || this.cutscene) return;
    if (!this.progress.hasRealityStitch) {
      this.showToast('Speak with The Broken Twin in Dimension B (Forgotten Village) to learn Reality Stitch.', 'cyan');
      this.emitHud();
      return;
    }
    const stats = computePlayerStats(this.progress);
    const def = getSpellById('reality_stitch');
    const cost = Math.max(6, Math.round(def.manaCost * stats.manaCostMultiplier));
    if (this.stitchCooldown > 0) {
      this.showToast(`Reality Stitch recharging (${this.stitchCooldown.toFixed(1)}s).`, 'cyan');
      return;
    }
    if (this.mana < cost) {
      this.showToast(`Not enough Mana (${cost} needed for Reality Stitch).`, 'cyan');
      return;
    }

    this.mana -= cost;
    this.stitchCooldown = def.cooldown * stats.cooldownMultiplier;
    this.realityStitchTimer = 14.0;
    this.hp = Math.min(this.maxHp, this.hp + 15);
    this.audio.playRealityStitch();

    this.volumetricMagic.spawnBurst(
      this.wanderer.root.position.x,
      this.wanderer.root.position.y,
      this.wanderer.root.position.z,
      0x52eeff,
      4.2,
      'stitch',
      0.78,
    );
    this.spawnSparks(
      this.wanderer.root.position.x,
      this.wanderer.root.position.y + 1.5,
      this.wanderer.root.position.z,
      0x52eeff,
      20,
    );
    if (this.progress.region === 'dim_endless_cathedral') {
      this.spawnSparks(0, 0.8, 3.5, 0x52eeff, 22);
      this.showToast('Reality Stitch repaired the Endless Cathedral nave bridge for 14s (+15 HP)!', 'cyan');
    } else if (this.progress.region === 'the_eye_beyond') {
      this.spawnSparks(0, 0.8, 2.0, 0x52eeff, 24);
      this.showToast('Reality Stitch stabilized the Unmaking Fracture for 14s (+15 HP)!', 'cyan');
    } else {
      this.showToast('Reality Stitch stabilized local fractures for 14s (+15 HP).', 'cyan');
    }
    this.emitHud();
  }

  // HEAVY CELESTIAL INVOCATION (14s Cooldown)
  public performLunarHeart(): void {
    this.audio.unlock();
    if (!this.started || this.playerDead || this.forgeOpen || this.cutscene) return;
    if (!this.progress.hasLunarHeart) {
      this.showToast("Defeat The Hollow Moon in The Moon's Kingdom to claim the Lunar Heart.", 'cyan');
      this.emitHud();
      return;
    }
    const stats = computePlayerStats(this.progress);
    const def = getSpellById('lunar_heart');
    const cost = Math.max(8, Math.round(def.manaCost * stats.manaCostMultiplier));
    if (this.lunarHeartCooldown > 0) {
      this.showToast(`Lunar Heart recharging (${this.lunarHeartCooldown.toFixed(1)}s).`, 'cyan');
      return;
    }
    if (this.mana < cost) {
      this.showToast(`Not enough Mana (${cost} needed for Lunar Heart).`, 'cyan');
      return;
    }
    this.mana -= cost;
    this.lunarHeartCooldown = def.cooldown * stats.cooldownMultiplier;
    this.lunarSlowTimer = 6.0;
    this.hp = Math.min(this.maxHp, this.hp + 35);
    this.audio.playLunarHeart();
    const lp = this.wanderer.root.position;
    this.volumetricMagic.spawnBurst(lp.x, lp.y, lp.z, 0x7ef2ff, 6.2, 'ice', 0.88);
    this.spawnSparks(lp.x, lp.y + 1.6, lp.z, 0x7ef2ff, 26);
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      enemy.chillTimer = Math.max(enemy.chillTimer, 6.0);
    }
    this.showToast('Lunar Heart Pulse! Dream-Slow 6s · +35 HP.', 'cyan');
    this.emitHud();
  }

  // HEAVY CELESTIAL INVOCATION (14s Cooldown)
  public performSolarHeart(): void {
    this.audio.unlock();
    if (!this.started || this.playerDead || this.forgeOpen || this.cutscene) return;
    if (!this.progress.hasSolarHeart) {
      this.showToast('Defeat The Hollow Sun in The Sunken Heaven to claim the Solar Heart.', 'amber');
      this.emitHud();
      return;
    }
    const stats = computePlayerStats(this.progress);
    const def = getSpellById('solar_heart');
    const cost = Math.max(8, Math.round(def.manaCost * stats.manaCostMultiplier));
    if (this.solarHeartCooldown > 0) {
      this.showToast(`Solar Heart recharging (${this.solarHeartCooldown.toFixed(1)}s).`, 'amber');
      return;
    }
    if (this.mana < cost) {
      this.showToast(`Not enough Mana (${cost} needed for Solar Heart).`, 'amber');
      return;
    }
    this.mana -= cost;
    this.solarHeartCooldown = def.cooldown * stats.cooldownMultiplier;
    this.audio.playSolarHeart();
    const px = this.wanderer.root.position.x;
    const py = this.wanderer.root.position.y;
    const pz = this.wanderer.root.position.z;
    this.volumetricMagic.spawnBurst(px, py, pz, 0xffb338, 7.2, 'shockwave', 0.85);
    this.spawnSparks(px, py + 1.8, pz, 0xffb338, 30);

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      if (!this.projectiles[i].fromPlayer) {
        this.scene.remove(this.projectiles[i].mesh);
        this.projectiles.splice(i, 1);
      }
    }

    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      const d = Math.hypot(enemy.rig.root.position.x - px, enemy.rig.root.position.z - pz);
      if (d <= 12.5) {
        const dmg = enemy.spec.kind === 'hollow_gaze' ? 95 : 75;
        this.damageEnemy(enemy, dmg, 0, 0);
      }
    }
    this.showToast('Solar Heart Nova! Projectiles vaporized & radiant blast unleashed!', 'amber');
    this.emitHud();
  }

  public performDodge(): void {
    this.audio.unlock();
    if (!this.started || this.playerDead || this.forgeOpen || this.cutscene || this.dodgeTimer > 0 || this.stamina < 20) return;
    this.isGuarding = false;
    this.isChargingAttack = false;
    this.attackChargeTimer = 0;
    this.stamina -= 20;
    this.dodgeTimer = 0.25;
    this.invulnTimer = 0.38;
    this.dodgeFollowupTimer = 0.64; // Enables Dodge-Counter rising slash follow-up!
    this.dodgeDirX = Math.sin(this.playerYaw);
    this.dodgeDirZ = Math.cos(this.playerYaw);
    // Near corrupted acid pools, quick-step adds a parkour leap arc across moving stone chunks!
    if (this.nearAcidParkour && (this.playerGrounded || this.coyoteTimer > 0)) {
      this.playerGrounded = false;
      this.coyoteTimer = 0;
      this.activeAcidPlatformId = null;
      this.playerVy = 8.4;
      this.audio.playJumpWhoosh();
    }
    this.audio.playClothRustle();
    this.audio.playCombatVocal('dodge_breath');
    const dp = this.wanderer.root.position;
    this.volumetricMagic.spawnBurst(dp.x, dp.y, dp.z, 0x62d8ff, 1.8, 'vortex', 0.36);
    this.spawnSparks(dp.x, dp.y + 0.8, dp.z, 0x62d8ff, 9);
  }

  public performInteract(): void {
    this.audio.unlock();
    if (!this.started || this.playerDead) return;
    if (this.cutscene) {
      this.advanceCutscene();
      return;
    }
    if (this.forgeOpen) {
      this.forgeOpen = false;
      this.emitHud();
      return;
    }
    if (this.dialogue) {
      this.dismissDialogue();
      return;
    }

    const prompt = this.findNearestInteractable();
    if (!prompt || !this.currentRegion) return;

    // Active Living Villagers (moving / working townsfolk across Hollowbrook & Cosmic Village)
    if (prompt.kind === 'villager') {
      const vil = this.livingVillage.getNearbyVillagerInteractable(
        this.wanderer.root.position.x,
        this.wanderer.root.position.z,
      );
      if (vil && vil.dialogueLines) {
        this.audio.playChime([392, 493.88]);
        this.dialogue = {
          speaker: vil.dialogueSpeaker ?? vil.label,
          accent: vil.dialogueAccent ?? 'amber',
          lines: vil.dialogueLines,
        };
        this.emitHud();
      }
      return;
    }

    // Knockable House Doors, Grand Chief's Longhouse Doors & Dynamic Village Scenarios
    if (prompt.kind === 'door' || prompt.kind === 'scenario') {
      const point = this.currentRegion.interactables.find((i) => i.id === prompt.id);
      if (point && point.dialogueLines) {
        if (prompt.kind === 'door') {
          this.audio.playDoorKnock();
        } else {
          this.audio.playChime([440, 587.33, 739.99]);
        }
        if (!this.claimedScenarioIds.has(point.id) && (point.rewardShards || point.rewardTrust)) {
          this.claimedScenarioIds.add(point.id);
          if (point.rewardShards) {
            this.progress.moonShards += point.rewardShards;
          }
          if (point.rewardTrust) {
            this.progress.villagerTrust = Math.min(100, this.progress.villagerTrust + point.rewardTrust);
            this.progress.villageTrust.hollowbrook = Math.min(
              100,
              this.progress.villageTrust.hollowbrook + point.rewardTrust,
            );
          }
          saveProgress(this.progress);
          const p = this.wanderer.root.position;
          this.volumetricMagic.spawnBurst(p.x, p.y, p.z, 0xffc864, 2.4, 'stitch', 0.52);
          const bonusParts: string[] = [];
          if (point.rewardShards) bonusParts.push(`+${point.rewardShards} Moon Shards`);
          if (point.rewardTrust) bonusParts.push(`+${point.rewardTrust} Village Trust`);
          if (bonusParts.length > 0) {
            this.showToast(bonusParts.join(' · '), 'amber');
          }
        }
        this.dialogue = {
          speaker: point.dialogueSpeaker ?? point.label,
          accent: point.dialogueAccent ?? 'amber',
          lines: point.dialogueLines,
        };
        this.emitHud();
      }
      return;
    }

    if (prompt.kind === 'waygate') {
      const point = this.currentRegion.interactables.find((i) => i.id === prompt.id);
      if (point?.targetRegion) {
        const meta = REGION_META[point.targetRegion];
        const tone =
          point.targetRegion === 'sunken_heaven'
            ? 'amber'
            : point.targetRegion === 'the_eye_beyond'
              ? 'crimson'
              : point.targetRegion === 'astral_grasslands' || point.targetRegion === 'forgotten_observatory'
                ? 'violet'
                : 'cyan';
        this.beginRegionTransition(point.targetRegion, meta.title, meta.subtitle, tone, false);
      }
      return;
    }

    if (prompt.kind === 'secret_wall') {
      const point = this.currentRegion.interactables.find((i) => i.id === prompt.id);
      const wall = this.currentRegion.secretWalls.find((w) => w.id === point?.wallId);
      if (wall && !wall.broken) {
        this.breakSecretWall(wall);
      }
      return;
    }

    // =========================================================================
    // ADDITIONS #1-#4 INTERACTIONS (Wizard, Alchemy, Ferry, Shop, Repair, Rest, Cages, Lore)
    // =========================================================================
    if (prompt.kind === 'npc' && prompt.id === 'forest_wizard_npc') {
      if (this.progress.hasHeartOfWinter && !this.progress.hasIceStaff) {
        this.forgeIceStaffFromHeart();
        return;
      }
      if (
        !this.progress.activeQuests.includes('quest_heart_of_winter') &&
        !this.progress.completedQuests.includes('quest_heart_of_winter')
      ) {
        this.progress.activeQuests.push('quest_heart_of_winter');
        saveProgress(this.progress);
      }
      this.audio.playChime([392, 523.25, 659.25]);
      this.dialogue = {
        speaker: 'Alchemist Vaelen (Forest Wizard)',
        accent: 'cyan',
        lines: this.progress.hasIceStaff
          ? [
              '“The Ice Staff of Winter hums cleanly in your grasp. Carry its chill east across the Long Stretch and shatter the Lava Queen’s fiery ward!”',
            ]
          : [
              '“Beyond Thornwatch Highlands lies a winding icy cave tunnel leading to the Great Frozen Tomb.”',
              '“Wake its sleeping Frost Golem guardian, defeat it, and claim the Heart of Winter from the unsealed altar—then bring it to my alchemy cauldron!”',
            ],
      };
      this.emitHud();
      return;
    }

    if (prompt.kind === 'alchemy') {
      if (this.progress.hasIceStaff) {
        this.dialogue = {
          speaker: 'Alchemy Cauldron',
          accent: 'cyan',
          lines: ['Frost-blue vapors curl softly above the cauldron. The Ice Staff of Winter has already been forged.'],
        };
      } else if (this.progress.hasHeartOfWinter) {
        this.forgeIceStaffFromHeart();
        return;
      } else {
        this.dialogue = {
          speaker: 'Alchemy Cauldron',
          accent: 'cyan',
          lines: [
            'Swirling frost elixirs simmer inside. Bring the Heart of Winter from the Great Frozen Tomb north of Thornwatch Highlands to brew the Ice Staff!',
          ],
        };
      }
      this.emitHud();
      return;
    }

    if (prompt.kind === 'winter_relic') {
      if (!this.progress.defeatedFrostGolem) {
        this.audio.playBarrierShift();
        this.showToast('The Great Frozen Tomb seal holds! Approach and defeat the Frost Golem first.', 'cyan');
        this.emitHud();
        return;
      }
      if (!this.progress.hasHeartOfWinter) {
        this.progress.hasHeartOfWinter = true;
        if (this.currentRegion.heartOfWinterPedestal) {
          this.currentRegion.heartOfWinterPedestal.gem.visible = false;
        }
        saveProgress(this.progress);
        this.audio.playChime([523.25, 659.25, 783.99, 1046.5]);
        this.spawnSparks(prompt.kind === 'winter_relic' ? 118 : 0, 2.2, -188, 0x62f2ff, 26);
        this.dialogue = {
          speaker: 'Heart of Winter Claimed',
          accent: 'cyan',
          lines: [
            'You lift the glacial Heart of Winter from the dais. Frost swirls around your gauntlets without biting your skin.',
            'Return to Alchemist Vaelen at his secluded forest shack south of Thornwatch to brew the Ice Staff of Winter!',
          ],
        };
        this.showToast('Claimed Heart of Winter! Return to the Forest Wizard!', 'cyan');
      } else {
        this.showToast('You already hold the Heart of Winter.', 'cyan');
      }
      this.emitHud();
      return;
    }

    if (prompt.kind === 'npc' && prompt.id === 'road_knight_npc') {
      this.audio.playChime([392, 493.88]);
      this.dialogue = {
        speaker: 'Sir Kaelen (Traveling Knight)',
        accent: 'violet',
        lines: [
          '“Hold steady beneath the galactic sky, traveler. Two villages and two wide rivers lie ahead across the Long Stretch.”',
          '“Beyond the eastern ridge rises the Volcano Citadel, where the Lava Queen shields herself in living flame. Only true frost can break her ward.”',
        ],
      };
      this.emitHud();
      return;
    }

    if (prompt.kind === 'npc' && prompt.id === 'fallen_wizard_npc') {
      if (!this.progress.discoveredLore.includes('fallen_wizard_gift')) {
        this.progress.discoveredLore.push('fallen_wizard_gift');
        this.progress.potions += 1;
        this.mana = this.maxMana;
        saveProgress(this.progress);
        this.audio.playChime([440, 587.33, 739.99]);
        this.showToast('Fallen Wizard restored Mana & gave +1 Pale Dew Vial!', 'cyan');
      } else {
        this.audio.playChime([392, 493.88]);
      }
      this.dialogue = {
        speaker: 'Fallen Wizard Marrowen',
        accent: 'violet',
        lines: [
          '“My robes burned on the Volcano slopes... Her four bright Braziers feed the patrol alarm.”',
          '“Strike those blazing braziers with the Ice Staff or Frost Veil to blind her guards and slip into the prison cages undetected!”',
        ],
      };
      this.emitHud();
      return;
    }

    if (prompt.kind === 'npc' && (prompt.id === 'village_head_starbloom' || prompt.id === 'village_head_duskwood')) {
      const flagKey = `visited_${prompt.id}`;
      if (!this.progress.discoveredLore.includes(flagKey)) {
        this.progress.discoveredLore.push(flagKey);
        this.progress.moonShards += 20;
        if (
          !this.progress.activeQuests.includes('quest_long_stretch_villages') &&
          !this.progress.completedQuests.includes('quest_long_stretch_villages')
        ) {
          this.progress.activeQuests.push('quest_long_stretch_villages');
        }
        const bothVisited =
          this.progress.discoveredLore.includes('visited_village_head_starbloom') &&
          this.progress.discoveredLore.includes('visited_village_head_duskwood');
        if (bothVisited && !this.progress.completedQuests.includes('quest_long_stretch_villages')) {
          this.progress.completedQuests.push('quest_long_stretch_villages');
          this.progress.activeQuests = this.progress.activeQuests.filter((q) => q !== 'quest_long_stretch_villages');
          this.unlockAchievement('long_stretch_voyager');
        }
        saveProgress(this.progress);
      }
      const point = this.currentRegion.interactables.find((i) => i.id === prompt.id);
      this.audio.playChime([392, 493.88, 659.25]);
      this.dialogue = {
        speaker: point?.dialogueSpeaker ?? prompt.label,
        accent: point?.dialogueAccent ?? 'amber',
        lines: point?.dialogueLines ?? ['Safe travels along the galactic Long Stretch!'],
      };
      this.emitHud();
      return;
    }

    if (prompt.kind === 'npc' && prompt.id === 'volcano_slaves_approach') {
      if (
        !this.progress.activeQuests.includes('quest_volcano_rescue') &&
        !this.progress.completedQuests.includes('quest_volcano_rescue')
      ) {
        this.progress.activeQuests.push('quest_volcano_rescue');
        saveProgress(this.progress);
      }
      this.audio.playChime([329.63, 392, 523.25]);
      this.dialogue = {
        speaker: 'Escaped Prisoners',
        accent: 'crimson',
        lines: [
          '“Please, hero! More of our villagers remain locked inside two iron cages along the Volcano Citadel!”',
          '“Cool her glowing Volcano Braziers with frost to lower the alarm, unlock the cages, and ascend the spiraling stairs to face the Lava Queen!”',
        ],
      };
      this.emitHud();
      return;
    }

    if (prompt.kind === 'ferry') {
      const point = this.currentRegion.interactables.find((i) => i.id === prompt.id);
      if (point && point.ferryRiverId && point.ferryDestX !== undefined && point.ferryDestZ !== undefined) {
        const unlocked = this.progress.ferryUnlockedRivers.includes(point.ferryRiverId);
        const cost = unlocked ? 0 : (point.ferryCost ?? 15);
        if (this.progress.moonShards < cost) {
          this.showToast(`Need ${cost} Moon Shards to board the Ferry.`, 'amber');
          this.emitHud();
          return;
        }
        if (cost > 0) {
          this.progress.moonShards -= cost;
          this.progress.ferryUnlockedRivers.push(point.ferryRiverId);
          saveProgress(this.progress);
        }
        const destX = point.ferryDestX;
        const destZ = point.ferryDestZ;
        const destY = getWalkableHeight(destX, destZ);
        this.wanderer.root.position.set(destX, destY, destZ);
        this.prevPlayerX = destX;
        this.prevPlayerZ = destZ;
        if (this.companion) {
          this.companion.root.position.set(destX - 1.8, destY, destZ + 1.2);
          this.prevCompanionX = destX - 1.8;
          this.prevCompanionZ = destZ + 1.2;
        }
        this.audio.playFerryHorn();
        this.spawnSparks(destX, destY + 1.2, destZ, 0x5be8ff, 16);
        this.showToast(
          cost > 0 ? `Paid ${cost} Moon Shards — Ferried across river!` : 'Ferried safely across river!',
          'cyan',
        );
        this.emitHud();
      }
      return;
    }

    if (prompt.kind === 'shop') {
      if (this.progress.moonShards < 20) {
        this.showToast('Provisioner: Need 20 Moon Shards for a Pale Dew Vial.', 'amber');
      } else {
        this.progress.moonShards -= 20;
        this.progress.potions += 1;
        saveProgress(this.progress);
        this.audio.playChime([523.25, 659.25]);
        this.showToast('Purchased +1 Pale Dew Vial (20 Moon Shards).', 'amber');
      }
      this.emitHud();
      return;
    }

    if (prompt.kind === 'repair') {
      if (this.progress.moonShards < 15) {
        this.showToast('Hamlet Smith: Need 15 Moon Shards to repair armor.', 'amber');
      } else {
        this.progress.moonShards -= 15;
        this.progress.armorDurability = 100;
        this.hp = Math.min(this.maxHp, this.hp + 30);
        saveProgress(this.progress);
        this.audio.playAnvilStrike();
        this.showToast('Armor repaired to 100% & restored +30 HP!', 'amber');
      }
      this.emitHud();
      return;
    }

    if (prompt.kind === 'rest') {
      this.hp = this.maxHp;
      this.mana = this.maxMana;
      this.stamina = this.maxStamina;
      this.audio.playShrineChime();
      this.spawnSparks(this.wanderer.root.position.x, this.wanderer.root.position.y + 1.4, this.wanderer.root.position.z, 0xffc864, 16);
      this.showToast('Rested by the warm hearth — HP, Mana & Stamina restored!', 'amber');
      this.emitHud();
      return;
    }

    if (prompt.kind === 'cage') {
      const point = this.currentRegion.interactables.find((i) => i.id === prompt.id);
      const cage = this.currentRegion.volcanoCages?.find((c) => c.id === point?.cageId);
      if (cage && !cage.unlocked) {
        cage.unlocked = true;
        cage.door.rotation.y = -Math.PI * 0.62;
        if (!this.progress.unlockedCages.includes(cage.id)) {
          this.progress.unlockedCages.push(cage.id);
        }
        this.progress.rescuedSlavesCount += 2;
        this.progress.moonShards += 25;
        if (point) point.actionHint = 'Prisoners Freed';
        if (this.progress.unlockedCages.length >= 2) {
          if (!this.progress.completedQuests.includes('quest_volcano_rescue')) {
            this.progress.completedQuests.push('quest_volcano_rescue');
          }
          this.progress.activeQuests = this.progress.activeQuests.filter((q) => q !== 'quest_volcano_rescue');
          this.unlockAchievement('volcano_liberator');
        }
        saveProgress(this.progress);
        this.audio.playChime([440, 587.33, 783.99]);
        this.spawnSparks(cage.x, cage.y + 1.5, cage.z, 0xffc864, 20);
        this.showToast(`Freed captured villagers! (+25 MS · ${this.progress.unlockedCages.length}/2 Cages)`, 'amber');
      } else {
        this.showToast('Prison cage already unlocked.', 'amber');
      }
      this.emitHud();
      return;
    }

    if (prompt.kind === 'lore_relic') {
      const point = this.currentRegion.interactables.find((i) => i.id === prompt.id);
      if (point && point.relicId) {
        if (!this.progress.discoveredLore.includes(point.relicId)) {
          this.progress.discoveredLore.push(point.relicId);
          this.progress.ores.void_crystal += 1;
          if (
            this.progress.discoveredLore.includes('lore_relic_fracture_1') &&
            this.progress.discoveredLore.includes('lore_relic_fracture_2')
          ) {
            if (!this.progress.completedQuests.includes('quest_forgotten_halls')) {
              this.progress.completedQuests.push('quest_forgotten_halls');
            }
            this.progress.activeQuests = this.progress.activeQuests.filter((q) => q !== 'quest_forgotten_halls');
            this.unlockAchievement('forgotten_halls_explorer');
          }
          saveProgress(this.progress);
          this.showToast('Lore tablet studied (+1 Void Crystal)!', 'cyan');
        }
        this.audio.playChime([329.63, 440, 659.25]);
        this.dialogue = {
          speaker: point.dialogueSpeaker ?? point.label,
          accent: point.dialogueAccent ?? 'violet',
          lines: point.dialogueLines ?? ['Ancient memories hum inside the stone.'],
        };
      }
      this.emitHud();
      return;
    }

    // =========================================================================
    // ACT V: 100KM FRONTIER INTERACTIONS (Spores, Hermit, Altar, Tears)
    // =========================================================================
    if (prompt.kind === 'frontier_spore') {
      const point = this.currentRegion.interactables.find((i) => i.id === prompt.id);
      if (point?.sporeId && !this.progress.echoingSporesCollected.includes(point.sporeId)) {
        this.progress.echoingSporesCollected.push(point.sporeId);
        point.actionHint = 'Collected';
        const mesh = this.currentRegion.frontierOutput?.sporeMeshes.get(point.sporeId);
        if (mesh) mesh.visible = false;
        saveProgress(this.progress);
        this.audio.playChime([392, 523.25, 659.25]);
        this.spawnSparks(point.x, this.wanderer.root.position.y + 1.4, point.z, 0x3ef0c8, 20);
        const count = this.progress.echoingSporesCollected.length;
        this.showToast(
          count >= 3
            ? 'All 3 Echoing Spores gathered! Return to the Hermit of the Hollow.'
            : `Echoing Spore collected (${count}/3).`,
          'cyan',
        );
      }
      this.emitHud();
      return;
    }

    if (prompt.kind === 'frontier_hermit') {
      const point = this.currentRegion.interactables.find((i) => i.id === prompt.id);
      const count = this.progress.echoingSporesCollected.length;
      if (!this.progress.hasMistRod && count >= 3) {
        this.progress.hasMistRod = true;
        if (!this.progress.ownedGear.includes('mist_rod_gear')) {
          this.progress.ownedGear.push('mist_rod_gear');
        }
        this.progress.equippedGear.main_weapon = 'mist_rod_gear';
        if (!this.progress.completedQuests.includes('quest_sunken_mist_grove')) {
          this.progress.completedQuests.push('quest_sunken_mist_grove');
        }
        this.progress.activeQuests = this.progress.activeQuests.filter((q) => q !== 'quest_sunken_mist_grove');
        this.updateWandererBladeVisual();
        this.syncMaxHpFromArmor();
        if (point) point.actionHint = 'Speak with the Hermit';
        saveProgress(this.progress);
        this.unlockAchievement('mist_rod_bearer');
        this.audio.playChime([329.63, 440, 587.33, 880]);
        this.spawnSparks(this.wanderer.root.position.x, this.wanderer.root.position.y + 1.5, this.wanderer.root.position.z, 0x3ef0c8, 30);
        this.dialogue = {
          speaker: 'Hermit of the Hollow',
          accent: 'cyan',
          lines: [
            '“The spores sing in harmony! The first tear softens at last.”',
            '“Take my Mist Rod. Its piercing mist bolts stagger corrupted foes and reveal hidden stones across the swamp and skies.”',
          ],
        };
        this.showToast('Earned & Equipped: Mist Rod of the Hollow!', 'cyan');
      } else {
        if (!this.progress.hasMistRod && !this.progress.activeQuests.includes('quest_sunken_mist_grove')) {
          this.progress.activeQuests.push('quest_sunken_mist_grove');
          saveProgress(this.progress);
        }
        this.dialogue = {
          speaker: 'Hermit of the Hollow',
          accent: 'cyan',
          lines: this.progress.hasMistRod
            ? ['“Follow the bone-white arches east to the Whispering Crypts. The Hollowed Order gathers souls there.”']
            : [
                '“I am blind, yet I feel the fracture tearing the swamp apart.”',
                `“Bring me 3 Echoing Spores guarded by bat swarms (${count}/3 collected) and I shall gift you the Mist Rod.”`,
              ],
        };
      }
      this.emitHud();
      return;
    }

    if (prompt.kind === 'frontier_altar') {
      const point = this.currentRegion.interactables.find((i) => i.id === prompt.id);
      if (this.progress.hasPeaceBringer) {
        this.showToast('You already bear Peace Bringer, staff of the First Dream.', 'cyan');
      } else if (!this.progress.defeatedArchitectOfFractures) {
        this.showToast('The Altar is sealed — defeat the Architect of Fractures first!', 'crimson');
      } else {
        this.progress.hasPeaceBringer = true;
        if (!this.progress.ownedGear.includes('peace_bringer_gear')) {
          this.progress.ownedGear.push('peace_bringer_gear');
        }
        this.progress.equippedGear.main_weapon = 'peace_bringer_gear';
        if (!this.progress.completedQuests.includes('quest_first_dream_temple')) {
          this.progress.completedQuests.push('quest_first_dream_temple');
        }
        if (this.currentRegion.frontierOutput?.peaceBringerStaffReplica) {
          this.currentRegion.frontierOutput.peaceBringerStaffReplica.visible = false;
        }
        if (point) point.actionHint = 'Peace Bringer Claimed';
        this.updateWandererBladeVisual();
        this.syncMaxHpFromArmor();
        saveProgress(this.progress);
        this.unlockAchievement('peace_bringer_worthy');
        this.audio.playChime([293.66, 369.99, 440, 587.33, 739.99, 1046.5]);
        this.spawnSparks(this.wanderer.root.position.x, this.wanderer.root.position.y + 1.8, this.wanderer.root.position.z, 0xffde7a, 42);
        this.dialogue = {
          speaker: 'Altar of the First Dream',
          accent: 'cyan',
          lines: [
            'The golden seal parts without a sound. Peace Bringer rests warmly in your hands as the twin waterfalls brighten.',
            'You are proven worthy — return to any dimensional tear to mend it and bring peace to Gridd.',
          ],
        };
        this.showToast('Claimed & Equipped: Peace Bringer (Divine Staff)!', 'amber');
      }
      this.emitHud();
      return;
    }

    if (prompt.kind === 'dimensional_tear') {
      const point = this.currentRegion.interactables.find((i) => i.id === prompt.id);
      if (point?.tearId && !this.progress.mendedDimensionalTears.includes(point.tearId)) {
        if (this.progress.hasPeaceBringer || this.progress.equippedGear.main_weapon === 'peace_bringer_gear') {
          this.progress.mendedDimensionalTears.push(point.tearId);
          this.progress.moonShards += 120;
          this.hp = this.maxHp;
          this.mana = this.maxMana;
          point.actionHint = 'Tear Mended';
          const tearMesh = this.currentRegion.frontierOutput?.tearMeshes.get(point.tearId);
          if (tearMesh) {
            (tearMesh.material as THREE.MeshBasicMaterial).color.setHex(0x62f2ff);
            (tearMesh.material as THREE.MeshBasicMaterial).opacity = 0.35;
          }
          saveProgress(this.progress);
          this.audio.playShrineChime();
          this.spawnSparks(point.x, this.wanderer.root.position.y + 2.0, point.z, 0xffde7a, 34);
          this.showToast('Dimensional Tear mended with Peace Bringer! (+120 MS · Full Restore)', 'cyan');
        } else {
          this.dialogue = {
            speaker: point.dialogueSpeaker ?? point.label,
            accent: 'violet',
            lines: point.dialogueLines ?? ['A shimmering tear between realms.'],
          };
        }
      }
      this.emitHud();
      return;
    }

    // =========================================================================
    // ACT IV INTERACTIONS (Survivors' Refuge & Celestial Heart Altar)
    // =========================================================================
    if (prompt.kind === 'heart_altar') {
      if (this.progress.eyeBeyondOpened) {
        const meta = REGION_META['the_eye_beyond'];
        this.beginRegionTransition('the_eye_beyond', meta.title, meta.subtitle, 'crimson', false);
        return;
      }
      if (this.progress.hasLunarHeart && this.progress.hasSolarHeart) {
        this.progress.eyeBeyondOpened = true;
        saveProgress(this.progress);
        this.audio.playGazePhaseShift();
        this.spawnSparks(0, 3.2, -16.5, 0xe62e4d, 30);
        this.dialogue = {
          speaker: 'Celestial Heart Altar — The Eye Beyond Awakens',
          accent: 'crimson',
          lines: [
            'The silver Lunar Heart and blazing Solar Heart fuse above the stone plinth, illuminating the northern mountain aqueducts.',
            'Cross the Celestial Summit Aqueduct in the far northeast to confront The Hollow Gaze.',
          ],
        };
        this.showToast('Lunar & Solar Hearts united! Cross the northeastern Aqueduct to The Eye Beyond.', 'cyan');
      } else {
        this.showToast(
          `Altar requires both Hearts — Lunar: ${this.progress.hasLunarHeart ? 'Claimed' : 'Missing'} · Solar: ${this.progress.hasSolarHeart ? 'Claimed' : 'Missing'}`,
          'amber',
        );
      }
      this.emitHud();
      return;
    }

    if (prompt.kind === 'npc' && prompt.id === 'survivor_elder') {
      if (this.progress.potions < 6) {
        this.progress.potions = Math.min(6, this.progress.potions + 2);
        saveProgress(this.progress);
        this.audio.playChime([392, 493.88, 659.25]);
        this.showToast('Hollowbrook Elder gifted +2 Pale Dew Vials!', 'amber');
      }
      this.dialogue = {
        speaker: 'Surviving Hollowbrook Elder',
        accent: 'amber',
        lines: [
          '“Only because you stood with us during the Nights of Ash did we make it out when the hills rose into the sky.”',
          '“Take every Pale Dew Vial we salvaged. Whatever mistake you made in another life, you are the only one still fighting for Gridd.”',
        ],
      };
      this.emitHud();
      return;
    }

    if (prompt.kind === 'npc' && prompt.id === 'survivor_hermit') {
      this.mana = this.maxMana;
      this.audio.playChime([440, 587.33, 783.99]);
      this.dialogue = {
        speaker: 'The Blue Hermit (Survivor)',
        accent: 'cyan',
        lines: [
          '“The Moon remembered its name at last—only to weep for what it could not shield. My Ember Spark and all six spells now burn brighter in your hands.”',
          'Your Astral Mana has been fully restored.',
        ],
      };
      this.emitHud();
      return;
    }

    if (prompt.kind === 'npc' && prompt.id === 'survivor_brannick') {
      this.progress.armorDurability = 100;
      this.hp = this.maxHp;
      saveProgress(this.progress);
      this.audio.playAnvilStrike();
      this.forgeOpen = true;
      this.showToast('Brannick mended your armor & restored full Health!', 'amber');
      this.emitHud();
      return;
    }

    if (prompt.kind === 'npc' && prompt.id === 'survivor_seer') {
      this.audio.playChime([329.63, 440, 523.25]);
      this.dialogue = {
        speaker: 'The River Seer (Survivor)',
        accent: 'cyan',
        lines: [
          '“Two tragedies hang above us: the Moon tried to lock The Hollow Gaze inside its dream, while the Sun tried to burn the world to ash to starve it.”',
          '“Free them both—claim the Lunar Heart (5) and Solar Heart (6)—and carry their harmony into The Eye Beyond.”',
        ],
      };
      this.emitHud();
      return;
    }

    if (prompt.kind === 'npc' && prompt.id === 'mage_keeper_of_ash') {
      if (!this.progress.metMages.includes('keeper_of_ash')) {
        this.progress.metMages.push('keeper_of_ash');
      }
      const newlyLearned = !this.progress.hasShadowVeil;
      this.progress.hasShadowVeil = true;
      this.autoSlotSpell('shadow_veil');
      saveProgress(this.progress);
      this.audio.playShadowVeil();
      this.dialogue = {
        speaker: 'Keeper of Ash — Shadow School Mage (5/6)',
        accent: 'violet',
        lines: [
          '“Elemental fire and cosmic starlight scream across the sky, drawing the Eye’s attention. Sometimes survival belongs to the unseen.”',
          newlyLearned
            ? 'Learned Optional Spell: Shadow Veil (11s CD) — Cloak yourself in shadow for 6s and unleash a 2.2x ambush slash.'
            : '“Seek The Unwritten at the threshold of The Eye Beyond if you wish to remember what Gridd dreamed before The Great Blinking.”',
        ],
      };
      this.showToast(
        newlyLearned ? 'Learned Shadow Veil from Keeper of Ash!' : 'Keeper of Ash bows in silent shadow.',
        'cyan',
      );
      this.emitHud();
      return;
    }

    if (prompt.kind === 'npc' && prompt.id === 'mage_the_unwritten') {
      if (!this.progress.metMages.includes('the_unwritten')) {
        this.progress.metMages.push('the_unwritten');
      }
      const newMem = !this.progress.collectedMemories.includes('memory_first_dream');
      if (newMem) {
        this.progress.collectedMemories.push('memory_first_dream');
      }
      this.progress.hasRealityStitch = true;
      saveProgress(this.progress);
      this.audio.playRealityStitch();
      this.dialogue = {
        speaker: 'The Unwritten — Reality School Master (6/6)',
        accent: 'cyan',
        lines: [
          '“My name was erased beside the third celestial companion. Look closely at The Hollow Gaze—not as a monster, but as an unremembered child of Gridd.”',
          newMem
            ? 'Recovered Final Protagonist Memory Fragment (4/4): “The Hollow Gaze was Gridd’s own forgotten imagination.” Secret Ending — The First Dream is now within reach.'
            : '“All four memory fragments are whole within your pendant. When The Hollow Gaze falls, choose whether to seal the dream—or awaken The First Dream.”',
        ],
      };
      this.showToast(
        newMem ? 'Recovered 4th Memory Fragment! All 6 Mages encountered.' : 'The Unwritten whispers your forgotten name.',
        'cyan',
      );
      this.emitHud();
      return;
    }

    if (prompt.kind === 'shrine') {
      if (!this.progress.unlockedShrines.includes(this.progress.region)) {
        this.progress.unlockedShrines.push(this.progress.region);
      }
      this.hp = this.maxHp;
      this.mana = this.maxMana;
      this.stamina = this.maxStamina;
      saveProgress(this.progress);
      this.audio.playShrineChime();
      this.spawnSparks(this.wanderer.root.position.x, 1.5, this.wanderer.root.position.z, 0x52eeff, 20);
      if (this.progress.region === 'the_eye_beyond' && this.progress.defeatedHollowGaze) {
        this.endingModalOpen = true;
      } else {
        this.showToast('Attuned to Ancient Shrine — Health & Mana fully restored.', 'cyan');
      }
      this.emitHud();
      return;
    }

    // =========================================================================
    // ACT III INTERACTIONS
    // =========================================================================
    if (prompt.kind === 'npc' && prompt.id === 'starless_one_npc') {
      if (!this.progress.metMages.includes('starless_one')) {
        this.progress.metMages.push('starless_one');
      }
      if (!this.progress.hasStarfall || !this.progress.hasGravityThread) {
        this.progress.hasStarfall = true;
        this.progress.hasGravityThread = true;
        this.autoSlotSpell('starfall');
        this.autoSlotSpell('gravity_thread');
        saveProgress(this.progress);
        this.audio.playStarfall();
        this.spawnSparks(this.wanderer.root.position.x, 1.8, this.wanderer.root.position.z, 0x4eeeff, 22);
        const shown = this.triggerCutscene(
          'mage_starless_one',
          'key_dialogue',
          'The Starless One',
          'Cosmic School Master',
          'The Starless One',
          'cyan',
          [
            '“I walked Gridd before time had a shadow, little apprentice. Look upward—the Moon and Sun bleed together because the celestial guardians are controlled through their own dreams.”',
            '“Receive Starfall (Heavy · 10s CD) and Gravity Thread (Rapid-Cast · 0s CD). Hold the Spell Button to open your 4-Quadrant Spell Wheel.”',
          ],
          { x: this.wanderer.root.position.x, y: 2.2, z: this.wanderer.root.position.z - 2 },
        );
        if (!shown) {
          this.dialogue = {
            speaker: 'The Starless One',
            accent: 'cyan',
            lines: [
              '“Receive Starfall and Gravity Thread. Hold the Spell Button to switch spells on your 4-Quadrant Wheel.”',
            ],
          };
        }
        this.showToast('Learned Starfall & Gravity Thread!', 'cyan');
      } else {
        this.audio.playChime([392, 523.25, 659.25]);
        this.dialogue = {
          speaker: 'The Starless One',
          accent: 'cyan',
          lines: [
            '“The Forgotten Observatory holds the erased records of the Moon and Sun’s third companion. Align both prisms with Gravity Thread to unseal its vault.”',
          ],
        };
      }
      this.emitHud();
      return;
    }

    if (prompt.kind === 'npc' && prompt.id === 'broken_twin_npc') {
      if (!this.progress.metMages.includes('broken_twin')) {
        this.progress.metMages.push('broken_twin');
      }
      if (!this.progress.hasRiftStep || !this.progress.hasRealityStitch) {
        this.progress.hasRiftStep = true;
        this.progress.hasRealityStitch = true;
        this.autoSlotSpell('rift_step');
        this.autoSlotSpell('reality_stitch');
        saveProgress(this.progress);
        this.audio.playRealityStitch();
        this.spawnSparks(this.wanderer.root.position.x, 1.8, this.wanderer.root.position.z, 0xb86bff, 22);
        const shown = this.triggerCutscene(
          'mage_broken_twin',
          'key_dialogue',
          'The Broken Twin',
          'Reality & Shadow Master',
          'The Broken Twin',
          'violet',
          [
            'Beneath the hood, your own pale eyes stare back without blinking. “This village loops the last breath before our experiment tore the sky.”',
            '“Take Rift Step (4.5s CD) to blink across fractured chasms, and Reality Stitch (9s CD) to mend the Endless Cathedral’s broken nave.”',
          ],
          { x: this.wanderer.root.position.x, y: 2.0, z: this.wanderer.root.position.z - 2 },
        );
        if (!shown) {
          this.dialogue = {
            speaker: 'The Broken Twin',
            accent: 'violet',
            lines: ['“Carry Rift Step and Reality Stitch into the Endless Cathedral.”'],
          };
        }
        this.showToast('Learned Rift Step & Reality Stitch!', 'cyan');
      } else {
        this.audio.playChime([329.63, 440, 659.25]);
        this.dialogue = {
          speaker: 'The Broken Twin',
          accent: 'violet',
          lines: [
            '“Gather all three Memory Echoes in this looping village before entering the Endless Cathedral. The Mirror Wanderer casts whatever spells you carry.”',
          ],
        };
      }
      this.emitHud();
      return;
    }

    if (prompt.kind === 'npc' && prompt.id === 'looping_villager_npc') {
      const cycleLines = [
        '“Did you hear the Observatory bell? The apprentice promised the Moon wouldn’t hurt anymore—wait... did I just say that?”',
        '“Look! Both the Sun and Moon are out at dusk! Quick, latch the shutters before the houses move again—wait... why is my door facing east?”',
        '“Did you hear the Observatory bell? The apprentice promised... no, no, the sky is blinking again!”',
      ];
      const line = cycleLines[(this.villageLoopCycle - 1) % cycleLines.length];
      this.audio.playChime([261.63, 311.13]);
      this.dialogue = {
        speaker: `Frozen Villager · Loop Cycle #${this.villageLoopCycle}`,
        accent: 'amber',
        lines: [line],
      };
      this.emitHud();
      return;
    }

    if (prompt.kind === 'lore_pillar' && prompt.id === 'third_companion_records') {
      this.audio.playChime([349.23, 440, 587.33]);
      this.dialogue = {
        speaker: 'Records of the Erased Third Companion',
        accent: 'violet',
        lines: [
          'Star-charts show three celestial rings—not two. One entire name has been violently scraped off every brass plate.',
          '“Moon governed Dream. Sun governed Time. Their Third Companion held the seam between Dream and Waking Reality—until an apprentice of the Order tried to sever Dream from Reality forever.”',
        ],
      };
      this.emitHud();
      return;
    }

    if (prompt.kind === 'memory_echo') {
      const point = this.currentRegion.interactables.find((i) => i.id === prompt.id);
      const echo = this.currentRegion.memoryEchoes.find((m) => m.id === point?.memoryId);
      if (!echo) return;
      if (!echo.collected) {
        echo.collected = true;
        echo.prism.visible = false;
        if (!this.progress.collectedMemories.includes(echo.id)) {
          this.progress.collectedMemories.push(echo.id);
          saveProgress(this.progress);
        }
        this.audio.playChime([440, 554.37, 659.25, 880]);
        this.spawnSparks(echo.root.position.x, 1.5, echo.root.position.z, 0x52eeff, 18);
        this.showToast(`Absorbed ${echo.title} (${this.progress.collectedMemories.length}/3)!`, 'cyan');
      }
      this.dialogue = {
        speaker: echo.title,
        accent: 'cyan',
        lines: echo.lines,
      };
      this.emitHud();
      return;
    }

    if (prompt.kind === 'gravity_anchor') {
      if (this.progress.hasGravityThread) {
        this.showToast('Press 2 (Gravity Thread) to pull this Floating Anchor into alignment!', 'cyan');
      } else {
        this.showToast('Speak with The Starless One in Astral Grasslands to learn Gravity Thread (2).', 'amber');
      }
      this.emitHud();
      return;
    }

    if (prompt.kind === 'reality_rift') {
      if (this.progress.hasRealityStitch) {
        this.showToast('Press 4 (Reality Stitch) to repair the nave bridge, or 3 (Rift Step) to blink across!', 'cyan');
      } else {
        this.showToast('Learn Reality Stitch (4) & Rift Step (3) from The Broken Twin in Dimension B.', 'amber');
      }
      this.emitHud();
      return;
    }

    // =========================================================================
    // ACT II INTERACTIONS (preserved intact)
    // =========================================================================
    if (prompt.kind === 'tide_bell') {
      if (!this.currentRegion.riverCausewayRaised) {
        this.currentRegion.riverCausewayRaised = true;
        this.progress.riverCausewayRaised = true;
        saveProgress(this.progress);
        this.audio.playAshBell();
        this.spawnSparks(0.8, 2.2, -2.5, 0x4cebff, 16);
        this.dialogue = {
          speaker: 'Ancient Mist Tide Bell',
          accent: 'cyan',
          lines: [
            'A deep resonant chime rolls across the black water. Ancient stepping stones rise beneath the surface.',
            'The path northeast to The River Seer’s Island is now passable.',
          ],
        };
        this.showToast('Mist Tide calmed — Causeway to River Seer’s Island raised!', 'cyan');
      } else {
        this.showToast('The stone causeway northeast to The River Seer’s Island is open.', 'cyan');
      }
      this.emitHud();
      return;
    }

    if (prompt.kind === 'npc' && prompt.id === 'river_seer_npc') {
      if (!this.progress.metMages.includes('river_seer')) {
        this.progress.metMages.push('river_seer');
      }
      if (!this.progress.hasFrostVeil) {
        this.progress.hasFrostVeil = true;
        this.autoSlotSpell('frost_veil');
        saveProgress(this.progress);
        this.audio.playFrostVeil();
        this.spawnSparks(this.wanderer.root.position.x, 1.5, this.wanderer.root.position.z, 0x7ef2ff, 18);
        const shown = this.triggerCutscene(
          'mage_river_seer',
          'key_dialogue',
          'The River Seer',
          'Elemental Ice Master',
          'The River Seer',
          'cyan',
          [
            '“The corruption spreads through every river in Gridd—carrying broken fragments of the Moon’s forgotten memories downstream.”',
            '“Take Spell 02: Frost Veil (8s CD). Hold the Spell Button to open your 4-Quadrant Spell Wheel and switch between rapid Ember Spark and heavy Frost Veil.”',
          ],
          { x: this.wanderer.root.position.x, y: 2.0, z: this.wanderer.root.position.z - 2 },
        );
        if (!shown) {
          this.dialogue = {
            speaker: 'The River Seer',
            accent: 'cyan',
            lines: ['“Carry Frost Veil into Thornwatch Highlands.”'],
          };
        }
        this.showToast('Learned Spell 02: Frost Veil! (Hold Spell Button for Wheel)', 'cyan');
      } else {
        this.audio.playChime([392, 493.88, 587.33]);
        this.dialogue = {
          speaker: 'The River Seer',
          accent: 'cyan',
          lines: [
            '“Water remembers what stone forgets. Carry Frost Veil up to Thornwatch Highlands and seek Brannick Ironveil.”',
          ],
        };
      }
      this.emitHud();
      return;
    }

    if (prompt.kind === 'npc' && prompt.id === 'thornwatch_steward_npc') {
      const trollDefeated = this.progress.discoveredLore.includes('high_troll_defeated');
      if (trollDefeated && !this.progress.ownedTrinkets.includes('trinket_steward_locket')) {
        this.grantTrinket('trinket_steward_locket');
        if (!this.progress.completedQuests.includes('quest_thornwatch_steward')) {
          this.progress.completedQuests.push('quest_thornwatch_steward');
        }
        this.progress.activeQuests = this.progress.activeQuests.filter((q) => q !== 'quest_thornwatch_steward');
        this.progress.villageTrust.thornwatch_outpost = Math.min(100, this.progress.villageTrust.thornwatch_outpost + 30);
        this.progress.villagerTrust = Math.min(100, this.progress.villagerTrust + 15);
        saveProgress(this.progress);
        this.audio.playChime([440, 587.33, 739.99, 880]);
        this.dialogue = {
          speaker: 'Steward Vaelen — Quest Complete',
          accent: 'cyan',
          lines: [
            '“The Highland Troll Chieftain lies broken in the snow! Thornwatch’s mining road can breathe again.”',
            'Received Quest Trinket: Steward’s Frostbound Locket (+3s Frost Veil duration, +20 Max HP & +8% resistance). Equip it in your Inventory!',
          ],
        };
        this.showToast("Quest Complete! Received Steward's Frostbound Locket!", 'cyan');
      } else if (!this.progress.completedQuests.includes('quest_thornwatch_steward')) {
        if (!this.progress.activeQuests.includes('quest_thornwatch_steward')) {
          this.progress.activeQuests.push('quest_thornwatch_steward');
          saveProgress(this.progress);
          this.triggerCutscene(
            'quest_thornwatch_steward_intro',
            'quest_start',
            'New Quest · Watch of the Crags',
            'Steward Vaelen · Thornwatch Highlands',
            'Steward Vaelen',
            'amber',
            [
              '“A Highland Troll Chieftain and his armored warband have seized the northern pass toward the Castle of Hollow Kings.”',
              '“Slay the Chieftain on the ridge and return to me—I will entrust you with the Steward’s Frostbound Locket.”',
            ],
            { x: 16.0, y: 2.0, z: 6.0 },
          );
        } else {
          this.dialogue = {
            speaker: 'Steward Vaelen',
            accent: 'amber',
            lines: [
              '“Defeat the Highland Troll Chieftain patrolling the northern crags, then return here for my Frostbound Locket.”',
            ],
          };
        }
      } else {
        this.dialogue = {
          speaker: 'Steward Vaelen',
          accent: 'cyan',
          lines: ['“Thornwatch holds the ridge in your name, Wanderer. May the Frostbound Locket shield you above.”'],
        };
      }
      this.emitHud();
      return;
    }

    if (prompt.kind === 'forge') {
      if (this.progress.villagerTrust >= 35 && !this.progress.brannickTrustGiftClaimed) {
        this.progress.brannickTrustGiftClaimed = true;
        this.progress.ores.ancient_iron += 2;
        this.progress.ores.ember_ore += 1;
        if (this.progress.villagerTrust >= 70) {
          this.progress.ores.moonstone += 1;
        }
        saveProgress(this.progress);
        this.audio.playAnvilStrike();
      }
      this.forgeOpen = true;
      this.emitHud();
      return;
    }

    if (prompt.kind === 'ore_vein') {
      const point = this.currentRegion.interactables.find((i) => i.id === prompt.id);
      const vein = this.currentRegion.oreVeins.find((v) => v.id === point?.oreId);
      if (!vein) return;
      if (vein.mined) {
        this.showToast('This ore vein is depleted.', 'amber');
        return;
      }
      vein.mined = true;
      vein.crystalGroup.visible = false;
      this.progress.minedNodes.push(vein.id);
      this.progress.ores[vein.oreType] += vein.amount;
      saveProgress(this.progress);
      this.audio.playAnvilStrike();
      this.spawnSparks(vein.root.position.x, 1.1, vein.root.position.z, 0x8ef5ff, 14);
      this.showToast(`Mined +${vein.amount} ${ORE_LABELS[vein.oreType]}!`, 'cyan');
      this.emitHud();
      return;
    }

    if (prompt.kind === 'frost_hazard') {
      this.showToast(
        this.progress.hasFrostVeil
          ? 'Press G (Frost Veil) beside this ember barrier to freeze it!'
          : 'Requires Spell 02: Frost Veil from The River Seer.',
        'cyan',
      );
      this.emitHud();
      return;
    }

    // =========================================================================
    // ACT I INTERACTIONS (preserved intact)
    // =========================================================================
    if (prompt.kind === 'monument') {
      this.audio.playChime([293.66, 349.23, 440]);
      this.dialogue = {
        speaker: 'Awakening Stone Monument',
        accent: 'cyan',
        lines: [
          'Two weathered emblems are carved into the stone: a fractured Moon for dreams and memory, and an eclipsed Sun for time and life.',
          '“Do not let them see you remember.”',
        ],
      };
      this.emitHud();
      return;
    }

    if (prompt.kind === 'npc' && prompt.id === 'blue_hermit_npc') {
      if (!this.progress.metMages.includes('blue_hermit')) {
        this.progress.metMages.push('blue_hermit');
      }
      if (!this.progress.hasEmberSpark) {
        this.progress.hasEmberSpark = true;
        this.autoSlotSpell('ember_spark');
        if (!this.progress.completedQuests.includes('quest_ember_watch')) {
          this.progress.completedQuests.push('quest_ember_watch');
        }
        this.progress.activeQuests = this.progress.activeQuests.filter((q) => q !== 'quest_ember_watch');
        saveProgress(this.progress);
        this.audio.playChime([392, 493.88, 587.33, 783.99]);
        const shown = this.triggerCutscene(
          'mage_blue_hermit',
          'key_dialogue',
          'The Blue Hermit',
          'Elemental Flame Master',
          'The Blue Hermit',
          'cyan',
          [
            '“The Moon has forgotten its own name, Wanderer, and the dark beneath the roots grows restless.”',
            '“Take Spell 01: Ember Spark—a rapid-cast flame with zero cooldown. Tap the Spell Button anytime to cast it, ignite ancient braziers, or shatter cracked walls.”',
          ],
          { x: this.wanderer.root.position.x, y: 2.0, z: this.wanderer.root.position.z - 2 },
        );
        if (!shown) {
          this.dialogue = {
            speaker: 'The Blue Hermit',
            accent: 'cyan',
            lines: ['“Carry Ember Spark through the darkness.”'],
          };
        }
        this.showToast('Learned Spell 01: Ember Spark (Rapid-Cast)!', 'amber');
      } else {
        this.dialogue = {
          speaker: 'The Blue Hermit',
          accent: 'cyan',
          lines: [
            '“Carry Ember Spark north into the Rootbound Catacombs, or walk west out of Whispering Woods to aid Hollowbrook Village.”',
          ],
        };
      }
      this.emitHud();
      return;
    }

    if (prompt.kind === 'npc' && prompt.id === 'village_elder_npc') {
      if (this.activeNightOfAsh) {
        this.dialogue = {
          speaker: 'Elder Maren',
          accent: 'crimson',
          lines: [`“${this.activeNightOfAsh.title} is inside the walls! Strike them down!”`],
        };
      } else if (!this.progress.ownedTrinkets.includes('trinket_hearth_seal')) {
        this.grantTrinket('trinket_hearth_seal');
        this.progress.potions += 1;
        saveProgress(this.progress);
        this.audio.playChime([392, 493.88, 659.25]);
        this.dialogue = {
          speaker: 'Elder Maren — Village Favor',
          accent: 'amber',
          lines: [
            '“You carry the twin celestial symbols around your neck, Wanderer. Few travelers dare walk through the Whispering Woods anymore.”',
            '“Accept our Hollowbrook Hearth Seal Trinket (+35 Max HP & steady HP regen) and a Pale Dew Vial. Speak with Reeve Aldric by the west wall if you wish to stand watch for the Night of Ash.”',
          ],
        };
        this.showToast('Received Quest Trinket: Hollowbrook Hearth Seal!', 'amber');
      } else {
        this.dialogue = {
          speaker: 'Elder Maren',
          accent: 'amber',
          lines: [
            '“Craftswoman Orla works by the southern curio stall, Old Torven tends the eastern anvil, and Lantern-Keeper Lyra waits near the gate if you need an ally.”',
          ],
        };
      }
      this.emitHud();
      return;
    }

    if (prompt.kind === 'npc' && prompt.id === 'hollowbrook_reeve_npc') {
      if (this.activeNightOfAsh) {
        this.dialogue = {
          speaker: 'Reeve Aldric',
          accent: 'crimson',
          lines: [`“Hold the square! ${this.activeNightOfAsh.remainingEnemies} invaders remain!”`],
        };
      } else {
        if (!this.progress.activeQuests.includes('quest_night_of_ash') && !this.progress.completedQuests.includes('quest_night_of_ash')) {
          this.progress.activeQuests.push('quest_night_of_ash');
          saveProgress(this.progress);
          this.triggerCutscene(
            'quest_night_of_ash_intro',
            'quest_start',
            'New Quest · Oath of Hollowbrook',
            'Reeve Aldric · West Palisade',
            'Reeve Aldric',
            'crimson',
            [
              '“The ash-bell tolls at midnight. Every night the Hollow Gaze sends skeletons, dark mages, or trolls against our walls.”',
              '“Stand with me now and repel the siege—and I will award you my Ashward Signet Trinket.”',
            ],
            { x: -16.5, y: 2.0, z: 0.5 },
          );
        }
        this.startRandomNightOfAsh();
      }
      this.emitHud();
      return;
    }

    if (prompt.kind === 'npc' && prompt.id === 'hollowbrook_orla_npc') {
      if (this.progress.ownedTrinkets.includes('trinket_orla_prism')) {
        this.dialogue = {
          speaker: 'Craftswoman Orla',
          accent: 'cyan',
          lines: [
            '“My Filigree Prism still hums with moonstone light! Check your Inventory’s Trinkets tab to swap it in whenever you lean heavily on spells.”',
          ],
        };
      } else if (this.progress.ores.moonstone >= 1) {
        this.progress.ores.moonstone -= 1;
        this.grantTrinket('trinket_orla_prism');
        if (!this.progress.completedQuests.includes('quest_orla_craft')) {
          this.progress.completedQuests.push('quest_orla_craft');
        }
        this.progress.activeQuests = this.progress.activeQuests.filter((q) => q !== 'quest_orla_craft');
        saveProgress(this.progress);
        this.audio.playAnvilStrike();
        this.spawnSparks(this.wanderer.root.position.x, 1.5, this.wanderer.root.position.z, 0x62f0ff, 18);
        this.dialogue = {
          speaker: 'Craftswoman Orla — Trinket Crafted',
          accent: 'cyan',
          lines: [
            'Orla sets your raw Moonstone into spun silver wire. “There—Orla’s Filigree Prism is yours!”',
            'Crafted Trinket Acquired: Orla’s Filigree Prism (-20% Spell Mana cost & +2.5 Mana regen).',
          ],
        };
        this.showToast("Crafted Trinket: Orla's Filigree Prism!", 'cyan');
      } else {
        if (!this.progress.activeQuests.includes('quest_orla_craft')) {
          this.progress.activeQuests.push('quest_orla_craft');
          saveProgress(this.progress);
          this.triggerCutscene(
            'quest_orla_craft_intro',
            'quest_start',
            "New Quest · Orla's Filigree Commission",
            'Craftswoman Orla · Curio Stall',
            'Craftswoman Orla',
            'cyan',
            [
              '“Bring me just 1 Moonstone—search hidden chests or break cracked cellar walls—and I’ll craft you a Filigree Prism that cuts spell mana costs by 20%.”',
            ],
            { x: -8.5, y: 1.8, z: 12.5 },
          );
        } else {
          this.dialogue = {
            speaker: 'Craftswoman Orla',
            accent: 'amber',
            lines: [
              '“Need 1 Moonstone to craft Orla’s Filigree Prism. Try breaking the cracked cellar wall on the east edge of Hollowbrook or searching Whispering Woods!”',
            ],
          };
        }
      }
      this.emitHud();
      return;
    }

    if (prompt.kind === 'npc' && prompt.id === 'companion_lyra_npc') {
      if (!this.progress.companionRecruited) {
        this.progress.companionRecruited = true;
        saveProgress(this.progress);
        this.syncCompanionPresence();
        this.audio.playChime([392, 523.25, 659.25, 783.99]);
        this.spawnSparks(9.5, 1.8, 12.0, 0x52eeff, 22);
        this.triggerCutscene(
          'companion_lyra_join',
          'companion_join',
          'New Companion · Lantern-Keeper Lyra',
          'Sworn Ally of the Wanderer',
          'Lantern-Keeper Lyra',
          'cyan',
          [
            'Lyra raises her bioluminescent cyan lantern, pushing back the indigo mist. “No one walks into the Rootbound Catacombs alone and returns with their mind intact.”',
            '“My lantern will light the dark paths ahead and strike nearby corruption with spirit bolts. Lead the way, Wanderer.”',
          ],
          { x: 9.5, y: 1.8, z: 12.0 },
        );
        this.showToast('Lantern-Keeper Lyra joined your journey!', 'cyan');
      } else {
        this.dialogue = {
          speaker: 'Lantern-Keeper Lyra',
          accent: 'cyan',
          lines: ['“I am right beside you, Wanderer. Watch for faint shimmering dust on cave walls—some hold hidden alcoves.”'],
        };
      }
      this.emitHud();
      return;
    }

    if (prompt.kind === 'chest') {
      const point = this.currentRegion.interactables.find((i) => i.id === prompt.id);
      const chest = this.currentRegion.chests.find((c) => c.id === point?.chestId);
      if (!chest) return;
      if (
        chest.id === 'observatory_major_vault' &&
        this.currentRegion.observatoryVaultBarrier?.visible
      ) {
        this.showToast('Vault is sealed! Align both Celestial Prisms with Gravity Thread first.', 'amber');
        this.emitHud();
        return;
      }
      if (chest.opened) {
        this.showToast('This treasure chest is already empty.', 'amber');
        return;
      }
      const stats = computePlayerStats(this.progress);
      chest.opened = true;
      chest.glow.visible = false;
      this.progress.openedChests.push(chest.id);
      this.progress.moonShards += Math.round(chest.moonShards * stats.shardMultiplier);
      this.progress.potions += chest.potions;
      if (chest.oreReward) {
        for (const [k, v] of Object.entries(chest.oreReward) as [OreType, number][]) {
          this.progress.ores[k] += v;
        }
      }
      if (chest.trinketId) {
        this.grantTrinket(chest.trinketId);
      }
      if (chest.gearId && !this.progress.ownedGear.includes(chest.gearId)) {
        this.progress.ownedGear.push(chest.gearId);
      }
      saveProgress(this.progress);
      this.audio.playChime([523.25, 659.25, 783.99]);
      this.spawnSparks(chest.root.position.x, 1.0, chest.root.position.z, 0x22e6ff, 18);
      this.showToast(`Opened Chest: ${chest.rewardLabel}`, 'cyan');
      if (chest.loreTitle && chest.loreText) {
        this.dialogue = {
          speaker: chest.loreTitle,
          accent: 'amber',
          lines: [chest.loreText, `Acquired: ${chest.rewardLabel}.`],
        };
      }
      this.emitHud();
      return;
    }

    if (prompt.kind === 'lab') {
      this.audio.playChime([392, 466.16, 587.33]);
      this.dialogue = {
        speaker: 'Abandoned Mage Lab',
        accent: 'violet',
        lines: [
          '“Entry 41 — When The Great Blinking struck, the roots drank the fallen moonlight and sealed the Gravekeeper below.”',
        ],
      };
      this.emitHud();
      return;
    }

    if (prompt.kind === 'brazier') {
      this.showToast('Aim toward the brazier and cast Ember Spark (F or Right Click) to ignite it.', 'amber');
      this.emitHud();
      return;
    }

    // Universal dialogue fallback so NO interactable NPC/bookshelf/lore prop ever fails silently!
    const fallbackPoint = this.currentRegion.interactables.find((i) => i.id === prompt.id);
    if (fallbackPoint?.dialogueLines && fallbackPoint.dialogueLines.length > 0) {
      this.audio.playChime([392, 523.25]);
      this.dialogue = {
        speaker: fallbackPoint.dialogueSpeaker ?? fallbackPoint.label,
        accent: fallbackPoint.dialogueAccent ?? 'amber',
        lines: fallbackPoint.dialogueLines,
      };
      this.emitHud();
    }
  }

  private startRandomNightOfAsh(forcedId?: NightOfAshThreatId): void {
    const threats: {
      id: NightOfAshThreatId;
      title: string;
      description: string;
      warningText: string;
      weather: WeatherType;
      spawns: EnemySpawnSpec[];
    }[] = [
      {
        id: 'cemetery_skeletons',
        title: 'Skeleton Siege',
        description: 'Ember-lit skeletons march from the north Hollowbrook cemetery!',
        warningText: 'Bell tolls twice — bone armor clatters beyond the north wall...',
        weather: 'fog',
        spawns: [
          { id: 'ash_skel_1', kind: 'forest_skeleton', x: -6, z: -13, hp: 48, damage: 12, speed: 3.3, aggroRange: 30, attackRange: 1.9 },
          { id: 'ash_skel_2', kind: 'forest_skeleton', x: 0, z: -15, hp: 48, damage: 12, speed: 3.4, aggroRange: 30, attackRange: 1.9 },
          { id: 'ash_skel_3', kind: 'possessed_warrior', x: 6, z: -13, hp: 64, damage: 14, speed: 3.5, aggroRange: 30, attackRange: 2.0 },
        ],
      },
      {
        id: 'approaching_troll',
        title: 'Troll Raid',
        description: 'A hulking Ash Troll smashes through the north timber barricade!',
        warningText: 'Heavy footsteps shake Hollowbrook’s lanterns...',
        weather: 'rain',
        spawns: [
          { id: 'ash_troll_1', kind: 'ash_troll', x: 0, z: -15, hp: 175, damage: 21, speed: 2.9, aggroRange: 30, attackRange: 3.0 },
        ],
      },
      {
        id: 'rogue_dark_mage',
        title: 'Dark Mage Incident',
        description: 'A crimson-hooded Dark Mage and shadow retinue invade the square!',
        warningText: 'Violet sigils flare across the chapel roof...',
        weather: 'celestial_storm',
        spawns: [
          { id: 'ash_mage_1', kind: 'rogue_dark_mage', x: 0, z: -14, hp: 112, damage: 16, speed: 3.0, aggroRange: 30, attackRange: 11.5 },
          { id: 'ash_spirit_1', kind: 'shadow_spirit', x: -7, z: -11, hp: 46, damage: 13, speed: 3.6, aggroRange: 30, attackRange: 2.2 },
        ],
      },
      {
        id: 'nocturnal_curse',
        title: 'Nocturnal Curse',
        description: 'Corrupted wolves and shadow bats erupt from cursed shuttered homes!',
        warningText: 'Every village lantern dims simultaneously...',
        weather: 'fog',
        spawns: [
          { id: 'ash_wolf_1', kind: 'corrupted_wolf', x: -10, z: 4, hp: 46, damage: 13, speed: 4.8, aggroRange: 30, attackRange: 1.9 },
          { id: 'ash_wolf_2', kind: 'corrupted_wolf', x: 10, z: 4, hp: 46, damage: 13, speed: 4.8, aggroRange: 30, attackRange: 1.9 },
          { id: 'ash_bat_1', kind: 'giant_bat', x: 0, z: -10, hp: 38, damage: 11, speed: 5.0, aggroRange: 30, attackRange: 1.8 },
        ],
      },
      {
        id: 'hollow_fog',
        title: 'Hollow Fog',
        description: 'Suffocating indigo mist rolls in carrying mist wraiths & moon-cursed dead!',
        warningText: 'The river mist climbs the stone walls in total silence...',
        weather: 'fog',
        spawns: [
          { id: 'fog_wraith_1', kind: 'mist_wraith', x: -8, z: -12, hp: 62, damage: 15, speed: 3.9, aggroRange: 30, attackRange: 2.3 },
          { id: 'fog_skel_1', kind: 'moon_cursed_skeleton', x: 7, z: -12, hp: 72, damage: 15, speed: 3.9, aggroRange: 30, attackRange: 2.2 },
        ],
      },
      {
        id: 'emberfall',
        title: 'Emberfall',
        description: 'Burning cinders rain from the fractured sky as Ember Knights descend!',
        warningText: 'Crimson ash drifts down over Hollowbrook’s roofs...',
        weather: 'ashfall',
        spawns: [
          { id: 'ef_knight_1', kind: 'ember_knight', x: -5, z: -14, hp: 115, damage: 19, speed: 3.6, aggroRange: 30, attackRange: 2.5 },
          { id: 'ef_knight_2', kind: 'ember_knight', x: 5, z: -14, hp: 115, damage: 19, speed: 3.6, aggroRange: 30, attackRange: 2.5 },
        ],
      },
    ];

    let chosen = forcedId ? threats.find((t) => t.id === forcedId) : undefined;
    if (!chosen) {
      let idx = Math.floor(Math.random() * threats.length);
      if (idx === this.lastThreatIndex) idx = (idx + 1) % threats.length;
      this.lastThreatIndex = idx;
      chosen = threats[idx];
    }

    this.progress.weather = chosen.weather;
    this.rebuildWeatherParticles();
    this.threatWarningTimer = 2.6;
    this.pendingThreatSpawns = chosen.spawns;

    this.activeNightOfAsh = {
      id: chosen.id,
      title: `Village Threat: ${chosen.title}`,
      description: chosen.description,
      warningText: chosen.warningText,
      phase: 'warning',
      trustReward: 25,
      remainingEnemies: chosen.spawns.length,
      totalEnemies: chosen.spawns.length,
    };

    this.scene.background = new THREE.Color(0x240c14);
    this.scene.fog = new THREE.FogExp2(0x2a0f18, 0.028);
    this.audio.setRegionTone('hollowbrook_village', true);
    this.audio.playAshBell();
    this.showToast(`WARNING — ${chosen.title}: ${chosen.warningText}`, 'crimson');
  }

  private loadRegion(region: RegionId, saveNow: boolean, _fromRegion?: RegionId): void {
    this.activeNightOfAsh = null;
    this.threatWarningTimer = 0;
    this.pendingThreatSpawns = [];
    this.villageLoopTimer = 0;

    this.progress.region = region;
    if (!this.progress.unlockedShrines.includes(region)) {
      this.progress.unlockedShrines.push(region);
    }
    if (saveNow) saveProgress(this.progress);

    this.applyAtmosphereTint();
    this.rebuildWeatherParticles();
    this.audio.setRegionTone(region, false);

    // Build the single seamless 70x40 sq mi portal-free continent ONCE
    if (!this.continentLoaded || !this.currentRegion) {
      this.disposeCustomNpcOverlays();
      this.volumetricMagic.clearTransientEffects();

      if (this.currentRegion) {
        this.currentRegion.acidParkour?.dispose();
        this.scene.remove(this.currentRegion.group);
        disposeObject3DTree(this.currentRegion.group);
      }
      for (const e of this.enemies) {
        if (e.rig.hpBar) {
          disposeOverheadHealthBar(e.rig.hpBar);
          e.rig.hpBar = undefined;
        }
        this.scene.remove(e.rig.root);
        disposeObject3DTree(e.rig.root);
      }
      this.enemies = [];
      for (const p of this.projectiles) {
        this.scene.remove(p.mesh);
        disposeObject3DTree(p.mesh);
      }
      this.projectiles = [];
      for (const b of this.starBeams) {
        this.scene.remove(b.group);
        disposeObject3DTree(b.group);
      }
      this.starBeams = [];
      for (const t of this.tethers) {
        t.mesh.visible = false;
        this.freeTethers.push(t);
      }
      this.tethers = [];
      for (const s of this.sparks) {
        s.mesh.visible = false;
        this.freeSparks.push(s);
      }
      this.sparks = [];

      const built = buildContinentScene(this.textures, this.progress, this.resolvedTier);
      this.currentRegion = built;
      this.continentLoaded = true;
      this.scene.add(built.group);

      this.activeNpcs = [];
      this.preRecruitCompanion = null;
      this.mainKeyLight = null;
      built.group.traverse((obj) => {
        if (obj.userData && obj.userData.npcAnimRig) {
          this.activeNpcs.push(obj.userData.npcAnimRig as NpcAnimRig);
        }
        if (obj.userData && obj.userData.companionNpcRig) {
          this.preRecruitCompanion = obj.userData.companionNpcRig as CompanionRig;
        }
        if (obj.userData && obj.userData.isMainKeyLight && obj instanceof THREE.DirectionalLight) {
          this.mainKeyLight = obj;
        }
      });

      built.enemySpawns.forEach((spec) => this.spawnEnemy(spec, false));
      setSkyboxDetail(built.skyboxRig, QUALITY_TIER_PROFILES[this.resolvedTier].skyHighDetail);
    }

    const built = this.currentRegion;
    const anchor = getRegionAnchor(region);
    const spawnX = anchor.x;
    const spawnZ = anchor.z + (region === 'whispering_woods' ? 4.5 : 8.5);
    const arrivalPos = new THREE.Vector3(spawnX, getWalkableHeight(spawnX, spawnZ), spawnZ);
    const arrivalYaw = Math.PI;
    const arrivalCamYaw = 0;

    this.wanderer.root.position.copy(arrivalPos);
    this.lastSafePos.copy(arrivalPos);
    this.playerVy = 0;
    this.playerGrounded = true;
    this.coyoteTimer = 0.14;
    this.activeAcidPlatformId = null;
    this.acidRespawnTimer = 0;
    this.acidFlashTimer = 0;
    this.playerYaw = arrivalYaw;
    this.wanderer.root.rotation.y = arrivalYaw;
    this.prevPlayerX = arrivalPos.x;
    this.prevPlayerZ = arrivalPos.z;
    this.prevPlayerYaw = this.playerYaw;
    this.cameraYaw = arrivalCamYaw;
    this.barrierCooldown = 1.0;

    // Immediately stream surrounding 5x5 terrain chunks & center skybox
    this.chunkManager.update(arrivalPos.x, arrivalPos.z, 0.016);
    built.skyboxRig.group.position.set(arrivalPos.x, 0, arrivalPos.z);

    if (this.companion) {
      const cx = arrivalPos.x + 2.0;
      const cz = arrivalPos.z + 1.4;
      this.companion.root.position.set(cx, getWalkableHeight(cx, cz), cz);
      this.prevCompanionX = cx;
      this.prevCompanionZ = cz;
      this.companionTargetX = cx;
      this.companionTargetZ = cz;
      this.companionState = 'idle_look';
      this.companionStateTimer = 2.2;
    }

    const camInitX = arrivalPos.x + Math.sin(arrivalCamYaw) * 8.8;
    const camInitZ = arrivalPos.z + Math.cos(arrivalCamYaw) * 8.8;
    const camInitY = Math.max(arrivalPos.y + 4.4, getWalkableHeight(camInitX, camInitZ) + 2.4);
    this.camera.position.set(camInitX, camInitY, camInitZ);
    this.camera.lookAt(arrivalPos.x, arrivalPos.y + 1.6, arrivalPos.z);
  }

  private forgeIceStaffFromHeart(): void {
    this.progress.hasIceStaff = true;
    if (!this.progress.ownedGear.includes('ice_staff_gear')) {
      this.progress.ownedGear.push('ice_staff_gear');
    }
    this.progress.equippedGear.main_weapon = 'ice_staff_gear';
    if (!this.progress.completedQuests.includes('quest_heart_of_winter')) {
      this.progress.completedQuests.push('quest_heart_of_winter');
    }
    this.progress.activeQuests = this.progress.activeQuests.filter((q) => q !== 'quest_heart_of_winter');
    saveProgress(this.progress);
    this.updateWandererBladeVisual();
    this.syncMaxHpFromArmor();
    this.audio.playAlchemyBrew();
    this.spawnSparks(37.6, this.wanderer.root.position.y + 1.4, -61.6, 0x62f2ff, 34);
    this.triggerCutscene(
      'alchemy_ice_staff',
      'key_dialogue',
      'The Ice Staff of Winter',
      'Alchemy Forging · Relic Armament',
      'Alchemist Vaelen',
      'cyan',
      [
        'Vaelen lowers the Heart of Winter into the boiling blue cauldron. Glacial vapor erupts as crystal and silver coalesce into a radiant frost staff!',
        '“Wield the Ice Staff of Winter! Its frost strikes chill foes, cool blazing Volcano Braziers, and shatter the Lava Queen’s fiery ward.”',
      ],
      { x: 37.6, y: 1.8, z: -61.6 },
    );
    this.unlockAchievement('heart_of_winter_forged');
    this.showToast('Forged & Equipped: Ice Staff of Winter!', 'cyan');
    this.emitHud();
  }

  private spawnEnemy(spec: EnemySpawnSpec, fromNightOfAsh: boolean): void {
    const rig = createEnemyVisual(spec.kind as EnemyKind, this.textures);
    const archetype = resolveEnemyArchetype(spec);
    const startY = spec.dropFromSky
      ? 14
      : (spec.yOverride ?? (this.currentRegion?.groundHeightAt(spec.x, spec.z) ?? 0));
    rig.root.position.set(spec.x, startY, spec.z);
    if (spec.isMiniBoss) {
      rig.root.scale.setScalar(1.22);
    }
    this.scene.add(rig.root);

    const maxPoise =
      archetype === 'boss'
        ? 140
        : spec.isMiniBoss
          ? 95
          : archetype === 'brute'
            ? 85
            : archetype === 'shield_guard'
              ? 65
              : 35;

    this.enemies.push({
      spec,
      archetype,
      rig,
      hp: spec.hp,
      maxHp: spec.hp,
      poise: maxPoise,
      maxPoise,
      guardRaised: archetype === 'shield_guard',
      guardBrokenTimer: 0,
      staggerTimer: 0,
      buffTimer: 0,
      vx: 0,
      vz: 0,
      prevX: spec.x,
      prevZ: spec.z,
      strikeRecoilTimer: 0,
      deathTimer: 0,
      attackCooldown: 0.9,
      specialCooldown: spec.kind === 'mirror_wanderer' || spec.kind === 'hollow_gaze' ? 3.2 : 3.4,
      supportBuffCooldown: 3.5 + Math.random() * 2.0,
      hitFlashTimer: 0,
      chillTimer: 0,
      timeSurgeTimer: 0,
      telegraphTimer: 0,
      telegraphMax: 0,
      telegraphAction: 'none',
      telegraphX: spec.x,
      telegraphZ: spec.z,
      telegraphRadius: 2.5,
      strafeSign: this.enemies.length % 2 === 0 ? 1 : -1,
      burstHitsLeft: 0,
      miniBossCycle: 0,
      alive: true,
      fromNightOfAsh,
      skyDropActive: false,
      skyDropped: !spec.dropFromSky,
      dormant: Boolean(spec.dormant),
      lavaQueenShield: spec.kind === 'lava_queen',
      moltenCoreShield: spec.kind === 'cinder_colossus',
      cinderPhase2Reignited: false,
      astralBarrier: spec.kind === 'astral_sentinel',
      cryptTeleportTimer: 5.0,
      starlightWaveTimer: 3.4,
      architectPhase: 1,
    });
    if (spec.kind === 'hollow_gaze') {
      this.hollowGazePhase = 1;
    }
  }

  private clearCustomWeaponMounts(): void {
    if (this.customWeaponMount) {
      this.wanderer.swordPivot.remove(this.customWeaponMount);
      this.customWeaponMount = null;
    }
    if (this.customFpvWeaponMount) {
      this.fpvWeaponPivot.remove(this.customFpvWeaponMount);
      this.customFpvWeaponMount = null;
    }
    this.customWeaponSlot = null;
    if (this.fpvFallbackBladeGroup) {
      this.fpvFallbackBladeGroup.visible = true;
    }
  }

  private applyCustomWeaponSlot(slot: WeaponAssetSlot): void {
    this.clearCustomWeaponMounts();
    const tpInstance = this.weaponRegistry.createInstance(slot);
    if (tpInstance) {
      this.wanderer.swordPivot.add(tpInstance);
      this.customWeaponMount = tpInstance;
      this.customWeaponSlot = slot;
      // Hide procedural weapons cleanly while custom .glb weapon is mounted
      this.wanderer.damagedBlade.visible = false;
      this.wanderer.moonlitBlade.visible = false;
      this.wanderer.daggerMesh.visible = false;
      this.wanderer.hammerMesh.visible = false;
      this.wanderer.spearMesh.visible = false;
      this.wanderer.staffMesh.visible = false;
      this.wanderer.greatswordMesh.visible = false;
    }

    const fpvInstance = this.weaponRegistry.createInstance(slot);
    if (fpvInstance && this.fpvWeaponPivot) {
      // Align +Z blade axis upright along FPV +Y with slight forward tilt
      fpvInstance.rotation.set(-Math.PI / 2 - 0.18, 0, 0);
      fpvInstance.position.set(0, 0.04, -0.08);
      fpvInstance.scale.setScalar(0.72);
      this.fpvWeaponPivot.add(fpvInstance);
      this.customFpvWeaponMount = fpvInstance;
      if (this.fpvFallbackBladeGroup) {
        this.fpvFallbackBladeGroup.visible = false;
      }
    }
  }

  private syncEquippedWeaponGlb(): void {
    if (!this.lazyAssetsStarted || !this.weaponRegistry) return;
    const slot = resolveWeaponAssetSlot(
      this.progress.equippedGear.main_weapon,
      this.progress.weapon,
    );
    if (!slot) {
      this.weaponLoadSeq += 1;
      this.clearCustomWeaponMounts();
      return;
    }
    if (this.customWeaponSlot === slot && this.customWeaponMount) {
      this.wanderer.damagedBlade.visible = false;
      this.wanderer.moonlitBlade.visible = false;
      this.wanderer.daggerMesh.visible = false;
      this.wanderer.hammerMesh.visible = false;
      this.wanderer.spearMesh.visible = false;
      this.wanderer.staffMesh.visible = false;
      this.wanderer.greatswordMesh.visible = false;
      return;
    }

    const cached = this.weaponRegistry.getPrototype(slot);
    if (cached) {
      this.applyCustomWeaponSlot(slot);
      return;
    }

    const seq = ++this.weaponLoadSeq;
    void this.weaponRegistry.ensureLoaded(slot).then((proto) => {
      if (!proto || this.disposed || seq !== this.weaponLoadSeq) return;
      this.applyCustomWeaponSlot(slot);
    });
  }

  private updateWandererBladeVisual(): void {
    const category = getActiveWeaponCategory(this.progress);
    const moonlit = this.progress.weapon === 'moonlit_blade' || this.progress.equippedGear.main_weapon === 'moonlit_blade_gear';

    this.wanderer.damagedBlade.visible = category === 'sword' && !moonlit;
    this.wanderer.moonlitBlade.visible = (category === 'sword' || category === 'ancient_relic') && moonlit;
    this.wanderer.daggerMesh.visible = category === 'dagger';
    this.wanderer.offhandDaggerMesh.visible = category === 'dagger';
    this.wanderer.hammerMesh.visible = category === 'hammer';
    this.wanderer.spearMesh.visible = category === 'spear';
    this.wanderer.staffMesh.visible = category === 'staff';
    this.wanderer.greatswordMesh.visible = category === 'greatsword';

    // Swap in custom /assets/weapons/*.glb lazily if started
    this.syncEquippedWeaponGlb();

    // Visible Armor & Equipment Evolution Pieces
    const hasAshenArmor = this.progress.equippedGear.chest === 'ashen_kings_armor';
    const hasUpgradedPlate =
      !hasAshenArmor &&
      (this.progress.armorTier >= 2 ||
        Boolean(this.progress.equippedGear.chest && this.progress.equippedGear.chest !== 'wanderer_cloak'));
    this.wanderer.ashenChestGroup.visible = hasAshenArmor;
    this.wanderer.plateChestGroup.visible = hasUpgradedPlate;

    const showVoidBoots = this.progress.equippedGear.legs === 'voidwalker_boots' || this.progress.armorTier >= 4;
    this.wanderer.voidBootsGroup.visible = showVoidBoots;
    const bootSpurs = this.wanderer.voidBootsGroup.userData.spurs as THREE.Object3D[] | undefined;
    if (bootSpurs) {
      for (const spur of bootSpurs) spur.visible = showVoidBoots;
    }

    const showRuneCuffs = Boolean(
      this.progress.equippedGear.spell_focus || this.progress.equippedGear.gloves || this.progress.weaponTier >= 3,
    );
    this.wanderer.runeGauntletsGroup.visible = showRuneCuffs;
    const cuffs = this.wanderer.runeGauntletsGroup.userData.cuffs as THREE.Object3D[] | undefined;
    if (cuffs) {
      for (const cuff of cuffs) cuff.visible = showRuneCuffs;
    }

    this.wanderer.starlessCrown.visible = this.progress.equippedGear.head === 'starless_crown';
    this.wanderer.celestialAegis.visible = this.progress.equippedGear.secondary_weapon === 'celestial_aegis';

    if (hasAshenArmor) {
      this.wanderer.cloakMat.color.setHex(0x521d28);
      this.wanderer.cloakMat.emissive.setHex(0x3a1012);
      this.wanderer.armorMat.color.setHex(0x4a2a2d);
    } else if (this.progress.armorTier >= 5) {
      this.wanderer.cloakMat.color.setHex(0x2d2459);
      this.wanderer.cloakMat.emissive.setHex(0x160f36);
      this.wanderer.armorMat.color.setHex(0x7c8cc0);
    } else if (this.progress.armorTier >= 2) {
      this.wanderer.cloakMat.color.setHex(0x252c52);
      this.wanderer.cloakMat.emissive.setHex(0x090e26);
      this.wanderer.armorMat.color.setHex(0x6976a6);
    } else {
      this.wanderer.cloakMat.color.setHex(0x262b4d);
      this.wanderer.cloakMat.emissive.setHex(0x000000);
      this.wanderer.armorMat.color.setHex(0x525d85);
    }

    const auraMat = this.wanderer.forgeAura.material as THREE.MeshBasicMaterial;
    if (this.progress.weaponTier === 0) {
      auraMat.opacity = 0;
    } else if (this.progress.weaponTier <= 2) {
      auraMat.color.setHex(0xb8c8e6);
      auraMat.opacity = 0.85;
    } else if (this.progress.weaponTier <= 4) {
      auraMat.color.setHex(0xff8c38);
      auraMat.opacity = 0.95;
    } else if (this.progress.weaponTier === 5) {
      auraMat.color.setHex(0xc47bff);
      auraMat.opacity = 1.0;
    } else {
      auraMat.color.setHex(0xffe478);
      auraMat.opacity = 1.0;
    }
  }

  private spawnProjectile(
    x: number,
    z: number,
    vx: number,
    vz: number,
    damage: number,
    fromPlayer: boolean,
    opts?: {
      colorHex?: number;
      piercing?: boolean;
      staggerOnHit?: boolean;
      revealsMist?: boolean;
    },
  ): void {
    const color = opts?.colorHex ?? (fromPlayer ? 0xff7e2b : 0xe62958);
    const scale = fromPlayer ? 1.05 : 0.92;
    const withLight = fromPlayer || this.projectiles.length < 3;
    const group = createVolumetricProjectileMesh(color, scale, withLight);
    const groundY = this.currentRegion ? this.currentRegion.groundHeightAt(x, z) : 0;
    group.position.set(x, groundY + 1.28, z);
    this.scene.add(group);

    const ptLight = group.children.find((c) => c instanceof THREE.PointLight) as THREE.PointLight | undefined;
    if (fromPlayer) {
      this.volumetricMagic.spawnBurst(x, groundY + 0.4, z, color, 1.35, 'shockwave', 0.28);
    }

    this.projectiles.push({
      mesh: group,
      light: ptLight ?? null,
      vx,
      vz,
      life: 1.45,
      damage,
      fromPlayer,
      colorHex: color,
      trailTimer: 0,
      piercing: opts?.piercing,
      staggerOnHit: opts?.staggerOnHit,
      revealsMist: opts?.revealsMist,
      hitIds: opts?.piercing ? new Set<string>() : undefined,
    });
  }

  private spawnStarBeam(
    x: number,
    z: number,
    fromPlayer: boolean,
    damage: number,
    telegraphDelay: number,
  ): void {
    const color = fromPlayer ? 0x52eeff : 0xe62e58;
    const group = createVolumetricStarBeam(color);
    const gy = this.currentRegion ? this.currentRegion.groundHeightAt(x, z) : 0;
    group.position.set(x, gy, z);
    const beamMat = group.userData.beamMat as THREE.ShaderMaterial;
    const impactMat = group.userData.impactMat as THREE.ShaderMaterial;
    beamMat.uniforms.uOpacity.value = telegraphDelay > 0 ? 0.22 : 0.92;
    impactMat.uniforms.uOpacity.value = telegraphDelay > 0 ? 0.48 : 0.95;
    this.scene.add(group);

    const maxLife = telegraphDelay + 0.72;
    this.starBeams.push({
      group,
      x,
      z,
      life: maxLife,
      maxLife,
      fromPlayer,
      damage,
      triggered: telegraphDelay <= 0,
      telegraphDelay,
    });

    if (telegraphDelay <= 0) {
      this.applyStarBeamImpact(x, z, fromPlayer, damage);
    }
  }

  private applyStarBeamImpact(x: number, z: number, fromPlayer: boolean, damage: number): void {
    const gy = this.currentRegion ? this.currentRegion.groundHeightAt(x, z) : 0;
    const col = fromPlayer ? 0x52eeff : 0xe62e58;
    this.volumetricMagic.spawnBurst(x, gy, z, col, 3.6, 'pillar', 0.68);
    this.spawnSparks(x, gy + 1.2, z, col, 14);
    if (fromPlayer) {
      for (const enemy of this.enemies) {
        if (!enemy.alive) continue;
        const d = Math.hypot(enemy.rig.root.position.x - x, enemy.rig.root.position.z - z);
        if (d <= 3.1) {
          this.damageEnemy(enemy, damage, 0, 0);
        }
      }
    } else {
      const d = Math.hypot(this.wanderer.root.position.x - x, this.wanderer.root.position.z - z);
      if (d <= 2.4) {
        this.damagePlayer(damage);
      }
    }
  }

  private spawnTether(
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    colorHex: number,
  ): void {
    _tetherStart.set(x1, y1, z1);
    _tetherEnd.set(x2, y2, z2);
    _tetherDir.copy(_tetherEnd).sub(_tetherStart);
    const len = Math.max(0.2, _tetherDir.length());
    _tetherDir.normalize();

    let slot = this.freeTethers.pop();
    if (!slot) {
      if (this.tethers.length >= 16) {
        slot = this.tethers.shift()!;
      } else {
        const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9 });
        const mesh = new THREE.Mesh(SHARED_TETHER_GEO, mat);
        this.scene.add(mesh);
        slot = { mesh, life: 0.45, maxLife: 0.45 };
      }
    }

    const tMat = slot.mesh.material as THREE.MeshBasicMaterial;
    tMat.color.setHex(colorHex);
    tMat.opacity = 0.9;
    slot.mesh.scale.set(1, len, 1);
    slot.mesh.position.copy(_tetherStart).add(_tetherEnd).multiplyScalar(0.5);
    slot.mesh.quaternion.setFromUnitVectors(_upAxis, _tetherDir);
    slot.mesh.visible = true;
    slot.life = 0.45;
    slot.maxLife = 0.45;
    this.tethers.push(slot);
  }

  private spawnSparks(x: number, y: number, z: number, colorHex: number, count: number): void {
    const capped = Math.min(count, 24);
    for (let i = 0; i < capped; i++) {
      let slot = this.freeSparks.pop();
      if (!slot) {
        if (this.sparks.length >= 96) {
          slot = this.sparks.shift()!;
        } else {
          const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 });
          const mesh = new THREE.Mesh(SHARED_SPARK_GEO, mat);
          this.scene.add(mesh);
          slot = { mesh, vx: 0, vy: 0, vz: 0, life: 0.5, maxLife: 0.7 };
        }
      }

      const sMat = slot.mesh.material as THREE.MeshBasicMaterial;
      sMat.color.setHex(colorHex);
      sMat.opacity = 1;
      slot.mesh.position.set(x, y, z);
      slot.mesh.visible = true;
      const a = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 3.8;
      slot.vx = Math.cos(a) * spd;
      slot.vy = 1.8 + Math.random() * 3.2;
      slot.vz = Math.sin(a) * spd;
      slot.life = 0.45 + Math.random() * 0.25;
      slot.maxLife = 0.7;
      this.sparks.push(slot);
    }
  }

  private damageEnemy(
    enemy: ActiveEnemy,
    amount: number,
    kbX: number,
    kbZ: number,
    opts?: {
      poiseDamage?: number;
      isHeavy?: boolean;
      isSpell?: boolean;
      isFrostStrike?: boolean;
      attackerX?: number;
      attackerZ?: number;
    },
  ): void {
    if (enemy.dormant) {
      enemy.dormant = false;
    }
    const isHeavy = opts?.isHeavy ?? false;
    const isSpell = opts?.isSpell ?? false;
    const poiseDmg = opts?.poiseDamage ?? (isSpell ? 45 : 22);
    const hasFrostAttack = Boolean(opts?.isFrostStrike) || this.progress.equippedGear.main_weapon === 'ice_staff_gear';

    // Lava Queen & Cinder Colossus Molten Core Shield Checks
    let shieldAdjustedAmount = amount;
    if (enemy.spec.kind === 'lava_queen' && enemy.lavaQueenShield) {
      if (hasFrostAttack) {
        enemy.lavaQueenShield = false;
        if (this.currentRegion?.lavaQueenAuraShield) {
          this.currentRegion.lavaQueenAuraShield.visible = false;
        }
        this.audio.playFrostShatter();
        this.spawnSparks(enemy.rig.root.position.x, enemy.rig.root.position.y + 1.8, enemy.rig.root.position.z, 0x62f2ff, 34);
        this.showCombatCallout('MOLTEN SHIELD SHATTERED!', 'cyan');
        shieldAdjustedAmount = Math.round(amount * 1.45);
      } else {
        shieldAdjustedAmount = Math.max(3, Math.round(amount * 0.25));
        this.showCombatCallout('FLAME SHIELD ACTIVE — Use Ice Staff or Frost Veil!', 'amber');
      }
    } else if (enemy.spec.kind === 'cinder_colossus' && enemy.moltenCoreShield) {
      if (hasFrostAttack) {
        enemy.moltenCoreShield = false;
        if (this.currentRegion?.frontierOutput?.cinderCoreShield) {
          this.currentRegion.frontierOutput.cinderCoreShield.visible = false;
        }
        this.audio.playFrostShatter();
        this.spawnSparks(enemy.rig.root.position.x, enemy.rig.root.position.y + 2.2, enemy.rig.root.position.z, 0x62f2ff, 36);
        this.showCombatCallout('MOLTEN CORE COOLED!', 'cyan');
        shieldAdjustedAmount = Math.round(amount * 1.5);
      } else {
        shieldAdjustedAmount = Math.max(4, Math.round(amount * 0.24));
        this.showCombatCallout('MOLTEN CORE HOT — Cool with Ice Staff!', 'amber');
      }
    } else if (enemy.spec.kind === 'astral_sentinel' && enemy.astralBarrier) {
      if (isHeavy || isSpell || poiseDmg >= 42) {
        enemy.astralBarrier = false;
        if (this.currentRegion?.frontierOutput?.astralBarrierShield) {
          this.currentRegion.frontierOutput.astralBarrierShield.visible = false;
        }
        this.audio.playGuardBreak();
        this.spawnSparks(enemy.rig.root.position.x, enemy.rig.root.position.y + 2.0, enemy.rig.root.position.z, 0xff66e0, 32);
        this.showCombatCallout('CELESTIAL BARRIER BROKEN!', 'cyan');
        shieldAdjustedAmount = Math.round(amount * 1.4);
      } else {
        shieldAdjustedAmount = Math.max(5, Math.round(amount * 0.35));
        this.showCombatCallout('CELESTIAL BARRIER — Parry, Heavy Attack, or Cast Spell!', 'amber');
      }
    }

    // Shield & Armored Guard frontal deflection check!
    let finalDamage = shieldAdjustedAmount;
    if (enemy.archetype === 'shield_guard' && enemy.guardRaised && enemy.guardBrokenTimer <= 0 && enemy.staggerTimer <= 0) {
      // Check if attack came from the enemy's front cone
      const ex = enemy.rig.root.position.x;
      const ez = enemy.rig.root.position.z;
      const ax = opts?.attackerX ?? this.wanderer.root.position.x;
      const az = opts?.attackerZ ?? this.wanderer.root.position.z;
      const toAttackerX = ax - ex;
      const toAttackerZ = az - ez;
      const len = Math.max(0.01, Math.hypot(toAttackerX, toAttackerZ));
      const enemyFwdX = Math.sin(enemy.rig.root.rotation.y);
      const enemyFwdZ = Math.cos(enemy.rig.root.rotation.y);
      const frontalDot = (toAttackerX * enemyFwdX + toAttackerZ * enemyFwdZ) / len;

      if (frontalDot > 0.2) {
        if (isHeavy || isSpell || poiseDmg >= enemy.poise) {
          // Guard Broken!
          enemy.guardRaised = false;
          enemy.guardBrokenTimer = 3.2;
          enemy.staggerTimer = 1.65;
          enemy.telegraphTimer = 0;
          enemy.telegraphAction = 'none';
          enemy.poise = enemy.maxPoise;
          finalDamage = Math.round(amount * 1.25);
          this.audio.playGuardBreak();
          this.spawnSparks(ex, 1.35, ez, 0xffc857, 18);
          this.showCombatCallout('GUARD BROKEN!', 'amber');
          this.hitStopTimer = Math.max(this.hitStopTimer, 0.065);
        } else {
          // Blocked by shield!
          enemy.poise = Math.max(0, enemy.poise - poiseDmg * 0.65);
          finalDamage = Math.max(2, Math.round(amount * 0.24));
          this.audio.playShieldClang();
          this.spawnSparks(ex + enemyFwdX * 0.65, 1.25, ez + enemyFwdZ * 0.65, 0x9ecaff, 10);
          this.showCombatCallout('BLOCKED · Hold Attack or Cast Spell!', 'amber');
          enemy.hp -= finalDamage;
          enemy.hitFlashTimer = 0.08;
          if (enemy.hp > 0) return;
        }
      }
    }

    // Riposte / Stagger bonus damage!
    if (enemy.guardBrokenTimer > 0 || enemy.staggerTimer > 0) {
      finalDamage = Math.round(finalDamage * 1.45);
    } else if (!isSpell) {
      enemy.poise -= poiseDmg;
      if (enemy.poise <= 0) {
        enemy.poise = enemy.maxPoise;
        enemy.staggerTimer = enemy.spec.isBoss ? 0.9 : 1.45;
        if (enemy.telegraphAction !== 'none' && !enemy.spec.isBoss) {
          enemy.telegraphTimer = 0;
          enemy.telegraphAction = 'none';
        }
        this.audio.playGuardBreak();
        this.spawnSparks(enemy.rig.root.position.x, 1.4, enemy.rig.root.position.z, 0x6ef2ff, 12);
        this.showCombatCallout('STAGGERED!', 'cyan');
      }
    }

    enemy.hp -= finalDamage;
    enemy.hitFlashTimer = 0.16;
    const kbResist = enemy.spec.isBoss ? 0.2 : enemy.spec.isMiniBoss || enemy.archetype === 'brute' ? 0.42 : 1.0;
    enemy.vx += kbX * kbResist;
    enemy.vz += kbZ * kbResist;
    const isHeavyOrBoss = Boolean(enemy.spec.isBoss || isHeavy);
    const isCritHit = enemy.guardBrokenTimer > 0 || enemy.staggerTimer > 0;
    this.audio.playHit(isHeavyOrBoss, isCritHit);

    // Mid-Combat Boss & Celestial Mini-Boss Phase-Shift Spoken Dialogue & Roars (70% & 35% HP, non-blocking!)
    if ((enemy.spec.isBoss || enemy.spec.isMiniBoss) && enemy.hp > 0) {
      const bank = BOSS_COMBAT_LINES[enemy.spec.kind];
      const hpRatio = enemy.hp / Math.max(1, enemy.maxHp);
      if (bank) {
        if (!enemy.voicePhase70Spoken && hpRatio <= 0.72) {
          enemy.voicePhase70Spoken = true;
          this.audio.playCombatVocal('boss_roar');
          this.voiceDirector.speakMidCombatLine(
            enemy.spec.bossName ?? 'Ancient Guardian',
            bank.phase70,
            bank.profile,
            bank.accent,
            `boss_p70_${enemy.spec.kind}`,
            12000,
            true,
          );
        } else if (!enemy.voicePhase35Spoken && hpRatio <= 0.36) {
          enemy.voicePhase35Spoken = true;
          this.audio.playCombatVocal('boss_roar');
          this.voiceDirector.speakMidCombatLine(
            enemy.spec.bossName ?? 'Ancient Guardian',
            bank.phase35,
            bank.profile,
            bank.accent,
            `boss_p35_${enemy.spec.kind}`,
            12000,
            true,
          );
        }
      }
    }

    // Two-phase Cinder Colossus core re-ignition & 3-phase Architect of Fractures echoes
    if (enemy.hp > 0) {
      const hpRatio = enemy.hp / Math.max(1, enemy.maxHp);
      if (enemy.spec.kind === 'cinder_colossus' && !enemy.cinderPhase2Reignited && hpRatio <= 0.5) {
        enemy.cinderPhase2Reignited = true;
        enemy.moltenCoreShield = true;
        this.showCombatCallout('PHASE 2 — MOLTEN CORE RE-IGNITED! Use Ice Staff!', 'amber');
        this.spawnSparks(enemy.rig.root.position.x, enemy.rig.root.position.y + 2.4, enemy.rig.root.position.z, 0xff5a22, 34);
      } else if (enemy.spec.kind === 'architect_of_fractures') {
        const curPhase = enemy.architectPhase ?? 1;
        if (curPhase === 1 && hpRatio <= 0.66) {
          enemy.architectPhase = 2;
          this.showCombatCallout('CONVERGENCE PHASE 2 — Frost & Mist Echoes!', 'cyan');
          this.spawnEnemy(
            { id: `echo_frost_${Date.now()}`, kind: 'frost_minion', archetype: 'swarmer', x: enemy.rig.root.position.x - 4.5, z: enemy.rig.root.position.z + 3, hp: 145, damage: 18, speed: 3.9, aggroRange: 18, attackRange: 2.3 },
            false,
          );
          this.spawnEnemy(
            { id: `echo_mist_${Date.now()}`, kind: 'mist_wraith', archetype: 'caster', x: enemy.rig.root.position.x + 4.5, z: enemy.rig.root.position.z - 3, hp: 155, damage: 20, speed: 3.7, aggroRange: 18, attackRange: 7.5 },
            false,
          );
        } else if (curPhase === 2 && hpRatio <= 0.33) {
          enemy.architectPhase = 3;
          this.showCombatCallout('CONVERGENCE PHASE 3 — Ash Echoes Awaken!', 'crimson');
          this.spawnEnemy(
            { id: `echo_flame_${Date.now()}`, kind: 'flame_skeleton', archetype: 'swarmer', x: enemy.rig.root.position.x + 4, z: enemy.rig.root.position.z + 4, hp: 165, damage: 22, speed: 4.1, aggroRange: 18, attackRange: 2.4 },
            false,
          );
          this.spawnEnemy(
            { id: `echo_void_${Date.now()}`, kind: 'void_knight', archetype: 'shield_guard', x: enemy.rig.root.position.x - 4, z: enemy.rig.root.position.z - 4, hp: 190, damage: 24, speed: 3.4, aggroRange: 18, attackRange: 2.5 },
            false,
          );
        }
      }
    }

    this.spawnSparks(
      enemy.rig.root.position.x,
      enemy.spec.isBoss ? 2.2 : 1.2,
      enemy.rig.root.position.z,
      isHeavy ? 0xffb84d : this.progress.weapon === 'moonlit_blade' ? 0x22e6ff : 0xff7b29,
      isHeavy ? 14 : 9,
    );

    if (enemy.hp <= 0) {
      enemy.alive = false;
      enemy.deathTimer = 0.001;
      enemy.telegraphTimer = 0;
      enemy.telegraphAction = 'none';
      if (enemy.rig.telegraphRing) enemy.rig.telegraphRing.visible = false;
      if (enemy.rig.buffRing) enemy.rig.buffRing.visible = false;

      // Grounded dark-fantasy death foley, creature vocalization & parting spoken line
      this.audio.playEnemyDeath(Boolean(enemy.spec.isBoss || enemy.spec.isMiniBoss));
      this.audio.playCombatVocal(enemy.spec.isBoss || enemy.spec.isMiniBoss ? 'boss_roar' : 'enemy_death');
      if (enemy.spec.isBoss || enemy.spec.isMiniBoss) {
        const bank = BOSS_COMBAT_LINES[enemy.spec.kind];
        if (bank) {
          this.voiceDirector.speakMidCombatLine(
            enemy.spec.bossName ?? 'Ancient Guardian',
            bank.defeat,
            bank.profile,
            bank.accent,
            `boss_defeat_${enemy.spec.kind}`,
            15000,
            true,
          );
        }
      } else if (this.companion && Math.random() < 0.38) {
        this.voiceDirector.speakMidCombatLine(
          'Lantern-Keeper Lyra',
          this.voiceDirector.pickRandom(LYRA_BANTER.victory),
          'lyra',
          'cyan',
          'lyra_victory',
          14000,
        );
      }
      this.spawnSparks(
        enemy.rig.root.position.x,
        enemy.spec.isBoss ? 2.4 : 1.15,
        enemy.rig.root.position.z,
        enemy.spec.isBoss ? 0x6ef2ff : 0xff6e3b,
        enemy.spec.isBoss ? 24 : 12,
      );
      const stats = computePlayerStats(this.progress);
      const baseShards = enemy.spec.isBoss ? 150 : enemy.spec.isMiniBoss ? 95 : 22;
      this.progress.moonShards += Math.round(baseShards * stats.shardMultiplier);

      // Gravekeeper's Bone Bell / Siphon trinket passives
      if (stats.killHealHp > 0) {
        this.hp = Math.min(this.maxHp, this.hp + stats.killHealHp);
      }
      if (stats.killHealMana > 0) {
        this.mana = Math.min(this.maxMana, this.mana + stats.killHealMana);
      }

      // Boss / Mini-Boss Trinket Drop
      if (enemy.spec.trinketDropId) {
        const newlyGranted = this.grantTrinket(enemy.spec.trinketDropId);
        const tItem = getTrinketById(enemy.spec.trinketDropId);
        if (newlyGranted && tItem) {
          this.showToast(`Celestial Relic Dropped: ${tItem.name}!`, 'cyan');
        }
      }

      // Celestial Mini-Boss Unique Weapon/Gear Drop
      if (enemy.spec.gearDropId) {
        if (!this.progress.ownedGear.includes(enemy.spec.gearDropId)) {
          this.progress.ownedGear.push(enemy.spec.gearDropId);
          saveProgress(this.progress);
          const gItem = getGearById(enemy.spec.gearDropId);
          if (gItem) {
            this.showToast(`Celestial Armament Claimed: ${gItem.name}!`, 'amber');
          }
        }
      }

      // Mini-Boss Guaranteed Rare Crafting Material Drops
      if (enemy.spec.rareOreDrop) {
        const gainedParts: string[] = [];
        for (const [oreKey, qty] of Object.entries(enemy.spec.rareOreDrop)) {
          if (qty && qty > 0) {
            const k = oreKey as OreType;
            this.progress.ores[k] += qty;
            gainedParts.push(`+${qty} ${ORE_LABELS[k]}`);
          }
        }
        if (gainedParts.length > 0 && !enemy.spec.trinketDropId) {
          this.showToast(`${enemy.spec.bossName ?? 'Mini-Boss'} dropped ${gainedParts.join(', ')}!`, 'amber');
        }
      }

      if (enemy.spec.id === 'high_troll_1' && !this.progress.discoveredLore.includes('high_troll_defeated')) {
        this.progress.discoveredLore.push('high_troll_defeated');
        this.showToast('Highland Troll Chieftain defeated! Return to Steward Vaelen.', 'amber');
      }

      if (!enemy.spec.rareOreDrop) {
        if (enemy.spec.kind === 'river_troll') {
          this.progress.ores.moonstone += 1;
          this.showToast('River Troll dropped +1 Moonstone!', 'cyan');
        } else if (enemy.spec.kind === 'mountain_troll') {
          this.progress.ores.ember_ore += 1;
          this.progress.ores.ancient_iron += 1;
          this.showToast('Mountain Troll dropped +1 Ember Ore & +1 Ancient Iron!', 'amber');
        } else if (enemy.spec.kind === 'celestial_guardian') {
          this.progress.ores.void_crystal += 1;
          this.showToast('Corrupted Celestial Guardian dropped +1 Void Crystal!', 'cyan');
        }
      }

      if (enemy.spec.kind === 'hollow_stag') {
        this.progress.defeatedHollowStag = true;
        this.progress.weapon = 'moonlit_blade';
        if (!this.progress.ownedGear.includes('moonlit_blade_gear')) {
          this.progress.ownedGear.push('moonlit_blade_gear');
          this.progress.equippedGear.main_weapon = 'moonlit_blade_gear';
        }
        this.updateWandererBladeVisual();
        this.audio.playChime([392, 493.88, 587.33, 783.99]);
        this.showToast('Acquired the Moonlit Blade & Antler of the Hollow Stag!', 'cyan');
      } else if (enemy.spec.kind === 'gravekeeper') {
        this.progress.defeatedGravekeeper = true;
        this.audio.playChime([329.63, 440, 523.25, 659.25, 783.99]);
        this.showToast('The Gravekeeper defeated! Cross the Mistveil Stone Bridge east toward the Highlands.', 'cyan');
      } else if (enemy.spec.kind === 'faceless_king') {
        this.progress.defeatedFacelessKing = true;
        this.progress.hasRoyalMemoryFragment = true;
        this.progress.ores.void_crystal += 1;
        this.audio.playChime([293.66, 392, 493.88, 659.25, 783.99]);
        this.showToast('The King Without a Face defeated! Act III Astral Portal unsealed.', 'cyan');
      } else if (enemy.spec.kind === 'mirror_wanderer') {
        this.progress.defeatedMirrorWanderer = true;
        this.progress.hasCelestialKey = true;
        this.audio.playChime([293.66, 392, 493.88, 587.33, 783.99, 987.77]);
        this.spawnSparks(enemy.rig.root.position.x, 2.0, enemy.rig.root.position.z, 0x52eeff, 28);
        this.showToast('The Mirror Wanderer defeated! Acquired the Celestial Key.', 'cyan');
      } else if (enemy.spec.kind === 'hollow_moon') {
        this.progress.defeatedHollowMoon = true;
        this.progress.hasLunarHeart = true;
        this.autoSlotSpell('lunar_heart');
        this.grantTrinket('trinket_first_dream_eye');
        this.audio.playLunarHeart();
        this.spawnSparks(enemy.rig.root.position.x, 3.2, enemy.rig.root.position.z, 0x7ef2ff, 34);
        this.dialogue = {
          speaker: 'Lunar Heart Claimed — The Moon’s Confession',
          accent: 'cyan',
          lines: [
            'The weeping cracks across the giant silver face soften into stillness. A pulsing silver crystal—the Lunar Heart—settles beside your pendant.',
            '“Forgive me, apprentice... I drew the nightmare into my own dream to shield Gridd from The Hollow Gaze, until it devoured even my name.”',
            'Unlocked Spell Relic: Lunar Heart (14s CD) & Celestial Trinket: Eye of the First Dream!',
          ],
        };
        this.showToast('The Hollow Moon freed! Claimed the Lunar Heart.', 'cyan');
      } else if (enemy.spec.kind === 'hollow_sun') {
        this.progress.defeatedHollowSun = true;
        this.progress.hasSolarHeart = true;
        this.autoSlotSpell('solar_heart');
        this.grantTrinket('trinket_first_dream_eye');
        this.audio.playSolarHeart();
        this.spawnSparks(enemy.rig.root.position.x, 3.4, enemy.rig.root.position.z, 0xffb338, 34);
        this.dialogue = {
          speaker: 'Solar Heart Claimed — The Sun’s Confession',
          accent: 'amber',
          lines: [
            'The runaway golden furnace cools to warm dawn light. A radiant ember core—the Solar Heart—orbits your hand.',
            '“I tried to incinerate the parasite by burning all of Gridd to cinder... yet fire alone cannot kill a wound born of memory.”',
            'Unlocked Spell Relic: Solar Heart (14s CD)!',
          ],
        };
        this.showToast('The Hollow Sun stilled! Claimed the Solar Heart.', 'amber');
      } else if (enemy.spec.kind === 'hollow_gaze') {
        this.progress.defeatedHollowGaze = true;
        this.progress.postGamePortalsUnlocked = true;
        this.grantTrinket('trinket_first_dream_eye');
        this.hollowGazePhase = 0;
        for (const other of this.enemies) {
          if (other.alive) {
            other.alive = false;
            this.scene.remove(other.rig.root);
          }
        }
        if (this.currentRegion?.gazeFractureChasm) this.currentRegion.gazeFractureChasm.visible = false;
        if (this.currentRegion?.gazeStitchedBridge) this.currentRegion.gazeStitchedBridge.visible = false;
        this.scene.background = new THREE.Color(0x141d3d);
        this.scene.fog = new THREE.FogExp2(0x1d2b54, 0.012);
        this.audio.playLunarHeart();
        this.audio.playChime([293.66, 369.99, 440, 587.33, 739.99, 880]);
        this.spawnSparks(enemy.rig.root.position.x, 4.0, enemy.rig.root.position.z, 0x7ef2ff, 40);
        this.dialogue = {
          speaker: 'The Last Dream — Finale Complete',
          accent: 'cyan',
          lines: [
            'As the Lunar Heart and Solar Heart converge within your spellcraft, the colossal Eye blinks shut for the final time and dissolves into quiet dawn.',
            'All 4 Acts complete! The Post-Game Portal Travel Network is now unlocked in your Settings drawer. Choose Gridd’s Ending now.',
          ],
        };
        this.endingModalOpen = true;
        this.showToast('All 4 Acts Complete! Portal Travel Network Unlocked!', 'cyan');
      } else if (enemy.spec.kind === 'frost_golem') {
        this.progress.defeatedFrostGolem = true;
        if (this.currentRegion?.tombSealingPillars) {
          this.currentRegion.tombSealingPillars.visible = false;
        }
        const ped = this.currentRegion?.interactables.find((i) => i.id === 'heart_of_winter_pedestal');
        if (ped) ped.actionHint = 'Claim Heart of Winter';
        this.unlockAchievement('frost_golem_slayer');
        this.audio.playFrostShatter();
        this.spawnSparks(enemy.rig.root.position.x, enemy.rig.root.position.y + 2.2, enemy.rig.root.position.z, 0x7ef2ff, 34);
        this.showToast('The Frost Golem shattered! Claim the Heart of Winter!', 'cyan');
      } else if (enemy.spec.kind === 'lava_queen') {
        this.progress.defeatedLavaQueen = true;
        if (this.currentRegion?.lavaQueenAuraShield) {
          this.currentRegion.lavaQueenAuraShield.visible = false;
        }
        this.unlockAchievement('lava_queen_vanquished');
        this.audio.playChime([392, 493.88, 659.25, 880]);
        this.spawnSparks(enemy.rig.root.position.x, enemy.rig.root.position.y + 2.0, enemy.rig.root.position.z, 0xff7824, 34);
        this.showToast('The Lava Queen vanquished! Northern Moonlit Realms open!', 'amber');
      } else if (enemy.spec.kind === 'crypt_warden') {
        this.progress.defeatedCryptWarden = true;
        if (!this.progress.ownedGear.includes('soul_dagger_gear')) {
          this.progress.ownedGear.push('soul_dagger_gear');
        }
        this.progress.equippedGear.main_weapon = 'soul_dagger_gear';
        this.updateWandererBladeVisual();
        this.unlockAchievement('crypt_warden_slayer');
        this.audio.playChime([329.63, 440, 587.33, 880]);
        this.showToast('Crypt Warden defeated! Equipped Soul Dagger!', 'cyan');
      } else if (enemy.spec.kind === 'cinder_colossus') {
        this.progress.defeatedCinderColossus = true;
        if (this.currentRegion?.frontierOutput?.cinderCoreShield) {
          this.currentRegion.frontierOutput.cinderCoreShield.visible = false;
        }
        if (!this.progress.ownedGear.includes('magma_mage_blade_gear')) {
          this.progress.ownedGear.push('magma_mage_blade_gear');
        }
        this.progress.equippedGear.main_weapon = 'magma_mage_blade_gear';
        this.updateWandererBladeVisual();
        this.unlockAchievement('cinder_colossus_slayer');
        this.audio.playChime([392, 493.88, 659.25, 880]);
        this.showToast('Cinder Colossus shattered! Equipped Magma Mage Blade!', 'amber');
      } else if (enemy.spec.kind === 'astral_sentinel') {
        this.progress.defeatedAstralSentinel = true;
        if (this.currentRegion?.frontierOutput?.astralBarrierShield) {
          this.currentRegion.frontierOutput.astralBarrierShield.visible = false;
        }
        if (!this.progress.ownedGear.includes('celestial_blade_gear')) {
          this.progress.ownedGear.push('celestial_blade_gear');
        }
        this.progress.equippedGear.main_weapon = 'celestial_blade_gear';
        this.updateWandererBladeVisual();
        this.unlockAchievement('astral_sentinel_slayer');
        this.audio.playChime([392, 523.25, 659.25, 1046.5]);
        this.showToast('Astral Sentinel vanquished! Equipped Celestial Blade!', 'cyan');
      } else if (enemy.spec.kind === 'architect_of_fractures') {
        this.progress.defeatedArchitectOfFractures = true;
        const altar = this.currentRegion?.interactables.find((i) => i.id === 'altar_peace_bringer');
        if (altar) altar.actionHint = 'Claim Peace Bringer';
        const ring = this.currentRegion?.frontierOutput?.peaceBringerSealRing;
        if (ring) {
          (ring.material as THREE.MeshBasicMaterial).color.setHex(0x62f2ff);
          (ring.material as THREE.MeshBasicMaterial).opacity = 0.5;
        }
        this.audio.playChime([293.66, 369.99, 440, 587.33, 739.99, 880]);
        this.showToast('The Final Convergence is won! Claim Peace Bringer at the Altar!', 'cyan');
      }

      if (enemy.fromNightOfAsh && this.activeNightOfAsh) {
        this.activeNightOfAsh.remainingEnemies = Math.max(0, this.activeNightOfAsh.remainingEnemies - 1);
        if (this.activeNightOfAsh.remainingEnemies === 0) {
          this.completeNightOfAsh();
        }
      }

      saveProgress(this.progress);
      this.emitHud();
    }
  }

  private completeNightOfAsh(): void {
    const reward = this.activeNightOfAsh?.trustReward ?? 25;
    this.progress.villagerTrust = Math.min(100, this.progress.villagerTrust + reward);
    this.progress.villageTrust.hollowbrook = Math.min(100, this.progress.villageTrust.hollowbrook + reward);
    this.progress.villageTrust.mistveil_landing = Math.min(100, this.progress.villageTrust.mistveil_landing + Math.round(reward * 0.5));
    this.progress.villageTrust.thornwatch_outpost = Math.min(100, this.progress.villageTrust.thornwatch_outpost + Math.round(reward * 0.5));
    this.progress.completedAshNights += 1;
    this.progress.potions += 1;
    this.hp = this.maxHp;

    const grantedSignet = this.grantTrinket('trinket_ashward_signet');
    if (!this.progress.completedQuests.includes('quest_night_of_ash')) {
      this.progress.completedQuests.push('quest_night_of_ash');
    }
    this.progress.activeQuests = this.progress.activeQuests.filter((q) => q !== 'quest_night_of_ash');
    saveProgress(this.progress);

    this.activeNightOfAsh = null;
    this.applyAtmosphereTint();
    this.audio.setRegionTone('hollowbrook_village', false);
    this.audio.playChime([392, 493.88, 659.25]);
    const tier = getTrustTier(this.progress.villagerTrust);
    this.showToast(
      grantedSignet
        ? `Village Threat repelled! Earned Reeve's Ashward Signet Trinket!`
        : `Village Threat repelled! Trust ${this.progress.villagerTrust}% (${tier.name})`,
      'amber',
    );
  }

  private damagePlayer(rawAmount: number, attacker?: ActiveEnemy, heavyUnblockable = false): void {
    if (this.playerDead) return;

    // Perfect Dodge detection during active Quick-Step i-frames!
    if (this.invulnTimer > 0) {
      if (this.dodgeTimer > 0) {
        this.dodgeTimer = 0;
        this.stamina = Math.min(this.maxStamina, this.stamina + 14);
        this.mana = Math.min(this.maxMana, this.mana + 10);
        this.audio.playChime([523.25, 783.99]);
        this.spawnSparks(this.wanderer.root.position.x, 1.15, this.wanderer.root.position.z, 0x6ef2ff, 14);
        this.showCombatCallout('PERFECT DODGE!', 'cyan');
        this.emitHud();
      }
      return;
    }

    // Perfect Parry Window: deflects incoming melee (and non-unblockable hits) & opens Parry-Riposte!
    if (this.isGuarding && this.parryWindowTimer > 0 && !heavyUnblockable) {
      this.parryWindowTimer = 0;
      this.parryRecoilTimer = 0.34;
      this.riposteWindowTimer = 1.45; // Next attack triggers devastating Parry-Riposte!
      this.invulnTimer = 0.45;
      this.mana = Math.min(this.maxMana, this.mana + 20);
      this.stamina = Math.min(this.maxStamina, this.stamina + 16);
      this.hitStopTimer = 0.085;
      this.audio.playParryClang();
      this.audio.playCombatVocal('parry_kiai');
      this.spawnSparks(this.wanderer.root.position.x, 1.35, this.wanderer.root.position.z, 0xffe478, 22);
      if (attacker && attacker.alive) {
        attacker.guardRaised = false;
        attacker.guardBrokenTimer = 2.8;
        attacker.staggerTimer = attacker.spec.isBoss ? 1.5 : 2.4;
        attacker.telegraphTimer = 0;
        attacker.telegraphAction = 'none';
        const dx = attacker.rig.root.position.x - this.wanderer.root.position.x;
        const dz = attacker.rig.root.position.z - this.wanderer.root.position.z;
        const len = Math.max(0.1, Math.hypot(dx, dz));
        attacker.vx += (dx / len) * 7.5;
        attacker.vz += (dz / len) * 7.5;
      }
      if (this.companion) {
        this.voiceDirector.speakMidCombatLine(
          'Lantern-Keeper Lyra',
          this.voiceDirector.pickRandom(LYRA_BANTER.parryPraise),
          'lyra',
          'cyan',
          'lyra_parry',
          11000,
        );
      }
      this.showCombatCallout('PERFECT PARRY! · TAP ATTACK TO RIPOSTE', 'cyan');
      this.emitHud();
      return;
    }

    // Active Guard Stance: mitigates 72% incoming damage at stamina cost
    let guardFactor = 1.0;
    if (this.isGuarding && this.stamina >= 12) {
      const stamCost = heavyUnblockable ? 28 : 14;
      this.stamina = Math.max(0, this.stamina - stamCost);
      guardFactor = heavyUnblockable ? 0.55 : 0.28;
      this.parryRecoilTimer = 0.22;
      this.audio.playShieldClang();
      this.spawnSparks(this.wanderer.root.position.x, 1.25, this.wanderer.root.position.z, 0x62f0ff, 10);
      if (this.stamina <= 0) {
        this.isGuarding = false;
        this.showCombatCallout('GUARD BROKEN!', 'crimson');
      } else {
        this.showCombatCallout('GUARDED', 'cyan');
      }
    }

    const stats = computePlayerStats(this.progress);
    const durabilityFactor = this.progress.armorDurability > 15 ? 1 : 0.4;
    const armorReduction = stats.damageReduction * durabilityFactor;
    const frostReduction = this.frostVeilTimer > 0 ? 0.6 : 0;
    const finalDmg = Math.max(
      1,
      Math.round(rawAmount * guardFactor * (1 - armorReduction) * (1 - frostReduction)),
    );

    this.hp = Math.max(0, this.hp - finalDmg);
    this.progress.armorDurability = Math.max(0, this.progress.armorDurability - (guardFactor < 1 ? 1 : 3));
    this.invulnTimer = guardFactor < 1 ? 0.35 : 0.65;
    saveProgress(this.progress);

    // Ashen King's Armor ember thorn recoil
    if (stats.thornDamage > 0) {
      for (const e of this.enemies) {
        if (!e.alive) continue;
        const d = Math.hypot(
          e.rig.root.position.x - this.wanderer.root.position.x,
          e.rig.root.position.z - this.wanderer.root.position.z,
        );
        if (d < 4.5) {
          this.damageEnemy(e, stats.thornDamage, 0, 0, { isSpell: true });
        }
      }
    }

    if (guardFactor >= 1) {
      this.playerFlinchTimer = 0.28;
      this.audio.playHit(true, false);
      this.audio.playCombatVocal('hurt');
    }
    this.spawnSparks(
      this.wanderer.root.position.x,
      1.1,
      this.wanderer.root.position.z,
      this.frostVeilTimer > 0 ? 0x62f2ff : 0xe6351c,
      8,
    );
    if (this.hp > 0 && this.hp / Math.max(1, this.maxHp) < 0.35 && this.companion) {
      this.voiceDirector.speakMidCombatLine(
        'Lantern-Keeper Lyra',
        this.voiceDirector.pickRandom(LYRA_BANTER.lowHp),
        'lyra',
        'amber',
        'lyra_low_hp',
        14000,
      );
    }
    if (this.hp <= 0) {
      this.playerDead = true;
      this.playerDeathProgress = 0.001;
      this.isGuarding = false;
      this.isChargingAttack = false;
      this.audio.playPlayerDeath();
      this.showToast('You fell into the Hollow Gaze.', 'crimson');
    }
    this.emitHud();
  }

  private showToast(text: string, tone: 'cyan' | 'amber' | 'crimson'): void {
    this.toast = { text, tone, timer: 4.0 };
  }

  private findNearestInteractable(): NearbyPrompt | null {
    if (!this.currentRegion) return null;
    const px = this.wanderer.root.position.x;
    const pz = this.wanderer.root.position.z;
    let best: NearbyPrompt | null = null;
    let bestDist = Infinity;

    const consider = (item: InteractablePoint) => {
      const d = Math.hypot(item.x - px, item.z - pz);
      if (d <= item.radius && d < bestDist) {
        bestDist = d;
        best = {
          id: item.id,
          label: item.label,
          actionHint: item.actionHint,
          kind: item.kind,
        };
      }
    };

    for (const item of this.currentRegion.interactables) {
      consider(item);
    }

    const nearbyVillager = this.livingVillage.getNearbyVillagerInteractable(px, pz);
    if (nearbyVillager) {
      consider(nearbyVillager);
    }

    return best;
  }

  private computeObjective(): string {
    const act = REGION_META[this.progress.region].act;
    if (this.activeNightOfAsh) {
      return `Defend Hollowbrook (${this.activeNightOfAsh.remainingEnemies} remaining)`;
    }
    if (act === 5) {
      if (!this.progress.hasMistRod) {
        return `Sunken Mist Grove: Collect Echoing Spores (${this.progress.echoingSporesCollected.length}/3) for the Hermit of the Hollow`;
      }
      if (!this.progress.defeatedCryptWarden) {
        return 'Whispering Crypts (34 km): Defeat the Crypt Warden for the Soul Dagger';
      }
      if (!this.progress.defeatedCinderColossus) {
        return 'Obsidian Caldera (56 km): Cool & shatter the Cinder Colossus with Ice Staff';
      }
      if (!this.progress.defeatedAstralSentinel) {
        return 'Astral Spire (78 km): Break the Astral Sentinel’s barrier for Celestial Blade';
      }
      if (!this.progress.hasPeaceBringer) {
        return 'Temple of the First Dream (100 km): Defeat the Architect of Fractures & claim Peace Bringer';
      }
      return `Peace Bringer Claimed · Mend Dimensional Tears (${this.progress.mendedDimensionalTears.length}/2)`;
    }
    if (act === 4) {
      if (!this.progress.hasLunarHeart) {
        return "Enter The Moon's Kingdom (west) and defeat The Hollow Moon for the Lunar Heart";
      }
      if (!this.progress.hasSolarHeart) {
        return 'Enter The Sunken Heaven (east) and defeat The Hollow Sun for the Solar Heart';
      }
      if (!this.progress.eyeBeyondOpened) {
        return 'Combine the Lunar Heart & Solar Heart at the Celestial Heart Altar in The Ashen Horizon';
      }
      if (!this.progress.defeatedHollowGaze) {
        return 'Enter The Eye Beyond and defeat all 3 phases of The Hollow Gaze';
      }
      return 'Act IV Complete — Gridd awakens from The Last Dream';
    }
    if (act === 3) {
      if (!this.progress.hasStarfall || !this.progress.hasGravityThread) {
        return 'Speak with The Starless One in Astral Grasslands to learn Starfall (1) & Gravity Thread (2)';
      }
      if (!this.progress.observatoryVaultOpened) {
        return 'Align both Celestial Prisms in The Forgotten Observatory using Gravity Thread (2)';
      }
      if (!this.progress.hasRiftStep || !this.progress.hasRealityStitch) {
        return 'Seek The Broken Twin in Dimension B (Forgotten Village) for Rift Step (3) & Reality Stitch (4)';
      }
      if (this.progress.collectedMemories.length < 3) {
        return `Absorb Hidden Memory Echoes in Dimension B (${this.progress.collectedMemories.length}/3 found)`;
      }
      if (!this.progress.defeatedMirrorWanderer) {
        return 'Stitch the Endless Cathedral nave (4) and defeat The Mirror Wanderer for the Celestial Key';
      }
      return 'Act III Complete — Celestial Key recovered & identity revealed';
    }
    if (act === 2) {
      if (!this.progress.riverCausewayRaised) {
        return 'Ring the Ancient Mist Tide Bell on the bridge to reach The River Seer’s Island';
      }
      if (!this.progress.hasFrostVeil) {
        return 'Learn Frost Veil from The River Seer on her Mistveil Island';
      }
      if (!this.progress.defeatedFacelessKing) {
        return 'Ascend to the Castle of Hollow Kings and defeat The King Without a Face';
      }
      return 'Act II Complete — Enter Act III: The Astral Grasslands';
    }
    if (!this.progress.hasEmberSpark) {
      return 'Seek the Blue Hermit in the eastern Watchtower to learn Ember Spark';
    }
    if (!this.progress.defeatedGravekeeper) {
      return 'Ignite both Catacomb Braziers with Ember Spark and defeat The Gravekeeper';
    }
    return 'Act I Complete — Cross into Act II or Act III';
  }

  private computeQuestWaypoint(): HudSnapshot['questWaypoint'] {
    const px = this.wanderer.root.position.x;
    const pz = this.wanderer.root.position.z;
    const act = REGION_META[this.progress.region].act;

    let targetRegion: RegionId = 'hermit_watchtower';
    let label = "Blue Hermit's Watchtower";

    if (this.customWaypointRegion) {
      targetRegion = this.customWaypointRegion;
      label = REGION_META[targetRegion].title;
    } else if (this.activeNightOfAsh) {
      targetRegion = 'hollowbrook_village';
      label = 'Hollowbrook Siege';
    } else if (act === 5) {
      if (!this.progress.hasMistRod) {
        targetRegion = 'sunken_mist_grove';
        label = 'Sunken Mist Grove';
      } else if (!this.progress.defeatedCryptWarden) {
        targetRegion = 'whispering_crypts';
        label = 'Whispering Crypts';
      } else if (!this.progress.defeatedCinderColossus) {
        targetRegion = 'obsidian_caldera';
        label = 'Obsidian Caldera';
      } else if (!this.progress.defeatedAstralSentinel) {
        targetRegion = 'astral_spire';
        label = 'Astral Spire';
      } else {
        targetRegion = 'temple_first_dream';
        label = 'Temple of the First Dream';
      }
    } else if (act === 4) {
      if (!this.progress.hasLunarHeart) {
        targetRegion = 'moons_kingdom';
        label = "The Moon's Kingdom";
      } else if (!this.progress.hasSolarHeart) {
        targetRegion = 'sunken_heaven';
        label = 'The Sunken Heaven';
      } else if (!this.progress.eyeBeyondOpened) {
        targetRegion = 'ashen_horizon';
        label = 'Celestial Heart Altar';
      } else if (!this.progress.defeatedHollowGaze) {
        targetRegion = 'the_eye_beyond';
        label = 'The Eye Beyond';
      } else {
        targetRegion = 'sunken_mist_grove';
        label = 'Sunken Mist Grove (100 km Frontier)';
      }
    } else if (act === 3) {
      if (!this.progress.hasStarfall || !this.progress.hasGravityThread) {
        targetRegion = 'astral_grasslands';
        label = 'The Starless One';
      } else if (!this.progress.observatoryVaultOpened) {
        targetRegion = 'forgotten_observatory';
        label = 'Forgotten Observatory';
      } else if (!this.progress.hasRiftStep || !this.progress.hasRealityStitch || this.progress.collectedMemories.length < 3) {
        targetRegion = 'dim_forgotten_village';
        label = 'Forgotten Village';
      } else if (!this.progress.defeatedMirrorWanderer) {
        targetRegion = 'dim_endless_cathedral';
        label = 'Endless Cathedral';
      } else {
        targetRegion = 'moons_kingdom';
        label = "The Moon's Kingdom";
      }
    } else if (act === 2) {
      if (!this.progress.riverCausewayRaised || !this.progress.hasFrostVeil) {
        targetRegion = 'mistveil_rivers';
        label = 'Mistveil Rivers';
      } else if (!this.progress.defeatedFacelessKing) {
        targetRegion = 'castle_hollow_kings';
        label = 'Castle of Hollow Kings';
      } else {
        targetRegion = 'astral_grasslands';
        label = 'Astral Grasslands';
      }
    } else if (!this.progress.hasEmberSpark) {
      targetRegion = 'hermit_watchtower';
      label = "Blue Hermit's Watchtower";
    } else if (!this.progress.defeatedGravekeeper) {
      targetRegion = 'rootbound_catacombs';
      label = 'Rootbound Catacombs';
    } else {
      targetRegion = 'mistveil_rivers';
      label = 'Mistveil Rivers';
    }

    const anchor = getRegionAnchor(targetRegion);
    const dx = anchor.x - px;
    const dz = anchor.z - pz;
    const dist = Math.hypot(dx, dz);
    const bearingDeg = ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
    return {
      label,
      region: targetRegion,
      x: anchor.x,
      z: anchor.z,
      distanceUnits: Math.round(dist),
      bearingDeg,
      arrived: dist < 24,
    };
  }

  private emitHud(): void {
    const region = this.progress.region;
    const meta = REGION_META[region];
    let boss: BossStatus | null = null;

    for (const e of this.enemies) {
      if (e.alive && (e.spec.isBoss || e.spec.isMiniBoss)) {
        const dist = Math.hypot(
          e.rig.root.position.x - this.wanderer.root.position.x,
          e.rig.root.position.z - this.wanderer.root.position.z,
        );
        const showDist = e.spec.isBoss ? 30 : 21;
        if (dist < showDist && (!boss || e.spec.isBoss)) {
          let phase: 1 | 2 | 3 | undefined;
          let phaseTitle: string | undefined;
          if (e.spec.kind === 'hollow_gaze') {
            phase = this.hollowGazePhase || 1;
            phaseTitle =
              phase === 1
                ? 'Phase I · The Forgotten (Memory Illusions)'
                : phase === 2
                  ? 'Phase II · The Unmaking (Stitch 4 / Rift Step 3)'
                  : 'Phase III · The Last Dream (Collapsing Celestial Core)';
          } else if (e.spec.isMiniBoss) {
            phaseTitle =
              e.guardBrokenTimer > 0 || e.staggerTimer > 0
                ? 'GUARD BROKEN — Riposte Opportunity!'
                : e.archetype === 'shield_guard' && e.guardRaised
                  ? 'Shield Guard Active — Use Heavy Attack or Spells'
                  : 'Chokepoint Warband Leader';
          }
          const theme: 'default' | 'frost' | 'fire' =
            e.spec.kind === 'frost_golem'
              ? 'frost'
              : e.spec.kind === 'lava_queen' || e.spec.kind === 'magma_golem' || e.spec.kind === 'cinder_colossus'
                ? 'fire'
                : 'default';
          if (e.spec.kind === 'frost_golem') {
            phaseTitle = e.purgeActive
              ? 'PURGE SURGE — Frost Minions Rising!'
              : e.dormant
                ? 'Slumbering Guardian'
                : 'Glacial Titan of the Frozen Tomb';
          } else if (e.spec.kind === 'lava_queen') {
            phaseTitle = e.lavaQueenShield
              ? 'MOLTEN WARD ACTIVE — Shatter with Ice Staff!'
              : 'Molten Ward Shattered — Strike Now!';
          } else if (e.spec.kind === 'crypt_warden') {
            phaseTitle = 'Shadow-Step Stalker of the Whispering Crypts';
          } else if (e.spec.kind === 'cinder_colossus') {
            phase = e.moltenCoreShield ? 2 : 1;
            phaseTitle = e.moltenCoreShield
              ? 'MOLTEN CORE SHIELD — Cool with Ice Staff of Winter!'
              : 'Obsidian Core Exposed — Press the Assault!';
          } else if (e.spec.kind === 'astral_sentinel') {
            phaseTitle = e.astralBarrier
              ? 'CELESTIAL BARRIER — Break with Parry, Heavy or Spell!'
              : 'Barrier Shattered — Watch for Starlight Waves!';
          } else if (e.spec.kind === 'architect_of_fractures') {
            phase = e.architectPhase ?? 1;
            phaseTitle =
              phase === 1
                ? 'Phase I · Fracture Herald'
                : phase === 2
                  ? 'Phase II · Elemental Echoes Summoned!'
                  : 'Phase III · Final Convergence!';
          }
          boss = {
            name: e.spec.bossName ?? 'Ancient Guardian',
            subtitle: e.spec.bossSubtitle ?? '',
            hp: Math.max(0, Math.ceil(e.hp)),
            maxHp: e.maxHp,
            accent:
              e.spec.kind === 'hollow_sun' ||
              e.spec.isMiniBoss ||
              e.spec.kind === 'lava_queen' ||
              e.spec.kind === 'cinder_colossus'
                ? 'amber'
                : e.spec.kind === 'hollow_stag' ||
                    e.spec.kind === 'mirror_wanderer' ||
                    e.spec.kind === 'hollow_gaze'
                  ? 'crimson'
                  : e.spec.kind === 'faceless_king' ||
                      e.spec.kind === 'hollow_moon' ||
                      e.spec.kind === 'frost_golem'
                    ? 'cyan'
                    : 'violet',
            lastMirroredSpell:
              e.spec.kind === 'mirror_wanderer' && this.mirrorLastSpellLabel
                ? this.mirrorLastSpellLabel
                : undefined,
            phase,
            phaseTitle,
            theme,
            energy: e.spec.kind === 'frost_golem' ? Math.round(e.purgeProgress ?? 0) : undefined,
            maxEnergy: e.spec.kind === 'frost_golem' ? 100 : undefined,
            purgeActive: e.purgeActive,
            shieldActive: Boolean(e.lavaQueenShield || e.moltenCoreShield || e.astralBarrier),
          };
        }
      }
    }

    const braziers = this.currentRegion?.braziers ?? [];
    const braziersLit = braziers.filter((b) => b.lit).length;
    const anchors = this.currentRegion?.gravityAnchors ?? [];
    const anchorsAligned = anchors.filter((a) => a.aligned).length;
    const survivorCount =
      this.progress.villagerTrust >= 70
        ? 4
        : this.progress.villagerTrust >= 50
          ? 2
          : this.progress.villagerTrust >= 35
            ? 1
            : 0;

    const stats = computePlayerStats(this.progress);
    const trustTier = getTrustTier(this.progress.villagerTrust);
    const unlockedSpells = getUnlockedSpells(this.progress);
    const spellCooldowns: Record<SpellId, number> = {
      ember_spark: 0, // Rapid-cast (no cooldown!)
      frost_veil: Number(this.frostCooldown.toFixed(1)),
      gravity_thread: 0, // Rapid-cast (no cooldown!)
      starfall: Number(this.starfallCooldown.toFixed(1)),
      rift_step: Number(this.riftCooldown.toFixed(1)),
      reality_stitch: Number(this.stitchCooldown.toFixed(1)),
      shadow_veil: Number(this.shadowVeilCooldown.toFixed(1)),
      lunar_heart: Number(this.lunarHeartCooldown.toFixed(1)),
      solar_heart: Number(this.solarHeartCooldown.toFixed(1)),
    };

    // Automatically speak newly opened NPC / Villager / Door / Lore dialogue & sync soundtrack ducking!
    if (this.dialogue) {
      const dKey = `${this.dialogue.speaker}::${this.dialogue.lines[0] ?? ''}`;
      if (dKey !== this.lastSpokenDialogueKey) {
        this.lastSpokenDialogueKey = dKey;
        this.voiceDirector.speakDialogue(this.dialogue.speaker, this.dialogue.lines);
      }
    } else if (this.lastSpokenDialogueKey) {
      this.lastSpokenDialogueKey = '';
    }
    this.audio.setDialogueDucked(Boolean(this.dialogue || this.cutscene));
    this.audio.setBossMusic(Boolean(boss));

    const liveSub = this.voiceDirector.getBattleSubtitle();
    const perfMem = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
    const perfTelemetry: PerformanceTelemetry = {
      fps: this.currentFps,
      resolvedTier: this.resolvedTier,
      renderScale: this.currentRenderScale,
      dynamicScale: this.dynamicScale,
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
      drawCalls: this.renderer.info.render.calls,
      heapMb: perfMem ? Math.round(perfMem.usedJSHeapSize / (1024 * 1024)) : null,
    };

    this.onHudUpdate({
      started: this.started,
      hasSavedGame: this.hasSavedGame,
      act: meta.act,
      region,
      regionTitle: meta.title,
      regionSubtitle: meta.subtitle,
      hp: Math.ceil(this.hp),
      maxHp: this.maxHp,
      mana: Math.ceil(this.mana),
      maxMana: this.maxMana,
      stamina: Math.ceil(this.stamina),
      maxStamina: this.maxStamina,
      weapon: this.progress.weapon,
      weaponTier: this.progress.weaponTier,
      armorTier: this.progress.armorTier,
      armorDurability: this.progress.armorDurability,
      hasEmberSpark: this.progress.hasEmberSpark,
      hasFrostVeil: this.progress.hasFrostVeil,
      hasStarfall: this.progress.hasStarfall,
      hasGravityThread: this.progress.hasGravityThread,
      hasRiftStep: this.progress.hasRiftStep,
      hasRealityStitch: this.progress.hasRealityStitch,
      hasShadowVeil: this.progress.hasShadowVeil,
      hasLunarHeart: this.progress.hasLunarHeart,
      hasSolarHeart: this.progress.hasSolarHeart,
      activeSpell: this.progress.activeSpell,
      unlockedSpells,
      spellWheelSlots: [...this.progress.spellWheelSlots] as [
        SpellId | null,
        SpellId | null,
        SpellId | null,
        SpellId | null,
      ],
      spellCooldowns,
      equippedTrinket: this.progress.equippedTrinket,
      ownedTrinkets: [...this.progress.ownedTrinkets],
      companionRecruited: this.progress.companionRecruited,
      activeQuests: [...this.progress.activeQuests],
      completedQuests: [...this.progress.completedQuests],
      brokenWallsCount: this.progress.brokenWalls.length,
      postGamePortalsUnlocked: this.progress.postGamePortalsUnlocked,
      eyeBeyondOpened: this.progress.eyeBeyondOpened,
      frostVeilActive: this.frostVeilTimer > 0,
      frostVeilTimer: Number(this.frostVeilTimer.toFixed(1)),
      realityStitchActive: this.realityStitchTimer > 0,
      realityStitchTimer: Number(this.realityStitchTimer.toFixed(1)),
      shadowVeilActive: this.shadowVeilTimer > 0,
      shadowVeilTimer: Number(this.shadowVeilTimer.toFixed(1)),
      lunarSlowActive: this.lunarSlowTimer > 0,
      solarBlindingFlash: this.solarBlindingTimer > 0,
      villagerTrust: this.progress.villagerTrust,
      villageTrust: { ...this.progress.villageTrust },
      trustTierIndex: trustTier.index,
      trustTierName: trustTier.name,
      survivorCount,
      moonShards: this.progress.moonShards,
      potions: this.progress.potions,
      ores: { ...this.progress.ores },
      equippedGear: { ...this.progress.equippedGear },
      ownedGear: [...this.progress.ownedGear],
      stats,
      metMages: [...this.progress.metMages],
      unlockedShrines: [...this.progress.unlockedShrines],
      openedChestsCount: this.progress.openedChests.length,
      weather: this.progress.weather,
      timeOfDay: this.progress.timeOfDay,
      dreamCycle: this.progress.dreamCycle,
      chosenEnding: this.progress.chosenEnding,
      defeatedHollowStag: this.progress.defeatedHollowStag,
      defeatedGravekeeper: this.progress.defeatedGravekeeper,
      defeatedFacelessKing: this.progress.defeatedFacelessKing,
      defeatedMirrorWanderer: this.progress.defeatedMirrorWanderer,
      defeatedHollowMoon: this.progress.defeatedHollowMoon,
      defeatedHollowSun: this.progress.defeatedHollowSun,
      defeatedHollowGaze: this.progress.defeatedHollowGaze,
      hasRoyalMemoryFragment: this.progress.hasRoyalMemoryFragment,
      hasCelestialKey: this.progress.hasCelestialKey,
      catacombGateOpen: this.currentRegion?.catacombGateOpen ?? false,
      riverCausewayRaised: this.currentRegion?.riverCausewayRaised ?? this.progress.riverCausewayRaised,
      castleSecretOpened: this.progress.castleSecretOpened,
      observatoryVaultOpened: this.progress.observatoryVaultOpened,
      braziersLit,
      braziersTotal: braziers.length,
      anchorsAligned,
      anchorsTotal: anchors.length,
      memoriesFound: this.progress.collectedMemories.length,
      treesTurnedCount: this.treesTurnedCount,
      starsShiftedCount: this.starsShiftedCount,
      villageLoopCycle: this.villageLoopCycle,
      hollowGazePhase: this.hollowGazePhase,
      objective: this.computeObjective(),
      nearbyPrompt: this.findNearestInteractable(),
      boss,
      activeNightOfAsh: this.activeNightOfAsh ? { ...this.activeNightOfAsh } : null,
      dialogue: this.dialogue,
      cutscene: this.cutscene ? { ...this.cutscene } : null,
      transitionVeil: this.transitionVeil ? { ...this.transitionVeil } : null,
      forgeOpen: this.forgeOpen,
      endingModalOpen: this.endingModalOpen,
      toast: this.toast ? { text: this.toast.text, tone: this.toast.tone } : null,
      playerDead: this.playerDead,
      activeWeaponCategory: getActiveWeaponCategory(this.progress),
      activeWeaponName:
        getGearById(this.progress.equippedGear.main_weapon)?.name ??
        (this.progress.weapon === 'moonlit_blade' ? 'Moonlit Blade' : 'Damaged Sword'),
      comboStep: this.comboStep,
      heavyChargeRatio: this.isChargingAttack ? Math.min(1, this.attackChargeTimer / 0.55) : 0,
      isGuarding: this.isGuarding,
      isParryWindow: this.isGuarding && this.parryWindowTimer > 0,
      combatCallout: this.combatCallout ? { text: this.combatCallout.text, tone: this.combatCallout.tone } : null,
      battleSubtitle: liveSub
        ? { speaker: liveSub.speaker, text: liveSub.text, accent: liveSub.accent }
        : null,
      currentTrackTitle: this.audio.getCurrentTrackTitle(),
      act1Complete: this.progress.defeatedGravekeeper,
      act2Complete: this.progress.defeatedFacelessKing,
      act3Complete: this.progress.defeatedMirrorWanderer,
      act4Complete: this.progress.defeatedHollowGaze,
      cameraMode: this.cameraMode,
      worldCoordsLabel: formatContinentMiles(
        this.wanderer.root.position.x,
        this.wanderer.root.position.z,
      ),
      hasHeartOfWinter: this.progress.hasHeartOfWinter,
      hasIceStaff: this.progress.hasIceStaff,
      defeatedFrostGolem: this.progress.defeatedFrostGolem,
      defeatedLavaQueen: this.progress.defeatedLavaQueen,
      rescuedSlavesCount: this.progress.rescuedSlavesCount,
      achievements: [...this.progress.achievements],
      stealthAlertLevel: Math.round(this.stealthAlertLevel),
      inVolcanoStealthZone: this.inVolcanoStealthZone,
      volcanoAlarmActive: this.volcanoAlarmActive,
      cooledBraziersCount: this.progress.cooledBraziers.length,
      achievementBanner: this.achievementBanner
        ? {
            id: this.achievementBanner.id,
            title: this.achievementBanner.title,
            subtitle: this.achievementBanner.subtitle,
          }
        : null,
      graphicsSettings: { ...this.graphicsSettings },
      perfTelemetry,
      gamepadActive: this.gamepadActive,
      gamepadName: this.gamepadName,
      gamepadSettings: this.gamepadManager.getSettings(),
      isSprintToggled: this.isSprintToggled,
      isStealthCrouched: this.isStealthCrouched,
      lockedTargetName:
        this.lockedTarget && this.lockedTarget.alive
          ? this.lockedTarget.spec.bossName ?? this.lockedTarget.spec.kind.replace(/_/g, ' ')
          : null,
      acidFlash: this.acidFlashTimer > 0,
      nearAcidParkour: this.nearAcidParkour,
      playerX: this.wanderer.root.position.x,
      playerZ: this.wanderer.root.position.z,
      headingDeg: (() => {
        this.camera.getWorldDirection(_camForward);
        return ((Math.atan2(_camForward.x, -_camForward.z) * 180) / Math.PI + 360) % 360;
      })(),
      coordsCompactLabel: (() => {
        const px = this.wanderer.root.position.x;
        const pz = this.wanderer.root.position.z;
        const north = Math.max(0, Math.min(40, (280 - pz) / 14));
        if (px > 438 && pz < -110) {
          const km = Math.max(0, Math.min(100, (px - 426) / 9));
          return `${km.toFixed(1)} km · ${north.toFixed(1)}° N`;
        }
        const east = Math.max(0, Math.min(70, (px + 490) / 14));
        return `${east.toFixed(1)}° E · ${north.toFixed(1)}° N`;
      })(),
      spiritSightActive: this.spiritSightActive,
      questWaypoint: this.computeQuestWaypoint(),
    });
  }

  private handleResize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.applyResolution();
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const code = e.code;
    this.keys.add(code);

    if (!this.started) return;
    if (code === 'Space' || code === 'KeyJ') {
      e.preventDefault();
      if (!e.repeat) this.beginAttackCharge();
    } else if (code === 'KeyK') {
      if (!e.repeat) this.setGuarding(true);
    } else if (code === 'KeyF') {
      this.performEmberSpark();
    } else if (code === 'KeyG') {
      this.performFrostVeil();
    } else if (code === 'Digit1') {
      this.performStarfall();
    } else if (code === 'Digit2') {
      this.performGravityThread();
    } else if (code === 'Digit3') {
      this.performRiftStep();
    } else if (code === 'Digit4') {
      this.performRealityStitch();
    } else if (code === 'Digit5') {
      this.performLunarHeart();
    } else if (code === 'Digit6') {
      this.performSolarHeart();
    } else if (code === 'Digit7') {
      this.performShadowVeil();
    } else if (code === 'ShiftLeft' || code === 'ShiftRight') {
      this.performDodge();
    } else if (code === 'KeyZ') {
      this.performJump();
    } else if (code === 'KeyE') {
      this.performInteract();
    } else if (code === 'KeyR') {
      this.usePotion();
    } else if (code === 'KeyV') {
      this.toggleCameraMode();
    } else if (code === 'Escape' && (this.forgeOpen || this.endingModalOpen || this.cutscene)) {
      this.forgeOpen = false;
      this.endingModalOpen = false;
      this.cutscene = null;
      this.emitHud();
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
    if (e.code === 'Space' || e.code === 'KeyJ') {
      this.releaseAttackCharge();
    } else if (e.code === 'KeyK') {
      this.setGuarding(false);
    }
  }

  private handlePointerDown(e: PointerEvent): void {
    if (!this.started || this.forgeOpen) return;
    if (e.button === 2) {
      this.performEmberSpark();
      return;
    }
    this.dragging = true;
    this.cameraDragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  }

  private handlePointerMove(e: PointerEvent): void {
    if (!this.dragging || !this.started) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.rotateCameraDelta(dx, dy);
  }

  private handlePointerUp(): void {
    this.dragging = false;
    this.cameraDragging = false;
    this.cameraFreeLookHold = 0.45;
  }

  private updateSimulation(dt: number, elapsed: number): void {
    if (!this.currentRegion) return;

    // Brief tactile hit-stop freeze frame on heavy impacts & perfect parries
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      return;
    }

    this.wanderer.pendantGlow.rotation.z = Math.sin(elapsed * 1.6) * 0.14;
    this.wanderer.pendantGlow.scale.setScalar(0.96 + Math.sin(elapsed * 3.1) * 0.06);
    this.wanderer.starlessCrown.rotation.y = elapsed * 0.55;
    this.wanderer.forgeAura.rotation.y = elapsed * 2.5;

    if (this.frostVeilTimer > 0) {
      this.frostVeilTimer = Math.max(0, this.frostVeilTimer - dt);
      this.wanderer.frostShield.visible = true;
      this.wanderer.frostShield.rotation.y = elapsed * 1.8;
    } else {
      this.wanderer.frostShield.visible = false;
    }

    if (this.realityStitchTimer > 0) {
      this.realityStitchTimer = Math.max(0, this.realityStitchTimer - dt);
    }
    if (this.lunarSlowTimer > 0) {
      this.lunarSlowTimer = Math.max(0, this.lunarSlowTimer - dt);
    }
    if (this.solarBlindingTimer > 0) {
      this.solarBlindingTimer = Math.max(0, this.solarBlindingTimer - dt);
    }

    // Endless Cathedral & Eye Beyond Stitched Bridge visual feedback
    if (this.currentRegion.stitchedBridge) {
      const mat = this.currentRegion.stitchedBridge.material as THREE.MeshStandardMaterial;
      const targetOp = this.realityStitchTimer > 0 ? 0.88 : 0.14;
      mat.opacity = THREE.MathUtils.damp(mat.opacity, targetOp, 6, dt);
      mat.emissiveIntensity = this.realityStitchTimer > 0 ? 2.1 + Math.sin(elapsed * 6) * 0.35 : 0.6;
    }
    if (this.currentRegion.gazeStitchedBridge && this.currentRegion.gazeStitchedBridge.visible) {
      const mat = this.currentRegion.gazeStitchedBridge.material as THREE.MeshStandardMaterial;
      const targetOp = this.realityStitchTimer > 0 ? 0.9 : 0.16;
      mat.opacity = THREE.MathUtils.damp(mat.opacity, targetOp, 6, dt);
    }

    // Act IV: Spinning Solar Machinery & Shifting Lunar Platforms
    for (const mach of this.currentRegion.solarMachines) {
      mach.rotation.y = elapsed * 0.65;
      mach.rotation.z = Math.sin(elapsed * 0.45) * 0.25;
    }
    for (const plat of this.currentRegion.lunarPlatforms) {
      plat.mesh.position.x = plat.baseX + Math.sin(elapsed * 0.7 + plat.phase) * 2.8;
      plat.mesh.position.z = plat.baseZ + Math.cos(elapsed * 0.5 + plat.phase) * 1.8;
    }

    // Observatory Orrery rotation
    if (this.currentRegion.orrery) {
      this.currentRegion.orrery.rotation.y = elapsed * 0.35;
    }

    // Moving Floating Islands & Inverted Castles
    for (const isl of this.currentRegion.movingIslands) {
      isl.mesh.position.y = isl.baseY + Math.sin(elapsed * 0.75 + isl.phase) * 0.85;
      isl.mesh.position.x = isl.baseX + Math.cos(elapsed * 0.35 + isl.phase) * 0.65;
    }

    // Gravity Anchors smooth alignment descent & crystal spin
    for (const anchor of this.currentRegion.gravityAnchors) {
      const targetY = anchor.aligned ? 1.8 : anchor.baseY + Math.sin(elapsed * 2.2) * 0.28;
      anchor.crystal.position.y = THREE.MathUtils.damp(anchor.crystal.position.y, targetY, 4.5, dt);
      anchor.crystal.rotation.y = elapsed * (anchor.aligned ? 2.6 : 1.0);
      anchor.ring.position.y = anchor.crystal.position.y;
      anchor.ring.rotation.z = elapsed * 1.6;
    }

    // Memory Echo prisms float & rotate
    for (const echo of this.currentRegion.memoryEchoes) {
      if (!echo.collected) {
        echo.prism.position.y = 1.65 + Math.sin(elapsed * 2.8) * 0.2;
        echo.prism.rotation.y = elapsed * 1.8;
      }
    }

    // Dimension B: Forgotten Village 14-Second Time Loop!
    if (this.progress.region === 'dim_forgotten_village' && this.started) {
      this.villageLoopTimer += dt;
      if (this.villageLoopTimer >= 14.0) {
        this.villageLoopTimer = 0;
        this.villageLoopCycle += 1;
        this.audio.playChime([392, 349.23, 293.66]);
        this.showToast(`Forgotten Village Time Loop resets — Cycle #${this.villageLoopCycle}`, 'amber');
      }
      const shiftAmt = Math.sin(this.villageLoopCycle * 1.35) * 1.1;
      for (const h of this.currentRegion.loopingHouses) {
        h.group.position.x = THREE.MathUtils.damp(h.group.position.x, h.baseX + shiftAmt, 2.2, dt);
        h.group.rotation.y = THREE.MathUtils.damp(
          h.group.rotation.y,
          h.baseRot + Math.cos(this.villageLoopCycle) * 0.16,
          2.2,
          dt,
        );
      }
    }

    // Dimension C: Celestial Statues with Moving Eyes continuously tracking the Wanderer!
    for (const st of this.currentRegion.watchingStatues) {
      const targetAngle = Math.atan2(
        this.wanderer.root.position.x - st.root.position.x,
        this.wanderer.root.position.z - st.root.position.z,
      );
      let diff = targetAngle - st.eyePivot.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      st.eyePivot.rotation.y += diff * Math.min(1, dt * 4.5);
    }

    // Mistveil River water drift & causeway
    if (this.progress.region === 'mistveil_rivers') {
      this.textures.riverWater.offset.y = (elapsed * 0.04) % 1;
    }
    if (this.currentRegion.riverCausewayGroup) {
      const targetY = this.currentRegion.riverCausewayRaised ? 0.12 : -1.55;
      this.currentRegion.riverCausewayGroup.position.y = THREE.MathUtils.damp(
        this.currentRegion.riverCausewayGroup.position.y,
        targetY,
        2.8,
        dt,
      );
    }

    // Frost Hazards
    this.hazardBurnCooldown = Math.max(0, this.hazardBurnCooldown - dt);
    for (const hz of this.currentRegion.frostHazards) {
      if (hz.unlocked) continue;
      if (hz.frozenTimer > 0) {
        hz.frozenTimer = Math.max(0, hz.frozenTimer - dt);
        hz.iceShell.rotation.y = elapsed * 1.1;
        if (hz.frozenTimer <= 0) {
          hz.flameCore.visible = true;
          hz.iceShell.visible = false;
          hz.light.color.setHex(0xff4c24);
        }
      } else {
        hz.flameCore.scale.y = 0.88 + Math.sin(elapsed * 10) * 0.16;
        if (this.started && !this.playerDead) {
          const d = Math.hypot(this.wanderer.root.position.x - hz.x, this.wanderer.root.position.z - hz.z);
          if (d < hz.radius * 0.9 && this.hazardBurnCooldown <= 0) {
            this.hazardBurnCooldown = 1.0;
            this.damagePlayer(12);
          }
        }
      }
    }

    // Braziers, Chests, Catacomb Gate
    this.currentRegion.braziers.forEach((b, idx) => {
      if (b.lit) {
        b.flameGroup.scale.y = 0.9 + Math.sin(elapsed * 9 + idx) * 0.14;
        b.flameGroup.rotation.y = elapsed * 2.1;
        b.light.intensity = 5.2 + Math.sin(elapsed * 11 + idx * 2) * 0.7;
      }
    });
    this.currentRegion.chests.forEach((c) => {
      c.lidPivot.rotation.x = THREE.MathUtils.damp(c.lidPivot.rotation.x, c.opened ? -1.28 : 0, 7, dt);
      if (!c.opened) {
        c.glow.position.y = 1.15 + Math.sin(elapsed * 3.2) * 0.12;
        c.glow.rotation.y = elapsed * 1.6;
      }
    });
    if (this.currentRegion.catacombGate) {
      const targetY = this.currentRegion.catacombGateOpen ? -5.0 : 2.6;
      this.currentRegion.catacombGate.position.y = THREE.MathUtils.damp(
        this.currentRegion.catacombGate.position.y,
        targetY,
        3.5,
        dt,
      );
    }

    if (this.toast) {
      this.toast.timer -= dt;
      if (this.toast.timer <= 0) this.toast = null;
    }

    // Stream 70x40 open-world terrain chunks, cosmic rivers, skybox, wildlife, fireflies, living villages & GPU foliage bending!
    this.frameCounter = (this.frameCounter + 1) % 60000;
    const curPx = this.wanderer.root.position.x;
    const curPy = this.wanderer.root.position.y;
    const curPz = this.wanderer.root.position.z;

    // Distance-cull distant landmarks, buildings & point lights every 4th frame
    const activeProfile = QUALITY_TIER_PROFILES[this.resolvedTier];
    if (this.frameCounter % 4 === 0) {
      const propCullSq = activeProfile.propCullDist * activeProfile.propCullDist;
      if (this.currentRegion.cullableProps) {
        for (const prop of this.currentRegion.cullableProps) {
          prop.getWorldPosition(_cullWorldPos);
          const dx = _cullWorldPos.x - curPx;
          const dz = _cullWorldPos.z - curPz;
          prop.visible = dx * dx + dz * dz <= propCullSq;
        }
      }
      if (this.currentRegion.cullableLights) {
        for (const entry of this.currentRegion.cullableLights) {
          entry.light.getWorldPosition(_cullWorldPos);
          const dx = _cullWorldPos.x - curPx;
          const dz = _cullWorldPos.z - curPz;
          const inRange = dx * dx + dz * dz <= 44 * 44;
          entry.light.visible = inRange;
          entry.light.intensity = inRange ? entry.baseIntensity : 0;
        }
      }
    }

    // Flush transient burst/trail pools cleanly when exiting the Frost Cave interior
    const nowInFrostCave = curPx > 138 && curPx < 252 && curPz < -120;
    if (this.inFrostCaveZone && !nowInFrostCave) {
      this.volumetricMagic.clearTransientEffects();
    }
    this.inFrostCaveZone = nowInFrostCave;

    // Stream biome-specific NPC & wildlife .glb assets lazily as the player approaches caves/volcano/corrupted groves
    if ((this.frameCounter & 63) === 0) {
      this.streamZoneNpcAssets(curPx, curPz);
      if (!this.safeMode) {
        this.wildlifeManager.streamZoneWildlife(curPx, curPz);
      }
    }

    this.chunkManager.update(curPx, curPz, dt);
    this.wildlifeManager.update(dt, elapsed, this.wanderer.root.position);
    if (!this.safeMode) {
      this.atmosphereFx.update(dt, elapsed, this.wanderer.root.position);
    } else if (this.atmosphereFx.root.visible) {
      this.atmosphereFx.root.visible = false;
    }
    this.livingVillage.update(dt, elapsed, curPx, curPz, this.resolvedTier === 'low');
    this.volumetricMagic.update(dt, elapsed);
    this.trinketVfx.update(elapsed);

    // Collect up to 8 live actor positions (player, companion, enemies, wildlife, villagers) to part & bend grass/bushes!
    const benders: THREE.Vector4[] = [new THREE.Vector4(curPx, curPy, curPz, 1.85)];
    if (this.companion) {
      const cp = this.companion.root.position;
      benders.push(new THREE.Vector4(cp.x, cp.y, cp.z, 1.45));
    }
    for (let i = 0; i < this.enemies.length && benders.length < 5; i++) {
      const e = this.enemies[i];
      if (!e.alive) continue;
      const ep = e.rig.root.position;
      if (Math.hypot(ep.x - curPx, ep.z - curPz) < 26) {
        benders.push(new THREE.Vector4(ep.x, ep.y, ep.z, 1.65));
      }
    }
    this.wildlifeManager.appendBenders(curPx, curPz, benders, 7);
    this.livingVillage.appendBenders(curPx, curPz, benders, 8);
    this.chunkManager.updateFoliageBenders(elapsed, benders);

    if (this.crescentFogTimer > 0) {
      this.crescentFogTimer = Math.max(0, this.crescentFogTimer - dt);
      if (this.crescentFogTimer <= 0) {
        this.applyAtmosphereTint();
      }
    }

    if (this.mainKeyLight) {
      this.mainKeyLight.position.set(curPx - 18, curPy + 28, curPz + 16);
      this.mainKeyLight.target.position.set(curPx, curPy, curPz);
      this.mainKeyLight.target.updateMatrixWorld();
    }

    // Title screen scenic orbit (with live watching Moon/Sun skybox, wildlife & flickering campfires!)
    if (!this.started) {
      animateGriddSkybox(this.currentRegion.skyboxRig, dt, elapsed, this.wanderer.root.position);
      for (const cf of this.currentRegion.campfires) {
        const flick = Math.sin(elapsed * 11.5 + cf.phase) * 0.12 + Math.cos(elapsed * 17.2 + cf.phase) * 0.08;
        cf.flameGroup.scale.set(1 + flick * 0.5, 1 + flick * 1.25, 1 - flick * 0.4);
        cf.light.intensity = 4.9 + flick * 4.5;
      }
      const angle = elapsed * 0.14;
      const cx = curPx + Math.sin(angle) * 15.5;
      const cz = curPz + Math.cos(angle) * 15.5;
      const cy = Math.max(
        this.wanderer.root.position.y + 6.4 + Math.sin(elapsed * 0.35) * 0.45,
        this.currentRegion.groundHeightAt(cx, cz) + 3.2,
      );
      this.camera.position.set(cx, cy, cz);
      this.camera.lookAt(curPx, this.wanderer.root.position.y + 3.2, curPz - 4.5);
      this.currentRegion.skyboxRig.group.position.copy(this.camera.position);
      return;
    }

    // Freeze combat, AI, movement & camera orbit while World Map overlay is open
    if (this.uiPaused) {
      if (this.isSoftwareGl) {
        this.afterDraw(this.tick);
      } else {
        this.frameId = requestAnimationFrame(this.tick);
      }
      return;
    }

    // Cooldowns, Stage 5 weather particles, atmospheric cues & regen
    if (this.weatherPoints) {
      const posAttr = this.weatherPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const w = this.progress.weather;
      const fallSpeed = w === 'rain' ? 16 : w === 'ashfall' ? 2.4 : w === 'celestial_storm' ? 4.8 : 0.7;
      const driftX = w === 'ashfall' ? 1.4 : w === 'celestial_storm' ? Math.sin(elapsed) * 2.2 : 0.6;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] += driftX * dt;
        arr[i + 1] -= fallSpeed * dt;
        if (arr[i + 1] < 0.2) {
          arr[i + 1] = 19.5;
          arr[i] = this.wanderer.root.position.x + (Math.random() - 0.5) * 52;
          arr[i + 2] = this.wanderer.root.position.z + (Math.random() - 0.5) * 52;
        }
      }
      posAttr.needsUpdate = true;
    }

    // Village Threat Warning-to-Active transition
    if (this.activeNightOfAsh && this.activeNightOfAsh.phase === 'warning') {
      this.threatWarningTimer -= dt;
      if (this.threatWarningTimer <= 0) {
        this.activeNightOfAsh.phase = 'active';
        this.pendingThreatSpawns.forEach((spec) => this.spawnEnemy(spec, true));
        this.pendingThreatSpawns = [];
        this.showToast(`${this.activeNightOfAsh.title} — Enemies enter Hollowbrook!`, 'crimson');
        this.emitHud();
      }
    }

    // Quiet atmospheric audio cues (distant bells / whispered forgotten name) between fights
    this.ambientCueTimer -= dt;
    if (this.ambientCueTimer <= 0) {
      this.ambientCueTimer = 18 + Math.random() * 14;
      if (Math.random() < 0.55) this.audio.playDistantBell();
      else this.audio.playWhisperedName();
    }

    // Seamless Biome Barrier / Portal Transition Veil timer
    if (this.pendingTransitionRegion) {
      this.transitionTimer -= dt;
      if (!this.transitionSwitched && this.transitionTimer <= 0.28) {
        this.transitionSwitched = true;
        const target = this.pendingTransitionRegion;
        const fromReg = this.progress.region;
        this.loadRegion(target, true, fromReg);
        this.checkRegionEntryCutscene(target);
      }
      if (this.transitionTimer <= 0) {
        this.pendingTransitionRegion = null;
        this.transitionVeil = null;
        this.emitHud();
      }
    }

    this.barrierCooldown = Math.max(0, this.barrierCooldown - dt);

    // Passive HP regen from Hearth Seal / Trinkets
    const liveStats = computePlayerStats(this.progress);
    if (!this.playerDead && liveStats.passiveRegen > 0 && this.hp < this.maxHp) {
      this.hp = Math.min(this.maxHp, this.hp + liveStats.passiveRegen * dt);
    }

    // Secret Wall shimmer pulse (brighter when Moon-Glass Lens trinket is equipped!)
    for (const wall of this.currentRegion.secretWalls) {
      if (wall.broken) continue;
      const mat = wall.shimmerMesh.material as THREE.MeshBasicMaterial;
      const baseOp = liveStats.revealsSecrets ? 0.58 : wall.kind === 'illusionary' ? 0.24 : 0.14;
      mat.opacity = baseOp + Math.sin(elapsed * 4.2 + wall.x) * (liveStats.revealsSecrets ? 0.22 : 0.08);
    }

    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.comboResetTimer = Math.max(0, this.comboResetTimer - dt);
    if (this.comboResetTimer <= 0) this.comboStep = 0;
    this.dodgeFollowupTimer = Math.max(0, this.dodgeFollowupTimer - dt);
    this.riposteWindowTimer = Math.max(0, this.riposteWindowTimer - dt);
    if (this.voiceDirector.update(dt)) {
      this.emitHud();
    }

    if (this.combatCallout) {
      this.combatCallout.timer -= dt;
      if (this.combatCallout.timer <= 0) this.combatCallout = null;
    }

    // Dagger twin follow-up strike
    if (this.pendingTwinHitTimer > 0) {
      this.pendingTwinHitTimer -= dt;
      if (this.pendingTwinHitTimer <= 0) {
        this.executeMeleeHitbox(false, 0, this.comboStep || 1, true);
      }
    }

    // Heavy attack charge build-up + visual ring
    if (this.isChargingAttack) {
      this.attackChargeTimer = Math.min(0.65, this.attackChargeTimer + dt);
      const ratio = Math.min(1, this.attackChargeTimer / 0.55);
      this.wanderer.chargeRing.visible = ratio > 0.16;
      const chargeMat = this.wanderer.chargeRing.material as THREE.MeshBasicMaterial;
      chargeMat.opacity = ratio * 0.85;
      chargeMat.color.setHex(ratio >= 0.95 ? 0x6ef2ff : 0xffb347);
      const s = 0.75 + ratio * 0.95;
      this.wanderer.chargeRing.scale.set(s, s, 1);
      this.wanderer.chargeRing.rotation.z = elapsed * 4.2;
    } else {
      this.wanderer.chargeRing.visible = false;
    }

    // Guard / Parry stance visual aura
    if (this.parryWindowTimer > 0) {
      this.parryWindowTimer = Math.max(0, this.parryWindowTimer - dt);
    }
    if (this.isGuarding) {
      this.wanderer.guardAura.visible = true;
      const gMat = this.wanderer.guardAura.material as THREE.MeshBasicMaterial;
      const inParry = this.parryWindowTimer > 0;
      gMat.color.setHex(inParry ? 0xffe478 : 0x52eeff);
      gMat.opacity = inParry ? 0.72 : 0.38;
      this.wanderer.guardAura.scale.setScalar(inParry ? 1.18 : 0.96);
    } else {
      this.wanderer.guardAura.visible = false;
    }

    this.spellCooldown = Math.max(0, this.spellCooldown - dt);
    this.frostCooldown = Math.max(0, this.frostCooldown - dt);
    this.starfallCooldown = Math.max(0, this.starfallCooldown - dt);
    this.gravityCooldown = Math.max(0, this.gravityCooldown - dt);
    this.riftCooldown = Math.max(0, this.riftCooldown - dt * (1 + liveStats.riftCooldownReduction));
    this.stitchCooldown = Math.max(0, this.stitchCooldown - dt);
    this.lunarHeartCooldown = Math.max(0, this.lunarHeartCooldown - dt);
    this.solarHeartCooldown = Math.max(0, this.solarHeartCooldown - dt);
    this.shadowVeilCooldown = Math.max(0, this.shadowVeilCooldown - dt);
    if (this.shadowVeilTimer > 0) {
      this.shadowVeilTimer = Math.max(0, this.shadowVeilTimer - dt);
      this.wanderer.shadowCloakRing.visible = true;
      this.wanderer.shadowCloakRing.rotation.z = elapsed * 2.4;
    } else {
      this.wanderer.shadowCloakRing.visible = false;
    }
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    const manaRegenRate = (this.progress.villagerTrust >= 70 ? 18.0 : 14.0) + liveStats.manaRegenBonus * 2.0;
    this.mana = Math.min(this.maxMana, this.mana + manaRegenRate * dt);
    const stamRegenRate = this.isGuarding ? 7.5 : 28;
    this.stamina = Math.min(this.maxStamina, this.stamina + stamRegenRate * dt);

    if (this.keys.has('KeyQ')) {
      this.cameraYaw += 2.1 * dt;
      this.cameraFreeLookHold = 0.55;
    }
    if (this.keys.has('KeyC')) {
      this.cameraYaw -= 2.1 * dt;
      this.cameraFreeLookHold = 0.55;
    }
    this.cameraFreeLookHold = Math.max(0, this.cameraFreeLookHold - dt);

    // Update Corrupted Acid Parkour Platforms & Check Player Proximity
    const acidParkour = this.currentRegion.acidParkour;
    if (acidParkour) {
      acidParkour.update(dt, elapsed, this.wanderer.root.position);
      this.nearAcidParkour = acidParkour.isNearAcidZone(
        this.wanderer.root.position.x,
        this.wanderer.root.position.z,
        16,
      );
    } else {
      this.nearAcidParkour = false;
    }
    this.acidFlashTimer = Math.max(0, this.acidFlashTimer - dt);
    this.acidRespawnTimer = Math.max(0, this.acidRespawnTimer - dt);

    // Poll DualShock / Wireless Bluetooth Gamepad via Web Gamepad API
    const gp = this.gamepadManager.poll();
    if (gp.connected) {
      this.gamepadName = gp.name;
      if (gp.anyInputActive && !this.gamepadActive) {
        this.gamepadActive = true;
        this.audio.unlock();
        this.emitHud();
      }
    }
    if (this.started && gp.connected) {
      if (gp.optionsPressed) {
        this.gamepadUiHandlers.onToggleSettings?.();
      }
      if (gp.sharePressed) {
        if (this.gamepadUiHandlers.onToggleMap) {
          this.gamepadUiHandlers.onToggleMap();
        } else {
          this.gamepadUiHandlers.onToggleInventory?.();
        }
      }
      if (this.uiPaused) {
        // World Map / overlay handles its own DualShock pan/zoom/select/close inputs
        if (this.isSoftwareGl) {
          this.afterDraw(this.tick);
        } else {
          this.frameId = requestAnimationFrame(this.tick);
        }
        return;
      }
      if (this.cutscene) {
        if (gp.crossPressed) this.advanceCutscene();
        else if (gp.circlePressed) this.skipCutscene();
      } else if (this.playerDead) {
        if (gp.crossPressed) this.respawnAtSafeSpot();
      } else if (gp.circlePressed && this.gamepadUiHandlers.onBackMenu?.()) {
        // Closed active UI modal cleanly
      } else if (this.dialogue) {
        if (gp.crossPressed || gp.circlePressed) this.dismissDialogue();
      } else if (!this.forgeOpen && !this.endingModalOpen && !this.pendingTransitionRegion) {
        // Right Stick Camera Look (respecting sensitivity & Invert-Y setting)
        if (Math.abs(gp.lookX) > 0.01 || Math.abs(gp.lookY) > 0.01) {
          const aimSlow = gp.l2Held ? 0.65 : 1.0;
          this.rotateCameraDelta(
            gp.lookX * 920 * aimSlow * dt,
            gp.lookY * 620 * aimSlow * dt,
          );
        }

        // L3 Sprint Toggle & L2 Stealth Crouch
        if (gp.l3Pressed) {
          this.isSprintToggled = !this.isSprintToggled;
          this.emitHud();
        }
        this.isStealthCrouched = gp.l2Held;

        // R3 Target Lock-On Toggle (nearest alive threat within 22u)
        if (gp.r3Pressed) {
          if (this.lockedTarget && this.lockedTarget.alive) {
            this.lockedTarget = null;
          } else {
            let best: ActiveEnemy | null = null;
            let bestDist = 22;
            for (const e of this.enemies) {
              if (!e.alive || !e.skyDropped) continue;
              const d = Math.hypot(
                e.rig.root.position.x - this.wanderer.root.position.x,
                e.rig.root.position.z - this.wanderer.root.position.z,
              );
              if (d < bestDist) {
                bestDist = d;
                best = e;
              }
            }
            this.lockedTarget = best;
            if (best) {
              this.audio.playChime([523.25]);
            }
          }
          this.emitHud();
        }

        // L1 Guard / Parry
        if (gp.l1Pressed) this.setGuarding(true);
        if (gp.l1Released) this.setGuarding(false);

        // Cross (X): Interact when prompt nearby, else Attack
        if (gp.crossPressed) {
          if (this.findNearestInteractable()) {
            this.performInteract();
          } else {
            this.beginAttackCharge();
          }
        }
        if (gp.crossReleased && this.isChargingAttack) {
          this.releaseAttackCharge();
        }

        // R1: Primary Attack (Tap combo / Hold charged heavy)
        if (gp.r1Pressed) this.beginAttackCharge();
        if (gp.r1Released && this.isChargingAttack) this.releaseAttackCharge();

        // Square: Heavy Attack / Secondary Cleave
        if (gp.squarePressed) this.performHeavyAttack(1.0);

        // Triangle: Use Healing Vial
        if (gp.trianglePressed) this.usePotion();

        // Circle: Jump over acid / parkour hazards, or Dodge-Roll
        if (gp.circlePressed) {
          if (this.nearAcidParkour || !this.playerGrounded) {
            this.performJump();
          } else {
            this.performDodge();
          }
        }

        // R2: Ice Staff Bolt or Active Spell
        if (gp.r2Pressed) {
          this.performIceStaffOrActiveSpell();
        }

        // D-Pad: Quick-slot Spell Wheel 0..3 (Up, Right, Down, Left)
        const dpadChecks: [boolean, 0 | 1 | 2 | 3][] = [
          [gp.dpadUpPressed, 0],
          [gp.dpadRightPressed, 1],
          [gp.dpadDownPressed, 2],
          [gp.dpadLeftPressed, 3],
        ];
        for (const [pressed, idx] of dpadChecks) {
          if (!pressed) continue;
          const slotSpell = this.progress.spellWheelSlots[idx];
          if (slotSpell) {
            this.castSpell(slotSpell);
          } else {
            this.castSpell();
          }
        }
      }
    } else {
      this.isStealthCrouched = false;
    }

    // Active Target Lock-On Tracking
    if (this.lockedTarget) {
      const ld = Math.hypot(
        this.lockedTarget.rig.root.position.x - this.wanderer.root.position.x,
        this.lockedTarget.rig.root.position.z - this.wanderer.root.position.z,
      );
      if (!this.lockedTarget.alive || ld > 28) {
        this.lockedTarget = null;
      } else {
        const toTx = this.lockedTarget.rig.root.position.x - this.wanderer.root.position.x;
        const toTz = this.lockedTarget.rig.root.position.z - this.wanderer.root.position.z;
        const targetPlayerYaw = Math.atan2(toTx, toTz);
        let pDiff = targetPlayerYaw - this.playerYaw;
        while (pDiff > Math.PI) pDiff -= Math.PI * 2;
        while (pDiff < -Math.PI) pDiff += Math.PI * 2;
        this.playerYaw += pDiff * Math.min(1, dt * 10);

        const desiredCamYaw = targetPlayerYaw + Math.PI;
        let cDiff = desiredCamYaw - this.cameraYaw;
        while (cDiff > Math.PI) cDiff -= Math.PI * 2;
        while (cDiff < -Math.PI) cDiff += Math.PI * 2;
        this.cameraYaw += cDiff * Math.min(1, dt * 6.5);
        this.cameraFreeLookHold = 0.2;
      }
    }

    // Player movement (Keyboard + Mobile Virtual Left Thumbstick + DualShock Left Stick)
    let inputMoveX = 0;
    let inputMoveZ = 0;
    if (!this.playerDead && !this.forgeOpen && !this.endingModalOpen && !this.cutscene && !this.pendingTransitionRegion) {
      // Carry player cleanly with moving Corrupted Cobblestone platform before reading move input
      if (this.playerGrounded && this.activeAcidPlatformId && acidParkour) {
        const plat = acidParkour.getPlatformById(this.activeAcidPlatformId);
        if (plat) {
          this.wanderer.root.position.x += plat.dx;
          this.wanderer.root.position.z += plat.dz;
        }
      }

      let moveX = this.virtualStickX + (gp.connected ? gp.moveX : 0);
      let moveZ = this.virtualStickZ + (gp.connected ? gp.moveZ : 0);
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ -= 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
      const moveLen = Math.hypot(moveX, moveZ);
      if (moveLen > 1) {
        moveX /= moveLen;
        moveZ /= moveLen;
      }
      inputMoveX = moveX;
      inputMoveZ = moveZ;

      const sprinting =
        this.isSprintToggled &&
        !this.isStealthCrouched &&
        !this.isGuarding &&
        this.stamina > 6 &&
        moveLen > 0.25;
      if (sprinting) {
        this.stamina = Math.max(0, this.stamina - 8.5 * dt);
        if (this.stamina <= 1) this.isSprintToggled = false;
      }

      if (this.dodgeTimer > 0) {
        this.dodgeTimer = Math.max(0, this.dodgeTimer - dt);
        this.wanderer.root.position.x += this.dodgeDirX * 15.2 * dt;
        this.wanderer.root.position.z += this.dodgeDirZ * 15.2 * dt;
      } else if (this.lungeTimer > 0) {
        this.lungeTimer = Math.max(0, this.lungeTimer - dt);
        this.wanderer.root.position.x += Math.sin(this.playerYaw) * this.lungeSpeed * dt;
        this.wanderer.root.position.z += Math.cos(this.playerYaw) * this.lungeSpeed * dt;
      } else if (Math.abs(moveX) > 0.06 || Math.abs(moveZ) > 0.06) {
        _camForward.set(-Math.sin(this.cameraYaw), 0, -Math.cos(this.cameraYaw)).normalize();
        _camRight.crossVectors(_camForward, _upAxis).normalize();
        const mag = Math.min(1, Math.hypot(moveX, moveZ));
        _moveDir
          .set(0, 0, 0)
          .addScaledVector(_camForward, moveZ)
          .addScaledVector(_camRight, moveX)
          .normalize();

        const stanceSlow = this.isGuarding
          ? 0.56
          : this.isChargingAttack
            ? 0.65
            : this.isStealthCrouched
              ? 0.64
              : sprinting
                ? 1.32
                : 1.0;
        const speed = 7.9 * (1 + liveStats.moveSpeedBonus) * stanceSlow * mag;
        this.wanderer.root.position.x += _moveDir.x * speed * dt;
        this.wanderer.root.position.z += _moveDir.z * speed * dt;

        this.footstepAccum += dt * (sprinting ? 1.3 : 1.0);
        if (this.playerGrounded && this.footstepAccum >= 0.36) {
          this.footstepAccum = 0;
          const fx = this.wanderer.root.position.x;
          const fz = this.wanderer.root.position.z;
          const bridgeH = getBridgeDeckHeightAt(fx, fz);
          const river = getCosmicRiverInfo(fx, fz);
          const roadW = getRoadWeight(fx, fz);
          let footSurface: 'dirt' | 'stone' | 'wood' | 'water' = 'dirt';
          if (this.activeAcidPlatformId) {
            footSurface = 'stone';
          } else if (bridgeH !== null) {
            // Wooden rope bridges in highlands/woods, stone causeways near villages/castles
            footSurface =
              this.progress.region === 'thornwatch_highlands' ||
              this.progress.region === 'whispering_woods' ||
              this.progress.region === 'mistveil_rivers'
                ? 'wood'
                : 'stone';
          } else if (river.inChannel || river.bankFactor > 0.55) {
            footSurface = 'water';
          } else if (
            this.progress.region === 'rootbound_catacombs' ||
            this.progress.region === 'castle_hollow_kings' ||
            this.progress.region === 'dim_endless_cathedral' ||
            this.progress.region === 'hollowbrook_village' ||
            this.progress.region === 'dim_forgotten_village' ||
            roadW > 0.55
          ) {
            footSurface = 'stone';
          }
          this.audio.playFootstep(footSurface);
        }

        if (this.cameraMode === 'spv' && !this.lockedTarget) {
          const targetYaw = Math.atan2(_moveDir.x, _moveDir.z);
          let diff = targetYaw - this.playerYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.playerYaw += diff * Math.min(1, dt * 12);
        }
      }

      // In FPV, align player heading directly with camera look direction so melee/spells aim accurately
      if (this.cameraMode === 'fpv') {
        this.playerYaw = this.cameraYaw + Math.PI;
      }

      // Intelligent Auto-Snapback in SPV: full 360° freedom while dragging, smoothly eases behind player when walking forward!
      if (
        this.cameraMode === 'spv' &&
        !this.cameraDragging &&
        !this.lockedTarget &&
        this.cameraFreeLookHold <= 0 &&
        inputMoveZ > 0.22 &&
        Math.abs(inputMoveX) < 0.78
      ) {
        const behindYaw = this.playerYaw + Math.PI;
        let yawErr = behindYaw - this.cameraYaw;
        while (yawErr > Math.PI) yawErr -= Math.PI * 2;
        while (yawErr < -Math.PI) yawErr += Math.PI * 2;
        this.cameraYaw += yawErr * Math.min(1, dt * 3.4);
      }

      this.resolvePlayerCollisions();

      // Continuous Open-World Biome Detection (ZERO portals — seamless overland exploration!)
      const liveRegion = getContinentRegionAt(
        this.wanderer.root.position.x,
        this.wanderer.root.position.z,
      );
      if (liveRegion !== this.progress.region) {
        this.progress.region = liveRegion;
        if (!this.progress.unlockedShrines.includes(liveRegion)) {
          this.progress.unlockedShrines.push(liveRegion);
          saveProgress(this.progress);
        }
        this.volumetricMagic.clearTransientEffects();
        this.applyAtmosphereTint();
        this.audio.setRegionTone(liveRegion, false);
        const liveMeta = REGION_META[liveRegion];
        this.showToast(`${liveMeta.title} — ${liveMeta.subtitle}`, 'cyan');
        this.emitHud();
      }
    }

    this.wanderer.root.rotation.y = this.playerYaw;
    this.wanderer.root.scale.y = THREE.MathUtils.damp(
      this.wanderer.root.scale.y,
      this.isStealthCrouched ? 0.84 : 1.0,
      12,
      dt,
    );

    // Jump gravity, Moving Corrupted Cobblestone support, & Acid Hazard resolution
    const pXNow = this.wanderer.root.position.x;
    const pZNow = this.wanderer.root.position.z;
    const groundY = this.currentRegion.groundHeightAt(pXNow, pZNow);
    const platSupport = acidParkour
      ? acidParkour.findSupport(pXNow, this.wanderer.root.position.y, pZNow, this.playerVy)
      : null;
    const supportY = platSupport ? Math.max(groundY, platSupport.topY) : groundY;

    if (!this.playerGrounded || this.playerVy > 0) {
      this.playerVy -= 23.0 * dt;
      this.wanderer.root.position.y += this.playerVy * dt;
      if (this.wanderer.root.position.y <= supportY && this.playerVy <= 0) {
        this.wanderer.root.position.y = supportY;
        this.playerVy = 0;
        this.playerGrounded = true;
        this.coyoteTimer = 0.15;
        this.activeAcidPlatformId =
          platSupport && platSupport.topY >= groundY - 0.12 ? platSupport.platformId : null;
      }
    } else if (platSupport && platSupport.topY >= groundY - 0.12) {
      this.wanderer.root.position.y = platSupport.topY;
      this.activeAcidPlatformId = platSupport.platformId;
      this.coyoteTimer = 0.15;
    } else if (this.wanderer.root.position.y > groundY + 0.36) {
      this.playerGrounded = false;
      this.activeAcidPlatformId = null;
      this.coyoteTimer = 0.15;
    } else {
      this.wanderer.root.position.y = THREE.MathUtils.damp(
        this.wanderer.root.position.y,
        groundY,
        20,
        dt,
      );
      this.activeAcidPlatformId = null;
      this.coyoteTimer = 0.15;
      if (!isInsideAcidPoolZone(pXNow, pZNow, 1.4) && !isDeepRiverWater(pXNow, pZNow)) {
        this.lastSafePos.set(pXNow, groundY, pZNow);
      }
    }
    this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

    if (this.started && !this.playerDead && this.acidRespawnTimer <= 0 && acidParkour) {
      const submergedAcid = acidParkour.isSubmergedInAcid(
        pXNow,
        this.wanderer.root.position.y,
        pZNow,
      );
      if (submergedAcid) {
        this.acidRespawnTimer = 0.52;
        this.acidFlashTimer = 0.48;
        acidParkour.spawnSplash(pXNow, submergedAcid.acidSurfaceY, pZNow);
        this.audio.playAcidSplash();
        this.damagePlayer(18, undefined, true);
        if (!this.playerDead) {
          this.wanderer.root.position.copy(this.lastSafePos);
          this.prevPlayerX = this.lastSafePos.x;
          this.prevPlayerZ = this.lastSafePos.z;
          this.playerVy = 0;
          this.playerGrounded = true;
          this.activeAcidPlatformId = null;
          this.dodgeTimer = 0;
          this.showToast(`Scorched by ${submergedAcid.name}! Returned to safe ledge.`, 'crimson');
          this.emitHud();
        }
      }
    }

    // Animate Gridd Skybox (drifting stars/nebula, watching Moon & Sun pupils + blinks) & flickering campfires
    animateGriddSkybox(this.currentRegion.skyboxRig, dt, elapsed, this.wanderer.root.position);

    // Dynamic Skybox Mood, Waterfalls, Heart of Winter Gem, & Volcano Stealth Alert
    if (curPx > 380 && curPz < -145) {
      setSkyboxMood(this.currentRegion.skyboxRig, 'moonlit_halls', dt);
      if (
        !this.progress.activeQuests.includes('quest_forgotten_halls') &&
        !this.progress.completedQuests.includes('quest_forgotten_halls')
      ) {
        this.progress.activeQuests.push('quest_forgotten_halls');
        saveProgress(this.progress);
      }
      if (Math.hypot(curPx - 426, curPz + 222) < 16) {
        this.unlockAchievement('forgotten_halls_explorer');
      }
    } else if (curPx > 385 && curPz > -80 && curPz < -8) {
      setSkyboxMood(this.currentRegion.skyboxRig, 'volcano', dt);
    } else if (curPx > 245) {
      setSkyboxMood(this.currentRegion.skyboxRig, 'long_stretch', dt);
      if (!this.longStretchMoodPlayed) {
        this.longStretchMoodPlayed = true;
        this.audio.playWhisperingWoodlandCue();
      }
    } else {
      setSkyboxMood(this.currentRegion.skyboxRig, 'default', dt);
    }

    if (this.currentRegion.animatedWaterfalls) {
      for (const wf of this.currentRegion.animatedWaterfalls) {
        const baseY = (wf.userData.baseY as number | undefined) ?? 8.2;
        const phase = (wf.userData.phase as number | undefined) ?? 0;
        wf.position.y = baseY - ((elapsed * 2.8 + phase) % 1.2) * 0.35;
        wf.scale.x = 0.96 + Math.sin(elapsed * 5.2 + phase) * 0.04;
      }
    }
    if (this.currentRegion.heartOfWinterPedestal?.gem.visible) {
      this.currentRegion.heartOfWinterPedestal.gem.rotation.y = elapsed * 1.3;
      this.currentRegion.heartOfWinterPedestal.gem.position.y = 2.25 + Math.sin(elapsed * 2.4) * 0.14;
    }
    if (this.currentRegion.lavaQueenAuraShield?.visible) {
      this.currentRegion.lavaQueenAuraShield.rotation.y = elapsed * 1.5;
      const pulse = 1 + Math.sin(elapsed * 4.2) * 0.06;
      this.currentRegion.lavaQueenAuraShield.scale.setScalar(pulse);
    }
    if (this.currentRegion.frontierOutput) {
      const fo = this.currentRegion.frontierOutput;
      for (const s of fo.floatingShrines) {
        s.obj.position.y = s.baseY + Math.sin(elapsed * 1.4 + s.phase) * 0.45;
        s.obj.rotation.y = elapsed * 0.35 + s.phase;
      }
      for (const gp of fo.geyserPlumes) {
        const pulse = 0.72 + Math.sin(elapsed * 3.4 + gp.phase) * 0.38;
        gp.obj.scale.set(1, pulse, 1);
        gp.obj.position.y = gp.baseY + (pulse - 1) * 1.8;
      }
      if (fo.peaceBringerStaffReplica.visible) {
        fo.peaceBringerStaffReplica.rotation.y = elapsed * 1.2;
        fo.peaceBringerStaffReplica.position.y = 3.25 + Math.sin(elapsed * 2.1) * 0.22;
      }
      fo.peaceBringerSealRing.rotation.z = elapsed * 0.7;
      if (fo.cinderCoreShield.visible) {
        fo.cinderCoreShield.rotation.y = elapsed * 1.4;
      }
      if (fo.astralBarrierShield.visible) {
        fo.astralBarrierShield.rotation.y = -elapsed * 1.2;
      }
    }
    // Sync Spirit Sight / Mist Rod reveal state into acid/mist/cloud parkour manager
    this.currentRegion.acidParkour?.setMistRodEquipped(
      this.spiritSightActive ||
        this.progress.equippedGear.main_weapon === 'mist_rod_gear' ||
        this.progress.equippedGear.main_weapon === 'peace_bringer_gear',
    );

    // Volcano Stealth Zone Detection & Alarm Logic
    this.inVolcanoStealthZone = curPx > 390 && curPx < 442 && curPz > -64 && curPz < -24 && !this.progress.defeatedLavaQueen;
    if (this.inVolcanoStealthZone && !this.volcanoAlarmActive) {
      let alertDelta = -8 * dt;
      const uncooledNearby = (this.currentRegion.volcanoBraziers ?? []).filter(
        (b) => !b.cooled && Math.hypot(b.x - curPx, b.z - curPz) < 12,
      ).length;
      if (uncooledNearby > 0 && this.shadowVeilTimer <= 0) {
        alertDelta = uncooledNearby * (this.isStealthCrouched ? 5.6 : 14) * dt;
      }
      this.stealthAlertLevel = THREE.MathUtils.clamp(this.stealthAlertLevel + alertDelta, 0, 100);
      if (this.stealthAlertLevel >= 100) {
        this.volcanoAlarmActive = true;
        this.audio.playStealthAlarm();
        for (const e of this.enemies) {
          if (e.spec.kind === 'magma_golem') {
            e.dormant = false;
          }
        }
        this.showToast('CITADEL ALARM TRIGGERED! Magma Golems awaken!', 'crimson');
      }
    } else if (!this.inVolcanoStealthZone) {
      this.stealthAlertLevel = Math.max(0, this.stealthAlertLevel - 15 * dt);
    }

    if (this.achievementBanner) {
      this.achievementBanner.timer -= dt;
      if (this.achievementBanner.timer <= 0) {
        this.achievementBanner = null;
      }
    }

    for (const cf of this.currentRegion.campfires) {
      const cfDistSq =
        (cf.flameGroup.position.x - curPx) * (cf.flameGroup.position.x - curPx) +
        (cf.flameGroup.position.z - curPz) * (cf.flameGroup.position.z - curPz);
      cf.light.visible = cfDistSq <= 46 * 46;
      if (cfDistSq > 56 * 56) {
        cf.light.intensity = 0;
        continue;
      }
      const flick = Math.sin(elapsed * 11.5 + cf.phase) * 0.12 + Math.cos(elapsed * 17.2 + cf.phase) * 0.08;
      cf.flameGroup.scale.set(1 + flick * 0.5, 1 + flick * 1.25, 1 - flick * 0.4);
      cf.flameGroup.rotation.y = elapsed * 1.4 + cf.phase;
      cf.light.intensity = cf.light.visible ? 4.9 + flick * 4.5 : 0;
    }

    // --- FLUID SKELETAL & CLOTH ANIMATION FOR THE FORGOTTEN WANDERER ---
    this.castAnimTimer = Math.max(0, this.castAnimTimer - dt);
    this.parryRecoilTimer = Math.max(0, this.parryRecoilTimer - dt);
    this.playerFlinchTimer = Math.max(0, this.playerFlinchTimer - dt);
    if (this.playerDead) {
      this.playerDeathProgress = Math.min(1, this.playerDeathProgress + dt * 0.95);
    }

    const safeDt = Math.max(0.001, dt);
    const pMoveDist = Math.hypot(
      this.wanderer.root.position.x - this.prevPlayerX,
      this.wanderer.root.position.z - this.prevPlayerZ,
    );
    const playerSpeed = Math.min(16, pMoveDist / safeDt);
    let yawDelta = this.playerYaw - this.prevPlayerYaw;
    while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
    while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
    const playerTurnRate = THREE.MathUtils.clamp(yawDelta / safeDt, -8, 8);
    this.prevPlayerX = this.wanderer.root.position.x;
    this.prevPlayerZ = this.wanderer.root.position.z;
    this.prevPlayerYaw = this.playerYaw;

    // Subtle head glance toward nearest active threat or NPC within 12u
    let lookYawOffset = 0;
    let nearestLookDist = 12;
    for (const e of this.enemies) {
      if (!e.alive || !e.skyDropped) continue;
      const d = Math.hypot(
        e.rig.root.position.x - this.wanderer.root.position.x,
        e.rig.root.position.z - this.wanderer.root.position.z,
      );
      if (d < nearestLookDist) {
        nearestLookDist = d;
        const ang = Math.atan2(
          e.rig.root.position.x - this.wanderer.root.position.x,
          e.rig.root.position.z - this.wanderer.root.position.z,
        );
        let rel = ang - this.playerYaw;
        while (rel > Math.PI) rel -= Math.PI * 2;
        while (rel < -Math.PI) rel += Math.PI * 2;
        lookYawOffset = rel;
      }
    }
    if (nearestLookDist >= 12) {
      for (const npc of this.activeNpcs) {
        const d = Math.hypot(
          npc.root.position.x - this.wanderer.root.position.x,
          npc.root.position.z - this.wanderer.root.position.z,
        );
        if (d < nearestLookDist) {
          nearestLookDist = d;
          const ang = Math.atan2(
            npc.root.position.x - this.wanderer.root.position.x,
            npc.root.position.z - this.wanderer.root.position.z,
          );
          let rel = ang - this.playerYaw;
          while (rel > Math.PI) rel -= Math.PI * 2;
          while (rel < -Math.PI) rel += Math.PI * 2;
          lookYawOffset = rel;
        }
      }
    }

    // Advance Attack Swing & Slash Arc Ribbon
    let attackProgress = -1;
    if (this.attackAnimTimer > 0) {
      this.attackAnimTimer = Math.max(0, this.attackAnimTimer - dt);
      const t = 1 - this.attackAnimTimer / Math.max(0.08, this.attackAnimDuration);
      attackProgress = t;
      const slashMat = this.wanderer.slashArc.material as THREE.MeshBasicMaterial;
      slashMat.opacity = Math.max(0, (1 - t) * (this.lastAttackWasHeavy ? 0.94 : 0.8));
      this.wanderer.slashArc.rotation.z =
        -Math.PI / 2 + (this.comboStep === 2 && !this.lastAttackWasHeavy ? -0.35 + t * 0.7 : 0.35 - t * 0.7);
    } else {
      const slashMat = this.wanderer.slashArc.material as THREE.MeshBasicMaterial;
      if (slashMat.opacity > 0) slashMat.opacity = 0;
    }

    // Animate Glowing Cast Rune Circle in Left Hand during spellcasting
    if (this.castAnimTimer > 0) {
      const cProg = 1 - this.castAnimTimer / Math.max(0.1, this.castAnimDuration);
      this.wanderer.castRuneCircle.visible = true;
      this.wanderer.castRuneCircle.rotation.z = elapsed * 8.5;
      const cScale = 0.65 + Math.sin(cProg * Math.PI) * 0.85;
      this.wanderer.castRuneCircle.scale.setScalar(cScale);
      const cMat = this.wanderer.castRuneCircle.material as THREE.MeshBasicMaterial;
      cMat.opacity = Math.sin(cProg * Math.PI) * 0.92;
    } else {
      this.wanderer.castRuneCircle.visible = false;
    }

    const activeWeaponCategory = getActiveWeaponCategory(this.progress);
    animateHumanoidRig(this.wanderer.skeleton, {
      dt,
      elapsed,
      speed: playerSpeed,
      maxSpeed: 7.7 * (1 + liveStats.moveSpeedBonus),
      turnRate: playerTurnRate,
      lookYawOffset,
      weaponCategory: attackProgress >= 0 ? this.lastAttackCategory : activeWeaponCategory,
      attackProgress,
      comboStep: this.comboStep || 1,
      isHeavyAttack: this.lastAttackWasHeavy,
      attackVariant: attackProgress >= 0 ? this.lastAttackVariant : 'standard',
      chargeRatio: this.isChargingAttack ? Math.min(1, this.attackChargeTimer / 0.55) : 0,
      isGuarding: this.isGuarding,
      isParryWindow: this.parryWindowTimer > 0,
      parryRecoil: this.parryRecoilTimer > 0 ? this.parryRecoilTimer / 0.34 : 0,
      dodgeProgress: this.dodgeTimer > 0 ? 1 - this.dodgeTimer / this.dodgeMaxDuration : -1,
      castProgress: this.castAnimTimer > 0 ? 1 - this.castAnimTimer / this.castAnimDuration : -1,
      hitFlinch: this.playerFlinchTimer > 0 ? this.playerFlinchTimer / 0.28 : 0,
      deathProgress: this.playerDead ? this.playerDeathProgress : 0,
      hasShield: this.progress.equippedGear.secondary_weapon === 'celestial_aegis',
      shieldRaised: this.isGuarding,
    });

    // Independent World-Space Autonomous Companion AI (Lantern-Keeper Lyra)
    // Never glued to player's back: stays grounded when player turns, wanders & inspects within 3m, runs briskly when > 3m!
    if (this.companion) {
      const px = this.wanderer.root.position.x;
      const pz = this.wanderer.root.position.z;
      let cx = this.companion.root.position.x;
      let cz = this.companion.root.position.z;
      const distToPlayer = Math.hypot(px - cx, pz - cz);

      // Emergency leash only if fast-traveled across continent
      if (distToPlayer > 36) {
        cx = px + 2.1;
        cz = pz + 1.4;
        this.companion.root.position.set(cx, getWalkableHeight(cx, cz), cz);
        this.companionTargetX = cx;
        this.companionTargetZ = cz;
        this.companionState = 'idle_look';
      }

      if (distToPlayer > 3.0) {
        // Exceeded 3-meter threshold -> full running catch-up to a natural world-space flank spot!
        this.companionState = 'catch_up_run';
        const dirFromPlayerX = (cx - px) / Math.max(0.01, distToPlayer);
        const dirFromPlayerZ = (cz - pz) / Math.max(0.01, distToPlayer);
        this.companionTargetX = px + dirFromPlayerX * 1.85;
        this.companionTargetZ = pz + dirFromPlayerZ * 1.85;
      } else if (this.companionState === 'catch_up_run' && distToPlayer <= 2.25) {
        this.companionState = 'idle_look';
        this.companionStateTimer = 2.4 + Math.random() * 2.0;
        this.companionTargetX = cx;
        this.companionTargetZ = cz;
      } else if (this.companionState !== 'catch_up_run') {
        this.companionStateTimer -= dt;
        if (this.companionStateTimer <= 0) {
          // Check for nearby campfires or landmarks within 5.5m to inspect while staying within 2.9m of player
          let inspectX: number | null = null;
          let inspectZ: number | null = null;
          for (const cf of this.currentRegion.campfires) {
            const dc = Math.hypot(cf.root.position.x - px, cf.root.position.z - pz);
            if (dc < 5.5 && dc > 1.2) {
              const ang = Math.atan2(cf.root.position.z - pz, cf.root.position.x - px);
              inspectX = px + Math.cos(ang) * Math.min(2.6, dc - 1.1);
              inspectZ = pz + Math.sin(ang) * Math.min(2.6, dc - 1.1);
              break;
            }
          }

          const roll = Math.random();
          if (inspectX !== null && inspectZ !== null && roll < 0.45) {
            this.companionState = 'inspect_prop';
            this.companionTargetX = inspectX;
            this.companionTargetZ = inspectZ;
            this.companionStateTimer = 3.5 + Math.random() * 2.2;
          } else if (roll < 0.72) {
            this.companionState = 'wander';
            const ang = Math.random() * Math.PI * 2;
            const rad = 1.4 + Math.random() * 1.35;
            const wx = px + Math.cos(ang) * rad;
            const wz = pz + Math.sin(ang) * rad;
            if (!isDeepRiverWater(wx, wz)) {
              this.companionTargetX = wx;
              this.companionTargetZ = wz;
            }
            this.companionStateTimer = 2.8 + Math.random() * 2.4;
          } else {
            this.companionState = 'idle_look';
            this.companionTargetX = cx;
            this.companionTargetZ = cz;
            this.companionStateTimer = 2.4 + Math.random() * 2.2;
          }
        }
      }

      const toTgtX = this.companionTargetX - cx;
      const toTgtZ = this.companionTargetZ - cz;
      const distToTgt = Math.hypot(toTgtX, toTgtZ);
      const desiredSpeed =
        this.companionState === 'catch_up_run'
          ? Math.min(8.4, 5.2 + (distToPlayer - 2.0) * 1.15)
          : distToTgt > 0.25
            ? 2.05
            : 0;

      if (desiredSpeed > 0.05 && distToTgt > 0.14) {
        const step = Math.min(distToTgt, desiredSpeed * dt);
        const nx = cx + (toTgtX / distToTgt) * step;
        const nz = cz + (toTgtZ / distToTgt) * step;
        if (!isDeepRiverWater(nx, nz)) {
          cx = nx;
          cz = nz;
          this.companion.root.position.x = cx;
          this.companion.root.position.z = cz;
        }
        const runYaw = Math.atan2(toTgtX, toTgtZ);
        let yDiff = runYaw - this.companionYaw;
        while (yDiff > Math.PI) yDiff -= Math.PI * 2;
        while (yDiff < -Math.PI) yDiff += Math.PI * 2;
        this.companionYaw += yDiff * Math.min(1, dt * 8.5);
      } else {
        // Casually glance toward the player or nearby surroundings while idling
        const lookYaw = Math.atan2(px - cx, pz - cz) + Math.sin(elapsed * 0.45) * 0.55;
        let yDiff = lookYaw - this.companionYaw;
        while (yDiff > Math.PI) yDiff -= Math.PI * 2;
        while (yDiff < -Math.PI) yDiff += Math.PI * 2;
        this.companionYaw += yDiff * Math.min(1, dt * 3.0);
      }

      const targetCompY = getWalkableHeight(cx, cz);
      this.companion.root.position.y = THREE.MathUtils.damp(this.companion.root.position.y, targetCompY, 14, dt);
      this.companion.root.rotation.y = this.companionYaw;
      this.companion.lanternOrb.scale.setScalar(0.92 + Math.sin(elapsed * 6) * 0.12);

      const compSpeed = Math.min(
        10,
        Math.hypot(cx - this.prevCompanionX, cz - this.prevCompanionZ) / safeDt,
      );
      this.prevCompanionX = cx;
      this.prevCompanionZ = cz;

      const compCustom = this.syncCustomNpcOverlay(
        this.companion,
        this.companion.root,
        this.companion.body,
        'companion',
      );
      if (compCustom) {
        const compState: NpcMotionState =
          this.companionState === 'catch_up_run' && compSpeed > 3.2
            ? 'run'
            : compSpeed > 0.25
              ? 'walk'
              : 'idle';
        compCustom.update(dt, elapsed, compState, 1.3, Math.max(0.85, compSpeed / 2.4));
      } else {
        animateHumanoidRig(this.companion.skeleton, {
          dt,
          elapsed: elapsed + 1.3,
          speed: compSpeed,
          maxSpeed: 7.8,
          turnRate: 0,
          weaponCategory: 'staff',
          levitating: false,
        });
      }

      if (!this.cutscene && !this.playerDead && !this.forgeOpen) {
        this.companionFireCooldown -= dt;
        if (this.companionFireCooldown <= 0) {
          let nearest: ActiveEnemy | null = null;
          let bestDist = 14.5;
          for (const e of this.enemies) {
            if (!e.alive || !e.skyDropped) continue;
            const d = Math.hypot(e.rig.root.position.x - cx, e.rig.root.position.z - cz);
            if (d < bestDist) {
              bestDist = d;
              nearest = e;
            }
          }
          if (nearest) {
            this.companionFireCooldown = 3.2;
            const dx = nearest.rig.root.position.x - cx;
            const dz = nearest.rig.root.position.z - cz;
            const len = Math.max(0.1, Math.hypot(dx, dz));
            this.spawnProjectile(cx, cz, (dx / len) * 17, (dz / len) * 17, 15, true);
            this.spawnSparks(cx, this.companion.root.position.y + 1.5, cz, 0x52eeff, 5);
          } else {
            this.companionFireCooldown = 0.6;
          }
        }
      }
    }

    // --- PRE-RECRUITMENT COMPANION (Lyra in Hollowbrook) ---
    if (this.preRecruitCompanion && this.preRecruitCompanion.root.visible) {
      const preCompDist = Math.hypot(
        this.preRecruitCompanion.root.position.x - this.wanderer.root.position.x,
        this.preRecruitCompanion.root.position.z - this.wanderer.root.position.z,
      );
      if (preCompDist <= 56) {
        const customLyra = this.syncCustomNpcOverlay(
          this.preRecruitCompanion,
          this.preRecruitCompanion.root,
          this.preRecruitCompanion.body,
          'companion',
        );
        if (customLyra) {
          customLyra.update(dt, elapsed, 'idle', 0.6, 1);
        } else {
          animateHumanoidRig(this.preRecruitCompanion.skeleton, {
            dt,
            elapsed: elapsed + 0.6,
            speed: 0,
            maxSpeed: 7.8,
            turnRate: 0,
            weaponCategory: 'staff',
            levitating: false,
          });
        }
      }
    }

    // --- ANIMATE NEARBY REGION NPCS (3-Zone Distance Throttling: <=35u 60fps, 35..80u 4-frame stagger, >80u paused) ---
    for (let npcIdx = 0; npcIdx < this.activeNpcs.length; npcIdx++) {
      const npc = this.activeNpcs[npcIdx];
      const distToPlayer = Math.hypot(
        npc.root.position.x - this.wanderer.root.position.x,
        npc.root.position.z - this.wanderer.root.position.z,
      );
      if (distToPlayer > 80) {
        npc.root.visible = false;
        continue;
      }
      npc.root.visible = true;

      let npcStepDt = dt;
      if (distToPlayer > 35) {
        const accum = ((npc.root.userData.accumDt as number | undefined) ?? 0) + dt;
        if ((this.frameCounter + npcIdx) % 4 !== 0) {
          npc.root.userData.accumDt = accum;
          continue;
        }
        npcStepDt = Math.min(0.2, accum);
        npc.root.userData.accumDt = 0;
      } else if (npc.root.userData.accumDt) {
        npcStepDt = Math.min(0.12, dt + (npc.root.userData.accumDt as number));
        npc.root.userData.accumDt = 0;
      }

      const slot: NpcSlot =
        npc.npcSlot ??
        (npc.role === 'blacksmith'
          ? 'blacksmith'
          : npc.role === 'reeve'
            ? 'guard'
            : npc.role === 'mage'
              ? 'elder'
              : 'villager');
      const customCtrl = this.syncCustomNpcOverlay(npc, npc.root, npc.skeleton.hips, slot);

      if (customCtrl) {
        const npcState: NpcMotionState =
          npc.role === 'blacksmith' || npc.role === 'mage' ? 'work' : 'idle';
        customCtrl.update(npcStepDt, elapsed, npcState, npc.phaseOffset, 1);
        if (npc.role === 'blacksmith' && npc.hammerImpactOffset && distToPlayer < 26) {
          const cycleCount = Math.floor((elapsed + npc.phaseOffset) * 0.92);
          if (npc.lastHammerCycle !== cycleCount) {
            npc.lastHammerCycle = cycleCount;
            _npcImpactWorld.copy(npc.hammerImpactOffset);
            npc.root.localToWorld(_npcImpactWorld);
            this.spawnSparks(_npcImpactWorld.x, _npcImpactWorld.y, _npcImpactWorld.z, 0xff9b38, 7);
          }
        }
      } else {
        const hammerStruck = animateNpcRig(npc, npcStepDt, elapsed, this.wanderer.root.position);
        if (hammerStruck && npc.hammerImpactOffset) {
          if (distToPlayer < 26) {
            _npcImpactWorld.copy(npc.hammerImpactOffset);
            npc.root.localToWorld(_npcImpactWorld);
            this.spawnSparks(_npcImpactWorld.x, _npcImpactWorld.y, _npcImpactWorld.z, 0xff9b38, 7);
          }
        }
      }
    }

    // =========================================================================
    // FULL 360° CAMERA SYSTEM: SPV (SKY-GAZE PITCH + SNAPBACK) & FPV VIEWMODEL
    // =========================================================================
    if (this.cutscene && this.hasCutsceneFocus) {
      this.wanderer.root.visible = true;
      this.fpvGroup.visible = false;
      const cutX = this.cutsceneFocus.x + Math.sin(elapsed * 0.24) * 7.8;
      const cutZ = this.cutsceneFocus.z + Math.cos(elapsed * 0.24) * 7.8;
      const cutGround = getWalkableHeight(cutX, cutZ);
      const focusGround = getWalkableHeight(this.cutsceneFocus.x, this.cutsceneFocus.z);
      _desiredCamPos.set(cutX, Math.max(focusGround + this.cutsceneFocus.y + 3.4, cutGround + 3.0), cutZ);
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _desiredCamPos.x, 3.6, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _desiredCamPos.y, 3.6, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _desiredCamPos.z, 3.6, dt);
      _lookTarget.set(this.cutsceneFocus.x, focusGround + this.cutsceneFocus.y, this.cutsceneFocus.z);
      this.camera.lookAt(_lookTarget);
    } else if (this.cameraMode === 'fpv') {
      this.wanderer.root.visible = false;
      this.fpvGroup.visible = true;
      const bob = playerSpeed > 0.35 ? Math.sin(elapsed * 11.2) * 0.055 : Math.sin(elapsed * 2.1) * 0.012;
      const eyeX = this.wanderer.root.position.x;
      const eyeY = this.wanderer.root.position.y + 1.68 + bob;
      const eyeZ = this.wanderer.root.position.z;
      this.camera.position.set(eyeX, eyeY, eyeZ);

      // Full spherical look direction (pitch < 0 looks straight up at sky, Moon, Sun, castles & peaks!)
      const elevAngle = -this.cameraPitch;
      const cosE = Math.cos(elevAngle);
      _fpvLookDir.set(
        -Math.sin(this.cameraYaw) * cosE,
        Math.sin(elevAngle),
        -Math.cos(this.cameraYaw) * cosE,
      );
      _lookTarget.set(eyeX + _fpvLookDir.x * 24, eyeY + _fpvLookDir.y * 24, eyeZ + _fpvLookDir.z * 24);
      this.camera.lookAt(_lookTarget);

      // Animate First-Person Weapon & Glowing Spell Gauntlet (Distinct Multi-Hit Combos & Weapon Fighting Styles!)
      const guardLift = this.isGuarding ? 0.24 : 0;
      const chargePull = this.isChargingAttack ? Math.min(1, this.attackChargeTimer / 0.55) * 0.24 : 0;
      let fpvOffX = 0;
      let fpvOffY = 0;
      let fpvOffZ = 0;
      let fpvRotX = 0;
      let fpvRotY = 0;
      let fpvRotZ = 0;

      if (attackProgress >= 0) {
        const s = Math.sin(attackProgress * Math.PI);
        const sweep = attackProgress * 2 - 1; // -1 -> +1 across strike
        const wCat = this.lastAttackCategory;
        const cStep = this.comboStep || 1;
        if (this.lastAttackVariant === 'parry_riposte') {
          // Piercing golden forward riposte lunge!
          fpvOffX = -0.18 * s;
          fpvOffY = 0.08 * s;
          fpvOffZ = -0.44 * s;
          fpvRotX = -1.35 * s;
          fpvRotY = -0.22 * s;
          fpvRotZ = 0.18 * s;
        } else if (this.lastAttackVariant === 'dodge_counter') {
          // Rising upward-diagonal counter cut!
          fpvOffX = -0.22 * sweep;
          fpvOffY = 0.24 * s;
          fpvOffZ = -0.28 * s;
          fpvRotX = -0.95 * s;
          fpvRotY = -0.75 * sweep;
          fpvRotZ = 1.1 * s;
        } else if (wCat === 'spear' && cStep !== 3 && !this.lastAttackWasHeavy) {
          // Linear piercing spear thrust forward!
          fpvOffX = -0.08 * s;
          fpvOffY = (cStep === 2 ? 0.1 : -0.02) * s;
          fpvOffZ = -0.46 * s;
          fpvRotX = -1.25 * s;
          fpvRotY = -0.12 * s;
        } else if (wCat === 'dagger') {
          // Rapid alternating cross-slashes!
          const dir = cStep === 2 ? -1 : 1;
          fpvOffX = -0.32 * dir * s;
          fpvOffY = -0.06 * s;
          fpvOffZ = -0.26 * s;
          fpvRotX = -0.88 * s;
          fpvRotY = -1.05 * dir * s;
          fpvRotZ = 1.15 * dir * s;
        } else if (this.lastAttackWasHeavy || cStep === 3) {
          // Heavy overhead cleaving slam / finisher!
          const windup = Math.max(0, 1 - attackProgress * 3.2);
          fpvOffX = -0.16 * s;
          fpvOffY = windup * 0.28 - s * 0.24;
          fpvOffZ = -0.26 * s + windup * 0.14;
          fpvRotX = windup * 0.85 - s * 1.65;
          fpvRotY = -0.45 * s;
          fpvRotZ = 0.42 * s;
        } else if (cStep === 2) {
          // Combo Hit 2: Reverse backhand sweep left-to-right!
          fpvOffX = 0.14 - sweep * 0.34;
          fpvOffY = -0.05 * s;
          fpvOffZ = -0.22 * s;
          fpvRotX = -0.72 * s;
          fpvRotY = 0.95 * s;
          fpvRotZ = -1.12 * s;
        } else {
          // Combo Hit 1: Forehand diagonal slash right-to-left!
          fpvOffX = -0.3 * s;
          fpvOffY = -0.1 * s;
          fpvOffZ = -0.2 * s;
          fpvRotX = -1.12 * s;
          fpvRotY = -0.92 * s;
          fpvRotZ = 0.95 * s;
        }
      }

      this.fpvWeaponPivot.position.set(
        0.42 + fpvOffX - guardLift * 0.16,
        -0.34 + bob * 0.45 + guardLift * 0.14 + fpvOffY,
        -0.62 + chargePull + fpvOffZ,
      );
      this.fpvWeaponPivot.rotation.set(
        0.18 + fpvRotX + chargePull * 0.85,
        -0.22 + fpvRotY + guardLift * 0.65,
        -0.14 + fpvRotZ + guardLift * 0.5,
      );

      const castLift = this.castAnimTimer > 0 ? Math.sin((1 - this.castAnimTimer / this.castAnimDuration) * Math.PI) : 0;
      this.fpvSpellHand.position.set(
        -0.4 + castLift * 0.14,
        -0.36 + bob * 0.4 + castLift * 0.16,
        -0.58 - castLift * 0.18,
      );
      this.fpvSpellRing.rotation.z = elapsed * (this.castAnimTimer > 0 ? 11.0 : 2.6);
      this.fpvSpellRing.scale.setScalar(1 + castLift * 0.55);
    } else {
      // SPV (Over-the-shoulder / 360° Free-Look Orbit with FULL Sky-Gaze Vertical Pitch!)
      this.wanderer.root.visible = true;
      this.fpvGroup.visible = false;

      const px = this.wanderer.root.position.x;
      const py = this.wanderer.root.position.y;
      const pz = this.wanderer.root.position.z;
      const pivotY = py + 1.65;

      // Positive pitch = look down from elevated angle; Negative pitch = tilt camera low & gaze UP at the sky!
      const cosP = Math.cos(this.cameraPitch);
      const sinP = Math.sin(this.cameraPitch);
      const orbitDist = this.cameraPitch < 0 ? THREE.MathUtils.lerp(8.6, 5.2, Math.min(1, -this.cameraPitch / 1.15)) : 8.6;

      // Slight right over-the-shoulder framing when looking up so character doesn't block the sky
      const shoulderOffset = this.cameraPitch < -0.15 ? 0.85 * Math.min(1, (-this.cameraPitch - 0.15) / 0.5) : 0;
      const rightX = Math.cos(this.cameraYaw);
      const rightZ = -Math.sin(this.cameraYaw);

      const camX = px + Math.sin(this.cameraYaw) * orbitDist * Math.max(0.28, cosP) + rightX * shoulderOffset;
      const camZ = pz + Math.cos(this.cameraYaw) * orbitDist * Math.max(0.28, cosP) + rightZ * shoulderOffset;
      const camGround = getWalkableHeight(camX, camZ);

      const rawCamY = pivotY + 0.55 + sinP * orbitDist;
      const minSafeY = camGround + (this.cameraPitch < 0 ? 0.58 : 1.45);
      const camY = Math.max(rawCamY, minSafeY);

      _desiredCamPos.set(camX, camY, camZ);
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _desiredCamPos.x, 9.5, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _desiredCamPos.y, 9.5, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _desiredCamPos.z, 9.5, dt);

      if (this.cameraPitch < -0.05) {
        // Looking UP: aim _lookTarget upward along the pitched ray so the sky, Moon/Sun & floating castles fill the screen!
        const upElev = -this.cameraPitch;
        const cUp = Math.cos(upElev);
        _lookTarget.set(
          px - Math.sin(this.cameraYaw) * cUp * 22 + rightX * shoulderOffset * 0.5,
          pivotY + Math.sin(upElev) * 24,
          pz - Math.cos(this.cameraYaw) * cUp * 22 + rightZ * shoulderOffset * 0.5,
        );
      } else {
        _lookTarget.set(px, pivotY, pz);
      }
      this.camera.lookAt(_lookTarget);
    }

    // Camera forward vector for unwatched perceptions (Hollow Trees & Shifting Stars)
    this.camera.getWorldDirection(_camForward);
    _camForward.y = 0;
    _camForward.normalize();

    for (const tree of this.currentRegion.hollowTrees) {
      _toObj.set(tree.root.position.x - this.camera.position.x, 0, tree.root.position.z - this.camera.position.z);
      if (_toObj.length() > 28) continue;
      _toObj.normalize();
      if (_camForward.dot(_toObj) < 0.28) {
        const targetYaw = Math.atan2(
          this.wanderer.root.position.x - tree.root.position.x,
          this.wanderer.root.position.z - tree.root.position.z,
        );
        let diff = targetYaw - tree.facePivot.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) > 0.14) {
          tree.facePivot.rotation.y += Math.sign(diff) * Math.min(Math.abs(diff), 2.6 * dt);
          if (!tree.hasTurnedOnce) {
            tree.hasTurnedOnce = true;
            this.treesTurnedCount += 1;
            this.audio.playTreeCreak();
          }
        }
      }
    }

    // ACT III SIGNATURE: Shifting Stars in Astral Grasslands move silently when unwatched!
    for (const star of this.currentRegion.shiftingStars) {
      _toObj.set(star.mesh.position.x - this.camera.position.x, 0, star.mesh.position.z - this.camera.position.z).normalize();
      if (_camForward.dot(_toObj) < 0.15) {
        star.angle += 0.24 * dt;
        star.mesh.position.set(
          Math.cos(star.angle) * star.radius,
          star.height,
          Math.sin(star.angle) * star.radius,
        );
        if (!star.shiftedOnce) {
          star.shiftedOnce = true;
          this.starsShiftedCount += 1;
        }
      }
    }

    this.updateProjectiles(dt);
    this.updateStarBeamsAndTethers(dt);
    this.updateEnemies(dt, elapsed);

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        s.mesh.visible = false;
        this.sparks.splice(i, 1);
        if (this.freeSparks.length < 96) {
          this.freeSparks.push(s);
        } else {
          this.scene.remove(s.mesh);
          (s.mesh.material as THREE.Material).dispose();
        }
      } else {
        s.vy -= 8.5 * dt;
        s.mesh.position.x += s.vx * dt;
        s.mesh.position.y = Math.max(0.08, s.mesh.position.y + s.vy * dt);
        s.mesh.position.z += s.vz * dt;
        (s.mesh.material as THREE.MeshBasicMaterial).opacity = s.life / s.maxLife;
      }
    }
  }

  private updateStarBeamsAndTethers(dt: number): void {
    const nowTime = this.clock.elapsedTime;
    for (let i = this.starBeams.length - 1; i >= 0; i--) {
      const b = this.starBeams[i];
      b.life -= dt;
      const elapsedBeam = b.maxLife - b.life;
      const beamMat = b.group.userData.beamMat as THREE.ShaderMaterial | undefined;
      const impactMat = b.group.userData.impactMat as THREE.ShaderMaterial | undefined;
      if (beamMat) beamMat.uniforms.uTime.value = nowTime;
      if (impactMat) impactMat.uniforms.uTime.value = nowTime;

      if (!b.triggered && elapsedBeam >= b.telegraphDelay) {
        b.triggered = true;
        if (beamMat) beamMat.uniforms.uOpacity.value = 0.95;
        if (impactMat) impactMat.uniforms.uOpacity.value = 1.0;
        this.applyStarBeamImpact(b.x, b.z, b.fromPlayer, b.damage);
      }
      if (b.life <= 0) {
        this.scene.remove(b.group);
        disposeObject3DTree(b.group);
        this.starBeams.splice(i, 1);
      } else if (b.triggered) {
        const frac = Math.max(0, b.life / 0.72);
        if (beamMat) beamMat.uniforms.uOpacity.value = frac * 0.92;
        if (impactMat) impactMat.uniforms.uOpacity.value = frac * 0.95;
        b.group.rotation.y += dt * 3.5;
      }
    }

    for (let i = this.tethers.length - 1; i >= 0; i--) {
      const t = this.tethers[i];
      t.life -= dt;
      if (t.life <= 0) {
        t.mesh.visible = false;
        this.tethers.splice(i, 1);
        if (this.freeTethers.length < 16) {
          this.freeTethers.push(t);
        } else {
          this.scene.remove(t.mesh);
          (t.mesh.material as THREE.Material).dispose();
        }
      } else {
        (t.mesh.material as THREE.MeshBasicMaterial).opacity = t.life / t.maxLife;
      }
    }
  }

  private resolvePlayerCollisions(): void {
    if (!this.currentRegion) return;
    const pos = this.wanderer.root.position;
    if (isInsideFrontierCorridor(pos.x, pos.z) && pos.x > CONTINENT_HALF_W - 24) {
      pos.x = THREE.MathUtils.clamp(pos.x, -CONTINENT_HALF_W + 18, FRONTIER_MAX_X - 18);
      pos.z = THREE.MathUtils.clamp(pos.z, FRONTIER_MIN_Z + 18, FRONTIER_MAX_Z - 18);
    } else {
      const maxX = CONTINENT_HALF_W - 18;
      const maxZ = CONTINENT_HALF_H - 18;
      pos.x = THREE.MathUtils.clamp(pos.x, -maxX, pos.x > 420 && pos.z < -128 && pos.z > -312 ? FRONTIER_MAX_X - 18 : maxX);
      pos.z = THREE.MathUtils.clamp(pos.z, -maxZ, maxZ);
    }

    // Physical Cosmic River depth boundary — guide players cleanly onto stone/rope/aqueduct bridges!
    if (isDeepRiverWater(pos.x, pos.z) && !isDeepRiverWater(this.prevPlayerX, this.prevPlayerZ)) {
      pos.x = this.prevPlayerX;
      pos.z = this.prevPlayerZ;
      if (!this.toast) {
        this.showToast('Deep Cosmic River — follow the glowing lantern path to a bridge!', 'cyan');
      }
    }

    // Unbroken Secret Walls act as solid walls until struck or interacted with
    for (const wall of this.currentRegion.secretWalls) {
      if (wall.broken) continue;
      const dx = pos.x - wall.x;
      const dz = pos.z - wall.z;
      const minD = wall.radius + 0.55;
      const d = Math.hypot(dx, dz);
      if (d < minD && d > 0.001) {
        const push = minD - d;
        pos.x += (dx / d) * push;
        pos.z += (dz / d) * push;
      }
    }

    for (const c of this.currentRegion.colliders) {
      const dx = pos.x - c.x;
      const dz = pos.z - c.z;
      const minD = c.r + 0.55;
      const d = Math.hypot(dx, dz);
      if (d < minD && d > 0.001) {
        const push = minD - d;
        pos.x += (dx / d) * push;
        pos.z += (dz / d) * push;
      }
    }
  }

  private updateProjectiles(dt: number): void {
    if (!this.currentRegion) return;
    const nowTime = this.clock.elapsedTime;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.z += p.vz * dt;
      // Keep flying projectiles floating naturally over hilly terrain!
      const gy = this.currentRegion.groundHeightAt(p.mesh.position.x, p.mesh.position.z);
      p.mesh.position.y = THREE.MathUtils.lerp(p.mesh.position.y, gy + 1.28, Math.min(1, dt * 10));
      p.mesh.rotation.y += 6.5 * dt;
      const shellMat = p.mesh.userData.shellMat as THREE.ShaderMaterial | undefined;
      if (shellMat) shellMat.uniforms.uTime.value = nowTime;
      const moteGroup = p.mesh.userData.moteGroup as THREE.Group | undefined;
      if (moteGroup) {
        moteGroup.rotation.y += dt * 9.5;
        moteGroup.rotation.x += dt * 4.5;
      }
      p.trailTimer -= dt;
      if (p.trailTimer <= 0) {
        p.trailTimer = 0.045;
        this.volumetricMagic.spawnTrailMote(
          p.mesh.position.x,
          p.mesh.position.y,
          p.mesh.position.z,
          p.colorHex,
          p.fromPlayer ? 0.95 : 0.78,
        );
      }

      let remove = p.life <= 0;

      if (p.fromPlayer && !remove) {
        for (const brazier of this.currentRegion.braziers) {
          const d = Math.hypot(
            brazier.root.position.x - p.mesh.position.x,
            brazier.root.position.z - p.mesh.position.z,
          );
          if (d < 1.35) {
            if (!brazier.lit) {
              brazier.lit = true;
              brazier.flameGroup.visible = true;
              brazier.light.intensity = 5.5;
              if (!this.progress.ignitedBraziers.includes(brazier.id)) {
                this.progress.ignitedBraziers.push(brazier.id);
                saveProgress(this.progress);
              }
              this.audio.playChime([440, 587.33, 739.99]);
              this.spawnSparks(brazier.root.position.x, 1.6, brazier.root.position.z, 0xff8c2b, 16);
              if (this.progress.region === 'rootbound_catacombs') {
                const allLit = this.currentRegion.braziers.every((b) => b.lit);
                if (allLit && !this.currentRegion.catacombGateOpen) {
                  this.currentRegion.catacombGateOpen = true;
                  this.audio.playAshBell();
                  this.showToast('Both Braziers Ignited — The Ossuary Gate Unseals!', 'cyan');
                }
              }
              this.emitHud();
            }
            remove = true;
            break;
          }
        }
      }

      if (p.fromPlayer && !remove) {
        // Player Ember Spark projectiles shatter Cracked / Illusionary Secret Walls!
        for (const wall of this.currentRegion.secretWalls) {
          if (wall.broken) continue;
          const d = Math.hypot(wall.x - p.mesh.position.x, wall.z - p.mesh.position.z);
          if (d < wall.radius + 0.9) {
            this.breakSecretWall(wall);
            remove = true;
            break;
          }
        }
      }

      if (p.fromPlayer && p.revealsMist) {
        this.currentRegion.acidParkour?.revealNear(p.mesh.position.x, p.mesh.position.z, 11, 8.0);
      }

      if (p.fromPlayer && !remove) {
        for (const enemy of this.enemies) {
          if (!enemy.alive) continue;
          if (p.hitIds && p.hitIds.has(enemy.spec.id)) continue;
          const d = Math.hypot(
            enemy.rig.root.position.x - p.mesh.position.x,
            enemy.rig.root.position.z - p.mesh.position.z,
          );
          if (d < (enemy.spec.isBoss ? 1.85 : enemy.spec.isMiniBoss ? 1.35 : 1.05)) {
            this.damageEnemy(enemy, p.damage, p.vx * 0.2, p.vz * 0.2, {
              isSpell: true,
              poiseDamage: p.staggerOnHit ? 70 : 48,
              attackerX: p.mesh.position.x,
              attackerZ: p.mesh.position.z,
            });
            if (p.staggerOnHit) {
              enemy.staggerTimer = Math.max(enemy.staggerTimer, 1.45);
            }
            if (p.piercing && p.hitIds) {
              p.hitIds.add(enemy.spec.id);
              this.spawnSparks(enemy.rig.root.position.x, 1.4, enemy.rig.root.position.z, p.colorHex, 7);
              continue;
            }
            remove = true;
            break;
          }
        }
      } else if (!p.fromPlayer && !remove) {
        const d = Math.hypot(
          this.wanderer.root.position.x - p.mesh.position.x,
          this.wanderer.root.position.z - p.mesh.position.z,
        );
        if (d < 0.95) {
          this.damagePlayer(p.damage);
          remove = true;
        }
      }

      if (remove) {
        this.volumetricMagic.spawnBurst(
          p.mesh.position.x,
          p.mesh.position.y - 0.5,
          p.mesh.position.z,
          p.colorHex,
          p.fromPlayer ? 2.1 : 1.7,
          'shockwave',
          0.38,
        );
        this.spawnSparks(p.mesh.position.x, p.mesh.position.y, p.mesh.position.z, p.colorHex, 6);
        this.scene.remove(p.mesh);
        disposeObject3DTree(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private animateEnemyRig(enemy: ActiveEnemy, dt: number, elapsed: number): void {
    const safeDt = Math.max(0.001, dt);
    const ex = enemy.rig.root.position.x;
    const ez = enemy.rig.root.position.z;
    if (enemy.skyDropped) {
      const targetEy = this.currentRegion?.groundHeightAt(ex, ez) ?? 0;
      enemy.rig.root.position.y = THREE.MathUtils.damp(enemy.rig.root.position.y, targetEy, 16, dt);
    }
    const speed = Math.min(18, Math.hypot(ex - enemy.prevX, ez - enemy.prevZ) / safeDt);
    enemy.prevX = ex;
    enemy.prevZ = ez;

    const windupRatio =
      enemy.telegraphTimer > 0 && enemy.telegraphMax > 0
        ? THREE.MathUtils.clamp(1 - enemy.telegraphTimer / enemy.telegraphMax, 0, 1)
        : 0;
    const strikeRecoil = enemy.strikeRecoilTimer > 0 ? THREE.MathUtils.clamp(enemy.strikeRecoilTimer / 0.36, 0, 1) : 0;
    const staggered = enemy.staggerTimer > 0 || enemy.guardBrokenTimer > 0;

    const slots = this.getEnemyNpcSlotCandidates(enemy.spec.kind);
    const customCtrl =
      slots.length > 0 ? this.syncCustomNpcOverlay(enemy, enemy.rig.root, enemy.rig.body, slots) : null;
    if (customCtrl) {
      const motion: NpcMotionState =
        enemy.telegraphTimer > 0 || enemy.strikeRecoilTimer > 0
          ? 'attack'
          : speed > 3.6
            ? 'run'
            : speed > 0.25
              ? 'walk'
              : 'idle';
      customCtrl.update(dt, elapsed, motion, enemy.spec.x * 0.13, Math.max(0.85, speed / 2.6));
    } else if (enemy.rig.skeleton) {
      animateHumanoidRig(enemy.rig.skeleton, {
        dt,
        elapsed,
        speed,
        maxSpeed: Math.max(2.2, enemy.spec.speed),
        turnRate: 0,
        hunched: enemy.rig.hunched,
        levitating: enemy.rig.levitating,
        hitFlinch: enemy.hitFlashTimer > 0 ? enemy.hitFlashTimer / 0.16 : 0,
        staggered,
        enemyWindupRatio: windupRatio,
        enemyStrikeRecoil: strikeRecoil,
        hasShield: Boolean(enemy.rig.shieldMesh),
        shieldRaised: enemy.guardRaised && !staggered,
      });
    } else if (enemy.rig.quadruped) {
      animateQuadrupedRig(
        enemy.rig.quadruped,
        dt,
        elapsed,
        speed,
        Math.max(3.0, enemy.spec.speed),
        windupRatio,
        staggered,
        0,
      );
    } else {
      // Cosmic floating bosses & winged bats: subtle hover + live cloth ribbons
      enemy.rig.body.position.y = Math.sin(elapsed * 2.2 + ex * 0.5) * 0.22;
      enemy.rig.body.rotation.z = staggered ? Math.sin(elapsed * 22) * 0.18 : THREE.MathUtils.damp(enemy.rig.body.rotation.z, 0, 8, dt);
      for (const cloth of enemy.rig.clothPanels) {
        updateClothPanel(cloth, {
          dt,
          elapsed,
          forwardSpeed: speed + 1.2,
          turnRate: 0,
          verticalVel: 0,
          attackSpinBurst: windupRatio > 0 || strikeRecoil > 0 ? 0.85 : 0,
        });
      }
    }
  }

  private updateEnemies(frameDt: number, elapsed: number): void {
    const px = this.wanderer.root.position.x;
    const pz = this.wanderer.root.position.z;
    const profile = QUALITY_TIER_PROFILES[this.resolvedTier];

    this.camera.updateMatrixWorld();
    _projScreenMatrix.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_projScreenMatrix);

    const isLowTier = this.resolvedTier === 'low';
    const maxVisibleBars = isLowTier ? 12 : 16;
    let visibleBarsCount = 0;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      // Dramatic 1.35s ragdoll / collapse death animation before dissolving & disposing!
      if (!enemy.alive) {
        if (enemy.rig.hpBar) {
          enemy.rig.hpBar.sprite.visible = false;
        }
        if (enemy.deathTimer > 0) {
          const prevDeathTimer = enemy.deathTimer;
          enemy.deathTimer += frameDt;
          const dp = Math.min(1, enemy.deathTimer / 1.35);
          const customOverlay = this.customNpcOverlays.get(enemy);
          if (customOverlay) {
            if (prevDeathTimer <= 0.02) customOverlay.controller.triggerDeath();
            customOverlay.controller.updateDeathCollapse(frameDt, dp);
          } else if (enemy.rig.skeleton) {
            animateHumanoidRig(enemy.rig.skeleton, {
              dt: frameDt,
              elapsed,
              speed: 0,
              maxSpeed: 1,
              turnRate: 0,
              deathProgress: dp,
            });
          } else if (enemy.rig.quadruped) {
            animateQuadrupedRig(enemy.rig.quadruped, frameDt, elapsed, 0, 1, 0, false, dp);
          } else {
            enemy.rig.body.rotation.x = dp * 1.1;
            enemy.rig.body.rotation.z = dp * 0.85;
            enemy.rig.body.position.y = -dp * 1.8;
            enemy.rig.body.scale.setScalar(Math.max(0.05, 1 - dp * 0.65));
          }
          if (enemy.deathTimer >= 1.35) {
            this.spawnSparks(
              enemy.rig.root.position.x,
              0.8,
              enemy.rig.root.position.z,
              enemy.spec.isBoss ? 0x62f0ff : 0x7b52c9,
              enemy.spec.isBoss ? 22 : 10,
            );
            if (customOverlay) {
              enemy.rig.root.remove(customOverlay.controller.root);
              customOverlay.controller.dispose();
              this.customNpcOverlays.delete(enemy);
            }
            if (enemy.rig.hpBar) {
              disposeOverheadHealthBar(enemy.rig.hpBar);
              enemy.rig.hpBar = undefined;
            }
            this.scene.remove(enemy.rig.root);
            disposeObject3DTree(enemy.rig.root);
            enemy.deathTimer = -1;
            this.enemies.splice(i, 1);
          }
        }
        continue;
      }

      // Distance-cull far continent enemies based on active graphics tier
      const farDist = Math.hypot(enemy.rig.root.position.x - px, enemy.rig.root.position.z - pz);
      const cullDist = Math.max(profile.enemyCullDist, enemy.spec.isBoss ? 78 : 0);
      if (farDist > cullDist) {
        enemy.rig.root.visible = false;
        if (enemy.rig.hpBar) enemy.rig.hpBar.sprite.visible = false;
        continue;
      }
      enemy.rig.root.visible = true;

      // Overhead health bar CanvasTexture updates & visibility restricted to <= 25u, inside Frustum, and capped at 12-16 nearby
      if (enemy.rig.hpBar) {
        _enemyWorldPos.set(
          enemy.rig.root.position.x,
          enemy.rig.root.position.y + 1.6,
          enemy.rig.root.position.z,
        );
        const barDistLimit = isLowTier ? 18 : 25;
        const showBar =
          visibleBarsCount < maxVisibleBars &&
          farDist <= barDistLimit &&
          _frustum.containsPoint(_enemyWorldPos);
        enemy.rig.hpBar.sprite.visible = showBar;
        if (showBar) {
          visibleBarsCount++;
          updateOverheadHealthBar(enemy.rig.hpBar, enemy.hp / Math.max(1, enemy.maxHp));
        }
      }

      // 3-zone AI & AnimationMixer throttling: tighter radii on Low tier for steady 40+ FPS
      const pauseDist = isLowTier ? 52 : 80;
      const throttleDist = isLowTier ? 22 : 35;
      if (farDist > pauseDist) {
        continue;
      }
      let dt = Math.min(0.05, frameDt);
      if (farDist > throttleDist) {
        const accum = (enemy.accumDt ?? 0) + Math.min(0.05, frameDt);
        if ((this.frameCounter + i) % 4 !== 0) {
          enemy.accumDt = accum;
          continue;
        }
        dt = Math.min(0.05, accum);
        enemy.accumDt = 0;
      } else if (enemy.accumDt) {
        dt = Math.min(0.05, frameDt + enemy.accumDt);
        enemy.accumDt = 0;
      }

      enemy.chillTimer = Math.max(0, enemy.chillTimer - dt);
      enemy.guardBrokenTimer = Math.max(0, enemy.guardBrokenTimer - dt);
      enemy.staggerTimer = Math.max(0, enemy.staggerTimer - dt);
      enemy.buffTimer = Math.max(0, enemy.buffTimer - dt);
      enemy.strikeRecoilTimer = Math.max(0, enemy.strikeRecoilTimer - dt);
      if (enemy.archetype === 'shield_guard' && enemy.guardBrokenTimer <= 0 && enemy.staggerTimer <= 0) {
        enemy.guardRaised = true;
      }

      // Buff / Stagger ground halo visual
      if (enemy.rig.buffRing) {
        const mat = enemy.rig.buffRing.material as THREE.MeshBasicMaterial;
        if (enemy.guardBrokenTimer > 0 || enemy.staggerTimer > 0) {
          enemy.rig.buffRing.visible = true;
          mat.color.setHex(0xffe066);
          mat.opacity = 0.68;
          enemy.rig.buffRing.rotation.z = elapsed * 4.5;
        } else if (enemy.buffTimer > 0) {
          enemy.rig.buffRing.visible = true;
          mat.color.setHex(0xc27dff);
          mat.opacity = 0.55;
          enemy.rig.buffRing.rotation.z = -elapsed * 2.8;
        } else {
          enemy.rig.buffRing.visible = false;
        }
      }

      // Telegraph ground ring animation
      if (enemy.rig.telegraphRing) {
        if (enemy.telegraphTimer > 0 && enemy.telegraphMax > 0) {
          enemy.rig.telegraphRing.visible = true;
          const prog = 1 - enemy.telegraphTimer / enemy.telegraphMax;
          const tMat = enemy.rig.telegraphRing.material as THREE.MeshBasicMaterial;
          tMat.color.setHex(enemy.telegraphAction === 'caster_bolt' ? 0xc27dff : 0xff3b30);
          tMat.opacity = 0.32 + prog * 0.58;
          const ringScale = 0.55 + prog * (enemy.telegraphRadius / 2.2);
          enemy.rig.telegraphRing.scale.set(ringScale, ringScale, 1);
        } else {
          enemy.rig.telegraphRing.visible = false;
        }
      }

      if (enemy.hitFlashTimer > 0) {
        enemy.hitFlashTimer = Math.max(0, enemy.hitFlashTimer - dt);
        const flashOn = enemy.hitFlashTimer > 0;
        for (const mat of enemy.rig.flashMaterials) {
          mat.emissive.setHex(flashOn ? 0xffffff : enemy.chillTimer > 0 ? 0x1b6680 : 0x000000);
          mat.emissiveIntensity = flashOn ? 0.65 : enemy.chillTimer > 0 ? 0.35 : 0;
        }
      }

      if (enemy.rig.leftWing && enemy.rig.rightWing) {
        const flap = Math.sin(elapsed * 12) * 0.65;
        enemy.rig.leftWing.rotation.z = flap;
        enemy.rig.rightWing.rotation.z = -flap;
      }

      if (enemy.rig.crown) {
        enemy.rig.crown.rotation.y = elapsed * 1.4;
      }

      if (enemy.rig.halo) {
        enemy.rig.halo.rotation.z = elapsed * 2.2;
      }

      if (enemy.rig.outerRings) {
        enemy.rig.outerRings.rotation.y = elapsed * (enemy.spec.kind === 'hollow_sun' ? 1.8 : 0.9);
        enemy.rig.outerRings.rotation.x = Math.sin(elapsed * 0.7) * 0.35;
      }

      enemy.timeSurgeTimer = Math.max(0, enemy.timeSurgeTimer - dt);

      // Dimension A: Sky-spawning enemies plummet from overhead castles when player nears!
      if (!enemy.skyDropped) {
        const dFlat = Math.hypot(px - enemy.rig.root.position.x, pz - enemy.rig.root.position.z);
        if (dFlat < 16) enemy.skyDropActive = true;
        if (enemy.skyDropActive) {
          const groundY = this.currentRegion?.groundHeightAt(enemy.rig.root.position.x, enemy.rig.root.position.z) ?? 0;
          enemy.rig.root.position.y = Math.max(groundY, enemy.rig.root.position.y - 16 * dt);
          if (enemy.rig.root.position.y <= groundY + 0.01) {
            enemy.rig.root.position.y = groundY;
            enemy.skyDropped = true;
            this.spawnSparks(enemy.rig.root.position.x, groundY + 0.5, enemy.rig.root.position.z, 0xb86bff, 10);
          }
        }
        this.animateEnemyRig(enemy, dt, elapsed);
        continue;
      }

      enemy.rig.root.position.x += enemy.vx * dt;
      enemy.rig.root.position.z += enemy.vz * dt;
      enemy.vx = THREE.MathUtils.damp(enemy.vx, 0, 8, dt);
      enemy.vz = THREE.MathUtils.damp(enemy.vz, 0, 8, dt);

      if (this.playerDead || this.forgeOpen || this.cutscene || this.pendingTransitionRegion) {
        this.animateEnemyRig(enemy, dt, elapsed);
        continue;
      }

      // Staggered enemies skip attacks until recovered (skeletal wobble driven by animateEnemyRig)
      if (enemy.staggerTimer > 0) {
        this.animateEnemyRig(enemy, dt, elapsed);
        continue;
      }

      const dx = px - enemy.rig.root.position.x;
      const dz = pz - enemy.rig.root.position.z;
      const dist = Math.hypot(dx, dz);

      if (enemy.spec.kind === 'gravekeeper' && this.currentRegion && !this.currentRegion.catacombGateOpen) {
        this.animateEnemyRig(enemy, dt, elapsed);
        continue;
      }
      if (enemy.spec.kind === 'mirror_wanderer' && pz > 4.0) {
        this.animateEnemyRig(enemy, dt, elapsed);
        continue;
      }

      // Dormant Bosses / Magma Golems
      if (enemy.dormant) {
        if (enemy.spec.kind === 'frost_golem' && dist <= 1.45) {
          enemy.dormant = false;
          enemy.spec.aggroRange = 22;
          this.audio.playFrostShatter();
          this.spawnSparks(enemy.rig.root.position.x, enemy.rig.root.position.y + 1.8, enemy.rig.root.position.z, 0x62f2ff, 26);
          this.triggerCutscene(
            'boss_intro_frost_golem',
            'boss_intro',
            enemy.spec.bossName ?? 'The Frost Golem',
            enemy.spec.bossSubtitle ?? 'Warden of the Great Frozen Tomb',
            enemy.spec.bossName ?? 'The Frost Golem',
            'cyan',
            enemy.spec.cutsceneLines ?? [
              'Ancient ice fractures beneath your boots as the colossal Frost Golem rises!',
            ],
            { x: enemy.rig.root.position.x, y: 2.3, z: enemy.rig.root.position.z },
          );
          this.emitHud();
        }
        this.animateEnemyRig(enemy, dt, elapsed);
        continue;
      }

      // Frost Golem 50% HP Purge State (Restores Energy Gauge + Spawns Frost Minions from Back!)
      if (enemy.spec.kind === 'frost_golem') {
        if (!enemy.purgeCooldownUsed && enemy.hp <= enemy.maxHp * 0.5) {
          enemy.purgeCooldownUsed = true;
          enemy.purgeActive = true;
          enemy.purgeProgress = 0;
          enemy.minionSpawnTimer = 0.35;
          this.audio.playFrostShatter();
          this.showCombatCallout('FROST PURGE — MINIONS EMERGE!', 'cyan');
        }
        if (enemy.purgeActive) {
          enemy.purgeProgress = Math.min(100, (enemy.purgeProgress ?? 0) + dt * 21);
          enemy.minionSpawnTimer = (enemy.minionSpawnTimer ?? 0) - dt;
          if (enemy.minionSpawnTimer <= 0) {
            enemy.minionSpawnTimer = 1.5;
            const liveMinions = this.enemies.filter((e) => e.alive && e.spec.kind === 'frost_minion').length;
            if (liveMinions < 3) {
              const yaw = enemy.rig.root.rotation.y;
              const mx = enemy.rig.root.position.x - Math.sin(yaw) * 1.6 + (Math.random() - 0.5) * 1.5;
              const mz = enemy.rig.root.position.z - Math.cos(yaw) * 1.6 + (Math.random() - 0.5) * 1.5;
              this.spawnEnemy(
                {
                  id: `frost_minion_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                  kind: 'frost_minion',
                  archetype: 'swarmer',
                  x: mx,
                  z: mz,
                  hp: 62,
                  damage: 13,
                  speed: 3.9,
                  aggroRange: 22,
                  attackRange: 2.0,
                },
                false,
              );
              this.spawnSparks(mx, enemy.rig.root.position.y + 1.5, mz, 0x62f2ff, 14);
            }
          }
          if ((enemy.purgeProgress ?? 0) >= 100) {
            enemy.purgeActive = false;
            this.volumetricMagic.spawnBurst(
              enemy.rig.root.position.x,
              enemy.rig.root.position.y + 1.0,
              enemy.rig.root.position.z,
              0x62f2ff,
              6.2,
              'ice',
              0.85,
            );
            this.audio.playFrostShatter();
            if (dist <= 6.2) {
              this.damagePlayer(26, enemy, true);
            }
          }
          this.animateEnemyRig(enemy, dt, elapsed);
          continue;
        }
      }

      // Lava Queen Flame Volleys & Meteor Casts
      if (enemy.spec.kind === 'lava_queen') {
        if (this.currentRegion?.lavaQueenAuraShield && enemy.lavaQueenShield) {
          this.currentRegion.lavaQueenAuraShield.position.set(
            enemy.rig.root.position.x,
            enemy.rig.root.position.y + 1.85,
            enemy.rig.root.position.z,
          );
        }
        enemy.specialCooldown -= dt;
        if (enemy.specialCooldown <= 0 && dist < 18) {
          enemy.specialCooldown = enemy.lavaQueenShield ? 3.2 : 2.6;
          const baseAng = Math.atan2(dx, dz);
          [-0.28, 0, 0.28].forEach((offset) => {
            const a = baseAng + offset;
            this.spawnProjectile(
              enemy.rig.root.position.x + Math.sin(a) * 1.4,
              enemy.rig.root.position.z + Math.cos(a) * 1.4,
              Math.sin(a) * 12.2,
              Math.cos(a) * 12.2,
              21,
              false,
            );
          });
          this.audio.playEmberSpark();
        }
      }

      // Act V Frontier Boss Behaviors: Crypt Warden teleport, Cinder Colossus shield, Astral Sentinel starlight wave, Architect convergence volleys
      if (enemy.spec.kind === 'crypt_warden' && dist < 17) {
        enemy.cryptTeleportTimer = (enemy.cryptTeleportTimer ?? 5.0) - dt;
        if (enemy.cryptTeleportTimer <= 0) {
          enemy.cryptTeleportTimer = 5.2;
          const backAng = this.playerYaw + Math.PI + (Math.random() - 0.5) * 0.8;
          const tx = this.wanderer.root.position.x + Math.sin(backAng) * 3.8;
          const tz = this.wanderer.root.position.z + Math.cos(backAng) * 3.8;
          this.spawnSparks(enemy.rig.root.position.x, enemy.rig.root.position.y + 1.4, enemy.rig.root.position.z, 0xb86bff, 14);
          enemy.rig.root.position.set(tx, getWalkableHeight(tx, tz), tz);
          this.spawnSparks(tx, enemy.rig.root.position.y + 1.4, tz, 0xb86bff, 14);
          this.showCombatCallout('CRYPT WARDEN BLINKS!', 'amber');
        }
      } else if (enemy.spec.kind === 'cinder_colossus') {
        const sh = this.currentRegion?.frontierOutput?.cinderCoreShield;
        if (sh) {
          sh.visible = Boolean(enemy.moltenCoreShield);
          sh.position.set(enemy.rig.root.position.x, enemy.rig.root.position.y + 2.25, enemy.rig.root.position.z);
        }
      } else if (enemy.spec.kind === 'astral_sentinel') {
        const sh = this.currentRegion?.frontierOutput?.astralBarrierShield;
        if (sh) {
          sh.visible = Boolean(enemy.astralBarrier);
          sh.position.set(enemy.rig.root.position.x, enemy.rig.root.position.y + 2.0, enemy.rig.root.position.z);
        }
        enemy.starlightWaveTimer = (enemy.starlightWaveTimer ?? 3.4) - dt;
        if (enemy.starlightWaveTimer <= 0 && dist < 19) {
          enemy.starlightWaveTimer = 3.6;
          const baseAng = Math.atan2(dx, dz);
          [-0.32, 0, 0.32].forEach((offset) => {
            const a = baseAng + offset;
            this.spawnProjectile(
              enemy.rig.root.position.x + Math.sin(a) * 1.4,
              enemy.rig.root.position.z + Math.cos(a) * 1.4,
              Math.sin(a) * 13.5,
              Math.cos(a) * 13.5,
              24,
              false,
              { colorHex: 0xff66e0 },
            );
          });
        }
      } else if (enemy.spec.kind === 'architect_of_fractures') {
        enemy.specialCooldown -= dt;
        if (enemy.specialCooldown <= 0 && dist < 21) {
          const pCount = (enemy.architectPhase ?? 1) >= 3 ? 5 : 3;
          enemy.specialCooldown = (enemy.architectPhase ?? 1) >= 2 ? 2.5 : 3.2;
          const baseAng = Math.atan2(dx, dz);
          for (let k = 0; k < pCount; k++) {
            const a = baseAng + (k - (pCount - 1) * 0.5) * 0.28;
            this.spawnProjectile(
              enemy.rig.root.position.x + Math.sin(a) * 1.6,
              enemy.rig.root.position.z + Math.cos(a) * 1.6,
              Math.sin(a) * 13.0,
              Math.cos(a) * 13.0,
              23,
              false,
              { colorHex: k % 2 === 0 ? 0xd875ff : 0x52eeff },
            );
          }
        }
      }

      // Targeted Boss & Chokepoint Mini-Boss Intro Cutscene (first encounter)
      if ((enemy.spec.isBoss || enemy.spec.isMiniBoss) && dist < Math.min(20, enemy.spec.aggroRange + 2.5)) {
        const cutsceneKey = enemy.spec.isMiniBoss ? `miniboss_intro_${enemy.spec.id}` : `boss_intro_${enemy.spec.kind}`;
        if (!this.progress.seenCutscenes.includes(cutsceneKey)) {
          this.triggerCutscene(
            cutsceneKey,
            'boss_intro',
            enemy.spec.bossName ?? 'Ancient Guardian',
            enemy.spec.bossSubtitle ?? 'Guardian of Corruption',
            enemy.spec.bossName ?? 'Boss Encounter',
            enemy.spec.kind === 'hollow_sun' || enemy.spec.isMiniBoss
              ? 'amber'
              : enemy.spec.kind === 'hollow_moon' || enemy.spec.kind === 'faceless_king'
                ? 'cyan'
                : 'crimson',
            enemy.spec.cutsceneLines ?? [
              `${enemy.spec.bossName ?? 'An ancient guardian'} turns its corrupted gaze toward you.`,
              'Steel your blade, watch for telegraphed strikes, and unleash your Spell Wheel.',
            ],
            {
              x: enemy.rig.root.position.x,
              y: 2.3,
              z: enemy.rig.root.position.z,
            },
          );
          this.animateEnemyRig(enemy, dt, elapsed);
          continue;
        }
      }

      // Non-Blocking Mid-Combat Spoken Intro Taunts (Bosses, Roaming Celestial Mini-Bosses, Enemies & Companion Lyra)
      if (!enemy.voiceIntroSpoken && dist < Math.min(18, enemy.spec.aggroRange)) {
        enemy.voiceIntroSpoken = true;
        const bossBank = BOSS_COMBAT_LINES[enemy.spec.kind];
        if ((enemy.spec.isBoss || enemy.spec.isMiniBoss) && bossBank) {
          this.audio.playCombatVocal('boss_roar');
          this.voiceDirector.speakMidCombatLine(
            enemy.spec.bossName ?? 'Ancient Guardian',
            bossBank.intro,
            bossBank.profile,
            bossBank.accent,
            `boss_intro_line_${enemy.spec.kind}`,
            14000,
            true,
          );
        } else if (dist < 13) {
          if (Math.random() < 0.42) {
            this.audio.playCombatVocal('enemy_growl');
            const pool = ENEMY_TAUNTS[enemy.archetype] ?? ENEMY_TAUNTS.swarmer;
            this.voiceDirector.speakMidCombatLine(
              enemy.spec.bossName ??
                (enemy.archetype === 'shield_guard'
                  ? 'Hollow Shield-Guard'
                  : enemy.archetype === 'caster'
                    ? 'Acolyte of the Gaze'
                    : enemy.archetype === 'brute'
                      ? 'Ashen Brute'
                      : 'Mist Stalker'),
              this.voiceDirector.pickRandom(pool),
              'enemy',
              'crimson',
              `enemy_taunt_${enemy.archetype}`,
              12000,
            );
          } else if (this.companion) {
            this.voiceDirector.speakMidCombatLine(
              'Lantern-Keeper Lyra',
              this.voiceDirector.pickRandom(LYRA_BANTER.aggro),
              'lyra',
              'cyan',
              'lyra_aggro',
              15000,
            );
          }
        }
      }

      // Resolve Active Telegraphed Attack Wind-Up!
      if (enemy.telegraphTimer > 0) {
        if (this.companion && (enemy.spec.isBoss || enemy.spec.isMiniBoss) && enemy.telegraphTimer > enemy.telegraphMax * 0.72) {
          this.voiceDirector.speakMidCombatLine(
            'Lantern-Keeper Lyra',
            this.voiceDirector.pickRandom(LYRA_BANTER.bossWarn),
            'lyra',
            'amber',
            'lyra_boss_warn',
            13000,
          );
        }
        enemy.telegraphTimer -= dt;
        const yaw = Math.atan2(dx, dz);
        enemy.rig.root.rotation.y = yaw;
        if (enemy.telegraphTimer <= 0) {
          const action = enemy.telegraphAction;
          enemy.telegraphAction = 'none';
          const dmgMul = enemy.buffTimer > 0 ? 1.25 : 1.0;
          const ex = enemy.rig.root.position.x;
          const ey = enemy.rig.root.position.y;
          const ez = enemy.rig.root.position.z;

          if (action === 'brute_slam' || action === 'miniboss_sig1') {
            if (enemy.spec.kind === 'eclipse_conjoined') {
              // ECLIPSE CONJOINED SIGNATURE #1: SOLAR FLARE SLAM!
              this.audio.playSolarHeart();
              this.volumetricMagic.spawnBurst(ex, ey, ez, 0xff8a24, 5.4, 'shockwave', 0.82);
              this.spawnSparks(ex, ey + 0.8, ez, 0xffbe4a, 28);
              enemy.strikeRecoilTimer = 0.42;
              if (dist <= 5.5) {
                this.damagePlayer(Math.round(enemy.spec.damage * 1.45 * dmgMul), enemy, true);
              }
              this.showCombatCallout('SOLAR FLARE SLAM!', 'amber');
              enemy.attackCooldown = 1.85;
            } else if (enemy.spec.kind === 'crescent_herald') {
              // DARK CRESCENT HERALD SIGNATURE #1: SHADOW-STAR TELEPORT BLINK!
              this.audio.playRiftStep();
              this.volumetricMagic.spawnBurst(ex, ey + 0.5, ez, 0x9b6bff, 3.6, 'vortex', 0.68);
              const blinkAng = Math.atan2(dx, dz) + (Math.random() < 0.5 ? 1.25 : -1.25);
              const destX = px + Math.sin(blinkAng) * 6.8;
              const destZ = pz + Math.cos(blinkAng) * 6.8;
              const destY = this.currentRegion?.groundHeightAt(destX, destZ) ?? ey;
              enemy.rig.root.position.set(destX, destY, destZ);
              this.volumetricMagic.spawnBurst(destX, destY + 0.6, destZ, 0xffe482, 4.2, 'vortex', 0.72);
              const aim = Math.atan2(px - destX, pz - destZ);
              [-0.22, 0.22].forEach((off) => {
                const a = aim + off;
                this.spawnProjectile(
                  destX + Math.sin(a) * 1.4,
                  destZ + Math.cos(a) * 1.4,
                  Math.sin(a) * 13.0,
                  Math.cos(a) * 13.0,
                  Math.round(enemy.spec.damage * 0.9 * dmgMul),
                  false,
                );
              });
              this.showCombatCallout('SHADOW-STAR BLINK!', 'cyan');
              enemy.attackCooldown = 1.55;
            } else {
              this.audio.playBruteSlam();
              this.spawnSparks(ex, ey + 0.45, ez, 0xff5a36, 22);
              enemy.strikeRecoilTimer = 0.36;
              if (dist <= enemy.telegraphRadius + 0.65) {
                this.damagePlayer(Math.round(enemy.spec.damage * 1.35 * dmgMul), enemy, true);
              }
              enemy.attackCooldown = 1.9;
            }
          } else if (action === 'caster_bolt') {
            const nx = dx / Math.max(0.01, dist);
            const nz = dz / Math.max(0.01, dist);
            this.spawnProjectile(
              ex + nx * 1.1,
              ez + nz * 1.1,
              nx * 12.2,
              nz * 12.2,
              Math.round(enemy.spec.damage * dmgMul),
              false,
            );
            enemy.strikeRecoilTimer = 0.3;
            this.audio.playEmberSpark();
            enemy.attackCooldown = 2.05;
          } else if (action === 'swarmer_burst') {
            enemy.burstHitsLeft = 2;
            const nx = dx / Math.max(0.01, dist);
            const nz = dz / Math.max(0.01, dist);
            enemy.vx += nx * 11.5;
            enemy.vz += nz * 11.5;
            enemy.strikeRecoilTimer = 0.32;
            if (dist <= enemy.spec.attackRange + 1.2) {
              this.damagePlayer(Math.round(enemy.spec.damage * 0.85 * dmgMul), enemy, false);
            }
            enemy.attackCooldown = 0.38;
          } else if (action === 'miniboss_sig2') {
            const baseAng = Math.atan2(dx, dz);
            enemy.strikeRecoilTimer = 0.36;
            if (enemy.spec.kind === 'eclipse_conjoined') {
              // ECLIPSE CONJOINED SIGNATURE #2: LUNAR GRAVITY PULL!
              this.audio.playGravityThread();
              this.volumetricMagic.spawnBurst(ex, ey + 0.8, ez, 0x62e8ff, 4.8, 'vortex', 0.85);
              this.spawnTether(ex, ey + 1.8, ez, px, this.wanderer.root.position.y + 1.1, pz, 0x6ef6ff);
              if (dist > 2.4 && dist < 17) {
                const pullDist = Math.min(4.6, dist - 2.0);
                const nx = (ex - px) / Math.max(0.01, dist);
                const nz = (ez - pz) / Math.max(0.01, dist);
                this.wanderer.root.position.x += nx * pullDist;
                this.wanderer.root.position.z += nz * pullDist;
              }
              this.lunarSlowTimer = Math.max(this.lunarSlowTimer, 2.2);
              this.showCombatCallout('LUNAR GRAVITY PULL!', 'cyan');
              enemy.attackCooldown = 1.45;
            } else if (enemy.spec.kind === 'crescent_herald') {
              // DARK CRESCENT HERALD SIGNATURE #2: STARFALL VOLLEY!
              this.audio.playStarfall();
              this.volumetricMagic.spawnBurst(ex, ey + 1.6, ez, 0xffe680, 3.8, 'pillar', 0.72);
              this.spawnStarBeam(px, pz, false, Math.round(enemy.spec.damage * 1.15 * dmgMul), 0.78);
              this.spawnStarBeam(px + Math.sin(baseAng + 1.4) * 3.8, pz + Math.cos(baseAng + 1.4) * 3.8, false, Math.round(enemy.spec.damage * 0.95 * dmgMul), 0.92);
              [-0.36, -0.12, 0.12, 0.36].forEach((off) => {
                const a = baseAng + off;
                this.spawnProjectile(
                  ex + Math.sin(a) * 1.4,
                  ez + Math.cos(a) * 1.4,
                  Math.sin(a) * 12.6,
                  Math.cos(a) * 12.6,
                  Math.round(enemy.spec.damage * 0.85 * dmgMul),
                  false,
                );
              });
              this.showCombatCallout('STARFALL BARRAGE!', 'amber');
              enemy.attackCooldown = 1.75;
            } else if (enemy.archetype === 'caster') {
              [-0.3, 0, 0.3].forEach((off) => {
                const a = baseAng + off;
                this.spawnProjectile(
                  ex + Math.sin(a) * 1.3,
                  ez + Math.cos(a) * 1.3,
                  Math.sin(a) * 12.0,
                  Math.cos(a) * 12.0,
                  Math.round(enemy.spec.damage * dmgMul),
                  false,
                );
              });
              this.audio.playEmberSpark();
              enemy.attackCooldown = 1.65;
            } else {
              this.audio.playHeavyCleave();
              this.spawnProjectile(
                ex + Math.sin(baseAng) * 1.4,
                ez + Math.cos(baseAng) * 1.4,
                Math.sin(baseAng) * 13.5,
                Math.cos(baseAng) * 13.5,
                Math.round(enemy.spec.damage * 1.15 * dmgMul),
                false,
              );
              if (dist <= 4.1) {
                this.damagePlayer(Math.round(enemy.spec.damage * 1.2 * dmgMul), enemy, false);
              }
              enemy.attackCooldown = 1.65;
            }
          } else if (action === 'miniboss_sig3') {
            if (enemy.spec.kind === 'eclipse_conjoined') {
              // ECLIPSE CONJOINED SIGNATURE #3: TWIN ECLIPSE RING (Solar + Lunar Crossfire)
              this.audio.playLunarHeart();
              this.volumetricMagic.spawnBurst(ex, ey + 1.0, ez, 0xffaa3b, 4.4, 'shockwave', 0.72);
              this.volumetricMagic.spawnBurst(ex, ey + 1.0, ez, 0x62f0ff, 3.8, 'vortex', 0.72);
              const baseAng = Math.atan2(dx, dz);
              for (let k = 0; k < 6; k++) {
                const a = baseAng + (k / 6) * Math.PI * 2;
                this.spawnProjectile(
                  ex + Math.sin(a) * 1.5,
                  ez + Math.cos(a) * 1.5,
                  Math.sin(a) * 11.4,
                  Math.cos(a) * 11.4,
                  Math.round(enemy.spec.damage * 0.9 * dmgMul),
                  false,
                );
              }
              this.showCombatCallout('TWIN ECLIPSE NOVA!', 'amber');
              enemy.attackCooldown = 1.65;
            } else if (enemy.spec.kind === 'crescent_herald') {
              // DARK CRESCENT HERALD SIGNATURE #3: MIDNIGHT FOG SHROUD + FALLING STARS!
              this.audio.playGazePhaseShift();
              this.crescentFogTimer = 9.0;
              this.scene.fog = new THREE.FogExp2(0x0c0720, 0.032);
              this.volumetricMagic.spawnBurst(ex, ey + 0.8, ez, 0x7a4cff, 6.2, 'vortex', 0.95);
              this.spawnStarBeam(px, pz, false, Math.round(enemy.spec.damage * 1.1 * dmgMul), 0.75);
              this.showToast('Midnight Fog Shroud descends from the Dark Crescent!', 'crimson');
              enemy.attackCooldown = 1.5;
            } else if (enemy.archetype === 'caster') {
              this.spawnStarBeam(px, pz, false, Math.round(enemy.spec.damage * 1.2), 0.8);
              this.audio.playStarfall();
              enemy.attackCooldown = 1.5;
            } else {
              this.audio.playSupportBuff();
              for (const ally of this.enemies) {
                if (!ally.alive || ally === enemy) continue;
                const dAlly = Math.hypot(
                  ally.rig.root.position.x - ex,
                  ally.rig.root.position.z - ez,
                );
                if (dAlly < 16) {
                  ally.buffTimer = 6.0;
                  this.spawnTether(
                    ex,
                    ey + 1.6,
                    ez,
                    ally.rig.root.position.x,
                    ally.rig.root.position.y + 1.3,
                    ally.rig.root.position.z,
                    0xff7b42,
                  );
                }
              }
              this.showToast(`${enemy.spec.bossName ?? 'Warband Leader'} rallies nearby allies!`, 'crimson');
              enemy.attackCooldown = 1.5;
            }
          }
        }
        continue;
      }

      const effectiveAggro = this.shadowVeilTimer > 0 ? enemy.spec.aggroRange * 0.5 : enemy.spec.aggroRange;
      if (dist < effectiveAggro) {
        const yaw = Math.atan2(dx, dz);
        enemy.rig.root.rotation.y = yaw;
        const chillMul = enemy.chillTimer > 0 || this.lunarSlowTimer > 0 ? 0.45 : 1.0;
        const surgeMul = enemy.timeSurgeTimer > 0 ? 1.85 : 1.0;
        const buffMul = enemy.buffTimer > 0 ? 1.24 : 1.0;
        const speedMul = chillMul * surgeMul * buffMul;

        // ROLE-BASED SQUAD MOVEMENT AI
        if (enemy.archetype === 'swarmer') {
          // Swarmers circle around and flank behind the player's back!
          const behindYaw = this.playerYaw + Math.PI + enemy.strafeSign * 0.72;
          const idealDist = enemy.attackCooldown > 0.35 ? 4.4 : 1.4;
          const targetX = px + Math.sin(behindYaw) * idealDist;
          const targetZ = pz + Math.cos(behindYaw) * idealDist;
          const tx = targetX - enemy.rig.root.position.x;
          const tz = targetZ - enemy.rig.root.position.z;
          const td = Math.hypot(tx, tz);
          if (td > 0.45) {
            enemy.rig.root.position.x += (tx / td) * enemy.spec.speed * speedMul * dt;
            enemy.rig.root.position.z += (tz / td) * enemy.spec.speed * speedMul * dt;
          }
        } else if (enemy.archetype === 'caster') {
          // Ranged & Support Casters shelter behind frontline allies and keep ~9-11u distance!
          let shelterAlly: ActiveEnemy | null = null;
          let bestAllyDist = 14;
          for (const ally of this.enemies) {
            if (!ally.alive || ally === enemy || ally.archetype === 'caster') continue;
            const dA = Math.hypot(ally.rig.root.position.x - px, ally.rig.root.position.z - pz);
            if (dA < bestAllyDist) {
              bestAllyDist = dA;
              shelterAlly = ally;
            }
          }
          const nx = dx / Math.max(0.01, dist);
          const nz = dz / Math.max(0.01, dist);
          let moveX = 0;
          let moveZ = 0;
          if (shelterAlly) {
            // Stand 4.2 units behind the nearest frontline shield/brute!
            const ax = shelterAlly.rig.root.position.x - px;
            const az = shelterAlly.rig.root.position.z - pz;
            const al = Math.max(0.1, Math.hypot(ax, az));
            const desiredX = shelterAlly.rig.root.position.x + (ax / al) * 4.4;
            const desiredZ = shelterAlly.rig.root.position.z + (az / al) * 4.4;
            moveX = desiredX - enemy.rig.root.position.x;
            moveZ = desiredZ - enemy.rig.root.position.z;
          } else if (dist < 7.2) {
            moveX = -nx;
            moveZ = -nz;
          } else if (dist > 11.2) {
            moveX = nx;
            moveZ = nz;
          }
          const mLen = Math.hypot(moveX, moveZ);
          if (mLen > 0.6) {
            enemy.rig.root.position.x += (moveX / mLen) * enemy.spec.speed * speedMul * dt;
            enemy.rig.root.position.z += (moveZ / mLen) * enemy.spec.speed * speedMul * dt;
          }

          // Periodically cast Support Buff Beam onto nearby allies!
          enemy.supportBuffCooldown -= dt;
          if (enemy.supportBuffCooldown <= 0) {
            const unbuffed = this.enemies.find(
              (a) =>
                a.alive &&
                a !== enemy &&
                a.buffTimer <= 0.5 &&
                Math.hypot(a.rig.root.position.x - enemy.rig.root.position.x, a.rig.root.position.z - enemy.rig.root.position.z) < 14,
            );
            if (unbuffed) {
              enemy.supportBuffCooldown = 6.2;
              unbuffed.buffTimer = 5.5;
              this.audio.playSupportBuff();
              this.spawnTether(
                enemy.rig.root.position.x,
                1.6,
                enemy.rig.root.position.z,
                unbuffed.rig.root.position.x,
                1.3,
                unbuffed.rig.root.position.z,
                0xc27dff,
              );
            } else {
              enemy.supportBuffCooldown = 2.0;
            }
          }
        } else if (dist > enemy.spec.attackRange * 0.85) {
          // Shield Guards, Brutes & Bosses advance deliberately
          const guardWalkMul = enemy.archetype === 'shield_guard' && enemy.guardRaised ? 0.82 : 1.0;
          enemy.rig.root.position.x += (dx / Math.max(0.01, dist)) * enemy.spec.speed * speedMul * guardWalkMul * dt;
          enemy.rig.root.position.z += (dz / Math.max(0.01, dist)) * enemy.spec.speed * speedMul * guardWalkMul * dt;
        }

        // Chokepoint Mini-Boss 3-Signature Attack Rotation!
        if (enemy.spec.isMiniBoss) {
          enemy.specialCooldown -= dt;
          if (enemy.specialCooldown <= 0 && dist < 14.5) {
            enemy.specialCooldown = 4.6;
            const sig = enemy.miniBossCycle % 3;
            enemy.miniBossCycle += 1;
            if (sig === 0) {
              enemy.telegraphAction = 'miniboss_sig1';
              enemy.telegraphMax = 0.88;
              enemy.telegraphTimer = 0.88;
              enemy.telegraphRadius = 4.0;
            } else if (sig === 1) {
              enemy.telegraphAction = 'miniboss_sig2';
              enemy.telegraphMax = 0.7;
              enemy.telegraphTimer = 0.7;
              enemy.telegraphRadius = 3.2;
            } else {
              enemy.telegraphAction = 'miniboss_sig3';
              enemy.telegraphMax = 0.65;
              enemy.telegraphTimer = 0.65;
              enemy.telegraphRadius = 2.8;
            }
            continue;
          }
        }

        // Act II Boss Special: Faceless King
        if (enemy.spec.kind === 'faceless_king') {
          enemy.specialCooldown -= dt;
          if (enemy.specialCooldown <= 0 && dist < 16) {
            enemy.specialCooldown = 4.2;
            const baseAng = Math.atan2(dx, dz);
            [-0.26, 0, 0.26].forEach((offset) => {
              const a = baseAng + offset;
              this.spawnProjectile(
                enemy.rig.root.position.x + Math.sin(a) * 1.4,
                enemy.rig.root.position.z + Math.cos(a) * 1.4,
                Math.sin(a) * 11.5,
                Math.cos(a) * 11.5,
                16,
                false,
              );
            });
            this.audio.playAshBell();
          }
        }

        // ACT III BOSS SPECIAL: THE MIRROR WANDERER SPELL-MIRRORING AI
        if (enemy.spec.kind === 'mirror_wanderer') {
          enemy.specialCooldown -= dt;
          if (enemy.specialCooldown <= 0 && dist < 19) {
            enemy.specialCooldown = 3.2;
            const pool: ('ember' | 'frost' | 'starfall' | 'rift')[] = ['ember'];
            if (this.progress.hasFrostVeil) pool.push('frost');
            if (this.progress.hasStarfall) pool.push('starfall');
            if (this.progress.hasRiftStep) pool.push('rift');
            const chosen =
              Math.random() < 0.55 && pool.includes(this.lastPlayerSpell)
                ? this.lastPlayerSpell
                : pool[Math.floor(Math.random() * pool.length)];

            if (chosen === 'ember') {
              this.mirrorLastSpellLabel = 'Mirrored: Corrupted Ember Volley';
              const baseAng = Math.atan2(dx, dz);
              [-0.28, 0, 0.28].forEach((offset) => {
                const a = baseAng + offset;
                this.spawnProjectile(
                  enemy.rig.root.position.x + Math.sin(a) * 1.2,
                  enemy.rig.root.position.z + Math.cos(a) * 1.2,
                  Math.sin(a) * 12.5,
                  Math.cos(a) * 12.5,
                  18,
                  false,
                );
              });
              this.audio.playEmberSpark();
            } else if (chosen === 'frost') {
              this.mirrorLastSpellLabel = 'Mirrored: Crimson Frost Shatter';
              this.spawnSparks(enemy.rig.root.position.x, 1.5, enemy.rig.root.position.z, 0xe62e4d, 20);
              this.audio.playFrostVeil();
              if (dist < 6.2) this.damagePlayer(20);
            } else if (chosen === 'starfall') {
              this.mirrorLastSpellLabel = 'Mirrored: Void Starfall';
              this.audio.playStarfall();
              this.spawnStarBeam(px, pz, false, 24, 0.75);
              this.spawnStarBeam(px + (Math.random() - 0.5) * 4.5, pz + (Math.random() - 0.5) * 4.5, false, 22, 0.85);
            } else {
              this.mirrorLastSpellLabel = 'Mirrored: Shadow Rift Step';
              this.audio.playRiftStep();
              this.spawnSparks(enemy.rig.root.position.x, 1.4, enemy.rig.root.position.z, 0xe62e4d, 14);
              const flankAngle = Math.atan2(dx, dz) + (Math.random() < 0.5 ? 1.3 : -1.3);
              const nx = THREE.MathUtils.clamp(px + Math.sin(flankAngle) * 5.2, -10.5, 10.5);
              const nz = THREE.MathUtils.clamp(pz + Math.cos(flankAngle) * 5.2, -23.5, -1.0);
              enemy.rig.root.position.x = nx;
              enemy.rig.root.position.z = nz;
              this.spawnSparks(nx, 1.4, nz, 0xb86bff, 16);
            }
            this.emitHud();
          }
        }

        // ACT IV BOSS 1: THE HOLLOW MOON (Dream Distortion, Gravity Pull, Lunar Volley, Illusions)
        if (enemy.spec.kind === 'hollow_moon') {
          enemy.specialCooldown -= dt;
          if (enemy.specialCooldown <= 0 && dist < 24) {
            enemy.specialCooldown = 3.4;
            const roll = Math.random();
            if (roll < 0.4) {
              const baseAng = Math.atan2(dx, dz);
              [-0.4, -0.14, 0.14, 0.4].forEach((off) => {
                const a = baseAng + off;
                this.spawnProjectile(
                  enemy.rig.root.position.x + Math.sin(a) * 2.2,
                  enemy.rig.root.position.z + Math.cos(a) * 2.2,
                  Math.sin(a) * 11.5,
                  Math.cos(a) * 11.5,
                  18,
                  false,
                );
              });
              this.audio.playLunarHeart();
            } else if (roll < 0.75) {
              // Gravity Dream Pull + Telegraphed Lunar Beams
              this.spawnTether(
                enemy.rig.root.position.x,
                3.5,
                enemy.rig.root.position.z,
                px,
                1.4,
                pz,
                0x52eeff,
              );
              this.wanderer.root.position.x -= (dx / Math.max(0.1, dist)) * 2.2;
              this.wanderer.root.position.z -= (dz / Math.max(0.1, dist)) * 2.2;
              this.spawnStarBeam(px, pz, false, 22, 0.85);
              this.audio.playGravityThread();
              this.showToast('The Hollow Moon bends dream gravity!', 'cyan');
            } else {
              // Summon Memory Illusion if < 2 adds alive
              const adds = this.enemies.filter((e) => e.alive && !e.spec.isBoss).length;
              if (adds < 2) {
                this.spawnEnemy(
                  {
                    id: `moon_illusion_${Date.now()}`,
                    kind: 'moon_cursed_skeleton',
                    x: enemy.rig.root.position.x + (Math.random() < 0.5 ? -5 : 5),
                    z: enemy.rig.root.position.z + 4,
                    hp: 58,
                    damage: 14,
                    speed: 4.0,
                    aggroRange: 25,
                    attackRange: 2.1,
                  },
                  false,
                );
                this.showToast('The Hollow Moon conjures a Memory Illusion!', 'cyan');
              }
            }
          }
        }

        // ACT IV BOSS 2: THE HOLLOW SUN (Solar Explosions, Blinding Light, Time Acceleration)
        if (enemy.spec.kind === 'hollow_sun') {
          enemy.specialCooldown -= dt;
          if (enemy.specialCooldown <= 0 && dist < 24) {
            enemy.specialCooldown = 2.9;
            const roll = Math.random();
            if (roll < 0.42) {
              for (let k = 0; k < 6; k++) {
                const a = (k / 6) * Math.PI * 2 + elapsed;
                this.spawnProjectile(
                  enemy.rig.root.position.x + Math.sin(a) * 2.4,
                  enemy.rig.root.position.z + Math.cos(a) * 2.4,
                  Math.sin(a) * 12.2,
                  Math.cos(a) * 12.2,
                  19,
                  false,
                );
              }
              this.audio.playSolarHeart();
            } else if (roll < 0.74) {
              // Blinding Light Flare + Burning Celestial Beams
              this.solarBlindingTimer = 0.55;
              this.spawnStarBeam(px, pz, false, 25, 0.78);
              this.spawnStarBeam(px + 3.2, pz - 2.2, false, 22, 0.9);
              this.audio.playStarfall();
              this.showToast('The Hollow Sun unleashes Blinding Solar Light!', 'amber');
            } else {
              // Time Acceleration Surge!
              enemy.timeSurgeTimer = 2.6;
              this.spawnSparks(enemy.rig.root.position.x, 3.6, enemy.rig.root.position.z, 0xffd252, 20);
              this.audio.playAshBell();
              this.showToast('Time Acceleration! The Hollow Sun surges forward!', 'crimson');
            }
          }
        }

        // ACT IV TRUE FINAL BOSS: THE HOLLOW GAZE (3-Phase State Machine)
        if (enemy.spec.kind === 'hollow_gaze') {
          const hpFrac = enemy.hp / enemy.maxHp;
          const nextPhase: 1 | 2 | 3 = hpFrac <= 0.34 ? 3 : hpFrac <= 0.67 ? 2 : 1;
          if (nextPhase !== this.hollowGazePhase) {
            this.hollowGazePhase = nextPhase;
            this.audio.playGazePhaseShift();
            if (nextPhase === 2) {
              if (this.currentRegion?.gazeFractureChasm) this.currentRegion.gazeFractureChasm.visible = true;
              if (this.currentRegion?.gazeStitchedBridge) this.currentRegion.gazeStitchedBridge.visible = true;
              this.showToast('Phase II — The Unmaking! Arena fractured: use Reality Stitch (4) & Rift Step (3)!', 'crimson');
            } else if (nextPhase === 3) {
              this.scene.background = new THREE.Color(0x1f071c);
              this.scene.fog = new THREE.FogExp2(0x2e0924, 0.017);
              this.showToast('Phase III — The Last Dream! Unleash Lunar Heart (5), Solar Heart (6) & all spells!', 'cyan');
            }
            this.emitHud();
          }

          enemy.specialCooldown -= dt;
          if (enemy.specialCooldown <= 0 && dist < 28) {
            enemy.specialCooldown = this.hollowGazePhase === 3 ? 2.3 : this.hollowGazePhase === 2 ? 2.8 : 3.2;

            if (this.hollowGazePhase === 1) {
              // Phase 1 — The Forgotten: Memory Illusions + Sweeping Gaze Bolts
              const adds = this.enemies.filter((e) => e.alive && !e.spec.isBoss).length;
              if (adds < 2 && Math.random() < 0.5) {
                const kindPick: EnemyKind = Math.random() < 0.5 ? 'corrupted_wolf' : 'void_knight';
                this.spawnEnemy(
                  {
                    id: `gaze_mem_${Date.now()}`,
                    kind: kindPick,
                    x: (Math.random() < 0.5 ? -8 : 8),
                    z: -5,
                    hp: 65,
                    damage: 15,
                    speed: 4.2,
                    aggroRange: 28,
                    attackRange: 2.2,
                  },
                  false,
                );
                this.showToast('The Hollow Gaze summons a forgotten memory!', 'crimson');
              } else {
                const baseAng = Math.atan2(dx, dz);
                [-0.35, 0, 0.35].forEach((off) => {
                  const a = baseAng + off;
                  this.spawnProjectile(
                    enemy.rig.root.position.x + Math.sin(a) * 2.6,
                    enemy.rig.root.position.z + Math.cos(a) * 2.6,
                    Math.sin(a) * 12.5,
                    Math.cos(a) * 12.5,
                    20,
                    false,
                  );
                });
                this.audio.playEmberSpark();
              }
            } else if (this.hollowGazePhase === 2) {
              // Phase 2 — The Unmaking: Fractured Arena + Void Starfall Pillars
              this.spawnStarBeam(px, pz, false, 24, 0.78);
              this.spawnStarBeam(px + (Math.random() - 0.5) * 5, pz + (Math.random() - 0.5) * 5, false, 22, 0.88);
              this.audio.playStarfall();
            } else {
              // Phase 3 — The Last Dream: Collapsing Celestial Core (Dual Volley + Sky Beams)
              const baseAng = Math.atan2(dx, dz);
              [-0.42, -0.15, 0.15, 0.42].forEach((off) => {
                const a = baseAng + off;
                this.spawnProjectile(
                  enemy.rig.root.position.x + Math.sin(a) * 2.6,
                  enemy.rig.root.position.z + Math.cos(a) * 2.6,
                  Math.sin(a) * 13.5,
                  Math.cos(a) * 13.5,
                  21,
                  false,
                );
              });
              this.spawnStarBeam(px, pz, false, 24, 0.72);
              this.audio.playGazePhaseShift();
            }
          }
        }

        enemy.attackCooldown -= dt;
        // Swarmer 2nd burst strike follow-up!
        if (enemy.archetype === 'swarmer' && enemy.burstHitsLeft > 0 && enemy.attackCooldown <= 0) {
          enemy.burstHitsLeft -= 1;
          if (dist <= enemy.spec.attackRange + 1.1) {
            this.damagePlayer(Math.round(enemy.spec.damage * (enemy.buffTimer > 0 ? 1.1 : 0.85)), enemy, false);
          }
          // Hop back slightly after burst to keep circling
          const nx = dx / Math.max(0.01, dist);
          const nz = dz / Math.max(0.01, dist);
          enemy.vx -= nx * 7.5;
          enemy.vz -= nz * 7.5;
          enemy.strafeSign *= -1;
          enemy.attackCooldown = 1.65;
        } else if (dist <= enemy.spec.attackRange + (enemy.archetype === 'brute' ? 1.0 : 0) && enemy.attackCooldown <= 0) {
          if (enemy.archetype === 'caster') {
            // Telegraphed arcane orb cast
            enemy.telegraphAction = 'caster_bolt';
            enemy.telegraphMax = 0.55;
            enemy.telegraphTimer = 0.55;
            enemy.telegraphRadius = 2.0;
          } else if (enemy.archetype === 'brute') {
            // Slow, heavily telegraphed Ground Slam!
            enemy.telegraphAction = 'brute_slam';
            enemy.telegraphMax = 0.85;
            enemy.telegraphTimer = 0.85;
            enemy.telegraphRadius = 3.8;
          } else if (enemy.archetype === 'swarmer') {
            // Quick flank burst telegraph
            enemy.telegraphAction = 'swarmer_burst';
            enemy.telegraphMax = 0.36;
            enemy.telegraphTimer = 0.36;
            enemy.telegraphRadius = 2.1;
          } else {
            // Shield Guard / Boss melee strike (can be Parried!)
            enemy.attackCooldown = enemy.spec.isBoss ? 1.25 : 1.5;
            enemy.strikeRecoilTimer = 0.36;
            this.damagePlayer(Math.round(enemy.spec.damage * (enemy.buffTimer > 0 ? 1.25 : 1.0)), enemy, false);
          }
        }
      } else if (enemy.spec.roamRadius && enemy.spec.roamRadius > 0) {
        // Open-World Roaming Celestial Mini-Boss Patrol (figure-8 drift across hills & meadows!)
        const roamAng = elapsed * 0.24 + (enemy.spec.kind === 'crescent_herald' ? 2.1 : 0);
        const r = enemy.spec.roamRadius;
        const targetX = enemy.spec.x + Math.cos(roamAng) * r;
        const targetZ = enemy.spec.z + Math.sin(roamAng * 1.35) * r * 0.72;
        const rx = targetX - enemy.rig.root.position.x;
        const rz = targetZ - enemy.rig.root.position.z;
        const rDist = Math.hypot(rx, rz);
        if (rDist > 0.6) {
          const roamSpeed = enemy.spec.speed * 0.52;
          enemy.rig.root.position.x += (rx / rDist) * roamSpeed * dt;
          enemy.rig.root.position.z += (rz / rDist) * roamSpeed * dt;
          enemy.rig.root.rotation.y = Math.atan2(rx, rz);
        }
        // Subtle ambient volumetric aura trail so players spot roaming celestial entities from afar
        if (Math.random() < dt * 2.2) {
          const moteColor =
            enemy.spec.kind === 'eclipse_conjoined'
              ? Math.random() < 0.5
                ? 0xffa642
                : 0x62f0ff
              : 0xc28cff;
          this.volumetricMagic.spawnTrailMote(
            enemy.rig.root.position.x + (Math.random() - 0.5) * 1.6,
            enemy.rig.root.position.y + 1.8 + Math.random() * 1.2,
            enemy.rig.root.position.z + (Math.random() - 0.5) * 1.6,
            moteColor,
            1.25,
          );
        }
      }

      // Drive hierarchical skeletal, quadruped, and real-time vertex cloth simulation
      this.animateEnemyRig(enemy, dt, elapsed);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const dt = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.elapsedTime;

    // Live FPS measurement
    this.fpsAccumFrames += 1;
    this.fpsAccumTime += dt;
    if (this.fpsAccumTime >= 0.5) {
      this.currentFps = Math.max(1, Math.round(this.fpsAccumFrames / this.fpsAccumTime));
      this.fpsAccumFrames = 0;
      this.fpsAccumTime = 0;
    }

    // 3-second startup Auto-Detect hardware benchmark when preset is Auto
    if (!this.startupBenchDone && this.started) {
      this.startupBenchTime += dt;
      this.startupBenchFrames += 1;
      if (this.startupBenchTime >= 3.0) {
        this.startupBenchDone = true;
        const avgFps = this.startupBenchFrames / Math.max(0.1, this.startupBenchTime);
        if (this.graphicsSettings.qualityPreset === 'auto') {
          if (avgFps < 26 && this.resolvedTier !== 'low') {
            this.resolvedTier = stepTierDown(this.resolvedTier);
            this.autoDetectedTier = this.resolvedTier;
            this.applyGraphicsSettings(true);
          } else if (
            avgFps > 54 &&
            !this.isSoftwareGl &&
            (this.resolvedTier === 'low' || this.resolvedTier === 'medium')
          ) {
            this.resolvedTier = stepTierUp(this.resolvedTier);
            this.autoDetectedTier = this.resolvedTier;
            this.applyGraphicsSettings(true);
          }
        }
      }
    }

    // Dynamic Resolution Scaler (drops to 0.65 if FPS < 28 for 3s, recovers if FPS > 45 for 4s)
    if (this.graphicsSettings.dynamicResolution && !this.ps1LowRes && this.started) {
      if (this.currentFps < 28) {
        this.lowFpsTimer += dt;
        this.highFpsTimer = 0;
        if (this.lowFpsTimer >= 3.0 && this.dynamicScale > 0.65) {
          this.lowFpsTimer = 0;
          this.dynamicScale = Math.max(0.65, Number((this.dynamicScale - 0.1).toFixed(2)));
          this.applyResolution();
        }
      } else if (this.currentFps > 45 && this.dynamicScale < 1.0) {
        this.highFpsTimer += dt;
        this.lowFpsTimer = 0;
        if (this.highFpsTimer >= 4.0) {
          this.highFpsTimer = 0;
          this.dynamicScale = Math.min(1.0, Number((this.dynamicScale + 0.08).toFixed(2)));
          this.applyResolution();
        }
      } else {
        this.lowFpsTimer = Math.max(0, this.lowFpsTimer - dt * 0.5);
        this.highFpsTimer = Math.max(0, this.highFpsTimer - dt * 0.5);
      }
    }

    if (!this.contextLost) {
      this.updateSimulation(dt, elapsed);
      // Keep massive skybox strictly centered on camera every frame so distant horizons NEVER clip!
      if (this.currentRegion) {
        this.currentRegion.skyboxRig.group.position.copy(this.camera.position);
      }
      if (this.composer) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.14) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('pointerdown', this.handleFirstGestureUnlockBound);
    window.removeEventListener('touchstart', this.handleFirstGestureUnlockBound);
    window.removeEventListener('keydown', this.handleFirstGestureUnlockBound);
    window.removeEventListener('resize', this.handleResizeBound);
    window.removeEventListener('keydown', this.handleKeyDownBound);
    window.removeEventListener('keyup', this.handleKeyUpBound);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDownBound);
    window.removeEventListener('pointermove', this.handlePointerMoveBound);
    window.removeEventListener('pointerup', this.handlePointerUpBound);
    this.renderer.domElement.removeEventListener('contextmenu', this.handleContextMenuBound);

    if (this.bloomPass) {
      this.bloomPass.dispose();
      this.bloomPass = null;
    }
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
    }
    if (this.sceneEnvTexture) {
      this.sceneEnvTexture.dispose();
      this.sceneEnvTexture = null;
    }
    if (this.weatherPoints) {
      this.scene.remove(this.weatherPoints);
      this.weatherPoints.geometry.dispose();
      (this.weatherPoints.material as THREE.Material).dispose();
      this.weatherPoints = null;
    }

    this.disposeCustomNpcOverlays();
    for (const e of this.enemies) {
      if (e.rig.hpBar) {
        disposeOverheadHealthBar(e.rig.hpBar);
        e.rig.hpBar = undefined;
      }
      this.scene.remove(e.rig.root);
      disposeObject3DTree(e.rig.root);
    }
    this.enemies = [];
    for (const p of this.projectiles) {
      this.scene.remove(p.mesh);
      disposeObject3DTree(p.mesh);
    }
    this.projectiles = [];
    for (const b of this.starBeams) {
      this.scene.remove(b.group);
      disposeObject3DTree(b.group);
    }
    this.starBeams = [];
    for (const s of [...this.sparks, ...this.freeSparks]) {
      this.scene.remove(s.mesh);
      (s.mesh.material as THREE.Material).dispose();
    }
    this.sparks = [];
    this.freeSparks = [];
    for (const t of [...this.tethers, ...this.freeTethers]) {
      this.scene.remove(t.mesh);
      (t.mesh.material as THREE.Material).dispose();
    }
    this.tethers = [];
    this.freeTethers = [];

    if (this.currentRegion) {
      this.currentRegion.acidParkour?.dispose();
      this.scene.remove(this.currentRegion.group);
      disposeObject3DTree(this.currentRegion.group);
      this.currentRegion = null;
    }

    this.clearCustomWeaponMounts();
    this.gamepadManager.dispose();
    this.chunkManager.dispose();
    this.wildlifeManager.dispose();
    this.atmosphereFx.dispose();
    this.wildlifeRegistry.dispose();
    this.weaponRegistry.dispose();
    this.livingVillage.dispose();
    this.npcRegistry.dispose();
    this.volumetricMagic.dispose();
    this.voiceDirector.dispose();
    this.audio.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
