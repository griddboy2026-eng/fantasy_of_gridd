import { REGION_META, type RegionId, type SavedProgress, type SpellId } from './types';

export const APP_VERSION = 'v0.1 BETA';
export const SAVE_SCHEMA_VERSION = 'fog_save_v1';
export const SAVE_KEY = 'fog_save_v1';
const LEGACY_SAVE_KEYS = ['gridd_mobile_rpg_v1'];
const BACKUP_KEY = 'fog_save_v1_backup';
const CORRUPT_BACKUP_KEY = 'fog_save_corrupt_backup';

const ACT_ROMAN: Record<number, string> = {
  1: 'Act I',
  2: 'Act II',
  3: 'Act III',
  4: 'Act IV',
  5: 'Act V',
};

function readRawSaveCandidate(): { raw: string; sourceKey: string } | null {
  try {
    const primary = window.localStorage.getItem(SAVE_KEY);
    if (primary) return { raw: primary, sourceKey: SAVE_KEY };
    for (const legacyKey of LEGACY_SAVE_KEYS) {
      const legacy = window.localStorage.getItem(legacyKey);
      if (legacy) return { raw: legacy, sourceKey: legacyKey };
    }
  } catch {
    // storage inaccessible (private mode / restricted WebView)
  }
  return null;
}

function asStringArray(value: unknown, fallback: string[]): string[] {
  if (!Array.isArray(value)) return [...fallback];
  return value.filter((v): v is string => typeof v === 'string');
}

function asRegionArray(value: unknown, fallback: RegionId[]): RegionId[] {
  if (!Array.isArray(value)) return [...fallback];
  return value.filter((v): v is RegionId => typeof v === 'string' && v in REGION_META);
}

/**
 * Normalizes and migrates any older or partial save payload into the current
 * schema version (`fog_save_v1`) without discarding existing progress.
 */
function migrateProgressPayload(rawParsed: Record<string, unknown>, base: SavedProgress): SavedProgress {
  const parsed = rawParsed as Partial<SavedProgress>;
  const region: RegionId =
    parsed.region && typeof parsed.region === 'string' && parsed.region in REGION_META
      ? parsed.region
      : base.region;

  const merged: SavedProgress = {
    ...base,
    ...parsed,
    region,
    ores: { ...base.ores, ...(parsed.ores && typeof parsed.ores === 'object' ? parsed.ores : {}) },
    villageTrust: {
      ...base.villageTrust,
      ...(parsed.villageTrust && typeof parsed.villageTrust === 'object' ? parsed.villageTrust : {}),
    },
    equippedGear: {
      ...base.equippedGear,
      ...(parsed.equippedGear && typeof parsed.equippedGear === 'object' ? parsed.equippedGear : {}),
    },
    ownedGear: asStringArray(parsed.ownedGear, base.ownedGear),
    ownedTrinkets: asStringArray(parsed.ownedTrinkets, base.ownedTrinkets),
    spellWheelSlots:
      Array.isArray(parsed.spellWheelSlots) && parsed.spellWheelSlots.length === 4
        ? (parsed.spellWheelSlots as [SpellId | null, SpellId | null, SpellId | null, SpellId | null])
        : base.spellWheelSlots,
    openedChests: asStringArray(parsed.openedChests, base.openedChests),
    minedNodes: asStringArray(parsed.minedNodes, base.minedNodes),
    ignitedBraziers: asStringArray(parsed.ignitedBraziers, base.ignitedBraziers),
    brokenWalls: asStringArray(parsed.brokenWalls, base.brokenWalls),
    seenCutscenes: asStringArray(parsed.seenCutscenes, base.seenCutscenes),
    activeQuests: asStringArray(parsed.activeQuests, base.activeQuests),
    completedQuests: asStringArray(parsed.completedQuests, base.completedQuests),
    metMages: asStringArray(parsed.metMages, base.metMages),
    unlockedShrines: asRegionArray(parsed.unlockedShrines, base.unlockedShrines),
    alignedAnchors: asStringArray(parsed.alignedAnchors, base.alignedAnchors),
    collectedMemories: asStringArray(parsed.collectedMemories, base.collectedMemories),
    unlockedCages: asStringArray(parsed.unlockedCages, base.unlockedCages),
    cooledBraziers: asStringArray(parsed.cooledBraziers, base.cooledBraziers),
    echoingSporesCollected: asStringArray(parsed.echoingSporesCollected, base.echoingSporesCollected),
    mendedDimensionalTears: asStringArray(parsed.mendedDimensionalTears, base.mendedDimensionalTears),
    ferryUnlockedRivers: asStringArray(parsed.ferryUnlockedRivers, base.ferryUnlockedRivers),
    achievements: asStringArray(parsed.achievements, base.achievements),
    discoveredLore: asStringArray(parsed.discoveredLore, base.discoveredLore),
    schemaVersion: SAVE_SCHEMA_VERSION,
    appVersion: APP_VERSION,
    updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
  };

  return merged;
}

export function hasSavedProgress(): boolean {
  return readRawSaveCandidate() !== null;
}

export function readSavePreviewMeta(): {
  hasSavedGame: boolean;
  regionTitle: string;
  actLabel: string;
  act: 1 | 2 | 3 | 4 | 5;
  schemaVersion: string | null;
} {
  const candidate = readRawSaveCandidate();
  if (!candidate) {
    return {
      hasSavedGame: false,
      regionTitle: 'Whispering Woods',
      actLabel: 'Act I',
      act: 1,
      schemaVersion: null,
    };
  }
  try {
    const parsed = JSON.parse(candidate.raw) as Partial<SavedProgress>;
    const reg: RegionId =
      parsed?.region && parsed.region in REGION_META ? parsed.region : 'whispering_woods';
    const act = REGION_META[reg].act;
    return {
      hasSavedGame: true,
      regionTitle: REGION_META[reg].title,
      actLabel: ACT_ROMAN[act] ?? `Act ${act}`,
      act,
      schemaVersion: typeof parsed.schemaVersion === 'string' ? parsed.schemaVersion : 'legacy',
    };
  } catch {
    return {
      hasSavedGame: false,
      regionTitle: 'Whispering Woods',
      actLabel: 'Act I',
      act: 1,
      schemaVersion: null,
    };
  }
}

export function loadSavedProgress(base: SavedProgress): SavedProgress {
  const candidate = readRawSaveCandidate();
  if (!candidate) return base;

  try {
    const parsedRaw = JSON.parse(candidate.raw) as unknown;
    if (!parsedRaw || typeof parsedRaw !== 'object' || Array.isArray(parsedRaw)) {
      throw new Error('Invalid save shape');
    }
    const obj = parsedRaw as Record<string, unknown>;
    const migrated = migrateProgressPayload(obj, base);
    const needsMigration =
      candidate.sourceKey !== SAVE_KEY || obj.schemaVersion !== SAVE_SCHEMA_VERSION;

    if (needsMigration) {
      try {
        window.localStorage.setItem(BACKUP_KEY, candidate.raw);
        window.localStorage.setItem(SAVE_KEY, JSON.stringify(migrated));
      } catch {
        // ignore quota errors during migration backup
      }
    }
    return migrated;
  } catch {
    // Preserve unreadable payload for safety and fall back cleanly without crashing
    try {
      window.localStorage.setItem(CORRUPT_BACKUP_KEY, candidate.raw);
    } catch {
      // ignore storage errors
    }
    return base;
  }
}

export function writeSavedProgress(progress: SavedProgress): void {
  try {
    const tagged: SavedProgress = {
      ...progress,
      schemaVersion: SAVE_SCHEMA_VERSION,
      appVersion: APP_VERSION,
      updatedAt: Date.now(),
    };
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(tagged));
  } catch {
    // ignore storage quota errors
  }
}

export function clearSavedProgress(): void {
  try {
    window.localStorage.removeItem(SAVE_KEY);
    for (const legacyKey of LEGACY_SAVE_KEYS) {
      window.localStorage.removeItem(legacyKey);
    }
  } catch {
    // ignore storage errors
  }
}
