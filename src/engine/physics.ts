import * as THREE from 'three';
import { CompactPart, PartRole } from '../types/roblox';

export interface PhysicsPart {
  index: number;
  x: number;
  y: number;
  z: number;
  hx: number;
  hy: number;
  hz: number;
  shape: number;
  canCollide: boolean;
  role: PartRole;
  invQuat: THREE.Quaternion;
  quat: THREE.Quaternion;
  upY: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

const CELL_SIZE = 28;
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _up = new THREE.Vector3();

function hashCell(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

export class WorldPhysics {
  private parts: PhysicsPart[] = [];
  private largeParts: PhysicsPart[] = [];
  private grid = new Map<string, number[]>();
  private seenStamp: Uint32Array;
  private stamp = 1;

  constructor(compactParts: CompactPart[]) {
    for (let i = 0; i < compactParts.length; i++) {
      const cp = compactParts[i];
      const flags = cp[14] ?? 1;
      const canCollide = (flags & 1) === 1;
      const role = ((flags >> 1) & 15) as PartRole;
      if (!canCollide && role === PartRole.Normal) continue;

      const x = cp[0], y = cp[1], z = cp[2];
      const hx = cp[3] * 0.5, hy = cp[4] * 0.5, hz = cp[5] * 0.5;
      const quat = new THREE.Quaternion(cp[6], cp[7], cp[8], cp[9]).normalize();
      const invQuat = quat.clone().invert();

      // Compute rotated world AABB extents
      const m = new THREE.Matrix4().makeRotationFromQuaternion(quat);
      const e = m.elements;
      const ex = Math.abs(e[0]) * hx + Math.abs(e[4]) * hy + Math.abs(e[8]) * hz;
      const ey = Math.abs(e[1]) * hx + Math.abs(e[5]) * hy + Math.abs(e[9]) * hz;
      const ez = Math.abs(e[2]) * hx + Math.abs(e[6]) * hy + Math.abs(e[10]) * hz;

      _up.set(0, 1, 0).applyQuaternion(quat);

      const pp: PhysicsPart = {
        index: this.parts.length,
        x, y, z, hx, hy, hz,
        shape: cp[11],
        canCollide,
        role,
        invQuat,
        quat,
        upY: _up.y,
        minX: x - ex, maxX: x + ex,
        minY: y - ey, maxY: y + ey,
        minZ: z - ez, maxZ: z + ez,
      };
      this.parts.push(pp);

      if (ex > 65 || ez > 65) {
        this.largeParts.push(pp);
      } else {
        const cx0 = Math.floor(pp.minX / CELL_SIZE);
        const cx1 = Math.floor(pp.maxX / CELL_SIZE);
        const cz0 = Math.floor(pp.minZ / CELL_SIZE);
        const cz1 = Math.floor(pp.maxZ / CELL_SIZE);
        for (let cx = cx0; cx <= cx1; cx++) {
          for (let cz = cz0; cz <= cz1; cz++) {
            const k = hashCell(cx, cz);
            let arr = this.grid.get(k);
            if (!arr) { arr = []; this.grid.set(k, arr); }
            arr.push(pp.index);
          }
        }
      }
    }
    this.seenStamp = new Uint32Array(Math.max(1, this.parts.length));
  }

  private queryNearby(px: number, pz: number, radius: number, out: PhysicsPart[]) {
    out.length = 0;
    this.stamp++;
    if (this.stamp >= 0xfffffffe) {
      this.seenStamp.fill(0);
      this.stamp = 1;
    }
    for (let i = 0; i < this.largeParts.length; i++) {
      const lp = this.largeParts[i];
      if (px + radius >= lp.minX && px - radius <= lp.maxX && pz + radius >= lp.minZ && pz - radius <= lp.maxZ) {
        out.push(lp);
      }
    }
    const cx0 = Math.floor((px - radius) / CELL_SIZE);
    const cx1 = Math.floor((px + radius) / CELL_SIZE);
    const cz0 = Math.floor((pz - radius) / CELL_SIZE);
    const cz1 = Math.floor((pz + radius) / CELL_SIZE);
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const arr = this.grid.get(hashCell(cx, cz));
        if (!arr) continue;
        for (let i = 0; i < arr.length; i++) {
          const idx = arr[i];
          if (this.seenStamp[idx] === this.stamp) continue;
          this.seenStamp[idx] = this.stamp;
          out.push(this.parts[idx]);
        }
      }
    }
  }

  private readonly nearbyBuf: PhysicsPart[] = [];

  public stepPlayer(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    dt: number,
    onEvent: (role: PartRole, part: PhysicsPart) => void
  ): { grounded: boolean; climbing: boolean; groundY: number } {
    const RADIUS = 1.05;
    const HEIGHT = 4.9;
    const STEP_UP = 1.25;

    this.queryNearby(pos.x, pos.z, RADIUS + 3.5, this.nearbyBuf);

    let grounded = false;
    let climbing = false;
    let bestGroundY = -Infinity;

    // 1. Trigger checks & climbing check
    for (let i = 0; i < this.nearbyBuf.length; i++) {
      const p = this.nearbyBuf[i];
      if (pos.x + RADIUS < p.minX || pos.x - RADIUS > p.maxX) continue;
      if (pos.z + RADIUS < p.minZ || pos.z - RADIUS > p.maxZ) continue;
      if (pos.y + HEIGHT < p.minY || pos.y > p.maxY + 0.6) continue;

      if (p.role !== PartRole.Normal) {
        _v1.set(pos.x - p.x, pos.y + HEIGHT * 0.45 - p.y, pos.z - p.z).applyQuaternion(p.invQuat);
        if (
          Math.abs(_v1.x) <= p.hx + RADIUS + 0.25 &&
          Math.abs(_v1.y) <= p.hy + HEIGHT * 0.5 &&
          Math.abs(_v1.z) <= p.hz + RADIUS + 0.25
        ) {
          if (p.role === PartRole.Climbable) {
            climbing = true;
          } else {
            onEvent(p.role, p);
          }
        }
      }
    }

    // 2. Horizontal OBB collision resolution (only for solid colliders above step threshold)
    const torsoBottom = pos.y + STEP_UP;
    const torsoTop = pos.y + HEIGHT - 0.25;

    for (let i = 0; i < this.nearbyBuf.length; i++) {
      const p = this.nearbyBuf[i];
      if (!p.canCollide) continue;
      if (pos.x + RADIUS < p.minX || pos.x - RADIUS > p.maxX) continue;
      if (pos.z + RADIUS < p.minZ || pos.z - RADIUS > p.maxZ) continue;
      if (torsoTop < p.minY || torsoBottom > p.maxY) continue;

      const midY = (torsoBottom + torsoTop) * 0.5;
      const halfTorso = (torsoTop - torsoBottom) * 0.5;
      _v1.set(pos.x - p.x, midY - p.y, pos.z - p.z).applyQuaternion(p.invQuat);

      let effHy = p.hy;
      if (p.shape === 3 && Math.abs(_v1.z) <= p.hz + RADIUS) {
        // Wedge height at local Z
        const frac = THREE.MathUtils.clamp((_v1.z + p.hz) / Math.max(0.01, p.hz * 2), 0, 1);
        const wedgeTop = -p.hy + frac * (p.hy * 2);
        if (_v1.y - halfTorso > wedgeTop - 0.4) continue;
        effHy = Math.max(-p.hy + 0.1, wedgeTop);
      }

      const ox = p.hx + RADIUS - Math.abs(_v1.x);
      const oy = effHy + halfTorso - Math.abs(_v1.y);
      const oz = p.hz + RADIUS - Math.abs(_v1.z);

      if (ox > 0 && oy > 0 && oz > 0) {
        if (oy < ox && oy < oz && Math.abs(p.upY) > 0.7) {
          // Ceiling bonk or top step
          if (_v1.y < 0 && vel.y > 0) {
            vel.y = 0;
          }
        } else if (ox < oz) {
          _v2.set(_v1.x >= 0 ? ox : -ox, 0, 0).applyQuaternion(p.quat);
          pos.x += _v2.x;
          pos.z += _v2.z;
        } else {
          _v2.set(0, 0, _v1.z >= 0 ? oz : -oz).applyQuaternion(p.quat);
          pos.x += _v2.x;
          pos.z += _v2.z;
        }
      }
    }

    // 3. Vertical ground / support check
    const footProbeY = pos.y + STEP_UP;
    for (let i = 0; i < this.nearbyBuf.length; i++) {
      const p = this.nearbyBuf[i];
      if (!p.canCollide) continue;
      if (pos.x + RADIUS * 0.85 < p.minX || pos.x - RADIUS * 0.85 > p.maxX) continue;
      if (pos.z + RADIUS * 0.85 < p.minZ || pos.z - RADIUS * 0.85 > p.maxZ) continue;
      if (p.maxY < pos.y - 1.5 || p.minY > footProbeY + 0.5) continue;

      _v1.set(pos.x - p.x, footProbeY - p.y, pos.z - p.z).applyQuaternion(p.invQuat);
      if (Math.abs(_v1.x) <= p.hx + RADIUS * 0.72 && Math.abs(_v1.z) <= p.hz + RADIUS * 0.72) {
        let localTopY = p.hy;
        if (p.shape === 3) {
          const frac = THREE.MathUtils.clamp((_v1.z + p.hz) / Math.max(0.01, p.hz * 2), 0, 1);
          localTopY = -p.hy + frac * (p.hy * 2);
        } else if (p.shape === 0) {
          const r2 = Math.max(0, p.hx * p.hx - _v1.x * _v1.x - _v1.z * _v1.z);
          localTopY = Math.sqrt(r2);
        }

        let worldTopY = p.maxY;
        if (p.upY > 0.75) {
          _v2.set(_v1.x, localTopY, _v1.z).applyQuaternion(p.quat);
          worldTopY = p.y + _v2.y;
        } else {
          worldTopY = p.maxY;
        }

        if (worldTopY <= pos.y + STEP_UP && worldTopY >= pos.y - 0.55 - Math.max(0, -vel.y * dt)) {
          if (worldTopY > bestGroundY) {
            bestGroundY = worldTopY;
          }
        }
      }
    }

    if (bestGroundY > -Infinity && vel.y <= 0.1) {
      pos.y = bestGroundY;
      vel.y = 0;
      grounded = true;
    }

    return { grounded, climbing, groundY: bestGroundY };
  }
}
