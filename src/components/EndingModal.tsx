import { RotateCcw, Sparkles, X } from 'lucide-react';
import { evaluateEndings } from '../game/systems';
import type { EndingId, SavedProgress } from '../game/types';

interface EndingModalProps {
  progress: SavedProgress;
  onSelectEnding: (endingId: EndingId) => void;
  onBeginNextCycle: () => void;
  onClose: () => void;
}

export function EndingModal({
  progress,
  onSelectEnding,
  onBeginNextCycle,
  onClose,
}: EndingModalProps) {
  const evaluation = evaluateEndings(progress);
  const activeEnding = evaluation.endings.find((e) => e.id === progress.chosenEnding);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#05060f]/92 p-4 md:p-8">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col border border-[#5c4878] bg-[#0b0a1c] text-[#eceefa]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-[#252142]">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#ffe080]">
              Fantasy Of Gridd: The Last Dream · Cycle {progress.dreamCycle}
            </p>
            <h2 className="font-display text-xl font-semibold text-white mt-0.5">
              {activeEnding
                ? `${activeEnding.roman} — ${activeEnding.title}`
                : 'World-State Ending Evaluator (All Four Endings)'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-[#34385c] bg-[#14162b] hover:bg-[#1e2140] text-[#dce2f7] cursor-pointer whitespace-nowrap"
          >
            <X className="w-4 h-4" />
            <span>Close</span>
          </button>
        </div>

        <div className="overflow-y-auto gridd-scroll p-6 space-y-6">
          {/* Live World-State Flag Summary */}
          <div className="border border-[#2b294d] bg-[#111026] px-4 py-3 text-xs text-[#c7cde8] flex flex-wrap items-center justify-between gap-3 font-mono-tabular">
            <span>Hollow Gaze: {progress.defeatedHollowGaze ? 'Defeated' : 'Alive'}</span>
            <span>
              Hearts: {progress.hasLunarHeart ? 'Lunar' : '—'} / {progress.hasSolarHeart ? 'Solar' : '—'}
            </span>
            <span>Mages: {evaluation.magesMetCount}/6</span>
            <span>Records: {evaluation.celestialRecordsCount}/4</span>
            <span>High-Trust Villages: {evaluation.highTrustVillagesCount}/3</span>
            <span>Memories: {evaluation.memoriesCount}/4</span>
          </div>

          {/* Active Sealed Ending Epilogue View */}
          {activeEnding && (
            <div className="border border-[#7a5f26] bg-[#171224] p-6 space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#ffe080]">
                <Sparkles className="w-4 h-4" />
                <span>
                  {activeEnding.roman} Sealed · {activeEnding.title}
                </span>
              </div>
              <div className="space-y-3 text-sm text-[#e6e9fa] leading-relaxed">
                {activeEnding.epilogue.map((line, i) => (
                  <p key={i}>{line}</p>
                ))}
              </div>
              <div className="pt-3 border-t border-[#2d2645] flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#9eeeff]">
                  Your spells, Celestial relics, and Ironbound tiers carry into Dream Cycle{' '}
                  {progress.dreamCycle + 1}.
                </p>
                <button
                  type="button"
                  onClick={onBeginNextCycle}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#d9852b] hover:bg-[#eb9638] text-[#09070f] cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Begin Dream Cycle {progress.dreamCycle + 1}</span>
                </button>
              </div>
            </div>
          )}

          {/* All Four Endings Matrix */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {evaluation.endings.map((ending) => {
              const borderClass =
                ending.accent === 'gold'
                  ? 'border-[#8a6d28]'
                  : ending.accent === 'cyan'
                    ? 'border-[#276d85]'
                    : ending.accent === 'amber'
                      ? 'border-[#7d4920]'
                      : 'border-[#543480]';
              const titleColor =
                ending.accent === 'gold'
                  ? 'text-[#ffe480]'
                  : ending.accent === 'cyan'
                    ? 'text-[#7ceeff]'
                    : ending.accent === 'amber'
                      ? 'text-[#ffbe73]'
                      : 'text-[#d5adff]';
              const isSelected = progress.chosenEnding === ending.id;

              return (
                <div
                  key={ending.id}
                  className={`border ${borderClass} bg-[#101226] p-5 flex flex-col justify-between gap-4`}
                >
                  <div className="space-y-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className={`text-xs font-semibold ${titleColor}`}>{ending.roman}</span>
                      <span
                        className={`text-[11px] font-mono-tabular ${
                          ending.unlocked ? 'text-[#7ae8b8]' : 'text-[#8c95b8]'
                        }`}
                      >
                        {isSelected ? 'Sealed' : ending.unlocked ? 'Available' : 'Locked'}
                      </span>
                    </div>
                    <h3 className="font-display text-base font-semibold text-white">{ending.title}</h3>
                    <p className="text-xs text-[#c7cfe8] leading-relaxed">{ending.subtitle}</p>
                    <p className="text-[11px] text-[#9aa4c7] pt-1 border-t border-[#1e2340]">
                      Conditions: {ending.requirementsSummary}
                    </p>
                    {!ending.unlocked && ending.missingReasons.length > 0 && (
                      <ul className="text-[11px] text-[#ff9d8f] list-disc pl-4 space-y-0.5">
                        {ending.missingReasons.map((r, idx) => (
                          <li key={idx}>{r}</li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={!ending.unlocked}
                    onClick={() => onSelectEnding(ending.id)}
                    className={`w-full px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#213654] text-[#7ceeff]'
                        : ending.unlocked
                          ? 'bg-[#c97628] hover:bg-[#df8734] text-[#090812]'
                          : 'bg-[#1a1d36] text-[#6d7699] cursor-not-allowed'
                    }`}
                  >
                    {isSelected
                      ? 'Ending Active'
                      : ending.unlocked
                        ? `Choose ${ending.title}`
                        : 'Requirements Incomplete'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
