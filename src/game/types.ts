export type ActNumber = 1 | 2 | 3 | 4 | 5;

export type RegionId =
  | 'whispering_woods'
  | 'hermit_watchtower'
  | 'hollowbrook_village'
  | 'rootbound_catacombs'
  | 'mistveil_rivers'
  | 'thornwatch_highlands'
  | 'castle_hollow_kings'
  // Act III: The Shattered Heavens
  | 'astral_grasslands'
  | 'forgotten_observatory'
  | 'dim_upside_down'
  | 'dim_forgotten_village'
  | 'dim_endless_cathedral'
  // Act IV: The Last Dream
  | 'ashen_horizon'
  | 'moons_kingdom'
  | 'sunken_heaven'
  | 'the_eye_beyond'
  // Act V: The 100km Frontier Beyond the Forgotten Halls
  | 'sunken_mist_grove'
  | 'whispering_crypts'
  | 'obsidian_caldera'
  | 'astral_spire'
  | 'temple_first_dream';

export type WeaponId = 'damaged_sword' | 'moonlit_blade';

export type OreType = 'moonstone' | 'ember_ore' | 'ancient_iron' | 'void_crystal';

export interface OreInventory {
  moonstone: number;
  ember_ore: number;
  ancient_iron: number;
  void_crystal: number;
}

export type MagicSchool = 'elemental' | 'cosmic' | 'shadow' | 'reality';

export type SpellId =
  | 'ember_spark'
  | 'frost_veil'
  | 'starfall'
  | 'gravity_thread'
  | 'rift_step'
  | 'reality_stitch'
  | 'shadow_veil'
  | 'lunar_heart'
  | 'solar_heart';

export type EquipmentSlot =
  | 'main_weapon'
  | 'secondary_weapon'
  | 'head'
  | 'chest'
  | 'legs'
  | 'gloves'
  | 'magical_accessory'
  | 'spell_focus';

export type WeaponCategory =
  | 'sword'
  | 'greatsword'
  | 'dagger'
  | 'hammer'
  | 'spear'
  | 'staff'
  | 'ancient_relic';

export type ItemRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'celestial';

export type TrinketSource = 'chest' | 'quest_crafted' | 'boss';

export type PortalTheme = 'lunar' | 'solar' | 'eye' | 'astral' | 'crypt' | 'citadel' | 'forest';

export type EnemyArchetype = 'swarmer' | 'shield_guard' | 'caster' | 'brute' | 'boss';

export type CutsceneCategory =
  | 'boss_intro'
  | 'village_arrival'
  | 'biome_entry'
  | 'companion_join'
  | 'quest_start'
  | 'key_dialogue';

export interface CutsceneState {
  id: string;
  category: CutsceneCategory;
  title: string;
  subtitle: string;
  speaker: string;
  accent: 'cyan' | 'amber' | 'crimson' | 'violet';
  lines: string[];
  currentLine: number;
}

export interface TransitionVeilState {
  active: boolean;
  label: string;
  subtitle: string;
  tone: 'indigo' | 'cyan' | 'amber' | 'crimson' | 'violet';
}

export type BlacksmithId = 'brannick' | 'mira' | 'torven' | 'nameless';

export type VillageId = 'hollowbrook' | 'mistveil_landing' | 'thornwatch_outpost';

export interface VillageTrustMap {
  hollowbrook: number;
  mistveil_landing: number;
  thornwatch_outpost: number;
}

export type TrustTierIndex = 0 | 1 | 2 | 3 | 4;

export type WeatherType = 'clear' | 'fog' | 'rain' | 'celestial_storm' | 'ashfall';

export type TimeOfDayPhase = 'dawn' | 'dusk' | 'midnight' | 'eclipse';

export type EndingId = 'restored_dream' | 'eternal_dawn' | 'eternal_night' | 'first_dream';

export type NightOfAshThreatId =
  | 'cemetery_skeletons'
  | 'rogue_dark_mage'
  | 'approaching_troll'
  | 'abandoned_house_creatures'
  | 'nocturnal_curse'
  | 'hollow_fog'
  | 'emberfall';

export interface NightOfAshEvent {
  id: NightOfAshThreatId;
  title: string;
  description: string;
  warningText: string;
  phase: 'warning' | 'active';
  trustReward: number;
  remainingEnemies: number;
  totalEnemies: number;
}

export interface DialogueMessage {
  speaker: string;
  lines: string[];
  accent: 'cyan' | 'amber' | 'crimson' | 'violet';
}

export interface NearbyPrompt {
  id: string;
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
}

export interface BossStatus {
  name: string;
  subtitle: string;
  hp: number;
  maxHp: number;
  accent: 'crimson' | 'violet' | 'cyan' | 'amber';
  theme?: 'default' | 'frost' | 'fire';
  energy?: number;
  maxEnergy?: number;
  shieldActive?: boolean;
  purgeActive?: boolean;
  lastMirroredSpell?: string;
  phase?: 1 | 2 | 3;
  phaseTitle?: string;
}

export interface SavedProgress {
  schemaVersion?: string;
  appVersion?: string;
  updatedAt?: number;
  region: RegionId;
  weapon: WeaponId;
  weaponTier: number; // 0..6 (Ironbound Guild Tiers I-VI)
  armorTier: number; // 0..6
  armorDurability: number;
  // Core 6 Spells + Optional Shadow Veil + Celestial Hearts
  hasEmberSpark: boolean;
  hasFrostVeil: boolean;
  hasStarfall: boolean;
  hasGravityThread: boolean;
  hasRiftStep: boolean;
  hasRealityStitch: boolean;
  hasShadowVeil: boolean;
  // Mobile-First Spell Wheel & Default Rapid Spell
  activeSpell: SpellId;
  spellWheelSlots: [SpellId | null, SpellId | null, SpellId | null, SpellId | null];
  // Trinkets System (dedicated slot + owned trinkets from Chests, Quests/Craft, Bosses)
  equippedTrinket: string | null;
  ownedTrinkets: string[];
  // Optional Mage Encounters (6 total for Secret Ending)
  metMages: string[];
  // 8-Slot Equipment Loadout & Owned Items
  equippedGear: Partial<Record<EquipmentSlot, string>>;
  ownedGear: string[];
  // Multi-Village Trust (0-100) + synced villagerTrust
  villagerTrust: number;
  villageTrust: VillageTrustMap;
  moonShards: number;
  potions: number;
  ores: OreInventory;
  openedChests: string[];
  minedNodes: string[];
  ignitedBraziers: string[];
  alignedAnchors: string[];
  collectedMemories: string[];
  unlockedShrines: RegionId[];
  brokenWalls: string[];
  seenCutscenes: string[];
  companionRecruited: boolean;
  activeQuests: string[];
  completedQuests: string[];
  riverCausewayRaised: boolean;
  castleSecretOpened: boolean;
  observatoryVaultOpened: boolean;
  defeatedHollowStag: boolean;
  defeatedGravekeeper: boolean;
  defeatedFacelessKing: boolean;
  defeatedMirrorWanderer: boolean;
  defeatedHollowMoon: boolean;
  defeatedHollowSun: boolean;
  defeatedHollowGaze: boolean;
  postGamePortalsUnlocked: boolean;
  hasRoyalMemoryFragment: boolean;
  hasCelestialKey: boolean;
  hasLunarHeart: boolean;
  hasSolarHeart: boolean;
  eyeBeyondOpened: boolean;
  brannickTrustGiftClaimed: boolean;
  completedAshNights: number;
  discoveredLore: string[];
  hasHeartOfWinter: boolean;
  hasIceStaff: boolean;
  defeatedFrostGolem: boolean;
  defeatedLavaQueen: boolean;
  rescuedSlavesCount: number;
  unlockedCages: string[];
  cooledBraziers: string[];
  ferryUnlockedRivers: string[];
  achievements: string[];
  weather: WeatherType;
  timeOfDay: TimeOfDayPhase;
  chosenEnding: EndingId | null;
  dreamCycle: number;
  // Act V: 100km Frontier Progression
  echoingSporesCollected: string[];
  hasMistRod: boolean;
  defeatedCryptWarden: boolean;
  defeatedCinderColossus: boolean;
  defeatedAstralSentinel: boolean;
  defeatedArchitectOfFractures: boolean;
  hasPeaceBringer: boolean;
  mendedDimensionalTears: string[];
}

export interface ComputedPlayerStats {
  attackPower: number;
  maxHp: number;
  maxMana: number;
  manaRegenBonus: number;
  damageReduction: number;
  moveSpeedBonus: number;
  riftCooldownReduction: number;
  frostDurationBonus: number;
  thornDamage: number;
  // Trinket-driven modifiers
  manaCostMultiplier: number;
  cooldownMultiplier: number;
  healMultiplier: number;
  shardMultiplier: number;
  killHealHp: number;
  killHealMana: number;
  passiveRegen: number;
  revealsSecrets: boolean;
  critChance: number;
  // Combat Depth Expansion modifiers
  spellDamageMultiplier: number;
  heavyDamageMultiplier: number;
  parryWindowBonus: number;
  poiseDamageMultiplier: number;
}

export interface GamepadSettings {
  deadzone: number;
  invertY: boolean;
}

export interface HudSnapshot {
  started: boolean;
  hasSavedGame: boolean;
  act: ActNumber;
  region: RegionId;
  regionTitle: string;
  regionSubtitle: string;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  stamina: number;
  maxStamina: number;
  weapon: WeaponId;
  weaponTier: number;
  armorTier: number;
  armorDurability: number;
  hasEmberSpark: boolean;
  hasFrostVeil: boolean;
  hasStarfall: boolean;
  hasGravityThread: boolean;
  hasRiftStep: boolean;
  hasRealityStitch: boolean;
  hasShadowVeil: boolean;
  hasLunarHeart: boolean;
  hasSolarHeart: boolean;
  activeSpell: SpellId;
  unlockedSpells: SpellId[];
  spellWheelSlots: [SpellId | null, SpellId | null, SpellId | null, SpellId | null];
  spellCooldowns: Record<SpellId, number>;
  equippedTrinket: string | null;
  ownedTrinkets: string[];
  companionRecruited: boolean;
  activeQuests: string[];
  completedQuests: string[];
  brokenWallsCount: number;
  postGamePortalsUnlocked: boolean;
  eyeBeyondOpened: boolean;
  frostVeilActive: boolean;
  frostVeilTimer: number;
  realityStitchActive: boolean;
  realityStitchTimer: number;
  shadowVeilActive: boolean;
  shadowVeilTimer: number;
  lunarSlowActive: boolean;
  solarBlindingFlash: boolean;
  villagerTrust: number;
  villageTrust: VillageTrustMap;
  trustTierIndex: TrustTierIndex;
  trustTierName: string;
  survivorCount: number;
  moonShards: number;
  potions: number;
  ores: OreInventory;
  equippedGear: Partial<Record<EquipmentSlot, string>>;
  ownedGear: string[];
  stats: ComputedPlayerStats;
  metMages: string[];
  unlockedShrines: RegionId[];
  openedChestsCount: number;
  weather: WeatherType;
  timeOfDay: TimeOfDayPhase;
  dreamCycle: number;
  chosenEnding: EndingId | null;
  defeatedHollowStag: boolean;
  defeatedGravekeeper: boolean;
  defeatedFacelessKing: boolean;
  defeatedMirrorWanderer: boolean;
  defeatedHollowMoon: boolean;
  defeatedHollowSun: boolean;
  defeatedHollowGaze: boolean;
  hasRoyalMemoryFragment: boolean;
  hasCelestialKey: boolean;
  catacombGateOpen: boolean;
  riverCausewayRaised: boolean;
  castleSecretOpened: boolean;
  observatoryVaultOpened: boolean;
  braziersLit: number;
  braziersTotal: number;
  anchorsAligned: number;
  anchorsTotal: number;
  memoriesFound: number;
  treesTurnedCount: number;
  starsShiftedCount: number;
  villageLoopCycle: number;
  hollowGazePhase: 0 | 1 | 2 | 3;
  objective: string;
  nearbyPrompt: NearbyPrompt | null;
  boss: BossStatus | null;
  activeNightOfAsh: NightOfAshEvent | null;
  dialogue: DialogueMessage | null;
  cutscene: CutsceneState | null;
  transitionVeil: TransitionVeilState | null;
  forgeOpen: boolean;
  endingModalOpen: boolean;
  toast: { text: string; tone: 'cyan' | 'amber' | 'crimson' } | null;
  playerDead: boolean;
  // Combat Depth & Weapon Variety HUD state
  activeWeaponCategory: WeaponCategory;
  activeWeaponName: string;
  comboStep: 0 | 1 | 2 | 3;
  heavyChargeRatio: number; // 0..1 while holding attack
  isGuarding: boolean;
  isParryWindow: boolean;
  combatCallout: { text: string; tone: 'cyan' | 'amber' | 'crimson' } | null;
  battleSubtitle: {
    speaker: string;
    text: string;
    accent: 'cyan' | 'amber' | 'crimson' | 'violet';
  } | null;
  currentTrackTitle: string;
  act1Complete: boolean;
  act2Complete: boolean;
  act3Complete: boolean;
  act4Complete: boolean;
  cameraMode: 'spv' | 'fpv';
  worldCoordsLabel: string;
  // Additions 1-4 Progression, Stealth & Achievements
  hasHeartOfWinter: boolean;
  hasIceStaff: boolean;
  defeatedFrostGolem: boolean;
  defeatedLavaQueen: boolean;
  rescuedSlavesCount: number;
  achievements: string[];
  stealthAlertLevel: number; // 0..100 inside Volcano Citadel
  inVolcanoStealthZone: boolean;
  volcanoAlarmActive: boolean;
  cooledBraziersCount: number;
  achievementBanner: { id: string; title: string; subtitle: string } | null;
  // Addition #5: Graphics Presets & Performance Telemetry
  graphicsSettings: import('./performance').GraphicsSettings;
  perfTelemetry: import('./performance').PerformanceTelemetry | null;
  // Acid Parkour & DualShock Bluetooth Controller State
  gamepadActive: boolean;
  gamepadName: string;
  gamepadSettings: GamepadSettings;
  isSprintToggled: boolean;
  isStealthCrouched: boolean;
  lockedTargetName: string | null;
  acidFlash: boolean;
  nearAcidParkour: boolean;
  // Compass, Waypoint, Coordinates & Spirit Sight HUD State
  playerX: number;
  playerZ: number;
  headingDeg: number;
  coordsCompactLabel: string;
  spiritSightActive: boolean;
  questWaypoint: {
    label: string;
    region: RegionId;
    x: number;
    z: number;
    distanceUnits: number;
    bearingDeg: number;
    arrived: boolean;
  } | null;
}

export const REGION_META: Record<
  RegionId,
  {
    act: ActNumber;
    title: string;
    subtitle: string;
    skyColor: number;
    fogColor: number;
    fogDensity: number;
  }
> = {
  whispering_woods: {
    act: 1,
    title: 'Whispering Woods',
    subtitle: 'Act I · The Sleeping Forest',
    skyColor: 0x0b0c1e,
    fogColor: 0x0c0e24,
    fogDensity: 0.025,
  },
  hermit_watchtower: {
    act: 1,
    title: "Blue Hermit's Watchtower",
    subtitle: 'Act I · Sanctuary of Ember',
    skyColor: 0x0c1026,
    fogColor: 0x0f1530,
    fogDensity: 0.02,
  },
  hollowbrook_village: {
    act: 1,
    title: 'Hollowbrook Village',
    subtitle: 'Act I · Stone-Walled Hamlet',
    skyColor: 0x120f1e,
    fogColor: 0x161224,
    fogDensity: 0.021,
  },
  rootbound_catacombs: {
    act: 1,
    title: 'The Rootbound Catacombs',
    subtitle: 'Act I · Subterranean Crypt',
    skyColor: 0x070610,
    fogColor: 0x090714,
    fogDensity: 0.03,
  },
  mistveil_rivers: {
    act: 2,
    title: 'The Mistveil Rivers',
    subtitle: 'Act II · Fog-Covered Waterways',
    skyColor: 0x091322,
    fogColor: 0x0e1d30,
    fogDensity: 0.028,
  },
  thornwatch_highlands: {
    act: 2,
    title: 'Thornwatch Highlands',
    subtitle: 'Act II · Crags & Mountain Forge',
    skyColor: 0x100f24,
    fogColor: 0x181633,
    fogDensity: 0.021,
  },
  castle_hollow_kings: {
    act: 2,
    title: 'Castle of Hollow Kings',
    subtitle: 'Act II · Suspended Citadel',
    skyColor: 0x0d091c,
    fogColor: 0x170e2e,
    fogDensity: 0.02,
  },
  astral_grasslands: {
    act: 3,
    title: 'The Astral Grasslands',
    subtitle: 'Act III · Shifting Starlit Expanse',
    skyColor: 0x07071a,
    fogColor: 0x0d0d2b,
    fogDensity: 0.019,
  },
  forgotten_observatory: {
    act: 3,
    title: 'The Forgotten Observatory',
    subtitle: 'Act III · Vault of the Third Companion',
    skyColor: 0x090820,
    fogColor: 0x130e33,
    fogDensity: 0.02,
  },
  dim_upside_down: {
    act: 3,
    title: 'Upside-Down Kingdom',
    subtitle: 'Act III · Inverted Skies & Rising Rivers',
    skyColor: 0x0c0824,
    fogColor: 0x1a0e36,
    fogDensity: 0.021,
  },
  dim_forgotten_village: {
    act: 3,
    title: 'The Forgotten Village',
    subtitle: 'Act III · Frozen Looping Memory',
    skyColor: 0x140d1e,
    fogColor: 0x20152b,
    fogDensity: 0.022,
  },
  dim_endless_cathedral: {
    act: 3,
    title: 'The Endless Cathedral',
    subtitle: 'Act III · Ceilingless Nave of Eyes',
    skyColor: 0x0a0618,
    fogColor: 0x150c2b,
    fogDensity: 0.018,
  },
  ashen_horizon: {
    act: 4,
    title: 'The Ashen Horizon',
    subtitle: 'Act IV · Shattered Realities & Survivors’ Camp',
    skyColor: 0x170a18,
    fogColor: 0x261021,
    fogDensity: 0.019,
  },
  moons_kingdom: {
    act: 4,
    title: "The Moon's Kingdom",
    subtitle: 'Act IV · Silver Dreamscape of The Hollow Moon',
    skyColor: 0x090d24,
    fogColor: 0x11183b,
    fogDensity: 0.018,
  },
  sunken_heaven: {
    act: 4,
    title: 'The Sunken Heaven',
    subtitle: 'Act IV · Burning Furnace of The Hollow Sun',
    skyColor: 0x26120c,
    fogColor: 0x3b1a0e,
    fogDensity: 0.019,
  },
  the_eye_beyond: {
    act: 4,
    title: 'The Eye Beyond',
    subtitle: 'Act IV · Core of The Hollow Gaze',
    skyColor: 0x070412,
    fogColor: 0x140826,
    fogDensity: 0.016,
  },
  sunken_mist_grove: {
    act: 5,
    title: 'The Sunken Mist Grove',
    subtitle: '14 km Frontier · Foggy Swamp of the First Tear',
    skyColor: 0x071a18,
    fogColor: 0x0e2a26,
    fogDensity: 0.032,
  },
  whispering_crypts: {
    act: 5,
    title: 'Whispering Crypts & Shadow Hollow',
    subtitle: '34 km Frontier · Stronghold of the Hollowed Order',
    skyColor: 0x0a0d1f,
    fogColor: 0x161b33,
    fogDensity: 0.024,
  },
  obsidian_caldera: {
    act: 5,
    title: 'Obsidian Caldera & Ash Wastes',
    subtitle: '56 km Frontier · Ruins of the Volcanic Forge',
    skyColor: 0x1e090c,
    fogColor: 0x331214,
    fogDensity: 0.022,
  },
  astral_spire: {
    act: 5,
    title: 'The Astral Spire & Skyward Ruins',
    subtitle: '78 km Frontier · Floating Islands Beneath the Milky Way',
    skyColor: 0x14072b,
    fogColor: 0x29114a,
    fogDensity: 0.016,
  },
  temple_first_dream: {
    act: 5,
    title: 'Temple of the First Dream',
    subtitle: '100 km Frontier · Chamber of Echoes & Final Convergence',
    skyColor: 0x101836,
    fogColor: 0x1d2b57,
    fogDensity: 0.014,
  },
};
