import type { RpgState } from './rpg';

export enum PartRole {
  Normal = 0,
  Spawn = 1,
  Win = 2,
  Checkpoint = 3,
  Killbrick = 4,
  Pad = 5,
  Collectible = 6,
  Climbable = 7,
}

export type CompactPart = [
  number, number, number,
  number, number, number,
  number, number, number, number,
  number, number, number, number, number
];

export type GameGenre =
  | 'Obby & Parkour'
  | 'Chiến đấu & FPS'
  | 'Tycoon & Mô phỏng'
  | 'Nhập vai & Phiêu lưu'
  | 'Sinh tồn & Kinh dị'
  | 'Minigame & Đua xe'
  | 'Thế giới & Showcase';

export interface GameCatalogEntry {
  id: string;
  title: string;
  fileName: string;
  genre: GameGenre;
  format: 'Binary' | 'XML';
  fileSize: number;
  totalInstances: number;
  totalParts: number;
  renderedParts: number;
  scriptCount: number;
  hasTerrain: boolean;
  mechanics: {
    hasCheckpoints: boolean;
    hasKillbricks: boolean;
    hasFinish: boolean;
    hasSeats: boolean;
  };
  palette: string[];
  previewBlocks: [number, number, number, number, number][];
}

export interface GameCatalogPayload {
  repo: string;
  totalGames: number;
  extractedAt: string;
  games: GameCatalogEntry[];
}

// [x, y, z, name, skinHex, shirtHex, pantsHex, kind(0=fighter,1=zombie,2=boss,3=npc), maxHp]
export type CompactNpc = [number, number, number, string, number, number, number, number, number];

export interface RbxExplorerNode {
  id: string;
  name: string;
  className: string;
  properties: Record<string, string | number | boolean>;
  source?: string;
  position?: [number, number, number];
  size?: [number, number, number];
  children: RbxExplorerNode[];
}

export interface BtrSettings {
  compactCatalog: boolean;
  sourceWrapping: boolean;
  sourceTabWidth: 2 | 4;
  showExplorerStats: boolean;
}

export interface GameSceneData {
  id: string;
  title: string;
  fileName: string;
  genre: GameGenre;
  format: 'Binary' | 'XML';
  fileSize: number;
  totalInstances: number;
  totalParts: number;
  renderedParts: number;
  scriptCount: number;
  hasTerrain: boolean;
  spawns: [number, number, number][];
  lighting: {
    clockTime: number;
    brightness: number;
    fogEnd: number;
    fogColor?: number;
  };
  bounds: [number, number, number, number, number, number];
  parts: CompactPart[];
  npcs?: CompactNpc[];
  explorerTree?: RbxExplorerNode[];
}

export type HairStyle = 'none' | 'short' | 'swoop' | 'spiky' | 'curly' | 'bob' | 'pony' | 'buns';
export type HatStyle = 'none' | 'cap' | 'beanie' | 'band';
export type BadgeStyle = 'none' | 'star' | 'bolt' | 'heart';
export type FaceExpression = 'smile' | 'happy' | 'grin' | 'focus' | 'yell' | 'shock' | 'blink';
export type AvatarBundle = 'none' | 'korblox' | 'dominus' | 'valkyrie' | 'samurai' | 'demon' | 'cyber';
export type WingsStyle = 'none' | 'angel' | 'demon' | 'mech' | 'dragon';

export interface AvatarConfig {
  displayName: string;
  skinColor: string;
  shirtColor: string;
  stripeColor: string;
  pantsColor: string;
  shoeColor: string;
  hoodie: boolean;
  hairStyle: HairStyle;
  hairColor: string;
  hatStyle: HatStyle;
  hatColor: string;
  glassesColor: string;
  packColor: string;
  badgeStyle: BadgeStyle;
  badgeColor: string;
  defaultFace: FaceExpression;
  bundle?: AvatarBundle;
  wingsStyle?: WingsStyle;
  capeColor?: string;
  auraColor?: string;
  korbloxLeg?: boolean;
  bodyStyle?: 'heroic' | 'classic';
}

export type GraphicsQuality = 'ultra_fps' | 'balanced' | 'high';
export type FpsLimit = 60 | 120 | 144 | 240 | 0; // 0 = Unlimited

export interface EngineSettings {
  fpsLimit: FpsLimit;
  graphics: GraphicsQuality;
  fov: number;
  sensitivity: number;
  showFps: boolean;
  shiftLockEnabled: boolean;
  vsyncUnlocked?: boolean;
  dayNightCycle?: boolean;
}

export interface PlayerProgress {
  favorites: string[];
  recentIds: string[];
  bestTimes: Record<string, number>;
  totalCoins: number;
  avatar: AvatarConfig;
  settings: EngineSettings;
  btrSettings?: BtrSettings;
  rpg?: RpgState;
}
