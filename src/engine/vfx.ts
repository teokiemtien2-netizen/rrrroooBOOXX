import * as THREE from 'three';

interface BurstParticle {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  baseScale: number;
  gravity: number;
}

interface ExpandingRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  startR: number;
  endR: number;
}

interface SlashTrail {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  spinDir: number;
}

interface TelegraphZone {
  outer: THREE.Mesh;
  fill: THREE.Mesh;
  outerMat: THREE.MeshBasicMaterial;
  fillMat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

export interface VfxManager {
  spawnBurst: (pos: THREE.Vector3, color: number, count?: number, speed?: number, size?: number, gravity?: number) => void;
  spawnShockwave: (pos: THREE.Vector3, endRadius: number, color: number, duration?: number) => void;
  spawnSlashArc: (pos: THREE.Vector3, yaw: number, radius: number, color: number, spinDir?: number) => void;
  spawnTelegraph: (pos: THREE.Vector3, radius: number, duration: number, color?: number) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

const MAX_PARTICLES = 90;
const MAX_RINGS = 18;
const MAX_SLASHES = 14;

export function createVfxManager(scene: THREE.Scene): VfxManager {
  const particleGeo = new THREE.OctahedronGeometry(0.28, 0);
  const ringGeo = new THREE.RingGeometry(0.82, 1.0, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const fillDiscGeo = new THREE.CircleGeometry(1.0, 28);
  fillDiscGeo.rotateX(-Math.PI / 2);
  const slashGeo = new THREE.RingGeometry(0.58, 1.0, 24, 1, -Math.PI * 0.42, Math.PI * 0.84);
  slashGeo.rotateX(-Math.PI / 2);

  const particles: BurstParticle[] = [];
  const rings: ExpandingRing[] = [];
  const slashes: SlashTrail[] = [];
  const telegraphs: TelegraphZone[] = [];

  const group = new THREE.Group();
  scene.add(group);

  const spawnBurst = (
    pos: THREE.Vector3,
    color: number,
    count = 10,
    speed = 18,
    size = 1.0,
    gravity = 32
  ) => {
    const allowed = Math.min(count, Math.max(0, MAX_PARTICLES - particles.length));
    for (let i = 0; i < allowed; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(particleGeo, mat);
      mesh.position.copy(pos);
      const ang = Math.random() * Math.PI * 2;
      const elev = 0.25 + Math.random() * 0.85;
      const spd = speed * (0.45 + Math.random() * 0.75);
      const vel = new THREE.Vector3(Math.cos(ang) * spd, elev * spd * 0.65, Math.sin(ang) * spd);
      const s = size * (0.65 + Math.random() * 0.8);
      mesh.scale.setScalar(s);
      group.add(mesh);
      particles.push({
        mesh,
        mat,
        vel,
        life: 0.36 + Math.random() * 0.28,
        maxLife: 0.55,
        baseScale: s,
        gravity,
      });
    }
  };

  const spawnShockwave = (pos: THREE.Vector3, endRadius: number, color: number, duration = 0.42) => {
    if (rings.length >= MAX_RINGS) {
      const old = rings.shift()!;
      group.remove(old.mesh);
      old.mat.dispose();
    }
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(ringGeo, mat);
    mesh.position.set(pos.x, pos.y + 0.15, pos.z);
    mesh.scale.setScalar(0.6);
    group.add(mesh);
    rings.push({ mesh, mat, life: duration, maxLife: duration, startR: 0.6, endR: endRadius });
  };

  const spawnSlashArc = (
    pos: THREE.Vector3,
    yaw: number,
    radius: number,
    color: number,
    spinDir = 1
  ) => {
    if (slashes.length >= MAX_SLASHES) {
      const old = slashes.shift()!;
      group.remove(old.mesh);
      old.mat.dispose();
    }
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(slashGeo, mat);
    mesh.position.set(pos.x, pos.y + 2.6, pos.z);
    mesh.rotation.y = yaw + Math.PI * 0.5;
    mesh.rotation.z = (Math.random() - 0.5) * 0.35;
    mesh.scale.setScalar(radius);
    group.add(mesh);
    slashes.push({ mesh, mat, life: 0.22, maxLife: 0.22, spinDir });
  };

  const spawnTelegraph = (pos: THREE.Vector3, radius: number, duration: number, color = 0xef4444) => {
    const outerMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const fillMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const outer = new THREE.Mesh(ringGeo, outerMat);
    outer.position.set(pos.x, pos.y + 0.12, pos.z);
    outer.scale.setScalar(radius);
    const fill = new THREE.Mesh(fillDiscGeo, fillMat);
    fill.position.set(pos.x, pos.y + 0.1, pos.z);
    fill.scale.setScalar(0.1);
    group.add(outer, fill);
    telegraphs.push({ outer, fill, outerMat, fillMat, life: duration, maxLife: duration });
  };

  const update = (dt: number) => {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        group.remove(p.mesh);
        p.mat.dispose();
        particles.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 7;
      p.mesh.rotation.y += dt * 6;
      const ratio = Math.max(0, p.life / p.maxLife);
      p.mat.opacity = ratio;
      p.mesh.scale.setScalar(p.baseScale * ratio);
    }

    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        group.remove(r.mesh);
        r.mat.dispose();
        rings.splice(i, 1);
        continue;
      }
      const t = 1 - r.life / r.maxLife;
      const eased = 1 - Math.pow(1 - t, 3);
      r.mesh.scale.setScalar(r.startR + (r.endR - r.startR) * eased);
      r.mat.opacity = (1 - t) * 0.88;
    }

    for (let i = slashes.length - 1; i >= 0; i--) {
      const s = slashes[i];
      s.life -= dt;
      if (s.life <= 0) {
        group.remove(s.mesh);
        s.mat.dispose();
        slashes.splice(i, 1);
        continue;
      }
      const t = 1 - s.life / s.maxLife;
      s.mesh.rotation.y += dt * 7.5 * s.spinDir;
      s.mat.opacity = (1 - t) * 0.92;
    }

    for (let i = telegraphs.length - 1; i >= 0; i--) {
      const tg = telegraphs[i];
      tg.life -= dt;
      if (tg.life <= 0) {
        group.remove(tg.outer, tg.fill);
        tg.outerMat.dispose();
        tg.fillMat.dispose();
        telegraphs.splice(i, 1);
        continue;
      }
      const progress = 1 - tg.life / tg.maxLife;
      const targetR = tg.outer.scale.x;
      tg.fill.scale.setScalar(Math.max(0.1, targetR * progress));
      tg.fillMat.opacity = 0.14 + progress * 0.32;
    }
  };

  return {
    spawnBurst,
    spawnShockwave,
    spawnSlashArc,
    spawnTelegraph,
    update,
    dispose() {
      particles.forEach((p) => p.mat.dispose());
      rings.forEach((r) => r.mat.dispose());
      slashes.forEach((s) => s.mat.dispose());
      telegraphs.forEach((t) => {
        t.outerMat.dispose();
        t.fillMat.dispose();
      });
      particleGeo.dispose();
      ringGeo.dispose();
      fillDiscGeo.dispose();
      slashGeo.dispose();
      scene.remove(group);
    },
  };
}
