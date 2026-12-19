import { Shield, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import {
  GEAR_CATALOG,
  MAGIC_SCHOOL_META,
  RARITY_META,
  SLOT_LABELS,
  SPELL_GRIMOIRE,
  WEAPON_CATEGORY_LABELS,
  getGearById,
} from '../game/systems';
import type { EquipmentSlot, HudSnapshot, MagicSchool } from '../game/types';

interface EquipmentModalProps {
  hud: HudSnapshot;
  onEquipGear: (itemId: string) => void;
  onOpenForge: () => void;
  onClose: () => void;
}

const SLOTS_ORDER: EquipmentSlot[] = [
  'main_weapon',
  'secondary_weapon',
  'head',
  'chest',
  'legs',
  'gloves',
  'magical_accessory',
  'spell_focus',
];

const SCHOOLS_ORDER: MagicSchool[] = ['elemental', 'cosmic', 'shadow', 'reality'];

export function EquipmentModal({
  hud,
  onEquipGear,
  onOpenForge,
  onClose,
}: EquipmentModalProps) {
  const [tab, setTab] = useState<'gear' | 'grimoire'>('gear');

  const isSpellUnlocked = (id: string): boolean => {
    if (id === 'ember_spark') return hud.hasEmberSpark;
    if (id === 'frost_veil') return hud.hasFrostVeil;
    if (id === 'starfall') return hud.hasStarfall;
    if (id === 'gravity_thread') return hud.hasGravityThread;
    if (id === 'rift_step') return hud.hasRiftStep;
    if (id === 'reality_stitch') return hud.hasRealityStitch;
    if (id === 'shadow_veil') return hud.hasShadowVeil;
    return false;
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060711]/88 p-4">
      <div className="w-full max-w-4xl max-h-[88vh] flex flex-col border border-[#343a69] bg-[#0b0d1e] text-[#e6e9fa]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-[#222747]">
          <div className="flex items-center gap-3">
            <Shield className="w-5 h-5 text-[#62e8ff]" />
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                Wanderer Loadout &amp; Four-School Grimoire
              </h2>
              <p className="text-xs text-[#9aa4c7] font-mono-tabular">
                Atk {hud.stats.attackPower} · Max HP {hud.stats.maxHp} · Max Mana {hud.stats.maxMana} ·
                Mitigation {Math.round(hud.stats.damageReduction * 100)}% · Speed +
                {Math.round(hud.stats.moveSpeedBonus * 100)}%
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenForge();
              }}
              className="px-3 py-1.5 text-xs font-semibold border border-[#734a22] bg-[#291b10] hover:bg-[#3b2716] text-[#f5bc73] cursor-pointer whitespace-nowrap"
            >
              Ironbound Guild
            </button>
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

        {/* Tabs */}
        <div className="flex items-center gap-2 px-6 py-3 border-b border-[#1c203d] bg-[#0e1024]">
          <button
            type="button"
            onClick={() => setTab('gear')}
            className={`px-4 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
              tab === 'gear'
                ? 'bg-[#1d254d] text-[#74e8ff] border border-[#34427a]'
                : 'text-[#9aa4c9] hover:text-white border border-transparent'
            }`}
          >
            8 Equipment Slots &amp; Rarity Gear
          </button>
          <button
            type="button"
            onClick={() => setTab('grimoire')}
            className={`px-4 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
              tab === 'grimoire'
                ? 'bg-[#2c1d4f] text-[#dfbfff] border border-[#5a3b8c]'
                : 'text-[#9aa4c9] hover:text-white border border-transparent'
            }`}
          >
            4 Magic Schools &amp; 7 Spells ({hud.metMages.length}/6 Mages Met)
          </button>
        </div>

        <div className="overflow-y-auto gridd-scroll p-6 space-y-5">
          {tab === 'gear' ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {SLOTS_ORDER.map((slot) => {
                  const equippedItem = getGearById(hud.equippedGear[slot]);
                  const ownedForSlot = GEAR_CATALOG.filter(
                    (g) => g.slot === slot && hud.ownedGear.includes(g.id),
                  );
                  const rarity = equippedItem ? RARITY_META[equippedItem.rarity] : null;

                  return (
                    <div
                      key={slot}
                      className={`border ${rarity ? rarity.borderClass : 'border-[#222745]'} bg-[#101326] p-4 space-y-2`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[11px] font-medium text-[#8f99bf]">
                          {SLOT_LABELS[slot]}
                        </span>
                        {equippedItem && rarity && (
                          <span className={`text-[11px] font-semibold ${rarity.textClass}`}>
                            {rarity.label} · Tier {equippedItem.tier}
                          </span>
                        )}
                      </div>

                      {equippedItem ? (
                        <div>
                          <p className="font-display text-sm font-semibold text-white">
                            {equippedItem.name}
                            {equippedItem.category
                              ? ` (${WEAPON_CATEGORY_LABELS[equippedItem.category]})`
                              : ''}
                          </p>
                          {equippedItem.uniqueAbility && (
                            <p className="text-xs text-[#c7d9f0] mt-1 leading-snug">
                              {equippedItem.uniqueAbility}
                            </p>
                          )}
                        </div>
                      ) : (
                        <p className="text-xs text-[#6f789c] italic">
                          Empty Slot — Forge items at the Ironbound Guild
                        </p>
                      )}

                      {ownedForSlot.length > 1 && (
                        <div className="flex flex-wrap gap-1.5 pt-1.5 border-t border-[#1e2340]">
                          {ownedForSlot.map((cand) => {
                            const active = cand.id === equippedItem?.id;
                            return (
                              <button
                                key={cand.id}
                                type="button"
                                onClick={() => onEquipGear(cand.id)}
                                className={`px-2 py-1 text-[11px] font-medium cursor-pointer ${
                                  active
                                    ? 'bg-[#21335e] text-[#7ceeff]'
                                    : 'bg-[#171b36] text-[#aeb7d8] hover:text-white'
                                }`}
                              >
                                {cand.name}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="border-t border-[#202647] pt-3 text-xs text-[#98a2c7]">
                Visible 3D Evolution: Equipping <span className="text-[#ffe680]">Moonfall Greatsword</span>,{' '}
                <span className="text-[#ffe680]">Starless Crown</span>,{' '}
                <span className="text-[#ffe680]">Celestial Aegis</span>, or{' '}
                <span className="text-[#ffaa52]">Ashen King’s Armor</span> visibly transforms the Wanderer’s 3D
                model in real time.
              </div>
            </>
          ) : (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {SCHOOLS_ORDER.map((school) => {
                  const meta = MAGIC_SCHOOL_META[school];
                  const spells = SPELL_GRIMOIRE.filter((s) => s.school === school);
                  return (
                    <div key={school} className={`border ${meta.borderClass} bg-[#101326] p-4 space-y-3`}>
                      <div>
                        <h3 className={`font-display text-base font-semibold ${meta.colorClass}`}>
                          {meta.name} Magic
                        </h3>
                        <p className="text-xs text-[#9aa4c7] mt-0.5">{meta.focus}</p>
                      </div>

                      <div className="space-y-2.5 pt-2 border-t border-[#1f2442]">
                        {spells.map((sp) => {
                          const unlocked = isSpellUnlocked(sp.id);
                          return (
                            <div key={sp.id} className="space-y-0.5">
                              <div className="flex items-baseline justify-between gap-2 text-xs">
                                <span className="font-semibold text-white flex items-center gap-1.5">
                                  <Sparkles className="w-3.5 h-3.5 text-[#7ceeff]" />
                                  <span>
                                    [{sp.keyHint}] {sp.name}
                                  </span>
                                </span>
                                <span
                                  className={`font-mono-tabular text-[11px] ${
                                    unlocked ? 'text-[#7ae8b8]' : 'text-[#8791b5]'
                                  }`}
                                >
                                  {unlocked ? `Learned · ${sp.manaCost} Mana` : 'Locked'}
                                </span>
                              </div>
                              <p className="text-xs text-[#c7cfe8] leading-snug">{sp.description}</p>
                              <p className="text-[11px] text-[#8f99bf]">
                                Master: {sp.mage} · {sp.regionHint}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
