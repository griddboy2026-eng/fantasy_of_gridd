import { CloudRain, Compass, Lock, Sun, X } from 'lucide-react';
import {
  ALL_SHRINE_REGIONS,
  TRUST_TIERS,
  VILLAGE_LABELS,
} from '../game/systems';
import type {
  HudSnapshot,
  RegionId,
  TimeOfDayPhase,
  VillageId,
  WeatherType,
} from '../game/types';

interface WorldAtlasModalProps {
  hud: HudSnapshot;
  onFastTravel: (region: RegionId) => void;
  onSetWeather: (weather: WeatherType) => void;
  onSetTimeOfDay: (phase: TimeOfDayPhase) => void;
  onOpenEndings: () => void;
  onClose: () => void;
}

const WEATHER_OPTIONS: { id: WeatherType; label: string }[] = [
  { id: 'clear', label: 'Clear Sky' },
  { id: 'fog', label: 'Hollow Fog' },
  { id: 'rain', label: 'Rain' },
  { id: 'celestial_storm', label: 'Celestial Storm' },
  { id: 'ashfall', label: 'Ashfall' },
];

const TIME_OPTIONS: { id: TimeOfDayPhase; label: string }[] = [
  { id: 'dawn', label: 'Dawn' },
  { id: 'dusk', label: 'Dusk' },
  { id: 'midnight', label: 'Midnight' },
  { id: 'eclipse', label: 'Eclipse' },
];

export function WorldAtlasModal({
  hud,
  onFastTravel,
  onSetWeather,
  onSetTimeOfDay,
  onOpenEndings,
  onClose,
}: WorldAtlasModalProps) {
  const portalsUnlocked = hud.postGamePortalsUnlocked;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060711]/90 p-3 sm:p-4">
      <div className="w-full max-w-4xl max-h-[88vh] flex flex-col border border-[#343a69] bg-[#0b0d1e] text-[#e6e9fa]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-[#222747]">
          <div className="flex items-center gap-3">
            <Compass className="w-5 h-5 text-[#74e8ff]" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-semibold text-white">
                Post-Game Portal Travel Network
              </h2>
              <p className="text-xs text-[#9aa4c7] font-mono-tabular">
                Dream Cycle {hud.dreamCycle} · Shrines Attuned: {hud.unlockedShrines.length}/16 · Trust Tier{' '}
                {hud.trustTierIndex} ({hud.trustTierName})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {hud.defeatedHollowGaze && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenEndings();
                }}
                className="px-3 py-1.5 text-xs font-semibold border border-[#7a5f26] bg-[#241c10] hover:bg-[#362916] text-[#ffe180] cursor-pointer whitespace-nowrap"
              >
                Ending Evaluator
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-[#34385c] bg-[#14162b] hover:bg-[#1e2140] text-[#dce2f7] cursor-pointer whitespace-nowrap"
            >
              <X className="w-4 h-4" />
              <span>Close</span>
            </button>
          </div>
        </div>

        <div className="overflow-y-auto gridd-scroll p-5 space-y-6">
          {/* Ancient Shrines Fast Travel — Strictly Locked Until Act IV Completion */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold text-white">
                Ancient Shrine Portal Network (Acts I–IV)
              </h3>
              {!portalsUnlocked ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-mono-tabular text-[#ffae8a]">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Sealed until all 4 Acts are completed</span>
                </span>
              ) : (
                <span className="text-xs font-mono-tabular text-[#74e8ff]">
                  All 16 Dimensional Portals Unsealed
                </span>
              )}
            </div>

            {!portalsUnlocked ? (
              <div className="border border-[#3a2845] bg-[#130d1f] p-4 text-xs text-[#b8b0d1] leading-relaxed">
                The Portal Travel Network remains sealed during your journey through Acts I–IV.
                Traverse the connected overland trails, mist-bound rivers, and dimensional rifts on
                foot, and defeat <strong className="text-white">The Hollow Gaze</strong> at The Eye
                Beyond to unlock free post-game portal travel across Gridd.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {ALL_SHRINE_REGIONS.map((s) => {
                  const isHere = hud.region === s.region;
                  const attuned = hud.unlockedShrines.includes(s.region);
                  return (
                    <button
                      key={s.region}
                      type="button"
                      onClick={() => {
                        onFastTravel(s.region);
                        onClose();
                      }}
                      className={`text-left p-2.5 border transition-colors cursor-pointer ${
                        isHere
                          ? 'border-[#38b8d9] bg-[#12263b] text-white'
                          : 'border-[#23294a] bg-[#101326] hover:border-[#4b5899] text-[#cbd3ed]'
                      }`}
                    >
                      <p className="text-[10px] font-mono-tabular text-[#8f99bf]">
                        Act {s.act === 4 ? 'IV' : s.act === 3 ? 'III' : s.act === 2 ? 'II' : 'I'} ·{' '}
                        {attuned ? 'Attuned' : 'Unsealed'}
                      </p>
                      <p className="text-xs font-semibold truncate mt-0.5">{s.label}</p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Settlement Trust Standing */}
          <div className="border border-[#3d2933] bg-[#140e1a] p-4 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-sm font-semibold text-white">
                Settlement Trust Standing
              </h3>
              <span className="text-xs font-mono-tabular text-[#f5b969]">
                Tier {hud.trustTierIndex} · {hud.trustTierName}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(['hollowbrook', 'mistveil_landing', 'thornwatch_outpost'] as VillageId[]).map((vid) => {
                const score = hud.villageTrust[vid];
                return (
                  <div key={vid} className="border border-[#2b2236] bg-[#100d18] p-3">
                    <div className="flex items-baseline justify-between text-xs mb-1.5">
                      <span className="text-[#dce2f7] font-medium">{VILLAGE_LABELS[vid].name}</span>
                      <span className="font-mono-tabular text-[#7ceeff]">{score}%</span>
                    </div>
                    <div className="h-1.5 w-full bg-[#1e1a2e]">
                      <div
                        className="h-full bg-[#e89843] origin-left"
                        style={{ transform: `scaleX(${Math.min(1, score / 100)})` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="text-[11px] text-[#a7afc9] flex flex-wrap gap-x-3 gap-y-1">
              {TRUST_TIERS.map((t) => (
                <span key={t.index} className={hud.trustTierIndex === t.index ? 'text-[#ffd494] font-semibold' : ''}>
                  {t.index} {t.name} ({t.minTrust}%+)
                </span>
              ))}
            </div>
          </div>

          {/* Post-Game Sky & Weather Controls */}
          {portalsUnlocked && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="border border-[#242c52] bg-[#101326] p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <Sun className="w-4 h-4 text-[#f5b969]" />
                  <span>Day / Night Sky Cycle</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {TIME_OPTIONS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onSetTimeOfDay(t.id)}
                      className={`px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                        hud.timeOfDay === t.id
                          ? 'bg-[#36281c] text-[#ffd494] border border-[#7d562d]'
                          : 'bg-[#161a33] text-[#9aa4c7] hover:text-white border border-[#242b4d]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="border border-[#242c52] bg-[#101326] p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <CloudRain className="w-4 h-4 text-[#62e8ff]" />
                  <span>Dynamic Weather</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {WEATHER_OPTIONS.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => onSetWeather(w.id)}
                      className={`px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                        hud.weather === w.id
                          ? 'bg-[#143045] text-[#8ef5ff] border border-[#2c6f8c]'
                          : 'bg-[#161a33] text-[#9aa4c7] hover:text-white border border-[#242b4d]'
                      }`}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
