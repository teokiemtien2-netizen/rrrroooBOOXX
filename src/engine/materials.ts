import * as THREE from 'three';
import { PartRole } from '../types/roblox';

export interface MaterialBank {
  getMaterial: (
    matCode: number,
    colorInt: number,
    transparency: number,
    role: PartRole,
    maxAniso: number
  ) => THREE.Material;
  getFaceTexture: (maxAniso: number) => THREE.CanvasTexture;
  getContactShadowTexture: () => THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function createStudTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#f2f4f7';
  ctx.fillRect(0, 0, 128, 128);

  // Subtle stud grid that preserves rich dark and vibrant BrickColors
  for (let gx = 0; gx < 2; gx++) {
    for (let gy = 0; gy < 2; gy++) {
      const cx = gx * 64 + 32;
      const cy = gy * 64 + 32;
      ctx.fillStyle = 'rgba(0,0,0,0.14)';
      ctx.beginPath();
      ctx.arc(cx + 2, cy + 2, 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 17, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAniso;
  return tex;
}

function createWoodTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#e8dfd5';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 32) {
    ctx.fillStyle = y % 64 === 0 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(0, y, 128, 30);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, y + 30, 128, 2);
    for (let k = 0; k < 6; k++) {
      ctx.fillStyle = 'rgba(0,0,0,0.05)';
      ctx.fillRect((k * 29 + y) % 128, y + 6 + (k % 3) * 7, 22, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function createBrickTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(0, 0, 128, 128);
  const rows = 4;
  const rh = 128 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : 32;
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(0, r * rh, 128, 3);
    for (let x = offset; x < 128; x += 64) {
      ctx.fillRect(x, r * rh, 3, rh);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function createDiamondPlateTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 3;
  for (let x = 16; x < 128; x += 32) {
    for (let y = 16; y < 128; y += 32) {
      ctx.beginPath();
      ctx.moveTo(x - 6, y - 6);
      ctx.lineTo(x + 6, y + 6);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function createGraniteTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#eeeeee';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 360; i++) {
    const x = (i * 73) % 128;
    const y = (i * 41) % 128;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.22)';
    ctx.fillRect(x, y, 4, 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createMaterialBank(): MaterialBank {
  const cache = new Map<string, THREE.Material>();
  const textures: THREE.Texture[] = [];
  let studTex: THREE.CanvasTexture | null = null;
  let woodTex: THREE.CanvasTexture | null = null;
  let brickTex: THREE.CanvasTexture | null = null;
  let metalTex: THREE.CanvasTexture | null = null;
  let graniteTex: THREE.CanvasTexture | null = null;
  let faceTex: THREE.CanvasTexture | null = null;
  let shadowTex: THREE.CanvasTexture | null = null;

  const getMapForMat = (matCode: number, maxAniso: number): THREE.CanvasTexture | null => {
    if (matCode === 0) {
      if (!studTex) { studTex = createStudTexture(maxAniso); textures.push(studTex); }
      return studTex;
    }
    if (matCode === 3 || matCode === 4) {
      if (!woodTex) { woodTex = createWoodTexture(maxAniso); textures.push(woodTex); }
      return woodTex;
    }
    if (matCode === 9 || matCode === 11) {
      if (!brickTex) { brickTex = createBrickTexture(maxAniso); textures.push(brickTex); }
      return brickTex;
    }
    if (matCode === 14) {
      if (!metalTex) { metalTex = createDiamondPlateTexture(maxAniso); textures.push(metalTex); }
      return metalTex;
    }
    if (matCode === 6 || matCode === 7 || matCode === 8 || matCode === 10 || matCode === 16 || matCode === 17) {
      if (!graniteTex) { graniteTex = createGraniteTexture(maxAniso); textures.push(graniteTex); }
      return graniteTex;
    }
    return null;
  };

  return {
    getMaterial(matCode, colorInt, transparency, role, maxAniso) {
      const trBucket = Math.round(Math.min(1, Math.max(0, transparency)) * 10);
      const key = `${matCode}_${colorInt}_${trBucket}_${role}`;
      const existing = cache.get(key);
      if (existing) return existing;

      const isNeon = matCode === 2;
      const isGlass = matCode === 20 || matCode === 19 || matCode === 21;
      const isMetal = matCode === 12 || matCode === 13 || matCode === 14 || matCode === 15;
      const isRough = matCode === 3 || matCode === 4 || matCode === 6 || matCode === 7 || matCode === 8 || matCode === 9 || matCode === 10 || matCode === 11 || matCode === 16 || matCode === 17 || matCode === 18;

      let opacity = 1 - transparency;
      if ((role === PartRole.Win || role === PartRole.Checkpoint) && opacity < 0.25) {
        opacity = 0.38;
      }
      const transparent = opacity < 0.96 || isGlass;
      if (isGlass && opacity > 0.7) opacity = 0.45;

      const color = new THREE.Color(colorInt);
      let emissive = new THREE.Color(0x000000);
      let emissiveIntensity = 0;

      if (isNeon) {
        emissive = color.clone();
        emissiveIntensity = 0.85;
      } else if (role === PartRole.Killbrick) {
        emissive = new THREE.Color(0xef4444);
        emissiveIntensity = 0.45;
      } else if (role === PartRole.Win) {
        emissive = new THREE.Color(0x10b981);
        emissiveIntensity = 0.55;
      } else if (role === PartRole.Checkpoint) {
        emissive = new THREE.Color(0xf59e0b);
        emissiveIntensity = 0.4;
      } else if (role === PartRole.Pad) {
        emissive = new THREE.Color(0x38bdf8);
        emissiveIntensity = 0.4;
      }

      const map = getMapForMat(matCode, maxAniso);

      const mat = new THREE.MeshStandardMaterial({
        color,
        map: map ?? undefined,
        roughness: isGlass ? 0.1 : isNeon ? 0.2 : isMetal ? 0.26 : isRough ? 0.84 : matCode === 1 ? 0.25 : 0.44,
        metalness: isMetal ? 0.84 : isGlass ? 0.08 : 0.04,
        transparent,
        opacity,
        emissive,
        emissiveIntensity,
        depthWrite: !transparent,
      });

      cache.set(key, mat);
      return mat;
    },

    getFaceTexture(maxAniso) {
      if (faceTex) return faceTex;
      const [c, ctx] = makeCanvas(128, 128);
      ctx.fillStyle = '#f5cd30';
      ctx.fillRect(0, 0, 128, 128);
      // Classic Roblox eyes & smile
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.ellipse(42, 48, 7, 11, 0, 0, Math.PI * 2);
      ctx.ellipse(86, 48, 7, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(40, 44, 2.5, 0, Math.PI * 2);
      ctx.arc(84, 44, 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(64, 62, 26, 0.22 * Math.PI, 0.78 * Math.PI);
      ctx.stroke();

      faceTex = new THREE.CanvasTexture(c);
      faceTex.colorSpace = THREE.SRGBColorSpace;
      faceTex.anisotropy = maxAniso;
      textures.push(faceTex);
      return faceTex;
    },

    getContactShadowTexture() {
      if (shadowTex) return shadowTex;
      const [c, ctx] = makeCanvas(128, 128);
      const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
      grad.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
      grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.22)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 128);
      shadowTex = new THREE.CanvasTexture(c);
      shadowTex.colorSpace = THREE.SRGBColorSpace;
      textures.push(shadowTex);
      return shadowTex;
    },

    dispose() {
      for (const m of cache.values()) m.dispose();
      cache.clear();
      for (const t of textures) t.dispose();
    },
  };
}
