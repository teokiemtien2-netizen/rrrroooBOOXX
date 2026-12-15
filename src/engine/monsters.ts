import * as THREE from 'three';
import { ETERNAL_BIOMES, REGIONAL_MONSTER_ARCHETYPES } from '../data/rpgData';
import { CompactPart, GameSceneData } from '../types/roblox';
import { createMonsterRig, MonsterRig, MonsterSpecies } from './monsterRigs';
import { OMEGA_WORLD_ID } from './openWorld';
import { WorldPhysics } from './physics';
import { VfxManager } from './vfx';

export type MonsterAiState =
  | 'patrol'
  | 'chase'
  | 'telegraph'
  | 'attack'
  | 'stagger'
  | 'dead';

export interface ActiveMonster {
  id: number;
  name: string;
  species: MonsterSpecies;
  level: number;
  isBoss: boolean;
  phase: 1 | 2;
  state: MonsterAiState;
  stateTimer: number;
  hp: number;
  maxHp: number;
  atk: number;
  rig: MonsterRig;
  hpSprite: THREE.Sprite;
  hpCanvas: HTMLCanvasElement;
  hpCtx: CanvasRenderingContext2D;
  hpTex: THREE.CanvasTexture;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  homePos: THREE.Vector3;
  patrolTarget: THREE.Vector3;
  patrolTimer: number;
  attackCooldown: number;
  swingTimer: number;
  hitFlash: number;
  deadTimer: number;
  scale: number;
  burnTimer: number;
  freezeTimer: number;
  bleedTimer: number;
  pendingAoePos: THREE.Vector3;
  pendingAoeRadius: number;
  pendingAoeIsRanged: boolean;
}

export interface BossHudInfo {
  name: string;
  species: MonsterSpecies;
  level: number;
  hp: number;
  maxHp: number;
  phase: 1 | 2;
  state: MonsterAiState;
}

const _dir = new THREE.Vector3();

function drawHealthBillboard(
  ctx: CanvasRenderingContext2D,
  name: string,
  level: number,
  hp: number,
  maxHp: number,
  isBoss: boolean,
  phase: 1 | 2
) {
  ctx.clearRect(0, 0, 256, 64);

  ctx.fillStyle = isBoss
    ? phase === 2
      ? 'rgba(127, 29, 29, 0.92)'
      : 'rgba(69, 10, 10, 0.85)'
    : 'rgba(11, 14, 20, 0.8)';
  ctx.beginPath();
  ctx.roundRect(10, 6, 236, 50, 10);
  ctx.fill();

  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = isBoss ? '#fde047' : '#f8fafc';
  const label = isBoss ? `★ Lv.${level} ${name}` : `Lv.${level} ${name}`;
  ctx.fillText(label.slice(0, 24), 128, 27);

  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(24, 36, 208, 11);

  const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
  ctx.fillStyle = isBoss
    ? phase === 2
      ? '#ef4444'
      : '#f97316'
    : ratio > 0.5
    ? '#22c55e'
    : ratio > 0.25
    ? '#f59e0b'
    : '#ef4444';
  ctx.fillRect(24, 36, Math.round(208 * ratio), 11);
}

interface MonsterBlueprint {
  name: string;
  species: MonsterSpecies;
  scale: number;
  hp: number;
  atk: number;
  level: number;
  isBoss: boolean;
}

const MONSTER_PACKS: MonsterBlueprint[] = [
  { name: 'Rồng Lửa Kaiju', species: 'dragon', scale: 3.6, hp: 560, atk: 24, level: 8, isBoss: true },
  { name: 'Titan Đá Khổng Lồ', species: 'golem', scale: 3.4, hp: 510, atk: 22, level: 7, isBoss: true },
  { name: 'Nhện Chúa Độc', species: 'spider', scale: 2.3, hp: 230, atk: 15, level: 4, isBoss: false },
  { name: 'Chúa Quỷ Địa Ngục', species: 'demon', scale: 3.0, hp: 460, atk: 21, level: 6, isBoss: true },
  { name: 'Cỗ Máy Hủy Diệt', species: 'mech', scale: 3.2, hp: 490, atk: 22, level: 7, isBoss: true },
  { name: 'Sói Bóng Đêm', species: 'wolf', scale: 1.55, hp: 140, atk: 12, level: 2, isBoss: false },
  { name: 'Vua Slime Đột Biến', species: 'slime', scale: 2.0, hp: 170, atk: 11, level: 3, isBoss: false },
  { name: 'Zombie Đột Biến', species: 'zombie', scale: 1.45, hp: 130, atk: 11, level: 2, isBoss: false },
];

function speciesFromName(rawName: string, kind: number, isOmegaWorld: boolean): MonsterBlueprint {
  if (isOmegaWorld) {
    // Exact match against Biome World Bosses & Regional Monster Archetypes
    for (const b of ETERNAL_BIOMES) {
      if (b.bossName === rawName) {
        return {
          name: b.bossName,
          species: b.bossSpecies,
          scale: 3.5,
          hp: 460 + b.bossLevel * 28,
          atk: 18 + Math.round(b.bossLevel * 0.65),
          level: b.bossLevel,
          isBoss: true,
        };
      }
      const arch = REGIONAL_MONSTER_ARCHETYPES[b.id].find((a) => a.name === rawName);
      if (arch) {
        return {
          name: arch.name,
          species: arch.species,
          scale: arch.scale,
          hp: arch.hp,
          atk: arch.atk,
          level: b.recommendedLevel,
          isBoss: arch.isBoss,
        };
      }
    }
  }

  const low = rawName.toLowerCase();
  if (/dragon|rồng|wyvern|wyrm|ignis/.test(low)) return { name: rawName, species: 'dragon', scale: 3.5, hp: 540, atk: 24, level: 8, isBoss: true };
  if (/golem|titan|stone|rock|giant|khổng lồ|aegis/.test(low)) return { name: rawName, species: 'golem', scale: 3.3, hp: 480, atk: 22, level: 7, isBoss: true };
  if (/spider|arachnid|nhện|bug/.test(low)) return { name: rawName, species: 'spider', scale: 2.1, hp: 195, atk: 15, level: 4, isBoss: false };
  if (/mech|robot|cyber|tank|turret|chiến giáp|chiến cơ/.test(low)) return { name: rawName, species: 'mech', scale: 2.9, hp: 390, atk: 20, level: 6, isBoss: true };
  if (/wolf|dog|beast|hound|sói/.test(low)) return { name: rawName, species: 'wolf', scale: 1.55, hp: 140, atk: 12, level: 2, isBoss: false };
  if (/slime|blob|ooze|leviathan/.test(low)) return { name: rawName, species: 'slime', scale: 2.0, hp: 165, atk: 11, level: 3, isBoss: false };
  if (kind === 2 || /boss|demon|king|lord|devil|monster|malakor/.test(low)) {
    return { name: rawName, species: 'demon', scale: 3.1, hp: 440, atk: 21, level: 6, isBoss: true };
  }
  if (kind === 1 || /zombie|ghoul|mutant|infected|skeleton|xác/.test(low)) {
    return { name: rawName, species: 'zombie', scale: 1.45, hp: 130, atk: 11, level: 2, isBoss: false };
  }
  const fallbackSpecies: MonsterSpecies[] = ['wolf', 'spider', 'zombie', 'slime', 'golem'];
  const sp = fallbackSpecies[rawName.length % fallbackSpecies.length];
  return {
    name: rawName,
    species: sp,
    scale: sp === 'golem' ? 2.6 : sp === 'spider' ? 1.9 : 1.5,
    hp: sp === 'golem' ? 320 : 145,
    atk: sp === 'golem' ? 17 : 12,
    level: sp === 'golem' ? 5 : 2,
    isBoss: sp === 'golem',
  };
}

export function createMonsterManager(
  scene: THREE.Scene,
  game: GameSceneData,
  activeParts: CompactPart[],
  spawnPoint: [number, number, number],
  castShadows: boolean,
  vfx?: VfxManager
) {
  const monsters: ActiveMonster[] = [];
  let nextId = 1;
  const isOmegaWorld = game.id === OMEGA_WORLD_ID;

  const spawnOne = (x: number, y: number, z: number, bp: MonsterBlueprint) => {
    const idx = nextId++;
    const rig = createMonsterRig(bp.species, castShadows);
    rig.root.scale.setScalar(bp.scale);
    rig.root.position.set(x, y, z);
    scene.add(rig.root);

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    drawHealthBillboard(ctx, bp.name, bp.level, bp.hp, bp.hp, bp.isBoss, 1);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const spMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(spMat);
    sprite.position.set(0, rig.height + 0.9, 0);
    sprite.scale.set(
      Math.max(4.5, 5.2 / Math.sqrt(bp.scale) + 1.8),
      Math.max(1.1, 1.35 / Math.sqrt(bp.scale) + 0.4),
      1
    );
    rig.root.add(sprite);

    const homePos = new THREE.Vector3(x, y, z);
    monsters.push({
      id: idx,
      name: bp.name,
      species: bp.species,
      level: bp.level,
      isBoss: bp.isBoss,
      phase: 1,
      state: 'patrol',
      stateTimer: 0,
      hp: bp.hp,
      maxHp: bp.hp,
      atk: bp.atk,
      rig,
      hpSprite: sprite,
      hpCanvas: canvas,
      hpCtx: ctx,
      hpTex: tex,
      pos: new THREE.Vector3(x, y, z),
      vel: new THREE.Vector3(0, 0, 0),
      homePos,
      patrolTarget: homePos.clone(),
      patrolTimer: Math.random() * 2,
      attackCooldown: 0.8 + Math.random() * 0.7,
      swingTimer: 0,
      hitFlash: 0,
      deadTimer: 0,
      scale: bp.scale,
      burnTimer: 0,
      freezeTimer: 0,
      bleedTimer: 0,
      pendingAoePos: new THREE.Vector3(),
      pendingAoeRadius: 10,
      pendingAoeIsRanged: false,
    });
  };

  // 1. Place extracted NPCs/Monsters (in Omega World spawn all 40 regional monsters & 10 World Bosses!)
  const spawnV = new THREE.Vector3(spawnPoint[0], spawnPoint[1], spawnPoint[2]);
  const extracted = isOmegaWorld
    ? game.npcs ?? []
    : (game.npcs ?? [])
        .filter((n) => Math.hypot(n[0] - spawnV.x, n[2] - spawnV.z) < 420 && Math.abs(n[1] - spawnV.y) < 180)
        .slice(0, 8);

  for (const n of extracted) {
    spawnOne(n[0], n[1], n[2], speciesFromName(n[3], n[7], isOmegaWorld));
  }

  // 2. Spawn diverse Giant Kaiju Bosses & Monster Pack on standard .rbxl maps
  const spawnWaveAroundPlayer = (center: THREE.Vector3, count = 7) => {
    const candidates = activeParts.filter((p) => {
      const topY = p[1] + p[4] * 0.5;
      const dist = Math.hypot(p[0] - center.x, p[2] - center.z);
      return p[3] >= 8 && p[5] >= 8 && p[4] <= 25 && dist < 160 && Math.abs(topY - center.y) < 40;
    });

    const hasBossAlready = monsters.some((m) => m.isBoss && m.deadTimer <= 0 && m.pos.distanceTo(center) < 140);
    for (let i = 0; i < count; i++) {
      let bp: MonsterBlueprint;
      if (!hasBossAlready && i === 0) {
        bp = MONSTER_PACKS[Math.floor(Math.random() * 2)];
      } else {
        bp = MONSTER_PACKS[(i + Math.floor(Math.random() * MONSTER_PACKS.length)) % MONSTER_PACKS.length];
      }

      const ringR = bp.isBoss ? 34 + (i % 3) * 14 : 18 + (i % 3) * 10;
      let sx = center.x + Math.cos((i / count) * Math.PI * 2) * ringR;
      let sy = center.y + 1.5;
      let sz = center.z + Math.sin((i / count) * Math.PI * 2) * ringR;

      if (candidates.length > 0) {
        const plat = candidates[(i * 5 + Math.floor(Math.random() * candidates.length)) % candidates.length];
        const rx = (Math.random() - 0.5) * Math.max(0, plat[3] - 8);
        const rz = (Math.random() - 0.5) * Math.max(0, plat[5] - 8);
        sx = plat[0] + rx;
        sy = plat[1] + plat[4] * 0.5 + 1.5;
        sz = plat[2] + rz;
        if (Math.hypot(sx - center.x, sz - center.z) < 12) {
          sx += 18;
        }
      }
      spawnOne(sx, sy, sz, bp);
    }
  };

  if (!isOmegaWorld && monsters.length < 7) {
    spawnWaveAroundPlayer(spawnV, 7 - monsters.length);
  }

  const refreshHpBar = (m: ActiveMonster) => {
    drawHealthBillboard(m.hpCtx, m.name, m.level, m.hp, m.maxHp, m.isBoss, m.phase);
    m.hpTex.needsUpdate = true;
  };

  const applyStatus = (m: ActiveMonster, status?: 'burn' | 'freeze' | 'stun' | 'bleed') => {
    if (!status || m.deadTimer > 0) return;
    if (status === 'burn') m.burnTimer = 4.0;
    else if (status === 'freeze') m.freezeTimer = 3.2;
    else if (status === 'bleed') m.bleedTimer = 4.5;
    else if (status === 'stun') {
      m.state = 'stagger';
      m.stateTimer = m.isBoss ? 0.8 : 1.5;
    }
  };

  const damageMonster = (
    m: ActiveMonster,
    amount: number,
    knockDir: THREE.Vector3,
    status?: 'burn' | 'freeze' | 'stun' | 'bleed',
    isHeavyStagger = false
  ): boolean => {
    if (m.deadTimer > 0) return false;
    m.hp = Math.max(0, m.hp - amount);
    m.hitFlash = 0.22;
    const kb = m.isBoss ? 6 : 22;
    m.vel.x += knockDir.x * kb;
    m.vel.z += knockDir.z * kb;
    m.vel.y = Math.max(m.vel.y, m.isBoss ? 5 : 12);
    applyStatus(m, status);
    if (isHeavyStagger) {
      m.state = 'stagger';
      m.stateTimer = m.isBoss ? 0.9 : 1.4;
    }

    // Phase 2 Enrage check for Bosses
    if (m.isBoss && m.phase === 1 && m.hp > 0 && m.hp <= m.maxHp * 0.5) {
      m.phase = 2;
      vfx?.spawnShockwave(m.pos, 18, 0xef4444, 0.6);
      vfx?.spawnBurst(m.pos.clone().add(new THREE.Vector3(0, 4, 0)), 0xf97316, 16, 22, 1.4);
    }

    refreshHpBar(m);
    if (m.hp <= 0) {
      m.state = 'dead';
      m.deadTimer = m.isBoss ? 14.0 : 8.5;
      m.rig.root.visible = false;
      vfx?.spawnBurst(m.pos.clone().add(new THREE.Vector3(0, 2.5 * m.scale * 0.5, 0)), m.isBoss ? 0xfbbf24 : 0xef4444, m.isBoss ? 22 : 12, 24, m.isBoss ? 1.5 : 1.0);
      return true;
    }
    return false;
  };

  const getNearestBoss = (playerPos: THREE.Vector3): BossHudInfo | null => {
    let best: ActiveMonster | null = null;
    let bestDist = 115;
    for (const m of monsters) {
      if (!m.isBoss || m.deadTimer > 0) continue;
      const d = m.pos.distanceTo(playerPos);
      if (d < bestDist) {
        bestDist = d;
        best = m;
      }
    }
    return best
      ? {
          name: best.name,
          species: best.species,
          level: best.level,
          hp: best.hp,
          maxHp: best.maxHp,
          phase: best.phase,
          state: best.state,
        }
      : null;
  };

  let dotAccum = 0;

  const update = (
    dt: number,
    playerPos: THREE.Vector3,
    floorY: number,
    physics: WorldPhysics,
    onHitPlayer: (dmg: number, dir: THREE.Vector3, isBossAoE?: boolean) => void
  ) => {
    dotAccum += dt;
    const applyDotTick = dotAccum >= 0.65;
    if (applyDotTick) dotAccum = 0;

    for (let i = 0; i < monsters.length; i++) {
      const m = monsters[i];
      if (m.deadTimer > 0) {
        m.deadTimer -= dt;
        if (m.deadTimer <= 0) {
          m.hp = m.maxHp;
          m.phase = 1;
          m.state = 'patrol';
          m.burnTimer = 0;
          m.freezeTimer = 0;
          m.bleedTimer = 0;
          m.pos.copy(m.homePos);
          m.vel.set(0, 0, 0);
          m.rig.root.visible = true;
          refreshHpBar(m);
        }
        continue;
      }

      // Skip distant off-region AI simulation on huge Omega continent for stable 60+ FPS!
      const distToPlayer = Math.hypot(playerPos.x - m.pos.x, playerPos.z - m.pos.z);
      if (isOmegaWorld && distToPlayer > 220) {
        m.rig.root.visible = false;
        continue;
      }
      m.rig.root.visible = true;

      // Status Effects DoT
      if (m.burnTimer > 0) m.burnTimer -= dt;
      if (m.freezeTimer > 0) m.freezeTimer -= dt;
      if (m.bleedTimer > 0) m.bleedTimer -= dt;
      if (applyDotTick && (m.burnTimer > 0 || m.bleedTimer > 0)) {
        const dot = (m.burnTimer > 0 ? 7 : 0) + (m.bleedTimer > 0 ? 6 : 0);
        m.hp = Math.max(1, m.hp - dot);
        refreshHpBar(m);
      }

      if (m.attackCooldown > 0) m.attackCooldown -= dt;
      if (m.swingTimer > 0) m.swingTimer = Math.max(0, m.swingTimer - dt);

      if (m.hitFlash > 0) {
        m.hitFlash -= dt;
        const pulse = 1 + Math.sin(m.hitFlash * 42) * 0.08;
        m.rig.root.scale.set(m.scale * pulse, m.scale, m.scale * pulse);
      } else {
        m.rig.root.scale.setScalar(m.scale);
      }

      const dyToPlayer = Math.abs(playerPos.y - m.pos.y);
      const aggroRadius = m.isBoss ? 78 : 54;
      const chasing = distToPlayer < aggroRadius && dyToPlayer < 36;
      const slowFactor = m.freezeTimer > 0 ? 0.5 : m.phase === 2 ? 1.24 : 1.0;

      // FSM State Handling
      if (m.state === 'stagger') {
        m.stateTimer -= dt;
        m.vel.x = THREE.MathUtils.damp(m.vel.x, 0, 10, dt);
        m.vel.z = THREE.MathUtils.damp(m.vel.z, 0, 10, dt);
        if (m.stateTimer <= 0) m.state = chasing ? 'chase' : 'patrol';
      } else if (m.state === 'telegraph') {
        m.stateTimer -= dt;
        m.vel.x = THREE.MathUtils.damp(m.vel.x, 0, 14, dt);
        m.vel.z = THREE.MathUtils.damp(m.vel.z, 0, 14, dt);
        // Face player during telegraph
        const nx = playerPos.x - m.pos.x;
        const nz = playerPos.z - m.pos.z;
        m.rig.root.rotation.y = Math.atan2(-nx, -nz);

        if (m.stateTimer <= 0) {
          m.state = 'attack';
          m.swingTimer = 0.36;
          m.attackCooldown = (m.isBoss ? 1.75 : 1.35) / (m.phase === 2 ? 1.3 : 1);
          const hitDist = m.pendingAoeIsRanged
            ? playerPos.distanceTo(m.pendingAoePos)
            : Math.hypot(playerPos.x - m.pos.x, playerPos.z - m.pos.z);

          vfx?.spawnShockwave(
            m.pendingAoeIsRanged ? m.pendingAoePos : m.pos,
            m.pendingAoeRadius,
            m.phase === 2 ? 0xef4444 : 0xf97316,
            0.38
          );
          if (hitDist <= m.pendingAoeRadius && Math.abs(playerPos.y - m.pos.y) < 8 * m.scale) {
            _dir.set(playerPos.x - m.pos.x, 0, playerPos.z - m.pos.z).normalize();
            const dmg = m.isBoss ? Math.round(m.atk * (m.phase === 2 ? 1.35 : 1)) : m.atk;
            onHitPlayer(dmg, _dir, true);
          }
          m.state = 'chase';
        }
      } else {
        // Patrol or Chase
        m.state = chasing ? 'chase' : 'patrol';

        let targetX = m.patrolTarget.x;
        let targetZ = m.patrolTarget.z;
        let moveSpeed =
          (m.species === 'wolf' ? 19.5 : m.species === 'spider' ? 17.5 : m.isBoss ? 13 : 14.5) *
          slowFactor;

        if (chasing) {
          targetX = playerPos.x;
          targetZ = playerPos.z;
        } else {
          moveSpeed = 6.5;
          m.patrolTimer -= dt;
          if (m.patrolTimer <= 0 || Math.hypot(targetX - m.pos.x, targetZ - m.pos.z) < 3) {
            m.patrolTimer = 2.6 + Math.random() * 2.5;
            const ang = Math.random() * Math.PI * 2;
            const rad = 8 + Math.random() * 14;
            m.patrolTarget.set(m.homePos.x + Math.cos(ang) * rad, m.homePos.y, m.homePos.z + Math.sin(ang) * rad);
            targetX = m.patrolTarget.x;
            targetZ = m.patrolTarget.z;
          }
        }

        const stopDist = chasing ? Math.max(3.6, 2.2 * m.scale) : 1.0;
        const dx = targetX - m.pos.x;
        const dz = targetZ - m.pos.z;
        const dist = Math.hypot(dx, dz);

        if (dist > stopDist) {
          const nx = dx / dist;
          const nz = dz / dist;
          m.vel.x = THREE.MathUtils.damp(m.vel.x, nx * moveSpeed, 8, dt);
          m.vel.z = THREE.MathUtils.damp(m.vel.z, nz * moveSpeed, 8, dt);

          const targetYaw = Math.atan2(-nx, -nz);
          let diff = targetYaw - m.rig.root.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          m.rig.root.rotation.y += diff * Math.min(1, dt * 8);
        } else {
          m.vel.x = THREE.MathUtils.damp(m.vel.x, 0, 10, dt);
          m.vel.z = THREE.MathUtils.damp(m.vel.z, 0, 10, dt);
        }

        // Trigger Telegraph Boss Slam / Ranged Strike / Melee Strike
        const attackReach = Math.max(4.8, 2.7 * m.scale);
        if (chasing && m.attackCooldown <= 0) {
          if (m.isBoss && distToPlayer > attackReach + 5 && distToPlayer < 42) {
            // Boss Ranged AoE Meteor / Fireball Telegraph on Player's position
            m.state = 'telegraph';
            m.stateTimer = m.phase === 2 ? 0.65 : 0.85;
            m.pendingAoeIsRanged = true;
            m.pendingAoePos.copy(playerPos);
            m.pendingAoeRadius = 8.5;
            vfx?.spawnTelegraph(m.pendingAoePos, m.pendingAoeRadius, m.stateTimer, 0xf97316);
          } else if (distToPlayer < attackReach && dyToPlayer < 6 * m.scale) {
            if (m.isBoss) {
              // Boss Ground Slam Telegraph
              m.state = 'telegraph';
              m.stateTimer = m.phase === 2 ? 0.55 : 0.72;
              m.pendingAoeIsRanged = false;
              m.pendingAoeRadius = Math.max(8, 3.2 * m.scale);
              vfx?.spawnTelegraph(m.pos, m.pendingAoeRadius, m.stateTimer, 0xef4444);
            } else {
              m.attackCooldown = 1.25;
              m.swingTimer = 0.34;
              _dir.set(playerPos.x - m.pos.x, 0, playerPos.z - m.pos.z).normalize();
              onHitPlayer(m.atk, _dir, false);
            }
          }
        }
      }

      m.vel.y -= 86 * dt;
      m.pos.addScaledVector(m.vel, dt);
      const step = physics.stepPlayer(m.pos, m.vel, dt, () => {});

      if (m.pos.y < floorY + 2) {
        m.pos.copy(m.homePos);
        m.vel.set(0, 0, 0);
      }

      if (chasing && m.state === 'chase' && step.grounded && Math.hypot(m.vel.x, m.vel.z) < 2 && distToPlayer > 8) {
        m.vel.y = 32;
      }

      m.rig.root.position.copy(m.pos);
      m.rig.updateAnimation({
        dt,
        speed: Math.hypot(m.vel.x, m.vel.z),
        grounded: step.grounded,
        chasing: m.state === 'chase' || m.state === 'telegraph',
        swingTimer: m.swingTimer,
        hitFlash: m.hitFlash,
      });
    }
  };

  return {
    monsters,
    spawnWaveAroundPlayer,
    damageMonster,
    applyStatus,
    getNearestBoss,
    update,
    dispose() {
      for (const m of monsters) {
        scene.remove(m.rig.root);
        m.rig.dispose();
        (m.hpSprite.material as THREE.Material).dispose();
        m.hpTex.dispose();
      }
    },
  };
}
