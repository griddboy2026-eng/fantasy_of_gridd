import React from 'react';
import { Award, HeartPulse, Shield, Sparkles, Swords, X, Zap } from 'lucide-react';
import { getTrinketById } from '../game/systems';
import type { HudSnapshot } from '../game/types';

interface VitalsStatsModalProps {
  open: boolean;
  hud: HudSnapshot;
  onClose: () => void;
}

export const VitalsStatsModal: React.FC<VitalsStatsModalProps> = ({ open, hud, onClose }) => {
  if (!open) return null;
  const trinket = getTrinketById(hud.equippedTrinket);

  const statRows = [
    { label: 'Health (HP)', value: `${hud.hp} / ${hud.maxHp}`, color: 'text-[#ff8fa3]' },
    { label: 'Energy (EN)', value: `${hud.mana} / ${hud.maxMana}`, color: 'text-[#80f0ff]' },
    { label: 'Stamina (ST)', value: `${hud.stamina} / ${hud.maxStamina}`, color: 'text-[#8ee6ad]' },
    { label: 'Attack Power', value: `${Math.round(hud.stats.attackPower)}`, color: 'text-[#ffd099]' },
    { label: 'Damage Reduction', value: `${Math.round(hud.stats.damageReduction * 100)}%`, color: 'text-[#c6d6f2]' },
    { label: 'Crit Chance', value: `${Math.round(hud.stats.critChance * 100)}%`, color: 'text-[#fde68a]' },
    { label: 'Spell Multiplier', value: `${hud.stats.spellDamageMultiplier.toFixed(2)}x`, color: 'text-[#d8b4fe]' },
    { label: 'Heavy Multiplier', value: `${hud.stats.heavyDamageMultiplier.toFixed(2)}x`, color: 'text-[#fdba74]' },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Character Vitals and Stats"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04060f]/82 p-3 sm:p-5"
    >
      <div className="gridd-menu-card flex max-h-[86vh] w-full max-w-md flex-col rounded-[6px] border-2 border-[#7c6540]/90 text-[#e8eef8]">
        <div className="flex items-center justify-between border-b border-[#3a3328] px-4 py-3">
          <div className="flex items-center gap-2">
            <HeartPulse className="h-5 w-5 text-[#ff7d93]" />
            <div>
              <h2 className="font-display text-sm font-bold tracking-[0.08em] text-[#f5e6c4] uppercase">
                Vitals &amp; Stats
              </h2>
              <p className="text-[10px] text-[#9bb0d4]">
                {hud.regionTitle} · Act {hud.act}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Vitals"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-[4px] border border-[#495670] bg-[#141a2b] text-[#dce6f7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 overflow-y-auto p-4 gridd-scroll">
          {/* Equipped Loadout Snapshot */}
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-[4px] border border-[#4c4230] bg-[#101524] p-2.5">
              <div className="flex items-center gap-1 text-[10px] text-[#b4a07e] uppercase">
                <Swords className="h-3 w-3" />
                <span>Weapon</span>
              </div>
              <div className="mt-1 truncate text-xs font-semibold text-[#f5e8ce]">
                {hud.activeWeaponName}
              </div>
              <div className="font-mono-tabular text-[10px] text-[#8fa4cc]">
                Tier +{hud.weaponTier}
              </div>
            </div>

            <div className="rounded-[4px] border border-[#4c4230] bg-[#101524] p-2.5">
              <div className="flex items-center gap-1 text-[10px] text-[#b4a07e] uppercase">
                <Shield className="h-3 w-3" />
                <span>Armor</span>
              </div>
              <div className="mt-1 truncate text-xs font-semibold text-[#f5e8ce]">
                Durability {Math.round(hud.armorDurability)}%
              </div>
              <div className="font-mono-tabular text-[10px] text-[#8fa4cc]">
                Tier +{hud.armorTier}
              </div>
            </div>
          </div>

          {/* Core Stat Grid */}
          <div className="divide-y divide-[#1f2940] rounded-[4px] border border-[#34405c] bg-[#0b101e]">
            {statRows.map((row) => (
              <div key={row.label} className="flex items-center justify-between px-3 py-2 text-xs">
                <span className="text-[#a6b8d8]">{row.label}</span>
                <span className={`font-mono-tabular font-semibold ${row.color}`}>{row.value}</span>
              </div>
            ))}
          </div>

          {/* Economy & Standing */}
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-[4px] border border-[#2f3c59] bg-[#0c1222] p-2">
              <div className="text-[9px] text-[#90a5cc] uppercase">Moon Shards</div>
              <div className="font-mono-tabular text-sm font-bold text-[#ffd37a]">{hud.moonShards}</div>
            </div>
            <div className="rounded-[4px] border border-[#2f3c59] bg-[#0c1222] p-2">
              <div className="text-[9px] text-[#90a5cc] uppercase">Potions</div>
              <div className="font-mono-tabular text-sm font-bold text-[#7ceeff]">{hud.potions}</div>
            </div>
            <div className="rounded-[4px] border border-[#2f3c59] bg-[#0c1222] p-2">
              <div className="text-[9px] text-[#90a5cc] uppercase">Trust</div>
              <div className="font-mono-tabular text-sm font-bold text-[#a7f3d0]">{hud.villagerTrust}</div>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-[4px] border border-[#3b3428] bg-[#14110b] px-3 py-2 text-xs">
            <span className="flex items-center gap-1.5 text-[#dfc899]">
              <Sparkles className="h-3.5 w-3.5 text-[#ffd26a]" />
              <span>{trinket ? trinket.name : 'No Trinket Equipped'}</span>
            </span>
            <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] text-[#9eb4db]">
              <Award className="h-3.5 w-3.5 text-[#f2bc6d]" />
              {hud.achievements.length}
            </span>
          </div>

          <div className="flex items-start gap-2 rounded-[4px] border border-[#2c3b5c] bg-[#0c1426] px-3 py-2 text-[11px] text-[#dce7f7]">
            <Zap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7ceeff]" />
            <span>{hud.objective}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
