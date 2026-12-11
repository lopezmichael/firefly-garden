import type { Face, Island, Look, Prop, SpotDef, Stair, Tile } from './types.ts';

/**
 * The Rose Bed island (docs/design/garden-worlds.md section 3; the canvas's round 5 and 6 boards).
 * A 9 x 9 grid with two corners cut, three heights (ground 0, a middle terrace at 14, the top
 * terrace at 28 under Pip's mushroom cottage). The spots are the catalog's
 * (`catalog.ts`), each on the tiles the boards
 * put it on. Looks the kit can't draw yet join their spots with planting (the island home plan,
 * slice 4).
 */

const CUT = new Set(['8,0', '0,8']);
const height = (i: number, j: number): number => (i <= 2 && j <= 2 ? 28 : i <= 5 && j <= 5 ? 14 : 0);

const ground: Tile[] = [];
for (let i = 0; i < 9; i++) {
  for (let j = 0; j < 9; j++) {
    if (!CUT.has(`${i},${j}`)) ground.push({ i, j, e: height(i, j), kind: 'grass' });
  }
}

const tile = (i: number, j: number, kind: Tile['kind'], extra: Partial<Tile> = {}): Tile => ({ i, j, e: height(i, j), kind, ...extra });
const prop = (kind: Prop['kind'], i: number, j: number, sub: number, extra: Partial<Prop> = {}): Prop => ({ kind, i, j, sub, ...extra });

/** A 2 x 2 bed whose back corner is (i, j): four planter tiles, a planting on each. */
function bed(id: string, i: number, j: number): SpotDef {
  const cells = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]] as const;
  const look = (lookId: string, name: string, kind: Prop['kind']): Look => ({
    id: lookId, name,
    tiles: cells.map(([a, b]) => tile(a, b, 'planter')),
    props: cells.map(([a, b]) => prop(kind, a, b, 0.6)),
  });
  return { id, at: { i, j }, size: 2, looks: [look('rose', 'Rose bed', 'rose-dome'), look('bloom', 'Bloom bed', 'bloom-dome'), look('seedling', 'Seedling bed', 'seedlings')] };
}

function tree(id: string, i: number, j: number, first: 'fruit' | 'round'): SpotDef {
  const fruit: Look = { id: 'fruit', name: 'Fruit tree', props: [prop('fruit-tree', i, j, 0.6)] };
  const round: Look = { id: 'round', name: 'Round tree', props: [prop('round-tree', i, j, 0.6)] };
  const topiary: Look = { id: 'topiary', name: 'Topiary', props: [prop('topiary', i, j, 0.6)] };
  return { id, at: { i, j }, size: 1, looks: first === 'fruit' ? [fruit, round, topiary] : [round, fruit, topiary] };
}

const PATH = [[8, 4], [7, 4], [6, 4], [5, 4], [4, 4], [3, 4], [2, 4], [2, 3], [2, 2], [1, 2]] as const;
const pathLook = (id: string, name: string): Look => ({ id, name, tiles: PATH.map(([i, j]) => tile(i, j, 'path')) });
const STAIRS: readonly Stair[] = [{ i: 5, j: 4, axis: 'i', z0: 0, z1: 14 }, { i: 2, j: 3, axis: 'j', z0: 14, z1: 28 }];
const POOL = (spill?: 'L'): Tile[] => [tile(4, 8, 'pool', spill ? { spill } : {}), tile(5, 8, 'pool', spill ? { spill } : {})];
const wallLook = (i: number, j: number, side: Face['side']): Look => ({ id: 'window', name: 'Lit window', faces: [{ i, j, side, kind: 'window' }] });

export const ROSE_BED_ISLAND: Island = {
  id: 'rose-bed',
  area: 'Rose Bed',
  world: 'rose',
  tiles: ground,
  // Burrow doors and the walls' fixed windows and arches (spec section 5's rules 1 to 3).
  faces: [
    { i: 0, j: 2, side: 'L', kind: 'door' }, { i: 1, j: 2, side: 'L', kind: 'window' },
    { i: 2, j: 1, side: 'R', kind: 'door' }, { i: 2, j: 0, side: 'R', kind: 'arch' },
    { i: 5, j: 0, side: 'R', kind: 'arch' }, { i: 5, j: 3, side: 'R', kind: 'arch' },
    { i: 3, j: 5, side: 'L', kind: 'arch' }, { i: 4, j: 5, side: 'L', kind: 'door' }, { i: 5, j: 5, side: 'L', kind: 'window' },
    { i: 1, j: 8, side: 'L', kind: 'window' }, { i: 7, j: 8, side: 'L', kind: 'window' }, { i: 8, j: 7, side: 'R', kind: 'window' },
  ],
  stairs: [],
  // Free and always there: the mushroom cottage (the hero, spanning the top terrace), the cone
  // trees either side of it, and the snail.
  props: [
    prop('cottage', 1, 1, 0.7, { u: 0.1, v: 0.1, scale: 1.15 }),
    prop('cone-tree', 2, 0, 0.6), prop('cone-tree', 0, 2, 0.6),
    prop('snail', 3, 2, 0.7),
  ],
  // One per chapter, climbing from the gate to the cottage.
  stones: [{ i: 8, j: 5 }, { i: 5, j: 3 }, { i: 3, j: 5 }, { i: 1, j: 3 }, { i: 2, j: 1 }],
  spots: [
    { id: 'path', at: { i: 6, j: 4 }, size: 1, looks: [pathLook('flagstones', 'Flagstones'), pathLook('gravel', 'Gravel'), pathLook('moss', 'Moss steps')] },
    { id: 'pool', at: { i: 5, j: 8 }, size: 1, looks: [{ id: 'lily', name: 'Lily pool', tiles: POOL(), props: [prop('lily', 5, 8, 0.7, { u: 0.55, v: 0.55 })] }, { id: 'still', name: 'Still pool', tiles: POOL() }] },
    {
      id: 'lamps', at: { i: 6, j: 5 }, size: 1,
      looks: [{ id: 'round', name: 'Round lamps', props: [[6, 5], [4, 3], [3, 3], [6, 3]].map(([i, j]) => prop('lamp', i!, j!, 0.7, { scale: 0.95 })) }],
    },
    { id: 'stairs', at: { i: 5, j: 4 }, size: 1, looks: [{ id: 'stone', name: 'Stone', stairs: STAIRS }] },
    // The bridge landing: where the bridge to the Orchard starts (the bridge itself is drawn with the
    // chain and built by the world flight; Michael, 2026-12-11). A wall's spot sits on
    // the ground at the foot of its wall, the waterfall's beside the pool it pours from.
    {
      id: 'bridge', at: { i: 4, j: 0 }, size: 1,
      looks: [
        { id: 'plank', name: 'Plank landing', props: [prop('landing-planks', 4, 0, 0.05, { v: 0.35 })] },
        { id: 'stone', name: 'Stone landing', props: [prop('landing-stone', 4, 0, 0.05, { v: 0.35 })] },
      ],
    },
    bed('bed-1', 4, 1),
    tree('tree-1', 3, 0, 'round'),
    bed('bed-2', 6, 6),
    tree('tree-2', 0, 3, 'round'),
    { id: 'nook', at: { i: 5, j: 6 }, size: 1, looks: [{ id: 'bench', name: 'Bench and cat', props: [prop('bench', 5, 6, 0.6)] }] },
    bed('bed-3', 0, 4),
    tree('tree-3', 8, 2, 'fruit'),
    {
      id: 'pots', at: { i: 6, j: 1 }, size: 1,
      looks: [{ id: 'herbs', name: 'Herb pots', props: [prop('herb-pots', 6, 1, 0.6)] }, { id: 'sunflowers', name: 'Sunflowers', props: [prop('sunflower-pots', 6, 1, 0.6)] }],
    },
    { id: 'wall-1', at: { i: 6, j: 2 }, size: 1, looks: [wallLook(5, 2, 'R')] },
    bed('bed-4', 2, 6),
    tree('tree-4', 1, 7, 'round'),
    {
      id: 'pond-friend', at: { i: 4, j: 8 }, size: 1,
      looks: [{ id: 'frog', name: 'Frog on a pad', props: [prop('frog-pad', 4, 8, 0.7)] }, { id: 'lilies', name: 'Lily pads', props: [prop('lily', 4, 8, 0.7)] }],
    },
    tree('tree-5', 8, 6, 'round'),
    { id: 'wall-2', at: { i: 8, j: 3 }, size: 1, looks: [wallLook(8, 2, 'R')] },
    { id: 'border', at: { i: 6, j: 8 }, size: 1, looks: [{ id: 'hedge', name: 'Low hedge', props: [prop('hedge', 6, 8, 0.6), prop('hedge', 7, 8, 0.6)] }] },
    { id: 'gateway', at: { i: 8, j: 4 }, size: 1, looks: [{ id: 'rose-arch', name: 'Rose arch', props: [prop('gate', 8, 4, 0.95, { u: 0.6, v: 0.6, scale: 0.8 })] }] },
    {
      id: 'waterfall', at: { i: 3, j: 8 }, size: 1,
      looks: [{ id: 'falls', name: 'Waterfall', tiles: POOL('L'), waterfall: { i0: 4.12, i1: 5.88, j: 8, e: 0, drop: 150 } }],
    },
    { id: 'lantern-string', at: { i: 2, j: 2 }, size: 1, looks: [{ id: 'paper', name: 'Paper lanterns', lanterns: { from: { i: 3, j: 0 }, to: { i: 0, j: 3 }, lift: 40, order: 8.5 } }] },
  ],
};
