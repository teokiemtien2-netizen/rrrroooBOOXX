import fs from 'fs';
import path from 'path';

const REPO_DIR = '/tmp/roblox-repo';
const OUT_DIR = path.resolve('public');
const GAMES_DIR = path.join(OUT_DIR, 'games-data');

const BRICK_COLORS = {
  1: 0xf2f3f3, 2: 0xa1a5a2, 3: 0xf9e999, 5: 0xd7c59a, 6: 0xc2dab8, 9: 0xe8bac8,
  11: 0x80bbdb, 12: 0xcb8442, 18: 0xcc8e69, 21: 0xc4281c, 22: 0xc470a0, 23: 0x0d69ac,
  24: 0xf5cd30, 25: 0x624732, 26: 0x1b2a35, 27: 0x6d6e6c, 28: 0x287f47, 29: 0xa1c48c,
  36: 0xf3cf9b, 37: 0x4b974b, 38: 0xa05f35, 39: 0xc1cade, 40: 0xececec, 41: 0xcd544b,
  42: 0xc1dff0, 43: 0x7bb6e8, 44: 0xf7f18d, 45: 0xb4d2e4, 47: 0xd9856c, 48: 0x84b68d,
  49: 0xf8f184, 50: 0xece8de, 100: 0xeec4b6, 101: 0xda867a, 102: 0x6e99ca, 103: 0xc7c1b7,
  104: 0x6b327c, 105: 0xe29b40, 106: 0xda8541, 107: 0x008f9c, 108: 0x685c43, 110: 0x435493,
  111: 0xbfb7b1, 112: 0x6874ac, 113: 0xe5adc8, 115: 0xc7d23c, 116: 0x55a5af, 118: 0xb7d7d5,
  119: 0xa4bd47, 120: 0xd9e4a7, 121: 0xe7ac58, 123: 0xd36f4c, 124: 0x923978, 125: 0xeab892,
  126: 0xa5a5cb, 127: 0xdcbc81, 128: 0xae7a59, 131: 0x9ca3a8, 133: 0xd5733d, 134: 0xd8dd56,
  135: 0x74869d, 136: 0x877c90, 137: 0xe09864, 138: 0x958a73, 140: 0x203a56, 141: 0x27462d,
  143: 0xcfe2f7, 145: 0x7988a1, 147: 0x958ea3, 148: 0x575857, 149: 0x161d32, 150: 0xabadac,
  151: 0x789082, 153: 0x957977, 154: 0x7b2e2f, 157: 0xfff67b, 158: 0xe1a4c2, 168: 0x756c62,
  176: 0x97695b, 178: 0xb48455, 179: 0x898788, 180: 0xd7a94b, 190: 0xf9d62e, 191: 0xe8ab2d,
  192: 0x694028, 193: 0xcf6024, 194: 0xa3a2a5, 195: 0x4667a4, 196: 0x23478b, 198: 0x8e4285,
  199: 0x635f62, 200: 0x828a5d, 208: 0xe5e4df, 209: 0xb08e44, 210: 0x709578, 211: 0x79b5b5,
  212: 0x9fc3e9, 213: 0x6c81b7, 216: 0x904c2a, 217: 0x7c5c46, 218: 0x96709f, 219: 0x6b629b,
  220: 0xa7a9ce, 221: 0xcd6298, 222: 0xe4adc8, 223: 0xdc9095, 224: 0xf0d5a0, 225: 0xebb87f,
  226: 0xfdea8d, 232: 0x7dbbdd, 268: 0x342b75, 301: 0x506d54, 302: 0x5b5d69, 303: 0x0010b0,
  304: 0x2c651d, 305: 0x527cae, 306: 0x335882, 307: 0x102adc, 308: 0x3d1585, 309: 0x348e40,
  310: 0x5b9a4c, 311: 0x9fa1ac, 312: 0x592259, 313: 0x1f801d, 314: 0x9fadc0, 315: 0x0989cf,
  316: 0x7b007b, 317: 0x7c9c6b, 318: 0x8aab85, 319: 0xb9c4b1, 320: 0xcacbd1, 321: 0xa75e9b,
  322: 0x7b2f7b, 323: 0x94be81, 324: 0xa8bd99, 325: 0xdfb0bf, 327: 0x970000, 328: 0xb1e5a6,
  329: 0x98c2db, 330: 0xff98dc, 331: 0xff5959, 332: 0x750000, 333: 0xefb838, 334: 0xf8d96d,
  335: 0xe7e7ec, 336: 0xc7d4e4, 337: 0xff9494, 338: 0xbe6862, 339: 0x562424, 340: 0xf1e7c7,
  341: 0xfef3bb, 342: 0xe0b2d0, 343: 0xd490bd, 344: 0x965555, 345: 0x8f4c2a, 346: 0xd3be96,
  347: 0xe2f99a, 348: 0xedeaea, 349: 0xe9dada, 350: 0x883e3e, 351: 0xbc9b5d, 352: 0xc7ac78,
  353: 0xcab897, 354: 0xbbb3b2, 355: 0x6c584b, 356: 0xa0844f, 357: 0x958988, 358: 0xaba89e,
  359: 0xaf9483, 360: 0x966766, 361: 0x564236, 362: 0x7e683f, 363: 0x69665c, 364: 0x5a4c42,
  365: 0x6a3909, 1001: 0xf8f8f8, 1002: 0xcdcdcd, 1003: 0x111111, 1004: 0xff0000, 1005: 0xffaf00,
  1006: 0xb480ff, 1007: 0xa34b4b, 1008: 0xc1be42, 1009: 0xffff00, 1010: 0x0000ff, 1011: 0x002060,
  1012: 0x2154b9, 1013: 0x04afec, 1014: 0xaa5500, 1015: 0xaa00aa, 1016: 0xff66cc, 1017: 0xffaf00,
  1018: 0x12eed4, 1019: 0x00ffff, 1020: 0x00ff00, 1021: 0x3a7d15, 1022: 0x7f8e64, 1023: 0x8c5b9f,
  1024: 0xafddff, 1025: 0xffc9c9, 1026: 0xb1a7ff, 1027: 0x9ff3e9, 1028: 0xccffcc, 1029: 0xffffcc,
  1030: 0xffcc99, 1031: 0x6225d1, 1032: 0xff00bf
};

const MATERIAL_MAP = {
  256: 0, 272: 1, 288: 2, 512: 3, 528: 4, 768: 5, 784: 6, 800: 6, 816: 7, 832: 8, 848: 9,
  864: 10, 880: 11, 1040: 12, 1056: 13, 1072: 14, 1088: 15, 1280: 16, 1296: 17,
  1312: 18, 1376: 16, 1536: 19, 1568: 20, 1584: 21,
};

const NORMALS = [
  [1, 0, 0], [0, 1, 0], [0, 0, 1],
  [-1, 0, 0], [0, -1, 0], [0, 0, -1],
];

function orientIdToMatrix(oid) {
  const idx = oid - 1;
  const rIdx = Math.floor(idx / 6);
  const uIdx = idx % 6;
  const r = NORMALS[rIdx] || [1, 0, 0];
  const u = NORMALS[uIdx] || [0, 1, 0];
  const b = [
    r[1] * u[2] - r[2] * u[1],
    r[2] * u[0] - r[0] * u[2],
    r[0] * u[1] - r[1] * u[0],
  ];
  return [r[0], u[0], b[0], r[1], u[1], b[1], r[2], u[2], b[2]];
}

function mat3ToQuat(m) {
  const m00 = m[0], m01 = m[1], m02 = m[2];
  const m10 = m[3], m11 = m[4], m12 = m[5];
  const m20 = m[6], m21 = m[7], m22 = m[8];
  const trace = m00 + m11 + m22;
  let qx, qy, qz, qw;
  if (trace > 0) {
    const s = 0.5 / Math.sqrt(trace + 1.0);
    qw = 0.25 / s;
    qx = (m21 - m12) * s;
    qy = (m02 - m20) * s;
    qz = (m10 - m01) * s;
  } else if (m00 > m11 && m00 > m22) {
    const s = 2.0 * Math.sqrt(1.0 + m00 - m11 - m22);
    qw = (m21 - m12) / s;
    qx = 0.25 * s;
    qy = (m01 + m10) / s;
    qz = (m02 + m20) / s;
  } else if (m11 > m22) {
    const s = 2.0 * Math.sqrt(1.0 + m11 - m00 - m22);
    qw = (m02 - m20) / s;
    qx = (m01 + m10) / s;
    qy = 0.25 * s;
    qz = (m12 + m21) / s;
  } else {
    const s = 2.0 * Math.sqrt(1.0 + m22 - m00 - m11);
    qw = (m10 - m01) / s;
    qx = (m02 + m20) / s;
    qy = (m12 + m21) / s;
    qz = 0.25 * s;
  }
  const len = Math.hypot(qx, qy, qz, qw) || 1;
  return [qx / len, qy / len, qz / len, qw / len];
}

function lz4Decompress(src, uncompLen) {
  const out = Buffer.alloc(uncompLen);
  let i = 0, o = 0;
  while (i < src.length) {
    const token = src[i++];
    let litLen = token >> 4;
    if (litLen === 15) {
      let b;
      do { b = src[i++]; litLen += b; } while (b === 255 && i < src.length);
    }
    if (litLen > 0) {
      src.copy(out, o, i, i + litLen);
      i += litLen;
      o += litLen;
    }
    if (i >= src.length) break;
    const offset = src.readUInt16LE(i);
    i += 2;
    let matchLen = (token & 0x0f) + 4;
    if ((token & 0x0f) === 15) {
      let b;
      do { b = src[i++]; matchLen += b; } while (b === 255 && i < src.length);
    }
    for (let k = 0; k < matchLen; k++) {
      out[o] = out[o - offset];
      o++;
    }
  }
  return out;
}

function readInterleavedUInt32(buf, off, count) {
  const res = new Uint32Array(count);
  for (let i = 0; i < count; i++) {
    res[i] = ((buf[off + i] << 24) | (buf[off + count + i] << 16) | (buf[off + 2 * count + i] << 8) | buf[off + 3 * count + i]) >>> 0;
  }
  return res;
}

function unzigzag(n) { return (n >>> 1) ^ -(n & 1); }

function readInterleavedInt32(buf, off, count) {
  const u = readInterleavedUInt32(buf, off, count);
  const res = new Int32Array(count);
  for (let i = 0; i < count; i++) res[i] = unzigzag(u[i]);
  return res;
}

function readInterleavedFloat32(buf, off, count) {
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

const PART_CLASSES = new Set([
  'Part', 'WedgePart', 'CornerWedgePart', 'TrussPart',
  'SpawnLocation', 'Seat', 'VehicleSeat', 'MeshPart', 'UnionOperation', 'FlagStand'
]);

const SCRIPT_CLASSES = new Set(['Script', 'LocalScript', 'ModuleScript']);

function parseBinaryRbxl(buf) {
  let pos = 32;
  const classes = new Map();
  const instances = new Map();
  let scriptCount = 0;
  const scriptNames = [];
  let hasTerrain = false;
  const lighting = { clockTime: 14, brightness: 2, fogEnd: 1000 };

  while (pos + 16 <= buf.length) {
    const tag = buf.slice(pos, pos + 4).toString('ascii');
    const compLen = buf.readUInt32LE(pos + 4);
    const uncompLen = buf.readUInt32LE(pos + 8);
    const payload = buf.slice(pos + 16, pos + 16 + (compLen || uncompLen));
    const data = compLen === 0 ? payload : lz4Decompress(payload, uncompLen);

    if (tag === 'INST') {
      const cid = data.readInt32LE(0);
      const nlen = data.readInt32LE(4);
      const cname = data.slice(8, 8 + nlen).toString('utf8');
      const count = data.readInt32LE(9 + nlen);
      const ids = readInterleavedInt32(data, 13 + nlen, count);
      let acc = 0;
      const refs = [];
      for (let i = 0; i < count; i++) {
        acc += ids[i];
        refs.push(acc);
        instances.set(acc, { id: acc, cname, parent: -1, name: cname });
      }
      if (SCRIPT_CLASSES.has(cname)) scriptCount += count;
      if (cname === 'Terrain' && count > 0) hasTerrain = true;
      classes.set(cid, { cname, refs });
    } else if (tag === 'PROP') {
      const cid = data.readInt32LE(0);
      const nlen = data.readInt32LE(4);
      const pname = data.slice(8, 8 + nlen).toString('utf8');
      const ptype = data[8 + nlen];
      const cls = classes.get(cid);
      if (cls) {
        const count = cls.refs.length;
        let p = 9 + nlen;
        const isPart = PART_CLASSES.has(cls.cname);
        const isLight = cls.cname === 'Lighting';
        const isScript = SCRIPT_CLASSES.has(cls.cname);

        if ((isPart || isScript || cls.cname === 'Workspace' || cls.cname === 'Folder' || cls.cname === 'Model' || cls.cname === 'Humanoid') && pname === 'Name' && ptype === 0x01) {
          for (let i = 0; i < count; i++) {
            const sl = data.readInt32LE(p); p += 4;
            const s = data.slice(p, p + sl).toString('utf8'); p += sl;
            instances.get(cls.refs[i]).name = s;
            if (isScript && scriptNames.length < 18 && s !== 'Script' && s !== 'LocalScript') {
              scriptNames.push(s);
            }
          }
        } else if (cls.cname === 'Humanoid' && pname === 'MaxHealth' && ptype === 0x04) {
          const hps = readInterleavedFloat32(data, p, count);
          for (let i = 0; i < count; i++) instances.get(cls.refs[i]).maxHp = hps[i];
        } else if (isPart) {
          if ((pname === 'size' || pname === 'Size') && ptype === 0x0e) {
            const xs = readInterleavedFloat32(data, p, count);
            const ys = readInterleavedFloat32(data, p + 4 * count, count);
            const zs = readInterleavedFloat32(data, p + 8 * count, count);
            for (let i = 0; i < count; i++) instances.get(cls.refs[i]).size = [xs[i], ys[i], zs[i]];
          } else if (pname === 'CFrame' && ptype === 0x10) {
            const quats = [];
            for (let i = 0; i < count; i++) {
              const oid = data[p++];
              if (oid === 0) {
                const m = [];
                for (let j = 0; j < 9; j++) m.push(data.readFloatLE(p + j * 4));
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
              const inst = instances.get(cls.refs[i]);
              inst.pos = [xs[i], ys[i], zs[i]];
              inst.quat = quats[i];
            }
          } else if (pname === 'Color3uint8' && ptype === 0x1a) {
            for (let i = 0; i < count; i++) {
              const r = data[p + i], g = data[p + count + i], b = data[p + 2 * count + i];
              instances.get(cls.refs[i]).color = (r << 16) | (g << 8) | b;
            }
          } else if (pname === 'BrickColor' && (ptype === 0x0b || ptype === 0x03)) {
            const bcs = ptype === 0x0b ? readInterleavedUInt32(data, p, count) : readInterleavedInt32(data, p, count);
            for (let i = 0; i < count; i++) {
              const inst = instances.get(cls.refs[i]);
              if (inst.color === undefined) inst.color = BRICK_COLORS[bcs[i]] ?? 0xa3a2a5;
            }
          } else if (pname === 'Transparency' && ptype === 0x04) {
            const tr = readInterleavedFloat32(data, p, count);
            for (let i = 0; i < count; i++) instances.get(cls.refs[i]).tr = tr[i];
          } else if (pname === 'CanCollide' && ptype === 0x02) {
            for (let i = 0; i < count; i++) instances.get(cls.refs[i]).col = data[p + i] !== 0;
          } else if ((pname === 'shape' || pname === 'Shape') && ptype === 0x12) {
            const sh = readInterleavedUInt32(data, p, count);
            for (let i = 0; i < count; i++) instances.get(cls.refs[i]).shape = sh[i];
          } else if (pname === 'Material' && ptype === 0x12) {
            const mat = readInterleavedUInt32(data, p, count);
            for (let i = 0; i < count; i++) instances.get(cls.refs[i]).mat = MATERIAL_MAP[mat[i]] ?? 0;
          }
        } else if (isLight && count > 0) {
          if (pname === 'ClockTime' && ptype === 0x04) {
            lighting.clockTime = readInterleavedFloat32(data, p, count)[0];
          } else if (pname === 'TimeOfDay' && ptype === 0x01) {
            const sl = data.readInt32LE(p);
            const tod = data.slice(p + 4, p + 4 + sl).toString('utf8');
            const m = tod.match(/^(\d+):(\d+)/);
            if (m) lighting.clockTime = parseInt(m[1], 10) + parseInt(m[2], 10) / 60;
          } else if (pname === 'Brightness' && ptype === 0x04) {
            lighting.brightness = readInterleavedFloat32(data, p, count)[0];
          } else if (pname === 'FogEnd' && ptype === 0x04) {
            lighting.fogEnd = readInterleavedFloat32(data, p, count)[0];
          } else if (pname === 'FogColor' && ptype === 0x0c) {
            const rs = readInterleavedFloat32(data, p, count);
            const gs = readInterleavedFloat32(data, p + 4 * count, count);
            const bs = readInterleavedFloat32(data, p + 8 * count, count);
            const r = Math.min(255, Math.max(0, Math.round(rs[0] * 255)));
            const g = Math.min(255, Math.max(0, Math.round(gs[0] * 255)));
            const b = Math.min(255, Math.max(0, Math.round(bs[0] * 255)));
            lighting.fogColor = (r << 16) | (g << 8) | b;
          }
        }
      }
    } else if (tag === 'PRNT') {
      const count = data.readInt32LE(1);
      const childD = readInterleavedInt32(data, 5, count);
      const parentD = readInterleavedInt32(data, 5 + 4 * count, count);
      let ca = 0, pa = 0;
      for (let i = 0; i < count; i++) {
        ca += childD[i];
        pa += parentD[i];
        if (instances.has(ca)) instances.get(ca).parent = pa;
      }
    }

    pos += 16 + (compLen || uncompLen);
    if (tag === 'END\0') break;
  }

  return { instances, scriptCount, scriptNames, hasTerrain, lighting };
}

function parseXmlRbxl(text) {
  const instances = new Map();
  let nextId = 1;
  let scriptCount = 0;
  const scriptNames = [];
  let hasTerrain = false;
  const lighting = { clockTime: 14, brightness: 2, fogEnd: 1000 };

  const stack = [-1];
  let curInst = null;
  let inProps = false;

  const tokens = text.split(/(<Item\s+class="[^"]+"[^>]*>|<\/Item>|<Properties>|<\/Properties>)/);
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (!tok) continue;
    if (tok.startsWith('<Item ')) {
      const m = tok.match(/class="([^"]+)"/);
      const cname = m ? m[1] : 'Instance';
      const id = nextId++;
      const parent = stack[stack.length - 1];
      const inst = { id, cname, parent, name: cname };
      instances.set(id, inst);
      if (SCRIPT_CLASSES.has(cname)) scriptCount++;
      if (cname === 'Terrain') hasTerrain = true;
      stack.push(id);
      curInst = inst;
    } else if (tok === '</Item>') {
      stack.pop();
      const topId = stack[stack.length - 1];
      curInst = topId > 0 ? instances.get(topId) : null;
    } else if (tok === '<Properties>') {
      inProps = true;
    } else if (tok === '</Properties>') {
      inProps = false;
    } else if (inProps && curInst) {
      const nameM = tok.match(/<string name="Name">([^<]*)<\/string>/);
      if (nameM) {
        curInst.name = nameM[1];
        if (SCRIPT_CLASSES.has(curInst.cname) && scriptNames.length < 18 && curInst.name !== 'Script') {
          scriptNames.push(curInst.name);
        }
      }
      if (PART_CLASSES.has(curInst.cname)) {
        const cfM = tok.match(/<CoordinateFrame name="CFrame">([\s\S]*?)<\/CoordinateFrame>/);
        if (cfM) {
          const cf = cfM[1];
          const num = (t) => { const r = cf.match(new RegExp(`<${t}>([^<]+)</${t}>`)); return r ? parseFloat(r[1]) : 0; };
          curInst.pos = [num('X'), num('Y'), num('Z')];
          curInst.quat = mat3ToQuat([
            num('R00'), num('R01'), num('R02'),
            num('R10'), num('R11'), num('R12'),
            num('R20'), num('R21'), num('R22'),
          ]);
        }
        const szM = tok.match(/<Vector3 name="(?:size|Size)">([\s\S]*?)<\/Vector3>/);
        if (szM) {
          const sz = szM[1];
          const num = (t) => { const r = sz.match(new RegExp(`<${t}>([^<]+)</${t}>`)); return r ? parseFloat(r[1]) : 2; };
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
        const shM = tok.match(/<token name="(?:shape|Shape)">(\d+)<\/token>/);
        if (shM) curInst.shape = parseInt(shM[1], 10);
        const matM = tok.match(/<token name="Material">(\d+)<\/token>/);
        if (matM) curInst.mat = MATERIAL_MAP[parseInt(matM[1], 10)] ?? 0;
      } else if (curInst.cname === 'Lighting') {
        const brM = tok.match(/<float name="Brightness">([^<]+)<\/float>/);
        if (brM) lighting.brightness = parseFloat(brM[1]);
        const feM = tok.match(/<float name="FogEnd">([^<]+)<\/float>/);
        if (feM) lighting.fogEnd = parseFloat(feM[1]);
      }
    }
  }

  return { instances, scriptCount, scriptNames, hasTerrain, lighting };
}

function classifyGame(title, scriptNames) {
  const t = (title + ' ' + scriptNames.join(' ')).toLowerCase();
  if (/obby|tower|parkour|speed run|deathrun|temple run|escape|jump|run|climb|holewall|wipeout|skate/.test(t)) return 'Obby & Parkour';
  if (/tycoon|simulator|sim!|pizza|burger|starbucks|cafe|restaurant|factory|mine|farm|fishing|coaster|retail|bakery/.test(t)) return 'Tycoon & Mô phỏng';
  if (/gun|fps|battlefield|phantom|call of|war|sword|fight|laser|paintball|revolver|tank|assassin|murder|strife|combat|arsenal|blitz|blood|trench|patrol|rifle|quake/.test(t)) return 'Chiến đấu & FPS';
  if (/zombie|horror|killer|stalker|saw|slender|apocalypse|dead|mist|survival|stranded|infection|darkness|dusk|fnaf|pizzeria/.test(t)) return 'Sinh tồn & Kinh dị';
  if (/brookhaven|bloxburg|high school|highschool|city|town|ro-citizens|rocitizens|meepcity|club|plaza|roleplay|hospital|airport|police|trooper|prison|island|pokemon|dragon ball|dbz|bleach|one piece|fairy tail|mario/.test(t)) return 'Nhập vai & Phiêu lưu';
  if (/minigame|simon|dodge|kart|race|basketball|bowling|pinball|elevator|deal or no|breakout|plants vs/.test(t)) return 'Minigame & Đua xe';
  return 'Thế giới & Showcase';
}

function detectRole(inst) {
  const n = (inst.name || '').toLowerCase();
  if (inst.cname === 'SpawnLocation') return 1;
  if (/(win|finish|goal|endpad|wintp|victory)/.test(n)) return 2;
  if (/(checkpoint|stage|ckpt)/.test(n)) return 3;
  if (/(kill|lava|death|hurt|damage|acid|laser|spike|hazard)/.test(n)) return 4;
  if (/(speed|boost|conveyor|pad|jump|bounce|trampoline)/.test(n)) return 5;
  if (/(coin|gem|cash|money|collect|dropper|orb|star|crystal)/.test(n)) return 6;
  if (inst.cname === 'TrussPart') return 7;
  return 0;
}

function shapeCode(inst) {
  if (inst.cname === 'WedgePart') return 3;
  if (inst.cname === 'CornerWedgePart') return 4;
  if (inst.cname === 'TrussPart') return 5;
  if (inst.shape === 0) return 0;
  if (inst.shape === 2) return 2;
  return 1;
}

function round2(v) { return Math.round(v * 100) / 100; }
function round3(v) { return Math.round(v * 1000) / 1000; }

function slugify(name, used) {
  let base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'game';
  if (!used.has(base)) { used.add(base); return base; }
  let k = 2;
  while (used.has(`${base}-${k}`)) k++;
  const s = `${base}-${k}`;
  used.add(s);
  return s;
}

fs.mkdirSync(GAMES_DIR, { recursive: true });
const files = fs.readdirSync(REPO_DIR).filter(f => f.endsWith('.rbxl') || f.endsWith('.rbxlx')).sort();
const usedSlugs = new Set();
const catalog = [];

let processed = 0;
for (const file of files) {
  const fullPath = path.join(REPO_DIR, file);
  const stat = fs.statSync(fullPath);
  const buf = fs.readFileSync(fullPath);
  const isBinary = buf.slice(0, 8).toString('utf8').startsWith('<roblox!');
  const parsed = isBinary ? parseBinaryRbxl(buf) : parseXmlRbxl(buf.toString('utf8'));
  const { instances, scriptCount, scriptNames, hasTerrain, lighting } = parsed;

  const ancestorCache = new Map();
  function getRootService(id) {
    if (ancestorCache.has(id)) return ancestorCache.get(id);
    let cur = instances.get(id);
    const trail = [];
    let guard = 0;
    let res = '';
    while (cur && guard++ < 64) {
      trail.push(cur.id);
      if (['Workspace', 'ReplicatedStorage', 'ServerStorage', 'Lighting', 'StarterPack'].includes(cur.cname)) {
        res = cur.cname;
        break;
      }
      if (cur.parent < 0) break;
      cur = instances.get(cur.parent);
    }
    for (const tid of trail) ancestorCache.set(tid, res);
    return res;
  }

  // Identify Humanoid character Models so we extract live NPCs/Monsters instead of static mannequins
  const npcModels = new Map();
  for (const inst of instances.values()) {
    if (inst.cname !== 'Humanoid' || inst.parent < 0) continue;
    const model = instances.get(inst.parent);
    if (!model) continue;
    const svc = getRootService(model.id);
    if (svc === 'StarterPack' || svc === 'Lighting') continue;
    if (!npcModels.has(model.id)) {
      npcModels.set(model.id, {
        model,
        hum: inst,
        svc,
        parts: [],
      });
    }
  }

  const wsParts = [];
  const allParts = [];
  for (const inst of instances.values()) {
    if (!PART_CLASSES.has(inst.cname)) continue;
    if (!inst.pos || !inst.size) continue;
    if (!Number.isFinite(inst.pos[0]) || !Number.isFinite(inst.size[0])) continue;
    if (inst.size[0] <= 0.01 || inst.size[1] <= 0.01 || inst.size[2] <= 0.01) continue;
    const svc = getRootService(inst.id);
    if (svc === 'Lighting' || svc === 'StarterPack') continue;

    // Check if this part belongs directly (or 1 level down) to a Humanoid Model
    let pCur = inst.parent >= 0 ? instances.get(inst.parent) : null;
    let ownerNpc = pCur && npcModels.get(pCur.id);
    if (!ownerNpc && pCur && pCur.parent >= 0) {
      ownerNpc = npcModels.get(pCur.parent);
    }
    if (ownerNpc) {
      ownerNpc.parts.push(inst);
      continue;
    }

    if (svc === 'Workspace') wsParts.push(inst);
    allParts.push(inst);
  }

  const npcs = [];
  const npcEntries = [...npcModels.values()].sort((a, b) => (a.svc === 'Workspace' ? -1 : 1) - (b.svc === 'Workspace' ? -1 : 1));
  for (const entry of npcEntries) {
    if (entry.parts.length === 0) continue;
    const byName = new Map(entry.parts.map(p => [p.name.toLowerCase(), p]));
    const root = byName.get('humanoidrootpart') || byName.get('torso') || byName.get('uppertorso') || byName.get('head') || entry.parts[0];
    if (!root.pos) continue;
    const head = byName.get('head');
    const torso = byName.get('torso') || byName.get('uppertorso');
    const leg = byName.get('left leg') || byName.get('leftlowerleg') || byName.get('right leg');
    const rawName = entry.model.name && entry.model.name !== 'Model' && entry.model.name !== 'Instance'
      ? entry.model.name
      : entry.hum.name && entry.hum.name !== 'Humanoid'
      ? entry.hum.name
      : 'Chiến binh';
    const skin = head?.color ?? 0xf5cd30;
    const shirt = torso?.color ?? 0x2563eb;
    const pants = leg?.color ?? 0x1e293b;
    const low = rawName.toLowerCase();
    const isGreenSkin = ((skin >> 8) & 0xff) > ((skin >> 16) & 0xff) + 25;
    const kind = /(boss|titan|giant|king|dragon|demon|lord|goku|broly|monster)/.test(low)
      ? 2
      : isGreenSkin || /(zombie|infected|mutant|ghoul|stalker|skeleton|slender|killer)/.test(low)
      ? 1
      : /(guard|knight|fighter|bandit|soldier|trooper|enemy|pirate|noob|ninja|assass)/.test(low)
      ? 0
      : 3;
    const maxHp = Math.min(800, Math.max(80, Math.round(entry.hum.maxHp || (kind === 2 ? 320 : 100))));
    const baseY = root.pos[1] - (root === head ? 4.3 : 2.6);
    npcs.push([round2(root.pos[0]), round2(baseY), round2(root.pos[2]), rawName.slice(0, 22), skin, shirt, pants, kind, maxHp]);
    if (npcs.length >= 36) break;
  }

  let selected = wsParts.length >= 12 ? wsParts : allParts;
  selected = selected.filter(p => {
    const role = detectRole(p);
    const tr = p.tr ?? 0;
    if (tr >= 0.98 && role === 0) return false;
    return true;
  });

  const totalPartCount = selected.length;
  const MAX_PARTS = 2200;
  if (selected.length > MAX_PARTS) {
    selected.sort((a, b) => {
      const ra = detectRole(a) > 0 ? 1 : 0;
      const rb = detectRole(b) > 0 ? 1 : 0;
      if (ra !== rb) return rb - ra;
      const va = a.size[0] * a.size[1] * a.size[2];
      const vb = b.size[0] * b.size[1] * b.size[2];
      return vb - va;
    });
    selected = selected.slice(0, MAX_PARTS);
  }

  const spawns = [];
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  const colorCounts = new Map();

  let hasCheckpoints = false, hasKillbricks = false, hasFinish = false, hasSeats = false;

  const compactParts = selected.map(p => {
    const [x, y, z] = p.pos;
    const [sx, sy, sz] = p.size;
    const [qx, qy, qz, qw] = p.quat || [0, 0, 0, 1];
    const col = p.color ?? 0xa3a2a5;
    const sh = shapeCode(p);
    const mat = p.mat ?? 0;
    const tr = round2(p.tr ?? 0);
    const role = detectRole(p);
    const flags = (p.col === false ? 0 : 1) | (role << 1);

    if (role === 1) spawns.push([round2(x), round2(y + sy * 0.5 + 3), round2(z)]);
    if (role === 2) hasFinish = true;
    if (role === 3) hasCheckpoints = true;
    if (role === 4) hasKillbricks = true;
    if (p.cname === 'Seat' || p.cname === 'VehicleSeat') hasSeats = true;

    minX = Math.min(minX, x - sx * 0.5);
    minY = Math.min(minY, y - sy * 0.5);
    minZ = Math.min(minZ, z - sz * 0.5);
    maxX = Math.max(maxX, x + sx * 0.5);
    maxY = Math.max(maxY, y + sy * 0.5);
    maxZ = Math.max(maxZ, z + sz * 0.5);

    const hex = '#' + col.toString(16).padStart(6, '0');
    colorCounts.set(hex, (colorCounts.get(hex) || 0) + 1);

    return [
      round2(x), round2(y), round2(z),
      round2(sx), round2(sy), round2(sz),
      round3(qx), round3(qy), round3(qz), round3(qw),
      col, sh, mat, tr, flags
    ];
  });

  if (spawns.length === 0 && compactParts.length > 0) {
    let best = compactParts[0];
    let bestScore = -Infinity;
    for (const cp of compactParts) {
      const area = cp[3] * cp[5];
      const sc = area - Math.abs(cp[0]) * 0.05 - Math.abs(cp[2]) * 0.05;
      if (cp[4] <= 25 && sc > bestScore) { bestScore = sc; best = cp; }
    }
    spawns.push([best[0], round2(best[1] + best[4] * 0.5 + 3.5), best[2]]);
  } else if (spawns.length === 0) {
    spawns.push([0, 6, 0]);
  }

  const palette = [...colorCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([c]) => c);
  if (palette.length === 0) palette.push('#3b82f6', '#64748b', '#1e293b');

  const spanX = Math.max(1, maxX - minX);
  const spanZ = Math.max(1, maxZ - minZ);
  const previewBlocks = compactParts.slice(0, 28).map(cp => {
    const nx = Number.isFinite(minX) ? Math.round(((cp[0] - minX) / spanX) * 100) : 50;
    const nz = Number.isFinite(minZ) ? Math.round(((cp[2] - minZ) / spanZ) * 100) : 50;
    const nw = Math.max(4, Math.min(40, Math.round((cp[3] / spanX) * 100)));
    const nh = Math.max(4, Math.min(40, Math.round((cp[5] / spanZ) * 100)));
    return [nx, nz, nw, nh, cp[10]];
  });

  const cleanTitle = file.replace(/\.rbxlx?$/i, '').replace(/_/g, ' ').trim();
  const id = slugify(cleanTitle, usedSlugs);
  const genre = classifyGame(cleanTitle, scriptNames);

  const gameData = {
    id,
    title: cleanTitle,
    fileName: file,
    genre,
    format: isBinary ? 'Binary' : 'XML',
    fileSize: stat.size,
    totalInstances: instances.size,
    totalParts: totalPartCount,
    renderedParts: compactParts.length,
    scriptCount,
    hasTerrain,
    spawns: spawns.slice(0, 6),
    lighting: {
      clockTime: round2(lighting.clockTime ?? 14),
      brightness: round2(lighting.brightness ?? 2),
      fogEnd: round2(Math.min(4000, Math.max(250, lighting.fogEnd ?? 1000))),
      ...(lighting.fogColor !== undefined ? { fogColor: lighting.fogColor } : {}),
    },
    bounds: Number.isFinite(minX)
      ? [round2(minX), round2(minY), round2(minZ), round2(maxX), round2(maxY), round2(maxZ)]
      : [-40, 0, -40, 40, 20, 40],
    parts: compactParts,
    ...(npcs.length > 0 ? { npcs } : {}),
  };

  fs.writeFileSync(path.join(GAMES_DIR, `${id}.json`), JSON.stringify(gameData));

  catalog.push({
    id,
    title: cleanTitle,
    fileName: file,
    genre,
    format: isBinary ? 'Binary' : 'XML',
    fileSize: stat.size,
    totalInstances: instances.size,
    totalParts: totalPartCount,
    renderedParts: compactParts.length,
    scriptCount,
    hasTerrain,
    mechanics: { hasCheckpoints, hasKillbricks, hasFinish, hasSeats },
    palette,
    previewBlocks,
  });

  processed++;
}

fs.writeFileSync(path.join(OUT_DIR, 'catalog.json'), JSON.stringify({
  repo: 'https://github.com/cybuds/Roblox-Uncopylocked-Games',
  totalGames: catalog.length,
  extractedAt: new Date().toISOString(),
  games: catalog,
}));

console.log(`Extracted ${processed} games successfully!`);
