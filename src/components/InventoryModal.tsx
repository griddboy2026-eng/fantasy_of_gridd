import React, { useState } from 'react';
import { Check, Gem, Shield, Sparkles, Swords, X } from 'lucide-react';
import {
  GEAR_CATALOG,
  getGearById,
  getSpellById,
  getTrinketById,
  MAGIC_SCHOOL_META,
  RARITY_META,
  SPELL_GRIMOIRE,
  TRINKET_CATALOG,
  TRINKET_SOURCE_META,
  WEAPON_COMBAT_PROFILES,
} from '../game/systems';
import type { EquipmentSlot, HudSnapshot, SpellId } from '../game/types';

interface InventoryModalProps {
  open: boolean;
  hud: HudSnapshot;
  onClose: () => void;
  onEquipGear: (itemId: string) => void;
  onEquipTrinket: (trinketId: string | null) => void;
  onSelectSpell: (spellId: SpellId) => void;
  onSetWheelSlot: (slotIndex: 0 | 1 | 2 | 3, spellId: SpellId | null) => void;
}

type InventoryTab = 'weapons' | 'armor' | 'trinkets' | 'spells';

const WEAPON_SLOTS: EquipmentSlot[] = ['main_weapon', 'secondary_weapon'];
const ARMOR_SLOTS: EquipmentSlot[] = ['head', 'chest', 'legs', 'gloves', 'magical_accessory', 'spell_focus'];

const SLOT_NAMES: Record<EquipmentSlot, string> = {
  main_weapon: 'Main Weapon',
  secondary_weapon: 'Secondary Weapon',
  head: 'Head',
  chest: 'Chest',
  legs: 'Legs',
  gloves: 'Gloves',
  magical_accessory: 'Accessory',
  spell_focus: 'Spell Focus',
};

export const InventoryModal: React.FC<InventoryModalProps> = ({
  open,
  hud,
  onClose,
  onEquipGear,
  onEquipTrinket,
  onSelectSpell,
  onSetWheelSlot,
}) => {
  const [tab, setTab] = useState<InventoryTab>('weapons');
  const [assigningSlot, setAssigningSlot] = useState<0 | 1 | 2 | 3 | null>(null);

  if (!open) return null;

  const equippedTrinketObj = getTrinketById(hud.equippedTrinket);

  const renderGearList = (slots: EquipmentSlot[]) => {
    const ownedItems = GEAR_CATALOG.filter(
      (g) => slots.includes(g.slot) && hud.ownedGear.includes(g.id),
    );
    const equippedSummary = slots.map((slot) => ({
      slot,
      item: getGearById(hud.equippedGear[slot]),
    }));

    return (
      <div className="space-y-4">
        {/* Equipped Slots Grid */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {equippedSummary.map(({ slot, item }) => {
            const rarity = item ? RARITY_META[item.rarity] : null;
            return (
              <div
                key={slot}
                className="border border-[#2b3461] bg-[#0b0e20] p-2.5"
              >
                <div className="text-[10px] tracking-widest text-[#7c8cc2] uppercase">
                  {SLOT_NAMES[slot]}
                </div>
                <div className={`mt-1 text-xs font-bold ${rarity ? rarity.textClass : 'text-[#5b658f]'}`}>
                  {item ? item.name : 'Empty Slot'}
                </div>
                {item?.uniqueAbility && (
                  <div className="mt-0.5 text-[10px] leading-snug text-[#9cb0db]">
                    {item.uniqueAbility}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Owned Items */}
        <div>
          <div className="mb-2 text-[11px] font-bold tracking-widest text-[#9aaae0] uppercase">
            Owned Equipment ({ownedItems.length})
          </div>
          {ownedItems.length === 0 ? (
            <div className="border border-[#252d52] bg-[#0a0d1c] p-4 text-xs text-[#7c88b3]">
              Explore hidden chests, break secret walls, or visit an Ironbound Guild blacksmith to expand this gear category.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ownedItems.map((item) => {
                const isEquipped = hud.equippedGear[item.slot] === item.id;
                const rarity = RARITY_META[item.rarity];
                return (
                  <div
                    key={item.id}
                    className={`flex items-start justify-between gap-3 border p-3 ${
                      isEquipped
                        ? 'border-[#38e8ff] bg-[#0f1d38]'
                        : 'border-[#273059] bg-[#0b0e1f]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-bold ${rarity.textClass}`}>
                          {item.name}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[10px] tracking-wide text-[#7c8cc2]">
                        {SLOT_NAMES[item.slot]} · {rarity.label}
                        {item.category ? ` · ${WEAPON_COMBAT_PROFILES[item.category].label}` : ''}
                      </div>
                      {item.category && (
                        <div className="mt-0.5 text-[10px] font-semibold text-[#f2bc6d]">
                          {WEAPON_COMBAT_PROFILES[item.category].styleTag}
                        </div>
                      )}
                      <div className="mt-1 flex flex-wrap gap-x-2.5 gap-y-0.5 font-mono-tabular text-[10px] text-[#b4c3eb]">
                        {item.attack ? <span>ATK +{item.attack}</span> : null}
                        {item.maxHp ? <span>HP +{item.maxHp}</span> : null}
                        {item.maxMana ? <span>MP +{item.maxMana}</span> : null}
                        {item.damageReduction ? (
                          <span>DEF +{Math.round(item.damageReduction * 100)}%</span>
                        ) : null}
                      </div>
                      {item.uniqueAbility && (
                        <div className="mt-1 text-[10px] text-[#62f0ff]">
                          {item.uniqueAbility}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={isEquipped}
                      onClick={() => onEquipGear(item.id)}
                      className={`min-h-[38px] shrink-0 border px-3 text-[11px] font-bold tracking-wide uppercase whitespace-nowrap ${
                        isEquipped
                          ? 'border-[#2d6278] bg-[#0c2638] text-[#62f0ff]'
                          : 'border-[#5064a8] bg-[#162044] text-white active:scale-95'
                      }`}
                    >
                      {isEquipped ? 'Equipped' : 'Equip'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#04050d]/85 p-3 sm:p-6">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col border-2 border-[#394882] bg-[#090c1d] text-[#e4ebff] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#252f59] px-4 py-3">
          <div>
            <h2 className="font-display text-base font-bold tracking-wider text-[#f3e5c3] uppercase sm:text-lg">
              Wanderer Inventory
            </h2>
            <p className="text-[11px] text-[#8495c9]">
              Weapons · Armor · Trinkets · 4-Quadrant Spell Wheel
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Inventory"
            className="flex h-11 w-11 items-center justify-center border border-[#3a4678] bg-[#121733] text-[#c8d4fa] active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Compact Live Stats Strip */}
        <div className="grid grid-cols-4 gap-2 border-b border-[#20294d] bg-[#070a18] px-4 py-2 text-center font-mono-tabular text-[11px]">
          <div>
            <span className="text-[#7c8cc2]">ATK </span>
            <span className="font-bold text-[#ff9c54]">{hud.stats.attackPower}</span>
          </div>
          <div>
            <span className="text-[#7c8cc2]">HP </span>
            <span className="font-bold text-[#ff738a]">{hud.maxHp}</span>
          </div>
          <div>
            <span className="text-[#7c8cc2]">MP </span>
            <span className="font-bold text-[#62f0ff]">{hud.maxMana}</span>
          </div>
          <div>
            <span className="text-[#7c8cc2]">SHARDS </span>
            <span className="font-bold text-[#f2bc6d]">{hud.moonShards}</span>
          </div>
        </div>

        {/* 4 Clean Tabs (Zero Teleporting!) */}
        <div className="grid grid-cols-4 border-b border-[#252f59] bg-[#0c1026]">
          {(
            [
              { id: 'weapons', label: 'Weapons', icon: Swords },
              { id: 'armor', label: 'Armor', icon: Shield },
              { id: 'trinkets', label: 'Trinkets', icon: Gem },
              { id: 'spells', label: 'Spells', icon: Sparkles },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`flex min-h-[46px] items-center justify-center gap-1.5 border-b-2 px-2 text-xs font-bold tracking-wider uppercase whitespace-nowrap transition-colors ${
                  active
                    ? 'border-[#4eeeff] bg-[#131c3d] text-[#62f0ff]'
                    : 'border-transparent text-[#8594c7] hover:text-[#cbd6f7]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {tab === 'weapons' && renderGearList(WEAPON_SLOTS)}
          {tab === 'armor' && renderGearList(ARMOR_SLOTS)}

          {tab === 'trinkets' && (
            <div className="space-y-4">
              {/* Dedicated Active Trinket Slot */}
              <div className="border-2 border-[#3c5980] bg-[#0d162e] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-bold tracking-widest text-[#62f0ff] uppercase">
                      Active Trinket Slot
                    </div>
                    <div className="mt-1 text-sm font-bold text-[#f5e7c9]">
                      {equippedTrinketObj ? equippedTrinketObj.name : 'No Trinket Equipped'}
                    </div>
                    <div className="mt-0.5 text-xs text-[#a9bce6]">
                      {equippedTrinketObj
                        ? equippedTrinketObj.powerSummary
                        : 'Discover trinkets in exploration chests, settlement quests/crafts, and boss drops.'}
                    </div>
                  </div>
                  {equippedTrinketObj && (
                    <button
                      type="button"
                      onClick={() => onEquipTrinket(null)}
                      className="min-h-[40px] border border-[#5a425e] bg-[#211326] px-3 text-xs font-bold text-[#f0b4c8] uppercase active:scale-95"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              {/* 12 Trinkets Across 3 Sources */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {TRINKET_CATALOG.map((trinket) => {
                  const owned = hud.ownedTrinkets.includes(trinket.id);
                  const equipped = hud.equippedTrinket === trinket.id;
                  const srcMeta = TRINKET_SOURCE_META[trinket.source];
                  const rarity = RARITY_META[trinket.rarity];

                  return (
                    <div
                      key={trinket.id}
                      className={`flex flex-col justify-between border p-3 ${
                        equipped
                          ? 'border-[#4eeeff] bg-[#0f203b]'
                          : owned
                            ? 'border-[#2f3c6e] bg-[#0c1024]'
                            : 'border-[#1d2340] bg-[#080a17] opacity-75'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-xs font-bold ${owned ? rarity.textClass : 'text-[#6c769e]'}`}>
                            {owned ? trinket.name : 'Undiscovered Trinket'}
                          </span>
                          <span className={`text-[9px] font-bold uppercase ${srcMeta.textClass}`}>
                            {trinket.source === 'chest'
                              ? 'Chest'
                              : trinket.source === 'quest_crafted'
                                ? 'Quest/Craft'
                                : 'Boss'}
                          </span>
                        </div>
                        <div className="mt-1 text-[10px] text-[#7c8cc2]">
                          {trinket.sourceDetail}
                        </div>
                        <div className="mt-1.5 text-[11px] leading-snug text-[#c8d5f5]">
                          {owned ? trinket.powerSummary : 'Explore Gridd or defeat guardians to claim this relic.'}
                        </div>
                      </div>

                      {owned && (
                        <div className="mt-2.5 flex justify-end">
                          <button
                            type="button"
                            disabled={equipped}
                            onClick={() => onEquipTrinket(trinket.id)}
                            className={`flex min-h-[36px] items-center gap-1 border px-3 text-[11px] font-bold uppercase ${
                              equipped
                                ? 'border-[#2f6e82] bg-[#0d2838] text-[#62f0ff]'
                                : 'border-[#4e64a8] bg-[#162247] text-white active:scale-95'
                            }`}
                          >
                            {equipped && <Check className="h-3.5 w-3.5" />}
                            {equipped ? 'Equipped' : 'Equip'}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'spells' && (
            <div className="space-y-4">
              {/* 4-Quadrant Spell Wheel Customization */}
              <div className="border border-[#2e3b6e] bg-[#0c1126] p-3">
                <div className="flex items-center justify-between">
                  <div className="text-[11px] font-bold tracking-widest text-[#62f0ff] uppercase">
                    4-Quadrant Spell Wheel Slots
                  </div>
                  <div className="text-[10px] text-[#8c9cd1]">
                    Hold Spell Button in-game to switch
                  </div>
                </div>

                <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {([0, 1, 2, 3] as const).map((slotIdx) => {
                    const slottedId = hud.spellWheelSlots[slotIdx];
                    const slottedDef = slottedId ? getSpellById(slottedId) : null;
                    const isSelecting = assigningSlot === slotIdx;
                    return (
                      <button
                        key={slotIdx}
                        type="button"
                        onClick={() => setAssigningSlot(isSelecting ? null : slotIdx)}
                        className={`min-h-[60px] border p-2 text-left transition-colors ${
                          isSelecting
                            ? 'border-[#62f0ff] bg-[#13294a]'
                            : 'border-[#2b3763] bg-[#090d1e]'
                        }`}
                      >
                        <div className="text-[9px] font-bold tracking-widest text-[#7c8cc2] uppercase">
                          Quadrant {slotIdx + 1}
                        </div>
                        <div className="mt-0.5 text-xs font-bold text-[#e6eeff]">
                          {slottedDef ? slottedDef.shortName : 'Empty'}
                        </div>
                        <div className="text-[9px] text-[#8fa4db]">
                          {isSelecting ? 'Tap spell below' : 'Tap to assign'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Spell Grimoire List */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {SPELL_GRIMOIRE.map((spell) => {
                  const unlocked = hud.unlockedSpells.includes(spell.id);
                  const isActive = hud.activeSpell === spell.id;
                  const school = MAGIC_SCHOOL_META[spell.school];
                  const effectiveMana = Math.max(
                    4,
                    Math.round(spell.manaCost * hud.stats.manaCostMultiplier),
                  );
                  const effectiveCd = spell.rapidCast
                    ? 0
                    : Number((spell.cooldown * hud.stats.cooldownMultiplier).toFixed(1));

                  return (
                    <div
                      key={spell.id}
                      className={`border p-3 ${
                        isActive && unlocked
                          ? 'border-[#4eeeff] bg-[#0f1f3b]'
                          : unlocked
                            ? 'border-[#2c3866] bg-[#0b0f22]'
                            : 'border-[#1d223d] bg-[#080a16] opacity-70'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className={`text-xs font-bold ${unlocked ? school.colorClass : 'text-[#6c769e]'}`}>
                            {spell.name}
                          </div>
                          <div className="mt-0.5 font-mono-tabular text-[10px] text-[#8c9cd1]">
                            {school.name} · {effectiveMana} MP ·{' '}
                            {spell.rapidCast ? '0s Rapid-Cast' : `${effectiveCd}s CD`}
                          </div>
                        </div>
                        {unlocked && (
                          <button
                            type="button"
                            onClick={() => {
                              if (assigningSlot !== null) {
                                onSetWheelSlot(assigningSlot, spell.id);
                                setAssigningSlot(null);
                              } else {
                                onSelectSpell(spell.id);
                              }
                            }}
                            className={`min-h-[36px] shrink-0 border px-2.5 text-[10px] font-bold uppercase ${
                              assigningSlot !== null
                                ? 'border-[#62f0ff] bg-[#16365c] text-[#9bf6ff]'
                                : isActive
                                  ? 'border-[#2d6278] bg-[#0d2738] text-[#62f0ff]'
                                  : 'border-[#4a5c9e] bg-[#151f42] text-white'
                            }`}
                          >
                            {assigningSlot !== null
                              ? `Slot ${assigningSlot + 1}`
                              : isActive
                                ? 'Active'
                                : 'Select'}
                          </button>
                        )}
                      </div>
                      <p className="mt-1.5 text-[11px] leading-snug text-[#b9c7eb]">
                        {unlocked ? spell.description : `Taught by ${spell.mage} in ${spell.regionHint}.`}
                      </p>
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
};
