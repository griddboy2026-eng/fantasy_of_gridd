import { Hammer, Shield, ShoppingBag, Sword, Wrench, X } from 'lucide-react';
import { useState } from 'react';
import {
  GEAR_CATALOG,
  IRONBOUND_GUILD,
  IRONBOUND_TIERS,
  RARITY_META,
  SLOT_LABELS,
  WEAPON_CATEGORY_LABELS,
} from '../game/systems';
import type { BlacksmithId, HudSnapshot } from '../game/types';

interface ForgeModalProps {
  hud: HudSnapshot;
  onRepairArmor: () => void;
  onUpgradeWeapon: () => void;
  onUpgradeArmor: () => void;
  onCraftGear: (itemId: string) => void;
  onEquipGear: (itemId: string) => void;
  onBuySecretBundle: (bundle: 'ores' | 'dew' | 'void') => void;
  onClose: () => void;
}

export function ForgeModal({
  hud,
  onRepairArmor,
  onUpgradeWeapon,
  onUpgradeArmor,
  onCraftGear,
  onEquipGear,
  onBuySecretBundle,
  onClose,
}: ForgeModalProps) {
  const [smithId, setSmithId] = useState<BlacksmithId>('brannick');
  const activeSmith = IRONBOUND_GUILD.find((s) => s.id === smithId) ?? IRONBOUND_GUILD[0];
  const smithItems = GEAR_CATALOG.filter((g) => g.craftSmith === smithId);

  const repairCostText =
    hud.trustTierIndex >= 3
      ? 'Free (Tier 3+ Guardian Trust)'
      : hud.trustTierIndex >= 1
        ? '10 Moon Shards or 1 Ancient Iron (50% Discount)'
        : '20 Moon Shards or 1 Ancient Iron';

  const nextWeaponTier = IRONBOUND_TIERS[hud.weaponTier];
  const nextArmorTier = IRONBOUND_TIERS[hud.armorTier];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060711]/88 p-4">
      <div className="w-full max-w-4xl max-h-[88vh] flex flex-col border border-[#5c4330] bg-[#0c0c1b] text-[#eceefa]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-[#2b263d]">
          <div className="flex items-center gap-3">
            <Hammer className="w-5 h-5 text-[#f09a43]" />
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                Ironbound Guild — Master Forge (Tiers I–VI)
              </h2>
              <p className="text-xs text-[#c7b39e]">
                Trust Tier {hud.trustTierIndex} · {hud.trustTierName} ({hud.villagerTrust}%) ·{' '}
                <span className="font-mono-tabular text-[#7ceeff]">{hud.moonShards} Moon Shards</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-[#34385c] bg-[#14162b] hover:bg-[#1e2140] text-[#dce2f7] cursor-pointer whitespace-nowrap"
          >
            <X className="w-4 h-4" />
            <span>Leave Guild</span>
          </button>
        </div>

        {/* 4 Ironbound Blacksmith Selector */}
        <div className="flex flex-wrap items-center gap-1.5 px-6 py-3 border-b border-[#22223b] bg-[#101022]">
          {IRONBOUND_GUILD.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSmithId(s.id)}
              className={`px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                smithId === s.id
                  ? 'bg-[#362319] text-[#ffd494] border border-[#7d4f29]'
                  : 'text-[#9aa3c7] hover:text-white border border-transparent'
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>

        <div className="overflow-y-auto gridd-scroll p-6 space-y-5">
          {/* Active Smith Profile */}
          <div className="border border-[#3d312a] bg-[#15121d] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <p className="font-display text-base font-semibold text-white">
                {activeSmith.name} · <span className="text-[#f0ad62] font-normal text-sm">{activeSmith.title}</span>
              </p>
              <p className="text-xs text-[#b8bdd6] mt-1">{activeSmith.specialty}</p>
              <p className="text-xs italic text-[#d9c1a3] mt-1.5">{activeSmith.quote}</p>
            </div>
            <p className="text-[11px] font-mono-tabular text-[#8ee6ff] shrink-0">
              {activeSmith.tierRange}
            </p>
          </div>

          {/* 4-Ore Inventory Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="border border-[#26324d] bg-[#101426] p-3">
              <p className="text-[11px] text-[#7ceeff]">Moonstone</p>
              <p className="font-mono-tabular text-lg font-semibold text-white mt-0.5">{hud.ores.moonstone}</p>
            </div>
            <div className="border border-[#472b24] bg-[#1a1116] p-3">
              <p className="text-[11px] text-[#ff934a]">Ember Ore</p>
              <p className="font-mono-tabular text-lg font-semibold text-white mt-0.5">{hud.ores.ember_ore}</p>
            </div>
            <div className="border border-[#2e344d] bg-[#131624] p-3">
              <p className="text-[11px] text-[#b4c0db]">Ancient Iron</p>
              <p className="font-mono-tabular text-lg font-semibold text-white mt-0.5">{hud.ores.ancient_iron}</p>
            </div>
            <div className="border border-[#3c2754] bg-[#171026] p-3">
              <p className="text-[11px] text-[#ca8aff]">Void Crystal</p>
              <p className="font-mono-tabular text-lg font-semibold text-white mt-0.5">{hud.ores.void_crystal}</p>
            </div>
          </div>

          {/* Core Tiers I–VI Weapon / Armor Evolution & Repair */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="border border-[#262b4a] bg-[#111428] p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Sword className="w-4 h-4 text-[#7ceeff]" />
                  <span>Weapon Evolution (Tier {hud.weaponTier}/6)</span>
                </div>
                <p className="text-xs text-[#aab4d4] mt-1">
                  {nextWeaponTier ? `Next: ${nextWeaponTier.name}` : 'Tier VI Celestial Resonance Maxed'}
                </p>
                {nextWeaponTier && (
                  <p className="text-[11px] text-[#f0ad62] mt-1 font-mono-tabular">
                    Req: {nextWeaponTier.material}
                  </p>
                )}
              </div>
              <button
                type="button"
                disabled={hud.weaponTier >= 6}
                onClick={onUpgradeWeapon}
                className="w-full px-3 py-2 text-xs font-semibold bg-[#c77428] hover:bg-[#de8431] disabled:bg-[#23263d] disabled:text-[#737b9c] text-[#090812] transition-colors cursor-pointer"
              >
                {hud.weaponTier >= 6 ? 'Max Tier VI' : 'Evolve Blade'}
              </button>
            </div>

            <div className="border border-[#262b4a] bg-[#111428] p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Shield className="w-4 h-4 text-[#b88cff]" />
                  <span>Armor Evolution (Tier {hud.armorTier}/6)</span>
                </div>
                <p className="text-xs text-[#aab4d4] mt-1">
                  {nextArmorTier ? `Next: ${nextArmorTier.name}` : 'Tier VI Celestial Ward Maxed'}
                </p>
                {nextArmorTier && (
                  <p className="text-[11px] text-[#f0ad62] mt-1 font-mono-tabular">
                    Req: {nextArmorTier.material}
                  </p>
                )}
              </div>
              <button
                type="button"
                disabled={hud.armorTier >= 6}
                onClick={onUpgradeArmor}
                className="w-full px-3 py-2 text-xs font-semibold bg-[#228aa8] hover:bg-[#2aa4c7] disabled:bg-[#23263d] disabled:text-[#737b9c] text-[#050812] transition-colors cursor-pointer"
              >
                {hud.armorTier >= 6 ? 'Max Tier VI' : 'Reinforce Armor'}
              </button>
            </div>

            <div className="border border-[#262b4a] bg-[#111428] p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Wrench className="w-4 h-4 text-[#f0b462]" />
                  <span>Repair Durability ({hud.armorDurability}%)</span>
                </div>
                <p className="text-xs text-[#9ecce0] mt-1">{repairCostText}</p>
              </div>
              <button
                type="button"
                disabled={hud.armorDurability >= 100}
                onClick={onRepairArmor}
                className="w-full px-3 py-2 text-xs font-semibold border border-[#52463a] bg-[#241c1a] hover:bg-[#332722] disabled:opacity-50 text-[#f5c787] transition-colors cursor-pointer"
              >
                {hud.armorDurability >= 100 ? 'Armor Intact (100%)' : 'Restore Durability'}
              </button>
            </div>
          </div>

          {/* Active Smith's Unique Forged Gear */}
          <div className="space-y-2.5">
            <h3 className="font-display text-sm font-semibold text-[#e6e9fa]">
              {activeSmith.name}’s Signature Gear Blueprints
            </h3>
            <p className="text-[11px] text-[#9eb4d4]">
              Legendary weapons cannot be bought here — earn them through dungeons, wizard trials, and bosses beyond the Forgotten Halls.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {smithItems.map((item) => {
                const owned = hud.ownedGear.includes(item.id);
                const equipped = hud.equippedGear[item.slot] === item.id;
                const rarity = RARITY_META[item.rarity];
                const oreList = item.craftCost?.ores
                  ? Object.entries(item.craftCost.ores)
                      .map(([k, v]) => `${v} ${k.replace('_', ' ')}`)
                      .join(' · ')
                  : '';

                return (
                  <div
                    key={item.id}
                    className={`border ${rarity.borderClass} bg-[#101326] p-4 flex flex-col justify-between gap-2.5`}
                  >
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-display text-sm font-semibold text-white">{item.name}</span>
                        <span className={`text-[11px] font-semibold ${rarity.textClass}`}>
                          {rarity.label} · T{item.tier}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#9aa4c7] mt-0.5">
                        {SLOT_LABELS[item.slot]}
                        {item.category ? ` · ${WEAPON_CATEGORY_LABELS[item.category]}` : ''}
                      </p>
                      {item.uniqueAbility && (
                        <p className="text-xs text-[#cfe3f7] mt-1.5 leading-snug">{item.uniqueAbility}</p>
                      )}
                      {!owned && item.craftCost && (
                        <p className="text-[11px] font-mono-tabular text-[#f0ad62] mt-1.5">
                          Cost: {item.craftCost.shards} Shards{oreList ? ` · ${oreList}` : ''}
                          {item.craftCost.minTrustTier ? ` · Trust Tier ${item.craftCost.minTrustTier}+` : ''}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={equipped}
                      onClick={() => (owned ? onEquipGear(item.id) : onCraftGear(item.id))}
                      className={`px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        equipped
                          ? 'bg-[#1a223d] text-[#7ceeff] cursor-default'
                          : owned
                            ? 'bg-[#1f425c] hover:bg-[#29587a] text-white'
                            : 'bg-[#c77428] hover:bg-[#de8431] text-[#090812]'
                      }`}
                    >
                      {equipped ? 'Equipped' : owned ? 'Equip Item' : 'Forge & Equip'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Secret Trust Guild Shop (Unlocked at Trust Tier 2+) */}
          <div className="border border-[#2f355c] bg-[#101329] p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <ShoppingBag className="w-4 h-4 text-[#7ceeff]" />
                <span>Secret Ironbound Supply Vault</span>
              </div>
              <span className="text-xs text-[#9aa4c7]">
                {hud.trustTierIndex >= 2
                  ? 'Unlocked (Trust Tier 2+ Trusted)'
                  : 'Locked — Reach 40% Village Trust'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                disabled={hud.trustTierIndex < 2}
                onClick={() => onBuySecretBundle('dew')}
                className="px-3 py-2 text-xs font-medium border border-[#2c4f63] bg-[#0e202b] hover:bg-[#153142] disabled:opacity-45 text-[#9eeeff] cursor-pointer"
              >
                +3 Pale Dew · 35 Shards
              </button>
              <button
                type="button"
                disabled={hud.trustTierIndex < 2}
                onClick={() => onBuySecretBundle('ores')}
                className="px-3 py-2 text-xs font-medium border border-[#614228] bg-[#211710] hover:bg-[#302216] disabled:opacity-45 text-[#ffd28e] cursor-pointer"
              >
                Ore Crate (+2 Each) · 60 Shards
              </button>
              <button
                type="button"
                disabled={hud.trustTierIndex < 2}
                onClick={() => onBuySecretBundle('void')}
                className="px-3 py-2 text-xs font-medium border border-[#4e3170] bg-[#1b122b] hover:bg-[#281a40] disabled:opacity-45 text-[#d7b5ff] cursor-pointer"
              >
                +2 Void Crystals · 85 Shards
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
