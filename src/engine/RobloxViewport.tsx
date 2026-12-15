import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Coins,
  Compass,
  Crosshair,
  Droplets,
  Flag,
  Flame,
  FolderTree,
  Gauge,
  Heart,
  MapPin,
  MessageSquare,
  Package,
  RotateCcw,
  Settings,
  Shield,
  Skull,
  Smile,
  Sparkles,
  Sword,
  Target,
  User,
  Volume2,
  VolumeX,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  CHARACTER_CLASSES,
  computePlayerStats,
  createItemFromTemplate,
  ETERNAL_BIOMES,
  getBiomeAtPosition,
  ITEM_TEMPLATES,
  RARITY_META,
  STORY_QUESTS,
  xpRequiredForLevel,
} from '../data/rpgData';
import {
  AvatarConfig,
  BtrSettings,
  CompactPart,
  EngineSettings,
  FpsLimit,
  GameSceneData,
  GraphicsQuality,
  PartRole,
} from '../types/roblox';
import { BiomeId, CharacterClassId, RpgSkillDef, RpgState } from '../types/rpg';
import { RpgModals, RpgModalTab } from '../components/RpgModals';
import { BtrExplorerModal, EngineTelemetrySnapshot } from '../components/BtrExplorerModal';
import { createMaterialBank } from './materials';
import { createRobloxAvatar, EmoteType, GearType } from './avatar';
import { ActiveMonster, BossHudInfo, createMonsterManager } from './monsters';
import { createWorldDecor } from './worldDecor';
import {
  createLivingOpenWorld,
  OMEGA_WORLD_ID,
  WorldChestPoint,
  WorldNpcPoint,
  WorldShrinePoint,
} from './openWorld';
import { createVfxManager } from './vfx';
import { PhysicsPart, WorldPhysics } from './physics';
import { soundEngine } from './audio';

interface RobloxViewportProps {
  game: GameSceneData;
  avatarConfig: AvatarConfig;
  settings: EngineSettings;
  btrSettings: BtrSettings;
  rpgState: RpgState;
  totalCoins: number;
  onUpdateSettings: (next: EngineSettings) => void;
  onUpdateBtrSettings: (next: BtrSettings) => void;
  onUpdateRpg: (updater: (prev: RpgState) => RpgState) => void;
  onSpendCoins: (amount: number) => boolean;
  onOpenAvatarStudio: () => void;
  onExit: () => void;
  onCoinCollected: (delta: number) => void;
  onGameCompleted: (gameId: string, timeSec: number) => void;
}

interface ChatMsg {
  id: number;
  sender: string;
  text: string;
  system?: boolean;
}

interface DamagePopup {
  id: number;
  text: string;
  x: number;
  y: number;
  crit?: boolean;
  heal?: boolean;
  parry?: boolean;
}

interface MinimapDot {
  dx: number;
  dz: number;
  kind: 'monster' | 'boss' | 'portal' | 'npc';
}

const GEARS: Array<{ id: GearType; key: string; label: string; color: string }> = [
  { id: 'sword', key: '1', label: 'Linked Sword', color: 'border-slate-400/50 text-slate-100' },
  { id: 'speed_coil', key: '2', label: 'Speed Coil', color: 'border-sky-400/60 text-sky-300' },
  { id: 'gravity_coil', key: '3', label: 'Gravity Coil', color: 'border-rose-400/60 text-rose-300' },
  { id: 'blaster', key: '4', label: 'Bloxy Blaster', color: 'border-cyan-400/60 text-cyan-300' },
  { id: 'jetpack', key: '5', label: 'Jetpack', color: 'border-amber-400/60 text-amber-300' },
];

const EMOTES: Array<{ id: EmoteType; label: string; cmd: string }> = [
  { id: 'dance', label: 'Nhảy múa', cmd: '/e dance' },
  { id: 'wave', label: 'Vẫy tay', cmd: '/e wave' },
  { id: 'cheer', label: 'Ăn mừng', cmd: '/e cheer' },
  { id: 'sit', label: 'Ngồi nghỉ', cmd: '/e sit' },
  { id: 'point', label: 'Chỉ tay', cmd: '/e point' },
];

function createWedgeGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, -0.5);
  shape.lineTo(0.5, -0.5);
  shape.lineTo(0.5, 0.5);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, steps: 1 });
  geo.rotateY(-Math.PI / 2);
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

function createSkyDome(radius: number, isNight: boolean): { mesh: THREE.Mesh; geo: THREE.BufferGeometry; mat: THREE.ShaderMaterial } {
  const geo = new THREE.SphereGeometry(radius, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uNight: { value: isNight ? 1.0 : 0.0 },
      uTime: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uNight;
      uniform float uTime;
      varying vec3 vDir;
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        float h = clamp(vDir.y, -0.2, 1.0);
        vec3 dayZenith = vec3(0.11, 0.34, 0.82);
        vec3 dayMid = vec3(0.36, 0.68, 0.96);
        vec3 dayHoriz = vec3(0.72, 0.89, 0.99);
        vec3 dayCol = mix(dayHoriz, dayMid, smoothstep(-0.02, 0.25, h));
        dayCol = mix(dayCol, dayZenith, smoothstep(0.22, 0.88, h));

        vec3 nightZenith = vec3(0.02, 0.04, 0.11);
        vec3 nightHoriz = vec3(0.08, 0.14, 0.28);
        vec3 nightCol = mix(nightHoriz, nightZenith, smoothstep(0.0, 0.75, h));

        vec3 col = mix(dayCol, nightCol, uNight);

        if (vDir.y > 0.04) {
          vec2 uv = vDir.xz / (vDir.y + 0.24) * 1.45 + vec2(uTime * 0.012, uTime * 0.005);
          float c = noise(uv) * 0.65 + noise(uv * 2.3) * 0.35;
          float cloudMask = smoothstep(0.56, 0.82, c) * smoothstep(0.04, 0.22, vDir.y);
          vec3 cloudCol = mix(vec3(0.98, 0.99, 1.0), vec3(0.18, 0.24, 0.38), uNight);
          col = mix(col, cloudCol, cloudMask * (1.0 - uNight * 0.45) * 0.65);
        }

        vec3 sunDir = normalize(vec3(0.52, 0.72, 0.45));
        float sunDot = max(0.0, dot(normalize(vDir), sunDir));
        float disc = smoothstep(0.9965, 0.9985, sunDot);
        float halo = pow(sunDot, 22.0);
        col += mix(vec3(1.0, 0.92, 0.72), vec3(0.65, 0.78, 1.0), uNight) * (halo * 0.32 + disc * 0.9);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return { mesh, geo, mat };
}

function buildFallbackShowcaseParts(): CompactPart[] {
  const parts: CompactPart[] = [
    [0, -2, 0, 140, 4, 140, 0, 0, 0, 1, 0x334155, 1, 7, 0, 1],
    [0, 0.5, 0, 12, 1, 12, 0, 0, 0, 1, 0x2563eb, 1, 1, 0, 1 | (PartRole.Spawn << 1)],
  ];
  for (let i = 0; i < 10; i++) {
    const z = -14 - i * 11;
    const y = 2 + i * 2.2;
    const x = Math.sin(i * 0.8) * 7;
    const isCkpt = i === 4;
    const isWin = i === 9;
    const role = isWin ? PartRole.Win : isCkpt ? PartRole.Checkpoint : PartRole.Normal;
    const col = isWin ? 0x10b981 : isCkpt ? 0xf59e0b : 0x38bdf8;
    parts.push([x, y, z, 8, 1.5, 8, 0, 0, 0, 1, col, 1, isWin || isCkpt ? 2 : 0, 0, 1 | (role << 1)]);
  }
  return parts;
}

function matGroupKey(matCode: number, role: PartRole): string {
  if (role === PartRole.Killbrick) return 'kill';
  if (role === PartRole.Win) return 'win';
  if (role === PartRole.Checkpoint) return 'ckpt';
  if (role === PartRole.Pad) return 'pad';
  if (matCode === 2) return 'neon';
  if (matCode === 0) return 'studs';
  if (matCode === 3 || matCode === 4) return 'wood';
  if (matCode === 9 || matCode === 11) return 'brick';
  if (matCode === 12 || matCode === 13 || matCode === 14 || matCode === 15) return 'metal';
  if (matCode === 6 || matCode === 7 || matCode === 8 || matCode === 10 || matCode === 16 || matCode === 17 || matCode === 18) return 'stone';
  return 'smooth';
}

const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _dummyMatrix = new THREE.Matrix4();
const _dummyPos = new THREE.Vector3();
const _dummyScale = new THREE.Vector3();
const _dummyQuat = new THREE.Quaternion();
const _dummyColor = new THREE.Color();
const _muzzlePos = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _targetFogColor = new THREE.Color();
const _targetSkyColor = new THREE.Color();
const _tmpVec = new THREE.Vector3();
const _kDir = new THREE.Vector3();
const _lockVec = new THREE.Vector3();

export const RobloxViewport: React.FC<RobloxViewportProps> = ({
  game,
  avatarConfig,
  settings,
  btrSettings,
  rpgState,
  totalCoins,
  onUpdateSettings,
  onUpdateBtrSettings,
  onUpdateRpg,
  onSpendCoins,
  onOpenAvatarStudio,
  onExit,
  onCoinCollected,
  onGameCompleted,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const isOmegaWorld = game.id === OMEGA_WORLD_ID;

  const [escOpen, setEscOpen] = useState(false);
  const [escTab, setEscTab] = useState<'menu' | 'settings' | 'controls'>('menu');
  const [rpgModalTab, setRpgModalTab] = useState<RpgModalTab | null>(null);
  const [btrExplorerOpen, setBtrExplorerOpen] = useState(false);
  const [hudHidden, setHudHidden] = useState(false);
  const [chatOpen, setChatOpen] = useState(true);
  const [emoteMenuOpen, setEmoteMenuOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(true);
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatMsg[]>([
    { id: 1, sender: 'Hệ thống', text: `Đã nạp ${game.title} (${game.renderedParts.toLocaleString('vi-VN')} khối 3D).`, system: true },
    { id: 2, sender: 'Chiến đấu', text: 'Click Trái: Combo, [F]: Đòn nặng, [Q]: Lướt né, Chuột Phải: Parry, [Z/X/C/V/R]: Kỹ năng!', system: true },
  ]);

  const [equippedGear, setEquippedGear] = useState<GearType>('sword');
  const [activeEmote, setActiveEmote] = useState<EmoteType>('none');
  const [shiftLock, setShiftLock] = useState(settings.shiftLockEnabled);
  const [muted, setMuted] = useState(soundEngine.muted);
  const [fpsDisplay, setFpsDisplay] = useState({ fps: 0, ms: 0, calls: 0 });
  const [telemetry, setTelemetry] = useState<EngineTelemetrySnapshot>({
    fps: 0,
    ms: 0,
    calls: 0,
    triangles: 0,
    geometries: 0,
    textures: 0,
    programs: 0,
  });
  const [elapsedSec, setElapsedSec] = useState(0);
  const [checkpointsHit, setCheckpointsHit] = useState(0);
  const [coinsHit, setCoinsHit] = useState(0);
  const [kills, setKills] = useState(0);

  const initialStats = computePlayerStats(rpgState);
  const [playerHp, setPlayerHp] = useState(initialStats.maxHp);
  const [playerMaxHp, setPlayerMaxHp] = useState(initialStats.maxHp);
  const [playerMp, setPlayerMp] = useState(initialStats.maxMp);
  const [playerMaxMp, setPlayerMaxMp] = useState(initialStats.maxMp);
  const [playerStamina, setPlayerStamina] = useState(100);
  const [skillCooldowns, setSkillCooldowns] = useState<Record<string, number>>({});
  const [comboHud, setComboHud] = useState(0);
  const [isGlidingHud, setIsGlidingHud] = useState(false);

  const [bossHud, setBossHud] = useState<BossHudInfo | null>(null);
  const [currentBiomeId, setCurrentBiomeId] = useState<BiomeId>('kingdom_of_dawn');
  const [discoveryBanner, setDiscoveryBanner] = useState<{ name: string; subtitle: string; lore: string } | null>(null);
  const [nearbyNpc, setNearbyNpc] = useState<WorldNpcPoint | null>(null);
  const [nearbyPortalName, setNearbyPortalName] = useState<string | null>(null);
  const [nearbyChest, setNearbyChest] = useState<WorldChestPoint | null>(null);
  const [nearbyShrine, setNearbyShrine] = useState<WorldShrinePoint | null>(null);
  const [lockedTargetHud, setLockedTargetHud] = useState<{
    id: number;
    name: string;
    level: number;
    hp: number;
    maxHp: number;
    x: number;
    y: number;
  } | null>(null);
  const [activeNpcDialog, setActiveNpcDialog] = useState<WorldNpcPoint | null>(null);

  const [dmgPopups, setDmgPopups] = useState<DamagePopup[]>([]);
  const [minimapData, setMinimapData] = useState<{ yaw: number; dots: MinimapDot[] }>({ yaw: 0, dots: [] });

  const [damageFlash, setDamageFlash] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [wonTime, setWonTime] = useState<number | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const gearRef = useRef<GearType>(equippedGear);
  const emoteRef = useRef<EmoteType>(activeEmote);
  const shiftLockRef = useRef<boolean>(shiftLock);
  const settingsRef = useRef<EngineSettings>(settings);
  const escOpenRef = useRef<boolean>(escOpen);
  const modalOpenRef = useRef<boolean>(false);
  const rpgRef = useRef<RpgState>(rpgState);
  const totalCoinsRef = useRef<number>(totalCoins);
  const onUpdateRpgRef = useRef(onUpdateRpg);
  const onSpendCoinsRef = useRef(onSpendCoins);

  const respawnTriggerRef = useRef<(() => void) | null>(null);
  const spawnWaveTriggerRef = useRef<(() => void) | null>(null);
  const castSkillTriggerRef = useRef<((idx: number) => void) | null>(null);
  const dashTriggerRef = useRef<(() => void) | null>(null);
  const heavyTriggerRef = useRef<(() => void) | null>(null);
  const parryTriggerRef = useRef<(() => void) | null>(null);
  const hpPotionTriggerRef = useRef<(() => void) | null>(null);
  const mpPotionTriggerRef = useRef<(() => void) | null>(null);
  const lockOnTriggerRef = useRef<(() => void) | null>(null);
  const teleportTriggerRef = useRef<((biomeId: BiomeId) => void) | null>(null);
  const teleportToPosTriggerRef = useRef<((pos: [number, number, number], label: string) => void) | null>(null);
  const applySettingsRef = useRef<((s: EngineSettings) => void) | null>(null);
  const applyGearVisualRef = useRef<((g: GearType) => void) | null>(null);
  const applyRpgVisualRef = useRef<((cid: CharacterClassId, weaponColorHex?: number) => void) | null>(null);
  const touchMoveRef = useRef({ x: 0, y: 0, jump: false });
  const chatInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    gearRef.current = equippedGear;
    applyGearVisualRef.current?.(equippedGear);
  }, [equippedGear]);

  useEffect(() => { emoteRef.current = activeEmote; }, [activeEmote]);
  useEffect(() => { shiftLockRef.current = shiftLock; }, [shiftLock]);
  useEffect(() => {
    settingsRef.current = settings;
    applySettingsRef.current?.(settings);
  }, [settings]);
  useEffect(() => { escOpenRef.current = escOpen; }, [escOpen]);
  useEffect(() => {
    modalOpenRef.current = Boolean(rpgModalTab || activeNpcDialog || btrExplorerOpen);
  }, [rpgModalTab, activeNpcDialog, btrExplorerOpen]);
  useEffect(() => { rpgRef.current = rpgState; }, [rpgState]);
  useEffect(() => {
    const wRarity = rpgState.equipped.weapon?.rarity;
    const wHex = wRarity && wRarity !== 'common'
      ? parseInt(RARITY_META[wRarity].color.replace('#', ''), 16)
      : undefined;
    applyRpgVisualRef.current?.(rpgState.classId, wHex);
  }, [rpgState.classId, rpgState.equipped.weapon?.rarity]);
  useEffect(() => { totalCoinsRef.current = totalCoins; }, [totalCoins]);
  useEffect(() => { onUpdateRpgRef.current = onUpdateRpg; }, [onUpdateRpg]);
  useEffect(() => { onSpendCoinsRef.current = onSpendCoins; }, [onSpendCoins]);

  const pushChat = (sender: string, text: string, system = false) => {
    setChatMessages((prev) => [...prev.slice(-18), { id: Date.now() + Math.random(), sender, text, system }]);
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const showToast = (msg: string) => {
      setToast(msg);
      window.setTimeout(() => {
        setToast((prev) => (prev === msg ? null : prev));
      }, 2500);
    };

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
      antialias: !isSoftwareGl && settingsRef.current.graphics !== 'ultra_fps',
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.98;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => { e.preventDefault(); setContextLost(true); };
    const onContextRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    const isNight = game.lighting.clockTime < 6 || game.lighting.clockTime > 19;
    const skyColorHex = isNight ? 0x0f172a : 0x7dd3fc;
    scene.background = new THREE.Color(skyColorHex);

    const boundsSpan = Math.max(400, game.bounds[3] - game.bounds[0], game.bounds[5] - game.bounds[2]);
    scene.fog = new THREE.Fog(
      skyColorHex,
      Math.max(520, boundsSpan * 0.72),
      Math.max(2400, boundsSpan * 2.4)
    );

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.34;
    pmremGenerator.dispose();

    const skyDome = createSkyDome(Math.max(3600, boundsSpan * 1.9), isNight);
    scene.add(skyDome.mesh);

    const camera = new THREE.PerspectiveCamera(
      settingsRef.current.fov,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.3,
      Math.max(4500, boundsSpan * 2.2)
    );

    const hemiLight = new THREE.HemisphereLight(isNight ? 0x64748b : 0xe0f2fe, 0x1e293b, isNight ? 0.55 : 0.62);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(isNight ? 0x93c5fd : 0xfff5e0, isNight ? 0.95 : 1.45);
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 260;
    const d = 95;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight, keyLight.target);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.35);
    rimLight.position.set(-80, 50, -90);
    scene.add(rimLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const matBank = createMaterialBank();

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const sphereGeo = new THREE.SphereGeometry(0.5, 14, 10);
    const cylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 14);
    const wedgeGeo = createWedgeGeometry();
    const extraGeos: THREE.BufferGeometry[] = [boxGeo, sphereGeo, cylGeo, wedgeGeo];
    const extraMats: THREE.Material[] = [];

    const activeParts = game.parts.length > 0 ? game.parts : buildFallbackShowcaseParts();
    const spawnInitial = game.spawns[0] ?? [0, 6, 0];

    const floorY = isOmegaWorld ? -22 : Math.min(game.bounds[1] - 8, spawnInitial[1] - 65);
    const waterGeo = new THREE.PlaneGeometry(Math.max(4000, boundsSpan * 2.5), Math.max(4000, boundsSpan * 2.5));
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0x0f2544 : 0x1e6091,
      roughness: 0.25,
      metalness: 0.22,
      transparent: isOmegaWorld,
      opacity: isOmegaWorld ? 0.78 : 1,
    });
    const waterFloor = new THREE.Mesh(waterGeo, waterMat);
    waterFloor.position.set(spawnInitial[0], isOmegaWorld ? -0.5 : floorY, spawnInitial[2]);
    scene.add(waterFloor);
    extraGeos.push(waterGeo);
    extraMats.push(waterMat);

    // HIGH-FPS BATCHED INSTANCED WORLD BUILDER
    const worldGroup = new THREE.Group();
    const instancedBuckets = new Map<
      string,
      { shape: number; matCode: number; role: PartRole; neonColor?: number; items: CompactPart[] }
    >();
    const transparentParts: CompactPart[] = [];
    const beaconMeshes: THREE.Mesh[] = [];
    const beaconGeo = new THREE.CylinderGeometry(1.8, 1.8, 7, 14, 1, true);
    extraGeos.push(beaconGeo);

    for (let i = 0; i < activeParts.length; i++) {
      const cp = activeParts[i];
      const matCode = cp[12];
      const tr = cp[13];
      const role = ((cp[14] >> 1) & 15) as PartRole;
      const isGlass = matCode === 20 || matCode === 19 || matCode === 21 || tr > 0.04;

      if (isGlass) {
        transparentParts.push(cp);
      } else {
        const shape = cp[11] === 0 || cp[11] === 2 || cp[11] === 3 ? cp[11] : 1;
        const gk = matGroupKey(matCode, role);
        const isNeonNormal = gk === 'neon';
        const key = isNeonNormal ? `${shape}_neon_${cp[10]}` : `${shape}_${gk}`;
        let bucket = instancedBuckets.get(key);
        if (!bucket) {
          bucket = { shape, matCode, role, neonColor: isNeonNormal ? cp[10] : undefined, items: [] };
          instancedBuckets.set(key, bucket);
        }
        bucket.items.push(cp);
      }

      if (role === PartRole.Win || role === PartRole.Checkpoint) {
        const bMat = new THREE.MeshBasicMaterial({
          color: role === PartRole.Win ? 0x10b981 : 0xf59e0b,
          transparent: true,
          opacity: 0.34,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        extraMats.push(bMat);
        const beacon = new THREE.Mesh(beaconGeo, bMat);
        beacon.position.set(cp[0], cp[1] + cp[4] * 0.5 + 3.5, cp[2]);
        worldGroup.add(beacon);
        beaconMeshes.push(beacon);
      }
    }

    const instancedMeshes: THREE.InstancedMesh[] = [];
    for (const bucket of instancedBuckets.values()) {
      const geo =
        bucket.shape === 0 ? sphereGeo :
        bucket.shape === 2 ? cylGeo :
        bucket.shape === 3 ? wedgeGeo : boxGeo;

      const baseColorInt = bucket.neonColor !== undefined ? bucket.neonColor : 0xffffff;
      const baseMat = matBank.getMaterial(bucket.matCode, baseColorInt, 0, bucket.role, maxAniso);
      const im = new THREE.InstancedMesh(geo, baseMat, bucket.items.length);

      for (let i = 0; i < bucket.items.length; i++) {
        const cp = bucket.items[i];
        _dummyPos.set(cp[0], cp[1], cp[2]);
        _dummyScale.set(cp[3], cp[4], cp[5]);
        _dummyQuat.set(cp[6], cp[7], cp[8], cp[9]);
        _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
        im.setMatrixAt(i, _dummyMatrix);

        if (bucket.neonColor !== undefined) {
          _dummyColor.setHex(0xffffff);
        } else if (bucket.role === PartRole.Killbrick) {
          _dummyColor.setHex(cp[10]).lerp(new THREE.Color(0xef4444), 0.35);
        } else {
          _dummyColor.setHex(cp[10]);
        }
        im.setColorAt(i, _dummyColor);
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      worldGroup.add(im);
      instancedMeshes.push(im);
    }

    for (let i = 0; i < transparentParts.length; i++) {
      const cp = transparentParts[i];
      const [x, y, z, sx, sy, sz, qx, qy, qz, qw, col, shape, matCode, tr, flags] = cp;
      const role = ((flags >> 1) & 15) as PartRole;
      const geo = shape === 0 ? sphereGeo : shape === 2 ? cylGeo : shape === 3 ? wedgeGeo : boxGeo;
      const mat = matBank.getMaterial(matCode, col, tr, role, maxAniso);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      mesh.scale.set(sx, sy, sz);
      mesh.quaternion.set(qx, qy, qz, qw);
      worldGroup.add(mesh);
    }
    scene.add(worldGroup);

    // Collectible Blox Coins
    const coinGeo = new THREE.CylinderGeometry(1.1, 1.1, 0.34, 16);
    coinGeo.rotateX(Math.PI / 2);
    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      roughness: 0.2,
      metalness: 0.88,
    });
    extraGeos.push(coinGeo);
    extraMats.push(coinMat);

    interface CoinObj { mesh: THREE.Mesh; pos: THREE.Vector3; collected: boolean }
    const coins: CoinObj[] = [];
    const candidateParts = activeParts.filter((p) => p[3] >= 3 && p[5] >= 3 && p[4] <= 18);
    const step = Math.max(1, Math.floor(candidateParts.length / 14));
    for (let i = 0; i < candidateParts.length && coins.length < 14; i += step) {
      const p = candidateParts[i];
      const cx = p[0], cy = p[1] + p[4] * 0.5 + 2.4, cz = p[2];
      if (Math.hypot(cx - spawnInitial[0], cz - spawnInitial[2]) < 4) continue;
      const cm = new THREE.Mesh(coinGeo, coinMat);
      cm.position.set(cx, cy, cz);
      scene.add(cm);
      coins.push({ mesh: cm, pos: new THREE.Vector3(cx, cy, cz), collected: false });
    }

    // Combat & Blaster Projectiles Pool
    const ballGeo = new THREE.SphereGeometry(0.55, 10, 8);
    extraGeos.push(ballGeo);
    interface Projectile {
      mesh: THREE.Mesh;
      vel: THREE.Vector3;
      life: number;
      damage: number;
      aoeRadius: number;
      color: number;
      status?: 'burn' | 'freeze' | 'stun' | 'bleed';
      gravity: number;
    }
    const projectiles: Projectile[] = [];
    const paintColors = [0x38bdf8, 0xf43f5e, 0xfbbf24, 0x10b981, 0xa855f7];

    // 6-Block "OOF" Death Shatter Pieces
    const oofGroup = new THREE.Group();
    oofGroup.visible = false;
    scene.add(oofGroup);
    const oofSpecs = [
      { size: [1.3, 1.2, 1.3], color: avatarConfig.skinColor, offset: [0, 4.6, 0], v: [-2, 18, -3] },
      { size: [2.0, 2.0, 1.0], color: avatarConfig.shirtColor, offset: [0, 3.0, 0], v: [2, 14, 3] },
      { size: [0.9, 1.9, 0.9], color: avatarConfig.skinColor, offset: [-1.5, 3.0, 0], v: [-11, 15, 4] },
      { size: [0.9, 1.9, 0.9], color: avatarConfig.skinColor, offset: [1.5, 3.0, 0], v: [11, 16, -2] },
      { size: [0.95, 2.0, 0.95], color: avatarConfig.pantsColor, offset: [-0.5, 1.0, 0], v: [-6, 12, -8] },
      { size: [0.95, 2.0, 0.95], color: avatarConfig.pantsColor, offset: [0.5, 1.0, 0], v: [6, 13, 8] },
    ];
    const oofPieces = oofSpecs.map((sp) => {
      const g = new THREE.BoxGeometry(sp.size[0], sp.size[1], sp.size[2]);
      const m = new THREE.MeshStandardMaterial({ color: sp.color, roughness: 0.45 });
      extraGeos.push(g);
      extraMats.push(m);
      const mesh = new THREE.Mesh(g, m);
      oofGroup.add(mesh);
      return { mesh, offset: sp.offset, vel: new THREE.Vector3(...sp.v), spin: new THREE.Vector3(sp.v[0] * 0.5, sp.v[2] * 0.4, sp.v[1] * 0.3) };
    });

    // Physics, VFX, Avatar, Living Open World & Boss AI Monsters
    const physics = new WorldPhysics(activeParts);
    const vfx = createVfxManager(scene);
    const avatar = createRobloxAvatar(avatarConfig, maxAniso, !isSoftwareGl);
    scene.add(avatar.root);
    applyGearVisualRef.current = (g) => avatar.setGear(g);
    applyRpgVisualRef.current = (cid, wCol) => avatar.setRpgVisual(cid, wCol);
    avatar.setGear(gearRef.current);
    {
      const wRarity = rpgRef.current.equipped.weapon?.rarity;
      const wHex = wRarity && wRarity !== 'common'
        ? parseInt(RARITY_META[wRarity].color.replace('#', ''), 16)
        : undefined;
      avatar.setRpgVisual(rpgRef.current.classId, wHex);
    }

    const monsterManager = createMonsterManager(scene, game, activeParts, spawnInitial, !isSoftwareGl, vfx);
    const livingWorld = createLivingOpenWorld(
      scene,
      isOmegaWorld,
      spawnInitial,
      floorY,
      !isSoftwareGl,
      rpgRef.current.openedChests
    );
    const worldDecor = isOmegaWorld
      ? { update: () => {}, dispose: () => {} }
      : createWorldDecor(scene, game, activeParts, spawnInitial, floorY);

    extraGeos.push(skyDome.geo);
    extraMats.push(skyDome.mat);

    // Contact shadow
    const shadowGeo = new THREE.PlaneGeometry(3.2, 3.2);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: matBank.getContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.5,
    });
    const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    scene.add(contactShadow);
    extraGeos.push(shadowGeo);
    extraMats.push(shadowMat);

    // Dynamic quality settings applier
    const applySettings = (s: EngineSettings) => {
      camera.fov = s.fov;
      camera.updateProjectionMatrix();

      if (isSoftwareGl) {
        renderer.setPixelRatio(1);
        renderer.shadowMap.enabled = false;
        renderer.shadowMap.autoUpdate = false;
        keyLight.castShadow = false;
      } else if (s.graphics === 'ultra_fps') {
        renderer.setPixelRatio(1);
        renderer.shadowMap.enabled = false;
        renderer.shadowMap.autoUpdate = false;
        keyLight.castShadow = false;
        waterFloor.receiveShadow = false;
        instancedMeshes.forEach((im) => { im.castShadow = false; im.receiveShadow = false; });
      } else if (s.graphics === 'balanced') {
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.autoUpdate = false;
        renderer.shadowMap.needsUpdate = true;
        keyLight.castShadow = true;
        waterFloor.receiveShadow = true;
        instancedMeshes.forEach((im) => { im.castShadow = false; im.receiveShadow = true; });
      } else {
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.autoUpdate = false;
        renderer.shadowMap.needsUpdate = true;
        keyLight.castShadow = true;
        waterFloor.receiveShadow = true;
        instancedMeshes.forEach((im) => { im.castShadow = im.count < 900; im.receiveShadow = true; });
      }
    };
    applySettingsRef.current = applySettings;
    applySettings(settingsRef.current);
    soundEngine.startAdaptiveMusic();

    // Gameplay & RPG Combat State
    const playerPos = new THREE.Vector3(spawnInitial[0], spawnInitial[1], spawnInitial[2]);
    const playerVel = new THREE.Vector3(0, 0, 0);
    const activeCheckpoint = new THREE.Vector3(spawnInitial[0], spawnInitial[1], spawnInitial[2]);
    const visitedCheckpoints = new Set<number>();

    let hasWon = false;
    let grounded = false;
    let wasGrounded = false;
    let climbing = false;
    let airJumpsLeft = 1;
    let gliding = false;
    let coyoteTimer = 0;
    let jumpBuffer = 0;
    let swingTimer = 0;
    let stepAccum = 0;
    let boostTimer = 0;
    let oofTimer = 0;
    let respawnCooldown = 0;
    let elapsed = 0;
    let lastShownSec = 0;

    // RPG Action Timers
    let comboStep = 0;
    let comboResetTimer = 0;
    let attackCooldown = 0;
    let heavyCooldown = 0;
    let dashCooldown = 0;
    let parryTimer = 0;
    let parryCooldown = 0;
    let iframeTimer = 0;
    let shieldTimer = 0;
    let combatMoodTimer = 0;
    let camShake = 0;
    const skillCdMap: Record<string, number> = {};

    let yaw = 0;
    let pitch = 0.34;
    let camDist = 17;
    let isDragging = false;
    let dragDist = 0;
    let lastPointerX = 0;
    let lastPointerY = 0;
    const keys: Record<string, boolean> = {};

    const startStats = computePlayerStats(rpgRef.current);
    let hpVal = startStats.maxHp;
    let mpVal = startStats.maxMp;
    let staminaVal = 100;
    let hpRegenDelay = 0;
    let hudSyncTimer = 0;
    let lastBossSeenName = '';
    let lastBiomeId: BiomeId = 'kingdom_of_dawn';
    let nearNpcLocal: WorldNpcPoint | null = null;
    let nearPortalLocal: string | null = null;
    let nearChestLocal: WorldChestPoint | null = null;
    let nearShrineLocal: WorldShrinePoint | null = null;
    let lockedMonsterId: number | null = null;
    let popupIdCounter = 1;

    const spawnDamagePopup = (
      worldPos: THREE.Vector3,
      text: string,
      opts: { crit?: boolean; heal?: boolean; parry?: boolean } = {}
    ) => {
      _projVec.copy(worldPos);
      _projVec.y += 3.2;
      _projVec.project(camera);
      if (_projVec.z > 1) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      const sx = (_projVec.x * 0.5 + 0.5) * w + (Math.random() - 0.5) * 28;
      const sy = (-_projVec.y * 0.5 + 0.5) * h + (Math.random() - 0.5) * 16;
      const id = popupIdCounter++;
      setDmgPopups((prev) => [...prev.slice(-10), { id, text, x: sx, y: sy, ...opts }]);
      window.setTimeout(() => {
        setDmgPopups((prev) => prev.filter((p) => p.id !== id));
      }, 820);
    };

    const awardKillRewards = (m: ActiveMonster) => {
      soundEngine.playCoin();
      const xpGain = m.isBoss ? 90 + m.level * 12 : 24 + m.level * 5;
      const coinGain = m.isBoss ? 30 + m.level * 2 : 6 + Math.floor(m.level * 0.5);
      const essenceGain = m.isBoss ? 4 : Math.random() < 0.48 ? 1 : 0;

      // Loot drop roll
      let droppedTemplateId: string | null = null;
      if (m.isBoss || Math.random() < 0.25) {
        const pool = ITEM_TEMPLATES.filter((t) =>
          m.isBoss
            ? t.rarity === 'rare' || t.rarity === 'epic' || (m.level >= 20 && t.rarity === 'legendary')
            : t.rarity === 'common' || t.rarity === 'rare'
        );
        if (pool.length > 0) {
          droppedTemplateId = pool[Math.floor(Math.random() * pool.length)].id;
        }
      }

      setKills((k) => k + 1);
      setCoinsHit((c) => c + coinGain);
      onCoinCollected(coinGain);

      let leveledUpTo: number | null = null;
      let questCompletedTitle: string | null = null;
      let droppedName: string | null = null;

      onUpdateRpgRef.current((prev) => {
        let level = prev.level;
        let xp = prev.xp + xpGain;
        let statPoints = prev.statPoints;
        let skillPoints = prev.skillPoints;
        while (xp >= xpRequiredForLevel(level)) {
          xp -= xpRequiredForLevel(level);
          level += 1;
          statPoints += 3;
          skillPoints += 1;
          leveledUpTo = level;
        }

        const nextInv = [...prev.inventory];
        if (droppedTemplateId && nextInv.length < 36) {
          const item = createItemFromTemplate(droppedTemplateId, m.isBoss ? Math.min(3, Math.ceil(m.level / 15)) : 1);
          nextInv.push(item);
          droppedName = item.name;
        }

        // Update quests
        const nextQuestProgress = { ...prev.questProgress };
        const nextCompleted = [...prev.completedQuests];
        let bonusXp = 0;
        let bonusCoins = 0;
        let nextActiveQuest = prev.activeQuestId;

        for (const q of STORY_QUESTS) {
          if (nextCompleted.includes(q.id)) continue;
          if (q.targetType === 'kill_any' || (q.targetType === 'kill_boss' && m.isBoss)) {
            const val = (nextQuestProgress[q.id] ?? 0) + 1;
            nextQuestProgress[q.id] = val;
            if (val >= q.targetValue) {
              nextCompleted.push(q.id);
              bonusXp += q.rewardXp;
              bonusCoins += q.rewardCoins;
              questCompletedTitle = q.title;
              if (q.rewardItemTemplateId && nextInv.length < 36) {
                nextInv.push(createItemFromTemplate(q.rewardItemTemplateId, 1));
              }
            }
          }
        }

        if (bonusXp > 0) {
          xp += bonusXp;
          while (xp >= xpRequiredForLevel(level)) {
            xp -= xpRequiredForLevel(level);
            level += 1;
            statPoints += 3;
            skillPoints += 1;
            leveledUpTo = level;
          }
        }
        if (bonusCoins > 0) {
          window.setTimeout(() => onCoinCollected(bonusCoins), 10);
        }

        if (nextCompleted.includes(nextActiveQuest)) {
          const nextUnfinished = STORY_QUESTS.find((q) => !nextCompleted.includes(q.id));
          if (nextUnfinished) nextActiveQuest = nextUnfinished.id;
        }

        const totalBossesDefeated = prev.totalBossesDefeated + (m.isBoss ? 1 : 0);
        const defeatedBosses =
          m.isBoss && !prev.defeatedBosses.includes(m.name)
            ? [...prev.defeatedBosses, m.name]
            : prev.defeatedBosses;
        const unlockedTitles = [...prev.unlockedTitles];
        if (totalBossesDefeated >= 1 && !unlockedTitles.includes('Thợ Săn Boss')) unlockedTitles.push('Thợ Săn Boss');
        if (totalBossesDefeated >= 5 && !unlockedTitles.includes('Sát Thủ Khổng Lồ')) unlockedTitles.push('Sát Thủ Khổng Lồ');
        if (totalBossesDefeated >= 10 && !unlockedTitles.includes('Huyền Thoại Omega')) unlockedTitles.push('Huyền Thoại Omega');

        return {
          ...prev,
          level,
          xp,
          statPoints,
          skillPoints,
          inventory: nextInv,
          essences: prev.essences + essenceGain,
          questProgress: nextQuestProgress,
          completedQuests: nextCompleted,
          activeQuestId: nextActiveQuest,
          totalBossesDefeated,
          defeatedBosses,
          totalKills: prev.totalKills + 1,
          unlockedTitles,
        };
      });

      if (leveledUpTo) {
        soundEngine.playLevelUp();
        const st = computePlayerStats(rpgRef.current);
        hpVal = st.maxHp;
        mpVal = st.maxMp;
        vfx.spawnShockwave(playerPos, 14, 0xfbbf24, 0.65);
        _tmpVec.set(playerPos.x, playerPos.y + 3, playerPos.z);
        vfx.spawnBurst(_tmpVec, 0xfde047, 22, 24, 1.3);
        showToast(`THĂNG CẤP LV.${leveledUpTo}! (+3 Điểm Thuộc Tính, +1 Điểm Kỹ Năng)`);
      } else if (questCompletedTitle) {
        soundEngine.playWin();
        showToast(`Hoàn thành nhiệm vụ "${questCompletedTitle}"!`);
      } else if (droppedName) {
        showToast(
          m.isBoss
            ? `Hạ BOSS ${m.name}! +${xpGain} XP, +${coinGain} Xu & Nhặt [${droppedName}]`
            : `Hạ ${m.name}! +${xpGain} XP & Nhặt [${droppedName}]`
        );
      } else {
        showToast(
          m.isBoss
            ? `Hạ BOSS ${m.name}! (+${xpGain} XP, +${coinGain} Xu, +${essenceGain} Tinh Hoa)`
            : `Hạ ${m.name}! (+${xpGain} XP, +${coinGain} Xu)`
        );
      }
    };

    const triggerOofRespawn = (reason?: string) => {
      if (oofTimer > 0) return;
      oofTimer = 0.68;
      const st = computePlayerStats(rpgRef.current);
      hpVal = st.maxHp;
      mpVal = st.maxMp;
      setPlayerHp(st.maxHp);
      setPlayerMp(st.maxMp);
      avatar.root.visible = false;
      oofGroup.visible = true;
      oofPieces.forEach((p) => {
        p.mesh.position.set(playerPos.x + p.offset[0], playerPos.y + p.offset[1], playerPos.z + p.offset[2]);
        p.mesh.rotation.set(0, 0, 0);
      });
      soundEngine.playOof();
      if (reason) showToast(reason);
    };

    respawnTriggerRef.current = () => triggerOofRespawn('Oof! Đang hồi sinh tại điểm lưu...');
    spawnWaveTriggerRef.current = () => {
      monsterManager.spawnWaveAroundPlayer(playerPos, 6);
      soundEngine.playBoost();
      showToast('Đã triệu hồi thêm Boss Khổng Lồ & Quái vật quanh bạn!');
    };

    teleportTriggerRef.current = (biomeId: BiomeId) => {
      const b = ETERNAL_BIOMES.find((x) => x.id === biomeId);
      if (!b) return;
      playerPos.set(b.center[0] + 18, b.baseY + 4, b.center[1] + 24);
      playerVel.set(0, 0, 0);
      activeCheckpoint.copy(playerPos);
      vfx.spawnShockwave(playerPos, 11, b.accentColor, 0.55);
      _tmpVec.set(playerPos.x, playerPos.y + 3, playerPos.z);
      vfx.spawnBurst(_tmpVec, b.accentColor, 18, 20, 1.1);
      soundEngine.playCheckpoint();
      setRpgModalTab(null);
      showToast(`Dịch chuyển tới ${b.name}!`);
    };

    teleportToPosTriggerRef.current = (pos: [number, number, number], label: string) => {
      playerPos.set(pos[0], pos[1], pos[2]);
      playerVel.set(0, 0, 0);
      activeCheckpoint.copy(playerPos);
      vfx.spawnShockwave(playerPos, 9, 0xfbbf24, 0.5);
      _tmpVec.set(playerPos.x, playerPos.y + 2.5, playerPos.z);
      vfx.spawnBurst(_tmpVec, 0x38bdf8, 16, 18, 1.0);
      soundEngine.playCheckpoint();
      showToast(`Dịch chuyển tới ${label}`);
    };

    const getLockedMonster = (): ActiveMonster | null => {
      if (lockedMonsterId === null) return null;
      const found = monsterManager.monsters.find((m) => m.id === lockedMonsterId && m.deadTimer <= 0);
      return found ?? null;
    };

    const fireElementalProjectile = (
      speed: number,
      damage: number,
      aoeRadius: number,
      color: number,
      status?: 'burn' | 'freeze' | 'stun' | 'bleed',
      gravity = 24
    ) => {
      avatar.getMuzzleWorldPosition(_muzzlePos);
      const pMat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, roughness: 0.2 });
      extraMats.push(pMat);
      const bm = new THREE.Mesh(ballGeo, pMat);
      bm.position.copy(_muzzlePos);
      scene.add(bm);

      const locked = getLockedMonster();
      const dir = new THREE.Vector3();
      if (locked) {
        dir.set(
          locked.pos.x - _muzzlePos.x,
          locked.pos.y + 2.2 * locked.scale - _muzzlePos.y,
          locked.pos.z - _muzzlePos.z
        ).normalize();
      } else {
        dir.set(-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch) * 0.55 + 0.1, -Math.cos(yaw) * Math.cos(pitch)).normalize();
      }
      projectiles.push({ mesh: bm, vel: dir.multiplyScalar(speed), life: 2.5, damage, aoeRadius, color, status, gravity });
    };

    const hitMonstersInArc = (
      origin: THREE.Vector3,
      forwardX: number,
      forwardZ: number,
      range: number,
      minDot: number,
      damageBase: number,
      status?: 'burn' | 'freeze' | 'stun' | 'bleed',
      isHeavy = false
    ): number => {
      const st = computePlayerStats(rpgRef.current);
      let hits = 0;
      for (const m of monsterManager.monsters) {
        if (m.deadTimer > 0) continue;
        const dx = m.pos.x - origin.x;
        const dz = m.pos.z - origin.z;
        const dist = Math.hypot(dx, dz);
        if (dist < range + 2.8 * m.scale && Math.abs(m.pos.y - origin.y) < 7 * m.scale) {
          const dot = dist > 0.01 ? (dx * forwardX + dz * forwardZ) / dist : 1;
          if (dot >= minDot) {
            const isCrit = Math.random() < st.critChance;
            let dmg = Math.round(damageBase * (isCrit ? 1.75 : 1.0));
            if (rpgRef.current.classId === 'demon_hunter' && m.isBoss) {
              dmg = Math.round(dmg * 1.22);
            }
            _kDir.set(dx, 0, dz).normalize();
            const killed = monsterManager.damageMonster(m, dmg, _kDir, status, isHeavy);
            combatMoodTimer = 8;
            hits++;
            _tmpVec.set(m.pos.x, m.pos.y + 1.1 * m.scale, m.pos.z);
            vfx.spawnBurst(_tmpVec, isCrit ? 0xfbbf24 : 0x38bdf8, isCrit ? 10 : 6, 18, 0.9);
            spawnDamagePopup(m.pos, `${dmg}${isCrit ? '!' : ''}`, { crit: isCrit });
            if (killed) awardKillRewards(m);
          }
        }
      }
      return hits;
    };

    const faceLockedTargetIfClose = (maxRange = 22) => {
      const locked = getLockedMonster();
      if (!locked) return;
      const dx = locked.pos.x - playerPos.x;
      const dz = locked.pos.z - playerPos.z;
      if (Math.hypot(dx, dz) <= maxRange) {
        avatar.root.rotation.y = Math.atan2(-dx, -dz);
      }
    };

    const performLightAttack = () => {
      const g = gearRef.current;
      if (g === 'blaster') {
        soundEngine.playBlaster();
        swingTimer = 0.2;
        const st = computePlayerStats(rpgRef.current);
        const col = paintColors[Math.floor(Math.random() * paintColors.length)];
        fireElementalProjectile(95, Math.round(st.atk * 1.25), 4.5, col, undefined, 36);
        return;
      }
      if (attackCooldown > 0) return;
      faceLockedTargetIfClose();
      const st = computePlayerStats(rpgRef.current);
      const isSwm = rpgRef.current.classId === 'swordmaster';
      attackCooldown = isSwm ? 0.24 : 0.3;
      swingTimer = 0.3;
      comboResetTimer = 1.0;

      const mult = comboStep === 2 ? 1.55 : comboStep === 1 ? 1.2 : 1.0;
      const accentHex = parseInt(st.cls.accentColor.replace('#', ''), 16) || 0x38bdf8;
      const fx = -Math.sin(avatar.root.rotation.y);
      const fz = -Math.cos(avatar.root.rotation.y);

      soundEngine.playSword();
      vfx.spawnSlashArc(playerPos, avatar.root.rotation.y, 4.8 + comboStep * 0.6, accentHex, comboStep % 2 === 0 ? 1 : -1);
      const hits = hitMonstersInArc(playerPos, fx, fz, 7.2, -0.25, st.atk * mult, undefined, comboStep === 2);
      if (hits > 0) {
        soundEngine.playBoost();
        if (comboStep === 2) camShake = Math.max(camShake, 0.22);
      }

      comboStep = (comboStep + 1) % 3;
      setComboHud(comboStep === 0 ? 3 : comboStep);
    };

    const performHeavyAttack = () => {
      if (heavyCooldown > 0 || staminaVal < 18) return;
      faceLockedTargetIfClose();
      staminaVal = Math.max(0, staminaVal - 18);
      heavyCooldown = 1.5;
      swingTimer = 0.42;
      const st = computePlayerStats(rpgRef.current);
      const accentHex = parseInt(st.cls.accentColor.replace('#', ''), 16) || 0xf97316;
      const fx = -Math.sin(avatar.root.rotation.y);
      const fz = -Math.cos(avatar.root.rotation.y);

      soundEngine.playSkill(true);
      vfx.spawnShockwave(playerPos, 10.5, accentHex, 0.38);
      _tmpVec.set(playerPos.x + fx * 3, playerPos.y + 2, playerPos.z + fz * 3);
      vfx.spawnBurst(_tmpVec, accentHex, 14, 22, 1.15);
      const hits = hitMonstersInArc(playerPos, fx, fz, 10.2, -0.55, st.atk * 2.1, 'stun', true);
      if (hits > 0) camShake = Math.max(camShake, 0.45);
    };
    heavyTriggerRef.current = performHeavyAttack;

    const performDash = () => {
      if (dashCooldown > 0 || staminaVal < 22) return;
      staminaVal = Math.max(0, staminaVal - 22);
      dashCooldown = 1.05;
      iframeTimer = 0.4;

      const fx = _moveDir.lengthSq() > 0.1 ? _moveDir.x : -Math.sin(avatar.root.rotation.y);
      const fz = _moveDir.lengthSq() > 0.1 ? _moveDir.z : -Math.cos(avatar.root.rotation.y);
      playerVel.x = fx * 66;
      playerVel.z = fz * 66;
      playerVel.y = Math.max(playerVel.y, 4);
      soundEngine.playDash();
      const st = computePlayerStats(rpgRef.current);
      const accentHex = parseInt(st.cls.accentColor.replace('#', ''), 16) || 0x38bdf8;
      _tmpVec.set(playerPos.x, playerPos.y + 2.2, playerPos.z);
      vfx.spawnBurst(_tmpVec, accentHex, 10, 16, 0.85, 10);
    };
    dashTriggerRef.current = performDash;

    const performParry = () => {
      if (parryCooldown > 0) return;
      parryCooldown = 1.4;
      parryTimer = 0.46;
      soundEngine.playEquip();
      vfx.spawnShockwave(playerPos, 3.6, 0x38bdf8, 0.32);
    };
    parryTriggerRef.current = performParry;

    const castClassSkill = (index: number) => {
      const st = computePlayerStats(rpgRef.current);
      const skill: RpgSkillDef | undefined = st.cls.skills[index];
      if (!skill) return;

      const cdLeft = skillCdMap[skill.id] ?? 0;
      if (cdLeft > 0) {
        showToast(`${skill.name} đang hồi (${cdLeft.toFixed(1)}s)`);
        return;
      }
      if (mpVal < skill.manaCost) {
        showToast(`Không đủ Mana (cần ${skill.manaCost} MP)`);
        return;
      }

      const rank = rpgRef.current.skillRanks[skill.id] ?? 1;
      const rankMult = 1 + (rank - 1) * 0.16;
      const cdReduction = Math.max(0.65, 1 - (rank - 1) * 0.05);
      const radiusBonus = (rpgRef.current.classId === 'elemental_summoner' || rpgRef.current.classId === 'arcane_mage') ? 1.25 : 1.0;

      mpVal -= skill.manaCost;
      skillCdMap[skill.id] = skill.cooldown * cdReduction;
      swingTimer = 0.38;

      const fx = -Math.sin(avatar.root.rotation.y);
      const fz = -Math.cos(avatar.root.rotation.y);
      faceLockedTargetIfClose(26);
      const power = st.atk * skill.powerMult * rankMult;
      let totalHits = 0;

      if (skill.kind === 'cleave') {
        soundEngine.playSkill(false);
        vfx.spawnSlashArc(playerPos, avatar.root.rotation.y, skill.radius * radiusBonus, skill.color, 1);
        _tmpVec.set(playerPos.x + fx * 4, playerPos.y + 2.2, playerPos.z + fz * 4);
        vfx.spawnBurst(_tmpVec, skill.color, 14, 22, 1.1);
        totalHits = hitMonstersInArc(playerPos, fx, fz, skill.range, -0.35, power, skill.statusEffect, true);
      } else if (skill.kind === 'dash_strike') {
        soundEngine.playSkill(false);
        iframeTimer = 0.36;
        playerVel.x = fx * 72;
        playerVel.z = fz * 72;
        vfx.spawnShockwave(playerPos, skill.radius * radiusBonus, skill.color, 0.42);
        _tmpVec.set(playerPos.x + fx * 6, playerPos.y, playerPos.z + fz * 6);
        totalHits = hitMonstersInArc(_tmpVec, fx, fz, skill.range * 0.65, -1, power, skill.statusEffect, true);
      } else if (skill.kind === 'projectile') {
        soundEngine.playBlaster();
        fireElementalProjectile(104, Math.round(power), skill.radius * radiusBonus, skill.color, skill.statusEffect, 12);
      } else if (skill.kind === 'nova') {
        soundEngine.playSkill(true);
        vfx.spawnShockwave(playerPos, skill.radius * radiusBonus, skill.color, 0.5);
        _tmpVec.set(playerPos.x, playerPos.y + 2.5, playerPos.z);
        vfx.spawnBurst(_tmpVec, skill.color, 20, 24, 1.2);
        totalHits = hitMonstersInArc(playerPos, fx, fz, skill.radius * radiusBonus, -1, power, skill.statusEffect, true);
      } else if (skill.kind === 'heal_shield') {
        soundEngine.playCheckpoint();
        const healAmt = Math.round(st.maxHp * 0.34);
        hpVal = Math.min(st.maxHp, hpVal + healAmt);
        shieldTimer = 1.4;
        setPlayerHp(Math.round(hpVal));
        spawnDamagePopup(playerPos, `+${healAmt} HP`, { heal: true });
        vfx.spawnShockwave(playerPos, skill.radius * radiusBonus, skill.color, 0.52);
        totalHits = hitMonstersInArc(playerPos, fx, fz, skill.radius * radiusBonus, -1, power * 0.85, 'stun', true);
      } else if (skill.kind === 'ultimate') {
        soundEngine.playUltimate();
        camShake = 0.72;
        vfx.spawnShockwave(playerPos, skill.radius * radiusBonus, skill.color, 0.68);
        vfx.spawnShockwave(playerPos, skill.radius * radiusBonus * 0.6, 0xffffff, 0.48);
        _tmpVec.set(playerPos.x, playerPos.y + 3, playerPos.z);
        vfx.spawnBurst(_tmpVec, skill.color, 28, 30, 1.45);
        totalHits = hitMonstersInArc(playerPos, fx, fz, skill.radius * radiusBonus, -1, power, skill.statusEffect, true);
      }

      if (totalHits > 0 && rpgRef.current.classId === 'blood_reaper') {
        const leech = Math.round(st.maxHp * 0.04 * totalHits);
        hpVal = Math.min(st.maxHp, hpVal + leech);
        spawnDamagePopup(playerPos, `+${leech} HP`, { heal: true });
      }
    };
    castSkillTriggerRef.current = castClassSkill;

    const useHpPotion = () => {
      if (rpgRef.current.hpPotions <= 0) {
        showToast('Hết Bình Máu! Hãy mở Rương kho báu hoặc mua ở Túi đồ (I).');
        return;
      }
      const st = computePlayerStats(rpgRef.current);
      const heal = Math.round(st.maxHp * 0.5);
      hpVal = Math.min(st.maxHp, hpVal + heal);
      setPlayerHp(Math.round(hpVal));
      onUpdateRpgRef.current((prev) => ({
        ...prev,
        hpPotions: Math.max(0, prev.hpPotions - 1),
      }));
      soundEngine.playCheckpoint();
      vfx.spawnShockwave(playerPos, 6.2, 0xf43f5e, 0.36);
      spawnDamagePopup(playerPos, `+${heal} HP`, { heal: true });
      showToast(`Đã uống Bình Máu (+${heal} HP)`);
    };
    hpPotionTriggerRef.current = useHpPotion;

    const useMpPotion = () => {
      if (rpgRef.current.mpPotions <= 0) {
        showToast('Hết Bình Ma Lực! Hãy mở Rương kho báu hoặc mua ở Túi đồ (I).');
        return;
      }
      const st = computePlayerStats(rpgRef.current);
      const gain = Math.round(st.maxMp * 0.6);
      mpVal = Math.min(st.maxMp, mpVal + gain);
      setPlayerMp(Math.round(mpVal));
      onUpdateRpgRef.current((prev) => ({
        ...prev,
        mpPotions: Math.max(0, prev.mpPotions - 1),
      }));
      soundEngine.playEquip();
      vfx.spawnShockwave(playerPos, 6.2, 0x38bdf8, 0.36);
      spawnDamagePopup(playerPos, `+${gain} MP`, { parry: true });
      showToast(`Đã uống Bình Ma Lực (+${gain} MP)`);
    };
    mpPotionTriggerRef.current = useMpPotion;

    const toggleLockOn = () => {
      if (lockedMonsterId !== null) {
        lockedMonsterId = null;
        setLockedTargetHud(null);
        showToast('Đã bỏ khóa mục tiêu');
        return;
      }
      let best: ActiveMonster | null = null;
      let bestDist = 90;
      for (const m of monsterManager.monsters) {
        if (m.deadTimer > 0) continue;
        const d = m.pos.distanceTo(playerPos);
        if (d < bestDist) {
          bestDist = d;
          best = m;
        }
      }
      if (best) {
        lockedMonsterId = best.id;
        soundEngine.playEquip();
        showToast(`Đã khóa mục tiêu: Lv.${best.level} ${best.name}`);
      } else {
        showToast('Không có quái vật trong tầm 90m để khóa mục tiêu');
      }
    };
    lockOnTriggerRef.current = toggleLockOn;

    const handleInteraction = () => {
      if (nearChestLocal && !nearChestLocal.opened) {
        const chest = nearChestLocal;
        livingWorld.markChestOpened(chest.id);
        nearChestLocal = null;
        setNearbyChest(null);
        soundEngine.playWin();
        _tmpVec.set(chest.x, chest.y + 2.2, chest.z);
        vfx.spawnShockwave(_tmpVec, 8, 0xfbbf24, 0.5);
        vfx.spawnBurst(_tmpVec, 0xfde047, 22, 24, 1.25);

        const pool = ITEM_TEMPLATES.filter((t) => t.rarity === 'rare' || t.rarity === 'epic');
        const pickedTpl = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : null;
        const rolledItem = pickedTpl ? createItemFromTemplate(pickedTpl.id, 1) : null;

        setCoinsHit((c) => c + 25);
        onCoinCollected(25);
        onUpdateRpgRef.current((prev) => ({
          ...prev,
          essences: prev.essences + 2,
          hpPotions: prev.hpPotions + 1,
          mpPotions: prev.mpPotions + 1,
          openedChests: prev.openedChests.includes(chest.id) ? prev.openedChests : [...prev.openedChests, chest.id],
          inventory: rolledItem && prev.inventory.length < 36 ? [rolledItem, ...prev.inventory] : prev.inventory,
        }));
        showToast(
          `Mở Rương ${chest.biomeName}! +25 Xu, +2 Tinh Hoa, +1 Bình HP/MP${rolledItem ? ` & [${rolledItem.name}]` : ''}`
        );
        return true;
      }
      if (nearShrineLocal) {
        const st = computePlayerStats(rpgRef.current);
        hpVal = st.maxHp;
        mpVal = st.maxMp;
        staminaVal = 100;
        setPlayerHp(st.maxHp);
        setPlayerMp(st.maxMp);
        setPlayerStamina(100);
        soundEngine.playCheckpoint();
        vfx.spawnShockwave(playerPos, 10, 0x34d399, 0.52);
        spawnDamagePopup(playerPos, 'HỒI PHỤC 100%!', { heal: true });
        showToast(`${nearShrineLocal.name}: Đã hồi đầy 100% HP, MP & Thể lực!`);
        return true;
      }
      if (nearNpcLocal) {
        setActiveNpcDialog(nearNpcLocal);
        soundEngine.playEquip();
        return true;
      }
      if (nearPortalLocal) {
        setRpgModalTab('map');
        soundEngine.playEquip();
        return true;
      }
      return false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement === chatInputRef.current) {
        if (e.code === 'Escape') chatInputRef.current?.blur();
        return;
      }
      if (e.code === 'Escape') {
        if (modalOpenRef.current) {
          setRpgModalTab(null);
          setActiveNpcDialog(null);
          setBtrExplorerOpen(false);
          return;
        }
        setEscOpen((v) => !v);
        return;
      }
      if (escOpenRef.current) return;

      // BTRoblox Explorer & Source Inspector (F4)
      if (e.code === 'F4') {
        e.preventDefault();
        setBtrExplorerOpen((v) => !v);
        return;
      }

      // RPG Modal Quick Shortcuts (P, K, I, J, M)
      if (e.code === 'KeyP') { setRpgModalTab((t) => (t === 'character' ? null : 'character')); return; }
      if (e.code === 'KeyK') { setRpgModalTab((t) => (t === 'skills' ? null : 'skills')); return; }
      if (e.code === 'KeyI') { setRpgModalTab((t) => (t === 'inventory' ? null : 'inventory')); return; }
      if (e.code === 'KeyJ') { setRpgModalTab((t) => (t === 'quests' ? null : 'quests')); return; }
      if (e.code === 'KeyM') { setRpgModalTab((t) => (t === 'map' ? null : 'map')); return; }

      if (modalOpenRef.current) return;

      keys[e.code] = true;
      if (e.code === 'Space') jumpBuffer = 0.14;
      if (e.code === 'Backspace') respawnTriggerRef.current?.();
      if (e.code === 'KeyE') {
        if (!handleInteraction()) performLightAttack();
      }
      if (e.code === 'KeyF') performHeavyAttack();
      if (e.code === 'KeyQ') performDash();
      if (e.code === 'KeyT') toggleLockOn();
      if (e.code === 'KeyZ') castClassSkill(0);
      if (e.code === 'KeyX') castClassSkill(1);
      if (e.code === 'KeyC') castClassSkill(2);
      if (e.code === 'KeyV') castClassSkill(3);
      if (e.code === 'KeyR') castClassSkill(4);

      if (e.code === 'KeyH') setHudHidden((v) => !v);
      if (e.code === 'KeyB') setEmoteMenuOpen((v) => !v);
      if (e.code === 'KeyL') setShiftLock((v) => !v);
      if (e.code === 'Tab') { e.preventDefault(); setLeaderboardOpen((v) => !v); }
      if (e.code === 'Slash') {
        e.preventDefault();
        setChatOpen(true);
        setTimeout(() => chatInputRef.current?.focus(), 20);
      }
      if (e.code === 'Digit1') { setEquippedGear('sword'); soundEngine.playEquip(); }
      if (e.code === 'Digit2') { setEquippedGear('speed_coil'); soundEngine.playEquip(); }
      if (e.code === 'Digit3') { setEquippedGear('gravity_coil'); soundEngine.playEquip(); }
      if (e.code === 'Digit4') { setEquippedGear('blaster'); soundEngine.playEquip(); }
      if (e.code === 'Digit5') { setEquippedGear('jetpack'); soundEngine.playEquip(); }
      if (e.code === 'Digit6') useHpPotion();
      if (e.code === 'Digit7') useMpPotion();
    };

    const onKeyUp = (e: KeyboardEvent) => { keys[e.code] = false; };

    const onPointerDown = (e: PointerEvent) => {
      if (escOpenRef.current || modalOpenRef.current) return;
      isDragging = true;
      dragDist = 0;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging || escOpenRef.current || modalOpenRef.current) return;
      const sens = 0.0052 * settingsRef.current.sensitivity;
      const dx = e.clientX - lastPointerX;
      const dy = e.clientY - lastPointerY;
      dragDist += Math.abs(dx) + Math.abs(dy);
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      yaw -= dx * sens;
      pitch = THREE.MathUtils.clamp(pitch + dy * sens * 0.85, -0.45, 1.32);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (isDragging && dragDist < 6 && !escOpenRef.current && !modalOpenRef.current) {
        if (e.button === 0) performLightAttack();
        else if (e.button === 2) performParry();
      }
      isDragging = false;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      camDist = THREE.MathUtils.clamp(camDist + e.deltaY * 0.02, 1.5, 48);
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    const cvs = renderer.domElement;
    cvs.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    cvs.addEventListener('wheel', onWheel, { passive: false });
    cvs.addEventListener('contextmenu', onContextMenu);

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    if (!isSoftwareGl) renderer.compile(scene, camera);

    const handleRoleEvent = (role: PartRole, part: PhysicsPart) => {
      if (role === PartRole.Killbrick && respawnCooldown <= 0 && gearRef.current !== 'jetpack') {
        respawnCooldown = 1.0;
        triggerOofRespawn('Chạm bẫy dung nham / Killbrick!');
      } else if (role === PartRole.Checkpoint && !visitedCheckpoints.has(part.index)) {
        visitedCheckpoints.add(part.index);
        activeCheckpoint.set(part.x, part.maxY + 2.5, part.z);
        setCheckpointsHit(visitedCheckpoints.size);
        soundEngine.playCheckpoint();
        vfx.spawnShockwave(activeCheckpoint, 7, 0xfbbf24, 0.45);
        showToast(`Đã lưu Checkpoint #${visitedCheckpoints.size}!`);
      } else if (role === PartRole.Pad) {
        if (boostTimer <= 0) {
          soundEngine.playBoost();
          showToast('Tăng tốc & Bật nhảy!');
        }
        boostTimer = 1.4;
        if (grounded) playerVel.y = Math.max(playerVel.y, 46);
      } else if (role === PartRole.Win && !hasWon) {
        hasWon = true;
        const clearSec = Math.round(elapsed * 10) / 10;
        setWonTime(clearSec);
        soundEngine.playWin();
        onGameCompleted(game.id, clearSec);
        showToast(`Chinh phục thành công trong ${clearSec}s!`);
      }
    };

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let fpsFrames = 0;
    let fpsTimer = 0;
    let frameWorkMsAccum = 0;
    let lastDrawTime = performance.now();
    let shadowFrameCount = 0;
    const lastShadowPos = new THREE.Vector3().copy(playerPos);

    const schedChannel = !isSoftwareGl && typeof MessageChannel !== 'undefined' ? new MessageChannel() : null;
    const scheduleNextFrame = () => {
      if (disposed) return;
      if (isSoftwareGl) {
        afterDraw(tick);
        return;
      }
      const s = settingsRef.current;
      if (s.fpsLimit === 0 && s.vsyncUnlocked && schedChannel && !document.hidden) {
        schedChannel.port2.postMessage(null);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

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
      const limit = settingsRef.current.fpsLimit;
      if (!isSoftwareGl && limit > 0) {
        const minInterval = 1000 / limit;
        if (now - lastDrawTime < minInterval - 0.5) {
          scheduleNextFrame();
          return;
        }
      }
      lastDrawTime = now;
      const frameStart = now;

      const dt = Math.min(0.05, Math.max(0.0005, (now - lastTime) / 1000));
      lastTime = now;

      fpsFrames++;
      fpsTimer += dt;
      if (fpsTimer >= 0.4) {
        const nextFps = Math.round(fpsFrames / fpsTimer);
        const nextMs = Math.max(0.1, Math.round((frameWorkMsAccum / fpsFrames) * 10) / 10);
        const nextCalls = renderer.info.render.calls;
        setFpsDisplay({ fps: nextFps, ms: nextMs, calls: nextCalls });
        setTelemetry({
          fps: nextFps,
          ms: nextMs,
          calls: nextCalls,
          triangles: renderer.info.render.triangles,
          geometries: renderer.info.memory.geometries,
          textures: renderer.info.memory.textures,
          programs: renderer.info.programs?.length ?? 0,
        });
        fpsFrames = 0;
        fpsTimer = 0;
        frameWorkMsAccum = 0;
      }

      if (!escOpenRef.current && !modalOpenRef.current) {
        elapsed += dt;
        if (Math.floor(elapsed) !== lastShownSec) {
          lastShownSec = Math.floor(elapsed);
          setElapsedSec(lastShownSec);
        }

        const st = computePlayerStats(rpgRef.current);
        if (hpVal > st.maxHp) hpVal = st.maxHp;

        if (respawnCooldown > 0) respawnCooldown -= dt;
        if (boostTimer > 0) boostTimer -= dt;
        if (swingTimer > 0) swingTimer = Math.max(0, swingTimer - dt);
        if (jumpBuffer > 0) jumpBuffer -= dt;
        if (attackCooldown > 0) attackCooldown -= dt;
        if (heavyCooldown > 0) heavyCooldown -= dt;
        if (dashCooldown > 0) dashCooldown -= dt;
        if (parryTimer > 0) parryTimer -= dt;
        if (parryCooldown > 0) parryCooldown -= dt;
        if (iframeTimer > 0) iframeTimer -= dt;
        if (shieldTimer > 0) shieldTimer -= dt;
        if (combatMoodTimer > 0) combatMoodTimer -= dt;
        if (camShake > 0) camShake = Math.max(0, camShake - dt * 1.9);
        if (comboResetTimer > 0) {
          comboResetTimer -= dt;
          if (comboResetTimer <= 0) {
            comboStep = 0;
            setComboHud(0);
          }
        }
        for (const k of Object.keys(skillCdMap)) {
          if (skillCdMap[k] > 0) skillCdMap[k] = Math.max(0, skillCdMap[k] - dt);
        }

        // OOF Shatter Animation State
        if (oofTimer > 0) {
          oofTimer -= dt;
          oofPieces.forEach((p, idx) => {
            p.mesh.position.x += p.vel.x * dt;
            p.mesh.position.y += p.vel.y * dt;
            p.mesh.position.z += p.vel.z * dt;
            p.vel.y -= 55 * dt;
            if (p.mesh.position.y < floorY + 1) {
              p.mesh.position.y = floorY + 1;
              p.vel.y = Math.abs(p.vel.y) * 0.45;
            }
            p.mesh.rotation.x += p.spin.x * dt + idx * 0.02;
            p.mesh.rotation.y += p.spin.y * dt;
          });
          if (oofTimer <= 0) {
            oofGroup.visible = false;
            avatar.root.visible = true;
            playerPos.copy(activeCheckpoint);
            playerVel.set(0, 0, 0);
          }
        } else {
          let inX = touchMoveRef.current.x;
          let inZ = touchMoveRef.current.y;
          if (keys['KeyA'] || keys['ArrowLeft']) inX -= 1;
          if (keys['KeyD'] || keys['ArrowRight']) inX += 1;
          if (keys['KeyW'] || keys['ArrowUp']) inZ -= 1;
          if (keys['KeyS'] || keys['ArrowDown']) inZ += 1;
          if (touchMoveRef.current.jump) {
            jumpBuffer = 0.14;
            touchMoveRef.current.jump = false;
          }

          if ((Math.abs(inX) > 0.1 || Math.abs(inZ) > 0.1) && emoteRef.current !== 'none') {
            setActiveEmote('none');
          }

          const hasSpeedCoil = gearRef.current === 'speed_coil';
          const hasGravCoil = gearRef.current === 'gravity_coil';
          const isJetpack = gearRef.current === 'jetpack';
          const isSprint = Boolean(keys['ShiftLeft'] || keys['ShiftRight']);
          const maxMoveSpeed =
            (isSprint ? 33 : 22) *
            st.moveMult *
            (hasSpeedCoil ? 1.65 : 1) *
            (boostTimer > 0 ? 1.4 : 1);

          _forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
          _right.set(Math.cos(yaw), 0, -Math.sin(yaw));
          _moveDir.set(0, 0, 0).addScaledVector(_right, inX).addScaledVector(_forward, -inZ);

          const inputLen = _moveDir.length();
          if (inputLen > 0.01) {
            _moveDir.divideScalar(inputLen);
            const accel = grounded || isJetpack || gliding ? 15 : 8.5;
            playerVel.x = THREE.MathUtils.damp(playerVel.x, _moveDir.x * maxMoveSpeed, accel, dt);
            playerVel.z = THREE.MathUtils.damp(playerVel.z, _moveDir.z * maxMoveSpeed, accel, dt);

            if (!shiftLockRef.current) {
              const targetYaw = Math.atan2(-_moveDir.x, -_moveDir.z);
              let diff = targetYaw - avatar.root.rotation.y;
              while (diff > Math.PI) diff -= Math.PI * 2;
              while (diff < -Math.PI) diff += Math.PI * 2;
              avatar.root.rotation.y += diff * Math.min(1, dt * 15);
            }
          } else {
            const decel = grounded ? 14 : 3;
            playerVel.x = THREE.MathUtils.damp(playerVel.x, 0, decel, dt);
            playerVel.z = THREE.MathUtils.damp(playerVel.z, 0, decel, dt);
          }

          if (shiftLockRef.current) {
            avatar.root.rotation.y = yaw;
          }

          if (isJetpack) {
            const up = keys['Space'] ? 30 : keys['ControlLeft'] ? -24 : 0;
            playerVel.y = THREE.MathUtils.damp(playerVel.y, up, 10, dt);
            gliding = false;
          } else if (climbing) {
            playerVel.y = inZ < 0 || keys['Space'] ? 18 : inZ > 0 ? -12 : 0;
            gliding = false;
          } else {
            gliding = !grounded && Boolean(keys['Space']) && playerVel.y < -4;
            const gravity = hasGravCoil ? 48 : gliding ? 20 : 92;
            playerVel.y -= gravity * dt;
            playerVel.y = Math.max(gliding ? -10 : -140, playerVel.y);
          }

          if (grounded) {
            coyoteTimer = 0.12;
            airJumpsLeft = 1;
          } else {
            coyoteTimer -= dt;
          }

          if (jumpBuffer > 0 && !isJetpack) {
            if (coyoteTimer > 0 || climbing) {
              playerVel.y = hasGravCoil ? 42 : 35;
              grounded = false;
              coyoteTimer = 0;
              jumpBuffer = 0;
              soundEngine.playJump();
            } else if (airJumpsLeft > 0) {
              // Double Jump!
              airJumpsLeft = 0;
              jumpBuffer = 0;
              playerVel.y = hasGravCoil ? 38 : 32;
              soundEngine.playJump();
              vfx.spawnShockwave(playerPos, 3.6, 0x38bdf8, 0.3);
            }
          }

          playerPos.addScaledVector(playerVel, dt);
          const stepRes = physics.stepPlayer(playerPos, playerVel, dt, handleRoleEvent);
          wasGrounded = grounded;
          grounded = stepRes.grounded;
          climbing = stepRes.climbing;

          if (grounded && !wasGrounded) {
            avatar.triggerLandingSquash();
            gliding = false;
          }

          if (playerPos.y < floorY + 2) {
            triggerOofRespawn('Rơi khỏi bản đồ! Đang hồi sinh...');
          }

          avatar.root.position.copy(playerPos);
          const horizSpeed = Math.hypot(playerVel.x, playerVel.z);
          avatar.updateAnimation({
            dt,
            speed: horizSpeed,
            maxSpeed: maxMoveSpeed,
            grounded,
            climbing,
            jetpack: isJetpack || gliding,
            swingTimer,
            emote: emoteRef.current,
            velY: playerVel.y,
          });

          if (grounded && horizSpeed > 3) {
            stepAccum += dt * horizSpeed;
            if (stepAccum > 8.5) {
              stepAccum = 0;
              soundEngine.playStep();
            }
          }

          const shadowY = stepRes.groundY > -Infinity ? stepRes.groundY + 0.04 : floorY + 0.05;
          const heightAbove = Math.max(0, playerPos.y - shadowY);
          contactShadow.position.set(playerPos.x, shadowY, playerPos.z);
          contactShadow.scale.setScalar(Math.max(0.35, 1 - heightAbove * 0.035));
          shadowMat.opacity = Math.max(0.08, 0.5 - heightAbove * 0.025);
        }

        // Passive HP, MP & Stamina regeneration
        const stNow = computePlayerStats(rpgRef.current);
        const mpRate = (rpgRef.current.classId === 'arcane_mage' || rpgRef.current.classId === 'elemental_summoner') ? 11.5 : 6.8;
        mpVal = Math.min(stNow.maxMp, mpVal + dt * mpRate);
        const stamRate = rpgRef.current.classId === 'spirit_archer' ? 25 : 18;
        staminaVal = Math.min(100, staminaVal + dt * stamRate);

        if (hpRegenDelay > 0) hpRegenDelay -= dt;
        else if (hpVal < stNow.maxHp && oofTimer <= 0) {
          const regen = rpgRef.current.classId === 'divine_paladin' ? 11 : 7;
          hpVal = Math.min(stNow.maxHp, hpVal + dt * regen);
        }

        if (oofTimer <= 0) {
          monsterManager.update(dt, playerPos, floorY, physics, (dmg, dir) => {
            if (oofTimer > 0 || iframeTimer > 0) return;

            if (parryTimer > 0) {
              // PERFECT PARRY COUNTER!
              parryTimer = 0;
              iframeTimer = 0.45;
              mpVal = Math.min(stNow.maxMp, mpVal + 20);
              soundEngine.playParry();
              vfx.spawnShockwave(playerPos, 9, 0x38bdf8, 0.38);
              _tmpVec.set(playerPos.x, playerPos.y + 2.5, playerPos.z);
              vfx.spawnBurst(_tmpVec, 0xfde047, 16, 22, 1.1);
              spawnDamagePopup(playerPos, 'PARRY!', { parry: true });
              const fx = -Math.sin(avatar.root.rotation.y);
              const fz = -Math.cos(avatar.root.rotation.y);
              hitMonstersInArc(playerPos, fx, fz, 10.5, -1, stNow.atk * 1.8, 'stun', true);
              return;
            }

            if (shieldTimer > 0) {
              dmg = Math.round(dmg * 0.35);
            }
            const reducedDmg = Math.max(2, Math.round(dmg * (100 / (100 + stNow.def * 2.2))));
            hpVal = Math.max(0, hpVal - reducedDmg);
            hpRegenDelay = 3.2;
            combatMoodTimer = 8;
            playerVel.x += dir.x * 18;
            playerVel.z += dir.z * 18;
            playerVel.y = Math.max(playerVel.y, 11);
            soundEngine.playOof();
            camShake = Math.max(camShake, 0.32);
            setDamageFlash(true);
            window.setTimeout(() => setDamageFlash(false), 180);
            if (hpVal <= 0) {
              triggerOofRespawn('Bạn đã bị Quái vật hạ gục!');
            }
          });
        }

        vfx.update(dt);
        livingWorld.update(dt, elapsed, playerPos);
        worldDecor.update(elapsed);

        // Update Projectiles & AoE Hits
        for (let i = projectiles.length - 1; i >= 0; i--) {
          const pr = projectiles[i];
          pr.life -= dt;
          pr.vel.y -= pr.gravity * dt;
          pr.mesh.position.addScaledVector(pr.vel, dt);

          let hitTarget: ActiveMonster | null = null;
          for (const m of monsterManager.monsters) {
            if (m.deadTimer > 0) continue;
            const dx = pr.mesh.position.x - m.pos.x;
            const dy = pr.mesh.position.y - (m.pos.y + 2.6 * m.scale);
            const dz = pr.mesh.position.z - m.pos.z;
            const hitR = 3.1 * m.scale;
            if (dx * dx + dy * dy + dz * dz < hitR * hitR) {
              hitTarget = m;
              break;
            }
          }

          if (hitTarget) {
            vfx.spawnShockwave(pr.mesh.position, pr.aoeRadius, pr.color, 0.38);
            vfx.spawnBurst(pr.mesh.position, pr.color, 14, 22, 1.0);
            for (const m of monsterManager.monsters) {
              if (m.deadTimer > 0) continue;
              if (m.pos.distanceTo(pr.mesh.position) <= pr.aoeRadius + 2.5 * m.scale) {
                const isCrit = Math.random() < stNow.critChance;
                const dmg = Math.round(pr.damage * (isCrit ? 1.75 : 1.0));
                _kDir.set(pr.vel.x, 0, pr.vel.z).normalize();
                const killed = monsterManager.damageMonster(m, dmg, _kDir, pr.status, true);
                spawnDamagePopup(m.pos, `${dmg}${isCrit ? '!' : ''}`, { crit: isCrit });
                if (killed) awardKillRewards(m);
              }
            }
            combatMoodTimer = 8;
            soundEngine.playBoost();
            scene.remove(pr.mesh);
            projectiles.splice(i, 1);
            continue;
          }

          if (pr.mesh.position.y < floorY + 0.6) {
            pr.mesh.position.y = floorY + 0.6;
            pr.vel.y = Math.abs(pr.vel.y) * 0.55;
          }
          if (pr.life <= 0) {
            scene.remove(pr.mesh);
            projectiles.splice(i, 1);
          }
        }

        // Biome Lighting, Discovery, NPCs, Portals, Chests, Shrines, Lock-on & HUD Sync (~10Hz)
        hudSyncTimer -= dt;
        if (hudSyncTimer <= 0) {
          hudSyncTimer = 0.1;

          setPlayerHp(Math.round(hpVal));
          setPlayerMaxHp(stNow.maxHp);
          setPlayerMp(Math.round(mpVal));
          setPlayerMaxMp(stNow.maxMp);
          setPlayerStamina(Math.round(staminaVal));
          setIsGlidingHud(gliding);
          setSkillCooldowns({ ...skillCdMap });

          const nearestBoss = monsterManager.getNearestBoss(playerPos);
          setBossHud(nearestBoss);
          if (nearestBoss && nearestBoss.name !== lastBossSeenName) {
            lastBossSeenName = nearestBoss.name;
            soundEngine.playBossRoar();
          } else if (!nearestBoss) {
            lastBossSeenName = '';
          }

          soundEngine.setMusicMood(nearestBoss ? 'boss' : combatMoodTimer > 0 ? 'combat' : 'explore');

          if (isOmegaWorld) {
            const b = getBiomeAtPosition(playerPos.x, playerPos.z);
            if (b.id !== lastBiomeId) {
              lastBiomeId = b.id;
              setCurrentBiomeId(b.id);
              if (!rpgRef.current.discoveredBiomes.includes(b.id)) {
                setDiscoveryBanner({ name: b.name, subtitle: b.subtitle, lore: b.lore });
                window.setTimeout(() => setDiscoveryBanner(null), 3800);

                onUpdateRpgRef.current((prev) => {
                  if (prev.discoveredBiomes.includes(b.id)) return prev;
                  const nextBiomes = [...prev.discoveredBiomes, b.id];
                  const nextProg = { ...prev.questProgress };
                  const nextComp = [...prev.completedQuests];
                  let nextAct = prev.activeQuestId;
                  for (const q of STORY_QUESTS) {
                    if (!nextComp.includes(q.id) && q.targetType === 'visit_biome') {
                      nextProg[q.id] = nextBiomes.length;
                      if (nextBiomes.length >= q.targetValue) {
                        nextComp.push(q.id);
                        window.setTimeout(() => onCoinCollected(q.rewardCoins), 10);
                      }
                    }
                  }
                  if (nextComp.includes(nextAct)) {
                    const u = STORY_QUESTS.find((q) => !nextComp.includes(q.id));
                    if (u) nextAct = u.id;
                  }
                  return {
                    ...prev,
                    discoveredBiomes: nextBiomes,
                    questProgress: nextProg,
                    completedQuests: nextComp,
                    activeQuestId: nextAct,
                  };
                });
              }
            }

            _targetFogColor.setHex(b.fogColor);
            _targetSkyColor.setHex(b.skyHorizon);
            if (scene.fog instanceof THREE.Fog) scene.fog.color.lerp(_targetFogColor, 0.15);
            hemiLight.color.lerp(_targetSkyColor, 0.15);

            // Detect nearby Chest / Shrine / Quest NPC / Portal
            let foundChest: WorldChestPoint | null = null;
            for (const ch of livingWorld.chests) {
              if (!ch.opened && Math.hypot(ch.x - playerPos.x, ch.z - playerPos.z) < 7.5 && Math.abs(ch.y - playerPos.y) < 10) {
                foundChest = ch;
                break;
              }
            }
            nearChestLocal = foundChest;
            setNearbyChest(foundChest);

            let foundShrine: WorldShrinePoint | null = null;
            for (const sh of livingWorld.shrines) {
              if (Math.hypot(sh.x - playerPos.x, sh.z - playerPos.z) < 9.5 && Math.abs(sh.y - playerPos.y) < 10) {
                foundShrine = sh;
                break;
              }
            }
            nearShrineLocal = foundShrine;
            setNearbyShrine(foundShrine);

            let foundNpc: WorldNpcPoint | null = null;
            for (const n of livingWorld.npcs) {
              if (Math.hypot(n.x - playerPos.x, n.z - playerPos.z) < 10.5 && Math.abs(n.y - playerPos.y) < 12) {
                foundNpc = n;
                break;
              }
            }
            nearNpcLocal = foundNpc;
            setNearbyNpc(foundNpc);

            let foundPortal: string | null = null;
            for (const pt of livingWorld.portals) {
              if (Math.hypot(pt.x - playerPos.x, pt.z - playerPos.z) < 9.5 && Math.abs(pt.y - playerPos.y) < 12) {
                foundPortal = pt.name;
                break;
              }
            }
            nearPortalLocal = foundPortal;
            setNearbyPortalName(foundPortal);
          }

          // Target Lock-On Projection Update
          const lockedM = getLockedMonster();
          if (lockedM && lockedM.pos.distanceTo(playerPos) <= 115) {
            _lockVec.set(lockedM.pos.x, lockedM.pos.y + 2.4 * lockedM.scale, lockedM.pos.z);
            _lockVec.project(camera);
            if (_lockVec.z <= 1) {
              const cw = container.clientWidth || window.innerWidth;
              const ch = container.clientHeight || window.innerHeight;
              setLockedTargetHud({
                id: lockedM.id,
                name: lockedM.name,
                level: lockedM.level,
                hp: Math.ceil(lockedM.hp),
                maxHp: lockedM.maxHp,
                x: (_lockVec.x * 0.5 + 0.5) * cw,
                y: (-_lockVec.y * 0.5 + 0.5) * ch,
              });
            } else {
              setLockedTargetHud(null);
            }
          } else {
            if (lockedMonsterId !== null) lockedMonsterId = null;
            setLockedTargetHud(null);
          }

          // Minimap Radar Dots (range 160 studs)
          const dots: MinimapDot[] = [];
          const radarRange = 160;
          for (const m of monsterManager.monsters) {
            if (m.deadTimer > 0) continue;
            const dx = m.pos.x - playerPos.x;
            const dz = m.pos.z - playerPos.z;
            if (Math.abs(dx) < radarRange && Math.abs(dz) < radarRange) {
              dots.push({ dx: dx / radarRange, dz: dz / radarRange, kind: m.isBoss ? 'boss' : 'monster' });
            }
          }
          for (const pt of livingWorld.portals) {
            const dx = pt.x - playerPos.x;
            const dz = pt.z - playerPos.z;
            if (Math.abs(dx) < radarRange && Math.abs(dz) < radarRange) {
              dots.push({ dx: dx / radarRange, dz: dz / radarRange, kind: 'portal' });
            }
          }
          setMinimapData({ yaw, dots });
        }

        // Coins & Beacons
        const nowSec = now * 0.002;
        for (let i = 0; i < coins.length; i++) {
          const c = coins[i];
          if (c.collected) continue;
          c.mesh.rotation.y = nowSec + i;
          c.mesh.position.y = c.pos.y + Math.sin(nowSec * 1.5 + i) * 0.35;
          if (c.pos.distanceToSquared(playerPos) < 11) {
            c.collected = true;
            c.mesh.visible = false;
            soundEngine.playCoin();
            setCoinsHit((v) => v + 1);
            onCoinCollected(1);
          }
        }
        for (let i = 0; i < beaconMeshes.length; i++) {
          beaconMeshes[i].rotation.y = nowSec * 0.8;
        }
      }

      // Dynamic Day/Night Cycle & Sky Dome + Shadow Light Follow
      if (isOmegaWorld && settingsRef.current.dayNightCycle !== false) {
        const nightPhase = 0.5 - 0.5 * Math.cos((elapsed / 95) * Math.PI);
        skyDome.mat.uniforms.uNight.value = nightPhase;
        keyLight.intensity = THREE.MathUtils.lerp(1.48, 0.72, nightPhase);
        hemiLight.intensity = THREE.MathUtils.lerp(0.65, 0.42, nightPhase);
      } else {
        skyDome.mat.uniforms.uNight.value = isNight ? 1.0 : 0.0;
      }

      skyDome.mesh.position.copy(playerPos);
      skyDome.mat.uniforms.uTime.value = elapsed;
      keyLight.position.set(playerPos.x + 70, playerPos.y + 115, playerPos.z + 55);
      keyLight.target.position.copy(playerPos);

      if (renderer.shadowMap.enabled) {
        shadowFrameCount++;
        if (shadowFrameCount % 3 === 0 || lastShadowPos.distanceToSquared(playerPos) > 1.2) {
          renderer.shadowMap.needsUpdate = true;
          lastShadowPos.copy(playerPos);
        }
      }

      // Camera Update + Subtle Combat Impulse Shake
      const shakeX = camShake > 0 ? (Math.random() - 0.5) * camShake * 1.4 : 0;
      const shakeY = camShake > 0 ? (Math.random() - 0.5) * camShake * 1.4 : 0;

      if (camDist <= 2.4) {
        avatar.root.visible = false;
        _camTarget.set(playerPos.x + shakeX, playerPos.y + 4.7 + shakeY, playerPos.z);
        camera.position.lerp(_camTarget, Math.min(1, dt * 26));
        _camDesired.set(
          _camTarget.x - Math.sin(yaw) * Math.cos(pitch) * 10,
          _camTarget.y - Math.sin(pitch) * 10,
          _camTarget.z - Math.cos(yaw) * Math.cos(pitch) * 10
        );
        camera.lookAt(_camDesired);
      } else {
        if (oofTimer <= 0) avatar.root.visible = true;
        const shoulderOffset = shiftLockRef.current ? 1.85 : 0;
        const rightX = Math.cos(yaw) * shoulderOffset;
        const rightZ = -Math.sin(yaw) * shoulderOffset;

        _camTarget.set(playerPos.x + rightX + shakeX, playerPos.y + 3.5 + shakeY, playerPos.z + rightZ);
        _camDesired.set(
          _camTarget.x + Math.sin(yaw) * Math.cos(pitch) * camDist,
          _camTarget.y + Math.sin(pitch) * camDist,
          _camTarget.z + Math.cos(yaw) * Math.cos(pitch) * camDist
        );
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camDesired.x, 16, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camDesired.y, 16, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camDesired.z, 16, dt);
        camera.lookAt(_camTarget);
      }

      renderer.render(scene, camera);
      frameWorkMsAccum += performance.now() - frameStart;

      scheduleNextFrame();
    };

    if (schedChannel) {
      schedChannel.port1.onmessage = tick;
    }

    camera.position.set(spawnInitial[0], spawnInitial[1] + 10, spawnInitial[2] + 17);
    camera.lookAt(spawnInitial[0], spawnInitial[1] + 3, spawnInitial[2]);
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      if (schedChannel) {
        schedChannel.port1.onmessage = null;
        schedChannel.port1.close();
        schedChannel.port2.close();
      }
      soundEngine.stopAdaptiveMusic();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      cvs.removeEventListener('pointerdown', onPointerDown);
      cvs.removeEventListener('wheel', onWheel);
      cvs.removeEventListener('contextmenu', onContextMenu);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      avatar.dispose();
      monsterManager.dispose();
      vfx.dispose();
      livingWorld.dispose();
      worldDecor.dispose();
      matBank.dispose();
      extraGeos.forEach((g) => g.dispose());
      extraMats.forEach((m) => m.dispose());
      renderer.dispose();
    };
  }, [game, avatarConfig, onCoinCollected, onGameCompleted]);

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = chatInput.trim();
    if (!raw) return;
    setChatInput('');
    pushChat(avatarConfig.displayName || 'Bạn', raw);

    const low = raw.toLowerCase();
    if (low === '/e dance') setActiveEmote('dance');
    else if (low === '/e wave') setActiveEmote('wave');
    else if (low === '/e cheer') setActiveEmote('cheer');
    else if (low === '/e sit') setActiveEmote('sit');
    else if (low === '/e point') setActiveEmote('point');
    else if (low === '/respawn' || low === '/re') respawnTriggerRef.current?.();
    else if (low === '/spawn' || low === '/boss') spawnWaveTriggerRef.current?.();
    else if (low === '/fly') setEquippedGear('jetpack');
    else if (low === '/speed') setEquippedGear('speed_coil');
    else if (low === '/fps') onUpdateSettings({ ...settings, showFps: !settings.showFps });
  };

  const toggleMute = () => {
    soundEngine.muted = !soundEngine.muted;
    setMuted(soundEngine.muted);
  };

  const activeCls = CHARACTER_CLASSES[rpgState.classId] || CHARACTER_CLASSES.swordmaster;
  const activeQuest = STORY_QUESTS.find((q) => q.id === rpgState.activeQuestId) || STORY_QUESTS[0];
  const activeQuestCur = rpgState.questProgress[activeQuest.id] ?? 0;
  const activeBiome = ETERNAL_BIOMES.find((b) => b.id === currentBiomeId) || ETERNAL_BIOMES[0];

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0B0E14] select-none">
      {/* Isolated WebGL Canvas */}
      <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      {/* Screen-Projected Floating Damage Numbers */}
      <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
        {dmgPopups.map((p) => (
          <div
            key={p.id}
            style={{ left: p.x, top: p.y }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 font-display font-black drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] transition-all duration-700 ${
              p.parry
                ? 'text-xl text-sky-300 scale-125'
                : p.heal
                ? 'text-base text-emerald-400'
                : p.crit
                ? 'text-xl text-amber-300'
                : 'text-sm text-white'
            }`}
          >
            {p.text}
          </div>
        ))}
      </div>

      {/* Red Damage Vignette on Monster Hit */}
      {damageFlash && (
        <div className="pointer-events-none fixed inset-0 z-10 border-[6px] border-rose-500/70 bg-rose-600/15" />
      )}

      {/* Classic Roblox Shift-Lock Center Crosshair */}
      {shiftLock && !escOpen && !rpgModalTab && !btrExplorerOpen && (
        <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center">
          <Crosshair className="h-5 w-5 text-white/85 drop-shadow" />
        </div>
      )}

      {/* Target Lock-On Projected Reticle */}
      {lockedTargetHud && !escOpen && !rpgModalTab && !btrExplorerOpen && !hudHidden && (
        <div
          style={{ left: lockedTargetHud.x, top: lockedTargetHud.y }}
          className="pointer-events-none fixed z-10 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-amber-400/90 shadow-[0_0_14px_rgba(251,191,36,0.55)]">
            <Target className="h-5 w-5 text-amber-300" />
          </div>
          <div className="mt-1 rounded bg-[#0B0E14]/90 px-2 py-0.5 text-[10px] font-bold text-amber-300 whitespace-nowrap border border-amber-500/40">
            Lv.{lockedTargetHud.level} {lockedTargetHud.name} ({lockedTargetHud.hp}/{lockedTargetHud.maxHp})
          </div>
        </div>
      )}

      {contextLost && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#0B0E14]/95 p-6 text-center">
          <div className="max-w-md rounded-xl border border-white/10 bg-[#131822] p-6">
            <h2 className="font-display text-xl font-bold text-white">Đang khôi phục khung hình 3D</h2>
            <p className="mt-2 text-sm text-slate-400">Trình duyệt tạm ngưng WebGL. Vui lòng đợi hoặc quay lại kho game.</p>
            <button onClick={onExit} className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white">
              Rời Game
            </button>
          </div>
        </div>
      )}

      {/* Top-Left CoreGui + RPG Quick Access + Quest Tracker */}
      {!hudHidden && (
        <div className="pointer-events-none absolute top-3 left-3 z-20 flex flex-col gap-2">
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setEscOpen(true)}
              title="Menu Roblox (Esc)"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#12161f]/90 text-white transition-colors hover:bg-[#1e2636]"
            >
              <span className="inline-block h-4 w-4 rotate-12 rounded-[3px] border-[3px] border-white" />
            </button>

            <button
              onClick={() => setChatOpen((v) => !v)}
              title="Trò chuyện (/)"
              className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
                chatOpen
                  ? 'border-blue-500/60 bg-[#1c2536]/95 text-white'
                  : 'border-white/15 bg-[#12161f]/90 text-slate-300 hover:bg-[#1e2636]'
              }`}
            >
              <MessageSquare className="h-4 w-4" />
            </button>

            <button
              onClick={() => setEmoteMenuOpen((v) => !v)}
              title="Biểu cảm / Emotes (B)"
              className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
                emoteMenuOpen
                  ? 'border-amber-500/60 bg-[#1c2536]/95 text-amber-300'
                  : 'border-white/15 bg-[#12161f]/90 text-slate-300 hover:bg-[#1e2636]'
              }`}
            >
              <Smile className="h-4 w-4" />
            </button>

            <button
              onClick={onOpenAvatarStudio}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-[#12161f]/90 px-2.5 text-xs font-medium text-slate-200 hover:bg-[#1e2636] whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5 text-blue-400" />
              <span className="hidden md:inline">Ngoại hình</span>
            </button>

            <button
              onClick={() => setRpgModalTab('character')}
              title="Nhân vật & 12 Hệ Phái (P)"
              className="flex h-9 items-center gap-1.5 rounded-lg border border-sky-500/40 bg-[#12161f]/92 px-2.5 text-xs font-semibold text-sky-300 hover:bg-[#1e2636] whitespace-nowrap"
            >
              <User className="h-3.5 w-3.5" />
              <span>Lv.{rpgState.level} {activeCls.name}</span>
              {(rpgState.statPoints > 0 || rpgState.skillPoints > 0) && (
                <span className="rounded bg-amber-500 px-1 text-[10px] font-bold text-slate-950">
                  +{rpgState.statPoints + rpgState.skillPoints}
                </span>
              )}
            </button>

            <button
              onClick={() => setRpgModalTab('inventory')}
              title="Túi đồ & Lò rèn (I)"
              className="flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-[#12161f]/90 px-2.5 text-xs font-medium text-slate-200 hover:bg-[#1e2636] whitespace-nowrap"
            >
              <Package className="h-3.5 w-3.5 text-amber-400" />
              <span className="hidden sm:inline">Túi đồ (I)</span>
            </button>

            <button
              onClick={() => setRpgModalTab('quests')}
              title="Nhiệm vụ Bảy Phong Ấn (J)"
              className="flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-[#12161f]/90 px-2.5 text-xs font-medium text-slate-200 hover:bg-[#1e2636] whitespace-nowrap"
            >
              <BookOpen className="h-3.5 w-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Nhiệm vụ (J)</span>
            </button>

            <button
              onClick={() => setRpgModalTab('map')}
              title="Bản đồ Đại Lục 10 Vùng (M)"
              className="flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-[#12161f]/90 px-2.5 text-xs font-medium text-slate-200 hover:bg-[#1e2636] whitespace-nowrap"
            >
              <Compass className="h-3.5 w-3.5 text-cyan-400" />
              <span className="hidden sm:inline">Bản đồ (M)</span>
            </button>

            <button
              onClick={() => spawnWaveTriggerRef.current?.()}
              title="Triệu hồi thêm Quái vật (/spawn)"
              className="flex h-9 items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-950/75 px-2.5 text-xs font-medium text-rose-200 hover:bg-rose-900/80 whitespace-nowrap"
            >
              <Skull className="h-3.5 w-3.5 text-rose-400" />
              <span className="hidden lg:inline">Gọi Quái</span>
            </button>

            <button
              onClick={() => setBtrExplorerOpen((v) => !v)}
              title="BTRoblox Explorer, Source & Profiler (F4)"
              className={`flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                btrExplorerOpen
                  ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                  : 'border-white/15 bg-[#12161f]/90 text-amber-300 hover:bg-[#1e2636]'
              }`}
            >
              <FolderTree className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Explorer (F4)</span>
            </button>

            <button
              onClick={() => setShiftLock((v) => !v)}
              title="Shift-Lock (L)"
              className={`flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                shiftLock
                  ? 'border-blue-500 bg-blue-600 text-white'
                  : 'border-white/15 bg-[#12161f]/90 text-slate-300 hover:bg-[#1e2636]'
              }`}
            >
              <Crosshair className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Active Quest Tracker */}
          <button
            onClick={() => setRpgModalTab('quests')}
            className="pointer-events-auto w-72 sm:w-80 rounded-lg border border-amber-500/25 bg-[#0b0e14]/86 px-3 py-2 text-left transition-colors hover:border-amber-400/50"
          >
            <div className="flex items-center justify-between text-[11px] font-bold text-amber-400">
              <span>NHIỆM VỤ CHÍNH</span>
              <span className="font-mono tabular-nums">
                {Math.min(activeQuestCur, activeQuest.targetValue)} / {activeQuest.targetValue}
              </span>
            </div>
            <p className="mt-0.5 truncate text-xs font-semibold text-white">{activeQuest.title}</p>
            <p className="truncate text-[11px] text-slate-400">{activeQuest.description}</p>
          </button>

          {/* Chat Box */}
          {chatOpen && (
            <div className="pointer-events-auto w-72 sm:w-80 rounded-lg border border-white/10 bg-[#0b0e14]/78 p-2.5 text-xs">
              <div className="max-h-24 space-y-1 overflow-y-auto pr-1">
                {chatMessages.map((m) => (
                  <p key={m.id} className="leading-snug text-slate-200">
                    <span className={m.system ? 'font-semibold text-amber-400' : 'font-semibold text-sky-400'}>
                      [{m.sender}]:{' '}
                    </span>
                    <span>{m.text}</span>
                  </p>
                ))}
              </div>
              <form onSubmit={handleChatSubmit} className="mt-1.5 flex gap-1.5">
                <input
                  ref={chatInputRef}
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Chat, /e dance, /spawn gọi quái..."
                  className="min-w-0 flex-1 rounded bg-white/8 px-2.5 py-1 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </form>
            </div>
          )}
        </div>
      )}

      {/* Top-Right CoreGui: RPG Vitals (HP/MP/Stamina), FPS, Minimap Radar & Stats */}
      {!hudHidden && (
        <div className="pointer-events-none absolute top-3 right-3 z-20 flex flex-col items-end gap-2">
          <div className="pointer-events-auto flex items-center gap-2">
            {/* HP / MP / Stamina Compact Bar */}
            <div className="flex flex-col gap-1 rounded-lg border border-white/12 bg-[#12161f]/92 px-3 py-1.5 text-[11px] min-w-[164px]">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1 font-bold text-rose-400">
                  <Heart className="h-3 w-3 fill-current" /> HP
                </span>
                <span className="font-mono font-semibold text-white tabular-nums">{playerHp}/{playerMaxHp}</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/12">
                <div
                  className={`h-full transition-all ${
                    playerHp / Math.max(1, playerMaxHp) > 0.45 ? 'bg-emerald-500' : 'bg-rose-500'
                  }`}
                  style={{ width: `${Math.min(100, (playerHp / Math.max(1, playerMaxHp)) * 100)}%` }}
                />
              </div>
              <div className="flex items-center gap-1.5">
                <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/12" title="Mana (MP)">
                  <div
                    className="h-full bg-sky-400 transition-all"
                    style={{ width: `${Math.min(100, (playerMp / Math.max(1, playerMaxMp)) * 100)}%` }}
                  />
                </div>
                <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/12" title="Thể lực (Stamina)">
                  <div
                    className="h-full bg-amber-400 transition-all"
                    style={{ width: `${playerStamina}%` }}
                  />
                </div>
              </div>
            </div>

            {settings.showFps && (
              <div className="flex items-center gap-2 rounded-lg border border-white/12 bg-[#12161f]/90 px-3 py-2 font-mono text-xs text-slate-200 tabular-nums">
                <Gauge className="h-3.5 w-3.5 text-emerald-400" />
                <span className="font-bold text-emerald-400">{fpsDisplay.fps} FPS</span>
                <span className="hidden sm:inline text-slate-500">·</span>
                <span className="hidden sm:inline text-slate-400">{fpsDisplay.ms}ms</span>
              </div>
            )}
            <button
              onClick={toggleMute}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 bg-[#12161f]/90 text-slate-200 hover:bg-[#1e2636]"
              aria-label={muted ? 'Bật âm' : 'Tắt âm'}
            >
              {muted ? <VolumeX className="h-4 w-4 text-slate-400" /> : <Volume2 className="h-4 w-4 text-emerald-400" />}
            </button>
          </div>

          {/* Minimap Radar & Current Biome Pill */}
          <div className="pointer-events-auto flex items-start gap-2">
            {isOmegaWorld && (
              <button
                onClick={() => setRpgModalTab('map')}
                className="flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#12161f]/90 px-3 py-1.5 text-xs text-slate-200 hover:border-blue-500/40"
              >
                <MapPin className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                <div className="text-left">
                  <p className="font-semibold text-white leading-tight">{activeBiome.name}</p>
                  <p className="text-[10px] text-slate-400">Cấp đề xuất: Lv.{activeBiome.recommendedLevel}</p>
                </div>
              </button>
            )}

            <button
              onClick={() => isOmegaWorld && setRpgModalTab('map')}
              title="Radar Chiến Đấu"
              className="relative h-24 w-24 overflow-hidden rounded-full border-2 border-white/20 bg-[#0b0e14]/90 shadow-lg"
            >
              <svg viewBox="-1 -1 2 2" className="h-full w-full">
                <circle cx="0" cy="0" r="0.96" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="0.02" />
                <circle cx="0" cy="0" r="0.5" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="0.02" />
                {minimapData.dots.map((dot, idx) => (
                  <circle
                    key={idx}
                    cx={dot.dx}
                    cy={dot.dz}
                    r={dot.kind === 'boss' ? 0.11 : dot.kind === 'portal' ? 0.08 : 0.06}
                    fill={dot.kind === 'boss' ? '#ef4444' : dot.kind === 'portal' ? '#38bdf8' : '#f59e0b'}
                  />
                ))}
                <g transform={`rotate(${(-minimapData.yaw * 180) / Math.PI})`}>
                  <polygon points="0,-0.15 0.1,0.12 -0.1,0.12" fill="#22c55e" />
                </g>
              </svg>
            </button>
          </div>

          {leaderboardOpen && (
            <div className="pointer-events-auto w-60 rounded-lg border border-white/12 bg-[#12161f]/88 p-2.5 text-xs">
              <div className="flex items-center justify-between border-b border-white/10 pb-1 font-semibold text-slate-200">
                <span className="truncate">{avatarConfig.displayName || 'BloxHero'}</span>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">{elapsedSec}s</span>
              </div>
              <div className="mt-1.5 flex items-center justify-between font-mono text-[11px] tabular-nums">
                <span className="flex items-center gap-1 text-rose-400"><Skull className="h-3 w-3" /> {kills}</span>
                <span className="flex items-center gap-1 text-amber-400"><Flag className="h-3 w-3" /> {checkpointsHit}</span>
                <span className="flex items-center gap-1 text-yellow-400"><Coins className="h-3 w-3" /> {totalCoins}</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Emote Selector Bar */}
      {emoteMenuOpen && !hudHidden && (
        <div className="pointer-events-auto absolute top-14 left-3 z-30 flex flex-wrap gap-1.5 rounded-xl border border-white/12 bg-[#12161f]/95 p-2 shadow-xl">
          {EMOTES.map((em) => (
            <button
              key={em.id}
              onClick={() => {
                setActiveEmote((prev) => (prev === em.id ? 'none' : em.id));
                setEmoteMenuOpen(false);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                activeEmote === em.id
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-white/6 text-slate-200 hover:bg-white/12'
              }`}
            >
              {em.label}
            </button>
          ))}
        </div>
      )}

      {/* Giant Kaiju / World Boss Raid Health Bar */}
      {bossHud && !hudHidden && (
        <div className="pointer-events-none absolute top-14 left-1/2 z-20 w-[min(460px,calc(100vw-2rem))] -translate-x-1/2 rounded-xl border border-amber-500/45 bg-[#12161f]/94 px-4 py-2.5 shadow-2xl">
          <div className="flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <Skull className="h-4 w-4 shrink-0 text-amber-400" />
              <span className="truncate font-display font-bold text-amber-300">
                Lv.{bossHud.level} {bossHud.name}
              </span>
              {bossHud.phase === 2 && (
                <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white shrink-0">
                  CUỒNG NỘ GĐ2
                </span>
              )}
            </div>
            <span className="font-mono text-[11px] font-semibold text-slate-200 tabular-nums shrink-0">
              {Math.ceil(bossHud.hp)} / {bossHud.maxHp}
            </span>
          </div>
          <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full bg-gradient-to-r from-rose-600 via-orange-500 to-amber-400 transition-all duration-150"
              style={{ width: `${Math.max(0, Math.min(100, (bossHud.hp / Math.max(1, bossHud.maxHp)) * 100))}%` }}
            />
          </div>
          {bossHud.state === 'telegraph' && (
            <p className="mt-1 text-center text-[11px] font-bold text-rose-400">
              CẢNH BÁO: Boss đang tụ lực đòn AoE — Nhấn Q lướt né hoặc Chuột Phải để Parry!
            </p>
          )}
        </div>
      )}

      {/* Region Discovery Banner */}
      {discoveryBanner && (
        <div className="pointer-events-none fixed top-28 left-1/2 z-30 w-[min(460px,calc(100vw-2rem))] -translate-x-1/2 rounded-2xl border border-amber-400/50 bg-[#0B0E14]/95 px-6 py-4 text-center shadow-2xl">
          <p className="text-[11px] font-bold tracking-widest text-amber-400 uppercase">Vùng Đất Mới Khám Phá</p>
          <h3 className="mt-1 font-display text-2xl font-extrabold text-white">{discoveryBanner.name}</h3>
          <p className="mt-1 text-xs text-slate-300">{discoveryBanner.lore}</p>
        </div>
      )}

      {/* Nearby Chest / Shrine / NPC / Portal Interaction Prompt */}
      {!activeNpcDialog && !rpgModalTab && (nearbyChest || nearbyShrine || nearbyNpc || nearbyPortalName) && !hudHidden && (
        <div className="pointer-events-auto absolute bottom-32 left-1/2 z-20 -translate-x-1/2 rounded-xl border border-amber-400/50 bg-[#12161f]/95 px-4 py-2 text-xs font-semibold text-white shadow-xl whitespace-nowrap">
          {nearbyChest
            ? `Nhấn [E] để mở Rương Kho Báu (${nearbyChest.biomeName})`
            : nearbyShrine
            ? `Nhấn [E] để kích hoạt ${nearbyShrine.name} (Hồi 100% HP/MP)`
            : nearbyNpc
            ? `Nhấn [E] để trò chuyện với ${nearbyNpc.name} (${nearbyNpc.role})`
            : `Nhấn [E] để kích hoạt Cổng Dịch Chuyển (${nearbyPortalName})`}
        </div>
      )}

      {/* NPC Dialogue Modal */}
      {activeNpcDialog && (
        <div className="fixed inset-x-0 bottom-28 z-40 mx-auto w-[min(580px,calc(100vw-2rem))] rounded-2xl border border-amber-500/40 bg-[#12161f]/96 p-5 shadow-2xl">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold text-amber-400">{activeNpcDialog.role}</p>
              <h3 className="font-display text-lg font-bold text-white">{activeNpcDialog.name}</h3>
            </div>
            <button
              onClick={() => setActiveNpcDialog(null)}
              className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-200">{activeNpcDialog.dialogue}</p>
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <button
              onClick={() => {
                setActiveNpcDialog(null);
                setRpgModalTab('quests');
              }}
              className="rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
            >
              Xem Nhiệm Vụ
            </button>
            <button
              onClick={() => {
                setActiveNpcDialog(null);
                setRpgModalTab('map');
              }}
              className="rounded-lg border border-white/15 bg-white/8 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/15"
            >
              Mở Cổng Dịch Chuyển
            </button>
          </div>
        </div>
      )}

      {/* Transient Event Toast */}
      {toast && (
        <div
          className={`pointer-events-none absolute left-1/2 z-20 -translate-x-1/2 rounded-lg border border-white/15 bg-[#0B0E14]/92 px-4 py-2 text-xs font-medium text-white shadow-lg ${
            bossHud && !hudHidden ? 'top-36' : 'top-16'
          }`}
        >
          {toast}
        </div>
      )}

      {/* Win Banner */}
      {wonTime !== null && (
        <div className="absolute top-28 left-1/2 z-20 -translate-x-1/2 rounded-xl border border-emerald-500/40 bg-[#0B0E14]/95 px-6 py-4 text-center shadow-2xl">
          <p className="font-display text-lg font-bold text-emerald-400">Chinh phục thành công!</p>
          <p className="mt-1 text-xs text-slate-300">
            Thời gian hoàn thành: <span className="font-mono font-semibold text-white tabular-nums">{wonTime}s</span>
          </p>
          <div className="mt-3 flex items-center justify-center gap-2">
            <button
              onClick={() => { setWonTime(null); respawnTriggerRef.current?.(); }}
              className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
            >
              Chơi lại
            </button>
            <button
              onClick={onExit}
              className="rounded-lg border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10"
            >
              Rời Game
            </button>
          </div>
        </div>
      )}

      {/* Touch D-Pad for mobile */}
      {!hudHidden && (
        <>
          <div className="pointer-events-auto absolute bottom-24 left-4 z-20 grid grid-cols-3 gap-1.5 sm:hidden">
            <div />
            <button onTouchStart={() => (touchMoveRef.current.y = -1)} onTouchEnd={() => (touchMoveRef.current.y = 0)} className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-[#0B0E14]/85 text-xs font-bold text-white">W</button>
            <div />
            <button onTouchStart={() => (touchMoveRef.current.x = -1)} onTouchEnd={() => (touchMoveRef.current.x = 0)} className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-[#0B0E14]/85 text-xs font-bold text-white">A</button>
            <button onTouchStart={() => (touchMoveRef.current.y = 1)} onTouchEnd={() => (touchMoveRef.current.y = 0)} className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-[#0B0E14]/85 text-xs font-bold text-white">S</button>
            <button onTouchStart={() => (touchMoveRef.current.x = 1)} onTouchEnd={() => (touchMoveRef.current.x = 0)} className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-[#0B0E14]/85 text-xs font-bold text-white">D</button>
          </div>
          <button
            onTouchStart={() => (touchMoveRef.current.jump = true)}
            className="pointer-events-auto absolute bottom-24 right-4 z-20 flex h-14 w-14 items-center justify-center rounded-full border border-blue-500/40 bg-blue-600/90 text-xs font-bold text-white sm:hidden"
          >
            Nhảy
          </button>
        </>
      )}

      {/* Bottom Dock: RPG Class Skill Hotbar (Z,X,C,V,R) + Action Badges + Gear 1–5 */}
      <div className="pointer-events-none absolute bottom-3 left-1/2 z-20 flex max-w-[calc(100vw-1rem)] -translate-x-1/2 flex-col items-center">
        <div className="mb-1 flex items-center gap-2">
          {comboHud > 0 && (
            <span className="rounded bg-amber-500/90 px-2 py-0.5 font-display text-[11px] font-black text-slate-950">
              COMBO x{comboHud}
            </span>
          )}
          {isGlidingHud && (
            <span className="rounded bg-sky-500/90 px-2 py-0.5 text-[11px] font-bold text-slate-950">
              ĐANG LƯỚT GIÓ
            </span>
          )}
          <button
            onClick={() => setHudHidden((v) => !v)}
            className="pointer-events-auto flex items-center gap-1 rounded-t-lg border border-b-0 border-white/12 bg-[#12161f]/90 px-3 py-0.5 text-[11px] font-medium text-slate-300 hover:text-white whitespace-nowrap"
          >
            {hudHidden ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            <span>{hudHidden ? 'Hiện HUD (H)' : 'Ẩn HUD (H)'}</span>
          </button>
        </div>

        {!hudHidden && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-[#12161f]/94 p-1.5 shadow-2xl">
            {/* 5 Class RPG Skills */}
            {activeCls.skills.map((sk, idx) => {
              const cd = skillCooldowns[sk.id] ?? 0;
              return (
                <button
                  key={sk.id}
                  onClick={() => castSkillTriggerRef.current?.(idx)}
                  title={`${sk.name} (${sk.key}) — ${sk.manaCost} MP`}
                  className={`relative flex h-13 w-14 sm:w-16 flex-col items-center justify-center overflow-hidden rounded-lg border text-[10px] font-semibold transition-all ${
                    sk.key === 'R'
                      ? 'border-amber-500/60 bg-amber-500/12 text-amber-200 hover:bg-amber-500/20'
                      : 'border-sky-500/35 bg-sky-500/10 text-sky-100 hover:bg-sky-500/20'
                  }`}
                >
                  <span className="absolute top-0.5 left-1 font-mono text-[10px] font-bold opacity-85">{sk.key}</span>
                  <span className="absolute top-0.5 right-1 font-mono text-[9px] text-sky-300">{sk.manaCost}</span>
                  <span className="mt-2 truncate max-w-[90%] px-1">{sk.name.split(' ')[0]}</span>
                  {cd > 0 && (
                    <div className="absolute inset-0 flex items-center justify-center bg-[#0B0E14]/82 font-mono text-xs font-bold text-amber-300">
                      {cd.toFixed(1)}
                    </div>
                  )}
                </button>
              );
            })}

            <div className="hidden sm:block h-9 w-px bg-white/12 mx-0.5" />

            {/* Dash / Heavy / Parry Action Triggers */}
            <button
              onClick={() => dashTriggerRef.current?.()}
              title="Lướt né (Q)"
              className="hidden sm:flex h-13 w-11 flex-col items-center justify-center rounded-lg border border-white/10 bg-white/4 text-[10px] text-slate-300 hover:bg-white/10"
            >
              <span className="font-mono font-bold text-white">Q</span>
              <span>Lướt</span>
            </button>
            <button
              onClick={() => heavyTriggerRef.current?.()}
              title="Đòn Nặng Choáng (F)"
              className="hidden sm:flex h-13 w-11 flex-col items-center justify-center rounded-lg border border-white/10 bg-white/4 text-[10px] text-slate-300 hover:bg-white/10"
            >
              <span className="font-mono font-bold text-white">F</span>
              <span>Nặng</span>
            </button>
            <button
              onClick={() => parryTriggerRef.current?.()}
              title="Đỡ đòn Parry (Chuột Phải)"
              className="hidden sm:flex h-13 w-11 flex-col items-center justify-center rounded-lg border border-white/10 bg-white/4 text-[10px] text-slate-300 hover:bg-white/10"
            >
              <Shield className="h-3.5 w-3.5 text-sky-300" />
              <span>Parry</span>
            </button>
            <button
              onClick={() => lockOnTriggerRef.current?.()}
              title="Khóa mục tiêu (T)"
              className={`hidden sm:flex h-13 w-11 flex-col items-center justify-center rounded-lg border text-[10px] transition-colors ${
                lockedTargetHud
                  ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                  : 'border-white/10 bg-white/4 text-slate-300 hover:bg-white/10'
              }`}
            >
              <Target className="h-3.5 w-3.5" />
              <span>Khóa (T)</span>
            </button>

            <div className="h-9 w-px bg-white/12 mx-0.5" />

            {/* HP / MP Potions (6 / 7) */}
            <button
              onClick={() => hpPotionTriggerRef.current?.()}
              title="Dùng Bình Máu +50% HP (6)"
              className="relative flex h-13 w-12 flex-col items-center justify-center rounded-lg border border-rose-500/45 bg-rose-500/12 text-[10px] font-semibold text-rose-200 hover:bg-rose-500/22"
            >
              <span className="absolute top-0.5 left-1 font-mono text-[9px] opacity-80">6</span>
              <span className="absolute top-0.5 right-1 font-mono text-[9px] font-bold text-white">{rpgState.hpPotions}</span>
              <Heart className="h-3.5 w-3.5 mt-1 fill-current text-rose-400" />
              <span>Bình HP</span>
            </button>
            <button
              onClick={() => mpPotionTriggerRef.current?.()}
              title="Dùng Bình Ma Lực +60% MP (7)"
              className="relative flex h-13 w-12 flex-col items-center justify-center rounded-lg border border-sky-500/45 bg-sky-500/12 text-[10px] font-semibold text-sky-200 hover:bg-sky-500/22"
            >
              <span className="absolute top-0.5 left-1 font-mono text-[9px] opacity-80">7</span>
              <span className="absolute top-0.5 right-1 font-mono text-[9px] font-bold text-white">{rpgState.mpPotions}</span>
              <Droplets className="h-3.5 w-3.5 mt-1 fill-current text-sky-400" />
              <span>Bình MP</span>
            </button>

            <div className="hidden md:block h-9 w-px bg-white/12 mx-0.5" />

            {/* Classic Roblox Gears 1–5 */}
            {GEARS.map((g) => {
              const active = equippedGear === g.id;
              return (
                <button
                  key={g.id}
                  onClick={() => {
                    setEquippedGear(g.id);
                    soundEngine.playEquip();
                  }}
                  className={`relative hidden md:flex h-13 w-14 flex-col items-center justify-center rounded-lg border text-[10px] font-semibold transition-all ${
                    active
                      ? `bg-white/15 ${g.color} ring-1 ring-white/40`
                      : 'border-white/8 bg-white/4 text-slate-400 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="absolute top-0.5 left-1 font-mono text-[10px] opacity-70">{g.key}</span>
                  {g.id === 'sword' && <Sword className="h-3.5 w-3.5 mb-0.5" />}
                  {g.id === 'speed_coil' && <Zap className="h-3.5 w-3.5 mb-0.5" />}
                  {g.id === 'gravity_coil' && <Wind className="h-3.5 w-3.5 mb-0.5" />}
                  {g.id === 'blaster' && <Shield className="h-3.5 w-3.5 mb-0.5" />}
                  {g.id === 'jetpack' && <Flame className="h-3.5 w-3.5 mb-0.5" />}
                  <span className="truncate max-w-[90%]">{g.label.split(' ')[0]}</span>
                </button>
              );
            })}

            <button
              onClick={() => respawnTriggerRef.current?.()}
              title="Hồi sinh (Backspace)"
              className="flex h-13 w-11 flex-col items-center justify-center rounded-lg border border-white/8 bg-white/4 text-[10px] font-medium text-slate-300 hover:bg-white/10 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5 mb-0.5" />
              <span>OOF</span>
            </button>
          </div>
        )}
      </div>

      {/* RPG Modals (Character / 12 Classes, Skill Tree, Inventory & Blacksmith, Quests, 10-Biome Map) */}
      {rpgModalTab && (
        <RpgModals
          initialTab={rpgModalTab}
          rpg={rpgState}
          coins={totalCoins}
          isOmegaWorld={isOmegaWorld}
          currentBiomeId={currentBiomeId}
          onUpdateRpg={onUpdateRpg}
          onSpendCoins={onSpendCoins}
          onTeleportBiome={(bid) => teleportTriggerRef.current?.(bid)}
          onClose={() => setRpgModalTab(null)}
        />
      )}

      {/* BTRoblox Explorer, Properties, Luau Source Viewer & WebGL Profiler */}
      {btrExplorerOpen && (
        <BtrExplorerModal
          game={game}
          btrSettings={btrSettings}
          telemetry={telemetry}
          onUpdateBtrSettings={onUpdateBtrSettings}
          onTeleportToPosition={(pos, label) => {
            teleportToPosTriggerRef.current?.(pos, label);
            setBtrExplorerOpen(false);
          }}
          onClose={() => setBtrExplorerOpen(false)}
        />
      )}

      {/* Esc Menu & FPS Unlocker / Graphics Modal */}
      {escOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-white/15 bg-[#141923] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
              <div className="flex items-center gap-3">
                <span className="inline-block h-4 w-4 rotate-12 rounded-[3px] border-[3px] border-white" />
                <h2 className="font-display text-lg font-bold text-white">{game.title}</h2>
              </div>
              <button
                onClick={() => setEscOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex gap-1 border-b border-white/10 bg-[#0f131b] px-6 py-2">
              <button
                onClick={() => setEscTab('menu')}
                className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
                  escTab === 'menu' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Trò chơi
              </button>
              <button
                onClick={() => setEscTab('settings')}
                className={`flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
                  escTab === 'settings' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Settings className="h-3.5 w-3.5" />
                <span>Cài đặt & FPS Unlocker</span>
              </button>
              <button
                onClick={() => setEscTab('controls')}
                className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
                  escTab === 'controls' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Phím tắt RPG
              </button>
            </div>

            <div className="p-6">
              {escTab === 'menu' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    onClick={() => setEscOpen(false)}
                    className="rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-500"
                  >
                    Tiếp tục chơi (Esc)
                  </button>
                  <button
                    onClick={() => {
                      setEscOpen(false);
                      respawnTriggerRef.current?.();
                    }}
                    className="rounded-xl border border-white/12 bg-white/5 px-4 py-3 text-sm font-semibold text-slate-200 hover:bg-white/10"
                  >
                    Hồi sinh nhân vật (Backspace)
                  </button>
                  <button
                    onClick={() => {
                      setEscOpen(false);
                      setRpgModalTab('character');
                    }}
                    className="rounded-xl border border-white/12 bg-white/5 px-4 py-3 text-sm font-semibold text-slate-200 hover:bg-white/10"
                  >
                    Hệ thống RPG & 12 Lớp Nhân Vật
                  </button>
                  <button
                    onClick={() => {
                      setEscOpen(false);
                      setBtrExplorerOpen(true);
                    }}
                    className="rounded-xl border border-amber-500/35 bg-amber-500/12 px-4 py-3 text-sm font-semibold text-amber-200 hover:bg-amber-500/20"
                  >
                    Mở BTRoblox Explorer & Profiler (F4)
                  </button>
                  <button
                    onClick={onOpenAvatarStudio}
                    className="rounded-xl border border-white/12 bg-white/5 px-4 py-3 text-sm font-semibold text-slate-200 hover:bg-white/10"
                  >
                    Tùy chỉnh Nhân vật 3D
                  </button>
                  <button
                    onClick={onExit}
                    className="rounded-xl border border-rose-500/40 bg-rose-600/20 px-4 py-3 text-sm font-semibold text-rose-300 hover:bg-rose-600/35"
                  >
                    Rời khỏi bản đồ
                  </button>
                </div>
              )}

              {escTab === 'settings' && (
                <div className="space-y-5 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-white">FPS Unlocker (Giới hạn FPS)</p>
                      <p className="text-xs text-slate-400">Mở khóa tốc độ khung hình tối đa theo màn hình</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {([60, 120, 144, 240, 0] as FpsLimit[]).map((val) => (
                        <button
                          key={val}
                          onClick={() => onUpdateSettings({ ...settings, fpsLimit: val })}
                          className={`rounded-lg px-3 py-1.5 font-mono text-xs font-semibold ${
                            settings.fpsLimit === val
                              ? 'bg-emerald-600 text-white'
                              : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          {val === 0 ? 'Không giới hạn' : `${val} FPS`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-white">Chế độ Đồ họa</p>
                      <p className="text-xs text-slate-400">Ưu tiên FPS tối đa hoặc bóng đổ Future Lighting</p>
                    </div>
                    <div className="flex gap-1.5">
                      {(
                        [
                          ['ultra_fps', 'Siêu mượt FPS'],
                          ['balanced', 'Cân bằng'],
                          ['high', 'Đồ họa Cao'],
                        ] as [GraphicsQuality, string][]
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          onClick={() => onUpdateSettings({ ...settings, graphics: id })}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                            settings.graphics === id
                              ? 'bg-blue-600 text-white'
                              : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <p className="font-semibold text-white">Góc nhìn FOV ({settings.fov}°)</p>
                    <input
                      type="range"
                      min={50}
                      max={100}
                      value={settings.fov}
                      onChange={(e) => onUpdateSettings({ ...settings, fov: Number(e.target.value) })}
                      className="w-44 accent-blue-600"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <p className="font-semibold text-white">Độ nhạy chuột ({settings.sensitivity.toFixed(1)}x)</p>
                    <input
                      type="range"
                      min={0.4}
                      max={2.4}
                      step={0.1}
                      value={settings.sensitivity}
                      onChange={(e) => onUpdateSettings({ ...settings, sensitivity: Number(e.target.value) })}
                      className="w-44 accent-blue-600"
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">Hiện bộ đếm FPS / ms</span>
                    <button
                      onClick={() => onUpdateSettings({ ...settings, showFps: !settings.showFps })}
                      className={`rounded-lg px-4 py-1.5 text-xs font-semibold ${
                        settings.showFps ? 'bg-emerald-600 text-white' : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      {settings.showFps ? 'Đang bật' : 'Đang tắt'}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="font-semibold text-white">Mở khóa VSync (Vượt 75Hz màn hình)</p>
                      <p className="text-xs text-slate-400">
                        Dùng MessageChannel khi chọn FPS Không giới hạn để vượt trần tần số quét
                      </p>
                    </div>
                    <button
                      onClick={() => onUpdateSettings({ ...settings, vsyncUnlocked: !settings.vsyncUnlocked })}
                      className={`shrink-0 rounded-lg px-4 py-1.5 text-xs font-semibold ${
                        settings.vsyncUnlocked !== false ? 'bg-emerald-600 text-white' : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      {settings.vsyncUnlocked !== false ? 'Đang bật' : 'Đang tắt'}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="font-semibold text-white">Chu kỳ Ngày / Đêm tự động</p>
                      <p className="text-xs text-slate-400">Chuyển đổi ánh sáng bầu trời theo thời gian thực trên Đại Lục</p>
                    </div>
                    <button
                      onClick={() =>
                        onUpdateSettings({
                          ...settings,
                          dayNightCycle: settings.dayNightCycle === false,
                        })
                      }
                      className={`shrink-0 rounded-lg px-4 py-1.5 text-xs font-semibold ${
                        settings.dayNightCycle !== false ? 'bg-blue-600 text-white' : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      {settings.dayNightCycle !== false ? 'Đang bật' : 'Đang tắt'}
                    </button>
                  </div>
                </div>
              )}

              {escTab === 'controls' && (
                <div className="grid grid-cols-2 gap-3 text-xs text-slate-300">
                  <div className="rounded-lg border border-white/8 bg-[#0f131b] p-3">
                    <span className="font-mono font-bold text-white">W A S D / Space (x2 = Lướt gió)</span>
                    <p className="mt-1 text-slate-400">Di chuyển, Nhảy kép & Giữ Space để lướt cánh</p>
                  </div>
                  <div className="rounded-lg border border-white/8 bg-[#0f131b] p-3">
                    <span className="font-mono font-bold text-white">Click Trái / F / Q / Chuột Phải</span>
                    <p className="mt-1 text-slate-400">Combo 3 đòn, Đòn nặng, Lướt né (i-frames), Parry</p>
                  </div>
                  <div className="rounded-lg border border-white/8 bg-[#0f131b] p-3">
                    <span className="font-mono font-bold text-white">Z / X / C / V / R &amp; T</span>
                    <p className="mt-1 text-slate-400">5 Kỹ năng Hệ phái &amp; Khóa mục tiêu (T)</p>
                  </div>
                  <div className="rounded-lg border border-white/8 bg-[#0f131b] p-3">
                    <span className="font-mono font-bold text-white">Phím 6 / 7 &amp; P / K / I / J / M</span>
                    <p className="mt-1 text-slate-400">Uống Bình HP/MP &amp; Mở hệ thống RPG</p>
                  </div>
                  <div className="rounded-lg border border-white/8 bg-[#0f131b] p-3">
                    <span className="font-mono font-bold text-white">Phím 1–5 / E</span>
                    <p className="mt-1 text-slate-400">Đổi Gear Roblox / Mở Rương, Đền Hồi Phục, NPC</p>
                  </div>
                  <div className="rounded-lg border border-white/8 bg-[#0f131b] p-3">
                    <span className="font-mono font-bold text-white">L / B / Backspace / H</span>
                    <p className="mt-1 text-slate-400">Shift-Lock, Emotes, Hồi sinh OOF, Ẩn HUD</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
