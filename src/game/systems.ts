// Master Core Systems: 4 Magic Schools & Cooldowns, 8-Slot Gear, 12 Trinkets (3 Sources), Ironbound Guild, Trust Tiers & 4-Ending Evaluator

import type {
  BlacksmithId,
  ComputedPlayerStats,
  EndingId,
  EquipmentSlot,
  ItemRarity,
  MagicSchool,
  OreInventory,
  RegionId,
  SavedProgress,
  SpellId,
  TrinketSource,
  TrustTierIndex,
  VillageId,
  WeaponCategory,
} from './types';

export interface SpellDefinition {
  id: SpellId;
  name: string;
  shortName: string;
  school: MagicSchool;
  keyHint: string;
  manaCost: number;
  cooldown: number; // 0 = rapid-cast default spell (no cooldown)
  rapidCast?: boolean;
  mage: string;
  regionHint: string;
  description: string;
  optional?: boolean;
}

export const MAGIC_SCHOOL_META: Record<
  MagicSchool,
  { name: string; colorClass: string; borderClass: string; bgHex: string; accentHex: string; focus: string }
> = {
  elemental: {
    name: 'Elemental',
    colorClass: 'text-[#ff9c54]',
    borderClass: 'border-[#6e3d1e]',
    bgHex: '#26140c',
    accentHex: '#ff8a3d',
    focus: 'Ember ignition, frost barriers, environmental hazard control',
  },
  cosmic: {
    name: 'Cosmic',
    colorClass: 'text-[#62f0ff]',
    borderClass: 'border-[#256a82]',
    bgHex: '#0d2233',
    accentHex: '#4eeeff',
    focus: 'Starlight bombardment, gravity tethers, celestial manipulation',
  },
  shadow: {
    name: 'Shadow',
    colorClass: 'text-[#c38eff]',
    borderClass: 'border-[#543280]',
    bgHex: '#1b1133',
    accentHex: '#c082ff',
    focus: 'Stealth cloaking, ambush strikes, dimensional blinking',
  },
  reality: {
    name: 'Reality',
    colorClass: 'text-[#ffe082]',
    borderClass: 'border-[#7a5f26]',
    bgHex: '#241b0c',
    accentHex: '#ffd966',
    focus: 'Space mending, bridge knitting, fracture stabilization',
  },
};

export const SPELL_GRIMOIRE: SpellDefinition[] = [
  {
    id: 'ember_spark',
    name: 'Ember Spark',
    shortName: 'Ember',
    school: 'elemental',
    keyHint: 'F',
    manaCost: 10,
    cooldown: 0,
    rapidCast: true,
    mage: 'The Blue Hermit',
    regionHint: "Blue Hermit's Watchtower (Act I)",
    description: 'Rapid-cast flame bolt (0s CD) that burns foes, ignites ancient braziers, and shatters cracked walls.',
  },
  {
    id: 'frost_veil',
    name: 'Frost Veil',
    shortName: 'Frost',
    school: 'elemental',
    keyHint: 'G',
    manaCost: 24,
    cooldown: 8.0,
    mage: 'The River Seer',
    regionHint: 'The Mistveil Rivers (Act II)',
    description: 'Heavy spell (8s CD): Forms a crystalline frost barrier (-60% damage) and freezes blazing hazards.',
  },
  {
    id: 'gravity_thread',
    name: 'Gravity Thread',
    shortName: 'Gravity',
    school: 'cosmic',
    keyHint: '2',
    manaCost: 12,
    cooldown: 0,
    rapidCast: true,
    mage: 'The Starless One',
    regionHint: 'The Astral Grasslands (Act III)',
    description: 'Rapid-cast astral tether (0s CD) that aligns floating Gravity Anchors and yanks foes off balance.',
  },
  {
    id: 'starfall',
    name: 'Starfall',
    shortName: 'Starfall',
    school: 'cosmic',
    keyHint: '1',
    manaCost: 32,
    cooldown: 10.0,
    mage: 'The Starless One',
    regionHint: 'The Astral Grasslands (Act III)',
    description: 'Heavy spell (10s CD): Calls 3 sky-piercing celestial pillars onto nearby enemies for high AoE damage.',
  },
  {
    id: 'rift_step',
    name: 'Rift Step',
    shortName: 'Rift',
    school: 'shadow',
    keyHint: '3',
    manaCost: 16,
    cooldown: 4.5,
    mage: 'The Broken Twin',
    regionHint: 'Forgotten Village (Act III)',
    description: 'Shadow blink (4.5s CD): Phases 7.5 units forward through dimensional shadow with brief invulnerability.',
  },
  {
    id: 'reality_stitch',
    name: 'Reality Stitch',
    shortName: 'Stitch',
    school: 'reality',
    keyHint: '4',
    manaCost: 26,
    cooldown: 9.0,
    mage: 'The Broken Twin / The Unwritten',
    regionHint: 'Forgotten Village & Eye Beyond (Act III–IV)',
    description: 'Heavy spell (9s CD): Weaves luminous threads across void chasms, restoring fractured bridges & walkways.',
  },
  {
    id: 'shadow_veil',
    name: 'Shadow Veil',
    shortName: 'Shroud',
    school: 'shadow',
    keyHint: '7',
    manaCost: 24,
    cooldown: 11.0,
    mage: 'Keeper of Ash (Optional Mage)',
    regionHint: 'The Ashen Horizon (Act IV)',
    description: 'Heavy spell (11s CD): Cloaks you in shadow for 6s (halves enemy detection) and empowers next slash to 2.2x ambush damage.',
    optional: true,
  },
  {
    id: 'lunar_heart',
    name: 'Lunar Heart',
    shortName: 'Lunar',
    school: 'cosmic',
    keyHint: '5',
    manaCost: 28,
    cooldown: 14.0,
    mage: 'The Hollow Moon (Act IV Relic)',
    regionHint: "The Moon's Kingdom (Act IV)",
    description: 'Celestial invocation (14s CD): Unleashes silver lunar mist that slows all enemies by 55% for 6s.',
  },
  {
    id: 'solar_heart',
    name: 'Solar Heart',
    shortName: 'Solar',
    school: 'reality',
    keyHint: '6',
    manaCost: 28,
    cooldown: 14.0,
    mage: 'The Hollow Sun (Act IV Relic)',
    regionHint: 'The Sunken Heaven (Act IV)',
    description: 'Celestial invocation (14s CD): Detonates a golden solar shockwave dealing massive AoE fire damage.',
  },
];

export function getSpellById(id: SpellId): SpellDefinition {
  return SPELL_GRIMOIRE.find((s) => s.id === id) ?? SPELL_GRIMOIRE[0];
}

export function getUnlockedSpells(progress: SavedProgress): SpellId[] {
  const list: SpellId[] = [];
  if (progress.hasEmberSpark) list.push('ember_spark');
  if (progress.hasFrostVeil) list.push('frost_veil');
  if (progress.hasGravityThread) list.push('gravity_thread');
  if (progress.hasStarfall) list.push('starfall');
  if (progress.hasRiftStep) list.push('rift_step');
  if (progress.hasRealityStitch) list.push('reality_stitch');
  if (progress.hasShadowVeil) list.push('shadow_veil');
  if (progress.hasLunarHeart) list.push('lunar_heart');
  if (progress.hasSolarHeart) list.push('solar_heart');
  return list;
}

// =========================================================================
// TRINKETS SYSTEM (3 Distinct Sources: Chests, Quests/Crafts, Bosses)
// =========================================================================
export interface TrinketItem {
  id: string;
  name: string;
  source: TrinketSource;
  sourceDetail: string;
  rarity: ItemRarity;
  powerSummary: string;
  // Stat / passive modifiers
  attack?: number;
  maxHp?: number;
  maxMana?: number;
  manaRegen?: number;
  damageReduction?: number;
  moveSpeed?: number;
  frostDurationBonus?: number;
  manaCostMultiplier?: number;
  cooldownMultiplier?: number;
  healMultiplier?: number;
  shardMultiplier?: number;
  killHealHp?: number;
  killHealMana?: number;
  passiveRegen?: number;
  revealsSecrets?: boolean;
  critChance?: number;
  spellDamageBonus?: number;
  heavyDamageBonus?: number;
  parryWindowBonus?: number;
  poiseDamageBonus?: number;
}

export const TRINKET_SOURCE_META: Record<
  TrinketSource,
  { label: string; textClass: string; borderClass: string }
> = {
  chest: {
    label: 'Exploration Chest · Casual',
    textClass: 'text-[#7ae8b8]',
    borderClass: 'border-[#255947]',
  },
  quest_crafted: {
    label: 'Quest & Craft · Settlement',
    textClass: 'text-[#f2bc6d]',
    borderClass: 'border-[#7a5424]',
  },
  boss: {
    label: 'Boss & Mini-Boss Relic',
    textClass: 'text-[#ff8599]',
    borderClass: 'border-[#7d293a]',
  },
};

export const TRINKET_CATALOG: TrinketItem[] = [
  // 1. Casual Trinkets (Exploration Treasure Chests)
  {
    id: 'trinket_moss_lantern',
    name: 'Moss-Carved Lantern Charm',
    source: 'chest',
    sourceDetail: 'Whispering Woods Hidden Shrine Chest',
    rarity: 'uncommon',
    powerSummary: '+15% movement speed & gentle forest pathing.',
    moveSpeed: 0.15,
  },
  {
    id: 'trinket_dewdrop_phial',
    name: 'Dewdrop Phial Charm',
    source: 'chest',
    sourceDetail: 'Catacomb Secret Wall Chest',
    rarity: 'uncommon',
    powerSummary: '+25% Pale Dew healing & +15 Max HP.',
    healMultiplier: 1.25,
    maxHp: 15,
  },
  {
    id: 'trinket_moonglass_lens',
    name: 'Cracked Moon-Glass Lens',
    source: 'chest',
    sourceDetail: 'Whispering Woods Cave Chest',
    rarity: 'rare',
    powerSummary: 'Reveals shimmering dust on nearby Illusionary & Breakable Walls (+12 Max Mana).',
    revealsSecrets: true,
    maxMana: 12,
  },
  {
    id: 'trinket_tideworn_coin',
    name: 'Tideworn River Coin',
    source: 'chest',
    sourceDetail: 'Mistveil Rivers Submerged Chest',
    rarity: 'rare',
    powerSummary: '+35% Moon Shards gained from enemies & chests.',
    shardMultiplier: 1.35,
  },

  // 2. Quest & Crafted Trinkets (Elders, Reeves, Stewards, Craftspeople)
  {
    id: 'trinket_hearth_seal',
    name: 'Hollowbrook Hearth Seal',
    source: 'quest_crafted',
    sourceDetail: 'Elder Maren Favor — Hollowbrook Village',
    rarity: 'rare',
    powerSummary: '+35 Max HP & regenerates 2.5 HP/sec steadily.',
    maxHp: 35,
    passiveRegen: 2.5,
  },
  {
    id: 'trinket_ashward_signet',
    name: "Reeve's Ashward Signet",
    source: 'quest_crafted',
    sourceDetail: 'Reeve Aldric Quest — Defend Night of Ash',
    rarity: 'epic',
    powerSummary: '+12% damage reduction & +10 Attack Power against corruption.',
    damageReduction: 0.12,
    attack: 10,
  },
  {
    id: 'trinket_orla_prism',
    name: "Orla's Filigree Prism",
    source: 'quest_crafted',
    sourceDetail: 'Crafted by Craftswoman Orla — Hollowbrook Curio Stall',
    rarity: 'epic',
    powerSummary: '-20% Spell Mana cost & +2.5 Astral Mana regen.',
    manaCostMultiplier: 0.8,
    manaRegen: 2.5,
  },
  {
    id: 'trinket_steward_locket',
    name: "Steward's Frostbound Locket",
    source: 'quest_crafted',
    sourceDetail: 'Steward Vaelen Favor — Thornwatch Highlands',
    rarity: 'epic',
    powerSummary: '+3s Frost Veil duration, +20 Max HP & +8% resistance.',
    frostDurationBonus: 3,
    maxHp: 20,
    damageReduction: 0.08,
  },

  // 3. Boss & Mini-Boss Trinkets
  {
    id: 'trinket_hollow_antler',
    name: 'Antler of the Hollow Stag',
    source: 'boss',
    sourceDetail: 'Mini-Boss Drop — The Hollow Stag (Whispering Woods)',
    rarity: 'rare',
    powerSummary: '+16 Attack Power & +18% critical strike chance.',
    attack: 16,
    critChance: 0.18,
  },
  {
    id: 'trinket_bone_bell',
    name: "Gravekeeper's Bone Bell",
    source: 'boss',
    sourceDetail: 'Act I Boss Drop — The Gravekeeper (Rootbound Catacombs)',
    rarity: 'epic',
    powerSummary: 'Siphons +14 Health & +16 Astral Mana on every enemy defeated.',
    killHealHp: 14,
    killHealMana: 16,
  },
  {
    id: 'trinket_faceless_shard',
    name: 'Crown-Shard of the Faceless King',
    source: 'boss',
    sourceDetail: 'Act II Boss Drop — The Faceless King (Castle of Hollow Kings)',
    rarity: 'legendary',
    powerSummary: '-25% cooldown on all heavy spells & +20 Max Mana.',
    cooldownMultiplier: 0.75,
    maxMana: 20,
  },
  {
    id: 'trinket_first_dream_eye',
    name: 'Eye of the First Dream',
    source: 'boss',
    sourceDetail: 'Act IV Boss Drop — Celestial Guardians / Hollow Gaze',
    rarity: 'celestial',
    powerSummary: '+24 Attack Power, +35 Max Mana & +15% damage reduction.',
    attack: 24,
    maxMana: 35,
    damageReduction: 0.15,
  },
  // Expansion Stage 1: Chokepoint Mini-Boss Relics
  {
    id: 'trinket_vanguard_crest',
    name: "Vanguard's Iron Crest",
    source: 'boss',
    sourceDetail: 'Mini-Boss Drop — Ashen Vanguard Captain (Whispering Woods)',
    rarity: 'rare',
    powerSummary: '+0.12s Parry window, +25% Guard-Break Poise & +8% damage reduction.',
    parryWindowBonus: 0.12,
    poiseDamageBonus: 0.25,
    damageReduction: 0.08,
  },
  {
    id: 'trinket_cultist_idol',
    name: "Cultist's Resonance Idol",
    source: 'boss',
    sourceDetail: 'Mini-Boss Drop — Hollow Cultist Captain (Rootbound Catacombs)',
    rarity: 'rare',
    powerSummary: '+22% Spell Damage, +18 Max Mana & +1.8 Mana Regen.',
    spellDamageBonus: 0.22,
    maxMana: 18,
    manaRegen: 1.8,
  },
  {
    id: 'trinket_tidebreaker_fang',
    name: 'Tidebreaker Fang',
    source: 'boss',
    sourceDetail: 'Mini-Boss Drop — Drowned River Hulker (Mistveil Rivers)',
    rarity: 'epic',
    powerSummary: '+30% Charged Heavy Attack damage & +30% Guard-Break Poise.',
    heavyDamageBonus: 0.3,
    poiseDamageBonus: 0.3,
    attack: 12,
  },
  // Roaming Celestial Fusion Mini-Boss Relics
  {
    id: 'trinket_eclipse_heart',
    name: 'Heart of the Twin Eclipse',
    source: 'boss',
    sourceDetail: 'Roaming Celestial Mini-Boss — Eclipse Conjoined',
    rarity: 'celestial',
    powerSummary: '+22% Heavy Attack & +20% Spell Damage, +22 Max HP, and +14% Crit Chance.',
    heavyDamageBonus: 0.22,
    spellDamageBonus: 0.2,
    maxHp: 22,
    critChance: 0.14,
  },
  {
    id: 'trinket_crescent_crown',
    name: 'Crown of the Dark Crescent',
    source: 'boss',
    sourceDetail: 'Roaming Celestial Mini-Boss — Star-Crowned Dark Crescent Herald',
    rarity: 'celestial',
    powerSummary: '-22% Spell Cooldowns, +28 Max Mana, +3.2 Mana Regen & +24% Spell Damage.',
    cooldownMultiplier: 0.78,
    maxMana: 28,
    manaRegen: 3.2,
    spellDamageBonus: 0.24,
  },
];

export function getTrinketById(id: string | null | undefined): TrinketItem | undefined {
  if (!id) return undefined;
  return TRINKET_CATALOG.find((t) => t.id === id);
}

export interface QuestDefinition {
  id: string;
  title: string;
  giver: string;
  regionLabel: string;
  description: string;
  rewardText: string;
}

export const QUEST_CATALOG: QuestDefinition[] = [
  {
    id: 'quest_ember_watch',
    title: 'Spark of the Watchtower',
    giver: 'Mysterious Voice',
    regionLabel: "Blue Hermit's Watchtower",
    description: 'Follow the eastern trail out of Whispering Woods to learn Ember Spark from The Blue Hermit.',
    rewardText: 'Unlocks Spell: Ember Spark (Rapid-Cast)',
  },
  {
    id: 'quest_night_of_ash',
    title: 'Oath of Hollowbrook',
    giver: 'Reeve Aldric',
    regionLabel: 'Hollowbrook Village',
    description: 'Stand with Hollowbrook Village and repel a Night of Ash siege to earn Reeve Aldric’s signet.',
    rewardText: "Boss/Quest Trinket: Reeve's Ashward Signet",
  },
  {
    id: 'quest_orla_craft',
    title: "Orla's Filigree Commission",
    giver: 'Craftswoman Orla',
    regionLabel: 'Hollowbrook Village',
    description: 'Bring 1 Moonstone (from Whispering Woods chests or secret caves) to Craftswoman Orla.',
    rewardText: "Crafted Trinket: Orla's Filigree Prism",
  },
  {
    id: 'quest_thornwatch_steward',
    title: 'Watch of the Crags',
    giver: 'Steward Vaelen',
    regionLabel: 'Thornwatch Highlands',
    description: 'Defeat the Highland Troll Chieftain & his warband guarding the northern ridge.',
    rewardText: "Quest Trinket: Steward's Frostbound Locket",
  },
  {
    id: 'quest_heart_of_winter',
    title: 'The Forest Wizard & Heart of Winter',
    giver: 'Forest Wizard',
    regionLabel: 'Northern Icy Caves · Great Frozen Tomb',
    description: 'Brave the icy cave network north of Thornwatch, vanquish the Frost Golem, claim the Heart of Winter, and return to the Forest Wizard’s shack.',
    rewardText: 'Celestial Relic Weapon: Heart of Winter Ice Staff',
  },
  {
    id: 'quest_long_stretch_villages',
    title: 'Lanterns of The Long Stretch',
    giver: 'Starbloom Village Head',
    regionLabel: 'The Long Stretch',
    description: 'Clear the orc marauders prowling near Starbloom Hamlet and Duskwood Crossing, then speak with the Village Head.',
    rewardText: '45 Moon Shards · +1 Ember Ore · Supply Pack',
  },
  {
    id: 'quest_volcano_rescue',
    title: 'Chains of the Volcano Citadel',
    giver: 'Captive Slaves',
    regionLabel: 'Volcano Citadel',
    description: 'Ascend the spiraling volcano steps, cool bright braziers with the Ice Staff to slip past Flame Skeletons, unlock the prison cages, and defeat the Lava Queen.',
    rewardText: 'Liberate Captives · Shatter the Molten Crown',
  },
  {
    id: 'quest_forgotten_halls',
    title: 'Echoes in the Forgotten Halls',
    giver: 'Dimensional Chronicle',
    regionLabel: 'Moonlit Realms & Forgotten Halls',
    description: 'Follow the moonlit mountain waters north of the volcano past the glowing blue waterfall into the Gothic Grand Hall.',
    rewardText: 'Uncover Dimensional Fracture Lore',
  },
  {
    id: 'quest_sunken_mist_grove',
    title: 'Spores of the Sunken Hollow',
    giver: 'Hermit of the Hollow',
    regionLabel: 'The Sunken Mist Grove (14 km Frontier)',
    description: 'Collect 3 Echoing Spores guarded by bat swarms and corrupted scouts to seal the first dimensional tear.',
    rewardText: 'Mist Rod (mist_rod.glb)',
  },
  {
    id: 'quest_whispering_crypts',
    title: 'Reckoning of the Hollowed Order',
    giver: 'Crypt Inscription',
    regionLabel: 'Whispering Crypts & Shadow Hollow (34 km)',
    description: 'Fight past the wolf-patrolled bone ruins and slay the teleporting Crypt Warden.',
    rewardText: 'Soul Dagger (soul_dagger.glb)',
  },
  {
    id: 'quest_obsidian_caldera',
    title: 'Quench the Cinder Colossus',
    giver: 'Ruined Forge Tablet',
    regionLabel: 'Obsidian Caldera & Ash Wastes (56 km)',
    description: 'Use the Ice Staff of Winter to cool the Cinder Colossus’s molten core across two phases.',
    rewardText: 'Magma Mage Blade (magma_mage_blade.glb)',
  },
  {
    id: 'quest_astral_spire',
    title: 'Breaker of the Sky Seal',
    giver: 'Skyward Monolith',
    regionLabel: 'The Astral Spire (78 km)',
    description: 'Cross the floating cloud ruins and shatter the Astral Sentinel’s celestial barrier with parries or heavy blows.',
    rewardText: 'Celestial Blade (celestial_blade.glb)',
  },
  {
    id: 'quest_first_dream_temple',
    title: 'The Final Convergence',
    giver: 'Chamber of Echoes',
    regionLabel: 'Temple of the First Dream (100 km)',
    description: 'Defeat the Architect of Fractures and unseal the Altar holding Peace Bringer.',
    rewardText: 'Peace Bringer (Peace_Bringer.glb)',
  },
];

export interface AchievementDefinition {
  id: string;
  title: string;
  subtitle: string;
}

export const ACHIEVEMENT_CATALOG: AchievementDefinition[] = [
  {
    id: 'frost_golem_slayer',
    title: 'Glacier Breaker',
    subtitle: 'Defeated the Frost Golem inside the Great Frozen Tomb.',
  },
  {
    id: 'heart_of_winter_forged',
    title: 'Alchemist of Winter',
    subtitle: 'Brewed the Heart of Winter into the Ice Staff with the Forest Wizard.',
  },
  {
    id: 'long_stretch_voyager',
    title: 'Galactic Wayfarer',
    subtitle: 'Crossed the Long Stretch dams and aided its twilight villages.',
  },
  {
    id: 'volcano_liberator',
    title: 'Shadow in the Cinders',
    subtitle: 'Freed the captured loved ones inside the Volcano Citadel.',
  },
  {
    id: 'lava_queen_vanquished',
    title: 'Quencher of Crowns',
    subtitle: 'Shattered the Lava Queen’s molten shield and claimed victory.',
  },
  {
    id: 'forgotten_halls_explorer',
    title: 'Witness of the Forgotten Halls',
    subtitle: 'Entered the candle-lit Grand Hall beyond the moonlit waterfall.',
  },
  {
    id: 'mist_rod_bearer',
    title: 'Keeper of the First Tear',
    subtitle: 'Gathered the Echoing Spores and received the Mist Rod in Sunken Mist Grove.',
  },
  {
    id: 'crypt_warden_slayer',
    title: 'Silencer of the Hollowed Order',
    subtitle: 'Vanquished the Crypt Warden and claimed the Soul Dagger.',
  },
  {
    id: 'cinder_colossus_slayer',
    title: 'Ash-Breaker',
    subtitle: 'Cooled and shattered the Cinder Colossus to forge-claim the Magma Mage Blade.',
  },
  {
    id: 'astral_sentinel_slayer',
    title: 'Skyward Champion',
    subtitle: 'Broke the Astral Sentinel’s barrier and unlocked the Celestial Blade.',
  },
  {
    id: 'peace_bringer_worthy',
    title: 'The Worthy Traveler',
    subtitle: 'Conquered the Final Convergence and claimed Peace Bringer at the 100 km frontier.',
  },
];

export function getAchievementById(id: string): AchievementDefinition | undefined {
  return ACHIEVEMENT_CATALOG.find((a) => a.id === id);
}

// =========================================================================
// EQUIPMENT CATALOG (8 SLOTS · 7 WEAPON CATEGORIES · 6 RARITIES)
// =========================================================================
export interface GearItem {
  id: string;
  name: string;
  slot: EquipmentSlot;
  category?: WeaponCategory;
  rarity: ItemRarity;
  tier: number;
  attack?: number;
  maxHp?: number;
  maxMana?: number;
  manaRegen?: number;
  damageReduction?: number;
  moveSpeed?: number;
  riftCooldownReduction?: number;
  frostDurationBonus?: number;
  thornDamage?: number;
  uniqueAbility?: string;
  craftSmith?: BlacksmithId;
  craftCost?: {
    shards: number;
    ores?: Partial<OreInventory>;
    requiresHearts?: boolean;
    minTrustTier?: TrustTierIndex;
  };
}

export const RARITY_META: Record<
  ItemRarity,
  { label: string; textClass: string; borderClass: string }
> = {
  common: { label: 'Common', textClass: 'text-[#aeb6cc]', borderClass: 'border-[#333952]' },
  uncommon: { label: 'Uncommon', textClass: 'text-[#7ae8b8]', borderClass: 'border-[#255947]' },
  rare: { label: 'Rare', textClass: 'text-[#62e8ff]', borderClass: 'border-[#24667a]' },
  epic: { label: 'Epic', textClass: 'text-[#c991ff]', borderClass: 'border-[#5a3585]' },
  legendary: { label: 'Legendary', textClass: 'text-[#ffaa52]', borderClass: 'border-[#8a4d20]' },
  celestial: { label: 'Celestial', textClass: 'text-[#ffe680]', borderClass: 'border-[#9e8028]' },
};

export const SLOT_LABELS: Record<EquipmentSlot, string> = {
  main_weapon: 'Main Weapon',
  secondary_weapon: 'Secondary Weapon',
  head: 'Head',
  chest: 'Chest',
  legs: 'Legs',
  gloves: 'Gloves',
  magical_accessory: 'Magical Accessory',
  spell_focus: 'Spell Focus',
};

export const WEAPON_CATEGORY_LABELS: Record<WeaponCategory, string> = {
  sword: 'Sword',
  greatsword: 'Greatsword',
  dagger: 'Dagger',
  hammer: 'Hammer',
  spear: 'Spear',
  staff: 'Staff',
  ancient_relic: 'Ancient Relic',
};

export interface WeaponCombatProfile {
  category: WeaponCategory;
  label: string;
  cooldown: number; // base time between light combo taps
  animDuration: number;
  range: number;
  arcDot: number; // cosine threshold for cleave cone (lower = wider arc)
  damageScale: number;
  heavyScale: number;
  poiseDamage: number;
  heavyPoiseDamage: number;
  hitStop: number; // brief tactile freeze-frame in seconds
  knockback: number;
  multiHits: 1 | 2; // Daggers strike twice per combo tap!
  manaOnHit: number; // Staffs restore high mana on hit
  spellDamageBonus: number; // Staffs boost spell damage
  critBonus: number;
  lungeSpeed: number;
  styleTag: string;
}

export const WEAPON_COMBAT_PROFILES: Record<WeaponCategory, WeaponCombatProfile> = {
  dagger: {
    category: 'dagger',
    label: 'Daggers',
    cooldown: 0.22,
    animDuration: 0.18,
    range: 2.75,
    arcDot: 0.25,
    damageScale: 0.62, // x2 rapid hits per tap = 1.24x swift flurry!
    heavyScale: 1.95,
    poiseDamage: 14,
    heavyPoiseDamage: 56,
    hitStop: 0.022,
    knockback: 3.6,
    multiHits: 2,
    manaOnHit: 8,
    spellDamageBonus: 0,
    critBonus: 0.14,
    lungeSpeed: 5.5,
    styleTag: 'Rapid Twin-Hit · High Crit',
  },
  sword: {
    category: 'sword',
    label: 'Sword',
    cooldown: 0.34,
    animDuration: 0.26,
    range: 3.45,
    arcDot: 0.1,
    damageScale: 1.0,
    heavyScale: 2.05,
    poiseDamage: 24,
    heavyPoiseDamage: 72,
    hitStop: 0.036,
    knockback: 6.2,
    multiHits: 1,
    manaOnHit: 12,
    spellDamageBonus: 0,
    critBonus: 0.04,
    lungeSpeed: 3.4,
    styleTag: 'Balanced 3-Hit Combo',
  },
  greatsword: {
    category: 'greatsword',
    label: 'Greatsword',
    cooldown: 0.5,
    animDuration: 0.38,
    range: 4.5,
    arcDot: -0.22, // Very wide sweeping cleave!
    damageScale: 1.32,
    heavyScale: 2.4,
    poiseDamage: 48,
    heavyPoiseDamage: 110,
    hitStop: 0.065,
    knockback: 9.5,
    multiHits: 1,
    manaOnHit: 14,
    spellDamageBonus: 0,
    critBonus: 0.02,
    lungeSpeed: 2.4,
    styleTag: 'Wide Arc · Heavy Stagger',
  },
  hammer: {
    category: 'hammer',
    label: 'Hammer',
    cooldown: 0.52,
    animDuration: 0.4,
    range: 3.85,
    arcDot: -0.15,
    damageScale: 1.36,
    heavyScale: 2.55,
    poiseDamage: 62,
    heavyPoiseDamage: 135,
    hitStop: 0.074,
    knockback: 11.2,
    multiHits: 1,
    manaOnHit: 12,
    spellDamageBonus: 0,
    critBonus: 0,
    lungeSpeed: 2.0,
    styleTag: 'Shield-Crusher · Max Poise',
  },
  spear: {
    category: 'spear',
    label: 'Spear',
    cooldown: 0.38,
    animDuration: 0.28,
    range: 5.0,
    arcDot: 0.48, // Focused long piercing forward thrust
    damageScale: 1.08,
    heavyScale: 2.2,
    poiseDamage: 32,
    heavyPoiseDamage: 88,
    hitStop: 0.044,
    knockback: 7.4,
    multiHits: 1,
    manaOnHit: 12,
    spellDamageBonus: 0,
    critBonus: 0.08,
    lungeSpeed: 6.2,
    styleTag: 'Long Forward Thrust',
  },
  staff: {
    category: 'staff',
    label: 'Staff',
    cooldown: 0.38,
    animDuration: 0.3,
    range: 3.7,
    arcDot: 0.05,
    damageScale: 0.9,
    heavyScale: 1.9,
    poiseDamage: 24,
    heavyPoiseDamage: 75,
    hitStop: 0.032,
    knockback: 6.8,
    multiHits: 1,
    manaOnHit: 24, // High mana siphon on melee strike!
    spellDamageBonus: 0.28, // +28% spell power!
    critBonus: 0.03,
    lungeSpeed: 2.6,
    styleTag: '+28% Spell Dmg · Mana Siphon',
  },
  ancient_relic: {
    category: 'ancient_relic',
    label: 'Ancient Relic',
    cooldown: 0.34,
    animDuration: 0.26,
    range: 3.6,
    arcDot: 0.08,
    damageScale: 1.05,
    heavyScale: 2.1,
    poiseDamage: 28,
    heavyPoiseDamage: 82,
    hitStop: 0.04,
    knockback: 6.5,
    multiHits: 1,
    manaOnHit: 15,
    spellDamageBonus: 0.12,
    critBonus: 0.06,
    lungeSpeed: 3.5,
    styleTag: 'Celestial Resonance',
  },
};

export function getActiveWeaponCategory(progress: SavedProgress): WeaponCategory {
  const mainGear = getGearById(progress.equippedGear.main_weapon);
  if (mainGear?.category) return mainGear.category;
  return 'sword';
}

export function getWeaponCombatProfile(category: WeaponCategory): WeaponCombatProfile {
  return WEAPON_COMBAT_PROFILES[category] ?? WEAPON_COMBAT_PROFILES.sword;
}

export const GEAR_CATALOG: GearItem[] = [
  {
    id: 'damaged_blade_gear',
    name: 'Damaged Wanderer Sword',
    slot: 'main_weapon',
    category: 'sword',
    rarity: 'common',
    tier: 1,
    attack: 12,
    uniqueAbility: 'Chipped iron etched with two fading celestial runes.',
  },
  {
    id: 'moonlit_blade_gear',
    name: 'Moonlit Blade',
    slot: 'main_weapon',
    category: 'sword',
    rarity: 'rare',
    tier: 2,
    attack: 26,
    maxMana: 10,
    uniqueAbility: 'Crescent Arc: Sweeping cyan lunar wave with bonus damage to shadow foes.',
  },
  {
    id: 'hollow_secret_spear',
    name: 'Rootbound Relic Spear',
    slot: 'main_weapon',
    category: 'spear',
    rarity: 'rare',
    tier: 3,
    attack: 30,
    moveSpeed: 0.07,
    uniqueAbility: 'Found behind an Illusionary Wall: Pierces armored skeletons cleanly.',
  },
  {
    id: 'ember_warhammer',
    name: 'Thornwatch Ember Hammer',
    slot: 'main_weapon',
    category: 'hammer',
    rarity: 'epic',
    tier: 4,
    attack: 36,
    maxHp: 15,
    uniqueAbility: 'Cinder Impact: Heavy molten blows that stagger trolls and armored skeletons. (Earned in the world)',
  },
  {
    id: 'astral_halberd',
    name: 'Spear of the Shifting Sky',
    slot: 'main_weapon',
    category: 'spear',
    rarity: 'epic',
    tier: 4,
    attack: 34,
    moveSpeed: 0.08,
    uniqueAbility: 'Star Reach: Extended strike reach and swift lunging footwork. (Earned in the world)',
  },
  {
    id: 'moonfall_greatsword',
    name: 'Moonfall Greatsword',
    slot: 'main_weapon',
    category: 'greatsword',
    rarity: 'celestial',
    tier: 6,
    attack: 52,
    maxMana: 20,
    uniqueAbility: 'Lunar Cleave: Wide silver-cyan arcs; +20% damage vs Celestial Bosses. (Earned in the world)',
  },
  {
    id: 'whisper_fang_daggers',
    name: 'Whisper-Fang Twin Daggers',
    slot: 'main_weapon',
    category: 'dagger',
    rarity: 'uncommon',
    tier: 2,
    attack: 18,
    moveSpeed: 0.1,
    uniqueAbility: 'Twin Flurry: Rapid double-strikes with swift footwork and +14% crit. (Earned in the world)',
  },
  {
    id: 'astrum_conduit_staff',
    name: 'Blue Hermit’s Conduit Staff',
    slot: 'main_weapon',
    category: 'staff',
    rarity: 'rare',
    tier: 2,
    attack: 20,
    maxMana: 25,
    manaRegen: 2.2,
    uniqueAbility: 'Spellweaver: +28% Spell Damage & siphons +24 Astral Mana per melee hit. (Earned in the world)',
  },
  {
    id: 'mistveil_dagger',
    name: 'Mistveil Fang Dagger',
    slot: 'secondary_weapon',
    category: 'dagger',
    rarity: 'rare',
    tier: 3,
    attack: 12,
    moveSpeed: 0.08,
    uniqueAbility: 'Silent Edge: Swift follow-up strikes after dodging or Shadow Veil. (Earned in the world)',
  },
  {
    id: 'celestial_aegis',
    name: 'Celestial Aegis',
    slot: 'secondary_weapon',
    category: 'ancient_relic',
    rarity: 'celestial',
    tier: 6,
    maxHp: 35,
    damageReduction: 0.16,
    frostDurationBonus: 3,
    uniqueAbility: 'Starlight Ward: Extends Frost Veil by +3s and dampens boss beams.',
    craftSmith: 'nameless',
    craftCost: { shards: 110, ores: { void_crystal: 2, ember_ore: 1 }, minTrustTier: 2 },
  },
  {
    id: 'hollowbrook_hood',
    name: 'Hollowbrook Watch Hood',
    slot: 'head',
    rarity: 'uncommon',
    tier: 1,
    maxHp: 10,
    maxMana: 10,
  },
  {
    id: 'starless_crown',
    name: 'Starless Crown',
    slot: 'head',
    rarity: 'celestial',
    tier: 6,
    maxMana: 35,
    manaRegen: 4,
    uniqueAbility: 'Before Time: +40% Astral Mana regeneration.',
    craftSmith: 'nameless',
    craftCost: { shards: 100, ores: { moonstone: 2, void_crystal: 1 }, minTrustTier: 2 },
  },
  {
    id: 'highland_plate',
    name: 'Highland Ironveil Plate',
    slot: 'chest',
    rarity: 'rare',
    tier: 2,
    maxHp: 25,
    damageReduction: 0.1,
  },
  {
    id: 'ashen_kings_armor',
    name: "Ashen King's Armor",
    slot: 'chest',
    rarity: 'legendary',
    tier: 5,
    maxHp: 65,
    damageReduction: 0.22,
    thornDamage: 14,
    uniqueAbility: 'Ember Sovereignty: Reflects 14 ember damage back to melee attackers.',
    craftSmith: 'torven',
    craftCost: { shards: 95, ores: { ember_ore: 2, void_crystal: 1 }, minTrustTier: 1 },
  },
  {
    id: 'wanderer_greaves',
    name: 'Weathered Road Greaves',
    slot: 'legs',
    rarity: 'common',
    tier: 1,
    maxHp: 10,
  },
  {
    id: 'voidwalker_boots',
    name: 'Voidwalker Boots',
    slot: 'legs',
    rarity: 'epic',
    tier: 5,
    moveSpeed: 0.18,
    riftCooldownReduction: 0.35,
    uniqueAbility: 'Phase Stride: +18% movement speed and -35% Rift Step cooldown.',
    craftSmith: 'torven',
    craftCost: { shards: 80, ores: { void_crystal: 1, moonstone: 1 } },
  },
  {
    id: 'ironbound_gauntlets',
    name: 'Ironbound Gauntlets',
    slot: 'gloves',
    rarity: 'rare',
    tier: 3,
    attack: 8,
    damageReduction: 0.05,
    uniqueAbility: 'Firm Grip: Steady blade balance and reduced armor wear.',
    craftSmith: 'brannick',
    craftCost: { shards: 50, ores: { ancient_iron: 2 } },
  },
  {
    id: 'celestial_pendant',
    name: 'Two-Symbol Celestial Pendant',
    slot: 'magical_accessory',
    category: 'ancient_relic',
    rarity: 'legendary',
    tier: 5,
    maxHp: 15,
    maxMana: 20,
    manaRegen: 2,
    uniqueAbility: 'Twin Memory: Binds Moon and Sun echoes to your soul across cycles.',
  },
  {
    id: 'hermit_ember_staff',
    name: "Hermit's Astrolabe Staff",
    slot: 'spell_focus',
    category: 'staff',
    rarity: 'epic',
    tier: 4,
    attack: 10,
    maxMana: 25,
    manaRegen: 2.5,
    uniqueAbility: 'Resonant Conduit: Amplifies Elemental & Cosmic spell cadence. (Earned in the world)',
  },
  {
    id: 'eclipse_twinblade',
    name: 'Solar-Lunar Twinblade',
    slot: 'main_weapon',
    category: 'greatsword',
    rarity: 'celestial',
    tier: 5,
    attack: 34,
    maxHp: 20,
    manaRegen: 1.8,
    uniqueAbility: 'Conjoined Flare: Channels both golden solar fire and silver lunar gravity on heavy cleaves.',
  },
  {
    id: 'crescent_starstaff',
    name: 'Staff of the Dark Crescent',
    slot: 'main_weapon',
    category: 'staff',
    rarity: 'celestial',
    tier: 5,
    attack: 22,
    maxMana: 40,
    manaRegen: 3.8,
    riftCooldownReduction: 0.2,
    uniqueAbility: 'Starfall Conduit: Greatly boosts spell power and star-rift recovery.',
  },
  {
    id: 'ice_staff_gear',
    name: 'Ice Staff of Winter',
    slot: 'main_weapon',
    category: 'staff',
    rarity: 'celestial',
    tier: 5,
    attack: 34,
    maxMana: 36,
    manaRegen: 3.4,
    frostDurationBonus: 4,
    uniqueAbility: 'Heart of Winter: Launches chilling frost bolts, cools volcano braziers for stealth, and cracks molten cores.',
  },
  // =========================================================================
  // ACT V: 100KM FRONTIER EARNED-ONLY WEAPONS (Never sold by blacksmiths!)
  // =========================================================================
  {
    id: 'mist_rod_gear',
    name: 'Mist Rod of the Hollow',
    slot: 'main_weapon',
    category: 'staff',
    rarity: 'epic',
    tier: 4,
    attack: 30,
    maxMana: 36,
    manaRegen: 3.2,
    uniqueAbility: 'Piercing Mist: Fires mist bolts that stagger foes and reveal hidden parkour platforms. (Hermit of the Hollow)',
  },
  {
    id: 'soul_dagger_gear',
    name: 'Soul Dagger',
    slot: 'main_weapon',
    category: 'dagger',
    rarity: 'legendary',
    tier: 5,
    attack: 38,
    moveSpeed: 0.14,
    uniqueAbility: 'Hollowed Siphon: Rapid assassin blade (+18% crit) that restores energy & mana on critical hits. (Crypt Warden)',
  },
  {
    id: 'magma_mage_blade_gear',
    name: 'Magma Mage Blade',
    slot: 'main_weapon',
    category: 'greatsword',
    rarity: 'legendary',
    tier: 5,
    attack: 52,
    maxHp: 30,
    uniqueAbility: 'Ember Cleave: Heavy flaming greatsword that unleashes an AoE ember blast on every strike. (Cinder Colossus)',
  },
  {
    id: 'celestial_blade_gear',
    name: 'Celestial Blade',
    slot: 'main_weapon',
    category: 'sword',
    rarity: 'celestial',
    tier: 6,
    attack: 58,
    maxMana: 28,
    uniqueAbility: 'Starlight Arc: Long-reach radiant slashes dealing +35% bonus damage to corrupted foes. (Astral Sentinel)',
  },
  {
    id: 'peace_bringer_gear',
    name: 'Peace Bringer',
    slot: 'main_weapon',
    category: 'staff',
    rarity: 'celestial',
    tier: 6,
    attack: 72,
    maxHp: 45,
    maxMana: 65,
    manaRegen: 5.5,
    uniqueAbility: 'First Dream Convergence: Ultimate divine staff capable of mending dimensional rifts and restoring peace. (Altar of the First Dream)',
  },
];

export function getGearById(id: string | undefined): GearItem | undefined {
  if (!id) return undefined;
  return GEAR_CATALOG.find((g) => g.id === id);
}

export interface BlacksmithProfile {
  id: BlacksmithId;
  name: string;
  title: string;
  tierRange: string;
  specialty: string;
  quote: string;
}

export const IRONBOUND_GUILD: BlacksmithProfile[] = [
  {
    id: 'brannick',
    name: 'Brannick Ironveil',
    title: 'Guildmaster of Thornwatch',
    tierRange: 'Tiers I–IV · Iron / Ancient Iron / Moonstone',
    specialty: 'Core blade tempering, spears, gauntlets, and trust-honored forging.',
    quote: '“I remember Gridd before The Great Blinking. Bring me true ore and I’ll keep you breathing.”',
  },
  {
    id: 'mira',
    name: 'Mira Ashhand',
    title: 'Ember Forger',
    tierRange: 'Tiers III–IV · Ember Ore & Conduits',
    specialty: 'Molten hammers, Mistveil daggers, and astrolabe spell staffs.',
    quote: '“Corruption burns wild—fold it through ash-quenched iron and it obeys your hand.”',
  },
  {
    id: 'torven',
    name: 'Old Torven',
    title: 'Master Armorwright (Hollowbrook)',
    tierRange: 'Tiers I–V · Plate, Greaves & Repairs',
    specialty: "Armor evolution, durability restoration, Ashen King's Armor, and Voidwalker Boots.",
    quote: '“A living knight outlasts a sharpened fool. Let me mend those seams.”',
  },
  {
    id: 'nameless',
    name: 'The Nameless Smith',
    title: 'Forger of Celestial Relics',
    tierRange: 'Tiers V–VI · Void Crystal & Celestial Hearts',
    specialty: 'Celestial-tier legends: Moonfall Greatsword, Starless Crown, Celestial Aegis.',
    quote: '“No mortal hammer shaped the sky. Yet what broke the sky can reforge its relics.”',
  },
];

export const IRONBOUND_TIERS = [
  { tier: 1, name: 'Tier I · Iron & Wood', material: '2 Ancient Iron', bonus: '+10 Atk / +20 HP' },
  { tier: 2, name: 'Tier II · Ancient Iron', material: '2 Ancient Iron · 1 Moonstone', bonus: '+18 Atk / +35 HP' },
  { tier: 3, name: 'Tier III · Moonstone', material: '2 Moonstone · 1 Ember Ore', bonus: '+26 Atk / +50 HP' },
  { tier: 4, name: 'Tier IV · Ember Ore', material: '2 Ember Ore · 1 Void Crystal', bonus: '+36 Atk / +65 HP' },
  { tier: 5, name: 'Tier V · Void Crystal', material: '2 Void Crystal · 2 Moonstone', bonus: '+46 Atk / +85 HP' },
  { tier: 6, name: 'Tier VI · Celestial Heart', material: 'Lunar or Solar Heart Resonance', bonus: '+60 Atk / +110 HP' },
];

export interface TrustTierInfo {
  index: TrustTierIndex;
  name: string;
  minTrust: number;
  perk: string;
}

export const TRUST_TIERS: TrustTierInfo[] = [
  { index: 0, name: 'Stranger', minTrust: 0, perk: 'Guarded gates · Standard forge rates' },
  { index: 1, name: 'Recognized', minTrust: 20, perk: '50% repair discount · Unlocks Torven recipes' },
  { index: 2, name: 'Trusted', minTrust: 40, perk: 'Unlocks Secret Guild Shop & Celestial relic crafts' },
  { index: 3, name: 'Guardian', minTrust: 65, perk: 'Free armor repairs · Allies survive to Ashen Horizon' },
  { index: 4, name: 'Legend', minTrust: 90, perk: 'Maximum survivor buffs · Unlocks Secret Ending path' },
];

export const VILLAGE_LABELS: Record<VillageId, { name: string; region: RegionId }> = {
  hollowbrook: { name: 'Hollowbrook Village', region: 'hollowbrook_village' },
  mistveil_landing: { name: 'Mistveil Riverfolk', region: 'mistveil_rivers' },
  thornwatch_outpost: { name: 'Thornwatch Outpost', region: 'thornwatch_highlands' },
};

export function getTrustTier(trust: number): TrustTierInfo {
  if (trust >= 90) return TRUST_TIERS[4];
  if (trust >= 65) return TRUST_TIERS[3];
  if (trust >= 40) return TRUST_TIERS[2];
  if (trust >= 20) return TRUST_TIERS[1];
  return TRUST_TIERS[0];
}

export function computePlayerStats(progress: SavedProgress): ComputedPlayerStats {
  let attackPower = progress.weapon === 'moonlit_blade' ? 24 : 14;
  attackPower += progress.weaponTier * 7;

  let maxHp = 100 + progress.armorTier * 15;
  let maxMana = 100;
  let manaRegenBonus = 0;
  let damageReduction = Math.min(0.32, progress.armorTier * 0.05);
  let moveSpeedBonus = 0;
  let riftCooldownReduction = 0;
  let frostDurationBonus = 0;
  let thornDamage = 0;

  let manaCostMultiplier = 1;
  let cooldownMultiplier = 1;
  let healMultiplier = 1;
  let shardMultiplier = 1;
  let killHealHp = 0;
  let killHealMana = 0;
  let passiveRegen = 0;
  let revealsSecrets = false;
  let critChance = 0.05;
  let spellDamageMultiplier = 1;
  let heavyDamageMultiplier = 1;
  let parryWindowBonus = 0;
  let poiseDamageMultiplier = 1;

  for (const itemId of Object.values(progress.equippedGear)) {
    const item = getGearById(itemId);
    if (!item) continue;
    if (item.attack) attackPower += item.attack;
    if (item.maxHp) maxHp += item.maxHp;
    if (item.maxMana) maxMana += item.maxMana;
    if (item.manaRegen) manaRegenBonus += item.manaRegen;
    if (item.damageReduction) damageReduction += item.damageReduction;
    if (item.moveSpeed) moveSpeedBonus += item.moveSpeed;
    if (item.riftCooldownReduction) riftCooldownReduction += item.riftCooldownReduction;
    if (item.frostDurationBonus) frostDurationBonus += item.frostDurationBonus;
    if (item.thornDamage) thornDamage += item.thornDamage;
    if (item.slot === 'spell_focus' && item.category === 'staff') {
      spellDamageMultiplier += 0.16;
    }
  }

  const mainProfile = getWeaponCombatProfile(getActiveWeaponCategory(progress));
  critChance += mainProfile.critBonus;
  spellDamageMultiplier += mainProfile.spellDamageBonus;

  const trinket = getTrinketById(progress.equippedTrinket);
  if (trinket) {
    if (trinket.attack) attackPower += trinket.attack;
    if (trinket.maxHp) maxHp += trinket.maxHp;
    if (trinket.maxMana) maxMana += trinket.maxMana;
    if (trinket.manaRegen) manaRegenBonus += trinket.manaRegen;
    if (trinket.damageReduction) damageReduction += trinket.damageReduction;
    if (trinket.moveSpeed) moveSpeedBonus += trinket.moveSpeed;
    if (trinket.frostDurationBonus) frostDurationBonus += trinket.frostDurationBonus;
    if (trinket.manaCostMultiplier) manaCostMultiplier *= trinket.manaCostMultiplier;
    if (trinket.cooldownMultiplier) cooldownMultiplier *= trinket.cooldownMultiplier;
    if (trinket.healMultiplier) healMultiplier *= trinket.healMultiplier;
    if (trinket.shardMultiplier) shardMultiplier *= trinket.shardMultiplier;
    if (trinket.killHealHp) killHealHp += trinket.killHealHp;
    if (trinket.killHealMana) killHealMana += trinket.killHealMana;
    if (trinket.passiveRegen) passiveRegen += trinket.passiveRegen;
    if (trinket.revealsSecrets) revealsSecrets = true;
    if (trinket.critChance) critChance += trinket.critChance;
    if (trinket.spellDamageBonus) spellDamageMultiplier += trinket.spellDamageBonus;
    if (trinket.heavyDamageBonus) heavyDamageMultiplier += trinket.heavyDamageBonus;
    if (trinket.parryWindowBonus) parryWindowBonus += trinket.parryWindowBonus;
    if (trinket.poiseDamageBonus) poiseDamageMultiplier += trinket.poiseDamageBonus;
  }

  return {
    attackPower,
    maxHp,
    maxMana,
    manaRegenBonus,
    damageReduction: Math.min(0.68, damageReduction),
    moveSpeedBonus: Math.min(0.4, moveSpeedBonus),
    riftCooldownReduction: Math.min(0.45, riftCooldownReduction),
    frostDurationBonus,
    thornDamage,
    manaCostMultiplier,
    cooldownMultiplier,
    healMultiplier,
    shardMultiplier,
    killHealHp,
    killHealMana,
    passiveRegen,
    revealsSecrets,
    critChance,
    spellDamageMultiplier,
    heavyDamageMultiplier,
    parryWindowBonus,
    poiseDamageMultiplier,
  };
}

export interface EndingOptionEval {
  id: EndingId;
  roman: string;
  title: string;
  subtitle: string;
  unlocked: boolean;
  requirementsSummary: string;
  missingReasons: string[];
  accent: 'cyan' | 'amber' | 'violet' | 'gold';
  epilogue: string[];
  skyColorHex: number;
  fogColorHex: number;
}

export interface WorldEndingEvaluation {
  canTriggerFinale: boolean;
  secretEndingReady: boolean;
  magesMetCount: number;
  highTrustVillagesCount: number;
  memoriesCount: number;
  celestialRecordsCount: number;
  endings: EndingOptionEval[];
}

export function evaluateEndings(progress: SavedProgress): WorldEndingEvaluation {
  const magesMetCount = progress.metMages.length;
  const highTrustVillagesCount = Object.values(progress.villageTrust).filter((v) => v >= 75).length;
  const memoriesCount = progress.collectedMemories.length;

  let celestialRecordsCount = 0;
  if (progress.hasRoyalMemoryFragment) celestialRecordsCount += 1;
  if (progress.hasCelestialKey) celestialRecordsCount += 1;
  if (progress.observatoryVaultOpened) celestialRecordsCount += 1;
  if (progress.castleSecretOpened) celestialRecordsCount += 1;

  const defeatedGaze = progress.defeatedHollowGaze;
  const hasBothHearts = progress.hasLunarHeart && progress.hasSolarHeart;

  const secretMissing: string[] = [];
  if (!defeatedGaze) secretMissing.push('Defeat The Hollow Gaze in The Eye Beyond');
  if (magesMetCount < 6) secretMissing.push(`Complete all 6 Mage Encounters (${magesMetCount}/6)`);
  if (celestialRecordsCount < 4)
    secretMissing.push(`Recover Celestial Records & Vaults (${celestialRecordsCount}/4)`);
  if (highTrustVillagesCount < 2)
    secretMissing.push(`Reach High Trust (75%+) in 2+ villages (${highTrustVillagesCount}/3)`);
  if (memoriesCount < 4)
    secretMissing.push(`Recover all 4 Protagonist Memory Fragments (${memoriesCount}/4)`);

  const secretUnlocked = secretMissing.length === 0;

  const endings: EndingOptionEval[] = [
    {
      id: 'restored_dream',
      roman: 'Ending I',
      title: 'The Restored Dream',
      subtitle: 'Reunite the Lunar Heart and Solar Heart to restore Gridd’s balance.',
      unlocked: defeatedGaze && hasBothHearts,
      requirementsSummary: 'Defeat The Hollow Gaze with both Lunar & Solar Hearts.',
      missingReasons: [
        ...(defeatedGaze ? [] : ['Defeat The Hollow Gaze']),
        ...(hasBothHearts ? [] : ['Claim both Lunar Heart & Solar Heart']),
      ],
      accent: 'cyan',
      skyColorHex: 0x162447,
      fogColorHex: 0x203563,
      epilogue: [
        'You press the Lunar Heart and Solar Heart together into the fractured seam. Midnight indigo softens into silver dawn.',
        'The Moon recalls its ancient name; the Sun slows to a gentle warmth. Above Hollowbrook, Thornwatch, and Whispering Woods, the sky turns cleanly once more.',
        'For the first time since The Great Blinking, Gridd sleeps without fear—and wakes whole.',
      ],
    },
    {
      id: 'eternal_dawn',
      roman: 'Ending II',
      title: 'The Eternal Dawn',
      subtitle: 'Elevate the Solar Heart alone—endless daylight and frozen time.',
      unlocked: defeatedGaze && progress.hasSolarHeart,
      requirementsSummary: 'Defeat The Hollow Gaze while holding the Solar Heart.',
      missingReasons: [
        ...(defeatedGaze ? [] : ['Defeat The Hollow Gaze']),
        ...(progress.hasSolarHeart ? [] : ['Claim the Solar Heart']),
      ],
      accent: 'amber',
      skyColorHex: 0x422410,
      fogColorHex: 0x5c3416,
      epilogue: [
        'You raise the blazing Solar Heart into the empty socket of the Eye. Every shadow in Gridd evaporates in blinding gold.',
        'The corruption is scorched to nothing—yet dusk never arrives again. Rivers glint motionless under noon fire, and time itself freezes in gilded permanence.',
        'No nightmare can ever return to Gridd. Neither can a single dream.',
      ],
    },
    {
      id: 'eternal_night',
      roman: 'Ending III',
      title: 'The Eternal Night',
      subtitle: 'Elevate the Lunar Heart alone—an endless silver dream where nothing changes.',
      unlocked: defeatedGaze && progress.hasLunarHeart,
      requirementsSummary: 'Defeat The Hollow Gaze while holding the Lunar Heart.',
      missingReasons: [
        ...(defeatedGaze ? [] : ['Defeat The Hollow Gaze']),
        ...(progress.hasLunarHeart ? [] : ['Claim the Lunar Heart']),
      ],
      accent: 'violet',
      skyColorHex: 0x0b0e2e,
      fogColorHex: 0x141845,
      epilogue: [
        'You let the Lunar Heart bloom across the shattered heavens. The burning Sun folds beneath a quiet indigo sea of stars.',
        'The surviving villages slip into peaceful, silver-lit slumber. Pain fades, memory softens, and nothing in Gridd ever ages or alters again.',
        'The nightmare has ended—replaced by a gentle dream from which no one wakes.',
      ],
    },
    {
      id: 'first_dream',
      roman: 'Secret Ending',
      title: 'The First Dream',
      subtitle: 'Reveal The Hollow Gaze as Gridd’s forgotten imagination and restart the cycle.',
      unlocked: secretUnlocked,
      requirementsSummary:
        'All 6 Mages · 4 Celestial Records · High Trust in 2+ Villages · All 4 Memory Fragments · Gaze Defeated',
      missingReasons: secretMissing,
      accent: 'gold',
      skyColorHex: 0x12193b,
      fogColorHex: 0x26295e,
      epilogue: [
        'Holding every spell, record, survivor oath, and forgotten memory, you look straight into the dying Eye—and recognize its shape.',
        'The Hollow Gaze was never an invader from outside creation. It was Gridd’s own abandoned imagination, starved when the kingdom tried to sever dreams from waking life.',
        'Rather than sealing the seam, you weave waking and dreaming back into one. Beside a quiet stone monument in Whispering Woods, a gentle voice whispers your true name as The First Dream begins anew.',
      ],
    },
  ];

  return {
    canTriggerFinale: defeatedGaze,
    secretEndingReady: secretUnlocked,
    magesMetCount,
    highTrustVillagesCount,
    memoriesCount,
    celestialRecordsCount,
    endings,
  };
}

export const ALL_SHRINE_REGIONS: { region: RegionId; act: 1 | 2 | 3 | 4; label: string }[] = [
  { region: 'whispering_woods', act: 1, label: 'Whispering Woods Monument' },
  { region: 'hermit_watchtower', act: 1, label: "Blue Hermit's Watchtower" },
  { region: 'hollowbrook_village', act: 1, label: 'Hollowbrook Village Gate' },
  { region: 'rootbound_catacombs', act: 1, label: 'Rootbound Catacombs Entry' },
  { region: 'mistveil_rivers', act: 2, label: 'Mistveil River Crossing' },
  { region: 'thornwatch_highlands', act: 2, label: 'Thornwatch Mountain Forge' },
  { region: 'castle_hollow_kings', act: 2, label: 'Castle of Hollow Kings Dais' },
  { region: 'astral_grasslands', act: 3, label: 'Astral Grasslands Waystone' },
  { region: 'forgotten_observatory', act: 3, label: 'Forgotten Observatory Hall' },
  { region: 'dim_upside_down', act: 3, label: 'Upside-Down Kingdom Spire' },
  { region: 'dim_forgotten_village', act: 3, label: 'Forgotten Village Square' },
  { region: 'dim_endless_cathedral', act: 3, label: 'Endless Cathedral Nave' },
  { region: 'ashen_horizon', act: 4, label: 'Ashen Horizon Refuge' },
  { region: 'moons_kingdom', act: 4, label: "The Moon's Kingdom Temple" },
  { region: 'sunken_heaven', act: 4, label: 'The Sunken Heaven Dais' },
  { region: 'the_eye_beyond', act: 4, label: 'The Eye Beyond Threshold' },
];
