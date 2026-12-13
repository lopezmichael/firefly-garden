// Michael's picks (2026-12-13), drawn by the island renderer with overhangs. Reference only.
//   - the Orchard in the walled-garden shape, with many more trees (the Rose Bed stays as built);
//   - the Crystal Grotto (an island pierced by an arch) and the Great Stump (growth rings, shelf
//     fungus ledges), the two worlds that needed overhangs (`Tile.under`).
//   node art/worlds/picks.ts        writes art/worlds/out/picks.png
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { ORCHARD_ISLAND } from '../../apps/game/src/state/island/orchard.ts';
import type { SpotDef, Stair } from '../../apps/game/src/state/island/types.ts';
import { checkAll, dist, island, on, P, page, palette, tiles } from './common.ts';
import type { Layout } from './common.ts';

type Cell = [number, number];
const fruit = ['fruit-tree', 'pear-tree', 'plum-tree'];
/** A waterfall from a pool's left (j + 1) lip, planted as a spot so the island draws it. */
const falls = (i0: number, j: number, e: number, drop: number): SpotDef =>
  ({ id: `falls-${i0}-${j}`, at: { i: i0, j }, size: 1, looks: [{ id: 'falls', name: 'Falls', waterfall: { i0: i0 + 0.12, i1: i0 + 1.88, j, e, drop } }] }) as SpotDef;

// ---- The Orchard, walled: an 11 x 11 square in a hedge wall, rows of trees down every other line,
// the swing tree on a terrace in the left corner, the gate at the front.
const N = 11;
const terrace = (i: number, j: number) => i <= 2 && j >= 9;
const WALK: Cell[] = [[10, 5], [9, 5], [8, 5], [7, 5], [6, 5], [5, 5], [4, 5], [3, 5], [2, 5], [5, 6], [5, 7], [5, 8], [5, 9], [4, 9], [5, 4], [5, 3], [5, 2], [5, 1], [2, 9]];
const wTiles = tiles(N, N, (i, j) => {
  if (i === 10 && j === 0) return null;
  if (terrace(i, j)) return on(WALK, i, j) ? { e: 14, kind: 'path' } : { e: 14 };
  return on(WALK, i, j) ? { kind: 'path' } : {};
});
const edge = (i: number, j: number) => i === 0 || j === 0 || i === N - 1 || j === N - 1;
const SPECIAL: Record<string, [string, object?]> = {
  '1,2': ['windmill', { u: 0.5, v: 0.4 }], '8,2': ['well'], '3,8': ['hives'], '7,8': ['picnic'], '9,8': ['cart'], '3,4': ['scarecrow'],
};
/** The chapter stones, each in a gap in a row, so no tree stands in front of one. */
const W_STONES: Cell[] = [[8, 4], [6, 6], [3, 6], [7, 2], [4, 8]];
const inside = wTiles.filter((t) => !edge(t.i, t.j) && t.kind === 'grass' && t.e === 0 && !on(W_STONES, t.i, t.j)).flatMap((t, k) => {
  const sp = SPECIAL[`${t.i},${t.j}`];
  if (sp) return [P(sp[0], t.i, t.j, sp[1] ?? {})];
  // Trees on every even line of j (rows along i): nothing stands directly in front of one.
  return t.j % 2 === 0 ? [P(fruit[(t.i + t.j / 2) % 3]!, t.i, t.j, { variant: k % 4 })] : [];
});
const taken = new Set(inside.map((p) => `${p.i},${p.j}`));
// The wall: hedges round the edge, open at the gate, and none behind a tree (rule 8).
const hedges = wTiles.filter((t) => edge(t.i, t.j) && t.e === 0 && !(t.i === 10 && t.j === 5) && !taken.has(`${t.i + 1},${t.j + 1}`)).map((t) => P('hedge', t.i, t.j));
const walledOrchard = { ...island('walled-orchard', 'orchard', wTiles, [
  P('swing-tree', 1, 10, { u: 0.1, v: 0.1 }), ...inside, ...hedges,
  P('gate', 10, 5, { u: 0.6, v: 0.6, scale: 0.8 }), P('lamp', 4, 5, { u: 0.2, v: 0.8, scale: 0.95 }),
], [], [], [
  { i: 3, j: 9, axis: 'i', z0: 0, z1: 14 } as Stair,
]), stones: W_STONES.map(([i, j]) => ({ i, j })) };

// ---- The Crystal Grotto: a high rock and a low one, split by a chasm that runs right through the
// island (and its plinth, so the sky shows below), joined by a natural arch; the geode on the low rock.
palette('grotto', { sky: ['#0d0b1f', '#251c45', '#5a4a8a'], grass: '#a7c4bd', stone: '#7b7499', path: '#ece6f7', water: '#9be7f2', leaf: '#6fa79a', bloom: ['#d4c6ff', '#9be7f2', '#f6f3ff'] });
const chasm = (j: number) => j >= 5 && j <= 7;
const PATH: Cell[] = [[0, 3], [1, 3], [3, 3], [3, 2], [3, 1], [4, 1], [5, 1], [6, 1], [6, 2], [6, 3], [6, 8], [6, 9], [5, 9], [4, 9], [3, 9], [7, 9], [8, 9]];
const gTiles = tiles(10, 12, (i, j) => {
  if (dist(i, j, 4.8, 5.8) > 5.7) return null;
  // The arch near the front: a slab 12 px thick over the chasm, the path across it.
  if (chasm(j)) return i === 6 ? { e: 14, under: 2, kind: 'path' } : null;
  const e = j >= 8 ? 14 : i <= 1 ? 42 : 28;
  if (on([[4, 3], [4, 4]], i, j)) return { e, kind: 'pool' };
  return on(PATH, i, j) ? { e, kind: 'path' } : { e };
});
const grotto = island('grotto', 'grotto', gTiles, [
  P('geode', 3, 9, { u: 0.1, v: 0.1, scale: 0.95 }),
  ...([[2, 1], [5, 3], [8, 3], [8, 8], [1, 9], [7, 10]] as const).map(([i, j]) => P('crystals', i, j)),
  P('cone-tree', 2, 2), P('lamp', 5, 2, { scale: 0.95 }), P('bench', 7, 3), P('lily', 4, 3, { u: 0.6, v: 0.6 }), P('round-tree', 5, 10),
], [[3, 1], [1, 3], [6, 2], [8, 9], [4, 9]], [], [
  { i: 6, j: 4, axis: 'j', z0: 14, z1: 28 } as Stair, { i: 2, j: 3, axis: 'i', z0: 28, z1: 42 } as Stair,
]);

// ---- The Great Stump: an old tree's stump as the island, its top cut in growth rings, the sapling
// at its heart; shelf fungus ledges stepping down its bark, roots at its foot.
palette('stump', { sky: ['#14121f', '#3a2a3a', '#8a5a4a'], grass: '#cfa46c', stone: '#7e533d', path: '#f2ddb4', water: '#8cc9c0', leaf: '#7fae6a', bloom: ['#f2a35e', '#e86f5a', '#fff1c4'] });
const C = 5.5, R = 3.4;
const d0 = (i: number, j: number) => dist(i, j, C, C);
const isStump = (i: number, j: number) => d0(i, j) <= R;
/** A ledge's height by where it stands round the stump: higher at the left, stepping down to the right. */
const ledgeE = (i: number, j: number) => { const a = Math.atan2(i + 0.5 - C, j + 0.5 - C); return a < 0.35 ? 42 : a < 1.2 ? 28 : 14; };
const ROOTS: Cell[] = [[1, 3], [3, 1], [1, 7], [7, 1], [2, 2]];
const sTiles = tiles(11, 11, (i, j) => {
  const d = d0(i, j);
  if (isStump(i, j)) {
    // Growth rings: alternate bands of pale and dark wood round the heart.
    const ring = d < 1.3 ? 'grass' : Math.floor((d - 1.3) / 1.05) % 2 === 0 ? 'path' : 'grass';
    return { e: 56, kind: ring };
  }
  // The shelf fungus: thin ledges on the front of the stump, each held by the bark beside it.
  const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => isStump(i + a!, j + b!));
  if (near && i + j >= 10 && d <= R + 1) return { e: ledgeE(i, j), under: ledgeE(i, j) - 7 };
  if (on(ROOTS, i, j)) return { e: 0 };
  return null;
});
const stump = island('stump', 'stump', sTiles, [
  P('heart-sapling', 6, 6, { u: 0.1, v: 0.1 }),
  P('glow-shroom', 6, 9, { scale: 0.9 }), P('lamp', 9, 6, { scale: 0.9 }), P('small-shroom', 9, 4),
  P('round-tree', 1, 3), P('cone-tree', 3, 1), P('bloom-dome', 1, 7), P('bloom-dome', 7, 1),
], [[4, 3], [3, 4], [6, 3], [3, 7], [5, 3]]);

const PICKS: Layout[] = [
  { id: 'orchard', world: 'orchard', title: 'Orchard, as built', sub: 'For comparison: the L-shaped terrace climbing to the swing tree at the back', island: ORCHARD_ISLAND, asBuilt: true, game: true },
  { id: 'walled-orchard', world: 'orchard', title: 'Orchard · the walled orchard', sub: 'The walled-garden shape, bigger (11 x 11) and flat, in a hedge wall: rows of apple, pear and plum trees down every other line, the swing tree on a corner terrace at the left, the gate at the front', island: walledOrchard, game: true },
  { id: 'grotto', world: 'grotto', title: 'Crystal Grotto · the pierced island', sub: 'A high rock and a low one, split by a chasm that runs right through the island, sky showing below; a natural arch at the front carries the path across. The arch is an overhang: open air under it. The geode stands on the low rock', island: grotto },
  { id: 'stump', world: 'stump', title: 'Great Stump · growth rings', sub: 'The island is an old stump, its top in growth rings, a sapling at its heart; shelf fungus ledges step down its bark (overhangs), roots at its foot', island: stump },
];

checkAll(PICKS);

const out = join(import.meta.dirname, 'out');
mkdirSync(out, { recursive: true });
const b = await chromium.launch();
const pg = await b.newPage({ viewport: { width: 1800, height: 900 }, deviceScaleFactor: 1.5 });
await pg.setContent(page('The walled Orchard, and the two overhang worlds', 'The renderer now draws overhangs: a tile can be a slab with open air under it (an arch, a ledge), casting a shadow on the wall behind. The Crystal Grotto and the Great Stump use it. Palettes and heroes on those two are mock stand-ins.', PICKS, 4,
  '<div class="box"><h2>To decide</h2><ul><li>The walled Orchard: enough trees, or denser still (trees in the hedge line too)?</li><li>The Grotto\'s arch and the Stump\'s ledges: is this the look for overhangs?</li></ul></div>'));
await pg.screenshot({ path: join(out, 'picks.png'), fullPage: true });
await b.close();
