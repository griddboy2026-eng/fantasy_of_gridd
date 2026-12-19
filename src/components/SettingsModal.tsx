import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Cpu,
  Gamepad2,
  Gauge,
  Layers,
  Link2,
  Lock,
  Maximize2,
  Minimize2,
  Monitor,
  RotateCcw,
  ScrollText,
  Sparkles,
  Trash2,
  Trees,
  Trophy,
  Upload,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ExtractedPackSnapshot, FoliageSlot, FoliageSlotStatus } from '../game/foliageAssets';
import type { ExtractedNpcPackSnapshot, NpcSlot, NpcSlotStatus } from '../game/npcAssets';
import {
  QUALITY_TIER_PROFILES,
  type GraphicsQualitySetting,
} from '../game/performance';
import { ACHIEVEMENT_CATALOG, QUEST_CATALOG } from '../game/systems';
import type { HudSnapshot } from '../game/types';

const GRAPHICS_PRESET_OPTIONS: { id: GraphicsQualitySetting; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Medium' },
  { id: 'high', label: 'High' },
  { id: 'ultra', label: 'Ultra' },
];

const PACK_ASSIGN_SLOTS: { slot: FoliageSlot; label: string }[] = [
  { slot: 'tree', label: 'Tree' },
  { slot: 'bush', label: 'Bush' },
  { slot: 'grass', label: 'Grass' },
  { slot: 'mushroom', label: 'Shroom' },
  { slot: 'flower', label: 'Flower' },
];

const NPC_PACK_ASSIGN_SLOTS: { slot: NpcSlot; label: string }[] = [
  { slot: 'villager', label: 'Villager' },
  { slot: 'blacksmith', label: 'Smith' },
  { slot: 'guard', label: 'Guard' },
  { slot: 'elder', label: 'Elder' },
  { slot: 'companion', label: 'Companion' },
];

interface SettingsModalProps {
  open: boolean;
  hud: HudSnapshot;
  muted: boolean;
  ps1Mode: boolean;
  isFullscreen: boolean;
  fullscreenNote?: string | null;
  cameraSensitivity: number;
  foliageAssets: FoliageSlotStatus[];
  foliagePack: ExtractedPackSnapshot;
  npcAssets: NpcSlotStatus[];
  npcPack: ExtractedNpcPackSnapshot;
  showQuestCompass: boolean;
  showNetworkLatency: boolean;
  onClose: () => void;
  onToggleMute: () => void;
  onTogglePs1Mode: () => void;
  onToggleFullscreen: () => void;
  onToggleQuestCompass: () => void;
  onToggleNetworkLatency: () => void;
  onSensitivityChange: (value: number) => void;
  onChangeGamepadDeadzone: (value: number) => void;
  onToggleGamepadInvertY: (invert: boolean) => void;
  onSetGraphicsQuality: (preset: GraphicsQualitySetting) => void;
  onToggleLowRenderScale: (enabled: boolean) => void;
  onToggleDynamicResolution: (enabled: boolean) => void;
  onToggleShowFpsHud: (enabled: boolean) => void;
  onToggleBloom: (enabled: boolean) => void;
  onLoadFoliageFile: (slot: FoliageSlot, file: File) => void;
  onLoadFoliagePack: (file: File) => void;
  onAssignPackItem: (itemId: string, slot: FoliageSlot) => void;
  onAutoAssignPack: () => void;
  onClearFoliagePack: () => void;
  onLoadFoliageUrl: (slot: FoliageSlot, url: string) => void;
  onResetFoliageSlot: (slot: FoliageSlot) => void;
  onLoadNpcFile: (slot: NpcSlot, file: File) => void;
  onLoadNpcPack: (file: File) => void;
  onAssignNpcPackItem: (itemId: string, slot: NpcSlot) => void;
  onAutoAssignNpcPack: () => void;
  onClearNpcPack: () => void;
  onLoadNpcUrl: (slot: NpcSlot, url: string) => void;
  onChangeNpcHeight: (slot: NpcSlot, height: number) => void;
  onResetNpcSlot: (slot: NpcSlot) => void;
  onOpenBlueprint: () => void;
  onOpenPostGamePortals: () => void;
  onResetSave: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  hud,
  muted,
  ps1Mode,
  isFullscreen,
  fullscreenNote,
  cameraSensitivity,
  foliageAssets,
  foliagePack,
  npcAssets,
  npcPack,
  showQuestCompass,
  showNetworkLatency,
  onClose,
  onToggleMute,
  onTogglePs1Mode,
  onToggleFullscreen,
  onToggleQuestCompass,
  onToggleNetworkLatency,
  onSensitivityChange,
  onChangeGamepadDeadzone,
  onToggleGamepadInvertY,
  onSetGraphicsQuality,
  onToggleLowRenderScale,
  onToggleDynamicResolution,
  onToggleShowFpsHud,
  onToggleBloom,
  onLoadFoliageFile,
  onLoadFoliagePack,
  onAssignPackItem,
  onAutoAssignPack,
  onClearFoliagePack,
  onLoadFoliageUrl,
  onResetFoliageSlot,
  onLoadNpcFile,
  onLoadNpcPack,
  onAssignNpcPackItem,
  onAutoAssignNpcPack,
  onClearNpcPack,
  onLoadNpcUrl,
  onChangeNpcHeight,
  onResetNpcSlot,
  onOpenBlueprint,
  onOpenPostGamePortals,
  onResetSave,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const [foliageDrawerOpen, setFoliageDrawerOpen] = useState(false);
  const [npcDrawerOpen, setNpcDrawerOpen] = useState(false);
  const [urlInputs, setUrlInputs] = useState<Record<string, string>>({});
  const [npcUrlInputs, setNpcUrlInputs] = useState<Record<string, string>>({});

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#04050d]/85 p-3 sm:p-6">
      <div className="flex max-h-[88vh] w-full max-w-lg flex-col border-2 border-[#394882] bg-[#090c1d] text-[#e4ebff] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#252f59] px-4 py-3">
          <div>
            <h2 className="font-display text-base font-bold tracking-wider text-[#f3e5c3] uppercase">
              Settings & Journal
            </h2>
            <p className="text-[11px] text-[#8495c9]">
              Display · Touch Controls · Quests · Post-Game Portals
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmReset(false);
              onClose();
            }}
            aria-label="Close Settings"
            className="flex h-11 w-11 items-center justify-center border border-[#3a4678] bg-[#121733] text-[#c8d4fa]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {/* Gameplay HUD Preferences */}
          <div className="space-y-2.5">
            <div className="text-[10px] font-bold tracking-widest text-[#f2bc6d] uppercase">
              Gameplay
            </div>
            <button
              type="button"
              onClick={onToggleQuestCompass}
              className={`flex min-h-[46px] w-full items-center justify-between border px-3.5 text-left text-xs font-bold uppercase ${
                showQuestCompass
                  ? 'border-[#4eeeff] bg-[#102945] text-[#8ef6ff]'
                  : 'border-[#2f3b6b] bg-[#0e1329] text-[#b9c7ed]'
              }`}
            >
              <span className="flex items-center gap-2">
                <Compass className="h-4 w-4 shrink-0" />
                <span>Quest Compass / Waypoint Marker</span>
              </span>
              <span className="font-mono-tabular text-[10px]">
                {showQuestCompass ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleNetworkLatency}
              className={`flex min-h-[42px] w-full items-center justify-between border px-3.5 text-left text-[11px] font-bold uppercase ${
                showNetworkLatency
                  ? 'border-[#5ce3a0] bg-[#0d261d] text-[#8ff5c0]'
                  : 'border-[#2f3b6b] bg-[#0e1329] text-[#a9b8e3]'
              }`}
            >
              <span>Show Latency Indicator (Single-Player)</span>
              <span className="font-mono-tabular text-[10px]">
                {showNetworkLatency ? 'ON' : 'OFF'}
              </span>
            </button>
          </div>

          {/* Audio & Visual Controls */}
          <div className="space-y-2.5 border-t border-[#20294d] pt-3">
            <div className="text-[10px] font-bold tracking-widest text-[#7c8cc2] uppercase">
              Audio & Visuals
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onTogglePs1Mode}
                className={`flex min-h-[48px] items-center justify-center gap-2 border px-3 text-xs font-bold uppercase ${
                  ps1Mode
                    ? 'border-[#4eeeff] bg-[#11243f] text-[#7ceeff]'
                    : 'border-[#2f3b6b] bg-[#0e1329] text-[#a9b8e3]'
                }`}
              >
                <Monitor className="h-4 w-4 shrink-0" />
                <span>PS1 Retro: {ps1Mode ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleMute}
                className={`flex min-h-[48px] items-center justify-center gap-2 border px-3 text-xs font-bold uppercase ${
                  muted
                    ? 'border-[#7a3347] bg-[#261119] text-[#ff91a5]'
                    : 'border-[#2f3b6b] bg-[#0e1329] text-[#a9b8e3]'
                }`}
              >
                {muted ? <VolumeX className="h-4 w-4 shrink-0" /> : <Volume2 className="h-4 w-4 shrink-0" />}
                <span>Audio: {muted ? 'Muted' : 'ON'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleFullscreen}
              className={`flex min-h-[46px] w-full items-center justify-between border px-3.5 text-xs font-bold uppercase ${
                isFullscreen
                  ? 'border-[#4eeeff] bg-[#102945] text-[#8ef6ff]'
                  : 'border-[#2f3b6b] bg-[#0e1329] text-[#b9c7ed]'
              }`}
            >
              <span className="flex items-center gap-2">
                {isFullscreen ? (
                  <Minimize2 className="h-4 w-4 shrink-0" />
                ) : (
                  <Maximize2 className="h-4 w-4 shrink-0" />
                )}
                <span>{isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}</span>
              </span>
              <span className="font-mono-tabular text-[10px]">
                {isFullscreen ? 'ACTIVE' : 'WINDOWED'}
              </span>
            </button>

            {fullscreenNote && (
              <div className="border border-[#473859] bg-[#150f21] px-3 py-2 text-[11px] text-[#f2c48d]">
                {fullscreenNote}
              </div>
            )}

            <div className="flex items-center justify-between border border-[#232d54] bg-[#0b0f21] px-3 py-2 text-[11px]">
              <span className="text-[#8a9bc9]">Now Playing</span>
              <span className="truncate font-semibold text-[#d9e5ff]">{hud.currentTrackTitle}</span>
            </div>

            <div className="border border-[#263059] bg-[#0c1024] p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#c5d3f7]">Camera Look Sensitivity</span>
                <span className="font-mono-tabular text-[#62f0ff]">
                  {cameraSensitivity.toFixed(1)}x
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={2.0}
                step={0.1}
                value={cameraSensitivity}
                onChange={(e) => onSensitivityChange(Number(e.target.value))}
                className="mt-2 h-2 w-full accent-[#4eeeff]"
              />
            </div>

            {/* DualShock / Bluetooth Controller Settings */}
            <div className="space-y-2 border border-[#263059] bg-[#0c1024] p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-bold text-[#c5d3f7]">
                  <Gamepad2 className="h-4 w-4 text-[#62f0ff]" />
                  <span>DualShock Controller</span>
                </span>
                <span
                  className={`font-mono-tabular text-[10px] font-bold uppercase ${
                    hud.gamepadName ? 'text-[#6df2b0]' : 'text-[#7f92c7]'
                  }`}
                >
                  {hud.gamepadName ? hud.gamepadName : 'Standby (Pair Bluetooth)'}
                </span>
              </div>

              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#9cb0e0]">Stick Deadzone</span>
                <span className="font-mono-tabular text-[#62f0ff]">
                  {Math.round(hud.gamepadSettings.deadzone * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.05}
                max={0.35}
                step={0.01}
                value={hud.gamepadSettings.deadzone}
                onChange={(e) => onChangeGamepadDeadzone(Number(e.target.value))}
                className="h-2 w-full accent-[#4eeeff]"
              />

              <button
                type="button"
                onClick={() => onToggleGamepadInvertY(!hud.gamepadSettings.invertY)}
                className={`flex min-h-[42px] w-full items-center justify-between border px-3 text-[11px] font-bold uppercase ${
                  hud.gamepadSettings.invertY
                    ? 'border-[#4eeeff] bg-[#102540] text-[#8cf2ff]'
                    : 'border-[#2c3866] bg-[#0d1227] text-[#a2b2df]'
                }`}
              >
                <span>Invert Right-Stick Y</span>
                <span>{hud.gamepadSettings.invertY ? 'ON' : 'OFF'}</span>
              </button>

              <p className="text-[10px] leading-snug text-[#7f92c7]">
                Cross: Attack/Interact · Circle: Jump/Dodge · Square: Heavy · Triangle: Potion · L1: Parry/Guard · R1: Slash · R2: Spell/Staff · L2: Stealth · D-Pad: Spells · L3: Sprint · R3: Lock-On · Options: Settings
              </p>
            </div>
          </div>

          {/* Graphics & Performance Presets */}
          <div className="space-y-2.5 border-t border-[#20294d] pt-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[10px] font-bold tracking-widest text-[#62f0ff] uppercase">
                <Cpu className="h-3.5 w-3.5" />
                <span>Graphics Quality</span>
              </span>
              <span className="font-mono-tabular text-[10px] text-[#a9b8e3]">
                Active:{' '}
                <strong className="text-[#ffe3a3]">
                  {QUALITY_TIER_PROFILES[hud.perfTelemetry?.resolvedTier ?? 'medium'].label}
                </strong>
                {hud.perfTelemetry ? ` · ${hud.perfTelemetry.fps} FPS` : ''}
              </span>
            </div>

            <div className="grid grid-cols-5 gap-1.5">
              {GRAPHICS_PRESET_OPTIONS.map((opt) => {
                const selected = hud.graphicsSettings.qualityPreset === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onSetGraphicsQuality(opt.id)}
                    className={`min-h-[42px] border px-1.5 text-[11px] font-bold uppercase ${
                      selected
                        ? 'border-[#4eeeff] bg-[#102947] text-[#8ef3ff]'
                        : 'border-[#2c3866] bg-[#0d1227] text-[#9fb0de]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onToggleLowRenderScale(!hud.graphicsSettings.lowRenderScale)}
                className={`flex min-h-[44px] items-center justify-between border px-3 text-[11px] font-bold uppercase ${
                  hud.graphicsSettings.lowRenderScale
                    ? 'border-[#f2bc6d] bg-[#261c0f] text-[#ffe1a3]'
                    : 'border-[#2c3866] bg-[#0d1227] text-[#a2b2df]'
                }`}
              >
                <span>0.75x Scale</span>
                <span>{hud.graphicsSettings.lowRenderScale ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleDynamicResolution(!hud.graphicsSettings.dynamicResolution)}
                className={`flex min-h-[44px] items-center justify-between border px-3 text-[11px] font-bold uppercase ${
                  hud.graphicsSettings.dynamicResolution
                    ? 'border-[#4eeeff] bg-[#102540] text-[#8cf2ff]'
                    : 'border-[#2c3866] bg-[#0d1227] text-[#a2b2df]'
                }`}
              >
                <span>Dynamic Res</span>
                <span>{hud.graphicsSettings.dynamicResolution ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleBloom(!hud.graphicsSettings.bloomEnabled)}
                className={`flex min-h-[44px] items-center justify-between border px-3 text-[11px] font-bold uppercase ${
                  hud.graphicsSettings.bloomEnabled &&
                  QUALITY_TIER_PROFILES[hud.perfTelemetry?.resolvedTier ?? 'medium'].allowBloom
                    ? 'border-[#b97eff] bg-[#211338] text-[#e3c7ff]'
                    : 'border-[#2c3866] bg-[#0d1227] text-[#a2b2df]'
                }`}
              >
                <span>Bloom Glow</span>
                <span>
                  {!QUALITY_TIER_PROFILES[hud.perfTelemetry?.resolvedTier ?? 'medium'].allowBloom
                    ? 'HIGH+'
                    : hud.graphicsSettings.bloomEnabled
                      ? 'ON'
                      : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onToggleShowFpsHud(!hud.graphicsSettings.showFpsHud)}
                className={`flex min-h-[44px] items-center justify-between border px-3 text-[11px] font-bold uppercase ${
                  hud.graphicsSettings.showFpsHud
                    ? 'border-[#5ce3a0] bg-[#0d261d] text-[#8ff5c0]'
                    : 'border-[#2c3866] bg-[#0d1227] text-[#a2b2df]'
                }`}
              >
                <span className="flex items-center gap-1">
                  <Gauge className="h-3.5 w-3.5 shrink-0" />
                  <span>FPS HUD</span>
                </span>
                <span>{hud.graphicsSettings.showFpsHud ? 'ON' : 'OFF'}</span>
              </button>
            </div>

            {hud.perfTelemetry && (
              <div className="flex flex-wrap items-center justify-between gap-2 border border-[#222c52] bg-[#090d1d] px-3 py-1.5 font-mono-tabular text-[10px] text-[#8fa2d4]">
                <span>
                  Scale {Math.round(hud.perfTelemetry.renderScale * 100)}% (Dyn{' '}
                  {Math.round(hud.perfTelemetry.dynamicScale * 100)}%)
                </span>
                <span>
                  Geo {hud.perfTelemetry.geometries} · Tex {hud.perfTelemetry.textures}
                  {hud.perfTelemetry.heapMb !== null ? ` · ${hud.perfTelemetry.heapMb}MB` : ''}
                </span>
              </div>
            )}
          </div>

          {/* Quest Journal */}
          {hud.started && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-widest text-[#f2bc6d] uppercase">
                <ScrollText className="h-3.5 w-3.5" />
                <span>Journey Quests</span>
              </div>
              <div className="space-y-2">
                {QUEST_CATALOG.map((q) => {
                  const done = hud.completedQuests.includes(q.id);
                  const active = hud.activeQuests.includes(q.id);
                  if (!done && !active) return null;
                  return (
                    <div
                      key={q.id}
                      className={`border p-2.5 ${
                        done
                          ? 'border-[#265c4b] bg-[#0a1d19]'
                          : 'border-[#4d3c23] bg-[#17120c]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#f4e4c1]">{q.title}</span>
                        <span
                          className={`text-[9px] font-bold uppercase ${
                            done ? 'text-[#7ae8b8]' : 'text-[#f2bc6d]'
                          }`}
                        >
                          {done ? 'Completed' : 'Active'}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#aebde3]">{q.description}</div>
                      <div className="mt-1 text-[10px] text-[#62f0ff]">{q.rewardText}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Achievements */}
          {hud.started && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[10px] font-bold tracking-widest text-[#f2bc6d] uppercase">
                <span className="flex items-center gap-1.5">
                  <Trophy className="h-3.5 w-3.5" />
                  <span>Dream Achievements</span>
                </span>
                <span className="font-mono-tabular text-[#8eeeff]">
                  {hud.achievements.length} / {ACHIEVEMENT_CATALOG.length} Unlocked
                </span>
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {ACHIEVEMENT_CATALOG.map((ach) => {
                  const unlocked = hud.achievements.includes(ach.id);
                  return (
                    <div
                      key={ach.id}
                      className={`border p-2.5 ${
                        unlocked
                          ? 'border-[#7a6030] bg-[#1a140b]'
                          : 'border-[#20294d] bg-[#0b0f21]/80'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`truncate text-xs font-bold ${
                            unlocked ? 'text-[#ffe6a8]' : 'text-[#7383b5]'
                          }`}
                        >
                          {ach.title}
                        </span>
                        {unlocked ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#f2bc6d]" />
                        ) : (
                          <Lock className="h-3 w-3 shrink-0 text-[#4c5b8a]" />
                        )}
                      </div>
                      <div
                        className={`mt-0.5 text-[10px] leading-snug ${
                          unlocked ? 'text-[#d4c3a3]' : 'text-[#5b6a96]'
                        }`}
                      >
                        {ach.subtitle}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Post-Game Portal Travel Network (Strictly Locked Until All 4 Acts Completed) */}
          <div className="space-y-2">
            <div className="text-[10px] font-bold tracking-widest text-[#7c8cc2] uppercase">
              Realm Travel & Lore
            </div>

            {hud.postGamePortalsUnlocked ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPostGamePortals();
                }}
                className="flex min-h-[48px] w-full items-center justify-between border-2 border-[#4eeeff] bg-[#0f243d] px-4 text-xs font-bold tracking-wider text-[#9cf7ff] uppercase active:scale-95"
              >
                <span className="flex items-center gap-2">
                  <Compass className="h-4 w-4" />
                  Open Post-Game Portal Network
                </span>
                <span>Unlocked</span>
              </button>
            ) : (
              <div className="flex items-center gap-2.5 border border-[#282f52] bg-[#0b0e1f] px-3.5 py-3 text-xs text-[#818fb8]">
                <Lock className="h-4 w-4 shrink-0 text-[#f2bc6d]" />
                <span>
                  Portal Travel Network unlocks after completing all 4 Acts. Cross biomes on foot through forest trails and realm portals.
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenBlueprint();
              }}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 border border-[#344170] bg-[#101630] px-4 text-xs font-bold tracking-wider text-[#ced9fa] uppercase active:scale-95"
            >
              <BookOpen className="h-4 w-4" />
              <span>Gridd World Codex</span>
            </button>
          </div>

          {/* Custom .GLB Foliage Loader (Static public/assets/foliage/ + Runtime Device Upload) */}
          <div className="border border-[#27335c] bg-[#0a0e20]">
            <button
              type="button"
              onClick={() => setFoliageDrawerOpen((v) => !v)}
              className="flex min-h-[46px] w-full items-center justify-between px-3.5 text-left text-xs font-bold tracking-wider text-[#8ef0ff] uppercase"
            >
              <span className="flex items-center gap-2">
                <Trees className="h-4 w-4 shrink-0" />
                <span>Custom .GLB Foliage Loader</span>
              </span>
              {foliageDrawerOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>

            {foliageDrawerOpen && (
              <div className="space-y-3 border-t border-[#1e284a] p-3">
                <p className="text-[11px] leading-relaxed text-[#92a3d4]">
                  Drop <span className="font-semibold text-[#e5eeff]">tree.glb, bush.glb, grass.glb, mushroom.glb, flower.glb</span> into{' '}
                  <span className="font-mono text-[#6ef0ff]">public/assets/foliage/</span>, or pick{' '}
                  <span className="font-semibold text-[#e5eeff]">.glb / .gltf</span> files from your device below. Scale, X/Z centering, slope-safe grounding, shadows, and GPU wind bending apply automatically.
                </p>

                {/* Multi-Asset Foliage Pack Auto-Splitter */}
                <div className="space-y-2 border border-[#2d4870] bg-[#0b132a] p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-[#8ef0ff] uppercase">
                      <Layers className="h-3.5 w-3.5 shrink-0" />
                      <span>Multi-Asset Pack Auto-Splitter</span>
                    </div>
                    {foliagePack.items.length > 0 && (
                      <span className="border border-[#2f5d75] bg-[#0c2436] px-1.5 py-0.5 text-[9px] font-bold text-[#8ef6ff] uppercase">
                        {foliagePack.items.length} Sub-Mesh{foliagePack.items.length === 1 ? '' : 'es'}
                      </span>
                    )}
                  </div>

                  <p className="text-[10px] leading-relaxed text-[#8da3d4]">
                    Load a Sketchfab foliage pack (.glb/.gltf) with trees, flowers, mushrooms &amp; rocks side-by-side. Separated meshes are auto-split, centered at X/Z = 0, grounded at Y = 0, and ready to assign below.
                  </p>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <label className="flex min-h-[36px] flex-1 cursor-pointer items-center justify-center gap-1.5 border border-[#3c7399] bg-[#102642] px-3 text-[10px] font-bold tracking-wider text-[#a8f4ff] uppercase">
                      <Upload className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {foliagePack.loading ? 'Splitting Pack...' : 'Load Multi-Asset Pack (.glb/.gltf)'}
                      </span>
                      <input
                        type="file"
                        accept=".glb,.gltf"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) onLoadFoliagePack(file);
                          e.target.value = '';
                        }}
                      />
                    </label>

                    {foliagePack.items.length > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={onAutoAssignPack}
                          className="flex min-h-[36px] items-center gap-1 border border-[#3a6b68] bg-[#0e2a29] px-2.5 text-[10px] font-bold text-[#7df5d0] uppercase"
                        >
                          <Sparkles className="h-3 w-3" />
                          <span>Auto-Assign</span>
                        </button>
                        <button
                          type="button"
                          onClick={onClearFoliagePack}
                          aria-label="Clear extracted pack"
                          className="flex min-h-[36px] items-center gap-1 border border-[#5e3240] bg-[#241019] px-2 text-[10px] font-bold text-[#ff9db0] uppercase"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </>
                    )}
                  </div>

                  {foliagePack.error && (
                    <div className="text-[10px] font-medium text-[#ff8aa0]">{foliagePack.error}</div>
                  )}

                  {foliagePack.items.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-[10px] text-[#7f96cc]">
                        <span className="truncate font-semibold text-[#c9dcff]">
                          Pack: {foliagePack.packName}
                        </span>
                        <span className="shrink-0">Tap slot to assign</span>
                      </div>

                      <div className="max-h-56 space-y-1.5 overflow-y-auto pr-0.5">
                        {foliagePack.items.map((sub, idx) => (
                          <div
                            key={sub.id}
                            className="space-y-1.5 border border-[#22325c] bg-[#090f24] p-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="truncate text-[11px] font-bold text-[#e6efff]">
                                  {idx + 1}. {sub.name}
                                </div>
                                <div className="text-[9px] text-[#7c90c4]">
                                  {sub.partCount} mesh part{sub.partCount === 1 ? '' : 's'}
                                  {sub.suggestedSlot ? ` · Suggested: ${sub.suggestedSlot}` : ''}
                                </div>
                              </div>
                              {sub.assignedSlots.length > 0 && (
                                <span className="shrink-0 border border-[#3ae8ff] bg-[#0e2d3d] px-1.5 py-0.5 text-[9px] font-bold text-[#8ef6ff] uppercase">
                                  {sub.assignedSlots.join(', ')}
                                </span>
                              )}
                            </div>

                            <div className="grid grid-cols-5 gap-1">
                              {PACK_ASSIGN_SLOTS.map(({ slot, label }) => {
                                const isAssigned = sub.assignedSlots.includes(slot);
                                const isSuggested = !isAssigned && sub.suggestedSlot === slot;
                                return (
                                  <button
                                    key={slot}
                                    type="button"
                                    onClick={() => onAssignPackItem(sub.id, slot)}
                                    className={`min-h-[30px] border px-1 text-[9px] font-bold uppercase ${
                                      isAssigned
                                        ? 'border-[#4eeeff] bg-[#10344a] text-[#a6f8ff]'
                                        : isSuggested
                                          ? 'border-[#3d638a] bg-[#11203d] text-[#a9d7ff]'
                                          : 'border-[#27345e] bg-[#0e1530] text-[#95a8d9]'
                                    }`}
                                  >
                                    {label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {foliageAssets.map((item) => {
                  const urlVal = urlInputs[item.slot] ?? '';
                  return (
                    <div
                      key={item.slot}
                      className="space-y-2 border border-[#222d54] bg-[#0d1229] p-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#e7efff]">{item.label}</div>
                          <div className="truncate text-[10px] text-[#7f92c7]">
                            {item.loading ? 'Loading & normalizing model...' : item.assetName}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 border px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                            item.source === 'glb'
                              ? 'border-[#3ae8ff] bg-[#0e2d3d] text-[#8ef6ff]'
                              : 'border-[#333f6e] bg-[#131936] text-[#9eb0e0]'
                          }`}
                        >
                          {item.source === 'glb' ? 'GLB Active' : 'Fallback'}
                        </span>
                      </div>

                      {item.error && (
                        <div className="text-[10px] font-medium text-[#ff8aa0]">{item.error}</div>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5">
                        <label className="flex min-h-[34px] cursor-pointer items-center gap-1.5 border border-[#354880] bg-[#121a3b] px-2.5 text-[10px] font-bold text-[#c9dcff] uppercase">
                          <Upload className="h-3.5 w-3.5" />
                          <span>Choose .glb/.gltf</span>
                          <input
                            type="file"
                            accept=".glb,.gltf"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) onLoadFoliageFile(item.slot, file);
                              e.target.value = '';
                            }}
                          />
                        </label>

                        <div className="flex min-w-[140px] flex-1 items-center gap-1">
                          <input
                            type="url"
                            value={urlVal}
                            onChange={(e) =>
                              setUrlInputs((prev) => ({ ...prev, [item.slot]: e.target.value }))
                            }
                            placeholder={item.defaultPath}
                            className="h-[34px] min-w-0 flex-1 border border-[#2a3561] bg-[#080c1c] px-2 text-[11px] text-[#dbe6ff] placeholder:text-[#576796]"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (urlVal.trim()) onLoadFoliageUrl(item.slot, urlVal);
                            }}
                            aria-label={`Load ${item.slot} GLB URL`}
                            className="flex h-[34px] items-center gap-1 border border-[#2e5d75] bg-[#0f2438] px-2 text-[10px] font-bold text-[#7ceeff] uppercase"
                          >
                            <Link2 className="h-3 w-3" />
                            <span>Load</span>
                          </button>
                        </div>

                        {item.source === 'glb' && (
                          <button
                            type="button"
                            onClick={() => onResetFoliageSlot(item.slot)}
                            className="flex h-[34px] items-center gap-1 border border-[#5e3240] bg-[#241019] px-2 text-[10px] font-bold text-[#ff9db0] uppercase"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>Reset</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Custom .GLB NPC Loader (Static public/assets/npcs/ + Runtime Device Upload & Rigged Animation) */}
          <div className="border border-[#27335c] bg-[#0a0e20]">
            <button
              type="button"
              onClick={() => setNpcDrawerOpen((v) => !v)}
              className="flex min-h-[46px] w-full items-center justify-between px-3.5 text-left text-xs font-bold tracking-wider text-[#ffd98e] uppercase"
            >
              <span className="flex items-center gap-2">
                <Users className="h-4 w-4 shrink-0" />
                <span>Custom .GLB NPC Loader</span>
              </span>
              {npcDrawerOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>

            {npcDrawerOpen && (
              <div className="space-y-3 border-t border-[#1e284a] p-3">
                <p className="text-[11px] leading-relaxed text-[#92a3d4]">
                  Auto-loads <span className="font-semibold text-[#e5eeff]">village_head, farmer, male_villager, female_villager, village_warrior, village_swordman, village_wizard, skeleton, skeleton_leader, corrupted_armor, orc_warrior, rock_golem, magma_golem, ice_golem, evil_sorceress</span> (plus base roles) from{' '}
                  <span className="font-mono text-[#ffd98e]">public/assets/npcs/</span>, or pick{' '}
                  <span className="font-semibold text-[#e5eeff]">.glb / .gltf</span> files below. Embedded clips (Idle/Walk/Run/Work/Attack/Death) auto-crossfade via SkeletonUtils, while static meshes receive breathing &amp; walk bob.
                </p>

                {/* Multi-NPC Pack Auto-Splitter */}
                <div className="space-y-2 border border-[#54402b] bg-[#17120c] p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-[#ffd98e] uppercase">
                      <Layers className="h-3.5 w-3.5 shrink-0" />
                      <span>Multi-NPC Pack Auto-Splitter</span>
                    </div>
                    {npcPack.items.length > 0 && (
                      <span className="border border-[#755a36] bg-[#291e12] px-1.5 py-0.5 text-[9px] font-bold text-[#ffe2a6] uppercase">
                        {npcPack.items.length} Character{npcPack.items.length === 1 ? '' : 's'}
                      </span>
                    )}
                  </div>

                  <p className="text-[10px] leading-relaxed text-[#c4b495]">
                    Load a Sketchfab character pack (.glb/.gltf) with multiple NPCs side-by-side. Separated characters are auto-split, normalized to human scale, grounded at Y = 0, and retain skeletal rigs.
                  </p>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <label className="flex min-h-[36px] flex-1 cursor-pointer items-center justify-center gap-1.5 border border-[#7d6238] bg-[#291f13] px-3 text-[10px] font-bold tracking-wider text-[#ffe6b3] uppercase">
                      <Upload className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {npcPack.loading ? 'Splitting NPCs...' : 'Load Multi-NPC Pack (.glb/.gltf)'}
                      </span>
                      <input
                        type="file"
                        accept=".glb,.gltf"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) onLoadNpcPack(file);
                          e.target.value = '';
                        }}
                      />
                    </label>

                    {npcPack.items.length > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={onAutoAssignNpcPack}
                          className="flex min-h-[36px] items-center gap-1 border border-[#3a6b68] bg-[#0e2a29] px-2.5 text-[10px] font-bold text-[#7df5d0] uppercase"
                        >
                          <Sparkles className="h-3 w-3" />
                          <span>Auto-Assign</span>
                        </button>
                        <button
                          type="button"
                          onClick={onClearNpcPack}
                          aria-label="Clear extracted NPC pack"
                          className="flex min-h-[36px] items-center gap-1 border border-[#5e3240] bg-[#241019] px-2 text-[10px] font-bold text-[#ff9db0] uppercase"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </>
                    )}
                  </div>

                  {npcPack.error && (
                    <div className="text-[10px] font-medium text-[#ff8aa0]">{npcPack.error}</div>
                  )}

                  {npcPack.items.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-[10px] text-[#baab8f]">
                        <span className="truncate font-semibold text-[#ffe6bc]">
                          Pack: {npcPack.packName}
                        </span>
                        <span className="shrink-0">Tap slot to assign</span>
                      </div>

                      <div className="max-h-56 space-y-1.5 overflow-y-auto pr-0.5">
                        {npcPack.items.map((charItem, idx) => (
                          <div
                            key={charItem.id}
                            className="space-y-1.5 border border-[#3d3326] bg-[#110e0a] p-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="truncate text-[11px] font-bold text-[#f7ecd7]">
                                  {idx + 1}. {charItem.name}
                                </div>
                                <div className="text-[9px] text-[#b3a48a]">
                                  {charItem.partCount} mesh{charItem.partCount === 1 ? '' : 'es'}
                                  {charItem.hasAnimations
                                    ? ` · ${charItem.clipCount} anim clip${charItem.clipCount === 1 ? '' : 's'}`
                                    : ' · Static'}
                                  {charItem.suggestedSlot ? ` · Suggested: ${charItem.suggestedSlot}` : ''}
                                </div>
                              </div>
                              {charItem.assignedSlots.length > 0 && (
                                <span className="shrink-0 border border-[#ffd98e] bg-[#362814] px-1.5 py-0.5 text-[9px] font-bold text-[#ffe6b3] uppercase">
                                  {charItem.assignedSlots.join(', ')}
                                </span>
                              )}
                            </div>

                            <div className="grid grid-cols-5 gap-1">
                              {NPC_PACK_ASSIGN_SLOTS.map(({ slot, label }) => {
                                const isAssigned = charItem.assignedSlots.includes(slot);
                                const isSuggested = !isAssigned && charItem.suggestedSlot === slot;
                                return (
                                  <button
                                    key={slot}
                                    type="button"
                                    onClick={() => onAssignNpcPackItem(charItem.id, slot)}
                                    className={`min-h-[30px] border px-1 text-[9px] font-bold uppercase ${
                                      isAssigned
                                        ? 'border-[#ffd98e] bg-[#3b2c15] text-[#ffe9bd]'
                                        : isSuggested
                                          ? 'border-[#6b593c] bg-[#241c12] text-[#edd3a4]'
                                          : 'border-[#332b22] bg-[#17130e] text-[#a89b84]'
                                    }`}
                                  >
                                    {label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {npcAssets.map((item) => {
                  const urlVal = npcUrlInputs[item.slot] ?? '';
                  return (
                    <div
                      key={item.slot}
                      className="space-y-2 border border-[#222d54] bg-[#0d1229] p-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#e7efff]">{item.label}</div>
                          <div className="truncate text-[10px] text-[#7f92c7]">
                            {item.loading ? 'Loading, grounding & binding animations...' : item.assetName}
                          </div>
                        </div>
                        <span
                          className={`shrink-0 border px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                            item.source === 'glb'
                              ? 'border-[#ffd98e] bg-[#332612] text-[#ffe5ad]'
                              : 'border-[#333f6e] bg-[#131936] text-[#9eb0e0]'
                          }`}
                        >
                          {item.source === 'glb' ? 'GLB Active' : 'Fallback'}
                        </span>
                      </div>

                      {item.source === 'glb' && (
                        <div className="flex items-center justify-between text-[10px] text-[#8fd6ff]">
                          <span>
                            {item.hasAnimations && item.detectedClips.length > 0
                              ? `Mixer Clips: ${item.detectedClips.join(' · ')}`
                              : 'Static Mesh · Procedural Breathing & Bob'}
                          </span>
                          <span className="font-mono text-[#ffd98e]">{item.targetHeight.toFixed(2)}m</span>
                        </div>
                      )}

                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-[#9eb0e0]">Scale Height</span>
                        <input
                          type="range"
                          min={0.8}
                          max={2.8}
                          step={0.05}
                          value={item.targetHeight}
                          onChange={(e) => onChangeNpcHeight(item.slot, parseFloat(e.target.value))}
                          className="h-2 flex-1 accent-[#ffd98e]"
                        />
                        <span className="w-10 text-right font-mono text-[10px] text-[#dbe6ff]">
                          {item.targetHeight.toFixed(2)}m
                        </span>
                      </div>

                      {item.error && (
                        <div className="text-[10px] font-medium text-[#ff8aa0]">{item.error}</div>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5">
                        <label className="flex min-h-[34px] cursor-pointer items-center gap-1.5 border border-[#354880] bg-[#121a3b] px-2.5 text-[10px] font-bold text-[#c9dcff] uppercase">
                          <Upload className="h-3.5 w-3.5" />
                          <span>Choose .glb/.gltf</span>
                          <input
                            type="file"
                            accept=".glb,.gltf"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) onLoadNpcFile(item.slot, file);
                              e.target.value = '';
                            }}
                          />
                        </label>

                        <div className="flex min-w-[140px] flex-1 items-center gap-1">
                          <input
                            type="url"
                            value={urlVal}
                            onChange={(e) =>
                              setNpcUrlInputs((prev) => ({ ...prev, [item.slot]: e.target.value }))
                            }
                            placeholder={item.defaultPath}
                            className="h-[34px] min-w-0 flex-1 border border-[#2a3561] bg-[#080c1c] px-2 text-[11px] text-[#dbe6ff] placeholder:text-[#576796]"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (urlVal.trim()) onLoadNpcUrl(item.slot, urlVal);
                            }}
                            aria-label={`Load ${item.slot} NPC GLB URL`}
                            className="flex h-[34px] items-center gap-1 border border-[#6e5633] bg-[#261c10] px-2 text-[10px] font-bold text-[#ffd98e] uppercase"
                          >
                            <Link2 className="h-3 w-3" />
                            <span>Load</span>
                          </button>
                        </div>

                        {item.source === 'glb' && (
                          <button
                            type="button"
                            onClick={() => onResetNpcSlot(item.slot)}
                            className="flex h-[34px] items-center gap-1 border border-[#5e3240] bg-[#241019] px-2 text-[10px] font-bold text-[#ff9db0] uppercase"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>Reset</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Save Management */}
          {hud.started && (
            <div className="border-t border-[#20294d] pt-3">
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 border border-[#612737] bg-[#1f0d14] px-4 text-xs font-bold tracking-wider text-[#ff91a5] uppercase"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Restart Journey From Act I</span>
                </button>
              ) : (
                <div className="border border-[#8c3249] bg-[#240d15] p-3">
                  <div className="text-xs font-bold text-[#ffb0bf]">
                    Reset all progress and begin anew in Whispering Woods?
                  </div>
                  <div className="mt-2.5 flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmReset(false);
                        onResetSave();
                        onClose();
                      }}
                      className="min-h-[42px] flex-1 border border-[#e64560] bg-[#4a1322] text-xs font-bold text-white uppercase"
                    >
                      Confirm Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="min-h-[42px] flex-1 border border-[#3c4875] bg-[#121833] text-xs font-bold text-[#c7d2f5] uppercase"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
