import { ground, prop, tileAt } from './build.ts';
import type { Island } from './types.ts';

/**
 * The Mushroom Glade as the chain shows it before its design (Mushroom Glade plan, slice A5;
 * docs/design/garden-worlds.md section 2: planned islands are blurred). A 7 x 7 grid with its
 * front corner cut and a raised 3 x 3 terrace at the back. The path climbs from the Orchard's
 * bridge, which lands at its right edge. Its five chapter stones stand beside the path.
 * Its hero (a giant glowing mushroom), friend and planting spots come with slices B and C.
 * Until then a stand-in tree holds the terrace.
 */

const CUT = (i: number, j: number): boolean => i >= 5 && j >= 5;
const height = (i: number, j: number): number => (i <= 2 && j <= 2 ? 14 : 0);
const tile = tileAt(height);
const PATH = [[6, 1], [5, 1], [4, 1], [3, 1], [2, 1]] as const;
const onPath = (i: number, j: number): boolean => PATH.some(([a, b]) => a === i && b === j);

export const GLADE_ISLAND: Island = {
  id: 'glade',
  area: 'Mushroom Glade',
  world: 'glade',
  tiles: ground(7, CUT, height).map((t) => (onPath(t.i, t.j) ? tile(t.i, t.j, 'path') : t)),
  faces: [{ i: 2, j: 0, side: 'R', kind: 'door' }, { i: 1, j: 2, side: 'L', kind: 'window' }],
  stairs: [{ i: 3, j: 1, axis: 'i', z0: 0, z1: 14 }],
  props: [
    // A stand-in for the hero (a giant glowing mushroom, to design in slice B1).
    prop('round-tree', 1, 1, 0.6, { scale: 1.2 }),
    ...([[4, 4], [2, 5], [6, 4], [0, 4]] as const).map(([i, j]) => prop('cone-tree', i, j, 0.6)),
    prop('lamp', 5, 2, 0.7, { scale: 0.95 }), prop('lamp', 5, 0, 0.7, { scale: 0.95 }),
  ],
  // Beside the hero, as on the Rose Bed.
  pip: { i: 0.5, j: 1.8, z: 33 },
  // One per chapter (11 to 15), climbing beside the path from the bridge to the terrace.
  stones: [{ i: 6, j: 2 }, { i: 6, j: 0 }, { i: 4, j: 2 }, { i: 4, j: 0 }, { i: 2, j: 2 }],
  spots: [],
};
