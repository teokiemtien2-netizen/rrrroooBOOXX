import { AvatarConfig, EngineSettings } from './roblox';

export type CharacterClassId =
  | 'swordmaster'
  | 'dragon_knight'
  | 'shadow_assassin'
  | 'arcane_mage'
  | 'storm_samurai'
  | 'divine_paladin'
  | 'demon_hunter'
  | 'spirit_archer'
  | 'blood_reaper'
  | 'elemental_summoner'
  | 'void_warrior'
  | 'celestial_guardian';

export type ElementType = 'physical' | 'fire' | 'ice' | 'lightning' | 'wind' | 'shadow' | 'holy' | 'void';

export type ItemRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';
export type EquipSlot = 'weapon' | 'armor' | 'relic';

export interface RpgSkillDef {
  id: string;
  key: 'Z' | 'X' | 'C' | 'V' | 'R';
  name: string;
  description: string;
  cooldown: number;
  manaCost: number;
  powerMult: number;
  range: number;
  radius: number;
  element: ElementType;
  kind: 'cleave' | 'dash_strike' | 'projectile' | 'nova' | 'heal_shield' | 'ultimate';
  statusEffect?: 'burn' | 'freeze' | 'stun' | 'bleed';
  color: number;
}

export interface CharacterClassDef {
  id: CharacterClassId;
  name: string;
  title: string;
  weaponType: string;
  element: ElementType;
  accentColor: string;
  passiveName: string;
  passiveDesc: string;
  baseStats: {
    hp: number;
    mp: number;
    atk: number;
    def: number;
    spd: number;
    crit: number;
  };
  skills: RpgSkillDef[];
}

export type BiomeId =
  | 'kingdom_of_dawn'
  | 'emerald_forest'
  | 'dragonfall_mountains'
  | 'frozen_eternity'
  | 'crimson_desert'
  | 'abyssal_ocean'
  | 'celestial_islands'
  | 'volcanic_dominion'
  | 'shadow_empire'
  | 'eternal_capital';

export interface BiomeDef {
  id: BiomeId;
  name: string;
  subtitle: string;
  recommendedLevel: number;
  center: [number, number]; // [x, z]
  radius: number;
  baseY: number;
  groundColor: number;
  accentColor: number;
  skyTop: number;
  skyHorizon: number;
  fogColor: number;
  weather: 'clear' | 'leaves' | 'snow' | 'sand' | 'embers' | 'shadow_motes' | 'holy_motes' | 'rain';
  landmarkName: string;
  npcName: string;
  npcRole: string;
  npcDialogue: string;
  bossName: string;
  bossSpecies: 'dragon' | 'golem' | 'spider' | 'demon' | 'mech' | 'wolf' | 'slime' | 'zombie';
  bossLevel: number;
  lore: string;
}

export interface RpgItem {
  uid: string;
  templateId: string;
  name: string;
  slot: EquipSlot;
  rarity: ItemRarity;
  level: number;
  atkBonus: number;
  defBonus: number;
  hpBonus: number;
  critBonus: number;
  element: ElementType;
}

export interface QuestDef {
  id: string;
  category: 'main' | 'side' | 'boss' | 'daily';
  title: string;
  chapter: string;
  description: string;
  biomeId: BiomeId;
  targetType: 'kill_any' | 'kill_boss' | 'visit_biome' | 'collect_coins' | 'combo_hits';
  targetValue: number;
  targetBossName?: string;
  rewardXp: number;
  rewardCoins: number;
  rewardItemTemplateId?: string;
}

export interface RpgState {
  classId: CharacterClassId;
  level: number;
  xp: number;
  statPoints: number;
  skillPoints: number;
  attributes: {
    str: number;
    agi: number;
    int: number;
    vit: number;
  };
  skillRanks: Record<string, number>;
  equipped: {
    weapon: RpgItem | null;
    armor: RpgItem | null;
    relic: RpgItem | null;
  };
  inventory: RpgItem[];
  essences: number;
  discoveredBiomes: BiomeId[];
  activeQuestId: string;
  questProgress: Record<string, number>;
  completedQuests: string[];
  totalBossesDefeated: number;
  totalKills: number;
  hpPotions: number;
  mpPotions: number;
  defeatedBosses: string[];
  openedChests: string[];
  unlockedTitles: string[];
  activeTitle: string;
}

export interface OmegaSaveData {
  favorites: string[];
  recentIds: string[];
  bestTimes: Record<string, number>;
  totalCoins: number;
  avatar: AvatarConfig;
  settings: EngineSettings;
  rpg: RpgState;
}
