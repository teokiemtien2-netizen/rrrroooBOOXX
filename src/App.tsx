import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Coins,
  Compass,
  FolderOpen,
  Play,
  Search,
  Shuffle,
  SlidersHorizontal,
  Sword,
  UserCheck,
} from 'lucide-react';
import {
  AvatarConfig,
  BtrSettings,
  EngineSettings,
  GameCatalogEntry,
  GameCatalogPayload,
  GameGenre,
  GameSceneData,
  PlayerProgress,
} from './types/roblox';
import { RpgState } from './types/rpg';
import { GameCard } from './components/GameCard';
import { GameDetailModal } from './components/GameDetailModal';
import { AvatarStudioModal } from './components/AvatarStudioModal';
import { RpgModals, RpgModalTab } from './components/RpgModals';
import { BtrExplorerModal } from './components/BtrExplorerModal';
import { BtrSettingsModal } from './components/BtrSettingsModal';
import { RobloxViewport } from './engine/RobloxViewport';
import { parseRbxlBuffer } from './engine/rbxlParser';
import { DEFAULT_AVATAR, DEFAULT_BTR_SETTINGS, DEFAULT_SETTINGS } from './engine/avatarPresets';
import { CHARACTER_CLASSES, DEFAULT_RPG_STATE } from './data/rpgData';
import { buildOmegaEternalWorldScene } from './engine/openWorld';

const STORAGE_KEY = 'bloxarchive_progress_v1';

const DEFAULT_PROGRESS: PlayerProgress = {
  favorites: [],
  recentIds: [],
  bestTimes: {},
  totalCoins: 0,
  avatar: DEFAULT_AVATAR,
  settings: DEFAULT_SETTINGS,
  btrSettings: DEFAULT_BTR_SETTINGS,
  rpg: DEFAULT_RPG_STATE,
};

function loadProgress(): PlayerProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    const rpgParsed = parsed.rpg;
    return {
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
      recentIds: Array.isArray(parsed.recentIds) ? parsed.recentIds : [],
      bestTimes: parsed.bestTimes && typeof parsed.bestTimes === 'object' ? parsed.bestTimes : {},
      totalCoins: typeof parsed.totalCoins === 'number' ? parsed.totalCoins : 0,
      avatar:
        parsed.avatar && typeof parsed.avatar === 'object'
          ? parsed.avatar.displayName === 'BloxHero' && parsed.avatar.bundle === undefined
            ? DEFAULT_AVATAR
            : { ...DEFAULT_AVATAR, ...parsed.avatar }
          : DEFAULT_AVATAR,
      settings:
        parsed.settings && typeof parsed.settings === 'object'
          ? { ...DEFAULT_SETTINGS, ...parsed.settings }
          : DEFAULT_SETTINGS,
      btrSettings:
        parsed.btrSettings && typeof parsed.btrSettings === 'object'
          ? { ...DEFAULT_BTR_SETTINGS, ...parsed.btrSettings }
          : DEFAULT_BTR_SETTINGS,
      rpg:
        rpgParsed && typeof rpgParsed === 'object'
          ? {
              ...DEFAULT_RPG_STATE,
              ...rpgParsed,
              attributes: { ...DEFAULT_RPG_STATE.attributes, ...(rpgParsed.attributes || {}) },
              equipped: { ...DEFAULT_RPG_STATE.equipped, ...(rpgParsed.equipped || {}) },
              hpPotions: typeof rpgParsed.hpPotions === 'number' ? rpgParsed.hpPotions : DEFAULT_RPG_STATE.hpPotions,
              mpPotions: typeof rpgParsed.mpPotions === 'number' ? rpgParsed.mpPotions : DEFAULT_RPG_STATE.mpPotions,
              defeatedBosses: Array.isArray(rpgParsed.defeatedBosses) ? rpgParsed.defeatedBosses : [],
              openedChests: Array.isArray(rpgParsed.openedChests) ? rpgParsed.openedChests : [],
            }
          : DEFAULT_RPG_STATE,
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

const GENRES: Array<'Tất cả' | 'Đã lưu' | GameGenre> = [
  'Tất cả',
  'Đã lưu',
  'Obby & Parkour',
  'Chiến đấu & FPS',
  'Tycoon & Mô phỏng',
  'Nhập vai & Phiêu lưu',
  'Sinh tồn & Kinh dị',
  'Minigame & Đua xe',
  'Thế giới & Showcase',
];

const FEATURED_PICKS = [
  {
    id: 'tower-of-hell',
    title: 'Tower of Hell',
    subtitle: 'Leo tháp vượt chướng ngại vật kinh điển với bẫy & điểm về đích.',
    genre: 'Obby & Parkour' as GameGenre,
    image: '/src/assets/images/genre_obby_tower_1797342301185.jpg',
  },
  {
    id: 'sword-fighting-tournament',
    title: 'Sword Fighting Tournament',
    subtitle: 'Đấu trường kiếm cổ điển, cầu đá và các hòn đảo chiến đấu.',
    genre: 'Chiến đấu & FPS' as GameGenre,
    image: '/src/assets/images/genre_combat_arena_1797342302236.jpg',
  },
  {
    id: 'work-at-a-pizza-place',
    title: 'Work at a Pizza Place',
    subtitle: 'Thị trấn ven biển và tiệm bánh Pizza đầy đủ nội thất 3D.',
    genre: 'Tycoon & Mô phỏng' as GameGenre,
    image: '/src/assets/images/genre_tycoon_town_1797342303292.jpg',
  },
];

type SortOption = 'parts' | 'alpha' | 'size' | 'scripts';

export default function App() {
  const [catalog, setCatalog] = useState<GameCatalogEntry[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [activeScene, setActiveScene] = useState<GameSceneData | null>(null);
  const [loadingSceneTitle, setLoadingSceneTitle] = useState<string | null>(null);
  const [sceneError, setSceneError] = useState<string | null>(null);
  const [inspectedGame, setInspectedGame] = useState<GameCatalogEntry | null>(null);
  const [exploredScene, setExploredScene] = useState<GameSceneData | null>(null);
  const [btrSettingsOpen, setBtrSettingsOpen] = useState(false);
  const [avatarStudioOpen, setAvatarStudioOpen] = useState(false);
  const [homeRpgTab, setHomeRpgTab] = useState<RpgModalTab | null>(null);

  const [search, setSearch] = useState('');
  const [selectedGenre, setSelectedGenre] = useState<'Tất cả' | 'Đã lưu' | GameGenre>('Tất cả');
  const [sortBy, setSortBy] = useState<SortOption>('parts');
  const [page, setPage] = useState(1);
  const [showAll, setShowAll] = useState(false);

  const [progress, setProgress] = useState<PlayerProgress>(loadProgress);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const catalogRef = useRef<HTMLElement | null>(null);
  const featuredRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // Ignore quota errors
    }
  }, [progress]);

  const fetchCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    setCatalogError(null);
    try {
      const res = await fetch('/catalog.json');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as GameCatalogPayload;
      setCatalog(data.games || []);
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : 'Không thể tải danh sách game.');
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    fetchCatalog();
  }, [fetchCatalog]);

  const launchGameById = useCallback(async (id: string, titleHint?: string) => {
    setInspectedGame(null);
    setSceneError(null);
    setLoadingSceneTitle(titleHint || id);
    try {
      const res = await fetch(`/games-data/${encodeURIComponent(id)}.json`);
      if (!res.ok) throw new Error(`Không nạp được dữ liệu 3D (${res.status})`);
      const sceneData = (await res.json()) as GameSceneData;
      setProgress((prev) => ({
        ...prev,
        recentIds: [id, ...prev.recentIds.filter((x) => x !== id)].slice(0, 12),
      }));
      setActiveScene(sceneData);
    } catch (err) {
      setSceneError(err instanceof Error ? err.message : 'Lỗi tải bản đồ 3D.');
    } finally {
      setLoadingSceneTitle(null);
    }
  }, []);

  const handlePlayEntry = useCallback(
    (entry: GameCatalogEntry) => {
      launchGameById(entry.id, entry.title);
    },
    [launchGameById]
  );

  const handlePlayRandom = useCallback(() => {
    if (catalog.length === 0) return;
    const playable = catalog.filter((g) => g.renderedParts >= 20);
    const pool = playable.length > 0 ? playable : catalog;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    handlePlayEntry(pick);
  }, [catalog, handlePlayEntry]);

  const handleToggleFavorite = useCallback((id: string) => {
    setProgress((prev) => {
      const exists = prev.favorites.includes(id);
      return {
        ...prev,
        favorites: exists ? prev.favorites.filter((f) => f !== id) : [id, ...prev.favorites],
      };
    });
  }, []);

  const handleCoinCollected = useCallback((delta: number) => {
    setProgress((prev) => ({ ...prev, totalCoins: prev.totalCoins + delta }));
  }, []);

  const handleGameCompleted = useCallback((gameId: string, timeSec: number) => {
    setProgress((prev) => {
      const prevBest = prev.bestTimes[gameId];
      const nextBest = prevBest === undefined ? timeSec : Math.min(prevBest, timeSec);
      return {
        ...prev,
        bestTimes: { ...prev.bestTimes, [gameId]: nextBest },
      };
    });
  }, []);

  const handleSaveAvatar = useCallback((avatar: AvatarConfig) => {
    setProgress((prev) => ({ ...prev, avatar }));
  }, []);

  const handleUpdateSettings = useCallback((settings: EngineSettings) => {
    setProgress((prev) => ({ ...prev, settings }));
  }, []);

  const handleUpdateBtrSettings = useCallback((btrSettings: BtrSettings) => {
    setProgress((prev) => ({ ...prev, btrSettings }));
  }, []);

  const handleOpenExplorer = useCallback(async (entry: GameCatalogEntry) => {
    setInspectedGame(null);
    setSceneError(null);
    setLoadingSceneTitle(`Explorer: ${entry.title}`);
    try {
      const res = await fetch(`/games-data/${encodeURIComponent(entry.id)}.json`);
      if (!res.ok) throw new Error(`Không đọc được dữ liệu Explorer (${res.status})`);
      const sceneData = (await res.json()) as GameSceneData;
      setExploredScene(sceneData);
    } catch (err) {
      setSceneError(err instanceof Error ? err.message : 'Lỗi tải cấu trúc bản đồ.');
    } finally {
      setLoadingSceneTitle(null);
    }
  }, []);

  const handleUpdateRpg = useCallback((updater: (prev: RpgState) => RpgState) => {
    setProgress((prev) => ({
      ...prev,
      rpg: updater(prev.rpg ?? DEFAULT_RPG_STATE),
    }));
  }, []);

  const handleSpendCoins = useCallback(
    (amount: number) => {
      if (progress.totalCoins < amount) return false;
      setProgress((prev) => {
        if (prev.totalCoins < amount) return prev;
        return { ...prev, totalCoins: prev.totalCoins - amount };
      });
      return true;
    },
    [progress.totalCoins]
  );

  const handleLaunchOmegaWorld = useCallback(() => {
    setInspectedGame(null);
    setSceneError(null);
    setHomeRpgTab(null);
    setActiveScene(buildOmegaEternalWorldScene());
  }, []);

  const handleLocalRbxlUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoadingSceneTitle(file.name);
    setSceneError(null);
    try {
      const buf = await file.arrayBuffer();
      const sceneData = parseRbxlBuffer(buf, file.name);
      setActiveScene(sceneData);
    } catch (err) {
      setSceneError(err instanceof Error ? err.message : 'Không thể đọc tệp .rbxl này.');
    } finally {
      setLoadingSceneTitle(null);
      e.target.value = '';
    }
  };

  const genreCounts = useMemo(() => {
    const map: Record<string, number> = {
      'Tất cả': catalog.length,
      'Đã lưu': progress.favorites.length,
    };
    for (const g of catalog) {
      map[g.genre] = (map[g.genre] || 0) + 1;
    }
    return map;
  }, [catalog, progress.favorites.length]);

  const filteredGames = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = catalog.filter((g) => {
      if (selectedGenre === 'Đã lưu') {
        if (!progress.favorites.includes(g.id)) return false;
      } else if (selectedGenre !== 'Tất cả' && g.genre !== selectedGenre) {
        return false;
      }
      if (q && !g.title.toLowerCase().includes(q) && !g.genre.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    list = [...list].sort((a, b) => {
      if (sortBy === 'alpha') return a.title.localeCompare(b.title);
      if (sortBy === 'size') return b.fileSize - a.fileSize;
      if (sortBy === 'scripts') return b.scriptCount - a.scriptCount;
      return b.totalParts - a.totalParts;
    });
    return list;
  }, [catalog, progress.favorites, search, selectedGenre, sortBy]);

  useEffect(() => {
    setPage(1);
  }, [search, selectedGenre, sortBy, showAll]);

  const PAGE_SIZE = 36;
  const totalPages = Math.max(1, Math.ceil(filteredGames.length / PAGE_SIZE));
  const visibleGames = showAll
    ? filteredGames
    : filteredGames.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const recentGames = useMemo(() => {
    if (progress.recentIds.length === 0 || catalog.length === 0) return [];
    const byId = new Map(catalog.map((g) => [g.id, g]));
    return progress.recentIds.map((id) => byId.get(id)).filter((x): x is GameCatalogEntry => Boolean(x));
  }, [catalog, progress.recentIds]);

  const formatStats = useMemo(() => {
    let bin = 0;
    let xml = 0;
    for (const g of catalog) {
      if (g.format === 'Binary') bin++;
      else xml++;
    }
    return { bin, xml };
  }, [catalog]);

  const currentRpg = progress.rpg ?? DEFAULT_RPG_STATE;
  const currentBtr = progress.btrSettings ?? DEFAULT_BTR_SETTINGS;
  const activeHeroClass = CHARACTER_CLASSES[currentRpg.classId] || CHARACTER_CLASSES.swordmaster;

  if (activeScene) {
    return (
      <>
        <RobloxViewport
          game={activeScene}
          avatarConfig={progress.avatar}
          settings={progress.settings}
          btrSettings={currentBtr}
          rpgState={currentRpg}
          totalCoins={progress.totalCoins}
          onUpdateSettings={handleUpdateSettings}
          onUpdateBtrSettings={handleUpdateBtrSettings}
          onUpdateRpg={handleUpdateRpg}
          onSpendCoins={handleSpendCoins}
          onOpenAvatarStudio={() => setAvatarStudioOpen(true)}
          onExit={() => setActiveScene(null)}
          onCoinCollected={handleCoinCollected}
          onGameCompleted={handleGameCompleted}
        />
        {avatarStudioOpen && (
          <AvatarStudioModal
            initialConfig={progress.avatar}
            initialClassId={currentRpg.classId}
            onSave={handleSaveAvatar}
            onClose={() => setAvatarStudioOpen(false)}
          />
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0E14] text-slate-100">
      <input
        ref={fileInputRef}
        type="file"
        accept=".rbxl,.rbxlx"
        onChange={handleLocalRbxlUpload}
        className="hidden"
      />

      {/* Top Bar Contract: Zone 1 (Wordmark) — Zone 2 (5 single-line links) — Zone 3 (1 primary CTA) */}
      <header className="sticky top-0 z-30 border-b border-white/8 bg-[#0B0E14]/95">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-8 px-6 py-4">
          <a
            href="#top"
            className="font-display text-xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            BloxArchive
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-400">
            <button
              onClick={handleLaunchOmegaWorld}
              className="text-amber-300 transition-colors hover:text-amber-200 whitespace-nowrap shrink-0"
            >
              Đại Lục Omega
            </button>
            <button
              onClick={() => {
                setSelectedGenre('Tất cả');
                catalogRef.current?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="transition-colors hover:text-white whitespace-nowrap shrink-0"
            >
              Kho Game
            </button>
            <button
              onClick={() => setHomeRpgTab('character')}
              className="transition-colors hover:text-white whitespace-nowrap shrink-0"
            >
              Hệ Phái RPG
            </button>
            <button
              onClick={() => setAvatarStudioOpen(true)}
              className="transition-colors hover:text-white whitespace-nowrap shrink-0"
            >
              Nhân vật 3D
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="transition-colors hover:text-white whitespace-nowrap shrink-0"
            >
              Mở file .rbxl
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={handlePlayRandom}
              disabled={catalog.length === 0}
              className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-500 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Shuffle className="h-3.5 w-3.5" />
              <span>Chơi Ngẫu Nhiên</span>
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="mx-auto max-w-[1320px] px-6 pb-20">
        {/* Hero Showcase */}
        <section className="pt-8">
          <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#131822]">
            <div className="grid lg:grid-cols-12 items-stretch">
              <div className="relative z-10 flex flex-col justify-between p-8 sm:p-10 lg:col-span-6">
                <div>
                  <p className="text-xs font-semibold text-amber-400">
                    Project Omega — Legends of the Eternal World + 423 bản đồ Roblox
                  </p>
                  <h1 className="mt-3 font-display text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl [text-wrap:balance]">
                    Thế Giới Mở 10 Vùng Đất &amp; Kho 423 Game 3D
                  </h1>
                  <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
                    Chọn 1 trong 12 Hệ Phái chiến đấu (Lv.{currentRpg.level} {activeHeroClass.name}), chinh phục 10 Boss Khổng Lồ trên Đại Lục Vĩnh Hằng hoặc nhảy thẳng vào toàn bộ 423 game .rbxl với kỹ năng RPG, Parry &amp; FPS cực mượt.
                  </p>
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <button
                    onClick={handleLaunchOmegaWorld}
                    className="flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap"
                  >
                    <Compass className="h-4 w-4" />
                    <span>Vào Đại Lục Omega (10 Vùng Đất)</span>
                  </button>
                  <button
                    onClick={() => launchGameById('tower-of-hell', 'Tower of Hell')}
                    className="flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-500 whitespace-nowrap"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>Vào Tower of Hell</span>
                  </button>
                  <button
                    onClick={() => setHomeRpgTab('character')}
                    className="flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-white/10 whitespace-nowrap"
                  >
                    <Sword className="h-4 w-4 text-sky-400" />
                    <span>12 Hệ Phái &amp; Lò Rèn</span>
                  </button>
                  <button
                    onClick={() => setAvatarStudioOpen(true)}
                    className="flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-white/10 whitespace-nowrap"
                  >
                    <UserCheck className="h-4 w-4 text-blue-400" />
                    <span>Nhân vật R15</span>
                  </button>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-2 rounded-lg border border-white/10 px-4 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:bg-white/8 md:hidden whitespace-nowrap"
                  >
                    <FolderOpen className="h-4 w-4" />
                    <span>Mở .rbxl</span>
                  </button>
                </div>
              </div>

              <div className="relative min-h-[260px] lg:col-span-6">
                <img
                  src="/src/assets/images/hero_block_world_1797342301421.jpg"
                  alt="Thế giới khối 3D Roblox"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#131822] via-[#131822]/40 to-transparent lg:block hidden" />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#131822] via-transparent to-transparent lg:hidden" />
              </div>
            </div>
          </div>

          {/* 4-Column Quantitative Proof Strip */}
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-white/8 bg-[#131822] px-5 py-4">
              <p className="text-xs text-slate-400">Tổng số game đã nạp</p>
              <p className="mt-1 font-display text-2xl font-bold text-white tabular-nums">
                {catalog.length || 423}
              </p>
            </div>
            <div className="rounded-xl border border-white/8 bg-[#131822] px-5 py-4">
              <p className="text-xs text-slate-400">Định dạng Binary / XML</p>
              <p className="mt-1 font-display text-2xl font-bold text-white tabular-nums">
                {formatStats.bin || 396} / {formatStats.xml || 27}
              </p>
            </div>
            <div className="rounded-xl border border-white/8 bg-[#131822] px-5 py-4">
              <p className="text-xs text-slate-400">Xu Blox đã thu thập</p>
              <p className="mt-1 flex items-center gap-2 font-display text-2xl font-bold text-amber-400 tabular-nums">
                <Coins className="h-5 w-5" />
                <span>{progress.totalCoins}</span>
              </p>
            </div>
            <div className="rounded-xl border border-white/8 bg-[#131822] px-5 py-4">
              <p className="text-xs text-slate-400">Màn đã hoàn thành</p>
              <p className="mt-1 font-display text-2xl font-bold text-emerald-400 tabular-nums">
                {Object.keys(progress.bestTimes).length}
              </p>
            </div>
          </div>
        </section>

        {/* Recently Played Strip */}
        {recentGames.length > 0 && (
          <section className="mt-10">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white">Tiếp tục chơi gần đây</h2>
              <span className="text-xs text-slate-400 tabular-nums">{recentGames.length} game</span>
            </div>
            <div className="mt-3 flex gap-3 overflow-x-auto pb-2">
              {recentGames.map((g) => (
                <button
                  key={g.id}
                  onClick={() => handlePlayEntry(g)}
                  className="flex min-w-[220px] items-center justify-between gap-3 rounded-xl border border-white/8 bg-[#131822] px-4 py-3 text-left transition-colors hover:border-blue-500/40 shrink-0"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{g.title}</p>
                    <p className="mt-0.5 text-xs text-slate-400">{g.genre}</p>
                  </div>
                  <Play className="h-4 w-4 shrink-0 text-blue-400 fill-current" />
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Featured Curated Showcase */}
        <section ref={featuredRef} className="mt-12">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">Tựa game tiêu biểu</h2>
              <p className="mt-1 text-sm text-slate-400">
                Chọn nhanh các bản đồ nổi bật hoặc lọc theo thể loại yêu thích
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-5 md:grid-cols-3">
            {FEATURED_PICKS.map((pick) => (
              <div
                key={pick.id}
                className="group overflow-hidden rounded-xl border border-white/8 bg-[#131822] transition-colors hover:border-white/20"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-[#0D1119]">
                  <img
                    src={pick.image}
                    alt={pick.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#131822] via-[#131822]/30 to-transparent" />
                </div>
                <div className="p-5">
                  <p className="text-xs text-blue-400">{pick.genre}</p>
                  <h3 className="mt-1 font-display text-lg font-bold text-white">{pick.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{pick.subtitle}</p>
                  <div className="mt-4 flex items-center gap-2">
                    <button
                      onClick={() => launchGameById(pick.id, pick.title)}
                      className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500 whitespace-nowrap"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>Vào game</span>
                    </button>
                    <button
                      onClick={() => {
                        setSelectedGenre(pick.genre);
                        catalogRef.current?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="rounded-lg border border-white/10 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/8 whitespace-nowrap"
                    >
                      Xem cùng thể loại
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Full 423-Game Catalog Explorer */}
        <section ref={catalogRef} className="mt-14">
          <div className="flex flex-col gap-4 border-b border-white/8 pb-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">
                Toàn bộ kho 423 game từ GitHub
              </h2>
              <p className="mt-1 text-xs text-slate-400 tabular-nums">
                Đang hiển thị {filteredGames.length} / {catalog.length} tựa game
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 sm:w-72 sm:flex-none">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm tên game (vd: Pizza, Obby, FPS...)"
                  className="w-full rounded-lg border border-white/10 bg-[#131822] py-2 pr-3 pl-9 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Sắp xếp theo"
                className="rounded-lg border border-white/10 bg-[#131822] px-3 py-2 text-xs font-medium text-slate-200 focus:border-blue-500 focus:outline-none"
              >
                <option value="parts">Nhiều khối 3D nhất</option>
                <option value="alpha">Tên A – Z</option>
                <option value="size">Dung lượng lớn nhất</option>
                <option value="scripts">Nhiều Script nhất</option>
              </select>

              <button
                onClick={() => setShowAll((v) => !v)}
                className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  showAll
                    ? 'border-blue-500 bg-blue-600 text-white'
                    : 'border-white/10 bg-[#131822] text-slate-300 hover:bg-white/8'
                }`}
              >
                {showAll ? 'Phân trang (36/trang)' : `Hiện tất cả (${filteredGames.length})`}
              </button>

              <button
                onClick={() => setBtrSettingsOpen(true)}
                className="flex items-center gap-1.5 rounded-lg border border-amber-500/35 bg-[#131822] px-3 py-2 text-xs font-medium text-amber-300 transition-colors hover:bg-amber-500/15 whitespace-nowrap"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Cài đặt BTRoblox</span>
              </button>
            </div>
          </div>

          {/* Interactive Genre Filter Bar */}
          <div className="mt-4 flex flex-wrap items-center gap-1.5 rounded-xl bg-[#131822] p-1.5 border border-white/8">
            {GENRES.map((genre) => {
              const active = selectedGenre === genre;
              const count = genreCounts[genre] ?? 0;
              return (
                <button
                  key={genre}
                  onClick={() => setSelectedGenre(genre)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:bg-white/6 hover:text-white'
                  }`}
                >
                  {genre} <span className="opacity-70 tabular-nums">({count})</span>
                </button>
              );
            })}
          </div>

          {/* Error Banner */}
          {(catalogError || sceneError) && (
            <div className="mt-6 flex items-center justify-between gap-4 rounded-xl border border-rose-500/30 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
              <span>{catalogError || sceneError}</span>
              <button
                onClick={() => {
                  setSceneError(null);
                  if (catalogError) fetchCatalog();
                }}
                className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-500 whitespace-nowrap"
              >
                Thử lại
              </button>
            </div>
          )}

          {/* Grid */}
          {loadingCatalog ? (
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-64 animate-pulse rounded-xl border border-white/8 bg-[#131822]" />
              ))}
            </div>
          ) : visibleGames.length === 0 ? (
            <div className="mt-10 rounded-xl border border-white/8 bg-[#131822] p-12 text-center">
              <p className="font-display text-lg font-bold text-white">Không tìm thấy tựa game phù hợp</p>
              <p className="mt-1 text-sm text-slate-400">
                Thử xóa từ khóa tìm kiếm hoặc chọn lại mục Tất cả.
              </p>
              <button
                onClick={() => {
                  setSearch('');
                  setSelectedGenre('Tất cả');
                }}
                className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
              >
                Đặt lại bộ lọc
              </button>
            </div>
          ) : (
            <div
              className={`mt-6 grid gap-4 ${
                currentBtr.compactCatalog
                  ? 'sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5'
                  : 'sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
              }`}
            >
              {visibleGames.map((game) => (
                <GameCard
                  key={game.id}
                  game={game}
                  isFavorite={progress.favorites.includes(game.id)}
                  bestTime={progress.bestTimes[game.id]}
                  showExplorerButton={currentBtr.showExplorerStats}
                  onToggleFavorite={handleToggleFavorite}
                  onPlay={handlePlayEntry}
                  onInspect={setInspectedGame}
                  onOpenExplorer={handleOpenExplorer}
                />
              ))}
            </div>
          )}

          {/* Pagination */}
          {!showAll && totalPages > 1 && (
            <div className="mt-8 flex items-center justify-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#131822] px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/8 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Trước</span>
              </button>
              <span className="px-3 font-mono text-xs text-slate-400 tabular-nums">
                Trang {page} / {totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#131822] px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/8 disabled:opacity-40"
              >
                <span>Sau</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-white/8 bg-[#0B0E14] py-8">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-4 px-6 text-xs text-slate-500">
          <span>BloxArchive — Kho 423 game từ cybuds/Roblox-Uncopylocked-Games</span>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="text-slate-400 underline-offset-4 hover:text-white hover:underline"
          >
            Tải lên file .rbxl / .rbxlx từ máy tính
          </button>
        </div>
      </footer>

      {/* Loading 3D Scene Overlay */}
      {loadingSceneTitle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0E14]/90 p-6">
          <div className="rounded-xl border border-white/12 bg-[#131822] px-8 py-6 text-center shadow-2xl">
            <p className="font-display text-lg font-bold text-white">Đang nạp thế giới 3D...</p>
            <p className="mt-1 text-xs text-slate-400">{loadingSceneTitle}</p>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {inspectedGame && (
        <GameDetailModal
          game={inspectedGame}
          bestTime={progress.bestTimes[inspectedGame.id]}
          onClose={() => setInspectedGame(null)}
          onPlay={handlePlayEntry}
          onOpenExplorer={handleOpenExplorer}
        />
      )}

      {/* BTRoblox Explorer Modal from Catalog */}
      {exploredScene && (
        <BtrExplorerModal
          game={exploredScene}
          btrSettings={currentBtr}
          onUpdateBtrSettings={handleUpdateBtrSettings}
          onPlayGame={() => {
            const target = exploredScene;
            setExploredScene(null);
            setActiveScene(target);
          }}
          onClose={() => setExploredScene(null)}
        />
      )}

      {/* BTRoblox Settings Modal */}
      {btrSettingsOpen && (
        <BtrSettingsModal
          settings={currentBtr}
          onUpdate={handleUpdateBtrSettings}
          onClose={() => setBtrSettingsOpen(false)}
        />
      )}

      {/* R15 Avatar Studio Modal */}
      {avatarStudioOpen && (
        <AvatarStudioModal
          initialConfig={progress.avatar}
          initialClassId={currentRpg.classId}
          onSave={handleSaveAvatar}
          onClose={() => setAvatarStudioOpen(false)}
        />
      )}

      {/* RPG System Modals from Launcher */}
      {homeRpgTab && (
        <RpgModals
          initialTab={homeRpgTab}
          rpg={currentRpg}
          coins={progress.totalCoins}
          isOmegaWorld={false}
          onUpdateRpg={handleUpdateRpg}
          onSpendCoins={handleSpendCoins}
          onClose={() => setHomeRpgTab(null)}
        />
      )}
    </div>
  );
}
