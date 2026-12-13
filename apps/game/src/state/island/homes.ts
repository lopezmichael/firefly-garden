// The islands a player plants (Orchard plan, C2): each with its priced catalog. The chain's mystery
// islet has no spots and isn't here, nor is the Mushroom Glade until it is built (its plan, slice C). The save keeps one planting per island here, by island id.

import { ORCHARD, ROSE_BED } from './catalog.ts';
import type { Spot } from './catalog.ts';
import { ORCHARD_ISLAND } from './orchard.ts';
import { ROSE_BED_ISLAND } from './rose-bed.ts';
import type { Island, Planted } from './types.ts';

export interface Home {
  readonly island: Island;
  readonly catalog: readonly Spot[];
  /**
   * The island planting began on: a save from before planting is seeded with what had grown here
   * by chapter, and one from before the Orchard kept only this island's planting, flat.
   */
  readonly first?: true;
}

export const HOMES: readonly Home[] = [
  { island: ROSE_BED_ISLAND, catalog: ROSE_BED, first: true },
  { island: ORCHARD_ISLAND, catalog: ORCHARD },
];

/** The plantable island with this id, if there is one. */
export const homeOf = (islandId: string): Home | undefined => HOMES.find((h) => h.island.id === islandId);

/** Every island's planting, by island id. An island with nothing planted may be absent. */
export type Plantings = ReadonlyMap<string, Planted>;
