import * as THREE from 'three';
import { ETERNAL_BIOMES, getBiomeAtPosition, REGIONAL_MONSTER_ARCHETYPES } from '../data/rpgData';
import { BiomeDef, BiomeId } from '../types/rpg';
import { CompactNpc, CompactPart, GameSceneData, PartRole } from '../types/roblox';

export interface WorldPortalPoint {
  biomeId: BiomeId;
  name: string;
  x: number;
  y: number;
  z: number;
}

export interface WorldNpcPoint {
  biomeId: BiomeId;
  name: string;
  role: string;
  dialogue: string;
  x: number;
  y: number;
  z: number;
}

export interface WorldChestPoint {
  id: string;
  biomeId: BiomeId;
  biomeName: string;
  x: number;
  y: number;
  z: number;
  opened: boolean;
}

export interface WorldShrinePoint {
  biomeId: BiomeId;
  name: string;
  x: number;
  y: number;
  z: number;
}

export interface LivingWorldHandle {
  portals: WorldPortalPoint[];
  npcs: WorldNpcPoint[];
  chests: WorldChestPoint[];
  shrines: WorldShrinePoint[];
  markChestOpened: (chestId: string) => void;
  update: (dt: number, elapsed: number, playerPos: THREE.Vector3) => void;
  dispose: () => void;
}

export const OMEGA_WORLD_ID = 'omega-eternal-world';

function terrainHeightAt(x: number, z: number): number {
  const b = getBiomeAtPosition(x, z);
  const d = Math.hypot(x - b.center[0], z - b.center[1]);
  const fade = Math.max(0, 1 - d / (b.radius * 1.35));
  const undulation =
    Math.sin(x * 0.025) * Math.cos(z * 0.025) * 2.2 +
    Math.sin(x * 0.06 + z * 0.04) * 0.85;
  if (b.id === 'abyssal_ocean') {
    return b.baseY + undulation * 0.55;
  }
  if (b.id === 'dragonfall_mountains' || b.id === 'volcanic_dominion') {
    const ridge = Math.sin(x * 0.045) * Math.sin(z * 0.045) * 4.5 * (1 - fade);
    return b.baseY + fade * 2 + ridge;
  }
  return b.baseY + undulation * (1 - fade * 0.7);
}

function createTerrainDetailTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e8ecf1';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 1400; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.09)';
    ctx.fillRect(x, y, 4 + (i % 5), 3 + (i % 4));
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(64, 64);
  return tex;
}

/**
 * Generates the 10-Biome Legends of the Eternal World GameSceneData with full
 * solid architecture, stone bridges, stairways, landmarks, portals, and bosses.
 */
export function buildOmegaEternalWorldScene(): GameSceneData {
  const parts: CompactPart[] = [];
  const npcs: CompactNpc[] = [];
  const spawns: [number, number, number][] = [[0, 10.5, 22]];

  const pushBox = (
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    col: number,
    matCode = 1,
    role: PartRole = PartRole.Normal,
    canCollide = true,
    ry = 0,
    tr = 0
  ) => {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0));
    const flags = (canCollide ? 1 : 0) | ((role & 15) << 1);
    parts.push([
      Math.round(x * 10) / 10,
      Math.round(y * 10) / 10,
      Math.round(z * 10) / 10,
      Math.round(sx * 10) / 10,
      Math.round(sy * 10) / 10,
      Math.round(sz * 10) / 10,
      Number(q.x.toFixed(4)),
      Number(q.y.toFixed(4)),
      Number(q.z.toFixed(4)),
      Number(q.w.toFixed(4)),
      col,
      1,
      matCode,
      tr,
      flags,
    ]);
  };

  for (let bi = 0; bi < ETERNAL_BIOMES.length; bi++) {
    const b = ETERNAL_BIOMES[bi];
    const [bx, bz] = b.center;
    const by = b.baseY;

    const platW = b.id === 'eternal_capital' ? 150 : 210;
    pushBox(bx, by - 4, bz, platW, 8, platW, b.groundColor, b.id === 'frozen_eternity' ? 20 : 16);
    pushBox(bx, by - 9, bz, platW + 52, 8, platW + 52, b.groundColor, 7);

    // Biome Checkpoint Citadel Pad & Teleport Gate Pedestal
    pushBox(bx + 26, by + 0.5, bz + 18, 12, 1, 12, b.accentColor, 2, PartRole.Checkpoint);
    pushBox(bx - 18, by + 1, bz + 26, 8, 2, 8, 0x38bdf8, 2, PartRole.Pad);

    if (b.id === 'kingdom_of_dawn') {
      pushBox(bx, by + 12, bz - 42, 46, 24, 24, 0xe2e8f0, 9);
      pushBox(bx, by + 26, bz - 42, 50, 4, 28, 0x2563eb, 11);
      for (const tx of [-24, 24]) {
        for (const tz of [-54, -30]) {
          pushBox(bx + tx, by + 18, bz + tz, 10, 36, 10, 0xcbd5e1, 9);
          pushBox(bx + tx, by + 38, bz + tz, 13, 4, 13, 0xfbbf24, 2);
        }
      }
      pushBox(bx, by + 0.6, bz - 10, 16, 1.2, 46, 0x94a3b8, 16);
    } else if (b.id === 'emerald_forest') {
      pushBox(bx, by + 20, bz - 35, 16, 40, 16, 0x78350f, 3);
      pushBox(bx, by + 42, bz - 35, 58, 10, 58, 0x16a34a, 1376);
      pushBox(bx, by + 51, bz - 35, 38, 8, 38, 0x22c55e, 1376);
      pushBox(bx, by + 20, bz - 26.2, 5, 40, 1.2, 0x34d399, 2, PartRole.Climbable);
      for (let k = -2; k <= 2; k += 2) {
        pushBox(bx + k * 14, by + 8, bz + 10, 5, 16, 5, 0x065f46, 16);
        pushBox(bx + k * 14, by + 17, bz + 10, 3, 3, 3, 0x34d399, 2);
      }
    } else if (b.id === 'dragonfall_mountains') {
      for (let s = 0; s < 4; s++) {
        pushBox(bx, by + 3 + s * 4, bz - 36, 54 - s * 10, 4, 42 - s * 6, 0x475569, 16);
      }
      for (const sx of [-1, 1]) {
        for (let r = 0; r < 4; r++) {
          pushBox(bx + sx * 16, by + 16 + r * 3, bz - 22 - r * 9, 3, 18, 3, 0xf1f5f9, 10, PartRole.Normal, true, sx * 0.25);
        }
      }
      pushBox(bx, by + 22, bz - 36, 8, 12, 8, 0xf97316, 2);
    } else if (b.id === 'frozen_eternity') {
      pushBox(bx, by + 15, bz - 38, 42, 30, 26, 0xbae6fd, 20, PartRole.Normal, true, 0, 0.25);
      for (const sx of [-22, 0, 22]) {
        pushBox(bx + sx, by + 26, bz - 38, 10, 52, 10, 0x7dd3fc, 20, PartRole.Normal, true, 0, 0.2);
        pushBox(bx + sx, by + 54, bz - 38, 6, 8, 6, 0x38bdf8, 2);
      }
    } else if (b.id === 'crimson_desert') {
      for (let step = 0; step < 6; step++) {
        const w = 64 - step * 9;
        pushBox(bx, by + step * 5 + 2.5, bz - 40, w, 5, w, 0xb45309, 16);
      }
      pushBox(bx, by + 33, bz - 40, 8, 6, 8, 0xfacc15, 2);
      for (const sx of [-24, 24]) {
        pushBox(bx + sx, by + 14, bz - 2, 5, 28, 5, 0xd97706, 16);
        pushBox(bx + sx, by + 29, bz - 2, 3, 4, 3, 0xfef08a, 2);
      }
    } else if (b.id === 'abyssal_ocean') {
      pushBox(bx, by + 10, bz - 34, 34, 20, 34, 0x155e75, 16);
      pushBox(bx, by + 22, bz - 34, 22, 6, 22, 0x22d3ee, 2);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        pushBox(bx + Math.cos(ang) * 44, by + 0.5, bz + Math.sin(ang) * 44, 14, 2, 14, 0x0ea5e9, 16);
      }
    } else if (b.id === 'celestial_islands') {
      pushBox(bx, by + 14, bz - 34, 48, 28, 30, 0xf8fafc, 10);
      for (let c = -18; c <= 18; c += 12) {
        pushBox(bx + c, by + 12, bz - 16, 3.5, 24, 3.5, 0xfde047, 12);
      }
      pushBox(bx, by + 28, bz - 26, 54, 4, 42, 0xfbbf24, 12);
      for (let st = 0; st < 10; st++) {
        pushBox(bx, by - st * 3, bz + 55 + st * 11, 18, 2, 12, 0xfef08a, 2);
      }
    } else if (b.id === 'volcanic_dominion') {
      pushBox(bx, by + 8, bz - 52, 58, 16, 14, 0x1c1917, 7);
      pushBox(bx - 28, by + 8, bz - 32, 14, 16, 44, 0x1c1917, 7);
      pushBox(bx + 28, by + 8, bz - 32, 14, 16, 44, 0x1c1917, 7);
      pushBox(bx, by + 0.4, bz - 32, 40, 1, 30, 0xef4444, 2, PartRole.Killbrick);
      pushBox(bx + 28, by + 22, bz - 32, 10, 16, 10, 0xf97316, 2);
    } else if (b.id === 'shadow_empire') {
      pushBox(bx, by + 16, bz - 38, 44, 32, 22, 0x0f0720, 7);
      for (const sx of [-24, 24]) {
        pushBox(bx + sx, by + 26, bz - 38, 10, 52, 10, 0x1e1b4b, 7);
        pushBox(bx + sx, by + 54, bz - 38, 4, 10, 4, 0xa855f7, 2);
      }
      pushBox(bx, by + 12, bz - 18, 18, 22, 4, 0x7e22ce, 2, PartRole.Normal, false);
    } else if (b.id === 'eternal_capital') {
      pushBox(bx, by + 18, bz - 36, 56, 36, 36, 0xe2e8f0, 10);
      pushBox(bx, by + 40, bz - 36, 30, 14, 30, 0xfbbf24, 12);
      pushBox(bx, by + 54, bz - 36, 8, 18, 8, 0x38bdf8, 2);
      const sealCols = [0xfbbf24, 0x34d399, 0xf97316, 0x38bdf8, 0xeab308, 0xa855f7, 0xf43f5e];
      for (let i = 0; i < 7; i++) {
        const ang = (i / 7) * Math.PI * 2;
        pushBox(bx + Math.cos(ang) * 44, by + 7, bz + Math.sin(ang) * 44, 4, 14, 4, 0x1e293b, 12);
        pushBox(bx + Math.cos(ang) * 44, by + 15.5, bz + Math.sin(ang) * 44, 2.8, 2.8, 2.8, sealCols[i], 2);
      }
      pushBox(bx, by + 1, bz - 10, 10, 1.5, 10, 0x10b981, 2, PartRole.Win);
    }

    npcs.push([bx, by + 1.5, bz - 8, b.bossName, b.accentColor, b.groundColor, 0x0f172a, 2, 450 + b.bossLevel * 24]);
    const pack = REGIONAL_MONSTER_ARCHETYPES[b.id];
    for (let m = 0; m < pack.length; m++) {
      const ang = (m / pack.length) * Math.PI * 2 + 0.5;
      const mx = bx + Math.cos(ang) * 46;
      const mz = bz + Math.sin(ang) * 46;
      npcs.push([mx, by + 1.5, mz, pack[m].name, b.accentColor, b.groundColor, 0x1e293b, 1, pack[m].hp]);
    }
  }

  const roadTargets: BiomeId[] = ['emerald_forest', 'dragonfall_mountains', 'frozen_eternity', 'crimson_desert', 'eternal_capital', 'abyssal_ocean', 'volcanic_dominion', 'shadow_empire'];
  const dawn = ETERNAL_BIOMES[0];
  for (const tid of roadTargets) {
    const t = ETERNAL_BIOMES.find((x) => x.id === tid)!;
    const dx = t.center[0] - dawn.center[0];
    const dz = t.center[1] - dawn.center[1];
    const dist = Math.hypot(dx, dz);
    const ry = Math.atan2(dx, dz);
    const steps = Math.max(4, Math.floor(dist / 36));
    for (let s = 1; s < steps; s++) {
      const frac = s / steps;
      const px = dawn.center[0] + dx * frac;
      const pz = dawn.center[1] + dz * frac;
      const py = dawn.baseY + (t.baseY - dawn.baseY) * frac - 1.4;
      pushBox(px, py, pz, 14, 2.5, 34, 0x64748b, 16, PartRole.Normal, true, ry);
    }
  }

  return {
    id: OMEGA_WORLD_ID,
    title: 'Project Omega — Đại Lục Vĩnh Hằng (10 Vùng Đất)',
    fileName: 'omega_eternal_world.rbxl',
    genre: 'Nhập vai & Phiêu lưu',
    format: 'Binary',
    fileSize: 2_840_000,
    totalInstances: parts.length * 4,
    totalParts: parts.length,
    renderedParts: parts.length,
    scriptCount: 42,
    hasTerrain: true,
    spawns,
    lighting: {
      clockTime: 10.5,
      brightness: 1.8,
      fogEnd: 2600,
      fogColor: 0xbae6fd,
    },
    bounds: [-850, -20, -700, 850, 120, 700],
    parts,
    npcs,
  };
}

/**
 * Builds continuous textured terrain mesh, instanced 10-biome foliage/crystals/ruins,
 * 10 interactive Treasure Chests, 10 Healing Shrines, 10 Portals, 10 Quest NPCs,
 * and living wildlife & weather motes.
 */
export function createLivingOpenWorld(
  scene: THREE.Scene,
  isOmegaWorld: boolean,
  anchorPos: [number, number, number],
  floorY: number,
  castShadows: boolean,
  initiallyOpenedChests: string[] = []
): LivingWorldHandle {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  const root = new THREE.Group();
  scene.add(root);

  const portals: WorldPortalPoint[] = [];
  const npcs: WorldNpcPoint[] = [];
  const chests: WorldChestPoint[] = [];
  const shrines: WorldShrinePoint[] = [];
  const portalRings: THREE.Mesh[] = [];
  const npcMarkers: THREE.Mesh[] = [];
  const shrineCrystals: THREE.Mesh[] = [];
  const chestMeshes = new Map<string, { lid: THREE.Mesh; gem: THREE.Mesh }>();

  const _m = new THREE.Matrix4();
  const _p = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _s = new THREE.Vector3();
  const _e = new THREE.Euler();
  const _col = new THREE.Color();

  if (isOmegaWorld) {
    // 1. Continuous Textured Vertex-Colored Biome Terrain Mesh
    const size = 1650;
    const segs = 128;
    const tGeo = new THREE.PlaneGeometry(size, size, segs, segs);
    tGeo.rotateX(-Math.PI / 2);
    const posAttr = tGeo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(posAttr.count * 3);

    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const b = getBiomeAtPosition(vx, vz);
      const hy = terrainHeightAt(vx, vz) - 1.2;
      posAttr.setY(i, hy);
      _col.setHex(b.groundColor);
      const shade = 0.86 + Math.sin(vx * 0.035) * Math.cos(vz * 0.035) * 0.14;
      colors[i * 3] = Math.min(1, _col.r * shade);
      colors[i * 3 + 1] = Math.min(1, _col.g * shade);
      colors[i * 3 + 2] = Math.min(1, _col.b * shade);
    }
    tGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    tGeo.computeVertexNormals();
    geos.push(tGeo);

    const detailTex = createTerrainDetailTexture();
    texs.push(detailTex);
    const tMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: detailTex,
      roughness: 0.88,
      metalness: 0.04,
    });
    mats.push(tMat);
    const terrainMesh = new THREE.Mesh(tGeo, tMat);
    terrainMesh.receiveShadow = castShadows;
    root.add(terrainMesh);

    // 2. Dense Batched InstancedMesh Biome Vegetation, Crystals & Rocks (Only 4 Draw Calls!)
    const treePlacements: Array<{ x: number; y: number; z: number; scale: number; leafCol: number }> = [];
    const crystalPlacements: Array<{ x: number; y: number; z: number; sx: number; sy: number; col: number; rot: number }> = [];
    const rockPlacements: Array<{ x: number; y: number; z: number; sx: number; sy: number; sz: number; col: number }> = [];

    for (let bi = 0; bi < ETERNAL_BIOMES.length; bi++) {
      const b = ETERNAL_BIOMES[bi];
      const [bx, bz] = b.center;
      const by = b.baseY;

      for (let k = 0; k < 22; k++) {
        const ang = (k / 22) * Math.PI * 2 + bi * 0.7;
        const rad = 52 + ((k * 19) % 44);
        const px = bx + Math.cos(ang) * rad;
        const pz = bz + Math.sin(ang) * rad;
        const scale = 0.9 + (k % 5) * 0.28;

        if (b.id === 'kingdom_of_dawn' || b.id === 'emerald_forest' || b.id === 'frozen_eternity' || b.id === 'celestial_islands') {
          const leafCol =
            b.id === 'frozen_eternity'
              ? 0xbae6fd
              : b.id === 'celestial_islands'
              ? 0xfef08a
              : b.id === 'emerald_forest'
              ? 0x16a34a
              : 0x22c55e;
          treePlacements.push({ x: px, y: by, z: pz, scale, leafCol });
        } else {
          crystalPlacements.push({
            x: px,
            y: by,
            z: pz,
            sx: 1.1 + (k % 3) * 0.5,
            sy: 4.5 + (k % 4) * 2.4,
            col: b.accentColor,
            rot: k * 0.6,
          });
        }

        if (k % 2 === 0) {
          rockPlacements.push({
            x: px + 6,
            y: by + 0.5,
            z: pz - 5,
            sx: 2.2 + (k % 3),
            sy: 1.4 + (k % 2) * 0.9,
            sz: 2.0 + (k % 3),
            col: b.id === 'crimson_desert' ? 0xb45309 : b.id === 'volcanic_dominion' ? 0x1c1917 : 0x475569,
          });
        }
      }
    }

    if (treePlacements.length > 0) {
      const trunkGeo = new THREE.CylinderGeometry(0.45, 0.75, 4.8, 7);
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
      const leafGeo = new THREE.ConeGeometry(2.8, 6.2, 7);
      const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72 });
      geos.push(trunkGeo, leafGeo);
      mats.push(trunkMat, leafMat);

      const trunkIM = new THREE.InstancedMesh(trunkGeo, trunkMat, treePlacements.length);
      const leafIM = new THREE.InstancedMesh(leafGeo, leafMat, treePlacements.length);
      for (let i = 0; i < treePlacements.length; i++) {
        const tp = treePlacements[i];
        _e.set(0, i * 0.7, 0);
        _q.setFromEuler(_e);

        _p.set(tp.x, tp.y + 2.4 * tp.scale, tp.z);
        _s.set(tp.scale, tp.scale, tp.scale);
        _m.compose(_p, _q, _s);
        trunkIM.setMatrixAt(i, _m);

        _p.set(tp.x, tp.y + 6.4 * tp.scale, tp.z);
        _m.compose(_p, _q, _s);
        leafIM.setMatrixAt(i, _m);
        _col.setHex(tp.leafCol);
        leafIM.setColorAt(i, _col);
      }
      trunkIM.instanceMatrix.needsUpdate = true;
      leafIM.instanceMatrix.needsUpdate = true;
      if (leafIM.instanceColor) leafIM.instanceColor.needsUpdate = true;
      root.add(trunkIM, leafIM);
    }

    if (crystalPlacements.length > 0) {
      const crysGeo = new THREE.ConeGeometry(1.4, 1, 5);
      const crysMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.25,
        metalness: 0.35,
      });
      geos.push(crysGeo);
      mats.push(crysMat);
      const crysIM = new THREE.InstancedMesh(crysGeo, crysMat, crystalPlacements.length);
      for (let i = 0; i < crystalPlacements.length; i++) {
        const cp = crystalPlacements[i];
        _p.set(cp.x, cp.y + cp.sy * 0.5, cp.z);
        _e.set((i % 3 - 1) * 0.12, cp.rot, ((i + 1) % 3 - 1) * 0.12);
        _q.setFromEuler(_e);
        _s.set(cp.sx, cp.sy, cp.sx);
        _m.compose(_p, _q, _s);
        crysIM.setMatrixAt(i, _m);
        _col.setHex(cp.col);
        crysIM.setColorAt(i, _col);
      }
      crysIM.instanceMatrix.needsUpdate = true;
      if (crysIM.instanceColor) crysIM.instanceColor.needsUpdate = true;
      root.add(crysIM);
    }

    if (rockPlacements.length > 0) {
      const rockGeo = new THREE.DodecahedronGeometry(1, 0);
      const rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
      geos.push(rockGeo);
      mats.push(rockMat);
      const rockIM = new THREE.InstancedMesh(rockGeo, rockMat, rockPlacements.length);
      for (let i = 0; i < rockPlacements.length; i++) {
        const rp = rockPlacements[i];
        _p.set(rp.x, rp.y, rp.z);
        _e.set(i * 0.4, i * 0.9, 0);
        _q.setFromEuler(_e);
        _s.set(rp.sx, rp.sy, rp.sz);
        _m.compose(_p, _q, _s);
        rockIM.setMatrixAt(i, _m);
        _col.setHex(rp.col);
        rockIM.setColorAt(i, _col);
      }
      rockIM.instanceMatrix.needsUpdate = true;
      if (rockIM.instanceColor) rockIM.instanceColor.needsUpdate = true;
      root.add(rockIM);
    }

    // 3. Portals, Named NPCs, Treasure Chests & Healing Shrines in each Biome
    const ringGeo = new THREE.TorusGeometry(4.2, 0.35, 10, 32);
    const coreGeo = new THREE.CircleGeometry(3.8, 24);
    const npcBodyGeo = new THREE.CapsuleGeometry(0.68, 1.1, 6, 10);
    const npcHeadGeo = new THREE.SphereGeometry(0.65, 12, 10);
    const markerGeo = new THREE.OctahedronGeometry(0.5, 0);

    const chestBaseGeo = new THREE.BoxGeometry(2.6, 1.3, 1.8);
    const chestLidGeo = new THREE.BoxGeometry(2.7, 0.65, 1.9);
    const chestGemGeo = new THREE.OctahedronGeometry(0.45, 0);

    const shrinePedGeo = new THREE.CylinderGeometry(2.2, 2.8, 1.2, 8);
    const shrineCryGeo = new THREE.OctahedronGeometry(1.15, 0);

    const woodChestMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65 });
    const goldChestMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.85 });
    const shrineStoneMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 });
    const shrineGlowMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf5cd30, roughness: 0.48 });
    const mkMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xeab308, emissiveIntensity: 1.4 });

    geos.push(ringGeo, coreGeo, npcBodyGeo, npcHeadGeo, markerGeo, chestBaseGeo, chestLidGeo, chestGemGeo, shrinePedGeo, shrineCryGeo);
    mats.push(woodChestMat, goldChestMat, shrineStoneMat, shrineGlowMat, skinMat, mkMat);

    for (const b of ETERNAL_BIOMES) {
      // Teleport Portal
      const px = b.center[0] + 26;
      const pz = b.center[1] + 18;
      const py = b.baseY + 4.8;

      const pMat = new THREE.MeshStandardMaterial({
        color: b.accentColor,
        emissive: b.accentColor,
        emissiveIntensity: 1.25,
        roughness: 0.2,
      });
      const cMat = new THREE.MeshBasicMaterial({
        color: b.accentColor,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      mats.push(pMat, cMat);

      const pRing = new THREE.Mesh(ringGeo, pMat);
      pRing.position.set(px, py, pz);
      const pDisc = new THREE.Mesh(coreGeo, cMat);
      pDisc.position.set(px, py, pz);
      root.add(pRing, pDisc);
      portalRings.push(pRing);
      portals.push({ biomeId: b.id, name: b.name, x: px, y: b.baseY + 1, z: pz });

      // Quest NPC
      const nx = b.center[0] - 10;
      const nz = b.center[1] + 18;
      const ny = b.baseY + 1.0;
      const robeMat = new THREE.MeshStandardMaterial({ color: b.accentColor, roughness: 0.5 });
      mats.push(robeMat);

      const nBody = new THREE.Mesh(npcBodyGeo, robeMat);
      nBody.position.set(nx, ny + 1.2, nz);
      const nHead = new THREE.Mesh(npcHeadGeo, skinMat);
      nHead.position.set(nx, ny + 2.85, nz);
      const nMark = new THREE.Mesh(markerGeo, mkMat);
      nMark.position.set(nx, ny + 4.35, nz);
      root.add(nBody, nHead, nMark);
      npcMarkers.push(nMark);
      npcs.push({
        biomeId: b.id,
        name: b.npcName,
        role: b.npcRole,
        dialogue: b.npcDialogue,
        x: nx,
        y: ny,
        z: nz,
      });

      // Interactive Treasure Chest (placed near landmark side)
      const chestId = `chest_${b.id}`;
      const cx = b.center[0] + 34;
      const cz = b.center[1] - 26;
      const cy = b.baseY + 0.65;
      const alreadyOpen = initiallyOpenedChests.includes(chestId);

      const cBase = new THREE.Mesh(chestBaseGeo, woodChestMat);
      cBase.position.set(cx, cy, cz);
      const cLid = new THREE.Mesh(chestLidGeo, goldChestMat);
      cLid.position.set(cx, cy + (alreadyOpen ? 1.15 : 0.9), cz + (alreadyOpen ? -0.55 : 0));
      if (alreadyOpen) cLid.rotation.x = -0.85;
      const cGem = new THREE.Mesh(chestGemGeo, pMat);
      cGem.position.set(cx, cy + 2.2, cz);
      cGem.visible = !alreadyOpen;
      root.add(cBase, cLid, cGem);
      chestMeshes.set(chestId, { lid: cLid, gem: cGem });
      chests.push({
        id: chestId,
        biomeId: b.id,
        biomeName: b.name,
        x: cx,
        y: b.baseY,
        z: cz,
        opened: alreadyOpen,
      });

      // Healing Sanctuary Shrine
      const sx = b.center[0] - 28;
      const sz = b.center[1] + 6;
      const sy = b.baseY + 0.6;
      const sPed = new THREE.Mesh(shrinePedGeo, shrineStoneMat);
      sPed.position.set(sx, sy, sz);
      const sCry = new THREE.Mesh(shrineCryGeo, shrineGlowMat);
      sCry.position.set(sx, sy + 2.6, sz);
      root.add(sPed, sCry);
      shrineCrystals.push(sCry);
      shrines.push({
        biomeId: b.id,
        name: `Đền Hồi Phục ${b.name}`,
        x: sx,
        y: b.baseY,
        z: sz,
      });
    }
  }

  // Living Wildlife: Flying Bird Flock (48) & Swimming Fish School (36)
  const birdCount = 48;
  const birdGeo = new THREE.ConeGeometry(0.42, 1.5, 4);
  birdGeo.rotateX(Math.PI / 2);
  const birdMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  geos.push(birdGeo);
  mats.push(birdMat);
  const birdMesh = new THREE.InstancedMesh(birdGeo, birdMat, birdCount);
  birdMesh.frustumCulled = false;
  root.add(birdMesh);

  const fishCount = 36;
  const fishGeo = new THREE.ConeGeometry(0.4, 1.8, 5);
  fishGeo.rotateX(Math.PI / 2);
  const fishMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.25, roughness: 0.25 });
  geos.push(fishGeo);
  mats.push(fishMat);
  const fishMesh = new THREE.InstancedMesh(fishGeo, fishMat, fishCount);
  fishMesh.frustumCulled = false;
  root.add(fishMesh);

  // Weather Motes (64)
  const moteCount = 64;
  const moteGeo = new THREE.OctahedronGeometry(0.24, 0);
  const moteMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.68 });
  geos.push(moteGeo);
  mats.push(moteMat);
  const moteMesh = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
  moteMesh.frustumCulled = false;
  root.add(moteMesh);

  const moteSeeds = Array.from({ length: moteCount }, () => ({
    ox: (Math.random() - 0.5) * 90,
    oy: Math.random() * 28,
    oz: (Math.random() - 0.5) * 90,
    spd: 0.6 + Math.random() * 1.4,
    phase: Math.random() * Math.PI * 2,
  }));

  let currentBiomeWeather: BiomeDef['weather'] = 'clear';

  const markChestOpened = (chestId: string) => {
    const ch = chests.find((c) => c.id === chestId);
    if (ch) ch.opened = true;
    const refs = chestMeshes.get(chestId);
    if (refs) {
      refs.lid.rotation.x = -0.85;
      refs.lid.position.y += 0.25;
      refs.lid.position.z -= 0.55;
      refs.gem.visible = false;
    }
  };

  const update = (dt: number, elapsed: number, playerPos: THREE.Vector3) => {
    for (let i = 0; i < portalRings.length; i++) {
      portalRings[i].rotation.y = elapsed * 0.9 + i;
    }
    for (let i = 0; i < npcMarkers.length; i++) {
      npcMarkers[i].rotation.y = elapsed * 2.2 + i;
      npcMarkers[i].position.y += Math.sin(elapsed * 3.5 + i) * dt * 0.45;
    }
    for (let i = 0; i < shrineCrystals.length; i++) {
      shrineCrystals[i].rotation.y = elapsed * 1.6 + i;
    }

    const baseBx = isOmegaWorld ? 0 : anchorPos[0];
    const baseBz = isOmegaWorld ? 0 : anchorPos[2];
    const baseBy = isOmegaWorld ? 38 : anchorPos[1] + 28;
    for (let i = 0; i < birdCount; i++) {
      const flock = i % 4;
      const cx = baseBx + (flock - 1.5) * (isOmegaWorld ? 210 : 45);
      const cz = baseBz + ((flock % 2) * 2 - 1) * (isOmegaWorld ? 140 : 35);
      const r = 24 + (i % 6) * 8;
      const ang = elapsed * (0.35 + (i % 3) * 0.08) + i * 0.42;
      const bx = cx + Math.cos(ang) * r;
      const bz = cz + Math.sin(ang) * r;
      const by = baseBy + Math.sin(elapsed * 2 + i) * 3.5 + (i % 5) * 2.2;
      _p.set(bx, by, bz);
      _e.set(0, -ang, Math.sin(elapsed * 9 + i) * 0.18);
      _q.setFromEuler(_e);
      _s.set(1.2, 0.45, 1.1);
      _m.compose(_p, _q, _s);
      birdMesh.setMatrixAt(i, _m);
    }
    birdMesh.instanceMatrix.needsUpdate = true;

    const fishCx = isOmegaWorld ? 0 : anchorPos[0];
    const fishCz = isOmegaWorld ? 420 : anchorPos[2];
    const fishY = isOmegaWorld ? -1.5 : floorY + 0.5;
    for (let i = 0; i < fishCount; i++) {
      const r = 18 + (i % 7) * 9;
      const ang = -elapsed * (0.45 + (i % 4) * 0.07) + i * 0.55;
      _p.set(fishCx + Math.cos(ang) * r, fishY + Math.sin(elapsed * 2 + i) * 0.4, fishCz + Math.sin(ang) * r);
      _e.set(0, -ang + Math.PI, 0);
      _q.setFromEuler(_e);
      _s.set(1, 1, 1);
      _m.compose(_p, _q, _s);
      fishMesh.setMatrixAt(i, _m);
    }
    fishMesh.instanceMatrix.needsUpdate = true;

    if (isOmegaWorld) {
      const b = getBiomeAtPosition(playerPos.x, playerPos.z);
      if (b.weather !== currentBiomeWeather) {
        currentBiomeWeather = b.weather;
        const col =
          b.weather === 'snow' ? 0xe0f2fe :
          b.weather === 'embers' ? 0xf97316 :
          b.weather === 'leaves' ? 0x4ade80 :
          b.weather === 'sand' ? 0xfdba74 :
          b.weather === 'shadow_motes' ? 0xa855f7 :
          b.weather === 'rain' ? 0x38bdf8 :
          0xfef08a;
        moteMat.color.setHex(col);
      }
    }

    const falling = currentBiomeWeather === 'snow' || currentBiomeWeather === 'rain' || currentBiomeWeather === 'leaves';
    for (let i = 0; i < moteCount; i++) {
      const sd = moteSeeds[i];
      const dy = falling
        ? 28 - ((elapsed * sd.spd * (currentBiomeWeather === 'rain' ? 14 : 3.5) + sd.oy) % 28)
        : (elapsed * sd.spd * 2.2 + sd.oy) % 26;
      const driftX = Math.sin(elapsed * 1.4 + sd.phase) * 3;
      const driftZ = Math.cos(elapsed * 1.2 + sd.phase) * 3;
      _p.set(playerPos.x + sd.ox + driftX, playerPos.y - 2 + dy, playerPos.z + sd.oz + driftZ);
      _e.set(elapsed + i, elapsed * 0.8 + i, 0);
      _q.setFromEuler(_e);
      _s.setScalar(currentBiomeWeather === 'rain' ? 0.55 : 0.9);
      _m.compose(_p, _q, _s);
      moteMesh.setMatrixAt(i, _m);
    }
    moteMesh.instanceMatrix.needsUpdate = true;
  };

  return {
    portals,
    npcs,
    chests,
    shrines,
    markChestOpened,
    update,
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
      scene.remove(root);
    },
  };
}
