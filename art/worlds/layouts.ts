// Island layouts with variety (exploration, 2026-12-12): Michael saw every island so far tier up to a
// hero in the back corner. Two sheets, drawn by the game's island renderer:
//   - four layouts for the Mushroom Glade (each with the great glow-cap from art/glade/hero/);
//   - all eight worlds, each its own shape: the Rose Bed and the Orchard as built, six new.
// Reference only. Heroes for the worlds not designed yet are stand-ins (pieces.ts); the layout is the point.
//   node art/worlds/layouts.ts        writes art/worlds/out/glade-layouts.png and eight-worlds.png
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { ORCHARD_ISLAND } from '../../apps/game/src/state/island/orchard.ts';
import { ROSE_BED_ISLAND } from '../../apps/game/src/state/island/rose-bed.ts';
import type { Face, Stair, Tile } from '../../apps/game/src/state/island/types.ts';
import { checkAll, dist, island, on, P, page, tiles } from './common.ts';
import type { Layout } from './common.ts';

// ---- The Glade's four layouts.
/** A: the fairy ring. Flat, round; a ring of glowing water round an islet holding the great cap, stepping stones across. */
const FR_PATH: [number, number][] = [[7, 4], [6, 4], [5, 4]];
const fairyRing = island('glade-ring', 'glade', tiles(8, 8, (i, j) => {
  const d = dist(i, j, 4, 4);
  if (d > 4.3) return null;
  if (on(FR_PATH, i, j)) return { kind: 'path' };
  return d > 1.5 && d < 2.6 ? { kind: 'pool' } : {};
}), [
  P('great-cap', 4, 4, { u: 0.1, v: 0.1, scale: 0.85 }),
  ...([[1, 2], [2, 6], [6, 1], [1, 5]] as const).map(([i, j]) => P('cone-tree', i, j)),
  ...([[0, 3], [3, 0], [5, 6], [6, 6], [2, 1], [4, 7]] as const).map(([i, j], k) => P(k % 2 ? 'lilac-shroom' : 'glow-shroom', i, j)),
  P('small-shroom', 7, 3), P('small-shroom', 7, 5),
], [[7, 4], [6, 4], [5, 4], [2, 6], [6, 2]]);

/** B: the sunken glade. A bowl: wooded rim all round at 14, the hollow at 0 with the hero, stairs down from the bridge's gap. */
const SG_GAP: [number, number][] = [[7, 3], [7, 4]];
const sunken = island('glade-sunken', 'glade', tiles(8, 8, (i, j) => {
  const d = dist(i, j, 4, 4);
  if (d > 4.2) return null;
  if (on(SG_GAP, i, j)) return { kind: 'path' };
  return d > 2.4 ? { e: 14 } : on([[5, 3], [6, 3], [5, 4], [6, 4]], i, j) ? { kind: 'path' } : {};
}), [
  P('great-cap', 4, 4, { u: 0.1, v: 0.1, scale: 0.8 }),
  ...([[0, 3], [1, 1], [3, 0], [0, 5], [5, 0], [2, 7]] as const).map(([i, j]) => P('cone-tree', i, j)),
  ...([[1, 6], [6, 1], [4, 7]] as const).map(([i, j]) => P('glow-shroom', i, j)),
  P('lilac-shroom', 2, 2), P('small-shroom', 4, 5), P('small-shroom', 5, 2),
], [[7, 3], [6, 3], [5, 4], [4, 4], [4, 2]]);

/** C: the forest floor. Flat and irregular; height comes from giant mushrooms scattered through it, the great cap in the middle. */
const FF_PATH: [number, number][] = [[8, 2], [7, 2], [6, 3], [5, 3], [5, 4], [4, 4]];
const forest = island('glade-forest', 'glade', tiles(9, 9, (i, j) => {
  if (dist(i, j, 4.5, 4.5) > 4.6 || (i + j > 13) || (i < 2 && j > 6) || (j < 2 && i > 6 && i !== 8)) return null;
  return on(FF_PATH, i, j) ? { kind: 'path' } : {};
}), [
  P('great-cap', 4, 5, { u: 0.1, v: 0.1, scale: 0.85 }),
  P('glow-shroom', 2, 2, { scale: 1.5 }), P('lilac-shroom', 5, 6, { scale: 1.6 }), P('glow-shroom', 1, 5, { scale: 1.2 }), P('lilac-shroom', 6, 1, { scale: 1.3 }),
  ...([[2, 7], [7, 5], [4, 1]] as const).map(([i, j]) => P('cone-tree', i, j)),
  ...([[3, 6], [6, 4], [7, 3], [2, 4], [4, 6]] as const).map(([i, j]) => P('small-shroom', i, j)),
], [[8, 2], [7, 2], [6, 3], [5, 3], [5, 4]]);

/** D: the long island. A strip along the bridge's line: the bridge lands on its high end, the path walks down and on to the hero at the front. */
const LI_PATH: [number, number][] = [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 1], [7, 2]];
const longIsle = island('glade-long', 'glade', tiles(11, 4, (i, j) => {
  if ((i === 0 && j > 2) || (i === 10 && j === 0)) return null;
  if (i <= 1) return on(LI_PATH, i, j) ? { e: 14, kind: 'path' } : { e: 14 };
  return on(LI_PATH, i, j) ? { kind: 'path' } : {};
}), [
  P('great-cap', 9, 2, { u: 0.1, v: 0.1, scale: 0.8 }),
  ...([[1, 3], [3, 0], [5, 3], [6, 0]] as const).map(([i, j]) => P('cone-tree', i, j)),
  ...([[2, 3], [4, 0], [6, 3]] as const).map(([i, j], k) => P(k % 2 ? 'lilac-shroom' : 'glow-shroom', i, j)),
  P('small-shroom', 9, 0), P('small-shroom', 10, 3),
], [[1, 1], [3, 1], [5, 1], [6, 1], [7, 2]], [{ i: 1, j: 3, side: 'R', kind: 'door' } as Face, { i: 1, j: 0, side: 'R', kind: 'window' } as Face], [{ i: 2, j: 1, axis: 'i', z0: 0, z1: 14 } as Stair]);

const GLADE: Layout[] = [
  { id: 'ring', world: 'glade', title: 'A · The fairy ring', sub: 'Flat and round. A ring of glowing water circles an islet with the great cap; the path crosses on stepping stones. Recommended', island: fairyRing },
  { id: 'sunken', world: 'glade', title: 'B · The sunken glade', sub: 'A bowl: a wooded rim all round, the great cap down in the hollow. The bridge lands in a gap in the rim', island: sunken },
  { id: 'forest', world: 'glade', title: 'C · The forest floor', sub: 'Flat and ragged-edged. Height comes from the giant mushrooms themselves, scattered through the trees, the great cap among them', island: forest },
  { id: 'long', world: 'glade', title: 'D · The long island', sub: 'A long strip along the bridge\'s line. The bridge lands on its high end; the path walks down and on to the great cap at the front', island: longIsle },
];

// ---- The other worlds, one shape each.
/** Moon Meadow: a flat round meadow round a big still pond, the moonstone on a spit at its back. */
const moon = island('moon', 'moon', tiles(9, 9, (i, j) => {
  const d = dist(i, j, 4.5, 4.5);
  if (d > 4.6) return null;
  if (on([[8, 4], [7, 4], [6, 4]], i, j)) return { kind: 'path' };
  return dist(i, j, 4, 4) < 2.2 && !(i === 2 && j === 2) ? { kind: 'pool' } : {};
}), [
  P('moonstone', 2, 2),
  ...([[1, 5], [5, 1], [6, 7], [7, 2], [3, 7], [1, 3]] as const).map(([i, j]) => P('bloom-dome', i, j)),
  P('round-tree', 0, 4), P('round-tree', 4, 0), P('lily', 4, 4), P('lily', 3, 5),
], [[8, 4], [7, 4], [6, 4], [6, 5], [6, 6]]);

/** Lantern Walk: a winding causeway island, lamps all along, the tower at its end. */
const LW: [number, number][] = [[0, 6], [1, 6], [2, 6], [2, 5], [2, 4], [3, 4], [4, 4], [5, 4], [5, 3], [5, 2], [5, 1], [6, 1], [7, 1], [8, 1]];
const lantern = island('lantern', 'lantern', tiles(9, 8, (i, j) => {
  const near = LW.some(([a, b]) => Math.abs(a - i) <= 1 && Math.abs(b - j) <= 1);
  if (!near) return null;
  return on(LW, i, j) ? { kind: 'path' } : {};
}), [
  P('lantern-tower', 0, 6),
  ...([[1, 7], [3, 5], [4, 3], [6, 0], [6, 2], [3, 3], [1, 5]] as const).map(([i, j]) => P('lamp', i, j, { u: 0.3, v: 0.3 })),
  P('cone-tree', 4, 5), P('cone-tree', 6, 3), P('round-tree', 8, 0),
], [[8, 1], [6, 1], [5, 2], [4, 4], [2, 5]]);

/** Koi Pond: the island is a ring of land; the pool fills its middle, the fountain in it, a plank walk across. */
const koi = island('koi', 'koi', tiles(9, 9, (i, j) => {
  if (dist(i, j, 4.5, 4.5) > 4.7) return null;
  if (j === 5 && i >= 2 && i <= 6) return { kind: 'path' };
  return i >= 2 && i <= 6 && j >= 2 && j <= 6 ? { kind: 'pool' } : {};
}), [
  P('fountain', 4, 4, { u: 0.1, v: 0.1, scale: 1.1 }),
  P('lily', 5, 6), P('lily', 2, 3), P('frog-pad', 6, 2), P('lily', 2, 6),
  ...([[0, 4], [4, 0], [8, 4], [1, 7], [7, 7]] as const).map(([i, j]) => P('round-tree', i, j)),
  P('bench', 1, 1), P('bloom-dome', 7, 1), P('bloom-dome', 1, 6),
], [[8, 5], [7, 5], [6, 5], [4, 5], [2, 5]]);

/** Stone Bridge: two islets at different heights, joined by a high stone causeway on arches; the ruin arch on the upper one. */
const SB_HIGH = (i: number, j: number) => i <= 3 && j <= 3;
const SB_LOW = (i: number, j: number) => i >= 5 && i <= 8 && j >= 3 && j <= 6;
const SB_SPAN: [number, number][] = [[3, 4], [3, 5], [4, 5]];
const stone = island('stone', 'stone', tiles(9, 7, (i, j) => {
  if (SB_HIGH(i, j)) return (i === 0 && j === 3) || (i === 3 && j === 0) ? null : { e: 28 };
  if (on(SB_SPAN, i, j)) return { e: 28, kind: 'path' };
  if (SB_LOW(i, j)) return (i === 8 && j === 6) ? null : on([[5, 5], [6, 5], [7, 5]], i, j) ? { kind: 'path' } : {};
  return null;
}), [
  P('ruin-arch', 2, 2, { u: 0.1, v: 0.1 }),
  P('column', 3, 3, { u: 0.3, v: 0.3 }), P('column', 2, 3, { u: 0.7, v: 0.3 }),
  P('cone-tree', 0, 0), P('round-tree', 3, 1), P('round-tree', 6, 3), P('cone-tree', 8, 3), P('bloom-dome', 7, 6), P('lamp', 5, 6),
], [[7, 5], [6, 5], [4, 5], [3, 4], [2, 2]],
[{ i: 3, j: 5, side: 'L', kind: 'arch' } as Face, { i: 4, j: 5, side: 'R', kind: 'arch' } as Face, { i: 3, j: 4, side: 'R', kind: 'arch' } as Face, { i: 2, j: 3, side: 'L', kind: 'window' } as Face],
[{ i: 5, j: 5, axis: 'i', z0: 0, z1: 28 } as Stair]);

/** Old Greenhouse: a formal square, beds in a grid round a raised middle where the greenhouse stands; walks in a cross. */
const gh = island('greenhouse', 'greenhouse', tiles(9, 9, (i, j) => {
  if ((i === 0 || i === 8) && (j === 0 || j === 8)) return null;
  if (i >= 3 && i <= 5 && j >= 3 && j <= 5) return i === 5 && j === 4 ? null : { e: 14 };
  if (i === 4 || j === 4) return { kind: 'path' };
  return (i % 3 !== 0 && j % 3 !== 0) || (i % 3 === 1 && j % 3 === 2) ? { kind: 'planter' } : {};
}).concat([{ i: 5, j: 4, e: 14, kind: 'path' } as Tile]), [
  P('greenhouse', 4, 4, { u: 0.1, v: 0.1 }),
  ...tiles(9, 9, (i, j) => (i % 3 !== 0 && j % 3 !== 0 && !(i >= 3 && i <= 5 && j >= 3 && j <= 5) && i !== 4 && j !== 4 && !((i === 8 || i === 0) && (j === 8 || j === 0)) ? {} : null))
    .map((t, k) => P(k % 3 === 0 ? 'seedlings' : k % 3 === 1 ? 'bloom-dome' : 'rose-dome', t.i, t.j)),
  P('round-tree', 0, 2), P('round-tree', 2, 0), P('round-tree', 8, 6), P('round-tree', 6, 8),
], [[8, 4], [7, 4], [6, 4], [5, 4], [4, 4]], [], [{ i: 6, j: 4, axis: 'i', z0: 0, z1: 14 } as Stair]);
// A stair tile is drawn by its stair, not as a tile: make (6, 4) the stair's foot.

const WORLDS: Layout[] = [
  { id: 'rose', world: 'rose', title: 'Rose Bed (as built)', sub: 'Terraces stepping up to the cottage in the back corner', island: ROSE_BED_ISLAND, asBuilt: true, game: true },
  { id: 'orchard', world: 'orchard', title: 'Orchard (as built)', sub: 'The walled orchard: flat, rows of fruit trees to the edges, the big tree on a corner terrace (built 2026-12-13; it was an L-shaped terrace)', island: ORCHARD_ISLAND, asBuilt: true, game: true },
  { id: 'glade', world: 'glade', title: 'Mushroom Glade · fairy ring', sub: 'Flat and round, a ring of glowing water, the hero in the middle', island: fairyRing },
  { id: 'moon', world: 'moon', title: 'Moon Meadow · still pond', sub: 'A flat round meadow round a big pond; the moonstone on a spit of land at its back', island: moon },
  { id: 'lantern', world: 'lantern', title: 'Lantern Walk · winding causeway', sub: 'A long winding island, lamps all along; the tower at the far end', island: lantern },
  { id: 'koi', world: 'koi', title: 'Koi Pond · atoll', sub: 'The island is a ring of land; the pool fills its middle, the fountain in it, a walk across', island: koi },
  { id: 'stone', world: 'stone', title: 'Stone Bridge · two islets', sub: 'A high islet and a low one, joined by a stone causeway on arches; the ruin arch above', island: stone },
  { id: 'greenhouse', world: 'greenhouse', title: 'Old Greenhouse · formal square', sub: 'Beds in a grid round a raised middle where the greenhouse stands; walks in a cross', island: gh },
];

checkAll([...GLADE, ...WORLDS]);
const out = join(import.meta.dirname, 'out');
mkdirSync(out, { recursive: true });
const b = await chromium.launch();
const pg = await b.newPage({ viewport: { width: 1800, height: 900 }, deviceScaleFactor: 1.5 });
await pg.setContent(page('The Mushroom Glade: four layouts', 'Every island so far climbs in terraces to its hero in the back corner. These four give the Glade a shape of its own. Each holds the great glow-cap (hero option A) and five chapter stones along its path; the other heroes would fit too (the ring of giants suits A). Drawn by the game\'s island renderer in the Glade\'s palette. Cap and bark colours are mock values.', GLADE, 4,
  '<div class="box"><h2>To decide</h2><ul><li>Which shape for the Glade? Then the hero is picked on it, and the whole island is mocked on it (B2).</li><li>A and B keep the hero in the middle, C among the trees, D at the front end.</li></ul></div>'));
await pg.screenshot({ path: join(out, 'glade-layouts.png'), fullPage: true });
await pg.setContent(page('Eight worlds, eight shapes', 'The round 5 board recoloured one island eight times. Here each world has its own shape and its hero in its own place: the Rose Bed and the Orchard as built (tiered, hero at the back), the Glade as layout A, and five new ones. The heroes of the last five are quick stand-ins (their design rounds come later); their palettes are garden-worlds.md section 6\'s. Bridges and planting spots are left out.', WORLDS, 4,
  '<div class="box"><h2>To decide</h2><ul><li>Is this the spread of shapes you want? Any shape can move to another world.</li><li>The Rose Bed and the Orchard are both tiered with the hero at the back. Keep them (they are the first two, and tiers suit the basics), or reshape one?</li><li>A rule for later islands: no two neighbours in the chain share a shape, and the hero moves round (back, middle, end, raised, on water).</li></ul></div>'));
await pg.screenshot({ path: join(out, 'eight-worlds.png'), fullPage: true });
await b.close();
