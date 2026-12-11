// The islands a player plants (Orchard plan, C2): each with its priced catalog. The chain's mystery
// islet has no spots and isn't here. The save keeps one planting per island here, by island id.

import { ORCHARD, ROSE_BED } from './catalog.ts';
import type { Spot } from './catalog.ts';
import { ORCHARD_ISLAND } from './orchard.ts';
import { ROSE_BED_ISLAND } from './rose-bed.ts';
import type { Island, Planted } from './types.ts';

export interface Home {
  readonly island: Island;
  readonly catalog: readonly Spot[];
}

export const HOMES: readonly Home[] = [
  { island: ROSE_BED_ISLAND, catalog: ROSE_BED },
  { island: ORCHARD_ISLAND, catalog: ORCHARD },
];

/** The plantable island with this id, if there is one. */
export const homeOf = (islandId: string): Home | undefined => HOMES.find((h) => h.island.id === islandId);

/** Every island's planting, by island id. An island with nothing planted may be absent. */
export type Plantings = ReadonlyMap<string, Planted>;
