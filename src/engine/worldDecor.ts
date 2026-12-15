import * as THREE from 'three';
import { CompactPart, GameSceneData } from '../types/roblox';

export interface WorldDecorHandle {
  update: (timeSec: number) => void;
  dispose: () => void;
}

const _m = new THREE.Matrix4();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const _e = new THREE.Euler();

interface BlockItem {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  rx?: number;
  ry?: number;
  rz?: number;
  col: number;
}

export function createWorldDecor(
  scene: THREE.Scene,
  game: GameSceneData,
  activeParts: CompactPart[],
  spawnPoint: [number, number, number],
  floorY: number
): WorldDecorHandle {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const solidBlocks: BlockItem[] = [];
  const neonBlocks: BlockItem[] = [];
  const crystalItems: BlockItem[] = [];

  const [minX, minY, minZ, maxX, maxY, maxZ] = game.bounds;
  const cx = Number.isFinite(minX) ? (minX + maxX) * 0.5 : spawnPoint[0];
  const cz = Number.isFinite(minZ) ? (minZ + maxZ) * 0.5 : spawnPoint[2];
  const baseLevel = Math.max(floorY + 12, Number.isFinite(minY) ? Math.min(spawnPoint[1] - 4, minY + 15) : spawnPoint[1] - 4);
  const arenaRadius = Math.max(
    90,
    Math.min(420, Math.hypot(maxX - minX, maxZ - minZ) * 0.55)
  );

  const isHorror = game.genre === 'Sinh tồn & Kinh dị';
  const isSciFi = game.genre === 'Chiến đấu & FPS' || game.genre === 'Minigame & Đua xe';
  const grassCol = isHorror ? 0x2f3e2e : 0x2e8b57;
  const leafCol1 = isHorror ? 0x1e293b : 0x228b22;
  const leafCol2 = isHorror ? 0x334155 : 0x32cd32;
  const rockCol = 0x475569;
  const darkStone = 0x1e293b;
  const woodCol = 0x6b4423;
  const neonAccent = isHorror ? 0xa855f7 : isSciFi ? 0x38bdf8 : 0xf59e0b;

  const pushTree = (tx: number, ty: number, tz: number, scale = 1) => {
    // Trunk
    solidBlocks.push({ x: tx, y: ty + 3.2 * scale, z: tz, sx: 1.4 * scale, sy: 6.4 * scale, sz: 1.4 * scale, col: woodCol });
    // Layered Roblox canopy
    solidBlocks.push({ x: tx, y: ty + 7.2 * scale, z: tz, sx: 5.4 * scale, sy: 3.4 * scale, sz: 5.4 * scale, col: leafCol1 });
    solidBlocks.push({ x: tx, y: ty + 9.8 * scale, z: tz, sx: 3.8 * scale, sy: 2.6 * scale, sz: 3.8 * scale, col: leafCol2 });
    solidBlocks.push({ x: tx, y: ty + 11.6 * scale, z: tz, sx: 2.1 * scale, sy: 1.6 * scale, sz: 2.1 * scale, col: leafCol1 });
  };

  const pushWatchTower = (wx: number, wy: number, wz: number, height: number) => {
    // Stone base & shaft
    solidBlocks.push({ x: wx, y: wy + height * 0.5, z: wz, sx: 12, sy: height, sz: 12, col: darkStone });
    solidBlocks.push({ x: wx, y: wy + 3, z: wz, sx: 15, sy: 6, sz: 15, col: rockCol });
    // Crown battlements
    solidBlocks.push({ x: wx, y: wy + height + 1.5, z: wz, sx: 15, sy: 3, sz: 15, col: rockCol });
    for (const [bx, bz] of [[-6, -6], [6, -6], [-6, 6], [6, 6], [0, -6], [0, 6], [-6, 0], [6, 0]]) {
      solidBlocks.push({ x: wx + bx, y: wy + height + 4, z: wz + bz, sx: 2.4, sy: 2.4, sz: 2.4, col: darkStone });
    }
    // Glowing beacon & energy windows
    neonBlocks.push({ x: wx, y: wy + height + 7, z: wz, sx: 2.5, sy: 6, sz: 2.5, col: neonAccent });
    for (let h = 10; h < height - 4; h += 10) {
      neonBlocks.push({ x: wx, y: wy + h, z: wz, sx: 12.6, sy: 1.2, sz: 3.2, col: neonAccent });
      neonBlocks.push({ x: wx, y: wy + h, z: wz, sx: 3.2, sy: 1.2, sz: 12.6, col: neonAccent });
    }
  };

  // 1. Add trees & glowing crystals onto wide safe platforms inside the map
  let interiorDecorCount = 0;
  for (let i = 0; i < activeParts.length && interiorDecorCount < 28; i += Math.max(1, Math.floor(activeParts.length / 60))) {
    const p = activeParts[i];
    if (p[3] < 24 || p[5] < 24 || p[4] > 18 || p[13] > 0.1) continue;
    const distSpawn = Math.hypot(p[0] - spawnPoint[0], p[2] - spawnPoint[2]);
    if (distSpawn < 22) continue;
    const topY = p[1] + p[4] * 0.5;
    // Place near edges of large platforms so center paths remain wide open
    const edgeX = p[0] + (p[3] * 0.36) * (i % 2 === 0 ? 1 : -1);
    const edgeZ = p[2] + (p[5] * 0.36) * (i % 3 === 0 ? 1 : -1);
    if (i % 3 === 0) {
      crystalItems.push({ x: edgeX, y: topY + 2.2, z: edgeZ, sx: 1.6, sy: 3.8, sz: 1.6, col: neonAccent });
    } else {
      pushTree(edgeX, topY, edgeZ, 0.9 + (i % 3) * 0.25);
    }
    interiorDecorCount++;
  }

  // 2. Build 10 Surrounding Floating Sky Islands + Mega Watchtowers + Ancient Arches
  const islandCount = 10;
  for (let i = 0; i < islandCount; i++) {
    const ang = (i / islandCount) * Math.PI * 2 + 0.25;
    const dist = arenaRadius + 75 + (i % 3) * 48;
    const ix = cx + Math.cos(ang) * dist;
    const iz = cz + Math.sin(ang) * dist;
    const iy = baseLevel + 12 + Math.sin(i * 1.9) * 28;
    const iw = 34 + (i % 3) * 14;

    // Island grassy cap + tapered rocky underside
    solidBlocks.push({ x: ix, y: iy, z: iz, sx: iw, sy: 4.5, sz: iw, col: grassCol });
    solidBlocks.push({ x: ix, y: iy - 7, z: iz, sx: iw * 0.78, sy: 10, sz: iw * 0.78, col: rockCol });
    solidBlocks.push({ x: ix, y: iy - 16, z: iz, sx: iw * 0.45, sy: 10, sz: iw * 0.45, col: darkStone });

    if (i % 2 === 0) {
      pushWatchTower(ix, iy + 2.2, iz, 36 + (i % 3) * 14);
      pushTree(ix - iw * 0.28, iy + 2.2, iz + iw * 0.24, 1.3);
      pushTree(ix + iw * 0.26, iy + 2.2, iz - iw * 0.24, 1.15);
    } else {
      // Ancient Ruin Archway + Glowing Crystal Spire
      solidBlocks.push({ x: ix - 8, y: iy + 11, z: iz, sx: 4, sy: 18, sz: 4, col: rockCol });
      solidBlocks.push({ x: ix + 8, y: iy + 11, z: iz, sx: 4, sy: 18, sz: 4, col: rockCol });
      solidBlocks.push({ x: ix, y: iy + 21, z: iz, sx: 22, sy: 4, sz: 5, col: darkStone });
      crystalItems.push({ x: ix, y: iy + 9, z: iz, sx: 3.2, sy: 8.5, sz: 3.2, col: neonAccent });
      pushTree(ix - iw * 0.3, iy + 2.2, iz - iw * 0.2, 1.4);
      pushTree(ix + iw * 0.28, iy + 2.2, iz + iw * 0.25, 1.25);
    }
  }

  // 3. Distant Mountain Silhouette Ring rising out of the sea
  const mtnCount = 24;
  for (let i = 0; i < mtnCount; i++) {
    const ang = (i / mtnCount) * Math.PI * 2;
    const dist = arenaRadius + 290 + (i % 4) * 55;
    const mx = cx + Math.cos(ang) * dist;
    const mz = cz + Math.sin(ang) * dist;
    const mh = 95 + (i % 5) * 42;
    const mw = 85 + (i % 3) * 35;
    solidBlocks.push({ x: mx, y: floorY + mh * 0.45, z: mz, sx: mw, sy: mh, sz: mw, ry: i * 0.4, col: darkStone });
    solidBlocks.push({ x: mx, y: floorY + mh * 0.92, z: mz, sx: mw * 0.55, sy: mh * 0.25, sz: mw * 0.55, ry: i * 0.4 + 0.3, col: 0x64748b });
  }

  // Build InstancedMeshes (only 3 draw calls total!)
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const crysGeo = new THREE.OctahedronGeometry(1, 0);
  geos.push(boxGeo, crysGeo);

  const solidMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, metalness: 0.06 });
  const neonMat = new THREE.MeshStandardMaterial({ color: neonAccent, emissive: neonAccent, emissiveIntensity: 1.35, roughness: 0.2 });
  const crysMat = new THREE.MeshStandardMaterial({ color: neonAccent, emissive: neonAccent, emissiveIntensity: 1.5, roughness: 0.15, metalness: 0.35 });
  mats.push(solidMat, neonMat, crysMat);

  if (solidBlocks.length > 0) {
    const im = new THREE.InstancedMesh(boxGeo, solidMat, solidBlocks.length);
    for (let i = 0; i < solidBlocks.length; i++) {
      const b = solidBlocks[i];
      _p.set(b.x, b.y, b.z);
      _e.set(b.rx ?? 0, b.ry ?? 0, b.rz ?? 0);
      _q.setFromEuler(_e);
      _s.set(b.sx, b.sy, b.sz);
      _m.compose(_p, _q, _s);
      im.setMatrixAt(i, _m);
      _c.setHex(b.col);
      im.setColorAt(i, _c);
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
    scene.add(im);
  }

  if (neonBlocks.length > 0) {
    const im = new THREE.InstancedMesh(boxGeo, neonMat, neonBlocks.length);
    for (let i = 0; i < neonBlocks.length; i++) {
      const b = neonBlocks[i];
      _p.set(b.x, b.y, b.z);
      _q.identity();
      _s.set(b.sx, b.sy, b.sz);
      _m.compose(_p, _q, _s);
      im.setMatrixAt(i, _m);
    }
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    scene.add(im);
  }

  let crysMesh: THREE.InstancedMesh | null = null;
  if (crystalItems.length > 0) {
    crysMesh = new THREE.InstancedMesh(crysGeo, crysMat, crystalItems.length);
    for (let i = 0; i < crystalItems.length; i++) {
      const b = crystalItems[i];
      _p.set(b.x, b.y, b.z);
      _q.identity();
      _s.set(b.sx, b.sy, b.sz);
      _m.compose(_p, _q, _s);
      crysMesh.setMatrixAt(i, _m);
    }
    crysMesh.instanceMatrix.needsUpdate = true;
    crysMesh.computeBoundingSphere();
    scene.add(crysMesh);
  }

  return {
    update(timeSec) {
      if (!crysMesh) return;
      for (let i = 0; i < crystalItems.length; i++) {
        const b = crystalItems[i];
        _p.set(b.x, b.y + Math.sin(timeSec * 2.2 + i) * 0.65, b.z);
        _e.set(0, timeSec * 1.1 + i, 0);
        _q.setFromEuler(_e);
        _s.set(b.sx, b.sy, b.sz);
        _m.compose(_p, _q, _s);
        crysMesh.setMatrixAt(i, _m);
      }
      crysMesh.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
