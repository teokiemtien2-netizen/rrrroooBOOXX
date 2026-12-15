import * as THREE from 'three';
import { AvatarConfig, BadgeStyle, FaceExpression } from '../types/roblox';
import { CharacterClassId } from '../types/rpg';
import { CHARACTER_CLASSES } from '../data/rpgData';
import { DEFAULT_AVATAR } from './avatarPresets';

export type GearType = 'none' | 'sword' | 'speed_coil' | 'gravity_coil' | 'blaster' | 'jetpack';
export type EmoteType = 'none' | 'dance' | 'wave' | 'cheer' | 'sit' | 'point';

export interface RobloxAvatar {
  root: THREE.Group;
  setFace: (face: FaceExpression) => void;
  setGear: (gear: GearType) => void;
  setRpgVisual: (classId: CharacterClassId, weaponColorHex?: number) => void;
  getMuzzleWorldPosition: (out: THREE.Vector3) => THREE.Vector3;
  triggerLandingSquash: () => void;
  updateAnimation: (params: {
    dt: number;
    speed: number;
    maxSpeed: number;
    grounded: boolean;
    climbing: boolean;
    jetpack: boolean;
    swingTimer: number;
    emote: EmoteType;
    velY: number;
  }) => void;
  dispose: () => void;
}

const D = Math.PI / 180;
const TAU = Math.PI * 2;
const HEAD_R = 0.72;
const HEAD_H = 1.24;

function clamp(x: number, a = 0, b = 1): number {
  return x < a ? a : x > b ? b : x;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smooth(a: number, b: number, x: number): number {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

function shadeGeometry(geo: THREE.BufferGeometry, k = 0.16): THREE.BufferGeometry {
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const p = geo.attributes.position;
  const c = new Float32Array(p.count * 3);
  const span = Math.max(1e-6, bb.max.y - bb.min.y);
  for (let i = 0; i < p.count; i++) {
    const v = (p.getY(i) - bb.min.y) / span;
    const s = 1 - k * Math.pow(1 - v, 1.5);
    c[i * 3] = s;
    c[i * 3 + 1] = s;
    c[i * 3 + 2] = s;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return geo;
}

function createSoftBlock(
  w: number,
  h: number,
  d: number,
  opts: { r?: number; n?: number; prof?: [number, number][]; shade?: number; y0?: number } = {}
): THREE.BufferGeometry {
  const { r = 0.13, n = 4, prof = [[0, 0], [1, 0]], shade = 0.16, y0 = 0 } = opts;
  const R = Math.min(r, w / 2 - 0.002, h / 2 - 0.002, d / 2 - 0.002);
  const lv: [number, number, number][] = [];

  const grow = (v: number) => {
    let i = 0;
    while (i < prof.length - 2 && v > prof[i + 1][0]) i++;
    const [a, x] = prof[i];
    const [b, y] = prof[i + 1];
    return lerp(x, y, clamp((v - a) / Math.max(1e-5, b - a)));
  };

  for (let i = 0; i <= n; i++) {
    const a = (i / n) * (Math.PI / 2);
    lv.push([-h / 2 + R * (1 - Math.cos(a)), R * (1 - Math.sin(a)), grow(0)]);
  }
  const vs = new Set(prof.map((p) => p[0]));
  for (const v of [...vs].sort((a, b) => a - b)) {
    if (v > 0.001 && v < 0.999) lv.push([lerp(-h / 2 + R, h / 2 - R, v), 0, grow(v)]);
  }
  for (let i = n; i >= 0; i--) {
    const a = (i / n) * (Math.PI / 2);
    lv.push([h / 2 - R * (1 - Math.cos(a)), R * (1 - Math.sin(a)), grow(1)]);
  }

  const m = 4 * (n + 1);
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  for (const [y, ins, g] of lv) {
    const X = Math.max(0.05, (w + g) / 2 - ins);
    const Z = Math.max(0.05, (d + g) / 2 - ins);
    const cr = Math.max(Math.min(R - ins, X * 0.45, Z * 0.45), 0.01);
    for (let q = 0; q < 4; q++) {
      for (let j = 0; j <= n; j++) {
        const a = (q + j / n) * (Math.PI / 2);
        const sx = q === 0 || q === 3 ? 1 : -1;
        const sz = q < 2 ? 1 : -1;
        pos.push(sx * (X - cr) + cr * Math.cos(a), y + y0, sz * (Z - cr) + cr * Math.sin(a));
        uv.push((q * (n + 1) + j) / m, (y + h / 2) / h);
      }
    }
  }

  for (let i = 0; i < lv.length - 1; i++) {
    for (let j = 0; j < m; j++) {
      const a = i * m + j;
      const b = i * m + ((j + 1) % m);
      idx.push(a, a + m, b, b, a + m, b + m);
    }
  }

  const c0 = pos.length / 3;
  pos.push(0, -h / 2 + y0, 0, 0, h / 2 + y0, 0);
  uv.push(0.5, 0, 0.5, 1);
  const top = (lv.length - 1) * m;
  for (let j = 0; j < m; j++) {
    const k = (j + 1) % m;
    idx.push(c0, j, k, c0 + 1, top + k, top + j);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return shadeGeometry(geo, shade);
}

function createHeadGeometry(heroic: boolean): THREE.BufferGeometry {
  const b = heroic ? 0.24 : 0.2;
  const hh = HEAD_H / 2;
  const pr: THREE.Vector2[] = [new THREE.Vector2(0, -hh)];
  for (let i = 0; i <= 7; i++) {
    const a = (i / 7) * (Math.PI / 2);
    const jawScale = heroic ? 0.92 : 1.0;
    pr.push(new THREE.Vector2((HEAD_R - b) * jawScale + b * Math.sin(a), -hh + b - b * Math.cos(a)));
  }
  for (let i = 0; i <= 7; i++) {
    const a = (i / 7) * (Math.PI / 2);
    pr.push(new THREE.Vector2(HEAD_R - b + b * Math.cos(a), hh - b + b * Math.sin(a)));
  }
  pr.push(new THREE.Vector2(0, hh));
  return shadeGeometry(new THREE.LatheGeometry(pr, 40), 0.14);
}

function createHairCap(
  reach: (a: number) => number,
  opts: { out?: number; dome?: number; pw?: number; lump?: (th: number) => number } = {}
): THREE.BufferGeometry {
  const { out = 0.08, dome = 0.26, pw = 0.9, lump } = opts;
  const N = 48;
  const M = 10;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * 360;
    const th = a * D;
    const bot = reach(a);
    const rr = HEAD_R + out + (lump ? lump(th) : 0);
    for (let j = 0; j <= M; j++) {
      const k = j / M;
      const y = lerp(bot, HEAD_H / 2 + dome, k);
      const r =
        rr *
        Math.pow(
          Math.max(0.02, 1 - Math.pow(Math.max(0, (y - 0.16) / (HEAD_H / 2 + dome - 0.16)), 2.2)),
          0.45 * pw
        );
      pos.push(Math.sin(th) * r, y, Math.cos(th) * r);
    }
  }
  const S = M + 1;
  for (let i = 0; i < N; i++) {
    const n = (i + 1) % N;
    for (let j = 0; j < M; j++) {
      const a = i * S + j;
      const b = n * S + j;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const topC = pos.length / 3;
  pos.push(0, HEAD_H / 2 + dome + 0.02, 0);
  for (let i = 0; i < N; i++) {
    const n = (i + 1) % N;
    idx.push(i * S + M, n * S + M, topC);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return shadeGeometry(geo, 0.16);
}

function createBadgeGeometry(style: BadgeStyle): THREE.BufferGeometry {
  const pts: [number, number][] =
    style === 'bolt'
      ? [
          [0.12, 0.5],
          [-0.3, -0.06],
          [-0.04, -0.06],
          [-0.14, -0.5],
          [0.3, 0.1],
          [0.04, 0.1],
        ]
      : style === 'heart'
      ? [...Array(26)].map((_, i) => {
          const a = (i / 26) * TAU;
          return [
            0.026 * 16 * Math.pow(Math.sin(a), 3),
            0.026 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)),
          ];
        })
      : [...Array(10)].map((_, i) => {
          const a = (i / 10) * TAU + Math.PI / 2;
          const r = i % 2 ? 0.19 : 0.44;
          return [Math.cos(a) * r, Math.sin(a) * r];
        });
  const shape = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])));
  return shadeGeometry(
    new THREE.ExtrudeGeometry(shape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelSize: 0.02,
      bevelThickness: 0.02,
      bevelSegments: 2,
    }),
    0.1
  );
}

function createClothArmorTexture(baseHex: string, stripeHex: string, count: number, maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, baseHex);
  grad.addColorStop(1, '#090d16');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 256);

  // Subtle vertical shading + micro weave
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let y = 0; y < 256; y += 8) {
    ctx.fillRect(0, y, 128, 2);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.07)';
  for (let x = 0; x < 128; x += 8) {
    ctx.fillRect(x, 0, 2, 256);
  }

  // Armor/Tunic center seam & shading
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fillRect(62, 0, 4, 256);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(58, 0, 2, 256);

  if (stripeHex) {
    ctx.fillStyle = stripeHex;
    for (let i = 0; i < count; i++) {
      ctx.fillRect(0, ((i + 0.35) * 256) / count, 128, (256 / count) * 0.28);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createFaceTexture(face: FaceExpression, maxAniso: number, heroic: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 192);

  const ink = '#12151e';
  ctx.fillStyle = ink;
  ctx.strokeStyle = ink;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Soft cheek blush & nose shadow
  ctx.fillStyle = 'rgba(244, 114, 182, 0.22)';
  ctx.beginPath();
  ctx.ellipse(54, 118, 16, 8, 0, 0, TAU);
  ctx.ellipse(202, 118, 16, 8, 0, 0, TAU);
  ctx.fill();

  if (heroic) {
    ctx.fillStyle = 'rgba(120, 53, 15, 0.22)';
    ctx.beginPath();
    ctx.moveTo(128, 96);
    ctx.lineTo(123, 112);
    ctx.lineTo(132, 112);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = ink;
  for (const s of [-1, 1]) {
    const ex = 128 + s * 42;
    const ey = 84;
    if (face === 'blink') {
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(ex - 15, ey);
      ctx.lineTo(ex + 15, ey);
      ctx.stroke();
    } else if (face === 'happy') {
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(ex, ey + 6, 14, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else if (heroic) {
      // Layered RPG / Anime eyes with sclera, colored iris, pupil & dual catchlights
      const rx = face === 'shock' ? 14 : 13;
      const ry = face === 'shock' ? 19 : 16;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(ex, ey, rx, ry, 0, 0, TAU);
      ctx.fill();

      // Iris
      const irisGrad = ctx.createLinearGradient(ex, ey - 14, ex, ey + 14);
      irisGrad.addColorStop(0, '#0f172a');
      irisGrad.addColorStop(0.55, '#1d4ed8');
      irisGrad.addColorStop(1, '#38bdf8');
      ctx.fillStyle = irisGrad;
      ctx.beginPath();
      ctx.ellipse(ex, ey + 1, rx * 0.72, ry * 0.78, 0, 0, TAU);
      ctx.fill();

      // Pupil
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.ellipse(ex, ey + 1, rx * 0.34, ry * 0.38, 0, 0, TAU);
      ctx.fill();

      // Upper Eyelash line
      ctx.strokeStyle = ink;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(ex, ey + 2, rx + 1, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();

      // Specular catchlights
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 4, ey - 5, 4.0, 0, TAU);
      ctx.arc(ex + 3, ey + 5, 2.0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = ink;
    } else {
      const rx = face === 'shock' ? 13 : 10;
      const ry = face === 'shock' ? 19 : 16;
      ctx.beginPath();
      ctx.ellipse(ex, ey, rx, ry, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 3, ey - 5, 3.6, 0, TAU);
      ctx.fill();
      ctx.fillStyle = ink;
    }

    // Eyebrows
    ctx.strokeStyle = ink;
    ctx.lineWidth = 5;
    const tilt = face === 'focus' ? -s * 5.5 : face === 'shock' ? s * 4 : 0;
    const browY = face === 'shock' ? 50 : 56;
    ctx.beginPath();
    ctx.moveTo(ex - 15, browY - tilt);
    ctx.lineTo(ex + 15, browY + tilt);
    ctx.stroke();
  }

  // Mouth
  ctx.lineWidth = 6.5;
  ctx.strokeStyle = ink;
  if (face === 'smile' || face === 'blink') {
    ctx.beginPath();
    ctx.arc(128, 122, 22, 0.18 * Math.PI, 0.82 * Math.PI);
    ctx.stroke();
  } else if (face === 'happy' || face === 'grin') {
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.arc(128, 122, 25, 0.05 * Math.PI, 0.95 * Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(108, 123, 40, 7);
    ctx.stroke();
  } else if (face === 'focus') {
    ctx.beginPath();
    ctx.moveTo(110, 134);
    ctx.quadraticCurveTo(128, 129, 146, 133);
    ctx.stroke();
  } else if (face === 'yell' || face === 'shock') {
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.ellipse(128, 134, face === 'yell' ? 18 : 13, face === 'yell' ? 16 : 16, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createExtrudedBladeGeo(pts: [number, number][], depth = 0.08): THREE.BufferGeometry {
  const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSize: 0.025,
    bevelThickness: 0.025,
    bevelSegments: 2,
  });
  g.center();
  return shadeGeometry(g, 0.08);
}

export function createRobloxAvatar(
  config: AvatarConfig = DEFAULT_AVATAR,
  maxAniso = 4,
  castShadows = true
): RobloxAvatar {
  const heroic = config.bodyStyle !== 'classic';
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  const regGeo = <T extends THREE.BufferGeometry>(g: T): T => { geos.push(g); return g; };
  const regMat = <T extends THREE.Material>(m: T): T => { mats.push(m); return m; };

  const plastic = (color: string, rough = 0.48, map?: THREE.Texture) =>
    regMat(
      new THREE.MeshStandardMaterial({
        color: map ? 0xffffff : new THREE.Color(color),
        map: map ?? null,
        roughness: rough,
        metalness: 0.04,
        vertexColors: true,
      })
    );

  const skinMat = plastic(config.skinColor, 0.46);
  const shirtTex = createClothArmorTexture(config.shirtColor, config.stripeColor, 5, maxAniso);
  const sleeveTex = createClothArmorTexture(config.shirtColor, config.stripeColor, 3, maxAniso);
  const pantsTex = createClothArmorTexture(config.pantsColor, '', 2, maxAniso);
  texs.push(shirtTex, sleeveTex, pantsTex);

  const shirtMat = plastic(config.shirtColor, 0.52, shirtTex);
  const sleeveMat = plastic(config.shirtColor, 0.52, sleeveTex);
  const pantsMat = plastic(config.pantsColor, 0.62, pantsTex);
  const shoeMat = regMat(
    new THREE.MeshPhysicalMaterial({
      color: config.shoeColor,
      roughness: 0.34,
      metalness: 0.15,
      clearcoat: 0.35,
      clearcoatRoughness: 0.25,
      vertexColors: true,
    })
  );
  const soleMat = plastic('#ffffff', 0.42);

  const root = new THREE.Group();
  const squash = new THREE.Group();
  root.add(squash);
  const tilt = new THREE.Group();
  tilt.position.set(0, 2.0, 0);
  squash.add(tilt);
  const trunk = new THREE.Group();
  tilt.add(trunk);

  const addMesh = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x = 0, y = 0, z = 0,
    rx = 0, ry = 0, rz = 0
  ) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx * D, ry * D, rz * D);
    m.castShadow = castShadows;
    m.receiveShadow = castShadows;
    parent.add(m);
    return m;
  };

  // Avatar faces -Z in gameplay world so local +Z faces forward
  squash.rotation.y = Math.PI;

  // Sculpted Torso (V-taper athletic silhouette in heroic mode)
  const torsoGeo = regGeo(
    createSoftBlock(2.02, 2.04, 1.04, {
      r: heroic ? 0.18 : 0.13,
      n: heroic ? 5 : 4,
      y0: 1.0,
      prof: config.hoodie
        ? [[0, 0.1], [0.1, 0.14], [0.2, 0.02], [0.75, 0.08], [1, 0.02]]
        : heroic
        ? [[0, -0.06], [0.25, -0.14], [0.68, 0.09], [0.9, 0.12], [1, 0.04]]
        : [[0, 0.05], [0.05, 0.05], [0.08, 0], [1, 0]],
    })
  );
  addMesh(trunk, torsoGeo, shirtMat);

  if (config.hoodie) {
    addMesh(trunk, regGeo(createSoftBlock(1.28, 0.58, 0.12, { r: 0.06, prof: [[0, 0.1], [1, -0.14]] })), shirtMat, 0, 0.6, 0.53);
    const hoodTorus = regGeo(new THREE.TorusGeometry(0.66, 0.2, 12, 32));
    hoodTorus.rotateX(Math.PI / 2);
    hoodTorus.scale(1, 0.8, 0.86);
    shadeGeometry(hoodTorus, 0.2);
    addMesh(trunk, hoodTorus, shirtMat, 0, 2.0, -0.04, -7);
    const hoodBack = addMesh(trunk, regGeo(shadeGeometry(new THREE.SphereGeometry(0.5, 18, 14))), shirtMat, 0, 1.92, -0.6);
    hoodBack.scale.set(1.35, 0.85, 0.7);
    const strMat = plastic('#ffffff', 0.45);
    for (const sx of [-1, 1]) {
      addMesh(trunk, regGeo(shadeGeometry(new THREE.CylinderGeometry(0.042, 0.042, 0.62, 8))), strMat, sx * 0.3, 1.5, 0.53);
      addMesh(trunk, regGeo(shadeGeometry(new THREE.SphereGeometry(0.072, 10, 8))), strMat, sx * 0.3, 1.17, 0.55);
    }
  } else {
    const collarGeo = regGeo(new THREE.TorusGeometry(0.6, 0.085, 10, 28));
    collarGeo.rotateX(Math.PI / 2);
    collarGeo.scale(1, 0.8, 0.72);
    shadeGeometry(collarGeo, 0.1);
    addMesh(trunk, collarGeo, shirtMat, 0, 2.0, 0.02);
  }

  if (config.badgeStyle !== 'none') {
    const bGeo = regGeo(createBadgeGeometry(config.badgeStyle));
    const bMat = regMat(
      new THREE.MeshPhysicalMaterial({
        color: config.badgeColor || '#fbbf24',
        roughness: 0.22,
        metalness: 0.75,
        clearcoat: 0.6,
        vertexColors: true,
      })
    );
    const bMesh = addMesh(trunk, bGeo, bMat, 0, config.hoodie ? 1.16 : 1.14, 0.54);
    bMesh.scale.setScalar(config.hoodie ? 0.62 : 0.84);
  }

  if (config.packColor) {
    const pMat = plastic(config.packColor, 0.55);
    addMesh(trunk, regGeo(createSoftBlock(1.52, 1.65, 0.58, { r: 0.2 })), pMat, 0, 1.05, -0.82);
    addMesh(trunk, regGeo(createSoftBlock(1.12, 0.68, 0.2, { r: 0.09 })), pMat, 0, 0.7, -1.16);
    for (const sx of [-1, 1]) {
      addMesh(trunk, regGeo(createSoftBlock(0.22, 1.58, 1.16, { r: 0.08 })), pMat, sx * 0.74, 1.27, 0);
    }
  }

  // Elite Bundle Chest Armor & Heroic Belted Waist Tassets
  const bundle = config.bundle ?? 'none';
  const armorColor =
    bundle === 'valkyrie' ? '#eab308' :
    bundle === 'dominus' ? '#f59e0b' :
    bundle === 'korblox' ? '#0284c7' :
    bundle === 'samurai' ? '#b91c1c' :
    bundle === 'demon' ? '#dc2626' :
    bundle === 'cyber' ? '#06b6d4' : '#94a3b8';

  const hasBundleArmor = bundle !== 'none';
  const armorMat = regMat(
    new THREE.MeshPhysicalMaterial({
      color: armorColor,
      roughness: 0.2,
      metalness: 0.84,
      clearcoat: 0.65,
      clearcoatRoughness: 0.16,
    })
  );
  const darkArmorMat = regMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      roughness: 0.3,
      metalness: 0.62,
      clearcoat: 0.35,
    })
  );
  const neonAccentMat = regMat(
    new THREE.MeshStandardMaterial({
      color: armorColor,
      emissive: armorColor,
      emissiveIntensity: 1.5,
      roughness: 0.18,
    })
  );

  // Dynamic Class Rune/Aura Material (live-updated via setRpgVisual!)
  const classGlowMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.45,
      roughness: 0.16,
    })
  );
  const bladeSteelMat = regMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      roughness: 0.14,
      metalness: 0.92,
      clearcoat: 0.7,
      clearcoatRoughness: 0.1,
    })
  );
  const goldTrimMat = regMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xfbbf24,
      roughness: 0.2,
      metalness: 0.88,
      clearcoat: 0.6,
    })
  );
  const darkGripMat = regMat(new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.55, metalness: 0.25 }));

  if (hasBundleArmor) {
    // Multi-layered Chestplate + Glowing Core + Belt + Side Tassets
    addMesh(trunk, regGeo(createSoftBlock(2.14, 1.08, 1.16, { r: 0.16, prof: [[0, -0.05], [0.5, 0.08], [1, 0.04]] })), darkArmorMat, 0, 1.38, 0.02);
    addMesh(trunk, regGeo(createSoftBlock(1.56, 0.54, 0.26, { r: 0.09 })), armorMat, 0, 1.48, 0.54);
    addMesh(trunk, regGeo(new THREE.OctahedronGeometry(0.22, 0)), classGlowMat, 0, 1.48, 0.7);
    addMesh(trunk, regGeo(createSoftBlock(2.12, 0.28, 1.12, { r: 0.07 })), armorMat, 0, 0.22, 0);
    if (heroic) {
      for (const sx of [-1, 1]) {
        addMesh(trunk, regGeo(createSoftBlock(0.32, 0.62, 0.96, { r: 0.08 })), darkArmorMat, sx * 1.05, -0.06, 0, 0, 0, sx * 14);
        addMesh(trunk, regGeo(createSoftBlock(0.26, 0.16, 0.98, { r: 0.04 })), armorMat, sx * 1.08, -0.32, 0, 0, 0, sx * 14);
      }
    }
  } else if (heroic) {
    // Tactical Warrior Belt & Buckle even on unarmored outfits
    addMesh(trunk, regGeo(createSoftBlock(2.04, 0.24, 1.08, { r: 0.06 })), darkGripMat, 0, 0.2, 0);
    addMesh(trunk, regGeo(createSoftBlock(0.38, 0.26, 0.16, { r: 0.04 })), goldTrimMat, 0, 0.2, 0.54);
  }

  // Flowing Cape
  let capePivot: THREE.Group | null = null;
  if (config.capeColor) {
    capePivot = new THREE.Group();
    capePivot.position.set(0, 1.92, -0.54);
    trunk.add(capePivot);
    const capeTex = createClothArmorTexture(config.capeColor, '', 2, maxAniso);
    texs.push(capeTex);
    const capeMat = regMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: capeTex,
        roughness: 0.68,
        side: THREE.DoubleSide,
      })
    );
    addMesh(capePivot, regGeo(createSoftBlock(1.94, 2.65, 0.08, { r: 0.04, y0: -1.32, prof: [[0, 0.28], [1, -0.26]] })), capeMat, 0, 0, -0.05, 8);
    if (hasBundleArmor) {
      for (const sx of [-1, 1]) {
        addMesh(capePivot, regGeo(new THREE.SphereGeometry(0.16, 10, 8)), armorMat, sx * 0.74, 0.02, 0.08);
      }
    }
  }

  // Animated Back Wings (Angel / Demon / Mech / Dragon)
  let wingL: THREE.Group | null = null;
  let wingR: THREE.Group | null = null;
  const wingsStyle = config.wingsStyle ?? 'none';
  if (wingsStyle !== 'none') {
    wingL = new THREE.Group();
    wingL.position.set(-0.42, 1.45, -0.58);
    trunk.add(wingL);
    wingR = new THREE.Group();
    wingR.position.set(0.42, 1.45, -0.58);
    trunk.add(wingR);

    const isFeather = wingsStyle === 'angel';
    const isMech = wingsStyle === 'mech';
    const wMainMat = regMat(
      new THREE.MeshPhysicalMaterial({
        color: isFeather ? 0xf8fafc : isMech ? 0x0f172a : wingsStyle === 'dragon' ? 0x991b1b : 0x1e293b,
        emissive: isFeather ? 0xe0f2fe : isMech ? 0x06b6d4 : wingsStyle === 'dragon' ? 0x7f1d1d : 0x000000,
        emissiveIntensity: isFeather ? 0.28 : isMech ? 0.45 : 0.3,
        roughness: isMech ? 0.22 : 0.45,
        metalness: isMech ? 0.84 : 0.12,
        clearcoat: isFeather ? 0.3 : 0.5,
      })
    );
    const wTrimMat = regMat(
      new THREE.MeshStandardMaterial({
        color: isFeather ? 0xfbbf24 : isMech ? 0x22d3ee : wingsStyle === 'dragon' ? 0xf97316 : 0x38bdf8,
        emissive: isFeather ? 0xf59e0b : isMech ? 0x22d3ee : wingsStyle === 'dragon' ? 0xea580c : 0x0284c7,
        emissiveIntensity: 0.95,
        roughness: 0.2,
      })
    );

    const featherGeo = regGeo(
      createExtrudedBladeGeo([[0, -0.14], [1.45, -0.08], [1.75, 0.04], [1.35, 0.18], [0, 0.14]], 0.05)
    );
    const buildWingSide = (grp: THREE.Group, dir: number) => {
      if (isFeather) {
        for (let i = 0; i < 5; i++) {
          const m = addMesh(grp, featherGeo, wMainMat, dir * (0.92 - i * 0.09), 0.48 - i * 0.32, -0.16, 0, -dir * 18, dir * (24 - i * 13));
          m.scale.set(dir * (1 - i * 0.12), 1, 1);
        }
        addMesh(grp, regGeo(createSoftBlock(1.45, 0.14, 0.12, { r: 0.05 })), wTrimMat, dir * 0.72, 0.62, -0.1, 0, -dir * 18, dir * 24);
      } else if (isMech) {
        for (let i = 0; i < 3; i++) {
          addMesh(grp, regGeo(createSoftBlock(1.8 - i * 0.28, 0.26, 0.12, { r: 0.04 })), wMainMat, dir * (0.98 - i * 0.1), 0.5 - i * 0.42, -0.14, 0, -dir * 20, dir * (28 - i * 18));
          addMesh(grp, regGeo(createSoftBlock(1.55 - i * 0.24, 0.09, 0.14, { r: 0.02 })), wTrimMat, dir * (0.98 - i * 0.1), 0.5 - i * 0.42, -0.12, 0, -dir * 20, dir * (28 - i * 18));
        }
      } else {
        addMesh(grp, regGeo(createSoftBlock(1.9, 0.16, 0.16, { r: 0.05 })), wMainMat, dir * 0.92, 0.55, -0.12, 0, -dir * 22, dir * 26);
        addMesh(grp, regGeo(createSoftBlock(1.7, 1.38, 0.06, { r: 0.02 })), wTrimMat, dir * 0.94, -0.05, -0.22, 0, -dir * 22, dir * 10);
        addMesh(grp, regGeo(new THREE.ConeGeometry(0.14, 0.58, 6)), wTrimMat, dir * 1.78, 0.98, -0.35, 0, 0, -dir * 25);
      }
    };
    buildWingSide(wingL, -1);
    buildWingSide(wingR, 1);
  }

  // Orbiting Energy Aura Ring (now synced dynamically to class or auraColor)
  let auraRing: THREE.Mesh | null = null;
  const auraMat = regMat(
    new THREE.MeshStandardMaterial({
      color: config.auraColor || '#38bdf8',
      emissive: config.auraColor || '#38bdf8',
      emissiveIntensity: 1.45,
      transparent: true,
      opacity: config.auraColor ? 0.78 : 0.45,
    })
  );
  {
    const auraGeo = regGeo(new THREE.TorusGeometry(1.78, 0.05, 8, 36));
    auraGeo.rotateX(Math.PI / 2);
    auraRing = addMesh(squash, auraGeo, auraMat, 0, 0.15, 0);
    auraRing.castShadow = false;
  }

  // Back Quiver & Scabbard & Celestial Halo (toggled per RPG class!)
  const backQuiver = new THREE.Group();
  backQuiver.position.set(0.35, 1.28, -0.68);
  backQuiver.rotation.set(0, 0, -24 * D);
  addMesh(backQuiver, regGeo(new THREE.CylinderGeometry(0.2, 0.16, 1.45, 10)), darkGripMat, 0, 0, 0);
  addMesh(backQuiver, regGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 10)), goldTrimMat, 0, 0.65, 0);
  for (const [ax, az] of [[-0.06, 0.05], [0.06, -0.04], [0, 0.02]]) {
    addMesh(backQuiver, regGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 6)), classGlowMat, ax, 0.92, az);
  }
  backQuiver.visible = false;
  trunk.add(backQuiver);

  const hipScabbard = new THREE.Group();
  hipScabbard.position.set(-1.12, 0.35, -0.15);
  hipScabbard.rotation.set(28 * D, 0, 12 * D);
  addMesh(hipScabbard, regGeo(createSoftBlock(0.13, 0.16, 2.35, { r: 0.04 })), darkGripMat, 0, 0, -0.4);
  addMesh(hipScabbard, regGeo(createSoftBlock(0.16, 0.19, 0.28, { r: 0.04 })), goldTrimMat, 0, 0, 0.7);
  hipScabbard.visible = false;
  trunk.add(hipScabbard);

  const backHalo = addMesh(trunk, regGeo(new THREE.TorusGeometry(1.15, 0.065, 10, 32)), classGlowMat, 0, 1.65, -0.66);
  backHalo.visible = false;

  // Jetpack flames
  const flameMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.5,
      transparent: true,
      opacity: 0.85,
      roughness: 0.2,
    })
  );
  const flameGeo = regGeo(new THREE.ConeGeometry(0.24, 0.95, 10));
  const flameL = addMesh(trunk, flameGeo, flameMat, -0.38, 0.1, -0.82, 180);
  const flameR = addMesh(trunk, flameGeo, flameMat, 0.38, 0.1, -0.82, 180);
  flameL.visible = false;
  flameR.visible = false;

  // Neck & Head
  const neck = new THREE.Group();
  neck.position.set(0, 1.98, 0);
  trunk.add(neck);
  if (heroic) {
    addMesh(neck, regGeo(new THREE.CylinderGeometry(0.28, 0.34, 0.32, 14)), skinMat, 0, 0.08, 0);
  }
  const head = new THREE.Group();
  head.position.set(0, 0.63, 0);
  neck.add(head);

  addMesh(head, regGeo(createHeadGeometry(heroic)), skinMat);

  // Curved Face Overlay
  const faceCache = new Map<FaceExpression, THREE.CanvasTexture>();
  const getFaceTex = (f: FaceExpression) => {
    if (!faceCache.has(f)) {
      const t = createFaceTexture(f, maxAniso, heroic);
      faceCache.set(f, t);
      texs.push(t);
    }
    return faceCache.get(f)!;
  };

  let currentBaseFace: FaceExpression = config.defaultFace || 'smile';
  const faceMat = regMat(
    new THREE.MeshStandardMaterial({
      map: getFaceTex(currentBaseFace),
      transparent: true,
      depthWrite: false,
      roughness: 0.52,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const faceGeo = regGeo(new THREE.CylinderGeometry(HEAD_R + 0.005, HEAD_R + 0.005, 0.94, 24, 1, true, -62 * D, 124 * D));
  const faceMesh = new THREE.Mesh(faceGeo, faceMat);
  faceMesh.position.y = -0.03;
  head.add(faceMesh);

  // Hair Styles
  if (config.hairStyle !== 'none') {
    const hairMat = plastic(config.hairColor || '#2a1d1a', 0.56);
    const shortReach = (a: number) => {
      const d = Math.abs(((a + 180) % 360) - 180);
      return d < 55 ? 0.34 : lerp(0.32, -0.18, smooth(55, 130, d));
    };
    if (config.hairStyle === 'short') {
      addMesh(head, regGeo(createHairCap(shortReach, { out: 0.055, dome: 0.24 })), hairMat);
    } else if (config.hairStyle === 'swoop') {
      addMesh(head, regGeo(createHairCap(shortReach, { out: 0.055, dome: 0.24 })), hairMat);
      addMesh(head, regGeo(createSoftBlock(0.95, 0.32, 0.45, { r: 0.14 })), hairMat, 0.14, 0.56, 0.48, 12, -16, -10);
    } else if (config.hairStyle === 'spiky') {
      addMesh(head, regGeo(createHairCap(shortReach, { out: 0.055, dome: 0.24 })), hairMat);
      const spikeGeo = regGeo(shadeGeometry(new THREE.ConeGeometry(0.2, 0.55, 5), 0.1));
      for (let i = 0; i < 9; i++) {
        const a = (i - 4) * 24;
        const row = i % 2;
        addMesh(head, spikeGeo, hairMat, Math.sin(a * D) * 0.52, 0.82, row ? 0.28 : -0.18, row ? 34 : -10, 0, -a * 0.55);
      }
    } else if (config.hairStyle === 'curly') {
      addMesh(head, regGeo(createHairCap((a) => {
        const d = Math.abs(((a + 180) % 360) - 180);
        return d < 60 ? 0.36 : lerp(0.3, -0.2, smooth(60, 120, d));
      }, { out: 0.06 })), hairMat);
      const curlGeo = regGeo(shadeGeometry(new THREE.SphereGeometry(0.24, 10, 8), 0.14));
      for (let i = 0; i < 22; i++) {
        const ang = (i / 22) * TAU;
        const elev = (i % 3) * 0.25 + 0.1;
        if (Math.cos(ang) > 0.55 && elev < 0.35) continue;
        const q = 0.42 + 0.38 * Math.cos(elev);
        addMesh(head, curlGeo, hairMat, Math.sin(ang) * q, 0.38 + elev * 0.65, Math.cos(ang) * q);
      }
    } else if (config.hairStyle === 'bob') {
      addMesh(head, regGeo(createHairCap((a) => {
        const d = Math.abs(((a + 180) % 360) - 180);
        return d < 52 ? 0.32 : lerp(0.26, -0.58, smooth(48, 86, d));
      }, { out: 0.09, dome: 0.28 })), hairMat);
    } else if (config.hairStyle === 'pony') {
      addMesh(head, regGeo(createHairCap(shortReach, { out: 0.06, dome: 0.26 })), hairMat);
      addMesh(head, regGeo(createSoftBlock(0.42, 0.95, 0.42, { r: 0.18 })), hairMat, 0, 0.12, -0.94, 18);
    } else if (config.hairStyle === 'buns') {
      addMesh(head, regGeo(createHairCap(shortReach, { out: 0.06, dome: 0.26 })), hairMat);
      const bunGeo = regGeo(shadeGeometry(new THREE.SphereGeometry(0.34, 14, 12), 0.14));
      addMesh(head, bunGeo, hairMat, -0.68, 0.62, -0.18);
      addMesh(head, bunGeo, hairMat, 0.68, 0.62, -0.18);
    }
  }

  // Hats
  if (config.hatStyle !== 'none') {
    const hatMat = plastic(config.hatColor || '#ef4444', 0.65);
    if (config.hatStyle === 'cap') {
      addMesh(head, regGeo(createHairCap(() => 0.28, { out: 0.1, dome: 0.44 })), hatMat);
      addMesh(head, regGeo(createSoftBlock(1.2, 0.1, 0.8, { r: 0.05 })), hatMat, 0, 0.33, 1.02, 8);
      addMesh(head, regGeo(shadeGeometry(new THREE.SphereGeometry(0.08, 10, 8))), hatMat, 0, 0.83, 0);
    } else if (config.hatStyle === 'beanie') {
      addMesh(head, regGeo(createHairCap(() => 0.32, { out: 0.1, dome: 0.6, pw: 0.78 })), hatMat);
      addMesh(head, regGeo(shadeGeometry(new THREE.TorusGeometry(HEAD_R + 0.12, 0.14, 10, 28))), hatMat, 0, 0.44, 0, 90);
      addMesh(head, regGeo(shadeGeometry(new THREE.SphereGeometry(0.24, 12, 10))), plastic('#ffffff', 0.85), 0, 1.15, 0);
    } else if (config.hatStyle === 'band') {
      const bandGeo = regGeo(shadeGeometry(new THREE.CylinderGeometry(HEAD_R + 0.12, HEAD_R + 0.12, 0.24, 28, 1, false), 0.1));
      addMesh(head, bandGeo, hatMat, 0, 0.34, 0);
    }
  }

  // Glasses
  if (config.glassesColor) {
    const gMat = plastic(config.glassesColor, 0.25);
    const rimGeo = regGeo(shadeGeometry(new THREE.TorusGeometry(0.2, 0.036, 8, 22), 0.1));
    const armG = regGeo(createSoftBlock(0.05, 0.05, 0.6, { r: 0.02 }));
    for (const sx of [-1, 1]) {
      addMesh(head, rimGeo, gMat, sx * 0.26, 0.1, 0.76, 0, sx * 18);
      addMesh(head, armG, gMat, sx * 0.68, 0.12, 0.45, 0, sx * -14);
    }
  }

  // Elite Roblox Bundle Headgear
  if (hasBundleArmor) {
    if (bundle === 'valkyrie') {
      addMesh(head, regGeo(createHairCap(() => 0.24, { out: 0.12, dome: 0.44 })), armorMat);
      addMesh(head, regGeo(createSoftBlock(0.22, 0.36, 0.95, { r: 0.08 })), armorMat, 0, 0.78, 0.05);
      addMesh(head, regGeo(new THREE.OctahedronGeometry(0.15, 0)), classGlowMat, 0, 0.46, 0.86);
      const helmWingMat = plastic('#f8fafc', 0.28);
      for (const sx of [-1, 1]) {
        addMesh(head, regGeo(createSoftBlock(0.16, 0.68, 1.18, { r: 0.06 })), helmWingMat, sx * 0.88, 0.48, -0.1, 18, sx * 22, sx * -14);
        addMesh(head, regGeo(createSoftBlock(0.14, 0.38, 0.85, { r: 0.05 })), armorMat, sx * 0.86, 0.22, -0.05, 10, sx * 18, sx * -10);
      }
    } else if (bundle === 'dominus') {
      const cowlMat = plastic(config.hatColor || '#f8fafc', 0.4);
      addMesh(head, regGeo(createHairCap(() => -0.35, { out: 0.22, dome: 0.62 })), cowlMat);
      addMesh(head, regGeo(createSoftBlock(1.9, 1.48, 0.35, { r: 0.14 })), cowlMat, 0, 0.02, -0.58);
      for (const sx of [-1, 1]) {
        addMesh(head, regGeo(createSoftBlock(0.32, 1.45, 0.78, { r: 0.1 })), cowlMat, sx * 0.84, 0.0, 0.18);
        addMesh(head, regGeo(new THREE.SphereGeometry(0.11, 10, 8)), neonAccentMat, sx * 0.28, 0.08, 0.74);
      }
      addMesh(head, regGeo(createSoftBlock(1.45, 0.28, 0.55, { r: 0.1 })), armorMat, 0, 0.65, 0.58, 12);
    } else if (bundle === 'korblox') {
      addMesh(head, regGeo(createHairCap(() => 0.22, { out: 0.11, dome: 0.36 })), darkArmorMat);
      for (let i = -2; i <= 2; i++) {
        addMesh(head, regGeo(new THREE.ConeGeometry(0.15, 0.82 - Math.abs(i) * 0.1, 5)), armorMat, i * 0.28, 0.84, 0.2, 16, 0, -i * 12);
      }
      for (const sx of [-1, 1]) {
        addMesh(head, regGeo(new THREE.ConeGeometry(0.18, 0.95, 6)), neonAccentMat, sx * 0.78, 0.58, -0.1, -15, 0, sx * -42);
        addMesh(head, regGeo(new THREE.BoxGeometry(0.22, 0.1, 0.08)), neonAccentMat, sx * 0.28, 0.08, 0.75);
      }
    } else if (bundle === 'samurai') {
      addMesh(head, regGeo(createHairCap(() => 0.12, { out: 0.14, dome: 0.38 })), darkArmorMat);
      addMesh(head, regGeo(createSoftBlock(1.88, 0.16, 0.95, { r: 0.06 })), armorMat, 0, 0.22, -0.22, -16);
      for (const sx of [-1, 1]) {
        addMesh(head, regGeo(createSoftBlock(0.14, 0.85, 0.16, { r: 0.04 })), neonAccentMat, sx * 0.38, 0.84, 0.72, -12, 0, sx * -28);
        addMesh(head, regGeo(new THREE.BoxGeometry(0.24, 0.09, 0.08)), neonAccentMat, sx * 0.28, 0.08, 0.75);
      }
      addMesh(head, regGeo(createSoftBlock(1.05, 0.38, 0.24, { r: 0.08 })), armorMat, 0, -0.34, 0.68);
    } else if (bundle === 'demon') {
      for (const sx of [-1, 1]) {
        addMesh(head, regGeo(new THREE.ConeGeometry(0.22, 0.95, 7)), darkArmorMat, sx * 0.62, 0.75, 0.05, 10, 0, sx * -34);
        addMesh(head, regGeo(new THREE.ConeGeometry(0.15, 0.75, 7)), neonAccentMat, sx * 0.95, 1.12, -0.12, -18, 0, sx * -12);
        addMesh(head, regGeo(new THREE.SphereGeometry(0.1, 8, 8)), neonAccentMat, sx * 0.28, 0.08, 0.74);
      }
    } else if (bundle === 'cyber') {
      addMesh(head, regGeo(createHairCap(() => -0.1, { out: 0.14, dome: 0.34 })), darkArmorMat);
      addMesh(head, regGeo(createSoftBlock(1.38, 0.34, 0.24, { r: 0.08 })), neonAccentMat, 0, 0.06, 0.74);
      for (const sx of [-1, 1]) {
        addMesh(head, regGeo(createSoftBlock(0.18, 0.52, 0.42, { r: 0.06 })), armorMat, sx * 0.86, 0.1, 0);
      }
    }
  }

  // Arms (Shoulder -> Muscular Sleeve -> Elbow -> Forearm + Gauntlet + Fist)
  const armL = new THREE.Group();
  armL.position.set(-1.475, 1.7, 0);
  trunk.add(armL);
  const armR = new THREE.Group();
  armR.position.set(1.475, 1.7, 0);
  trunk.add(armR);

  const sleeveGeo = regGeo(
    createSoftBlock(0.92, 1.14, 0.96, {
      r: heroic ? 0.19 : 0.13,
      n: heroic ? 5 : 4,
      y0: -0.27,
      prof: config.hoodie
        ? [[0, 0.12], [0.14, 0.15], [0.22, 0.02], [1, 0]]
        : heroic
        ? [[0, -0.12], [0.4, 0.04], [0.8, 0.12], [1, -0.02]]
        : [[0, 0.07], [0.1, 0.07], [0.14, 0], [1, 0]],
    })
  );
  const forearmGeo = regGeo(
    createSoftBlock(0.8, 1.0, 0.82, {
      r: heroic ? 0.18 : 0.14,
      y0: -0.38,
      prof: heroic ? [[0, -0.14], [0.55, 0.06], [1, -0.04]] : [[0, 0], [1, 0]],
    })
  );
  const bracerGeo = regGeo(createSoftBlock(0.88, 0.48, 0.9, { r: 0.12 }));

  addMesh(armL, sleeveGeo, sleeveMat);
  const elbowL = new THREE.Group();
  elbowL.position.set(0, -0.68, 0);
  armL.add(elbowL);
  addMesh(elbowL, forearmGeo, skinMat);
  if (heroic) {
    addMesh(elbowL, bracerGeo, hasBundleArmor ? darkArmorMat : darkGripMat, 0, -0.38, 0);
    addMesh(elbowL, regGeo(createSoftBlock(0.84, 0.12, 0.86, { r: 0.05 })), hasBundleArmor ? armorMat : goldTrimMat, 0, -0.18, 0);
  }

  addMesh(armR, sleeveGeo, sleeveMat);
  const elbowR = new THREE.Group();
  elbowR.position.set(0, -0.68, 0);
  armR.add(elbowR);
  addMesh(elbowR, forearmGeo, skinMat);
  if (heroic) {
    addMesh(elbowR, bracerGeo, hasBundleArmor ? darkArmorMat : darkGripMat, 0, -0.38, 0);
    addMesh(elbowR, regGeo(createSoftBlock(0.84, 0.12, 0.86, { r: 0.05 })), hasBundleArmor ? armorMat : goldTrimMat, 0, -0.18, 0);
  }

  // Sculpted Rounded Shoulder Pauldrons
  if (hasBundleArmor || heroic) {
    const pauldronGeo = regGeo(createSoftBlock(1.16, 0.52, 1.16, { r: 0.18, prof: [[0, 0.04], [0.6, 0.08], [1, -0.18]] }));
    const trimPGeo = regGeo(createSoftBlock(1.08, 0.14, 1.1, { r: 0.05 }));
    const pMain = hasBundleArmor ? darkArmorMat : darkGripMat;
    const pTrim = hasBundleArmor ? armorMat : goldTrimMat;
    addMesh(armL, pauldronGeo, pMain, -0.05, 0.26, 0, 0, 0, 12);
    addMesh(armL, trimPGeo, pTrim, -0.07, 0.48, 0, 0, 0, 12);
    addMesh(armR, pauldronGeo, pMain, 0.05, 0.26, 0, 0, 0, -12);
    addMesh(armR, trimPGeo, pTrim, 0.07, 0.48, 0, 0, 0, -12);
  }

  // Right Hand & Left Off-Hand Anchors
  const gearAnchor = new THREE.Group();
  gearAnchor.position.set(0, -0.82, 0.22);
  elbowR.add(gearAnchor);

  const offhandAnchor = new THREE.Group();
  offhandAnchor.position.set(0, -0.82, 0.22);
  elbowL.add(offhandAnchor);

  const blueGlow = regMat(new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.35, roughness: 0.2 }));
  const purpleGlow = regMat(new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 1.35, roughness: 0.2 }));

  // ============================================================================
  // 12 BESPOKE 3D RPG CLASS WEAPONS + ROBLOX GEARS
  // ============================================================================
  const swordMasterContainer = new THREE.Group();
  gearAnchor.add(swordMasterContainer);

  const classWeaponGroups: Partial<Record<CharacterClassId, THREE.Group>> = {};
  const classOffhandGroups: Partial<Record<CharacterClassId, THREE.Group>> = {};

  const makeWeaponGroup = (id: CharacterClassId) => {
    const g = new THREE.Group();
    swordMasterContainer.add(g);
    classWeaponGroups[id] = g;
    return g;
  };
  const makeOffhandGroup = (id: CharacterClassId) => {
    const g = new THREE.Group();
    offhandAnchor.add(g);
    classOffhandGroups[id] = g;
    return g;
  };

  // Reusable beveled blade & guard geometries
  const greatSwordBladeGeo = regGeo(
    createExtrudedBladeGeo([[0, 0], [0.22, 0.3], [0.18, 2.35], [0, 2.78], [-0.18, 2.35], [-0.22, 0.3]], 0.06)
  );
  greatSwordBladeGeo.rotateX(Math.PI / 2);

  // 1. Swordmaster — Runed Greatsword
  {
    const g = makeWeaponGroup('swordmaster');
    addMesh(g, regGeo(new THREE.CylinderGeometry(0.075, 0.085, 0.72, 10)), darkGripMat, 0, 0, 0.12, 90);
    addMesh(g, regGeo(new THREE.SphereGeometry(0.13, 10, 8)), goldTrimMat, 0, 0, -0.24);
    addMesh(g, regGeo(createSoftBlock(0.86, 0.16, 0.18, { r: 0.05 })), goldTrimMat, 0, 0, 0.48);
    addMesh(g, greatSwordBladeGeo, bladeSteelMat, 0, 0, 1.9);
    addMesh(g, regGeo(new THREE.BoxGeometry(0.05, 0.1, 2.1)), classGlowMat, 0, 0, 1.75);
  }

  // 2. Dragon Knight — Flame Dragon Lance
  {
    const g = makeWeaponGroup('dragon_knight');
    addMesh(g, regGeo(new THREE.CylinderGeometry(0.07, 0.075, 3.6, 10)), darkGripMat, 0, 0, 1.15, 90);
    addMesh(g, regGeo(new THREE.ConeGeometry(0.28, 1.35, 6)), bladeSteelMat, 0, 0, 3.35, 90);
    addMesh(g, regGeo(new THREE.OctahedronGeometry(0.22, 0)), classGlowMat, 0, 0, 2.55);
    for (const sx of [-1, 1]) {
      addMesh(g, regGeo(createSoftBlock(0.55, 0.12, 0.32, { r: 0.04 })), goldTrimMat, sx * 0.28, 0, 2.55, 0, sx * -26);
    }
  }

  // 3. Shadow Assassin — Dual Shadow Curved Daggers (Right + Left!)
  {
    const buildDagger = (grp: THREE.Group) => {
      addMesh(grp, regGeo(new THREE.CylinderGeometry(0.065, 0.07, 0.52, 8)), darkGripMat, 0, 0, 0.1, 90);
      addMesh(grp, regGeo(createSoftBlock(0.48, 0.1, 0.12, { r: 0.03 })), darkArmorMat, 0, 0, 0.38);
      const dagGeo = regGeo(
        createExtrudedBladeGeo([[0, 0], [0.14, 0.2], [0.22, 1.1], [0.02, 1.55], [-0.08, 0.9]], 0.04)
      );
      dagGeo.rotateX(Math.PI / 2);
      addMesh(grp, dagGeo, bladeSteelMat, 0, 0, 1.15);
      addMesh(grp, regGeo(new THREE.BoxGeometry(0.04, 0.08, 1.0)), classGlowMat, 0, 0, 1.05);
    };
    buildDagger(makeWeaponGroup('shadow_assassin'));
    buildDagger(makeOffhandGroup('shadow_assassin'));
  }

  // 4. Arcane Mage — Orbiting Crystal Staff
  let mageCrystal: THREE.Mesh | null = null;
  {
    const g = makeWeaponGroup('arcane_mage');
    addMesh(g, regGeo(new THREE.CylinderGeometry(0.065, 0.08, 3.3, 10)), goldTrimMat, 0, 0, 1.15, 90);
    addMesh(g, regGeo(new THREE.TorusGeometry(0.36, 0.06, 8, 22)), goldTrimMat, 0, 0, 3.05, 0, 90);
    mageCrystal = addMesh(g, regGeo(new THREE.OctahedronGeometry(0.28, 0)), classGlowMat, 0, 0, 3.05);
  }

  // 5. Storm Samurai — Electrified Katana (+ Hip Scabbard)
  {
    const g = makeWeaponGroup('storm_samurai');
    addMesh(g, regGeo(new THREE.CylinderGeometry(0.065, 0.07, 0.72, 10)), darkGripMat, 0, 0, 0.1, 90);
    addMesh(g, regGeo(new THREE.CylinderGeometry(0.26, 0.26, 0.08, 14)), goldTrimMat, 0, 0, 0.48, 90);
    const katanaGeo = regGeo(
      createExtrudedBladeGeo([[0, 0], [0.09, 0], [0.13, 1.9], [0.04, 2.65], [-0.04, 2.3], [0, 0.4]], 0.035)
    );
    katanaGeo.rotateX(Math.PI / 2);
    addMesh(g, katanaGeo, bladeSteelMat, 0, 0, 1.85);
    addMesh(g, regGeo(new THREE.BoxGeometry(0.04, 0.06, 2.15)), classGlowMat, 0, 0, 1.72);
  }

  // 6. Divine Paladin — Radiant Greatsword + Left-Arm Sacred Shield!
  {
    const g = makeWeaponGroup('divine_paladin');
    addMesh(g, regGeo(new THREE.CylinderGeometry(0.08, 0.085, 0.75, 10)), goldTrimMat, 0, 0, 0.12, 90);
    addMesh(g, regGeo(createSoftBlock(0.95, 0.18, 0.2, { r: 0.05 })), goldTrimMat, 0, 0, 0.5);
    addMesh(g, greatSwordBladeGeo, bladeSteelMat, 0, 0, 1.92);
    addMesh(g, regGeo(new THREE.BoxGeometry(0.06, 0.12, 2.1)), classGlowMat, 0, 0, 1.75);

    const sh = makeOffhandGroup('divine_paladin');
    const shieldBody = regGeo(
      createExtrudedBladeGeo([[0, -0.95], [0.68, -0.4], [0.74, 0.65], [0, 0.88], [-0.74, 0.65], [-0.68, -0.4]], 0.12)
    );
    addMesh(sh, shieldBody, goldTrimMat, -0.48, 0.12, 0.1, 0, -90);
    addMesh(sh, regGeo(new THREE.OctahedronGeometry(0.24, 0)), classGlowMat, -0.58, 0.18, 0.1);
  }

  // 7. Demon Hunter — Dual Hellfire Blaster-Revolvers
  {
    const buildPistol = (grp: THREE.Group) => {
      addMesh(grp, regGeo(createSoftBlock(0.2, 0.45, 0.24, { r: 0.05 })), darkGripMat, 0, -0.1, 0.05);
      addMesh(grp, regGeo(createSoftBlock(0.22, 0.28, 1.05, { r: 0.05 })), bladeSteelMat, 0, 0.15, 0.42);
      addMesh(grp, regGeo(new THREE.CylinderGeometry(0.13, 0.13, 0.35, 10)), classGlowMat, 0, 0.14, 0.32, 90);
    };
    buildPistol(makeWeaponGroup('demon_hunter'));
    buildPistol(makeOffhandGroup('demon_hunter'));
  }

  // 8. Spirit Archer — Glowing Wind Longbow
  {
    const g = makeWeaponGroup('spirit_archer');
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -1.35, -0.35),
      new THREE.Vector3(0, -0.65, 0.28),
      new THREE.Vector3(0, 0, 0.42),
      new THREE.Vector3(0, 0.65, 0.28),
      new THREE.Vector3(0, 1.35, -0.35),
    ]);
    addMesh(g, regGeo(new THREE.TubeGeometry(curve, 20, 0.075, 8, false)), goldTrimMat, 0, 0, 0);
    addMesh(g, regGeo(new THREE.CylinderGeometry(0.015, 0.015, 2.65, 6)), classGlowMat, 0, 0, -0.35);
    addMesh(g, regGeo(new THREE.CylinderGeometry(0.03, 0.03, 1.55, 6)), classGlowMat, 0, 0, 0.35, 90);
  }

  // 9. Blood Reaper — Giant Crimson Crescent Scythe
  {
    const g = makeWeaponGroup('blood_reaper');
    addMesh(g, regGeo(new THREE.CylinderGeometry(0.07, 0.08, 3.9, 10)), darkGripMat, 0, 0, 1.25, 90);
    const scytheGeo = regGeo(
      createExtrudedBladeGeo([[0, 0], [0.95, 0.25], [1.75, -0.45], [1.15, 0.05], [0.45, 0.58], [-0.25, 0.45]], 0.055)
    );
    addMesh(g, scytheGeo, bladeSteelMat, 0, 0.45, 3.05, 0, 90);
    addMesh(g, regGeo(new THREE.OctahedronGeometry(0.22, 0)), classGlowMat, 0, 0, 3.12);
  }

  // 10. Elemental Summoner — Orb Staff + Left-Hand Floating Rune Grimoire
  let grimoireMesh: THREE.Group | null = null;
  {
    const g = makeWeaponGroup('elemental_summoner');
    addMesh(g, regGeo(new THREE.CylinderGeometry(0.065, 0.075, 3.2, 10)), darkGripMat, 0, 0, 1.15, 90);
    addMesh(g, regGeo(new THREE.SphereGeometry(0.28, 14, 12)), classGlowMat, 0, 0, 2.95);
    addMesh(g, regGeo(new THREE.TorusGeometry(0.42, 0.045, 8, 24)), goldTrimMat, 0, 0, 2.95, 45, 45);

    const off = makeOffhandGroup('elemental_summoner');
    grimoireMesh = new THREE.Group();
    grimoireMesh.position.set(0, 0.15, 0.35);
    off.add(grimoireMesh);
    addMesh(grimoireMesh, regGeo(createSoftBlock(0.68, 0.85, 0.16, { r: 0.04 })), darkArmorMat, 0, 0, 0, -25);
    addMesh(grimoireMesh, regGeo(new THREE.OctahedronGeometry(0.16, 0)), classGlowMat, 0, 0, 0.12);
  }

  // 11. Void Warrior — Double-Bit Void Battleaxe
  {
    const g = makeWeaponGroup('void_warrior');
    addMesh(g, regGeo(new THREE.CylinderGeometry(0.08, 0.09, 3.5, 10)), darkGripMat, 0, 0, 1.2, 90);
    const axeHeadGeo = regGeo(
      createExtrudedBladeGeo([
        [-0.95, -0.68], [-0.25, -0.24], [0.25, -0.24], [0.95, -0.68],
        [1.12, 0], [0.95, 0.68], [0.25, 0.24], [-0.25, 0.24], [-0.95, 0.68], [-1.12, 0],
      ], 0.08)
    );
    addMesh(g, axeHeadGeo, bladeSteelMat, 0, 0, 2.55, 0, 90);
    addMesh(g, regGeo(new THREE.OctahedronGeometry(0.26, 0)), classGlowMat, 0, 0, 2.55);
  }

  // 12. Celestial Guardian — Radiant Celestial Halberd
  {
    const g = makeWeaponGroup('celestial_guardian');
    addMesh(g, regGeo(new THREE.CylinderGeometry(0.07, 0.08, 3.85, 10)), goldTrimMat, 0, 0, 1.25, 90);
    addMesh(g, regGeo(new THREE.ConeGeometry(0.22, 1.15, 5)), bladeSteelMat, 0, 0, 3.55, 90);
    const halbBlade = regGeo(
      createExtrudedBladeGeo([[0, -0.4], [0.85, -0.65], [0.95, 0.25], [0, 0.5]], 0.05)
    );
    addMesh(g, halbBlade, bladeSteelMat, 0, 0.35, 2.85, 0, 90);
    addMesh(g, regGeo(new THREE.OctahedronGeometry(0.2, 0)), classGlowMat, 0, 0, 2.85);
  }

  // 2. Speed Coil (around forearm)
  const speedCoilGroup = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    addMesh(speedCoilGroup, regGeo(new THREE.TorusGeometry(0.5, 0.055, 8, 20)), blueGlow, 0, 0.25 + i * 0.22, -0.22, 82);
  }
  gearAnchor.add(speedCoilGroup);

  // 3. Gravity Coil
  const gravCoilGroup = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    addMesh(gravCoilGroup, regGeo(new THREE.TorusGeometry(0.5, 0.055, 8, 20)), purpleGlow, 0, 0.25 + i * 0.22, -0.22, 82);
  }
  gearAnchor.add(gravCoilGroup);

  // 4. Bloxy Paintball Blaster
  const blasterGroup = new THREE.Group();
  addMesh(blasterGroup, regGeo(createSoftBlock(0.28, 0.48, 0.26, { r: 0.06 })), darkGripMat, 0, -0.1, 0.05);
  addMesh(blasterGroup, regGeo(createSoftBlock(0.32, 0.36, 1.15, { r: 0.08 })), blueGlow, 0, 0.18, 0.48);
  const muzzleRef = new THREE.Object3D();
  muzzleRef.position.set(0, 0.2, 1.25);
  gearAnchor.add(muzzleRef);
  gearAnchor.add(blasterGroup);

  let activeClassId: CharacterClassId = 'swordmaster';
  let currentGear: GearType = 'sword';

  const applyWeaponVisibility = () => {
    const showClassWeapon = currentGear === 'sword';
    swordMasterContainer.visible = showClassWeapon;
    for (const [cid, grp] of Object.entries(classWeaponGroups)) {
      if (grp) grp.visible = showClassWeapon && cid === activeClassId;
    }
    for (const [cid, grp] of Object.entries(classOffhandGroups)) {
      if (grp) grp.visible = showClassWeapon && cid === activeClassId;
    }
    backQuiver.visible = activeClassId === 'spirit_archer';
    hipScabbard.visible = activeClassId === 'storm_samurai' || activeClassId === 'swordmaster';
    backHalo.visible = activeClassId === 'celestial_guardian' || activeClassId === 'divine_paladin';
    speedCoilGroup.visible = currentGear === 'speed_coil';
    gravCoilGroup.visible = currentGear === 'gravity_coil';
    blasterGroup.visible = currentGear === 'blaster';
  };

  const setGear = (gear: GearType) => {
    currentGear = gear;
    applyWeaponVisibility();
  };

  const setRpgVisual = (classId: CharacterClassId, weaponColorHex?: number) => {
    activeClassId = classId;
    const cls = CHARACTER_CLASSES[classId] || CHARACTER_CLASSES.swordmaster;
    const colHex = weaponColorHex ?? parseInt(cls.accentColor.replace('#', ''), 16);
    classGlowMat.color.setHex(colHex);
    classGlowMat.emissive.setHex(colHex);
    if (!config.auraColor) {
      auraMat.color.setHex(colHex);
      auraMat.emissive.setHex(colHex);
    }
    applyWeaponVisibility();
  };

  setRpgVisual('swordmaster');
  setGear('sword');

  // Articulated R15 Legs (Hip -> Thigh -> Knee Guard -> Shin/Greaves -> Sculpted Boot + Sole)
  const thighGeo = regGeo(
    createSoftBlock(0.95, 1.05, 0.94, {
      r: heroic ? 0.17 : 0.12,
      y0: -0.52,
      prof: heroic ? [[0, -0.14], [0.55, 0.05], [1, 0.08]] : [[0, 0], [1, 0]],
    })
  );
  const shinGeo = regGeo(
    createSoftBlock(0.9, 0.82, 0.89, {
      r: heroic ? 0.15 : 0.11,
      y0: -0.38,
      prof: heroic ? [[0, -0.08], [0.65, 0.05], [1, -0.02]] : [[0, 0], [1, 0]],
    })
  );
  const shoeGeo = regGeo(createSoftBlock(1.02, 0.36, 1.18, { r: 0.14 }));
  const soleGeo = regGeo(createSoftBlock(1.06, 0.13, 1.22, { r: 0.06 }));
  const kneeGuardGeo = regGeo(createSoftBlock(0.68, 0.34, 0.24, { r: 0.08 }));

  const legL = new THREE.Group();
  legL.position.set(-0.505, 0, 0);
  tilt.add(legL);
  addMesh(legL, thighGeo, pantsMat);
  const kneeL = new THREE.Group();
  kneeL.position.set(0, -0.95, 0);
  legL.add(kneeL);
  addMesh(kneeL, shinGeo, pantsMat);
  if (heroic) {
    addMesh(kneeL, kneeGuardGeo, hasBundleArmor ? armorMat : darkGripMat, 0, 0.02, 0.45);
  }
  addMesh(kneeL, shoeGeo, shoeMat, 0, -0.84, 0.08);
  addMesh(kneeL, soleGeo, soleMat, 0, -0.96, 0.08);

  const legR = new THREE.Group();
  legR.position.set(0.505, 0, 0);
  tilt.add(legR);
  const kneeR = new THREE.Group();
  kneeR.position.set(0, -0.95, 0);
  legR.add(kneeR);

  if (config.korbloxLeg) {
    const iceMat = regMat(
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.65, roughness: 0.25, metalness: 0.4 })
    );
    addMesh(legR, regGeo(createSoftBlock(0.64, 0.92, 0.64, { r: 0.1, y0: -0.46 })), darkArmorMat);
    addMesh(kneeR, regGeo(new THREE.ConeGeometry(0.28, 1.15, 6)), iceMat, 0, -0.45, 0, 180);
  } else {
    addMesh(legR, thighGeo, pantsMat);
    addMesh(kneeR, shinGeo, pantsMat);
    if (heroic) {
      addMesh(kneeR, kneeGuardGeo, hasBundleArmor ? armorMat : darkGripMat, 0, 0.02, 0.45);
    }
    addMesh(kneeR, shoeGeo, shoeMat, 0, -0.84, 0.08);
    addMesh(kneeR, soleGeo, soleMat, 0, -0.96, 0.08);
  }

  let walkPhase = 0;
  let squashTimer = 0;
  let blinkClock = 0;
  let shownFace: FaceExpression = currentBaseFace;

  const applyFaceTex = (face: FaceExpression) => {
    if (face === shownFace) return;
    shownFace = face;
    faceMat.map = getFaceTex(face);
    faceMat.needsUpdate = true;
  };

  const setFace = (face: FaceExpression) => {
    currentBaseFace = face;
    applyFaceTex(face);
  };

  return {
    root,
    setFace,
    setGear,
    setRpgVisual,
    getMuzzleWorldPosition(out) {
      muzzleRef.getWorldPosition(out);
      return out;
    },
    triggerLandingSquash() {
      squashTimer = 0.24;
    },
    updateAnimation({ dt, speed, maxSpeed, grounded, climbing, jetpack, swingTimer, emote, velY }) {
      flameL.visible = jetpack;
      flameR.visible = jetpack;
      if (jetpack) {
        const s = 0.85 + Math.sin(performance.now() * 0.035) * 0.28;
        flameL.scale.y = s;
        flameR.scale.y = s;
      }
      if (mageCrystal && activeClassId === 'arcane_mage') {
        mageCrystal.rotation.y += dt * 3.2;
        mageCrystal.rotation.x += dt * 1.8;
      }
      if (grimoireMesh && activeClassId === 'elemental_summoner') {
        grimoireMesh.position.y = 0.15 + Math.sin(performance.now() * 0.004) * 0.08;
      }
      if (backHalo.visible) {
        backHalo.rotation.z += dt * 1.4;
      }

      blinkClock += dt;
      if (blinkClock > 4.35) blinkClock = 0;
      const targetFace: FaceExpression =
        blinkClock > 4.2
          ? 'blink'
          : swingTimer > 0
          ? 'focus'
          : !grounded && velY < -42
          ? 'shock'
          : currentBaseFace;
      applyFaceTex(targetFace);

      if (squashTimer > 0) {
        squashTimer = Math.max(0, squashTimer - dt);
        const k = Math.sin((squashTimer / 0.24) * Math.PI);
        squash.scale.set(1 + 0.12 * k, 1 - 0.14 * k, 1 + 0.12 * k);
      } else if (!grounded && velY > 8) {
        squash.scale.set(0.95, 1.07, 0.95);
      } else {
        squash.scale.x = THREE.MathUtils.damp(squash.scale.x, 1, 14, dt);
        squash.scale.y = THREE.MathUtils.damp(squash.scale.y, 1, 14, dt);
        squash.scale.z = THREE.MathUtils.damp(squash.scale.z, 1, 14, dt);
      }

      const t = performance.now() * 0.001;

      let tiltX = 0, tiltY = 2.0, trunkX = 0, headX = 0, headY = 0;
      let aLX = 0, aLZ = 0.08, eLX = -0.1;
      let aRX = 0, aRZ = -0.08, eRX = -0.1;
      let lLX = 0, lLZ = 0, kLX = 0;
      let lRX = 0, lRZ = 0, kRX = 0;

      if (climbing) {
        walkPhase += dt * 11;
        const s = Math.sin(walkPhase);
        aLX = -2.1 + s * 0.45;
        aRX = -2.1 - s * 0.45;
        eLX = -0.7;
        eRX = -0.7;
        lLX = -s * 0.45;
        lRX = s * 0.45;
        kLX = 0.55;
        kRX = 0.55;
      } else if (!grounded) {
        tiltX = clamp(-velY * 0.008, -0.25, 0.25);
        aLX = -2.35;
        aLZ = 0.35;
        eLX = -0.35;
        aRX = -2.35;
        aRZ = -0.35;
        eRX = -0.35;
        lLX = 0.45;
        kLX = 0.55;
        lRX = -0.35;
        kRX = 0.35;
      } else if (speed > 0.8) {
        const sprintRatio = clamp(speed / Math.max(18, maxSpeed));
        walkPhase += dt * (7 + sprintRatio * 8);
        const s = Math.sin(walkPhase);
        const c = Math.cos(walkPhase);
        const amp = 0.45 + sprintRatio * 0.45;

        tiltY = 2.0 + Math.abs(c) * 0.14;
        trunkX = 0.08 + sprintRatio * 0.16;
        lLX = s * amp;
        lRX = -s * amp;
        kLX = Math.max(0, -c) * 0.85;
        kRX = Math.max(0, c) * 0.85;
        aLX = -s * amp * 0.9;
        aRX = s * amp * 0.9;
        eLX = -0.35 - Math.max(0, -s) * 0.35;
        eRX = -0.35 - Math.max(0, s) * 0.35;
      } else if (emote !== 'none') {
        if (emote === 'dance') {
          const b = Math.sin(t * 7);
          const b2 = Math.cos(t * 3.5);
          tiltY = 2.0 + Math.abs(b) * 0.22;
          trunkX = b2 * 0.12;
          headY = b2 * 0.3;
          aLX = -1.7 + b * 0.5;
          aLZ = 0.4;
          eLX = -0.7;
          aRX = -1.7 - b * 0.5;
          aRZ = -0.4;
          eRX = -0.7;
          lLX = b * 0.3;
          kLX = Math.max(0, -b) * 0.4;
          lRX = -b * 0.3;
          kRX = Math.max(0, b) * 0.4;
        } else if (emote === 'wave') {
          aRX = -2.6;
          aRZ = -0.35 + Math.sin(t * 9) * 0.35;
          eRX = -0.4;
          headY = 0.15;
        } else if (emote === 'cheer') {
          const hop = Math.abs(Math.sin(t * 6));
          tiltY = 2.0 + hop * 0.45;
          aLX = -2.75;
          aLZ = 0.28 + Math.sin(t * 10) * 0.15;
          aRX = -2.75;
          aRZ = -0.28 - Math.sin(t * 10) * 0.15;
        } else if (emote === 'sit') {
          tiltY = 1.18;
          lLX = 1.45;
          kLX = -1.3;
          lRX = 1.45;
          kRX = -1.3;
          aLX = 0.4;
          aRX = 0.4;
        } else if (emote === 'point') {
          aRX = -1.55;
          eRX = -0.05;
          headY = -0.15;
        }
      } else {
        const br = Math.sin(t * 2.2);
        tiltY = 2.0 + br * 0.025;
        aLZ = 0.09 + br * 0.02;
        aRZ = -0.09 - br * 0.02;
        eLX = -0.12;
        eRX = -0.12;
        if (activeClassId === 'divine_paladin') {
          aLX = -0.45;
          eLX = -0.65;
        }
      }

      if (swingTimer > 0) {
        const p = 1 - swingTimer / 0.32;
        aRX = -2.2 + Math.sin(p * Math.PI) * 2.1;
        aRZ = -0.25;
        eRX = -0.25;
        trunkX = 0.18;
        if (activeClassId === 'shadow_assassin' || activeClassId === 'demon_hunter') {
          aLX = -2.0 + Math.cos(p * Math.PI) * 1.9;
          eLX = -0.25;
        }
      }

      const k = 16;
      if (capePivot) {
        const capeTarget = 0.08 + Math.min(0.85, speed * 0.032) + (!grounded ? 0.35 : 0) + Math.sin(t * 5) * 0.05;
        capePivot.rotation.x = THREE.MathUtils.damp(capePivot.rotation.x, capeTarget, 10, dt);
      }
      if (wingL && wingR) {
        const flap = Math.sin(t * (grounded ? 3.2 : 12)) * (grounded ? 0.14 : 0.42);
        wingL.rotation.y = THREE.MathUtils.damp(wingL.rotation.y, 0.25 + flap, 12, dt);
        wingR.rotation.y = THREE.MathUtils.damp(wingR.rotation.y, -0.25 - flap, 12, dt);
      }
      if (auraRing) {
        auraRing.rotation.y += dt * 1.8;
        auraRing.position.y = 0.2 + Math.sin(t * 3.5) * 0.08;
      }

      tilt.rotation.x = THREE.MathUtils.damp(tilt.rotation.x, tiltX, k, dt);
      tilt.position.y = THREE.MathUtils.damp(tilt.position.y, tiltY, k, dt);
      trunk.rotation.x = THREE.MathUtils.damp(trunk.rotation.x, trunkX, k, dt);
      head.rotation.x = THREE.MathUtils.damp(head.rotation.x, headX, k, dt);
      head.rotation.y = THREE.MathUtils.damp(head.rotation.y, headY, k, dt);

      armL.rotation.x = THREE.MathUtils.damp(armL.rotation.x, aLX, k, dt);
      armL.rotation.z = THREE.MathUtils.damp(armL.rotation.z, aLZ, k, dt);
      elbowL.rotation.x = THREE.MathUtils.damp(elbowL.rotation.x, eLX, k, dt);

      armR.rotation.x = THREE.MathUtils.damp(armR.rotation.x, aRX, k, dt);
      armR.rotation.z = THREE.MathUtils.damp(armR.rotation.z, aRZ, k, dt);
      elbowR.rotation.x = THREE.MathUtils.damp(elbowR.rotation.x, eRX, k, dt);

      legL.rotation.x = THREE.MathUtils.damp(legL.rotation.x, lLX, k, dt);
      legL.rotation.z = THREE.MathUtils.damp(legL.rotation.z, lLZ, k, dt);
      kneeL.rotation.x = THREE.MathUtils.damp(kneeL.rotation.x, kLX, k, dt);

      legR.rotation.x = THREE.MathUtils.damp(legR.rotation.x, lRX, k, dt);
      legR.rotation.z = THREE.MathUtils.damp(legR.rotation.z, lRZ, k, dt);
      kneeR.rotation.x = THREE.MathUtils.damp(kneeR.rotation.x, kRX, k, dt);
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
    },
  };
}
