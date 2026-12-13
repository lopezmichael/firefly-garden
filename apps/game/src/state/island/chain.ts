import { GLADE_ISLAND } from './glade.ts';
import { MYSTERY_ISLET, ORCHARD_ISLAND } from './orchard.ts';
import { ROSE_BED_ISLAND } from './rose-bed.ts';
import type { Island } from './types.ts';

/**
 * The chain of islands (docs/design/garden-worlds.md section 2): one island per area, joined by
 * bridges, zigzagging up the screen, each one step higher than the last. Positions are in the
 * Rose Bed's tile space (i, j, and a height z), so the renderer projects every island and bridge
 * with the same rule. Pure.
 */

export type ChainState = 'current' | 'reached' | 'planned' | 'mystery';

export interface ChainIsland {
  readonly island: Island;
  /** Where its tile (0, 0)'s back corner sits in the Rose Bed's tile space, and how high. */
  readonly at: { readonly i: number; readonly j: number; readonly z: number };
  /** Not designed yet: a silhouette with a "???" pill. */
  readonly mystery?: boolean;
}

/** A bridge from a terrace of one island to a terrace of the next, straight along i or j. */
export interface ChainBridge {
  /** The chain islands it joins (indexes). */
  readonly from: number;
  readonly to: number;
  /** Its middle line's ends in the Rose Bed's tile space. */
  readonly a: { readonly i: number; readonly j: number; readonly z: number };
  readonly b: { readonly i: number; readonly j: number; readonly z: number };
  /** A dotted ghost of a bridge, to an island not designed yet. */
  readonly ghost?: boolean;
}

export const CHAIN: readonly ChainIsland[] = [
  { island: ROSE_BED_ISLAND, at: { i: 0, j: 0, z: 0 } },
  { island: ORCHARD_ISLAND, at: { i: -1, j: -15, z: 60 } },
  { island: GLADE_ISLAND, at: { i: -12, j: -11, z: 120 } },
  { island: MYSTERY_ISLET, at: { i: -12, j: -18, z: 180 }, mystery: true },
];

export const BRIDGES: readonly ChainBridge[] = [
  // From the Rose Bed's middle terrace, beside tree 1, to the Orchard's gate.
  { from: 0, to: 1, a: { i: 4.5, j: 0, z: 14 }, b: { i: 4.5, j: -4, z: 60 } },
  // From the Orchard's far landing, at the end of its cross path, along i, to the foot of the Glade's path.
  { from: 1, to: 2, a: { i: -1, j: -9.5, z: 60 }, b: { i: -5, j: -9.5, z: 120 } },
  // From the Glade's terrace on to the islet.
  { from: 2, to: 3, a: { i: -10.5, j: -11, z: 134 }, b: { i: -10.5, j: -15, z: 180 }, ghost: true },
];

/** The tile of chain island `n` that a point in the Rose Bed's tile space falls on, and its top's height there. */
export function tileUnder(n: number, p: { readonly i: number; readonly j: number }): { readonly i: number; readonly j: number; readonly e: number } | null {
  const c = CHAIN[n];
  if (!c) return null;
  const i = Math.floor(p.i - c.at.i), j = Math.floor(p.j - c.at.j);
  const t = c.island.tiles.find((x) => x.i === i && x.j === j);
  return t ? { i, j, e: t.e } : null;
}

/** Each island's state: the current one, those before it reached, designed ones after it planned, the rest a mystery. */
export function chainStates(current: number): ChainState[] {
  return CHAIN.map((c, n) => (c.mystery ? 'mystery' : n === current ? 'current' : n < current ? 'reached' : 'planned'));
}
