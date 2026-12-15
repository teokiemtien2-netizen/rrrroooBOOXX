import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Check, RotateCcw, Sparkles, X } from 'lucide-react';
import {
  AvatarBundle,
  AvatarConfig,
  BadgeStyle,
  FaceExpression,
  HairStyle,
  HatStyle,
  WingsStyle,
} from '../types/roblox';
import { CharacterClassId } from '../types/rpg';
import { CLASS_LIST } from '../data/rpgData';
import { AVATAR_PRESETS, DEFAULT_AVATAR } from '../engine/avatarPresets';
import { createRobloxAvatar, EmoteType, GearType } from '../engine/avatar';

interface AvatarStudioModalProps {
  initialConfig: AvatarConfig;
  initialClassId?: CharacterClassId;
  onSave: (config: AvatarConfig) => void;
  onClose: () => void;
}

const SKIN_SWATCHES = ['#f5cd30', '#fad7c0', '#f5c79f', '#e8be9e', '#c68b59', '#8d5524', '#dbeafe'];
const COLOR_SWATCHES = [
  '#2563eb',
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#e11d48',
  '#8b5cf6',
  '#1e293b',
  '#111827',
  '#f8fafc',
];

const HAIR_OPTIONS: Array<{ id: HairStyle; label: string }> = [
  { id: 'none', label: 'Không tóc' },
  { id: 'short', label: 'Tóc ngắn' },
  { id: 'swoop', label: 'Mái lệch' },
  { id: 'spiky', label: 'Tóc dựng' },
  { id: 'curly', label: 'Tóc xoăn' },
  { id: 'bob', label: 'Tóc Bob' },
  { id: 'pony', label: 'Đuôi ngựa' },
  { id: 'buns', label: 'Búi đôi' },
];

const HAT_OPTIONS: Array<{ id: HatStyle; label: string }> = [
  { id: 'none', label: 'Không mũ' },
  { id: 'cap', label: 'Mũ lưỡi trai' },
  { id: 'beanie', label: 'Mũ len' },
  { id: 'band', label: 'Băng đô' },
];

const BADGE_OPTIONS: Array<{ id: BadgeStyle; label: string }> = [
  { id: 'none', label: 'Không' },
  { id: 'star', label: 'Ngôi sao' },
  { id: 'bolt', label: 'Tia sét' },
  { id: 'heart', label: 'Trái tim' },
];

const FACE_OPTIONS: Array<{ id: FaceExpression; label: string }> = [
  { id: 'smile', label: 'Cười hiền' },
  { id: 'happy', label: 'Rạng rỡ' },
  { id: 'grin', label: 'Tự tin' },
  { id: 'focus', label: 'Ngầu' },
  { id: 'yell', label: 'Hào hứng' },
  { id: 'shock', label: 'Ngạc nhiên' },
];

const BUNDLE_OPTIONS: Array<{ id: AvatarBundle; label: string }> = [
  { id: 'none', label: 'Thường' },
  { id: 'valkyrie', label: 'Valkyrie' },
  { id: 'dominus', label: 'Dominus' },
  { id: 'korblox', label: 'Korblox' },
  { id: 'samurai', label: 'Samurai Oni' },
  { id: 'demon', label: 'Ác Quỷ' },
  { id: 'cyber', label: 'Cyber Mech' },
];

const WINGS_OPTIONS: Array<{ id: WingsStyle; label: string }> = [
  { id: 'none', label: 'Không cánh' },
  { id: 'angel', label: 'Thiên Thần' },
  { id: 'demon', label: 'Ác Quỷ' },
  { id: 'dragon', label: 'Rồng Lửa' },
  { id: 'mech', label: 'Cyber' },
];

const PREVIEW_EMOTES: Array<{ id: EmoteType; label: string }> = [
  { id: 'none', label: 'Đứng' },
  { id: 'dance', label: 'Nhảy' },
  { id: 'wave', label: 'Vẫy tay' },
  { id: 'cheer', label: 'Ăn mừng' },
  { id: 'point', label: 'Chỉ tay' },
];

const PREVIEW_GEARS: Array<{ id: GearType; label: string }> = [
  { id: 'sword', label: 'Kiếm' },
  { id: 'speed_coil', label: 'Speed Coil' },
  { id: 'gravity_coil', label: 'Gravity Coil' },
  { id: 'blaster', label: 'Súng' },
  { id: 'none', label: 'Tay không' },
];

export const AvatarStudioModal: React.FC<AvatarStudioModalProps> = ({
  initialConfig,
  initialClassId = 'swordmaster',
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState<AvatarConfig>(initialConfig);
  const [previewEmote, setPreviewEmote] = useState<EmoteType>('none');
  const [previewGear, setPreviewGear] = useState<GearType>('sword');
  const [previewClassId, setPreviewClassId] = useState<CharacterClassId>(initialClassId);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const emoteRef = useRef<EmoteType>(previewEmote);
  const gearRef = useRef<GearType>(previewGear);
  const classRef = useRef<CharacterClassId>(previewClassId);
  const applyGearRef = useRef<((g: GearType) => void) | null>(null);
  const applyClassRef = useRef<((c: CharacterClassId) => void) | null>(null);

  useEffect(() => {
    emoteRef.current = previewEmote;
  }, [previewEmote]);

  useEffect(() => {
    gearRef.current = previewGear;
    applyGearRef.current?.(previewGear);
  }, [previewGear]);

  useEffect(() => {
    classRef.current = previewClassId;
    applyClassRef.current?.(previewClassId);
  }, [previewClassId]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth || 380, container.clientHeight || 420);

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x101622);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      40,
      (container.clientWidth || 380) / (container.clientHeight || 420),
      0.2,
      100
    );
    camera.position.set(0, 3.6, 10.5);
    camera.lookAt(0, 2.7, 0);

    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.9);
    const key = new THREE.DirectionalLight(0xfff5e0, 1.75);
    key.position.set(6, 10, 8);
    const rim = new THREE.DirectionalLight(0x60a5fa, 0.75);
    rim.position.set(-7, 6, -6);
    scene.add(hemi, key, rim);

    // Studio Pedestal
    const pedGeo = new THREE.CylinderGeometry(2.3, 2.55, 0.35, 36);
    const pedMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.35,
      metalness: 0.45,
    });
    const ped = new THREE.Mesh(pedGeo, pedMat);
    ped.position.y = -0.18;
    scene.add(ped);

    const ringGeo = new THREE.TorusGeometry(2.34, 0.045, 10, 48);
    ringGeo.rotateX(Math.PI / 2);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      emissive: 0x2563eb,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0;
    scene.add(ring);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const avatar = createRobloxAvatar(draft, maxAniso, false);
    avatar.setRpgVisual(classRef.current);
    avatar.setGear(gearRef.current);
    // Rotate +PI so the avatar's front (+Z in rig, rotated PI in createRobloxAvatar) faces the studio camera (+Z)
    avatar.root.rotation.y = Math.PI;
    scene.add(avatar.root);
    applyGearRef.current = (g) => avatar.setGear(g);
    applyClassRef.current = (c) => avatar.setRpgVisual(c);

    let dragging = false;
    let lastX = 0;
    let turntableAngle = Math.PI;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      turntableAngle += dx * 0.012;
    };
    const onUp = () => {
      dragging = false;
    };

    const cvs = renderer.domElement;
    cvs.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    const onResize = () => {
      const w = container.clientWidth || 380;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (!dragging) {
        turntableAngle += dt * 0.35;
      }
      avatar.root.rotation.y = turntableAngle;
      avatar.updateAnimation({
        dt,
        speed: 0,
        maxSpeed: 21,
        grounded: true,
        climbing: false,
        jetpack: false,
        swingTimer: 0,
        emote: emoteRef.current,
        velY: 0,
      });

      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      cvs.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('resize', onResize);
      avatar.dispose();
      pedGeo.dispose();
      pedMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      renderer.dispose();
    };
  }, [draft]);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#121722] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 text-blue-400" />
            <div>
              <h2 className="font-display text-lg font-bold text-white">Xưởng Nhân Vật Roblox R15</h2>
              <p className="text-xs text-slate-400">
                Kéo chuột để xoay mô hình 3D · Tự động đồng bộ vào toàn bộ 423 game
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

        {/* Split Studio Body */}
        <div className="grid flex-1 overflow-y-auto lg:grid-cols-12">
          {/* Left: Live 3D Turntable Preview */}
          <div className="flex flex-col border-b border-white/10 bg-[#0d121c] p-4 lg:col-span-5 lg:border-r lg:border-b-0">
            <div className="relative flex-1 min-h-[320px] overflow-hidden rounded-xl border border-white/10 bg-[#101622]">
              <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />
            </div>

            <div className="mt-3 space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-slate-400 mr-1">Thử động tác:</span>
                {PREVIEW_EMOTES.map((em) => (
                  <button
                    key={em.id}
                    onClick={() => setPreviewEmote(em.id)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      previewEmote === em.id
                        ? 'bg-blue-600 text-white'
                        : 'bg-white/6 text-slate-300 hover:bg-white/12'
                    }`}
                  >
                    {em.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-slate-400 mr-1">Cầm Gear:</span>
                {PREVIEW_GEARS.map((g) => (
                  <button
                    key={g.id}
                    onClick={() => setPreviewGear(g.id)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      previewGear === g.id
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-white/6 text-slate-300 hover:bg-white/12'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-medium text-slate-400 shrink-0">Vũ khí Hệ Phái:</span>
                <select
                  value={previewClassId}
                  onChange={(e) => {
                    setPreviewGear('sword');
                    setPreviewClassId(e.target.value as CharacterClassId);
                  }}
                  className="min-w-0 flex-1 rounded-md border border-white/12 bg-[#141a28] px-2.5 py-1 text-[11px] text-white focus:border-blue-500 focus:outline-none"
                >
                  {CLASS_LIST.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} — {c.weaponType}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Right: Customization Controls */}
          <div className="space-y-5 p-6 lg:col-span-7 lg:max-h-[70vh] lg:overflow-y-auto">
            {/* Presets */}
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Mẫu nhân vật có sẵn
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {AVATAR_PRESETS.map((p) => {
                  const selected =
                    draft.displayName === p.config.displayName &&
                    (draft.bundle ?? 'none') === (p.config.bundle ?? 'none') &&
                    draft.shirtColor === p.config.shirtColor;
                  return (
                    <button
                      key={p.id}
                      onClick={() => setDraft(p.config)}
                      className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                        selected
                          ? 'border-blue-500 bg-blue-600/20 text-white'
                          : 'border-white/10 bg-white/4 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <span className="truncate">{p.label}</span>
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/25"
                        style={{ backgroundColor: p.config.shirtColor }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Body Style & Legendary Roblox Bundles & Armor */}
            <div className="space-y-3 rounded-xl border border-blue-500/20 bg-[#0b0e14] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-white/8">
                <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                  Phong cách hình thể 3D
                </p>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => setDraft({ ...draft, bodyStyle: 'heroic' })}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                      draft.bodyStyle !== 'classic'
                        ? 'bg-amber-500 text-slate-950'
                        : 'border border-white/10 bg-white/4 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    Chiến Thần RPG (Chi tiết cao)
                  </button>
                  <button
                    onClick={() => setDraft({ ...draft, bodyStyle: 'classic' })}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                      draft.bodyStyle === 'classic'
                        ? 'bg-blue-600 text-white'
                        : 'border border-white/10 bg-white/4 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    Roblox Classic
                  </button>
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-blue-400">
                  Bộ Giáp & Mũ Huyền Thoại
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {BUNDLE_OPTIONS.map((b) => {
                    const active = (draft.bundle ?? 'none') === b.id;
                    return (
                      <button
                        key={b.id}
                        onClick={() => setDraft({ ...draft, bundle: b.id })}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-blue-600 text-white'
                            : 'border border-white/10 bg-white/4 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {b.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-300">Cánh sau lưng 3D</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {WINGS_OPTIONS.map((w) => {
                    const active = (draft.wingsStyle ?? 'none') === w.id;
                    return (
                      <button
                        key={w.id}
                        onClick={() => setDraft({ ...draft, wingsStyle: w.id })}
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                          active
                            ? 'bg-amber-500 text-slate-950 font-semibold'
                            : 'border border-white/10 bg-white/4 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {w.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() =>
                      setDraft({
                        ...draft,
                        capeColor: draft.capeColor ? '' : '#1d4ed8',
                      })
                    }
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      draft.capeColor
                        ? 'border-blue-500 bg-blue-600/25 text-white'
                        : 'border-white/10 bg-white/4 text-slate-300'
                    }`}
                  >
                    Áo choàng: {draft.capeColor ? 'Bật' : 'Tắt'}
                  </button>
                  {draft.capeColor && (
                    <input
                      type="color"
                      value={draft.capeColor}
                      onChange={(e) => setDraft({ ...draft, capeColor: e.target.value })}
                      className="h-7 w-7 cursor-pointer rounded border border-white/15 bg-transparent"
                    />
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() =>
                      setDraft({
                        ...draft,
                        auraColor: draft.auraColor ? '' : '#38bdf8',
                      })
                    }
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      draft.auraColor
                        ? 'border-cyan-500 bg-cyan-600/25 text-white'
                        : 'border-white/10 bg-white/4 text-slate-300'
                    }`}
                  >
                    Hào quang: {draft.auraColor ? 'Bật' : 'Tắt'}
                  </button>
                  {draft.auraColor && (
                    <input
                      type="color"
                      value={draft.auraColor}
                      onChange={(e) => setDraft({ ...draft, auraColor: e.target.value })}
                      className="h-7 w-7 cursor-pointer rounded border border-white/15 bg-transparent"
                    />
                  )}
                </div>

                <button
                  onClick={() => setDraft({ ...draft, korbloxLeg: !draft.korbloxLeg })}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    draft.korbloxLeg
                      ? 'border-sky-400 bg-sky-500/25 text-sky-200'
                      : 'border-white/10 bg-white/4 text-slate-300'
                  }`}
                >
                  Chân Korblox: {draft.korbloxLeg ? 'Bật' : 'Tắt'}
                </button>
              </div>
            </div>

            {/* Name + Hoodie + Glasses + Backpack */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-slate-300">Tên hiển thị</label>
                <input
                  type="text"
                  maxLength={20}
                  value={draft.displayName}
                  onChange={(e) => setDraft({ ...draft, displayName: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#0b0e14] px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div className="flex items-end gap-2">
                <button
                  onClick={() => setDraft({ ...draft, hoodie: !draft.hoodie })}
                  className={`flex-1 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                    draft.hoodie
                      ? 'border-blue-500 bg-blue-600 text-white'
                      : 'border-white/12 bg-white/5 text-slate-300'
                  }`}
                >
                  Áo Hoodie: {draft.hoodie ? 'Bật' : 'Tắt'}
                </button>
                <button
                  onClick={() =>
                    setDraft({
                      ...draft,
                      glassesColor: draft.glassesColor ? '' : '#111827',
                    })
                  }
                  className={`flex-1 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                    draft.glassesColor
                      ? 'border-blue-500 bg-blue-600 text-white'
                      : 'border-white/12 bg-white/5 text-slate-300'
                  }`}
                >
                  Kính mắt: {draft.glassesColor ? 'Có' : 'Không'}
                </button>
              </div>
            </div>

            {/* Face Expression */}
            <div>
              <p className="text-xs font-semibold text-slate-300">Khuôn mặt biểu cảm</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {FACE_OPTIONS.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setDraft({ ...draft, defaultFace: f.id })}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      draft.defaultFace === f.id
                        ? 'bg-blue-600 text-white'
                        : 'border border-white/10 bg-white/4 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Hair Style & Color */}
            <div>
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-300">Kiểu tóc 3D</p>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-400">Màu tóc:</span>
                  <input
                    type="color"
                    value={draft.hairColor}
                    onChange={(e) => setDraft({ ...draft, hairColor: e.target.value })}
                    className="h-6 w-8 cursor-pointer rounded border border-white/15 bg-transparent"
                  />
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {HAIR_OPTIONS.map((h) => (
                  <button
                    key={h.id}
                    onClick={() => setDraft({ ...draft, hairStyle: h.id })}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      draft.hairStyle === h.id
                        ? 'bg-blue-600 text-white'
                        : 'border border-white/10 bg-white/4 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {h.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Hat & Badge */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-300">Mũ đội đầu</p>
                  <input
                    type="color"
                    value={draft.hatColor}
                    onChange={(e) => setDraft({ ...draft, hatColor: e.target.value })}
                    className="h-5 w-7 cursor-pointer rounded border border-white/15 bg-transparent"
                  />
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {HAT_OPTIONS.map((h) => (
                    <button
                      key={h.id}
                      onClick={() => setDraft({ ...draft, hatStyle: h.id })}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                        draft.hatStyle === h.id
                          ? 'bg-blue-600 text-white'
                          : 'border border-white/10 bg-white/4 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {h.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-300">Huy hiệu áo</p>
                  <input
                    type="color"
                    value={draft.badgeColor}
                    onChange={(e) => setDraft({ ...draft, badgeColor: e.target.value })}
                    className="h-5 w-7 cursor-pointer rounded border border-white/15 bg-transparent"
                  />
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {BADGE_OPTIONS.map((b) => (
                    <button
                      key={b.id}
                      onClick={() => setDraft({ ...draft, badgeStyle: b.id })}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                        draft.badgeStyle === b.id
                          ? 'bg-blue-600 text-white'
                          : 'border border-white/10 bg-white/4 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Color Palettes */}
            <div className="space-y-3 rounded-xl border border-white/10 bg-[#0b0e14] p-4">
              <div>
                <p className="text-xs font-semibold text-slate-300">Màu da</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  {SKIN_SWATCHES.map((c) => (
                    <button
                      key={c}
                      onClick={() => setDraft({ ...draft, skinColor: c })}
                      className={`h-7 w-7 rounded-full border-2 transition-transform ${
                        draft.skinColor === c ? 'scale-110 border-white' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                  <input
                    type="color"
                    value={draft.skinColor}
                    onChange={(e) => setDraft({ ...draft, skinColor: e.target.value })}
                    className="h-7 w-8 cursor-pointer rounded border border-white/15 bg-transparent"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-slate-300">Màu áo</p>
                    <button
                      onClick={() =>
                        setDraft({
                          ...draft,
                          stripeColor: draft.stripeColor ? '' : '#ffffff',
                        })
                      }
                      className="text-[11px] text-blue-400 hover:underline"
                    >
                      {draft.stripeColor ? 'Bỏ sọc áo' : '+ Thêm sọc'}
                    </button>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {COLOR_SWATCHES.map((c) => (
                      <button
                        key={c}
                        onClick={() => setDraft({ ...draft, shirtColor: c })}
                        className={`h-6 w-6 rounded-md border ${
                          draft.shirtColor === c ? 'border-white ring-1 ring-white' : 'border-white/15'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-slate-300">Màu quần</p>
                    <button
                      onClick={() =>
                        setDraft({
                          ...draft,
                          packColor: draft.packColor ? '' : '#334155',
                        })
                      }
                      className="text-[11px] text-blue-400 hover:underline"
                    >
                      {draft.packColor ? 'Bỏ ba lô' : '+ Đeo ba lô'}
                    </button>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {COLOR_SWATCHES.map((c) => (
                      <button
                        key={c}
                        onClick={() => setDraft({ ...draft, pantsColor: c })}
                        className={`h-6 w-6 rounded-md border ${
                          draft.pantsColor === c ? 'border-white ring-1 ring-white' : 'border-white/15'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-white/10 bg-[#0e121b] px-6 py-3.5">
          <button
            onClick={() => setDraft(DEFAULT_AVATAR)}
            className="flex items-center gap-1.5 rounded-lg border border-white/12 px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-white/8"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Mặc định</span>
          </button>
          <div className="flex items-center gap-2.5">
            <button
              onClick={onClose}
              className="rounded-lg border border-white/12 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-white/8"
            >
              Hủy
            </button>
            <button
              onClick={() => {
                onSave(draft);
                onClose();
              }}
              className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-500"
            >
              <Check className="h-4 w-4" />
              <span>Lưu & Áp dụng</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
