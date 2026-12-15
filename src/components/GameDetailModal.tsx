import React from 'react';
import { FolderTree, Play, X } from 'lucide-react';
import { GameCatalogEntry } from '../types/roblox';

interface GameDetailModalProps {
  game: GameCatalogEntry;
  bestTime?: number;
  onClose: () => void;
  onPlay: (game: GameCatalogEntry) => void;
  onOpenExplorer?: (game: GameCatalogEntry) => void;
}

export const GameDetailModal: React.FC<GameDetailModalProps> = ({
  game,
  bestTime,
  onClose,
  onPlay,
  onOpenExplorer,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-white/12 bg-[#131822] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs text-slate-400">{game.genre}</p>
            <h2 className="mt-1 font-display text-xl font-bold text-white">{game.title}</h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 border-y border-white/8 py-4 text-sm">
          <div>
            <p className="text-xs text-slate-500">Tệp nguồn GitHub</p>
            <p className="mt-0.5 truncate font-mono text-xs text-slate-200">{game.fileName}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Định dạng & Dung lượng</p>
            <p className="mt-0.5 font-mono text-xs text-slate-200 tabular-nums">
              {game.format} · {(game.fileSize / 1024).toFixed(0)} KB
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Tổng số khối Workspace</p>
            <p className="mt-0.5 font-mono text-xs text-slate-200 tabular-nums">
              {game.totalParts.toLocaleString('vi-VN')} khối ({game.renderedParts.toLocaleString('vi-VN')} nạp 3D)
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Instances & Scripts</p>
            <p className="mt-0.5 font-mono text-xs text-slate-200 tabular-nums">
              {game.totalInstances.toLocaleString('vi-VN')} đối tượng · {game.scriptCount} scripts
            </p>
          </div>
        </div>

        <div className="mt-4 text-xs text-slate-300 space-y-1.5">
          <p>
            Cơ chế phát hiện:{' '}
            {[
              game.mechanics.hasCheckpoints && 'Checkpoint',
              game.mechanics.hasKillbricks && 'Bẫy Killbrick',
              game.mechanics.hasFinish && 'Điểm Về đích',
              game.mechanics.hasSeats && 'Xe / Ghế ngồi',
              game.hasTerrain && 'Địa hình Terrain',
            ]
              .filter(Boolean)
              .join(', ') || 'Bản đồ khám phá tự do'}
          </p>
          {bestTime !== undefined && (
            <p className="text-emerald-400 font-mono tabular-nums">Kỷ lục hoàn thành của bạn: {bestTime}s</p>
          )}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="rounded-lg border border-white/10 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-white/8 whitespace-nowrap"
          >
            Đóng
          </button>
          {onOpenExplorer && (
            <button
              onClick={() => onOpenExplorer(game)}
              className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/12 px-4 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 whitespace-nowrap"
            >
              <FolderTree className="h-3.5 w-3.5" />
              <span>BTRoblox Explorer</span>
            </button>
          )}
          <button
            onClick={() => onPlay(game)}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-500 whitespace-nowrap"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>Vào Game 3D</span>
          </button>
        </div>
      </div>
    </div>
  );
};
