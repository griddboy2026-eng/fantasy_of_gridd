import { X } from 'lucide-react';
import { useState } from 'react';
import {
  ACT_I_PREMISE,
  ACT_I_SYSTEMS_SPEC,
  ACT_I_WORLD_BREAKDOWN,
  ACT_II_PREMISE,
  ACT_II_SYSTEMS_SPEC,
  ACT_II_WORLD_BREAKDOWN,
  ACT_III_PREMISE,
  ACT_III_SYSTEMS_SPEC,
  ACT_III_WORLD_BREAKDOWN,
  ACT_IV_PREMISE,
  ACT_IV_SYSTEMS_SPEC,
  ACT_IV_WORLD_BREAKDOWN,
  STAGE_5_MASTER_SCHEMA_JSON,
  STAGE_5_PREMISE,
  STAGE_5_SYSTEMS_SPEC,
} from '../game/blueprintData';
import type { ActNumber } from '../game/types';

type BlueprintSection = ActNumber | 5;

interface BlueprintModalProps {
  initialAct?: BlueprintSection;
  onClose: () => void;
}

export function BlueprintModal({ initialAct = 5, onClose }: BlueprintModalProps) {
  const [section, setSection] = useState<BlueprintSection>(initialAct);
  const [tab, setTab] = useState<'primary' | 'secondary'>('primary');

  const regions =
    section === 4
      ? ACT_IV_WORLD_BREAKDOWN
      : section === 3
        ? ACT_III_WORLD_BREAKDOWN
        : section === 2
          ? ACT_II_WORLD_BREAKDOWN
          : ACT_I_WORLD_BREAKDOWN;

  const systems =
    section === 5
      ? STAGE_5_SYSTEMS_SPEC
      : section === 4
        ? ACT_IV_SYSTEMS_SPEC
        : section === 3
          ? ACT_III_SYSTEMS_SPEC
          : section === 2
            ? ACT_II_SYSTEMS_SPEC
            : ACT_I_SYSTEMS_SPEC;

  const actRoman = section === 4 ? 'IV' : section === 3 ? 'III' : section === 2 ? 'II' : 'I';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#05060f]/88 p-4 md:p-8">
      <div className="w-full max-w-4xl max-h-[88vh] flex flex-col border border-[#343063] bg-[#0b0d1e] text-[#e4e8fa]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-[#202545]">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#ffad5c]">
              Fantasy Of Gridd: The Last Dream
            </p>
            <h2 className="font-display text-xl font-semibold text-white mt-0.5">
              {section === 5
                ? 'Stage 5 — Core Systems, Endings & World Polish'
                : section === 4
                  ? 'Stage 4 — Act IV: The Last Dream'
                  : section === 3
                    ? 'Stage 3 — Act III: The Shattered Heavens'
                    : section === 2
                      ? 'Stage 2 — Act II: The Kingdom Beneath the Mist'
                      : 'Stage 1 — Act I: The Sleeping Woods'}
            </h2>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center bg-[#12162e] p-0.5 border border-[#283059]">
              <button
                type="button"
                onClick={() => setSection(1)}
                className={`px-2.5 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  section === 1 ? 'bg-[#222c59] text-white' : 'text-[#8e98bd] hover:text-white'
                }`}
              >
                Act I
              </button>
              <button
                type="button"
                onClick={() => setSection(2)}
                className={`px-2.5 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  section === 2 ? 'bg-[#1a4966] text-[#7ef2ff]' : 'text-[#8e98bd] hover:text-white'
                }`}
              >
                Act II
              </button>
              <button
                type="button"
                onClick={() => setSection(3)}
                className={`px-2.5 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  section === 3 ? 'bg-[#3d2569] text-[#dfc2ff]' : 'text-[#8e98bd] hover:text-white'
                }`}
              >
                Act III
              </button>
              <button
                type="button"
                onClick={() => setSection(4)}
                className={`px-2.5 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  section === 4 ? 'bg-[#6b2f1c] text-[#ffd494]' : 'text-[#8e98bd] hover:text-white'
                }`}
              >
                Act IV
              </button>
              <button
                type="button"
                onClick={() => setSection(5)}
                className={`px-2.5 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  section === 5 ? 'bg-[#4f3b19] text-[#ffe18c]' : 'text-[#8e98bd] hover:text-white'
                }`}
              >
                Stage 5
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#2d345c] bg-[#131733] hover:bg-[#1c224a] text-[#dce2f7] cursor-pointer whitespace-nowrap shrink-0"
            >
              <X className="w-4 h-4" />
              <span>Close</span>
            </button>
          </div>
        </div>

        {/* Segmented Tab Bar */}
        <div className="flex items-center gap-2 px-6 py-3 border-b border-[#1c203d] bg-[#0e1024] overflow-x-auto">
          <button
            type="button"
            onClick={() => setTab('primary')}
            className={`px-4 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'primary'
                ? 'bg-[#1d254d] text-[#74e8ff] border border-[#34427a]'
                : 'text-[#9aa4c9] hover:text-white border border-transparent'
            }`}
          >
            {section === 5
              ? '01. Master RPG Systems & Four Endings Spec'
              : `01. Act ${actRoman} World & Reality Breakdown`}
          </button>
          <button
            type="button"
            onClick={() => setTab('secondary')}
            className={`px-4 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'secondary'
                ? 'bg-[#1d254d] text-[#ffad5c] border border-[#614232]'
                : 'text-[#9aa4c9] hover:text-white border border-transparent'
            }`}
          >
            {section === 5
              ? '02. Master State & Ending Flags JSON Schema'
              : `02. Core Act ${actRoman} Gameplay & Systems Spec`}
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto gridd-scroll px-6 py-6 space-y-6">
          {/* Premise Block */}
          {section === 5 ? (
            <div className="border border-[#69512b] bg-[#18130d] p-5">
              <h3 className="font-display text-base font-semibold text-white mb-2">
                {STAGE_5_PREMISE.title} — {STAGE_5_PREMISE.themeShift}
              </h3>
              <p className="text-sm text-[#e0d7c5] leading-relaxed mb-2">
                {STAGE_5_PREMISE.openingHook}
              </p>
              <p className="text-sm text-[#c7bda9] leading-relaxed mb-3">
                {STAGE_5_PREMISE.mythicFinale}
              </p>
              <p className="font-display italic text-sm text-[#ffe18c]">
                {STAGE_5_PREMISE.voiceWarning}
              </p>
            </div>
          ) : section === 4 ? (
            <div className="border border-[#613429] bg-[#1a0d16] p-5">
              <h3 className="font-display text-base font-semibold text-white mb-2">
                Endgame Finale — {ACT_IV_PREMISE.themeShift}
              </h3>
              <p className="text-sm text-[#e0d0d8] leading-relaxed mb-2">
                {ACT_IV_PREMISE.openingHook}
              </p>
              <p className="text-sm text-[#c9b7c4] leading-relaxed mb-3">
                {ACT_IV_PREMISE.mythicFinale}
              </p>
              <p className="font-display italic text-sm text-[#ffca6b]">
                Voice of the Fractured Sky: {ACT_IV_PREMISE.voiceWarning}
              </p>
            </div>
          ) : section === 3 ? (
            <div className="border border-[#3c2b66] bg-[#120e29] p-5">
              <h3 className="font-display text-base font-semibold text-white mb-2">
                Reality Shift — {ACT_III_PREMISE.themeShift}
              </h3>
              <p className="text-sm text-[#d1cce8] leading-relaxed mb-2">
                {ACT_III_PREMISE.openingHook}
              </p>
              <p className="text-sm text-[#bdb5de] leading-relaxed mb-3">
                {ACT_III_PREMISE.mythicTwist}
              </p>
              <p className="font-display italic text-sm text-[#74e8ff]">
                Truth of the Shattered Sky: {ACT_III_PREMISE.voiceWarning}
              </p>
            </div>
          ) : section === 2 ? (
            <div className="border border-[#243454] bg-[#0e1529] p-5">
              <h3 className="font-display text-base font-semibold text-white mb-2">
                World Shift — {ACT_II_PREMISE.themeShift}
              </h3>
              <p className="text-sm text-[#c7d3eb] leading-relaxed mb-2">
                {ACT_II_PREMISE.openingHook}
              </p>
              <p className="text-sm text-[#aebad6] leading-relaxed mb-3">
                {ACT_II_PREMISE.mythicArc}
              </p>
              <p className="font-display italic text-sm text-[#6ce8ff]">
                Echo of the Castle: {ACT_II_PREMISE.voiceWarning}
              </p>
            </div>
          ) : (
            <div className="border border-[#23284a] bg-[#101329] p-5">
              <h3 className="font-display text-base font-semibold text-white mb-2">
                Opening Premise — {ACT_I_PREMISE.protagonist}
              </h3>
              <p className="text-sm text-[#c7cee8] leading-relaxed mb-2">
                {ACT_I_PREMISE.awakeningHook}
              </p>
              <p className="text-sm text-[#aeb6d6] leading-relaxed mb-3">
                {ACT_I_PREMISE.mythicBackstory}
              </p>
              <p className="font-display italic text-sm text-[#6ce8ff]">
                Mysterious Voice: {ACT_I_PREMISE.voiceWarning}
              </p>
            </div>
          )}

          {/* Stage 5 Tab Views */}
          {section === 5 ? (
            tab === 'primary' ? (
              <div className="space-y-4">
                {STAGE_5_SYSTEMS_SPEC.map((sys) => (
                  <section
                    key={sys.id}
                    className="border border-[#2b2d52] bg-[#0f1226] p-5 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="font-display text-base font-semibold text-white">
                        {sys.title}
                      </h3>
                      <span className="font-mono-tabular text-[11px] text-[#f0ad62]">
                        {sys.tuning}
                      </span>
                    </div>
                    <p className="text-sm text-[#b9c2e0]">{sys.summary}</p>
                    <ul className="space-y-1.5 text-xs text-[#d1d7f0] list-disc pl-4 pt-1">
                      {sys.mechanics.map((m, idx) => (
                        <li key={idx} className="leading-relaxed">
                          {m}
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            ) : (
              <section className="border border-[#2c335e] bg-[#090b18] p-5 space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-display text-base font-semibold text-white">
                    Master Systems &amp; World-State Architecture (JSON Schema)
                  </h3>
                  <span className="font-mono-tabular text-[11px] text-[#74e8ff]">
                    src/game/types.ts · src/game/systems.ts
                  </span>
                </div>
                <p className="text-xs text-[#a9b3d6]">
                  Live save-state structure persisted in localStorage (`gridd_stage5_save_v1`) and
                  evaluated deterministically by `evaluateEndings(progress)` and
                  `computePlayerStats(progress)`.
                </p>
                <pre className="overflow-x-auto bg-[#060712] border border-[#1d2342] p-4 text-xs font-mono-tabular text-[#8ef5ff] leading-relaxed">
                  {STAGE_5_MASTER_SCHEMA_JSON}
                </pre>
              </section>
            )
          ) : tab === 'primary' ? (
            <div className="space-y-5">
              {regions.map((region) => (
                <section
                  key={region.id}
                  className="border border-[#23284a] bg-[#0f1226] p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-display text-lg font-semibold text-white">
                      {region.name}
                    </h3>
                    <span className="text-xs text-[#79d8f2]">{region.tagline}</span>
                  </div>

                  <p className="text-xs text-[#9aa4c7] font-mono-tabular">
                    Palette: {region.palette.join(' · ')}
                  </p>

                  <div className="text-sm text-[#cfd6f0] leading-relaxed">
                    <span className="font-semibold text-[#eef1ff]">Lighting &amp; Skybox: </span>
                    {region.lightingAndSky}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#1e2342]">
                    <div>
                      <h4 className="text-xs font-semibold text-[#9fb2e6] mb-1.5">
                        Key Landmarks
                      </h4>
                      <ul className="space-y-1 text-xs text-[#c5cce6] list-disc pl-4">
                        {region.landmarks.map((l, idx) => (
                          <li key={idx}>{l}</li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <h4 className="text-xs font-semibold text-[#f0a56b] mb-1.5">
                        Enemies &amp; Encounters
                      </h4>
                      <ul className="space-y-1 text-xs text-[#c5cce6] list-disc pl-4">
                        {region.encounters.map((e, idx) => (
                          <li key={idx}>{e}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#1e2342] text-xs font-medium text-[#7ceeff]">
                    {region.bossOrKeyReward}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              {systems.map((sys) => (
                <section
                  key={sys.id}
                  className="border border-[#23284a] bg-[#0f1226] p-5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-display text-base font-semibold text-white">
                      {sys.title}
                    </h3>
                    <span className="font-mono-tabular text-[11px] text-[#f0ad62]">
                      {sys.tuning}
                    </span>
                  </div>
                  <p className="text-sm text-[#b9c2e0]">{sys.summary}</p>
                  <ul className="space-y-1.5 text-xs text-[#d1d7f0] list-disc pl-4 pt-1">
                    {sys.mechanics.map((m, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {m}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
