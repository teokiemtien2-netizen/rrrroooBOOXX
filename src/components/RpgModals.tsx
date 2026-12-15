import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  Droplets,
  Flame,
  Hammer,
  Heart,
  MapPin,
  Plus,
  Shield,
  Sparkles,
  Sword,
  Trophy,
  User,
  X,
  Zap,
} from 'lucide-react';
import {
  CHARACTER_CLASSES,
  CLASS_LIST,
  computePlayerStats,
  createItemFromTemplate,
  ELEMENT_LABELS,
  ETERNAL_BIOMES,
  getItemEffectiveStats,
  ITEM_TEMPLATES,
  POTION_SHOP,
  RARITY_META,
  STORY_QUESTS,
  xpRequiredForLevel,
} from '../data/rpgData';
import { BiomeId, CharacterClassId, RpgItem, RpgState } from '../types/rpg';

export type RpgModalTab = 'character' | 'skills' | 'inventory' | 'quests' | 'map';

interface RpgModalsProps {
  initialTab: RpgModalTab;
  rpg: RpgState;
  coins: number;
  isOmegaWorld: boolean;
  currentBiomeId?: BiomeId;
  onUpdateRpg: (updater: (prev: RpgState) => RpgState) => void;
  onSpendCoins: (amount: number) => boolean;
  onTeleportBiome?: (biomeId: BiomeId) => void;
  onClose: () => void;
}

export const RpgModals: React.FC<RpgModalsProps> = ({
  initialTab,
  rpg,
  coins,
  isOmegaWorld,
  currentBiomeId,
  onUpdateRpg,
  onSpendCoins,
  onTeleportBiome,
  onClose,
}) => {
  const [tab, setTab] = useState<RpgModalTab>(initialTab);
  const [forgeNotice, setForgeNotice] = useState<string | null>(null);

  const stats = computePlayerStats(rpg);
  const xpReq = xpRequiredForLevel(rpg.level);

  const handleSelectClass = (classId: CharacterClassId) => {
    onUpdateRpg((prev) => ({ ...prev, classId }));
  };

  const handleAddAttribute = (key: 'str' | 'agi' | 'int' | 'vit') => {
    onUpdateRpg((prev) => {
      if (prev.statPoints <= 0) return prev;
      return {
        ...prev,
        statPoints: prev.statPoints - 1,
        attributes: { ...prev.attributes, [key]: prev.attributes[key] + 1 },
      };
    });
  };

  const handleUpgradeSkill = (skillId: string) => {
    onUpdateRpg((prev) => {
      const rank = prev.skillRanks[skillId] ?? 1;
      if (prev.skillPoints <= 0 || rank >= 5) return prev;
      return {
        ...prev,
        skillPoints: prev.skillPoints - 1,
        skillRanks: { ...prev.skillRanks, [skillId]: rank + 1 },
      };
    });
  };

  const handleEquipItem = (item: RpgItem) => {
    onUpdateRpg((prev) => {
      const current = prev.equipped[item.slot];
      const nextInv = prev.inventory.filter((x) => x.uid !== item.uid);
      if (current) nextInv.push(current);
      return {
        ...prev,
        equipped: { ...prev.equipped, [item.slot]: item },
        inventory: nextInv,
      };
    });
  };

  const handleEnhanceItem = (item: RpgItem, isEquipped: boolean) => {
    if (item.level >= 10) return;
    const costCoins = 20 * item.level;
    const costEssence = item.level >= 3 ? Math.floor(item.level / 2) : 0;
    if (coins < costCoins || rpg.essences < costEssence) {
      setForgeNotice(`Cần ${costCoins} Xu & ${costEssence} Tinh Hoa để cường hóa!`);
      return;
    }
    if (!onSpendCoins(costCoins)) return;
    onUpdateRpg((prev) => {
      const upgraded = { ...item, level: item.level + 1 };
      if (isEquipped) {
        return {
          ...prev,
          essences: prev.essences - costEssence,
          equipped: { ...prev.equipped, [item.slot]: upgraded },
        };
      }
      return {
        ...prev,
        essences: prev.essences - costEssence,
        inventory: prev.inventory.map((x) => (x.uid === item.uid ? upgraded : x)),
      };
    });
    setForgeNotice(`Đã cường hóa ${item.name} lên +${item.level + 1}!`);
  };

  const handleCraft = (tplId: string) => {
    const tpl = ITEM_TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    if (coins < tpl.craftCoins || rpg.essences < tpl.craftEssence) {
      setForgeNotice(`Cần ${tpl.craftCoins} Xu & ${tpl.craftEssence} Tinh Hoa để rèn ${tpl.name}!`);
      return;
    }
    if (!onSpendCoins(tpl.craftCoins)) return;
    const created = createItemFromTemplate(tpl.id, 1);
    onUpdateRpg((prev) => ({
      ...prev,
      essences: prev.essences - tpl.craftEssence,
      inventory: [created, ...prev.inventory],
    }));
    setForgeNotice(`Rèn thành công ${tpl.name}! Hãy trang bị trong Túi Đồ.`);
  };

  const handleBuyPotion = (kind: 'hp' | 'mp') => {
    const item = POTION_SHOP[kind];
    if (coins < item.costCoins) {
      setForgeNotice(`Cần ${item.costCoins} Xu để mua ${item.name}!`);
      return;
    }
    if (!onSpendCoins(item.costCoins)) return;
    onUpdateRpg((prev) => ({
      ...prev,
      hpPotions: kind === 'hp' ? prev.hpPotions + 1 : prev.hpPotions,
      mpPotions: kind === 'mp' ? prev.mpPotions + 1 : prev.mpPotions,
    }));
    setForgeNotice(`Đã mua +1 ${item.name} (dùng phím ${item.key} khi chiến đấu)!`);
  };

  const TABS: Array<{ id: RpgModalTab; label: string; icon: React.ReactNode }> = [
    { id: 'character', label: 'Nhân Vật & 12 Class', icon: <User className="h-3.5 w-3.5" /> },
    { id: 'skills', label: 'Kỹ Năng', icon: <Zap className="h-3.5 w-3.5" /> },
    { id: 'inventory', label: 'Trang Bị & Lò Rèn', icon: <Hammer className="h-3.5 w-3.5" /> },
    { id: 'quests', label: 'Nhiệm Vụ', icon: <BookOpen className="h-3.5 w-3.5" /> },
    { id: 'map', label: 'Bản Đồ 10 Vùng', icon: <Compass className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/82 p-3 sm:p-5" onClick={onClose}>
      <div
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#111622] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0d111a] px-5 py-3.5">
          <div className="flex items-center gap-3">
            <Sparkles className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-white">
                Project Omega — Hệ Thống RPG
              </h2>
              <p className="text-xs text-slate-400 tabular-nums">
                Cấp {rpg.level} · {stats.cls.name} · Lực chiến {stats.combatPower.toLocaleString('vi-VN')} · {coins} Xu · {rpg.essences} Tinh Hoa
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
            aria-label="Đóng"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-1 border-b border-white/10 bg-[#0e131d] px-5 py-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === t.id ? 'bg-blue-600 text-white' : 'text-slate-400 hover:bg-white/6 hover:text-white'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'character' && (
            <div className="grid gap-5 lg:grid-cols-12">
              {/* Left Stats & Attributes */}
              <div className="space-y-4 lg:col-span-5">
                <div className="rounded-xl border border-white/10 bg-[#0b0e16] p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-amber-400">{rpg.activeTitle}</p>
                      <h3 className="font-display text-lg font-bold text-white">
                        {stats.cls.name} ({stats.cls.title})
                      </h3>
                      <p className="text-xs text-slate-400">{stats.cls.weaponType}</p>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <p className="text-lg font-bold text-amber-400">Lv.{rpg.level}</p>
                      <p className="text-[11px] text-slate-400">
                        {rpg.xp}/{xpReq} XP
                      </p>
                    </div>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full bg-amber-500"
                      style={{ width: `${Math.min(100, (rpg.xp / Math.max(1, xpReq)) * 100)}%` }}
                    />
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs font-mono tabular-nums">
                    <div className="rounded-lg bg-white/4 px-3 py-2">
                      <span className="text-slate-400">HP Tối đa:</span>{' '}
                      <span className="font-bold text-emerald-400">{stats.maxHp}</span>
                    </div>
                    <div className="rounded-lg bg-white/4 px-3 py-2">
                      <span className="text-slate-400">MP Tối đa:</span>{' '}
                      <span className="font-bold text-sky-400">{stats.maxMp}</span>
                    </div>
                    <div className="rounded-lg bg-white/4 px-3 py-2">
                      <span className="text-slate-400">Công Kích:</span>{' '}
                      <span className="font-bold text-rose-400">{stats.atk}</span>
                    </div>
                    <div className="rounded-lg bg-white/4 px-3 py-2">
                      <span className="text-slate-400">Phòng Thủ:</span>{' '}
                      <span className="font-bold text-amber-300">{stats.def}</span>
                    </div>
                    <div className="rounded-lg bg-white/4 px-3 py-2">
                      <span className="text-slate-400">Chí Mạng:</span>{' '}
                      <span className="font-bold text-purple-300">{Math.round(stats.critChance * 100)}%</span>
                    </div>
                    <div className="rounded-lg bg-white/4 px-3 py-2">
                      <span className="text-slate-400">Tốc Độ:</span>{' '}
                      <span className="font-bold text-cyan-300">{Math.round(stats.moveMult * 100)}%</span>
                    </div>
                  </div>
                </div>

                {/* Attributes */}
                <div className="rounded-xl border border-white/10 bg-[#0b0e16] p-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                      Điểm Thuộc Tính
                    </h4>
                    <span className="font-mono text-xs font-bold text-emerald-400 tabular-nums">
                      Còn: {rpg.statPoints} điểm
                    </span>
                  </div>
                  <div className="mt-3 space-y-2 text-xs">
                    {(
                      [
                        ['str', 'Sức Mạnh (STR)', 'Tăng sát thương vật lý & kiếm'],
                        ['agi', 'Nhanh Nhẹn (AGI)', 'Tăng tỉ lệ chí mạng & tốc chạy'],
                        ['int', 'Trí Tuệ (INT)', 'Tăng MP tối đa & sát thương kỹ năng'],
                        ['vit', 'Thể Lực (VIT)', 'Tăng HP tối đa & giáp phòng thủ'],
                      ] as const
                    ).map(([k, label, hint]) => (
                      <div key={k} className="flex items-center justify-between rounded-lg bg-white/4 px-3 py-2">
                        <div>
                          <p className="font-semibold text-white">{label}</p>
                          <p className="text-[11px] text-slate-400">{hint}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-bold text-white tabular-nums">
                            {rpg.attributes[k]}
                          </span>
                          <button
                            disabled={rpg.statPoints <= 0}
                            onClick={() => handleAddAttribute(k)}
                            className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-30"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Titles */}
                <div className="rounded-xl border border-white/10 bg-[#0b0e16] p-4">
                  <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
                    <Award className="h-3.5 w-3.5 text-amber-400" />
                    <span>Danh Hiệu Đã Mở ({rpg.unlockedTitles.length})</span>
                  </h4>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {rpg.unlockedTitles.map((tt) => (
                      <button
                        key={tt}
                        onClick={() => onUpdateRpg((p) => ({ ...p, activeTitle: tt }))}
                        className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                          rpg.activeTitle === tt
                            ? 'bg-amber-500 text-slate-950 font-semibold'
                            : 'border border-white/10 bg-white/4 text-slate-300'
                        }`}
                      >
                        {tt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right: 12 Character Classes Selector */}
              <div className="lg:col-span-7">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Chọn Lớp Nhân Vật (12 Class Chiến Đấu)
                </h4>
                <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                  {CLASS_LIST.map((c) => {
                    const active = rpg.classId === c.id;
                    const elInfo = ELEMENT_LABELS[c.element];
                    return (
                      <button
                        key={c.id}
                        onClick={() => handleSelectClass(c.id)}
                        className={`flex flex-col rounded-xl border p-3.5 text-left transition-colors ${
                          active
                            ? 'border-blue-500 bg-blue-600/18'
                            : 'border-white/10 bg-[#0b0e16] hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-bold text-white">{c.name}</span>
                          <span className="text-[11px] font-semibold" style={{ color: elInfo.color }}>
                            {elInfo.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400">{c.weaponType}</p>
                        <p className="mt-1.5 text-[11px] leading-snug text-slate-300">
                          <span className="font-semibold text-amber-300">{c.passiveName}:</span> {c.passiveDesc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'skills' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0b0e16] px-4 py-3">
                <div>
                  <h3 className="font-display text-base font-bold text-white">
                    Bảng Kỹ Năng — {stats.cls.name}
                  </h3>
                  <p className="text-xs text-slate-400">
                    Sử dụng phím Z, X, C, V, R (hoặc bấm trực tiếp thanh kỹ năng khi chiến đấu)
                  </p>
                </div>
                <span className="font-mono text-xs font-bold text-amber-400 tabular-nums">
                  Điểm kỹ năng: {rpg.skillPoints}
                </span>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                {stats.cls.skills.map((sk) => {
                  const rank = rpg.skillRanks[sk.id] ?? 1;
                  const mult = (sk.powerMult * (1 + (rank - 1) * 0.18)).toFixed(2);
                  const cd = (sk.cooldown * (1 - (rank - 1) * 0.05)).toFixed(1);
                  return (
                    <div
                      key={sk.id}
                      className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#0b0e16] p-4"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 font-mono text-xs font-bold text-white">
                              {sk.key}
                            </span>
                            <div>
                              <h4 className="font-display text-sm font-bold text-white">{sk.name}</h4>
                              <p className="text-[11px] text-slate-400">
                                Cấp {rank}/5 · Hệ {ELEMENT_LABELS[sk.element].label}
                              </p>
                            </div>
                          </div>
                          <button
                            disabled={rpg.skillPoints <= 0 || rank >= 5}
                            onClick={() => handleUpgradeSkill(sk.id)}
                            className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-30"
                          >
                            {rank >= 5 ? 'Tối đa' : 'Nâng cấp'}
                          </button>
                        </div>
                        <p className="mt-2.5 text-xs leading-relaxed text-slate-300">{sk.description}</p>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-3 border-t border-white/8 pt-2.5 font-mono text-[11px] text-slate-400 tabular-nums">
                        <span>Hệ số: {mult}x ATK</span>
                        <span>Hồi chiêu: {cd}s</span>
                        <span>MP: {sk.manaCost}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'inventory' && (
            <div className="space-y-5">
              {forgeNotice && (
                <div className="rounded-lg border border-amber-500/40 bg-amber-950/35 px-4 py-2 text-xs font-medium text-amber-200">
                  {forgeNotice}
                </div>
              )}

              {/* Equipped Slots */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Trang Bị Đang Mặc
                </h3>
                <div className="mt-2 grid gap-3 sm:grid-cols-3">
                  {(['weapon', 'armor', 'relic'] as const).map((slot) => {
                    const item = rpg.equipped[slot];
                    const slotLabel = slot === 'weapon' ? 'Vũ Khí' : slot === 'armor' ? 'Giáp Trụ' : 'Bảo Vật';
                    if (!item) {
                      return (
                        <div key={slot} className="rounded-xl border border-dashed border-white/15 bg-[#0b0e16] p-4 text-xs text-slate-500">
                          {slotLabel}: Trống
                        </div>
                      );
                    }
                    const rm = RARITY_META[item.rarity];
                    const es = getItemEffectiveStats(item);
                    return (
                      <div key={slot} className={`rounded-xl border ${rm.border} bg-[#0b0e16] p-4`}>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-[11px]" style={{ color: rm.color }}>
                              {slotLabel} · {rm.label}
                            </p>
                            <h4 className="font-display text-sm font-bold text-white">
                              {item.name} +{item.level}
                            </h4>
                          </div>
                          <button
                            disabled={item.level >= 10}
                            onClick={() => handleEnhanceItem(item, true)}
                            className="rounded-lg bg-amber-500/90 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-35"
                          >
                            {item.level >= 10 ? 'Max' : `Cường hóa (${20 * item.level} Xu)`}
                          </button>
                        </div>
                        <p className="mt-2 font-mono text-[11px] text-slate-300 tabular-nums">
                          +{es.atk} ATK · +{es.def} DEF · +{es.hp} HP · +{Math.round(es.crit * 100)}% Crit
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Inventory Bag */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Túi Đồ ({rpg.inventory.length} vật phẩm)
                </h3>
                {rpg.inventory.length === 0 ? (
                  <p className="mt-2 rounded-xl border border-white/8 bg-[#0b0e16] p-4 text-xs text-slate-400">
                    Túi đồ đang trống. Hãy tiêu diệt Boss hoặc rèn trang bị mới bên dưới!
                  </p>
                ) : (
                  <div className="mt-2 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {rpg.inventory.map((item) => {
                      const rm = RARITY_META[item.rarity];
                      const es = getItemEffectiveStats(item);
                      return (
                        <div key={item.uid} className={`flex flex-col justify-between rounded-xl border ${rm.border} bg-[#0b0e16] p-3.5`}>
                          <div>
                            <p className="text-[11px]" style={{ color: rm.color }}>{rm.label}</p>
                            <h4 className="font-display text-sm font-bold text-white">
                              {item.name} +{item.level}
                            </h4>
                            <p className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
                              +{es.atk} ATK · +{es.def} DEF · +{es.hp} HP
                            </p>
                          </div>
                          <div className="mt-3 flex gap-2">
                            <button
                              onClick={() => handleEquipItem(item)}
                              className="flex-1 rounded-lg bg-blue-600 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
                            >
                              Trang bị
                            </button>
                            <button
                              onClick={() => {
                                onUpdateRpg((prev) => ({
                                  ...prev,
                                  essences: prev.essences + 1,
                                  inventory: prev.inventory.filter((x) => x.uid !== item.uid),
                                }));
                              }}
                              className="rounded-lg border border-white/12 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-white/8"
                            >
                              Tách (+1 Tinh Hoa)
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Potion Apothecary */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Tiệm Dược Phẩm (Dùng nhanh bằng phím 6 &amp; 7 khi chiến đấu)
                </h3>
                <div className="mt-2 grid gap-3 sm:grid-cols-2">
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/35 bg-[#0b0e16] p-3.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-rose-500/20 text-rose-400">
                        <Heart className="h-5 w-5 fill-current" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-display text-sm font-bold text-white truncate">
                          {POTION_SHOP.hp.name}
                        </h4>
                        <p className="text-xs text-slate-400 font-mono tabular-nums">
                          Đang có: <span className="font-bold text-rose-300">{rpg.hpPotions}</span> bình · Phím [6]
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => handleBuyPotion('hp')}
                      className="shrink-0 rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-500 whitespace-nowrap"
                    >
                      Mua ({POTION_SHOP.hp.costCoins} Xu)
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-xl border border-sky-500/35 bg-[#0b0e16] p-3.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sky-500/20 text-sky-400">
                        <Droplets className="h-5 w-5 fill-current" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-display text-sm font-bold text-white truncate">
                          {POTION_SHOP.mp.name}
                        </h4>
                        <p className="text-xs text-slate-400 font-mono tabular-nums">
                          Đang có: <span className="font-bold text-sky-300">{rpg.mpPotions}</span> bình · Phím [7]
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => handleBuyPotion('mp')}
                      className="shrink-0 rounded-lg bg-sky-600 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-500 whitespace-nowrap"
                    >
                      Mua ({POTION_SHOP.mp.costCoins} Xu)
                    </button>
                  </div>
                </div>
              </div>

              {/* Blacksmith Forge */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Lò Rèn Thần Binh (Dùng Xu Blox & Tinh Hoa rớt từ Quái/Boss)
                </h3>
                <div className="mt-2 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {ITEM_TEMPLATES.map((tpl) => {
                    const rm = RARITY_META[tpl.rarity];
                    return (
                      <div key={tpl.id} className={`flex flex-col justify-between rounded-xl border ${rm.border} bg-[#0b0e16] p-3.5`}>
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold" style={{ color: rm.color }}>{rm.label}</span>
                            <span className="text-[11px] text-slate-400">{ELEMENT_LABELS[tpl.element].label}</span>
                          </div>
                          <h4 className="mt-0.5 font-display text-sm font-bold text-white">{tpl.name}</h4>
                          <p className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
                            +{tpl.atk} ATK · +{tpl.def} DEF · +{tpl.hp} HP · +{Math.round(tpl.crit * 100)}% Crit
                          </p>
                        </div>
                        <button
                          onClick={() => handleCraft(tpl.id)}
                          className="mt-3 flex items-center justify-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
                        >
                          <Hammer className="h-3.5 w-3.5" />
                          <span>Rèn ({tpl.craftCoins} Xu · {tpl.craftEssence} Tinh Hoa)</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'quests' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-amber-500/25 bg-[#0b0e16] p-4">
                <h3 className="font-display text-base font-bold text-amber-300">
                  Cốt Truyện Chính: Bảy Phong Ấn Vĩnh Hằng (The Seven Seals of Eternity)
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  Hoàn thành nhiệm vụ để nhận EXP thăng cấp, Xu Blox và trang bị Sử Thi / Huyền Thoại.
                </p>
              </div>
              {STORY_QUESTS.map((q) => {
                const done = rpg.completedQuests.includes(q.id);
                const active = rpg.activeQuestId === q.id;
                const prog = done ? q.targetValue : Math.min(q.targetValue, rpg.questProgress[q.id] ?? 0);
                return (
                  <div
                    key={q.id}
                    className={`rounded-xl border p-4 ${
                      done
                        ? 'border-emerald-500/35 bg-emerald-950/15'
                        : active
                        ? 'border-blue-500 bg-blue-950/20'
                        : 'border-white/10 bg-[#0b0e16]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-medium text-blue-400">{q.chapter}</p>
                        <h4 className="font-display text-base font-bold text-white">{q.title}</h4>
                        <p className="mt-1 text-xs text-slate-300">{q.description}</p>
                      </div>
                      <div className="text-right font-mono text-xs tabular-nums">
                        {done ? (
                          <span className="font-bold text-emerald-400">Đã hoàn thành</span>
                        ) : (
                          <>
                            <p className="font-bold text-white">
                              {prog} / {q.targetValue}
                            </p>
                            {!active && (
                              <button
                                onClick={() => onUpdateRpg((p) => ({ ...p, activeQuestId: q.id }))}
                                className="mt-1.5 rounded-md bg-blue-600 px-2.5 py-1 text-[11px] font-sans font-semibold text-white"
                              >
                                Theo dõi
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-amber-300 font-mono tabular-nums">
                      <span>+{q.rewardXp} EXP</span>
                      <span>+{q.rewardCoins} Xu Blox</span>
                      {q.rewardItemTemplateId && (
                        <span>
                          Thưởng: {ITEM_TEMPLATES.find((t) => t.id === q.rewardItemTemplateId)?.name}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* 10 World Boss Seal Codex */}
              <div className="mt-5 rounded-xl border border-white/10 bg-[#0b0e16] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Trophy className="h-4 w-4 text-amber-400" />
                    <h4 className="font-display text-sm font-bold text-white">
                      Bảng Phong Ấn 10 Đại Boss Vĩnh Hằng
                    </h4>
                  </div>
                  <span className="font-mono text-xs font-bold text-amber-300 tabular-nums">
                    Đã chinh phục: {rpg.defeatedBosses.length} / {ETERNAL_BIOMES.length} · Rương mở: {rpg.openedChests.length} / {ETERNAL_BIOMES.length}
                  </span>
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {ETERNAL_BIOMES.map((b) => {
                    const slain = rpg.defeatedBosses.includes(b.bossName);
                    return (
                      <div
                        key={b.id}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                          slain ? 'border-emerald-500/35 bg-emerald-950/20' : 'border-white/8 bg-white/3'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-white">{b.bossName}</p>
                          <p className="truncate text-[11px] text-slate-400">
                            {b.name} · Boss Lv.{b.bossLevel}
                          </p>
                        </div>
                        {slain ? (
                          <span className="flex shrink-0 items-center gap-1 font-semibold text-emerald-400 whitespace-nowrap">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Đã hạ
                          </span>
                        ) : (
                          <span className="shrink-0 text-[11px] text-slate-500 whitespace-nowrap">Chưa hạ</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'map' && (
            <div className="grid gap-5 lg:grid-cols-12">
              {/* Interactive Continent Map Plot */}
              <div className="rounded-xl border border-white/10 bg-[#080b12] p-4 lg:col-span-6">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-display text-sm font-bold text-white">
                    Bản Đồ Đại Lục Omega (10 Vùng Sinh Thái)
                  </h3>
                  <span className="text-[11px] text-slate-400">
                    Đã khám phá {rpg.discoveredBiomes.length}/10
                  </span>
                </div>
                <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-white/10 bg-[#0c1220]">
                  <svg viewBox="-750 -620 1500 1240" className="h-full w-full">
                    {/* Connecting Roads */}
                    {ETERNAL_BIOMES.slice(1).map((b) => (
                      <line
                        key={b.id}
                        x1={0}
                        y1={0}
                        x2={b.center[0]}
                        y2={b.center[1]}
                        stroke="#334155"
                        strokeWidth={6}
                        strokeDasharray="16 10"
                      />
                    ))}
                    {ETERNAL_BIOMES.map((b) => {
                      const here = currentBiomeId === b.id;
                      const disc = rpg.discoveredBiomes.includes(b.id);
                      const colHex = `#${b.accentColor.toString(16).padStart(6, '0')}`;
                      return (
                        <g
                          key={b.id}
                          onClick={() => isOmegaWorld && onTeleportBiome?.(b.id)}
                          className={isOmegaWorld ? 'cursor-pointer' : ''}
                        >
                          <circle
                            cx={b.center[0]}
                            cy={b.center[1]}
                            r={b.radius * 0.68}
                            fill={`#${b.groundColor.toString(16).padStart(6, '0')}`}
                            fillOpacity={disc ? 0.35 : 0.14}
                            stroke={here ? '#ffffff' : colHex}
                            strokeWidth={here ? 10 : 4}
                          />
                          <circle cx={b.center[0]} cy={b.center[1]} r={16} fill={colHex} />
                          <text
                            x={b.center[0]}
                            y={b.center[1] + 44}
                            textAnchor="middle"
                            fill="#f8fafc"
                            fontSize="28"
                            fontWeight="bold"
                          >
                            {b.name}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </div>

              {/* 10 Biome Fast-Travel List */}
              <div className="space-y-2.5 lg:col-span-6 lg:max-h-[540px] lg:overflow-y-auto pr-1">
                {ETERNAL_BIOMES.map((b) => {
                  const here = currentBiomeId === b.id;
                  const disc = rpg.discoveredBiomes.includes(b.id);
                  return (
                    <div
                      key={b.id}
                      className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 ${
                        here ? 'border-blue-500 bg-blue-950/25' : 'border-white/10 bg-[#0b0e16]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                          <span className="truncate font-display text-sm font-bold text-white">
                            {b.name}
                          </span>
                          <span className="font-mono text-[11px] text-slate-400">Lv.{b.recommendedLevel}+</span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-400 truncate">
                          {b.landmarkName} · Boss: {b.bossName} (Lv.{b.bossLevel})
                        </p>
                      </div>
                      {isOmegaWorld ? (
                        <button
                          onClick={() => {
                            onTeleportBiome?.(b.id);
                            onClose();
                          }}
                          className="shrink-0 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 whitespace-nowrap"
                        >
                          {here ? 'Đang ở đây' : 'Dịch chuyển'}
                        </button>
                      ) : (
                        <span className="shrink-0 text-[11px] text-slate-500">
                          {disc ? 'Đã mở' : 'Chưa đến'}
                        </span>
                      )}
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
