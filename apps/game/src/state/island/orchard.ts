import type { Island, Prop, Tile } from './types.ts';

/**
 * The Orchard island as the chain shows it before it is reached (docs/design/garden-worlds.md
 * section 2: planned islands are blurred). An L-shaped 8 x 8 grid with its front corner cut, a
 * raised 3 x 3 terrace at the back under the big old fruit tree, and fruit trees in rows on the
 * ground. Its chapter stones climb beside the path; its planting spots come with slice C of the
 * Orchard plan, and the hero (the big old fruit tree with a swing) is drawn there too.
 */

const CUT = (i: number, j: number): boolean => i >= 5 && j >= 5;
const height = (i: number, j: number): number => (i <= 2 && j <= 2 ? 14 : 0);
const PATH = new Set(['1,7', '1,6', '1,5', '1,4', '1,3', '1,2']);

const tiles: Tile[] = [];
for (let i = 0; i < 8; i++) {
  for (let j = 0; j < 8; j++) {
    if (!CUT(i, j)) tiles.push({ i, j, e: height(i, j), kind: PATH.has(`${i},${j}`) ? 'path' : 'grass' });
  }
}

const prop = (kind: Prop['kind'], i: number, j: number, sub: number, extra: Partial<Prop> = {}): Prop => ({ kind, i, j, sub, ...extra });

export const ORCHARD_ISLAND: Island = {
  id: 'orchard',
  area: 'Orchard',
  world: 'orchard',
  tiles,
  faces: [{ i: 2, j: 1, side: 'R', kind: 'door' }, { i: 0, j: 2, side: 'L', kind: 'window' }],
  stairs: [{ i: 1, j: 3, axis: 'j', z0: 0, z1: 14 }],
  props: [
    // The big old fruit tree on the terrace (its hero, still to design: spec section 7).
    prop('fruit-tree', 1, 1, 0.6, { scale: 1.2 }),
    // Fruit trees in rows.
    ...[[4, 0], [6, 0], [4, 2], [6, 2], [3, 5], [3, 7]].map(([i, j]) => prop('fruit-tree', i!, j!, 0.6)),
    prop('lamp', 0, 6, 0.7, { scale: 0.95 }), prop('lamp', 0, 4, 0.7, { scale: 0.95 }),
  ],
  // One per chapter (6 to 10), climbing beside the path from its foot to the terrace.
  stones: [{ i: 2, j: 7 }, { i: 0, j: 7 }, { i: 2, j: 5 }, { i: 2, j: 3 }, { i: 2, j: 1 }],
  spots: [],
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
