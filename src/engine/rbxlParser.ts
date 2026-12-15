import { CompactPart, GameGenre, GameSceneData, PartRole, RbxExplorerNode } from '../types/roblox';

const BRICK_COLORS: Record<number, number> = {
  1: 0xf2f3f3, 2: 0xa1a5a2, 3: 0xf9e999, 5: 0xd7c59a, 6: 0xc2dab8, 9: 0xe8bac8,
  11: 0x80bbdb, 12: 0xcb8442, 18: 0xcc8e69, 21: 0xc4281c, 22: 0xc470a0, 23: 0x0d69ac,
  24: 0xf5cd30, 25: 0x624732, 26: 0x1b2a35, 27: 0x6d6e6c, 28: 0x287f47, 29: 0xa1c48c,
  36: 0xf3cf9b, 37: 0x4b974b, 38: 0xa05f35, 40: 0xececec, 41: 0xcd544b, 43: 0x7bb6e8,
  102: 0x6e99ca, 104: 0x6b327c, 105: 0xe29b40, 106: 0xda8541, 107: 0x008f9c, 119: 0xa4bd47,
  135: 0x74869d, 141: 0x27462d, 192: 0x694028, 193: 0xcf6024, 194: 0xa3a2a5, 196: 0x23478b,
  199: 0x635f62, 208: 0xe5e4df, 301: 0x506d54, 1001: 0xf8f8f8, 1003: 0x111111,
  1004: 0xff0000, 1009: 0xffff00, 1010: 0x0000ff, 1019: 0x00ffff, 1020: 0x00ff00,
};

const MATERIAL_MAP: Record<number, number> = {
  256: 0, 272: 1, 288: 2, 512: 3, 528: 4, 768: 5, 784: 6, 800: 6, 816: 7, 832: 8, 848: 9,
  864: 10, 880: 11, 1040: 12, 1056: 13, 1072: 14, 1088: 15, 1280: 16, 1296: 17,
  1312: 18, 1376: 16, 1536: 19, 1568: 20, 1584: 21,
};

const NORMALS = [
  [1, 0, 0], [0, 1, 0], [0, 0, 1],
  [-1, 0, 0], [0, -1, 0], [0, 0, -1],
];

function orientIdToMatrix(oid: number): number[] {
  const idx = oid - 1;
  const r = NORMALS[Math.floor(idx / 6)] || [1, 0, 0];
  const u = NORMALS[idx % 6] || [0, 1, 0];
  const b = [
    r[1] * u[2] - r[2] * u[1],
    r[2] * u[0] - r[0] * u[2],
    r[0] * u[1] - r[1] * u[0],
  ];
  return [r[0], u[0], b[0], r[1], u[1], b[1], r[2], u[2], b[2]];
}

function mat3ToQuat(m: number[]): [number, number, number, number] {
  const m00 = m[0], m01 = m[1], m02 = m[2];
  const m10 = m[3], m11 = m[4], m12 = m[5];
  const m20 = m[6], m21 = m[7], m22 = m[8];
  const trace = m00 + m11 + m22;
  let qx: number, qy: number, qz: number, qw: number;
  if (trace > 0) {
    const s = 0.5 / Math.sqrt(trace + 1);
    qw = 0.25 / s;
    qx = (m21 - m12) * s;
    qy = (m02 - m20) * s;
    qz = (m10 - m01) * s;
  } else if (m00 > m11 && m00 > m22) {
    const s = 2 * Math.sqrt(1 + m00 - m11 - m22);
    qw = (m21 - m12) / s;
    qx = 0.25 * s;
    qy = (m01 + m10) / s;
    qz = (m02 + m20) / s;
  } else if (m11 > m22) {
    const s = 2 * Math.sqrt(1 + m11 - m00 - m22);
    qw = (m02 - m20) / s;
    qx = (m01 + m10) / s;
    qy = 0.25 * s;
    qz = (m12 + m21) / s;
  } else {
    const s = 2 * Math.sqrt(1 + m22 - m00 - m11);
    qw = (m10 - m01) / s;
    qx = (m02 + m20) / s;
    qy = (m12 + m21) / s;
    qz = 0.25 * s;
  }
  const len = Math.hypot(qx, qy, qz, qw) || 1;
  return [qx / len, qy / len, qz / len, qw / len];
}

function lz4Decompress(src: Uint8Array, uncompLen: number): Uint8Array {
  const out = new Uint8Array(uncompLen);
  let i = 0, o = 0;
  while (i < src.length) {
    const token = src[i++];
    let litLen = token >> 4;
    if (litLen === 15) {
      let b: number;
      do { b = src[i++]; litLen += b; } while (b === 255 && i < src.length);
    }
    if (litLen > 0) {
      out.set(src.subarray(i, i + litLen), o);
      i += litLen;
      o += litLen;
    }
    if (i >= src.length) break;
    const offset = src[i] | (src[i + 1] << 8);
    i += 2;
    let matchLen = (token & 0x0f) + 4;
    if ((token & 0x0f) === 15) {
      let b: number;
      do { b = src[i++]; matchLen += b; } while (b === 255 && i < src.length);
    }
    for (let k = 0; k < matchLen; k++) {
      out[o] = out[o - offset];
      o++;
    }
  }
  return out;
}

function readUInt32LE(b: Uint8Array, p: number): number {
  return (b[p] | (b[p + 1] << 8) | (b[p + 2] << 16) | (b[p + 3] << 24)) >>> 0;
}

function readInt32LE(b: Uint8Array, p: number): number {
  return (b[p] | (b[p + 1] << 8) | (b[p + 2] << 16) | (b[p + 3] << 24)) >> 0;
}

function readInterleavedUInt32(buf: Uint8Array, off: number, count: number): Uint32Array {
  const res = new Uint32Array(count);
  for (let i = 0; i < count; i++) {
    res[i] = ((buf[off + i] << 24) | (buf[off + count + i] << 16) | (buf[off + 2 * count + i] << 8) | buf[off + 3 * count + i]) >>> 0;
  }
  return res;
}

function readInterleavedInt32(buf: Uint8Array, off: number, count: number): Int32Array {
  const u = readInterleavedUInt32(buf, off, count);
  const res = new Int32Array(count);
  for (let i = 0; i < count; i++) res[i] = (u[i] >>> 1) ^ -(u[i] & 1);
  return res;
}

function readInterleavedFloat32(buf: Uint8Array, off: number, count: number): Float32Array {
  const u = readInterleavedUInt32(buf, off, count);
  const res = new Float32Array(count);
  const dv = new DataView(new ArrayBuffer(4));
  for (let i = 0; i < count; i++) {
    const bits = ((u[i] >>> 1) | ((u[i] & 1) << 31)) >>> 0;
    dv.setUint32(0, bits, false);
    res[i] = dv.getFloat32(0, false);
  }
  return res;
}

interface RawInst {
  id: number;
  cname: string;
  parent: number;
  name: string;
  source?: string;
  anchored?: boolean;
  disabled?: boolean;
  soundId?: string;
  valueStr?: string;
  pos?: [number, number, number];
  size?: [number, number, number];
  quat?: [number, number, number, number];
  color?: number;
  tr?: number;
  col?: boolean;
  shape?: number;
  mat?: number;
}

const PART_CLASSES = new Set([
  'Part', 'WedgePart', 'CornerWedgePart', 'TrussPart',
  'SpawnLocation', 'Seat', 'VehicleSeat', 'MeshPart', 'UnionOperation', 'FlagStand'
]);

const SCRIPT_CLASSES = new Set(['Script', 'LocalScript', 'ModuleScript']);

function detectRole(inst: RawInst): PartRole {
  const n = (inst.name || '').toLowerCase();
  if (inst.cname === 'SpawnLocation') return PartRole.Spawn;
  if (/(win|finish|goal|endpad|wintp|victory)/.test(n)) return PartRole.Win;
  if (/(checkpoint|stage|ckpt)/.test(n)) return PartRole.Checkpoint;
  if (/(kill|lava|death|hurt|damage|acid|laser|spike|hazard)/.test(n)) return PartRole.Killbrick;
  if (/(speed|boost|conveyor|pad|jump|bounce|trampoline)/.test(n)) return PartRole.Pad;
  if (/(coin|gem|cash|money|collect|dropper|orb|star|crystal)/.test(n)) return PartRole.Collectible;
  if (inst.cname === 'TrussPart') return PartRole.Climbable;
  return PartRole.Normal;
}

export function parseRbxlBuffer(buffer: ArrayBuffer, fileName: string): GameSceneData {
  const bytes = new Uint8Array(buffer);
  const dec = new TextDecoder('utf-8');
  const head = dec.decode(bytes.subarray(0, 16));
  const isBinary = head.startsWith('<roblox!');

  const instances = new Map<number, RawInst>();
  let scriptCount = 0;
  let hasTerrain = false;
  const lighting = { clockTime: 14, brightness: 2, fogEnd: 1000 };

  if (isBinary) {
    let pos = 32;
    const classes = new Map<number, { cname: string; refs: number[] }>();
    while (pos + 16 <= bytes.length) {
      const tag = dec.decode(bytes.subarray(pos, pos + 4));
      const compLen = readUInt32LE(bytes, pos + 4);
      const uncompLen = readUInt32LE(bytes, pos + 8);
      const payload = bytes.subarray(pos + 16, pos + 16 + (compLen || uncompLen));
      const data = compLen === 0 ? payload : lz4Decompress(payload, uncompLen);

      if (tag === 'INST') {
        const cid = readInt32LE(data, 0);
        const nlen = readInt32LE(data, 4);
        const cname = dec.decode(data.subarray(8, 8 + nlen));
        const count = readInt32LE(data, 9 + nlen);
        const ids = readInterleavedInt32(data, 13 + nlen, count);
        let acc = 0;
        const refs: number[] = [];
        for (let i = 0; i < count; i++) {
          acc += ids[i];
          refs.push(acc);
          instances.set(acc, { id: acc, cname, parent: -1, name: cname });
        }
        if (SCRIPT_CLASSES.has(cname)) scriptCount += count;
        if (cname === 'Terrain' && count > 0) hasTerrain = true;
        classes.set(cid, { cname, refs });
      } else if (tag === 'PROP') {
        const cid = readInt32LE(data, 0);
        const nlen = readInt32LE(data, 4);
        const pname = dec.decode(data.subarray(8, 8 + nlen));
        const ptype = data[8 + nlen];
        const cls = classes.get(cid);
        if (cls) {
          const count = cls.refs.length;
          let p = 9 + nlen;
          const isPart = PART_CLASSES.has(cls.cname);
          const isScript = SCRIPT_CLASSES.has(cls.cname);
          if (pname === 'Name' && ptype === 0x01) {
            for (let i = 0; i < count; i++) {
              const sl = readInt32LE(data, p);
              p += 4;
              if (sl >= 0 && p + sl <= data.length) {
                instances.get(cls.refs[i])!.name = dec.decode(data.subarray(p, p + sl));
                p += sl;
              }
            }
          } else if (isScript && pname === 'Source' && ptype === 0x01) {
            for (let i = 0; i < count; i++) {
              const sl = readInt32LE(data, p);
              p += 4;
              if (sl >= 0 && p + sl <= data.length) {
                instances.get(cls.refs[i])!.source = dec.decode(data.subarray(p, p + sl));
                p += sl;
              }
            }
          } else if (isScript && pname === 'Disabled' && ptype === 0x02) {
            for (let i = 0; i < count; i++) instances.get(cls.refs[i])!.disabled = data[p + i] !== 0;
          } else if (cls.cname === 'Sound' && pname === 'SoundId' && ptype === 0x01) {
            for (let i = 0; i < count; i++) {
              const sl = readInt32LE(data, p);
              p += 4;
              if (sl >= 0 && p + sl <= data.length) {
                instances.get(cls.refs[i])!.soundId = dec.decode(data.subarray(p, p + sl));
                p += sl;
              }
            }
          } else if (cls.cname === 'Lighting' && pname === 'ClockTime' && ptype === 0x04) {
            const vals = readInterleavedFloat32(data, p, count);
            if (vals.length > 0 && Number.isFinite(vals[0])) lighting.clockTime = Math.round(vals[0] * 10) / 10;
          } else if (cls.cname === 'Lighting' && pname === 'Brightness' && ptype === 0x04) {
            const vals = readInterleavedFloat32(data, p, count);
            if (vals.length > 0 && Number.isFinite(vals[0])) lighting.brightness = Math.round(vals[0] * 10) / 10;
          } else if (cls.cname === 'Lighting' && pname === 'FogEnd' && ptype === 0x04) {
            const vals = readInterleavedFloat32(data, p, count);
            if (vals.length > 0 && Number.isFinite(vals[0])) lighting.fogEnd = Math.round(vals[0]);
          } else if (isPart) {
            if ((pname === 'size' || pname === 'Size') && ptype === 0x0e) {
              const xs = readInterleavedFloat32(data, p, count);
              const ys = readInterleavedFloat32(data, p + 4 * count, count);
              const zs = readInterleavedFloat32(data, p + 8 * count, count);
              for (let i = 0; i < count; i++) instances.get(cls.refs[i])!.size = [xs[i], ys[i], zs[i]];
            } else if (pname === 'CFrame' && ptype === 0x10) {
              const quats: [number, number, number, number][] = [];
              const dv = new DataView(data.buffer, data.byteOffset, data.byteLength);
              for (let i = 0; i < count; i++) {
                const oid = data[p++];
                if (oid === 0) {
                  const m: number[] = [];
                  for (let j = 0; j < 9; j++) m.push(dv.getFloat32(p + j * 4, true));
                  p += 36;
                  quats.push(mat3ToQuat(m));
                } else {
                  quats.push(mat3ToQuat(orientIdToMatrix(oid)));
                }
              }
              const xs = readInterleavedFloat32(data, p, count);
              const ys = readInterleavedFloat32(data, p + 4 * count, count);
              const zs = readInterleavedFloat32(data, p + 8 * count, count);
              for (let i = 0; i < count; i++) {
                const inst = instances.get(cls.refs[i])!;
                inst.pos = [xs[i], ys[i], zs[i]];
                inst.quat = quats[i];
              }
            } else if (pname === 'Color3uint8' && ptype === 0x1a) {
              for (let i = 0; i < count; i++) {
                const r = data[p + i], g = data[p + count + i], b = data[p + 2 * count + i];
                instances.get(cls.refs[i])!.color = (r << 16) | (g << 8) | b;
              }
            } else if (pname === 'BrickColor' && (ptype === 0x0b || ptype === 0x03)) {
              const bcs = ptype === 0x0b ? readInterleavedUInt32(data, p, count) : readInterleavedInt32(data, p, count);
              for (let i = 0; i < count; i++) {
                const inst = instances.get(cls.refs[i])!;
                if (inst.color === undefined) inst.color = BRICK_COLORS[bcs[i]] ?? 0xa3a2a5;
              }
            } else if (pname === 'Transparency' && ptype === 0x04) {
              const tr = readInterleavedFloat32(data, p, count);
              for (let i = 0; i < count; i++) instances.get(cls.refs[i])!.tr = tr[i];
            } else if (pname === 'CanCollide' && ptype === 0x02) {
              for (let i = 0; i < count; i++) instances.get(cls.refs[i])!.col = data[p + i] !== 0;
            } else if (pname === 'Anchored' && ptype === 0x02) {
              for (let i = 0; i < count; i++) instances.get(cls.refs[i])!.anchored = data[p + i] !== 0;
            } else if ((pname === 'shape' || pname === 'Shape') && ptype === 0x12) {
              const sh = readInterleavedUInt32(data, p, count);
              for (let i = 0; i < count; i++) instances.get(cls.refs[i])!.shape = sh[i];
            } else if (pname === 'Material' && ptype === 0x12) {
              const mat = readInterleavedUInt32(data, p, count);
              for (let i = 0; i < count; i++) instances.get(cls.refs[i])!.mat = MATERIAL_MAP[mat[i]] ?? 0;
            }
          }
        }
      } else if (tag === 'PRNT') {
        const count = readInt32LE(data, 1);
        const childD = readInterleavedInt32(data, 5, count);
        const parentD = readInterleavedInt32(data, 5 + 4 * count, count);
        let ca = 0, pa = 0;
        for (let i = 0; i < count; i++) {
          ca += childD[i];
          pa += parentD[i];
          if (instances.has(ca)) instances.get(ca)!.parent = pa;
        }
      }
      pos += 16 + (compLen || uncompLen);
      if (tag === 'END\0') break;
    }
  } else {
    const text = dec.decode(bytes);
    const tokens = text.split(/(<Item\s+class="[^"]+"[^>]*>|<\/Item>|<Properties>|<\/Properties>)/);
    let nextId = 1;
    const stack = [-1];
    let curInst: RawInst | null = null;
    let inProps = false;

    for (const tok of tokens) {
      if (!tok) continue;
      if (tok.startsWith('<Item ')) {
        const m = tok.match(/class="([^"]+)"/);
        const cname = m ? m[1] : 'Instance';
        const id = nextId++;
        const inst: RawInst = { id, cname, parent: stack[stack.length - 1], name: cname };
        instances.set(id, inst);
        if (SCRIPT_CLASSES.has(cname)) scriptCount++;
        if (cname === 'Terrain') hasTerrain = true;
        stack.push(id);
        curInst = inst;
      } else if (tok === '</Item>') {
        stack.pop();
        const topId = stack[stack.length - 1];
        curInst = topId > 0 ? instances.get(topId) ?? null : null;
      } else if (tok === '<Properties>') {
        inProps = true;
      } else if (tok === '</Properties>') {
        inProps = false;
      } else if (inProps && curInst) {
        const nameM = tok.match(/<string name="Name">([^<]*)<\/string>/);
        if (nameM) curInst.name = nameM[1];
        if (SCRIPT_CLASSES.has(curInst.cname)) {
          const srcM = tok.match(/<(?:ProtectedString|string) name="Source">([\s\S]*?)<\/(?:ProtectedString|string)>/);
          if (srcM) {
            curInst.source = srcM[1]
              .replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, '$1')
              .replace(/&lt;/g, '<')
              .replace(/&gt;/g, '>')
              .replace(/&amp;/g, '&')
              .replace(/&quot;/g, '"');
          }
          const disM = tok.match(/<bool name="Disabled">(true|false)<\/bool>/);
          if (disM) curInst.disabled = disM[1] === 'true';
        }
        if (PART_CLASSES.has(curInst.cname)) {
          const cfM = tok.match(/<CoordinateFrame name="CFrame">([\s\S]*?)<\/CoordinateFrame>/);
          if (cfM) {
            const cf = cfM[1];
            const num = (t: string) => { const r = cf.match(new RegExp(`<${t}>([^<]+)</${t}>`)); return r ? parseFloat(r[1]) : 0; };
            curInst.pos = [num('X'), num('Y'), num('Z')];
            curInst.quat = mat3ToQuat([num('R00'), num('R01'), num('R02'), num('R10'), num('R11'), num('R12'), num('R20'), num('R21'), num('R22')]);
          }
          const szM = tok.match(/<Vector3 name="(?:size|Size)">([\s\S]*?)<\/Vector3>/);
          if (szM) {
            const sz = szM[1];
            const num = (t: string) => { const r = sz.match(new RegExp(`<${t}>([^<]+)</${t}>`)); return r ? parseFloat(r[1]) : 2; };
            curInst.size = [num('X'), num('Y'), num('Z')];
          }
          const bcM = tok.match(/<int name="BrickColor">(\d+)<\/int>/);
          if (bcM) curInst.color = BRICK_COLORS[parseInt(bcM[1], 10)] ?? 0xa3a2a5;
          const c3M = tok.match(/<Color3uint8 name="Color3uint8">(\d+)<\/Color3uint8>/);
          if (c3M) curInst.color = (parseInt(c3M[1], 10) >>> 0) & 0xffffff;
          const trM = tok.match(/<float name="Transparency">([^<]+)<\/float>/);
          if (trM) curInst.tr = parseFloat(trM[1]);
          const colM = tok.match(/<bool name="CanCollide">(true|false)<\/bool>/);
          if (colM) curInst.col = colM[1] === 'true';
          const ancM = tok.match(/<bool name="Anchored">(true|false)<\/bool>/);
          if (ancM) curInst.anchored = ancM[1] === 'true';
        }
      }
    }
  }

  const wsParts: RawInst[] = [];
  const allParts: RawInst[] = [];
  for (const inst of instances.values()) {
    if (!PART_CLASSES.has(inst.cname) || !inst.pos || !inst.size) continue;
    let cur: RawInst | undefined = inst;
    let svc = '';
    let guard = 0;
    while (cur && guard++ < 64) {
      if (['Workspace', 'ReplicatedStorage', 'ServerStorage', 'Lighting', 'StarterPack'].includes(cur.cname)) {
        svc = cur.cname;
        break;
      }
      cur = cur.parent >= 0 ? instances.get(cur.parent) : undefined;
    }
    if (svc === 'Lighting' || svc === 'StarterPack') continue;
    if (svc === 'Workspace') wsParts.push(inst);
    allParts.push(inst);
  }

  let selected = (wsParts.length >= 12 ? wsParts : allParts).filter((p) => {
    const r = detectRole(p);
    return !((p.tr ?? 0) >= 0.98 && r === PartRole.Normal);
  });
  const totalParts = selected.length;
  if (selected.length > 5000) {
    selected.sort((a, b) => (b.size![0] * b.size![1] * b.size![2]) - (a.size![0] * a.size![1] * a.size![2]));
    selected = selected.slice(0, 5000);
  }

  const spawns: [number, number, number][] = [];
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

  const compactParts: CompactPart[] = selected.map((p) => {
    const [x, y, z] = p.pos!;
    const [sx, sy, sz] = p.size!;
    const [qx, qy, qz, qw] = p.quat || [0, 0, 0, 1];
    const role = detectRole(p);
    const shape = p.cname === 'WedgePart' ? 3 : p.cname === 'TrussPart' ? 5 : p.shape === 0 ? 0 : p.shape === 2 ? 2 : 1;
    const flags = (p.col === false ? 0 : 1) | (role << 1);
    if (role === PartRole.Spawn) spawns.push([x, y + sy * 0.5 + 3, z]);

    minX = Math.min(minX, x - sx * 0.5);
    minY = Math.min(minY, y - sy * 0.5);
    minZ = Math.min(minZ, z - sz * 0.5);
    maxX = Math.max(maxX, x + sx * 0.5);
    maxY = Math.max(maxY, y + sy * 0.5);
    maxZ = Math.max(maxZ, z + sz * 0.5);

    return [x, y, z, sx, sy, sz, qx, qy, qz, qw, p.color ?? 0xa3a2a5, shape, p.mat ?? 0, p.tr ?? 0, flags];
  });

  if (spawns.length === 0 && compactParts.length > 0) {
    const b = compactParts[0];
    spawns.push([b[0], b[1] + b[4] * 0.5 + 3.5, b[2]]);
  } else if (spawns.length === 0) {
    spawns.push([0, 6, 0]);
  }

  const title = fileName.replace(/\.rbxlx?$/i, '').replace(/_/g, ' ').trim();
  const genre: GameGenre = 'Thế giới & Showcase';

  // Build BTRoblox Explorer Tree (prioritizes Scripts, Services, Models & up to 900 key instances)
  const childrenMap = new Map<number, RawInst[]>();
  const roots: RawInst[] = [];
  for (const inst of instances.values()) {
    if (inst.parent < 0 || !instances.has(inst.parent)) {
      roots.push(inst);
    } else {
      let arr = childrenMap.get(inst.parent);
      if (!arr) {
        arr = [];
        childrenMap.set(inst.parent, arr);
      }
      arr.push(inst);
    }
  }

  let builtNodes = 0;
  const MAX_EXPLORER_NODES = 1200;
  const buildNode = (inst: RawInst, depth: number): RbxExplorerNode | null => {
    if (builtNodes >= MAX_EXPLORER_NODES && !SCRIPT_CLASSES.has(inst.cname) && depth > 2) {
      return null;
    }
    builtNodes++;
    const props: Record<string, string | number | boolean> = {
      Name: inst.name,
      ClassName: inst.cname,
    };
    if (inst.pos) props.Position = `${Math.round(inst.pos[0] * 100) / 100}, ${Math.round(inst.pos[1] * 100) / 100}, ${Math.round(inst.pos[2] * 100) / 100}`;
    if (inst.size) props.Size = `${Math.round(inst.size[0] * 100) / 100}, ${Math.round(inst.size[1] * 100) / 100}, ${Math.round(inst.size[2] * 100) / 100}`;
    if (inst.color !== undefined) props.Color3 = `#${(inst.color >>> 0).toString(16).padStart(6, '0').toUpperCase()}`;
    if (inst.tr !== undefined) props.Transparency = Math.round(inst.tr * 100) / 100;
    if (inst.col !== undefined) props.CanCollide = inst.col;
    if (inst.anchored !== undefined) props.Anchored = inst.anchored;
    if (inst.disabled !== undefined) props.Disabled = inst.disabled;
    if (inst.soundId) props.SoundId = inst.soundId;

    const rawKids = (childrenMap.get(inst.id) || []).slice().sort((a, b) => {
      const aPri = SCRIPT_CLASSES.has(a.cname) ? 0 : a.cname === 'Folder' || a.cname === 'Model' ? 1 : 2;
      const bPri = SCRIPT_CLASSES.has(b.cname) ? 0 : b.cname === 'Folder' || b.cname === 'Model' ? 1 : 2;
      return aPri !== bPri ? aPri - bPri : a.name.localeCompare(b.name);
    });

    const childNodes: RbxExplorerNode[] = [];
    for (const k of rawKids) {
      const node = buildNode(k, depth + 1);
      if (node) childNodes.push(node);
    }

    return {
      id: `inst_${inst.id}`,
      name: inst.name,
      className: inst.cname,
      properties: props,
      source: inst.source,
      position: inst.pos,
      size: inst.size,
      children: childNodes,
    };
  };

  const explorerTree = roots
    .map((r) => buildNode(r, 0))
    .filter((n): n is RbxExplorerNode => n !== null);

  return {
    id: `custom-${Date.now()}`,
    title,
    fileName,
    genre,
    format: isBinary ? 'Binary' : 'XML',
    fileSize: bytes.byteLength,
    totalInstances: instances.size,
    totalParts,
    renderedParts: compactParts.length,
    scriptCount,
    hasTerrain,
    spawns: spawns.slice(0, 6),
    lighting,
    bounds: Number.isFinite(minX) ? [minX, minY, minZ, maxX, maxY, maxZ] : [-40, 0, -40, 40, 20, 40],
    parts: compactParts,
    explorerTree,
  };
}
