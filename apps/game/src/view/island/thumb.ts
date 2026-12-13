/**
 * A look on its own, for the plant sheet's cards (the *Planting 2* board): the spot's ground with
 * the look's tiles, walls, stairs and pieces, cropped to fit its card. Built
 * from the same shapes as the island, so a card shows exactly what will be planted.
 */

import { tileKey } from '../../state/island/types.ts';
import type { Island, Look, Prop, ResolvedIsland, SpotDef, Tile } from '../../state/island/types.ts';
import { project, SLAB } from './geo.ts';
import { ISLAND_FRAME } from './island.ts';

/** Room above a tile for what stands on it, in frame pixels: trees and the gateway stand tall, beds low. */
const HEADROOM: Partial<Record<Prop['kind'], number>> = {
  'round-tree': 62, 'fruit-tree': 62, 'pear-tree': 62, 'plum-tree': 62, topiary: 52, gate: 64, lamp: 40, bench: 26, hedge: 22,
  well: 42, windmill: 78, 'cider-press': 44, hives: 30, scarecrow: 50, cart: 24, arbor: 48, fence: 20,
  'sunflower-pots': 30, 'landing-planks': 24, 'landing-stone': 24,
};
const LOW = 18;
/** A tile's four corners, as offsets from its back corner. */
const CORNERS = [[0, 0], [1, 0], [0, 1], [1, 1]] as const;
/** Space kept around the piece inside its card, in frame pixels. */
const MARGIN = 6;

/**
 * The spot's ground and the look's own tiles, with the look applied: nothing else of the island.
 * Heights are lowered so the lowest tile sits on the ground: a card shows the piece, not the
 * terrace wall it stands on. Pure: the plant sheet paints it (`ui/plantSheet.ts`).
 */
export function pieceIsland(island: Island, spot: SpotDef, look: Look): ResolvedIsland {
  const base = new Map(island.tiles.map((t) => [tileKey(t.i, t.j), t]));
  const tiles = new Map<string, Tile>();
  const keep = (i: number, j: number) => {
    const t = base.get(tileKey(i, j));
    if (t) tiles.set(tileKey(i, j), t);
  };
  for (let a = 0; a < spot.size; a++) for (let b = 0; b < spot.size; b++) keep(spot.at.i + a, spot.at.j + b);
  // Each piece needs the tile it stands on (four lamps along the path), a wall's window its
  // tile, a lantern string its two trees' tiles, stairs their own.
  for (const p of look.props ?? []) keep(p.i, p.j);
  for (const f of look.faces ?? []) keep(f.i, f.j);
  for (const s of look.stairs ?? []) keep(s.i, s.j);
  if (look.lanterns) {
    keep(look.lanterns.from.i, look.lanterns.from.j);
    keep(look.lanterns.to.i, look.lanterns.to.j);
  }
  for (const t of look.tiles ?? []) tiles.set(tileKey(t.i, t.j), t);
  const drop = Math.max(0, Math.min(...[...tiles.values()].map((t) => t.e)));
  return {
    island,
    tiles: new Map([...tiles].map(([k, t]) => [k, { ...t, e: t.e - drop }])),
    faces: [...(look.faces ?? [])],
    stairs: (look.stairs ?? []).map((s) => ({ ...s, z0: s.z0 - drop, z1: s.z1 - drop })),
    props: [...(look.props ?? [])],
    lanterns: look.lanterns ? [look.lanterns] : [],
    waterfalls: look.waterfall ? [{ ...look.waterfall, e: look.waterfall.e - drop }] : [],
  };
}

/**
 * The frame-pixel box a piece is drawn in: its tiles' corners, the walls hanging under them, the
 * headroom over them and a waterfall's drop. `island-view.test.ts` checks it holds every shape
 * `drawIsland` draws for every look.
 */
export function pieceBox(r: ResolvedIsland): { x: number; y: number; w: number; h: number } {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const take = ([x, y]: readonly [number, number]) => {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x);
    y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  };
  // A tile's wall runs down to its lower neighbour or, on the piece's edge, a slab under the ground
  // (geo.ts `tile`): the lowest any wall reaches. Stairs stand a slab under their foot.
  const foot = Math.min(-SLAB, ...[...r.tiles.values()].map((t) => t.e), ...r.stairs.map((s) => s.z0 - SLAB));
  for (const t of r.tiles.values()) {
    for (const [a, b] of CORNERS) {
      take(project(ISLAND_FRAME, t.i + a, t.j + b, t.e));
      take(project(ISLAND_FRAME, t.i + a, t.j + b, foot));
    }
  }
  // A flight of stairs climbs to its top step, above its own tile.
  for (const st of r.stairs) {
    for (const [a, b] of CORNERS) take(project(ISLAND_FRAME, st.i + a, st.j + b, st.z1));
  }
  for (const p of r.props) {
    const t = r.tiles.get(tileKey(p.i, p.j));
    if (t) take(project(ISLAND_FRAME, p.i + 0.5, p.j + 0.5, t.e + (HEADROOM[p.kind] ?? LOW) * (p.scale ?? 1)));
  }
  for (const l of r.lanterns) {
    const t = r.tiles.get(tileKey(l.from.i, l.from.j));
    if (t) take(project(ISLAND_FRAME, l.from.i + 0.5, l.from.j + 0.5, t.e + l.lift + 20));
  }
  for (const w of r.waterfalls) take(project(ISLAND_FRAME, w.i1, w.j + 1, w.e - w.drop));
  if (!Number.isFinite(x0)) return { x: 0, y: 0, w: ISLAND_FRAME.w, h: ISLAND_FRAME.h };
  return { x: x0 - MARGIN, y: y0 - MARGIN, w: x1 - x0 + 2 * MARGIN, h: y1 - y0 + 2 * MARGIN };
}
