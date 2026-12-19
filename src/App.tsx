import { useCallback, useEffect, useRef, useState } from 'react';
import { BlueprintModal } from './components/BlueprintModal';
import { EndingModal } from './components/EndingModal';
import { ForgeModal } from './components/ForgeModal';
import { GameHud } from './components/GameHud';
import { InventoryModal } from './components/InventoryModal';
import { SettingsModal } from './components/SettingsModal';
import { TitleOverlay } from './components/TitleOverlay';
import { VitalsStatsModal } from './components/VitalsStatsModal';
import { WorldAtlasModal } from './components/WorldAtlasModal';
import { WorldMapModal } from './components/WorldMapModal';
import { GriddEngine } from './game/engine';
import type { ExtractedPackSnapshot, FoliageSlot, FoliageSlotStatus } from './game/foliageAssets';
import type { ExtractedNpcPackSnapshot, NpcSlot, NpcSlotStatus } from './game/npcAssets';
import {
  isSafeModeAutoSuggested,
  isSafeModeEnabled,
  loadGraphicsSettings,
  saveGraphicsSettings,
  setSafeModeEnabled,
  type GraphicsQualitySetting,
} from './game/performance';
import { APP_VERSION, readSavePreviewMeta } from './game/saveData';
import { exitAndroidApp, subscribeAndroidBackButton } from './utils/androidBack';
import {
  isFullscreenActive,
  subscribeFullscreenChange,
  toggleFullscreen,
} from './utils/fullscreen';
import { defaultGamepadSettings } from './game/gamepad';
import {
  REGION_META,
  type EndingId,
  type HudSnapshot,
  type RegionId,
  type SpellId,
  type TimeOfDayPhase,
  type WeatherType,
} from './game/types';

const ACT_ROMAN: Record<number, string> = {
  1: 'Act I',
  2: 'Act II',
  3: 'Act III',
  4: 'Act IV',
  5: 'Act V',
};

function readInitialSaveMeta() {
  return readSavePreviewMeta();
}

const INITIAL_HUD: HudSnapshot = {
  started: false,
  hasSavedGame: false,
  act: 1,
  region: 'whispering_woods',
  regionTitle: 'Whispering Woods',
  regionSubtitle: 'Act I · The Sleeping Forest',
  hp: 100,
  maxHp: 100,
  mana: 80,
  maxMana: 80,
  stamina: 100,
  maxStamina: 100,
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
  hasLunarHeart: false,
  hasSolarHeart: false,
  activeSpell: 'ember_spark',
  unlockedSpells: [],
  spellWheelSlots: ['ember_spark', null, null, null],
  spellCooldowns: {
    ember_spark: 0,
    frost_veil: 0,
    starfall: 0,
    gravity_thread: 0,
    rift_step: 0,
    reality_stitch: 0,
    shadow_veil: 0,
    lunar_heart: 0,
    solar_heart: 0,
  },
  equippedTrinket: null,
  ownedTrinkets: [],
  companionRecruited: false,
  activeQuests: ['quest_ember_watch'],
  completedQuests: [],
  brokenWallsCount: 0,
  postGamePortalsUnlocked: false,
  eyeBeyondOpened: false,
  frostVeilActive: false,
  frostVeilTimer: 0,
  realityStitchActive: false,
  realityStitchTimer: 0,
  shadowVeilActive: false,
  shadowVeilTimer: 0,
  lunarSlowActive: false,
  solarBlindingFlash: false,
  villagerTrust: 10,
  villageTrust: {
    hollowbrook: 10,
    mistveil_landing: 5,
    thornwatch_outpost: 5,
  },
  trustTierIndex: 0,
  trustTierName: 'Stranger',
  survivorCount: 0,
  moonShards: 25,
  potions: 3,
  ores: {
    moonstone: 0,
    ember_ore: 0,
    ancient_iron: 0,
    void_crystal: 0,
  },
  equippedGear: {
    main_weapon: 'damaged_sword_gear',
    chest: 'wanderer_cloak',
    magical_accessory: 'celestial_pendant',
  },
  ownedGear: ['damaged_sword_gear', 'wanderer_cloak', 'celestial_pendant'],
  stats: {
    attackPower: 22,
    maxHp: 100,
    maxMana: 80,
    manaRegenBonus: 0,
    damageReduction: 0.05,
    moveSpeedBonus: 0,
    riftCooldownReduction: 0,
    frostDurationBonus: 0,
    thornDamage: 0,
    manaCostMultiplier: 1,
    cooldownMultiplier: 1,
    healMultiplier: 1,
    shardMultiplier: 1,
    killHealHp: 0,
    killHealMana: 0,
    passiveRegen: 0,
    revealsSecrets: false,
    critChance: 0,
    spellDamageMultiplier: 1,
    heavyDamageMultiplier: 1,
    parryWindowBonus: 0,
    poiseDamageMultiplier: 1,
  },
  metMages: [],
  unlockedShrines: ['whispering_woods'],
  openedChestsCount: 0,
  weather: 'clear',
  timeOfDay: 'midnight',
  dreamCycle: 1,
  chosenEnding: null,
  defeatedHollowStag: false,
  defeatedGravekeeper: false,
  defeatedFacelessKing: false,
  defeatedMirrorWanderer: false,
  defeatedHollowMoon: false,
  defeatedHollowSun: false,
  defeatedHollowGaze: false,
  hasRoyalMemoryFragment: false,
  hasCelestialKey: false,
  catacombGateOpen: false,
  riverCausewayRaised: false,
  castleSecretOpened: false,
  observatoryVaultOpened: false,
  braziersLit: 0,
  braziersTotal: 0,
  anchorsAligned: 0,
  anchorsTotal: 0,
  memoriesFound: 0,
  treesTurnedCount: 0,
  starsShiftedCount: 0,
  villageLoopCycle: 1,
  hollowGazePhase: 0,
  objective: 'Follow the pale lantern trail to The Blue Hermit’s Watchtower or Hollowbrook Village.',
  nearbyPrompt: null,
  boss: null,
  activeNightOfAsh: null,
  dialogue: null,
  cutscene: null,
  transitionVeil: null,
  forgeOpen: false,
  endingModalOpen: false,
  toast: null,
  playerDead: false,
  activeWeaponCategory: 'sword',
  activeWeaponName: 'Damaged Wanderer Sword',
  comboStep: 0,
  heavyChargeRatio: 0,
  isGuarding: false,
  isParryWindow: false,
  combatCallout: null,
  battleSubtitle: null,
  currentTrackTitle: 'Veil of the Sleeping Synth',
  act1Complete: false,
  act2Complete: false,
  act3Complete: false,
  act4Complete: false,
  cameraMode: 'spv',
  worldCoordsLabel: '35.0E · 20.0N mi',
  hasHeartOfWinter: false,
  hasIceStaff: false,
  defeatedFrostGolem: false,
  defeatedLavaQueen: false,
  rescuedSlavesCount: 0,
  achievements: [],
  stealthAlertLevel: 0,
  inVolcanoStealthZone: false,
  volcanoAlarmActive: false,
  cooledBraziersCount: 0,
  achievementBanner: null,
  graphicsSettings: loadGraphicsSettings(),
  perfTelemetry: null,
  gamepadActive: false,
  gamepadName: '',
  gamepadSettings: defaultGamepadSettings(),
  isSprintToggled: false,
  isStealthCrouched: false,
  lockedTargetName: null,
  acidFlash: false,
  nearAcidParkour: false,
  playerX: 0,
  playerZ: 0,
  headingDeg: 180,
  coordsCompactLabel: '35.0° E · 20.0° N',
  spiritSightActive: false,
  questWaypoint: null,
};

const HUD_PREFS_KEY = 'gridd_hud_prefs_v1';

function loadHudPrefs(): { showQuestCompass: boolean; showNetworkLatency: boolean } {
  try {
    const raw = window.localStorage.getItem(HUD_PREFS_KEY);
    if (!raw) return { showQuestCompass: true, showNetworkLatency: false };
    const parsed = JSON.parse(raw) as Partial<{ showQuestCompass: boolean; showNetworkLatency: boolean }>;
    return {
      showQuestCompass: parsed.showQuestCompass ?? true,
      showNetworkLatency: Boolean(parsed.showNetworkLatency),
    };
  } catch {
    return { showQuestCompass: true, showNetworkLatency: false };
  }
}

function saveHudPrefs(prefs: { showQuestCompass: boolean; showNetworkLatency: boolean }): void {
  try {
    window.localStorage.setItem(HUD_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GriddEngine | null>(null);
  const unsubAssetsRef = useRef<Array<() => void>>([]);
  const lastLaunchModeRef = useRef<'continue' | 'new'>('continue');

  const [hud, setHud] = useState<HudSnapshot>(() => {
    const meta = readInitialSaveMeta();
    return {
      ...INITIAL_HUD,
      hasSavedGame: meta.hasSavedGame,
      regionTitle: meta.regionTitle,
      act: meta.act,
      graphicsSettings: loadGraphicsSettings(),
    };
  });
  const [safeMode, setSafeMode] = useState<boolean>(() => isSafeModeEnabled());
  const [safeModeSuggested] = useState<boolean>(() => isSafeModeAutoSuggested());
  const [booting, setBooting] = useState(false);
  const [fatalError, setFatalError] = useState<string | null>(null);
  const [ps1Mode, setPs1Mode] = useState(false);
  const [muted, setMuted] = useState(false);
  const [cameraSensitivity, setCameraSensitivity] = useState(1);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [vitalsOpen, setVitalsOpen] = useState(false);
  const [worldMapOpen, setWorldMapOpen] = useState(false);
  const [worldMapCodexOpen, setWorldMapCodexOpen] = useState(false);
  const [closeCodexSignal, setCloseCodexSignal] = useState(0);
  const [customWaypointRegion, setCustomWaypointRegion] = useState<RegionId | null>(null);
  const [returnToMapFromBlueprint, setReturnToMapFromBlueprint] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [exitNotice, setExitNotice] = useState(false);
  const [blueprintOpen, setBlueprintOpen] = useState(false);
  const [portalsOpen, setPortalsOpen] = useState(false);
  const [hudPrefs, setHudPrefs] = useState(() => loadHudPrefs());
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => isFullscreenActive());
  const [fullscreenNote, setFullscreenNote] = useState<string | null>(null);
  const [foliageAssets, setFoliageAssets] = useState<FoliageSlotStatus[]>([]);
  const [foliagePack, setFoliagePack] = useState<ExtractedPackSnapshot>({
    packName: null,
    loading: false,
    error: null,
    items: [],
  });
  const [npcAssets, setNpcAssets] = useState<NpcSlotStatus[]>([]);
  const [npcPack, setNpcPack] = useState<ExtractedNpcPackSnapshot>({
    packName: null,
    loading: false,
    error: null,
    items: [],
  });

  const teardownEngine = useCallback(() => {
    for (const unsub of unsubAssetsRef.current) {
      unsub();
    }
    unsubAssetsRef.current = [];
    if (engineRef.current) {
      try {
        engineRef.current.dispose();
      } catch {
        // ignore dispose errors after context loss
      }
      engineRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      teardownEngine();
    };
  }, [teardownEngine]);

  // Boot-First: Only allocate WebGLRenderer & world when the user taps Continue / New Journey
  const bootAndStart = useCallback(
    (mode: 'continue' | 'new', overrideSafeMode?: boolean) => {
      const el = canvasMountRef.current;
      if (!el || booting) return;
      const useSafe = overrideSafeMode ?? safeMode;
      if (overrideSafeMode !== undefined) {
        setSafeMode(overrideSafeMode);
        setSafeModeEnabled(overrideSafeMode);
      }
      lastLaunchModeRef.current = mode;
      setFatalError(null);
      setBooting(true);

      // Yield once so "Entering Gridd..." paints before synchronous scene setup
      window.setTimeout(() => {
        try {
          teardownEngine();
          const engine = new GriddEngine(
            el,
            (snap) => {
              setHud(snap);
            },
            {
              safeMode: useSafe,
              onFatalError: (msg) => {
                setFatalError(msg);
                setBooting(false);
              },
            },
          );
          engineRef.current = engine;
          if (ps1Mode) engine.setPs1RetroMode(true);
          if (muted) engine.toggleMute();
          if (cameraSensitivity !== 1) engine.setCameraSensitivity(cameraSensitivity);

          setFoliageAssets(engine.getFoliageAssetStatus());
          setFoliagePack(engine.getExtractedFoliagePack());
          setNpcAssets(engine.getNpcAssetStatus());
          setNpcPack(engine.getExtractedNpcPack());

          const unsubFoliage = engine.subscribeFoliageAssets(() => {
            setFoliageAssets(engine.getFoliageAssetStatus());
            setFoliagePack(engine.getExtractedFoliagePack());
          });
          const unsubNpc = engine.subscribeNpcAssets(() => {
            setNpcAssets(engine.getNpcAssetStatus());
            setNpcPack(engine.getExtractedNpcPack());
          });
          unsubAssetsRef.current = [unsubFoliage, unsubNpc];

          if (mode === 'continue') {
            engine.continueJourney();
          } else {
            engine.startNewJourney();
          }
          setBooting(false);
        } catch (err) {
          teardownEngine();
          setBooting(false);
          const msg =
            err instanceof Error
              ? err.message
              : 'Device memory was insufficient to start 3D graphics.';
          setFatalError(`${msg} Try Safe Mode / Low-RAM Boot to play smoothly.`);
        }
      }, 24);
    },
    [booting, safeMode, teardownEngine, ps1Mode, muted, cameraSensitivity],
  );

  const handleToggleSafeMode = useCallback(() => {
    setSafeMode((prev) => {
      const next = !prev;
      setSafeModeEnabled(next);
      return next;
    });
  }, []);

  // Unified Back handler (Android hardware Back button, Escape, WebView popstate)
  // Closes overlays strictly in order: Exit Dialog -> Codex -> Map -> Other Modals -> Settings -> Pause -> Exit Prompt
  const handleBackNavigation = useCallback(() => {
    if (exitConfirmOpen) {
      setExitConfirmOpen(false);
      return;
    }
    if (blueprintOpen) {
      setBlueprintOpen(false);
      if (returnToMapFromBlueprint) {
        setReturnToMapFromBlueprint(false);
        setWorldMapOpen(true);
      }
      return;
    }
    if (worldMapOpen) {
      if (worldMapCodexOpen) {
        setCloseCodexSignal((n) => n + 1);
      } else {
        setWorldMapOpen(false);
      }
      return;
    }
    if (vitalsOpen) {
      setVitalsOpen(false);
      return;
    }
    if (inventoryOpen) {
      setInventoryOpen(false);
      return;
    }
    if (portalsOpen) {
      setPortalsOpen(false);
      return;
    }
    if (hud.forgeOpen) {
      engineRef.current?.setForgeOpen(false);
      return;
    }
    if (hud.endingModalOpen) {
      engineRef.current?.setEndingModalOpen(false);
      return;
    }
    if (settingsOpen) {
      setSettingsOpen(false);
      return;
    }
    if (pauseOpen) {
      setExitConfirmOpen(true);
      return;
    }
    if (hud.started) {
      setPauseOpen(true);
      return;
    }
    setExitConfirmOpen(true);
  }, [
    exitConfirmOpen,
    blueprintOpen,
    returnToMapFromBlueprint,
    worldMapOpen,
    worldMapCodexOpen,
    vitalsOpen,
    inventoryOpen,
    portalsOpen,
    hud.forgeOpen,
    hud.endingModalOpen,
    hud.started,
    settingsOpen,
    pauseOpen,
  ]);

  useEffect(() => {
    return subscribeAndroidBackButton(handleBackNavigation);
  }, [handleBackNavigation]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'KeyI' || e.code === 'Tab') {
        if (hud.started && !hud.cutscene && !pauseOpen && !exitConfirmOpen) {
          e.preventDefault();
          setInventoryOpen((prev) => !prev);
        }
      } else if (e.code === 'Escape') {
        if (worldMapOpen) return; // WorldMapModal handles Escape cleanly (Codex -> Map)
        handleBackNavigation();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hud.started, hud.cutscene, pauseOpen, exitConfirmOpen, worldMapOpen, handleBackNavigation]);

  // Fullscreen viewport change listener & WebGL renderer resize sync
  useEffect(() => {
    const syncViewport = (active: boolean) => {
      setIsFullscreen(active);
      engineRef.current?.handleViewportResize();
      window.setTimeout(() => {
        engineRef.current?.handleViewportResize();
      }, 120);
    };
    return subscribeFullscreenChange(syncViewport);
  }, []);

  // Touch / Screen Tap restores on-screen MobileControls cleanly when DualShock was active
  useEffect(() => {
    const restoreTouch = () => {
      engineRef.current?.setTouchInputMode();
    };
    window.addEventListener('touchstart', restoreTouch, { passive: true });
    window.addEventListener('pointerdown', restoreTouch, { passive: true });
    return () => {
      window.removeEventListener('touchstart', restoreTouch);
      window.removeEventListener('pointerdown', restoreTouch);
    };
  }, []);

  // Pause combat/camera orbit while World Map or Pause menu is open
  useEffect(() => {
    engineRef.current?.setUiPaused(worldMapOpen || pauseOpen || exitConfirmOpen);
  }, [worldMapOpen, pauseOpen, exitConfirmOpen]);

  // DualShock Options / Share / Map / Circle UI menu shortcuts
  useEffect(() => {
    engineRef.current?.setGamepadUiHandlers({
      onToggleSettings: () => {
        setWorldMapOpen(false);
        setInventoryOpen(false);
        setBlueprintOpen(false);
        setPortalsOpen(false);
        setSettingsOpen((prev) => !prev);
      },
      onToggleInventory: () => {
        if (!hud.started || hud.cutscene) return;
        setWorldMapOpen(false);
        setSettingsOpen(false);
        setBlueprintOpen(false);
        setPortalsOpen(false);
        setInventoryOpen((prev) => !prev);
      },
      onToggleMap: () => {
        if (!hud.started || hud.cutscene) return;
        setSettingsOpen(false);
        setInventoryOpen(false);
        setBlueprintOpen(false);
        setPortalsOpen(false);
        setWorldMapOpen((prev) => !prev);
      },
      onBackMenu: () => {
        if (blueprintOpen) {
          setBlueprintOpen(false);
          if (returnToMapFromBlueprint) {
            setReturnToMapFromBlueprint(false);
            setWorldMapOpen(true);
          }
          return true;
        }
        if (worldMapOpen) {
          return true;
        }
        if (vitalsOpen) {
          setVitalsOpen(false);
          return true;
        }
        if (inventoryOpen) {
          setInventoryOpen(false);
          return true;
        }
        if (portalsOpen) {
          setPortalsOpen(false);
          return true;
        }
        if (settingsOpen) {
          setSettingsOpen(false);
          return true;
        }
        if (hud.forgeOpen) {
          engineRef.current?.setForgeOpen(false);
          return true;
        }
        if (hud.endingModalOpen) {
          engineRef.current?.setEndingModalOpen(false);
          return true;
        }
        return false;
      },
    });
  }, [
    hud.started,
    hud.cutscene,
    hud.forgeOpen,
    hud.endingModalOpen,
    blueprintOpen,
    returnToMapFromBlueprint,
    worldMapOpen,
    vitalsOpen,
    inventoryOpen,
    portalsOpen,
    settingsOpen,
  ]);

  const handleToggleFullscreen = useCallback(async () => {
    const res = await toggleFullscreen();
    setIsFullscreen(res.active);
    if (res.blocked && res.message) {
      setFullscreenNote(res.message);
    } else {
      setFullscreenNote(null);
    }
    engineRef.current?.handleViewportResize();
    window.setTimeout(() => engineRef.current?.handleViewportResize(), 120);
  }, []);

  const handleTogglePs1 = useCallback(() => {
    setPs1Mode((prev) => {
      const next = !prev;
      engineRef.current?.setPs1RetroMode(next);
      return next;
    });
  }, []);

  const handleToggleMute = useCallback(() => {
    const isNowMuted = engineRef.current?.toggleMute() ?? !muted;
    setMuted(isNowMuted);
  }, [muted]);

  const handleSensitivityChange = useCallback((value: number) => {
    setCameraSensitivity(value);
    engineRef.current?.setCameraSensitivity(value);
  }, []);

  const handleStickMove = useCallback((x: number, z: number) => {
    engineRef.current?.setVirtualStick(x, z);
  }, []);

  const handleCameraDrag = useCallback((dx: number, dy: number) => {
    engineRef.current?.rotateCameraDelta(dx, dy);
  }, []);

  const handleCameraDragStart = useCallback(() => {
    engineRef.current?.setCameraDragging(true);
  }, []);

  const handleCameraDragEnd = useCallback(() => {
    engineRef.current?.setCameraDragging(false);
  }, []);

  const handleToggleCameraMode = useCallback(() => {
    engineRef.current?.toggleCameraMode();
  }, []);

  const handleAttackStart = useCallback(() => {
    engineRef.current?.beginAttackCharge();
  }, []);

  const handleAttackRelease = useCallback(() => {
    engineRef.current?.releaseAttackCharge();
  }, []);

  const handleAttackCancel = useCallback(() => {
    engineRef.current?.cancelAttackCharge();
  }, []);

  const handleGuardStart = useCallback(() => {
    engineRef.current?.setGuarding(true);
  }, []);

  const handleGuardEnd = useCallback(() => {
    engineRef.current?.setGuarding(false);
  }, []);

  const progressSnapshot = hud.endingModalOpen
    ? engineRef.current?.getProgressSnapshot() ?? null
    : null;

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#070716] select-none touch-none">
      {/* Isolated WebGL canvas mount */}
      <div
        ref={canvasMountRef}
        className={`absolute inset-0 w-full h-full ${ps1Mode ? 'ps1-canvas-pixelated' : ''}`}
      />

      {/* Optional PS1 CRT Scanline + Vignette Layer */}
      {ps1Mode && <div className="pointer-events-none fixed inset-0 z-10 ps1-crt-overlay" />}

      {/* Clean Main Menu (Mounts immediately on Frame 1 with zero WebGL allocation) */}
      {!hud.started && !settingsOpen && !blueprintOpen && !fatalError && (
        <TitleOverlay
          hasSavedGame={hud.hasSavedGame}
          savedRegionTitle={hud.hasSavedGame ? hud.regionTitle : undefined}
          savedActLabel={hud.hasSavedGame ? (ACT_ROMAN[hud.act] ?? `Act ${hud.act}`) : undefined}
          isFullscreen={isFullscreen}
          fullscreenNote={fullscreenNote}
          safeMode={safeMode}
          safeModeSuggested={safeModeSuggested}
          versionLabel={APP_VERSION}
          booting={booting}
          onContinue={() => bootAndStart('continue')}
          onNewJourney={() => bootAndStart('new')}
          onOpenSettings={() => setSettingsOpen(true)}
          onToggleFullscreen={() => {
            void handleToggleFullscreen();
          }}
          onToggleSafeMode={handleToggleSafeMode}
        />
      )}

      {/* Clean Recovery Screen on WebGL OOM / Context Loss */}
      {fatalError && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center px-6 bg-[#070716]/95 text-center">
          <div className="max-w-sm w-full border border-[#7c4855] bg-[#140d1b] p-6">
            <h2 className="font-display text-lg font-bold uppercase tracking-wider text-[#ffd6d6]">
              Graphics Recovery
            </h2>
            <p className="mt-3 text-xs leading-relaxed text-[#d7c6cf]">{fatalError}</p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => bootAndStart(lastLaunchModeRef.current, true)}
                className="w-full min-h-[46px] border border-[#f2c48d]/80 bg-[#2a1f12] hover:bg-[#382918] text-[#ffe2ba] font-display text-xs font-semibold uppercase tracking-wider cursor-pointer"
              >
                Retry in Safe Mode
              </button>
              <button
                type="button"
                onClick={() => bootAndStart(lastLaunchModeRef.current, false)}
                className="w-full min-h-[44px] border border-[#3e4675] bg-[#11152c] hover:bg-[#191f40] text-[#dce2f7] font-display text-xs font-semibold uppercase tracking-wider cursor-pointer"
              >
                Retry Normal Mode
              </button>
              <button
                type="button"
                onClick={() => {
                  teardownEngine();
                  setFatalError(null);
                  setHud((prev) => ({ ...prev, started: false }));
                }}
                className="w-full min-h-[44px] border border-[#2a2f52] bg-[#0b0d1d] hover:bg-[#131730] text-[#aeb7d4] font-display text-xs font-semibold uppercase tracking-wider cursor-pointer"
              >
                Return to Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile-First Gameplay HUD + Touch Controls + 4-Quadrant Spell Wheel */}
      {hud.started && (
        <GameHud
          hud={hud}
          showQuestCompass={hudPrefs.showQuestCompass}
          showNetworkLatency={hudPrefs.showNetworkLatency}
          onOpenVitals={() => setVitalsOpen(true)}
          onOpenInventory={() => setInventoryOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenMap={() => setWorldMapOpen(true)}
          onOpenEndings={() => engineRef.current?.setEndingModalOpen(true)}
          onToggleSpiritSight={() => engineRef.current?.toggleSpiritSight()}
          onDismissDialogue={() => engineRef.current?.dismissDialogue()}
          onAdvanceCutscene={() => engineRef.current?.advanceCutscene()}
          onSkipCutscene={() => engineRef.current?.skipCutscene()}
          onRespawn={() => engineRef.current?.respawnAtSafeSpot()}
          onStickMove={handleStickMove}
          onCameraDrag={handleCameraDrag}
          onCameraDragStart={handleCameraDragStart}
          onCameraDragEnd={handleCameraDragEnd}
          onAttackStart={handleAttackStart}
          onAttackRelease={handleAttackRelease}
          onAttackCancel={handleAttackCancel}
          onGuardStart={handleGuardStart}
          onGuardEnd={handleGuardEnd}
          onDodge={() => engineRef.current?.performDodge()}
          onJump={() => engineRef.current?.performJump()}
          onInteract={() => engineRef.current?.performInteract()}
          onUsePotion={() => engineRef.current?.usePotion()}
          onCastSpell={(spellId?: SpellId) => engineRef.current?.castSpell(spellId)}
          onSelectSpell={(spellId: SpellId) => engineRef.current?.setActiveSpell(spellId)}
        />
      )}

      {/* Vitals & Character Stats Quick Modal */}
      <VitalsStatsModal open={vitalsOpen} hud={hud} onClose={() => setVitalsOpen(false)} />

      {/* Full Interactive 100km World Map Overlay (DOM reused; WebP lazy-loaded on first open) */}
      <WorldMapModal
        open={worldMapOpen}
        hud={hud}
        safeMode={safeMode}
        showWaypointMarker={hudPrefs.showQuestCompass}
        customWaypointRegion={customWaypointRegion}
        onSetWaypoint={(regionId) => {
          setCustomWaypointRegion(regionId);
          engineRef.current?.setCustomWaypoint(regionId);
        }}
        onFastTravel={
          hud.postGamePortalsUnlocked
            ? (regionId) => {
                engineRef.current?.warpToRegion(regionId);
              }
            : undefined
        }
        onOpenCodexArchive={() => {
          setWorldMapOpen(false);
          setReturnToMapFromBlueprint(true);
          setBlueprintOpen(true);
        }}
        onOpenPortals={
          hud.postGamePortalsUnlocked
            ? () => {
                setWorldMapOpen(false);
                setPortalsOpen(true);
              }
            : undefined
        }
        onCodexOpenChange={setWorldMapCodexOpen}
        closeCodexSignal={closeCodexSignal}
        onClose={() => setWorldMapOpen(false)}
      />

      {/* Unified Inventory (Weapons, Armor, Trinkets, Spells & 4-Quadrant Wheel — Zero Teleporting) */}
      <InventoryModal
        open={inventoryOpen}
        hud={hud}
        onClose={() => setInventoryOpen(false)}
        onEquipGear={(itemId: string) => engineRef.current?.equipGearItem(itemId)}
        onEquipTrinket={(trinketId: string | null) => engineRef.current?.equipTrinket(trinketId)}
        onSelectSpell={(spellId: SpellId) => engineRef.current?.setActiveSpell(spellId)}
        onSetWheelSlot={(slotIndex, spellId) => engineRef.current?.setWheelSlot(slotIndex, spellId)}
      />

      {/* Settings, Quest Journal, GLB Foliage Loader & Post-Game Portal Network Access */}
      <SettingsModal
        open={settingsOpen}
        hud={hud}
        muted={muted}
        ps1Mode={ps1Mode}
        isFullscreen={isFullscreen}
        fullscreenNote={fullscreenNote}
        cameraSensitivity={cameraSensitivity}
        foliageAssets={foliageAssets}
        foliagePack={foliagePack}
        npcAssets={npcAssets}
        npcPack={npcPack}
        showQuestCompass={hudPrefs.showQuestCompass}
        showNetworkLatency={hudPrefs.showNetworkLatency}
        onClose={() => setSettingsOpen(false)}
        onToggleMute={handleToggleMute}
        onTogglePs1Mode={handleTogglePs1}
        onToggleFullscreen={() => {
          void handleToggleFullscreen();
        }}
        onToggleQuestCompass={() => {
          setHudPrefs((prev) => {
            const next = { ...prev, showQuestCompass: !prev.showQuestCompass };
            saveHudPrefs(next);
            return next;
          });
        }}
        onToggleNetworkLatency={() => {
          setHudPrefs((prev) => {
            const next = { ...prev, showNetworkLatency: !prev.showNetworkLatency };
            saveHudPrefs(next);
            return next;
          });
        }}
        onSensitivityChange={handleSensitivityChange}
        onChangeGamepadDeadzone={(deadzone: number) => {
          engineRef.current?.updateGamepadSettings({ deadzone });
        }}
        onToggleGamepadInvertY={(invertY: boolean) => {
          engineRef.current?.updateGamepadSettings({ invertY });
        }}
        onSetGraphicsQuality={(preset: GraphicsQualitySetting) => {
          if (engineRef.current) {
            engineRef.current.setGraphicsQualityPreset(preset);
          } else {
            const next = { ...hud.graphicsSettings, qualityPreset: preset };
            saveGraphicsSettings(next);
            setHud((prev) => ({ ...prev, graphicsSettings: next }));
          }
        }}
        onToggleLowRenderScale={(enabled: boolean) => {
          if (engineRef.current) {
            engineRef.current.setLowRenderScale(enabled);
          } else {
            const next = { ...hud.graphicsSettings, lowRenderScale: enabled };
            saveGraphicsSettings(next);
            setHud((prev) => ({ ...prev, graphicsSettings: next }));
          }
        }}
        onToggleDynamicResolution={(enabled: boolean) => {
          if (engineRef.current) {
            engineRef.current.setDynamicResolution(enabled);
          } else {
            const next = { ...hud.graphicsSettings, dynamicResolution: enabled };
            saveGraphicsSettings(next);
            setHud((prev) => ({ ...prev, graphicsSettings: next }));
          }
        }}
        onToggleShowFpsHud={(enabled: boolean) => {
          if (engineRef.current) {
            engineRef.current.setShowFpsHud(enabled);
          } else {
            const next = { ...hud.graphicsSettings, showFpsHud: enabled };
            saveGraphicsSettings(next);
            setHud((prev) => ({ ...prev, graphicsSettings: next }));
          }
        }}
        onToggleBloom={(enabled: boolean) => {
          if (engineRef.current) {
            engineRef.current.setBloomEnabled(enabled);
          } else {
            const next = { ...hud.graphicsSettings, bloomEnabled: enabled };
            saveGraphicsSettings(next);
            setHud((prev) => ({ ...prev, graphicsSettings: next }));
          }
        }}
        onLoadFoliageFile={(slot: FoliageSlot, file: File) => {
          void engineRef.current?.loadFoliageGlbFile(slot, file);
        }}
        onLoadFoliagePack={(file: File) => {
          void engineRef.current?.loadFoliagePackFile(file);
        }}
        onAssignPackItem={(itemId: string, slot: FoliageSlot) => {
          engineRef.current?.assignExtractedFoliage(itemId, slot);
        }}
        onAutoAssignPack={() => {
          engineRef.current?.autoAssignFoliagePack();
        }}
        onClearFoliagePack={() => {
          engineRef.current?.clearExtractedFoliagePack();
        }}
        onLoadFoliageUrl={(slot: FoliageSlot, url: string) => {
          void engineRef.current?.loadFoliageGlbUrl(slot, url);
        }}
        onResetFoliageSlot={(slot: FoliageSlot) => {
          engineRef.current?.resetFoliageAsset(slot);
        }}
        onLoadNpcFile={(slot: NpcSlot, file: File) => {
          void engineRef.current?.loadNpcGlbFile(slot, file);
        }}
        onLoadNpcPack={(file: File) => {
          void engineRef.current?.loadNpcPackFile(file);
        }}
        onAssignNpcPackItem={(itemId: string, slot: NpcSlot) => {
          engineRef.current?.assignExtractedNpc(itemId, slot);
        }}
        onAutoAssignNpcPack={() => {
          engineRef.current?.autoAssignNpcPack();
        }}
        onClearNpcPack={() => {
          engineRef.current?.clearExtractedNpcPack();
        }}
        onLoadNpcUrl={(slot: NpcSlot, url: string) => {
          void engineRef.current?.loadNpcGlbUrl(slot, url);
        }}
        onChangeNpcHeight={(slot: NpcSlot, height: number) => {
          engineRef.current?.setNpcSlotHeight(slot, height);
        }}
        onResetNpcSlot={(slot: NpcSlot) => {
          engineRef.current?.resetNpcAsset(slot);
        }}
        onOpenBlueprint={() => {
          setSettingsOpen(false);
          setBlueprintOpen(true);
        }}
        onOpenPostGamePortals={() => {
          if (hud.postGamePortalsUnlocked) {
            setSettingsOpen(false);
            setPortalsOpen(true);
          }
        }}
        onResetSave={() => {
          engineRef.current?.resetProgress();
          setSettingsOpen(false);
        }}
      />

      {/* Ironbound Guild Forge Modal (Opened by interacting with Blacksmith NPCs in-world) */}
      {hud.forgeOpen && (
        <ForgeModal
          hud={hud}
          onRepairArmor={() => engineRef.current?.repairArmor()}
          onUpgradeWeapon={() => engineRef.current?.upgradeWeapon()}
          onUpgradeArmor={() => engineRef.current?.upgradeArmor()}
          onCraftGear={(itemId: string) => engineRef.current?.craftGearItem(itemId)}
          onEquipGear={(itemId: string) => engineRef.current?.equipGearItem(itemId)}
          onBuySecretBundle={(bundle) => engineRef.current?.buySecretShopBundle(bundle)}
          onClose={() => engineRef.current?.setForgeOpen(false)}
        />
      )}

      {/* Post-Game Portal Travel Network (Strictly Locked Until All 4 Acts Completed) */}
      {portalsOpen && hud.postGamePortalsUnlocked && (
        <WorldAtlasModal
          hud={hud}
          onFastTravel={(region: RegionId) => {
            engineRef.current?.warpToRegion(region);
            setPortalsOpen(false);
          }}
          onSetWeather={(weather: WeatherType) => engineRef.current?.setWeather(weather)}
          onSetTimeOfDay={(phase: TimeOfDayPhase) => engineRef.current?.setTimeOfDay(phase)}
          onOpenEndings={() => {
            setPortalsOpen(false);
            engineRef.current?.setEndingModalOpen(true);
          }}
          onClose={() => setPortalsOpen(false)}
        />
      )}

      {/* Branching Endings & Dream Cycle II+ Evaluator */}
      {hud.endingModalOpen && progressSnapshot && (
        <EndingModal
          progress={progressSnapshot}
          onSelectEnding={(endingId: EndingId) => engineRef.current?.selectEnding(endingId)}
          onBeginNextCycle={() => engineRef.current?.beginNextDreamCycle()}
          onClose={() => engineRef.current?.setEndingModalOpen(false)}
        />
      )}

      {/* Gridd World Codex / Blueprint */}
      {blueprintOpen && (
        <BlueprintModal
          initialAct={5}
          onClose={() => {
            setBlueprintOpen(false);
            if (returnToMapFromBlueprint) {
              setReturnToMapFromBlueprint(false);
              setWorldMapOpen(true);
            }
          }}
        />
      )}

      {/* Pause Menu (Opened via Android Hardware Back / Escape during gameplay) */}
      {pauseOpen && !settingsOpen && !worldMapOpen && !blueprintOpen && !exitConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Game Paused"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#04060f]/82 p-5"
        >
          <div className="gridd-menu-card w-full max-w-xs rounded-[6px] border-2 border-[#a88246] p-5 text-center">
            <h2 className="font-display text-lg font-bold tracking-[0.14em] text-[#ffe9b8] uppercase">
              Paused
            </h2>
            <p className="mt-1 font-mono-tabular text-[10px] tracking-wider text-[#9db4db]">
              {hud.regionTitle} · {APP_VERSION}
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setPauseOpen(false)}
                className="gridd-resume-btn min-h-[44px] w-full cursor-pointer rounded-[4px] border border-[#58d2ff]/90 font-display text-xs font-bold tracking-wider text-white uppercase"
              >
                Resume Game
              </button>
              <button
                type="button"
                onClick={() => {
                  setPauseOpen(false);
                  setWorldMapOpen(true);
                }}
                className="gridd-bronze-btn min-h-[42px] w-full cursor-pointer rounded-[4px] border border-[#7c6642] font-display text-xs font-bold tracking-wider text-[#f2e6cf] uppercase"
              >
                World Map
              </button>
              <button
                type="button"
                onClick={() => {
                  setPauseOpen(false);
                  setSettingsOpen(true);
                }}
                className="gridd-bronze-btn min-h-[42px] w-full cursor-pointer rounded-[4px] border border-[#7c6642] font-display text-xs font-bold tracking-wider text-[#f2e6cf] uppercase"
              >
                Settings
              </button>
              <button
                type="button"
                onClick={() => {
                  setPauseOpen(false);
                  teardownEngine();
                  const meta = readInitialSaveMeta();
                  setHud((prev) => ({
                    ...prev,
                    started: false,
                    hasSavedGame: meta.hasSavedGame,
                    regionTitle: meta.regionTitle,
                    act: meta.act,
                  }));
                }}
                className="min-h-[40px] w-full cursor-pointer rounded-[4px] border border-[#4a5670] bg-[#121728] font-display text-[11px] font-bold tracking-wider text-[#c9d4e8] uppercase hover:bg-[#1a223a]"
              >
                Return to Menu
              </button>
              <button
                type="button"
                onClick={() => setExitConfirmOpen(true)}
                className="min-h-[40px] w-full cursor-pointer rounded-[4px] border border-[#8c434d] bg-[#241016] font-display text-[11px] font-bold tracking-wider text-[#ffc9d0] uppercase hover:bg-[#361720]"
              >
                Exit Game
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Exit Confirmation Dialog (Hardware Back fallback before closing Android app) */}
      {exitConfirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Exit Game"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[#03050d]/86 p-5"
        >
          <div className="gridd-menu-card w-full max-w-xs rounded-[6px] border-2 border-[#a88246] p-5 text-center">
            <h2 className="font-display text-base font-bold tracking-[0.1em] text-[#ffe9b8] uppercase">
              Exit Fantasy Of Gridd?
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#ccd6ea]">
              Your latest progress is saved automatically under schema <span className="font-mono-tabular text-[#ffe08a]">fog_save_v1</span>.
            </p>
            {exitNotice && (
              <p className="mt-2 rounded border border-[#6e5b3b] bg-[#1a140d] px-2.5 py-1.5 text-[10px] text-[#f2cf8b]">
                Close this browser tab or swipe away the app to exit.
              </p>
            )}
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setExitNotice(false);
                  setExitConfirmOpen(false);
                }}
                className="min-h-[44px] cursor-pointer rounded-[4px] border border-[#58d2ff]/80 bg-[#0d2740] font-display text-xs font-bold tracking-wider text-[#a8f2ff] uppercase"
              >
                Stay
              </button>
              <button
                type="button"
                onClick={() => {
                  const exited = exitAndroidApp();
                  if (!exited) {
                    setExitNotice(true);
                  }
                }}
                className="min-h-[44px] cursor-pointer rounded-[4px] border border-[#d46050] bg-[#361514] font-display text-xs font-bold tracking-wider text-[#ffd5cc] uppercase"
              >
                Exit
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
