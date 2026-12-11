// The Rose Bed's planting catalog, priced (docs/plans/2026-12-11-building-economy.md).
//
// Read by scripts/economy-model.ts to check the prices against method D's target, and by the game
// (the plant sheet's names, bands and prices). Fixed spots, each offering a few pieces that fit it; options on one spot cost the same, so
// the choice is about taste. A spot's chapter is the Rose Bed chapter (1 to 5) that unlocks it.
// Pip's mushroom cottage, the cone trees beside it and the burrow doors are not for sale: the
// cottage is there from the start and the doors are rewards.
//
// Each spot's tiles and looks are in rose-bed.ts; a test keeps the two in step.

import type { Island, Planted } from './types.ts';

export type Band = 'restore' | 'grow' | 'wonder';

export interface Spot {
  readonly id: string;
  readonly name: string;
  readonly band: Band;
  readonly chapter: 1 | 2 | 3 | 4 | 5;
  readonly price: number;
  readonly options: readonly string[];
  /** Spots this one is built on (the waterfall pours from the pool): they must open no later. */
  readonly requires?: readonly string[];
}

export const ROSE_BED: readonly Spot[] = [
  // Restore: the island's bones, one per chapter (about 15%). The pool comes early because the
  // waterfall and the pond friend are built on it.
  { id: 'path', name: 'The garden path', band: 'restore', chapter: 1, price: 30, options: ['Flagstones', 'Gravel', 'Moss steps'] },
  { id: 'pool', name: 'The pool', band: 'restore', chapter: 2, price: 50, options: ['Lily pool', 'Still pool'] },
  { id: 'lamps', name: 'Path lamps (four)', band: 'restore', chapter: 3, price: 45, options: ['Round lamps', 'Lantern posts', 'Paper lanterns'], requires: ['path'] },
  { id: 'stairs', name: 'Terrace stairs', band: 'restore', chapter: 4, price: 40, options: ['Stone', 'Timber'], requires: ['path'] },
  { id: 'bridge', name: 'The bridge landing', band: 'restore', chapter: 5, price: 45, options: ['Plank landing', 'Stone landing'], requires: ['path'] },
  // Grow: planting, each repeat of a kind a little dearer (about 58%).
  { id: 'bed-1', name: 'Front bed', band: 'grow', chapter: 1, price: 45, options: ['Rose bed', 'Bloom bed', 'Seedling bed'] },
  { id: 'tree-1', name: 'Corner tree', band: 'grow', chapter: 1, price: 40, options: ['Round tree', 'Fruit tree', 'Topiary'] },
  { id: 'bed-2', name: 'Terrace bed', band: 'grow', chapter: 2, price: 55, options: ['Rose bed', 'Bloom bed', 'Seedling bed'] },
  { id: 'tree-2', name: 'Pond tree', band: 'grow', chapter: 2, price: 50, options: ['Round tree', 'Fruit tree', 'Topiary'] },
  { id: 'nook', name: 'The quiet nook', band: 'grow', chapter: 2, price: 60, options: ['Bench and cat', 'Birdbath', 'Sundial'] },
  { id: 'bed-3', name: 'Upper bed', band: 'grow', chapter: 3, price: 65, options: ['Rose bed', 'Bloom bed', 'Seedling bed'] },
  { id: 'tree-3', name: 'Terrace tree', band: 'grow', chapter: 3, price: 60, options: ['Fruit tree', 'Round tree', 'Topiary'] },
  { id: 'pots', name: 'Cottage pots', band: 'grow', chapter: 3, price: 55, options: ['Herb pots', 'Sunflowers'] },
  { id: 'wall-1', name: 'Terrace wall', band: 'grow', chapter: 3, price: 45, options: ['Lit window', 'Ivy', 'Round arch'] },
  { id: 'bed-4', name: 'Back bed', band: 'grow', chapter: 4, price: 75, options: ['Rose bed', 'Bloom bed', 'Seedling bed'] },
  { id: 'tree-4', name: 'Edge tree', band: 'grow', chapter: 4, price: 70, options: ['Round tree', 'Fruit tree', 'Topiary'] },
  { id: 'pond-friend', name: 'In the pool', band: 'grow', chapter: 4, price: 50, options: ['Frog on a pad', 'Lily pads', 'Koi'], requires: ['pool'] },
  { id: 'tree-5', name: 'Far tree', band: 'grow', chapter: 5, price: 80, options: ['Round tree', 'Fruit tree', 'Topiary'] },
  { id: 'wall-2', name: 'Cliff wall', band: 'grow', chapter: 5, price: 50, options: ['Lit window', 'Ivy', 'Round arch'] },
  { id: 'border', name: 'The front border', band: 'grow', chapter: 5, price: 55, options: ['Low hedge', 'Flower border'] },
  // Wonders: the showpieces players save for (about 27%).
  { id: 'gateway', name: 'The rose gateway', band: 'wonder', chapter: 2, price: 110, options: ['Rose arch', 'Moon gate'], requires: ['path'] },
  { id: 'waterfall', name: 'The waterfall', band: 'wonder', chapter: 4, price: 135, options: ['Waterfall'], requires: ['pool'] },
  { id: 'lantern-string', name: 'Lantern string', band: 'wonder', chapter: 5, price: 140, options: ['Paper lanterns', 'Firefly jars'], requires: ['tree-1', 'tree-2'] },
];

/**
 * The Orchard's catalog (Orchard plan, slice C; the mock Michael approved, `art/orchard/`). A spot's
 * chapter is the Orchard's own (1 is chapter 6). Each option is a look the island draws. The big old
 * fruit tree, its swing and the burrow doors are not for sale, and the hedgehog moves in for free.
 */
export const ORCHARD: readonly Spot[] = [
  { id: 'path', name: 'The orchard path', band: 'restore', chapter: 1, price: 30, options: ['Flagstones', 'Bark chips', 'Clover'] },
  { id: 'well', name: 'The old well', band: 'restore', chapter: 2, price: 50, options: ['Stone well'] },
  { id: 'lamps', name: 'Path lamps (four)', band: 'restore', chapter: 3, price: 45, options: ['Round lamps'], requires: ['path'] },
  { id: 'stairs', name: 'Terrace stairs', band: 'restore', chapter: 4, price: 40, options: ['Stone'], requires: ['path'] },
  { id: 'landing', name: 'The far landing', band: 'restore', chapter: 5, price: 45, options: ['Plank landing', 'Stone landing'], requires: ['stairs'] },
  { id: 'row-1', name: 'First row', band: 'grow', chapter: 1, price: 45, options: ['Apples', 'Pears', 'Plums'] },
  { id: 'patch-1', name: 'Terrace patch', band: 'grow', chapter: 1, price: 40, options: ['Strawberry bed', 'Bloom bed', 'Seedling bed'] },
  { id: 'row-2', name: 'Second row', band: 'grow', chapter: 2, price: 55, options: ['Pears', 'Apples', 'Plums'] },
  { id: 'patch-2', name: 'Path patch', band: 'grow', chapter: 2, price: 55, options: ['Strawberry bed', 'Bloom bed', 'Seedling bed'] },
  { id: 'hives', name: 'The beehives', band: 'grow', chapter: 2, price: 55, options: ['Straw skeps'] },
  { id: 'cart', name: 'By the stairs', band: 'grow', chapter: 3, price: 55, options: ['Apple cart'] },
  { id: 'arbor', name: 'The arbor', band: 'grow', chapter: 3, price: 65, options: ['Grape arbor'] },
  { id: 'wall-1', name: 'Terrace wall', band: 'grow', chapter: 3, price: 45, options: ['Lit window'] },
  { id: 'scarecrow', name: 'Between the rows', band: 'grow', chapter: 3, price: 60, options: ['Scarecrow'] },
  { id: 'old-pear', name: 'The old pear', band: 'grow', chapter: 4, price: 75, options: ['Old pear', 'Round tree'] },
  { id: 'patch-3', name: 'Long bed', band: 'grow', chapter: 4, price: 65, options: ['Strawberry bed', 'Bloom bed', 'Seedling bed'] },
  { id: 'picnic', name: 'The quiet corner', band: 'grow', chapter: 4, price: 55, options: ['Picnic', 'Bench and cat'] },
  { id: 'row-3', name: 'Third row', band: 'grow', chapter: 5, price: 65, options: ['Plums', 'Apples', 'Pears'] },
  { id: 'wall-2', name: 'Cliff wall', band: 'grow', chapter: 5, price: 50, options: ['Lit window'] },
  { id: 'border', name: 'The row ends', band: 'grow', chapter: 5, price: 55, options: ['Picket fence', 'Low hedge'] },
  { id: 'windmill', name: 'The windmill', band: 'wonder', chapter: 2, price: 115, options: ['Windmill'] },
  { id: 'cider', name: 'The cider press', band: 'wonder', chapter: 4, price: 140, options: ['Cider press'] },
  { id: 'bunting', name: 'Harvest bunting', band: 'wonder', chapter: 5, price: 145, options: ['Bunting'], requires: ['row-1', 'row-2'] },
];

export const ROSE_BED_TOTAL = ROSE_BED.reduce((a, s) => a + s.price, 0);
export const ORCHARD_TOTAL = ORCHARD.reduce((a, s) => a + s.price, 0);

/**
 * What grew on the island before planting shipped (the island home plan, assumption 11): every spot
 * whose chapter is finished, with the look its island lists first. A save from before planting is
 * seeded with it, so nothing a player saw grow disappears. A finished chapter is one whose
 * every garden glows; `chaptersDone` holds their numbers (1 is the area's first), in any order.
 */
export function grownSpots(catalog: readonly Spot[], island: Island, chaptersDone: ReadonlySet<number>): Planted {
  const open = new Set(catalog.filter((s) => chaptersDone.has(s.chapter)).map((s) => s.id));
  return new Map(island.spots.filter((s) => open.has(s.id) && s.looks[0]).map((s) => [s.id, s.looks[0]!.id]));
}
