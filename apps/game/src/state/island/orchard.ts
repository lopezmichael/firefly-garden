import { bedSpot, ground, one, pathLook, prop, tileAt, wallLook } from './build.ts';
import type { Island, Look, Prop, SpotDef, Tile } from './types.ts';

/**
 * The Orchard island: the walled Orchard (`art/worlds/picks.ts`, approved by Michael 2026-12-13;
 * plan `docs/plans/2026-12-13-walled-orchard.md`). A flat 11 x 11 square, walled by its own trees:
 * rows of fruit trees down every even line of j, the odd lines left clear so no tree stands in front
 * of another (rule 8). Two paths cross at the well in the middle: one along j = 5 from the far landing
 * (the bridge on to the Glade, on the back-left face) to the right-hand cliff, one along i = 5 from
 * the gate (where the Rose Bed's bridge lands, on the front-left face). The swing tree stands on a
 * low terrace in the left corner, a windmill in each of the other three. The spots are the catalog's
 * (`catalog.ts`, `ORCHARD`).
 */

const N = 11;
const height = (i: number, j: number): number => (i <= 2 && j >= 9 ? 14 : 0);
const tile = tileAt(height);
type Cell = readonly [number, number];
const bed = (id: string, cells: readonly Cell[]): SpotDef => bedSpot(id, cells, tile, { id: 'berry', name: 'Strawberry bed' });

// The paths: the cross path, the long path and the step up to the stairs.
const PATH: readonly Cell[] = [
  ...Array.from({ length: N }, (_, i): Cell => [i, 5]),
  ...Array.from({ length: N - 1 }, (_, k): Cell => [5, k + 1]).filter(([, j]) => j !== 5),
  [4, 9],
];
const GATE: Cell = [5, 10];
// (1, 6) is a stone, not a tree, so nothing tall stands in front of the far landing at (0, 5) (rule 8).
const STONES: readonly Cell[] = [[6, 8], [4, 6], [6, 4], [4, 2], [1, 6]];
const LAMPS: readonly Cell[] = [[4, 8], [6, 6], [6, 2], [2, 4]];
const WINDMILLS: readonly Cell[] = [[0, 0], [10, 0], [10, 10]];
const FRIEND: Cell = [3, 10];
/** The bunting hangs between two trees of the front row, its spot on the tile between them. */
const BUNTING = { from: { i: 6, j: 10 }, to: { i: 8, j: 10 } };
const BUNTING_AT: Cell = [(BUNTING.from.i + BUNTING.to.i) / 2, BUNTING.to.j];
/** The single pieces, each on a tree line in place of a tree. */
const PIECE = {
  well: [5, 5], hives: [1, 8], cart: [3, 8], arbor: [8, 8], scarecrow: [3, 4], oldPear: [8, 4],
  picnic: [9, 8], border: [10, 6], cider: [8, 2], landing: [0, 5],
} as const satisfies Record<string, Cell>;
const BEDS = { 'patch-1': [[1, 2], [2, 2]], 'patch-2': [[7, 6], [8, 6]], 'patch-3': [[7, 0], [8, 0]] } as const satisfies Record<string, readonly Cell[]>;

const key = ([i, j]: Cell) => `${i},${j}`;
/** Every tile a tree may not take: the terrace, the paths and whatever else stands on a tree line. */
const TAKEN = new Set([
  ...PATH, GATE, ...STONES, ...LAMPS, ...WINDMILLS, FRIEND, BUNTING_AT, ...Object.values(PIECE), ...Object.values(BEDS).flat(),
].map(key));
/** A row spot's trees: every free tile on its lines (even lines of j). */
const lineTrees = (lines: readonly number[]): Cell[] =>
  lines.flatMap((j) => Array.from({ length: N }, (_, i): Cell => [i, j])).filter(([i, j]) => height(i, j) === 0 && !TAKEN.has(key([i, j])));

/** A row of fruit trees, two lines of them: apples, pears or plums, `first` offered first. */
function row(id: string, lines: readonly number[], first: 'apple' | 'pear' | 'plum'): SpotDef {
  const kinds = { apple: ['Apples', 'fruit-tree'], pear: ['Pears', 'pear-tree'], plum: ['Plums', 'plum-tree'] } as const;
  const order = [first, ...(['apple', 'pear', 'plum'] as const).filter((k) => k !== first)];
  const at = lineTrees(lines);
  const [i, j] = at[0]!;
  return { id, at: { i, j }, size: 1, looks: order.map((k) => one(k, kinds[k][0], at.map(([a, b]) => prop(kinds[k][1], a, b, 0.6, { scale: 0.9, variant: (a * 5 + b * 7) % 9 })))) };
}
const single = (id: string, at: Cell, looks: readonly Look[]): SpotDef => ({ id, at: { i: at[0], j: at[1] }, size: 1, looks });
const piece = (kind: Prop['kind'], [i, j]: Cell, extra: Partial<Prop> = {}) => prop(kind, i, j, 0.6, extra);
/** A path look: the path's tiles, and the gate the Rose Bed's bridge lands at. */
const path = (id: string, name: string): Look => ({ ...pathLook(id, name, PATH, tile), props: [piece('gate', GATE, { u: 0.6, v: 0.6, scale: 0.8 })] });

export const ORCHARD_ISLAND: Island = {
  id: 'orchard',
  area: 'Orchard',
  world: 'orchard',
  tiles: ground(N, () => false, height),
  // The burrow door in the terrace's wall, and fixed windows and arches in the outer cliffs.
  faces: [
    { i: 2, j: 10, side: 'R', kind: 'door' },
    { i: 0, j: 10, side: 'L', kind: 'window' }, { i: 8, j: 10, side: 'L', kind: 'arch' }, { i: 3, j: 10, side: 'L', kind: 'arch' },
    { i: 10, j: 3, side: 'R', kind: 'arch' }, { i: 10, j: 7, side: 'R', kind: 'window' },
  ],
  stairs: [],
  // Free and always there: the hero, spanning the terrace's back 2 x 2.
  props: [prop('swing-tree', 1, 10, 0.7, { u: 0.1, v: 0.1 })],
  // Beside the swing tree, a little above its terrace (where the Rose Bed has Pip by the cottage).
  pip: { i: 0.5, j: 10.7, z: 26 },
  // One per chapter (6 to 10), beside the paths from the gate, the last by the far landing.
  stones: STONES.map(([i, j]) => ({ i, j })),
  // The hedgehog, at the terrace's burrow door, once the Orchard is finished (Michael, 2026-12-11).
  friend: piece('hedgehog', FRIEND, { sub: 0.2, u: 0.25, v: 0.5, scale: 0.9 }),
  spots: [
    single('path', [5, 7], [path('flagstones', 'Flagstones'), path('bark', 'Bark chips'), path('clover', 'Clover')]),
    single('well', PIECE.well, [one('stone', 'Stone well', [piece('well', PIECE.well)])]),
    single('lamps', LAMPS[0]!, [one('round', 'Round lamps', LAMPS.map((c) => piece('lamp', c, { sub: 0.7, scale: 0.95 })))]),
    single('stairs', [3, 9], [{ id: 'stone', name: 'Stone', tiles: [tile(2, 9, 'path')], stairs: [{ i: 3, j: 9, axis: 'i', z0: 0, z1: 14 }] }]),
    // The far landing: where the bridge on to the Glade leaves, along i.
    single('landing', PIECE.landing, [
      one('plank', 'Plank landing', [piece('landing-planks', PIECE.landing, { sub: 0.05, u: 0.35, turn: true })]),
      one('stone', 'Stone landing', [piece('landing-stone', PIECE.landing, { sub: 0.05, u: 0.35, turn: true })]),
    ]),
    row('row-1', [10, 8], 'apple'),
    bed('patch-1', BEDS['patch-1']),
    row('row-2', [6, 4], 'pear'),
    bed('patch-2', BEDS['patch-2']),
    single('hives', PIECE.hives, [one('skeps', 'Straw skeps', [piece('hives', PIECE.hives)])]),
    single('cart', PIECE.cart, [one('cart', 'Apple cart', [piece('cart', PIECE.cart)])]),
    single('arbor', PIECE.arbor, [one('grape', 'Grape arbor', [piece('arbor', PIECE.arbor)])]),
    single('wall-1', [2, 10], [wallLook(2, 10, 'L')]),
    single('scarecrow', PIECE.scarecrow, [one('scarecrow', 'Scarecrow', [piece('scarecrow', PIECE.scarecrow)])]),
    single('old-pear', PIECE.oldPear, [
      one('pear', 'Old pear', [piece('pear-tree', PIECE.oldPear, { scale: 1.2, variant: 4 })]),
      one('round', 'Round tree', [piece('round-tree', PIECE.oldPear, { scale: 1.2 })]),
    ]),
    bed('patch-3', BEDS['patch-3']),
    single('picnic', PIECE.picnic, [one('picnic', 'Picnic', [piece('picnic', PIECE.picnic, { sub: 0.3 })]), one('bench', 'Bench and cat', [piece('bench', PIECE.picnic)])]),
    row('row-3', [2, 0], 'plum'),
    single('wall-2', [10, 9], [wallLook(10, 9, 'R')]),
    single('border', PIECE.border, [one('fence', 'Picket fence', [piece('fence', PIECE.border, { sub: 0.8 })]), one('hedge', 'Low hedge', [piece('hedge', PIECE.border)])]),
    single('windmill', WINDMILLS[2]!, [one('mill', 'Three windmills', WINDMILLS.map((c) => piece('windmill', c)))]),
    single('cider', PIECE.cider, [one('press', 'Cider press', [piece('cider-press', PIECE.cider, { scale: 0.75 })])]),
    // Drawn just after the nearer tree it hangs from.
    single('bunting', BUNTING_AT, [{ id: 'flags', name: 'Bunting', lanterns: { ...BUNTING, lift: 36, order: BUNTING.to.i + BUNTING.to.j + 1.5, kind: 'bunting' } }]),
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
  pip: { i: 1.5, j: 1.5, z: 20 },
};
