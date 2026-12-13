// More shapes (exploration, 2026-12-13), drawn by the game's island renderer. Reference only.
//   - the Rose Bed and the Orchard reshaped, beside them as built;
//   - eight new worlds beyond the spec's eight, each its own shape, with stand-in heroes and mock palettes.
//   node art/worlds/more.ts        writes art/worlds/out/reshape.png and new-worlds.png
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { ORCHARD_ISLAND } from '../../apps/game/src/state/island/orchard.ts';
import { ROSE_BED_ISLAND } from '../../apps/game/src/state/island/rose-bed.ts';
import type { Face, SpotDef, Stair, Tile } from '../../apps/game/src/state/island/types.ts';
import { checkAll, dist, island, on, P, page, palette, tiles } from './common.ts';
import type { Layout } from './common.ts';

type Cell = [number, number];
/** A waterfall from a pool's left (j + 1) lip, planted as a spot so the island draws it. */
const falls = (i0: number, j: number, e: number, drop = 150): SpotDef =>
  ({ id: `falls-${i0}-${j}`, at: { i: i0, j }, size: 1, looks: [{ id: 'falls', name: 'Falls', waterfall: { i0: i0 + 0.12, i1: i0 + 1.88, j, e, drop } }] }) as SpotDef;
/**
 * Stairs up each ring: for each [line, axis], the first tile along that line whose back neighbour
 * (lower i for axis i, lower j for axis j) stands one step higher, climbing to it.
 */
function stairsUp(t: Tile[], picks: [number, 'i' | 'j'][], from: 'i' | 'j' = 'i'): Stair[] {
  const at = new Map(t.map((x) => [`${x.i},${x.j}`, x]));
  const out: Stair[] = [];
  for (const [line, axis] of picks) {
    const cands = t.filter((x) => (axis === 'i' ? x.j === line : x.i === line))
      .filter((x) => { const b = at.get(axis === 'i' ? `${x.i - 1},${x.j}` : `${x.i},${x.j - 1}`); return b && b.e === x.e + 14 && !out.some((s) => s.i === x.i && s.j === x.j); })
      .sort((a, b) => (from === 'i' ? b.i + b.j - (a.i + a.j) : a.i + a.j - (b.i + b.j)));
    const x = cands[0];
    if (x) out.push({ i: x.i, j: x.j, axis, z0: x.e, z1: x.e + 14 });
  }
  return out;
}

// ---- The Rose Bed and the Orchard, reshaped (their own pieces, all in the game's kit).

/** Rose Bed A: a rose window. The cottage on a knoll in the middle, rose beds round it like petals, paths like spokes, the waterfall at the edge. */
const RW_C = 5;
const rwDist = (i: number, j: number) => dist(i, j, RW_C, RW_C);
const RW_SPOKES = (i: number, j: number) => (j === 5 && i >= 7) || (i === 5 && j >= 7) || (j === 4 && i <= 2) || (i === 4 && j <= 2);
const roseWindowTiles = tiles(10, 10, (i, j) => {
  const d = rwDist(i, j);
  if (d > 4.95) return null;
  if (i >= 4 && i <= 5 && j >= 4 && j <= 5) return { e: 14 };
  if (on([[6, 9], [7, 9]], i, j)) return { kind: 'pool', spill: 'L' };
  if (RW_SPOKES(i, j) || (d > 2.9 && d < 3.7)) return { kind: 'path' };
  return {};
});
const roseWindow = island('rose-window', 'rose', roseWindowTiles, [
  P('cottage', 5, 5, { u: 0.1, v: 0.1, scale: 1.15 }),
  ...roseWindowTiles.filter((t) => t.kind === 'grass' && t.e === 0 && rwDist(t.i, t.j) > 1.6 && rwDist(t.i, t.j) <= 2.9).map((t) => P('rose-dome', t.i, t.j)),
  ...([[1, 6], [6, 1], [8, 8], [2, 2], [8, 3]] as const).map(([i, j]) => P('round-tree', i, j)),
  P('cone-tree', 1, 3), P('cone-tree', 3, 1), P('lily', 6, 9), P('gate', 9, 5, { u: 0.6, v: 0.6, scale: 0.8 }),
  ...([[7, 6], [6, 7]] as const).map(([i, j]) => P('lamp', i, j, { u: 0.2, v: 0.2, scale: 0.95 })),
  P('bench', 3, 8), P('snail', 7, 2),
], [[9, 5], [7, 5], [5, 7], [2, 5], [5, 2]], [{ i: 5, j: 4, side: 'R', kind: 'door' } as Face], [
  { i: 6, j: 5, axis: 'i', z0: 0, z1: 14 } as Stair,
], [falls(6, 9, 0)]);

/** Rose Bed B: a walled garden. A flat square in a hedge wall, the gate at the front, the cottage on a corner terrace at the left. */
const WG_PATH: Cell[] = [[8, 4], [7, 4], [6, 4], [5, 4], [4, 4], [4, 5], [4, 6], [3, 6], [3, 7]];
const walledTiles = tiles(9, 9, (i, j) => {
  if (i <= 1 && j >= 7) return { e: 14 };
  if (on([[5, 1], [6, 1], [5, 2], [6, 2]], i, j)) return { kind: 'pool' };
  return on(WG_PATH, i, j) ? { kind: 'path' } : {};
});
const border = walledTiles.filter((t) => (t.i === 0 || t.j === 0 || t.i === 8 || t.j === 8) && t.e === 0 && !on([[8, 4]], t.i, t.j));
const walled = island('walled', 'rose', walledTiles, [
  P('cottage', 1, 8, { u: 0.1, v: 0.1, scale: 1.15 }),
  ...border.filter((t) => (t.i + t.j) % 3 !== 1).map((t) => P('hedge', t.i, t.j)),
  ...([[2, 2], [2, 3], [3, 2], [6, 6], [6, 7], [7, 6], [2, 5], [6, 5]] as const).map(([i, j]) => P('rose-dome', i, j)),
  P('lily', 5, 2, { u: 0.9, v: 0.9 }), P('round-tree', 1, 1), P('cone-tree', 3, 4), P('round-tree', 7, 2), P('bench', 7, 7),
  P('gate', 8, 4, { u: 0.6, v: 0.6, scale: 0.8 }), P('lamp', 5, 3, { scale: 0.95 }), P('lamp', 5, 5, { scale: 0.95 }), P('snail', 4, 1),
], [[7, 4], [5, 4], [4, 5], [4, 6], [3, 7]], [{ i: 1, j: 7, side: 'R', kind: 'door' } as Face, { i: 0, j: 8, side: 'R', kind: 'window' } as Face], [
  { i: 2, j: 7, axis: 'i', z0: 0, z1: 14 } as Stair,
]);

/** Orchard A: the flat L. One level; the L's corner at the front, the swing tree in it, a row of trees down each arm. */
const flatL = (i: number, j: number) => i >= 6 || j >= 6;
const FL_PATH: Cell[] = [[6, 0], [6, 1], [6, 2], [6, 3], [6, 4], [6, 5], [6, 6], [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6]];
const flatLTiles = tiles(9, 9, (i, j) => (flatL(i, j) ? (on(FL_PATH, i, j) ? { kind: 'path' } : {}) : null));
const fruit = ['fruit-tree', 'pear-tree', 'plum-tree'];
const flatOrchard = island('flat-l', 'orchard', flatLTiles, [
  P('swing-tree', 8, 8, { u: 0.1, v: 0.1 }),
  ...[0, 2, 4].map((j, k) => P(fruit[k % 3]!, 8, j, { variant: k })), ...[0, 2, 4].map((j, k) => P(fruit[(k + 1) % 3]!, 7, j + 1, { variant: k + 1 })),
  ...[0, 2, 4].map((i, k) => P(fruit[(k + 2) % 3]!, i, 8, { variant: k + 2 })), ...[1, 3].map((i, k) => P(fruit[k % 3]!, i + 0, 7, { variant: k })),
  P('windmill', 0, 7, { u: 0.5, v: 0.3 }), P('well', 7, 0), P('hives', 3, 8), P('cart', 5, 7), P('scarecrow', 8, 6), P('fence', 6, 8), P('picnic', 8, 5),
], [[6, 1], [6, 3], [6, 5], [4, 6], [2, 6]]);

/** Orchard B: two lobes. A round orchard of rows at the back, joined by a narrow waist to a lobe with the swing tree and a pond. */
const lobeA = (i: number, j: number) => dist(i, j, 3, 3) <= 3.1;
const lobeB = (i: number, j: number) => dist(i, j, 8, 8) <= 2.9;
const waist = (i: number, j: number) => Math.abs(i - j) <= 1 && i >= 4 && i <= 7 && j >= 4 && j <= 7;
const lobesTiles = tiles(11, 11, (i, j) => {
  if (!(lobeA(i, j) || lobeB(i, j) || waist(i, j))) return null;
  if (on([[9, 6], [9, 7]], i, j)) return { kind: 'pool' };
  return (i === j && i >= 3 && i <= 7) ? { kind: 'path' } : {};
});
const lobes = island('lobes', 'orchard', lobesTiles, [
  P('swing-tree', 8, 8, { u: 0.1, v: 0.1 }),
  ...([[1, 1], [1, 3], [1, 5], [3, 1], [5, 1], [2, 4], [4, 2], [3, 5], [5, 3]] as const).map(([i, j], k) => P(fruit[k % 3]!, i, j, { variant: k })),
  P('windmill', 0, 3, { u: 0.5, v: 0.4 }), P('lily', 9, 6, { u: 0.9, v: 0.9 }), P('picnic', 9, 9), P('well', 6, 9), P('hives', 10, 7),
  P('fence', 7, 10), P('scarecrow', 4, 0),
], [[3, 3], [5, 5], [6, 6], [7, 7], [4, 4]]);

const RESHAPE: Layout[] = [
  { id: 'rose', world: 'rose', title: 'Rose Bed, as built', sub: 'Three terraces climbing to the cottage in the back corner', island: ROSE_BED_ISLAND, asBuilt: true, game: true },
  { id: 'rose-window', world: 'rose', title: 'Rose Bed A · the rose window', sub: 'Round. The cottage on a knoll in the middle, rose beds round it like petals, spoke paths, a ring walk with lamps; the waterfall at the left edge', island: roseWindow, game: true },
  { id: 'walled', world: 'rose', title: 'Rose Bed B · the walled garden', sub: 'A flat square in a hedge wall, the gate at the front; the cottage on a corner terrace at the left, a lily pond, beds in pairs', island: walled, game: true },
  { id: 'orchard', world: 'orchard', title: 'Orchard, as built', sub: 'An L-shaped terrace climbing to the big tree at the back', island: ORCHARD_ISLAND, asBuilt: true, game: true },
  { id: 'flat-l', world: 'orchard', title: 'Orchard A · the flat L', sub: 'Still an L (it echoes the L boards), but one level, its corner at the front: the swing tree stands in it, a row of trees down each arm, the windmill at the far end', island: flatOrchard, game: true },
  { id: 'lobes', world: 'orchard', title: 'Orchard B · two lobes', sub: 'A round orchard of rows at the back, a narrow waist, and a front lobe with the swing tree, a pond and the picnic', island: lobes, game: true },
];

// ---- Eight new worlds, with mock palettes.
palette('spiral', { sky: ['#1a1430', '#3b2a4a', '#7a5a6a'], grass: '#a3c48e', stone: '#d9b8a0', path: '#f3e3cf', water: '#8cc9d0', leaf: '#7fae7a', bloom: ['#f0a35e', '#e8c07a', '#f6d6a8'] });
palette('lily', { sky: ['#0f1a2e', '#1f3d55', '#4f8a8f'], grass: '#8fcf9f', stone: '#c7d8c0', path: '#eef3e6', water: '#7fd6e0', leaf: '#6db58a', bloom: ['#f7b6cf', '#ffffff', '#f2d36b'] });
palette('maze', { sky: ['#121a26', '#283a44', '#5d7a6a'], grass: '#9cc08a', stone: '#d8cdb6', path: '#efe6d2', water: '#86c0c8', leaf: '#4f8a5a', bloom: ['#e9a4b4', '#f6e3a1', '#ffffff'] });
palette('honey', { sky: ['#1c1424', '#4a2e3a', '#a8684a'], grass: '#b6cf7f', stone: '#ecc58e', path: '#f8ebcb', water: '#86c6c4', leaf: '#8fbf6a', bloom: ['#ffc94d', '#f39a3d', '#fff1c4'] });
palette('tide', { sky: ['#0c1a2c', '#1c4466', '#5b8fb0'], grass: '#e6d6a6', stone: '#d7c2a0', path: '#f6eedb', water: '#5fc4d6', leaf: '#6fae8a', bloom: ['#e8574a', '#ffffff', '#f2a37a'] });
palette('cloud', { sky: ['#1b1d3f', '#4a4f8a', '#c7a6c8'], grass: '#f1f0fa', stone: '#d9d6ee', path: '#fffaf0', water: '#bfe3f5', leaf: '#b9d8c0', bloom: ['#f7b6cf', '#cdb8ff', '#fff1c4'] });
palette('prism', { sky: ['#0e1428', '#26305a', '#5a6aa8'], grass: '#8ec8b8', stone: '#b8c4dc', path: '#eef2fa', water: '#8fe0f0', leaf: '#6fb0a0', bloom: ['#cdb8ff', '#9fd4ec', '#ffffff'] });
palette('frost', { sky: ['#0f1630', '#2b3a66', '#8095c4'], grass: '#eef3fb', stone: '#b9c6dc', path: '#ffffff', water: '#cfe9f7', leaf: '#8fb6c0', bloom: ['#cfe6ff', '#ffffff', '#a8c8ff'] });

/** Snail's Spiral: a round hill in rings, a walk round the rim of each, stairs on alternating sides, the shell at the top. */
const spiralE = (i: number, j: number) => { const d = dist(i, j, 4.5, 4.5); return d > 3.5 ? 0 : d > 2.4 ? 14 : d > 1.2 ? 28 : 42; };
const spiralTiles = tiles(9, 9, (i, j) => {
  const d = dist(i, j, 4.5, 4.5);
  if (d > 4.7) return null;
  const e = spiralE(i, j);
  // The rim walk: a tile whose front neighbour stands lower.
  const rim = spiralE(i + 1, j) < e || spiralE(i, j + 1) < e;
  return rim && e < 42 ? { e, kind: 'path' } : { e };
});
const spiralStairs = stairsUp(spiralTiles, [[4, 'i'], [4, 'j'], [5, 'i']]);
const spiral = island('spiral', 'spiral', spiralTiles.filter((t) => !spiralStairs.some((s) => s.i === t.i && s.j === t.j)).concat(spiralStairs.map((s) => ({ i: s.i, j: s.j, e: s.z0, kind: 'path' } as Tile))), [
  P('shell-house', 4, 4, { scale: 0.9 }),
  ...spiralTiles.filter((t) => t.kind === 'grass' && t.e === 0).filter((_, k) => k % 3 === 0).map((t, k) => P(k % 2 ? 'cone-tree' : 'round-tree', t.i, t.j)),
  ...spiralTiles.filter((t) => t.kind === 'grass' && t.e === 14).filter((_, k) => k % 2 === 0).map((t) => P('bloom-dome', t.i, t.j)),
  P('snail', 6, 2), P('lamp', 8, 3, { scale: 0.95 }),
], [], [], spiralStairs);

/** Lily Isles: an archipelago of small islets on stepping stones, the lotus on the middle one's pool. */
const ISLETS: [number, number, number, number][] = [[4, 6, 4, 6], [0, 1, 1, 2], [1, 2, 8, 9], [8, 9, 0, 1], [9, 10, 7, 8]];
const STEPS: Cell[] = [[2, 3], [3, 4], [3, 7], [3, 8], [7, 3], [7, 2], [7, 6], [8, 7]];
const lilyTiles = tiles(11, 11, (i, j) => {
  if (ISLETS.some(([a, b, c, d]) => i >= a && i <= b && j >= c && j <= d)) return on([[4, 4], [4, 5], [5, 4], [5, 5]], i, j) ? { kind: 'pool' } : {};
  return on(STEPS, i, j) ? { kind: 'path' } : null;
});
const lily = island('lily', 'lily', lilyTiles, [
  P('lotus', 5, 5, { u: 0.1, v: 0.1, scale: 0.9 }),
  P('round-tree', 0, 1), P('cone-tree', 1, 9), P('round-tree', 8, 1), P('bench', 9, 8), P('bloom-dome', 1, 2), P('bloom-dome', 2, 8),
  P('lamp', 6, 6, { scale: 0.95 }), P('herb-pots', 10, 7), P('cone-tree', 9, 0),
], [[2, 3], [3, 7], [7, 3], [7, 6], [6, 4]]);

/** Hedge Maze: a flat square, hedge rings with gaps on different sides, the sundial at the heart. */
const cheb = (i: number, j: number) => Math.max(Math.abs(i - 4), Math.abs(j - 4));
const HEDGE = (i: number, j: number) => (cheb(i, j) === 3 && !on([[7, 4], [7, 5]], i, j)) || (cheb(i, j) === 1 && !on([[4, 3]], i, j)) || on([[2, 4], [4, 6], [6, 3]], i, j);
const mazeTiles = tiles(9, 9, (i, j) => (cheb(i, j) === 4 ? {} : HEDGE(i, j) ? {} : { kind: 'path' }));
const maze = island('maze', 'maze', mazeTiles, [
  P('sundial', 4, 4),
  ...mazeTiles.filter((t) => HEDGE(t.i, t.j)).map((t) => P('hedge', t.i, t.j)),
  P('round-tree', 0, 0), P('round-tree', 8, 0), P('round-tree', 0, 8), P('cone-tree', 8, 8), P('bench', 8, 2), P('lamp', 8, 6, { scale: 0.95 }),
  P('bloom-dome', 0, 4), P('bloom-dome', 4, 0), P('bloom-dome', 4, 8),
], [[8, 4], [7, 4], [6, 5], [5, 3], [3, 3]]);

/** Honey Meadow: a hexagon of meadow, beds in a honeycomb ring, the giant hive in the middle, hives round it. */
const hex = (i: number, j: number) => Math.abs(i - j) <= 4;
const hexD = (i: number, j: number) => Math.max(Math.abs(i - 4), Math.abs(j - 4), Math.abs(i - 4 - (j - 4)));
const honeyTiles = tiles(9, 9, (i, j) => (hex(i, j) ? (on([[8, 7], [7, 6], [6, 5], [5, 5]], i, j) ? { kind: 'path' } : {}) : null));
const honey = island('honey', 'honey', honeyTiles, [
  P('giant-hive', 5, 5, { u: 0.1, v: 0.1 }),
  ...honeyTiles.filter((t) => hexD(t.i, t.j) === 2 && t.kind === 'grass').filter((_, k) => k % 2 === 0).map((t) => P('bloom-dome', t.i, t.j)),
  ...([[1, 0], [0, 3], [8, 5], [3, 7], [6, 2]] as const).map(([i, j]) => P('hives', i, j)),
  P('round-tree', 2, 6), P('round-tree', 7, 3), P('sunflower-pots', 8, 8),
], [[8, 7], [7, 6], [6, 5], [7, 7], [4, 7]]);

/** Tide Pool Cove: a horseshoe of sand round a cove open to the sea, tide pools in the rock, the lighthouse on a horn. */
const tideTiles = tiles(10, 10, (i, j) => {
  if (dist(i, j, 5, 5) > 4.9 || dist(i, j, 9.5, 9.5) < 4.4) return null;
  if (on([[1, 3], [3, 1], [2, 6], [6, 2]], i, j)) return { kind: 'pool' };
  return on([[8, 3], [7, 3], [6, 3], [5, 3], [4, 4], [3, 5], [3, 6], [3, 7], [3, 8]], i, j) ? { kind: 'path' } : {};
});
const tide = island('tide', 'tide', tideTiles, [
  P('lighthouse', 9, 3),
  P('round-tree', 1, 1), P('cone-tree', 0, 5), P('cone-tree', 5, 0), P('bench', 2, 8), P('lily', 6, 2, { u: 0.5, v: 0.5 }), P('frog-pad', 1, 3),
  P('lamp', 4, 3, { scale: 0.95 }), P('herb-pots', 4, 7),
], [[8, 3], [6, 3], [4, 4], [3, 6], [3, 8]], [{ i: 2, j: 3, side: 'L', kind: 'door' } as Face]);

/** Cloud Terraces: two cloud lobes, the back one higher, joined by a stair at the waist; the rainbow arch on the front lobe. */
const cloudTiles = tiles(10, 10, (i, j) => {
  const a = dist(i, j, 3, 3) <= 2.8, b = dist(i, j, 7, 7) <= 2.8, w = Math.abs(i - j) <= 1 && i >= 3 && i <= 7;
  if (!(a || b || w)) return null;
  const e = a && !(b || i + j >= 9) ? 14 : 0;
  return { e, kind: i === j || (i === j + 1 && i >= 4 && i <= 6) ? 'path' : 'grass' };
});
const cloudStairs = stairsUp(cloudTiles, [[4, 'i']]);
const cloud = island('cloud', 'cloud', cloudTiles, [
  P('rainbow', 7, 7, { u: 0.5, v: 0.5 }),
  P('round-tree', 1, 3), P('round-tree', 3, 1), P('bloom-dome', 2, 4), P('bloom-dome', 4, 2), P('bench', 8, 6), P('lamp', 6, 8, { scale: 0.95 }), P('cone-tree', 1, 1),
], [[8, 8], [6, 6], [5, 5], [3, 3], [2, 2]], [], cloudStairs);

/** Prism Falls: a narrow, tall stack of ledges, a pool on each spilling over the side, the prism on top. */
const prismE = (i: number) => (i <= 1 ? 42 : i <= 3 ? 28 : i <= 5 ? 14 : 0);
const prismTiles = tiles(8, 5, (i, j) => {
  if (i === 7 && j === 0) return null;
  if (j === 4 && i % 2 === 0 && i <= 4) return { e: prismE(i), kind: 'pool', spill: 'L' };
  if (j === 4 && i % 2 === 1 && i <= 5) return { e: prismE(i), kind: 'pool', spill: 'L' };
  return { e: prismE(i), kind: j === 1 ? 'path' : 'grass' };
});
const prismStairs: Stair[] = [{ i: 6, j: 1, axis: 'i', z0: 0, z1: 14 }, { i: 4, j: 1, axis: 'i', z0: 14, z1: 28 }, { i: 2, j: 1, axis: 'i', z0: 28, z1: 42 }] as Stair[];
const prismIsle = island('prism', 'prism', prismTiles, [
  P('prism', 1, 2, { u: 0.2, v: 0.5, scale: 1.05 }),
  P('cone-tree', 0, 0), P('round-tree', 3, 3), P('bloom-dome', 5, 2), P('cone-tree', 7, 3), P('lamp', 6, 3, { scale: 0.95 }), P('bloom-dome', 3, 0),
], [[7, 1], [5, 1], [3, 1], [1, 1], [6, 2]], [], prismStairs, [falls(0, 4, 42, 160), falls(2, 4, 28, 140), falls(4, 4, 14, 120)]);

/** Frost Garden (a seasonal islet): a cross, a frozen pond at its heart with the frost spire, snowy trees at the arm ends. */
const frostTiles = tiles(9, 9, (i, j) => {
  if (!((i >= 3 && i <= 5) || (j >= 3 && j <= 5))) return null;
  if (i >= 3 && i <= 5 && j >= 3 && j <= 5) return { kind: 'pool' };
  return (i === 4 || j === 4) ? { kind: 'path' } : {};
});
const frost = island('frost', 'frost', frostTiles, [
  P('moonstone', 4, 4, { u: 0.5, v: 0.5, scale: 1.05 }),
  ...([[0, 3], [0, 5], [3, 0], [5, 0], [8, 3], [3, 8], [5, 8], [8, 5]] as const).map(([i, j], k) => P(k % 3 ? 'cone-tree' : 'round-tree', i, j)),
  P('lamp', 2, 3, { scale: 0.95 }), P('lamp', 3, 2, { scale: 0.95 }), P('bench', 6, 5),
], [[8, 4], [6, 4], [4, 6], [2, 4], [4, 2]]);

const NEW: Layout[] = [
  { id: 'spiral', world: 'spiral', title: 'Snail\'s Spiral · ring hill', sub: 'A round hill in rings, a walk round each rim and stairs on alternating sides, the shell house on top. Spiral boards', island: spiral },
  { id: 'lily', world: 'lily', title: 'Lily Isles · archipelago', sub: 'Small islets on stepping stones round a middle isle, where a great lotus opens on the pool. Boards with scattered holes', island: lily },
  { id: 'maze', world: 'maze', title: 'Hedge Maze · walled square', sub: 'Hedge rings with gaps on different sides; the sundial at the heart. Narrow-corridor boards', island: maze },
  { id: 'honey', world: 'honey', title: 'Honey Meadow · honeycomb', sub: 'A hexagon of meadow, beds in a honeycomb ring, the giant hive in the middle, hives round it', island: honey },
  { id: 'tide', world: 'tide', title: 'Tide Pool Cove · horseshoe', sub: 'Sand round a cove open to the sea, tide pools in the rock, the lighthouse on the right horn', island: tide },
  { id: 'cloud', world: 'cloud', title: 'Cloud Terraces · two lobes', sub: 'Two cloud lobes, the back one higher, a stair at the waist; the rainbow arch on the front lobe. A dawn epilogue', island: cloud },
  { id: 'prism', world: 'prism', title: 'Prism Falls · cliff stack', sub: 'A narrow tall stack of ledges, a pool on each spilling over the side, the prism on top. The coloured-beams twist', island: prismIsle },
  { id: 'frost', world: 'frost', title: 'Frost Garden · cross (seasonal)', sub: 'A plus-shaped islet, a frozen pond at its heart with the frost spire. Here for a few winter weeks, off the chain', island: frost },
];

checkAll([...RESHAPE, ...NEW]);

const out = join(import.meta.dirname, 'out');
mkdirSync(out, { recursive: true });
const b = await chromium.launch();
const pg = await b.newPage({ viewport: { width: 1800, height: 900 }, deviceScaleFactor: 1.5 });
await pg.setContent(page('The Rose Bed and the Orchard, reshaped', 'Each beside how it is built today. Their pieces, catalogs and prices stay; spots would move to the new shape (saves keep a spot by its name, not its tile). Drawn by the game\'s island renderer with each island\'s own pieces and palette.', RESHAPE, 3,
  '<div class="box"><h2>To decide</h2><ul><li>Reshape the Rose Bed (A or B), the Orchard (A or B), both, or neither?</li><li>The Rose Bed is the first island players see: the rose window puts the cottage in the middle; the walled garden keeps a corner but turns it to the side.</li><li>The Orchard\'s L echoes its L-shaped boards, so A keeps the L and only flattens it and turns it round.</li></ul></div>'));
await pg.screenshot({ path: join(out, 'reshape.png'), fullPage: true });
await pg.setContent(page('Eight more worlds, eight more shapes', 'Ideas beyond the spec\'s eight, each with a shape of its own and a hero in a new place. Palettes are mock values; heroes are quick stand-ins. The Crystal Grotto (an island pierced by an arch) and the Great Stump (growth rings) need renderer work, so they are not drawn.', NEW, 4,
  '<div class="box"><h2>To decide</h2><ul><li>Which of these are worth keeping as future areas (content updates after the eight)?</li><li>Seasonal islets (the Frost Garden; an Autumn Hollow next) would sit off the chain for a few weeks with their own daily gardens, for retention.</li><li>Prism Falls goes with the coloured-beams twist in the rules doc\'s backlog; the spiral, archipelago and maze shapes could become new board shapes too.</li></ul></div>'));
await pg.screenshot({ path: join(out, 'new-worlds.png'), fullPage: true });
await b.close();
