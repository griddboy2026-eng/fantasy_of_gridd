import React from 'react';
import {
  Backpack,
  Crosshair,
  Crown,
  Eye,
  EyeOff,
  Flame,
  Gamepad2,
  HeartPulse,
  Settings,
  Shield,
  Signal,
  Skull,
  Snowflake,
  Sparkles,
  Swords,
  Trophy,
  Wand2,
} from 'lucide-react';
import type { HudSnapshot, SpellId, WeaponCategory } from '../game/types';
import { CutsceneOverlay } from './CutsceneOverlay';
import { MobileControls } from './MobileControls';

interface GameHudProps {
  hud: HudSnapshot;
  showQuestCompass: boolean;
  showNetworkLatency: boolean;
  onOpenVitals: () => void;
  onOpenInventory: () => void;
  onOpenSettings: () => void;
  onOpenMap: () => void;
  onOpenEndings: () => void;
  onToggleSpiritSight: () => void;
  onDismissDialogue: () => void;
  onAdvanceCutscene: () => void;
  onSkipCutscene: () => void;
  onRespawn: () => void;
  onStickMove: (x: number, z: number) => void;
  onCameraDrag: (dx: number, dy: number) => void;
  onCameraDragStart: () => void;
  onCameraDragEnd: () => void;
  onAttackStart: () => void;
  onAttackRelease: () => void;
  onAttackCancel: () => void;
  onGuardStart: () => void;
  onGuardEnd: () => void;
  onDodge: () => void;
  onJump: () => void;
  onInteract: () => void;
  onUsePotion: () => void;
  onCastSpell: (spellId?: SpellId) => void;
  onSelectSpell: (spellId: SpellId) => void;
}

const CARDINAL_POINTS: { deg: number; label: string; major: boolean }[] = [
  { deg: 0, label: 'N', major: true },
  { deg: 45, label: 'NE', major: false },
  { deg: 90, label: 'E', major: true },
  { deg: 135, label: 'SE', major: false },
  { deg: 180, label: 'S', major: true },
  { deg: 225, label: 'SW', major: false },
  { deg: 270, label: 'W', major: true },
  { deg: 315, label: 'NW', major: false },
];

function wrapAngleDelta(targetDeg: number, currentDeg: number): number {
  let d = ((targetDeg - currentDeg + 540) % 360) - 180;
  if (d < -180) d += 360;
  return d;
}

function cardinalFromDeg(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round(((deg % 360) + 360) % 360 / 45) % 8;
  return dirs[idx];
}

export const EquippedWeaponIcon: React.FC<{
  weaponId?: string;
  category: WeaponCategory;
  className?: string;
}> = ({ weaponId, category, className = 'h-6 w-6' }) => {
  const id = (weaponId ?? '').toLowerCase();

  if (id.includes('peace_bringer')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={`${className} text-[#ffe89e] drop-shadow-[0_0_8px_rgba(255,222,120,0.65)]`} aria-hidden="true">
        <path d="M14 2L16.5 9L23 11L16.5 13L14 26L11.5 13L5 11L11.5 9L14 2Z" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        <circle cx="14" cy="11" r="2.2" fill="#8ff4ff" />
      </svg>
    );
  }
  if (id.includes('ice_staff') || id.includes('frost')) {
    return <Snowflake className={`${className} text-[#8cf2ff] drop-shadow-[0_0_8px_rgba(98,236,255,0.55)]`} />;
  }
  if (id.includes('mist_rod')) {
    return <Wand2 className={`${className} text-[#7efce0] drop-shadow-[0_0_8px_rgba(78,242,202,0.55)]`} />;
  }
  if (id.includes('magma') || id.includes('ember')) {
    return <Flame className={`${className} text-[#ff9c54] drop-shadow-[0_0_8px_rgba(255,120,46,0.6)]`} />;
  }
  if (id.includes('celestial') || id.includes('astral')) {
    return <Sparkles className={`${className} text-[#f0b4ff] drop-shadow-[0_0_8px_rgba(218,128,255,0.6)]`} />;
  }
  if (id.includes('soul_dagger') || category === 'dagger') {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={`${className} text-[#d9b8ff] drop-shadow-[0_0_6px_rgba(182,120,255,0.5)]`} aria-hidden="true">
        <path d="M22 4L10.5 15.5M22 4L17 11.5L13 13L10.5 15.5M7 21L10.5 17.5M8.5 13L15 19.5M5 23L7 21" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (category === 'staff') {
    return <Wand2 className={`${className} text-[#a4ccff]`} />;
  }
  // Starter Sword / Greatsword / Default crisp steel diagonal blade matching mockup
  return (
    <svg viewBox="0 0 28 28" fill="none" className={`${className} text-[#dce6f5] drop-shadow-[0_0_6px_rgba(195,215,245,0.35)]`} aria-hidden="true">
      <path d="M21.5 5.5L11 16L13 18L22.5 8.5L21.5 5.5Z" fill="currentColor" stroke="#9cb1cc" strokeWidth="0.9" strokeLinejoin="round" />
      <path d="M8.5 14.5L13.5 19.5M10.5 17.5L6 22" stroke="#c89e5a" strokeWidth="2.1" strokeLinecap="round" />
      <circle cx="5.5" cy="22.5" r="1.4" fill="#e5bf7a" />
    </svg>
  );
};

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  showQuestCompass,
  showNetworkLatency,
  onOpenVitals,
  onOpenInventory,
  onOpenSettings,
  onOpenMap,
  onOpenEndings,
  onToggleSpiritSight,
  onDismissDialogue,
  onAdvanceCutscene,
  onSkipCutscene,
  onRespawn,
  onStickMove,
  onCameraDrag,
  onCameraDragStart,
  onCameraDragEnd,
  onAttackStart,
  onAttackRelease,
  onAttackCancel,
  onGuardStart,
  onGuardEnd,
  onDodge,
  onJump,
  onInteract,
  onUsePotion,
  onCastSpell,
  onSelectSpell,
}) => {
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const enPct = Math.max(0, Math.min(100, (hud.mana / Math.max(1, hud.maxMana)) * 100));
  const stPct = Math.max(0, Math.min(100, (hud.stamina / Math.max(1, hud.maxStamina)) * 100));
  const headingRounded = Math.round(((hud.headingDeg % 360) + 360) % 360);
  const headingCardinal = cardinalFromDeg(headingRounded);
  const resolvedTier = hud.perfTelemetry?.resolvedTier ?? 'low';
  const presetTag =
    resolvedTier === 'low'
      ? 'P70 OPTIMIZED'
      : resolvedTier.toUpperCase();

  // Compute compass waypoint offset (-100..+100 mapped across ±105° horizontal FOV)
  const wp = hud.questWaypoint;
  const wpDelta = wp ? wrapAngleDelta(wp.bearingDeg, hud.headingDeg) : 0;
  const wpPct = Math.max(-92, Math.min(92, (wpDelta / 105) * 100));
  const wpClamped = Math.abs(wpDelta) > 96;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none">
      {/* Solar Blinding Flash FX */}
      {hud.solarBlindingFlash && (
        <div className="pointer-events-none fixed inset-0 z-30 bg-[#ffd978]/30" />
      )}

      {/* Corrosive Acid Splash Screen Feedback */}
      {hud.acidFlash && (
        <div className="pointer-events-none fixed inset-0 z-30 border-8 border-[#7cff38]/75 bg-[#369e14]/25" />
      )}

      {/* Spirit Sight Ethereal Screen Rim Highlight */}
      {hud.spiritSightActive && !hud.cutscene && (
        <div
          className="pointer-events-none fixed inset-0 z-10"
          style={{
            boxShadow: 'inset 0 0 90px rgba(72, 224, 255, 0.24), inset 0 0 28px rgba(154, 110, 255, 0.2)',
          }}
        />
      )}

      {/* Top HUD Corners — Exact Mockup Beveled Slate & Gold Layout */}
      {!hud.cutscene && (
        <div
          className="flex items-start justify-between gap-2"
          style={{
            paddingTop: 'max(0.55rem, env(safe-area-inset-top))',
            paddingRight: 'max(0.65rem, env(safe-area-inset-right))',
            paddingLeft: 'max(0.65rem, env(safe-area-inset-left))',
          }}
        >
          {/* ================= TOP-LEFT: VITALS FRAME + ACTIVE QUEST ================= */}
          <div className="min-w-0" style={{ maxWidth: 'clamp(224px, 46vw, 355px)' }}>
            <div className="relative flex items-stretch gap-2 rounded-[4px] border border-[#78889e]/85 bg-gradient-to-b from-[#111926]/92 to-[#090d16]/94 px-2.5 py-2 shadow-[0_6px_22px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(218,229,245,0.22)]">
              {/* Subtle metallic corner rivets */}
              <span aria-hidden="true" className="pointer-events-none absolute -top-0.5 -left-0.5 h-1.5 w-1.5 border border-[#b0915a] bg-[#212b3d]" />
              <span aria-hidden="true" className="pointer-events-none absolute -top-0.5 -right-0.5 h-1.5 w-1.5 border border-[#b0915a] bg-[#212b3d]" />
              <span aria-hidden="true" className="pointer-events-none absolute -bottom-0.5 -left-0.5 h-1.5 w-1.5 border border-[#b0915a] bg-[#212b3d]" />
              <span aria-hidden="true" className="pointer-events-none absolute -bottom-0.5 -right-0.5 h-1.5 w-1.5 border border-[#b0915a] bg-[#212b3d]" />

              {/* HP / EN / ST Bars */}
              <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5">
                {/* HP (Red) */}
                <div className="flex items-center gap-1.5">
                  <span className="w-5 text-[10px] font-bold tracking-wide text-[#e8707d]">HP</span>
                  <div className="h-[10px] flex-1 overflow-hidden rounded-[2px] border border-[#4a2028] bg-[#140a0e] shadow-inner">
                    <div
                      className="h-full bg-gradient-to-r from-[#8f1c26] via-[#d93640] to-[#ff6b72] transition-all duration-150"
                      style={{ width: `${hpPct}%` }}
                    />
                  </div>
                  <span className="font-mono-tabular w-[56px] shrink-0 text-right text-[10px] font-semibold text-[#f59ba3]">
                    {hud.hp} / {hud.maxHp}
                  </span>
                </div>

                {/* EN (Blue Energy / Mana) */}
                <div className="flex items-center gap-1.5">
                  <span className="w-5 text-[10px] font-bold tracking-wide text-[#5cc4f5]">EN</span>
                  <div className="h-[10px] flex-1 overflow-hidden rounded-[2px] border border-[#193c54] bg-[#08131f] shadow-inner">
                    <div
                      className="h-full bg-gradient-to-r from-[#0f64a3] via-[#22a8e8] to-[#7ae4ff] transition-all duration-150"
                      style={{ width: `${enPct}%` }}
                    />
                  </div>
                  <span className="font-mono-tabular w-[56px] shrink-0 text-right text-[10px] font-semibold text-[#8fe4ff]">
                    {hud.mana} / {hud.maxMana}
                  </span>
                </div>

                {/* ST (Green Stamina) */}
                <div className="flex items-center gap-1.5">
                  <span className="w-5 text-[10px] font-bold tracking-wide text-[#62d67c]">ST</span>
                  <div className="h-[10px] flex-1 overflow-hidden rounded-[2px] border border-[#1a4229] bg-[#09170f] shadow-inner">
                    <div
                      className="h-full bg-gradient-to-r from-[#1f7d3a] via-[#3bc45d] to-[#87f29e] transition-all duration-100"
                      style={{ width: `${stPct}%` }}
                    />
                  </div>
                  <span className="font-mono-tabular w-[56px] shrink-0 text-right text-[10px] font-semibold text-[#9ff0b0]">
                    {hud.stamina} / {hud.maxStamina}
                  </span>
                </div>
              </div>

              {/* Right Equipped Weapon Slot */}
              <div className="flex w-[56px] shrink-0 flex-col items-center justify-center border-l border-[#3e4c63]/80 pl-2">
                <div
                  title={hud.activeWeaponName}
                  className="flex h-10 w-10 items-center justify-center rounded-[3px] border border-[#5d6e87]/60 bg-[#0b111e]/90"
                >
                  <EquippedWeaponIcon
                    weaponId={hud.equippedGear.main_weapon ?? hud.weapon}
                    category={hud.activeWeaponCategory}
                    className="h-6 w-6"
                  />
                </div>
                {showNetworkLatency && (
                  <span className="mt-0.5 inline-flex items-center gap-0.5 font-mono-tabular text-[9px] font-semibold text-[#77e088]">
                    <Signal className="h-2.5 w-2.5" />
                    140 MS
                  </span>
                )}
              </div>
            </div>

            {/* Active Objective Line (Diamond Bullet Directly Below Frame) */}
            <div className="mt-1.5 flex items-start gap-1.5 px-1 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
              <span
                aria-hidden="true"
                className="mt-1 h-2 w-2 shrink-0 rotate-45 border border-[#75582a] bg-[#f5c773]"
              />
              <span className="line-clamp-2 text-[11px] font-medium leading-tight text-[#edf1f7] sm:text-xs">
                {hud.objective}
              </span>
            </div>
          </div>

          {/* ================= TOP-RIGHT: QUEST COMPASS + 4 QUICK TILES + FPS PILL ================= */}
          <div className="flex shrink-0 flex-col items-end gap-1.5" style={{ width: 'clamp(198px, 44vw, 316px)' }}>
            {/* Quest Compass Strip & Ornate Center Dial (Hidden cleanly when Settings → Quest Compass is OFF) */}
            {showQuestCompass && (
              <div className="relative w-full rounded-[4px] border border-[#7d8da3]/85 bg-gradient-to-b from-[#131b29]/92 to-[#090d16]/94 px-2 py-1.5 shadow-[0_6px_22px_rgba(0,0,0,0.65)]">
                {/* Horizontal Cardinal Tape */}
                <div className="relative h-6 w-full overflow-hidden">
                  {/* Soft side fades */}
                  <div
                    className="pointer-events-none absolute inset-y-0 left-0 z-10 w-8"
                    style={{ background: 'linear-gradient(90deg, #0b101b 0%, transparent 100%)' }}
                  />
                  <div
                    className="pointer-events-none absolute inset-y-0 right-0 z-10 w-8"
                    style={{ background: 'linear-gradient(270deg, #0b101b 0%, transparent 100%)' }}
                  />

                  {/* Subtle horizontal tick track */}
                  <div className="absolute inset-x-0 bottom-0.5 h-[1px] bg-[#55647c]/55" />

                  {/* Cardinal markers */}
                  {CARDINAL_POINTS.map((pt) => {
                    const delta = wrapAngleDelta(pt.deg, hud.headingDeg);
                    if (Math.abs(delta) > 108) return null;
                    const leftPct = 50 + (delta / 105) * 48;
                    return (
                      <div
                        key={pt.label}
                        className="absolute top-0 flex -translate-x-1/2 flex-col items-center transition-[left] duration-150 ease-linear"
                        style={{ left: `${leftPct}%` }}
                      >
                        <span
                          className={`font-display leading-none ${
                            pt.major
                              ? 'text-[11px] font-bold text-[#f2f6fc]'
                              : 'text-[9px] font-semibold text-[#98aac7]'
                          }`}
                        >
                          {pt.label}
                        </span>
                        <span className="mt-0.5 h-1.5 w-[1px] bg-[#8aa0bf]/75" />
                      </div>
                    );
                  })}

                  {/* Sliding Glowing Quest Waypoint Marker */}
                  {wp && (
                    <div
                      title={`${wp.label} (${wp.arrived ? 'Arrived' : `${wp.distanceUnits}m`})`}
                      className={`absolute top-0.5 z-10 -translate-x-1/2 transition-[left,opacity] duration-150 ease-linear ${
                        wp.arrived ? 'opacity-45' : 'opacity-100'
                      }`}
                      style={{ left: `${50 + wpPct * 0.48}%` }}
                    >
                      <span
                        className={`block h-2.5 w-2.5 rotate-45 border ${
                          wpClamped
                            ? 'border-[#ffe49e] bg-[#f59e0b]/90 shadow-[0_0_8px_rgba(245,158,11,0.8)]'
                            : 'border-[#fff2c2] bg-[#ffd24d] shadow-[0_0_12px_rgba(255,212,77,0.95)]'
                        }`}
                      />
                    </div>
                  )}
                </div>

                {/* Central Ornate Compass Dial Overlay */}
                <div className="pointer-events-none absolute top-1/2 left-1/2 z-20 flex h-[54px] w-[54px] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-2 border-[#a88a54] bg-gradient-to-b from-[#172235] to-[#0a101d] shadow-[0_4px_14px_rgba(0,0,0,0.85),0_0_12px_rgba(104,222,255,0.22)]">
                  {/* Top glowing diamond needle */}
                  <span className="absolute -top-1.5 h-2.5 w-2.5 rotate-45 border border-[#b5f2ff] bg-[#5edbff] shadow-[0_0_8px_rgba(94,219,255,0.95)]" />
                  <svg viewBox="0 0 40 40" className="h-7 w-7 opacity-80" aria-hidden="true">
                    <circle cx="20" cy="20" r="16" fill="none" stroke="#627899" strokeWidth="0.7" strokeDasharray="2 2" />
                    <g transform={`rotate(${-headingRounded} 20 20)`}>
                      <polygon points="20,4 22.5,20 20,17 17.5,20" fill="#82ebff" />
                      <polygon points="20,36 22.5,20 20,23 17.5,20" fill="#7c8da6" />
                    </g>
                  </svg>
                  <span className="font-mono-tabular -mt-1 text-[8px] font-bold tracking-tight text-[#edf4ff]">
                    {headingCardinal} · {headingRounded}°
                  </span>
                </div>

                {/* Heading & Live World Coordinates Sub-Row */}
                <div className="mt-1 flex items-center justify-between gap-2 border-t border-[#2a354a] pt-1 font-mono-tabular text-[9px] text-[#c3d0e6]">
                  <span className="truncate">
                    <span className="hidden sm:inline">HEADING: </span>
                    {headingRounded}° {headingCardinal}
                    <span className="hidden md:inline"> · COMPASS</span>
                  </span>
                  <span className="shrink-0 text-right text-[#d8e3f5]">{hud.coordsCompactLabel}</span>
                </div>
              </div>
            )}

            {/* 4 Quick-Menu Tiles: Vitals/Stats, SPV / Sight, GEAR, SETTINGS */}
            <div className="pointer-events-auto grid w-full grid-cols-4 gap-1.5">
              <button
                type="button"
                onClick={onOpenVitals}
                aria-label="Open Vitals and Stats"
                className="flex h-[50px] cursor-pointer flex-col items-center justify-center rounded-[4px] border border-[#73849c]/85 bg-gradient-to-b from-[#1a2436]/94 to-[#0d1320]/95 px-1 text-[#e6edf7] shadow-[0_4px_12px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(220,232,248,0.25)] transition-colors hover:border-[#b8975d] active:scale-95"
              >
                <HeartPulse className="h-4 w-4 text-[#d6e4f7]" />
                <span className="mt-0.5 truncate text-[9px] font-semibold tracking-tight sm:text-[10px]">
                  Vitals/Stats
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleSpiritSight}
                aria-label="Toggle SPV Spirit Sight"
                className={`flex h-[50px] cursor-pointer flex-col items-center justify-center rounded-[4px] border px-1 shadow-[0_4px_12px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(220,232,248,0.25)] transition-colors active:scale-95 ${
                  hud.spiritSightActive
                    ? 'border-[#5ce6ff] bg-gradient-to-b from-[#123854]/95 to-[#091c2e]/95 text-[#a6f5ff] shadow-[0_0_14px_rgba(84,224,255,0.4)]'
                    : 'border-[#73849c]/85 bg-gradient-to-b from-[#1a2436]/94 to-[#0d1320]/95 text-[#e6edf7] hover:border-[#5ce6ff]/70'
                }`}
              >
                <Eye className={`h-4 w-4 ${hud.spiritSightActive ? 'text-[#7ceeff]' : 'text-[#d6e4f7]'}`} />
                <span className="mt-0.5 truncate text-[9px] font-semibold tracking-tight sm:text-[10px]">
                  SPV / Sight
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenInventory}
                aria-label="Open Gear and Inventory"
                className="flex h-[50px] cursor-pointer flex-col items-center justify-center rounded-[4px] border border-[#73849c]/85 bg-gradient-to-b from-[#1a2436]/94 to-[#0d1320]/95 px-1 text-[#e6edf7] shadow-[0_4px_12px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(220,232,248,0.25)] transition-colors hover:border-[#b8975d] active:scale-95"
              >
                <Backpack className="h-4 w-4 text-[#d6e4f7]" />
                <span className="mt-0.5 truncate text-[9px] font-semibold tracking-wider uppercase sm:text-[10px]">
                  Gear
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenSettings}
                aria-label="Open Settings"
                className="flex h-[50px] cursor-pointer flex-col items-center justify-center rounded-[4px] border border-[#73849c]/85 bg-gradient-to-b from-[#1a2436]/94 to-[#0d1320]/95 px-1 text-[#e6edf7] shadow-[0_4px_12px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(220,232,248,0.25)] transition-colors hover:border-[#b8975d] active:scale-95"
              >
                <Settings className="h-4 w-4 text-[#d6e4f7]" />
                <span className="mt-0.5 truncate text-[9px] font-semibold tracking-wider uppercase sm:text-[10px]">
                  Settings
                </span>
              </button>
            </div>

            {/* FPS Pill (Wired to Settings → Show FPS) */}
            {hud.graphicsSettings.showFpsHud && hud.perfTelemetry && (
              <div className="rounded-[3px] border border-[#62738c]/80 bg-[#0b111e]/92 px-2.5 py-0.5 font-mono-tabular text-[10px] font-medium text-[#d2def0] shadow">
                <span
                  className={
                    hud.perfTelemetry.fps >= 45
                      ? 'text-[#7ef2b6]'
                      : hud.perfTelemetry.fps >= 28
                        ? 'text-[#ffd47a]'
                        : 'text-[#ff8599]'
                  }
                >
                  FPS: {hud.perfTelemetry.fps}
                </span>
                <span className="text-[#9cb1d1]"> · {presetTag}</span>
              </div>
            )}

            {/* Ending Button (only after defeating Hollow Gaze) */}
            {hud.defeatedHollowGaze && (
              <button
                type="button"
                onClick={onOpenEndings}
                className="pointer-events-auto flex items-center gap-1.5 rounded-[4px] border border-[#d6a95e] bg-[#21160c]/95 px-2.5 py-1 text-[10px] font-bold tracking-wider text-[#ffe2a8] uppercase active:scale-95"
              >
                <Crown className="h-3.5 w-3.5" />
                <span>Choose Ending</span>
              </button>
            )}

            {/* DualShock Connected Indicator */}
            {hud.gamepadActive && (
              <div className="flex items-center gap-1.5 rounded-[4px] border border-[#3a6882] bg-[#091c2b]/92 px-2.5 py-0.5 text-[10px] font-bold text-[#8cf4ff]">
                <Gamepad2 className="h-3.5 w-3.5 shrink-0" />
                <span className="max-w-[130px] truncate">{hud.gamepadName || 'DualShock'}</span>
                {hud.isSprintToggled && <span className="text-[#ffd278]">· SPRINT</span>}
                {hud.isStealthCrouched && <span className="text-[#c59bff]">· STEALTH</span>}
              </div>
            )}

            {/* Locked Target Indicator */}
            {hud.lockedTargetName && (
              <div className="flex items-center gap-1.5 rounded-[4px] border border-[#8f384d] bg-[#210a12]/92 px-2.5 py-0.5 text-[10px] font-bold text-[#ffb8c5]">
                <Crosshair className="h-3.5 w-3.5 shrink-0 text-[#ff6b86]" />
                <span className="max-w-[140px] truncate">{hud.lockedTargetName}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Controller Interaction Prompt */}
      {hud.gamepadActive && hud.nearbyPrompt && !hud.cutscene && !hud.playerDead && (
        <div
          className="pointer-events-none fixed left-1/2 z-30 -translate-x-1/2 px-4"
          style={{
            bottom: hud.boss
              ? 'calc(max(1rem, env(safe-area-inset-bottom)) + 98px)'
              : 'max(1.5rem, env(safe-area-inset-bottom))',
          }}
        >
          <div className="rounded-[5px] border-2 border-[#d6a95e] bg-[#1a1310]/95 px-4 py-2 text-center shadow-xl">
            <div className="flex items-center justify-center gap-1.5 text-xs font-bold tracking-wide text-[#ffdf9e] whitespace-nowrap">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-[#62d6ff] bg-[#0b1f36] font-mono-tabular text-[9px] text-[#98f4ff]">
                ✕
              </span>
              <span>{hud.nearbyPrompt.label}</span>
            </div>
            <div className="text-[10px] text-[#c8a97e] whitespace-nowrap">
              {hud.nearbyPrompt.actionHint}
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM-CENTER: Frost / Fire / Void Boss Health Bar (Active Bosses Only) */}
      {hud.boss && !hud.cutscene && !hud.playerDead && (
        <div
          className="pointer-events-none fixed left-1/2 z-25 w-full -translate-x-1/2 px-3"
          style={{
            maxWidth: 'clamp(280px, 68vw, 480px)',
            bottom: hud.gamepadActive
              ? 'max(1rem, env(safe-area-inset-bottom))'
              : 'calc(max(0.75rem, env(safe-area-inset-bottom)) + 16px)',
          }}
        >
          <div
            className={`rounded-[6px] border-2 px-3.5 py-2 shadow-[0_12px_36px_rgba(0,0,0,0.75)] ${
              hud.boss.theme === 'frost'
                ? 'border-[#54dcff] bg-gradient-to-b from-[#071f36]/95 to-[#04111f]/96'
                : hud.boss.theme === 'fire'
                  ? 'border-[#f06d2e] bg-gradient-to-b from-[#2b0e07]/95 to-[#160604]/96'
                  : 'border-[#9e6c44] bg-gradient-to-b from-[#1a0b18]/95 to-[#0d060e]/96'
            }`}
          >
            <div className="flex items-baseline justify-between gap-2">
              <span
                className={`flex min-w-0 items-center gap-1.5 font-display text-xs font-bold tracking-[0.08em] uppercase sm:text-[13px] ${
                  hud.boss.theme === 'frost'
                    ? 'text-[#c2f8ff]'
                    : hud.boss.theme === 'fire'
                      ? 'text-[#ffd8b0]'
                      : 'text-[#ffe1d2]'
                }`}
              >
                {hud.boss.theme === 'frost' && <Snowflake className="h-3.5 w-3.5 shrink-0 text-[#66f0ff]" />}
                {hud.boss.theme === 'fire' && <Flame className="h-3.5 w-3.5 shrink-0 text-[#ff8438]" />}
                <span className="truncate">{hud.boss.name}</span>
              </span>
              <span
                className={`font-mono-tabular shrink-0 text-[10px] font-semibold ${
                  hud.boss.theme === 'frost'
                    ? 'text-[#82f2ff]'
                    : hud.boss.theme === 'fire'
                      ? 'text-[#ffba80]'
                      : 'text-[#ffadc0]'
                }`}
              >
                {hud.boss.hp} / {hud.boss.maxHp}
              </span>
            </div>

            {hud.boss.phaseTitle && (
              <div className="mt-0.5 truncate text-[10px] text-[#f2ca7e]">{hud.boss.phaseTitle}</div>
            )}

            <div
              className={`mt-1 h-2.5 w-full overflow-hidden rounded-[2px] border ${
                hud.boss.theme === 'frost'
                  ? 'border-[#256a8f] bg-[#081c2c]'
                  : hud.boss.theme === 'fire'
                    ? 'border-[#7a2a12] bg-[#2e0e08]'
                    : 'border-[#542432] bg-[#260e18]'
              }`}
            >
              <div
                className={`h-full transition-all duration-150 ${
                  hud.boss.theme === 'frost'
                    ? 'bg-gradient-to-r from-[#1a8fe0] via-[#4eeeff] to-[#d6fcff]'
                    : hud.boss.theme === 'fire'
                      ? 'bg-gradient-to-r from-[#bd2216] via-[#ff6a26] to-[#ffd970]'
                      : 'bg-gradient-to-r from-[#8c1d3e] via-[#e63956] to-[#ff85a0]'
                }`}
                style={{
                  width: `${Math.max(0, Math.min(100, (hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100))}%`,
                }}
              />
            </div>

            {hud.boss.theme === 'frost' && hud.boss.energy !== undefined && (
              <div className="mt-1.5">
                <div className="flex items-center justify-between text-[9px] font-bold tracking-wider uppercase">
                  <span className={hud.boss.purgeActive ? 'text-[#9bf7ff]' : 'text-[#72b8d4]'}>
                    {hud.boss.purgeActive ? 'Purge Active · Energy Surge' : 'Purge Energy'}
                  </span>
                  <span className="font-mono-tabular text-[#8eeeff]">
                    {Math.round(hud.boss.energy)} / {hud.boss.maxEnergy ?? 100}
                  </span>
                </div>
                <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-[2px] bg-[#091c2b]">
                  <div
                    className={`h-full transition-all duration-150 ${
                      hud.boss.purgeActive
                        ? 'bg-gradient-to-r from-[#67e8f9] to-[#ffffff]'
                        : 'bg-[#38bdf8]'
                    }`}
                    style={{
                      width: `${Math.max(
                        0,
                        Math.min(100, (hud.boss.energy / Math.max(1, hud.boss.maxEnergy ?? 100)) * 100),
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {hud.boss.shieldActive && (
              <div className="mt-1 flex items-center justify-between text-[10px]">
                <span className="flex items-center gap-1 font-bold uppercase text-[#ffb066]">
                  <Shield className="h-3 w-3" />
                  {hud.boss.theme === 'fire' ? 'Molten Shield Active' : 'Barrier Active'}
                </span>
                <span className="text-[9px] text-[#e3c3a1]">
                  {hud.boss.theme === 'fire' ? 'Cool with Ice Staff / Frost' : 'Parry · Heavy · Spell'}
                </span>
              </div>
            )}

            {hud.boss.lastMirroredSpell && (
              <div className="mt-1 text-[10px] text-[#c794ff]">{hud.boss.lastMirroredSpell}</div>
            )}
          </div>
        </div>
      )}

      {/* Volcano Citadel Stealth Alert Bar */}
      {hud.inVolcanoStealthZone && !hud.cutscene && !hud.playerDead && (
        <div className="mx-auto mt-1.5 max-w-sm px-4">
          <div
            className={`rounded-[5px] border px-3 py-1.5 shadow-md ${
              hud.volcanoAlarmActive
                ? 'border-[#e8452c] bg-[#260908]/95'
                : 'border-[#5c4129] bg-[#160f0a]/92'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-[10px] font-bold tracking-wider uppercase">
              <span
                className={`flex items-center gap-1.5 ${
                  hud.volcanoAlarmActive ? 'text-[#ff836b]' : 'text-[#f2c48d]'
                }`}
              >
                <EyeOff className="h-3 w-3" />
                {hud.volcanoAlarmActive
                  ? 'Alarm Active · Magma Golems Awakened'
                  : `Stealth Alert: ${Math.round(hud.stealthAlertLevel)}%`}
              </span>
              <span className="font-mono-tabular text-[#8eeeff]">
                {hud.cooledBraziersCount}/4 Cooled
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full bg-[#24140e]">
              <div
                className={`h-full transition-all duration-150 ${
                  hud.volcanoAlarmActive
                    ? 'bg-[#ff3b30]'
                    : hud.stealthAlertLevel >= 60
                      ? 'bg-[#f97316]'
                      : 'bg-[#eab308]'
                }`}
                style={{ width: `${Math.max(0, Math.min(100, hud.stealthAlertLevel))}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Achievement Unlock Medallion Banner */}
      {hud.achievementBanner && !hud.cutscene && (
        <div className="pointer-events-none fixed top-16 left-1/2 z-30 w-full max-w-sm -translate-x-1/2 px-4 sm:top-6">
          <div className="rounded-[5px] border-2 border-[#f2bc6d] bg-[#140f08]/95 px-4 py-2.5 shadow-2xl">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] border border-[#d69f4c] bg-[#291e0e] text-[#ffd980]">
                <Trophy className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[9px] font-bold tracking-[0.18em] text-[#f2bc6d] uppercase">
                  Achievement Unlocked
                </div>
                <div className="truncate font-display text-xs font-bold text-[#fff2d1]">
                  {hud.achievementBanner.title}
                </div>
                <div className="truncate text-[10px] text-[#d4bfa0]">
                  {hud.achievementBanner.subtitle}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Active Night of Ash Siege Banner */}
      {hud.activeNightOfAsh && !hud.cutscene && (
        <div className="mx-auto mt-2 max-w-md px-4">
          <div className="rounded-[5px] border border-[#a83825] bg-[#1c0c0a]/95 px-3.5 py-2 text-center">
            <div className="text-xs font-bold tracking-wider text-[#ff9e6b] uppercase">
              {hud.activeNightOfAsh.title}
            </div>
            <div className="text-[11px] text-[#f5d5c1]">
              {hud.activeNightOfAsh.phase === 'warning'
                ? hud.activeNightOfAsh.warningText
                : `${hud.activeNightOfAsh.remainingEnemies} / ${hud.activeNightOfAsh.totalEnemies} invaders remaining`}
            </div>
          </div>
        </div>
      )}

      {/* Active Toast Notification */}
      {hud.toast && !hud.cutscene && (
        <div className="pointer-events-none fixed top-[156px] left-1/2 z-30 w-full max-w-sm -translate-x-1/2 px-4 sm:top-20">
          <div
            className={`rounded-[5px] border px-3.5 py-2 text-center text-xs font-semibold shadow-lg ${
              hud.toast.tone === 'cyan'
                ? 'border-[#318fa6] bg-[#071826]/95 text-[#8cf4ff]'
                : hud.toast.tone === 'amber'
                  ? 'border-[#8c6429] bg-[#1a1308]/95 text-[#fae0a8]'
                  : 'border-[#962b42] bg-[#1f0910]/95 text-[#ff9eb0]'
            }`}
          >
            {hud.toast.text}
          </div>
        </div>
      )}

      {/* High-Impact Combat Callout */}
      {hud.combatCallout && !hud.cutscene && !hud.playerDead && (
        <div className="pointer-events-none fixed top-[202px] left-1/2 z-30 -translate-x-1/2 px-4 sm:top-[132px]">
          <div
            className={`rounded-[4px] border-2 px-4 py-1.5 font-display text-xs font-bold tracking-[0.18em] uppercase shadow-xl whitespace-nowrap ${
              hud.combatCallout.tone === 'amber'
                ? 'border-[#f5c76b] bg-[#211608]/95 text-[#ffe7a8]'
                : hud.combatCallout.tone === 'cyan'
                  ? 'border-[#5eeeff] bg-[#081d2e]/95 text-[#a8f6ff]'
                  : 'border-[#ff6b86] bg-[#260912]/95 text-[#ffc2ce]'
            }`}
          >
            {hud.combatCallout.text}
          </div>
        </div>
      )}

      {/* Mid-Combat Spoken Subtitle Banner */}
      {hud.battleSubtitle && !hud.dialogue && !hud.cutscene && !hud.playerDead && (
        <div className="pointer-events-none fixed inset-x-3 bottom-[204px] z-30 mx-auto max-w-lg sm:bottom-[120px]">
          <div
            className={`rounded-[5px] border px-3.5 py-2 shadow-xl ${
              hud.battleSubtitle.accent === 'crimson'
                ? 'border-[#8f2e45] bg-[#16070d]/92'
                : hud.battleSubtitle.accent === 'violet'
                  ? 'border-[#6d429e] bg-[#10091f]/92'
                  : hud.battleSubtitle.accent === 'amber'
                    ? 'border-[#966a2e] bg-[#171108]/92'
                    : 'border-[#2f8aa3] bg-[#071624]/92'
            }`}
          >
            <div
              className={`text-[10px] font-bold tracking-[0.16em] uppercase ${
                hud.battleSubtitle.accent === 'crimson'
                  ? 'text-[#ff8aa1]'
                  : hud.battleSubtitle.accent === 'violet'
                    ? 'text-[#d2a6ff]'
                    : hud.battleSubtitle.accent === 'amber'
                      ? 'text-[#ffd48a]'
                      : 'text-[#7af2ff]'
              }`}
            >
              {hud.battleSubtitle.speaker}
            </div>
            <div className="mt-0.5 text-xs leading-snug text-[#eef3ff]">
              “{hud.battleSubtitle.text}”
            </div>
          </div>
        </div>
      )}

      {/* Standard NPC Dialogue Box */}
      {hud.dialogue && !hud.cutscene && (
        <div className="pointer-events-auto fixed inset-x-3 bottom-[192px] z-30 mx-auto max-w-xl sm:bottom-10">
          <div className="rounded-[6px] border-2 border-[#7c6540] bg-[#090d1b]/96 p-4 shadow-2xl">
            <div className="font-display text-xs font-bold tracking-wider text-[#7ceeff] uppercase">
              {hud.dialogue.speaker}
            </div>
            <div className="mt-1.5 space-y-1.5 text-xs leading-relaxed text-[#e6eeff] sm:text-sm">
              {hud.dialogue.lines.map((line, i) => (
                <p key={i}>{line}</p>
              ))}
            </div>
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={onDismissDialogue}
                className="min-h-[42px] cursor-pointer rounded-[4px] border border-[#58d2ff]/80 bg-[#14304c] px-4 font-display text-xs font-bold tracking-wider text-white uppercase active:scale-95"
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Death / Respawn Overlay */}
      {hud.playerDead && (
        <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#09030a]/90 p-6">
          <div className="w-full max-w-sm rounded-[6px] border-2 border-[#942940] bg-[#14070e] p-6 text-center shadow-2xl">
            <Skull className="mx-auto h-10 w-10 text-[#ff617b]" />
            <h2 className="mt-3 font-display text-xl font-bold tracking-widest text-[#ffd4dc] uppercase">
              Swallowed By The Gaze
            </h2>
            <p className="mt-2 text-xs text-[#cca5b0]">
              Your pendant pulses softly, pulling you back from the edge of the forgotten dream.
            </p>
            <button
              type="button"
              onClick={onRespawn}
              className="mt-5 min-h-[48px] w-full cursor-pointer rounded-[4px] border-2 border-[#e64560] bg-[#36101c] font-display text-xs font-bold tracking-widest text-white uppercase active:scale-95"
            >
              Wake Again
            </button>
          </div>
        </div>
      )}

      {/* Touch-Native Controls (Auto-Hidden When DualShock Controller Active) */}
      <MobileControls
        hud={hud}
        onOpenSettings={onOpenSettings}
        onOpenMap={onOpenMap}
        onStickMove={onStickMove}
        onCameraDrag={onCameraDrag}
        onCameraDragStart={onCameraDragStart}
        onCameraDragEnd={onCameraDragEnd}
        onAttackStart={onAttackStart}
        onAttackRelease={onAttackRelease}
        onAttackCancel={onAttackCancel}
        onGuardStart={onGuardStart}
        onGuardEnd={onGuardEnd}
        onDodge={onDodge}
        onJump={onJump}
        onInteract={onInteract}
        onUsePotion={onUsePotion}
        onCastSpell={onCastSpell}
        onSelectSpell={onSelectSpell}
      />

      {/* Targeted Cutscenes & Seamless Transition Distortion Veil */}
      <CutsceneOverlay
        cutscene={hud.cutscene}
        transitionVeil={hud.transitionVeil}
        onAdvance={onAdvanceCutscene}
        onSkip={onSkipCutscene}
      />
    </div>
  );
};
