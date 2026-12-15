import React from 'react';
import { FolderTree, Heart, Play, Info } from 'lucide-react';
import { GameCatalogEntry } from '../types/roblox';

interface GameCardProps {
  game: GameCatalogEntry;
  isFavorite: boolean;
  bestTime?: number;
  showExplorerButton?: boolean;
  onToggleFavorite: (id: string) => void;
  onPlay: (game: GameCatalogEntry) => void;
  onInspect: (game: GameCatalogEntry) => void;
  onOpenExplorer?: (game: GameCatalogEntry) => void;
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

export const GameCard: React.FC<GameCardProps> = ({
  game,
  isFavorite,
  bestTime,
  showExplorerButton = true,
  onToggleFavorite,
  onPlay,
  onInspect,
  onOpenExplorer,
}) => {
  const c0 = game.palette[0] || '#2563eb';
  const c1 = game.palette[1] || '#1e293b';

  const mechanicsList: string[] = [];
  if (game.mechanics.hasCheckpoints) mechanicsList.push('Checkpoint');
  if (game.mechanics.hasKillbricks) mechanicsList.push('Bẫy');
  if (game.mechanics.hasFinish) mechanicsList.push('Về đích');
  if (game.mechanics.hasSeats) mechanicsList.push('Xe/Ghế');

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-white/8 bg-[#131822] transition-colors hover:border-white/20">
      {/* Procedural Architectural Map Preview */}
      <div
        onClick={() => onPlay(game)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onPlay(game);
          }
        }}
        className="relative h-36 w-full cursor-pointer overflow-hidden border-b border-white/8 bg-[#0D1119] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        <div
          className="absolute inset-0 opacity-25"
          style={{
            background: `radial-gradient(circle at 30% 25%, ${c0}, transparent 65%), radial-gradient(circle at 80% 80%, ${c1}, transparent 60%)`,
          }}
        />
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="xMidYMid slice"
          className="relative h-full w-full p-3 opacity-85 transition-transform duration-200 group-hover:scale-105"
          aria-hidden="true"
        >
          {game.previewBlocks.map(([nx, nz, nw, nh, colInt], idx) => (
            <rect
              key={idx}
              x={Math.max(2, Math.min(94, nx - nw / 2))}
              y={Math.max(2, Math.min(94, nz - nh / 2))}
              width={nw}
              height={nh}
              rx={1.5}
              fill={`#${(colInt >>> 0).toString(16).padStart(6, '0')}`}
              fillOpacity={0.82}
              stroke="#0B0E14"
              strokeWidth={0.6}
            />
          ))}
        </svg>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#0B0E14]/90 to-transparent" />
        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] text-slate-300">
          <span className="font-mono tabular-nums">{game.totalParts.toLocaleString('vi-VN')} khối</span>
          <div className="flex items-center gap-1">
            {game.palette.slice(0, 4).map((hex, i) => (
              <span
                key={i}
                className="h-2.5 w-2.5 rounded-sm border border-black/40"
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="line-clamp-1 font-display text-base font-bold text-white" title={game.title}>
            {game.title}
          </h3>
          <button
            onClick={() => onToggleFavorite(game.id)}
            aria-label={isFavorite ? 'Bỏ yêu thích' : 'Lưu vào yêu thích'}
            className="shrink-0 rounded-md p-1 text-slate-400 transition-colors hover:bg-white/8 hover:text-rose-400"
          >
            <Heart className={`h-4 w-4 ${isFavorite ? 'fill-rose-500 text-rose-500' : ''}`} />
          </button>
        </div>

        {/* Clean Unboxed Metadata */}
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
          <span>{game.genre}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{formatBytes(game.fileSize)}</span>
          <span aria-hidden="true">·</span>
          <span>{game.format}</span>
        </div>

        <div className="mt-1 text-xs text-slate-500 line-clamp-1">
          {mechanicsList.length > 0 ? mechanicsList.join(' · ') : `${game.scriptCount} scripts · Khám phá tự do`}
          {bestTime !== undefined && ` · Kỷ lục ${bestTime}s`}
        </div>

        <div className="mt-4 flex items-center gap-2 pt-1">
          <button
            onClick={() => onPlay(game)}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-500 whitespace-nowrap"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>Chơi ngay</span>
          </button>
          <button
            onClick={() => onInspect(game)}
            aria-label={`Chi tiết ${game.title}`}
            className="flex items-center justify-center rounded-lg border border-white/10 bg-white/4 px-2.5 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
          >
            <Info className="h-3.5 w-3.5" />
          </button>
          {showExplorerButton && onOpenExplorer && (
            <button
              onClick={() => onOpenExplorer(game)}
              title="BTRoblox Explorer & Source"
              aria-label={`Mở Explorer ${game.title}`}
              className="flex items-center justify-center rounded-lg border border-white/10 bg-white/4 px-2.5 py-2 text-xs font-medium text-amber-300 transition-colors hover:border-amber-400/40 hover:bg-amber-500/15"
            >
              <FolderTree className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
};
