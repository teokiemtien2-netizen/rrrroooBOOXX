import React, { useMemo, useState } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  Download,
  FolderTree,
  MapPin,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { BtrSettings, GameSceneData, RbxExplorerNode } from '../types/roblox';
import { buildSceneExplorerTree, getExplorerClassBadgeColor } from '../engine/btrExplorer';
import { LuauTokenKind, tokenizeLuauLines } from '../engine/luauHighlighter';

export interface EngineTelemetrySnapshot {
  fps: number;
  ms: number;
  calls: number;
  triangles: number;
  geometries: number;
  textures: number;
  programs: number;
}

interface BtrExplorerModalProps {
  game: GameSceneData;
  btrSettings: BtrSettings;
  telemetry?: EngineTelemetrySnapshot;
  onUpdateBtrSettings: (next: BtrSettings) => void;
  onTeleportToPosition?: (pos: [number, number, number], label: string) => void;
  onPlayGame?: () => void;
  onClose: () => void;
}

const TOKEN_COLOR: Record<LuauTokenKind, string> = {
  plain: 'text-slate-200',
  whitespace: '',
  keyword: 'text-rose-400 font-semibold',
  global: 'text-sky-300',
  member: 'text-cyan-300',
  number: 'text-amber-300',
  string: 'text-emerald-300',
  comment: 'text-slate-500 italic',
  operator: 'text-slate-400',
  attribute: 'text-purple-300',
};

function collectScripts(nodes: RbxExplorerNode[]): RbxExplorerNode[] {
  const out: RbxExplorerNode[] = [];
  const walk = (arr: RbxExplorerNode[]) => {
    for (const n of arr) {
      if (n.source !== undefined || n.className === 'Script' || n.className === 'LocalScript' || n.className === 'ModuleScript') {
        out.push(n);
      }
      if (n.children.length > 0) walk(n.children);
    }
  };
  walk(nodes);
  return out;
}

function collectExpandableIds(nodes: RbxExplorerNode[], maxDepth = 2): Set<string> {
  const ids = new Set<string>();
  const walk = (arr: RbxExplorerNode[], depth: number) => {
    for (const n of arr) {
      if (n.children.length > 0 && depth < maxDepth) {
        ids.add(n.id);
        walk(n.children, depth + 1);
      }
    }
  };
  walk(nodes, 0);
  return ids;
}

function nodeMatchesFilter(node: RbxExplorerNode, query: string): boolean {
  if (!query) return true;
  if (node.name.toLowerCase().includes(query) || node.className.toLowerCase().includes(query)) {
    return true;
  }
  return node.children.some((c) => nodeMatchesFilter(c, query));
}

export const BtrExplorerModal: React.FC<BtrExplorerModalProps> = ({
  game,
  btrSettings,
  telemetry,
  onUpdateBtrSettings,
  onTeleportToPosition,
  onPlayGame,
  onClose,
}) => {
  const tree = useMemo(() => buildSceneExplorerTree(game), [game]);
  const scripts = useMemo(() => collectScripts(tree), [tree]);

  const [expanded, setExpanded] = useState<Set<string>>(() => collectExpandableIds(tree, 2));
  const [selected, setSelected] = useState<RbxExplorerNode | null>(() => tree[0] || null);
  const [activeTab, setActiveTab] = useState<'properties' | 'source' | 'profiler'>('properties');
  const [filterText, setFilterText] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const query = filterText.trim().toLowerCase();

  const toggleExpand = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const activeScriptNode =
    selected && (selected.source !== undefined || selected.className === 'Script' || selected.className === 'LocalScript' || selected.className === 'ModuleScript')
      ? selected
      : scripts[0] || null;

  const tokenizedLines = useMemo(() => {
    if (!activeScriptNode?.source) return [];
    const tabSpaces = ' '.repeat(btrSettings.sourceTabWidth);
    return tokenizeLuauLines(activeScriptNode.source.replace(/\t/g, tabSpaces));
  }, [activeScriptNode?.source, btrSettings.sourceTabWidth]);

  const handleCopySource = async () => {
    if (!activeScriptNode?.source) return;
    try {
      await navigator.clipboard.writeText(activeScriptNode.source);
      setCopiedId(activeScriptNode.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard blocked in some headless iframes
    }
  };

  const handleDownloadSource = () => {
    if (!activeScriptNode?.source) return;
    const blob = new Blob([activeScriptNode.source], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeScriptNode.name.replace(/[^\w.-]+/g, '_') || 'script'}.lua`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderTree = (nodes: RbxExplorerNode[], depth: number): React.ReactNode => {
    return nodes.map((node) => {
      if (query && !nodeMatchesFilter(node, query)) return null;
      const hasKids = node.children.length > 0;
      const isOpen = query.length > 0 || expanded.has(node.id);
      const isSel = selected?.id === node.id;
      const badgeColor = getExplorerClassBadgeColor(node.className);

      return (
        <div key={node.id}>
          <div
            onClick={() => {
              setSelected(node);
              if (node.source !== undefined) setActiveTab('source');
            }}
            style={{ paddingLeft: `${depth * 14 + 8}px` }}
            className={`flex cursor-pointer items-center gap-1.5 py-1 pr-2 text-xs transition-colors ${
              isSel ? 'bg-blue-600/28 text-white' : 'text-slate-300 hover:bg-white/6'
            }`}
          >
            {hasKids ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleExpand(node.id);
                }}
                className="flex h-4 w-4 shrink-0 items-center justify-center rounded hover:bg-white/10"
                aria-label="Mở rộng"
              >
                {isOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
              </button>
            ) : (
              <span className="h-4 w-4 shrink-0" />
            )}
            <span className={`font-mono text-[10px] font-semibold shrink-0 ${badgeColor}`}>
              [{node.className}]
            </span>
            <span className="truncate">{node.name}</span>
          </div>
          {hasKids && isOpen && <div>{renderTree(node.children, depth + 1)}</div>}
        </div>
      );
    });
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/82 p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="flex h-[88vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#111622] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0d111a] px-5 py-3">
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-lg font-bold text-white truncate">
              BTRoblox Explorer &amp; Inspector — {game.title}
            </h2>
            <p className="text-xs text-slate-400 font-mono tabular-nums truncate">
              {game.format} · {game.totalInstances.toLocaleString('vi-VN')} instances ·{' '}
              {game.renderedParts.toLocaleString('vi-VN')}/{game.totalParts.toLocaleString('vi-VN')} khối 3D ·{' '}
              {game.scriptCount} scripts
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onPlayGame && (
              <button
                onClick={onPlayGame}
                className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 whitespace-nowrap"
              >
                Vào Game 3D
              </button>
            )}
            <button
              onClick={onClose}
              aria-label="Đóng Explorer"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Main 2-Pane BTRoblox Studio Body */}
        <div className="grid flex-1 min-h-0 lg:grid-cols-12">
          {/* Left Pane: Hierarchy Tree */}
          <div className="flex flex-col border-b lg:border-b-0 lg:border-r border-white/10 bg-[#0b0e16] lg:col-span-5 min-h-[240px] lg:min-h-0">
            <div className="flex items-center gap-2 border-b border-white/10 p-2.5">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  placeholder="Lọc tên hoặc ClassName (vd: Script, Spawn, Part...)"
                  className="w-full rounded-lg border border-white/10 bg-[#131822] py-1.5 pr-2.5 pl-8 text-xs text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <button
                onClick={() => setExpanded(collectExpandableIds(tree, 5))}
                className="rounded-lg border border-white/10 px-2.5 py-1.5 text-[11px] text-slate-300 hover:bg-white/8 whitespace-nowrap"
              >
                Mở hết
              </button>
              <button
                onClick={() => setExpanded(new Set())}
                className="rounded-lg border border-white/10 px-2.5 py-1.5 text-[11px] text-slate-300 hover:bg-white/8 whitespace-nowrap"
              >
                Thu gọn
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-1.5">
              {renderTree(tree, 0)}
            </div>
          </div>

          {/* Right Pane: Properties + Luau Source Viewer + Profiler */}
          <div className="flex flex-col bg-[#111622] lg:col-span-7 min-h-0">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0e131d] px-4 py-2">
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setActiveTab('properties')}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                    activeTab === 'properties' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:bg-white/6 hover:text-white'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>Properties</span>
                </button>
                <button
                  onClick={() => setActiveTab('source')}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                    activeTab === 'source' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:bg-white/6 hover:text-white'
                  }`}
                >
                  <Code2 className="h-3.5 w-3.5" />
                  <span>Source Viewer ({scripts.length})</span>
                </button>
                {telemetry && (
                  <button
                    onClick={() => setActiveTab('profiler')}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                      activeTab === 'profiler' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:bg-white/6 hover:text-white'
                    }`}
                  >
                    <Activity className="h-3.5 w-3.5" />
                    <span>Profiler 3D</span>
                  </button>
                )}
              </div>

              {selected?.position && onTeleportToPosition && (
                <button
                  onClick={() => {
                    const [x, y, z] = selected.position!;
                    const sy = selected.size ? selected.size[1] : 2;
                    onTeleportToPosition([x, y + sy * 0.5 + 3, z], selected.name);
                  }}
                  className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  <span>Dịch chuyển tới khối</span>
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {activeTab === 'properties' && (
                <div>
                  {!selected ? (
                    <p className="text-xs text-slate-400">Chọn một đối tượng trong Explorer bên trái để xem thuộc tính.</p>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
                        <div>
                          <p className={`font-mono text-xs font-semibold ${getExplorerClassBadgeColor(selected.className)}`}>
                            {selected.className}
                          </p>
                          <h3 className="font-display text-base font-bold text-white">{selected.name}</h3>
                        </div>
                        {selected.source !== undefined && (
                          <button
                            onClick={() => setActiveTab('source')}
                            className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 whitespace-nowrap"
                          >
                            <Code2 className="h-3.5 w-3.5" />
                            <span>Xem mã Luau</span>
                          </button>
                        )}
                      </div>

                      <div className="mt-3 overflow-hidden rounded-xl border border-white/10 bg-[#0b0e16]">
                        <table className="w-full text-left text-xs">
                          <tbody>
                            {Object.entries(selected.properties).map(([k, v]) => {
                              const strVal = String(v);
                              const isHex = k === 'Color3' || k === 'SkinColor';
                              return (
                                <tr key={k} className="border-b border-white/6 last:border-b-0">
                                  <td className="w-44 bg-white/3 px-3 py-2 font-mono text-slate-400">{k}</td>
                                  <td className="px-3 py-2 font-mono text-slate-100 tabular-nums break-all">
                                    <div className="flex items-center gap-2">
                                      {isHex && (
                                        <span
                                          className="inline-block h-3.5 w-3.5 shrink-0 rounded border border-white/25"
                                          style={{ backgroundColor: strVal }}
                                        />
                                      )}
                                      <span>{strVal}</span>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </div>
              )}

              {activeTab === 'source' && (
                <div className="flex h-full flex-col gap-3">
                  {scripts.length === 0 ? (
                    <div className="rounded-xl border border-white/10 bg-[#0b0e16] p-5 text-xs text-slate-300 space-y-2">
                      <div className="flex items-center gap-2 font-semibold text-white">
                        <FolderTree className="h-4 w-4 text-amber-400" />
                        <span>Thông tin Script của bản đồ</span>
                      </div>
                      <p>
                        Bản đồ này ghi nhận <span className="font-mono font-bold text-amber-300">{game.scriptCount}</span> script trong tệp gốc.
                        Dữ liệu kho đã nén chỉ giữ hình học 3D để tải tức thì; hãy mở tệp <span className="font-mono text-sky-300">.rbxl / .rbxlx</span> trực tiếp từ máy tính nếu bạn muốn đọc toàn bộ mã nguồn Luau của từng Script trong trình xem BTRoblox.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <select
                          value={activeScriptNode?.id || ''}
                          onChange={(e) => {
                            const found = scripts.find((s) => s.id === e.target.value);
                            if (found) setSelected(found);
                          }}
                          className="rounded-lg border border-white/12 bg-[#0b0e16] px-3 py-1.5 font-mono text-xs text-white focus:border-blue-500 focus:outline-none"
                        >
                          {scripts.map((s) => (
                            <option key={s.id} value={s.id}>
                              [{s.className}] {s.name}
                            </option>
                          ))}
                        </select>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() =>
                              onUpdateBtrSettings({
                                ...btrSettings,
                                sourceWrapping: !btrSettings.sourceWrapping,
                              })
                            }
                            className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap ${
                              btrSettings.sourceWrapping
                                ? 'border-blue-500 bg-blue-600 text-white'
                                : 'border-white/10 bg-white/5 text-slate-300'
                            }`}
                          >
                            Ngắt dòng
                          </button>
                          <button
                            onClick={() =>
                              onUpdateBtrSettings({
                                ...btrSettings,
                                sourceTabWidth: btrSettings.sourceTabWidth === 4 ? 2 : 4,
                              })
                            }
                            className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 font-mono text-[11px] text-slate-300 whitespace-nowrap"
                          >
                            Tab: {btrSettings.sourceTabWidth}
                          </button>
                          <button
                            onClick={handleCopySource}
                            className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] text-slate-200 hover:bg-white/10 whitespace-nowrap"
                          >
                            <Copy className="h-3 w-3" />
                            <span>{copiedId === activeScriptNode?.id ? 'Đã chép' : 'Sao chép'}</span>
                          </button>
                          <button
                            onClick={handleDownloadSource}
                            className="flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-500 whitespace-nowrap"
                          >
                            <Download className="h-3 w-3" />
                            <span>.lua</span>
                          </button>
                        </div>
                      </div>

                      <div className="flex-1 overflow-auto rounded-xl border border-white/10 bg-[#090c12] p-3 font-mono text-xs leading-5">
                        {tokenizedLines.length === 0 ? (
                          <p className="text-slate-500">-- Script trống (0 dòng mã)</p>
                        ) : (
                          tokenizedLines.map((lineTokens, lineIdx) => (
                            <div
                              key={lineIdx}
                              className={`flex ${btrSettings.sourceWrapping ? 'whitespace-pre-wrap break-all' : 'whitespace-pre'}`}
                            >
                              <span className="w-10 shrink-0 select-none pr-3 text-right text-slate-600 tabular-nums">
                                {lineIdx + 1}
                              </span>
                              <span className="flex-1">
                                {lineTokens.map((tk, ti) => (
                                  <span key={ti} className={TOKEN_COLOR[tk.kind]}>
                                    {tk.text}
                                  </span>
                                ))}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}

              {activeTab === 'profiler' && telemetry && (
                <div className="space-y-4">
                  <h3 className="font-display text-sm font-bold text-white">
                    Thông số Renderer &amp; Bộ nhớ WebGL thời gian thực
                  </h3>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 font-mono text-xs tabular-nums">
                    <div className="rounded-xl border border-white/10 bg-[#0b0e16] p-3.5">
                      <p className="text-slate-400">Tốc độ khung hình</p>
                      <p className="mt-1 text-xl font-bold text-emerald-400">{telemetry.fps} FPS</p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-[#0b0e16] p-3.5">
                      <p className="text-slate-400">Thời gian xử lý CPU/GPU</p>
                      <p className="mt-1 text-xl font-bold text-sky-400">{telemetry.ms} ms</p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-[#0b0e16] p-3.5">
                      <p className="text-slate-400">Draw Calls (Batch)</p>
                      <p className="mt-1 text-xl font-bold text-amber-300">{telemetry.calls}</p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-[#0b0e16] p-3.5">
                      <p className="text-slate-400">Số tam giác (Triangles)</p>
                      <p className="mt-1 text-xl font-bold text-white">{telemetry.triangles.toLocaleString('vi-VN')}</p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-[#0b0e16] p-3.5">
                      <p className="text-slate-400">Geometries trong VRAM</p>
                      <p className="mt-1 text-xl font-bold text-white">{telemetry.geometries}</p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-[#0b0e16] p-3.5">
                      <p className="text-slate-400">Textures &amp; Shaders</p>
                      <p className="mt-1 text-xl font-bold text-white">{telemetry.textures} / {telemetry.programs}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
