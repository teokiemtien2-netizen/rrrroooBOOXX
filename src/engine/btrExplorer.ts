import { CompactPart, GameSceneData, PartRole, RbxExplorerNode } from '../types/roblox';

const MATERIAL_NAMES: Record<number, string> = {
  0: 'Plastic',
  1: 'SmoothPlastic',
  2: 'Neon',
  3: 'Wood',
  4: 'WoodPlanks',
  5: 'Slate',
  6: 'Concrete',
  7: 'Grass',
  8: 'LeafyGrass',
  9: 'Brick',
  10: 'Cobblestone',
  11: 'Granite',
  12: 'Metal',
  13: 'CorrodedMetal',
  14: 'DiamondPlate',
  15: 'Foil',
  16: 'Sand',
  17: 'Rock',
  18: 'Basalt',
  19: 'Ice',
  20: 'Glass',
  21: 'ForceField',
};

const SHAPE_NAMES: Record<number, string> = {
  0: 'Ball',
  1: 'Block',
  2: 'Cylinder',
  3: 'Wedge',
  5: 'Truss',
};

const ROLE_LABELS: Record<PartRole, string> = {
  [PartRole.Normal]: 'Normal',
  [PartRole.Spawn]: 'SpawnLocation',
  [PartRole.Win]: 'Goal / Finish',
  [PartRole.Checkpoint]: 'Checkpoint',
  [PartRole.Killbrick]: 'Killbrick',
  [PartRole.Pad]: 'BoostPad',
  [PartRole.Collectible]: 'Collectible',
  [PartRole.Climbable]: 'TrussClimbable',
};

export function getExplorerClassBadgeColor(className: string): string {
  switch (className) {
    case 'Workspace':
      return 'text-emerald-400';
    case 'Lighting':
      return 'text-amber-300';
    case 'Script':
      return 'text-emerald-300';
    case 'LocalScript':
      return 'text-sky-400';
    case 'ModuleScript':
      return 'text-purple-400';
    case 'SpawnLocation':
      return 'text-cyan-300';
    case 'Part':
    case 'WedgePart':
    case 'TrussPart':
    case 'MeshPart':
      return 'text-blue-300';
    case 'Humanoid':
    case 'Model':
      return 'text-orange-300';
    case 'Folder':
      return 'text-amber-200';
    default:
      return 'text-slate-300';
  }
}

function makePartNode(cp: CompactPart, idx: number): RbxExplorerNode {
  const [x, y, z, sx, sy, sz, qx, qy, qz, qw, colInt, shape, mat, tr, flags] = cp;
  const canCollide = (flags & 1) !== 0;
  const role = ((flags >> 1) & 15) as PartRole;
  const colorHex = `#${(colInt >>> 0).toString(16).padStart(6, '0')}`;
  const className =
    role === PartRole.Spawn
      ? 'SpawnLocation'
      : shape === 3
      ? 'WedgePart'
      : shape === 5
      ? 'TrussPart'
      : 'Part';
  const r = (v: number) => Math.round(v * 100) / 100;

  return {
    id: `part_${idx}`,
    name: role !== PartRole.Normal ? `${ROLE_LABELS[role]}_${idx + 1}` : `${className}_${idx + 1}`,
    className,
    position: [x, y, z],
    size: [sx, sy, sz],
    properties: {
      Name: role !== PartRole.Normal ? `${ROLE_LABELS[role]}_${idx + 1}` : `${className}_${idx + 1}`,
      ClassName: className,
      Position: `${r(x)}, ${r(y)}, ${r(z)}`,
      Size: `${r(sx)}, ${r(sy)}, ${r(sz)}`,
      OrientationQuat: `${r(qx)}, ${r(qy)}, ${r(qz)}, ${r(qw)}`,
      Color3: colorHex.toUpperCase(),
      Material: MATERIAL_NAMES[mat] || 'SmoothPlastic',
      Shape: SHAPE_NAMES[shape] || 'Block',
      Transparency: r(tr),
      CanCollide: canCollide,
      Anchored: true,
      GameplayRole: ROLE_LABELS[role] || 'Normal',
    },
    children: [],
  };
}

export function buildSceneExplorerTree(game: GameSceneData): RbxExplorerNode[] {
  if (game.explorerTree && game.explorerTree.length > 0) {
    return game.explorerTree;
  }

  const spawns: RbxExplorerNode[] = [];
  const checkpoints: RbxExplorerNode[] = [];
  const hazards: RbxExplorerNode[] = [];
  const pads: RbxExplorerNode[] = [];
  const geometry: RbxExplorerNode[] = [];

  const maxPartsListed = Math.min(game.parts.length, 320);
  for (let i = 0; i < game.parts.length; i++) {
    const cp = game.parts[i];
    const role = ((cp[14] >> 1) & 15) as PartRole;
    if (role === PartRole.Spawn && spawns.length < 40) {
      spawns.push(makePartNode(cp, i));
    } else if ((role === PartRole.Checkpoint || role === PartRole.Win) && checkpoints.length < 60) {
      checkpoints.push(makePartNode(cp, i));
    } else if (role === PartRole.Killbrick && hazards.length < 60) {
      hazards.push(makePartNode(cp, i));
    } else if ((role === PartRole.Pad || role === PartRole.Collectible) && pads.length < 60) {
      pads.push(makePartNode(cp, i));
    } else if (i < maxPartsListed && geometry.length < 180) {
      geometry.push(makePartNode(cp, i));
    }
  }

  const npcNodes: RbxExplorerNode[] = (game.npcs || []).slice(0, 60).map((npc, idx) => ({
    id: `npc_${idx}`,
    name: npc[3] || `NPC_${idx + 1}`,
    className: 'Model',
    position: [npc[0], npc[1], npc[2]],
    size: [2, 5, 2],
    properties: {
      Name: npc[3] || `NPC_${idx + 1}`,
      Position: `${Math.round(npc[0])}, ${Math.round(npc[1])}, ${Math.round(npc[2])}`,
      SkinColor: `#${(npc[4] >>> 0).toString(16).padStart(6, '0')}`,
      MaxHealth: npc[8],
    },
    children: [
      {
        id: `npc_hum_${idx}`,
        name: 'Humanoid',
        className: 'Humanoid',
        properties: {
          Health: npc[8],
          MaxHealth: npc[8],
          WalkSpeed: 16,
          JumpPower: 50,
        },
        children: [],
      },
    ],
  }));

  const workspaceChildren: RbxExplorerNode[] = [];
  if (spawns.length > 0) {
    workspaceChildren.push({
      id: 'ws_spawns',
      name: `Spawns (${spawns.length})`,
      className: 'Folder',
      properties: { Name: 'Spawns', Count: spawns.length },
      children: spawns,
    });
  }
  if (checkpoints.length > 0) {
    workspaceChildren.push({
      id: 'ws_checkpoints',
      name: `Checkpoints & Goals (${checkpoints.length})`,
      className: 'Folder',
      properties: { Name: 'Checkpoints & Goals', Count: checkpoints.length },
      children: checkpoints,
    });
  }
  if (hazards.length > 0) {
    workspaceChildren.push({
      id: 'ws_hazards',
      name: `Killbricks (${hazards.length})`,
      className: 'Folder',
      properties: { Name: 'Killbricks', Count: hazards.length },
      children: hazards,
    });
  }
  if (pads.length > 0) {
    workspaceChildren.push({
      id: 'ws_pads',
      name: `Pads & Collectibles (${pads.length})`,
      className: 'Folder',
      properties: { Name: 'Pads & Collectibles', Count: pads.length },
      children: pads,
    });
  }
  if (npcNodes.length > 0) {
    workspaceChildren.push({
      id: 'ws_npcs',
      name: `NPCs & Creatures (${npcNodes.length})`,
      className: 'Folder',
      properties: { Name: 'NPCs', Count: npcNodes.length },
      children: npcNodes,
    });
  }
  workspaceChildren.push({
    id: 'ws_parts',
    name: `MapGeometry (${game.renderedParts.toLocaleString('vi-VN')} rendered / ${game.totalParts.toLocaleString('vi-VN')} total)`,
    className: 'Folder',
    properties: {
      Name: 'MapGeometry',
      RenderedParts: game.renderedParts,
      TotalParts: game.totalParts,
      DisplayedSample: geometry.length,
    },
    children: geometry,
  });

  if (game.hasTerrain) {
    workspaceChildren.unshift({
      id: 'ws_terrain',
      name: 'Terrain',
      className: 'Terrain',
      properties: {
        Name: 'Terrain',
        MaterialColors: 'SmoothVoxel',
        WaterWaveSpeed: 10,
      },
      children: [],
    });
  }

  return [
    {
      id: 'svc_workspace',
      name: 'Workspace',
      className: 'Workspace',
      properties: {
        Name: 'Workspace',
        Gravity: 196.2,
        TotalParts: game.totalParts,
        RenderedParts: game.renderedParts,
        StreamingEnabled: true,
      },
      children: workspaceChildren,
    },
    {
      id: 'svc_lighting',
      name: 'Lighting',
      className: 'Lighting',
      properties: {
        Name: 'Lighting',
        ClockTime: game.lighting.clockTime,
        Brightness: game.lighting.brightness,
        FogEnd: game.lighting.fogEnd,
        Technology: 'Future',
      },
      children: [],
    },
    {
      id: 'svc_serverscript',
      name: 'ServerScriptService',
      className: 'ServerScriptService',
      properties: {
        Name: 'ServerScriptService',
        DetectedScriptsInRbxl: game.scriptCount,
        Note: game.scriptCount > 0
          ? 'Tải trực tiếp tệp .rbxl/.rbxlx gốc để xem mã nguồn Luau đầy đủ của từng Script.'
          : 'Không phát hiện Script trong bản đồ này.',
      },
      children: [],
    },
  ];
}
