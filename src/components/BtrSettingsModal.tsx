import React from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import { BtrSettings } from '../types/roblox';

interface BtrSettingsModalProps {
  settings: BtrSettings;
  onUpdate: (next: BtrSettings) => void;
  onClose: () => void;
}

export const BtrSettingsModal: React.FC<BtrSettingsModalProps> = ({
  settings,
  onUpdate,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/80 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-white/15 bg-[#121722] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 bg-[#0d111a] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="h-5 w-5 text-blue-400" />
            <h2 className="font-display text-lg font-bold text-white">Cài đặt BTRoblox</h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-sm">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-white">Hiển thị lưới Kho Game thu gọn</p>
              <p className="text-xs text-slate-400">Tăng số thẻ game mỗi hàng để duyệt nhanh kho 423 bản đồ</p>
            </div>
            <button
              onClick={() => onUpdate({ ...settings, compactCatalog: !settings.compactCatalog })}
              className={`shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap ${
                settings.compactCatalog ? 'bg-blue-600 text-white' : 'bg-white/10 text-slate-300'
              }`}
            >
              {settings.compactCatalog ? 'Đang bật' : 'Đang tắt'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-white">Nút Mở Explorer nhanh trên từng Game</p>
              <p className="text-xs text-slate-400">Hiển thị lối tắt mở cây đối tượng &amp; thông số Workspace ngay trên thẻ</p>
            </div>
            <button
              onClick={() => onUpdate({ ...settings, showExplorerStats: !settings.showExplorerStats })}
              className={`shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap ${
                settings.showExplorerStats ? 'bg-blue-600 text-white' : 'bg-white/10 text-slate-300'
              }`}
            >
              {settings.showExplorerStats ? 'Đang bật' : 'Đang tắt'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-white">Tự động ngắt dòng trong Source Viewer</p>
              <p className="text-xs text-slate-400">Áp dụng khi đọc mã nguồn Luau từ file .rbxl / .rbxlx</p>
            </div>
            <button
              onClick={() => onUpdate({ ...settings, sourceWrapping: !settings.sourceWrapping })}
              className={`shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap ${
                settings.sourceWrapping ? 'bg-blue-600 text-white' : 'bg-white/10 text-slate-300'
              }`}
            >
              {settings.sourceWrapping ? 'Đang bật' : 'Đang tắt'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-white">Độ rộng Tab mã nguồn Luau</p>
              <p className="text-xs text-slate-400">Số khoảng trắng hiển thị cho mỗi dấu Tab</p>
            </div>
            <div className="flex gap-1.5">
              {([2, 4] as const).map((tw) => (
                <button
                  key={tw}
                  onClick={() => onUpdate({ ...settings, sourceTabWidth: tw })}
                  className={`rounded-lg px-3 py-1.5 font-mono text-xs font-semibold ${
                    settings.sourceTabWidth === tw ? 'bg-blue-600 text-white' : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {tw} spaces
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t border-white/10 bg-[#0d111a] px-5 py-3">
          <button
            onClick={onClose}
            className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 whitespace-nowrap"
          >
            Xong
          </button>
        </div>
      </div>
    </div>
  );
};
