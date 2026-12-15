import * as THREE from 'three';

export type MonsterSpecies =
  | 'dragon'
  | 'golem'
  | 'spider'
  | 'demon'
  | 'mech'
  | 'wolf'
  | 'slime'
  | 'zombie';

export interface MonsterRig {
  root: THREE.Group;
  height: number;
  updateAnimation: (params: {
    dt: number;
    speed: number;
    grounded: boolean;
    chasing: boolean;
    swingTimer: number;
    hitFlash: number;
  }) => void;
  dispose: () => void;
}

const D = Math.PI / 180;

function makeExtrude(pts: [number, number][], depth: number, bevel = 0.04): THREE.BufferGeometry {
  const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 2,
  });
  g.center();
  return g;
}

export function createMonsterRig(species: MonsterSpecies, castShadows = true): MonsterRig {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const regGeo = <T extends THREE.BufferGeometry>(g: T): T => { geos.push(g); return g; };
  const regMat = <T extends THREE.Material>(m: T): T => { mats.push(m); return m; };

  const mkMat = (color: number, rough = 0.5, metal = 0.15, emissive = 0, emissiveIntensity = 0, opacity = 1, clearcoat = 0) =>
    regMat(
      clearcoat > 0
        ? new THREE.MeshPhysicalMaterial({
            color,
            roughness: rough,
            metalness: metal,
            emissive,
            emissiveIntensity,
            transparent: opacity < 1,
            opacity,
            clearcoat,
            clearcoatRoughness: 0.2,
          })
        : new THREE.MeshStandardMaterial({
            color,
            roughness: rough,
            metalness: metal,
            emissive,
            emissiveIntensity,
            transparent: opacity < 1,
            opacity,
          })
    );

  const root = new THREE.Group();
  const body = new THREE.Group();
  // Face -Z world forward by rotating local +Z 180deg
  body.rotation.y = Math.PI;
  root.add(body);

  const addPart = (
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

  let phase = Math.random() * 10;
  let height = 5.5;
  let animateFn: (dt: number, t: number, speed: number, chasing: boolean, swing: number) => void = () => {};

  if (species === 'dragon') {
    height = 7.6;
    const scaleMat = mkMat(0x7f1d1d, 0.38, 0.28, 0, 0, 1, 0.45);
    const bellyMat = mkMat(0xd97706, 0.52, 0.14);
    const hornMat = mkMat(0x18181b, 0.28, 0.55, 0, 0, 1, 0.4);
    const fireMat = mkMat(0xf97316, 0.18, 0.1, 0xea580c, 1.9);
    const wingMemMat = mkMat(0x991b1b, 0.48, 0.08, 0x7f1d1d, 0.4);

    const torso = new THREE.Group();
    torso.position.set(0, 3.1, 0);
    body.add(torso);
    // Sculpted dragon chest + plated belly + dorsal ridge spikes
    addPart(torso, regGeo(new THREE.CapsuleGeometry(1.15, 1.25, 8, 16)), scaleMat, 0, 0.1, 0, 18);
    for (let p = 0; p < 4; p++) {
      addPart(torso, regGeo(new THREE.CylinderGeometry(0.75 - p * 0.08, 0.85 - p * 0.08, 0.45, 10)), bellyMat, 0, -0.5 + p * 0.45, 0.9 - p * 0.08, 18);
      addPart(torso, regGeo(new THREE.ConeGeometry(0.18, 0.65, 5)), fireMat, 0, -0.3 + p * 0.5, -1.05 + p * 0.05, -62);
    }
    const heartCore = addPart(torso, regGeo(new THREE.OctahedronGeometry(0.45, 0)), fireMat, 0, 0.35, 1.12);

    // Tapered S-Curved Neck + Sculpted Dragon Skull + Articulated Jaw + Curved Horns
    const neck = new THREE.Group();
    neck.position.set(0, 1.2, 0.6);
    torso.add(neck);
    addPart(neck, regGeo(new THREE.CylinderGeometry(0.5, 0.72, 1.9, 12)), scaleMat, 0, 0.8, 0.25, 20);
    const head = new THREE.Group();
    head.position.set(0, 1.7, 0.55);
    neck.add(head);

    const skullGeo = regGeo(makeExtrude([[0, -0.4], [0.75, -0.35], [0.65, 0.35], [0.42, 0.65], [-0.42, 0.65], [-0.65, 0.35], [-0.75, -0.35]], 1.45, 0.08));
    addPart(head, skullGeo, scaleMat, 0, 0.25, 0.4);
    addPart(head, regGeo(new THREE.CylinderGeometry(0.38, 0.58, 1.35, 10)), scaleMat, 0, 0.08, 1.35, 90);

    const jaw = new THREE.Group();
    jaw.position.set(0, -0.32, 0.45);
    head.add(jaw);
    addPart(jaw, regGeo(new THREE.CylinderGeometry(0.28, 0.45, 1.55, 8)), bellyMat, 0, -0.04, 0.72, 90);
    for (const sx of [-1, 1]) {
      const hornCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.45, 0.55, -0.1),
        new THREE.Vector3(sx * 0.85, 1.15, -0.65),
        new THREE.Vector3(sx * 0.72, 1.75, -1.25),
      ]);
      addPart(head, regGeo(new THREE.TubeGeometry(hornCurve, 10, 0.16, 7, false)), hornMat, 0, 0, 0);
      addPart(head, regGeo(new THREE.SphereGeometry(0.14, 8, 8)), fireMat, sx * 0.46, 0.32, 1.05);
      addPart(head, regGeo(new THREE.ConeGeometry(0.08, 0.35, 5)), mkMat(0xf8fafc, 0.25), sx * 0.34, -0.25, 1.82, 180);
    }

    // Sculpted Bat-Dragon Wings using ExtrudeGeometry membrane & bone spars
    const wingL = new THREE.Group();
    wingL.position.set(-0.95, 0.9, -0.55);
    torso.add(wingL);
    const wingR = new THREE.Group();
    wingR.position.set(0.95, 0.9, -0.55);
    torso.add(wingR);
    const wingBladeGeo = regGeo(makeExtrude([[0, 0], [1.8, 1.15], [3.5, 1.55], [3.2, -0.2], [2.1, -0.9], [1.1, -0.55], [0, -0.9]], 0.08, 0.02));
    for (const [wg, dir] of [[wingL, -1], [wingR, 1]] as [THREE.Group, number][]) {
      addPart(wg, regGeo(new THREE.CylinderGeometry(0.11, 0.17, 3.6, 8)), hornMat, dir * 1.65, 0.88, -0.2, 0, -dir * 16, dir * -64);
      const mem = addPart(wg, wingBladeGeo, wingMemMat, dir * 1.75, 0.15, -0.35, 0, -dir * 18);
      mem.scale.x = dir;
      addPart(wg, regGeo(new THREE.ConeGeometry(0.2, 0.85, 6)), fireMat, dir * 3.35, 1.68, -0.65, 0, 0, -dir * 26);
    }

    // 3-Segment Tapered Whip Tail
    const tail1 = new THREE.Group();
    tail1.position.set(0, -0.85, -0.85);
    torso.add(tail1);
    addPart(tail1, regGeo(new THREE.CylinderGeometry(0.38, 0.56, 1.9, 10)), scaleMat, 0, -0.1, -0.85, 76);
    const tail2 = new THREE.Group();
    tail2.position.set(0, -0.3, -1.65);
    tail1.add(tail2);
    addPart(tail2, regGeo(new THREE.CylinderGeometry(0.16, 0.36, 2.0, 10)), scaleMat, 0, 0, -0.9, 84);
    addPart(tail2, regGeo(new THREE.ConeGeometry(0.36, 1.25, 5)), fireMat, 0, 0.08, -2.1, -90);

    // Muscular Clawed Arms & Digitigrade Legs
    const armL = new THREE.Group(); armL.position.set(-1.3, 0.65, 0.45); torso.add(armL);
    const armR = new THREE.Group(); armR.position.set(1.3, 0.65, 0.45); torso.add(armR);
    for (const am of [armL, armR]) {
      addPart(am, regGeo(new THREE.CapsuleGeometry(0.34, 1.25, 6, 10)), scaleMat, 0, -0.75, 0.25, -26);
      for (const cx of [-0.16, 0, 0.16]) {
        addPart(am, regGeo(new THREE.ConeGeometry(0.07, 0.42, 5)), hornMat, cx, -1.6, 0.62, 130);
      }
    }

    const legL = new THREE.Group(); legL.position.set(-0.85, 2.0, 0); body.add(legL);
    const legR = new THREE.Group(); legR.position.set(0.85, 2.0, 0); body.add(legR);
    for (const lg of [legL, legR]) {
      addPart(lg, regGeo(new THREE.CapsuleGeometry(0.46, 1.25, 6, 12)), scaleMat, 0, -0.95, 0);
      addPart(lg, regGeo(new THREE.CylinderGeometry(0.5, 0.62, 0.42, 8)), hornMat, 0, -1.8, 0.22);
    }

    animateFn = (dt, t, speed, chasing, swing) => {
      phase += dt * (speed > 1 ? 8 : 3.2);
      heartCore.rotation.y += dt * 2.5;
      const flap = Math.sin(t * (chasing ? 7.5 : 3.5)) * (chasing ? 0.55 : 0.24);
      wingL.rotation.y = 0.25 + flap;
      wingR.rotation.y = -0.25 - flap;
      tail1.rotation.y = Math.sin(t * 3.5) * 0.28;
      tail2.rotation.y = Math.sin(t * 3.5 - 0.8) * 0.35;
      jaw.rotation.x = chasing || swing > 0 ? 0.38 + Math.sin(t * 10) * 0.14 : 0.08;
      const walk = speed > 1 ? Math.sin(phase) * 0.55 : 0;
      legL.rotation.x = walk;
      legR.rotation.x = -walk;
      armL.rotation.x = swing > 0 ? -1.4 : -0.4 - walk * 0.4;
      armR.rotation.x = swing > 0 ? -1.4 : -0.4 + walk * 0.4;
      torso.position.y = 3.1 + Math.sin(t * 3) * 0.14;
    };
  } else if (species === 'golem') {
    height = 6.9;
    const stoneMat = mkMat(0x475569, 0.85, 0.08);
    const darkStone = mkMat(0x1e293b, 0.88, 0.12);
    const crystalMat = mkMat(0x38bdf8, 0.15, 0.22, 0x0284c7, 1.7, 1, 0.7);

    const torso = new THREE.Group();
    torso.position.set(0, 2.75, 0);
    body.add(torso);
    addPart(torso, regGeo(new THREE.DodecahedronGeometry(1.9, 1)), stoneMat, 0, 0.65, 0);
    addPart(torso, regGeo(new THREE.CylinderGeometry(1.4, 0.95, 1.8, 7)), darkStone, 0, 0.7, 0);
    const core = addPart(torso, regGeo(new THREE.OctahedronGeometry(0.7, 0)), crystalMat, 0, 0.75, 1.05);
    for (const sx of [-1, 1]) {
      addPart(torso, regGeo(new THREE.DodecahedronGeometry(0.95, 0)), darkStone, sx * 1.65, 1.45, 0);
      addPart(torso, regGeo(new THREE.ConeGeometry(0.38, 1.65, 5)), crystalMat, sx * 1.55, 2.15, -0.1, -12, 0, sx * -24);
      addPart(torso, regGeo(new THREE.ConeGeometry(0.28, 1.2, 5)), crystalMat, sx * 1.15, 2.05, -0.45, -24, 0, sx * -14);
    }

    const head = new THREE.Group();
    head.position.set(0, 2.35, 0.2);
    torso.add(head);
    addPart(head, regGeo(new THREE.DodecahedronGeometry(0.78, 0)), darkStone, 0, 0, 0);
    addPart(head, regGeo(new THREE.CylinderGeometry(0.45, 0.45, 0.2, 8)), crystalMat, 0, 0.08, 0.56, 90);

    const armL = new THREE.Group(); armL.position.set(-2.05, 1.45, 0); torso.add(armL);
    const armR = new THREE.Group(); armR.position.set(2.05, 1.45, 0); torso.add(armR);
    for (const [am, dir] of [[armL, -1], [armR, 1]] as [THREE.Group, number][]) {
      addPart(am, regGeo(new THREE.CapsuleGeometry(0.46, 1.1, 6, 8)), stoneMat, dir * 0.1, -0.65, 0);
      addPart(am, regGeo(new THREE.DodecahedronGeometry(0.92, 0)), darkStone, dir * 0.15, -1.9, 0.15);
      addPart(am, regGeo(new THREE.ConeGeometry(0.25, 0.85, 5)), crystalMat, dir * 0.35, -2.0, 0.78, 70);
    }

    const legL = new THREE.Group(); legL.position.set(-0.92, 2.15, 0); body.add(legL);
    const legR = new THREE.Group(); legR.position.set(0.92, 2.15, 0); body.add(legR);
    for (const lg of [legL, legR]) {
      addPart(lg, regGeo(new THREE.CylinderGeometry(0.55, 0.68, 2.1, 7)), stoneMat, 0, -1.05, 0);
    }

    animateFn = (dt, _t, speed, _ch, swing) => {
      phase += dt * (speed > 1 ? 6 : 2);
      core.rotation.y += dt * 2.2;
      core.rotation.x += dt * 1.4;
      const w = speed > 1 ? Math.sin(phase) * 0.45 : 0;
      legL.rotation.x = w;
      legR.rotation.x = -w;
      if (swing > 0) {
        const p = Math.sin((1 - swing / 0.32) * Math.PI);
        armL.rotation.x = -2.0 + p * 1.9;
        armR.rotation.x = -2.0 + p * 1.9;
      } else {
        armL.rotation.x = -w * 0.7;
        armR.rotation.x = w * 0.7;
      }
      torso.position.y = 2.75 + Math.abs(Math.sin(phase)) * (speed > 1 ? 0.25 : 0.05);
    };
  } else if (species === 'spider') {
    height = 4.3;
    const chitinMat = mkMat(0x18181b, 0.28, 0.35, 0, 0, 1, 0.75);
    const venomMat = mkMat(0x22c55e, 0.2, 0.1, 0x16a34a, 1.6);
    const eyeMat = mkMat(0xef4444, 0.12, 0.1, 0xdc2626, 2.0);

    const thorax = new THREE.Group();
    thorax.position.set(0, 1.95, 0);
    body.add(thorax);
    addPart(thorax, regGeo(new THREE.SphereGeometry(1.08, 16, 12)), chitinMat, 0, 0, 0.4);
    const abd = addPart(thorax, regGeo(new THREE.SphereGeometry(1.62, 18, 14)), chitinMat, 0, 0.58, -1.62);
    abd.scale.set(1.05, 0.92, 1.22);
    addPart(thorax, regGeo(new THREE.SphereGeometry(0.55, 10, 8)), venomMat, 0, 1.58, -1.7);
    addPart(thorax, regGeo(new THREE.SphereGeometry(0.35, 10, 8)), venomMat, -0.7, 1.15, -1.3);
    addPart(thorax, regGeo(new THREE.SphereGeometry(0.35, 10, 8)), venomMat, 0.7, 1.15, -1.3);

    for (const sx of [-1, 1]) {
      addPart(thorax, regGeo(new THREE.SphereGeometry(0.22, 8, 8)), eyeMat, sx * 0.38, 0.25, 1.35);
      addPart(thorax, regGeo(new THREE.SphereGeometry(0.14, 8, 8)), eyeMat, sx * 0.68, 0.35, 1.18);
      addPart(thorax, regGeo(new THREE.SphereGeometry(0.12, 8, 8)), eyeMat, sx * 0.18, 0.52, 1.28);
      addPart(thorax, regGeo(new THREE.ConeGeometry(0.16, 0.8, 6)), venomMat, sx * 0.35, -0.35, 1.45, 155);
    }

    const legs: THREE.Group[] = [];
    for (let i = 0; i < 4; i++) {
      for (const sx of [-1, 1]) {
        const lg = new THREE.Group();
        lg.position.set(sx * 0.85, -0.1, 0.7 - i * 0.55);
        thorax.add(lg);
        addPart(lg, regGeo(new THREE.CapsuleGeometry(0.13, 1.35, 5, 8)), chitinMat, sx * 0.75, 0.55, 0, 0, sx * ((i - 1.5) * 14), sx * -56);
        addPart(lg, regGeo(new THREE.ConeGeometry(0.14, 2.05, 6)), chitinMat, sx * 1.65, -0.35, 0, 0, 0, sx * 166);
        legs.push(lg);
      }
    }

    animateFn = (dt, t, speed, _ch, swing) => {
      phase += dt * (speed > 1 ? 16 : 4);
      for (let i = 0; i < legs.length; i++) {
        const alt = i % 2 === 0 ? 1 : -1;
        legs[i].rotation.y = Math.sin(phase + i * 0.7) * 0.32 * alt;
        legs[i].rotation.z = Math.cos(phase + i * 0.7) * 0.18;
      }
      thorax.position.y = 1.95 + Math.sin(t * 6) * 0.08 + (swing > 0 ? 0.35 : 0);
    };
  } else if (species === 'mech') {
    height = 6.7;
    const hullMat = mkMat(0x1e293b, 0.24, 0.86, 0, 0, 1, 0.65);
    const steelMat = mkMat(0x64748b, 0.22, 0.9, 0, 0, 1, 0.5);
    const neonMat = mkMat(0x22d3ee, 0.15, 0.2, 0x06b6d4, 1.9);
    const redMat = mkMat(0xf43f5e, 0.15, 0.2, 0xe11d48, 1.8);

    const torso = new THREE.Group();
    torso.position.set(0, 2.65, 0);
    body.add(torso);
    addPart(torso, regGeo(new THREE.CylinderGeometry(1.45, 0.95, 2.2, 8)), hullMat, 0, 0.85, 0);
    const reactor = addPart(torso, regGeo(new THREE.TorusGeometry(0.42, 0.11, 8, 18)), neonMat, 0, 1.0, 0.88);
    addPart(torso, regGeo(new THREE.OctahedronGeometry(0.32, 0)), neonMat, 0, 1.0, 0.92);
    for (const sx of [-1, 1]) {
      addPart(torso, regGeo(new THREE.CylinderGeometry(0.55, 0.65, 1.1, 8)), steelMat, sx * 1.5, 2.1, -0.1, 90);
      addPart(torso, regGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.3, 10)), redMat, sx * 1.32, 2.15, 0.45, 90);
      addPart(torso, regGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.3, 10)), redMat, sx * 1.68, 2.15, 0.45, 90);
    }

    const head = new THREE.Group();
    head.position.set(0, 2.35, 0.15);
    torso.add(head);
    addPart(head, regGeo(new THREE.CylinderGeometry(0.62, 0.68, 0.95, 8)), hullMat, 0, 0, 0);
    addPart(head, regGeo(new THREE.BoxGeometry(0.95, 0.24, 0.24)), redMat, 0, 0.08, 0.56);

    const armL = new THREE.Group(); armL.position.set(-1.65, 1.35, 0); torso.add(armL);
    const armR = new THREE.Group(); armR.position.set(1.65, 1.35, 0); torso.add(armR);
    for (const am of [armL, armR]) {
      addPart(am, regGeo(new THREE.CapsuleGeometry(0.36, 1.25, 6, 10)), steelMat, 0, -0.8, 0);
      addPart(am, regGeo(new THREE.CylinderGeometry(0.3, 0.22, 1.35, 12)), neonMat, 0, -1.7, 0.4, 90);
    }

    const legL = new THREE.Group(); legL.position.set(-0.75, 2.3, 0); body.add(legL);
    const legR = new THREE.Group(); legR.position.set(0.75, 2.3, 0); body.add(legR);
    for (const lg of [legL, legR]) {
      addPart(lg, regGeo(new THREE.CapsuleGeometry(0.4, 1.45, 6, 10)), hullMat, 0, -1.1, 0);
      addPart(lg, regGeo(new THREE.CylinderGeometry(0.45, 0.62, 0.45, 8)), steelMat, 0, -2.05, 0.2);
    }

    animateFn = (dt, _t, speed, _ch, swing) => {
      phase += dt * (speed > 1 ? 7 : 2.5);
      reactor.rotation.z += dt * 3;
      const w = speed > 1 ? Math.sin(phase) * 0.48 : 0;
      legL.rotation.x = w;
      legR.rotation.x = -w;
      armL.rotation.x = swing > 0 ? -1.5 : -0.35 - w * 0.6;
      armR.rotation.x = swing > 0 ? -1.5 : -0.35 + w * 0.6;
    };
  } else if (species === 'wolf') {
    height = 3.7;
    const furMat = mkMat(0x1f2937, 0.78, 0.08);
    const spineMat = mkMat(0x7c3aed, 0.3, 0.25, 0x6d28d9, 1.1);
    const eyeMat = mkMat(0xf43f5e, 0.1, 0.1, 0xe11d48, 2.0);

    const torso = new THREE.Group();
    torso.position.set(0, 1.6, 0);
    body.add(torso);
    addPart(torso, regGeo(new THREE.CapsuleGeometry(0.62, 1.65, 8, 12)), furMat, 0, 0, 0, 90);
    addPart(torso, regGeo(new THREE.SphereGeometry(0.78, 12, 10)), furMat, 0, 0.15, 0.65);
    for (let i = 0; i < 5; i++) {
      addPart(torso, regGeo(new THREE.ConeGeometry(0.16, 0.68, 5)), spineMat, 0, 0.8, 0.85 - i * 0.48, -28);
    }

    const head = new THREE.Group();
    head.position.set(0, 0.5, 1.45);
    torso.add(head);
    addPart(head, regGeo(new THREE.SphereGeometry(0.6, 12, 10)), furMat, 0, 0, 0.15);
    addPart(head, regGeo(new THREE.CylinderGeometry(0.24, 0.42, 0.95, 8)), furMat, 0, -0.1, 0.78, 90);
    for (const sx of [-1, 1]) {
      addPart(head, regGeo(new THREE.ConeGeometry(0.18, 0.72, 5)), furMat, sx * 0.36, 0.68, 0.05, -10, 0, sx * -16);
      addPart(head, regGeo(new THREE.SphereGeometry(0.1, 8, 8)), eyeMat, sx * 0.3, 0.16, 0.64);
    }

    const tail = new THREE.Group();
    tail.position.set(0, 0.25, -1.25);
    torso.add(tail);
    addPart(tail, regGeo(new THREE.ConeGeometry(0.26, 1.65, 7)), furMat, 0, 0.25, -0.75, -62);

    const legs: THREE.Group[] = [];
    for (const [lx, lz] of [[-0.55, 0.95], [0.55, 0.95], [-0.55, -0.95], [0.55, -0.95]]) {
      const lg = new THREE.Group();
      lg.position.set(lx, -0.2, lz);
      torso.add(lg);
      addPart(lg, regGeo(new THREE.CapsuleGeometry(0.2, 1.0, 5, 8)), furMat, 0, -0.65, 0);
      legs.push(lg);
    }

    animateFn = (dt, t, speed, chasing, swing) => {
      phase += dt * (speed > 1 ? 13 : 3.5);
      const w = speed > 1 ? Math.sin(phase) * 0.65 : 0;
      legs[0].rotation.x = w;
      legs[1].rotation.x = -w;
      legs[2].rotation.x = -w;
      legs[3].rotation.x = w;
      tail.rotation.y = Math.sin(t * 9) * 0.38;
      head.rotation.x = swing > 0 ? 0.35 : chasing ? -0.12 : 0;
    };
  } else if (species === 'slime') {
    height = 3.9;
    const outerMat = mkMat(0x22c55e, 0.12, 0.05, 0x16a34a, 0.45, 0.72, 0.8);
    const coreMat = mkMat(0xa3e635, 0.18, 0.1, 0x65a30d, 1.6);
    const eyeMat = mkMat(0x09090b, 0.3, 0.1);

    const jelly = new THREE.Group();
    jelly.position.set(0, 1.35, 0);
    body.add(jelly);
    const domeGeo = regGeo(new THREE.SphereGeometry(1.55, 18, 14));
    const dome = addPart(jelly, domeGeo, outerMat, 0, 0, 0);
    dome.scale.set(1.12, 0.9, 1.12);
    const core = addPart(jelly, regGeo(new THREE.OctahedronGeometry(0.75, 0)), coreMat, 0, 0, 0);
    for (const sx of [-1, 1]) {
      addPart(jelly, regGeo(new THREE.SphereGeometry(0.24, 10, 8)), eyeMat, sx * 0.56, 0.25, 1.48);
    }

    animateFn = (dt, t, speed) => {
      phase += dt * (speed > 1 ? 8 : 3.5);
      const bounce = Math.abs(Math.sin(phase));
      jelly.position.y = 1.35 + bounce * (speed > 1 ? 0.95 : 0.22);
      jelly.scale.set(1 + (1 - bounce) * 0.16, 0.85 + bounce * 0.22, 1 + (1 - bounce) * 0.16);
      core.rotation.y += dt * 2.5;
      core.rotation.z = Math.sin(t * 4) * 0.4;
    };
  } else {
    // 'demon' & 'zombie'
    const isDemon = species === 'demon';
    height = isDemon ? 6.8 : 5.5;
    const skinMat = mkMat(isDemon ? 0x7f1d1d : 0x65a30d, 0.48, 0.18);
    const darkMat = mkMat(0x0f172a, 0.4, 0.45, 0, 0, 1, 0.45);
    const glowMat = mkMat(isDemon ? 0xf97316 : 0xef4444, 0.18, 0.1, isDemon ? 0xea580c : 0xdc2626, 1.85);
    const boneMat = mkMat(0xe2e8f0, 0.6, 0.05);

    const torso = new THREE.Group();
    torso.position.set(0, 2.15, 0);
    body.add(torso);
    addPart(torso, regGeo(new THREE.CylinderGeometry(1.18, 0.8, 2.15, 10)), isDemon ? darkMat : mkMat(0x334155, 0.7), 0, 1.0, 0, isDemon ? 0 : 12);

    if (isDemon) {
      addPart(torso, regGeo(new THREE.OctahedronGeometry(0.45, 0)), glowMat, 0, 1.25, 0.78);
    } else {
      for (let i = 0; i < 3; i++) {
        addPart(torso, regGeo(new THREE.TorusGeometry(0.65, 0.08, 6, 14, Math.PI)), boneMat, 0, 0.7 + i * 0.36, 0.3, 90);
      }
    }

    const head = new THREE.Group();
    head.position.set(0, 2.55, isDemon ? 0 : 0.25);
    torso.add(head);
    addPart(head, regGeo(new THREE.DodecahedronGeometry(0.7, 1)), skinMat, 0, 0, 0);
    for (const sx of [-1, 1]) {
      addPart(head, regGeo(new THREE.SphereGeometry(0.13, 8, 8)), glowMat, sx * 0.3, 0.12, 0.62);
      if (isDemon) {
        const hornCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(sx * 0.42, 0.45, 0),
          new THREE.Vector3(sx * 0.85, 0.98, -0.2),
          new THREE.Vector3(sx * 0.72, 1.55, -0.45),
        ]);
        addPart(head, regGeo(new THREE.TubeGeometry(hornCurve, 8, 0.14, 7, false)), darkMat, 0, 0, 0);
        addPart(head, regGeo(new THREE.SphereGeometry(0.15, 8, 8)), glowMat, sx * 0.72, 1.55, -0.45);
      }
    }

    let wingL: THREE.Group | null = null;
    let wingR: THREE.Group | null = null;
    if (isDemon) {
      wingL = new THREE.Group(); wingL.position.set(-0.6, 1.6, -0.6); torso.add(wingL);
      wingR = new THREE.Group(); wingR.position.set(0.6, 1.6, -0.6); torso.add(wingR);
      const dWing = regGeo(makeExtrude([[0, 0], [1.4, 1.1], [2.6, 1.2], [2.2, -0.5], [1.0, -0.7], [0, -0.5]], 0.07, 0.02));
      const wl = addPart(wingL, dWing, glowMat, -1.25, 0.35, -0.25, 0, 18);
      wl.scale.x = -1;
      addPart(wingR, dWing, glowMat, 1.25, 0.35, -0.25, 0, -18);
    }

    const armL = new THREE.Group(); armL.position.set(-1.45, 1.75, 0); torso.add(armL);
    const armR = new THREE.Group(); armR.position.set(1.45, 1.75, 0); torso.add(armR);
    addPart(armL, regGeo(new THREE.CapsuleGeometry(0.36, 1.4, 6, 10)), skinMat, 0, -0.85, 0);
    addPart(armR, regGeo(new THREE.CapsuleGeometry(0.4, 1.5, 6, 10)), skinMat, 0, -0.9, 0);
    if (isDemon) {
      const demonSword = regGeo(makeExtrude([[0, 0], [0.28, 0.4], [0.22, 3.0], [0, 3.55], [-0.22, 3.0], [-0.28, 0.4]], 0.08, 0.03));
      demonSword.rotateX(Math.PI / 2);
      addPart(armR, demonSword, glowMat, 0, -1.85, 1.85);
    } else {
      addPart(armR, regGeo(new THREE.ConeGeometry(0.14, 0.85, 5)), boneMat, 0, -2.0, 0.2, 165);
    }

    const legL = new THREE.Group(); legL.position.set(-0.58, 2.0, 0); body.add(legL);
    const legR = new THREE.Group(); legR.position.set(0.58, 2.0, 0); body.add(legR);
    addPart(legL, regGeo(new THREE.CapsuleGeometry(0.36, 1.35, 6, 10)), darkMat, 0, -1.0, 0);
    addPart(legR, regGeo(new THREE.CapsuleGeometry(0.36, 1.35, 6, 10)), darkMat, 0, -1.0, 0);

    animateFn = (dt, t, speed, chasing, swing) => {
      phase += dt * (speed > 1 ? 8 : 2.5);
      const w = speed > 1 ? Math.sin(phase) * 0.55 : 0;
      legL.rotation.x = w;
      legR.rotation.x = -w;
      if (wingL && wingR) {
        const fl = Math.sin(t * 4) * 0.25;
        wingL.rotation.y = 0.2 + fl;
        wingR.rotation.y = -0.2 - fl;
      }
      if (swing > 0) {
        const p = Math.sin((1 - swing / 0.32) * Math.PI);
        armR.rotation.x = -2.2 + p * 2.1;
      } else if (!isDemon && chasing) {
        armL.rotation.x = -1.45;
        armR.rotation.x = -1.45;
      } else {
        armL.rotation.x = -w * 0.7;
        armR.rotation.x = w * 0.7;
      }
    };
  }

  return {
    root,
    height,
    updateAnimation({ dt, speed, chasing, swingTimer }) {
      animateFn(dt, performance.now() * 0.001, speed, chasing, swingTimer);
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
