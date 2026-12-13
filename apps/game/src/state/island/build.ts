// Builders every island's data file shares: its ground, tiles at its heights, pieces, and the
// looks that recur from island to island (planter beds, paths, lit windows).

import type { Face, Look, Prop, SpotDef, Tile } from './types.ts';

export type Height = (i: number, j: number) => number;
export type TileAt = (i: number, j: number, kind: Tile['kind'], extra?: Partial<Tile>) => Tile;

/** Grass on every tile of a `size` x `size` grid but the cut ones, at the island's heights. */
export function ground(size: number, cut: (i: number, j: number) => boolean, height: Height): Tile[] {
  const out: Tile[] = [];
  for (let i = 0; i < size; i++) {
    for (let j = 0; j < size; j++) if (!cut(i, j)) out.push({ i, j, e: height(i, j), kind: 'grass' });
  }
  return out;
}

/** A tile of `kind` at the island's height for it. */
export const tileAt = (height: Height): TileAt => (i, j, kind, extra = {}) => ({ i, j, e: height(i, j), kind, ...extra });

export const prop = (kind: Prop['kind'], i: number, j: number, sub = 0.6, extra: Partial<Prop> = {}): Prop => ({ kind, i, j, sub, ...extra });

/** A look that only places pieces. */
export const one = (id: string, name: string, props: readonly Prop[]): Look => ({ id, name, props });

/** A look that lays these tiles as path. */
export const pathLook = (id: string, name: string, cells: readonly (readonly [number, number])[], tile: TileAt): Look =>
  ({ id, name, tiles: cells.map(([i, j]) => tile(i, j, 'path')) });

export const wallLook = (i: number, j: number, side: Face['side']): Look => ({ id: 'window', name: 'Lit window', faces: [{ i, j, side, kind: 'window' }] });

/**
 * A planter bed on these tiles (a 2 x 2 from its back corner, or a long bed of two), a planting on
 * each; its marker on the first. `first` names the island's own dome bed; bloom and seedlings follow.
 */
export function bedSpot(id: string, cells: readonly (readonly [number, number])[], tile: TileAt, first: { id: string; name: string }): SpotDef {
  const look = (lookId: string, name: string, kind: Prop['kind']): Look => ({
    id: lookId, name,
    tiles: cells.map(([a, b]) => tile(a, b, 'planter')),
    props: cells.map(([a, b]) => prop(kind, a, b)),
  });
  const [i, j] = cells[0]!;
  return { id, at: { i, j }, size: cells.length === 4 ? 2 : 1, looks: [look(first.id, first.name, 'rose-dome'), look('bloom', 'Bloom bed', 'bloom-dome'), look('seedling', 'Seedling bed', 'seedlings')] };
}
