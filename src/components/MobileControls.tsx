import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Crown,
  Flame,
  FlaskConical,
  Hand,
  Map as MapIcon,
  Pause,
  Shield,
  Snowflake,
  Sparkles,
  Swords,
  Wand2,
  Wind,
} from 'lucide-react';
import { getSpellById, MAGIC_SCHOOL_META } from '../game/systems';
import type { HudSnapshot, SpellId } from '../game/types';

interface MobileControlsProps {
  hud: HudSnapshot;
  onOpenSettings?: () => void;
  onOpenMap?: () => void;
  onStickMove: (x: number, z: number) => void;
  onCameraDrag: (dx: number, dy: number) => void;
  onCameraDragStart?: () => void;
  onCameraDragEnd?: () => void;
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

const STICK_RADIUS = 46;
const STICK_DEADZONE = 0.12;

const WHEEL_QUADRANTS: {
  slotIndex: 0 | 1 | 2 | 3;
  label: string;
  dx: number;
  dy: number;
}[] = [
  { slotIndex: 0, label: 'I', dx: 0, dy: -112 },
  { slotIndex: 1, label: 'II', dx: -82, dy: -82 },
  { slotIndex: 2, label: 'III', dx: -116, dy: -4 },
  { slotIndex: 3, label: 'IV', dx: -84, dy: 72 },
];

const MAGIC_WEAPON_META: Record<string, { label: string; color: string; icon: 'ice' | 'mist' | 'peace' | 'magma' | 'astral' }> = {
  ice_staff: { label: 'Ice Staff', color: '#70e8ff', icon: 'ice' },
  mist_rod_gear: { label: 'Mist Rod', color: '#58f2c8', icon: 'mist' },
  peace_bringer_gear: { label: 'Peace', color: '#ffe082', icon: 'peace' },
  magma_mage_blade_gear: { label: 'Magma', color: '#ff8a42', icon: 'magma' },
  celestial_blade_gear: { label: 'Celestial', color: '#e69aff', icon: 'astral' },
};

export const MobileControls: React.FC<MobileControlsProps> = ({
  hud,
  onOpenSettings,
  onOpenMap,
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
  const stickBaseRef = useRef<HTMLDivElement | null>(null);
  const stickPointerId = useRef<number | null>(null);
  const [knob, setKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [stickActive, setStickActive] = useState(false);

  const lookPointerId = useRef<number | null>(null);
  const lastLookPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const attackPointerId = useRef<number | null>(null);
  const guardPointerId = useRef<number | null>(null);

  const spellBtnRef = useRef<HTMLButtonElement | null>(null);
  const spellPointerId = useRef<number | null>(null);
  const longPressTimer = useRef<number | null>(null);
  const wheelOpenedDuringPress = useRef(false);
  const [wheelOpen, setWheelOpen] = useState(false);
  const [hoveredSlot, setHoveredSlot] = useState<number | null>(null);

  const hasMultipleSpells = hud.unlockedSpells.length > 1;
  const hasAnySpell = hud.unlockedSpells.length > 0;
  const activeSpellDef = getSpellById(hud.activeSpell);
  const activeSpellCd = hud.spellCooldowns[hud.activeSpell] ?? 0;
  const activeSpellMaxCd = Math.max(0.5, activeSpellDef.cooldown || 1);
  const activeSchool = MAGIC_SCHOOL_META[activeSpellDef.school];

  const mainWeaponId = (hud.equippedGear.main_weapon ?? '').toLowerCase();
  const magicWeaponInfo =
    MAGIC_WEAPON_META[mainWeaponId] ??
    (hud.hasIceStaff && mainWeaponId.includes('ice') ? MAGIC_WEAPON_META.ice_staff : null);

  const showMagicWeaponInSlot = Boolean(magicWeaponInfo && (!hasAnySpell || activeSpellCd <= 0));
  const spellSlotLabel = hasAnySpell
    ? activeSpellDef.shortName
    : magicWeaponInfo
      ? magicWeaponInfo.label
      : 'No Spell';
  const spellAccentHex = hasAnySpell
    ? activeSchool.accentHex
    : magicWeaponInfo
      ? magicWeaponInfo.color
      : '#6e7c94';
  const cdRatio = hasAnySpell && activeSpellCd > 0 ? Math.min(1, activeSpellCd / activeSpellMaxCd) : 0;

  useEffect(() => {
    if (hud.cutscene || hud.forgeOpen || hud.endingModalOpen || hud.playerDead) {
      stickPointerId.current = null;
      attackPointerId.current = null;
      guardPointerId.current = null;
      setKnob({ x: 0, y: 0 });
      setStickActive(false);
      onStickMove(0, 0);
      onAttackCancel();
      onGuardEnd();
      setWheelOpen(false);
    }
  }, [
    hud.cutscene,
    hud.forgeOpen,
    hud.endingModalOpen,
    hud.playerDead,
    onStickMove,
    onAttackCancel,
    onGuardEnd,
  ]);

  const updateStickFromClient = useCallback(
    (clientX: number, clientY: number) => {
      const el = stickBaseRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const rawDx = clientX - cx;
      const rawDy = clientY - cy;
      const dist = Math.hypot(rawDx, rawDy);
      const clamped = Math.min(dist, STICK_RADIUS);
      const ang = Math.atan2(rawDy, rawDx);
      const nx = dist > 1 ? Math.cos(ang) * clamped : 0;
      const ny = dist > 1 ? Math.sin(ang) * clamped : 0;
      setKnob({ x: nx, y: ny });

      const mag = clamped / STICK_RADIUS;
      if (mag <= STICK_DEADZONE) {
        onStickMove(0, 0);
      } else {
        const rescaled = (mag - STICK_DEADZONE) / (1 - STICK_DEADZONE);
        onStickMove(Math.cos(ang) * rescaled, -Math.sin(ang) * rescaled);
      }
    },
    [onStickMove],
  );

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    stickPointerId.current = e.pointerId;
    setStickActive(true);
    updateStickFromClient(e.clientX, e.clientY);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateStickFromClient(e.clientX, e.clientY);
  };

  const handleStickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    stickPointerId.current = null;
    setStickActive(false);
    setKnob({ x: 0, y: 0 });
    onStickMove(0, 0);
  };

  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    lookPointerId.current = e.pointerId;
    lastLookPos.current = { x: e.clientX, y: e.clientY };
    onCameraDragStart?.();
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    const dx = e.clientX - lastLookPos.current.x;
    const dy = e.clientY - lastLookPos.current.y;
    lastLookPos.current = { x: e.clientX, y: e.clientY };
    onCameraDrag(dx, dy);
  };

  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    lookPointerId.current = null;
    onCameraDragEnd?.();
  };

  const handleAttackDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    attackPointerId.current = e.pointerId;
    onAttackStart();
  };

  const handleAttackUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (attackPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    attackPointerId.current = null;
    onAttackRelease();
  };

  const handleAttackCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (attackPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    attackPointerId.current = null;
    onAttackCancel();
  };

  const handleGuardDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    guardPointerId.current = e.pointerId;
    onGuardStart();
  };

  const handleGuardUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (guardPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    guardPointerId.current = null;
    onGuardEnd();
  };

  const findNearestWheelQuadrant = (clientX: number, clientY: number): number | null => {
    const btn = spellBtnRef.current;
    if (!btn) return null;
    const rect = btn.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    if (Math.hypot(dx, dy) < 38) return null;

    let bestSlot: number | null = null;
    let bestDist = 82;
    for (const q of WHEEL_QUADRANTS) {
      const d = Math.hypot(dx - q.dx, dy - q.dy);
      if (d < bestDist) {
        bestDist = d;
        bestSlot = q.slotIndex;
      }
    }
    return bestSlot;
  };

  const clearLongPress = () => {
    if (longPressTimer.current !== null) {
      window.clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const handleSpellDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    spellPointerId.current = e.pointerId;
    wheelOpenedDuringPress.current = false;
    setHoveredSlot(null);

    if (hasMultipleSpells) {
      clearLongPress();
      longPressTimer.current = window.setTimeout(() => {
        wheelOpenedDuringPress.current = true;
        setWheelOpen(true);
      }, 240);
    }
  };

  const handleSpellMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (spellPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    if (wheelOpenedDuringPress.current || wheelOpen) {
      setHoveredSlot(findNearestWheelQuadrant(e.clientX, e.clientY));
    }
  };

  const handleSpellUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (spellPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    clearLongPress();
    spellPointerId.current = null;

    if (wheelOpenedDuringPress.current) {
      const pickedSlot = findNearestWheelQuadrant(e.clientX, e.clientY);
      if (pickedSlot !== null) {
        const chosenSpell = hud.spellWheelSlots[pickedSlot];
        if (chosenSpell && hud.unlockedSpells.includes(chosenSpell)) {
          onSelectSpell(chosenSpell);
          onCastSpell(chosenSpell);
        }
      }
      setWheelOpen(false);
      setHoveredSlot(null);
      wheelOpenedDuringPress.current = false;
      return;
    }

    onCastSpell();
  };

  const handleSpellCancel = () => {
    clearLongPress();
    spellPointerId.current = null;
    wheelOpenedDuringPress.current = false;
    setWheelOpen(false);
    setHoveredSlot(null);
  };

  // Auto-hide touch controls completely when DualShock controller is active
  if (hud.cutscene || hud.forgeOpen || hud.endingModalOpen || hud.playerDead || hud.gamepadActive) {
    return null;
  }

  const chargeRatio = Math.max(0, Math.min(1, hud.heavyChargeRatio));
  const isChargingHeavy = chargeRatio > 0.14;
  const isHeavyReady = chargeRatio >= 0.82;
  const chargeCircumference = 2 * Math.PI * 33;
  const chargeOffset = chargeCircumference * (1 - chargeRatio);
  const spellCircumference = 2 * Math.PI * 29;
  const spellCdOffset = spellCircumference * (1 - cdRatio);
  const potionsEmpty = hud.potions <= 0;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 select-none touch-none">
      {/* Right-Side Dedicated Camera Drag / Look Zone */}
      <div
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
        aria-label="Camera Look Zone"
        className="pointer-events-auto absolute top-20 right-0 bottom-0 left-[44%] touch-none"
      />

      {/* ================= BOTTOM-LEFT: PAUSE, MAP & ORNATE COMPASS-ROSE JOYSTICK ================= */}
      <div
        className="pointer-events-auto absolute flex flex-col items-start gap-2.5"
        style={{
          bottom: 'max(1rem, env(safe-area-inset-bottom))',
          left: 'max(0.95rem, env(safe-area-inset-left))',
        }}
      >
        {/* Circular Brushed-Slate Pause & Map Buttons */}
        <div className="flex items-center gap-2.5 pl-1">
          {onOpenSettings && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onOpenSettings();
              }}
              aria-label="Pause Menu"
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-2 border-[#7f90a8]/90 bg-gradient-to-b from-[#1e283b]/92 to-[#0b101c]/95 text-[#e6edf7] shadow-[0_6px_16px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(235,244,255,0.3)] active:scale-95"
            >
              <Pause className="h-4 w-4 fill-current" />
            </button>
          )}
          {onOpenMap && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onOpenMap();
              }}
              aria-label="Open 100km World Map"
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-2 border-[#7f90a8]/90 bg-gradient-to-b from-[#1e283b]/92 to-[#0b101c]/95 text-[#e6edf7] shadow-[0_6px_16px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(235,244,255,0.3)] active:scale-95"
            >
              <MapIcon className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Ornate 8-Point Compass-Rose Virtual Joystick */}
        <div
          ref={stickBaseRef}
          onPointerDown={handleStickDown}
          onPointerMove={handleStickMove}
          onPointerUp={handleStickUp}
          onPointerCancel={handleStickUp}
          className="relative flex h-[138px] w-[138px] items-center justify-center touch-none"
        >
          {/* SVG Compass Rose Bezel */}
          <svg
            viewBox="0 0 140 140"
            className="pointer-events-none absolute inset-0 h-full w-full drop-shadow-[0_8px_20px_rgba(0,0,0,0.75)]"
            aria-hidden="true"
          >
            <defs>
              <radialGradient id="joyBg" cx="50%" cy="45%" r="55%">
                <stop offset="0%" stopColor="#1b293f" stopOpacity="0.86" />
                <stop offset="70%" stopColor="#0f1728" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#090e1a" stopOpacity="0.95" />
              </radialGradient>
            </defs>
            {/* 4 Major Cardinal Spikes (N, E, S, W) */}
            <polygon points="70,1 77,17 63,17" fill="#899ab2" stroke="#182233" strokeWidth="1.2" />
            <polygon points="70,139 77,123 63,123" fill="#6b7b94" stroke="#182233" strokeWidth="1.2" />
            <polygon points="1,70 17,63 17,77" fill="#6b7b94" stroke="#182233" strokeWidth="1.2" />
            <polygon points="139,70 123,63 123,77" fill="#6b7b94" stroke="#182233" strokeWidth="1.2" />
            {/* 4 Minor Diagonal Spikes */}
            <polygon points="21,21 32,25 25,32" fill="#5e6e85" />
            <polygon points="119,21 108,25 115,32" fill="#5e6e85" />
            <polygon points="21,119 32,115 25,108" fill="#5e6e85" />
            <polygon points="119,119 108,115 115,108" fill="#5e6e85" />
            {/* Outer Metallic Ring */}
            <circle
              cx="70"
              cy="70"
              r="53"
              fill="url(#joyBg)"
              stroke={stickActive ? '#5ce6ff' : '#8596ad'}
              strokeWidth="2.4"
            />
            <circle cx="70" cy="70" r="46" fill="none" stroke="#42516b" strokeWidth="1" />
            <circle cx="70" cy="70" r="28" fill="none" stroke="#31415c" strokeWidth="1" strokeDasharray="3 3" />
          </svg>

          {/* Movable Beveled Thumbstick Knob */}
          <div
            style={{ transform: `translate3d(${knob.x}px, ${knob.y}px, 0)` }}
            className={`pointer-events-none relative flex h-12 w-12 items-center justify-center rounded-full border-2 shadow-[0_6px_16px_rgba(0,0,0,0.8)] ${
              stickActive
                ? 'border-[#7ceeff] bg-gradient-to-b from-[#234d70] to-[#0f2238]'
                : 'border-[#7d8fa8] bg-gradient-to-b from-[#28354a] to-[#111928]'
            }`}
          >
            <div
              className={`h-6 w-6 rounded-full border ${
                stickActive
                  ? 'border-[#a6f5ff] bg-[#3ca8d6]/45 shadow-[0_0_12px_rgba(98,236,255,0.75)]'
                  : 'border-[#61748f] bg-[#1a2538]'
              }`}
            />
          </div>
        </div>
      </div>

      {/* Context-Sensitive Interact Button */}
      {hud.nearbyPrompt && (
        <div
          className="pointer-events-auto fixed left-1/2 z-30 -translate-x-1/2"
          style={{
            bottom: hud.boss
              ? 'calc(max(1rem, env(safe-area-inset-bottom)) + 126px)'
              : 'calc(max(1rem, env(safe-area-inset-bottom)) + 174px)',
          }}
        >
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onInteract();
            }}
            className="flex min-h-[48px] items-center gap-2.5 rounded-[5px] border-2 border-[#d6a95e] bg-[#1a1310]/95 px-4 py-2 text-left text-[#fce4ba] shadow-xl active:scale-95"
          >
            <Hand className="h-5 w-5 shrink-0 text-[#f2bc6d]" />
            <div className="min-w-0">
              <div className="text-xs font-bold tracking-wide text-[#ffdf9e] whitespace-nowrap">
                {hud.nearbyPrompt.label}
              </div>
              <div className="text-[10px] tracking-wide text-[#c8a97e] whitespace-nowrap">
                {hud.nearbyPrompt.actionHint}
              </div>
            </div>
          </button>
        </div>
      )}

      {/* ================= BOTTOM-RIGHT: MOCKUP COMBAT CLUSTER ================= */}
      <div
        className="pointer-events-auto absolute"
        style={{
          right: 'max(0.9rem, env(safe-area-inset-right))',
          bottom: 'max(1rem, env(safe-area-inset-bottom))',
        }}
      >
        <div className="relative h-[206px] w-[224px]">
          {/* Triangular Beveled Potion Flask (Top-Right of Cluster) */}
          <button
            type="button"
            disabled={potionsEmpty}
            onPointerDown={(e) => {
              if (potionsEmpty) return;
              e.stopPropagation();
              onUsePotion();
            }}
            aria-label={`Drink Potion (${hud.potions} remaining)`}
            className={`absolute top-0 right-0 flex h-[60px] w-[60px] flex-col items-center justify-center transition-all ${
              potionsEmpty
                ? 'cursor-not-allowed opacity-45 grayscale'
                : 'cursor-pointer active:scale-95'
            }`}
          >
            <svg viewBox="0 0 64 60" className="pointer-events-none absolute inset-0 h-full w-full drop-shadow-[0_6px_14px_rgba(0,0,0,0.7)]" aria-hidden="true">
              <polygon
                points="32,3 60,52 4,52"
                fill="#111d2f"
                stroke={potionsEmpty ? '#4a5568' : '#7a98b8'}
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              <polygon
                points="32,9 53,48 11,48"
                fill="none"
                stroke={potionsEmpty ? '#374151' : '#3e6e94'}
                strokeWidth="1"
                strokeLinejoin="round"
              />
            </svg>
            <FlaskConical
              className={`relative z-10 mt-2 h-5 w-5 ${potionsEmpty ? 'text-[#7c889c]' : 'text-[#78e4ff]'}`}
            />
            <span className="font-mono-tabular relative z-10 text-[11px] font-bold leading-none text-white">
              {hud.potions}
            </span>
          </button>

          {/* JUMP (Royal Violet-Purple Beveled Circle) */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onJump();
            }}
            aria-label="Jump"
            className="absolute bottom-[68px] left-1 flex h-[54px] w-[54px] cursor-pointer flex-col items-center justify-center rounded-full border-2 border-[#a87ff5] bg-gradient-to-b from-[#49277a]/95 to-[#22123d]/96 text-[#efe6ff] shadow-[0_6px_16px_rgba(0,0,0,0.7),0_0_16px_rgba(148,96,245,0.35)] active:scale-95"
          >
            <ArrowUp className="h-5 w-5 stroke-[2.6]" />
            <span className="text-[9px] font-bold tracking-wider uppercase">Jump</span>
          </button>

          {/* DODGE (Cerulean-Blue Beveled Circle) */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onDodge();
            }}
            aria-label="Dodge Quick-Step"
            className="absolute bottom-1 left-0 flex h-[56px] w-[56px] cursor-pointer flex-col items-center justify-center rounded-full border-2 border-[#5eb8f2] bg-gradient-to-b from-[#1a4973]/95 to-[#0b2038]/96 text-[#e0f4ff] shadow-[0_6px_16px_rgba(0,0,0,0.7),0_0_14px_rgba(68,176,245,0.32)] active:scale-95"
          >
            <Wind className="h-5 w-5" />
            <span className="text-[9px] font-bold tracking-wider uppercase">Dodge</span>
          </button>

          {/* PARRY (Silver-Slate Beveled Circle — Gold on Parry Window, Cyan on Guard) */}
          <button
            type="button"
            onPointerDown={handleGuardDown}
            onPointerUp={handleGuardUp}
            onPointerCancel={handleGuardUp}
            aria-label="Guard or Tap to Parry"
            className={`absolute right-[84px] bottom-0 flex h-[60px] w-[60px] cursor-pointer flex-col items-center justify-center rounded-full border-2 shadow-[0_6px_18px_rgba(0,0,0,0.75)] transition-colors active:scale-95 ${
              hud.isParryWindow
                ? 'border-[#ffe27a] bg-gradient-to-b from-[#4f3a0e] to-[#261b08] text-[#fff4c2]'
                : hud.isGuarding
                  ? 'border-[#5ce6ff] bg-gradient-to-b from-[#164266] to-[#0a1f36] text-[#c2f7ff]'
                  : 'border-[#96a7bd] bg-gradient-to-b from-[#2e3a4d]/95 to-[#131b29]/96 text-[#e8f0fa]'
            }`}
          >
            <Shield className="h-5 w-5" />
            <span className="mt-0.5 text-[9px] font-bold tracking-wider uppercase">
              {hud.isGuarding && !hud.isParryWindow ? 'Guard' : 'Parry'}
            </span>
          </button>

          {/* SLASH (Warm Amber-Gold Primary Attack Button with 3 Sequential Combo Pips) */}
          <button
            type="button"
            onPointerDown={handleAttackDown}
            onPointerUp={handleAttackUp}
            onPointerCancel={handleAttackCancel}
            aria-label="Tap for 3-Hit Slash Combo, Hold for Heavy Cleave"
            className={`absolute right-0 bottom-0 flex h-[74px] w-[74px] cursor-pointer flex-col items-center justify-center rounded-full border-2 shadow-[0_8px_22px_rgba(0,0,0,0.8),0_0_24px_rgba(245,148,56,0.38)] transition-colors active:scale-95 ${
              isHeavyReady
                ? 'border-[#ffe48a] bg-gradient-to-b from-[#7a3f12] to-[#3b1c08] text-[#fff5cc]'
                : isChargingHeavy
                  ? 'border-[#ffab52] bg-gradient-to-b from-[#663112] to-[#2e1508] text-[#ffe8cc]'
                  : 'border-[#f0aa54] bg-gradient-to-b from-[#8c4a1b]/96 to-[#3b1c0a]/97 text-[#fff0d4]'
            }`}
          >
            {chargeRatio > 0.05 && (
              <svg className="pointer-events-none absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 74 74">
                <circle
                  cx="37"
                  cy="37"
                  r="33"
                  fill="none"
                  stroke={isHeavyReady ? '#ffe27a' : '#ff9f4a'}
                  strokeWidth="3.5"
                  strokeDasharray={chargeCircumference}
                  strokeDashoffset={chargeOffset}
                />
              </svg>
            )}
            <Swords className="h-6 w-6 text-[#ffdf99]" />
            <span className="mt-0.5 text-[10px] font-bold tracking-wider uppercase">
              {isHeavyReady ? 'Heavy' : 'Slash'}
            </span>
            {/* 3 Sequential Combo Pips */}
            <div className="mt-0.5 flex items-center gap-1">
              {[1, 2, 3].map((step) => (
                <span
                  key={step}
                  className={`h-1.5 w-1.5 rounded-full border transition-all ${
                    hud.comboStep >= step
                      ? 'border-[#fff2b8] bg-[#ffe078] shadow-[0_0_6px_rgba(255,224,120,0.95)]'
                      : 'border-[#8f5e36] bg-[#361b0b]'
                  }`}
                />
              ))}
            </div>
          </button>

          {/* SPELL SLOT (Shows Active Spell OR Magic Weapon Icon + Radial Cooldown Sweep) */}
          <div className="absolute top-[52px] right-[62px]">
            {wheelOpen && hasMultipleSpells && (
              <div className="pointer-events-none absolute top-1/2 left-1/2 z-30">
                <div className="absolute -top-[146px] -left-[148px] h-[256px] w-[190px] rounded-tl-[135px] rounded-bl-[120px] border-t-2 border-l-2 border-[#475b85]/80 bg-[#070917]/90" />
                {WHEEL_QUADRANTS.map((q) => {
                  const slotSpellId = hud.spellWheelSlots[q.slotIndex];
                  const isHovered = hoveredSlot === q.slotIndex;
                  const spell = slotSpellId ? getSpellById(slotSpellId) : null;
                  const unlocked = slotSpellId ? hud.unlockedSpells.includes(slotSpellId) : false;
                  const cd = slotSpellId ? hud.spellCooldowns[slotSpellId] ?? 0 : 0;
                  const schoolMeta = spell ? MAGIC_SCHOOL_META[spell.school] : null;
                  const isActive = slotSpellId === hud.activeSpell;

                  return (
                    <div
                      key={q.slotIndex}
                      style={{
                        transform: `translate3d(${q.dx - 34}px, ${q.dy - 30}px, 0)`,
                        borderColor: isHovered
                          ? '#62f0ff'
                          : isActive && schoolMeta
                            ? schoolMeta.accentHex
                            : '#303b66',
                        backgroundColor: isHovered ? '#16284a' : '#0b0e21',
                      }}
                      className="absolute flex h-[60px] w-[68px] flex-col items-center justify-center border-2 px-1 text-center shadow-lg"
                    >
                      <span className="text-[8px] font-bold tracking-widest text-[#7c8cc2]">
                        {q.label}
                      </span>
                      {spell && unlocked ? (
                        <>
                          <span className={`text-[10px] font-bold leading-tight whitespace-nowrap ${schoolMeta?.colorClass ?? 'text-white'}`}>
                            {spell.shortName}
                          </span>
                          <span className="font-mono-tabular text-[9px] text-[#9eb0dc] whitespace-nowrap">
                            {cd > 0 ? `${cd.toFixed(1)}s` : spell.rapidCast ? 'RAPID' : 'READY'}
                          </span>
                        </>
                      ) : (
                        <span className="text-[9px] text-[#535e87]">Empty</span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <button
              ref={spellBtnRef}
              type="button"
              onPointerDown={handleSpellDown}
              onPointerMove={handleSpellMove}
              onPointerUp={handleSpellUp}
              onPointerCancel={handleSpellCancel}
              aria-label="Cast Active Spell or Hold for Spell Wheel"
              style={{ borderColor: spellAccentHex }}
              className="relative flex h-[64px] w-[64px] cursor-pointer flex-col items-center justify-center rounded-full border-2 bg-gradient-to-b from-[#172033]/95 to-[#0b101c]/96 text-[#eaf1fa] shadow-[0_6px_18px_rgba(0,0,0,0.75)] active:scale-95"
            >
              {/* Radial Cooldown Sweep Overlay */}
              {cdRatio > 0 && (
                <svg className="pointer-events-none absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 64 64">
                  <circle cx="32" cy="32" r="29" fill="rgba(5,8,16,0.68)" />
                  <circle
                    cx="32"
                    cy="32"
                    r="29"
                    fill="none"
                    stroke="#ff9c54"
                    strokeWidth="3.5"
                    strokeDasharray={spellCircumference}
                    strokeDashoffset={spellCdOffset}
                  />
                </svg>
              )}

              {showMagicWeaponInSlot && magicWeaponInfo ? (
                magicWeaponInfo.icon === 'ice' ? (
                  <Snowflake className="relative z-10 h-5 w-5" style={{ color: spellAccentHex }} />
                ) : magicWeaponInfo.icon === 'mist' ? (
                  <Wand2 className="relative z-10 h-5 w-5" style={{ color: spellAccentHex }} />
                ) : magicWeaponInfo.icon === 'peace' ? (
                  <Sparkles className="relative z-10 h-5 w-5" style={{ color: spellAccentHex }} />
                ) : magicWeaponInfo.icon === 'magma' ? (
                  <Flame className="relative z-10 h-5 w-5" style={{ color: spellAccentHex }} />
                ) : (
                  <Crown className="relative z-10 h-5 w-5" style={{ color: spellAccentHex }} />
                )
              ) : activeSpellDef.school === 'elemental' ? (
                <Flame className="relative z-10 h-5 w-5" style={{ color: spellAccentHex }} />
              ) : activeSpellDef.school === 'cosmic' ? (
                <Sparkles className="relative z-10 h-5 w-5" style={{ color: spellAccentHex }} />
              ) : activeSpellDef.school === 'shadow' ? (
                <Shield className="relative z-10 h-5 w-5" style={{ color: spellAccentHex }} />
              ) : (
                <Wand2 className="relative z-10 h-5 w-5" style={{ color: spellAccentHex }} />
              )}

              <span className="relative z-10 mt-0.5 max-w-[54px] truncate text-[8.5px] font-bold tracking-wide uppercase">
                {cdRatio > 0 ? `${activeSpellCd.toFixed(1)}s` : spellSlotLabel}
              </span>
            </button>
            <div className="pointer-events-none mt-1 flex justify-center">
              <span className="rounded-[2px] border border-[#4a5970]/80 bg-[#0b111e]/92 px-1.5 py-[1px] text-[7.5px] font-semibold tracking-wider text-[#b9c8e0] uppercase">
                Spell Slot
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
