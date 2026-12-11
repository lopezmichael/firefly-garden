import type { Face, Island, Look, Prop, SpotDef, Tile } from './types.ts';

/**
 * The Orchard island (Orchard plan, slice C; the mock Michael approved, `art/orchard/`). An L-shaped
 * 8 x 8 grid with its front corner cut, at three heights: ground (0) on both arms of the L, an
 * L-shaped terrace (14) for i, j <= 4, and the top terrace (28), a 2 x 2 under the big old fruit
 * tree with its swing. Fruit trees stand in rows on the right arm; the path climbs the left one from
 * the Rose Bed's bridge. The spots are the catalog's (`catalog.ts`, `ORCHARD`).
 */

const CUT = (i: number, j: number): boolean => i >= 5 && j >= 5;
const height = (i: number, j: number): number => (i <= 1 && j <= 1 ? 28 : i <= 4 && j <= 4 ? 14 : 0);

const ground: Tile[] = [];
for (let i = 0; i < 8; i++) {
  for (let j = 0; j < 8; j++) {
    if (!CUT(i, j)) ground.push({ i, j, e: height(i, j), kind: 'grass' });
  }
}

const tile = (i: number, j: number, kind: Tile['kind']): Tile => ({ i, j, e: height(i, j), kind });
const prop = (kind: Prop['kind'], i: number, j: number, sub = 0.6, extra: Partial<Prop> = {}): Prop => ({ kind, i, j, sub, ...extra });
const one = (id: string, name: string, props: readonly Prop[]): Look => ({ id, name, props });

/** A bed on these tiles (a 2 x 2, or a long bed of two): planter tiles, a planting on each. */
function bed(id: string, cells: readonly (readonly [number, number])[]): SpotDef {
  const look = (lookId: string, name: string, kind: Prop['kind']): Look => ({
    id: lookId, name,
    tiles: cells.map(([a, b]) => tile(a, b, 'planter')),
    props: cells.map(([a, b]) => prop(kind, a, b)),
  });
  const [i, j] = cells[0]!;
  return { id, at: { i, j }, size: cells.length === 4 ? 2 : 1, looks: [look('berry', 'Strawberry bed', 'rose-dome'), look('bloom', 'Bloom bed', 'bloom-dome'), look('seedling', 'Seedling bed', 'seedlings')] };
}

/** A row of fruit trees: apples, pears or plums, `first` offered first. */
function row(id: string, at: readonly (readonly [number, number])[], first: 'apple' | 'pear' | 'plum'): SpotDef {
  const kinds = { apple: ['Apples', 'fruit-tree'], pear: ['Pears', 'pear-tree'], plum: ['Plums', 'plum-tree'] } as const;
  const order = [first, ...(['apple', 'pear', 'plum'] as const).filter((k) => k !== first)];
  const [i, j] = at[0]!;
  return { id, at: { i, j }, size: 1, looks: order.map((k) => one(k, kinds[k][0], at.map(([a, b]) => prop(kinds[k][1], a, b, 0.6, { scale: 0.9, variant: (a * 5 + b * 7) % 9 })))) };
}

// The path on the ground; the stairs bring the path tiles between and above their flights with them.
const PATH = [[1, 7], [1, 6], [1, 5]] as const;
const pathLook = (id: string, name: string): Look => ({ id, name, tiles: PATH.map(([i, j]) => tile(i, j, 'path')) });
const wallLook = (i: number, j: number, side: Face['side']): Look => ({ id: 'window', name: 'Lit window', faces: [{ i, j, side, kind: 'window' }] });

export const ORCHARD_ISLAND: Island = {
  id: 'orchard',
  area: 'Orchard',
  world: 'orchard',
  tiles: ground,
  // Burrow doors (one in the hero's terrace wall, two in the L terrace's) and the fixed windows and arches.
  faces: [
    { i: 1, j: 0, side: 'R', kind: 'door' }, { i: 4, j: 1, side: 'R', kind: 'door' }, { i: 3, j: 4, side: 'L', kind: 'door' },
    { i: 0, j: 1, side: 'L', kind: 'window' }, { i: 1, j: 1, side: 'R', kind: 'window' },
    { i: 4, j: 0, side: 'R', kind: 'arch' }, { i: 4, j: 4, side: 'R', kind: 'window' }, { i: 0, j: 4, side: 'L', kind: 'window' }, { i: 2, j: 4, side: 'L', kind: 'arch' },
    { i: 7, j: 3, side: 'R', kind: 'window' }, { i: 4, j: 6, side: 'R', kind: 'arch' }, { i: 0, j: 7, side: 'L', kind: 'window' },
  ],
  stairs: [],
  // Free and always there: the hero, spanning the top terrace.
  props: [prop('swing-tree', 1, 1, 0.7, { u: 0.1, v: 0.1 })],
  // One per chapter (6 to 10), climbing beside the path from its foot to the terrace.
  stones: [{ i: 2, j: 7 }, { i: 0, j: 7 }, { i: 2, j: 5 }, { i: 2, j: 3 }, { i: 2, j: 1 }],
  // The hedgehog, at the door by the hives, once the Orchard is finished (Michael, 2026-12-11).
  friend: prop('hedgehog', 3, 5, 0.2, { u: 0.5, v: 0.25, scale: 0.9 }),
  spots: [
    { id: 'path', at: { i: 1, j: 6 }, size: 1, looks: [pathLook('flagstones', 'Flagstones'), pathLook('bark', 'Bark chips'), pathLook('clover', 'Clover')] },
    { id: 'well', at: { i: 6, j: 2 }, size: 1, looks: [one('stone', 'Stone well', [prop('well', 6, 2)])] },
    { id: 'lamps', at: { i: 0, j: 6 }, size: 1, looks: [one('round', 'Round lamps', [[0, 6], [2, 6], [0, 4], [2, 4]].map(([i, j]) => prop('lamp', i!, j!, 0.7, { scale: 0.95 })))] },
    { id: 'stairs', at: { i: 1, j: 4 }, size: 1, looks: [{ id: 'stone', name: 'Stone', tiles: [tile(1, 3, 'path'), tile(1, 1, 'path')], stairs: [{ i: 1, j: 4, axis: 'j', z0: 0, z1: 14 }, { i: 1, j: 2, axis: 'j', z0: 14, z1: 28 }] }] },
    // The far landing: where the bridge on to the next island leaves, along i.
    {
      id: 'landing', at: { i: 0, j: 2 }, size: 1,
      looks: [
        one('plank', 'Plank landing', [prop('landing-planks', 0, 2, 0.05, { u: 0.35, turn: true })]),
        one('stone', 'Stone landing', [prop('landing-stone', 0, 2, 0.05, { u: 0.35, turn: true })]),
      ],
    },
    row('row-1', [[5, 0], [5, 2]], 'apple'),
    bed('patch-1', [[3, 2], [4, 2], [3, 3], [4, 3]]),
    row('row-2', [[7, 0], [7, 2]], 'pear'),
    bed('patch-2', [[3, 6], [4, 6], [3, 7], [4, 7]]),
    { id: 'hives', at: { i: 4, j: 4 }, size: 1, looks: [one('skeps', 'Straw skeps', [prop('hives', 4, 4)])] },
    { id: 'cart', at: { i: 2, j: 2 }, size: 1, looks: [one('cart', 'Apple cart', [prop('cart', 2, 2)])] },
    { id: 'arbor', at: { i: 0, j: 3 }, size: 1, looks: [one('grape', 'Grape arbor', [prop('arbor', 0, 3)])] },
    { id: 'wall-1', at: { i: 5, j: 3 }, size: 1, looks: [wallLook(4, 3, 'R')] },
    { id: 'scarecrow', at: { i: 6, j: 1 }, size: 1, looks: [one('scarecrow', 'Scarecrow', [prop('scarecrow', 6, 1)])] },
    { id: 'old-pear', at: { i: 4, j: 5 }, size: 1, looks: [one('pear', 'Old pear', [prop('pear-tree', 4, 5, 0.6, { scale: 1.2, variant: 4 })]), one('round', 'Round tree', [prop('round-tree', 4, 5, 0.6, { scale: 1.2 })])] },
    bed('patch-3', [[4, 0], [4, 1]]),
    { id: 'picnic', at: { i: 0, j: 5 }, size: 1, looks: [one('picnic', 'Picnic', [prop('picnic', 0, 5, 0.3)]), one('bench', 'Bench and cat', [prop('bench', 0, 5)])] },
    row('row-3', [[5, 4], [7, 4]], 'plum'),
    { id: 'wall-2', at: { i: 7, j: 1 }, size: 1, looks: [wallLook(7, 1, 'R')] },
    { id: 'border', at: { i: 6, j: 4 }, size: 1, looks: [one('fence', 'Picket fence', [prop('fence', 6, 4, 0.8)]), one('hedge', 'Low hedge', [prop('hedge', 6, 4, 0.6)])] },
    { id: 'windmill', at: { i: 3, j: 0 }, size: 1, looks: [one('mill', 'Windmill', [prop('windmill', 3, 0, 0.6, { scale: 0.85 })])] },
    { id: 'cider', at: { i: 3, j: 1 }, size: 1, looks: [one('press', 'Cider press', [prop('cider-press', 3, 1, 0.6, { scale: 0.75 })])] },
    { id: 'bunting', at: { i: 6, j: 0 }, size: 1, looks: [{ id: 'flags', name: 'Bunting', lanterns: { from: { i: 5, j: 0 }, to: { i: 7, j: 0 }, lift: 36, order: 8.5, kind: 'bunting' } }] },
  ],
};

/** A "???" islet: an island not designed yet, drawn as a dark silhouette (spec section 2). */
export const MYSTERY_ISLET: Island = {
  id: 'mystery',
  area: '???',
  world: 'rose',
  tiles: [0, 1, 2].flatMap((i) => [0, 1, 2].map((j): Tile => ({ i, j, e: 0, kind: 'grass' }))),
  faces: [],
  stairs: [],
  props: [],
  stones: [],
  spots: [],
};
