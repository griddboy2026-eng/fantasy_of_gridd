import React from 'react';
import { ChevronRight, FastForward } from 'lucide-react';
import type { CutsceneState, TransitionVeilState } from '../game/types';

interface CutsceneOverlayProps {
  cutscene: CutsceneState | null;
  transitionVeil: TransitionVeilState | null;
  onAdvance: () => void;
  onSkip: () => void;
}

const CATEGORY_LABELS: Record<CutsceneState['category'], string> = {
  boss_intro: 'Boss Encounter',
  village_arrival: 'Settlement Reached',
  biome_entry: 'Realm Crossing',
  companion_join: 'Companion Joined',
  quest_start: 'New Quest',
  key_dialogue: 'Key Dialogue',
};

const ACCENT_CLASSES: Record<CutsceneState['accent'], { border: string; text: string }> = {
  cyan: { border: 'border-[#4eeeff]', text: 'text-[#62f0ff]' },
  amber: { border: 'border-[#f2bc6d]', text: 'text-[#f2bc6d]' },
  crimson: { border: 'border-[#e64560]', text: 'text-[#ff7890]' },
  violet: { border: 'border-[#b67aff]', text: 'text-[#c999ff]' },
};

const VEIL_TONES: Record<TransitionVeilState['tone'], string> = {
  indigo: 'bg-[#080a1c]/95 text-[#c8d4ff]',
  cyan: 'bg-[#061424]/95 text-[#7ceeff]',
  amber: 'bg-[#1a1109]/95 text-[#f5ca82]',
  crimson: 'bg-[#1a0710]/95 text-[#ff8599]',
  violet: 'bg-[#110824]/95 text-[#cfa3ff]',
};

export const CutsceneOverlay: React.FC<CutsceneOverlayProps> = ({
  cutscene,
  transitionVeil,
  onAdvance,
  onSkip,
}) => {
  return (
    <>
      {/* Seamless Biome Barrier / Portal Transition Distortion Veil */}
      {transitionVeil?.active && (
        <div
          className={`pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center px-6 text-center transition-opacity duration-300 ${VEIL_TONES[transitionVeil.tone]}`}
        >
          <div className="h-px w-24 bg-current opacity-40" />
          <div className="mt-3 font-display text-2xl font-bold tracking-[0.18em] uppercase sm:text-3xl">
            {transitionVeil.label}
          </div>
          <div className="mt-1.5 text-xs tracking-[0.2em] opacity-80 uppercase">
            {transitionVeil.subtitle}
          </div>
          <div className="mt-3 h-px w-24 bg-current opacity-40" />
        </div>
      )}

      {/* Targeted Letterboxed Cutscene Bar (Only for Boss, Village, Biome, Companion, Quest & Key Dialogue) */}
      {cutscene && (
        <div
          onClick={onAdvance}
          className="fixed inset-0 z-40 flex flex-col justify-between pointer-events-auto cursor-pointer select-none"
        >
          {/* Sleek Top Letterbox Bar */}
          <div className="flex items-center justify-between border-b border-[#252f59]/80 bg-[#05060f]/90 px-4 py-2.5 sm:px-8">
            <div>
              <div
                className={`text-[10px] font-bold tracking-[0.22em] uppercase ${ACCENT_CLASSES[cutscene.accent].text}`}
              >
                {CATEGORY_LABELS[cutscene.category]} · {cutscene.subtitle}
              </div>
              <div className="font-display text-sm font-bold tracking-wider text-[#f2e6c9] uppercase sm:text-base">
                {cutscene.title}
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSkip();
              }}
              className="flex min-h-[40px] items-center gap-1.5 border border-[#3e4b7d] bg-[#10152e] px-3 text-xs font-bold tracking-wider text-[#c5d1f5] uppercase active:scale-95"
            >
              <FastForward className="h-3.5 w-3.5" />
              <span>Skip</span>
            </button>
          </div>

          {/* Sleek Bottom Letterbox Dialogue Panel */}
          <div className="border-t border-[#252f59]/80 bg-[#05060f]/92 px-3 py-3 sm:px-8 sm:py-4">
            <div
              className={`mx-auto max-w-2xl border-l-4 bg-[#0b0e20]/95 px-3.5 py-3 ${ACCENT_CLASSES[cutscene.accent].border}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-xs font-bold tracking-wider uppercase ${ACCENT_CLASSES[cutscene.accent].text}`}
                >
                  {cutscene.speaker}
                </span>
                <span className="font-mono-tabular text-[10px] text-[#7c8cc2]">
                  {cutscene.currentLine + 1} / {cutscene.lines.length}
                </span>
              </div>

              <p className="mt-1.5 text-sm leading-snug text-[#e8eeff]">
                {cutscene.lines[cutscene.currentLine]}
              </p>

              <div className="mt-2.5 flex items-center justify-between gap-2">
                <span className="text-[10px] tracking-widest text-[#7c8cc2] uppercase">
                  Tap anywhere to continue
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onAdvance();
                  }}
                  className="flex min-h-[40px] items-center gap-1.5 border border-[#4f65a8] bg-[#162247] px-3.5 text-xs font-bold tracking-wider text-[#e8f6ff] uppercase active:scale-95"
                >
                  <span>
                    {cutscene.currentLine + 1 < cutscene.lines.length ? 'Continue' : 'Begin'}
                  </span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
